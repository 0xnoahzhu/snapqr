import type { CSSProperties, MouseEvent } from 'react';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { AppIcon, Icon, type IconName } from '../ui/Icon';
import { badgeColors, shortText, timeAgo } from './format';
import { usePanel } from './store';
import { UpdateBanner } from './Update';

/** In desktop-window mode the header is the handle that moves the window. */
export const dragRegion = (desktop: boolean): CSSProperties => (desktop ? ({ WebkitAppRegion: 'drag' } as CSSProperties) : {});
export const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

export function openMoreMenu(e: MouseEvent<HTMLElement>): void {
  const r = e.currentTarget.getBoundingClientRect();
  void api.invoke('panel:more-menu', r.left, r.bottom + 4);
}

function Header() {
  const t = useT();
  const desktop = useApp((s) => s.app?.settings.mode === 'desktop');
  const go = usePanel((s) => s.go);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 30, paddingLeft: 4, ...dragRegion(desktop) }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
        <AppIcon size={20} />
        SnapQR
      </span>
      <span style={{ display: 'flex', gap: 2, ...noDrag }}>
        <button className="icon-btn" aria-label={t('history')} title={t('history')} onClick={() => go('history')}>
          <Icon name="history" />
        </button>
        <button className="icon-btn" aria-label={t('more')} title={t('more')} onClick={openMoreMenu}>
          <Icon name="more" />
        </button>
        {desktop && (
          <button className="icon-btn" aria-label={t('hide')} title={t('hide')} onClick={() => void api.invoke('panel:hide')}>
            <Icon name="minus" />
          </button>
        )}
      </span>
    </div>
  );
}

function Tile({ icon, title, keys, primary, onClick }: { icon: IconName; title: string; keys: string; primary?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={primary ? 'tile tile-primary' : 'tile'}
      style={{
        height: 92,
        borderRadius: 'var(--r-tile)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        padding: '12px 14px',
        textAlign: 'left',
      }}
    >
      <Icon name={icon} size={22} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
        <span className="mono" style={{ fontSize: 11.5, opacity: 0.75 }}>
          {keys}
        </span>
      </span>
    </button>
  );
}

export function HistoryRow({ r }: { r: import('../../shared/types').ScanResult }) {
  const t = useT();
  const showOne = usePanel((s) => s.showOne);
  return (
    <button
      className="row"
      onClick={() => showOne(r)}
      style={{ display: 'flex', alignItems: 'center', gap: 8, height: 30, padding: '0 6px', borderRadius: 10, fontSize: 12, width: '100%', textAlign: 'left' }}
    >
      <span className="badge" style={badgeColors(r.parsed.kind)}>
        {t(`kind.${r.parsed.kind}`)}
      </span>
      <span className="mono" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {shortText(r)}
      </span>
      <span style={{ color: 'var(--fg3)', fontSize: 11, flex: 'none' }}>{timeAgo(t, r.time)}</span>
    </button>
  );
}

export function Home() {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const history = usePanel((s) => s.history);
  const go = usePanel((s) => s.go);
  const recent = history.slice(0, 3);
  return (
    <>
      <Header />
      <UpdateBanner />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <Tile icon="region" title={t('snapArea')} keys={app.shortcuts.region} primary onClick={() => void api.invoke('scan:region')} />
        <Tile icon="screen" title={t('fullScreen')} keys={app.shortcuts.screen} onClick={() => void api.invoke('scan:screen')} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className="pill" onClick={() => void api.invoke('scan:clipboard')}>
          <Icon name="copy" size={14} />
          {t('pasteImage')}
          <span className="mono" style={{ opacity: 0.55, fontSize: 11 }}>
            ⌘V
          </span>
        </button>
        <button className="pill" onClick={() => void api.invoke('scan:pick-file')}>
          <Icon name="image" size={14} />
          {t('openImage')}
        </button>
      </div>
      <div
        style={{
          height: 44,
          border: '1.5px dashed var(--dash)',
          borderRadius: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '0 12px',
          fontSize: 12,
          color: 'var(--fg2)',
        }}
      >
        {app.settings.mode === 'menubar' ? t('dropMenubar') : t('dropDesktop')}
      </div>
      {recent.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px 2px' }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--fg2)' }}>{t('recent')}</span>
            <button style={{ fontSize: 11.5, color: 'var(--accent)', height: 20, padding: '0 4px' }} onClick={() => go('history')}>
              {t('seeAll')}
            </button>
          </div>
          {recent.map((r) => (
            <HistoryRow key={r.id} r={r} />
          ))}
        </div>
      )}
    </>
  );
}
