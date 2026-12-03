// Small device silhouettes for menus, drawn from the same frame data as the device window (shell.ts):
// the frame's outline and corners, a thick bezel's screen edge, cutouts (Dynamic Island, notch, punch-hole),
// the home button, a foldable's crease or hinge, and a laptop's, monitor's or hub's base.
// The result is an alpha mask: drawn in one colour it makes a template image that macOS tints to match the menu.
import type { Device } from './devices';
import { deviceView, type ShellPart } from './shell';

interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radii: top-left, top-right, bottom-right, bottom-left. */
  r: [number, number, number, number];
  /** Fill, or a stroke of this width drawn inside the edge. */
  stroke?: number;
}

/** A CSS border-radius of one or four px values, in the part's own scale. */
function radii(rad: string): [number, number, number, number] {
  const v = rad.split(/\s+/).map((p) => parseFloat(p) || 0);
  return v.length === 4 ? [v[0], v[1], v[2], v[3]] : [v[0], v[0], v[0], v[0]];
}

/** Signed distance from (px, py) to a rounded rectangle: negative inside. */
function distance(s: Shape, px: number, py: number): number {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const left = px < cx;
  const top = py < cy;
  const r = Math.min(top ? (left ? s.r[0] : s.r[1]) : left ? s.r[3] : s.r[2], s.w / 2, s.h / 2);
  const qx = Math.abs(px - cx) - s.w / 2 + r;
  const qy = Math.abs(py - cy) - s.h / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Frame and screen outlines, in icon px at 2x (1.1 pt and 0.7 pt). */
const FRAME_LINE = 2.2;
const SCREEN_LINE = 1.4;
/** The smallest a cutout is drawn, and a base's thinnest line, in icon px. */
const CUTOUT_MIN = 2.2;
const BASE_MIN = 1.8;

/** Grows a shape about its centre so that neither side is under `min`; corners stay round. */
function grow(s: Shape, min: number): Shape {
  const w = Math.max(s.w, min);
  const h = Math.max(s.h, min);
  const r = Math.min(w, h) / 2;
  return { ...s, x: s.x - (w - s.w) / 2, y: s.y - (h - s.h) / 2, w, h, r: s.r.map((n) => Math.max(n, r)) as Shape['r'] };
}

/** Thickens a long thin shape about its centre to at least `min` across. */
function thicken(s: Shape, min: number): Shape {
  if (s.w >= s.h) return s.h >= min ? s : { ...s, y: s.y - (min - s.h) / 2, h: min };
  return s.w >= min ? s : { ...s, x: s.x - (min - s.w) / 2, w: min };
}

/**
 * The icon's alpha mask, `size` × `size` px, row by row (0 = clear, 255 = solid).
 * Foldables are drawn open, with their crease or hinge.
 */
export function deviceIconMask(dev: Device, size = 32): Uint8Array {
  const v = deviceView(dev, false, dev.group === 'fold', 100_000, 100_000);
  const f = v.frame;
  const all = [f, ...v.base];
  const minX = Math.min(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const maxX = Math.max(...all.map((p) => p.x + p.w));
  const maxY = Math.max(...all.map((p) => p.y + p.h));
  const box = size - 2;
  const k = Math.min(box / (maxX - minX), box / (maxY - minY));
  const ox = (size - (maxX - minX) * k) / 2 - minX * k;
  const oy = (size - (maxY - minY) * k) / 2 - minY * k;
  const place = (p: { x: number; y: number; w: number; h: number }, r: [number, number, number, number], stroke?: number): Shape => ({
    x: ox + p.x * k,
    y: oy + p.y * k,
    w: p.w * k,
    h: p.h * k,
    r: r.map((n) => n * k) as Shape['r'],
    stroke,
  });

  const shapes: Shape[] = [place(f, [f.r, f.r, f.r, f.r], FRAME_LINE)];
  // A laptop's or monitor's base is thin at this size: give it a solid line at least.
  for (const b of v.base) shapes.push(thicken(place(b, radii(b.rad)), BASE_MIN));
  // A thick bezel (home-button phones, tablets, laptops, displays) shows the screen's edge.
  const s = v.screen;
  const bezel = Math.max(s.x - f.x, s.y - f.y, f.x + f.w - s.x - s.w, f.y + f.h - s.y - s.h) * k;
  if (bezel >= 2.4) shapes.push(place(s, [s.r, s.r, s.r, s.r], SCREEN_LINE));
  const inside = place(f, [0, 0, 0, 0]).y + FRAME_LINE; // the frame line's inner edge
  const screenLong = Math.max(s.w, s.h) * k;
  for (const p of v.over as ShellPart[]) {
    if (p.homeBar) continue;
    const shape = place(p, radii(p.rad), /inset 0 0 0 2\.5px/.test(p.sh) ? 1 : undefined);
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const onScreen = cx > s.x && cx < s.x + s.w && cy > s.y && cy < s.y + s.h;
    if (onScreen && Math.max(shape.w, shape.h) >= screenLong / 2) {
      // A crease or hinge across the screen: at least a line wide.
      shapes.push(thicken(shape, 1.5));
    } else if (onScreen) {
      // A cutout (Dynamic Island, notch, punch-hole) is drawn larger than life to read at menu size,
      // clear of the frame line; a notch that meets the screen's top edge joins it, as on the device.
      const c = grow(shape, CUTOUT_MIN);
      const top = p.y <= s.y + 1 ? inside - 0.5 : inside + 1;
      if (c.y < top) c.y = top;
      shapes.push(c);
    } else if (shape.stroke || Math.max(shape.w, shape.h) >= 1.2) {
      // In the bezel: the home button's ring, a keypad, a speaker big enough to see.
      shapes.push(shape);
    }
  }

  const mask = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let a = 0;
      for (const sh of shapes) {
        const d = distance(sh, x + 0.5, y + 0.5);
        const edge = sh.stroke ? Math.abs(d + sh.stroke / 2) - sh.stroke / 2 : d;
        a = Math.max(a, Math.min(1, Math.max(0, 0.5 - edge)));
      }
      mask[y * size + x] = Math.round(a * 255);
    }
  return mask;
}
