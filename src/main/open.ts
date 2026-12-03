import { shell } from 'electron';
import { getDevice } from '../shared/devices';
import type { OpenTarget } from '../shared/types';
import { findBrowser, launchBrowser, listBrowsers } from './browsers';
import { openInDevice } from './device';
import { getSettings, updateSettings } from './store';

const isWeb = (url: string) => /^https?:\/\//i.test(url);

/** Opens a URL with a specific target and remembers it as the new primary action. Returns the target's name. */
export async function openWith(url: string, target: OpenTarget): Promise<string | undefined> {
  if (!isWeb(url)) return;
  updateSettings({ lastOpenTarget: target });
  if (target.type === 'device') {
    updateSettings({ recentDevices: [target.id, ...getSettings().recentDevices.filter((id) => id !== target.id)].slice(0, 3) });
    openInDevice(url, target.id);
    return getDevice(target.id).name;
  }
  if (target.type === 'browser') {
    const b = await findBrowser(target.id);
    if (b) {
      await launchBrowser(b, url);
      return b.name;
    }
  }
  await shell.openExternal(url);
  return (await listBrowsers()).find((b) => b.isDefault)?.name;
}

export function openPrimary(url: string): Promise<string | undefined> {
  return openWith(url, getSettings().lastOpenTarget);
}

/** Name for the primary open button, e.g. "Chrome" or "iPhone 16 Pro"; empty means the default browser. */
export async function primaryLabel(): Promise<string> {
  const t = getSettings().lastOpenTarget;
  if (t.type === 'device') return getDevice(t.id).name;
  const browsers = await listBrowsers();
  if (t.type === 'browser') {
    const b = browsers.find((x) => x.id === t.id);
    if (b) return b.name;
  }
  return browsers.find((b) => b.isDefault)?.name ?? '';
}

/** Non-web links (mailto:, tel:, weixin://...) go to whatever app the OS has for them. */
export async function openExternalUri(uri: string): Promise<void> {
  if (/^(javascript|file|data|vbscript):/i.test(uri)) return;
  await shell.openExternal(uri);
}
