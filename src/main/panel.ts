import { app, autoUpdater, BrowserWindow, screen, type Rectangle } from 'electron';
import type { ScanResult, Settings } from '../shared/types';
import { setInDock } from './dock';
import { setGlassAlpha } from './glassAlpha';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';
import { getSettings, onSettingsChange, updateSettings } from './store';

export const PANEL_WIDTH = 380;

/**
 * Glass blur levels 1..4 → how strongly the macOS material shows (main/glassAlpha.ts): the rest is a clear view of
 * what is behind the panel. Level 0 has no material at all.
 */
const BLUR_STRENGTH = [0.45, 0.65, 0.82, 1];

let win: BrowserWindow | null = null;
let height = 420;
let placing = false;
/** When the window last lost focus: a click on the menu bar icon may take the focus away before it toggles. */
let blurredAt = 0;
/** SnapQR is quitting: the window really closes instead of hiding. */
let quitting = false;

function applyEffect(w: BrowserWindow, s: Settings): void {
  if (process.platform !== 'darwin') return;
  const blur = s.effect === 'glass' && s.blurLevel > 0;
  w.setVibrancy(blur ? 'popover' : null);
  if (blur) setGlassAlpha(w, BLUR_STRENGTH[s.blurLevel - 1] ?? 1);
}

export function createPanel(): BrowserWindow {
  const s = getSettings();
  win = new BrowserWindow({
    width: PANEL_WIDTH,
    height,
    show: false,
    // The red, yellow and green buttons sit at the top left of the page's own top bar.
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 16, y: 17 },
    resizable: false,
    maximizable: false,
    fullscreenable: false,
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

  win.on('blur', () => (blurredAt = Date.now()));
  // The red button closes it like ⌘W: SnapQR stays in the menu bar, and the window is ready for next time.
  // An update installing quits too (it sends before-quit-for-update instead of before-quit).
  app.on('before-quit', () => (quitting = true));
  autoUpdater.on('before-quit-for-update', () => (quitting = true));
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    hidePanel();
  });
  win.on('moved', () => {
    if (placing || !win) return;
    const b = win.getBounds();
    updateSettings({ panelPos: { x: b.x, y: b.y } });
  });
  // The next time it opens it starts over: the list, no search, no filter, nothing open.
  win.on('hide', () => win?.webContents.send('panel:reset', null));
  win.on('closed', () => (win = null));
  onSettingsChange((next, prev) => {
    if (!win) return;
    if (next.effect !== prev.effect || next.blurLevel !== prev.blurLevel) applyEffect(win, next);
  });
  void win.loadFile(pagePath('panel'));
  return win;
}

export function panelWindow(): BrowserWindow | null {
  return win && !win.isDestroyed() ? win : null;
}

/** Where the window goes: where the user left it, or near the top right of the main screen; always on a screen. */
function targetBounds(): Rectangle {
  const saved = getSettings().panelPos;
  const display = saved ? screen.getDisplayNearestPoint(saved) : screen.getPrimaryDisplay();
  const a = display.workArea;
  const x0 = saved?.x ?? a.x + a.width - PANEL_WIDTH - 24;
  const y0 = saved?.y ?? a.y + 24;
  const h = Math.min(height, a.height - 16);
  const x = Math.min(Math.max(x0, a.x), a.x + a.width - PANEL_WIDTH);
  const y = Math.min(Math.max(y0, a.y), a.y + a.height - h);
  return { x, y, width: PANEL_WIDTH, height: h };
}

function place(): void {
  if (!win) return;
  placing = true;
  win.setBounds(targetBounds());
  placing = false;
}

/** Called by the panel page whenever its content height changes. */
export function resizePanel(h: number): void {
  height = Math.max(60, Math.ceil(h));
  // The top edge stays where the user left the window; it grows downwards.
  place();
}

export function showPanel(): void {
  const w = panelWindow();
  if (!w) return;
  place();
  // Its page stopped and wasn't loaded again (main/recover.ts): try once more rather than show an empty window.
  if (w.webContents.isCrashed()) w.webContents.reload();
  if (process.platform === 'darwin') app.focus({ steal: true });
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
  // While it is open SnapQR has a Dock icon, so ⌘Tab finds the window when another app covers it.
  setInDock(w, true);
}

/** Closes the window; SnapQR stays in the menu bar, and leaves the Dock unless another of its windows is open. */
export function hidePanel(): void {
  const w = panelWindow();
  if (!w) return;
  w.hide();
  setInDock(w, false);
}

/** Moves the window out of a screen capture for a moment, keeping its Dock icon. True if it was showing. */
export function hidePanelForCapture(): boolean {
  const w = panelWindow();
  if (!w?.isVisible()) return false;
  w.hide();
  return true;
}

/**
 * The menu bar icon's left click, like a click on a Dock icon: a hidden or covered window comes to the front, and
 * one already in front hides. The click may take the focus away first, so a window that had it a moment ago counts
 * as in front.
 */
export function togglePanel(): void {
  const w = panelWindow();
  if (!w) return;
  const inFront = w.isFocused() || Date.now() - blurredAt < 250;
  if (w.isVisible() && !w.isMinimized() && inFront) hidePanel();
  else showPanel();
}

/** Show in SnapQR on a result card: the window opens on that code's details page. */
export function openCodeInPanel(r: ScanResult): void {
  sendToPanel('panel:open-code', r);
  showPanel();
}

export function sendToPanel(channel: string, payload?: unknown): void {
  panelWindow()?.webContents.send(channel, payload);
}
