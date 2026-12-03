import type { ReactNode } from 'react';
import { api } from '../ui/api';
import { useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { usePanel } from './store';

/** A page's header: back to the list (after the window's traffic lights). */
function SubHeader() {
  const t = useT();
  const back = usePanel((s) => s.back);
  return (
    <div className="dhead">
      <button className="back-btn" onClick={back}>
        <Icon name="back" size={15} />
        {t('back')}
      </button>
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
