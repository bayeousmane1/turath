/* Heures de prière : le Soleil. D'un lieu et d'un jour, les instants où il passe au méridien, se lève, se couche, descend de tant de
   degrés sous l'horizon, ou allonge une ombre d'une longueur donnée. Tout est calculé sur l'appareil, avec les mêmes positions du
   Soleil que la Qibla (Jean Meeus, Astronomical Algorithms) : à deux ou trois secondes près sur une heure ordinaire. */
const PriereSoleil=(()=>{
'use strict';
const Q=typeof module==='object'?require('../qibla/core.js'):QiblaCore;
const {sin,cos,tan,turn}=Q,DEG=180/Math.PI,JOUR=864e5,MIN=6e4;
/* Lever et coucher : le bord du disque touche l'horizon, la réfraction comprise (34' d'air et 16' de demi-disque). */
const HORIZON=-5/6;

/* ---- Le jour et l'heure d'un lieu ----
   Un jour est compté depuis le 1er janvier 1970, sans heure ni fuseau, comme dans le calendrier spirituel. */
const formats=new Map;
function format(zone){
 const k=zone||'';let f=formats.get(k);
 if(f)return f;
 const o={hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'};
 try{f=new Intl.DateTimeFormat('en-GB',{...o,timeZone:zone||undefined})}catch{f=new Intl.DateTimeFormat('en-GB',o)}
 formats.set(k,f);return f;
}
function lu(ms,zone){
 const p={};for(const x of format(zone).formatToParts(ms))p[x.type]=+x.value;
 return {j:Math.round(Date.UTC(p.year,p.month-1,p.day)/JOUR),min:p.hour%24*60+p.minute,s:p.second};
}
/* Le Maroc est à l'heure GMT toute l'année depuis le 20 septembre 2026. Un appareil dont la base des fuseaux est plus ancienne l'ignore et
   compte une heure de trop, sauf pendant le Ramadan : on le reconnaît à ce qu'il croit du 1er décembre 2026. Une base à jour, elle, est
   crue sur parole, y compris pour ce qui changerait plus tard. */
const REVENUS=['Africa/Casablanca','Africa/El_Aaiun'],DEPUIS=Date.UTC(2026,8,20,1),TEMOIN=Date.UTC(2026,11,1),vus=new Map;
function perime(zone){
 if(!REVENUS.includes(zone))return false;
 if(!vus.has(zone))vus.set(zone,lu(TEMOIN,zone).min!==0);
 return vus.get(zone);
}
const revenu=(zone,ms)=>REVENUS.includes(zone)&&ms>=DEPUIS;
/* {j : le jour, min : les minutes depuis minuit, s : les secondes}, à l'horloge de ce lieu. */
const local=(ms,zone)=>lu(ms,revenu(zone,ms)&&perime(zone)?'UTC':zone);
/* Ce que l'horloge de ce lieu a d'avance sur le temps universel, en millisecondes. */
function avance(ms,zone){const x=local(ms,zone);return x.j*JOUR+x.min*MIN+x.s*1e3-Math.floor(ms/1e3)*1e3}
/* L'instant où l'horloge de ce lieu marque tant de minutes, ce jour-là. L'heure qui saute au printemps retombe juste après le saut. */
function instant(j,min,zone){
 const u=j*JOUR+min*MIN,t=u-avance(u,zone);
 return u-avance(t,zone);
}

/* ---- Le Soleil ---- */
/* Son angle horaire, en degrés : 0 au méridien, négatif avant, positif après. */
const angle=(ms,lon,s)=>turn(0,Q.sidereal(ms,lon)-s.ra);
const hauteurDe=(ms,p,s)=>Math.asin(Math.max(-1,Math.min(1,sin(p.lat)*sin(s.dec)+cos(p.lat)*cos(s.dec)*cos(angle(ms,p.lon,s)))))*DEG;
/* La hauteur du centre du Soleil, sans la réfraction : c'est elle que nomment les conventions (« 18° sous l'horizon »). */
const hauteur=(ms,p)=>hauteurDe(ms,p,Q.sunEq(ms));
/* Le passage au méridien le plus proche de midi, à l'horloge du lieu. */
function meridien(p,j){
 let t=instant(j,720,p.zone);
 for(let k=0;k<6;k++){const d=angle(t,p.lon,Q.sunEq(t))/360*JOUR;t-=d;if(Math.abs(d)<20)break}
 return t;
}
/* L'instant où le Soleil est à cette hauteur, avant (-1) ou après (1) le méridien « m ». Rien s'il ne l'atteint pas ce jour-là. */
function passage(p,m,h,sens){
 let t=m+sens*JOUR/4,c=0;
 for(let k=0;k<12;k++){
  const s=Q.sunEq(t);
  c=(sin(h)-sin(p.lat)*sin(s.dec))/(cos(p.lat)*cos(s.dec));
  const d=turn(angle(t,p.lon,s),sens*Math.acos(Math.max(-1,Math.min(1,c)))*DEG)/360*JOUR;
  t+=d;
  if(Math.abs(d)<20)break;
 }
 return Math.abs(c)<=1?t:null;
}
/* L'ombre d'un objet, mesurée en « longueurs » de cet objet, vaut « fois » de plus que son ombre à midi. */
function ombre(p,m,fois){
 const midi=Math.abs(p.lat-Q.sunEq(m).dec);
 if(midi>=89.5)return null;
 return passage(p,m,Math.atan(1/(fois+tan(midi)))*DEG,1);
}
/* La courbe du Soleil sur le jour civil, de minuit à minuit : [minute, hauteur], pour la dessiner. */
function courbe(p,j,pas=15){
 const l=[];for(let k=0;k<=1440;k+=pas)l.push([k,hauteur(instant(j,k,p.zone),p)]);
 return l;
}
return {HORIZON,JOUR,MIN,perime,revenu,local,avance,instant,hauteur,meridien,passage,ombre,courbe};
})();
if(typeof module==='object')module.exports=PriereSoleil;
