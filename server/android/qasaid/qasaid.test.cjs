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
 a.ok(nommer('cachette'));for(const id of ['cache','essai','cheikh','recueil','x','A-b'])a.equal(nommer(id),null,id);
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
 a.deepEqual([0,18000,872000,3725000].map(C.temps),['0:00','0:18','14:32','1:02:05']);a.deepEqual([18000,872000].map(C.minutes),['18\u00a0s','15\u00a0min']);a.deepEqual([500,42000,12400000,2340000].map(C.mo),['1\u00a0ko','42\u00a0ko','12\u00a0Mo','2,3\u00a0Mo'])
});
