// The Settings window's page (main/settingsWindow.ts). Every change is saved at once; the main process sends the
// result to every page, so the panel follows along.
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LANGUAGES, languageName, type LangSetting } from '../../shared/i18n';
import { KEEP_DAYS, type KeepDays } from '../../shared/types';
import { DEFAULT_SHORTCUTS, shortcutFromKey, shortcutLabel, type ShortcutKind } from '../../shared/shortcuts';
import { api } from '../ui/api';
import { useApp, useAppSync, useT } from '../ui/appStore';

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} title={text} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Group({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <section className="group">
      <h2>{title}</h2>
      <div className="rows">{children}</div>
      {foot && <p className="foot">{foot}</p>}
    </section>
  );
}

/** A label on the left and its control on the right. */
function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <span className="name">{name}</span>
      {children}
    </div>
  );
}

/** Only the switch itself toggles: a click elsewhere on the row does nothing, so the row can't be flipped by accident. */
function Switch({ name, checked, onChange }: { name: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="set-row">
      <span className="name">{name}</span>
      <input type="checkbox" role="switch" className="switch" aria-label={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  );
}

/**
 * A global shortcut: click the field, then press the new keys. SnapQR's shortcuts are off while it records, so the
 * keys reach the page. Keys another app has are refused and the old shortcut stays.
 */
function ShortcutRow({ kind, name }: { kind: ShortcutKind; name: string }) {
  const t = useT();
  const app = useApp((s) => s.app);
  const [recording, setRecording] = useState(false);
  /** Keys just refused because they are taken. */
  const [refused, setRefused] = useState('');
  if (!app) return null;
  const accel = app.settings.shortcuts[kind];
  const { label, taken } = app.shortcuts[kind];

  const record = (on: boolean) => {
    setRecording(on);
    void api.invoke('shortcut:pause', on);
  };
  const change = async (keys: string) => {
    const { ok } = await api.invoke('shortcut:set', kind, keys);
    setRefused(ok ? '' : shortcutLabel(keys));
  };
  const onKeyDown = async (e: KeyboardEvent) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
    if (plain && e.key === 'Escape') return record(false);
    if (plain && (e.key === 'Backspace' || e.key === 'Delete')) {
      await change('');
      return record(false);
    }
    const keys = shortcutFromKey(e);
    if (!keys) return; // only modifiers so far, or no ⌘, ⌃ or ⌥
    await change(keys);
    record(false);
  };

  const error = refused || (taken && !recording ? label : '');
  return (
    <div className="set-row shortcut">
      <span className="name">{name}</span>
      {accel !== DEFAULT_SHORTCUTS[kind] && (
        <button className="link-btn" onClick={() => void change(DEFAULT_SHORTCUTS[kind])}>
          {t('shortcutReset')}
        </button>
      )}
      <button
        className={`key-field${recording ? ' recording' : ''}${error && !recording ? ' taken' : ''}`}
        aria-label={name}
        onClick={() => {
          setRefused('');
          record(!recording);
        }}
        onKeyDown={(e) => void onKeyDown(e)}
        onBlur={() => recording && record(false)}
      >
        {recording ? t('shortcutRecord') : refused || label || t('shortcutOff')}
      </button>
      {error && !recording && <span className="error">{t('shortcutTaken', { x: error })}</span>}
    </div>
  );
}

export function SettingsWindow() {
  const app = useAppSync();
  const t = useT();
  const set = useApp((s) => s.setSettings);
  const root = useRef<HTMLDivElement>(null);

  // The window follows the content's height (the glass sliders come and go).
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => void api.invoke('settings:resize', el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!app]);

  useLayoutEffect(() => {
    if (app) document.title = t('settings');
  }, [app, t]);

  if (!app) return <div ref={root} />;
  const s = app.settings;
  const levels = t('blurLevels').split('|');

  return (
    <div ref={root} className="settings">
      <Group title={t('general')}>
        <Row name={t('language')}>
          <select className="select" aria-label={t('language')} value={s.language} onChange={(e) => set({ language: e.target.value as LangSetting })}>
            <option value="system">{t('langSystem', { x: languageName(app.systemLang) })}</option>
            <hr />
            {LANGUAGES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </Row>
        <Switch name={t('launchAtLogin')} checked={s.launchAtLogin} onChange={(on) => set({ launchAtLogin: on })} />
        <Switch name={t('autoCopy')} checked={s.autoCopySingle} onChange={(on) => set({ autoCopySingle: on })} />
        <Row name={t('showAs')}>
          <Seg label={t('showAs')} value={s.mode} onChange={(v) => set({ mode: v })} options={[['menubar', t('modeMenubarShort')], ['desktop', t('modeDesktopShort')]]} />
        </Row>
        <Row name={t('scanToolbar')}>
          <Seg
            label={t('scanToolbar')}
            value={s.scanToolbar}
            onChange={(v) => set({ scanToolbar: v })}
            options={[['top', t('edgeTop')], ['bottom', t('edgeBottom')], ['left', t('edgeLeft')], ['right', t('edgeRight')]]}
          />
        </Row>
      </Group>

      <Group title={t('shortcuts')} foot={t('shortcutHint')}>
        <ShortcutRow kind="region" name={t('snapArea')} />
        <ShortcutRow kind="screen" name={t('fullScreen')} />
      </Group>

      <Group title={t('codes')} foot={s.keepDays ? t('keepHint') : undefined}>
        <Row name={t('keepFor')}>
          <select className="select" aria-label={t('keepFor')} value={s.keepDays} onChange={(e) => set({ keepDays: Number(e.target.value) as KeepDays })}>
            {KEEP_DAYS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? t('keepForever') : n === 1 ? t('keepOneDay') : n === 365 ? t('keepOneYear') : t('keepNDays', { n })}
              </option>
            ))}
          </select>
        </Row>
        <Row name="">
          <button className="pill" style={{ marginLeft: 'auto' }} onClick={() => void api.invoke('history:clear')}>
            {t('clearAll')}
          </button>
        </Row>
      </Group>

      <Group title={t('appearance')}>
        <Row name={t('theme')}>
          <Seg label={t('theme')} value={s.appearance} onChange={(v) => set({ appearance: v })} options={[['system', t('appSystem')], ['light', t('appLight')], ['dark', t('appDark')]]} />
        </Row>
        <Row name={t('effect')}>
          <Seg label={t('effect')} value={s.effect} onChange={(v) => set({ effect: v })} options={[['solid', t('solid')], ['glass', t('glass')]]} />
        </Row>
        {s.effect === 'glass' && (
          <>
            <label className="set-row stacked">
              <span className="name">
                <span>{t('transparency')}</span>
                <span className="mono value">{s.glassTransparency}%</span>
              </span>
              <input type="range" min={0} max={100} step={5} value={s.glassTransparency} onChange={(e) => set({ glassTransparency: Number(e.target.value) })} />
            </label>
            <label className="set-row stacked">
              <span className="name">
                <span>{t('blur')}</span>
                <span className="value">{levels[s.blurLevel] ?? ''}</span>
              </span>
              <input type="range" min={0} max={4} step={1} value={s.blurLevel} onChange={(e) => set({ blurLevel: Number(e.target.value) })} />
              <span className="hint">{t('blurHint')}</span>
            </label>
          </>
        )}
      </Group>

      <Group title={t('updates')}>
        <Row name={t('versionX', { x: app.version })}>{null}</Row>
        {app.update.status !== 'off' && <Switch name={t('autoUpdate')} checked={s.autoUpdate} onChange={(on) => set({ autoUpdate: on })} />}
      </Group>
    </div>
  );
}
