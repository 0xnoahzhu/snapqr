// electron-updater as SnapQR's UpdaterBackend (updater.ts), for packaged macOS builds that carry
// update info (resources/app-update.yml, written by electron-builder from its `publish` setting).
// Development runs and builds without it get null: no updates. SNAPQR_NO_UPDATE=1 turns updates
// off in a packaged build.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { MacUpdater } from 'electron-updater';
import type { UpdaterBackend } from './updater';

export function createUpdaterBackend(): UpdaterBackend | null {
  if (!app.isPackaged || process.platform !== 'darwin' || process.env.SNAPQR_NO_UPDATE === '1') return null;
  if (!existsSync(join(process.resourcesPath, 'app-update.yml'))) return null;
  const updater = new MacUpdater();

  // SnapQR decides when to download (Settings › Updates › Automatic updates, updater.ts).
  updater.autoDownload = false;
  // A version downloaded and not installed by a restart installs when SnapQR quits.
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = false;
  updater.allowDowngrade = false;
  // Errors reach SnapQR through the 'error' event; electron-updater's own info lines are noise.
  updater.logger = { info: () => undefined, warn: (m: unknown) => console.warn('[update]', m), error: (m: unknown) => console.error('[update]', m) };

  return {
    on: (event: string, listener: (...args: never[]) => void) => updater.on(event as 'error', listener as () => void),
    checkForUpdates: () => updater.checkForUpdates(),
    downloadUpdate: () => updater.downloadUpdate(),
    // Squirrel.Mac replaces the bundle and starts the new version.
    quitAndInstall: () => updater.quitAndInstall(),
  } as UpdaterBackend;
}
