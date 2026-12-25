const V='seance-fdce587a08';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.add('./')).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('seance-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
if(e.request.mode!=='navigate'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(caches.open(V).then(c=>c.match('./').then(m=>{
const r=()=>fetch(e.request).then(x=>{if(x.ok)c.put('./',x.clone());return x});
if(m){e.waitUntil(r().catch(()=>{}));return m}
return r();
})));
});
