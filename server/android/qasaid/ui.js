/* Qaṣâ’id des Cheikhs, dans l'application : l'accueil de l'onglet, le lecteur vers par vers, « Voix & Hors-ligne » et la place occupée.
   Le son ne vient que du site des voix, dépôt par dépôt ; rien n'est envoyé, et un vers n'arrive que si on le demande. */
const Qasaid=(()=>{
'use strict';
const C=QasaidCoeur,V=QasaidVues,coins=PatrimoineScenes.coins,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES);
const SITE='@@SITE@@',AUDIO='turath-qasaid-audio';
const CLE='turath.qasaid.1',CLE_CAT='turath.qasaid.catalogue',CLE_VU='turath.qasaid.vu',CLE_ICI='turath.qasaid.ici';
/* Les écrans où une récitation peut continuer de s'entendre ; ailleurs (Coran, micro, wird) elle se tait. */
const ACCOMPAGNE=['qasaid','patrimoine','livres','oeuvres','home','carnet','trouver','parametres'];
const page=()=>$('#qs-page');
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},ecrire=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));return true}catch{return false}};
const oublier=k=>{try{localStorage.removeItem(k)}catch{}};

/* ---- La liste des qaṣâ’id, gardée sur l'appareil dans sa propre petite base : des milliers de titres rempliraient la mémoire que se partagent toutes les rubriques.
   L'application n'en embarque aucune copie : elle ne grossit pas avec le nombre de qaṣâ’id. ---- */
const liste=(()=>{
 const agir=(mode,f)=>new Promise((oui,non)=>{
  const r=indexedDB.open('turath-qasida-liste',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('liste');r.onerror=r.onblocked=()=>non(r.error);
  r.onsuccess=()=>{const b=r.result,t=b.transaction('liste',mode),q=f(t.objectStore('liste'));t.oncomplete=()=>{b.close();oui(q.result)};t.onabort=t.onerror=()=>{b.close();non(t.error)}}
 });
 return{lire:()=>agir('readonly',s=>s.get('catalogue')).catch(()=>null),ecrire:x=>agir('readwrite',s=>s.put(x,'catalogue')).then(()=>true,()=>false)}
})();
let mem=C.memoire(lire(CLE,null)),cat={du:'',l:[],par:new Map,recueils:new Map,cachees:new Set,attend:false};
/* L'application lit d'une liste ce qu'elle en comprend, même enrichie depuis ; une liste qui demande en entier une application plus récente est laissée de côté. */
const lisible=x=>{const c=C.catalogue(x,true);return c&&!c.trop?c:null};
/* La liste gardée se relit une fois, à la première visite de l'onglet, de la recherche ou des favoris : l'application démarre sans y toucher.
   Celle que les versions d'avant rangeaient dans la mémoire partagée est reprise, puis ôtée de là ; si la base manque à l'appareil, elle y reste, et tout marche comme avant. */
let pret=false,amorce=null;
const debut=()=>amorce??=(async()=>{
 const a=lisible(await liste.lire()),vieux=lire(CLE_CAT,null),b=lisible(vieux);
 if(b&&(!a||b.du>a.du)){cat=b;if(await liste.ecrire(vieux))oublier(CLE_CAT)}
 else{if(a)cat=a;if(vieux!=null)oublier(CLE_CAT)}
 pret=true;noterIci()
})();
const ranger=async x=>{if(await liste.ecrire(x))oublier(CLE_CAT);else ecrire(CLE_CAT,x)};
let vue={maitre:'',style:'tous',mots:'',gardees:false,favoris:false,champ:false},ou='',tour=0;
let f=null,d=null,son=null,entendu=false,suivi=true,glisse=false,actif=-1,coupure=false,plein=false;
const fiches=new Map,dernieres=new Map,places=new Map;  // les fiches déjà lues, et ce qui est gardé de chaque qaṣîda
const retenir=()=>ecrire(CLE,mem);
const nomMaitre=q=>P.par(q.maitre)?.nom||q.maitre,voieDe=q=>q.voie||P.par(q.maitre)?.voie||'';
const nomDe=(x,v)=>x.id+'/'+v.id,ici=id=>mem.q[id]||{};

/* ---- Le catalogue, relu au plus toutes les dix minutes, le temps que le site lui-même le garde : une qaṣîda publiée paraît sans nouvelle version de l'application ---- */
const sceau=c=>c.l.map(q=>q.id+q.fiche.sha256+(q.recueil||'')+(q.rang||'')).join()+[...c.recueils.values()].map(r=>[r.id,r.titre,r.arabe,r.aussi,r.genre,r.total]).join()+[c.attend,c.cachees.size];
/* La liste ne se lit pas au-delà de ce qu'elle peut peser : un site abîmé ne remplit pas la mémoire de l'appareil. */
const POIDS_MAX=16e6;
async function borne(r){
 if(!r.body?.getReader)return r.json();
 const l=[],lecteur=r.body.getReader();let n=0;
 for(;;){const {done,value}=await lecteur.read();if(done)break;n+=value.length;if(n>POIDS_MAX){lecteur.cancel().catch(()=>{});throw Error('trop')}l.push(value)}
 return JSON.parse(await new Blob(l).text())
}
let horsReseau=false;  // la dernière lecture a échoué faute de réseau : ce n'est pas « rien n'est publié »
let depasse=false;     // la liste publiée demande en entier une application plus récente : on garde celle que l'on a, et on le dit
async function actualiser(force){
 await debut();
 if(!force&&Math.abs(Date.now()-lire(CLE_VU,0))<6e5)return false;
 const a=new AbortController,t=setTimeout(()=>a.abort(),15e3);
 try{
  horsReseau=true;const r=await fetch(SITE+AUDIO+'/catalogue.json',{signal:a.signal,cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'});horsReseau=false;
  if(!r.ok)return false;
  const x=await borne(r),c=C.catalogue(x,true);if(!c)return false;
  if(c.trop){const neuf=!depasse;depasse=true;ecrire(CLE_VU,String(Date.now()));return neuf}  // rien ne s'efface : ce n'est pas « plus rien n'est publié »
  if(c.du<cat.du)return false;
  ecrire(CLE_VU,String(Date.now()));const neuf=sceau(c)!==sceau(cat)||depasse,date=c.du!==cat.du;depasse=false;cat=c;noterIci();if(neuf||date)await ranger(x);
  if(await cache.accorder(cat))versGardes=null;  // à chaque lecture réussie, même sans nouveauté : ce qui n'est plus publié quitte l'appareil
  return neuf
 }catch{return false}finally{clearTimeout(t)}
}
const cache=QasaidCache.creer({site:n=>SITE+n+'/',change:()=>rafraichir()});
async function prendre(q){
 const g=fiches.get(q.id);if(g?.sha===q.fiche.sha256)return g.f;
 let x;
 try{x=await cache.fiche(q)}
 catch(err){
  // Le catalogue a pu changer depuis : on le relit avant de renoncer.
  if(err.message!=='absent')throw err;
  const vu=q.fiche.sha256;await actualiser(true);q=cat.par.get(q.id);if(!q||q.fiche.sha256===vu)throw err;
  x=await cache.fiche(q)
 }
 // Sans réseau, c'est l'ancienne qui sert : elle garde son empreinte, et la nouvelle se redemandera à la prochaine ouverture.
 const vieille=cache.ancienne(x);if(vieille&&g)x=g.f;
 fiches.set(q.id,{sha:vieille?g?.sha||'':q.fiche.sha256,f:x});retenirVers(x);return x
}
/* Une voix introuvable sur le site a pu être remplacée depuis : on relit la liste, puis la fiche. Rend la même voix dans son nouveau fichier, ou null. */
let relecture=null;
const relire=()=>relecture??=actualiser(true).finally(()=>setTimeout(()=>{relecture=null},1e4));
async function renouveler(x,v){
 await relire();const q=cat.par.get(x.id),y=q&&await prendre(q).catch(()=>null),w=y?.voix.find(k=>k.id===v.id);
 return w&&w.fichier!==v.fichier?{x:y,v:w}:null
}
/* Chercher dans le texte de ce qui est gardé : les fiches se relisent une à une, à la première recherche, et seul le texte de leurs vers reste en mémoire. */
let versGardes=null;
const enVers=x=>({id:x.id,titre:x.titre,vers:x.vers.map(v=>[v[0],C.plier(v.join(' '))])});
const lesVers=()=>versGardes??=(async()=>{const l=new Map;await cache.parcourir(x=>{if(!x.exemple)l.set(x.id,enVers(x))});return l})();
const retenirVers=x=>{if(versGardes&&!x.exemple)versGardes.then(l=>l.set(x.id,enVers(x)))};
/* Ce qui est gardé, qaṣîda par qaṣîda et style par style : « prête » dès qu'une voix entière est là. Le résumé de chaque fiche y suffit : aucun texte n'est relu. */
async function inventaire(){
 await debut();await cache.pret;const l0=await cache.rayons().catch(()=>[]);places.clear();
 for(const x of l0){
  if(!cat.par.has(x.id))continue;
  const l=x.voix.map(v=>({style:v.style,...C.etatRayon(v,cache.gardes)})),bilan=l=>l.some(y=>y.etat==='prete')?'prete':l.some(y=>y.n)?'partielle':'absente';
  places.set(x.id,{tous:bilan(l),kurel:bilan(l.filter(y=>y.style==='kurel')),rajass:bilan(l.filter(y=>y.style==='rajass'))})
 }
}
const demander=()=>{navigator.storage?.persist?.().catch(()=>{})};  // que le système ne reprenne pas la place de lui-même

/* ---- La lecture ---- */
const joue=()=>['lecture','attente'].includes(son?.etat());
function moteur(audio){
 if(son)return son;
 son=QasaidMoteur.creer({cache,audio,repli:mem.regles.simple===true||!QasaidMoteur.possible(),sur:{etat:surEtat,lieu:surLieu,temps:surTemps,regles:()=>dire(),echec:surEchec}});
 son.vitesse(mem.regles.vitesse);return son
}
/* La qaṣîda qui devient celle de l'écran. Une autre récitation en cours s'arrête : on n'entend que ce que l'on voit. */
const entiere=v=>C.etat(C.deplier(v),cache.gardes).etat==='prete';
/* La voix qui sert pour une qaṣîda : celle que l'on y a retenue. w, quand on arrive de sa voisine dans un recueil : la voix que l'on écoutait là,
   si elle la récite aussi, sinon une voix du même style. Sans Internet, ou tant qu'aucune n'est retenue, plutôt une voix gardée en entier : c'est elle qui s'entendra. */
function elire(x,w){
 const l=x.voix,retenue=l.find(v=>v.id===ici(x.id).voix),voulue=v=>w?v.style===w.style:vue.style==='tous'||v.style===vue.style,seul=navigator.onLine===false;
 const su=w?C.memeVoix(l,w):retenue;
 return{su,v:su&&(!seul||entiere(su))?su:l.find(v=>voulue(v)&&entiere(v))||seul&&l.find(entiere)||su||l.find(voulue)||retenue||l[0]}
}
function choisir(x){
 const w=souhait?.pour===x.id?souhait:null;souhait=null;
 if(f===x&&d)return;
 if(f?.id===x.id&&d&&joue())return remplacer(x);
 const {su,v}=elire(x,w),s=ici(x.id);
 if(su&&v!==su)notice(`Sans Internet : voici « ${v.nom} », gardée sur l’appareil.`);
 if(f?.id!==x.id&&!relais?.passe)traversees.clear();
 if(son&&f?.id!==x.id)son.arreter();
 f=x;d=C.deplier(v);actif=-1;entendu=false;
 moteur().regler({fois:mem.regles.fois,sans:mem.regles.sans===true,boucle:null});
 son.viser(d,s.vers!==undefined&&s.vers<x.vers.length?C.depart(d,s.vers):0)
}
/* La même qaṣîda dans sa version d'aujourd'hui : la voix et le vers restent, et ce qui sonnait sonne encore. */
function remplacer(x){
 const p=son.position(),i=versIci(p),marche=joue(),b=son.regles.boucle,avant=d.v,reste=k=>String(d.v[k])===String(avant[k]);
 f=x;d=C.deplier(x.voix.find(v=>v.id===d.id)||x.voix.find(v=>v.style===d.style)||x.voix[0]);
 if(d.v.fichier!==avant.fichier){
  const j=i<0?0:C.depart(d,Math.min(i,x.vers.length-1));
  if(b)son.regler({boucle:C.boucle(d,b.a,b.b,b.fois,j)});
  marche?son.jouer(d,j):son.viser(d,j)
 }else if(p&&!(marche&&reste('morceaux')&&reste('reperes'))){  // le même enregistrement, mais ses vers ont changé de numéro : on continue au même instant, avec les nouveaux
  if(b)son.regler({boucle:{...b,a:d.m[b.x].vers,b:d.m[b.y].vers}});
  marche?son.jouer(d,p.i,p.ms):son.viser(d,p.i,p.ms)
 }  // seul le texte a changé : l'enregistrement est le même, la lecture en cours continue sans rien sentir
 if(ou==='lecture')lecture(-1);else if(ou==='voix')pageVoix()
}
let dernier=null;
function noter(vers){
 const s=mem.q[f.id]??={};s.voix=d.id;s.vers=vers;s.loin=Math.max(s.loin??0,vers);s.quand=Date.now();retenir();
 if(!f.exemple&&dernier!==f.id){dernier=f.id;ecrire(CLE_ICI,{id:f.id,titre:f.titre,n:f.vers.length})}
}
/* Pour l'accueil de l'application, qui s'affiche avant que la liste soit relue : le titre de la dernière écoutée. Il suit la liste à chaque relecture ;
   « false » dit qu'il n'y a rien à reprendre. */
const derniere=()=>vraies().filter(x=>ici(x.id).quand).sort((a,b)=>ici(b.id).quand-ici(a.id).quand)[0];
function noterIci(){
 const q=derniere();dernier=null;
 if(q)ecrire(CLE_ICI,{id:q.id,titre:q.titre,n:q.vers});else if(cat.l.length||lire(CLE_ICI,null)===null)ecrire(CLE_ICI,false)
}
/* Le vers où l'on est ; pendant un refrain, celui qui vient d'être dit ; -1 dans l'introduction. */
function versIci(p=son?.position()){
 if(!p)return -1;if(p.vers>=0)return p.vers;
 for(let k=p.i;k>=0;k--)if(p.d.m[k].vers>=0)return p.d.m[k].vers;
 return -1
}
const aller=i=>{if(i<0)return;renoncer();joue()?son.jouer(d,i):(son.viser(d,i),noter(d.m[i].vers));suivre(true)};
function changerVoix(id){
 const v=f.voix.find(x=>x.id===id);if(!v||v.id===d.id)return;
 dernieres.set(f.id+'/'+d.style,d.id);
 const autre=C.deplier(v),p=son.position(),place=C.changer(d,p?.i??0,autre),marche=joue(),b=son.regles.boucle;
 d=autre;(mem.q[f.id]??={}).voix=id;retenir();
 if(b)son.regler({boucle:C.boucle(d,b.a,b.b,b.fois,place.i)});
 marche?son.jouer(d,place.i):son.viser(d,place.i);
 if(ou==='lecture'){voixEnHaut();onde();eclairer();etatsVers()}else if(ou==='voix')listeVoix()
}
function surLieu(p){
 if(p.vers>=0&&joue())noter(p.vers);
 echeance=son.heure;
 if(joue()&&p.i>=p.d.m.length-2)preparerSuite(p.i>=p.d.m.length-1);
 if(ou==='lecture'){eclairer(p);dire()}
 mini();signaler()
}
function surEtat(etat){
 patienter(etat);
 if(etat==='lecture'||etat==='attente'){entendu=true;echeance=son.heure;if(etat==='lecture'&&coupure)coupure=false}
 for(const b of document.querySelectorAll('[data-qs=lire]')){
  const marche=joue(),grand=b.classList.contains('qs-lire');
  b.innerHTML=`<i>${V.signe(marche?'pause':'jouer',grand?31:19)}</i>`;b.setAttribute('aria-label',marche?'Mettre en pause':'Écouter');b.classList.toggle('qs-attend',etat==='attente')
 }
 page()?.classList.toggle('qs-joue',etat==='lecture');if(etat==='fin'&&etatVu!=='fin')enchainer();etatVu=etat;  // la fin ne s'enchaîne qu'une fois, au moment où elle arrive
 titrer();dire();mini();veiller();signaler();prevenir();if(ou==='voix')majVoix()
}
/* ---- Dans un recueil, la fin d'une qaṣîda appelle la suivante, avec la même voix si elle la récite : une œuvre en trente parties s'écoute d'un trait ----
   Le passage se fait sans dire « arrêt » au service d'Android : écran éteint, il ne pourrait plus être relancé, et la suite ne viendrait jamais.
   La minuterie de sommeil reste maîtresse : si elle a parlé, rien ne s'enchaîne ; sinon elle continue de compter pendant la suite. */
let souhait=null,echeance=0,etatVu='',relais=null,prete='';  // souhait : {pour (la qaṣîda que l'on va ouvrir), la voix que l'on quitte} ; echeance : l'heure de la minuterie, que la fin d'une récitation efface du lecteur ; relais : le passage en cours ; prete : celle dont la suite est déjà demandée
const rangIci=()=>{const q=f&&cat.par.get(f.id);return q?C.rangDans(q):null},laSuite=()=>{const rg=rangIci();return rg?.apres?rg:null};
/* Une partie qui manque ne se saute pas toute seule : l'œuvre semblerait se suivre. Les poèmes d'un même livre, eux, s'enchaînent toujours. */
const trou=rg=>rg?.r.genre==='suite'?rg.manque:0,enchaine=()=>mem.regles.enchaine!==false;
/* Les parties que l'écoute vient de traverser d'elle-même. Un de leurs écrans, resté derrière dans l'historique, montre en y revenant celle que l'on entend :
   revenir sur ses pas ne coupe pas la récitation. */
const traversees=new Set;
/* Son texte d'abord ; ses premiers sons seulement pendant le dernier passage d'ici, quand plus rien ne reste à lui disputer. */
function preparerSuite(sons){
 const rg=laSuite();if(!rg||trou(rg)||!enchaine())return;
 const de=f.id,w={id:d.id,nom:d.nom,style:d.style},cle=de+(sons?'/sons':'');if(prete===cle||prete===de+'/sons')return;prete=cle;
 prendre(rg.apres).then(x=>{if(sons&&f?.id===de&&joue())cache.preparer(C.deplier(elire(x,w).v),0,1)},()=>{if(prete===cle)prete=''})
}
function enchainer(){
 if(son.endormi||!enchaine())return;
 const rg=rangIci(),k=trou(rg);
 if(k)notice(`La partie ${k} n’est pas encore là : la récitation s’arrête ici.`);else if(rg?.apres)relayer(rg)
}
/* La personne reprend la main pendant que la suite arrive (une pause, des écouteurs débranchés, un autre vers, une autre écoute) : plus rien ne partira tout seul. */
const renoncer=()=>{if(relais&&!relais.passe){relais=null;signaler()}};
/* Passer à la voisine sans quitter l'écoute. L'écran ne suit que s'il montrait celle que l'on quitte : ailleurs dans l'application, rien ne bouge sous les doigts. */
async function relayer(rg){
 const jeton=relais={de:f,fin:son.etat()==='fin',passe:false},nuitA=echeance;
 let x=null;try{x=await prendre(rg.apres);await cache.pret}catch{}
 if(relais!==jeton)return;  // entre-temps, on a repris la main, ou un autre passage a commencé
 // Demandée pendant le dernier vers, la suite vient aussi s'il a fini de se dire avant qu'elle arrive ; mais jamais après l'heure de la minuterie.
 const s=son.etat(),va=f===jeton.de&&(s==='fin'||!jeton.fin&&joue()),tard=son.endormi||s==='fin'&&nuitA&&Date.now()>=nuitA;
 if(!va||!x||tard){
  relais=null;signaler();
  if(va&&!x)notice(navigator.onLine===false?'Sans Internet : la suite n’est pas sur l’appareil.':'La suite n’a pas pu s’ouvrir.');
  return
 }
 const {p,id}=ecran(),dedans=p==='qasaid'&&id===f.id&&['lecture','voix'].includes(ou)?ou:'',b=document.activeElement,main=dedans&&page().contains(b)&&(b.dataset.qs||'lire'),quittee=f.id;
 jeton.passe=true;if(dedans)ou='';  // l'écran montre encore celle que l'on quitte : il ne se met plus à jour, il va se refaire
 souhait={pour:x.id,id:d.id,nom:d.nom,style:d.style};
 try{choisir(x);traversees.add(quittee);son.jouer(d,0);if(nuitA>Date.now()){son.minuterie((nuitA-Date.now())/6e4);echeance=son.heure}}
 finally{relais=null;signaler()}
 if(dedans){
  dedans==='voix'?pageVoix():lecture(-1);
  // La main reste au même bouton ; s'il n'y est plus, elle va à celui qui met en pause.
  if(main){const l=[...page().querySelectorAll('button:not(:disabled)')];(l.find(y=>y.dataset.qs===main)||l.find(y=>['lire','battre'].includes(y.dataset.qs)))?.focus({preventScroll:true})}
  suivrePartie(quittee)
 }
 mini();notice(`${C.nomVoisine(rg,1)} : ${x.titre}`)
}
/* L'adresse suit l'écran : le retour ramène au recueil ou à la liste, pas à la partie finie. Une feuille ouverte rend d'abord son pas d'historique : c'est la page du
   dessous qui change d'adresse. */
const adresse=(id,suite='')=>{try{history.replaceState(history.state,'','#qasaid/'+id+suite)}catch{}};
function suivrePartie(quittee){
 const poser=()=>{
  const {p,id,suite}=ecran(),k=history.state?.pas;if(p!=='qasaid'||id!==quittee)return;
  adresse(f.id,suite[1]==='voix'?'/voix':'');if(venues.get(k)==='#qasaid/'+quittee)venues.set(k,'#qasaid/'+f.id)
 },quand=()=>Object.keys(history.state||{}).some(k=>k!=='pas')?addEventListener('popstate',poser,{once:true}):poser();
 boite?.open?fermer(quand):quand()
}
/* La récitation s'est tue faute de réseau : hors du lecteur, qui l'écrit au-dessus de l'onde, l'application le dit une fois. */
function prevenir(){if(son.etat()==='attente'&&cache.coupee&&!coupure&&ou!=='lecture'){coupure=true;notice('Connexion coupée : la récitation reprendra toute seule.')}}
/* Sans réseau, la récitation attend la suite ; au bout de cinq minutes elle s'arrête d'elle-même, pour ne pas tenir l'appareil éveillé toute la nuit. */
let patience=0;
function patienter(etat){
 if(etat!=='attente'){clearTimeout(patience);patience=0;return}
 patience||=setTimeout(()=>{patience=0;if(son?.etat()!=='attente')return;son.arreter();cache.relacher();notice('Pas de connexion depuis cinq minutes : la récitation est en pause.')},3e5)
}
/* Le mot en haut de la carte active. Pendant un refrain, le vers qui vient d'être dit garde sa carte. */
const quoi=()=>joue()?son.position()?.vers<0?'Refrain':'Actif':entendu?'En pause':'Prêt';
const titrer=()=>{const z=$('.qs-act-haut .qs-voile'),t=quoi();if(z&&z.textContent!==t)z.textContent=t};
async function surEchec(raison){
 if(raison==='absent'&&f){
  const x=f,v=d.v,r=await renouveler(x,v);if(f!==x||d.v!==v||!entendu)return;  // on est passé à autre chose entre-temps
  if(r){remplacer(r.x);return son.reprendre()}
 }
 const m={absent:'Cette voix n’est pas en ligne pour l’instant.',faux:'Ce passage est arrivé abîmé. Touche-le encore pour le redemander.'}[raison];
 if(m)return notice(m);
 if(!mem.regles.simple&&son.continu){  // l'appareil n'a pas su lire le flux : on passe à la lecture simple, une fois pour toutes
  const p=son.position(),a=son.audio,b=son.regles.boucle,reste=son.heure?(son.heure-Date.now())/6e4:0;mem.regles.simple=true;retenir();son.fermer();son=null;
  moteur(a).regler({fois:mem.regles.fois,sans:mem.regles.sans===true,boucle:b});if(reste)son.minuterie(reste);if(p)son.jouer(p.d,p.i,p.ms);
  return notice('Lecture simple activée pour cet appareil.')
 }
 notice('Cet appareil n’a pas pu lire ce passage.')
}
addEventListener('turath-son',ev=>{if(ev.detail!=='qasaid'){renoncer();entendu=false;mini();signaler()}});
/* L'écran reste allumé pendant qu'une récitation se suit des yeux. */
let veille=false;
function veiller(){
 const v=ou==='lecture'&&joue()&&!document.hidden;if(v===veille)return;veille=v;
 try{window.TurathKamil?.postMessage(JSON.stringify({i:0,op:'ecran',veille:v}))}catch{}
}
document.addEventListener('visibilitychange',veiller);

/* ---- Écran éteint : la récitation en cours se montre et se commande sur l'écran verrouillé ----
   Sur Android, le service de lecture tient aussi le son en vie ; ailleurs (iPhone, navigateur), c'est le navigateur qui s'en charge.
   Ce service ne garde l'appareil éveillé qu'un quart d'heure après la dernière nouvelle de la page : tant que la voix avance, elle lui en redonne
   toutes les cinq minutes, même quand c'est un seul vers qui se répète sans fin. */
const RAPPEL=3e5;
let ditDehors='',ditQuand=0;
const GESTES={lire:()=>{renoncer();son.reprendre()},pause:()=>{renoncer();son.pause()},avant:()=>pas(-1),apres:()=>pas(1),arret:()=>fermerSon()};
const service=()=>nativeEdition&&window.TurathQasaid;
function annoncer(m){
 const pont=service(),dit=JSON.stringify(m),lit=m.etat==='lecture',t=Date.now();if(!pont||dit===ditDehors&&!(lit&&t-ditQuand>=RAPPEL))return;
 ditDehors=dit;ditQuand=lit?t:0;
 pont.onmessage??=ev=>{if(!(ou==='essai'&&QasaidControle.commander(ev.data))&&f&&son)GESTES[ev.data]?.()};
 try{pont.postMessage(dit)}catch{}
}
/* Hors du lecteur, où l'on en est : dans un recueil, son rang d'abord (« Partie 7 · Vers 3 / 40 »). */
const rangDit=q=>{const r=C.recueilDe(q);return r?`${C.GENRES[r.genre].rang} ${q.rang}${r.total?' / '+r.total:''}`:''};
const lieuDit=(v,qui)=>[rangDit(cat.par.get(f.id)),v<0?'Introduction':`Vers ${v+1} / ${f.vers.length}`,qui].filter(Boolean).join(' · ');
function signaler(){
 const pont=service(),ecran=!nativeEdition&&navigator.mediaSession;if(!pont&&!ecran)return;
 const s=son?.etat(),marche=joue(),v=versIci();
 if(relais&&(relais.passe||s==='fin'))return;  // d'une qaṣîda à la suivante, rien ne dit « arrêt » : le service garde la main
 const m=marche||entendu&&s==='pause'?{etat:marche?'lecture':'pause',titre:f.titre,sous:lieuDit(v,d.nom)}:{etat:'arret'},dit=JSON.stringify(m);
 if(pont)return annoncer(m);
 if(m.titre)place(ecran);
 if(dit!==ditDehors){ditDehors=dit;afficher(ecran,m)}
}
function afficher(ecran,m){
 const geste=(n,g)=>{try{ecran.setActionHandler(n,m.titre?ev=>{if(f&&son)g(ev)}:null)}catch{}};  // chaque navigateur a sa liste de commandes
 ecran.playbackState={lecture:'playing',pause:'paused',arret:'none'}[m.etat];
 ecran.metadata=m.titre?new MediaMetadata({title:m.titre,artist:m.sous,album:'Qaṣâ’id des Cheikhs'}):null;
 for(const[n,g]of Object.entries({play:'lire',pause:'pause',previoustrack:'avant',nexttrack:'apres',stop:'arret'}))geste(n,GESTES[g]);
 geste('seekto',ev=>{son.aller(d,ev.seekTime*1000);signaler()})
}
/* La vérification a montré que l'appareil sait enchaîner les vers : la lecture simple, prise un jour où il n'avait pas su, n'a plus lieu d'être. */
function continuer(){
 if(!mem.regles.simple)return false;
 delete mem.regles.simple;retenir();
 if(son){son.fermer();son=null}if(f){const x=f;f=null;choisir(x)}
 return true
}
/* La ligne de temps du lecteur n'est pas celle de l'enregistrement : on dit où l'on en est vraiment. */
function place(ecran){
 const p=son.position();if(p&&ecran.setPositionState)try{ecran.setPositionState({duration:d.duree/1000,position:Math.min(p.ms,d.duree)/1000,playbackRate:son.audio.playbackRate||1})}catch{}
}
function fermerSon(){if(!son)return;relais=null;son.arreter();cache.relacher();entendu=false;mini();signaler();if(ou==='lecture')dire()}

/* ---- L'accueil de l'onglet ---- */
const vraies=()=>cat.l.filter(q=>!q.exemple),essais=()=>cat.l.filter(q=>q.exemple);
const nomEtVoie=q=>`${nomMaitre(q)} ${voieDe(q)}`;
function accueil(){
 const p=page();p.className='t-page turath-qasida qs-accueil';
 p.innerHTML=`${V.defs}<header class="qs-tete">${V.tuile('<path class="qs-trait" d="M22 8l4 4h6v6l4 4-4 4v6h-6l-4 4-4-4h-6v-6l-4-4 4-4v-6h6Z"/>','qs-signe')}<h1>Qaṣâ’id des Cheikhs</h1>${V.bouton('chercher',V.signe('chercher',23),'qs-rond',` aria-expanded="${vue.champ}" aria-controls="qs-champ"`+V.nomDit('Rechercher une qaṣîda'))}<a class="qs-rond" href="#qasaid/cache" aria-label="Voix gardées sur l’appareil">${V.signe('fichier',23)}<i id="qs-point" hidden>${V.signe('valide',11)}</i></a></header>
 ${Livres.onglets('qasaid')}
 <label class="t-search" id="qs-champ"${vue.champ?'':' hidden'}>${icon('search')}<input type="search" id="qs-mots" dir="auto" autocomplete="off" maxlength="80" aria-label="Rechercher une qaṣîda" placeholder="Un titre, un cheikh, une voix…" value="${e(vue.mots)}"></label>
 <div class="qs-maitres" role="group" aria-label="Choisir un cheikh"></div>
 <div class="qs-puces" role="group" aria-label="Choisir un style de récitation">${V.puces(vue.style)}</div>
 <div id="qs-corps"></div>`;
 lesCheikhs();corps();inventaire().then(()=>{if(ou==='accueil')corps()});
 revoir();apprendre()
}
function lesCheikhs(){
 const noms=new Map;for(const q of vraies())noms.set(q.maitre,(noms.get(q.maitre)||0)+1);
 poser($('.qs-maitres'),V.maitres([...[...noms].sort((a,b)=>b[1]-a[1]).map(([id,n])=>({id,n,nom:P.par(id)?.nom||id})),...P.maitres.filter(m=>!noms.has(m.id)).map(m=>({id:m.id,n:0,nom:m.nom}))],vue.maitre))
}
/* La liste se relit à l'ouverture, quand Internet revient, quand l'application revient à l'écran, ou quand on le demande. Rien n'est interrompu : ni la recherche en cours
   de frappe, ni la ligne que l'on a sous les yeux. */
function revoir(force){
 actualiser(force).then(neuf=>{if(ou==='accueil'){if(neuf)lesCheikhs();corps();apprendre()}})
}
for(const[o,ev]of[[globalThis,'online'],[document,'visibilitychange']])o.addEventListener(ev,()=>{if(ou==='accueil'&&!document.hidden)revoir(horsReseau)});
/* Ce que la recherche lira se prépare d'avance, quand l'appareil n'a rien d'autre à faire : la première lettre tapée répond tout de suite. */
let appris=null;
function apprendre(){
 if(appris===cat)return;appris=cat;
 const l=vraies(),plus=globalThis.requestIdleCallback||(f=>setTimeout(f,60)),lot=i=>{if(appris!==cat||ou!=='accueil'){appris=null;return}const n=C.indexer(l,nomEtVoie,i,150);if(n>=0)plus(()=>lot(n))};
 plus(()=>lot(0))
}
/* Celle que l'on reprend : la dernière écoutée, sinon celle que le catalogue met à la une. */
const aLaUne=l=>l.filter(q=>ici(q.id).quand).sort((a,b)=>ici(b.id).quand-ici(a.id).quand)[0]||l.find(q=>q.une)||l[0];
const etatPlace=q=>places.get(q.id)?.[vue.style]||'absente';
const enJeu=q=>f?.id===q.id&&joue()?'lecture':'';
const aimee=q=>!!mem.q[q.id]?.garde;
const enCarte=(q,plus)=>V.carte({q,nom:vue.maitre?'':nomMaitre(q),etat:etatPlace(q),joue:enJeu(q),aimee:aimee(q),...plus});
/* Dans un recueil, « Écouter » reprend là où l'on s'est arrêté : la dernière écoutée, ou la suivante si elle est finie ; sinon la première. l : celles qui répondent aux filtres. */
function aReprendre(l){
 const q=l.filter(x=>ici(x.id).quand).sort((a,b)=>ici(b.id).quand-ici(a.id).quand)[0];if(!q)return l[0];
 return ici(q.id).vers>=q.vers-1&&l[l.indexOf(q)+1]||q
}
const titreRang=(r,q)=>`${r.titre} · ${C.GENRES[r.genre].un} ${q.rang}${r.total?' / '+r.total:''}`;
const enLigne=x=>x.q?enCarte(x.q,x.r?{dans:titreRang(x.r,x.q)}:null)
 :V.recueil({r:x.r,l:x.l,nom:vue.maitre?'':nomMaitre(x.l[0]),prete:x.r.l.every(q=>etatPlace(q)==='prete'),vers:aReprendre(x.l),joue:x.r.l.map(enJeu).find(Boolean)||''});

/* Une liste longue se dessine par tranches : quarante lignes, puis la suite quand on approche du bas. Ce qui est déjà à l'écran n'est redessiné que s'il a changé. */
const TRANCHE=40;
let tranche=null;  // {z (la liste), l (les lignes), fait (combien sont dessinées), dire (une ligne → son HTML), dit (ce qui est à l'écran, ligne par ligne), noms (qui est à quelle ligne), cle}
const guet=typeof IntersectionObserver==='function'?new IntersectionObserver(l=>{if(l.some(x=>x.isIntersecting))suiteListe()},{rootMargin:'900px 0px'}):null;
function poserEncore(){
 const t=tranche,vieux=$('#qs-encore'),reste=t?.z.isConnected?t.l.length-t.fait:0;
 if(vieux)guet?.unobserve(vieux);
 if(!reste)return vieux?.remove();
 const h=V.encore(reste);if(vieux)garderMain(vieux,()=>{vieux.outerHTML=h});else t.z.insertAdjacentHTML('afterend',h);
 guet?.observe($('#qs-encore'))
}
/* Combien de lignes étaient déroulées dans chaque liste : en y revenant, on retrouve la ligne que l'on avait quittée. */
const deroules=new Map,RETOUR_MAX=800;
function retenirListe(t){deroules.delete(t.cle);deroules.set(t.cle,t.fait);if(deroules.size>24)deroules.delete(deroules.keys().next().value)}
function suiteListe(){
 const t=tranche;if(!t?.z.isConnected||t.fait>=t.l.length)return;
 const n=t.l.slice(t.fait,t.fait+TRANCHE),l=n.map(t.dire);t.dit.push(...l);t.noms.push(...n.map(nomLigne));t.fait+=l.length;t.z.insertAdjacentHTML('beforeend',l.join(''));retenirListe(t);poserEncore()
}
/* Une ligne refaite garde la main si elle l'avait : au même bouton, sinon au dernier (« Écouter » devient « Pause » sans changer de place). */
function refaireLigne(z,i,h){
 const vieux=z.children[i],b=document.activeElement,rang=vieux.contains(b)?[...vieux.querySelectorAll('a[href],button')].indexOf(b):-1;
 vieux.outerHTML=h;
 if(rang>=0){const l=z.children[i].querySelectorAll('a[href],button');(l[rang]||l[l.length-1])?.focus({preventScroll:true})}
}
const nomLigne=x=>x.r&&!x.q?'recueil:'+x.r.id:(x.q||x).id;
/* La même liste, avec des lignes en plus, en moins ou déplacées : celles qui restent ne sont pas refaites, et la main reste sur la sienne. Rend ce que disent alors ses lignes. */
function accorder(z,t,noms,dit){
 const la=new Map(t.noms.map((n,i)=>[n,z.children[i]])),dits=new Map(t.noms.map((n,i)=>[n,t.dit[i]])),main=document.activeElement,rang=[...z.children].findIndex(a=>a.contains(main)),restent=new Set(noms);
 for(const[n,a]of la)if(!restent.has(n))a.remove();
 let a=z.firstElementChild;
 noms.forEach((n,i)=>{const b=la.get(n);if(b&&b===a)a=a.nextElementSibling;else if(b)z.insertBefore(b,a);else if(a)a.insertAdjacentHTML('beforebegin',dit[i]);else z.insertAdjacentHTML('beforeend',dit[i])});
 if(rang>=0&&document.activeElement!==main)(main.isConnected?main:z.children[Math.min(rang,noms.length-1)]?.querySelector('a[href],button'))?.focus({preventScroll:true});
 return noms.map((n,i)=>dits.get(n)??dit[i])
}
/* Pose une liste dans z, ou la met à jour si c'est la même (cle : les filtres qui l'ont faite) : ce qui était déroulé le reste, et seules les lignes qui ont changé sont refaites.
   Une liste que l'on retrouve en revenant sur l'écran revient déroulée ; un autre filtre repart du haut. */
function lister(z,l,dire,cle){
 const t=tranche,meme=t?.z===z&&t.cle===cle&&z.children.length===t.dit.length;
 let deja=z.firstChild?0:Math.min(RETOUR_MAX,deroules.get(cle)||0);
 if(meme){  // jusqu'à la dernière ligne que l'on y voyait, même si d'autres sont venues se placer avant elle
  const la=new Set(t.noms);let i=l.length;while(i&&!la.has(nomLigne(l[i-1])))i--;
  deja=Math.max(t.fait,Math.min(i,t.fait+RETOUR_MAX))
 }
 const fait=Math.min(l.length,Math.max(TRANCHE,deja)),vues=l.slice(0,fait),dit=vues.map(dire),noms=vues.map(nomLigne);
 if(meme){
  const avant=t.noms.every((n,i)=>n===noms[i])?t.dit:accorder(z,t,noms,dit);
  dit.forEach((h,i)=>{if(i>=avant.length)z.insertAdjacentHTML('beforeend',h);else if(h!==avant[i])refaireLigne(z,i,h)})
 }else garderMain(z,()=>{z.innerHTML=dit.join('')});
 tranche={z,l,fait,dire,dit,noms,cle};retenirListe(tranche);poserEncore()
}
/* Ce que l'on a sous les yeux ne bouge pas quand la page se refait : descendu dans une liste, on y garde la première ligne visible à sa place, quoi qu'il paraisse au-dessus d'elle. */
function surPlace(z,refaire){
 const t=tranche?.z===z&&z.getBoundingClientRect().top<0?tranche:null,vues=[];
 if(t)for(let i=0,n=0;i<z.children.length&&n<20;i++){const r=z.children[i].getBoundingClientRect();if(r.bottom>0){vues.push([t.noms[i],r.top]);n++}}
 refaire();
 const x=t&&tranche.z===z&&tranche.cle===t.cle&&vues.find(([n])=>tranche.noms.includes(n));if(!x)return;
 const y=z.children[tranche.noms.indexOf(x[0])].getBoundingClientRect().top-x[1];if(Math.abs(y)>1)scrollBy({top:y,behavior:'instant'})
}
/* L'accueil se refait par morceaux : ce qui précède la liste, la liste, ce qui la suit. Écouter fait bouger la carte du haut sans toucher à la liste déroulée. */
const poses=new WeakMap,poser=(z,h)=>{if(poses.get(z)!==h){poses.set(z,h);garderMain(z,()=>{z.innerHTML=h})}};
function corps(){
 const z=$('#qs-corps');if(!z)return;
 if(!z.firstChild)z.innerHTML='<div id="qs-avant"></div><div class="qs-liste" id="qs-liste" hidden></div><div id="qs-apres"></div>';
 // « Téléchargées » et « Favoris » se croisent : les qaṣâ’id gardées en entier, celles que l'on a marquées, ou les deux à la fois.
 const tri=vue.gardees||vue.favoris?q=>(!vue.gardees||etatPlace(q)==='prete')&&(!vue.favoris||aimee(q)):null;
 const tout=vraies(),choix={...vue,gardees:tri,nom:nomEtVoie},l=C.filtrer(tout,choix);
 const libre=!vue.mots&&!tri,une=libre?aLaUne(l):null,seule=une&&l.length===1,maitre=vue.maitre&&(P.par(vue.maitre)?.nom||vue.maitre),gardee=tout.some(q=>places.get(q.id)?.tous==='prete');
 let avant='',apres='',lignes=[];
 if(!tout.length&&horsReseau)avant=`<div class="qs-rien">${V.signe('nuage',44)}<p><strong>Il faut Internet pour recevoir la liste des qaṣâ’id.</strong></p><p>Ensuite, ce que tu écoutes reste sur l’appareil.</p>${V.bouton('revoir','Réessayer','qs-lien')}</div>`;
 else if(!tout.length)avant=`<section class="qs-une qs-emeraude">${coins}<b class="qs-ruban">Bientôt ici</b><h2>Les qaṣâ’id arrivent une par une</h2><p>Chacune paraîtra avec son texte, sa source, et des voix dont la diffusion est autorisée. Rien à réinstaller : la liste se met à jour toute seule.</p><div class="qs-duo"><a class="qs-clair" href="#oeuvres">Mes khassaïdes et œuvres ${V.signe('fleche',18)}</a></div></section>`;
 else if(une){const r=C.recueilDe(une);avant=V.hero({q:une,voie:voieDe(une)||nomMaitre(une),place:Math.min(ici(une.id).vers??-1,une.vers-1),prete:etatPlace(une)==='prete',dans:r?titreRang(r,une):''},coins)}
 if(tout.length){
  if(!seule)lignes=C.lignes(tout,choix);
  const n=lignes.length;
  avant+=`${ajour()}<div class="qs-rubrique"><h2>${vue.mots?'Résultats':maitre?e(maitre):'Qaṣâ’id synchronisées'}${n>1?` <small>${n}</small>`:''}</h2><div>${vue.favoris||tout.some(aimee)?V.bouton('favoris','Favoris','',V.enfonce(vue.favoris)):''}${V.bouton('gardees','Téléchargées','',V.enfonce(vue.gardees))}</div></div>`;
  if(!n)apres=seule?`<p class="qs-rien">${tout.filter(q=>!maitre||q.maitre===vue.maitre).length>1?'Une seule qaṣîda répond à ces filtres.':maitre?'Une seule qaṣîda publiée pour l’instant.':'D’autres qaṣâ’id paraîtront ici, une par une.'}</p>`
   :`<div class="qs-rien">${vue.favoris?tout.some(aimee)?'<p><strong>Aucun de tes favoris ne répond à ces filtres.</strong></p>':'<p><strong>Aucun favori pour l’instant.</strong></p><p>Dans une qaṣîda, touche le signet du haut : elle se retrouvera ici.</p>':vue.gardees?gardee?'<p><strong>Aucune qaṣîda gardée ne répond à ces filtres.</strong></p>':'<p><strong>Aucune qaṣîda gardée en entier.</strong></p><p>Touche « Choisir la voix », puis la flèche de la récitation que tu veux garder : elle s’écoutera sans Internet.</p>':maitre&&!vue.mots&&vue.style==='tous'?`<p><strong>Aucune qaṣîda publiée pour l’instant.</strong></p>${P.par(vue.maitre)&&present('patrimoine')?`<p><a class="qs-lien" href="#patrimoine/${e(vue.maitre)}">Découvrir sa vie et ses œuvres</a></p>`:''}`:'<p><strong>Rien ne correspond.</strong></p><p>Essaie un autre titre, un autre cheikh ou l’autre style de récitation.</p>'}${V.bouton('tout','Voir toutes les qaṣâ’id','qs-lien')}</div>`
 }else if(maitre)avant+=`<div class="qs-rien"><p><strong>Aucune qaṣîda de ${e(maitre)} publiée pour l’instant.</strong></p>${present('patrimoine')?`<p><a class="qs-lien" href="#patrimoine/${e(vue.maitre)}">Découvrir sa vie et ses œuvres</a></p>`:''}</div>`;
 const essai=!tout.length&&!maitre&&essais().length>0;
 if(!tout.length)avant=ajour()+avant;
 if(essai){
  lignes=C.lignes(essais(),{...vue,gardees:null,nom:nomMaitre});
  avant+=`<div class="qs-rubrique"><h2>Pour essayer</h2></div><p class="qs-exemple">${V.signe('info',19)} Textes d’essai et sons de synthèse : ce ne sont ni des qaṣâ’id ni de vraies récitations.</p>`;
  if(!lignes.length)apres='<p class="qs-rien"><strong>Rien ne correspond.</strong></p>'
 }
 apres+=`<p class="qs-pied"><a class="qs-lien" href="#qasaid/essai">${V.signe('appareil',17)} Vérifier cet appareil</a></p>`;
 const zl=$('#qs-liste');
 surPlace(zl,()=>{
  poser($('#qs-avant'),avant);zl.hidden=!lignes.length;
  lister(zl,lignes,enLigne,JSON.stringify([vue.maitre,vue.style,vue.mots,vue.gardees,vue.favoris,essai]));
  poser($('#qs-apres'),apres)
 });
 $('#qs-point').hidden=![...places.values()].some(x=>x.tous==='prete')
}
/* De nouvelles qaṣâ’id sont publiées, que cette version ne sait pas encore lire : on le dit, sans rien cacher de ce qu'elle lit. */
const ajour=()=>depasse||cat.attend?`<p class="qs-exemple qs-ajour">${V.signe('info',19)} De nouvelles qaṣâ’id demandent une version plus récente de TURÂTH : mets l’application à jour pour les recevoir.</p>`:'';
/* ---- Un recueil : ses qaṣâ’id dans l'ordre, et celle que l'on reprend ---- */
let recueilVu='';
const etape=q=>{const s=ici(q.id);return s.quand&&s.vers>=0&&s.vers<q.vers-1?`Vers ${s.vers+1} / ${q.vers}`:''};
function pageRecueil(r){
 const p=page(),g=C.GENRES[r.genre];
 ou='recueil';recueilVu=r.id;p.className='t-page turath-qasida qs-recueil-p';
 p.innerHTML=`${V.defs}${V.entete('#qasaid','Retour aux qaṣâ’id',r.titre,`${e(nomMaitre(r.l[0]))} · ${V.pl(r.l.length,g.un,g.des)}${r.total>r.l.length?` sur ${r.total}`:''}`,'')}
 ${r.arabe||r.aussi?`<p class="qs-r-noms">${r.arabe?`<bdi lang="ar" dir="rtl">${e(r.arabe)}</bdi>`:''}${r.aussi?`<span>${e(r.aussi)}</span>`:''}</p>`:''}
 ${r.exemple?`<p class="qs-exemple">${V.signe('info',19)} Exemple : textes d’essai et sons de synthèse, pas de vraies récitations.</p>`:''}
 <div id="qs-avant"></div><div class="qs-liste" id="qs-liste"></div>`;
 corpsRecueil();inventaire().then(()=>{if(ou==='recueil')corpsRecueil()})
}
function corpsRecueil(){
 const r=cat.recueils.get(recueilVu),z=$('#qs-liste');if(!r||!z||ou!=='recueil')return;
 // Toutes ses parties sont là, quel que soit le style choisi à l'accueil : « Hors-ligne » dit qu'une voix entière est gardée, de l'un ou de l'autre.
 const q=aReprendre(r.l),etat=x=>places.get(x.id)?.tous||'absente';
 surPlace(z,()=>{
  poser($('#qs-avant'),V.hero({q,voie:voieDe(q)||nomMaitre(q),place:Math.min(ici(q.id).vers??-1,q.vers-1),prete:etat(q)==='prete',dans:titreRang(r,q)},coins));
  lister(z,r.l,x=>V.carte({q:x,rang:x.rang,ou:etape(x),etat:etat(x),joue:enJeu(x),aimee:aimee(x)}),'recueil:'+r.id)
 })
}
async function ouvrirRecueil(id,n){
 let r=cat.recueils.get(id);
 if(!r){await actualiser(true);r=cat.recueils.get(id)}
 if(n!==tour)return;
 r?pageRecueil(r):inconnue('Ce recueil n’est pas, ou plus, publié.','Recueil introuvable');mini();veiller()
}

/* Un morceau d'écran se refait sans que le bouton touché perde la main (clavier, lecteur d'écran) : on la rend au même, sinon au premier de la même carte. */
function garderMain(z,refaire){
 const b=document.activeElement,k=z.contains(b)&&b.dataset.qs,carte=k&&b.closest('[data-voix]')?.dataset.voix;refaire();if(!k)return;
 const l=[...(z.isConnected?z:page()).querySelectorAll('a[href],button')];
 (l.find(x=>x.dataset.qs===k)||(carte?document.querySelector(`[data-voix="${carte}"] button`):l[0]))?.focus({preventScroll:true})
}

/* ---- Le lecteur ---- */
/* Une voix peut ne pas dire tous les vers : on ne récite pas un vers pour un autre, on montre celui qui est demandé et on le dit. */
const MUET='Cette voix ne récite pas ce vers.',montrer=(i,encore=4)=>{const v=$('#qs-v'+(i+1));if(!v||suivi)return;v.scrollIntoView({block:'center',behavior:'instant'});if(encore)setTimeout(montrer,60,i,encore-1)};
const nombre=()=>f.vers.length,marques=()=>ici(f.id).marques||[];
const exempleDit=()=>f.exemple?`<p class="qs-exemple">${V.signe('info',19)} Exemple : texte d’essai et sons de synthèse, pas une vraie récitation.</p>`:'';
function lecture(cible){
 const p=page(),n=nombre(),s=ici(f.id),parties=new Map(f.parties||[]),rg=C.rangDans(cat.par.get(f.id));
 p.className='t-page turath-qasida qs-lecture';ou='lecture';
 const intro=d.m[0].vers<0;
 // La flèche du haut d'une partie mène à son recueil ; ouverte depuis une liste (l'accueil, un cheikh), elle y ramène, et son nom le dit.
 const mere=rg?'#qasaid/recueil/'+rg.r.id:'#qasaid',de=venues.get(history.state?.pas),liste=!rg||!!de&&de!==mere&&accueils(de);
 p.innerHTML=`${V.defs}<div class="qs-fixe">${V.entete(mere,liste?'Retour aux qaṣâ’id':'Retour à '+rg.r.titre,f.titre,`${rg?`<span>${e(rangDit(cat.par.get(f.id)))}</span>`:e(nomMaitre(f))} · <span id="qs-ou"></span>`,V.bouton('garder',V.signe(s.garde?'marque':'garde',22),'qs-rond',V.enfonce(s.garde)+V.nomDit('Garder cette qaṣîda dans mes favoris'))+V.bouton('reglages','<b>Aa</b>','qs-rond',V.nomDit('Réglages : texte, reprises, minuterie')))}<nav class="qs-bascule" id="qs-bascule" aria-label="Voix"></nav></div>
 ${rg?V.fil(rg,nomMaitre(f)):''}${exempleDit()}<p class="qs-astuce">${V.signe('kurel',18)} Touche un vers : sa récitation part tout de suite</p>
 <div id="qs-vers" class="qs-poeme">${f.vers.map((v,i)=>(parties.has(i)?`<h2 class="qs-partie">${e(parties.get(i))}</h2>`:'')+V.vers(v,i,n)).join('')}</div>${rg?V.voisines(rg):''}${V.provenance(f)}
 ${V.console(d,mem.regles,coins)}`;
 p.classList.toggle('qs-intro',intro);
 // L'avis passant se pose juste au-dessus de la console et de sa pile, quelle que soit leur hauteur.
 {const z=$('.qs-dessus'),r=new ResizeObserver(()=>poserAvis(z));r.observe(z);r.observe($('.qs-console'));r.observe(p)}  // la page aussi : sous un texte court, la console suit le texte
 voixEnHaut();onde();affichage();actif=-2;  // ni un vers, ni l'introduction : tout reste à écrire
 const muet=cible>=0&&cible<n&&!d.premiers.has(cible);
 if(cible>=0&&cible<n&&!muet&&versIci()!==cible){joue()?son.jouer(d,C.depart(d,cible)):son.viser(d,C.depart(d,cible))}
 for(const i of marques())$('#qs-v'+(i+1))?.classList.add('qs-marque');
 suivi=true;eclairer();etatsVers();chiffres();surEtat(son.etat());centrer(true);
 if(muet){suivre(false);montrer(cible);notice(MUET)}
}
function voixEnHaut(){const z=$('#qs-bascule');garderMain(z,()=>{z.innerHTML=V.bascule(f,d.v)+V.poche(f,cache.etat(nomDe(f,d.v),d))});const t=$('.qs-fil-temps>span');if(t){t.textContent=C.temps(d.duree);$('#qs-curseur').max=d.duree}}
/* La place réelle : la largeur de l'écran, moins ce que prend l'affichage agrandi. Les styles « étroit » et « large » la suivent. */
const large=()=>innerWidth/(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lv-zoom'))||1);
const poserAvis=z=>{if(z?.isConnected)document.body.style.setProperty('--qs-avis',(innerHeight-z.getBoundingClientRect().top)*large()/innerWidth+8+'px')};
function jauge(){const p=page(),l=large();if(p)p.dataset.l=[l>=700&&'l',l<=560&&'s',l<=500&&'e',l<=400&&'p',l<=380&&'t',l<=320&&'m'].filter(Boolean).join(' ')}
/* Les deux moitiés d'un vers côte à côte, comme dans les livres, si toutes celles du poème y tiennent ; sinon toutes en escalier.
   Tant qu'aucune taille n'a été choisie, le texte prend sur tablette la plus grande qui les garde côte à côte, sans descendre sous 26. */
let auto=27;
const taille=()=>mem.regles.taille||auto;
function mesurer(){
 const z=$('#qs-vers'),x=z?.querySelector('.qs-ar>span:not(.qs-seul)');auto=large()>=700?31:27;
 if(x){
  const g=document.createElement('canvas').getContext('2d');g.font=`500 100px ${getComputedStyle(x).fontFamily}`;
  const m=Math.max(...f.vers.flatMap(v=>V.demis(v).length>1?V.demis(v):[]).map(s=>g.measureText(s).width))/100,tient=t=>(m*2.040+1.700)*t*1.080<=z.clientWidth-104;
  if(auto===31)for(let t=31;t>=26;t--)if(tient(t)){auto=t;break}
  z.classList.toggle('qs-ensemble',tient(taille()))
 }
 page().style.setProperty('--qs-ar',taille()+'px')
}
document.fonts?.ready.then(()=>{if(ou==='lecture')mesurer()});
/* Les réglages de texte tiennent dans des variables et des classes : rien n'est redessiné. */
function affichage(){
 const p=page(),r=mem.regles;if(!p)return;
 mesurer();
 p.classList.toggle('qs-sans-phon',r.phon===false);p.classList.toggle('qs-sans-trad',r.trad===false);p.classList.toggle('qs-sans-wolof',r.wolof===false)
}
/* Le vers en cours prend sa carte d'émeraude, et la moitié qui se récite passe à l'or. */
function eclairer(p=son.position()){
 const v=versIci(p),avant=actif>=0?$('#qs-v'+(actif+1)):null,a=v>=0?$('#qs-v'+(v+1)):null;
 if(v!==actif||a&&!a.classList.contains('qs-actif')){
  if(avant){const main=avant.querySelector('.qs-act-bas')?.contains(document.activeElement);avant.classList.remove('qs-actif');avant.removeAttribute('aria-current');delete avant.dataset.m;for(const x of avant.querySelectorAll('.pt-coins,.qs-act-haut,.qs-act-bas'))x.remove();if(main)avant.querySelector('.qs-touche').focus({preventScroll:true})}
  const de=Math.max(0,Math.min(actif,v)),a2=Math.max(actif,v);for(let k=de;k<a2;k++)$('#qs-v'+(k+1))?.classList.toggle('qs-passe',k<v);
  if(a){a.classList.remove('qs-passe');a.classList.add('qs-actif');a.setAttribute('aria-current','true');a.insertAdjacentHTML('afterbegin',V.teteActive(v,coins,quoi()));a.insertAdjacentHTML('beforeend',V.piedActif(v,marques().includes(v)))}
  actif=v;$('#qs-ou').textContent=v<0?C.minutes(d.duree):`Vers ${v+1} / ${nombre()}`;
  if(suivi)centrer();else suivre(false)
 }
 if(a){
  const x=!p||p.vers<0?'':d.m[p.i].moities.length?String(p.moitie):'tout',y=a.dataset.m;a.dataset.m=x;titrer();
  if(suivi&&x!==y&&(x==='2'||y==='2'))centrer()  // une carte plus haute que l'écran suit la moitié que l'on récite
 }
 const i=p?.i??0,rg=C.voisin(d,i,1)<0&&laSuite(),b=$('.qs-console [data-qs="pas:1"]'),dit=rg?C.nomVoisine(rg,1):'Vers suivant';
 $('.qs-console [data-qs="pas:-1"]').disabled=C.voisin(d,i,-1)<0;b.disabled=!rg&&C.voisin(d,i,1)<0;if(b.getAttribute('aria-label')!==dit)b.setAttribute('aria-label',dit);
 instant(p)
}
let dernierTemps=0;
function surTemps(p){
 if(ditQuand&&Date.now()-ditQuand>=RAPPEL)signaler();
 if(ou==='lecture'&&(performance.now()-dernierTemps>90||!joue()))instant(p)
}
function instant(p=son.position()){
 if(!p||!$('#qs-t'))return;dernierTemps=performance.now();
 const t=C.temps(p.ms),s=$('.qs-sync b'),dit=(p.reprise?'Reprise':'Sync')+' · '+t;
 if(s&&s.textContent!==dit)s.textContent=dit;
 if(glisse)return;
 if($('#qs-t').textContent!==t)$('#qs-t').textContent=t;
 const c=$('#qs-curseur');c.value=p.ms;c.setAttribute('aria-valuetext',`${t}, ${p.vers<0?'hors vers':'vers '+(p.vers+1)}`);
 $('.qs-onde').style.setProperty('--p',(100*p.ms/d.duree).toFixed(2)+'%')
}
/* Un nuage sur chaque vers qui n'est pas encore gardé. */
function etatsVers(){for(const x of document.querySelectorAll('#qs-vers .qs-vers'))x.classList.toggle('qs-la',C.versGarde(d,+x.dataset.v,cache.gardes))}
function chiffres(){
 const r=mem.regles,b=son.regles.boucle,x=$('.qs-console [data-qs=fois]'),y=$('.qs-console [data-qs=vitesse]');if(!x)return;
 x.querySelector('span').textContent=b?`${b.a+1}–${b.b+1}`:'×'+r.fois;x.classList.toggle('qs-allume',!!b||r.fois>1);
 x.setAttribute('aria-label',b?`Passage répété, du vers ${b.a+1} au vers ${b.b+1}. Toucher pour arrêter`:`Chaque vers est dit ${r.fois} fois. Toucher pour changer`);
 y.querySelector('span').textContent=V.vitesse(r.vitesse);y.classList.toggle('qs-allume',r.vitesse!==1);y.setAttribute('aria-label',`Vitesse ${V.vitesse(r.vitesse)}. Toucher pour changer`)
}
/* Une ligne au-dessus de l'onde, seulement quand il y a quelque chose à dire. */
function dire(){
 const z=$('#qs-dit');if(!z)return;
 const p=son.position(),b=son.regles.boucle,fois=n=>n===1?'1re fois':n+'e fois',reste=son.heure?Math.max(1,Math.ceil((son.heure-Date.now())/6e4)):0;let m='';
 const coupe=son.etat()==='attente'&&cache.coupee;
 if(coupe)m='Connexion coupée : la suite reprendra toute seule';
 else if(b&&p&&p.i>=b.x&&p.i<=b.y)m=`Vers ${b.a+1} à ${b.b+1} · ${fois(p?.tour||1)}${b.fois===Infinity?'':' sur '+b.fois}`;
 else if(p&&joue()&&p.vers<0)m=d.m.slice(0,p.i).some(x=>x.vers>=0)?'Refrain':'Introduction';
 else if(p&&mem.regles.fois>1&&joue())m=`Vers ${p.vers+1} · ${fois(p.tour||1)} sur ${mem.regles.fois}`;
 if(reste&&!coupe)m=[m,`arrêt dans ${reste} min`].filter(Boolean).join(' · ').replace(/^a/,'A');
 if(z.textContent!==m)z.textContent=m;chiffres();
 // Le réseau manque et une autre voix est gardée en entier : on la propose, au même vers.
 const s=$('#qs-secours'),v=coupe&&(f.voix.find(v=>v.id!==d.id&&v.style===d.style&&entiere(v))||f.voix.find(v=>v.id!==d.id&&entiere(v)));
 s.hidden=!v;if(v&&s.dataset.qs!=='voix:'+v.id){s.dataset.qs='voix:'+v.id;s.innerHTML=`${V.signe(v.style,17)}<span>Écouter ${e(v.nom)}, gardée sur l’appareil</span>`}
 const c=coupe?'La connexion est coupée : la récitation reprendra toute seule.':'',y=$('#qs-annonce');if(y.textContent!==c)y.textContent=c
}
setInterval(()=>{if(ou==='lecture'&&son?.heure)dire()},15e3);
/* L'onde de la voix, dessinée une fois à la largeur de l'écran ; la part écoutée est la même, en or, découverte à mesure. */
function onde(){
 const z=$('.qs-onde');if(!z||!z.clientWidth)return;
 const l=Uint8Array.from(atob(d.v.onde),c=>c.charCodeAt(0)),r=Math.min(3,devicePixelRatio||1),L=z.clientWidth,H=z.clientHeight,n=Math.max(24,Math.floor(L/4.500)),max=Math.max(1,...l);
 z.querySelectorAll('canvas').forEach((c,k)=>{
  c.width=Math.round(L*r);c.height=Math.round(H*r);c.style.width=L+'px';const g=c.getContext('2d');g.scale(r,r);g.fillStyle=k?'#ecca76':'rgba(236,214,160,.36)';
  for(let i=0;i<n;i++){let m=0;for(let j=Math.floor(i*l.length/n);j<Math.max(Math.floor(i*l.length/n)+1,Math.floor((i+1)*l.length/n));j++)m=Math.max(m,l[j]||0);const h=Math.max(3,(m/max)**1.300*(H-4)),x=(i+.5)*L/n;g.beginPath();g.roundRect?.(x-1.100,(H-h)/2,2.200,h,1.100)??g.rect(x-1.100,(H-h)/2,2.200,h);g.fill()}
 })
}
addEventListener('resize',()=>{jauge();if(ou==='lecture'){affichage();onde();centrer(true);poserAvis($('.qs-dessus'))}if(ou==='voix')poserAvis($('#qs-bas'))});
addEventListener('scroll',()=>{if(ou==='voix')poserAvis($('#qs-bas'))},{passive:true});  // arrivée à sa place, la barre du bas quitte le bas de l'écran

/* ---- Suivre : la page vient au vers, sauf si la main l'a menée ailleurs ---- */
let visee=0,doigt=0;
/* Un doigt posé tient la page : elle ne se dérobe pas entre l'appui et le lâcher, et l'on touche bien le vers que l'on visait. */
addEventListener('pointerdown',()=>{doigt=Date.now()},true);for(const ev of ['pointerup','pointercancel'])addEventListener(ev,()=>{doigt=0},true);
function centrer(net,encore=4){
 const n=++visee;
 requestAnimationFrame(()=>{
  if(Date.now()-doigt<1000){setTimeout(()=>{if(n===visee)centrer(net,encore)},80);return}
  const v=$('.qs-actif'),h=$('.qs-fixe'),b=$('.qs-console');if(n!==visee||!v||!suivi||!h||!b)return;
  const haut=getComputedStyle(h).position==='sticky'?h.getBoundingClientRect().bottom:0,bas=b.getBoundingClientRect().top,r=v.getBoundingClientRect();
  // Une carte plus haute que la place : on vise la moitié que l'on récite, si elle n'est pas déjà sous les yeux.
  const moitie=r.height>bas-haut-8&&v.dataset.m==='2'&&v.querySelector(':is(.qs-ar,.qs-lat) b:last-child')?.getBoundingClientRect(),x=moitie||r,ecart=x.top-haut-Math.max(8,(bas-haut-x.height)/2);
  if(Math.abs(ecart)<2||moitie&&x.top>=haut&&x.bottom<=bas-8)return;
  const vif=net||matchMedia('(prefers-reduced-motion: reduce)').matches;scrollBy({top:ecart,behavior:vif?'instant':'smooth'});
  // Les cartes hors de vue n'ont qu'une hauteur estimée : une fois arrivée, la page vise encore, jusqu'à tomber juste.
  if(encore)setTimeout(()=>{if(n===visee)centrer(net,encore-1)},vif?50:480)
 })
}
function suivre(oui){
 suivi=oui;const b=$('#qs-retour');if(!b)return;
 b.hidden=oui||actif<0;if(!b.hidden)b.innerHTML=`${V.signe('kurel',17)} Revenir au vers ${actif+1}`;
 if(oui)centrer()
}
for(const ev of ['wheel','touchmove','keydown'])addEventListener(ev,a=>{
 if(ou!=='lecture'||a.target.closest?.('.qs-console,dialog,input')||ev==='keydown'&&(!['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].includes(a.key)||a.key===' '&&a.target.closest?.('button,summary')))return;
 if(suivi)suivre(false)
},{passive:true});

/* ---- Voix & Hors-ligne ---- */
let styleVoix='tous';
const etatDe=v=>{const x=C.deplier(v);return{...cache.etat(nomDe(f,v),x),dits:x.premiers.size,vers:nombre()}};
function pageVoix(){
 const p=page(),c=C.compter(f.voix),n=V.NOMS_VOIX(c);p.className='t-page turath-qasida qs-lesvoix';ou='voix';if(!n[styleVoix])styleVoix='tous';
 const poids=f.voix.reduce((s,v)=>s+C.deplier(v).poids,0);
 p.innerHTML=`${V.defs}${V.entete('#qasaid/'+f.id,'Retour à la lecture','Voix & Hors-ligne',`${e(f.titre)} · ${V.pl(c.voix,'voix disponible','voix disponibles')}`,V.bouton('toutes',`${V.signe('stock',19)} ${C.mo(poids)}`,'qs-total',V.nomDit(`${c.voix>1?`Les ${c.voix} voix pèsent ${C.mo(poids)} en tout`:`Cette voix pèse ${C.mo(poids)}`}. Tout télécharger`)))}
 ${exempleDit()}<div class="qs-segments" role="group" aria-label="Voix à montrer">${V.puces(styleVoix,n,'segment')}</div>
 <p class="qs-mode">${V.signe('nuage',27)}<span>Télécharge une voix entière, ou touche simplement un vers : chaque passage écouté reste sur l’appareil et se réécoute sans Internet.</span></p>
 <div id="qs-listevoix"></div>${V.provenance(f)}<div class="qs-bas" id="qs-bas"></div>`;
 listeVoix();surEtat(son.etat());
 // L'avis passant se pose au-dessus de la barre du bas, qui ne colle au bas de l'écran que si la liste est plus haute que lui.
 {const z=$('#qs-bas'),r=new ResizeObserver(()=>poserAvis(z));r.observe(z);r.observe(p)}
}
function listeVoix(){
 const z=$('#qs-listevoix');if(!z)return;
 garderMain(z,()=>{z.innerHTML=V.sections(f,styleVoix,etatDe,d.id,joue(),coins)});basVoix(true)
}
let cleBas='',ditBas='';
function basVoix(net){
 const z=$('#qs-bas'),x=etatDe(d.v),k=[d.id,x.etat,x.file,x.n>0].join();if(!z)return;
 const s=!net&&k===cleBas&&z.querySelector('.qs-pc');if(s){s.textContent=x.pour;return}
 const h=V.basVoix(d.v,x);if(net||h!==ditBas){cleBas=k;ditBas=h;garderMain(z,()=>{z.innerHTML=h})}
}
/* Pendant un téléchargement, seuls les pourcentages changent : une carte n'est refaite que si son état change, pour qu'aucun appui ne se perde. */
function majVoix(){
 for(const a of document.querySelectorAll('#qs-listevoix [data-voix]')){
  const v=f.voix.find(x=>x.id===a.dataset.voix);if(!v)continue;const x=etatDe(v),choisie=v.id===d.id;
  if(a.dataset.cle!==V.cleVoix(v,x,choisie,joue())){garderMain(a,()=>{a.outerHTML=V.voix(v,x,choisie,joue(),coins)});continue}
  const l=a.querySelector('.qs-ligne'),t=V.etatVoix(v,x,choisie&&joue());if(l.textContent!==t)l.textContent=t;
  a.querySelector('.qs-anneau-p circle+circle')?.setAttribute('stroke-dasharray',x.pour+' 100');const n=a.querySelector('.qs-roue b>span');if(n)n.textContent=x.pour
 }
 basVoix()
}
async function garderVoix(x,v){
 demander();const nom=nomDe(x,v),oui=await cache.telecharger(nom,C.deplier(v));
 if(oui)return notice(`${v.nom} : prête hors-ligne.`),true;
 const t=cache.etat(nom,C.deplier(v));
 if(t.erreur==='absent'){  // remplacée sur le site pendant le téléchargement : on prend la nouvelle
  const r=await renouveler(x,v);
  if(r){cache.telecharges.delete(nom);if(f===x)remplacer(r.x);return garderVoix(r.x,r.v)}
 }
 if(t.erreur)notice(t.erreur==='place'?'Il n’y a plus de place sur l’appareil. Efface une voix que tu n’écoutes plus, puis reprends.':t.erreur==='absent'?'Cette voix n’est pas en ligne pour l’instant.':t.erreur==='faux'?'L’enregistrement est arrivé abîmé. Rien n’a été gardé de ce passage ; reprends dans un moment.':'Le téléchargement s’est arrêté. Reprends quand la connexion revient.');
 return false
}

/* ---- Ce qui est gardé sur l'appareil ---- */
async function pageCache(){
 const p=page(),n=tour;p.className='t-page turath-qasida qs-reserve';ou='cache';
 if(!p.firstChild)p.innerHTML=V.defs+V.entete('#qasaid','Retour aux qaṣâ’id','Voix gardées','Sur cet appareil','')+'<div id="qs-gardees"></div>';
 const r=await cache.resume();if(n!==tour||ou!=='cache')return;
 const h=(r.l.length?`<section class="qs-une qs-emeraude qs-place">${coins}<p>Place occupée</p><h2>${C.mo(r.total)}</h2><p>${V.pl(new Set(r.l.map(x=>x.q.id)).size,'qaṣîda','qaṣâ’id')} · ${V.pl(r.l.length,'voix','voix')}</p></section>
 <div class="qs-liste">${r.l.map(V.garde).join('')}</div><p class="qs-pied">${V.bouton('vider','Tout effacer','qs-lien')}</p>`
 :`<div class="qs-rien">${V.signe('nuage',44)}<p><strong>Aucune voix gardée pour l’instant.</strong></p><p>Chaque vers que tu écoutes se garde ici tout seul. Pour une voix entière, ouvre une qaṣîda et touche le nom de la voix, en haut.</p></div>`)
 +`<p class="qs-aide">Effacer une voix libère sa place. Tes textes, ta place dans chaque qaṣîda et tes favoris restent ; les sons se téléchargent à nouveau quand tu veux.</p><p class="qs-pied"><a class="qs-lien" href="#qasaid/essai">${V.signe('appareil',17)} Vérifier cet appareil</a></p>`;
 const z=$('#qs-gardees');if(z.dataset.dit!==String(r.total)+r.l.length||!z.firstChild){z.dataset.dit=String(r.total)+r.l.length;garderMain(z,()=>{z.innerHTML=h})}
}

/* ---- Une feuille qui monte du bas ; le retour d'Android la referme ---- */
let boite=null,pasF=null,apres=null;
function feuille(html,titre){
 if(!boite){
  boite=document.createElement('dialog');boite.className='qs-feuille turath-qasida';document.body.append(boite);
  boite.addEventListener('click',ev=>{const r=boite.getBoundingClientRect();if(ev.target===boite&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
  boite.addEventListener('close',()=>{boite.replaceChildren();const s=apres;apres=null;pasF.rendre();if(s)setTimeout(s)});
  pasF=pasDeFeuille('qasaid',boite)
 }
 boite.setAttribute('aria-label',titre);
 const haut=boite.open?boite.scrollTop:0;garderMain(boite,()=>{boite.innerHTML=`<div class="qs-f-tete"><h2>${e(titre)}</h2>${V.bouton('fermer',V.signe('croix',21),'qs-rond',V.nomDit('Fermer'))}</div>${html}`});
 if(!boite.open){boite.showModal();pasF.prendre()}
 boite.scrollTop=haut
}
function fermer(suite){apres=suite||null;if(boite?.open)boite.close();else if(suite){apres=null;suite()}}
function reglages(){
 const r=mem.regles,rg=C.rangDans(cat.par.get(f.id)),g=rg&&C.GENRES[rg.r.genre],a=k=>f.vers.some(v=>v[k]),bas=(k,t,s,oui)=>`<label class="qs-choix"><span><strong>${t}</strong>${s?`<small>${s}</small>`:''}</span><input type="checkbox" role="switch" data-qr="${k}"${oui?' checked':''}></label>`;
 const reste=son.heure?Math.max(1,Math.ceil((son.heure-Date.now())/6e4)):0;
 feuille(`<div class="qs-choix"><span><strong>Taille du texte</strong><small id="qs-taille">${taille()}</small></span><span class="qs-pas">${V.bouton('taille:-2','A−','qs-rond',V.nomDit('Texte plus petit'))}${V.bouton('taille:2','A+','qs-rond',V.nomDit('Texte plus grand'))}</span></div>
 ${a(2)?bas('phon','Phonétique','',r.phon!==false):''}${a(3)?bas('trad','Traduction française','',r.trad!==false):''}${a(4)?bas('wolof','Wolof','',r.wolof!==false):''}
 ${f.voix.some(v=>C.deplier(v).reprises)?bas('sans','Sauter les reprises','Quand le groupe reprend le vers, n’écouter que la première fois.',r.sans===true):''}
 ${rg?bas('enchaine','Enchaîner',`À la fin, ${g.un==='partie'?'la partie suivante':'le poème suivant'} commence, avec la même voix.`,r.enchaine!==false):''}
 <fieldset class="qs-minutes"><legend>${V.signe('lune',18)} Minuterie de sommeil</legend><div>${[0,15,30,45,60].map(m=>V.bouton('minuterie:'+m,m?m+' min':'Non','',V.enfonce(m?reste&&m===nuit:!reste))).join('')}</div><small>${reste?`La récitation s’arrêtera dans ${reste} min, à la fin d’un vers.`:'La récitation s’arrête d’elle-même, à la fin d’un vers.'}</small></fieldset>`,'Réglages de lecture')
}
let nuit=0;
function passage(i){
 const l=[...d.premiers.keys()].sort((a,b)=>a-b),b=son.regles.boucle,fin=Math.min(l.at(-1),b?b.b:i+1),o=(x,s)=>`<option value="${x}"${x===s?' selected':''}>${x+1}</option>`;
 feuille(`<p>Pour apprendre : le passage se répète sans coupure, puis la récitation continue.</p><div class="qs-bornes"><label>Du vers<select id="qs-de">${l.map(x=>o(x,b?b.a:i)).join('')}</select></label><label>au vers<select id="qs-a">${l.map(x=>o(x,fin)).join('')}</select></label><label>Combien de fois<select id="qs-nf">${[3,5,10,20].map(n=>`<option>${n}</option>`).join('')}<option value="0">Sans fin</option></select></label></div>
 ${V.bouton('boucler',`${V.signe('boucle',19)} Répéter ce passage`,'qs-or')}${b?V.bouton('deboucler','Arrêter la répétition','qs-lien'):''}`,'Répéter un passage')
}
const confirmer=(titre,texte,op,oui,non='Non, garder')=>feuille(`<p>${texte}</p>${V.bouton(op,oui,'qs-or')}${V.bouton('fermer',non,'qs-lien')}`,titre);

/* ---- Le petit lecteur, sur les autres écrans ---- */
let ditMini='';
function mini(){
 let z=$('#qs-mini');const {p}=ecran(),dedans=p==='qasaid'&&['lecture','voix'].includes(ou);  // ces deux écrans montrent toujours celle que l'on écoute
 const montre=f&&son&&entendu&&son.etat()!=='vide'&&!dedans&&ACCOMPAGNE.includes(p);
 if(!montre){if(z?.firstChild)z.replaceChildren();ditMini='';return}
 if(!z){z=document.createElement('div');z.id='qs-mini';z.className='turath-qasida';document.body.append(z)}
 const v=versIci(),marche=joue(),k=[f.id,v,marche,d.id].join();if(k===ditMini)return;ditMini=k;
 z.innerHTML=`<a href="#qasaid/${e(f.id)}">${V.tuile('<path class="qs-trait" d="M11.500 20.500v3M14.500 18.500v7M17.500 15.500v13M20.500 18v8M23.500 13.500v17M26.500 17v10M29.500 18.500v7M32.500 20.500v3"/>')}<span><strong>${e(f.titre)}</strong><small>${e(lieuDit(v,C.recueilDe(cat.par.get(f.id))?'':d.nom))}</small></span></a>${V.bouton('lire',`<i>${V.signe(marche?'pause':'jouer',19)}</i>`,'qs-petit',V.nomDit(marche?'Mettre en pause':'Écouter'))}${V.bouton('taire',V.signe('croix',18),'qs-rond',V.nomDit('Fermer le lecteur'))}`
}

/* ---- Ce qui a bougé dans le cache ---- */
let prevu=0,ditPoche='';
function rafraichir(){
 if(!prevu)prevu=setTimeout(()=>{
  prevu=0;
  if(son)prevenir();
  if(cache.pleine&&!plein)notice('Plus de place sur l’appareil : ce que tu écoutes n’est pas gardé.');plein=cache.pleine;
  if(ou==='lecture'){etatsVers();const x=$('.qs-poche'),h=V.poche(f,cache.etat(nomDe(f,d.v),d));if(x&&h!==ditPoche){const main=x===document.activeElement;ditPoche=h;x.outerHTML=h;if(main)$('.qs-poche').focus({preventScroll:true})}dire()}
  else if(ou==='voix')majVoix();
  else if(ou==='cache')pageCache();
  else if(ou==='accueil')inventaire().then(()=>{if(ou==='accueil')corps()});
  else if(ou==='recueil')inventaire().then(corpsRecueil)
 },ou==='cache'?1000:200)
}

/* ---- Les gestes ---- */
/* Une fois la fin atteinte, « précédent » part du vers que l'on voit encore, le dernier. */
const voisinIci=n=>C.voisin(d,son.etat()==='fin'&&actif>=0?C.depart(d,actif):son.position()?.i??0,n);
/* Le vers d'avant, le vers d'après ; après le dernier, la qaṣîda suivante de son recueil : sans coupure pendant l'écoute, en pause si l'on est en pause. */
function pas(n){
 const i=voisinIci(n),rg=i<0&&n>0&&!relais?laSuite():null;if(!rg)return aller(i);
 if(joue())relayer(rg);else if(ou==='lecture')actes.partie(rg.apres.id)
}
let alancer='';
const court=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t;
const actes={
 revoir(){const b=$('[data-qs=revoir]');b.textContent='Un instant…';poses.delete($('#qs-avant'));revoir(true)},
 chercher(){vue.champ=!vue.champ;const z=$('#qs-champ');z.hidden=!vue.champ;$('[data-qs=chercher]').setAttribute('aria-expanded',String(vue.champ));if(vue.champ)$('#qs-mots').focus();else if(vue.mots){vue.mots='';$('#qs-mots').value='';corps()}},
 maitre(id){vue.maitre=vue.maitre===id?'':id;for(const b of document.querySelectorAll('.qs-maitres button'))b.setAttribute('aria-pressed',String(b.dataset.qs==='maitre:'+vue.maitre));corps()},
 style(s){vue.style=s;for(const b of document.querySelectorAll('.qs-puces button'))b.setAttribute('aria-pressed',String(b.dataset.qs==='style:'+s));corps()},
 gardees(){vue.gardees=!vue.gardees;corps()},
 favoris(){vue.favoris=!vue.favoris;corps()},
 tout(){vue={maitre:'',style:'tous',mots:'',gardees:false,favoris:false,champ:false};accueil();$('[data-qs="style:tous"]').focus({preventScroll:true})},
 lancer(id){
  // Le son se prépare dans le geste même ; le lecteur s'ouvre, et la récitation part dès que le texte et ses repères sont là.
  moteur().amorcer();alancer=id;partir('qasaid/'+id)
 },
 /* La qaṣîda voisine, dans son recueil : avec la même voix, et sans s'arrêter si l'on écoutait. */
 /* Elle prend la place de celle que l'on quitte : la flèche du haut ramène toujours au recueil, à la ligne quittée. */
 partie(id){souhait={pour:id,id:d.id,nom:d.nom,style:d.style};if(joue())alancer=id;partir('qasaid/'+id,true)},
 'encore-liste'(){const t=tranche,n=t?.fait;suiteListe();t?.z.children[n]?.querySelector('a[href]')?.focus({preventScroll:true})},
 lire(){if(!f)return;renoncer();if(!joue())suivre(true);son.basculer()},
 battre(){actes.lire()},pas(n){pas(+n)},
 vers(i){if(!d.premiers.has(+i))return notice(MUET);renoncer();const p=son.position();suivi=true;$('#qs-retour').hidden=true;son.jouer(d,p&&p.d===d&&p.vers===+i?C.passage(d,p.i)[0]:C.depart(d,+i))},
 retour(){suivre(true)},
 fois(){
  if(son.regles.boucle)son.regler({boucle:null});
  else{mem.regles.fois=C.FOIS[(C.FOIS.indexOf(mem.regles.fois)+1)%C.FOIS.length];retenir();son.regler({fois:mem.regles.fois})}
  dire()
 },
 vitesse(){const l=C.VITESSES;mem.regles.vitesse=l[(l.indexOf(mem.regles.vitesse)+1)%l.length];retenir();son.vitesse(mem.regles.vitesse);chiffres()},
 bascule(s){const l=f.voix.filter(v=>v.style===s),der=dernieres.get(f.id+'/'+s),i=versIci();changerVoix((l.find(v=>v.id===der)||l.find(v=>etatDe(v).etat==='prete')||l[0]).id);notice(`${C.STYLES[s].nom} · ${d.nom}`+(i<0||d.premiers.has(i)?'':` : cette voix ne récite pas le vers ${i+1}.`))},
 garder(){const s=mem.q[f.id]??={};if(s.garde)delete s.garde;else s.garde=true;retenir();const b=$('[data-qs=garder]');b.setAttribute('aria-pressed',String(!!s.garde));b.innerHTML=V.signe(s.garde?'marque':'garde',22);notice(s.garde?'Gardée dans Favoris et notes.':'Retirée des favoris.')},
 marquer(i){i=+i;const s=mem.q[f.id]??={},l=new Set(s.marques||[]);l.has(i)?l.delete(i):l.add(i);if(l.size)s.marques=[...l].sort((a,b)=>a-b);else delete s.marques;retenir();$('#qs-v'+(i+1)).classList.toggle('qs-marque',l.has(i));const b=$(`[data-qs="marquer:${i}"]`);if(b){b.setAttribute('aria-pressed',String(l.has(i)));b.innerHTML=V.signe(l.has(i)?'marque':'garde',20)}},
 partager(i){
  const v=f.vers[+i],texte=[...v.filter(Boolean),'',`${f.titre} · ${nomMaitre(f)} · vers ${+i+1}`].join('\n');
  if(typeof Cartes==='object')return Cartes.ouvrir({...Cartes.vers(v,f,nomMaitre(f)),credit:v[3]&&f.source.traduction?'Traduction : '+court(f.source.traduction,90):''},{texte,titre:f.titre});
  partager(texte,f.titre)
 },
 reglages,passage(i){passage(+i)},fermer(){fermer()},
 taille(n){mem.regles.taille=Math.max(20,Math.min(44,taille()+ +n));retenir();affichage();$('#qs-taille').textContent=mem.regles.taille;centrer(true)},
 minuterie(m){nuit=+m;son.minuterie(nuit);echeance=son.heure;reglages();dire()},
 boucler(){
  const a=+$('#qs-de').value,b=+$('#qs-a').value,n=+$('#qs-nf').value||Infinity,x=C.boucle(d,Math.min(a,b),Math.max(a,b),n,son.position()?.i??0);
  if(!x)return fermer(()=>notice('Ces vers ne se suivent pas dans cette voix.'));  // derrière la feuille ouverte, l'avis ne se verrait pas
  fermer(()=>{const p=son.position();son.regler({boucle:x});if(!p||p.i<x.x||p.i>x.y||!joue())son.jouer(d,x.x);suivre(true);dire()})
 },
 deboucler(){son.regler({boucle:null});dire();fermer()},
 voix(id){const i=versIci();changerVoix(id);if(d.id===id&&i>=0&&!d.premiers.has(i))notice(`${C.STYLES[d.style].nom} · ${d.nom} : cette voix ne récite pas le vers ${i+1}.`)},
 segment(s){styleVoix=s;for(const b of document.querySelectorAll('.qs-segments button'))b.setAttribute('aria-pressed',String(b.dataset.qs==='segment:'+s));listeVoix()},
 'garder-voix'(id){garderVoix(f,f.voix.find(v=>v.id===id))},pause(id){cache.suspendre(f.id+'/'+id)},annuler(id){cache.annuler(f.id+'/'+id)},
 suivre(){if(!joue())son.reprendre();partir('qasaid/'+f.id)},
 toutes(){
  const l=f.voix.filter(v=>etatDe(v).etat!=='prete'),reste=l.reduce((s,v)=>{const x=etatDe(v);return s+x.poids-x.octets},0);
  if(!l.length)return notice('Toutes les voix de cette qaṣîda sont déjà sur l’appareil.');
  confirmer('Tout télécharger',`${V.pl(l.length,'voix','voix')} à recevoir, <strong>${C.mo(reste)}</strong>. ${l.length>1?'Elles arrivent l’une après l’autre ; tu':'Tu'} peux mettre en pause quand tu veux.`,'toutes-oui',`${V.signe('stock',19)} Télécharger ${C.mo(reste)}`,'Annuler')
 },
 'toutes-oui'(){const x=f;fermer();for(const v of x.voix)if(cache.etat(nomDe(x,v),C.deplier(v)).etat!=='prete')garderVoix(x,v)},
 async effacer(cle){const [q,v]=cle.split('/'),x=(await cache.rayons().catch(()=>[])).find(r=>r.id===q),w=x?.voix.find(y=>y.id===v);if(!w)return;confirmer('Effacer cette voix ?',`${C.STYLES[w.style].nom} · ${e(w.nom)}, ${e(x.titre)}. Elle se téléchargera à nouveau quand tu voudras.`,'effacer-oui:'+cle,'Effacer')},
 async 'effacer-oui'(cle){const [q,v]=cle.split('/'),w=(await cache.rayons().catch(()=>[])).find(r=>r.id===q)?.voix.find(y=>y.id===v);fermer();if(!w)return;await cache.effacer(cle,C.clesRayon(w));notice('Voix effacée de l’appareil.')},
 vider(){confirmer('Tout effacer ?','Toutes les voix gardées quittent cet appareil. Ta place dans chaque qaṣîda et tes favoris restent.','vider-oui','Tout effacer')},
 async 'vider-oui'(){fermer();await cache.vider();notice('Toutes les voix sont effacées de l’appareil.')},
 taire(){fermerSon()}
};
/* D'où l'on est entré dans chaque écran de l'onglet. Quand la flèche du haut y ramène, elle refait le chemin à l'envers plutôt que d'ouvrir une page de plus :
   la liste revient à la ligne que l'on avait quittée, et le retour d'Android ne repasse pas deux fois par les mêmes écrans. */
const venues=new Map,accueils=h=>h==='#qasaid'||/^#qasaid\/(cheikh|recueil)\//.test(h);  // l'accueil, un cheikh, un recueil : les listes d'où l'on ouvre une qaṣîda
let depart=null;
const partir=(h,remplace)=>{const de=remplace?venues.get(history.state?.pas)??'':location.hash;depart={vers:'#'+h,de};if(remplace)location.replace('#'+h);else location.hash=h};
function arriver(){
 const pas=history.state?.pas,d0=depart;depart=null;
 if(!Number.isInteger(pas)||venues.has(pas))return;
 venues.set(pas,d0&&d0.vers===location.hash?d0.de:'');if(venues.size>80)venues.delete(venues.keys().next().value)
}
document.addEventListener('click',ev=>{
 const a=ev.target.closest?.('a[href^="#qasaid"]');
 if(a&&page()?.contains(a)&&!ev.defaultPrevented&&!ev.button&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey){
  const h=a.getAttribute('href'),de=venues.get(history.state?.pas);
  // Quand elle mène ailleurs, l'écran que l'on quitte ne reste pas derrière : la flèche suivante, elle, retrouvera le chemin.
  if(a.matches('.qs-haut>a.qs-rond')){ev.preventDefault();de&&(de===h||accueils(de)&&accueils(h))?history.back():partir(h.slice(1),true);return}
  depart={vers:h,de:location.hash}
 }
 const b=ev.target.closest?.('[data-qs]');if(!b||b.disabled)return;
 const [op,...reste]=b.dataset.qs.split(':');if(op==='fermer')return fermer();
 actes[op]?.(reste.join(':'))
});
document.addEventListener('change',ev=>{
 const k=ev.target.dataset?.qr;if(!k)return;
 mem.regles[k]=ev.target.checked;retenir();if(k==='enchaine')return;
 if(k==='sans')son.regler({sans:mem.regles.sans===true});else affichage();centrer(true)
});
document.addEventListener('input',ev=>{
 const t=ev.target;
 if(t.id==='qs-mots'){vue.mots=t.value;corps()}
 else if(t.id==='qs-curseur'){
  glisse=true;const ms=+t.value,v=C.versA(d.v,ms).vers,b=$('#qs-bulle');b.hidden=false;b.textContent=`${v<0?'Hors vers':'Vers '+(v+1)} · ${C.temps(ms)}`;$('#qs-t').textContent=C.temps(ms);
  $('.qs-onde').style.setProperty('--p',(100*ms/d.duree).toFixed(2)+'%')
 }
});
document.addEventListener('change',ev=>{if(ev.target.id!=='qs-curseur')return;glisse=false;$('#qs-bulle').hidden=true;renoncer();son.aller(d,+ev.target.value);const v=versIci();if(v>=0)noter(v);suivre(true)});
for(const ev of ['pointerup','pointercancel','touchend','focusout'])document.addEventListener(ev,a=>{if(glisse&&a.target.id==='qs-curseur')setTimeout(()=>{if(glisse){glisse=false;const b=$('#qs-bulle');if(b)b.hidden=true;instant()}},80)});
/* Au clavier, la barre de lecture avance de vers en vers, et s'arrête au dernier. */
document.addEventListener('keydown',ev=>{
 if(ev.target.id!=='qs-curseur')return;const n={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[ev.key];
 if(n){ev.preventDefault();aller(voisinIci(n))}
});

/* ---- Les adresses : #qasaid, #qasaid/<id>[/<vers>|/voix], #qasaid/recueil/<recueil>, #qasaid/cache, #qasaid/essai, #qasaid/cheikh/<maître> ---- */
const inconnue=(dit='Cette qaṣîda n’est pas, ou plus, publiée.',titre='Qaṣîda introuvable')=>{page().innerHTML=V.defs+V.entete('#qasaid','Retour aux qaṣâ’id',titre,'','')+`<div class="qs-rien"><p>${dit}</p><a class="qs-lien" href="#qasaid">Voir toutes les qaṣâ’id</a></div>`};
async function ouvrir(id,suite,n){
 await debut();if(n!==tour)return;
 let q=cat.par.get(id);
 if(!q){await actualiser(true);q=cat.par.get(id)}
 if(n!==tour)return;if(!q)return inconnue();
 const g=fiches.get(id);let x=g?.sha===q.fiche.sha256?g.f:null;
 if(!x){
  page().innerHTML=V.defs+V.entete('#qasaid','Retour aux qaṣâ’id',q.titre,e(nomMaitre(q)),'')+`<div class="qs-rien qs-charge" role="status">${V.badge(1)}<p>Ouverture du texte et de ses repères…</p></div>`;
  try{x=await prendre(q)}
  catch(err){
   if(n!==tour)return;
   $('.qs-charge').outerHTML=`<div class="qs-rien">${V.signe('nuage',44)}<p><strong>${err.message==='réseau'?'Il faut Internet pour ouvrir cette qaṣîda la première fois.':'Cette qaṣîda n’a pas pu s’ouvrir.'}</strong></p><p>${err.message==='réseau'?'Ensuite, son texte et les vers écoutés restent sur l’appareil.':'Réessaie dans un moment.'}</p>${V.bouton('encore','Réessayer','qs-lien')}</div>`;return
  }
  if(n!==tour)return
 }
 await cache.pret;if(n!==tour)return;
 choisir(x);const lance=alancer===id&&!joue();alancer='';
 if(suite==='voix')return pageVoix();
 // Écoutée jusqu'au bout, du texte ou de ce qu'en dit cette voix : elle recommence du début.
 const la=ici(id).vers;if(lance&&(la>=x.vers.length-1||la>=0&&C.voisin(d,C.depart(d,la),1)<0))son.viser(d,0);
 const un=/^\d+$/.test(suite||'');lecture(un?+suite-1:-1);
 // Le numéro du vers ne sert qu'à arriver : gardé dans l'adresse, il ramènerait à ce vers à chaque retour.
 if(un)adresse(id);
 if(lance)son.reprendre()
}
actes.controle=op=>QasaidControle.agir(op);
actes.encore=()=>{const {id,suite}=ecran();if(alancer===id)moteur().amorcer();ouvrir(id,suite[1],++tour)};
function mount(p,id){
 const n=++tour;if(p!=='qasaid'||id!=='essai')QasaidControle.quitter();if(p!=='qasaid'||id!==alancer)alancer='';  // partie ailleurs avant que le texte arrive : rien ne se lance
 if(p!=='qasaid'){ou='';depart=null;if(son&&!ACCOMPAGNE.includes(p))fermerSon();mini();veiller();return}
 ou='';const connu=venues.has(history.state?.pas);arriver();jauge();
 if(connu&&f&&id!==f.id&&traversees.has(id)){adresse(f.id,ecran().suite[1]==='voix'?'/voix':'');id=f.id}
 // La liste gardée se relit en quelques millièmes de seconde : l'écran attend qu'elle soit là plutôt que de se dire vide.
 if(pret)entrer(id,n);else{page().className='t-page turath-qasida';debut().then(()=>{if(n===tour)entrer(id,n)})}
 mini();veiller()
}
function entrer(id,n){
 const suite=ecran().suite;
 if(!id||id==='cheikh'){if(id&&suite[1])vue={...vue,maitre:decodeURIComponent(suite[1]),mots:'',gardees:false,favoris:false};ou='accueil';accueil()}
 else if(id==='cache')pageCache();
 else if(id==='essai'){page().className='t-page turath-qasida qs-verif';ou='essai';QasaidControle.ouvrir(page(),{SITE,AUDIO,cat:()=>cat,actualiser,prendre,cache,fermerSon,annoncer,continuer,C,V})}
 else if(id==='recueil')ouvrirRecueil(decodeURIComponent(suite[1]||''),n).catch(err=>{setTimeout(()=>{throw err})});
 else ouvrir(id,suite[1],n).catch(err=>{setTimeout(()=>{throw err})});
 mini();veiller()
}

/* ---- Les autres rubriques ---- */
async function cherche(mots){
 await debut();
 // Un recueil ne compte que pour une ligne ; et quand tout répond, on s'en tient aux premières.
 const a=C.lignes(vraies(),{mots,nom:nomEtVoie}).slice(0,30).map(x=>x.q?utility('qasaid/'+x.q.id,'audio',x.q.titre,`${nomMaitre(x.q)} · ${C.decompte(x.q.voix)}`):utility('qasaid/recueil/'+x.r.id,'audio',x.r.titre,`${nomMaitre(x.l[0])} · ${V.pl(x.r.l.length,C.GENRES[x.r.genre].un,C.GENRES[x.r.genre].des)}`)),b=[],m=C.plier(mots);
 if(m.length>1)for(const x of (await lesVers()).values())if(cat.par.has(x.id))x.vers.forEach(([un,plie],i)=>{if(b.length<20&&plie.includes(m))b.push(utility(`qasaid/${x.id}/${i+1}`,'notes',un,`${x.titre} · vers ${i+1}`))});
 return [['Qaṣâ’id synchronisées',a],['Dans les qaṣâ’id',b]]
}
async function carnet(){
 await debut();const lignes=[];
 for(const q of cat.l){
  const s=mem.q[q.id];if(!s)continue;
  if(s.garde)lignes.push({lien:'qasaid/'+q.id,titre:q.titre,sous:nomMaitre(q),image:'saved'});
  if(!s.marques?.length)continue;
  const x=fiches.get(q.id)?.f||await cache.gardee(q.id);  // seul le texte des qaṣâ’id où un vers est marqué se relit
  for(const i of s.marques){if(i>=q.vers)continue;const v=x?.vers[i];lignes.push({lien:`qasaid/${q.id}/${i+1}`,titre:v?v[0]:'Vers '+(i+1),sous:`${q.titre} · vers ${i+1}`,image:'notes'})}
 }
 return lignes.length?[{titre:'Qaṣâ’id des Cheikhs',lignes}]:[]
}
const garde={
 lire:()=>Object.keys(mem.q).length?mem:null,
 dire:x=>{const n=Object.keys(C.memoire(x).q).length;return `Qaṣâ’id : ta place dans ${V.pl(n,'qaṣîda','qaṣâ’id')}`},
 rendre(x){
  mem=C.reunir(mem,x);retenir();if(pret)noterIci();else oublier(CLE_ICI);
  if(son){son.vitesse(mem.regles.vitesse);son.regler({fois:mem.regles.fois,sans:mem.regles.sans===true})}
  if(f&&!joue()){const x=f;f=null;entendu=false;choisir(x)}  // la place et la voix rendues, dès maintenant
 }
};
/* Sur l'accueil de l'application : reprendre la dernière qaṣîda. */
function reprise(){
 // La liste se relit après le premier écran : avant qu'elle soit là, on se fie au titre noté lors de la dernière écoute. S'il manque alors que des places
 // sont retenues (une mise à jour, une sauvegarde rendue), elle se relit tout de suite, une seule fois, et la carte se dessine ensuite.
 const x=lire(CLE_ICI,null);
 if(!pret&&x===null&&Object.values(mem.q).some(s=>s.quand)){debut().then(()=>{const z=$('#qs-reprise');if(z)z.outerHTML=reprise()});return'<div id="qs-reprise" hidden></div>'}
 const note=x&&typeof x==='object'&&typeof x.id==='string'&&/^[a-z0-9-]{2,60}$/.test(x.id)&&typeof x.titre==='string'&&Number.isInteger(x.n)&&ici(x.id).quand?{id:x.id,titre:x.titre.slice(0,120),vers:x.n}:null;
 const q=pret?derniere():note;if(!q)return'';
 return `<div class="t-grid">${utility('qasaid/'+q.id,'audio',q.titre,`Vers ${Math.min(ici(q.id).vers+1,q.vers)} / ${q.vers} · Reprendre`)}</div>`
}
ajouter('qasaid',{nom:'Qaṣâ’id des Cheikhs',onglet:'patrimoine',page:()=>'<section class="t-page turath-qasida" id="qs-page"></section>',mount,cherche,carnet,garde,accueil:reprise});
return{publiees:maitre=>vraies().filter(q=>q.maitre===maitre)}
})();
