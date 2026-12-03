import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { api } from '../ui/api';
import { useAppSync, useT } from '../ui/appStore';
import { Icon } from '../ui/Icon';
import { Home } from './Home';
import { Busy, Empty, HistoryView, SettingsView, Status, SubHeader } from './Other';
import { Results } from './Results';
import { usePanel } from './store';

/** Panel tint: Glass lets the macOS material show through; Solid is opaque. */
function background(effect: 'glass' | 'solid', transparency: number): string {
  if (effect === 'solid') return 'var(--solid)';
  const alpha = Math.round((1 - (transparency / 100) * 0.85) * 100) / 100;
  return `rgba(var(--glass-rgb), ${alpha})`;
}

/** Laid over the panel while a file is dragged over it. */
const DROP_TINT = 'linear-gradient(color-mix(in srgb, var(--accent) 14%, transparent), color-mix(in srgb, var(--accent) 14%, transparent))';

export function App() {
  const app = useAppSync();
  const t = useT();
  const view = usePanel((s) => s.view);
  const toast = usePanel((s) => s.toast);
  const root = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);

  // Events from the main process.
  useEffect(() => {
    const p = usePanel.getState();
    const offs = [
      api.on('results', p.showResults),
      api.on('busy', p.setBusy),
      api.on('status', p.setStatus),
      api.on('view', p.go),
    ];
    void p.loadHistory();
    return () => offs.forEach((off) => off());
  }, []);

  // The window follows the content's height.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => void api.invoke('panel:resize', el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard: ⌘V paste an image, ⌘O open one, ⌘, settings, Esc back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT') return;
      if (e.metaKey && e.key === 'v') void api.invoke('scan:clipboard');
      else if (e.metaKey && e.key === 'o') void api.invoke('scan:pick-file');
      else if (e.metaKey && e.key === ',') usePanel.getState().go('settings');
      else if (e.key === 'Escape') {
        if (usePanel.getState().view !== 'home') usePanel.getState().go('home');
        else void api.invoke('panel:hide');
      } else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  // When the window becomes active, Chromium can hand focus to the first control as if it had been tabbed to, which
  // draws a focus ring on the History button. Nothing looks focused until the user moves focus with Tab; a control
  // focused by a click or by the window opening is let go again (text fields keep their focus).
  useEffect(() => {
    let keyboard = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') keyboard = true;
    };
    const onPointer = () => (keyboard = false);
    // After the event, so a click still lands on the control first.
    const letGo = () =>
      setTimeout(() => {
        const el = document.activeElement;
        if (!keyboard && el instanceof HTMLElement && el !== document.body && el.tagName !== 'INPUT') el.blur();
      });
    const onWindowFocus = () => {
      keyboard = false;
      letGo();
    };
    addEventListener('keydown', onKey, true);
    addEventListener('pointerdown', onPointer, true);
    addEventListener('focus', onWindowFocus);
    document.addEventListener('focusin', letGo);
    return () => {
      removeEventListener('keydown', onKey, true);
      removeEventListener('pointerdown', onPointer, true);
      removeEventListener('focus', onWindowFocus);
      document.removeEventListener('focusin', letGo);
    };
  }, []);

  if (!app) return <div ref={root} />;
  const s = app.settings;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const file = e.dataTransfer.files[0];
    if (file) void api.invoke('scan:file', api.pathForFile(file));
  };

  const style: CSSProperties = {
    // No edge or ring of our own on the outside: macOS rounds the window's corners and draws its border, and its
    // corner radius isn't known here, so a CSS edge would be cut off at the corners.
    background: dropping ? `${DROP_TINT}, ${background(s.effect, s.glassTransparency)}` : background(s.effect, s.glassTransparency),
    minHeight: 60,
    padding: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    position: 'relative',
    transition: 'background 0.2s',
  };

  return (
    <div
      ref={root}
      style={style}
      onDragOver={(e) => {
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={onDrop}
    >
      {view === 'home' && <Home />}
      {view === 'busy' && <Busy />}
      {view === 'results' && <Results />}
      {view === 'empty' && <Empty />}
      {view === 'status' && <Status />}
      {view === 'history' && <HistoryView />}
      {view === 'settings' && (
        <>
          <SubHeader title={t('settings')} />
          <SettingsView />
        </>
      )}
      {toast && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 12, display: 'flex', justifyContent: 'center' }}>
          <span className="toast" role="status">
            <span style={{ color: '#5ff0c8', display: 'flex' }}>
              <Icon name="check" size={14} />
            </span>
            {t(toast.key, toast.params)}
          </span>
        </div>
      )}
    </div>
  );
}
