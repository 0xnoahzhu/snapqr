import { app, nativeImage, type NativeImage } from 'electron';
import type { BrowserInfo } from './types';
import * as darwin from './darwin';
import * as win32 from './win32';
import * as linux from './linux';

export type { BrowserInfo };

const impl = process.platform === 'darwin' ? darwin : process.platform === 'win32' ? win32 : linux;

let cache: { at: number; list: Promise<BrowserInfo[]> } | null = null;
const icons = new Map<string, NativeImage | null>();

/** Installed browsers, default first. Cached for a few minutes. */
export function listBrowsers(force = false): Promise<BrowserInfo[]> {
  if (!cache || force || Date.now() - cache.at > 5 * 60_000) {
    const list = impl
      .detect()
      .then((l) => l.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name)))
      .catch((err) => {
        console.error('[snapqr] browser detection failed:', err);
        return [] as BrowserInfo[];
      });
    cache = { at: Date.now(), list };
  }
  return cache.list;
}

export async function findBrowser(id: string): Promise<BrowserInfo | undefined> {
  return (await listBrowsers()).find((b) => b.id === id);
}

export function launchBrowser(browser: BrowserInfo, url: string): Promise<void> {
  return impl.launch(browser, url);
}

/** 16px icon for menus. Not available for Linux .desktop files. */
export async function browserIcon(browser: BrowserInfo): Promise<NativeImage | undefined> {
  if (process.platform === 'linux') return undefined;
  if (!icons.has(browser.path) && browser.iconPng) {
    const icon = nativeImage.createFromBuffer(Buffer.from(browser.iconPng, 'base64'), { scaleFactor: 2 });
    if (!icon.isEmpty()) icons.set(browser.path, icon);
  }
  if (!icons.has(browser.path)) {
    try {
      const icon = await app.getFileIcon(browser.path, { size: 'normal' });
      icons.set(browser.path, icon.isEmpty() ? null : icon.resize({ width: 16, height: 16, quality: 'best' }));
    } catch {
      icons.set(browser.path, null);
    }
  }
  return icons.get(browser.path) ?? undefined;
}
