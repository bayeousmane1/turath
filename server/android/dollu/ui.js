/* Mes Dollu et Distribution Qaṣâ'id : les écrans de celui qui compose, lit, partage et répartit.
   Un Dollu réunit des PDF, des photos et des textes de l'application en un seul recueil ; ses pages sont préparées une fois, à l'ajout.
   Tout texte venu d'un fichier ou d'un nom passe par esc(). Les gestes de ces écrans portent data-do ; ceux des vues partagées, data-dl. */
const Dollu=(inscrire=>{'use strict';
const D=DolluCoeur,V=DolluVues,M=DolluMagasin,R=DolluReseau,ic=V.ic,esc=V.esc,P=V.pluriel;
const JOURS=[[1,'L','lundi'],[2,'M','mardi'],[3,'M','mercredi'],[4,'J','jeudi'],[5,'V','vendredi'],[6,'S','samedi'],[0,'D','dimanche']];
const FORMATS=[[1240,.82],[1040,.72],[860,.6],[720,.5]],LOURD=430000,LIGNES=14,SOURCES={pdf:'PDF importé',photos:'Photos',appli:'Depuis l’appli'};
let tour=0,vue=null,minuteur=0,ordre=false,cible=null,but=1,envoi=null;
const corps=()=>$('#dl-corps');
function erreur(err){if(!(err instanceof Error)||err.name!=='Error')console.error(err);notice(err?.message||'Une erreur est survenue.')}
function dialogue(html){
 fermerDialogue();const d=document.createElement('dialog');d.id='dl-dialogue';d.className='dl-dialogue';
 d.innerHTML=html+`<button class="dl-fin dl-fermer" data-do="fermer">Fermer</button>`;document.body.append(d);d.showModal();pasF.prendre();return d
}
const fermerDialogue=()=>{const d=$('#dl-dialogue');if(d){d.remove();pasF.rendre()}};
// La touche Retour ferme la feuille, sans quitter l'écran.
const pasF=pasDeFeuille('dollu',{get open(){return !!$('#dl-dialogue')},close(){$('#dl-dialogue')?.remove()}});
function fermerVue(){clearTimeout(minuteur);if(vue){try{vue.fermer()}catch{}vue=null}}
const aller=h=>{if(location.hash===h)mount('dollu');else location.hash=h};
const lien=c=>R.LIEN+c;

/* ── Préparer les pages d'un texte ── */
async function alleger(source,w,h){
 for(const [large,q] of FORMATS){
  const k=Math.min(1,large/w),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(source,0,0,c.width,c.height);
  const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',q));c.width=0;
  if(b&&b.size<=LOURD)return b
 }
 throw Error('Une page est trop lourde pour être gardée.')
}
const sansSuffixe=n=>D.texte(String(n||'').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_-]+/g,' '),80);
async function depuisPdf(f){
 const doc=await LivresPlanches.pdf(f.type?f:new Blob([f],{type:'application/pdf'}));
 try{
  if(doc.n>200)throw Error('Ce PDF dépasse 200 pages. Découpe-le en plusieurs fichiers.');
  const id=D.hasard(10),c=document.createElement('canvas');
  for(let i=0;i<doc.n;i++){notice(`Préparation : page ${i+1} / ${doc.n}`);await doc.peindre(i,c,1240);await M.poserPage(id,i+1,{k:'i',blob:await alleger(c,c.width,c.height)})}
  return{id,source:'pdf',ref:'',titre:D.texte(doc.titre,80)||sansSuffixe(f.name)||'PDF',pages:doc.n}
 }finally{doc.fermer()}
}
async function depuisPhotos(l){
 if(l.length>60)throw Error('Soixante photos au plus à la fois.');
 const id=D.hasard(10);let n=0;
 for(const f of l){
  notice(`Préparation : photo ${n+1} / ${l.length}`);
  let image;try{image=await createImageBitmap(f)}catch{throw Error('Une de ces photos ne peut pas être lue.')}
  await M.poserPage(id,++n,{k:'i',blob:await alleger(image,image.width,image.height)});image.close?.()
 }
 return{id,source:'photos',ref:'',titre:l.length===1?sansSuffixe(l[0].name)||'Photo':`Photos (${l.length} pages)`,pages:n}
}
/* Les textes déjà dans l'application : les œuvres en vers et les textes de « Mes fichiers ». */
const uneOeuvre=ref=>String(ref).startsWith('oe_')&&typeof Oeuvres==='object'?String(ref).slice(3):'';
async function textesAppli(){
 let l=[];
 try{if(typeof Oeuvres==='object')l=(await Oeuvres.liste()).filter(f=>f.vers?.length).map(f=>({ref:'oe_'+f.id,titre:f.titre,sous:P(f.vers.length,'vers','vers')}))}catch{}
 try{l.push(...(await Livres.liste()).filter(f=>f.type==='texte').map(f=>({ref:f.id,titre:f.titre,sous:f.auteur||'Texte'})))}catch{}
 return l
}
/* Des lignes deviennent des pages à lire, quatorze par page : un texte de l'application, ou un texte collé ou écrit ici. */
async function enPages(brut,ref,titre){
 const lignes=brut.map(l=>[...String(l).trim()].slice(0,400).join('')).filter(Boolean);
 if(!lignes.length)throw Error('Ce texte est vide.');
 if(lignes.length>LIGNES*200)throw Error('Ce texte est trop long pour un Dollu.');
 const id=D.hasard(10);let n=0;
 for(let i=0;i<lignes.length;i+=LIGNES)await M.poserPage(id,++n,{k:'x',lignes:lignes.slice(i,i+LIGNES)});
 return{id,source:'appli',ref:D.texte(ref,80),titre:D.texte(titre,80)||'Texte',pages:n}
}
async function depuisAppli(ref,titre){
 const o=uneOeuvre(ref);
 return enPages(o?(await Oeuvres.vers(o)||[]).map(v=>[v[0],v[1]].filter(Boolean).join('   ')):(await Livres.texte(ref)||[]).filter(p=>p[3]!==2).flatMap(p=>String(p[0]??p).split('\n')),ref,titre)
}

/* ── Le partage en ligne ── */
const enBase64=b=>new Promise((ok,non)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>non(Error('Lecture impossible.'));r.readAsDataURL(b)});
/* Envoie les pages une à une. Une coupure de réseau n'arrête pas tout : chaque page est tentée trois fois. */
async function envoyer(g,textes,dire){
 const total=textes.reduce((n,t)=>n+t.pages,0);let fait=0;
 for(const t of textes)for(let n=1;n<=t.pages;n++){
  const v=await M.page(t.id,n);
  if(v){
   const d={c:g.code,admin:g.admin,i:t.id,n,k:v.k,b:v.k==='i'?await enBase64(v.blob):JSON.stringify(v.lignes)};let r;
   for(let k=0;k<3;k++){r=await R.appel('put',d);if(r.e!=='reseau')break;await new Promise(ok=>setTimeout(ok,1500*(k+1)))}
   if(r.e)throw Error(r.e==='reseau'?'L’envoi s’est arrêté : la connexion a été coupée. Rouvre le partage pour le reprendre.':R.dire(r.e))
  }
  dire(++fait,total)
 }
}
function suivreEnvoi(d,g,textes,depart=0){
 const total=d.textes.reduce((n,t)=>n+t.pages,0);
 envoi={id:d.id,fait:depart,total};
 return envoyer(g,textes,(f)=>{envoi.fait=depart+f;const z=$('#dl-envoi');if(z)z.textContent=`Envoi des pages : ${envoi.fait} / ${total}`})
  .then(async()=>{envoi=null;const x=await M.dollu(d.id);if(x?.partage){x.partage.envoye=total;await M.sauver(x)}const z=$('#dl-envoi');if(z)z.textContent='Toutes les pages sont envoyées.'})
  .catch(err=>{envoi=null;const z=$('#dl-envoi');if(z)z.textContent=err.message;erreur(err)})
}
async function lancerPartage(d){
 if(D.texte(d.titre,60).length<2){notice('Donne d’abord un nom à ce Dollu.');return}
 const admin=D.secret(),r=await R.appel('new',{admin,k:'d',t:d.titre,textes:d.textes.map(t=>({id:t.id,t:t.titre,n:t.pages,g:0}))});
 if(r.e){notice(R.dire(r.e));return}
 d.partage={code:r.c,admin,suivre:false,envoye:0};await M.sauver(d);
 feuillePartage(d.partage.code,d.titre,'dollu');suivreEnvoi(d,d.partage,d.textes);
 if(!location.hash.startsWith('#dollu/lire'))mount('dollu')
}
function feuillePartage(code,titre,quoi){
 const l=lien(code),qr=typeof KamilQR==='object'?KamilQR.svg(l):'';
 dialogue(`<h2>${esc(titre)}</h2><p>${quoi==='dollu'?'Les lecteurs scannent ce code, ou ouvrent le lien : le Dollu s’affiche tout de suite, sans compte ni application.':'Chacun scanne ce code, ou ouvre le lien, et prend ce qu’il peut réciter. Sans compte ni application.'}</p>
  <div class="dl-qr">${qr}</div><p class="dl-code" aria-label="Code du partage">${esc(code)}</p><p class="dl-lien">${esc(l.split('//')[1])}</p>
  <p id="dl-envoi" class="dl-note" role="status">${envoi?`Envoi des pages : ${envoi.fait} / ${envoi.total}`:''}</p>
  <div class="dl-deux"><button class="dl-or" data-do="copier" data-c="${esc(code)}">${ic('lien',18)} Copier le lien</button><button class="dl-contour" data-do="envoyer" data-c="${esc(code)}" data-t="${esc(titre)}">${ic('partage',18)} Envoyer…</button></div>
  ${quoi==='dollu'?`<button class="dl-fin dl-rouge" data-do="arreter">Arrêter le partage et effacer les pages envoyées</button>`:''}`)
}

/* ── Les rappels ── */
async function reglerRappels(demande){
 const l=(await M.dollus()).filter(d=>d.plan.actif).map(d=>({id:d.id,titre:d.titre,jours:d.plan.jours,heures:d.plan.heures}));
 if(!R.natif()){if(demande)throw Error('Les rappels sonnent dans l’application installée sur Android.');return true}
 const r=await R.rappels(l,demande);
 if(demande&&!r.permis)throw Error('Les notifications sont refusées pour TURÂTH. Autorise-les dans les réglages du téléphone.');
 return true
}
const quand=d=>{const n=JOURS.find(j=>j[0]===d.getDay())[2],auj=D.jour(d)===D.jour();return`${auj?'aujourd’hui':n} à ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};

/* ── L'accueil : Mes Dollu ── */
const resume=d=>{const n={pdf:0,photos:0,appli:0};d.textes.forEach(t=>n[t.source]++);
 const m=[n.pdf&&P(n.pdf,'PDF importé','PDF importés'),n.photos&&P(n.photos,'lot de photos','lots de photos'),n.appli&&`${n.appli} de l’appli`].filter(Boolean).join(' + ');
 return d.textes.length?`${P(d.textes.length,'texte','textes')} · ${m} · Page ${d.page} / ${D.total(d)}`:'Encore vide : ajoute un premier texte.'};
const tete=quoi=>`<div class="dl-tete"><a class="dl-rond" href="#${present('livres')?'livres':'home'}" aria-label="Retour">${ic('retour',22)}</a><h1>Mes Dollu</h1>
 <button class="dl-pilule" data-do="${quoi==='partages'?'nouvelle':'nouveau'}">${ic('plus',18)} ${quoi==='partages'?'Nouvelle':'Nouveau<span class="dl-long"> Dollu</span>'}</button>
 <button class="dl-rond" data-do="rejoindre" aria-label="Rejoindre un partage avec un code">${ic('qr',22)}</button></div>
 ${typeof Livres==='object'?Livres.onglets('dollu'):''}
 <nav class="dl-segment" aria-label="Dollu ou distribution"><a href="#dollu"${quoi==='partages'?'':' aria-current="page"'}>${ic('livres',19)} Mes Dollu</a><a href="#dollu/partages"${quoi==='partages'?' aria-current="page"':''}>${ic('partage',19)} Distribution Qaṣâ’id</a></nav>`;
function plan(d){
 const s=D.semaine(d.plan),n=D.prochain(d.plan);
 return`<div class="dl-rubrique"><h3>Planning &amp; rappels</h3><button class="dl-cloche" data-do="rappels" aria-pressed="${d.plan.actif}">${d.plan.actif?'Rappels activés':'Activer les rappels'} ${ic('cloche',18)}</button></div>
 <section class="dl-carte dl-plan"><div class="dl-jours" role="group" aria-label="Jours de récitation">${JOURS.map(([j,l,nom])=>{const x=s.jours.find(y=>y.n===j);
   return`<button data-do="jour" data-j="${j}" aria-pressed="${d.plan.jours.includes(j)}" aria-label="${nom}${x.lu?', lu cette semaine':''}" class="${x.lu?'dl-lu':''}${x.ici?' dl-ici':''}"><span>${l}</span></button>`}).join('')}</div>
  <div class="dl-plan-bas"><button class="dl-heures" data-do="heures">${d.plan.heures.length?d.plan.heures.join(' · '):'Choisir les heures'}</button>
   <div class="dl-semaine"><span>Semaine : ${s.lus} / ${s.sur} ${s.sur>1?'jours':'jour'}</span><i class="dl-jauge"><i data-large="${100*Math.min(1,s.lus/s.sur)}"></i></i></div></div>
  <p class="dl-prochain">${n?`Prochain rappel : ${quand(n)}`:d.plan.jours.length?'Les rappels sont coupés. Les jours choisis restent notés ici.':'Touche les jours où tu récites ce Dollu.'}
   ${s.jours.find(x=>x.ici).lu?'':`<button class="dl-lienb" data-do="lu">Noter la lecture d’aujourd’hui</button>`}</p></section>`
}
function contenu(d){
 const g=D.plages(d);
 return`<div class="dl-rubrique"><h3>Contenu du Dollu</h3><button class="dl-lienb" data-do="ajouter">${ic('plus',17)} Ajouter PDF / Appli</button></div>
 <div class="dl-textes">${d.textes.map((t,k)=>`<div class="dl-texte" data-t="${esc(t.id)}">${V.rosette(k+1)}<span class="dl-q-nom"><strong>${esc(t.titre)}</strong><small>${SOURCES[t.source]} · ${P(t.pages,'page','pages')}</small></span>
   ${ordre?`<span class="dl-ordre"><button data-do="monter" aria-label="Monter ${esc(t.titre)}"${k?'':' disabled'}>${ic('haut',18)}</button><button data-do="descendre" aria-label="Descendre ${esc(t.titre)}"${k<d.textes.length-1?'':' disabled'}>${ic('bas',18)}</button><button data-do="nommer" aria-label="Renommer ${esc(t.titre)}">Aa</button><button data-do="enlever" aria-label="Retirer ${esc(t.titre)}">${ic('corbeille',18)}</button></span>`
    :`<a class="dl-plage" href="#dollu/lire/${d.id}/${g[k].de}" aria-label="Lire ${esc(t.titre)}, pages ${g[k].de} à ${g[k].a}">p. ${g[k].de}${g[k].a>g[k].de?'–'+g[k].a:''}</a>`}</div>`).join('')||`<p class="dl-vide">Ajoute un PDF, des photos ou un texte de l’application.</p>`}</div>
 <div class="dl-pied"><button class="dl-fin" data-do="ordre" aria-pressed="${ordre}">${ic('rang',17)} ${ordre?'Terminer':'Organiser'}</button>${ordre?`<button class="dl-fin" data-do="renommer">Renommer le Dollu</button><button class="dl-fin dl-rouge" data-do="supprimer">${ic('corbeille',16)} Supprimer</button>`:''}</div>`
}
async function accueil(){
 const moi=tour,[l,rejoints,choisi]=await Promise.all([M.dollus(),M.reglage('rejoints',[]),M.reglage('actif','')]);if(moi!==tour)return;
 const d=l.find(x=>x.id===choisi)||l[0];
 const autres=l.filter(x=>x!==d),liste=rejoints.length?`<div class="dl-rubrique"><h3>Partages rejoints</h3></div><div class="dl-textes">${rejoints.map(r=>`<a class="dl-texte" href="#dollu/salle/${esc(r.c)}">${V.rosette('',false)}<span class="dl-q-nom"><strong>${esc(r.t)}</strong><small>${r.k==='q'?'Distribution':'Dollu partagé'} · code ${esc(r.c)}</small></span>${ic('fleche',18)}</a>`).join('')}</div>`:'';
 if(!d){corps().innerHTML=tete('')+`<section class="dl-heros dl-accueil">${V.coins()}<h2>Ton premier Dollu</h2><p>Réunis tes qaṣâ’id en un seul recueil : PDF, photos ou textes de l’application. Tu le lis d’un trait, page après page, et tu peux le partager pour que les autres suivent tes pages.</p>
   <div class="dl-h-actions"><button class="dl-or" data-do="nouveau">${ic('plus',18)} Créer un Dollu</button><button class="dl-verre" data-do="rejoindre">${ic('qr',18)} J’ai un code</button></div></section>${liste}`;return}
 corps().innerHTML=tete('')+`<section class="dl-heros" data-d="${d.id}">${V.coins()}<div class="dl-h-haut"><span class="dl-badge">Dollu actif${d.partage?' · partagé':''}</span>${d.partage?`<span class="dl-badge dl-clair"><i class="dl-vif"></i> <span id="dl-la">…</span></span>`:''}</div>
   <h2>${esc(d.titre)}</h2><p>${resume(d)}</p>
   <label class="dl-suivre">${ic('suivre',28)}<span><strong>Laisser suivre mes pages</strong><small>${d.partage?'Les lecteurs voient ta page en direct':'Partage d’abord ce Dollu par QR ou par lien'}</small></span><input type="checkbox" role="switch" data-do="suivre"${d.partage?.suivre?' checked':''}></label>
   <div class="dl-h-actions"><a class="dl-or${D.total(d)?'':' dl-eteint'}" href="#dollu/lire/${d.id}">Ouvrir &amp; Lire ${ic('fleche',18)}</a><button class="dl-verre" data-do="partager">Partager QR / Lien</button></div></section>
  ${d.vide?`<p class="dl-alerte">Ce Dollu vient d’une sauvegarde : ses pages n’y étaient pas. Retire ses textes puis ajoute-les de nouveau.</p>`:''}
  ${plan(d)}${contenu(d)}
  ${autres.length?`<div class="dl-rubrique"><h3>Mes autres Dollu</h3></div><div class="dl-textes">${autres.map(x=>`<button class="dl-texte" data-do="activer" data-id="${x.id}">${V.rosette('',false)}<span class="dl-q-nom"><strong>${esc(x.titre)}</strong><small>${P(x.textes.length,'texte','textes')} · ${P(D.total(x),'page','pages')}${x.partage?' · partagé':''}</small></span>${ic('fleche',18)}</button>`).join('')}</div>`:''}${liste}`;
 V.mesurer(corps());
 if(d.partage){
  const g=d.partage,voir=async()=>{clearTimeout(minuteur);if(moi!==tour)return;
   if(!document.hidden){const r=await R.appel('get',{c:g.code,admin:g.admin,v:voir.v});if(moi!==tour)return;
    if(r.e==='gone'){d.partage=null;await M.sauver(d);notice('Ce partage a expiré : il a été fermé.');mount('dollu');return}
    if(!r.e){voir.v=r.v;const z=$('#dl-la');if(z)z.textContent=P(Math.max(0,r.la),'connecté','connectés')}}
   minuteur=setTimeout(voir,5000)};
  voir();
  // Un envoi interrompu (application fermée, réseau coupé) reprend là où il en était.
  if(!envoi&&g.envoye<D.total(d)&&!d.vide)suivreEnvoi(d,g,d.textes)
 }
}
const actif=async()=>{const l=await M.dollus(),c=await M.reglage('actif','');return l.find(x=>x.id===c)||l[0]};

/* ── Lire son Dollu ── */
async function lire(id,depart){
 const moi=tour,d=await M.dollu(id);if(moi!==tour)return;
 if(!d||!D.total(d)){notice(d?'Ce Dollu est encore vide.':'Ce Dollu n’est plus sur cet appareil.');aller('#dollu');return}
 await M.regler('actif',id);
 const total=D.total(d),urls=new Map(),g=d.partage;let dernier={},retard=0,veille=0,note='';
 const garder=()=>M.sauver(d).catch(()=>{});
 function tourner(){
  if(!g?.suivre)return;clearTimeout(retard);
  const x=D.emettre(dernier,d.page,Date.now());
  if(x){dernier=x;R.appel('turn',{c:g.code,admin:g.admin,page:d.page})}else if(dernier.page!==d.page)retard=setTimeout(tourner,260)
 }
 const L=V.lecteur(corps(),{total,page:depart>=1&&depart<=total?depart:d.page,nuit:await M.reglage('nuit',false),
  ou:p=>{const r=D.resoudre(d,p);return{titre:r.texte.titre,locale:r.locale,sur:r.texte.pages}},
  async donner(p){
   if(urls.has(p))return urls.get(p);
   const r=D.resoudre(d,p),v=await M.page(r.texte.id,r.locale);
   if(!v)throw Error('Cette page manque sur cet appareil. Retire ce texte du Dollu, puis ajoute-le de nouveau.');
   const x=v.k==='i'?{k:'i',url:URL.createObjectURL(v.blob)}:v;urls.set(p,x);
   if(urls.size>24){const [k,o]=urls.entries().next().value;if(o.url)URL.revokeObjectURL(o.url);urls.delete(k)}
   return x
  },
  surPage(p){
   d.page=p;
   // La dernière page atteinte : la lecture du jour est notée, une fois.
   if(p===total){const n=D.marquer(d.plan);if(n!==d.plan){d.plan=n;notice('Lecture du jour notée.')}}
   garder();tourner()
  },
  surNuit:n=>M.regler('nuit',n),quitter:()=>aller('#dollu')});
 if(d.page!==L.page()){d.page=L.page();garder()}
 R.veille(true);
 if(g){
  if(g.suivre)tourner();
  const voir=async()=>{clearTimeout(veille);if(moi!==tour)return;
   if(!document.hidden){const r=await R.appel('get',{c:g.code,admin:g.admin,v:voir.v});if(moi!==tour)return;
    if(!r.e){voir.v=r.v;const t=g.suivre?`Tes pages sont suivies · ${P(r.la,'connecté','connectés')}`:`${P(r.la,'connecté','connectés')} · le suivi de tes pages est coupé`;if(t!==note)L.annoncer(note=t)}}
   veille=setTimeout(voir,6000)};
  voir()
 }
 vue={fermer(){L.fermer();clearTimeout(retard);clearTimeout(veille);R.veille(false);for(const o of urls.values())if(o.url)URL.revokeObjectURL(o.url)}}
}

/* ── Distribution Qaṣâ'id ── */
/* Une répartition tenue sur cet appareil répond comme le serveur : mêmes règles, mêmes réponses. */
const surPlace=sa=>async(action,d)=>{
 const S=sa.S,Q=D.salle;
 if(action==='get')return{...Q.etat(S,d.dev,d.admin),la:0};
 if(action==='page'){const v=await M.page(d.i,d.n);return!v?{e:'attente'}:v.k==='i'?{k:'i',blob:v.blob}:{k:'x',lignes:v.lignes}}
 if(action==='take'){const nom=D.texte(d.nom,32),p=S.parts.find(p=>p.i===d.i&&p.nom===nom);d={...d,dev:p?p.dev:D.secret()}}
 const r=action==='take'?Q.prendre(S,d):action==='step'?Q.avancer(S,d):action==='drop'?Q.rendre(S,d):action==='rule'?Q.regler(S,d):{e:'bad'};
 if(action==='rule'&&!r.e&&d.op==='retrait'){sa.textes=sa.textes.filter(t=>t.id!==d.i);await M.sauverSalle(sa);await M.menage([d.i])}else await M.sauverSalle(sa);
 return r
};
const enLigne=sa=>async(action,d)=>{
 const r=await R.appel(action,d);
 if(action==='rule'&&!r.e&&d.op==='retrait'){sa.textes=sa.textes.filter(t=>t.id!==d.i);await M.sauverSalle(sa);await M.menage([d.i])}
 return r
};
async function partages(choix){
 const moi=tour,[l,dev,nom]=await Promise.all([M.salles(),M.appareil(),M.reglage('nom','')]);if(moi!==tour)return;
 const sa=l.find(x=>x.id===choix)||l.find(x=>x.id===partages.vu)||l[0];
 if(!sa){corps().innerHTML=tete('partages')+`<section class="dl-heros dl-accueil">${V.coins()}<h2>Répartir des qaṣâ’id</h2><p>Sans créer de Dollu : choisis les qaṣâ’id et combien de fois chacune doit être récitée. Chacun prend ce qu’il peut, d’un lien ou d’un QR, et tu vois ce qui reste libre.</p>
   <div class="dl-h-actions"><button class="dl-or" data-do="nouvelle">${ic('plus',18)} Nouvelle distribution</button><button class="dl-verre" data-do="rejoindre">${ic('qr',18)} J’ai un code</button></div></section>`;return}
 partages.vu=sa.id;
 const autres=l.filter(x=>x!==sa),pret=sa.mode==='local'?!!sa.S:!!sa.code,local=sa.mode==='local';
 corps().innerHTML=tete('partages')+`<div id="dl-salle" data-s="${sa.id}">${pret?'':`<section class="dl-heros dl-accueil">${V.coins()}<div class="dl-h-haut"><span class="dl-badge">${local?'Sur cet appareil':'Distribution en direct'}</span></div><h2>${esc(sa.titre)}</h2><p>Ajoute une première qaṣîda et choisis combien de fois elle doit être récitée.</p><div class="dl-h-actions"><button class="dl-or" data-do="ajouter">${ic('plus',18)} Ajouter une qaṣîda</button></div></section>`}</div>
  <div class="dl-pied">${pret?`<button class="dl-fin" data-do="ajouter">${ic('plus',17)} Ajouter PDF / Appli</button><button class="dl-fin" data-do="bilan">${ic('partage',17)} Envoyer le bilan</button>`:''}<button class="dl-fin dl-rouge" data-do="terminer">${ic('corbeille',16)} Terminer</button></div>
  ${autres.length?`<div class="dl-rubrique"><h3>Autres distributions</h3></div><div class="dl-textes">${autres.map(x=>`<a class="dl-texte" href="#dollu/partages/${x.id}">${V.rosette('',false)}<span class="dl-q-nom"><strong>${esc(x.titre)}</strong><small>${x.mode==='local'?'Sur cet appareil':'En ligne'} · ${P(x.textes.length,'qaṣîda','qaṣâ’id')}</small></span>${ic('fleche',18)}</a>`).join('')}</div>`:''}`;
 if(!pret)return;
 let prenom=nom;
 vue=DolluInvite.ouvrir($('#dl-salle'),{code:sa.code||sa.S.c,dev,admin:sa.admin,local,appel:local?surPlace(sa):enLigne(sa),nom:()=>prenom,poserNom:n=>{prenom=n;M.regler('nom',n)},avis:notice,
  nuit:()=>false,quitter:()=>aller('#dollu/partages'),sous:local?'Tu notes toi-même qui prend quoi':'Sans créer de Dollu · accès par lien ou QR',
  surEtat:E=>{partages.etat=E},
  actions:()=>local?'':`<div class="dl-h-actions"><button class="dl-or" data-do="qr">${ic('qr',18)} Afficher QR Code</button><button class="dl-verre" data-do="copier" data-c="${esc(sa.code)}">${ic('lien',18)} Copier lien</button></div>`})
}
const salleVue=async()=>M.salle($('#dl-salle')?.dataset.s||'');
/* Le bilan : un constat simple, à envoyer au cercle. */
function bilan(sa,E){
 const b=D.bilan(E);
 return[`Partage Qaṣâ’id · ${E.t}`,`${b.fait} / ${b.objectif} récitations terminées · ${P(b.pris,'prise','prises')} · ${P(b.libres,'libre','libres')}`,'',
  ...E.textes.map((T,k)=>`${k+1}. ${T.t} : ${T.fait} / ${T.g} terminées`+(T.pris<T.g?` · ${P(T.g-T.pris,'libre','libres')}`:T.fait<T.g?' · tout est pris':'')),
  ...(sa.code&&b.libres?['',`Prendre une part : ${lien(sa.code)}`]:[]),...(b.complet?['','Toutes les récitations sont terminées.']:[])].join('\n')
}

/* ── Ajouter un texte : à un Dollu ou à une distribution ── */
async function feuilleAjout(){
 const d=cible.type==='salle';
 dialogue(`<h2>${d?'Ajouter une qaṣîda':'Ajouter un texte'}</h2>
  ${d?`<div class="dl-reglage dl-but"><span>À réciter</span><div class="dl-pas"><button data-do="but" data-d="-1" aria-label="Une fois de moins">${ic('moins',18)}</button><output id="dl-but">${but}</output><button data-do="but" data-d="1" aria-label="Une fois de plus">${ic('plus',18)}</button></div><span>fois</span></div>`:''}
  <label class="dl-choix">${ic('livre',24)}<span><strong>Un PDF</strong><small>Chaque page devient une page à lire</small></span><input type="file" data-depot="pdf" accept="application/pdf"></label>
  <label class="dl-choix">${ic('livres',24)}<span><strong>Des photos</strong><small>Les pages d’un livre, dans l’ordre</small></span><input type="file" data-depot="photos" accept="image/*" multiple></label>
  <button class="dl-choix" data-do="ecrire">${ic('rang',24)}<span><strong>Coller ou écrire un texte</strong><small>Il se range en pages, quatorze lignes par page</small></span></button>
  ${d?`<form class="dl-choix dl-titre" data-form="titre"><span><strong>Seulement un titre</strong><small>Chacun la lit dans son propre livre</small></span><input type="text" name="t" maxlength="80" placeholder="Nom de la qaṣîda" required><button class="dl-contour">Ajouter</button></form>`:''}
  <h3>Depuis l’application</h3><div id="dl-appli"><p class="dl-note">Recherche des textes…</p></div>`);
 const l=await textesAppli(),z=$('#dl-appli');
 if(z)z.innerHTML=l.length?l.map(t=>`<button class="dl-texte" data-do="appli" data-ref="${esc(t.ref)}" data-t="${esc(t.titre)}">${V.rosette('',false)}<span class="dl-q-nom"><strong>${esc(t.titre)}</strong><small>${esc(t.sous)}</small></span>${ic('plus',18)}</button>`).join('')
  :`<p class="dl-note">Aucun texte pour l’instant. Les khassaïdes et poèmes ajoutés en texte dans « Œuvres » ou « Mes fichiers » apparaîtront ici.</p>`
}
async function poser(texte){
 const z=cible;
 if(z.type==='dollu'){
  const d=await M.dollu(z.id);if(!d)return;
  if(D.total(d)+texte.pages>D.MAX_PAGES||d.textes.length>=D.MAX_TEXTES){await M.menage([texte.id]);throw Error('Ce Dollu est plein : 400 pages et 40 textes au plus.')}
  d.textes.push(texte);d.vide=false;await M.sauver(d);notice(`« ${texte.titre} » ajouté : ${P(texte.pages,'page','pages')}.`)
 }else{
  const sa=await M.salle(z.id);if(!sa)return;
  const t={id:texte.id,t:texte.titre,n:texte.pages,g:but};let r;
  if(sa.mode==='local'){if(sa.S)r=D.salle.regler(sa.S,{admin:sa.admin,op:'ajout',texte:t});else{r=D.salle.creer({admin:sa.admin,k:'q',t:sa.titre,textes:[t]});if(!r.e){sa.S=r;r={ok:1}}}}
  else if(sa.code)r=await R.appel('rule',{c:sa.code,admin:sa.admin,op:'ajout',texte:t});
  else{r=await R.appel('new',{admin:sa.admin,k:'q',t:sa.titre,textes:[t]});if(!r.e)sa.code=r.c}
  if(r.e){await M.menage([texte.id]);throw Error(r.e==='bad'?'Cette qaṣîda n’a pas pu être ajoutée (quarante au plus, 400 pages en tout).':R.dire(r.e))}
  sa.textes.push(texte);await M.sauverSalle(sa);
  if(sa.mode!=='local'&&texte.pages){notice('Envoi des pages…');await envoyer(sa,[texte],(f,n)=>notice(`Envoi des pages : ${f} / ${n}`))}
  notice(`« ${texte.titre} » ajoutée : à réciter ${but} fois.`);but=1
 }
 fermerDialogue();mount('dollu')
}

/* ── Rejoindre un partage, depuis l'application ── */
async function salle(code){
 const moi=tour,[dev,nom]=await Promise.all([M.appareil(),M.reglage('nom','')]);if(moi!==tour)return;
 let prenom=nom,note=false;
 corps().innerHTML=`<div class="dl-tete"><a class="dl-rond" href="#dollu" aria-label="Retour">${ic('retour',22)}</a><h1>Partage rejoint</h1></div><div id="dl-salle"></div>`;
 vue=DolluInvite.ouvrir($('#dl-salle'),{code,dev,appel:R.appel,nom:()=>prenom,poserNom:n=>{prenom=n;M.regler('nom',n)},avis:notice,quitter:()=>aller('#dollu'),
  surEtat:async E=>{if(note)return;note=true;const l=(await M.reglage('rejoints',[])).filter(r=>r.c!==E.c);l.unshift({c:E.c,t:E.t,k:E.k});M.regler('rejoints',l.slice(0,8));if(E.k==='d')R.veille(true)}});
 const v=vue;vue={fermer(){v.fermer();R.veille(false)}}
}

/* ── Les gestes ── */
const GESTES={
 fermer:fermerDialogue,
 ecrire(){dialogue(`<h2>Coller ou écrire un texte</h2><form data-form="ecrit"><label class="dl-champ"><span>Titre</span><input type="text" name="t" maxlength="80" required autocomplete="off"></label><label class="dl-champ"><span>Texte</span><textarea name="x" rows="9" required dir="auto" placeholder="Colle ou écris le texte ici. Chaque ligne reste une ligne."></textarea></label><button class="dl-or">Ajouter ${ic('fleche',17)}</button></form>`).querySelector('input').focus()},
 nouveau(){dialogue(`<h2>Nouveau Dollu</h2><form data-form="dollu"><label class="dl-champ"><span>Son nom</span><input type="text" name="t" maxlength="60" minlength="2" required placeholder="Dollu du vendredi" autocomplete="off"></label><button class="dl-or">Créer ${ic('fleche',17)}</button></form>`).querySelector('input').focus()},
 nouvelle(){dialogue(`<h2>Nouvelle distribution</h2><form data-form="salle"><label class="dl-champ"><span>Son nom</span><input type="text" name="t" maxlength="60" minlength="2" required placeholder="Partage Qaṣâ’id · Dahira" autocomplete="off"></label>
   <label class="dl-radio"><input type="radio" name="m" value="ligne" checked><span><strong>En ligne</strong><small>Un lien et un QR : chacun prend sur son téléphone</small></span></label>
   <label class="dl-radio"><input type="radio" name="m" value="local"><span><strong>Sur cet appareil</strong><small>Sans Internet : tu notes toi-même qui prend quoi</small></span></label><button class="dl-or">Créer ${ic('fleche',17)}</button></form>`).querySelector('input').focus()},
 rejoindre(){dialogue(`<h2>Rejoindre un partage</h2><p>Écris le code de 6 signes, ou colle le lien reçu.</p><form data-form="code"><label class="dl-champ"><span>Code ou lien</span><input type="text" name="c" maxlength="120" required autocapitalize="characters" autocomplete="off" spellcheck="false"></label><button class="dl-or">Ouvrir ${ic('fleche',17)}</button></form>`).querySelector('input').focus()},
 async activer(b){await M.regler('actif',b.dataset.id);ordre=false;mount('dollu')},
 async ajouter(){const sa=await salleVue();if(sa)cible={type:'salle',id:sa.id};else{const d=await actif();if(!d)return;if(d.partage){notice('Ce Dollu est partagé : arrête le partage avant de changer son contenu.');return}cible={type:'dollu',id:d.id}}but=1;feuilleAjout()},
 but(b){but=Math.max(1,Math.min(99,but+(+b.dataset.d)));$('#dl-but').textContent=but},
 async appli(b){b.disabled=true;await poser(await depuisAppli(b.dataset.ref,b.dataset.t))},
 ordre(){ordre=!ordre;mount('dollu')},
 async jour(b){const d=await actif(),j=+b.dataset.j;d.plan.jours=d.plan.jours.includes(j)?d.plan.jours.filter(x=>x!==j):[...d.plan.jours,j].sort();if(!d.plan.jours.length)d.plan.actif=false;await M.sauver(d);await reglerRappels(false).catch(()=>{});mount('dollu')},
 async heures(){const d=await actif(),h=d.plan.heures.length?d.plan.heures:['06:00'];
  dialogue(`<h2>Heures de rappel</h2><p>Jusqu’à quatre heures par jour choisi.</p><form data-form="heures">${[0,1,2,3].map(k=>`<label class="dl-champ"><span>${k?'Autre heure (facultatif)':'Heure'}</span><input type="time" name="h${k}" value="${h[k]||''}"${k?'':' required'}></label>`).join('')}<button class="dl-or">Enregistrer</button></form>`)},
 async rappels(){const d=await actif();
  if(d.plan.actif)d.plan.actif=false;
  else{if(!d.plan.jours.length){notice('Touche d’abord les jours où tu récites ce Dollu.');return}if(!d.plan.heures.length)d.plan.heures=['06:00'];d.plan.actif=true}
  await M.sauver(d);
  try{await reglerRappels(d.plan.actif);notice(d.plan.actif?`Rappels activés. Prochain : ${quand(D.prochain(d.plan))}.`:'Rappels coupés pour ce Dollu.')}
  catch(err){d.plan.actif=false;await M.sauver(d);notice(err.message)}
  mount('dollu')},
 async lu(){const d=await actif();d.plan=D.marquer(d.plan);await M.sauver(d);notice('Lecture d’aujourd’hui notée.');mount('dollu')},
 async monter(b){await bouger(b,-1)},async descendre(b){await bouger(b,1)},
 async enlever(b){const d=await actif(),id=b.closest('[data-t]').dataset.t;if(d.partage){notice('Arrête d’abord le partage de ce Dollu.');return}const n=D.oter(d,id);await M.sauver(n);await M.menage([id]);mount('dollu')},
 async nommer(b){const d=await actif(),t=d.textes.find(x=>x.id===b.closest('[data-t]').dataset.t);
  dialogue(`<h2>Renommer ce texte</h2><form data-form="nommer" data-id="${esc(t.id)}"><label class="dl-champ"><span>Titre</span><input type="text" name="t" maxlength="80" required value="${esc(t.titre)}"></label><button class="dl-or">Enregistrer</button></form>`)},
 async renommer(){const d=await actif();dialogue(`<h2>Renommer le Dollu</h2><form data-form="renommer"><label class="dl-champ"><span>Nom</span><input type="text" name="t" maxlength="60" minlength="2" required value="${esc(d.titre)}"></label><button class="dl-or">Enregistrer</button></form>`)},
 async supprimer(){const d=await actif();dialogue(`<h2>Supprimer « ${esc(d.titre)} » ?</h2><p>Le Dollu, son planning et ses pages sont effacés de cet appareil.${d.partage?' Son partage est arrêté.':''} Les fichiers d’origine ne sont pas touchés.</p><button class="dl-or dl-danger" data-do="supprimer-oui">Supprimer ce Dollu</button>`)},
 async 'supprimer-oui'(){const d=await actif();if(d.partage)await R.appel('close',{c:d.partage.code,admin:d.partage.admin});await M.oter('dollus',d.id);await reglerRappels(false).catch(()=>{});ordre=false;fermerDialogue();notice('Dollu supprimé.');mount('dollu')},
 async partager(){const d=await actif();
  if(!D.total(d)){notice('Ajoute d’abord un texte à ce Dollu.');return}
  if(d.partage){feuillePartage(d.partage.code,d.titre,'dollu');return}
  if(d.vide){notice('Les pages de ce Dollu manquent : ajoute de nouveau ses textes.');return}
  dialogue(`<h2>Partager ce Dollu</h2><p>Ses ${P(D.total(d),'page est envoyée','pages sont envoyées')} pour que les lecteurs l’ouvrent d’un lien ou d’un QR, sans compte. Tout s’efface dès que tu arrêtes le partage, ou après 14 jours sans utilisation.</p><p class="dl-note">Ne partage que des textes que tu as le droit de diffuser.</p><button class="dl-or" data-do="partager-oui">Partager maintenant ${ic('fleche',17)}</button>`)},
 async 'partager-oui'(b){b.disabled=true;b.textContent='Création du partage…';await lancerPartage(await actif())},
 async arreter(){const d=await actif();if(!d.partage)return;const r=await R.appel('close',{c:d.partage.code,admin:d.partage.admin});
  if(r.e&&r.e!=='gone'){notice(R.dire(r.e));return}d.partage=null;await M.sauver(d);fermerDialogue();notice('Partage arrêté : les pages envoyées sont effacées.');mount('dollu')},
 async suivre(b){const d=await actif();
  if(!d.partage){b.checked=false;GESTES.partager();return}
  const r=await R.appel('turn',{c:d.partage.code,admin:d.partage.admin,suivre:b.checked?1:0,page:d.page});
  if(r.e){b.checked=!b.checked;notice(R.dire(r.e));return}
  d.partage.suivre=b.checked;await M.sauver(d);notice(b.checked?'Les lecteurs suivent maintenant tes pages.':'Chacun lit de nouveau à son rythme.')},
 async copier(b){await R.copier(lien(b.dataset.c));notice('Lien copié.')},
 async envoyer(b){const t=`${b.dataset.t}\n${lien(b.dataset.c)}`;if(R.natif())await R.partager(t);else await partager(t,b.dataset.t)},
 async qr(){const sa=await salleVue();if(sa?.code)feuillePartage(sa.code,sa.titre,'salle')},
 async bilan(){const sa=await salleVue();if(!sa||!partages.etat)return;const t=bilan(sa,partages.etat);if(R.natif())await R.partager(t);else await partager(t,sa.titre)},
 async terminer(){const sa=await salleVue();if(!sa)return;dialogue(`<h2>Terminer « ${esc(sa.titre)} » ?</h2><p>La distribution est effacée${sa.mode==='local'?' de cet appareil':' : le lien et le QR ne marcheront plus'}. Envoie d’abord le bilan si tu veux en garder une trace.</p><button class="dl-or dl-danger" data-do="terminer-oui">Terminer la distribution</button>`)},
 async 'terminer-oui'(){const sa=await salleVue();if(!sa)return;
  if(sa.code){const r=await R.appel('close',{c:sa.code,admin:sa.admin});if(r.e&&r.e!=='gone'){notice(R.dire(r.e));return}}
  fermerVue();await M.oter('salles',sa.id);partages.vu='';fermerDialogue();notice('Distribution terminée.');mount('dollu')}
};
async function bouger(b,sens){const d=await actif(),k=d.textes.findIndex(t=>t.id===b.closest('[data-t]').dataset.t);if(d.partage){notice('Arrête d’abord le partage de ce Dollu.');return}await M.sauver(D.deplacer(d,k,k+sens));mount('dollu')}
const FORMULAIRES={
 async dollu(f){const t=D.texte(f.t.value,60);if(t.length<2)return;const d=D.neuf(t);await M.sauver(d);await M.regler('actif',d.id);fermerDialogue();cible={type:'dollu',id:d.id};aller('#dollu');feuilleAjout()},
 async salle(f){const t=D.texte(f.t.value,60);if(t.length<2||D.lien(t)){notice('Choisis un nom simple, sans lien.');return}
  const sa={id:D.hasard(12),titre:t,mode:f.m.value==='local'?'local':'ligne',admin:D.secret(),textes:[],cree:Date.now()};await M.sauverSalle(sa);fermerDialogue();cible={type:'salle',id:sa.id};but=1;aller('#dollu/partages/'+sa.id);feuilleAjout()},
 code(f){const c=(String(f.c.value).toUpperCase().match(/(?:^|[^A-Z0-9])([A-HJKMNP-Z2-9]{6})$/)||[])[1];if(!c){notice('Ce code n’a pas la bonne forme : 6 lettres ou chiffres.');return}fermerDialogue();aller('#dollu/salle/'+c)},
 async heures(f){const d=await actif();d.plan.heures=[...new Set([0,1,2,3].map(k=>f['h'+k].value).filter(Boolean))].sort();await M.sauver(d);await reglerRappels(false).catch(()=>{});fermerDialogue();mount('dollu')},
 async renommer(f){const d=await actif(),t=D.texte(f.t.value,60);if(t.length<2)return;d.titre=t;await M.sauver(d);await reglerRappels(false).catch(()=>{});fermerDialogue();mount('dollu')},
 async nommer(f){const d=await actif(),t=d.textes.find(x=>x.id===f.dataset.id),n=D.texte(f.t.value,80);if(!t||!n)return;t.titre=n;await M.sauver(d);fermerDialogue();mount('dollu')},
 async titre(f){const t=D.texte(f.t.value,80);if(!t||D.lien(t)){notice('Écris le nom de la qaṣîda, sans lien.');return}await poser({id:D.hasard(10),source:'appli',ref:'',titre:t,pages:0})},
 async ecrit(f){const t=D.texte(f.t.value,80);if(!t||D.lien(t)){notice('Écris un titre, sans lien.');return}const b=f.querySelector('button');if(b.disabled)return;b.disabled=true;try{await poser(await enPages(String(f.x.value).split('\n'),'',t))}finally{b.disabled=false}}
};
const dedans=x=>x.closest?.('#dl,#dl-dialogue');
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-do]');if(!b||!dedans(b)||b.matches('input[type=checkbox]'))return;const g=GESTES[b.dataset.do];if(g)Promise.resolve().then(()=>g(b)).catch(erreur)});
document.addEventListener('change',e=>{const b=e.target;if(!dedans(b))return;
 if(b.matches('[data-do=suivre]')){GESTES.suivre(b).catch(erreur);return}
 if(!b.matches('[data-depot]')||!b.files.length)return;
 const l=[...b.files],quoi=b.dataset.depot;b.value='';
 (quoi==='pdf'?depuisPdf(l[0]):depuisPhotos(l)).then(poser).catch(erreur)});
document.addEventListener('submit',e=>{const f=e.target;if(!dedans(f)||!f.dataset.form)return;e.preventDefault();Promise.resolve().then(()=>FORMULAIRES[f.dataset.form](f)).catch(erreur)});

function page(){return'<section class="t-page dl" id="dl"><div id="dl-corps"><p class="dl-attente">Ouverture…</p></div></section>'}
function mount(p){
 ++tour;fermerVue();
 if(p!=='dollu'){fermerDialogue();return}
 const [,a='',b='',c='']=location.hash.slice(1).split('/');
 (a==='lire'&&D.repere(b)?lire(b,+c||0):a==='salle'&&D.code(b)?salle(b):a==='partages'?partages(b):accueil()).catch(erreur)
}
const plier=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function cherche(mots){
 const q=plier(mots).trim(),a=[];
 if(q){for(const d of await M.dollus())if(plier(d.titre+' '+d.textes.map(t=>t.titre).join(' ')).includes(q))a.push(utility('dollu/lire/'+d.id,'library',d.titre,`Dollu · ${P(D.total(d),'page','pages')}`));
  for(const s of await M.salles())if(plier(s.titre).includes(q))a.push(utility('dollu/partages/'+s.id,'library',s.titre,'Distribution Qaṣâ’id'))}
 return[['Mes Dollu',a]]
}
inscrire('dollu',{nom:'Mes Dollu',onglet:'patrimoine',page,mount,cherche,garde:M.garde});
return{page,mount}
})(ajouter);
