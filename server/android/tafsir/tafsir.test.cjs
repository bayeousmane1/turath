// After install.py: what the application really ships.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=process.env.TAFSIR_DIST,files=()=>fs.readdirSync(dist,{recursive:true});
const pages=()=>Array.from({length:114},(_,i)=>JSON.parse(fs.readFileSync(path.join(dist,`${i+1}.json`))));
test('every verse of the Quran has its summary',{skip:!dist},()=>{
  const {surahs}=JSON.parse(fs.readFileSync(path.join(dist,'../../quran-data.json')));let total=0;
  pages().forEach((p,i)=>{
    const n=surahs[i].count;total+=n;
    for(let a=1;a<=n;a++)assert.ok(p.x[a]?.e,`${i+1}:${a}`);
    assert.equal(Object.keys(p.x).length,n);
  });
  assert.equal(total,6236);
});
test('opinions are in French, under at least two names',{skip:!dist},()=>{
  pages().forEach((p,i)=>{for(const [a,x] of Object.entries(p.x)){
    const says=[...x.c,...x.q.flatMap(q=>q[1])];
    assert.ok(x.e&&x.t.length,`${i+1}:${a}`);
    assert.ok(new Set(says.map(s=>s[0])).size>=2,`${i+1}:${a}`);
    for(const s of says){assert.equal(s.length,2);assert.ok(s[0]&&s[1]);assert.doesNotMatch(s[1],/[\u0621-\u064a]{12}|undefined/)}
  }});
});
test('the Arabic books stay out of the application',{skip:!dist},()=>{
  assert.equal(files().length,114);
  assert.ok(files().reduce((n,f)=>n+fs.statSync(path.join(dist,f)).size,0)<20e6);
});
