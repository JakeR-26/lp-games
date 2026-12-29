// Made by tools/build-sw.js. Edit tools/sw-template.js instead.
const CACHE = 'lp-games-' + '__VERSION__';
const FILES = ['__FILES__'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 'no-cache' checks with the server, so a new version never mixes in old copies the browser kept.
    await cache.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('lp-games-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => { if (event.data === 'take-over') self.skipWaiting(); });

// Pages that are newer than this copy of the site, by the id of the tab showing them. Everything they ask for comes from the server too, so they never run with old files.
const newer = new Set();

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  url.search = url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = () => fetch(event.request.mode === 'navigate' ? event.request : new Request(event.request, { cache: 'no-cache' }));
    if (newer.has(event.clientId)) try { return await fresh(); } catch { /* no connection: what is here will have to do */ }
    const have = await cache.match(url.href);
    if (!have && event.request.mode === 'navigate') newer.add(event.resultingClientId);
    return have || fetch(event.request);
  })());
});
