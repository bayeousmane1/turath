/* Private revision schedule and matching helpers. No raw speech or typed answer is saved. */
const Mentor=(()=>{
 'use strict';
 const intervals=[1,3,7,14,30,60,120];
 function schedule(state,i,result,today){
   const old=state[i]||{level:0,times:0,misses:0};
   const next={...state};
   if(result==='drop'){delete next[i];return next}
   if(result==='add'){
     if(!state[i])next[i]={...old,due:today};
     return next;
   }
   if(!['again','slow','known'].includes(result))throw Error('Choix de révision inconnu.');
   const due=today+(result==='again'?0:result==='slow'?1:intervals[old.level]);
   next[i]={level:result==='known'?Math.min(intervals.length-1,old.level+1):0,due,times:old.times+1,misses:old.misses+Number(result==='again')};
   return next;
 }
 function queue(state,today,all=false){
   return Object.keys(state).map(Number).filter(i=>all||state[i].due<=today)
     .sort((a,b)=>state[a].due-state[b].due||state[b].misses-state[a].misses||a-b);
 }
 function transfer(oldRows,newRows,reading,plan){
   const positions=list=>{
     const x=new Map();
     for(const [i,r] of list.entries())x.set(r.text,x.has(r.text)?null:i);
     return x;
   };
   const before=positions(oldRows),after=positions(newRows);
   const ids=new Set([...(reading?.marks||[]),...Object.keys(reading?.notes||{}).map(Number),...Object.keys(plan||{}).map(Number)]);
   if(reading&&Number.isInteger(reading.at))ids.add(reading.at);
   return [...ids].sort((a,b)=>a-b).map(i=>{
     const text=oldRows[i].text,match=after.get(text);
     return {i,text,target:before.get(text)!==null&&Number.isInteger(match)?match:null,changed:Number.isInteger(match)&&
       (oldRows[i].translation!==newRows[match].translation||oldRows[i].phonetic!==newRows[match].phonetic)};
   });
 }
 function merge(chosen,prev,plan,current,active){
   const reading=structuredClone(current||{marks:[],notes:{},at:0}),next=structuredClone(active||{});
   for(const {i,target} of chosen){
     if(!Number.isInteger(target))throw Error('Correspondance ambiguë.');
     if(prev?.marks.includes(i)&&!reading.marks.includes(target))reading.marks.push(target);
     if(prev?.notes[i]&&!reading.notes[target])reading.notes[target]=prev.notes[i];
     if(plan[i]&&!next[target])next[target]=plan[i];
     if(prev?.at===i&&!current)reading.at=target;
   }
   return {reading,plan:next};
 }
 function compare(expected,answer,normal){
   const tokens=v=>normal(v).split(/\s+/).filter(Boolean);
   const a=tokens(expected),b=tokens(answer);
   if(a.length>240||b.length>240)throw Error('Comparaison limitée à 240 mots par réponse.');
   const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
   for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
     dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
   const missing=[],extra=[];
   let i=0,j=0;
   while(i<a.length||j<b.length){
     if(i<a.length&&j<b.length&&a[i]===b[j]){i++;j++}
     else if(j===b.length||(i<a.length&&dp[i+1][j]>=dp[i][j+1]))missing.push(a[i++]);
     else extra.push(b[j++]);
   }
   return {missing,extra};
 }
 // Index adjacent lines using a streaming rolling window. Only spans crossing a
 // boundary are added here. Single-line proposals still use the reader's index.
 function locator(rows,core,layer){
   const values=rows.map(r=>({text:r[layer]||''})),find=core.tracker(values),cross=new Map();
   const words=values.map(r=>core.norm(r.text).split(' ').filter(Boolean));
   for(let i=1;i<words.length;i++){
     if(!words[i-1].length||!words[i].length)continue;
     const key=words[i-1].at(-1)+' '+words[i][0];
     if(!cross.has(key))cross.set(key,[]);
     cross.get(key).push(i);
   }
   return (input,position)=>{
     const q=core.norm(input).split(' ').filter(Boolean).slice(-24);
     const found=find(input).map(x=>({...x,from:x.i}));
     let saturated=false;
     if(q.length>=3&&new Set(q).size>=2){
       const seen=new Set();
       for(let j=1;j<q.length;j++){
         const list=cross.get(q[j-1]+' '+q[j])||[];
         if(list.length>600)saturated=true;
         for(const i of list.slice(0,600)){
           if(seen.has(i)||j>words[i-1].length||q.length-j>words[i].length)continue;
           if(q.slice(0,j).join(' ')===words[i-1].slice(-j).join(' ')&&q.slice(j).join(' ')===words[i].slice(0,q.length-j).join(' ')){
             found.push({i,from:i-1,score:1,exact:true});seen.add(i);
           }
         }
       }
     }
     found.sort((a,b)=>b.score-a.score||Math.abs(a.i-position-1)-Math.abs(b.i-position-1)||a.i-b.i);
     const auto=!saturated&&core.certain(found,q.join(' '));
     return {list:found.slice(0,5),auto};
   };
 }
 return {intervals,schedule,queue,transfer,merge,compare,locator};
})();
if(typeof module!=='undefined')module.exports=Mentor;
