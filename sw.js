const CACHE_NAME = 'mono-tv-shell-v11';
const APP_SHELL = ['./', './index.html', './mono-ai.html', './manifest.webmanifest', './favicon.svg', './data/manifest.json', './data/knowledge.json', './assets/mono-ai-search.mjs'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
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
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.endsWith('/data/manifest.json') || url.pathname.endsWith('/data/knowledge.json')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cacheKey = new Request(url.origin + url.pathname);
        if (response.ok) (await caches.open(CACHE_NAME)).put(cacheKey, response.clone());
        return response;
      } catch {
        const cacheKey = new Request(url.origin + url.pathname);
        return (await caches.match(cacheKey)) || Response.error();
      }
    })());
  }
});
