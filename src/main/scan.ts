import { nativeImage, type NativeImage } from 'electron';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { parseContent } from '../shared/parse';
import type { Detection, Message, PlacedResult, ResultsView, ScanResult, ScanSource, StatusPayload } from '../shared/types';
import { captureDisplays, screenAccess, type DisplayShot } from './capture';
import { copyText, readClipboardImage } from './clipboard';
import { bbox, decodeCrop, decodeImage, dedupe, type RawCode } from './decoder';
import { RegionSession } from './overlay';
import { hidePanelForCapture, sendToPanel, showPanel } from './panel';
import { needsRestart } from './permission';
import { addHistory, getSettings } from './store';
import { t } from './state';
import { flashTrayDone } from './tray';
import { openViewer } from './viewer';

let busy = false;
let session: RegionSession | null = null;

export function activeRegionSession(): RegionSession | null {
  return session;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function status(payload: StatusPayload): void {
  sendToPanel('status', payload);
  showPanel();
}

const PERMISSION_HELP: StatusPayload = { level: 'error', message: { key: 'needPermission' }, action: 'grant-screen-access' };
const RESTART_HELP: StatusPayload = { level: 'info', message: { key: 'permRestart' }, action: 'restart' };

/** Small picture of the code as it appeared, so several results can be told apart. */
function thumbnail(image: NativeImage, points: RawCode['points']): string | undefined {
  try {
    const b = bbox(points);
    const pad = Math.max(b.w, b.h) * 0.12;
    const size = image.getSize();
    const x = Math.max(0, Math.floor(b.x - pad));
    const y = Math.max(0, Math.floor(b.y - pad));
    const w = Math.min(size.width - x, Math.ceil(b.w + pad * 2));
    const h = Math.min(size.height - y, Math.ceil(b.h + pad * 2));
    if (w < 2 || h < 2) return undefined;
    const crop = image.crop({ x, y, width: w, height: h });
    const target = 112;
    const scaled = Math.max(w, h) > target ? crop.resize(w >= h ? { width: target, quality: 'good' } : { height: target, quality: 'good' }) : crop;
    return scaled.toDataURL();
  } catch {
    return undefined;
  }
}

/** A code found, where it is (in the image's pixels), and the image it was found in. */
interface Found {
  code: RawCode;
  image: NativeImage;
  displayIndex: number;
  /** Image pixels to the coordinates the results are shown in (DIPs on a display, pixels in the viewer). */
  scale: number;
  /** Where the image sits in those coordinates (a box picked on the screen). */
  offset?: { x: number; y: number };
}

function toPlaced(found: Found[], source: ScanSource): PlacedResult[] {
  const time = Date.now();
  return dedupe(found.map((f) => ({ ...f, text: f.code.text }))).map(({ code, image, displayIndex, scale, offset }) => ({
    result: { id: randomUUID(), text: code.text, format: code.format, parsed: parseContent(code.text), thumb: thumbnail(image, code.points), source, time },
    displayIndex,
    points: code.points.map((p) => ({ x: p.x / scale + (offset?.x ?? 0), y: p.y / scale + (offset?.y ?? 0) })),
  }));
}

/** Saves what was found and copies a single code when that setting is on. */
function deliver(items: PlacedResult[], empty: Message): ResultsView {
  const view: ResultsView = { items, selected: 0 };
  if (!items.length) return { ...view, note: empty };
  const results: ScanResult[] = items.map((i) => i.result);
  addHistory(results);
  if (results.length === 1 && getSettings().autoCopySingle) {
    void copyText(results[0].text);
    view.autoCopied = true;
    flashTrayDone();
  }
  return view;
}

/** The window was open before the capture moved it out of the way. */
let hiddenForCapture = false;

/** Once the frozen screen closes: the window comes back if it was open. */
function restorePanel(): void {
  if (hiddenForCapture) showPanel();
  hiddenForCapture = false;
}

/** Hides the SnapQR window so it is not in the screenshot, then captures every display. */
async function captureWithoutPanel(): Promise<DisplayShot[] | null> {
  const access = screenAccess();
  if (access === 'denied' || access === 'restricted') {
    status(PERMISSION_HELP);
    return null;
  }
  // macOS lets SnapQR see the screen only after a restart; until then a capture shows just the wallpaper.
  if (needsRestart()) {
    status(RESTART_HELP);
    return null;
  }
  hiddenForCapture = hidePanelForCapture();
  if (hiddenForCapture) await delay(160);
  let shots: DisplayShot[];
  try {
    shots = await captureDisplays();
  } catch (err) {
    console.error('[snapqr] capture failed:', err);
    status({ level: 'error', message: { key: 'captureFailed', params: { x: String(err) } } });
    return null;
  }
  // The first capture on macOS triggers the permission prompt and returns only the wallpaper.
  if (process.platform === 'darwin' && screenAccess() !== 'granted') {
    status(PERMISSION_HELP);
    return null;
  }
  if (!shots.length) {
    status({ level: 'error', message: { key: 'captureFailed', params: { x: 'no displays' } } });
    return null;
  }
  return shots;
}

async function exclusive(fn: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (err) {
    console.error('[snapqr] scan failed:', err);
    session?.close();
    status({ level: 'error', message: { key: 'scanFailed', params: { x: String(err) } } });
  } finally {
    busy = false;
  }
}

/** Shows the results on the frozen screen until the user closes it. */
async function showOnScreen(s: RegionSession, view: ResultsView): Promise<void> {
  s.showResults(view);
  await s.closed;
}

/** One step: capture every display, decode everything visible, and show it there. */
export function scanScreen(): Promise<void> {
  return exclusive(async () => {
    const shots = await captureWithoutPanel();
    if (!shots) return restorePanel();
    const found = await Promise.all(shots.map(async (shot) => (await decodeImage(shot.image)).map((code): Found => ({ code, image: shot.image, displayIndex: shot.index, scale: shot.scale }))));
    const view = deliver(toPlaced(found.flat(), 'screen'), { key: 'noCodesScreen' });
    session = new RegionSession(shots, view);
    await session.closed;
    session = null;
    restorePanel();
  });
}

function toDetections(codes: RawCode[], shot: DisplayShot): Detection[] {
  return codes.map((code, index) => {
    const points = code.points.map((p) => ({ x: p.x / shot.scale, y: p.y / shot.scale }));
    return { index, points, box: bbox(points), preview: code.text.slice(0, 160), kind: parseContent(code.text).kind };
  });
}

/** Freeze the screen; the user drags a box or clicks a highlighted code, and its card shows beside it. */
export function scanRegion(): Promise<void> {
  return exclusive(async () => {
    const shots = await captureWithoutPanel();
    if (!shots) return restorePanel();
    session = new RegionSession(shots);
    const current = session;

    // Detect codes in the background so the overlay can highlight them for one-click picking.
    const detected = new Map<number, Promise<RawCode[]>>();
    for (const shot of shots) {
      const p = decodeImage(shot.image).catch(() => [] as RawCode[]);
      detected.set(shot.index, p);
      void p.then((codes) => current.setDetections(shot.index, toDetections(codes, shot)));
    }

    // Until something is found: a box with no code in it says so, and the user can try again.
    for (;;) {
      const choice = await current.next();
      if (choice.kind === 'cancel') break;
      let found: Found[] = [];
      let empty: Message = { key: 'noCodesRegion' };
      if (choice.kind === 'all') {
        const all = await Promise.all(shots.map(async (s) => (await detected.get(s.index)!).map((code): Found => ({ code, image: s.image, displayIndex: s.index, scale: s.scale }))));
        found = all.flat();
        empty = { key: 'noCodesScreen' };
      } else {
        const shot = shots.find((s) => s.index === choice.displayIndex);
        if (!shot) continue;
        if (choice.kind === 'pick') {
          const code = (await detected.get(shot.index)!)[choice.index];
          if (code) found = [{ code, image: shot.image, displayIndex: shot.index, scale: shot.scale }];
        } else {
          const size = shot.image.getSize();
          const x = Math.max(0, Math.round(choice.rect.x * shot.scale));
          const y = Math.max(0, Math.round(choice.rect.y * shot.scale));
          const width = Math.min(size.width - x, Math.round(choice.rect.w * shot.scale));
          const height = Math.min(size.height - y, Math.round(choice.rect.h * shot.scale));
          if (width < 4 || height < 4) continue;
          const crop = shot.image.crop({ x, y, width, height });
          const codes = await decodeCrop(crop);
          found = codes.map((code) => ({ code, image: crop, displayIndex: shot.index, scale: shot.scale, offset: { x: x / shot.scale, y: y / shot.scale } }));
        }
      }
      const view = deliver(toPlaced(found, choice.kind === 'all' ? 'screen' : 'region'), empty);
      if (!view.items.length) {
        current.note(empty);
        continue;
      }
      await showOnScreen(current, view);
      break;
    }
    current.close();
    session = null;
    restorePanel();
  });
}

/** An image from a file or the clipboard opens in the viewer, its codes marked the same way. */
async function scanNativeImage(image: NativeImage, source: ScanSource, title: string, unreadable: Message): Promise<void> {
  if (image.isEmpty()) return status({ level: 'error', message: unreadable });
  const codes = await decodeCrop(image);
  const view = deliver(toPlaced(codes.map((code): Found => ({ code, image, displayIndex: 0, scale: 1 })), source), { key: 'noCodesImage' });
  openViewer(image, title, view);
}

export function scanFile(path: string): Promise<void> {
  return exclusive(() => scanNativeImage(nativeImage.createFromPath(path), 'image', basename(path), { key: 'cantReadImage' }));
}

export function scanClipboard(): Promise<void> {
  return exclusive(async () => scanNativeImage(await readClipboardImage(), 'clipboard', t('pastedImage'), { key: 'noClipboardImage' }));
}
