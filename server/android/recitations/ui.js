/* Récitations pour tous : l'espace où l'administrateur ajoute un récitant, donne ses enregistrements, écoute les coupes douteuses et publie. La clé est celle de l'atelier.
   coeur.js décide ; envoi.js envoie et reçoit, même quand on est ailleurs dans l'application ; ici, on montre et l'on fait entendre. */
const Recitations=(inscrire=>{
'use strict';
const C=RecitationsCoeur,S=PatrimoineScenes,{signe,poser}=Oeuvres;
/* Lu au moment de s'en servir : à la première visite, les textes peuvent ne pas être arrivés. */
const nomDe=s=>QuranData.surahs[s-1].name,comptes=()=>QuranData.surahs.map(s=>s.count);
const DEPOT='@@CORAN@@',CLES='@@CLES@@',RYTHME=45e3,HEURE=36e5,PAR=40,EXTRAIT=2500;
const G={agir:AtelierMagasin.ouvrir('turath-recitations-1',['envois','sons','recitants'])};
const MANIERES={'':'Murattal',mujawwad:'Mujawwad',enseignement:'Pour apprendre',enfant:'Voix d’enfant'},LECTURES={h:'Hafs',w:'Warsh'};
/* ligne : ce que le dépôt contient ; locaux : les récitants créés ici, avant leur première sourate en ligne ; ouverte : la clé écrit dans ce dépôt, on l'a essayé ; fermee : elle n'y écrit pas. saisie : ce que l'on est en train d'écrire. arme : le geste qui attend un second toucher.
   coupe : celle que l'on juge, avec la place essayée ; faites : celles que l'on vient de juger, pour y revenir. */
let pres=null,lue=false,panne=null,tourne=false,fermee=false,ouverte=localStorage.getItem('recitations-ouvertes')==='1',ligne=[],suite=[],prevu=0,pause=0,saisie={},arme='',coupe=null,faites=[],joue='';
const locaux=new Map();
const D=AtelierDepot.creer(Atelier.cle,{base:DEPOT,attendre:ms=>{pause=Date.now()+ms;dessiner()},dit:{403:'Ta clé ne permet pas d’écrire dans le dépôt des récitations.',404:'Le dépôt des récitations ne répond pas à ta clé.'}});
const E=RecitationsEnvoi({D,G,empreinte:AtelierEmpreinte,change:(x,peu)=>peu?avancee(x):dessiner()});
const ici=()=>ecran().p==='recitations',pret=Atelier.pret;

/* ---- Petites briques ---- */

const bouton=(op,dit,classe='')=>`<button type="button" data-rt="${e(op)}"${classe?` class="${classe}"`:''}>${dit}</button>`,lien=(ou,dit,classe='')=>`<a href="#recitations${ou}"${classe?` class="${classe}"`:''}>${dit}</a>`;
const combien=(n,s,p=s+'s')=>n+' '+(n>1?p:s),phrase=s=>s?s[0].toUpperCase()+s.slice(1)+(/[.?!…»]$/.test(s)?'':'.'):'';
const poids=n=>n>=1e9?(n/1e9).toFixed(1).replace('.',',')+' Go':Math.max(1,Math.round(n/1e6))+' Mo';
const entete=(titre,cible,dit)=>`<header class="oe-entete"><a href="#${cible}" aria-label="${dit}">${signe('retour')}</a><h1 dir="auto">${titre}</h1></header>`;
const grande=(ruban,titre,dit,geste='')=>`<div class="oe-carte at-suite">${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div><small class="oe-ruban">${ruban}</small><h2 dir="auto">${titre}</h2>${dit}${geste}</div>`;
const nommer=l=>l.length>3?`${nomDe(l[0])} … ${nomDe(l.at(-1))} (${combien(l.length,'sourate')})`:l.map(s=>nomDe(s)).join(', '),titre=x=>x.sourates?.length?nommer(x.sourates):x.nom||'Enregistrement';
const manieres=r=>[LECTURES[r.lecture],MANIERES[r.maniere]].filter(Boolean).join(' · '),tarde=x=>x.etape==='attente'&&Date.now()-x.le>HEURE;
/* Ce qui ne se défait pas se demande au même endroit : le premier toucher arme le bouton, le second agit. */
const sur=(op,dit,oui,classe='at-discret')=>bouton((arme===op?'oui!':'arme!')+op,arme===op?oui:dit,classe);

/* ---- Les récitants ---- */

function gens(){
 const m=new Map(),de=(id,r)=>{if(!m.has(id))m.set(id,{id,r:C.fiche(r),v:null,l:[]});return m.get(id)};
 for(const v of ligne)de(v.id,v).v=v;for(const [id,r] of locaux)de(id,r);
 for(const x of E.tous()){const id=x.geste!=='photo'?x.voix:x.voix.startsWith('t-')?x.voix.slice(2):'';if(x.recitant||m.has(id))de(id,x.recitant).l.push(x)}
 return m
}
const entiere=(v,s)=>(v?.sourates?.[s]?.[2]||0)>=QuranData.surahs[s-1].count,faitesDe=g=>g.v?Object.keys(g.v.sourates).filter(s=>entiere(g.v,+s)).length:0;
function bilan(l){
 const b={coupes:0,ecouter:[],prete:[],refusee:[],file:[],envoi:[],attente:[],publication:[]};
 for(const x of l){const k=C.etat(x);if(k==='ecouter')b.coupes+=C.restent(x.r,x).length;b[k].push(x)}
 b.route=[...b.envoi,...b.file,...b.attente,...b.publication];return b
}

/* ---- Ce qui se passe, écran ouvert ou non ---- */

const lire=()=>pres??=(async()=>{await E.charger();for(const {id,r} of await G.agir('recitants','getAll'))locaux.set(id,r)})();
const ouvrir=v=>{ouverte=v;v?localStorage.setItem('recitations-ouvertes','1'):localStorage.removeItem('recitations-ouvertes')};
async function tenter(f){try{await f();panne=null;fermee=false}catch(err){if([403,404].includes(err.code)){fermee=true;ouvrir(false)}else panne=err}finally{pause=0;dessiner();veiller()}}
const bloquee=()=>fermee||panne?.code===401;
function pousser(){if(!pret()||bloquee())return;const l=tenter(()=>E.avancer());veiller();return l}
/* L'atelier a-t-il répondu ? neuf : relire aussi ce qui est en ligne. */
async function tourner(neuf){
 if(!pret()||tourne||bloquee())return;tourne=true;let dites=[];
 await tenter(async()=>{
  if(!ouverte){await D.deposer(new Blob(['TURÂTH']));ouvrir(true)}
  dites=await E.suivre();ligne=await E.enLigne(neuf||dites.some(([,k])=>k==='publiee'));
  for(const v of ligne)if(locaux.delete(v.id))await G.agir('recitants','delete',v.id)
 });
 tourne=false;lue=true;
 const de=k=>dites.filter(x=>x[1]===k).map(x=>x[0]),ph=de('publiee').filter(x=>x.geste==='photo'),p=de('publiee').filter(x=>x.geste==='publier'),r=de('rendue'),l=[];
 const paquet=de('publiee').find(x=>x.geste==='couper'),rates=dites.flatMap(x=>x[2]||[]);
 if(paquet)l.push(`L’atelier a ouvert ${C.dossierDrive(paquet.lien||'')?'le dossier':'le ZIP'} : ses sourates se découpent, quelques-unes à la fois.${rates.length?` ${rates.length>1?rates.length+' fichiers ne s’ouvrent pas':'Un fichier ne s’ouvre pas'} : ${rates.slice(0,4).map(z=>z[0]).join(', ')}${rates.length>4?'…':''}.`:''}`);
 for(const x of ph)if(!x.octets||x.apercu)posees.set(x.voix,x.apercu||'');
 if(ph.length)l.push(ph.length>1?`${ph.length} photos sont à jour : chacun les verra d’ici quelques minutes.`:`${ph[0].nom} : ${ph[0].octets?'elle arrive chez tous d’ici quelques minutes.':'elle est retirée.'}`);
 if(p.length)l.push(p.length>1?`${combien(p.length,'envoi publié','envois publiés')} : ils arrivent chez tous d’ici quelques minutes.`:`${titre(p[0])}, par ${p[0].recitant.nom}, arrive chez tous d’ici quelques minutes.`);
 if(r.length&&!ici())l.push(r.length>1?`${combien(r.length,'enregistrement découpé','enregistrements découpés')} : il reste à écouter.`:`${titre(r[0])} : c’est découpé, il reste à écouter.`);
 if(l.length)notice(l.join(' '))
}
async function demarrer(){await lire();dessiner();if(E.attendent().length)pousser();await tourner(true)}
const enRoute=()=>E.tous().some(x=>x.etape==='attente');
function reprendre(reveil){if(document.hidden||!pret()||!pres)return;if(E.attendent().length)pousser();if(enRoute()||reveil&&ici())tourner(false)}
setInterval(()=>reprendre(false),RYTHME);addEventListener('online',()=>reprendre(true));document.addEventListener('visibilitychange',()=>{reprendre(true);veiller()});
addEventListener('turath-atelier',()=>{panne=null;fermee=false;ouvrir(false);if(ici()){montrer();if(pret())demarrer().catch(faute)}});
if(pret())setTimeout(()=>lire().then(()=>{if(E.tous().length)return demarrer()}).catch(()=>{}),6000);
/* L'écran reste allumé pendant un envoi : éteint, le téléphone le couperait. */
let verrou=null,allume=false;
async function veiller(){
 const v=!document.hidden&&ici()&&E.tous().some(x=>x.etape==='envoi')&&!panne;if(v===allume)return;allume=v;
 try{if(window.TurathKamil)window.TurathKamil.postMessage(JSON.stringify({i:0,op:'ecran',veille:v}));else if(v)verrou=await navigator.wakeLock?.request('screen');else{verrou?.release();verrou=null}}catch{}
}

/* ---- L'écran ---- */

function montrer(){
 const z=$('#rt-page');if(!z)return;
 if(!pret())return poser(z,Atelier.sansCle({titre:'Récitations pour tous',retour:'quran/collection',vers:'Retour aux récitants',dit:'<p>Donne les enregistrements d’un récitant\u00a0: l’atelier les découpe verset par verset. Tu écoutes, tu publies, et sa voix est chez tous ceux qui ont TURÂTH.</p>'}));
 if(suite[0]==='nouveau')return poser(z,nouveau());
 if(suite[0]==='photos')return poser(z,photos());
 const g=suite[0]&&gens().get(suite[0]);if(suite[0]&&!g&&lue)suite=[];
 poser(z,g?suite[1]==='ecoute'?ecoute(g):un(g):suite[0]?entete('Récitations pour tous','recitations','Retour')+'<div class="oe-carte at-suite" aria-busy="true"></div>':tous())
}
/* Le bouton que l'on vient de toucher le reste quand l'écran se redessine. */
function redire(){
 const z=$('#rt-page'),de=b=>b.dataset.rt?.replace(/^(arme|oui)!/,'')||b.getAttribute('href')||b.parentElement.id,a=document.activeElement,sur=z?.contains(a)&&a.matches('button,a,summary')&&de(a);
 montrer();if(sur&&!z.contains(document.activeElement))[...z.querySelectorAll('[data-rt],a,summary')].find(b=>de(b)===sur)?.focus({preventScroll:true})
}
const dessiner=()=>{clearTimeout(prevu);prevu=setTimeout(redire,30)};
const avance=x=>x.total?Math.min(99,Math.round(x.fait/x.total*100)):0;
const barre=(x,dit)=>`<div class="at-avance" data-suivi="${e(x.id)}"><p><span>${dit}</span><b>${avance(x)} %</b></p><progress max="100" value="${avance(x)}" aria-label="${dit}"></progress></div>`;
function avancee(x){for(const z of document.querySelectorAll(`#rt-page [data-suivi="${x.id}"]`)){z.querySelector('progress').value=avance(x);z.querySelector('b').textContent=avance(x)+' %'}}
/* Ce qui empêche d'avancer, et le geste qui le répare. */
function alerte(){
 if(fermee)return `<section class="oe-bloc oe-appel"><h2>Ta clé n’ouvre pas encore les récitations</h2><ul class="at-pas"><li>Sur GitHub, ouvre ta clé <strong>TURATH atelier</strong>, puis «\u00a0Edit\u00a0».</li><li>Sous «\u00a0Repository access\u00a0», coche aussi <strong>turath-coran-audio</strong>.</li><li>Tout en bas, touche «\u00a0Update\u00a0». La clé ne change pas.</li></ul><a class="at-faire" href="${CLES}" target="_blank" rel="noopener noreferrer">Ouvrir mes clés sur GitHub</a>${bouton('reessayer','C’est fait')}</section>`;
 if(panne)return `<div class="oe-bloc oe-appel" role="status"><p>${e(phrase(C.mots(panne)))}</p>${panne.code===401?bouton('changer-cle','Mettre une nouvelle clé'):bouton('reessayer','Réessayer')}</div>`;
 return pause>Date.now()?`<div class="oe-bloc oe-appel" role="status"><p>GitHub demande de patienter ${combien(Math.ceil((pause-Date.now())/6e4),'minute')}. L’envoi reprendra tout seul.</p></div>`:''
}
/* La seule carte à lire en arrivant : l'étape qui attend la personne, ou ce que fait l'atelier. */
function prochaine(l,g){
 const b=bilan(l),x=b.envoi[0]||b.file[0],qui=l=>g?'':` par ${e(l[0].recitant?.nom||l[0].voix)}`;
 if(b.ecouter.length)return grande('À écouter',combien(b.coupes,'coupe'),`<p>L’atelier a découpé ${combien(b.ecouter.length,'enregistrement')}${qui(b.ecouter)}. Écoute les endroits où il hésite\u00a0: quelques secondes chacun.</p>`,lien(`/${e((g||{id:b.ecouter[0].voix}).id)}/ecoute`,'Écouter'));
 if(b.prete.length)return grande('Prêt',e(b.prete.length>1?combien(b.prete.length,'enregistrement'):titre(b.prete[0])),`<p>Tout est écouté${qui(b.prete)}. Il ne reste qu’à publier.</p>`,bouton('publier'+(g?':'+g.id:''),'Publier pour tous'));
 if(x)return grande('En route',e(titre(x)),`<p>${x.lien?'L’atelier ira le chercher lui-même.':'Laisse l’application ouverte jusqu’à la fin de l’envoi.'}${b.file.length+b.envoi.length>1?' Encore '+(b.file.length+b.envoi.length-1)+' ensuite.':''}</p>`,x.lien?'':barre(x,'Envoi'));
 if(b.publication.length)return grande(b.publication.some(x=>x.geste!=='retirer')?'Mise en ligne':'Retrait',e(b.publication.length>1?combien(b.publication.length,'envoi'):titre(b.publication[0])),'<p>L’atelier travaille. Tu peux fermer l’application.</p>',b.publication.some(tarde)?rappeler:'');
 if(b.attente.length)return grande('À l’atelier',combien(b.attente.length,'enregistrement'),`<p>Il reconnaît les sourates et les découpe verset par verset\u00a0: quelques minutes chacune. Tu peux fermer l’application.</p>`,b.attente.some(tarde)?rappeler:'');
 return ''
}
const rappeler=bouton('appeler','Rappeler l’atelier');
const puces=l=>{const b=bilan(l);return [b.coupes&&combien(b.coupes,'coupe')+' à écouter',b.prete.length&&combien(b.prete.length,'prêt'),b.refusee.length&&b.refusee.length+' à revoir',b.route.length&&b.route.length+' en route'].filter(Boolean).map(s=>`<span>${s}</span>`).join('')};
function tous(){
 const l=[...gens().values()].sort((a,b)=>!!b.l.length-!!a.l.length||a.r.nom.localeCompare(b.r.nom,'fr')),octets=ligne.reduce((n,v)=>n+Object.values(v.sourates).reduce((n,s)=>n+s[1],0),0);
 const tete=entete('Récitations pour tous','quran/collection','Retour aux récitants');if(!lue&&!l.length&&!panne)return tete+'<div class="oe-carte at-suite" aria-busy="true"></div>';
 return tete+alerte()+(prochaine(E.tous())||(l.length?'':grande('Pour tous','Ajoute un récitant','<p>Un seul fichier par sourate suffit\u00a0: l’atelier la découpe en versets, et chacun peut l’écouter dans Lire, Écoute & Trajet et Apprentissage.</p>',lien('/nouveau','Ajouter un récitant'))))+
  (l.length?`<header class="oe-liste"><strong>Récitants · ${l.length}</strong>${lien('/nouveau','Ajouter')}</header><div class="rt-gens">${l.map(g=>`<a class="oe-oeuvre rt-qui" href="#recitations/${e(g.id)}"><span class="rt-nom">${visage(C.deVoix(g.id),g.r)}<span><strong dir="auto">${e(g.r.nom)}</strong><small>${e(manieres(g.r))}</small></span></span><progress max="114" value="${faitesDe(g)}" aria-hidden="true"></progress><small>${faitesDe(g)===114?'Le Coran entier est en ligne':combien(faitesDe(g),'sourate')+' en ligne sur 114'}</small>${g.l.length?`<p class="rt-puces">${puces(g.l)}</p>`:''}</a>`).join('')}</div>`:'')+
  `<a class="oe-bloc rt-vers" href="#recitations/photos"><span class="rt-trois" aria-hidden="true">${personnes().slice(0,3).map(p=>visage(p.id,p.r)).join('')}</span><span><strong>Photos des récitants</strong><small>Mets un visage sur chaque voix</small></span><b aria-hidden="true">›</b></a>`+
  `<p class="oe-suite">${octets?poids(octets)+' en ligne. ':''}Ta clé est celle de ${`<a href="#atelier">l’atelier des qaṣâ’id</a>`}.</p>`
}
/* Les champs d'un récitant, à la création ou plus tard. */
function champs(r,neuf){
 const c=(k,dit,plus='')=>`<label>${dit}<input id="rt-${k}" data-champ="${k}" maxlength="${{nom:80,court:30,ar:30}[k]||200}" value="${e(r[k]||'')}" ${plus}></label>`,puce=(k,l)=>`<div class="rt-choix" role="group">${Object.entries(l).map(([v,t])=>`<button type="button" data-rt="mettre:${k}:${v}" aria-pressed="${(r[k]||'')===v}">${t}</button>`).join('')}</div>`;
 return c('nom','Son nom','autocomplete="off" placeholder="Ibrahim Diallo"')+c('court','Son nom court, si le premier est long','autocomplete="off"')+c('ar','Son nom en arabe, pour son médaillon, si tu le connais','autocomplete="off" dir="auto" lang="ar"')+(neuf?`<p class="rt-champ">Lecture</p>${puce('lecture',LECTURES)}`:'')+`<p class="rt-champ">Manière de réciter</p>${puce('maniere',MANIERES)}`+
  c('source','D’où viennent les enregistrements ?')+c('accord','Qui a donné son accord ?')
}
const nouveau=()=>entete('Nouveau récitant','recitations','Retour')+`<section class="oe-bloc rt-fiche"><p>Une fois suffit\u00a0: toutes ses sourates porteront ces indications.</p>${champs(saisie,true)}<p class="oe-alerte" id="rt-faute" role="alert"${saisie.faute?'':' hidden'}>${e(saisie.faute||'')}</p>${bouton('creer','Continuer','at-faire')}</section>`;
/* ---- Un visage pour chaque voix ---- */

/* posees : les photos que l'on vient de publier, avant que le site ne les serve. */
const posees=new Map(),enPhoto=id=>E.tous().find(x=>x.geste==='photo'&&x.voix===id);
function vue(id){const x=enPhoto(id);return x?x.octets?x.apercu:'':posees.has(id)?posees.get(id):Recitants.photo(id)}
const visage=(id,r)=>RecitantsFeuille.medaillon(id,{nom:r.nom,court:r.court,ar:r.ar,photo:vue(id)});
/* Une photo vaut pour la personne. On garde l'adresse sous laquelle elle est déjà en ligne ; sinon, celle de sa première voix. */
function personnes(){
 const m=new Map(),de=(id,r)=>{if(!m.has(r.nom))m.set(r.nom,{id:/\/photos\/(.+)-[0-9a-f]{8}\.jpg$/.exec(Recitants.photo(id))?.[1]||id,r})};
 for(const v of Recitants.toutes())de(v.id,v);for(const g of gens().values())de(C.deVoix(g.id),g.r);
 return [...m.values()].sort((a,b)=>a.r.nom.localeCompare(b.r.nom,'fr'))
}
function gestesPhoto(id,r){
 const x=enPhoto(id),la=!!vue(id),pour=`<span class="rt-cache"> la photo : ${e(r.nom)}</span>`;
 return `${x?`<small>${x.etape==='refusee'?e(phrase(x.raison)):x.octets?'En route':'Retrait en route'}</small>`:''}<span class="rt-gestes">${bouton('photo:'+id,(la?'Changer':'Choisir')+pour)}${la?sur('sans-photo:'+id,'Retirer'+pour,'Oui, retirer'+pour):''}</span>`
}
function photos(){
 const l=personnes(),n=l.filter(p=>vue(p.id)).length;
 return entete('Photos des récitants','recitations','Retour')+alerte()+`<section class="oe-bloc"><p>Une photo aide à reconnaître une voix, dans la liste et sur le grand écran. Sans photo, le nom calligraphié prend sa place.${n?` ${combien(n,'photo')} sur ${l.length}.`:''}</p>
  <ul class="rt-visages">${l.map(p=>`<li>${visage(p.id,p.r)}<div><strong dir="auto">${e(p.r.nom)}</strong>${gestesPhoto(p.id,p.r)}</div></li>`).join('')}</ul></section>`
}
/* Le carré que l'on garde : on glisse la photo, on l'agrandit, avec un doigt, deux, la souris ou les flèches. Elle part petite, et rien de ce que l'appareil y avait noté (le lieu, la date) ne la suit. */
const COTE=400,PESE=9e4;
const cadreF=Object.assign(document.createElement('dialog'),{id:'rt-cadre',className:'rc-feuille oe-zone rt-cadre'});cadreF.setAttribute('aria-label','Cadrer la photo');document.body.append(cadreF);
const pasC=pasDeFeuille('photo',cadreF);let toile=null,cadrage=null;
const ouvrirImage=f=>new Promise((ok,non)=>{const u=URL.createObjectURL(f),im=new Image,fin=()=>URL.revokeObjectURL(u);im.onload=()=>{fin();Math.min(im.naturalWidth,im.naturalHeight)<120?non(Error('Cette photo est trop petite : choisis-en une plus grande.')):ok(im)};im.onerror=()=>{fin();non(Error('Cette photo ne s’ouvre pas : choisis un JPEG ou un PNG.'))};im.src=u});
function dessinerPhoto(){
 const {im}=toile,q=C.cadre(im.naturalWidth,im.naturalHeight,toile),x=cadreF.querySelector('canvas').getContext('2d');Object.assign(toile,{x:q.x,y:q.y,c:q.c});
 x.fillStyle='#fff';x.fillRect(0,0,COTE,COTE);x.imageSmoothingQuality='high';x.drawImage(im,q.gx,q.gy,q.c,q.c,0,0,COTE,COTE);cadreF.querySelector('input').value=toile.z
}
const bouger=(dx,dy)=>{toile.x-=dx*toile.c/toile.im.naturalWidth;toile.y-=dy*toile.c/toile.im.naturalHeight;dessinerPhoto()},agrandir=z=>{toile.z=Math.min(4,Math.max(1,z));dessinerPhoto()};
const lireUrl=b=>new Promise((ok,non)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=non;r.readAsDataURL(b)});
/* Rend {blob, apercu} ; null si l'on renonce. */
async function cadrer(f,nom){
 toile={im:await ouvrirImage(f),x:.5,y:.4,z:1,doigts:new Map()};
 cadreF.innerHTML=`<div class="rc-titre"><h2 dir="auto">${e(nom)}</h2><button type="button" class="rc-fin" data-cadre="non" aria-label="Fermer">${signe('fermer')}</button></div>
  <canvas width="${COTE}" height="${COTE}" tabindex="0" role="img" aria-label="La photo dans son rond. Les flèches la déplacent."></canvas>
  <label>Agrandir<input type="range" min="1" max="4" step="0.02"></label><p>Glisse la photo pour placer le visage au milieu. Elle sera visible de tous.</p><button type="button" class="at-faire" data-cadre="oui">Garder cette photo</button>`;
 dessinerPhoto();cadreF.showModal();pasC.prendre();
 const oui=await new Promise(ok=>{cadrage=ok}),z=cadreF.querySelector('canvas');let b=null;
 if(oui)for(let q=.88;!b||b.size>PESE&&q>.4;q-=.12)b=await new Promise(ok=>z.toBlob(ok,'image/jpeg',q));
 cadreF.replaceChildren();toile=null;return b&&{blob:b,apercu:await lireUrl(b)}
}
const finCadre=oui=>{const f=cadrage;cadrage=null;f?.(oui);if(cadreF.open)cadreF.close()};
cadreF.addEventListener('close',()=>{finCadre(false);pasC.rendre()});
cadreF.addEventListener('click',ev=>{const b=ev.target.closest('[data-cadre]');if(b)finCadre(b.dataset.cadre==='oui')});
cadreF.addEventListener('input',ev=>{if(ev.target.type==='range')agrandir(+ev.target.value)});
cadreF.addEventListener('keydown',ev=>{const p=ev.target.matches('canvas')&&{ArrowLeft:[.05,0],ArrowRight:[-.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[ev.key];if(p){ev.preventDefault();bouger(-p[0],-p[1])}});
cadreF.addEventListener('pointerdown',ev=>{if(!ev.target.matches('canvas'))return;toile.doigts.set(ev.pointerId,[ev.clientX,ev.clientY]);try{ev.target.setPointerCapture(ev.pointerId)}catch{}});
cadreF.addEventListener('pointermove',ev=>{
 const d=toile?.doigts,a=d?.get(ev.pointerId);if(!a)return;const p=[ev.clientX,ev.clientY],l=cadreF.querySelector('canvas').clientWidth,autre=[...d].find(([k])=>k!==ev.pointerId)?.[1],loin=q=>Math.hypot(q[0]-autre[0],q[1]-autre[1])||1;
 d.set(ev.pointerId,p);if(autre)return agrandir(toile.z*loin(p)/loin(a));bouger((p[0]-a[0])/l,(p[1]-a[1])/l)
});
for(const n of ['pointerup','pointercancel'])cadreF.addEventListener(n,ev=>toile?.doigts.delete(ev.pointerId));
const image=Object.assign(document.createElement('input'),{type:'file',id:'rt-image',hidden:true,accept:'image/jpeg,image/png,image/webp'});let pourQui=null;document.body.append(image);
image.addEventListener('change',async()=>{
 const f=image.files[0],p=pourQui;image.value='';if(!f||!p)return;
 try{const b=await cadrer(f,p.r.nom);if(!b)return;await E.photo(p.id,p.r.court||p.r.nom,b.blob,b.apercu);montrer();notice('La photo part : elle sera chez tous dans quelques minutes.');await pousser()}catch(err){faute(err)}
});
const deQui=id=>personnes().find(p=>p.id===id)||{id,r:gens().get(id.replace(/^t-/,''))?.r||{nom:Recitants.nom(id)}};

const ETATS={ligne:'en ligne',partie:'incomplète',ecouter:'à écouter',prete:'prête à publier',route:'en route',refusee:'à revoir','':'pas encore'};
function un(g){
 const b=bilan(g.l),carte=C.carte(g.v,g.l,comptes()),n=faitesDe(g),incompletes=carte.filter(c=>c.etat==='partie');
 const aRemplacer=g.l.flatMap(({r})=>[...Object.entries(r?.autres||{}).map(([s,o])=>[`${s} · ${nomDe(+s)}`,`Ce fichier contient en fait la sourate ${o}, ${nomDe(o)}`]),...(r?.refus||[])]);
 const envoi=(x,dit,gestes='')=>`<li><span><strong dir="auto">${e(titre(x))}</strong>${dit?`<small>${dit}</small>`:''}</span>${gestes}</li>`;
 return entete(e(g.r.nom),'recitations','Retour aux récitants')+alerte()+prochaine(g.l,g)+
  `<section class="oe-bloc"><div class="rt-un">${visage(C.deVoix(g.id),g.r)}<div><strong>Sa photo</strong>${gestesPhoto(C.deVoix(g.id),g.r)}</div></div></section>`+
  (aRemplacer.length?`<section class="oe-bloc" id="rt-remplacer"><h2>À remplacer</h2><p>${aRemplacer.length>1?'Ces enregistrements sont laissés':'Cet enregistrement est laissé'} de côté\u00a0: le reste n’attend pas.</p><ul class="rt-envois">${aRemplacer.map(([quoi,dit])=>`<li><span><strong dir="auto">${e(quoi)}</strong><small>${e(phrase(dit))}</small></span></li>`).join('')}</ul></section>`:'')+
  (b.refusee.length?`<section class="oe-bloc"><h2>À revoir</h2><ul class="rt-envois">${b.refusee.map(x=>envoi(x,e(phrase(x.raison)),`<div>${bouton('renvoyer:'+x.id,'Renvoyer')}${sur('effacer:'+x.id,'Effacer','Oui, effacer')}</div>`)).join('')}</ul></section>`:'')+
  `<section class="oe-bloc rt-ajout"><h2>Ajouter des sourates</h2><p>Un fichier par sourate, un seul pour plusieurs, ou un par verset (036001.mp3)\u00a0: l’atelier reconnaît ce qui est récité.</p>
   ${bouton('choisir:'+g.id,'Choisir les enregistrements','at-faire')}
   <details id="rt-adresse"><summary><span>Ou donner une adresse<small>L’atelier va les chercher lui-même, sans passer par ton téléphone</small></span></summary>
    <label>Adresse d’une sourate, de leur dossier, ou d’un ZIP<textarea id="rt-lien" data-champ="lien" rows="2" maxlength="8000" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="…/036.mp3">${e(saisie.lien||'')}</textarea></label>${dossier(g)}
    <p class="rt-lu">Tout le Coran d’un récitant\u00a0: un dossier partagé, un fichier par sourate (001, 002…), ou un ZIP. Si tu as les sourates entières, donne-les\u00a0: l’atelier y coupe chaque verset à sa place. Sur Google Drive\u00a0: «\u00a0Partager\u00a0», puis «\u00a0Tous les utilisateurs disposant du lien\u00a0».</p>
    <p class="oe-alerte" id="rt-faute" role="alert"${saisie.faute?'':' hidden'}>${e(saisie.faute||'')}</p>${bouton('lier:'+g.id,'Faire découper','at-faire')}</details></section>`+
  `<section class="oe-bloc"><h2>Ses sourates</h2><p>${n===114?'Le Coran entier est en ligne.':`${combien(n,'sourate')} en ligne sur 114.`}${incompletes.length?` ${incompletes.length>1?'Il manque des versets à':'Il manque '+combien(incompletes[0].sur-incompletes[0].la,'verset')+' à'} ${e(nommer(incompletes.map(c=>c.sourate)))}\u00a0: donne un autre enregistrement, et elle sera proposée à tous.`:''}</p>
   <ol class="rt-carte">${carte.map(c=>`<li${c.etat?` data-etat="${c.etat}"`:''} aria-label="${c.sourate}, ${e(nomDe(c.sourate))} : ${ETATS[c.etat]}">${c.sourate}</li>`).join('')}</ol><p class="rt-legende">${[...new Set(carte.map(c=>c.etat).filter(Boolean))].map(k=>`<span data-etat="${k}">${ETATS[k]}</span>`).join('')}</p></section>`+
  (b.route.length||b.ecouter.length+b.prete.length>1?`<details class="oe-bloc" id="rt-suivi"><summary><span>Ce qui est en cours<small>${combien(b.route.length+b.ecouter.length+b.prete.length,'enregistrement')}</small></span></summary><ul class="rt-envois">${[...b.ecouter,...b.prete,...b.route].slice(0,PAR).map(x=>{const k=C.etat(x);return envoi(x,{ecouter:k==='ecouter'&&combien(C.restent(x.r,x).length,'coupe')+' à écouter',prete:'Prêt à publier',file:'Attend son tour',envoi:'Envoi en cours',attente:x.cours?'L’atelier le découpe':'Attend l’atelier',publication:x.geste==='retirer'?'Retrait en cours':'Mise en ligne'}[k],k==='publication'?'':`<div>${sur('effacer:'+x.id,'Renoncer','Oui, renoncer')}</div>`)}).join('')}</ul></details>`:'')+
  `<details class="oe-bloc rt-fiche" id="rt-fiche"><summary><span>Sa fiche<small>${e(manieres(g.r))}</small></span></summary>${champs({...g.r,...saisie.fiche},false)}${bouton('corriger:'+g.id,'Enregistrer','at-faire')}</details>`+
  (g.v?`<details class="oe-bloc" id="rt-retrait"><summary><span>Retirer de la publication</span></summary><label>Quelles sourates ?<input id="rt-oter" data-champ="oter" inputmode="numeric" placeholder="Toutes, ou 1-20, 36, 67" value="${e(saisie.oter||'')}"></label>${sur('retirer:'+g.id,'Retirer','Oui, retirer pour tout le monde','rt-retirer')}</details>`:locaux.has(g.id)&&g.l.every(x=>C.etat(x)==='refusee')?`<p class="oe-suite">${sur('oublier:'+g.id,'Effacer ce récitant','Oui, l’effacer')}</p>`:'')
}
const dossier=g=>{const d=C.liens(saisie.lien||''),dit=saisie.lesquelles?.trim(),n=d.dossier||d.partage||d.paquet&&dit?voulues(g).length:0;
 if(d.paquet)return `<label>Si c’est un ZIP, quelles sourates ?<input id="rt-lesquelles" data-champ="lesquelles" inputmode="text" placeholder="Toutes, ou 1-20, 36, 67" value="${e(saisie.lesquelles||'')}"></label><p class="rt-lu">${!dit?'D’un ZIP, l’atelier prendra tout ; un seul enregistrement, il le découpera.':n?`D’un ZIP, l’atelier prendra ${n>1?'ces '+n+' sourates':'cette sourate'}, si ${n>1?'elles y sont':'elle y est'}.`:'Écris les numéros ainsi\u00a0: 1-20, 36, 67.'}</p>`;
 return d.dossier||d.partage?`<label>Quelles sourates ?<input id="rt-lesquelles" data-champ="lesquelles" placeholder="Celles qui manquent, ou 1-20, 36, 67" value="${e(saisie.lesquelles||'')}"></label><p class="rt-lu">${d.dossier?`Les sourates y sont rangées par numéro\u00a0: ${combien(n,'sourate')} à découper.`:n===114?'L’atelier ouvrira ce dossier et y prendra chaque sourate.':`L’atelier y prendra ${n>1?'ces '+n+' sourates':'cette sourate'}, si ${n>1?'elles y sont':'elle y est'}.`}</p>`:''};
/* D'un dossier, ce que l'on a demandé ; sinon tout ce qui n'est ni en ligne ni en route. */
function voulues(g){
 const l=saisie.lesquelles?.trim()?C.sourates(saisie.lesquelles):null;if(saisie.lesquelles?.trim()&&!l)return [];
 const la=new Set(g.l.filter(x=>C.etat(x)!=='refusee').flatMap(x=>x.sourates||[]));return l||Array.from({length:114},(_,i)=>i+1).filter(s=>!entiere(g.v,s)&&!la.has(s))
}

/* ---- Écouter les coupes ---- */

const textes=new Map();
/* Les mots au bord de la coupe, dans la lecture du récitant. */
function mots(lecture,k,fin){
 const [s,a]=C.numeros(k),cle=lecture+s,t=textes.get(cle);
 if(t===undefined){textes.set(cle,null);Apprendre.sourate(lecture,s).then(v=>textes.set(cle,v)).catch(()=>textes.set(cle,[])).finally(dessiner)}
 const l=t?.[a-1]?.t.split(/\s+/)||[];return fin?(l.length>4?'… ':'')+l.slice(-4).join(' '):l.slice(0,4).join(' ')+(l.length>4?' …':'')
}
const POURQUOI={enchaine:'Il enchaîne ces deux versets sans reprendre son souffle.',incertain:'La coupe est peut-être un peu plus tôt, ou un peu plus tard.',faible:'L’atelier a mal entendu ce passage.',absent:'L’atelier n’a pas entendu ce verset.',temoin:'Ici, rien n’est douteux\u00a0: une seule coupe à entendre, pour vérifier.'};
const aJuger=g=>bilan(g.l).ecouter.sort((x,y)=>(x.sourates[0]||0)-(y.sourates[0]||0)||x.le-y.le).flatMap(x=>C.restent(x.r,x).map(c=>({x,c})));
function ecoute(g){
 const l=aJuger(g),b=bilan(g.l),retour=entete('Écouter les coupes','recitations/'+e(g.id),'Retour à ce récitant');
 if(!l.length){coupe=null;return retour+(b.prete.length?grande('C’est fait','Tout est écouté',`<p>${e(b.prete.length>1?combien(b.prete.length,'enregistrement')+' à publier':titre(b.prete[0]))}, par ${e(g.r.nom)}.</p>`,bouton('publier:'+g.id,'Publier pour tous')):grande('C’est fait','Rien à écouter',`<p>L’atelier préviendra ici quand il aura découpé autre chose.</p>`,lien('/'+e(g.id),'Revenir')))}
 const {x,c}=l[0];if(coupe?.id!==x.id||coupe.cle!==c.cle)coupe={id:x.id,cle:c.cle,c,x,place:[c.fin,c.debut],entendue:false};
 const n=faites.filter(f=>f.g===g.id).length,k=c.avant||c.apres,[s]=C.numeros(k),bord=(cote,k,dit)=>k?`<div class="rt-bord" data-cote="${cote}"${joue===cote?' data-joue':''}><small>${dit} ${C.numeros(k)[1]}</small><p class="rt-ar" lang="ar" dir="rtl">${e(mots(g.r.lecture,k,cote==='avant'))}</p></div>`:'';
 return retour+`<section class="rt-ecoute"><p class="rt-ou"><strong>${e(nomDe(s))}</strong><span>${n+1} sur ${n+l.length}</span></p><progress max="${n+l.length}" value="${n}" aria-hidden="true"></progress>
  <p class="rt-pourquoi">${POURQUOI[c.doute]||''}</p><div class="rt-bords">${bord('avant',c.avant,'Fin du verset')}${c.avant&&c.apres?'<i class="rt-fil" aria-hidden="true"></i>':''}${bord('apres',c.apres,'Début du verset')}</div>
  <button type="button" class="rt-jouer" data-rt="jouer" aria-pressed="${!!joue}">${signe(joue?'pause':'jouer')}<span>${coupe.entendue?'Réécouter':'Écouter'}</span></button>
  <p class="rt-question">${c.avant&&c.apres?'Chaque verset est-il entier, sans un mot de l’autre ?':'Le verset est-il entier, sans rien de plus ?'}</p>
  <div class="rt-rep">${bouton('avant','Couper plus tôt')}${bouton('apres','Couper plus tard')}</div><button type="button" class="at-faire" data-rt="bon"${coupe.entendue?'':' disabled'}>C’est bon</button>
  <details id="rt-fin"><summary>Autre chose</summary><div class="rt-rep">${bouton('peu:-1','− 0,2 seconde')}${bouton('peu:1','+ 0,2 seconde')}</div>${c.muet?sur('absent:'+c.muet,`Il n’a pas dit le verset ${C.numeros(c.muet)[1]}`,'Oui, ce verset n’y est pas','rt-large'):''}${faites.length?bouton('revenir','Revenir à la coupe précédente','rt-large'):''}</details></section>`
}
let ctx=null,tour=0,noeuds=[];const sons=new Map();
/* Un son ouvert pèse douze mégaoctets par minute : on n'en garde que trois. Certains téléphones laissent au début les 1105 échantillons que l'encodeur ajoute (69 ms) : il est alors plus long que prévu, et l'on en tient compte. */
const RETARD=1105/16;
function taire(){tour++;for(const s of noeuds)try{s.stop()}catch{}noeuds=[];if(joue){joue='';dessiner()}}
addEventListener('turath-son',ev=>{if(ev.detail!=='recitations')taire()});
async function tampon(sha){
 if(!sons.has(sha)){if(sons.size>2)sons.delete(sons.keys().next().value);sons.set(sha,D.prendre(sha).then(b=>b.arrayBuffer()).then(b=>new Promise((ok,non)=>ctx.decodeAudioData(b,ok,non))));sons.get(sha).catch(()=>sons.delete(sha))}
 return sons.get(sha)
}
/* La fin de l'un, un temps, puis le début de l'autre : l'oreille entend aussitôt un mot de trop, ou qui manque. */
async function jouer(){
 taire();dispatchEvent(new CustomEvent('turath-son',{detail:'recitations'}));
 const moi=tour,q=coupe,{c,x}=q,[fin,debut]=q.place;ctx??=new (window.AudioContext||window.webkitAudioContext)();try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}await ctx.resume();
 const l=[c.avant&&['avant',C.morceau(x.r,Math.max(0,fin-EXTRAIT),fin)],c.apres&&['apres',C.morceau(x.r,debut,debut+EXTRAIT)]].filter(p=>p&&p[1]);if(!l.length)throw Error('Cet endroit est hors de l’extrait\u00a0: reviens en arrière.');
 const b=await Promise.all(l.map(([,m])=>tampon(m.sha)));if(moi!==tour)return;
 let t=ctx.currentTime+.06;const quand=(s,f)=>setTimeout(()=>{if(moi===tour)f()},Math.max(0,(s-ctx.currentTime)*1000));
 l.forEach(([cote,m],i)=>{
  const s=ctx.createBufferSource(),trop=b[i].duration*1000-m.entier;s.buffer=b[i];s.connect(ctx.destination);s.start(t,(m.de+(trop>25?Math.min(trop,RETARD):0))/1000,m.duree/1000);noeuds.push(s);
  quand(t,()=>{joue=cote;q.entendue=i===l.length-1;dessiner()});t+=m.duree/1000+.5
 });
 quand(t-.5,()=>{joue='';dessiner()})
}

/* ---- Les gestes ---- */

const gestes={
 photo(b,id){pourQui=deQui(id);image.click()},
 async 'sans-photo'(b,id){const {r}=deQui(id);await E.photo(id,r.court||r.nom,null);montrer();return pousser()},
 choisir(b,id){pour=id;choix.click()},
 async reessayer(){panne=null;fermee=false;dessiner();await Promise.all([pousser(),tourner(true)])},'changer-cle':()=>Atelier.changerCle(),
 async appeler(){await D.appeler();notice('L’atelier est rappelé : laisse-lui quelques minutes.')},
 mettre(b,k,v){if(suite[0]==='nouveau')saisie[k]=v;else saisie.fiche={...saisie.fiche,[k]:v};montrer()},
 async creer(){
  const r=C.fiche(saisie),m=C.manques({...saisie,...r});
  if(m.length){saisie.faute={nom:'Il manque son nom.',lecture:'Choisis la lecture : Hafs ou Warsh.',source:'Dis d’où viennent les enregistrements.',accord:'Dis qui a donné son accord.',maniere:'Choisis sa manière de réciter.'}[m[0]];montrer();($('#rt-'+m[0])||$(`#rt-page [data-rt^="mettre:${m[0]}"]`))?.focus();return}
  const meme=C.adresse(r,()=>false);if(gens().has(meme)){saisie={};notice('Ce récitant existe déjà\u00a0: le voici.');location.hash='recitations/'+meme;return}
  const id=C.adresse(r,x=>['nouveau','photos'].includes(x)||gens().has(x));locaux.set(id,r);try{await G.agir('recitants','put',{id,r},id)}catch(err){locaux.delete(id);throw err}saisie={};location.hash='recitations/'+id
 },
 async lier(b,id){
  const g=gens().get(id),d=C.liens(saisie.lien||''),veut=d.dossier||d.partage||d.paquet&&saisie.lesquelles?.trim()?voulues(g):null,l=d.dossier?d.liens.filter(x=>veut.includes(x.sourate)):veut&&!veut.length?[]:d.liens;
  saisie.faute=/^https:\/\/drive\.google\.com\//.test(d.mauvais)?'Dans Google Drive, ouvre le dossier, touche «\u00a0Partager\u00a0», puis copie son lien.':d.mauvais?'Une adresse commence par « https » et ne contient pas d’espace.':!d.liens.length?'Colle l’adresse d’une sourate.':!l.length?saisie.lesquelles?.trim()&&!C.sourates(saisie.lesquelles)?'Écris les numéros ainsi : 1-20, 36, 67.':'Tout ce dossier est déjà en ligne ou en route.':'';
  if(saisie.faute)return montrer();
  await E.ajouter(id,g.r,l.map(x=>({lien:x.lien,sourate:x.sourate,nom:x.sourate?nomDe(x.sourate):C.nommer(x.lien),...((d.partage||d.paquet)&&veut&&veut.length<114?{sourates:veut}:{})})));
  saisie={};notice((l.every(x=>x.sourate)?combien(l.length,'sourate')+' à découper':l.length>1?`${l.length} enregistrements à aller chercher`:'Un enregistrement à aller chercher')+' : l’atelier s’en occupe.');montrer();scrollTo(0,0);return pousser()
 },
 async renvoyer(b,id){await E.renvoyer(id);return pousser()},async effacer(b,id){await E.renoncer(id)},
 async oublier(b,id){for(const x of gens().get(id)?.l||[])await E.renoncer(x.id);locaux.delete(id);await G.agir('recitants','delete',id);location.hash='recitations'},
 async publier(b,id){
  const l=E.tous().filter(x=>(!id||x.voix===id)&&C.etat(x)==='prete'),mal=await E.publier(l.map(x=>x.id));
  if(mal.length)notice(titre(mal[0])+' : un verset n’aurait plus de durée. Sa coupe est à refaire.');faites=[];if(suite[1]==='ecoute'&&!mal.length)location.hash='recitations/'+suite[0];return pousser()
 },
 async corriger(b,id){const g=gens().get(id),r=C.fiche({...g.r,...saisie.fiche}),m=C.manques(r);if(m.length)return notice('Il manque son nom, la source ou l’accord.');saisie={};if(g.v)await E.corriger(id,r);if(locaux.has(id)){locaux.set(id,r);await G.agir('recitants','put',{id,r},id)}notice('C’est enregistré.');montrer();return pousser()},
 async retirer(b,id){const g=gens().get(id),l=C.sourates(saisie.oter||'');if(!l)return notice('Écris les numéros ainsi : 1-20, 36, 67.');await E.retirer(id,g.r,saisie.oter?.trim()?l:[]);saisie={};montrer();return pousser()},
 jouer(){return joue?taire():jouer()},
 avant(){return essayer(C.deplacer(coupe.c,coupe.place,-1))},apres(){return essayer(C.deplacer(coupe.c,coupe.place,1))},peu(b,s){return essayer(C.deplacer(coupe.c,coupe.place,+s,true))},
 async bon(){const q=coupe;taire();faites.push({g:suite[0],id:q.id,cle:q.cle});await E.juger(q.id,q.cle,q.place);montrer();if(coupe)return jouer()},
 async absent(b,...k){taire();await E.absent(coupe.id,k.join(':'));montrer();if(coupe)return jouer()},
 async revenir(){const f=faites.pop();taire();if(f&&E.de(f.id)){await E.revoir(f.id,[f.cle]);montrer()}}
};
function essayer(place){coupe.place=place;coupe.entendue=false;return jouer()}
const faute=err=>notice(phrase(C.mots(err)));
let desarme=0;
document.addEventListener('click',ev=>{
 const b=ev.target.closest('#rt-page [data-rt]');if(!b||b.ariaBusy==='true')return;
 const arme_=/^arme!(.*)$/s.exec(b.dataset.rt)?.[1];clearTimeout(desarme);
 if(arme_){arme=arme_;montrer();desarme=setTimeout(()=>{arme='';dessiner()},6000);return}
 arme='';const [op,...x]=b.dataset.rt.replace(/^oui!/,'').split(':');
 b.ariaBusy='true';Promise.resolve().then(()=>gestes[op](b,...x)).catch(faute).finally(()=>{b.ariaBusy=null;dessiner()})
});
document.addEventListener('input',ev=>{
 const z=ev.target,k=z.dataset?.champ;if(!k||!z.closest('#rt-page'))return;
 if(z.closest('#rt-fiche'))saisie.fiche={...saisie.fiche,[k]:z.value};else saisie[k]=z.value;saisie.faute='';
 if(['lien','lesquelles'].includes(k))montrer();else if($('#rt-faute'))$('#rt-faute').hidden=true
});
/* Le choix des fichiers se fait hors de la page, qui se redessine pendant qu'on les cherche. */
const choix=Object.assign(document.createElement('input'),{type:'file',id:'rt-fichiers',multiple:true,hidden:true,accept:'audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.zip'});let pour='';document.body.append(choix);
choix.addEventListener('change',async()=>{
 const l=[...choix.files].sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true})),g=gens().get(pour);choix.value='';if(!l.length||!g)return;
 try{
  const {versets,autres}=C.trier(l.map(f=>f.name)),un=versets.length<2,sources=(un?l:autres.map(i=>l[i])).map(f=>({blob:f,nom:f.name}));
  if(!un){notice(`${versets.length} versets à rassembler…`);sources.push({blob:await OeuvresZip.emballer(versets.map(([i,nom])=>[nom,l[i]])),nom:versets.length+' versets'})}
  await E.ajouter(g.id,g.r,sources);montrer();scrollTo(0,0);await pousser()
 }catch(err){faute(err)}
});
addEventListener('hashchange',()=>{if(joue&&!ici())taire()});
function mount(p){
 veiller();if(p==='quran'&&ecran().suite[0]==='collection'&&pret())Recitants.actualiser(true);      // qui publie voit la liste telle qu'elle est en ligne
 if(p!=='recitations')return;
 const avant=suite.join('/');suite=ecran().suite.filter(Boolean);if(suite.join('/')!==avant){saisie={};faites=[];coupe=null;arme='';taire()}
 montrer();if(pret())demarrer().catch(err=>{panne=err;dessiner()})
}
inscrire('recitations',{nom:'Récitations pour tous',onglet:'quran',page:()=>'<section id="rt-page" class="t-page oe-zone"></section>',mount});
/* Sur la page des récitants : en haut pour qui a la clé, une ligne discrète en bas pour les autres. */
const porte=haut=>haut!==pret()?'':haut?utility('recitations','audio','Récitations pour tous','Ajoute un récitant, écoute les coupes, publie'):`<p class="oe-atelier-lien">${discreetLink('recitations','Publier un récitant pour tous')}</p>`;
return {porte}
})(ajouter);
