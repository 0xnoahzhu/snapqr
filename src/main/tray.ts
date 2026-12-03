import { app, Menu, nativeImage, Tray, type NativeImage } from 'electron';
import { updateMenuItem } from './menus';
import { setTrayBounds, togglePanel } from './panel';
import { openSettings } from './settingsWindow';
import { resourcePath } from './paths';
import { scanFile } from './scan';
import { t } from './state';

let tray: Tray | null = null;
let idle: NativeImage;
let done: NativeImage;
let doneTimer: NodeJS.Timeout | undefined;

function icon(name: string): NativeImage {
  const img = nativeImage.createFromPath(resourcePath(name));
  if (process.platform === 'darwin') img.setTemplateImage(true);
  return img;
}

/** The About panel comes to the front even though SnapQR, a menu bar app, usually isn't the active app. */
function showAbout(): void {
  if (process.platform === 'darwin') app.focus({ steal: true });
  app.showAboutPanel();
}

/** Right click: everything that isn't scanning (that is the panel's and the shortcuts'). */
function contextMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: t('about', { x: app.getVersion() }), click: () => showAbout() },
    { type: 'separator' },
    { label: t('settingsMenu'), click: () => openSettings() },
    ...[updateMenuItem()].filter((i) => i !== null),
    { type: 'separator' },
    { label: t('quit'), click: () => app.quit() },
  ]);
}

export function createTray(): void {
  const mac = process.platform === 'darwin';
  idle = icon(mac ? 'trayTemplate.png' : 'tray.png');
  done = mac ? icon('trayDoneTemplate.png') : idle;
  tray = new Tray(idle);
  tray.setToolTip('SnapQR');
  tray.setIgnoreDoubleClickEvents(true);
  // Left click shows or hides the panel in both display modes. Right click has About, Settings (the only way to
  // the Settings window), Check for Updates and Quit; scanning is in the panel and on the shortcuts.
  tray.on('click', (_e, bounds) => {
    setTrayBounds(bounds);
    togglePanel();
  });
  tray.on('right-click', () => tray?.popUpContextMenu(contextMenu()));
  // Dropping an image onto the menu bar icon scans it.
  tray.on('drop-files', (_e, files) => {
    if (files[0]) {
      setTrayBounds(tray!.getBounds());
      void scanFile(files[0]);
    }
  });
  setTrayBounds(tray.getBounds());
}

/** Shows a check mark in the menu bar for a moment after a result was copied. */
export function flashTrayDone(): void {
  if (!tray) return;
  tray.setImage(done);
  clearTimeout(doneTimer);
  doneTimer = setTimeout(() => tray?.setImage(idle), 1500);
}
