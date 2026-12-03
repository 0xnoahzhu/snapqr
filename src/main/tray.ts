import { app, Menu, nativeImage, Tray, type NativeImage } from 'electron';
import { pickImageFile, updateMenuItem } from './menus';
import { setTrayBounds, togglePanel } from './panel';
import { openSettings } from './settingsWindow';
import { resourcePath } from './paths';
import { scanClipboard, scanFile, scanRegion, scanScreen } from './scan';
import { t } from './state';
import { getSettings } from './store';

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

/** Right click: every action. The shortcuts show next to Snap Area and Full Screen (they are global, not menu keys). */
function contextMenu(): Menu {
  const keys = getSettings().shortcuts;
  const shortcut = (accel: string) => (accel ? { accelerator: accel, registerAccelerator: false } : {});
  return Menu.buildFromTemplate([
    { label: t('snapArea'), ...shortcut(keys.region), click: () => void scanRegion() },
    { label: t('fullScreen'), ...shortcut(keys.screen), click: () => void scanScreen() },
    { label: t('scanCopiedImage'), click: () => void scanClipboard() },
    { label: t('openImage'), click: () => void pickImageFile() },
    { type: 'separator' },
    { label: t('aboutMenu'), click: () => showAbout() },
    { label: t('settingsMenu'), accelerator: 'CommandOrControl+,', registerAccelerator: false, click: () => openSettings() },
    ...[updateMenuItem()].filter((i) => i !== null),
    { type: 'separator' },
    { label: t('quit'), accelerator: 'CommandOrControl+Q', registerAccelerator: false, click: () => app.quit() },
  ]);
}

export function createTray(): void {
  const mac = process.platform === 'darwin';
  idle = icon(mac ? 'trayTemplate.png' : 'tray.png');
  done = mac ? icon('trayDoneTemplate.png') : idle;
  tray = new Tray(idle);
  tray.setToolTip('SnapQR');
  tray.setIgnoreDoubleClickEvents(true);
  // Left click shows or hides the panel (the scanned codes) in both display modes. Right click (or Control-click)
  // has every action: scanning, About, Settings (the only way to the Settings window), Check for Updates and Quit.
  tray.on('click', (e, bounds) => {
    if (e.ctrlKey) return tray?.popUpContextMenu(contextMenu());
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
