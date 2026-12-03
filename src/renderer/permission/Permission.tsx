// The Screen Recording permission guide (main/permission.ts): a small window next to System Settings that shows,
// with looping animations, how to switch SnapQR on, or how to drag it into the list when it is missing there.
// Once macOS reports the permission as on, it offers to restart SnapQR.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PermissionState } from '../../shared/types';
import { api } from '../ui/api';
import { useAppSync, useT } from '../ui/appStore';
import { AppIcon, Icon } from '../ui/Icon';

/** The macOS arrow pointer. */
function Pointer() {
  return (
    <svg className="pointer" width="16" height="22" viewBox="0 0 16 22" aria-hidden="true">
      <path d="M1.5 1.5v16.2l4.1-3.9 2.9 6.6 2.6-1.1-2.8-6.5h5.7z" fill="#000" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

/** A row of the Screen Recording list with an animated pointer switching SnapQR on. */
function SwitchDemo() {
  return (
    <div className="demo switch-demo" aria-hidden="true">
      <div className="list-row">
        <AppIcon size={20} />
        <span>SnapQR</span>
        <span className="toggle" />
      </div>
      <Pointer />
    </div>
  );
}

/** The real SnapQR.app to drag, and an animation of it going into the list. */
function DragDemo({ label }: { label: string }) {
  return (
    <div className="demo drag-demo">
      <div
        className="drag-source"
        draggable
        title={label}
        aria-label={label}
        onDragStart={(e) => {
          e.preventDefault();
          void api.invoke('permission:drag');
        }}
      >
        <AppIcon size={34} />
        <span>SnapQR</span>
      </div>
      <div className="drop-list" aria-hidden="true">
        <span className="landed">
          <AppIcon size={20} />
        </span>
      </div>
      <span className="ghost" aria-hidden="true">
        <AppIcon size={26} />
      </span>
    </div>
  );
}

export function PermissionGuide() {
  const app = useAppSync();
  const t = useT();
  const [state, setState] = useState<PermissionState | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const ready = !!app && !!state;

  useEffect(() => {
    const off = api.on('permission:state', setState);
    void api.invoke('permission:state').then(setState);
    return off;
  }, []);

  // The window follows the content's height; the first report shows it.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !ready) return;
    const ro = new ResizeObserver(() => void api.invoke('permission:resize', el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready]);

  const close = () => void api.invoke('permission:close');
  const restart = () => void api.invoke('permission:restart');

  return (
    <div className="guide" ref={root}>
      {ready && (
        <>
          <header>
            <AppIcon size={22} />
            <h1>{state.granted ? t('permGranted') : t('permTitle')}</h1>
            <button className="icon-btn" aria-label={t('close')} title={t('close')} onClick={close}>
              <Icon name="close" size={14} />
            </button>
          </header>

          {state.granted ? (
            <div className="granted">
              <span className="done">
                <Icon name="check" size={22} />
              </span>
              <p>{t('permRestart')}</p>
              <div className="actions">
                <button className="pill" onClick={close}>
                  {t('later')}
                </button>
                <button className="pill primary" onClick={restart}>
                  {t('restartSnapQR')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <p>{t('permSwitchOn')}</p>
              <SwitchDemo />
              <p className="hint">{t('permDragHint')}</p>
              <DragDemo label={t('permDragHint')} />
              <footer>
                <span className="waiting">
                  <span className="spinner" aria-hidden="true" />
                  {t('permWaiting')}
                </span>
                <span className="links">
                  <button className="link" onClick={() => void api.invoke('open:screen-settings')}>
                    {t('openSystemSettings')}
                  </button>
                  <span>
                    {t('permAlreadyOn')}{' '}
                    <button className="link" onClick={restart}>
                      {t('restartSnapQR')}
                    </button>
                  </span>
                </span>
              </footer>
            </>
          )}
        </>
      )}
    </div>
  );
}
