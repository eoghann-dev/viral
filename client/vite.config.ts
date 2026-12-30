import { defineConfig } from 'vite';
import { serviceWorker } from './pwa/plugin.js';

export default defineConfig({
  // Read .env from the repository root so one file serves both apps.
  envDir: '..',
  // Relative asset URLs, so the build works at any path (GitHub Pages serves it under
  // /viral/, with the editor under /viral/editor/; T-014).
  base: './',
  server: { port: 5173 },
  // Offline single-player (T-016): writes dist/sw.js listing every built file.
  plugins: [serviceWorker()],
  build: {
    // Three.js is one lazily loaded chunk (~550 kB, ~140 kB gzipped) fetched when the
    // newsroom first opens; the menu and brief load without it.
    chunkSizeWarningLimit: 600,
  },
});
