/* Ce que l'oreille doit entendre d'une voix que l'atelier a calée. Il nomme les débuts dont il doute ; des témoins, pris un peu partout parmi ceux dont il est sûr, disent si l'on peut le croire.
   Un témoin faux : d'autres témoins s'écoutent. Un second : tout s'écoute. Rien ici ne touche à l'écran.
   Une écoute : {l : les instants à entendre ce tour-ci, temoins : ceux d'entre eux qui en sont, vus : ce qui a été entendu, encore : c'est déjà le second tour}. */
const OeuvresOreille=(()=>{
'use strict';
const TEMOINS=10,ordre=(a,b)=>a-b;
const debuts=r=>r.filter(m=>m[2]!==2).map(m=>m[0]);
/* Un dans chaque dixième de la voix. */
const tirer=(l,hasard)=>Array.from({length:TEMOINS},(_,k)=>{const a=Math.floor(k*l.length/TEMOINS),b=Math.floor((k+1)*l.length/TEMOINS);return l[a+Math.floor(hasard()*(b-a))]});
/* bilan : ce qu'en dit l'atelier, {incertain, ecouter : les débuts dont il doute, faibles : les passages qu'il n'a pas reconnus}. null : tout s'écoute, parce qu'il le demande ou qu'on n'y gagnerait presque rien. */
function choisir(reperes,{incertain,ecouter=[],faibles=[]},hasard=Math.random){
 const d=debuts(reperes),l=new Set([d[0],d[d.length-1]]),doutes=new Set(ecouter);
 for(const ms of d)if(doutes.has(ms)||faibles.some(([a,b])=>ms>=a&&ms<=b))l.add(ms);
 const surs=d.filter(ms=>!l.has(ms));
 if(incertain||surs.length<2*TEMOINS)return null;
 const temoins=tirer(surs,hasard);
 return {l:[...l,...temoins].sort(ordre),temoins,vus:[]}
}
/* Des repères ont changé : un début déplacé garde sa place dans la liste, un nouveau s'y ajoute. */
function changer(e,avant,apres){
 const a=new Set(debuts(avant)),b=debuts(apres),la=new Set(b);
 return {...e,l:[...new Set([...e.l.filter(ms=>la.has(ms)),...b.filter(ms=>!a.has(ms))])].sort(ordre),vus:e.vus.filter(ms=>la.has(ms))}
}
/* Le tour est fini. Un témoin qui n'est plus où il était n'était pas juste. Rend le tour suivant, ou null : la voix est vérifiée. */
function suivante(e,reperes,hasard=Math.random){
 const d=debuts(reperes),la=new Set(d),vus=new Set(e.vus),reste=d.filter(ms=>!vus.has(ms)),faux=e.temoins.filter(ms=>!la.has(ms)).length;
 if(!faux||!reste.length)return null;
 if(faux>1||e.encore||reste.length<2*TEMOINS)return {l:reste,temoins:[],vus:e.vus,encore:true};
 const temoins=tirer(reste,hasard);return {l:temoins,temoins,vus:e.vus,encore:true}
}
/* Les instants qu'il reste à entendre. jusqua : la place d'une vérification sans écoute, d'un bout à l'autre. */
const reste=(e,reperes,jusqua=-1)=>e?e.l.filter(ms=>!e.vus.includes(ms)):debuts(reperes).filter(ms=>ms>jusqua);
/* Ce que rend une sauvegarde : des instants de cette voix, ou rien. */
function lire(e,reperes){
 const d=new Set(debuts(reperes)),l=(k,ok)=>Array.isArray(e?.[k])?[...new Set(e[k])].filter(ok).sort(ordre):[],de=k=>l(k,ms=>d.has(ms)),liste=de('l');
 return liste.length?{l:liste,temoins:l('temoins',ms=>Number.isSafeInteger(ms)&&ms>=0).slice(0,TEMOINS),vus:de('vus'),...(e.encore===true?{encore:true}:{})}:null
}
return {debuts,choisir,changer,suivante,reste,lire}
})();
if(typeof module==='object')module.exports=OeuvresOreille;
