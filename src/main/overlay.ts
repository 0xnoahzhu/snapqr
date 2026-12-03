import { app, BrowserWindow, protocol, screen, type WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import type { RegionChoice } from '../shared/ipc';
import type { Detection, OverlayInit } from '../shared/types';
import type { DisplayShot } from './capture';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';

export type { RegionChoice };

/** Screenshots served to the overlay pages as snapqr://capture/<token>. */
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

interface OverlayWindow {
  shot: DisplayShot;
  token: string;
  win: BrowserWindow;
  detections: Detection[] | null;
}

/** One region-selection pass: a frozen screenshot per display that the user drags or clicks on. */
export class RegionSession {
  private readonly overlays: OverlayWindow[] = [];
  private resolve!: (c: RegionChoice) => void;
  readonly result: Promise<RegionChoice>;
  private done = false;

  constructor(shots: DisplayShot[]) {
    this.result = new Promise((r) => (this.resolve = r));
    const cursor = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    for (const shot of shots) {
      const token = randomUUID();
      images.set(token, shot.image.toPNG());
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
        if (shot.display.id === cursor.id) {
          app.focus({ steal: true });
          win.focus();
        }
      });
      registerUi(win.webContents);
      win.on('closed', () => this.finish({ kind: 'cancel' }));
      void win.loadFile(pagePath('overlay'));
      this.overlays.push({ shot, token, win, detections: null });
    }
  }

  private find(sender: WebContents): OverlayWindow | undefined {
    return this.overlays.find((o) => !o.win.isDestroyed() && o.win.webContents === sender);
  }

  init(sender: WebContents): OverlayInit | null {
    const o = this.find(sender);
    if (!o) return null;
    const { bounds, workArea } = o.shot.display;
    return {
      displayIndex: o.shot.index,
      imageUrl: `${CAPTURE_SCHEME}://capture/${o.token}`,
      width: o.shot.display.bounds.width,
      height: o.shot.display.bounds.height,
      inset: {
        top: workArea.y - bounds.y,
        left: workArea.x - bounds.x,
        bottom: bounds.y + bounds.height - (workArea.y + workArea.height),
        right: bounds.x + bounds.width - (workArea.x + workArea.width),
      },
      detections: o.detections,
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

  finish(choice: RegionChoice): void {
    if (this.done) return;
    this.done = true;
    for (const o of this.overlays) {
      images.delete(o.token);
      if (!o.win.isDestroyed()) o.win.destroy();
    }
    this.resolve(choice);
  }
}
