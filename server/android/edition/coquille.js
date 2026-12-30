/* TURÂTH : la coque de l'application. Elle ouvre les espaces, tient le menu et garde la place de chacun.
   Un espace s'inscrit lui-même avec ajouter(nom,{…}) ; ajouter ou retirer une rubrique ne touche à rien d'autre.
     page(id)        l'écran, en HTML déjà échappé
     mount(page,id)  appelé à chaque changement d'écran, aussi pour s'arrêter en partant
     onglet          l'onglet du bas allumé pendant la visite
     cherche(mots)   ses résultats dans la recherche générale
     carnet()        ses favoris et ses notes
     garde           {lire,rendre} pour la sauvegarde en un seul fichier */
(()=>{'use strict';
const $=s=>document.querySelector(s),main=$('#main'),status=$('#status'),{icon,seal,skyline}=TurathArt;
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nativeEdition=location.origin==='https://appassets.androidplatform.net',CERCLE=nativeEdition?'/actions/circle':'./tawfeex/index.html';
let minuteur=0,pret=false;
const notice=m=>{
 status.textContent=m;clearTimeout(minuteur);minuteur=setTimeout(()=>status.textContent='',6500);
 // Une feuille ouverte couvre la page : le message s'écrit aussi dans la feuille, sinon personne ne le voit.
 const f=[...document.querySelectorAll('dialog[open]')].pop();f?.querySelector(':scope>.status')?.remove();
 if(!f||!m)return;
 const p=document.createElement('p');p.className='status';p.setAttribute('role','alert');p.textContent=m;p.addEventListener('click',()=>p.remove());f.append(p);setTimeout(()=>p.remove(),6500);
};
// Le message s'en va de lui-même ; un appui dessus l'écarte tout de suite, pour lire ce qu'il recouvre.
status.addEventListener('click',e=>{if(!e.target.closest('a')){clearTimeout(minuteur);status.textContent=''}});
const espaces=new Map(),ajouter=(nom,x)=>{espaces.set(nom,x)};
const tous=f=>[...espaces.values()].map(x=>x[f]).filter(Boolean);

/* Les adresses d'avant : un raccourci ou un lien gardé arrive toujours quelque part. */
const ANCIENNES={
  settings:'parametres',backup:'parametres',ateliers:'home',regie:'home',vertical:'home',karaoke:'home',evidence:'home',editorial:'livres',
  library:'livres',learn:'livres',read:'livres',book:'livres',edit:'livres',fonds:'livres',practice:'livres',facsimile:'livres',archives:'livres',audio:'livres',
  admin:'livres/ajouter',acquire:'livres/ajouter',favorites:'carnet',notes:'carnet',research:'trouver',
  people:'patrimoine',person:'patrimoine',discover:'patrimoine',heritage:'patrimoine',atlas:'patrimoine/atlas',
  'quran/saved':'carnet','quran/study':'quran',
  revision:'apprendre/revisions','revision/direct':'apprendre/direct','revision/marques':'apprendre/marques'
};
const ecran=()=>{const [p,...suite]=(location.hash.slice(1)||'home').split('/');return {p:p||'home',id:suite[0],suite}};
function route(){
  if(!pret)return;
  const {p,id}=ecran(),vers=ANCIENNES[p+'/'+id]||(!espaces.has(p)&&ANCIENNES[p]);
  if(vers){location.replace('#'+(espaces.has(vers.split('/')[0])?vers:'home'));return}
  if(Famille.guard(p))return;
  Reglages.appliquer();
  Quran.beforeRender(p);
  const x=espaces.get(p)||espaces.get('home');
  main.innerHTML=x.page(id);
  for(const f of tous('mount')){
    // Un espace en défaut n'empêche pas les autres de s'ouvrir ; l'erreur reste visible des contrôles.
    try{f(p,id)}catch(err){setTimeout(()=>{throw err})}
  }
  situer(p,id);
}

/* Le menu : seuls les espaces présents dans cette édition y figurent. */
const MENU=[
  ['Coran',[['quran','quran','Lire le Coran'],['apprendre','apprendre','Apprentissage'],['mushaf','page','Mushaf Warsh'],['recitations','audio','Récitations : publier'],['quran/live-intelligent','live','Direct intelligent'],['quran/voice','oreille','Retrouver un verset']]],
  ['Pratique',[['prieres','mosquee','Heures de prière'],['wirds','star','Wirds'],['douas','douas','Carnet de douas'],['calendrier','calendrier','Calendrier spirituel'],['kamil','kamil','Khatm Kamil'],['seance','seance','Séance de dahira'],['ecoute','casque','Écoute & Trajet'],['qibla','qibla','Direction de la Qibla']]],
  ['Livres',[['livres','library','Mes livres'],['oeuvres','audio','Khassaïdes et œuvres'],['atelier','live','L’atelier : publier'],['qasaid','qasaid','Qaṣâ’id des Cheikhs'],['studio','live','Studio de répétition'],['dollu','read','Mes Dollu et distribution'],['patrimoine','arche','Patrimoine Soufi'],['carnet','saved','Favoris et notes'],['/actions/pdf','pdf','Ouvrir un PDF'],['/actions/audio','audio','Fichier audio']]],
  ['TURÂTH',[['trouver','search','Rechercher'],[CERCLE,'circle','Tawfeex'],['affichage','loupe','Affichage'],['famille','famille','Mode familial'],['parametres','reglages','Paramètres']]]
];
const ONGLETS=[['home','home','Accueil'],['quran','quran','Coran'],['quran/live-intelligent','live','Direct'],['patrimoine','library','Livres'],['qibla','qibla','Qibla']];
const dehors=cible=>/^[./]/.test(cible),present=cible=>dehors(cible)?nativeEdition||cible===CERCLE:espaces.has(cible.split('/')[0]);
const adresse=cible=>dehors(cible)?cible:'#'+cible;
function situer(p,id){
  const direct=p==='quran'&&['live','live-intelligent'].includes(id),ici=direct?'quran/live-intelligent':espaces.has(p+'/'+id)?p+'/'+id:p,onglet=direct?ici:espaces.get(p)?.onglet||p;
  document.body.dataset.space=direct?'direct':p;
  const allumer=(zone,vrai)=>{for(const a of document.querySelectorAll(zone+' a'))if(vrai(a.getAttribute('href').replace(/^#/,'')))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')};
  allumer('.mobile-nav',c=>c===onglet);
  allumer('#main-nav',c=>c===(p==='quran'&&id==='voice'?'quran/voice':ici));
}
function fermerMenu(){document.body.classList.remove('nav-open');$('#mobile-more')?.setAttribute('aria-expanded','false')}
function habiller(){
  const marque=`${seal}<span>TURÂTH</span><b lang="ar" dir="rtl">تراث</b>`,menu=$('#main-nav');
  $('.sidebar .t-brand').innerHTML=marque;
  $('.top').innerHTML=`<a href="#home" class="t-brand" aria-label="TURÂTH, accueil">${marque}</a>
    <a class="t-square" href="#trouver" aria-label="Recherche générale">${icon('search')}</a>
    ${CERCLE?`<a href="${CERCLE}" class="t-circle">${icon('circle',20)} <span>Tawfeex</span></a>`:''}
    <button id="theme" type="button" class="t-square" aria-label="Changer de thème">${icon('moon',21)}</button>`;
  menu.innerHTML=`<a href="#home">${icon('home',18)}<span>Accueil</span></a>`+MENU.map(([titre,liens])=>{
    const l=liens.filter(([c])=>present(c));
    return l.length?`<p>${titre}</p>`+l.map(([c,i,t])=>`<a href="${adresse(c)}">${icon(i,18)}<span>${t}</span></a>`).join(''):'';
  }).join('');
  $('.mobile-nav').innerHTML=ONGLETS.filter(([c])=>present(c)).map(([c,i,t])=>`<a href="#${c}">${icon(i)}<span>${t}</span></a>`).join('')+
    `<button type="button" id="mobile-more" aria-expanded="false" aria-controls="main-nav">${icon('more')}<span>Plus</span></button>`;
  // Le menu ouvert tient un pas d'historique, comme une feuille : le retour arrière d'Android le referme, sans changer d'écran.
  const ouvert=()=>document.body.classList.contains('nav-open'),pasMenu=pasDeFeuille('menu',{get open(){return ouvert()},close:fermerMenu});
  // Un lien du menu ou de la barre : vers un autre écran, le pas reste derrière et le retour le sautera.
  // Le lien de l'écran où l'on est déjà ne mène nulle part : le pas est rendu, et rien d'autre ne bouge dans l'historique.
  // Une action d'Android (PDF, audio, Tawfeex) part d'abord : son pas n'est rendu qu'ensuite.
  // Sur l'iPhone et dans le navigateur, Tawfeex est une vraie page, parfois longue à venir : rendre le pas l'empêcherait d'arriver. Elle prend donc sa place dans l'historique.
  const suivre=ev=>{
    const a=ev.target.closest('a');if(!a||!ouvert())return;
    const vers=a.getAttribute('href');fermerMenu();
    if(vers===location.hash){ev.preventDefault();pasMenu.rendre()}
    else if(/^\/actions\//.test(vers))setTimeout(()=>pasMenu.rendre(),300);
    else if(dehors(vers)&&history.state?.menu){ev.preventDefault();location.replace(vers)}
  };
  menu.addEventListener('click',suivre);
  $('.mobile-nav').addEventListener('click',suivre);
  // Pour que l'on voie que le menu continue, son bord du bas coupe une ligne de texte en son milieu : sa hauteur diminue juste ce qu'il faut.
  // La coupe se mesure sous la borne du moment (celle de l'affichage agrandi aussi), puis passe avant elle.
  const etroit=matchMedia('(max-width:900px)');
  const couper=()=>{
    menu.classList.remove('menu-coupe');menu.style.removeProperty('--menu-coupe');
    if(!ouvert()||!etroit.matches||menu.scrollHeight<=menu.clientHeight+1)return;
    const bas=[...menu.querySelectorAll('a span')].map(e=>e.offsetTop+e.offsetHeight-8).filter(y=>y>0&&y<=menu.clientHeight);
    if(bas.length){menu.style.setProperty('--menu-coupe',Math.round(Math.max(...bas))+2+'px');menu.classList.add('menu-coupe')}
  };
  // L'écran change de taille : la coupe se recalcule. Devenu large (appareil tourné), il montre le menu en colonne : celui-ci n'a plus de pas à tenir.
  addEventListener('resize',()=>{if(ouvert()&&!etroit.matches){fermerMenu();pasMenu.rendre()}else couper()});
  $('#theme').addEventListener('click',()=>{Reglages.suivant();if(ecran().p==='parametres')route()});
  $('#mobile-more').addEventListener('click',()=>{
    if(ouvert()){fermerMenu();pasMenu.rendre();return}
    document.body.classList.add('nav-open');
    $('#mobile-more').setAttribute('aria-expanded','true');
    couper();menu.scrollTop=0;menu.querySelector('a').focus({preventScroll:true});pasMenu.prendre();
  });
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&ouvert()){fermerMenu();pasMenu.rendre();$('#mobile-more').focus()}});
  // Toucher à côté du menu le referme, sans rien déclencher dessous ; la barre du bas reste à portée de doigt.
  document.addEventListener('click',ev=>{
    if(!ouvert()||ev.target.closest('#main-nav,.mobile-nav,dialog'))return;
    ev.preventDefault();ev.stopPropagation();fermerMenu();pasMenu.rendre();
  },true);
  $('.skip').addEventListener('click',ev=>{ev.preventDefault();main.focus()});
}

/* Petites briques communes aux écrans. */
const utility=(cible,image,titre,sous='')=>`<a class="t-entry" href="${e(adresse(cible))}"><span class="t-disc">${icon(image)}</span><span><strong>${e(titre)}</strong>${sous?`<small>${e(sous)}</small>`:''}</span>${icon('arrow',17)}</a>`;
const discreetLink=(cible,titre)=>`<a class="t-inline" href="${e(adresse(cible))}">${e(titre)} ${icon('arrow',16)}</a>`;
const section=(titre,lien='')=>`<div class="t-head"><h2>${e(titre)}</h2>${lien}</div>`;
/* Dans l'application Android, l'enregistrement passe par le sélecteur de documents ; ailleurs, par le navigateur. */
function download(nom,texte,type='application/json'){
  if(nativeEdition&&window.TurathSave&&type==='application/json'){window.TurathSave.postMessage(texte);return}
  const url=URL.createObjectURL(new Blob([texte],{type})),a=document.createElement('a');
  a.href=url;a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

/* Envoyer un texte : le partage d'Android, sinon celui du navigateur, sinon le presse-papiers. */
async function partager(texte,titre='TURÂTH'){
  if(nativeEdition&&window.TurathKamil)try{window.TurathKamil.postMessage(JSON.stringify({op:'partager',i:0,texte}));return}catch{}
  if(navigator.share)try{await navigator.share({title:titre,text:texte});return}catch(err){if(err.name==='AbortError')return}
  try{await navigator.clipboard.writeText(texte);notice('C’est copié : colle-le où tu veux.')}catch{notice('L’envoi n’est pas possible ici.')}
}

/* Une feuille prend un pas d'historique en s'ouvrant : le retour arrière d'Android la referme, au lieu de quitter l'écran qui est dessous.
   Elle rend ce pas en se refermant, et ce retour-là n'est pas immédiat. Un seul gardien tient donc les pas de toutes les feuilles :
   - une feuille en ouvre une autre : la seconde reprend le pas de la première, sans aucun retour ;
   - elle mène à un autre écran : son pas reste derrière, et le retour arrière le saute ;
   - un autre écran s'ouvre pendant qu'un retour est en chemin : il ramène à l'écran d'avant, et l'on retourne aussitôt là où l'on allait ;
   - une feuille s'ouvre pendant qu'un retour, ou un changement d'écran, est en chemin : elle reste ouverte, et prend son pas à l'arrivée ;
   - deux feuilles sont l'une sur l'autre : le retour arrière ne referme que celle du dessus.
   Le pas d'une feuille porte son nom, et « dessus » dit à laquelle est celui où l'on se trouve. */
const pasDeFeuille=(()=>{
  const toutes=[];let chemin=null,tri=0,rang=0,connue=location.hash;
  const etat=()=>history.state||{},pied=()=>etat().dessus&&(toutes.find(f=>f.cle===etat().dessus)||{cle:etat().dessus,boite:{open:false}});
  // Un autre écran s'ouvre, et la coque ne l'a pas encore numéroté : elle effacerait un pas pris maintenant.
  const naissant=()=>location.hash!==connue&&!Number.isInteger(etat().pas);
  // Celles qui attendent leur pas, dans l'ordre où elles se sont ouvertes : la dernière sera au-dessus.
  const attendues=()=>toutes.filter(f=>f.attend&&f.boite.open).sort((a,b)=>a.rang-b.rang);
  function poser(f){
    const s={...etat()},p=pied(),nouveau=!p||p!==f&&p.boite.open,reste=nouveau&&s[f.cle];
    f.attend=false;delete s[f.cle];
    if(!nouveau){p.pris=false;delete s[p.cle]}  // le pas d'une feuille refermée est sous nos pieds : celle-ci le reprend
    try{
      if(reste)history.replaceState(s,'');  // un ancien pas de la même feuille ne doit pas la tenir ouverte
      history[nouveau?'pushState':'replaceState']({...s,[f.cle]:1,dessus:f.cle},'');f.pris=true;f.adresse=location.hash;
    }catch{f.pris=false}
  }
  function partir(){clearTimeout(tri);chemin={adresse:location.hash,pas:etat().dessus,vers:'',oubli:setTimeout(()=>{chemin=null;suite()},4000)};history.back()}
  /* Le retour arrière, ou un autre écran : une feuille dont le pas n'est plus là se referme. Celle qui vient de s'ouvrir ici, et attend le sien, reste. */
  function refermer(){
    for(const f of toutes)if(!etat()[f.cle]){
      f.pris=false;if(f.attend&&f.adresse===location.hash)continue;
      f.attend=false;if(f.boite.open)f.boite.close();
    }
  }
  /* Rien n'est en chemin : une feuille qui attendait prend son pas ; sinon, le pas d'une feuille refermée se saute. */
  function suite(essai=0){
    if(chemin)return;
    const l=attendues(),p=pied();
    if(l.length&&naissant()&&essai<5)setTimeout(suite,40,essai+1);
    else if(l.length)l.forEach(poser);
    else if(p&&!p.boite.open&&!p.pris)partir();
  }
  addEventListener('popstate',()=>{
    if(chemin){
      if(location.hash!==chemin.adresse){chemin.vers=location.hash;return}
      if(etat().dessus===chemin.pas)return;  // toujours sur le pas à quitter : un appui sur l'onglet où l'on est déjà, et non l'arrivée
      const {vers}=chemin;clearTimeout(chemin.oubli);chemin=null;
      if(vers){
        const a=suites.get(location.hash);if(a&&!tenu())garder.suivre(a);  // l'écran que l'on quitte, lui, garde l'adresse où il en était
        connue='';location.hash=vers;return;  // l'autre renaît : la coque va le numéroter de nouveau
      }
    }
    refermer();suite();
  });
  addEventListener('hashchange',()=>{
    connue=location.hash;
    if(chemin){if(location.hash!==chemin.adresse)chemin.vers=location.hash;return}
    refermer();setTimeout(suite);
  });
  const garder=(cle,boite)=>{
    const f={cle,boite,pris:false,attend:false,adresse:''};toutes.push(f);
    return {
      /* La feuille s'ouvre. */
      prendre(){
        if(!chemin&&!naissant()&&!attendues().length)return poser(f);
        f.attend=true;f.rang=++rang;f.adresse=location.hash;if(!chemin)setTimeout(suite,40);
      },
      /* La feuille vient de se refermer. Son pas est rendu un instant après, s'il est toujours sous nos pieds : une autre feuille a pu le reprendre, un autre écran s'ouvrir. */
      rendre(){
        if(boite.open)return;  // déjà rouverte
        f.attend=false;if(!f.pris)return;
        clearTimeout(tri);tri=setTimeout(()=>{
          const p=pied();for(const x of toutes)if(!x.boite.open)x.pris=false;
          if(!chemin&&p&&!p.boite.open&&p.adresse===location.hash)partir();
        });
      }
    };
  };
  /* L'adresse d'un écran qui avance sans qu'on le quitte : dans le Coran, elle suit le verset.
     Tant que le pas d'une feuille est tenu, elle attend : ce pas est à l'adresse où il a été pris, et c'est là qu'il est rendu.
     Un autre écran s'ouvre avant : « suites » garde l'adresse qui attendait, et le retour y ramène, au lieu de revenir en arrière dans la lecture. */
  const suites=new Map(),tenu=()=>toutes.some(f=>etat()[f.cle]);
  // Ce retour arrive d'abord sur le pas resté derrière, puis le saute ; l'écran se redessine une fois ou deux en chemin.
  let revenu='';
  // Le pas rendu, l'adresse rattrape l'écran, une fois ce retour fini : chaque feuille l'a d'abord reconnu à l'adresse où elle avait pris son pas.
  const rattraper=()=>setTimeout(()=>{const a=suites.get(location.hash);if(a&&!tenu())garder.suivre(a)});
  addEventListener('popstate',()=>{if(tenu()&&suites.has(location.hash))revenu=location.hash;rattraper()});
  addEventListener('hashchange',()=>{if(location.hash!==revenu)revenu='';rattraper()});
  /* L'écran est maintenant à cette adresse. */
  garder.suivre=(adresse,s=history.state)=>{
    if(tenu())return void suites.set(location.hash,adresse);
    // Plus rien n'attend, ni à l'adresse que l'on quitte, ni à celle où l'on arrive : ce qui y attendait date d'une autre visite.
    suites.delete(location.hash);history.replaceState(s,'',adresse);suites.delete(location.hash);
    connue=location.hash;if(chemin&&chemin.vers)chemin.vers=connue;  // ce n'est pas un autre écran qui s'ouvre
  };
  /* L'adresse à montrer quand un écran se dessine : la sienne, ou celle où il en était quand on l'a quitté. */
  garder.reprise=()=>{
    const h=location.hash,a=(tenu()||revenu===h)&&suites.get(h);
    if(!a)suites.delete(h);
    return a||h;
  };
  /* La page s'ouvre. Si Android l'avait fermée une feuille ouverte, on revient sur le pas de cette feuille, qui n'est plus là :
     il se rend aussitôt, sinon le premier retour arrière semblerait ne rien faire. */
  garder.demarrer=()=>{try{Object.keys(etat()).some(k=>k!=='pas')?history.back():history.replaceState({pas:0},'')}catch{}};
  /* Chaque écran reçoit un numéro à sa naissance. Vrai s'il l'avait déjà : on y revient. Un pas de feuille resté derrière garde sa marque. */
  let numero=0;
  garder.numeroter=()=>{
    const s=history.state;if(Number.isInteger(s?.pas))return true;
    try{history.replaceState({...(s?.dessus&&s),pas:++numero},'')}catch{}
    return false;
  };
  return garder;
})();

/*@@MODULES@@*/

/* On revient à la page précédente là où on l'avait laissée ; une page ouverte par un lien commence en haut. */
const places=new Map();
addEventListener('hashchange',ev=>{
  const avant=new URL(ev.oldURL).hash,retour=pasDeFeuille.numeroter();
  places.set(avant,scrollY);
  fermerMenu();route();main.focus({preventScroll:true});
  const y=retour?places.get(location.hash)||0:0;
  scrollTo(0,y);
  // Un écran rempli après coup (livres, images) n'a pas encore sa hauteur : on y revient dès qu'il l'a.
  if(y&&scrollY<y-2){const ici=location.hash,fin=Date.now()+900,suivre=()=>{if(location.hash!==ici||Date.now()>fin)return;scrollTo(0,y);if(scrollY<y-2)requestAnimationFrame(suivre)};requestAnimationFrame(suivre)}
});
async function demarrer(){
  if('scrollRestoration'in history)history.scrollRestoration='manual';
  Reglages.appliquer();
  habiller();
  Quran.init({route,notice,present,partager});
  // Les feuilles du Coran prennent leur pas d'historique à la même brique que les autres.
  Quran.feuilles(pasDeFeuille);
  for(const f of tous('avant'))await f();
  pret=true;
  pasDeFeuille.demarrer();
  route();
  if(!nativeEdition&&/^https?:$/.test(location.protocol)){
    const l=document.createElement('link');l.rel='manifest';l.href='./manifest.webmanifest';document.head.append(l);
    if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notice('Mode hors connexion non activé.'));
  }
}
demarrer().catch(err=>{
  // Première visite sur le web, réseau coupé en route : les textes ne sont pas arrivés. La page repart au retour du réseau, ou d'un appui.
  if(typeof QuranData==='undefined'){
    const relire=()=>location.reload();
    main.innerHTML='<section class="arret" role="alert"><h2>Le téléchargement s’est arrêté en route.</h2><p>TURÂTH a besoin d’Internet une première fois, le temps de prendre ses textes. Ensuite, il s’en passe.</p><button type="button" class="t-go">Réessayer</button></section>';
    main.querySelector('button').addEventListener('click',relire);addEventListener('online',relire,{once:true});
    return;
  }
  // Une raison en anglais ne dit rien à la personne : la garde écrit quoi faire, et garde la raison en petit pour l'aide.
  if(!window.TurathGarde?.(err.message))main.textContent='Erreur de démarrage : '+err.message;
  setTimeout(()=>{throw err});
});
})();
