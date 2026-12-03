import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICES } from '../shared/devices';
import { deviceView } from '../shared/shell';

test('every device lays out in every orientation', () => {
  assert.equal(DEVICES.length, 48);
  assert.equal(new Set(DEVICES.map((d) => d.id)).size, DEVICES.length);
  for (const d of DEVICES) {
    for (const [land, span] of [[false, false], [true, false], [false, true]] as const) {
      const v = deviceView(d, land, span, 1400, 860);
      const nums = [v.w, v.h, v.scale, ...[...v.under, ...v.over, v.screen].flatMap((p) => [p.x, p.y, p.w, p.h])];
      assert.ok(nums.every(Number.isFinite), `${d.id} has a bad number`);
      assert.ok(v.scale > 0 && v.scale <= 1, `${d.id} scale ${v.scale}`);
      assert.ok(v.w <= 1400 && v.h <= 860, `${d.id} does not fit: ${v.w}×${v.h}`);
      // The page sits inside the screen.
      assert.ok(v.page.x >= 0 && v.page.y >= 0, `${d.id} page origin`);
      assert.ok(v.page.x + v.page.w <= v.screen.w + 0.5 && v.page.y + v.page.h <= v.screen.h + 0.5, `${d.id} page overflows the screen`);
      assert.ok(v.page.cssW > 100 && v.page.cssH > 100, `${d.id} viewport ${v.page.cssW}×${v.page.cssH}`);
    }
  }
});

test('landscape swaps the viewport and foldables unfold', () => {
  const pro = DEVICES.find((d) => d.id === 'iphone-16-pro')!;
  assert.equal(deviceView(pro, false, false, 2000, 2000).viewport, '402 × 874');
  assert.equal(deviceView(pro, true, false, 2000, 2000).viewport, '874 × 402');
  const fold = DEVICES.find((d) => d.span)!;
  const open = deviceView(fold, false, true, 2000, 2000);
  assert.ok(open.spanned && open.canFold);
  assert.equal(open.viewport, `${fold.span!.w} × ${fold.span!.h}`);
});

test('the frame body is inside the drawing and turns with the device', () => {
  for (const d of DEVICES) {
    for (const land of [false, true]) {
      const v = deviceView(d, land, false, 1400, 860);
      const f = v.frame;
      assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= v.w + 0.5 && f.y + f.h <= v.h + 0.5, `${d.id} frame outside the drawing`);
      assert.ok(f.r >= 0 && f.r * 2 <= Math.min(f.w, f.h), `${d.id} frame radius ${f.r}`);
      // The screen is inside the frame.
      assert.ok(v.screen.x >= f.x && v.screen.y >= f.y && v.screen.x + v.screen.w <= f.x + f.w + 0.5, `${d.id} screen outside frame`);
    }
  }
  const pro = DEVICES.find((d) => d.id === 'iphone-16-pro')!;
  const p = deviceView(pro, false, false, 2000, 2000).frame;
  const l = deviceView(pro, true, false, 2000, 2000).frame;
  assert.equal(p.w, l.h);
  assert.equal(p.h, l.w);
});
