// SnapQR's log file, ~/Library/Logs/SnapQR/SnapQR.log: errors in its pages and processes that stopped, so a problem
// seen once can be looked into afterwards. Only errors go there: never codes, links or settings.
import { app } from 'electron';
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Past this size the log becomes SnapQR.old.log and a new one starts. */
const MAX_BYTES = 1_000_000;

let file: string | null = null;

function logFile(): string {
  if (!file) {
    const dir = app.getPath('logs');
    mkdirSync(dir, { recursive: true });
    file = join(dir, 'SnapQR.log');
  }
  return file;
}

export function log(message: string): void {
  if (!app.isPackaged) console.log(`[log] ${message}`);
  try {
    const path = logFile();
    try {
      if (statSync(path).size > MAX_BYTES) renameSync(path, path.replace(/\.log$/, '.old.log'));
    } catch {
      // No log yet.
    }
    appendFileSync(path, `${new Date().toISOString()} ${app.getVersion()} ${message}\n`);
  } catch {
    // A log that can't be written is not worth failing for.
  }
}
