import { app, dialog, Menu, nativeImage, type BrowserWindow, type MenuItemConstructorOptions, type NativeImage } from 'electron';
import { deviceIconMask } from '../shared/deviceIcon';
import { DEVICE_GROUPS, DEVICES, isDevice, getDevice, type Device, type DeviceGroup } from '../shared/devices';
import type { StringKey } from '../shared/i18n';
import type { OpenTarget } from '../shared/types';
import { browserIcon, listBrowsers } from './browsers';
import { openWith } from './open';
import { panelWindow } from './panel';
import { scanFile } from './scan';
import { t } from './state';
import { getSettings, updateSettings } from './store';
import { promptForUpdates, updateState } from './update';

export async function pickImageFile(): Promise<void> {
  const w = panelWindow();
  const opts = { properties: ['openFile' as const], filters: [{ name: t('images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'heic', 'tiff'] }] };
  const res = await (w?.isVisible() ? dialog.showOpenDialog(w, opts) : dialog.showOpenDialog(opts));
  if (!res.canceled && res.filePaths[0]) await scanFile(res.filePaths[0]);
}

export function setLaunchAtLogin(on: boolean): void {
  updateSettings({ launchAtLogin: on });
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on });
}

/** Check for Updates… in the menu bar icon's menu; none in a build that does not update itself. */
export function updateMenuItem(): MenuItemConstructorOptions | null {
  if (updateState().status === 'off') return null;
  return { label: t('checkForUpdates'), click: () => void promptForUpdates() };
}

/** Menus read & as a mnemonic marker and drop it; && shows one ("Laptops & displays", "AT&T"). */
const plain = (s: string) => s.replace(/&/g, '&&');

const same = (a: OpenTarget, b: OpenTarget) => a.type === b.type && (a.type === 'default' || (b.type !== 'default' && a.id === b.id));

const GROUP_LABEL: Record<DeviceGroup, StringKey> = { iphone: 'gIphone', android: 'gAndroid', fold: 'gFold', tablet: 'gTablet', display: 'gDisplay' };

const deviceIcons = new Map<string, NativeImage>();

/** A device's silhouette at 16 pt, a template image that the menu tints for light and dark. */
function deviceIcon(d: Device): NativeImage {
  let img = deviceIcons.get(d.id);
  if (!img) {
    const size = 32; // 16 pt at 2x
    const mask = deviceIconMask(d, size);
    const bgra = Buffer.alloc(size * size * 4); // black, premultiplied: only the alpha byte is set
    for (let i = 0; i < mask.length; i++) bgra[i * 4 + 3] = mask[i];
    img = nativeImage.createFromBitmap(bgra, { width: size, height: size, scaleFactor: 2 });
    img.setTemplateImage(true);
    deviceIcons.set(d.id, img);
  }
  return img;
}

/**
 * The ▾ next to a link's Open button: the default browser and the other browsers, the devices used last, then every
 * device in a submenu per group. A native menu, so it can be as long as it needs and reach past the panel.
 */
/** The Open in menu; onOpen runs once something is chosen. */
export async function showOpenMenu(win: BrowserWindow, url: string, x: number, y: number, onOpen?: () => void): Promise<void> {
  if (!/^https?:\/\//i.test(url)) return;
  const s = getSettings();
  const current = s.lastOpenTarget;
  const browsers = await listBrowsers();
  const def = browsers.find((b) => b.isDefault);
  const item = (label: string, target: OpenTarget, extra: Partial<MenuItemConstructorOptions> = {}): MenuItemConstructorOptions => ({
    label: plain(label),
    type: 'checkbox',
    checked: same(current, target),
    click: () => {
      onOpen?.();
      void openWith(url, target);
    },
    ...extra,
  });
  const deviceItem = (d: Device) => item(d.name, { type: 'device', id: d.id }, { sublabel: `${d.w} × ${d.h}`, icon: deviceIcon(d) });

  const template: MenuItemConstructorOptions[] = [item(def ? t('systemDefault', { x: def.name }) : t('systemDefaultPlain'), { type: 'default' })];
  for (const b of browsers) if (!b.isDefault) template.push(item(b.name, { type: 'browser', id: b.id }, { icon: await browserIcon(b) }));

  const recent = s.recentDevices.filter(isDevice).map(getDevice);
  if (recent.length) template.push({ type: 'separator' }, { label: t('recentDevices'), enabled: false }, ...recent.map(deviceItem));

  template.push({ type: 'separator' });
  for (const g of DEVICE_GROUPS) {
    const list = DEVICES.filter((d) => d.group === g);
    if (!list.length) continue;
    template.push({ label: plain(t(GROUP_LABEL[g])), sublabel: String(list.length), submenu: list.map(deviceItem) });
  }
  Menu.buildFromTemplate(template).popup({ window: win, x: Math.round(x), y: Math.round(y) });
}
