// Bijective Base-6 Calculator Service Worker (v1) — full offline PWA support
const CACHE_NAME = 'base6-offline-v1';

const PRECACHE_LOCAL = [
  './',
  './index.html',
  './site.webmanifest',
  './static/style.css',
  './static/script.js',
  './static/animation.js',
  './static/locales-data.js',
  './locales/en.json',
  './locales/ru.json',
  './locales/de.json',
  './locales/fr.json',
  './locales/he.json',
  './locales/ar.json',
  './locales/zh.json',
  './locales/ja.json',
  './favicon.ico',
  './favicon-16x16.png',
  './favicon-32x32.png',
  './apple-touch-icon.png',
  './android-chrome-192x192.png',
  './android-chrome-512x512.png'
];

const PRECACHE_EXTERNAL = [
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/gh/lipis/flag-icons@7/css/flag-icons.min.css'
];

const CACHEABLE_EXTERNAL_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(
      PRECACHE_LOCAL.map((url) =>
        fetch(url, { cache: 'reload' }).then((res) => (res && res.ok ? cache.put(url, res) : null))
      )
    );
    await Promise.allSettled(
      PRECACHE_EXTERNAL.map((url) =>
        fetch(url).then((res) => (res && (res.ok || res.type === 'opaque') ? cache.put(url, res) : null))
      )
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (CACHEABLE_EXTERNAL_HOSTS.some((h) => url.hostname.endsWith(h))) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(event.request) || await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const home = await caches.match('./index.html') || await caches.match('./');
          if (home) return home;
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});
