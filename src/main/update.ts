// The one updater of the app (updater.ts), wired to the settings, the pages, and the Check for Updates
// dialogs of the ⋯ and menu bar menus.
import { app, dialog, nativeImage } from 'electron';
import type { UpdateState } from '../shared/types';
import { openExternalUri } from './open';
import { resourcePath } from './paths';
import { broadcastState, t } from './state';
import { getSettings, onSettingsChange } from './store';
import { createUpdater, type Updater } from './updater';
import { createUpdaterBackend } from './updaterBackend';

let updater: Updater | null = null;

export function startUpdates(): void {
  updater = createUpdater({
    backend: createUpdaterBackend(),
    auto: () => getSettings().autoUpdate,
    emit: () => {
      void broadcastState();
      void tellWhenDone();
    },
  });
  onSettingsChange((s, prev) => {
    if (s.autoUpdate !== prev.autoUpdate) updater?.autoChanged();
  });
  updater.start();
}

export function updateState(): UpdateState {
  return updater?.getState() ?? { status: 'off' };
}

/** Downloads the available version; does nothing unless there is one. */
export function downloadUpdate(): void {
  if (updater?.getState().status === 'available') updater.download();
}

/** Restarts into the downloaded version; does nothing unless one is ready. */
export function installUpdate(): void {
  if (updater?.getState().status === 'ready') updater.install();
}

/** A version's release notes. */
const RELEASE_NOTES = 'https://github.com/0xnoahzhu/snapqr/releases/tag/v';

/** A dialog is open: one at a time. */
let showing = false;
/** The user started the download from a dialog: say when it is ready (or failed). */
let waiting = false;

/** A native alert in front of everything, with SnapQR's icon; resolves with the index of the button pressed. */
async function alert(message: string, detail: string, buttons: string[], cancelId: number): Promise<number> {
  app.focus({ steal: true });
  const icon = nativeImage.createFromPath(resourcePath('icon.png'));
  const { response } = await dialog.showMessageBox({ message, detail, buttons, defaultId: 0, cancelId, noLink: true, icon });
  return response;
}

/** Tells the user where the update stands, and does what they choose. */
async function tell(u: UpdateState): Promise<void> {
  switch (u.status) {
    case 'idle':
      await alert(t('upToDateTitle'), t('upToDateDetail', { x: app.getVersion() }), [t('ok')], 0);
      return;
    case 'available': {
      const r = await alert(t('updateAvailable', { x: u.version }), t('updateAvailableDetail', { x: app.getVersion() }), [t('download'), t('whatsNew'), t('later')], 2);
      if (r === 0) {
        waiting = true;
        downloadUpdate();
      } else if (r === 1) void openExternalUri(RELEASE_NOTES + u.version);
      return;
    }
    case 'downloading':
      waiting = true;
      await alert(t('updateDownloading', { x: u.version, p: u.percent }), t('updateDownloadingDetail'), [t('ok')], 0);
      return;
    case 'ready':
      if ((await alert(t('updateReady', { x: u.version }), t('updateReadyHint'), [t('restartToUpdate'), t('later')], 1)) === 0) installUpdate();
      return;
    case 'error':
      await alert(t('updateErrorTitle'), t('updateErrorDetail'), [t('ok')], 0);
      return;
    case 'checking':
    case 'off':
      return;
  }
}

async function show(u: UpdateState): Promise<void> {
  showing = true;
  try {
    await tell(u);
  } finally {
    showing = false;
  }
  await tellWhenDone();
}

/** After a download the user started: the "ready" (or failed) dialog, once no other dialog is open. */
async function tellWhenDone(): Promise<void> {
  const u = updateState();
  if (!waiting || showing || (u.status !== 'ready' && u.status !== 'error')) return;
  waiting = false;
  await show(u);
}

/** Check for Updates…: checks now (unless a version is downloading or ready) and says how it went. */
export async function promptForUpdates(): Promise<void> {
  if (!updater || showing) return;
  showing = true;
  let u = updater.getState();
  try {
    if (u.status !== 'downloading' && u.status !== 'ready') u = await updater.check();
  } finally {
    showing = false;
  }
  await show(u);
}
