import { test } from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { decode } from '../main/decode-worker';

/** Draws QR codes onto a white RGBA canvas, like a screenshot with several codes on it. */
function canvas(width: number, height: number, codes: { text: string; x: number; y: number; module: number; bgra?: boolean }[]) {
  const data = new Uint8Array(width * height * 4).fill(255);
  for (const c of codes) {
    const qr = QRCode.create(c.text, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    for (let r = 0; r < n; r++)
      for (let col = 0; col < n; col++) {
        if (!qr.modules.get(r, col)) continue;
        for (let dy = 0; dy < c.module; dy++)
          for (let dx = 0; dx < c.module; dx++) {
            const i = ((c.y + r * c.module + dy) * width + c.x + col * c.module + dx) * 4;
            data[i] = data[i + 1] = data[i + 2] = 0;
          }
      }
  }
  return data;
}

test('finds every QR code in one screenshot', async () => {
  const width = 1600;
  const height = 900;
  const data = canvas(width, height, [
    { text: 'https://example.com/a', x: 100, y: 100, module: 6 },
    { text: 'WIFI:T:WPA;S:Home;P:secret;;', x: 900, y: 300, module: 5 },
    { text: 'small one', x: 600, y: 700, module: 3 },
  ]);
  const codes = await decode({ id: 1, width, height, data, bgra: true });
  const texts = codes.map((c) => c.text).sort();
  assert.deepEqual(texts, ['WIFI:T:WPA;S:Home;P:secret;;', 'https://example.com/a', 'small one'].sort());
  const a = codes.find((c) => c.text === 'https://example.com/a')!;
  assert.equal(a.format, 'QRCode');
  assert.ok(Math.abs(a.points[0].x - 100) < 10 && Math.abs(a.points[0].y - 100) < 10, `corner ${JSON.stringify(a.points[0])}`);
});

test('returns nothing for an empty screen', async () => {
  const codes = await decode({ id: 2, width: 400, height: 300, data: new Uint8Array(400 * 300 * 4).fill(255), bgra: false });
  assert.deepEqual(codes, []);
});
