import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RegionChoice } from '../../shared/ipc';
import type { Box, Detection, OverlayInit, ToolbarEdge } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useAppSync, useT } from '../ui/appStore';
import { Icon, type IconName } from '../ui/Icon';

const SELECT = '#0a58d6';
const FOUND = '#3b9bff';

const choose = (choice: RegionChoice) => void api.invoke('overlay:choose', choice);

function hitTest(detections: Detection[] | null, x: number, y: number): number {
  if (!detections) return -1;
  return detections.findIndex(({ box: b }) => x >= b.x - 10 && x <= b.x + b.w + 10 && y >= b.y - 10 && y <= b.y + b.h + 10);
}

function polygon(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[], pad = 0) {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  ctx.beginPath();
  points.forEach((p, i) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const x = p.x + (dx / len) * pad;
    const y = p.y + (dy / len) * pad;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
}

function draw(ctx: CanvasRenderingContext2D, detections: Detection[] | null, hover: number, sel: Box | null, mouse: { x: number; y: number }) {
  const W = innerWidth;
  const H = innerHeight;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(0, 0, W, H);

  // Found codes are cut out of the dim layer so they stand out.
  if (detections && !sel) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const d of detections) {
      polygon(ctx, d.points, 8);
      ctx.fill();
    }
    ctx.restore();
    detections.forEach((d, i) => {
      const on = i === hover;
      polygon(ctx, d.points, 8);
      ctx.lineWidth = on ? 3 : 2;
      ctx.strokeStyle = FOUND;
      ctx.shadowColor = on ? 'rgba(59, 155, 255, 0.8)' : 'transparent';
      ctx.shadowBlur = on ? 14 : 0;
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (on) {
        ctx.fillStyle = 'rgba(59, 155, 255, 0.14)';
        ctx.fill();
      }
      if (detections.length > 1) {
        const x = Math.min(...d.points.map((p) => p.x)) - 8;
        const y = Math.min(...d.points.map((p) => p.y)) - 8;
        ctx.fillStyle = FOUND;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), x, y + 0.5);
      }
    });
  }

  if (sel) {
    ctx.clearRect(sel.x, sel.y, sel.w, sel.h);
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 2;
    ctx.strokeRect(sel.x - 1, sel.y - 1, sel.w + 2, sel.h + 2);
    const label = `${Math.round(sel.w)} × ${Math.round(sel.h)}`;
    ctx.font = '12px -apple-system, sans-serif';
    const w = ctx.measureText(label).width + 14;
    const ly = sel.y > 28 ? sel.y - 26 : sel.y + sel.h + 6;
    ctx.fillStyle = 'rgba(22, 22, 24, 0.86)';
    ctx.beginPath();
    ctx.roundRect(sel.x, ly, w, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sel.x + 7, ly + 10.5);
  } else if (mouse.x >= 0 && hover < 0) {
    // Crosshair guides help line up the box with a code.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, mouse.y + 0.5);
    ctx.lineTo(W, mouse.y + 0.5);
    ctx.moveTo(mouse.x + 0.5, 0);
    ctx.lineTo(mouse.x + 0.5, H);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Gap between the toolbar and the edge (below the menu bar, above the Dock). */
const EDGE_GAP = 6;

type Inset = OverlayInit['inset'];

/** Where the toolbar goes: the middle of the chosen edge of the screen's usable area. */
function toolbarStyle(edge: ToolbarEdge, inset: Inset): CSSProperties {
  const midX = `calc(${inset.left}px + (100vw - ${inset.left + inset.right}px) / 2)`;
  const midY = `calc(${inset.top}px + (100vh - ${inset.top + inset.bottom}px) / 2)`;
  switch (edge) {
    case 'top':
      return { top: inset.top + EDGE_GAP, left: midX, transform: 'translateX(-50%)' };
    case 'bottom':
      return { bottom: inset.bottom + EDGE_GAP, left: midX, transform: 'translateX(-50%)' };
    case 'left':
      return { left: inset.left + EDGE_GAP, top: midY, transform: 'translateY(-50%)' };
    case 'right':
      return { right: inset.right + EDGE_GAP, top: midY, transform: 'translateY(-50%)' };
  }
}

/** A toolbar item: an icon whose label shows on hover, on the side away from the edge. */
function Tool({ icon, label, edge, onClick, primary, badge, spin }: { icon: IconName; label: string; edge: ToolbarEdge; onClick?: () => void; primary?: boolean; badge?: number; spin?: boolean }) {
  const body = (
    <>
      <Icon name={icon} size={17} style={spin ? { animation: 'spin 0.9s linear infinite' } : undefined} />
      {badge !== undefined && <span className="badge">{badge}</span>}
      <span className={`label ${edge}`}>{label}</span>
    </>
  );
  return onClick ? (
    <button className={primary ? 'tool primary' : 'tool'} aria-label={label} onClick={onClick}>
      {body}
    </button>
  ) : (
    <span className="tool info" role="img" aria-label={label}>
      {body}
    </span>
  );
}

export function Overlay() {
  useAppSync();
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState('');
  const [displayIndex, setDisplayIndex] = useState(0);
  const [inset, setInset] = useState<Inset | null>(null);
  const edge = useApp((s) => s.app?.settings.scanToolbar ?? 'top');
  const [detections, setDetections] = useState<Detection[] | null>(null);
  const [mouse, setMouse] = useState({ x: -1, y: -1 });
  const [sel, setSel] = useState<Box | null>(null);
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  const start = useRef<{ x: number; y: number } | null>(null);
  const hover = start.current ? -1 : hitTest(detections, mouse.x, mouse.y);

  useEffect(() => {
    const off = api.on('overlay:detections', setDetections);
    void api.invoke('overlay:init').then((init) => {
      if (!init) return;
      setDisplayIndex(init.displayIndex);
      setInset(init.inset);
      setImage(init.imageUrl);
      if (init.detections) setDetections(init.detections);
    });
    const onResize = () => setSize({ w: innerWidth, h: innerHeight });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') choose({ kind: 'cancel' });
      else if (e.key === 'Enter' || e.key.toLowerCase() === 'a') choose({ kind: 'all' });
    };
    addEventListener('resize', onResize);
    addEventListener('keydown', onKey);
    return () => {
      off();
      removeEventListener('resize', onResize);
      removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = devicePixelRatio;
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, detections, hover, sel, mouse);
  }, [detections, hover, sel, mouse, size]);

  const n = detections?.length ?? 0;
  const hint = detections === null ? t('ovFinding') : n === 0 ? t('ovNone') : n === 1 ? t('ovFoundOne') : t('ovFound', { n });
  const d = hover >= 0 && detections && !sel ? detections[hover] : null;

  return (
    <div
      className={sel ? 'selecting' : d ? 'pointing' : ''}
      style={{ position: 'fixed', inset: 0 }}
      onMouseDown={(e) => {
        if (e.button === 2) return choose({ kind: 'cancel' });
        if (e.button === 0) start.current = { x: e.clientX, y: e.clientY };
      }}
      onMouseMove={(e) => {
        setMouse({ x: e.clientX, y: e.clientY });
        const s = start.current;
        if (!s) return;
        const w = Math.abs(e.clientX - s.x);
        const h = Math.abs(e.clientY - s.y);
        if (sel || w > 4 || h > 4) setSel({ x: Math.min(s.x, e.clientX), y: Math.min(s.y, e.clientY), w, h });
      }}
      onMouseUp={(e) => {
        if (e.button !== 0 || !start.current) return;
        start.current = null;
        if (sel && sel.w >= 8 && sel.h >= 8) return choose({ kind: 'rect', displayIndex, rect: sel });
        setSel(null);
        const i = hitTest(detections, e.clientX, e.clientY);
        if (i >= 0) choose({ kind: 'pick', displayIndex, index: detections![i].index });
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {image && <img className="shot" src={image} alt="" draggable={false} />}
      <canvas ref={canvas} className="canvas" />
      {d && (
        <div
          className="tip"
          style={{
            left: Math.max(8, Math.min(d.box.x, innerWidth - 400)),
            top: d.box.y + d.box.h + 94 < innerHeight ? d.box.y + d.box.h + 14 : Math.max(8, d.box.y - 80),
          }}
        >
          {d.preview.length >= 160 ? `${d.preview}…` : d.preview}
          <span className="act">{t('clickToScan')}</span>
        </div>
      )}
      {inset && (
        <div className={edge === 'left' || edge === 'right' ? 'toolbar upright' : 'toolbar'} style={toolbarStyle(edge, inset)} onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
          {detections === null ? (
            <Tool icon="spinner" label={hint} edge={edge} spin />
          ) : (
            <>
              {n > 1 && <Tool icon="region" label={t('scanAllN', { n })} edge={edge} primary badge={n} onClick={() => choose({ kind: 'all' })} />}
              <Tool icon="pointer" label={hint} edge={edge} />
            </>
          )}
          <span className="sep" />
          <Tool icon="close" label={`${t('cancel')} · Esc`} edge={edge} onClick={() => choose({ kind: 'cancel' })} />
        </div>
      )}
    </div>
  );
}
