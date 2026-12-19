(()=>{
 'use strict';
 const C=FondsCore,$=id=>document.getElementById(id);
 const node=(name,text='',cls='')=>{
   const el=document.createElement(name);el.textContent=text;if(cls)el.className=cls;return el;
 };
 const items=[],errors=[],common=['folder','author','lang','genre'],extra=['source','edition','rights','credit','notes'];
 let index=new Map(),active=-1,timer,locked=false;
 const setMessage=t=>{clearTimeout(timer);$('alert').textContent=t;timer=setTimeout(()=>$('alert').textContent='',7000)};
 const action=(title,fn)=>{const b=node('button',title);b.type='button';b.onclick=fn;return b};
 function download(name,data,type='application/json'){
   const url=URL.createObjectURL(new Blob([data],{type})),a=node('a');
   a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),4000);
 }
 function fields(container,keys,values={}){
   const box=$(container);box.replaceChildren();
   for(const name of keys){
     const label=node('label',C.fields[name]),el=node('input');el.name=name;el.dir='auto';el.maxLength=C.limit(name);el.value=values[name]||'';
     label.append(el);box.append(label);
   }
 }
 function readFields(selector){
   return Object.fromEntries([...document.querySelectorAll(selector)].map(x=>[x.name,x.value.trim()]));
 }
 const defaults=()=>readFields('#base input,#more input');
 const problems=item=>['title','folder','author'].filter(k=>!item.meta[k]).map(k=>C.fields[k]).concat(C.missing({...item,translated:item.tr,phonetic:item.ph}));
 function invalidate(){
   $('result').replaceChildren();$('consent').checked=false;
 }
 function visible(){
   return items.filter(x=>(!$('attention').checked||problems(x).length)&&
     (!$('search').value||C.hits(C.catalog(x.meta)+' '+x.text,$('search').value)));
 }
 function counters(){
   const selected=items.filter(x=>x.checked);
   $('selection').textContent=selected.length+' sur '+items.length+' · '+selected.reduce((sum,v)=>sum+v.n,0).toLocaleString('fr-FR')+' passages sélectionnés';
   $('stats').replaceChildren(...[
     [items.length,'Œuvres'],[items.filter(x=>problems(x).length).length,'Fiches à compléter'],
     [items.reduce((a,x)=>a+x.tr,0),'Lignes traduites']
   ].map(([n,k])=>{const el=node('div');el.append(node('strong',n.toLocaleString('fr-FR')),node('small',k));return el}));
 }
 function render(){
   const box=$('list'),shown=visible();box.replaceChildren();
   const signatures=new Map();
   for(const x of items)signatures.set(x.digest,1+(signatures.get(x.digest)||0));
   for(const x of shown){
     const wrap=node('div','','book'),tick=node('input'),body=node('div');
     tick.type='checkbox';tick.checked=x.checked;tick.setAttribute('aria-label','Inclure '+x.meta.title);
     tick.onchange=()=>{x.checked=tick.checked;invalidate();counters()};
     body.append(node('small',[x.meta.folder,x.meta.author].filter(Boolean).join(' · ')||'Classement à préciser'));
     const name=node('strong',x.meta.title);name.dir='auto';body.append(name);
     body.append(node('small',x.n+' passages · '+x.ph+' phonétiques · '+x.tr+' traductions'));
     const issues=problems(x);
     if(issues.length)body.append(node('small','À compléter · '+issues.join(', ')));
     if(signatures.get(x.digest)>1)body.append(node('small','Transcription identique dans un autre dossier ou fichier','errors'));
     wrap.append(tick,body,action('Revoir',()=>edit(x)));box.append(wrap);
   }
   if(!shown.length){
     const empty=node('div','','empty');
     empty.append(node('h3',items.length?'Aucune fiche correspondante':'Choisis tes premiers documents'),
       node('p',items.length?'Modifie la recherche ou le filtre.':'Un dossier par auteur suffit pour proposer le classement. Les œuvres s’afficheront ici avant tout transfert.'));
     box.append(empty);
   }
   const err=$('err');err.replaceChildren();
   if(errors.length){
     const d=node('details');d.append(node('summary',errors.length+' avertissement(s) à consulter'));
     for(const msg of errors)d.append(node('p',msg));
     err.append(d);
   }
   counters();
 }
 function edit(x){
   active=items.indexOf(x);fields('editfields',Object.keys(C.fields),x.meta);
   $('body').value=x.text;$('filename').textContent=x.path;$('issue').textContent='';
   $('edit').showModal();
 }
 $('form').onsubmit=async ev=>{
   ev.preventDefault();
   const x=items[active],meta=readFields('#editfields input'),text=$('body').value;
   try{
     const d=await C.prepare(meta,text,x.mode);
     Object.assign(x,{meta:d.meta,text,digest:d.sum,n:d.count,tr:d.translated,ph:d.phonetic});
     $('edit').close();invalidate();render();
   }catch(err){$('issue').textContent=err.message}
 };
 $('cancel').onclick=()=>$('edit').close();
 function busy(on){
   locked=on;$('progress').hidden=!on;
   for(const el of document.querySelectorAll('main button,main input,main select'))el.disabled=on;
 }
 async function ingest(files){
   if(locked||!files.length)return;
   if(files.length>1000||files.reduce((n,f)=>n+f.size,0)>150*C.MiB)return setMessage('Choisis au maximum 1 000 fichiers et 150 Mio.');
   invalidate();busy(true);
   try{
     const {jobs,errors:problems}=Batch.organize(files,$('folders').checked);
     errors.push(...problems);
     const used=new Set(),base=defaults(),names=new Map(),seen=new Set(items.map(x=>x.digest));
     for(const {file} of jobs)names.set(file.name,(names.get(file.name)||0)+1);
     let bytes=items.reduce((n,x)=>n+new Blob([x.text]).size,0);
     if(items.length+jobs.length>1000)throw Error('Prépare et vide les lots actuels avant d’ajouter ces documents.');
     $('progress').value=0;$('progress').max=jobs.length||1;
     for(const [i,job] of jobs.entries()){
       try{
         const {key,file}=job;
         const relative=key.split('/').slice(1).join('/');
         const ref=[key,relative,...(names.get(file.name)===1?[file.name]:[])].find(k=>index.has(k));
         if(ref)used.add(ref);
         const attrs=Object.fromEntries(Object.entries(index.get(ref)||{}).filter(([,v])=>v));
         job.meta=C.clean({...base,...job.meta,...attrs});
         const x=await Batch.load(job,$('mode').value);
         bytes+=new Blob([x.text]).size;
         if(bytes>150*C.MiB){errors.push('Volume de texte maximal atteint. Les fichiers à partir de '+key+' restent à traiter.');break}
         x.checked=!seen.has(x.digest);seen.add(x.digest);items.push(x);
       }catch(err){errors.push(job.key+' · '+err.message)}
       $('progress').value=i+1;
       if(i%10===0)await new Promise(r=>setTimeout(r,0));
     }
     for(const name of index.keys())if(!used.has(name))errors.push(name+' · notice sans fichier unique dans cette sélection');
   }catch(err){setMessage(err.message)}finally{busy(false);render()}
 }
 for(const id of ['tree','files'])$(id).onchange=ev=>{ingest([...ev.target.files]);ev.target.value=''};
 $('zone').ondragover=ev=>{ev.preventDefault();$('zone').classList.add('over')};
 $('zone').ondragleave=()=>$('zone').classList.remove('over');
 $('zone').ondrop=ev=>{ev.preventDefault();$('zone').classList.remove('over');ingest([...ev.dataTransfer.files])};
 $('model').onclick=()=>download('TURATH-modele.csv','\uFEFF'+Batch.sample,'text/csv;charset=utf-8');
 $('table').onchange=async ev=>{
   const f=ev.target.files[0];index=new Map();$('tableinfo').textContent='';
   if(!f)return;
   busy(true);
   try{
     if(f.size>4*C.MiB)throw Error('Tableau supérieur à 4 Mio.');
     index=Batch.table(Batch.decode(new Uint8Array(await f.arrayBuffer())));
     $('tableinfo').textContent=index.size+' notices prêtes pour les prochains fichiers.';
   }catch(err){setMessage(err.message);ev.target.value=''}finally{busy(false)}
 };
 for(const [i,[folder,author]] of C.folders.entries())$('preset').add(new Option((author||folder)+(author?' · '+folder:''),i));
 $('preset').onchange=ev=>{
   const [f,a]=C.folders[ev.target.value]||['',''];
   $('base').querySelector('[name=folder]').value=f;$('base').querySelector('[name=author]').value=a;
 };
 $('apply').onclick=()=>{
   const selected=items.filter(x=>x.checked);
   if(!selected.length)return setMessage('Sélectionne les œuvres à modifier.');
   const filled=Object.entries(defaults()).filter(([,v])=>v);
   if(!filled.length)return setMessage('Remplis au moins un champ à appliquer.');
   if(!confirm('Remplacer ces champs sur '+selected.length+' fiche(s) ?\n'+filled.map(([k])=>C.fields[k]).join(', ')))return;
   for(const x of selected)Object.assign(x.meta,Object.fromEntries(filled));
   invalidate();render();
 };
 let debounce;
 $('search').oninput=()=>{clearTimeout(debounce);debounce=setTimeout(render,240)};
 $('attention').onchange=render;
 $('all').onclick=()=>{for(const x of visible())x.checked=true;invalidate();render()};
 $('none').onclick=()=>{for(const x of visible())x.checked=false;invalidate();render()};
 $('empty').onclick=()=>{
   if(!confirm('Vider les textes et notices en mémoire, y compris les changements non exportés ?'))return;
   items.length=errors.length=0;index.clear();$('table').value='';$('tableinfo').textContent='';$('search').value='';$('attention').checked=false;
   $('preset').value='';fields('base',common);fields('more',extra);invalidate();render();
 };
 $('report').onclick=()=>{
   const report=items.map(x=>({fichier:x.path,titre:x.meta.title,fonds:x.meta.folder,auteur:x.meta.author,passages:x.n,phonetiques:x.ph,traductions:x.tr,empreinte:x.digest,a_completer:problems(x),selection:x.checked}));
   download('TURATH-controle.json',JSON.stringify({fiches:report,avertissements:errors},null,2));
 };
 $('build').onclick=async()=>{
   const entries=items.filter(x=>x.checked);
   if(!entries.length)return setMessage('Aucune œuvre sélectionnée.');
   if(!$('consent').checked)return setMessage('Vérifie les droits de conservation.');
   busy(true);$('result').replaceChildren();
   try{
     $('progress').max=entries.length;$('progress').value=0;
     const seen=new Set();
     for(const x of entries){
       if(!x.meta.folder||!x.meta.title||!x.meta.author)throw Error('Titre, fonds ou attribution à préciser pour '+x.path);
       const key=JSON.stringify([x.digest,x.meta.folder,x.meta.author,x.meta.edition,x.meta.source]);
       if(seen.has(key))throw Error('Même texte et même édition · '+x.path+'. Décoche le double ou précise l’édition.');
       seen.add(key);$('progress').value++;
     }
     const packs=await Batch.bundles(entries);
     const missing=entries.filter(x=>problems(x).length).length;
     $('result').append(node('p',packs.length+' lot(s) pour l’Atelier · '+missing+' notice(s) à compléter avant relecture. Chaque transfert repart en brouillon.'));
     for(const [i,raw] of packs.entries()){
       const name='TURATH-fonds-'+String(i+1).padStart(3,'0')+'.json';
       $('result').append(action('Télécharger '+name,()=>download(name,raw)));
     }
     $('result').scrollIntoView({block:'center'});
   }catch(err){setMessage(err.message)}finally{busy(false)}
 };
 fields('base',common);fields('more',extra);render();
})();
