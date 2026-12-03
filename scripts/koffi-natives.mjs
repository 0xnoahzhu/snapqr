// Puts koffi's native module for both Mac architectures into natives/koffi/darwin_<arch>/koffi.node, where the
// packaged app ships it (Contents/Resources/koffi, see "extraResources" in package.json). npm installs only the
// build machine's own architecture, so the release workflow runs this before packaging. Each download is checked
// against the integrity hash in package-lock.json.
// Run: node scripts/koffi-natives.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));

for (const arch of ['arm64', 'x64']) {
  const entry = lock.packages[`node_modules/@koromix/koffi-darwin-${arch}`];
  if (!entry?.resolved || !entry.integrity?.startsWith('sha512-')) throw new Error(`package-lock.json has no koffi-darwin-${arch}`);
  const res = await fetch(entry.resolved);
  if (!res.ok) throw new Error(`${entry.resolved}: HTTP ${res.status}`);
  const tgz = Buffer.from(await res.arrayBuffer());
  const hash = `sha512-${createHash('sha512').update(tgz).digest('base64')}`;
  if (hash !== entry.integrity) throw new Error(`${entry.resolved}: integrity mismatch`);

  const tmp = mkdtempSync(join(tmpdir(), 'koffi-'));
  try {
    writeFileSync(join(tmp, 'pkg.tgz'), tgz);
    const file = `package/darwin_${arch}/koffi.node`;
    execFileSync('tar', ['-xzf', join(tmp, 'pkg.tgz'), '-C', tmp, file]);
    const dest = join(root, 'natives/koffi', `darwin_${arch}`);
    mkdirSync(dest, { recursive: true });
    renameSync(join(tmp, file), join(dest, 'koffi.node'));
    console.log(`koffi ${entry.version} darwin_${arch} → natives/koffi/darwin_${arch}/koffi.node`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
