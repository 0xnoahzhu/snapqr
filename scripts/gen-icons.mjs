// Draws the app and tray icons with a tiny supersampled rasterizer, so no image tools are needed.
// Run: node scripts/gen-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- PNG ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- Shapes (unit coordinates 0..1) ----------
const inRound = (px, py, x, y, w, h, r) => {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
};
const rect = (x, y, w, h, r, color) => ({ test: (px, py) => inRound(px, py, x, y, w, h, r), color });
/** A round-capped line from (x1, y1) to (x2, y2) with half-width r. */
const segment = (x1, y1, x2, y2, r, color) => ({
  test: (px, py) => {
    const dx = x2 - x1, dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
    return (px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2 <= r * r;
  },
  color,
});

/** Within half-width w of a rounded corner bracket: an arc of radius R centred on (ax, ay) that bends
 * towards (sx, sy), with straight arms of length L running back from both of its ends. */
const bracket = (ax, ay, sx, sy, R, L, w, color) => ({
  test: (px, py) => {
    const dx = px - ax, dy = py - ay;
    if (dx * sx >= 0 && dy * sy >= 0 && Math.abs(Math.hypot(dx, dy) - R) <= w) return true;
    const ex = ax + sx * R, ey = ay + sy * R; // the bracket's outer edges
    const along = (v, from, dir) => (v - from) * -dir >= 0 && (v - from) * -dir <= L;
    return (Math.abs(px - ex) <= w && along(py, ay, sy)) || (Math.abs(py - ey) <= w && along(px, ax, sx)) ||
      (px - ex) ** 2 + (py - (ay - sy * L)) ** 2 <= w * w || (px - (ax - sx * L)) ** 2 + (py - ey) ** 2 <= w * w;
  },
  color,
});
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * The SnapQR mark ("Snap Frame"): a viewfinder's four corners around a small QR code, crossed by a scan line.
 * ink (and scan, which defaults to it) is a colour [r, g, b, a] or a function of the point that returns one.
 * Coordinates are on a 0..100 grid mapped onto the box (gx, gy, gs).
 */
function glyph(gx, gy, gs, ink, scan = ink) {
  const u = (v) => (v / 100) * gs;
  const box = (x, y, w, h, r) => [gx + u(x), gy + u(y), u(w), u(h), u(r)];
  const shapes = CORNERS.map(([sx, sy]) => bracket(gx + u(50 + sx * 23), gy + u(50 + sy * 23), sx, sy, u(7), u(9), u(3), ink));
  // Three finder patterns: a 3-wide ring around a solid centre.
  for (const [x, y] of [[34.5, 34.5], [54.5, 34.5], [34.5, 54.5]]) {
    const outer = box(x - 1.5, y - 1.5, 14, 14, 4.58);
    const inner = box(x + 1.5, y + 1.5, 8, 8, 1.58);
    shapes.push({ test: (px, py) => inRound(px, py, ...outer) && !inRound(px, py, ...inner), color: ink });
    shapes.push(rect(...box(x + 3.26, y + 3.26, 4.48, 4.48, 1.12), ink));
  }
  for (const [x, y] of [[54, 54], [62, 54], [58, 62], [54, 62]]) shapes.push(rect(...box(x, y, 5, 5, 1.2), ink));
  // The scan line, with a glow fading in above it.
  const [gy0, gh] = [gy + u(38), u(11)];
  const paint = (px, py) => (typeof scan === 'function' ? scan(px, py) : scan);
  shapes.push(rect(...box(12, 38, 76, 11, 0), (px, py) => [...paint(px, py).slice(0, 3), 0.4 * clamp((py - gy0) / gh)]));
  shapes.push(rect(...box(12, 48, 76, 3.5, 1.75), scan));
  return shapes;
}

/** The menu bar version, drawn on Apple's 24-point template grid: corners, four modules and the scan line. */
function templateGlyph(color) {
  const g = (v) => v / 24;
  const shapes = CORNERS.map(([sx, sy]) => bracket(g(12 + sx * 6.5), g(12 + sy * 6.5), sx, sy, g(2.5), g(2.5), g(1), color));
  for (const [x, y] of [[7, 7], [13, 7], [7, 13], [13.5, 13.5]]) shapes.push(rect(g(x), g(y), g(4), g(4), g(1), color));
  shapes.push(rect(g(2), g(11.2), g(20), g(1.6), g(0.8), color));
  return shapes;
}

function render(size, shapes, ss = 4) {
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const px = (x + (sx + 0.5) / ss) / size;
          const py = (y + (sy + 0.5) / ss) / size;
          // Paint shapes in order ("over" compositing, premultiplied).
          let cr = 0, cg = 0, cb = 0, ca = 0;
          for (const s of shapes) {
            if (!s.test(px, py)) continue;
            const [sr, sg, sb, sa] = typeof s.color === 'function' ? s.color(px, py) : s.color;
            cr = sr * sa + cr * (1 - sa);
            cg = sg * sa + cg * (1 - sa);
            cb = sb * sa + cb * (1 - sa);
            ca = sa + ca * (1 - sa);
          }
          r += cr; g += cg; b += cb; a += ca;
        }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      const al = a / n;
      out[i] = al ? Math.round(r / n / al) : 0;
      out[i + 1] = al ? Math.round(g / n / al) : 0;
      out[i + 2] = al ? Math.round(b / n / al) : 0;
      out[i + 3] = Math.round(al * 255);
    }
  return out;
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v) => Math.min(1, Math.max(0, v));
/** Teal to blue along the diagonal of box (x, y, s). */
const diagonal = (x, y, s, from, to) => (px, py) => [...mix(from, to, clamp((px - x + py - y) / (2 * s))), 1];
const WHITE = [255, 255, 255, 1];
const BLACK = [0, 0, 0, 1];
const TEAL = [25, 201, 165];
const BLUE = [10, 98, 224];

function save(rel, size, shapes, ss) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png(size, render(size, shapes, ss)));
  console.log('wrote', rel);
}

// App icon: macOS-style rounded square on the 1024 grid (824px body, 100px margin).
const B0 = 100 / 1024, BS = 824 / 1024;
const appIcon = [rect(B0, B0, BS, BS, 185 / 1024, diagonal(B0, B0, BS, TEAL, BLUE)), ...glyph(B0, B0, BS, WHITE)];
save('build/icon.png', 1024, appIcon, 3);
save('resources/icon.png', 256, appIcon, 4); // dialogs (main/update.ts)

// Dark variant, kept for an Icon Composer (.icon) build: graphite tile, gradient mark.
const darkTile = (_px, py) => [...mix([34, 37, 44], [18, 20, 24], clamp((py - B0) / BS)), 1];
const darkIcon = [rect(B0, B0, BS, BS, 185 / 1024, darkTile), ...glyph(B0, B0, BS, diagonal(B0 + BS * 0.16, B0 + BS * 0.16, BS * 0.68, [47, 224, 181], [61, 139, 255]))];
save('build/icon-dark.png', 1024, darkIcon, 3);

// macOS menu bar template icons (black + alpha; the system tints them).
const tpl = templateGlyph(BLACK);
save('resources/trayTemplate.png', 16, tpl, 8);
save('resources/trayTemplate@2x.png', 32, tpl, 8);
// Shown for a moment after a result was copied.
const done = [segment(0.2, 0.53, 0.42, 0.74, 0.075, BLACK), segment(0.42, 0.74, 0.82, 0.28, 0.075, BLACK)];
save('resources/trayDoneTemplate.png', 16, done, 8);
save('resources/trayDoneTemplate@2x.png', 32, done, 8);

// Windows / Linux tray: full-colour small icon.
const trayColor = [rect(0.03, 0.03, 0.94, 0.94, 0.22, diagonal(0.03, 0.03, 0.94, TEAL, BLUE)), ...glyph(0.03, 0.03, 0.94, WHITE)];
save('resources/tray.png', 32, trayColor, 8);
save('resources/tray@2x.png', 64, trayColor, 6);
