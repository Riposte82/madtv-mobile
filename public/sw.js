// The production build injects the complete list and a content revision.
// Let an update wait for open games to close so each client keeps its shell.
const scope = self.registration.scope;
const prefix = 'senderhaus:' + scope + ':';
const cacheName = prefix + '__REVISION__';
const files = /* FILES */ [];
const urls = files.map((name) => new URL(name, scope).href);
const shell = new URL('index.html', scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll is atomic. An incomplete update must leave the active build alone.
    await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.search = '';
  const key = url.href === scope ? shell : url.href;
  if (!urls.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(request);
  })());
});
