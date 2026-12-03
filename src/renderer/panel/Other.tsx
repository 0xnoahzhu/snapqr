import type { ReactNode } from 'react';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { AppIcon, Icon } from '../ui/Icon';
import { dragRegion, HistoryRow, noDrag } from './Home';
import { usePanel } from './store';
import { UpdateSection } from './Update';

export function SubHeader({ title, right }: { title: string; right?: ReactNode }) {
  const t = useT();
  const go = usePanel((s) => s.go);
  const desktop = useApp((s) => s.app?.settings.mode === 'desktop');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 30, gap: 6, ...dragRegion(desktop) }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, minWidth: 0 }}>
        <button className="icon-btn" style={noDrag} aria-label={t('back')} title={t('back')} onClick={() => go('home')}>
          <Icon name="back" />
        </button>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 2, ...noDrag }}>
        {right}
        <button className="icon-btn" aria-label={t('close')} title={t('close')} onClick={() => (desktop ? go('home') : void api.invoke('panel:hide'))}>
          <Icon name="close" size={14} />
        </button>
      </span>
    </div>
  );
}

export function Busy() {
  const t = useT();
  return (
    <div style={{ height: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--fg2)' }}>
      <span style={{ opacity: 0.55, animation: 'pulse 1s ease-in-out infinite alternate' }}>
        <AppIcon size={30} />
      </span>
      <span>{t('scanning')}</span>
    </div>
  );
}

export function Empty() {
  const t = useT();
  const empty = usePanel((s) => s.empty);
  return (
    <>
      <SubHeader title={t('noCodes')} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12, padding: '4px 14px 10px', color: 'var(--fg2)' }}>
        <div>{empty ? t(empty.key, empty.params) : t('noCodes')}</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="pill primary" onClick={() => void api.invoke('scan:region')}>
            <Icon name="region" size={14} />
            {t('snapArea')}
          </button>
          <button className="pill" onClick={() => void api.invoke('scan:clipboard')}>
            <Icon name="copy" size={14} />
            {t('pasteImage')}
          </button>
        </div>
      </div>
    </>
  );
}

export function Status() {
  const t = useT();
  const status = usePanel((s) => s.status);
  if (!status) return null;
  return (
    <>
      <SubHeader title="SnapQR" />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12, padding: '4px 14px 10px' }}>
        <span style={{ color: status.level === 'error' ? 'var(--warn-fg)' : 'var(--fg2)', display: 'flex' }}>
          <Icon name="warn" size={22} />
        </span>
        <div style={{ color: 'var(--fg2)' }}>{t(status.message.key, status.message.params)}</div>
        {status.action === 'open-screen-settings' && (
          <button className="pill primary" onClick={() => void api.invoke('open:screen-settings')}>
            {t('openSystemSettings')}
          </button>
        )}
      </div>
    </>
  );
}

export function HistoryView() {
  const t = useT();
  const history = usePanel((s) => s.history);
  const clear = usePanel((s) => s.clearHistory);
  return (
    <>
      <SubHeader
        title={t('history')}
        right={
          history.length > 0 && (
            <button className="pill" style={{ height: 24, fontSize: 11.5, background: 'transparent', boxShadow: 'none', color: 'var(--fg2)' }} onClick={() => void clear()}>
              {t('clear')}
            </button>
          )
        }
      />
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 520, overflowY: 'auto' }}>
        {history.map((r) => (
          <HistoryRow key={r.id} r={r} />
        ))}
        {!history.length && <div style={{ padding: 24, textAlign: 'center', color: 'var(--fg2)' }}>{t('historyEmpty')}</div>}
      </div>
    </>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--fg2)' }}>{title}</span>
      {children}
    </div>
  );
}

export function SettingsView() {
  const t = useT();
  const s = useApp((st) => st.app!.settings);
  const set = useApp((st) => st.setSettings);
  const levels = t('blurLevels').split('|');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 4px 6px' }}>
      <Section title={t('appearance')}>
        <Seg value={s.appearance} onChange={(v) => set({ appearance: v })} options={[['system', t('appSystem')], ['light', t('appLight')], ['dark', t('appDark')]]} />
      </Section>
      <Section title={t('effect')}>
        <Seg value={s.effect} onChange={(v) => set({ effect: v })} options={[['solid', t('solid')], ['glass', t('glass')]]} />
      </Section>
      {s.effect === 'glass' && (
        <>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>{t('transparency')}</span>
              <span className="mono" style={{ color: 'var(--fg2)' }}>
                {s.glassTransparency}%
              </span>
            </span>
            <input type="range" min={0} max={100} step={5} value={s.glassTransparency} onChange={(e) => set({ glassTransparency: Number(e.target.value) })} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>{t('blur')}</span>
              <span style={{ color: 'var(--fg2)' }}>{levels[s.glassBlur] ?? ''}</span>
            </span>
            <input type="range" min={0} max={3} step={1} value={s.glassBlur} onChange={(e) => set({ glassBlur: Number(e.target.value) })} />
            <span style={{ fontSize: 11, color: 'var(--fg3)' }}>{t('blurHint')}</span>
          </label>
        </>
      )}
      <Section title={t('showAs')}>
        <Seg value={s.mode} onChange={(v) => set({ mode: v })} options={[['menubar', t('modeMenubarShort')], ['desktop', t('modeDesktopShort')]]} />
      </Section>
      <Section title={t('scanToolbar')}>
        <Seg value={s.scanToolbar} onChange={(v) => set({ scanToolbar: v })} options={[['top', t('edgeTop')], ['bottom', t('edgeBottom')], ['left', t('edgeLeft')], ['right', t('edgeRight')]]} />
      </Section>
      <Section title={t('updates')}>
        <UpdateSection />
      </Section>
    </div>
  );
}
