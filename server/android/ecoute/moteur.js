/* Écoute & Trajet : le lecteur.
   Un seul élément audio joue tout, une piste après l'autre et un verset après l'autre : c'est ce qui laisse la lecture
   s'enchaîner sans geste, écran éteint ou verrouillé. Un second ne fait que demander d'avance le verset suivant.
   Tout ce qui vient du dehors (horloge, minuteurs, sons gardés) est donné à la création : le lecteur s'essaie sans navigateur. */
const EcouteMoteur=(()=>{
'use strict';
const C=typeof module==='object'?require('./coeur.js'):EcouteCoeur,R=typeof module==='object'?require('../recitants/voix.js'):Recitants;
const ATTENTES=[1500,3000,6000,12000,20000];  // entre deux essais quand un verset n'arrive pas
const PATIENCE=180000;                         // sans réseau depuis trois minutes : on se met en pause
const FIGE=15000;                              // un chargement muet depuis quinze secondes compte comme un échec
const PAS=15;                                  // secondes de recul ou d'avance dans un son

function creer({audio,avance=null,son,dire=()=>{},garder=()=>{},avis=()=>{},horloge=()=>Date.now(),
  plusTard=(f,ms)=>setTimeout(f,ms),annuler=id=>clearTimeout(id),cible=globalThis,enLigne=()=>true,
  lier=b=>URL.createObjectURL(b),delier=u=>URL.revokeObjectURL(u),silence=null}){
 let m=C.vide(),pas=[],n=0,voulu=false,charge=false,sourd=false,fini=false,cede=false,amorce=false,ouvert=false;
 let tour=0,lien='',depart=0,essais=0,manques=0,depuis=0,sauts=0,notee=0,rappel=0,garde=0,reveil=0;
 let dodo=null,baisse=null,manque='';
 const vie=[];
 const ecouter=(c,nom,f)=>{c.addEventListener?.(nom,f);vie.push(()=>c.removeEventListener?.(nom,f))};
 const ici=()=>m.file[m.i]||null;
 const ms=()=>Math.max(0,Math.round((audio.currentTime||0)*1000));
 /* iOS ne laisse pas une page régler le volume : il reste à 1 quoi qu'on écrive. */
 let peutBaisser=false;
 try{audio.volume=.5;peutBaisser=audio.volume===.5;audio.volume=1}catch{}
 if(avance)avance.preload='auto';

 const etat=()=>!m.file.length?'vide':fini?'fini':!voulu?'pause':sourd||!charge?'attente':'lecture';
 const annoncer=()=>cible.dispatchEvent?.(new CustomEvent('turath-son',{detail:'ecoute'}));
 function lacher(){annuler(rappel);annuler(garde);rappel=garde=0}
 function noter(pos){
  const p=ici();
  if(!p)return;
  m={...m,ou:{k:C.cle(p),n,ms:p.t==='s'?0:Math.min(864e5,pos??ms())}};
  notee=horloge();garder(m);
 }
 function preparer(){
  const p=ici();
  pas=C.suite(p);
  n=p&&m.ou?.k===C.cle(p)?Math.min(m.ou.n,Math.max(0,pas.length-1)):0;
  charge=false;sourd=false;fini=false;
 }

 /* ---- Faire entendre ---- */
 function jouerSon(){
  const t=tour;
  let p;try{p=audio.play()}catch(err){p=Promise.reject(err)}
  p?.catch?.(err=>{
   // Sans geste, le navigateur refuse le premier son : on attend l'appui. Les autres échecs arrivent par « error ».
   if(t===tour&&voulu&&err?.name==='NotAllowedError'){voulu=false;avis('geste');dire()}
  });
 }
 function poser(url,debut){
  amorce=false;charge=false;sourd=false;depart=debut||0;
  if(lien&&lien!==url){delier(lien);lien=''}
  audio.src=url;
  surveiller();
  jouerSon();
 }
 /* La voix choisie, ou celle de départ si elle n'est plus en ligne. Une voix de TURÂTH peut ne pas avoir cette sourate : la piste est passée, et on le dit.
    Un verset absent de l'enregistrement est passé, dans le sens où l'on allait (d), et on le dit une fois pour tous ceux qui se suivent ; dit avec un autre, il est déjà entendu. */
 const adresse=x=>C.adresse(R.sure(m.voix),x.s,x.a);
 function verset(d=1){
  const sans=y=>y.b?'avec':R.sans(R.sure(m.voix),y.s,y.a),vers=d=>{let k=n;while(pas[k]&&!adresse(pas[k]))k+=d;return k};
  const trou=l=>{if(l.length){manque=l[0].s+':'+l[0].a+(l.length>1?'-'+l.at(-1).a:'');avis('trou')}};
  if(!pas.some(y=>!y.b&&adresse(y))){const l=pas.filter(y=>!y.b&&sans(y));trou(l);return passer(l.length?'':'voix')}
  let k=vers(d);if(k<0)k=vers(1);
  if(k!==n){
   trou(pas.slice(Math.min(n,k+1),Math.max(n+1,k)).filter(y=>sans(y)==='absent'));
   if(!pas[k])return finDePiste();
   n=k;noter();dire()
  }
  poser(adresse(pas[n]),0);
 }
 /* Un chargement qui ne dit rien, ni son ni erreur, finit par compter comme un échec. */
 function surveiller(){
  annuler(garde);
  garde=ici()?.t==='s'?plusTard(()=>{garde=0;if(voulu&&(sourd||!charge))rater()},FIGE):0;
 }
 async function lancer(i,ou){
  const t=++tour,p=m.file[i];
  lacher();
  if(!p){voulu=false;dire();return}
  m={...m,i};pas=C.suite(p);n=Math.min(ou?.n||0,Math.max(0,pas.length-1));
  voulu=true;fini=false;cede=false;charge=false;sourd=false;essais=0;depuis=0;manque='';
  annoncer();noter(ou?.ms||0);dire();
  if(p.t==='s')return verset(ou?.sens);
  let b=null;
  try{b=await son(p)}catch{}
  if(t!==tour)return;
  if(!b)return passer('absent');
  const u=lier(b);
  poser(u,ou?.ms||0);lien=u;
 }
 /* Sur iPhone, un son ne part que dans le geste même. Quand la piste doit d'abord être lue sur l'appareil, on fait entendre
    un silence dans le geste : l'élément reste ouvert pour la suite. */
 function amorcer(){
  if(ouvert||voulu||!silence)return;
  try{amorce=true;audio.src=silence();audio.play()?.catch?.(()=>{})}catch{amorce=false}
 }

 /* ---- Ce qui suit ---- */
 function finDuPas(){
  charge=false;
  if(n+1<pas.length){n++;noter();dire();return verset()}
  finDePiste();
 }
 function terminer(){
  voulu=false;fini=true;lacher();
  m={...m,i:0,ou:null};pas=C.suite(ici());n=0;
  garder(m);avis('fin');dire();
 }
 function finDePiste(){
  if(dodo?.piste)return dormir(true);
  const k=C.apres(m);
  if(k<0)return terminer();
  lancer(k);
 }
 /* Un son qui n'est plus sur l'appareil, ou qui ne se lit pas : on passe au suivant, sans tourner en rond. */
 function passer(raison){
  try{audio.pause()}catch{}      // le son qu'on quitte se tait, même s'il n'y a rien après lui
  if(raison)avis(raison);
  if(++sauts>=m.file.length){voulu=false;charge=false;sauts=0;dire();return}
  const k=C.suivante(m);
  if(k<0)return terminer();
  lancer(k);
 }
 function caler(){try{audio.pause()}catch{}voulu=false;charge=false;sourd=false;lacher();noter();avis('reseau');dire()}
 function rater(){
  const p=ici();
  if(!p||!voulu)return;
  if(p.t!=='s')return passer('illisible');
  lacher();charge=false;sourd=true;
  const t=horloge();
  if(!depuis)depuis=t;
  essais++;
  if(enLigne()&&essais>=3){
   // Le réseau répond, mais pas ce fichier : on le dit et on continue. Trois de suite, c'est autre chose : on s'arrête.
   if(++manques>=3)return caler();
   essais=0;manque=pas[n].b?'1:1':pas[n].s+':'+pas[n].a;avis('verset');
   return finDuPas();
  }
  if(t-depuis>PATIENCE)return caler();
  rappel=plusTard(()=>{rappel=0;if(voulu)verset()},ATTENTES[Math.min(essais-1,ATTENTES.length-1)]);
  dire();
 }
 /* Le verset suivant est demandé pendant que celui-ci s'entend : moins de blanc entre deux, et une coupure brève ne s'entend pas. */
 function devancer(){
  if(!avance)return;
  const p=ici();
  let x=p?.t==='s'&&pas.find((y,k)=>k>n&&adresse(y));
  if(!x){const k=C.apres(m),q=k>=0&&k!==m.i?m.file[k]:null;if(q?.t==='s')x=C.suite(q)[0]}
  const u=x?adresse(x):'';
  if(u&&avance.src!==u){avance.src=u;avance.load?.()}
 }

 /* ---- La minuterie de sommeil ---- */
 function minuterie(x){
  annuler(reveil);reveil=0;baisse=null;
  if(peutBaisser)audio.volume=1;
  dodo=x==='piste'?{piste:true}:x>0?{fin:horloge()+x*60000,minutes:x}:null;
  if(dodo?.fin)reveil=plusTard(()=>{reveil=0;tic()},x*60000+250);
  dire();
 }
 function tic(){
  if(!dodo?.fin)return;
  const t=horloge(),v=C.volume(t,dodo.fin),p=ici();
  if(v<1&&!baisse&&p)baisse={k:C.cle(p),i:m.i,n,ms:ms()};
  if(peutBaisser&&voulu)audio.volume=v;
  if(t>=dodo.fin)dormir(false);
 }
 /* Le son s'arrête ; on reprendra là où il a commencé à baisser, car la fin n'a guère été entendue. */
 function dormir(finPiste){
  const b=baisse,jouait=voulu;
  annuler(reveil);reveil=0;dodo=null;baisse=null;
  voulu=false;lacher();
  try{audio.pause()}catch{}
  if(peutBaisser)audio.volume=1;
  if(finPiste){
   const k=C.apres({...m,repete:m.repete==='piste'?'non':m.repete});
   m={...m,i:k<0?0:k,ou:null};preparer();garder(m);
  }else if(b&&b.i!==m.i&&m.file[b.i]&&C.cle(m.file[b.i])===b.k){
   // De courtes sourates : en une minute, la baisse a traversé une piste ou plus. On retourne à celle où elle a commencé.
   m={...m,i:b.i};pas=C.suite(ici());n=Math.min(b.n,Math.max(0,pas.length-1));charge=false;noter(b.ms);
  }else{
   const p=ici();
   if(p?.t==='s'){n=b&&b.k===C.cle(p)?Math.min(b.n,n):0;charge=false;noter()}
   else if(p){const d=b&&b.k===C.cle(p)?b.ms:0;try{audio.currentTime=d/1000}catch{};noter(d)}
  }
  if(jouait)avis('sommeil');
  dire();
 }

 /* ---- Ce que l'élément audio raconte ---- */
 ecouter(audio,'loadedmetadata',()=>{if(!amorce&&depart>0){try{audio.currentTime=depart/1000}catch{};depart=0}});
 ecouter(audio,'playing',()=>{
  if(amorce){ouvert=true;return}
  ouvert=true;charge=true;sourd=false;essais=0;manques=0;depuis=0;sauts=0;lacher();
  devancer();dire();
 });
 ecouter(audio,'waiting',()=>{if(!amorce&&voulu){sourd=true;surveiller();dire()}});
 ecouter(audio,'ended',()=>{if(!amorce&&voulu)finDuPas()});
 ecouter(audio,'error',()=>{if(!amorce&&voulu)rater()});
 // Le système peut couper le son lui-même (appel, autre application), puis le rendre : on le suit dans les deux sens.
 ecouter(audio,'pause',()=>{if(!amorce&&voulu&&charge&&audio.paused&&!audio.ended){voulu=false;noter();dire()}});
 ecouter(audio,'play',()=>{if(!amorce&&!voulu&&charge&&!fini&&!cede){voulu=true;dire()}});
 ecouter(audio,'timeupdate',()=>{
  if(amorce)return;
  tic();
  if(voulu&&charge&&ici()?.t!=='s'&&horloge()-notee>5000)noter();
 });
 ecouter(cible,'online',()=>{if(voulu&&rappel){lacher();essais=0;verset()}});
 ecouter(cible,'turath-son',ev=>{if(ev.detail==='ecoute')return;cede=true;if(voulu)pause();else dire()});

 /* ---- Les commandes ---- */
 function pause(){
  if(!voulu)return;
  voulu=false;lacher();
  try{audio.pause()}catch{}
  noter();dire();
 }
 function reprendre(){
  const p=ici();
  if(!p)return;
  if(fini||!charge||audio.ended)return lancer(m.i,!fini&&m.ou?.k===C.cle(p)?m.ou:null);
  voulu=true;cede=false;annoncer();jouerSon();dire();
 }
 const avancee=()=>n>(pas[0]?.b?1:0)||(ici()?.t!=='s'&&ms()>3000);
 function suivant(){const k=C.suivante(m);if(k<0)return false;lancer(k);return true}
 function precedent(){if(!ici())return;lancer(C.precedente(m,avancee()))}
 /* D'un verset dans une sourate, de quinze secondes dans un son. */
 function glisser(sens){
  const p=ici();
  if(!p)return;
  if(p.t==='s'){
   const k=n+sens;
   if(k<0||k>=pas.length)return;
   if(voulu)return lancer(m.i,{n:k,ms:0,sens});
   n=k;charge=false;noter();dire();return;
  }
  if(!charge)return;
  const fin=Number.isFinite(audio.duration)?audio.duration-1:Infinity;
  try{audio.currentTime=Math.max(0,Math.min(fin,audio.currentTime+sens*PAS))}catch{}
  noter();dire();
 }
 /* Aller droit à un verset de la sourate, ou à un instant du son : un appui sur le texte. */
 function viser(x){
  const p=ici();
  if(!p)return;
  if(p.t==='s'){if(x>=0&&x<pas.length)lancer(m.i,{n:x,ms:0});return}
  if(!charge||fini)return lancer(m.i,{n:0,ms:x});
  try{audio.currentTime=x/1000}catch{}
  noter(x);
  if(voulu)dire();else reprendre();
 }
 function regler(r){
  const voix=r.voix&&r.voix!==m.voix;
  m={...m,...r};garder(m);
  if(voix&&ici()?.t==='s'){if(voulu)lancer(m.i,{n,ms:0});else charge=false}
  if(avance&&voix)avance.removeAttribute?.('src');
  dire();
 }
 /* La file a changé sous le lecteur : il continue si sa piste est toujours celle en cours, sinon il prend la nouvelle. */
 function ajuster(neuf){
  const avant=ici(),jouait=voulu;
  m=neuf;garder(m);
  const p=ici();
  if(p&&p===avant){fini=false;if(charge)devancer();dire();return}
  if(!p){arreter();dire();return}
  if(jouait)return lancer(m.i);
  tour++;lacher();voulu=false;preparer();dire();
 }
 function arreter(){
  tour++;voulu=false;charge=false;sourd=false;lacher();
  try{audio.pause();audio.removeAttribute('src');audio.load?.()}catch{}
  if(lien){delier(lien);lien=''}
 }
 return {
  etat,pause,reprendre,suivant,precedent,glisser,viser,minuterie,regler,ajuster,amorcer,arreter,
  basculer(){voulu?pause():reprendre()},
  jouer(i,ou){lancer(i,ou)},
  charger(mem){m=mem;preparer();dire()},
  /* Où l'on en est : la piste, le pas dans sa suite (verset ou basmala), et le temps dans un son. */
  position(){
   const p=ici();
   if(!p)return null;
   const d=audio.duration;
   return {i:m.i,total:m.file.length,piste:p,n,pas:pas.length,verset:pas[n]||null,ms:charge&&p.t!=='s'?ms():p.t==='s'?0:m.ou?.k===C.cle(p)?m.ou.ms:0,au:charge?ms():0,duree:charge&&Number.isFinite(d)?Math.round(d*1000):0};
  },
  get memoire(){return m},get dodo(){return dodo},get cede(){return cede},get manque(){return manque},get peutBaisser(){return peutBaisser},
  fermer(){arreter();annuler(reveil);for(const f of vie)f()}
 };
}
return {creer,ATTENTES,PATIENCE,FIGE};
})();
if(typeof module==='object')module.exports=EcouteMoteur;
