/* Dollu : le lien avec le serveur et avec Android. Dans l'application, tout passe par le pont natif (la page n'ouvre aucune connexion elle-même). */
const DolluReseau=(()=>{
'use strict';
const LIEN='__LIEN__';
const pont=()=>window.TurathDollu||null;
/* Hors de l'application Android (iPhone, navigateur) : l'édition web fournit le lien avec le serveur et garde l'écran allumé. */
const web=()=>window.TurathWeb||null;
let serie=0;const attentes=new Map();
function brancher(){
 const p=pont();if(!p||p.onmessage)return;
 p.onmessage=e=>{let o;try{o=JSON.parse(e.data)}catch{return}
  const ok=attentes.get(o.i);if(ok){attentes.delete(o.i);ok(o)}}
}
function demander(o,delai=25000){
 if(!pont())return Promise.reject(Error('Cette fonction marche dans l’application installée.'));
 brancher();
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('L’application ne répond pas.'))},delai);pont().postMessage(JSON.stringify({...o,i}))})
}
const MOTS={busy:'Trop de partages ont été créés aujourd’hui. Réessaie plus tard.',plein:'Ce partage est plein : enlève un texte ou allège les pages.',gone:'Ce partage est terminé, ou le code est faux.',
 bad:'Cette demande n’a pas été acceptée.',reseau:'Pas de connexion. Vérifie Internet, puis réessaie.',fini:'Cette part est déjà terminée.',borne:'Rien à corriger ici.'};
const dire=e=>MOTS[e]||MOTS.bad;
/* Un échange avec la fonction du Dollu. Rend la réponse du serveur ; une panne de réseau devient {e:'reseau'}. */
async function appel(action,d){
 const b=JSON.stringify({p_action:action,p_data:d});let o;
 if(!pont()&&web()){try{return JSON.parse(await web().appel('dollu',b))}catch{return{e:'reseau'}}}
 try{o=await demander({op:'rpc',b})}catch(err){if(!pont())throw err;return{e:'reseau'}}
 if(!o.ok)return{e:'reseau'};
 try{return JSON.parse(o.r)}catch{return{e:'reseau'}}
}
const natif=()=>!!pont();
const partager=texte=>demander({op:'partager',texte});
const copier=async texte=>{if(pont())return demander({op:'copier',texte});await navigator.clipboard.writeText(texte)};
/* Les rappels sonnent grâce à Android, même application fermée. */
const rappels=(l,demande)=>demander({op:'rappels',l,demande:!!demande});
const veille=oui=>{if(pont())demander({op:'ecran',veille:!!oui}).catch(()=>{});else if(web())web().veille(!!oui)};
return{LIEN,appel,dire,natif,partager,copier,rappels,veille}
})();
