// When one of SnapQR's pages stops (its process ended, or an error took its whole content away) the page loads
// again, so a window never stays empty with only its traffic lights. Each time goes in the log (main/log.ts).
import { app, webContents, type WebContents } from 'electron';
import { log } from './log';

/** At most this many reloads of one page a minute, so a page that fails as it loads doesn't reload forever. */
const MAX_RELOADS = 3;
const PER = 60_000;

const reloads = new WeakMap<WebContents, number[]>();

/** The page's name (panel, viewer, settings…), from its address. */
function pageName(wc: WebContents): string {
  return /renderer\/(\w+)\/index\.html/.exec(wc.getURL())?.[1] ?? 'page';
}

/** Loads the page again, unless it has just been reloaded too often. */
export function recoverPage(wc: WebContents, why: string): void {
  if (wc.isDestroyed()) return;
  const now = Date.now();
  const recent = (reloads.get(wc) ?? []).filter((t) => now - t < PER);
  if (recent.length >= MAX_RELOADS) {
    log(`${pageName(wc)}: not reloading again after ${why}`);
    return;
  }
  reloads.set(wc, [...recent, now]);
  log(`${pageName(wc)}: reloading after ${why}`);
  wc.reload();
}

/** Something a page reported: an error, or one that took its content away ('render'), which reloads it. */
export function pageError(wc: WebContents, kind: 'render' | 'error' | 'rejection', message: string): void {
  log(`${pageName(wc)}: ${kind} ${message}`);
  if (kind === 'render') recoverPage(wc, 'a render error');
}

/** Watches one of SnapQR's own pages. */
export function watchPage(wc: WebContents): void {
  wc.on('render-process-gone', (_e, d) => {
    log(`${pageName(wc)}: process gone (${d.reason}, exit code ${d.exitCode})`);
    if (d.reason !== 'clean-exit') recoverPage(wc, `its process ended (${d.reason})`);
  });
  wc.on('unresponsive', () => log(`${pageName(wc)}: not responding`));
  wc.on('responsive', () => log(`${pageName(wc)}: responding again`));
  wc.on('did-fail-load', (_e, code, description, url, isMainFrame) => {
    if (isMainFrame) log(`${pageName(wc)}: failed to load ${url} (${code} ${description})`);
  });
}

/** Logs errors in the main process and helper processes that stop; after the GPU process stops, windows are redrawn. */
export function watchProcesses(): void {
  // Only watched: an error in the main process still behaves as it would without the log.
  process.on('uncaughtExceptionMonitor', (err) => log(`main: ${err.stack ?? String(err)}`));
  app.on('child-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit') return;
    log(`${d.name ?? d.type} process gone (${d.reason}, exit code ${d.exitCode})`);
    if (d.type === 'GPU') for (const wc of webContents.getAllWebContents()) if (!wc.isDestroyed()) wc.invalidate();
  });
}
