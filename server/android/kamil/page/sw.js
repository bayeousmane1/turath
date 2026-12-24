/* Khatm Kamil hors connexion : la page, la police et les textes déjà ouverts restent disponibles. */
const V='kamil-__VERSION__',BASE=['./','coran.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kamil-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const page=e.request.mode==='navigate',cle=page?'./':e.request;
 e.respondWith(caches.open(V).then(c=>c.match(cle).then(m=>{
  const r=()=>fetch(e.request).then(x=>{if(x.ok)c.put(cle,x.clone());return x});
  // La page s'ouvre aussitôt depuis le téléphone, puis se met à jour en arrière-plan.
  if(m){if(page)e.waitUntil(r().catch(()=>{}));return m}
  return r();
 })));
});
