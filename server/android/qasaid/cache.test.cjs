const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('./coeur.js'),Q=require('./cache.js'),ici=path.join(__dirname,'exemple'),faits=new Map,lire=f=>faits.get(f)||fs.readFileSync(path.join(ici,f));
const cat=C.catalogue(JSON.parse(lire('catalogue.json'))),q=cat.par.get('exemple-jardin'),f=C.fiche(JSON.parse(lire(q.fiche.fichier)),q),voix=id=>C.deplier(f.voix.find(v=>v.id===id));
const SITE='https://voix.exemple/',pause=ms=>new Promise(r=>setTimeout(r,ms));
/* Une voix longue, faite d'octets quelconques : seuls comptent ici les plages demandées, leur ordre et leur contrôle. */
function longue(n,taille){
 const tete=600,b=Buffer.alloc(tete+n*taille);for(let i=0;i<b.length;i++)b[i]=i*7+(i>>8)*13&255;
 const l=Array.from({length:n},(_,i)=>{const de=tete+i*taille;return[i*5000,taille,require('node:crypto').createHash('sha256').update(b.subarray(de,de+taille)).digest('hex').slice(0,32),i,1]});
 const v={id:'longue',nom:'Voix longue',style:'kurel',duree:n*5000,octets:b.length,depot:'turath-qasaid-audio',fichier:`voix/longue-${n}-${taille}.weba`,tete:b.subarray(0,tete).toString('base64'),reperes:l.map((_,i)=>[i*5000,i,1]),morceaux:l};
 faits.set(v.fichier,b);return C.deplier(v)
}
/* Un tiroir en mémoire, et un site joué : demandes partielles, coupures, fichier abîmé, serveur ancien. */
function tiroir(o={}){const m=new Map,g=new Map;return{m,g,cles:async()=>[...m.keys()],lire:async k=>m.get(k),ranger:async(k,b)=>{if(o.plein?.())throw Error('QuotaExceededError');m.set(k,b)},oter:async l=>l.forEach(k=>m.delete(k)),
 fiches:async()=>[...g.values()],fiche:async id=>g.get(id),rangerFiche:async x=>{if(o.plein?.()||o.sansFiche?.())throw Error('QuotaExceededError');g.set(x.f.id,structuredClone(x))},oterFiche:async id=>{g.delete(id)},
 rayons:async()=>[...g.values()].map(x=>structuredClone(C.rayon(x))),parcourir:async suite=>{for(const x of g.values())suite(structuredClone(x))}}}
function reseau({coupe=()=>false,abime=()=>false,partiel=true,refusePlage=false,lent=0,absent=()=>false,panne=()=>false,pas=4000}={}){
 const l=[];let ouvertes=0;const s={l,max:0,octets:0,demander:async(u,o={})=>{
  const nom=u.slice(SITE.length),plage=/^bytes=(\d+)-(\d+)$/.exec(o.headers?.Range||''),n=l.length;l.push({nom,a:plage?+plage[1]:0,b:plage?+plage[2]+1:null,priorite:o.priority,methode:o.method||'GET'});
  if(o.signal?.aborted)throw new DOMException('','AbortError');
  if(panne(n)||refusePlage&&plage)throw new TypeError('Failed to fetch');
  if(absent(nom))return new Response('',{status:404});
  let b=Buffer.from(lire(nom));if(abime(nom,n)){b=Buffer.from(b);b[b.length>>1]^=1;if(plage)b[+plage[1]+20]^=1}
  const x=plage&&partiel?b.subarray(+plage[1],+plage[2]+1):b;let k=0;ouvertes++;s.max=Math.max(s.max,ouvertes);let fini=false;const fermer=()=>{if(!fini){fini=true;ouvertes--}};
  return new Response(new ReadableStream({async pull(c){
   if(lent)await pause(lent);
   if(o.signal?.aborted){fermer();return c.error(new DOMException('','AbortError'))}
   if(coupe(n,k)){fermer();return c.error(new TypeError('coupé'))}
   if(k>=x.length){fermer();return c.close()}
   const u=x.subarray(k,k+pas);k+=u.length;s.octets+=u.length;c.enqueue(new Uint8Array(u))
  },cancel(){fermer()}},{highWaterMark:0}),{status:plage&&partiel?206:200})
 }};return s
}
const creer=(r,m=tiroir(),plus={})=>Object.assign(Q.creer({magasin:m,site:()=>SITE,demander:r.demander,attendre:async()=>{await pause(1)},...plus}),{m});
const boire=async(c,d,i,arret=new AbortController().signal,presse=false)=>{const l=[];for await(const u of c.flux(d,i,{arret,presse}))l.push(u);return Buffer.concat(l)};
const toucher=(c,d,i)=>boire(c,d,i,undefined,true),jusqua=async f=>{for(let k=0;k<4000&&!f();k++)await pause(1);a.ok(f(),String(f))};
const vrai=(d,i)=>lire(d.v.fichier).subarray(d.m[i].a,d.m[i].b);

/* La base de l'appareil, jouée en mémoire : juste ce que le vrai tiroir emploie. « plein » : elle ne prend plus rien, mais se lit et s'efface. */
function base(){
 const M=new Map,o={M,plein:false,lus:0},copie=structuredClone,dans=(z,k)=>!z||(z.haut===undefined||k<z.haut)&&(z.bas===undefined||k>=z.bas);
 const transaction=n=>{
  const m=M.get(n),avant=new Map(m),t={},l=[],cles=z=>[...m.keys()].sort().filter(k=>dans(z,k)),faire=f=>{const r={};l.push(()=>{r.result=f();r.onsuccess?.()});return r};
  t.objectStore=()=>({
   get:k=>faire(()=>{o.lus++;return copie(m.get(k))}),getAll:z=>faire(()=>cles(z).map(k=>copie(m.get(k)))),getAllKeys:()=>faire(()=>cles()),
   put:(x,k)=>faire(()=>{if(o.plein)throw Error('QuotaExceededError');m.set(k,copie(x))}),delete:k=>faire(()=>{m.delete(k)}),
   openCursor(z){const c=cles(z),r={},pas=()=>{const k=c.shift();r.result=k===undefined?null:{value:copie(m.get(k)),continue(){l.push(pas)}};r.onsuccess()};l.push(pas);return r}
  });
  setImmediate(()=>{try{while(l.length)l.shift()()}catch(e){M.set(n,avant);t.error=e;return t.onabort()}t.oncomplete()});return t
 };
 globalThis.IDBKeyRange={upperBound:haut=>({haut}),lowerBound:bas=>({bas})};
 globalThis.indexedDB={open(){const r={};setImmediate(()=>{r.result={createObjectStore:n=>M.set(n,new Map),transaction};if(!M.size)r.onupgradeneeded();r.onsuccess()});return r}};
 return o
}
test('le vrai tiroir : ce qu’une version d’avant y a laissé se voit et s’efface, même sur un appareil plein',async()=>{
 const b=base(),r=reseau();await Q.tiroir().cles();
 const jardin=f.voix.map(v=>C.deplier(v));b.M.get('fiches').set(f.id,{sha:q.fiche.sha256,f});for(const d of jardin.slice(0,2))d.m.forEach((m,i)=>b.M.get('morceaux').set(m.cle,new Uint8Array(vrai(d,i)).buffer));
 const poids=jardin[0].poids+jardin[1].poids;b.plein=true;
 const c=creer(r,Q.tiroir());a.deepEqual([(await c.resume()).total,(await c.resume()).l.map(x=>x.etat)],[poids,['prete','prete']],'les voix gardées se voient');
 a.deepEqual([...b.M.get('fiches').keys()],[f.id],'le résumé n’a pas pu s’écrire');
 await c.effacer(f.id+'/'+jardin[0].id,jardin[0]);a.equal((await c.resume()).total,jardin[1].poids);a.equal(b.M.get('morceaux').size,jardin[1].m.length,'la place est rendue');
 b.plein=false;const e=creer(r,Q.tiroir());a.equal((await e.resume()).total,jardin[1].poids);a.ok(b.M.get('fiches').has('~'+f.id),'il s’écrit dès que la place revient');
 b.lus=0;const g=creer(r,Q.tiroir());a.equal((await g.resume()).total,jardin[1].poids);a.equal(b.lus,0,'et le texte ne se relit plus');
 let n=0;await g.parcourir(x=>{n+=x.vers.length});a.equal(n,f.vers.length)
});
test('sur un appareil plein, une voix retirée du site s’en va quand même',async()=>{
 const b=base(),r=reseau();await Q.tiroir().cles();
 const jardin=f.voix.map(v=>C.deplier(v));b.M.get('fiches').set(f.id,{sha:q.fiche.sha256,f});for(const d of jardin.slice(0,2))d.m.forEach((m,i)=>b.M.get('morceaux').set(m.cle,new Uint8Array(vrai(d,i)).buffer));
 const reste={...q,voix:q.voix.filter(v=>v.id!==jardin[0].id)},moins={par:new Map([[q.id,reste]]),cachees:new Set},c=creer(r,Q.tiroir());b.plein=true;
 a.equal(await c.accorder(moins),1);a.equal(b.M.get('morceaux').size,jardin[1].m.length,'ses sons sont partis');a.ok(!(await c.gardee(f.id)).voix.some(v=>v.id===jardin[0].id),'et son nom');
 b.plein=false;const e=creer(r,Q.tiroir());a.equal(await e.accorder(moins),1);a.equal(b.M.get('fiches').get(f.id).f.voix.length,f.voix.length-1,'la fiche raccourcie se range au lancement suivant')
});
test('toucher un vers ne demande que ses octets, et le garde après contrôle',async()=>{
 const r=reseau(),c=creer(r),d=voix('voix-a');a.ok((await boire(c,d,5)).equals(vrai(d,5)));
 a.deepEqual(r.l.map(x=>[x.a,x.b,x.priorite]),[[d.m[5].a,d.m[5].b,'high']]);a.deepEqual([...c.m.m.keys()],[d.m[5].cle]);
 a.ok((await boire(c,d,5)).equals(vrai(d,5)));a.equal(r.l.length,1,'relu sur l’appareil');
 const autre=creer(r,c.m);a.ok((await boire(autre,d,5)).equals(vrai(d,5)));a.equal(r.l.length,1,'encore là après fermeture')
});
test('le son se lit au fil de son arrivée, et deux lecteurs ne font qu’une demande',async()=>{
 const r=reseau({lent:2,pas:1500}),c=creer(r),d=voix('voix-a');let premiers=0;
 const l=(async()=>{for await(const u of c.flux(d,2,{arret:new AbortController().signal})){if(!premiers)premiers=c.gardes.size===0?u.length:-1}})();
 const[,b]=await Promise.all([l,boire(c,d,2)]);a.equal(premiers,1500);a.ok(b.equals(vrai(d,2)));a.equal(r.l.length,1)
});
test('N+1 et N+2 se préparent en fond ; aller ailleurs les abandonne',async()=>{
 const r=reseau(),c=creer(r),d=voix('voix-a');await boire(c,d,0);await c.preparer(d,0);await pause(30);
 a.deepEqual(d.m.map(m=>c.gardes.has(m.cle)),[true,true,true,false,false,false,false,false]);a.equal(r.l.length,2);a.equal(r.l[1].priorite,'low');
 const s=reseau({lent:15}),e=creer(s);await boire(e,d,0);await e.preparer(d,0);await pause(8);await boire(e,d,6);await e.preparer(d,6);await pause(160);
 a.deepEqual(d.m.map(m=>e.gardes.has(m.cle)),[true,false,false,false,false,false,true,true])
});
test('ce qui est prévu ailleurs (le passage suivant du Fil) se demande sans que l’écoute en cours l’abandonne, ni l’inverse',async()=>{
 const r=reseau({lent:8}),c=creer(r),d=voix('voix-a'),e1=voix('groupe-3'),la=(x,i)=>c.gardes.has(x.m[i].cle);
 await boire(c,d,0);await c.preparer(d,0);await c.preparer(e1,3,1,true);await pause(4);await c.preparer(d,1);await jusqua(()=>la(e1,3)&&la(d,1)&&la(d,2)&&la(d,3));
 a.ok(r.l.filter(x=>x.nom===e1.v.fichier).every(x=>x.priorite==='low'),'jamais avant ce que l’on écoute');
 // Un autre choix remplace le premier ; ce que l'on écoute n'en sait rien.
 const s=reseau({lent:15}),g=creer(s);await boire(g,d,0);await g.preparer(d,0);await g.preparer(e1,3,1,true);await pause(4);await g.preparer(e1,6,1,true);await jusqua(()=>[d.m[1],d.m[2],e1.m[6],e1.m[7]].every(m=>g.gardes.has(m.cle)));
 a.ok(!g.gardes.has(e1.m[3].cle)&&!g.gardes.has(e1.m[4].cle));
 // Un site qui ne donne que le fichier entier : rien ne se demande d'avance.
 const t=reseau({partiel:false}),h=creer(t);for(const i of [0,1])await boire(h,d,i);await pause(60);const n=t.l.length;a.equal(h.plages,false);await h.preparer(e1,3,1,true);await pause(30);a.equal(t.l.length,n)
});
test('le vers touché part toujours avant ceux qui le suivent',async()=>{
 const r=reseau({lent:2}),c=creer(r),d=voix('voix-a'),p=c.preparer(d,3),l=boire(c,d,3);await p;a.ok((await l).equals(vrai(d,3)));await pause(60);
 a.deepEqual(r.l.map(x=>[x.a,x.b,x.priorite]),[[d.m[3].a,d.m[3].b,'high'],[d.m[4].a,d.m[5].b,'low']])
});
test('mettre un téléchargement en pause ne coupe pas le vers que l’on écoute',async()=>{
 const r=reseau({lent:3,pas:1000}),c=creer(r),d=voix('voix-a'),t=c.telecharger('x',d);await pause(8);
 const l=[];let arrete=false;for await(const u of c.flux(d,1,{arret:new AbortController().signal})){l.push(u);if(!arrete){arrete=true;c.suspendre('x')}}
 a.equal(await t,false);a.equal(c.etat('x',d).file,'pause');a.ok(Buffer.concat(l).equals(vrai(d,1)),'le vers entier, sans octet en double')
});
test('quitter le vers demandé arrête sa demande',async()=>{
 const r=reseau({lent:10,pas:1000}),c=creer(r),d=voix('voix-a'),x=new AbortController,p=boire(c,d,1,x.signal);await pause(25);x.abort();
 await a.rejects(p,{name:'AbortError'});const n=r.octets;await pause(40);a.ok(r.octets-n<=1000);a.equal(c.gardes.size,0)
});
test('une voix entière : trois demandes au plus, rien deux fois, prête hors-ligne',async()=>{
 const r=reseau({lent:1}),c=creer(r,undefined,{}),d=voix('groupe-2');C.lots(d,new Set);await boire(c,d,3);const p=c.telecharger('x',d);
 a.equal(c.etat('x',d).etat,'en-cours');a.equal(await p,true);const e=c.etat('x',d);a.deepEqual([e.etat,e.pour,e.file],['prete',100,'']);a.ok(r.max<=3,'demandes ensemble : '+r.max);
 a.equal(r.octets,d.poids);const n=r.l.length;await c.telecharger('x',d);a.equal(r.l.length,n,'plus rien à demander');
 for(let i=0;i<d.m.length;i++)a.ok((await boire(c,d,i)).equals(vrai(d,i)))
});
test('une coupure reprend au dernier octet reçu',async()=>{
 const r=reseau({pas:1000,coupe:(n,k)=>n<3&&k>=2000}),c=creer(r),d=voix('voix-b');a.ok((await boire(c,d,4)).equals(vrai(d,4)));
 a.deepEqual(r.l.slice(0,4).map(x=>x.a-d.m[4].a),[0,2000,4000,6000]);a.equal(r.octets,d.m[4].octets)
});
test('pause, puis reprise sur les seules tranches manquantes ; annuler rend la place',async()=>{
 const m=tiroir(),r=reseau({lent:4,pas:3000}),c=creer(r,m),d=voix('groupe-2');await boire(c,d,0);const avant=[...m.m.keys()];
 const p=c.telecharger('x',d);while(c.gardes.size<6)await pause(2);await c.suspendre('x');a.equal(await p,false);
 let e=c.etat('x',d);a.deepEqual([e.etat,e.file],['partielle','pause']);const garde=e.octets;
 const s=reseau(),c2=creer(s,m);a.equal(await c2.telecharger('x',d),true);a.equal(s.octets,d.poids-garde);a.equal(c2.etat('x',d).etat,'prete');
 const m3=tiroir(),c3=creer(reseau({lent:4}),m3);await boire(c3,d,0);const p3=c3.telecharger('x',d);while(c3.gardes.size<5)await pause(2);await c3.annuler('x');a.equal(await p3,false);a.deepEqual([...m3.m.keys()],avant);a.equal(c3.etat('x',d).file,'')
});
test('plusieurs voix demandées : une à la fois, dans l’ordre, et l’on peut quitter la file',async()=>{
 const r=reseau({lent:3}),c=creer(r),A=voix('voix-a'),B=voix('voix-b'),G=voix('groupe-1');const l=['A','B','G'].map((n,i)=>c.telecharger(n,[A,B,G][i]));
 a.deepEqual(['A','B','G'].map((n,i)=>c.etat(n,[A,B,G][i]).file),['en-cours','attente','attente']);await c.suspendre('B');a.equal(await l[1],false);a.equal(c.etat('B',B).file,'pause');
 a.equal(await l[0],true);await pause(5);a.equal(c.etat('G',G).file,'en-cours');const encore=c.telecharger('B',B);a.equal(c.etat('B',B).file,'attente');
 a.deepEqual(await Promise.all([l[2],encore]),[true,true]);a.ok(r.max<=3,'demandes ensemble : '+r.max);a.ok([A,B,G].every((d,i)=>c.etat('ABG'[i],d).etat==='prete'))
});
test('rien d’abîmé n’est gardé ni rendu comme entier',async()=>{
 const d=voix('voix-a');let c=creer(reseau({abime:()=>true}));await a.rejects(boire(c,d,1),/faux/);a.equal(c.gardes.size,0);a.equal(await c.telecharger('x',d),false);a.deepEqual([c.etat('x',d).file,c.etat('x',d).erreur,c.m.m.size],['arret','faux',0]);
 c=creer(reseau({abime:(nom,n)=>n===0}));await a.rejects(boire(c,d,1),/faux/);a.ok((await boire(c,d,1)).equals(vrai(d,1)));
 c=creer(reseau({absent:()=>true}));await a.rejects(boire(c,d,1),/absent/)
});
test('un site qui envoie toujours le fichier entier : rien ne se perd au passage, et il n’est pas relu à chaque vers',async()=>{
 const d=voix('voix-a'),r=reseau({partiel:false}),c=creer(r);a.ok((await boire(c,d,3)).equals(vrai(d,3)));a.deepEqual(d.m.map(m=>c.gardes.has(m.cle)),[true,true,true,true,false,false,false,false]);
 for(const i of [0,1,2])a.ok(Buffer.from(c.m.m.get(d.m[i].cle)).equals(vrai(d,i)));
 for(let i=4;i<d.m.length;i++){await c.preparer(d,i);a.ok((await toucher(c,d,i)).equals(vrai(d,i)))}
 a.equal(c.plages,false);a.ok(r.l.length<=4,'demandes : '+r.l.length)
});
test('un navigateur trop ancien pour les demandes partielles : le fichier vient en entier, une seule fois, pour l’écoute comme pour le téléchargement',async()=>{
 for(const ensemble of [false,true]){
  const d=voix('voix-a'),tout=lire(d.v.fichier).length,r=reseau({refusePlage:true,partiel:false,lent:1}),c=creer(r),t=ensemble&&c.telecharger('x',d);
  c.preparer(d,2);a.ok((await toucher(c,d,2)).equals(vrai(d,2)));a.equal(c.plages,false);if(t)a.equal(await t,true);
  for(let i=3;i<d.m.length;i++){await c.preparer(d,i);a.ok((await toucher(c,d,i)).equals(vrai(d,i)))}
  a.equal(await c.telecharger('x',d),true);a.equal(c.etat('x',d).etat,'prete');
  // Trois essais partiels, deux regards sur le site, et un seul fichier.
  const entieres=r.l.filter(x=>x.b===null);a.ok(entieres.every(x=>x.methode==='GET'));a.equal(entieres.length,3,`ensemble ${ensemble}`);a.ok(r.octets<=tout+8000,`${r.octets} octets reçus pour un fichier de ${tout}`)
 }
});
test('une longue coupure n’est pas prise pour un vieux navigateur : au retour du réseau, seuls les octets du vers sont demandés',async()=>{
 for(const duree of [2,3,5,9]){
  let r=reseau({panne:n=>n<duree}),c=creer(r);const d=voix('voix-a');a.ok((await toucher(c,d,6)).equals(vrai(d,6)));
  a.equal(c.plages,true,'coupure de '+duree);a.ok(r.octets<=d.m[6].octets,r.octets+' octets');
  // Le site a déjà répondu par morceaux : aucune coupure ne le fait plus oublier, même quand seules les demandes partielles échouent un moment.
  r=reseau();let mauvais=false;const site={demander:(u,o)=>{if(mauvais&&o.headers?.Range)return Promise.reject(new TypeError('Failed to fetch'));return r.demander(u,o)}};
  c=creer(site);await toucher(c,d,0);mauvais=true;const p=toucher(c,d,5);await pause(40);mauvais=false;a.ok((await p).equals(vrai(d,5)));a.equal(c.plages,true);a.equal(r.l.filter(x=>x.b===null).length,0)
 }
});
test('mettre en pause pendant que l’on regarde si le site répond : l’arrêt est immédiat',async()=>{
 const d=voix('voix-a');let vus=0;
 const site={demander:(u,o)=>o.headers?.Range?Promise.reject(new TypeError('Failed to fetch')):(vus++,new Promise((_,non)=>o.signal?.addEventListener('abort',()=>non(new DOMException('','AbortError')))))};
 // Comme dans l'application, l'attente avant un nouvel essai guette un arrêt à venir, pas un arrêt déjà fait.
 const attendre=(ms,arret)=>new Promise(ok=>{const t=setTimeout(ok,ms);arret.addEventListener('abort',()=>{clearTimeout(t);ok()})}),c=creer(site,undefined,{attendre});
 const t=c.telecharger('x',d);await jusqua(()=>vus);a.equal(await Promise.race([c.suspendre('x').then(()=>t),pause(300)]),false);a.equal(c.etat('x',d).file,'pause')
});
test('un vers touché pendant un téléchargement n’attend pas son tour, et les deux suivants non plus',async()=>{
 const d=voix('voix-a'),r=reseau({lent:4,pas:1200}),c=creer(r),t=c.telecharger('x',d);await jusqua(()=>r.octets>1200);
 a.equal(r.l.length,1,'une seule demande apporte tout');c.preparer(d,6);a.ok((await toucher(c,d,6)).equals(vrai(d,6)));
 a.deepEqual([r.l[1].a,r.l[1].b,r.l[1].priorite],[d.m[6].a,d.m[6].b,'high']);a.ok(!c.gardes.has(d.m[4].cle),'servi avant ce qui le précédait');
 a.equal(await t,true);a.equal(c.etat('x',d).etat,'prete');
 const s=reseau({lent:4,pas:1200}),e=creer(s),u=e.telecharger('x',d);await jusqua(()=>s.octets>1200);await e.preparer(d,4);
 a.deepEqual(s.l.slice(1).map(x=>[x.a,x.b,x.priorite]),[[d.m[4].a,d.m[4].b,'high'],[d.m[5].a,d.m[6].b,'low']],'le vers voulu, puis N+1 et N+2, se demandent à part');a.equal(await u,true)
});
test('le vers touché passe devant même quand rien n’a été préparé avant lui',async()=>{
 const d=longue(40,20000),r=reseau({lent:2,pas:10000}),c=creer(r),t=c.telecharger('x',d);await jusqua(()=>r.octets>20000);
 a.ok((await toucher(c,d,17)).equals(vrai(d,17)));a.ok(r.l.some(x=>x.a===d.m[17].a&&x.b===d.m[17].b&&x.priorite==='high'));a.ok(!c.gardes.has(d.m[15].cle),'servi avant ce qui le précède');a.equal(await t,true)
});
test('une voix longue, quand le fichier ne vient qu’en entier : un seul passage, même en écoutant pendant qu’elle se télécharge',async()=>{
 for(const ecoute of [false,true]){
  const d=longue(40,20000),tout=lire(d.v.fichier).length,r=reseau({refusePlage:true,partiel:false,pas:40000}),c=creer(r),t=c.telecharger('x',d);
  if(ecoute)for(const i of [3,30]){await c.preparer(d,i);a.ok((await toucher(c,d,i)).equals(vrai(d,i)))}
  a.equal(await t,true);a.ok(r.octets<=tout+200000,`${ecoute} : ${r.octets} octets pour un fichier de ${tout}`)
 }
});
test('celui qui attend un vers le reçoit d’où il arrive d’abord',async()=>{
 const d=voix('voix-a'),r=reseau({lent:6,pas:900}),c=creer(r),t=c.telecharger('x',d);await jusqua(()=>r.octets>900);
 const lu=boire(c,d,6);await pause(5);await c.preparer(d,5);a.ok((await lu).equals(vrai(d,6)));a.ok(!c.gardes.has(d.m[4].cle),'le vers est arrivé avant ceux qui le précèdent');a.equal(await t,true)
});
test('toucher encore, ou « lecture », réveille tout de suite une demande endormie',async()=>{
 for(const geste of ['toucher','insister']){
  let panne=true;const d=voix('voix-a'),r=reseau({panne:()=>panne}),c=creer(r,undefined,{attendre:(ms,arret)=>new Promise(ok=>arret.addEventListener('abort',ok))});
  const p=toucher(c,d,3);await jusqua(()=>r.l.length===1);await pause(20);a.equal(r.l.length,1,'elle dort');panne=false;
  if(geste==='toucher')a.ok((await toucher(c,d,3)).equals(vrai(d,3)));else c.insister();a.ok((await p).equals(vrai(d,3)))
 }
});
test('écouter partout pendant un téléchargement ne l’arrête jamais',async()=>{
 for(let graine=1;graine<=25;graine++){
  let x=graine;const n=k=>(x=x*1103515245+12345&0x7fffffff)%k,d=voix('groupe-2'),r=reseau({lent:1,pas:2500}),c=creer(r),t=c.telecharger('x',d),l=[];
  for(let k=0;k<12;k++){const i=n(d.m.length);c.preparer(d,i);l.push(toucher(c,d,i).then(b=>a.ok(b.equals(vrai(d,i)))));await pause(n(6))}
  a.equal(await t,true,'graine '+graine+' : '+c.etat('x',d).erreur);await Promise.all(l);a.equal(c.etat('x',d).etat,'prete');a.ok(r.max<=6)
 }
});
test('annuler un téléchargement laisse ce qui a été écouté pendant ce temps, de quelque façon que ce soit arrivé',async()=>{
 const d=longue(40,20000),r=reseau({lent:2,pas:5000}),c=creer(r),t=c.telecharger('x',d);await jusqua(()=>c.gardes.has(d.m[1].cle));
 await toucher(c,d,1);  // déjà là, apporté par le téléchargement
 await jusqua(()=>r.octets%20000>5000);const ici=d.m.findIndex(m=>!c.gardes.has(m.cle)),avant=r.l.length;await toucher(c,d,ici);a.equal(r.l.length,avant,'il était en train d’arriver');
 await toucher(c,d,ici+4);a.equal(r.l.length,avant+1,'demandé à part');await jusqua(()=>c.gardes.has(d.m[ici+6].cle));  // puis le téléchargement repasse dessus
 await c.annuler('x');a.equal(await t,false);a.deepEqual([...c.m.m.keys()].sort(),[1,ici,ici+4].map(i=>d.m[i].cle).sort())
});
test('« Tout effacer » arrête d’abord ce qui se télécharge et ce qui attend son tour : rien ne revient',async()=>{
 const r=reseau({lent:3}),c=creer(r),A=voix('voix-a'),B=voix('voix-b'),l=[c.telecharger('A',A),c.telecharger('B',B)];await c.preparer(B,0);await jusqua(()=>c.gardes.size>1);await c.vider();
 a.deepEqual(await Promise.all(l),[false,false]);await pause(60);a.deepEqual([c.gardes.size,c.m.m.size,c.etat('A',A).file,c.etat('B',B).file],[0,0,'','']);
 await c.preparer(A,0);const p=c.effacer('A',A);await p;await pause(40);a.equal(c.m.m.size,0)
});
test('appareil plein : on écoute encore, sans tout redemander ; le téléchargement s’arrête et le dit',async()=>{
 let plein=true;const r=reseau(),c=creer(r,tiroir({plein:()=>plein})),d=voix('voix-a');a.ok((await boire(c,d,0)).equals(vrai(d,0)));a.equal(c.gardes.size,0);a.equal(c.pleine,true);
 await c.preparer(d,0);await pause(20);const n=r.l.length;for(const i of [0,1,2,0]){await c.preparer(d,0);a.ok((await toucher(c,d,i)).equals(vrai(d,i)))}a.equal(r.l.length,n,'relu en mémoire');
 plein=false;await boire(c,d,1);await pause(5);a.deepEqual([...c.m.m.keys()],[d.m[1].cle],'la place est revenue');await c.effacer('x',d);plein=true;
 a.equal(await c.telecharger('x',d),false);a.equal(c.etat('x',d).erreur,'place');plein=false;a.equal(await c.telecharger('x',d),true)
});
test('la fiche : gardée, remise à jour, encore là sans Internet',async()=>{
 const m=tiroir(),r=reseau(),c=creer(r,m);a.equal((await c.fiche(q)).titre,f.titre);await c.fiche(q);a.equal(r.l.length,1);
 const plusTard={...q,fiche:{...q.fiche,sha256:'0'.repeat(64),fichier:'qasaid/exemple-jardin-00000000.json'}},mort=creer({demander:async()=>{throw new TypeError('hors ligne')}},m);
 const vieille=await mort.fiche(plusTard);a.deepEqual([vieille.titre,mort.ancienne(vieille)],[f.titre,true],'l’ancienne sert encore, et se dit ancienne');await a.rejects(mort.fiche(cat.par.get('exemple-barque')),/réseau/);
 a.equal(c.ancienne(await c.fiche(q)),false);a.ok(C.fiche(vieille),'elle reste valable')
});
test('une voix republiée pendant son téléchargement : il s’arrête, et dit que le fichier n’est plus là',async()=>{
 const m=tiroir(),d=voix('voix-a'),c=creer(reseau({lent:3}),m);await c.fiche(q);const t=c.telecharger('x',d);await jusqua(()=>c.gardes.size>1);
 const g=m.g.get(q.id),neuve=structuredClone(g);for(const v of neuve.f.voix)if(v.id==='voix-a'){v.sha256='1'.repeat(64);v.fichier='voix/exemple-jardin-voix-a-11111111.weba';for(const x of v.morceaux)x[2]='2'+x[2].slice(1)}
 m.g.set(q.id,neuve);await c.menage();a.equal(await t,false);a.deepEqual([c.telecharges.size,m.m.size],[0,0])
});
test('une voix retirée du catalogue s’en va de l’appareil, les autres restent',async()=>{
 const m=tiroir(),c=creer(reseau(),m),A=voix('voix-a'),B=voix('voix-b');await c.fiche(q);await c.telecharger('A',A);await c.telecharger('B',B);
 await c.accorder({par:new Map([[q.id,q]])});a.equal(m.m.size,A.m.length+B.m.length,'rien ne bouge si rien n’est retiré');
 await c.accorder({par:new Map([[q.id,{...q,voix:q.voix.filter(v=>v.id!=='voix-a')}]])});
 a.deepEqual([...m.m.keys()].sort(),B.m.map(x=>x.cle).sort());a.deepEqual((await c.fiches())[0].voix.map(v=>v.id),f.voix.map(v=>v.id).filter(v=>v!=='voix-a'));
 a.deepEqual((await c.resume()).l.map(x=>x.v.id),['voix-b'])
});
test('place occupée, voix effacée, morceaux devenus inutiles',async()=>{
 const m=tiroir(),c=creer(reseau(),m),A=voix('voix-a'),B=voix('voix-b');await c.fiche(q);await c.telecharger('A',A);await boire(c,B,0);
 let r=await c.resume();a.equal(r.total,A.poids+B.m[0].octets);a.deepEqual(r.l.map(x=>[x.v.id,x.etat]),[['voix-a','prete'],['voix-b','partielle']]);
 await c.effacer('A',A);r=await c.resume();a.deepEqual(r.l.map(x=>x.v.id),['voix-b']);a.equal(m.m.size,1);
 m.m.set('f'.repeat(32),new ArrayBuffer(4));const c2=creer(reseau(),m);await c2.menage();a.deepEqual([...m.m.keys()],[B.m[0].cle]);
 await c2.accorder({par:new Map([['exemple-jardin',q]])});a.equal(m.m.size,1);await c2.accorder({par:new Map});a.equal(m.m.size+m.g.size,0)
});
test('appareil plein à la première ouverture : le texte attend sa place, et une voix ne se dit prête qu’avec lui',async()=>{
 let plein=true;const m=tiroir({plein:()=>plein}),c=creer(reseau(),m),d=voix('voix-a');
 a.equal((await c.fiche(q)).titre,f.titre);a.equal(m.g.size,0,'pas de place pour le texte');
 a.equal(await c.telecharger('x',d),false);a.equal(c.etat('x',d).erreur,'place');
 plein=false;a.equal(await c.telecharger('x',d),true);a.equal(m.g.size,1,'rangé avec la voix');
 const mort=creer({demander:async()=>{throw new TypeError('hors ligne')}},m);a.equal((await mort.fiche(q)).titre,f.titre,'la qaṣîda s’ouvre sans Internet');
 // Les sons trouvent leur place, le texte toujours pas : la voix s'arrête sur « plus de place », au lieu de se dire prête sans lui.
 let refus=true;const m2=tiroir({sansFiche:()=>refus}),c2=creer(reseau(),m2);await c2.fiche(q);
 a.equal(await c2.telecharger('x',d),false);a.equal(c2.etat('x',d).erreur,'place');a.deepEqual([m2.m.size,m2.g.size],[d.m.length,0]);
 a.deepEqual([c2.etat('x',d).etat,c2.etat('x',d).pour],['partielle',99],'pas prête sans son texte');
 refus=false;a.equal(await c2.telecharger('x',d),true);a.equal(m2.g.size,1);a.deepEqual([c2.etat('x',d).etat,c2.etat('x',d).pour],['prete',100])
});
test('appareil plein à la première ouverture : la place revenue, réécouter range aussi le texte',async()=>{
 let plein=true;const m=tiroir({plein:()=>plein}),r=reseau(),c=creer(r,m),d=voix('voix-a');await c.fiche(q);
 for(const x of d.m)await boire(c,d,x.i);a.deepEqual([m.m.size,m.g.size,c.pleine],[0,0,true]);const n=r.l.length;
 plein=false;for(const x of d.m)await boire(c,d,x.i);await jusqua(()=>m.m.size===d.m.length&&m.g.size===1);a.equal(r.l.length,n,'rien n’est redemandé');
 a.equal(c.etat('x',d).etat,'prete');
 const mort=creer({demander:async()=>{throw new TypeError('hors ligne')}},m);a.equal((await mort.fiche(q)).titre,f.titre,'la qaṣîda s’ouvre sans Internet')
});
test('un texte qui attend sa place compte pour le ménage, et se range dès qu’un morceau a pu l’être',async()=>{
 let refus=true;const m=tiroir({sansFiche:()=>refus}),c=creer(reseau(),m),d=voix('voix-a');await c.fiche(q);
 await boire(c,d,0);await pause(5);a.deepEqual([m.m.size,m.g.size],[1,0]);
 await c.menage();a.equal(m.m.size,1,'ses morceaux ne sont pas pris pour des restes');
 refus=false;await boire(c,d,1);await jusqua(()=>m.g.size===1);await c.menage();a.equal(m.m.size,2)
});
test('le ménage n’efface rien quand la liste des textes ne se lit pas',async()=>{
 const m=tiroir(),c=creer(reseau(),m),d=voix('voix-a'),perdu='f'.repeat(32);await c.fiche(q);await c.telecharger('x',d);
 m.m.set(perdu,new ArrayBuffer(4));const c2=creer(reseau(),m);  // un morceau qu'aucun texte ne connaît : un ménage qui sait le rend
 const liste=m.rayons;m.rayons=async()=>{throw Error('base perdue')};await c2.menage();a.equal(m.m.size,d.m.length+1);a.deepEqual((await c2.resume()).l,[]);
 m.rayons=liste;await c2.menage();a.equal(m.m.size,d.m.length);a.equal(m.m.has(perdu),false)
});
test('ce qui est gardé se connaît sans relire les textes, et la réserve ne s’ouvre qu’au premier besoin',async()=>{
 const m=tiroir(),lues={cles:0,fiches:0};
 for(const k of ['cles','fiches']){const f=m[k];m[k]=async(...x)=>{lues[k]++;return f(...x)}}
 const c=creer(reseau(),m),A=voix('voix-a'),B=voix('voix-b');
 await pause(5);a.deepEqual(lues,{cles:0,fiches:0},'rien n’est lu tant que rien n’est demandé');
 await c.fiche(q);await c.telecharger('A',A);await boire(c,B,0);
 // L'état de chaque voix, la place occupée, le ménage et l'accord avec le catalogue : sans relire un seul texte.
 const [r]=await c.rayons();a.deepEqual([r.id,r.titre,r.sha,r.voix.map(v=>v.id)],[q.id,f.titre,q.fiche.sha256,f.voix.map(v=>v.id)]);
 const de=id=>r.voix.find(v=>v.id===id);a.deepEqual(['voix-a','voix-b'].map(id=>C.etatRayon(de(id),c.gardes).etat),['prete','partielle']);
 await c.resume();await c.menage();await c.accorder({par:new Map([[q.id,q]])});a.equal(lues.fiches,0);a.equal(lues.cles,1);
 // Un texte se relit seul, quand on en a besoin ; tous, l'un après l'autre, pour qui y cherche un mot.
 a.deepEqual((await c.gardee(q.id)).vers,f.vers);a.equal(await c.gardee('inconnue'),null);
 const vus=[];await c.parcourir(x=>vus.push(x.id));a.deepEqual(vus,[q.id]);
 // Une ligne que cette application ne sait pas lire n'est pas une ligne retirée : rien de ce qui en est gardé ne s'en va.
 const avant=m.m.size;await c.accorder({par:new Map,cachees:new Set([q.id])});a.equal(m.m.size,avant);a.equal(m.g.size,1);
 // Effacer une voix d'après son résumé.
 await c.effacer('A',C.clesRayon(de('voix-a')));a.deepEqual((await c.resume()).l.map(x=>[x.v.id,x.q.id,x.etat]),[['voix-b',q.id,'partielle']]);
 await c.accorder({par:new Map,cachees:new Set});a.equal(m.m.size+m.g.size,0);a.deepEqual(await c.rayons(),[])
});
test('une voix retirée puis remise telle quelle revient dans le texte gardé',async()=>{
 const m=tiroir(),r=reseau(),c=creer(r,m),toutes=f.voix.map(v=>v.id);await c.fiche(q);
 await c.accorder({par:new Map([[q.id,{...q,voix:q.voix.filter(v=>v.id!=='voix-a')}]])});a.deepEqual((await c.fiches())[0].voix.map(v=>v.id),toutes.filter(v=>v!=='voix-a'));
 a.deepEqual((await c.fiche(q)).voix.map(v=>v.id),toutes);a.equal(r.l.length,2,'le texte est redemandé');
 await c.fiche(q);a.equal(r.l.length,2,'puis il sert de nouveau tel quel')
});
test('une coupure ne se dit plus quand plus rien n’est demandé',async()=>{
 const c=creer(reseau({panne:()=>true})),d=voix('voix-a'),arret=new AbortController,l=boire(c,d,0,arret.signal).then(()=>'reçu',e=>e.name);
 await jusqua(()=>c.coupee);arret.abort();a.equal(await l,'AbortError');await jusqua(()=>!c.coupee)
});
