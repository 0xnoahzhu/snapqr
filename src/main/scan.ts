import { nativeImage, type NativeImage } from 'electron';
import { randomUUID } from 'node:crypto';
import { parseContent } from '../shared/parse';
import type { Detection, Message, ResultsPayload, ScanResult, ScanSource, StatusPayload } from '../shared/types';
import { captureDisplays, screenAccess, type DisplayShot } from './capture';
import { copyText, readClipboardImage } from './clipboard';
import { bbox, decodeCrop, decodeImage, dedupe, type RawCode } from './decoder';
import { RegionSession } from './overlay';
import { hidePanelForCapture, sendToPanel, showPanel } from './panel';
import { needsRestart } from './permission';
import { addHistory, getSettings } from './store';
import { flashTrayDone } from './tray';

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

function toResults(items: { code: RawCode; image: NativeImage }[], source: ScanSource): ScanResult[] {
  const time = Date.now();
  return dedupe(items.map((i) => ({ ...i, text: i.code.text }))).map(({ code, image }) => ({
    id: randomUUID(),
    text: code.text,
    format: code.format,
    parsed: parseContent(code.text),
    thumb: thumbnail(image, code.points),
    source,
    time,
  }));
}

function deliver(source: ScanSource, results: ScanResult[], empty: Message): void {
  const payload: ResultsPayload = { source, results };
  if (!results.length) payload.empty = empty;
  else {
    addHistory(results);
    if (results.length === 1 && getSettings().autoCopySingle) {
      void copyText(results[0].text);
      payload.autoCopied = true;
      flashTrayDone();
    }
  }
  sendToPanel('results', payload);
  showPanel();
}

/** Hides the panel so it is not in the screenshot, then captures every display. */
/** The window was open before the capture moved it out of the way. */
let hiddenForCapture = false;

/** After a capture that found nothing to show (cancelled, too small): the window comes back if it was open. */
function restorePanel(): void {
  if (hiddenForCapture) showPanel();
  hiddenForCapture = false;
}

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
    sendToPanel('busy', false);
    status({ level: 'error', message: { key: 'scanFailed', params: { x: String(err) } } });
  } finally {
    busy = false;
  }
}

/** One step: capture every display and decode everything visible. */
export function scanScreen(): Promise<void> {
  return exclusive(async () => {
    const shots = await captureWithoutPanel();
    if (!shots) return;
    sendToPanel('busy', true);
    showPanel();
    const found = await Promise.all(shots.map(async (shot) => (await decodeImage(shot.image)).map((code) => ({ code, image: shot.image }))));
    sendToPanel('busy', false);
    deliver('screen', toResults(found.flat(), 'screen'), { key: 'noCodesScreen' });
  });
}

function toDetections(codes: RawCode[], shot: DisplayShot): Detection[] {
  return codes.map((code, index) => {
    const points = code.points.map((p) => ({ x: p.x / shot.scale, y: p.y / shot.scale }));
    return { index, points, box: bbox(points), preview: code.text.slice(0, 160), kind: parseContent(code.text).kind };
  });
}

/** Freeze the screen, let the user drag a box or click a highlighted code. */
export function scanRegion(): Promise<void> {
  return exclusive(async () => {
    const shots = await captureWithoutPanel();
    if (!shots) return;
    session = new RegionSession(shots);
    const current = session;

    // Detect codes in the background so the overlay can highlight them for one-click picking.
    const detected = new Map<number, Promise<RawCode[]>>();
    for (const shot of shots) {
      const p = decodeImage(shot.image).catch(() => [] as RawCode[]);
      detected.set(shot.index, p);
      void p.then((codes) => current.setDetections(shot.index, toDetections(codes, shot)));
    }

    const choice = await current.result;
    session = null;

    if (choice.kind === 'cancel') return restorePanel();
    if (choice.kind === 'all') {
      const all = await Promise.all(shots.map(async (s) => (await detected.get(s.index)!).map((code) => ({ code, image: s.image }))));
      return deliver('screen', toResults(all.flat(), 'screen'), { key: 'noCodesScreen' });
    }
    const shot = shots.find((s) => s.index === choice.displayIndex);
    if (!shot) return restorePanel();
    if (choice.kind === 'pick') {
      const code = (await detected.get(shot.index)!)[choice.index];
      return deliver('region', code ? toResults([{ code, image: shot.image }], 'region') : [], { key: 'noCodesRegion' });
    }
    const size = shot.image.getSize();
    const x = Math.max(0, Math.round(choice.rect.x * shot.scale));
    const y = Math.max(0, Math.round(choice.rect.y * shot.scale));
    const width = Math.min(size.width - x, Math.round(choice.rect.w * shot.scale));
    const height = Math.min(size.height - y, Math.round(choice.rect.h * shot.scale));
    if (width < 4 || height < 4) return restorePanel();
    sendToPanel('busy', true);
    showPanel();
    const crop = shot.image.crop({ x, y, width, height });
    const codes = await decodeCrop(crop);
    sendToPanel('busy', false);
    deliver('region', toResults(codes.map((code) => ({ code, image: crop })), 'region'), { key: 'noCodesRegion' });
  });
}

async function scanNativeImage(image: NativeImage, source: ScanSource, unreadable: Message): Promise<void> {
  if (image.isEmpty()) return status({ level: 'error', message: unreadable });
  sendToPanel('busy', true);
  const codes = await decodeCrop(image);
  sendToPanel('busy', false);
  deliver(source, toResults(codes.map((code) => ({ code, image })), source), { key: 'noCodesImage' });
}

export function scanFile(path: string): Promise<void> {
  return exclusive(() => scanNativeImage(nativeImage.createFromPath(path), 'image', { key: 'cantReadImage' }));
}

export function scanClipboard(): Promise<void> {
  return exclusive(async () => scanNativeImage(await readClipboardImage(), 'clipboard', { key: 'noClipboardImage' }));
}
