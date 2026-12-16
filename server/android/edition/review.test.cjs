const test=require('node:test');
const assert=require('node:assert/strict');
const plan=require('./review.js');
const has=key=>['2:255','112:1','112:2'].includes(key);
test('the review calendar uses civil days, even across a DST transition',()=>{
  assert.equal(plan.day(new Date(2026,2,30,0,1))-plan.day(new Date(2026,2,29,23,59)),1);
  assert.equal(plan.day(new Date(2027,0,1))-plan.day(new Date(2026,11,31)),1);
});
test('a session produces distinct canonical references in order of appearance',()=>{
  assert.deepEqual(plan.distinct(['2:255','112:1','2:255',null,'','200:44'],has),['2:255','112:1']);
  assert.deepEqual(plan.distinct([],has),[]);
});
test('do not silently rewrite invalid data or coordinates',()=>{
  assert.deepEqual(plan.parse(null,has),[]);
  const r={key:'2:255',level:0,due:20000};
  for(const rows of [{},null,[r,r],[{...r,key:'900:3'}],[{...r,key:'2:0255'}],[{...r,due:-1}],[{...r,level:7}]]){
    assert.throws(()=>plan.parse(JSON.stringify(rows),has));
  }
  assert.deepEqual(plan.parse(JSON.stringify([{...r,extra:'discard'}]),has),[r]);
});
test('repeating a known verse increases the interval, asking to repeat resets it',()=>{
  let t=20400,a=plan.change([],'112:1','add',t);
  assert.deepEqual(plan.change(a,'112:1','add',t),a);
  for(const n of [1,3,7,14,30,60,60]){
    assert.deepEqual(plan.keys(a,t),['112:1']);
    a=plan.change(a,'112:1','known',t);
    assert.deepEqual(plan.keys(a,t),[]);
    assert.deepEqual(plan.keys(a,t,true),['112:1']);
    assert.equal(a[0].due,t+n);t+=n;
  }
  a=plan.change(a,'112:1','later',t);
  assert.equal(a[0].level,0);
  assert.equal(a[0].due,t+1);
  assert.deepEqual(plan.change(a,'112:1','remove',t),[]);
});
test('a future verse stays out of the due queue and the source list stays in place',()=>{
  const a=[{key:'112:1',level:1,due:4},{key:'2:255',level:3,due:1},{key:'112:2',level:0,due:3}];
  assert.deepEqual(plan.keys(a,3),['2:255','112:2']);
  assert.equal(a[0].key,'112:1');
});
