// VIRAL service worker (T-016): offline single-player after one online load.
// Built by client/pwa/plugin.js, which fills in VERSION and PRECACHE.
//
// Update strategy: the page itself (navigation) is network-first with a short
// timeout, so a new deploy is picked up on the next online load; every other
// file has a content hash in its name and is served cache-first. A new deploy
// installs a new worker that precaches the new build, takes over at once, and
// keeps the previous version's cache, so a page still open on the old build
// can load its lazily loaded chunks; older caches are deleted.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const PREFIX = 'viral-';
const CACHE = `${PREFIX}${VERSION}`;
const PREVIOUS = 'viral-previous';
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter(
        (name) => name.startsWith(PREFIX) && name !== CACHE && name !== PREVIOUS,
      );
      // Keep the newest old build as "previous" for pages still open on it.
      await caches.delete(PREVIOUS);
      const last = old.at(-1);
      if (last) {
        const from = await caches.open(last);
        const to = await caches.open(PREVIOUS);
        for (const request of await from.keys()) {
          const response = await from.match(request);
          if (response) await to.put(request, response);
        }
      }
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  // Only this app's files; the scenario editor (editor/) is online-only.
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (url.pathname.startsWith(`${scope.pathname}editor/`)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await withTimeout(fetch(request), NETWORK_TIMEOUT_MS);
    if (response.ok) await cache.put('./', response.clone());
    return response;
  } catch {
    return (await cache.match('./')) ?? (await caches.match('./')) ?? Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
