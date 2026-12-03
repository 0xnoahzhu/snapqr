import { app, globalShortcut, protocol } from 'electron';
import { listBrowsers } from './browsers';
import { terminateDecoder } from './decoder';
import { registerIpc } from './ipc';
import { installLockDown } from './lockdown';
import { CAPTURE_SCHEME, registerCaptureProtocol } from './overlay';
import { createPanel, sendToPanel, showPanel } from './panel';
import { registerShortcuts } from './shortcuts';
import { watchSettingsWindow } from './settingsWindow';
import { watchState } from './state';
import { getSettings, onHistoryChange, onSettingsChange, pruneHistory } from './store';
import { createTray } from './tray';
import { startUpdates } from './update';

protocol.registerSchemesAsPrivileged([{ scheme: CAPTURE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showPanel());
  installLockDown();

  void app.whenReady().then(() => {
    // A menu bar utility: no Dock icon unless the device window is open.
    if (process.platform === 'darwin') app.dock?.hide();
    app.setAboutPanelOptions({ applicationName: 'SnapQR', applicationVersion: app.getVersion(), copyright: '© Noah Zhu' });
    watchState();
    watchSettingsWindow();
    registerCaptureProtocol();
    registerIpc();
    createPanel();
    createTray();
    registerShortcuts();
    // Codes older than the "keep for" setting go away at start, every hour, and when the setting changes.
    onHistoryChange(() => sendToPanel('history:changed', null));
    pruneHistory();
    setInterval(() => pruneHistory(), 3_600_000);
    onSettingsChange((next, prev) => {
      if (next.keepDays !== prev.keepDays) pruneHistory();
    });
    // The desktop window is visible from the start; the menu bar panel waits for a click on the icon.
    if (getSettings().mode === 'desktop') showPanel();
    void listBrowsers(); // warm the cache so the open menu appears instantly
    startUpdates();
  });

  // In development, surface renderer errors in the terminal.
  if (!app.isPackaged) {
    app.on('web-contents-created', (_, wc) => {
      wc.on('console-message', (e) => {
        if (e.level === 'warning' || e.level === 'error') console.log(`[renderer ${e.level}] ${e.message} (${e.sourceId}:${e.lineNumber})`);
      });
      wc.on('preload-error', (_e, path, err) => console.log(`[preload error] ${path}: ${err}`));
    });
  }

  // Keep running in the menu bar when windows close.
  app.on('window-all-closed', () => undefined);
  app.on('activate', () => showPanel());
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    terminateDecoder();
  });
}
