/* Batch dialogs receive only the current editor state. All titles and notices are text nodes. */
const Assembly=(()=>{
 'use strict';
 function install({$,items,errors,node,action,attachments,view,invalidate,render,download,setMessage}){
   const check=(title,on=true)=>{
     const label=node('label','','check'),box=node('input');box.type='checkbox';box.checked=on;
     label.append(box,node('span',title));return {label,box};
   };
   const status=()=>{const p=node('p','','assembly-status');p.setAttribute('role','status');return p};
   const viewport=()=>node('div','','assembly-list');
   function general(type,title){
     const box=node('details'),grid=node('div','','grid');
     box.append(node('summary',title),node('p','Seuls les champs vides seront complétés. Vérifie chaque support dans Médias.'),grid);
     for(const [key,label,max] of [['credit','Crédit',350],['origin','Source ou cote',1000],['date','Date ou édition',60],['rights','Autorisation et preuve',2000]]){
       const el=node('label',label),input=node('input');input.name=key;input.maxLength=max;input.dir='auto';input.id='batch-'+type+'-'+key;el.append(input);grid.append(el);
     }
     return {box,read:()=>Object.fromEntries([...grid.querySelectorAll('input')].map(e=>[e.name,e.value.trim()]))};
   }
   function hold(dest,on){
     $('review').dataset.working=on?'yes':'no';$('close').disabled=on;
     for(const x of dest.querySelectorAll('button,input'))x.disabled=on;
   }
   function preview(matches){
     if(!matches.length)return;
     const dest=view('Relier les médias'),list=viewport(),message=status(),audio=general('audio','Mentions communes aux enregistrements'),page=general('page','Mentions communes aux feuillets');
     const picks=matches.map(m=>{
       const {label,box}=check(m.key),d=node('div','','assembly-line');
       d.append(label,node('small','→ '+m.work.meta.title+' · '+[m.work.meta.folder,m.work.meta.author].filter(Boolean).join(' · ')));
       if(m.clock)d.append(node('small','Minutage joint · '+m.clock.name));
       if(Object.values(m.fields).some(Boolean))d.append(node('small','Notice · '+Object.values(m.fields).filter(Boolean).join(' · ')));
       list.append(d);return {box,m};
     });
     const button=action('Relier la sélection',async()=>{
       const selected=picks.filter(x=>x.box.checked).map(x=>x.m);
       if(!selected.length){message.textContent='Choisis les médias à rattacher.';return}
       hold(dest,true);message.textContent='Analyse locale en cours…';
       try{
         const {updates,warnings}=await Companions.assemble(selected,attachments,{audio:audio.read(),page:page.read()},
           n=>{message.textContent='Analyse locale · '+n+' / '+selected.length});
         for(const [work,m] of updates)attachments.set(work,m);
         errors.push(...warnings);invalidate();render();
         $('review').close();
         setMessage((selected.length-warnings.length)+' fichiers rattachés · '+warnings.length+' écart(s). Vérifie les repères dans Médias.');
       }catch(err){message.textContent=err.message}finally{hold(dest,false)}
     });
     button.className='primary';button.id='attach-selected';
     const actions=node('div','','row');
     const total=()=>message.textContent=picks.filter(v=>v.box.checked).length+' sur '+picks.length+' médias sélectionnés';
     actions.append(action('Tout cocher',()=>{for(const x of picks)x.box.checked=true;total()}),
       action('Tout décocher',()=>{for(const x of picks)x.box.checked=false;total()}));
     list.onchange=total;total();
     dest.append(node('p','Vérifie chaque correspondance. Les sous-titres apportent les temps uniquement. Les fichiers sources restent inchangés.'),actions,list);
     if(matches.some(x=>x.kind==='audio'))dest.append(audio.box);
     if(matches.some(x=>x.kind==='page'))dest.append(page.box);
     dest.append(message,button);
   }
   $('assemble').onclick=()=>{
     const selected=items.filter(x=>x.checked);
     if(!selected.length||selected.length>40)return setMessage('Choisis de 1 à 40 œuvres par collection.');
     const dest=view('Composer une collection privée'),list=viewport(),picks=[],message=status();
     const consent=check('Je peux transférer les textes et chacun des supports cochés. Le fichier sera en clair.',false);
     consent.box.id='collection-consent';
     const types={tracks:'Lectures',folios:'Pages'};
     for(const x of selected){
       const media=attachments.get(x),d=node('div','','assembly-line');
       d.append(node('strong',x.meta.title+' · '+x.meta.author),node('small',[x.meta.folder,x.meta.source,x.meta.edition].filter(Boolean).join(' · ')),
         node('small','Texte inclus · '+(x.meta.rights||'droits à préciser sur la fiche')));
       for(const [kind,name] of Object.entries(types)){
         for(const v of media?.[kind]||[]){
           const complete=!!(v.credit.trim()&&v.origin.trim()&&v.rights.trim());
           const {box,label}=check(name+' · '+v.name+' · '+(v.credit||'crédit absent'),complete);
           box.disabled=!complete;box.dataset.type=kind;
           d.append(label,node('small',complete?[v.origin,v.date,v.rights].filter(Boolean).join(' · '):'Exclu · complète les mentions dans Médias.'));
           picks.push({box,v,complete,kind});
         }
       }
       list.append(d);
     }
     const tally=()=>{
       const active=picks.filter(x=>x.box.checked);
       const bytes=active.reduce((a,x)=>a+x.v.blob.size,0)+selected.reduce((a,x)=>a+new Blob([x.text]).size,0);
       message.textContent=selected.length+(selected.length>1?' œuvres · ':' œuvre · ')+active.length+(active.length>1?' médias inclus · ':' média inclus · ')+(picks.length-active.length)+' exclus · environ '+(bytes/1048576).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Mio';
       consent.box.checked=false;
     };
     const controls=node('div','','row');
     for(const [type,label] of [['none','Textes seuls'],['folios','Textes et pages'],['tracks','Textes et voix'],['all','Tous les supports renseignés']]){
       controls.append(action(label,()=>{for(const p of picks)p.box.checked=p.complete&&(p.kind===type||type==='all');tally()}));
     }
     list.onchange=tally;tally();
     const save=action('Télécharger la collection .turath',async()=>{
       if(!consent.box.checked){message.textContent='Confirme ton droit de transférer la sélection.';return}
       const enabled=new Set(picks.filter(x=>x.complete&&x.box.checked).map(x=>x.v));
       hold(dest,true);
       try{
         const file=await MediaEdition.collection(selected.map(work=>({work,media:Companions.subset(attachments.get(work),enabled)})),
           n=>message.textContent='Vérification · '+n+' / '+selected.length);
         download('TURATH-Collection.turath',file,'application/octet-stream');
         message.textContent='Collection prête. Dans Fonds → Importer un lot, choisis le fichier .turath et contrôle l’aperçu.';
       }catch(err){message.textContent=err.message}
       finally{hold(dest,false);for(const x of picks)x.box.disabled=!x.complete;consent.box.checked=false}
     });
     save.id='collection-download';save.className='primary';
     dest.append(node('p','Les œuvres cochées seront importées en brouillons. Retire les médias dont les droits ne permettent pas cette copie. Limite de 140 Mio, dont 24 Mio de texte.'),controls,list,message,consent.label,save);
   };
   return {preview};
 }
 return {install};
})();
