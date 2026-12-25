/* Lecture du Coran : les règles de la page des versets, sans écran.
   Rien ici ne touche au texte : seulement des repères, des libellés et des tracés d'ornement. */
const LectureCoeur=(()=>{'use strict';
const CHIFFRES='٠١٢٣٤٥٦٧٨٩',PAS=20,VITESSES=[.5,.75,1,1.25,1.5],REPRISES=[1,2,3,5,0];

/* Le numéro d'un verset en chiffres arabes, pour le signe de fin de verset. */
const chiffres=n=>String(Math.max(0,Math.trunc(Number(n))||0)).replace(/\d/g,d=>CHIFFRES[d]);

/* L'étoile à huit branches qui porte la référence d'un verset : deux carrés croisés, tracés d'un seul trait. */
function etoile(centre=24,rayon=22){
  const creux=rayon*Math.SQRT1_2/Math.cos(Math.PI/8),net=x=>+x.toFixed(2);
  return 'M'+Array.from({length:16},(_,k)=>{const a=k*Math.PI/8,d=k%2?creux:rayon;return `${net(centre+d*Math.sin(a))} ${net(centre-d*Math.cos(a))}`}).join('L')+'Z';
}

/* « Juz 1 · Hizb 1 · Page 1 » : la place d'un verset dans le mushaf. Le hizb compte quatre quarts. */
const repere=(juz,quart,page)=>`Juz ${juz} · Hizb ${Math.ceil(quart/4)} · Page ${page}`;

/* Les deux boutons du bas de page : la suite de la sourate, la page voisine, ou la sourate voisine.
   sourate(i) rend la sourate d'un verset {id,name,start,count} ; page(i) rend sa page. */
function voisins({mode='verse',debut,fin,total=6236,sourate,page}){
  const ici=sourate(debut);
  const vers=(i,sens)=>{
    if(i<1||i>total)return null;
    const s=sourate(i),n=i-s.start+1,meme=s.id===sourate(sens<0?debut:fin).id;
    if(mode==='page')return {i,titre:`Page ${page(i)}`,sous:meme?'':s.name};
    if(mode==='focus')return {i,titre:meme?`Verset ${n}`:`${s.name} · ${n}`,sous:meme?'':sens<0?'Sourate précédente':'Sourate suivante'};
    // Changer de sourate, c'est arriver à son premier verset.
    if(!meme)return {i:s.start,titre:s.name,sous:sens<0?'Sourate précédente':'Sourate suivante'};
    const a=sens<0?Math.floor((n-1)/PAS)*PAS+1:n,b=sens<0?n:Math.min(s.count,n+PAS-1);
    return {i:s.start+a-1,titre:a===b?`Verset ${a}`:`Versets ${a} à ${b}`,sous:''};
  };
  return {avant:vers(debut-1,-1),apres:vers(fin+1,1),sourate:ici};
}

/* Ce que l'on lit : le dernier verset dont le haut a passé la ligne de lecture. « hauts » va en croissant. */
function enVue(hauts,ligne){let k=0;for(let j=0;j<hauts.length;j++){if(hauts[j]<=ligne)k=j;else break}return k}

/* Affichage « Page » : le verset de la fiche doit rester lisible entre l'en-tête et elle. Tout est dans la même unité.
   Rend '' s'il l'est déjà, 'end' pour le ranger juste au-dessus de sa fiche, 'start' pour le prendre à son début :
   quand il dépasse sous l'en-tête, ou quand il est trop haut pour tenir en entier. */
function ranger({haut,bas,tete,fiche,air=30,marge=14}){
  const debut=tete+air,fin=fiche-marge;
  if(haut>=tete-1&&bas<=fin+1)return '';
  if(bas-haut>fin-debut)return 'start';
  return bas>fin?'end':'start';
}

/* L'avancement d'un son, entre 0 et 1, même quand sa durée n'est pas encore connue. */
const avance=(instant,duree)=>Number.isFinite(duree)&&duree>0&&Number.isFinite(instant)?Math.min(1,Math.max(0,instant/duree)):0;
const duree=t=>Number.isFinite(t)&&t>0?`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`:'0:00';

/* Un appui sur la pastille de vitesse passe à la suivante, et revient au début après la plus rapide. */
const vitesseSuivante=v=>{const k=VITESSES.indexOf(Number(v));return k<0?1:VITESSES[(k+1)%VITESSES.length]};
const dire=v=>String(v).replace('.',',')+'×';

return {PAS,VITESSES,REPRISES,chiffres,etoile,repere,voisins,enVue,ranger,avance,duree,vitesseSuivante,dire};
})();
if(typeof module==='object')module.exports=LectureCoeur;
