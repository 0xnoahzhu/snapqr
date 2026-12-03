import { execFile, spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { BrowserInfo } from './types';

const run = promisify(execFile);

function appDirs(): string[] {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local/share');
  const dataDirs = (process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':');
  return [
    dataHome,
    ...dataDirs,
    join(homedir(), '.local/share/flatpak/exports/share'),
    '/var/lib/flatpak/exports/share',
    '/var/lib/snapd/desktop',
  ].map((d) => join(d, 'applications'));
}

function parseDesktop(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  let inEntry = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('[')) inEntry = line.trim() === '[Desktop Entry]';
    else if (inEntry) {
      const i = line.indexOf('=');
      if (i > 0 && !(line.slice(0, i) in out)) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return out;
}

/** Splits an Exec line into argv, honouring double quotes. */
export function splitExec(exec: string): string[] {
  const args: string[] = [];
  let cur = '';
  let quoted = false;
  let has = false;
  for (let i = 0; i < exec.length; i++) {
    const ch = exec[i];
    if (ch === '"') {
      quoted = !quoted;
      has = true;
    } else if (ch === '\\' && quoted && i + 1 < exec.length) cur += exec[++i];
    else if (ch === ' ' && !quoted) {
      if (has || cur) args.push(cur);
      cur = '';
      has = false;
    } else cur += ch;
  }
  if (has || cur) args.push(cur);
  return args;
}

export async function detect(): Promise<BrowserInfo[]> {
  let def = '';
  try {
    def = (await run('xdg-settings', ['get', 'default-web-browser'], { timeout: 3000 })).stdout.trim();
  } catch {
    /* no xdg-settings */
  }
  const found = new Map<string, BrowserInfo>();
  for (const dir of appDirs()) {
    let files: string[] = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith('.desktop'));
    } catch {
      continue;
    }
    for (const f of files) {
      if (found.has(f)) continue; // earlier dirs take precedence, as in the XDG spec
      try {
        const e = parseDesktop(readFileSync(join(dir, f), 'utf8'));
        const mime = e.MimeType ?? '';
        if (e.Type !== 'Application' || e.NoDisplay === 'true' || e.Hidden === 'true' || !e.Exec) continue;
        if (!/x-scheme-handler\/https?(;|$)/.test(mime)) continue;
        found.set(f, { id: f, name: e.Name || f, path: join(dir, f), isDefault: f === def, exec: e.Exec });
      } catch {
        /* unreadable file */
      }
    }
  }
  return [...found.values()];
}

export async function launch(browser: BrowserInfo, url: string): Promise<void> {
  const argv = splitExec(browser.exec ?? '');
  let used = false;
  const args = argv
    .map((a) => {
      if (/^%[uUfF]$/.test(a)) {
        used = true;
        return url;
      }
      return a.replace(/%[uUfF]/g, () => ((used = true), url)).replace(/%[a-zA-Z]/g, '');
    })
    .filter(Boolean);
  if (!used) args.push(url);
  const [cmd, ...rest] = args;
  spawn(cmd, rest, { detached: true, stdio: 'ignore' }).unref();
}
