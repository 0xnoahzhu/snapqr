import type { ReactNode } from 'react';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { AppIcon, Icon } from '../ui/Icon';
import { dragRegion, HistoryRow, noDrag } from './Home';
import { usePanel } from './store';

/** A page's header: back to the home view, its title, and its own actions. */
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
        {/* Like the home header: the desktop window has Hide; the menu bar panel closes when you click elsewhere. */}
        {desktop && (
          <button className="icon-btn" aria-label={t('hide')} title={t('hide')} onClick={() => void api.invoke('panel:hide')}>
            <Icon name="minus" />
          </button>
        )}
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
        {status.action === 'grant-screen-access' && (
          <button className="pill primary" onClick={() => void api.invoke('permission:open')}>
            {t('grantAccess')}
          </button>
        )}
        {status.action === 'restart' && (
          <button className="pill primary" onClick={() => void api.invoke('permission:restart')}>
            {t('restartSnapQR')}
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
