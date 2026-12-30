/* Les récitants : une seule liste pour Lire, Écoute & Trajet et Apprentissage. Une voix est un dossier en ligne, un fichier par verset (036001.mp3), que l'application lit sans jamais le copier.
   Aux voix que l'application connaît (voix.json) s'ajoutent celles de TURÂTH : l'administrateur les publie depuis l'atelier, et leur catalogue se lit sur le site des voix (docs/RECITANTS.md).
   Le même catalogue nomme les photos que l'administrateur a choisies ; sans photo, un récitant garde son médaillon.
   Une voix peut n'avoir que quelques sourates : elle le dit, et rien n'est lu à sa place sans le dire. L'une des voix de Warsh compte les versets autrement dans 59 sourates : elle n'y est pas proposée, car le verset entendu n'y serait pas celui que l'on voit. */
const Recitants=(()=>{
'use strict';
const ICI=typeof module==='object'&&!!module.exports,{sites:OU,voix:LISTE}=ICI?require('./voix.json'):/*@@VOIX@@*/{};
const SITE=OU.turath,PREMIER='turath-coran-audio',CLE='turath.recitants.1',PAUSE=6e5,DEFAUT={h:'minshawi',w:'w-dosary'};
const MANIERES={'':'Murattal',mujawwad:'Mujawwad',enseignement:'Pour apprendre',enfant:'Voix d’enfant'},LECTURES={h:'Hafs',w:'Warsh'};
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,trois=n=>String(n).padStart(3,'0');
const net=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
/* Un dépôt de récitations a une taille à ne pas passer : quand il est plein, les sourates suivantes vont dans le deuxième, puis le troisième, jusqu'au quarantième. */
const depot=n=>n>1?PREMIER+'-'+n:PREMIER;
/* Quelques enregistrements en ligne portent des erreurs de numéro : un verset y est dans un fichier voisin (−1, +1…), dans une autre édition du même récitant (son dossier),
   dit d'un trait avec un autre (« avec »), ou bien il y manque, en tout ou en partie (« »). voix.json les nomme un par un : le verset que l'on voit reste celui que l'on entend. */
const deplier=x=>{const t=new Map();for(const [k,q] of Object.entries(x||{})){const [s,l]=k.split(':'),[a,b=a]=l.split('-').map(Number);for(let n=a;n<=b;n++)t.set(s+':'+n,q)}return t};
const connues=LISTE.map(v=>Object.freeze({...v,sourates:v.sourates||null,ecarts:deplier(v.ecarts),turath:false,base:()=>OU[v.ou]+v.dossier+'/'}));
let publiees=[],photos={},du='',vu=0,index=new Map();
const ranger=()=>{index=new Map([...connues,...publiees].map(v=>[v.id,v]))};ranger();

/* Une ligne du catalogue, remise au propre ; null si elle ne désigne rien que l'application sache lire. */
function ligne(x){
 if(!x||typeof x!=='object'||!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(x.id)||!Object.hasOwn(LECTURES,x.lecture))return null;
 const nom=net(x.nom,80),ou={};for(const l of Array.isArray(x.ou)?x.ou:[])if(Array.isArray(l)&&entier(l[0],1,40)&&Array.isArray(l[1]))for(const s of l[1])if(entier(s,1,114))ou[s]=l[0];
 const s=Object.keys(ou).map(Number);
 return nom&&s.length?Object.freeze({id:'t-'+x.id,nom,court:net(x.court,30)||nom,ar:/\p{Script=Arabic}/u.test(x.ar)?net(x.ar,30):'',lecture:x.lecture,maniere:Object.hasOwn(MANIERES,x.maniere)?x.maniere:'',base:n=>`${SITE}${depot(ou[n])}/${x.id}/`,
  sourates:s.length===114?null:Object.freeze(s),source:net(x.source,200),mots:x.mots===1,turath:true}):null;
}
/* Rend vrai si la liste a changé. Un catalogue plus ancien que celui que l'on a, comme en sert parfois un relais, ne compte pas. */
function recevoir(c){
 if(!c||c.v!==1||!Array.isArray(c.voix)||typeof c.du!=='string'||c.du<du)return false;
 const vues=new Set(),l=c.voix.map(ligne).filter(v=>v&&!vues.has(v.id)&&vues.add(v.id)),dire=()=>JSON.stringify([photos,publiees.map(v=>[v,Array.from({length:114},(_,i)=>v.base(i+1))])]),avant=dire();
 du=c.du;publiees=l;photos=Object.fromEntries(Object.entries(c.photos||{}).filter(([k,h])=>/^[a-z0-9][a-z0-9-]{0,41}$/.test(k)&&/^[0-9a-f]{8}$/.test(h)));ranger();
 return dire()!==avant;
}
const de=id=>typeof id==='string'&&index.get(id)||null;
const toutes=lecture=>[...index.values()].filter(v=>!lecture||v.lecture===lecture);
const a=(id,s)=>{const v=de(id);return !!v&&(!v.sourates||v.sourates.includes(s))};
function adresse(id,s,n){
 if(!entier(s,1,114)||!entier(n,1,286)||!a(id,s))return '';
 const v=de(id),x=v.ecarts?.get(s+':'+n),pas=typeof x==='number';
 return x===''||x==='avec'?'':`${x&&!pas?OU[v.ou]+x+'/':v.base(s)}${trois(s)}${trois(pas?n+x:n)}.mp3`
}
/* Un verset sans son à lui, dans une sourate que la voix a : « avec » s'il s'entend avec un autre, « absent » si l'enregistrement ne l'a pas. */
const sans=(id,s,n)=>{const x=a(id,s)?de(id).ecarts?.get(s+':'+n):null;return x==='avec'?x:x===''?'absent':''};
/* Une voix retirée laisse la place à celle de départ, dans la même lecture. */
const sure=(id,lecture)=>de(id)&&(!lecture||de(id).lecture===lecture)?id:DEFAUT[lecture||'h'];
/* Un choix que l'on garde : une voix connue, ou une voix de TURÂTH dont le catalogue n'est pas encore sur cet appareil. */
const gardable=id=>typeof id==='string'&&(index.has(id)||/^t-[a-z0-9-]{1,40}$/.test(id));
const nom=id=>de(id)?.nom||'',court=id=>de(id)?.court||'';
/* Son nom, avec ce qui la distingue : sa manière de réciter, et la lecture de Warsh. */
const titre=id=>{const v=de(id);return v?[v.nom,v.maniere&&MANIERES[v.maniere],v.lecture==='w'&&LECTURES.w].filter(Boolean).join(' · '):''};
/* Une photo vaut pour la personne : pour toutes ses voix, quand plusieurs portent son nom. */
function photo(id){
 const v=de(id),k=v&&(Object.hasOwn(photos,id)?id:[...index.values()].find(x=>x.nom===v.nom&&Object.hasOwn(photos,x.id))?.id);
 return k?`${SITE}${PREMIER}/photos/${k}-${photos[k]}.jpg`:''
}
const manque=v=>v.sourates?`${v.sourates.length} sourate${v.sourates.length>1?'s':''}`:'';

/* ---- Le catalogue, gardé sur l'appareil ---- */
const changees=()=>{if(typeof dispatchEvent==='function')dispatchEvent(new CustomEvent('turath-recitants'))};
function garder(c){try{localStorage.setItem(CLE,JSON.stringify({vu,c}))}catch{}}
function reprendre(){try{const x=JSON.parse(localStorage.getItem(CLE)||'null');if(x&&recevoir(x.c))vu=Number.isFinite(x.vu)?x.vu:0}catch{}}
let enCours=null;
/* Relu quand on ouvre la liste, au plus toutes les dix minutes. Sans réseau, celui de l'appareil suffit. */
function actualiser(force){
 if(enCours)return enCours;
 if(!force&&Math.abs(Date.now()-vu)<PAUSE)return Promise.resolve(false);
 const stop=new AbortController,t=setTimeout(()=>stop.abort(),15e3);
 return enCours=(async()=>{
  try{
   const r=await fetch(`${SITE}${PREMIER}/catalogue.json`,{signal:stop.signal,cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'});
   if(r.status===404){vu=Date.now();return false}
   if(!r.ok)return false;
   const c=await r.json(),neuf=recevoir(c);vu=Date.now();garder(c);if(neuf)changees();return neuf
  }catch{return false}finally{clearTimeout(t);enCours=null}
 })();
}
/* ---- À quel instant chaque mot est dit ---- */
/* Une ligne par sourate, un verset entre deux espaces (ecoute/coeur.js le lit). Les voix connues ont le leur dans l'application ; une voix de TURÂTH le publie avec ses versets. */
const lus=new Map;
function mots(id,s){
 const v=de(id);
 if(!v?.mots||!a(id,s))return Promise.resolve(null);
 const u=v.turath?`${v.base(s)}mots/${trois(s)}.txt`:`mots/${id}.txt`;
 if(!lus.has(u)){
  if(lus.size>7)lus.delete(lus.keys().next().value);
  lus.set(u,fetch(u,v.turath?{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'}:{}).then(r=>{if(!r.ok)throw Error('absent');return r.text()}).then(t=>t.split('\n').map(l=>l.split(' '))));
  lus.get(u).catch(()=>lus.delete(u));
 }
 return lus.get(u).then(l=>l[v.turath?0:s-1]||null);
}
if(!ICI)reprendre();
return {MANIERES,LECTURES,DEFAUT,PREMIER,toutes,de,a,adresse,sans,mots,sure,gardable,nom,court,titre,photo,manque,recevoir,actualiser,ligne,get du(){return du}};
})();
if(typeof module==='object')module.exports=Recitants;
