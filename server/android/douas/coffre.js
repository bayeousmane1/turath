/* Carnet de douas : le coffre et sa porte.
   Sans code, le carnet est gardé tel quel sur l'appareil. Avec un code, il est chiffré (AES-GCM 256 ; la clé vient du code par PBKDF2-SHA-256)
   et il n'est lisible qu'une fois le code donné : ni TURÂTH ni personne ne peut retrouver un code oublié.
   La porte garde le carnet ouvert en mémoire, l'écrit à chaque changement, et tient de côté une sauvegarde qui attend son code. */
const DouasCoffre=(()=>{
'use strict';
const C=typeof module==='object'?require('./coeur.js'):DouasCoeur;
const TOURS=250000,MIN=4,MAX=64,CLE='turath.douas.1',ATTENTE='turath.douas.attente',ESSAIS='turath.douas.porte';
const X=()=>globalThis.crypto;
const b64=o=>{const u=new Uint8Array(o);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const oct=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const bon=code=>typeof code==='string'&&code.length>=MIN&&code.length<=MAX;
const B64=/^[A-Za-z0-9+/]+={0,2}$/;
/* Un coffre lu dans un fichier est vérifié avant tout calcul : un nombre de tours démesuré bloquerait le téléphone. */
const valable=c=>!!c&&typeof c==='object'&&c.v===1&&[c.sel,c.iv,c.x].every(s=>typeof s==='string'&&B64.test(s))&&c.sel.length===24&&c.iv.length===16&&Number.isInteger(c.tours)&&c.tours>=100000&&c.tours<=1000000;
async function clef(code,sel,tours){
 const base=await X().subtle.importKey('raw',new TextEncoder().encode(code.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
 return X().subtle.deriveKey({name:'PBKDF2',salt:sel,iterations:tours,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
/* Chaque écriture prend un nouveau vecteur : jamais deux fois le même avec la même clé. */
async function sceller(serrure,carnet){
 const iv=X().getRandomValues(new Uint8Array(12));
 const x=await X().subtle.encrypt({name:'AES-GCM',iv},serrure.cle,new TextEncoder().encode(JSON.stringify(carnet)));
 return {v:1,sel:b64(serrure.sel),iv:b64(iv),tours:serrure.tours,x:b64(x)};
}
async function serrure(code){
 if(!bon(code))throw Error('code');
 const sel=X().getRandomValues(new Uint8Array(16));
 return {cle:await clef(code,sel,TOURS),sel,tours:TOURS};
}
/* Rend le carnet et sa serrure, ou lève « code » : un code faux et un coffre abîmé ne se distinguent pas, et c'est voulu. */
async function ouvrir(coffre,code){
 if(!valable(coffre)||!bon(code))throw Error('code');
 const sel=oct(coffre.sel),cle=await clef(code,sel,coffre.tours);
 let clair;
 try{clair=await X().subtle.decrypt({name:'AES-GCM',iv:oct(coffre.iv)},cle,oct(coffre.x))}catch{throw Error('code')}
 let carnet;
 try{carnet=JSON.parse(new TextDecoder().decode(clair))}catch{throw Error('code')}
 return {carnet:C.net(carnet),serrure:{cle,sel,tours:coffre.tours}};
}

/* ---- La porte : `rangement` lit et écrit trois petites cases (le stockage du navigateur dans l'application) ---- */
function porte(rangement,horloge=()=>Date.now()){
 let carnet=null,cle=null,file=Promise.resolve(true);
 const lu=k=>{try{return JSON.parse(rangement.lire(k)||'null')}catch{return null}};
 const pose=(k,v)=>{try{rangement.ecrire(k,JSON.stringify(v));return true}catch{return false}};
 const fiche=()=>{const f=lu(CLE);return f&&f.v===1&&(valable(f.coffre)||f.carnet&&typeof f.carnet==='object')?f:null};
 const aCode=()=>!!fiche()?.coffre;
 /* neuf : rien n'a encore été écrit. ferme : il faut le code. ouvert : le carnet est lisible. */
 function etat(){
  if(carnet)return 'ouvert';
  const f=fiche();
  if(!f)return 'neuf';
  if(f.coffre)return 'ferme';
  carnet=C.net(f.carnet);return 'ouvert';
 }
 const lire=()=>etat()==='ferme'?null:carnet||(carnet=C.vide());
 /* Les écritures se suivent une à une : un chiffrement plus lent ne recouvre jamais une version plus récente. */
 function enregistrer(m){
  carnet=m;
  const s=cle;
  return file=file.then(async()=>{try{return pose(CLE,s?{v:1,coffre:await sceller(s,m)}:{v:1,carnet:m})}catch{return false}});
 }
 const essais=()=>{const x=lu(ESSAIS);return x&&Number.isInteger(x.n)&&x.n>0?{n:x.n,jusqua:Number(x.jusqua)||0}:{n:0,jusqua:0}};
 const patience=()=>Math.max(0,essais().jusqua-horloge());
 async function deverrouiller(code){
  const f=fiche();
  if(!f?.coffre)return {ok:etat()==='ouvert'};
  const reste=patience();
  if(reste>0)return {ok:false,attends:reste};
  try{
   const r=await ouvrir(f.coffre,code);
   carnet=r.carnet;cle=r.serrure;rangement.oter(ESSAIS);
   return {ok:true};
  }catch{
   const n=essais().n+1,attends=C.patience(n);
   pose(ESSAIS,{n,jusqua:horloge()+attends});
   return {ok:false,attends};
  }
 }
 /* Refermer oublie le carnet et sa clé ; sans code, il n'y a rien à refermer. */
 function refermer(){if(!aCode())return false;carnet=null;cle=null;return true}
 async function poserCode(code){
  if(etat()==='ferme'||!bon(code))return false;
  const m=lire();
  cle=await serrure(code);
  return enregistrer(m);
 }
 async function oterCode(){
  if(etat()==='ferme')return false;
  cle=null;
  return enregistrer(lire());
 }
 function effacer(){carnet=null;cle=null;for(const k of [CLE,ATTENTE,ESSAIS])rangement.oter(k)}

 /* ---- La sauvegarde en un seul fichier ---- */
 /* Ce qui part dans le fichier : la fiche telle qu'elle est gardée. Un carnet fermé part fermé, sans que le code soit demandé. */
 function pourFichier(){
  const f=fiche();
  if(!f)return null;
  if(f.coffre)return {v:1,coffre:f.coffre};
  const m=C.net(f.carnet);
  return m.intentions.length||m.moments.length>C.FIXES.length||m.moments.some(x=>x.heure)?{v:1,carnet:m}:null;
 }
 const recevable=x=>!!x&&typeof x==='object'&&x.v===1&&(valable(x.coffre)||!!x.carnet&&typeof x.carnet==='object'&&!Array.isArray(x.carnet));
 const dire=x=>!recevable(x)?'':x.coffre?'Carnet de douas : fermé par un code':'Carnet de douas : '+(C.resume(x.carnet)||'tes moments');
 const attente=()=>{const x=lu(ATTENTE);return recevable(x)?{chiffre:!!x.coffre}:null};
 /* Restaurer : un carnet lisible rejoint tout de suite un carnet ouvert. Sinon il attend, sans rien remplacer, que la porte s'ouvre ou que son code soit donné. */
 async function recevoir(x){
  if(!recevable(x))throw Error('format');
  if(x.carnet&&etat()!=='ferme'){
   if(!await enregistrer(C.reunir(lire(),x.carnet)))throw Error('place');
   return 'ajoute';
  }
  if(!pose(ATTENTE,x.coffre?{v:1,coffre:x.coffre}:{v:1,carnet:C.net(x.carnet)}))throw Error('place');
  return 'attend';
 }
 /* À appeler une fois le carnet ouvert. « code » : la sauvegarde est fermée par un code qu'il faut encore donner. */
 async function reprendre(code){
  const x=lu(ATTENTE);
  if(!recevable(x)){rangement.oter(ATTENTE);return 'rien'}
  if(etat()==='ferme')return 'ferme';
  let venu=x.carnet;
  if(x.coffre){
   if(!bon(code))return 'code';
   try{venu=(await ouvrir(x.coffre,code)).carnet}catch{return 'code'}
  }
  const sansCode=!cle;
  if(!await enregistrer(C.reunir(lire(),venu)))return 'place';
  rangement.oter(ATTENTE);
  /* Un carnet sans code qui reçoit une sauvegarde fermée garde la protection que la personne avait choisie : le même code. */
  if(x.coffre&&sansCode){await poserCode(code);return 'ajoute-code'}
  return 'ajoute';
 }
 const laisser=()=>rangement.oter(ATTENTE);
 return {etat,aCode,lire,enregistrer,deverrouiller,patience,refermer,poserCode,oterCode,effacer,pourFichier,dire,attente,recevoir,reprendre,laisser,fini:()=>file};
}
return {TOURS,MIN,MAX,CLE,ATTENTE,ESSAIS,bon,valable,serrure,sceller,ouvrir,porte};
})();
if(typeof module==='object')module.exports=DouasCoffre;
