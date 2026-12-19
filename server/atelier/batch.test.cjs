const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const FondsCore=require('../android/edition/fonds-core.js');
const Batch=Function('FondsCore',fs.readFileSync(__dirname+'/batch.js','utf8')+'\nreturn Batch')(FondsCore);
test('Manifest supports quoted fields, embedded lines and French headers',()=>{
 const m=Batch.table('fichier;Titre;Édition;crédits\r\nchemin/essai.txt;"texte;test";"un\n""deux""";oui\r\n');
 assert.equal(m.get('chemin/essai.txt').title,'texte;test');
 assert.equal(m.get('chemin/essai.txt').edition,'un\n"deux"');
 for(const bad of ['fichier;source\nx;a\nx;b','fichier;Titre\nx;"nom','titre,fonds\nA,B','fichier;fichier\na;b'])assert.throws(()=>Batch.table(bad));
});
test('Three parallel layers preserve blanks and never shift a line',()=>{
 const lines=FondsCore.passages(Batch.combine('A\nB\nC\n',null,'x\n\ny\n'));
 assert.deepEqual(lines.map(x=>x.translation),['x','','y']);
 assert.throws(()=>Batch.combine('a\nb','a','a'));
 assert.throws(()=>Batch.combine('a\n\nb',null,'1\n2\n3'));
});
test('Read relative paths, sidecars and ignored files',async()=>{
 const file=(name,text)=>{const f=new File([text],name);f.webkitRelativePath='Root/QA/Team/'+name;return f};
 const {jobs,errors}=Batch.organize([file('Doc.txt','abc'),file('Doc.ph.txt','ABC'),file('no.tr.txt','missing'),file('bad.bin','xx')],true);
 assert.equal(jobs.length,1);assert.equal(errors.length,2);
 const x=await Batch.load(jobs[0],'line');
 assert.equal(x.meta.author,'Team');assert.equal(x.meta.folder,'QA');assert.equal(x.ph,1);
});
test('Large batches roundtrip back into the Android importer and keep order',async()=>{
 const files=Array.from({length:83},(_,i)=>({mode:'line',meta:{title:'Test '+i,folder:'QA',author:'User'},text:'a '+i}));
 const lots=await Batch.bundles(files);
 assert.equal(lots.length,3);
 const parsed=(await Promise.all(lots.map(x=>FondsCore.unpack(x)))).flat();
 assert.equal(parsed.length,83);assert.equal(parsed[82].meta.title,'Test 82');
});
test('Split by bytes before hit count',async()=>{
 const item={mode:'line',meta:{title:'Test',folder:'QA',author:'Team'},text:('e'.repeat(9999)+'\n').repeat(350)};
 const lots=await Batch.bundles([item,item,item]);
 assert.equal(lots.length,2);
 assert.ok(lots.every(s=>Buffer.byteLength(s)<=8388608));
});
