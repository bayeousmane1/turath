(()=>{
 'use strict';
 const C=FondsCore,$=id=>document.getElementById(id);
 const node=(name,text='',cls='')=>{
   const el=document.createElement(name);el.textContent=text;if(cls)el.className=cls;return el;
 };
 const attachments=new WeakMap();
 let room=null;
 const items=[],errors=[],common=['folder','author','lang','genre'],extra=['source','edition','rights','credit','notes'];
 let index=new Map(),active=-1,timer,locked=false,first=0,stopping=false;
 const pageSize=50;
 function pages(dest,n,from,go){
   dest.replaceChildren();
   if(n<=pageSize)return;
   dest.append(node('small',(from+1)+' à '+Math.min(from+pageSize,n)+' sur '+n));
   const control=(name,at)=>{const a=action(name,()=>go(at));a.disabled=at===from;dest.append(a)};
   const last=Math.floor((n-1)/pageSize)*pageSize;
   control('Début',0);control('Précédent',Math.max(0,from-pageSize));
   control('Suivant',Math.min(last,from+pageSize));control('Fin',last);
 }
 function paged(dest,values,make){
   let offset=0;
   const nav=node('div','','row'),list=node('div');
   function fill(){
     pages(nav,values.length,offset,n=>{offset=n;fill();nav.scrollIntoView({block:'center'})});
     list.replaceChildren(...values.slice(offset,offset+pageSize).map(make));
   }
   fill();dest.append(nav,list);
 }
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
   return items.filter(x=>steward.matches(x)&&(!$('attention').checked||problems(x).length)&&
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
   steward.rebuild();
   const box=$('list'),shown=visible();box.replaceChildren();
   $('view-total').textContent=shown.length+' sur '+items.length+' dans cette vue';
   const signatures=new Map();
   const delta=inventory?Workbench.compareInventory(inventory,items).changes:null;
   for(const x of items)signatures.set(x.digest,1+(signatures.get(x.digest)||0));
   if(first>=shown.length)first=0;
   pages($('catalog-pages'),shown.length,first,n=>{first=n;render();box.scrollTop=0});
   for(const x of shown.slice(first,first+pageSize)){
     const wrap=node('div','','book'),tick=node('input'),body=node('div');
     tick.type='checkbox';tick.checked=x.checked;tick.setAttribute('aria-label','Inclure '+x.meta.title);
     tick.onchange=()=>{x.checked=tick.checked;invalidate();counters()};
     body.append(node('small',[x.meta.folder,x.meta.author].filter(Boolean).join(' · ')||'Classement à préciser'));
     const name=node('strong',x.meta.title);name.dir='auto';body.append(name);
     body.append(node('small',x.n+' passages · '+x.ph+' phonétiques · '+x.tr+' traductions'));
     const issues=problems(x);
     if(delta)body.append(node('small',delta[items.indexOf(x)]));
     if(issues.length)body.append(node('small','À compléter · '+issues.join(', ')));
     if(signatures.get(x.digest)>1)body.append(node('small','Transcription identique dans un autre dossier ou fichier','errors'));
     const attached=attachments.get(x);
     if(attached)body.append(node('small',attached.sum===x.digest?attached.tracks.length+' audio · '+attached.folios.length+' pages':'Médias de la version précédente'));
     const report=steward.read(x);
     if(report?.incomplete)body.append(node('small','Supports sans mentions complètes · '+report.incomplete,'errors'));
     if(report?.estimated)body.append(node('small','Repères estimés à écouter · '+report.estimated));
     if(report?.loose)body.append(node('small','Feuillets sans zone · '+report.loose));
     const tools=node('div','','booktools');
     tools.append(action('Revoir',()=>edit(x)),action('Médias',()=>openRoom(x)));
     wrap.append(tick,body,tools);box.append(wrap);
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
     paged(d,errors,msg=>node('p',msg));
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
     if(attachments.has(x)&&x.digest!==d.sum)throw Error('Une édition multimédia est liée à ce texte. Utilise une autre fiche pour modifier les passages.');
     Object.assign(x,{meta:d.meta,text,digest:d.sum,n:d.count,tr:d.translated,ph:d.phonetic});
     $('edit').close();resetUndo();invalidate();render();
   }catch(err){$('issue').textContent=err.message}
 };
 $('cancel').onclick=()=>$('edit').close();
 function busy(on){
   locked=on;$('progress').hidden=!on;
   for(const el of document.querySelectorAll('main button,main input,main select'))el.disabled=on;
 }
 async function ingest(files){
   if(locked||!files.length)return;
   if(files.length>10000||files.reduce((n,f)=>n+f.size,0)>150*C.MiB)return setMessage('Choisis au maximum 10 000 fichiers et 150 Mio.');
   invalidate();busy(true);stopping=false;
   const stop=$('stop-import');
   stop.hidden=false;stop.disabled=false;stop.onclick=()=>{stopping=true;stop.disabled=true};
   const resume=$('resume-import').checked;
   const before=new Map(items.map(x=>[x.path,x]));
   let skipped=0;
   const pendingReview=new Set();
   try{
     const {jobs,errors:problems}=Batch.organize(files.filter(f=>!Companions.kind(f)),$('folders').checked);
     errors.push(...problems);
     const used=new Set(),base=defaults(),names=new Map(),seen=new Set(items.map(x=>x.digest));
     for(const {file} of jobs)names.set(file.name,(names.get(file.name)||0)+1);
     let bytes=items.reduce((n,x)=>n+new Blob([x.text]).size,0);
     if(items.length+jobs.filter(x=>!resume||!before.has(x.key)).length>10000)throw Error('Limite de 10 000 œuvres par séance.');
     $('progress').value=0;$('progress').max=jobs.length||1;
     for(const [i,job] of jobs.entries()){
       if(stopping)break;
       $('progress').value=i+1;
       if(i%20===0)await new Promise(r=>setTimeout(r,0));
       try{
         const {key,file}=job;
         const relative=key.split('/').slice(1).join('/');
         const ref=[key,relative,...(names.get(file.name)===1?[file.name]:[])].find(k=>index.has(k));
         if(ref)used.add(ref);
         const attrs=Object.fromEntries(Object.entries(index.get(ref)||{}).filter(([,v])=>v));
         job.meta=C.clean({...base,...job.meta,...attrs});
         const x=await Batch.load(job,$('mode').value);
         if(resume&&before.has(key)){
           if(before.get(key).digest===x.digest)skipped++;
           else{
             pendingReview.add(key);
             errors.push(key+' · texte différent, fiche conservée. Compare les versions dans une nouvelle séance.');
           }
           continue;
         }
         bytes+=new Blob([x.text]).size;
         if(bytes>150*C.MiB){errors.push('Volume de texte maximal atteint. Les fichiers à partir de '+key+' restent à traiter.');break}
         x.checked=!seen.has(x.digest);seen.add(x.digest);items.push(x);
       }catch(err){errors.push(job.key+' · '+err.message)}

     }
     if(stopping){setMessage('Import arrêté. Enregistre la séance, puis reprends le dossier avec la reprise cochée.');return}
     if(skipped)setMessage(skipped+' fichiers identiques déjà présents. Leurs notices et corrections sont conservées.');
     const matched=Companions.match(files,items.filter(x=>!pendingReview.has(x.path)),index);
     errors.push(...matched.warnings);
     if(matched.matches.length)assembly.preview(matched.matches);
     for(const name of index.keys())if(!used.has(name)&&!matched.used.has(name))errors.push(name+' · notice sans fichier unique dans cette sélection');
   }catch(err){setMessage(err.message)}finally{stop.hidden=true;busy(false);first=0;render()}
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
let undo=null,inventory=null;
 function resetUndo(){undo=null;$('undo').hidden=true}
 function view(title){
   $('detailtitle').textContent=title;
   const body=$('detail');body.replaceChildren();
   if(!$('review').open)$('review').showModal();
   $('review').scrollTop=0;return body;
 }
 function releaseRoom(){
   if(room){room.close();room=null;$('detail').replaceChildren();render()}
 }
 function askClose(){if($('review').dataset.working==='yes')return false;return !room?.dirty()||confirm('Quitter la salle sans conserver les changements ?')}
 $('close').onclick=()=>{if(askClose())$('review').close()};
 $('review').addEventListener('cancel',e=>{if(!askClose())e.preventDefault()});
 $('review').addEventListener('close',()=>{if(!$('review').open){releaseRoom();$('detail').replaceChildren()}});
 const steward=Steward.connect({items,attachments,problems,$,node,action,view,paged,refresh:()=>{first=0;render()}});
 Conductor.install({$,items,node,action,view,setMessage,download,C});
 const assembly=Assembly.install({$,items,errors,node,action,attachments,view,invalidate,render,download,setMessage});
 function openRoom(x){
   const keep=attachments.get(x);
   if(keep&&keep.sum!==x.digest)return setMessage('Le texte a changé. Rétablis le texte lié ou ouvre une nouvelle fiche avant de recaler.');
   const dest=view('Lectures et feuillets');
   room=ListeningRoom.create(dest,{work:{...x,sum:x.digest},media:structuredClone(keep||MediaEdition.empty(x.digest)),
    persist:async media=>{attachments.set(x,media)},saveFile:download,desktop:true});
 }
 $('reopen').onchange=async ev=>{
   const f=ev.target.files[0];ev.target.value='';
   if(!f||locked)return;
   busy(true);
   try{
     const records=await MediaEdition.receive(f);
     if(items.length+records.length>10000)throw Error('La séance dépasserait 10 000 œuvres.');
     const bytes=[...items,...records.map(r=>r.item)].reduce((a,x)=>a+new Blob([x.text]).size,0);
     if(bytes>150*C.MiB)throw Error('La séance dépasserait 150 Mio de transcriptions.');
     const paths=new Set(items.map(x=>x.path)),last=[];
     for(const {item,media} of records){
       let path=f.name,i=1;
       while(paths.has(path))path=f.name+'-'+(++i);
       paths.add(path);
       const x={meta:item.meta,text:item.text,mode:item.mode,path,digest:item.sum,n:item.count,ph:item.phonetic,tr:item.translated,checked:true};
       if(media)attachments.set(x,media);
       items.push(x);last.push(x);
     }
     invalidate();render();
     if(last.length===1&&attachments.has(last[0]))openRoom(last[0]);
     else setMessage(last.length+' œuvres ajoutées. Ouvre Médias pour les écouter.');
   }catch(err){setMessage(err.message)}finally{busy(false)}
 };
 $('apply').onclick=()=>{
   const selected=items.filter(x=>x.checked);
   if(!selected.length)return setMessage('Sélectionne les œuvres à modifier.');
   const filled=Object.entries(defaults()).filter(([,v])=>v);
   if(!filled.length)return setMessage('Remplis au moins un champ à appliquer.');
   const change=Workbench.prepareEdit(selected,Object.fromEntries(filled));
   if(!change.preview.length)return setMessage('Aucun changement.');
   const dest=view('Modifications sur '+change.preview.length+' fiche(s)');
   const yes=action('Confirmer les changements',()=>{
     change.apply();undo=change.undo;$('undo').hidden=false;
     $('review').close();invalidate();render();
   });
   yes.className='primary';dest.append(yes);
   paged(dest,change.preview,v=>{
     const d=node('details');d.append(node('summary',v.path));
     for(const [k,a,b] of v.changes){const p=node('p',k+' · ');p.append(node('del',a),' → ',node('ins',b));d.append(p)}
     return d;
   });
 };
 $('undo').onclick=()=>{if(undo){undo();resetUndo();invalidate();render();setMessage('Modification groupée annulée.')}};
 $('savework').onclick=async()=>{
   if(!items.length)return setMessage('Charge des documents à conserver.');
   if(!confirm('Télécharger les notices, chemins et textes de cette séance en clair ? Conserve le fichier dans un emplacement privé.'))return;
   busy(true);
   try{download('TURATH-travail.json',await Workbench.session(items))}catch(err){setMessage(err.message)}finally{busy(false)}
 };
 $('openwork').onchange=async ev=>{
   const f=ev.target.files[0];ev.target.value='';
   if(!f||locked)return;
   if(f.size>171*C.MiB)return setMessage('Séance trop volumineuse.');
   if(items.length&&!confirm('Remplacer la séance actuelle par le fichier de travail ?'))return;
   busy(true);
   try{
     const restored=await Workbench.restore(await f.text());
     steward.reset();first=0;items.splice(0,items.length,...restored);errors.length=0;index.clear();inventory=null;
     $('table').value='';$('tableinfo').textContent='';$('search').value='';$('attention').checked=false;
     $('preset').value='';fields('base',common);fields('more',extra);resetUndo();invalidate();render();
     setMessage('Séance rouverte. Vérifie la sélection avant le transfert.');
   }catch(err){setMessage(err.message)}finally{busy(false)}
 };
 $('baseline').onchange=async ev=>{
   const f=ev.target.files[0];ev.target.value='';
   if(!f||locked)return;
   if(!items.length)return setMessage('Charge d’abord les documents actuels.');
   if(f.size>32*C.MiB)return setMessage('Bilan trop volumineux.');
   busy(true);
   try{
     const prior=JSON.parse(await f.text()).fiches;
     const {changes,absent}=Workbench.compareInventory(prior,items);
     inventory=prior;
     const dest=view('Comparaison avec le bilan précédent');
     dest.append(node('p','Seuls les chemins de fichier identiques sont rapprochés. Un fichier manquant peut être absent de cette sélection ou avoir changé de nom.'));
     const changed=changes.filter(s=>s!=='Identique').length;
     dest.append(node('p',changed+' à examiner · '+(changes.length-changed)+' identiques · '+absent.length+' absents'));
     dest.append(action('Sélectionner les nouveautés et modifications',()=>{
       items.forEach((v,i)=>v.checked=changes[i]!=='Identique');invalidate();render();$('review').close();
     }));
     const lines=changes.flatMap((s,i)=>s==='Identique'?[]:[s+' · '+items[i].path]).concat(absent.map(p=>'Absent de la sélection · '+p));
     paged(dest,lines,msg=>node('p',msg));
     render();
   }catch(err){setMessage(err.message)}finally{busy(false)}
 };
 const fullLine=v=>[v.refrain?'R:':'',v.text,v.phonetic,v.translation].filter(Boolean).join(' · ');
 $('compare').onclick=()=>{
   const selected=items.filter(x=>x.checked);
   if(selected.length!==2)return setMessage('Choisis exactement deux transcriptions à comparer.');
   const [one,two]=selected.map(x=>C.passages(x.text,x.mode));
   const alignment=Workbench.collate(one,two),dest=view('Comparer deux éditions');
   const onlyChanges=node('input');onlyChanges.type='checkbox';onlyChanges.checked=true;
   const label=node('label','','check');label.append(onlyChanges,'Écarts uniquement');
   const table=node('div','','stack'),nav=node('div','','row');
   let offset=0;
   function draw(){
     table.replaceChildren();nav.replaceChildren();
     const set=alignment.filter(r=>!onlyChanges.checked||r.status!=='Identique');
     for(const r of set.slice(offset,offset+50)){
       const card=node('article','','variant'),cols=node('div','','grid');
       card.append(node('small',r.status+(r.anchor?' · point commun':' · rapprochement à contrôler')));
       for(const [i,arr] of [[r.left,one],[r.right,two]]){
         const p=node('p',i===null?'—':(i+1)+' · '+fullLine(arr[i]));p.dir='auto';cols.append(p);
       }
       card.append(cols);table.append(card);
     }
     nav.append(node('small',set.length+' ligne(s) · '+(set.length?offset+1:0)+' à '+Math.min(set.length,offset+50)));
     if(offset)nav.append(action('Précédentes',()=>{offset-=50;draw()}));
     if(offset+50<set.length)nav.append(action('Suivantes',()=>{offset+=50;draw()}));
     $('review').scrollTop=0;
   }
   onlyChanges.onchange=()=>{offset=0;draw()};
   dest.append(node('p','À gauche puis à droite · '+selected.map(x=>x.meta.title+' ('+x.path+')').join(' / ')),
    node('small','Les lignes communes uniques servent de repères. Entre ces repères, la comparaison suit la position. Chaque rapprochement nécessite une relecture.'),label,nav,table);
   draw();
 };
 $('booklet').onclick=()=>{
   const selected=items.filter(x=>x.checked);
   if(!selected.length)return setMessage('Choisis les œuvres du livret.');
   if(selected.reduce((n,x)=>n+x.n,0)>2500)return setMessage('Limite de 2 500 passages par livret.');
   const dest=view('Livret de travail');
   const choice=node('select');choice.setAttribute('aria-label','Langues du livret');
   for(const [k,v] of [['all','Original, phonétique et traduction'],['both','Original et traduction'],['text','Original seul'],['refs','Bibliographie uniquement']])choice.add(new Option(v,k));
   const paper=node('div','','paper');
   function fill(){
     paper.replaceChildren(node('h1','TURÂTH'),node('p','Document de travail privé · attributions et droits à vérifier'));
     if(choice.value!=='refs')for(const v of selected){
       const m=v.meta,section=node('article','','printbook');section.append(node('h2',m.title),node('p',[m.author,m.folder,m.source,m.edition,m.credit].filter(Boolean).join(' · ')));
       for(const [i,line] of C.passages(v.text,v.mode).entries()){
         const part=node('div','','printline');
         part.append(node('small',(i+1)+(line.refrain?' · Refrain':'')));
         const text=node('p',line.text);text.dir='auto';text.className='source';part.append(text);
         if(choice.value==='all'&&line.phonetic)part.append(node('em',line.phonetic));
         if(choice.value!=='text'&&line.translation){const tr=node('p',line.translation);tr.dir='auto';part.append(tr)}
         section.append(part);
       }
       paper.append(section);
     }
     paper.append(node('h2','Références'));
     for(const ref of Workbench.bibliography(selected))paper.append(node('p',ref));
   }
   choice.onchange=fill;fill();
   dest.append(choice,node('small','Vérifie les droits et choisis un emplacement privé avant d’imprimer ou de sauvegarder en PDF.'),
     action('Imprimer le livret',()=>{
       const copy=paper.cloneNode(true);copy.id='printcopy';document.body.append(copy);
       try{window.print()}finally{copy.remove()}
     }),paper);
 };

 let debounce;
 $('search').oninput=()=>{first=0;clearTimeout(debounce);debounce=setTimeout(render,240)};
 $('attention').onchange=()=>{first=0;render()};
 $('only').onclick=()=>{const set=new Set(visible());for(const x of items)x.checked=set.has(x);invalidate();render()};
 $('all').onclick=()=>{for(const x of visible())x.checked=true;invalidate();render()};
 $('none').onclick=()=>{for(const x of visible())x.checked=false;invalidate();render()};
 $('empty').onclick=()=>{
   if(!confirm('Vider les textes, notices et médias en mémoire, y compris les changements non exportés ?'))return;
   steward.reset();first=0;items.length=errors.length=0;index.clear();inventory=null;resetUndo();$('table').value='';$('tableinfo').textContent='';$('search').value='';$('attention').checked=false;
   $('preset').value='';fields('base',common);fields('more',extra);invalidate();render();
 };
 $('report').onclick=()=>{
   const report=Workbench.indexSummary(items).map((x,i)=>({...x,a_completer:problems(items[i]),selection:items[i].checked,supports:steward.read(items[i]).assets}));
   if(!report.length)return setMessage('Charge des documents pour établir un bilan.');
   if(!confirm('Le bilan contient les chemins, les notices, les empreintes et les mentions des médias. Le conserver en clair dans un fichier privé ?'))return;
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
