const CACHE = 'manu-coffee-v5.5.3-remember';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/coffee-icon.svg', '/icon-192.png', '/icon-512.png', '/interior-manu-coffee.webp'];
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  const html = await (await cache.match('/index.html')).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^" ]+)"/g)].map(m=>m[1]);
  await cache.addAll([...new Set(assets)]);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('manu-coffee-') && key!==CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin||new URL(req.url).pathname.startsWith('/api/'))return;
  if(req.mode==='navigate'){
    event.respondWith(fetch(req).catch(()=>caches.match('/index.html')));return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);const hit=await cache.match(req);if(hit)return hit;
    const response=await fetch(req);if(response.ok && ['script','style','image','font','manifest'].includes(req.destination))await cache.put(req,response.clone());return response;
  })());
});
