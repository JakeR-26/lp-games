// For a page that may be newer than the copy of the site this phone has saved. Until every tab is closed, the saved copy goes on
// answering for the files it knows, and a new page cannot run with old files. If so, change to the newest copy and load again.
// A plain script, at the top of the page, so it works even when the page's own scripts do not.
(async () => {
  const sw = navigator.serviceWorker, page = location.origin + location.pathname;
  if (!sw?.controller) return;
  let old = false;
  for (const key of await caches.keys()) {
    if (!key.startsWith('lp-games-')) continue;
    const cache = await caches.open(key);
    if ((await cache.keys()).length && !await cache.match(page)) old = true;
  }
  if (!old || sessionStorage.matched) return;             // once is enough: never go round and round
  const reg = await sw.getRegistration(), go = () => reg.waiting?.postMessage('take-over');
  sw.addEventListener('controllerchange', () => { sessionStorage.matched = 1; location.reload(); }, { once: true });
  const watch = worker => worker?.addEventListener('statechange', () => { if (worker.state === 'installed') go(); });
  reg.addEventListener('updatefound', () => watch(reg.installing));
  watch(reg.installing); go();
  await reg.update();
  go();
})().catch(() => {});
