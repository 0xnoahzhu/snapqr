// Getting macOS Screen Recording permission: SnapQR asks macOS once (which puts it in the Screen & System Audio
// Recording list), opens that list in System Settings, and shows a small guide window next to it. The guide shows
// how to switch SnapQR on, or how to drag it into the list when it is missing, and offers a restart once the
// permission is on, because macOS lets an app see the screen only after it restarts.
import { app, BrowserWindow, nativeImage, nativeTheme, screen, shell, systemPreferences, type Rectangle, type WebContents } from 'electron';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';
import type { PermissionState } from '../shared/types';
import { screenAccess } from './capture';
import { devToolsAllowed } from './lockdown';
import { pagePath, preloadPath, resourcePath } from './paths';
import { registerUi } from './state';

const WIDTH = 296;
const GAP = 12;
const OSASCRIPT = '/usr/bin/osascript';

/** Whether SnapQR could see the screen when it started; a permission granted later needs a restart. */
const grantedAtLaunch = (() => {
  try {
    return process.platform !== 'darwin' || systemPreferences.getMediaAccessStatus('screen') === 'granted';
  } catch {
    return false;
  }
})();

/** The permission is on now, but this run of SnapQR started without it. */
export function needsRestart(): boolean {
  return !grantedAtLaunch && screenAccess() === 'granted';
}

export function openScreenSettings(): void {
  void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
}

/**
 * Asks macOS for screen capture access with CGRequestScreenCaptureAccess. Electron has no API for it, and
 * desktopCapturer only checks without asking, so a child osascript makes the call; macOS counts a child's request
 * as SnapQR's own. The first time, macOS adds SnapQR to the list (switched off) and shows its own alert.
 */
function requestScreenAccess(): Promise<void> {
  const script = 'ObjC.import("CoreGraphics"); ObjC.bindFunction("CGRequestScreenCaptureAccess", ["bool", []]); String($.CGRequestScreenCaptureAccess())';
  return new Promise((resolve) => {
    execFile(OSASCRIPT, ['-l', 'JavaScript', '-e', script], { timeout: 5000 }, (err) => {
      if (err) console.error('[snapqr] screen access request failed:', err.message);
      resolve();
    });
  });
}

/** Restarts SnapQR so macOS applies the new permission. */
export function restartApp(): void {
  app.relaunch();
  app.exit(0);
}

/** The .app bundle SnapQR runs from (Electron.app in development), for dragging into the list. */
function appBundlePath(): string {
  return dirname(dirname(dirname(app.getPath('exe'))));
}

// --- Following the System Settings window ---------------------------------------------------------------------

/**
 * A long-running osascript that prints the bounds of the System Settings window twice a second. Window bounds
 * from CGWindowListCopyWindowInfo need no permission (only window titles do).
 */
const WATCH_SCRIPT = `
ObjC.import('AppKit');
ObjC.import('CoreGraphics');
function bounds() {
  const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier('com.apple.systempreferences');
  if (!apps.count) return null;
  const pid = apps.objectAtIndex(0).processIdentifier;
  const list = ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements, 0));
  let best = null;
  for (let i = 0; i < list.count; i++) {
    const w = list.objectAtIndex(i);
    if (ObjC.unwrap(w.objectForKey('kCGWindowOwnerPID')) !== pid || ObjC.unwrap(w.objectForKey('kCGWindowLayer')) !== 0) continue;
    const b = ObjC.deepUnwrap(w.objectForKey('kCGWindowBounds'));
    if (b.Width < 300 || b.Height < 200) continue;
    if (!best || b.Width * b.Height > best.Width * best.Height) best = b;
  }
  return best;
}
function run() {
  for (;;) {
    const b = bounds();
    console.log(b ? [b.X, b.Y, b.Width, b.Height].map(Math.round).join(',') : '-');
    delay(0.5);
  }
}`;

let watcher: ChildProcess | null = null;
let quitHooked = false;

function watchSettingsWindow(onBounds: (b: Rectangle | null) => void): void {
  stopWatching();
  if (!quitHooked) {
    quitHooked = true;
    app.on('will-quit', stopWatching);
  }
  const child = spawn(OSASCRIPT, ['-l', 'JavaScript', '-e', WATCH_SCRIPT], { stdio: ['ignore', 'ignore', 'pipe'] });
  watcher = child;
  let buffer = '';
  // osascript's console.log writes to stderr.
  child.stderr?.setEncoding('utf8').on('data', (chunk: string) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    const last = lines.filter(Boolean).pop();
    if (!last) return;
    const n = last.split(',').map(Number);
    onBounds(n.length === 4 && n.every(Number.isFinite) ? { x: n[0], y: n[1], width: n[2], height: n[3] } : null);
  });
  child.on('error', (err) => console.error('[snapqr] window watcher failed:', err.message));
  child.on('exit', () => {
    if (watcher === child) watcher = null;
  });
}

function stopWatching(): void {
  watcher?.kill();
  watcher = null;
}

// --- The guide window ---------------------------------------------------------------------------------------------

let win: BrowserWindow | null = null;
let height = 300;
let poll: NodeJS.Timeout | null = null;
let granted = false;
/** The last System Settings window bounds, to place the guide next to it. */
let anchor: Rectangle | null = null;
/** Once the user drags the guide somewhere, it stops following System Settings. */
let userMoved = false;
let placing = false;
let shown = false;

const background = () => (nativeTheme.shouldUseDarkColors ? '#1f1f27' : '#f5f5f9');

/** Next to the System Settings window: to its right, else to its left, else over its lower right corner. */
function place(): void {
  if (!win || userMoved) return;
  let x: number;
  let y: number;
  if (anchor) {
    const area = screen.getDisplayMatching(anchor).workArea;
    if (anchor.x + anchor.width + GAP + WIDTH <= area.x + area.width) x = anchor.x + anchor.width + GAP;
    else if (anchor.x - GAP - WIDTH >= area.x) x = anchor.x - GAP - WIDTH;
    else x = anchor.x + anchor.width - WIDTH - 16;
    y = Math.min(Math.max(anchor.y + 52, area.y), area.y + area.height - height);
  } else {
    const area = screen.getPrimaryDisplay().workArea;
    x = area.x + area.width - WIDTH - 24;
    y = area.y + Math.round((area.height - height) / 3);
  }
  placing = true;
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: WIDTH, height });
  placing = false;
}

function sendState(): void {
  if (win && !win.isDestroyed()) win.webContents.send('permission:state', permissionState());
}

export function permissionState(): PermissionState {
  return { granted };
}

function startPolling(): void {
  stopPolling();
  poll = setInterval(() => {
    const now = screenAccess() === 'granted';
    if (now === granted) return;
    granted = now;
    sendState();
    if (granted) win?.show();
  }, 1000);
}

function stopPolling(): void {
  if (poll) clearInterval(poll);
  poll = null;
}

function create(): BrowserWindow {
  const w = new BrowserWindow({
    width: WIDTH,
    height,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    roundedCorners: true,
    hasShadow: true,
    backgroundColor: background(),
    title: 'SnapQR',
    webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() },
  });
  registerUi(w.webContents);
  // Above System Settings even while that has the focus.
  w.setAlwaysOnTop(true, 'floating');
  if (process.platform === 'darwin') w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  w.on('moved', () => {
    if (!placing) userMoved = true;
  });
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      e.preventDefault();
      closePermissionHelper();
    }
  });
  const retint = () => w.setBackgroundColor(background());
  nativeTheme.on('updated', retint);
  w.on('closed', () => {
    nativeTheme.off('updated', retint);
    win = null;
    shown = false;
    stopPolling();
    stopWatching();
  });
  void w.loadFile(pagePath('permission'));
  return w;
}

/** Asks macOS for access, opens the Screen Recording list and shows the guide next to it. */
export async function openPermissionHelper(): Promise<void> {
  granted = screenAccess() === 'granted';
  if (!granted) await requestScreenAccess();
  openScreenSettings();
  if (win && !win.isDestroyed()) {
    userMoved = false;
    place();
    win.show();
    sendState();
  } else {
    userMoved = false;
    anchor = null;
    win = create();
  }
  startPolling();
  watchSettingsWindow((b) => {
    if (!b) return;
    if (anchor && b.x === anchor.x && b.y === anchor.y && b.width === anchor.width && b.height === anchor.height) return;
    anchor = b;
    place();
  });
}

export function closePermissionHelper(): void {
  win?.close();
}

export const isPermissionHelper = (wc: WebContents): boolean => !!win && !win.isDestroyed() && win.webContents === wc;

/** Called by the guide page whenever its content height changes; the first call shows it. */
export function resizePermissionHelper(sender: WebContents, h: number): void {
  if (!win || win.webContents !== sender) return;
  height = Math.max(120, Math.ceil(h));
  place();
  if (!shown) {
    shown = true;
    // Without taking the focus from System Settings.
    win.showInactive();
  }
}

/** Starts dragging SnapQR.app, so it can be dropped into the list when it is missing there. */
export function dragAppIcon(sender: WebContents): void {
  if (!isPermissionHelper(sender)) return;
  const icon = nativeImage.createFromPath(resourcePath('icon.png')).resize({ width: 48, height: 48 });
  sender.startDrag({ file: appBundlePath(), icon });
}
