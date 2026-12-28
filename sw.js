// Made by tools/build-sw.js. Edit tools/sw-template.js instead.
const CACHE = 'lp-games-' + '56dd2caaa9bb';
const FILES = [
 "flags/css/flags.css",
 "flags/data/flags.json",
 "flags/data/levels.json",
 "flags/index.html",
 "flags/js/board.js",
 "flags/js/data.js",
 "flags/js/game.js",
 "flags/js/icons.js",
 "flags/js/main.js",
 "flags/js/match.js",
 "flags/js/menu.js",
 "flags/js/places.js",
 "flags/js/progress.js",
 "flags/js/round.js",
 "flow/css/board.css",
 "flow/css/daily.css",
 "flow/css/game.css",
 "flow/css/packs.css",
 "flow/css/trial.css",
 "flow/css/tutorial.css",
 "flow/index.html",
 "flow/js/daily.js",
 "flow/js/engine.js",
 "flow/js/game.js",
 "flow/js/input.js",
 "flow/js/levels.js",
 "flow/js/main.js",
 "flow/js/packs.js",
 "flow/js/palette.js",
 "flow/js/progress.js",
 "flow/js/shape.js",
 "flow/js/sound.js",
 "flow/js/trial.js",
 "flow/js/tutorial.js",
 "flow/js/view.js",
 "flow/levels/box-big.json",
 "flow/levels/box-low.json",
 "flow/levels/box-small.json",
 "flow/levels/box-tall.json",
 "flow/levels/bridge-10.json",
 "flow/levels/bridge-11.json",
 "flow/levels/bridge-6.json",
 "flow/levels/bridge-7.json",
 "flow/levels/bridge-8.json",
 "flow/levels/bridge-9.json",
 "flow/levels/carpet.json",
 "flow/levels/cube-3.json",
 "flow/levels/cube-4.json",
 "flow/levels/cube-5.json",
 "flow/levels/cube-6.json",
 "flow/levels/cube-7.json",
 "flow/levels/daily.json",
 "flow/levels/first.json",
 "flow/levels/marquee.json",
 "flow/levels/notebook.json",
 "flow/levels/packs-a.json",
 "flow/levels/packs-b.json",
 "flow/levels/packs-c.json",
 "flow/levels/patchwork.json",
 "flow/levels/picnic.json",
 "flow/levels/pocket.json",
 "flow/levels/postcard.json",
 "flow/levels/quilt.json",
 "flow/levels/ribbons.json",
 "flow/levels/shape-animal.json",
 "flow/levels/shape-big.json",
 "flow/levels/shape-home.json",
 "flow/levels/shape-letter.json",
 "flow/levels/shape-small.json",
 "flow/levels/shoelaces.json",
 "flow/levels/spaghetti.json",
 "flow/levels/tablecloth.json",
 "flow/levels/tall-big.json",
 "flow/levels/tall-small.json",
 "flow/levels/tapestry.json",
 "goods/css/board.css",
 "goods/css/boosters.css",
 "goods/css/game.css",
 "goods/css/map.css",
 "goods/css/tutorial.css",
 "goods/index.html",
 "goods/js/boosters.js",
 "goods/js/engine.js",
 "goods/js/game.js",
 "goods/js/hint.js",
 "goods/js/input.js",
 "goods/js/items.js",
 "goods/js/items/a.js",
 "goods/js/items/b.js",
 "goods/js/layout.js",
 "goods/js/levels.js",
 "goods/js/main.js",
 "goods/js/map.js",
 "goods/js/progress.js",
 "goods/js/sound.js",
 "goods/js/stay.js",
 "goods/js/tutorial.js",
 "goods/js/view.js",
 "goods/levels/1.json",
 "goods/levels/10.json",
 "goods/levels/2.json",
 "goods/levels/3.json",
 "goods/levels/4.json",
 "goods/levels/5.json",
 "goods/levels/6.json",
 "goods/levels/7.json",
 "goods/levels/8.json",
 "goods/levels/9.json",
 "goods/levels/index.json",
 "home.css",
 "home.js",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "index.html",
 "manifest.webmanifest",
 "outline/css/game.css",
 "outline/css/list.css",
 "outline/index.html",
 "outline/js/flat.js",
 "outline/js/game.js",
 "outline/js/globe.js",
 "outline/js/icons.js",
 "outline/js/levels.js",
 "outline/js/list.js",
 "outline/js/main.js",
 "outline/js/map.js",
 "outline/js/modes.js",
 "outline/js/pinch.js",
 "outline/js/progress.js",
 "outline/js/sphere.js",
 "outline/js/start.js",
 "outline/world.json",
 "shared/backup.js",
 "shared/countries.js",
 "shared/country-picker.css",
 "shared/country-picker.js",
 "shared/no-pinch.js",
 "shared/pwa.js",
 "shared/store.js",
 "shared/theme.css",
 "shared/ui.js",
 "test.html"
];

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

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  url.search = url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(url.href)) || fetch(event.request);
  })());
});
