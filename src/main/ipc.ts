import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import type { InvokeChannel, InvokeMap, RegionChoice } from '../shared/ipc';
import { SHORTCUT_KINDS } from '../shared/shortcuts';
import { copyText } from './clipboard';
import { addContact } from './contacts';
import { deviceWindowFor } from './device';
import { pickImageFile, setLaunchAtLogin, showOpenMenu } from './menus';
import { openExternalUri, openPrimary } from './open';
import { hidePanel, panelWindow, resizePanel } from './panel';
import { closePermissionHelper, dragAppIcon, isPermissionHelper, openPermissionHelper, openScreenSettings, permissionState, resizePermissionHelper, restartApp } from './permission';
import { activeRegionSession, scanClipboard, scanFile, scanRegion, scanScreen } from './scan';
import { appState, isUi, t } from './state';
import { cleanSettings, clearHistory, historyCount, queryHistory, removeHistory, restoreHistory, updateSettings } from './store';
import { isSettingsWindow, openSettings, resizeSettings } from './settingsWindow';
import { pauseShortcuts, setShortcut } from './shortcuts';
import { downloadUpdate, installUpdate } from './update';

type Handler<C extends InvokeChannel> = (e: IpcMainInvokeEvent, ...args: InvokeMap[C][0]) => InvokeMap[C][1] | Promise<InvokeMap[C][1]>;

/** Registers a handler that answers only SnapQR's own pages, never a web page in the device window. */
function handle<C extends InvokeChannel>(channel: C, fn: Handler<C>): void {
  ipcMain.handle(channel, (e, ...args) => {
    if (!isUi(e.sender)) throw new Error('not allowed');
    return fn(e, ...(args as InvokeMap[C][0]));
  });
}

const fromPanel = (e: IpcMainInvokeEvent) => e.sender === panelWindow()?.webContents;
const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Asks before deleting every saved code. */
async function askToClear(e: IpcMainInvokeEvent): Promise<boolean> {
  const n = historyCount();
  if (!n) return false;
  const w = BrowserWindow.fromWebContents(e.sender);
  const opts = {
    type: 'warning' as const,
    message: t('clearAllAsk', { n }),
    detail: t('cantUndo'),
    buttons: [t('clearAllButton'), t('cancel')],
    defaultId: 1,
    cancelId: 1,
  };
  const res = await (w ? dialog.showMessageBox(w, opts) : dialog.showMessageBox(opts));
  if (res.response !== 0) return false;
  clearHistory();
  return true;
}

export function registerIpc(): void {
  handle('app:state', () => appState());
  handle('settings:set', (_e, patch) => {
    const clean = cleanSettings((patch ?? {}) as Record<string, unknown>);
    if (clean.launchAtLogin !== undefined) setLaunchAtLogin(clean.launchAtLogin);
    // Shortcuts change through shortcut:set, which checks that the keys are free.
    delete clean.shortcuts;
    updateSettings(clean);
  });

  // Panel
  handle('scan:region', (e) => void (fromPanel(e) && scanRegion()));
  handle('scan:screen', (e) => void (fromPanel(e) && scanScreen()));
  handle('scan:clipboard', (e) => void (fromPanel(e) && scanClipboard()));
  handle('scan:pick-file', (e) => void (fromPanel(e) && pickImageFile()));
  handle('scan:file', (e, path) => void (fromPanel(e) && str(path) && scanFile(path)));
  handle('panel:resize', (e, h) => void (fromPanel(e) && Number.isFinite(h) && resizePanel(h)));
  handle('panel:hide', (e) => void (fromPanel(e) && hidePanel()));
  handle('settings:open', (e) => void (fromPanel(e) && openSettings()));
  handle('open:menu', async (e, url, x, y) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (fromPanel(e) && w && str(url)) await showOpenMenu(w, url, x, y);
  });
  handle('open:primary', (e, url) => (fromPanel(e) && str(url) ? openPrimary(url) : undefined));
  handle('open:external', async (e, uri) => void (fromPanel(e) && str(uri) && (await openExternalUri(uri))));
  handle('open:search', async (e, text) => void (fromPanel(e) && str(text) && (await shell.openExternal(`https://www.bing.com/search?q=${encodeURIComponent(text)}`))));
  handle('copy', async (_e, text) => void (str(text) && (await copyText(text))));
  handle('history:query', (e, q) => {
    const query = (q ?? {}) as unknown as Record<string, unknown>;
    if (!fromPanel(e)) return { items: [], total: 0, all: 0, days: [] };
    return queryHistory({
      q: str(query.q) ? query.q.slice(0, 200) : '',
      from: typeof query.from === 'number' ? query.from : undefined,
      to: typeof query.to === 'number' ? query.to : undefined,
      offset: num(query.offset, 0),
      limit: num(query.limit, 50),
    });
  });
  handle('history:remove', (e, id) => (fromPanel(e) && str(id) ? removeHistory(id) : null));
  handle('history:restore', (e, item, index) => {
    const i = (item ?? {}) as unknown as Record<string, unknown>;
    if (!fromPanel(e) || !str(i.id) || !str(i.text) || !str(i.format) || !['region', 'screen', 'image', 'clipboard'].includes(i.source as string)) return;
    restoreHistory({ id: i.id, text: i.text, format: i.format, source: i.source as 'region', time: num(i.time, Date.now()) }, num(index, 0));
  });
  handle('history:clear', (e) => (isSettingsWindow(e.sender) ? askToClear(e) : false));
  handle('link:app', (_e, uri) => (str(uri) && /^[a-z][a-z0-9+.-]*:/i.test(uri) ? app.getApplicationNameForProtocol(uri) : ''));
  handle('contact:add', async (e, text) => void (fromPanel(e) && str(text) && (await addContact(text))));

  // Settings window
  handle('settings:resize', (e, h) => void (Number.isFinite(h) && resizeSettings(e.sender, h)));
  handle('shortcut:set', (_e, kind, accel) => (SHORTCUT_KINDS.includes(kind) && str(accel) ? setShortcut(kind, accel) : { ok: false }));
  handle('shortcut:pause', (e, on) => pauseShortcuts(e.sender, on === true));

  // Snap Area overlay
  handle('overlay:init', (e) => activeRegionSession()?.init(e.sender) ?? null);
  handle('overlay:choose', (e, choice: RegionChoice) => {
    const s = activeRegionSession();
    if (s?.owns(e.sender)) s.finish(choice);
  });

  // Device window
  handle('device:state', (e) => deviceWindowFor(e.sender)?.state() ?? null);
  handle('device:action', (e, action, arg) => deviceWindowFor(e.sender)?.action(action, arg));
  handle('device:passthrough', (e, on) => void deviceWindowFor(e.sender)?.setPassthrough(!!on));

  // Screen Recording permission: the panel opens the guide window; both can restart SnapQR.
  handle('permission:open', (e) => void (fromPanel(e) && openPermissionHelper()));
  handle('permission:state', () => permissionState());
  handle('permission:resize', (e, h) => void (Number.isFinite(h) && resizePermissionHelper(e.sender, h)));
  handle('permission:drag', (e) => dragAppIcon(e.sender));
  handle('permission:close', (e) => void (isPermissionHelper(e.sender) && closePermissionHelper()));
  handle('permission:restart', (e) => void ((fromPanel(e) || isPermissionHelper(e.sender)) && restartApp()));
  handle('open:screen-settings', (e) => void ((fromPanel(e) || isPermissionHelper(e.sender)) && openScreenSettings()));

  // Updates (the panel's banner)
  handle('update:download', (e) => void (fromPanel(e) && downloadUpdate()));
  handle('update:install', (e) => void (fromPanel(e) && installUpdate()));
}
