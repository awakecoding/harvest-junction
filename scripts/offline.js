const assets = /*ASSETS*/[];
const scope = self.registration.scope;
const prefix = `harvest-junction:${scope}:`;
const legacyPrefix = `cloverline:${scope}:`;
const cacheKey = prefix + '__BUILD__';

self.addEventListener('install', event => {
  // Install an entire version before the next launch can use it. A running
  // session keeps its loaded engine and remains playable until the next reload.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheKey);
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const obsolete = names.filter(k => k.startsWith(legacyPrefix) || (k.startsWith(prefix) && k !== cacheKey));
    await Promise.all(obsolete.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length).split('?')[0] || 'index.html';
  if (!assets.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheKey);
    return (await cache.match(new URL(path, scope))) || fetch(request);
  })());
});
