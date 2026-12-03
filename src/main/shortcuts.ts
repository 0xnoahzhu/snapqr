import { globalShortcut } from 'electron';
import { scanRegion, scanScreen } from './scan';

export const SHORTCUTS = {
  region: 'Alt+Shift+S',
  screen: 'Alt+Shift+A',
} as const;

export function registerShortcuts(): void {
  const ok = [
    globalShortcut.register(SHORTCUTS.region, () => void scanRegion()),
    globalShortcut.register(SHORTCUTS.screen, () => void scanScreen()),
  ];
  if (ok.includes(false)) console.warn('[snapqr] some global shortcuts are taken by another app');
}

/** "Alt+Shift+S" → "⌥⇧S" on macOS. */
export function shortcutLabel(accel: string): string {
  if (process.platform !== 'darwin') return accel;
  return accel.replace('Alt+', '⌥').replace('Shift+', '⇧').replace('CommandOrControl+', '⌘');
}
