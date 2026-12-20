/* Captions are always keyed to the HTML audio clock. No remote fetch on import. */
const Regie=(()=>{
 'use strict';
 const {need,clock}=Score;
 const trim=(v,n=2500)=>{need(typeof v==='string'&&v.length<=n,'Texte absent ou trop long.');return v.trim()};
 const tick=s=>Score.time(s.trim());
 function parse(raw){
  need(typeof raw==='string'&&raw.length<=8*1024*1024,'Le minutage dépasse 8 Mio.');
  const input=raw.trim().replace(/\r\n?/g,'\n');
  let data;
  if(/^(\{|\[\s*[\[{"\]])/.test(input)){
   try{data=JSON.parse(input)}catch{throw Error('JSON illisible. Vérifie les guillemets et les virgules.')}
   if(Array.isArray(data))data={cues:data};
  }else if(input.includes('-->')){
   const cues=[];
   for(const block of input.split(/\n\s*\n/)){
    const lines=block.split('\n'),at=lines.findIndex(l=>l.includes('-->'));
    if(at<0&&/^(WEBVTT|NOTE)/.test(block))continue;
    need(at>=0,'Vérifie les séparations des sous-titres.');
    const [a,b]=lines[at].split('-->');
    cues.push({startMs:tick(a),endMs:tick(b.trim().split(/\s/)[0]),text:lines.slice(at+1).join('\n')});
   }data={cues};
  }else{
   const cues=[];
   for(const line of input.split('\n')){
    if(!line.trim()||/^\[(ar|ti|al|by):/.test(line))continue;
    const matches=Array.from(line.matchAll(/\[(\d+:\d\d(?:\.\d{1,3})?)\]/g));
    need(matches.length,'Utilise un JSON, un LRC, un SRT ou un WebVTT.');
    for(const m of matches)cues.push({startMs:tick(m[1]),text:line.slice(line.lastIndexOf(']')+1)});
   }data={cues:cues.sort((a,b)=>a.startMs-b.startMs)};
  }
  need(Array.isArray(data.cues)&&data.cues.length>0&&data.cues.length<=20000,'Prévois de 1 à 20 000 repères.');
  const stamp=(n,unit)=>{need(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=86400000/unit,'Temps absent ou hors limite.');return Math.round(n*unit)};
  const cues=data.cues.map((x,i)=>{
   need(x&&typeof x==='object','Repère invalide.');
   const start=x.startMs!=null?stamp(x.startMs,1):stamp(x.start,1000);
   const end=x.endMs!=null?stamp(x.endMs,1):x.end!=null?stamp(x.end,1000):null;
   const text=trim(x.text??x.ar??'');need(text,'Texte vide au repère '+(i+1)+'.');
   return {startMs:start,endMs:end,text,translation:trim(x.translation??x.fr??''),phonetic:trim(x.phonetic??x.ph??'')};
  });
  for(const [i,x] of cues.entries()){
    const n=cues[i+1]?.startMs??null;
    x.endMs??=n;
    need((x.endMs===null||x.endMs>x.startMs)&&(n===null||x.endMs<=n),'Chevauchement ou ordre incorrect au repère '+(i+1)+'.');
  }
  const src=trim(data.src??'',7000000),offsetMs=data.offsetMs??0;
  need(Number.isInteger(offsetMs)&&Math.abs(offsetMs)<=60000,'Décalage maximal de 60 secondes.');
  if(src.startsWith('data:'))need(/^data:audio\/(mpeg|wav|mp4|ogg|flac);base64,[A-Za-z0-9+/]+={0,2}$/.test(src),'Audio intégré non pris en charge.');
  else if(src.includes(':')){need(src.length<=2048,'Adresse trop longue.');const u=new URL(src);need(u.protocol==='https:'&&u.hostname&&!u.username&&!u.password,'Seuls les fichiers locaux et les adresses HTTPS sont acceptés.')}
  else need(src.length<=240&&!/[\\/]/.test(src),'Choisis un simple nom de fichier ou une adresse HTTPS.');
  return {title:trim(data.title??'Ma récitation',120),src,cues,offsetMs};
 }
 function locate(cues,ms){
   let a=0,b=cues.length;
   while(a<b){const m=(a+b)>>1;if(cues[m].startMs<=ms)a=m+1;else b=m}
   const x=cues[a-1];return x&&(x.endMs==null||ms<x.endMs)?a-1:-1;
 }
 const slot=()=>`<section class="rg" id="rg">
   <div class="rg-head"><div><p>TURÂTH　/　RÉGIE</p><h1>Studio vertical</h1></div><a href="#home" class="rg-home">Fermer</a></div>
   <div class="rg-desk"><div class="rg-left">
    <div class="rg-stage"><div class="rg-screen">
     <div class="rg-orbits" aria-hidden="true"></div>
     <div class="rg-mark">✧　T U R Â T H</div><div class="rg-subtitle" dir="auto">Récitation</div>
     <div class="rg-copy"><div class="rg-word" dir="auto">تراث</div><div class="rg-sound" dir="auto"></div><div class="rg-meaning" dir="auto">Ajoute ton audio et tes passages.</div></div>
     <div class="rg-index"></div><div class="rg-track"><i></i></div>
    </div><button class="rg-out" type="button" aria-label="Quitter la projection">×</button></div>
    <div class="rg-trans"><button data-rg="prev" aria-label="Passage précédent">‹</button><button data-rg="play">Lecture</button><button data-rg="next" aria-label="Passage suivant">›</button><button data-rg="project">Projeter</button></div>
    <audio preload="metadata" controls playsinline></audio><div class="rg-row"><output id="rg-time">00:00.000</output><span id="rg-count"></span></div>
   </div><div class="rg-right">
    <div id="rg-status" role="status">Mode vertical 9:16 · Cadre destiné à la capture d’écran. Aucune diffusion automatique.</div>
    <section><h2>1　Ta source</h2>
     <label class="rg-pick">Choisir un fichier audio<input id="rg-audio" type="file" accept="audio/*,.wav,.mp3,.ogg,.m4a,.flac"></label>
     <div id="rg-online" hidden><label>Source audio HTTPS<input id="rg-src" type="url" autocomplete="off" placeholder="https://…/lecture.mp3"></label><button data-rg="remote">Charger cette adresse</button><small>La lecture contacte le serveur choisi. Utilise un fichier audio direct que tu as le droit de diffuser.</small></div>
     <div class="rg-name"></div><label id="rg-voices" hidden>Lecture de l’édition<select></select></label>
    </section>
    <section><h2>2　Les passages</h2>
     <label class="rg-pick">Charger JSON, LRC, SRT, VTT ou .turath<input id="rg-file" type="file" accept=".json,.lrc,.srt,.vtt,.turath,application/json,text/plain,application/octet-stream"></label>
     <details><summary>Coller les repères</summary><textarea id="rg-json" rows="6" aria-label="Repères JSON"></textarea><div class="rg-row"><button data-rg="apply">Appliquer</button><button data-rg="example">Exemple</button></div><small>Les champs start et end sont en secondes. Utilise startMs et endMs pour les millisecondes.</small></details>
     <details><summary>Créer au fil de l’écoute</summary><label>Une ligne par passage, avec phonétique et traduction facultatives séparées par |<textarea id="rg-lines" rows="5"></textarea></label>
     <div class="rg-row"><button data-rg="mark">Marquer la ligne suivante</button><button data-rg="undo">Annuler le repère</button></div><p id="rg-follow"></p><button data-rg="finish">Utiliser ce minutage</button></details>
    </section>
    <section><h2>3　Régler la projection</h2>
     <div class="rg-row"><button data-rg="earlier">− 100 ms</button><output id="rg-shift">0 ms</output><button data-rg="later">+ 100 ms</button></div>
     <div class="rg-row"><label>Vitesse<select id="rg-rate"><option>0.75</option><option>0.9</option><option selected>1</option><option>1.1</option><option>1.25</option><option>1.5</option></select></label>
      <label>Ambiance<select id="rg-color"><option value="jade">Jade</option><option value="sand">Papier</option><option value="blue">Nuit</option></select></label></div>
     <label><input id="rg-safe" type="checkbox" checked> Marges TikTok</label>
     <label><input id="rg-ph" type="checkbox" checked> Phonétique</label><label><input id="rg-tr" type="checkbox" checked> Traduction</label>
     <label><input id="rg-loop" type="checkbox"> Répéter le passage</label>
     <label><input id="rg-embed" type="checkbox"> Inclure mon fichier audio local (4 Mio max.)</label>
     <button data-rg="export">Exporter le JSON</button>
    </section>
    <section><h2>Conducteur</h2><div class="rg-list"></div></section>
   </div></div>
  </section>`;
 let dispose=()=>{};
 function mount(root,online=false){
  dispose();dispose=()=>{};if(!root)return;
  const $=s=>root.querySelector(s),audio=$('audio'),stage=$('.rg-stage'),list=$('.rg-list'),caption=$('.rg-copy');
  const msg=s=>$('#rg-status').textContent=s;
  const guard=fn=>async(...args)=>{try{await fn(...args)}catch(e){if(root.isConnected)msg(e.message||'Lecture impossible.')}};
  const action=(k,fn)=>$('[data-rg="'+k+'"]').onclick=guard(fn);
  const title=$('.rg-subtitle'),word=$('.rg-word'),ph=$('.rg-sound'),tr=$('.rg-meaning');
  let doc={title:'Ma récitation',src:'',offsetMs:0,cues:[]},url='',file=null,selected=-2,last=0,frame,choices=[],marks=[],project=false,disposed=false,request=0,loopIndex=-1;
  const sync=()=>Math.round(audio.currentTime*1000)-doc.offsetMs;
  const events=new AbortController(),options={signal:events.signal};
  function showText(){
   const x=doc.cues[selected];
   title.textContent=doc.title;
   word.textContent=x?.text??(doc.cues.length?'✧':'تراث');
   ph.textContent=$('#rg-ph').checked?x?.phonetic||'':'';
   tr.textContent=$('#rg-tr').checked?x?.translation||'':'';
   $('.rg-index').textContent=x?(selected+1)+'　/　'+doc.cues.length:'';
   $('#rg-count').textContent=doc.cues.length+' passages';
   fit();
  }
  function fit(){
   if(!caption.clientHeight)return;
   let size=$('.rg-screen').clientWidth*.099;
   caption.style.fontSize=size+'px';
   while(size>10&&(caption.scrollHeight>caption.clientHeight+1||caption.scrollWidth>caption.clientWidth+1)){
    size-=1;caption.style.fontSize=size+'px';
   }
   if(caption.scrollHeight>caption.clientHeight+1)msg('Passage trop long pour le cadre. Découpe-le ou masque la traduction.');
  }
  const observer=new ResizeObserver(fit);observer.observe($('.rg-screen'));
  function update(force=false){
   const t=sync(),row=doc.cues[loopIndex];
   if(row&&!audio.paused&&t>=(row.endMs??audio.duration*1000)){audio.currentTime=Math.max(0,(row.startMs+doc.offsetMs)/1000);return}
   const at=locate(doc.cues,t);
   if(at!==selected||force){
    selected=at;if(at>=0)last=at;
    showText();drawList();
   }
   $('#rg-time').textContent=clock(audio.currentTime*1000,true);
   $('.rg-track i').style.width=(audio.duration?Math.min(100,audio.currentTime/audio.duration*100):0)+'%';
  }
  function run(){cancelAnimationFrame(frame);update();if(!disposed&&!audio.paused)frame=requestAnimationFrame(run)}
  function seek(i){
   if(!doc.cues[i])return;
   selected=last=i;
   if($('#rg-loop').checked)loopIndex=i;
   if(audio.src)audio.currentTime=Math.max(0,(doc.cues[i].startMs+doc.offsetMs)/1000);
   showText();drawList();
  }
  function drawList(){
   const nodes=[];
   for(let i=Math.max(0,last-4);i<Math.min(doc.cues.length,last+9);i++){
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-current',String(i===selected));
    b.textContent=clock(doc.cues[i].startMs)+'　'+doc.cues[i].text.slice(0,100);
    b.onclick=()=>seek(i);nodes.push(b);
   }list.replaceChildren(...nodes);
  }
  function assign(blob,src){
   audio.pause();if(url)URL.revokeObjectURL(url);
   file=blob;url=blob?URL.createObjectURL(blob):'';doc.src=src;
   audio.src=url||src;audio.load();audio.playbackRate=Number($('#rg-rate').value);
   $('.rg-name').textContent=blob?src:new URL(src).hostname;
   msg('Source chargée. Vérifie le rythme avant la projection.');
  }
  function clearAudio(){
   audio.pause();audio.removeAttribute('src');audio.load();file=null;
   if(url)URL.revokeObjectURL(url);url='';$('.rg-name').textContent='';
  }
  async function apply(data,blob=null){
   const src=data.src,prior=doc.src;
   if(src.startsWith('data:')){
    const bin=atob(src.split(',')[1]);
    blob=new Blob([Uint8Array.from(bin,x=>x.charCodeAt(0))],{type:src.slice(5,src.indexOf(';'))});
    await MediaEdition.mediaFile(blob,'audio');data.src='audio-integre';
   }
   audio.pause();if(disposed)return;
   const reuse=!blob&&(!src||src===prior)&&audio.src;
   if(!reuse)clearAudio();
   doc=data;if(!src)doc.src=prior;
   last=0;marks=[];loopIndex=-1;$('#rg-loop').checked=false;$('#rg-follow').textContent='';$('#rg-shift').textContent=doc.offsetMs+' ms';
   if(blob)assign(blob,doc.src);
   else if(!reuse&&/^https:/i.test(src)){
    if(online)$('#rg-src').value=src;
    msg(online?'Adresse détectée. Confirme son chargement dans Ta source.':'Choisis la copie locale de cette piste pour Android. Le studio Web accepte aussi le lien HTTPS.');
   }else msg(!reuse&&src?'Choisis maintenant le fichier « '+src+' ».':'Repères prêts. Vérifie la première ligne.');
   if(reuse)audio.currentTime=0;
   update(true);if(!audio.src)seek(0);
  }
  async function chooseTrack(){
   const v=choices[Number($('#rg-voices select').value)];
   const rows=FondsCore.passages(v.item.text,v.item.mode);
   await apply(parse(JSON.stringify({title:v.item.meta?.title||v.item.title||v.track.name,src:v.track.name,cues:v.track.cues.map(([startMs,endMs],i)=>({...rows[i],startMs,endMs}))})),v.track.blob);
  }
  $('#rg-voices select').onchange=guard(chooseTrack);
  const listen=(el,fn)=>el.onchange=guard(async()=>{
   const f=el.files?.[0];el.value='';if(!f)return;
   const n=++request;await fn(f,()=>!disposed&&n===request);
  });
  listen($('#rg-file'),async(f,valid)=>{
   if(/\.turath$/i.test(f.name)){
    const entries=await MediaEdition.receive(f);if(!valid())return;
    const all=entries.flatMap(({item,media})=>(media?.tracks||[]).map(track=>({item,track})));
    need(all.length,'Cette édition ne contient pas de piste audio.');
    choices=all;$('#rg-voices select').replaceChildren(...choices.map((x,i)=>new Option(x.track.name,String(i))));
    $('#rg-voices').hidden=choices.length===1;
    await chooseTrack();
   }else{
    need(f.size<=8*1024*1024,'Minutage limité à 8 Mio.');
    const data=parse(await f.text());if(!valid())return;
    $('#rg-voices').hidden=true;await apply(data);
   }
  });
  listen($('#rg-audio'),async(f,valid)=>{
   const v=await MediaEdition.mediaFile(f,'audio');if(!valid())return;
   assign(v.blob,f.name);update(true);
  });
  if(online){
   $('.rg-home').hidden=true;$('#rg-online').hidden=false;
   action('remote',()=>{
    const src=$('#rg-src').value.trim(),u=new URL(src);
    need(src.length<=2048&&u.protocol==='https:'&&!u.username&&!u.password,'Choisis une adresse HTTPS sans identifiants.');
    assign(null,src);update(true);
   });
  }
function changeOffset(delta){
   doc.offsetMs=Math.max(-60000,Math.min(60000,doc.offsetMs+delta));
   $('#rg-shift').textContent=doc.offsetMs+' ms';update(true);
  }
  action('earlier',()=>changeOffset(-100));action('later',()=>changeOffset(100));
  action('prev',()=>seek(Math.max(0,last-1)));action('next',()=>seek(last+1));
  action('play',async()=>{need(audio.src,'Choisis d’abord une piste.');if(audio.paused)await audio.play();else audio.pause()});
  $('#rg-loop').onchange=e=>{loopIndex=e.target.checked?last:-1;if(loopIndex>=0)seek(loopIndex)};
  $('#rg-color').onchange=e=>root.dataset.theme=e.target.value;
  $('#rg-rate').onchange=e=>audio.playbackRate=Number(e.target.value);
  for(const s of ['#rg-safe','#rg-ph','#rg-tr'])$(s).onchange=()=>{
   root.classList.toggle('rg-wide',!$('#rg-safe').checked);showText();
  };
  action('apply',()=>apply(parse($('#rg-json').value)));
  action('example',()=>{$('#rg-json').value=JSON.stringify({title:'Lecture',src:'lecture.mp3',cues:[{start:0,end:3,text:'Passage 1'},{start:3,text:'Passage 2'}]},null,2)});
  const lines=()=>FondsCore.passages($('#rg-lines').value);
  const markInfo=()=>{$('#rg-follow').textContent=marks.length+' repère(s) · '+(lines()[marks.length]?.text||'Toutes les lignes sont marquées.')};
  $('#rg-lines').oninput=()=>{marks=[];$('#rg-follow').textContent=''};
  action('mark',()=>{
    need(audio.src,'Ajoute une piste avant de marquer les lignes.');
    const rows=lines(),time=Math.round(audio.currentTime*1000);
    need(marks.length<rows.length,'Toutes les lignes sont marquées.');
    need(!marks.length||time>marks.at(-1),'Avance dans la piste avant de marquer la suite.');
    marks.push(time);markInfo();
  });
  action('undo',()=>{marks.pop();markInfo()});
  action('finish',()=>{
    const rows=lines();need(rows.length===marks.length,'Marque chaque ligne au moment où elle commence.');
    return apply(parse(JSON.stringify({title:doc.title,cues:rows.map((x,i)=>({...x,startMs:marks[i]}))})));
  });
  action('export',async()=>{
   need(doc.cues.length,'Ajoute des repères avant l’export.');
   let src=doc.src;
   if($('#rg-embed').checked){
    need(file&&file.size<=4194304,'Choisis un fichier local de 4 Mio maximum pour l’intégrer.');
    src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(file)});
   }else if(/^https:/i.test(src)){
     const u=new URL(src);
     need(!u.search&&!u.hash,'Adresse contenant des paramètres. Remplace-la par un fichier local pour ne pas divulguer d’accès privé.');
   }
   const raw=JSON.stringify({schema:'turath-regie-1',...doc,src});
   need(new Blob([raw]).size<8*1024*1024,'Réduis cet export à 8 Mio.');parse(raw);
   if(!online&&window.TurathSave){window.TurathSave.postMessage(raw);return}
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download='TURATH-regie.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  });
  const button=$('[data-rg="play"]');
  audio.onplay=()=>{button.textContent='Pause';run()};
  audio.onpause=()=>{button.textContent='Lecture';cancelAnimationFrame(frame)};
  audio.onloadedmetadata=audio.onseeked=audio.ontimeupdate=()=>{if(!disposed&&audio.src)update()};
  audio.onerror=()=>{if(audio.src)msg('Piste indisponible. Vérifie le format ou choisis un fichier local.')};
  audio.onended=()=>{if(loopIndex>=0){seek(loopIndex);audio.play().catch(()=>msg('Relance la lecture.'))}};
  const close=()=>{project=false;root.classList.remove('rg-project');if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});fit()};
  action('project',async()=>{
    project=true;root.classList.add('rg-project');fit();
    if(stage.requestFullscreen)try{await stage.requestFullscreen()}catch{}
  });
  $('.rg-out').onclick=close;
  stage.onclick=ev=>{if(project&&ev.target!==$('.rg-out')&&audio.src)button.click()};
  document.addEventListener('keydown',ev=>{
   if(!project||ev.defaultPrevented)return;
   if(ev.key==='Escape')close();
   if(ev.key==='ArrowRight')seek(last+1);
   if(ev.key==='ArrowLeft')seek(Math.max(0,last-1));
   if(ev.code==='Space'){ev.preventDefault();button.click()}
  },options);
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&project)close()},options);
  dispose=()=>{disposed=true;events.abort();observer.disconnect();cancelAnimationFrame(frame);clearAudio()};
  window.addEventListener('pagehide',()=>audio.pause(),options);
 }
 return {parse,locate,slot,mount};
})();
if(typeof module!=='undefined')module.exports=Regie;
