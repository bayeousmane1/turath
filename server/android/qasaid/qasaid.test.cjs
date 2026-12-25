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
 a.ok(nommer('cachette'));for(const id of ['cache','essai','cheikh','x','A-b'])a.equal(nommer(id),null,id);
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
 a.deepEqual(ids({}),['exemple-jardin','exemple-barque']);a.deepEqual(ids({maitre:'Second jeu d’essai'}),['exemple-barque']);
 a.deepEqual(ids({style:'kurel'}),['exemple-jardin']);a.deepEqual(ids({style:'rajass'}),['exemple-jardin','exemple-barque']);
 a.deepEqual(ids({mots:'JARDIN matin'}),['exemple-jardin']);a.deepEqual(ids({mots:'pecheur'}),['exemple-barque']);a.deepEqual(ids({mots:'البستان'}),['exemple-jardin']);a.deepEqual(ids({mots:'zzz'}),[]);
 a.deepEqual(ids({mots:'voix d essai c'}),['exemple-barque']);a.deepEqual(ids({gardees:q=>q.vers===4}),['exemple-barque']);a.deepEqual(ids({style:'kurel',gardees:q=>q.vers===4}),[]);
 a.deepEqual(ids({mots:'grand',nom:()=>'Grand maître'}),['exemple-jardin','exemple-barque'])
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
test('dire les durées et les poids',()=>{
 a.deepEqual([0,18000,872000,3725000].map(C.temps),['0:00','0:18','14:32','1:02:05']);a.deepEqual([18000,872000].map(C.minutes),['18\u00a0s','15\u00a0min']);a.deepEqual([500,42000,12400000,2340000].map(C.mo),['1\u00a0ko','42\u00a0ko','12\u00a0Mo','2,3\u00a0Mo'])
});
