// The Settings window: its own titled window, opened from the menu bar icon's right-click menu. Tabs on the left
// (General, Appearance, Shortcuts, Scanned codes, About), the chosen tab's settings on the right, as in macOS
// System Settings. It is independent of the SnapQR window: either can be open without the other.
import { app, BrowserWindow } from 'electron';
import type { SettingsTab } from '../shared/types';
import { showInDock } from './dock';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi, t } from './state';
import { onSettingsChange } from './store';

const WIDTH = 720;
const HEIGHT = 560;

let win: BrowserWindow | null = null;

function create(tab: SettingsTab): BrowserWindow {
  const w = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    minimizable: true,
    fullscreenable: false,
    title: t('settings'),
    // No title bar: the traffic lights sit at the top of the sidebar, which shows the macOS sidebar material.
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 20 },
    vibrancy: 'sidebar',
    backgroundColor: '#00000000',
    webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() },
  });
  registerUi(w.webContents);
  showInDock(w);
  // Esc and ⌘W close it, as in other Settings windows (SnapQR has no Window menu for ⌘W).
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'Escape' || ((input.meta || input.control) && input.key.toLowerCase() === 'w')) {
      e.preventDefault();
      w.close();
    }
  });
  w.once('ready-to-show', () => bringForward(w));
  w.on('closed', () => (win = null));
  void w.loadFile(pagePath('settings'), { query: { tab } });
  return w;
}

function bringForward(w: BrowserWindow): void {
  if (process.platform === 'darwin') app.focus({ steal: true });
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
}

/** Opens Settings, or brings it forward; with a tab, switches to it (About from the menu bar icon's menu). */
export function openSettings(tab?: SettingsTab): void {
  if (win && !win.isDestroyed()) {
    if (tab) win.webContents.send('settings:tab', tab);
    bringForward(win);
    return;
  }
  win = create(tab ?? 'general');
  win.center();
}

export function isSettingsWindow(wc: Electron.WebContents): boolean {
  return !!win && !win.isDestroyed() && win.webContents === wc;
}

export function watchSettingsWindow(): void {
  // The title (shown in the Dock's window list and Mission Control) follows the language.
  onSettingsChange((next, prev) => {
    if (win && next.language !== prev.language) win.setTitle(t('settings'));
  });
}
