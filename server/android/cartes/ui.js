/* Cartes à partager : la feuille d'aperçu. On voit la vraie carte, on choisit son format et ses couleurs, puis on l'envoie ou on la garde.
   Rien ne quitte l'appareil avant le choix d'une application dans « Envoyer ». */
const Cartes=(()=>{'use strict';
const C=CartesCoeur,D=CartesDessin,signe=(n,t=20)=>TurathArt.icon(n,t);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CLE='turath-cartes';
function lireChoix(){
 let o={};try{o=JSON.parse(localStorage.getItem(CLE)||'{}')||{}}catch{}
 return {f:C.FORMATS[o.f]?o.f:'statut',s:C.STYLES[o.s]?o.s:'emeraude',fr:o.fr!==false}
}
let choix=null,boite=null,x=null,tour=0,atelier=null,pas=false,adresse='';
const garderChoix=()=>{try{localStorage.setItem(CLE,JSON.stringify(choix))}catch{}};
const $=s=>boite.querySelector(s);
const toile=()=>atelier||(atelier=document.createElement('canvas'));
const dire=m=>{const p=boite&&$('#ca-etat');if(p)p.textContent=m||''};
const MOTS={mot:'Un mot de ce texte est trop large pour une carte. Envoie plutôt le texte.',long:'Ce texte est trop long pour dix cartes. Envoie plutôt le texte.',vide:'Il n’y a rien à mettre sur une carte ici.',
 ecran:'Ouvre la carte depuis l’écran de lecture, puis réessaie.',ancien:'Sur cet appareil, touche « Envoyer », puis choisis ta galerie.',bad:'L’image n’a pas pu être préparée. Réessaie.'};

/* ---- Le pont avec Android : la page lui confie les images, Android ouvre « Envoyer » ou la galerie. ---- */
const pont=()=>window.TurathCartes||null;
let serie=0;const attentes=new Map();
function demander(o,delai=20000){
 const p=pont();
 if(!p.onmessage)p.onmessage=ev=>{let r;try{r=JSON.parse(ev.data)}catch{return}const ok=attentes.get(r.i);if(ok){attentes.delete(r.i);ok(r)}};
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('bad'))},delai);p.postMessage(JSON.stringify({...o,i}))})
}
const base64=b=>new Promise((ok,non)=>{const r=new FileReader;r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>non(Error('bad'));r.readAsDataURL(b)});
async function confier(images){
 for(const [i,b] of images.entries()){const r=await demander({op:'image',n:i+1,b:await base64(b)});if(!r.ok)throw Error(r.e||'bad')}
}

/* ---- La feuille ---- */
function ouvrirBoite(){
 if(!boite){
  boite=document.createElement('dialog');boite.className='ca-feuille';boite.setAttribute('aria-labelledby','ca-titre');
  boite.addEventListener('click',ev=>{
   // Un appui à côté de la feuille la referme.
   const r=boite.getBoundingClientRect();
   if(ev.target===boite&&(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom))return fermer();
   const b=ev.target.closest('[data-ca]');if(b&&!b.disabled)actes[b.dataset.ca]?.()
  });
  boite.addEventListener('change',ev=>{
   const c=ev.target;
   if(c.name==='ca-f')choix.f=c.value;else if(c.name==='ca-s')choix.s=c.value;else if(c.id==='ca-fr')choix.fr=c.checked;else return;
   garderChoix();peindre()
  });
  boite.addEventListener('close',()=>{
   tour++;x=null;boite.replaceChildren();if(atelier){atelier.width=atelier.height=0;atelier=null}
   // Refermée sans passer par le retour arrière (touche Échap, texte seul) : on rend le pas d'historique pris à l'ouverture.
   if(pas){pas=false;if(location.hash===adresse)history.back()}
  });
  // Le retour arrière d'Android referme la feuille et laisse l'écran de lecture en place.
  addEventListener('popstate',()=>{if(boite.open){pas=false;boite.close()}});
  // Un changement d'écran ne laisse pas la feuille ouverte.
  addEventListener('hashchange',()=>{pas=false;if(boite.open)boite.close()});
  document.body.append(boite)
 }
 return boite
}
/* Ouvrir prend un pas d'historique, pour que le retour arrière referme la feuille ; fermer le rend. */
function montrer(){
 if(boite.open)return;
 boite.showModal();
 try{history.pushState({...(history.state||{}),carte:1},'');pas=true;adresse=location.hash}catch{pas=false}
}
function fermer(){
 if(!boite||!boite.open)return;
 // Si la lecture a changé de verset pendant ce temps, on ne revient pas en arrière : la feuille se referme sur place.
 if(pas&&location.hash===adresse)history.back();else{pas=false;boite.close()}
}
const puces=(nom,liste,actuel)=>Object.entries(liste).map(([id,o])=>`<label class="ca-puce"><input type="radio" name="${nom}" value="${id}"${id===actuel?' checked':''}><span>${e(o.nom)}</span></label>`).join('');
// Les couleurs se choisissent sur une pastille : son nom est dit, pas écrit.
const teintes=(liste,actuel)=>Object.entries(liste).map(([id,o])=>`<label class="ca-puce ca-teinte ca-t-${id}"><input type="radio" name="ca-s" value="${id}" aria-label="${e(o.nom)}"${id===actuel?' checked':''}><span></span></label>`).join('');
function habiller(){
 const deux=!!(x.m.ar&&x.m.fr);
 boite.innerHTML=`<button type="button" class="ca-fermer" data-ca="fermer" aria-label="Fermer">${signe('close',20)}</button>
  <h2 id="ca-titre">Partager en image</h2>
  <div class="ca-scene" id="ca-scene" tabindex="0" role="group" aria-label="Aperçu"></div>
  <p class="ca-compte" id="ca-compte" hidden></p>
  <div class="ca-choix" role="radiogroup" aria-label="Format"><b aria-hidden="true">Format</b>${puces('ca-f',C.FORMATS,choix.f)}</div>
  <div class="ca-choix" role="radiogroup" aria-label="Couleurs"><b aria-hidden="true">Couleurs</b>${teintes(C.STYLES,choix.s)}</div>
  ${deux?`<label class="ca-bascule"><input type="checkbox" id="ca-fr"${choix.fr?' checked':''}><span>${x.m.genre==='verset'?'Avec la traduction':'Avec la seconde ligne'}</span></label>`:''}
  <div class="ca-actes"><button type="button" class="primary" data-ca="envoyer">${signe('partager',19)} Envoyer</button><button type="button" data-ca="garder">${signe('garder',19)} Enregistrer</button></div>
  ${x.texte?`<button type="button" class="ca-lien" data-ca="texte">Envoyer le texte seul</button>`:''}
  <p class="ca-etat" id="ca-etat" role="status"></p>`
}
/* Compose puis dessine les cartes. Chaque aperçu est la carte elle-même, en plus petit. */
async function peindre(){
 const moi=++tour;
 await D.preparer();
 if(moi!==tour||!x)return;
 const carte=x.carte=C.composer(x.m,choix.f,D.mesureur(x.m.genre),{fr:choix.fr}),scene=$('#ca-scene'),compte=$('#ca-compte');
 for(const b of boite.querySelectorAll('[data-ca=envoyer],[data-ca=garder]'))b.disabled=!!carte.e;
 if(carte.e){const p=document.createElement('p');p.className='ca-refus';p.textContent=MOTS[carte.e]||MOTS.bad;scene.replaceChildren(p);compte.hidden=true;return}
 dire('');
 const F=C.FORMATS[carte.format],n=carte.pages.length;
 scene.dataset.format=carte.format;
 compte.hidden=n<2;compte.textContent=n<2?'':`${n} cartes · fais glisser pour les voir`;
 for(const [i,p] of carte.pages.entries()){
  D.peindre(toile(),carte,p,choix.s,x.image);
  const v=document.createElement('canvas');v.className='ca-carte';v.width=F.l/2;v.height=F.h/2;
  v.getContext('2d').drawImage(toile(),0,0,v.width,v.height);
  v.setAttribute('role','img');v.setAttribute('aria-label',(n>1?`Carte ${i+1} sur ${n}\n`:'')+C.lire(carte.modele,p));
  if(i)scene.append(v);else{scene.replaceChildren(v);scene.scrollLeft=0}
  if(i<n-1){await new Promise(requestAnimationFrame);if(moi!==tour||!x)return}
 }
 scene.dataset.pret=carte.format+'/'+choix.s+'/'+n
}
/* Les images en vraie grandeur, une par carte. */
async function images(){
 const l=[];
 for(const p of x.carte.pages){D.peindre(toile(),x.carte,p,choix.s,x.image);l.push(await D.versBlob(toile()))}
 return l
}
const nomFichier=(i,n)=>`turath-carte${n>1?'-'+(i+1):''}.jpg`;
function telecharger(l){
 l.forEach((b,i)=>{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=nomFichier(i,l.length);a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)})
}
async function agir(travail){
 if(!x?.carte||x.carte.e||x.occupe)return;
 const moi=x;moi.occupe=true;boite.classList.add('ca-occupe');dire('Préparation de l’image…');
 try{const mot=await travail(await images(),moi);if(moi===x)dire(mot||'')}
 catch(err){if(moi===x&&err?.name!=='AbortError')dire(MOTS[err?.message]||MOTS.bad)}
 finally{moi.occupe=false;boite.classList.remove('ca-occupe')}
}
const actes={
 fermer,
 envoyer:()=>agir(async(l,moi)=>{
  const legende=C.legende(moi.carte.modele);
  if(pont()){await confier(l);const r=await demander({op:'envoyer',nombre:l.length,texte:legende});if(!r.ok)throw Error(r.e||'bad');return ''}
  const f=l.map((b,i)=>new File([b],nomFichier(i,l.length),{type:'image/jpeg'}));
  if(navigator.canShare?.({files:f})){await navigator.share({files:f,title:moi.titre,text:legende});return ''}
  telecharger(l);return l.length>1?'Les cartes sont dans tes téléchargements.':'La carte est dans tes téléchargements.'
 }),
 garder:()=>agir(async l=>{
  if(pont()){await confier(l);const r=await demander({op:'garder',nombre:l.length});if(!r.ok)throw Error(r.e||'bad');return l.length>1?'Cartes enregistrées dans ta galerie, dossier TURATH.':'Carte enregistrée dans ta galerie, dossier TURATH.'}
  telecharger(l);return l.length>1?'Les cartes sont dans tes téléchargements.':'La carte est dans tes téléchargements.'
 }),
 texte(){const {texte,titre}=x;boite.close();partager(texte,titre)}
};
const charger=adresse=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=adresse});
/* Ouvre la feuille pour un modèle de carte (voir CartesCoeur.modele). suite : {texte, titre} pour proposer aussi l'envoi du texte seul. */
async function ouvrir(source,suite={}){
 const m=C.modele(source);
 if(!m)return false;
 choix=lireChoix();ouvrirBoite();
 const moi=x={m,texte:suite.texte||'',titre:suite.titre||'TURÂTH',carte:null,image:null,occupe:false};
 habiller();montrer();
 if(m.image){const i=await charger(m.image);if(moi!==x)return true;x.image=i;if(!i)m.image=''}
 await peindre();
 return true
}
/* ---- Les modèles, d'après ce que chaque écran sait de son texte ---- */
/* Un verset : le texte tel qu'il est, son numéro dans le signe de fin de verset, la sourate, et la traduction du sens avec son auteur. */
const verset=(v,s)=>({genre:'verset',ar:v.ar+'\u00a0\u06dd'+C.chiffres(v.a),fr:v.fr||'',tete:'Le Coran',teteAr:'سورة '+s.ar,ref:`${s.name} · ${v.s}:${v.a}`,credit:v.fr?'Traduction du sens : Muhammad Hamidullah':''});
/* Un passage d'un livre de la personne : [texte, phonétique, traduction]. */
function passage(p,f){
 const ar=C.ARABE.test(p[0]);
 return {genre:'vers',ar:ar?p[0]:'',fr:ar?p[2]||p[1]||'':p[0],ref:f.titre,tete:f.auteur||''}
}
/* Un vers d'une œuvre : [premier hémistiche, second, phonétique, traduction, autre traduction]. */
function vers(v,f,auteur){
 const haut=[v[0],v[1]].filter(Boolean).join('\n'),ar=C.ARABE.test(haut);
 return {genre:'vers',ar:ar?haut:'',fr:ar?v[3]||v[4]||v[2]||'':haut,ref:f.titre,tete:auteur||''}
}
/* Une étape de vie du Patrimoine : notre propre texte, avec l'illustration du lieu. Jamais de portrait. */
const etape=(m,x,image)=>({genre:'etape',tete:m.nom,titre:x.titre,date:x.an,fr:x.sous,ref:'Patrimoine Soufi',image});
return {ouvrir,verset,passage,vers,etape}
})();
