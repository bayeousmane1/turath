/* Séance : les écrans de l'application. Composer la fiche d'une soirée, y rattacher le Khatm Kamil, le Dollu et la Distribution Qaṣâ'id,
   la partager par un seul lien ou un seul QR, puis dire en direct quelle étape est en cours. Une séance reçue s'ouvre avec son code,
   et reste lisible sans réseau. Tout texte saisi passe par esc(). Les gestes de ces écrans portent data-do ; ceux de la fiche partagée, data-sn. */
const FicheSeance=(inscrire=>{'use strict';
const C=SeanceCoeur,V=SeanceVues,M=SeanceMagasin,R=SeanceReseau,ic=V.ic,esc=V.esc,MOTS=V.FR;
const JOURS=[[1,'L','lundi'],[2,'M','mardi'],[3,'M','mercredi'],[4,'J','jeudi'],[5,'V','vendredi'],[6,'S','samedi'],[0,'D','dimanche']];
const OUVRE=[['','Rien de plus'],['k','Le Khatm Kamil'],['d','Le Dollu'],['q','La Distribution Qaṣâ’id']];
const RATTACHE={
 k:['un Khatm Kamil','Mes Kamils en ligne','Tu n’as pas encore de Kamil en ligne sur cet appareil.','kamil/nouveau','Créer le Kamil de cette séance','Il se rattachera tout seul, et tu reviendras ici.'],
 d:['un Dollu','Mes Dollu partagés','Aucun de tes Dollu n’est partagé pour l’instant : ouvre-le, puis touche « Partager QR / Lien ».','dollu','Ouvrir Mes Dollu','Partage-le, puis reviens ici : il se rattachera tout seul.'],
 q:['une distribution','Mes distributions en ligne','Tu n’as pas encore de distribution en ligne sur cet appareil.','dollu/partages','Ouvrir la Distribution Qaṣâ’id','Mets-la en ligne, puis reviens ici : elle se rattachera toute seule.']};
/* Quitter la fiche pour créer ce qui manque laisse un repère de courte durée : au retour, ce qui vient d'être créé se rattache tout seul
   à l'étape d'où l'on est parti. Le Khatm Kamil lit ce repère pour ramener ici dès que le Kamil est créé. */
const RETOUR='turath.seance.retour',RETOUR_MS=30*60000;
function repereRetour(){
 try{
  const r=JSON.parse(sessionStorage.getItem(RETOUR)),depuis=r?Date.now()-r.t:-1;
  return r&&C.repere(r.id)&&C.repere(r.e)&&RATTACHE[r.k]&&Array.isArray(r.avant)&&depuis>=0&&depuis<RETOUR_MS?r:null
 }catch{return null}
}
const oublierRetour=()=>{try{sessionStorage.removeItem(RETOUR)}catch{}};
let tour=0,minuteur=0,ici=null,forme=null,miens={k:[],d:[],q:[]};
const corps=()=>$('#sn-corps');
function erreur(err){if(!(err instanceof Error)||err.name!=='Error')console.error(err);notice(err?.message||'Une erreur est survenue.')}
function dialogue(html){
 fermerDialogue();const d=document.createElement('dialog');d.id='sn-dialogue';d.className='sn-dialogue';
 d.innerHTML=html+`<button class="sn-fin sn-fermer" data-do="fermer">Fermer</button>`;document.body.append(d);d.showModal();pasF.prendre();return d
}
const fermerDialogue=()=>{const d=$('#sn-dialogue');if(d){d.remove();pasF.rendre()}};
// La touche Retour ferme la feuille, sans quitter l'écran.
const pasF=pasDeFeuille('seance',{get open(){return !!$('#sn-dialogue')},close(){$('#sn-dialogue')?.remove()}});
const aller=h=>{if(location.hash===h)mount('seance');else location.hash=h};
const tete=(titre,retour,droite='')=>`<div class="sn-tete"><a class="sn-rond" href="${retour}" aria-label="Retour">${ic('retour',22)}</a><h1>${esc(titre)}</h1>${droite}</div>`;
const copie=x=>JSON.parse(JSON.stringify(x));
const vus=n=>n>1?`${n} appareils ont ouvert la fiche`:n===1?'1 appareil a ouvert la fiche':'Personne n’a encore ouvert la fiche';

/* Ce que cet appareil a en ligne : ses Kamils, ses Dollu partagés, ses distributions.
   Un Kamil lancé « sans Internet » vit sur le Wi-Fi de l'appareil : le lien de la séance ne pourrait pas l'ouvrir, il n'est donc pas proposé. */
async function lesMiens(){
 const o={k:[],d:[],q:[]};
 try{o.k=(JSON.parse(localStorage.getItem('turath.kamil.1'))?.liste||[]).filter(x=>C.code(x.c)&&x.net==='web'&&x.K&&!x.K.z&&!x.fini).map(x=>({c:x.c,t:String(x.K.t||x.c)}))}catch{}
 if(typeof DolluMagasin==='object')try{
  o.d=(await DolluMagasin.dollus()).filter(d=>C.code(d.partage?.code)).map(d=>({c:d.partage.code,t:d.titre,id:d.id}));
  o.q=(await DolluMagasin.salles()).filter(s=>C.code(s.code)).map(s=>({c:s.code,t:s.titre,id:s.id}));
 }catch{}
 return o
}
/* Où mène une étape : chez soi, l'écran de l'organisateur ; ailleurs, la vue des invités (le Kamil des autres s'ouvre dans le navigateur). */
function ouvrir(k,c){
 const y=miens[k].find(z=>z.c===c);
 if(k==='k')return y?'#kamil/'+c:R.page('k',c);
 return y?(k==='d'?'#dollu/lire/':'#dollu/partages/')+y.id:present('dollu')?'#dollu/salle/'+c:R.page(k,c)
}
const etatVu=()=>ici?.x?{c:ici.x.c,v:ici.x.v,cur:ici.x.cur,f:ici.x.f}:ici?.E||null;

/* ── L'accueil : mes séances, celles que j'ai reçues, en ouvrir une ── */
function pastille(q){
 if(!q)return `<span class="sn-date sn-sans">${ic('agenda',22)}</span>`;
 const d=new Date(q.jour+'T12:00:00'),dire=o=>new Intl.DateTimeFormat('fr-FR',o).format(d).replace('.','');
 return q.sorte==='semaine'?`<span class="sn-date"><b>${esc(dire({weekday:'short'}))}</b><small>hebdo</small></span>`:`<span class="sn-date"><b>${d.getDate()}</b><small>${esc(dire({month:'short'}))}</small></span>`
}
// L'étape en cours, telle que l'accueil l'annonce : jusqu'à douze heures après le dernier geste. Une étape oubliée ne reste pas affichée toute la semaine.
const vive=(x,t)=>t-x.maj<432e5?C.encours(x.f,x.cur,t):-1;
function carte(h,x,note,t){
 const f=x.f,q=C.quand(f,t),i=vive(x,t),sous=[C.direQuand(f,t,'fr',MOTS),f.g].filter(Boolean).join(' · '),vif=i>=0||q?.aujourdhui;
 const etat=i>=0?'En ce moment : '+f.e[i].t:q?.aujourdhui?'Aujourd’hui':note;
 return `<a class="sn-carte" href="${h}">${pastille(q)}<span class="sn-c-nom"><strong dir="auto">${esc(f.t)}</strong>${sous?`<small>${esc(sous)}</small>`:''}${etat?`<em${vif?' class="sn-vif"':''}>${esc(etat)}</em>`:''}</span>${ic('fleche',18)}</a>`
}
async function accueil(){
 const l=M.miennes(),r=M.recues(),t=Date.now();
 corps().innerHTML=tete('Séance','#home',`<a class="sn-rond" href="#seance/nouvelle" aria-label="Préparer une séance">${ic('plus',22)}</a>`)
  +`<section class="sn-une">${V.ETOILE}<p class="sn-puce">Une soirée, un seul lien</p><h2>Tout le programme sur une seule fiche</h2>
   <p>Le Khatm Kamil, le Dollu et la Distribution Qaṣâ’id d’une même soirée, dans l’ordre. Un seul QR Code à l’entrée ou sur WhatsApp suffit pour tout le monde.</p>
   <a class="sn-or" href="#seance/nouvelle">${ic('plus',20)}<span>Préparer une séance</span></a></section>`
  +(l.length?`<h2 class="sn-rubrique">Mes séances</h2><div class="sn-liste" id="sn-miennes">${l.map(x=>carte('#seance/'+x.id,x,x.c?'':'Pas encore partagée',t)).join('')}</div>`:'')
  +(r.length?`<h2 class="sn-rubrique">Séances reçues</h2><div class="sn-liste" id="sn-recues">${r.map(x=>carte('#seance/voir/'+x.c,x,'',t)).join('')}</div>`:'')
  +`<h2 class="sn-rubrique" id="sn-ouvre-t">Ouvrir une séance reçue</h2><form class="sn-ouvre" data-form="ouvrir" aria-labelledby="sn-ouvre-t"><input name="c" maxlength="160" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code ou lien de la séance" placeholder="Code de 6 signes, ou lien"><button class="sn-contour">Ouvrir ${ic('fleche',17)}</button></form>`
}

/* ── Écrire ou modifier une fiche ── */
/* Un brouillon relu du stockage est remis d'aplomb : rien de ce qui s'y trouve ne peut casser le formulaire. */
function redresser(b){
 const s=v=>typeof v==='string'?v:'',f=b.f,e=f.e.filter(y=>y&&typeof y==='object'&&C.repere(y.id)).slice(0,C.MAX_ETAPES).map(y=>({id:y.id,t:s(y.t),h:s(y.h),k:OUVRE.some(([k])=>k===y.k)?y.k:'',c:C.code(y.c)?y.c:''}));
 return{id:b.id,quand:['date','semaine','sans'].includes(b.quand)?b.quand:'date',f:{t:s(f.t),g:s(f.g),l:s(f.l),n:s(f.n),d:s(f.d),j:Number.isInteger(f.j)&&f.j>=0&&f.j<=6?f.j:-1,h:s(f.h),e:e.length?e:C.neuve().e}}
}
const zoneQuand=()=>{const f=forme.f;
 return(forme.quand==='date'?`<label class="sn-champ"><span>Date</span><input type="date" name="d" value="${esc(f.d)}" max="2099-12-31"></label>`
  :forme.quand==='semaine'?`<div class="sn-champ"><span id="sn-j">Jour de la semaine</span><div class="sn-jours" role="group" aria-labelledby="sn-j">${JOURS.map(([n,c,nom])=>`<button type="button" class="sn-jour" data-do="jour" data-j="${n}" aria-pressed="${f.j===n}" aria-label="${nom}">${c}</button>`).join('')}</div></div>`:'')
  +(forme.quand==='sans'?'':`<label class="sn-champ"><span>Heure <i>facultatif</i></span><input type="time" name="h" value="${esc(f.h)}"></label>`)};
const pas=(x,i,l)=>`<li class="sn-pa" data-id="${x.id}"><div class="sn-pa-tete"><span class="sn-pa-n" aria-hidden="true">${i+1}</span><input class="sn-pa-t" name="t-${x.id}" maxlength="60" dir="auto" autocomplete="off" aria-label="Nom de l’étape ${i+1}" value="${esc(x.t)}" placeholder="Nom de l’étape">
  <span class="sn-pa-outils"><button type="button" class="sn-outil" data-do="pas-haut" aria-label="Monter l’étape ${i+1}"${i?'':' disabled'}>${ic('haut',20)}</button><button type="button" class="sn-outil" data-do="pas-bas" aria-label="Descendre l’étape ${i+1}"${i<l.length-1?'':' disabled'}>${ic('bas',20)}</button><button type="button" class="sn-outil" data-do="pas-retire" aria-label="Retirer l’étape ${i+1}"${l.length>1?'':' disabled'}>${ic('croix',20)}</button></span></div>
  <div class="sn-pa-bas"><label class="sn-mini"><span>Cette étape ouvre</span><select name="k-${x.id}">${OUVRE.map(([k,t])=>`<option value="${k}"${x.k===k?' selected':''}>${t}</option>`).join('')}</select></label>
   <label class="sn-mini sn-mini-h"><span>Heure</span><input type="time" name="h-${x.id}" value="${esc(x.h)}"></label></div></li>`;
function peindreForme(){
 const f=forme.f,neuf=!forme.id;
 corps().innerHTML=tete(neuf?'Nouvelle séance':'Modifier la séance',neuf?'#seance':'#seance/'+forme.id)+`<form class="sn-forme" data-form="fiche" novalidate>
  <section class="sn-bloc"><h2>L’essentiel</h2>
   <label class="sn-champ"><span>Nom de la séance</span><input name="t" maxlength="60" dir="auto" autocomplete="off" value="${esc(f.t)}" placeholder="Veillée du jeudi"></label>
   <label class="sn-champ"><span>Groupe ou dahira <i>facultatif</i></span><input name="g" maxlength="60" dir="auto" autocomplete="off" value="${esc(f.g)}"></label>
   <label class="sn-champ"><span>Lieu <i>facultatif</i></span><input name="l" maxlength="80" dir="auto" autocomplete="off" value="${esc(f.l)}"></label>
   <div class="sn-champ"><span id="sn-q">Quand ?</span><div class="sn-pastilles" role="group" aria-labelledby="sn-q">${[['date','Une date'],['semaine','Chaque semaine'],['sans','Sans date']].map(([k,t])=>`<button type="button" class="sn-pastille" data-do="quand" data-k="${k}" aria-pressed="${forme.quand===k}">${t}</button>`).join('')}</div></div>
   <div id="sn-quand" class="sn-quand">${zoneQuand()}</div>
   <label class="sn-champ"><span>Mot d’accueil <i>facultatif</i></span><textarea name="n" maxlength="240" rows="2" dir="auto">${esc(f.n)}</textarea></label>
  </section>
  <section class="sn-bloc"><h2>Le programme</h2><p class="sn-aide">Dans l’ordre de la soirée. Le Kamil et le Dollu se rattachent juste après, d’un appui.</p>
   <ol class="sn-pas" id="sn-pas">${f.e.map(pas).join('')}</ol>
   <button type="button" class="sn-contour sn-large" data-do="pas-ajoute"${f.e.length<C.MAX_ETAPES?'':' disabled'}>${ic('plus',19)}<span>Ajouter une étape</span></button>
  </section>
  <p class="sn-faute" id="sn-faute" role="alert" hidden></p>
  <button class="sn-or sn-large">${ic('coche',20)}<span>${neuf?'Enregistrer la séance':'Enregistrer les changements'}</span></button>
  <button type="button" class="sn-fin sn-large" data-do="vider">${neuf?'Tout effacer et recommencer':'Annuler mes changements'}</button>
 </form>`
}
function formulaire(x){
 const b=M.brouillon(),id=x?x.id:'';
 forme=b&&b.id===id?redresser(b):{id,quand:x?(x.f.d?'date':x.f.j>=0?'semaine':'sans'):'date',f:x?copie(x.f):C.neuve()};
 peindreForme();return Promise.resolve()
}
/* Ce qui est écrit passe dans le brouillon à chaque frappe : un changement d'écran ou d'affichage ne fait rien perdre. */
function relever(){
 const z=$('.sn-forme');if(!z||!forme)return;
 const f=forme.f,v=n=>z.elements[n]?z.elements[n].value:null;
 for(const n of['t','g','l','n','d','h']){const x=v(n);if(x!==null)f[n]=x}
 for(const y of f.e){
  const t=v('t-'+y.id),k=v('k-'+y.id),h=v('h-'+y.id);
  if(t!==null)y.t=t;if(h!==null)y.h=h;
  // Une étape qui change de nature ne garde pas le code de l'ancienne.
  if(k!==null&&k!==y.k){y.k=k;y.c=''}
 }
 M.garderBrouillon(forme)
}
function repeindrePas(viser){
 $('#sn-pas').innerHTML=forme.f.e.map(pas).join('');
 const b=$('[data-do="pas-ajoute"]');if(b)b.disabled=forme.f.e.length>=C.MAX_ETAPES;
 M.garderBrouillon(forme);
 if(viser)$(viser)?.focus({preventScroll:true})
}
function faute(m,champ){
 const z=$('#sn-faute');z.textContent=m;z.hidden=false;
 const c=champ&&$('.sn-forme').elements[champ];
 if(c){c.focus({preventScroll:true});c.scrollIntoView({block:'center'})}else z.scrollIntoView({block:'center'})
}

/* ── Ma séance : la fiche telle que tous la voient, puis ce que seul l'organisateur peut faire ── */
function peindreMienne(){
 const x=ici.x,t=Date.now(),f=x.f,i=C.rang(f,x.cur),suite=C.suivante(f,x.cur),b=C.briques(f),vides=b.filter(y=>!y.c).length,ag=C.quand(f,t)&&(x.c||R.natif());
 corps().innerHTML=tete('Séance','#seance',x.c?`<a class="sn-rond" href="#seance/${x.id}/qr" aria-label="Afficher le QR Code en grand">${ic('qr',22)}</a>`:'')
  +(x.c?'':`<section class="sn-avis"><strong>Cette séance n’est pas encore partagée</strong><p>Crée son lien : tout le monde l’ouvrira d’un QR Code ou d’un message, sans application ni compte.</p>${vides?`<p class="sn-avant">${vides>1?vides+' étapes n’ouvrent encore rien':'Une étape n’ouvre encore rien'} : les invités y liront « ${MOTS.bientot} ». Tu peux rattacher avant ou après le partage, le lien ne changera pas.</p>`:''}<button class="sn-or sn-large" data-do="publier">${ic('partager',20)}<span>Créer le lien et le QR Code</span></button></section>`)
  +(x.sale?`<p class="sn-alerte" role="status">Tes derniers changements ne sont pas encore envoyés. <button class="sn-lienb" data-do="renvoyer">Réessayer</button></p>`:'')
  +V.fiche({c:x.c,v:x.v,cur:x.cur,f},{mots:MOTS,maintenant:t,ouvrir,chef:!!x.c})
  +(x.c?`<section class="sn-bloc" id="sn-regie"><h2>En direct</h2><p class="sn-aide">${i<0?'Dis à tous quelle étape commence : elle s’affiche chez chacun en quelques secondes.':'Tout le monde voit l’étape en cours. Touche un numéro du programme pour y aller directement.'}</p>
    ${suite?`<button class="sn-or sn-large" data-do="ici" data-id="${suite}">${ic('fleche',20)}<span dir="auto">${i<0?'Commencer : ':'Passer à : '}${esc(f.e[C.rang(f,suite)].t)}</span></button>`:`<button class="sn-or sn-large" data-do="ici" data-id="">${ic('coche',20)}<span>Terminer la séance</span></button>`}
    ${i>=0&&suite?`<button class="sn-fin sn-large" data-do="ici" data-id="">Plus rien en cours</button>`:''}
    <p class="sn-vus" id="sn-vus">${vus(x.vus)}</p></section>`:'')
  +(b.length?`<section class="sn-bloc" id="sn-liens"><h2>Ce que la séance ouvre</h2>${b.map(y=>{const m=y.c&&miens[y.k].find(z=>z.c===y.c);
    return `<div class="sn-lie${y.c?'':' sn-vide'}">${ic(y.k,22)}<span><strong dir="auto">${esc(y.t)}</strong><small dir="auto">${y.c?esc((m?m.t+' · ':'')+y.c):'Rien n’est encore rattaché'}</small></span><button class="${y.c?'sn-fin':'sn-contour'}" data-do="rattacher" data-id="${y.id}">${y.c?'Changer':'Rattacher'}</button></div>`}).join('')}</section>`:'')
  +(x.c?`<section class="sn-bloc" id="sn-inviter"><h2>Inviter</h2><div class="sn-deux"><button class="sn-contour" data-do="partager">${ic('partager',19)}<span>Envoyer l’invitation</span></button><button class="sn-contour" data-do="copier">${ic('copier',19)}<span>Copier le lien</span></button></div>
    <p class="sn-code" aria-label="Code de la séance">${esc(x.c)}</p></section>`:'')
  +`<section class="sn-bloc"><h2>La fiche</h2><div class="sn-deux"><a class="sn-contour" href="#seance/${x.id}/modifier">${ic('crayon',19)}<span>Modifier</span></a>${ag?`<button class="sn-contour" data-do="agenda">${ic('agenda',19)}<span>${MOTS.agenda}</span></button>`:''}</div>
    <button class="sn-fin sn-rouge sn-large" data-do="supprimer">${ic('corbeille',18)} ${x.c?'Arrêter le partage et supprimer':'Supprimer cette séance'}</button></section>`
}
/* Ce que le serveur vient de répondre : l'état entier, ou seulement « rien n'a changé » et le nombre d'appareils. */
function recevoir(r,envoi){
 const x=ici.x,avant=JSON.stringify([x.f,x.cur,x.sale,x.c]);
 // Ce que l'organisateur a changé pendant l'échange reste à envoyer : sa fiche n'est pas écrasée par une réponse plus ancienne.
 const intact=envoi?JSON.stringify(x.f)===envoi:!x.sale;
 if(envoi&&intact&&r.f)x.sale=false;
 if(intact&&r.f){const f=C.fiche(r.f);if(f)x.f=f}
 if(typeof r.cur==='string')x.cur=C.rang(x.f,r.cur)>=0?r.cur:'';
 if(typeof r.v==='number')x.v=r.v;
 if(typeof r.vus==='number')x.vus=r.vus;
 ici.x=M.sauver(x);
 if(JSON.stringify([ici.x.f,ici.x.cur,ici.x.sale,ici.x.c])!==avant)peindreMienne();else{const z=$('#sn-vus');if(z)z.textContent=vus(ici.x.vus)}
}
async function synchroniser(){
 const moi=tour,x=ici?.x;if(!x||!x.c)return;
 clearTimeout(minuteur);
 const envoi=x.sale?JSON.stringify(x.f):'';
 const r=envoi?await R.appel('set',{c:x.c,admin:x.admin,f:x.f}):await R.appel('get',{c:x.c,admin:x.admin,v:x.v});
 if(moi!==tour)return;
 if(r.e==='gone'){
  // La fiche en ligne a disparu (effacée après une très longue absence) : la séance reste ici, prête à être partagée de nouveau.
  const z=ici.x;z.c='';z.v=0;z.cur='';z.sale=false;z.vus=0;ici.x=M.sauver(z);peindreMienne();notice('Le lien de cette séance n’existe plus. Tu peux la partager de nouveau.');return
 }
 if(!r.e)recevoir(r,envoi);
 minuteur=setTimeout(synchroniser,document.hidden?90000:20000)
}
/* Au retour d'un détour : un seul nouveau venu se rattache à l'étape ; s'il y en a plusieurs, la feuille les propose. */
function reprendre(){
 const x=ici.x,r=repereRetour();if(!r||r.id!==x.id)return null;
 oublierRetour();
 const y=x.f.e.find(z=>z.id===r.e&&z.k===r.k),neufs=y?miens[r.k].filter(m=>!r.avant.includes(m.c)):[];
 if(neufs.length>1)return()=>feuilleRattache(y);
 if(neufs.length!==1||y.c===neufs[0].c)return null;
 y.c=neufs[0].c;x.sale=!!x.c;ici.x=M.sauver(x);
 return()=>notice(`« ${neufs[0].t} » est rattaché à l’étape « ${y.t} ».`)
}
async function mienne(x){
 const moi=tour;miens=await lesMiens();if(moi!==tour)return;
 ici={x};const suite=reprendre();peindreMienne();suite?.();
 if(ici.x.c){document.addEventListener('visibilitychange',revenir);await synchroniser()}
}
function grandQR(x){
 if(!x.c){location.replace('#seance/'+x.id);return Promise.resolve()}
 const l=R.lien(x.c);
 corps().innerHTML=`<div class="sn-qr-page"><a class="sn-rond sn-qr-retour" href="#seance/${x.id}" aria-label="Fermer le QR Code">${ic('croix',22)}</a><p class="sn-qr-puce">${esc(MOTS.seance)}${x.f.g?' · <span dir="auto">'+esc(x.f.g)+'</span>':''}</p><h1 dir="auto">${esc(x.f.t)}</h1>
  <div class="sn-qr">${KamilQR.svg(l,'QR Code de la séance')}</div><p class="sn-qr-dit">Scannez avec l’appareil photo : le programme, le Kamil et le Dollu s’ouvrent. Sans application, sans compte.</p>
  <p class="sn-code">${esc(x.c)}</p><p class="sn-lien">${esc(l.split('//')[1])}</p></div>`;
 R.veille(true);return Promise.resolve()
}

/* ── Une séance reçue : la même fiche, mise à jour toute seule, gardée pour être relue sans réseau ── */
function peindreRecue(){
 const z=ici,t=Date.now(),o={mots:MOTS,maintenant:t,ouvrir,chef:false};
 corps().innerHTML=tete('Séance','#seance')+(z.E?(z.panne?`<p class="sn-alerte" role="status">Réseau coupé ou lent : voici la dernière version reçue.</p>`:'')+V.fiche(z.E,o)+V.gestes(z.E,o)+`<button class="sn-fin sn-large sn-oubli" data-do="oublier">Retirer de mes séances reçues</button>`
  :z.fini?`<div class="sn-rien"><h2>Cette séance n’existe plus</h2><p>Son organisateur l’a supprimée, ou le code est faux.</p><a class="sn-contour" href="#seance">Retour aux séances</a></div>`
  :z.panne?`<div class="sn-rien"><h2>Pas encore de réponse</h2><p>Réseau coupé ou lent, ou beaucoup de monde en ce moment. La séance s’ouvrira toute seule.</p><button class="sn-contour" data-do="reessayer">Réessayer</button></div>`
  :`<p class="sn-attend">Ouverture…</p>`)
}
async function suivre(){
 const moi=tour,z=ici;if(!z||!z.c)return;
 clearTimeout(minuteur);
 const r=await R.appel('get',z.frais?{c:z.c,dev:M.appareil(),v:z.E.v}:{c:z.c,dev:M.appareil()});
 if(moi!==tour)return;
 if(r.e==='gone'){try{M.oublier(z.c)}catch{}z.E=null;z.fini=true;peindreRecue();return}
 if(r.e){if(!z.panne){z.panne=true;peindreRecue()}}
 else{
  const f=r.f&&C.fiche(r.f),etait=z.panne;z.panne=false;
  if(f){z.E={c:z.c,v:r.v,cur:C.rang(f,r.cur)>=0?r.cur:'',f};z.frais=true;M.noter(z.E);peindreRecue()}
  else if(etait)peindreRecue()
 }
 minuteur=setTimeout(suivre,document.hidden?90000:15000)
}
async function recue(c){
 const moi=tour,mien=M.parCode(c);
 if(mien){location.replace('#seance/'+mien.id);return}
 miens=await lesMiens();if(moi!==tour)return;
 const garde=M.recu(c);
 ici={c,E:garde?{c,v:garde.v,cur:garde.cur,f:garde.f}:null,frais:false,panne:false,fini:false};
 peindreRecue();document.addEventListener('visibilitychange',revenir);
 await suivre()
}
const revenir=()=>{if(document.hidden||!ici)return;(ici.x?synchroniser():suivre()).catch(erreur)};

/* ── Rattacher un Kamil, un Dollu ou une distribution à une étape ── */
function feuilleRattache(y){
 const [quoi,titre,rien,,aller,promesse]=RATTACHE[y.k],l=miens[y.k];
 dialogue(`<h2>Rattacher ${quoi}</h2><p>Étape « <span dir="auto">${esc(y.t)}</span> ». Les invités l’ouvriront d’un appui, depuis la fiche.</p>
  <h3>${titre}</h3>${l.length?`<div class="sn-choix">${l.map(m=>`<button class="sn-contour" data-do="choisir" data-id="${y.id}" data-c="${m.c}" aria-pressed="${m.c===y.c}"><span dir="auto">${esc(m.t)}</span><small>${m.c}</small></button>`).join('')}</div>`:`<p class="sn-aide">${rien}</p>`}
  <button class="sn-lienb" data-do="partir" data-id="${y.id}">${aller} ${ic('fleche',16)}</button><p class="sn-aide sn-promesse">${promesse}</p>
  <h3 id="sn-code-t">Ou avec son code</h3><form class="sn-ouvre" data-form="code" data-id="${y.id}" aria-labelledby="sn-code-t"><input name="c" maxlength="160" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code ou lien à rattacher" placeholder="Code de 6 signes, ou lien"><button class="sn-contour">Rattacher</button></form>
  ${y.c?`<button class="sn-fin sn-rouge sn-large" data-do="choisir" data-id="${y.id}" data-c="">Ne plus rien rattacher à cette étape</button>`:''}`)
}
async function rattacher(id,c){
 const x=ici?.x,y=x&&x.f.e.find(z=>z.id===id);if(!y||!y.k)return;
 y.c=c;x.sale=!!x.c;ici.x=M.sauver(x);fermerDialogue();peindreMienne();
 notice(c?'C’est rattaché : la fiche l’ouvre désormais.':'Cette étape n’ouvre plus rien.');
 if(x.c)await synchroniser()
}

const GESTES={
 fermer:fermerDialogue,
 quand(b){relever();forme.quand=b.dataset.k;if(forme.quand!=='date')forme.f.d='';if(forme.quand!=='semaine')forme.f.j=-1;if(forme.quand==='sans')forme.f.h='';
  for(const p of document.querySelectorAll('.sn-pastille'))p.setAttribute('aria-pressed',String(p===b));$('#sn-quand').innerHTML=zoneQuand();M.garderBrouillon(forme)},
 jour(b){relever();forme.f.j=+b.dataset.j;for(const p of document.querySelectorAll('.sn-jour'))p.setAttribute('aria-pressed',String(p===b));M.garderBrouillon(forme)},
 'pas-ajoute'(){relever();if(forme.f.e.length>=C.MAX_ETAPES)return;const y={id:C.hasard(8),t:'',h:'',k:'',c:''};forme.f.e.push(y);repeindrePas(`[name="t-${y.id}"]`)},
 'pas-retire'(b){relever();const id=b.closest('.sn-pa').dataset.id;if(forme.f.e.length<2)return;forme.f.e=forme.f.e.filter(y=>y.id!==id);repeindrePas('[data-do="pas-ajoute"]')},
 'pas-haut'(b){deplacer(b,-1)},'pas-bas'(b){deplacer(b,1)},
 vider(){M.jeterBrouillon();const x=forme.id&&M.une(forme.id);forme=null;formulaire(x||null);scrollTo(0,0);notice(x?'Tes changements sont annulés.':'C’est effacé.')},
 async publier(b){
  const moi=tour,id=ici.x.id;b.disabled=true;b.lastElementChild.textContent='Création du lien…';
  const r=await R.appel('new',{admin:ici.x.admin,f:ici.x.f});
  if(r.e||!C.code(r.c)){if(moi===tour){b.disabled=false;b.lastElementChild.textContent='Créer le lien et le QR Code';notice(R.dire(r.e))}return}
  // Le lien est gardé même si l'écran a changé entre-temps ; une fiche retouchée pendant l'échange sera renvoyée.
  const x=M.une(id);if(!x)return;
  x.c=r.c;x.v=+r.v||1;x.cur='';x.vus=0;x.sale=JSON.stringify(x.f)!==JSON.stringify(C.fiche(r.f));const garde=M.sauver(x);
  if(moi!==tour)return;
  ici.x=garde;peindreMienne();
  document.addEventListener('visibilitychange',revenir);minuteur=setTimeout(synchroniser,garde.sale?0:20000);
  feuillePartage()
 },
 async ici(b){
  const moi=tour,x=ici?.x;if(!x||!x.c)return;
  const id=b.dataset.id,avant=x.cur;if(id===avant)return;
  x.cur=id;peindreMienne();
  const r=await R.appel('cur',{c:x.c,admin:x.admin,id});
  if(moi!==tour)return;
  if(r.e){ici.x.cur=avant;peindreMienne();notice(R.dire(r.e));return}
  recevoir(r);
  const f=ici.x.f,i=C.rang(f,ici.x.cur);notice(i<0?'Plus rien n’est en cours.':'En ce moment : '+f.e[i].t)
 },
 renvoyer(){return synchroniser()},
 reessayer(){ici.panne=false;peindreRecue();return suivre()},
 rattacher(b){const y=ici?.x?.f.e.find(z=>z.id===b.dataset.id);if(y)feuilleRattache(y)},
 partir(b){
  const x=ici?.x,y=x&&x.f.e.find(z=>z.id===b.dataset.id);if(!y||!y.k)return;
  try{sessionStorage.setItem(RETOUR,JSON.stringify({id:x.id,e:y.id,k:y.k,t:Date.now(),n:x.f.t,avant:miens[y.k].map(m=>m.c)}))}catch{}
  fermerDialogue();location.hash='#'+RATTACHE[y.k][3]
 },
 choisir(b){return rattacher(b.dataset.id,b.dataset.c)},
 async partager(){
  const E=etatVu();if(!E||!E.c)return;
  const t=C.invitation(E.f,R.lien(E.c),C.direQuand(E.f,Date.now(),'fr',MOTS));
  if(R.natif())await R.partager(t);else await partager(t,E.f.t)
 },
 async copier(){const E=etatVu();if(!E||!E.c)return;await R.copier(R.lien(E.c));notice('Lien copié.')},
 async agenda(){
  const E=etatVu(),t=Date.now(),r=E&&C.rendezvous(E.f,t);if(!r)return;
  if(R.natif()){const o=await R.agenda(r,E.c||'');if(!o.ok)notice(R.dire(o.e))}
  else if(E.c)download('seance.ics',C.agenda(E.f,E.c,R.lien(E.c),t),'text/calendar')
 },
 supprimer(){const x=ici.x;dialogue(`<h2>Supprimer « <span dir="auto">${esc(x.f.t)}</span> » ?</h2><p>${x.c?'Son lien et son QR Code ne marcheront plus. ':''}Le Kamil, le Dollu et la distribution rattachés ne sont pas touchés.</p><button class="sn-or sn-danger sn-large" data-do="supprimer-oui">${x.c?'Arrêter le partage et supprimer':'Supprimer la séance'}</button>`)},
 async 'supprimer-oui'(b){
  const moi=tour,x=ici.x;b.disabled=true;
  if(x.c){const r=await R.appel('close',{c:x.c,admin:x.admin});if(r.e&&r.e!=='gone'){if(moi===tour){b.disabled=false;notice(r.e==='reseau'?'Pas de connexion : la fiche en ligne ne peut pas être effacée maintenant.':R.dire(r.e))}return}}
  M.oter(x.id);if(moi!==tour)return;
  fermerDialogue();notice('La séance est supprimée.');aller('#seance')
 },
 oublier(){const c=ici?.c;if(!c)return;M.oublier(c);notice('Elle n’est plus dans tes séances reçues.');aller('#seance')}
};
function deplacer(b,sens){
 relever();const l=forme.f.e,id=b.closest('.sn-pa').dataset.id,i=l.findIndex(y=>y.id===id),j=i+sens;
 if(i<0||j<0||j>=l.length)return;
 [l[i],l[j]]=[l[j],l[i]];
 // Le bouton touché suit son étape ; s'il s'éteint au bord, l'autre sens prend le relais.
 repeindrePas();const c=`.sn-pa[data-id="${id}"] `,vise=$(c+`[data-do="${b.dataset.do}"]:not([disabled])`)||$(c+'.sn-outil:not([disabled])');vise?.focus({preventScroll:true})
}
function feuillePartage(){
 const x=ici.x,l=R.lien(x.c);
 dialogue(`<h2 dir="auto">${esc(x.f.t)}</h2><p>Un seul lien pour toute la soirée. Chacun scanne ce code ou ouvre le lien : le programme s’affiche, sans application ni compte.</p>
  <div class="sn-qr">${KamilQR.svg(l,'QR Code de la séance')}</div><p class="sn-code" aria-label="Code de la séance">${esc(x.c)}</p><p class="sn-lien">${esc(l.split('//')[1])}</p>
  <div class="sn-deux"><button class="sn-or" data-do="partager">${ic('partager',19)}<span>Envoyer l’invitation</span></button><button class="sn-contour" data-do="copier">${ic('copier',19)}<span>Copier le lien</span></button></div>`)
}
const FORMULAIRES={
 ouvrir(f){const c=C.extraire(f.c.value);if(!c){notice('Ce code n’a pas la bonne forme : 6 lettres ou chiffres.');return}aller('#seance/voir/'+c)},
 code(f){
  const brut=f.c.value,c=C.extraire(brut),y=ici?.x?.f.e.find(z=>z.id===f.dataset.id);if(!y)return;
  if(!c){notice('Ce code n’a pas la bonne forme : 6 lettres ou chiffres.');return}
  // Un lien collé dit d'où il vient : celui d'une séance, ou d'une autre sorte que l'étape, ne se rattache pas.
  const vient=/\/s\/#/i.test(brut)?'s':/\/k\/#/i.test(brut)?'k':/\/d\/#/i.test(brut)?'d':'';
  if(vient==='s'){notice('C’est le lien d’une séance. Colle ici celui du Kamil ou du Dollu.');return}
  if(vient&&(vient==='k')!==(y.k==='k')){notice(y.k==='k'?'Ce lien n’est pas celui d’un Khatm Kamil.':'C’est le lien d’un Khatm Kamil : rattache-le à l’étape du Kamil.');return}
  return rattacher(y.id,c)
 },
 fiche(){
  relever();const z=forme.f,q=forme.quand;$('#sn-faute').hidden=true;
  if([...C.texte(z.t,60)].length<2){faute('Donne un nom à la séance.','t');return}
  if(q==='date'&&!z.d){faute('Choisis la date, ou touche « Sans date ».','d');return}
  if(q==='date'&&!C.date(z.d)){faute('Cette date n’est pas valable.','d');return}
  if(q==='semaine'&&z.j<0){faute('Choisis le jour de la semaine.');return}
  const vide=z.e.findIndex(y=>!C.texte(y.t,60));
  if(vide>=0){faute(`Donne un nom à l’étape ${vide+1}, ou retire-la.`,'t-'+z.e[vide].id);return}
  if([z.t,z.g,z.l,z.n,...z.e.map(y=>y.t)].some(C.lien)){faute('Pas de lien dans les textes : celui de la séance suffit.');return}
  const f=C.fiche({...z,d:q==='date'?z.d:'',j:q==='semaine'?z.j:-1,h:q==='sans'?'':z.h});
  if(!f){faute('Cette fiche n’a pas pu être enregistrée. Vérifie les heures.');return}
  const x=forme.id?M.une(forme.id):null;
  const neuf=x?{...x,f,cur:C.rang(f,x.cur)>=0?x.cur:'',sale:!!x.c}:{id:C.hasard(10),admin:C.secret(),c:'',f,cur:'',v:0,vus:0,sale:false};
  M.sauver(neuf);M.jeterBrouillon();forme=null;
  notice(x?'Changements enregistrés.':'Séance enregistrée.');aller('#seance/'+neuf.id)
 }
};
const dedans=x=>x.closest?.('#sn,#sn-dialogue');
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-do],[data-sn]');if(!b||!dedans(b))return;const g=GESTES[b.dataset.do||b.dataset.sn];if(g)Promise.resolve().then(()=>g(b)).catch(erreur)});
for(const quoi of['input','change'])document.addEventListener(quoi,e=>{if(forme&&e.target.closest?.('.sn-forme'))relever()});
document.addEventListener('submit',e=>{const f=e.target;if(!dedans(f)||!f.dataset.form)return;e.preventDefault();Promise.resolve().then(()=>FORMULAIRES[f.dataset.form](f)).catch(erreur)});

function page(){return'<section class="t-page sn" id="sn"><div id="sn-corps"><p class="sn-attend">Ouverture…</p></div></section>'}
function mount(p){
 ++tour;clearTimeout(minuteur);document.removeEventListener('visibilitychange',revenir);
 if(document.body.classList.contains('sn-seul'))R.veille(false);
 ici=null;
 if(p!=='seance'){fermerDialogue();forme=null;document.body.classList.remove('sn-seul');return}
 const [,a='',b='']=location.hash.slice(1).split('/'),x=a!=='nouvelle'&&C.repere(a)?M.une(a):null;
 fermerDialogue();document.body.classList.toggle('sn-seul',!!x&&b==='qr');
 if(!(a==='nouvelle'||x&&b==='modifier'))forme=null;
 (a==='nouvelle'?formulaire(null):a==='voir'&&C.code(b)?recue(b):x?(b==='modifier'?formulaire(x):b==='qr'?grandQR(x):mienne(x)):a?Promise.resolve(location.replace('#seance')):accueil()).catch(erreur)
}
/* Tout en haut de l'accueil de l'application : la séance du jour ou celle qui est en cours, s'il y en a une. */
function raccourci(){
 const t=Date.now(),l=[...M.miennes().map(x=>['#seance/'+x.id,x]),...M.recues().map(x=>['#seance/voir/'+x.c,x])].filter(([,x])=>vive(x,t)>=0||C.quand(x.f,t)?.aujourdhui);
 if(!l.length)return'';
 const [h,x]=l.find(([,y])=>vive(y,t)>=0)||l[0],i=vive(x,t);
 return `<a class="sn-raccourci" href="${h}">${pastille(C.quand(x.f,t))}<span class="sn-c-nom"><strong dir="auto">${esc(x.f.t)}</strong><small dir="auto">${esc(i>=0?'En ce moment : '+x.f.e[i].t:'Séance d’aujourd’hui'+(x.f.h?' · '+x.f.h:''))}</small></span>${ic('fleche',18)}</a>`
}
const plier=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function cherche(mots){
 const q=plier(mots).trim(),a=[],t=Date.now();
 if(q)for(const [h,x] of[...M.miennes().map(x=>['seance/'+x.id,x]),...M.recues().map(x=>['seance/voir/'+x.c,x])])
  if(plier([x.f.t,x.f.g,x.f.l,...x.f.e.map(y=>y.t)].join(' ')).includes(q))a.push(utility(h,'seance',x.f.t,['Séance',C.direQuand(x.f,t,'fr',MOTS)].filter(Boolean).join(' · ')));
 return[['Séances',a]]
}
inscrire('seance',{nom:'Séances',page,mount,cherche,aujourdhui:raccourci,garde:M.garde});
return{page,mount}
})(ajouter);
