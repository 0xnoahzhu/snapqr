import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CHROME_DEVICE_COUNT, DEVICE_GROUPS, DEVICES, getDevice, type DeviceGroup } from '../../shared/devices';
import type { StringKey } from '../../shared/i18n';
import type { DeviceAction } from '../../shared/ipc';
import { IN_APP_BAR, type ShellPart } from '../../shared/shell';
import type { DeviceState, Message } from '../../shared/types';
import { api } from '../ui/api';
import { useAppSync, useT } from '../ui/appStore';
import { Grip, Icon, type IconName } from '../ui/Icon';

// The shell and the grip move the window; buttons and the screen don't.
const drag = { WebkitAppRegion: 'drag' } as CSSProperties;
const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

const GROUP_LABEL: Record<DeviceGroup, StringKey> = { iphone: 'gIphone', android: 'gAndroid', fold: 'gFold', tablet: 'gTablet', display: 'gDisplay' };
const GROUP_ICON: Record<DeviceGroup, IconName> = { iphone: 'phone', android: 'phone', fold: 'fold', tablet: 'tablet', display: 'laptop' };

const act = (action: DeviceAction, arg?: unknown) => api.invoke('device:action', action, arg);

function Part({ p, dark }: { p: ShellPart; dark?: boolean }) {
  const bg = p.homeBar && dark ? 'rgba(255,255,255,0.85)' : p.bg;
  return <div style={{ position: 'absolute', left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.rad, background: bg, boxShadow: p.sh }} />;
}

function Picker({ state }: { state: DeviceState }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const q = query.trim().toLowerCase();
  const groups = DEVICE_GROUPS.map((g) => ({ g, items: DEVICES.filter((d) => d.group === g && (!q || d.name.toLowerCase().includes(q))) })).filter((x) => x.items.length);
  const { x, y, maxH } = state.layout.picker;
  return (
    <div
      className="floating"
      style={{ position: 'absolute', left: x, top: y, width: 290, maxHeight: maxH, display: 'flex', flexDirection: 'column', borderRadius: 20, overflow: 'hidden', ...noDrag }}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.key === 'Escape' && void act('picker', false)}
    >
      <div style={{ padding: 8 }}>
        <input ref={input} className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchDevices', { n: DEVICES.length })} aria-label={t('searchDevices', { n: DEVICES.length })} />
      </div>
      <div style={{ overflowY: 'auto', padding: '0 6px 6px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {groups.map(({ g, items }) => (
          <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--fg3)', padding: '4px 10px 2px', textTransform: 'uppercase' }}>{t(GROUP_LABEL[g])}</div>
            {items.map((d) => (
              <button key={d.id} className={d.id === state.deviceId ? 'dv on' : 'dv'} onClick={() => void act('device', d.id)}>
                <Icon name={GROUP_ICON[d.group]} size={14} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                {d.src === 'snapqr' && <span style={{ fontSize: 9.5, fontWeight: 600, padding: '1px 5px', borderRadius: 999, background: 'var(--hover)', opacity: 0.85 }}>SnapQR</span>}
                <span style={{ fontSize: 10.5, opacity: 0.7 }}>
                  {d.w}×{d.h}
                </span>
              </button>
            ))}
          </div>
        ))}
        {!groups.length && <div style={{ padding: 18, textAlign: 'center', color: 'var(--fg2)' }}>{t('noDevices')}</div>}
      </div>
      <div style={{ padding: '7px 12px', borderTop: '0.5px solid var(--sep)', fontSize: 11, color: 'var(--fg2)' }}>
        {t('syncNote', { chrome: CHROME_DEVICE_COUNT, extra: DEVICES.length - CHROME_DEVICE_COUNT })}
      </div>
    </div>
  );
}

export function DeviceUi() {
  useAppSync();
  const t = useT();
  const [state, setState] = useState<DeviceState | null>(null);
  /** The button whose action just finished, shown with a check for a moment, and what it did. */
  const [done, setDone] = useState<{ action: DeviceAction; message: Message } | null>(null);
  const pass = useRef(false);

  useEffect(() => {
    const off = api.on('device:state', setState);
    void api.invoke('device:state').then((s) => s && setState(s));
    return off;
  }, []);

  if (!state) return null;
  const L = state.layout;
  const v = L.view;
  const dev = getDevice(state.deviceId);

  /** Clicks on empty, transparent parts of the window pass through to whatever is below. */
  const setPass = (on: boolean) => {
    if (pass.current === on) return;
    pass.current = on;
    void api.invoke('device:passthrough', on);
  };
  const run = async (action: DeviceAction) => {
    const m = await act(action);
    if (m) {
      const next = { action, message: m };
      setDone(next);
      setTimeout(() => setDone((cur) => (cur === next ? null : cur)), 1500);
    }
  };
  const tool = (icon: IconName, label: string, action: DeviceAction, enabled = true) => {
    const ok = done?.action === action;
    return (
      <button className="tb" aria-label={label} title={ok ? t(done.message.key, done.message.params) : label} disabled={!enabled} onClick={() => void run(action)} style={noDrag}>
        {ok ? (
          <span style={{ color: 'var(--ok)', display: 'flex' }}>
            <Icon name="check" size={16} />
          </span>
        ) : (
          <Icon name={icon} size={16} />
        )}
      </button>
    );
  };
  const orient = state.spanned ? ` · ${t('unfolded')}` : state.landscape ? ` · ${t('landscape')}` : '';
  /** The device button's tooltip: which device this is, its viewport and how it is turned. */
  const current = `${dev.name} · ${v.spec}${orient}`;

  return (
    <div
      style={{ position: 'fixed', inset: 0 }}
      onMouseMove={(e) => setPass(e.target === e.currentTarget && !state.pickerOpen)}
      onMouseLeave={() => setPass(false)}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && state.pickerOpen) void act('picker', false);
      }}
    >
      {/* Device shell */}
      <div title={t('dragToMove')} style={{ position: 'absolute', left: L.device.x, top: L.device.y, width: v.w, height: v.h, ...drag }}>
        {v.under.map((p, i) => (
          <Part key={i} p={p} />
        ))}
        <div style={{ position: 'absolute', left: v.screen.x, top: v.screen.y, width: v.screen.w, height: v.screen.h, borderRadius: v.screen.rad, overflow: 'hidden', ...noDrag }}>
          {/* The page's colour around a hole where the native page view is: the page stays visible when this layer is raised above it. */}
          <div style={{ position: 'absolute', left: v.page.x, top: v.page.y, width: v.page.w, height: v.page.h, borderRadius: v.page.r, boxShadow: `0 0 0 ${Math.ceil(Math.max(v.screen.w, v.screen.h))}px ${state.screen.bg}`, overflow: 'hidden' }}>
            {state.snapshot && <img src={state.snapshot} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%' }} />}
          </div>
          {dev.inApp && (
            <div
              style={{
                position: 'absolute',
                left: v.page.x,
                top: v.page.y - IN_APP_BAR * v.scale,
                width: v.page.w,
                height: IN_APP_BAR * v.scale,
                background: '#ededed',
                color: '#1d1d1f',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: `0 ${14 * v.scale}px`,
                fontSize: 15 * v.scale,
              }}
            >
              <Icon name="close" size={18 * v.scale} />
              <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>{state.title || dev.inApp}</span>
              <Icon name="more" size={18 * v.scale} />
            </div>
          )}
        </div>
        {v.over.map((p, i) => (
          <Part key={i} p={p} dark={state.screen.dark} />
        ))}
      </div>

      {/* Toolbar */}
      <div className="toolbar floating" style={{ left: L.toolbar.x, top: L.toolbar.y }}>
        <div title={t('dragToMove')} style={{ width: 32, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg3)', ...drag }}>
          <Grip />
        </div>
        <button className="tb" aria-label={`${t('devices')}: ${current}`} title={current} onClick={() => void act('picker')} style={noDrag}>
          <Icon name="devices" size={16} />
        </button>
        {tool('rotate', t('rotate'), 'rotate', v.canRotate)}
        {tool('fold', state.spanned ? t('fold') : t('unfold'), 'fold', v.canFold)}
        <div className="tb-sep" />
        {tool('reload', t('reload'), 'reload')}
        {tool('camera', t('screenshot'), 'screenshot')}
        {tool('link', t('copyLink'), 'copy-url')}
        {tool('open', t('openBrowser'), 'open-external')}
        <div className="tb-sep" />
        {tool('close', t('close'), 'close')}
      </div>

      {state.showHint && (
        <div style={{ position: 'absolute', left: L.hint.x, top: L.hint.y, width: 150, padding: '7px 10px', borderRadius: 12, background: 'rgba(22,22,24,0.88)', color: '#fff', fontSize: 11.5, lineHeight: 1.4, boxShadow: '0 6px 18px rgba(0,0,0,0.25)', pointerEvents: 'none' }}>
          <span style={{ display: 'inline-block', marginRight: 6, verticalAlign: 'middle' }}>
            <Grip color="#fff" />
          </span>
          {t('dragToMove')}
        </div>
      )}

      {state.pickerOpen && <Picker state={state} />}

      {/* What the last action did, for screen readers: the check on its button says it to everyone else. */}
      <span role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
        {done ? t(done.message.key, done.message.params) : ''}
      </span>
    </div>
  );
}
