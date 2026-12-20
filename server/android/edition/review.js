/* Only scripture references and user-selected dates are kept. No recording or transcript. */
const ReviewPlan=(()=>{
  const cadence=[1,3,7,14,30,60],limit=6236;
  function day(date=new Date()){
    return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  }
  function parse(raw,hasVerse){
    if(raw===null)return [];
    const rows=JSON.parse(raw);
    if(!Array.isArray(rows)||rows.length>limit)throw Error('Liste illisible');
    const seen=new Set();
    return rows.map(({key,due,level})=>{
      if(typeof key!=='string'||!/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(key)||seen.has(key)||
         !hasVerse(key)||!Number.isInteger(due)||due<0||due>1000000||
         !Number.isInteger(level)||level<0||level>=cadence.length)throw Error('Référence illisible');
      seen.add(key);
      return {key,due,level};
    });
  }
  function keys(rows,today,all=false){
    return rows.filter(r=>all||r.due<=today).sort((a,b)=>a.due-b.due||a.key.localeCompare(b.key,'fr',{numeric:true})).map(r=>r.key);
  }
  function change(rows,key,action,today){
    const old=rows.find(r=>r.key===key),others=rows.filter(r=>r.key!==key);
    if(action==='remove')return others;
    if(action==='add')return old?rows:[...rows,{key,due:today,level:0}];
    if(!old||!['later','known'].includes(action))throw Error('Action invalide');
    if(action==='later')return [...others,{key,due:today+1,level:0}];
    return [...others,{key,due:today+cadence[old.level],level:Math.min(cadence.length-1,old.level+1)}];
  }
  function distinct(events,hasVerse){
    return Array.from(new Set(events.filter(key=>typeof key==='string'&&hasVerse(key))));
  }
  return {day,parse,keys,change,distinct,cadence};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ReviewPlan;
