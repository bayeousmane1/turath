/* Cartes à partager : les règles, sans écran.
   Un texte entre entier sur ses cartes, ou la carte n'est pas faite : jamais coupé, jamais abrégé.
   Le texte du Coran n'est ni retouché ni redessiné : il est écrit tel quel, avec la police de l'application. */
const CartesCoeur=(()=>{'use strict';
/* Les formats : la largeur et la hauteur de l'image, et la part du haut et du bas à laisser libre
   (un statut est recouvert, en haut et en bas, par les commandes de la messagerie). */
const FORMATS={
 statut:{nom:'Statut',l:1080,h:1920,haut:.135,bas:.140},
 portrait:{nom:'Portrait',l:1080,h:1350,haut:.052,bas:.050},
 carre:{nom:'Carré',l:1080,h:1080,haut:.050,bas:.046}
};
const STYLES={
 emeraude:{nom:'Émeraude',fond:['#0e4a37','#06271c'],lueur:'#1f7052',encre:'#fbf6ea',doux:'#d6d0b8',or:'#d9b55c',vif:'#f3d98b'},
 nuit:{nom:'Nuit',fond:['#111b1d','#050809'],lueur:'#22353a',encre:'#f4efe2',doux:'#b7b4a4',or:'#cfa94f',vif:'#ecd08a'},
 ivoire:{nom:'Ivoire',fond:['#fdf9ee','#efe2c4'],lueur:'#ffffff',encre:'#14362a',doux:'#5b533f',or:'#96690f',vif:'#b4852a'}
};
const MARGE=104,PAGES_MAX=10,SURETE=.985;
const borne=(v,a,b)=>Math.min(b,Math.max(a,v));
const chiffres=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const ARABE=/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
// Un signe de pause ou un numéro de verset, seul : il ne commence jamais une ligne.
const COLLE=/^[\u0610-\u061a\u06d6-\u06ed\u06dd\u0660-\u0669]+$/;
const INSECABLE='\u00a0';
/* Les blancs sont rangés, rien d'autre ne change : chaque signe du texte reste à sa place. */
const serrer=t=>String(t??'').replace(/[\t\r \u00a0]+/g,' ').replace(/ ?(\n ?)+/g,'\n').trim();
function mots(paragraphe){
 const l=[];
 for(const m of paragraphe.split(' ')){if(!m)continue;if(l.length&&COLLE.test(m))l[l.length-1]+=INSECABLE+m;else l.push(m)}
 return l
}
function habiller(m,large,mesure){
 const l=[];let c='';
 for(const mot of m){const essai=c?c+' '+mot:mot;if(c&&mesure(essai)>large){l.push(c);c=mot}else c=essai}
 if(c)l.push(c);return l
}
/* Coupe un texte en lignes qui tiennent dans la largeur. Les retours à la ligne voulus sont gardés.
   Les lignes d'un même paragraphe sont équilibrées : pas de mot orphelin en dernière ligne. */
function couper(texte,large,mesure){
 const sortie=[];
 for(const para of serrer(texte).split('\n')){
  const m=mots(para);if(!m.length)continue;
  let l=habiller(m,large,mesure);
  if(l.length>1){let bas=large*.450,haut=large;for(let i=0;i<10;i++){const w=(bas+haut)/2;if(habiller(m,w,mesure).length===l.length)haut=w;else bas=w}l=habiller(m,haut,mesure)}
  sortie.push(...l)
 }
 return sortie
}
/* Ce que disent des lignes, remis bout à bout : sert à prouver que rien n'a été perdu. */
const dit=lignes=>lignes.join(' ').replaceAll(INSECABLE,' ');
const pareil=(lignes,texte)=>dit(lignes)===serrer(texte).replace(/\n/g,' ');

/* Le modèle d'une carte, nettoyé. genre : 'verset' (Coran), 'vers' (un passage d'un livre de la personne), 'etape' (Patrimoine). */
function modele(m){
 const genre=['verset','vers','etape'].includes(m?.genre)?m.genre:'vers',t=k=>serrer(m?.[k]).slice(0,k==='ar'||k==='fr'?12000:240);
 const o={genre,ar:t('ar'),fr:t('fr'),tete:t('tete'),teteAr:t('teteAr'),titre:t('titre'),date:t('date'),ref:t('ref'),credit:t('credit'),image:m?.image||''};
 if(!o.ar&&!o.fr&&!o.titre)return null;
 return o
}
/* La légende qui accompagne l'image dans la messagerie : d'où vient le texte, rien de plus. */
const legende=m=>[m.tete,m.titre,m.ref].filter(Boolean).join(' · ');

/* Compose les cartes d'un modèle.
   mesure(genre, taille, texte) rend la largeur du texte en pixels. choix : {fr:false} retire la traduction quand il y a aussi l'arabe.
   Rend {pages:[{traits,ar,fr,titre}], tailles} ou {e:'mot'|'long'}.
   Chaque trait porte sa place : g (genre), t (texte), y (milieu de la ligne), taille. */
/* Répartit des lignes sur le moins de cartes possible, remplies de façon égale. Rien si dix cartes ne suffisent pas. */
function repartir(corps,total,dispo){
 for(let n=Math.max(2,Math.ceil(total/dispo));n<=PAGES_MAX;n++){
  const pages=[[]],cible=total/n;let h=0,ok=true;
  for(const x of corps){
   const derniere=pages.length===n;
   if(h&&(h+x.h>dispo||!derniere&&h+x.h/2>cible)){pages.push([]);h=0}
   // Un filet ou un blanc ne commence pas une carte.
   if(!h&&(x.g==='filet'||x.g==='blanc'))continue;
   pages[pages.length-1].push(x);h+=x.h;if(h>dispo)ok=false
  }
  // Ni filet ni blanc en fin de carte.
  for(const p of pages)while(p.length&&(p[p.length-1].g==='filet'||p[p.length-1].g==='blanc'))p.pop();
  if(ok&&pages.length<=n&&pages.every(p=>p.length))return pages
 }
 return null
}
function composer(source,nomFormat,mesure,choix={}){
 const m=modele(source),F=FORMATS[nomFormat]||FORMATS.statut;
 if(!m)return {e:'vide'};
 const avecFr=!!m.fr&&(choix.fr!==false||!m.ar),large=(F.l-2*MARGE)*SURETE,y0=Math.round(F.h*F.haut),y1=Math.round(F.h*(1-F.bas));
 // L'en-tête et le pied sont fixes ; le corps se centre entre les deux.
 const tete=[];let y=y0;
 if(m.image){y=Math.round(F.h*(nomFormat==='statut'?.400:.360))}
 else{tete.push({g:'embleme',y:y+34,taille:30});y+=86}
 if(m.tete){tete.push({g:'tete',t:m.tete,y:y+18,taille:25});y+=46}
 if(m.teteAr){tete.push({g:'teteAr',t:m.teteAr,y:y+34,taille:46});y+=76}
 const haut=y+18,bas=y1-74;
 const pied=[{g:'signature',y:y1-22,taille:23}];
 const hRef=(m.ref?58:0)+(m.credit&&avecFr?36:0)+(m.ref||m.credit&&avecFr?30:0),dispo=bas-haut-hRef;
 // L'écriture principale : sa plus grande taille, sa plus petite, sa hauteur de ligne, et sa taille de lecture quand le texte passe sur plusieurs cartes.
 // Sous la plus petite, on passe à plusieurs cartes : une carte se lit sur un téléphone.
 const tA={verset:[104,44,1.950,62],vers:[92,40,1.820,52],etape:[60,36,1.800,40]}[m.genre],SEUL=.860;
 // Un texte en lettres latines seul suit la même échelle, un peu plus bas : ses lettres sont plus hautes.
 const mini=m.ar||m.genre==='etape'?tA[1]:38;
 // Un vers écrit sur plusieurs lignes garde ses lignes : on part de la plus grande taille où aucune n'est repliée, tant qu'elle reste lisible.
 // Un passage d'une seule ligne, lui, se replie en lignes égales à la grande taille.
 let depart=tA[0];
 const voulues=(m.ar||m.fr).split('\n');
 if(m.genre==='vers'&&voulues.length>1){
  const g=m.ar?'ar':'fr',w=Math.max(...voulues.map(l=>mesure(g,100,l))),t=Math.floor(100*large/w/(m.ar?1:SEUL)/2)*2;
  if(t<depart&&t>=(m.ar?tA[1]+4:mini))depart=t
 }
 function lignes(ta){
  const recit=m.genre==='etape',tf=m.ar?borne(Math.round(ta*.560),32,46):recit?borne(Math.round(ta*.740),32,46):borne(Math.round(ta*SEUL),32,80),tt=recit?borne(Math.round(ta*1.200),44,76):borne(Math.round(ta*.760),40,64);
  const l=[];
  if(m.titre)for(const t of couper(m.titre,large,x=>mesure('titre',tt,x)))l.push({g:'titre',t,h:Math.round(tt*1.240),taille:tt});
  if(m.date)l.push({g:'date',t:m.date,h:60,taille:30});
  if(m.titre||m.date)l.push({g:'blanc',h:26});
  if(m.ar)for(const t of couper(m.ar,large,x=>mesure('ar',ta,x)))l.push({g:'ar',t,h:Math.round(ta*tA[2]),taille:ta});
  if(m.ar&&avecFr)l.push({g:'filet',h:78});
  if(avecFr)for(const t of couper(m.fr,large,x=>mesure('fr',tf,x)))l.push({g:'fr',t,h:Math.round(tf*1.460),taille:tf});
  const trop=l.some(x=>x.t&&mesure(x.g,x.taille,x.t)>large+1);
  return {l,trop,total:l.reduce((s,x)=>s+x.h,0),tf}
 }
 // 1. Une seule carte : la plus grande taille où tout tient.
 let pose=null;
 for(let ta=depart;ta>=mini;ta-=2){const c=lignes(ta);if(!c.trop&&c.total<=dispo){pose=[c.l];break}}
 // 2. Sinon plusieurs cartes, remplies de façon égale : à la taille de lecture, ou plus petit si le texte demande trop de cartes.
 if(!pose){
  let mot=false;
  for(let ta=Math.min(depart,Math.max(mini,tA[3]));ta>=mini&&!pose;ta-=2){
   const c=lignes(ta);mot=c.trop;
   if(!mot)pose=repartir(c.l,c.total,dispo)
  }
  // Un mot plus large que la carte, même en petit : on ne le coupe pas, la carte n'est pas faite. Un texte trop long pour dix cartes non plus.
  if(!pose)return {e:mot?'mot':'long'}
 }
 const n=pose.length;
 const pages=pose.map((l,i)=>{
  // Sous une illustration, le texte reste près d'elle ; ailleurs il se place au milieu.
  const total=l.reduce((s,x)=>s+x.h,0),traits=[...tete];let yy=Math.round(haut+(dispo-total)*(m.image?.300:.500));
  for(const x of l){if(x.g==='filet')traits.push({g:'filet',y:yy+x.h/2});else if(x.t)traits.push({g:x.g,t:x.t,y:yy+x.h/2,taille:x.taille});yy+=x.h}
  yy+=30;
  if(m.ref){traits.push({g:'ref',t:m.ref+(n>1?`  ·  ${i+1} / ${n}`:''),y:yy+29,taille:27});yy+=58}
  // La mention du traducteur accompagne la traduction, là où elle est.
  if(m.credit&&l.some(x=>x.g==='fr'))traits.push({g:'credit',t:m.credit,y:yy+18,taille:21});
  traits.push(...pied);
  if(n>1&&!m.ref)traits.push({g:'suite',t:`${i+1} / ${n}`,y:y1-64,taille:22});
  const de=g=>l.filter(x=>x.g===g).map(x=>x.t);
  return {traits,ar:de('ar'),fr:de('fr'),titre:de('titre')}
 });
 return {pages,format:nomFormat in FORMATS?nomFormat:'statut',zone:[y0,y1],image:m.image?[Math.round(F.h*(nomFormat==='statut'?.400:.360))]:null,modele:m}
}
/* Ce qu'une carte dit, pour qui ne voit pas l'image : une ligne par partie, le texte mot pour mot. */
const lire=(m,p)=>[m.tete,dit(p.titre),m.date,dit(p.ar),dit(p.fr),m.ref,p.fr.length?m.credit:''].filter(Boolean).join('\n');
return {FORMATS,STYLES,MARGE,PAGES_MAX,borne,chiffres,ARABE,serrer,mots,couper,dit,pareil,modele,legende,composer,lire}
})();
if(typeof module!=='undefined')module.exports=CartesCoeur;
