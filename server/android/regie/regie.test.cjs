const test=require('node:test'),assert=require('node:assert/strict');
global.Score=require('../../media/score.js');
const R=require('./player.js');
test('LRC, WebVTT, SRT, seconds, milliseconds, boundaries and gaps',()=>{
 const x=R.parse('[00:01.20]a\n[00:02.30]b');
 assert.equal(R.locate(x.cues,1199),-1);assert.equal(R.locate(x.cues,1200),0);
 assert.equal(R.locate(x.cues,2300),1);
 for(const prefix of ['WEBVTT\n\n','1\n']){
  const y=R.parse(prefix+'00:00:02,100 --> 00:00:04.500\nBonjour\nle jour');
  assert.equal(y.cues[0].startMs,2100);assert.equal(R.locate(y.cues,4500),-1);
 }
 const t=R.parse('{"src":"lecture.mp3","cues":[{"start":0.2,"end":2,"ar":"س"},{"startMs":3000,"text":"fin"}]}');
 assert.equal(R.locate(t.cues,2999),-1);assert.equal(R.locate(t.cues,3000),1);
});
test('Reject unsafe sources, empty captions and overlaps before touching the timeline',()=>{
 for(const src of ['http://a','javascript:alert(1)','file:/etc','https://a:b@host','data:text/html;base64,YQ==','../private'])assert.throws(()=>R.parse(JSON.stringify({src,cues:[{start:0,text:'OK'}]})));
 assert.throws(()=>R.parse('[{"start":0,"end":2,"text":"a"},{"start":1,"text":"b"}]'));
 assert.throws(()=>R.parse('[{"start":0,"text":""}]'));
});
