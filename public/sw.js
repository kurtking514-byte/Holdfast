// Keeps a copy of the game on the phone, so it opens with no internet.
// The page itself is fetched fresh when the network is there (so updates arrive), and the
// cached copy is used when it isn't. Everything else (code, art, icons) comes from the cache
// first and is refreshed in the background.

const CACHE = 'holdfast-v4';
const START = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

/** The game's code and styles have new names every build: read them off the page. */
async function pageFiles() {
  const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:)?\/\//.test(u));
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => c.addAll([...new Set([...START, ...(await pageFiles())])]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page lists the files it loaded before this helper was running, to keep those too
self.addEventListener('message', (e) => {
  const urls = (e.data && e.data.keep) || [];
  const mine = urls.filter((u) => new URL(u).origin === self.location.origin);
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(mine.map((u) => c.match(u, { ignoreVary: true }).then((hit) => hit || c.add(u).catch(() => {}))))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreVary: true })),
    );
    return;
  }
  e.respondWith(
    // ignoreVary: servers often mark files "Vary: Origin", and the game's own module requests
    // carry an Origin header the saved copies were fetched without
    caches.match(req, { ignoreVary: true }).then((hit) => {
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    }),
  );
});

// A tap on one of the game's notifications (step 27) opens the game again
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => (all.length ? all[0].focus() : self.clients.openWindow('./'))),
  );
});
