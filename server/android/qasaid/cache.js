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
 /* À côté de chaque fiche, sous son nom précédé de « ~ », son résumé (C.rayon) : savoir ce qui est gardé ne demande plus de relire les textes.
    Aucun nom de qaṣîda ne commence par ce signe, ni ne vient après lui. */
 const R='~',textes=()=>IDBKeyRange.upperBound(R,true),resumes=()=>IDBKeyRange.lowerBound(R);
 return{
  cles:()=>agir('morceaux','readonly',s=>s.getAllKeys()),lire:k=>agir('morceaux','readonly',s=>s.get(k)),
  ranger:(k,b)=>agir('morceaux','readwrite',s=>s.put(b,k)),oter:l=>agir('morceaux','readwrite',s=>{for(const k of l)s.delete(k)}),
  fiches:()=>agir('fiches','readonly',s=>s.getAll(textes())),fiche:id=>agir('fiches','readonly',s=>s.get(id)),
  rangerFiche:x=>agir('fiches','readwrite',s=>{s.put(x,x.f.id);s.put(C.rayon(x),R+x.f.id)}),oterFiche:id=>agir('fiches','readwrite',s=>{s.delete(id);s.delete(R+id)}),
  async rayons(){
   // Une fiche rangée par une version d'avant n'a pas encore son résumé : il s'écrit ici, une fois. Sur un appareil plein, il ne s'écrit pas,
   // mais on le rend quand même : c'est de là que l'on voit ce qui est gardé, et que l'on fait de la place.
   const cles=await agir('fiches','readonly',s=>s.getAllKeys()),faits=new Set(cles.filter(k=>k[0]===R).map(k=>k.slice(1))),enMain=[];
   for(const id of cles)if(id[0]!==R&&!faits.has(id)){
    const g=await agir('fiches','readonly',s=>s.get(id));let r;try{r={...C.rayon(g),id}}catch{r={r:1,id,sha:'',titre:'',exemple:false,voix:[]}}
    await agir('fiches','readwrite',s=>s.put(r,R+id)).catch(()=>{enMain.push(r)})
   }
   return[...await agir('fiches','readonly',s=>s.getAll(resumes())),...enMain]
  },
  /* Les fiches une à une, sans les tenir toutes en mémoire. */
  async parcourir(suite){
   const b=await base();
   return new Promise((ok,non)=>{const t=b.transaction('fiches','readonly'),r=t.objectStore('fiches').openCursor(textes());r.onsuccess=()=>{const c=r.result;if(c){try{suite(c.value)}catch{}c.continue()}};t.oncomplete=()=>ok();t.onabort=()=>non(t.error||Error('place'))})
  }
 }
}
const attente=(ms,arret)=>new Promise(oui=>{
 const fin=()=>{clearTimeout(t);globalThis.removeEventListener?.('online',fin);arret.removeEventListener('abort',fin);oui()},t=setTimeout(fin,ms);
 globalThis.addEventListener?.('online',fin);arret.addEventListener('abort',fin)
});

/* site(dépôt) : l'adresse d'un dépôt de voix ; change() : quelque chose a bougé, à redessiner. */
function creer({magasin=tiroir(),site,demander=(u,o)=>fetch(u,o),attendre=attente,change=()=>{}}){
 const gardes=new Set,recus=new Map,telecharges=new Map,fond=new Set;
 // « plages » : demander seulement les octets voulus ; « sur » : le site l'a déjà fait au moins une fois, une coupure n'en fait donc plus douter ;
 // « entiers » : combien de fois il a répondu par le fichier entier à une telle demande.
 let urgences=0,enRoute=0,plages=true,sur=false,entiers=0,pleine=false,coupee=false;
 /* La réserve ne s'ouvre qu'au premier besoin : l'application démarre sans y toucher. */
 let ouverte=null;const pret=()=>ouverte??=magasin.cles().then(l=>{for(const k of l)gardes.add(k)},()=>{});
 /* Plus de place sur l'appareil : ce qui vient d'arriver reste en mémoire, pour s'écouter et se réécouter, huit millions d'octets au plus. */
 /* Une fiche qui n'a pas trouvé sa place attend ici : sans elle, une voix gardée ne se rouvrirait pas sans Internet. */
 const volantes=new Map,poser=g=>magasin.rangerFiche(g).then(()=>{etagere=null;if(volantes.get(g.f.id)===g)volantes.delete(g.f.id);return true},()=>{volantes.set(g.f.id,g);return false});
 const secours=new Map;let abrites=0;
 const abriter=(k,b)=>{if(secours.has(k))return;secours.set(k,b);abrites+=b.byteLength;for(const v of secours.keys()){if(abrites<=8e6)break;oublier(v)}};
 const oublier=k=>{const b=secours.get(k);if(b){secours.delete(k);abrites-=b.byteLength}};

 /* ---- Recevoir des morceaux qui se suivent ---- */
 /* Un morceau en chemin : ceux qui l'attendent lisent ses octets à mesure, sans qu'il soit demandé deux fois. */
 const nouvelle=(m,note)=>({m,note,l:[],n:0,fini:false,erreur:null,reveils:[],lecteurs:0,devant:()=>0,secouer(){}});
 const reveiller=x=>{const l=x.reveils;x.reveils=[];for(const f of l)f()};
 async function finir(x){
  const b=new Uint8Array(x.m.octets);let n=0;for(const u of x.l){b.set(u,n);n+=u.length}
  if((await L.empreinte(b)).slice(0,32)!==x.m.cle)throw Error('faux');
  try{await magasin.ranger(x.m.cle,b.buffer);if(!gardes.has(x.m.cle)){gardes.add(x.m.cle);x.note?.(x.m.cle)}oublier(x.m.cle);pleine=false;for(const g of volantes.values())await poser(g)}
  catch{pleine=true;abriter(x.m.cle,b.buffer)}
  x.fini=true;if(recus.get(x.m.cle)===x)recus.delete(x.m.cle);reveiller(x);change()
 }
 function abandonner(l,e){for(const x of l)if(!x.fini&&!x.erreur){x.erreur=e;if(recus.get(x.m.cle)===x)recus.delete(x.m.cle);reveiller(x)}}
 /* Demande l.m (morceaux contigus, aucun déjà en chemin) et ne rend la main qu'une fois tout rangé.
    Une coupure n'efface rien : la suite est redemandée à partir du dernier octet reçu, autant de fois qu'il le faut, jusqu'à l'arrêt.
    De chaque morceau on sait combien passent avant lui (« devant »), et l'on peut réveiller tout de suite une demande qui attendait le retour du réseau (« secouer »). */
 async function course(d,l,{arret,priorite,note}){
  const X=l.m.map(m=>{const x=nouvelle(m,note),avant=recus.get(m.cle);recus.set(m.cle,x);if(avant)reveiller(avant);return x}),mode=plages;let k=0,echecs=0,refait=false,sonde=false,debout=()=>{};enRoute++;
  X.forEach((x,i)=>{x.devant=()=>i-k;x.secouer=()=>{echecs=0;debout()}});
  try{
   while(k<X.length){
    if(mode!==plages)throw arrete();  // on ne demande plus de la même façon : ceux qui attendent ces morceaux les redemandent
    const essai=new AbortController,stop=()=>essai.abort();let garde=setTimeout(stop,SILENCE),repondu=false;
    if(arret.aborted)stop();arret.addEventListener('abort',stop);
    try{
     const a=X[k].m.a+X[k].n,b=X.at(-1).m.b;
     const r=await demander(site(d.v.depot)+d.v.fichier,{signal:essai.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',priority:priorite,headers:plages?{Range:`bytes=${a}-${b-1}`}:{}});
     repondu=true;if(r.status===206)plages=sur=true;else if(r.status===200&&mode&&!sur&&++entiers>1)plages=false;
     if(r.status>=400&&r.status<500&&![408,429].includes(r.status))throw Error('absent');
     if(!r.ok)throw Error('réseau');
     await absorber(d,X,r,()=>k,()=>{k++;echecs=0;if(coupee){coupee=false;change()}},()=>{clearTimeout(garde);garde=setTimeout(stop,SILENCE)},r.status===206?a:0);
     if(k<X.length)throw Error('réseau')
    }catch(e){
     if(arret.aborted)throw arrete();
     if(e.message==='absent')throw e;
     if(e.message==='faux'){if(refait)throw e;refait=true;X[k].l=[];X[k].n=0;if(X[k].lecteurs)throw e;continue}
     if(++echecs===2){coupee=true;change()}
     if(plages&&!sur&&!repondu&&echecs>1&&e instanceof TypeError&&globalThis.navigator?.onLine!==false){
      // Deux fois de suite, la demande partielle échoue et la demande simple passe : ce n'est pas une coupure.
      clearTimeout(garde);garde=setTimeout(stop,SILENCE);const la=await repond(d,essai.signal);if(arret.aborted)throw arrete();
      if(la&&!sonde){sonde=true;continue}
      sonde=false;if(la&&!sur){plages=false;for(const[cle,x]of recus){x.secouer();if(!x.n)recus.delete(cle)}continue}
     }
     await Promise.race([attendre(Math.min(30e3,700*2**Math.max(0,echecs-1)),arret),new Promise(ok=>{debout=ok})]);
     if(arret.aborted)throw arrete()
    }finally{clearTimeout(garde);arret.removeEventListener('abort',stop)}
   }
  }catch(e){abandonner(X,e);throw e}
  finally{if(!--enRoute&&coupee){coupee=false;change()}}  // plus rien n'est demandé : on ne sait plus si le réseau manque
 }
 /* Le site répond, mais pas à une demande partielle : ce navigateur, trop ancien, ne sait pas la faire à un autre site. Il recevra le fichier entier.
    Une demande simple, refermée dès que le site a répondu : l'application ne laisse passer que celles-là. */
 const repond=(d,signal)=>demander(site(d.v.depot)+d.v.fichier,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{r.body?.cancel().catch(()=>{});return r.ok},()=>false);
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
 /* Les octets d'un morceau, au fil de leur arrivée : aussitôt s'il est gardé, sinon dès que le réseau les donne. « presse » : la voix l'attend. S'il est en
    chemin derrière d'autres dans un téléchargement, il se demande alors à part, sans attendre son tour.
    Si la demande qui l'apportait s'arrête (un téléchargement mis en pause), l'écoute la reprend à son compte, sans redonner ce qui a déjà été lu. */
 async function*flux(d,i,{arret,presse=false}){
  await pret();const m=d.m[i];let lever=()=>{};const stop=()=>lever();arret.addEventListener('abort',stop);
  try{
   for(let lu=0;;){
    const abri=secours.get(m.cle);
    if(abri){  // la place a pu revenir
     magasin.ranger(m.cle,abri).then(async()=>{gardes.add(m.cle);oublier(m.cle);pleine=false;for(const g of volantes.values())await poser(g);change()},()=>{});  // et le texte qui attendait sa place avec lui
     yield new Uint8Array(abri,lu);return
    }
    if(gardes.has(m.cle)){
     const b=await magasin.lire(m.cle).catch(()=>null);
     if(b?.byteLength===m.octets){ecoute(m.cle);yield new Uint8Array(b,lu);return}
     gardes.delete(m.cle)  // le système a pu reprendre la place : on redemande
    }
    let x=recus.get(m.cle),propre=null;
    if(!x&&!plages){await preparer(d,i);if(arret.aborted)throw arrete();if(gardes.has(m.cle)||secours.has(m.cle))continue;x=recus.get(m.cle)}
    if(presse)x?.secouer();
    if(!x||presse&&plages&&!x.n&&x.devant()>0){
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
      if(x.fini){ecoute(m.cle);return}
      if(!x.n&&recus.has(m.cle)&&recus.get(m.cle)!==x)break;  // il a été demandé à part depuis : c'est là qu'il arrivera d'abord
      await new Promise(ok=>{lever=ok;x.reveils.push(ok)})
     }
    }finally{x.lecteurs--;if(!x.fini&&!x.lecteurs)propre?.abort()}
   }
  }finally{arret.removeEventListener('abort',stop)}
 }
 /* Ce qui a été entendu reste, même si le téléchargement qui l'a apporté est annulé ensuite. */
 const ecoute=k=>{for(const t of telecharges.values())t.ajouts.delete(k)};
 const manque=m=>!gardes.has(m.cle)&&!recus.has(m.cle);
 /* « prevu » : ce qui se demande pour après, ailleurs que dans la voix que l'on écoute. L'un et l'autre n'abandonnent que leurs propres demandes. */
 const delaisser=(d,i,vers=2,prevu=false)=>{
  const utiles=new Set(C.preparer(d,i,vers).map(j=>d.m[j].cle));utiles.add(d.m[i].cle);
  for(const f of fond)if(f.prevu===prevu&&!f.cles.some(k=>utiles.has(k)))f.arret.abort();
  return utiles
 };
 /* Le morceau voulu d'abord, sans attendre que le lecteur soit prêt à le recevoir ; puis les vers qui viennent, en fond.
    Ce qui n'est plus utile est abandonné ; ce qui est déjà en chemin continue, sauf s'il est loin derrière d'autres dans un téléchargement.
    Quand le fichier ne peut venir qu'en entier, tout ce qui manque se demande en une fois : le relire depuis le début à chaque vers coûterait bien plus. Ce qui n'est
    que prévu, lui, attend alors son heure : un passage du Fil ne vaut pas un fichier entier d'avance. */
 async function preparer(d,i,vers=2,prevu=false){
  await pret();
  const utiles=delaisser(d,i,vers,prevu),voulus={...d,m:d.m.filter(m=>utiles.has(m.cle)&&m.i!==i)};
  const loin=(k,rang)=>{const x=recus.get(k);return!!x&&!x.n&&x.devant()>rang},utile=k=>!gardes.has(k)&&!secours.has(k)&&!recus.has(k);
  const partir=(l,presse)=>{
   const f={arret:new AbortController,cles:l.m.map(m=>m.cle),prevu};fond.add(f);if(presse)urgences++;
   f.fin=course(d,l,{arret:f.arret.signal,priorite:presse?'high':'low'}).catch(()=>{}).finally(()=>{fond.delete(f);if(presse)urgences--})
  };
  if(!plages){const m=prevu?[]:d.m.filter(m=>utile(m.cle));if(m.length)partir({m},true);return}
  if(utile(d.m[i].cle)||loin(d.m[i].cle,0))partir({m:[d.m[i]]},!prevu);
  for(const l of C.lots(voulus,{has:k=>!utile(k)&&!loin(k,2)}))if(!l.m.some((m,n)=>n&&l.m[n-1].b!==m.a))partir(l)
 }
 /* Ce morceau est là : rangé, ou en mémoire faute de place. */
 const present=m=>gardes.has(m.cle)||secours.has(m.cle);
 const relacher=(cles=null)=>Promise.all([...fond].filter(f=>!cles||f.cles.some(k=>cles.includes(k))).map(f=>{f.arret.abort();return f.fin}));
 /* La personne insiste : une demande endormie jusqu'au prochain essai repart tout de suite. */
 function insister(){for(const x of recus.values())x.secouer()}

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
    await pret();
    for(;;){
     const mode=plages,file=mode?C.lots(d,{has:k=>!manque({cle:k})}):[{m:d.m.filter(manque)}].filter(l=>l.m.length);
     if(!file.length){
      if(d.m.every(m=>gardes.has(m.cle))){const g=[...volantes.values()].find(g=>g.f.voix.some(v=>v.fichier===d.v.fichier));if(g&&!await poser(g))throw Error('place');break}  // prête, donc avec son texte
      await new Promise(ok=>setTimeout(ok,120));if(arret.aborted)throw arrete();if(pleine)throw Error('place');continue  // un morceau écouté en ce moment finit d'arriver
     }
     const suites=await Promise.allSettled(Array.from({length:Math.min(FILE,file.length)},async()=>{
      try{
       for(;;){
        while(urgences&&!arret.aborted)await new Promise(ok=>setTimeout(ok,60));  // le vers que l'on veut entendre passe devant
        if(arret.aborted)throw arrete();
        const l=file.shift();if(!l||mode!==plages)return;
        if(!l.m.every(manque)){file.push(...mode?C.lots({...d,m:l.m},{has:k=>!manque({cle:k})}):[{m:l.m.filter(manque)}].filter(l=>l.m.length));continue}
        await course(d,l,{arret,priorite:'low',note});if(pleine)throw Error('place')
       }
      }catch(e){if(e.name==='AbortError'&&!arret.aborted)return;t.arret.abort();throw e}  // un arrêt qui ne vient pas de la personne : on refait la liste
     }));
     const maux=suites.map(x=>x.reason).filter(Boolean);if(maux.length)throw maux.find(e=>e.name!=='AbortError')||maux[0]
    }
    telecharges.delete(nom);change();return true
   }catch(e){
    t.arret.abort();t.erreur=e.name!=='AbortError'?e.message:t.parti?'absent':'';t.etat=t.erreur?'arret':'pause';change();return false
   }finally{if(dedans)sortir()}
  })()
 }
 async function suspendre(nom){const t=telecharges.get(nom);if(t){t.arret.abort();await t.promesse}}
 /* Annuler rend l'appareil comme il était avant ce téléchargement : ce qui avait été écouté reste. */
 async function annuler(nom){const t=telecharges.get(nom);if(!t)return;await suspendre(nom);telecharges.delete(nom);await oter([...t.ajouts])}
 async function oter(cles){await pret();cles.forEach(oublier);const l=cles.filter(k=>gardes.has(k));if(l.length){await magasin.oter(l);for(const k of l)gardes.delete(k)}change()}
 /* Où en est une voix, octets en chemin compris. */
 function etat(nom,d){
  const t=telecharges.get(nom),e=C.etat(d,gardes,t?.etat==='en-cours');let n=e.octets;
  if(e.etat==='prete'&&[...volantes.values()].some(g=>g.f.voix.some(v=>v.fichier===d.v.fichier)))e.etat=t?.etat==='en-cours'?'en-cours':'partielle';  // ses sons sont là, pas encore son texte
  for(const m of d.m){const x=recus.get(m.cle);if(x)n+=x.n}
  return{...e,recu:n,pour:e.etat==='prete'?100:Math.min(99,Math.floor(100*n/e.poids)),file:t?.etat||'',erreur:t?.erreur||'',coupee:coupee&&t?.etat==='en-cours'}
 }

 /* ---- Les fiches : le texte et les repères, gardés eux aussi ---- */
 const lue=(f,q)=>C.fiche(f,q,true);  // l'application laisse de côté ce qu'une publication plus récente y aurait ajouté
 const valide=(g,q)=>{const f=g&&lue(g.f);return f&&f.id===q.id?f:null};
 async function fiche(q,{arret=new AbortController().signal}={}){
  const g=await magasin.fiche(q.id).catch(()=>null),ici=valide(g,q);
  if(ici&&g.sha===q.fiche.sha256&&lue(ici,q))return ici;  // une voix retirée puis remise : la fiche gardée, raccourcie, ne va plus avec le catalogue
  try{
   const b=await L.telecharger(site('turath-qasaid-audio')+q.fiche.fichier,{octets:q.fiche.octets,sha256:q.fiche.sha256},{arret,demander,silence:ici?6e3:15e3,attendre:async(ms,s)=>{if(ici||ms>4e3||globalThis.navigator?.onLine===false)throw Error('réseau');await attendre(ms,s)}});
   const f=lue(JSON.parse(await b.text()),q);if(!f)throw Error('faux');
   const range=await poser({sha:q.fiche.sha256,f});if(ici&&range)await menage();
   return f
  }catch(e){if(ici&&e.name!=='AbortError'){anciennes.add(ici);return ici}throw e}
 }
 /* Vrai si la fiche rendue est celle d'avant, faute d'avoir pu recevoir la nouvelle. */
 const anciennes=new WeakSet,ancienne=f=>anciennes.has(f);
 const fiches=async()=>(await magasin.fiches().catch(()=>[])).map(g=>lue(g.f)).filter(Boolean);
 /* Une fiche gardée, relue seule ; et toutes, l'une après l'autre, pour qui cherche dans leurs textes. */
 const gardee=async id=>{const g=volantes.get(id)||await magasin.fiche(id).catch(()=>null);return g&&lue(g.f)||null};
 async function parcourir(suite){
  for(const g of volantes.values())suite(g.f);
  await magasin.parcourir(g=>{const f=!volantes.has(g?.f?.id)&&lue(g.f);if(f)suite(f)}).catch(()=>{})
 }
 /* Ce que l'on sait de chaque qaṣîda gardée sans relire son texte : ses voix, les empreintes et les poids de leurs morceaux (C.rayon).
    Lu une fois, puis relu seulement quand une fiche change. Une fiche qui n'a pas pu être rangée, faute de place, y figure aussi. */
 let etagere=null;
 const ranges=()=>etagere??=magasin.rayons().then(l=>l.filter(C.rayonLu),e=>{etagere=null;throw e});
 async function rayons(){const l=new Map((await ranges()).map(r=>[r.id,r]));for(const g of volantes.values())l.set(g.f.id,C.rayon(g));return[...l.values()]}
 /* Les morceaux qu'aucune fiche ne connaît plus (repère déplacé, voix remplacée) rendent leur place ; le téléchargement d'un fichier remplacé s'arrête. */
 async function menage(){
  await pret();const connus=new Set,fichiers=new Set;let l;
  try{l=await rayons()}catch{return}  // sans la liste des fiches, on ne sait pas ce qui sert encore : rien n'est effacé
  for(const r of l)for(const v of r.voix){fichiers.add(v.fichier);for(const k of C.clesRayon(v))connus.add(k)}
  for(const[nom,t]of[...telecharges])if(!fichiers.has(t.d.v.fichier)){t.parti=true;await suspendre(nom);if(telecharges.get(nom)===t)telecharges.delete(nom)}
  await oter([...gardes].filter(k=>!connus.has(k)))
 }
 /* Une qaṣîda ou une voix retirée du catalogue s'en va aussi d'ici : le site des voix reste maître de ce qui se diffuse.
    Une ligne que cette application ne sait pas lire n'est pas une ligne retirée : ce qui en est gardé reste. */
 async function accorder(cat){
  let n=0;
  for(const r of await ranges().catch(()=>[])){
   if(cat.cachees?.has(r.id))continue;
   const q=cat.par.get(r.id),reste=new Set(r.voix.filter(v=>q?.voix.some(w=>w.id===v.id)).map(v=>v.id));if(reste.size===r.voix.length)continue;
   n++;const g=reste.size?await magasin.fiche(r.id).catch(()=>null):null,f=g&&lue(g.f);
   if(f)await poser({...g,f:{...f,voix:f.voix.filter(v=>reste.has(v.id))}});else await magasin.oterFiche(r.id)
  }
  if(n){etagere=null;await menage();for(const g of[...volantes.values()])await poser(g)}  // sur un appareil plein, les sons retirés ont laissé leur place à la fiche
  return n
 }
 /* La place occupée, voix par voix. */
 async function resume(){
  await pret();const l=[];let total=0;
  for(const r of await rayons().catch(()=>[]))for(const v of r.voix){const e=C.etatRayon(v,gardes);if(e.n){l.push({q:r,v,...e});total+=e.octets}}
  return{total,l:l.sort((a,b)=>b.octets-a.octets)}
 }
 /* Effacer une voix : d'après la voix dépliée, ou d'après la liste de ses morceaux. */
 async function effacer(nom,d){
  const cles=Array.isArray(d)?d:d.m.map(m=>m.cle);await suspendre(nom);telecharges.delete(nom);
  await relacher(cles);await oter(cles)
 }
 /* Tout effacer : les téléchargements en cours ou en attente s'arrêtent d'abord, pour que rien ne revienne après. */
 async function vider(){
  const l=[...telecharges.values()];for(const t of l)t.arret.abort();await Promise.all([relacher(),...l.map(t=>t.promesse)]);
  telecharges.clear();await pret();await oter([...gardes,...secours.keys()])
 }
 return{vider,insister,ancienne,present,get pret(){return pret()},gardes,flux,preparer,relacher,telecharger,suspendre,annuler,etat,fiche,fiches,gardee,parcourir,rayons,menage,accorder,resume,effacer,oter,telecharges,get pleine(){return pleine},get coupee(){return coupee},get plages(){return plages}}
}
return{creer,tiroir,FILE}
})();
if(typeof module==='object')module.exports=QasaidCache;
