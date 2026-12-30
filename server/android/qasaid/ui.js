/* Qaṣâ’id des Cheikhs, dans l'application : l'accueil de l'onglet, le lecteur vers par vers, « Voix & Hors-ligne » et la place occupée.
   Le son ne vient que du site des voix, dépôt par dépôt ; rien n'est envoyé, et un vers n'arrive que si on le demande. */
const Qasaid=(()=>{
'use strict';
const C=QasaidCoeur,V=QasaidVues,coins=PatrimoineScenes.coins,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES);
const SITE='@@SITE@@',AUDIO='turath-qasaid-audio';
const CLE='turath.qasaid.1',CLE_CAT='turath.qasaid.catalogue',CLE_VU='turath.qasaid.vu',CLE_ICI='turath.qasaid.ici',CLE_NEUVES='turath.qasaid.neuves';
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
/* Les qaṣâ’id parues depuis la dernière visite, jusqu'à ce qu'on les ouvre. */
let neuves=C.neuves(lire(CLE_NEUVES,null),Date.now());
const noterNeuves=n=>{if(JSON.stringify(n)===JSON.stringify(neuves))return;neuves=n;if(Object.keys(n).length)ecrire(CLE_NEUVES,n);else oublier(CLE_NEUVES)},neuve=q=>q.id in neuves;
const ouverte=id=>{if(id in neuves){const {[id]:_,...n}=neuves;noterNeuves(n)}};
const ranger=async x=>{if(await liste.ecrire(x))oublier(CLE_CAT);else ecrire(CLE_CAT,x)};
let vue={maitre:'',style:'tous',mots:'',gardees:false,favoris:false,neuves:false,champ:false},ou='',tour=0;
let f=null,d=null,son=null,sc=null,entendu=false,suivi=true,glisse=false,actif=-1,coupure=false,plein=false;  // sc : la scène ouverte (la lecture immersive ou Le Fil), ou rien
const FICHES_MAX=60,fiches=new Map,dernieres=new Map,places=new Map;  // les fiches déjà lues, et ce qui est gardé de chaque qaṣîda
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
  ecrire(CLE_VU,String(Date.now()));const neuf=sceau(c)!==sceau(cat)||depasse,date=c.du!==cat.du;depasse=false;noterNeuves(C.neuves(neuves,Date.now(),c.l,cat.l));cat=c;noterIci();if(neuf||date)await ranger(x);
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
 fiches.delete(q.id);fiches.set(q.id,{sha:vieille?g?.sha||'':q.fiche.sha256,f:x});retenirVers(x);
 for(const id of fiches.keys()){if(fiches.size<=FICHES_MAX)break;if(id!==f?.id)fiches.delete(id)}  // Le Fil en ouvre des centaines : les plus anciennes se reliront sur l'appareil
 return x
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
 if(auFil)laisserFil();  // ouverte autrement que par « Suivre en entier » : elle reprend à sa place à elle, pas à celle du passage
 if(f===x&&d)return;
 if(f?.id===x.id&&d&&joue())return remplacer(x);
 const {su,v}=elire(x,w),s=ici(x.id);
 if(su&&v!==su)notice(`Sans Internet : voici « ${v.nom} », gardée sur l’appareil.`);
 if(f?.id!==x.id&&!relais?.passe){traversees.clear();if(w?.de)traversees.add(w.de)}
 if(son&&f?.id!==x.id)son.arreter();
 f=x;d=C.deplier(v);actif=-1;entendu=false;
 moteur().regler(reglesIci());
 son.viser(d,s.vers!==undefined&&s.vers<x.vers.length?C.depart(d,s.vers):0)
}
/* Ce que la voix doit suivre : les réglages de la personne ; dans Le Fil, chaque vers une fois, et rien après le passage. */
const reglesIci=(boucle=null)=>({fois:auFil?1:mem.regles.fois,sans:mem.regles.sans===true,boucle,borne:auFil?.p?.y??null});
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
 if(ou==='lecture')lecture(-1);else if(ou==='scene')pageScene();else if(ou==='voix')pageVoix()
}
function noter(vers){
 const s=mem.q[f.id]??={};s.voix=d.id;s.vers=vers;s.loin=Math.max(s.loin??0,vers);s.quand=Date.now();retenir();
 if(!f.exemple)ecrire(CLE_ICI,{id:f.id,titre:f.titre,n:f.vers.length,maitre:f.maitre,v:vers,ar:f.vers[vers]?C.demis(f.vers[vers]):[]})
}
/* Pour l'accueil de l'application, qui s'affiche avant que la liste soit relue : la dernière écoutée, et le vers où l'on en est. Cela suit la liste à chaque
   relecture. Rien n'est commencé : combien de qaṣâ’id sont publiées, et de quels cheikhs ; « false » dit qu'il n'y en a encore aucune. */
const derniere=()=>vraies().filter(x=>ici(x.id).quand).sort((a,b)=>ici(b.id).quand-ici(a.id).quand)[0];
function noterIci(){
 const q=derniere(),x=lire(CLE_ICI,null);
 if(q)ecrire(CLE_ICI,{id:q.id,titre:q.titre,n:q.vers,maitre:q.maitre,...(x?.id===q.id?{v:x.v,ar:x.ar}:{})});else if(cat.l.length||x===null)ecrire(CLE_ICI,publiees()||false);
 inviter()
}
const publiees=()=>{const l=vraies(),n=new Map;for(const q of l)n.set(q.maitre,(n.get(q.maitre)||0)+1);return l.length?{combien:l.length,maitres:[...n].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([m])=>m)}:null};
/* Le vers où l'on est ; pendant un refrain, celui qui vient d'être dit ; -1 dans l'introduction. */
function versIci(p=son?.position()){
 if(!p)return -1;if(p.vers>=0)return p.vers;
 for(let k=p.i;k>=0;k--)if(p.d.m[k].vers>=0)return p.d.m[k].vers;
 return -1
}
const aller=i=>{if(i<0)return;renoncer();joue()?son.jouer(d,i):(son.viser(d,i),noter(d.m[i].vers));suivre(true)};
/* Le vers que montre la scène : à la fin, la voix est déjà revenue ailleurs, et l'on ne marque ni ne partage un vers que l'on ne voit pas. */
const versVu=()=>!sc?versIci():Number.isInteger(sc.cle)?sc.cle:-1;
function changerVoix(id){
 const v=f.voix.find(x=>x.id===id);if(!v||v.id===d.id||auFil&&f!==auFil.x)return;
 dernieres.set(f.id+'/'+d.style,d.id);
 // Entre deux passages du Fil, une autre voix redit celui que l'on vient d'entendre.
 const redire=auFil&&son.etat()==='fin',autre=C.deplier(v),p=son.position(),place=C.changer(d,redire?auFil.p.x:p?.i??0,autre),marche=joue()||!!elan,b=son.regles.boucle;
 clearTimeout(elan);elan=0;d=autre;if(auFil)revoiler(place.i);else{(mem.q[f.id]??={}).voix=id;retenir()}
 if(b)son.regler({boucle:C.boucle(d,b.a,b.b,b.fois,place.i)});
 marche?son.jouer(d,place.i):son.viser(d,place.i);
 if(ou==='lecture'){voixEnHaut();onde();eclairer();etatsVers()}else if(ou==='fil')passageFil();else if(sc)voixScene();else if(ou==='voix')listeVoix()
}
function surLieu(p){
 if(p.vers>=0&&joue()&&!auFil)noter(p.vers);
 echeance=son.heure;
 if(auFil)prevoir();else if(joue()&&p.i>=p.d.m.length-2)preparerSuite(p.i>=p.d.m.length-1);
 if(ou==='lecture'){eclairer(p);dire()}else if(ou==='fil'){lieuFil(p);dire()}else if(sc){lieuScene(p);dire()}
 mini();signaler()
}
function surEtat(etat){
 patienter(etat);
 if(etat==='lecture'||etat==='attente'){entendu=true;echeance=son.heure;if(etat==='lecture'&&coupure)coupure=false}
 if(etat==='fin'&&etatVu!=='fin')enchainer();etatVu=etat;  // la fin ne s'enchaîne qu'une fois, au moment où elle arrive
 for(const b of document.querySelectorAll('[data-qs=lire]')){
  const marche=joue()||!!elan,grand=b.classList.contains('qs-lire');
  b.innerHTML=`<i>${V.signe(marche?'pause':'jouer',grand?31:19)}</i>`;b.setAttribute('aria-label',marche?'Mettre en pause':'Écouter');b.classList.toggle('qs-attend',etat==='attente'||elan===-1)
 }
 page()?.classList.toggle('qs-joue',etat==='lecture'||!!elan);page()?.classList.toggle('qs-marche',joue()||!!elan);
 if(auFil)etatFil(etat);else etatScene(etat);titrer();dire();mini();veiller();signaler();prevenir();if(ou==='voix')majVoix()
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
 if(auFil)return souffler();
 if(son.endormi||!enchaine())return;
 const rg=rangIci(),k=trou(rg);
 if(k)notice(`La partie ${k} n’est pas encore là : la récitation s’arrête ici.`);else if(rg?.apres)relayer(rg)
}
/* La personne reprend la main pendant que la suite arrive (une pause, des écouteurs débranchés, un autre vers, une autre écoute) : plus rien ne partira tout seul. */
const renoncer=()=>{if(relais&&!relais.passe){relais=null;signaler()}if(elan){clearTimeout(elan);elan=0;surEtat(son.etat())}};
/* Passer à la voisine sans quitter l'écoute. L'écran ne suit que s'il montrait celle que l'on quitte : ailleurs dans l'application, rien ne bouge sous les doigts. */
async function relayer(rg){
 const jeton=relais={de:f,fin:son.etat()==='fin',passe:false},nuitA=echeance;
 let x=null;try{x=await prendre(rg.apres);await cache.pret}catch{}
 if(relais!==jeton)return;  // entre-temps, on a repris la main, ou un autre passage a commencé
 // Demandée pendant le dernier vers, la suite vient aussi s'il a fini de se dire avant qu'elle arrive ; mais jamais après l'heure de la minuterie.
 const s=son.etat(),va=f===jeton.de&&(s==='fin'||!jeton.fin&&joue()),tard=son.endormi||s==='fin'&&nuitA&&Date.now()>=nuitA;
 if(!va||!x||tard){
  relais=null;signaler();etatScene(son.etat());
  if(va&&!x)notice(navigator.onLine===false?'Sans Internet : la suite n’est pas sur l’appareil.':'La suite n’a pas pu s’ouvrir.');
  return
 }
 const {p,id}=ecran(),dedans=p==='qasaid'&&id===f.id&&['lecture','scene','voix'].includes(ou)?ou:'',b=document.activeElement,main=dedans&&page().contains(b)&&(b.dataset.qs||'lire'),quittee=f.id;
 jeton.passe=true;if(dedans)ou='';  // l'écran montre encore celle que l'on quitte : il ne se met plus à jour, il va se refaire
 souhait={pour:x.id,id:d.id,nom:d.nom,style:d.style};
 try{choisir(x);traversees.add(quittee);son.jouer(d,0);if(nuitA>Date.now()){son.minuterie((nuitA-Date.now())/6e4);echeance=son.heure}}
 finally{relais=null;signaler()}
 if(dedans){
  dedans==='voix'?pageVoix():dedans==='scene'?suiteScene():lecture(-1);
  // La main reste au même bouton ; s'il n'y est plus, elle va à celui qui met en pause.
  if(main){const l=[...page().querySelectorAll('button:not(:disabled)')];(l.find(y=>y.dataset.qs===main)||l.find(y=>['lire','battre'].includes(y.dataset.qs)))?.focus({preventScroll:true})}
  suivrePartie(quittee)
 }
 mini();notice(`${C.nomVoisine(rg,1)} : ${x.titre}`)
}
/* L'adresse suit l'écran : le retour ramène au recueil ou à la liste, pas à la partie finie. Une feuille ouverte rend d'abord son pas d'historique : c'est la page du
   dessous qui change d'adresse. */
const adresse=(id,suite='')=>{try{history.replaceState(history.state,'','#qasaid/'+id+suite)}catch{}},suffixe=x=>['voix','scene'].includes(x)?'/'+x:'';
function suivrePartie(quittee){
 const poser=()=>{
  const {p,id,suite}=ecran(),k=history.state?.pas;if(p!=='qasaid'||id!==quittee)return;
  adresse(f.id,suffixe(suite[1]));if(venues.get(k)==='#qasaid/'+quittee)venues.set(k,'#qasaid/'+f.id)
 },quand=()=>Object.keys(history.state||{}).some(k=>k!=='pas')?addEventListener('popstate',poser,{once:true}):poser();
 boite?.open?fermer(quand):quand()
}
/* La récitation s'est tue faute de réseau : hors du lecteur, qui l'écrit au-dessus de l'onde, l'application le dit une fois. */
function prevenir(){if(son.etat()==='attente'&&cache.coupee&&!coupure&&ou!=='lecture'&&!sc){coupure=true;notice('Connexion coupée : la récitation reprendra toute seule.')}}
/* Sans réseau, la récitation attend la suite ; au bout de cinq minutes elle s'arrête d'elle-même, pour ne pas tenir l'appareil éveillé toute la nuit. */
let patience=0;
function patienter(etat){
 if(etat!=='attente'){clearTimeout(patience);patience=0;return}
 patience||=setTimeout(()=>{patience=0;if(son?.etat()!=='attente')return;son.arreter();cache.relacher();notice('Pas de connexion depuis cinq minutes : la récitation est en pause.')},3e5)
}
/* Le mot en haut de la carte active. Pendant un refrain, le vers qui vient d'être dit garde sa carte. */
const quoi=()=>joue()?son.position()?.vers<0?'Refrain':'Actif':entendu?'En pause':'Prêt';
const titrer=()=>enPlace($('.qs-act-haut .qs-voile'),quoi());
async function surEchec(raison){
 if(auFil&&raison!=='lecture'&&++rates<4){if(raison==='absent')relire();return filer(1)}  // dans Le Fil, un passage qui ne vient pas laisse sa place au suivant ; pas indéfiniment
 if(raison==='absent'&&f&&!auFil){
  const x=f,v=d.v,r=await renouveler(x,v);if(f!==x||d.v!==v||!entendu)return;  // on est passé à autre chose entre-temps
  if(r){remplacer(r.x);return son.reprendre()}
 }
 const m={absent:'Cette voix n’est pas en ligne pour l’instant.',faux:'Ce passage est arrivé abîmé. Touche-le encore pour le redemander.'}[raison];
 if(m)return notice(m);
 if(!mem.regles.simple&&son.continu){  // l'appareil n'a pas su lire le flux : on passe à la lecture simple, une fois pour toutes
  const p=son.position(),a=son.audio,b=son.regles.boucle,reste=son.heure?(son.heure-Date.now())/6e4:0;mem.regles.simple=true;retenir();son.fermer();son=null;
  moteur(a).regler(reglesIci(b));if(reste)son.minuterie(reste);if(p)son.jouer(p.d,p.i,p.ms);
  return notice('Lecture simple activée pour cet appareil.')
 }
 notice('Cet appareil n’a pas pu lire ce passage.')
}
addEventListener('turath-son',ev=>{if(ev.detail!=='qasaid'){renoncer();entendu=false;mini();signaler()}});
/* L'écran reste allumé pendant qu'une récitation se suit des yeux. */
let veille=false;
function veiller(){
 const v=(ou==='lecture'||!!sc)&&joue()&&!document.hidden;if(v===veille)return;veille=v;
 try{window.TurathKamil?.postMessage(JSON.stringify({i:0,op:'ecran',veille:v}))}catch{}
}
document.addEventListener('visibilitychange',veiller);

/* ---- Écran éteint : la récitation en cours se montre et se commande sur l'écran verrouillé ----
   Sur Android, le service de lecture tient aussi le son en vie ; ailleurs (iPhone, navigateur), c'est le navigateur qui s'en charge.
   Ce service ne garde l'appareil éveillé qu'un quart d'heure après la dernière nouvelle de la page : tant que la voix avance, elle lui en redonne
   toutes les cinq minutes, même quand c'est un seul vers qui se répète sans fin. */
const RAPPEL=3e5;
let ditDehors='',ditQuand=0;
const GESTES={lire:()=>{if(auFil&&son.etat()==='fin')return elan?0:filer(1);renoncer();son.reprendre()},pause:()=>{renoncer();son.pause()},avant:()=>pas(-1),apres:()=>pas(1),arret:()=>fermerSon()};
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
 if(relais&&(relais.passe||s==='fin')||elan)return;  // d'une qaṣîda à la suivante, rien ne dit « arrêt » : le service garde la main
 const m=marche||entendu&&(s==='pause'||auFil&&s==='fin'&&!son.endormi)?{etat:marche?'lecture':'pause',titre:f.titre,sous:lieuDit(v,d.nom)}:{etat:'arret'},dit=JSON.stringify(m);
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
function fermerSon(){if(!son)return;relais=null;clearTimeout(elan);elan=0;son.arreter();if(auFil&&ou!=='fil')laisserFil();cache.relacher();entendu=false;mini();signaler();if(ou==='lecture'||sc)dire()}

/* ---- L'accueil de l'onglet ---- */
const vraies=()=>cat.l.filter(q=>!q.exemple),essais=()=>cat.l.filter(q=>q.exemple);
const nomEtVoie=q=>`${nomMaitre(q)} ${voieDe(q)}`;
function accueil(){
 const p=page();p.className='t-page turath-qasida qs-accueil';
 p.innerHTML=`${V.defs}<header class="qs-tete">${V.tuile('<path class="qs-trait" d="M22 8l4 4h6v6l4 4-4 4v6h-6l-4 4-4-4h-6v-6l-4-4 4-4v-6h6Z"/>','qs-signe')}<h1>Qaṣâ’id des Cheikhs</h1>${V.bouton('chercher',V.signe('chercher',23),'qs-rond',` aria-expanded="${vue.champ}" aria-controls="qs-champ"`+V.nomDit('Rechercher une qaṣîda'))}<a class="qs-rond" href="#qasaid/cache" aria-label="Voix gardées sur l’appareil">${V.signe('fichier',23)}<i id="qs-point" hidden>${V.signe('valide',11)}</i></a></header>
 ${Livres.onglets('qasaid')}
 <label class="t-search" id="qs-champ"${vue.champ?'':' hidden'}>${icon('search')}<input type="search" id="qs-mots" dir="auto" autocomplete="off" maxlength="80" aria-label="Rechercher une qaṣîda" placeholder="Un titre, un cheikh, une voix…" value="${e(vue.mots)}"></label>
 <div class="qs-rangee"><div id="qs-porte"></div><div class="qs-maitres" role="group" aria-label="Choisir un cheikh"></div></div>
 <div class="qs-puces" role="group" aria-label="Choisir un style de récitation">${V.puces(vue.style)}</div>
 <div id="qs-corps"></div>`;
 lesCheikhs();corps();inventaire().then(()=>{if(ou==='accueil')corps()});
 revoir();apprendre()
}
function lesCheikhs(){
 poser($('#qs-porte'),cat.l.length?V.porteFil(!vraies().length):'');
 const noms=new Map;for(const q of vraies())noms.set(q.maitre,(noms.get(q.maitre)||0)+1);
 poser($('.qs-maitres'),V.maitres([...[...noms].sort((a,b)=>b[1]-a[1]).map(([id,n])=>({id,n,nom:P.par(id)?.nom||id})),...P.maitres.filter(m=>!noms.has(m.id)).map(m=>({id:m.id,n:0,nom:m.nom}))],vue.maitre))
}
/* La liste se relit à l'ouverture, quand Internet revient, quand l'application revient à l'écran, ou quand on le demande. Rien n'est interrompu : ni la recherche en cours
   de frappe, ni la ligne que l'on a sous les yeux. */
let relue=null;                                     // deux arrivées coup sur coup, sur un appareil lent, ne la demandent qu'une fois
function revoir(force){
 (force?actualiser(true):relue??=actualiser().finally(()=>{relue=null})).then(neuf=>{if(ou==='accueil'){if(neuf)lesCheikhs();corps();apprendre()}})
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
const enCarte=(q,plus)=>V.carte({q,nom:vue.maitre?'':nomMaitre(q),etat:etatPlace(q),joue:enJeu(q),aimee:aimee(q),neuve:neuve(q),...plus});
/* Dans un recueil, « Écouter » reprend là où l'on s'est arrêté : la dernière écoutée, ou la suivante si elle est finie ; sinon la première. l : celles qui répondent aux filtres. */
function aReprendre(l){
 const q=l.filter(x=>ici(x.id).quand).sort((a,b)=>ici(b.id).quand-ici(a.id).quand)[0];if(!q)return l[0];
 return ici(q.id).vers>=q.vers-1&&l[l.indexOf(q)+1]||q
}
const titreRang=(r,q)=>`${r.titre} · ${C.GENRES[r.genre].un} ${q.rang}${r.total?' / '+r.total:''}`;
const enLigne=x=>x.q?enCarte(x.q,x.r?{dans:titreRang(x.r,x.q)}:null)
 :V.recueil({r:x.r,l:x.l,nom:vue.maitre?'':nomMaitre(x.l[0]),prete:x.r.l.every(q=>etatPlace(q)==='prete'),vers:aReprendre(x.l),joue:x.r.l.map(enJeu).find(Boolean)||'',neuves:x.r.l.filter(neuve).length});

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
/* Un texte qui change souvent se corrige en place : remplacé, il ferait recalculer l'allure de toute la page, que des règles regardent de haut (body:has(…)). */
const enPlace=(z,t)=>{if(!z||z.textContent===t)return;const n=z.firstChild;if(t&&n?.nodeType===3&&!n.nextSibling)n.data=t;else z.textContent=t};
function corps(){
 const z=$('#qs-corps');if(!z)return;
 if(!z.firstChild)z.innerHTML='<div id="qs-avant"></div><div class="qs-liste" id="qs-liste" hidden></div><div id="qs-apres"></div>';
 // « Téléchargées », « Favoris » et « Nouvelles » se croisent : les qaṣâ’id gardées en entier, celles que l'on a marquées, celles qui viennent de paraître.
 const tri=vue.gardees||vue.favoris||vue.neuves?q=>(!vue.gardees||etatPlace(q)==='prete')&&(!vue.favoris||aimee(q))&&(!vue.neuves||neuve(q)):null;
 const tout=vraies(),choix={...vue,gardees:tri,nom:nomEtVoie},l=C.filtrer(tout,choix);
 const libre=!vue.mots&&!tri,une=libre?aLaUne(l):null,seule=une&&l.length===1,maitre=vue.maitre&&(P.par(vue.maitre)?.nom||vue.maitre),gardee=tout.some(q=>places.get(q.id)?.tous==='prete');
 let avant='',apres='',lignes=[];
 if(!tout.length&&horsReseau)avant=`<div class="qs-rien">${V.signe('nuage',44)}<p><strong>Il faut Internet pour recevoir la liste des qaṣâ’id.</strong></p><p>Ensuite, ce que tu écoutes reste sur l’appareil.</p>${V.bouton('revoir','Réessayer','qs-lien')}</div>`;
 else if(!tout.length)avant=`<section class="qs-une qs-emeraude">${coins}<b class="qs-ruban">Bientôt ici</b><h2>Les qaṣâ’id arrivent une par une</h2><p>Chacune paraîtra avec son texte, sa source, et des voix dont la diffusion est autorisée. Rien à réinstaller : la liste se met à jour toute seule.</p><div class="qs-duo"><a class="qs-clair" href="#oeuvres">Mes khassaïdes et œuvres ${V.signe('fleche',18)}</a></div></section>`;
 else if(une){const r=C.recueilDe(une);avant=V.hero({q:une,voie:voieDe(une)||nomMaitre(une),place:Math.min(ici(une.id).vers??-1,une.vers-1),prete:etatPlace(une)==='prete',dans:r?titreRang(r,une):''},coins)}
 if(tout.length){
  if(!seule)lignes=C.lignes(tout,choix);
  const n=lignes.length,fraiches=tout.filter(neuve).length;
  avant+=`${ajour()}<div class="qs-rubrique"><h2>${vue.mots?'Résultats':maitre?e(maitre):'Qaṣâ’id synchronisées'}${n>1?`&nbsp;<small>${n}</small>`:''}</h2><div>${vue.neuves||fraiches?V.bouton('neuves','Nouvelles'+(fraiches?`&nbsp;<small>${fraiches}</small>`:''),'',V.enfonce(vue.neuves)):''}${vue.favoris||tout.some(aimee)?V.bouton('favoris','Favoris','',V.enfonce(vue.favoris)):''}${V.bouton('gardees','Téléchargées','',V.enfonce(vue.gardees))}</div></div>`;
  if(!n)apres=seule?`<p class="qs-rien">${tout.filter(q=>!maitre||q.maitre===vue.maitre).length>1?'Une seule qaṣîda répond à ces filtres.':maitre?'Une seule qaṣîda publiée pour l’instant.':'D’autres qaṣâ’id paraîtront ici, une par une.'}</p>`
   :`<div class="qs-rien">${vue.neuves&&!fraiches?'<p><strong>Tu les as toutes ouvertes.</strong></p><p>Les prochaines à paraître se trouveront ici.</p>':vue.neuves?'<p><strong>Aucune nouvelle qaṣîda ne répond à ces filtres.</strong></p>':vue.favoris?tout.some(aimee)?'<p><strong>Aucun de tes favoris ne répond à ces filtres.</strong></p>':'<p><strong>Aucun favori pour l’instant.</strong></p><p>Dans une qaṣîda, touche le signet du haut : elle se retrouvera ici.</p>':vue.gardees?gardee?'<p><strong>Aucune qaṣîda gardée ne répond à ces filtres.</strong></p>':'<p><strong>Aucune qaṣîda gardée en entier.</strong></p><p>Touche « Choisir la voix », puis la flèche de la récitation que tu veux garder : elle s’écoutera sans Internet.</p>':maitre&&!vue.mots&&vue.style==='tous'?`<p><strong>Aucune qaṣîda publiée pour l’instant.</strong></p>${P.par(vue.maitre)&&present('patrimoine')?`<p><a class="qs-lien" href="#patrimoine/${e(vue.maitre)}">Découvrir sa vie et ses œuvres</a></p>`:''}`:'<p><strong>Rien ne correspond.</strong></p><p>Essaie un autre titre, un autre cheikh ou l’autre style de récitation.</p>'}${V.bouton('tout','Voir toutes les qaṣâ’id','qs-lien')}</div>`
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
  lister(zl,lignes,enLigne,JSON.stringify([vue.maitre,vue.style,vue.mots,vue.gardees,vue.favoris,vue.neuves,essai]));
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
  lister(z,r.l,x=>V.carte({q:x,rang:x.rang,ou:etape(x),etat:etat(x),joue:enJeu(x),aimee:aimee(x),neuve:neuve(x)}),'recueil:'+r.id)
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
const MUET='Cette voix ne récite pas ce vers.',montrer=(i,encore=4,n=++visee)=>{const v=$('#qs-v'+(i+1));if(!v||suivi||n!==visee)return;if(tenue())return void setTimeout(montrer,80,i,encore,n);v.scrollIntoView({block:'center',behavior:'instant'});if(encore)setTimeout(montrer,60,i,encore-1,n)};
const nombre=()=>f.vers.length,ouDit=v=>v<0?C.minutes(d.duree):`Vers ${v+1} / ${nombre()}`,marques=()=>ici(f.id).marques||[],lieuDeScene=()=>'#qasaid/'+f.id+'/scene';
const exempleDit=()=>f.exemple?`<p class="qs-exemple">${V.signe('info',19)} Exemple : texte d’essai et sons de synthèse, pas une vraie récitation.</p>`:'';
function lecture(cible){
 const p=page(),n=nombre(),s=ici(f.id),parties=new Map(f.parties||[]),rg=C.rangDans(cat.par.get(f.id));
 p.className='t-page turath-qasida qs-lecture';ou='lecture';
 const intro=d.m[0].vers<0;
 // La flèche du haut d'une partie mène à son recueil ; ouverte depuis une liste (l'accueil, un cheikh), elle y ramène, et son nom le dit.
 const mere=rg?'#qasaid/recueil/'+rg.r.id:'#qasaid',de=venues.get(history.state?.pas),liste=!rg||!!de&&de!==mere&&accueils(de);
 p.innerHTML=`${V.defs}<div class="qs-fixe">${V.entete(mere,de===LE_FIL?'Retour au Fil':liste?'Retour aux qaṣâ’id':'Retour à '+rg.r.titre,f.titre,`${rg?`<span>${e(rangDit(cat.par.get(f.id)))}</span>`:e(nomMaitre(f))} · <span id="qs-ou"></span>`,V.bouton('garder',V.signe(s.garde?'marque':'garde',22),'qs-rond',V.enfonce(s.garde)+V.nomDit('Garder cette qaṣîda dans mes favoris'))+V.bouton('reglages','<b>Aa</b>','qs-rond',V.nomDit('Réglages : texte, reprises, minuterie')))}<nav class="qs-bascule" id="qs-bascule" aria-label="Voix"></nav></div>
 ${rg?V.fil(rg,nomMaitre(f)):''}${exempleDit()}<div class="qs-seuil"><p class="qs-astuce">${V.signe('kurel',18)} Touche un vers pour l’écouter</p>
 <a class="qs-immersion" href="${lieuDeScene()}">${V.signe('etendre',19)}<span>Plein écran</span></a></div>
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
const jaugee=l=>!!page()?.dataset.l?.includes(l);  // ce que jauge() a noté, relu sans que rien ne se recalcule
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
document.fonts?.ready.then(()=>{if(ou==='lecture')mesurer();sc?.ajuster()});
/* Les réglages de texte tiennent dans des variables et des classes : rien n'est redessiné. */
function affichage(){
 const p=page(),r=mem.regles;if(!p)return;
 mesurer();
 p.classList.toggle('qs-sans-phon',r.phon===false);p.classList.toggle('qs-sans-trad',r.trad===false);p.classList.toggle('qs-sans-wolof',r.wolof===false);
 sc?.ajuster()
}
/* Les mots de la carte en cours, un par un ; en la quittant, son texte redevient ce qu'il était. */
const lueur=QasaidScene.lumiere();
const enMots=(a,oui)=>{const l=C.demis(f.vers[+a.dataset.v]||[]);a.querySelectorAll(':is(.qs-ar,.qs-lat) b').forEach((b,k)=>{if(oui)b.innerHTML=V.mots(l[k]);else b.textContent=b.textContent})};
const allumer=(p=son.position(),neuf=true)=>{
 if(neuf)lueur.poser(p&&p.vers===actif?$('#qs-v'+(actif+1)):null,p&&p.vers===actif?C.paroles(p.d,p.i,f.vers):[]);
 if(p)lueur.suivre(p.ms,mem.regles.vitesse)
};
/* Le vers en cours prend sa carte d'émeraude, et ses mots passent à l'or à mesure qu'ils se disent. */
function eclairer(p=son.position()){
 const v=versIci(p),avant=actif>=0?$('#qs-v'+(actif+1)):null,a=v>=0?$('#qs-v'+(v+1)):null;
 if(v!==actif||a&&!a.classList.contains('qs-actif')){
  if(avant){const main=avant.querySelector('.qs-act-bas')?.contains(document.activeElement);avant.classList.remove('qs-actif');avant.removeAttribute('aria-current');delete avant.dataset.m;for(const x of avant.querySelectorAll('.pt-coins,.qs-act-haut,.qs-act-bas'))x.remove();enMots(avant);if(main)avant.querySelector('.qs-touche').focus({preventScroll:true})}
  const de=Math.max(0,Math.min(actif,v)),a2=Math.max(actif,v);for(let k=de;k<a2;k++)$('#qs-v'+(k+1))?.classList.toggle('qs-passe',k<v);
  if(a){a.classList.remove('qs-passe');a.classList.add('qs-actif');a.setAttribute('aria-current','true');a.insertAdjacentHTML('afterbegin',V.teteActive(v,coins,quoi(),lieuDeScene()));a.insertAdjacentHTML('beforeend',V.piedActif(v,marques().includes(v)));enMots(a,true)}
  actif=v;enPlace($('#qs-ou'),ouDit(v));
  if(suivi)centrer();else suivre(false)
 }
 if(a){
  const x=!p||p.vers<0?'':d.m[p.i].moities.length?String(p.moitie):'tout',y=a.dataset.m;a.dataset.m=x;titrer();
  if(suivi&&x!==y&&(x==='2'||y==='2'))centrer()  // une carte plus haute que l'écran suit la moitié que l'on récite
 }
 const i=p?.i??0,rg=C.voisin(d,i,1)<0&&laSuite(),b=$('.qs-console [data-qs="pas:1"]'),dit=rg?C.nomVoisine(rg,1):'Vers suivant';
 $('.qs-console [data-qs="pas:-1"]').disabled=C.voisin(d,i,-1)<0;b.disabled=!rg&&C.voisin(d,i,1)<0;if(b.getAttribute('aria-label')!==dit)b.setAttribute('aria-label',dit);
 allumer(p);instant(p)
}
let dernierTemps=0;
function surTemps(p){
 if(ditQuand&&Date.now()-ditQuand>=RAPPEL)signaler();
 if(ou==='lecture'){allumer(p,false);if(performance.now()-dernierTemps>90||!joue())instant(p)}
 else if(ou==='fil')tempsFil(p);else if(sc)tempsScene(p)
}
function instant(p=son.position()){
 if(!p||!$('#qs-t'))return;dernierTemps=performance.now();
 const t=C.temps(p.ms);enPlace($('.qs-sync b'),(p.reprise?'Reprise':'Sync')+' · '+t);
 if(glisse)return;
 enPlace($('#qs-t'),t);
 const c=$('#qs-curseur');c.value=p.ms;c.setAttribute('aria-valuetext',`${t}, ${p.vers<0?'hors vers':'vers '+(p.vers+1)}`);
 $('.qs-onde').style.setProperty('--p',(100*p.ms/d.duree).toFixed(2)+'%')
}
/* Un nuage sur chaque vers qui n'est pas encore gardé. */
function etatsVers(){for(const x of document.querySelectorAll('#qs-vers .qs-vers'))x.classList.toggle('qs-la',C.versGarde(d,+x.dataset.v,cache.gardes))}
function chiffres(){
 const r=mem.regles,b=son.regles.boucle,x=$(':is(.qs-console,.qs-bord) [data-qs=fois]'),y=$(':is(.qs-console,.qs-bord) [data-qs=vitesse]');if(!x)return;
 enPlace(x.querySelector('span'),b?`${b.a+1}–${b.b+1}`:'×'+r.fois);x.classList.toggle('qs-allume',!!b||r.fois>1);
 x.setAttribute('aria-label',b?`Passage répété, du vers ${b.a+1} au vers ${b.b+1}. Toucher pour arrêter`:`Chaque vers est dit ${r.fois} fois. Toucher pour changer`);
 enPlace(y.querySelector('span'),V.vitesse(r.vitesse));y.classList.toggle('qs-allume',r.vitesse!==1);y.setAttribute('aria-label',`Vitesse ${V.vitesse(r.vitesse)}. Toucher pour changer`)
}
/* Dans la scène, une autre voix ou une minuterie se voient déjà : on ne le dit qu'à qui n'y voit pas, sans rien poser sur le vers. */
let murmure='',murmureFin=0;
const murmurer=m=>{if(!sc)return notice(m);murmure=m;murmureFin=Date.now()+3000;if(auFil)auFil.dit=false;dire()};
/* Une ligne au-dessus de l'onde, seulement quand il y a quelque chose à dire. */
function dire(){
 const z=$('#qs-dit');if(!z)return;
 const p=son.position(),b=son.regles.boucle,fois=n=>n===1?'1re fois':n+'e fois',reste=resteNuit();let m='';
 const coupe=son.etat()==='attente'&&cache.coupee;
 if(coupe)m='Connexion coupée : la suite reprendra toute seule';
 else if(b&&p&&p.i>=b.x&&p.i<=b.y)m=`Vers ${b.a+1} à ${b.b+1} · ${fois(p?.tour||1)}${b.fois===Infinity?'':' sur '+b.fois}`;
 else if(p&&joue()&&p.vers<0)m=d.m.slice(0,p.i).some(x=>x.vers>=0)?'Refrain':'Introduction';
 else if(p&&son.regles.fois>1&&joue())m=`Vers ${p.vers+1} · ${fois(p.tour||1)} sur ${son.regles.fois}`;
 if(reste&&!coupe)m=[m,`arrêt dans ${reste} min`].filter(Boolean).join(' · ').replace(/^a/,'A');
 const geste=!m&&ou==='fil'&&auFil?.x&&!memoF().geste&&memF.tour<8&&joue();if(geste)m='Glisse vers le haut'+(jaugee('m')?'':' pour le suivant');z.classList.toggle('qs-geste',!!geste);page().classList.toggle('qs-apprend',!!geste);  // tant qu'on ne l'a pas fait une fois
 if(!m&&ou==='scene'&&joue()&&Date.now()<conseil)m=jaugee('m')?'Glisse : vers suivant':'Touche : pause · Glisse : vers suivant';
 enPlace(z,m);chiffres();
 // Le réseau manque et une autre voix est gardée en entier : on la propose, au même vers.
 const s=$('#qs-secours'),v=coupe&&(f.voix.find(v=>v.id!==d.id&&v.style===d.style&&entiere(v))||f.voix.find(v=>v.id!==d.id&&entiere(v)));
 s.hidden=!v;if(v&&s.dataset.qs!=='voix:'+v.id){s.dataset.qs='voix:'+v.id;s.innerHTML=`${V.signe(v.style,17)}<span>Écouter ${e(v.nom)}, gardée sur l’appareil</span>`}
 const c=coupe?'La connexion est coupée : la récitation reprendra toute seule.':Date.now()<murmureFin?murmure:ou==='fil'?ditF():'';enPlace($('#qs-annonce'),c)
}
setInterval(()=>{if((ou==='lecture'||sc)&&son?.heure)dire()},15e3);
/* L'onde de la voix, dessinée une fois à la largeur de l'écran ; la part écoutée est la même, en or, découverte à mesure. */
function onde(){
 const z=$('.qs-onde');if(!z||!z.clientWidth)return;
 const l=Uint8Array.from(atob(d.v.onde),c=>c.charCodeAt(0)),r=Math.min(3,devicePixelRatio||1),L=z.clientWidth,H=z.clientHeight,n=Math.max(24,Math.floor(L/4.500)),max=Math.max(1,...l);
 z.querySelectorAll('canvas').forEach((c,k)=>{
  c.width=Math.round(L*r);c.height=Math.round(H*r);c.style.width=L+'px';const g=c.getContext('2d');g.scale(r,r);g.fillStyle=k?'#ecca76':'rgba(236,214,160,.36)';
  for(let i=0;i<n;i++){let m=0;for(let j=Math.floor(i*l.length/n);j<Math.max(Math.floor(i*l.length/n)+1,Math.floor((i+1)*l.length/n));j++)m=Math.max(m,l[j]||0);const h=Math.max(3,(m/max)**1.300*(H-4)),x=(i+.5)*L/n;g.beginPath();g.roundRect?.(x-1.100,(H-h)/2,2.200,h,1.100)??g.rect(x-1.100,(H-h)/2,2.200,h);g.fill()}
 })
}
addEventListener('resize',()=>{jauge();if(sc&&!glisse)instant();if(ou==='lecture'){affichage();onde();centrer(true);poserAvis($('.qs-dessus'))}if(ou==='voix')poserAvis($('#qs-bas'))});
addEventListener('scroll',()=>{if(ou==='voix')poserAvis($('#qs-bas'))},{passive:true});  // arrivée à sa place, la barre du bas quitte le bas de l'écran

/* ---- Suivre : la page vient au vers, sauf si la main l'a menée ailleurs ---- */
let visee=0,doigt=0;
/* Un doigt posé tient la page : elle ne se dérobe pas entre l'appui et le lâcher, et l'on touche bien le vers que l'on visait. */
addEventListener('pointerdown',()=>{doigt=Date.now()},true);for(const ev of ['pointerup','pointercancel'])addEventListener(ev,()=>{doigt=0},true);
const tenue=()=>Date.now()-doigt<1000;
function centrer(net,encore=4){
 const n=++visee;
 requestAnimationFrame(()=>{
  if(tenue()){setTimeout(()=>{if(n===visee)centrer(net,encore)},80);return}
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
 visee++;if(suivi)suivre(false)  // la main mène la page : plus rien ne la ramène
},{passive:true});

/* ---- La lecture immersive : le vers que l'on dit, seul, en grand ----
   Elle montre toujours ce que la voix dit ; s'y rendre et en revenir ne touche pas à la récitation. */
const TITRE='titre',FIN='fin';  // les deux tableaux qui ne sont pas des vers : la page d'ouverture, avant le premier, et la carte de la fin
/* La force de la voix à un instant, de 0 à 1, d'après son onde : le halo la suit. */
const ONDES=new WeakMap;
function force(d){
 let l=ONDES.get(d);if(!l){l=Uint8Array.from(atob(d.v.onde),c=>c.charCodeAt(0));const max=Math.max(1,...l);l=Array.from(l,x=>x/max);ONDES.set(d,l)}
 return ms=>l[Math.min(l.length-1,Math.floor(ms*l.length/d.duree))]||0
}
const cleIci=p=>{const v=versIci(p);return v<0?TITRE:v};
/* Les voisins d'un vers sont ceux que cette voix enchaîne. */
function autour(k){
 if(k===FIN)return[null,null];
 const vers=i=>i<0||d.m[i].vers===k?null:d.m[i].vers,p=son.position();if(k===TITRE)return[null,vers(d.m.findIndex(m=>m.vers>=0))];
 const i=p&&versIci(p)===k?p.i:C.depart(d,k);return[vers(C.voisin(d,i,-1)),vers(C.voisin(d,i,1))]
}
const exempleCourt=x=>x.exemple?'Exemple : texte d’essai et sons de synthèse, pas une vraie récitation.':'';
function tableau(k){
 if(k===TITRE)return V.ouverture(f,nomMaitre(f),exempleCourt(f));
 if(k!==FIN)return V.tableau(f.vers[k],k);
 const rg=laSuite();return V.cloture(f,rg?{id:rg.apres.id,dit:C.nomVoisine(rg,1),titre:rg.apres.titre}:null)
}
const TEXTE={textes:()=>f.vers.flatMap(C.demis),demis:k=>C.demis(f.vers[k]),dire:tableau,autour};  // ce que montre la lecture immersive : tout le texte de la qaṣîda en cours
function monter(o){
 sc?.fermer();
 sc=QasaidScene.creer({z:page(),c:TEXTE,echelle:()=>mem.regles.taille?mem.regles.taille/(jaugee('l')?31:27):1,
  libre:()=>son.etat()==='lecture',toucher:()=>actes.lire(),pas:pasScene,peut:n=>sc.cle===FIN?n<0||!!laSuite():voisinIci(n)>=0||n>0&&(!!laSuite()||auBout()),sortir:()=>$('.qs-haut>a.qs-rond').click(),revenir:()=>instant(),...o})
}
/* Au dernier vers, à l'arrêt : la carte de la fin se retrouve d'un geste. */
const auBout=()=>!joue()&&Number.isInteger(sc.cle)&&voisinIci(1)<0&&!laSuite();
/* Ses deux gestes, le plein écran les dit le temps de quelques vers, aux trois premières ouvertures ; un premier balayage, et il n'en parle plus. */
let conseil=0;  // jusqu'à quand les dire ; -1 : la voix n'est pas encore partie
const CONSEILS=3,CONSEIL=9000,gestesDits=n=>{conseil=n<CONSEILS?Date.now()+CONSEIL:0;memoF().scene=n;ecrire(CLE_FIL,memF)};
function pasScene(n,doigt){
 if(doigt&&conseil)gestesDits(CONSEILS);
 if(sc.cle===FIN&&n<0)return aller(C.depart(d,actif));
 if(n>0&&auBout()){sc.montrer(FIN,1);return outils()}
 pas(n)
}
/* Le sous-titre est écrit avant que la scène ne prenne ses mesures : un long titre ou un long nom ne fait rien bouger en s'ouvrant. */
function pageScene(){
 const p=page();p.className='turath-qasida qs-scene'+(p.querySelector('.qs-ciel')?' qs-deja':'');ou='scene';jauge();  // le ciel, s'il est déjà là, ne se lève pas deux fois
 p.innerHTML=V.defs+V.scene({coins,retour:'#qasaid/'+f.id,ou:'Revenir au texte',titre:f.titre,sous:`<span id="qs-ou">${ouDit(versIci())}</span><span id="qs-qui">${e(d.nom)}</span>`,droite:V.bouton('reglages','<b>Aa</b>','qs-rond',V.nomDit('Réglages : texte, reprises, minuterie')),bas:V.bordLecture(d)});
 conseil=(memoF().scene||0)<CONSEILS&&matchMedia('(pointer:coarse)').matches?-1:0;
 affichage();outils();monter({});voixScene();surEtat(son.etat())
}
/* Une autre voix, ou une autre partie : ce qui en dépend sous le vers, puis le vers lui-même. */
function voixScene(){
 $('.qs-fil-temps>span').textContent=C.temps(d.duree);$('#qs-curseur').max=d.duree;$('#qs-qui').textContent=d.nom;
 actif=-2;lieuScene();dire()
}
function suiteScene(){
 $('.qs-haut h1').textContent=f.titre;$('.qs-haut>a.qs-rond').setAttribute('href','#qasaid/'+f.id);
 sc.changer(cleIci(),1);voixScene();surEtat(son.etat())
}
function lieuScene(p=son.position()){
 const k=cleIci(p),v=versIci(p);
 if(son.etat()!=='fin'||sc.cle===undefined)sc.montrer(k,sc.cle===undefined?0:v>=actif?1:-1);
 if(v!==actif){actif=v;enPlace($('#qs-ou'),ouDit(v));outils()}
 for(const n of [-1,1]){const b=$(`.qs-bord [data-qs="pas:${n}"]`),rg=n>0&&voisinIci(1)<0&&laSuite(),dit=rg?C.nomVoisine(rg,1):n>0?'Vers suivant':'Vers précédent';b.disabled=!rg&&voisinIci(n)<0;if(b.getAttribute('aria-label')!==dit)b.setAttribute('aria-label',dit)}
 sc.moments(p&&p.vers===v&&v>=0?C.paroles(p.d,p.i,f.vers):[]);if(p){sc.moitie(p.moitie);sc.suivre(p.ms,mem.regles.vitesse,force(d))}
 instant(p)
}
/* À chaque image, seul un mot qui change touche à la page ; l'heure, quatre fois par seconde, et seulement quand on la voit. */
function tempsScene(p){
 sc.suivre(p.ms,mem.regles.vitesse,force(d));
 if((performance.now()-dernierTemps>240||!joue())&&!page().classList.contains('qs-efface'))instant(p)
}
function etatScene(etat){
 if(!sc)return;
 if(etat==='lecture'){if(conseil<0){gestesDits((memoF().scene||0)+1);conseil=Date.now()+CONSEIL;setTimeout(()=>{if(ou==='scene')dire()},CONSEIL+60)}if(sc.cle===FIN)lieuScene();return sc.armer()}
 if(etat!=='attente')sc.respirer(0);
 if(etat==='fin'&&!relais&&!son.endormi){sc.montrer(FIN,1);outils()}
 if(etat!=='attente'||cache.coupee)sc.eveiller()
}
/* Ce que l'on fait du vers en cours, sous le pouce. Dans Le Fil, le cœur garde la qaṣîda dans les favoris ; la minuterie, elle, reste dans les réglages. */
function outils(){
 const z=$('#qs-outils'),pret=!auFil||!!f&&f===auFil.x;if(!z)return;
 if(!pret)return poser(z,[['coeur','Favori'],['garde','Marquer'],['partager','Partager'],['kurel','Voix']].map(([s,t])=>V.outil('',s,t,t,' disabled')).join(''));
 const v=versVu(),non=v<0?' disabled':'',m=v>=0&&marques().includes(v),aime=!!ici(f.id).garde,reste=resteNuit(),c=C.compter(f.voix),l=f.voix,autre=C.compter(l)[d.style==='kurel'?'rajass':'kurel']?'bascule:'+(d.style==='kurel'?'rajass':'kurel'):l.length>1?'voix:'+l[(l.findIndex(x=>x.id===d.id)+1)%l.length].id:'',va=autre.startsWith('voix:')?l.find(x=>'voix:'+x.id===autre).nom:C.STYLES[d.style==='kurel'?'rajass':'kurel'].nom;
 poser(z,(auFil?V.outil('garder',aime?'aime':'coeur','Favori','Garder cette qaṣîda dans mes favoris',V.enfonce(aime)):'')+V.outil('marquer',m?'marque':'garde',m?'Marqué':'Marquer','Marquer ce vers',V.enfonce(m)+non)+V.outil('partager','partager','Partager','Partager ce vers en image',non)
  +(auFil?'':V.outil('nuit','lune',reste?reste+' min':'Minuterie',reste?`Minuterie : arrêt dans ${reste} min`:'Minuterie de sommeil',reste?' class="qs-allume"':''))+(autre?V.echangeur(autre,d.style,`Voix : ${C.STYLES[d.style].nom}, ${d.nom}. Passer à ${va}, au même vers`,autre.startsWith('bascule')):''))
}

/* ---- Le Fil : des passages courts, d'une qaṣîda à l'autre ----
   Chaque écran est un passage de quelques vers, dit par l'une de ses voix ; le suivant se choisit dans coeur.js, et se prépare pendant que l'on écoute celui-ci.
   Tant que le Fil tient la voix (auFil), la place où l'on en est dans une qaṣîda et la voix que l'on y a retenue ne bougent pas : il a sa propre mémoire.
   « Suivre en entier » lui reprend la voix sans l'arrêter. */
const CLE_FIL='turath.qasaid.fil',LE_FIL='#qasaid/fil',ATTENTE='attente',VIDE='vide',RESPIRE=900,PASSES_MAX=40;
/* Un passage : {q (la ligne du catalogue), x (sa fiche), d (sa voix), p (de quel vers à quel vers), bornes (l'instant de chaque vers), c (ce qu'en montre la scène), pret, echec}.
   passes : ceux par où l'on est passé, pour y revenir ; prochain : celui d'après, déjà choisi ; elan : le Fil va repartir tout seul (le minuteur d'une respiration, ou -1
   tant que le texte arrive) ; rates : les passages qui n'ont pas voulu se dire, d'affilée ; coupeF : jusqu'à quand on s'en tient à ce qui est gardé. */
let memF=null,auFil=null,passes=[],rang=-1,prochain=null,elan=0,rates=0,coupeF=0,contourne=null;
const memoF=()=>memF??=C.fil(lire(CLE_FIL,null),Math.floor(Math.random()*4294967296)),cleF=y=>y.echec?VIDE:y.x?y.p.a:ATTENTE;
const contexteF=y=>({
 textes:()=>y.x?y.x.vers.slice(y.p.a,y.p.b+1).flatMap(C.demis):[y.q?.arabe||y.q?.titre||'—'],demis:k=>C.demis(y.x.vers[k]),
 dire:k=>k===VIDE?V.videFil(...POURQUOI_VIDE[y.echec]):k===ATTENTE?y.q?V.ouverture(y.q,nomMaitre(y.q),''):V.tuile(''):Number.isInteger(k)?V.tableau(y.x.vers[k],k):(q=>V.ensuite(q.titre,nomMaitre(q)))(cat.par.get(k.slice(SUITE.length))),
 autour:k=>Number.isInteger(k)?[k>y.p.a?k-1:null,k<y.p.b?k+1:suiteF(y)]:[null,null]
});
/* Sous le dernier vers d'un passage, ce qui viendra après lui, dès qu'on le sait. */
const SUITE='ensuite:',suiteF=y=>{const q=y===auFil&&(passes[rang+1]||prochain)?.q;return q&&cat.par.get(q.id)?SUITE+q.id:null};
const POURQUOI_VIDE={garde:['Sans Internet, rien n’est encore gardé ici.','Ce que tu écoutes reste sur l’appareil\u00a0: la prochaine fois, le Fil s’en servira.'],'réseau':['Le Fil n’a pas pu s’ouvrir.','Réessaie dans un moment.'],rien:['Rien à écouter pour l’instant.','D’autres qaṣâ’id paraîtront, une par une.']};
/* Le cheikh et le style choisis à l'accueil valent ici aussi, tant que quelque chose y répond. Le jeu d'essai ne sert que si rien n'est encore publié. */
function choixFil(){
 const l=vraies().length?vraies():essais(),a=(m,s)=>l.some(q=>(!m||q.maitre===m)&&(s==='tous'||q.voix.some(v=>v.style===s))),maitre=vue.maitre&&a(vue.maitre,'tous')?vue.maitre:'';
 return{l,maitre,style:a(maitre,vue.style)?vue.style:'tous'}
}
const convient=(y,{l,maitre,style}=choixFil())=>!!y.q&&l.includes(y.q)&&(!maitre||y.q.maitre===maitre)&&(style==='tous'||!y.d||y.d.style===style);
const seulF=()=>navigator.onLine===false||Date.now()<coupeF,laF=(d,a,b)=>d.m.slice(a,b+1).every(m=>m.reprise&&mem.regles.sans===true||cache.present(m));
/* Un passage prêt à se dire. bornes : où commence chacun de ses vers, puis la fin du dernier ; un refrain compte avec le vers qu'il suit. */
function garnir(y,x,d,p){
 y.x=x;y.d=d;y.p=p;y.bornes=[];let v=p.a-1;
 for(let k=p.x;k<=p.y;k++){const m=d.m[k];if(m.vers>v&&!m.reprise){v=m.vers;y.bornes.push(m.debut)}}
 y.bornes.push(d.m[p.y].fin);return y
}
/* Le passage qui viendra après le dernier : choisi tout de suite, son texte demandé aussitôt. Une qaṣîda qui ne s'ouvre pas laisse sa place à une autre ; sans réseau, on ne
   cherche que parmi ce qui est gardé en entier. */
function tirer(){const y={q:null,x:null,d:null,p:null,bornes:[],echec:''};y.c=contexteF(y);y.pret=trouver(y).catch(()=>{y.echec='réseau'}).then(()=>{if(y===prochain){if(ou==='fil')sc.tendre();prevoir()}});return y}
async function trouver(y){
 const m=memoF(),de=passes.at(-1),avant=de?.q?{id:de.q.id,maitre:de.q.maitre,style:de.d?.style}:null,ecartes=new Set;let lu=false;
 if(!cat.l.length)await actualiser(true);  // arrivé tout droit ici, avant la liste
 for(;;){
  const seul=seulF(),{l,maitre,style}=choixFil();if(seul&&!lu){lu=true;await inventaire()}
  const q=C.filQasida(l,m,{avant,maitre,style,possible:q=>!ecartes.has(q.id)&&(!seul||(places.get(q.id)?.[style]||'absente')!=='absente')});
  if(!q){y.q=null;y.echec=seul?'garde':ecartes.size||horsReseau&&!l.length?'réseau':'rien';return}
  y.q=q;
  try{
   const x=await prendre(q),passages=v=>{const d=C.deplier(v);return C.extraits(d,x.parties).filter(p=>!seul||laF(d,p.x,p.y))};await cache.pret;
   const v=C.filVoix(seul?x.voix.filter(v=>passages(v).length):x.voix,m,q.id,{avant,style}),l=v?passages(v):[],autres=de?.x&&de.q.id===q.id?l.filter(p=>p.a!==de.p.a):l,p=C.filPassage(autres.length?autres:l,m,q.id,ici(q.id).loin??-1);
   if(p)return void garnir(y,x,C.deplier(v),p)
  }catch(err){if(!seul&&(err.message==='réseau'||ecartes.size>1))coupeF=Date.now()+3e4}  // le réseau, ou le site, manque : pas des milliers de demandes pour rien
  ecartes.add(q.id)
 }
}
/* Pendant un passage : lui d'abord, avec deux vers d'avance ; puis les premiers du passage suivant, car un doigt n'attend pas ; puis, au-delà de sa fin, de quoi le suivre
   en entier sans que la voix s'arrête. */
function prevoir(){
 const y=auFil,z=passes[rang+1]||prochain;if(!y?.x||!son||!joue()&&!elan)return;
 const p=son.position(),i=p?.d===y.d?Math.max(p.i,y.p.x):y.p.x;
 if(![i,...C.preparer(y.d,i)].every(k=>k>y.p.y||cache.present(y.d.m[k])))return;
 if(z?.x&&![z.p.x,...C.preparer(z.d,z.p.x,1)].every(k=>cache.present(z.d.m[k])))return void cache.preparer(z.d,z.p.x,1,true);
 if(entierF(y)&&y.p.y+1<y.d.m.length&&!laF(y.d,y.p.y+1,y.p.y+1))cache.preparer(y.d,y.p.y,1)
}
/* Un passage compte dès qu'il se fait entendre, ou qu'on l'a laissé passer : il ne reviendra pas de sitôt. */
function compterF(y){if(y.x&&!y.compte){y.compte=true;C.filDit(memoF(),y.q.id,y.p);ecrire(CLE_FIL,memF)}}
function etatFil(etat){
 if(etat==='lecture'){rates=0;contourne=null;compterF(auFil);prevoir()}
 if(etat==='attente')contourner();
 if(ou!=='fil')return;
 if(etat!=='lecture'&&etat!=='attente')sc.respirer(0);
 if(etat==='fin')avance(1e12)
}
/* Le passage suivant, ou celui d'avant. Rien n'attend sous le doigt : si le texte n'est pas encore là, c'est son titre qui arrive, puis ses vers.
   par : 'doigt', 'bouton', ou rien quand le Fil avance de lui-même. */
function filer(n,par=''){
 if(n<0&&rang<1)return auFil?.x&&son.jouer(d,auFil.p.x);
 if(n>0&&auFil)compterF(auFil);
 const y=n<0?passes[rang-1]:passes[rang+1]||(prochain??=tirer());
 if(y===prochain&&y.echec){  // rien d'autre à dire pour l'instant : on reste ici, et l'on cherchera encore au prochain geste
  prochain=null;clearTimeout(elan);elan=0;surEtat(son.etat());return notice(y.echec==='garde'?'Sans Internet : rien d’autre n’est gardé sur l’appareil.':'Le passage suivant n’a pas pu s’ouvrir. Réessaie dans un moment.')
 }
 if(y===prochain){prochain=null;passes.push(y);if(passes.length>PASSES_MAX)passes.shift()}
 if(par==='doigt'&&!memoF().geste){memF.geste=true;ecrire(CLE_FIL,memF)}
 const nuit=echeance;rang=passes.indexOf(y);auFil=y;y.dit=!!par;clearTimeout(elan);elan=-1;son.arreter();  // le passage quitté se tait ; rien ne dit « arrêt » pour autant
 if(ou==='fil'){sc.changer(cleF(y),n,y.c);if(!y.x)passageFil()}  // sinon direF s'en charge, une fois la qaṣîda ouverte
 y.x?direF(y,nuit):y.pret.then(()=>{if(auFil===y)direF(y,nuit)})
}
/* Le passage est là : il se dit, ou il attend que l'on touche si l'on est en pause. */
function direF(y,nuit=0){
 const va=!!elan;elan=0;
 if(ou==='fil'){triFil();if(sc.cle!==cleF(y)){sc.jauger();sc.montrer(cleF(y))}}
 if(!y.x){y.voulu=va;surEtat(son.etat());return passageFil()}
 f=y.x;d=y.d;actif=-2;traversees.clear();son.regler(reglesIci());
 if(va)son.jouer(d,y.p.x);else{son.viser(d,y.p.x);entendu=false}
 if(va&&nuit>Date.now()){son.minuterie((nuit-Date.now())/6e4);echeance=son.heure}  // la minuterie continue de compter d'un passage à l'autre
 if(!passes[rang+1])prochain??=tirer();
 passageFil();mini()
}
/* La fin d'un passage : une respiration, puis le suivant. Écran éteint, il part aussitôt : l'appareil y retient les minuteurs. La minuterie de sommeil reste maîtresse. */
function souffler(){
 if(son.endormi||echeance&&Date.now()>=echeance)return;
 const suite=()=>{if(!elan)return;if(ou==='fil'&&sc?.tenu&&!document.hidden)elan=setTimeout(suite,90);else filer(1)};  // un doigt posé tient la page : le passage attend qu'il se lève
 if(document.hidden){elan=-1;queueMicrotask(suite)}else elan=setTimeout(suite,RESPIRE)
}
/* La voix attend un réseau qui ne vient pas : le Fil continue avec ce qui est gardé, s'il y a quelque chose ; sinon elle attend, comme ailleurs. */
const entierF=y=>!!y?.x&&laF(y.d,y.p.x,y.p.y);
async function contourner(){
 const y=auFil;if(!y?.x||contourne===y||son.etat()!=='attente'||!(cache.coupee||navigator.onLine===false)||entierF(y))return;
 contourne=y;coupeF=Date.now()+3e4;const z=tirer();await z.pret;
 if(auFil!==y||son.etat()!=='attente'||z.echec)return;
 passes.length=rang+1;prochain=z;filer(1);notice('Sans Internet : le Fil continue avec ce qui est gardé sur l’appareil.')
}
/* Le réseau revient : le Fil repart de lui-même s'il devait parler ; en pause, ou arrivé là sans rien demander, il montre le passage et attend. */
addEventListener('online',()=>{coupeF=0;if(ou==='fil'&&auFil?.echec)actes['fil-encore'](!auFil.voulu)});
addEventListener('offline',()=>{if(auFil&&prochain?.x&&!entierF(prochain))prochain=tirer()});  // le suivant, choisi en ligne, n'arriverait pas
/* Le Fil lâche la voix : elle s'arrête, et il ne reste rien à reprendre. */
function laisserFil(){clearTimeout(elan);elan=0;auFil=null;entendu=false;son?.arreter();f=d=null}
/* Une autre voix, pour les mêmes vers ; si elle ne les dit pas d'affilée, le passage à elle qui s'en approche le plus. i : où elle reprend. */
function revoiler(i){
 const p=auFil.p,b=C.boucle(d,p.a,p.b,1,i);garnir(auFil,f,d,b?{...p,x:b.x,y:b.y}:C.extraitA(d,f.parties,i));son.regler({borne:auFil.p.y})
}
/* Revenir du texte au Fil : le vers que l'on entend y retrouve son passage, et la voix ne s'arrête pas. */
function adopter(){
 const p=son?.position(),q=f&&cat.par.get(f.id);if(!p||!q||!entendu||p.d!==d||['vide','fin'].includes(son.etat()))return false;
 const y={q,echec:'',pret:Promise.resolve()};y.c=contexteF(y);garnir(y,f,d,C.extraitA(d,f.parties,p.i));
 rang=Math.max(0,rang);passes[rang]=auFil=y;son.regler(reglesIci());return true
}
function pageFil(connu){
 const p=page(),lance=alancer==='fil';alancer='';if(!auFil)renoncer();
 moteur();
 // Il continue là où il en était ; revenu du texte, il reprend le vers que l'on entend ; sinon il commence. Un autre cheikh choisi entre-temps à l'accueil le fait repartir.
 const neuf=auFil?lance&&!convient(auFil):lance||!connu||!adopter();
 if(prochain&&!convient(prochain))prochain=null;
 if(neuf){auFil=prochain?.x?prochain:tirer();prochain=null;passes=passes.slice(0,rang+1);passes.push(auFil);rang=passes.length-1;if(son.etat()!=='vide')son.arreter();elan=lance?-1:0}
 p.className='turath-qasida qs-scene qs-filant';jauge();
 p.innerHTML=V.defs+V.scene({coins,retour:'#qasaid',ou:'Retour aux qaṣâ’id',titre:'Le Fil',sous:'<span id="qs-fil-sous"></span>',droite:`<span id="qs-fil-tri"></span>${V.bouton('reglages','<b>Aa</b>','qs-rond',V.nomDit('Réglages : texte et minuterie'))}`,bas:V.bordFil()});
 affichage();
 monter({c:auFil.c,libre:()=>false,toucher:()=>actes.lire(),pas:(n,g)=>filer(n,g?'doigt':'bouton'),peut:n=>n>0||rang>0,revenir(){},
  feuille(n){const y=n>0?passes[rang+1]||prochain:passes[rang-1];return y?.q&&!y.echec?{k:cleF(y),c:y.c}:null}});
 ou='fil';actif=-2;sc.montrer(cleF(auFil));triFil();if(!neuf||!auFil.x)passageFil();  // pas avant : la voix que l'on vient d'arrêter parlerait à une scène qui n'est pas là
 if(neuf){const y=auFil;surEtat(son.etat());y.x?direF(y):y.pret.then(()=>{if(auFil===y)direF(y)})}
 else{surEtat(son.etat());if(lance&&!joue()&&!elan)actes.lire()}
}
/* Le cheikh, ou le style, auquel on s'en tient : écrit en haut, et ôté d'un toucher. */
function triFil(){
 const{l,maitre,style}=choixFil(),dit=[maitre&&(P.par(maitre)?.nom||maitre),style!=='tous'&&C.STYLES[style].nom].filter(Boolean).join(' · '),sous=l[0]?.exemple?'Textes et sons d’essai':seulF()?'Sans Internet\u00a0: ce qui est gardé':'D’un passage à l’autre';
 enPlace($('#qs-fil-sous'),sous);$('#qs-fil-tri').innerHTML=dit?V.bouton('fil-tout',`<span>${e(dit)}</span>${V.signe('croix',15)}`,'qs-tri',V.nomDit(`Seulement : ${dit}. Toucher pour tout entendre`)):''
}
/* Passé d'un geste ou d'un bouton, le nouveau passage se dit au lecteur d'écran ; quand le Fil avance seul, rien ne parle par-dessus la récitation. */
const ditF=()=>{const y=auFil;return y?.dit&&y.x?`${y.q.titre}, ${nomMaitre(y.q)}. ${lieuF(y)}`:y?.dit&&y.echec?POURQUOI_VIDE[y.echec][0]:''},lieuF=y=>`Vers ${y.p.a+1}${y.p.b>y.p.a?' à '+(y.p.b+1):''}`;
/* Ce qui entoure le vers : de qui est le passage, où il se trouve, et ce que l'on peut en faire. */
function passageFil(){
 const y=auFil,z=$('#qs-fil-qui');if(!z||!y)return;
 const h=y.q?V.quiFil(y.q,nomMaitre(y.q),y.x?y.d.v:null):'',n=y.x?y.p.b-y.p.a+1:0;
 poser(z,h);
 enPlace($('#qs-ou'),n?`${lieuF(y)} / ${y.x.vers.length}`:'');if($('#qs-segs').childElementCount!==n)$('#qs-segs').innerHTML=V.segments(n);
 $('.qs-bord [data-qs="pas:-1"]').disabled=rang<1;$('.qs-bord [data-qs=entier]').disabled=!y.q;$('.qs-haut [data-qs=reglages]').disabled=!f;outils();dire();
 if(y.x&&f===y.x&&son.position()?.d===y.d)lieuFil();else avance(0)
}
function lieuFil(p=son.position()){
 const y=auFil;if(!y?.x||!p||p.d!==y.d||son.etat()==='fin')return;
 const v=Math.max(y.p.a,Math.min(y.p.b,versIci(p)));
 sc.montrer(v,v>=actif?1:-1);if(v!==actif){actif=v;outils()}
 sc.moments(p.vers===v?C.paroles(p.d,p.i,f.vers):[]);sc.moitie(p.moitie);sc.suivre(p.ms,mem.regles.vitesse,force(d));avance(p.ms)
}
function tempsFil(p){
 if(!auFil?.x||p.d!==auFil.d)return;
 sc.suivre(p.ms,mem.regles.vitesse,force(d));if(performance.now()-dernierTemps>240)avance(p.ms)
}
/* Un trait par vers, qui se remplit : quatre fois par seconde, et par une transformation. */
function avance(ms){
 dernierTemps=performance.now();const b=auFil?.bornes||[];
 [...$('#qs-segs')?.children||[]].forEach((x,i)=>{const k=Math.max(0,Math.min(1,(ms-b[i])/(b[i+1]-b[i])||0)).toFixed(3);if(x.dataset.k!==k){x.dataset.k=k;x.style.setProperty('--k',k)}})
}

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
function feuille(html,titre,de=''){
 if(!boite){
  boite=document.createElement('dialog');boite.className='qs-feuille turath-qasida';document.body.append(boite);
  boite.addEventListener('click',ev=>{const r=boite.getBoundingClientRect();if(ev.target===boite&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
  boite.addEventListener('close',()=>{boite.replaceChildren();const s=apres;apres=null;pasF.rendre();if(s)setTimeout(s)});
  pasF=pasDeFeuille('qasaid',boite)
 }
 boite.setAttribute('aria-label',titre);boite.dataset.de=de;
 const haut=boite.open?boite.scrollTop:0;garderMain(boite,()=>{boite.innerHTML=`<div class="qs-f-tete"><h2>${e(titre)}</h2>${V.bouton('fermer',V.signe('croix',21),'qs-rond',V.nomDit('Fermer'))}</div>${html}`});
 if(!boite.open){boite.showModal();pasF.prendre()}
 boite.scrollTop=haut
}
function fermer(suite){apres=suite||null;if(boite?.open)boite.close();else if(suite){apres=null;suite()}}
function reglages(){
 if(!f)return;
 const r=mem.regles,rg=!auFil&&C.rangDans(cat.par.get(f.id)),g=rg&&C.GENRES[rg.r.genre],a=k=>f.vers.some(v=>v[k]),bas=(k,t,s,oui)=>`<label class="qs-choix"><span><strong>${t}</strong>${s?`<small>${s}</small>`:''}</span><input type="checkbox" role="switch" data-qr="${k}"${oui?' checked':''}></label>`;
 feuille(`<div class="qs-choix"><span><strong>Taille du texte</strong><small id="qs-taille">${taille()}</small></span><span class="qs-pas">${V.bouton('taille:-2','A−','qs-rond',V.nomDit('Texte plus petit'))}${V.bouton('taille:2','A+','qs-rond',V.nomDit('Texte plus grand'))}</span></div>
 ${a(2)?bas('phon','Phonétique','',r.phon!==false):''}${a(3)?bas('trad','Traduction française','',r.trad!==false):''}${a(4)?bas('wolof','Wolof','',r.wolof!==false):''}
 ${f.voix.some(v=>C.deplier(v).reprises)?bas('sans','Sauter les reprises','Quand le groupe reprend le vers, n’écouter que la première fois.',r.sans===true):''}
 ${rg?bas('enchaine','Enchaîner',`À la fin, ${g.un==='partie'?'la partie suivante':'le poème suivant'} commence, avec la même voix.`,r.enchaine!==false):''}
 ${minuteries()}`,'Réglages de lecture')
}
let nuit=0;
const resteNuit=()=>son?.heure?Math.max(1,Math.ceil((son.heure-Date.now())/6e4)):0;
function minuteries(seule=false){
 const reste=resteNuit();
 return `<fieldset class="qs-minutes"${seule?' aria-label="Minuterie de sommeil"':''}>${seule?'':`<legend>${V.signe('lune',18)} Minuterie de sommeil</legend>`}<div>${[0,15,30,45,60].map(m=>V.bouton('minuterie:'+m,m?m+' min':'Non','',V.enfonce(m?reste&&m===nuit:!reste))).join('')}</div><small>${reste?`La récitation s’arrêtera dans ${reste} min, à la fin d’un vers.`:'La récitation s’arrête d’elle-même, à la fin d’un vers.'}</small></fieldset>`
}
function passage(i){
 const l=[...d.premiers.keys()].sort((a,b)=>a-b),b=son.regles.boucle,fin=Math.min(l.at(-1),b?b.b:i+1),o=(x,s)=>`<option value="${x}"${x===s?' selected':''}>${x+1}</option>`;
 feuille(`<p>Pour apprendre : le passage se répète sans coupure, puis la récitation continue.</p><div class="qs-bornes"><label>Du vers<select id="qs-de">${l.map(x=>o(x,b?b.a:i)).join('')}</select></label><label>au vers<select id="qs-a">${l.map(x=>o(x,fin)).join('')}</select></label><label>Combien de fois<select id="qs-nf">${[3,5,10,20].map(n=>`<option>${n}</option>`).join('')}<option value="0">Sans fin</option></select></label></div>
 ${V.bouton('boucler',`${V.signe('boucle',19)} Répéter ce passage`,'qs-or')}${b?V.bouton('deboucler','Arrêter la répétition','qs-lien'):''}`,'Répéter un passage')
}
const confirmer=(titre,texte,op,oui,non='Non, garder')=>feuille(`<p>${texte}</p>${V.bouton(op,oui,'qs-or')}${V.bouton('fermer',non,'qs-lien')}`,titre);

/* ---- Le petit lecteur, sur les autres écrans ---- */
let ditMini='';
function mini(){
 inviter();
 let z=$('#qs-mini');const {p}=ecran(),dedans=p==='qasaid'&&['lecture','scene','voix','fil'].includes(ou);  // ces écrans montrent toujours celle que l'on écoute
 const montre=f&&son&&entendu&&(son.etat()!=='vide'||elan)&&!dedans&&ACCOMPAGNE.includes(p);
 if(!montre){if(z?.firstChild)z.replaceChildren();ditMini='';return}
 if(!z){z=document.createElement('div');z.id='qs-mini';z.className='turath-qasida';document.body.append(z)}
 const v=versIci(),marche=joue()||!!elan,k=[f.id,v,marche,d.id,!!auFil].join();if(k===ditMini)return;ditMini=k;
 z.innerHTML=`<a href="${auFil?LE_FIL:'#qasaid/'+e(f.id)}">${V.tuile('<path class="qs-trait" d="M11.500 20.500v3M14.500 18.500v7M17.500 15.500v13M20.500 18v8M23.500 13.500v17M26.500 17v10M29.500 18.500v7M32.500 20.500v3"/>')}<span><strong>${e(f.titre)}</strong><small>${auFil?'Le Fil · ':''}${e(lieuDit(v,auFil||C.recueilDe(cat.par.get(f.id))?'':d.nom))}</small></span></a>${V.bouton('lire',`<i>${V.signe(marche?'pause':'jouer',19)}</i>`,'qs-petit',V.nomDit(marche?'Mettre en pause':'Écouter'))}${V.bouton('taire',V.signe('croix',18),'qs-rond',V.nomDit('Fermer le lecteur'))}`
}

/* ---- Ce qui a bougé dans le cache ---- */
let prevu=0,ditPoche='';
function rafraichir(){
 if(!prevu)prevu=setTimeout(()=>{
  prevu=0;
  if(son)prevenir();if(auFil){prevoir();contourner()}
  if(cache.pleine&&!plein)notice('Plus de place sur l’appareil : ce que tu écoutes n’est pas gardé.');plein=cache.pleine;
  if(ou==='lecture'){etatsVers();const x=$('.qs-poche'),h=V.poche(f,cache.etat(nomDe(f,d.v),d));if(x&&h!==ditPoche){const main=x===document.activeElement;ditPoche=h;x.outerHTML=h;if(main)$('.qs-poche').focus({preventScroll:true})}dire()}
  else if(sc){if(cache.coupee&&son.etat()==='attente')sc.eveiller();dire()}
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
 if(auFil)return filer(n);
 const i=voisinIci(n),rg=i<0&&n>0&&!relais?laSuite():null;if(!rg)return aller(i);
 if(joue())relayer(rg);else if(ou==='lecture'||sc)actes.partie(rg.apres.id)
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
 neuves(){vue.neuves=!vue.neuves;corps()},
 parues(){vue={maitre:'',style:'tous',mots:'',gardees:false,favoris:false,neuves:true,champ:false};partir('qasaid')},  // depuis l'accueil de l'application
 tout(){vue={maitre:'',style:'tous',mots:'',gardees:false,favoris:false,neuves:false,champ:false};accueil();$('[data-qs="style:tous"]').focus({preventScroll:true})},
 lancer(id){
  // Le son se prépare dans le geste même ; le lecteur s'ouvre, et la récitation part dès que le texte et ses repères sont là.
  moteur().amorcer();alancer=id;partir('qasaid/'+id)
 },
 /* De l'accueil de l'application, droit dans la lecture immersive, au vers où l'on en est. */
 plonger(id){moteur().amorcer();alancer=id;partir('qasaid/'+id+'/scene')},
 /* La qaṣîda voisine, dans son recueil : avec la même voix, et sans s'arrêter si l'on écoutait. */
 /* Elle prend la place de celle que l'on quitte : la flèche du haut ramène toujours au recueil, à la ligne quittée. */
 partie(id){souhait={pour:id,id:d.id,nom:d.nom,style:d.style,de:sc?f.id:''};if(joue())alancer=id;partir('qasaid/'+id+(sc?'/scene':''),true)},
 'encore-liste'(){const t=tranche,n=t?.fait;suiteListe();t?.z.children[n]?.querySelector('a[href]')?.focus({preventScroll:true})},
 lire(){
  if(elan)return renoncer();  // le Fil allait repartir tout seul : il attend
  if(auFil&&(auFil.echec||!auFil.x))return auFil.echec?actes['fil-encore']():(elan=-1,surEtat(son.etat()));
  if(auFil&&son.etat()==='fin')return filer(1);
  if(!f)return;renoncer();if(!joue())suivre(true);son.basculer()
 },
 /* Le Fil part dans le geste même, comme une qaṣîda que l'on lance. */
 fil(){moteur().amorcer();alancer='fil'},
 'fil-encore'(muet){coupeF=0;const y=tirer();passes[rang]=auFil=y;elan=muet?0:-1;if(ou==='fil'){sc.changer(cleF(y),1,y.c);passageFil()}surEtat(son.etat());y.pret.then(()=>{if(auFil===y)direF(y)})},
 'fil-tout'(){vue.maitre='';vue.style='tous';passes.length=rang+1;prochain=joue()?tirer():null;triFil();sc.tendre();$('.qs-haut [data-qs=reglages]').focus({preventScroll:true})},
 /* Du passage à la qaṣîda entière : le texte s'ouvre au vers que l'on entend, et la voix continue sans s'arrêter. Entre deux passages, elle reprend au vers qui suit. */
 entier(){
  const y=auFil,fini=son.etat()==='fin'&&!!elan;if(!y?.q)return;
  if(!y.x){laisserFil();return actes.lancer(y.q.id)}
  clearTimeout(elan);elan=0;auFil=null;son.regler(reglesIci());if(fini)son.reprendre();partir('qasaid/'+f.id)
 },
 battre(){actes.lire()},pas(n){ou==='fil'?filer(+n,'bouton'):sc?pasScene(+n):pas(+n)},
 vers(i){if(!d.premiers.has(+i))return notice(MUET);renoncer();const p=son.position();suivi=true;$('#qs-retour').hidden=true;son.jouer(d,p&&p.d===d&&p.vers===+i?C.passage(d,p.i)[0]:C.depart(d,+i))},
 retour(){suivre(true)},recommencer(){renoncer();son.jouer(d,0)},
 fois(){
  if(son.regles.boucle)son.regler({boucle:null});
  else{mem.regles.fois=C.FOIS[(C.FOIS.indexOf(mem.regles.fois)+1)%C.FOIS.length];retenir();son.regler({fois:mem.regles.fois})}
  dire()
 },
 vitesse(){const l=C.VITESSES;mem.regles.vitesse=l[(l.indexOf(mem.regles.vitesse)+1)%l.length];retenir();son.vitesse(mem.regles.vitesse);chiffres()},
 bascule(s){const l=f.voix.filter(v=>v.style===s),der=dernieres.get(f.id+'/'+s),i=versIci();changerVoix((l.find(v=>v.id===der)||l.find(v=>etatDe(v).etat==='prete')||l[0]).id);const dit=`${C.STYLES[s].nom} · ${d.nom}`;i<0||d.premiers.has(i)?murmurer(dit):notice(`${dit} : cette voix ne récite pas le vers ${i+1}.`)},
 garder(){const s=mem.q[f.id]??={};if(s.garde)delete s.garde;else s.garde=true;retenir();const b=$('[data-qs=garder]');if(sc)outils();else{b.setAttribute('aria-pressed',String(!!s.garde));b.innerHTML=V.signe(s.garde?'marque':'garde',22)}notice(s.garde?'Gardée dans Favoris et notes.':'Retirée des favoris.')},
 marquer(i){i=i===''?versVu():+i;if(i<0)return;const s=mem.q[f.id]??={},l=new Set(s.marques||[]);l.has(i)?l.delete(i):l.add(i);if(l.size)s.marques=[...l].sort((a,b)=>a-b);else delete s.marques;retenir();if(sc)return outils();$('#qs-v'+(i+1)).classList.toggle('qs-marque',l.has(i));const b=$(`[data-qs="marquer:${i}"]`);if(b){b.setAttribute('aria-pressed',String(l.has(i)));b.innerHTML=V.signe(l.has(i)?'marque':'garde',20)}},
 partager(i){
  i=i===''?versVu():+i;const v=f.vers[i];if(!v)return;const texte=[...v.filter(Boolean),'',`${f.titre} · ${nomMaitre(f)} · vers ${i+1}`].join('\n');
  if(typeof Cartes==='object')return Cartes.ouvrir({...Cartes.vers(v,f,nomMaitre(f)),credit:v[3]&&f.source.traduction?'Traduction : '+court(f.source.traduction,90):''},{texte,titre:f.titre});
  partager(texte,f.titre)
 },
 reglages,passage(i){passage(+i)},fermer(){fermer()},
 taille(n){mem.regles.taille=Math.max(20,Math.min(44,taille()+ +n));retenir();affichage();$('#qs-taille').textContent=mem.regles.taille;centrer(true)},
 minuterie(m){nuit=+m;son.minuterie(nuit);echeance=son.heure;dire();sc?outils():0;boite.dataset.de==='nuit'?fermer(()=>murmurer(nuit?`La récitation s’arrêtera dans ${nuit} min, à la fin d’un vers.`:'Minuterie arrêtée.')):reglages()},
 nuit(){feuille(minuteries(true),'Minuterie de sommeil','nuit')},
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
const venues=new Map,accueils=h=>['#qasaid',LE_FIL].includes(h)||/^#qasaid\/(cheikh|recueil)\//.test(h);  // l'accueil, un cheikh, un recueil, Le Fil : d'où l'on ouvre une qaṣîda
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
  // Du plein écran, elle ramène au texte ; et celui d'une partie que l'écoute a traversée montre, en y revenant, celle que l'on entend.
  if(a.matches('.qs-haut>a.qs-rond')){ev.preventDefault();de&&(de===h||accueils(de)&&accueils(h)||sc&&traversees.has(de.slice(8)))?history.back():partir(h.slice(1),true);return}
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
document.addEventListener('click',ev=>{
 if(ev.target.id==='qs-curseur'||!ev.target.closest?.('.qs-fine'))return;
 const c=$('#qs-curseur'),r=c.getBoundingClientRect(),bout=11*r.width/c.offsetWidth;  // la moitié du bouton rond, de chaque côté
 c.value=Math.max(0,Math.min(1,(ev.clientX-r.left-bout)/(r.width-2*bout)))*c.max;c.dispatchEvent(new Event('change',{bubbles:true}))
});
for(const ev of ['pointerup','pointercancel','touchend','focusout'])document.addEventListener(ev,a=>{if(glisse&&a.target.id==='qs-curseur')setTimeout(()=>{if(glisse){glisse=false;const b=$('#qs-bulle');if(b)b.hidden=true;instant()}},80)});
/* Au clavier, la barre de lecture avance de vers en vers, et s'arrête au dernier. */
document.addEventListener('keydown',ev=>{
 if(ev.target.id!=='qs-curseur')return;const n={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[ev.key];
 if(n){ev.preventDefault();aller(voisinIci(n))}
});

/* ---- Les adresses : #qasaid, #qasaid/<id>[/<vers>|/voix|/scene], #qasaid/fil, #qasaid/recueil/<recueil>, #qasaid/cache, #qasaid/essai, #qasaid/cheikh/<maître> ---- */
const inconnue=(dit='Cette qaṣîda n’est pas, ou plus, publiée.',titre='Qaṣîda introuvable',geste='')=>{page().className='t-page turath-qasida';page().innerHTML=V.defs+V.entete('#qasaid','Retour aux qaṣâ’id',titre,'','')+`<div class="qs-rien"><p>${dit}</p>${geste}<a class="qs-lien" href="#qasaid">Voir toutes les qaṣâ’id</a></div>`};
async function ouvrir(id,suite,n){
 await debut();if(n!==tour)return;
 let q=cat.par.get(id);
 if(!q){await actualiser(true);q=cat.par.get(id)}
 // Publiée d'ici à l'instant, elle n'est pas encore sur le site des voix.
 const arrive=!q&&present('atelier')&&await Atelier.arrive(id);
 if(n!==tour)return;if(!q)return arrive?inconnue('Encore quelques minutes, et elle est là.','Elle arrive',V.bouton('encore','Réessayer','qs-lien')):inconnue();
 const g=fiches.get(id);let x=g?.sha===q.fiche.sha256?g.f:null;
 const scene=suite==='scene';
 if(!x){
  page().innerHTML=V.defs+(scene?V.ciel(coins):'')+V.entete('#qasaid','Retour aux qaṣâ’id',q.titre,e(nomMaitre(q)),'')+`<div class="qs-rien qs-charge" role="status">${V.badge(1)}<p>Ouverture du texte et de ses repères…</p></div>`;
  try{x=await prendre(q)}
  catch(err){
   if(n!==tour)return;
   $('.qs-charge').outerHTML=`<div class="qs-rien">${V.signe('nuage',44)}<p><strong>${err.message==='réseau'?'Il faut Internet pour ouvrir cette qaṣîda la première fois.':'Cette qaṣîda n’a pas pu s’ouvrir.'}</strong></p><p>${err.message==='réseau'?'Ensuite, son texte et les vers écoutés restent sur l’appareil.':'Réessaie dans un moment.'}</p>${scene?V.bouton('encore',`${V.signe('recommencer',19)} Réessayer`,'qs-or'):V.bouton('encore','Réessayer','qs-lien')}</div>`;return
  }
  if(n!==tour)return
 }
 await cache.pret;if(n!==tour)return;
 choisir(x);ouverte(x.id);const lance=alancer===id&&!joue();alancer='';
 if(suite==='voix')return pageVoix();
 // Écoutée jusqu'au bout, du texte ou de ce qu'en dit cette voix : elle recommence du début.
 const la=ici(id).vers;if(lance&&(la>=x.vers.length-1||la>=0&&C.voisin(d,C.depart(d,la),1)<0))son.viser(d,0);
 if(scene){pageScene();if(lance)son.reprendre();return}
 const un=/^\d+$/.test(suite||'');lecture(un?+suite-1:-1);
 // Le numéro du vers ne sert qu'à arriver : gardé dans l'adresse, il ramènerait à ce vers à chaque retour.
 if(un)adresse(id);
 if(lance)son.reprendre()
}
actes.controle=op=>QasaidControle.agir(op);
actes.encore=()=>{const {id,suite}=ecran();if(alancer===id)moteur().amorcer();ouvrir(id,suite[1],++tour)};
addEventListener('online',()=>{if($('.qs-rien>[data-qs=encore]'))actes.encore()});  // le réseau revient : le texte qui manquait s'ouvre de lui-même
function mount(p,id){
 const n=++tour;sc?.fermer();sc=null;if(p!=='qasaid'||id!=='essai')QasaidControle.quitter();if(p!=='qasaid'||id!==alancer)alancer='';  // partie ailleurs avant que le texte arrive : rien ne se lance
 if(p!=='qasaid'){ou='';depart=null;if(son&&!ACCOMPAGNE.includes(p))fermerSon();mini();veiller();return}
 ou='';const connu=venues.has(history.state?.pas);arriver();
 page().className=ecran().suite[1]==='scene'||id==='fil'?'turath-qasida qs-scene':'t-page turath-qasida';jauge();
 if(connu&&f&&id!==f.id&&traversees.has(id)){adresse(f.id,suffixe(ecran().suite[1]));id=f.id}
 // La liste gardée se relit en quelques millièmes de seconde : l'écran attend qu'elle soit là plutôt que de se dire vide.
 if(pret)entrer(id,n,connu);else debut().then(()=>{if(n===tour)entrer(id,n,connu)})
 mini();veiller()
}
function entrer(id,n,connu){
 const suite=ecran().suite;
 if(!id||id==='cheikh'){if(id&&suite[1])vue={...vue,maitre:decodeURIComponent(suite[1]),mots:'',gardees:false,favoris:false,neuves:false};ou='accueil';accueil()}
 else if(id==='cache')pageCache();
 else if(id==='fil')pageFil(connu);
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
 dire:x=>{const n=Object.keys(C.memoire(x).q).length;return n?`Qaṣâ’id : ta place dans ${V.pl(n,'qaṣîda','qaṣâ’id')}`:''},
 rendre(x){
  mem=C.reunir(mem,x);retenir();if(pret)noterIci();else oublier(CLE_ICI);
  if(son){son.vitesse(mem.regles.vitesse);son.regler({fois:reglesIci().fois,sans:mem.regles.sans===true})}
  if(f&&!joue()&&!elan){const x=f;f=null;entendu=false;choisir(x)}  // la place et la voix rendues, dès maintenant
 }
};
/* Sur l'accueil de l'application : la qaṣîda commencée, au vers où l'on en est, ou la porte du Fil. La carte suit la récitation pendant qu'on l'écoute.
   La liste se relit après le premier écran : avant qu'elle soit là, on se fie à ce qui a été noté. Si rien ne l'est alors que des places sont retenues (une mise à jour,
   une sauvegarde rendue), elle se relit tout de suite, une seule fois, et la carte se dessine ensuite. */
const mot=(s,n=120)=>typeof s==='string'?s.slice(0,n):'';
function invite(){
 const x=lire(CLE_ICI,null),bon=x&&typeof x==='object'&&typeof x.id==='string'&&/^[a-z0-9-]{2,60}$/.test(x.id)&&typeof x.titre==='string'&&Number.isInteger(x.n)&&x.n>0;
 if(!pret&&x===null&&Object.values(mem.q).some(s=>s.quand)){debut().then(inviter);return null}
 const q=pret?derniere():bon&&ici(x.id).quand?{id:x.id,titre:mot(x.titre),vers:x.n,maitre:mot(x.maitre)}:null;
 if(q){
  const v=Math.max(0,Math.min(ici(q.id).vers??0,q.vers-1)),ar=bon&&x.id===q.id&&x.v===v&&Array.isArray(x.ar)?x.ar.slice(0,2).map(s=>mot(s,400)):[];
  return{id:q.id,titre:q.titre,maitre:q.maitre,nom:q.maitre?nomMaitre(q):'',n:q.vers,v,ar,joue:f?.id===q.id&&!auFil&&joue()}
 }
 if(pret)return publiees();
 return x&&Number.isInteger(x.combien)&&x.combien>0&&Array.isArray(x.maitres)?{combien:x.combien,maitres:x.maitres.slice(0,4).map(m=>mot(m))}:null
}
function inviter(){const z=$('#qs-reprise'),x=z&&invite();if(!z)return;z.hidden=!x;poser(z,x?V.invitation({...x,neuves:Object.keys(neuves).length},coins):'')}
const reprise=()=>'<section class="turath-qasida" id="qs-reprise" aria-label="Qaṣâ’id des Cheikhs" hidden></section>';
ajouter('qasaid',{nom:'Qaṣâ’id des Cheikhs',onglet:'patrimoine',page:()=>'<section class="t-page turath-qasida" id="qs-page"></section>',mount,cherche,carnet,garde,reprise});
return{publiees:maitre=>vraies().filter(q=>q.maitre===maitre)}
})();
