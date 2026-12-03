// The Settings window: its own titled window, opened from the menu bar icon's right-click menu.
// It is independent of the panel: opening it leaves the panel alone, and the panel hiding leaves it open.
import { app, BrowserWindow, nativeTheme } from 'electron';
import { showInDock } from './dock';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi, t } from './state';
import { onSettingsChange } from './store';

const WIDTH = 460;

let win: BrowserWindow | null = null;
/** Shown once the page has reported its height, so the window doesn't open at the wrong size. */
let sized = false;

function create(): BrowserWindow {
  const w = new BrowserWindow({
    width: WIDTH,
    height: 520,
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    minimizable: true,
    fullscreenable: false,
    title: t('settings'),
    // The page's own background, so the window doesn't flash white in dark mode.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1f1f27' : '#f5f5f9',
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
  w.on('closed', () => {
    win = null;
    sized = false;
  });
  void w.loadFile(pagePath('settings'));
  return w;
}

function bringForward(w: BrowserWindow): void {
  if (process.platform === 'darwin') app.focus({ steal: true });
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
}

export function openSettings(): void {
  if (win && !win.isDestroyed()) {
    if (sized) bringForward(win);
    return;
  }
  win = create();
  win.center();
}

export function isSettingsWindow(wc: Electron.WebContents): boolean {
  return !!win && !win.isDestroyed() && win.webContents === wc;
}

/** Called by the Settings page whenever its content height changes. */
export function resizeSettings(sender: Electron.WebContents, height: number): void {
  if (!win || win.webContents !== sender) return;
  win.setContentSize(WIDTH, Math.max(120, Math.ceil(height)));
  if (!sized) {
    sized = true;
    win.center();
    bringForward(win);
  }
}

export function watchSettingsWindow(): void {
  // The title follows the language.
  onSettingsChange((next, prev) => {
    if (win && next.language !== prev.language) win.setTitle(t('settings'));
  });
  nativeTheme.on('updated', () => win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#1f1f27' : '#f5f5f9'));
}
