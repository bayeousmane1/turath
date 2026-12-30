'use strict';
/* TURÂTH, édition web : l'application reste disponible hors connexion.
   Chaque fichier est gardé sous son empreinte : une nouvelle version ne retélécharge que ce qui a changé, n'accepte que des fichiers
   intacts, et ne remplace l'ancienne qu'une fois son cœur complet. Un contenu qui a changé (les explications d'une sourate) garde son ancien
   exemplaire jusqu'à ce que le nouveau soit rangé : sans réseau, mieux vaut celui d'hier que rien. Une page ou un programme, jamais : ils vont ensemble. */
const CACHE='turath-app-1',VERSION='__VERSION__',COEUR=__COEUR__,FICHIERS=__FICHIERS__;
const base=self.registration.scope;
const connu=n=>Object.prototype.hasOwnProperty.call(FICHIERS,n);
const cle=n=>base+n+'?e='+FICHIERS[n];
const contenu=n=>n!==null&&connu(n)&&!/\.(html|m?js)$/.test(n);
function nom(u){
 if(!u.startsWith(base))return null;
 let n=u.slice(base.length).split(/[?#]/)[0];
 try{n=decodeURI(n)}catch(e){return null}
 return n===''?'index.html':n
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
/* Va chercher un fichier et le refuse s'il n'est pas celui de cette version (un serveur qui sert encore l'ancienne, un envoi coupé). */
async function chercher(n){
 const r=await fetch(base+n,{cache:'no-cache',credentials:'omit'});
 if(!r.ok)throw Error('absent');
 const corps=await r.arrayBuffer();
 if(hex(await crypto.subtle.digest('SHA-256',corps)).slice(0,16)!==FICHIERS[n])throw Error('empreinte');
 return new Response(corps,{status:200,headers:{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream','Content-Length':String(corps.byteLength)}})
}
/* Range le nouvel exemplaire, puis retire celui qu'il remplace. */
async function ranger(c,n,r){
 await c.put(cle(n),r);
 await Promise.all((await c.keys(base+n,{ignoreSearch:true})).filter(q=>q.url!==cle(n)).map(q=>c.delete(q)))
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await Promise.all(COEUR.map(async n=>{if(!await c.match(cle(n)))await c.put(cle(n),await chercher(n))}))
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE),la=await c.keys(),sont=new Set(la.map(q=>q.url)),bons=new Set(Object.keys(FICHIERS).map(cle));
 const attendu=n=>contenu(n)&&!sont.has(cle(n));
 await Promise.all(la.filter(q=>!bons.has(q.url)&&!attendu(nom(q.url))).map(q=>c.delete(q)));
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const n=nom(e.request.url);
 if(n===null||!connu(n))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE),deja=await c.match(cle(n));
  if(deja)return deja;
  let r;
  try{r=await chercher(n)}catch(x){const hier=contenu(n)&&await c.match(base+n,{ignoreSearch:true});if(hier)return hier;throw x}
  e.waitUntil(ranger(c,n,r.clone()).catch(()=>{}));
  return r
 })())
});
self.addEventListener('message',e=>{
 const m=e.data||{};
 if(m.t==='maintenant'){self.skipWaiting();return}
 if(m.t==='manque'&&e.ports[0])e.waitUntil((async()=>{
  const c=await caches.open(CACHE),la=new Set((await c.keys()).map(q=>q.url));
  // Les mots d'une voix se rangent quand on l'écoute : personne n'en écoute quarante, et sans réseau aucune ne se lit.
  const tous=Object.keys(FICHIERS).filter(n=>!n.startsWith('mots/'));
  e.ports[0].postMessage({t:'manque',v:VERSION,total:tous.length,l:tous.filter(n=>!la.has(cle(n)))})
 })())
});
