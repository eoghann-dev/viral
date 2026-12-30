import { defineConfig } from 'vite';

export default defineConfig({
  // Read .env from the repository root so one file serves both apps.
  envDir: '..',
  // Relative asset URLs, so the build works at any path (GitHub Pages serves it under
  // /viral/, with the editor under /viral/editor/; T-014).
  base: './',
  server: { port: 5174 },
});
