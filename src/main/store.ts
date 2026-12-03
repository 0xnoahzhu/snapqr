import { app } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isLang } from '../shared/i18n';
import { isDevice } from '../shared/devices';
import { parseContent } from '../shared/parse';
import { DEFAULT_SHORTCUTS, isShortcut, SHORTCUT_KINDS } from '../shared/shortcuts';
import { KEEP_DAYS, type CodePage, type CodeQuery, type KeepDays, type OpenTarget, type ScanResult, type Settings } from '../shared/types';

/** A ceiling even when codes are kept for good, so the file stays small enough to load at once. */
const HISTORY_LIMIT = 10000;
const DAY = 86_400_000;

export const DEFAULT_SETTINGS: Settings = {
  appearance: 'system',
  effect: 'glass',
  glassTransparency: 50,
  blurLevel: 3,
  language: 'system',
  autoCopySingle: true,
  launchAtLogin: false,
  lastOpenTarget: { type: 'default' },
  deviceHintSeen: false,
  autoUpdate: true,
  scanToolbar: 'top',
  shortcuts: DEFAULT_SHORTCUTS,
  keepDays: 0,
  recentDevices: [],
};

function file(name: string): string {
  return join(app.getPath('userData'), name);
}

function load<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file(name), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function save(name: string, value: unknown): void {
  try {
    writeFileSync(file(name), JSON.stringify(value));
  } catch (err) {
    console.error(`[snapqr] could not save ${name}:`, err);
  }
}

const isPoint = (p: unknown): p is { x: number; y: number } =>
  !!p && typeof p === 'object' && Number.isFinite((p as { x: unknown }).x) && Number.isFinite((p as { y: unknown }).y);

function isTarget(t: unknown): t is OpenTarget {
  if (!t || typeof t !== 'object') return false;
  const o = t as { type?: unknown; id?: unknown };
  if (o.type === 'default') return true;
  if (o.type === 'browser') return typeof o.id === 'string';
  return o.type === 'device' && isDevice(o.id);
}

/** Keeps only known keys with valid values, so a bad file or a bad renderer message can't break anything. */
export function cleanSettings(patch: Record<string, unknown>): Partial<Settings> {
  const out: Partial<Settings> = {};
  const p = patch;
  if (p.appearance === 'system' || p.appearance === 'light' || p.appearance === 'dark') out.appearance = p.appearance;
  if (p.effect === 'solid' || p.effect === 'glass') out.effect = p.effect;
  if (typeof p.glassTransparency === 'number' && Number.isFinite(p.glassTransparency)) out.glassTransparency = Math.min(100, Math.max(0, Math.round(p.glassTransparency)));
  if (typeof p.blurLevel === 'number' && Number.isFinite(p.blurLevel)) out.blurLevel = Math.min(4, Math.max(0, Math.round(p.blurLevel)));
  // Before 0.1.7 the levels were 0..3, all of them blurred; level 0 (off) came later.
  else if (typeof p.glassBlur === 'number' && Number.isFinite(p.glassBlur)) out.blurLevel = Math.min(4, Math.max(1, Math.round(p.glassBlur) + 1));
  if (p.language === 'system' || isLang(p.language)) out.language = p.language;
  if (typeof p.autoCopySingle === 'boolean') out.autoCopySingle = p.autoCopySingle;
  if (typeof p.launchAtLogin === 'boolean') out.launchAtLogin = p.launchAtLogin;
  if (isTarget(p.lastOpenTarget)) out.lastOpenTarget = p.lastOpenTarget;
  if (isPoint(p.panelPos)) out.panelPos = { x: Math.round(p.panelPos.x), y: Math.round(p.panelPos.y) };
  if (isPoint(p.devicePos)) out.devicePos = { x: Math.round(p.devicePos.x), y: Math.round(p.devicePos.y) };
  if (typeof p.deviceHintSeen === 'boolean') out.deviceHintSeen = p.deviceHintSeen;
  if (typeof p.autoUpdate === 'boolean') out.autoUpdate = p.autoUpdate;
  if (p.scanToolbar === 'top' || p.scanToolbar === 'bottom' || p.scanToolbar === 'left' || p.scanToolbar === 'right') out.scanToolbar = p.scanToolbar;
  if (p.shortcuts && typeof p.shortcuts === 'object') {
    const keys = p.shortcuts as Record<string, unknown>;
    out.shortcuts = { ...DEFAULT_SHORTCUTS };
    for (const k of SHORTCUT_KINDS) if (isShortcut(keys[k])) out.shortcuts[k] = keys[k];
  }
  if (KEEP_DAYS.includes(p.keepDays as KeepDays)) out.keepDays = p.keepDays as KeepDays;
  if (Array.isArray(p.recentDevices)) out.recentDevices = p.recentDevices.filter(isDevice).slice(0, 3);
  return out;
}

let settings: Settings | null = null;
let history: ScanResult[] | null = null;
const listeners = new Set<(s: Settings, prev: Settings) => void>();

export function getSettings(): Settings {
  settings ??= { ...DEFAULT_SETTINGS, ...cleanSettings(load<Record<string, unknown>>('settings.json', {})) };
  return settings;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const prev = getSettings();
  settings = { ...prev, ...patch };
  save('settings.json', settings);
  for (const l of listeners) l(settings, prev);
  return settings;
}

export function onSettingsChange(fn: (s: Settings, prev: Settings) => void): void {
  listeners.add(fn);
}

const historyListeners = new Set<() => void>();

/** Called whenever saved codes are added, removed, cleared or expire. */
export function onHistoryChange(fn: () => void): void {
  historyListeners.add(fn);
}

function saveHistory(list: ScanResult[]): void {
  history = list;
  // Thumbnails are only for the scan that just happened; leaving them out keeps the file small.
  save('history.json', list.map(({ thumb: _thumb, ...h }) => h));
  for (const l of historyListeners) l();
}

function getHistory(): ScanResult[] {
  // Re-parse on load, so entries saved by an older version get the current format.
  history ??= load<ScanResult[]>('history.json', [])
    .filter((h) => h && typeof h.text === 'string' && typeof h.id === 'string')
    .map(({ thumb: _thumb, ...h }) => ({ ...h, parsed: parseContent(h.text), time: Number(h.time) || Date.now() }));
  return history;
}

/** Deletes codes older than the "keep for" setting. Returns true when some were deleted. */
export function pruneHistory(now = Date.now()): boolean {
  const days = getSettings().keepDays;
  if (!days) return false;
  const list = getHistory();
  const kept = list.filter((h) => h.time >= now - days * DAY);
  if (kept.length === list.length) return false;
  saveHistory(kept);
  return true;
}

/** Adds results to the top of the history; an existing entry with the same text moves up. */
export function addHistory(results: ScanResult[]): void {
  const texts = new Set(results.map((r) => r.text));
  saveHistory([...results, ...getHistory().filter((h) => !texts.has(h.text))].slice(0, HISTORY_LIMIT));
}

export function clearHistory(): void {
  saveHistory([]);
}

export function historyCount(): number {
  return getHistory().length;
}

export function findHistory(id: string): ScanResult | null {
  return getHistory().find((h) => h.id === id) ?? null;
}

export function removeHistory(id: string): { item: ScanResult; index: number } | null {
  const list = getHistory();
  const index = list.findIndex((h) => h.id === id);
  if (index < 0) return null;
  const item = list[index];
  saveHistory(list.filter((h) => h.id !== id));
  return { item, index };
}

/** Puts back a code that was just removed (Undo), where it was. */
export function restoreHistory(item: { id: string; text: string; format: string; source: ScanResult['source']; time: number }, index: number): void {
  const list = getHistory();
  if (list.some((h) => h.id === item.id || h.text === item.text)) return;
  const entry: ScanResult = { id: item.id, text: item.text, format: item.format, source: item.source, time: item.time, parsed: parseContent(item.text) };
  const next = [...list];
  next.splice(Math.min(Math.max(0, index), next.length), 0, entry);
  saveHistory(next);
}

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Whether a code matches the search: its text, host and fields, but never a password or secret key. */
function matches(h: ScanResult, q: string): boolean {
  if (!q) return true;
  if (h.parsed.kind !== 'wifi' && h.parsed.kind !== 'otp' && h.text.toLowerCase().includes(q)) return true;
  if (h.parsed.host?.toLowerCase().includes(q)) return true;
  return h.parsed.fields.some((f) => !f.secret && !f.translate && f.value.toLowerCase().includes(q));
}

export function queryHistory(query: CodeQuery): CodePage {
  const list = getHistory();
  const q = query.q.trim().toLowerCase();
  const found = list.filter((h) => (query.from === undefined || h.time >= query.from) && (query.to === undefined || h.time <= query.to) && matches(h, q));
  const offset = Math.max(0, Math.floor(query.offset));
  const limit = Math.min(200, Math.max(1, Math.floor(query.limit)));
  return { items: found.slice(offset, offset + limit), total: found.length, all: list.length, days: [...new Set(list.map((h) => dayKey(h.time)))] };
}
