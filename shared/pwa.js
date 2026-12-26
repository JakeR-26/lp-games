// Offline support. The service worker stores every file on the first visit, so all levels work with no connection.
const base = new URL('../', import.meta.url);

// Ask the browser not to clear saved progress when storage runs low.
navigator.storage?.persist?.().catch(() => {});

export const ready = !('serviceWorker' in navigator) ? Promise.resolve(false)
  : navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname, updateViaCache: 'none' })
    .then(reg => {
      // A new version only takes over on the home page, so a game is never swapped halfway through.
      const swap = worker => { if (worker && navigator.serviceWorker.controller && location.pathname === base.pathname) worker.postMessage('take-over'); };
      swap(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => { if (next.state === 'installed') swap(next); });
      });
      return navigator.serviceWorker.ready.then(() => true);
    })
    .catch(() => false);
