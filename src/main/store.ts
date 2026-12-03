import { app } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isLang } from '../shared/i18n';
import { isDevice } from '../shared/devices';
import { parseContent } from '../shared/parse';
import { DEFAULT_SHORTCUTS, isShortcut, SHORTCUT_KINDS } from '../shared/shortcuts';
import type { OpenTarget, ScanResult, Settings } from '../shared/types';

const HISTORY_LIMIT = 200;

export const DEFAULT_SETTINGS: Settings = {
  mode: 'menubar',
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
  if (p.mode === 'menubar' || p.mode === 'desktop') out.mode = p.mode;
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

export function getHistory(): ScanResult[] {
  // Re-parse on load, so entries saved by an older version get the current format.
  history ??= load<ScanResult[]>('history.json', [])
    .filter((h) => h && typeof h.text === 'string' && typeof h.id === 'string')
    .map((h) => ({ ...h, parsed: parseContent(h.text), time: Number(h.time) || Date.now() }));
  return history;
}

/** Adds results to the top of the history; an existing entry with the same text moves up. */
export function addHistory(results: ScanResult[]): void {
  const texts = new Set(results.map((r) => r.text));
  history = [...results, ...getHistory().filter((h) => !texts.has(h.text))].slice(0, HISTORY_LIMIT);
  save('history.json', history);
}

export function clearHistory(): void {
  history = [];
  save('history.json', history);
}
