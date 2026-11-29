// Generated into dist/sw.js at build time. Caches the app shell only; user data lives in IndexedDB, never here.
const CACHE = 'forgefit-__VERSION__';
const PRECACHE = __PRECACHE__;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('forgefit-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    // The app shell answers every in-app navigation offline; anything else gets the offline page.
    event.respondWith(fetch(event.request).catch(async () => (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html') ? (await caches.match('./index.html')) || caches.match('./') : caches.match('./offline.html'))));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
