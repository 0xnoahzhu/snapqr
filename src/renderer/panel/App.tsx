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

  if (!app) return <div ref={root} />;
  const s = app.settings;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const file = e.dataTransfer.files[0];
    if (file) void api.invoke('scan:file', api.pathForFile(file));
  };

  const style: CSSProperties = {
    background: background(s.effect, s.glassTransparency),
    boxShadow: dropping ? 'inset 0 0 0 2px var(--accent)' : 'var(--edge)',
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
