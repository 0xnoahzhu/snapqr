import { app, type BaseWindow } from 'electron';

/**
 * SnapQR lives in the menu bar. While one of its ordinary windows (the device window, Settings) is open it shows
 * a Dock icon, so the window can be found with ⌘Tab; the icon goes away when the last of them closes.
 */
const open = new Set<BaseWindow>();

function update(): void {
  if (process.platform !== 'darwin') return;
  if (open.size) void app.dock?.show();
  else app.dock?.hide();
}

export function showInDock(win: BaseWindow): void {
  open.add(win);
  win.once('closed', () => {
    open.delete(win);
    update();
  });
  update();
}
