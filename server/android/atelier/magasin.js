/* L'atelier, sur l'appareil : la clé, ce qui est en route, les morceaux déjà envoyés, pour qu'une coupure n'en refasse aucun, et les enregistrements trop lourds pour une œuvre, le temps qu'il les allège.
   Rien de tout cela n'entre dans la sauvegarde. */
const AtelierMagasin=(()=>{
'use strict';
/* Une base de l'appareil et ses tiroirs. Rend agir(tiroir, opération, …).
   Un appareil referme parfois une base de lui-même, quand l'application reste longtemps en arrière-plan ou qu'il manque de mémoire : elle se rouvre alors à la demande suivante, sans rien demander. */
function ouvrir(nom,tiroirs){
 let ouverture;
 const base=()=>ouverture??=new Promise((ok,non)=>{
  const r=indexedDB.open(nom,1);
  r.onupgradeneeded=()=>tiroirs.forEach(n=>r.result.createObjectStore(n));
  r.onsuccess=()=>{const db=r.result;db.onclose=db.onversionchange=()=>{ouverture=undefined;db.close?.()};ok(db)};
  r.onerror=()=>{ouverture=undefined;non(r.error)}
 });
 const une=async(n,op,a)=>{
  const db=await base();
  return new Promise((ok,non)=>{const t=db.transaction(n,op.startsWith('get')?'readonly':'readwrite'),r=t.objectStore(n)[op](...a);t.oncomplete=()=>ok(r.result);t.onabort=()=>non(OeuvresMagasin.dire(t.error))})
 };
 /* Refermée sans prévenir, elle ne le dit qu'au moment de s'en servir : on la rouvre, une fois. Rien n'avait encore été écrit. */
 return async(n,op,...a)=>{
  try{return await une(n,op,a)}
  catch(err){if(err?.name!=='InvalidStateError')throw err;ouverture=undefined;return une(n,op,a)}
 }
}
const agir=ouvrir('turath-atelier-1',['cle','envois','sons','gros']);
/* La clé est chiffrée par une autre, que le navigateur garde pour lui et ne donne à aucun programme : une copie des fichiers de l'appareil ne la livre pas. */
async function garderCle(texte){
 const k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
 return agir('cle','put',{k,iv,s:await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(texte))},'github')
}
async function cle(){
 const x=await agir('cle','get','github');if(!x)return '';
 try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:x.iv},x.k,x.s))}
 catch{throw Object.assign(Error('La clé gardée sur cet appareil ne se lit plus : mets-la de nouveau.'),{code:401,partout:true})}
}
return {ouvrir,agir,garderCle,cle,oublierCle:()=>agir('cle','delete','github')}
})();
if(typeof module==='object')module.exports=AtelierMagasin;
