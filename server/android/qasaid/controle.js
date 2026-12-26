/* « Vérifier cet appareil » : ce que la lecture vers par vers demande, essayé pour de vrai sur l'appareil, avec les sons d'essai publiés sur le site des voix.
   Rien n'est envoyé : la personne lit le résultat, et peut le copier ou le partager elle-même. */
const QasaidControle=(()=>{
'use strict';
const COURT=5000;  // écran éteint moins de cinq secondes : l'essai continue
const attendre=ms=>new Promise(ok=>setTimeout(ok,ms)),sec=ms=>(ms/1000).toFixed(2).replace('.',',')+' s',ms=x=>Math.round(x)+' ms';
/* Une réserve en mémoire, oubliée en partant : l'essai part toujours du réseau, et ne se mêle pas aux voix gardées. « place » : elle ne retient que les derniers morceaux. */
function tiroir(place=Infinity){const m=new Map;return{cles:async()=>[],lire:async k=>m.get(k),ranger:async(k,b)=>{m.delete(k);m.set(k,b);if(m.size>place)m.delete(m.keys().next().value)},oter:async l=>l.forEach(k=>m.delete(k)),fiches:async()=>[],fiche:async()=>null,rangerFiche:async()=>{},oterFiche:async()=>{}}}
let son=null,suivi=0,tenu=false,tenir=()=>{};
function ouvrir(p,{SITE,AUDIO,cat,actualiser,prendre,fermerSon,annoncer,continuer,C,V}){
 // L'essai « écran éteint » passe par le même service qu'une vraie récitation : c'est lui, sur Android, qui tient le son en vie.
 tenir=oui=>{if(oui!==tenu){tenu=oui;annoncer(oui?{etat:'lecture',titre:'Vérification de l’appareil',sous:'Écran éteint'}:{etat:'arret'})}};
 const moi=++suivi,la=()=>moi===suivi&&p.isConnected&&ecran().id==='essai',l=[];let exemple=null,d=null,voix=null,noir=null,tenue=false;
 son?.fermer();son=null;
 p.innerHTML=`${V.defs}${V.entete('#qasaid','Retour aux qaṣâ’id','Vérifier cet appareil','La lecture vers par vers, essayée ici','')}
 <p class="qs-exemple">${V.signe('info',19)} Les sons de cet essai sont des sons de synthèse, pas une récitation.</p>
 <p class="qs-aide">Quelques essais, moins d’une minute, avec Internet et le son allumé.</p>
 <ol class="qs-essais" id="qs-essais"></ol><div id="qs-suite" role="status"></div>`;
 /* La suite s'écrit sous les essais : on l'amène sous les yeux, et la main (clavier, lecteur d'écran) sur son premier bouton.
    Au premier affichage, rien n'est pris ; mais un bouton de la suite qui avait la main (« Réessayer ») la rend au bouton qui le remplace, même après « Un instant… ». */
 const suite=h=>{
  const z=$('#qs-suite'),a=document.activeElement;if(!z||!la())return;const dans=z.contains(a),main=dans||a===document.body;if(dans)tenue=true;else if(!main)tenue=false;z.innerHTML=h;
  const b=(l.length||tenue)&&z.querySelector('button');if(b){if(l.length)b.scrollIntoView({block:'center'});if(main)b.focus({preventScroll:true});tenue=false}
 };
 const dessiner=()=>{const z=$('#qs-essais');if(z&&la())z.innerHTML=l.map(x=>`<li class="qs-e-${x.r}">${x.r==='court'?'<i class="qs-tourne"></i>':V.signe(x.r==='oui'?'valide':x.r==='non'?'croix':'info',20)}<span><strong>${V.e(x.t)}</strong><small>${V.e(x.m)}</small></span></li>`).join('')};
 const debut=(t,m='…')=>{const x={t,m,r:'court'};l.push(x);dessiner();return(r,m)=>{x.r=r;x.m=m;dessiner()}};
 /* Depuis Safari 26, tous les iPhone annoncent le même vieil iOS, quel que soit le leur : on ne le répète pas, la version de Safari suffit. */
 const appareil=()=>{
  const u=navigator.userAgent,v=/Chrome\/(\d+)/.exec(u)?.[1],a=/Android (\d+)/.exec(u)?.[1],i=/(iPhone|iPad).* OS (\d+)_(\d+)/.exec(u),s=/Version\/(\d+\.\d+).* Safari/.exec(u)?.[1];
  return[a?'Android '+a:i?i[1]+(+i[2]<18||s&&+s<26?` · iOS ${i[2]}.${i[3]}`:''):'Navigateur',v?'moteur '+v:s?'Safari '+s:'',
   i&&(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches?'application installée':'dans le navigateur')].filter(Boolean).join(' · ')
 };
 const compte=()=>['TURÂTH · vérification de la lecture vers par vers',appareil(),...l.map(x=>`${{oui:'OK',non:'NON',info:'—',court:'…'}[x.r]} ${x.t} : ${x.m}`)].join('\n');
 function pret(){
  const e=cat().l.filter(q=>q.exemple);exemple=e[0]||null;
  suite(exemple?V.bouton('controle:lancer',`${V.signe('jouer',18)} Lancer la vérification`,'qs-or'):`<div class="qs-rien"><p><strong>Les sons d’essai ne répondent pas.</strong></p><p>Regarde si tu as Internet. Si oui, le site des voix n’est pas encore ouvert : reviens plus tard.</p>${V.bouton('controle:relire','Réessayer','qs-lien')}</div>`)
 }
 /* Écouter plusieurs vers de suite, et mesurer l'attente, les trous et l'avance prise. */
 async function ecouter(x,combien,reglages={}){
  const m={premier:0,trous:0,vers:[],erreur:'',fin:false},t0=performance.now();let attend=0;
  const s=QasaidMoteur.creer({cache:x,audio:voix,repli:reglages.repli===true,sur:{
   etat(e){if(e==='lecture'){if(!m.premier)m.premier=performance.now()-t0;else if(attend)m.trous+=performance.now()-attend;attend=0}else if(e==='attente'&&m.premier)attend=performance.now()},
   lieu(q){if(q.vers>=0&&m.vers.at(-1)!==q.vers)m.vers.push(q.vers)},echec(r){m.erreur=r}}});
  son=s;s.vitesse(reglages.vitesse||1);s.jouer(d,C.depart(d,reglages.de||0));
  const debut=performance.now(),limite=combien*9000+12000;
  while(la()&&!m.erreur&&m.vers.length<=combien&&s.etat()!=='fin'&&performance.now()-debut<limite)await attendre(40);
  m.duree=performance.now()-t0-m.premier;const q=s.position();m.lu=q?q.ms-d.m[C.depart(d,reglages.de||0)].debut:0;
  s.fermer();son=null;
  if(m.vers.length<=combien&&!m.erreur)m.erreur='trop long';return m
 }
 async function lancer(){
  if(!exemple)return;fermerSon();l.length=0;
  suite(`<p class="qs-aide">${V.signe('kurel',18)} Écoute : tu dois entendre une suite de sons, sans coupure.</p>`);
  // Le droit de faire du bruit se prend dans ce geste, pour l'élément qui servira ensuite ; les sons viendront après les premières vérifications.
  voix=new Audio;voix.play().catch(()=>{});
  let r=debut('Lecture sans coupure');const flux=QasaidMoteur.possible();r(flux?'oui':'info',flux?'le navigateur de l’appareil sait enchaîner les vers':'pas de flux continu : lecture simple, un vers après l’autre');
  r=debut('Texte et repères');
  try{const f=await prendre(exemple),v=f.voix.find(v=>v.style==='kurel')||f.voix[0];d=C.deplier(v);r('oui',`${f.vers.length} vers d’essai, ${f.voix.length} voix`)}
  catch(e){r('non',e.message==='réseau'?'pas de connexion au site des voix':'le texte d’essai n’a pas pu s’ouvrir');return bilan()}
  if(!la())return;
  r=debut('Un vers à la fois');let plages=false;
  try{
   const m=d.m[1],t=performance.now(),x=await fetch(SITE+d.v.depot+'/'+d.v.fichier,{headers:{Range:`bytes=${m.a}-${m.b-1}`},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}),b=await x.arrayBuffer();
   plages=x.status===206&&b.byteLength===m.octets;r(plages?'oui':'info',plages?`${m.octets} octets reçus sur ${d.v.octets}, en ${ms(performance.now()-t)}`:'le site envoie le fichier entier : ça marche, mais la première écoute attend plus')
  }catch{r('info','demande partielle refusée : la voix entière sera téléchargée')}
  if(!la())return;
  let demandes=0;const x=QasaidCache.creer({magasin:tiroir(),site:n=>SITE+n+'/',demander:(u,o)=>{demandes++;return fetch(u,o)}});
  r=debut('Vers après vers');const a=await ecouter(x,3,{repli:!flux});if(!la())return;
  if(a.erreur)r('non',a.erreur==='trop long'?'le son n’est pas venu, ou s’est arrêté':'le son n’a pas pu être lu ('+a.erreur+')');
  else r(a.trous>250?'info':'oui',`premier son en ${ms(a.premier)}, ${a.trous>60?'attente en route : '+ms(a.trous):'aucune coupure'}`);
  if(!a.erreur&&flux&&continuer())debut('Lecture simple')('oui','elle n’est plus nécessaire : la lecture sans coupure est de retour');
  if(!a.erreur){
   r=debut('Déjà écouté');const avant=demandes,b=await ecouter(x,1,{repli:!flux});if(!la())return;r(b.erreur||demandes>avant?'non':'oui',b.erreur?'le vers gardé n’a pas été relu':demandes>avant?'le vers a été redemandé au site':`relu sur l’appareil, sans Internet, en ${ms(b.premier)}`);
   if(flux){r=debut('Lecture simple, en secours');const c=await ecouter(x,1,{repli:true});if(!la())return;r(c.erreur?'info':'oui',c.erreur?'ne marche pas ici, mais elle n’est pas nécessaire':'marche aussi')}
  }
  r=debut('Place sur l’appareil');
  // La place annoncée par un navigateur n'est qu'un plafond : on range vraiment quelques millions d'octets, on les relit, on les efface.
  const reserve=QasaidCache.tiroir(),cle='essai-de-place';
  try{
   const b=new Uint8Array(4e6),t=performance.now();for(let i=0;i<b.length;i+=65536)crypto.getRandomValues(b.subarray(i,i+65536));
   await reserve.ranger(cle,b.buffer);const x=new Uint8Array(await reserve.lire(cle)),juste=x.length===b.length&&x.every((o,i)=>o===b[i]),duree=performance.now()-t;
   const garde=await navigator.storage?.persisted?.().catch(()=>false);
   r(juste?'oui':'non',juste?`${C.mo(b.length)} rangés, relus et effacés en ${ms(duree)}${garde?' ; le système ne reprendra pas cette place de lui-même':''}`:'ce qui est rangé ne se relit pas')
  }catch{r('non','l’appareil refuse de garder un son : il est plein, ou la navigation est privée')}
  finally{await reserve.oter([cle]).catch(()=>{})}
  if(!la())return;
  suite(`<h2 class="qs-titre">Et à l’oreille</h2><p class="qs-aide">Le même son va passer à 1,25× puis à 0,75×. La hauteur doit rester la même : ni plus aigu, ni plus grave.</p>${V.bouton('controle:vitesse',`${V.signe('jouer',18)} Écouter`,'qs-or')}${V.bouton('controle:passer','Passer','qs-lien')}`)
 }
 async function vitesse(){
  fermerSon();suite('<p class="qs-aide">Écoute…</p>');
  const x=QasaidCache.creer({magasin:tiroir(),site:n=>SITE+n+'/'}),flux=QasaidMoteur.possible(),s=QasaidMoteur.creer({cache:x,audio:voix,repli:!flux});son=s;s.jouer(d,C.depart(d,0));
  for(let t=0;t<9000&&la()&&s.etat()!=='lecture';t+=60)await attendre(60);
  await attendre(2500);s.vitesse(1.25);await attendre(3500);s.vitesse(.75);await attendre(3500);s.fermer();if(son===s)son=null;if(!la())return;
  suite(`<p class="qs-aide"><strong>La hauteur du son est-elle restée la même ?</strong></p><div class="qs-duo qs-reponses">${V.bouton('controle:meme','Oui, la même','qs-or')}${V.bouton('controle:autre','Non, elle a changé','qs-contour')}</div>`)
 }
 function reponse(ok){debut('Vitesse 0,75× et 1,25×')(ok?'oui':'non',ok?'même hauteur':'la hauteur du son change');nuit()}
 function nuit(){
  suite(`<h2 class="qs-titre">Écran éteint</h2><p class="qs-aide">Touche « Commencer », éteins l’écran avec le bouton de l’appareil, attends 30 secondes au moins, puis rallume-le. Deux minutes disent aussi si l’écoute tient longtemps.</p>${V.bouton('controle:nuit',`${V.signe('lune',18)} Commencer`,'qs-or')}${V.bouton('controle:finir','Passer','qs-lien')}`)
 }
 async function eteindre(){
  fermerSon();let cache=0,vu=0,lu=0,avant=0,prise=0,tic=0,reveils=0,somme=0,neuf=false,demandes=0,arrets=0;
  // Les quatre vers répétés ne tiennent pas dans la réserve : ils se redemandent au site à chaque tour, et l'essai dit aussi si le réseau répond écran éteint.
  const x=QasaidCache.creer({magasin:tiroir(3),site:n=>SITE+n+'/',demander:(u,o)=>{if(cache&&!vu)demandes++;return fetch(u,o)}}),flux=QasaidMoteur.possible();
  // L'avance vraiment là, dans l'appareil : le son qui suit sans trou celui que l'on entend.
  const devant=()=>{const b=voix.buffered,t=voix.currentTime;for(let i=0;i<b.length;i++)if(b.start(i)<t+.1&&b.end(i)>t)return(b.end(i)-t)*1000;return 0};
  const s=QasaidMoteur.creer({cache:x,audio:voix,repli:!flux});son=s;
  tenir(true);
  s.regler({boucle:C.boucle(d,0,Math.min(3,Math.max(...d.premiers.keys())),Infinity,0)});s.jouer(d,C.depart(d,0));
  // Le temps de son écoulé écran éteint, additionné pas à pas et ramené à la montre (à 0,75×, le son avance moins vite qu'elle) : ce compte tient même si la page s'est endormie.
  // « somme » : le plus long moment où l'appareil n'a pas réveillé la page.
  const pas=()=>{
   const t=voix.currentTime,h=Date.now();if(cache&&!vu){lu+=Math.max(0,t-avant)*1000/voix.playbackRate;somme=Math.max(somme,h-tic);reveils++}avant=t;tic=h
  };
  const dire=(avis='Le son joue.')=>suite(`<p class="qs-aide">${V.signe('lune',18)} ${avis} Éteins l’écran, attends 30 secondes au moins, puis rallume-le.</p>${V.bouton('controle:finir','Arrêter','qs-lien')}`);
  const vue=()=>{
   pas();if(vu)return;
   if(document.hidden){cache=Date.now();lu=somme=reveils=demandes=arrets=0;neuf=false;prise=devant();return}
   if(!cache)return;const n=Date.now()-cache;if(n<COURT){cache=0;dire('C’était trop court pour conclure.')}else vu=n
  };
  // Un déplacement n'est pas du son entendu ; un lecteur rebâti repart de zéro ; un arrêt est une attente ou une pause que personne n'a demandée.
  const postes={timeupdate:pas,seeking(){avant=voix.currentTime},emptied(){neuf=true},waiting(){arrets++},pause(){arrets++}},brancher=quoi=>{for(const[n,h]of Object.entries(postes))voix[quoi](n,h);document[quoi]('visibilitychange',vue)};
  brancher('addEventListener');dire();
  while(la()&&!vu&&son===s)await attendre(200);
  // Au retour, l'heure du son peut n'être qu'une estimation, faite pendant que la page dormait : relue un instant plus tard, elle est juste, et ce qui était compté de trop s'ôte.
  const reste=devant(),t=voix.currentTime,h=performance.now(),allure=voix.playbackRate;if(vu)await attendre(800);
  brancher('removeEventListener');if(son!==s)return;
  const trop=(t-voix.currentTime)*1000/allure+performance.now()-h;s.fermer();son=null;tenir(false);if(!la()||!vu)return;if(!neuf&&trop>300)lu=Math.max(0,lu-trop);
  noir={lu,vu,detail:`${flux?`avance de ${sec(prise)} en éteignant, de ${sec(reste)} en rallumant ; `:''}page réveillée ${reveils} fois, au plus tard au bout de ${sec(somme)} ; ${V.pl(demandes,'demande')} au site ; ${arrets?V.pl(arrets,'arrêt'):'aucun arrêt'}`};
  suite(`<p class="qs-aide"><strong>Écran éteint, as-tu entendu le son jusqu’au bout, sans arrêt ?</strong></p><div class="qs-duo qs-reponses">${V.bouton('controle:entendu','Oui, sans arrêt','qs-or')}${V.bouton('controle:coupe','Non, il s’est arrêté','qs-contour')}</div>`)
 }
 /* L'oreille et l'horloge du son se vérifient l'une l'autre. */
 function entendre(oui){
  if(!noir)return;const{lu,vu,detail}=noir,juste=lu>vu-1500,mesure=`${sec(lu)} de son en ${sec(vu)}`;noir=null;
  debut('Écran éteint')(oui?juste?'oui':'info':'non',oui?`entendu sans arrêt ; ${juste?mesure:'l’appareil n’en compte pourtant que '+mesure}`:`le son s’est arrêté ; ${juste?'l’appareil compte pourtant ':''}${mesure}`);
  debut('Écran éteint, en détail')('info',detail);bilan()
 }
 function bilan(){
  son?.fermer();son=null;tenir(false);const non=l.filter(x=>x.r==='non').length;
  suite(`<p class="qs-aide"><strong>${non?V.pl(non,'essai à regarder de près','essais à regarder de près'):'Tout ce qui a été essayé marche sur cet appareil.'}</strong><br>${V.e(appareil())}</p>${V.bouton('controle:partager',`${V.signe('partager',18)} Partager ce résultat`,'qs-or')}${V.bouton('controle:lancer','Recommencer','qs-lien')}`)
 }
 agir=op=>({lancer,vitesse,passer:nuit,nuit:eteindre,finir:bilan,meme:()=>reponse(true),autre:()=>reponse(false),partager:()=>partager(compte(),'Vérification de l’appareil'),
  entendu:()=>entendre(true),coupe:()=>entendre(false),relire:()=>{suite('<p class="qs-aide">Un instant…</p>');actualiser(true).then(pret)}}[op]?.());
 pret();if(!exemple)actualiser(true).then(()=>{if(la())pret()})
}
let agir=()=>{};
const quitter=()=>{suivi++;son?.fermer();son=null;tenir(false)};
/* Un bouton de l'avis ou d'un casque pendant l'essai « écran éteint ». */
const commander=c=>{if(!tenu)return false;if(['pause','arret'].includes(c))agir('finir');return true};
return{ouvrir,quitter,commander,agir:op=>agir(op)}
})();
