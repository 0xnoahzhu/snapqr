// The image viewer: an image scanned from a file or the clipboard opens here, with its codes outlined and a card
// beside the chosen one, the same as on the screen after Snap Area. One viewer; a new image replaces the last.
import { app, BrowserWindow, nativeTheme, screen, type NativeImage, type WebContents } from 'electron';
import type { ResultsView, ViewerInit } from '../shared/types';
import { showInDock } from './dock';
import { devToolsAllowed } from './lockdown';
import { forgetImage, serveImage } from './overlay';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';

/** Height of the viewer's title bar (drawn by the page, under the traffic lights). */
const BAR = 52;
/** Room beside the image for the result card, so it doesn't cover a code that fills the image. */
const CARD = 360;

let win: BrowserWindow | null = null;
let current: { init: ViewerInit; token: string } | null = null;

/** The window's size: the image at its natural size in points (scaled down to fit the screen), and room for the card. */
function fit(width: number, height: number, scale: number): { width: number; height: number } {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const maxW = Math.min(1240, area.width * 0.85) - CARD;
  const maxH = Math.min(820, area.height * 0.85) - BAR;
  const w = width / scale;
  const h = height / scale;
  const k = Math.min(1, maxW / w, maxH / h);
  return { width: Math.max(640, Math.round(w * k) + CARD), height: Math.max(440, Math.round(h * k) + 32) + BAR };
}

export function openViewer(image: NativeImage, title: string, results: ResultsView): void {
  const size = image.getSize();
  const scale = image.getScaleFactors()[0] ?? 1;
  if (current) forgetImage(current.token);
  const { token, url } = serveImage(image.toPNG());
  current = { token, init: { imageUrl: url, width: size.width, height: size.height, title, results } };
  const bounds = fit(size.width, size.height, scale);

  if (win && !win.isDestroyed()) {
    win.setContentSize(bounds.width, bounds.height);
    win.setTitle(title);
    void win.loadFile(pagePath('viewer'));
    bringForward(win);
    return;
  }
  const w = new BrowserWindow({
    ...bounds,
    useContentSize: true,
    show: false,
    title,
    minWidth: 520,
    minHeight: 380,
    fullscreenable: false,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 20, y: 19 },
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#141416' : '#e6e6eb',
    webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() },
  });
  win = w;
  registerUi(w.webContents);
  showInDock(w);
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'Escape' || ((input.meta || input.control) && input.key.toLowerCase() === 'w')) {
      e.preventDefault();
      w.close();
    }
  });
  w.once('ready-to-show', () => bringForward(w));
  w.on('closed', () => {
    if (current) forgetImage(current.token);
    current = null;
    win = null;
  });
  w.center();
  void w.loadFile(pagePath('viewer'));
}

function bringForward(w: BrowserWindow): void {
  if (process.platform === 'darwin') app.focus({ steal: true });
  w.show();
  w.focus();
}

export function isViewer(wc: WebContents): boolean {
  return !!win && !win.isDestroyed() && win.webContents === wc;
}

export function viewerInit(wc: WebContents): ViewerInit | null {
  return isViewer(wc) && current ? current.init : null;
}
