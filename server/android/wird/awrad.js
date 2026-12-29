/* A self-contained, no-network practice reader. All imported strings are plain text. */
const WirdSpace=(()=>{
 'use strict';
 const C=WirdEngine,L=WirdLibrary,storeKey='turath.awrad.local.1',draftKey='turath.awrad.brouillon.1',blank=()=>({version:1,profile:{},entries:{},selected:'',scale:1,layer:'both',track:false,chosen:false,sync:false,synced:0,counter:'beads',goal:0,night:(document.documentElement.dataset.theme||'ivory')!=='ivory',touch:false,awake:false,volume:false,skip:true});
 const e=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const ic=(key,size=21)=>{
   const paths={up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',trash:'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5m4-5v5',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.6v.4',expand:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',back:'M19 12H5m7-7-7 7 7 7',right:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',home:'m3 10 9-7 9 7v10H3z M9 20v-6h6v6',shelf:'M3 4v16m5-16v16m4-16v16m4-15 5 14',log:'M3 6h18v15H3z M7 3v6m10-6v6M3 11h18m-13 5 2 2 5-5',add:'M12 4v16M4 12h16',tune:'M4 6h6m4 0h6M4 18h10m4 0h2M4 12h1m4 0h11 M10 4v4h4V4zM5 10v4h4v-4zM14 16v4h4v-4z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',done:'m4 12 5 5L20 6',list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-5-2-10 1v14',minus:'M5 12h14',pause:'M8 5v14M16 5v14',close:'M5 5l14 14m0-14L5 19',save:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',upload:'M12 16V4m-5 5 5-5 5 5M4 15v6h16v-6',check:'m4 12 5 5L20 6',sync:'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 3.5v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20.5v-5h5',reset:'M4 12a8 8 0 1 0 2.4-5.7L4 8.5M4 3.5v5h5',vibrate:'M8 3.5h8v17H8z M4 8v8M20 8v8',edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 4v3'};
   return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
 };
 function art(kind='dawn'){
   const moon=kind==='night';
   const inside=kind==='water'?'<path d="M75 41C64 57 50 72 50 86a25 25 0 0 0 50 0c0-14-14-29-25-45M58 87q2 13 14 15M38 116q37 12 74 0M27 123q48 19 96 0" fill="none" stroke="#fddc97" stroke-width="2.4"/>':
   kind==='qibla'?'<circle cx="75" cy="90" r="37" fill="none" stroke="#fce4b5"/><path d="m75 41 13 56-13-7-13 7z" fill="#ffdc99"/><path d="m75 136-13-39 13-7 13 7z" fill="#81b3a5"/><path d="M31 90h12m64 0h12" stroke="#ffe0a2"/>':
   kind==='intent'?'<path d="M75 123Q26 83 49 67Q62 55 75 73Q88 55 101 67Q124 83 75 123Z" fill="none" stroke="#ffe6aa" stroke-width="2.6"/><path d="M75 52V38M44 57l-9-9m71 9 9-9" stroke="#fadc97" stroke-width="2"/>':
   `<circle cx="73" cy="75" r="28" fill="#f2bc60" opacity=".17"/><circle cx="73" cy="75" r="20" fill="#ffdea1"/>${moon?'<circle cx="81" cy="68" r="19" fill="#173f44"/>':''}<path d="M11 132Q45 74 84 100T150 90V168H0Z" fill="#538b77"/><path d="M0 111Q37 131 68 108T150 107V170H0Z" fill="#296657"/><path d="M0 125Q39 105 93 131T160 112V170H0Z" fill="#0c423c"/><g fill="#093731"><path d="M38 137v-22h-3v-4h3V79h-2v-3h3l3-12 3 12h3v3h-2v32h3v4h-3v24m51 5V96h-2v-4h3l3-14 3 14h3v4h-2v46M53 142v-21h40v21m-39-21c0-15 15-15 19-25 4 10 19 10 19 25z"/><path stroke="#07382f" d="M73 105V89m-31-9V59m59 36V71"/></g><g stroke="#fdda8e" stroke-width="2"><path d="M61 127v5m8-5v5m8-5v5m8-5v5M41 84v6m59 11v5"/></g>`;
   return `<svg aria-hidden="true" class="wr-art" viewBox="0 0 150 168"><defs><clipPath id="wr-arch"><path d="M14 163V69Q14 36 51 24Q65 19 75 6Q85 19 99 24Q136 36 136 69V163Z"/></clipPath></defs><g clip-path="url(#wr-arch)"><rect width="150" height="168" fill="${moon?'#173f44':'#346d5c'}"/>${Array.from({length:27},(_,i)=>`<circle cx="${i*31%130+10}" cy="${i*17%84+18}" r="${i%4===0?1.1:.6}" fill="#ffdc9b"/>`).join('')}${inside}</g><g stroke="#f8d69c" fill="none"><path d="M14 163V69Q14 36 51 24Q65 19 75 6Q85 19 99 24Q136 36 136 69V163"/><path opacity=".5" stroke-dasharray="2 3" d="M8 163V69Q8 32 48 18Q62 13 75 0Q88 13 102 18Q142 32 142 69V163"/></g></svg>`;
 }
 const btn=(act,html,arg='',cls='',label='',dis=false)=>`<button type="button" class="wr-b ${cls}" data-w="${act}" data-v="${e(arg)}"${label?' aria-label="'+e(label)+'"':''}${dis?' disabled':''}>${html}</button>`;
 const title=(k,h)=>`<div class="wr-tag">${e(k)}</div><h2>${e(h)}</h2>`;
 const format=(day,opts={weekday:'long',day:'numeric',month:'long'})=>C.local(day).toLocaleDateString('fr-FR',opts);
 const fmtHour=v=>new Date(v).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 const timeLabel=d=>d===C.iso()?'Aujourd’hui':format(d,{day:'numeric',month:'short'});
 const options=(set,cur)=>Object.entries(set).map(([v,n])=>`<option value="${e(v)}"${v===cur?' selected':''}>${e(n)}</option>`).join('');
 let voie='',aboutFrom='',lastAt='',fetching=0,root,standalone=false,mem=blank(),day,tab,books=[],draft=null,veille=0,sel=null,stage=null,infoId='',previous='home',returnTab='home',preview=null,view='',focus=false,mat=false,prep=0,detail=false,pageNumber=1,zoom=100,search='',logOffset=0,notice='',lock=null,token=0,db=null,available=true,persistent=true,cached='',editSource=null;
 const $=s=>root.querySelector(s),book=id=>books.find(b=>b.id===id),selected=()=>book(mem.selected)||books[0];
 function load(){
   try{
     cached=localStorage.getItem(storeKey)||'';
     if(cached){const x=JSON.parse(cached);C.need(x.version===1&&x.entries&&x.profile);mem={...blank(),...x}}
     else mem=blank();
     persistent=true;
   }catch{persistent=false}
 }
 function save(){
   if(!persistent)return;
   try{
     if((localStorage.getItem(storeKey)||'')!==cached){load();throw Error('Une autre fenêtre a modifié ton carnet. Rouvre la séance.')}
     const raw=JSON.stringify({...mem,entries:mem.track?mem.entries:{}});
     localStorage.setItem(storeKey,raw);cached=raw;
   }catch(err){
     if(err.message.startsWith('Une autre')){sel=null;tab='home';paint();throw err}
     persistent=false;
     if(root?.isConnected){const note=$('.wr-store');if(note)note.textContent='Sauvegarde indisponible. Garde cette fenêtre ouverte.'}
   }
 }
 function storage(){
   if(db)return Promise.resolve(db);
   return new Promise((ok,fail)=>{
     const req=indexedDB.open('turath-awrad-1',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'id'});
     req.onerror=req.onblocked=()=>fail(Error('Stockage local indisponible.'));
     req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=null};ok(db)};
   });
 }
 async function transaction(mode,fn){
   const store=await storage();
   return new Promise((ok,fail)=>{
     const t=store.transaction('books',mode),result=fn(t.objectStore('books'));
     t.oncomplete=()=>ok(result?.result);
     t.onerror=t.onabort=()=>fail(Error('La copie locale a échoué. Vérifie la place libre.'));
   });
 }
 async function mount(container,embedded=null){
   release();const gen=++token;
   if(!container){root=null;return}
   root=container;standalone=!!embedded;profond=false;load();day=C.iso();notice='';sel=stage=preview=editSource=null;draft=reprendre();search='';logOffset=0;
   root.innerHTML='<div class="wr-splash">Ouverture de tes wirds…</div>';
   const local=embedded?await C.unpack(embedded):[];
   let added=[];
   try{added=await transaction('readonly',s=>s.getAll());available=true}catch{available=false}
   if(available&&!embedded)added=await embarquer(added);
   if(gen!==token||!container.isConnected)return;
   books=[...local.map(b=>({...b,bundled:true})),...added.filter(b=>!local.some(x=>x.id===b.id))];voie='';
   tab=mem.track&&(book(mem.selected)||local.length)?'home':'shelf';
   if(!book(mem.selected)&&local.length)activate(local[0]);
   root.onclick=ev=>{
     const b=ev.target.closest('button[data-w]');
     if(!b||b.disabled)return;
     ev.preventDefault();ev.stopPropagation();
     run(b.dataset.w,b.dataset.v).catch(error=>alertUser(error.message));
   };
   root.onchange=ev=>{
     const f=ev.target;
     if(tab==='edit')collect();
     if(f.id==='wr-import'&&f.files?.[0]){const file=f.files[0];f.value='';importFile(file).catch(x=>alertUser(x.message))}
     if(f.id==='wr-calendar'&&C.date(f.value)&&f.value<=C.iso()){day=f.value;go('home')}
     if(f.id==='wr-goal'){mem.goal=Math.max(0,Math.min(7,+f.value||0));save();paint(true)}
   };
   root.oninput=ev=>{
     if(ev.target.id==='wr-search'){search=ev.target.value;$('#wr-items').innerHTML=libraryList();tint()}
     if(tab==='edit'){clearTimeout(veille);veille=setTimeout(()=>{if(tab==='edit'&&root?.isConnected)collect()},250)}
   };
   if(embedded||!rapporter())paint();
 }
 const today=()=>C.iso();
 const mode=(b,d=day)=>mem.profile[b.id]?.filter(x=>x.since<=d).at(-1)?.mode||b.modes[0];
 const schedule=(b,d=day)=>C.slots(mode(b,d),d);
 function activate(b,m=mode(b,today())){
   C.need(b&&b.modes.includes(m));
   mem.selected=b.id;
   const a=mem.profile[b.id]||=[];
   if(!a.length||a.at(-1).mode!==m){
     if(a.at(-1)?.since===today())a.pop();
     a.push({since:today(),mode:m});
   }
   save();
 }
 function release(){
   if(lock){lock.release().catch(()=>{});lock=null}
 }
 async function keep(){
   if(lock||!(mem.awake||mat)||tab!=='read'||!root?.isConnected||document.hidden)return;
   try{
     const hold=await navigator.wakeLock.request('screen');
     if(tab!=='read'||!(mem.awake||mat)||!root?.isConnected||lock){await hold.release();return}
     lock=hold;hold.addEventListener('release',()=>{if(lock===hold)lock=null});
   }catch{if(mem.awake&&!mat){mem.awake=false;save();alertUser('Écran actif indisponible sur cet appareil.')}}
 }
 const navs=[['shelf','shelf','Wirds'],['home','home','Aujourd’hui'],['log','log','Suivi'],['edit','add','Créer']];
 function nav(){return '<nav class="wr-nav" aria-label="Wirds">'+navs.filter(([to])=>(to!=='log'&&to!=='home')||mem.track).map(([to,icon,label])=>btn('tab',ic(icon)+'<span>'+label+'</span>',to,tab===to?'is':'')).join('')+'</nav>'}
 const back=(to,label)=>btn('back',ic('back',18)+e(label),to,'plain');
 const message=()=>`<div class="wr-store" role="status">${persistent?'':'Sauvegarde sur cet appareil indisponible. Garde cette fenêtre ouverte.'}</div><div class="wr-error" role="alert"></div>`;
 function alertUser(s){const x=root?.querySelector('.wr-error');if(x){x.textContent=s;x.scrollIntoView({block:'nearest'})}}
 const toolbar=()=>`<div class="wr-top">${standalone?btn('tab','<span class="wr-logo">✧　TURÂTH</span>','home','plain'):'<a href="#home" class="wr-b plain">'+ic('back',18)+' TURÂTH</a>'}<span>الأوراد</span>${btn('night',ic(mem.night?'sun':'moon'),'','round',mem.night?'Mode jour':'Mode nuit')}${btn('settings',ic('tune'),'','round','Réglages des wirds')}</div>`;
 const followed=()=>mem.track?(mem.sync?'account':'device'):'read';
 function choose(){
   const cur=mem.chosen?followed():'';
   const opt=(v,icon,h,p)=>btn('choose',`<span class="wr-emblem">${ic(icon)}</span><span class="wr-flex"><b>${h}</b><small>${p}</small></span>${cur===v?'<strong>Choisi</strong>':ic('right',17)}`,v,'entry'+(cur===v?' current':''));
   return `${mem.chosen?back(previous==='choose'?'home':previous,'Retour'):''}<div class="wr-hero">${art('intent')}<div><div class="wr-tag">${mem.chosen?'Mode de suivi':'Avant de commencer'}</div><h1>Comment veux-tu lire tes wirds ?</h1><p>Tu peux changer d’avis à tout moment dans les réglages.</p></div></div>
    <div class="wr-block wr-choose">${opt('read','book','Lire seulement','Ni calendrier ni historique. Seule la lecture en cours est gardée sur cet appareil, pour la reprendre.')}
    ${opt('device','log','Suivre sur cet appareil','Compteurs, reprises et séances terminées restent sur cet appareil uniquement.')}
    ${opt('account','sync','Suivre sur tous mes appareils','Avec ton compte Tawfeex. Ta progression part seulement quand tu touches « Synchroniser ».')}</div>
    <p class="wr-foot">Ni classement ni série à tenir. Les textes restent lisibles hors connexion, quel que soit ton choix.</p>`;
 }
 const short=t=>t.includes('·')?t.split('·').pop().trim():t;
 function versions(b,where='home'){
   const list=b.catalog?books.filter(x=>x.catalog===b.catalog):books.filter(x=>!x.catalog&&x.group===b.group);
   if(list.length<2||list.length>12)return '';
   return `<div class="wr-tabs" role="group" aria-label="Versions de ${e(b.group)}">${list.map(x=>`<button type="button" class="wr-b${x.id===b.id?' is':''}" data-w="version" data-v="${e(x.id)}" data-where="${where}" aria-pressed="${x.id===b.id}">${e(short(x.title))}</button>`).join('')}</div>`;
 }
 function regularity(){
   if(!mem.track||!mem.goal)return '';
   const start=C.monday(today()),days=new Set();
   for(const [k,v] of Object.entries(mem.entries)){const d=k.split(':')[1];if(v?.done&&d>=start&&d<=today())days.add(d)}
   const n=days.size;
   return `<div class="wr-block wr-copy wr-goal"><div class="wr-line"><b>Régularité de la semaine</b><span>${n} / ${mem.goal} jour${mem.goal>1?'s':''}</span></div><div class="wr-meter">${Array.from({length:mem.goal},(_,i)=>'<span class="'+(i<n?'ok':'')+'"></span>').join('')}</div><small>Objectif personnel, facultatif. Modifiable ou désactivable dans les réglages.</small></div>`;
 }
 function syncCard(){
   if(!mem.track||!mem.sync)return '';
   return `<div class="wr-block wr-copy wr-sync"><div class="wr-line"><b>${ic('sync',18)} Synchronisation</b><span>${mem.synced?'Dernière : '+e(new Date(mem.synced).toLocaleDateString('fr-FR',{day:'numeric',month:'short'}))+' à '+fmtHour(mem.synced):'Jamais synchronisé'}</span></div>
    ${android()||window.TurathWeb?btn('sync','Synchroniser maintenant','','line wide'):'<small>La synchronisation passe par l’application TURÂTH. Ici, ta progression reste dans ce navigateur.</small>'}</div>`;
 }
 function badge(b){
   const n=b.steps.length;
   return n+' passage'+(n>1?'s':'');
 }
 const pattern=(id='wr-star')=>`<svg class="wr-pattern" aria-hidden="true"><defs><pattern id="${id}" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M32 8l7 17 17 7-17 7-7 17-7-17-17-7 17-7z" fill="none" stroke="currentColor" stroke-width=".8"/><path d="M15 15h34v34H15z" fill="none" stroke="currentColor" stroke-width=".6" transform="rotate(45 32 32)"/><circle cx="32" cy="32" r="3" fill="currentColor"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
 const seal8=()=>'<svg class="wr-seal8" viewBox="0 0 120 120" aria-hidden="true"><path class="a" d="M60 6l15 39 39 15-39 15-15 39-15-39L6 60l39-15z"/><path class="b" d="M22 22h76v76H22z" transform="rotate(45 60 60)"/><path class="b" d="M22 22h76v76H22z"/><circle class="c" cx="60" cy="60" r="11"/></svg>';
 const hue=k=>{let h=0;for(const c of String(k))h=(h*31+c.codePointAt(0))%360;return h};
 const android=()=>location.hostname==='appassets.androidplatform.net';
 // Les voies livrées avec l'application (wird/embarque.json, refait par embarque.py) : la date de cet instantané.
 const EMBARQUE='2026-12-28T18:20:09Z';
 // Outside the Android app (iPhone, browser), the web edition fetches the published catalogue itself.
 const webCatalog=()=>!android()&&typeof window!=='undefined'&&window.TurathWeb&&window.TurathWeb.wirds||null;
 const norm=s=>String(s||'').toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'');
 const ago=t=>{if(!t)return 'jamais';const d=Math.round((Date.now()-t)/864e5);return d<1?'aujourd’hui':d<2?'hier':'il y a '+d+' jours'};
 // Les voies livrées avec l'application d'abord, dans leur ordre, puis les autres par ordre alphabétique : le même ordre à chaque ouverture.
 function ordered(names){
   const first=Array.isArray(mem.voies)?mem.voies:[],at=v=>{const i=first.indexOf(v);return i<0?first.length:i};
   return [...names].sort((a,b)=>at(a)-at(b)||String(a).localeCompare(String(b),'fr'));
 }
 // A catalogue wird and its versions show as one card; private carnets keep their own card.
 function families(list){
   const m=new Map();
   for(const b of list){const k=b.catalog||b.id;if(!m.has(k))m.set(k,[]);m.get(k).push(b)}
   return [...m.values()].sort((a,b)=>(a[0].position??999)-(b[0].position??999)||(a[0].wird||a[0].title).localeCompare(b[0].wird||b[0].title,'fr'));
 }
 function wirdCard(list){
   const b=list.find(x=>x.id===mem.selected)||list[0],mine=list.some(x=>x.id===mem.selected&&mem.chosen);
   const steps=Math.max(...list.map(x=>x.steps.length)),rhythms=[...new Set(list.flatMap(x=>x.modes))].filter(m=>m!=='week').slice(0,2);
   return `<button type="button" class="wr-wcard${mine?' is':''}" data-w="start" data-v="${e(b.id)}">
     <span class="wr-wtop">${rhythms.map(m=>'<i>'+e(C.modes[m])+'</i>').join('')}${mine?'<i class="me">Ton wird</i>':''}</span>
     <b>${e(b.wird||b.title)}</b>${b.summary||b.about?`<span class="wr-wsum">${e(b.summary||b.about)}</span>`:''}
     <span class="wr-wfoot"><span>${steps} passage${steps>1?'s':''}${list.length>1?' · '+list.length+' versions':''}</span><span class="wr-go">Ouvrir ${ic('right',15)}</span></span></button>`;
 }
 function libraryList(){
   const q=norm(search.trim()),pool=books.filter(b=>(!voie||(b.voie||b.group)===voie)&&norm([b.voie,b.group,b.wird,b.title,b.summary,b.source].join(' ')).includes(q));
   const groups=new Map();
   for(const b of pool.filter(b=>b.catalog)){const k=b.voie||b.group;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b)}
   const own=pool.filter(b=>!b.catalog);
   const seal=k=>e([...k.trim()][0]?.toLocaleUpperCase('fr')||'✧');
   return ordered(groups.keys()).map(k=>{const arr=groups.get(k),fam=families(arr);return `<section class="wr-voie" data-h="${hue(k)}"><header><span class="wr-seal" data-l="${seal(k)}" aria-hidden="true"></span><div><h2>${e(k)}</h2><small>${fam.length} wird${fam.length>1?'s':''}</small></div></header><div class="wr-grid">${fam.map(wirdCard).join('')}</div></section>`}).join('')
     +(own.length?`<section class="wr-voie own"><header><span class="wr-seal">${ic('book',18)}</span><div><h2>Mes carnets</h2><small>Créés ou reçus sur cet appareil</small></div></header><div class="wr-grid">${families(own).map(wirdCard).join('')}</div></section>`:'')
     +(!groups.size&&!own.length&&books.length?'<p class="wr-copy">Aucun wird pour cette recherche.</p>':'');
 }
 function importer(){return `<label class="wr-b line wr-file">${ic('upload',18)} Importer un carnet<input id="wr-import" type="file" accept=".json,application/json" aria-label="Importer un carnet JSON"></label>`}
 function refresh(){
   if(!android()&&!webCatalog())return '<small class="wr-cat-note">Le catalogue se reçoit dans l’application Android TURÂTH.</small>';
   return btn('catalog',fetching?'<span class="wr-spin" aria-hidden="true"></span> Réception…':ic('sync',18)+(mem.catalogAt?' Mettre à jour':' Recevoir le catalogue'),'',fetching?'gold':'gold',fetching?'Réception du catalogue en cours':'',!!fetching);
 }
 function resumeCard(){
   const c=mem.current,x=c&&book(c.id);
   if(!x||c.day!==today()||!c.s?.counts)return '';
   const n=x.steps.length,at=Math.min(n,(c.s.at||0)+1),pct=Math.round(c.s.counts.filter((v,i)=>v===x.steps[i]?.n).length/n*100);
   return `<button type="button" class="wr-resume" data-w="resume" data-v="${e(x.id)}"><span class="wr-resume-ring" data-p="${pct}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/><circle class="p" cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${pct} 100"/></svg>${ic('next',16)}</span><span class="wr-flex"><small>Reprendre où tu t’es arrêté</small><b>${e(x.wird||x.title)}</b><small>Passage ${at} sur ${n}</small></span></button>`;
 }
 function shelf(){
   const cat=books.filter(b=>b.catalog),voies=ordered(new Set(cat.map(b=>b.voie||b.group))),count=families(cat).length;
   if(!books.length)return `<div class="wr-cat-empty">${art(mem.night?'night':'dawn')}<div class="wr-tag">Catalogue TURÂTH</div><h1>Les wirds de ta voie</h1>
     <p>L’équipe TURÂTH publie les wirds voie par voie. Reçois le catalogue une fois : ensuite, tout reste sur ton appareil, même hors connexion.</p>${refresh()}</div>
     <div class="wr-import">${importer()}<small>Tu peux aussi ouvrir un carnet TURÂTH reçu en privé.</small></div>
     <p class="wr-foot">Les références et les conditions varient selon les voies. Ce lecteur ne délivre aucune autorisation de pratique.</p>`;
   return `<div class="wr-hero wr-cat">${pattern('wr-star-h')}${art(mem.night?'night':'dawn')}<div><div class="wr-tag">Catalogue TURÂTH</div><h1>Les wirds</h1>
     <p>${count} wird${count>1?'s':''} · ${voies.length} voie${voies.length>1?'s':''}${mem.catalogAt?' · mis à jour '+ago(mem.catalogAt):''}</p>${refresh()}${!mem.catalogAt&&cat.some(b=>b.embarque)&&(android()||webCatalog())?'<small class="wr-cat-note">Ces voies sont déjà dans l’application. Le catalogue en ajoute d’autres.</small>':''}</div></div>
     ${voies.length>1?`<div class="wr-chips" role="group" aria-label="Voies">${['',...voies].map(v=>`<button type="button" class="wr-chip${voie===v?' is':''}" data-w="voie" data-v="${e(v)}" aria-pressed="${voie===v}">${e(v||'Toutes les voies')}</button>`).join('')}</div>`:''}
     ${resumeCard()}
     <input type="search" id="wr-search" aria-label="Rechercher un wird" placeholder="Rechercher un wird, une voie, un passage" value="${e(search)}">
     <div id="wr-items">${libraryList()}</div>
     <div class="wr-import">${importer()}<small>Carnet TURÂTH reçu en privé.</small></div>
     <p class="wr-foot">Les références et les conditions varient selon les voies. Ce lecteur ne délivre aucune autorisation de pratique.</p>`;
 }
 function about(b){
   const from=aboutFrom==='read'&&sel?'read':'shelf';
   return `${back(from,from==='read'?'Revenir à la lecture':'Tous les wirds')}<div class="wr-hero">${art()}<div><div class="wr-tag">${e(b.voie||b.group)}</div><h1>${e(b.wird||b.title)}</h1><p>${b.wird&&b.wird!==b.title?e(b.title)+' · ':''}${badge(b)}</p></div></div>
     ${versions(b,'about')}
     <div class="wr-stack">${from==='read'&&sel?.b?.id===b.id?btn('return','Reprendre la lecture '+ic('next',16),'','main wide'):btn('start','Commencer '+ic('next',16),b.id,'main wide')}${btn('preview','Lire sans compter','','line wide')}</div>
     ${b.about?`<p>${e(b.about)}</p>`:''}
     <div class="wr-block wr-copy"><strong>Transmission et repères</strong><p>${e(b.info||'Garde la référence de ton recueil et les indications de ton guide.')}</p>${b.time?`<p>${e(b.time)}</p>`:''}<small>${e(b.source)}</small></div>
     ${b.steps.some(s=>s.warn)?'<p class="wr-note">Certaines lignes appellent une vérification. La page source accompagne chaque note.</p>':''}
     ${mem.track?`<h3>Mon rythme</h3><div class="wr-stack">${b.modes.map(m=>btn('use',ic(m==='pair'?'sun':'book',19)+e(C.modes[m]),m,m===mode(b,today())?'main':'line')).join('')}</div><p class="wr-foot">Le choix du rythme commence aujourd’hui. Les journées précédentes conservent leurs repères.</p>`:`<p class="wr-foot">Envie de suivre tes séances, matin et soir ou selon un objectif ? ${btn('choose-open','Activer le suivi','','plain')}</p>`}
     ${b.private&&!b.catalog?btn('copy','Dupliquer pour le modifier','','line')+' '+btn('export','Exporter ce wird',b.id,'line'):''}
     ${b.private&&!b.bundled&&!b.catalog?btn('remove','Retirer ce carnet','','danger'):''}`;
 }
function entry(b,d,k){return mem.entries[C.key(b.id,d,k)]}
 function calendar(b,d){
   const start=C.monday(d);
   return '<div class="wr-week">'+Array.from({length:7},(_,i)=>{
     const w=C.add(start,i),parts=schedule(b,w);
     const dots=parts.map(z=>{const s=entry(b,w,z);return '<i class="'+(s?.done?'ok':s?'half':'')+'"></i>'}).join('');
     return btn('date',`<small>${format(w,{weekday:'short'}).slice(0,3)}</small><b>${C.local(w).getDate()}</b><span>${dots}</span>`,w,w===d?'chosen':'',format(w)+' · '+parts.filter(z=>entry(b,w,z)?.done).length+' sur '+parts.length,w>today());
   }).join('')+'</div>';
 }
 function card(b,d,z){
   const r=entry(b,d,z),done=!!r?.done;
   const text=done?'Terminée à '+fmtHour(r.done):r?'Reprendre · passage '+(r.at+1):d<today()?'Ouvrir cette date':'Commencer';
   return btn('begin',`<span class="wr-symbol">${ic(done?'done':['pm','isha','night','sunset'].includes(z)?'moon':'sun',24)}</span><span class="wr-flex"><b>${e(C.slotNames[z])}</b><small>${e(text)}</small></span>${ic('right')}`,z,'wr-session '+(done?'complete':''));
 }
 function home(){
   if(!book(mem.selected))return shelf();
   const b=selected(),all=schedule(b),complete=all.filter(z=>entry(b,day,z)?.done).length;
   const prevItems=Object.keys(mem.entries).filter(k=>k.startsWith(b.id+':'+day+':')&&!all.includes(k.split(':')[2])).map(k=>k.split(':')[2]);
   const nextFri=C.add(day,(5-C.local(day).getDay()+7)%7);
   return `${mem.track?`<div class="wr-date">${btn('moveDay',ic('prev'),'-1','plain','Jour précédent')}<label>${e(format(day))}<input type="date" id="wr-calendar" aria-label="Choisir le jour" value="${day}" max="${today()}"></label>${btn('moveDay',ic('next'),'1','plain','Jour suivant',day>=today())}</div>`:''}
    ${versions(b)}<div class="wr-hero">${art(mem.night||new Date().getHours()>=18?'night':'dawn')}<div><div class="wr-tag">${e(b.group)}</div><h1>${e(b.title)}</h1>${btn('tab','Changer de wird '+ic('right',15),'shelf','ghost')}</div></div>
    <div class="wr-line"><h3>${e(timeLabel(day))}</h3><span>${all.length?complete+' / '+all.length:'Hors programme'}</span></div>
    ${all.length?`<div class="wr-meter">${all.map(z=>'<span class="'+(entry(b,day,z)?.done?'ok':'')+'"></span>').join('')}</div>`:''}
    <div class="wr-cards">${all.map(z=>card(b,day,z)).join('')||'<div class="wr-copy wr-block">Prochaine ḥaḍra · '+e(format(nextFri))+'.</div>'}</div>
    ${prevItems.length?'<h3>Rythme précédent</h3>'+prevItems.map(z=>card(b,day,z)).join(''):''}
    ${day!==today()?btn('date','Revenir à aujourd’hui',today(),'line'):''}
    ${regularity()}${syncCard()}
    ${mem.track?`<div class="wr-line"><h3>Ma semaine</h3>${btn('tab','Mon suivi '+ic('right',15),'log','plain')}</div>${calendar(b,day)}`:''}
    <div class="wr-line"><h3>Mon recueil</h3></div>
    <div class="wr-block wr-copy"><b>${badge(b)}</b><p>${e(b.time||b.about||b.source)}</p><div class="wr-line">${btn('info',ic('book',18)+' Repères et source',b.id,'plain')}${btn('browse','Lire',b.id,'line')}</div></div>
    ${mem.track?'':'<p class="wr-foot">Lecture seule : rien n’est conservé après la séance. '+btn('choose-open','Changer de mode','','plain')+'</p>'}`;
 }
 function journal(){
   if(!book(mem.selected))return '<h1>Mon suivi</h1><p>Choisis un wird pour ouvrir son carnet.</p>'+btn('tab','Voir les wirds','shelf','main');
   const b=selected(),now=today(),end=C.add(now,-logOffset*28),start=C.add(end,-27);
   const attempts=C.days(b.id,mem.profile,mem.entries,start,end);
   const open=attempts.filter(x=>x.day<now&&!x.entry?.done).reverse();
   const past=Object.entries(mem.entries).filter(([k,v])=>k.startsWith(b.id+':')&&k.split(':')[1]>=start&&k.split(':')[1]<=end&&v.done).sort((a,b)=>b[1].done-a[1].done);
   const list=view==='past'?past.map(([k,v])=>({day:k.split(':')[1],slot:k.split(':')[2],entry:v})):open;
   return `${title('Mon suivi',b.title)}<div class="wr-date">${btn('logpage',ic('prev'),'1','plain','Période précédente')}<b>${format(start,{day:'numeric',month:'short'})} – ${format(end,{day:'numeric',month:'short',year:'numeric'})}</b>${btn('logpage',ic('next'),'-1','plain','Période suivante',!logOffset)}</div>
     <div class="wr-block wr-copy"><b>${past.length} séance(s) terminée(s)</b><p>${mem.track?'Seules les dates depuis le choix du rythme sont proposées. À toi de décider des reprises selon tes indications.':'Suivi temporaire. Aucune séance ne sera conservée.'}</p>
       <div class="wr-switch">${btn('view','À reprendre · '+open.length,'open',view!=='past'?'is':'')}${btn('view','Terminées · '+past.length,'past',view==='past'?'is':'')}</div></div>
     <div class="wr-block">${list.map(x=>btn('history',`${ic(x.entry?.done?'done':'log',17)}<span class="wr-flex"><b>${format(x.day)}</b><small>${C.slotNames[x.slot]}${x.entry?.done?' · notée le '+new Date(x.entry.done).toLocaleDateString('fr-FR')+' à '+fmtHour(x.entry.done):x.entry?' · en cours':''}</small></span>${ic('right',17)}`,x.day+':'+x.slot,'entry')).join('')||'<p class="wr-copy">Aucune séance dans cette vue.</p>'}</div>
    <p class="wr-foot">La date choisie reste celle de ta séance, même si tu la termines après minuit. Les horaires sont des repères personnels.</p>
    ${btn('tab','Choisir un autre wird','shelf','line')}`;
 }
 function newSession(b,slot,target){
   const k=C.key(b.id,day,slot),s=mem.entries[k]||(!mem.track&&mem.current?.k===k&&!mem.current.s?.done?mem.current.s:undefined),steps=L.steps(b,day,slot,s?.target??target);
   C.need(!s||C.check(s,steps),'Cette version est différente. Retrouve la précédente.');
   sel={b,k,slot,steps,s:s||{...C.create(steps),target},day,t0:Date.now()};
   focus=false;mat=false;prep=0;
   if(s?.done)go('finish');else if(s||mem.skip)go('read');else go('prepare');
 }
 function preparation(){
   const data=[['water','Se préparer','Prends le temps de te purifier selon les indications que tu as reçues. Installe-toi dans un endroit calme.'],['qibla','S’orienter','Si ta pratique le prévoit et que tu le peux, tourne-toi vers la qibla. Laisse de côté les distractions.'],['intent','Poser son intention','Recueille-toi et formule ton intention de te rapprocher d’Allah. Suis les conseils de ton guide pour entrer dans le wird.']][prep];
   return `${back('home','Ma journée')}<div class="wr-prepare"><div class="wr-tag">${e(sel.b.title)} · ${prep+1} / 3</div>${art(data[0])}<h1>${data[1]}</h1><p>${data[2]}</p><div class="wr-dots">${[0,1,2].map(n=>btn('prep','',n,n===prep?'is':'','Préparation '+(n+1))).join('')}</div>
    ${btn('prep',prep===2?'Ouvrir ma séance':'Continuer',prep+1,'main wide')}${btn('prep','Aller directement au texte',3,'plain wide')}</div>
    <p class="wr-foot">Vérifie auprès de ton guide les conditions et l’autorisation requises. Tu peux toujours consulter un texte sans lancer de suivi.</p>`;
 }
 function folio(b,s){
   return `<div class="wr-folio" aria-label="Extrait du feuillet"><img alt="Page ${s.page} du recueil" src="${b.pages[s.page-1]}"></div>${btn('page',ic('book',17)+' Page '+s.page+' · Agrandir',s.page,'plain wide')}`;
 }
 function page(b,s){
   const p=pageNumber;
   return `<div class="wr-line">${btn('return',ic('back',17)+' Lecture','','plain')}<b>${p} / ${b.pages.length}</b>${btn('zoom','−',-50,'round','Réduire',zoom<=100)}${btn('zoom','+',50,'round','Agrandir',zoom>=350)}</div>
    <div class="wr-paper"><div class="wr-sheet"><img alt="Feuillet ${p}" src="${b.pages[p-1]}">${p===s.page?'<div class="wr-mark"></div>':''}</div></div>
    <div class="wr-line">${btn('sheet',ic('prev')+' Page',-1,'line','Page précédente',p===1)}${btn('sheet','Page '+ic('next'),1,'line','Page suivante',p>=b.pages.length)}</div><p class="wr-foot">${e(b.source)}</p>`;
 }
 const layers=t=>[['both','Les deux',t.ar&&t.ph],['ar','Arabe',t.ar],['ph','Phonétique',t.ph],['tr','Traduction',t.tr],['src','Feuillet',t.page]].filter(x=>x[2]);
 const layerOf=t=>{const k=layers(t);return k.some(([v])=>v===mem.layer)?mem.layer:k[0]?.[0]||'both'};
 function controls(t){
   const keys=layers(t),cur=layerOf(t);
   return `<div class="wr-font">${keys.length>1?`<div class="wr-tabs wr-layers" role="group" aria-label="Affichage du passage">${keys.map(([k,h])=>`<button type="button" class="wr-b${k===cur?' is':''}" data-w="layer" data-v="${k}" aria-pressed="${k===cur}">${h}</button>`).join('')}</div>`:'<span class="wr-flex"></span>'}<span class="wr-sizes">${btn('size','A−',-1,'line','Réduire les caractères',mem.scale===0)}${btn('size','A+',1,'line','Agrandir les caractères',mem.scale===4)}${btn('night',ic(mem.night?'sun':'moon',18),'','round','Changer de thème')}</span></div>`;
 }
 // A ring of beads: up to 100 per turn, like a krouss. Several turns when the count is larger.
 const ringSize=n=>n<=100?n:n%100===0?100:n%33===0?33:100;
 function ring(t,v){
   const B=ringSize(t.n),turns=Math.ceil(t.n/B),filled=v===t.n?B:v%B,turn=v===t.n?turns:Math.floor(v/B)+1;
   const R=84,r=Math.max(1.6,Math.min(7.5,Math.PI*R/B*.92));
   const beads=Array.from({length:B},(_,k)=>{const a=-Math.PI/2+2*Math.PI*k/B;return `<circle cx="${(100+R*Math.cos(a)).toFixed(1)}" cy="${(100+R*Math.sin(a)).toFixed(1)}" r="${r.toFixed(1)}" class="wr-bd${k<filled?' ok':''}${k===filled&&v<t.n?' here':''}"/>`}).join('');
   return {svg:`<svg class="wr-ring" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="70" class="wr-track-arc"/><circle cx="100" cy="100" r="70" class="wr-arc" pathLength="100" stroke-dasharray="${(v/t.n*100).toFixed(2)} 100" transform="rotate(-90 100 100)"/><circle cx="100" cy="100" r="${R}" class="wr-cord"/>${beads}</svg>`,turn:turns>1?`Tour ${turn} / ${turns}`:''};
 }
 function counter(t,v,blocked,full){
   const hint=blocked?'Lire la note d’abord':full?'Passage compté':t.external||t.n===1?'Touche quand c’est lu':'Touche pour compter';
   if(mem.counter==='beads'&&t.n>1){
     const x=ring(t,v);
     return `<div class="wr-counter wr-krouss">${btn('count',`${x.svg}<span class="wr-center"><span class="wr-count" aria-live="polite"><strong>${v}</strong> / ${t.n}</span><small class="wr-turn">${x.turn}</small><small>${hint}</small></span>`,'','wr-bead-hit '+(full?'ok':''),'Compter une lecture',blocked||full)}</div>`;
   }
   return `<div class="wr-counter">${btn('count',`<span class="wr-count" aria-live="polite"><strong>${v}</strong> / ${t.n}</span><small>${hint}</small>`,'','wr-hit '+(full?'ok':''),'Compter une lecture',blocked||full)}</div>
     <div class="wr-beads" aria-hidden="true">${Array.from({length:Math.min(t.n,25)},(_,k)=>'<i class="'+(k<Math.floor(v*Math.min(t.n,25)/t.n)?'ok':'')+'"></i>').join('')}</div>`;
 }
 function reader(){
   const {b,steps,s,slot,day:d,free}=sel,i=s.at,t=steps[i],j=i+1,v=s.counts[i],full=v===t.n,stats=C.summary(s,steps),blocked=t.warn&&!s.seen.includes(i);
   const layer=layerOf(t),src=layer==='src',show=k=>layer==='both'?k==='ar'||k==='ph':layer===k;
   const next=stats.all?'Vérifier la séance':j===steps.length?'Premier passage à finir':'Passage suivant';
   const pad=n=>String(n).padStart(2,'0');
   const here=sel.k+':'+i,enter=lastAt!==here;lastAt=here;
   return `<div class="wr-reader ${focus?'wr-focus':''}${mat?' wr-mat':''} wr-scale-${mem.scale}">${pattern('wr-star-r')}<div class="wr-rhead">
    ${mat?btn('mat',ic('back',18)+' Quitter','','line','Quitter le plein écran'):btn('leave',ic(free||!mem.track?'back':'pause'),'', 'round',free||!mem.track?'Quitter la lecture':'Mettre en pause')}
    <div class="wr-flex"><b>${e(b.wird||b.title)}</b><small>${free?'Lecture libre':b.wird&&b.wird!==b.title?e(b.title):mem.track?e(C.slotNames[slot])+' · '+e(timeLabel(d)):e(b.voie||b.group)}</small></div>
    ${mat?'':btn('about',ic('info',20),'','round','À propos de ce wird')}${btn('list',ic('list',19)+' '+pad(j)+'<i>/</i>'+pad(steps.length),'','line wr-index','Sommaire des passages')}</div>
    <div class="wr-track" aria-hidden="true">${steps.map((x,k)=>`<i class="${k===i?'here':!free&&s.counts[k]===x.n?'ok':''}"></i>`).join('')}</div>
    <div class="wr-flow" tabindex="0">
      ${!focus?controls(t):''}
      <article class="wr-text${enter?' wr-enter':''}">
      <div class="wr-caption"><span>${e(t.name)}</span><span>× ${t.n}</span></div>
      ${t.warn?`<div class="wr-note"><b>Points à vérifier</b><p>${e(t.warn)}</p>${t.page?btn('page','Voir le feuillet',t.page,'line'):''}${!free&&blocked?btn('ack','J’ai lu la note','','main'):''}</div>`:''}
      ${t.note?`<p class="wr-guidance">${e(t.note)}</p>`:''}
      ${t.external?'<small class="wr-external">À lire sur ton support</small>':''}
      ${show('ar')&&t.ar?`<p class="wr-ar" lang="ar" dir="rtl">${e(t.ar)}</p>`:''}
      ${show('ph')&&t.ph?`<p class="wr-ph" dir="auto">${e(t.ph)}</p>`:''}
      ${show('tr')&&t.tr?`<p class="wr-tr" dir="auto">${e(t.tr)}</p>`:''}
      ${src||(!t.ar&&!t.ph&&!t.tr&&t.page)?folio(b,t):t.page?btn('page',ic('book',16)+' Vérifier · p. '+t.page,t.page,'plain wide'):''}
      </article>
    </div>
    <div class="wr-base">
    ${free?`<div class="wr-line">${btn('goto',ic('prev')+' Précédent',i-1,'line','',i===0)}${btn('goto','Suivant '+ic('next'),i+1,'main','',j===steps.length)}</div>`:
    `${counter(t,v,blocked,full)}
     <div class="wr-dock">${btn('goto',ic('prev'),i-1,'round','Passage précédent',!i)}
       <span class="wr-tools">${btn('minus',ic('minus',18),'','round','Retirer une répétition',!v||blocked)}${btn('reset',ic('reset',18),'','round','Remettre ce passage à zéro',!v||blocked)}${btn('correct',ic('edit',18),'','round','Ajuster le compteur',blocked)}<button type="button" class="wr-b round${mem.touch?' is':''}" data-w="toggle" data-v="touch" aria-pressed="${mem.touch}" aria-label="Vibration">${ic('vibrate',18)}</button>${mat?'':btn('mat',ic('expand',18),'','round','Plein écran, lisible de loin')}</span>
       ${btn('next',ic('next'),'',full?'round main':'round','Passage suivant',!full)}
     </div>`}
    </div></div>`;
 }
function contents(){
   const {steps,s,free}=sel;
   return `${btn('return',ic('back')+' Revenir au texte','','plain')}${title(sel.b.title,'Passages')}
   <div class="wr-block">${steps.map((t,i)=>btn('goto',`<span class="wr-emblem">${!free&&s.counts[i]===t.n?ic('done'):i+1}</span><span class="wr-flex"><b>${e(t.name)}</b><small>${t.page?'p. '+t.page+' · ':''}${t.warn?'à vérifier · ':''}${free?'× '+t.n:s.counts[i]+' / '+t.n}</small></span>${ic('right')}`,i,'entry '+(s.at===i?'current':''))).join('')}</div>`;
 }
 const setting=(k,h,p)=>btn('toggle',`<span class="wr-flex"><b>${e(h)}</b><small>${e(p)}</small></span><strong>${mem[k]?'Oui':'Non'}</strong>`,k,'entry '+(mem[k]?'current':''));
 function settings(){
   return `${back(previous,'Retour')}${title('Sur cet appareil','Mes préférences')}<div class="wr-block">
    ${setting('night','Lecture de nuit','Fond sombre et texte ivoire.')}
    ${btn('choose-open',`<span class="wr-flex"><b>Mode de suivi</b><small>${({read:'Lire seulement',device:'Suivre sur cet appareil',account:'Suivre sur tous mes appareils'})[followed()]}</small></span>${ic('right',17)}`,'','entry')}
    <div class="wr-b entry"><span class="wr-flex"><b>Façon de compter</b><small>Chapelet de grains ou grand compteur.</small></span><span class="wr-switch">${btn('counter','Chapelet','beads',mem.counter==='beads'?'is':'')}${btn('counter','Compteur','number',mem.counter!=='beads'?'is':'')}</span></div>
    ${setting('skip','Entrer directement','Sans les trois écrans de préparation avant la séance.')}
    ${setting('touch','Retour tactile','Une vibration légère si ton appareil le permet.')}
    ${location.origin==='https://appassets.androidplatform.net'?setting('volume','Compter avec les touches de volume','Android · pendant la lecture, chaque appui compte une répétition. Désactivé, les touches règlent le son.'):''}
    ${navigator.wakeLock?setting('awake','Écran allumé','Uniquement pendant la lecture, si le système l’autorise.'):''}
    </div>
    ${mem.track?`<div class="wr-block wr-copy"><label>Objectif de régularité <small>Facultatif · désactivé par défaut</small><select id="wr-goal">${options({0:'Aucun objectif',1:'1 jour par semaine',2:'2 jours par semaine',3:'3 jours par semaine',4:'4 jours par semaine',5:'5 jours par semaine',6:'6 jours par semaine',7:'Chaque jour'},String(mem.goal))}</select></label></div>`:''}<p>Le suivi reste privé. Aucun enregistrement du microphone, aucune publication. Le passage en lecture seule efface l’historique de cet appareil après confirmation. Les textes sont conservés.</p>
    <p>Sur clavier, utilise la barre d’espace pour compter, la flèche gauche pour revenir et la flèche droite pour avancer après le dernier compte.</p>
    ${mem.track?btn('erase','Effacer mon suivi sur cet appareil','','danger'):''}`;
 }
 /* Créer un wird : un nom, des passages (texte et nombre de répétitions), un rythme. Le reste est facultatif. */
 const pasVide=()=>({n:'1',name:'',ar:'',ph:'',tr:''});
 const ecrit=t=>!!(t.ar||t.ph||t.tr||t.name);
 const entame=()=>!!draft&&!!(draft.title||draft.steps?.some(ecrit));
 // Le brouillon reste sur l'appareil tant que le wird n'est pas enregistré : quitter l'écran ne coûte rien.
 function garder(){try{entame()?localStorage.setItem(draftKey,JSON.stringify(draft)):localStorage.removeItem(draftKey)}catch{}}
 function reprendre(){
   try{
     const x=JSON.parse(localStorage.getItem(draftKey)||'null'),mot=(v,n)=>typeof v==='string'?v.slice(0,n):'';
     if(!x||typeof x!=='object'||!Array.isArray(x.steps))return null;
     return {title:mot(x.title,100),group:mot(x.group,110),source:mot(x.source,400),time:mot(x.time,850),mode:mot(x.mode,12),clone:x.clone===true,
       steps:x.steps.slice(0,200).filter(t=>t&&typeof t==='object').map(t=>({n:mot(t.n,5),name:mot(t.name,100),ar:mot(t.ar,4400),ph:mot(t.ph,4400),tr:mot(t.tr,4400)}))};
   }catch{return null}
 }
 function ebauche(){
   draft||={};
   if(!Object.hasOwn(C.modes,draft.mode)||draft.mode==='week')draft.mode='pair';
   if(!Array.isArray(draft.steps)||!draft.steps.length)draft.steps=[pasVide()];
   return draft;
 }
 function passage(t,i,n){
   const no=i+1;
   return `<div class="wr-pas" data-i="${i}"><div class="wr-pas-tete"><span class="wr-pas-no" aria-hidden="true">${no}</span><b>Passage ${no}</b>${n>1?btn('pas-haut',ic('up',18),i,'round mini','Monter le passage '+no,!i)+btn('pas-bas',ic('down',18),i,'round mini','Descendre le passage '+no,i===n-1)+btn('pas-retire',ic('trash',18),i,'round mini','Retirer le passage '+no):''}</div>
     <textarea class="wr-pas-ar" dir="auto" rows="3" maxlength="4400" aria-label="Texte du passage ${no}" placeholder="Texte à lire">${e(t.ar)}</textarea>
     <div class="wr-pas-fois"><span id="wr-fois-${i}">Répétitions</span><span class="wr-pas-compte">${btn('pas-moins',ic('minus',18),i,'round','Une répétition de moins, passage '+no)}<input class="wr-pas-n" inputmode="numeric" type="number" min="1" max="10000" value="${e(t.n)}" aria-labelledby="wr-fois-${i}">${btn('pas-plus',ic('add',18),i,'round','Une répétition de plus, passage '+no)}</span></div>
     <details class="wr-pas-plus"${t.name||t.ph||t.tr?' open':''}><summary>Intitulé, phonétique, traduction</summary>
      <label>Intitulé <small>Facultatif</small><input class="wr-pas-nom" maxlength="100" value="${e(t.name)}" placeholder="Passage ${no}"></label>
      <label>Phonétique <small>Facultative</small><textarea class="wr-pas-ph" dir="auto" rows="2" maxlength="4400">${e(t.ph)}</textarea></label>
      <label>Traduction <small>Facultative</small><textarea class="wr-pas-tr" rows="2" maxlength="4400">${e(t.tr)}</textarea></label></details></div>`;
 }
 function editor(){
   const x=ebauche(),n=x.steps.length,rythmes=Object.entries(C.modes).filter(([k])=>k!=='week');
   return `<div class="wr-hero wr-creer">${pattern('wr-star-c')}<div><div class="wr-tag">Créer</div><h1>Ton wird, passage par passage</h1><p>Il reste privé, sur cet appareil, et se lit hors connexion.</p></div><span class="wr-plume" aria-hidden="true">${ic('edit',34)}</span></div>
     <label class="wr-nom">Nom du wird<input id="wr-title" maxlength="100" value="${e(x.title)}" placeholder="Par exemple : Wird du matin" autocomplete="off"></label>
     <h3>Passages</h3>
     <div class="wr-pas-liste">${x.steps.map((t,i)=>passage(t,i,n)).join('')}</div>
     ${n<200?btn('pas-ajoute',ic('add',18)+' Ajouter un passage','','line wide ajout'):''}
     <details class="wr-plusieurs"><summary>Coller plusieurs lignes</summary><small>Une ligne par passage : Nombre | Intitulé | Texte | Phonétique | Traduction. Les deux dernières colonnes sont facultatives ; les tabulations d’un tableur conviennent aussi.</small>
      <textarea dir="auto" rows="4" id="wr-lines" aria-label="Lignes à ajouter" placeholder="3 | Ouverture | Texte à lire"></textarea>${btn('pas-colle','Ajouter ces lignes','','line wide')}</details>
     <h3>Rythme</h3><div class="wr-chips wr-rythmes" role="group" aria-label="Rythme">${rythmes.map(([k,v])=>`<button type="button" class="wr-chip${x.mode===k?' is':''}" data-w="rythme" data-v="${k}" aria-pressed="${x.mode===k}">${e(v)}</button>`).join('')}</div>
     <details class="wr-origine"${x.group||x.source||x.time?' open':''}><summary>Origine du texte <small>Facultatif</small></summary>
      <label>Voie ou recueil<input id="wr-group" list="wr-groups" maxlength="110" value="${e(x.group)}" placeholder="Mes carnets"></label>
      <datalist id="wr-groups">${L.groups.map(g=>'<option value="'+e(g)+'"></option>').join('')}</datalist>
      <label>Source <small>Le livre, ou la personne auprès de qui le vérifier</small><input id="wr-source" maxlength="400" value="${e(x.source)}" placeholder="Saisi sur cet appareil"></label>
      <label>Quand le lire <small>Facultatif</small><input id="wr-time" maxlength="850" value="${e(x.time)}"></label></details>
     ${x.clone?'<div class="wr-note">Copie du texte seul. Les fac-similés, les alertes et le suivi ne sont pas repris. Vérifie chaque passage avant de le conserver.</div>':''}
     ${btn('draft','Vérifier mon wird '+ic('next',16),'','gold wide creer')}
     ${btn('pas-vide','Effacer ce brouillon','','plain wide'+(entame()?'':' absent'))}
     <div class="wr-recu"><div><b>Tu as reçu un wird ?</b><small>Un fichier TURÂTH, reçu en privé.</small></div>${importer()}</div>`;
 }
 function confirmImport(){
   const mien=!!stage.mien;
   return `${back(stage.from,mien?'Modifier':'Retour')}${title('Aperçu privé',mien?'Vérifier mon wird':stage.list.length>1?'Vérifier les carnets':'Vérifier le carnet')}
    ${stage.list.map(b=>`<div class="wr-block wr-copy"><b>${e(b.title)}</b><p>${e(b.group)} · ${badge(b)}${mien?' · '+e(C.modes[b.modes[0]]):''}${b.pages.length?' · '+b.pages.length+' p.':''}</p>
    <small>${e(b.source)}</small>${book(b.id)?'<p>Déjà présent · conservé tel quel</p>':''}
    <details${mien?' open':''}><summary>Passages et nombres</summary>${b.steps.map((t,i)=>`<div class="wr-inspect"><b>${i+1}. ${e(t.name)} · × ${t.n}</b>${t.warn?'<p>'+e(t.warn)+'</p>':''}<p dir="auto">${e(t.ar)}</p><p dir="auto">${e(t.ph)}</p>${t.tr?'<p>'+e(t.tr)+'</p>':''}</div>`).join('')}</details></div>`).join('')}
    <p>${mien?'Relis chaque passage et son nombre. Une fois enregistré, un wird ne change plus : pour le corriger, on le duplique.':'Aucune édition ne sera remplacée. Vérifie les indications avec ton exemplaire.'}</p>
    ${btn('install',stage.list.every(b=>book(b.id))?'Ouvrir le carnet':'Enregistrer et ouvrir','','main wide')}${btn('exportStage','Sauvegarder le fichier JSON','','plain wide')}`;
 }
 function render(){
   const b=book(infoId);
   switch(tab){
   case 'choose':return choose();
   case 'shelf':return shelf();
   case 'info':return about(b);
   case 'home':return home();
   case 'edit':return editor();
   case 'log':return journal();
   case 'settings':return settings();
   case 'list':return contents();
   case 'import':return confirmImport();
   case 'page':return page(sel.b,sel.steps[sel.s.at]);
   case 'prepare':return preparation();
   case 'read':return reader();
   case 'target':return `${back('home','Ma journée')}${title('Ḥaḍra du vendredi','Quel cadre ?')}<p>Indique ce que tu as reçu pour cette séance. Ce choix sera conservé avec le compteur.</p>
     <h3>En groupe</h3>${btn('target','800 lectures',800,'line')} ${btn('target','1 000 lectures',1000,'line')}<h3>Individuel</h3><label>De 1 200 à 1 600 selon les indications reçues<input inputmode="numeric" id="wr-target" type="number" min="1200" max="1600"></label>${btn('target','Continuer','','main wide')}`;
   case 'adjust':return `${btn('return',ic('back')+' Revenir','','plain')}${title('Correction',sel.steps[sel.s.at].name)}<p>Indique uniquement les lectures déjà effectuées, par exemple avec un chapelet.</p>
       <label>Nombre déjà lu sur ${sel.steps[sel.s.at].n}<input inputmode="numeric" id="wr-adjust" type="number" min="0" max="${sel.steps[sel.s.at].n}" value="${sel.s.counts[sel.s.at]}"></label>${btn('apply','Appliquer la correction','','main wide')}`;
   case 'review':case 'finish':{
     const s=sel.s,stats=C.summary(s,sel.steps),done=!!s.done;
     const mins=done&&sel.t0&&s.done>=sel.t0?Math.max(1,Math.round((s.done-sel.t0)/60000)):0;
     return `<div class="wr-prepare wr-finale${done?' is':''}">${pattern('wr-star-f')}${seal8()}<div class="wr-tag">${e(sel.b.wird||sel.b.title)}${mem.track?' · '+e(C.slotNames[sel.slot]):''}</div>
      <h1>${done?'Séance terminée':'Terminer la séance ?'}</h1>
      <p>${e(format(sel.day))}${done?' · '+(mins?mins+' min':'notée à '+fmtHour(s.done)):''}</p>
      <div class="wr-block wr-copy"><b>${stats.done} / ${stats.total} passages parcourus</b><p>${done?(mem.track&&persistent?'Ta séance est conservée sur cet appareil.':'Le suivi de cette séance est temporaire.'):'Vérifie ton parcours avant de le noter dans ton carnet.'}</p></div>
      ${done?(mem.track?btn('tab','Revenir à ma journée','home','main wide'):btn('tab','Revenir aux wirds','shelf','main wide'))+btn('reopen','Rouvrir pour corriger','','plain wide'):btn('finish','Confirmer la fin','','main wide')+btn('list','Revoir les passages','','plain wide')}</div>`;
   }
   default:return shelf();
   }
 }
 // Plein écran : le plus grand texte qui tient en entier, lisible posé au sol.
 // The text grows to use the screen; A− / A+ set how far it may grow outside full screen.
 function fitMat(){
   const flow=root?.querySelector('.wr-reader .wr-flow'),text=flow?.querySelector('.wr-text');if(!text)return;
   const set=m=>{text.style.setProperty('--ar',m+'px');text.style.setProperty('--ph',Math.max(16,Math.min(44,m*.46))+'px')};
   let lo=mat?20:18,hi=mat?Math.max(40,Math.min(160,innerWidth/3.5)):Math.max(26,Math.min(innerWidth/5.5,34+10*mem.scale));
   for(let k=0;k<10;k++){const m=(lo+hi)/2;set(m);if(flow.scrollHeight<=flow.clientHeight+1&&text.scrollWidth<=text.clientWidth+2)lo=m;else hi=m}
   set(Math.floor(lo));
 }
 // Appelé par l’application Android pour une touche de volume. Vrai si la touche a compté.
 window.turathVolumeKey=repeat=>{
   if(!mem.volume||tab!=='read'||!root?.isConnected)return false;
   const hit=root.querySelector('[data-w="count"]');
   if(!repeat&&hit&&!hit.disabled)hit.click();
   return true;
 };
 function tint(){root?.querySelectorAll('[data-h]').forEach(x=>x.style.setProperty('--vh',x.dataset.h))}
 function paint(keepScroll=false){
   if(!root?.isConnected)return;
   const offset=keepScroll?$('.wr-flow')?.scrollTop||0:0,was=keepScroll?$('.wr-body')?.scrollTop||0:0;
   const read=tab==='read',main=['home','log','shelf','edit'].includes(tab);
   root.className='wr'+(mem.night?' night':'')+(read?' reading':'');
   root.innerHTML=`<div class="wr-frame">${read?'':toolbar()}${message()}<div class="wr-body">${render()}</div>${main?nav():''}</div>`;
   $('.wr-body').scrollTop=was;tint();
   if(read){
     $('.wr-flow').scrollTop=offset;
     const s=sel.steps[sel.s.at],f=$('.wr-folio');
     if(f){
       f.style.aspectRatio='1 / '+((s.bottom-s.top)/10000*1.4145);
       f.firstElementChild.style.transform='translateY(-'+s.top/100+'%)';
     }
     keep();
     fitMat();addEventListener('resize',fitMat);
   }else{release();removeEventListener('resize',fitMat)}
   if(tab==='page'){
     const p=$('.wr-sheet'),m=$('.wr-mark');
     p.style.width=zoom+'%';
     if(m){
       const s=sel.steps[sel.s.at];
       m.style.top=s.top/100+'%';m.style.height=(s.bottom-s.top)/100+'%';
       requestAnimationFrame(()=>{if(m.isConnected)$('.wr-paper').scrollTop=Math.max(0,m.offsetTop-40)});
     }
   }
   if(notice){alertUser(notice);notice=''}
 }
 // La touche Retour fait ce que fait la flèche de l'écran : on ne quitte les wirds que depuis leurs quatre onglets.
 let profond=false,pasW=null;
 function suivre(){
   if(standalone||typeof pasDeFeuille!=='function')return;
   pasW||=pasDeFeuille('wird',{get open(){return profond&&!!root?.isConnected},close(){profond=false;(root.querySelector('.wr-body :is([data-w="back"],[data-w="return"],[data-w="leave"])')||root.querySelector('.wr-body [data-w="mat"]'))?.click();suivre()}});
   const fond=!['home','log','shelf','edit'].includes(tab);
   if(fond&&!profond){profond=true;pasW.prendre()}else if(!fond&&profond){profond=false;pasW.rendre()}
 }
 function go(k){tab=k;paint();suivre()}
 async function importFile(file){
   const gen=token;
   C.need(file.size<=8*1024*1024,'Ce fichier dépasse 8 Mio.');
   const list=await C.unpack(await file.text());
   if(gen!==token||!root?.isConnected)return;
   if(tab==='edit')collect();
   stage={list,from:tab};go('import');
 }
 function record(action,v){
   const s=C.change(sel.s,sel.steps,action,v);
   sel.s=s;tenir();
 }
 // La place se garde à chaque compte, pas seulement par la flèche : le bouton Retour ou l'application fermée ne la perdent pas.
 function tenir(){if(sel.free)return;mem.entries[sel.k]=sel.s;if(!mem.track&&!sel.s.done)mem.current={id:sel.b.id,k:sel.k,day:sel.day,s:sel.s};save()}
 async function exportRecords(entries){
   const raw=JSON.stringify(await C.pack(entries));
   if(!standalone&&window.TurathSave){window.TurathSave.postMessage(raw);return}
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   a.href=url;a.download='TURATH-wirds.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
 }
 function collect(){
   if(!$('#wr-title'))return;
   const value=k=>$('#wr-'+k).value.trim(),lu=(c,k)=>c.querySelector('.wr-pas-'+k).value.trim();
   draft={title:value('title'),group:value('group'),source:value('source'),mode:ebauche().mode,time:value('time'),clone:draft.clone,
     steps:[...root.querySelectorAll('.wr-pas')].map(c=>({n:lu(c,'n'),name:lu(c,'nom'),ar:lu(c,'ar'),ph:lu(c,'ph'),tr:lu(c,'tr')}))};
   garder();$('[data-w="pas-vide"]')?.classList.toggle('absent',!entame());
 }
 // Une faute dans l'écran « Créer » : le champ en cause reçoit le curseur, le message s'affiche en haut.
 function exiger(ok,why,champ){if(!ok){root.querySelector(champ)?.focus();throw Error(why)}}
 // Après un geste sur la liste des passages : on redessine sans bouger, et le curseur va où le geste mène.
 function passages(vers){garder();paint(true);const x=vers&&root.querySelector(vers);if(x){x.focus({preventScroll:true});x.scrollIntoView({block:'nearest'})}}
 function stepCount(action){
   const before=sel.s,idx=before.at;
   if(action==='inc'&&before.counts[idx]>=sel.steps[idx].n)return;
   record(action);
   const v=sel.s.counts[idx],n=sel.steps[idx].n;
   if(mem.touch&&action==='inc')try{navigator.vibrate?.(v===n?[25,50,35]:12)}catch{}
   if(action==='inc'){const h=$('[data-w=count]');if(h){h.classList.remove('wr-pulse');void h.offsetWidth;h.classList.add('wr-pulse')}}
   if(v===n||before.counts[idx]===n){
     paint(true);
     if(action==='inc'&&v===n){const k=sel.k;setTimeout(()=>{if(tab==='read'&&sel?.k===k&&!sel.free&&sel.s.at===idx&&sel.s.counts[idx]===n)run('next').catch(x=>alertUser(x.message))},650)}
     return;
   }
   $('.wr-count strong').textContent=v;
   for(const k of ['minus','reset'])if($('[data-w='+k+']'))$('[data-w='+k+']').disabled=!v;
   const svg=$('.wr-ring');
   if(svg){
     const t=sel.steps[idx],x=ring(t,v),beads=svg.querySelectorAll('circle.wr-bd'),B=beads.length,filled=v%B;
     for(let j=0;j<B;j++){beads[j].classList.toggle('ok',j<filled);beads[j].classList.toggle('here',j===filled)}
     svg.querySelector('.wr-arc')?.setAttribute('stroke-dasharray',(v/n*100).toFixed(2)+' 100');
     $('.wr-turn').textContent=x.turn;
   }else{
     const beads=$('.wr-beads')?.children||[];
     for(let j=0;j<beads.length;j++)beads[j].classList.toggle('ok',j<Math.floor(v*beads.length/n));
   }
 }
 let changing=false;
 async function run(a,v){
   if(changing||!root?.isConnected)return;
   if(tab==='edit'){collect();const x=$('.wr-error');if(x)x.textContent=''}
   if(a==='tab'||a==='back'){
     if(a==='tab'&&v==='home')day=today();
     if(v==='shelf')search='';
     if(v==='log'){view='open';logOffset=0}
     if(v==='home'&&(!book(mem.selected)||!mem.track))return go('shelf');
     return go(v);
   }
   const b=selected();
   switch(a){
   case 'choose':{
     C.need(['read','device','account'].includes(v));
     if(v==='read'&&mem.track&&Object.keys(mem.entries).length&&!confirm('Passer en lecture seule efface les compteurs et les dates enregistrés sur cet appareil. Continuer ?'))return;
     mem.track=v!=='read';mem.sync=v==='account';mem.chosen=true;
     if(!mem.track)mem.entries={};
     save();day=today();
     return go(book(mem.selected)?'home':'shelf');
   }
   case 'choose-open':previous=tab==='settings'?previous:tab;go('choose');break;
   case 'version':day=today();activate(book(v));if(tab==='info'){infoId=v;paint()}else go(mem.track?'home':'shelf');break;
   case 'layer':mem.layer=v;save();paint(true);break;
   case 'counter':mem.counter=v==='beads'?'beads':'number';save();paint(true);break;
   case 'reset':
     if(!confirm('Remettre le compteur de ce passage à zéro ?'))return;
     record('adjust',0);paint(true);break;
   case 'sync':{
     // Hand the snapshot to the Tawfeex screen of the Android app. The link needs this tap.
     const snap=JSON.stringify({selected:mem.selected,profile:mem.profile,entries:mem.entries});
     C.need(snap.length<900000,'Ton suivi dépasse la taille synchronisable. Efface les séances anciennes.');
     if(window.TurathWeb){
       // Sur l'iPhone et dans le navigateur, Tawfeex est à la même adresse : le suivi lui est confié pour l'aller-retour, dans cet onglet seulement.
       try{sessionStorage.setItem('turath.wird.envoi',snap)}catch{C.need(false,'Ton suivi n’a pas pu partir. Libère un peu de place, puis réessaie.')}
       location.href='./tawfeex/index.html#wirds';
     }else location.href='/actions/wird-sync?s='+encodeURIComponent(snap);
     break;
   }
   case 'night':mem.night=!mem.night;save();paint(true);break;
   case 'settings':if(tab==='settings')return go(previous);previous=tab;go('settings');break;
   case 'toggle':
     if(v==='track'&&mem.track){if(!confirm('Désactiver le suivi et effacer tous les compteurs et les dates enregistrés ? Les carnets resteront disponibles.'))return;mem.entries={};mem.profile={};if(book(mem.selected))activate(b)}
     mem[v]=!mem[v];save();paint(true);break;
   case 'erase':
     if(confirm('Effacer les séances, les dates et les compteurs de tous les wirds sur cet appareil ?')){
       mem.profile={};mem.entries={};sel=null;if(book(mem.selected))activate(b);save();go('home')
     }break;
   case 'date':day=v;go('home');break;
   case 'moveDay':day=C.add(day,+v);go('home');break;
   case 'history':{const [d,z]=v.split(':');day=d;return run('begin',z)}
   case 'logpage':logOffset+=+v;paint();break;
   case 'view':view=v;paint();break;
   case 'info':infoId=v;aboutFrom='';go('info');break;
   case 'resume':{const x=book(v);C.need(x&&mem.current?.id===v,'Séance introuvable.');day=today();activate(x,x.modes.includes(mode(x,day))?mode(x,day):x.modes[0]);newSession(x,mem.current.k.split(':')[2]);break}
   case 'about':infoId=sel.b.id;aboutFrom='read';go('info');break;
   case 'start':{
     // Straight into the text. Rhythm and slots only matter to readers who follow their sessions.
     const x=book(v);C.need(x,'Wird introuvable.');day=today();
     activate(x,x.modes.includes(mode(x,day))?mode(x,day):x.modes[0]);
     const all=mem.track?schedule(x):[],slot=all.find(z=>!entry(x,day,z)?.done)||all[0]||'daily';
     if(!mem.track)delete mem.entries[C.key(x.id,day,slot)];
     aboutFrom='';newSession(x,slot);break;
   }
   case 'voie':voie=v;$('#wr-items').innerHTML=libraryList();tint();root.querySelectorAll('.wr-chip').forEach(c=>{const on=c.dataset.v===v;c.classList.toggle('is',on);c.setAttribute('aria-pressed',on)});break;
   case 'catalog':{
     // The Android app (or the web edition) fetches the published catalogue after this tap; nothing about the reader is sent.
     const web=webCatalog();
     C.need(android()||web,'Le catalogue se reçoit dans l’application Android TURÂTH.');
     const ticket=fetching=Date.now();paint();
     setTimeout(()=>{if(fetching===ticket){fetching=0;notice='Le catalogue ne répond pas. Vérifie la connexion puis réessaie.';paint()}},60000);
     if(web)web();else location.href='/actions/wird-catalog';
     break;
   }
   case 'copy':{
     const x=book(infoId);
     C.need(!x.steps.some(t=>t.warn||!(t.ar||t.ph)),'Pour préserver les réserves de cette édition, crée une nouvelle transcription depuis la source.');
     if(entame()&&!confirm('Un brouillon est en cours dans « Créer ». Le remplacer par une copie de ce wird ?'))return;
     draft={title:x.title+' · copie',group:x.group,source:x.source,mode:x.modes[0],time:x.time,steps:x.steps.map((t,i)=>({n:String(t.n),name:t.name==='Passage '+(i+1)?'':t.name,ar:t.ar,ph:t.ph,tr:t.tr||''})),clone:true};garder();go('edit');break;
   }
   case 'rythme':
     C.need(Object.hasOwn(C.modes,v)&&v!=='week');draft.mode=v;garder();
     root.querySelectorAll('.wr-rythmes .wr-chip').forEach(c=>{const on=c.dataset.v===v;c.classList.toggle('is',on);c.setAttribute('aria-pressed',on)});break;
   case 'pas-moins':case 'pas-plus':{
     const f=root.querySelectorAll('.wr-pas-n')[+v],n=parseInt(f.value,10);
     f.value=n>0?Math.max(1,Math.min(10000,n+(a==='pas-plus'?1:-1))):1;collect();break;
   }
   case 'pas-ajoute':
     C.need(draft.steps.length<200,'Un wird compte 200 passages au plus.');
     draft.steps.push(pasVide());passages('.wr-pas:last-child .wr-pas-ar');break;
   case 'pas-retire':{
     const i=+v,t=draft.steps[i];
     if((t.ar||t.ph||t.tr||t.name)&&!confirm('Retirer le passage '+(i+1)+' et son texte ?'))return;
     draft.steps.splice(i,1);passages('.wr-pas:nth-child('+Math.min(i+1,draft.steps.length)+') .wr-pas-ar');break;
   }
   case 'pas-haut':case 'pas-bas':{
     const i=+v,j=i+(a==='pas-bas'?1:-1);
     if(j<0||j>=draft.steps.length)return;
     [draft.steps[i],draft.steps[j]]=[draft.steps[j],draft.steps[i]];
     passages('.wr-pas:nth-child('+(j+1)+') [data-w="'+(j&&j<draft.steps.length-1?a:a==='pas-bas'?'pas-haut':'pas-bas')+'"]');break;
   }
   case 'pas-colle':{
     const lus=C.parse($('#wr-lines').value.replace(/\t/g,'|')).map(t=>({n:String(t.n),name:t.name,ar:t.ar,ph:t.ph,tr:t.tr||''}));
     const garde=draft.steps.filter(ecrit);
     C.need(garde.length+lus.length<=200,'Un wird compte 200 passages au plus.');
     draft.steps=[...garde,...lus];passages('.wr-pas:nth-child('+(garde.length+1)+') .wr-pas-ar');break;
   }
   case 'pas-vide':
     if(!confirm('Effacer le nom et tous les passages de ce brouillon ?'))return;
     draft=null;garder();paint();break;
   case 'draft':{
     // Les cartes laissées vides ne comptent pas ; sans intitulé, un passage porte son numéro.
     // Les marques invisibles de sens d'écriture, venues d'un copier-coller, sont retirées : l'affichage suit déjà le texte.
     const net=v=>v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim(),ecrits=draft.steps.filter(ecrit),nom=net(draft.title);
     exiger(nom,'Donne un nom à ton wird.','#wr-title');
     exiger(ecrits.length,'Écris le texte d’au moins un passage.','.wr-pas-ar');
     const steps=ecrits.map((t,i)=>{
       const no=draft.steps.indexOf(t)+1,carte='.wr-pas:nth-child('+no+') ',r={name:net(t.name)||'Passage '+(i+1),n:+t.n,ar:net(t.ar),ph:net(t.ph)},tr=net(t.tr);
       exiger(r.ar||r.ph,'Passage '+no+' : écris le texte à lire.',carte+'.wr-pas-ar');
       exiger(/^[1-9]\d{0,4}$/.test(t.n)&&r.n<=10000,'Passage '+no+' : le nombre de répétitions va de 1 à 10 000.',carte+'.wr-pas-n');
       if(tr)r.tr=tr;return r;
     });
     const x={title:nom,group:net(draft.group)||'Mes carnets',source:net(draft.source)||'Saisi sur cet appareil',time:net(draft.time),modes:[draft.mode],steps};
     stage={list:await C.unpack(JSON.stringify(await C.pack([x]))),from:'edit',mien:true};go('import');break;
   }
   case 'install':{
     const added=stage.list.filter(x=>!book(x.id)),chosen=stage.list[0];changing=true;
     try{
       if(added.length){C.need(available,'Stockage indisponible. Sauvegarde le fichier JSON pour le rouvrir dans une autre fenêtre.');
         await transaction('readwrite',s=>{for(const x of added)s.put(x)});
         books.unshift(...added);
       }
       activate(chosen);if(stage.mien){draft=null;garder()}stage=null;day=today();
       if(mem.track)go('home');else{infoId=chosen.id;aboutFrom='';go('info')}
     }finally{changing=false}
     break;
   }
   case 'export':await exportRecords([book(v)]);break;
   case 'exportStage':await exportRecords(stage.list);break;
   case 'remove':{
     const x=book(infoId);
     if(!x.private||x.bundled||!confirm('Retirer cette édition et ses séances de cet appareil ? Conserve le fichier d’origine.'))return;
     await transaction('readwrite',s=>s.delete(x.id));
     books=books.filter(y=>y.id!==x.id);delete mem.profile[x.id];
     for(const k of Object.keys(mem.entries))if(k.startsWith(x.id+':'))delete mem.entries[k];
     if(mem.selected===x.id)mem.selected='';save();go('shelf');break;
   }
   case 'use':day=today();activate(book(infoId),v);go('home');break;
   case 'preview':case 'browse':{
     const x=book(a==='preview'?infoId:v);
     const steps=x.choices?x.steps.map(t=>t.variable?{...t,n:1,note:'Nombre à choisir selon ta transmission en ouvrant la séance.',external:true}:t):x.steps;
     sel={b:x,steps,s:C.create(steps),free:true,day};returnTab=tab;focus=false;go('read');break;
   }
   case 'begin':
     if(b.choices&&!entry(b,day,v)){preview=v;return go('target')}
     newSession(b,v);break;
   case 'target':{
     const n=+(v||$('#wr-target').value);
     C.need(v||n>=1200&&n<=1600,'Indique un nombre individuel entre 1 200 et 1 600.');newSession(b,preview,n);break;
   }
   case 'prep':prep=+v;if(prep>=3)go('read');else paint();break;
   case 'leave':tenir();go(sel.free?returnTab:mem.track?'home':'shelf');break;
   case 'ack':record('ack');paint();break;
   case 'size':mem.scale=Math.max(0,Math.min(4,mem.scale+(+v)));save();paint(true);break;
   case 'focus':focus=!focus;paint(true);break;
   case 'mat':mat=!mat;focus=mat;if(!mat&&!mem.awake)release();paint(true);break;
   case 'page':zoom=100;pageNumber=+v;go('page');break;
   case 'sheet':pageNumber+=+v;zoom=100;paint();break;
   case 'zoom':zoom+=+v;paint();break;
   case 'list':go('list');break;
   case 'goto':record('goto',+v);go('read');break;
   case 'return':go('read');break;
   case 'count':stepCount('inc');break;
   case 'minus':stepCount('dec');break;
   case 'correct':go('adjust');break;
   case 'apply':{
     const x=$('#wr-adjust').value;
     C.need(/^\d+$/.test(x),'Indique un nombre entier positif ou nul.');
     record('adjust',+x);go('read');break;
   }
   case 'next':{
     const x=C.summary(sel.s,sel.steps);
     if(x.all)return go('review');
     if(sel.s.at===sel.steps.length-1)record('goto',x.first);else record('next');
     paint();break;
   }
   case 'finish':record('finish');if(mem.current?.k===sel.k){delete mem.current;save()}go('finish');break;
   case 'reopen':if(confirm('Rouvrir cette séance pour la corriger ?')){record('reopen');go('read')}break;
   }
 }
 if(typeof document!=='undefined'){
   document.addEventListener('keydown',ev=>{
     if(!root?.isConnected||tab!=='read'||ev.altKey||ev.ctrlKey||ev.metaKey||ev.repeat||ev.target.closest('input,textarea,select,button,a'))return;
     const cmd=({' ':'count',ArrowRight:sel.free?'goto:last-of-type':'next',ArrowLeft:'goto',Escape:'leave'})[ev.key];
     if(!cmd)return;
     const b=cmd.startsWith('goto')?$(`[data-w="goto"][data-v="${sel.s.at+(ev.key==='ArrowRight'?1:-1)}"]`):$(`[data-w="${cmd}"]`);
     if(b&&!b.disabled){ev.preventDefault();b.click()}
   });
   document.addEventListener('visibilitychange',()=>{if(document.hidden)release();else if(root?.isConnected){keep();if(tab==='home'&&day!==today())paint()}});
   window.addEventListener('pagehide',release);
 }
 /* Un carnet venu d'ailleurs (compte Tawfeex ou sauvegarde) : références, dates et compteurs, rien d'autre. */
 const ID=/^(p-[a-f0-9]{32}|lazim|wazifa|hadra|dailyq|tawhibat|ghazali|ibn)$/;
 function valide(x){
   if(!x||typeof x!=='object'||typeof x.selected!=='string'||!x.profile||!x.entries||typeof x.profile!=='object'||typeof x.entries!=='object')return false;
   if(x.selected&&!ID.test(x.selected))return false;
   for(const [k,v] of Object.entries(x.profile))if(!ID.test(k)||!Array.isArray(v)||!v.every(a=>a&&C.date(a.since)&&Object.hasOwn(C.modes,a.mode)))return false;
   for(const [k,v] of Object.entries(x.entries)){const [b,d,z]=k.split(':');if(!ID.test(b)||!C.date(d)||!Object.hasOwn(C.slotNames,z)||!v||!Array.isArray(v.counts))return false}
   return true;
 }
 function receive(raw){
   let x;try{x=JSON.parse(raw)}catch{return false}
   if(!valide(x))return false;
   load();
   mem={...mem,selected:book(x.selected)?x.selected:mem.selected,profile:x.profile,entries:x.entries,track:true,sync:true,chosen:true,synced:Date.now()};
   save();notice='Synchronisation terminée.';
   if(root?.isConnected){sel=null;tab=book(mem.selected)?'home':'shelf';paint()}
   return true;
 }
 /* De retour de Tawfeex, sur l'iPhone et dans le navigateur : le suivi fusionné attend dans cet onglet. Il est lu une fois, puis effacé. Rend vrai si la page est déjà peinte. */
 function rapporter(){
   if(!window.TurathWeb)return false;
   let r=null;try{r=sessionStorage.getItem('turath.wird.retour');sessionStorage.removeItem('turath.wird.retour')}catch{}
   if(!r)return false;
   if(receive(r))return true;
   notice='La progression rapportée est illisible. Celle de cet appareil n’a pas changé.';return false;
 }
 const garde={
   async lire(){
     load();
     const l=(await transaction('readonly',s=>s.getAll()).catch(()=>[])).filter(b=>b.private&&!b.catalog),packs=[];
     for(let i=0;i<l.length;i+=12)packs.push(await C.pack(l.slice(i,i+12)));
     return mem.chosen||Object.keys(mem.entries).length||packs.length?{carnet:{version:1,selected:mem.selected,profile:mem.profile,entries:mem.entries,track:mem.track,chosen:mem.chosen},packs}:null;
   },
   dire(d){
     const n=Object.keys(d.carnet?.entries||{}).length,w=(d.packs||[]).reduce((s,p)=>s+(p.entries?.length||0),0);
     return 'Wirds : '+([w&&w+(w>1?' wirds ajoutés':' wird ajouté'),n&&n+(n>1?' séances':' séance')].filter(Boolean).join(', ')||'tes choix');
   },
   async rendre(d){
     const x=d.carnet;
     for(const p of Array.isArray(d.packs)?d.packs.slice(0,40):[]){const l=await C.unpack(JSON.stringify(p));await transaction('readwrite',s=>{for(const b of l)s.put(b)})}
     if(!x)return;
     C.need(valide(x),'Carnet de wirds illisible.');load();
     // Une séance déjà notée ici reste telle quelle ; les autres s'ajoutent.
     mem={...mem,selected:mem.selected||x.selected,profile:{...x.profile,...mem.profile},entries:{...x.entries,...mem.entries},track:mem.track||!!x.track,chosen:mem.chosen||!!x.chosen};
     save();
   }
 };
 async function published(meta,item){
   // The database stores the carnet as jsonb, which reorders keys: the export checksum no longer applies.
   // The content is checked passage by passage instead, as for any carnet.
   const entries=item?.pack?.entries,out=[];C.need(item?.pack?.schema==='turath-wird-1'&&Array.isArray(entries));
   const list=await C.unpack(JSON.stringify({schema:'turath-wird-1',entries,checksum:await C.digest(JSON.stringify(entries))}));
   for(const [i,b] of list.entries()){
     // A stable identifier per published wird and version, so a corrected file keeps the reader's rhythm and history.
     const id='p-'+(await C.digest('catalogue:'+meta.id+':'+i)).slice(0,32);
     out.push({...b,id,private:false,catalog:meta.id,voie:meta.voie.slice(0,80),wird:meta.title.slice(0,120),summary:String(meta.summary||'').slice(0,400),position:+meta.position||0,changed:meta.changed});
   }
   return out;
 }
 /* Les voies livrées avec l'application : leurs wirds se lisent sans rien recevoir. Une fois par instantané ;
    les mêmes identifiants qu'après une réception en ligne, pour que le rythme et l'historique du lecteur suivent. */
 async function embarquer(stored){
   if(!EMBARQUE||mem.embarque===EMBARQUE&&(mem.catalogAt||stored.some(b=>b.catalog)))return stored;
   let x;
   try{const r=await fetch('wird/embarque.json');if(!r.ok)return stored;x=await r.json()}catch{return stored}
   if(x?.pris!==EMBARQUE||!Array.isArray(x.list)||!Array.isArray(x.packs)||!Array.isArray(x.voies))return stored;
   const plan=C.embarque(Date.parse(x.pris),x.list,stored,mem.catalogAt||0),next=[],out=new Set(plan.retirer);
   for(const {meta,remplace} of plan.poser){
     // L'ancienne version ne part que si la nouvelle est prête : un wird illisible dans le fichier laisse celui de l'appareil en place.
     try{next.push(...(await published(meta,x.packs.find(p=>p?.id===meta.id))).map(b=>({...b,embarque:1})));for(const id of remplace)out.add(id)}catch{}
   }
   try{await transaction('readwrite',s=>{for(const id of out)s.delete(id);for(const b of next)s.put(b)})}catch{return stored}
   try{mem.embarque=EMBARQUE;mem.voies=x.voies.filter(v=>typeof v==='string').slice(0,12);save()}catch{}
   return [...stored.filter(b=>!out.has(b.id)),...next];
 }
 /* Ce qu'ont rendu le site et le serveur après « Recevoir le catalogue » (WirdCatalogue.java, ponts.js). C.recevoir dit ce qui change ici. */
 async function catalogue(raw){
   fetching=0;
   let x=null;if(typeof raw==='string')try{x=JSON.parse(raw)}catch{}
   const plan=x&&C.recevoir(x,books.filter(b=>b.catalog),mem.catalogAt||0);
   if(!plan){notice='Catalogue indisponible pour l’instant. Vérifie la connexion, ou réessaie plus tard.';if(root?.isConnected)paint();return false}
   const next=[],out=new Set(plan.retirer);let skipped=0;
   // L'ancienne version d'un wird ne part que si la nouvelle est lisible.
   for(const {meta,pack,remplace} of plan.poser)try{next.push(...await published(meta,{pack}));for(const id of remplace)out.add(id)}catch{skipped++}
   C.need(available,'Stockage local indisponible.');
   await transaction('readwrite',s=>{for(const id of out)s.delete(id);for(const b of next)s.put(b)});
   const rien=!next.length&&!out.size,seul=!Array.isArray(x.list),n=plan.manque;
   for(const b of next)out.add(b.id);
   books=[...books.filter(b=>!out.has(b.id)),...next];
   // Sans le serveur, la date retenue est celle de la copie du site : c'est à elle que se compare la prochaine réception.
   if(!rien||!seul&&!n){load();mem.catalogAt=seul?Date.parse(x.copie.pris):Date.now();save()}
   const la=families(books.filter(b=>b.catalog)).length;
   notice=n?n+(n>1?' wirds n’ont pas pu être reçus':' wird n’a pas pu être reçu')+'. Réessaie plus tard.'
     :rien&&seul?'Rien de nouveau pour l’instant. Réessaie plus tard.'
     :la?'Catalogue à jour'+(seul?' au '+new Date(x.copie.pris).toLocaleDateString('fr-FR',{day:'numeric',month:'long'}):'')+' · '+la+' wird'+(la>1?'s':'')+(skipped?' · '+skipped+' ignoré(s)':'')+'.'
     :'Le catalogue ne contient encore aucun wird.';
   if(root?.isConnected){if(!book(mem.selected))tab='shelf';paint()}
   return true;
 }
 if(typeof window!=='undefined'){window.turathWirdReceive=receive;window.turathWirdCatalog=raw=>{catalogue(raw).catch(x=>{notice=x.message;if(root?.isConnected)paint()})}}
 return {mount,receive,garde,slot:()=>'<section id="wird-space" class="wr" aria-label="Mes wirds"></section>'};
})();
