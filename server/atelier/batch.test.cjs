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
const Workbench=Function('FondsCore',fs.readFileSync(__dirname+'/workbench.js','utf8')+'\nreturn Workbench')(FondsCore);
const sample=async()=>({path:'essai.txt',text:'un\ndeux',mode:'line',meta:{title:'Essai',folder:'QA',author:'User'},checked:true,digest:await FondsCore.digest(JSON.stringify(FondsCore.passages('un\ndeux')))});
test('Work files reopen incomplete notices, preserve selection and detect corruption',async()=>{
 const x=await sample();x.checked=false;x.meta.author='';
 const saved=await Workbench.session([x]);
 const [v]=await Workbench.restore(saved);
 assert.equal(v.meta.author,'');assert.equal(v.n,2);assert.equal(v.checked,false);assert.equal(v.digest,x.digest);
 await assert.rejects(Workbench.restore(saved.replace('deux','trois')));
});
test('Inventory comparison distinguishes absent, identical, new, edited notice and changed text',async()=>{
 const x=await sample();
 const old=Workbench.indexSummary([x,{...x,path:'b'},{...x,path:'c'},{...x,path:'d'}]);
 const curr=[x,{...x,path:'b',meta:{...x.meta,author:'Other'}},{...x,path:'c',digest:'x'},{...x,path:'new'}];
 assert.deepEqual(Workbench.compareInventory(old,curr),{changes:['Identique','Notice à vérifier','Transcription modifiée','Nouveau fichier'],absent:['d']});
});
test('Mass edits have an exact dry run with reversible notices',async()=>{
 const x=await sample(),y=await sample();y.meta.author='QA';
 const edit=Workbench.prepareEdit([x,y],{author:'QA'});
 assert.equal(x.meta.author,'User');assert.equal(edit.preview.length,1);
 edit.apply();assert.equal(x.meta.author,'QA');
 edit.undo();assert.equal(x.meta.author,'User');assert.equal(y.meta.author,'QA');
});
test('Collation tolerates an inserted passage and exposes diacritics and layered differences',()=>{
 const a=FondsCore.passages('Alpha\nBêta\nGamma | a | b\nR: fin\nR: fin'),b=FondsCore.passages('Alpha\nAjout\nBeta\nGamma | a | c\nR: fin\nR: fin');
 const pairs=Workbench.collate(a,b);
 assert.deepEqual(pairs.map(r=>r.status),['Identique','Seulement à droite','Graphie différente','Couches différentes','Identique','Identique']);
 assert.deepEqual(pairs.filter(r=>r.left!==null).map(r=>r.left),[0,1,2,3,4]);
});
test('Bibliography groups only identical references and preserves separate editions',async()=>{
 const a=await sample();
 assert.equal(Workbench.bibliography([a,a,{...a,meta:{...a.meta,edition:'V2'}}]).length,2);
});
const Companions=require('./companions.js');
test('Match per author, preserve accents, prevent cross-folder ambiguity and sort folios',()=>{
 const make=(key)=>({name:key.split('/').at(-1),webkitRelativePath:key});
 const books=['Lot/A/Poème.txt','Lot/B/Poème.txt'].map(path=>({path}));
 const files=['Lot/A/Poème--10.png','Lot/A/Poème--2.png','Lot/B/Poème--Essai.wav','Lot/B/Poème--Essai.srt',
    'Lot/B/Poème--Séance.mp3','Lot/C/Poème.mp3','Lot/A/Poème--a.vtt'].map(make);
 const table=Batch.table('fichier;crédits;source;droits\nB/Poème--Essai.wav;Lecteur;Local;Essai\n');
 const r=Companions.match(files,books,table);
 assert.equal(r.warnings.length,2);
 assert.equal(r.matches.length,4);
 assert.equal(r.matches[0].file.name,'Poème--2.png');
 assert.equal(r.matches[2].work,books[1]);
 assert.equal(r.matches[2].clock.name,'Poème--Essai.srt');
 assert.equal(r.matches[2].fields.credit,'Lecteur');
 assert.equal(r.used.size,1);
 const conflict=Companions.match([files[0]],[...books,{path:'Lot/A/Poème.epub'}]);
 assert.equal(conflict.matches.length,0);
 const collision=Companions.match([files[0]],[...books,{path:'Lot/A/Poème--10.txt'}]);
 assert.equal(collision.matches.length,0);
});
test('Reject conflicting timestamps, keep individual credits and isolate media without rights',()=>{
 const books=[{path:'Un.txt'}],files=['Un.mp3','Un.wav','Un.vtt'].map(name=>({name}));
 assert.equal(Companions.match(files,books).matches.length,0);
 assert.equal(Companions.combine({credit:'A'},{credit:'B',rights:'Test'}).credit,'A');
 assert.throws(()=>Companions.combine({date:'A'.repeat(70)},{}));
 const media={tracks:[{name:'a'},{name:'b'}],folios:[{name:'c'}]};
 const only=Companions.subset(media,new Set([media.tracks[0],media.folios[0]]));
 assert.equal(only.tracks.length,1);assert.equal(media.tracks.length,2);
 assert.equal(Companions.subset(media,new Set()),null);
});
const Conductor=require('./conductor.js');
test('A chorus does not consume solo turns and a cycle resets for a new work',()=>{
 const first={lines:FondsCore.passages('a\nR: b\nc\nd\ne\nf'),start:0,end:5};
 const next={lines:FondsCore.passages('a\nb\nc'),start:1,end:2};
 assert.deepEqual(Conductor.plan([first,next],2,2).map(s=>s.voice),[1,0,1,2,2,1,1,1]);
 assert.deepEqual(Conductor.plan([first],2,1,false).map(s=>s.voice),[1,2,1,2,1,2]);
 assert.throws(()=>Conductor.plan([{...first,end:6}]));
 assert.throws(()=>Conductor.plan([first],0));
});
test('Portable run sheets exclude text, map reordered works and reject other editions',async()=>{
 const work=k=>({book:{meta:{title:'Private title '+k,author:'Example',source:'Shelf '+k},digest:k},lines:FondsCore.passages('Unpublished\\nDraft'.replace('\\n','\n')),start:0,end:1});
 const list=[work('a'),work('b')],steps=Conductor.plan(list);
 steps[1].voice=7;
 const raw=await Conductor.references(list,steps,FondsCore);
 assert.doesNotMatch(raw,/Private|Unpublished|Draft|Shelf/);
 assert.deepEqual(await Conductor.restore(raw,list,FondsCore),steps);
 assert.equal((await Conductor.restore(raw,list.slice().reverse(),FondsCore))[0].w,1);
 await assert.rejects(Conductor.restore(raw,[work('x'),list[1]],FondsCore));
 await assert.rejects(Conductor.restore(JSON.stringify({...JSON.parse(raw),steps:[[1,-1,2]]}),list,FondsCore));
});
test('10,000 corrections, immutable preview, complete rollback and session integrity',async()=>{
 const x=await sample();
 const books=Array.from({length:10000},(_,i)=>({...x,path:'D/'+i+'.txt',meta:{...x.meta,author:'Team '+i}}));
 const edit=Workbench.prepareEdit(books,{genre:'Classement',lang:'Arabe'});
 assert.equal(edit.preview.length,10000);
 assert.equal(books[9999].meta.genre,undefined);
 edit.apply();assert.ok(books.every(v=>v.meta.lang==='Arabe'&&v.meta.genre==='Classement'));
 edit.undo();assert.ok(books.every((v,i)=>!v.meta.lang&&!v.meta.genre&&v.meta.author==='Team '+i));
 const reopened=await Workbench.restore(await Workbench.session(books));
 assert.equal(reopened.length,10000);
 assert.equal(Workbench.compareInventory(Workbench.indexSummary(books),reopened).changes.filter(v=>v==='Identique').length,10000);
 await assert.rejects(Workbench.session([...books,x]));
});
const Steward=require('./steward.js');
test('Author dashboard separates homonyms, detects missing evidence and excludes binary data',()=>{
 const books=['A','B'].map(folder=>({meta:{author:'Same',folder},n:4,ph:4,tr:0}));
 const x={name:'A',blob:new Blob(['private']),digest:'d',credit:'QA',origin:'Test',rights:'',date:''};
 const attachments=new Map([[books[0],{tracks:[{...x,cues:[[0,100,'estimate'],[100,200,'file']]}],folios:[{...x,regions:[]}]}]]);
 const {groups,reports}=Steward.index(books,attachments,()=>[]);
 assert.equal(groups.length,2);
 assert.equal(groups[0].issues,1);assert.equal(groups[0].loose,1);
 assert.equal(groups[0].estimated,1);assert.equal(groups[1].issues,0);
 assert.equal(reports.get(books[0]).assets[0].octets,7);
 assert.equal(reports.get(books[0]).flags.tr,true);
 assert.equal(reports.get(books[1]).flags.ph,false);
 assert.equal(reports.get(books[1]).flags.silent,true);
 assert.equal('blob' in reports.get(books[0]).assets[0],false);
});
test('Identical filenames across all six starting folders keep their text, timing and credit',async()=>{
 // Technical markers only. A path is a proposed destination, never proof of authorship.
 const docs=[],media=[],expected=new Map();
 let csv='fichier;credits;source;droits\nTest--A.wav;Ambigu;Ambigu;Ambigu\n';
 for(const [i,[folder,author]] of FondsCore.folders.entries()){
   const path=folder+'/'+(author||'Attribution à préciser')+'/';
   expected.set('Collection/'+path+'Test.txt',i);
   for(const [name,value] of [['Test.txt','QA'],['Test.ph.txt','PH'],['Test.tr.txt','TR'],
       ['Test--A.wav','WAV'],['Test--A.vtt','VTT'],['Test--01.png','PNG']]){
     const f=new File([value+i],name);
     f.webkitRelativePath='Collection/'+path+name;
     (Companions.kind(f)?media:docs).push(f);
   }
   csv+=path+'Test--A.wav;Voix '+i+';Cote '+i+';Test '+i+'\n';
 }
 const {jobs,errors}=Batch.organize(docs.reverse(),true);
 assert.deepEqual(errors,[]);assert.equal(jobs.length,6);
 const books=await Promise.all(jobs.map(job=>Batch.load(job,'line')));
 const {matches,warnings,used}=Companions.match(media,books,Batch.table(csv));
 assert.deepEqual(warnings,[]);assert.equal(matches.length,12);assert.equal(used.size,6);
 for(const book of books){
   const i=expected.get(book.path);
   assert.ok(Number.isInteger(i));
   const [folder,author]=FondsCore.folders[i];
   assert.equal(book.meta.folder,folder);assert.equal(book.meta.author,author||'Attribution à préciser');
   assert.equal(book.text,'QA'+i+' | PH'+i+' | TR'+i);
   const pair=matches.filter(m=>m.work===book);
   assert.equal(pair.length,2);
   const voice=pair.find(x=>x.kind==='audio');
   assert.equal(await voice.file.text(),'WAV'+i);
   assert.equal(await voice.clock.text(),'VTT'+i);
   assert.equal(voice.fields.credit,'Voix '+i);
   assert.equal(voice.fields.origin,'Cote '+i);assert.equal(voice.fields.rights,'Test '+i);
   assert.equal(await pair.find(x=>x.kind==='page').file.text(),'PNG'+i);
 }
});
