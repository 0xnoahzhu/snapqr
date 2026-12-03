import { app, BrowserWindow, screen, type Rectangle } from 'electron';
import type { Settings } from '../shared/types';
import { setGlassAlpha } from './glassAlpha';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';
import { getSettings, onSettingsChange, updateSettings } from './store';

export const PANEL_WIDTH = 380;
const MENUBAR_GAP = 6;

/**
 * Glass blur levels 1..4 → how strongly the macOS material shows (main/glassAlpha.ts): the rest is a clear view of
 * what is behind the panel. Level 0 has no material at all.
 */
const BLUR_STRENGTH = [0.45, 0.65, 0.82, 1];

let win: BrowserWindow | null = null;
let height = 420;
/** Anchor of the menu bar panel: the tray icon's bounds. */
let trayBounds: Rectangle | null = null;
/** While a dialog is open the panel must not hide on blur. */
let holdOpen = 0;
let placing = false;
/** When the panel last hid itself on blur: a click on the tray icon blurs it first, then toggles. */
let blurHiddenAt = 0;

function applyEffect(w: BrowserWindow, s: Settings): void {
  if (process.platform !== 'darwin') return;
  const blur = s.effect === 'glass' && s.blurLevel > 0;
  w.setVibrancy(blur ? 'popover' : null);
  if (blur) setGlassAlpha(w, BLUR_STRENGTH[s.blurLevel - 1] ?? 1);
}

function applyMode(w: BrowserWindow, s: Settings): void {
  const desktop = s.mode === 'desktop';
  w.setAlwaysOnTop(true, desktop ? 'floating' : 'pop-up-menu');
  w.setMovable(desktop);
}

export function createPanel(): BrowserWindow {
  const s = getSettings();
  win = new BrowserWindow({
    width: PANEL_WIDTH,
    height,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    roundedCorners: true,
    hasShadow: true,
    // Transparent, so that with blur off what's behind the panel shows through (with blur on, the material fills it).
    transparent: true,
    backgroundColor: '#00000000',
    visualEffectState: 'active',
    title: 'SnapQR',
    webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() },
  });
  registerUi(win.webContents);
  applyEffect(win, s);
  applyMode(win, s);
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });

  win.on('blur', () => {
    if (getSettings().mode === 'menubar' && !holdOpen && win?.isVisible()) {
      win.hide();
      blurHiddenAt = Date.now();
    }
  });
  win.on('moved', () => {
    if (placing || !win || getSettings().mode !== 'desktop') return;
    const b = win.getBounds();
    updateSettings({ panelPos: { x: b.x, y: b.y } });
  });
  // The next time it opens it starts over: the list, no search, no filter, nothing open.
  win.on('hide', () => win?.webContents.send('panel:reset', null));
  win.on('closed', () => (win = null));
  onSettingsChange((next, prev) => {
    if (!win) return;
    if (next.effect !== prev.effect || next.blurLevel !== prev.blurLevel) applyEffect(win, next);
    if (next.mode !== prev.mode) {
      applyMode(win, next);
      if (win.isVisible()) place();
    }
  });
  void win.loadFile(pagePath('panel'));
  return win;
}

export function panelWindow(): BrowserWindow | null {
  return win && !win.isDestroyed() ? win : null;
}

/** Where the panel goes: under the tray icon, or where the user left the desktop window. */
function targetBounds(): Rectangle {
  const s = getSettings();
  if (s.mode === 'desktop') {
    const saved = s.panelPos;
    const display = saved ? screen.getDisplayNearestPoint(saved) : screen.getPrimaryDisplay();
    const a = display.workArea;
    const x0 = saved?.x ?? a.x + a.width - PANEL_WIDTH - 24;
    const y0 = saved?.y ?? a.y + 24;
    const h = Math.min(height, a.height - 16);
    const x = Math.min(Math.max(x0, a.x), a.x + a.width - PANEL_WIDTH);
    const y = Math.min(Math.max(y0, a.y), a.y + a.height - h);
    return { x, y, width: PANEL_WIDTH, height: h };
  }
  const anchor = trayBounds ?? { x: screen.getCursorScreenPoint().x, y: 0, width: 0, height: 0 };
  const display = screen.getDisplayNearestPoint({ x: anchor.x, y: anchor.y });
  const a = display.workArea;
  const cx = anchor.x + anchor.width / 2;
  const x = Math.round(Math.min(Math.max(cx - PANEL_WIDTH / 2, a.x + 8), a.x + a.width - PANEL_WIDTH - 8));
  const y = a.y + MENUBAR_GAP;
  return { x, y, width: PANEL_WIDTH, height: Math.min(height, a.height - MENUBAR_GAP - 8) };
}

function place(): void {
  if (!win) return;
  placing = true;
  win.setBounds(targetBounds());
  placing = false;
}

export function setTrayBounds(b: Rectangle): void {
  trayBounds = b;
}

/** Called by the panel page whenever its content height changes. */
export function resizePanel(h: number): void {
  height = Math.max(60, Math.ceil(h));
  // The top edge stays put (under the menu bar, or where the user left the window); the panel grows downwards.
  place();
}

export function showPanel(): void {
  const w = panelWindow();
  if (!w) return;
  place();
  if (process.platform === 'darwin') app.focus({ steal: true });
  w.show();
  w.focus();
}

export function hidePanel(): void {
  panelWindow()?.hide();
}

export function togglePanel(): void {
  const w = panelWindow();
  if (w?.isVisible()) w.hide();
  else if (Date.now() - blurHiddenAt > 250) showPanel();
}

/** Runs fn (a dialog, a capture) without the menu bar panel hiding itself on blur. */
export async function keepPanelOpen<T>(fn: () => Promise<T>): Promise<T> {
  holdOpen++;
  try {
    return await fn();
  } finally {
    holdOpen--;
  }
}

export function sendToPanel(channel: string, payload?: unknown): void {
  panelWindow()?.webContents.send(channel, payload);
}
