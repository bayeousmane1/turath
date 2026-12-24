const V='kamil-845581b8ec',BASE=['./','coran.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kamil-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
const page=e.request.mode==='navigate',cle=page?'./':e.request;
e.respondWith(caches.open(V).then(c=>c.match(cle).then(m=>{
const r=()=>fetch(e.request).then(x=>{if(x.ok)c.put(cle,x.clone());return x});
if(m){if(page)e.waitUntil(r().catch(()=>{}));return m}
return r();
})));
});
