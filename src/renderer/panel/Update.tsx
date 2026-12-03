// The update banner on the home view and the Updates section of Settings (main/updater.ts).
import type { ReactNode } from 'react';
import type { UpdateState } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { usePanel } from './store';

const download = () => void api.invoke('update:download');
const install = () => void api.invoke('update:install');

function Progress({ percent }: { percent: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

/** What the banner says about a new version; null when there is nothing to say. */
function bannerKey(u: UpdateState): string | null {
  return u.status === 'available' || u.status === 'downloading' || u.status === 'ready' ? `${u.status}:${u.version}` : null;
}

/** A new version: download it, watch it download, or restart into it. Can be put away until the next change. */
export function UpdateBanner() {
  const t = useT();
  const u = useApp((s) => s.app!.update);
  const hidden = usePanel((s) => s.hiddenUpdate);
  const hide = usePanel((s) => s.hideUpdate);
  const key = bannerKey(u);
  if (!key || key === hidden) return null;

  let title: string;
  let detail: ReactNode = null;
  let action: ReactNode = null;
  if (u.status === 'available') {
    title = t('updateAvailable', { x: u.version });
    action = (
      <button className="pill primary" onClick={download}>
        {t('download')}
      </button>
    );
  } else if (u.status === 'downloading') {
    title = t('updateDownloading', { x: u.version, p: u.percent });
    detail = <Progress percent={u.percent} />;
  } else if (u.status === 'ready') {
    title = t('updateReady', { x: u.version });
    // The button goes under the text: beside it, a long title and the hint would wrap line by line.
    detail = (
      <>
        <span style={{ fontSize: 11.5, color: 'var(--fg2)' }}>{t('updateReadyHint')}</span>
        <button className="pill primary" style={{ alignSelf: 'flex-start', marginTop: 2 }} onClick={install}>
          {t('restartToUpdate')}
        </button>
      </>
    );
  } else return null;

  return (
    <div className="card" role="status" style={{ alignItems: u.status === 'ready' ? 'flex-start' : 'center', padding: '8px 6px 8px 12px', gap: 10 }}>
      <span style={{ color: 'var(--accent)', display: 'flex', paddingTop: u.status === 'ready' ? 1 : 0 }}>
        <Icon name="download" size={18} />
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{title}</span>
        {detail}
      </span>
      {action}
      {u.status !== 'downloading' && (
        <button className="icon-btn" style={{ width: 24, height: 24 }} aria-label={t('close')} title={t('close')} onClick={() => hide(key)}>
          <Icon name="close" size={12} />
        </button>
      )}
    </div>
  );
}

function statusText(t: ReturnType<typeof useT>, u: UpdateState): string {
  switch (u.status) {
    case 'off':
      return t('updatesOff');
    case 'idle':
      return u.checkedAt === null ? '' : t('upToDate');
    case 'checking':
      return t('checkingUpdates');
    case 'available':
      return t('updateAvailable', { x: u.version });
    case 'downloading':
      return t('updateDownloading', { x: u.version, p: u.percent });
    case 'ready':
      return t('updateReady', { x: u.version });
    case 'error':
      return t('updateFailed');
  }
}

/** Settings › Updates: the version, how the last check went, the next step, and automatic downloads. */
export function UpdateSection() {
  const t = useT();
  const app = useApp((s) => s.app!);
  const set = useApp((s) => s.setSettings);
  const u = app.update;
  const text = statusText(t, u);

  let action: ReactNode = null;
  if (u.status === 'idle' || u.status === 'error' || u.status === 'checking')
    action = (
      <button className="pill" disabled={u.status === 'checking'} onClick={() => void api.invoke('update:check')}>
        {t('checkNow')}
      </button>
    );
  else if (u.status === 'available')
    action = (
      <button className="pill primary" onClick={download}>
        {t('download')}
      </button>
    );
  else if (u.status === 'ready')
    action = (
      <button className="pill primary" onClick={install}>
        {t('restartToUpdate')}
      </button>
    );

  return (
    <div className="card" style={{ flexDirection: 'column', gap: 10, padding: '10px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t('versionX', { x: app.version })}</span>
          {text && (
            <span style={{ fontSize: 11.5, color: u.status === 'error' ? 'var(--err-fg)' : 'var(--fg2)' }} title={u.status === 'error' ? u.message : undefined}>
              {text}
            </span>
          )}
        </span>
        {action}
      </div>
      {u.status === 'downloading' && <Progress percent={u.percent} />}
      {u.status !== 'off' && (
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12 }}>
          <span>{t('autoUpdate')}</span>
          <input type="checkbox" className="switch" checked={app.settings.autoUpdate} onChange={(e) => set({ autoUpdate: e.target.checked })} />
        </label>
      )}
    </div>
  );
}
