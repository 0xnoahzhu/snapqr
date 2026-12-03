import { app, Menu, type Input, type WebContents } from 'electron';

/** DevTools are available only in unpackaged development runs. */
export const devToolsAllowed = (): boolean => !app.isPackaged;

const isZoomKey = (i: Input) => (i.meta || i.control) && ['=', '+', '-', '_', '0'].includes(i.key);
const isDevToolsKey = (i: Input) =>
  i.key === 'F12' || ((i.meta || i.control) && (i.alt || i.shift) && ['i', 'I', 'j', 'J', 'c', 'C'].includes(i.key));

/** Pages that keep pinch zoom: the page in the device window, which behaves like a phone's browser. */
const zoomable = new WeakSet<WebContents>();

/** Lets a page pinch-zoom; its own code then sets the zoom limits (see device.ts). */
export function allowPageZoom(wc: WebContents): void {
  zoomable.add(wc);
}

/**
 * Applied to every web contents the app creates (panel, overlays, device window and the page in it):
 * no zooming by keyboard, wheel or pinch, and no DevTools in the shipped app.
 */
function lockDown(wc: WebContents): void {
  // Pinch zoom; the limits must be set once a page has loaded, and again after each navigation.
  wc.on('did-finish-load', () => {
    if (!zoomable.has(wc)) void wc.setVisualZoomLevelLimits(1, 1).catch(() => undefined);
  });
  wc.on('zoom-changed', () => wc.setZoomLevel(0));
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (isZoomKey(input) || (!devToolsAllowed() && isDevToolsKey(input))) e.preventDefault();
  });
  if (!devToolsAllowed()) wc.on('devtools-opened', () => wc.closeDevTools());
}

export function installLockDown(): void {
  app.on('web-contents-created', (_e, wc) => lockDown(wc));
  // The default macOS menu has View › Zoom and Toggle DevTools; replace it with one that has neither.
  // An Edit menu is still needed so ⌘C / ⌘V / ⌘A work in text fields.
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, { role: 'quit' }] },
      { role: 'editMenu' },
      ...(devToolsAllowed() ? [{ label: 'Develop', submenu: [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }] }] : []),
    ]),
  );
}
