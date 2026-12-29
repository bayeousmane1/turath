/* Qibla : boussole, ciel, carte et vue RA. Rien ne quitte l'appareil : ni position, ni image, ni mesure. */
const Qibla=(()=>{
  const C=QiblaCore,KEY='turath.qibla.1',VIEWS=[['boussole','Boussole'],['ciel','Ciel'],['carte','Carte'],['ra','Vue RA']];
  const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  const PATHS={back:'M15 5l-7 7 7 7',tune:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',pin:'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',aim:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 1.500V5M12 19v3.500M1.500 12H5M19 12h3.500',
    left:'M9 6H4.500V10.500M5 6.500A8 8 0 1 1 5 17',right:'M15 6h4.500v4.500M19 6.500A8 8 0 1 0 19 17',sun:'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100',
    map:'M9 4L3 6.500v13L9 17l6 2.500 6-2.500V4l-6 2.500zM9 4v13M15 6.500v13',cam:'M4 7h4l1.500-2.500h5L16 7h4v12H4zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',walk:'M13 5.200a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400zM8 22l3-7 1.500-6L9 11l-1.500 3M12.500 9l2 3 3.500 1M11 15l4 2 1 5',star:'M12 2l2.600 6.900 7.400.4-5.800 4.600 2 7.100L12 17l-6.200 4 2-7.100L2 9.300l7.400-.4z',close:'M6 6l12 12M18 6L6 18',search:'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21',plus:'M12 5v14M5 12h14',minus:'M5 12h14'};
  const ic=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
  const kaaba='<path d="M-13-9 0-14 13-9V9L0 14-13 9Z" fill="#17140f"/><path d="M-13-9 0-4 13-9 0-14Z" fill="#3a332a"/><path d="M0-4V14L13 9V-9Z" fill="#0c0a08"/><path d="M-13-4.500 0 .500 13-4.500V-1L0 4-13-1Z" fill="#e8bf62"/><path d="M4 12.400V5.500L8.500 3.800V10.700Z" fill="#d9a840"/>';
  const seal=(r,k)=>Array.from({length:8},(_,i)=>`<path d="M0 0L${(r*k*Math.sin(Math.PI/8)).toFixed(1)} ${(-r*k*Math.cos(Math.PI/8)).toFixed(1)} 0 ${-r}Z" transform="rotate(${i*45})"/><path class="qb-dim" d="M0 0L${(-r*k*Math.sin(Math.PI/8)).toFixed(1)} ${(-r*k*Math.cos(Math.PI/8)).toFixed(1)} 0 ${-r}Z" transform="rotate(${i*45})"/>`).join('');

  let mem=null,root=null,view='boussole',places=null,world=null,loading={};
  let sens=blank(),lock=null,cur=null,frame=0,slow=0,aligned=false,said='',saidAt=0,walkRun=null,video=null,stream=null,camera='off';
  let zoom=1,spin=true,mapPath=null,sheetKind='',shown=0,told='';
  const now=()=>Date.now();
  const $=s=>root?.querySelector(s),$$=s=>root?[...root.querySelectorAll(s)]:[];
  const bridge=()=>window.TurathQibla;
  const send=o=>{try{bridge()?.postMessage(JSON.stringify(o));return !!bridge()}catch{return false}};
  function blank(){return {on:false,native:false,mag:false,gyro:false,camera:null,fov:0,q:null,g:null,status:3,est:0,field:0,rot:0,at:0}}
  function load(){
    try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');mem={place:C.valid(x.place)?x.place:null,spin:x.spin!==false}}catch{mem={place:null,spin:true}}
    spin=mem.spin;
    // Sans lieu à elle, la Qibla s'ouvre sur celui des heures de prière. Elle ne l'enregistre pas : un lieu choisi ici garde toujours la main.
    if(!mem.place)try{const l=present('prieres')?Priere.lire().lieu:null;if(C.valid(l))mem.place={lat:l.lat,lon:l.lon,acc:0,src:'prieres',gps:l.src==='gps',label:l.nom,cc:l.cc,zone:l.zone,at:now()}}catch{}
  }
  function keep(){try{localStorage.setItem(KEY,JSON.stringify(mem.place?.src==='prieres'?{...mem,place:null}:mem))}catch{}}

  /* ---- Textes ---- */
  const whole=n=>Math.round(n).toLocaleString('fr-FR');
  const distance=km=>km<1?whole(km*1000)+' m':km<20?km.toFixed(1).replace('.',',')+' km':whole(km)+' km';
  const country=cc=>{try{return new Intl.DisplayNames(['fr'],{type:'region'}).of(cc)}catch{return cc}};
  const zone=()=>mem.place?.zone||undefined;
  const clock=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:zone()});
  const dateOf=t=>new Date(t).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:zone()});
  const side=d=>d<0?'à gauche':'à droite';
  const fists=d=>{const n=Math.round(Math.abs(d)/10);return n<1?'moins d’un poing':n===1?'un poing':n+' poings'};
  function dayBounds(t){
    // Minuit à minuit, dans le fuseau du lieu choisi.
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:zone()}).formatToParts(t).map(x=>[x.type,+x.value]));
    const a=t-(p.hour*3600+p.minute*60+p.second)*1000-t%1000;return [a,a+86400000];
  }
  const announce=t=>{const el=$('.qb-live');if(el)el.textContent=t};
  function tell(text){const el=$('.qb-toast');if(!el)return;el.textContent=text;el.hidden=false;clearTimeout(shown);shown=setTimeout(()=>{if(el.isConnected)el.hidden=true},5200)}

  /* ---- Orientation ---- */
  // Ces valeurs servent à chaque image : on ne les recalcule que si le lieu ou le moment change.
  let memoAt=null,memo={};
  const cached=(key,fresh,make)=>{if(memoAt!==mem.place){memoAt=mem.place;memo={}}const slot=Math.floor(now()/fresh),m=memo[key];return m&&m.slot===slot?m.v:(memo[key]={slot,v:make()}).v};
  const model=()=>mem.place?cached('aimant',3600000,()=>C.magnetic(mem.place,now())):null;
  const way=()=>cached('qibla',Infinity,()=>C.qibla(mem.place));
  const sunNow=()=>cached('soleil',4000,()=>C.sun(mem.place,now())),moonNow=()=>cached('lune',4000,()=>C.moon(mem.place,now()));
  const base=()=>lock?(lock.gyro?sens.g:sens.q):null;
  function target(){
    if(lock&&base())return C.yaw(base(),lock.offset);
    if(!sens.q)return null;
    const m=model();return C.yaw(sens.q,sens.trueNorth||!m?0:m.declination);
  }
  function precision(){
    if(!sens.q&&!(lock&&base()))return null;
    const m=model(),c=C.compassError({status:sens.status,estimate:sens.est,field:sens.field,expected:m});
    const p=mem.place,far=p?C.placeError(way().km,p.acc||(p.src==='gps'?50:3000)):0;
    const from=lock?{deg:C.lockError(lock.at,now()),cause:''}:c;
    return {deg:Math.hypot(from.deg,far),cause:from.cause,compass:c,src:lock?lock.src:'boussole'};
  }
  const have=()=>!!target()&&now()-sens.at<4000;
  function relock(src,trueAz,heading,gyro){
    const compass=sens.q?C.pose(C.yaw(sens.q,model()?.declination||0),sens.rot):null;
    const gap=compass?C.turn(src==='camera'?compass.camera:compass.heading,trueAz):null;
    if(gap!==null&&Math.abs(gap)>150&&sens.status>1){tell('Écart de '+Math.round(Math.abs(gap))+'° : l’appareil est sans doute tourné à l’envers. Recommence.');return false}
    lock={src:src==='camera'?beacon()?.name||'soleil':src,at:now(),offset:C.turn(heading,trueAz),gyro};cur=null;
    tell('Direction calée. '+(gap===null?'':Math.abs(gap)<2?'La boussole était juste.':'La boussole se trompait de '+Math.round(Math.abs(gap))+'°.'));
    buzz(40);slowPaint();return true;
  }
  const buzz=p=>{try{navigator.vibrate?.(p)}catch{}};
  // Sur iPhone, hors de l'application, Safari ne donne la boussole qu'après un accord. Il se demande sur un geste ;
  // une fois donné, il vaut jusqu'à la fermeture de l'application, et la demande répond alors sans rien afficher.
  const mustAsk=()=>!bridge()&&typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function';
  let motion='';
  function ask(){
    if(!mustAsk()||motion==='ok'||motion==='demande')return;
    const before=motion;motion='demande';
    DeviceOrientationEvent.requestPermission().then(r=>r==='granted'?'ok':'refus',()=>before).then(m=>{motion=m;slowPaint()});
  }

  /* ---- Capteurs ---- */
  function receive(ev){
    let m;try{m=JSON.parse(ev.data)}catch{return}
    if(m.event==='pose'){
      const first=!have();
      sens.q=m.q||null;sens.g=m.g||null;sens.status=m.status??3;sens.est=m.est||0;sens.field=m.field||0;sens.rot=m.rot||0;sens.at=now();
      if(walkRun&&(sens.g||sens.q)){const h=C.pose(sens.g||sens.q,sens.rot).heading;walkRun.x+=C.cos(h);walkRun.y+=C.sin(h)}
      if(first)slowPaint();
      loop();
    }else if(m.event==='ready'){Object.assign(sens,{on:true,mag:!!m.mag,gyro:!!m.gyro,camera:m.camera!==false,fov:m.fov||0});slowPaint()}
    else if(m.event==='place')placed({lat:m.lat,lon:m.lon,acc:m.acc||0,at:m.time||now()});
    else if(m.event==='camera'){if(m.ok)openCamera();else{camera='refus';paintRA()}}
    else if(m.event==='denied'){gps('refus',m.forever);}
    else if(m.event==='off')gps('eteint');
    else if(m.event==='nofix')gps('rien');
  }
  function webPose(ev){
    if(ev.alpha===null||ev.beta===null)return;
    const ios=typeof ev.webkitCompassHeading==='number';
    if(!ios&&!ev.absolute&&ev.type!=='deviceorientationabsolute')return;
    sens.q=C.fromEuler(ios?360-ev.webkitCompassHeading:ev.alpha,ev.beta,ev.gamma||0);
    sens.status=ios&&ev.webkitCompassAccuracy>0?(ev.webkitCompassAccuracy<=10?3:ev.webkitCompassAccuracy<=25?2:1):2;
    const first=!have();sens.mag=true;sens.rot=screen.orientation?.angle??window.orientation??0;sens.at=now();sens.on=true;if(first)slowPaint();loop();
  }
  function start(){
    if(sens.on||!root)return;
    if(bridge()){
      try{bridge().onmessage=receive}catch{}
      sens.native=true;send({action:'start'});
    }else{
      addEventListener('deviceorientationabsolute',webPose);addEventListener('deviceorientation',webPose);
      ask();
    }
  }
  function stop(){
    if(sens.native)send({action:'stop'});
    removeEventListener('deviceorientationabsolute',webPose);removeEventListener('deviceorientation',webPose);
    sens=blank();lock=null;cur=null;walkRun=null;cancelAnimationFrame(frame);frame=0;
  }

  /* ---- Position ---- */
  let gpsState='';
  function gps(state,forever){
    gpsState=state;const el=$('.qb-gps');
    const text={cherche:'Recherche des satellites…',refus:forever?'La position est refusée. Autorise-la dans les réglages Android de TURÂTH, ou choisis ta ville.':'Position refusée. Choisis ta ville : la direction sera juste aussi.',
      eteint:'La localisation est coupée sur cet appareil. Allume-la, ou choisis ta ville.',rien:'Aucun signal ici. Approche-toi d’une fenêtre, ou choisis ta ville.'}[state]||'';
    if(el){el.textContent=text;el.hidden=!text}else if(text&&state!=='cherche')tell(text);
    if(walkRun&&state!=='cherche'){walkRun=null;paintWalk()}
  }
  function locate(quiet=false){
    if(!quiet)gps('cherche');
    if(bridge()){send({action:'locate',quiet});return}
    if(!navigator.geolocation){gps('rien');return}
    navigator.geolocation.getCurrentPosition(p=>placed({lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,at:now()}),er=>{if(!quiet)gps(er.code===1?'refus':'rien')},{enableHighAccuracy:true,timeout:25000,maximumAge:60000});
  }
  async function placed(fix){
    if(!C.valid(fix))return;
    if(walkRun){walkRun.points.push(fix);paintWalk();return}
    gpsState='';
    const old=mem.place;
    mem.place={lat:fix.lat,lon:fix.lon,acc:Math.round(fix.acc),src:'gps',at:fix.at,label:old?.src==='gps'?old.label:'Ta position',cc:old?.src==='gps'?old.cc:''};
    keep();closeSheet('lieu');
    if(old){mapPath=null;cityKey='';paintPlace();slowPaint()}else repaint();
    try{const c=C.nearest(await readPlaces(),mem.place);if(mem.place?.src==='gps'){mem.place.label=c?c.km>12?C.near(c).replace('p','P'):c.name:'Ta position';mem.place.cc=c?c.cc:'';keep();paintPlace()}}catch{}
  }
  async function getJSON(name){const r=await fetch('qibla/'+name);if(!r.ok)throw Error('absent');return r.json()}
  const readPlaces=()=>loading.p||=getJSON('lieux.json').then(d=>places=C.readPlaces(d)).catch(er=>{loading.p=null;throw er});
  const readWorld=()=>loading.w||=getJSON('monde.json').then(d=>world=d).catch(er=>{loading.w=null;throw er});
  function choose(p){mem.place={lat:p.lat,lon:p.lon,acc:p.acc||0,src:p.src||'ville',label:p.name,cc:p.cc||'',zone:p.zone,at:now()};keep();closeSheet();repaint()}

  /* ---- Page ---- */
  function page(){
    return `<section class="qb" aria-label="Direction de la Qibla">
      <header class="qb-head"><a class="qb-round" href="#home" aria-label="Revenir à l’accueil">${ic('back',24)}</a><h1>Direction de la Qibla</h1><button type="button" class="qb-round qb-gold" data-qb="calage" aria-label="Vérifier et caler la boussole">${ic('tune',24)}</button></header>
      <button type="button" class="qb-place" data-qb="lieu"></button>
      <div class="qb-body"></div>
      <nav class="qb-tabs" aria-label="Manières de trouver la direction"><div>${VIEWS.map(([k,n])=>`<button type="button" data-qb-view="${k}">${n}</button>`).join('')}</div></nav>
      <p class="qb-toast" role="status" hidden></p><p class="qb-live" aria-live="polite"></p>
      <dialog class="qb-sheet" aria-labelledby="qb-sheet-title"></dialog></section>`;
  }
  function dial(){
    const ticks=Array.from({length:72},(_,i)=>`<path d="M0-${i%6?158:162}V-${i%6?i%2?150:147:143}" transform="rotate(${i*5})"${i%6?' opacity=".62"':''}/>`).join('');
    const nums=[30,60,120,150,210,240,300,330].map(a=>`<text transform="rotate(${a})" y="-126" class="qb-num">${a}</text>`).join('');
    const names=[['N',0],['E',90],['S',180],['O',270]].map(([t,a])=>`<text transform="rotate(${a})" y="-109" class="qb-card${a?'':' qb-north'}">${t}</text>`).join('');
    const rosace=Array.from({length:16},(_,i)=>`<circle r="58" cy="-58" transform="rotate(${i*22.5})"/>`).join('');
    return `<div class="qb-stage"><div class="qb-dial" role="img" aria-label="Boussole de la Qibla">
      <div class="qb-bezel"></div><div class="qb-face"></div>
      <svg class="qb-layer qb-rose" viewBox="-200 -200 400 400" aria-hidden="true"><g fill="none" stroke="#e9c878" stroke-width=".8" opacity=".2">${rosace}</g>
        <g fill="#c69a45" opacity=".92">${seal(92,.46)}</g><g stroke="#f0d391" stroke-width="2.200" stroke-linecap="round">${ticks}</g><path d="M0-170l6 11h-12z" fill="#f6dfa6"/>${nums}${names}<g class="qb-marks"></g></svg>
      <svg class="qb-layer qb-needle" viewBox="-200 -200 400 400" aria-hidden="true">
        <g class="qb-rays" stroke="#ffe7a8" stroke-width="2.600" stroke-linecap="round">${Array.from({length:20},(_,i)=>`<path d="M0-34V-${i%2?41:47}" transform="translate(0 -160) rotate(${i*18})"/>`).join('')}</g>
        <path d="M0 96L-7 40 0 30 7 40Z" fill="#a87a2c"/><path d="M0 96V30L7 40Z" fill="#dcb565"/><circle cy="84" r="4.500" fill="#e8c679"/>
        <path d="M0-138L-15-62Q-9-54-9-40H0Z" fill="#b98837"/><path d="M0-138L15-62Q9-54 9-40H0Z" fill="#f7dd9d"/><path d="M0-138L-15-62Q-9-54-9-40H9Q9-54 15-62Z" fill="none" stroke="#7a5519" stroke-width=".8"/><path d="M0-92l5 9-5 9-5-9z" fill="#0d4a3c" stroke="#f9e6b6" stroke-width="1"/>
        <g class="qb-kaaba" transform="translate(0 -160)"><circle r="29" fill="#0c5140" stroke="#f0cf86" stroke-width="3.500"/><circle r="24.500" fill="none" stroke="#f0cf86" stroke-width=".8" opacity=".6"/><g class="qb-up"><g transform="scale(1.12)">${kaaba}</g></g></g></svg>
      <svg class="qb-layer" viewBox="-200 -200 400 400" aria-hidden="true"><path d="M-9-199.500h18L0-185z" fill="#0c4537" stroke="#fbe9bd" stroke-width="1.500"/>
        <g fill="#d6ab56" stroke="#7a5519" stroke-width=".6">${seal(47,.84)}</g><circle r="35" fill="#0b4436" stroke="#f3d694" stroke-width="3"/><text class="qb-deg" y="5"></text><text class="qb-wind" y="21"></text></svg>
    </div><button type="button" class="qb-main qb-ask" data-qb="boussole" hidden>${ic('aim')} Activer la boussole</button></div>`;
  }
  const cards=()=>`<div class="qb-cards"><div class="qb-info"><span class="qb-ico">${ic('pin',22)}</span><span><small>Distance</small><b class="qb-km"></b></span></div><button type="button" class="qb-info" data-qb="calage"><span class="qb-ico">${ic('aim',22)}</span><span><small>Précision</small><b class="qb-prec"></b><em class="qb-err"></em></span></button></div>`;
  function body(){
    if(!mem.place)return `<div class="qb-empty"><div class="qb-empty-art" aria-hidden="true"><svg viewBox="-60 -60 120 120"><g fill="#d6ab56" opacity=".5">${seal(54,.5)}</g><circle r="30" fill="#0c5140" stroke="#f0cf86" stroke-width="3"/>${kaaba}</svg></div>
      <h2>D’où pries-tu ?</h2><p>La direction dépend de l’endroit où tu te trouves. Ta position reste sur cet appareil.</p>
      <button type="button" class="qb-main" data-qb="gps">${ic('aim')} Utiliser ma position</button><button type="button" class="qb-second" data-qb="lieu">${ic('search')} Choisir une ville</button><p class="qb-gps" role="status" hidden></p></div>`;
    if(view==='ciel')return '<div class="qb-sky"></div>';
    if(view==='carte')return `<div class="qb-map"><canvas role="img"></canvas><div class="qb-map-tools"><button type="button" class="qb-round" data-qb="plus" aria-label="Agrandir la carte">${ic('plus')}</button><button type="button" class="qb-round" data-qb="moins" aria-label="Réduire la carte">${ic('minus')}</button></div><button type="button" class="qb-chip" data-qb="tourne"></button></div><p class="qb-state" data-state=""></p><p class="qb-note qb-way"></p>`;
    if(view==='ra')return `<div class="qb-ra"><video playsinline muted autoplay hidden></video><canvas role="img" aria-label="Direction de la Kaaba dans la vue de l’appareil"></canvas><div class="qb-ra-foot"></div></div><p class="qb-state" data-state=""></p>`;
    return dial()+'<div class="qb-side"><p class="qb-state" data-state=""></p>'+cards()+'<p class="qb-note qb-hint"></p></div>';
  }
  function paintPlace(){
    const el=$('.qb-place');if(!el)return;const p=mem.place;el.hidden=!p;if(!p)return;
    const how=p.src==='gps'?p.acc&&p.acc<=30?'GPS haute précision':p.acc?'GPS à '+distance(p.acc/1000)+' près':'GPS':p.src==='point'?'Coordonnées':p.src==='prieres'?(p.gps?'le lieu':'la ville')+' de tes heures de prière':'Ville choisie';
    el.innerHTML=ic('pin',18)+`<span><b>${esc(p.label)}${p.cc?', '+esc(country(p.cc)):''}</b> <i>· ${esc(how)}</i></span>`;
    el.setAttribute('aria-label',p.label+', '+how+'. Changer de lieu');
  }
  function repaint(){
    if(!root)return;
    root.dataset.view=mem.place?view:'vide';
    $('.qb-body').innerHTML=body();
    for(const b of $$('[data-qb-view]')){const on=b.dataset.qbView===view;b.setAttribute('aria-pressed',String(on));b.disabled=!mem.place}
    mapPath=null;aligned=false;said='';cur=null;paintPlace();slowPaint();
    closeCamera();if(view==='ra'&&mem.place)askCamera();
    loop();
  }
  // Astres, précision, textes : toutes les deux secondes sur la boussole, vingt ailleurs.
  function slowPaint(){
    if(!root||!mem.place)return;
    const p=mem.place,q=C.qibla(p),t=now();
    const pr=precision();
    if(lock&&(!base()||(pr&&C.lockError(lock.at,t)>pr.compass.deg&&pr.compass.cause==='')))if(t-lock.at>60000){lock=null;tell('Le calage a vieilli : retour à la boussole.')}
    if(view==='boussole'){
      $('.qb-deg').textContent=Math.round(q.az)%360+'°';$('.qb-wind').textContent=C.wind(q.az);
      $('.qb-km').textContent=distance(q.km);
      const s=C.sun(p,t),m=C.moon(p,t);
      $('.qb-marks').innerHTML=(s.alt>0?`<g transform="rotate(${s.az.toFixed(1)}) translate(0 -153)"><circle r="8.500" fill="#ffcf4d" stroke="#fff3cc" stroke-width="2"/></g>`:'')+
        (m.alt>3&&m.lit>.04?`<g transform="rotate(${m.az.toFixed(1)}) translate(0 -153)"><circle r="8" fill="#0b3a30" stroke="#dfe7ef" stroke-width="1.500"/><path d="M0-6.500A6.500 6.500 0 0 1 0 6.500 9 9 0 0 0 0-6.500Z" fill="#eef3f8"${m.waxing?'':' transform="scale(-1 1)"'}/></g>`:'');
      const fresh=precision();
      $('.qb-prec').textContent=fresh?C.grade(fresh.deg):'Sans boussole';$('.qb-err').textContent=fresh?'± '+Math.max(1,Math.round(fresh.deg))+'°'+(lock?' · calé':''):'';
      $('.qb-prec').closest('.qb-info').dataset.grade=fresh?C.grade(fresh.deg):'';
      $('.qb-hint').textContent=hint(fresh,s);
      $('.qb-ask').hidden=!!fresh||!mustAsk()||motion!=='';
    }
    if(view==='ciel')paintSky();
    if(view==='carte')paintWay();
    if(view==='ra')paintRA();
    loop();
  }
  function hint(pr,s){
    if(!pr&&mustAsk()&&motion!=='ok')return motion==='refus'?'La boussole est refusée. iOS garde ce choix jusqu’à la fermeture complète de TURÂTH : ferme-le, rouvre-le, puis autorise. En attendant, ouvre « Ciel ».':'Sur iPhone, la boussole attend ton accord : touche « Activer la boussole », puis « Autoriser ».';
    if(!pr)return 'Le haut de l’écran est le nord. '+(s.alt>4?'Avec le soleil, ouvre « Ciel » : la direction se trouve sans boussole.':'Ouvre « Ciel » pour t’orienter avec la lune ou les étoiles.');
    if(pr.cause==='metal')return 'Un métal ou un aimant dévie la boussole. Éloigne-toi, retire la coque, ou cale-toi sur le soleil.';
    if(pr.cause==='calibrage')return 'Boussole à recaler : dessine des 8 en l’air avec l’appareil.';
    if(pr.cause==='pole')return 'Si près du pôle, la boussole n’est plus fiable. Sers-toi du ciel.';
    return s.alt>4?'Le petit soleil du cadran doit être du même côté que le vrai : c’est la meilleure vérification.':'';
  }

  /* ---- Mouvement ---- */
  function loop(){if(!frame&&root&&mem.place)frame=requestAnimationFrame(step)}
  function step(){
    frame=0;if(!root||!mem.place)return;
    const t=target(),q=way();
    let still=true;
    if(t&&have()){
      if(!cur)cur=t;
      const d=Math.acos(Math.min(1,Math.abs(cur.reduce((s,x,i)=>s+x*t[i],0))))*360/Math.PI;
      if(d>.03){cur=C.blend(cur,t,Math.max(.1,Math.min(.55,.1+d/40)));still=false}
    }else cur=null;
    const pose=cur?C.pose(cur,sens.rot):null,heading=pose?view==='ra'?pose.camera:pose.heading:0;
    if(view==='boussole'){
      const rose=$('.qb-rose'),needle=$('.qb-needle');
      if(rose){rose.style.transform=`rotate(${-heading}deg)`;needle.style.transform=`rotate(${q.az-heading}deg)`;$('.qb-up').setAttribute('transform',`rotate(${(heading-q.az).toFixed(1)})`)}
    }else if(view==='carte')drawMap(spin&&pose?heading:0,pose);
    else if(view==='ra')drawRA(pose);
    else if(view==='ciel'){const g=$('.qb-dome-turn');if(g){const turn=pose?heading:0;g.setAttribute('transform',`rotate(${(-turn).toFixed(1)})`);g.querySelector('.qb-up').setAttribute('transform',`rotate(${(turn-q.az).toFixed(1)})`)}}
    guide(pose?C.turn(heading,q.az):null,q);
    if(!still)loop();
  }
  function guide(delta,q){
    const el=$('.qb-state');if(!el)return;
    const pr=precision(),limit=aligned?5:3;let state,text,icon='';
    if(q.km<.3){state='near';text='Tu es tout près de la Kaaba : tourne-toi vers elle'}
    else if(delta===null){state='fixed';text=`Qibla à ${Math.round(q.az)}° · ${C.windName(q.az)}`}
    else if(Math.abs(delta)<=limit){state=pr&&pr.deg>18?'doubt':'yes';text=state==='yes'?'Aligné vers la Kaaba':'Aligné, mais boussole à vérifier';icon='star'}
    else{state='turn';const n=Math.round(Math.abs(delta));text=n>172?'Fais demi-tour':`Tourne ${side(delta)} · ${n}°`;icon=delta<0?'left':'right'}
    const yes=state==='yes'||state==='doubt';
    if(yes&&!aligned)buzz([35,60,35]);
    aligned=yes;root.classList.toggle('qb-aligned',state==='yes');
    const key=state+text;
    if(told!==key||!el.firstChild){told=key;el.dataset.state=state;el.innerHTML=(icon?ic(icon,20):'')+`<span>${esc(text)}</span>`}
    // Annonce vocale espacée : utile avec un lecteur d'écran, sans l'inonder.
    const say=state==='turn'?`Tourne ${side(delta)}, ${Math.round(Math.abs(delta)/10)*10||5} degrés`:text;
    if(say!==said&&(yes||now()-saidAt>2500)){said=say;saidAt=now();announce(say)}
  }

  /* ---- Ciel ---- */
  function paintSky(){
    const box=$('.qb-sky');if(!box)return;
    const p=mem.place,t=now(),q=C.qibla(p).az,s=C.sun(p,t),m=C.moon(p,t),[a,b]=dayBounds(t),hours=C.sunHours(p,a,b),moments=C.sunMoments(p,a,b);
    const open=box.querySelector('details')?.open,day=s.alt>4,night=C.nightSky(p,t,q).slice(0,4),off=C.turn(s.az,q),near=Math.abs(off)<=90?off:C.turn(s.az+180,q);
    const pt=(az,alt,r=88)=>{const k=r*(90-Math.max(0,alt))/90;return [k*C.sin(az),-k*C.cos(az)]};
    const line=[];for(let x=a;x<=b;x+=600000){const h=C.sun(p,x);if(h.alt>=0)line.push(pt(h.az,h.alt).map(v=>v.toFixed(1)).join(' '))}
    const [sx,sy]=pt(s.az,s.alt),[mx,my]=pt(m.az,m.alt);
    const names=m.alt>0?[[mx,my-9]]:[];
    const dots=night.map(x=>{
      const [cx,cy]=pt(x.az,x.alt),y=[cy-5,cy+11].find(v=>!names.some(n=>Math.abs(n[0]-cx)<34&&Math.abs(n[1]-v)<9));
      if(y!==undefined)names.push([cx,y]);
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.6" fill="#fff"/>`+(y===undefined?'':`<text x="${cx.toFixed(1)}" y="${y.toFixed(1)}" class="qb-dome-name">${esc(x.name)}</text>`);
    }).join('');
    const dome=`<svg class="qb-dome" viewBox="-112 -112 224 224" role="img" aria-label="Le ciel au-dessus de toi : soleil, lune, étoiles et direction de la Kaaba"><g class="qb-dome-turn"><circle r="88" class="qb-dome-sky${day?' qb-day':''}"/><circle r="58.700" class="qb-dome-ring"/><circle r="29.300" class="qb-dome-ring"/>
      <g transform="rotate(${q.toFixed(1)})"><path d="M0 0V-84" stroke="#f0cf86" stroke-width="2.500" stroke-linecap="round"/><g transform="translate(0 -96) scale(.72)"><circle r="19" fill="#0c5140" stroke="#f0cf86" stroke-width="2.500"/><g class="qb-up" transform="rotate(${(-q).toFixed(1)})"><g transform="scale(.8)">${kaaba}</g></g></g></g>
      ${line.length>1?`<path d="M${line.join('L')}" class="qb-dome-path"/>`:''}${s.alt>-1?`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="7" fill="#ffc93c" stroke="#fff4d0" stroke-width="2"/>`:''}
      ${m.alt>0?`<g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)})"><circle r="6" fill="#19342f" stroke="#e6edf5"/><path d="M0-5A5 5 0 0 1 0 5 7 7 0 0 0 0-5Z" fill="#f2f6fa"${m.waxing?'':' transform="scale(-1 1)"'}/></g>`:''}
      ${dots}
      ${[['N',0],['E',90],['S',180],['O',270]].map(([n,z])=>`<text x="${(101*C.sin(z)).toFixed(1)}" y="${(4-101*C.cos(z)).toFixed(1)}" class="qb-dome-card">${n}</text>`).join('')}</g></svg>`;
    let first='';
    if(day)first=`<article class="qb-panel"><h2>${ic('sun')} Le cadran solaire</h2>
        ${s.alt>78?'<p>Le soleil est presque au zénith : les ombres sont trop courtes. Reviens dans une heure.</p>':`<div class="qb-sundial"><svg viewBox="-100 -100 200 200" role="img" aria-label="Aligne l’ombre sur la ligne pointillée ; l’aiguille dorée montre la Kaaba"><circle r="96" fill="#0d4a3c" stroke="#e3bd6c" stroke-width="4"/><path d="M0 0V88" stroke="#fff6da" stroke-width="7" stroke-dasharray="9 7" stroke-linecap="round" opacity=".85"/><g transform="translate(0 -70)"><circle r="9" fill="#ffc93c"/></g>
          <g transform="rotate(${off.toFixed(1)})"><path d="M0-74L-9-18H9Z" fill="#f0cf86"/><g transform="translate(0 -76) scale(.8)"><circle r="19" fill="#0c5140" stroke="#f0cf86" stroke-width="2.500"/><g transform="rotate(${(-off).toFixed(1)}) scale(.85)">${kaaba}</g></g></g><circle r="7" fill="#fff6da"/></svg>
          <ol><li>Pose l’appareil à plat, au soleil.</li><li>Tiens un stylo debout sur le point du centre.</li><li>Tourne l’appareil jusqu’à ce que l’ombre couvre les pointillés.</li></ol></div>
        <p class="qb-strong">L’aiguille dorée montre alors la Kaaba, même sans boussole.</p>${sens.gyro||sens.q?`<button type="button" class="qb-main" data-qb="ombre">${ic('aim')} L’ombre est sur la ligne : caler</button>`:''}`}
        <p>Sans l’écran : ${Math.abs(off)<=90?'dos à ton ombre':'regarde le bout de ton ombre'}, tourne de <b>${Math.round(Math.abs(near))}° ${side(near)}</b>, soit ${fists(near)} à bout de bras.</p>
        <p class="qb-care">Ne regarde jamais le soleil en face : l’ombre suffit.</p></article>`;
    const moonOk=m.alt>6&&m.lit>.06,mo=C.turn(m.az,q),pole=C.star('Polaire',p,t),po=C.turn(pole.az,q);
    const stars=!day?`<article class="qb-panel"><h2>${ic('star')} La nuit</h2><ul class="qb-list">${moonOk?`<li><b>Lune</b><span>Face à elle, tourne de ${Math.round(Math.abs(mo))}° ${side(mo)}.</span></li>`:''}
        ${night.length&&pole.alt>8?`<li><b>Étoile Polaire</b><span>Elle marque le nord. Face à elle, tourne de ${Math.round(Math.abs(po))}° ${side(po)}, soit ${fists(po)}.</span></li>`:''}
        ${night.filter(x=>x.name!=='Polaire').map(x=>`<li><b>${esc(x.name)}</b><span>${Math.abs(x.off)<3?'Elle est juste au-dessus de la direction de la Kaaba':`Face à elle, tourne de ${Math.round(Math.abs(x.off))}° ${side(-x.off)}`}, à ${Math.round(x.alt)}° de haut.</span></li>`).join('')}</ul>${night.length||moonOk?'':'<p>Le ciel n’est pas encore assez sombre pour les étoiles.</p>'}</article>`:
      moonOk?`<article class="qb-panel"><h2>${ic('star')} La lune, en plein jour</h2><p>Si tu la vois : face à elle, tourne de <b>${Math.round(Math.abs(mo))}° ${side(mo)}</b>.</p></article>`:'';
    const how={devant:['Tourne le dos à ton ombre','la Kaaba est droit devant'],derriere:['Suis ton ombre','elle pointe vers la Kaaba'],droite:['Soleil à ta droite','épaule droite vers lui'],gauche:['Soleil à ta gauche','épaule gauche vers lui']};
    const list=moments.map(x=>`<li${x.at<t?' class="qb-past"':''}><time>${clock(x.at)}</time><span><b>${how[x.side][0]}</b>${x.short?'Ombre très courte à cette heure':how[x.side][1]}</span></li>`).join('');
    const next=C.rasd(p,t).map(x=>`<li><b>${esc(dateOf(x.at))}, ${clock(x.at)}</b><span>${x.mode==='soleil'?'Le soleil est au-dessus de la Kaaba : tourne le dos à ton ombre.':'Le soleil est à l’opposé de la Kaaba : ton ombre la montre.'}</span></li>`).join('');
    box.innerHTML=`<div class="qb-sky-grid">${first}${stars}<article class="qb-panel qb-dome-box"><h2>Au-dessus de toi</h2>${dome}<p>${have()?'Le ciel tourne avec l’appareil.':'Le nord est en haut.'} Au centre, le zénith ; au bord, l’horizon.</p></article>
      <article class="qb-panel"><h2>Aujourd’hui</h2>${hours.rise?`<p>Lever ${clock(hours.rise)} · milieu du jour ${clock(hours.noon)} · coucher ${hours.set?clock(hours.set):'après minuit'}</p>`:''}${list?`<ul class="qb-times">${list}</ul>`:'<p>Aujourd’hui, le soleil ne passe dans aucun axe utile. Le cadran solaire marche à toute heure.</p>'}</article>
      <article class="qb-panel"><h2>Le jour sans boussole</h2><p>Deux fois par an, le soleil passe à la verticale de la Kaaba ; deux autres fois, juste à l’opposé du globe. À cet instant, partout où on le voit, toutes les ombres sont dans l’axe de la qibla. C’est le <i>raṣd al-qibla</i>, le repère le plus sûr.</p><ul class="qb-list">${next}</ul><p>La veille et le lendemain, à la même heure, conviennent aussi.</p></article>
      <details class="qb-panel qb-about"${open?' open':''}><summary>Comment TURÂTH calcule</summary>${about()}</details></div>`;
  }
  function about(){
    const p=mem.place,m=model();
    return `<p>La direction suit le plus court chemin sur la Terre (ellipsoïde WGS84). Ici, la boussole s’écarte du vrai nord de ${Math.abs(m.declination).toFixed(1).replace('.',',')}° vers l’${m.declination<0?'ouest':'est'} : TURÂTH corrige cet écart avec le modèle magnétique mondial 2025.</p>
      <p>Soleil, lune et étoiles sont calculés sur l’appareil, à moins d’un dixième de degré. Position : ${p.lat.toFixed(4).replace('.',',')} ; ${p.lon.toFixed(4).replace('.',',')}. Rien n’est envoyé.</p>
      <p>Villes : GeoNames (CC BY 4.0). Communes du Sénégal : © les contributeurs d’OpenStreetMap (ODbL). Côtes et frontières : Natural Earth. Champ magnétique : NOAA et British Geological Survey. Le tracé des frontières ne prend pas parti.</p>`;
  }
  function lockShadow(){
    const src=sens.g||sens.q;if(!src){tell('Cet appareil n’a pas de capteur d’orientation. L’aiguille dorée suffit.');return}
    const pose=C.pose(src,sens.rot),s=C.sun(mem.place,now());
    if(pose.tilt>25){tell('Pose l’appareil bien à plat, puis recommence.');return}
    relock('soleil',s.az,pose.heading,!!sens.g);
  }

  /* ---- Carte centrée sur soi ---- */
  // Projection azimutale équidistante : toutes les directions et distances depuis le centre sont exactes.
  function projectWorld(){
    const p=mem.place,land=new Path2D(),edge=new Path2D(),anti={lat:-p.lat,lon:C.turn(180,p.lon)};
    const at=(lon,lat)=>{const g=C.sphere(p,{lat,lon});return [g.arc*C.sin(g.az),-g.arc*C.cos(g.az)]};
    const trace=(path,flat,close)=>{
      let x=0,y=0,px,py;
      for(let i=0;i<flat.length;i+=2){
        const nx=x+flat[i],ny=y+flat[i+1];
        if(!i){[px,py]=at(nx/100,ny/100);path.moveTo(px,py)}
        else{const n=Math.max(1,Math.ceil(Math.hypot(flat[i],flat[i+1])/300));for(let k=1;k<=n;k++){const [a,b]=at((x+flat[i]*k/n)/100,(y+flat[i+1]*k/n)/100);if(!close&&Math.hypot(a-px,b-py)>60)path.moveTo(a,b);else path.lineTo(a,b);px=a;py=b}}
        x=nx;y=ny;
      }
      if(close)path.closePath();
    };
    const inside=flat=>{let x=0,y=0,odd=false,lx,ly;const pts=[];for(let i=0;i<flat.length;i+=2){x+=flat[i];y+=flat[i+1];pts.push([x/100,y/100])}[lx,ly]=pts[pts.length-1];for(const [a,b] of pts){if((b>anti.lat)!==(ly>anti.lat)&&anti.lon<(lx-a)*(anti.lat-b)/(ly-b)+a)odd=!odd;lx=a;ly=b}return odd};
    for(const poly of world.terres){
      if(poly.reduce((n,r)=>n!==inside(r),false)){land.moveTo(180,0);land.arc(0,0,180,0,Math.PI*2)}
      for(const r of poly)trace(land,r,true);
    }
    for(const b of world.frontieres)trace(edge,b,false);
    return {land,edge};
  }
  function fit(canvas){
    const r=canvas.getBoundingClientRect(),z=+getComputedStyle(document.body).zoom||1,w=Math.round(r.width/z),h=Math.round(r.height/z),d=Math.min(2,devicePixelRatio||1);
    if(!w||!h)return null;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);return {c,w,h};
  }
  function kaabaMark(c,x,y,k=1){
    c.save();c.translate(x,y);c.scale(k,k);c.beginPath();c.arc(0,0,17,0,7);c.fillStyle='#0c5140';c.fill();c.lineWidth=2.5;c.strokeStyle='#f0cf86';c.stroke();
    c.scale(.72,.72);for(const [d,f] of [['M-13-9 0-14 13-9V9L0 14-13 9Z','#17140f'],['M-13-9 0-4 13-9 0-14Z','#3a332a'],['M-13-4.5 0 .5 13-4.5V-1L0 4-13-1Z','#e8bf62'],['M4 12.4V5.5L8.5 3.8V10.7Z','#d9a840']]){c.fillStyle=f;c.fill(new Path2D(d))}c.restore();
  }
  function drawMap(heading,pose){
    const cv=$('.qb-map canvas');if(!cv)return;const f=fit(cv);if(!f)return;const {c,w,h}=f,p=mem.place,q=way(),arc=q.arc;
    c.fillStyle='#0b3b31';c.fillRect(0,0,w,h);
    if(!world){readWorld().then(loop).catch(()=>tell('La carte manque dans cette installation.'));return}
    if(!mapPath)mapPath=projectWorld();
    const R=Math.min(w,h)/2-34,k=R/Math.min(175,Math.max(4,arc*1.02))*zoom;
    c.save();c.translate(w/2,h/2);c.rotate(-heading*Math.PI/180);c.scale(k,k);
    c.fillStyle='#1b6350';c.fill(mapPath.land,'evenodd');c.lineWidth=1/k;c.strokeStyle='#7fb39a';c.stroke(mapPath.land);
    c.lineWidth=.7/k;c.strokeStyle='#8fc0a955';c.stroke(mapPath.edge);
    c.strokeStyle='#f0cf8630';c.setLineDash([4/k,5/k]);
    const every=[250,500,1000,2500,5000].find(x=>x/111.2*k>62)||10000;
    for(let r=every;r/111.2*k<Math.hypot(w,h)/2&&r<20000;r+=every){c.beginPath();c.arc(0,0,r/111.2,0,7);c.stroke()}
    c.setLineDash([]);
    const x=arc*C.sin(q.az),y=-arc*C.cos(q.az);
    c.lineCap='round';c.strokeStyle='#0008';c.lineWidth=6/k;c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke();c.strokeStyle='#f6d88f';c.lineWidth=3/k;c.stroke();c.restore();
    const put=(az,a)=>{const t=(az-heading)*Math.PI/180;return [w/2+a*k*Math.sin(t),h/2-a*k*Math.cos(t)]};
    c.font='600 11.5px system-ui,sans-serif';c.textAlign='center';let named=0;
    const mark=put(q.az,arc),used=[[w/2,h/2,16,14],[...mark,24,24]];
    const hit=(X,Y,a,b)=>used.some(u=>Math.abs(u[0]-X)<u[2]+a&&Math.abs(u[1]-Y)<u[3]+b);
    // La ligne reste lisible : aucun nom ne la couvre.
    const [lx,ly]=[mark[0]-w/2,mark[1]-h/2],len=Math.hypot(lx,ly)||1;for(let i=14;i<len;i+=9)used.push([w/2+lx*i/len,h/2+ly*i/len,3,3]);
    for(const v of nearCities(k,Math.hypot(w,h)/2/k)){
      const [X,Y]=put(v.g.az,v.g.arc),half=c.measureText(v.name).width/2;
      if(X<4||X>w-4||Y<8||Y>h-8)continue;
      const spot=[[X,Y-13],[X+half+9,Y],[X-half-9,Y],[X,Y+14]].find(([a,b])=>a-half>6&&a+half<w-6&&b>12&&b<h-12&&!hit(a,b,half+3,8));
      if(!spot)continue;
      used.push([...spot,half+3,8],[X,Y,4,4]);c.fillStyle=v.way?'#f6d88f':'#d8e9df';c.beginPath();c.arc(X,Y,v.way?3:2.2,0,7);c.fill();c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#0b3b31cc';c.strokeText(v.name,spot[0],spot[1]+4);c.fillText(v.name,spot[0],spot[1]+4);
      if(++named>22)break;
    }
    kaabaMark(c,...mark);
    if(pose&&!spin){c.save();c.translate(w/2,h/2);c.rotate(pose.heading*Math.PI/180);const g=c.createRadialGradient(0,0,4,0,0,60);g.addColorStop(0,'#fff8');g.addColorStop(1,'#fff0');c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,60,-Math.PI/2-.42,-Math.PI/2+.42);c.fill();c.restore()}
    c.beginPath();c.arc(w/2,h/2,7,0,7);c.fillStyle='#fffdf3';c.fill();c.lineWidth=3;c.strokeStyle='#d7a63f';c.stroke();
    const [nx,ny]=[w/2+(R+17)*Math.sin(-heading*Math.PI/180),h/2-(R+17)*Math.cos(heading*Math.PI/180)];c.beginPath();c.arc(nx,ny,12,0,7);c.fillStyle='#f6d88f';c.fill();c.font='700 15px Georgia,serif';c.fillStyle='#0a3a2f';c.fillText('N',nx,ny+5);
    cv.setAttribute('aria-label',`Carte centrée sur ${p.label} : la Kaaba est à ${distance(q.km)}, vers ${C.windName(q.az)}`);
  }
  let cityKey='',cityList=[];
  function nearCities(k,far){
    if(!places){readPlaces().then(()=>{cityKey='';paintWay();loop()}).catch(()=>{});return []}
    const key=[mem.place.lat,mem.place.lon,Math.round(k*4)].join();if(key===cityKey)return cityList;cityKey=key;
    const p=mem.place,way=C.along(places,p),min=k>40?38:k>14?48:k>6?58:63;
    const pick=places.filter(x=>x.rank>=min).map(x=>({...x,g:C.sphere(p,x)})).filter(x=>x.g.arc<far).sort((a,b)=>b.rank-a.rank).slice(0,90);
    return cityList=[...way.map(x=>({...x,way:true,g:C.sphere(p,x)})),...pick];
  }
  function paintWay(){
    const chip=$('.qb-map .qb-chip');if(chip){chip.textContent=spin?'Suit l’appareil':'Nord en haut';chip.setAttribute('aria-pressed',String(spin));chip.hidden=!have()}
    const el=$('.qb-way');if(!el)return;const q=C.qibla(mem.place),w=places?C.along(places,mem.place):[];
    const names=w.map((x,i)=>i?x.name:C.near(x)),said=names.length>1?names.slice(0,-1).join(', ')+' et '+names[names.length-1]:names.join('');
    el.textContent=`${distance(q.km)} en ligne droite sur le globe.`+(said?` La ligne passe ${said}.`:'')+' Depuis le centre, directions et distances sont exactes.';
  }

  /* ---- Vue RA ---- */
  function askCamera(){
    if(stream||camera==='demande')return;
    if(bridge()){if(sens.on&&sens.camera===false){camera='absent';return paintRA()}camera='demande';send({action:'camera'})}else openCamera();
  }
  async function openCamera(){
    const el=$('.qb-ra video');if(!el||stream)return;
    if(!navigator.mediaDevices?.getUserMedia){camera='absent';return paintRA()}
    camera='demande';
    try{
      const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
      const box=$('.qb-ra video');
      if(!box||view!=='ra'){s.getTracks().forEach(t=>t.stop());camera='off';return}
      stream=s;video=box;box.srcObject=s;box.hidden=false;camera='on';box.onloadedmetadata=loop;box.play?.().catch(()=>{});
    }catch(er){camera=er?.name==='NotAllowedError'?'refus':'absent'}
    paintRA();loop();
  }
  function closeCamera(){stream?.getTracks().forEach(t=>t.stop());if(video)video.hidden=true;stream=null;video=null;camera='off'}
  function beacon(){const s=sunNow(),m=moonNow();return s.alt>3?{name:'soleil',the:'le soleil',...s}:m.alt>5&&m.lit>.1?{name:'lune',the:'la lune',...m}:null}
  function paintRA(){
    const el=$('.qb-ra-foot');if(!el)return;const b=beacon();
    const msg=!have()?'Cet appareil ne donne pas son orientation. Utilise le ciel ou la carte.':camera==='refus'?'Caméra refusée : la vue reste dessinée, et la direction est la même.':camera==='absent'?'Sans caméra, la vue est dessinée.':'';
    const html=(msg?`<p>${msg}</p>`:'')+(b?.name==='soleil'&&have()?'<p>Suis le soleil sur l’écran, jamais à l’œil nu.</p>':'')+(b&&have()?`<button type="button" class="qb-chip" data-qb="viser">${ic('aim',18)} Caler sur ${b.the}</button>`:'');
    if(el.innerHTML!==html)el.innerHTML=html;
  }
  function view3d(w,h){
    // Champ réel de la caméra, puis recadrage « cover » de l'image dans la page.
    const long=(sens.fov||66)/2;let vw=4,vh=3;
    if(video?.videoWidth){vw=video.videoWidth;vh=video.videoHeight}else if(h>w){vw=3;vh=4}
    const f=Math.max(vw,vh)/2/C.tan(long)*Math.max(w/vw,h/vh);
    return [2*Math.atan(w/2/f)*180/Math.PI,2*Math.atan(h/2/f)*180/Math.PI];
  }
  function drawRA(pose){
    const cv=$('.qb-ra canvas');if(!cv)return;const f=fit(cv);if(!f)return;const {c,w,h}=f;c.clearRect(0,0,w,h);
    const p=mem.place,q=way().az,[fx,fy]=view3d(w,h),look=cur||C.fromEuler(-q,90,0),rot=cur?sens.rot:0;
    const at=(az,alt)=>{const v=C.project(look,rot,az,alt,fx,fy);return v&&[w/2*(1+v.x),h/2*(1+v.y)]};
    const poly=(pts,fill)=>{if(pts.some(x=>!x))return;c.beginPath();pts.forEach((x,i)=>i?c.lineTo(...x):c.moveTo(...x));c.closePath();c.fillStyle=fill;c.fill()};
    const face=pose?pose.camera:q;
    if(camera!=='on'){
      const g=c.createLinearGradient(0,0,0,h),day=sunNow().alt>-3;g.addColorStop(0,day?'#2d6f86':'#071a24');g.addColorStop(1,day?'#e9d9a8':'#1b4650');c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let a=-70;a<70;a+=10)poly([at(face+a,0),at(face+a+10.2,0),at(face+a+10.2,-50),at(face+a,-50)],'#123f35');
    }
    // Tapis de lumière posé au sol, vers la Kaaba.
    for(let i=0;i<16;i++){const a=1.1*1.28**i,b=a*1.2,e=d=>-Math.atan(1.5/d)*180/Math.PI,x=d=>Math.atan(.42/d)*180/Math.PI;poly([at(q-x(a),e(a)),at(q+x(a),e(a)),at(q+x(b),e(b)),at(q-x(b),e(b))],`rgba(255,214,120,${.62-.022*i})`)}
    c.lineWidth=1.5;c.strokeStyle='#ffffffb0';c.fillStyle='#fff';c.textAlign='center';c.shadowColor='#000a';c.shadowBlur=5;
    let last=null;
    for(let a=-60;a<=60;a+=5){const az=Math.round((face+a)/5)*5,x=at(az,0),y=at(az,az%45?1.2:2.6);if(x&&last){c.beginPath();c.moveTo(...last);c.lineTo(...x);c.stroke()}last=x;if(!x||!y)continue;c.beginPath();c.moveTo(...x);c.lineTo(...y);c.stroke();const n=at(az,az%45?2.4:4.2);if(n&&az%15===0){c.font=(az%45?'600 12px':'700 19px')+' system-ui,sans-serif';c.fillText(az%45?C.mod(az)+'°':C.wind(az),...n)}}
    for(const [name,b,r,col] of [['soleil',sunNow(),17,'#ffc93c'],['lune',moonNow(),14,'#eef3f8']]){if(b.alt<0||name==='lune'&&b.lit<.05)continue;const x=at(b.az,b.alt);if(!x)continue;c.beginPath();c.arc(...x,r,0,7);c.lineWidth=3;c.strokeStyle=col;c.stroke();c.fillStyle=col;c.font='600 13px system-ui,sans-serif';c.fillText(name,x[0],x[1]+r+16)}
    const top=at(q,48),low=at(q,0);
    if(low&&top){const g=c.createLinearGradient(...low,...top);g.addColorStop(0,'#ffe09ae6');g.addColorStop(1,'#ffe09a00');c.strokeStyle=g;c.lineWidth=5;c.beginPath();c.moveTo(...low);c.lineTo(...top);c.stroke()}
    const off=C.turn(face,q);
    if(low&&low[0]>-20&&low[0]<w+20)kaabaMark(c,low[0],Math.max(58,Math.min(h-92,low[1]-34)),1.75);
    else{const right=off>0,x=right?w-40:40;kaabaMark(c,x,h/2,1.3);c.fillStyle='#ffe09a';c.beginPath();c.moveTo(x+(right?30:-30),h/2);c.lineTo(x+(right?21:-21),h/2-8);c.lineTo(x+(right?21:-21),h/2+8);c.fill();c.font='700 15px system-ui,sans-serif';c.fillText(Math.round(Math.abs(off))+'°',x,h/2+44)}
    c.shadowBlur=0;
    if(beacon()&&pose){c.strokeStyle='#fffc';c.lineWidth=1.5;c.beginPath();c.arc(w/2,h/2,24,0,7);c.moveTo(w/2-34,h/2);c.lineTo(w/2-14,h/2);c.moveTo(w/2+14,h/2);c.lineTo(w/2+34,h/2);c.stroke()}
  }
  function lockCamera(){
    const src=sens.g||sens.q,b=beacon();if(!src||!b)return;
    const pose=C.pose(src,sens.rot);
    if(Math.abs(pose.pitch-b.alt)>9){tell(`Mets ${b.the} dans le cercle, au centre. ${b.name==='soleil'?'Il':'Elle'} est à ${Math.round(b.alt)}° de haut.`);return}
    relock('camera',b.az,pose.camera,!!sens.g);
  }

  /* ---- Feuilles ---- */
  function sheet(kind,title,html){
    const d=$('.qb-sheet');if(!d)return;sheetKind=kind;
    d.innerHTML=`<div class="qb-sheet-in"><header><h2 id="qb-sheet-title">${title}</h2><button type="button" class="qb-round" data-qb="fermer" aria-label="Fermer">${ic('close')}</button></header>${html}</div>`;
    if(!d.open){d.showModal();pasF.prendre()}
  }
  // La touche Retour ferme la feuille, sans quitter l'écran.
  const pasF=pasDeFeuille('qibla',{get open(){return !!$('.qb-sheet')?.open},close(){closeSheet()}});
  function closeSheet(kind){const d=$('.qb-sheet');if(d?.open&&(!kind||kind===sheetKind)){d.close();sheetKind='';if(walkRun)endWalk()}}
  const cityRow=(p,i,text='')=>{
    const near=C.landmark(places,p,found),by=near?', '+(near.km<60?C.near(near):'vers '+near.name):'';
    return `<li><button type="button" data-qb="ville" data-i="${i}"><b>${esc(p.name)}</b><small>${esc([C.known(p,text),country(p.cc)+by].filter(Boolean).join(' · '))}</small></button></li>`;
  };
  let found=[];
  function placeSheet(){
    sheet('lieu','Ton lieu',`<button type="button" class="qb-main" data-qb="gps">${ic('aim')} Utiliser ma position</button><p class="qb-gps" role="status" hidden></p>
      <label class="qb-search">${ic('search')}<input type="search" placeholder="Chercher une ville" aria-label="Chercher une ville" autocomplete="off" enterkeyhint="search"></label><ul class="qb-cities"></ul>
      <details class="qb-point"><summary>Entrer des coordonnées</summary><form data-qb-form="point"><label>Latitude<input name="lat" inputmode="text" placeholder="14,6937" required></label><label>Longitude<input name="lon" inputmode="text" placeholder="-17,4441" required></label><button type="submit" class="qb-second">Valider</button><p class="qb-bad" role="alert"></p></form></details>
      <p class="qb-note">Ta position reste sur cet appareil. TURÂTH ne l’envoie nulle part.</p>`);
    readPlaces().then(()=>cities('')).catch(()=>{const u=$('.qb-cities');if(u)u.innerHTML='<li>La liste des villes manque dans cette installation.</li>'});
  }
  function cities(text){
    const ul=$('.qb-cities');if(!ul||!places)return;
    if(C.plain(text).length<2){const z=Intl.DateTimeFormat().resolvedOptions().timeZone;found=places.filter(p=>p.zone===z).sort((a,b)=>b.rank-a.rank).slice(0,6)}
    else found=C.searchPlaces(places,text,14);
    ul.innerHTML=found.map((p,i)=>cityRow(p,i,text)).join('')||'<li class="qb-none">Aucune ville de ce nom. Essaie une ville voisine : à cette distance, la direction ne change presque pas.</li>';
  }
  function tuneSheet(){
    const pr=precision(),m=mem.place&&model(),s=mem.place&&C.sun(mem.place,now());
    const state=!pr?'<p>Aucune boussole ne répond sur cet appareil. Le soleil, la marche et la carte donnent la direction sans elle.</p>':
      `<div class="qb-meter" data-grade="${C.grade(pr.deg)}"><b>${C.grade(pr.deg)}</b><span>Direction juste à ± ${Math.max(1,Math.round(pr.deg))}° près${lock?` · calée sur ${{marche:'ta marche',lune:'la lune'}[lock.src]||'le soleil'} il y a ${Math.max(1,Math.round((now()-lock.at)/60000))} min`:''}</span></div>
      ${sens.field&&m?`<p>Champ mesuré : <b>${Math.round(sens.field)} µT</b>. Attendu ici : <b>${Math.round(m.total)} µT</b>. ${pr.compass.cause==='metal'?'L’écart vient d’un métal ou d’un aimant tout proche.':'Rien ne perturbe la boussole.'}</p>`:''}`;
    sheet('calage','Précision',`${state}
      <section class="qb-way1"><h3>1 · Dessiner des 8</h3><div class="qb-eight" aria-hidden="true"><svg viewBox="0 0 120 60"><path d="M60 30C45 6 12 6 12 30s33 24 48 0 48-24 48 0-33 24-48 0z" fill="none" stroke="currentColor" stroke-width="3" opacity=".35"/><rect x="-7" y="-11" width="14" height="22" rx="3" fill="currentColor"/></svg></div><p>Bouge l’appareil en 8, trois ou quatre fois, loin des métaux et sans coque aimantée.</p></section>
      <section><h3>2 · Se caler sur le soleil</h3><p>${s&&s.alt>4?'Le plus sûr maintenant : l’erreur tombe à 2° et les aimants ne comptent plus.':'Possible dès que le soleil est levé.'}</p>${s&&s.alt>4?`<button type="button" class="qb-second" data-qb="ciel">${ic('sun')} Ouvrir le cadran solaire</button>`:''}</section>
      <section><h3>3 · Marcher tout droit</h3><p>Pointe le haut de l’appareil devant toi et marche 30 mètres dehors. Le GPS donne ta direction, sans boussole.</p><div class="qb-walk"></div></section>
      ${lock?`<button type="button" class="qb-second" data-qb="libre">Revenir à la boussole</button>`:''}`);
    paintWalk();
  }
  function startWalk(){
    walkRun={points:[],x:0,y:0,watch:null};
    if(bridge())send({action:'walk'});else if(navigator.geolocation)walkRun.watch=navigator.geolocation.watchPosition(p=>placed({lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,at:now()}),()=>gps('rien'),{enableHighAccuracy:true});
    paintWalk();
  }
  function endWalk(){if(!walkRun)return;if(walkRun.watch!=null)navigator.geolocation.clearWatch(walkRun.watch);send({action:'walkstop'});walkRun=null}
  function paintWalk(){
    const el=$('.qb-walk');if(!el)return;
    if(!walkRun){el.innerHTML=`<button type="button" class="qb-second" data-qb="marche">${ic('walk')} Commencer à marcher</button>`;return}
    const w=C.walk(walkRun.points);
    if(w?.ready){
      const q=C.qibla(mem.place||walkRun.points[0]).az,d=C.turn(w.az,q),h=C.mod(Math.atan2(walkRun.y,walkRun.x)*180/Math.PI),held=walkRun.x||walkRun.y;
      const gyro=!!sens.g;endWalk();
      if(held)relock('marche',w.az,h,gyro);
      el.innerHTML=`<p class="qb-strong">Tu marchais vers ${Math.round(w.az)}°. La Kaaba est à ${Math.round(Math.abs(d))}° ${side(d)} de ta marche.</p>`;return;
    }
    el.innerHTML=`<progress max="30" value="${Math.min(30,w?.metres||0)}"></progress><p>${!walkRun.points.length?'Attente du GPS…':w?`${Math.round(w.metres)} m${w.metres>=30?' · continue bien droit, le signal est moyen':' sur 30'}`:'Marche tout droit…'}</p><button type="button" class="qb-second" data-qb="finmarche">Arrêter</button>`;
  }

  /* ---- Gestes ---- */
  function click(ev){
    if(!sens.at&&mem.place)ask();
    const v=ev.target.closest('[data-qb-view]');if(v){view=v.dataset.qbView;repaint();return}
    const b=ev.target.closest('[data-qb]');
    if(!b){if(ev.target.matches('.qb-sheet'))closeSheet();return}
    const a=b.dataset.qb;
    if(a==='gps')locate();else if(a==='lieu')placeSheet();else if(a==='calage')tuneSheet();else if(a==='fermer')closeSheet();
    else if(a==='ville')choose(found[+b.dataset.i]);
    else if(a==='ciel'){closeSheet();view='ciel';repaint()}
    else if(a==='ombre')lockShadow();else if(a==='viser')lockCamera();
    else if(a==='libre'){lock=null;cur=null;closeSheet();slowPaint();tell('Retour à la boussole.')}
    else if(a==='marche')startWalk();else if(a==='finmarche'){endWalk();paintWalk()}
    else if(a==='plus'||a==='moins'){zoom=Math.max(.35,Math.min(24,zoom*(a==='plus'?1.7:1/1.7)));loop()}
    else if(a==='tourne'){spin=!spin;mem.spin=spin;keep();paintWay();loop()}
  }
  function submit(ev){
    const f=ev.target.closest('[data-qb-form]');if(!f)return;ev.preventDefault();
    const n=x=>{const t=x.value.trim().replace(',','.');return /^-?\d{1,3}(\.\d+)?$/.test(t)?Number(t):NaN},p={lat:n(f.lat),lon:n(f.lon)};
    if(!C.valid(p)){f.querySelector('.qb-bad').textContent='Latitude entre -90 et 90, longitude entre -180 et 180.';return}
    choose({...p,name:'Point choisi',src:'point',acc:20});
  }
  let pinch=0;
  function touch(ev){
    if(!ev.target.closest('.qb-map canvas')||ev.touches.length!==2){pinch=0;return}
    ev.preventDefault();const d=Math.hypot(ev.touches[0].clientX-ev.touches[1].clientX,ev.touches[0].clientY-ev.touches[1].clientY);
    if(pinch){zoom=Math.max(.35,Math.min(24,zoom*d/pinch));loop()}pinch=d;
  }
  function visible(){
    if(!root)return;
    if(document.hidden){closeCamera();return}
    if(view==='ra'&&mem.place)askCamera();slowPaint();
  }
  const resize=()=>loop();
  function leave(){
    if(!root)return;
    closeCamera();endWalk();stop();clearInterval(slow);clearTimeout(shown);
    document.removeEventListener('visibilitychange',visible);removeEventListener('resize',resize);root=null;
  }
  function mount(p,id){
    if(p!=='qibla'){leave();return}
    leave();root=document.querySelector('.qb');if(!root)return;
    load();view=VIEWS.some(v=>v[0]===id)?id:'boussole';zoom=1;gpsState='';
    root.addEventListener('click',click);root.addEventListener('submit',submit);root.addEventListener('input',ev=>{if(ev.target.type==='search')cities(ev.target.value)});
    root.addEventListener('touchmove',touch,{passive:false});root.querySelector('.qb-sheet').addEventListener('close',()=>{sheetKind='';endWalk();pasF.rendre()});
    document.addEventListener('visibilitychange',visible);addEventListener('resize',resize);
    start();repaint();let beat=0;slow=setInterval(()=>{if(view==='boussole'||++beat%10===0)slowPaint()},2000);
    // Une position GPS de plus d'une heure se rafraîchit sans rien demander.
    if(mem.place?.src==='gps'&&now()-mem.place.at>3600000)locate(true);
  }
  // Les heures de prière se servent de la même liste de villes.
  return {page,mount,villes:readPlaces};
})();
