/* Qaṣâ’id : ce qui vient du site des voix, et ce qui reste sur l'appareil.
   Un morceau est rangé sous l'empreinte annoncée par la fiche, et seulement après l'avoir vérifiée : rien d'abîmé n'est gardé, un repère corrigé
   ne fait redemander que les morceaux voisins, et une écoute interrompue reprend sur ce qui manque. */
const QasaidCache=(()=>{
'use strict';
const C=typeof module==='object'?require('./coeur.js'):QasaidCoeur,L=typeof module==='object'?require('../mushaf/ligne.js'):MushafLigne;
const FILE=3,SILENCE=25e3,arrete=()=>new DOMException('Arrêté','AbortError');

/* ---- Le tiroir : IndexedDB, à part des autres réserves de l'application ---- */
function tiroir(){
 let ouverture;
 const base=()=>ouverture??=new Promise((ok,non)=>{
  const r=indexedDB.open('turath-qasida-audio',1);
  r.onupgradeneeded=()=>['morceaux','fiches'].forEach(n=>r.result.createObjectStore(n));
  r.onsuccess=()=>{const b=r.result;b.onversionchange=()=>b.close();b.onclose=()=>{ouverture=null};ok(b)};
  r.onerror=()=>{ouverture=null;non(r.error)}
 });
 const agir=async(n,mode,f)=>{const b=await base();return new Promise((ok,non)=>{const t=b.transaction(n,mode),r=f(t.objectStore(n));t.oncomplete=()=>ok(r?.result);t.onabort=()=>non(t.error||r?.error||Error('place'))})};
 return{
  cles:()=>agir('morceaux','readonly',s=>s.getAllKeys()),lire:k=>agir('morceaux','readonly',s=>s.get(k)),
  ranger:(k,b)=>agir('morceaux','readwrite',s=>s.put(b,k)),oter:l=>agir('morceaux','readwrite',s=>{for(const k of l)s.delete(k)}),
  fiches:()=>agir('fiches','readonly',s=>s.getAll()),fiche:id=>agir('fiches','readonly',s=>s.get(id)),rangerFiche:x=>agir('fiches','readwrite',s=>s.put(x,x.f.id)),oterFiche:id=>agir('fiches','readwrite',s=>s.delete(id))
 }
}
const attente=(ms,arret)=>new Promise(oui=>{
 const fin=()=>{clearTimeout(t);globalThis.removeEventListener?.('online',fin);arret.removeEventListener('abort',fin);oui()},t=setTimeout(fin,ms);
 globalThis.addEventListener?.('online',fin);arret.addEventListener('abort',fin)
});

/* site(dépôt) : l'adresse d'un dépôt de voix ; change() : quelque chose a bougé, à redessiner. */
function creer({magasin=tiroir(),site,demander=(u,o)=>fetch(u,o),attendre=attente,change=()=>{}}){
 const gardes=new Set,recus=new Map,telecharges=new Map,fond=new Set;
 let urgences=0,plages=true,pleine=false,coupee=false;
 const pret=magasin.cles().then(l=>{for(const k of l)gardes.add(k)},()=>{});

 /* ---- Recevoir des morceaux qui se suivent ---- */
 /* Un morceau en chemin : ceux qui l'attendent lisent ses octets à mesure, sans qu'il soit demandé deux fois. */
 const nouvelle=(m,note)=>({m,note,l:[],n:0,fini:false,erreur:null,reveils:[],lecteurs:0});
 const reveiller=x=>{const l=x.reveils;x.reveils=[];for(const f of l)f()};
 async function finir(x){
  const b=new Uint8Array(x.m.octets);let n=0;for(const u of x.l){b.set(u,n);n+=u.length}
  if((await L.empreinte(b)).slice(0,32)!==x.m.cle)throw Error('faux');
  // Plus de place : l'écoute continue avec ce qui vient d'arriver, sans le garder.
  try{await magasin.ranger(x.m.cle,b.buffer);gardes.add(x.m.cle);x.note?.(x.m.cle);pleine=false}catch{pleine=true}
  x.fini=true;recus.delete(x.m.cle);reveiller(x);change()
 }
 function abandonner(l,e){for(const x of l)if(!x.fini&&!x.erreur){x.erreur=e;if(recus.get(x.m.cle)===x)recus.delete(x.m.cle);reveiller(x)}}
 /* Demande l.m (morceaux contigus, aucun déjà en chemin) et ne rend la main qu'une fois tout rangé.
    Une coupure n'efface rien : la suite est redemandée à partir du dernier octet reçu, autant de fois qu'il le faut, jusqu'à l'arrêt. */
 async function course(d,l,{arret,priorite,note}){
  const X=l.m.map(m=>{const x=nouvelle(m,note);recus.set(m.cle,x);return x});let k=0,echecs=0,refait=false;
  try{
   while(k<X.length){
    const essai=new AbortController,stop=()=>essai.abort();let garde=setTimeout(stop,SILENCE),repondu=false;
    if(arret.aborted)stop();arret.addEventListener('abort',stop);
    try{
     const a=X[k].m.a+X[k].n,b=X.at(-1).m.b;
     const r=await demander(site(d.v.depot)+d.v.fichier,{signal:essai.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',priority:priorite,headers:plages?{Range:`bytes=${a}-${b-1}`}:{}});
     repondu=true;
     if(r.status>=400&&r.status<500&&![408,429].includes(r.status))throw Error('absent');
     if(!r.ok)throw Error('réseau');
     await absorber(d,X,r,()=>k,()=>{k++;echecs=0;if(coupee){coupee=false;change()}},()=>{clearTimeout(garde);garde=setTimeout(stop,SILENCE)},r.status===206?a:0);
     if(k<X.length)throw Error('réseau')
    }catch(e){
     if(arret.aborted)throw arrete();
     if(e.message==='absent')throw e;
     if(e.message==='faux'){if(refait)throw e;refait=true;X[k].l=[];X[k].n=0;if(X[k].lecteurs)throw e;continue}
     if(++echecs===2){coupee=true;change()}
     if(plages&&!repondu&&echecs>1&&e instanceof TypeError&&globalThis.navigator?.onLine!==false&&await repond(d))plages=false;
     await attendre(Math.min(30e3,700*2**(echecs-1)),arret);
     if(arret.aborted)throw arrete()
    }finally{clearTimeout(garde);arret.removeEventListener('abort',stop)}
   }
  }catch(e){abandonner(X,e);throw e}
 }
 /* Le site répond, mais pas à une demande partielle : ce navigateur, trop ancien, ne sait pas la faire à un autre site. Il recevra le fichier entier. */
 const repond=d=>demander(site(d.v.depot)+d.v.fichier,{method:'HEAD',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.ok,()=>false);
 /* Les octets qui arrivent, à partir de la place « ou » dans le fichier. Reçu en entier, le fichier donne aussi, au passage, ce qui n'était pas demandé. */
 async function absorber(d,X,r,rang,suivant,vivant,ou){
  const l=r.body.getReader();let passage=null;
  try{
   for(;;){
    const{done,value}=await l.read();if(done)return;
    vivant();let v=value;
    while(v.length&&rang()<X.length){
     const x=X[rang()],but=x.m.a+x.n;
     if(ou<but){
      const m=d.m[C.dernier(d.m,ou,m=>m.a)];
      if(m&&m.a===ou&&!gardes.has(m.cle)&&!recus.has(m.cle)&&m.b<=but)passage=nouvelle(m);
      const n=Math.min(v.length,(passage?passage.m.b:m?m.b:d.m[0].a)-ou,but-ou);
      if(passage){passage.l.push(v.slice(0,n));passage.n+=n;if(passage.n===passage.m.octets){await finir(passage);passage=null}}
      v=v.subarray(n);ou+=n;continue
     }
     const p=v.slice(0,x.m.octets-x.n);x.l.push(p);x.n+=p.length;ou+=p.length;v=v.subarray(p.length);reveiller(x);
     if(x.n===x.m.octets){await finir(x);suivant()}
    }
    if(rang()===X.length)return
   }
  }finally{l.cancel().catch(()=>{})}
 }

 /* ---- Écouter ---- */
 /* Les octets d'un morceau, au fil de leur arrivée : aussitôt s'il est gardé, sinon dès que le réseau les donne.
    Si la demande qui l'apportait s'arrête (un téléchargement mis en pause), l'écoute la reprend à son compte, sans redonner ce qui a déjà été lu. */
 async function*flux(d,i,{arret}){
  await pret;const m=d.m[i];
  for(let lu=0;;){
   if(gardes.has(m.cle)){
    const b=await magasin.lire(m.cle).catch(()=>null);
    if(b?.byteLength===m.octets){yield new Uint8Array(b,lu);return}
    gardes.delete(m.cle)  // le système a pu reprendre la place : on redemande
   }
   let x=recus.get(m.cle),propre=null;
   if(!x){
    delaisser(d,i);propre=new AbortController;urgences++;
    course(d,{m:[m]},{arret:propre.signal,priorite:'high'}).catch(()=>{}).finally(()=>{urgences--});
    x=recus.get(m.cle)
   }
   x.lecteurs++;
   try{
    for(let k=0,n=0;;){
     if(arret.aborted)throw arrete();
     if(k<x.l.length){const u=x.l[k++],de=Math.max(0,lu-n);n+=u.length;if(n>lu){lu=n;yield u.subarray(de)}continue}
     if(x.erreur?.name==='AbortError')break;
     if(x.erreur)throw x.erreur;
     if(x.fini)return;
     await new Promise(ok=>{x.reveils.push(ok);arret.addEventListener('abort',ok,{once:true})})
    }
   }finally{x.lecteurs--;if(!x.fini&&!x.lecteurs)propre?.abort()}
  }
 }
 const manque=m=>!gardes.has(m.cle)&&!recus.has(m.cle);
 const delaisser=(d,i,vers=2)=>{
  const utiles=new Set(C.preparer(d,i,vers).map(j=>d.m[j].cle));utiles.add(d.m[i].cle);
  for(const f of fond)if(!f.cles.some(k=>utiles.has(k)))f.arret.abort();
  return utiles
 };
 /* Le morceau voulu d'abord, sans attendre que le lecteur soit prêt à le recevoir ; puis les vers qui viennent, en fond.
    Ce qui n'est plus utile est abandonné ; ce qui est déjà en chemin continue. */
 async function preparer(d,i,vers=2){
  await pret;
  const utiles=delaisser(d,i,vers),voulus={...d,m:d.m.filter(m=>utiles.has(m.cle)&&m.i!==i)};
  const partir=(l,presse)=>{
   const f={arret:new AbortController,cles:l.m.map(m=>m.cle)};fond.add(f);if(presse)urgences++;
   course(d,l,{arret:f.arret.signal,priorite:presse?'high':'low'}).catch(()=>{}).finally(()=>{fond.delete(f);if(presse)urgences--})
  };
  if(manque(d.m[i]))partir({m:[d.m[i]]},true);
  for(const l of C.lots(voulus,{has:k=>!manque({cle:k})}))if(!l.m.some((m,n)=>n&&l.m[n-1].b!==m.a))partir(l)
 }
 function relacher(){for(const f of fond)f.arret.abort()}

 /* ---- Une voix entière : trois demandes au plus à la fois, seulement ce qui manque ---- */
 /* Une seule voix se télécharge à la fois ; les suivantes attendent leur tour, dans l'ordre où elles ont été demandées. */
 const salle=[];let occupee=false;
 const entrer=arret=>new Promise((ok,non)=>{
  if(!occupee){occupee=true;return ok()}
  salle.push(ok);arret.addEventListener('abort',()=>{const i=salle.indexOf(ok);if(i>=0){salle.splice(i,1);non(arrete())}},{once:true})
 });
 const sortir=()=>{const ok=salle.shift();if(ok)ok();else occupee=false};
 async function telecharger(nom,d){
  let t=telecharges.get(nom);if(['en-cours','attente'].includes(t?.etat))return t.promesse;
  t={etat:occupee?'attente':'en-cours',arret:new AbortController,ajouts:t?.ajouts||new Set,d,erreur:''};telecharges.set(nom,t);
  const arret=t.arret.signal,note=k=>t.ajouts.add(k),place=entrer(arret);let dedans=false;change();
  return t.promesse=(async()=>{
   try{
    await place;dedans=true;if(t.etat!=='en-cours'){t.etat='en-cours';change()}
    await pret;
    for(;;){
     const file=C.lots(d,{has:k=>!manque({cle:k})});
     if(!file.length){
      if(d.m.every(m=>gardes.has(m.cle)))break;
      await new Promise(ok=>setTimeout(ok,120));if(arret.aborted)throw arrete();if(pleine)throw Error('place');continue  // un morceau écouté en ce moment finit d'arriver
     }
     await Promise.all(Array.from({length:Math.min(FILE,file.length)},async()=>{
      while(file.length){
       while(urgences&&!arret.aborted)await new Promise(ok=>setTimeout(ok,60));  // le vers que l'on veut entendre passe devant
       if(arret.aborted)throw arrete();
       const l=file.shift();if(!l.m.every(manque)){file.push(...C.lots({...d,m:l.m},{has:k=>!manque({cle:k})}));continue}
       await course(d,l,{arret,priorite:'low',note});if(pleine)throw Error('place')
      }
     }))
    }
    telecharges.delete(nom);change();return true
   }catch(e){
    t.arret.abort();t.etat=e.name==='AbortError'?'pause':'arret';t.erreur=e.name==='AbortError'?'':e.message;change();return false
   }finally{if(dedans)sortir()}
  })()
 }
 async function suspendre(nom){const t=telecharges.get(nom);if(t){t.arret.abort();await t.promesse}}
 /* Annuler rend l'appareil comme il était avant ce téléchargement : ce qui avait été écouté reste. */
 async function annuler(nom){const t=telecharges.get(nom);if(!t)return;await suspendre(nom);telecharges.delete(nom);await oter([...t.ajouts])}
 async function oter(cles){const l=cles.filter(k=>gardes.has(k));if(l.length){await magasin.oter(l);for(const k of l)gardes.delete(k)}change()}
 /* Où en est une voix, octets en chemin compris. */
 function etat(nom,d){
  const t=telecharges.get(nom),e=C.etat(d,gardes,t?.etat==='en-cours');let n=e.octets;
  for(const m of d.m){const x=recus.get(m.cle);if(x)n+=x.n}
  return{...e,recu:n,pour:e.etat==='prete'?100:Math.min(99,Math.floor(100*n/e.poids)),file:t?.etat||'',erreur:t?.erreur||'',coupee:coupee&&t?.etat==='en-cours'}
 }

 /* ---- Les fiches : le texte et les repères, gardés eux aussi ---- */
 const valide=(g,q)=>{const f=g&&C.fiche(g.f);return f&&f.id===q.id?f:null};
 async function fiche(q,{arret=new AbortController().signal}={}){
  const g=await magasin.fiche(q.id).catch(()=>null),ici=valide(g,q);
  if(ici&&g.sha===q.fiche.sha256)return ici;
  try{
   const b=await L.telecharger(site('turath-qasaid-audio')+q.fiche.fichier,{octets:q.fiche.octets,sha256:q.fiche.sha256},{arret,demander,silence:ici?6e3:15e3,attendre:async(ms,s)=>{if(ici||ms>4e3||globalThis.navigator?.onLine===false)throw Error('réseau');await attendre(ms,s)}});
   const f=C.fiche(JSON.parse(await b.text()),q);if(!f)throw Error('faux');
   await magasin.rangerFiche({sha:q.fiche.sha256,f}).catch(()=>{});if(ici)await menage();
   return f
  }catch(e){if(ici&&e.name!=='AbortError')return ici;throw e}
 }
 const fiches=async()=>(await magasin.fiches().catch(()=>[])).map(g=>C.fiche(g.f)).filter(Boolean);
 /* Les morceaux qu'aucune fiche ne connaît plus (repère déplacé, voix remplacée) rendent leur place. */
 async function menage(){
  await pret;const connus=new Set;for(const f of await fiches())for(const v of f.voix)for(const m of v.morceaux)connus.add(m[2]);
  await oter([...gardes].filter(k=>!connus.has(k)))
 }
 /* Une qaṣîda ou une voix retirée du catalogue s'en va aussi d'ici : le site des voix reste maître de ce qui se diffuse. */
 async function accorder(cat){
  let n=0;for(const f of await fiches())if(!cat.par.has(f.id)){await magasin.oterFiche(f.id);n++}
  if(n)await menage()
 }
 /* La place occupée, voix par voix. */
 async function resume(){
  await pret;const l=[];let total=0;
  for(const f of await fiches())for(const v of f.voix){const e=C.etat(C.deplier(v),gardes);if(e.n){l.push({q:f,v,...e});total+=e.octets}}
  return{total,l:l.sort((a,b)=>b.octets-a.octets)}
 }
 async function effacer(nom,d){
  await suspendre(nom);telecharges.delete(nom);
  await oter(d.m.map(m=>m.cle))
 }
 return{pret,gardes,flux,preparer,relacher,telecharger,suspendre,annuler,etat,fiche,fiches,menage,accorder,resume,effacer,oter,telecharges,get pleine(){return pleine},get coupee(){return coupee},get plages(){return plages}}
}
return{creer,tiroir,FILE}
})();
if(typeof module==='object')module.exports=QasaidCache;
