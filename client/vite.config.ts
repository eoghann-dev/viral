import { defineConfig } from 'vite';

export default defineConfig({
  // Read .env from the repository root so one file serves both apps.
  envDir: '..',
  server: { port: 5173 },
  build: {
    // Three.js is one lazily loaded chunk (~550 kB, ~140 kB gzipped) fetched when the
    // newsroom first opens; the menu and brief load without it.
    chunkSizeWarningLimit: 600,
  },
});
