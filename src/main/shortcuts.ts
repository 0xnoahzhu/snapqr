import { globalShortcut, type WebContents } from 'electron';
import { execFile } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isReservedShortcut, isShortcut, SHORTCUT_KINDS, systemHotKeys, type ShortcutKind } from '../shared/shortcuts';
import { scanRegion, scanScreen } from './scan';
import { getSettings, onSettingsChange, updateSettings } from './store';

const ACTIONS: Record<ShortcutKind, () => void> = {
  region: () => void scanRegion(),
  screen: () => void scanScreen(),
};

/** Shortcuts that could not be registered (the keys are in use). */
const taken = new Set<ShortcutKind>();
/** The page recording a new shortcut; while it does, SnapQR's shortcuts are off so the keys reach it. */
let pausedBy: WebContents | null = null;
const listeners = new Set<() => void>();

/** (Re)registers the shortcuts from the settings. */
function apply(): void {
  globalShortcut.unregisterAll();
  const before = [...taken].join();
  taken.clear();
  if (!pausedBy) {
    const keys = getSettings().shortcuts;
    for (const kind of SHORTCUT_KINDS) {
      if (keys[kind] && !tryRegister(keys[kind], ACTIONS[kind])) taken.add(kind);
    }
    if (taken.size) console.warn(`[snapqr] shortcuts taken by another app: ${[...taken].join(', ')}`);
  }
  if ([...taken].join() !== before) for (const l of listeners) l();
}

function tryRegister(accel: string, fn: () => void): boolean {
  try {
    return globalShortcut.register(accel, fn);
  } catch {
    return false;
  }
}

export function registerShortcuts(): void {
  apply();
  onSettingsChange((s, prev) => {
    if (SHORTCUT_KINDS.some((k) => s.shortcuts[k] !== prev.shortcuts[k])) apply();
  });
}

export function isShortcutTaken(kind: ShortcutKind): boolean {
  return taken.has(kind);
}

/** Called when the set of taken shortcuts changes. */
export function onShortcutsTaken(fn: () => void): void {
  listeners.add(fn);
}

/** Turns SnapQR's shortcuts off while `wc` records a new one, and back on after (or when the page goes away). */
export function pauseShortcuts(wc: WebContents, on: boolean): void {
  if (on) {
    if (pausedBy === wc) return;
    pausedBy = wc;
    wc.once('destroyed', () => {
      if (pausedBy === wc) pauseShortcuts(wc, false);
    });
  } else {
    if (pausedBy !== wc) return;
    pausedBy = null;
  }
  apply();
}

/** The shortcuts turned on in System Settings > Keyboard > Keyboard Shortcuts; [] if they can't be read. */
function readSystemHotKeys(): Promise<string[]> {
  if (process.platform !== 'darwin') return Promise.resolve([]);
  const plist = join(homedir(), 'Library/Preferences/com.apple.symbolichotkeys.plist');
  return new Promise((resolve) => {
    execFile('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plist], { timeout: 3000 }, (err, out) => {
      try {
        resolve(err ? [] : systemHotKeys(JSON.parse(out)));
      } catch {
        resolve([]);
      }
    });
  });
}

/**
 * Sets a shortcut, "" to turn it off. Fails, keeping the old one, when the keys are SnapQR's other shortcut, macOS
 * uses them, or registering them fails. macOS doesn't tell one app about another app's shortcuts, so those can't
 * be checked.
 */
export async function setShortcut(kind: ShortcutKind, accel: string): Promise<{ ok: boolean }> {
  if (!isShortcut(accel)) return { ok: false };
  const reserved = accel ? isReservedShortcut(accel, await readSystemHotKeys()) : false;
  // Read the settings after waiting, so two changes at once don't undo each other.
  const keys = getSettings().shortcuts;
  if (accel && SHORTCUT_KINDS.some((k) => k !== kind && keys[k] === accel)) return { ok: false };
  if (accel && accel !== keys[kind]) {
    if (reserved) return { ok: false };
    // Try the keys with everything else off, so they can only clash with something outside SnapQR.
    globalShortcut.unregisterAll();
    const free = tryRegister(accel, () => undefined);
    globalShortcut.unregisterAll();
    if (!free) {
      apply();
      return { ok: false };
    }
  }
  updateSettings({ shortcuts: { ...keys, [kind]: accel } });
  apply();
  return { ok: true };
}
