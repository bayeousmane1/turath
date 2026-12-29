/* TURÂTH, édition web (iPhone, iPad, navigateur). Ce que l'application Android confie au téléphone est fait ici par le navigateur :
   le lien avec le serveur, le partage, l'écran qui reste allumé, l'installation sur l'écran d'accueil et le mode hors connexion.
   Ce fichier est chargé avant l'application ; l'application Android ne le contient pas. */
(()=>{
'use strict';
if(location.origin==='https://appassets.androidplatform.net')return;
const API='__API__',CLE='__CLE__',PAGES='__PAGES__';
const NOMS={kamil:[60000,4194304,20000],dollu:[900000,4194304,29000],seance:[40000,262144,24000],wirds:[4000,41943040,30000]};
const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installee=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
/* Safari grossit toute la page dès qu'on touche un champ écrit en petit, et ne revient pas. Cette limite l'en empêche ;
   dans Safari, on agrandit toujours en écartant deux doigts. */
if(ios){const v=document.querySelector('meta[name=viewport]');if(v&&!/maximum-scale/.test(v.content))v.content+=', maximum-scale=1'}

/* ── Affichage agrandi : la feuille est écrite pour le moteur d'Android, où une part de fenêtre grossit avec la page et où un seuil de conteneur
   se compare à la largeur d'avant l'agrandissement. Safari fait l'inverse. On mesure à chaque changement de taille, avant que l'écran ne se
   dessine, et la feuille suit : --lv-fois pour les parts de fenêtre, tw-z… pour les seuils (voir « agrandissement » dans edition.py). ── */
const racine=document.documentElement;
let taille='1',seuils='';
function compter(){
 const lue=racine.style.getPropertyValue('--lv-zoom')||'1',z=+lue;
 if(!document.body||lue===taille&&(!seuils||racine.classList.contains(seuils)))return;
 taille=lue;seuils='';
 for(const c of [...racine.classList])if(c.startsWith('tw-z'))racine.classList.remove(c);
 racine.style.removeProperty('--lv-fois');
 if(!(z>1))return;
 const g=document.createElement('div'),d=document.createElement('div'),i=document.createElement('i'),f=document.createElement('div'),large=e=>e.getBoundingClientRect().width;
 g.className='tw-gabarit';f.className='tw-fenetre';d.append(i);g.append(d);document.body.append(g,f);
 const cent=large(g),fois=cent&&large(f)?racine.clientWidth*cent/100/large(f):1;
 if(Math.abs(fois-1)>.05)racine.style.setProperty('--lv-fois',String(Math.abs(fois-z)<.05?z:Math.round(fois*1000)/1000));
 if(cent&&large(i)/cent>.3){seuils='tw-z'+Math.round(z*100);racine.classList.add(seuils)}
 g.remove();f.remove()
}
new MutationObserver(compter).observe(racine,{attributes:true,attributeFilter:['style','class']});

/* ── Le serveur : une seule adresse par rubrique, la clé publique, rien d'autre. ── */
async function appel(nom,corps,delai){
 const r=NOMS[nom];
 if(!r||typeof corps!=='string'||corps.length>r[0])throw Error('bad');
 const fin=new AbortController(),h=setTimeout(()=>fin.abort(),delai||r[2]);
 try{
  const rep=await fetch(API+nom,{method:'POST',headers:{apikey:CLE,'Content-Type':'application/json',Accept:'application/json'},body:corps,
   signal:fin.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(rep.status!==200)throw Error('reseau');
  const t=await rep.text();
  if(t.length>r[1])throw Error('reseau');
  return t
 }finally{clearTimeout(h)}
}

/* ── Wirds : le catalogue publié se reçoit comme dans l'application Android (WirdCatalogue.java). Le site en sert une copie entière, à côté
   de l'application ; le serveur dit ce qui est publié maintenant et ne donne que ce qui a changé depuis. L'un des deux suffit : la page
   décide de ce qu'elle garde. Une lecture seule : rien n'est dit du lecteur. ── */
let wirdsEnCours=false;
async function copieDuSite(){
 const fin=new AbortController(),h=setTimeout(()=>fin.abort(),30000);
 try{
  const rep=await fetch('../wirds/catalogue.json',{cache:'no-cache',credentials:'omit',redirect:'error',signal:fin.signal}),x=rep.status===200?await rep.json():null;
  return x&&Array.isArray(x.list)&&Array.isArray(x.packs)?x:null
 }catch{return null}finally{clearTimeout(h)}
}
async function wirds(){
 if(wirdsEnCours)return;
 wirdsEnCours=true;
 const lire=async(corps,delai)=>{const x=JSON.parse(await appel('wirds',JSON.stringify(corps),delai));if(!Array.isArray(x))throw 0;return x};
 const [copie,liste]=await Promise.all([copieDuSite(),lire({p_action:'list'},15000).catch(()=>null)]),packs=[];
 try{
  const la=new Map((copie?copie.list:[]).map(m=>[m.id,m.changed])),ids=(liste||[]).filter(m=>!m.changed||la.get(m.id)!==m.changed).map(m=>m.id);
  for(let i=0;i<ids.length;i+=40)packs.push(...await lire({p_action:'get',p_data:{ids:ids.slice(i,i+40)}}))
 }catch{/* Ce qui manque se redemandera : la page garde ce qu'elle a. */}
 const brut=liste||copie?JSON.stringify({list:liste,packs,copie}):null;
 wirdsEnCours=false;
 if(typeof window.turathWirdCatalog==='function')window.turathWirdCatalog(brut)
}

/* ── L'écran reste allumé tant qu'une rubrique le demande (QR Code affiché, lecture en cours). ── */
let verrou=null,voulu=false;
async function veille(oui){
 voulu=!!oui;
 try{
  if(voulu){if(!verrou&&navigator.wakeLock&&document.visibilityState==='visible'){const v=await navigator.wakeLock.request('screen');verrou=v;v.addEventListener('release',()=>{if(verrou===v)verrou=null});if(!voulu)veille(false)}}
  else if(verrou){const v=verrou;verrou=null;await v.release()}
 }catch{}
}
document.addEventListener('visibilitychange',()=>{if(voulu&&document.visibilityState==='visible')veille(true)});

/* ── Un mot bref, dans la bulle de l'application. ── */
let hDit=0;
function dit(m){const s=document.getElementById('status');if(!s)return;s.textContent=m;clearTimeout(hDit);hDit=setTimeout(()=>{if(s.textContent===m)s.textContent=''},6500)}

/* ── Safari n'ouvre le partage et le presse-papiers que juste après un appui. Si l'appui est trop ancien
      (une image à dessiner, un échange avec le serveur), on redemande un appui au lieu d'échouer. ── */
function reprise(titre,geste,faire){
 return new Promise((ok,non)=>{
  const d=document.createElement('div');d.className='tw-voile';
  d.innerHTML='<div class="tw-carte tw-reprise" role="alertdialog" aria-modal="true"><p></p><div class="tw-rang"><button type="button" class="tw-non">Annuler</button><button type="button" class="tw-oui"></button></div></div>';
  d.querySelector('p').textContent=titre;d.querySelector('.tw-carte').setAttribute('aria-label',titre);
  const oui=d.querySelector('.tw-oui');oui.textContent=geste;
  const fermer=()=>d.remove();
  oui.addEventListener('click',()=>{fermer();Promise.resolve().then(faire).then(ok,non)});
  d.querySelector('.tw-non').addEventListener('click',()=>{fermer();non(new DOMException('Annulé','AbortError'))});
  // Une feuille ouverte passe devant toute la page : la demande se pose dans elle, sinon personne ne pourrait la toucher.
  const feuille=[...document.querySelectorAll('dialog[open]')].pop();
  (feuille||document.body).append(d);
  // Si cette feuille se referme par le geste de retour, c'est « Annuler » : celui qui attend l'apprend, même quand elle s'est déjà vidée.
  feuille?.addEventListener('close',()=>{fermer();non(new DOMException('Annulé','AbortError'))},{once:true});
  oui.focus()
 })
}
if(navigator.share){
 const natif=navigator.share.bind(navigator);
 Object.defineProperty(navigator,'share',{configurable:true,value:d=>natif(d).catch(e=>{if(!e||e.name!=='NotAllowedError')throw e;return reprise('C’est prêt.','Partager',()=>natif(d))})})
}
if(navigator.clipboard&&navigator.clipboard.writeText){
 const natif=navigator.clipboard.writeText.bind(navigator.clipboard);
 Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:t=>natif(t).catch(e=>{if(!e||e.name!=='NotAllowedError')throw e;return reprise('C’est prêt.','Copier',()=>natif(t))})})
}

/* ── Enregistrer un fichier depuis l'application installée sur iPhone : la feuille de partage (« Enregistrer dans Fichiers »),
      car le téléchargement d'un navigateur n'y est pas fiable. Les fichiers créés par la page sont retenus le temps de leur lien. ── */
const blobs=new Map(),creer=URL.createObjectURL.bind(URL),lacher=URL.revokeObjectURL.bind(URL);
URL.createObjectURL=o=>{const u=creer(o);if(o instanceof Blob)blobs.set(u,o);return u};
URL.revokeObjectURL=u=>{blobs.delete(u);lacher(u)};
if(ios){
 const clic=HTMLAnchorElement.prototype.click;
 let lot=[];
 HTMLAnchorElement.prototype.click=function(){
  const b=this.download&&installee()&&navigator.canShare?blobs.get(this.href):null;
  if(!b)return clic.call(this);
  const f=new File([b],this.download,{type:b.type||'application/octet-stream'});
  if(!navigator.canShare({files:[f]}))return clic.call(this);
  // Les fichiers enregistrés du même geste (les deux images d'un mois) partent ensemble : Safari n'ouvre qu'une feuille de partage à la fois.
  if(lot.push(f)>1)return;
  Promise.resolve().then(()=>{const files=lot;lot=[];return navigator.share({files})}).catch(e=>{if(!e||e.name!=='AbortError')dit('Ce fichier n’a pas pu être partagé.')})
 }
}

/* ── Khatm Kamil : l'écran de l'organisateur parle à un « pont ». Ici, le pont est le navigateur. ── */
const octets=b64=>{const s=atob(b64),o=new Uint8Array(s.length);for(let i=0;i<s.length;i++)o[i]=s.charCodeAt(i);return o};
let pageVue=0;
const kamil={
 onmessage:null,
 dire(o){const f=this.onmessage;if(typeof f==='function')Promise.resolve().then(()=>f({data:JSON.stringify(o)}))},
 oui(i,x){this.dire({i,ok:true,...x})},
 non(i,e){this.dire({i,ok:false,e})},
 postMessage(brut){
  let o;try{o=JSON.parse(brut)}catch{return}
  const i=o.i|0,texte=typeof o.texte==='string'?o.texte:'';
  switch(o.op){
   case 'rpc':appel('kamil',o.b).then(r=>this.oui(i,{r}),e=>this.non(i,e.message==='bad'?'bad':'reseau'));break;
   case 'page':
    if(pageVue&&Date.now()-pageVue<600000){this.oui(i);break}
    fetch(PAGES+'k/',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.text():'').then(t=>{if(!t.includes('Khatm Kamil'))throw 0;pageVue=Date.now();this.oui(i)}).catch(()=>this.non(i,'page'));break;
   case 'ecran':veille(o.veille);break;
   case 'partager':{
    if(!texte||texte.length>20000){this.non(i,'bad');break}
    const d={text:texte};
    try{if(o.png){const f=new File([octets(o.png)],'khatm-kamil.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]}))d.files=[f]}}catch{}
    if(navigator.share)navigator.share(d).then(()=>this.oui(i),e=>e&&e.name==='AbortError'?this.oui(i):this.non(i,'appli'));
    else if(navigator.clipboard)navigator.clipboard.writeText(texte).then(()=>{dit('C’est copié : colle-le où tu veux.');this.oui(i)},()=>this.non(i,'appli'));
    else this.non(i,'appli');
    break}
   case 'copier':
    if(!navigator.clipboard){this.non(i,'appli');break}
    navigator.clipboard.writeText(texte).then(()=>this.oui(i),()=>this.non(i,'appli'));break;
   case 'imprimer':{
    if(typeof print!=='function'){this.non(i,'pont');break}
    const t=document.title;document.title=String(o.nom||t).replace(/[\\/:*?"<>|\u0000-\u001f]/g,' ').trim()||t;
    try{print();this.oui(i)}catch{this.non(i,'pont')}
    setTimeout(()=>{document.title=t},1500);break}
   case 'joindre':{
    const tel=String(o.tel||'');
    if(!/^\+?[0-9]{6,15}$/.test(tel)||texte.length>1000){this.non(i,'bad');break}
    if(o.par==='appel')location.href='tel:'+tel;
    else if(o.par==='sms')location.href='sms:'+tel+'?&body='+encodeURIComponent(texte);
    else if(o.par==='whatsapp')open('https://wa.me/'+tel.replace('+','')+'?text='+encodeURIComponent(texte),'_blank','noopener');
    else{this.non(i,'bad');break}
    this.oui(i);break}
   /* Sans l'application Android : pas de Wi-Fi du Kamil, pas de notification quand l'écran est fermé, pas de diffusion sur une télé. */
   case 'serveur':case 'wifi':if(o.marche)this.non(i,'pont');else this.oui(i);break;
   case 'notifier':this.non(i,'refus');break;
   case 'reglages':case 'diffuser':this.non(i,'pont');break;
   default:
  }
 }
};
Object.defineProperty(window,'TurathKamil',{value:kamil});
Object.defineProperty(window,'TurathWeb',{value:Object.freeze({appel,veille,wirds,ios,installee})});

/* ── Hors connexion : le cœur de l'application est gardé dès la première visite ; le reste (explications, données de la Qibla,
      lecteur de PDF) est rangé ensuite, en silence. Une nouvelle version se télécharge à côté et s'installe à l'ouverture suivante. ── */
const sw=navigator.serviceWorker;
if(sw&&/^https?:$/.test(location.protocol)){
 let premier=!sw.controller,vu=Date.now();
 const ouvert=Date.now();
 /* Une nouvelle version prend la place à l'ouverture. Plus tard (une saisie, un enregistrement en cours), on ne recharge rien. */
 sw.addEventListener('controllerchange',()=>{
  if(premier){premier=false;return}
  if(Date.now()-ouvert>=15000){dit('Une nouvelle version est prête : elle prendra la place à la prochaine ouverture.');return}
  // Venu du site pour installer : la page relue doit le savoir encore.
  if(venuInstaller||guideOuvert||consigne&&consigne.isConnected)history.replaceState(history.state,'',location.pathname+location.search+'#installer');
  location.reload()
 });
 const demander=(a,m)=>new Promise((ok,non)=>{const c=new MessageChannel(),h=setTimeout(()=>non(Error('silence')),15000);c.port1.onmessage=e=>{clearTimeout(h);ok(e.data)};a.postMessage(m,[c.port2])});
 async function ranger(reg){
  if(!sw.controller||!reg.active||navigator.onLine===false)return;
  const r=await demander(reg.active,{t:'manque'}),file=(r&&r.l||[]).slice(),nombre=file.length;
  if(!nombre)return;
  let rate=0;
  await Promise.all([0,1,2].map(async()=>{while(file.length){const n=file.shift();try{const x=await fetch(n,{cache:'no-cache',credentials:'omit'});if(!x.ok)throw 0;await x.arrayBuffer()}catch{rate++}}}));
  if(!rate&&nombre>20)dit('TURÂTH est prêt : il s’ouvre aussi hors connexion.')
 }
 sw.ready.then(reg=>{
  if(reg.waiting&&sw.controller&&navigator.onLine!==false)reg.waiting.postMessage({t:'maintenant'});
  const lancer=()=>setTimeout(()=>ranger(reg).catch(()=>{}),3500);
  if(sw.controller)lancer();else sw.addEventListener('controllerchange',lancer,{once:true});
  addEventListener('online',()=>ranger(reg).catch(()=>{}));
  document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState==='visible'&&Date.now()-vu>3600000){vu=Date.now();reg.update().catch(()=>{})}
  });
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})
 }).catch(()=>{})
}

/* ── Une carte au-dessus de la barre du bas : un geste utile s'il y en a un, et de quoi la ranger. ── */
function carte(nom,titre,corps,ranger,apres,faire,geste){
 const d=document.createElement('aside');d.className='tw-carte tw-invite';d.setAttribute('aria-label',nom);
 d.innerHTML='<div><strong></strong><p>'+corps+'</p></div><div class="tw-rang">'+(faire?'<button type="button" class="tw-oui"></button>':'')+'<button type="button" class="tw-non"></button></div>';
 d.querySelector('strong').textContent=titre;
 const bouton=(b,texte,action)=>{b.textContent=texte;b.addEventListener('click',()=>{d.remove();if(action)action()})};
 if(faire)bouton(d.querySelector('.tw-oui'),faire,geste);
 bouton(d.querySelector('.tw-non'),ranger,apres);
 document.body.append(d);
 return d
}

/* ── Un système trop ancien affiche mal l'application ou n'ouvre pas ses fichiers : mieux vaut le dire. ── */
const ancien=typeof DecompressionStream!=='function'||typeof structuredClone!=='function'||!Object.hasOwn||!window.CSS||!CSS.supports('color','color-mix(in srgb,#000,#fff)');

/* ── Installer, sans magasin d'applications. Sur iPhone et iPad, seule la personne peut le faire, par le menu Partager :
      on lui montre les trois gestes. Ailleurs, le navigateur prête son propre bouton (« beforeinstallprompt »).
      Le site mène ici avec « #installer » : la marche à suivre s'ouvre alors tout de suite. ── */
const MEMOIRE='turath.web.1';
const trait=(d,nom)=>'<svg viewBox="0 0 24 24" width="24" height="24" '+(nom?'role="img" aria-label="'+nom+'"':'aria-hidden="true"')+'><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PARTAGER='M12 15V3.500M8 7l4-4 4 4M6 11H5v9h14v-9h-1',SUR_ACCUEIL='M7 3.500h10A3.500 3.500 0 0 1 20.500 7v10a3.500 3.500 0 0 1-3.500 3.500H7A3.500 3.500 0 0 1 3.500 17V7A3.500 3.500 0 0 1 7 3.500M12 8.500v7M8.500 12h7',COCHE='M5 12.500l4.500 4.500L19 7.500';
/* Une fenêtre ouverte dans WhatsApp, Instagram ou Facebook ne sait pas installer. Safari seul se présente comme « Safari » sans nommer d'autre application. */
const safari=/Safari\//.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Ddg\/|YaBrowser|Instagram|FBAN|FBAV|WhatsApp|Line\/|Snapchat|TikTok|musical_ly|Bytedance/.test(navigator.userAgent);
const tablette=ios&&!/iPhone|iPod/.test(navigator.userAgent);
const POINTS='<span class="tw-lie">« ••• »</span>';
const android=/Android/.test(navigator.userAgent),fenetre=android&&/; wv\)|FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Bytedance|Line\//.test(navigator.userAgent);
const plusTard=()=>{try{localStorage.setItem(MEMOIRE,JSON.stringify({plus:Date.now()}))}catch{}};
let venuInstaller=location.hash==='#installer',aide=null,guideOuvert=null,consigne=null;
if(venuInstaller)history.replaceState(history.state,'',location.pathname+location.search);
/* La même adresse, collée dans l'onglet déjà ouvert : seule sa fin change, et la page ne se relit pas. L'écran reste où il est, derrière la marche à suivre. */
addEventListener('hashchange',e=>{
 if(location.hash!=='#installer')return;
 e.stopImmediatePropagation();history.replaceState(history.state,'',e.oldURL);
 const c=document.querySelector('.tw-invite');if(c)c.remove();
 venuInstaller=true;if(pret)inviter()
});

function guide(){
 if(guideOuvert)return;
 const d=document.createElement('dialog');d.className='tw-guide'+(tablette?' en-haut':'');d.setAttribute('aria-labelledby','tw-guide-titre');
 const etape=(dessin,texte,plus)=>'<li><span class="tw-dessin">'+dessin+'</span><p>'+texte+'<small>'+plus+'</small></p></li>';
 const debut=safari
  ?etape(trait(PARTAGER),'Touche <strong>Partager</strong>, '+(tablette?'en haut':'en bas')+' de Safari.','Absent ? Touche d’abord '+POINTS+'.')
  :etape(trait('M8 8V4.500h11.500V16H16M4.500 8H16v11.500H4.500z'),'Ouvre cette page dans <strong>Safari</strong>.','Lui seul sait l’installer. <button type="button" class="tw-copier">Copier l’adresse</button>');
 d.innerHTML='<div class="tw-haut"><img src="icon-192.png" alt="" width="60" height="60"><div><h2 id="tw-guide-titre" tabindex="-1">TURÂTH sur ton '+(tablette?'iPad':'iPhone')+'</h2><p>'+(safari?'Trois gestes, sans App Store.':'Ouvre Safari, puis trois gestes. Sans App Store.')+'</p></div></div><ol>'
  +debut
  +(safari?'':etape(trait(PARTAGER),'Dans Safari, touche <strong>Partager</strong>.','Parfois rangé sous '+POINTS+'.'))
  +etape(trait(SUR_ACCUEIL),'Choisis <strong>Sur l’écran d’accueil</strong>.','Fais défiler la liste. Absent ? Touche <span class="tw-lie">« Modifier les actions ».</span>')
  +etape(trait(COCHE),'Touche <strong>Ajouter</strong>, en haut à droite.','Laisse <span class="tw-lie">« app web »</span> activé, s’il s’affiche.')
  +'</ol><p class="tw-fin">Ouvre ensuite TURÂTH depuis sa nouvelle icône.</p><button type="button" class="tw-non">Continuer sans installer</button>'+(safari?'<span class="tw-fleche" aria-hidden="true">'+trait('M12 4v15M6 13l6 6 6-6')+'</span>':'');
 const fermer=()=>{d.close();d.remove();guideOuvert=null;plusTard()};
 d.querySelector('.tw-non').addEventListener('click',fermer);
 d.addEventListener('cancel',e=>{e.preventDefault();fermer()});
 const c=d.querySelector('.tw-copier');
 if(c)c.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(PAGES+'app/#installer');c.textContent='Adresse copiée'}catch{c.textContent=PAGES.replace('https://','')+'app/'}});
 document.body.append(d);guideOuvert=d;d.showModal();d.querySelector('h2').focus({preventScroll:true})
}
/* Le navigateur sait installer lui-même (Chrome, Edge, Samsung Internet) : un appui suffit. Après un refus, il propose de nouveau aussitôt :
   le « plus tard » est donc noté d'avance, pour ne pas revenir à la charge. */
async function demanderAuNavigateur(){const e=aide;aide=null;if(!e)return;plusTard();try{await e.prompt()}catch{}}
addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();aide=e;
 /* Le navigateur propose après coup : son bouton remplace la consigne « ouvre le menu ». */
 if(consigne&&consigne.isConnected){consigne.remove();venuInstaller=true}
 if(pret)inviter()
});
addEventListener('appinstalled',()=>{aide=null;const c=document.querySelector('.tw-invite');if(c)c.remove();dit('TURÂTH est installé : ouvre-le depuis sa nouvelle icône.')});

let pret=false;
function inviter(){
 pret=true;
 if(document.querySelector('.tw-invite')||guideOuvert)return;
 if(ancien){carte('Mise à jour nécessaire',ios?'Ton iPhone a besoin d’une mise à jour':'Ce navigateur est trop ancien',ios?'TURÂTH demande iOS 16.4 ou plus récent. Ouvre Réglages, Général, puis Mise à jour logicielle.':'TURÂTH demande un navigateur récent. Mets-le à jour, puis rouvre cette page.','Compris');return}
 // Le premier téléchargement a été coupé : l'écran le dit et propose de réessayer. Ce n'est pas le moment d'inviter.
 if(typeof QuranData==='undefined'||installee()||!ios&&!aide&&!venuInstaller)return;
 if(venuInstaller&&ios){venuInstaller=false;guide();return}
 let m={};try{m=JSON.parse(localStorage.getItem(MEMOIRE))||{}}catch{}
 if(!venuInstaller&&m.plus&&Date.now()-m.plus<14*86400000)return;
 if(ios)carte('Installer TURÂTH','TURÂTH sur ton écran d’accueil','Avec son icône, en plein écran, et sans Internet. Trois gestes, sans App Store.','Plus tard',plusTard,'Montre-moi',guide);
 else if(aide)carte('Installer TURÂTH',android?'TURÂTH sur ton écran d’accueil':'TURÂTH sur ton ordinateur',android?'Avec son icône, en plein écran, et sans Internet.':'Dans sa propre fenêtre, et sans Internet.','Plus tard',plusTard,'Installer',demanderAuNavigateur);
 /* Venu du site pour installer, sans que le navigateur propose rien : on dit où est le geste. */
 else if(fenetre)consigne=carte('Installer TURÂTH','Ouvre cette page dans Chrome','Cette fenêtre appartient à une autre application, qui ne sait pas installer. Copie l’adresse, puis colle-la dans Chrome.','Compris',plusTard,'Copier l’adresse',async()=>{
  try{await navigator.clipboard.writeText(PAGES+'app/#installer');dit('Adresse copiée : colle-la dans Chrome.')}catch{dit('Recopie cette adresse dans Chrome : '+PAGES.replace('https://','')+'app/')}});
 else consigne=carte('Installer TURÂTH',android?'TURÂTH sur ton écran d’accueil':'TURÂTH sur ton ordinateur',(android?'Ouvre le menu du navigateur (⋮), puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».':'Dans Chrome ou Edge, ouvre le menu du navigateur, puis « Installer TURÂTH ».')+' Le menu dit « Ouvrir TURÂTH » ? Il est déjà installé.','Compris',plusTard);
 venuInstaller=false
}
const bientot=()=>setTimeout(inviter,venuInstaller&&ios?150:2500);
if(document.readyState==='complete')bientot();else addEventListener('load',bientot);
})();
