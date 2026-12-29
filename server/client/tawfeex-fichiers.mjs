// Les photos, les voix et les vidéos de Tawfeex : préparées sur l'appareil, puis déposées. Une photo est redessinée en deux tailles,
// sans le lieu ni la date qu'un téléphone y inscrit ; une voix garde son onde, dessinée avant même d'être téléchargée.
const GRANDE=1280,PETITE=560;
const ext=t=>({'image/webp':'webp','image/jpeg':'jpg','audio/webm':'webm','audio/mp4':'m4a','video/mp4':'mp4','video/webm':'webm'})[String(t).split(';')[0]];
const enBlob=(c,type,q)=>new Promise(ok=>c.toBlob(ok,type,q));
async function encoder(c,q){
 // Safari ne sait pas écrire le WebP : il rend alors du PNG, trop lourd. On passe au JPEG.
 let b=await enBlob(c,'image/webp',q);
 if(!b||b.type!=='image/webp')b=await enBlob(c,'image/jpeg',q);
 if(!b)throw new Error('Cette image ne peut pas être préparée sur cet appareil.');
 return b;
}
function reduire(source,w,h,cote){
 const r=Math.min(1,cote/Math.max(w,h)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(w*r));c.height=Math.max(1,Math.round(h*r));
 const g=c.getContext('2d');if(!g)throw new Error('Mémoire insuffisante pour préparer cette image.');
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(source,0,0,c.width,c.height);
 return c;
}
function moyenne(c){
 const p=document.createElement('canvas');p.width=p.height=1;const g=p.getContext('2d');g.drawImage(c,0,0,1,1);
 return '#'+[...g.getImageData(0,0,1,1).data.slice(0,3)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
const image=url=>new Promise((ok,non)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>non(new Error('Cette image ne s’ouvre pas. Essaie en JPG ou en PNG.'));i.src=url});
export async function photo(fichier){
 if(fichier.size>40e6)throw new Error('Cette photo est trop lourde. Choisis-en une de moins de 40 Mo.');
 const url=URL.createObjectURL(fichier);
 try{
  const i=await image(url),w=i.naturalWidth,h=i.naturalHeight;
  if(!w||!h)throw new Error('Cette image ne s’ouvre pas. Essaie en JPG ou en PNG.');
  const g=reduire(i,w,h,GRANDE),p=reduire(g,g.width,g.height,PETITE),[bg,bp]=await Promise.all([encoder(g,.8),encoder(p,.74)]);
  return {t:'i',w:g.width,h:g.height,c:moyenne(p),grande:bg,petite:bp,url:URL.createObjectURL(bp)};
 }finally{URL.revokeObjectURL(url)}
}
// L'appareil photo inscrit souvent dans une vidéo MP4 le lieu, la date et son modèle. Ces cases sont vidées avant l'envoi : la taille, l'image et le son ne changent pas.
export function sansTrace(o){
 const d=new DataView(o.buffer,o.byteOffset,o.byteLength);
 (function voir(de,fin){
  while(de+8<=fin){
   let t=d.getUint32(de),tete=8;
   if(t===1){if(de+16>fin)return;t=d.getUint32(de+8)*4294967296+d.getUint32(de+12);tete=16}else if(!t)t=fin-de;
   if(t<tete||de+t>fin)return;
   const nom=String.fromCharCode(...o.subarray(de+4,de+8));
   if(nom==='moov'||nom==='trak')voir(de+tete,de+t);
   else if(nom==='udta'||nom==='meta'||nom==='uuid'){o.set([102,114,101,101],de+4);o.fill(0,de+tete,de+t)} // « free » : une case vide, que tout lecteur saute
   de+=t;
  }
 })(0,o.length);
 return o;
}
export async function film(fichier){
 // Un iPhone donne ses vidéos au format QuickTime : le même rangement que le MP4, sous un autre nom.
 const type=String(fichier.type).split(';')[0].replace('quicktime','mp4');
 if(!['video/mp4','video/webm'].includes(type))throw new Error('Cette vidéo n’est pas dans un format que tous les téléphones savent lire. Choisis-en une en MP4.');
 if(fichier.size>8e6)throw new Error('Cette vidéo pèse plus de 8 Mo. Raccourcis-la, ou choisis une qualité plus légère.');
 const url=URL.createObjectURL(fichier),v=document.createElement('video');
 v.muted=true;v.playsInline=true;v.preload='auto';
 const attendre=(quoi,ms)=>new Promise((ok,non)=>{const t=setTimeout(()=>non(new Error('Cette vidéo ne s’ouvre pas sur cet appareil.')),ms);v.addEventListener(quoi,()=>{clearTimeout(t);ok()},{once:true});v.addEventListener('error',()=>{clearTimeout(t);non(new Error('Cette vidéo ne s’ouvre pas sur cet appareil.'))},{once:true})});
 try{
  let p=attendre('loadeddata',15000);v.src=url;v.load();await p;
  const s=Number.isFinite(v.duration)?v.duration:0;
  if(s>180)throw new Error('Trois minutes au plus pour une vidéo.');
  if(s>1){p=attendre('seeked',8000);v.currentTime=Math.min(1,s/3);await p.catch(()=>{})}
  const c=reduire(v,v.videoWidth,v.videoHeight,720),b=await encoder(c,.76);
  return {t:'f',w:v.videoWidth,h:v.videoHeight,s:Math.max(1,Math.round(s)),c:moyenne(c),film:new Blob([type==='video/mp4'?sansTrace(new Uint8Array(await fichier.arrayBuffer())):fichier],{type}),affiche:b,url:URL.createObjectURL(b)};
 }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}

// ---- La voix ----
export const DUREE=120;
export const microPossible=()=>!!(globalThis.navigator&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&globalThis.MediaRecorder);
// L'AAC d'abord : il se lit partout, même sur un vieil iPhone.
const formatVoix=()=>['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
// L'onde : quarante-huit hauteurs, de 0 à z.
export function onde(niveaux,n=48){
 if(!niveaux.length)niveaux=[0];
 const pics=Array.from({length:n},(_,i)=>{const a=Math.floor(i*niveaux.length/n),b=Math.max(a+1,Math.floor((i+1)*niveaux.length/n));return Math.max(...niveaux.slice(a,b))});
 const haut=Math.max(.02,...pics);
 return pics.map(x=>Math.max(1,Math.min(35,Math.round(35*Math.sqrt(x/haut)))).toString(36)).join('');
}
// Un enregistrement. battement(niveau de 0 à 1, secondes) à chaque dessin ; fini(voix) quand il s'arrête, seul au bout de deux minutes.
// « pret » se tient quand le micro écoute. On peut tout jeter avant : si le téléphone donne l'accès ensuite, le micro se referme aussitôt.
export function dicter({battement,fini}){
 let jeter=false,stop=()=>{};
 const pret=(async()=>{
  let flux;
  try{flux=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
  catch(e){if(jeter)return;throw new Error(e&&e.name==='NotAllowedError'?'Le micro n’est pas autorisé. Autorise-le pour TURÂTH dans les réglages du téléphone.':e&&e.name==='NotFoundError'?'Aucun micro trouvé sur cet appareil.':'Le micro est déjà utilisé ou indisponible.')}
  const fermer=()=>{for(const p of flux.getTracks())p.stop()};
  if(jeter){fermer();return}
  const type=formatVoix(),r=new MediaRecorder(flux,{...(type?{mimeType:type}:{}),audioBitsPerSecond:40000}),morceaux=[],niveaux=[];
  const ctx=new (window.AudioContext||window.webkitAudioContext)(),ana=ctx.createAnalyser();ana.fftSize=1024;ctx.createMediaStreamSource(flux).connect(ana);
  const t=new Float32Array(ana.fftSize),debut=performance.now();let actif=true,secondes=0;
  const ranger=()=>{fermer();void ctx.close().catch(()=>{})};
  const tic=setInterval(()=>{
   if(ana.getFloatTimeDomainData)ana.getFloatTimeDomainData(t);
   let s=0;for(const x of t)s+=x*x;
   const n=Math.min(1,Math.sqrt(s/t.length)*3.2);niveaux.push(n);secondes=(performance.now()-debut)/1000;
   battement(n,secondes);if(secondes>=DUREE)stop();
  },80);
  stop=()=>{if(!actif)return;actif=false;clearInterval(tic);secondes=(performance.now()-debut)/1000;try{r.stop()}catch{ranger()}};
  r.ondataavailable=e=>{if(e.data&&e.data.size)morceaux.push(e.data)};
  r.onstop=()=>{
   ranger();if(jeter)return;
   const simple=String(r.mimeType||type||'audio/webm').split(';')[0],b=new Blob(morceaux,{type:simple==='video/mp4'?'audio/mp4':simple==='video/webm'?'audio/webm':simple});
   fini(secondes<.8||!b.size?null:{t:'v',s:Math.max(1,Math.round(secondes)),o:onde(niveaux),voix:b,url:URL.createObjectURL(b)});
  };
  r.start(1000);
 })();
 return {pret,arreter:()=>stop(),annuler(){jeter=true;stop()}};
}

// ---- Déposer ---- Ce qui est déjà parti n'est pas renvoyé quand on réessaie : chaque fichier garde son nom. « arret » coupe l'envoi.
const PARTS=['petite','grande','film','affiche','voix'];
// Les noms déposés depuis l'ouverture : la publication qui les attend n'est peut-être pas encore partie.
export const deposes=new Set();
export async function deposer(api,pieces,avance=()=>{},arret){
 const moi=api.userId(),reste=p=>p.depot?0:PARTS.reduce((n,k)=>n+(p.faits?.[k]?0:p[k]?.size||0),0),total=pieces.reduce((n,p)=>n+reste(p),0);let fait=0;
 const part=async(p,k)=>{
  const faits=p.faits??={};
  if(!faits[k]){const nom=moi+'/'+crypto.randomUUID()+'.'+ext(p[k].type);await api.deposer(nom,p[k],arret);deposes.add(nom);faits[k]=nom;fait+=p[k].size;avance(total?fait/total:1)}
  return faits[k];
 };
 // Si l'un des deux fichiers échoue, l'autre finit : son nom servira au prochain essai.
 const tous=async l=>{const r=await Promise.allSettled(l),x=r.find(y=>y.status==='rejected');if(x)throw x.reason;return r.map(y=>y.value)};
 const liste=[];
 for(const p of pieces){
  if(arret?.aborted)throw Object.assign(new Error('Envoi arrêté.'),{name:'AbortError'});
  if(!p.depot){
   if(p.t==='i'){const [a,b]=await tous([part(p,'petite'),part(p,'grande')]);p.depot={t:'i',p:a,g:b,w:p.w,h:p.h,c:p.c}}
   else if(p.t==='v')p.depot={t:'v',p:await part(p,'voix'),s:p.s,o:p.o};
   else p.depot={t:'f',p:await part(p,'film'),a:await part(p,'affiche'),s:p.s,w:p.w,h:p.h};
  }
  liste.push(p.depot);
 }
 avance(1);
 return liste;
}
// Le serveur ne trouve plus un fichier déjà déposé : on oublie son nom, il repartira au prochain essai. Rien à renvoyer pour une pièce d'origine, dont on n'a que l'adresse.
export function refaire(pieces){
 const l=pieces.filter(p=>p.depot&&PARTS.some(k=>p[k]));for(const p of l){delete p.depot;p.faits={}}
 return l.length>0;
}
// Déposer, puis dire au serveur ce qui a été déposé. Un seul second essai, et seulement si c'est un fichier qui manque.
export async function envoyer(api,pieces,avance,arret,dire){
 const ms=await deposer(api,pieces,avance,arret);
 try{return await dire(ms)}catch(x){if(x?.raison!=='medias'||!refaire(pieces))throw x;return dire(await deposer(api,pieces,avance,arret))}
}
export function oublier(p){if(p.url&&!p.depuis)URL.revokeObjectURL(p.url)}
