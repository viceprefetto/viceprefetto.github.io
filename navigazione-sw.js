// App installabile della mappa di navigazione.
// I dati del Registro (rotte, navi, note) non vengono mai salvati qui: arrivano sempre dalla rete.
// Si conservano solo la pagina, le librerie e le tessere della carta già viste, così la mappa si riapre più in fretta.
const VERSIONE = 'v1';
const GUSCIO = 'navigazione-guscio-' + VERSIONE;
const TESSERE = 'tattica-tessere';           // tessere della carta: restano anche cambiando versione
const MAX_TESSERE = 3000;
const PAGINA = '/navigazione.html';
const DA_PRECARICARE = [PAGINA, '/navigazione.webmanifest', '/icona-navigazione-192.png?v=1', '/navigazione-dati.json?v=1',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(GUSCIO);
    await Promise.all(DA_PRECARICARE.map(u => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('navigazione-guscio-') && k !== GUSCIO).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

let aggiunte = 0;
async function sfoltisci() {
  const cache = await caches.open(TESSERE);
  const chiavi = await cache.keys();
  for (let i = 0; i < chiavi.length - MAX_TESSERE; i++) await cache.delete(chiavi[i]);
}
async function primaCache(request, nome, conTaglio) {
  const cache = await caches.open(nome);
  const salvata = await cache.match(request);
  if (salvata) return salvata;
  const risposta = await fetch(request);
  if (risposta.ok && risposta.type !== 'opaque') {
    await cache.put(request, risposta.clone());
    if (conTaglio && ++aggiunte % 100 === 0) sfoltisci();
  }
  return risposta;
}
async function cacheEPoiRete(request) {
  const cache = await caches.open(GUSCIO);
  const salvata = await cache.match(request);
  const dallaRete = fetch(request).then(r => { if (r.ok && r.type !== 'opaque') cache.put(request, r.clone()); return r; }).catch(() => salvata);
  return salvata || dallaRete;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // la pagina: sempre la più recente dalla rete, l'ultima copia solo se manca la connessione
  if (request.mode === 'navigate' && url.origin === self.location.origin && url.pathname === PAGINA) {
    event.respondWith((async () => {
      try {
        const r = await fetch(request, { cache: 'no-store' });
        if (r.ok) { const c = await caches.open(GUSCIO); await c.put(PAGINA, r.clone()); }
        return r;
      } catch (e) { return (await caches.match(PAGINA)) || Response.error(); }
    })());
    return;
  }
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/kmanev/RKMap/')) {
    event.respondWith(primaCache(request, TESSERE, true).catch(() => Response.error()));
    return;
  }
  // dati della rete dei nodi: indirizzo fisso di una versione, non cambiano mai
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/viceprefetto/')) {
    event.respondWith(primaCache(request, GUSCIO, false).catch(() => Response.error()));
    return;
  }
  if (['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)
      || (url.origin === self.location.origin && /^\/(icona-navigazione|navigazione\.webmanifest|navigazione-dati\.json)/.test(url.pathname))) {
    event.respondWith(cacheEPoiRete(request));
  }
});
