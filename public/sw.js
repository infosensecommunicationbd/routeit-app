/* Routeit service worker.
 *
 * Conservative by design: it exists to make the site installable and to
 * speed up repeat visits — never to sit between the app and its data.
 *
 * Rules:
 *  - Non-GET requests and cross-origin requests (the API) are never touched.
 *  - Navigations are network-first, so a fresh deploy is always what users
 *    get; the cached shell is only an offline fallback.
 *  - Hashed build assets and images are cache-first (their URLs change with
 *    every deploy, so they can never go stale).
 *  - The cache name is versioned: bump VERSION to retire old caches.
 */
const VERSION = 'routeit-static-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:png|jpe?g|svg|ico|webp|woff2?)$/.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
            return response;
          })
      )
    );
  }
});
