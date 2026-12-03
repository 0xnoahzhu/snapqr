// A scanned code's details page: what it is, everything in it, and what can be done with it.
import type { MouseEvent } from 'react';
import type { Field, ScanResult } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { describe, fieldValue, type Described } from './describe';
import { useAppName } from './links';
import { CloseButton, dayLabel, timeLabel } from './List';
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
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 11, color: 'var(--fg3)' }}>{label}</span>
              <span className={f.secret && shown ? 'mono selectable' : 'selectable'} style={{ fontSize: 13, overflowWrap: 'anywhere' }}>
                {shown ? fieldValue(f, t) : MASK}
              </span>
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
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {d.copy && (
        <button className="pill" style={{ width: 36, padding: 0, flex: 'none' }} aria-label={d.copy.label} title={d.copy.label} onClick={() => copy(d.copy!.value)}>
          <Icon name="copy" size={15} />
        </button>
      )}
      {p?.kind === 'open-url' ? (
        <span style={{ flex: 1, minWidth: 0, display: 'flex' }}>
          <button className="pill primary" style={{ flex: 1, minWidth: 0, borderRadius: '999px 0 0 999px' }} onClick={() => void run()}>
            <span className="ell">{openLabel}</span>
          </button>
          <button className="pill primary" style={{ flex: 'none', borderRadius: '0 999px 999px 0', padding: '0 10px 0 8px', marginLeft: 1 }} aria-label={t('chooseTarget')} title={t('chooseTarget')} aria-haspopup="menu" onClick={openMenu}>
            <Icon name="caret" size={13} />
          </button>
        </span>
      ) : (
        p && (
          <button className="pill primary" style={{ flex: 1, minWidth: 0 }} onClick={() => void run()}>
            <span className="ell">{p.label}</span>
          </button>
        )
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
        <button className="back-btn" onClick={back}>
          <Icon name="back" size={15} />
          {t('back')}
        </button>
        <span style={{ flex: 1 }} />
        {index >= 0 && <span style={{ fontSize: 11.5, color: 'var(--fg3)', marginRight: 2 }}>{t('position', { i: (index + 1).toLocaleString(lang), n: total.toLocaleString(lang) })}</span>}
        <button className="icon-btn" aria-label={t('newer')} title={t('newer')} disabled={index <= 0} style={{ opacity: index <= 0 ? 0.3 : 1 }} onClick={() => void step(-1)}>
          <Icon name="up" size={15} />
        </button>
        <button className="icon-btn" aria-label={t('older')} title={t('older')} disabled={index < 0 || index >= total - 1} style={{ opacity: index < 0 || index >= total - 1 ? 0.3 : 1 }} onClick={() => void step(1)}>
          <Icon name="caret" size={15} />
        </button>
        <CloseButton />
      </div>

      <div className="dbody" key={r.id}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {d.avatar ? (
            <span className="kt" style={{ width: 46, height: 46, borderRadius: 999, background: 'linear-gradient(160deg, #b9bcc4, #8a8e98)', fontSize: 17, fontWeight: 600 }}>
              {d.avatar}
            </span>
          ) : (
            <span className="kt" style={{ width: 46, height: 46, borderRadius: 12, background: d.color }}>
              <Icon name={d.icon} size={24} />
            </span>
          )}
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: d.color }}>{d.label}</span>
            <span className="selectable" style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
              {d.title}
            </span>
            {d.sub && (
              <span className="selectable" style={{ fontSize: 12, color: 'var(--fg2)', overflowWrap: 'anywhere' }}>
                {d.sub}
              </span>
            )}
          </div>
        </div>

        {warnings.map((w) => (
          <div key={w} role="note" style={{ display: 'flex', gap: 8, fontSize: 12, padding: '8px 10px', borderRadius: 10, background: 'var(--warn-bg)', color: 'var(--warn-fg)' }}>
            <span style={{ flex: 'none', display: 'flex', marginTop: 1 }}>
              <Icon name="warn" size={14} />
            </span>
            <span>{t(`warn.${w}`)}</span>
          </div>
        ))}
        {d.map && <MapSketch />}
        {d.mono && (
          <div className="box mono selectable" style={{ padding: '10px 12px', fontSize: 11.5, color: 'var(--fg2)', overflowWrap: 'anywhere' }}>
            {d.mono}
          </div>
        )}
        {d.prose && (
          <div className="box selectable" style={{ padding: '10px 12px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {d.prose}
          </div>
        )}
        <Fields r={r} />
        {d.note && <div style={{ fontSize: 11.5, color: 'var(--fg3)', padding: '0 2px' }}>{d.note}</div>}
      </div>

      <div className="dfoot">
        <Actions r={r} d={d} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11.5, color: 'var(--fg3)' }}>
          <span className="ell">
            {source} · {dayLabel(t, lang, r.time)} {timeLabel(lang, r.time)}
          </span>
          <button className="link-btn" onClick={() => void remove(r)}>
            {t('remove')}
          </button>
        </div>
      </div>
    </div>
  );
}
