/* Les wirds s'inscrivent dans la coque. */
ajouter('wirds',{page:()=>WirdSpace.slot(),mount(p){
  const zone=document.getElementById('wird-space');
  WirdSpace.mount(zone).catch(err=>{if(zone?.isConnected)zone.textContent=err.message});
  if(p==='wirds'&&!zone)notice('Les wirds ne s’ouvrent pas.');
},garde:WirdSpace.garde});
