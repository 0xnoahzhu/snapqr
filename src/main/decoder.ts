import { Worker } from 'node:worker_threads';
import { join, sep } from 'node:path';
import type { NativeImage } from 'electron';
import type { DecodeRequest, DecodeResponse, RawCode } from './decode-worker';

export type { RawCode };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (c: RawCode[]) => void; reject: (e: Error) => void }>();

function workerPath(): string {
  // Worker scripts cannot be loaded from inside an asar archive; electron-builder unpacks it.
  return join(__dirname, 'decode-worker.js').replace(`app.asar${sep}`, `app.asar.unpacked${sep}`);
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(workerPath());
  worker.on('message', (msg: DecodeResponse) => {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if ('error' in msg) p.reject(new Error(msg.error));
    else p.resolve(msg.codes);
  });
  worker.on('error', (err: Error) => {
    for (const p of pending.values()) p.reject(err);
    pending.clear();
    worker = null;
  });
  return worker;
}

/** Decodes raw pixels (RGBA, or BGRA when bgra is set) and returns every code found. */
export function decodePixels(data: Uint8Array, width: number, height: number, bgra: boolean): Promise<RawCode[]> {
  const id = nextId++;
  const req: DecodeRequest = { id, width, height, data, bgra };
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage(req, [data.buffer as ArrayBuffer]);
  });
}

/** Decodes a NativeImage. Point coordinates are in the image's pixels. */
export function decodeImage(image: NativeImage): Promise<RawCode[]> {
  const { width, height } = image.getSize();
  if (!width || !height) return Promise.resolve([]);
  // Copy so the buffer can be transferred to the worker without detaching Electron's memory.
  const data = new Uint8Array(image.toBitmap());
  return decodePixels(data, width, height, true);
}

/**
 * Decodes a small crop. Codes that fill only a few pixels decode more reliably
 * when scaled up, so a second pass at 2x runs if the first finds nothing.
 */
export async function decodeCrop(image: NativeImage): Promise<RawCode[]> {
  const first = await decodeImage(image);
  if (first.length) return first;
  const { width, height } = image.getSize();
  if (width * height > 1600 * 1600) return first;
  const factor = width < 400 && height < 400 ? 3 : 2;
  const big = image.resize({ width: width * factor, height: height * factor, quality: 'best' });
  const codes = await decodeImage(big);
  return codes.map((c) => ({ ...c, points: c.points.map((p) => ({ x: p.x / factor, y: p.y / factor })) }));
}

export function bbox(points: { x: number; y: number }[]): { x: number; y: number; w: number; h: number } {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Drops repeats of the same content (mirrored displays, identical stickers...). */
export function dedupe<T extends { text: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.text) ? false : (seen.add(i.text), true)));
}

export function terminateDecoder(): void {
  worker?.terminate();
  worker = null;
}
