'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('./coeur.js'),Scenes=require('./scenes.js');
const cat=JSON.parse(fs.readFileSync(path.join(__dirname,'maitres.json'),'utf8')),P=C.ouvrir(cat),noms=l=>l.map(m=>m.id);

test('le catalogue contient les douze figures attendues et passe le contrôle',()=>{
  assert.deepEqual(C.verifier(cat),[]);
  assert.deepEqual(noms(P.maitres),['cheikh-ahmadou-bamba','el-hadj-malick-sy','cheikh-ibrahim-niass','seydina-limamou-laye','mame-diarra-bousso','cheikh-saad-bouh','sidi-al-mukhtar-al-kunti','cheikh-ahmad-at-tijani','imam-al-ghazali','cheikh-abdelkader-al-jilani','al-junayd','rabia-al-adawiyya']);
  assert.equal(P.une().id,'cheikh-ahmadou-bamba');
});
test('chaque notice est complète : étapes, enseignements, lieux, sources, sans doublon ni espace perdu',()=>{
  for(const m of P.maitres){
    assert.ok(m.etapes.length>=4&&m.transmis.length>=3&&m.sources.length>=3,m.id);
    assert.ok(m.oeuvres.length||m.sansOeuvre,m.id);
    assert.ok(Scenes.noms.includes(m.scene),m.scene);
  }
  assert.equal(new Set(P.maitres.map(m=>m.scene)).size,P.maitres.length,'une illustration par maître');
  const texte=JSON.stringify(cat),bavure=/ {2}| "|'|\.\.\./.exec(texte);
  assert.equal(bavure&&texte.slice(bavure.index-40,bavure.index+20),null,'typographie');
  assert.equal(C.fin('« Oui » : vrai ?'),'«\u00a0Oui\u00a0»\u00a0: vrai\u00a0?');
  assert.doesNotMatch(texte,/lorem|TODO|exemple\.com/i);
});
test('les récits non établis sont annoncés comme tels',()=>{
  const dit=(id,mot)=>assert.match(JSON.stringify(P.par(id).etapes),mot);
  dit('rabia-al-adawiyya',/Les historiens le lisent comme une légende/);
  dit('cheikh-abdelkader-al-jilani',/La tradition raconte/);
  dit('cheikh-ahmad-at-tijani',/Il y rapporte avoir vu/);
  dit('seydina-limamou-laye',/Certaines sources datent l’Appel de 1884/);
  dit('cheikh-saad-bouh',/Les historiens discutent encore/);
});
test('une fiche incomplète ou fausse est refusée',()=>{
  const copie=()=>JSON.parse(JSON.stringify(cat)),avec=f=>{const c=copie();f(c);return C.verifier(c).join('\n')};
  assert.match(avec(c=>{c.maitres[1].etapes.length=2}),/moins de quatre étapes/);
  assert.match(avec(c=>{c.maitres[1].id=c.maitres[0].id}),/identifiant répété/);
  assert.match(avec(c=>{c.maitres[2].region='mars'}),/région/);
  assert.match(avec(c=>{c.maitres[2].voie='inconnue'}),/voie/);
  assert.match(avec(c=>{c.maitres[3].lieux.push('nulle-part')}),/lieux/);
  assert.match(avec(c=>{c.maitres[4].arabe='latin'}),/nom arabe/);
  assert.match(avec(c=>{c.maitres[5].autour[0]={id:'personne',lien:'x'}}),/renvoi inconnu/);
  assert.match(avec(c=>{c.maitres[6].sources.pop()}),/sources/);
  assert.match(avec(c=>{c.maitres[7].etapes[0].titre=' '}),/titre/);
  assert.match(avec(c=>{c.lieux.touba.lat=200}),/position/);
  assert.deepEqual(C.verifier(null),['catalogue illisible']);
});
test('filtres par région, voie, époque, et réunis',()=>{
  assert.equal(P.filtrer({region:'senegal'}).length,5);
  assert.deepEqual(noms(P.filtrer({region:'afrique'})).slice(5),['cheikh-saad-bouh','sidi-al-mukhtar-al-kunti'],'l’Afrique de l’Ouest comprend le Sénégal');
  assert.deepEqual(noms(P.filtrer({region:'maghreb'})),['cheikh-ahmad-at-tijani']);
  assert.equal(P.filtrer({region:'orient'}).length,4);
  assert.deepEqual(noms(P.filtrer({voie:'Qadiriyya'})),['cheikh-saad-bouh','sidi-al-mukhtar-al-kunti','cheikh-abdelkader-al-jilani']);
  assert.equal(P.filtrer({epoque:'debuts'}).length,4);
  assert.equal(P.filtrer({epoque:'siecle18'}).length,2);
  assert.deepEqual(noms(P.filtrer({region:'orient',voie:'Qadiriyya',epoque:'debuts'})),['cheikh-abdelkader-al-jilani']);
  assert.equal(P.filtrer().length,12);
});
test('la recherche accepte accents, majuscules, signes et arabe',()=>{
  assert.equal(C.norme('Al-Ghazâlî — Ihyâ’'),'al ghazali ihya');
  assert.equal(C.norme('ʿAlî Œuvre أَحْمَد'),'ali oeuvre احمد');
  const un=(mots,id)=>assert.deepEqual(noms(P.filtrer({mots})),[id],mots);
  un('KHASSAIDES touba','cheikh-ahmadou-bamba');un('layene yoff','seydina-limamou-laye');un('jilani baghdad'.replace('gh','g'),'cheikh-abdelkader-al-jilani');
  un('الكنتي','sidi-al-mukhtar-al-kunti');un('gabon','cheikh-ahmadou-bamba');un('jawahir','cheikh-ahmad-at-tijani');
  assert.ok(noms(P.filtrer({mots:'ghazali ihya'})).includes('imam-al-ghazali'));
  assert.deepEqual(P.filtrer({mots:'zzz'}),[]);
  assert.deepEqual(P.lieux('gabon').map(l=>l.id),['mayumba']);
});
test('garder, lire, reprendre, puis sauvegarder et restaurer sans rien perdre',()=>{
  let a=C.vide();const m=P.une();
  assert.equal(P.reprise(a),null);
  a=C.garder(a,m.id,10);assert.ok(a.gardes[m.id]);assert.deepEqual(noms(P.filtrer({gardes:a.gardes})),[m.id]);
  a=C.lire(C.lire(a,m.id,1,20),m.id,0,30);
  assert.deepEqual(C.avance(a,m),{lus:2,total:6,pour100:33,fini:false,suivante:2});
  assert.equal(P.reprise(a).etape,2);
  const b=C.lire(C.garder(C.vide(),'al-junayd',5),m.id,4,5),r=C.reunir(a,JSON.parse(JSON.stringify(b)));
  assert.deepEqual(Object.keys(r.gardes).sort(),['al-junayd',m.id]);assert.deepEqual(r.lus[m.id],[0,1,4]);assert.equal(r.dernier.ts,30);
  assert.deepEqual(C.reunir(r,r),r);
  for(let i=0;i<6;i++)a=C.lire(a,m.id,i,40+i);
  assert.equal(C.avance(a,m).fini,true);assert.equal(P.reprise(a),null);
  assert.equal(C.garder(a,m.id).gardes[m.id],undefined);
});
test('un état abîmé ou malveillant ne casse rien',()=>{
  for(const x of [null,7,'x',[],{gardes:[],lus:{a:'x'},dernier:{id:'../x'}}])assert.deepEqual(C.nettoyer(x),C.vide());
  const r=C.nettoyer({gardes:{'al-junayd':'x','<img>':1},lus:{'al-junayd':[3,-1,3,'a',900,1]},dernier:{id:'al-junayd',etape:1.5}});
  assert.deepEqual(r,{v:1,gardes:{'al-junayd':1},lus:{'al-junayd':[1,3]},dernier:null});
});
test('le portrait du jour est stable dans la journée et fait le tour de tous les maîtres',()=>{
  assert.equal(P.duJour(new Date(2026,11,24,1)).id,P.duJour(new Date(2026,11,24,23)).id);
  const tour=Array.from({length:12},(_,i)=>P.duJour(new Date(2026,11,24+i)).id);
  assert.equal(new Set(tour).size,12);
});
test('atlas et lignées : les cités attendues, des chaînes qui se suivent',()=>{
  const lieux=P.atlas();
  for(const id of ['touba','tivaouane','kaolack','yoff','porokhane','fes','tombouctou','bagdad'])assert.ok(lieux.find(l=>l.id===id)?.maitres.length,id);
  assert.ok(lieux.every(l=>l.maitres.length),'aucun lieu orphelin');
  assert.ok(new Set(cat.chaines.map(c=>c.voie)).size>=4);
  // Dans une chaîne, chacun naît après celui qui précède.
  for(const c of cat.chaines){const ne=c.maillons.map(x=>x.id?P.par(x.id).ne:Number(/\d{3,4}/.exec(x.dates||'')?.[0])||0).filter(Boolean);assert.deepEqual(ne,[...ne].sort((a,b)=>a-b),c.voie)}
  assert.deepEqual(P.voyage(P.une()).map(t=>t.lieu),['mbacke','touba','mayumba','boutilimit','diourbel']);
});
test('chaque illustration est autonome, sans adresse, sans style en ligne et sans identifiant répété',()=>{
  const tout=Scenes.noms.map(n=>Scenes.scene(n)).join('');
  assert.equal(Scenes.noms.length,12);
  assert.doesNotMatch(tout.replaceAll('http://www.w3.org/2000/svg',''),/https?:|style=|NaN|undefined|<script|<text/);
  const ids=[...tout.matchAll(/ id="([^"]+)"/g)].map(x=>x[1]),vus=[...tout.matchAll(/url\(#([^)]+)\)/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const v of vus)assert.ok(ids.includes(v),v);
});
