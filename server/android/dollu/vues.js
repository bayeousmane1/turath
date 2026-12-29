/* Dollu : ce que l'application et la page des invités dessinent de la même façon (icônes, lecteur de pages, cartes de la répartition).
   Tout texte venu d'un fichier, d'un titre ou d'un nom passe par esc(). */
const DolluVues=(D=>{'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TRAITS={retour:'<path d="M15 5l-7 7 7 7"/>',plus:'<path d="M12 5v14M5 12h14"/>',moins:'<path d="M5 12h14"/>',fleche:'<path d="M5 12h14M13 6l6 6-6 6"/>',coche:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 croix:'<path d="M6 6l12 12M18 6L6 18"/>',gauche:'<path d="M14 6l-6 6 6 6"/>',droite:'<path d="M10 6l6 6-6 6"/>',haut:'<path d="M6 14l6-6 6 6"/>',bas:'<path d="M6 10l6 6 6-6"/>',
 livres:'<path d="M5 4v16M9 4v16M5 4h4M5 20h4M13 4.5l5.5 15M13 4.5l3-1 5.5 15-3 1"/>',livre:'<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V19.500"/>',
 partage:'<circle cx="6" cy="12" r="2.500"/><circle cx="17.5" cy="6" r="2.500"/><circle cx="17.5" cy="18" r="2.500"/><path d="M8.2 10.900l7-3.700M8.2 13.100l7 3.700"/>',
 lien:'<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1"/>',
 cloche:'<path d="M6 16.500V11a6 6 0 0112 0v5.500l1.500 2h-15zM10 20.500a2 2 0 004 0"/>',lune:'<path d="M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z"/>',
 qr:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500H14zM17.500 17.500H20V20h-2.500zM14 19h1.500M19 14h1"/>',
 gens:'<circle cx="9" cy="8.500" r="3"/><path d="M3.500 19c.5-3.500 2.700-5 5.500-5s5 1.500 5.500 5M16 5.800a3 3 0 010 5.400M17.500 14.300c1.800.6 2.800 2.200 3 4.700"/>',
 corbeille:'<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',rang:'<path d="M5 8h14M5 12h14M5 16h14"/>',loupe:'<circle cx="11" cy="11" r="5.500"/><path d="M15.500 15.500L20 20"/>',
 suivre:'<path d="M4 6.500c2.500-.5 4.500 0 6 1v10c-1.500-1-3.500-1.500-6-1zM20 12V6.500c-2.500-.5-4.500 0-6 1M14.500 17.500h6M18 15l2.500 2.500L18 20"/>'};
const ic=(n,t=20)=>`<svg class="dl-ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAITS[n]||''}</svg>`;
/* La rosette à huit pointes qui porte le rang d'un texte ; pleine et cochée quand tout est récité. */
const rosette=(n,fini)=>`<svg class="dl-rosette${fini?' dl-pleine':''}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><rect x="9" y="9" width="30" height="30" rx="2.500"/><rect x="9" y="9" width="30" height="30" rx="2.500" transform="rotate(45 24 24)"/><circle cx="24" cy="24" r="10.500"/>${fini?'<path d="M18.500 24.500l4 4 7.500-8.500"/>':`<text x="24" y="29.500" text-anchor="middle">${n}</text>`}</svg>`;
const coins=()=>['hg','hd','bg','bd'].map(c=>`<svg class="dl-coin dl-${c}" viewBox="0 0 60 60" width="60" height="60" aria-hidden="true"><path d="M4 56V18C4 10 10 4 18 4h38M4 30c8 0 12-4 12-12M16 18c0-7 5-10 10-8s4 9-1 9-5-6 0-6M30 4c0 8-4 12-12 12"/></svg>`).join('');
const pluriel=(n,un,des)=>n+' '+(n>1?des:un);
/* Les largeurs se posent par le style de l'élément : la page n'accepte aucun style écrit dans le HTML. */
const mesurer=racine=>{for(const x of racine.querySelectorAll('[data-large]'))x.style.width=Math.max(0,Math.min(100,+x.dataset.large))+'%'};

/* ── Les cartes d'une répartition. o : ouvert (carte dépliée), compte {id:n}, libres (filtre), nom, local, lecture ── */
function part(T,p,o){
 const points=Array.from({length:Math.min(p.x,24)},(_,i)=>`<i class="${i<p.d?'dl-dit':''}"></i>`).join('');
 return`<div class="dl-mien" data-cl="${p.cl}"><p><strong>Ta part : ${p.d} / ${p.x} ${p.x>1?'récitées':'récitée'}</strong><span class="dl-points" aria-hidden="true">${points}</span></p>
 <div class="dl-gestes">${p.d<p.x?`<button class="dl-or" data-dl="fait">${ic('coche',18)} J’ai terminé une récitation</button>`:`<span class="dl-merci">${ic('coche',18)} Ta part est terminée</span>`}
 ${p.d>0?`<button class="dl-fin" data-dl="defaire">Corriger (−1)</button>`:''}${p.d<p.x?`<button class="dl-fin" data-dl="rendre">${p.d?'Rendre le reste':'Rendre ma part'}</button>`:''}</div></div>`;
}
function carte(T,k,o){
 const etat=D.statut(T),libres=T.g-T.pris,ouvert=o.ouvert===T.id,n=Math.max(1,Math.min(libres,o.compte[T.id]||1));
 const pastille=etat==='complet'?`<b class="dl-pastille dl-vert">Complet ${ic('coche',15)}</b>`:etat==='pris'?`<b class="dl-pastille dl-sable">Tout est pris</b>`:`<b class="dl-pastille dl-vert">${libres} / ${T.g} ${libres>1?'libres':'libre'}</b>`;
 const sous=etat==='complet'?`${T.fait} / ${T.g} terminées`:`Objectif : ${T.g} fois`+(T.fait?` · ${T.fait} ${T.fait>1?'récitées':'récitée'}`:'');
 let corps='';
 if(ouvert){
  corps+=T.miens.map(p=>part(T,p,o)).join('');
  if(libres>0)corps+=`<div class="dl-prise"><p>${o.local?'Combien de fois pour cette personne ?':T.miens.length?'En prendre d’autres ?':'Combien de fois prends-tu ?'}</p>
   <div class="dl-ligne"><div class="dl-pas"><button data-dl="moins" aria-label="Une de moins"${n<=1?' disabled':''}>${ic('moins',18)}</button><output aria-live="polite">${n}</output><button data-dl="plus" aria-label="Une de plus"${n>=libres?' disabled':''}>${ic('plus',18)}</button></div>
   <button class="dl-or" data-dl="prendre">Prendre ${n}× ${ic('fleche',17)}</button></div>
   <label class="dl-nom"><span>${o.local?'Pour qui ?':'Ton nom (facultatif, vu de l’organisateur seulement)'}</span><input type="text" maxlength="32" autocomplete="${o.local?'off':'name'}" value="${o.local?'':esc(o.nom||'')}" data-nom></label>
   <small>${libres-n>0?`${pluriel(libres-n,'fois restera libre','fois resteront libres')} pour les autres`:'Tu prends tout ce qui reste.'}</small></div>`;
  if(T.tous)corps+=`<div class="dl-tous"><h4>${T.tous.length?'Qui a pris quoi':'Personne n’a encore pris cette qaṣîda'}</h4>${T.tous.map(p=>`<div class="dl-qui" data-cl="${p.cl}"><span><strong>${esc(p.nom)||'Sans nom'}</strong><small>${p.d} / ${p.x} ${p.x>1?'récitées':'récitée'}</small></span>
    ${p.d<p.x?`<button class="dl-fin" data-dl="fait" aria-label="Une récitation terminée pour ${esc(p.nom)||'ce lecteur'}">+1</button><button class="dl-fin" data-dl="rendre">Libérer</button>`:`<b class="dl-pastille dl-vert">${ic('coche',14)}</b>`}</div>`).join('')}
   <div class="dl-reglage"><span>Objectif</span><div class="dl-pas dl-petit"><button data-dl="objectif" data-d="-1" aria-label="Objectif : une fois de moins"${T.g<=Math.max(1,T.pris)?' disabled':''}>${ic('moins',16)}</button><output>${T.g}</output><button data-dl="objectif" data-d="1" aria-label="Objectif : une fois de plus"${T.g>=99?' disabled':''}>${ic('plus',16)}</button></div>
   ${!T.pris&&o.plusieurs?`<button class="dl-fin dl-rouge" data-dl="retirer">${ic('corbeille',16)} Retirer</button>`:''}</div></div>`;
  if(T.n>0)corps+=`<button class="dl-lire" data-dl="lire">${ic('livre',18)} Lire le texte <small>${pluriel(T.n,'page','pages')}</small></button>`;
 }
 return`<article class="dl-q dl-${etat}${ouvert?' dl-ouvert':''}" data-q="${esc(T.id)}"><button class="dl-q-tete" data-dl="ouvrir" aria-expanded="${ouvert}">${rosette(k+1,etat==='complet')}
  <span class="dl-q-nom"><strong>${esc(T.t)}</strong><small>${sous}</small></span>${pastille}</button>${corps?`<div class="dl-q-corps">${corps}</div>`:''}</article>`;
}
function repartition(E,o){
 const l=E.textes.map((T,k)=>[T,k]).filter(([T])=>!o.libres||T.pris<T.g);
 return l.length?l.map(([T,k])=>carte(T,k,{...o,plusieurs:E.textes.length>1})).join(''):`<p class="dl-vide">Tout est pris. Merci à chacun.</p>`;
}
/* L'en-tête d'une répartition : le titre, ce qui est récité, pris et libre. */
function heros(E,o){
 const b=D.bilan(E);
 return`<section class="dl-heros">${coins()}<div class="dl-h-haut"><span class="dl-badge">${o.local?'Sur cet appareil':o.coupe?'Réseau coupé':'Distribution en direct'}</span><span class="dl-badge dl-clair">${b.fait} / ${b.objectif} ${b.objectif>1?'récitations':'récitation'}</span></div>
 <h2>${esc(E.t)}</h2><p>${o.sous||'Sans compte · chacun prend ce qu’il peut réciter'}</p>
 <div class="dl-barre" role="img" aria-label="${pluriel(b.fait,'récitée','récitées')}, ${pluriel(b.pris,'prise','prises')} sur ${b.objectif}"><i class="dl-b-pris" data-large="${b.objectif?100*b.pris/b.objectif:0}"></i><i class="dl-b-fait" data-large="${b.objectif?100*b.fait/b.objectif:0}"></i></div>
 <p class="dl-h-bilan">${b.complet?'Tout est récité.':`${pluriel(b.fait,'récitée','récitées')} · ${pluriel(b.pris,'prise','prises')} · ${pluriel(b.libres,'libre','libres')}`}${!o.local&&E.la?` · ${pluriel(E.la,'présent','présents')}`:''}</p>${o.actions||''}</section>`;
}

/* ── Le lecteur : une page à la fois, image ou texte, d'un bout à l'autre du recueil. ──
   o : total, page, nuit, ou(g) → {titre, locale, sur}, donner(g) → {k:'i',url} | {k:'x',lignes}, surPage(g), quitter(), revenir(), surNuit(b) */
function lecteur(racine,o){
 let page=Math.max(1,Math.min(o.total,o.page||1)),vivant=true,tour=0,s=null,coupe=false,x0=null;
 racine.innerHTML=`<div class="dl-lecteur${o.nuit?' dl-nuit':''}"><div class="dl-l-tete"><button data-l="quitter" aria-label="Fermer la lecture">${ic('retour',22)}</button>
  <div><strong id="dl-l-titre"></strong><small id="dl-l-sous"></small></div><button data-l="nuit" aria-label="Lecture de nuit" aria-pressed="${!!o.nuit}">${ic('lune',20)}</button></div>
  <div class="dl-l-bande" id="dl-l-bande" hidden></div>
  <div class="dl-l-vue" id="dl-l-vue" tabindex="0" aria-live="polite"></div>
  <div class="dl-l-pied"><button data-l="avant" aria-label="Page précédente">${ic('gauche',24)}</button><input type="range" id="dl-l-fil" min="1" max="${o.total}" step="1" aria-label="Aller à une page"${o.total<2?' disabled':''}><button data-l="apres" aria-label="Page suivante">${ic('droite',24)}</button></div></div>`;
 const $=q=>racine.querySelector(q),vue=$('#dl-l-vue'),fil=$('#dl-l-fil');
 async function montrer(){
  const moi=++tour,ou=o.ou(page);
  $('#dl-l-titre').textContent=ou.titre;$('#dl-l-sous').textContent=`Page ${page} / ${o.total}`+(ou.sur&&ou.sur!==o.total?` · ${ou.locale} / ${ou.sur} de ce texte`:'');
  fil.value=page;$('[data-l=avant]').disabled=page<=1;$('[data-l=apres]').disabled=page>=o.total;
  vue.classList.add('dl-charge');
  let p;try{p=await o.donner(page)}catch(err){p={k:'e',m:err&&err.message}}
  if(!vivant||moi!==tour)return;
  vue.classList.remove('dl-charge','dl-zoom');
  if(p.k==='i')vue.innerHTML=`<img class="dl-l-img" alt="Page ${page} : ${esc(ou.titre)}" src="${esc(p.url)}" draggable="false">`;
  else if(p.k==='x')vue.innerHTML=`<div class="dl-l-texte" dir="auto">${p.lignes.map(l=>`<p dir="auto">${esc(l)}</p>`).join('')}</div>`;
  else vue.innerHTML=`<div class="dl-l-attente"><p>${esc(p.m||'Cette page n’est pas encore arrivée.')}</p><button class="dl-or" data-l="encore">Réessayer</button></div>`;
  vue.scrollTop=0;vue.scrollLeft=0;
  if(page<o.total)Promise.resolve().then(()=>o.donner(page+1)).catch(()=>{});
 }
 function bande(){
  const b=$('#dl-l-bande');if(!b)return;
  if(!s||s.etat==='seul'){b.hidden=true;return}
  b.hidden=false;b.className='dl-l-bande'+(s.etat==='detache'?' dl-libre':'');
  b.innerHTML=s.etat==='suit'&&coupe?'Réseau coupé · les pages du guide reprendront toutes seules':s.etat==='suit'?`<span class="dl-vif"></span> En direct · tu suis la page du guide`:`<span>Le guide est à la page ${s.guide}</span><button data-l="revenir">Revenir à la page du guide</button>`;
 }
 function aller(g,deLoin){g=Math.round(g);if(g<1||g>o.total||g===page)return;page=g;montrer();if(!deLoin&&o.surPage)o.surPage(page)}
 racine.addEventListener('click',e=>{
  const b=e.target.closest('[data-l]');
  if(!b){if(e.target.closest('.dl-l-img'))vue.classList.toggle('dl-zoom');return}
  const a=b.dataset.l;
  if(a==='avant')aller(page-1);else if(a==='apres')aller(page+1);else if(a==='encore')montrer();else if(a==='quitter')o.quitter();else if(a==='revenir'&&o.revenir)o.revenir();
  else if(a==='nuit'){const n=racine.firstElementChild.classList.toggle('dl-nuit');b.setAttribute('aria-pressed',n);if(o.surNuit)o.surNuit(n)}
 });
 fil.addEventListener('change',()=>aller(+fil.value));
 fil.addEventListener('input',()=>{$('#dl-l-sous').textContent=`Page ${fil.value} / ${o.total}`});
 racine.addEventListener('keydown',e=>{if(e.target===fil)return;if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();aller(page+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();aller(page-1)}});
 // Les flèches du clavier tournent les pages dès l'ouverture.
 try{vue.focus({preventScroll:true})}catch(e){}
 // Glisser d'un doigt tourne la page, sauf sur une page agrandie que l'on déplace.
 vue.addEventListener('pointerdown',e=>{x0=vue.classList.contains('dl-zoom')?null:[e.clientX,e.clientY]});
 vue.addEventListener('pointerup',e=>{if(!x0)return;const dx=e.clientX-x0[0],dy=e.clientY-x0[1];x0=null;if(Math.abs(dx)>64&&Math.abs(dx)>2*Math.abs(dy))aller(page+(dx<0?1:-1))});
 montrer();
 return{page:()=>page,aller:g=>aller(g,true),suivre(n,sans){s=n;coupe=!!sans;bande()},fermer(){vivant=false},
  // Une ligne d'information pour le guide (ses pages sont suivies, tant de lecteurs présents).
  annoncer(t){const b=$('#dl-l-bande');if(!b)return;b.hidden=!t;b.className='dl-l-bande';b.innerHTML=t?'<span class="dl-vif"></span> '+esc(t):''}};
}
return{esc,ic,rosette,coins,pluriel,mesurer,repartition,heros,lecteur};
})(DolluCoeur);
if(typeof module!=='undefined')module.exports=DolluVues;
