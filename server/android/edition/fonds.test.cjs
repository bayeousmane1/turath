const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('./fonds-core.js');
const meta={folder:'Essais',author:'Équipe QA',title:'Exemple technique',edition:'V1',rights:'Maquette',lang:'Français',source:'Fichier de test'};
const data=()=>C.prepare(meta,'Un deux trois\nQuatre cinq six','line');
test('Alternative spellings find the appropriate folders',()=>{
  for(const [i,q] of [[0,'mouride'],[1,'tidjan'],[2,'niass'],[3,'qadriyya'],[4,'ghazali'],[5,'arabi']]){
    const [folder,author]=C.folders[i];assert.ok(C.hits(C.catalog({folder,author}),q));
  }
  assert.equal(C.folders[3][1],'');
});
test('Three layers, Arabic, UTF-8 BOM, blank lines, refrain',()=>{
  const r=C.passages('\uFEFFR: أزرق | az | bleu\r\n\r\nVert |  | Green');
  assert.equal(r.length,2);assert.equal(r[0].refrain,true);assert.equal(r[1].phonetic,'');
  assert.ok(C.hits('أَزْرَق','ازرق'));
  assert.equal(C.passages('un\ndeux\n\ntrois','para').length,2);
  assert.equal(C.passages('a\tb\tc','tsv')[0].translation,'c');
  assert.equal(C.passages('R: x | y','plain')[0].text,'R: x | y');
});
test('Malformed and oversized imports rejected without truncation',async()=>{
  for(const s of ['','\0x','R:  | b | c','x | y | z | t','a\n'.repeat(20001),'z'.repeat(10001)])assert.throws(()=>C.passages(s));
  await assert.rejects(C.prepare({...meta,author:''},'x','line'));
  await assert.rejects(C.prepare({...meta,folder:''},'x','line'));
});
test('Same transcription in distinct editions is retained',async()=>{
  const a=await data(),b=await C.prepare(meta,a.text.replace('\n','\r\n'),'line');
  assert.equal(a.key,b.key);assert.notEqual(a.key,(await C.prepare({...meta,edition:'V2'},a.text,'line')).key);
  assert.notEqual(a.key,(await C.prepare(meta,a.text+'!','line')).key);
});
test('No direct approval, incomplete evidence, silent correction or reuse after withdrawal',async()=>{
  const b=C.record(await data()).book;
  assert.throws(()=>C.transition(b,'reviewed','Test','No'));
  assert.throws(()=>C.transition({...b,translated:1},'submitted'));
  assert.throws(()=>C.transition({...b,meta:{...meta,source:''}},'submitted'));
  const r=C.transition(b,'submitted');
  assert.throws(()=>C.transition(r,'reviewed'));
  const ok=C.transition(r,'reviewed','Test','Contrôle');
  const gone=C.transition(ok,'withdrawn','Test','Retrait');
  assert.throws(()=>C.record({},gone));
  assert.equal(C.transition(gone,'draft').status,'draft');
  const revised=C.record(await data(),ok).book;
  assert.equal(revised.rev,2);assert.equal(revised.status,'draft');assert.equal(revised.id,ok.id);assert.equal(revised.who,'');
});
test('Transfers stripped of decisions, original media, local IDs and notes',async()=>{
  const v=C.record(await data()).version;
  const raw=await C.pack([{...v,original:'private',who:'private',status:'reviewed',marks:['private']}]);
  assert.ok(!raw.includes('private')&&!raw.includes('reviewed')&&!raw.includes(v.id));
  const [a]=await C.unpack(raw);
  assert.equal(a.key,v.key);assert.equal(C.record(a).book.status,'draft');
  await assert.rejects(C.unpack(raw.replace('trois','dix')));
  await assert.rejects(C.unpack('{"schema":"other"}'));
  await assert.rejects(C.pack(Array(41).fill(v)));
});
test('A repeated refrain never moves the reader automatically',()=>{
  const find=C.tracker(C.passages('un deux trois\nbleu vert rouge\nun deux trois\nquatre cinq six'));
  for(const q of ['un deux trois','un deux','bleu vert orange','bleu','rien'])assert.equal(C.certain(find(q),q),false);
  assert.equal(C.certain(find('bleu vert rouge'),'bleu vert rouge'),true);
  assert.equal(find('bleu vert rouge')[0].i,1);
});
test('20,000 passages, accents, limited candidate display',()=>{
  const rows=C.passages(Array.from({length:20000},(_,i)=>'repère numéro '+i).join('\n'));
  const lookup=C.tracker(rows);
  assert.equal(lookup('repere numero 19999')[0].i,19999);
  assert.ok(lookup('repere numero').length<=5);
});
const Mentor=require('./mentor.js');
test('A direct match can straddle two lines, with confirmation on repeated text',()=>{
  const rows=C.passages('un deux trois\nbleu vert rouge\nun deux trois','line');
  const match=Mentor.locator(rows,C,'text');
  const both=match('deux trois bleu vert',0);
  assert.equal(both.auto,true);
  assert.equal(both.list[0].i,1);
  assert.equal(both.list[0].from,0);
  assert.equal(match('un deux trois',1).auto,false);
  assert.equal(match('trois bleu',1).auto,false);
  const two=Mentor.locator([...rows,rows[1]],C,'text')('deux trois bleu vert',0);
  assert.equal(two.auto,false);
  const tr=Mentor.locator([{translation:'fleur sur la'},{translation:'table en bois'}],C,'translation');
  assert.equal(tr('sur la table',1).auto,true);
});
test('Active recall calendar advances, retries, resets and keeps no typed text',()=>{
  let state=Mentor.schedule({},0,'add',10);
  const start=state;
  for(const [d,until] of [[10,11],[11,14],[14,21],[21,35],[35,65],[65,125],[125,245],[245,365]]){
    state=Mentor.schedule(state,0,'known',d);
    assert.deepEqual(Mentor.queue(state,until-1),[]);
    assert.deepEqual(Mentor.queue(state,until),[0]);
  }
  assert.equal(start[0].level,0);
  state=Mentor.schedule(state,1,'again',365);
  assert.deepEqual(Mentor.queue(state,365),[1,0]);
  assert.deepEqual(state[1],{due:365,level:0,times:1,misses:1});
  assert.equal(Mentor.schedule(state,0,'slow',365)[0].due,366);
  assert.deepEqual(Mentor.queue(Mentor.schedule(state,0,'drop',365),365),[1]);
  assert.throws(()=>Mentor.schedule(state,0,'invalid',365));
});
test('Comparison respects word order, repetitions, diacritics and limits',()=>{
  assert.deepEqual(Mentor.compare('Été été ici','ete la ici',C.norm),{missing:['ete'],extra:['la']});
  assert.deepEqual(Mentor.compare('بَاب أَزْرَق','باب ازرق',C.norm),{missing:[],extra:[]});
  assert.throws(()=>Mentor.compare('a '.repeat(241),'',C.norm));
});
test('Migrate unique unchanged passages only, keeping current notes and recall',()=>{
  const prev={marks:[0,1,2],at:1,notes:{1:'note'}},plan={1:{due:2}};
  const v1=C.passages('A\nB\nA\nC','line'),v2=C.passages('A\nC\nB\nC','line');
  v2[2].phonetic='change';
  const review=Mentor.transfer(v1,v2,prev,{...plan,3:{due:8}});
  assert.deepEqual(review.map(x=>x.target),[null,2,null,null]);
  assert.equal(review[1].changed,true);
  assert.throws(()=>Mentor.merge(review,prev,plan,null,null));
  const ok=[review[1]];
  assert.deepEqual(Mentor.merge(ok,prev,plan,null,null),{reading:{marks:[2],at:2,notes:{2:'note'}},plan:{2:{due:2}}});
  const current={marks:[2],at:0,notes:{2:'recent'}},active={2:{due:6}};
  assert.deepEqual(Mentor.merge(ok,prev,plan,current,active),{reading:current,plan:active});
});
const Concordance=require('./concordance.js');
test('Concordance respects layers, word boundaries, Arabic marks, order and repeated examples',()=>{
 const line={text:'النُّور الأَزْرق',translation:'du ciel bleu clair',phonetic:'essai'};
 const search=(q,field='any',how='exact')=>Concordance.matcher(q,field,how,C)(line);
 assert.deepEqual(search('النور الازرق'),['text']);
 assert.deepEqual(search('ciel bleu','text'),[]);
 assert.deepEqual(search('ciel bleu'),['translation']);
 assert.deepEqual(search('bleu ciel'),[]);
 assert.deepEqual(search('bleu ciel','any','words'),['translation']);
 assert.deepEqual(search('ble'),[]);
 assert.deepEqual(search('ble','any','contains'),['translation']);
 assert.deepEqual(search('essai bleu'),[]);
 assert.throws(()=>search(' ! '));
});
test('20,000-line Direct probe, common joins, late references, refrains and unknowns',()=>{
  for(const [lead,line,colour,tail,repeat] of [
    ['point de départ','ligne','couleur','fin','refrain vert et bleu'],
    ['بداية السطر','سطر','لون','نهاية','دائرة زرقاء في الوسط']
  ]){
    const rows=Array.from({length:20000},(_,i)=>({text:i%7?lead+' '+line+i+' '+colour+i+' '+tail:repeat}));
    const locate=Mentor.locator(rows,C,'text');
    for(let n=0;n<20;n++){
      const k=7*(n*138+1)+2;
      const a=locate(rows[k].text,0),b=locate(colour+k+' '+tail+' '+lead+' '+line+(k+1),k);
      const r=locate(repeat,k),unknown=locate('x1 y2 z3',k);
      assert.ok(a.auto&&a.list[0].i===k);
      assert.ok(b.auto&&b.list[0].from===k&&b.list[0].i===k+1);
      assert.ok(!r.auto&&r.list.length===5&&Math.abs(r.list[0].i-k)<=4);
      assert.ok(!unknown.auto&&!unknown.list.length);
    }
  }
});
test('Direct can follow three short lines, but never invents text across a gap',()=>{
  const locate=Mentor.locator([{text:'un deux'},{text:'trois'},{text:'quatre cinq'}],C,'text');
  const r=locate('deux trois quatre',0);
  assert.ok(r.auto&&r.list[0].from===0&&r.list[0].i===2);
  assert.equal(Mentor.locator([{phonetic:'un deux'},{phonetic:''},{phonetic:'trois'}],C,'phonetic')('un deux trois',0).auto,false);
  assert.equal(Mentor.locator([{text:'un deux trois un deux trois'}],C,'text')('un deux trois',0).auto,false);
});
