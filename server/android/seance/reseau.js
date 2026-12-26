/* Séance : le lien avec le serveur et avec Android. Dans l'application, tout passe par le pont natif (la page n'ouvre aucune connexion elle-même). */
const SeanceReseau=(()=>{
'use strict';
const SITE='__SITE__';
const pont=()=>window.TurathSeance||null;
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
const MOTS={busy:'Trop de séances sont créées en ce moment. Réessaie plus tard.',gone:'Cette séance n’existe plus, ou le code est faux.',bad:'Cette demande n’a pas été acceptée.',
 reseau:'Pas de connexion. Vérifie Internet, puis réessaie.',appli:'Aucun agenda n’est installé sur cet appareil.'};
const dire=e=>MOTS[e]||MOTS.bad;
/* Un échange avec la fonction de la Séance. Rend la réponse du serveur ; une panne de réseau devient {e:'reseau'}. */
async function appel(action,d){
 const b=JSON.stringify({p_action:action,p_data:d});let o;
 if(!pont()&&web()){try{return JSON.parse(await web().appel('seance',b))}catch{return{e:'reseau'}}}
 try{o=await demander({op:'rpc',b})}catch(err){if(!pont())throw err;return{e:'reseau'}}
 if(!o.ok)return{e:'reseau'};
 try{return JSON.parse(o.r)}catch{return{e:'reseau'}}
}
const natif=()=>!!pont();
/* Le lien unique de la séance, et les pages que ses étapes ouvrent hors de l'application. */
const lien=c=>SITE+'s/#'+c;
const page=(k,c)=>SITE+(k==='k'?'k/#':'d/#')+c;
const partager=texte=>demander({op:'partager',texte});
const copier=async texte=>{if(pont())return demander({op:'copier',texte});await navigator.clipboard.writeText(texte)};
/* Le rendez-vous s'ouvre dans l'agenda du téléphone, prérempli : la personne n'a plus qu'à l'enregistrer. */
const agenda=(r,c)=>demander({op:'agenda',c,titre:r.titre,lieu:r.lieu,debut:r.debut,fin:r.fin,entier:r.entier,regle:r.regle});
/* L'écran reste allumé tant que le QR Code est affiché à l'entrée. */
const veille=oui=>{if(pont())demander({op:'ecran',veille:!!oui}).catch(()=>{});else if(web())web().veille(!!oui)};
return{lien,page,appel,dire,natif,partager,copier,agenda,veille}
})();
