// App installabile dell'area riservata.
// I dati del registro non vengono mai salvati: si legge sempre dalla rete.
// Senza connessione si mostra l'ultima copia della pagina, che avvisa da sola che il registro non è raggiungibile.
const CACHE_NAME = 'vice-prefetto-amministrazione-v2';
const PAGINA = '/amministrazione.html';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([PAGINA, '/amministrazione.webmanifest', '/icona-amministrazione-192.png?v=2']);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('vice-prefetto-amministrazione-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== PAGINA) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(PAGINA, response.clone());
      }
      return response;
    } catch (error) {
      return (await caches.match(PAGINA)) || Response.error();
    }
  })());
});
