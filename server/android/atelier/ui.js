/* L'atelier : l'espace de qui publie pour tous. Chaque œuvre y montre la seule chose qu'il lui reste à faire, et la carte du haut dit par laquelle commencer.
   coeur.js décide ; envoi.js envoie et reçoit, même quand on est ailleurs dans l'application ; ici, on montre. Sans clé, l'écran explique comment en avoir une, et rien ne part. */
const Atelier=(inscrire=>{
'use strict';
const A=AtelierCoeur,G=AtelierMagasin,M=OeuvresMagasin,S=PatrimoineScenes,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES),{signe,poser,temps,liberer,neuf,image}=Oeuvres;
const NOUVELLE='@@NOUVELLE@@',PAR=30,DAVANCE=3,RYTHME=45e3,HEURE=36e5;
const ROUTE=['envoi','caler','publier','retirer','rendue'];
const GROUPES=[['a-ecouter','À écouter'],['refusee','À revoir'],['a-publier','Prêtes à publier','Prête à publier'],['route','En route'],['a-envoyer','À envoyer'],['sans-son','Enregistrement à joindre'],['publiee','En ligne']];
const FORMES={kurel:'Kurel · Groupe',rajass:'Rajass · Solo'};
const EN_ROUTE={publier:'Mise en ligne',retirer:'Retrait',rendue:'Calée'},LENT='C’est plus long que d’habitude.';
/* la : chaque œuvre, en résumé. seule : celle que montre l'écran, ou ''. cherchee : celle que l'on est allé lire dans le magasin. suivie : celle que l'on est parti écouter. plus : les listes dépliées.
   projet : ce que la feuille ouverte va envoyer ou publier ; pour : les œuvres dont elle parle ; dits : ce que l'on y a répondu, gardé si on la referme. serie : combien d'œuvres partent à la suite. */
const la=new Map(),plus=new Set(),dits=new Map(),confies=new Set();      // confies : les enregistrements lourds reçus depuis l'ouverture
let pres,lecture,lue=false,panne=null,tourne=false,prevu=0,enMain,seule='',cherchee='',suivie='',projet=[],pour=[],parVoix=false,serie=0,pause=0;

const pret=()=>localStorage.getItem('atelier-cle')==='1',cle=async()=>enMain??=await G.cle(),bloquee=()=>[401,403].includes(panne?.code);
const D=AtelierDepot.creer(cle,{attendre:ms=>{pause=Date.now()+ms;dessiner()}});
const E=AtelierEnvoi({D,M,G,libre:Oeuvres.libre,change:(id,peu)=>{if(peu)avancee(id);else change(id).catch(()=>{})}});
/* Avec la clé, l'atelier prend sa place dans les menus ; sans elle, il la rend. */
const porte=()=>document.body.toggleAttribute('data-atelier',pret());
async function noterCle(s){
 await(s?G.garderCle(s):G.oublierCle());enMain=s||undefined;panne=null;
 if(s)localStorage.setItem('atelier-cle','1');else for(const k of ['atelier-cle','atelier-attend'])localStorage.removeItem(k);
 porte();montrer();dispatchEvent(new Event('turath-atelier'))
}

/* ---- Petites briques ---- */

const bouton=(op,dit,classe='')=>`<button type="button" data-at="${e(op)}"${classe?` class="${classe}"`:''}>${dit}</button>`;
const combien=(n,s,p=s+'s')=>n+' '+(n>1?p:s),total=(l,k)=>l.reduce((n,v)=>n+(v[k]||0),0);
const poids=n=>n>=1e9?(n/1e9).toFixed(1).replace('.',',')+' Go':Math.max(1,Math.round(n/1e6))+' Mo',minutes=n=>'≈\u00a0'+Math.max(1,Math.round(n*3.2/60))+'\u00a0min';
const phrase=s=>s?s[0].toUpperCase()+s.slice(1)+(/[.?!…»]$/.test(s)?'':'.'):'',cite=s=>`«\u00a0${s}\u00a0»`,nom=x=>P.par(x.maitre)?.nom||x.maitre,titres=l=>cite(l[0])+(l.length>1?' et '+combien(l.length-1,'autre'):'');
const jour=t=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long'}).format(t),moment=t=>(jour(t)===jour(Date.now())?'à ':'le '+jour(t)+' à ')+new Intl.DateTimeFormat('fr-FR',{hour:'numeric',minute:'2-digit'}).format(t).replace(':','\u00a0h\u00a0');
const tarde=m=>m?.etape==='attente'&&Date.now()-m.le>HEURE,recente=x=>!!x.publie&&Date.now()-x.publie.le<HEURE,fraiche=x=>Date.now()-x.publie.le<6e5;
const entete=(titre,cible,dit)=>`<header class="oe-entete"><a href="#${cible}" aria-label="${dit}">${signe('retour')}</a><h1 dir="auto">${titre}</h1></header>`;
const orne=`${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div>`;
const grande=(ruban,titre,dit,geste='',id='')=>`<div class="oe-carte at-suite">${orne}<small class="oe-ruban" tabindex="-1">${ruban}</small>${titre?`<h2 dir="auto">${id?`<a href="#atelier/${e(id)}">${titre}</a>`:titre}</h2>`:''}${dit}${geste}</div>`;
const rangee=(titre,geste)=>`<div class="at-ailleurs"><strong dir="auto">${e(titre)}</strong>${geste}</div>`;
const dernier=()=>{try{return JSON.parse(localStorage.getItem('atelier-dernier'))||{}}catch{return {}}};
const aller=cible=>location.hash==='#'+cible?Promise.resolve():new Promise(ok=>{addEventListener('hashchange',()=>setTimeout(ok),{once:true});location.hash=cible});
/* Le curseur dont l'élément a disparu revient en tête de la page dès qu'elle en a une, et non au début du document. */
let perdu=false;
function secours(){const z=document.activeElement===document.body&&$('#at-page .oe-ruban');if(perdu&&z)z.focus({preventScroll:true});perdu&&=document.activeElement===document.body}

/* Une seule feuille, que le bouton Retour referme. */
const boite=Object.assign(document.createElement('dialog'),{id:'at-dialog',className:'oe-zone',tabIndex:-1}),pas=pasDeFeuille('atelier',boite);
let prise=false;
boite.setAttribute('aria-labelledby','at-titre');
boite.addEventListener('close',()=>{if(boite.open)return;prise=false;boite.remove();boite.replaceChildren();pas.rendre();perdu=true;secours()});
boite.addEventListener('input',ev=>{const z=ev.target.closest('[data-reponse]');if(z){dits.set(z.dataset.reponse,reponse(z));z.removeAttribute('aria-invalid')}});
function dialogue(titre,html){
 boite.innerHTML=`<h2 id="at-titre" dir="auto">${titre}</h2>${html}${bouton('fin','Fermer','at-fin')}`;
 if(!boite.open){document.body.append(boite);boite.showModal()}
 if(!prise){prise=true;pas.prendre()}
 boite.scrollTop=0;boite.focus();neuf(boite)
}
const clore=()=>{if(boite.open)boite.close()};
function dire(m){
 if(!boite.open)return notice(m);
 boite.querySelector('.at-dire')?.remove();boite.querySelector('.at-fin').insertAdjacentHTML('beforebegin',`<p class="oe-alerte at-dire" role="alert">${e(m)}</p>`);
 boite.querySelector('.at-dire').scrollIntoView({block:'nearest'})
}

/* ---- Ce qui se passe, écran ouvert ou non ---- */

/* Les œuvres de l'appareil, cent à la fois : on n'en garde que le résumé. */
const lire=()=>lecture??=(async()=>{
 await(pres??=E.charger());
 const vues=new Set(),lourds=new Set(confies);
 for(let d='';;){
  const l=await M.agir('textes','getAll',d?IDBKeyRange.lowerBound(d,true):undefined,100);
  for(const x of l){vues.add(x.f.id);la.set(x.f.id,A.resume(x,E.de(x.f.id)));for(const a of x.attente||[])if(a.gros)lourds.add(a.gros.sha256)}
  if(l.length<100)break;d=l[99].f.id
 }
 for(const id of [...la.keys()])if(!vues.has(id))la.delete(id);
 for(const s of await G.agir('gros','getAllKeys'))if(!lourds.has(s))await G.agir('gros','delete',s);      // son œuvre n'est plus là, ou un autre enregistrement l'a remplacé
 lue=true;rappeler()
})().finally(()=>{lecture=null});
async function change(id){
 await(pres??=E.charger());const d=await M.fiche(id);if(d)la.set(id,A.resume(d,E.de(id)));else la.delete(id);
 rappeler();dessiner()
}
/* Ce qui attend la personne : l'accueil et les œuvres le disent, sans rien relire. */
const ATTEND=[['œuvre à écouter','œuvres à écouter'],['œuvre à revoir','œuvres à revoir'],['qaṣîda prête à publier','qaṣâ’id prêtes à publier'],['envoi à finir','envois à finir']];
const partent=()=>E.attendent().filter(x=>!x.arret);
function rappeler(){
 if(!lue)return;
 const de=(...k)=>[...la.values()].filter(x=>!x.prive&&k.includes(x.etat)).length,n=partent().length;serie=n&&Math.max(serie,n);
 localStorage.setItem('atelier-attend',JSON.stringify([de('a-ecouter','rendue'),de('refusee'),de('a-publier'),n]));
 for(const z of document.querySelectorAll('.at-rappel'))poser(z,rappel())
}
function attend(){let l;try{l=JSON.parse(localStorage.getItem('atelier-attend'))}catch{}return (l||[]).map((n,i)=>n?combien(n,...ATTEND[i]):'').filter(Boolean).join(', ')}
const rappel=()=>{const s=attend();return s?utility('atelier','audio','L’atelier',s):''};
async function tenter(f){try{await f();panne=null}catch(err){panne=err}finally{pause=0;dessiner();veiller()}}
function pousser(){
 if(!pret()||bloquee())return;
 const n=partent().length,l=tenter(async()=>{await E.avancer();if(n&&!partent().length&&E.tous().some(x=>x.etape==='attente'))notice('C’est arrivé : tu peux fermer l’application.')});
 veiller();return l
}
/* Ce qui vient de finir se dit en une fois, avec le titre de ce qui est vraiment parti. */
const AVIS={publiee:['est publiée : elle arrive chez tous d’ici quelques minutes.','sont publiées : elles arrivent chez tous d’ici quelques minutes.'],ailleurs:['a été publiée depuis un autre appareil.','ont été publiées depuis un autre appareil.'],
 retiree:['n’est plus en ligne : elle reste ici, pour toi.','ne sont plus en ligne : elles restent ici, pour toi.'],otee:['n’est plus en ligne.','ne sont plus en ligne.'],voix:['reste en ligne, sans la voix que tu as retirée.','restent en ligne, sans les voix que tu as retirées.'],
 partie:['a été retirée depuis un autre appareil : elle reste ici, pour toi.','ont été retirées depuis un autre appareil : elles restent ici, pour toi.'],arretee:['attend toujours : son envoi a été arrêté depuis un autre appareil.','attendent toujours : leurs envois ont été arrêtés depuis un autre appareil.'],
 calee:['est calée : il ne reste qu’à l’écouter.','sont calées : il ne reste qu’à les écouter.']};
/* L'atelier a-t-il répondu ? Les voix prêtes n'arrivent que si l'on en a peu à écouter : le téléphone ne se remplit pas d'avance. reveil : on revient dans l'atelier, et d'autres appareils ont pu publier ou retirer. */
async function tourner(reveil){
 if(!pret()||tourne||bloquee())return;tourne=true;
 const l=[];
 await tenter(async()=>{
  if(reveil)for(const t of await E.accorder([...la.values()].filter(x=>x.publie)))l.push(['partie',t]);
  for(const [x,k] of await E.suivre())l.push([k!=='retiree'?k:x.voix?.length?'voix':la.has(x.id)?k:'otee',x.titre||'Cette qaṣîda']);
  for(const x of E.tous().filter(x=>x.etape==='rendue')){
   if([...la.values()].filter(y=>y.etat==='a-ecouter'&&!y.prive).length>=DAVANCE)break;
   const {p,suite}=ecran();if(Oeuvres.libre(x.id)&&await E.recevoir(x)&&p!=='atelier'&&suite[1]!=='caler')l.push(['calee',x.titre])      // dans l'atelier, la carte du haut vient de le dire
  }
 });
 tourne=false;
 const avis=Object.entries(AVIS).flatMap(([k,mots])=>{const t=l.filter(x=>x[0]===k).map(x=>x[1]);return t.length?[titres(t)+' '+mots[+(t.length>1)]]:[]});if(avis.length)notice(avis.join(' '))
}
async function demarrer(){await lire();dessiner();if(E.attendent().length)pousser();await tourner(true)}
const enRoute=()=>E.tous().some(x=>['attente','rendue'].includes(x.etape));
function reprendre(reveil){if(document.hidden||!pret()||!lue)return;if(E.attendent().length)pousser();if(enRoute()||reveil&&ecran().p==='atelier')tourner(reveil)}
setInterval(()=>reprendre(false),RYTHME);
addEventListener('online',()=>reprendre(true));document.addEventListener('visibilitychange',()=>{reprendre(true);veiller()});
if(pret())setTimeout(()=>(pres??=E.charger()).then(()=>{if(E.tous().length)return demarrer()}).catch(()=>{}),4000);
porte();
/* L'écran reste allumé pendant un envoi : éteint, le téléphone le couperait. */
let verrou=null,allume=false;
async function veiller(){
 const v=!document.hidden&&ecran().p==='atelier'&&E.tous().some(x=>x.etape==='envoi')&&!panne;if(v===allume)return;allume=v;
 try{if(window.TurathKamil)window.TurathKamil.postMessage(JSON.stringify({i:0,op:'ecran',veille:v}));else if(v)verrou=await navigator.wakeLock?.request('screen');else{verrou?.release();verrou=null}}catch{}
}

/* ---- L'écran ---- */

function montrer(){
 const z=$('#at-page');if(!z)return;
 const de=b=>b.dataset.at||b.getAttribute('href')||b.parentElement.id,a=document.activeElement,sur=z.contains(a)&&de(a);
 poser(z,!pret()?sansCle():seule?une(seule):toutes());
 if(sur&&!z.contains(document.activeElement))[...z.querySelectorAll('[data-at],a,summary')].find(b=>de(b)===sur)?.focus({preventScroll:true});perdu||=sur!==false;secours();
 const dit=$('#at-dit'),s=[...z.querySelectorAll('.at-suite>:is(.oe-ruban,h2)')].map(b=>b.textContent).join(' : ');if(dit.textContent!==s)dit.textContent=s
}
const dessiner=()=>{clearTimeout(prevu);prevu=setTimeout(montrer,30)};
const avance=x=>x?.total?Math.min(100,Math.floor(100*x.fait/x.total)):0;
const barre=(x,dit)=>`<div class="at-avance" data-suivi="${e(x.id)}"><p><span>${dit}</span><b>${avance(x)} %</b></p><progress max="100" value="${avance(x)}" aria-label="${dit}"></progress></div>`;
function avancee(id){const n=avance(E.de(id));for(const z of document.querySelectorAll(`[data-suivi="${id}"]`)){z.querySelector('progress').value=n;z.querySelector('b').textContent=n+' %'}}

/* Le même écran sert à publier des récitations : il change alors de titre, de retour et de promesse. */
function sansCle({titre='L’atelier',retour='oeuvres',vers='Retour aux œuvres',dit='<p>Donne le texte et l’enregistrement\u00a0: l’atelier cale chaque vers. Tu écoutes, tu publies, et la qaṣîda est chez tous ceux qui ont TURÂTH.</p>'}={}){
 const etape=(n,t,dit)=>`<h2 class="oe-etape-titre"><i>${n}</i>${t}</h2>${dit}`;
 return entete(titre,retour,vers)+grande('Espace du responsable','Publie pour tous',dit)+
 `<form class="oe-bloc at-cle" id="at-essai"><p>Il te faut une clé : c’est elle qui te laisse publier les voix de TURÂTH. Tu ne la crées qu’une fois par an.</p>
 ${etape(1,'Crée ta clé',`<p>La page de GitHub s’ouvre presque remplie. Là-bas :</p><ul class="at-pas"><li>Connecte-toi à GitHub.</li><li>Sous «\u00a0Repository access\u00a0», touche «\u00a0Only select repositories\u00a0», ouvre la liste juste dessous et coche <strong>turath-qasaid-audio</strong> et <strong>turath-coran-audio</strong>.</li><li>Tout en bas, touche «\u00a0Generate token\u00a0» (GitHub le demande parfois deux fois), puis copie la clé.</li></ul>
 <a class="at-faire" href="${NOUVELLE}?name=TURATH%20atelier&description=Publier%20les%20voix%20de%20TURATH&target_name=bayeousmane1&expires_in=365&contents=write" target="_blank" rel="noopener noreferrer">Ouvrir la page de GitHub</a>`)}
 ${etape(2,'Colle-la ici',`<label>Ta clé<input id="at-cle" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="github_pat_…" aria-describedby="at-faute"></label><p class="oe-alerte" id="at-faute" role="alert" hidden></p>${bouton('cle','Enregistrer ma clé','at-faire')}`)}
 <p class="oe-suite">Elle reste sur cet appareil, chiffrée. Tu peux la retirer quand tu veux.</p></form>`
}
/* Ce qui ne va pas avec la clé se lit sous son champ, jusqu'à ce qu'on y touche. */
function faute(m){const z=$('#at-faute'),c=$('#at-cle');if(!z)return m&&notice(m);z.hidden=!m;z.textContent=m;c.setAttribute('aria-invalid',String(!!m));if(m)c.focus()}

const rappelle=()=>bouton('appeler','Rappeler l’atelier','at-faire');
/* Où en est une œuvre, en quelques mots, et ce qui la fait avancer. autres : elle n'est pas seule de son groupe, qui a déjà son geste. */
function situation(x,autres){
 const m=E.de(x.id),dit=(k,champ)=>total(x.voix.filter(v=>v.vue===k),champ),n=dit('a-ecouter','ecouter'),voix=k=>x.voix.filter(v=>v.vue===k).length,classe=autres?'at-discret at-celle':'at-faire';
 const attente=s=>[`${s} Partie ${moment(m.le)}.${tarde(m)?' '+LENT:''}`,tarde(m)&&!autres?rappelle():''];
 switch(x.etat){
 case 'envoi':return [m.arret?'Envoi arrêté : il s’effacera dès qu’Internet revient.':m.raison?'En pause'+(panne?'.':' : l’envoi reprendra où il en était.'):m.etape==='envoi'?barre(m,'Envoi en cours'):'Son tour vient.'];
 case 'caler':return attente(m.cours?'L’atelier cale ses voix.':'Elle est arrivée : l’atelier va s’y mettre.');
 case 'publier':return attente('Mise en ligne, quelques minutes.');
 case 'retirer':return attente('Retrait en cours, quelques minutes.');
 case 'rendue':return [m.total?barre(m,'Ses voix arrivent'):'Ses voix sont calées. Elles arrivent dès que tu as fini d’écouter les autres.'];
 case 'refusee':return [e(phrase(m.raison)||'L’atelier a refusé.'),reparer(m)];
 case 'a-ecouter':return [combien(n,'passage')+' à écouter, '+minutes(n),bouton('ecouter:'+x.id,signe('jouer',17)+' Écouter','at-faire')];
 case 'a-publier':return [x.publie?'Sa mise à jour est prête.':'Vérifiée : elle est prête.',bouton('publier:'+x.id,autres?'Publier celle-ci':x.publie?'Publier la mise à jour':'Publier pour tous',classe)];
 case 'a-envoyer':return [combien(voix('a-envoyer'),'voix','voix')+' à caler, '+poids(dit('a-envoyer','octets')),bouton('envoyer:'+x.id,autres?'Envoyer celle-ci':'Envoyer à l’atelier',classe)];
 case 'sans-son':return [voix('sans-son')>1?'Il manque ses enregistrements.':'Il manque son enregistrement.','<a class="at-faire" href="#oeuvres/ajouter">Choisir mes fichiers</a>'];
 case 'publiee':return [fraiche(x)?'Publiée : elle arrive chez tous d’ici quelques minutes.':'En ligne depuis le '+jour(x.publie.le)+'.'];
 default:return ['Aucune voix à publier.']
 }
}
/* Refusée par l'atelier, elle se corrige avant de repartir ; arrêtée en route, elle repart telle quelle. */
function reparer(m){
 const corriger=(ou,dit)=>`<a class="at-faire" href="#oeuvres/${e(m.id)}/texte${ou}">${dit}</a>${bouton('renvoyer:'+m.id,'Renvoyer','at-discret')}`;
 if(!m.juge||A.repart(m.raison))return bouton('renvoyer:'+m.id,'Renvoyer','at-faire');
 return m.geste==='caler'?corriger('/chants','Choisir un autre enregistrement'):corriger(/recueil/.test(m.raison)?'/rang':'','Corriger l’œuvre')
}
/* Ce qu'il faut savoir avant qu'elle soit chez tous : une voix refusée, un enregistrement qui n'est peut-être pas le bon, des vers à relire. */
function alertes(x){
 const lien=(ou,dit)=>`<a href="#oeuvres/${e(x.id)}/texte${ou}">${dit}</a>`,son=lien('/chants','Changer l’enregistrement');
 return [...x.voix.filter(v=>v.refus&&x.etat!=='refusee').map(v=>`${e(phrase(`La voix de ${v.nom||'cette personne'} est refusée : ${v.refus.replace(v.nom+' : ','')}`))} ${son}`),
  ...x.voix.filter(v=>v.doute.includes('?')).map(v=>`${e(phrase(v.doute))} ${son}`),...x.relire&&!x.prive?[combien(x.relire,'vers','vers')+' à relire. '+lien('','Relire')]:[]].map(s=>`<p class="oe-alerte">${s}</p>`).join('')
}
/* Deux voix du même nom se reconnaissent à leur durée. */
const qui=(x,v)=>e(v.nom||'Voix sans nom')+(x.voix.some(w=>w!==v&&w.nom===v.nom)?` (${temps(v.duree)})`:'');
const ligne=(x,v,geste='')=>`<li><span dir="auto">${qui(x,v)}</span><small>${e([A.STYLES[v.style],v.refus?'refusée':{'a-ecouter':v.ecouter+' à écouter','a-publier':'vérifiée',publiee:'en ligne','sans-son':'son à joindre',gardee:'gardée pour toi'}[v.vue]||poids(v.octets)].filter(Boolean).join(' · '))}</small>${geste}</li>`;
function carte(x,autres){
 const [dit,geste]=situation(x,autres),en=x.etat==='publiee',m=en&&P.par(x.maitre);
 return `<article class="oe-oeuvre at-carte${x.etat==='refusee'?' oe-manque':en?' at-parue':''}"><a href="#atelier/${e(x.id)}">${m?`<img alt="" src="${e(image(m))}">`:''}<strong dir="auto">${e(x.titre)}</strong></a>${en?`<a class="at-lire" href="#qasaid/${e(x.publie.id)}" aria-label="L’écouter comme tout le monde">${signe('jouer',19)}</a>`:''}<small>${e(nom(x))} · ${x.vers} vers</small>
 <ul class="at-voix">${x.voix.map(v=>ligne(x,v)).join('')}</ul>${alertes(x)}${dit.startsWith('<')?dit:`<p class="oe-etat"><span>${dit}</span></p>`}${geste||''}</article>`
}
const ajouter=(classe='')=>`<a href="#oeuvres/ajouter"${classe?` class="${classe}"`:''}>${signe('plus',17)} Choisir mes fichiers</a>`;
const remede=()=>bloquee()?bouton('changer-cle','Mettre une nouvelle clé'):bouton('reessayer','Réessayer');
/* La seule carte à lire quand on arrive : [la carte, l'œuvre dont elle parle, que la liste ne répète pas, le groupe entier dont elle porte le geste]. */
function prochaine(g){
 const l=k=>g.get(k),x=l('a-ecouter').find(x=>x.etat==='a-ecouter'),y=l('a-publier'),r=l('refusee'),z=l('route'),v=l('a-envoyer'),p=l('publiee').filter(recente),envois=partent(),n=x?total(x.voix,'ecouter'):0;
 const pour=(k,ruban,plusieurs,dit,geste)=>{const t=l(k),un=t.length<2&&t[0].id;return [grande(ruban,un?e(t[0].titre):combien(t.length,...plusieurs),dit,bouton(geste[0]+':'+t.map(x=>x.id).join(':'),geste[1])+(geste[2]||''),un||''),un,k]};
 if(x)return [grande(l('a-ecouter').length>1?combien(l('a-ecouter').length,'œuvre')+' à écouter':'À toi d’écouter',e(x.titre),`<p>${e(x.voix.filter(v=>v.ecouter).map(v=>v.nom).join(', '))} : ${combien(n,'passage')}, ${minutes(n)}. ${x.voix.every(v=>!v.ecouter||v.partiel)?'L’atelier a calé tout le reste\u00a0: tu juges à l’oreille ce dont il doute.':'Tu juges chaque début à l’oreille\u00a0: juste, plus tôt ou plus tard.'}</p>`,bouton('ecouter:'+x.id,signe('jouer',17)+' Écouter'),x.id),x.id];
 if(y.length){const deja=y.every(x=>x.publie);return pour('a-publier',deja?'Mise à jour prête':'Prêt à publier',['qaṣîda','qaṣâ’id'],`<p>Relis, confirme, et ${y.length>1?'elles partent':'elle part'} chez tous.${deja?' '+(y.length>1?'Elles remplaceront celles qui sont':'Elle remplacera celle qui est')+' en ligne.':''}</p>`,['publier',deja?'Publier la mise à jour':'Publier pour tous'])}
 if(r.length)return [grande(r.length>1?r.length+' à revoir':'À revoir',e(r[0].titre),`<p>${situation(r[0])[0]}</p>`,reparer(E.de(r[0].id)),r[0].id),r[0].id];
 if(envois.length){
  const [m]=envois,t=e((la.get(m.id)||E.enLigne()?.get(m.adresse))?.titre||''),rang=serie>1?` · ${serie-envois.length+1} sur ${serie}`:'';
  return panne?[grande('En pause'+rang,t,`<p>${e(A.mots(panne))}</p>`,remede(),m.id),m.id,'',true]:[grande('Envoi en cours'+rang,t,barre(m,'Garde l’application ouverte'),'',m.id),m.id]
 }
 if(p.length)return [grande('Publiée',e(p[0].titre),`<p>${e(p[0].voix.filter(v=>v.parue).map(v=>v.nom).join(', '))}. ${p.length>1?`Avec ${combien(p.length-1,'autre')}, elle`:'Elle'} ${fraiche(p[0])?'arrive chez tous d’ici quelques minutes':'est chez tous ceux qui ont TURÂTH'}.</p>`,`<a href="#qasaid/${e(p[0].publie.id)}">${signe('jouer',17)} L’écouter en ligne</a>${ajouter('at-discret')}`,p[0].id),p[0].id];
 if(v.length)return pour('a-envoyer',v.every(x=>x.publie)?'À envoyer':'Sur cet appareil seulement',['œuvre à envoyer','œuvres à envoyer'],'<p>L’atelier cale les voix sur les vers. Personne ne les entend avant que tu les publies.</p>',['envoyer','Envoyer à l’atelier',ajouter('at-discret')]);
 if(z.length){
  const seul=z.length<2&&z[0],[dit,geste]=seul?situation(seul):z.some(x=>tarde(E.de(x.id)))?[LENT,rappelle()]:['Compte quelques minutes par voix.'];
  return [grande(seul&&EN_ROUTE[seul.etat]||'L’atelier travaille',seul?e(seul.titre):combien(z.length,'œuvre')+' en route',dit.startsWith('<')?dit:`<p>${dit} Tu peux fermer l’application\u00a0: tout t’attendra ici.</p>`,(geste||'')+ajouter(geste?'at-discret':''),seul?.id),seul?.id,'route']
 }
 const s=l('sans-son'),un=s.length<2&&s[0]?.id||'';
 if(s.length)return [grande('Enregistrement à joindre',un?e(s[0].titre):combien(s.length,'œuvre')+' à compléter',`<p>${un?situation(s[0])[0]:'Il leur manque un enregistrement.'} Choisis tes fichiers, tels qu’ils sont\u00a0: TURÂTH les reconnaît et les range.</p>`,ajouter(),un),un];
 return [grande(la.size?'Tout est à jour':'Pour commencer',la.size?'Ajoute la suite':'Tes documents d’abord','<p>Choisis tes textes et tes enregistrements, tels qu’ils sont\u00a0: TURÂTH les reconnaît et les range.</p>',ajouter())]
}
function alerte(dite){
 if(panne&&!dite)return `<div class="oe-bloc oe-appel" role="status"><p>${e(phrase(A.mots(panne)))}</p>${remede()}</div>`;
 return pause>Date.now()?`<div class="oe-bloc oe-appel" role="status"><p>GitHub demande de patienter ${combien(Math.ceil((pause-Date.now())/6e4),'minute')}. L’envoi reprendra tout seul.</p></div>`:''
}
const gardee=x=>x.prive||x.etat==='sans-voix'&&x.voix.some(v=>v.vue==='gardee');
function toutes(){
 const g=new Map(GROUPES.map(([k])=>[k,[]])),gardees=[],ici=[...la.values()].sort((a,b)=>(a.etat==='rendue')-(b.etat==='rendue')||b.ouvert-a.ouvert),aEcouter=ici.some(x=>x.etat==='a-ecouter'&&!x.prive);let muettes=0;
 for(const x of ici){const k=x.etat==='rendue'&&aEcouter?'a-ecouter':ROUTE.includes(x.etat)?'route':x.etat;if(gardee(x)&&k!=='route')gardees.push(x);else if(g.has(k))g.get(k).push(x);else muettes++}
 g.get('publiee').sort((a,b)=>b.publie.le-a.publie.le);
 const tete=entete('L’atelier','oeuvres','Retour aux œuvres');if(!lue)return tete+'<div class="oe-carte at-suite" aria-busy="true"></div>';
 const [haut,vedette,couvre,dite]=prochaine(g),parues=new Set(ici.map(x=>x.publie?.id)),absentes=[...E.enLigne()?.values()||[]].filter(q=>!q.exemple&&!parues.has(q.id));
 const suite=(k,n)=>n>PAR&&!plus.has(k)?bouton('plus:'+k,'Voir les '+(n-PAR)+' autres','at-plus'):'',vus=(k,l)=>plus.has(k)?l:l.slice(0,PAR);
 return tete+haut+(la.has(vedette)?alertes(la.get(vedette)):'')+alerte(dite)+GROUPES.map(([k,t])=>{
  const tous=g.get(k),l=tous.filter(x=>x.id!==vedette),n=l.length,tout={'a-publier':['publier','Tout publier'],'a-envoyer':['envoyer','Tout envoyer'],route:l.some(x=>tarde(E.de(x.id)))&&['appeler','Rappeler l’atelier']}[k];
  return n?`<header class="oe-liste"><strong>${n===tous.length?t:{publiee:'Déjà en ligne',route:'En route aussi'}[k]||t+' ensuite'} · ${n}</strong>${n>1&&tout&&couvre!==k?bouton(tout[0]+':'+l.map(x=>x.id).join(':'),tout[1]):''}</header><div class="oe-cartes">${vus(k,l).map(x=>carte(x,n>1)).join('')}</div>${suite(k,n)}`:''
 }).join('')+
 (E.ailleurs().length?`<section class="oe-bloc"><h2>Commencées ailleurs, ou supprimées d’ici</h2><p>«\u00a0Continuer ici\u00a0» fait venir le texte et les voix. L’écoute faite là-bas est à refaire.</p>${E.ailleurs().slice(0,PAR).map(a=>rangee(a.titre,bouton('effacer:'+a.lot,'Effacer','at-discret')+bouton('continuer:'+a.lot,'Continuer ici'))).join('')}</section>`:'')+
 (gardees.length?`<details class="oe-bloc" id="at-gardees"><summary><span>Gardées pour toi<small>${combien(gardees.length,'œuvre')}</small></span></summary>${vus('gardees',gardees).map(x=>rangee(x.titre,bouton('prive:'+x.id,'La proposer'))).join('')}${suite('gardees',gardees.length)}</details>`:'')+
 (absentes.length?`<details class="oe-bloc" id="at-absentes"><summary><span>En ligne, pas sur cet appareil<small>${combien(absentes.length,'qaṣîda','qaṣâ’id')}</small></span></summary>${vus('absentes',absentes).map(q=>rangee(q.titre,E.de('@'+q.id)?'<small>Retrait en cours</small>':bouton('oter:'+q.id,'Retirer','at-discret'))).join('')}${suite('absentes',absentes.length)}</details>`:'')+
 `<p class="oe-suite">${muettes?combien(muettes,'œuvre')+' sans enregistrement, dans ta bibliothèque. ':''}Ta clé est sur cet appareil. ${bouton('oublier','La retirer','at-discret')}</p>${present('recitations')?`<p class="oe-atelier-lien">${discreetLink('recitations','Publier des récitations du Coran')}</p>`:''}`
}
/* Une seule œuvre : ses voix une à une, et tout ce que l'on peut en faire. */
function une(id){
 const x=la.get(id),m=E.de(id),libre=!m||['ici','refusee'].includes(m.etape),tete=t=>entete(t,'atelier','Retour à l’atelier');
 if(!x)return tete('L’atelier')+(lue&&cherchee!==id?`<div class="oe-bloc"><p>Cette œuvre n’est plus sur cet appareil.</p></div>`:'<div class="oe-carte at-suite" aria-busy="true"></div>');
 const [dit,geste]=situation(x),gagne=total(x.voix,'gagne'),[,plusieurs,un=plusieurs]=GROUPES.find(([k])=>k===(ROUTE.includes(x.etat)?'route':x.etat))||[,'Texte seul'],rang=(op,t,s)=>bouton(op,`<strong>${t}</strong><small>${s}</small>`,'oe-rang');
 const parues=x.voix.filter(v=>v.parue).length,sien=v=>!libre?'':v.parue?parues>1?bouton(`retirer:${id}:${v.parue}`,'Retirer','at-discret'):'':x.voix.length>1?bouton(`garder:${id}:${v.cle}`,v.vue==='gardee'?'La proposer':'Garder pour moi','at-discret'):'';
 return tete(e(x.titre))+grande(gardee(x)&&libre?'Gardée pour toi':un,'',(dit.startsWith('<')?dit:`<p>${dit}</p>`),geste)+alertes(x)+alerte()+
 (x.voix.length?`<section class="oe-bloc"><h2>Ses voix</h2><ul class="at-voix">${x.voix.map(v=>ligne(x,v,sien(v))).join('')}</ul></section>`:'')+
 `<section class="oe-bloc at-gestes"><a class="oe-rang" href="#oeuvres/${e(id)}"><strong>Ouvrir l’œuvre</strong><small>La lire, corriger son texte, joindre une voix.</small></a>
 ${x.publie?`<a class="oe-rang" href="#qasaid/${e(x.publie.id)}"><strong>L’écouter comme tout le monde</strong><small>Dans Livres › Qaṣâ’id.</small></a>`:''}
 ${libre&&x.voix.some(v=>v.octets&&(v.exacte||x.etat==='refusee'))?rang('recaler:'+id,'Caler de nouveau','L’atelier recommence, avec le texte tel qu’il est maintenant.'):''}
 ${gagne&&libre?rang('alleger:'+id,'Libérer '+poids(gagne),'L’enregistrement d’origine quitte TURÂTH, la voix calée reste.'):''}
 ${m&&m.etape!=='ici'&&!m.arret?rang('renoncer:'+id,'Renoncer à cet envoi','Tout ce qui est sur l’appareil y reste.'):''}
 ${x.publie&&libre?rang('retirer:'+id,'Retirer de la publication','Elle disparaît chez tout le monde, et reste chez toi.'):''}
 ${x.publie||!libre?'':rang('prive:'+id,gardee(x)?'La proposer de nouveau':'La garder pour moi',gardee(x)?'Elle revient dans l’atelier.':'L’atelier ne la propose plus.')}</section>`
}

/* ---- Publier : ce qui manque se demande en une fois, pour toutes les voix à la fois si l'on veut ---- */

const POUR={source:['D’où viennent ces enregistrements ?','D’où vient cet enregistrement ?','Exemple : à la dahira, le 3 mars'],accord:['Qui a donné son accord pour les diffuser ?','Qui a donné son accord pour le diffuser ?','Exemple : le kourel, de vive voix']};
const UNE={titre:['Son titre, plus court',''],maitre:['De quel cheikh ?',''],traduction:['Qui a traduit ?','Exemple : un nom, une édition'],rang:['Sa place dans le recueil','Exemple : 3, ou 3/12'],nom:['Qui récite ?','Son nom exact']};
const reponse=z=>(z.matches('fieldset')?z.querySelector(':checked')?.value:z.value.trim())||'';
/* Ce que dit le dépôt ne se fait pas attendre : sans lui, la question se posera au moment de publier. */
const vite=(p,sinon)=>Promise.race([p,new Promise((_,non)=>setTimeout(non,5000))]).catch(()=>sinon);
/* Rend combien d'œuvres sont à publier. Une œuvre du projet : {id, d, l : ses voix qui partent, il : ce qu'il manque, q : la ligne de ce qui est déjà en ligne et qu'elle toucherait, f : sa fiche si elle se lit, autre : le texte y est différent, places : ses voix du même nom}. */
async function preparer(ids){
 if(pour.join()!==ids.join()){dits.clear();parVoix=false;pour=ids}
 projet=[];const la_bas=await vite(E.publiees(),E.enLigne()||new Map());
 for(const id of ids.slice(0,PAR)){
  let d=await M.fiche(id);if(!d)continue;
  const autre=A.doutes(d,[],la_bas)[0]?.[1],f=autre?await vite(D.fiche(autre),null):null;
  if(f&&d.publie){liberer(id);d=A.rattraper(d,f);await M.sauver(d)}      // ce qu'un autre appareil a corrigé de ses voix ne se défait pas
  if(A.etat(d)!=='a-publier')continue;
  const l=A.aPublier(d),doutes=A.doutes(d,l,la_bas),q=doutes[0]?.[1],texte=!!autre;
  if(new Set([...Object.keys(d.publie?.voix||{}),...l.map(v=>v.cle)]).size>A.VOIX_MAX)projet.trop=d.f.titre;
  else projet.push({id,d,l,il:A.manques(d,l),q,f,autre:texte&&!(f&&A.pareils(f,q,d)),places:doutes.filter(x=>x[0]==='voix')})
 }
 if(!projet.length&&projet.trop)throw Error(`${cite(projet.trop)} a plus de ${A.VOIX_MAX} voix. Sur sa page, garde-en pour toi, puis publie-la.`);
 if(projet.length)feuille();return projet.length
}
function feuille(){
 const n=projet.length,{trop}=projet,voix=projet.flatMap(x=>x.l),a=dernier(),communs=parVoix?[]:Object.keys(POUR).filter(k=>projet.some(x=>x.il.some(m=>m[0]===k))&&!voix.some(v=>v[k]?.length>A.LONG[k])),deja=projet.every(x=>x.d.publie),relire=projet.map(x=>la.get(x.id)?.relire||0);
 const champ=(q,dit,modele,plein)=>{
  const k=q.split('|')[1];if(!dits.get(q)&&plein)dits.set(q,plein);
  return `<label>${dit}<input data-reponse="${e(q)}" maxlength="${A.LONG[k]||200}" dir="auto" autocomplete="off" placeholder="${e(modele)}" value="${e(dits.get(q)||'')}"${k==='maitre'?' list="at-noms"':''}></label>${a[k]&&!dits.get(q)?`<div class="oe-puces">${bouton('redire:'+k,'Comme la dernière fois : '+e(a[k]))}</div>`:''}`
 };
 const choix=(q,dit,l)=>`<fieldset data-reponse="${e(q)}"><legend>${dit}</legend>${l.map(([s,t])=>`<label><input type="radio" name="${e(q)}" value="${s}"${dits.get(q)===s?' checked':''}><span>${t}</span></label>`).join('')}</fieldset>`;
 const recite=v=>`<li><strong dir="auto">${e(v.nom||'Voix sans nom')}${A.STYLES[v.style]?' · '+A.STYLES[v.style]:''}</strong>${v.source?`<small>${e(v.source)}</small>`:''}${v.accord?`<small>Accord : ${e(v.accord)}</small>`:''}</li>`;
 const propre=(x,i)=>{
  const {id,d,l,il,q}=x,la_bas=x.f&&M.apparier(d.f.vers,x.f.vers)?[['la-bas',d.publie?'Celui qui est en ligne':'Oui, avec son texte']]:[],de=v=>l.length>1&&v?` <small>${e(v.nom||'Voix sans nom')}</small>`:'';
  return [x.autre?choix(id+'|meme|',d.publie?`Le texte en ligne a changé depuis un autre appareil. ${la_bas.length?'Lequel garder':'Mettre le tien à sa place'} ?`:`Une qaṣîda ${cite(e(q.titre))} du même cheikh est déjà en ligne (${e(q.vers)} vers). Est-ce la même ?`,
    [...la_bas,['ici',d.publie?'Le mien, pour tous':'Oui, avec mon texte'],...d.publie?[]:[['autre','Non, c’est une autre']]])+`<p><a href="#qasaid/${e(q.id)}">Voir celle qui est en ligne</a></p>`:q&&!d.publie?'<p>Elle est déjà en ligne : ta voix la rejoint.</p>':'',
   ...x.places.map(([,,cle,w])=>choix(`${id}|place|${cle}`,`Une voix de ${e(w.nom)} est déjà en ligne (${temps(w.duree)}). Et celle-ci ?`,[['remplacer','La remplacer'],['a-cote','L’ajouter à côté']])),
   ...il.filter(m=>!communs.includes(m[0])).map(([k,,cle,muets])=>{
    const v=l.find(v=>v.cle===cle),s=[id,k,cle||''].join('|');
    if(k==='tait')return choix(s,`L’enregistrement de ${e(v.nom)} ne dit pas ${muets.length>1?`${muets.length} vers (${muets.slice(0,8).join(', ')}${muets.length>8?'…':''})`:'le vers '+muets[0]}. Est-ce bien cela ?`,[['oui','Oui, la publier ainsi']])+bouton(`caler:${id}:${cle}`,'Non, il y est : le caler','at-discret');
    if(k==='style')return choix(s,`${e(v.nom||'Cette voix')} : un groupe, ou une seule personne ?`,Object.entries(FORMES));
    return POUR[k]?champ(s,POUR[k][1]+de(v),POUR[k][2],dits.get('*|'+k+'|')||v[k]):champ(s,UNE[k][0]+(k==='nom'?'':de(v)),UNE[k][1],k==='nom'?v.nom:k==='titre'?d.f.titre:'')
   }),
   ...la.get(id)?.voix.filter(v=>v.refus).map(v=>`<p class="oe-alerte">Sans la voix de ${e(v.nom||'cette personne')} : l’atelier l’a refusée.</p>`)||[],
   relire[i]?`<p class="oe-alerte">${combien(relire[i],'vers reste','vers restent')} à relire. <a href="#oeuvres/${e(id)}/texte">${relire[i]>1?'Les':'Le'} relire</a></p>`:''].join('')
 };
 const propres=projet.map((x,i)=>{const h=propre(x,i);return h&&(n>1?`<section class="oe-bloc"><h2 dir="auto">${e(x.d.f.titre)}</h2>${h}</section>`:h)}).join(''),noms=projet.slice(0,3).map(x=>x.d.f.titre).join(', '),reste=pour.length-PAR;
 dialogue(n>1?(deja?'Mettre à jour ':'Publier ')+n+' qaṣâ’id':(deja?'Mettre à jour ':'Publier ')+cite(e(projet[0].d.f.titre)),
 `${n>1?`<p dir="auto">${e(noms)}${n>3?' et '+combien(n-3,'autre'):''}.${reste>0?` ${combien(reste,'autre suivra','autres suivront')}.`:''}</p>`:''}<p>${deja?(n>1?'Elles remplaceront celles qui sont en ligne,':'Elle remplacera celle qui est en ligne,'):n>1?'Elles apparaîtront':'Elle apparaîtra'} chez tous ceux qui ont TURÂTH, dans Livres › Qaṣâ’id.</p>
 ${n>1?`<details class="oe-bloc"><summary><span>Ce que tous liront<small>${combien(voix.length,'voix','voix')}</small></span></summary>${projet.map(x=>`<h2 dir="auto">${e(x.d.f.titre)}</h2><ul class="at-recite">${x.l.map(recite).join('')}</ul>`).join('')}</details>`:`<ul class="at-recite">${voix.map(recite).join('')}</ul>`}
 ${trop?`<p class="oe-alerte">Sans ${cite(e(trop))}, qui a plus de ${A.VOIX_MAX} voix.</p>`:''}${communs.map(k=>champ('*|'+k+'|',POUR[k][voix.length>1?0:1],POUR[k][2])).join('')}${communs.length&&voix.length>1?bouton('une-par-une','Répondre voix par voix','at-discret'):''}${propres}
 ${propres.includes('<input')||communs.length?'<p class="oe-suite">Ces mots seront publics, sous chaque voix.</p>':''}<datalist id="at-noms">${P.maitres.map(m=>`<option value="${e(m.nom)}"></option>`).join('')}</datalist>${bouton('confirmer',relire.some(Boolean)?'Publier quand même':deja?'Publier la mise à jour':'Publier pour tous','at-faire')}`)
}
async function confirmer(){
 const vide=[...boite.querySelectorAll('[data-reponse]')].find(z=>z.offsetParent&&(!reponse(z)||reponse(z).length>z.maxLength)),de=(x,k,cle='')=>dits.get([x.id,k,cle].join('|'))||dits.get('*|'+k+'|')||'';
 if(vide){dire(reponse(vide)?`C’est trop long\u00a0: ${vide.maxLength} signes au plus.`:'Il manque encore une réponse.');vide.setAttribute('aria-invalid','true');vide.scrollIntoView({block:'center'});return (vide.querySelector('input')||vide).focus({preventScroll:true})}
 const prendre=projet.filter(x=>x.autre&&de(x,'meme')==='la-bas');
 if(prendre.length){for(const x of prendre){liberer(x.id);await E.adopter(x.id,x.f,x.q);dits.delete(x.id+'|meme|')}if(await preparer(pour))return confirmer();clore();return notice('C’est fait : tu as le texte qui est en ligne.')}      // les voix ont suivi leurs vers : il reste peut-être une question
 const prets=projet.map(x=>({...x,d:A.completer(x.d,x.il.map(([k,,cle])=>[k,de(x,k,cle),cle]),s=>OeuvresFiche.maitreDe(s,P.maitres))}));
 for(const {d,l} of prets){const [m]=A.manques(d,A.voix(d).filter(v=>l.some(w=>w.cle===v.cle)));if(m)throw Error(`${cite(d.f.titre)} : ${m[1]}, c’est à préciser.`)}
 const garder=k=>prets.flatMap(x=>x.il.filter(m=>m[0]===k).map(m=>de(x,k,m[2]))).pop()||dernier()[k];
 localStorage.setItem('atelier-dernier',JSON.stringify({source:garder('source'),accord:garder('accord')}));
 for(const x of prets){
  const meme=x.q&&de(x,'meme')!=='autre';liberer(x.id);await M.sauver(x.d);
  await E.demander(x.id,'publier',x.l.map(v=>v.cle),{vu:x.q?.fiche.sha256||'',rejoint:meme?x.q.id:'',remplace:meme?Object.fromEntries(x.places.filter(p=>de(x,'place',p[2])==='remplacer').map(p=>[p[2],p[3].id])):{}})
 }
 pour=[];clore();notice(`Je ${prets.length>1?'les ':'l’'}envoie : garde l’application ouverte.`);pousser()
}

/* ---- Les gestes ---- */

/* Ce qui ne se défait pas se demande d'abord, dans une feuille qui nomme ce dont on parle : [la question, ce qui va se passer, le bouton]. */
const AVANT={
 retirer(id,voix){
  const x=la.get(id),v=voix&&x.voix.find(v=>v.parue===voix);
  return v?[`Retirer la voix de ${qui(x,v)} ?`,`Elle quitte ${cite(e(x.titre))} chez tout le monde, et reste chez toi. Les autres voix restent en ligne.`,'Retirer cette voix']:[`Retirer ${cite(e(x.titre))} ?`,'D’ici quelques minutes, plus personne ne l’aura. Elle reste chez toi.','Retirer de la publication']
 },
 oter:q=>[`Retirer ${cite(e(E.enLigne().get(q).titre))} ?`,'D’ici quelques minutes, plus personne ne l’aura. Son texte et ses voix ne sont pas sur cet appareil.','Retirer de la publication'],
 recaler(id){const x=la.get(id),n=total(x.voix,'entendus');return [`Caler de nouveau ${cite(e(x.titre))} ?`,`L’atelier recommence avec le texte actuel.${n?` Il faudra tout réécouter : ${combien(n,'passage déjà entendu','passages déjà entendus')}.`:''}`,'Caler de nouveau']},
 renoncer:id=>[`Renoncer à l’envoi de ${cite(e(la.get(id).titre))} ?`,'Ce qui est parti s’efface. Tout ce qui est sur l’appareil y reste.','Renoncer à cet envoi'],
 alleger:id=>[`Libérer ${poids(total(la.get(id).voix,'gagne'))} ?`,'L’enregistrement d’origine quitte TURÂTH, et l’atelier ne pourra plus caler cette voix de nouveau. Celle qu’il a calée reste.','Enlever l’enregistrement d’origine'],
 effacer:n=>[`Effacer ${cite(e(E.ailleurs().find(a=>a.lot===+n)?.titre))} ?`,'Ce qui a été envoyé, texte et voix, s’efface de l’atelier. Une œuvre encore sur un autre appareil y reste.','Effacer'],
 oublier:()=>['Retirer la clé de cet appareil ?','Tes œuvres restent. Pour publier de nouveau, il faudra une clé.','La retirer']
};
const gestes={
 fin:clore,confirmer,'une-par-une'(){parVoix=true;feuille()},plus(b,k){plus.add(k);montrer()},reessayer(){panne=null;dessiner();return Promise.all([pousser(),tourner(true)])},
 async appeler(){await D.appeler();notice('L’atelier est rappelé : laisse-lui quelques minutes.')},
 redire(b,k){const z=b.parentElement.previousElementSibling.querySelector('input');z.value=dernier()[k];dits.set(z.dataset.reponse,z.value);b.parentElement.remove();z.focus()},
 async cle(b){
  const s=$('#at-cle').value.trim();
  if(/^gh[a-z]_/.test(s))return faute('Cette clé-là ouvrirait tous tes dépôts. Crée-la avec le lien de l’étape 1 : elle commence par « github_pat_ ».');
  if(!/^github_pat_\w{20,255}$/.test(s))return faute('Une clé commence par « github_pat_ » : copie-la en entier.');
  faute('');b.disabled=true;b.textContent='Je l’essaie…';
  try{await AtelierDepot.creer(async()=>s,{tours:0,muet:2e4}).deposer(new Blob(['TURÂTH']))}
  catch(err){return faute({0:'Pas d’internet : ta clé n’a pas pu être essayée.',401:'GitHub ne connaît pas cette clé : copie-la de nouveau, en entier.'}[err.code]||([403,404].includes(err.code)?'Cette clé n’écrit pas dans le dépôt des voix. Refais-la : « turath-qasaid-audio » doit être coché, et « Contents » sur « Read and write ».':A.mots(err)))}
  finally{b.disabled=false;b.textContent='Enregistrer ma clé'}
  await noterCle(s);notice('Ta clé est enregistrée. À toi de publier.');return demarrer()
 },
 async oublier(){await noterCle('');notice('La clé n’est plus sur cet appareil. Efface-la aussi sur GitHub.')},
 'changer-cle':()=>noterCle(''),
 async ecouter(b,id){
  liberer(id);const d=await M.fiche(id),v=d&&A.voix(d).find(v=>A.vue(d,v)==='a-ecouter');if(!v)return change(id);
  if(!await M.agir('sons','getKey',v.exacte.sha256)){
   const donne=v.depart&&await M.agir('sons','getKey',v.depart.sha256);
   return dialogue('Le son de cette voix n’est plus sur cet appareil',donne?`<p>Son enregistrement d’origine est là : l’atelier peut la caler de nouveau.</p>${bouton(`recaler:${id}:${v.cle}`,'Caler de nouveau','at-faire')}`:`<p>Redonne son enregistrement : l’atelier la calera de nouveau.</p><a class="at-faire" href="#oeuvres/${e(id)}/texte/chants">Choisir l’enregistrement</a>`)
  }
  d.voix=v.exacte.id;await M.sauver(d);suivie=id;Oeuvres.ecouter(id)
 },
 async caler(b,id,cle){liberer(id);const d=await M.fiche(id);d.voix=A.voix(d).find(v=>v.cle===cle).exacte.id;await M.sauver(d);location.hash='oeuvres/'+id+'/caler'},
 /* Les œuvres que l'on vient d'ajouter partent aussitôt. */
 async lot(b,...ids){await aller('atelier');await lire();await Promise.all(ids.map(change));return gestes.envoyer(b,...ids)},
 envoyer(b,...ids){
  const l=ids.map(id=>la.get(id)).filter(x=>x?.etat==='a-envoyer'),voix=l.flatMap(x=>x.voix.filter(v=>v.vue==='a-envoyer')),octets=total(voix,'octets');
  if(!l.length)return;projet=l;if(l.length<2&&octets<1e8)return gestes.parti();
  dialogue(`Envoyer ${combien(l.length,'œuvre')}`,`<p>${combien(voix.length,'voix','voix')}, ${poids(octets)} : en Wi-Fi de préférence, et l’application ouverte jusqu’à la fin de l’envoi.</p><p>Personne ne les entend avant que tu les publies.</p>${bouton('parti','Envoyer à l’atelier','at-faire')}`)
 },
 async parti(){clore();for(const x of projet)await E.demander(x.id,'caler',x.voix.filter(v=>v.vue==='a-envoyer').map(v=>v.cle));return pousser()},
 async publier(b,...ids){if(!await preparer(ids))throw Error('Il n’y a rien à publier ici.')},
 async renvoyer(b,id){const m=E.de(id);if(m.geste==='publier')return gestes.publier(b,id);await E.demander(id,m.geste,m.cles,{refait:m.refait});return pousser()},
 async recaler(b,id,cle){await E.demander(id,'caler',cle?[cle]:la.get(id).voix.filter(v=>v.octets).map(v=>v.cle),{refait:true});return pousser()},
 async retirer(b,id,voix){await E.demander(id,'retirer',voix?[voix]:[],{adresse:la.get(id).publie.id});return pousser()},
 async oter(b,q){await E.demander('@'+q,'retirer',[],{adresse:q});return pousser()},
 async renoncer(b,id){const r=await E.renoncer(id);await change(id);notice({fait:'Envoi abandonné. L’œuvre est toujours là.',tard:'Trop tard : elle est déjà en ligne. Tu peux encore la retirer de la publication.',attend:'Envoi arrêté ici. Il s’effacera de l’atelier dès qu’Internet revient.'}[r])},
 async prive(b,id){
  const x=la.get(id),d=(liberer(id),await M.fiche(id));if(gardee(x)){delete d.prive;for(const s of Object.values(d.suivi||{}))delete s.seul}else d.prive=true;
  await M.sauver(d);if(d.prive)await E.renoncer(id);return change(id)
 },
 async garder(b,id,cle){liberer(id);const d=await M.fiche(id);d.suivi={...d.suivi,[cle]:{...d.suivi?.[cle],seul:!d.suivi?.[cle]?.seul}};await M.sauver(d);return change(id)},
 /* L'enregistrement d'origine a servi : la voix calée le remplace, et ce qu'on en a dit la suit. */
 async alleger(b,id){
  liberer(id);const d=await M.fiche(id),l=A.voix(d).filter(v=>v.depart&&v.exacte&&v.depart.id&&v.attente===undefined),partent=new Set(l.map(v=>v.depart.id)),sons=d.f.pistes.filter(p=>partent.has(p.id)).map(p=>p.sha256);
  const fiche=M.dossier({...d.fiche,voix:Object.fromEntries(A.voix(d).flatMap(({depart,exacte,style,source,accord})=>[depart,exacte].filter(p=>p&&!partent.has(p.id)).map(p=>[p.id,{style,source,accord}])))},d.f.pistes.filter(p=>!partent.has(p.id)));
  d.f={...d.f,pistes:d.f.pistes.filter(p=>!partent.has(p.id))};delete d.fiche;if(fiche)d.fiche=fiche;if(partent.has(d.voix))d.voix=d.f.pistes[0]?.id||'';
  await M.sauver(d);await M.menage(sons);await change(id);notice('C’est fait. La voix calée est toujours là.')
 },
 async effacer(b,n){await D.effacer(+n);return tourner(true)},
 async continuer(b,n){const a=E.ailleurs().find(a=>a.lot===+n);if(!a)return;await E.continuer(a);await lire();dessiner();return tourner(true)}
};
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-at]');if(!b||b.ariaBusy==='true')return;
 const [op,...ids]=b.dataset.at.split(':'),demande=!boite.contains(b)&&AVANT[op]?.(...ids);
 if(demande)return dialogue(demande[0],`<p>${demande[1]}</p>${bouton(b.dataset.at,demande[2],'at-faire')}`);
 if(AVANT[op])clore();
 b.ariaBusy='true';Promise.resolve().then(()=>gestes[op](b,...ids)).catch(err=>dire(phrase(A.mots(err)))).finally(()=>{b.ariaBusy=null})
});
document.addEventListener('submit',ev=>{if(ev.target.id==='at-essai'){ev.preventDefault();ev.target.querySelector('[data-at=cle]').click()}});
document.addEventListener('input',ev=>{if(ev.target.id==='at-cle')faute('')});

/* ---- L'espace ---- */

function mount(p,id){
 veiller();if(p!=='atelier')return;
 const l=[...new Set([id,suivie].filter(Boolean))];if(suivie)neuf($('#at-page'));      // on revient de l'écoute, le doigt encore sur « Juste »
 seule=id||'';suivie='';cherchee=la.has(id)?'':seule;montrer();if(!pret())return;
 Promise.all(l.map(change)).then(()=>{cherchee='';return demarrer()}).catch(err=>{panne=err;dessiner()})
}
/* À l'accueil : seulement quand quelque chose attend la personne. */
const accueil=()=>pret()?`<div class="t-grid at-rappel">${rappel()}</div>`:'';
/* Une voix vient d'être vérifiée : celle qu'il reste à écouter, dans cette œuvre d'abord ; null s'il n'y en a plus. */
async function suivante(id){
 if(!lue)await lire();await change(id);tourner();
 const x=[...la.values()].filter(x=>x.etat==='a-ecouter'&&!x.prive).sort((a,b)=>(b.id===id)-(a.id===id)||b.ouvert-a.ouvert)[0],v=x?.voix.find(v=>v.vue==='a-ecouter');
 return v?{id:x.id,titre:x.titre,nom:v.nom,reste:combien(v.ecouter,'passage')+', '+minutes(v.ecouter)}:null
}
/* L'œuvre quitte l'appareil : ce qui était en route pour elle s'arrête, sauf un retrait que l'on a demandé. */
async function renoncer(id){await(pres??=E.charger());if(E.de(id)?.geste!=='retirer')await E.renoncer(id);return change(id)}
/* Cette qaṣîda vient d'être publiée d'ici : le site ne l'a pas encore. */
async function arrive(adresse){if(!pret())return false;if(!lue)await lire();return [...la.values()].some(x=>x.publie?.id===adresse&&recente(x))||E.tous().some(x=>x.geste==='publier'&&x.adresse===adresse)}
/* Un enregistrement trop lourd pour une œuvre : il attend ici que l'atelier l'allège. avance(k) : où en est son empreinte. */
async function confier(b,duree,avance){
 const type=await Oeuvres.sorte(b)||'audio/mpeg',sha256=await AtelierEmpreinte(b,avance);confies.add(sha256);
 await G.agir('gros','put',b,sha256);return {id:crypto.randomUUID(),sha256,octets:b.size,duree,type}
}
inscrire('atelier',{nom:'L’atelier',onglet:'patrimoine',page:()=>'<section id="at-page" class="t-page oe-zone"></section><p id="at-dit" class="at-dit" role="status"></p>',mount,accueil});
return {pret,cle,sansCle,changerCle:()=>noterCle(''),attend,confier,suivante,renoncer,arrive}
})(ajouter);
