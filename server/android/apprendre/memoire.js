/* La mémoire de l'Apprentissage : ce qui tient, ce qui s'efface et le bon jour pour y revenir.
 * Pour chaque verset, on garde quatre nombres et rien d'autre : la tenue en jours, le dernier jour, le nombre de fois, les mots fragiles.
 * « Tenue » : le temps après lequel on se souvient encore neuf fois sur dix. Chaque rappel réussi l'allonge, un oubli la raccourcit. */
const Memoire=(()=>{'use strict';
const CLE='turath.apprendre.1',ANCIENNE='turath-revision-planning-1',REPRISE='turath-revision-1',MAX=60,CADENCE=[1,3,7,14,30,60];
const OBJECTIFS=[0,3,5,10,20];
const REGLAGES={lecture:'h',voixH:'minshawi',voixW:'w-dosary',fois:3,vitesse:1,souffle:5,seul:1};
const PERMIS={lecture:['h','w'],voixH:['minshawi','afasy','baset','shatri','sudais','rifai','shuraym'],voixW:['w-dosary','w-jazairi','w-baset'],fois:[1,2,3,5,7,10],vitesse:[.7,.85,1,1.15],souffle:[0,3,5,8],seul:[0,1]};
const reference=k=>typeof k==='string'&&(/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(k)||/^L[\w-]{1,40}:\d{1,5}$/.test(k));
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function jour(d=new Date()){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)}
const vide=()=>({v:1,objectif:0,jours:{},versets:{},cours:null,khassida:null,reglages:{...REGLAGES},allure:0});

/* Tout ce qui vient du stockage ou d'une sauvegarde est contrôlé, ligne par ligne. */
function nettoyer(x){
  const e=vide();if(!x||typeof x!=='object'||x.v!==1)return e;
  if(OBJECTIFS.includes(x.objectif))e.objectif=x.objectif;
  if(Number.isFinite(x.allure)&&x.allure>=.2&&x.allure<=4)e.allure=x.allure;
  for(const [j,n] of Object.entries(x.jours||{}).slice(-800))if(/^\d{5}$/.test(j)&&entier(n,1,9999))e.jours[j]=n;
  for(const [k,r] of Object.entries(x.versets||{}).slice(0,20000)){
    if(!reference(k)||!Array.isArray(r))continue;const [s,d,n,f]=r;
    if(!Number.isFinite(s)||s<.3||s>MAX*4||!entier(d,0,99999)||!entier(n,0,99999))continue;
    const mots=(Array.isArray(f)?f:[]).filter(m=>entier(m,0,300)).slice(0,12);
    e.versets[k]=mots.length?[s,d,n,mots]:[s,d,n];
  }
  /* Le passage en cours : dans le Coran, et dans un texte ajouté. */
  const passage=(c,livre)=>c&&typeof c==='object'&&(livre?typeof c.livre==='string'&&/^[\w-]{1,40}$/.test(c.livre):entier(c.s,1,114))&&[c.a,c.b,c.i].every(n=>entier(n,1,20000))&&c.a<=c.i&&c.i<=c.b?{...(livre?{livre:c.livre}:{s:c.s}),a:c.a,b:c.b,i:c.i,niveau:entier(c.niveau,0,4)?c.niveau:0}:null;
  e.cours=passage(x.cours,false);e.khassida=passage(x.khassida,true);
  for(const k in REGLAGES)if(PERMIS[k].includes(x.reglages?.[k]))e.reglages[k]=x.reglages[k];
  return e;
}
/* Première ouverture : les anciennes révisions gardent leurs dates. */
function reprendre(e,brut,position){
  try{for(const r of JSON.parse(brut||'[]'))if(reference(r.key)&&entier(r.due,0,99999)&&entier(r.level,0,5)&&!e.versets[r.key]){const s=r.level?CADENCE[r.level-1]:.5;e.versets[r.key]=[s,Math.max(0,r.due-Math.max(1,Math.round(s))),1]}}catch{}
  try{const p=JSON.parse(position||'null');if(!e.cours&&p&&entier(p.s,1,114)&&entier(p.from,1,286)&&entier(p.pos,p.from,286)&&entier(p.to,p.pos,286))e.cours={s:p.s,a:p.from,b:p.to,i:p.pos,niveau:3}}catch{}
  return e;
}

/* La chance de s'en souvenir aujourd'hui, de 0 à 1. */
const souvenir=(r,j)=>1/(1+Math.max(0,j-r[1])/(9*r[0]));
const attente=s=>Math.max(1,Math.min(MAX,Math.round(s)));
const echeance=r=>r[1]+attente(r[0]);
/* 0 : à reprendre · 1 : fragile · 2 : bien, avec une hésitation · 3 : solide */
function apres(r,note,j){
  if(!r)return [[.5,1,2.5,4][note],j,1];
  const [s,,n]=r,R=souvenir(r,j);
  if(!note)return [Math.max(.5,Math.min(6,s*.3)),j,n+1];
  const elan=(Math.exp(2.2*(1-R))-1)/(Math.exp(.22)-1),gain=1+Math.min(3.5,[0,.3,.9,1.7][note]*s**-.14*elan);
  return [Math.min(MAX*4,Math.max(s*gain,[0,1,2.5,4][note])),j,n+1];
}
function noter(e,k,note,j,mots=[]){
  if(!reference(k)||!entier(note,0,3))return e;
  const deja=e.versets[k],r=apres(deja,note,j),f=[...new Set(mots.filter(m=>entier(m,0,300)))].slice(0,12);
  /* Un mot qui a bloqué reste signalé jusqu'à ce que le verset passe sans accroc. */
  const garde=note===3?[]:[...new Set([...f,...(note===2?[]:deja?.[3]||[])])].slice(0,12);
  e.versets[k]=garde.length?[...r,garde]:r;
  /* Le compte du jour est celui des versets récités, pas des essais : le même verset redit ne compte qu'une fois. */
  if(deja?.[1]!==j)e.jours[j]=(e.jours[j]||0)+1;
  return e;
}
const etat=(r,j)=>!r?'':r[0]<2||souvenir(r,j)<.8?'fragile':r[0]<14||souvenir(r,j)<.9?'cours':'solide';
/* Une portion déjà apprise ailleurs : les vérifications s'étalent, elles ne tombent pas toutes le même jour. */
function declarer(e,cles,j,parJour=20){
  const neufs=[...new Set(cles)].filter(k=>reference(k)&&!e.versets[k]);
  neufs.forEach((k,i)=>{const dans=Math.floor(i/parJour);e.versets[k]=[Math.max(8,Math.min(MAX,dans)),0,1];const s=e.versets[k][0];e.versets[k][1]=j+dans-attente(s)});
  return neufs.length;
}
function oublier(e,cles){for(const k of cles)delete e.versets[k];return e}

const ordre=(a,b)=>{const [x,y]=[a,b].map(k=>k.split(':'));return x[0]===y[0]?x[1]-y[1]:x[0].localeCompare(y[0],'fr',{numeric:true})};
/* Les versets du jour, regroupés en passages qui se récitent d'un trait : le plus fragile d'abord. */
function passages(e,j,{tout=false,max=12,seulement}={}){
  const cles=Object.keys(e.versets).filter(k=>(tout||echeance(e.versets[k])<=j)&&(!seulement||seulement(k))).sort(ordre),out=[];
  for(const k of cles){
    const [s,a]=k.split(':'),n=+a,p=out.at(-1);
    if(p&&p.s===s&&n-p.b<=2&&n-p.a<max){p.b=n;p.cles.push(k)}
    else out.push({s,a:n,b:n,cles:[k]});
  }
  for(const p of out){p.souvenir=Math.min(...p.cles.map(k=>souvenir(e.versets[k],j)));p.fragiles=p.cles.reduce((t,k)=>t+(e.versets[k][3]?.length||0),0)}
  return out.sort((a,b)=>a.souvenir-b.souvenir||b.fragiles-a.fragiles);
}
/* « Révision éclair » : ce qui tient dans le temps donné, les passages hésitants en premier. */
function eclair(e,j,duree,secondes=180){
  const dus=passages(e,j,{max:6}),cles=new Set(dus.flatMap(p=>p.cles)),reste=passages(e,j,{tout:true,max:4,seulement:k=>!cles.has(k)&&(e.versets[k][3]?.length||e.versets[k][0]<2)});
  const out=[];let t=0;
  for(const p of [...dus.sort((a,b)=>b.fragiles-a.fragiles||a.souvenir-b.souvenir),...reste]){const d=duree(p);if(out.length&&t+d>secondes)continue;out.push(p);t+=d;if(t>=secondes||out.length>=8)break}
  return {passages:out,duree:t};
}
const aVenir=(e,j,n=7)=>{const t=Array(n).fill(0);for(const r of Object.values(e.versets)){const d=Math.max(0,echeance(r)-j);if(d<n)t[d]++}return t};
/* Les jours d'étude des trente derniers jours. Un jour manqué n'efface rien. */
const regularite=(e,j)=>{let n=0;for(let i=0;i<30;i++)if(e.jours[j-i])n++;return n};
function semaine(e,j){
  const lundi=j-(j+3)%7;
  return Array.from({length:7},(_,i)=>{const d=lundi+i,n=e.jours[d]||0;return {jour:d,n,plein:n>0&&n>=(e.objectif||1),aujourdhui:d===j,futur:d>j}});
}
function bilan(e,j,cles){const t={fragile:0,cours:0,solide:0};for(const k of cles){const x=etat(e.versets[k],j);if(x)t[x]++}return t}
return {CLE,ANCIENNE,REPRISE,OBJECTIFS,REGLAGES,PERMIS,MAX,jour,vide,nettoyer,reprendre,souvenir,echeance,attente,apres,noter,etat,declarer,oublier,passages,eclair,aVenir,regularite,semaine,bilan,ordre,reference};
})();
if(typeof module!=='undefined')module.exports=Memoire;
