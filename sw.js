const CACHE_NAME = 'vice-prefetto-pwa-v3';
const APP_SHELL = ['/generatore/','/manifest.webmanifest','/icon.svg','/version.json'];
self.addEventListener('install', event => { event.waitUntil((async()=>{const c=await caches.open(CACHE_NAME); await c.addAll(APP_SHELL); await self.skipWaiting();})()); });
self.addEventListener('activate', event => { event.waitUntil((async()=>{const keys=await caches.keys(); await Promise.all(keys.filter(k=>k.startsWith('vice-prefetto-pwa-')&&k!==CACHE_NAME).map(k=>caches.delete(k))); await self.clients.claim();})()); });
self.addEventListener('fetch', event => {
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||u.origin!==self.location.origin) return;
  if(u.pathname==='/version.json') { event.respondWith(fetch(event.request,{cache:'no-store'})); return; }
  if(event.request.mode==='navigate') {
    event.respondWith((async()=>{try{const fresh=await fetch(event.request,{cache:'no-store'}); const c=await caches.open(CACHE_NAME); c.put('/generatore/',fresh.clone()); return fresh;}catch(e){return (await caches.match('/generatore/'))||Response.error();}})());
  }
});
