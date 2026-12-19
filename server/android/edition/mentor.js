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
 // A normalized stream finds full expressions before using the bounded
 // approximate index. A blank layer breaks the stream at that passage.
 function locator(rows,core,layer){
   const parts=rows.map(r=>core.norm(r[layer]||''));
   let stream=' ',approximate;
   const starts=[];
   for(const text of parts){starts.push(stream.length);stream+=text+' '}
   function line(offset){
     let a=0,b=starts.length;
     while(a<b){
       const mid=(a+b)>>>1;
       if(starts[mid]<=offset)a=mid+1;else b=mid;
     }
     return a-1;
   }
   return (input,position)=>{
     const q=core.norm(input).split(' ').filter(Boolean).slice(-24);
     if(new Set(q).size<2||!rows.length)return {list:[],auto:false};
     const phrase=q.join(' '),needle=' '+phrase+' ';
     const distance=x=>Math.abs(x.i-position-1);
     const order=(a,b)=>b.score-a.score||distance(a)-distance(b)||a.i-b.i;
     const found=[];
     let p=stream.indexOf(needle),count=0,previous=-1;
     while(p!==-1){
       count++;
       const i=line(p+phrase.length);
       if(i!==previous){
         previous=i;
         const match={i,from:line(p+1),score:1,exact:true};
         if(found.length<5||order(match,found.at(-1))<0){
           found.push(match);found.sort(order);
           if(found.length>5)found.pop();
         }
         // The remaining hits must be farther away. No unseen occurrence
         // can make an already repeated expression eligible for auto-advance.
         if(found.length===5&&i>position+1&&distance(match)>=distance(found.at(-1)))break;
       }
       p=stream.indexOf(needle,p+1);
     }
     if(found.length)return {list:found,auto:count===1&&core.certain(found,phrase)};
     // Partial matches can be helpful, but must always be confirmed.
     if(!approximate)approximate=core.tracker(parts.map(text=>({text})));
     return {list:approximate(phrase).map(x=>({...x,from:x.i})).sort(order),auto:false};
   };
 }
 return {intervals,schedule,queue,transfer,merge,compare,locator};
})();
if(typeof module!=='undefined')module.exports=Mentor;
