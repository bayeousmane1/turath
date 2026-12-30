/* Récitations pour tous : les règles, et l'envoi devant un dépôt d'essai. Usage : node --test server/android/recitations/recitations.test.cjs */
const {test}=require('node:test'),a=require('node:assert/strict'),{createHash}=require('node:crypto');
globalThis.RecitationsCoeur=require('./coeur');const C=globalThis.RecitationsCoeur,Envoi=require('./envoi');
const R={nom:'Ibrahîm Diallo',lecture:'h',maniere:'',source:'Enregistré au daara',accord:'Lui-même'},SHA='0'.repeat(64),S40='a'.repeat(40);
/* Cinq versets, dont le troisième n'a pas été entendu : la machine le place entre ses voisins, et demande d'écouter ses deux coupes. */
const DECOUPE=()=>({sourates:[97],versets:{'97:1':[200,5000],'97:2':[5000,8000],'97:3':[8000,8400],'97:4':[8400,14000],'97:5':[14000,17000]},manque:[],muets:['97:3'],duree:17500,son:{octets:9,sha256:SHA,parts:[]},extraits:[[S40,900,2000,18000,1000]],
 coupes:[{avant:'97:2',apres:'97:3',fin:8000,debut:8000,doute:'incertain',places:[[7000,7000],[8000,8000],[8400,8400]]},{avant:'97:3',apres:'97:4',fin:8400,debut:8400,doute:'absent',places:[[8000,8000],[8400,8400],[9500,9600]]}]});

test('un récitant : ce qui lui manque, et une adresse qui ne change plus',()=>{
 a.deepEqual(C.manques(R),[]);a.deepEqual(C.manques({nom:' ',lecture:'x',maniere:'chant'}),['nom','lecture','maniere','source','accord']);
 a.equal(C.adresse(R,()=>false),'ibrahim-diallo');a.equal(C.adresse({...R,lecture:'w'},()=>false),'ibrahim-diallo-warsh');a.equal(C.adresse(R,x=>x==='ibrahim-diallo'),'ibrahim-diallo-2');
 a.equal(C.adresse({...R,nom:'الشيخ'},()=>false),'recitant');a.match(C.adresse({nom:'Un nom très long '.repeat(6),lecture:'w',maniere:'enseignement'},x=>!x.endsWith('-2')),/^[a-z0-9][a-z0-9-]{0,38}-2$/);
});
test('des adresses : une sourate rangée par son numéro donne tout le dossier',()=>{
 const d=C.liens('https://site.net/afs/001.mp3');a.ok(d.dossier);a.equal(d.liens.length,114);a.deepEqual(d.liens[35],{lien:'https://site.net/afs/036.mp3',sourate:36});
 a.equal(C.liens('https://site.net/afs/').liens[113].lien,'https://site.net/afs/114.mp3');a.equal(C.liens('https://site.net/x/036.m4a?jeton=1').liens[1].lien,'https://site.net/x/002.m4a?jeton=1');
 a.deepEqual(C.liens('https://site.net/yasin.mp3\nhttps://site.net/mulk.mp3 https://site.net/mulk.mp3').liens.map(x=>x.lien),['https://site.net/yasin.mp3','https://site.net/mulk.mp3']);
 a.equal(C.liens('https://site.net/afs/250.mp3').liens.length,1);a.equal(C.liens('http://site.net/001.mp3').mauvais,'http://site.net/001.mp3');a.deepEqual(C.liens('  ').liens,[]);
 a.deepEqual(C.sourates('78-80, 1 36'),[1,36,78,79,80]);a.equal(C.sourates('').length,114);for(const x of ['0','115','5-2','x'])a.equal(C.sourates(x),null,x);
});
test('un récitant entier : le ZIP d’un partage, un dossier partagé, des fichiers choisis un par verset',()=>{
 const zip='https://drive.google.com/file/d/1exempleExempleExempleExemple12345/view?usp=sharing',d=C.liens(zip);
 a.deepEqual([d.liens,d.dossier,d.mauvais],[[{lien:zip,sourate:0}],false,'']);a.ok(d.paquet&&!d.partage,'un fichier de Google Drive est peut-être un ZIP : on peut dire quelles sourates y prendre');a.ok(C.liens('https://site.net/x/Hady.ZIP?dl=1').paquet);a.equal(C.liens('https://site.net/yasin.mp3').paquet,undefined);a.equal(C.liens(zip+' https://site.net/a.mp3').paquet,undefined);a.equal(C.nommer(zip),'Un enregistrement en ligne');a.equal(C.nommer('https://site.net/x/Hady%20Tour%C3%A9.zip?dl=1'),'Hady Touré.zip');a.equal(C.nommer('https://site.net/%E0%A4%A.zip'),'%E0%A4%A.zip');
 const la='https://drive.google.com/drive/folders/1exempleDossierExempleDossier1234?usp=sharing',f=C.liens(la);a.deepEqual(f,{liens:[{lien:la,sourate:0}],dossier:false,partage:true,mauvais:''});a.equal(C.nommer(la),'Un dossier partagé');
 for(const s of [la,la.replace('/drive/','/drive/u/0/'),la.replace('?usp=sharing','/')]){a.ok(C.dossierDrive(s),s);a.equal(C.liens(s).liens.length,1,s)}for(const s of [zip,'','https://drive.google.com/drive/my-drive'])a.ok(!C.dossierDrive(s),s);
 a.equal(C.liens('https://drive.google.com/drive/my-drive').mauvais,'https://drive.google.com/drive/my-drive');a.equal(C.liens(la+' '+zip).partage,undefined);
 a.deepEqual(C.trier(['036001.mp3','Hady_036_002.MP3','036.mp3','999001.mp3','036001.m4a','036003.zip']),{versets:[[0,'036001.mp3'],[1,'036002.mp3']],autres:[2,3,5]});
});
test('les coupes : trancher, déplacer, dire qu’un verset n’y est pas',()=>{
 const r=C.decoupe(DECOUPE()),x={juges:{},absents:[]};
 a.deepEqual(C.coupes(r,x).map(c=>[c.cle,c.muet]),[['97:2>97:3','97:3'],['97:3>97:4','97:3']]);a.equal(C.restent(r,x).length,2);
 const [un,deux]=C.coupes(r,x);
 a.deepEqual(C.deplacer(un,[8000,8000],-1),[7000,7000]);a.deepEqual(C.deplacer(un,[7000,7000],-1),[6800,6800]);a.deepEqual(C.deplacer(deux,[8400,8400],1),[9500,9600]);a.deepEqual(C.deplacer(deux,[8400,8400],1,true),[8600,8600]);
 x.juges={'97:2>97:3':[7000,7000],'97:3>97:4':[9500,9600]};a.equal(C.restent(r,x).length,0);
 a.deepEqual(C.placer(r,x),{versets:{'97:1':[200,5000],'97:2':[5000,7000],'97:3':[7000,9500],'97:4':[9600,14000],'97:5':[14000,17000]},fautes:[]});
 x.juges={'97:2>97:3':[8400,8400],'97:3>97:4':[8000,8000]};a.deepEqual(C.placer(r,x).fautes,['97:2>97:3','97:3>97:4']);
 // Le verset n'a pas été dit : ses deux coupes n'en font qu'une, entre ses voisins.
 x.absents=['97:3'];x.juges={};const [c,...autres]=C.coupes(r,x);a.equal(autres.length,0);a.deepEqual([c.cle,c.fin,c.debut,c.muet],['97:2>97:4',8000,8400,'']);a.deepEqual(c.places,[[7000,7000],[8000,8000],[8400,8400],[9500,9600]]);
 x.juges={'97:2>97:4':[8000,8400]};const {versets,fautes}=C.placer(r,x);a.deepEqual(fautes,[]);a.deepEqual(Object.keys(versets),['97:1','97:2','97:4','97:5']);
 a.deepEqual(C.morceau(r,5500,8000),{sha:S40,de:4500,duree:2500,entier:16000});a.deepEqual(C.morceau(r,0,2500),{sha:S40,de:1000,duree:500,entier:16000});a.deepEqual(C.deplacer({...deux,places:[]},[17400,17400],1),[17500,17500],'jamais plus loin que la fin de l’enregistrement');a.equal(C.morceau(r,0,1900),null);
});
test('le premier ou le dernier verset d’un enregistrement n’a qu’un bord à écouter',()=>{
 const d=DECOUPE();d.coupes=[{avant:'',apres:'97:1',fin:200,debut:200,doute:'incertain',places:[[200,200]]},{avant:'97:5',apres:'',fin:17000,debut:17000,doute:'faible',places:[[17000,17000]]}];d.muets=['97:5'];
 const r=C.decoupe(d);a.deepEqual(C.coupes(r).map(c=>c.cle),['>97:1','97:5>']);a.deepEqual(C.coupes(r,{absents:['97:5']}).map(c=>c.cle),['>97:1']);
 a.deepEqual(C.placer(r,{juges:{'>97:1':[400,400],'97:5>':[16500,16500]}}).versets['97:5'],[14000,16500]);
});
test('ce que la machine rend se contrôle avant d’être cru',()=>{
 for(const [k,v] of Object.entries({sourates:[115],versets:{'1:1':[0]},manque:['x'],muets:null,duree:-1,son:{octets:0,sha256:SHA},extraits:[[S40,1,0,1]],coupes:[{avant:'97:9',apres:'',fin:1,debut:1,places:[]}]}))a.throws(()=>C.decoupe({...DECOUPE(),[k]:v}),/abîmé/,k);
 a.throws(()=>C.decoupe(null),/abîmé/);
 a.deepEqual([C.decoupe(DECOUPE()).autres,C.decoupe(DECOUPE()).refus],[{},[]]);
 const r=C.decoupe({...DECOUPE(),autres:{13:14,0:3,7:'x'},refus:[['109.mp3','Ce fichier\nne contient pas de son'],'x',['y']]});a.deepEqual([r.autres,r.refus],[{13:14},[['109.mp3','Ce fichier ne contient pas de son']]]);
 const bon={v:1,sorte:'coran',n:2,geste:'couper',id:'essai',recitant:R,son:{octets:9,sha256:SHA,parts:[S40]}},lot=d=>({body:C.corps(d)});
 a.equal(C.demande(lot(bon)).recitant.nom,R.nom);a.ok(C.demande(lot({...bon,son:{lien:'https://a.b/001.mp3'}})));a.ok(C.demande(lot({v:1,sorte:'coran',n:1,geste:'retirer',id:'essai'})));
 for(const x of [{sorte:'q'},{n:0},{geste:'x'},{id:'../x'},{recitant:null},{son:null},{son:{octets:9,sha256:'x'}}])a.equal(C.demande(lot({...bon,...x})),null,JSON.stringify(x));a.equal(C.demande({body:null}),null);
});
test('les 114 sourates d’un récitant',()=>{
 const comptes=Array.from({length:114},(_,i)=>i===96?5:10),l=[{geste:'couper',etape:'rendue',r:C.decoupe(DECOUPE()),sourates:[97],juges:{},absents:[]},{geste:'couper',etape:'attente',sourates:[36]},{geste:'couper',etape:'refusee',sourates:[2,3]}];
 const c=C.carte({sourates:{1:[1,900,10],2:[1,900,10],4:[2,50,3]}},l,comptes);
 a.deepEqual([1,2,3,4,5,36,97].map(s=>c[s-1].etat),['ligne','ligne','refusee','partie','','route','ecouter']);a.equal(c[3].la,3);
});

/* ---- L'envoi, devant un dépôt d'essai ---- */

const sha1=b=>createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
function monde(){
 const tiroirs={envois:new Map(),sons:new Map(),recitants:new Map()},lots=new Map(),blobs=new Map(),m={appels:0,pannes:[],suite:0,voix:[],lots,blobs,tiroirs,depots:0};
 const panne=()=>{const p=m.pannes.shift();if(p)throw Object.assign(Error(p.dit||'Internet ne répond pas.'),p)};
 m.G={async agir(n,op,...x){const t=tiroirs[n];return op==='put'?void t.set(x[1],structuredClone(x[0])):op==='getAll'?structuredClone([...t.values()]):op==='get'?t.get(x[0]):void t.delete(x[0])}};
 m.D={async deposer(b,{avance}={}){panne();m.depots++;const o=Buffer.from(await b.arrayBuffer()),s=sha1(o);blobs.set(s,o);avance?.(1);return s},async prendre(s){return new Blob([blobs.get(s)])},async etat(){return {v:1,voix:m.voix}},
  async lots(){return structuredClone([...lots.values()].filter(x=>x.id<=(m.tarde??Infinity)).reverse())},async lot(n){return structuredClone(lots.get(n)||null)},async ouvrir(id,name,body){panne();const lot={id:++m.suite,name,body,draft:true,assets:[]};lots.set(lot.id,lot);return lot},
  async ecrire(n,name,body){Object.assign(lots.get(n),{name,body});return lots.get(n)},async effacer(n){lots.delete(n)},async appeler(){m.appels++}};
 m.repondre=(n,etat,r)=>{const lot=lots.get(n),o=Buffer.from(JSON.stringify(r)),s=sha1(o);blobs.set(s,o);lot.assets.push({name:`reponse-${C.demande(lot).n}.json`,label:`${etat} ${s} ${o.length}`})};
 m.neuf=()=>Envoi({D:m.D,G:m.G,empreinte:async()=>SHA,dormir:async()=>{}});return m
}
const etats=E=>E.tous().map(C.etat);
test('de l’envoi à la publication, une coupure au milieu',async()=>{
 const m=monde(),E=m.neuf(),son=new Blob([new Uint8Array(9e6)]);
 await E.ajouter('ibrahim-diallo',R,[{blob:son,nom:'097.mp3'},{lien:'https://a.b/036.mp3',nom:'36',sourate:36}]);
 m.pannes=[null,{partout:true,code:0}];await a.rejects(E.avancer(),/Internet/);a.deepEqual(etats(E),['envoi','file']);a.equal(m.depots,1);
 const F=m.neuf();await F.charger();await F.avancer();      // l'application redémarre : seuls les deux morceaux qui manquaient partent
 a.equal(m.depots,3);a.deepEqual(etats(F),['attente','attente']);a.equal(m.appels,2);
 const [x,y]=F.tous(),d=C.demande(m.lots.get(x.lot));a.deepEqual([d.n,d.geste,d.son.octets,d.son.parts.length,C.demande(m.lots.get(y.lot)).son.lien],[1,'couper',9e6,3,'https://a.b/036.mp3']);
 m.repondre(x.lot,'prete',DECOUPE());m.repondre(y.lot,'refusee',{raison:'Rien à cette adresse (404).'});
 a.deepEqual((await F.suivre()).map(([,k])=>k).sort(),['refusee','rendue']);a.deepEqual(etats(F),['ecouter','refusee']);a.equal(F.de(y.id).raison,'Rien à cette adresse (404).');a.equal(m.tiroirs.sons.size,0);
 a.deepEqual(await F.publier([x.id]),[]);a.equal(C.etat(F.de(x.id)),'ecouter','rien ne part avant l’écoute');
 await F.juger(x.id,'97:2>97:3',[8400,8400]);await F.juger(x.id,'97:3>97:4',[8000,8000]);a.equal(C.etat(F.de(x.id)),'prete');
 a.deepEqual((await F.publier([x.id])).map(x=>x.id),[x.id]);a.equal(C.etat(F.de(x.id)),'ecouter','un verset sans durée est à refaire');
 await F.juger(x.id,'97:2>97:3',[7000,7000]);await F.juger(x.id,'97:3>97:4',[9500,9600]);await F.publier([x.id]);await F.avancer();
 const p=C.demande(m.lots.get(x.lot));a.deepEqual([p.n,p.geste,p.versets['97:3'],p.son.parts],[2,'publier',[7000,9500],[]]);a.equal(C.etat(F.de(x.id)),'publication');
 m.repondre(x.lot,'publiee',{sourates:[97],manque:{}});a.deepEqual((await F.suivre()).map(([x,k])=>[x.nom,k]),[['097.mp3','publiee']]);a.equal(m.lots.size,1);
 await F.renoncer(y.id);a.deepEqual([m.lots.size,F.tous().length,m.tiroirs.envois.size],[0,0,0]);
});
test('l’appareil ne peut plus rien ranger : aucun envoi n’est dit « à revoir », rien ne part, et tout reprend ensuite',async()=>{
 const m=monde(),E=m.neuf(),agir=m.G.agir;let plein=false;
 m.G.agir=async(n,op,...x)=>{if(plein&&op==='put')throw new DOMException('The database connection is closing.','InvalidStateError');return agir(n,op,...x)};
 await E.ajouter('essai',R,[{lien:'https://a.b/097.mp3',nom:'97',sourate:97}]);plein=true;
 await a.rejects(E.ajouter('essai',R,[{lien:'https://a.b/098.mp3',nom:'98',sourate:98}]),{name:'InvalidStateError'});a.equal(E.tous().length,1,'ce qui n’a pas pu se ranger ne reste pas dans la liste');
 await a.rejects(E.avancer(),err=>err.partout===true&&err.name==='Error'&&/^L’appareil n’a pas pu ranger ou relire ce qu’il garde \(InvalidStateError/.test(err.message));
 const [x]=E.tous();a.deepEqual([x.etape,x.raison,m.lots.size,m.tiroirs.envois.get(x.id).etape],['file','',0,'file'],'l’envoi attend, tel qu’il était, sans rien d’écrit à moitié');
 plein=false;await E.avancer();a.deepEqual([E.tous()[0].etape,m.lots.size],['attente',1],'dès que l’appareil range de nouveau, il part')
});
test('la liste de GitHub tarde à montrer un lot tout neuf : l’envoi reste là',async()=>{
 const m=monde(),E=m.neuf();await E.ajouter('essai',R,[{lien:'https://a.b/036.mp3',nom:'36',sourate:36}]);await E.avancer();
 m.tarde=0;a.deepEqual(await E.suivre(),[]);a.deepEqual([etats(E),m.tiroirs.envois.size],[['attente'],1]);
 delete m.tarde;m.repondre(E.tous()[0].lot,'refusee',{raison:'Non.'});await E.suivre();a.deepEqual(etats(E),['refusee']);
 m.lots.clear();await E.suivre();a.deepEqual([E.tous().length,m.tiroirs.envois.size],[0,0],'un autre appareil y a renoncé');
});
test('un dossier partagé : on n’y prend que ce que l’on veut, et ce qui ne s’ouvre pas est dit',async()=>{
 const m=monde(),E=m.neuf(),lien='https://drive.google.com/drive/folders/1exempleDossierExempleDossier1234';
 await E.ajouter('essai',R,[{lien,nom:C.nommer(lien),sourate:0,sourates:[13,85]}]);await E.avancer();const [x]=E.tous(),d=C.demande(m.lots.get(x.lot));
 a.deepEqual([d.geste,d.son,d.sourates,x.sourates],['couper',{lien},[13,85],[13,85]]);
 m.repondre(x.lot,'publiee',{ouvert:1,rates:[['013.m4a','cet enregistrement ne contient pas de son']]});
 a.deepEqual((await E.suivre()).map(([x,k,l])=>[x.nom,k,l]),[['Un dossier partagé','publiee',[['013.m4a','cet enregistrement ne contient pas de son']]]]);a.equal(E.tous().length,0);
});
test('une publication refusée repart telle quelle',async()=>{
 const m=monde(),E=m.neuf();await E.ajouter('essai',R,[{lien:'https://a.b/097.mp3',nom:'97',sourate:97}]);await E.avancer();const [x]=E.tous();
 m.repondre(x.lot,'prete',DECOUPE());await E.suivre();await E.absent(x.id,'97:3');await E.juger(x.id,'97:2>97:4',[8000,8400]);await E.publier([x.id]);await E.avancer();
 m.repondre(x.lot,'refusee',{raison:'Il n’y a plus de place.'});await E.suivre();a.equal(C.etat(E.de(x.id)),'refusee');
 await E.renvoyer(x.id);await E.avancer();const d=C.demande(m.lots.get(x.lot));a.deepEqual([d.n,d.geste,'97:3' in d.versets],[3,'publier',false]);
});
test('un autre appareil retrouve ce qui est en route, et sait quand c’est fini',async()=>{
 const m=monde(),E=m.neuf();await E.ajouter('essai',R,[{lien:'https://a.b/097.mp3',nom:'Al-Qadr',sourate:97}]);await E.avancer();const [x]=E.tous();m.repondre(x.lot,'prete',DECOUPE());
 const autre={...m,...monde()},F=Envoi({D:m.D,G:autre.G,empreinte:async()=>SHA,dormir:async()=>{}});await F.suivre();const [y]=F.tous();
 a.deepEqual([C.etat(y),y.voix,y.recitant.nom,y.nom,y.sourates],['ecouter','essai',R.nom,'Al-Qadr',[97]]);
 await E.suivre();await E.absent(x.id,'97:3');await E.juger(x.id,'97:2>97:4',[8000,8400]);await E.publier([x.id]);await E.avancer();await F.suivre();a.equal(C.etat(F.tous()[0]),'publication');
 m.repondre(x.lot,'publiee',{sourates:[97]});await E.suivre();await F.suivre();a.deepEqual([E.tous().length,F.tous().length],[0,0]);
});
test('la photo d’une voix : le carré que l’on garde, puis son envoi',async()=>{
 const {x,y,...q}=C.cadre(1000,2000);a.deepEqual(q,{gx:0,gy:300,c:1000});a.deepEqual([x,y],[.5,.4]);
 for(const p of [{x:0,y:0,z:2},{x:1,y:1,z:3.3},{x:-4,y:9,z:99},{x:.5,y:.5,z:.2}])for(const [l,h] of [[640,480],[400,401],[120,3000]]){const q=C.cadre(l,h,p);a.ok(q.gx>=0&&q.gy>=0&&q.gx+q.c<=l+1e-9&&q.gy+q.c<=h+1e-9&&q.c>=Math.min(l,h)/4-1e-9,JSON.stringify([p,l,h,q]))}
 const m=monde(),E=m.neuf(),j=n=>new Blob([new Uint8Array(n)]);
 await E.photo('sudais','As-Sudais',j(900),'data:1');await E.photo('sudais','As-Sudais',j(1200),'data:2');a.equal(E.tous().length,1,'la dernière choisie remplace l’autre');await E.photo('t-essai','Essai',null);await E.avancer();
 const l=[...m.lots.values()].map(C.demande);a.deepEqual(l.map(d=>[d.geste,d.id,d.photo.length,d.recitant]),[['photo','sudais',40,undefined],['photo','t-essai',0,undefined]]);a.equal(m.blobs.get(l[0].photo).length,1200);
 a.deepEqual(E.tous().map(x=>[C.etat(x),x.nom,x.apercu]),[['publication','Photo · As-Sudais','data:2'],['publication','Photo · Essai','']]);
 for(const [k,etat] of [[E.tous()[0].lot,'publiee'],[E.tous()[1].lot,'refusee']])m.repondre(k,etat,{raison:'Non.'});a.deepEqual((await E.suivre()).map(([x,k])=>[x.voix,k]).sort(),[['sudais','publiee'],['t-essai','refusee']]);
 const bon=x=>C.demande({body:C.corps({v:1,sorte:'coran',n:1,geste:'photo',id:'sudais',photo:'',...x})});a.ok(bon({}));for(const x of [{photo:'abc'},{photo:undefined},{id:'../x'},{id:'A'}])a.equal(bon(x),null,JSON.stringify(x));
});
test('un brouillon d’une autre origine ne dérange pas ; un retrait et une fiche partent sans son',async()=>{
 const m=monde(),E=m.neuf();await m.D.ouvrir('x','Une note','Écrite à la main');await E.retirer('essai',R,[36]);await E.corriger('essai',{...R,nom:'Un autre nom'});await E.avancer();
 a.deepEqual([...m.lots.values()].slice(1).map(l=>{const d=C.demande(l);return [d.geste,d.sourates,d.recitant.nom]}),[['retirer',[36],R.nom],['fiche',[],'Un autre nom']]);a.deepEqual(await E.suivre(),[]);a.equal(E.tous().length,2);
 await a.rejects(E.ajouter('essai',R,[{blob:{size:5e8},nom:'gros.wav'}]),/400 Mo/);
});
