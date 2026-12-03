import type { ReactNode } from 'react';
import { api } from '../ui/api';
import { useT } from '../ui/appStore';
import { AppIcon, Icon } from '../ui/Icon';
import { CloseButton } from './List';
import { usePanel } from './store';

/** A page's header: back to the list, and the desktop window's close button. */
function SubHeader() {
  const t = useT();
  const back = usePanel((s) => s.back);
  return (
    <div className="dhead">
      <button className="back-btn" onClick={back}>
        <Icon name="back" size={15} />
        {t('back')}
      </button>
      <span style={{ flex: 1 }} />
      <CloseButton />
    </div>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <SubHeader />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12, padding: '8px 18px 20px', color: 'var(--fg2)' }}>{children}</div>
    </div>
  );
}

export function Busy() {
  const t = useT();
  return (
    <div style={{ height: 140, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--fg2)' }}>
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
    <Page>
      <div style={{ fontWeight: 600, color: 'var(--fg)' }}>{t('noCodes')}</div>
      {empty && <div>{t(empty.key, empty.params)}</div>}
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
    </Page>
  );
}

export function Status() {
  const t = useT();
  const status = usePanel((s) => s.status);
  if (!status) return null;
  return (
    <Page>
      <span style={{ color: status.level === 'error' ? 'var(--warn-fg)' : 'var(--fg2)', display: 'flex' }}>
        <Icon name="warn" size={22} />
      </span>
      <div>{t(status.message.key, status.message.params)}</div>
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
    </Page>
  );
}
