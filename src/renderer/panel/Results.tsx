import type { MouseEvent, ReactNode } from 'react';
import type { Field, ScanResult } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { Icon, type IconName } from '../ui/Icon';
import { badgeColors, splitUrl } from './format';
import { SubHeader } from './Other';
import { usePanel } from './store';

const MASK = '••••••••';

/** Lets a long URL or value wrap after / ? & = # rather than in the middle of a word. */
function breakable(text: string): ReactNode[] {
  return text.split(/(?<=[/?&=#])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));
}

function Pill({ icon, label, primary, onClick }: { icon: IconName; label: string; primary?: boolean; onClick: () => void }) {
  return (
    <button className={primary ? 'pill primary' : 'pill'} onClick={onClick}>
      <Icon name={icon} size={14} />
      {label}
    </button>
  );
}

function SmallIcon({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button className="icon-btn" style={{ width: 24, height: 22 }} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} size={13} />
    </button>
  );
}

function Fields({ r }: { r: ScanResult }) {
  const t = useT();
  const revealed = usePanel((s) => !!s.revealed[r.id]);
  const toggle = usePanel((s) => s.toggleReveal);
  const flash = usePanel((s) => s.flash);
  const copy = (f: Field) => void api.invoke('copy', f.value).then(() => flash({ key: 'copied' }));
  if (!r.parsed.fields.length) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: '2px 10px', alignItems: 'center', fontSize: 12 }}>
      {r.parsed.fields.map((f, i) => (
        <FieldRow key={i} label={t(`field.${f.key}`)} value={f.translate ? t(f.value as Parameters<typeof t>[0]) : f.secret && !revealed ? MASK : f.value}>
          {f.secret && <SmallIcon icon="eye" label={t('show')} onClick={() => toggle(r.id)} />}
          {!f.translate && <SmallIcon icon="copy" label={t('copy')} onClick={() => copy(f)} />}
        </FieldRow>
      ))}
    </div>
  );
}

function FieldRow({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <>
      <span style={{ color: 'var(--fg2)', whiteSpace: 'nowrap' }}>{label}</span>
      <span className="mono selectable" style={{ overflowWrap: 'anywhere' }}>
        {breakable(value)}
      </span>
      <span style={{ display: 'flex' }}>{children}</span>
    </>
  );
}

function Card({ r, index, total }: { r: ScanResult; index: number; total: number }) {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const flash = usePanel((s) => s.flash);
  const p = r.parsed;
  const copy = (text: string) => void api.invoke('copy', text).then(() => flash({ key: 'copied' }));
  const external = (uri: string) => void api.invoke('open:external', uri);
  const openLabel = app.openLabel || t('defaultBrowser');

  const openPrimary = async () => {
    const name = await api.invoke('open:primary', p.uri ?? r.text);
    if (name) flash({ key: 'opened', params: { x: name } });
  };
  const openMenu = (e: MouseEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    void api.invoke('open:menu', p.uri ?? r.text, b.left, b.bottom + 4);
  };

  let body: ReactNode;
  if (p.kind === 'url' && p.host) {
    const [a, host, rest] = splitUrl(r.text, p.host);
    body = (
      <div className="mono selectable" style={{ fontSize: 12, lineHeight: 1.45, overflowWrap: 'anywhere' }}>
        <span style={{ color: 'var(--fg2)' }}>{breakable(a)}</span>
        <b>{host}</b>
        <span style={{ color: 'var(--fg2)' }}>{breakable(rest)}</span>
      </div>
    );
  } else if (p.fields.length) body = <Fields r={r} />;
  else
    body = (
      <div className="mono selectable" style={{ fontSize: 12, lineHeight: 1.45, wordBreak: 'break-all', whiteSpace: 'pre-wrap', maxHeight: 140, overflowY: 'auto' }}>
        {r.text}
      </div>
    );

  const secret = p.fields.find((f) => f.secret);
  const actions: ReactNode[] = [<Pill key="copy" icon="copy" label={t('copy')} onClick={() => copy(r.text)} />];
  if (p.kind === 'url' && p.uri) {
    actions.push(
      <span key="open" style={{ display: 'inline-flex', minWidth: 0 }}>
        <button className="pill primary" style={{ borderRadius: '999px 0 0 999px', minWidth: 0 }} title={t('openIn', { x: openLabel })} onClick={() => void openPrimary()}>
          <Icon name="open" size={14} />
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('openIn', { x: openLabel })}</span>
        </button>
        <button className="pill primary" style={{ flex: 'none', borderRadius: '0 999px 999px 0', padding: '0 8px 0 6px', marginLeft: 1 }} aria-label={t('chooseTarget')} title={t('chooseTarget')} onClick={openMenu}>
          <Icon name="caret" size={13} />
        </button>
      </span>,
    );
  } else if (p.kind === 'wifi' && secret) actions.push(<Pill key="pw" icon="copy" label={t('copyPassword')} primary onClick={() => copy(secret.value)} />);
  else if (p.kind === 'email' && p.uri) actions.push(<Pill key="m" icon="mail" label={t('writeEmail')} primary onClick={() => external(p.uri!)} />);
  else if (p.kind === 'phone' && p.uri) actions.push(<Pill key="c" icon="call" label={t('call')} primary onClick={() => external(p.uri!)} />);
  else if (p.kind === 'sms' && p.uri) actions.push(<Pill key="s" icon="message" label={t('sendMessage')} primary onClick={() => external(p.uri!)} />);
  else if (p.kind === 'geo' && p.uri) actions.push(<Pill key="g" icon="pin" label={t('openMap')} primary onClick={() => external(p.uri!)} />);
  else if (p.kind === 'link' && p.uri) actions.push(<Pill key="l" icon="open" label={t('open')} primary onClick={() => external(p.uri!)} />);
  else if (p.kind === 'text')
    actions.push(<Pill key="q" icon="search" label={t('search')} onClick={() => void api.invoke('open:search', r.text).then(() => flash({ key: 'searched' }))} />);

  return (
    <div className="card" style={{ flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 10 }}>
      {r.thumb ? (
        <img src={r.thumb} alt="" style={{ flex: 'none', width: 52, height: 52, borderRadius: 10, background: '#fff', padding: 3, objectFit: 'contain', boxShadow: '0 0 0 0.5px rgba(0,0,0,0.12)' }} />
      ) : (
        <span style={{ flex: 'none', width: 52, height: 52, borderRadius: 10, background: 'var(--hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg3)' }}>
          <Icon name="image" size={20} />
        </span>
      )}
      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, color: 'var(--fg2)' }}>
          <span className="badge" style={badgeColors(p.kind)}>
            {t(`kind.${p.kind}`)}
          </span>
          <span>{r.format === 'QRCode' ? 'QR' : r.format}</span>
          <span style={{ flex: 1 }} />
          {total > 1 && <span>{index + 1}</span>}
        </div>
        {body}
        {p.warnings.map((w) => (
          <div key={w} style={{ display: 'flex', gap: 5, alignItems: 'flex-start', fontSize: 11.5, color: 'var(--warn-fg)', background: 'var(--warn-bg)', padding: '4px 8px', borderRadius: 10 }}>
            <span style={{ flex: 'none', marginTop: 1.5, display: 'flex' }}>
              <Icon name="warn" size={13} />
            </span>
            <span>{t(`warn.${w}`)}</span>
          </div>
        ))}
      </div>
      </div>
      {/* Under the thumbnail too, so the buttons get the card's full width and stay on one line. */}
      <div style={{ display: 'flex', gap: 6, minWidth: 0 }}>{actions}</div>
    </div>
  );
}

export function Results() {
  const t = useT();
  const results = usePanel((s) => s.results);
  const flash = usePanel((s) => s.flash);
  const copyAll = () => void api.invoke('copy', results.map((r) => r.text).join('\n')).then(() => flash({ key: 'copiedN', params: { n: results.length } }));
  return (
    <>
      <SubHeader
        title={results.length === 1 ? t('oneCode') : t('codesFound', { n: results.length })}
        right={
          results.length > 1 && (
            <button className="pill" style={{ height: 24, fontSize: 11.5, background: 'transparent', boxShadow: 'none', color: 'var(--fg2)' }} onClick={copyAll}>
              {t('copyAll')}
            </button>
          )
        }
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 560, overflowY: 'auto', margin: '0 -2px', padding: '0 2px 2px' }}>
        {results.map((r, i) => (
          <Card key={r.id} r={r} index={i} total={results.length} />
        ))}
      </div>
    </>
  );
}
