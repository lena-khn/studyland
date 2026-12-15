/* StudyLand service worker — offline app shell for guest-mode timer, tasks and house.
   Same-origin GET requests only; Supabase/API traffic is never cached. */
const VERSION = 'sl-v4'; // v4: notification taps; v3: panda logo favicon + app icons (v2: rendered world sprites)
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // SPA navigations: network first, fall back to cached shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          // never keep an error page as the offline copy
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }
  // Hashed static assets: cache first
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (url.pathname.startsWith('/assets/') || /\.(svg|png|woff2?|webmanifest)$/.test(url.pathname))) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// A tapped notification brings StudyLand to the front on the right page (src/app/Wayfinding.tsx listens).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const asked = e.notification.data && e.notification.data.link;
  const link = typeof asked === 'string' && /^\/(?![/\\])/.test(asked) ? asked : '/app/notifications';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
      const tab = open.find((c) => c.visibilityState === 'visible') || open[0];
      if (!tab) return self.clients.openWindow(link);
      tab.postMessage({ type: 'sl-open', link });
      return tab.focus();
    }),
  );
});
