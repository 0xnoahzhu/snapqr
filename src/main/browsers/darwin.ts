import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import type { BrowserInfo } from './types';

const run = promisify(execFile);

// Asks Launch Services for every app that can open https URLs (macOS 12+).
const JXA = `
ObjC.import('AppKit');
(() => {
  const ws = $.NSWorkspace.sharedWorkspace;
  const fm = $.NSFileManager.defaultManager;
  const url = $.NSURL.URLWithString('https://example.com');
  const list = ws.URLsForApplicationsToOpenURL(url);
  const def = ws.URLForApplicationToOpenURL(url);
  const apps = [];
  for (let i = 0; i < list.count; i++) {
    const p = list.objectAtIndex(i).path.js;
    const b = $.NSBundle.bundleWithPath(p);
    const id = b.isNil() ? p : ObjC.unwrap(b.bundleIdentifier);
    apps.push({ path: p, id: id || p, name: ObjC.unwrap(fm.displayNameAtPath(p)) });
  }
  return JSON.stringify({ apps, def: def.isNil() ? '' : def.path.js });
})();
`;

const KNOWN: [string, string][] = [
  ['com.apple.Safari', '/Applications/Safari.app'],
  ['com.google.Chrome', '/Applications/Google Chrome.app'],
  ['com.microsoft.edgemac', '/Applications/Microsoft Edge.app'],
  ['org.mozilla.firefox', '/Applications/Firefox.app'],
  ['com.brave.Browser', '/Applications/Brave Browser.app'],
  ['company.thebrowser.Browser', '/Applications/Arc.app'],
  ['com.operasoftware.Opera', '/Applications/Opera.app'],
  ['com.vivaldi.Vivaldi', '/Applications/Vivaldi.app'],
];

const IGNORE = new Set(['com.github.Electron', 'com.noahzhu.snapqr']);

export async function detect(): Promise<BrowserInfo[]> {
  try {
    const { stdout } = await run('osascript', ['-l', 'JavaScript', '-e', JXA], { timeout: 5000 });
    const { apps, def } = JSON.parse(stdout) as { apps: { path: string; id: string; name: string }[]; def: string };
    const seen = new Set<string>();
    return apps
      .filter((a) => !IGNORE.has(a.id) && !seen.has(a.id) && (seen.add(a.id), true))
      .map((a) => ({ id: a.id, name: a.name.replace(/\.app$/, ''), path: a.path, isDefault: a.path === def }));
  } catch {
    return KNOWN.filter(([, p]) => existsSync(p)).map(([id, p]) => ({
      id,
      name: p.split('/').pop()!.replace(/\.app$/, ''),
      path: p,
      isDefault: false,
    }));
  }
}

export async function launch(browser: BrowserInfo, url: string): Promise<void> {
  await run('open', ['-a', browser.path, url]);
}
