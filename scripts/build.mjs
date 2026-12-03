// Builds the app: esbuild for the main process, preload and tests; Vite for the React pages.
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as vite } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const dev = process.argv.includes('--dev');

rmSync(out, { recursive: true, force: true });

const common = { bundle: true, sourcemap: dev ? 'inline' : false, minify: !dev, logLevel: 'info', absWorkingDir: root };
// koffi stays a real module: it finds its native binary next to itself, or in the app's Resources when packaged.
const node = { ...common, platform: 'node', format: 'cjs', target: 'node24', external: ['electron', 'koffi'] };

await Promise.all([
  build({ ...node, entryPoints: { index: 'src/main/index.ts', 'decode-worker': 'src/main/decode-worker.ts' }, outdir: join(out, 'main') }),
  build({ ...node, entryPoints: ['src/preload/index.ts'], outfile: join(out, 'preload/index.js') }),
  build({ ...node, sourcemap: false, minify: false, entryPoints: ['src/test/*.test.ts'], outdir: join(out, 'test') }),
  vite({ configFile: join(root, 'vite.config.ts'), mode: dev ? 'development' : 'production', logLevel: 'warn' }),
]);

// Static files: the zxing wasm binary and app resources.
const wasm = join(root, 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm');
cpSync(wasm, join(out, 'main/zxing_reader.wasm'));
cpSync(wasm, join(out, 'test/zxing_reader.wasm'));
cpSync(join(root, 'resources'), join(out, 'resources'), { recursive: true });
console.log(`built ${dev ? 'development' : 'production'} app into dist/`);
