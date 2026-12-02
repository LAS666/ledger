const CACHE = 'fortune-ledger-static-v12.0';
const FILES = ['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./assets/hero.webp','./assets/fortune.webp','./assets/snow-tea.webp','./assets/christmas.webp','./assets/home-daily.webp','./assets/lucky.webp','./assets/autumn.webp','./assets/hardwork.webp','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install', event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fortune-ledger-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{const req=event.request;const url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(async()=>await caches.match('./index.html')||Response.error()));return;}
 const allowed=FILES.some(path=>new URL(path,self.registration.scope).href===url.href);if(!allowed)return;
 event.respondWith(fetch(req).catch(async()=>await caches.match(req)||Response.error()));
});
