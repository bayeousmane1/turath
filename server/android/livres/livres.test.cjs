const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('./coeur.js'),{noter}=require('../edition/sauvegarde.js');
/* Textes fabriqués pour les tests, sans aucun contenu religieux. */
const V=['شجر طويل قرب النهر','بيت صغير على الجبل','ريح خفيفة في المساء','نور الصباح على البحر'],P=['shajar tawîl','bayt saghîr','rîh khafîfa','nûr as-sabâh'],T=['Un grand arbre près de la rivière','Une petite maison sur la montagne','Un vent léger dans le soir','La lumière du matin sur la mer'];
const T1=l=>l.map(p=>p[0]);

test('une ligne par passage, sans toucher aux vers latins',()=>{
  const r=C.decouper('Premier vers court\nDeuxième vers\n\nTroisième vers\nQuatrième');
  assert.equal(r.mode,'lignes');assert.deepEqual(T1(r.passages),['Premier vers court','Deuxième vers','Troisième vers','Quatrième']);
});
test('les colonnes se reconnaissent, dans n’importe quel ordre',()=>{
  const a=C.decouper(V.map((v,i)=>`${v} | ${P[i]} | ${T[i]}`).join('\n'));
  assert.equal(a.mode,'colonnes');assert.deepEqual(a.passages[1],[V[1],P[1],T[1],0]);
  const b=C.decouper(V.map((v,i)=>`${P[i]}\t${T[i]}\t${v}`).join('\n'));
  assert.deepEqual(b.passages[2],[V[2],P[2],T[2],0]);
  const c=C.decouper(V.map((v,i)=>`${v} | ${T[i]}`).join('\n')),d=C.decouper(V.map((v,i)=>`${v} | ${P[i]}`).join('\n'));
  assert.deepEqual(c.passages[0],[V[0],'',T[0],0]);assert.deepEqual(d.passages[0],[V[0],P[0],'',0]);
});
test('un vers suivi de sa phonétique et de sa traduction, avec ou sans lignes vides',()=>{
  for(const sep of ['\n\n','\n']){
    const r=C.decouper('# Première partie\n'+V.map((v,i)=>[v,P[i],T[i]].join('\n')).join(sep));
    assert.equal(r.mode,'blocs');assert.deepEqual(r.passages[0],['Première partie','','',2]);assert.deepEqual(r.passages[4],[V[3],P[3],T[3],0]);assert.equal(r.passages.length,5);
  }
  assert.deepEqual(C.decouper(V.map((v,i)=>v+'\n'+T[i]).join('\n')).passages[2],[V[2],'',T[2],0]);
});
test('les deux hémistiches d’un vers restent ensemble',()=>{
  for(const s of [' *** ','\t','      ',' ... ',' ۞ ']){
    const r=C.decouper([V[0]+s+V[1],V[2]+s+V[3]].join('\n'));
    assert.deepEqual(T1(r.passages),[V[0]+'\n'+V[1],V[2]+'\n'+V[3]],JSON.stringify(s));
  }
});
test('une prose coupée à la largeur de la page se recolle',()=>{
  const p='Ce paragraphe a été copié depuis une page imprimée où chaque ligne est coupée à une largeur fixe, sans lien avec le sens de la phrase. '.repeat(3).trim(),mur=p.replace(/(.{60,72})\s/g,'$1\n');
  const r=C.decouper([mur,mur,mur].join('\n\n'));
  assert.equal(r.mode,'paragraphes');assert.deepEqual(T1(r.passages),[p,p,p]);
});
test('les numéros déjà écrits ne se lisent pas deux fois',()=>{
  assert.deepEqual(T1(C.decouper(V.map((v,i)=>`${i+1}. ${v}`).join('\n')).passages),V);
  assert.deepEqual(T1(C.decouper(V.map((v,i)=>`${'١٢٣٤'[i]} - ${v}`).join('\n')).passages),V);
  const l=['1914 fut sèche','1915 fut douce','1916 fut longue','1917 fut brève'];
  assert.deepEqual(T1(C.decouper(l.join('\n')).passages),l);
});
test('refrains, longs paragraphes et limites',()=>{
  assert.deepEqual(C.decouper('R: Revient ici\nVers seul').passages[0],['Revient ici','','',1]);
  const long='Une phrase assez longue pour remplir la page. '.repeat(120).trim(),l=C.decouper(long).passages;
  assert(l.length>2&&l.every(p=>p[0].length<=2400));assert.equal(T1(l).join(' '),long);
  assert.throws(()=>C.decouper(' \n '),/Aucun texte/);assert.throws(()=>C.decouper('a\u0000b'),/lisible/);assert.throws(()=>C.decouper('x\n'.repeat(40001)),/deux livres/);
});
test('titre tiré du fichier, sinon du texte',()=>{
  assert.equal(C.titreDe('le_jardin_du_matin (2).docx',[]),'Le jardin du matin');
  assert.equal(C.titreDe('IMG_20260101.txt',[['Un titre','','',2]]),'Un titre');
  assert.equal(C.titreDe('document.pdf',[]),'');
});
test('recherche sans voyelles ni accents, et titres qui se répondent',()=>{
  const l=C.decouper(V.map((v,i)=>`${v} | ${P[i]} | ${T[i]}`).join('\n')).passages;
  assert.deepEqual(C.chercher(l,'MONTAGNE petite'),[1]);assert.deepEqual(C.chercher(l,'النّهر'),[0]);assert.deepEqual(C.chercher(l,''),[]);
  assert(C.memeTitre('Le Jardin du matin','jardin du matin'));assert(!C.memeTitre('Jardin','Jardinier du soir'));assert(!C.memeTitre('','x'));
  assert.equal(C.resume(l),'4 passages · arabe, phonétique et traduction');assert.equal(C.resume([['Seul','','',0]]),'1 passage');
});
test('réunir deux carnets ne perd rien',()=>{
  const r=C.reunir({signets:[4],notes:{1:'ici'},place:7,favori:false},{signets:[2,4,99,-1],notes:{1:'là',3:'autre',500:'hors'},place:2,favori:true},50,noter);
  assert.deepEqual(r,{signets:[2,4],notes:{1:'ici\n\nlà',3:'autre'},place:7,favori:true});
  assert.deepEqual(C.reunir({},{notes:null,place:12},10,noter),{signets:[],notes:{},favori:false,place:0});
});
