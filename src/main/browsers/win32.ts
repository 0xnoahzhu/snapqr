import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { BrowserInfo } from './types';

const run = promisify(execFile);

const ROOTS = [
  'HKCU\\SOFTWARE\\Clients\\StartMenuInternet',
  'HKLM\\SOFTWARE\\Clients\\StartMenuInternet',
  'HKLM\\SOFTWARE\\WOW6432Node\\Clients\\StartMenuInternet',
];

interface RegKey {
  path: string;
  /** The first REG_SZ value of the key; StartMenuInternet keys only hold their (Default). */
  value?: string;
}

/** Parses `reg query /s` output. The "(Default)" name is localised, so it is not matched by name. */
function parseReg(stdout: string): RegKey[] {
  const keys: RegKey[] = [];
  let cur: RegKey | null = null;
  for (const line of stdout.split(/\r?\n/)) {
    if (/^HKEY_/i.test(line)) {
      cur = { path: line.trim() };
      keys.push(cur);
    } else if (cur && cur.value === undefined) {
      const m = /^\s+.*?\s{4}REG_(?:EXPAND_)?SZ\s{4}(.*)$/.exec(line);
      if (m) cur.value = m[1].trim();
    }
  }
  return keys;
}

function expandEnv(s: string): string {
  return s.replace(/%([^%]+)%/g, (_, name: string) => process.env[name] ?? `%${name}%`);
}

/** Pulls the exe path out of a command line such as `"C:\x\chrome.exe" --single-argument %1`. */
function exeFromCommand(cmd: string): string {
  const m = /^\s*"([^"]+)"/.exec(cmd) ?? /^\s*(\S+\.exe)/i.exec(cmd);
  return expandEnv(m ? m[1] : cmd.trim());
}

async function query(args: string[]): Promise<string> {
  try {
    const { stdout } = await run('reg', ['query', ...args], { windowsHide: true, timeout: 5000 });
    return stdout;
  } catch {
    return '';
  }
}

async function defaultExe(): Promise<string> {
  const out = await query(['HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice', '/v', 'ProgId']);
  const progId = /ProgId\s+REG_SZ\s+(\S+)/.exec(out)?.[1];
  if (!progId) return '';
  const cmd = parseReg(await query([`HKCR\\${progId}\\shell\\open\\command`, '/ve']))[0]?.value;
  return cmd ? exeFromCommand(cmd).toLowerCase() : '';
}

export async function detect(): Promise<BrowserInfo[]> {
  const [def, ...outs] = await Promise.all([defaultExe(), ...ROOTS.map((r) => query([r, '/s']))]);
  const byExe = new Map<string, BrowserInfo>();
  ROOTS.forEach((root, i) => {
    const keys = parseReg(outs[i]);
    // reg prints full hive names; expand the short form to strip the prefix.
    const prefix = root.replace(/^HKCU/, 'HKEY_CURRENT_USER').replace(/^HKLM/, 'HKEY_LOCAL_MACHINE').toLowerCase();
    for (const k of keys) {
      if (!k.path.toLowerCase().startsWith(`${prefix}\\`)) continue;
      const rest = k.path.slice(prefix.length + 1);
      if (!rest || rest.includes('\\')) continue; // only direct children: one per browser
      const cmd = keys.find((c) => c.path.toLowerCase() === `${k.path}\\shell\\open\\command`.toLowerCase())?.value;
      if (!cmd) continue;
      const exe = exeFromCommand(cmd);
      if (byExe.has(exe.toLowerCase())) continue;
      byExe.set(exe.toLowerCase(), { id: rest, name: k.value || rest, path: exe, isDefault: exe.toLowerCase() === def });
    }
  });
  return [...byExe.values()];
}

export async function launch(browser: BrowserInfo, url: string): Promise<void> {
  spawn(browser.path, [url], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
}
