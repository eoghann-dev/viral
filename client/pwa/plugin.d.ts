import type { Plugin } from 'vite';

/** Writes dist/sw.js with the built files to precache (T-016). */
export function serviceWorker(): Plugin;
