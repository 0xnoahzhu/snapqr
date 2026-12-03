import { app, BrowserWindow, protocol, screen, type WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import type { RegionChoice } from '../shared/ipc';
import type { Detection, Message, OverlayInit, ResultsView } from '../shared/types';
import type { DisplayShot } from './capture';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';

export type { RegionChoice };

/** Screenshots and scanned images served to SnapQR's pages as snapqr://capture/<token>. */
const images = new Map<string, Buffer>();

export const CAPTURE_SCHEME = 'snapqr';

export function registerCaptureProtocol(): void {
  protocol.handle(CAPTURE_SCHEME, (req) => {
    const token = new URL(req.url).pathname.slice(1);
    const png = images.get(token);
    if (!png) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
  });
}

/** Makes a PNG available to SnapQR's pages; drop it with forgetImage when the page closes. */
export function serveImage(png: Buffer): { token: string; url: string } {
  const token = randomUUID();
  images.set(token, png);
  return { token, url: `${CAPTURE_SCHEME}://capture/${token}` };
}

export function forgetImage(token: string): void {
  images.delete(token);
}

interface OverlayWindow {
  shot: DisplayShot;
  token: string;
  url: string;
  win: BrowserWindow;
  detections: Detection[] | null;
}

/**
 * The frozen screen, one window per display. First the user picks a code or drags a box around one (Snap Area);
 * then the codes found stay highlighted and a card beside the chosen one shows what it is. Full Screen starts on the
 * results. It closes with Esc, a click away from the codes, or once a code is opened.
 */
export class RegionSession {
  private readonly overlays: OverlayWindow[] = [];
  private waiter: ((c: RegionChoice) => void) | null = null;
  private results: ResultsView | null = null;
  private isClosed = false;
  private onClosed!: () => void;
  /** Resolves when the windows are gone. */
  readonly closed: Promise<void>;

  constructor(shots: DisplayShot[], results: ResultsView | null = null) {
    this.closed = new Promise((r) => (this.onClosed = r));
    this.results = results;
    const cursor = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const focusOn = results?.items[0]?.displayIndex;
    for (const shot of shots) {
      const { token, url } = serveImage(shot.image.toPNG());
      const { bounds } = shot.display;
      const win = new BrowserWindow({
        ...bounds,
        show: false,
        frame: false,
        transparent: false,
        backgroundColor: '#000000',
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        hasShadow: false,
        enableLargerThanScreen: true,
        alwaysOnTop: true,
        webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() },
      });
      win.setAlwaysOnTop(true, 'screen-saver');
      if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
      win.setBounds(bounds);
      win.once('ready-to-show', () => {
        win.setBounds(bounds); // again: Windows can misplace windows across monitors with different DPI
        win.show();
        if (focusOn !== undefined ? shot.index === focusOn : shot.display.id === cursor.id) {
          app.focus({ steal: true });
          win.focus();
        }
      });
      registerUi(win.webContents);
      win.on('closed', () => this.close());
      void win.loadFile(pagePath('overlay'));
      this.overlays.push({ shot, token, url, win, detections: null });
    }
  }

  private find(sender: WebContents): OverlayWindow | undefined {
    return this.overlays.find((o) => !o.win.isDestroyed() && o.win.webContents === sender);
  }

  private send<C extends 'overlay:results' | 'overlay:note'>(channel: C, payload: C extends 'overlay:results' ? ResultsView : Message): void {
    for (const o of this.overlays) if (!o.win.isDestroyed()) o.win.webContents.send(channel, payload);
  }

  init(sender: WebContents): OverlayInit | null {
    const o = this.find(sender);
    if (!o) return null;
    const { bounds, workArea } = o.shot.display;
    return {
      displayIndex: o.shot.index,
      imageUrl: o.url,
      width: o.shot.display.bounds.width,
      height: o.shot.display.bounds.height,
      inset: {
        top: workArea.y - bounds.y,
        left: workArea.x - bounds.x,
        bottom: bounds.y + bounds.height - (workArea.y + workArea.height),
        right: bounds.x + bounds.width - (workArea.x + workArea.width),
      },
      detections: o.detections,
      results: this.results,
    };
  }

  owns(sender: WebContents): boolean {
    return !!this.find(sender);
  }

  setDetections(displayIndex: number, detections: Detection[]): void {
    const o = this.overlays.find((x) => x.shot.index === displayIndex);
    if (!o || o.win.isDestroyed()) return;
    o.detections = detections;
    o.win.webContents.send('overlay:detections', detections);
  }

  /** The next pick (a box, a code, all codes, or cancel). */
  next(): Promise<RegionChoice> {
    return new Promise((r) => (this.waiter = r));
  }

  choose(choice: RegionChoice): void {
    // Once the results show, the only choice left is closing.
    if (this.results || choice.kind === 'cancel') return this.close();
    const w = this.waiter;
    this.waiter = null;
    w?.(choice);
  }

  /** Nothing in what was picked: say so and let the user try again. */
  note(message: Message): void {
    this.send('overlay:note', message);
  }

  showResults(results: ResultsView): void {
    if (this.isClosed) return;
    this.results = results;
    this.send('overlay:results', results);
    this.focusSelected();
  }

  select(index: number): void {
    if (!this.results || index < 0 || index >= this.results.items.length) return;
    this.results = { ...this.results, selected: index };
    this.send('overlay:results', this.results);
    this.focusSelected();
  }

  /** Keys (Tab, Esc) go to the display whose code is chosen. */
  private focusSelected(): void {
    const item = this.results?.items[this.results.selected];
    const o = item && this.overlays.find((x) => x.shot.index === item.displayIndex);
    if (o && !o.win.isDestroyed()) o.win.focus();
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    for (const o of this.overlays) {
      forgetImage(o.token);
      if (!o.win.isDestroyed()) o.win.destroy();
    }
    this.waiter?.({ kind: 'cancel' });
    this.waiter = null;
    this.onClosed();
  }
}
