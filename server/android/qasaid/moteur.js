/* Qaṣâ’id : la lecture. Un seul élément audio et une seule ligne de temps, sur laquelle chaque morceau est posé à la suite du précédent, quel qu'il soit.
   Répéter un vers, boucler un passage, sauter une reprise ou s'arrêter à la fin d'un vers, c'est choisir ce que l'on pose ensuite :
   ni saut, ni compte à rebours, ni trou entre deux vers, même écran éteint. */
const QasaidMoteur=(()=>{
'use strict';
const C=typeof module==='object'?require('./coeur.js'):QasaidCoeur,W=typeof module==='object'?require('../studio/coeur.js'):StudioCoeur;
const TYPE='audio/webm; codecs="opus"',LONG=1e5,DERRIERE=30,DEVANT=45,CACHE=75,LARGE=180,MUET=3e3,TAUX=32e3;
const quand=(o,n,ms)=>new Promise(ok=>{const t=ms&&setTimeout(ok,ms);o.addEventListener(n,()=>{clearTimeout(t);ok()},{once:true})});
const octets=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const taire=a=>{a.removeAttribute('src');a.load()};  // sans son attaché, rien d'ancien ne peut se remettre à sonner
const duree=y=>(y.d.m[y.i].fin-y.d.m[y.i].debut)/1000;
/* Un iPhone n'a que la variante « gérée » du flux continu. */
const flux=()=>[globalThis.MediaSource,globalThis.ManagedMediaSource].find(S=>{try{return S?.isTypeSupported(TYPE)}catch{return false}}),possible=()=>!!flux();

/* ---- Un flux continu (Media Source Extensions) ----
   « suite » dit quel morceau vient après un autre. Les octets que la voix attend sont posés à mesure qu'ils arrivent : elle commence avant la fin du
   téléchargement. Ceux qui arrivent d'avance ne le sont qu'une fois le morceau vérifié : abîmé, il ne gêne pas celui que l'on écoute. */
function continu(a,{cache,suite,echec,voulu,perdu}){
 // « bout » : là où se pose le prochain morceau ; « haut » : le plus loin où un son a été posé, même s'il n'est plus voulu.
 let ms=null,sb=null,url='',f=Promise.resolve(),g=0,l=[],bout=0,haut=0,voix=null,entame=false,prudent=false,plein=false,arret=null,reveiller=()=>{};
 a.disableRemotePlayback=true;  // sans quoi la variante « gérée » n'ouvre pas le flux
 /* Les opérations sur le tampon passent une par une ; celles d'une demande abandonnée ne font plus rien. */
 const op=(n,h)=>{const r=f.then(async()=>{if(n!==g)return;const b=sb;h();if(b.updating)await quand(b,'updateend')});f=r.catch(()=>{});return r};
 /* Un morceau laissé en chemin : le tampon l'oublie avant d'en recevoir un autre. Si cette opération est elle-même dépassée, la suivante s'en charge. */
 const net=n=>op(n,()=>{if(entame){entame=false;sb.abort()}});
 function monter(){
  const m=ms=new(flux()),ouvert=quand(m,'sourceopen',MUET);m.addEventListener('sourceclose',()=>{if(m===ms)perdu()});  // refermé par l'appareil, pas par nous
  if(url)URL.revokeObjectURL(url);a.src=url=URL.createObjectURL(m);
  bout=haut=0;voix=null;entame=false;f=ouvert.then(()=>{if(m!==ms)return;if(m.readyState!=='open')throw Error('lecture');sb=m.addSourceBuffer(TYPE);m.duration=LONG})
 }
 const courant=()=>{const t=a.currentTime+.004;let k=l.length-1;while(k>0&&l[k].o>t)k--;return k};
 function jouer(y,ou,second){
  const n=++g;arret?.abort();arret=new AbortController;prudent=second;  // après un incident, plus rien n'est posé sans avoir été vérifié
  // Tant que le flux est sain, on va plus loin sur la même ligne, au-delà de tout ce qui a été posé : le son repart sans rien rebâtir. Sinon, un flux neuf.
  if(!ms||ms.readyState!=='open'||a.error||haut>LONG/2)monter();
  else{net(n).catch(()=>{});bout=Math.ceil(Math.max(haut,a.currentTime))+2}
  l=[];const lieu=bout+(ou-y.d.m[y.i].debut)/1000;if(lieu)a.currentTime=lieu;
  nourrir(n,y)
 }
 async function nourrir(n,y){
  try{
   // Une demande dépassée ne pose plus rien : un morceau inscrit par elle laisserait un trou dans la suite.
   while(n===g){
    if(!y){
     y=suite(l.at(-1));
     if(!y){await op(n,()=>{if(ms.readyState==='open')ms.endOfStream()});return}
     if(!utile(y)){y=null;await new Promise(ok=>{reveiller=ok});continue}
    }
    try{await poser(n,y)}catch(e){if(n!==g||e.name==='AbortError')return;await reculer(n,y,e)}
    y=null
   }
  }catch(e){if(n===g&&e.name!=='AbortError')echec(e)}
 }
 /* Un passage qui manque plus loin n'interrompt pas celui que l'on écoute : on retire ce qui en était posé, et l'on n'en parle qu'une fois arrivé là,
    s'il est encore attendu à cette place. */
 async function reculer(n,y,e){
  const x=l.at(-1);if(courant()===l.length-1)throw e;  // on l'écoutait déjà
  l.pop();bout=x.o;await net(n);await op(n,()=>sb.remove(x.o,Infinity));
  for(;;){
   if(n!==g)return;const z=suite(l.at(-1));if(!z||z.i!==y.i)return;
   if(a.currentTime>x.o-.05||a.currentTime>x.o-.5&&!a.paused&&a.readyState<3)throw Object.assign(e,{y});
   await new Promise(ok=>{reveiller=ok})
  }
 }
 /* Écran allumé : la fin du passage et les deux vers qui suivent. Écran éteint pendant l'écoute : trois minutes d'avance, puis plus rien tant qu'il en reste
    plus d'une. L'appareil réveille moins souvent la page, et un réseau qui se perd un moment ne fait pas taire la voix. En pause, une page qui se cache ne demande rien. */
 function utile(y){
  const x=l[courant()],avance=bout-a.currentTime;
  if(document.hidden&&voulu())return!(plein=avance>=(plein?CACHE:LARGE));
  plein=false;
  return avance<DEVANT&&(y.i===x.i||C.preparer(x.d,x.i).includes(y.i)||y.i<x.i)
 }
 async function poser(n,y){
  const x={...y,o:bout,fin:+(bout+duree(y)).toFixed(3)},m=y.d.m[y.i];l.push(x);bout=x.fin;haut=Math.max(haut,bout);
  if(voix!==y.d)await op(n,()=>{sb.appendBuffer(octets(y.d.v.tete));voix=y.d});
  await op(n,()=>{sb.timestampOffset=+(x.o-m.debut/1000).toFixed(6)});
  const recu=[],verser=async()=>{while(recu.length&&n===g){const u=recu.shift();await op(n,()=>{entame=true;sb.appendBuffer(u)});enjamber()}};
  for await(const u of cache.flux(y.d,y.i,{arret:arret.signal,presse:x.o-a.currentTime<1})){if(n!==g)return;recu.push(u);if(!prudent&&x.o-a.currentTime<1)await verser()}
  await verser();if(n!==g)return;
  entame=false;x.pose=true;
  const t=a.currentTime-DERRIERE;while(l.length>1&&l[0].fin<t)l.shift();
  if(t>0&&a.buffered.length&&a.buffered.start(0)<t-10)await op(n,()=>sb.remove(0,t))
 }
 /* Les morceaux sont posés dans l'ordre : s'il y a du son plus loin et pas ici, rien ne viendra combler le trou et la voix resterait arrêtée.
    Minuscule, on l'enjambe ; sinon on rebâtit au même endroit. */
 function enjamber(){
  if(a.paused||a.readyState>2)return;const t=a.currentTime,b=a.buffered;reveiller();
  for(let i=0;i<b.length;i++)if(b.start(i)>t){if(b.start(i)-t<.5)a.currentTime=b.start(i);else echec(Error('lecture'));return}
  // Le passage avait été posé en entier, et le tampon ne l'a plus : l'appareil l'a oublié. On rebâtit au même endroit.
  const x=l[courant()];if(x?.pose&&x.fin-t>.25&&!(b.length&&b.end(b.length-1)-t>.25))echec(Error('lecture'))
 }
 /* Les règles ont changé : ce qui est posé et qu'elles redonneraient tel quel reste, le reste est retiré, puis recalculé. Suivre en entier une qaṣîda dont on
    n'écoutait qu'un passage ne retire donc rien : la voix ne s'arrête pas. */
 function couper(){
  let k=courant(),z;if(!l[k])return;
  while(l[k+1]&&(z=suite(l[k]))&&z.d===l[k+1].d&&z.i===l[k+1].i&&z.tour===l[k+1].tour&&z.fini===l[k+1].fini)k++;
  const x=l[k];if(k===l.length-1&&ms.readyState!=='ended'){reveiller();return}  // rien à retirer
  const n=++g;arret.abort();arret=new AbortController;l.length=k+1;bout=x.fin;
  (async()=>{
   await net(n);
   await op(n,()=>{if(ms.readyState==='ended')sb.appendBuffer(octets(x.d.v.tete));voix=x.d});  // un flux terminé se rouvre ainsi
   await op(n,()=>{ms.duration=LONG});
   await op(n,()=>sb.remove(x.fin,Infinity))
  })().then(()=>nourrir(n,null),e=>{if(n===g)echec(e)})
 }
 return{
  jouer,couper,enjamber,eveiller:()=>reveiller(),
  position(){const x=l[courant()];if(!x)return null;const m=x.d.m[x.i];return{...x,ms:Math.max(m.debut,Math.min(m.fin-1,m.debut+(a.currentTime-x.o)*1000))}},
  avance:()=>l.length?bout-a.currentTime:0,
  recompter(){const x=l[courant()];if(x)x.tour=1},pret:()=>true,
  lacher(){g++;arret?.abort();l=[];ms=null;taire(a)}
 }
}

/* ---- Le repli : un morceau après l'autre, dans le même élément audio ----
   Pour un appareil qui ne saurait pas faire un flux continu. Un léger souffle peut séparer deux morceaux ; tout le reste est pareil.
   L'appareil décode le morceau et reçoit des échantillons tout simples : il sait les lire et s'y placer exactement, même là où un petit WebM seul ne se
   lit pas (Safari). S'il ne décode pas, ou ne répond pas, il reçoit le WebM tel quel. */
function simple(a,{cache,suite,echec,fin,voulu,attendre,ecouter}){
 let g=0,x=null,url='',arret=null,apres=null,ou=null,decode=true;  // « ou » : où l'on se placera, tant que le morceau est en route
 const decoder=async b=>{
  let t;const muet=new Promise((_,non)=>{t=setTimeout(non,MUET,Error('muet'))});
  try{return W.wav([(await Promise.race([new OfflineAudioContext(1,1,TAUX).decodeAudioData(b),muet])).getChannelData(0)],TAUX)}finally{clearTimeout(t)}
 };
 async function charger(y,signal,presse){
  const t=octets(y.d.v.tete),b=new Uint8Array(t.length+y.d.m[y.i].octets);b.set(t);let n=t.length;
  for await(const u of cache.flux(y.d,y.i,{arret:signal,presse})){b.set(u,n);n+=u.length}
  b.fill(0,t.length+10,t.length+14);  // l'heure du morceau dans l'enregistrement : il commence ici à zéro
  if(decode)try{return new Blob([await decoder(b.slice().buffer)],{type:'audio/wav'})}catch{decode=false}
  return new Blob([b],{type:'audio/webm'})
 }
 async function aller(n,y,decalage){
  const pret=apres&&apres.i===y.i&&apres.d===y.d?apres.b:charger(y,arret.signal,true);x=y;apres=null;ou=decalage;
  const lent=setTimeout(()=>{if(n===g)attendre()},250),b=await pret.finally(()=>clearTimeout(lent));if(n!==g)return;
  if(url)URL.revokeObjectURL(url);a.src=url=URL.createObjectURL(b);if(decalage)a.currentTime=decalage;ou=null;
  if(voulu())a.play().catch(()=>{});
  const z=suite(y);if(z){apres={i:z.i,d:z.d,b:charger(z,arret.signal)};apres.b.catch(()=>{})}
 }
 const partir=(n,y,k)=>aller(n,y,k).catch(e=>{if(n===g&&e.name!=='AbortError')echec(e)});
 ecouter(a,'ended',()=>{if(!x||ou!==null)return;const z=suite(x);if(z)partir(g,z,0);else fin()});
 return{
  jouer(y,ou){const n=++g;arret?.abort();arret=new AbortController;apres=null;a.pause();taire(a);partir(n,y,(ou-y.d.m[y.i].debut)/1000)},
  couper(){apres=null},enjamber(){},eveiller(){},avance:()=>0,
  position(){if(!x)return null;const m=x.d.m[x.i];return{...x,ms:Math.max(m.debut,Math.min(m.fin-1,m.debut+(ou??a.currentTime??0)*1000))}},
  recompter(){if(x)x={...x,tour:1}},pret:()=>ou===null,
  lacher(){g++;arret?.abort();x=null;apres=null;taire(a)}
 }
}

/* ---- Le lecteur ----
   sur.etat(état) : vide, attente, lecture, pause, fin ; sur.lieu(place) : un autre morceau ou l'autre moitié ; sur.temps(place) : à chaque image ;
   sur.regles() : une boucle vient de finir ; sur.echec(raison) : « absent », « faux » ou « lecture ». */
const LIBRE={fois:1,sans:false,boucle:null,borne:null};
function creer({cache,audio=new Audio,sur={},repli=!possible()}){
 const a=audio;let regles={...LIBRE},x=null,charge=false,voulu=false,sourd=true,fini='',lieu='',heure=0,reveil=0,dormir=false,coupe=false,panne=null,image=0;  // « panne » : le passage que l'on vient de reprendre après un échec
 // « coupe » : le système a pris le son (appel, message vocal, autre application) sans que la personne ait mis en pause ; il peut le rendre.
 // Un lecteur fermé n'écoute plus rien : le même élément audio, déjà permis par un geste, peut servir au suivant. Les écouteurs se retirent un à un :
 // un vieux navigateur ne connaît pas le signal qui les retirerait tous, et Node en oublie.
 const postes=[],ecouter=(o,n,h)=>{o.addEventListener?.(n,h);postes.push([o,n,h])};
 a.defaultPlaybackRate=a.playbackRate=1;  // le lecteur d'avant, sur ce même élément, a pu finir plus lent ou plus rapide
 a.preload='auto';a.preservesPitch=true;if('webkitPreservesPitch' in a)a.webkitPreservesPitch=true;
 const suite=y=>{
  const z=C.suivant(y.d,y,regles);
  if(!z||dormir&&!(z.i>y.i&&z.i<=C.passage(y.d,y.i)[1]))return null;
  return{d:y.d,i:z.i,tour:z.tour,fini:z.fini}
 };
 const etat=()=>!x?'vide':fini?'fin':!voulu?'pause':sourd?'attente':'lecture';
 const dire=()=>{sur.etat?.(etat());battre()};
 function terminer(){
  const p=sortie.position(),B=regles.boucle;if(B&&p&&!dormir&&p.i>=B.x&&p.i<=B.y){regles={...regles,boucle:null};sur.regles?.()}  // la répétition demandée finit avec la récitation
  voulu=false;charge=false;fini=dormir?'nuit':'fin';
  // Après la fin, on repart du début ; après la minuterie ou la borne d'un passage, du vers qui suit.
  const v=p?C.voisin(p.d,p.i,1):-1;x={d:x.d,i:(dormir||regles.borne!=null)&&v>=0?v:0,tour:1};x.ms=x.d.m[x.i].debut;
  dormir=false;heure=0;sortie.lacher();lieu='';dire()
 }
 function echec(e,ici=position()){
  // Un décodeur tombé : on rebâtit une fois au même endroit ; un passage abîmé en route : on le reprend à son début. S'il échoue encore, on s'arrête dessus et on le dit.
  let p=e.y||ici;if(p&&(e.y||e.message==='faux'))p={...p,ms:p.d.m[p.i].debut};
  if(e.message!=='absent'&&voulu&&p&&(panne?.i!==p.i||panne.d!==p.d)){panne=p;sortie.lacher();return lancer(p.d,p.i,p.ms,p.tour)}
  panne=null;arreter(p);lieu='';tic();sur.echec?.(['absent','faux'].includes(e.message)?e.message:'lecture')
 }
 /* L'appareil a refermé le flux (la mémoire reprise, une autre sortie de son) et l'élément a pu revenir à zéro : on s'en tient à la dernière place connue.
    En lecture, on y rebâtit tout de suite ; en pause, quand on relance. */
 const perdu=()=>{if(charge)voulu?echec(Error('lecture'),x):arreter(x)};
 const sortie=repli?simple(a,{cache,suite,echec,fin:terminer,voulu:()=>voulu,attendre(){sourd=true;dire()},ecouter}):continu(a,{cache,suite,echec,perdu,voulu:()=>voulu});
 function position(){
  const p=charge&&sortie.position()||x;if(!p)return null;
  const m=p.d.m[p.i];return{...p,vers:m.vers,reprise:m.reprise,moitie:C.moitieA(m,p.ms)}
 }
 function lancer(d,i,ms,tour=1){
  x={d,i,tour,ms:ms??d.m[i].debut};charge=true;voulu=true;sourd=true;fini='';lieu='';
  sortie.jouer({d,i,tour},x.ms,!!panne);jouerSon();tic();dire()
 }
 /* Dans le geste même : c'est lui qui donne au navigateur le droit de faire du bruit, avant que le premier octet soit là. */
 function jouerSon(tout=true){
  globalThis.dispatchEvent?.(new CustomEvent('turath-son',{detail:'qasaid'}));
  if(tout)a.play()?.catch(e=>{if(e.name==='NotAllowedError'){voulu=false;dire()}})
 }
 function arreter(p=position()){voulu=false;if(p)x={d:p.d,i:p.i,tour:p.tour,ms:p.ms};charge=false;a.pause();sortie.lacher();dire()}
 function tic(){
  const p=position();if(!p||fini)return;  // à la fin, l'écran reste sur ce qui vient d'être dit ; la place, elle, est déjà revenue au début
  if(charge&&a.readyState)x={d:p.d,i:p.i,tour:p.tour,ms:p.ms};
  if(voulu&&heure&&!dormir&&Date.now()>=heure){dormir=true;sortie.couper()}
  const k=p.i+'/'+p.tour+'/'+p.moitie;
  if(k!==lieu){
   const morceau=lieu.split('/')[0]!==String(p.i);lieu=k;
   if(morceau&&charge&&voulu){if(!sourd)panne=null;cache.preparer(p.d,p.i)}
   if(p.fini&&regles.boucle){regles={...regles,boucle:null};sur.regles?.()}
   sur.lieu?.(p)
  }
  sur.temps?.(p)
 }
 const battre=()=>{cancelAnimationFrame(image);if(etat()==='lecture'&&!document.hidden)image=requestAnimationFrame(()=>{tic();battre()})};
 ecouter(a,'timeupdate',()=>{sortie.eveiller();if(document.hidden||!voulu)tic()});
 ecouter(a,'playing',()=>{
  if(!voulu&&charge&&!a.paused){if(!coupe)return a.pause();voulu=true}  // le son est rendu : la récitation reprend, sauf si l'on a mis en pause entre-temps
  coupe=sourd=false;dire()
 });
 ecouter(a,'waiting',()=>{sourd=true;dire();if(charge)sortie.enjamber()});
 // Le système peut couper le son lui-même (appel, autre application) : on le voit ici.
 ecouter(a,'pause',()=>{if(voulu&&a.paused&&!a.ended&&charge&&sortie.pret()){voulu=false;coupe=true;dire()}});
 /* La fin dite par l'élément. Si les règles viennent de changer, dans le dernier quart de seconde, il ne pouvait plus le savoir : la voix reprend alors au vers qui suit. */
 ecouter(a,'ended',()=>{
  if(repli||!charge)return;const p=sortie.position(),y=voulu&&p?p.ms-p.d.m[p.i].debut<100&&p.fin-p.o>.3?p:suite(p):null;
  y?lancer(y.d,y.i,undefined,y.tour):terminer()
 });
 ecouter(a,'error',()=>{if(charge&&a.error)echec(Error('lecture'))});
 ecouter(document,'visibilitychange',()=>{sortie.eveiller();tic();battre()});
 ecouter(globalThis,'turath-son',ev=>{if(ev.detail!=='qasaid')pause()});
 function pause(){coupe=false;if(!voulu)return;voulu=false;a.pause();dire()}
 /* Une minuterie passée pendant une pause est oubliée quand on relance : la suite se dit de nouveau. */
 const echue=()=>{if(heure&&Date.now()>=heure){heure=0;if(dormir){dormir=false;if(charge)sortie.couper()}}};
 function reprendre(){if(!x)return;echue();cache.insister?.();if(!charge)return lancer(x.d,x.i,x.ms,x.tour);voulu=true;fini='';jouerSon(sortie.pret());dire()}  // en lecture simple, le vers attendu n'est pas encore attaché : lancer l'élément redirait celui d'avant
 return{
  audio:a,continu:!repli,etat,position,pause,reprendre,arreter:()=>arreter(),
  jouer:(d,i,ms)=>{panne=null;echue();lancer(d,i,ms)},
  basculer(){voulu?pause():reprendre()},
  /* Prendre le droit de faire du bruit dans le geste même, quand le texte et les repères ne sont pas encore là. */
  amorcer(){if(!charge)a.play()?.catch(()=>{})},
  /* Se placer sans lancer le son : à l'ouverture, ou quand on change de voix à l'arrêt. */
  viser(d,i,ms){a.pause();voulu=false;charge=false;fini='';sortie.lacher();x={d,i,tour:1,ms:ms??d.m[i].debut};lieu='';tic();dire()},
  aller(d,ms){const i=C.morceauA(d,ms);if(voulu)this.jouer(d,i,ms);else this.viser(d,i,ms)},
  regler(r){
   const neuve='boucle' in r&&r.boucle!==regles.boucle;regles={...regles,...r};
   if(neuve){if(x)x={...x,tour:1};if(charge)sortie.recompter()}  // un passage se compte depuis sa première fois
   if(charge)sortie.couper()
  },
  vitesse(v){a.defaultPlaybackRate=a.playbackRate=v},
  minuterie(minutes){
   heure=minutes?Date.now()+minutes*6e4:0;clearInterval(reveil);
   // Sans réseau, le son n'avance plus et rien ne regarde l'heure : on la surveille ici, pour que la voix ne reparte pas en pleine nuit.
   if(heure)reveil=setInterval(()=>{if(!heure)clearInterval(reveil);else if(Date.now()>=heure&&etat()==='attente'){heure=0;dormir=false;arreter()}},5e3);
   if(dormir){dormir=false;if(charge)sortie.couper()}},
  get heure(){return heure&&!voulu&&Date.now()>=heure?0:heure},get endormi(){return fini==='nuit'},get regles(){return regles},get avance(){return sortie.avance()},
  fermer(){arreter();clearInterval(reveil);cancelAnimationFrame(image);x=null;regles={...LIBRE};heure=0;dormir=false;for(const[o,n,h]of postes.splice(0))o.removeEventListener?.(n,h);a.removeAttribute('src');a.load()}
 }
}
return{creer,possible,TYPE}
})();
if(typeof module==='object')module.exports=QasaidMoteur;
