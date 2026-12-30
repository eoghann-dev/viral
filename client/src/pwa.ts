/**
 * Registers the service worker (T-016) in production builds, so single-player
 * keeps working offline after one online load (NFR 6). The dev server has no
 * service worker, so changes always show up there.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.warn('Offline play is unavailable:', error);
    });
  });
}
