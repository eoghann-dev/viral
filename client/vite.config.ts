import { defineConfig } from 'vite';

export default defineConfig({
  // Read .env from the repository root so one file serves both apps.
  envDir: '..',
  server: { port: 5173 },
});
