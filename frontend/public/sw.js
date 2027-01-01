// PadhaiXpress service worker — enables "Install app" on mobile and
// makes repeat visits fast, without ever serving stale prices:
// - Hashed /assets/* (JS/CSS): cache-first. The filename changes on
//   every deploy, so a cached copy can never be outdated.
// - Images/fonts (stable names): stale-while-revalidate — instant
//   from cache, refreshed in the background.
// - Pages/navigation: network-first, so prices/stock are always
//   fresh; cache is only an offline fallback for the app shell.
// - API/payment/auth traffic: never cached.
const CACHE = 'padhaixpress-v3';
const SHELL = ['/', '/favicon.svg', '/site.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Never cache API/payment/auth traffic.
  if (url.pathname.startsWith('/api/') || url.hostname.endsWith('supabase.co') || url.hostname.includes('razorpay')) return;
  if (url.origin !== self.location.origin) return;

  // Hashed build assets: cache-first (immutable by name).
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return response;
        })
      )
    );
    return;
  }

  // Images/fonts: stale-while-revalidate.
  if (/\.(?:jpe?g|png|webp|avif|gif|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Pages and everything else: network-first (fresh prices).
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
  );
});
