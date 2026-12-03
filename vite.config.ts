// Builds the renderer pages (panel, Snap Area overlay, image viewer, device window, Settings, permission guide) with React.
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => ({
  root: dir('src/renderer'),
  base: './',
  plugins: [react()],
  build: {
    outDir: dir('dist/renderer'),
    emptyOutDir: true,
    target: 'chrome156',
    sourcemap: mode === 'development' ? 'inline' : false,
    minify: mode !== 'development',
    reportCompressedSize: false,
    rolldownOptions: {
      input: {
        panel: dir('src/renderer/panel/index.html'),
        overlay: dir('src/renderer/overlay/index.html'),
        device: dir('src/renderer/device/index.html'),
        settings: dir('src/renderer/settings/index.html'),
        permission: dir('src/renderer/permission/index.html'),
        viewer: dir('src/renderer/viewer/index.html'),
      },
    },
  },
}));
