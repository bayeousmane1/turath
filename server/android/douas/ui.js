/* Carnet de douas, dans l'application : les intentions de la personne, écrites avec ses mots, rangées par moment.
   Tout reste sur l'appareil : pas de compte, pas d'envoi, rien dans Tawfeex ni dans la recherche générale.
   Un code peut fermer le carnet ; il est alors chiffré, et personne d'autre ne peut l'ouvrir ni retrouver ce code. */
const Douas=(()=>{
'use strict';
const C=DouasCoeur,K=DouasCoffre;
const rangement={lire:k=>{try{return localStorage.getItem(k)}catch{return null}},ecrire:(k,v)=>localStorage.setItem(k,v),oter:k=>{try{localStorage.removeItem(k)}catch{}}};
const P=K.porte(rangement);
const page=()=>$('#do-page');
const pl=C.pl;

/* ---- Les signes ---- */
const trait=d=>`fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}`;
const SIGNES={
 cadenas:trait('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>'),
 ouvert:trait('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7M12 14.5v2.5"/>'),
 plus:trait('<path d="M12 5v14M5 12h14"/>'),
 croix:trait('<path d="M6 6l12 12M18 6L6 18"/>'),
 coche:trait('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
 crayon:trait('<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/><path d="M14 7l3 3"/>'),
 corbeille:trait('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10 11v5M14 11v5"/>'),
 haut:trait('<path d="M6 14.5l6-6 6 6"/>'),
 bas:trait('<path d="M6 9.5l6 6 6-6"/>'),
 recul:trait('<path d="M14.5 6l-6 6 6 6"/>'),
 avance:trait('<path d="M9.5 6l6 6-6 6"/>'),
 reglages:trait('<path d="M4 7h8.5M17.5 7H20M4 17h2.500M11.500 17H20"/><circle cx="15" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>'),
 cloche:trait('<path d="M6.5 16.5v-5a5.500 5.500 0 0 1 11 0v5l1.500 2H5zM10 20.500a2.200 2.200 0 0 0 4 0"/>'),
 agenda:trait('<rect x="4" y="5.500" width="16" height="15" rx="2.500"/><path d="M8 3.500v4M16 3.500v4M4 10.500h16"/>'),
 livre:trait('<path d="M12 6.500C9.500 4.800 6 4.800 3.500 5.700v12.500c2.500-.9 6-.9 8.500.8 2.500-1.700 6-1.700 8.500-.8V5.700C18 4.800 14.500 4.800 12 6.500zM12 6.500V19"/>'),
 lune:trait('<path d="M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700z"/>'),
 aube:trait('<path d="M3.500 18.500h17M6.500 18.500a5.500 5.500 0 0 1 11 0M12 5v3M4.800 9.800l2 2M19.200 9.800l-2 2"/>'),
 arche:trait('<path d="M5 20.500V12c0-3.500 3.500-5 7-8.500 3.500 3.500 7 5 7 8.500v8.500M3 20.500h18"/>'),
 coeur:trait('<path d="M12 19.500s-7-4.300-7-9.300A3.900 3.900 0 0 1 12 8a3.900 3.900 0 0 1 7 2.200c0 5-7 9.300-7 9.300z"/>'),
 confier:trait('<path d="M4.500 12.500l14-7-5 14.500-2.500-6z"/><path d="M11 14l7.500-8.500"/>'),
 ranger:trait('<path d="M4 5.500h16v4H4zM5.500 9.500v9.500h13V9.500M10 13.500h4"/>'),
 reprendre:trait('<path d="M5 12a7 7 0 1 0 2.300-5.200M5 4.500v4h4"/>'),
 loupe:trait('<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5 5"/>'),
 oeil:trait('<path d="M2.500 12s3.500-6.500 9.500-6.500S21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
 etoile:trait('<path d="M12 3.500l2.300 5.300 5.700.5-4.300 3.800 1.300 5.600-5-3-5 3 1.300-5.600L4 9.300l5.700-.5z"/>')
};
const signe=(nom,t=22)=>`<svg class="do-s" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true" ${SIGNES[nom]}</svg>`;
const touche=(op,dedans,classe='',plus='')=>`<button type="button" data-do="${op}"${classe?` class="${classe}"`:''}${plus}>${dedans}</button>`;
const dit=t=>` aria-label="${e(t)}"`;

/* ---- Ce qui tient à l'appareil ---- */
const pont=()=>window.TurathDouas||null,web=()=>window.TurathWeb||null;
let serie=0;const attentes=new Map;
function demander(o,delai=6000){
 const p=pont();
 if(!p)return Promise.reject(Error('absent'));
 if(!p.onmessage)p.onmessage=ev=>{let r;try{r=JSON.parse(ev.data)}catch{return}const ok=attentes.get(r.i);if(ok){attentes.delete(r.i);ok(r)}};
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('muet'))},delai);p.postMessage(JSON.stringify({...o,i}))});
}
/* Dans le carnet, Android refuse les captures d'écran et masque l'aperçu des applications récentes ; pendant le recueillement, l'écran reste allumé. */
let secret=false,eveil=false,dit0='';
function ecranNatif(){
 const voulu=secret+'/'+eveil;
 if(voulu===dit0)return;
 const avant=dit0.endsWith('true');dit0=voulu;
 if(pont())demander({op:'ecran',secret,veille:eveil}).catch(()=>{});
 else if(eveil!==avant)web()?.veille(eveil);
}
/* Les rappels sonnent grâce à Android, application fermée et carnet fermé : il ne reçoit que des jours, une heure et deux lignes neutres. */
async function rappeler(demande){
 const m=P.lire();
 if(!pont()||!m)return null;
 try{return await demander({op:'rappels',l:C.rappels(m,Date.now()),demande:!!demande})}catch{return null}
}

/* ---- L'état de l'écran ---- */
let onglet='toutes',mots='',feuilleNom='',vise=null,ici=false,arrive=false,parti=0,minuterie=0,dernierCode='',brouillon=null,lecture=null,source='';
const lu=()=>P.lire();
function garder(m,rappels){
 P.enregistrer(m).then(ok=>{if(!ok)notice('Le carnet n’a pas pu être enregistré : la mémoire de l’appareil est pleine.')});
 if(rappels)rappeler(false);
 return m;
}
const corps=()=>Quran.reading().corpus;
function versetDe(k){const v=k&&corps().byKey(k);return v?{v,s:corps().data.surahs[v.s-1]}:null}
const refVerset=k=>{const x=versetDe(k);return x?`${x.s.name} (${k})`:''};
/* Le verset est toujours montré en entier, avec sa référence : jamais coupé, jamais sans sa sourate. */
function blocVerset(k,classe=''){
 const x=versetDe(k);
 return x?`<figure class="do-verset ${classe}"><p class="do-ar" lang="ar" dir="rtl">${e(x.v.ar)}</p>${x.v.fr?`<p class="do-fr">${e(x.v.fr)}</p>`:''}<figcaption>Coran, ${e(x.s.name)} (${e(k)})${x.v.fr?' · traduction du sens : Muhammad Hamidullah':''}</figcaption></figure>`:'';
}
const teinte=id=>id==='fajr'?'aube':id==='nuit'?'nuit':'jour';
const signeMoment=id=>id==='fajr'?'aube':id==='nuit'?'lune':id==='vendredi'?'arche':'etoile';
const jourDit=t=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric'}).format(t);
const lesMoments=(m,i)=>i.moments.map(id=>C.leMoment(m,id)?.nom).filter(Boolean).join(' · ');

/* ---- Une intention dans une liste ---- */
function carte(m,i,now,liste){
 const ref=refVerset(i.verset),pour=C.nomPour(i.pour),moments=liste==='toutes'||liste==='jour'?lesMoments(m,i):'';
 const pied=[i.t&&ref?`<span class="do-puce">${signe('livre',15)} ${e(ref)}</span>`:'',
  i.date&&i.etat==='cours'?`<span class="do-puce${C.ecart(i.date,now)<0?' do-passe':C.ecart(i.date,now)===0?' do-jour':''}">${signe('agenda',15)} ${e(C.quand(i.date,now))}</span>`:'',
  i.etat==='exaucee'?`<span class="do-puce do-jour">${signe('coche',15)} exaucée le ${e(jourDit(i.quand))}</span>`:'',
  i.etat==='rangee'?`<span class="do-puce">${signe('ranger',15)} rangée le ${e(jourDit(i.quand))}</span>`:'',
  moments?`<span class="do-quand">${e(moments)}</span>`:''].filter(Boolean).join('');
 return `<li>${touche('voir:'+i.id+':'+liste,`${pour?`<span class="do-c-pour">${e(pour)}</span>`:''}
  ${i.t?`<span class="do-c-texte" dir="auto">${e(i.t)}</span>`:`<span class="do-c-texte do-c-ref">${signe('livre',18)} Coran, ${e(ref)}</span>`}
  ${i.merci?`<span class="do-c-merci" dir="auto">${e(i.merci)}</span>`:''}
  ${pied?`<span class="do-c-pied">${pied}</span>`:''}`,'do-carte')}</li>`;
}

/* ---- L'écran principal ---- */
function maison(m){
 const now=Date.now(),n=C.compter(m),attend=P.attente();
 if(onglet!=='toutes'&&onglet!=='libre'&&!C.leMoment(m,onglet))onglet='toutes';
 const mo=C.leMoment(m,onglet),l=C.duMoment(m,onglet),jour=C.duJour(m,now),derriere=C.dateDerriere(m,now),libres=C.duMoment(m,'libre').length;
 const titre=onglet==='toutes'?'Toutes mes intentions':onglet==='libre'?'Sans moment':mo.nom;
 const sous=!n.cours?'Écris ce que tu demandes, pour qui, et à quel moment tu veux y revenir.'
  :l.length?pl(l.length,'intention','intentions')+(mo?.heure?' · '+mo.heure:''):mo?'Aucune intention pour ce moment':'Aucune intention ici';
 const puce=(id,nom,k,image)=>touche('onglet:'+id,`${image?signe(image,17):''}<span>${e(nom)}</span>${k?`<b>${k}</b>`:''}`,'',` role="tab" aria-controls="do-liste" aria-selected="${onglet===id}"`);
 return `<div class="do-tete"><h1>Carnet de douas</h1><div>${P.aCode()?touche('refermer',signe('cadenas',21),'do-rond',dit('Refermer le carnet')):''}<a class="do-rond" href="#douas/reglages" aria-label="Moments, rappels et code">${signe('reglages',21)}</a></div></div>
  ${attend?`<div class="do-bandeau" role="status"><p><strong>Une sauvegarde de ton carnet attend.</strong> ${attend.chiffre?'Elle est fermée par un code : donne-le pour qu’elle rejoigne ce carnet.':'Elle rejoint ce carnet dès maintenant.'}</p><div>${touche('attente',attend.chiffre?'Donner le code':'L’ajouter','do-or')}${touche('laisser','L’ignorer','do-contour')}</div></div>`:''}
  ${jour.length?`<section class="do-aujourdhui" aria-label="Aujourd’hui"><h2>${signe('agenda',18)} Aujourd’hui</h2><p>Une date que tu as notée.</p><ul class="do-liste">${jour.map(i=>carte(m,i,now,'jour')).join('')}</ul></section>`:''}
  <div class="do-scene do-${teinte(onglet)}"><p class="do-rang">${e(new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(now))}</p>
   <h2>${n.cours?e(titre):'Ton carnet est prêt'}</h2><p class="do-sous">${e(sous)}</p>
   <div class="do-gestes">${l.length?touche('recueillir',`${signe('coeur',20)} Me recueillir`,'do-dore'):''}${l.length?touche('ecrire',`${signe('plus',20)} Écrire`,'do-clair',dit('Écrire une intention')):touche('ecrire',`${signe('plus',20)} Écrire une intention`,'do-dore')}</div></div>
  ${n.cours?`<div class="do-moments" role="tablist" aria-label="Moments">${puce('toutes','Toutes',n.cours)}${m.moments.map(x=>puce(x.id,x.nom,C.duMoment(m,x.id).length,signeMoment(x.id))).join('')}${libres?puce('libre','Sans moment',libres):''}</div>`:''}
  ${n.cours>=6?`<label class="do-cherche">${signe('loupe',19)}<input type="search" id="do-mots" dir="auto" autocomplete="off" maxlength="80" aria-label="Chercher dans mon carnet" placeholder="Chercher dans mon carnet" value="${e(mots)}"></label>`:''}
  <div id="do-liste">${listes(m,now)}</div>
  ${derriere.length&&!mots?`<section class="do-derriere"><h2>La date est passée</h2><p>Ouvre-les pour dire ce qu’il en est : exaucée, à garder, ou à ranger.</p><ul class="do-liste">${derriere.map(i=>carte(m,i,now,'jour')).join('')}</ul></section>`:''}
  ${n.exaucees||n.rangees?`<nav class="do-autres" aria-label="Autres pages du carnet">${n.exaucees?`<a href="#douas/exaucees">${signe('coche',20)}<span><strong>Exaucées</strong><small>${pl(n.exaucees,'intention','intentions')}</small></span>${signe('avance',18)}</a>`:''}${n.rangees?`<a href="#douas/rangees">${signe('ranger',20)}<span><strong>Rangées</strong><small>${pl(n.rangees,'intention','intentions')}</small></span>${signe('avance',18)}</a>`:''}</nav>`:''}
  <p class="do-note">${signe(P.aCode()?'cadenas':'oeil',16)} ${P.aCode()?'Carnet fermé par ton code, chiffré sur cet appareil.':'Ce carnet reste sur cet appareil. Un code peut le fermer.'}</p>`;
}
function listes(m,now){
 if(mots.trim()){
  const r=C.chercher(m,mots);
  return r.length?`<ul class="do-liste">${r.map(i=>carte(m,i,now,'toutes')).join('')}</ul>`:`<p class="do-vide">Rien dans ton carnet pour « ${e(mots.trim())} ».</p>`;
 }
 if(onglet==='toutes')return C.parPour(m).map(g=>`<section class="do-groupe"><h3>${e(g.nom)}</h3><ul class="do-liste">${g.l.map(i=>carte(m,i,now,'toutes')).join('')}</ul></section>`).join('');
 const l=C.duMoment(m,onglet);
 return l.length?`<ul class="do-liste">${l.map(i=>carte(m,i,now,onglet)).join('')}</ul>`:'';
}

/* ---- Exaucées, rangées ---- */
function passees(m,etat){
 const l=C.passees(m,etat),now=Date.now(),ex=etat==='exaucee';
 return `<div class="do-tete"><a class="do-rond" href="#douas" aria-label="Retour au carnet">${signe('recul',21)}</a><h1>${ex?'Exaucées':'Rangées'}</h1><span></span></div>
  ${ex?`<div class="do-scene do-jour do-louange"><p class="do-hamd" lang="ar" dir="rtl">الحمد لله</p><p class="do-sous">Ce que tu avais demandé, et dont tu as dit toi-même qu’il est arrivé.</p></div>`:`<p class="do-intro">Ce que tu as mis de côté. Tu peux reprendre une intention quand tu veux.</p>`}
  ${l.length?`<ul class="do-liste">${l.map(i=>carte(m,i,now,etat)).join('')}</ul>`:`<p class="do-vide">${ex?'Rien ici pour le moment.':'Rien n’est rangé.'}</p>`}`;
}

/* ---- Moments, rappels, discrétion, code ---- */
function reglages(m){
 const code=P.aCode(),natif=!!pont();
 const ligne=mo=>touche('moment:'+mo.id,`<b>${signe(signeMoment(mo.id),20)}</b><span><strong>${e(mo.nom)}</strong><small>${e(C.quels(mo.jours))}${mo.heure?' · '+e(mo.heure):' · sans heure'}${mo.rappel&&natif?' · rappel':''}</small></span>${signe('avance',18)}`);
 const choix=(op,l,v)=>`<div class="do-choix">${l.map(([x,t,s])=>touche(op+':'+x,`<span><strong>${e(t)}</strong>${s?`<small>${e(s)}</small>`:''}</span>${v===x?signe('coche',20):''}`,'',` aria-pressed="${v===x}"`)).join('')}</div>`;
 return `<div class="do-tete"><a class="do-rond" href="#douas" aria-label="Retour au carnet">${signe('recul',21)}</a><h1>Moments et code</h1><span></span></div>
  <section class="do-bloc"><h2>Mes moments</h2>
   <p class="do-aide">Un moment range tes intentions. Tu peux lui donner une heure : c’est toi qui la choisis.</p>
   <div class="do-rangs">${m.moments.map(ligne).join('')}</div>
   ${m.moments.length<C.MOMENTS?touche('moment:nouveau',`${signe('plus',19)} Ajouter un moment`,'do-contour'):''}</section>
  <section class="do-bloc"><h2>Rappels</h2>
   ${natif?`<p class="do-aide">Un rappel arrive à l’heure du moment, à quelques minutes près, même carnet fermé. Il ne montre jamais une intention.</p>
   ${choix('discret',[[1,'Rappel discret','« TURÂTH — C’est le moment que tu as choisi. »'],[0,'Rappel nommé','« Carnet de douas · Fajr »']],m.reglages.discret?1:0)}`
   :`<p class="do-aide">Sur cet appareil, le rappel passe par ton agenda : ouvre un moment qui a une heure, puis « Ajouter à mon agenda ». Le rendez-vous ne contient aucune intention.</p>
   ${choix('discret',[[1,'Titre discret dans l’agenda','« TURÂTH »'],[0,'Titre nommé','« Carnet de douas · Fajr »']],m.reglages.discret?1:0)}`}</section>
  <section class="do-bloc"><h2>Code du carnet</h2>
   ${code?`<p class="do-aide">${signe('cadenas',17)} Le carnet est fermé par ton code et chiffré sur cet appareil. Sans ce code, personne ne peut le lire, et il ne peut pas être retrouvé.</p>
    <h3>Le refermer</h3>${choix('verrou',[[0,'Dès que je quitte le carnet'],[1,'Après une minute'],[5,'Après cinq minutes']],m.reglages.verrou)}
    <div class="do-deux">${touche('code:changer','Changer de code','do-contour')}${touche('code:enlever','Enlever le code','do-contour')}</div>`
   :`<p class="do-aide">Sans code, toute personne qui tient ce téléphone déverrouillé peut ouvrir le carnet. Avec un code, il est chiffré : toi seul peux le lire.</p>
    ${touche('code:poser',`${signe('cadenas',19)} Choisir un code`,'do-or')}`}</section>
  <section class="do-bloc"><h2>Sauvegarde</h2>
   <p class="do-aide">Le carnet fait partie de la sauvegarde en un seul fichier. ${code?'Fermé par un code, il y est chiffré : il faudra ce code pour le restaurer.':'Sans code, il y est lisible : garde ce fichier pour toi.'}</p>
   <a class="do-contour" href="#parametres">Ouvrir « Sauvegarder »</a></section>
  <section class="do-bloc"><h2>Tout effacer</h2>
   <p class="do-aide">Efface le carnet de cet appareil : intentions, moments, rappels et code. Une sauvegarde déjà faite n’est pas touchée.</p>
   ${touche('effacer','Effacer tout le carnet','do-contour do-rouge')}</section>`;
}

/* ---- La porte fermée, et la première visite ---- */
function porteFermee(){
 const reste=P.patience();
 return `<div class="do-porte"><span class="do-sceau">${signe('cadenas',34)}</span><h1>Carnet de douas</h1><p>Ce carnet est fermé par ton code.</p>
  <form id="do-ouvrir" autocomplete="off"><input type="password" id="do-code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${K.MAX}" aria-label="Ton code" placeholder="Ton code">
  <button type="submit" class="do-or">${signe('ouvert',20)} Ouvrir</button></form>
  <p class="do-alerte" id="do-alerte" role="alert">${reste?e(attendre(reste)):''}</p>
  ${touche('oubli','J’ai oublié mon code','do-lien')}</div>`;
}
const attendre=ms=>{const s=Math.ceil(ms/1000);return 'Trop d’essais. Réessaie dans '+(s>=60?pl(Math.ceil(s/60),'minute','minutes'):pl(s,'seconde','secondes'))+'.'};
function bienvenue(){
 const point=(image,texte)=>`<li><b>${signe(image,22)}</b><span>${texte}</span></li>`;
 return `<div class="do-scene do-jour do-bienvenue"><span class="do-sceau">${signe('coeur',34)}</span><h1>Carnet de douas</h1><p class="do-sous">Tes intentions, avec tes mots. Pour toi seul.</p></div>
  <ul class="do-points">${point('crayon','Tu écris ce que tu demandes, pour qui, et à quel moment tu veux y revenir : Fajr, le vendredi, la nuit, ou un moment à toi.')}
   ${point('oeil','Rien ne quitte cet appareil : ni compte, ni envoi, rien dans Tawfeex. TURÂTH n’écrit aucune doua à ta place.')}
   ${point('cadenas','Un code peut fermer le carnet. Il est alors chiffré : personne d’autre ne peut l’ouvrir, ni retrouver ce code.')}</ul>
  <div class="do-deux do-debut">${touche('code:poser',`${signe('cadenas',19)} Choisir un code`,'do-or')}${touche('commencer','Commencer sans code','do-contour')}</div>`;
}

/* ---- Peindre ---- */
function peindre(){
 const z=page();if(!z)return;
 const {id}=ecran(),etat=P.etat();
 if(etat==='ferme'){
  fermer();finir();
  z.className='t-page do do-ferme';z.innerHTML=porteFermee();
  return;
 }
 const m=lu();
 if(!m.reglages.vu&&!m.intentions.length&&!P.attente()&&!P.aCode()){z.className='t-page do';z.innerHTML=bienvenue();return}
 z.className='t-page do';
 z.innerHTML=id==='exaucees'?passees(m,'exaucee'):id==='rangees'?passees(m,'rangee'):id==='reglages'?reglages(m):maison(m);
}
function peindreListe(){const z=$('#do-liste'),m=lu();if(z&&m)z.innerHTML=listes(m,Date.now())}

/* ---- Les feuilles ---- */
let boite=null,pasF=null;
function feuille(){
 if(boite)return boite;
 const d=boite=document.createElement('dialog');
 d.id='do-feuille';d.className='do-feuille';document.body.append(d);
 d.addEventListener('click',ev=>{const r=d.getBoundingClientRect();if(ev.target===d&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
 d.addEventListener('close',()=>{feuilleNom='';brouillon=null;d.replaceChildren();pasF.rendre()});
 d.addEventListener('input',ev=>{if(ev.target.id==='do-v-mots')peindreVersets(ev.target.value)});
 d.addEventListener('submit',ev=>{ev.preventDefault();const f=ev.target.dataset.do;if(f)agir(f,ev.target)});
 // Le bouton Retour d'Android referme la feuille, au lieu de quitter l'écran qui est dessous.
 pasF=pasDeFeuille('douas',d);
 return d;
}
function ouvrir(nom,titre,dedans,retour=''){
 const d=feuille();
 feuilleNom=nom;
 d.setAttribute('aria-label',titre);
 d.innerHTML=`<div class="do-f-tete">${retour?touche(retour,signe('recul',20),'do-f-fin',dit('Revenir')):''}<h2>${e(titre)}</h2>${touche('fermer',signe('croix',20),'do-f-fin',dit('Fermer'))}</div>${dedans}`;
 if(!d.open){d.showModal();pasF.prendre()}
 d.scrollTop=0;
}
function fermer(){if(boite?.open)boite.close()}

/* Écrire ou corriger une intention. Le brouillon garde ce qui est saisi pendant qu'on choisit un verset. */
function feuilleEcrire(){
 const m=lu(),b=brouillon,libres=[...new Set(m.intentions.map(i=>i.pour).filter(p=>p&&!C.POUR.some(x=>x[0]===p)))].slice(0,8);
 const connu=C.POUR.some(x=>x[0]===b.pour)||libres.includes(b.pour),autre=b.autre||!!b.pour&&!connu;
 const pour=(id,nom)=>touche(e('pour:'+id),e(nom),'',` aria-pressed="${!autre&&b.pour===id}"`);
 ouvrir('ecrire',b.id?'Corriger':'Écrire une intention',`<form class="do-forme" data-do="poser" autocomplete="off">
  <label class="do-champ"><span>Ton intention</span><textarea id="do-t" rows="5" maxlength="${C.TEXTE}" dir="auto" placeholder="Écris-la avec tes mots.">${e(b.t)}</textarea></label>
  <fieldset><legend>Pour qui, pour quoi</legend><div class="do-puces">${C.POUR.map(([id,nom])=>pour(id,nom)).join('')}${libres.map(p=>pour(p,p)).join('')}${touche('pour-autre','Autre…','',` aria-pressed="${autre}"`)}</div>
   ${autre?`<input type="text" id="do-pour" maxlength="${C.NOM}" dir="auto" aria-label="Pour qui, pour quoi" placeholder="Un nom, un sujet" value="${e(connu?'':b.pour)}">`:''}</fieldset>
  <fieldset><legend>À quel moment y revenir</legend><div class="do-puces">${m.moments.map(x=>touche('quand:'+x.id,`${signe(signeMoment(x.id),16)} ${e(x.nom)}`,'',` aria-pressed="${b.moments.includes(x.id)}"`)).join('')}</div></fieldset>
  <fieldset><legend>Un verset du Coran</legend>${b.verset&&versetDe(b.verset)?`${blocVerset(b.verset,'do-petit')}<div class="do-deux">${touche('versets','Changer de verset','do-contour')}${touche('sans-verset','Le retirer','do-contour')}</div>`
   :touche('versets',`${signe('livre',19)} Joindre un verset`,'do-contour')}</fieldset>
  <fieldset><legend>Une date qui compte</legend>
   <p class="do-aide">Un examen, un voyage, un rendez-vous : ce jour-là, l’intention passe en tête du carnet.</p>
   <div class="do-dates"><label><span>Le jour</span><input type="date" id="do-date" value="${e(b.date)}"></label><label><span>${pont()?'Me prévenir à':'Heure du rappel'}</span><input type="time" id="do-alerte-h" value="${e(b.alerte)}"></label></div></fieldset>
  <div class="do-f-pied"><button type="submit" class="do-or">${signe('coche',20)} ${b.id?'Enregistrer':'Garder dans mon carnet'}</button></div></form>`);
 if(!b.id&&!b.t)$('#do-t')?.focus({preventScroll:true});
}
/* Ce qui est saisi dans la feuille rejoint le brouillon avant tout changement d'écran. */
function relever(){
 const b=brouillon;if(!b||feuilleNom!=='ecrire')return;
 const v=id=>$('#'+id)?.value??'';
 b.t=v('do-t');b.date=v('do-date');b.alerte=v('do-alerte-h');
 if($('#do-pour'))b.pour=C.ligne(v('do-pour'),C.NOM);
}
function nouveau(d={}){brouillon={id:'',t:'',pour:'',moments:[],verset:'',date:'',alerte:'',autre:false,...d};feuilleEcrire()}

function feuilleVersets(){
 ouvrir('versets','Joindre un verset',`<label class="do-cherche">${signe('loupe',19)}<input type="search" id="do-v-mots" dir="auto" autocomplete="off" maxlength="80" aria-label="Sourate et verset, ou quelques mots" placeholder="2:186, ou quelques mots"></label>
  <p class="do-aide">Écris la référence (sourate:verset) ou des mots du verset, en arabe ou en français. Le verset est gardé en entier, avec sa référence.</p><div id="do-versets"></div>`,'retour-ecrire');
 $('#do-v-mots').focus({preventScroll:true});
}
function peindreVersets(q){
 const z=$('#do-versets');if(!z)return;
 const l=q.trim().length>1?corps().search(q,8):[];
 z.innerHTML=l.length?`<ul class="do-trouves">${l.map(v=>`<li>${blocVerset(v.key,'do-petit')}${touche('verset:'+v.key,`${signe('plus',17)} Joindre ce verset`,'do-choisir')}</li>`).join('')}</ul>`:q.trim().length>1?'<p class="do-vide">Aucun verset trouvé.</p>':'';
}

/* Une intention ouverte : la lire en entier, et ce que l'on peut en faire. */
function feuilleVoir(id,liste){
 const m=lu(),i=C.trouver(m,id);if(!i){fermer();return}
 const now=Date.now(),pour=C.nomPour(i.pour),moments=lesMoments(m,i),l=liste&&C.duMoment(m,liste).map(x=>x.id),rang=l?l.indexOf(id):-1,plat=rang>=0&&liste!=='toutes'&&l.length>1;
 const infos=[moments,i.date&&i.etat==='cours'?C.quand(i.date,now)+(i.alerte?', rappel à '+i.alerte:''):'',i.etat==='exaucee'?'exaucée le '+jourDit(i.quand):i.etat==='rangee'?'rangée le '+jourDit(i.quand):'','écrite le '+jourDit(i.cree)].filter(Boolean);
 source=liste||'';
 ouvrir('voir',pour||'Mon intention',`<div class="do-voir">${i.t?`<p class="do-v-texte" dir="auto">${e(i.t)}</p>`:''}${blocVerset(i.verset)}
  ${i.merci?`<p class="do-v-merci" dir="auto">${e(i.merci)}</p>`:''}<p class="do-v-infos">${infos.map(e).join(' — ')}</p></div>
  <div class="do-actes">${i.etat==='cours'?`${touche('exaucee:'+id,`${signe('coche',20)} Elle a été exaucée`,'do-or')}
   <div class="do-deux">${touche('corriger:'+id,`${signe('crayon',19)} Corriger`,'do-contour')}${touche('ranger:'+id,`${signe('ranger',19)} Ranger`,'do-contour')}</div>
   ${plat?`<div class="do-deux">${touche('monter:'+id,`${signe('haut',19)} Monter`,'do-contour',rang?'':' disabled')}${touche('descendre:'+id,`${signe('bas',19)} Descendre`,'do-contour',rang<l.length-1?'':' disabled')}</div>`:''}
   ${i.date&&i.alerte&&!pont()&&C.instant(i.date,i.alerte)>now?touche('agenda-date:'+id,`${signe('agenda',19)} Ajouter le rappel à mon agenda`,'do-contour'):''}
   ${i.date&&C.ecart(i.date,now)<0?touche('sans-date:'+id,`${signe('agenda',19)} Garder, sans la date`,'do-contour'):''}
   ${touche('confier:'+id,`${signe('confier',19)} Confier à un proche`,'do-contour')}
   ${touche('oter:'+id,`${signe('corbeille',19)} Supprimer`,'do-lien do-rouge')}`
  :`${touche('reprendre:'+id,`${signe('reprendre',20)} La reprendre`,'do-or')}
   <div class="do-deux">${i.etat==='exaucee'?touche('exaucee:'+id,`${signe('crayon',19)} Mon mot de gratitude`,'do-contour'):''}${touche('oter:'+id,`${signe('corbeille',19)} Supprimer`,'do-contour do-rouge')}</div>`}</div>`);
}
function feuilleExaucee(id){
 const i=C.trouver(lu(),id);if(!i)return;
 ouvrir('exaucee','Exaucée',`<form class="do-forme" data-do="dire-exaucee:${id}" autocomplete="off"><p class="do-aide">C’est toi qui le dis. Tu peux garder un mot de gratitude, pour toi seul ; ce n’est pas obligé.</p>
  <label class="do-champ"><span>Un mot de gratitude</span><textarea id="do-merci" rows="3" maxlength="${C.MERCI}" dir="auto">${e(i.merci||'')}</textarea></label>
  <div class="do-f-pied"><button type="submit" class="do-or">${signe('coche',20)} ${i.etat==='exaucee'?'Enregistrer':'Oui, elle a été exaucée'}</button></div></form>`);
}
/* L'heure du Fajr vient des « Heures de prière », pour la ville que la personne y a choisie. Celle du moment reste la sienne. */
function leFajr(){
 const f=present('prieres')?Priere.fajr():null;
 return 'Choisis l’heure qui te convient.'+(f?` Aujourd’hui, le Fajr est ${f.estime?'vers':'à'} ${f.heure} (${f.lieu}) ; il change au fil de l’année.`:present('prieres')?' Celle du Fajr est dans « Heures de prière », une fois ta ville choisie.':'');
}
function feuilleMoment(id){
 const m=lu(),neuf=id==='nouveau',mo=neuf?{id:'',nom:'',jours:[0,1,2,3,4,5,6],heure:'',rappel:false}:C.leMoment(m,id);if(!mo)return;
 const fixe=C.FIXES.some(f=>f.id===mo.id),natif=!!pont();
 brouillon={moment:mo.id,jours:[...mo.jours],rappel:mo.rappel};
 ouvrir('moment',neuf?'Un nouveau moment':mo.nom,`<form class="do-forme" data-do="poser-moment" autocomplete="off">
  ${fixe?'':`<label class="do-champ"><span>Son nom</span><input type="text" id="do-m-nom" maxlength="${C.NOM}" dir="auto" placeholder="Jeudi soir, avant de dormir…" value="${e(mo.nom)}"></label>
  <fieldset><legend>Quels jours</legend><div class="do-puces do-jours">${[1,2,3,4,5,6,0].map(j=>touche('jour:'+j,C.JOURS[j].slice(0,3),'',` aria-pressed="${mo.jours.includes(j)}"${dit(C.JOURS[j])}`)).join('')}</div></fieldset>`}
  <fieldset><legend>Son heure</legend><p class="do-aide">${mo.id==='fajr'?e(leFajr()):'Facultative. Autour de cette heure, le carnet s’ouvre sur ce moment.'}</p>
   <div class="do-dates"><label><span>Heure</span><input type="time" id="do-m-heure" value="${e(mo.heure)}"></label></div></fieldset>
  ${natif?`<fieldset><legend>Rappel</legend>${touche('m-rappel',`<span><strong>Me le rappeler à cette heure</strong><small>Une notification discrète, même carnet fermé</small></span><i class="do-inter"></i>`,'do-bascule',` role="switch" aria-checked="${mo.rappel}"`)}</fieldset>`:''}
  <div class="do-f-pied"><button type="submit" class="do-or">${signe('coche',20)} Enregistrer</button>
   ${!natif&&mo.heure&&!neuf?touche('agenda:'+mo.id,`${signe('agenda',19)} Ajouter à mon agenda`,'do-contour'):''}
   ${!fixe&&!neuf?touche('oter-moment:'+mo.id,`${signe('corbeille',19)} Supprimer ce moment`,'do-contour do-rouge'):''}</div></form>`);
}
function feuilleCode(quoi){
 if(quoi==='enlever'){
  ouvrir('code','Enlever le code',`<p class="do-aide">Le carnet ne sera plus chiffré : toute personne qui tient ce téléphone déverrouillé pourra l’ouvrir.</p><div class="do-f-pied">${touche('sans-code','Enlever le code','do-or do-danger')}${touche('fermer','Garder le code','do-contour')}</div>`);
  return;
 }
 ouvrir('code',quoi==='changer'?'Changer de code':'Choisir un code',`<form class="do-forme" data-do="poser-code" autocomplete="off">
  <p class="do-aide">De ${K.MIN} à ${K.MAX} signes, chiffres ou lettres. Six chiffres suffisent contre un regard ; une phrase protège aussi ton fichier de sauvegarde.</p>
  <label class="do-champ"><span>Ton code</span><input type="password" id="do-c1" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${K.MAX}"></label>
  <label class="do-champ"><span>Encore une fois</span><input type="password" id="do-c2" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${K.MAX}"></label>
  <p class="do-alerte" id="do-c-alerte" role="alert"></p>
  <p class="do-aide do-grave">${signe('cadenas',17)} Ce code ne peut pas être retrouvé : ni par TURÂTH, ni par personne. Si tu l’oublies, le carnet ne s’ouvre plus. Note-le en lieu sûr.</p>
  <div class="do-f-pied"><button type="submit" class="do-or">${signe('cadenas',20)} Fermer le carnet par ce code</button></div></form>`);
 $('#do-c1').focus({preventScroll:true});
}
function feuilleOubli(){
 ouvrir('oubli','Code oublié',`<p class="do-aide">Le carnet est chiffré avec ton code. Sans lui, rien ne peut être lu : ni par toi, ni par TURÂTH, ni par personne. Il n’existe aucun moyen de le retrouver.</p>
  <p class="do-aide">Si tu as une sauvegarde faite avant d’avoir mis ce code, ou avec un code que tu connais, tu pourras la restaurer après avoir effacé ce carnet.</p>
  <div class="do-f-pied">${touche('effacer','Effacer ce carnet et recommencer','do-contour do-rouge')}${touche('fermer','Je vais encore chercher','do-or')}</div>`);
}
function feuilleEffacer(){
 ouvrir('effacer','Effacer tout le carnet',`<p class="do-aide">Toutes tes intentions, tes moments, tes rappels et ton code seront effacés de cet appareil. Cela ne peut pas être annulé.</p>
  <div class="do-f-pied">${touche('tout-effacer','Oui, tout effacer','do-or do-danger')}${touche('fermer','Non, garder mon carnet','do-contour')}</div>`);
}
function feuilleAttente(){
 ouvrir('attente','Le code de la sauvegarde',`<form class="do-forme" data-do="code-attente" autocomplete="off"><p class="do-aide">Cette sauvegarde a été fermée par un code, sur l’appareil où elle a été faite. Donne ce code pour que ses intentions rejoignent ce carnet. Rien n’est effacé.</p>
  <label class="do-champ"><span>Le code de la sauvegarde</span><input type="password" id="do-a-code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${K.MAX}"></label>
  <p class="do-alerte" id="do-a-alerte" role="alert"></p>
  <div class="do-f-pied"><button type="submit" class="do-or">Ouvrir la sauvegarde</button></div></form>`);
 $('#do-a-code').focus({preventScroll:true});
}

/* ---- Le recueillement : une intention à la fois, en grand, sans rien autour ---- */
let salle=null,pasL=null,doigt=null;
function salleDe(){
 if(salle)return salle;
 const d=salle=document.createElement('dialog');
 d.id='do-lire';d.className='do-lire';document.body.append(d);
 d.addEventListener('close',()=>{lecture=null;d.replaceChildren();eveil=false;ecranNatif();pasL.rendre()});
 d.addEventListener('keydown',ev=>{if(ev.key==='ArrowRight')pas(1);else if(ev.key==='ArrowLeft')pas(-1)});
 // Glisser du doigt : l'intention suivante, ou la précédente.
 d.addEventListener('pointerdown',ev=>{doigt={x:ev.clientX,y:ev.clientY}});
 d.addEventListener('pointerup',ev=>{const o=doigt;doigt=null;if(!o)return;const dx=ev.clientX-o.x,dy=ev.clientY-o.y;if(Math.abs(dx)>70&&Math.abs(dy)<60)pas(dx<0?1:-1)});
 pasL=pasDeFeuille('douasLire',d);
 return d;
}
function recueillir(ids,titre,ton){
 if(!ids.length)return;
 const d=salleDe();
 lecture={ids,k:0,titre,ton};
 peindreLecture();
 if(!d.open){d.showModal();pasL.prendre()}
 eveil=true;ecranNatif();
}
function peindreLecture(){
 const d=salle,x=lecture,m=lu();if(!d||!x||!m)return;
 const i=C.trouver(m,x.ids[x.k]);if(!i){finir();return}
 const pour=C.nomPour(i.pour),n=x.ids.length,dernier=x.k===n-1,long=i.t.length>420||i.t.length>160&&!!i.verset;
 d.className='do-lire do-'+x.ton;
 d.setAttribute('aria-label','Recueillement : '+x.titre);
 d.innerHTML=`<div class="do-l-tete"><span>${e(x.titre)}</span><span class="do-l-rang" aria-live="polite">${x.k+1} sur ${n}</span>${touche('finir',signe('croix',22),'do-l-fin',dit('Fermer'))}</div>
  <div class="do-l-corps${long?' do-l-long':''}" id="do-l-corps" tabindex="-1">${pour?`<p class="do-l-pour">${e(pour)}</p>`:''}${i.t?`<p class="do-l-texte" dir="auto">${e(i.t)}</p>`:''}${blocVerset(i.verset)}</div>
  <div class="do-l-pied">${touche('avant',signe('recul',26),'do-l-cote',x.k?dit('Intention précédente'):dit('Intention précédente')+' disabled')}
   ${touche(dernier?'finir':'apres',dernier?'Terminer':`Suivante ${signe('avance',22)}`,'do-l-suite')}</div>`;
 const c=$('#do-l-corps');c.scrollTop=0;c.focus({preventScroll:true});
}
function pas(sens){
 const x=lecture;if(!x)return;
 const k=x.k+sens;
 if(k<0||k>=x.ids.length)return;
 x.k=k;peindreLecture();
}
function finir(){if(salle?.open)salle.close()}

/* ---- Les gestes ---- */
function accepter(r,suite){
 if(r.e){notice(r.e==='vide'?'Écris ton intention, ou joins un verset.':r.e==='plein'?'Le carnet est plein : range ou supprime des intentions.':r.e==='double'?'Un moment porte déjà ce nom.':'Ce n’est pas possible ici.');return false}
 garder(r.m,true);suite?.(r);return true;
}
const actes={
 fermer,finir,
 avant(){pas(-1)},apres(){pas(1)},
 onglet(id){onglet=id;mots='';peindre();$(`.do-moments [aria-selected=true]`)?.scrollIntoView({block:'nearest',inline:'center'})},
 recueillir(){const m=lu(),l=C.duMoment(m,onglet),mo=C.leMoment(m,onglet);recueillir(l.map(i=>i.id),mo?mo.nom:onglet==='libre'?'Sans moment':'Mes intentions',teinte(onglet))},
 ecrire(){const mo=C.leMoment(lu(),onglet);nouveau({moments:mo?[mo.id]:[]})},
 voir(arg){const [id,liste]=arg.split(':');feuilleVoir(id,liste)},
 corriger(id){const i=C.trouver(lu(),id);if(i)nouveau({id,t:i.t,pour:i.pour,moments:[...i.moments],verset:i.verset||'',date:i.date||'',alerte:i.alerte||''})},
 pour(id){relever();brouillon.autre=false;brouillon.pour=brouillon.pour===id?'':id;feuilleEcrire()},
 'pour-autre'(){relever();brouillon.autre=!brouillon.autre;if(brouillon.autre)brouillon.pour='';feuilleEcrire();$('#do-pour')?.focus({preventScroll:true})},
 quand(id){relever();const l=brouillon.moments,k=l.indexOf(id);if(k<0)l.push(id);else l.splice(k,1);feuilleEcrire()},
 versets(){relever();feuilleVersets()},
 'retour-ecrire'(){feuilleEcrire()},
 verset(k){brouillon.verset=k;feuilleEcrire()},
 'sans-verset'(){relever();brouillon.verset='';feuilleEcrire()},
 poser(){
  relever();
  const b=brouillon;
  if(b.alerte&&!b.date){notice('Choisis aussi le jour, ou efface l’heure.');return}
  const d={t:b.t,pour:b.pour,moments:b.moments,verset:b.verset,date:b.date,alerte:b.date?b.alerte:''},now=Date.now();
  if(accepter(b.id?C.changer(lu(),b.id,d,now):C.ajouter(lu(),d,now))){fermer();peindre();notice(b.id?'C’est corrigé.':'C’est gardé dans ton carnet.');
   if(d.alerte)rappeler(true).then(r=>{if(r&&r.permis===false)notice('C’est gardé, mais les notifications de TURÂTH sont coupées : autorise-les dans les réglages du téléphone.')})}
 },
 exaucee(id){feuilleExaucee(id)},
 'dire-exaucee'(id){if(accepter(C.exaucer(lu(),id,$('#do-merci')?.value||'',Date.now()))){fermer();peindre();notice('C’est noté parmi les exaucées.')}},
 ranger(id){if(accepter(C.ranger(lu(),id,Date.now()))){fermer();peindre();notice('Elle est rangée.')}},
 reprendre(id){if(accepter(C.reprendre(lu(),id,Date.now()))){fermer();peindre();notice('Elle est revenue parmi tes intentions.')}},
 'sans-date'(id){if(accepter(C.changer(lu(),id,{date:'',alerte:''},Date.now()))){fermer();peindre()}},
 oter(id,b){
  if(b.dataset.sur!=='1'){b.dataset.sur='1';b.innerHTML=`${signe('corbeille',19)} Oui, supprimer`;return}
  garder(C.oter(lu(),id),true);fermer();peindre();notice('Elle est supprimée.');
 },
 monter(id){garder(C.deplacer(lu(),id,-1,source));peindre();feuilleVoir(id,source)},
 descendre(id){garder(C.deplacer(lu(),id,1,source));peindre();feuilleVoir(id,source)},
 async confier(id){const i=C.trouver(lu(),id);if(!i)return;const x=versetDe(i.verset);fermer();await envoyer([i.t,x?`${x.v.ar}\n${x.v.fr||''}\nCoran, ${x.s.name} (${i.verset})`:''].filter(Boolean).join('\n\n'))},
 moment(id){feuilleMoment(id)},
 jour(j,b){const l=brouillon.jours,k=l.indexOf(+j);if(k<0)l.push(+j);else if(l.length>1)l.splice(k,1);b.setAttribute('aria-pressed',String(l.includes(+j)))},
 'm-rappel'(_,b){brouillon.rappel=!brouillon.rappel;b.setAttribute('aria-checked',String(brouillon.rappel))},
 async 'poser-moment'(){
  const b=brouillon,heure=$('#do-m-heure')?.value||'',d={nom:$('#do-m-nom')?.value,jours:b.jours,heure,rappel:b.rappel&&!!heure};
  if(b.rappel&&!heure){notice('Choisis une heure pour recevoir le rappel.');return}
  const r=b.moment?C.momentChanger(lu(),b.moment,d):C.momentAjouter(lu(),d);
  if(r.e){notice(r.e==='vide'?'Donne un nom à ce moment.':r.e==='double'?'Un moment porte déjà ce nom.':r.e==='plein'?'Tu as déjà douze moments.':'Ce n’est pas possible ici.');return}
  garder(r.m);fermer();peindre();
  const o=await rappeler(d.rappel);
  notice(d.rappel&&o&&o.permis===false?'Rappel enregistré, mais les notifications de TURÂTH sont coupées : autorise-les dans les réglages du téléphone.':'Moment enregistré.');
 },
 'oter-moment'(id,b){
  if(b.dataset.sur!=='1'){b.dataset.sur='1';b.innerHTML=`${signe('corbeille',19)} Oui, supprimer (les intentions restent)`;return}
  garder(C.momentOter(lu(),id),true);fermer();peindre();
 },
 agenda(id){const t=C.agenda(lu(),id,Date.now());if(t){download('turath-rappel.ics',t,'text/calendar');notice('Ouvre ce fichier pour l’ajouter à ton agenda.')}else notice('Enregistre d’abord une heure pour ce moment.')},
 'agenda-date'(id){const t=C.agendaDate(lu(),id,Date.now());if(t){download('turath-rappel.ics',t,'text/calendar');notice('Ouvre ce fichier pour l’ajouter à ton agenda.')}},
 discret(v){const m=lu();garder({...m,reglages:{...m.reglages,discret:v==='1'}},true);peindre()},
 verrou(v){const m=lu();garder({...m,reglages:{...m.reglages,verrou:+v}});peindre()},
 code(quoi){feuilleCode(quoi)},
 async 'poser-code'(){
  const a=$('#do-c1').value,b=$('#do-c2').value,z=$('#do-c-alerte');
  if(!K.bon(a)){z.textContent=`Le code doit avoir de ${K.MIN} à ${K.MAX} signes.`;return}
  if(a!==b){z.textContent='Les deux saisies ne sont pas les mêmes.';return}
  const m=lu();
  if(!m.reglages.vu)P.enregistrer({...m,reglages:{...m.reglages,vu:true}});
  const ok=await P.poserCode(a);
  dernierCode=a;fermer();peindre();
  notice(ok?'Le carnet est maintenant fermé par ton code.':'Le code n’a pas pu être enregistré.');
 },
 async 'sans-code'(){const ok=await P.oterCode();dernierCode='';fermer();peindre();notice(ok?'Le code est enlevé.':'Ce n’est pas possible ici.')},
 commencer(){const m=lu();garder({...m,reglages:{...m.reglages,vu:true}});peindre()},
 refermer(){verrouiller();notice('Le carnet est refermé.')},
 oubli(){feuilleOubli()},
 effacer(){feuilleEffacer()},
 'tout-effacer'(){P.effacer();dernierCode='';onglet='toutes';mots='';if(pont())demander({op:'rappels',l:[],demande:false}).catch(()=>{});fermer();if(ecran().id)location.hash='#douas';else peindre();notice('Le carnet est effacé.')},
 async attente(){
  if(P.attente()?.chiffre&&!dernierCode){feuilleAttente();return}
  const r=await P.reprendre(dernierCode);
  if(r==='code'){feuilleAttente();return}
  suiteReprise(r);
 },
 async 'code-attente'(){
  const r=await P.reprendre($('#do-a-code').value);
  if(r==='code'){$('#do-a-alerte').textContent='Ce n’est pas le code de cette sauvegarde.';return}
  if(r==='ajoute-code')dernierCode=$('#do-a-code').value;
  fermer();suiteReprise(r);
 },
 laisser(b,bouton){
  if(bouton.dataset.sur!=='1'){bouton.dataset.sur='1';bouton.textContent='Oui, l’ignorer';return}
  P.laisser();peindre();
 }
};
function suiteReprise(r){
 peindre();rappeler(false);
 notice(r==='ajoute'?'La sauvegarde a rejoint ton carnet.':r==='ajoute-code'?'La sauvegarde a rejoint ton carnet, qui garde le même code.':r==='place'?'La mémoire de l’appareil est pleine.':'Rien à ajouter.');
}
/* Confier une intention : c'est la personne qui choisit à qui, par le partage du téléphone. Rien ne part sans ce geste. */
async function envoyer(texte){
 if(pont()){try{await demander({op:'partager',texte});return}catch{}}
 await partager(texte,'Une intention');
}
function agir(op,b){
 const k=op.indexOf(':'),nom=k<0?op:op.slice(0,k),f=actes[nom];
 if(f&&(P.etat()!=='ferme'||['oubli','effacer','tout-effacer','fermer'].includes(nom)))f(k<0?'':op.slice(k+1),b);
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-do]');
 if(b&&b.tagName!=='FORM'&&!b.disabled&&(b.closest('#do-page,#do-feuille,#do-lire'))){ev.preventDefault();agir(b.dataset.do,b)}
});
document.addEventListener('input',ev=>{if(ev.target.id==='do-mots'){mots=ev.target.value;peindreListe()}});
document.addEventListener('submit',async ev=>{
 if(ev.target.id!=='do-ouvrir')return;
 ev.preventDefault();
 const champ=$('#do-code'),z=$('#do-alerte'),code=champ.value;
 if(!code)return;
 champ.disabled=true;
 const r=await P.deverrouiller(code);
 if(!r.ok){
  if(!$('#do-code'))return;
  champ.disabled=false;champ.value='';champ.focus({preventScroll:true});
  z.textContent=r.attends?attendre(r.attends):'Ce n’est pas ce code.';
  return;
 }
 dernierCode=code;
 await ouverture();
});
/* Le carnet vient de s'ouvrir : une sauvegarde en attente le rejoint, les rappels sont remis à jour, et l'on va là où l'on était attendu. */
async function ouverture(){
 const m=lu();
 if(P.attente()){const r=await P.reprendre(dernierCode);if(r==='ajoute'||r==='ajoute-code')notice('Ta sauvegarde a rejoint le carnet.')}
 arrive=false;onglet=C.enCeMoment(lu()||m,Date.now());
 peindre();rappeler(false);
 const v=vise;vise=null;
 if(v)setTimeout(()=>suivre(v),0);
}
function suivre(v){
 const m=lu();if(!m)return;
 if(v.moment&&C.leMoment(m,v.moment)){onglet=v.moment;peindre()}
 else if(v.jour){onglet='toutes';peindre();$('.do-aujourdhui')?.scrollIntoView({block:'start'})}
 else if(v.ecrire&&versetDe(v.ecrire))nouveau({verset:v.ecrire});
}

/* ---- Refermer : à la demande, en quittant le carnet, ou après le délai choisi ---- */
function verrouiller(){
 clearTimeout(minuterie);
 if(!P.refermer())return;
 dernierCode='';fermer();finir();
 if(ici)peindre();
}
function eloigne(){
 const m=lu();
 if(!m||!P.aCode())return;
 parti=Date.now();clearTimeout(minuterie);
 if(m.reglages.verrou===0)verrouiller();
 else minuterie=setTimeout(verrouiller,m.reglages.verrou*60000);
}
function revenu(){
 clearTimeout(minuterie);
 const m=lu();
 if(m&&P.aCode()&&parti&&Date.now()-parti>=m.reglages.verrou*60000)verrouiller();
 parti=0;
}
/* Quand l'application passe à l'arrière-plan, le carnet se couvre tout de suite : rien ne reste lisible dans l'aperçu des applications. */
document.addEventListener('visibilitychange',()=>{
 if(!ici)return;
 const cache=document.visibilityState==='hidden';
 document.documentElement.classList.toggle('do-voile',cache);
 if(cache)eloigne();else revenu();
});

function mount(p,id){
 const la=p==='douas';
 if(la!==ici){
  ici=la;secret=la;if(!la)eveil=false;
  ecranNatif();
  if(la){arrive=true;revenu()}else{fermer();finir();eloigne();document.documentElement.classList.remove('do-voile')}
 }
 if(!la)return;
 // Un lien venu d'un rappel ou du lecteur du Coran : on le retient, puis on l'efface de l'adresse.
 if(['moment','jour','ecrire'].includes(id)){
  const [,arg]=ecran().suite;
  vise=id==='moment'?{moment:arg}:id==='jour'?{jour:true}:{ecrire:arg};
  location.replace('#douas');return;
 }
 const ouvert=P.etat()!=='ferme';
 // En entrant dans le carnet, il s'ouvre sur le moment qui se propose ; ensuite, l'onglet choisi reste.
 if(ouvert&&arrive){arrive=false;if(!vise)onglet=C.enCeMoment(lu(),Date.now())}
 peindre();
 if(!ouvert){$('#do-code')?.focus({preventScroll:true});return}
 const v=vise;vise=null;
 if(v)setTimeout(()=>suivre(v),0);
}
const accueil=()=>`<div class="do-entree">${utility('douas','douas','Carnet de douas','Tes intentions, pour toi seul')}</div>`;
const garde={
 async lire(){await P.fini();return P.pourFichier()},
 dire:x=>{const t=P.dire(x);return t&&x.coffre?t+' (ce code te sera demandé en ouvrant le carnet)':t},
 /* Une sauvegarde fermée par le code que le carnet ouvert utilise déjà le rejoint tout de suite ; sinon elle attend que son code soit donné. */
 async rendre(x){
  let r=await P.recevoir(x);
  if(r==='attend'&&P.etat()==='ouvert'&&dernierCode)r=await P.reprendre(dernierCode);
  if(r==='ajoute'||r==='ajoute-code')rappeler(false);
 }
};
ajouter('douas',{nom:'Carnet de douas',page:()=>'<section class="t-page do" id="do-page"></section>',mount,accueil,garde});
return {P};
})();
