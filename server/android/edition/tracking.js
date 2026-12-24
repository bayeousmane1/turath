/* Temporary review queue. Store references only, scoped to one live session. */
const flagged=new Set();
let lastTrack=null;
function paintTrack(s,last){
  const el=$('#t-track');
  if(!el)return;
  if(lastTrack!==session){flagged.clear();lastTrack=session}
  const v=last&&c.byKey(last.key);
  let html='';
  if(v&&!quiet&&!prayerMode){
    const marked=flagged.has(v.key);
    html='<span>Dernier repère · '+esc(v.key)+'</span>'+
      b('flag',marked?'Retirer ce repère':'À revoir','aria-pressed="'+marked+'" data-key="'+esc(v.key)+'"');
    if(!active&&stopped&&flagged.size)html+='<a href="#apprendre/marques">Revoir ma sélection ('+flagged.size+')</a>';
  }
  if(active&&!prayerMode)html+=b('stop',finishing?'Finalisation…':'Stop micro',finishing?'disabled':'');
  replaceMarkup(el,html);
}
function lastKeys(onlyFlags=false){
  if(active||!stopped||!session)return [];
  return session.snapshot().events.map(item=>item.key).filter(key=>!onlyFlags||flagged.has(key));
}
