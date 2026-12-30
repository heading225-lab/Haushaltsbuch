// Offline cache for the app shell only; no financial records are sent or cached here.
// Network-first navigation allows future app versions to be loaded without deleting data.
const PREFIX = 'haushaltsbuch-shell:' + self.registration.scope + ':';
const CACHE = PREFIX + '3.1-pwa-1';
const INDEX = new URL('./index.html', self.registration.scope).href;
const FILES = ['./index.html','./manifest.webmanifest','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png'].map(path => new URL(path,self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const root = new URL(self.registration.scope);
  const isAppPage = request.mode === 'navigate' &&
    (url.pathname === root.pathname || url.pathname === new URL(INDEX).pathname);
  if (isAppPage) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
          await cache.put(INDEX, response.clone());
        }
        if (!response.ok) return (await cache.match(INDEX)) || response;
        return response;
      } catch {
        return (await cache.match(INDEX)) || new Response('Die App ist offline noch nicht verfügbar.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
  } else if (FILES.includes(request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) || fetch(request);
    })());
  }
});
