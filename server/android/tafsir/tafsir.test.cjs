const test=require('node:test'),assert=require('node:assert/strict'),zlib=require('node:zlib'),fs=require('node:fs'),path=require('node:path');
const T=require('./tafsir-core.js');
const open=async b=>new Uint8Array(zlib.inflateSync(Buffer.from(b)));
// A made-up book: ranks 0.. in its table, and one letter outside it.
const table='\x01\x02 0123456789abcdef\n﴿﴾';
function pack(groups){
  const bytes=s=>Buffer.concat([...s].map(c=>{const i=table.indexOf(c);if(i>=0)return Buffer.from([i]);const n=c.codePointAt(0);return Buffer.from([255,n&255,n>>8&255,n>>16])}));
  const z=groups.map(g=>zlib.deflateSync(bytes(g.map(([a,b,t])=>a+'\x01'+b+'\x01'+t).join('\x02'))));
  const head=groups.map((g,i)=>[g[0][0],g.at(-1)[1],z[i].length]);
  const all=Buffer.concat([Buffer.from(JSON.stringify(head)+'\n'),...z]);
  return all.buffer.slice(all.byteOffset,all.byteOffset+all.length);
}
test('a passage is read from the right group, rare letters included',async()=>{
  const f=pack([[[1,1,'abc'],[2,4,'de ص 𞸀 f']],[[6,6,'cab']]]);
  assert.equal((await T.passage(f,table,1,open)).text,'abc');
  assert.deepEqual(await T.passage(f,table,3,open),{from:2,to:4,text:'de ص 𞸀 f'});
  assert.equal((await T.passage(f,table,6,open)).text,'cab');
  assert.equal(await T.passage(f,table,5,open),null);
});
test('a quote is found whatever the vowels, and only on whole words',()=>{
  const text='قَالَ: هُوَ الأَحَدُ، لَا شَرِيكَ لَهُ.';
  const [a,b]=T.locate(text,'هو الأحد لا شريك');
  assert.equal(text.slice(a,b),'هُوَ الأَحَدُ، لَا شَرِيكَ');
  assert.equal(T.locate(text,'هو الأ'),null);
  assert.equal(T.locate(text,''),null);
});
test('the verse is found inside a passage shared by several',()=>{
  const text='﴿قل هو الله أحد﴾ ثم ﴿الله الصمد﴾';
  assert.equal(T.verseAt(text,'اللَّهُ الصَّمَدُ'),text.lastIndexOf('﴿'));
  assert.equal(T.verseAt(text,'لم يلد ولم يولد'),-1);
});
test('pieces keep every character and never lose the mark',()=>{
  const text='ab ﴿cd﴾ ef\ngh ij',rows=T.pieces(text,[5,13]);
  assert.equal(rows.map(r=>r.map(p=>p.text).join('')).join('\n'),text);
  assert.equal(rows.flat().filter(p=>p.mark).map(p=>p.text).join('|'),'d﴾| ef|gh');
  assert.ok(rows.flat().filter(p=>p.verse).every(p=>'﴿cd﴾'.includes(p.text)));
});
test('coverage lists',()=>{assert.deepEqual(T.covers([1,3,5,5],2),[1,3]);assert.equal(T.covers([1,3,5,5],4),null);assert.equal(T.covers(undefined,1),null)});

// After install.py: what the application really ships.
const dist=process.env.TAFSIR_DIST;
test('every shipped quote is in the shipped book, at the shipped verse',{skip:!dist},async()=>{
  const read=n=>fs.readFileSync(path.join(dist,n)),books=JSON.parse(read('livres.json')),seen=new Map();let quotes=0,verses=0,short=0;
  for(let s=1;s<=114;s++){
    const page=JSON.parse(read(s+'.json'));short+=page.m.filter(Boolean).length;
    for(const [a,x] of Object.entries(page.x)){
      verses++;assert.ok(x.e&&x.t.length);
      for(const [id,view,quote,ref] of [...x.c,...x.q.flatMap(q=>q[1])]){
        const [rs,ra]=ref?ref.split(':').map(Number):[s,Number(a)],k=id+rs+':'+ra;
        assert.ok(T.author(id)&&view);
        if(!seen.has(k)){const f=read(`${id}/${rs}.bin`);seen.set(k,await T.passage(f.buffer.slice(f.byteOffset,f.byteOffset+f.length),books.tables[id],ra,open))}
        assert.ok(T.locate(seen.get(k).text,quote),`${s}:${a} ${id}`);quotes++;
      }
    }
  }
  assert.equal(short,6236);assert.equal(verses,books.written);
  for(const a of T.AUTHORS){assert.ok(books.tables[a.id]);assert.ok(books.verses[a.id]>3800)}
  console.log(`${verses} verses, ${quotes} quotes`);
});
test('every commentary opens at the first and last verse it covers',{skip:!dist},async()=>{
  const books=JSON.parse(fs.readFileSync(path.join(dist,'livres.json')));
  for(const s of [1,2,18,55,114]){
    const page=JSON.parse(fs.readFileSync(path.join(dist,s+'.json')));
    for(const [id,spans] of Object.entries(page.b)){
      if(!spans.length)continue;
      const f=fs.readFileSync(path.join(dist,id,s+'.bin')),buf=f.buffer.slice(f.byteOffset,f.byteOffset+f.length);
      for(const v of [spans[0],spans.at(-1)]){const b=await T.passage(buf,books.tables[id],v,open);assert.ok(b&&b.text.length>3&&b.from<=v&&v<=b.to,`${id} ${s}:${v}`);assert.ok(!/undefined/.test(b.text))}
    }
  }
});
