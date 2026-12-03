// Device shells drawn from Chrome's screen sizes, cutouts, safe areas and hinges.
// Spec units are CSS px in portrait; the view is scaled to fit and can be turned to landscape.
import type { Device } from './devices';

/** A rectangle to draw. r is a radius in px or a CSS border-radius with px values. */
interface Part {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number | string;
  bg: string;
  sh: string;
}

/** A part ready for CSS: px values already scaled. */
export interface ShellPart {
  x: number;
  y: number;
  w: number;
  h: number;
  rad: string;
  bg: string;
  sh: string;
  /** The home indicator: drawn in a colour that contrasts with the page. */
  homeBar?: true;
}

export interface DeviceView {
  /** Size of the whole drawing, scaled. */
  w: number;
  h: number;
  /** Drawn below the screen (frame, bezel, buttons) and above it (cutouts, speaker, home bar). */
  under: ShellPart[];
  over: ShellPart[];
  screen: ShellPart & { r: number };
  /** What the device stands on: a laptop's keyboard half, a monitor's stand, a hub's base. Also in `under`. */
  base: ShellPart[];
  /** The frame's body (no buttons, base or shadow) in the current orientation, and its corner radius. */
  frame: { x: number; y: number; w: number; h: number; r: number };
  /** Where the web page goes, relative to the drawing, and its CSS viewport. */
  page: { x: number; y: number; w: number; h: number; cssW: number; cssH: number; /** Corner radius of the page view. */ r: number };
  scale: number;
  landscape: boolean;
  spanned: boolean;
  canRotate: boolean;
  canFold: boolean;
  /** Full screen size in CSS px for the current orientation, e.g. "402 × 874". */
  viewport: string;
  spec: string;
}

type Btn = [side: 'L' | 'R' | 'T', at: number, len: number];

interface Spec {
  sw: number;
  sh: number;
  bz: number;
  bzT: number | null;
  bzB: number | null;
  edge: number;
  r: number;
  sr: number;
  metal: string;
  bezel: string;
  buttons: Btn[];
  parts: ((FW: number) => Part)[];
  screenParts: Part[];
  base: 'hub' | 'laptop' | 'stand' | null;
  fixed: boolean;
  homeBar: boolean;
  home?: boolean;
  speaker?: boolean;
  keypad?: boolean;
  camTop?: boolean;
  camLeft?: boolean;
  crease?: number;
  creaseW?: number;
  hinge?: { x: number; w: number };
  ins: number[];
  insL: number[];
}

/** Height of the imitated in-app browser title bar (e.g. WeChat), CSS px. */
export const IN_APP_BAR = 44;

function shellSpec(dev: Device, spanned: boolean): Spec {
  const st = dev.shell;
  const fam = st.fam;
  const sw = spanned && dev.span ? dev.span.w : dev.w;
  const sh = spanned && dev.span ? dev.span.h : dev.h;
  const S: Spec = {
    sw, sh, bz: 10, bzT: null, bzB: null, edge: 3, r: 40, sr: 30, metal: st.metal, bezel: '#060607',
    buttons: [], parts: [], screenParts: [], base: null, fixed: false, homeBar: false, ins: [0, 0, 0, 0], insL: [0, 0, 0, 0],
  };
  const dot = (x: number, y: number, d: number, c = '#1f2024'): Part => ({ x: x - d / 2, y: y - d / 2, w: d, h: d, r: d / 2, bg: c, sh: 'inset 0 0 0 1.5px #34353b' });
  const cutout = () => {
    const c = dev.cut;
    if (!c) return;
    if (c.shape === 'pill') S.screenParts.push({ x: c.x ?? 0, y: c.y ?? 0, w: c.width ?? 0, h: c.height ?? 0, r: c['border-radius'] ?? (c.height ?? 0) / 2, bg: '#000', sh: 'none' });
    if (c.shape === 'notch') {
      const lr = c['lower-radius'] ?? 0;
      S.screenParts.push({ x: c.x ?? 0, y: -1, w: c.width ?? 0, h: (c.height ?? 0) + 1, r: `0 0 ${lr}px ${lr}px`, bg: '#000', sh: 'none' });
    }
    if (c.shape === 'circle') S.screenParts.push(dot(c.cx ?? 0, c.cy ?? 0, (c.radius ?? 0) * 2 - 6, '#000'));
  };

  if (fam === 'iphone') {
    S.bz = st.bz ?? 10;
    S.r = Math.round(sw * 0.158);
    S.sr = S.r - S.bz + 1;
    S.homeBar = true;
    S.buttons = [['L', 0.183, 0.04], ['L', 0.25, 0.072], ['L', 0.335, 0.072], ['R', 0.275, 0.11], ...(st.cam ? ([['R', 0.64, 0.085]] as Btn[]) : [])];
    cutout();
    S.ins = [47, 0, 34, 0];
    S.insL = [0, 47, 21, 47];
  } else if (fam === 'iphone-home') {
    Object.assign(S, { bz: 16, bzT: 96, bzB: 96, edge: 2, r: 58, sr: 2, bezel: '#0b0b0c', home: true, speaker: true, ins: [20, 0, 0, 0] });
    S.buttons = [['L', 0.165, 0.04], ['L', 0.255, 0.08], ['L', 0.354, 0.08], ['R', 0.255, 0.114]];
  } else if (fam === 'android') {
    const brand = st.brand;
    S.bz = brand === 'samsung' ? 7 : brand === 'pixel' ? 10 : 9;
    S.r = Math.round(Math.min(sw, 480) * (brand === 'pixel' ? 0.13 : 0.1));
    S.sr = S.r - S.bz + 2;
    S.buttons =
      brand === 'samsung' ? [['R', 0.2, 0.11], ['R', 0.34, 0.06]] : brand === 'pixel' ? [['R', 0.24, 0.06], ['R', 0.33, 0.12]] : [['R', 0.3, 0.06], ['R', 0.4, 0.1]];
    if (spanned && dev.span) {
      S.r = 34;
      S.sr = 18;
      S.bz = 12;
      S.crease = dev.span.hx;
      S.parts.push((FW) => dot(FW - 40, 3 + S.bz / 2 + 1, 7));
    } else if (dev.cut) cutout();
    else S.screenParts.push(dot(st.punchLeft ? 28 : sw / 2, 20, 18, '#000'));
    S.ins = [24, 0, 0, 0];
    S.insL = [24, 0, 0, 0];
  } else if (fam === 'android-bezel') {
    Object.assign(S, { bz: 6, bzT: st.bzT ?? 30, bzB: st.bzB ?? 30, r: st.brand === 'samsung' ? 46 : 40, sr: st.brand === 'samsung' ? 28 : 4, speaker: true });
    S.buttons = [['L', 0.18, 0.11], ['L', 0.33, 0.07], ['R', 0.24, 0.07]];
    S.ins = [24, 0, 0, 0];
    S.insL = [24, 0, 0, 0];
  } else if (fam === 'feature') {
    Object.assign(S, { bz: 16, bzT: 40, bzB: 250, r: 28, sr: 3, bezel: '#141517', speaker: true, keypad: true, fixed: true, ins: [16, 0, 0, 0] });
  } else if (fam === 'duo') {
    Object.assign(S, { bz: 14, bzT: 56, bzB: 56, r: 22, sr: 4, bezel: '#101012' });
    S.buttons = [['R', 0.2, 0.08], ['R', 0.32, 0.12]];
    S.parts.push((FW) => dot(FW - 40, 3 + 28, 9));
    if (spanned && dev.span) S.hinge = { x: dev.span.hx, w: dev.span.hw };
    S.ins = [24, 0, 0, 0];
    S.insL = [24, 0, 0, 0];
  } else if (fam === 'tablet') {
    S.bz = st.bz ?? 22;
    S.r = st.r ?? 30;
    S.sr = st.sr ?? 8;
    S.buttons = st.ios ? [['T', 0.7, 0.08], ['R', 0.1, 0.05], ['R', 0.16, 0.05]] : [['T', 0.15, 0.06], ['T', 0.24, 0.09]];
    if (spanned && dev.span) {
      S.crease = dev.span.hx;
      S.creaseW = dev.span.hw;
    }
    S.camLeft = true;
    S.ins = [24, 0, 0, 0];
    S.insL = [24, 0, 0, 0];
  } else if (fam === 'ipad-home') {
    Object.assign(S, { bz: 36, bzT: 90, bzB: 90, r: 52, sr: 2, bezel: '#f4f4f5', home: true, camTop: true, ins: [20, 0, 0, 0], insL: [20, 0, 0, 0] });
    S.buttons = [['T', 0.72, 0.08], ['R', 0.15, 0.05], ['R', 0.21, 0.05]];
  } else if (fam === 'hub') {
    Object.assign(S, { bz: 46, r: 34, sr: 10, bezel: '#f3f2ee', fixed: true, base: 'hub', camTop: true });
  } else if (fam === 'laptop') {
    Object.assign(S, { bz: 16, bzT: 26, edge: 2, r: 18, sr: 6, bezel: '#0b0b0c', fixed: true, base: 'laptop', camTop: true });
  } else if (fam === 'monitor') {
    Object.assign(S, { bz: 14, edge: 2, r: 12, sr: 4, bezel: '#141416', fixed: true, base: 'stand' });
  }
  if (dev.insV) S.ins = dev.insV;
  if (dev.insH) S.insL = dev.insH;
  if (spanned) {
    S.ins = [24, 0, 0, 0];
    S.insL = [24, 0, 0, 0];
  }
  return S;
}

/**
 * Lays out a device for drawing within maxW × maxH (scaled down to fit, never up).
 * Landscape turns the shell a quarter clockwise (the top edge goes to the right), as Chrome does.
 */
export function deviceView(dev: Device, landscape: boolean, spannedWanted: boolean, maxW: number, maxH: number): DeviceView {
  const spanned = spannedWanted && !!dev.span;
  const S = shellSpec(dev, spanned);
  const land = landscape && !S.fixed;
  const bzT = S.bzT ?? S.bz;
  const bzB = S.bzB ?? S.bz;
  const FW = S.sw + 2 * (S.bz + S.edge);
  const FH = S.sh + bzT + bzB + 2 * S.edge;
  const under: Part[] = [];
  const over: Part[] = [];
  const rect = (x: number, y: number, w: number, h: number, r: number | string, bg: string, sh = 'none'): Part => ({ x, y, w, h, r, bg, sh });
  const btnShadow = 'inset 0 0 0 0.5px rgba(0,0,0,0.25)';
  for (const [side, at0, len0] of S.buttons) {
    const len = side === 'T' ? len0 * FW : len0 * FH;
    const at = side === 'T' ? at0 * FW : at0 * FH;
    if (side === 'L') under.push(rect(-3, at, 5, len, 2, S.metal, btnShadow));
    if (side === 'R') under.push(rect(FW - 2, at, 5, len, 2, S.metal, btnShadow));
    if (side === 'T') under.push(rect(at, -3, len, 5, 2, S.metal, btnShadow));
  }
  under.push(rect(0, 0, FW, FH, S.r, S.metal, '0 18px 50px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(0,0,0,0.18)'));
  under.push(rect(S.edge, S.edge, FW - 2 * S.edge, FH - 2 * S.edge, S.r - S.edge, S.bezel));
  const screen = { x: S.edge + S.bz, y: S.edge + bzT, w: S.sw, h: S.sh };
  const cx = FW / 2;
  for (const p of S.screenParts) over.push(rect(screen.x + p.x, screen.y + p.y, p.w, p.h, p.r, p.bg, p.sh));
  for (const f of S.parts) over.push(f(FW));
  if (S.speaker) {
    over.push(rect(cx - 28, S.edge + bzT / 2 - 3, 56, 6, 3, '#2a2a2e'));
    over.push(rect(cx - 50, S.edge + bzT / 2 - 5, 10, 10, 5, '#1d1d22', 'inset 0 0 0 2px #2c2c33'));
  }
  if (S.home) {
    const light = S.bezel === '#f4f4f5';
    over.push(rect(cx - 28, screen.y + S.sh + (bzB - 56) / 2, 56, 56, 28, light ? '#f4f4f5' : '#0b0b0c', `inset 0 0 0 2.5px ${light ? '#c9cacd' : '#3a3a3e'}`));
  }
  if (S.camTop) over.push(rect(cx - 4, S.edge + bzT / 2 - 4, 8, 8, 4, '#26262b'));
  if (S.camLeft) over.push(rect(S.edge + S.bz / 2 - 4, FH / 2 - 4, 8, 8, 4, '#26262b'));
  if (S.crease != null) {
    const cw = S.creaseW ?? 0;
    over.push(
      rect(screen.x + S.crease - cw / 2 - 1, screen.y, cw + 2, S.sh, 0, cw ? 'rgba(38,38,38,0.06)' : 'rgba(0,0,0,0.10)',
        cw ? 'inset 1px 0 0 rgba(38,38,38,0.25), inset -1px 0 0 rgba(38,38,38,0.25)' : 'none'),
    );
  }
  if (S.hinge) over.push(rect(screen.x + S.hinge.x, 0, S.hinge.w, FH, 6, S.metal, 'inset 3px 0 4px rgba(0,0,0,0.25), inset -3px 0 4px rgba(0,0,0,0.25)'));
  if (S.keypad) {
    const ky = screen.y + S.sh + 22;
    const kw = S.sw;
    over.push(rect(cx - 50, ky, 100, 50, 25, '#2a2c31', 'inset 0 0 0 2px #3a3c42'));
    over.push(rect(cx - 13, ky + 12, 26, 26, 13, '#1d1e22'));
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 5; col++) over.push(rect(screen.x + col * (kw / 5) + 4, ky + 66 + row * 36, kw / 5 - 8, 28, 7, '#2a2c31', 'inset 0 -2px 0 rgba(0,0,0,0.35)'));
  }
  const base: Part[] = [];
  let extraH = 0;
  let minX = -3;
  let maxX = FW + 3;
  if (S.base === 'laptop') {
    under.push(rect(-FW * 0.07, FH, FW * 1.14, 22, '0 0 18px 18px', S.metal, '0 14px 30px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.25)'));
    base.push(under[under.length - 1]);
    under.push(rect(cx - 90, FH, 180, 9, '0 0 10px 10px', 'rgba(0,0,0,0.18)'));
    extraH = 22;
    minX = -FW * 0.07;
    maxX = FW * 1.07;
  }
  if (S.base === 'stand') {
    under.unshift(rect(cx - 220, FH + 170, 440, 22, 11, '#b8bbc1', '0 10px 24px rgba(0,0,0,0.3)'));
    under.unshift(rect(cx - 70, FH - 10, 140, 185, 6, '#cfd2d7'));
    base.push(under[0], under[1]);
    extraH = 192;
  }
  if (S.base === 'hub') {
    under.unshift(rect(cx - FW * 0.36, FH - FH * 0.2, FW * 0.72, FH * 0.36, '40px 40px 60px 60px', '#d9d6ce', '0 16px 30px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(0,0,0,0.06)'));
    base.push(under[0]);
    extraH = FH * 0.16;
  }
  const rotR = (r: number | string) => {
    if (typeof r === 'number') return r;
    const p = r.split(' ');
    return p.length === 4 ? [p[3], p[0], p[1], p[2]].join(' ') : r;
  };
  const rot = (p: Part): Part => (land ? { x: FH - p.y - p.h, y: p.x, w: p.h, h: p.w, r: rotR(p.r), bg: p.bg, sh: p.sh } : p);
  const W = land ? FH + 6 : maxX - minX;
  const H = land ? FW + 6 : FH + extraH + 3;
  const offX = land ? 0 : -minX;
  const offY = 3;
  const scale = Math.min(1, maxW / (W + 6), maxH / (H + 6));
  const px = (v: number) => Math.round(v * scale * 10) / 10;
  const out = (p: Part): ShellPart => {
    const q = rot(p);
    const rad = typeof q.r === 'number' ? `${px(q.r)}px` : q.r.replace(/(\d+(\.\d+)?)px/g, (_m, n: string) => `${px(Number(n))}px`);
    return { x: px(q.x + offX), y: px(q.y + offY), w: px(q.w), h: px(q.h), rad, bg: q.bg, sh: q.sh };
  };
  const scr = out(rect(screen.x, screen.y, screen.w, screen.h, S.sr, '#fff'));
  const overOut = over.map(out);
  if (S.homeBar) {
    const hb = { w: 134, h: 5 };
    // Along the bottom edge of the screen in the current orientation.
    overOut.push({ x: Math.round((scr.x + scr.w / 2 - (hb.w / 2) * scale) * 10) / 10, y: Math.round((scr.y + scr.h - 13 * scale) * 10) / 10, w: px(hb.w), h: px(hb.h), rad: `${px(3)}px`, bg: 'rgba(0,0,0,0.85)', sh: 'none', homeBar: true });
  }
  const ins = land ? S.insL : S.ins; // [top, right, bottom, left] in the current orientation
  const vw = land ? S.sh : S.sw;
  const vh = land ? S.sw : S.sh;
  const top = ins[0] + (dev.inApp ? IN_APP_BAR : 0);
  const cssW = vw - ins[1] - ins[3];
  const cssH = vh - top - ins[2];
  // The page is a native view with one corner radius for all four corners. Use the largest radius any corner
  // needs to stay inside the screen's rounded corner; the screen behind the page is painted in the page's colour,
  // so corners that are rounded more than they need to be don't show.
  const corner = (insH: number, insV: number) => Math.max(0, S.sr - Math.max(insH, insV));
  const pageR = Math.max(corner(ins[3], top), corner(ins[1], top), corner(ins[3], ins[2]), corner(ins[1], ins[2]));
  return {
    w: px(W + 6),
    h: px(H + 6),
    under: under.map(out),
    over: overOut,
    base: base.map(out),
    screen: { ...scr, r: px(S.sr) },
    frame: (({ x, y, w, h }) => ({ x, y, w, h, r: px(S.r) }))(out(rect(0, 0, FW, FH, S.r, ''))),
    page: { x: px(ins[3]), y: px(top), w: px(cssW), h: px(cssH), cssW, cssH, r: px(pageR) },
    scale,
    landscape: land,
    spanned,
    canRotate: !S.fixed,
    canFold: !!dev.span,
    viewport: `${vw} × ${vh}`,
    spec: `${vw} × ${vh} · @${dev.dpr}x · ${dev.uaLabel}`,
  };
}
