// App installabile della pagina pubblica (deposito).
// Si occupa solo della pagina principale: la scarica sempre fresca dalla rete
// e ne tiene una copia per quando manca la connessione. Tutto il resto passa senza toccarlo
// (le altre app — generatore, amministrazione, mappa — hanno il loro).
const VERSIONE = 'v1';
const CACHE = 'deposito-' + VERSIONE;
const PAGINA = '/';
const DA_PRECARICARE = [PAGINA, '/deposito.webmanifest', '/icona-deposito-192.png?v=1', '/icona-deposito-512.png?v=1'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(DA_PRECARICARE.map(u => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('deposito-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith((async () => {
      try {
        const r = await fetch(request, { cache: 'no-store' });
        if (r.ok) { const c = await caches.open(CACHE); await c.put(PAGINA, r.clone()); }
        return r;
      } catch (e) { return (await caches.match(PAGINA)) || Response.error(); }
    })());
    return;
  }
  if (DA_PRECARICARE.includes(url.pathname + url.search)) {
    event.respondWith(caches.match(request).then(r => r || fetch(request)));
  }
});
