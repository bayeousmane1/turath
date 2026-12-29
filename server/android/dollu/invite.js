/* Dollu : une salle vue par un appareil. Un Dollu partagé s'ouvre sur son lecteur et suit la page du guide ;
   une répartition montre ses qaṣâ'id, ce qui est libre, et laisse prendre, avancer ou rendre une part.
   La même vue sert aux invités (page web ou application) et à l'organisateur, qui reçoit en plus les noms et les réglages.
   o : code, dev, admin, local, appel(action, données), nom(), poserNom(n), avis(message), quitter(), actions(E) → HTML, sous, surEtat(E) */
const DolluInvite=((D,V)=>{'use strict';
const MOTS={gone:'Ce partage est terminé, ou le code est faux.',reseau:'Pas de connexion. Vérifie Internet, puis réessaie.',busy:'Le partage est très demandé en ce moment. Réessaie plus tard.',
 bad:'Cette demande n’a pas été acceptée.',fini:'Cette part est déjà terminée.',borne:'Rien à corriger ici.'};
function image(b){const s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:a[0]===0xff?'image/jpeg':'image/webp'})}
function ouvrir(racine,o){
 let E=null,vivant=true,minuteur=0,L=null,s=D.suivi.creer(1),ouvert='',libres=false,lu=null,occupe=false,rate=0;
 const compte={},pages=new Map();
 const dire=m=>o.avis(m),mot=e=>MOTS[e]||MOTS.bad;
 const corps=d=>{const x={c:o.code,...d};if(o.dev)x.dev=o.dev;if(o.admin)x.admin=o.admin;return x};
 async function appel(action,d){try{return await o.appel(action,corps(d))}catch(err){return{e:'reseau',m:err&&err.message}}}
 /* Une page, gardée en mémoire le temps de la lecture. */
 async function page(i,n){
  const cle=i+':'+n;if(pages.has(cle))return pages.get(cle);
  const r=await appel('page',{i,n});
  if(r.e)throw Error(r.e==='attente'?'Cette page n’est pas encore arrivée. Elle s’affichera dès que le guide l’aura envoyée.':mot(r.e));
  const v=r.k==='i'?{k:'i',url:URL.createObjectURL(r.blob||image(r.b))}:{k:'x',lignes:r.lignes||JSON.parse(r.b)};
  pages.set(cle,v);
  if(pages.size>48){const [k,x]=pages.entries().next().value;if(x.url)URL.revokeObjectURL(x.url);pages.delete(k)}
  return v;
 }
 const livre=()=>({textes:lu?[{id:lu.id,titre:lu.t,pages:lu.n}]:E.textes.filter(t=>t.n>0).map(t=>({id:t.id,titre:t.t,pages:t.n}))});
 function lire(T){
  lu=T||null;const B=livre(),total=D.total(B);
  if(!total){dire('Ce partage ne contient pas encore de pages.');lu=null;return}
  clearTimeout(minuteur);
  L=V.lecteur(racine,{total,page:E.k==='d'?s.page:1,nuit:o.nuit&&o.nuit(),
   ou:g=>{const r=D.resoudre(B,g);return{titre:r.texte.titre,locale:r.locale,sur:r.texte.pages}},
   donner:g=>{const r=D.resoudre(B,g);return page(r.texte.id,r.locale)},
   surPage:g=>{if(E.k==='d'){s=D.suivi.tourner(s,g,total);L.suivre(s,rate>1)}if(o.surPage)o.surPage(g)},
   revenir:()=>{s=D.suivi.revenir(s);L.aller(s.page);L.suivre(s,rate>1)},
   surNuit:n=>{if(o.surNuit)o.surNuit(n)},
   quitter:()=>{if(E.k==='q'){L.fermer();L=null;lu=null;dessiner();releve()}else o.quitter()}});
  if(E.k==='d')L.suivre(s);
  releve();
 }
 function dessiner(){
  if(!vivant||!E||L)return;
  if(E.k==='d'){lire();return}
  // Pendant qu'un nom s'écrit, la liste ne bouge pas sous les doigts.
  const champ=document.activeElement;if(champ&&champ.matches&&champ.matches('[data-nom]')&&racine.contains(champ))return;
  const b=D.bilan(E),z=o.local?null:racine.querySelector('.dl-ouvert [data-nom]'),ecrit=z?z.value:null;
  racine.innerHTML=`<div class="dl-salle">${rate>1?'<p class="dl-note" role="status">Réseau coupé · ces chiffres se remettront à jour tout seuls.</p>':''}${V.heros(E,{local:o.local,coupe:rate>1,sous:o.sous,actions:o.actions?o.actions(E):''})}
   <div class="dl-rubrique"><h3>Qaṣâ’id à répartir</h3><button class="dl-filtre" data-dl="libres" aria-pressed="${libres}">${V.ic('coche',15)} Libres uniquement</button></div>
   <div class="dl-liste">${V.repartition(E,{ouvert,compte,libres,nom:o.nom?o.nom():'',local:o.local})}</div>
   ${b.complet?`<p class="dl-accompli">${V.ic('coche',18)} Toutes les récitations sont terminées.</p>`:''}</div>`;
  const y=racine.querySelector('.dl-ouvert [data-nom]');if(y&&ecrit!==null)y.value=ecrit;
  V.mesurer(racine);
 }
 function recu(r){
  rate=0;
  if(r.textes)E=r;else if(E&&r.la!==undefined)E.la=r.la;
  if(!E)return;
  if(o.surEtat)o.surEtat(E);
  if(E.k==='d'){
   const total=E.textes.reduce((n,t)=>n+t.n,0),avant=s;
   s=D.suivi.recu(s,E.page,E.suivre,total);
   if(L){if(s.etat==='suit'&&L.page()!==s.page)L.aller(s.page);if(s.etat!==avant.etat||s.guide!==avant.guide)L.suivre(s)}
   else if(s.etat==='seul'&&avant.page===1&&E.page>1)s={...s,page:E.page}; // à l'arrivée, on ouvre où en est le guide
  }
  if(r.textes)dessiner();
 }
 // Réseau coupé, ou revenu : l'écran le dit.
 const coupure=()=>{if(L)L.suivre(s,rate>1);else if(E.k==='q')dessiner()};
 async function releve(){
  clearTimeout(minuteur);if(!vivant)return;
  if(!document.hidden){
   const r=await appel('get',E?{v:E.v}:{});if(!vivant)return;
   if(r.e==='gone'||r.e==='bad'){fin(mot(r.e));return}
   if(r.e){if(++rate>1&&!E){fin(r.m||mot(r.e),true);return}if(rate===2)coupure()}else{const c=rate>1;recu(r);if(c)coupure()}
  }
  // Plus la salle est pleine, plus les appareils espacent leurs demandes.
  const la=E&&E.la||0;
  minuteur=setTimeout(releve,o.local?60000:(E&&E.k==='d'?2200:4000)+(la>150?5000:la>60?2500:0));
 }
 function fin(message,encore){
  clearTimeout(minuteur);if(L){L.fermer();L=null}
  racine.innerHTML=`<div class="dl-fin-salle"><p>${V.esc(message)}</p>${encore?`<button class="dl-or" data-dl="encore">Réessayer</button>`:''}<button class="dl-fin" data-dl="sortir">Retour</button></div>`;
 }
 async function agir(action,d,bien){
  if(occupe)return;occupe=true;
  const r=await appel(action,d);occupe=false;if(!vivant)return;
  if(r.e==='reste'){dire(action==='take'?(r.r>0?`Il n’en reste que ${r.r}. Choisis-en ${r.r>1?r.r+' ou moins':'une'}.`:'Quelqu’un vient de prendre les dernières.'):`Déjà ${r.r} ${r.r>1?'prises':'prise'} : l’objectif ne peut pas descendre plus bas.`)}
  else if(r.e)dire(r.m||mot(r.e));else if(bien)dire(bien);
  const f=await appel('get',{});if(!vivant)return;
  if(!f.e)recu(f);
 }
 racine.addEventListener('click',e=>{
  const b=e.target.closest('[data-dl]');if(!b||!vivant)return;
  const a=b.dataset.dl,q=b.closest('[data-q]'),id=q&&q.dataset.q,T=E&&id&&E.textes.find(t=>t.id===id),cl=+((b.closest('[data-cl]')||{dataset:{}}).dataset.cl||0);
  if(a==='sortir'){o.quitter();return}
  if(a==='encore'){racine.innerHTML='<p class="dl-attente">Connexion…</p>';rate=0;releve();return}
  if(a==='libres'){libres=!libres;dessiner();return}
  if(!T)return;
  const reste=T.g-T.pris,n=Math.max(1,Math.min(reste,compte[id]||1));
  if(a==='ouvrir'){ouvert=ouvert===id?'':id;dessiner();if(ouvert){const c=racine.querySelector('.dl-ouvert');if(c&&c.scrollIntoView)c.scrollIntoView({block:'nearest'})}}
  else if(a==='moins'||a==='plus'){compte[id]=Math.max(1,Math.min(reste,n+(a==='plus'?1:-1)));const champ=q.querySelector('[data-nom]'),v=champ&&champ.value;dessiner();const c=racine.querySelector('.dl-ouvert [data-nom]');if(c&&v&&o.local)c.value=v}
  else if(a==='prendre'){
   const champ=q.querySelector('[data-nom]'),nom=D.texte(champ?champ.value:'',32);
   if(o.local&&nom.length<2){dire('Écris le nom de la personne.');if(champ)champ.focus();return}
   if(!o.local&&o.poserNom)o.poserNom(nom);
   if(champ)champ.blur();
   compte[id]=1;agir('take',{i:id,x:n,nom},o.local?`${n} ${n>1?'récitations notées':'récitation notée'} pour ${nom}.`:`C’est noté : ${n} ${n>1?'récitations':'récitation'} pour toi.`);
  }
  else if(a==='fait')agir('step',{cl,d:1});
  else if(a==='defaire')agir('step',{cl,d:-1});
  else if(a==='rendre')agir('drop',{cl},'C’est rendu : d’autres peuvent la prendre.');
  else if(a==='objectif')agir('rule',{op:'objectif',i:id,g:T.g+(+b.dataset.d)});
  else if(a==='retirer')agir('rule',{op:'retrait',i:id},'Qaṣîda retirée.');
  else if(a==='lire')lire(T);
 });
 const visible=()=>{if(!document.hidden&&vivant)releve()};
 document.addEventListener('visibilitychange',visible);
 racine.innerHTML='<p class="dl-attente">Ouverture du partage…</p>';
 releve();
 return{
  fermer(){vivant=false;clearTimeout(minuteur);document.removeEventListener('visibilitychange',visible);if(L)L.fermer();for(const v of pages.values())if(v.url)URL.revokeObjectURL(v.url);pages.clear()},
  rafraichir:()=>agir('get',{}),etat:()=>E,enLecture:()=>!!L
 };
}
return{ouvrir};
})(DolluCoeur,DolluVues);
