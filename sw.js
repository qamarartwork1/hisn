/* حِصن — service worker: opens offline from the cache, refreshes in the background. */
const V = 'mxrc19sum';
const CACHE = 'hisn-' + V;
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache:'reload' so a new version never installs a stale copy from the HTTP cache
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
      fetch(new Request(u, { cache: 'reload' })).then(r => {
        if (!r.ok) throw new Error('shell ' + u);
        return c.put(u, r);
      })
    ))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   // checks and feeds go to the network, untouched
  // the page itself: network first, so a new deploy shows up on the next open;
  // everything else (icons, manifest): cache first, refreshed in the background.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match('./index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
