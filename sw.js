const CACHE_NAME = 'mono-tv-shell-v15';
const SCOPE_URL = new URL('./', self.registration.scope);
const SCOPE_PATH = SCOPE_URL.pathname;
const INDEX_URL = new URL('index.html', SCOPE_URL);
const APP_SHELL = ['./', './index.html', './mono-ai.html', './manifest.webmanifest', './favicon.svg', './data/manifest.json', './data/knowledge.json', './assets/mono-ai-search.mjs'];

const shellPaths = new Set([
  SCOPE_PATH,
  INDEX_URL.pathname,
  new URL('mono-ai.html', SCOPE_URL).pathname
]);

function scopedCacheKey(url) {
  return new Request(url.origin + url.pathname);
}

function isJsonResponse(response) {
  return response.ok && response.type === 'basic' &&
    (response.headers.get('content-type') || '').toLowerCase().includes('application/json');
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache each shell resource independently: one missing optional asset must not
    // prevent the entire offline shell from installing.
    await Promise.allSettled(APP_SHELL.map(path => cache.add(path)));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('mono-tv-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (!url.search && shellPaths.has(url.pathname) && response.ok && response.url &&
            new URL(response.url).origin === self.location.origin &&
            new URL(response.url).pathname === url.pathname &&
            (response.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(scopedCacheKey(url), response.clone());
          } catch {
            // Cache quota or storage failures must not discard a valid live response.
          }
        }
        return response;
      } catch {
        const cached = await caches.match(scopedCacheKey(url));
        if (cached) return cached;
        if (url.pathname === SCOPE_PATH) {
          return (await caches.match(new Request(INDEX_URL.href))) || Response.error();
        }
        return Response.error();
      }
    })());
    return;
  }

  const isCatalogData = url.pathname === new URL('data/manifest.json', SCOPE_URL).pathname ||
    url.pathname === new URL('data/knowledge.json', SCOPE_URL).pathname;

  if (isCatalogData && !url.search) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (isJsonResponse(response)) {
          try {
            await (await caches.open(CACHE_NAME)).put(scopedCacheKey(url), response.clone());
          } catch {
            // Keep the network response usable even when persistent storage is unavailable.
          }
        }
        return response;
      } catch {
        return (await caches.match(scopedCacheKey(url))) || Response.error();
      }
    })());
  }
});
