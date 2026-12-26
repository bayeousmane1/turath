const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('./coeur.js'),controler=require('./controler.cjs');
const ici=path.join(__dirname,'exemple'),json=f=>JSON.parse(fs.readFileSync(path.join(ici,f),'utf8'));
const cat=C.catalogue(json('catalogue.json')),fiche=id=>C.fiche(json(cat.par.get(id).fiche.fichier),cat.par.get(id));
const jardin=fiche('exemple-jardin'),d=Object.fromEntries(jardin.voix.map(v=>[v.id,C.deplier(v)]));
/* Une voix écrite à la main : introduction, vers 0 (deux fois), vers 1, refrain, vers 2, puis le vers 0 qui revient. */
const cle=n=>String(n).padStart(32,'0');
const voix=(morceaux,reperes,duree=60000)=>({id:'essai',nom:'Essai',style:'kurel',duree,octets:1e6,tete:'A'.repeat(200),reperes,morceaux:morceaux.map(([t,o,v,g],i)=>[t,o,cle(i),v,g])});
const v1=voix([[0,100,-1,0],[2000,300,0,1],[8000,310,0,0],[14000,320,1,1],[20000,200,-1,0],[24000,330,2,1],[30000,340,0,1]],
 [[2100,0,1],[5000,0,2],[8100,0,0],[11000,0,2],[14100,1,1],[17000,1,2],[20100,-1,0],[24100,2,1],[27000,2,2],[30100,0,1],[33000,0,2]],36000);
const D=C.deplier(v1);

test('le jeu d’essai passe par les règles de l’application, octet par octet',()=>{
 const r=controler(ici);a.deepEqual([r.qasaid,r.voix],[2,6]);a.ok(cat.l.every(q=>q.exemple));
 a.deepEqual(C.compter(jardin.voix),{voix:5,kurel:3,rajass:2});a.equal(C.decompte(jardin.voix),'3 Kurel · 2 Rajass')
});
test('un catalogue douteux est refusé en entier',()=>{
 for(const gate of [c=>c.v=2,c=>c.du='hier',c=>c.qasaid[0].id='../x',c=>c.qasaid[1].id=c.qasaid[0].id,c=>c.qasaid[0].vers=0,c=>c.qasaid[0].voix=[],c=>c.qasaid[0].voix[0].style='autre',
  c=>c.qasaid[0].fiche.fichier='qasaid/exemple-jardin-00000000.json',c=>c.qasaid[0].url='https://ailleurs',c=>c.qasaid[0].titre=' ',c=>c.qasaid[0].exemple='oui',c=>delete c.qasaid]){
  const c=json('catalogue.json');gate(c);a.equal(C.catalogue(c),null,String(gate))
 }
 // Les adresses de l'onglet (#qasaid/cache…) ne peuvent pas être prises par une qaṣîda.
 const nommer=id=>{const c=json('catalogue.json'),q=c.qasaid[0];q.id=id;q.fiche.fichier=`qasaid/${id}-${q.fiche.sha256.slice(0,8)}.json`;return C.catalogue(c)};
 a.ok(nommer('cachette'));for(const id of ['cache','essai','cheikh','recueil','fil','x','A-b'])a.equal(nommer(id),null,id);
 a.equal(C.catalogue(null),null);a.equal(C.catalogue([]),null);a.deepEqual(C.catalogue({v:1,du:'2026-01-01',qasaid:[]}).l,[])
});
test('de une à cinq voix, jamais six',()=>{
 const c=json('catalogue.json'),q=c.qasaid[0];q.voix.push({...q.voix[0],id:'sixieme'});a.equal(C.catalogue(c),null);
 const f=structuredClone(jardin);f.voix.push({...f.voix[0],id:'sixieme'});a.equal(C.fiche(f),null);
 f.voix=[];a.equal(C.fiche(f),null);f.voix=[jardin.voix[0]];a.ok(C.fiche(f))
});
test('une fiche abîmée, sans source ou sans accord n’est pas lue',()=>{
 for(const gate of [f=>f.schema='x',f=>f.source.texte='',f=>f.vers[0][0]=' ',f=>f.vers[0].push('a','b'),f=>f.voix[0].accord='',f=>delete f.voix[0].source,f=>f.voix[0].depot='autre-depot',f=>f.voix[0].fichier='voix/x.weba',
  f=>f.voix[0].reperes.reverse(),f=>f.voix[0].reperes[0][1]=8,f=>f.voix[0].morceaux[1][0]+=1,f=>f.voix[0].morceaux[1][2]='z'.repeat(32),f=>f.voix[0].morceaux[0][0]=20,f=>f.voix[0].octets=10,f=>f.voix[0].morceaux[1][3]=99,
  f=>f.voix[0].url='https://ailleurs',f=>f.vers=[],f=>f.voix[0].tete='<script>',f=>f.parties=[[9,'x']]]){
  const f=structuredClone(jardin);gate(f);a.equal(C.fiche(f,cat.par.get('exemple-jardin')),null,String(gate))
 }
 // Une fiche qui ne va pas avec son annonce n'est pas lue non plus.
 a.equal(C.fiche(structuredClone(jardin),cat.par.get('exemple-barque')),null)
});
test('le vers à un instant donné, par recherche binaire',()=>{
 const au=ms=>{const r=C.versA(v1,ms);return[r.vers,r.moitie]};
 a.deepEqual([0,2099,2100,4999,5000,8100,14100,17000,20100,24099,24100,35999].map(au),[[-1,1],[-1,1],[0,1],[0,1],[0,2],[0,1],[1,1],[1,2],[-1,1],[-1,1],[2,1],[0,2]]);
 let lus=0;const long=Array.from({length:4096},(_,i)=>[i*10,i,1]),espion=new Proxy(long,{get:(l,k)=>{if(/^\d+$/.test(String(k)))lus++;return l[k]}});
 a.equal(C.dernier(espion,20475,r=>r[0]),2047);a.ok(lus<=13,lus+' lectures');
 a.equal(C.dernier([],5),-1);a.deepEqual([0,1999,2000,35999].map(ms=>C.morceauA(D,ms)),[0,0,1,6]);
 a.deepEqual([2000,4999,5000,7999].map(ms=>C.moitieA(D.m[1],ms)),[1,1,2,2])
});
test('les octets d’un morceau suivent la tête, sans trou',()=>{
 const tete=C.octetsDe(v1.tete);a.equal(D.m[0].a,tete);for(let i=1;i<D.m.length;i++)a.equal(D.m[i].a,D.m[i-1].b);
 a.equal(D.poids,1900);a.deepEqual(D.m.map(x=>x.reprise),[false,false,true,false,false,false,false]);a.deepEqual(D.m[1].moities,[5000]);a.equal(C.deplier(v1),D)
});
test('un vers, ses reprises, ses voisins',()=>{
 a.deepEqual([1,2,3,4].map(i=>C.passage(D,i)),[[1,2],[1,2],[3,3],[4,4]]);
 a.deepEqual([0,1,2].map(v=>C.depart(D,v)),[1,3,5]);a.equal(C.depart(D,0,3),6);a.equal(C.depart(D,1,5),3);a.equal(C.depart(D,9),5);
 a.deepEqual([0,1,2,3,4,5,6].map(i=>C.voisin(D,i,1)),[1,3,3,5,5,6,-1]);a.deepEqual([0,1,2,3,4,5,6].map(i=>C.voisin(D,i,-1)),[-1,-1,-1,1,3,3,5])
});
test('changer de voix reprend au même vers',()=>{
 for(const de of Object.values(d))for(const vers of Object.values(d))for(const x of de.m){
  const r=C.changer(de,x.i,vers);if(x.vers>=0){a.equal(r.vers,x.vers);a.equal(vers.m[r.i].debut,r.debut);a.equal(vers.m[r.i].reprise,false)}
 }
 a.equal(C.changer(D,0,d['voix-a']).i,0);                                  // dans l'introduction : au début
 a.equal(C.changer(D,4,d['voix-a']).vers,2);                               // pendant un refrain : au vers qui vient
 const court=C.deplier(voix([[0,100,1,1],[3000,100,3,1]],[[10,1,1],[3010,3,1]],6000));
 a.equal(C.changer(d['voix-a'],0,court).vers,1);a.equal(C.changer(d['voix-a'],2,court).vers,3);a.equal(C.changer(d['voix-a'],7,court).vers,3);a.deepEqual(C.changer(null,0,court),{i:0,vers:1,debut:0})
});
const suite=(regles,i=0,max=60)=>{const l=[];let x={i,tour:1};while(x&&l.length<max){l.push(x.i);x=C.suivant(D,x,regles)}return l};
test('écoute suivie, chaque vers une, trois ou cinq fois, reprises comprises ou sautées',()=>{
 a.deepEqual(suite(),[0,1,2,3,4,5,6]);a.deepEqual(suite({fois:3}),[0,1,2,1,2,1,2,3,3,3,4,5,5,5,6,6,6]);
 a.deepEqual(suite({sans:true}),[0,1,3,4,5,6]);a.deepEqual(suite({sans:true,fois:3}),[0,1,1,1,3,3,3,4,5,5,5,6,6,6]);
 a.equal(suite({fois:5}).filter(i=>i===3).length,5);a.deepEqual(C.FOIS,[1,3,5]);a.deepEqual([C.VITESSES[0],C.VITESSES.at(-1)],[.75,1.25])
});
test('la boucle d’un passage se répète, puis la lecture continue',()=>{
 const B=C.boucle(D,0,1,3);a.deepEqual([B.x,B.y],[1,3]);a.deepEqual(suite({boucle:B},1),[1,2,3,1,2,3,1,2,3,4,5,6]);
 a.equal(C.suivant(D,{i:3,tour:3},{boucle:B}).fini,true);a.deepEqual(suite({boucle:B,sans:true},1),[1,3,1,3,1,3,4,5,6]);
 a.deepEqual([C.boucle(D,1,1,5).x,C.boucle(D,1,1,5).y],[3,3]);a.equal(C.boucle(D,2,1,3),null);a.equal(C.boucle(D,0,7,3),null);
 a.equal(C.boucle(D,0,0,3,6).x,6);a.deepEqual(suite({boucle:C.boucle(D,0,0,3,6)},6),[6,6,6]);
 a.deepEqual(suite({boucle:C.boucle(D,0,0,Infinity)},1,7),[1,2,1,2,1,2,1])
});
test('le vers demandé, puis les deux suivants',()=>{
 a.deepEqual(C.preparer(D,1),[2,3,4,5]);a.deepEqual(C.preparer(D,3),[4,5,6]);a.deepEqual(C.preparer(D,6),[]);
 a.deepEqual(C.preparer(d['voix-a'],2),[3,4]);a.deepEqual(C.preparer(d['groupe-2'],0),[1,2,3,4,5]);a.deepEqual(C.preparer(d['voix-a'],7),[])
});
test('pas téléchargée, partielle, en cours, prête',()=>{
 const g=new Set;a.equal(C.etat(D,g).etat,'absente');g.add(cle(1));let e=C.etat(D,g);a.deepEqual([e.etat,e.n,e.octets],['partielle',1,300]);a.equal(e.pour,15);
 a.equal(C.etat(D,g,true).etat,'en-cours');a.equal(C.versGarde(D,0,g),false);g.add(cle(2));a.equal(C.versGarde(D,0,g),true);a.equal(C.versGarde(D,1,g),false);a.equal(C.versGarde(D,99,g),true);
 D.m.forEach(x=>g.add(x.cle));e=C.etat(D,g,true);a.deepEqual([e.etat,e.pour],['prete',100])
});
test('une voix entière : seulement ce qui manque, en peu de demandes',()=>{
 const g=new Set([cle(2),cle(3)]),l=C.lots(D,g);a.deepEqual(l.map(x=>[x.a,x.b,x.m.map(m=>m.i)]),[[D.m[0].a,D.m[1].b,[0,1]],[D.m[4].a,D.m[6].b,[4,5,6]]]);
 a.deepEqual(C.lots(D,new Set,500).map(x=>x.m.map(m=>m.i)),[[0,1],[2],[3],[4],[5],[6]]);
 a.deepEqual(C.lots(D,new Set(D.m.map(x=>x.cle))),[])
});
test('filtres : cheikh, style, mots, téléchargées',()=>{
 const l=cat.l,ids=o=>C.filtrer(l,o).map(q=>q.id);
 a.deepEqual(ids({}),['exemple-barque','exemple-jardin']);a.deepEqual(ids({maitre:'Second jeu d’essai'}),['exemple-barque']);
 a.deepEqual(ids({style:'kurel'}),['exemple-jardin']);a.deepEqual(ids({style:'rajass'}),['exemple-barque','exemple-jardin']);
 a.deepEqual(ids({mots:'JARDIN matin'}),['exemple-jardin']);a.deepEqual(ids({mots:'pecheur'}),['exemple-barque']);a.deepEqual(ids({mots:'البستان'}),['exemple-jardin']);a.deepEqual(ids({mots:'zzz'}),[]);
 a.deepEqual(ids({mots:'voix d essai c'}),['exemple-barque']);a.deepEqual(ids({gardees:q=>q.vers===4}),['exemple-barque']);a.deepEqual(ids({style:'kurel',gardees:q=>q.vers===4}),[]);
 a.deepEqual(ids({mots:'grand',nom:()=>'Grand maître'}),['exemple-barque','exemple-jardin'])
});
/* Un grand catalogue écrit à la main : des titres ordinaires, sans rapport avec la religion. */
const sha=n=>n.toString(16).padStart(64,'0');
const ligne=(i,titre,plus={})=>({id:'essai-'+i,maitre:'Maître d’essai',titre,vers:4,fiche:{fichier:`qasaid/essai-${i}-${sha(i).slice(0,8)}.json`,octets:500,sha256:sha(i)},voix:[{id:'voix-a',nom:'Voix d’essai A',style:'rajass',duree:9000,octets:9000}],...plus});
const grand=(l,recueils)=>C.catalogue({v:1,du:'2026-01-01',...(recueils?{recueils}:{}),qasaid:l});
const SAISONS={id:'les-saisons',titre:'Les saisons du verger',genre:'suite'},LETTRES={id:'lettres',titre:'Cahier des lettres',arabe:'دَفْتَرُ الْحُرُوفِ',genre:'poemes'};
const verger=()=>[ligne(1,'Le marché du soir'),ligne(2,'Les saisons du verger · le printemps',{recueil:'les-saisons',rang:1}),ligne(3,'Les saisons du verger · l’automne',{recueil:'les-saisons',rang:3}),
 ligne(4,'Les saisons du verger · l’été',{recueil:'les-saisons',rang:2}),ligne(5,'La lettre alif',{recueil:'lettres',rang:1,aussi:'Alifiya'}),ligne(6,'La lettre bâ’',{recueil:'lettres',rang:2}),ligne(7,'Abri de la colline')];
test('les titres se rangent comme dans un index',()=>{
 const c=grand(['zèbre','Écluse','eau 10','Eau 2','’Arbre','Abri','eau 2'].map((t,i)=>ligne(i,t)));
 a.deepEqual(c.l.map(q=>q.titre),['Abri','’Arbre','Eau 2','eau 2','eau 10','Écluse','zèbre']);
 // ʿ et ʾ ne sont pas des lettres : le titre se range à la sienne.
 a.deepEqual(grand(['Zèbre','ʿAyn du jardin','Barque','Azur','ʾIlm des lampes','Abri','Mazurka','Maʿrifa','Mars'].map((t,i)=>ligne(i,t))).l.map(q=>q.titre),
  ['Abri','ʿAyn du jardin','Azur','Barque','ʾIlm des lampes','Maʿrifa','Mars','Mazurka','Zèbre']);
 // Jusqu'à douze mille qaṣâ’id ; au-delà, le catalogue est refusé plutôt que de peser sur l'appareil.
 const l=Array.from({length:12001},(_,i)=>ligne(i,'Titre '+i));a.equal(grand(l),null);a.equal(grand(l.slice(1)).l.length,12000)
});
test('un recueil : des qaṣâ’id qui se suivent, chacune à son rang',()=>{
 const c=grand(verger(),[SAISONS,LETTRES]),r=c.recueils.get('les-saisons');
 a.deepEqual(r.l.map(q=>q.id),['essai-2','essai-4','essai-3']);a.equal(r.genre,'suite');a.equal(c.recueils.get('lettres').genre,'poemes');
 a.deepEqual([C.GENRES.suite.un,C.GENRES.suite.des,C.GENRES.poemes.un,C.GENRES.poemes.apres],['partie','parties','poème','Poème suivant']);
 const x=C.rangDans(c.par.get('essai-4'));a.deepEqual([x.r.id,x.i,x.n,x.avant.id,x.apres.id],['les-saisons',1,3,'essai-2','essai-3']);
 a.equal(C.rangDans(c.par.get('essai-2')).avant,null);a.equal(C.rangDans(c.par.get('essai-3')).apres,null);a.equal(C.rangDans(c.par.get('essai-1')),null);a.equal(C.rangDans(null),null);a.equal(C.recueilDe(c.par.get('essai-5')).id,'lettres');
 for(const gate of [(l,r)=>l[1].recueil='inconnu',(l,r)=>delete l[1].rang,(l,r)=>delete l[1].recueil,(l,r)=>l[1].rang=3,(l,r)=>l[1].rang=0,(l,r)=>l[1].rang=1.5,(l,r)=>l[1].exemple=true,(l,r)=>r[0].genre='roman',
  (l,r)=>r[0].id='cache',(l,r)=>r[1].id=r[0].id,(l,r)=>r[0].titre=' ',(l,r)=>r[0].lien='https://ailleurs',(l,r)=>r.push({id:'vide',titre:'Sans rien'}),(l,r)=>l[0].rang=1,(l,r)=>l[0].aussi=7,(l,r)=>l[3].maitre='Autre maître d’essai']){
  const l=verger(),rs=[{...SAISONS},{...LETTRES}];gate(l,rs);a.equal(grand(l,rs),null,String(gate))
 }
 a.equal(grand(verger()),null);  // des rangs sans recueil annoncé
 const essai=verger().map(q=>({...q,exemple:true}));a.equal(grand(essai,[SAISONS,LETTRES]).recueils.get('lettres').exemple,true)
});
test('d’une partie à l’autre, la même voix : par son nom, sinon par son identifiant',()=>{
 const v=(id,nom,style='kurel')=>({id,nom,style}),l=[v('autre','Un autre groupe'),v('groupe','Le groupe (2019)'),v('neuf','Le groupe'),v('seul','Le groupe','rajass')];
 a.equal(C.memeVoix(l,v('groupe','Le groupe')).id,'neuf');a.equal(C.memeVoix(l,v('x','Le groupe','rajass')).id,'seul');
 a.equal(C.memeVoix(l.slice(0,2),v('groupe','Le groupe')).id,'groupe');   // une lettre de différence dans le nom : l'identifiant la retrouve
 a.equal(C.memeVoix(l.slice(0,2),v('groupe','Le groupe','rajass')),undefined);a.equal(C.memeVoix(l,v('y','Inconnu')),undefined)
});
test('un recueil dit combien l’œuvre compte de parties, et chacune garde le rang que lui donne la publication',()=>{
 const c=grand(verger(),[{...SAISONS,total:12},LETTRES]),x=C.rangDans(c.par.get('essai-3'));
 a.deepEqual([x.rang,x.i,x.n,x.r.total,c.recueils.get('lettres').total],[3,2,3,12,undefined]);
 // Le total ne peut pas être plus petit qu'un rang publié, ni autre chose qu'un nombre de parties.
 for(const total of [2,0,1.5,'12',10000])a.equal(grand(verger(),[{...SAISONS,total},LETTRES]),null,String(total));
 a.equal(grand(verger(),[{...SAISONS,total:3},LETTRES]).recueils.get('les-saisons').total,3)
});
test('une partie qui manque se sait : au milieu, ou après la dernière publiée ; et la voisine dit alors son rang',()=>{
 const sans=(id,total)=>{const c=grand(verger().filter(q=>q.id!==id),[total?{...SAISONS,total}:SAISONS,LETTRES]);return x=>C.rangDans(c.par.get(x))};
 let x=sans('essai-4',5);  // la partie 2 n'est pas publiée, ni la 4 et la 5
 a.deepEqual([x('essai-2').manque,x('essai-3').manque],[2,4]);a.equal(C.nomVoisine(x('essai-2'),1),'Partie 3');a.equal(C.nomVoisine(x('essai-3'),-1),'Partie 1');
 x=sans('essai-7',3);a.deepEqual(['essai-2','essai-4','essai-3'].map(id=>x(id).manque),[0,0,0]);  // toutes là, le total atteint
 a.deepEqual([C.nomVoisine(x('essai-4'),-1),C.nomVoisine(x('essai-4'),1)],['Partie précédente','Partie suivante']);
 x=sans('essai-7');a.equal(x('essai-3').manque,0);  // sans total annoncé, rien ne dit qu'il en manque
 x=sans('essai-5');a.deepEqual([x('essai-6').avant,x('essai-6').manque],[null,0])
});
test('l’application lit d’une liste ce qu’elle en comprend ; l’outil qui publie, lui, ne laisse rien passer',()=>{
 const souple=(l,recueils,plus={})=>C.catalogue({v:1,du:'2026-01-01',...(recueils?{recueils}:{}),qasaid:l,...plus},true);
 // Des champs que cette version ne connaît pas : refusés à la publication, laissés de côté à la lecture, et jamais gardés.
 const l=verger();l[0]={...l[0],duree:'longue',fiche:{...l[0].fiche,miroir:'ailleurs'},voix:[{...l[0].voix[0],portrait:'x'}]};
 a.equal(grand(l,[SAISONS,LETTRES]),null);
 const c=souple(l,[{...SAISONS,couleur:'verte'},LETTRES],{editeur:'quelqu’un'}),q=c.par.get('essai-1');
 a.equal(c.l.length,7);a.deepEqual([q.duree,q.fiche.miroir,q.voix[0].portrait,c.recueils.get('les-saisons').couleur],[undefined,undefined,undefined,undefined]);
 a.deepEqual([c.cachees.size,c.attend],[0,false]);a.deepEqual(souple(verger(),[SAISONS,LETTRES]).l.map(x=>x.id),grand(verger(),[SAISONS,LETTRES]).l.map(x=>x.id));
 // Une ligne qui ne se lit pas est laissée de côté sans faire refuser les autres ; son nom est retenu, pour que ses sons restent sur l'appareil.
 const m=verger();m[0].vers=0;m[6].voix=[];const d=souple(m,[SAISONS,LETTRES]);
 a.deepEqual(d.l.map(x=>x.id).sort(),['essai-2','essai-3','essai-4','essai-5','essai-6']);a.deepEqual([...d.cachees].sort(),['essai-1','essai-7']);a.equal(d.attend,false);
 // Une ligne, un recueil ou toute une liste peuvent demander une application plus récente.
 const n=verger();n[0].niveau=2;n[6].niveau=1;a.equal(grand(n,[SAISONS,LETTRES]),null);
 const e=souple(n,[SAISONS,{...LETTRES,niveau:3}]);
 a.deepEqual(e.l.map(x=>x.id).sort(),['essai-2','essai-3','essai-4','essai-7']);a.deepEqual([...e.cachees].sort(),['essai-1','essai-5','essai-6']);a.equal(e.attend,true);a.equal(e.recueils.has('lettres'),false);
 a.deepEqual(souple(verger(),[SAISONS,LETTRES],{niveau:2}),{du:'2026-01-01',trop:true});a.equal(C.catalogue({v:1,du:'2026-01-01',niveau:2,qasaid:[]}),null);a.equal(souple(verger(),[SAISONS,LETTRES],{niveau:1}).l.length,7);
 for(const niveau of [0,1.5,'2',100]){a.equal(souple([],undefined,{niveau}),null,String(niveau));const x=verger();x[0].niveau=niveau;a.deepEqual([...souple(x,[SAISONS,LETTRES]).cachees],['essai-1'],String(niveau))}
 a.equal(C.NIVEAU,1);
 // Dans un recueil, ce qui ne tient pas debout est laissé de côté : un rang pris deux fois, une qaṣîda d'un autre maître ; un genre inconnu se lit comme une suite.
 const o=verger();o[3].rang=1;o[5].maitre='Autre maître d’essai';const g=souple(o,[{...SAISONS,genre:'roman',total:1},LETTRES]);
 a.deepEqual(g.recueils.get('les-saisons').l.map(x=>x.id),['essai-2','essai-3']);a.deepEqual(g.recueils.get('lettres').l.map(x=>x.id),['essai-5']);a.deepEqual([...g.cachees].sort(),['essai-4','essai-6']);
 a.deepEqual([g.recueils.get('les-saisons').genre,g.recueils.get('les-saisons').total,g.par.has('essai-4')],['suite',undefined,false]);
 a.equal(souple(verger(),[{...SAISONS,genre:'constructor'},LETTRES]).recueils.get('les-saisons').genre,'suite');a.equal(grand(verger(),[{...SAISONS,genre:'constructor'},LETTRES]),null);
 // Deux lignes du même nom : la première compte, et elle n'est pas tenue pour cachée.
 const deux=souple([ligne(1,'Un'),ligne(1,'Deux')]);a.deepEqual([deux.l.map(x=>x.titre),deux.cachees.size],[['Un'],0]);a.equal(grand([ligne(1,'Un'),ligne(1,'Deux')]),null);
 // Ce qui n'est pas une liste reste refusé en entier, même par l'application.
 for(const x of [null,[],'x',{v:2,du:'2026-01-01',qasaid:[]},{v:1,du:['2026-01-01'],qasaid:[]},{v:1,du:'2026-01-01',qasaid:{}},{v:1,du:'2026-01-01',qasaid:[],recueils:'x'}])a.equal(C.catalogue(x,true),null,JSON.stringify(x));
 // Un style ou un genre ne se confond pas avec un mot du langage.
 const faux=verger();faux[0].voix=[{...faux[0].voix[0],style:'constructor'}];a.equal(grand(faux,[SAISONS,LETTRES]),null);a.deepEqual([...souple(faux,[SAISONS,LETTRES]).cachees],['essai-1']);
 // La fiche aussi : un champ ajouté demain ne la rend pas illisible aujourd'hui, et il n'est pas gardé.
 const brute=json(cat.par.get('exemple-jardin').fiche.fichier),plus={...brute,notes:'x',source:{...brute.source,page:3},voix:brute.voix.map(v=>({...v,ville:'x'}))},lue=C.fiche(plus,cat.par.get('exemple-jardin'),true);
 a.equal(C.fiche(plus,cat.par.get('exemple-jardin')),null);a.deepEqual(lue,C.fiche(brute,cat.par.get('exemple-jardin')));a.equal(C.fiche(brute,null,true),brute)
});
test('ce qui est gardé se connaît sans relire les textes : le résumé d’une fiche',()=>{
 const r=C.rayon({sha:'abc',f:jardin});
 a.deepEqual([r.r,r.id,r.sha,r.titre,r.exemple,r.voix.map(v=>v.id)],[1,jardin.id,'abc',jardin.titre,true,jardin.voix.map(v=>v.id)]);a.equal(C.rayonLu(r),true);
 a.equal('vers' in r,false);a.equal(JSON.stringify(r).length<JSON.stringify(jardin).length/2,true);
 for(const v of jardin.voix){
  const x=r.voix.find(y=>y.id===v.id),dv=C.deplier(v),cles=dv.m.map(m=>m.cle);
  a.deepEqual(C.clesRayon(x),cles);a.equal(x.fichier,v.fichier);
  for(const gardes of [new Set,new Set(cles),new Set(cles.slice(0,2)),new Set(cles.slice(1))]){const {etat,n,total,octets,poids,pour}=C.etat(dv,gardes);a.deepEqual(C.etatRayon(x,gardes),{etat,n,total,octets,poids,pour})}
 }
 for(const gate of [x=>x.r=2,x=>x.id='../x',x=>x.voix='x',x=>x.voix[0].cles+='0',x=>x.voix[0].style='constructor',x=>x.voix[0].poids[0]=-1,x=>delete x.titre,x=>x.voix[0].nom=7]){const x=structuredClone(r);gate(x);a.equal(C.rayonLu(x),false,String(gate))}
 a.equal(C.rayonLu(null),false);a.equal(C.rayonLu({r:1,id:'une-qasida',sha:'',titre:'',exemple:false,voix:[]}),true)
});
test('une seule ligne pour un recueil, sauf quand on cherche le titre de l’une des siennes',()=>{
 const l=verger();l[3].voix=[{id:'voix-b',nom:'Chœur d’essai B',style:'kurel',duree:9000,octets:9000}];
 const c=grand(l,[SAISONS,LETTRES]),dit=(o={})=>C.lignes(c.l,o).map(x=>x.q?x.q.id+(x.r?'@'+x.r.id:''):x.r.id+':'+x.l.map(q=>q.rang).join(''));
 a.deepEqual(dit(),['essai-7','lettres:12','essai-1','les-saisons:123']);
 a.deepEqual(dit({mots:'saisons'}),['les-saisons:123']);                       // le titre du recueil : une ligne
 a.deepEqual(dit({mots:'maitre d essai'}),['essai-7','lettres:12','essai-1','les-saisons:123']);  // le nom du maître ne déplie rien
 a.deepEqual(dit({mots:'voix d essai a'}),['essai-7','lettres:12','essai-1','les-saisons:13']);    // ni celui d'une voix : le recueil garde les parties qui l'ont
 a.deepEqual(dit({mots:'ete'}),['essai-4@les-saisons']);                       // le titre d'une partie : elle seule
 a.deepEqual(dit({mots:'saisons automne'}),['essai-3@les-saisons']);
 a.deepEqual(dit({mots:'verger maitre automne'}),['essai-3@les-saisons']);     // le recueil, le maître et la partie mêlés : la partie
 a.deepEqual(dit({mots:'lettre'}),['lettres:12']);a.deepEqual(dit({mots:'alif'}),['essai-5@lettres']);
 a.deepEqual(dit({mots:'alifiya'}),['essai-5@lettres']);                       // le nom d'usage se cherche comme le titre
 a.deepEqual(dit({mots:'الحروف'}),['lettres:12']);a.deepEqual(dit({mots:'zzz'}),[]);
 a.deepEqual(dit({mots:'cahier ba'}),['essai-6@lettres']);                     // une qaṣîda se trouve aussi par le titre de son recueil
 a.deepEqual(dit({style:'kurel'}),['les-saisons:2']);// un style retire des parties : le recueil garde les autres
 // Les siennes seulement (téléchargées, favorites) : chaque partie a sa ligne, à la place de son recueil et dans l'ordre ; un recueil gardé en entier n'en a qu'une.
 a.deepEqual(dit({gardees:q=>q.rang!==1}),['essai-7','essai-6@lettres','essai-1','essai-4@les-saisons','essai-3@les-saisons']);
 a.deepEqual(dit({gardees:q=>q.recueil==='les-saisons'}),['les-saisons:123']);a.deepEqual(dit({gardees:q=>q.recueil==='les-saisons'||q.rang===2}),['essai-6@lettres','les-saisons:123']);
 a.deepEqual(dit({gardees:q=>q.id==='essai-3',mots:'saisons'}),['essai-3@les-saisons']);a.deepEqual(dit({gardees:q=>q.recueil==='les-saisons',style:'kurel'}),['essai-4@les-saisons']);
 a.deepEqual(dit({maitre:'Autre'}),[]);a.deepEqual(C.filtrer(c.l,{mots:'cahier'}).map(q=>q.id),['essai-5','essai-6']);
 // Ce que la recherche lira se prépare par lots, sans rien changer à ce qu'elle trouve.
 const g=grand(Array.from({length:450},(_,i)=>ligne(i,'Titre '+i)));a.equal(C.indexer(g.l),200);a.equal(C.indexer(g.l,undefined,200),400);a.equal(C.indexer(g.l,undefined,400),-1);a.equal(C.indexer([]),-1);
 const vus=C.filtrer(g.l,{mots:'titre 44'}).map(q=>q.titre);a.equal(vus.length,14);a.deepEqual(vus,g.l.filter(q=>C.trouve('titre 44',q.titre,q.maitre,...q.voix.map(v=>v.nom))).map(q=>q.titre))
});
test('un titre se retrouve sous ses diverses écritures',()=>{
 // Des titres inventés, faits de mots ordinaires (montagne, lune, cuisine, lampes, chemins, bois, porte).
 for(const [mots,titre] of [['jabaloul qamar','Jabalul Qamar'],['diabaloul','Jabalul Qamar'],['matbakhoul bayteyni','Maṭbakhul Baytayni'],['masabihoul','Maṣâbîḥul Baḥr'],['massalikoul djibale','Masâlik al-Jibâl'],['masalikuljibal','Masâlik al-Jibâl'],['khachabb','Khashab al-Bâb'],['jabaloul khamar','Jabalul Qamar'],['khachab zahab','Khashab adh-Dhahab'],['filoul jabal','Phîlul Jabal']])a.ok(C.trouve(mots,titre),mots);
 for(const [mots,titre] of [['tayssir','Jabalul Qamar'],['ka','Jabalul Qamar'],['mouqaddima','Masâlik al-Jibâl']])a.ok(!C.trouve(mots,titre),mots);a.ok(C.trouve('','x'));
 a.ok(C.trouve('الحديقه','في الحديقة'));a.ok(C.trouve('الحديقة','في الحديقه'))  // la fin de mot s'écrit des deux façons
});
test('ce qui est retenu : place, voix, marques ; jamais n’importe quoi',()=>{
 const m=C.memoire({v:1,q:{'une-qasida':{voix:'kurel-1',vers:23,loin:40,quand:5,marques:[4,2,4,-1,'x']},'../x':{vers:1},autre:{vers:-3,garde:'oui'}},regles:{vitesse:1.25,fois:3,taille:900,phon:false,pirate:1}});
 a.deepEqual(m,{v:1,q:{'une-qasida':{voix:'kurel-1',vers:23,loin:40,quand:5,marques:[2,4]}},regles:{vitesse:1.25,fois:3,phon:false}});a.deepEqual(C.memoire(null),C.neuf());a.deepEqual(C.memoire({v:2}),C.neuf());
 const r=C.reunir(m,{v:1,q:{'une-qasida':{voix:'solo',vers:10,loin:12,quand:9,garde:true,marques:[7]},b2:{vers:1}}});
 a.deepEqual(r.q['une-qasida'],{voix:'solo',vers:10,loin:40,quand:9,garde:true,marques:[2,4,7]});a.deepEqual(r.q.b2,{vers:1});a.deepEqual(C.reunir(r,r),r);
 a.equal(C.reunir(r,m).q['une-qasida'].voix,'solo');
 // Un appareil neuf reprend les réglages de la sauvegarde ; ceux que l'on a déjà choisis ici ne bougent pas.
 a.deepEqual(C.reunir(C.neuf(),m).regles,m.regles);a.deepEqual(C.reunir({v:1,q:{},regles:{vitesse:.75,fois:1}},m).regles,{vitesse:.75,fois:3,phon:false});
 a.equal(C.avancee(23,120),20);a.equal(C.avancee(119,120),100)
});
test('trois mille places retenues au plus : les plus anciennes partent d’abord, jamais un favori avant elles',()=>{
 const q={};for(let i=0;i<3500;i++)q['qasida-'+i]={vers:1,quand:1000+i};
 q['qasida-3']={vers:1,quand:1003,garde:true};q['qasida-7']={vers:2,marques:[2]};
 const m=C.memoire({v:1,q}),noms=Object.keys(m.q);
 a.equal(noms.length,C.PLACES_MAX);a.equal(C.PLACES_MAX,3000);
 a.deepEqual(noms.slice(0,3),['qasida-3','qasida-7','qasida-502']);a.equal(noms.at(-1),'qasida-3499');a.equal(m.q['qasida-3'].garde,true);a.deepEqual(m.q['qasida-7'].marques,[2]);
 // Réunie à une sauvegarde, la mémoire ne grossit pas au-delà ; et la relire ne change plus rien.
 const autre={};for(let i=0;i<3500;i++)autre['ancienne-'+i]={vers:1,quand:i};
 const r=C.reunir(m,{v:1,q:autre});a.equal(Object.keys(r.q).length,3000);a.equal('qasida-3' in r.q&&'qasida-7' in r.q&&'qasida-3499' in r.q,true);a.equal('ancienne-0' in r.q,false);a.deepEqual(C.memoire(r),r);
 // Dix fois plus de lignes ne demandent pas cent fois plus de temps.
 const grosse={};for(let i=0;i<60000;i++)grosse['qasida-'+i]={vers:1,quand:i};
 const t=process.hrtime.bigint();a.equal(Object.keys(C.memoire({v:1,q:grosse}).q).length,3000);a.equal(Number(process.hrtime.bigint()-t)/1e6<1500,true)
});
test('dire les durées et les poids',()=>{
 a.deepEqual([0,18000,872000,3725000].map(C.temps),['0:00','0:18','14:32','1:02:05']);a.deepEqual([18000,872000,3590000,8105000].map(C.minutes),['18\u00a0s','15\u00a0min','1\u00a0h','2\u00a0h\u00a015']);a.deepEqual([500,42000,12400000,2340000].map(C.mo),['1\u00a0ko','42\u00a0ko','12\u00a0Mo','2,3\u00a0Mo'])
});

/* ---- Les mots qui s'allument ---- */
const UN='الشَّمْسُ تُشْرِقُ فِي الصَّبَاحِ',DEUX='وَالنُّورُ يَمْلَأُ الْبُسْتَانَ',croit=l=>l.every((t,i)=>!i||t>l[i-1]);
test('un texte se coupe en mots entiers, et se recolle à l’identique',()=>{
 for(const s of [UN,'  un   deux ','« Soleil »','نُورٌ\u00a0۞ شَمْسٌ',' ',''])a.equal(C.enMots(s).map(x=>x.s).join(''),s);
 // Un signe isolé n'est pas un mot : la voix ne le dit pas.
 a.deepEqual(C.enMots('« Soleil » ۞ نُورٌ').filter(x=>x.mot).map(x=>x.s),['Soleil','نُورٌ']);
 a.deepEqual([undefined,null].map(C.enMots),[[],[]]);a.deepEqual(C.demis(['نُورٌ',' ','x']),['نُورٌ']);a.deepEqual(C.demis([UN,DEUX]),[UN,DEUX])
});
test('un mot pèse ses syllabes, une longue autant que deux brèves',()=>{
 const p=(s,tete)=>C.poids(s,tete);
 a.deepEqual(['وَ','فِي','مَنْ','نُورٌ','بَيْتًا','كِتَابًا','هُدًى','آمَنُوا','قَالُوا'].map(s=>p(s)),[1,2,2,4,4,5,3,5,4]);
 // L'article ne s'entend que devant une lettre qui ne l'absorbe pas ; son alif, seulement en tête de la moitié.
 a.deepEqual([p('الشَّمْسُ'),p('الشَّمْسُ',true),p('الْقَمَرِ'),p('وَالنُّورُ'),p('وَالْقَمَرُ'),p('ٱلنُّورِ'),p('وَٱلنُّورِ')],[4,5,4,5,5,4,5]);
 a.equal(p('الرَّحِـيمِ'),p('الرَّحِيمِ'));a.equal(p('الرَّحْمَـٰنِ'),p('الرَّحْمَٰنِ'));
 // Sans voyelles écrites, ou en lettres latines : autant que de lettres ; et jamais rien.
 a.deepEqual([p('الشمس'),p('soleil'),p('l’eau'),p('12')],[5,6,4,2]);a.equal(p('ـ'),1)
});
test('l’instant de chaque mot : dans l’ordre, du début de la moitié à sa fin, la dernière syllabe tenue',()=>{
 for(const s of [UN,DEUX,'الشمس تشرق في الصباح','Le soleil se lève au matin','نُورٌ'])for(const [de,fin] of [[0,2000],[12345,18900],[500,501]]){
  const l=C.instants(s,de,fin);a.equal(l.length,C.enMots(s).filter(x=>x.mot).length,s);a.equal(l[0],de);a.ok(croit(l),s);a.ok(l.at(-1)<fin,s)
 }
 // Un seul mot part au début ; rien à dire, rien à allumer ; une fin avant le début ne fait rien dépasser.
 a.deepEqual(C.instants('نُورٌ',700,2700),[700]);for(const s of ['',' ','۞',null])a.deepEqual(C.instants(s,0,2000),[]);
 a.ok(C.instants(UN,900,400).every(t=>t<=400));
 // « fî », deux brèves, passe plus vite que « tuchriqu », quatre ; et la dernière syllabe dure le double d'une autre.
 const l=C.instants(UN,0,6000);a.ok(l[2]-l[1]>1.9*(l[3]-l[2]));
 const nu=C.instants('با با با با',0,6000);a.ok(6000-nu[3]>1.9*(nu[3]-nu[2]));
 // Mesuré sur deux vraies voix : dans une moitié de quatre mots, le dernier en prend quatre dixièmes. Allumé plus tôt, il devance la voix ; plus tard, il la suit de loin.
 const part=1-l[3]/6000;a.ok(part>.36&&part<.44,'le dernier mot : '+part)
});
test('un long silence à la fin d’une moitié n’étire pas ses mots',()=>{
 const court=C.instants(UN,0,60000),l=C.instants(UN,0,60000,300);
 a.ok(court.at(-1)<12000,'une minute de silence : '+court);a.ok(l.at(-1)<5000);
 // Une voix se compare à elle-même : d'ordinaire six secondes par moitié, ici douze ; les mots gardent leur allure, puis la lumière attend.
 const m=Array.from({length:12},(_,i)=>[i*12000,300,i,1]),r=m.flatMap(([t,,v])=>[[t,v,1],[t+6000,v,2]]);
 const vers=Array.from({length:12},()=>[UN,DEUX]),droite=C.deplier(voix(m,r,144000)),lente=C.deplier(voix(m.map(([t,...x],i)=>[t+(i>6?6000:0),...x]),r.map(([t,...x])=>[t+(t>=84000?6000:0),...x]),150000));
 const fin=(d,i)=>C.paroles(d,i,vers).at(-1);
 a.equal(fin(droite,6).vif,true);a.equal(fin(lente,6).vif,false);a.equal(fin(lente,6).k,7);a.ok(fin(lente,6).t<lente.m[6].fin-2000)
});
test('les mots d’un vers suivent la voix, moitié par moitié',()=>{
 const vers=[[UN,DEUX],[UN,''],[UN,DEUX]],l=C.paroles(D,1,vers);
 a.deepEqual(l.map(x=>x.k),[0,1,2,3,4,5,6]);a.ok(croit(l.map(x=>x.t)));
 // La voix part à son repère, un souffle après le morceau ; la seconde moitié, au sien ; la reprise se rallume à son tour.
 a.equal(l[0].t,2100);a.equal(l[4].t,5000);a.ok(l[6].t<8000);a.equal(C.paroles(D,2,vers)[0].t,8100);
 // Pas un vers : une introduction, un refrain, un morceau qui n'existe pas.
 a.deepEqual([0,4,99].map(i=>C.paroles(D,i,vers)),[[],[],[]]);
 // Une seule moitié écrite, ou la seconde sans repère : tout le vers se partage le temps du morceau.
 a.deepEqual(C.paroles(D,3,vers).filter(x=>x.vif).map(x=>x.k),[0,1,2,3]);
 const seule=C.deplier(voix([[0,100,0,1]],[[0,0,1]],8000)),t=C.paroles(seule,0,[[UN,DEUX]]);a.deepEqual(t.map(x=>x.k),[0,1,2,3,4,5,6]);a.ok(t[4].t>3500&&t[4].t<5000);
 // La seconde moitié redite s'allume autant de fois qu'elle est dite.
 const deux=C.deplier(voix([[0,100,0,1]],[[0,0,1],[3000,0,2],[6000,0,2]],9000));a.deepEqual(C.paroles(deux,0,[[UN,DEUX]]).filter(x=>x.vif).map(x=>x.k),[0,1,2,3,4,5,6,4,5,6])
});
test('sur le jeu d’essai entier, aucun mot ne sort de son vers',()=>{
 for(const id of ['exemple-jardin','exemple-barque']){
  const f=fiche(id);
  for(const v of f.voix){const d=C.deplier(v);for(const x of d.m){
   const l=C.paroles(d,x.i,f.vers),n=x.vers<0?0:C.demis(f.vers[x.vers]).flatMap(C.enMots).filter(y=>y.mot).length;
   a.ok(l.every(y=>y.t>=x.debut&&y.t<x.fin&&y.k>=0&&y.k<=n&&(!y.vif||y.k<n)));a.ok(croit(l.map(y=>y.t)));if(n)a.equal(new Set(l.filter(y=>y.vif).map(y=>y.k)).size,n)
  }}
 }
})

/* ---- Le Fil ---- */
/* Une voix de n vers, chacun de la durée donnée ; « refrain » : un passage hors vers après chacun. */
const longue=(durees,refrain=0,suite=i=>i)=>{let t=0;const m=[],r=[];durees.forEach((x,i)=>{m.push([t,100,suite(i),1]);r.push([t,suite(i),1]);t+=x;if(refrain){m.push([t,50,-1,0]);r.push([t,-1,0]);t+=refrain}});return C.deplier(voix(m,r,t))};
const vus=l=>l.map(x=>[x.a,x.b]);
test('une voix se découpe en passages : un à quatre vers qui se suivent, sans reste d’un seul vers',()=>{
 for(const id of ['exemple-jardin','exemple-barque']){
  const f=fiche(id),tetes=(f.parties||[]).map(p=>p[0]);
  for(const v of f.voix){
   const x=C.deplier(v),l=C.extraits(x,f.parties);a.equal(C.extraits(x,f.parties),l);
   a.deepEqual(l.flatMap(p=>Array.from({length:p.b-p.a+1},(_,i)=>p.a+i)),f.vers.map((_,i)=>i));
   for(const p of l){
    a.ok(p.b-p.a<4);a.ok(!tetes.some(t=>t>p.a&&t<=p.b),'à cheval sur deux parties');a.equal(p.tete,!p.a||tetes.includes(p.a));
    a.equal(x.m[p.x].vers,p.a);a.equal(x.m[p.x].reprise,false);a.equal(x.m[p.y].vers,p.b);a.notEqual(x.m[p.y+1]?.reprise,true);a.equal(p.ms,x.m[p.y].fin-x.m[p.x].debut)
   }
  }
 }
 // Cinq vers brefs : trois et deux, plutôt que quatre et un ; des vers très lents vont seuls ; une trentaine de secondes sinon.
 a.deepEqual(vus(C.extraits(longue([5e3,5e3,5e3,5e3,5e3]))),[[0,2],[3,4]]);a.deepEqual(vus(C.extraits(longue([5e4,6e4,5e4]))),[[0,0],[1,1],[2,2]]);
 const l=C.extraits(longue(Array.from({length:166},(_,i)=>8e3+i%5*2e3)));a.ok(l.every(p=>p.ms>=12e3&&p.ms<=45e3),l.map(p=>p.ms)+'');a.equal(l.at(-1).b,165);
 // Le refrain dit entre deux vers compte dans la durée ; celui qui suit le dernier n'est pas du passage.
 const g=C.extraits(longue(Array(8).fill(6e3),8e3));a.deepEqual(vus(g),[[0,1],[2,3],[4,5],[6,7]]);a.equal(g[0].ms,2e4);
 // Un vers que la voix saute coupe la suite ; un seul vers fait un passage.
 a.deepEqual(vus(C.extraits(longue([6e3,6e3,6e3,6e3],0,i=>i<2?i:i+3))),[[0,1],[5,6]]);a.deepEqual(vus(C.extraits(longue([5e3]))),[[0,0]])
});
test('le passage où l’on se trouve, même pendant une introduction ou un refrain',()=>{
 const x=d['groupe-1'],l=C.extraits(x,jardin.parties);
 a.equal(C.extraitA(x,jardin.parties,0),l[0]);for(const p of l)for(let i=p.x;i<=p.y;i++)a.equal(C.extraitA(x,jardin.parties,i),p);a.equal(C.extraitA(x,jardin.parties,999),l.at(-1))
});
test('la lecture s’arrête à la borne d’un passage, reprises comprises',()=>{
 a.deepEqual(suite({borne:3},1),[1,2,3]);a.deepEqual(suite({borne:3,sans:true},1),[1,3]);a.deepEqual(suite({borne:2,fois:3},1),[1,2,1,2,1,2]);a.deepEqual(suite({borne:null}),suite({}));a.deepEqual(suite({borne:99}),suite({}))
});
test('les vers entendus se rejoignent sans trou ni recouvrement',()=>{
 let l=[];for(const [x,y] of [[4,6],[0,1],[10,12],[7,7],[2,2],[20,22],[5,11]])l=C.joindre(l,x,y);
 a.deepEqual(l,[0,2,4,12,20,22]);a.deepEqual(C.joindre(l,3,3),[0,12,20,22]);a.deepEqual(C.joindre(l,0,99),[0,99]);
 a.deepEqual([C.entendus(l,0,2),C.entendus(l,2,5),C.entendus(l,13,19),C.entendus(l,0,2999),C.entendus([],0,9)],[3,3,0,15,0])
});
test('ce que le Fil retient : jamais n’importe quoi, et pas plus de quinze cents qaṣâ’id',()=>{
 const m=C.fil(null,7);a.deepEqual(m,{v:1,graine:7,tour:0,q:{}});C.filDit(m,'un-poeme',{a:4,b:6});C.filDit(m,'un-poeme',{a:7,b:8});a.deepEqual(m,{v:1,graine:7,tour:2,q:{'un-poeme':{t:2,a:7,d:[4,8]}}});
 a.deepEqual(C.fil(JSON.parse(JSON.stringify(m)),1),m);
 for(const faux of [3,'x',[],{},{v:2},{...m,graine:-1},{...m,tour:'2'}])a.deepEqual(C.fil(faux,9),{v:1,graine:9,tour:0,q:{}});
 const q={'__proto__x':{t:1,d:[]},fil:{t:1,d:[]},avenir:{t:3,d:[0,1]},impair:{t:1,d:[0]},desordre:{t:1,d:[5,6,1,2]},colles:{t:1,d:[0,1,2,3]},loin:{t:1,d:[0,9999]},rien:null,'bon-un':{t:1,d:[0,1,3,3],a:'x',plus:1}};
 a.deepEqual(C.fil({...m,q,geste:true}),{v:1,graine:7,tour:2,geste:true,q:{'bon-un':{t:1,d:[0,1,3,3]}}});
 for(const [scene,lu] of [[1,1],[3,3],[0],[-1],['2'],[1.5],[10]])a.equal(C.fil({...m,scene}).scene,lu);  // combien de fois le plein écran a dit ses gestes
 const gros={v:1,graine:1,tour:5000,q:Object.fromEntries(Array.from({length:2000},(_,i)=>['poeme-'+i,{t:i,d:[0,1]}]))},r=C.fil(gros);a.equal(Object.keys(r.q).length,1500);a.ok(r.q['poeme-1999']&&!r.q['poeme-499'])
});
/* Le Fil tel que l'écran le déroule, sans l'écran : n passages, avec les voix annoncées au catalogue et des passages de deux vers. */
function derouler(l,n,{graine=1,m=C.fil(null,graine),...o}={}){
 const r=[];let avant=null;
 for(let i=0;i<n;i++){
  const q=C.filQasida(l,m,{avant,...o});if(!q)break;const v=C.filVoix(q.voix,m,q.id,{avant,style:o.style});
  const p=C.filPassage(Array.from({length:Math.ceil(q.vers/2)},(_,k)=>({a:2*k,b:Math.min(q.vers,2*k+2)-1,tete:!k})),m,q.id);C.filDit(m,q.id,p);avant={id:q.id,maitre:q.maitre,style:v.style};r.push({...avant,a:p.a})
 }
 return r
}
const maitre=(i,n,plus={})=>ligne(i,'Titre '+i,{maitre:'Maître '+n,...plus}),deuxStyles=ligne(0,'x').voix.concat([{id:'groupe',nom:'Groupe d’essai',style:'kurel',duree:9000,octets:9000}]);
const deSuite=(l,k)=>l.filter((x,i)=>i&&x[k]===l[i-1][k]).length;
test('le Fil : la même graine donne le même Fil, une autre en donne un autre',()=>{
 const l=grand(Array.from({length:40},(_,i)=>maitre(i,i%4))).l,f=derouler(l,60);a.deepEqual(derouler(l,60),f);a.notDeepEqual(derouler(l,60,{graine:2}),f);
 const h=Array.from({length:2000},(_,i)=>C.sort(3,i,'x'));a.ok(h.every(x=>x>=0&&x<1));a.ok(Math.abs(h.reduce((s,x)=>s+x,0)/2000-.5)<.03)
});
test('le Fil : jamais deux fois de suite la même qaṣîda ni le même passage, et chaque maître à son tour',()=>{
 for(const graine of [1,2,3]){
  const l=grand(Array.from({length:30},(_,i)=>maitre(i,i%3))).l,f=derouler(l,120,{graine});
  a.equal(deSuite(f,'id'),0);a.equal(deSuite(f,'maitre'),0);
  const tour=n=>new Set(f.slice(0,n).map(x=>x.id)).size;a.ok(tour(27)>=26&&tour(36)===30,'d’abord celles que l’on n’a pas entendues : '+[tour(27),tour(36)]);
  // Un maître qui n'a que deux titres parmi des centaines revient souvent, sans que l'on n'entende que lui.
  const rare=grand([...Array.from({length:300},(_,i)=>maitre(i,1)),maitre(900,2),maitre(901,2)]).l,g=derouler(rare,100,{graine}),n=g.filter(x=>x.maitre==='Maître 2').length;a.equal(deSuite(g,'id'),0);a.ok(n>=6&&n<=50,'vu '+n+' fois')
 }
 // Deux qaṣâ’id : l'une puis l'autre. Une seule : ses passages, sans redite tant qu'il en reste. Aucune : rien.
 const deux=grand([maitre(1,1),maitre(2,1)]).l;a.equal(deSuite(derouler(deux,20),'id'),0);
 const une=derouler(grand([maitre(1,1,{vers:12})]).l,30);a.equal(une.length,30);a.equal(deSuite(une,'a'),0);a.equal(une[0].a,0,'le début d’abord');a.equal(new Set(une.slice(0,6).map(x=>x.a)).size,6);
 a.deepEqual(derouler(grand([maitre(1,1,{vers:2})]).l,3).map(x=>x.a),[0,0,0]);a.deepEqual(derouler([],3),[]);a.equal(C.filVoix([],C.fil(null),'x'),null);a.equal(C.filPassage([],C.fil(null),'x'),null)
});
test('le Fil : une récitation en groupe, puis en solo ; et les choix de l’accueil sont suivis',()=>{
 const l=grand(Array.from({length:20},(_,i)=>maitre(i,i%2,{voix:deuxStyles}))).l,f=derouler(l,60);a.equal(deSuite(f,'style'),0);
 a.ok(derouler(l,20,{maitre:'Maître 1'}).every(x=>x.maitre==='Maître 1'));a.ok(derouler(l,20,{style:'kurel'}).every(x=>x.style==='kurel'));a.equal(derouler(l,9,{maitre:'Inconnu'}).length,0);
 // Sans réseau, seulement ce que l'on peut entendre ; et s'il n'y en a qu'une, celle-là.
 a.deepEqual([...new Set(derouler(l,12,{possible:q=>['essai-3','essai-4'].includes(q.id)}).map(x=>x.id))].sort(),['essai-3','essai-4']);a.ok(derouler(l,5,{possible:q=>q.id==='essai-7'}).every(x=>x.id==='essai-7'));
 // Seulement une voix de groupe à côté d'une de solo, d'un même maître : les deux façons alternent.
 const mele=grand(Array.from({length:12},(_,i)=>maitre(i,1,{voix:[deuxStyles[i%2]]}))).l;a.ok(deSuite(derouler(mele,40),'style')<6)
});
test('le Fil : d’abord le début d’une partie, puis les vers jamais entendus, ici ou en suivant la qaṣîda',()=>{
 const l=[[0,1,1],[2,3],[4,5],[6,7,1],[8,9]].map(([x,y,t])=>({a:x,b:y,tete:!!t})),m=C.fil(null,5),vu=[];
 for(let i=0;i<5;i++){const p=C.filPassage(l,m,'q');C.filDit(m,'q',p);vu.push(p.a)}
 a.deepEqual([...vu].sort(),[0,2,4,6,8]);a.deepEqual(vu.slice(0,2).sort(),[0,6]);
 // Tout est entendu : il recommence, sans redire celui que l'on vient d'entendre.
 for(let i=0;i<20;i++){const e=m.q.q.a,p=C.filPassage(l,m,'q');a.notEqual(p.a,e);C.filDit(m,'q',p)}
 // Ce que l'on a déjà suivi dans le texte compte comme entendu.
 for(let g=0;g<9;g++)a.ok([6,8].includes(C.filPassage(l,C.fil(null,g),'q',5).a))
});
test('le Fil : cinq mille qaṣâ’id se choisissent en un instant',()=>{
 const l=grand(Array.from({length:5000},(_,i)=>maitre(i,i%40,{voix:deuxStyles}))).l,m=C.fil(null,3);derouler(l,3,{m});
 const t=performance.now();derouler(l,100,{m});a.ok(performance.now()-t<3000,'cent choix en '+Math.round(performance.now()-t)+' ms')
});
test('les nouvelles : ce qui a paru depuis la dernière visite, trois semaines au plus',()=>{
 const l=(...n)=>n.map(id=>({id})),jour=864e5,t=1e12;
 a.deepEqual(C.neuves(null,t,l('une','deux')),{},'la première liste reçue n’apporte rien de neuf : tout le serait');
 a.deepEqual(C.neuves(null,t,l('une','deux','trois'),l('une','deux')),{trois:t});
 a.deepEqual(C.neuves({trois:t},t+jour,l('une','trois','quatre'),l('une','deux','trois')),{quatre:t+jour,trois:t},'la plus récente d’abord ; déjà connue, elle garde sa date');
 a.deepEqual(C.neuves({trois:t},t+jour,l('une'),l('une','trois')),{},'retirée du site');
 a.deepEqual(C.neuves({trois:t},t+21*jour,l('une','trois'),l('une','trois')),{},'trois semaines ont passé');
 a.deepEqual(C.neuves(null,t,[...l('une','deux'),{id:'exemple-un',exemple:true}],l('une')),{deux:t},'un exemple n’est pas une parution');
 // Sans liste, on relit ce qui a été noté ; ce qui est abîmé, ou daté de demain, ne compte pas.
 a.deepEqual(C.neuves({une:t-jour,deux:t+1,'<b>':t-1,trois:'hier',quatre:null},t),{une:t-jour});
 for(const faux of [null,7,'[]',[],[3,4],{},undefined])a.deepEqual(C.neuves(faux,t),{});
 // Mille parutions d'un coup : on en retient cinq cents, et la mémoire partagée de l'application n'est pas remplie.
 a.equal(Object.keys(C.neuves(null,t,Array.from({length:1200},(_,i)=>({id:'q-'+i})),l('une'))).length,500)
});
