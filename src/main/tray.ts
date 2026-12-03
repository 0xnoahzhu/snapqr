import { app, Menu, nativeImage, Tray, type NativeImage } from 'electron';
import { pickImageFile, showSettings, updateMenuItem } from './menus';
import { setTrayBounds, togglePanel } from './panel';
import { resourcePath } from './paths';
import { scanFile, scanRegion, scanScreen } from './scan';
import { SHORTCUTS } from './shortcuts';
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

function contextMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: t('snapArea'), accelerator: SHORTCUTS.region, registerAccelerator: false, click: () => void scanRegion() },
    { label: t('fullScreen'), accelerator: SHORTCUTS.screen, registerAccelerator: false, click: () => void scanScreen() },
    { label: t('openImage'), click: () => void pickImageFile() },
    { type: 'separator' },
    { label: t('settingsMenu'), click: () => showSettings() },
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
  // Left click shows or hides the panel in both display modes; right click has the scan shortcuts.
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
