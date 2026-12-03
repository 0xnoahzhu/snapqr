import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SHORTCUTS, isReservedShortcut, isShortcut, shortcutFromKey, shortcutLabel, systemHotKeys } from '../shared/shortcuts';

const key = (code: string, mods: { meta?: boolean; ctrl?: boolean; alt?: boolean; shift?: boolean } = {}) =>
  shortcutFromKey({ code, metaKey: !!mods.meta, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, shiftKey: !!mods.shift });

test('key presses become accelerators', () => {
  assert.equal(key('KeyS', { alt: true, shift: true }), 'Alt+Shift+S');
  assert.equal(key('Digit4', { meta: true, shift: true }), 'Shift+Command+4');
  assert.equal(key('KeyQ', { meta: true, ctrl: true, alt: true, shift: true }), 'Control+Alt+Shift+Command+Q');
  assert.equal(key('F5', { ctrl: true }), 'Control+F5');
  assert.equal(key('Space', { alt: true }), 'Alt+Space');
  assert.equal(key('Slash', { meta: true }), 'Command+/');
  assert.equal(key('ArrowUp', { ctrl: true, alt: true }), 'Control+Alt+Up');
});

test('a key press needs ⌘, ⌃ or ⌥ and a real key', () => {
  assert.equal(key('KeyS'), null);
  assert.equal(key('KeyS', { shift: true }), null);
  assert.equal(key('AltLeft', { alt: true }), null);
  assert.equal(key('ShiftLeft', { alt: true, shift: true }), null);
  assert.equal(key('IntlBackslash', { alt: true }), null);
});

test('stored shortcuts are checked', () => {
  assert.ok(isShortcut(''));
  assert.ok(isShortcut(DEFAULT_SHORTCUTS.region));
  assert.ok(isShortcut('Control+Alt+Shift+Command+F12'));
  assert.ok(!isShortcut('Shift+S'));
  assert.ok(!isShortcut('Alt+Alt+S'));
  assert.ok(!isShortcut('Alt+Shift'));
  assert.ok(!isShortcut('Hyper+S'));
  assert.ok(!isShortcut(42));
});

test('labels use macOS symbols in menu order', () => {
  assert.equal(shortcutLabel('Alt+Shift+S'), '⌥⇧S');
  assert.equal(shortcutLabel('Shift+Command+4'), '⇧⌘4');
  assert.equal(shortcutLabel('Command+Control+Return'), '⌃⌘↩');
  assert.equal(shortcutLabel('Alt+Space'), '⌥Space');
  assert.equal(shortcutLabel(''), '');
});

test('macOS and app-wide shortcuts are refused', () => {
  assert.ok(isReservedShortcut('Command+C'));
  assert.ok(isReservedShortcut('Command+Q'));
  assert.ok(isReservedShortcut('Command+Shift+4'));
  assert.ok(isReservedShortcut('Control+Space'));
  assert.ok(!isReservedShortcut('Alt+Shift+S'));
  assert.ok(!isReservedShortcut('Control+Alt+Q'));
  assert.ok(isReservedShortcut('Control+Alt+Q', ['Alt+Control+Q']));
});

test("the user's macOS keyboard shortcuts are read", () => {
  const prefs = {
    AppleSymbolicHotKeys: {
      27: { enabled: true, value: { parameters: [96, 50, 1048576], type: 'standard' } },
      60: { enabled: true, value: { parameters: [32, 49, 262144], type: 'standard' } },
      52: { enabled: true, value: { parameters: [100, 2, 1572864], type: 'standard' } },
      32: { enabled: true, value: { parameters: [65535, 126, 8650752], type: 'standard' } },
      64: { enabled: false, value: { parameters: [32, 49, 1048576], type: 'standard' } },
      160: { enabled: true, value: { parameters: [65535, 65535, 0], type: 'standard' } },
    },
  };
  assert.deepEqual(systemHotKeys(prefs).sort(), ['Alt+Command+D', 'Command+`', 'Control+Space', 'Control+Up'].sort());
  assert.deepEqual(systemHotKeys(null), []);
});
