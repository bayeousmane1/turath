const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./engine.js');globalThis.WirdEngine=C;const L=require('./library.js');
const steps=[{name:'A',n:3,ar:'نص'},{name:'B',n:1,ph:'test',warn:'check first'}];
const example={title:'Test',group:'QA',source:'Fiche de test',modes:['pair'],steps};
test('A step never advances or exceeds its own target, including repeated taps',()=>{
 let s=C.create(steps);assert.throws(()=>C.change(s,steps,'next'));
 for(let i=0;i<200;i++)s=C.change(s,steps,'inc');
 assert.deepEqual(s.counts,[3,0]);assert.equal(s.at,0);
 assert.equal(C.change(s,steps,'dec').counts[0],2);assert.throws(()=>C.change(s,steps,'adjust',4));
});
test('Warn before counting, even when adjusting. Completion is separate and reversible.',()=>{
 let s=C.create(steps);const act=(k,v)=>s=C.change(s,steps,k,v,122);
 act('goto',1);assert.throws(()=>act('inc'));assert.throws(()=>act('adjust',1));
 act('ack');act('inc');assert.throws(()=>act('finish'));
 assert.equal(C.summary(s,steps).first,0);act('goto',0);act('adjust',3);
 assert.equal(s.done,0);act('finish');assert.equal(s.done,122);
 assert.throws(()=>act('dec'));act('reopen');act('dec');assert.equal(s.done,0);
 assert.deepEqual(JSON.parse(JSON.stringify(s)).counts,[2,1]);
});
test('Local dates survive leap year, daylight saving time and Monday navigation',()=>{
 for(const a of ['2024-02-29','2026-03-29','2026-10-25','2027-01-01'])assert.equal(C.add(C.add(a,1),-1),a);
 assert.equal(C.monday('2027-01-01'),'2026-12-28');assert.equal(C.date('2025-02-29'),false);
});
test('No pending days before activation or across another schedule or book',()=>{
 const p={a:[{since:'2026-01-02',mode:'pair'},{since:'2026-01-04',mode:'combined'}]},h={'a:2026-01-02:am':{done:1}};
 const v=C.days('a',p,h,'2026-01-01','2026-01-04');
 assert.deepEqual(v.map(x=>x.slot),['am','pm','am','pm','noon','sunset','isha']);assert.equal(v.filter(x=>x.entry).length,1);
 assert.equal(C.days('b',p,h,'2026-01-01','2026-01-04').length,0);
 assert.deepEqual(C.slots('friday','2026-01-02'),['fri']);assert.deepEqual(C.slots('friday','2026-01-03'),[]);
});
test('Import is versioned, bounded, and excludes personal state and foreign links',async()=>{
 const p=await C.pack([{...example,done:123,entries:['secret'],url:'https://example.invalid'}]),text=JSON.stringify(p);
 const [b]=await C.unpack(text);assert(!text.includes('secret'));assert.equal(b.url,undefined);
 assert.equal(b.id,(await C.unpack(text))[0].id);
 assert.notEqual(b.id,(await C.unpack(JSON.stringify(await C.pack([{...example,title:'V2'}]))))[0].id);
 await assert.rejects(C.unpack(text.replace('Fiche','FichE')));
 await assert.rejects(C.unpack(JSON.stringify(await C.pack([example,example]))));
 for(const bad of [{pages:['data:image/svg+xml,test']},{steps:[{...steps[0],n:0}]},{modes:['constructor']},{steps:[{...steps[0],page:1}]}])assert.throws(()=>C.readEntry({...example,...bad}));
});
test('Administration accepts separate original and transliteration and rejects shifted fields',()=>{
 assert.equal(C.parse('3 | nom | A | B\n1|nom|C')[0].ph,'B');
 assert.equal(C.parse('3|x|a|b|c')[0].tr,'c');assert.equal(C.parse('3|x|a|b')[0].tr,undefined);
 for(const v of ['0|a|x','2||z','3|b||','3|x|a|b|c|d','1.2|x|y'])assert.throws(()=>C.parse(v));
});
test('Reading schedules do not flatten weekly and group variants',()=>{
 const b=L.archive.find(x=>x.choices);assert.throws(()=>L.steps(b,'2026-01-02','fri',999));
 for(const n of [800,1000,1200,1420,1600])assert.equal(L.steps(b,'2026-01-02','fri',n).find(x=>x.variable).n,n);
 const ibn=L.archive.find(x=>x.id==='ibn');
 assert.equal(new Set(Array.from({length:7},(_,i)=>['day','night'].map(k=>L.steps(ibn,C.add('2026-01-01',i),k)[0].name)).flat()).size,14);
 for(const x of L.archive)assert.ok(x.source&&x.steps.every(t=>t.n>0&&(t.ar||t.external)));
});
test('A translation is optional and never changes the identifier of an edition without one',async()=>{
 const id=async x=>(await C.unpack(JSON.stringify(await C.pack([x]))))[0].id;
 const plain=await id(example);
 assert.equal(await id({...example,steps:steps.map(x=>({...x,tr:''}))}),plain);
 const tr=await id({...example,steps:[{...steps[0],tr:'Texte d’essai'},steps[1]]});
 assert.notEqual(tr,plain);
 assert.throws(()=>C.readEntry({...example,steps:[{...steps[0],tr:'x'.repeat(4401)}]}));
});
test('Les wirds embarqués : posés une fois, remplacés quand l’instantané est plus récent, jamais contre une réception en ligne plus récente',()=>{
 const pris=Date.parse('2026-06-01T00:00:00Z'),b=(id,catalog,changed,extra={})=>({id,catalog,changed,...extra});
 const list=[{id:'a',changed:'2026-05-01T00:00:00+00:00'},{id:'b',changed:'2026-05-20T10:00:00.5+00:00'}],neuf=m=>({meta:m,remplace:[]});
 // Appareil neuf : tout est posé, rien n'est retiré. Les carnets privés et les autres voies ne sont pas touchés.
 assert.deepEqual(C.embarque(pris,list,[],0),{poser:list.map(neuf),retirer:[]});
 assert.deepEqual(C.embarque(pris,list,[b('p1'),b('x1','z','2026-01-01T00:00:00+00:00')],0),{poser:list.map(neuf),retirer:[]});
 // Déjà là à la même date : rien. Plus ancien sur l'appareil : remplacé ; ses versions ne partent qu'avec lui, une fois le nouveau prêt.
 const la=[b('a0','a','2026-05-01T00:00:00+00:00'),b('b0','b','2026-05-10T00:00:00+00:00'),b('b1','b','2026-05-10T00:00:00+00:00')];
 assert.deepEqual(C.embarque(pris,list,la,Date.parse('2026-05-15T00:00:00Z')),{poser:[{meta:list[1],remplace:['b0','b1']}],retirer:[]});
 // Plus récent sur l'appareil : gardé.
 assert.deepEqual(C.embarque(pris,list,[b('b0','b','2026-05-25T00:00:00+00:00')],0),{poser:[neuf(list[0])],retirer:[]});
 // Reçu en ligne après l'instantané : le catalogue en ligne fait foi, même pour un wird qu'il ne publie plus.
 assert.deepEqual(C.embarque(pris,list,[],pris),{poser:[],retirer:[]});
 // Un wird embarqué que le nouvel instantané ne publie plus s'en va ; le même, reçu en ligne, reste.
 assert.deepEqual(C.embarque(pris,list,[b('c0','c','2026-04-01T00:00:00+00:00',{embarque:1}),b('d0','d','2026-04-01T00:00:00+00:00')],0).retirer,['c0']);
});
test('Le catalogue reçu : la copie du site, ce que le serveur dit avoir changé, et jamais un retour en arrière',()=>{
 const J=n=>`2026-06-${String(n).padStart(2,'0')}T10:00:00.5+00:00`,A=J(1),B=J(2),B2=J(12),D=J(14),pris='2026-06-10T00:00:00Z',P=Date.parse(pris);
 const f=(id,changed)=>({id,changed}),c=(id,v)=>({id,pack:v}),b=(id,catalog,changed)=>({id,catalog,changed});
 const copie={pris,list:[f('a',A),f('b',B),f('c',A)],packs:[c('a','a1'),c('b','b1'),c('c','c1')]};
 const voir=(x,stored=[],recu=0)=>{const r=C.recevoir({list:null,packs:[],copie:null,...x},stored,recu);
  return r&&{pose:r.poser.map(p=>p.meta.id+'='+p.pack+'@'+p.meta.changed.slice(8,10)+(p.remplace.length?' au lieu de '+p.remplace:'')).join(', '),retire:r.retirer.join(', '),manque:r.manque}};
 const rien={pose:'',retire:'',manque:0};
 // Le serveur et le site : le poids vient du site, le serveur n'a donné que « b », corrigé depuis, et « d », nouveau ; « c » n'est plus publié.
 const list=[f('a',A),f('b',B2),f('d',D)],packs=[c('b','b2'),c('d','d1')],juste='a=a1@01, b=b2@12, d=d1@14';
 assert.deepEqual(voir({list,packs,copie}),{pose:juste,retire:'',manque:0});
 assert.deepEqual(voir({list,packs,copie},[b('a0','a',A),b('b0','b',B),b('b1','b',B),b('c0','c',A)],P),{pose:'a=a1@01 au lieu de a0, b=b2@12 au lieu de b0,b1, d=d1@14',retire:'c0',manque:0});
 // Le site ne répond pas : le serveur donne tout, comme avant.
 assert.deepEqual(voir({list,packs:[c('a','a1'),...packs]}),{pose:juste,retire:'',manque:0});
 // Ce que le serveur publie fait foi, même si l'appareil porte une date plus récente (une sauvegarde remise en place sur le serveur).
 assert.equal(voir({list:[f('a',A)],copie},[b('a0','a',D)]).pose,'a=a1@01 au lieu de a0');
 // Le serveur refuse les carnets (limite atteinte). Appareil neuf : la copie du site sert, et ce qui manque est dit.
 assert.deepEqual(voir({list,copie}),{pose:'a=a1@01, b=b1@02',retire:'',manque:2});
 // Appareil déjà à jour : la correction reçue hier ne laisse jamais la place à l'ancien texte de la copie, et rien ne manque.
 assert.deepEqual(voir({list,copie},[b('b0','b',B2),b('d0','d',D)],P),{pose:'a=a1@01',retire:'',manque:0});
 // Entre les deux : l'appareil a plus récent que la copie, mais pas encore la version publiée. Il garde la sienne.
 assert.deepEqual(voir({list,copie},[b('b0','b',J(11))],P),{pose:'a=a1@01',retire:'',manque:2});
 // Sans copie et sans carnets : rien ne bouge, sauf ce que le serveur ne publie plus.
 assert.deepEqual(voir({list},[b('a0','a',A),b('b0','b',B),b('c0','c',A)],P),{pose:'',retire:'c0',manque:2});
 // Le site seul, plus récent que la dernière réception : il met à jour, et retire ce qui n'était plus publié quand la copie a été prise.
 assert.deepEqual(voir({copie},[b('b0','b',J(1)),b('z0','z',A)],Date.parse(J(5))),{pose:'a=a1@01, b=b1@02 au lieu de b0, c=c1@01',retire:'z0',manque:0});
 assert.deepEqual(voir({copie}),{pose:'a=a1@01, b=b1@02, c=c1@01',retire:'',manque:0});
 // Le site seul, plus ancien que la dernière réception : rien ne bouge. Un wird retiré depuis ne revient pas.
 assert.deepEqual(voir({copie},[b('a0','a',A)],P),rien);
 // Un appareil dont l'horloge retarde : les dates du serveur protègent quand même ce qu'il a reçu depuis la copie.
 assert.deepEqual(voir({copie},[b('b0','b',B2),b('d0','d',D)],0),{pose:'a=a1@01, c=c1@01',retire:'',manque:0});
 // Rien ne répond, ou une réponse illisible.
 for(const x of [{},{list:{e:'busy'}},{copie:{list:[],packs:[]}},{copie:{pris:'hier',list:[],packs:[]}}])assert.equal(voir(x,[b('a0','a',A)]),null);
 // Un catalogue vidé par l'administration se vide ; un wird sans date se reçoit toujours.
 assert.deepEqual(voir({list:[],copie},[b('a0','a',A)]),{pose:'',retire:'a0',manque:0});
 assert.equal(C.recevoir({list:[{id:'a'}],packs:[c('a','a1')],copie:null},[b('a0','a')],0).poser.length,1);
});
test('Le fichier embarqué et la copie du site se lisent comme un catalogue reçu : chaque wird passe le contrôle des passages',async()=>{
 const fs=require('node:fs'),path=require('node:path'),lire=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
 const livre=JSON.parse(lire('embarque.json')),site=JSON.parse(lire('../../../docs/wirds/catalogue.json'));
 assert.equal(/const EMBARQUE='([^']*)'/.exec(lire('awrad.js'))[1],livre.pris);
 assert.ok(livre.voies.length);assert.deepEqual([...new Set(livre.list.map(m=>m.voie))],livre.voies);
 for(const x of [livre,site]){
  assert.ok(Number.isFinite(Date.parse(x.pris))&&x.list.length&&x.list.length===x.packs.length);
  assert.equal(new Set(x.list.map(m=>m.id)).size,x.list.length);
  for(const [i,m] of x.list.entries()){
   const {id,pack}=x.packs[i];assert.equal(id,m.id);
   assert.ok(m.voie.trim()&&m.title.trim()&&Number.isFinite(Date.parse(m.changed))&&pack.schema==='turath-wird-1');
   const lus=await C.unpack(JSON.stringify({schema:pack.schema,entries:pack.entries,checksum:await C.digest(JSON.stringify(pack.entries))}));
   assert.ok(lus.length>=1&&lus.every(l=>l.steps.length>=1),m.title);
  }
 }
 // La copie du site suffit à un appareil neuf : tout ce qu'elle publie est posé.
 assert.equal(C.recevoir({list:null,packs:[],copie:site},[],0).poser.length,site.list.length);
});
