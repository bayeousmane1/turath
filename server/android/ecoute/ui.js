/* Écoute & Trajet, dans l'application : l'écran à gros boutons, la file « À suivre », ce que l'on y ajoute, la minuterie de sommeil,
   le petit lecteur des autres écrans, et ce qui se montre écran éteint.
   Les sourates viennent des récitants en ligne, un verset après l'autre ; les khassaïdes et les récitations, de ce qui est déjà
   gardé sur l'appareil. Rien n'est envoyé. */
const Ecoute=(()=>{
'use strict';
const C=EcouteCoeur,CLE='turath.ecoute.1';
/* Là où le micro écoute, et là où l'on travaille un son, la lecture se tait. Partout ailleurs elle accompagne.
   La même liste est tenue côté Android : EcouteRegles.ecran. */
const tait=(p,id)=>['apprendre','studio','direct'].includes(p)||p==='quran'&&['live','live-intelligent','voice'].includes(id);
const page=()=>$('#ec-page');
const pl=(n,un,des)=>n+' '+(n>1?des:un);
const plier=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

/* ---- Les signes ---- */
const trait=d=>`fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}`;
const plein=d=>`fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${d}`;
const SIGNES={
 jouer:plein('<path d="M8.5 5.5v13l10.5-6.5z"/>'),
 pause:plein('<path d="M7 5.5h3v13H7zM14 5.5h3v13h-3z"/>'),
 suivant:plein('<path d="M5.5 6v12l9-6z"/><path d="M18.5 5.5v13"/>'),
 precedent:plein('<path d="M18.5 6v12l-9-6z"/><path d="M5.5 5.5v13"/>'),
 attente:trait('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>'),
 casque:trait('<path d="M4.5 14.5v-2.5a7.5 7.5 0 0 1 15 0v2.5"/><path d="M4.5 14.5a2 2 0 0 1 2-2h1v7h-1a2 2 0 0 1-2-2zM19.5 14.5a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z"/>'),
 lune:trait('<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>'),
 boucle:trait('<path d="M17 3.5l3 3-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12"/><path d="M7 20.5l-3-3 3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>'),
 voix:trait('<path d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3z"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>'),
 grand:trait('<path d="M4 9.5v-5.5h5.5M20 9.5v-5.5h-5.5M4 14.5v5.5h5.5M20 14.5v5.5h-5.5"/>'),
 croix:trait('<path d="M6 6l12 12M18 6L6 18"/>'),
 plus:trait('<path d="M12 5v14M5 12h14"/>'),
 coche:trait('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
 haut:trait('<path d="M6 14.5l6-6 6 6"/>'),
 bas:trait('<path d="M6 9.5l6 6 6-6"/>'),
 corbeille:trait('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10 11v5M14 11v5"/>'),
 recul:trait('<path d="M14.5 6l-6 6 6 6"/>'),
 avance:trait('<path d="M9.5 6l6 6-6 6"/>'),
 crayon:trait('<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/><path d="M14 7l3 3"/>'),
 ecran:trait('<path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4"/><circle cx="12" cy="12" r="3.5"/>'),
 garder:trait('<path d="M6.5 4.5h11v15l-5.5-3.5-5.5 3.5z"/>'),
 lettres:trait('<path d="M3.5 18.5l5-13 5 13M5.2 14h6.6M15.5 18.500l2.750-7 2.750 7M16.400 16.200h3.700"/>'),
 suivre:trait('<path d="M4 6h10M4 11h16M4 16h16M4 21h8" stroke-opacity=".55"/><path d="M4 11h16" stroke-width="3"/>')
};
const signe=(nom,t=24)=>`<svg class="ec-s ec-s-${nom}" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true" ${SIGNES[nom]}</svg>`;
const touche=(op,dedans,classe='',plus='')=>`<button type="button" data-ec="${op}"${classe?` class="${classe}"`:''}${plus}>${dedans}</button>`;
const dit=t=>` aria-label="${e(t)}"`;

/* ---- Ce qui est lu une fois ---- */
let sourates=null,comptes=null,juz=null,corps=null,son=null;
let fil=null;  // le texte qui suit la voix, en grand écran
let entendu=false,grand=false,edition=false,alerte='',horloge=0,repos=0,venu=false;
let catalogue=[],connus=new Map,charges=false;
let onglet='sourates',mots='',feuilleNom='';
const lire=()=>{try{return JSON.parse(localStorage.getItem(CLE))}catch{return null}};
const ecrire=m=>{try{localStorage.setItem(CLE,JSON.stringify(m))}catch{}};
let maitres=null;
const maitre=id=>{try{maitres??=new Map(PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES).maitres.map(m=>[m.id,m.nom]))}catch{maitres=new Map}return maitres.get(id)||id};
/* Un court silence, fabriqué ici : il ouvre le son dans le geste, sur iPhone, avant qu'une piste gardée ne soit lue. */
let muet='';
function silence(){
 if(muet)return muet;
 const n=2205,o=new DataView(new ArrayBuffer(44+n*2)),mot=(p,s)=>[...s].forEach((c,i)=>o.setUint8(p+i,c.charCodeAt(0)));
 mot(0,'RIFF');o.setUint32(4,36+n*2,true);mot(8,'WAVEfmt ');o.setUint32(16,16,true);o.setUint16(20,1,true);o.setUint16(22,1,true);
 o.setUint32(24,22050,true);o.setUint32(28,44100,true);o.setUint16(32,2,true);o.setUint16(34,16,true);mot(36,'data');o.setUint32(40,n*2,true);
 return muet=URL.createObjectURL(new Blob([o],{type:'audio/wav'}));
}
async function blob(p){
 if(p.t==='o'&&typeof OeuvresMagasin!=='undefined'){
  const x=await OeuvresMagasin.fiche(p.id),t=x?.f.pistes.find(y=>y.id===p.p);
  return t?await OeuvresMagasin.son(t)||null:null;
 }
 if(p.t==='l'&&typeof LivresMagasin!=='undefined')return LivresMagasin.fichier(p.id,'audio');
 return null;
}
function pret(){
 if(son)return;
 corps=Quran.reading().corpus;sourates=corps.data.surahs;comptes=sourates.map(s=>s.count);juz=corps.data.juz;
 const audio=new Audio,avance=new Audio;
 audio.preload='auto';
 son=EcouteMoteur.creer({audio,avance,son:blob,dire:nouvelles,garder:m=>{ecrire(m);if(son)signaler(true)},avis:prevenir,enLigne:()=>navigator.onLine!==false,silence});
 son.charger(C.memoire(lire(),comptes));
 fil=EcouteSuivi.creer({son,corps:()=>corps,change:()=>{if(ecran().p==='ecoute')peindre()}});
}
/* Les sons qui sont sur l'appareil : les voix des œuvres, et les récitations jointes aux livres. */
async function recenser(){
 const l=[];
 try{
  if(typeof OeuvresMagasin!=='undefined'){
   const la=new Set(await OeuvresMagasin.agir('sons','getAllKeys'));
   for(const x of await OeuvresMagasin.liste())for(const p of x.f.pistes)if(la.has(p.sha256))
    l.push({piste:{t:'o',id:x.f.id,p:p.id},titre:x.f.titre,arabe:x.f.arabe||'',sous:`${maitre(x.f.maitre)} · ${p.nom}`,duree:p.duree});
  }
  if(typeof LivresMagasin!=='undefined')for(const f of await LivresMagasin.fiches())if(f.audio)
   l.push({piste:{t:'l',id:f.id},titre:f.titre||'Livre',arabe:'',sous:f.audio.nom||'Récitation jointe',duree:0});
 }catch{}
 catalogue=l.filter(x=>C.piste(x.piste,comptes));
 connus=new Map(catalogue.map(x=>[C.cle(x.piste),x]));charges=true;
 if(ecran().p==='ecoute'){peindre(true);if(feuilleNom==='ajout')peindreListe()}
 mini();
}

/* ---- Dire une piste ---- */
function nommer(x){
 if(x.t==='s'){
  const s=sourates[x.s-1];
  return {titre:s.name,arabe:s.ar,sous:C.entiere(x,comptes)?pl(s.count,'verset','versets'):x.de===x.a?'verset '+x.de:`versets ${x.de} à ${x.a}`};
 }
 const c=connus.get(C.cle(x));
 if(c)return {titre:c.titre,arabe:c.arabe,sous:c.sous,duree:c.duree};
 return {titre:x.t==='o'?'Khassaïde ou œuvre':'Récitation d’un livre',arabe:'',sous:charges?'Ce son n’est plus sur l’appareil':'…',absent:charges};
}
const maVoix=()=>Recitants.sure(son.memoire.voix),voixCourte=()=>Recitants.titre(maVoix());
/* La ligne qui change pendant la lecture : le verset, ou le temps. */
function enCours(p){
 const x=p.piste,v=p.verset;
 if(x.t==='s'){
  if(v?.b)return 'Basmala';
  return C.entiere(x,comptes)?`Verset ${v.a} / ${comptes[x.s-1]}`:`Verset ${v.a} · de ${x.de} à ${x.a}`;
 }
 const duree=p.duree||connus.get(C.cle(x))?.duree||0;
 return duree?`${C.mn(p.ms)} / ${C.mn(duree)}`:C.mn(p.ms);
}
function part(p){
 if(p.piste.t==='s')return p.pas?p.n/p.pas:0;
 const duree=p.duree||connus.get(C.cle(p.piste))?.duree||0;
 return duree?Math.min(1,p.ms/duree):0;
}

/* ---- Ce que le lecteur annonce ---- */
const MOTS={
 fin:'La liste est terminée.',
 reseau:'Le réseau manque : la lecture est en pause. Touche Écouter quand il revient.',
 absent:'Un son n’est plus sur l’appareil : piste passée.',
 voix:'Cette voix n’a pas encore cette sourate : piste passée.',
 illisible:'Un son ne se lit pas sur cet appareil : piste passée.',
 geste:'Touche Écouter pour lancer le son.',
 sommeil:'Minuterie : la lecture s’est arrêtée.'
};
function prevenir(a){
 if(a==='verset'){alerte=`Le verset ${son.manque} n’a pas pu être chargé avec cette voix : il a été passé.`;notice(alerte);return}
 if(a==='trou'){const [de,au]=son.manque.split(':')[1].split('-');alerte=`Cet enregistrement n’a pas ${au?`les versets ${de} à ${au}`:`le verset ${de}`} en entier : la lecture continue après.`;notice(alerte);return}
 if(MOTS[a])notice(MOTS[a]);
}
function nouvelles(){
 const s=son.etat();
 if(s==='lecture'||s==='attente')entendu=true;
 signaler();mini();
 if(ecran().p==='ecoute')peindre();
}

/* ---- Écran éteint : la piste se montre et se commande sur l'écran verrouillé, dans l'avis, au casque ----
   Sur Android, le service d'écoute tient aussi le son en vie ; ailleurs (iPhone, navigateur), le navigateur s'en charge. */
let ditDehors='{"etat":"arret"}',ditQuand=0;  // tant que rien ne s'est entendu, il n'y a rien à dire au service
const GESTES={lire:()=>son.reprendre(),pause:()=>son.pause(),avant:()=>son.precedent(),apres:()=>son.suivant(),arret:()=>fermerSon()};
function signaler(encore){
 const pont=nativeEdition&&window.TurathEcoute,dehors=!nativeEdition&&navigator.mediaSession;
 if(!pont&&!dehors)return;
 const s=son.etat(),p=son.position(),tenu=p&&entendu&&!son.cede&&['lecture','attente','pause'].includes(s);
 let m={etat:'arret'};
 if(tenu){const t=nommer(p.piste);m={etat:s==='pause'?'pause':'lecture',titre:t.titre,sous:p.piste.t==='s'?`${enCours(p)} · ${voixCourte()}`:t.sous}}
 const texte=JSON.stringify(m);
 // Dans un son long, rien ne change pendant des minutes : la page redit où elle en est, et le service garde l'appareil éveillé.
 if(texte===ditDehors&&!(encore&&pont&&m.etat==='lecture'&&Date.now()-ditQuand>240000))return;
 ditQuand=Date.now();
 // Un autre lecteur a pris la place : il dit lui-même ce qui s'entend. On ne lui coupe rien.
 if(dehors&&m.etat==='arret'&&son.cede){ditDehors=texte;return}
 ditDehors=texte;
 if(dehors)return afficher(dehors,m);
 if(!pont.onmessage)pont.onmessage=ev=>{if(entendu&&!son.cede)GESTES[ev.data]?.()};
 try{pont.postMessage(texte)}catch{}
}
function afficher(dehors,m){
 const geste=(n,g)=>{try{dehors.setActionHandler(n,g)}catch{}};  // chaque navigateur a sa liste de commandes
 try{
  dehors.playbackState={lecture:'playing',pause:'paused',arret:'none'}[m.etat];
  const photo=son.position()?.piste.t==='s'&&Recitants.photo(maVoix());
  dehors.metadata=m.titre?new MediaMetadata({title:m.titre,artist:m.sous,album:'TURÂTH · Écoute & Trajet',...(photo?{artwork:[{src:photo,sizes:'400x400',type:'image/jpeg'}]}:{})}):null;
 }catch{}
 for(const [n,g] of Object.entries({play:'lire',pause:'pause',previoustrack:'avant',nexttrack:'apres',stop:'arret'}))geste(n,m.titre?()=>GESTES[g]():null);
 // Sur iPhone, les sauts de quelques secondes prendraient la place de « piste précédente » et « piste suivante » : on ne les pose pas.
 for(const n of ['seekto','seekbackward','seekforward'])geste(n,null);
 try{dehors.setPositionState?.()}catch{}
}
function fermerSon(){son.pause();entendu=false;mini();signaler();if(ecran().p==='ecoute')peindre()}
/* En grand écran, l'écran reste allumé si on le veut : c'est le téléphone posé sur le tableau de bord. */
let veilleDite='';
function veiller(){
 const v=!!(grand&&son?.memoire.veille&&!document.hidden),plein=v&&texteSeul(),dite=v+'|'+plein;
 if(dite===(veilleDite||'false|false'))return;
 veilleDite=dite;
 if(nativeEdition)try{window.TurathKamil?.postMessage(JSON.stringify({i:0,op:'ecran',veille:v,plein}))}catch{}
 else window.TurathWeb?.veille?.(v);
}
document.addEventListener('visibilitychange',()=>{if(son){veiller();if(!document.hidden&&ecran().p==='ecoute')peindre()}});

/* ---- L'écran ---- */
const ETATS={lecture:['pause','Mettre en pause'],attente:['attente','Chargement : mettre en pause'],pause:['jouer','Écouter'],fini:['jouer','Réécouter la liste'],vide:['jouer','Écouter']};
function vide(){
 return `<section class="ec-une">
  <div class="ec-halo" aria-hidden="true">${signe('casque',44)}</div>
  <h1>Écoute &amp; Trajet</h1>
  <p>Choisis ce que tu veux entendre. La lecture s’enchaîne toute seule, écran éteint, et se commande au casque.</p>
  <div class="ec-portes">
   ${touche('feuille:ajout:sourates',`<b>${signe('plus',20)}</b><span><strong>Des sourates</strong><small>Une, plusieurs, ou tout le Coran</small></span>`)}
   ${touche('feuille:ajout:juz',`<b>${signe('plus',20)}</b><span><strong>Un juz</strong><small>Les trente parts du mushaf</small></span>`)}
   ${touche('feuille:ajout:sons',`<b>${signe('plus',20)}</b><span><strong>Khassaïdes &amp; œuvres</strong><small>Les sons gardés sur cet appareil</small></span>`)}
  </div>
  <p class="ec-note">Au volant, prépare ta liste avant de partir.</p>
 </section>`;
}
const boutons={
 touches:suit=>`<div class="ec-touches">
   ${touche('precedent',signe('precedent',34),'ec-cote',dit('Piste précédente'))}
   ${suit?touche('glisser:-1',signe('recul',22)+'<span id="ec-moins"></span>','ec-fin',' id="ec-recul"'):''}
   ${touche('basculer',signe('jouer',46),'ec-jouer',' id="ec-jouer"')}
   ${suit?touche('glisser:1',signe('avance',22)+'<span id="ec-plus"></span>','ec-fin',' id="ec-avant"'):''}
   ${touche('suivant',signe('suivant',34),'ec-cote',' id="ec-suivant"'+dit('Piste suivante'))}
  </div>`,
 reglages:suit=>`<div class="ec-reglages">
   ${touche('feuille:sommeil',signe('lune',20)+'<span id="ec-dodo"></span>','ec-puce',' id="ec-b-dodo"')}
   ${touche('repete',signe('boucle',20)+'<span id="ec-repete"></span>','ec-puce',' id="ec-b-repete"')}
   ${touche('feuille:voix','<span class="ec-med"></span><span id="ec-voix"></span>','ec-puce ec-seul-s')}
   ${son.position()?.piste.t==='l'?'':`<a class="ec-puce ec-seul-s" href="#ecoute/grand" data-ec="suivre">${signe('suivre',20)}<span>Suivre le texte</span></a>`}
   ${suit?touche('feuille:texte',signe('lettres',20)+'<span>Texte</span>','ec-puce ec-seul-g'):''}
   ${touche('veille',signe('ecran',20)+'<span>Écran allumé</span>','ec-puce ec-seul-g',' id="ec-b-veille"')}
  </div>`,
 avance:'<div class="ec-avance" id="ec-avance" role="progressbar" aria-label="Avancement de la piste" aria-valuemin="0" aria-valuemax="100"><i></i></div>',
 sortir:()=>`<div class="ec-haut">
   <p class="ec-heure" id="ec-heure"></p>
   ${touche('sortir',signe('croix',26),'ec-sortir',dit('Quitter le grand écran'))}
  </div>`
};
/* Écran allumé : le texte tient toute la scène ; les commandes sont posées dessus, et s'effacent. */
const manuscrit=()=>`<section class="ec-scene" id="ec-scene" aria-label="Lecture en cours">
  <div class="ec-fil${fil.main?fil.long?' ec-long':'':' ec-theatre'}" id="ec-fil" role="region" aria-label="Le texte récité" tabindex="0">${fil.dedans()}</div>
  ${EcouteSuivi.COINS}
  <div class="ec-tete-s">
   <div class="ec-cartouche">${EcouteSuivi.CARTOUCHE.join('')}<div class="ec-noms"><h2 class="ec-titre" id="ec-titre"></h2><div class="ec-nom-ar">${EcouteSuivi.rosace()}<p class="ec-ar" id="ec-ar" lang="ar" dir="rtl"></p></div></div></div>
   <div class="ec-qui"><span class="ec-med"></span><p class="ec-sous" id="ec-sous" role="status"></p></div>
  </div>
  <p class="ec-rang" id="ec-rang"></p>
  <p class="ec-alerte" id="ec-alerte" hidden></p>
  <div class="ec-commandes">${boutons.touches(true)}${boutons.reglages(true)}</div>
  ${boutons.avance}
  ${boutons.sortir()}
 </section>`;
function scene(suit){
 return suit?manuscrit():`<section class="ec-scene" id="ec-scene" aria-label="Lecture en cours">
  ${boutons.sortir()}
  <p class="ec-rang" id="ec-rang"></p>
  <p class="ec-ar" id="ec-ar" lang="ar" dir="rtl"></p>
  <h2 class="ec-titre" id="ec-titre"></h2>
  <p class="ec-sous" id="ec-sous" role="status"></p>
  ${boutons.avance}
  <p class="ec-alerte" id="ec-alerte" hidden></p>
  ${boutons.touches(false)}
  <div class="ec-pas">
   ${touche('glisser:-1',signe('recul',18)+'<span id="ec-moins"></span>','ec-fin',' id="ec-recul"')}
   ${touche('glisser:1','<span id="ec-plus"></span>'+signe('avance',18),'ec-fin',' id="ec-avant"')}
  </div>
  ${boutons.reglages(false)}
 </section>`;
}
function suite(){
 const m=son.memoire,x=C.mesure(m.file);
 const quoi=[pl(x.pistes,'piste','pistes'),x.versets?pl(x.versets,'verset','versets'):'',x.sons?pl(x.sons,'son','sons'):''].filter(Boolean).join(' · ');
 return `<section class="ec-suite" aria-label="À suivre">
  <div class="ec-ligne-t"><h2>À suivre</h2><small>${quoi}</small></div>
  <ol class="ec-file" id="ec-file">${m.file.map((p,k)=>{
   const t=nommer(p),ici=k===m.i;
   return `<li${ici?' aria-current="true"':''}${t.absent?' class="ec-absent"':''}>
    ${touche('aller:'+k,`<b>${ici?signe(son.etat()==='lecture'?'pause':'jouer',18):k+1}</b><span><strong>${e(t.titre)}</strong><small>${e(t.sous)}</small></span>${t.arabe?`<i lang="ar" dir="rtl">${e(t.arabe)}</i>`:''}`,'ec-piste',dit(`${t.titre}, ${t.sous}`))}
    ${edition?`<span class="ec-outils">${touche('monter:'+k,signe('haut',20),'',dit('Monter '+t.titre)+(k?'':' disabled'))}${touche('descendre:'+k,signe('bas',20),'',dit('Descendre '+t.titre)+(k<m.file.length-1?'':' disabled'))}${touche('oter:'+k,signe('corbeille',20),'',dit('Retirer '+t.titre))}</span>`:''}
   </li>`}).join('')}</ol>
  <div class="ec-pied">
   ${touche('feuille:ajout',signe('plus',20)+' Ajouter','ec-or')}
   ${touche('modifier',signe(edition?'coche':'crayon',19)+(edition?' Terminé':' Modifier'),'ec-contour',` aria-pressed="${edition}"`)}
   ${touche('feuille:garder',signe('garder',19)+' Garder la liste','ec-contour')}
   ${edition?touche('feuille:vider',signe('corbeille',19)+' Tout vider','ec-contour ec-rouge'):''}
  </div>
 </section>`;
}
function listes(){
 const l=son.memoire.listes;
 if(!l.length)return'';
 return `<section class="ec-listes" aria-label="Mes listes"><h2>Mes listes</h2><div class="ec-rayon">${l.map((x,k)=>
  touche('feuille:liste:'+k,`<b>${signe('garder',20)}</b><span><strong>${e(x.nom)}</strong><small>${pl(x.file.length,'piste','pistes')}</small></span>`)).join('')}</div></section>`;
}
let ditPage='';
function peindre(tout){
 const z=page();
 if(!z)return;
 const m=son.memoire,suit=!!(grand&&m.veille&&m.file.length&&fil.a()),forme=suit&&!fil.main?'scène'      // d'une sourate à l'autre, la scène reste : seul le texte y change
  :[suit,m.file.map(C.cle).join(),m.i,edition,charges,m.listes.map(l=>l.nom+l.file.length).join(),!grand&&son.etat()==='lecture',grand].join('|');
 if(tout||forme!==ditPage){
  ditPage=forme;
  const y=scrollY;
  z.className='t-page ec'+(grand?' ec-plein':'')+(suit?' ec-texte':'')+(suit&&fil.main?' ec-main':'');
  z.innerHTML=m.file.length?`<header class="ec-tete"><h1>Écoute &amp; Trajet</h1><a class="ec-rond" href="#ecoute/grand" data-ec="entrer"${dit('Grand écran, pour la voiture')}>${signe('grand',22)}</a></header>${scene(suit)}${suite()}${listes()}`:vide()+listes();
  if(!tout)scrollTo(0,y);
  reglerTexte();
  if(suit)fil.poser($('#ec-fil'));
  fil.battre(suit);
  veiller();if(grand&&(tout||!document.body.classList.contains('ec-repos')))reposer();
 }else if(suit)fil.changer();
 vivant();
}
/* La grandeur des lettres, ce qui s'écrit sous chaque ligne (la phonétique, la traduction), et l'ambiance. */
function reglerTexte(){
 const z=page(),v=son.memoire.vue;
 if(!z)return;
 z.style.setProperty('--ec-t',String([.8,1,1.22,1.5][v.t]));
 z.dataset.c=v.c;
 z.classList.toggle('ec-sans-ph',!v.ph);z.classList.toggle('ec-sans-fr',!v.fr);
}
/* Ce qui bouge sans que l'écran change de forme : le titre, le verset, l'avancée, les boutons. */
function vivant(){
 const z=$('#ec-scene'),p=son.position();
 if(!z||!p)return;
 const m=son.memoire,s=son.etat(),t=nommer(p.piste),verset=p.piste.t==='s';
 const mettre=(id,texte)=>{
  const x=$('#'+id);
  if(!x||x.textContent===texte)return;
  if(id==='ec-titre'&&x.textContent&&texteSeul()&&!matchMedia('(prefers-reduced-motion: reduce)').matches)x.parentElement.animate?.([{opacity:0},{opacity:1}],{duration:900,easing:'ease-out'});
  x.textContent=texte;
 };
 z.dataset.etat=s;z.dataset.sorte=p.piste.t;
 mettre('ec-rang',s==='fini'?'Liste terminée':`Piste ${p.i+1} / ${p.total}`);
 mettre('ec-ar',t.arabe||'');for(const x of [$('#ec-ar'),$('.ec-nom-ar')])if(x)x.hidden=!t.arabe;
 mettre('ec-titre',t.titre);
 mettre('ec-sous',s==='fini'?'Touche Écouter pour la reprendre.':s==='attente'&&!navigator.onLine?'Le réseau manque : la lecture reprend dès qu’il revient.':texteSeul()?verset?voixCourte():t.sous:verset?`${enCours(p)} · ${voixCourte()}`:`${enCours(p)} · ${t.sous}`);      // le numéro est déjà dans l'étoile du cadre
 const a=$('#ec-avance'),pc=Math.round(part(p)*1000)/10;
 a.style.setProperty('--ec-part',pc+'%');a.setAttribute('aria-valuenow',String(Math.round(pc)));
 const [image,nom]=ETATS[s],b=$('#ec-jouer');
 if(b.dataset.image!==image){b.dataset.image=image;b.innerHTML=signe(image,46)}
 b.setAttribute('aria-label',nom);
 $('#ec-suivant').disabled=C.suivante(m)<0;
 mettre('ec-moins',verset?'Verset':'− 15 s');mettre('ec-plus',verset?'Verset':'+ 15 s');
 $('#ec-recul').setAttribute('aria-label',verset?'Verset précédent':'Reculer de 15 secondes');$('#ec-avant').setAttribute('aria-label',verset?'Verset suivant':'Avancer de 15 secondes');
 $('#ec-recul').disabled=verset?p.n<=0:s==='fini';$('#ec-avant').disabled=verset?p.n>=p.pas-1:s==='fini';
 const d=son.dodo;
 mettre('ec-dodo',d?.piste?'Fin de la piste':d?.fin?C.reste(d.fin-Date.now())||'Sommeil':'Sommeil');
 $('#ec-b-dodo').setAttribute('aria-pressed',String(!!d));
 mettre('ec-repete',{non:'Répéter',file:'La liste',piste:'La piste'}[m.repete]);
 $('#ec-b-repete').setAttribute('aria-pressed',String(m.repete!=='non'));
 mettre('ec-voix',voixCourte());
 const v=maVoix(),qui=v+Recitants.photo(v);for(const x of document.querySelectorAll('#ec-page .ec-med'))if(x.dataset.qui!==qui){x.dataset.qui=qui;x.innerHTML=RecitantsFeuille.medaillon(v)}
 $('#ec-b-veille').setAttribute('aria-pressed',String(m.veille));
 const al=$('#ec-alerte');al.hidden=!alerte;mettre('ec-alerte',alerte);
 if(grand)mettre('ec-heure',new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(new Date()));
}
/* Tant que l'écran d'écoute est ouvert, le temps avance sous les yeux : la minute d'un son, ce qu'il reste de la minuterie, l'heure. */
function battre(oui){
 clearInterval(horloge);horloge=0;
 if(oui)horloge=setInterval(()=>{if(!document.hidden&&ecran().p==='ecoute')vivant()},500);
}
/* En grand écran, tout se fait discret après quelques secondes sans appui : moins de lumière la nuit, moins d'appel à l'œil sur la route.
   Quand le texte suit la voix, les commandes s'effacent tout à fait : il ne reste que lui, sur l'appareil comme sur l'écran d'une salle. */
const texteSeul=()=>!!$('#ec-scene .ec-theatre');
const dormir=()=>{if(grand&&son.etat()==='lecture'&&!boite?.open)document.body.classList.add('ec-repos')};
function reposer(){
 clearTimeout(repos);
 document.body.classList.remove('ec-repos');
 if(grand)repos=setTimeout(()=>{if(son.etat()==='lecture'&&!boite?.open)dormir();else reposer()},texteSeul()?5000:12000);
}
/* Quand tout est effacé, le premier appui ne fait que rappeler les commandes : il ne presse pas un bouton que l'on ne voyait pas. */
let rappel=false,place=null;
document.addEventListener('pointerdown',()=>{if(grand){rappel=texteSeul()&&document.body.classList.contains('ec-repos');reposer()}},true);
document.addEventListener('keydown',()=>{if(grand)reposer()},true);
document.addEventListener('pointermove',ev=>{
 if(!grand||ev.pointerType!=='mouse')return;
 if(place&&Math.abs(ev.clientX-place[0])+Math.abs(ev.clientY-place[1])>4)reposer();
 place=[ev.clientX,ev.clientY];
},{passive:true});
document.addEventListener('click',ev=>{
 if(!grand)return;
 const vide=ev.target.closest?.('.ec-theatre');
 if(rappel){rappel=false;if(ev.target.closest?.('#ec-scene')){ev.stopPropagation();ev.preventDefault()}return}
 if(vide&&!vide.dataset.glisse){clearTimeout(repos);dormir()}      // un appui sur le texte : les commandes s'en vont tout de suite
},true);
/* Sur le web, le grand écran prend tout l'écran quand l'appareil le permet : c'est lui que l'on projette. */
function toutEcran(oui){
 if(nativeEdition)return;
 try{
  if(oui&&!document.fullscreenElement)document.documentElement.requestFullscreen?.({navigationUI:'hide'})?.catch?.(()=>{});
  else if(!oui&&document.fullscreenElement)document.exitFullscreen?.()?.catch?.(()=>{});
 }catch{}
}

/* ---- Le petit lecteur, sur les autres écrans ---- */
let ditMini='';
function mini(){
 let z=$('#ec-mini');
 const {p,id}=ecran(),s=son?.etat(),q=son?.position();
 const montre=q&&entendu&&!son.cede&&['lecture','attente','pause'].includes(s)&&p!=='ecoute'&&!tait(p,id);
 if(!montre){if(z?.firstChild)z.replaceChildren();ditMini='';return}
 if(!z){z=document.createElement('div');z.id='ec-mini';document.body.append(z)}
 const t=nommer(q.piste),ligne=q.piste.t==='s'?enCours(q):t.sous,marche=s!=='pause',k=[t.titre,ligne,marche].join('|');
 if(k===ditMini)return;
 ditMini=k;
 z.innerHTML=`<a href="#ecoute">${signe('casque',26)}<span><strong>${e(t.titre)}</strong><small>${e(ligne)}</small></span></a>${touche('basculer',signe(marche?'pause':'jouer',22),'ec-m-jouer',dit(marche?'Mettre en pause':'Écouter'))}${touche('taire',signe('croix',18),'ec-m-fin',dit('Fermer le lecteur'))}`;
}

/* ---- Les feuilles ---- */
let boite=null,pasF=null;
function feuille(){
 if(boite)return boite;
 const d=boite=document.createElement('dialog');
 d.id='ec-feuille';d.className='ec-feuille';document.body.append(d);
 d.addEventListener('click',ev=>{const r=d.getBoundingClientRect();if(ev.target===d&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
 d.addEventListener('close',()=>{feuilleNom='';mots='';d.replaceChildren();pasF.rendre()});
 d.addEventListener('input',ev=>{if(ev.target.id==='ec-mots'){mots=ev.target.value;peindreListe()}});
 d.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='ec-nom'){ev.preventDefault();actes.garder()}});
 // Le bouton Retour d'Android referme la feuille, au lieu de quitter l'écran qui est dessous.
 pasF=pasDeFeuille('ecoute',d);
 return d;
}
function ouvrir(nom,titre,dedans,tete=''){
 const d=feuille();
 feuilleNom=nom;
 d.setAttribute('aria-label',titre);
 d.innerHTML=`<div class="ec-f-tete"><div class="ec-f-titre"><h2>${e(titre)}</h2>${touche('fermer',signe('croix',20),'ec-f-fin',dit('Fermer'))}</div>${tete}</div>${dedans}`;
 if(!d.open){d.showModal();pasF.prendre()}
 d.scrollTop=0;
}
function fermer(){if(boite?.open)boite.close()}
const choix=(op,l,choisi)=>`<div class="ec-choix">${l.map(([v,t,s])=>touche(op+':'+v,`<span><strong>${e(t)}</strong>${s?`<small>${e(s)}</small>`:''}</span>${choisi===v?signe('coche',20):''}`,'',` aria-pressed="${choisi===v}"`)).join('')}</div>`;
function feuilleSommeil(){
 const d=son.dodo,choisi=d?.piste?'piste':d?.minutes||0;
 ouvrir('sommeil','Minuterie de sommeil',`${choix('sommeil',[[0,'Pas de minuterie'],...C.DODO.map(n=>[n,'Dans '+n+' minutes']),['piste','À la fin de cette piste']],choisi)}
  <p class="ec-aide">${son.peutBaisser?'Le son baisse doucement pendant la dernière minute, puis s’arrête. À la reprise, tu retrouves l’endroit où il a commencé à baisser.':'À l’heure choisie, le son s’arrête. Sur cet appareil, une page ne peut pas baisser le volume petit à petit : à la reprise, tu retrouves l’endroit d’une minute plus tôt.'}</p>`);
}
function feuilleTexte(){
 const v=son.memoire.vue,x=fil.plus,oui=(k,t)=>touche(`vue:${k}:${v[k]?0:1}`,`<span><strong>${t}</strong></span>${v[k]?signe('coche',20):''}`,'',` aria-pressed="${v[k]}"`);
 ouvrir('texte','Le texte',`<h3>Grandeur</h3><div class="ec-tailles">${['Petites lettres','Lettres moyennes','Grandes lettres','Très grandes lettres'].map((t,n)=>touche('vue:t:'+n,'<span aria-hidden="true">A</span>','',` aria-pressed="${v.t===n}"`+dit(t))).join('')}</div>
  <h3>Ambiance</h3><div class="ec-ambiances">${[['e','Émeraude'],['l','Lapis'],['p','Parchemin']].map(([c,t])=>touche('vue:c:'+c,`<i lang="ar" aria-hidden="true">نور</i>${t}`,'',` aria-pressed="${v.c===c}"`)).join('')}</div>
  ${x.ph||x.fr?`<h3>Sous l’arabe</h3><div class="ec-choix">${x.ph?oui('ph','Phonétique'):''}${x.fr?oui('fr','Traduction'):''}</div>`:''}
  <p class="ec-aide">Glisse vers le haut ou vers le bas pour changer de verset. Un appui montre ou cache les boutons.</p>`);
}
/* La voix des sourates : on peut entendre chacune sur la sourate en cours. */
function feuilleVoix(){
 const p=son.position(),x=p.piste?.t==='s'?p.verset:null;
 RecitantsFeuille.choisir({valeur:Recitants.sure(son.memoire.voix),verset:x&&[x.s,x.a],sourate:x?.s,ok:id=>{son.regler({voix:id});notice('Voix : '+voixCourte());if(ecran().p==='ecoute')peindre()}});
}
/* Combien de fois une piste est déjà dans la file : le « + » devient une coche. */
const dans=x=>{const k=C.cle(x);return son.memoire.file.filter(y=>C.cle(y)===k).length};
function rang(titre,sous,arabe,op,k,deja){
 return `<li><span class="ec-r-nom"><strong>${e(titre)}</strong><small>${e(sous)}</small></span>${arabe?`<i lang="ar" dir="rtl">${e(arabe)}</i>`:''}
  ${touche('jouer-'+op+':'+k,signe('jouer',20),'ec-r-jouer',dit('Écouter maintenant : '+titre))}
  ${touche('ajout-'+op+':'+k,signe(deja?'coche':'plus',20),'ec-r-plus'+(deja?' ec-fait':''),dit((deja?'Encore une fois à la suite : ':'Ajouter à la suite : ')+titre))}</li>`;
}
const bornes=k=>{const [a,b]=juz[k],x=corps.byId(a),y=corps.byId(b);return `${sourates[x.s-1].name} ${x.a} → ${sourates[y.s-1].name} ${y.a}`};
function lignes(){
 if(onglet==='sourates'){
  const q=plier(mots),ar=/\p{Script=Arabic}/u.test(mots)?mots.trim():'';
  const l=sourates.filter(s=>!q&&!ar||String(s.id)===q||q&&plier(s.name+' '+s.fr).includes(q)||ar&&s.ar.includes(ar));
  return l.length?l.map(s=>rang(`${s.id}. ${s.name}`,`${pl(s.count,'verset','versets')} · ${s.fr}`,s.ar,'s',s.id,dans({t:'s',s:s.id,de:1,a:s.count}))).join(''):'<li class="ec-rien">Aucune sourate ne porte ce nom.</li>';
 }
 if(onglet==='juz')return juz.map((_,k)=>rang('Juz '+(k+1),bornes(k),'','j',k,0)).join('');
 if(!charges)return '<li class="ec-rien">Lecture de ce qui est sur l’appareil…</li>';
 return catalogue.length?catalogue.map((x,k)=>rang(x.titre,x.duree?`${x.sous} · ${C.mn(x.duree)}`:x.sous,x.arabe,'x',k,dans(x.piste))).join('')
  :`<li class="ec-rien">Aucun son n’est gardé sur cet appareil. Ajoute une voix dans <a href="#oeuvres">Khassaïdes et œuvres</a>, ou joins une récitation à un livre dans <a href="#livres">Mes livres</a>.</li>`;
}
function peindreListe(){const l=$('#ec-rangs');if(l)l.innerHTML=lignes()}
function peindreAjout(){
 const onglets=[['sourates','Sourates'],['juz','Juz'],['sons','Mes sons']];
 ouvrir('ajout','Ajouter à l’écoute',`<ul class="ec-rangs" id="ec-rangs">${lignes()}</ul>
  ${onglet==='juz'?touche('tout',signe('plus',19)+' Tout le Coran, dans l’ordre','ec-contour ec-large'):''}
  <p class="ec-aide">${onglet==='sons'?'Ces sons sont sur l’appareil : ils s’écoutent sans Internet.':'Le triangle lance tout de suite ; le « + » ajoute à la suite de la liste.'}</p>`,
  `<div class="ec-onglets" role="tablist">${onglets.map(([c,t])=>touche('onglet:'+c,t,'',` role="tab" aria-selected="${onglet===c}"`)).join('')}</div>
  ${onglet==='sourates'?`<label class="ec-cherche"><span class="ec-cache">Chercher une sourate</span><input id="ec-mots" type="search" inputmode="search" autocomplete="off" placeholder="Nom ou numéro de la sourate" value="${e(mots)}"></label>`:''}`);
}
function feuilleGarder(){
 const m=son.memoire;
 ouvrir('garder','Garder cette liste',`<label class="ec-champ"><span>Son nom</span><input id="ec-nom" type="text" maxlength="60" autocomplete="off" placeholder="Trajet du matin"></label>
  ${touche('garder',signe('garder',19)+' Garder','ec-or ec-large')}
  <p class="ec-aide">${pl(m.file.length,'piste','pistes')}. Tu la retrouveras sous « Mes listes ». Un nom déjà pris remplace l’ancienne liste. ${pl(C.LISTES,'liste','listes')} au plus.</p>`);
 $('#ec-nom')?.focus();
}
function feuilleListe(k){
 const l=son.memoire.listes[k];
 if(!l)return;
 ouvrir('liste',l.nom,`<p class="ec-aide">${pl(l.file.length,'piste','pistes')} : ${e(l.file.slice(0,4).map(x=>nommer(x).titre).join(', '))}${l.file.length>4?'…':''}</p>
  ${touche('liste-jouer:'+k,signe('jouer',20)+' Écouter cette liste','ec-or ec-large')}
  ${touche('liste-suite:'+k,signe('plus',19)+' L’ajouter à la suite','ec-contour ec-large')}
  ${touche('oublier:'+k,signe('corbeille',19)+' Supprimer cette liste','ec-contour ec-large ec-rouge')}
  <p class="ec-aide">« Écouter cette liste » remplace ce qui est à suivre.</p>`);
}
function feuilleVider(){
 ouvrir('vider','Vider la liste ?',`<p class="ec-aide">Les ${son.memoire.file.length} pistes à suivre seront retirées. Tes listes gardées restent.</p>
  ${touche('vider',signe('corbeille',19)+' Tout vider','ec-or ec-large ec-danger')}${touche('fermer','Non, garder','ec-contour ec-large')}`);
}

/* ---- Agir ---- */
/* Pose des pistes dans la file ; « maintenant » les fait entendre tout de suite, juste après la piste en cours. */
function poser(l,quoi,maintenant,ou){
 const propres=C.pistes(l,comptes);
 if(!propres.length)return false;
 const r=C.ajouter(son.memoire,propres,maintenant?'apres':'fin');
 if(!r.pris){notice(`La liste est pleine : ${C.MAX} pistes au plus.`);return false}
 if(maintenant)son.amorcer();
 son.ajuster(r.m);
 if(maintenant)son.jouer(r.rang,ou);
 notice(r.pris<propres.length?`La liste est pleine : ${pl(r.pris,'piste ajoutée','pistes ajoutées')} sur ${propres.length}.`:maintenant?'Lecture : '+quoi:'Ajouté à la suite : '+quoi);
 if(feuilleNom==='ajout')peindreListe();
 return true;
}
const sourate=s=>[[{t:'s',s:+s}],sourates[+s-1]?.name||''];
const part30=k=>[C.passages(juz[k][0],juz[k][1],comptes),'Juz '+(+k+1)];
const actes={
 basculer(){son.amorcer();son.basculer()},
 precedent(){son.precedent()},
 suivant(){son.suivant()},
 glisser(_,sens){son.glisser(+sens)},
 aller(_,k){k=+k;son.amorcer();if(k===son.memoire.i&&son.etat()!=='fini')son.basculer();else son.jouer(k)},
 repete(){
  const r=C.REPETE[(C.REPETE.indexOf(son.memoire.repete)+1)%C.REPETE.length];
  son.regler({repete:r});
  notice({non:'Sans répétition : la lecture s’arrête à la fin de la liste.',file:'La liste reprendra à son début.',piste:'Cette piste sera répétée.'}[r]);
 },
 /* En grand écran, l'écran allumé montre le texte ; éteint, il ne reste que le titre et trois gros boutons. */
 veille(){son.regler({veille:!son.memoire.veille});veiller();peindre(true);notice(son.memoire.veille?fil.a()?'L’écran reste allumé : le texte suit la voix.':'L’écran reste allumé en grand écran.':'L’écran s’éteindra comme d’habitude : le son continue.')},
 entrer(){venu=true;toutEcran(true)},
 suivre(){venu=true;toutEcran(true);if(!son.memoire.veille)son.regler({veille:true})},
 vue(_,k,n){son.regler({vue:{...son.memoire.vue,[k]:k==='t'?+n:k==='c'?n:n==='1'}});reglerTexte();feuilleTexte();fil.replacer()},
 sortir(){if(venu){venu=false;history.back()}else location.replace('#ecoute')},
 modifier(){edition=!edition;peindre()},
 monter(_,k){son.ajuster(C.deplacer(son.memoire,+k,-1))},
 descendre(_,k){son.ajuster(C.deplacer(son.memoire,+k,1))},
 oter(_,k){const t=nommer(son.memoire.file[+k]).titre;son.ajuster(C.oter(son.memoire,+k));if(!son.memoire.file.length)edition=false;notice('Retiré : '+t);peindre()},
 vider(){fermer();edition=false;alerte='';son.ajuster(C.vider(son.memoire));entendu=false;signaler();mini();peindre(true);notice('La liste est vide.')},
 feuille(_,nom,arg){
  if(nom==='ajout'){if(arg)onglet=arg;peindreAjout();if(onglet==='sons'&&!charges)recenser();return}
  ({sommeil:feuilleSommeil,voix:feuilleVoix,texte:feuilleTexte,garder:feuilleGarder,vider:feuilleVider,liste:()=>feuilleListe(+arg)})[nom]?.();
 },
 fermer,
 onglet(_,nom){onglet=nom;mots='';peindreAjout();if(nom==='sons'&&!charges)recenser()},
 'ajout-s'(_,s){poser(...sourate(s),false)},'jouer-s'(_,s){const [l,q]=sourate(s);if(poser(l,q,true))fermer()},
 'ajout-j'(_,k){const [l,q]=part30(k);poser(l,q,false)},'jouer-j'(_,k){const [l,q]=part30(k);if(poser(l,q,true))fermer()},
 'ajout-x'(_,k){const x=catalogue[+k];if(x)poser([x.piste],x.titre,false)},'jouer-x'(_,k){const x=catalogue[+k];if(x&&poser([x.piste],x.titre,true))fermer()},
 tout(){poser(C.passages(1,6236,comptes),'tout le Coran',false)},
 sommeil(_,x){
  son.minuterie(x==='piste'?'piste':+x);fermer();
  notice(x==='piste'?'La lecture s’arrêtera à la fin de cette piste.':+x?`La lecture s’arrêtera dans ${x} minutes.`:'Minuterie annulée.');
  if(ecran().p==='ecoute')vivant();
 },
 garder(){
  const n=C.titre($('#ec-nom')?.value||'');
  if(!n){notice('Donne un nom à la liste.');$('#ec-nom')?.focus();return}
  const m=C.garder(son.memoire,n);
  if(!m){notice(`Tu as déjà ${C.LISTES} listes : supprime-en une d’abord.`);return}
  son.ajuster(m);fermer();peindre(true);notice('Liste gardée : '+n);
 },
 'liste-jouer'(_,k){const l=son.memoire.listes[+k];if(!l)return;son.amorcer();alerte='';son.ajuster(C.rouvrir(son.memoire,+k));son.jouer(0);fermer();notice('Lecture : '+l.nom)},
 'liste-suite'(_,k){const l=son.memoire.listes[+k];if(l&&poser(l.file.map(x=>({...x})),l.nom,false))fermer()},
 oublier(_,k){const l=son.memoire.listes[+k];if(!l)return;son.ajuster(C.oublier(son.memoire,+k));fermer();peindre(true);notice('Liste supprimée : '+l.nom)},
 taire(){fermerSon()},
 /* Depuis un autre écran : « Écouter en trajet » fait partir la sourate dans le geste, puis ouvre l'écran d'écoute. */
 ecouter(_,t,s){if(t==='s'&&poser(...sourate(+s),true))location.hash='#ecoute'},
 /* Depuis la page du Coran : le grand écran, au verset où l'on en est. Le retour ramène à cette page. */
 grand(_,s,a){
  const [l,nom]=sourate(+s),n=+a>1?C.suite(C.pistes(l,comptes)[0]).findIndex(x=>x.a===+a&&!x.b):0;
  if(!poser(l,nom,true,{n:Math.max(0,n)}))return;
  actes.suivre();location.hash='#ecoute/grand'
 }
};
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-ec]');
 if(!b||b.disabled)return;
 pret();
 const [op,...suite]=b.dataset.ec.split(':');
 if(!actes[op])return;
 if(b.tagName==='BUTTON')ev.preventDefault();
 if(['basculer','precedent','suivant','aller','glisser'].includes(op))alerte='';
 actes[op](b,...suite);
});

/* ---- La coque ---- */
/* Une adresse peut désigner ce que l'on veut entendre : #ecoute/sourate/36, #ecoute/juz/30. La piste est posée, prête. */
function entree(id,suite){
 const n=+suite[1];
 const [l,q]=id==='sourate'&&sourates[n-1]?sourate(n):id==='juz'&&juz[n-1]?part30(n-1):[[],''];
 if(l.length){const r=C.ajouter(son.memoire,C.pistes(l,comptes),'apres');if(r.pris){son.ajuster({...r.m,i:r.rang,ou:null});notice('Prêt : '+q)}}
 location.replace('#ecoute');
}
function mount(p,id){
 pret();
 if(tait(p,id)&&['lecture','attente'].includes(son.etat()))son.pause();
 grand=p==='ecoute'&&id==='grand';
 document.body.classList.toggle('ec-grand',grand);
 if(!grand)toutEcran(false);
 if(p!=='ecoute'){venu=false;battre(false);fil.battre(false);reposer();edition=false;mini();veiller();return}
 if(id&&id!=='grand')return entree(id,ecran().suite);
 peindre(true);battre(true);reposer();mini();veiller();
 if(!charges)recenser();
}
/* Sur l'accueil : reprendre l'écoute, ou la découvrir. */
function accueil(){
 pret();
 const p=son.position(),t=p&&nommer(p.piste),s=son.etat();
 const sous=p?`${t.titre} · ${p.piste.t==='s'?enCours(p):t.sous}`:'Sourates et khassaïdes à la suite, écran éteint';
 return `<a class="ec-accueil" href="#ecoute"><b>${signe('casque',26)}</b>
  <span><strong>${p?(s==='lecture'||s==='attente'?'Écoute en cours':'Reprendre l’écoute'):'Écoute & Trajet'}</strong><small>${e(sous)}</small></span>
  <i>${signe(p?'jouer':'avance',20)}</i></a>`;
}
function cherche(motsCherches){
 const q=plier(motsCherches);
 return /ecout|trajet|voiture|sommeil|minuterie|casque|route/.test(q)?[['Écoute & Trajet',[utility('ecoute','casque','Écoute & Trajet','Sourates et khassaïdes à la suite, écran éteint')]]]:[];
}
const garde={
 lire(){pret();const m=son.memoire;return m.file.length||m.listes.length?{file:m.file,i:m.i,voix:m.voix,repete:m.repete,listes:m.listes}:null},
 dire:x=>{pret();const m=C.memoire(x,comptes),l=[m.listes.length&&pl(m.listes.length,'liste gardée','listes gardées'),m.file.length&&pl(m.file.length,'piste','pistes')+' à suivre'].filter(Boolean);return l.length?'Écoute : '+l.join(', '):''},
 rendre(x){pret();son.ajuster(C.reunir(son.memoire,x,comptes))}
};
ajouter('ecoute',{nom:'Écoute & Trajet',page:()=>'<section class="t-page ec" id="ec-page"></section>',mount,avant:async()=>{pret()},accueil,cherche,garde});
/* Depuis la page des récitants : cette voix pour les sourates, puis l'écran. */
function voix(id){pret();son.regler({voix:id});notice('Voix : '+voixCourte());location.hash='#ecoute'}
return {voix,ouvert:()=>!!son&&entendu};
})();
