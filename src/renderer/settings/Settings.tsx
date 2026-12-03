// The Settings window's page (main/settingsWindow.ts). Every change is saved at once; the main process sends the
// result to every page, so the panel follows along.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { LANGUAGES, languageName, type LangSetting } from '../../shared/i18n';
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

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h2>{title}</h2>
      <div className="rows">{children}</div>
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
