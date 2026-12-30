/* L'atelier vu de l'application : ses règles, et ce qu'elle dit au dépôt des voix. node --test atelier.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const A=require('./coeur.js'),AtelierDepot=require('./depot.js');
const H='a'.repeat(64),I='b'.repeat(64);
const piste=(id,nom,reperes=[],sha256=H)=>({id,nom,duree:60000,type:'audio/mpeg',octets:1000,sha256,reperes});
const VERS=Array.from({length:40},(_,i)=>['La barque '+i,'revient au port','','','']),DITS=VERS.map((_,i)=>[i*1400,i,1]);
const oeuvre=(pistes,plus={})=>({f:{schema:'turath-oeuvre-1',id:'o1',maitre:'Camille',titre:'La barque',arabe:'',genre:'poeme',source:{texte:'Phrases d’essai'},statut:'a-relire',parties:[],vers:VERS,pistes},notes:{},favoris:[],positions:{},voix:'',ouvert:0,place:0,...plus});

test('une voix et ses deux enregistrements',()=>{
 const d=oeuvre([piste('v1','Groupe'),piste('v1-exact','Groupe · à vérifier',DITS,I),piste('v2','Solo')],{fiche:{voix:{v1:{style:'kurel',accord:'Oui'},v2:{style:'rajass'}}},attente:[{nom:'Troisième',style:'',source:'',accord:'',temps:null}]});
 const l=A.voix(d);
 assert.deepEqual(l.map(v=>[v.cle,v.nom,v.style,A.vue(d,v)]),[['v1','Groupe','kurel','a-ecouter'],['v2','Solo','rajass','a-envoyer'],['attente-0','Troisième','','sans-son']]);
 assert.deepEqual([l[0].depart.id,l[0].exacte.id,l[0].accord],['v1','v1-exact','Oui']);
 assert.deepEqual(A.origine({id:'v1-exact-2',nom:'Groupe · vérifiée (reçue)'}),{id:'v1',nom:'Groupe'});
 // Une seconde version reçue ne cache pas celle qui est déjà vérifiée.
 const deux=oeuvre([piste('v1-exact','Groupe · vérifiée',DITS),piste('v1-exact-2','Groupe · à vérifier (reçue)',DITS,I)]);
 assert.equal(A.voix(deux)[0].exacte.id,'v1-exact');
 assert.equal(A.etat(deux),'a-publier');
});

test('où en est une œuvre, et la seule chose à y faire',()=>{
 const v=(...l)=>oeuvre(l),depart=piste('v1','Groupe'),aVoir=piste('v1-exact','Groupe · à vérifier',DITS,I),vue=piste('v1-exact','Groupe · vérifiée',DITS,I);
 assert.deepEqual([v(),v(depart),v(depart,aVoir),v(depart,vue),v(vue,piste('v2','Solo'))].map(d=>A.etat(d)),['sans-voix','a-envoyer','a-ecouter','a-publier','a-publier']);
 assert.equal(A.etat({...v(),attente:[{nom:'x'}]}),'sans-son');
 const d=v(depart),e=x=>A.etat(d,{geste:'caler',...x});
 assert.deepEqual([e({etape:'file'}),e({etape:'envoi'}),e({etape:'attente'}),e({etape:'rendue'}),e({etape:'refusee'}),e({etape:'ici'}),e({etape:'attente',geste:'publier'})],['envoi','envoi','caler','rendue','refusee','a-envoyer','publier']);
 // En ligne, puis un vers corrigé, puis un repère déplacé : chaque fois, il y a de nouveau quelque chose à publier.
 const p=v(depart,vue);p.publie={id:'la-barque',le:1,texte:A.lu(p),voix:{v1:{id:'groupe',signe:A.signe(vue)}}};
 assert.equal(A.etat(p),'publiee');
 const corrige=structuredClone(p);corrige.f.vers[3][1]='rentre au port';
 assert.equal(A.etat(corrige),'a-publier');
 const bouge=structuredClone(p);bouge.f.pistes[1].reperes[4][0]+=100;
 assert.equal(A.etat(bouge),'a-publier');
 const s=A.resume(p);
 assert.deepEqual([s.etat,s.vers,s.voix.length,s.publie.id,s.voix[0].gagne],['publiee',40,1,'la-barque',1000]);
 assert.equal(A.resume(v(depart,aVoir)).voix[0].ecouter,40);
});

test('ce qui manque avant de publier se demande d’un coup, puis se range',()=>{
 const d=oeuvre([piste('v1','Kurel'),piste('v1-exact','Kurel · vérifiée',DITS,I)],{fiche:{recueil:'Les métiers'}});d.f.vers=structuredClone(VERS);d.f.vers[2][3]='Une traduction';
 assert.deepEqual(A.manques(d,A.voix(d)).map(m=>m[0]),['traduction','rang','nom','style','source','accord']);
 const x=A.completer(d,[['traduction','Sam'],['rang','2/9'],['nom','Groupe du port','v1'],['style','kurel','v1'],['source','Fait pour l’essai','v1'],['accord','Oui','v1'],['maitre','CAMILLE']],s=>s==='CAMILLE'?'camille':'');
 assert.deepEqual(A.manques(x,A.voix(x)),[]);
 assert.deepEqual([x.f.pistes.map(p=>p.nom),x.f.maitre,x.f.source.traduction],[['Groupe du port','Groupe du port · vérifiée'],'camille','Sam']);
 assert.deepEqual([d.f.pistes[1].nom,d.fiche.voix],['Kurel · vérifiée',undefined],'l’œuvre donnée ne change pas');
 const l=A.voix(x),ids=A.nommer(x,l),c=A.contenu(x,l,'publier',ids);
 assert.deepEqual(c.fiche,{maitre:'camille',recueil:{id:'les-metiers',titre:'Les métiers',total:9},rang:2,voix:[{piste:'v1-exact',id:'groupe-du-port',nom:'Groupe du port',style:'kurel',source:'Fait pour l’essai',accord:'Oui'}]});
 assert.deepEqual([c.oeuvre.pistes.map(p=>p.nom),c.calages],[['Groupe du port · vérifiée'],{}]);
});

test('une voix déjà en ligne garde son adresse, et deux voix du même nom ont chacune la leur',()=>{
 const d=oeuvre([piste('a','Groupe'),piste('b','Groupe'),piste('c','Groupe nouveau')],{publie:{id:'x',le:1,texte:'',voix:{c:{id:'groupe',signe:''}}}});
 assert.deepEqual(A.nommer(d,A.voix(d)),{a:'groupe-2',b:'groupe-3',c:'groupe'});
});

test('un calage déjà fait part avec le son : les débuts de vers, sans les secondes moitiés ni les silences',()=>{
 const d=oeuvre([piste('v1','Groupe · à vérifier',[[0,-1,0],[1000,0,1],[1700,0,2],[2500,1,1],[4000,1,0]]),piste('v2','Solo')]),l=A.voix(d),c=A.contenu(d,l,'caler',A.nommer(d,l));
 assert.deepEqual(c.calages,{v1:{debuts:[[1000,0],[2500,1],[4000,1]],fin:60000}});
 assert.deepEqual(c.fiche.voix.map(v=>v.piste),['v1','v2']);
});

test('une récitation trop lourde pour l’œuvre part quand même, avec les temps de ses sous-titres',()=>{
 const gros={id:'g1',sha256:I,octets:115e6,duree:72e5,type:'audio/mpeg'},d=oeuvre([piste('v1','Solo')],{attente:[{nom:'Sans son',style:'',source:'',accord:'',temps:null},{nom:'Groupe',style:'kurel',source:'Essai',accord:'Oui',temps:{debuts:[[500,0],[9000,1]],fin:70e5},gros}]});
 const l=A.voix(d);
 assert.deepEqual(l.map(v=>[v.cle,A.vue(d,v)]),[['v1','a-envoyer'],['attente-0','sans-son'],['g1','a-envoyer']]);
 const c=A.contenu(d,[l[2]],'caler',A.nommer(d,l));
 assert.deepEqual([c.oeuvre.pistes[0].id,c.oeuvre.pistes[0].octets,c.calages,c.fiche.voix[0].nom],['g1',115e6,{g1:{debuts:[[500,0],[9000,1]],fin:70e5}},'Groupe']);
 assert.deepEqual(A.manques(A.completer(d,[['nom','Groupe du port','g1']]),[A.voix(A.completer(d,[['nom','Groupe du port','g1']]))[2]]),[]);
});

test('l’empreinte d’un long enregistrement, morceau après morceau',async()=>{
 const E=require('./empreinte.js'),{createHash,randomBytes}=require('node:crypto');
 for(const n of [0,1,55,56,64,119,128,1000])for(const pas of [64,192,4194304]){const b=randomBytes(n);assert.equal(await E(new Blob([b]),()=>{},pas),createHash('sha256').update(b).digest('hex'),n+' par '+pas)}
});

test('un lot : ce que l’application y écrit, et ce qu’elle en relit',()=>{
 const x={v:1,n:3,geste:'caler',id:'la-barque',oeuvre:'o1',le:'2026-01-01T00:00:00.000Z',voix:['v1'],contenu:{sha:'1'.repeat(40),octets:9,sha256:H},sons:{v1:{octets:5,sha256:I,parts:['2'.repeat(40)]}}};
 const lire=d=>A.demande({body:A.corps(d)});
 assert.deepEqual(lire(x),x);
 assert.deepEqual(A.demande({body:A.corps(x).replace(/\n/g,'\r\n')}),x,'GitHub peut rendre d’autres fins de ligne');
 for(const plus of [{v:2},{n:0},{geste:'effacer'},{id:'../x'},{voix:['../x']},{contenu:null},{sons:{v1:{octets:1,sha256:H,parts:['../..']}}}])assert.equal(lire({...x,...plus}),null,JSON.stringify(plus));
 for(const body of [null,'','Une note','<!-- turath {abîmé} -->'])assert.equal(A.demande({body}),null);
 const r=label=>A.reponse({assets:[{name:'reponse-2.json',label:'prete x 1'},{name:'reponse-3.json',label}]},3);
 assert.deepEqual([r('prete '+'3'.repeat(40)+' 120'),r('cours 1 2026-01-01T00:00:00Z'),r('prete ../x 3'),r(null),A.reponse({assets:[]},3)],[{etat:'prete',sha:'3'.repeat(40),octets:120},{etat:'cours'},{etat:'attente'},{etat:'attente'},{etat:'attente'}]);
 assert.deepEqual(A.rendue({refus:'illisible'}),{refus:'illisible'});
 assert.equal(A.rendue({piste:{},parts:['x']}).refus,'l’atelier n’a rien rendu');
 assert.deepEqual(A.rendue({piste:{id:'a'},parts:['4'.repeat(40)],bilan:{ecouter:[5,'x',-1],faibles:[[1,2],[3]]}}).bilan,{incertain:'',ecouter:[5],faibles:[[1,2]]});
});

/* Un dépôt d'essai : les réponses, dans l'ordre ; ce qui est demandé est noté. */
function depot(...suite){
 const vus=[],dodo=[];globalThis.crypto??=webcrypto;
 const repondre=async(url,x)=>{vus.push([x.method,url,x.body,x.headers.Authorization]);const [code,corps,tetes={}]=suite.shift()||[500,{}];if(!code)throw TypeError('réseau');return new Response(code===204?null:corps instanceof Uint8Array?corps:JSON.stringify(corps),{status:code,headers:tetes})};
 return {vus,dodo,D:AtelierDepot.creer(async()=>'clé',{chercher:repondre,envoyer:repondre,coder:async b=>Buffer.from(await b.arrayBuffer()).toString('base64'),dormir:async ms=>dodo.push(ms)})}
}
test('le dépôt : un morceau arrive intact, ou se dit abîmé',async()=>{
 const b=new Blob(['bonjour']),s='c3b3a7ab4e1a4ba9e5e1a0f5f5f0b6a5c3a2f1d0',vrai=await AtelierDepot.sha(b);
 assert.match(vrai,/^[0-9a-f]{40}$/);
 const {D,vus}=depot([201,{sha:vrai}],[201,{sha:s}],[200,new TextEncoder().encode('bonjour')],[200,new TextEncoder().encode('bonsoir')]);
 assert.equal(await D.deposer(b),vrai);
 assert.deepEqual([vus[0][0],JSON.parse(vus[0][2]),vus[0][3]],['POST',{encoding:'base64',content:'Ym9uam91cg=='},'Bearer clé']);
 await assert.rejects(D.deposer(b),/abîmé/);
 assert.equal(await(await D.prendre(vrai)).text(),'bonjour');
 await assert.rejects(D.prendre(vrai),/abîmé/);
});
test('le dépôt : une coupure et une attente se reprennent, un refus se dit',async()=>{
 const {D,dodo}=depot([0],[502,{}],[403,{message:'API rate limit exceeded'},{'x-ratelimit-remaining':'0','x-ratelimit-reset':String(Math.floor(Date.now()/1000)+90)}],[429,{},{'retry-after':'7'}],[200,[]]);
 assert.deepEqual(await D.lots(),[]);
 assert.deepEqual([dodo.length,dodo[0],dodo[1],dodo[3]],[4,2000,4000,7000]);
 assert.ok(dodo[2]>85000&&dodo[2]<96000,dodo[2]);
 const refus=code=>depot([code,{message:'non'}]).D.lots().then(()=>assert.fail(),err=>err);
 assert.match((await refus(401)).message,/ne reconnaît plus ta clé/);
 assert.match((await refus(403)).message,/ne permet pas/);
 assert.equal((await refus(422)).code,422);
 const coupe=depot(...Array(9).fill([0]));
 await assert.rejects(coupe.D.lots(),err=>err.code===0&&/reprendra/.test(err.message));
 assert.equal(await depot([404,{}]).D.lot(3),null);
 await depot([404,{}]).D.effacer(3);
});

/* Le dépôt, l'atelier qui y répond et les appareils qui s'en servent, en mémoire. tenir : ce qui se passe entre une demande de nouvelles et sa réponse ; pendant : pendant qu'un morceau monte, ou qu'un lot s'ouvre ; coupe : plus d'Internet. */
function banc(){
 globalThis.crypto??=webcrypto;const C=require('../oeuvres/coeur.js'),Magasin=require('../oeuvres/magasin.js');
 Object.assign(globalThis,{AtelierCoeur:A,AtelierDepot,OeuvresCoeur:C,OeuvresOreille:require('../oeuvres/oreille.js')});
 const lots=new Map(),morceaux=new Map(),enLigne=new Map(),fiches=new Map(),attente={tenir:null,pendant:{},coupe:false},copie=x=>x&&structuredClone(x);let rang=0;
 const passer=async quoi=>{if(attente.coupe)throw new AtelierDepot.Refus(0,'Internet ne répond pas.');const f=attente.pendant[quoi];delete attente.pendant[quoi];await f?.()};
 const D={catalogue:async()=>{await passer();return {qasaid:copie([...enLigne.values()])}},fiche:async q=>{await passer();return copie(fiches.get(q.fiche.sha256))},appeler:()=>passer(),lot:async n=>{await passer();return copie(lots.get(n))||null},effacer:async n=>{await passer();lots.delete(n)},
  async prendre(s){await passer();if(!morceaux.has(s))throw new AtelierDepot.Refus(404,'Ce morceau n’est plus dans le dépôt des voix.');return morceaux.get(s)},
  async deposer(b){await passer('deposer');const s=await AtelierDepot.sha(b);morceaux.set(s,b);return s},
  async lots(){await passer();const l=copie([...lots.values()].filter(x=>x.id<=(attente.tarde??Infinity)).reverse()),f=attente.tenir;attente.tenir=null;await f?.();return l},
  async ouvrir(id,name,body){const x={id:++rang,name,body,draft:true,assets:[]};lots.set(x.id,x);await passer('ouvrir');return copie(x)},
  async ecrire(n,name,body){await passer();Object.assign(lots.get(n),{name,body});return copie(lots.get(n))}};
 const repondre=async(n,etat,x)=>{const b=new Blob([typeof x==='string'?x:JSON.stringify(x)]),s=await AtelierDepot.sha(b);morceaux.set(s,b);lots.get(n).assets.push({name:`reponse-${A.demande(lots.get(n)).n}.json`,label:`${etat} ${s} 9`})};
 /* Un passage de l'atelier : il cale (reperes : ce qu'il en trouve ; bilan : ce dont il doute), publie et retire. */
 async function travailler(reperes=DITS,bilan={}){
  for(const lot of [...lots.values()]){
   const x=A.demande(lot),c=x.contenu&&JSON.parse(await morceaux.get(x.contenu.sha).text());if(A.reponse(lot,x.n).etat!=='attente')continue;
   if(x.geste==='caler'){
    const voix={};
    for(const p of c.oeuvre.pistes.filter(p=>x.voix.includes(p.id))){const b=new Blob(['calée '+p.id]),s=await AtelierDepot.sha(b);morceaux.set(s,b);voix[p.id]={piste:{...p,id:p.id.replace(/-exact$/,'')+'-exact',nom:p.nom+' · à vérifier',octets:b.size,sha256:await C.sha(b),reperes},parts:[s],bilan}}
    await repondre(lot.id,'prete',{voix});continue
   }
   const q=enLigne.get(x.id),avant=q?.voix||[],de=l=>avant.filter(v=>!l.includes(v.id));let l=[];
   if(x.geste==='retirer')l=x.voix.length?de(x.voix):[];
   else{const neuves=c.fiche.voix.filter(v=>x.voix.includes(v.piste)).map(v=>({id:v.id,nom:v.nom,duree:c.oeuvre.pistes.find(p=>p.id===v.piste).duree}));l=[...avant.map(v=>neuves.find(w=>w.id===v.id)||v),...neuves.filter(w=>!avant.some(v=>v.id===w.id))]}
   if(l.length){      // la fiche en ligne dit aussi, de chaque voix, ce que l'on en sait et ses débuts
    const la=q&&fiches.get(q.fiche.sha256),neuves=(c?.fiche.voix||[]).filter(v=>x.voix.includes(v.piste)).map(({piste,...v})=>{const {duree,reperes}=c.oeuvre.pistes.find(p=>p.id===piste);return {...v,duree,reperes}});
    const f={...(c?.oeuvre||la),voix:l.map(v=>[...neuves,...la?.voix||[]].find(w=>w.id===v.id))},sha256=await C.sha(new Blob([JSON.stringify([f.titre,f.vers,f.voix])]));fiches.set(sha256,f);enLigne.set(x.id,{id:x.id,maitre:f.maitre,titre:f.titre,vers:f.vers.length,fiche:{sha256},voix:l})
   }else enLigne.delete(x.id);
   await repondre(lot.id,'publiee',{voix:x.voix})
  }
 }
 /* Un appareil : ses œuvres, ce qu'il a en route, et rouvrir l'application. */
 function appareil(...oeuvres){
  const d=new Map(oeuvres.map(x=>[x.f.id,copie(x)])),tiroirs={envois:new Map(),sons:new Map(),gros:new Map()},partis=[];
  const M={...Magasin,fiche:async id=>copie(d.get(id)),sauver:async x=>{d.set(x.f.id,copie(x))},poser:async x=>{d.set(x.f.id,copie(x))},menage:async l=>{partis.push(...l)},son:async()=>new Blob(['un son'])};
  const G={async agir(t,op,...a){const m=tiroirs[t];return op==='put'?void m.set(a[1],copie(a[0])):op==='get'?copie(m.get(a[0])):op==='delete'?void m.delete(a[0]):copie([...m.values()])}};
  const x={d,M,tiroirs,partis,occupe:'',rouvrir(){x.E=require('./envoi.js')({D,M,G,libre:id=>id!==x.occupe,change(){}});return x.E.charger()},etat:id=>A.etat(d.get(id||'o1'),x.E.de(id||'o1')),
   async faire(geste,cles,plus,id='o1'){await x.E.demander(id,geste,cles||(geste==='publier'?A.aPublier(d.get(id)).map(v=>v.cle):[]),plus);await x.E.avancer()},
   async tourner(){const l=(await x.E.suivre()).map(([e,k])=>[e.titre,k]);for(const e of x.E.tous())if(e.etape==='rendue')await x.E.recevoir(e);return l},
   juger(id='o1',ici=()=>true){const o=d.get(id);for(const p of o.f.pistes)if(A.exacte(p)&&ici(p)){p.nom=p.nom.replace(' · à vérifier',' · vérifiée');delete o.ecoute?.[p.id]}}};
  x.rouvrir();return x
 }
 return {lots,morceaux,enLigne,attente,repondre,travailler,appareil}
}
const envoi=(...oeuvres)=>{const b=banc();return Object.assign(b.appareil(...oeuvres),b)};
test('ce qui part pendant que l’on demande des nouvelles n’est ni oublié, ni cru refusé',async()=>{
 const {E,lots,attente,repondre}=envoi(oeuvre([piste('v1','Groupe'),piste('v1-exact','Groupe · vérifiée',DITS,I)]));
 const envoyer=async geste=>{await E.demander('o1',geste,['v1']);await E.avancer()};
 // La liste des lots est demandée avant que le sien soit ouvert.
 attente.tenir=()=>envoyer('caler');await E.suivre();
 assert.deepEqual([E.de('o1')?.etape,E.de('o1')?.n,lots.size],['attente',1,1]);
 // L'atelier a calé ; on publie, et la réponse qui arrive est encore celle du calage.
 await repondre(1,'refusee',{raison:'Trop court.'});
 attente.tenir=()=>envoyer('publier');await E.suivre();
 assert.deepEqual([E.de('o1').etape,E.de('o1').geste,E.de('o1').n],['attente','publier',2]);
 // La liste de GitHub ne montre pas encore un lot tout neuf.
 attente.tarde=0;assert.deepEqual(await E.suivre(),[]);assert.equal(E.de('o1')?.etape,'attente');delete attente.tarde;
 // Son lot n'est vraiment plus là : un autre appareil l'a effacé.
 lots.clear();await E.suivre();assert.equal(E.de('o1'),undefined)
});

const calee=(id='v1',nom='Groupe',son=I)=>piste(id+'-exact',nom+' · vérifiée',DITS,son),DIT={source:'Un essai',accord:'Oui',style:'kurel'};
const pretes=(...l)=>oeuvre(l,{fiche:{voix:Object.fromEntries(l.map(p=>[p.id,DIT]))}}),titres=b=>[...b.enLigne].map(([id,q])=>[id,q.titre,q.voix.map(v=>v.nom)]);
test('le dépôt : ni une page de Wi-Fi, ni un silence, ni une panne ne parlent anglais ou n’accusent la clé',async()=>{
 const lots=(...l)=>depot(...l).D.lots().then(()=>assert.fail(),err=>err),page=await lots([200,new TextEncoder().encode('<html>Bienvenue')]);
 assert.deepEqual([page.code,page.partout],[0,true]);assert.match(page.message,/^GitHub n’a pas répondu comme prévu/);
 const attendre=await lots(...Array(9).fill([403,{message:'secondary rate limit'}]));assert.deepEqual([attendre.code,attendre.partout],[429,true]);assert.match(attendre.message,/demande d’attendre/);
 const panne=await lots(...Array(9).fill([500,{}]));assert.deepEqual([panne.code,panne.partout],[500,true]);assert.match(panne.message,/en panne/);
 assert.equal((await lots([422,{}])).partout,false,'un refus ne concerne que l’œuvre en cause');
 // GitHub accepte la demande et n'y répond jamais : elle se coupe, puis se reprend.
 let n=0;const D=AtelierDepot.creer(async()=>'clé',{muet:20,dormir:async()=>{},chercher:(url,{signal})=>n++?Promise.resolve(new Response('[]')):new Promise((_,non)=>signal.addEventListener('abort',()=>non(TypeError('coupé'))))});
 assert.deepEqual([await D.lots(),n],[[],2]);
 // La réponse à l'ouverture d'un lot se perd : on retrouve celui qui s'est ouvert.
 const {D:E,vus}=depot([0],[200,[{id:7,draft:true,body:'a\r\nb'}]]);
 assert.equal((await E.ouvrir('x','X','a\nb')).id,7);assert.deepEqual(vus.map(v=>v[0]),['POST','GET'])
});
test('renoncer arrête tout, même ce qui était en train de partir',async()=>{
 for(const quand of ['deposer','ouvrir']){
  const b=envoi(oeuvre([piste('v1','Groupe')]));b.attente.pendant[quand]=()=>void b.E.renoncer('o1');await b.faire('caler',['v1']);
  assert.deepEqual([b.lots.size,b.E.de('o1'),b.tiroirs.envois.size],[0,undefined,0],quand)
 }
 // Sans réseau : plus rien ne part, et ce qui est chez GitHub s'efface dès qu'il revient, même l'application refermée.
 const b=envoi(pretes(calee()));await b.faire('publier');b.attente.coupe=true;
 assert.equal(await b.E.renoncer('o1'),'attend');b.attente.coupe=false;await b.rouvrir();await b.E.avancer();await b.travailler();
 assert.deepEqual([b.lots.size,b.enLigne.size,b.tiroirs.envois.size],[0,0,0]);
 // Trop tard : l'atelier vient de finir. L'œuvre le sait, et peut donc être retirée.
 await b.faire('publier');await b.travailler();assert.equal(await b.E.renoncer('o1'),'tard');
 assert.deepEqual([b.d.get('o1').publie.id,b.etat(),b.lots.size],['la-barque','publiee',0]);
 assert.equal(await b.E.renoncer('o1'),'tard','elle est parue pendant que l’on répondait à la question')
});
test('partie, ou rendue pendant qu’on la lit, une œuvre ne reste pas à « 100 % »',async()=>{
 const b=envoi(oeuvre([piste('v1','Groupe')])),ou=()=>[b.E.de('o1').etape,b.E.de('o1').total];
 await b.faire('caler',['v1']);assert.deepEqual(ou(),['attente',0]);
 await b.travailler();b.occupe='o1';await b.tourner();assert.deepEqual(ou(),['rendue',0]);
 b.occupe='';await b.tourner();assert.deepEqual(ou(),['ici',0])
});
test('deux appareils : ce qui a été publié, retiré ou arrêté ailleurs se dit tel que c’est',async()=>{
 const b=banc(),un=b.appareil(pretes(calee())),deux=b.appareil(pretes(calee()));
 // Le premier publie ; le second, dont le texte est corrigé depuis, suit cette publication : sa correction reste à publier.
 await un.faire('publier');deux.d.get('o1').f.titre='La grande barque';await deux.tourner();await b.travailler();
 assert.deepEqual(await deux.tourner(),[['La barque','publiee']]);assert.equal(deux.etat(),'a-publier');
 await un.tourner();assert.equal(un.etat(),'publiee');
 // Le second publie, une fois dit lequel des deux textes il garde ; le premier y renonce pour lui : rien n'a paru, et rien ne se dit publié.
 const vu=()=>({vu:b.enLigne.get('la-barque').fiche.sha256});
 await deux.faire('publier');assert.match(deux.E.de('o1').raison,/une question/);
 await deux.faire('publier',null,vu());await un.tourner();await un.E.renoncer('o1');
 assert.deepEqual([await deux.tourner(),deux.etat(),titres(b)],[[['La grande barque','arretee']],'a-publier',[['la-barque','La barque',['Groupe']]]]);
 // Le texte en ligne a changé : un appareil resté à l'ancien ne le remplace pas sans qu'on le dise.
 await deux.faire('publier',null,vu());await b.travailler();await deux.tourner();
 un.d.get('o1').f.vers[0][0]='Une autre faute';await un.faire('publier');
 assert.match(un.E.de('o1').raison,/une question/);assert.equal(b.lots.size,0);
 await un.faire('publier',null,vu());assert.equal(un.etat(),'publier');await b.travailler();await un.tourner();
 // Retirée par l'un, elle ne revient pas par l'autre.
 await un.faire('retirer',[],{adresse:'la-barque'});await b.travailler();assert.deepEqual(await un.tourner(),[['La barque','retiree']]);
 assert.deepEqual([un.d.get('o1').prive,un.d.get('o1').publie],[true,undefined],'retirée exprès : elle ne se propose plus');
 deux.d.get('o1').f.titre='Encore un titre';await deux.faire('publier');assert.match(deux.E.de('o1').raison,/retirée depuis un autre appareil/);assert.equal(b.enLigne.size,0);
 const trois=b.appareil(oeuvre([calee()],{publie:{id:'la-barque',le:1,texte:'',voix:{}}}));
 assert.deepEqual(await trois.E.accorder([{id:'o1',publie:{id:'la-barque',le:1}}]),['La barque']);assert.deepEqual([trois.d.get('o1').publie,trois.d.get('o1').prive],[undefined,true])
});
test('corrigée depuis un autre appareil, une œuvre ne s’y propose pas à l’ancienne : elle prend le texte en ligne',async()=>{
 const b=banc(),un=b.appareil(pretes(calee())),deux=b.appareil(pretes(calee())),la=x=>x.d.get('o1'),accorder=x=>{la(x).publie.le=1;return x.E.accorder([A.resume(la(x))])};
 const paraitre=async()=>{await un.faire('publier');await deux.tourner();await b.travailler();await un.tourner();await deux.tourner()};
 await paraitre();assert.deepEqual([un.etat(),deux.etat()],['publiee','publiee']);
 // Le premier corrige le titre et la source ; le second, qui n'a rien touché, suit cette publication : il n'a rien à publier.
 la(un).f.titre='La grande barque';la(un).fiche.voix['v1-exact'].source='Un autre essai';await paraitre();
 assert.deepEqual([un.etat(),deux.etat(),la(deux).f.titre],['publiee','publiee','La barque']);
 assert.deepEqual([await accorder(deux),la(deux).f.titre,deux.etat()],[[],'La grande barque','publiee']);
 // Il corrige à son tour, pendant que le premier publie encore : sa correction reste, et la question se posera.
 la(un).f.titre='Une barque';la(deux).f.vers[0][0]='Un vers repris';await paraitre();await accorder(deux);
 assert.deepEqual([la(deux).f.titre,la(deux).f.vers[0][0],deux.etat()],['La grande barque','Un vers repris','a-publier']);
 await deux.faire('publier');assert.match(deux.E.de('o1').raison,/une question/)
});
test('publiée depuis un autre appareil, une voix que l’on a ici n’est plus à écouter',async()=>{
 const b=banc(),d=oeuvre([piste('v1','Groupe')],{fiche:{voix:{v1:DIT}}}),un=b.appareil(d),deux=b.appareil(d);
 await un.faire('caler',['v1']);await b.travailler();await un.tourner();await deux.tourner();assert.deepEqual([un.etat(),deux.etat()],['a-ecouter','a-ecouter']);
 un.juger();await un.faire('publier');await b.travailler();await un.tourner();
 assert.deepEqual([await deux.tourner(),deux.etat()],[[['La barque','ailleurs']],'publiee']);
 // De là, une correction demande d'abord lequel des deux textes garder.
 deux.d.get('o1').f.titre='La grande barque';await deux.faire('publier');assert.match(deux.E.de('o1').raison,/une question/)
});
test('une voix redevenue « à vérifier » ne part pas',async()=>{
 const b=envoi(pretes(calee()));b.attente.coupe=true;await assert.rejects(b.faire('publier'),/Internet/);
 b.d.get('o1').f.pistes[0].nom='Groupe · à vérifier';b.attente.coupe=false;await b.E.avancer();
 assert.deepEqual([b.lots.size,b.etat()],[0,'a-ecouter'])
});
test('même titre et même cheikh : l’atelier demande si c’est la même, et si la voix du même nom se remplace',async()=>{
 const b=banc(),un=b.appareil(pretes(calee())),autre=x=>{const d=pretes(calee('w1',x,H));d.f.vers=structuredClone(VERS);d.f.vers[0]=['Un tout autre début','','','',''];return b.appareil(d)};
 await un.faire('publier');await b.travailler();await un.tourner();
 const vu=()=>({vu:b.enLigne.get('la-barque').fiche.sha256}),doutes=x=>A.doutes(x.d.get('o1'),A.aPublier(x.d.get('o1')),b.enLigne).map(([k,q,cle,w])=>[k,q.id,cle,w?.nom]);
 const deux=autre('Solo');assert.deepEqual(doutes(deux),[['texte','la-barque',undefined,undefined]]);
 await deux.faire('publier');assert.match(deux.E.de('o1').raison,/une question/);assert.equal(b.lots.size,0);
 await deux.faire('publier',null,vu());await b.travailler();await deux.tourner();
 assert.deepEqual(titres(b),[['la-barque','La barque',['Groupe']],['la-barque-2','La barque',['Solo']]],'une autre qaṣîda a sa propre adresse');
 // La même : sa voix rejoint celles qui y sont, à côté ou à la place de celle du même nom.
 const trois=autre('Groupe');assert.deepEqual(doutes(trois)[1],['voix','la-barque','w1','Groupe']);
 await trois.faire('publier',null,{...vu(),rejoint:'la-barque'});await b.travailler();await trois.tourner();assert.deepEqual(b.enLigne.get('la-barque').voix.map(v=>v.id),['groupe','groupe-2'],'elle vient après celle qui y est');
 const quatre=autre('Groupe');await quatre.faire('publier',null,{...vu(),rejoint:'la-barque',remplace:{w1:'groupe'}});await b.travailler();await quatre.tourner();
 assert.deepEqual(b.enLigne.get('la-barque').voix.map(v=>v.id),['groupe','groupe-2'])
});
test('une meilleure prise remplace l’ancienne : celle-ci reste ici, pour soi',async()=>{
 const b=envoi(pretes(calee()));await b.faire('publier');await b.travailler();await b.tourner();
 const d=b.d.get('o1');d.f.pistes.push(calee('w1','Groupe',H));d.fiche.voix['w1-exact']=DIT;
 assert.deepEqual(A.doutes(d,A.aPublier(d),b.enLigne).map(x=>[x[0],x[2],x[3].id]),[['voix','w1','groupe']]);
 await b.faire('publier',null,{vu:b.enLigne.get('la-barque').fiche.sha256,remplace:{w1:'groupe'}});await b.travailler();await b.tourner();
 const x=b.d.get('o1');assert.deepEqual([A.voix(x).map(v=>A.vue(x,v)),b.enLigne.get('la-barque').voix.length,b.etat()],[['gardee','publiee'],1,'publiee'])
});
test('ce que l’on corrige d’une voix en ligne se publie, et ce que l’on en a dit ici l’emporte',async()=>{
 const b=envoi(pretes(calee()));await b.faire('publier');await b.travailler();await b.tourner();
 for(const [k,s] of [['nom','Groupe du port'],['accord','Le groupe, par écrit']]){b.d.set('o1',A.completer(b.d.get('o1'),[[k,s,'v1']]));assert.equal(b.etat(),'a-publier',k);await b.faire('publier');await b.travailler();await b.tourner();assert.equal(b.etat(),'publiee',k)}
 assert.deepEqual(b.enLigne.get('la-barque').voix.map(v=>[v.id,v.nom]),[['groupe','Groupe du port']]);
 // Renommée pendant que l'atelier la cale, elle garde son nouveau nom.
 const c=envoi(oeuvre([piste('v1','Groupe')],{fiche:{voix:{v1:DIT}}}));await c.faire('caler',['v1']);
 c.d.set('o1',A.completer(c.d.get('o1'),[['nom','Groupe du port','v1'],['source','Au port','v1']]));await c.travailler();await c.tourner();
 const [v]=A.voix(c.d.get('o1'));assert.deepEqual([v.nom,v.source,v.exacte.nom],['Groupe du port','Au port','Groupe du port · à vérifier'])
});
test('l’écoute déjà faite ne se refait pas, sauf si l’on demande à caler de nouveau',async()=>{
 const b=banc(),un=b.appareil(oeuvre([piste('v1','Groupe')],{fiche:{voix:{v1:DIT}}}));await un.faire('caler',['v1']);await b.travailler();await un.tourner();
 const d=un.d.get('o1'),p=d.f.pistes.find(A.exacte);assert.ok(d.recus.length);d.ecoute[p.id].vus=d.ecoute[p.id].l.slice(0,4);
 // La sauvegarde, rendue à un appareil neuf qui y retrouve le lot.
 const deux=b.appareil(un.M.reunir(null,JSON.parse(JSON.stringify(d))));await deux.tourner();assert.deepEqual(deux.d.get('o1').ecoute[p.id].vus,d.ecoute[p.id].vus);
 un.juger();const trois=b.appareil(un.M.reunir(null,un.d.get('o1')));await trois.tourner();assert.equal(trois.etat(),'a-publier');
 await trois.faire('caler',['v1'],{refait:true});await b.travailler();await trois.tourner();assert.equal(trois.etat(),'a-ecouter')
});
test('une voix qui ne dit pas tous les vers se publie ainsi, une fois que c’est dit',async()=>{
 const p=calee();p.reperes=DITS.filter((_,i)=>i!==4);const b=envoi(pretes(p)),d=b.d.get('o1');
 assert.deepEqual(A.manques(d,A.aPublier(d)),[['tait','les vers que la voix ne dit pas','v1',[5]]]);
 const x=A.completer(d,[['tait','oui','v1']]);assert.deepEqual(A.manques(x,A.aPublier(x)),[]);assert.equal(A.fiche(x,A.aPublier(x),{v1:'groupe'}).voix[0].partielle,true);
 // Un vers de plus dans le texte : la question se pose de nouveau. En ligne, toutes les voix repartent, avec leurs repères remis en face.
 x.f.vers.push(['Un vers de plus','','','','']);assert.equal(A.manques(x,A.aPublier(x)).length,1);
 const c=envoi(pretes(calee(),calee('v2','Solo',H)));await c.faire('publier');await c.travailler();await c.tourner();
 c.d.get('o1').f.vers.push(['Un vers de plus','','','','']);assert.deepEqual([c.etat(),A.aPublier(c.d.get('o1')).map(v=>v.cle)],['a-publier',['v1','v2']])
});
test('une seule voix se retire, et ne revient pas ; la dernière emporte la qaṣîda',async()=>{
 const b=envoi(pretes(calee(),calee('v2','Solo',H)));await b.faire('publier');await b.travailler();await b.tourner();
 const retirer=(...l)=>b.faire('retirer',l,{adresse:'la-barque'});await retirer('groupe');await b.travailler();await b.tourner();
 assert.deepEqual([titres(b),b.etat(),A.aPublier(b.d.get('o1')).map(v=>v.cle)],[[['la-barque','La barque',['Solo']]],'publiee',['v2']]);
 await retirer('groupe');assert.deepEqual([b.lots.size,titres(b)],[0,[['la-barque','La barque',['Solo']]]],'elle n’est plus en ligne : rien ne part, et surtout pas toute la qaṣîda');
 await retirer('solo');assert.deepEqual(A.demande([...b.lots.values()][0]).voix,[],'l’outil ne retire pas la seule voix d’une qaṣîda : il la retire tout entière');
 await b.travailler();await b.tourner();assert.deepEqual([b.enLigne.size,b.d.get('o1').publie,b.d.get('o1').prive],[0,undefined,true]);
 // Supprimée de l'appareil, une qaṣîda se retire encore par son adresse.
 await b.faire('publier',['v2']);await b.travailler();await b.tourner();b.d.delete('o1');await b.faire('retirer',[],{adresse:'la-barque'},'@la-barque');await b.travailler();await b.tourner();assert.deepEqual([b.enLigne.size,b.E.tous()],[0,[]]);
 // Supprimée avant que le retrait soit parti, elle est retirée quand même.
 const c=envoi(pretes(calee()));await c.faire('publier');await c.travailler();await c.tourner();c.attente.coupe=true;await assert.rejects(c.faire('retirer',[],{adresse:'la-barque'}),/Internet/);
 c.d.delete('o1');c.attente.coupe=false;await c.E.avancer();await c.travailler();await c.tourner();assert.deepEqual([c.enLigne.size,c.E.tous()],[0,[]])
});
test('une faute de texte se corrige sans les enregistrements',async()=>{
 const b=envoi(pretes(calee()));await b.faire('publier');await b.travailler();await b.tourner();
 b.M.son=async()=>undefined;b.d.get('o1').f.vers[2][1]='rentre au port';await b.faire('publier');
 assert.deepEqual([b.etat(),A.demande([...b.lots.values()][0]).voix],['publier',[]]);await b.travailler();await b.tourner();assert.deepEqual([b.etat(),titres(b)[0][2]],['publiee',['Groupe']])
});
test('corrigée depuis son refus, une œuvre n’est plus à revoir',async()=>{
 const b=envoi(pretes(calee()));await b.faire('publier');await b.repondre(1,'refusee',{raison:'La place 3 est déjà prise.'});await b.tourner();
 assert.deepEqual([b.etat(),b.E.de('o1').juge],['refusee',true]);b.d.get('o1').fiche.rang='4';assert.equal(b.etat(),'a-publier');
 const c=envoi(oeuvre([piste('v1','Groupe')]));await c.faire('caler',['v1']);await c.repondre(1,'refusee',{voix:{v1:{refus:'Trop court.'}}});await c.tourner();
 assert.deepEqual([c.etat(),c.E.de('o1').raison],['refusee','Trop court.']);c.d.get('o1').f.pistes=[piste('w1','Groupe',[],I)];assert.equal(c.etat(),'a-envoyer')
});
test('le texte qui est en ligne se compare, puis prend la place de celui d’ici, et l’écoute suit ses vers',async()=>{
 const d=pretes(calee('v1','Groupe'),piste('v2-exact','Solo · à vérifier',DITS,H)),q={id:'la-barque',vers:41,recueil:'les-metiers',rang:2,fiche:{sha256:H},livre:{titre:'Les métiers',total:9}};
 Object.assign(d,{publie:{id:'la-barque',le:5,texte:'',fiche:I,vers:40,voix:{v1:{id:'groupe',signe:A.signe(d.f.pistes[0])}}},notes:{3:'à revoir'},verifie:{'v2-exact':1400},prive:true});d.fiche.rang='4';
 const f={titre:'La barque',maitre:'Camille',source:{texte:'Phrases d’essai'},vers:[['Un vers retrouvé','au début'],...VERS.map(v=>v.slice(0,2))]},ici=x=>({...f,vers:VERS.map(v=>v.slice(0,2)),...x});
 const seule={id:'la-barque'},sans={...d,fiche:{}};
 assert.deepEqual([ici(),ici({titre:'La  barque '}),ici({arabe:'x'}),ici({source:{texte:'Autre'}}),f].map(f=>A.pareils(f,seule,sans)),[true,true,false,false,false]);
 const b=envoi(d);await b.E.adopter('o1',f,q);const x=b.d.get('o1');
 assert.deepEqual([x.f.vers.length,x.f.pistes[0].reperes[0],x.notes,x.verifie,x.prive,x.publie.le,x.publie.fiche],[41,[0,1,1],{4:'à revoir'},{'v2-exact':1400},true,5,H]);
 assert.deepEqual([x.fiche.recueil,x.fiche.rang,A.pareils(f,q,x),A.manques(x,A.voix(x)).map(m=>m[0]).slice(0,1)],['Les métiers','2/9',true,['tait']]);
 await assert.rejects(b.E.adopter('o1',{...f,vers:Array.from({length:9},(_,i)=>['Tout autre chose '+i,''])},q),/Une autre œuvre/)
});
/* Deux appareils, une même voix : ce que l'un corrige, l'autre ne le défait pas, qu'il ait suivi la publication ou qu'il s'ouvre plus tard. */
test('une voix corrigée depuis un autre appareil : ses débuts, son nom et sa source suivent ici, et rien ne les défait',async()=>{
 for(const suit of [true,false]){
  let b,un,deux;const la=x=>x.d.get('o1'),dire=(x,k,s)=>x.d.set('o1',A.completer(la(x),[[k,s,'v1']])),bouger=(x,ms)=>{const p=la(x).f.pistes.find(A.exacte);p.reperes=p.reperes.map((r,i)=>i===1?[r[0]+ms,...r.slice(1)]:r)};
  const commencer=(d=pretes(calee()))=>{b=banc();un=b.appareil(d);deux=b.appareil(d)},vues=x=>A.voix(la(x)).map(v=>[v.nom,A.vue(la(x),v)]);
  /* « x » publie ; l'autre suit en direct, ou reste fermé. Rend ce qui est parti : le nom, la source, et le second début. */
  const publier=async(x,autre,plus,voit=suit)=>{
   await x.faire('publier',null,{vu:b.enLigne.get('la-barque')?.fiche.sha256,...plus});assert.equal(x.E.de('o1')?.etape,'attente',x.E.de('o1')?.raison);
   const c=JSON.parse(await b.morceaux.get(A.demande([...b.lots.values()][0]).contenu.sha).text());if(voit)await autre.tourner();await b.travailler();await x.tourner();if(voit)await autre.tourner();
   return c.fiche.voix.map(v=>[v.nom,v.source,c.oeuvre.pistes.find(p=>p.id===v.piste).reperes[1][0]])
  };
  /* On ouvre l'atelier sur le second appareil. */
  const ouvrir=async()=>{if(!suit)await deux.rouvrir();if(la(deux).publie)la(deux).publie.le=1;await deux.E.accorder(la(deux).publie?[A.resume(la(deux))]:[])};
  const ensemble=async d=>{commencer(d);await publier(un,deux,{},true);assert.deepEqual([un.etat(),deux.etat()],['publiee','publiee'])};
  // Un début déplacé là-bas ; le nom corrigé ici.
  await ensemble();bouger(un,500);await publier(un,deux);await ouvrir();assert.deepEqual([deux.etat(),la(deux).f.pistes[0].reperes[1][0]],['publiee',1900]);
  dire(deux,'nom','Grand groupe');assert.equal(deux.etat(),'a-publier');assert.deepEqual(await publier(deux,un),[['Grand groupe','Un essai',1900]]);
  // La source corrigée là-bas ; le nom, avant ou après l'avoir su.
  for(const tot of [true,false]){
   await ensemble();if(tot)dire(deux,'nom','Grand groupe');dire(un,'source','Au port');await publier(un,deux);await ouvrir();if(!tot)dire(deux,'nom','Grand groupe');
   assert.deepEqual([la(deux).fiche.voix['v1-exact'].source,deux.etat()],['Au port','a-publier']);assert.deepEqual(await publier(deux,un),[['Grand groupe','Au port',1400]])
  }
  // Un début déplacé des deux côtés : celui d'ici reste, et attend qu'on le publie.
  await ensemble();bouger(deux,200);bouger(un,500);await publier(un,deux);await ouvrir();assert.deepEqual([la(deux).f.pistes[0].reperes[1][0],deux.etat()],[1600,'a-publier']);
  // Calée pour les deux, écoutée et corrigée là-bas : il n'y a plus rien à écouter ici.
  commencer(oeuvre([piste('v1','Groupe')],{fiche:{voix:{v1:DIT}}}));await un.faire('caler',['v1']);await b.travailler();await un.tourner();await deux.tourner();assert.equal(deux.etat(),'a-ecouter');
  un.juger();bouger(un,500);await publier(un,deux);await deux.tourner();await ouvrir();
  assert.deepEqual([deux.etat(),vues(deux),la(deux).f.pistes.find(A.exacte).reperes[1][0],la(deux).ecoute],['publiee',[['Groupe','publiee']],1900,{}]);
  // Retirée là-bas, ou remplacée par une autre prise : elle reste ici, pour soi, et ne se remet pas en ligne toute seule.
  await ensemble(pretes(calee(),calee('v2','Solo',H)));
  await un.faire('retirer',['solo'],{adresse:'la-barque'});if(suit)await deux.tourner();await b.travailler();await un.tourner();if(suit)await deux.tourner();await ouvrir();
  assert.deepEqual([vues(deux),deux.etat()],[[['Groupe','publiee'],['Solo','gardee']],'publiee']);
  await ensemble();la(un).f.pistes.push({...calee('w1','Groupe',H),duree:75000});la(un).fiche.voix['w1-exact']=DIT;await publier(un,deux,{remplace:{w1:'groupe'}});await ouvrir();
  assert.deepEqual(vues(deux),[['Groupe','gardee']])
 }
 // Une fiche en ligne que l'on ne sait pas lire ne change rien ici.
 const d=pretes(calee());d.publie={id:'x',le:1,texte:A.lu(d),voix:{v1:{id:'groupe',signe:A.signe(d.f.pistes[0]),dit:A.dit(A.voix(d)[0])}}};assert.equal(A.rattraper(d,{vers:VERS}),d)
});
test('une œuvre en panne passe « à revoir », et les autres continuent',async()=>{
 const b=banc(),autre=id=>{const d=oeuvre([piste('v1','Groupe')]);d.f.id=id;d.f.titre+=' '+id;return d},un=b.appareil(...['o1','o2','o3','o4'].map(autre));for(const id of ['o1','o2','o3','o4'])await un.faire('caler',['v1'],{},id);
 const [l1,l2,l3]=[...b.lots.keys()];await b.repondre(l1,'prete','{"voix":');await b.repondre(l2,'prete',{voix:{}});b.morceaux.delete((await b.repondre(l3,'prete',{}),A.reponse(b.lots.get(l3),1).sha));await b.travailler();await un.tourner();
 assert.deepEqual(['o1','o2','o3','o4'].map(id=>un.etat(id)),['refusee','refusee','refusee','a-ecouter']);
 assert.match(un.E.de('o1').raison,/arrivé abîmé/);assert.match(un.E.de('o3').raison,/n’est plus dans le dépôt/);
 // Un son rendu abîmé ne se redemande pas sans fin.
 await un.faire('caler',['v1'],{},'o1');await b.travailler();const s=JSON.parse(await b.morceaux.get(A.reponse(b.lots.get(l1),2).sha).text()).voix.v1.parts[0];b.morceaux.set(s,new Blob(['coupé']));await un.tourner();
 assert.deepEqual([un.etat('o1'),un.E.de('o1').raison],['refusee','Ce que l’atelier a rendu est arrivé abîmé : renvoie cette œuvre.']);
 // Une panne que l'on n'attendait pas dit son nom, sans adresse ; celle de l'appareil dit que c'est lui, et quoi faire.
 assert.equal(A.mots(TypeError('Cannot read properties of undefined, at https://a.b/c.js:1')),'Cette action a échoué. À transmettre pour la réparer : TypeError, Cannot read properties of undefined, at une adresse.');
 const fermee=new DOMException('The database connection is closing.','InvalidStateError');assert.ok(A.appareil(fermee)&&!A.appareil(TypeError('x'))&&!A.appareil(null));
 assert.match(A.mots(fermee),/^L’appareil n’a pas pu ranger ou relire ce qu’il garde \(InvalidStateError, The database connection is closing\.\)\. Ferme TURÂTH et rouvre-le/);assert.equal(A.mots(Error('Un vrai refus.')),'Un vrai refus.')
});
test('le magasin de l’appareil : une base que l’appareil a refermée se rouvre toute seule, et une clé illisible se redemande',async()=>{
 const M=new Map(),bases=[];
 const base=()=>({morte:false,close(){},transaction(){if(this.morte)throw new DOMException('The database connection is closing.','InvalidStateError');const t={objectStore:()=>({put:(v,k)=>(M.set(k,v),{}),get:k=>({result:M.get(k)}),delete:k=>(M.delete(k),{})})};setImmediate(()=>t.oncomplete());return t}});
 globalThis.indexedDB={open(){const r={};setImmediate(()=>{bases.push(r.result=base());r.onsuccess()});return r}};globalThis.OeuvresMagasin={dire:e=>e};
 const G=require('./magasin.js'),agir=G.ouvrir('essai',['t']);await agir('t','put','a','k');assert.equal(bases.length,1);
 bases[0].morte=true;assert.equal(await agir('t','get','k'),'a','elle se rouvre au moment de s’en servir');assert.equal(bases.length,2);
 bases[1].onclose();assert.equal(await agir('t','get','k'),'a');assert.equal(bases.length,3,'et dès que l’appareil dit l’avoir refermée');
 bases[2].transaction=()=>{throw new DOMException('Plus de place.','QuotaExceededError')};await assert.rejects(agir('t','put','b','k'),{name:'QuotaExceededError'});assert.equal(bases.length,3,'une autre panne ne se cache pas');
 await G.garderCle('ghp_essai');assert.equal(await G.cle(),'ghp_essai');M.get('github').iv=new Uint8Array(12);await assert.rejects(G.cle(),{code:401,partout:true,message:/ne se lit plus/})
});
test('une œuvre pleine : la voix calée prend la place de son enregistrement',async()=>{
 const cles=Array.from({length:9},(_,i)=>'v'+i),b=envoi(oeuvre(cles.map((k,i)=>piste(k,'Voix '+i,[],String(i).repeat(64)))));
 await b.faire('caler',cles);await b.travailler();await b.tourner();const d=b.d.get('o1');
 assert.deepEqual([d.f.pistes.length,A.voix(d).filter(v=>v.exacte).length,b.partis.length,b.etat()],[16,9,2,'a-ecouter'])
});
test('ce que l’atelier dit d’une voix reste avec l’œuvre : un doute, ou un refus parmi d’autres',async()=>{
 const b=envoi(oeuvre([piste('v1','Groupe'),piste('v2','Solo',[],I)]));await b.faire('caler',['v1','v2']);await b.travailler(DITS,{incertain:'les paroles ne sont pas reconnues'});
 const lot=[...b.lots.values()][0],r=lot.assets[0],x=JSON.parse(await b.morceaux.get(r.label.split(' ')[1]).text());lot.assets=[];x.voix.v2={refus:'illisible'};await b.repondre(lot.id,'prete',x);await b.tourner();
 const d=b.M.reunir(null,JSON.parse(JSON.stringify(b.d.get('o1')))),v=A.resume(d).voix;assert.deepEqual([v[0].doute,v[1].refus],['les paroles ne sont pas reconnues','illisible'])
 // la première paraît : l'œuvre est en ligne, et la seconde ne repart que si elle s'est perdue en route
 b.juger();await b.faire('publier');await b.travailler();await b.tourner();const o=b.d.get('o1'),refus=()=>A.resume(o).voix[1].refus;assert.deepEqual([b.etat(),refus()],['publiee','illisible']);
 o.suivi.v2.refus='cet enregistrement n’est plus là : envoie-le de nouveau';assert.equal(b.etat(),'a-envoyer');o.suivi.v2.seul=true;assert.deepEqual([b.etat(),refus()],['publiee',''])
});
