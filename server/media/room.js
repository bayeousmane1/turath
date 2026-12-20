/* Shared Android and desktop listening room. Raw media never leaves the device automatically. */
const ListeningRoom=(()=>{
 'use strict';
 const S=Score,C=FondsCore,M=MediaEdition;
 const escape=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const opt=(v,title,sel)=>`<option value="${v}" ${v===sel?'selected':''}>${escape(title)}</option>`;
 const b=(cmd,title,cls='')=>`<button type="button" class="${cls}" data-m="${cmd}">${title}</button>`;
 const row=content=>`<div class="mr-row">${content}</div>`;
 const input=(key,title,length=350)=>`<label>${title}<input data-meta="${key}" dir="auto" maxlength="${length}"></label>`;
 const label={manual:'Repère manuel',estimate:'Durée estimée',silence:'Silence détecté',file:'Repère importé'};
 const trimTitle=(s,max=56)=>s.length>max?s.slice(0,max)+'…':s;
 async function analyse(file){
   if(file.size>36*C.MiB)return null;
   try{
     const ctx=new OfflineAudioContext(1,1,16000);
     const data=await ctx.decodeAudioData(await file.arrayBuffer());
     return S.analyse(data.getChannelData(0),data.sampleRate);
   }catch{return null}
 }
 async function duration(blob){
   const el=document.createElement('audio'),url=URL.createObjectURL(blob);
   try{
     return await new Promise((ok,no)=>{
       const fail=()=>{clearTimeout(timer);no(Error('Cette lecture ne peut pas être décodée ici. Essaie WAV ou MP3.'))};
       const timer=setTimeout(fail,15000);
       el.onloadedmetadata=()=>{clearTimeout(timer);if(Number.isFinite(el.duration)&&el.duration>0)ok(Math.round(el.duration*1000));else fail()};
       el.onerror=fail;el.preload='metadata';el.src=url;
     });
   }finally{el.onerror=null;el.removeAttribute('src');el.load();URL.revokeObjectURL(url)}
 }
 async function imageOf(blob){
   const el=new Image(),url=URL.createObjectURL(blob);
   try{
     el.src=url;await el.decode();
     S.need(el.naturalWidth*el.naturalHeight<=32000000,'Page trop grande. Limite de 32 mégapixels.');
     return el;
   }finally{URL.revokeObjectURL(url)}
 }
 async function prepare(file,kind,rows){
   const v=await M.mediaFile(file,kind);
   let pauses=[];
   if(kind==='audio'){
     v.duration=await duration(v.blob);
     const analysis=v.duration<=1200000?await analyse(v.blob):null;
     v.peaks=analysis?.peaks||[];
     pauses=analysis?.pauses||[];
     v.cues=S.propose(rows,v.duration,pauses);
   }else{await imageOf(v.blob);v.regions=[]}
   return {v,pauses};
 }
 function create(root,{work,media,persist,saveFile,desktop=false,initial=0,onPosition=()=>{}}){
   const rows=C.passages(work.text,work.mode),n=rows.length;
   S.need(work.sum===media.sum,'Cette édition a changé.');
   const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],button=k=>$('[data-m="'+k+'"]');
   let at=S.bound(initial,0,n-1),which=0,page=0,mode=media.tracks.length?'listen':media.folios.length?'page':'assets';
   let dead=false,dirty=false,blocked=false,currentUrl=null,turn=0,snapshot=0,repeat=0,start=at,end=at;
   let waiting=null,runId=0,tick=0,looping=false,mask=false,shown=false,img=null,zoom=false,drag=null,regionMode=false;
   const history=new Map(),silent=new Map(),track=()=>media.tracks[which],folio=()=>media.folios[page];
   let picked=media.tracks[0]||media.folios[0],style='all';
   const listener=new AbortController(),listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:listener.signal});
   root.innerHTML=`<div class="mr">
    <div class="mr-intro"><div><span class="mr-k">Édition privée · travail local</span>
      <h2 dir="auto">${escape(work.meta.title)}</h2><p dir="auto">${escape([work.meta.folder,work.meta.author].filter(Boolean).join(' · '))}</p></div>
      ${b('save',desktop?'Conserver dans la séance':'Enregistrer','mr-solid')}</div>
    <div class="mr-tabs" role="group" aria-label="Outils de l’édition">
      ${b('listen','Écouter')+b('sync','Caler')+b('page','Feuillets')+b('assets','Médias')}</div>
    <div class="mr-info"><span id="mr-state"></span><span id="mr-notice" role="status"></span></div>
    <section class="mr-board">
      <div class="mr-deck">
        <div class="mr-row"><label class="mr-fill">Lecture<select id="mr-voice"></select></label>
          <label>Vitesse<select id="mr-rate">${[.5,.65,.75,.9,1,1.1,1.25,1.5,1.75,2].map(x=>opt(x,x.toLocaleString('fr-FR')+' ×',1)).join('')}</select></label></div>
        <audio preload="metadata"></audio>
        <canvas id="mr-wave" width="900" height="106" aria-hidden="true"></canvas>
        <input id="mr-seek" type="range" min="0" max="1" value="0" step="10" aria-label="Position de lecture">
        <div class="mr-row mr-between"><output id="mr-clock">00:00</output><span id="mr-where"></span><output id="mr-duration"></output></div>
        <div class="mr-transport">${b('back','− 5 s')+b('play','Écouter','mr-main')+b('forward','+ 5 s')}</div>
      </div>
      <div class="mr-noaudio"><p>Ajoute un enregistrement pour écouter et caler cette œuvre.</p>${b('addAudio','Ajouter une lecture')}</div>
      <div class="mr-columns">
        <section id="mr-folio">
          <div class="mr-row"><label class="mr-fill">Feuillet<select id="mr-sheet"></select></label>${b('addPage','Ajouter')}</div>
          <div id="mr-view"><canvas id="mr-image" aria-label="Feuillet et zones liées aux passages"></canvas></div>
          <p id="mr-caption"></p>
          ${row(b('box','Tracer une zone')+b('zoom','Agrandir la zone')+b('unbox','Délier'))}
          <small id="mr-how">Trace un rectangle autour du passage. Touche une zone liée pour retrouver son texte.</small>
          <div class="mr-row" id="mr-zones"></div>
        </section>
        <section class="mr-text">
          <div class="mr-row mr-between"><strong id="mr-num"></strong><small id="mr-kind"></small></div>
          <article id="mr-words" aria-live="off"></article>
          <div class="mr-row mr-between">${b('prev','Précédent')+b('show','Révéler')+b('next','Suivant')}</div>
          <label>Affichage<select id="mr-layer">${[['all','Original · phonétique · traduction'],['text','Original seul'],['parallel','Original et traduction'],['memory','Rappel actif']].map(([k,t])=>opt(k,t)).join('')}</select></label>
        </section>
      </div>
      <div id="mr-sync">
        <h3>Minutage du passage</h3>
        <p>Les silences et la longueur du texte donnent une estimation. Vérifie chaque début à l’oreille. Un repère manuel est conservé pendant le recalcul.</p>
        <div class="mr-pair"><label>Début<input id="mr-from" inputmode="text"></label><label>Fin<input id="mr-to" inputmode="text"></label></div>
        ${row(b('trim','Appliquer les temps','mr-solid')+b('pin','Marquer le début ici')+b('pin-next','Début du suivant ici'))}
        ${row(b('earlier','− 0,1 s')+b('later','+ 0,1 s')+b('preview','Écouter ce passage')+b('undo','Annuler le calage'))}
        <details><summary>Recalcul et sous-titres</summary>
          ${row(b('compute','Recalculer entre les repères')+b('reset','Repartir de zéro'))}
          <label>Charger un minutage JSON ou des sous-titres SRT, WebVTT, LRC<input id="mr-captions" type="file"></label>
          <small>Un repère par passage. Le texte des sous-titres ne remplace jamais l’original.</small>
          ${row(b('timing','Exporter le minutage')+(desktop?b('vtt','WebVTT bilingue')+b('srt','SRT original'):''))}
        </details>
      </div>
      <details id="mr-practice"><summary>Répéter un passage ou une séquence</summary>
        <div class="mr-pair"><label>Du passage<input id="mr-a" type="number" min="1" max="${n}" value="${at+1}"></label>
        <label>Au passage<input id="mr-b" type="number" min="1" max="${n}" value="${at+1}"></label>
        <label>Répétitions<select id="mr-reps">${[1,2,3,5,7,10,20].map(i=>opt(i,i,3)).join('')}</select></label>
        <label>Pause pour réciter<select id="mr-rest">${[0,1,2,4,8,-1].map(i=>opt(i,i<0?'Durée de l’extrait':i+' s')).join('')}</select></label></div>
        ${row(b('this','Ce passage')+b('loop','Lancer la série','mr-solid')+b('cancel','Terminer'))}<p role="status" id="mr-rehearsal"></p>
      </details>
      <section class="mr-nav"><div class="mr-row"><label class="mr-fill">Rechercher dans l’œuvre<input id="mr-find" type="search" dir="auto" maxlength="140" placeholder="Texte, traduction ou phonétique"></label>
        <label>N°<input id="mr-jump" type="number" min="1" max="${n}"></label>${b('go','Aller')}</div>
        <div id="mr-list"></div></section>
    </section>
    <section id="mr-assets">
      <div class="mr-add"><div><span class="mr-k">Associer une lecture</span><h3>Enregistrements</h3>
        <p>MP3, WAV, M4A, Ogg ou FLAC selon l’appareil · 64 Mio par fichier. Les repères proposés restent à vérifier.</p>
        <label class="mr-file">Choisir les lectures<input id="mr-records" type="file" multiple></label></div>
      <div><span class="mr-k">Documenter la source</span><h3>Feuillets</h3>
        <p>Choisis des pages PNG, JPEG ou WebP à lier à des passages. 12 Mio et 32 mégapixels par page.</p>
        <label class="mr-file">Choisir les pages<input id="mr-pages" type="file" multiple></label></div></div>
      <p>Conserve uniquement les médias autorisés. Le crédit et les droits des enregistrements et des pages sont distincts de ceux du texte.</p>
      <div id="mr-items"></div>
      <section id="mr-fields"><h3 id="mr-selected"></h3>
        <div class="mr-pair">${input('name','Titre du média')+input('credit','Interprète ou crédit')+input('origin','Source, cote ou lieu',1000)+input('date','Date ou période',60)}</div>
        ${input('rights','Titulaire et droits de ce média',2000)}
        <small id="mr-hash"></small>
        ${row(b('use','Ouvrir')+b('spread','Reporter les crédits sur les pages')+b('remove','Retirer ce média'))}
      </section>
      ${desktop?'<div class="mr-transfer"><h3>Transfert vers Android</h3><p>Le fichier .turath réunit cette transcription, sa notice, les enregistrements et les pages avec leurs repères. Il sera enregistré en clair.</p><label class="mr-check"><input id="mr-consent" type="checkbox">Je peux transférer ces textes et médias.</label>'+b('bundle','Télécharger l’édition','mr-solid')+'</div>':''}
    </section>
   </div>`;
   const audio=$('audio'),seek=$('#mr-seek'),wave=$('#mr-wave'),image=$('#mr-image');
   const message=t=>{if(!dead)$('#mr-notice').textContent=t};
   const fail=err=>{if(!dead){message(err.message||'Opération impossible.');$('#mr-notice').scrollIntoView({block:'nearest'})}};
   function status(){
     $('#mr-state').textContent=(dirty?'Modifications en attente · ':'')+media.tracks.length+' audio · '+media.folios.length+' pages · '+(M.total(media)/C.MiB).toFixed(1)+' Mio';
   }
   function changed(){
     dirty=true;status();if(desktop)$('#mr-consent').checked=false;
   }
   function release(){
     audio.pause();audio.removeAttribute('src');audio.load();
     if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=null;
   }
   function stopLoop(){
     clearTimeout(waiting);waiting=null;looping=false;runId++;
     $('#mr-rehearsal').textContent='';button('cancel').hidden=true;
   }
   function pause(){
     audio.pause();stopLoop();cancelAnimationFrame(tick);
   }
   function close(){
     if(dead)return;dead=true;turn++;snapshot++;listener.abort();pause();release();img=null;
   }
   async function loadFiles(files,kind){
     pause();
     const additions=[],audioMode=kind==='audio',field=audioMode?'tracks':'folios';
     S.need(files.length&&files.length+media[field].length<=(audioMode?8:60),'Trop de fichiers dans ce lot.');
     S.need(M.total(media)+files.reduce((t,v)=>t+v.size,0)<=128*C.MiB,'Maximum 128 Mio de médias par édition.');
     const seen=new Set(media[field].map(x=>x.digest));
     for(const [i,file] of files.entries()){
       message('Analyse locale · '+(i+1)+' / '+files.length);
       const {v,pauses}=await prepare(file,kind,rows);
       S.need(!seen.has(v.digest),'Fichier déjà présent · '+v.name);seen.add(v.digest);
       if(audioMode)silent.set(v.digest,pauses);
       if(dead)return;
       additions.push(v);
     }
     media[field].push(...additions);picked=additions[0];
     if(audioMode)activate(media.tracks.indexOf(picked),false);
     else{page=media.folios.indexOf(picked);refreshPage()}
     changed();assets();message('Lot prêt. Renseigne les crédits et vérifie les repères.');
     $('#mr-fields').scrollIntoView({block:'nearest'});
   }
   function assets(){
     $('#mr-items').innerHTML=[...media.tracks,...media.folios].map((x,i)=>
       `<button type="button" data-item="${i}" aria-pressed="${picked===x}"><span>${x.cues?'Lecture · '+S.clock(x.duration):'Page · '+x.regions.length+' zones'}</span><strong>${escape(x.name)}</strong><small>${escape(x.credit||'Crédit à préciser')}</small></button>`).join('');
     $('#mr-fields').hidden=!picked;
     if(!picked)return;
     $('#mr-selected').textContent=picked.cues?'Crédits de la lecture':'Crédits du feuillet';
     for(const el of all('[data-meta]'))el.value=picked[el.dataset.meta];
     $('#mr-hash').textContent='SHA-256 · '+picked.digest;
     button('spread').hidden=!!picked.cues||media.folios.length<2;
   }
   function display(){
     for(const key of ['listen','sync','page','assets'])button(key).setAttribute('aria-pressed',String(mode===key));
     $('.mr-board').hidden=mode==='assets';$('#mr-assets').hidden=mode!=='assets';
     $('.mr-deck').hidden=!track();$('.mr-noaudio').hidden=!!track()||mode==='page';
     $('#mr-folio').hidden=mode!=='page';$('.mr-columns').classList.toggle('mr-split',mode==='page');
     $('#mr-sync').hidden=mode!=='sync'||!track();
     $('#mr-practice').hidden=!track();
     $('#mr-voice').innerHTML=media.tracks.map((v,i)=>opt(i,(i+1)+' · '+(v.credit||v.name),which)).join('');
     if(mode==='assets'){pause();assets()}
     if(mode==='page')refreshPage();
     words();plot();status();
   }
   function setMode(m){
     mode=m;message('');drag=null;regionMode=false;zoom=false;display();
   }
   function words(){
     const p=rows[at],cue=track()?.cues[at];
     $('#mr-num').textContent='Passage '+(at+1)+' / '+n+(p.refrain?' · Refrain':'');
     $('#mr-kind').textContent=cue?label[cue[2]]:'';
     const hide=mask&&!shown;
     $('#mr-words').innerHTML=(hide?'<p class="mr-hint">Récite de mémoire</p>':`<p dir="auto" class="mr-original" ${/\p{Script=Arabic}/u.test(p.text)?'lang="ar"':''}>${escape(p.text)}</p>`)+
       (style==='all'&&p.phonetic?`<em dir="auto">${escape(p.phonetic)}</em>`:'')+
       (style!=='text'&&p.translation?`<p dir="auto">${escape(p.translation)}</p>`:'');
     button('show').hidden=!mask;button('show').textContent=shown?'Masquer':'Révéler';
     button('prev').disabled=at===0;button('next').disabled=at===n-1;
     $('#mr-jump').value=at+1;
     if(cue){
       $('#mr-from').value=S.clock(cue[0],true);$('#mr-to').value=S.clock(cue[1],true);
       button('pin-next').disabled=at===n-1;
       button('undo').disabled=!history.get(track().digest)?.length;
     }
     showList();
   }
   function showList(){
     const q=$('#mr-find').value,match=C.norm(q);
     const ids=[];
     if(match){
       for(let i=0;i<n&&ids.length<40;i++){
         const r=rows[i];if(C.hits([r.text,r.phonetic,r.translation].join(' '),q))ids.push(i);
       }
     }else for(let i=Math.max(0,at-2);i<Math.min(n,at+5);i++)ids.push(i);
     $('#mr-list').innerHTML=ids.map(i=>`<button type="button" data-line="${i}" aria-pressed="${i===at}"><span>${i+1}</span><b dir="auto">${escape(trimTitle(rows[i].text,85))}</b><small>${track()?S.clock(track().cues[i][0]):''}</small></button>`).join('')||'<p>Aucune occurrence.</p>';
   }
function plot(){
     const ctx=wave.getContext('2d'),v=track();if(!ctx||!v)return;
     const w=wave.width,h=wave.height,f=w/v.duration,c=v.cues[at];
     ctx.clearRect(0,0,w,h);ctx.fillStyle='#417268';ctx.fillRect(f*c[0],0,Math.max(3,f*(c[1]-c[0])),h);
     const bars=Math.min(210,v.peaks.length);
     ctx.fillStyle='#e7c68c';
     for(let i=0;i<bars;i++){
       let amp=0;for(let j=Math.floor(i*v.peaks.length/bars);j<Math.floor((i+1)*v.peaks.length/bars);j++)amp=Math.max(amp,v.peaks[j]);
       const height=Math.max(3,amp*.86);
       ctx.fillRect(i*w/bars,(h-height)/2,w/bars*.65,height);
     }
     if(!bars){ctx.fillStyle='#d5bc8b';ctx.fillRect(0,h/2,w,2)}
     for(let i=0;i<n;i+=Math.max(1,Math.ceil(n/100))){
       const [p,,type]=v.cues[i];ctx.fillStyle=type==='manual'?'#ffde87':'#ecfff761';ctx.fillRect(p*f,0,2,h*.2);
     }
     ctx.fillStyle='#fff';ctx.fillRect(audio.currentTime*1000*f-1.5,0,3,h);
   }
   function position(i,seekTo=true){
     if(!Number.isInteger(i)||i<0||i>=n)throw Error('Passage hors limites.');
     at=i;shown=false;
     if(track()&&seekTo){stopLoop();audio.currentTime=track().cues[i][0]/1000}
     if(mode==='page'){
       const linked=folio()?.regions.some(r=>r[0]===i)?page:media.folios.findIndex(v=>v.regions.some(r=>r[0]===i));
       if(linked!==-1&&linked!==page){page=linked;refreshPage()}else drawPage();
     }
     words();plot();onPosition(at);
   }
   function activate(index,keep=true){
     const old=track(),current=audio.currentTime*1000,playing=!audio.paused;
     const id=++turn;
     pause();release();which=index;
     const next=track();if(!next){display();return}
     const ms=keep&&old?S.rebase(old.cues,next.cues,current):null;
     const target=ms??next.cues[at][0];
     seek.max=next.duration;seek.value=target;$('#mr-duration').textContent=S.clock(next.duration);
     $('#mr-clock').textContent=S.clock(target);
     audio.onloadedmetadata=()=>{
       if(dead||turn!==id)return;
       if(!Number.isFinite(audio.duration)||Math.abs(audio.duration*1000-next.duration)>750){
         pause();message('La durée décodée diffère de la fiche. Vérifie le média.');return;
       }
       audio.playbackRate=Number($('#mr-rate').value);
       audio.currentTime=target/1000;plot();
       if(playing&&keep)audio.play().catch(()=>message('Touche Écouter pour reprendre.'));
     };
     audio.onerror=()=>{if(!dead&&turn===id&&currentUrl)message('Format audio indisponible sur cet appareil.')};
     currentUrl=URL.createObjectURL(next.blob);audio.src=currentUrl;
     display();
   }
   function update(){
     if(dead||!track()||audio.readyState<1)return;
     const ms=Math.round(audio.currentTime*1000);
     if(looping&&ms>=track().cues[end][1]){finishPass();return}
     const i=S.rowAt(track().cues,ms);
     if(i!==-1&&i!==at&&!audio.seeking)position(i,false);
     $('#mr-where').textContent=i===-1?'Hors passage':(i+1)+' / '+n;
     seek.value=ms;
     const stamp=S.clock(ms);if($('#mr-clock').textContent!==stamp)$('#mr-clock').textContent=stamp;
     if(!audio.paused||audio.seeking)plot();
   }
   let lastTick=0;
   function frame(now){
     if(dead||audio.paused)return;
     if(now-lastTick>35){lastTick=now;update()}
     if(!audio.paused)tick=requestAnimationFrame(frame);
   }
   async function play(){
     if(!track())return;
     if(audio.ended)audio.currentTime=0;
     try{await audio.play()}catch(err){if(!dead&&err.name!=='AbortError'){pause();throw Error('Lecture impossible. Vérifie le format et les permissions du navigateur.')}}
   }
   function scrub(to){
     if(!track())return;
     stopLoop();
     const ms=S.bound(Math.round(to),0,track().duration);
     audio.currentTime=ms/1000;const i=S.rowAt(track().cues,ms);
     if(i!==-1&&i!==at)position(i,false);
     update();plot();
   }
   function finishPass(){
     if(!looping||waiting!==null)return;
     audio.pause();
     if(--repeat<=0){
       stopLoop();$('#mr-rehearsal').textContent='Série terminée.';
       audio.currentTime=Math.max(0,track().cues[end][1]-30)/1000;return;
     }
     const rest=Number($('#mr-rest').value),id=runId;
     const delay=rest===-1?(track().cues[end][1]-track().cues[start][0])/audio.playbackRate:rest*1000;
     $('#mr-rehearsal').textContent='À toi de réciter · '+Math.round(delay/1000)+' s';
     waiting=setTimeout(()=>{if(id===runId&&!dead){waiting=null;startPass()}},delay);
   }
   function startPass(){
     $('#mr-rehearsal').textContent='Lectures restantes · '+repeat;
     position(start,false);audio.currentTime=track().cues[start][0]/1000;play().catch(fail);
   }
   function loop(only){
     pause();
     start=only?at:Number($('#mr-a').value)-1;end=only?at:Number($('#mr-b').value)-1;
     S.need([start,end].every(Number.isInteger)&&start>=0&&end>=start&&end<n,'Vérifie le début et la fin de la séquence.');
     repeat=only?1:Number($('#mr-reps').value);looping=true;button('cancel').hidden=false;startPass();
   }
   function applyCues(cues,i=at,keepPlaying=false,seekTo=false){
     const t=track();
     const old=history.get(t.digest)||[];
     old.push(t.cues);if(old.length>12)old.shift();
     history.set(t.digest,old);
     if(!keepPlaying)pause();
     t.cues=S.check(cues,n,t.duration);changed();position(i,seekTo);
     message('Calage modifié. Vérifie le résultat à l’écoute.');
   }
   function pins(){
     return track().cues.flatMap((c,i)=>c[2]==='manual'||c[2]==='file'?[[i,c[0]]]:[]);
   }
   function mark(i){
     const t=track(),ms=Math.round(audio.currentTime*1000);
     const fixed=pins().filter(a=>a[0]!==i);
     fixed.push([i,ms]);
     applyCues(S.propose(rows,t.duration,silent.get(t.digest),fixed),i,true);
   }
   async function calculate(reset){
     const t=track();pause();
     if(reset&&!confirm('Remplacer les repères, y compris les corrections manuelles ?'))return;
     message('Analyse des silences…');
     if(!silent.has(t.digest)){
       const measured=t.duration<=1200000?await analyse(t.blob):null;
       if(dead)return;
       silent.set(t.digest,measured?.pauses||[]);
       if(measured)t.peaks=measured.peaks;
     }
     const changes=S.propose(rows,t.duration,silent.get(t.digest),reset?[]:pins());
     applyCues(changes);
     const count=changes.filter(c=>c[2]==='silence').length;
     message(count?count+' débuts proposés sur des silences. À vérifier.':'Estimation par longueur du texte, sans silence retenu.');
   }
   function refreshPage(){
     const v=folio(),id=++snapshot;
     img=null;drag=null;regionMode=false;
     $('#mr-sheet').innerHTML=media.folios.map((v,i)=>opt(i,(i+1)+' · '+v.name,page)).join('');
     $('#mr-sheet').disabled=!v;
     $('#mr-view').hidden=!v;
     $('#mr-how').hidden=!v;
     button('box').hidden=!v;
     $('#mr-caption').textContent=v?[v.credit,v.origin,v.date].filter(Boolean).join(' · '):'Ajoute une page depuis Médias pour la relier aux passages.';
     drawPage();
     if(!v||mode!=='page')return;
     imageOf(v.blob).then(el=>{if(id===snapshot&&!dead){img=el;drawPage()}}).catch(fail);
   }
   function drawPage(){
     if(mode!=='page')return;
     const v=folio(),region=v?.regions.find(r=>r[0]===at);
     button('zoom').hidden=!region;button('unbox').hidden=!region;
     button('box').setAttribute('aria-pressed',String(regionMode));
     button('box').textContent=regionMode?'Annuler le tracé':'Tracer une zone';
     button('zoom').textContent=zoom&&region?'Page entière':'Agrandir la zone';
     if(!region)zoom=false;
     $('#mr-zones').innerHTML=(v?.regions||[]).slice().sort((a,b)=>a[0]-b[0]).map(r=>`<button type="button" data-line="${r[0]}" aria-pressed="${r[0]===at}">N° ${r[0]+1}</button>`).join('');
     if(!v||!img)return;
     const ctx=image.getContext('2d'),w=img.naturalWidth,h=img.naturalHeight;
     let crop=[0,0,w,h];
     if(zoom&&region)crop=[region[1]*w,region[2]*h,region[3]*w,region[4]*h];
     const scale=Math.min(2,1600/Math.max(crop[2],crop[3]));
     image.width=Math.max(1,Math.round(crop[2]*scale));image.height=Math.max(1,Math.round(crop[3]*scale));
     ctx.drawImage(img,...crop,0,0,image.width,image.height);
     image.classList.toggle('mr-drawing',regionMode);
     if(zoom)return;
     for(const [i,x,y,a,h] of [...v.regions,...(drag?[drag]:[])]){
       ctx.fillStyle=i===at?'#e4b2474d':'#20795a1a';ctx.strokeStyle=i===at?'#be7b11':'#1a715e';ctx.lineWidth=Math.max(2,image.width/340);
       const rect=[x*image.width,y*image.height,a*image.width,h*image.height];
       ctx.fillRect(...rect);ctx.strokeRect(...rect);
     }
   }
   let origin=null;
   function point(ev){
     const r=image.getBoundingClientRect();
     return [S.bound((ev.clientX-r.left)/r.width,0,1),S.bound((ev.clientY-r.top)/r.height,0,1)];
   }
   listen(image,'pointerdown',ev=>{
     if(!img||zoom||blocked)return;
     const p=point(ev);
     if(!regionMode){const i=S.locate(folio().regions,...p);if(i!==-1)position(i);return}
     pause();origin=p;image.setPointerCapture(ev.pointerId);
   });
   listen(image,'pointermove',ev=>{
     if(!origin||!regionMode)return;
     try{drag=S.box(at,origin,point(ev),n)}catch{drag=null}drawPage();
   });
   listen(image,'pointerup',ev=>{
     if(!origin||!regionMode)return;
     try{
       const r=S.box(at,origin,point(ev),n),v=folio();
       v.regions=v.regions.filter(r=>r[0]!==at).concat([r]);
       regionMode=false;changed();message('Passage '+(at+1)+' relié à cette zone.');
     }catch{message('Délimite une zone plus grande.')}
     origin=drag=null;drawPage();
   });
   listen(image,'pointercancel',()=>{origin=drag=null;drawPage()});
async function run(cmd){
     const t=track(),c=t?.cues[at];
     switch(cmd){
       case 'listen':case 'sync':case 'assets':case 'page':setMode(cmd);return;
       case 'addAudio':case 'addPage':setMode('assets');$(cmd==='addAudio'?'#mr-records':'#mr-pages').click();return;
       case 'save':{
         pause();M.verifySize(media);
         S.need(![...media.tracks,...media.folios].some(v=>!v.name.trim()),'Indique le titre de chaque média.');
         await persist(structuredClone(media));if(dead)return;
         dirty=false;status();message(desktop?'Conservé dans cet onglet. Télécharge l’édition pour la garder.':'Édition enregistrée sur cet appareil.');
         return;
       }
       case 'use':{
         if(picked.cues){activate(media.tracks.indexOf(picked),false);setMode('listen')}
         else{page=media.folios.indexOf(picked);setMode('page')}
         root.scrollIntoView({block:'start'});return;
       }
       case 'spread':
         if(confirm('Copier les crédits, la date, la source et les droits de ce feuillet sur toutes les pages ?')){
           for(const v of media.folios)for(const k of ['credit','date','origin','rights'])v[k]=picked[k];
           changed();assets();
         }return;
       case 'remove':{
         if(!confirm('Retirer ce média et ses repères de cette édition ?'))return;
         const arr=picked.cues?media.tracks:media.folios;
         arr.splice(arr.indexOf(picked),1);silent.delete(picked.digest);history.delete(picked.digest);
         const wasAudio=!!picked.cues;picked=media.tracks[0]||media.folios[0];
         if(wasAudio)activate(0,false);else{page=0;refreshPage()}
         changed();assets();return;
       }
       case 'play':if(looping||!audio.paused)pause();else await play();return;
       case 'back':case 'forward':scrub(audio.currentTime*1000+(cmd==='back'?-5000:5000));return;
       case 'prev':case 'next':position(at+(cmd==='prev'?-1:1));return;
       case 'show':shown=!shown;words();return;
       case 'go':position(Number($('#mr-jump').value)-1);return;
       case 'this':$('#mr-a').value=$('#mr-b').value=at+1;return;
       case 'loop':case 'preview':loop(cmd==='preview');return;
       case 'cancel':pause();return;
       case 'trim':applyCues(S.trim(t.cues,at,S.time($('#mr-from').value),S.time($('#mr-to').value),t.duration),at,false,true);return;
       case 'earlier':case 'later':applyCues(S.trim(t.cues,at,c[0]+(cmd==='earlier'?-100:100),c[1],t.duration),at,false,true);return;
       case 'pin':case 'pin-next':mark(at+(cmd==='pin-next'?1:0));return;
       case 'compute':case 'reset':await calculate(cmd==='reset');return;
       case 'undo':{
         const old=history.get(t.digest)?.pop();if(old){pause();t.cues=old;position(at);changed();message('Calage précédent restauré.')}return;
       }
       case 'zoom':regionMode=false;zoom=!zoom;drawPage();return;
       case 'box':zoom=false;regionMode=!regionMode;origin=drag=null;drawPage();return;
       case 'unbox':folio().regions=folio().regions.filter(r=>r[0]!==at);changed();drawPage();return;
       case 'timing':saveFile('TURATH-reperes.json',JSON.stringify(M.timing(t,media.sum)),'application/json');return;
       case 'vtt':case 'srt':if(desktop)saveFile('TURATH-sous-titres.'+cmd,S.subtitle(rows,t.cues,cmd==='srt'?'text':'both',cmd),'text/plain;charset=utf-8');return;
       case 'bundle':{
         S.need(desktop&&$('#mr-consent').checked,'Confirme ton droit de transférer l’édition.');
         const blob=await M.seal(work,media);
         if(dead)return;
         await persist(structuredClone(media));
         if(dead)return;
         saveFile('TURATH-'+work.meta.title.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,55)+'.turath',blob,'application/octet-stream');
         dirty=false;status();message('Édition préparée. Garde le fichier téléchargé dans un emplacement privé.');return;
       }
     }
   }
   async function task(fn,heavy=false){
     if(blocked||dead)return;
     if(heavy){blocked=true;$('.mr').inert=true;root.setAttribute('aria-busy','true')}
     try{await fn()}catch(err){fail(err)}finally{if(heavy&&!dead){blocked=false;$('.mr').inert=false;root.removeAttribute('aria-busy')}}
   }
   listen(root,'click',ev=>{
     const x=ev.target.closest('button');
     if(!x||!root.contains(x)||blocked)return;
     if(x.dataset.item!==undefined){
       picked=[...media.tracks,...media.folios][+x.dataset.item];assets();return;
     }
     if(x.dataset.line!==undefined){position(+x.dataset.line);return}
     if(x.dataset.m)task(()=>run(x.dataset.m),['save','compute','reset','bundle'].includes(x.dataset.m));
   });
   listen(root,'input',ev=>{
     const x=ev.target;
     if(x.dataset.meta&&picked){
       picked[x.dataset.meta]=x.value;
       const el=all('[data-item]').find(el=>el.getAttribute('aria-pressed')==='true');
       if(el){el.querySelector('strong').textContent=picked.name;el.querySelector('small').textContent=picked.credit||'Crédit à préciser'}
       changed();
     }
     if(x===seek)scrub(Number(seek.value));
     if(x.id==='mr-find')showList();
   });
   listen(root,'change',ev=>{
     const x=ev.target;
     if(x.id==='mr-rate')audio.playbackRate=Number(x.value);
     if(x.id==='mr-voice')activate(+x.value);
     if(x.id==='mr-layer'){style=x.value;mask=style==='memory';shown=false;words()}
     if(x.id==='mr-sheet'){page=+x.value;zoom=false;refreshPage()}
     if(x.files?.length){
       const files=[...x.files];x.value='';
       task(async()=>{
         if(['mr-pages','mr-records'].includes(x.id))await loadFiles(files,x.id==='mr-pages'?'page':'audio');
         else if(x.id==='mr-captions'){
           pause();
           S.need(files[0].size<=4*C.MiB,'Repères trop volumineux.');
           const raw=await files[0].text(),t=track();
           if(dead)return;
           const list=raw.trim().startsWith('{')?M.timings(raw,t,media.sum):S.captions(raw,n,t.duration);
           applyCues(list,at,false,true);
         }
       },true);
     }
   });
   listen(wave,'click',ev=>{const r=wave.getBoundingClientRect();scrub((ev.clientX-r.left)*track().duration/r.width)});
   listen(audio,'play',()=>{button('play').textContent='Pause';cancelAnimationFrame(tick);tick=requestAnimationFrame(frame)});
   listen(audio,'pause',()=>{button('play').textContent='Écouter';cancelAnimationFrame(tick)});
   listen(audio,'ended',()=>{if(looping)finishPass()});
   listen(audio,'timeupdate',update);
   listen(audio,'seeked',()=>{update();plot()});
   listen(document,'visibilitychange',()=>{if(document.hidden)pause()});
   listen(window,'pagehide',pause);
   listen(root,'keydown',ev=>{
     if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.target.closest('input,textarea,select,button,summary,a'))return;
     if(ev.key===' '&&track()){ev.preventDefault();task(()=>run('play'))}
     if(ev.key==='ArrowRight'&&at+1<n){ev.preventDefault();position(at+1)}
     if(ev.key==='ArrowLeft'&&at){ev.preventDefault();position(at-1)}
   });
   root.tabIndex=0;
   button('cancel').hidden=true;
   if(track())activate(0,false);else display();
   return {close,dirty:()=>dirty,pause};
 }
 return {create,prepare};
})();
