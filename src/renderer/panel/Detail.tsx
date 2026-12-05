// A scanned code's details page: what it is, everything in it, and what can be done with it.
import type { MouseEvent } from 'react';
import type { Field, ScanResult } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { describe, fieldValue, type Described } from './describe';
import { useAppName } from './links';
import { dayLabel, timeLabel } from './List';
import { usePanel } from './store';

const MASK = '••••••••••••';

/** Fields the page lists; the rest are in its title already, or the link itself is shown. */
function listedFields(r: ScanResult): Field[] {
  const p = r.parsed;
  if (p.kind === 'url' || p.kind === 'link' || p.kind === 'text') return [];
  if (p.kind === 'contact') return p.fields.filter((f) => f.key !== 'name' && f.key !== 'company' && f.key !== 'jobTitle');
  return p.fields;
}

function Fields({ r }: { r: ScanResult }) {
  const t = useT();
  const revealed = usePanel((s) => s.revealed);
  const toggle = usePanel((s) => s.toggleReveal);
  const flash = usePanel((s) => s.flash);
  const fields = listedFields(r);
  if (!fields.length) return null;
  return (
    <div className="box">
      {fields.map((f, i) => {
        const key = `${r.id}:${f.key}`;
        const shown = !f.secret || revealed[key];
        const label = t(`field.${f.key}`);
        return (
          <div key={i} className="fl">
            <span style={{ flex: 'none', maxWidth: '45%' }}>{label}</span>
            <span className={f.secret && shown ? 'mono selectable' : 'selectable'} style={{ flex: 1, minWidth: 0, textAlign: 'right', color: 'var(--fg2)', overflowWrap: 'anywhere', ...(f.secret && !shown ? { letterSpacing: 1 } : {}) }}>
              {shown ? fieldValue(f, t) : MASK}
            </span>
            {f.secret && (
              <button className="icon-btn keep" aria-label={shown ? t('hide') : t('show')} title={shown ? t('hide') : t('show')} aria-pressed={!!revealed[key]} onClick={() => toggle(key)}>
                <Icon name={shown ? 'eyeOff' : 'eye'} size={14} />
              </button>
            )}
            {!f.translate && (
              <button className="icon-btn" aria-label={t('copyX', { x: label })} title={t('copyX', { x: label })} onClick={() => void api.invoke('copy', f.value).then(() => flash({ key: 'copied' }))}>
                <Icon name="copy" size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A drawn map around the pin, not a real one: fetching map tiles would tell a server where the code points. */
function MapSketch() {
  return (
    <div className="map" aria-hidden="true">
      <i className="water" style={{ left: -10, top: 72, width: 420, height: 64, transform: 'rotate(-8deg)' }} />
      <i className="park" style={{ left: 236, top: 10, width: 70, height: 44 }} />
      <i style={{ left: -20, top: 44, width: 420, height: 7, transform: 'rotate(-8deg)' }} />
      <i style={{ left: 120, top: -20, width: 7, height: 160, transform: 'rotate(14deg)' }} />
      <i style={{ left: 40, top: 0, width: 4, height: 90, transform: 'rotate(14deg)' }} />
      <i style={{ left: 200, top: 26, width: 160, height: 4, transform: 'rotate(-8deg)' }} />
      <svg width="26" height="32" viewBox="0 0 26 32">
        <path d="M13 31s11-9.6 11-18A11 11 0 0 0 2 13c0 8.4 11 18 11 18z" fill="#e5484d" stroke="#fff" strokeWidth="2" />
        <circle cx="13" cy="13" r="4" fill="#fff" />
      </svg>
    </div>
  );
}

function Actions({ r, d }: { r: ScanResult; d: Described }) {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const flash = usePanel((s) => s.flash);
  const copy = (value: string) => void api.invoke('copy', value).then(() => flash({ key: 'copied' }));
  const p = d.primary;
  const openLabel = t('openIn', { x: app.openLabel || t('defaultBrowser') });

  const run = async () => {
    if (!p) return;
    if (p.kind === 'open-url') {
      const name = await api.invoke('open:primary', p.uri);
      if (name) flash({ key: 'opened', params: { x: name } });
    } else if (p.kind === 'open-uri') await api.invoke('open:external', p.uri);
    else if (p.kind === 'copy') copy(p.value);
    else if (p.kind === 'contact') await api.invoke('contact:add', r.text);
    else if (p.kind === 'search') {
      await api.invoke('open:search', r.text);
      flash({ key: 'searched' });
    }
  };
  const openMenu = (e: MouseEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    void api.invoke('open:menu', p && p.kind === 'open-url' ? p.uri : r.text, b.left, b.bottom + 4);
  };

  if (!p && !d.copy) return null;
  // The default action first, at its natural width, as in a macOS sheet or inspector; Copy beside it.
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {p?.kind === 'open-url' ? (
        <span style={{ display: 'flex', minWidth: 0, maxWidth: '100%' }}>
          <button className="pill primary" style={{ minWidth: 0, borderRadius: '999px 0 0 999px', paddingRight: 12 }} onClick={() => void run()}>
            <span className="ell">{openLabel}</span>
          </button>
          <button className="pill primary" style={{ flex: 'none', borderRadius: '0 999px 999px 0', padding: '0 10px 0 8px', marginLeft: 1 }} aria-label={t('chooseTarget')} title={t('chooseTarget')} aria-haspopup="menu" onClick={openMenu}>
            <Icon name="caret" size={13} weight="semibold" />
          </button>
        </span>
      ) : (
        p && (
          <button className="pill primary" style={{ minWidth: 0, maxWidth: '100%' }} onClick={() => void run()}>
            {p.kind === 'copy' && <Icon name="copy" size={14} />}
            <span className="ell">{p.label}</span>
          </button>
        )
      )}
      {d.copy && (
        <button className="pill" style={{ minWidth: 0, maxWidth: '100%' }} onClick={() => copy(d.copy!.value)}>
          <Icon name="copy" size={14} />
          <span className="ell">{d.copy.label}</span>
        </button>
      )}
    </div>
  );
}

export function DetailView() {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const r = usePanel((s) => s.detail)!;
  const items = usePanel((s) => s.items);
  const total = usePanel((s) => s.total);
  const { back, step, remove } = usePanel();
  const appName = useAppName(r);
  const d = describe(r, t, appName);
  const index = items.findIndex((x) => x.id === r.id);
  const source = r.source === 'region' ? t('snapArea') : r.source === 'screen' ? t('fullScreen') : r.source === 'image' ? t('srcImage') : t('srcClipboard');
  const warnings = r.parsed.warnings;

  return (
    <div className="view">
      <div className="dhead">
        <span className="glass">
          <button aria-label={t('back')} title={t('back')} onClick={back}>
            <Icon name="back" size={17} />
          </button>
        </span>
        <span style={{ flex: 1 }} />
        {index >= 0 && <span style={{ fontSize: 11, color: 'var(--fg2)', marginRight: 8, fontVariantNumeric: 'tabular-nums' }}>{t('position', { i: (index + 1).toLocaleString(lang), n: total.toLocaleString(lang) })}</span>}
        <span className="glass">
          <button aria-label={t('newer')} title={t('newer')} disabled={index <= 0} onClick={() => void step(-1)}>
            <Icon name="up" size={16} />
          </button>
          <button aria-label={t('older')} title={t('older')} disabled={index < 0 || index >= total - 1} onClick={() => void step(1)}>
            <Icon name="caret" size={16} />
          </button>
        </span>
      </div>

      <div className="dbody" key={r.id}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          {d.avatar ? (
            <span className="kt" style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: '#8e8e93', fontSize: 19, fontWeight: 600 }}>
              {d.avatar}
            </span>
          ) : (
            <span className="kt" style={{ width: 52, height: 52, borderRadius: 13, backgroundColor: d.color }}>
              <Icon name={d.icon} size={30} weight="semibold" />
            </span>
          )}
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="selectable" style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.45, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
              {d.title}
            </span>
            <span style={{ color: 'var(--fg2)', overflowWrap: 'anywhere' }}>
              {d.label}
              {d.sub && <span className="selectable"> · {d.sub}</span>}
            </span>
          </div>
        </div>
        <Actions r={r} d={d} />

        {warnings.map((w) => (
          <div key={w} role="note" style={{ display: 'flex', gap: 8, fontSize: 12, padding: '8px 12px', borderRadius: 10, background: 'var(--warn-bg)', color: 'var(--warn-fg)' }}>
            <span style={{ flex: 'none', display: 'flex', marginTop: 1 }}>
              <Icon name="warn" size={14} />
            </span>
            <span>{t(`warn.${w}`)}</span>
          </div>
        ))}
        {d.map && <MapSketch />}
        {d.mono && (
          <div className="box selectable" style={{ padding: '10px 12px', color: 'var(--fg2)', overflowWrap: 'anywhere' }}>
            {d.mono}
          </div>
        )}
        {d.prose && (
          <div className="box selectable" style={{ padding: '10px 12px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {d.prose}
          </div>
        )}
        <Fields r={r} />
        {d.note && <div style={{ fontSize: 11, letterSpacing: 0.06, color: 'var(--fg2)', padding: '0 4px', marginTop: -4 }}>{d.note}</div>}
      </div>

      <div className="dfoot">
        <span className="ell">
          {source} · {dayLabel(t, lang, r.time)} {timeLabel(lang, r.time)}
        </span>
        <button className="link-btn danger" onClick={() => void remove(r)}>
          {t('remove')}
        </button>
      </div>
    </div>
  );
}
