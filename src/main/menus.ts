import { app, dialog, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import { DEVICE_GROUPS, DEVICES, getDevice, type DeviceGroup } from '../shared/devices';
import { LANGUAGES, languageName, type StringKey } from '../shared/i18n';
import type { OpenTarget } from '../shared/types';
import { browserIcon, listBrowsers } from './browsers';
import { openDevicePicker } from './device';
import { openWith } from './open';
import { keepPanelOpen, panelWindow, sendToPanel, showPanel } from './panel';
import { scanClipboard, scanFile } from './scan';
import { systemLanguage, t } from './state';
import { getSettings, updateSettings } from './store';
import { checkForUpdates, downloadUpdate, installUpdate, updateState } from './update';

export async function pickImageFile(): Promise<void> {
  const w = panelWindow();
  const opts = { properties: ['openFile' as const], filters: [{ name: t('images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'heic', 'tiff'] }] };
  const res = await keepPanelOpen(() => (w?.isVisible() ? dialog.showOpenDialog(w, opts) : dialog.showOpenDialog(opts)));
  if (!res.canceled && res.filePaths[0]) await scanFile(res.filePaths[0]);
}

export function showSettings(): void {
  sendToPanel('view', 'settings');
  showPanel();
}

export function setLaunchAtLogin(on: boolean): void {
  updateSettings({ launchAtLogin: on });
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on });
}

/** The update entry of the ⋯ and menu bar menus: what to do next with the current update state. */
export function updateMenuItem(): MenuItemConstructorOptions | null {
  const u = updateState();
  switch (u.status) {
    case 'off':
      return null;
    case 'checking':
      return { label: t('checkingUpdates'), enabled: false };
    case 'available':
      return { label: t('downloadUpdate', { x: u.version }), click: () => downloadUpdate() };
    case 'downloading':
      return { label: t('updateDownloading', { x: u.version, p: u.percent }), enabled: false };
    case 'ready':
      return { label: t('restartToUpdate'), click: () => installUpdate() };
    default:
      // Settings shows how the check went.
      return {
        label: t('checkForUpdates'),
        click: () => {
          showSettings();
          void checkForUpdates();
        },
      };
  }
}

/** The ⋯ button in the panel. */
export function showMoreMenu(win: BrowserWindow, x: number, y: number): void {
  const s = getSettings();
  const lang = s.language;
  const template: MenuItemConstructorOptions[] = [
    { label: t('pasteImage'), accelerator: 'CommandOrControl+V', registerAccelerator: false, click: () => void scanClipboard() },
    { label: t('openImage'), accelerator: 'CommandOrControl+O', registerAccelerator: false, click: () => void pickImageFile() },
    { type: 'separator' },
    { label: t('showAs'), enabled: false },
    { label: t('menuBarPanel'), type: 'radio', checked: s.mode === 'menubar', click: () => updateSettings({ mode: 'menubar' }) },
    { label: t('desktopWindow'), type: 'radio', checked: s.mode === 'desktop', click: () => updateSettings({ mode: 'desktop' }) },
    { type: 'separator' },
    { label: t('autoCopy'), type: 'checkbox', checked: s.autoCopySingle, click: (i) => updateSettings({ autoCopySingle: i.checked }) },
    { label: t('launchAtLogin'), type: 'checkbox', checked: s.launchAtLogin, click: (i) => setLaunchAtLogin(i.checked) },
    {
      label: t('language'),
      submenu: [
        { label: t('langSystem', { x: languageName(systemLanguage()) }), type: 'radio', checked: lang === 'system', click: () => updateSettings({ language: 'system' }) },
        { type: 'separator' },
        ...LANGUAGES.map(([code, name]): MenuItemConstructorOptions => ({ label: name, type: 'radio', checked: lang === code, click: () => updateSettings({ language: code }) })),
      ],
    },
    { type: 'separator' },
    { label: t('settingsMenu'), accelerator: 'CommandOrControl+,', registerAccelerator: false, click: () => showSettings() },
    { label: t('about', { x: app.getVersion() }), click: () => app.showAboutPanel() },
    ...[updateMenuItem()].filter((i) => i !== null),
    { label: t('quit'), accelerator: 'CommandOrControl+Q', registerAccelerator: false, click: () => app.quit() },
  ];
  void keepPanelOpen(() => new Promise<void>((done) => Menu.buildFromTemplate(template).popup({ window: win, x: Math.round(x), y: Math.round(y), callback: () => done() })));
}

/** Menus read & as a mnemonic marker and drop it; && shows one ("Laptops & displays", "AT&T"). */
const plain = (s: string) => s.replace(/&/g, '&&');

const same = (a: OpenTarget, b: OpenTarget) => a.type === b.type && (a.type === 'default' || (b.type !== 'default' && a.id === b.id));

const GROUP_LABEL: Record<DeviceGroup, StringKey> = { iphone: 'gIphone', android: 'gAndroid', fold: 'gFold', tablet: 'gTablet', display: 'gDisplay' };

/** The ▾ next to a result's Open button: browsers, then featured devices by group, then the full device list. */
export async function showOpenMenu(win: BrowserWindow, url: string, x: number, y: number): Promise<void> {
  if (!/^https?:\/\//i.test(url)) return;
  const current = getSettings().lastOpenTarget;
  const browsers = await listBrowsers();
  const def = browsers.find((b) => b.isDefault);
  const item = (label: string, target: OpenTarget, extra: Partial<MenuItemConstructorOptions> = {}): MenuItemConstructorOptions => ({
    label: plain(label),
    type: 'checkbox',
    checked: same(current, target),
    click: () => void openWith(url, target),
    ...extra,
  });

  const template: MenuItemConstructorOptions[] = [item(def ? t('systemDefault', { x: def.name }) : t('systemDefaultPlain'), { type: 'default' }), { type: 'separator' }, { label: t('browsers'), enabled: false }];
  for (const b of browsers) template.push(item(b.name, { type: 'browser', id: b.id }, { icon: await browserIcon(b) }));
  if (!browsers.length) template.push({ label: t('noBrowsers'), enabled: false });

  const curDevice = current.type === 'device' ? current.id : '';
  for (const g of DEVICE_GROUPS) {
    const list = DEVICES.filter((d) => d.group === g && (d.featured || d.id === curDevice));
    if (!list.length) continue;
    template.push({ type: 'separator' }, { label: plain(t(GROUP_LABEL[g])), enabled: false });
    for (const d of list) template.push(item(d.name, { type: 'device', id: d.id }, { sublabel: `${d.w} × ${d.h}` }));
  }
  template.push(
    { type: 'separator' },
    {
      label: t('allDevices', { n: DEVICES.length }),
      click: () => openDevicePicker(url, curDevice ? getDevice(curDevice).id : 'iphone-16-pro'),
    },
  );
  void keepPanelOpen(() => new Promise<void>((done) => Menu.buildFromTemplate(template).popup({ window: win, x: Math.round(x), y: Math.round(y), callback: () => done() })));
}
