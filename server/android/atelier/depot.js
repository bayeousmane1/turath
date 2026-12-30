/* L'atelier en ligne : le dépôt des voix, ou celui des récitations, par l'interface publique de GitHub. Toutes les demandes partent d'ici, et vers eux seuls.
   Une coupure ou une attente que GitHub demande se reprend toute seule ; un vrai refus se dit aussitôt, avec des mots. */
const AtelierDepot=(()=>{
'use strict';
const BASE='@@DEPOT@@',MUET=6e4;
/* partout : rien d'autre ne passera non plus (pas de réseau, une clé qui ne vaut plus, GitHub qui demande d'attendre ou qui est en panne, plus de place). Sinon, une seule œuvre est en cause. */
class Refus extends Error{constructor(code,dit){super(dit);Object.assign(this,{name:'Refus',code,partout:[0,401,403,429].includes(code)||code>=500})}}
const COUPE='Internet ne répond pas. L’envoi reprendra où il en était.',ATTENTE='GitHub demande d’attendre. L’envoi reprendra tout seul.',PANNE='GitHub est en panne. L’envoi reprendra où il en était.',
 PORTAIL='GitHub n’a pas répondu comme prévu. Si ton Wi-Fi demande d’abord de se connecter sur une page, fais-le : l’envoi reprendra tout seul.';
const DIT={401:'GitHub ne reconnaît plus ta clé : elle a expiré, ou elle a été retirée.',403:'Ta clé ne permet pas d’écrire dans le dépôt des voix.',404:'Ce que l’atelier garde de cet envoi n’est plus là : renvoie cette œuvre.',envoi:'Un morceau est arrivé abîmé : renvoie cette œuvre.',retour:'Ce que l’atelier a rendu est arrivé abîmé : renvoie cette œuvre.'};
const hexa=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
/* L'empreinte que GitHub donne à un morceau : elle se calcule ici aussi, et dit s'il est arrivé intact. */
async function sha(b){return hexa(await crypto.subtle.digest('SHA-1',await new Blob([`blob ${b.size}\0`,b]).arrayBuffer()))}
const en64=b=>new Promise((ok,non)=>{const f=new FileReader();f.onload=()=>ok(f.result.slice(f.result.indexOf(',')+1));f.onerror=()=>non(Error('Cet enregistrement ne se lit plus : choisis-le de nouveau.'));f.readAsDataURL(b)});
/* Coupe ce qui ne donne plus signe de vie, comme le ferait le réseau : la demande se reprendra. */
const veiller=(couper,muet)=>{let m;const bouge=()=>{clearTimeout(m);m=setTimeout(couper,muet)};bouge();return {bouge,fin:()=>clearTimeout(m)}};
/* Le seul moyen, dans une page, de savoir où en est un envoi. */
const porter=(url,{method,headers,body},avance,muet)=>new Promise((ok,non)=>{
 const x=new XMLHttpRequest(),v=veiller(()=>x.abort(),muet);
 x.open(method,url);for(const [k,s] of Object.entries(headers))x.setRequestHeader(k,s);
 x.upload.onprogress=ev=>{v.bouge();avance(ev.loaded/ev.total)};x.onloadend=v.fin;
 x.onload=()=>ok({ok:x.status>=200&&x.status<300,status:x.status,headers:{get:k=>x.getResponseHeader(k)},blob:async()=>new Blob([x.responseText])});
 x.onerror=x.onabort=()=>non(TypeError('réseau'));x.send(body)
});
/* cle() : la clé de l'administrateur. base : le dépôt, si ce n'est pas celui des voix ; dit : les mots qui lui sont propres. attendre(ms) : GitHub demande d'attendre. tours : combien de fois on recommence. Le reste ne se remplace que dans les essais. */
function creer(cle,{base=BASE,dit={},attendre=()=>{},tours=5,chercher=(...a)=>fetch(...a),envoyer=porter,coder=en64,muet=MUET,dormir=ms=>new Promise(ok=>setTimeout(ok,ms))}={}){
 const mots={...DIT,...dit};
 /* La réponse entière : coupée en chemin, elle se redemande. */
 async function lire(url,demande){
  const a=new AbortController(),v=veiller(()=>a.abort(),muet),l=[];
  try{
   const r=await chercher(url,{...demande,signal:a.signal}),s=r.body?.getReader();
   for(let m;s&&!(m=await s.read()).done;){v.bouge();l.push(m.value)}
   return {ok:r.ok,status:r.status,headers:r.headers,blob:async()=>new Blob(l)}
  }finally{v.fin()}
 }
 /* deja() : ce qu'une demande dont la réponse s'est perdue a peut-être déjà fait. */
 async function demander(method,chemin,{corps,accepte='application/vnd.github+json',avance,deja}={}){
  for(let tour=0;;tour++){
   let r,pause=2000*2**tour;
   const demande={method,cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+await cle(),Accept:accepte,...(corps===undefined?{}:{'Content-Type':'application/json'})},...(corps===undefined?{}:{body:corps})};
   try{r=await(avance?envoyer(base+chemin,demande,avance,muet):lire(base+chemin,demande))}
   catch{if(tour>=tours||globalThis.navigator?.onLine===false)throw new Refus(0,COUPE)}
   if(r?.ok)return r.blob();
   if(r){
    const dit=await(await r.blob()).text(),plein=r.headers.get('x-ratelimit-remaining')==='0',apres=+r.headers.get('retry-after');
    if(r.status===429||r.status===403&&(plein||apres||/rate limit/i.test(dit))){
     pause=Math.max(5000,apres?apres*1000:plein?+r.headers.get('x-ratelimit-reset')*1000-Date.now()+5000:60000);
     if(tour>=tours||pause>37e5)throw new Refus(429,ATTENTE);attendre(pause)
    }else if(r.status<500)throw new Refus(r.status,mots[r.status]||`GitHub a refusé (${r.status}).`);
    else if(tour>=tours)throw new Refus(r.status,PANNE)
   }
   await dormir(pause);const la=await deja?.();if(la)return la
  }
 }
 const json=async(...a)=>{const b=await demander(...a);if(!(b instanceof Blob))return b;try{return JSON.parse(await b.text())}catch{throw new Refus(0,PORTAIL)}},ecrit=x=>({corps:JSON.stringify(x)});
 async function lots(){const l=[];for(let p=1;p<=10;p++){const s=await json('GET',`/releases?per_page=100&page=${p}`);if(!Array.isArray(s))throw new Refus(0,PORTAIL);l.push(...s.filter(r=>r.draft));if(s.length<100)break}return l}
 return {
  /* Un morceau d'un son, ou un texte. Rend son empreinte. */
  async deposer(b,options={}){
   const attendue=await sha(b),r=await json('POST','/git/blobs',{...options,corps:`{"encoding":"base64","content":"${await coder(b)}"}`});
   if(r.sha!==attendue)throw new Refus(-1,mots.envoi);return attendue
  },
  async prendre(s){
   const b=await demander('GET','/git/blobs/'+s,{accepte:'application/vnd.github.raw+json'});
   if(await sha(b)!==s)throw new Refus(-1,mots.retour);return b
  },
  /* Ce qui est en ligne, tel que le dépôt le tient à cet instant : le site, lui, le sert quelques minutes plus tard. */
  async catalogue(){const c=await json('GET','/contents/catalogue.json',{accepte:'application/vnd.github.raw+json'});if(!Array.isArray(c?.qasaid))throw new Refus(0,PORTAIL);return c},
  /* Tout ce que le dépôt des récitations contient ; rien, tant que rien n'y est publié. */
  async etat(){const e=await json('GET','/contents/machine.json',{accepte:'application/vnd.github.raw+json'}).catch(err=>{if(err.code===404)return {voix:[]};throw err});if(!Array.isArray(e?.voix))throw new Refus(0,PORTAIL);return e},
  /* Le texte publié d'une qaṣîda. q : sa ligne du catalogue. */
  fiche:q=>json('GET','/contents/'+q.fiche.fichier,{accepte:'application/vnd.github.raw+json'}),
  /* Les lots en cours, du plus récent au plus ancien. */
  lots,
  lot:n=>json('GET','/releases/'+n).catch(err=>{if(err.code===404)return null;throw err}),
  /* Un lot s'est peut-être ouvert sans que l'on en ait la réponse : un second ferait tout recommencer. */
  ouvrir:(id,titre,body)=>json('POST','/releases',{...ecrit({tag_name:'atelier-'+id,name:titre,body,draft:true}),deja:async()=>(await lots()).find(r=>(r.body||'').replace(/\r\n/g,'\n')===body)}),
  ecrire:(n,titre,body)=>json('PATCH','/releases/'+n,ecrit({name:titre,body,draft:true})),
  effacer:n=>demander('DELETE','/releases/'+n).catch(err=>{if(err.code!==404)throw err}),
  appeler:()=>demander('POST','/dispatches',ecrit({event_type:'atelier'}))
 }
}
return {creer,sha,Refus}
})();
if(typeof module==='object')module.exports=AtelierDepot;
