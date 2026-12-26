/* Cartes à partager : le dessin. Tout est tracé sur l'appareil : ni image venue d'ailleurs, ni service en ligne.
   Le texte est écrit par le navigateur, signe pour signe, avec les polices de l'application. */
const CartesDessin=(()=>{'use strict';
const C=CartesCoeur;
const FAMILLES={
 coran:"TC,'Noto Naskh Arabic','Amiri',serif",
 arabe:"'Noto Naskh Arabic','Amiri','Scheherazade New',serif",
 texte:"Georgia,'Noto Serif','Times New Roman',serif",
 trait:"system-ui,'Segoe UI',Roboto,sans-serif"
};
/* La police d'un trait : le Coran garde la sienne ; un livre de la personne prend l'écriture arabe de l'appareil. */
function police(genre,g,taille){
 const ar=genre==='verset'?FAMILLES.coran:FAMILLES.arabe;
 switch(g){
  case 'ligneAr':return `${Math.round(taille*1.250)}px ${FAMILLES.arabe}`;
  case 'ar':return `${taille}px ${ar}`;
  case 'teteAr':case 'griffe':return `${taille}px ${FAMILLES.coran}`;
  case 'titre':return `600 ${taille}px ${FAMILLES.texte}`;
  case 'fr':return `${taille}px ${FAMILLES.texte}`;
  case 'credit':return `italic ${taille}px ${FAMILLES.texte}`;
  case 'date':return `500 ${taille}px ${FAMILLES.trait}`;
  default:return `600 ${taille}px ${FAMILLES.trait}`
 }
}
const ESPACES={tete:5,ref:3,signature:5,suite:2};
/* Les largeurs sont mesurées une fois par mot, à grande taille, puis mises à l'échelle : composer une longue carte reste instantané. */
const regle=document.createElement('canvas').getContext('2d'),largeurs=new Map();
function largeurMot(p,mot){
 const k=p+'\n'+mot;let w=largeurs.get(k);
 if(w==null){regle.font=p;w=regle.measureText(mot).width;if(largeurs.size>6000)largeurs.clear();largeurs.set(k,w)}
 return w
}
const mesureur=genre=>(g,taille,t)=>{
 const p=police(genre,g,100);let w=0,n=0;
 for(const mot of t.split(' ')){if(!mot)continue;w+=largeurMot(p,mot);n++}
 return (w+Math.max(0,n-1)*largeurMot(p,' '))*taille/100
};
/* La police du Coran doit être là avant toute mesure : sinon les lignes seraient calculées avec une autre écriture. */
let pret=null;
function preparer(){
 if(!pret){
  pret=Promise.race([Promise.all([document.fonts.load('100px TC','بسم ٱللَّه ۝١٢'),document.fonts.ready]),new Promise(ok=>setTimeout(ok,4000))]).catch(()=>{}).then(()=>{largeurs.clear()});
  // Une police arrivée plus tard change les largeurs : les mesures gardées ne valent plus.
  try{document.fonts.addEventListener('loadingdone',()=>largeurs.clear())}catch{}
 }
 return pret
}
/* Une étoile à huit branches : deux carrés croisés. */
function etoile(g,x,y,r,tour=0){
 g.beginPath();
 for(let k=0;k<2;k++){for(let i=0;i<4;i++){const a=tour+k*Math.PI/4+i*Math.PI/2,px=x+r*Math.cos(a),py=y+r*Math.sin(a);if(i)g.lineTo(px,py);else g.moveTo(px,py)}g.closePath()}
}
function arrondi(g,x,y,l,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+l,y,x+l,y+h,r);g.arcTo(x+l,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+l,y,r);g.closePath()}
/* Le fond : un dégradé, une lueur, et une trame d'étoiles qui s'efface au centre pour laisser le texte au calme. */
const trames=new Map();
function trame(l,h,couleur){
 const k=l+'x'+h+couleur;let t=trames.get(k);if(t)return t;
 t=document.createElement('canvas');t.width=l;t.height=h;
 const g=t.getContext('2d'),pas=l/8;
 g.strokeStyle=couleur;g.lineWidth=1.600;
 for(let y=pas/2;y<h+pas;y+=pas)for(let x=pas/2;x<l+pas;x+=pas){etoile(g,x,y,pas*.500);g.stroke()}
 g.globalCompositeOperation='destination-in';
 const v=g.createRadialGradient(l/2,h/2,l*.200,l/2,h/2,Math.hypot(l,h)*.570);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(.550,'rgba(0,0,0,.45)');v.addColorStop(1,'rgba(0,0,0,1)');
 g.fillStyle=v;g.fillRect(0,0,l,h);
 if(trames.size>5)trames.clear();trames.set(k,t);return t
}
function fond(g,l,h,S,ivoire){
 const d=g.createLinearGradient(0,0,0,h);d.addColorStop(0,S.fond[0]);d.addColorStop(1,S.fond[1]);g.fillStyle=d;g.fillRect(0,0,l,h);
 const r=g.createRadialGradient(l/2,h*.300,0,l/2,h*.300,l*.900);r.addColorStop(0,S.lueur);r.addColorStop(1,S.lueur+'00');
 g.globalAlpha=ivoire?.700:.550;g.fillStyle=r;g.fillRect(0,0,l,h);
 g.globalAlpha=ivoire?.170:.130;g.drawImage(trame(l,h,S.or),0,0);g.globalAlpha=1
}
function cadre(g,l,h,S){
 g.strokeStyle=S.or;
 g.globalAlpha=.900;g.lineWidth=2.500;arrondi(g,30,30,l-60,h-60,34);g.stroke();
 g.globalAlpha=.450;g.lineWidth=1.200;arrondi(g,44,44,l-88,h-88,24);g.stroke();
 // Quatre petites étoiles posées sur le filet, au milieu de chaque côté.
 g.globalAlpha=1;g.lineWidth=1.800;
 for(const [x,y] of [[l/2,30],[l/2,h-30],[30,h/2],[l-30,h/2]]){etoile(g,x,y,13);g.fillStyle=y<h/2?S.fond[0]:S.fond[1];g.fill();g.stroke()}
}
function embleme(g,x,y,r,S){
 g.strokeStyle=S.or;g.lineWidth=Math.max(1.400,r/13);g.globalAlpha=1;etoile(g,x,y,r);g.stroke();
 g.globalAlpha=.450;g.beginPath();g.arc(x,y,r*1.340,0,Math.PI*2);g.stroke();
 g.globalAlpha=1;g.fillStyle=S.vif;g.beginPath();g.arc(x,y,r*.240,0,Math.PI*2);g.fill()
}
/* Une ligne seule (titre courant, référence, mention) : elle rétrécit pour tenir ; en dernier recours seulement, elle s'abrège. */
function tenir(g,genre,trait,large){
 // Une ligne en écriture arabe (le titre d'un livre, par exemple) : ni capitales ni lettres espacées, qui détacheraient les lettres.
 const arabe=trait.g!=='teteAr'&&C.ARABE.test(trait.t),sorte=arabe?'ligneAr':trait.g,espace=arabe?0:ESPACES[trait.g]||0;
 let taille=trait.taille,t=!arabe&&(trait.g==='tete'||trait.g==='ref')?trait.t.toLocaleUpperCase('fr'):trait.t;
 g.direction=arabe||trait.g==='teteAr'?'rtl':'ltr';
 const pose=()=>{g.font=police(genre,sorte,taille);if('letterSpacing' in g)g.letterSpacing=espace+'px';return g.measureText(t).width};
 while(pose()>large&&taille>trait.taille*.620)taille-=1;
 while(pose()>large&&t.length>8)t=t.slice(0,-2).trimEnd()+'…';
 return t
}
/* La signature : l'étoile, le nom en lettres latines, puis le nom en arabe, posés côte à côte autour de « milieu ». */
function signer(g,milieu,y,taille,or){
 const a='TURÂTH',b='تراث',espace=v=>{if('letterSpacing' in g)g.letterSpacing=v+'px'};
 g.textBaseline='middle';g.direction='ltr';
 g.font=police('','signature',taille);espace(ESPACES.signature);const la=g.measureText(a).width;
 espace(0);g.font=police('','griffe',taille*1.300);const lb=g.measureText(b).width;
 const r=taille*.460,total=r*2+14+la+16+lb;let px=milieu-total/2;
 g.globalAlpha=.920;g.strokeStyle=or;g.lineWidth=1.400;etoile(g,px+r,y,r);g.stroke();px+=r*2+14;
 g.fillStyle=or;g.textAlign='left';
 g.font=police('','signature',taille);espace(ESPACES.signature);g.fillText(a,px,y+1);px+=la+16;
 espace(0);g.direction='rtl';g.font=police('','griffe',taille*1.300);g.fillText(b,px,y-2);
 g.globalAlpha=1;g.direction='ltr'
}
function ecrire(g,l,S,genre,x){
 const large=l-2*C.MARGE,milieu=l/2;
 g.textAlign='center';g.textBaseline='middle';g.globalAlpha=1;g.direction='ltr';if('letterSpacing' in g)g.letterSpacing='0px';
 switch(x.g){
  case 'embleme':embleme(g,milieu,x.y,x.taille,S);break;
  case 'ar':g.direction='rtl';g.font=police(genre,'ar',x.taille);g.fillStyle=S.encre;g.fillText(x.t,milieu,x.y);break;
  case 'teteAr':{const t=tenir(g,genre,x,large);g.fillStyle=S.vif;g.fillText(t,milieu,x.y);break}
  case 'titre':g.font=police(genre,'titre',x.taille);g.fillStyle=S.encre;g.fillText(x.t,milieu,x.y);break;
  case 'fr':g.font=police(genre,'fr',x.taille);g.fillStyle=S.encre;g.globalAlpha=.940;g.fillText(x.t,milieu,x.y);break;
  case 'filet':{
   g.strokeStyle=S.or;g.fillStyle=S.or;g.globalAlpha=.800;g.lineWidth=1.500;
   g.beginPath();g.moveTo(milieu-170,x.y);g.lineTo(milieu-20,x.y);g.moveTo(milieu+20,x.y);g.lineTo(milieu+170,x.y);g.stroke();
   g.globalAlpha=1;etoile(g,milieu,x.y,9);g.fill();break
  }
  case 'signature':signer(g,milieu,x.y,x.taille,S.or);break;
  default:{
   // tete, date, ref, credit, suite : une ligne, dans la couleur de l'or ou de l'encre douce.
   const t=tenir(g,genre,x,large);
   g.fillStyle=x.g==='credit'||x.g==='suite'?S.doux:S.or;g.globalAlpha=x.g==='credit'?.900:1;g.fillText(t,milieu,x.y)
  }
 }
 g.globalAlpha=1
}
/* Peint une carte sur une toile. image : l'illustration d'une étape, déjà chargée (facultative). */
function peindre(toile,carte,page,nomStyle,image){
 const F=C.FORMATS[carte.format],S=C.STYLES[nomStyle]||C.STYLES.emeraude,l=F.l,h=F.h,genre=carte.modele.genre;
 toile.width=l;toile.height=h;
 const g=toile.getContext('2d');
 fond(g,l,h,S,nomStyle==='ivoire');
 if(carte.image&&image){
  // L'illustration occupe le haut ; elle se fond dans la carte par le bas.
  const hi=carte.image[0],k=Math.max(l/image.width,hi/image.height),li=image.width*k,hh=image.height*k;
  g.save();arrondi(g,30,30,l-60,hi,34);g.clip();g.drawImage(image,(l-li)/2,30+(hi-hh)/2,li,hh);
  const d=g.createLinearGradient(0,30+hi*.450,0,30+hi);d.addColorStop(0,S.fond[0]+'00');d.addColorStop(.880,S.fond[0]+'f2');d.addColorStop(1,S.fond[0]);
  g.fillStyle=d;g.fillRect(30,30,l-60,hi+2);g.restore()
 }
 cadre(g,l,h,S);
 for(const x of page.traits)ecrire(g,l,S,genre,x);
 return toile
}
const versBlob=(toile,qualite=.920)=>new Promise((ok,non)=>{try{toile.toBlob(b=>b?ok(b):non(Error('image')),'image/jpeg',qualite)}catch(err){non(err)}});
return {preparer,mesureur,peindre,versBlob,police,signer,arrondi}
})();
