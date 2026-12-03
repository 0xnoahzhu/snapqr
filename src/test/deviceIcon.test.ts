import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceIconMask } from '../shared/deviceIcon';
import { DEVICES, getDevice } from '../shared/devices';

const SIZE = 32;

/** The bounding box of the mask's mostly solid pixels. */
function bounds(mask: Uint8Array) {
  let x0 = SIZE, y0 = SIZE, x1 = -1, y1 = -1;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (mask[y * SIZE + x] > 127) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, x0, y0, x1, y1 };
}

test('every device has an icon that fills the square without touching its edge', () => {
  for (const d of DEVICES) {
    const mask = deviceIconMask(d, SIZE);
    assert.equal(mask.length, SIZE * SIZE, d.id);
    const b = bounds(mask);
    assert.ok(Math.max(b.w, b.h) >= SIZE - 4, `${d.id} is ${b.w}×${b.h}`);
    assert.ok(b.x0 >= 1 && b.y0 >= 1 && b.x1 <= SIZE - 2 && b.y1 <= SIZE - 2, `${d.id} touches the edge`);
    // An outline, not a block: the screen's middle is clear.
    assert.equal(mask[(SIZE / 2) * SIZE + SIZE / 2 - 4], 0, `${d.id} is filled in`);
  }
});

test('icons keep the device shape', () => {
  const phone = bounds(deviceIconMask(getDevice('iphone-16-pro'), SIZE));
  assert.ok(phone.h > phone.w * 1.6, 'a phone is tall');
  const desktop = bounds(deviceIconMask(DEVICES.find((d) => d.name === 'Desktop 1080p')!, SIZE));
  assert.ok(desktop.w > desktop.h, 'a desktop display is wide');
});

test('phones look different: island, notch and home button', () => {
  const ids = ['iphone-16-pro', 'iphone-14', 'iphone-se'];
  for (const id of ids) assert.equal(getDevice(id).id, id);
  const masks = ids.map((id) => deviceIconMask(getDevice(id), SIZE).join());
  assert.equal(new Set(masks).size, ids.length);
});
