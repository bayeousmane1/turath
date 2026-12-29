/* Studio de répétition : le son. Lecture qui saute les coupes, boucle A↔B, micro, rendu, envoi.
   La voix n'est jamais déformée : la vitesse change, la hauteur reste. */
const StudioSon=(C=>{
'use strict';
const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext,AC=window.AudioContext||window.webkitAudioContext;
const LOURD=160e6;
async function decoder(blob,taux){
 if(!OAC)throw Error('Cet appareil ne sait pas analyser un son.');
 if(blob.size>LOURD)throw Error('Ce fichier est trop lourd (plus de 160 Mo). Coupe-le en deux parties.');
 try{return await new OAC(1,1,taux).decodeAudioData(await blob.arrayBuffer())}
 catch{throw Error('Ce son n’est pas lisible ici. Essaie un MP3, un M4A, un WAV ou un vocal OGG/OPUS.')}
}
function mono(b){
 const n=b.length,k=b.numberOfChannels,m=new Float32Array(n);
 for(let c=0;c<k;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)m[i]+=d[i]/k}
 return m
}
/* Un long enregistrement se décode une minute à la fois (tranches.js) : d'un seul coup, il prendrait toute la mémoire de l'appareil. */
const COURT=5*60e3;
async function parTranches(blob){
 if(!OAC||blob.size>LOURD||blob.size<4e5)return null;
 const t=StudioTranches.lire(new Uint8Array(await blob.arrayBuffer()));
 return t&&t.duree>COURT?t:null
}
async function* parcourir(t,taux,utile=()=>true){
 const l=StudioTranches.tranches(t,taux);
 for(const [i,x] of l.entries()){
  if(!utile(x))continue;
  const m=mono(await decoder(new Blob([x.octets()]),taux)),e=x.f-x.d-m.length,ecart=Math.abs(e)>2?e:0;      // un ou deux échantillons : un arrondi, pas un départ décalé
  // Tout décodeur rend ce qu'on lui a donné, à quelques centièmes de seconde près. Sinon, ce son se lira d'un seul coup.
  if(Math.abs(ecart)>taux*.15)throw Error('tranche');
  const o=x.d+ecart;yield {m:m.subarray(Math.max(0,x.de-o),x.a-o),de:Math.max(x.de,o),fait:(i+1)/l.length}
 }
}
/* Un format qui ne se découpe pas : s'il est trop long pour cet appareil, on n'en lit que la durée, sans décoder. */
const TENABLE=Math.min(8,navigator.deviceMemory||4)*8*60e3;
const tropLong=blob=>new Promise(r=>{
 if(blob.size<TENABLE*1.5)return r(0);      // même la voix la plus serrée prend plus de 1,5 Ko par seconde : ce fichier est court
 const a=new Audio(),u=URL.createObjectURL(blob),fin=ms=>{clearTimeout(w);a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');a.load();URL.revokeObjectURL(u);r(ms>TENABLE?ms:0)},w=setTimeout(()=>fin(0),5000);
 a.preload='metadata';a.onloadedmetadata=()=>fin(Number.isFinite(a.duration)?Math.round(a.duration*1000):0);a.onerror=()=>fin(0);a.src=u;a.load()
});
/* Durée, onde à dessiner et niveau tous les 20 ms (pour proposer les silences). `dire` reçoit l'avancement, de 0 à 1, quand c'est long. */
async function analyser(blob,points=C.POINTS,dire){
 const t=await parTranches(blob);
 if(t)try{
  const duree=Math.round(t.duree),fins=new Uint8Array(Math.ceil(duree/20)),pas=8000*t.duree/1000/fins.length;
  for await(const x of parcourir(t,8000)){
   for(let i=0;i<x.m.length;i++){const v=Math.min(255,Math.round(Math.abs(x.m[i])*255)),k=Math.min(fins.length-1,Math.floor((x.de+i)/pas));if(v>fins[k])fins[k]=v}
   dire?.(x.fait)
  }
  return {duree,onde:C.ecrire64(C.extrait(fins,duree,0,duree,points)),niveaux:fins,pas:20}
 }catch{}
 const long=await tropLong(blob);if(long)return {duree:long,onde:'',niveaux:new Uint8Array(0),pas:20,long:true};
 const b=await decoder(blob,8000),m=mono(b),duree=Math.round(b.duration*1000);
 if(duree<300)throw Error('Ce son est trop court.');
 return {duree,onde:C.ecrire64(C.niveaux(m,points)),niveaux:C.niveaux(m,Math.max(1,Math.ceil(duree/20))),pas:20}
}
/* Un essai enregistré devient un WAV : sa durée est exacte, on peut s'y déplacer, et toute messagerie le lit. */
async function versWav(blob){
 const b=await decoder(blob,24000),m=mono(b);
 return {blob:new Blob([C.wav([m],24000)],{type:'audio/wav'}),duree:Math.round(b.duration*1000),onde:C.ecrire64(C.niveaux(m,160))}
}
/* Le son nettoyé : les passages gardés, collés avec un fondu très court. L'original ne change pas. */
async function rendre(blob,segs,dire){
 const total=C.longueur(segs),taux=total>45*60e3?16000:total>20*60e3?22050:32000,t=await parTranches(blob);
 if(t)try{
  const w=C.monteur(segs,taux,Math.round(t.duree/1000*taux));
  for await(const x of parcourir(t,taux,x=>w.utile(x.de,x.a))){w.poser(x.m,x.de);dire?.(x.fait)}
  return new Blob([w.fin()],{type:'audio/wav'})
 }catch{}
 if(await tropLong(blob))throw Error('Cet enregistrement est trop long pour cet appareil. Envoie la répétition entière, ou coupe le fichier en deux.');
 return new Blob([C.wav(C.monter([mono(await decoder(blob,taux))],taux,segs),taux)],{type:'audio/wav'})
}

function lecteur(nom){
 const a=new Audio();a.preload='auto';
 for(const k of ['preservesPitch','webkitPreservesPitch','mozPreservesPitch'])if(k in a)a[k]=true;
 let url='',segs=[],boucle=null,stop=null,vitesse=1,volume=1,horloge=0,fondu=0,repons=0,ecoute={},pret=false;
 const ms=()=>a.currentTime*1000,dire=(n,...v)=>{try{ecoute[n]?.(...v)}catch(e){console.error(e)}};
 function saut(vers){a.volume=0;a.currentTime=vers/1000;clearTimeout(fondu);fondu=setTimeout(()=>{a.volume=volume},C.FONDU)}
 function finir(){a.pause();clearInterval(horloge);horloge=0;dire('etat',false);dire('fin')}
 function tic(){
  if(a.paused&&!repons)return;
  const t=ms(),marge=28*vitesse;
  if(stop!=null&&t>=stop-marge)return finir();
  if(boucle&&t>=boucle.b-marge){
   if(boucle.repons&&!repons){
    // Écoute, puis à toi : le passage se tait le temps de le redire, puis il revient.
    const attente=(boucle.b-boucle.a)/vitesse+400;a.pause();repons=Date.now()+attente;dire('repons',attente);
    setTimeout(()=>{if(!repons)return;repons=0;dire('repons',0);a.currentTime=boucle.a/1000;a.play().catch(()=>{})},attente);
   }else if(!boucle.repons)saut(boucle.a);
   return
  }
  const s=C.suite(segs,t+marge);
  if(s===null)return finir();
  if(s>t+marge+1)saut(s);
  dire('temps',ms())
 }
 a.addEventListener('play',()=>{dispatchEvent(new CustomEvent('turath-son',{detail:nom}));clearInterval(horloge);horloge=setInterval(tic,24);dire('etat',true)});
 a.addEventListener('pause',()=>{if(!repons){clearInterval(horloge);horloge=0;dire('etat',false)}});
 a.addEventListener('ended',finir);
 a.addEventListener('loadedmetadata',()=>{pret=true});
 const autre=e=>{if(e.detail!==nom)pause()};
 addEventListener('turath-son',autre);
 function pause(){repons=0;dire('repons',0);a.pause()}
 return {
  charger(blob){pause();pret=false;if(url)URL.revokeObjectURL(url);url=blob?URL.createObjectURL(blob):'';if(url)a.src=url;else a.removeAttribute('src');a.load()},
  regler(r){
   if('segs' in r)segs=r.segs;if('boucle' in r)boucle=r.boucle;if('stop' in r)stop=r.stop;
   if('vitesse' in r){vitesse=r.vitesse;a.defaultPlaybackRate=a.playbackRate=vitesse}
   if('volume' in r){volume=r.volume;a.volume=volume}
  },
  ecouter(e){ecoute=e},
  async jouer(depuis){
   repons=0;
   if(depuis!=null)a.currentTime=depuis/1000;
   const t=ms(),s=boucle&&(t<boucle.a-5||t>=boucle.b-40)?boucle.a:C.suite(segs,t);
   if(s===null)a.currentTime=(segs[0]?.[0]||0)/1000;else if(Math.abs(s-t)>1)a.currentTime=s/1000;
   a.playbackRate=vitesse;a.volume=volume;
   try{await a.play()}catch(e){if(e.name!=='AbortError')throw Error('La lecture n’a pas pu commencer.')}
  },
  pause,aller(t){a.currentTime=Math.max(0,t)/1000;dire('temps',t)},
  ms,joue:()=>!a.paused||!!repons,
  fermer(){pause();clearInterval(horloge);removeEventListener('turath-son',autre);if(url)URL.revokeObjectURL(url);a.removeAttribute('src');a.load()}
 }
}

/* ---- Pont Android, s'il existe ---- */
const pont=()=>window.TurathStudio||null;
let serie=0;const attentes=new Map(),evenements=new Set();
function brancher(){
 const p=pont();if(!p||p.onmessage)return;
 p.onmessage=e=>{let o;try{o=JSON.parse(e.data)}catch{return}
  if(o.event){for(const f of evenements)f(o);return}
  const ok=attentes.get(o.i);if(ok){attentes.delete(o.i);ok(o)}}
}
function demander(o,delai=20000){
 brancher();
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('L’application ne répond pas.'))},delai);pont().postMessage(JSON.stringify({...o,i}))})
}
const base64=o=>{let s='';for(let i=0;i<o.length;i+=0x8000)s+=String.fromCharCode.apply(null,o.subarray(i,i+0x8000));return btoa(s)};

/* ---- Micro ---- */
async function micro(){
 if(pont()){const r=await demander({op:'micro'},120000);if(!r.ok)throw Error(r.e==='reglages'?'Le micro est refusé. Autorise-le pour TURÂTH dans les réglages d’Android.':'Sans le micro, tu ne peux pas te tester.')}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Cet appareil ne permet pas d’enregistrer ici.');
 // La voix brute d'abord (sans réduction de bruit, qui abîme le chant) ; si l'appareil refuse ces réglages, le micro tel quel.
 let flux,panne;
 for(const c of [{audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true},video:false},{audio:true,video:false}]){
  try{flux=await navigator.mediaDevices.getUserMedia(c);break}catch(e){panne=e;if(!/Overconstrained|Constraint|TypeError/i.test(e?.name||''))break}
 }
 if(!flux){
  // Le message dit ce qui bloque vraiment, avec le nom de la panne pour pouvoir la signaler.
  const n=String(panne?.name||'');
  throw Error((/NotAllowed|Security/.test(n)?'Android n’a pas donné le micro à cet écran. Ferme TURÂTH, rouvre-la, puis réessaie.':/NotFound/.test(n)?'Cet écran ne trouve aucun micro. Installe la dernière version de TURÂTH, puis réessaie.':/NotReadable|Abort/.test(n)?'Le micro est occupé par une autre application (appel, dictée, enregistreur). Ferme-la, puis réessaie.':'Le micro n’a pas démarré. Réessaie.')+(n?' ('+n+')':''))
 }
 const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t)),parts=[];
 const r=new MediaRecorder(flux,type?{mimeType:type,audioBitsPerSecond:128000}:{});
 r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
 let ctx,sonde,tampon;
 try{ctx=new AC();sonde=ctx.createAnalyser();sonde.fftSize=512;tampon=new Uint8Array(512);ctx.createMediaStreamSource(flux).connect(sonde)}catch{}
 const lacher=()=>{for(const t of flux.getTracks())t.stop();ctx?.close().catch(()=>{})};
 return {
  demarrer(){r.start(300)},
  niveau(){if(!sonde)return 0;sonde.getByteTimeDomainData(tampon);let m=0;for(const v of tampon)m=Math.max(m,Math.abs(v-128));return m/128},
  arreter:()=>new Promise(ok=>{r.onstop=()=>{lacher();ok(new Blob(parts,{type:r.mimeType||type||'audio/webm'}))};try{r.stop()}catch{lacher();ok(new Blob(parts))}}),
  annuler(){r.onstop=null;try{if(r.state!=='inactive')r.stop()}catch{}lacher()}
 }
}

/* ---- Envoi : WhatsApp dans l'application, sinon le partage du navigateur, sinon un fichier à joindre soi-même ---- */
function telecharger(blob,nom){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
async function envoyer(blob,nom,texte,whatsapp=true){
 if(pont()){
  let r=await demander({op:'debut',nom,texte});
  for(let p=0;r.ok&&p<blob.size;p+=262144)r=await demander({op:'bloc',d:base64(new Uint8Array(await blob.slice(p,p+262144).arrayBuffer()))});
  if(r.ok)r=await demander({op:'fin',whatsapp});
  if(!r.ok)throw Error(r.e==='place'?'Il n’y a plus assez de place pour préparer l’envoi.':'L’envoi n’a pas pu s’ouvrir.');
  return r.par
 }
 const f=new File([blob],nom,{type:blob.type});
 if(navigator.canShare?.({files:[f]}))try{await navigator.share({files:[f],text:texte});return 'partage'}catch(e){if(e.name==='AbortError')return ''}
 telecharger(blob,nom);
 try{await navigator.clipboard.writeText(texte)}catch{}
 return 'fichier'
}
/* ---- Reçu par « Partager vers TURÂTH » : des vocaux, ou les textes et les sons d'une œuvre ---- */
async function recus(){if(!pont())return [];try{return (await demander({op:'recus'},6000)).fichiers||[]}catch{return []}}
async function recu(f){
 let b=new Blob([]),parts=[],pos=0,n=0;
 for(;;){const r=await demander({op:'lire',n:f.n,pos});if(!r.ok)throw Error('Ce fichier n’a pas pu être lu : partage-le de nouveau.');
  const o=Uint8Array.from(atob(r.d),c=>c.charCodeAt(0));parts.push(o);pos+=o.length;n+=o.length;
  if(n>8e6){b=new Blob([b,...parts]);parts=[];n=0}      // un long enregistrement ne s'entasse pas en mémoire
  if(r.fin||!o.length)break}
 return new File([b,...parts],f.nom||'vocal',{type:f.type||(f.sorte==='texte'?'text/plain':'audio/ogg')})
}
const viderRecus=()=>pont()?demander({op:'vider'}).catch(()=>{}):null;
const surEvenement=f=>{brancher();evenements.add(f)};
return {analyser,versWav,rendre,lecteur,micro,envoyer,telecharger,recus,recu,viderRecus,surEvenement,natif:()=>!!pont()}
})(StudioCoeur);
