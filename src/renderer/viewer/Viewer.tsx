// The image viewer: an image scanned from a file or the clipboard, its codes outlined, a card beside the chosen one.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Message, ViewerInit } from '../../shared/types';
import { api } from '../ui/api';
import { useAppSync, useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { boundsOf, Placed, ResultCard, type Rect } from '../ui/ResultCard';

/** Room the card takes beside a code (its width and the gap). */
const CARD_ROOM = 354;
const PAD = 16;

/**
 * Where the image goes in the window: fitted and centered, then moved aside if the chosen code has no room for its
 * card on either side.
 */
function layout(init: ViewerInit, stage: { w: number; h: number }, chosen: Rect | null): { x: number; y: number; k: number } {
  const k = Math.min(1, (stage.w - PAD * 2) / init.width, (stage.h - PAD * 2) / init.height);
  const w = init.width * k;
  let x = (stage.w - w) / 2;
  const y = (stage.h - init.height * k) / 2;
  if (chosen) {
    const right = stage.w - (x + (chosen.x + chosen.w) * k);
    const left = x + chosen.x * k;
    if (right < CARD_ROOM && left < CARD_ROOM) {
      // Move toward whichever side needs less, without pushing the image out of the window.
      const toLeft = Math.min(CARD_ROOM - right, x - PAD);
      const toRight = Math.min(CARD_ROOM - left, stage.w - PAD - (x + w));
      if (toLeft >= toRight) x -= Math.max(0, toLeft);
      else x += Math.max(0, toRight);
    }
  }
  return { x, y, k };
}

/** The polygon grown outward by `pad`, so the outline sits around the code and not on it. */
function padded(points: { x: number; y: number }[], pad: number): { x: number; y: number }[] {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  return points.map((p) => {
    const len = Math.hypot(p.x - cx, p.y - cy) || 1;
    return { x: p.x + ((p.x - cx) / len) * pad, y: p.y + ((p.y - cy) / len) * pad };
  });
}

export function Viewer() {
  useAppSync();
  const t = useT();
  const [init, setInit] = useState<ViewerInit | null>(null);
  const [selected, setSelected] = useState(0);
  const [flash, setFlash] = useState<Message | null>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void api.invoke('viewer:init').then((v) => {
      if (!v) return;
      setInit(v);
      setSelected(v.results.selected);
      document.title = v.title;
    });
  }, []);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const items = init?.results.items ?? [];
  const total = items.length;

  // Tab and Shift-Tab move the card between codes (Esc and ⌘W close the window; the main process handles those).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || total < 2) return;
      e.preventDefault();
      setSelected((s) => (s + (e.shiftKey ? total - 1 : 1)) % total);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [total]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2000);
    return () => clearTimeout(id);
  }, [flash]);

  const chosen = items[selected];
  const at = init && stage.w ? layout(init, stage, chosen ? boundsOf(chosen.points) : null) : null;
  const place = (p: { x: number; y: number }) => (at ? { x: at.x + p.x * at.k, y: at.y + p.y * at.k } : p);
  const poly = (points: { x: number; y: number }[]) =>
    padded(points.map(place), 6)
      .map((p) => `${p.x},${p.y}`)
      .join(' ');

  const copyAll = () =>
    void api.invoke('copy', items.map((i) => i.result.text).join('\n')).then(() => setFlash({ key: 'copiedN', params: { n: total } }));

  const note = flash ?? init?.results.note ?? (total > 1 ? { key: 'ovResults' as const, params: { n: total } } : null);

  return (
    <div className="vw">
      <div className="vbar">
        <span className="vtitle">
          <b>{init?.title ?? ''}</b>
          {init && (
            <span>
              {init.width} × {init.height}
            </span>
          )}
        </span>
        <span className="vright">
          {total > 1 && (
            <span className="glass">
              <button onClick={copyAll}>
                <Icon name="copy" size={15} />
                {t('copyAll')}
              </button>
            </span>
          )}
        </span>
      </div>
      <div ref={stageRef} className="vstage">
        {init && at && (
          <>
            <img
              className="vimg"
              src={init.imageUrl}
              alt=""
              draggable={false}
              style={{ left: at.x, top: at.y, width: init.width * at.k, height: init.height * at.k }}
            />
            {total > 0 && (
              <svg className="vmarks" width={stage.w} height={stage.h}>
                <path
                  className="vdim"
                  fillRule="evenodd"
                  d={`M${at.x},${at.y}h${init.width * at.k}v${init.height * at.k}h${-init.width * at.k}z ${items.map((i) => `M${poly(i.points).replace(/ /g, 'L')}z`).join(' ')}`}
                />
                {items.map((item, i) => (
                  <polygon key={i} className={i === selected ? 'vcode on' : 'vcode'} points={poly(item.points)} onMouseDown={() => setSelected(i)} />
                ))}
              </svg>
            )}
            {total > 1 &&
              items.map((item, i) => {
                const b = boundsOf(item.points.map(place));
                return (
                  <span key={i} className={i === selected ? 'mark on' : 'mark'} style={{ left: b.x - 4, top: b.y - 4 }} onMouseDown={() => setSelected(i)}>
                    {i + 1}
                  </span>
                );
              })}
            {chosen && (
              <Placed key={selected} target={boundsOf(chosen.points.map(place))} area={{ x: 0, y: 0, w: stage.w, h: stage.h }}>
                <ResultCard r={chosen.result} index={selected} total={total} autoCopied={init.results.autoCopied} />
              </Placed>
            )}
          </>
        )}
        {note && (
          <div className="pillnote">
            {flash && (
              <span style={{ color: '#5ff0c8', display: 'flex' }}>
                <Icon name="check" size={14} />
              </span>
            )}
            {!flash && total === 0 && <Icon name="search" size={14} />}
            {t(note.key, note.params)}
          </div>
        )}
      </div>
    </div>
  );
}
