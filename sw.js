'use strict';
const PREFIX='turath-shell-',CACHE=PREFIX+'0.3.1',FILES=['./','./index.html','./projection.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;const known=FILES.some(p=>new URL(p,self.registration.scope).href===u.href);if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match(known&&u.pathname.endsWith('/projection.html')?u.href:new URL('./index.html',self.registration.scope).href)));return}if(known)e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))) });
