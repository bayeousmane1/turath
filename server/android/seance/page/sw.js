/* Séance hors connexion : la page ouverte une première fois se rouvre sans réseau, avec la dernière fiche reçue. */
const V='seance-__VERSION__';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.add('./')).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('seance-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(V).then(c=>c.match('./').then(m=>{
  const r=()=>fetch(e.request).then(x=>{if(x.ok)c.put('./',x.clone());return x});
  // La page s'ouvre aussitôt depuis le téléphone, puis se met à jour en arrière-plan.
  if(m){e.waitUntil(r().catch(()=>{}));return m}
  return r();
 })));
});
