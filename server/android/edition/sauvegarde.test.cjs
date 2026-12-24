const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('./sauvegarde.js');
const contenu={coran:{schema:'turath-quran-private-v1',saved:['1:1'],likes:[],notes:{'2:255':'À relire'}},livres:{livres:[{titre:'Essai',type:'texte',passages:[['un','','',0]]}]}};
test('un fichier composé se rouvre à l’identique',async()=>{
  const x=await S.ouvrir(await S.composer(contenu,new Date('2026-12-24T10:00:00Z')));
  assert.deepEqual(x.contenu,contenu);
  assert.equal(new Date(x.date).toISOString(),'2026-12-24T10:00:00.000Z');
});
test('un fichier abîmé ou étranger est refusé, avec une phrase claire',async()=>{
  const bon=await S.composer(contenu);
  await assert.rejects(S.ouvrir(bon.replace('À relire','Changé')),/modifi|abîm|incomplet/i);
  await assert.rejects(S.ouvrir('{"a":1}'));
  await assert.rejects(S.ouvrir('pas du json'));
  await assert.rejects(S.ouvrir(bon.slice(0,-30)));
});
test('les anciens fichiers de TURÂTH s’ouvrent encore',async()=>{
  const a=await S.ouvrir(JSON.stringify({schema:'turath-quran-private-v1',last:'2:5',saved:['2:5'],likes:[],notes:{}}));
  assert.deepEqual(a.contenu.coran.saved,['2:5']);
  const b=await S.ouvrir(JSON.stringify({schemaVersion:1,works:[{id:'x',title:'T',passages:[{text:'un'}]}],favorites:['x'],progress:{}}));
  assert.equal(b.contenu.livres.ancien.works.length,1);
});
test('deux notes différentes sont gardées toutes les deux, une seule fois',()=>{
  assert.equal(S.noter('',' Bonjour '),'Bonjour');
  assert.equal(S.noter('Bonjour','Bonjour'),'Bonjour');
  const deux=S.noter('Première','Seconde');
  assert(deux.includes('Première')&&deux.includes('Seconde'));
  assert.equal(S.noter(deux,'Seconde'),deux);
  assert.equal(S.noter('Garde',{}),'Garde');
});
