// SnapQR's global shortcuts, stored as Electron accelerators ("Alt+Shift+S"); an empty string turns one off.

export type ShortcutKind = 'region' | 'screen';
export type Shortcuts = Record<ShortcutKind, string>;

export const SHORTCUT_KINDS: ShortcutKind[] = ['region', 'screen'];
export const DEFAULT_SHORTCUTS: Shortcuts = { region: 'Alt+Shift+S', screen: 'Alt+Shift+A' };

/** Modifiers in macOS menu order (⌃⌥⇧⌘), with their symbols. */
const MODIFIERS = [
  ['Control', '⌃'],
  ['Alt', '⌥'],
  ['Shift', '⇧'],
  ['Command', '⌘'],
] as const;
type Modifier = (typeof MODIFIERS)[number][0];

/** KeyboardEvent.code → accelerator key, for the keys that aren't a letter, digit or F-key. */
const CODE_KEYS: Record<string, string> = {
  Space: 'Space', Enter: 'Return', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';',
  Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
};

/** How a key looks in a label. */
const KEY_SYMBOLS: Record<string, string> = {
  Space: 'Space', Return: '↩', Tab: '⇥', Backspace: '⌫', Delete: '⌦',
  Up: '↑', Down: '↓', Left: '←', Right: '→', Home: '↖', End: '↘', PageUp: '⇞', PageDown: '⇟',
};

const isKey = (k: string) => /^([A-Z0-9]|F([1-9]|1[0-9]|2[0-4]))$/.test(k) || Object.values(CODE_KEYS).includes(k);

/** Splits an accelerator into its modifiers and key; null if it isn't one SnapQR accepts. */
function parse(accel: string): { mods: Set<Modifier>; key: string } | null {
  // "+" can't be a key here, so splitting on it is safe.
  const parts = accel.split('+');
  const key = parts.pop() ?? '';
  const mods = new Set<Modifier>();
  for (const p of parts) {
    const m = MODIFIERS.find(([name]) => name === p)?.[0];
    if (!m || mods.has(m)) return null;
    mods.add(m);
  }
  if (!isKey(key)) return null;
  // A global shortcut without ⌘, ⌃ or ⌥ would take a key away from typing everywhere.
  if (!mods.has('Command') && !mods.has('Control') && !mods.has('Alt')) return null;
  return { mods, key };
}

export function isShortcut(accel: unknown): accel is string {
  return typeof accel === 'string' && (accel === '' || parse(accel) !== null);
}

/** "Alt+Shift+S" → "⌥⇧S"; "" for no shortcut. */
export function shortcutLabel(accel: string): string {
  const p = parse(accel);
  if (!p) return '';
  return MODIFIERS.filter(([m]) => p.mods.has(m)).map(([, s]) => s).join('') + (KEY_SYMBOLS[p.key] ?? p.key);
}

export interface KeyInput {
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/**
 * A key press while recording a shortcut: the accelerator it makes, or null while it isn't one yet (only modifiers
 * held, or no ⌘, ⌃ or ⌥). Uses the physical key (`code`), so ⌥S gives S rather than the "ß" the layout types.
 */
export function shortcutFromKey(e: KeyInput): string | null {
  let key: string | undefined;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^(Digit|Numpad)[0-9]$/.test(e.code)) key = e.code.slice(-1);
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) key = e.code;
  else key = CODE_KEYS[e.code];
  if (!key) return null;
  const held: Record<Modifier, boolean> = { Control: e.ctrlKey, Alt: e.altKey, Shift: e.shiftKey, Command: e.metaKey };
  const accel = [...MODIFIERS.filter(([m]) => held[m]).map(([m]) => m), key].join('+');
  return parse(accel) ? accel : null;
}

/**
 * macOS shortcuts a global shortcut must not take: the system's own defaults (screenshots, Spotlight, input
 * sources, Mission Control, app switching...). ⌘ plus a single key is refused as well, since every app uses those.
 */
const SYSTEM_SHORTCUTS = [
  'Shift+Command+3', 'Shift+Command+4', 'Shift+Command+5', 'Control+Shift+Command+3', 'Control+Shift+Command+4',
  'Command+Space', 'Alt+Command+Space', 'Control+Space', 'Control+Alt+Space', 'Control+Command+Space',
  'Shift+Command+Tab', 'Shift+Command+`', 'Control+Up', 'Control+Down', 'Control+Left', 'Control+Right',
  'Control+Command+Q', 'Shift+Command+Q', 'Alt+Shift+Command+Q', 'Alt+Command+D',
  'Control+Command+F', 'Alt+Command+H', 'Alt+Command+M', 'Alt+Command+W',
];

/** The same keys written the same way, whatever order the modifiers came in. */
function canonical(accel: string): string {
  const p = parse(accel);
  return p ? [...MODIFIERS.filter(([m]) => p.mods.has(m)).map(([m]) => m), p.key].join('+') : accel;
}

/** Whether macOS (or every app) already uses the keys. `extra`: the user's own system shortcuts. */
export function isReservedShortcut(accel: string, extra: readonly string[] = []): boolean {
  const p = parse(accel);
  if (!p) return false;
  if (p.mods.size === 1 && p.mods.has('Command')) return true;
  const c = canonical(accel);
  return [...SYSTEM_SHORTCUTS, ...extra].some((r) => canonical(r) === c);
}

/** macOS virtual key codes → accelerator keys (ANSI layout). */
const KEY_CODES: Record<number, string> = {
  0: 'A', 1: 'S', 2: 'D', 3: 'F', 4: 'H', 5: 'G', 6: 'Z', 7: 'X', 8: 'C', 9: 'V', 11: 'B', 12: 'Q', 13: 'W', 14: 'E',
  15: 'R', 16: 'Y', 17: 'T', 18: '1', 19: '2', 20: '3', 21: '4', 22: '6', 23: '5', 24: '=', 25: '9', 26: '7', 27: '-',
  28: '8', 29: '0', 30: ']', 31: 'O', 32: 'U', 33: '[', 34: 'I', 35: 'P', 36: 'Return', 37: 'L', 38: 'J', 39: "'",
  40: 'K', 41: ';', 42: '\\', 43: ',', 44: '/', 45: 'N', 46: 'M', 47: '.', 48: 'Tab', 49: 'Space', 50: '`', 51: 'Backspace',
  115: 'Home', 116: 'PageUp', 117: 'Delete', 119: 'End', 121: 'PageDown', 123: 'Left', 124: 'Right', 125: 'Down', 126: 'Up',
  122: 'F1', 120: 'F2', 99: 'F3', 118: 'F4', 96: 'F5', 97: 'F6', 98: 'F7', 100: 'F8', 101: 'F9', 109: 'F10', 103: 'F11',
  111: 'F12', 105: 'F13', 107: 'F14', 113: 'F15', 106: 'F16', 64: 'F17', 79: 'F18', 80: 'F19', 90: 'F20',
};

/**
 * The enabled shortcuts in macOS's keyboard settings (com.apple.symbolichotkeys, as JSON), as accelerators.
 * Each entry's parameters are [character, virtual key code, modifier flags].
 */
export function systemHotKeys(prefs: unknown): string[] {
  const all = (prefs as { AppleSymbolicHotKeys?: Record<string, unknown> } | null)?.AppleSymbolicHotKeys;
  if (!all || typeof all !== 'object') return [];
  const out: string[] = [];
  for (const entry of Object.values(all)) {
    const e = entry as { enabled?: unknown; value?: { parameters?: unknown } };
    const params = e?.value?.parameters;
    if (!(e.enabled === true || e.enabled === 1) || !Array.isArray(params)) continue;
    const key = KEY_CODES[Number(params[1])];
    const flags = Number(params[2]);
    if (!key || !Number.isFinite(flags)) continue;
    const mods = [[0x40000, 'Control'], [0x80000, 'Alt'], [0x20000, 'Shift'], [0x100000, 'Command']] as const;
    const accel = [...mods.filter(([bit]) => flags & bit).map(([, m]) => m), key].join('+');
    if (parse(accel)) out.push(accel);
  }
  return out;
}
