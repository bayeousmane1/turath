const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const C=require('../android/edition/fonds-core.js'),S=require('./score.js');
const M=Function('FondsCore','Score',fs.readFileSync(path.join(__dirname,'edition.js'),'utf8')+'\nreturn MediaEdition')(C,S);
const data=()=>C.prepare({title:'Essai',folder:'QA',author:'Test'},'un\ndeux\ntrois\nquatre','line');
const rows=C.passages('un\ndeux\ntrois\nquatre');
test('Timestamps survive rounding, multi-hour playback and SRT commas',()=>{
 for(const t of [0,76,83456,3601001,36000000])assert.equal(S.time(S.clock(t,true)),t);
 assert.equal(S.time('01:04,560'),64560);assert.throws(()=>S.time('1:90'));
});
test('Silence boundaries ignore the lead-in, isolated glitches and the end',()=>{
 const pcm=Float32Array.from({length:6000},(_,i)=>i<400||i>=5600||i>2600&&i<3400||i===4301?0:.33);
 const {pauses,peaks}=S.analyse(pcm,1000);
 assert.equal(pauses.length,1);assert.ok(Math.abs(pauses[0]-3000)<60);assert.ok(peaks.every(p=>p>=0&&p<=100));
 assert.equal(S.analyse(new Float32Array(1000),1000).pauses.length,0);
});
test('Fixed cues survive a silence-guided refinement',()=>{
 const cues=S.propose(rows,12000,[2800,5900,9350],[[2,6400]]);
 assert.equal(cues[1][2],'silence');assert.deepEqual(cues[2],[6400,9350,'manual']);
 assert.equal(S.rowAt(cues,6400),2);assert.equal(S.rowAt(cues,12000),-1);
 assert.throws(()=>S.propose(rows,10000,[],[[1,9000],[2,8000]]));
});
test('Sparse anchors and extreme text lengths cannot create a negative span',()=>{
 for(let n=1;n<80;n++){
   const many=Array.from({length:n},(_,i)=>({text:'a'.repeat(i%2?9999:1)}));
   const cues=S.propose(many,n*100,Array.from({length:n},(_,i)=>i*99));
   assert.ok(cues.every(([a,b])=>b-a>=80));assert.equal(cues.at(-1)[1],n*100);
 }
});
test('Cue edits are non-mutating and keep neighbours contiguous',()=>{
 const original=[[0,1500,'file'],[1500,3000,'file'],[3000,3500,'file']];
 const next=S.trim(original,1,1250,2643,3500);
 assert.equal(next[0][1],1250);assert.equal(next[2][0],2643);assert.equal(original[0][1],1500);
 assert.throws(()=>S.trim(original,1,20,3900,3500));
});
test('Switch between performances at equal within-passage progress',()=>{
 assert.equal(S.rebase([[0,500],[500,1000]],[[0,800],[800,1800]],750),1300);
 assert.equal(S.rebase([[0,100],[500,900]],[[0,120],[120,300]],300),null);
});
test('Subtitle import preserves gaps and ignores subtitle text',()=>{
 const raw='WEBVTT\n\n00:00:00.100 --> 00:00:01.100\nother\n\n00:00:01.900 --> 00:00:03.100\nnotes\n';
 const cues=S.captions(raw,2,4000);
 assert.equal(S.rowAt(cues,1400),-1);
 for(const format of ['srt','vtt'])assert.deepEqual(S.captions(S.subtitle(rows,cues,'both',format),2,4000),cues);
 assert.equal(S.captions('[00:01.00]foo\n[00:02.03]bar',2,3000)[1][0],2030);
 assert.throws(()=>S.captions(raw,1,4000));
 assert.throws(()=>S.captions(raw.replace('01.900','00.700'),2,4000));
});
test('Linked zones work in reverse drag order and prefer the smallest hit',()=>{
 const r=S.box(1,[.8,.9],[.3,.5],2);
 assert.equal(S.locate([[0,0,0,1,1],r],.36,.6),1);
 assert.equal(S.locate([r],.9,.4),-1);
 assert.throws(()=>S.box(1,[0,0],[0,0],2));
 assert.throws(()=>S.region([2,0,0,.4,.4],2));
});
async function edition(){
 const item=await data();
 const v=await M.mediaFile(new File(['RIFF----WAVEtest'],'test.wav'),'audio');
 const img=await M.mediaFile(new File(['\x00'],'image.png'),'page').catch(()=>null);
 assert.equal(img,null);
 const track={...v,duration:4000,peaks:[],cues:S.propose(rows,4000),origin:'Source',rights:'Test',credit:'QA'};
 const folio=await M.mediaFile(new File([Buffer.from('89504e470d0a1a0a00000000','hex')],'essai.png'),'page');
 const page={...folio,origin:'Source',rights:'Test',credit:'QA',regions:[[0,.1,.2,.3,.2]]};
 return {item,media:{sum:item.sum,tracks:[track],folios:[page]}};
}
test('Edition round trip with separate media rights, page zones and no private reading state',async()=>{
 const {item,media}=await edition();item.notes='private';media.marks='private';
 const blob=await M.seal(item,media);
 assert.ok(!(await blob.text()).includes('private'));
 const r=await M.open(blob);assert.equal(r.item.key,item.key);
 assert.equal(r.media.folios[0].regions[0][3],.3);assert.equal(r.media.tracks[0].blob.size,16);
 assert.equal((await M.open(blob)).media.tracks[0].credit,'QA');
});
test('Reject damaged metadata, altered payload, unexpected trailing bytes and wrong media type',async()=>{
 const {item,media}=await edition();const b=await M.seal(item,media);
 await assert.rejects(M.open(new Blob([b.slice(0,98),'x',b.slice(99)])));
 await assert.rejects(M.open(new Blob([b.slice(0,-1),'Q'])));
 await assert.rejects(M.open(new Blob([b,'XYZ'])));
 await assert.rejects(M.mediaFile(new File(['<html>invalid</html>'],'test.jpg'),'page'));
});
test('Bindings require an intact transcript, matching recording and documented media',async()=>{
 const {item,media}=await edition(),v=media.tracks[0];
 const json=JSON.stringify(M.timing(v,item.sum));
 assert.deepEqual(M.timings(json,v,item.sum),v.cues);
 assert.throws(()=>M.timings(json,v,'other'));
 assert.throws(()=>M.timings(json,{...v,digest:'wrong'},item.sum));
 await assert.rejects(M.seal({...item,text:'modified'},media));
 v.rights='';await assert.rejects(M.seal(item,media));
});
test('Multi-work collections preserve plain text, folders and distinct voices in order',async()=>{
 const {item,media}=await edition(),other=await C.prepare({title:'Deux',folder:'Autre',author:'Inconnu'},'A\nB','line');
 const transfer=await M.collection([{work:item,media},{work:other}]);
 const copies=await M.receive(transfer);
 assert.equal(copies.length,2);
 assert.equal(copies[1].item.meta.folder,'Autre');
 assert.equal(copies[1].media,null);
 assert.equal(copies[0].media.tracks[0].duration,4000);
 assert.equal((await M.receive(await M.seal(item,media))).length,1);
 await assert.rejects(M.collection([{work:item},{work:item}]));
 await assert.rejects(M.collection(Array(41).fill({work:item})));
 for(const broken of [new Blob([transfer,'!']),transfer.slice(0,-1),new Blob([transfer.slice(0,81),'X',transfer.slice(82)])]){
   await assert.rejects(M.receive(broken));
 }
});
