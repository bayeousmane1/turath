/* Active recall for private editions. Answer text exists only in the open form. */
const WorkPractice=(()=>{
 const D=FondsStore,C=FondsCore,M=Mentor,day=ReviewPlan.day;
 const dueDate=d=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d*86400000));
 const button=(key,text,id='',primary=false)=>`<button type="button" class="${primary?'primary':''}" data-p="${key}" data-i="${id}">${text}</button>`;
 const esc=x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const controls=s=>`<div class="f-actions">${s}</div>`;
 const key=b=>[b.id,b.rev];
 async function change(book,records){
   await D.put('practice',key(book),{id:book.id,rev:book.rev,records});
 }
 async function toggle(book,i){
   const records=(await D.get('practice',key(book)))?.records||{},action=records[i]?'drop':'add';
   await change(book,M.schedule(records,i,action,day()));
   return action==='add';
 }
 async function badge(el,book,i){
   const v=(await D.get('practice',key(book)))?.records?.[i];
   if(!el?.isConnected||el.dataset.v!==String(i))return;
   el.textContent=v?'Retirer du programme':'À mémoriser';
   el.setAttribute('aria-pressed',String(!!v));
 }
 async function due(el,books){
   const schedules=await D.all('practice');
   if(!el?.isConnected)return;
   el.innerHTML=schedules.map(v=>{
     const b=books.find(x=>x.id===v.id&&x.rev===v.rev&&x.status!=='withdrawn');
     const n=M.queue(v.records,day()).length;
     return b&&n?`<a class="button" href="#fonds/r-${b.id}">${esc(b.meta.title)} · ${n} à revoir</a>`:'';
   }).join('');
   el.parentElement.hidden=!el.children.length;
 }
 async function open(root,book,rows,reading){
   const find=s=>root.querySelector(s),h=html=>{root.innerHTML=html};
   let records=(await D.get('practice',key(book)))?.records||{},q=[],offset=0,learned=0,session=0,lock=false;
   const show=(label)=>{const v=find('[role=status]');if(v)v.textContent=label};
   const home=()=>{
     const now=day(),due=M.queue(records,now),all=M.queue(records,now,true);
     const renderItem=i=>`<div class="f-item"><div><strong>Passage ${i+1}</strong><p dir="auto">${esc(rows[i].text.slice(0,66))}</p>
       <small>${records[i].due<=now?'À revoir':dueDate(records[i].due)} · ${records[i].times} essai(s)</small></div>
       ${button('drop','Retirer',i)}</div>`;
     h(`<section class="f-banner"><div><p class="t-kicker">Révision privée · v${book.rev}</p><h2>${esc(book.meta.title)}</h2>
       <p>${due.length} à revoir aujourd’hui · ${all.length} au programme</p></div>${due.length?button('due','Réviser maintenant') :''}</section>
       <div class="f-panel"><h3>Préparer une séance</h3>
       <div class="f-cols"><label>Du passage<input id="wp-first" type="number" min="1" max="${rows.length}" value="1"></label>
       <label>Au passage<input id="wp-last" type="number" min="1" max="${rows.length}" value="${Math.min(10,rows.length)}"></label></div>
       ${controls(button('add','Ajouter cette plage','',true)+(reading.marks.length?button('bookmarks','Ajouter mes signets'):'')+
          (all.length?button('all','Tout réviser')+button('fragile','Revoir les difficultés'):''))}
       <p>La réponse reste sur cet écran. Après vérification, tu décides quand revoir le passage. Un rappel réussi espace les séances de 1, 3, 7, 14, 30, 60 puis 120 jours.</p>
       <p role="status"></p></div>
       <h3>Calendrier</h3>${all.slice(offset,offset+30).map(renderItem).join('')||'<p>Ajoute quelques passages pour commencer.</p>'}
       ${controls((offset?button('back','Précédent'):'')+(offset+30<all.length?button('more','Suivant'):'')+(all.length?button('clear','Effacer ce programme'):''))}`);
   };
   function begin(ids){
     if(!ids.length)return show('Aucun passage à reprendre dans ce groupe.');
     q=ids.slice(0,60);session=q.length;learned=0;question();
   }
   function question(){
     if(!q.length){
       const all=M.queue(records,day(),true);
       h(`<div class="f-panel"><h2>Séance terminée</h2><p>${learned} passage(s) revus sur ${session}.</p>
         <p>${all.length?'Prochain rappel · '+(records[all[0]].due<=day()?'aujourd’hui':dueDate(records[all[0]].due)):''}</p>
         ${button('home','Retour au calendrier')}<p role="status"></p></div>`);
       return;
     }
     const i=q[0],r=rows[i];
     h(`<div class="f-panel"><p class="t-kicker">Rappel actif · ${session-q.length+1} / ${session}</p><h2>Passage ${i+1}${r.refrain?' · Refrain':''}</h2>
       <progress max="${session}" value="${session-q.length}"></progress>
       ${r.translation?`<p dir="auto">${esc(r.translation)}</p>`:''}
       <label>Récite ou écris de mémoire<textarea id="wp-answer" rows="3" dir="auto" maxlength="4000" autocomplete="off"></textarea></label>
       ${controls(button('reveal','Vérifier','',true)+button('hint','Indice')+button('pass','Passer')+button('home','Terminer'))}
       <p role="status"></p></div>`);
     find('#wp-answer').focus({preventScroll:true});
   }
   function reveal(){
     const i=q[0],r=rows[i],answer=find('#wp-answer').value.trim();
     let result='';
     if(answer){
       try{
         const {missing,extra}=M.compare(r.text,answer,C.norm);
         result=`<p>${missing.length||extra.length?'Écarts à examiner':'Même suite de mots après normalisation'}</p>
          ${missing.length?`<p>Dans le texte · <bdi>${esc(missing.join(' · '))}</bdi></p>`:''}
          ${extra.length?`<p>Dans la réponse · <bdi>${esc(extra.join(' · '))}</bdi></p>`:''}
          <small>Cette comparaison ignore les accents et signes vocaliques. Elle ne juge pas la récitation.</small>`;
       }catch(err){result=`<p>${esc(err.message)}</p>`}
     }
     h(`<div class="f-panel f-read"><h3>Passage ${i+1}</h3>
       <div class="t-reveal"><p dir="auto" ${/\p{Script=Arabic}/u.test(r.text)?'lang="ar"':''}>${esc(r.text)}</p></div>
       ${r.phonetic?`<p dir="auto">${esc(r.phonetic)}</p>`:''}${result}
       <p>Quand veux-tu reprendre ce passage ?</p>
       ${controls(button('again','Aujourd’hui')+button('slow','Demain')+button('known','Acquis · +'+M.intervals[records[i].level]+' j','',true))}
       <p role="status"></p></div>`);
   }
   async function run(cmd,i){
     const now=day();let next=records;
     switch(cmd){
       case 'home':offset=0;return home();
       case 'due':return begin(M.queue(records,now));
       case 'all':return begin(M.queue(records,now,true));
       case 'fragile':return begin(M.queue(records,now,true).filter(i=>records[i].misses>0).sort((a,b)=>records[b].misses-records[a].misses));
       case 'back':offset=Math.max(0,offset-30);return home();
       case 'more':offset+=30;return home();
       case 'hint':return show(rows[q[0]].text.trim().split(/\s+/).slice(0,2).join(' ')+'…');
       case 'reveal':return reveal();
       case 'pass':q.shift();return question();
       case 'again':case 'slow':case 'known':{
         next=M.schedule(records,q[0],cmd,now);await change(book,next);records=next;
         q.shift();learned++;return question();
       }
       case 'add':case 'bookmarks':{
         let ids=reading.marks;
         if(cmd==='add'){
           const a=Number(find('#wp-first').value),z=Number(find('#wp-last').value);
           if(!Number.isInteger(a)||!Number.isInteger(z)||a<1||z>rows.length||z<a||z-a>=500)throw Error('Choisis de 1 à 500 passages consécutifs de cette œuvre.');
           ids=Array.from({length:z-a+1},(_,k)=>a-1+k);
         }
         next={...records};
         for(const id of ids)if(!next[id])next[id]={due:now,level:0,times:0,misses:0};
         break;
       }
       case 'clear':if(!confirm('Effacer les rappels de cette version sur cet appareil ?'))return;next={};break;
       case 'drop':next=M.schedule(records,i,'drop',now);break;
       default:return;
     }
     await change(book,next);records=next;offset=0;home();
   }
   root.addEventListener('click',async ev=>{
     const node=ev.target.closest('[data-p]');if(!node||lock)return;
     lock=true;
     try{await run(node.dataset.p,+node.dataset.i)}catch(err){show(err.message)}finally{lock=false}
   });
   home();
 }
 return {open,due,toggle,badge};
})();
