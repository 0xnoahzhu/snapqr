// The Settings window's page (main/settingsWindow.ts), laid out like macOS System Settings: tabs in the sidebar
// on the left, the chosen tab's settings on the right. Every change is saved at once; the main process sends the
// result to every page, so the SnapQR window follows along.
import { useEffect, useLayoutEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LANGUAGES, languageName, type LangSetting } from '../../shared/i18n';
import { KEEP_DAYS, SETTINGS_TABS, type KeepDays, type SettingsTab, type UpdateState } from '../../shared/types';
import { DEFAULT_SHORTCUTS, shortcutFromKey, shortcutLabel, type ShortcutKind } from '../../shared/shortcuts';
import { api } from '../ui/api';
import { useApp, useAppSync, useT } from '../ui/appStore';
import { AppIcon } from '../ui/Icon';

type T = ReturnType<typeof useT>;

/** Each tab's colored tile and white glyph, as in System Settings. */
const TILES: Record<SettingsTab, { bg: string; glyph: ReactNode }> = {
  general: {
    bg: 'linear-gradient(180deg, #a1a1a6, #6e6e73)',
    glyph: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
  },
  appearance: {
    bg: 'linear-gradient(180deg, #e26cf2, #9b4ff0)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="#fff" />
      </>
    ),
  },
  shortcuts: {
    bg: 'linear-gradient(180deg, #ffb340, #ff8a00)',
    glyph: (
      <>
        <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
        <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9" />
      </>
    ),
  },
  codes: {
    bg: 'linear-gradient(135deg, #19c9a5, #0a62e0)',
    glyph: (
      <>
        <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5" />
        <path d="M14 14h2.5v2.5H14zM20.5 14v.01M18 18.5h2.5v2M14 20.5h.01" />
      </>
    ),
  },
  about: {
    bg: 'linear-gradient(180deg, #4ba1ff, #0a62e0)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5.5M12 7.5h.01" />
      </>
    ),
  },
};

function tabName(tab: SettingsTab, t: T): string {
  return tab === 'about' ? t('aboutTab') : t(tab);
}

function Tile({ tab }: { tab: SettingsTab }) {
  return (
    <span className="tile" style={{ background: TILES[tab].bg }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {TILES[tab].glyph}
      </svg>
    </span>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** A gray heading, then a rounded card of rows, then an optional note under it. */
function Section({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <section>
      <h2 className="sh">{title}</h2>
      <div className="card">{children}</div>
      {foot && <p className="foot">{foot}</p>}
    </section>
  );
}

/** A title with an optional gray description on the left, its control on the right. */
function Row({ name, desc, children }: { name: string; desc?: ReactNode; children?: ReactNode }) {
  return (
    <div className="sr">
      <span className="t">
        <span>{name}</span>
        {desc && <span className="d">{desc}</span>}
      </span>
      {children}
    </div>
  );
}

/** Only the switch itself toggles: a click elsewhere on the row does nothing, so the row can't be flipped by accident. */
function Switch({ name, desc, checked, onChange }: { name: string; desc?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Row name={name} desc={desc}>
      <input type="checkbox" role="switch" className="switch" aria-label={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </Row>
  );
}

/**
 * A global shortcut: click the field, then press the new keys. SnapQR's shortcuts are off while it records, so the
 * keys reach the page. Keys another app has are refused and the old shortcut stays.
 */
function ShortcutRow({ kind, name, desc }: { kind: ShortcutKind; name: string; desc: string }) {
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
    <div className="sr shortcut">
      <span className="t">
        <span>{name}</span>
        <span className="d">{desc}</span>
      </span>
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

/** The line under "Check for updates": where checking stands. */
function updateStatus(u: UpdateState, t: T): string {
  switch (u.status) {
    case 'checking':
      return t('checkingUpdates');
    case 'available':
      return t('updateAvailable', { x: u.version });
    case 'downloading':
      return t('updateDownloading', { x: u.version, p: u.percent });
    case 'ready':
      return t('updateReady', { x: u.version });
    case 'error':
      return t('updateCheckFailed');
    case 'idle':
      return u.checkedAt ? t('upToDate') : '';
    default:
      return '';
  }
}

function General() {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const set = useApp((s) => s.setSettings);
  const s = app.settings;
  return (
    <>
      <Section title={t('secStartup')}>
        <Switch name={t('launchAtLogin')} desc={t('launchAtLoginDesc')} checked={s.launchAtLogin} onChange={(on) => set({ launchAtLogin: on })} />
      </Section>
      <Section title={t('language')}>
        <Row name={t('language')} desc={t('languageDesc')}>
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
      </Section>
      <Section title={t('secScanning')}>
        <Switch name={t('autoCopy')} desc={t('autoCopyDesc')} checked={s.autoCopySingle} onChange={(on) => set({ autoCopySingle: on })} />
        <Row name={t('scanToolbar')} desc={t('scanToolbarDesc')}>
          <Seg
            label={t('scanToolbar')}
            value={s.scanToolbar}
            onChange={(v) => set({ scanToolbar: v })}
            options={[['top', t('edgeTop')], ['bottom', t('edgeBottom')], ['left', t('edgeLeft')], ['right', t('edgeRight')]]}
          />
        </Row>
      </Section>
    </>
  );
}

function Appearance() {
  const t = useT();
  const s = useApp((st) => st.app)!.settings;
  const set = useApp((st) => st.setSettings);
  const levels = t('blurLevels').split('|');
  return (
    <>
      <Section title={t('appearance')}>
        {/* The same names and order as macOS's own Appearance setting. */}
        <Row name={t('appearance')}>
          <Seg label={t('appearance')} value={s.appearance} onChange={(v) => set({ appearance: v })} options={[['system', t('appSystem')], ['light', t('appLight')], ['dark', t('appDark')]]} />
        </Row>
      </Section>
      <Section title={t('secWindow')} foot={s.effect === 'glass' ? t('blurHint') : undefined}>
        <Row name={t('effect')} desc={t('effectDesc')}>
          <Seg label={t('effect')} value={s.effect} onChange={(v) => set({ effect: v })} options={[['solid', t('solid')], ['glass', t('glass')]]} />
        </Row>
        {s.effect === 'glass' && (
          <>
            <label className="sr stack">
              <span className="top">
                <span>{t('transparency')}</span>
                <span className="val mono">{s.glassTransparency}%</span>
              </span>
              <input type="range" min={0} max={100} step={5} value={s.glassTransparency} onChange={(e) => set({ glassTransparency: Number(e.target.value) })} />
            </label>
            <label className="sr stack">
              <span className="top">
                <span>{t('blur')}</span>
                <span className="val">{levels[s.blurLevel] ?? ''}</span>
              </span>
              <input type="range" min={0} max={4} step={1} value={s.blurLevel} onChange={(e) => set({ blurLevel: Number(e.target.value) })} />
              <span className="ticks">
                {levels.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </span>
            </label>
          </>
        )}
      </Section>
    </>
  );
}

function Shortcuts() {
  const t = useT();
  return (
    <Section title={t('secGlobalShortcuts')} foot={t('shortcutHint')}>
      <ShortcutRow kind="region" name={t('snapArea')} desc={t('snapAreaDesc')} />
      <ShortcutRow kind="screen" name={t('fullScreen')} desc={t('fullScreenDesc')} />
    </Section>
  );
}

function Codes() {
  const t = useT();
  const s = useApp((st) => st.app)!.settings;
  const set = useApp((st) => st.setSettings);
  return (
    <>
      <Section title={t('secHistory')}>
        <Row name={t('keepFor')} desc={s.keepDays ? t('keepHint') : t('keepForeverDesc')}>
          <select className="select" aria-label={t('keepFor')} value={s.keepDays} onChange={(e) => set({ keepDays: Number(e.target.value) as KeepDays })}>
            {KEEP_DAYS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? t('keepForever') : n === 1 ? t('keepOneDay') : n === 365 ? t('keepOneYear') : t('keepNDays', { n })}
              </option>
            ))}
          </select>
        </Row>
      </Section>
      <Section title={t('secDelete')}>
        {/* history:clear asks first, with the number of codes. */}
        <Row name={t('deleteAllCodes')} desc={t('deleteAllDesc')}>
          <button className="btn danger" onClick={() => void api.invoke('history:clear')}>
            {t('deleteAllButton')}
          </button>
        </Row>
      </Section>
    </>
  );
}

function About() {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const set = useApp((s) => s.setSettings);
  const u = app.update;
  return (
    <>
      <div className="hero">
        <AppIcon size={72} />
        <span className="name">SnapQR</span>
        <span className="ver">{t('versionX', { x: app.version })}</span>
        <span className="copy">{t('aboutTagline')} © 2026 Noah Zhu</span>
      </div>
      {u.status !== 'off' && (
        <Section title={t('updates')}>
          <Row name={t('checkForUpdatesRow')} desc={updateStatus(u, t)}>
            <button className="btn" disabled={u.status === 'checking' || u.status === 'downloading'} onClick={() => void api.invoke('update:check')}>
              {t('checkNow')}
            </button>
          </Row>
          <Switch name={t('autoUpdate')} desc={t('autoUpdateDesc')} checked={app.settings.autoUpdate} onChange={(on) => set({ autoUpdate: on })} />
        </Section>
      )}
    </>
  );
}

const PAGES: Record<SettingsTab, () => ReactNode> = { general: General, appearance: Appearance, shortcuts: Shortcuts, codes: Codes, about: About };

function firstTab(): SettingsTab {
  const tab = new URLSearchParams(location.search).get('tab');
  return SETTINGS_TABS.find((x) => x === tab) ?? 'general';
}

export function SettingsWindow() {
  const app = useAppSync();
  const t = useT();
  const [tab, setTab] = useState<SettingsTab>(firstTab);

  // "About SnapQR" in the menu bar icon's menu, while Settings is already open.
  useEffect(() => api.on('settings:tab', setTab), []);

  useLayoutEffect(() => {
    if (app) document.title = t('settings');
  }, [app, t]);

  if (!app) return null;
  const Page = PAGES[tab];

  // ↑/↓ move between tabs while the sidebar has focus, as in System Settings.
  const onSideKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const i = SETTINGS_TABS.indexOf(tab) + (e.key === 'ArrowUp' ? -1 : 1);
    const next = SETTINGS_TABS[Math.min(SETTINGS_TABS.length - 1, Math.max(0, i))];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="win">
      <nav className="side" aria-label={t('settings')} onKeyDown={onSideKey}>
        <div className="drag" />
        {SETTINGS_TABS.map((x) => (
          <button key={x} id={`tab-${x}`} className={`tab${x === tab ? ' on' : ''}`} aria-current={x === tab ? 'page' : undefined} onClick={() => setTab(x)}>
            <Tile tab={x} />
            <span>{tabName(x, t)}</span>
          </button>
        ))}
      </nav>
      <main className="main">
        <h1 className="head">{tabName(tab, t)}</h1>
        <div className="body" key={tab}>
          <Page />
        </div>
      </main>
    </div>
  );
}
