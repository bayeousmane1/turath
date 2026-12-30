/* Écoute & Trajet : les règles, sans écran ni son.
   Une file de pistes (une sourate, un passage, la voix d'une œuvre, la récitation jointe à un livre), ce qui vient après chacune,
   la minuterie de sommeil, et ce que l'on garde d'un jour à l'autre. */
const EcouteCoeur=(()=>{
'use strict';
const R=typeof module==='object'&&module.exports?require('../recitants/voix.js'):Recitants;
const MAX=300,LISTES=12,FONDU=60000,REPETE=['non','file','piste'],DODO=[15,30,45,60];
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const nom=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
const titre=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,60):'';

/* Une piste, remise au propre ; null si elle ne désigne rien. comptes : le nombre de versets de chacune des 114 sourates. */
function piste(x,comptes){
 if(!x||typeof x!=='object')return null;
 if(x.t==='s'){
  const n=entier(x.s,1,114)?comptes[x.s-1]:0;
  if(!n)return null;
  const de=entier(x.de,1,n)?x.de:1,a=entier(x.a,de,n)?x.a:n;
  return {t:'s',s:x.s,de,a};
 }
 if(x.t==='o')return nom(x.id)&&nom(x.p)?{t:'o',id:x.id,p:x.p}:null;
 if(x.t==='l')return nom(x.id)?{t:'l',id:x.id}:null;
 return null;
}
const cle=x=>x.t==='s'?`s:${x.s}:${x.de}-${x.a}`:x.t==='o'?`o:${x.id}:${x.p}`:`l:${x.id}`;
const entiere=(x,comptes)=>x.t==='s'&&x.de===1&&x.a===comptes[x.s-1];

/* Ce qui s'entend, dans l'ordre. La basmala ouvre une sourate prise à son premier verset, comme dans le mushaf :
   sauf la Fâtiha, dont elle est le premier verset, et at-Tawba, qui n'en porte pas. */
function suite(x){
 const l=[];
 if(x?.t!=='s')return l;
 if(x.de===1&&x.s!==1&&x.s!==9)l.push({s:1,a:1,b:true});
 for(let a=x.de;a<=x.a;a++)l.push({s:x.s,a});
 return l;
}
/* Des versets qui se suivent dans le mushaf (rangs 1 à 6 236), en pistes : une par sourate traversée. */
function passages(de,a,comptes){
 const l=[];
 let d=1;
 for(let s=1;s<=114;s++){
  const f=d+comptes[s-1]-1;
  if(f>=de&&d<=a)l.push({t:'s',s,de:Math.max(de,d)-d+1,a:Math.min(a,f)-d+1});
  d=f+1;
 }
 return l;
}

/* ---- La mémoire : la file, où l'on en est, les réglages, les listes gardées ---- */
function vide(){return {v:1,file:[],i:0,ou:null,voix:'minshawi',repete:'non',veille:true,vue:{t:1,ph:true,fr:true},listes:[]}}
function pistes(l,comptes,max=MAX){
 const out=[];
 for(const y of Array.isArray(l)?l:[]){const p=piste(y,comptes);if(p&&out.length<max)out.push(p)}
 return out;
}
function memoire(x,comptes){
 const m=vide();
 if(!x||typeof x!=='object')return m;
 m.file=pistes(x.file,comptes);
 if(entier(x.i,0,m.file.length-1))m.i=x.i;
 const ici=m.file[m.i];
 if(ici&&x.ou&&x.ou.k===cle(ici)&&entier(x.ou.n,0,300)&&entier(x.ou.ms,0,864e5))m.ou={k:x.ou.k,n:x.ou.n,ms:x.ou.ms};
 if(R.gardable(x.voix))m.voix=x.voix;
 if(REPETE.includes(x.repete))m.repete=x.repete;
 m.veille=x.veille!==false;
 if(x.vue&&typeof x.vue==='object')m.vue={t:entier(x.vue.t,0,3)?x.vue.t:1,ph:x.vue.ph!==false,fr:x.vue.fr!==false};
 for(const l of Array.isArray(x.listes)?x.listes:[]){
  const n=titre(l?.nom),f=pistes(l?.file,comptes);
  if(n&&f.length&&m.listes.length<LISTES&&!m.listes.some(y=>y.nom===n))m.listes.push({nom:n,file:f});
 }
 return m;
}

/* ---- La file ---- */
/* ou : 'fin', ou 'apres' pour passer juste après la piste en cours. Rend la mémoire, le rang de la première piste posée, et combien l'ont été. */
function ajouter(m,l,ou='fin'){
 const pris=l.slice(0,Math.max(0,MAX-m.file.length));
 const rang=ou==='apres'&&m.file.length?m.i+1:m.file.length;
 if(!pris.length)return {m,rang:-1,pris:0};
 return {m:{...m,file:[...m.file.slice(0,rang),...pris,...m.file.slice(rang)]},rang,pris:pris.length};
}
function oter(m,k){
 if(!m.file[k])return m;
 const file=m.file.filter((_,j)=>j!==k);
 if(k<m.i)return {...m,file,i:m.i-1};
 if(k>m.i)return {...m,file};
 return {...m,file,i:Math.min(m.i,Math.max(0,file.length-1)),ou:null};
}
function deplacer(m,k,sens){
 const j=k+sens;
 if(!m.file[k]||!m.file[j])return m;
 const file=m.file.slice();
 [file[k],file[j]]=[file[j],file[k]];
 return {...m,file,i:m.i===k?j:m.i===j?k:m.i};
}
const vider=m=>({...m,file:[],i:0,ou:null});
/* Quand une piste s'achève d'elle-même : la même, la suivante, le début de la file, ou rien (-1). */
function apres(m){
 if(!m.file.length)return -1;
 if(m.repete==='piste')return m.i;
 if(m.i+1<m.file.length)return m.i+1;
 return m.repete==='file'?0:-1;
}
/* Le bouton « suivant » ne redit jamais la même piste. */
const suivante=m=>m.i+1<m.file.length?m.i+1:m.repete==='file'&&m.file.length>1?0:-1;
/* « Précédent » revient d'abord au début de la piste ; au début, il passe à celle d'avant. */
const precedente=(m,avance)=>avance?m.i:m.i>0?m.i-1:m.repete==='file'&&m.file.length>1?m.file.length-1:m.i;
function mesure(file){
 let versets=0,sons=0;
 for(const x of file)if(x.t==='s')versets+=x.a-x.de+1;else sons++;
 return {pistes:file.length,versets,sons};
}

/* ---- Les listes gardées ---- */
function garder(m,nomListe){
 const n=titre(nomListe);
 if(!n||!m.file.length)return null;
 const autres=m.listes.filter(x=>x.nom!==n);
 if(autres.length>=LISTES)return null;
 return {...m,listes:[{nom:n,file:m.file.slice()},...autres]};
}
const oublier=(m,k)=>({...m,listes:m.listes.filter((_,j)=>j!==k)});
const rouvrir=(m,k)=>m.listes[k]?{...m,file:m.listes[k].file.slice(),i:0,ou:null}:m;
/* Une sauvegarde reçue s'ajoute : les listes d'ici gardent leur nom, et la file d'ici n'est remplacée que si elle est vide. */
function reunir(ici,recu,comptes){
 const r=memoire(recu,comptes),m={...ici,listes:ici.listes.slice()};
 for(const l of r.listes)if(m.listes.length<LISTES&&!m.listes.some(y=>y.nom===l.nom))m.listes.push(l);
 if(!m.file.length&&r.file.length){m.file=r.file;m.i=r.i;m.ou=r.ou}
 return m;
}

/* ---- La minuterie de sommeil ---- */
/* Le volume à un instant : plein jusqu'à la dernière minute, puis une baisse régulière à l'oreille, jusqu'au silence. */
function volume(maintenant,fin,fondu=FONDU){
 if(!fin)return 1;
 const r=(fin-maintenant)/fondu;
 return r>=1?1:r<=0?0:Math.round(r*r*1000)/1000;
}
const mn=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
/* Ce qu'il reste avant l'arrêt, en clair : « 29 min », « moins d'une minute ». */
function reste(ms){
 const m=Math.ceil(ms/60000);
 return ms<=0?'':m<=1?'moins d’une minute':m+' min';
}

/* ---- Le texte qui suit la voix ---- */
/* Où en est la voix dans une œuvre calée. Un repère dit : à cet instant commence ce vers (ou -1 : un silence, un chœur), et quelle moitié.
   part : ce qui est déjà dit du passage, de 0 à 1, pour faire avancer un vers plus haut que l'écran. */
function lieu(reperes,ms,duree=0){
 let a=0,b=reperes.length;
 while(a<b){const c=(a+b)>>1;if(reperes[c][0]<=ms)a=c+1;else b=c}
 const i=a-1,r=reperes[i];
 if(!r||r[1]<0)return {l:-1,m:0,part:0};
 let d=i,f=i+1;
 while(d&&reperes[d][2]===2&&reperes[d-1][1]===r[1])d--;
 while(f<reperes.length&&reperes[f][1]===r[1]&&reperes[f][2]===2)f++;
 const fin=reperes[f]?.[0]??Math.max(duree,ms),de=reperes[d][0];
 return {l:r[1],m:r[2],part:fin>de?Math.min(1,(ms-de)/(fin-de)):0};
}
/* La grandeur des lettres selon la longueur : un verset court remplit l'écran, un long y tient. Les signes de voyelle ne comptent pas. */
function corpsDe(t){const n=[...String(t).replace(/\p{M}/gu,'')].length;return n<=70?'g':n<=170?'m':n<=360?'p':'x'}

return {MAX,LISTES,lieu,corpsDe,FONDU,REPETE,DODO,adresse:R.adresse,piste,pistes,cle,entiere,suite,passages,vide,memoire,ajouter,oter,deplacer,vider,apres,suivante,precedente,mesure,garder,oublier,rouvrir,reunir,volume,mn,reste,titre};
})();
if(typeof module==='object')module.exports=EcouteCoeur;
