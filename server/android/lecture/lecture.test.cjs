/* Les règles de la page des versets, sans écran. Les « sourates » d'essai sont de simples longueurs : aucun texte religieux ici. */
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('./coeur.js');

// Trois sourates d'essai : 7, 45 et 5 versets, numérotés de 1 à 57 à la suite.
const SOURATES=[{id:1,name:'Première',start:1,count:7},{id:2,name:'Deuxième',start:8,count:45},{id:3,name:'Troisième',start:53,count:5}];
const sourate=i=>SOURATES.find(s=>i>=s.start&&i<s.start+s.count);
const page=i=>Math.ceil(i/10);
const voisins=(mode,debut,fin)=>L.voisins({mode,debut,fin,total:57,sourate,page});

test('le numéro du verset s’écrit en chiffres arabes, sans rien d’autre',()=>{
  assert.equal(L.chiffres(1),'١');
  assert.equal(L.chiffres(286),'٢٨٦');
  assert.equal(L.chiffres(40),'٤٠');
  assert.equal(L.chiffres('7'),'٧');
  assert.equal(L.chiffres(-3),'٠');
  assert.equal(L.chiffres('x'),'٠');
});

test('l’étoile du numéro a huit branches égales, fermée et dans son cadre',()=>{
  const d=L.etoile(24,22);
  assert.match(d,/^M[\d. ]+(L[\d. ]+){15}Z$/);
  const points=d.slice(1,-1).split('L').map(p=>p.split(' ').map(Number));
  assert.equal(points.length,16);
  const rayons=points.map(([x,y])=>Math.hypot(x-24,y-24));
  rayons.forEach((r,k)=>assert.ok(Math.abs(r-(k%2?16.84:22))<.02,`rayon ${k} : ${r}`));
  assert.deepEqual(points[0],[24,2]);
  assert.ok(points.every(([x,y])=>x>=2&&x<=46&&y>=2&&y<=46));
  // Chaque pointe a sa jumelle de l'autre côté du centre.
  points.slice(0,8).forEach(([x,y],k)=>{const [u,v]=points[k+8];assert.ok(Math.abs(x+u-48)<.02&&Math.abs(y+v-48)<.02)});
  assert.match(L.etoile(0,9),/^M0 -9L/);
});

test('le repère dit le juz, le hizb et la page ; le hizb compte quatre quarts',()=>{
  assert.equal(L.repere(1,1,1),'Juz 1 · Hizb 1 · Page 1');
  assert.equal(L.repere(1,4,5),'Juz 1 · Hizb 1 · Page 5');
  assert.equal(L.repere(1,5,6),'Juz 1 · Hizb 2 · Page 6');
  assert.equal(L.repere(30,240,604),'Juz 30 · Hizb 60 · Page 604');
});

test('verset par verset : la suite de la sourate, par tranches de vingt',()=>{
  // Deuxième sourate, versets 1 à 20 (8 à 27 dans la numérotation continue).
  let v=voisins('verse',8,27);
  assert.deepEqual(v.apres,{i:28,titre:'Versets 21 à 40',sous:''});
  assert.deepEqual(v.avant,{i:1,titre:'Première',sous:'Sourate précédente'});
  assert.equal(v.sourate.id,2);
  // Versets 21 à 40 : on revient à la tranche 1 à 20, on avance vers 41 à 45.
  v=voisins('verse',28,47);
  assert.deepEqual(v.avant,{i:8,titre:'Versets 1 à 20',sous:''});
  assert.deepEqual(v.apres,{i:48,titre:'Versets 41 à 45',sous:''});
  // Dernière tranche : la sourate suivante, à son premier verset.
  v=voisins('verse',48,52);
  assert.deepEqual(v.avant,{i:28,titre:'Versets 21 à 40',sous:''});
  assert.deepEqual(v.apres,{i:53,titre:'Troisième',sous:'Sourate suivante'});
});

test('aux deux bouts du livre, il n’y a plus de bouton',()=>{
  assert.equal(voisins('verse',1,7).avant,null);
  assert.deepEqual(voisins('verse',1,7).apres,{i:8,titre:'Deuxième',sous:'Sourate suivante'});
  assert.equal(voisins('verse',53,57).apres,null);
  assert.deepEqual(voisins('verse',53,57).avant,{i:8,titre:'Deuxième',sous:'Sourate précédente'});
  assert.equal(voisins('focus',1,1).avant,null);
  assert.equal(voisins('focus',57,57).apres,null);
  assert.equal(voisins('page',1,10).avant,null);
  assert.equal(voisins('page',51,57).apres,null);
});

test('une tranche d’un seul verset se dit au singulier',()=>{
  const longues=[{id:1,name:'Longue',start:1,count:41}],s=i=>longues[0];
  assert.deepEqual(L.voisins({mode:'verse',debut:21,fin:40,total:41,sourate:s,page}).apres,{i:41,titre:'Verset 41',sous:''});
});

test('page par page : la page voisine, avec le nom de la sourate quand elle change',()=>{
  // Page 1 : versets 1 à 10, à cheval sur deux sourates.
  let v=voisins('page',1,10);
  assert.deepEqual(v.apres,{i:11,titre:'Page 2',sous:''});
  v=voisins('page',41,50);
  assert.deepEqual(v.avant,{i:40,titre:'Page 4',sous:''});
  assert.deepEqual(v.apres,{i:51,titre:'Page 6',sous:''});
  v=voisins('page',11,20);
  assert.deepEqual(v.avant,{i:10,titre:'Page 1',sous:''});
  v=voisins('page',8,10);
  assert.deepEqual(v.avant,{i:7,titre:'Page 1',sous:'Première'});
});

test('un seul verset à la fois : le verset voisin, même d’une sourate à l’autre',()=>{
  let v=voisins('focus',10,10);
  assert.deepEqual(v.avant,{i:9,titre:'Verset 2',sous:''});
  assert.deepEqual(v.apres,{i:11,titre:'Verset 4',sous:''});
  v=voisins('focus',8,8);
  assert.deepEqual(v.avant,{i:7,titre:'Première · 7',sous:'Sourate précédente'});
  v=voisins('focus',52,52);
  assert.deepEqual(v.apres,{i:53,titre:'Troisième · 1',sous:'Sourate suivante'});
});

test('le verset que l’on lit est le dernier à avoir passé la ligne de lecture',()=>{
  assert.equal(L.enVue([120,480,900,1400],300),0);
  assert.equal(L.enVue([-600,-200,180,700],300),2);
  assert.equal(L.enVue([-600,-200,300,700],300),2);
  assert.equal(L.enVue([-2000,-1500,-900,-300],300),3);
  // Tout en haut de la page, avant le premier verset : c'est encore le premier.
  assert.equal(L.enVue([420,800],300),0);
  assert.equal(L.enVue([],300),0);
});

test('le verset de la fiche se range entre l’en-tête et elle, sans bouger s’il est déjà lisible',()=>{
  // Un écran de 852 de haut : l'en-tête finit à 66, la fiche commence à 470.
  const ecran={tete:66,fiche:470};
  // Déjà lisible : rien ne bouge, même tout près de l'en-tête ou de la fiche.
  assert.equal(L.ranger({...ecran,haut:120,bas:300}),'');
  assert.equal(L.ranger({...ecran,haut:66,bas:456}),'');
  // Couvert par la fiche, et assez court pour tenir : il remonte juste au-dessus d'elle.
  assert.equal(L.ranger({...ecran,haut:300,bas:520}),'end');
  assert.equal(L.ranger({...ecran,haut:400,bas:458}),'end');
  // Son début est sous l'en-tête : on le reprend à son début.
  assert.equal(L.ranger({...ecran,haut:-40,bas:200}),'start');
  // Trop haut pour tenir entre les deux (360 de place) : on le prend à son début, la fin se lit en faisant défiler.
  assert.equal(L.ranger({...ecran,haut:271,bas:671}),'start');
  assert.equal(L.ranger({...ecran,haut:-900,bas:900}),'start');
  // Juste la place qu'il faut : il tient encore.
  assert.equal(L.ranger({...ecran,haut:300,bas:660}),'end');
  assert.equal(L.ranger({...ecran,haut:300,bas:661}),'start');
});

test('après s’être rangé, le verset ne bouge plus',()=>{
  const ecran={tete:66,fiche:470,air:30,marge:14};
  // Rangé au-dessus de la fiche : son bas est à 14 d'elle.
  assert.equal(L.ranger({...ecran,haut:236,bas:456}),'');
  // Pris à son début : son haut est à 30 sous l'en-tête, même si la fiche couvre sa fin.
  assert.equal(L.ranger({...ecran,haut:96,bas:496}),'start');
  assert.equal(L.ranger({...ecran,haut:96,bas:456}),'');
});

test('l’avancement d’un son reste entre 0 et 1, même sans durée connue',()=>{
  assert.equal(L.avance(3,12),.25);
  assert.equal(L.avance(0,12),0);
  assert.equal(L.avance(15,12),1);
  assert.equal(L.avance(-1,12),0);
  assert.equal(L.avance(3,NaN),0);
  assert.equal(L.avance(3,0),0);
  assert.equal(L.avance(NaN,12),0);
  assert.equal(L.avance(3,Infinity),0);
});

test('les durées se lisent en minutes et secondes',()=>{
  assert.equal(L.duree(3),'0:03');
  assert.equal(L.duree(12.9),'0:12');
  assert.equal(L.duree(75),'1:15');
  assert.equal(L.duree(600),'10:00');
  assert.equal(L.duree(NaN),'0:00');
  assert.equal(L.duree(-4),'0:00');
});

test('la pastille de vitesse fait le tour des vitesses, puis revient',()=>{
  let v=1;const vues=[];
  for(let k=0;k<5;k++){v=L.vitesseSuivante(v);vues.push(v)}
  assert.deepEqual(vues,[1.25,1.5,.5,.75,1]);
  assert.equal(L.vitesseSuivante('1.25'),1.5);
  assert.equal(L.vitesseSuivante(7),1);
  assert.equal(L.dire(1),'1×');
  assert.equal(L.dire(1.25),'1,25×');
  assert.equal(L.dire(.5),'0,5×');
  assert.deepEqual(L.VITESSES,[.5,.75,1,1.25,1.5]);
  assert.deepEqual(L.REPRISES,[1,2,3,5,0]);
});
