const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('./coeur.js'),Q=require('./cache.js'),ici=path.join(__dirname,'exemple'),lire=f=>fs.readFileSync(path.join(ici,f));
const cat=C.catalogue(JSON.parse(lire('catalogue.json'))),q=cat.par.get('exemple-jardin'),f=C.fiche(JSON.parse(lire(q.fiche.fichier)),q),voix=id=>C.deplier(f.voix.find(v=>v.id===id));
const SITE='https://voix.exemple/',pause=ms=>new Promise(r=>setTimeout(r,ms));
/* Un tiroir en mémoire, et un site joué : demandes partielles, coupures, fichier abîmé, serveur ancien. */
function tiroir(o={}){const m=new Map,g=new Map;return{m,g,cles:async()=>[...m.keys()],lire:async k=>m.get(k),ranger:async(k,b)=>{if(o.plein?.())throw Error('QuotaExceededError');m.set(k,b)},oter:async l=>l.forEach(k=>m.delete(k)),
 fiches:async()=>[...g.values()],fiche:async id=>g.get(id),rangerFiche:async x=>{g.set(x.f.id,structuredClone(x))},oterFiche:async id=>{g.delete(id)}}}
function reseau({coupe=()=>false,abime=()=>false,partiel=true,refusePlage=false,lent=0,absent=()=>false,pas=4000}={}){
 const l=[];let ouvertes=0;const s={l,max:0,octets:0,demander:async(u,o={})=>{
  const nom=u.slice(SITE.length),plage=/^bytes=(\d+)-(\d+)$/.exec(o.headers?.Range||''),n=l.length;l.push({nom,a:plage?+plage[1]:0,b:plage?+plage[2]+1:null,priorite:o.priority,methode:o.method||'GET'});
  if(o.signal?.aborted)throw new DOMException('','AbortError');
  if(refusePlage&&plage)throw new TypeError('Failed to fetch');
  if(o.method==='HEAD')return new Response(null,{status:200});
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
const boire=async(c,d,i,arret=new AbortController().signal)=>{const l=[];for await(const u of c.flux(d,i,{arret}))l.push(u);return Buffer.concat(l)};
const vrai=(d,i)=>lire(d.v.fichier).subarray(d.m[i].a,d.m[i].b);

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
test('un serveur ou un navigateur sans demande partielle : le fichier entier sert, et rien ne se perd au passage',async()=>{
 const d=voix('voix-a');let r=reseau({partiel:false}),c=creer(r);a.ok((await boire(c,d,3)).equals(vrai(d,3)));a.deepEqual(d.m.map(m=>c.gardes.has(m.cle)),[true,true,true,true,false,false,false,false]);
 for(const i of [0,1,2])a.ok(Buffer.from(c.m.m.get(d.m[i].cle)).equals(vrai(d,i)));
 r=reseau({refusePlage:true,partiel:false});c=creer(r);a.ok((await boire(c,d,2)).equals(vrai(d,2)));a.equal(c.plages,false);a.equal(r.l.filter(x=>x.b).length,2);a.equal(await c.telecharger('x',d),true)
});
test('appareil plein : on écoute encore, le téléchargement s’arrête et le dit',async()=>{
 let plein=true;const c=creer(reseau(),tiroir({plein:()=>plein})),d=voix('voix-a');a.ok((await boire(c,d,0)).equals(vrai(d,0)));a.equal(c.gardes.size,0);a.equal(c.pleine,true);
 a.equal(await c.telecharger('x',d),false);a.equal(c.etat('x',d).erreur,'place');plein=false;a.equal(await c.telecharger('x',d),true)
});
test('la fiche : gardée, remise à jour, encore là sans Internet',async()=>{
 const m=tiroir(),r=reseau(),c=creer(r,m);a.equal((await c.fiche(q)).titre,f.titre);await c.fiche(q);a.equal(r.l.length,1);
 const plusTard={...q,fiche:{...q.fiche,sha256:'0'.repeat(64),fichier:'qasaid/exemple-jardin-00000000.json'}},mort=creer({demander:async()=>{throw new TypeError('hors ligne')}},m);
 a.equal((await mort.fiche(plusTard)).titre,f.titre,'l’ancienne sert encore');await a.rejects(mort.fiche(cat.par.get('exemple-barque')),/réseau/)
});
test('place occupée, voix effacée, morceaux devenus inutiles',async()=>{
 const m=tiroir(),c=creer(reseau(),m),A=voix('voix-a'),B=voix('voix-b');await c.fiche(q);await c.telecharger('A',A);await boire(c,B,0);
 let r=await c.resume();a.equal(r.total,A.poids+B.m[0].octets);a.deepEqual(r.l.map(x=>[x.v.id,x.etat]),[['voix-a','prete'],['voix-b','partielle']]);
 await c.effacer('A',A);r=await c.resume();a.deepEqual(r.l.map(x=>x.v.id),['voix-b']);a.equal(m.m.size,1);
 m.m.set('f'.repeat(32),new ArrayBuffer(4));const c2=creer(reseau(),m);await c2.menage();a.deepEqual([...m.m.keys()],[B.m[0].cle]);
 await c2.accorder({par:new Map([['exemple-jardin',q]])});a.equal(m.m.size,1);await c2.accorder({par:new Map});a.equal(m.m.size+m.g.size,0)
});
