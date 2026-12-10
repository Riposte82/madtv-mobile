// Senderhaus offline service worker.
// Strategy: precache the shell (index + hashed assets) on install, then
// cache-first for same-origin GETs with a network fallback; navigations fall
// back to the cached shell so the game works fully offline.
const CACHE = 'senderhaus-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await cache.addAll(CORE);
        // Discover hashed asset URLs from the built HTML so every bundle file
        // is available offline without a build-time plugin.
        const response = await fetch('./index.html');
        const html = await response.text();
        const assets = html.match(/(?:src|href)="\.\/assets\/[^"]+"/g) || [];
        await Promise.all(
          assets.map((tag) => {
            const url = tag.slice(tag.indexOf('"') + 1, -1);
            return cache.add(url).catch(() => undefined);
          }),
        );
        return self.skipWaiting();
      })
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || Response.error();
      }),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Precache entries were stored via cache.add (no-cors mode); module
      // scripts and stylesheets are fetched with crossorigin (cors mode), and
      // Cache.match compares the request mode, so also look up by plain URL.
      const cached = (await cache.match(request)) ?? (await cache.match(request.url));
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone()).catch(() => undefined);
      return response;
    })(),
  );
});