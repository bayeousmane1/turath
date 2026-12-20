const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./engine.js');globalThis.WirdEngine=C;const L=require('./library.js');
const steps=[{name:'A',n:3,ar:'نص'},{name:'B',n:1,ph:'test',warn:'check first'}];
const example={title:'Test',group:'QA',source:'Fiche de test',modes:['pair'],steps};
test('A step never advances or exceeds its own target, including repeated taps',()=>{
 let s=C.create(steps);assert.throws(()=>C.change(s,steps,'next'));
 for(let i=0;i<200;i++)s=C.change(s,steps,'inc');
 assert.deepEqual(s.counts,[3,0]);assert.equal(s.at,0);
 assert.equal(C.change(s,steps,'dec').counts[0],2);assert.throws(()=>C.change(s,steps,'adjust',4));
});
test('Warn before counting, even when adjusting. Completion is separate and reversible.',()=>{
 let s=C.create(steps);const act=(k,v)=>s=C.change(s,steps,k,v,122);
 act('goto',1);assert.throws(()=>act('inc'));assert.throws(()=>act('adjust',1));
 act('ack');act('inc');assert.throws(()=>act('finish'));
 assert.equal(C.summary(s,steps).first,0);act('goto',0);act('adjust',3);
 assert.equal(s.done,0);act('finish');assert.equal(s.done,122);
 assert.throws(()=>act('dec'));act('reopen');act('dec');assert.equal(s.done,0);
 assert.deepEqual(JSON.parse(JSON.stringify(s)).counts,[2,1]);
});
test('Local dates survive leap year, daylight saving time and Monday navigation',()=>{
 for(const a of ['2024-02-29','2026-03-29','2026-10-25','2027-01-01'])assert.equal(C.add(C.add(a,1),-1),a);
 assert.equal(C.monday('2027-01-01'),'2026-12-28');assert.equal(C.date('2025-02-29'),false);
});
test('No pending days before activation or across another schedule or book',()=>{
 const p={a:[{since:'2026-01-02',mode:'pair'},{since:'2026-01-04',mode:'combined'}]},h={'a:2026-01-02:am':{done:1}};
 const v=C.days('a',p,h,'2026-01-01','2026-01-04');
 assert.deepEqual(v.map(x=>x.slot),['am','pm','am','pm','noon','sunset','isha']);assert.equal(v.filter(x=>x.entry).length,1);
 assert.equal(C.days('b',p,h,'2026-01-01','2026-01-04').length,0);
 assert.deepEqual(C.slots('friday','2026-01-02'),['fri']);assert.deepEqual(C.slots('friday','2026-01-03'),[]);
});
test('Import is versioned, bounded, and excludes personal state and foreign links',async()=>{
 const p=await C.pack([{...example,done:123,entries:['secret'],url:'https://example.invalid'}]),text=JSON.stringify(p);
 const [b]=await C.unpack(text);assert(!text.includes('secret'));assert.equal(b.url,undefined);
 assert.equal(b.id,(await C.unpack(text))[0].id);
 assert.notEqual(b.id,(await C.unpack(JSON.stringify(await C.pack([{...example,title:'V2'}]))))[0].id);
 await assert.rejects(C.unpack(text.replace('Fiche','FichE')));
 await assert.rejects(C.unpack(JSON.stringify(await C.pack([example,example]))));
 for(const bad of [{pages:['data:image/svg+xml,test']},{steps:[{...steps[0],n:0}]},{modes:['constructor']},{steps:[{...steps[0],page:1}]}])assert.throws(()=>C.readEntry({...example,...bad}));
});
test('Administration accepts separate original and transliteration and rejects shifted fields',()=>{
 assert.equal(C.parse('3 | nom | A | B\n1|nom|C')[0].ph,'B');
 assert.equal(C.parse('3|x|a|b|c')[0].tr,'c');assert.equal(C.parse('3|x|a|b')[0].tr,undefined);
 for(const v of ['0|a|x','2||z','3|b||','3|x|a|b|c|d','1.2|x|y'])assert.throws(()=>C.parse(v));
});
test('Reading schedules do not flatten weekly and group variants',()=>{
 const b=L.archive.find(x=>x.choices);assert.throws(()=>L.steps(b,'2026-01-02','fri',999));
 for(const n of [800,1000,1200,1420,1600])assert.equal(L.steps(b,'2026-01-02','fri',n).find(x=>x.variable).n,n);
 const ibn=L.archive.find(x=>x.id==='ibn');
 assert.equal(new Set(Array.from({length:7},(_,i)=>['day','night'].map(k=>L.steps(ibn,C.add('2026-01-01',i),k)[0].name)).flat()).size,14);
 for(const x of L.archive)assert.ok(x.source&&x.steps.every(t=>t.n>0&&(t.ar||t.external)));
});
test('A translation is optional and never changes the identifier of an edition without one',async()=>{
 const id=async x=>(await C.unpack(JSON.stringify(await C.pack([x]))))[0].id;
 const plain=await id(example);
 assert.equal(await id({...example,steps:steps.map(x=>({...x,tr:''}))}),plain);
 const tr=await id({...example,steps:[{...steps[0],tr:'Texte d’essai'},steps[1]]});
 assert.notEqual(tr,plain);
 assert.throws(()=>C.readEntry({...example,steps:[{...steps[0],tr:'x'.repeat(4401)}]}));
});
