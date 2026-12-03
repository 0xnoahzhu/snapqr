// The one updater of the app (updater.ts), wired to the settings and the pages.
import type { UpdateState } from '../shared/types';
import { broadcastState } from './state';
import { getSettings, onSettingsChange } from './store';
import { createUpdater, type Updater } from './updater';
import { createUpdaterBackend } from './updaterBackend';

let updater: Updater | null = null;

export function startUpdates(): void {
  updater = createUpdater({
    backend: createUpdaterBackend(),
    auto: () => getSettings().autoUpdate,
    emit: () => void broadcastState(),
  });
  onSettingsChange((s, prev) => {
    if (s.autoUpdate !== prev.autoUpdate) updater?.autoChanged();
  });
  updater.start();
}

export function updateState(): UpdateState {
  return updater?.getState() ?? { status: 'off' };
}

export function checkForUpdates(): Promise<UpdateState> {
  return updater?.check() ?? Promise.resolve(updateState());
}

/** Downloads the available version; does nothing unless there is one. */
export function downloadUpdate(): void {
  if (updater?.getState().status === 'available') updater.download();
}

/** Restarts into the downloaded version; does nothing unless one is ready. */
export function installUpdate(): void {
  if (updater?.getState().status === 'ready') updater.install();
}
