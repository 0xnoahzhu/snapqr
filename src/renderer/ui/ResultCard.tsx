// The card that shows a scanned code right beside it: on the frozen screen after a scan, and in the image viewer.
import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { Message, ScanResult } from '../../shared/types';
import { describe, fieldValue } from '../panel/describe';
import { useAppName } from '../panel/links';
import { api } from './api';
import { useApp, useT } from './appStore';
import { Icon, type IconName } from './Icon';
import './result.css';

const MASK = '••••••••';

/** Lets a long URL or value wrap after / ? & = # rather than in the middle of a word. */
function breakable(text: string): ReactNode[] {
  return text.split(/(?<=[/?&=#])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
}

function SmallIcon({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button className="rc-small" aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} size={13} />
    </button>
  );
}

interface CardProps {
  r: ScanResult;
  /** Shown as "2 / 3" when the scan found more than one code. */
  index: number;
  total: number;
  /** The code was copied when it was scanned (a single code, with Copy automatically on). */
  autoCopied?: boolean;
}

export function ResultCard({ r, index, total, autoCopied }: CardProps) {
  const t = useT();
  const app = useApp((s) => s.app);
  const appName = useAppName(r);
  const d = describe(r, t, appName);
  const p = r.parsed;
  const [revealed, setRevealed] = useState(false);
  const [status, setStatus] = useState<Message | null>(autoCopied ? { key: 'copied' } : null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = (m: Message) => {
    setStatus(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(null), 2000);
  };
  const copy = (value: string) => void api.invoke('copy', value).then(() => flash({ key: 'copied' }));
  const primary = d.primary;
  const openLabel = t('openIn', { x: app?.openLabel || t('defaultBrowser') });

  const run = async () => {
    if (!primary) return;
    if (primary.kind === 'open-url') {
      const name = await api.invoke('open:primary', primary.uri);
      if (name) flash({ key: 'opened', params: { x: name } });
    } else if (primary.kind === 'open-uri') await api.invoke('open:external', primary.uri);
    else if (primary.kind === 'copy') copy(primary.value);
    else if (primary.kind === 'contact') await api.invoke('contact:add', r.text);
    else if (primary.kind === 'search') {
      await api.invoke('open:search', r.text);
      flash({ key: 'searched' });
    }
  };
  const openMenu = (e: MouseEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    void api.invoke('open:menu', primary?.kind === 'open-url' ? primary.uri : r.text, b.left, b.bottom + 4);
  };

  let body: ReactNode;
  if (p.kind === 'url' && p.host) {
    const at = r.text.toLowerCase().indexOf(p.host.toLowerCase());
    const [a, host, rest] = at >= 0 ? [r.text.slice(0, at), r.text.slice(at, at + p.host.length), r.text.slice(at + p.host.length)] : ['', r.text, ''];
    body = (
      <div className="rc-text selectable">
        <span className="rc-dim">{breakable(a)}</span>
        <b>{host}</b>
        <span className="rc-dim">{breakable(rest)}</span>
      </div>
    );
  } else if (p.kind === 'url' || p.kind === 'link') body = <div className="rc-text selectable">{breakable(r.text)}</div>;
  else if (p.kind === 'text' || !p.fields.length) body = <div className="rc-text rc-prose selectable">{r.text}</div>;
  else
    body = (
      <div className="rc-fields">
        {p.fields.map((f, i) => {
          const label = t(`field.${f.key}`);
          return (
            <div key={i} className="rc-field">
              <span className="rc-label">{label}</span>
              <span className="rc-value">
                <span className={f.secret ? 'mono selectable' : 'selectable'}>{f.secret && !revealed ? MASK : breakable(fieldValue(f, t))}</span>
                {f.secret && <SmallIcon icon={revealed ? 'eyeOff' : 'eye'} label={revealed ? t('hide') : t('show')} onClick={() => setRevealed(!revealed)} />}
              </span>
              <span className="rc-copy">{!f.translate && <SmallIcon icon="copy" label={t('copyX', { x: label })} onClick={() => copy(f.value)} />}</span>
            </div>
          );
        })}
      </div>
    );

  return (
    <div className="rc">
      <div className="rc-main">
        {r.thumb ? (
          <img className="rc-thumb" src={r.thumb} alt="" draggable={false} />
        ) : (
          <span className="rc-thumb none">
            <Icon name="image" size={20} />
          </span>
        )}
        <div className="rc-col">
          <div className="rc-head">
            <span className="rc-kind" style={{ '--kind': d.color } as CSSProperties}>
              <Icon name={d.icon} size={13} weight="semibold" />
              {d.label}
            </span>
            <span>· {r.format === 'QRCode' ? 'QR' : r.format}</span>
            <span style={{ flex: 1 }} />
            {total > 1 && (
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {index + 1} / {total}
              </span>
            )}
          </div>
          {body}
          {p.warnings.map((w) => (
            <div key={w} className="rc-warn" role="note">
              <Icon name="warn" size={13} />
              <span>{t(`warn.${w}`)}</span>
            </div>
          ))}
          {(primary || d.copy) && (
            <div className="rc-actions">
              {d.copy && (
                <button className="pill" style={{ width: 32, padding: 0, flex: 'none' }} aria-label={d.copy.label} title={d.copy.label} onClick={() => copy(d.copy!.value)}>
                  <Icon name="copy" size={15} />
                </button>
              )}
              {primary?.kind === 'open-url' ? (
                <span style={{ flex: 1, minWidth: 0, display: 'flex' }}>
                  <button className="pill primary" style={{ flex: 1, minWidth: 0, borderRadius: '999px 0 0 999px' }} onClick={() => void run()}>
                    <span className="rc-ell">{openLabel}</span>
                  </button>
                  <button className="pill primary" style={{ flex: 'none', borderRadius: '0 999px 999px 0', padding: '0 10px 0 8px', marginLeft: 1 }} aria-label={t('chooseTarget')} title={t('chooseTarget')} aria-haspopup="menu" onClick={openMenu}>
                    <Icon name="caret" size={13} weight="semibold" />
                  </button>
                </span>
              ) : (
                primary && (
                  <button className="pill primary" style={{ flex: 1, minWidth: 0 }} onClick={() => void run()}>
                    <span className="rc-ell">{primary.label}</span>
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
      <div className="rc-foot">
        <span className={status ? 'rc-ok' : ''}>
          {status && <Icon name="check" size={12} />}
          {status ? t(status.key, status.params) : t('savedToSnapQR')}
        </span>
        <button className="rc-link" onClick={() => void api.invoke('code:show', r.id)}>
          {t('showInSnapQR')}
        </button>
      </div>
    </div>
  );
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const GAP = 14;
const MARGIN = 10;

/**
 * Puts its card next to a code: to the right of it, else to the left, else below or above, always inside the area
 * (the screen's usable part, or the viewer's image). The arrow points at the code.
 */
export function Placed({ target, area, children }: { target: Rect; area: Rect; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let style: CSSProperties = { visibility: 'hidden', left: 0, top: 0 };
  let arrow: CSSProperties | null = null;
  let side = '';
  if (size) {
    const { w, h } = size;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
    const cy = target.y + target.h / 2;
    const cx = target.x + target.w / 2;
    const top = clamp(cy - h / 2, area.y + MARGIN, area.y + area.h - h - MARGIN);
    const left = clamp(cx - w / 2, area.x + MARGIN, area.x + area.w - w - MARGIN);
    if (target.x + target.w + GAP + w <= area.x + area.w - MARGIN) {
      side = 'right';
      style = { left: target.x + target.w + GAP, top };
      arrow = { top: clamp(cy - top - 7, 14, h - 28) };
    } else if (target.x - GAP - w >= area.x + MARGIN) {
      side = 'left';
      style = { left: target.x - GAP - w, top };
      arrow = { top: clamp(cy - top - 7, 14, h - 28) };
    } else if (target.y + target.h + GAP + h <= area.y + area.h - MARGIN) {
      side = 'below';
      style = { left, top: target.y + target.h + GAP };
      arrow = { left: clamp(cx - left - 7, 18, w - 32) };
    } else if (target.y - GAP - h >= area.y + MARGIN) {
      side = 'above';
      style = { left, top: target.y - GAP - h };
      arrow = { left: clamp(cx - left - 7, 18, w - 32) };
    } else {
      // No room beside the code (a code as large as the screen): over it, at the bottom of the area.
      style = { left, top: area.y + area.h - h - MARGIN };
    }
  }

  return (
    <div ref={ref} className={`rc-pop ${side}`} style={style} onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      {arrow && <span className="rc-arrow" style={arrow} />}
      {children}
    </div>
  );
}

/** A polygon's bounding box. */
export function boundsOf(points: { x: number; y: number }[]): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
