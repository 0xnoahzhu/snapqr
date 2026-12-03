import { app, BaseWindow, screen, shell, WebContentsView, type Input, type WebContents } from 'electron';
import { getDevice, isDevice, type Device } from '../shared/devices';
import { deviceView } from '../shared/shell';
import type { DeviceLayout, DeviceState, Message } from '../shared/types';
import { copyImage, copyText } from './clipboard';
import { showInDock } from './dock';
import { allowPageZoom, devToolsAllowed } from './lockdown';
import { openExternalUri } from './open';
import { pagePath, preloadPath } from './paths';
import { registerUi } from './state';
import { getSettings, updateSettings } from './store';

// Window layout (DIP). The window is transparent: only the shell, toolbar and popovers are visible.
const PAD = 26; // room for the shell's shadow
const TB_W = 40; // toolbar width
const TB_H = 336; // toolbar height
const GAP = 12;
const PICKER_W = 290;
const HINT_W = 170;

/** An isolated world, so the page's own scripts can't see or change the sampling. */
const SAMPLE_WORLD = 1001;
/** Returns the colour the browser would show around the page: theme-color, else the page background. */
const SAMPLE_SCRIPT = `(() => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return ctx.getImageData(0, 0, 1, 1).data; };
  const opaque = (c) => c && !/^(transparent|rgba\\(.*,\\s*0\\))$/.test(c.trim());
  const meta = [...document.querySelectorAll('meta[name="theme-color"]')].find((m) => !m.media || matchMedia(m.media).matches);
  const root = getComputedStyle(document.documentElement).backgroundColor;
  const body = document.body ? getComputedStyle(document.body).backgroundColor : '';
  const darkCanvas = matchMedia('(prefers-color-scheme: dark)').matches && /dark/.test(getComputedStyle(document.documentElement).colorScheme);
  const color = [meta && meta.content, root, body].find(opaque) || (darkCanvas ? '#121212' : '#ffffff');
  const [r, g, b] = rgb(color);
  return { bg: 'rgb(' + r + ', ' + g + ', ' + b + ')', dark: 0.2126 * r + 0.7152 * g + 0.0722 * b < 140 };
})()`;

/** Electron's own user agent minus the "Electron/x" and app tokens, so sites see plain Chrome. */
function desktopUserAgent(): string {
  return app.userAgentFallback.replace(/\s(?:Electron|snapqr|SnapQR)\/\S+/g, '');
}

/**
 * Runs in the page: the width, in CSS pixels, that should fit the screen, or 0 to leave the zoom alone (the page sets
 * its own initial-scale). An image opened on its own fits its image; any other page fits everything it lays out.
 */
const FIT_WIDTH_JS = `(() => {
  const meta = document.querySelector('meta[name="viewport" i]');
  if (meta && /initial-scale\\s*=/i.test(meta.content)) return 0;
  const img = document.contentType.startsWith('image/') ? document.images[0] : null;
  if (img) return img.naturalWidth;
  return Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0);
})()`;

function userAgentFor(d: Device): string {
  return d.userAgent ? d.userAgent.replace('%s', process.versions.chrome) : desktopUserAgent();
}

/** A frameless window that shows a page inside a realistic device shell. */
class DeviceWindow {
  readonly win: BaseWindow;
  private readonly ui: WebContentsView;
  private readonly page: WebContentsView;
  private deviceId: string;
  private landscape = false;
  private spanned = false;
  private pickerOpen = false;
  /** Starts white, like a page before it has painted. */
  private screenColor = { bg: '#ffffff', dark: false };
  /** A still of the page, shown while the picker is open. */
  private snapshot = '';
  private layoutCache!: DeviceLayout;
  private passthrough = false;
  private passTimer: NodeJS.Timeout | undefined;
  private placing = false;

  constructor(url: string, deviceId: string, picker: boolean) {
    this.deviceId = deviceId;
    this.pickerOpen = picker;
    this.landscape = !!getDevice(deviceId).shell.landDefault;
    this.win = new BaseWindow({
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      maximizable: false,
      minimizable: true,
      fullscreenable: false,
      backgroundColor: '#00000000',
      title: 'SnapQR',
    });
    this.ui = new WebContentsView({ webPreferences: { preload: preloadPath, sandbox: true, contextIsolation: true, devTools: devToolsAllowed() } });
    this.ui.setBackgroundColor('#00000000');
    this.page = new WebContentsView({ webPreferences: { partition: 'persist:device', sandbox: true, contextIsolation: true, devTools: devToolsAllowed() } });
    this.win.contentView.addChildView(this.ui);
    this.win.contentView.addChildView(this.page);
    registerUi(this.ui.webContents);

    const pageWc = this.page.webContents;
    allowPageZoom(pageWc);
    // Links that open new windows stay in the device, like they would on a phone.
    pageWc.setWindowOpenHandler(({ url: target }) => {
      if (/^https?:/i.test(target)) void pageWc.loadURL(target);
      return { action: 'deny' };
    });
    // App links (weixin://, mailto:...) go to the system; the page itself only shows web pages.
    pageWc.on('will-navigate', (e, target) => {
      if (/^https?:/i.test(target)) return;
      e.preventDefault();
      void openExternalUri(target);
    });
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated'] as const) pageWc.on(ev as 'did-navigate', () => this.sendState());
    for (const ev of ['dom-ready', 'did-finish-load', 'did-navigate-in-page'] as const) pageWc.on(ev as 'dom-ready', () => void this.sampleScreen());
    pageWc.on('did-finish-load', () => void this.fitToScreen());
    for (const wc of [pageWc, this.ui.webContents]) wc.on('before-input-event', (e, input) => this.shortcut(e, input));

    this.win.on('moved', () => {
      if (this.placing) return;
      const [x, y] = this.win.getPosition();
      const first = !getSettings().deviceHintSeen;
      updateSettings({ devicePos: { x, y }, deviceHintSeen: true });
      if (first) this.relayout();
    });
    this.win.on('closed', () => {
      clearInterval(this.passTimer);
      this.ui.webContents.close();
      pageWc.close();
    });

    void this.ui.webContents.loadFile(pagePath('device'));
    this.ui.webContents.once('did-finish-load', () => this.sendState());
    void this.start(url);
  }

  get uiContents(): WebContents {
    return this.ui.webContents;
  }

  private shortcut(e: Electron.Event, input: Input): void {
    if (input.type !== 'keyDown' || !input.meta) return;
    const k = input.key.toLowerCase();
    if (k === 'w') this.win.close();
    else if (k === 'r') this.page.webContents.reload();
    else if (k === '[' && this.page.webContents.navigationHistory.canGoBack()) this.page.webContents.navigationHistory.goBack();
    else if (k === ']' && this.page.webContents.navigationHistory.canGoForward()) this.page.webContents.navigationHistory.goForward();
    else return;
    e.preventDefault();
  }

  private computeLayout(): DeviceLayout {
    const dev = getDevice(this.deviceId);
    const hint = !getSettings().deviceHintSeen;
    const area = screen.getDisplayNearestPoint(this.win.isVisible() ? this.win.getBounds() : screen.getCursorScreenPoint()).workArea;
    const maxW = area.width - 2 * PAD - TB_W - (hint ? HINT_W : 0) - 40;
    const maxH = area.height - 2 * PAD - 20;
    const view = deviceView(dev, this.landscape, this.spanned, maxW, maxH);
    const f = view.frame;
    // Popovers open leftwards from the toolbar, so a narrow device gets extra room on its left.
    const dx = Math.round(PAD + Math.max(0, PICKER_W + GAP / 2 - (f.x + f.w)));
    // The toolbar sits on the frame's right edge, lined up with its top. Rotating or unfolding changes the frame,
    // and it follows.
    const dy = Math.round(PAD - f.y);
    const toolbar = { x: Math.round(dx + f.x + f.w), y: Math.round(dy + f.y) };
    const width = Math.ceil(Math.max(dx + view.w, toolbar.x + TB_W + (hint ? 8 + HINT_W : 0)) + PAD);
    const height = Math.ceil(Math.max(dy + view.h, toolbar.y + TB_H) + PAD);
    const pickerY = toolbar.y;
    return {
      view,
      device: { x: dx, y: dy },
      toolbar,
      picker: { x: toolbar.x - GAP / 2 - PICKER_W, y: pickerY, maxH: Math.min(520, height - pickerY - PAD) },
      hint: { x: toolbar.x + TB_W + 8, y: toolbar.y },
      width,
      height,
    };
  }


  /** Sizes the window and the page view; keeps the window's top-left corner and keeps it on screen. */
  private relayout(): void {
    const L = (this.layoutCache = this.computeLayout());
    const saved = getSettings().devicePos;
    const cur = this.win.isVisible() ? this.win.getBounds() : null;
    const area = screen.getDisplayNearestPoint(cur ?? saved ?? screen.getCursorScreenPoint()).workArea;
    let x = cur?.x ?? saved?.x ?? Math.round(area.x + (area.width - L.width) / 2);
    let y = cur?.y ?? saved?.y ?? Math.round(area.y + (area.height - L.height) / 2);
    x = Math.min(Math.max(x, area.x - PAD), area.x + area.width - L.width + PAD);
    y = Math.min(Math.max(y, area.y - PAD), area.y + area.height - L.height + PAD);
    this.placing = true;
    this.win.setBounds({ x, y, width: L.width, height: L.height });
    this.placing = false;
    this.ui.setBounds({ x: 0, y: 0, width: L.width, height: L.height });
    const v = L.view;
    this.page.setBounds({
      x: Math.round(L.device.x + v.screen.x + v.page.x),
      y: Math.round(L.device.y + v.screen.y + v.page.y),
      width: Math.round(v.page.w),
      height: Math.round(v.page.h),
    });
    this.page.setBorderRadius(Math.round(v.page.r));
    this.sendState();
  }

  private async emulate(): Promise<void> {
    const dev = getDevice(this.deviceId);
    const v = this.layoutCache.view;
    const wc = this.page.webContents;
    const dbg = wc.debugger;
    if (!dbg.isAttached()) dbg.attach('1.3');
    const ua = userAgentFor(dev);
    wc.setUserAgent(ua);
    const [vw, vh] = v.viewport.split(' × ').map(Number);
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride', {
      width: v.page.cssW,
      height: v.page.cssH,
      deviceScaleFactor: dev.dpr,
      mobile: dev.mobile,
      scale: v.scale,
      screenWidth: vw,
      screenHeight: vh,
      screenOrientation: v.landscape ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 },
    });
    const major = process.versions.chrome.split('.')[0];
    const meta = dev.uaMeta && {
      ...dev.uaMeta,
      brands: /Chrome\//.test(ua) ? [{ brand: 'Chromium', version: major }, { brand: 'Google Chrome', version: major }, { brand: 'Not_A Brand', version: '24' }] : [],
      fullVersion: process.versions.chrome,
    };
    await dbg.sendCommand('Emulation.setUserAgentOverride', { userAgent: ua, ...(meta ? { userAgentMetadata: meta } : {}) });
    await dbg.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: dev.touch, maxTouchPoints: dev.touch ? 5 : 0 });
    await dbg.sendCommand('Emulation.setEmitTouchEventsForMouse', { enabled: dev.touch, configuration: dev.mobile ? 'mobile' : 'desktop' });
  }

  /**
   * Phones let you pinch-zoom a page and open a page wider than the screen zoomed out to fit, which matters most for an
   * image opened on its own. The app locks every page's zoom at 1 (lockdown.ts), so on a phone or tablet this page gets
   * its zoom back after each load, and a page that doesn't set its own initial-scale is zoomed out to its full width.
   */
  private async fitToScreen(): Promise<void> {
    const dev = getDevice(this.deviceId);
    const wc = this.page.webContents;
    if (!dev.mobile || wc.isDestroyed()) return;
    const url = wc.getURL();
    try {
      await wc.setVisualZoomLevelLimits(0.1, 5);
      const width: number = await wc.executeJavaScript(FIT_WIDTH_JS, true);
      const scale = width > 0 ? Math.max(0.1, this.layoutCache.view.page.cssW / width) : 1;
      if (scale >= 0.99 || !wc.debugger.isAttached()) return;
      const apply = async () => {
        await wc.setVisualZoomLevelLimits(0.1, 5);
        await wc.debugger.sendCommand('Emulation.setPageScaleFactor', { pageScaleFactor: scale });
      };
      await apply();
      // After a reload (or going back), Chromium restores the page's earlier view a moment after the load finishes,
      // and that can put the zoom back at 1. Look again for a short while and fit it again if so.
      for (const wait of [200, 500, 1200]) {
        await new Promise((r) => setTimeout(r, wait));
        if (wc.isDestroyed() || wc.getURL() !== url) return;
        const now: number = await wc.executeJavaScript('visualViewport.scale');
        if (Math.abs(now - 1) < 0.01) await apply();
      }
    } catch {
      // The page went away or navigated meanwhile; the next load fits it again.
    }
  }

  private async start(url: string): Promise<void> {
    this.relayout();
    this.raiseUi(this.pickerOpen);
    this.win.show();
    // A web contents that has never navigated has no renderer yet, and DevTools commands sent to it never answer.
    await this.page.webContents.loadURL('about:blank').catch(() => undefined);
    try {
      await this.emulate();
    } catch (err) {
      console.error('[snapqr] device emulation failed:', err);
    }
    await this.page.webContents.loadURL(url).catch(() => undefined);
  }

  private async reconfigure(): Promise<void> {
    this.relayout();
    await this.emulate().catch((err) => console.error('[snapqr] device emulation failed:', err));
    this.page.webContents.reload();
  }

  /** The UI view goes above the page while a popover is open, so the popover can cover the screen. */
  private raiseUi(on: boolean): void {
    this.win.contentView.addChildView(on ? this.ui : this.page);
  }

  load(url: string, deviceId: string, picker: boolean): void {
    void this.setPicker(picker);
    if (deviceId !== this.deviceId) {
      this.deviceId = deviceId;
      this.landscape = !!getDevice(deviceId).shell.landDefault;
      this.spanned = false;
      void this.reconfigure().then(() => this.page.webContents.loadURL(url).catch(() => undefined));
    } else void this.page.webContents.loadURL(url).catch(() => undefined);
    this.win.show();
    this.win.focus();
  }

  /**
   * The picker can cover the screen, so the UI view goes above the page while it is open. The UI view draws the
   * shell under the screen, which would hide the page, so it shows a still of the page in its place meanwhile.
   */
  private async setPicker(open: boolean): Promise<void> {
    if (open === this.pickerOpen) return;
    this.pickerOpen = open;
    this.snapshot = '';
    const wc = this.page.webContents;
    if (open && wc.getURL() !== 'about:blank' && !wc.isLoading()) {
      this.snapshot = (await wc.capturePage().catch(() => null))?.toDataURL() ?? '';
      if (!this.pickerOpen) return; // closed again meanwhile
    }
    this.raiseUi(open);
    this.sendState();
  }

  /** Reads the page's colour (theme-color, else its background) so the screen around the page matches it. */
  private async sampleScreen(): Promise<void> {
    const wc = this.page.webContents;
    if (wc.isDestroyed() || wc.getURL() === 'about:blank') return;
    const found = (await wc.executeJavaScriptInIsolatedWorld(SAMPLE_WORLD, [{ code: SAMPLE_SCRIPT }]).catch(() => null)) as { bg: string; dark: boolean } | null;
    if (!found || typeof found.bg !== 'string' || (found.bg === this.screenColor.bg && found.dark === this.screenColor.dark)) return;
    this.screenColor = { bg: found.bg, dark: !!found.dark };
    this.sendState();
  }

  state(): DeviceState | null {
    if (this.win.isDestroyed() || !this.layoutCache) return null;
    const wc = this.page.webContents;
    return {
      deviceId: this.deviceId,
      landscape: this.layoutCache.view.landscape,
      spanned: this.layoutCache.view.spanned,
      url: wc.getURL(),
      title: wc.getTitle(),
      pickerOpen: this.pickerOpen,
      showHint: !getSettings().deviceHintSeen,
      layout: this.layoutCache,
      screen: this.screenColor,
      snapshot: this.pickerOpen ? this.snapshot : '',
    };
  }

  sendState(): void {
    const state = this.state();
    if (!state) return;
    this.win.setTitle(`${getDevice(this.deviceId).name} — ${state.title || state.url}`);
    this.ui.webContents.send('device:state', state);
  }

  /**
   * Clicks on the transparent parts of the window go to whatever is below it. The page under the cursor
   * gets them back even if the UI view missed the mouse entering it.
   */
  setPassthrough(on: boolean): void {
    if (on === this.passthrough || this.pickerOpen) return;
    this.passthrough = on;
    this.win.setIgnoreMouseEvents(on, { forward: true });
    clearInterval(this.passTimer);
    if (!on) return;
    this.passTimer = setInterval(() => {
      const p = screen.getCursorScreenPoint();
      const wb = this.win.getBounds();
      const pb = this.page.getBounds();
      const inside = p.x >= wb.x + pb.x && p.x < wb.x + pb.x + pb.width && p.y >= wb.y + pb.y && p.y < wb.y + pb.y + pb.height;
      if (inside) this.setPassthrough(false);
    }, 80);
  }

  async action(action: string, arg?: unknown): Promise<Message | void> {
    const wc = this.page.webContents;
    switch (action) {
      case 'picker':
        return this.setPicker(typeof arg === 'boolean' ? arg : !this.pickerOpen);
      case 'device':
        if (!isDevice(arg)) return;
        updateSettings({ lastOpenTarget: { type: 'device', id: arg } });
        this.deviceId = arg;
        this.landscape = !!getDevice(arg).shell.landDefault;
        this.spanned = false;
        this.pickerOpen = false;
        this.snapshot = '';
        this.raiseUi(false);
        return this.reconfigure();
      case 'rotate':
        if (!this.layoutCache.view.canRotate) return;
        this.landscape = !this.landscape;
        return this.reconfigure();
      case 'fold':
        if (!this.layoutCache.view.canFold) return;
        this.spanned = !this.spanned;
        return this.reconfigure();
      case 'reload':
        wc.reload();
        return { key: 'reloaded' };
      case 'open-external':
        if (/^https?:/i.test(wc.getURL())) await shell.openExternal(wc.getURL());
        return;
      case 'copy-url':
        await copyText(wc.getURL());
        return { key: 'linkCopied' };
      case 'screenshot':
        await copyImage(await wc.capturePage());
        return { key: 'shotCopied' };
      case 'close':
        this.win.close();
        return;
    }
  }
}

let current: DeviceWindow | null = null;

function open(url: string, deviceId: string, picker: boolean): void {
  const id = isDevice(deviceId) ? deviceId : getDevice(deviceId).id;
  if (current && !current.win.isDestroyed()) {
    current.load(url, id, picker);
  } else {
    const w = new DeviceWindow(url, id, picker);
    current = w;
    w.win.on('closed', () => {
      if (current === w) current = null;
    });
    showInDock(w.win);
  }
  app.focus({ steal: true });
}

export function openInDevice(url: string, deviceId: string): void {
  open(url, deviceId, false);
}

/** "All devices…": opens the device window with the device list showing. */
export function openDevicePicker(url: string, deviceId: string): void {
  open(url, deviceId, true);
}

export function deviceWindowFor(sender: WebContents): DeviceWindow | undefined {
  return current && !current.win.isDestroyed() && current.uiContents === sender ? current : undefined;
}
