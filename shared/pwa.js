// Offline support. The service worker stores every file on the first visit, so all levels work with no connection.
const base = new URL('../', import.meta.url);

// Ask the browser not to clear saved progress when storage runs low.
navigator.storage?.persist?.().catch(() => {});

export const ready = !('serviceWorker' in navigator) ? Promise.resolve(false)
  : navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname, updateViaCache: 'none' })
    .then(reg => {
      // A new version only takes over where nothing can be lost: on the home page, or on the start page of Name the Country or the arcade.
      // The trial page of Snakes and Ladders saves nothing, and should always be the newest: it may start again in its first moments.
      const trial = () => location.pathname === `${base.pathname}pusher/snakes.html` && new URLSearchParams(location.search).has('try') && performance.now() < 20000;
      const start = () => trial() || [`${base.pathname}outline/`, `${base.pathname}pusher/`].includes(location.pathname) && /^#?\/?$/.test(location.hash) && !document.querySelector('dialog[open]');
      const swap = worker => {
        if (!worker || !navigator.serviceWorker.controller) return;
        if (location.pathname === base.pathname) worker.postMessage('take-over');
        else if (start()) {
          navigator.serviceWorker.addEventListener('controllerchange', () => { if (start()) location.reload(); }, { once: true });
          worker.postMessage('take-over');
        }
      };
      // An app kept open for days never loads a page again, so look for a new version whenever it comes back into view.
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().then(() => swap(reg.waiting), () => {}); });
      addEventListener('hashchange', () => swap(reg.waiting));
      swap(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => { if (next.state === 'installed') swap(next); });
      });
      return navigator.serviceWorker.ready.then(() => true);
    })
    .catch(() => false);
