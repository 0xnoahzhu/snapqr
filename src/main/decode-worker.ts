// Runs zxing-wasm off the main thread so the tray, hotkeys and IPC stay responsive
// while a 5K screenshot is being decoded.
import { parentPort } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';

export interface DecodeRequest {
  id: number;
  width: number;
  height: number;
  /** 4 bytes per pixel. */
  data: Uint8Array;
  /** Electron's NativeImage.toBitmap() is BGRA; zxing expects RGBA. */
  bgra: boolean;
}

export interface RawCode {
  text: string;
  format: string;
  /** Corners in image pixels: top-left, top-right, bottom-right, bottom-left. */
  points: { x: number; y: number }[];
}

export type DecodeResponse = { id: number; codes: RawCode[] } | { id: number; error: string };

const wasm = readFileSync(join(__dirname, 'zxing_reader.wasm'));
prepareZXingModule({
  overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer },
});

const options: ReaderOptions = {
  formats: ['QRCode', 'MicroQRCode', 'RMQRCode', 'DataMatrix', 'Aztec', 'PDF417'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  maxNumberOfSymbols: 64,
};

export async function decode(req: DecodeRequest): Promise<RawCode[]> {
  const { data, width, height } = req;
  if (!width || !height) return [];
  if (req.bgra) {
    for (let i = 0; i < data.length; i += 4) {
      const b = data[i];
      data[i] = data[i + 2];
      data[i + 2] = b;
    }
  }
  const results = await readBarcodes({ data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), width, height, colorSpace: 'srgb' } as ImageData, options);
  return results
    .filter((r) => r.isValid && r.text)
    .map((r) => ({
      text: r.text,
      format: r.format,
      points: [r.position.topLeft, r.position.topRight, r.position.bottomRight, r.position.bottomLeft].map((p) => ({ x: p.x, y: p.y })),
    }));
}

parentPort?.on('message', (req: DecodeRequest) => {
  decode(req).then(
    (codes) => parentPort!.postMessage({ id: req.id, codes } satisfies DecodeResponse),
    (err: unknown) => parentPort!.postMessage({ id: req.id, error: String(err) } satisfies DecodeResponse),
  );
});
