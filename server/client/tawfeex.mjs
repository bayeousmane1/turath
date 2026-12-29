// Tawfeex, les écrans : la navigation, les gestes, le fil, la discussion et le cahier du jour. Le Marché, les réservations, les profils et l'équipe
// sont dans tawfeex-ecrans.mjs ; répondre, écrire et envoyer dans tawfeex-ecrire.mjs ; les messages privés dans tawfeex-messages.mjs ; les règles sans écran dans tawfeex-regles.mjs ;
// les dessins dans tawfeex-art.mjs.
import * as A from './tawfeex-art.mjs';
import * as R from './tawfeex-regles.mjs';
import {poserEcrans} from './tawfeex-ecrans.mjs';
import {poserEcriture} from './tawfeex-ecrire.mjs';
import {poserMessages} from './tawfeex-messages.mjs';

const NS='http://www.w3.org/2000/svg';
export function icone(nom,cls=''){
 const s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class',('i '+cls).trim());s.setAttribute('aria-hidden','true');
 p.setAttribute('d',A.ICONES[nom]||A.ICONES.page);s.append(p);return s;
}
function trace(boite,cls,...chemins){
 const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox',boite);s.setAttribute('class',cls);s.setAttribute('aria-hidden','true');
 for(const [d,k] of chemins){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('class',k);s.append(p)}
 return s;
}
const ACCOLADE='M0 27C30 27 58 25 74 17C86 11 92 6 98 0C104 6 110 11 122 17C138 25 166 27 196 27';

export function creerTawfeex(o){
 const {h,message,explain}=o,racine=document.documentElement,m=R.memoire(o.store),cartes=new Map();
 const scene=h('div',{id:'tawfeex',hidden:true});o.main.before(scene);
 // Le serveur ne voit pas passer les photos, que l'hébergeur envoie lui-même : l'appareil lui dit combien il en a reçu, avec sa lecture suivante, sans dire lesquelles.
 const ANNONCE=new Set(['accueil','fil','marche','un','chercher','pouls']),recus=new Set(m.recus());let aDire=0,partout=false,rempli=0,caches=false;
 // Les gestes que le serveur refuse quand la publication, la réponse ou la personne n'est plus là.
 const GESTES=new Set(['aimer','garder','repondre','repliquer','utile','choisir','signaler','reserver','modifier','reponses','repliques','suivre']);
 const abrege=p=>/^[0-9a-f-]{36}\/([0-9a-f]{8})/.exec(p||'')?.[1]||'';
 const peser=(f,grand)=>{const n=abrege(grand?f.g:f.p);if(n&&!recus.has(n)){recus.add(n);aDire+=R.poids(f,grand)}};
 // Le serveur n'envoie d'exemples qu'à un écran qui les demande. On les masque sur cet appareil ; un profil ouvert exprès, ou ce qu'on a gardé, se lit toujours.
 // Et qui veut aider ne voit que de vraies questions : personne n'attend derrière les autres.
 const LISTES_LIBRES=new Set(['accueil','fil','marche','chercher']);
 const montrable=c=>reglages.exemples||!R.exemple(c.a)||R.exemple(moi()),aDemander=d=>R.exemple(moi())||d.mode!=='sans-reponse'&&(reglages.exemples||!!d.a||['gardes','miens'].includes(d.mode));
 async function lire(action,data={}){
  if(LISTES_LIBRES.has(action))data={ex:aDemander(data)?1:0,...data};
  const recu=ANNONCE.has(action)?Math.min(12e6,Math.round(aDire)):0,dits=recu?[...recus]:null;aDire-=recu;
  try{const v=await o.api().tawfeex(action,recu?{...data,recu}:data);if(recu)m.poserRecus(dits);return v}
  catch(x){aDire+=recu;if(x?.status===403&&GESTES.has(action))x.raison=action==='suivre'?'parti':'absent';throw x}
 }
 // Un retrait dont la réponse s'est perdue en route : c'est déjà fait, on enlève ce qui reste à l'écran.
 const oter=(action,id)=>lire(action,{id}).catch(x=>{if(x?.status===403)return null;throw x});
 const moi=()=>o.api()?.signedIn()?o.api().userId():'';
 // À qui est ce qui s'écrit ici. Une session finie n'y change rien : le texte reste à la même personne, il ne passe pas à la suivante.
 const auteur=()=>moi()||o.aQui();
 let reglages=m.reglages();

 // ---- Petits outils ----
 function bt(contenu,fn,cls='',attrs={}){
  const b=h('button',{type:'button',class:cls,...attrs},contenu);
  b.addEventListener('click',async e=>{
   e.stopPropagation();if(b.getAttribute('aria-busy'))return;
   try{const r=fn(e,b);if(r?.then){b.setAttribute('aria-busy','true');await r}}
   catch(x){echec(x)}
   finally{b.removeAttribute('aria-busy')}
  });
  return b;
 }
 // Ce que le serveur refuse, en une phrase utile.
 const RAISONS={'limite-jour':'Tu as beaucoup fait aujourd’hui. Reprends demain.','limite-demandes':'Tu as déjà dix demandes en attente. Attends une réponse, ou annules-en une.','medias':'Une pièce jointe n’a pas été acceptée. Retire-la, puis réessaie.',
  'incomplet':'Il manque quelque chose. Vérifie ce que tu as écrit.','profil':'Choisis d’abord le nom que verront les autres.','droits':'Confirme que tu as le droit de partager ce contenu.','prix':'Le prix vient de changer. Regarde-le de nouveau avant de confirmer.',
  'stock':'Le nombre d’exemplaires vient de changer. Vérifie-le, puis enregistre.','epuise':'Le dernier exemplaire vient d’être réservé.','ferme':'Cette personne ne prend pas de réservation pour le moment. Tu peux lui écrire.','repondue':'Quelqu’un a déjà répondu : la question reste une question.','etape':'Cette réservation vient d’avancer. Regarde où elle en est.','suspendue':'Cette publication est suspendue par l’équipe.',
  'relecture':'Ta réponse est déjà arrivée. L’équipe la relit avant de la montrer.','absent':'Cette publication n’est plus là, ou ne t’est plus ouverte.','parti':'Cette personne n’est plus là, ou vous ne pouvez plus vous suivre.','exemple':'C’est un exemple : personne n’attend derrière. Écris plutôt ta propre page.'};
 // Un compte d'exemple n'agit qu'avec les autres : l'administration, qui l'essaie, doit savoir pourquoi son geste n'a pas pris.
 const raison=x=>x?.raison==='exemple'&&R.exemple(moi())?'Un compte d’exemple n’agit qu’avec les autres exemples et avec toi. Reviens à ton compte pour cela.':RAISONS[x?.raison];
 // Un fichier refusé par le serveur n'est pas une panne de réseau : la place est comptée, par personne et par jour.
 const fichier=x=>[400,403].includes(x.status)?'Ta place pour les photos et les voix est pleine, ou tu en as beaucoup envoyé aujourd’hui. Regarde dans « Moi », ou réessaie demain.':x.status===413?'Ce fichier est trop lourd.':'La pièce jointe n’est pas partie. Réessaie dans un instant.';
 const dire=x=>x?.code==='session'?'Ta connexion a expiré. Reconnecte-toi pour continuer.':x?.code==='busy'?'Beaucoup de monde en ce moment. Réessaie dans quelques minutes.':x?.code==='fichier'?fichier(x):x?.name==='AbortError'?'Le réseau est trop lent. Réessaie.':raison(x)||explain(x);
 // Une connexion finie se renoue tout de suite, et l'on revient à la même page ; toute autre erreur se dit en une phrase.
 const ici=()=>visible?.intention?visible.intention:visible?.nom==='publier'?{action:'publier'}:visible?.post?{post:visible.post,action:'voir'}:visible?.membre?{membre:visible.membre,action:'voir'}:null;
 function echec(x,intention){if(x?.code==='session')o.demander(intention||ici(),'Ta connexion a expiré. Reconnecte-toi : ce que tu écrivais est gardé.');else message(dire(x))}
 // Poser des morceaux dans un élément, en sautant ceux qui n'existent pas.
 const mettre=(el,...x)=>{el.append(...x.flat(9).filter(y=>y!==null&&y!==undefined&&y!==false));return el};
 const img=(src,cls='',alt='',attrs={})=>h('img',{src,class:cls,alt,'aria-hidden':alt?null:'true',decoding:'async',draggable:'false',...attrs});
 const texte=(balise,cls,t,plus={})=>h(balise,{class:cls,dir:'auto',lang:R.arabe(t)?'ar':null,...plus},R.dores(R.typo(t)).map(x=>x.or?h('span',{class:'dore'},x.v):x.v));
 const motif=quel=>h('span',{class:'motif '+({rosace:'m12',cadre:'m10'}[quel]||''),'aria-hidden':'true'});
 const accolade=()=>trace('0 0 196 27','accolade',[ACCOLADE+'Z','plein'],[ACCOLADE,'filet']);
 const bosse=()=>trace('0 0 134 29','bosse',['M0 29C24 29 28 25 36 15C44 5 54 0 67 0S90 5 98 15C106 25 110 29 134 29Z','plein']);
 const maj=id=>{for(const e of document.querySelectorAll('[data-post="'+id+'"]'))e.maj?.()};
 // Une carte reçue remplace l'ancienne sans changer d'objet : le fil, la discussion et le Marché montrent la même.
 function recevoir(c){
  const d=cartes.get(c.id);if(!d){cartes.set(c.id,c);return c}
  const mr=d.mr;for(const k of Object.keys(d))if(!(k in c))delete d[k];
  Object.assign(d,c);if(!d.mr&&mr&&d.n)d.mr=mr;return d;
 }
 const recues=l=>(Array.isArray(l)?l:[]).filter(c=>c&&c.id).map(recevoir);

 // ---- Les pages ---- Quatre piles, une par onglet. Ouvrir ajoute une page ; revenir rend l'ancienne là où on l'avait laissée.
 const piles={fil:[],marche:[],messages:[],moi:[]};let onglet='fil',visible=null,garde=false;
 const page=(nom,titre,cls='')=>({nom,titre,el:h('section',{class:('ecran e-'+nom+' '+cls).trim(),'aria-label':titre,tabindex:'-1'})});
 const actif=()=>!scene.hidden;
 const figer=el=>{for(const v of el.querySelectorAll('video'))v.pause()};
 let passage=0;
 function montrer(p,sens=''){
  const avant=visible;visible=p;
  if(avant&&avant!==p){
   avant.haut=avant.el.scrollTop;avant.quitter?.();figer(avant.el);
   const fin=()=>{if(visible!==avant){avant.el.hidden=true;if(avant.partie)avant.el.remove()}};
   if(sens&&!calme()&&!avant.el.hidden){
    p.el.classList.remove('vient','revient');avant.el.classList.remove('vient','revient','part');
    if(sens==='retour'){avant.el.classList.add('part');setTimeout(()=>{avant.el.classList.remove('part');fin()},230)}else setTimeout(fin,300);
   }else fin();
  }
  if(!p.el.isConnected)scene.append(p.el);
  // Deux touches rapprochées : la seconde ne déclenche rien sur la page qui vient d'arriver.
  if(sens==='ouvre'){clearTimeout(passage);scene.classList.add('passe');passage=setTimeout(()=>scene.classList.remove('passe'),320)}
  p.el.hidden=false;if(sens==='ouvre'&&!calme()){p.el.classList.add('vient');setTimeout(()=>p.el.classList.remove('vient'),320)}
  ancien(false);p.el.scrollTop=p.haut||0;document.body.dataset.page=p.nom;peindreBarre();
  // Une voix continue si la page suivante a son bouton ; sinon elle s'arrête.
  if(voix.p&&![...p.el.querySelectorAll('[data-voix]')].some(e=>e.dataset.voix===voix.p))taire();
  p.revenir?.();t.pageVue?.();
  if(sens==='ouvre')p.el.focus({preventScroll:true});
  veiller();
 }
 const calme=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Les écrans du compte et de l'administration vivent dans « main » ; les nouveaux dans « tawfeex ». Un seul se voit.
 function ancien(oui){
  if(oui&&visible&&actif())visible.haut=visible.el.scrollTop;
  scene.hidden=oui;document.body.classList.toggle('tw',!oui);
  if(oui){taire();figer(scene);document.body.dataset.page='ancien';t.pageVue?.()}else delete document.body.dataset.ancien;
 }
 function ouvrir(p,ou){
  if(!actif())o.quitterAncien();
  if(ou&&ou!==onglet)onglet=ou;
  const pile=piles[onglet];if(!pile.length&&RACINES[onglet])pile.push(RACINES[onglet]());pile.push(p);
  // Au-delà de douze pages, la plus ancienne après l'accueil de l'onglet s'en va.
  if(pile.length>12){const [x]=pile.splice(1,1);x.partie=true;x.el.remove()}
  montrer(p,pile.length>1?'ouvre':'');return p;
 }
 // Retirer une page où qu'elle soit, sans toucher aux autres : elle a pu finir son travail pendant qu'on en lisait une autre.
 function oterPage(p){
  for(const k of Object.keys(piles))piles[k]=piles[k].filter(x=>x!==p);
  if(p.partie)return;
  p.partie=true;p.quitter?.();p.el.remove();if(visible===p)visible=null;
 }
 function oterPages(nom){for(const k of Object.keys(piles))piles[k]=piles[k].filter(p=>{if(p.nom!==nom||p===visible)return true;p.partie=true;p.el.remove();return false})}
 // Les pages sont à la personne qui les a ouvertes : elles se ferment toutes avec son compte, micro et minuteries compris.
 function oterTout(){const l=Object.values(piles).flat();for(const k of Object.keys(piles))piles[k]=[];visible=null;for(const p of l){p.partie=true;p.quitter?.();p.el.remove()}}
 function fermerPage(){
  const pile=piles[onglet],p=pile.at(-1);
  if(pile.length<2)return false;
  pile.pop();p.partie=true;montrer(pile.at(-1),'retour');return true;
 }
 // Le retour du téléphone, celui de la page et celui du navigateur font la même chose. Rend faux quand il n'y a plus rien derrière.
 function retour(){
  const d=[...document.querySelectorAll('dialog[open]')].pop();if(d){d.close();return true}
  if(!actif())return o.retourAncien()||rentrer();
  if(visible?.fermer&&visible.fermer()===false)return true;
  if(fermerPage())return true;
  if(onglet!=='fil'){aller('fil');return true}
  if(visible&&visible.el.scrollTop>900){visible.el.scrollTo({top:0,behavior:'smooth'});return true}
  return false;
 }
 const rentrer=()=>{if(!visible)return false;o.quitterAncien();montrer(visible);return true};
 const peutRevenir=()=>!!document.querySelector('dialog[open]')||!actif()||piles[onglet].length>1||onglet!=='fil';
 function veiller(){if(o.android||garde||!peutRevenir())return;garde=true;history.pushState({tawfeex:1},'')}
 if(!o.android)addEventListener('popstate',()=>{if(!garde)return;garde=false;if(retour())veiller();else history.back()});
 window.turathBack=()=>retour()?'1':'';

 const RACINES={fil:()=>pageFil(),marche:()=>t.pageMarche(),messages:()=>t.pageMessages(),moi:()=>t.pageMoi()};
 async function aller(nom){
  if(nom==='publier')return t.publier();
  if(nom==='messages'&&!await pouvoir('Connecte-toi pour écrire à un membre et lire tes messages.',{action:'messages'}))return;
  const pile=piles[nom];
  if(actif()&&onglet===nom&&pile.length){
   if(pile.length>1){for(const x of pile.splice(1)){x.partie=true;if(x!==visible)x.el.remove()}montrer(pile[0],'retour')}
   else if(pile[0].el.scrollTop>4)pile[0].el.scrollTo({top:0,behavior:calme()?'auto':'smooth'});
   else pile[0].rafraichir?.(true);
   return;
  }
  if(!actif())o.quitterAncien();
  onglet=nom;
  if(!pile.length)pile.push(RACINES[nom]());
  montrer(pile.at(-1));
 }

 // ---- La barre du bas ----
 const pastille=h('span',{class:'pastille',hidden:true}),aFaire=h('span',{class:'pastille',hidden:true}),etoile=img(A.bouton(),'astre');
 const chiffrer=(el,n)=>{el.hidden=!n;el.textContent=n>9?'9+':String(n)};
 function peindreBarre(){
  const ici=actif()?onglet:'moi',nom=o.profil()?.display_name||'';
  const lien=(id,ico,label)=>{
   const b=bt([ico,h('span',{},label)],()=>aller(id),id===ici&&!(id==='publier')?'ici':'',{'data-tab':id});
   if(id===ici)b.setAttribute('aria-current','page');return b;
  };
  const publie=bt([bosse(),etoile,h('span',{},'Publier')],()=>aller('publier'),'publier',{'data-tab':'publier'});
  o.nav.replaceChildren(lien('fil',icone('fil'),'Fil'),lien('marche',icone('marche'),'Marché'),publie,
   lien('messages',h('span',{class:'avec'},icone('messages'),pastille),'Messages'),lien('moi',h('span',{class:'avec'},nom?img(A.embleme(moi(),nom),'em'):icone('personne'),aFaire),'Moi'));
  o.nav.hidden=false;o.nav.className='barre';
 }
 // Ouvrir le Marché sur un choix précis : le rayon proposé par la recherche, ce qu'une alerte a trouvé.
 function etal(choix){if(!actif()||onglet!=='marche'||piles.marche.length!==1)void aller('marche');return piles.marche[0].choisir(choix)}
 let compte={a:0,m:0};
 // Ce qui attend l'équipe, sur « Moi » : personne d'autre ne le reçoit.
 const presser=n=>chiffrer(aFaire,n);
 function compter(p){
  const a=p?.a||0,n=p?.m||0;compte={a,m:n};chiffrer(pastille,n);presser(p?.e||0);
  for(const e of document.querySelectorAll('.cloche')){e.classList.toggle('vif',a>0);e.setAttribute('aria-label',a?'Activité, '+R.pluriel(a,'nouveauté'):'Activité')}
 }
 let pouls=null;
 async function battre(){if(document.hidden||!o.membre())return;try{compter(await lire('pouls'))}catch{}}
 function reveiller(){clearInterval(pouls);pouls=setInterval(battre,90000)}

 // ---- Pouvoir agir ---- Lire est libre. Agir demande un compte, puis un nom. On revient ensuite exactement au même geste.
 async function pouvoir(pourquoi,intention,nomVisible=false){
  if(!moi()){o.demander(intention,pourquoi);return false}
  if(!o.membre()){o.rejoindre(intention);return false}
  const p=o.profil();
  return p&&(!nomVisible||p.directory_visible)?true:nommer(p);
 }
 // Le nom que verront les autres : une feuille, une question. Rend vrai quand c'est fait.
 function nommer(p){
  return new Promise(ok=>{
   let fait=false;
   const nom=h('input',{name:'nom',maxlength:100,required:true,autocomplete:'name',value:p?.display_name||'',placeholder:'Ton nom','aria-label':'Ton nom'}),em=img(A.embleme(moi(),p?.display_name||'✦',true),'em-nom');
   nom.addEventListener('input',()=>{em.src=A.embleme(moi(),nom.value||'✦',true)});
   const f=o.form([h('div',{class:'nommer'},em,nom),h('p',{class:'doux'},'Les membres voient ton nom et ce que tu publies. Ton adresse reste privée.')],'Continuer',async()=>{
    await o.enregistrerProfil({display_name:nom.value.trim(),bio:p?.bio||'',languages:p?.languages||[],directory_visible:true});
    fait=true;d.close();
   });
   const d=o.sheet('Comment t’appelle-t-on ?',f,'tw-feuille',['Comment ',h('span',{class:'tenu'},'t’appelle-t-on ?')]);d.addEventListener('close',()=>{peindreBarre();ok(fait)},{once:true});
   if(!p?.display_name)nom.focus();
  });
 }

 // ---- Les gestes ---- L'écran répond tout de suite ; si le serveur refuse, il revient comme avant et dit pourquoi.
 async function basculer(c,cle,action,n){
  const avant=!!c[cle],nb=n?c[n]||0:0;
  c[cle]=!avant;if(n)c[n]=Math.max(0,nb+(avant?-1:1));maj(c.id);
  try{const r=await lire(action,{id:c.id,oui:!avant});if(n&&r&&Number.isInteger(r[n])){c[n]=r[n];maj(c.id)}}
  catch(x){c[cle]=avant;if(n)c[n]=nb;maj(c.id);throw x}
 }
 async function aimer(c,el){
  if(c.a===moi()){message('C’est ta publication : les autres peuvent l’aimer.');return}
  if(!await pouvoir('Connecte-toi pour aimer cette publication.',{post:c.id,action:'aimer'}))return;
  if(!c.jm&&el)eclat(el);
  await basculer(c,'jm','aimer','j');
 }
 async function garder(c){
  if(!await pouvoir('Connecte-toi pour garder cette publication et la retrouver plus tard.',{post:c.id,action:'garder'}))return;
  await basculer(c,'gm','garder');message(c.gm?'Gardé. Retrouve-le dans Moi › Gardés.':'Retiré de ce que tu gardes.');
 }
 // Un compte d'exemple n'attend personne : on le lit, on l'aime, on le garde. L'administration, qui les essaie, agit avec eux comme avec tout le monde ; eux aussi, entre eux.
 const lie=id=>R.exemple(moi())?R.exemple(id)||[true,id].includes(o.enVisite()||true):!R.exemple(id)||o.gerant();
 async function suivre(qui,nom,oui){
  nom=R.sansMention(nom);
  if(!lie(qui)){message(RAISONS.exemple);return}
  if(!await pouvoir('Connecte-toi pour suivre '+nom+'.',{membre:qui,action:'suivre'}))return;
  const poser=v=>{for(const c of cartes.values())if(c.a===qui)c.sm=v||undefined;for(const e of document.querySelectorAll('[data-suivre="'+qui+'"]'))e.maj?.(v)};
  poser(oui);
  try{await lire('suivre',{id:qui,oui});message(oui?'Tu suis '+nom+'.':'Tu ne suis plus '+nom+'.')}catch(x){poser(!oui);throw x}
 }
 function boutonSuivre(qui,nom,suivi,cls=''){
  if(!lie(qui))return null;
  nom=R.sansMention(nom);let etat=!!suivi;const b=bt('',()=>suivre(qui,nom,!etat),cls,{'data-suivre':qui});
  b.maj=v=>{etat=!!v;b.replaceChildren(icone(etat?'coche':'suivre'),etat?'Suivi':'Suivre');b.setAttribute('aria-pressed',String(etat));b.setAttribute('aria-label',etat?'Ne plus suivre '+nom:'Suivre '+nom)};
  b.maj(etat);return b;
 }
 async function ecrire(qui,c,amorce='',nom=''){
  if(!lie(qui)){message(RAISONS.exemple);return}
  if(!await pouvoir('Connecte-toi pour écrire en privé.',{membre:qui,post:c?.id,action:'ecrire',...(amorce?{amorce}:{})}))return;
  t.converser(qui,{propos:propos(c),amorce,nom:nom||c?.nom||''});
 }
 // Ce dont on parle dans une conversation : la publication, en quelques mots, avec de quoi la rouvrir.
 function propos(c){
  if(!c)return null;const f=(c.m||[]).find(x=>x.t!=='v');
  return {id:c.id,titre:R.couper(R.nu(c.t||c.x||''),140),prix:c.k==='a'?R.prix(c):'',image:f?(f.url||o.api().adresse(f.t==='f'?f.a:f.p)):A.gravure(R.encre(c),c.k==='a'?(R.RAYONS[c.r]||R.RAYONS.divers)[1]:c.k==='q'?'question':'plume'),amorces:c.k!=='a'?null:c.a===moi()?[]:R.AMORCES(c)};
 }
 // Un éclat d'étoiles d'or, là où le doigt s'est posé.
 function eclat(el,x,y){
  if(calme())return;const r=el.getBoundingClientRect?.()||{left:0,top:0,width:0,height:0};
  const e=h('span',{class:'eclat','aria-hidden':'true'},Array.from({length:8},()=>h('i',{})));
  e.style.left=(x??r.left+r.width/2)+'px';e.style.top=(y??r.top+r.height/2)+'px';document.body.append(e);setTimeout(()=>e.remove(),800);
 }

 // ---- Les cases d'une feuille ----
 const enTete=(titre,...fin)=>h('div',{class:'tete simple'},bt(icone('retour'),retour,'rond',{'aria-label':'Retour'}),h('h1',{},titre),fin);
 // Une case à remplir a son étiquette ; un choix parmi plusieurs est un groupe, pour qu'un doigt posé sur le titre ne coche rien.
 const libelle=(nom,el,aide)=>{const champ=el.matches('input,textarea,.avec-unite');return h(champ?'label':'div',{class:'libelle',role:champ?null:'group','aria-label':champ?null:nom},h('span',{},nom),el,aide?h('small',{},aide):null)};
 const puce=(ico,label,fn,ici=false,attrs={})=>bt([ico?icone(ico):null,label],fn,'puce'+(ici?' choisi':''),attrs);
 // Un choix parmi plusieurs, en pastilles. poser(valeur) à chaque toucher.
 function rangee(nom,valeurs,choisi,poser,cls=''){
  const el=h('div',{class:'rangee '+cls,role:'radiogroup','aria-label':nom});
  const peindre=()=>el.replaceChildren(...valeurs.map(([v,label,ico])=>puce(ico,label,()=>{choisi=v;poser(v);peindre()},v===choisi,{role:'radio','aria-checked':String(v===choisi)})));
  peindre();el.choisir=v=>{choisi=v;peindre()};return el;
 }
 const interrupteur=(titre,aide,oui,fn)=>{
  const i=h('input',{type:'checkbox',role:'switch',checked:oui});
  i.addEventListener('change',async()=>{i.disabled=true;try{await fn(i.checked)}catch(x){i.checked=!i.checked;echec(x)}finally{i.disabled=false}});
  return h('label',{class:'ligne-choix'},h('span',{},h('strong',{},titre),aide?h('small',{},aide):null),i,h('i',{class:'levier','aria-hidden':'true'}));
 };
 // Un motif d'un appui, quelques mots si l'on veut. lu() rend ce qui a été choisi.
 function motifs(liste,{aide='Précise en quelques mots (facultatif)',max=120}={}){
  const mots=h('input',{type:'text',maxlength:max,placeholder:aide,'aria-label':aide.replace(/ \(.*/,'')});let choisi='';
  const l=h('div',{class:'motifs',role:'radiogroup','aria-label':'Motif'},liste.map(x=>bt(x,(e,b)=>{choisi=choisi===x?'':x;for(const y of l.children)y.setAttribute('aria-checked',String(y===b&&!!choisi))},'puce',{role:'radio','aria-checked':'false'})));
  return {el:[l,mots],lu:()=>[choisi,mots.value.trim()].filter(Boolean).join(' · ').slice(0,max)};
 }

 async function copier(x,fait){try{await navigator.clipboard.writeText(x)}catch{throw Error('La copie n’a pas marché. Appuie longuement sur le texte pour le choisir.')}message(fait)}

 // Partir avec des changements non enregistrés : on demande. Rend faux, la page reste.
 function aGarder(p,enregistrer){
  o.sheet('Garder tes changements ?',[h('p',{},'Ils ne sont pas encore enregistrés.'),h('div',{class:'choix-final'},bt('Abandonner',()=>{p.fini=true;o.closeSheets();retour()},'bouton contour'),bt('Enregistrer',()=>{o.closeSheets();return enregistrer()},'bouton or'))],'tw-feuille');return false;
 }

 // ---- Une feuille de choix ----
 const choix=(ico,label,fn,sous='',cls='')=>bt([icone(ico),h('span',{},h('strong',{},label),sous?h('small',{},sous):null)],async()=>{o.closeSheets();await fn()},'choix '+cls,{'aria-label':label});
 const MOTIFS=['Publicité ou arnaque','Insulte ou harcèlement','Contenu choquant','Faux compte ou fausse information','Atteinte à la vie privée','Autre'];
 // Un même signalement partout : un motif d'un appui, quelques mots si l'on veut.
 function plainte(phrase,envoyer){
  const autre=h('textarea',{name:'motif',maxlength:260,rows:3,placeholder:'Explique en quelques mots (facultatif)','aria-label':'Précisions'});
  let motifChoisi='';
  const liste=h('div',{class:'motifs',role:'radiogroup','aria-label':'Motif'},MOTIFS.map(x=>bt(x,(e,b)=>{motifChoisi=x;for(const y of liste.children)y.setAttribute('aria-checked',String(y===b))},'puce',{role:'radio','aria-checked':'false'})));
  o.sheet('Signaler',o.form([h('p',{class:'doux'},phrase),liste,autre],'Envoyer',async()=>{
   if(!motifChoisi)throw Error('Choisis un motif.');
   await envoyer(motifChoisi+(autre.value.trim()?' · '+autre.value.trim():''));o.closeSheets();message('Merci. L’équipe va regarder.');
  }),'tw-feuille');
 }
 const signaler=(quoi,id,nom)=>plainte('L’équipe lira ton signalement. '+(R.sansMention(nom)||'La personne')+' ne saura pas qu’il vient de toi.',x=>lire('signaler',{quoi,id,motif:x}).catch(e=>{throw e?.raison?Error(dire(e)):e}));
 function bloquer(qui,nom,apres){
  nom=R.sansMention(nom);
  o.sheet('Bloquer '+nom+' ?',[h('p',{},'Vous ne verrez plus les publications l’un de l’autre et vous ne pourrez plus vous écrire. Tu peux débloquer depuis Moi › Mon profil.'),bt('Bloquer',async()=>{
   await o.api().block(qui);o.closeSheets();message('Blocage fait : '+nom+'.');for(const e of document.querySelectorAll('[data-auteur="'+qui+'"]'))e.remove();
   for(const [id,c] of cartes)if(c.a===qui)cartes.delete(id);await apres?.();
  },'bouton danger')],'tw-feuille');
 }
 // Depuis un compte d'exemple, un vrai membre ne se signale pas : l'administration revient d'abord au sien. Et l'on ne masque que ce qui se montre.
 const signalable=a=>lie(a)||!R.exemple(moi()),masquable=a=>R.exemple(a)&&reglages.exemples&&!R.exemple(moi());
 function menu(c){
  const mien=c.a===moi(),libre=lie(c.a),nom=R.sansMention(c.nom),t0=R.nu(R.uni(c.t,c.x));
  o.sheet(mien?'Ma publication':'Publication',[
   mien?choix('modifier','Modifier',()=>t.modifier(c)):choix('personne','Voir la page de '+R.prenom(nom),()=>t.profil(c.a)),
   c.k==='q'&&!c.et&&libre?choix('question','Demander une réponse',()=>inviter(c),'Invite jusqu’à cinq personnes'):null,
   mien&&c.k==='a'&&(!c.et||c.et==='published')?choix('panier',c.st?'Exemplaires : '+c.st:'Remettre en vente',()=>t.exemplaires(c)):null,
   c.k==='a'?choix('comparer',t.compare(c.id)?'Retirer de la comparaison':'Comparer',()=>t.ajouterComparer(c),'Trois annonces au plus'):null,
   !mien&&libre?choix(c.sm?'coche':'suivre',c.sm?'Ne plus suivre':'Suivre',()=>suivre(c.a,nom,!c.sm)):null,
   !mien&&libre?choix('messages','Écrire en privé',()=>ecrire(c.a,c)):null,
   choix('livre','Lire en grand',()=>lireEnGrand(c)),
   choix('page','Copier le texte',()=>copier(t0,'Texte copié.')),
   o.partager?choix('partager','Partager',()=>partager(c)):null,
   o.staff()&&!R.exemple(c.a)?choix('etoile',c.ep?'Ne plus épingler':'Épingler en haut du fil',()=>o.equipe(async()=>{if(!actif())rentrer();const oui=!c.ep;await lire('epingler',{id:c.id,jours:oui?7:0});if(oui)c.ep=true;else delete c.ep;message(oui?'Épinglé pour sept jours.':'Retiré du haut du fil.')}),'Équipe'):null,
   !mien&&signalable(c.a)?choix('drapeau','Signaler',async()=>{if(await pouvoir('Connecte-toi pour signaler.',{post:c.id}))signaler('post',c.id,nom)}):null,
   !libre&&masquable(c.a)?choix('oeil','Masquer les exemples',()=>montrerExemples(false),'Sur cet appareil. Tu pourras les remettre dans Moi'):null,
   !mien&&libre?choix('interdit','Bloquer '+R.prenom(nom),async()=>{if(await pouvoir('Connecte-toi pour bloquer un membre.',{post:c.id}))bloquer(c.a,nom,()=>{if(visible?.post===c.id)retour()})},'','grave'):null,
   mien?choix('corbeille','Retirer',()=>retirer(c),'','grave'):null],'tw-feuille');
 }
 // Inviter quelqu'un à répondre : pour la question d'un autre comme pour la sienne.
 async function inviter(c){if(await pouvoir('Connecte-toi pour demander une réponse à quelqu’un.',{post:c.id,action:'voir'}))o.askSheet({id:c.id,title:R.nu(c.t||'')})}
 function retirer(c){
  o.sheet('Retirer cette publication ?',[h('p',{},c.k==='a'?'Elle quitte le Marché. Les réservations en cours restent dans tes réservations.':'Elle disparaît avec ses réponses.'),bt('Retirer',async()=>{
   const r=await oter('retirer',c.id);void o.api().effacer(r?.effacer||[]).catch(()=>{});o.closeSheets();
   cartes.delete(c.id);for(const e of document.querySelectorAll('[data-post="'+c.id+'"]'))e.remove();
   if(visible?.post===c.id)retour();message('Publication retirée.');
  },'bouton danger')],'tw-feuille');
 }
 function partager(c){return o.partager?.(c)}
 function lireEnGrand(c){
  let n=Math.min(3,reglages.texte+1);
  const corps=h('article',{class:'grand-texte'},c.t?texte('h2','',c.t):null,c.x?texte('p','',c.x):null);
  const poser=d=>{n=Math.max(0,Math.min(3,n+d));corps.dataset.taille=n;moins.disabled=n===0;plus.disabled=n===3};
  const moins=bt('A−',()=>poser(-1),'puce',{'aria-label':'Texte plus petit'}),plus=bt('A+',()=>poser(1),'puce',{'aria-label':'Texte plus grand'});
  o.sheet('Lecture',[h('div',{class:'tailles'},moins,plus),corps],'tw-feuille haute');poser(0);
  if(c.lg)lire('un',{id:c.id}).then(r=>{if(r?.post){recevoir(r.post);corps.replaceChildren(c.t?texte('h2','',c.t):'',c.x?texte('p','',c.x):'')}}).catch(()=>{});
 }

 // ---- Les voix ---- Un seul lecteur pour toute l'application : lancer une voix arrête la précédente.
 const son=new Audio();son.preload='none';let voix={p:'',s:1},metronome=null;
 function etatVoix(){
  const d=Number.isFinite(son.duration)&&son.duration>0?son.duration:voix.s,p=Math.min(1,son.currentTime/(d||1)),joue=!!voix.p&&!son.paused&&!son.ended;
  for(const e of document.querySelectorAll('[data-voix]'))e.maj(e.dataset.voix===voix.p?{p:son.ended?0:p,joue}:{p:0,joue:false});
  if(joue&&!metronome)metronome=setInterval(etatVoix,90);if(!joue&&metronome){clearInterval(metronome);metronome=null}
 }
 for(const e of ['play','playing','pause','ended','emptied'])son.addEventListener(e,etatVoix);
 son.addEventListener('error',()=>{if(voix.p&&son.src){message('Cette voix ne se lit pas ici. Vérifie le réseau.');taire()}});
 async function jouer(p,src,s,debut=0){
  if(voix.p===p&&!debut){if(son.paused){figer(document);if(son.ended)son.currentTime=0;await son.play()}else son.pause();return}
  figer(document);
  if(voix.p!==p){voix={p,s};son.src=src;peser({t:'v',p,s})}
  try{await son.play();if(debut)son.currentTime=debut*(Number.isFinite(son.duration)?son.duration:s)}catch(x){if(x?.name!=='AbortError')throw Error('Cette voix ne se lit pas ici.')}
 }
 function taire(){son.pause();voix={p:'',s:1};etatVoix()}
 const srcDe=f=>f.url||o.api().adresse(f.p);
 // L'icône ne change qu'avec l'état : redessinée pendant qu'on appuie, elle ferait perdre l'appui d'une souris.
 const dessiner=(j,joue)=>{if(j.dataset.joue!==String(joue)){j.dataset.joue=joue;j.replaceChildren(icone(joue?'pause':'lecture','plein'))}};
 // Une voix ronde : le médaillon de l'auteur au centre de son onde.
 function voixRonde(f,c){
  const b=h('div',{class:'onde','data-voix':f.p||f.url},img(A.ondeRonde(f.o,'#c9b98a'),'fond'),img(A.ondeRonde(f.o,'#ffe9ad'),'fond lu'),img(A.embleme(c.a,c.nom,true),'em'),
   bt(icone('lecture','plein'),()=>{sonne=true;return jouer(f.p||f.url,srcDe(f),f.s)},'jouer',{'aria-label':'Écouter '+R.sansMention(c.nom)+', '+R.duree(f.s)}));
  const j=b.lastChild;b.maj=({p,joue})=>{b.style.setProperty('--p',p);b.classList.toggle('joue',joue);dessiner(j,joue)};
  return b;
 }
 // Une voix en ligne : dans une réponse ou avant de publier.
 function voixLigne(f,libelle){
  const temps=h('small',{},R.duree(f.s)),barre=h('span',{class:'ligne'},img(A.ondeDroite(f.o,'#b9a36a'),''),img(A.ondeDroite(f.o,'#c1932c'),'lu'));
  const j=bt(icone('lecture','plein'),()=>jouer(f.p||f.url,srcDe(f),f.s),'jouer',{'aria-label':(libelle||'Écouter la voix')+', '+R.duree(f.s)});
  const b=h('div',{class:'vocale','data-voix':f.p||f.url},j,barre,temps);
  barre.addEventListener('click',e=>{e.stopPropagation();const r=barre.getBoundingClientRect();void jouer(f.p||f.url,srcDe(f),f.s,Math.max(.01,(e.clientX-r.left)/r.width)).catch(x=>message(dire(x)))});
  b.maj=({p,joue})=>{b.style.setProperty('--p',p);dessiner(j,joue);temps.textContent=R.duree(p?f.s*p:f.s)};
  return b;
 }
 let sonne=false; // vrai dès qu'une voix a été lancée à la main : « Défiler » peut alors enchaîner les suivantes

 // ---- Les photos et les vidéos ---- La couleur moyenne d'abord, l'image ensuite. En mode économe, ou pour tout le monde quand le mois est presque épuisé, on touche pour voir ; sauf ce qui est déjà sur l'appareil.
 // Les images des exemples sont livrées avec l'application : sur Android elles sont déjà là ; sur le site, seul le choix de la personne les fait attendre.
 const livree=p=>/^exemples\//.test(p||'');
 const auToucher=f=>!f.url&&(livree(f.p||f.a)?reglages.eco&&!o.android:(reglages.eco||partout)&&!recus.has(abrege(f.p||f.a)));
 function cliche(f,{grand=false,alt='',attend=false,direct=false,film=false}={}){
  const i=h('img',{alt,decoding:'async',loading:grand?null:'lazy',draggable:'false',width:f.w||null,height:f.h||null}),b=h('span',{class:'cliche'},i);
  b.style.backgroundColor=f.c||'#0a4132';
  const charger=()=>{i.src=f.url||o.api().adresse(grand?f.g:f.p||f.a)};
  i.addEventListener('load',()=>{b.classList.add('la');if(!f.url)peser(f,grand)});i.addEventListener('error',()=>b.classList.add('perdue'));
  // L'image d'une vidéo n'a pas besoin de ce bouton : celui de la lecture est déjà là.
  if(auToucher(f)&&!grand&&!direct){if(!film)b.append(bt([icone('photo'),'Voir'],(e,x)=>{x.remove();charger()},'verre voir'))}else if(attend)b.venir=charger;else charger();
  return b;
 }
 const vue=f=>f.t==='f'?{p:f.a,g:f.a,w:f.w,h:f.h,c:f.c}:f;
 function film(f,alt){
  const b=h('div',{class:'film'},cliche(vue(f),{alt,film:true}),bt(icone('lecture','plein'),()=>{
   taire();peser(f);const v=h('video',{src:srcDe(f),controls:true,playsinline:true,autoplay:true,'aria-label':alt||'Vidéo'});
   v.addEventListener('error',()=>message('Cette vidéo ne se lit pas ici.'));v.addEventListener('play',()=>{taire();for(const w of document.querySelectorAll('video'))if(w!==v)w.pause()});b.replaceChildren(v);
  },'jouer',{'aria-label':'Lire la vidéo, '+R.duree(f.s)}),h('small',{class:'verre temps'},R.duree(f.s)));
  return b;
 }
 // En grand, seules la photo regardée et ses voisines se chargent ; les autres viennent à mesure qu'on glisse.
 function approcher(cases,n){for(const k of reglages.eco||partout?[n]:[n,n+1,n-1]){const b=cases[k]?.querySelector('.cliche');if(b?.venir){const f=b.venir;b.venir=null;f()}}}
 // Plusieurs photos glissent d'un doigt ; les points disent où l'on est.
 function album(c,{grand=false}={}){
  // Quand on économise, la page montre la petite photo, celle du fil : la grande attend qu'on l'ouvre.
  if(reglages.eco||partout)grand=false;
  const l=(c.m||[]).filter(f=>f.t==='i'||f.t==='f'),alt=R.couper(R.nu(c.t||c.x||'Photo'),120);
  const g=h('div',{class:'glisse album'},l.map((f,i)=>f.t==='f'?film(f,alt):h('div',{class:'case'},cliche(f,{grand,attend:grand,alt:l.length>1?alt+' · '+(i+1)+' sur '+l.length:alt}))));
  if(grand)approcher(g.children,0);
  if(l.length<2)return g;
  const pts=h('span',{class:'points','aria-hidden':'true'},l.map((_,i)=>h('i',{class:i?'':'ici'})));
  g.addEventListener('scroll',()=>{const n=Math.round(g.scrollLeft/(g.clientWidth||1));[...pts.children].forEach((x,i)=>x.classList.toggle('ici',i===n));if(grand)approcher(g.children,n)},{passive:true});
  return h('div',{class:'album-boite'},g,pts);
 }
 function agrandir(c,i=0){
  const l=(c.m||[]).filter(f=>f.t==='i');if(!l.length)return;
  const g=h('div',{class:'glisse'},l.map(f=>h('div',{class:'case'},cliche(f,{grand:true,attend:true,alt:R.nu(c.t||'Photo')})))),d=h('dialog',{class:'loupe','aria-label':'Photo en grand'},bt(icone('fermer'),()=>d.close(),'rond verre',{'aria-label':'Fermer'}),g);
  d.addEventListener('close',()=>d.remove(),{once:true});
  // Deux touches rapprochées agrandissent ; encore deux, et la photo reprend sa taille.
  let dernier=0;d.addEventListener('click',e=>{const k=e.target.closest('.case');if(!k)return;const n=e.timeStamp;if(n-dernier<320){k.classList.toggle('pres');dernier=0}else dernier=n});
  document.body.append(d);d.showModal();g.scrollLeft=i*d.clientWidth;approcher(g.children,i);veiller();
  g.addEventListener('scroll',()=>approcher(g.children,Math.round(g.scrollLeft/(g.clientWidth||1))),{passive:true});
 }

 // ---- Les morceaux d'une publication ----
 const medaille=(c,grand=false)=>img(A.embleme(c.a,c.nom,grand),'em');
 const sceau=()=>img(A.sceau(),'sceau','Savant vérifié');
 const mention=()=>h('span',{class:'mention'},'Exemple');
 // Un nom et son sceau. La mention d'un compte d'exemple le suit, ou ouvre la ligne du dessous quand le nom a besoin de la place : jamais l'un sans l'autre.
 const nomSeul=(id,nom,sv)=>[h('span',{dir:'auto'},R.exemple(id)?R.sansMention(nom):nom),sv?sceau():null];
 const nomme=(id,nom,sv)=>[...nomSeul(id,nom,sv),R.exemple(id)?mention():null];
 const precise=(id,mots)=>R.exemple(id)?[mention(),mots?' '+mots:'']:mots;
 function qui(c,sous,fin){
  return h('div',{class:'qui'},bt(medaille(c),()=>t.profil(c.a),'rien',{'aria-label':'Page de '+R.sansMention(c.nom),tabindex:'-1'}),
   bt([h('b',{},nomSeul(c.a,c.nom,c.sv)),h('small',{},precise(c.a,sous))],()=>t.profil(c.a),'rien nom'),fin);
 }
 const sous=c=>[c.ep?'Épinglé':'',c.s,c.v,R.age(c),c.mo?'modifié':''].filter(Boolean).join(' · ');
 const plusDe=c=>bt(icone('points'),()=>menu(c),'rien plus',{'aria-label':'Options de la publication'});
 function etat(c){
  if(!c.et)return null;const mien=c.a===moi();
  return h('div',{class:'etat'},h('strong',{},c.et==='withdrawn'&&c.k==='a'?'Retirée du Marché':R.SITUATIONS[c.et]||c.et),c.co?h('span',{},c.co):null,
   mien&&c.et==='offer'?bt('Voir le prix proposé',()=>t.annonce(c.id),'puce'):corrigeable(c)?bt('Corriger et renvoyer',()=>t.modifier(c),'puce'):null);
 }
 // L'équipe a donné son motif : l'auteur corrige, et la publication repart en relecture.
 const corrigeable=c=>c.a===moi()&&(c.et==='rejected'||c.et==='paused'&&!!c.co);
 function gestes(c,{principal=true}={}){
  const n=(ico,x,label,fn,cls='')=>{const b=bt([icone(ico),x?h('span',{},x):null],fn,cls);b.setAttribute('aria-label',label);return b};
  const g=h('div',{class:'gestes'});
  g.maj=()=>{
   const coeur=n('coeur',c.j?R.compte(c.j):'',(c.jm?'Ne plus aimer':'Aimer')+(c.j?', '+R.pluriel(c.j,'j’aime','j’aime'):''),(e,b)=>aimer(c,b),c.jm?'aime':'');coeur.setAttribute('aria-pressed',String(!!c.jm));
   const garde=n('garder','',c.gm?'Ne plus garder':'Garder',()=>garder(c),c.gm?'garde':'');garde.setAttribute('aria-pressed',String(!!c.gm));
   const libre=lie(c.a);
   g.replaceChildren(coeur,n('repondre',c.n?R.compte(c.n):'',c.n?R.pluriel(c.n,'réponse'):libre?'Répondre':'Lire',()=>discussion(c.id,{repondre:!c.n&&libre})),garde,
    ...(o.partager?[n('partager','','Partager',()=>partager(c))]:[]),
    ...(principal&&c.k==='q'?[libre?bt(c.a===moi()?'Voir':'Répondre',()=>discussion(c.id,{repondre:c.a!==moi()}),'bouton or'):bt('À mon tour',()=>t.publier({k:'q',s:c.s}),'bouton or',{'aria-label':'À mon tour de poser une question'})]:[]));
  };
  g.maj();return g;
 }
 // La meilleure réponse, sur sa feuille : celle que l'auteur a retenue, sinon la plus utile.
 function meilleure(c){
  const r=c.mr;
  if(!r)return h('div',{class:'feuille reponse vide'},accolade(),h('p',{},c.a===moi()||!lie(c.a)?'Personne n’a encore répondu.':'Personne n’a encore répondu. Tu connais la réponse ?'),
   c.a===moi()&&!c.et?bt('Demander à quelqu’un',()=>inviter(c),'lire'):null);
  return h('div',{class:'feuille reponse'},accolade(),r.ch?img(A.cachet(),'cachet'):null,h('span',{class:'sur'},r.ch?'La réponse retenue':'La meilleure réponse'),
   r.x?texte('p','',r.x):null,r.vx&&!r.x?h('p',{class:'en-voix'},icone('micro'),'Une réponse en voix, '+R.duree(r.vx)):null,
   h('div',{class:'qui'},img(A.embleme(r.a,r.nom),'em'),h('div',{class:'nom'},h('b',{},nomSeul(r.a,r.nom,r.sv)),h('small',{},precise(r.a,r.u?R.pluriel(r.u,'personne')+' '+(r.u>1?'aidées':'aidée'):'Réponse'))),
    h('span',{class:'lire'},c.n>1?'Les '+R.compte(c.n):'Lire',icone('droite'))));
 }
 const grandit=c=>'t'+R.taille(c.k==='q'?c.t:R.uni(c.t,c.x));
 // Une publication du fil, en pleine largeur. Toucher la page ouvre la discussion ; chaque bouton garde son geste.
 function publication(c){
  const images=(c.m||[]).filter(f=>f.t==='i'||f.t==='f'),parole=(c.m||[]).find(f=>f.t==='v'),ton=R.encre(c);
  const el=h('article',{class:'page','data-post':c.id,'data-auteur':c.a,'data-ton':ton}),g=gestes(c);
  const suite=c.lg?h('span',{class:'lire'},'Lire la suite',icone('droite')):null;
  if(c.k==='a'){
   el.classList.add('photo');mettre(el,images.length?album(c):h('div',{class:'grave aplat'},img(A.gravure(ton,(R.RAYONS[c.r]||R.RAYONS.divers)[1]))),h('div',{class:'voile haut'},qui(c,'Au Marché · '+sous(c),plusDe(c))),
    h('div',{class:'voile bas'},h('strong',{class:'prix'},R.prix(c)),texte('h2','dit t3',c.t),h('span',{class:'ou'},c.v?[icone('lieu'),c.v]:null,c.e?[' · ',R.ETATS[c.e]]:null),g));
  }else if(images.length){
   const f=images[0],ratio=Math.max(.72,Math.min(1.28,(f.h||3)/(f.w||4)));
   el.classList.add('photo');el.style.setProperty('--ratio',ratio);
   const t1=c.t||c.x||'';
   mettre(el,album(c),h('div',{class:'voile haut'},qui(c,(c.k==='q'?'Question · ':'')+sous(c),plusDe(c))),h('div',{class:'voile bas'},t1?texte('h2','dit '+(R.taille(t1)<3?'t3':'t4'),t1):null,c.t&&c.x?texte('p','suite',c.x):null,suite,parole?voixLigne(parole):null,g));
  }else if(c.k==='q'){
   el.classList.add('aplat','question');
   mettre(el,motif(R.decor(c)),img(A.filigrane(),'astre-trait'),qui(c,sous(c),[h('span',{class:'genre'},'Question'),plusDe(c)]),texte('h2','dit '+grandit(c),c.t),c.x?texte('p','suite',c.x):null,suite,
    parole?voixLigne(parole):null,meilleure(c),g);
  }else if(parole){
   el.classList.add('aplat','parole');
   mettre(el,motif(R.decor(c)),qui(c,sous(c),plusDe(c)),voixRonde(parole,c),h('div',{class:'dit t3'},R.uni(c.t,c.x)?texte('span','',R.uni(c.t,c.x)):'Une voix de '+R.duree(parole.s)),suite,g);
  }else{
   el.classList.add('aplat','texte','d-'+R.decor(c));
   mettre(el,motif(R.decor(c)),R.decor(c)==='cadre'?cadre():null,texte('p','dit '+grandit(c),R.uni(c.t,c.x)),suite,h('div',{class:'bas'},qui(c,sous(c),plusDe(c))),g);
  }
  const e=etat(c);if(e)el.append(e);
  el.addEventListener('click',x=>{if(!x.target.closest('button,a,video,input')&&!String(getSelection()))c.k==='a'?t.annonce(c.id):discussion(c.id)});
  el.maj=g.maj;guetter(el);return el;
 }
 const cadre=()=>h('span',{class:'cadre','aria-hidden':'true'},Array.from({length:4},()=>img(A.coin())));
 // Deux petits partages voisins tiennent côte à côte : le fil respire.
 const petit=c=>c.k==='p'&&!c.et&&!c.ep&&!c.lg&&(c.m||[]).length===1&&c.m[0].t!=='f'&&R.nu(R.uni(c.t,c.x)).length<=52;
 function demie(c){
  const f=c.m[0],t1=R.uni(c.t,c.x),ton=R.encre(c),nom=R.sansMention(c.nom),marque=R.exemple(c.a)?h('span',{class:'badge exemple'},'Exemple'):null;
  const el=bt(f.t==='i'?[cliche(f,{alt:R.nu(t1)}),marque,h('span',{class:'legende'},t1?texte('b','',t1):null,h('small',{},nom))]:[marque,motif(R.decor(c)),h('span',{class:'onde'},img(A.ondeRonde(f.o,'#ffe9ad'),'fond'),img(A.embleme(c.a,c.nom),'em')),
    h('span',{class:'legende'},texte('b','',t1||'Une voix'),h('small',{},nom+' · '+R.duree(f.s)))],()=>discussion(c.id),f.t==='i'?'demie':'demie aplat',{'data-post':c.id,'data-auteur':c.a,'data-ton':ton,'aria-label':(f.t==='i'?'Photo de ':'Voix de ')+R.sansMention(c.nom)+(t1?', '+R.nu(t1):'')+(R.exemple(c.a)?', exemple':'')});
  guetter(el);return el;
 }
 // Une publication lue pendant plus d'une seconde descend la prochaine fois.
 const lues=new IntersectionObserver(l=>{for(const x of l){clearTimeout(x.target.vu);if(x.isIntersecting)x.target.vu=setTimeout(()=>{m.voir(x.target.dataset.post);lues.unobserve(x.target)},1300)}},{threshold:.55});
 const guetter=el=>lues.observe(el);

 // ---- Le fil ----
 function rayonMarche(l){
  return h('section',{class:'rayon'},h('header',{},h('h2',{},'Au Marché'),bt(['Tout voir',icone('droite')],()=>aller('marche'),'lire')),h('div',{class:'glisse'},l.map(c=>t.offre(c))));
 }
 function rayonMembres(l){
  return h('section',{class:'rayon'},h('header',{},h('h2',{},'À suivre'),bt(['Annuaire',icone('droite')],()=>t.annuaire(),'lire')),h('div',{class:'glisse'},l.map(x=>h('div',{class:'membre-carte'},
   bt([img(A.embleme(x.id,x.nom,true),'em'),h('b',{},nomSeul(x.id,x.nom,x.sv)),h('small',{},precise(x.id,x.sv?'Savant vérifié':x.ut?R.pluriel(x.ut,'personne')+' '+(x.ut>1?'aidées':'aidée'):x.bio||'Membre'))],()=>t.profil(x.id),'rien'),
   boutonSuivre(x.id,x.nom,x.sm,'puce')))));
 }
 // Avant la première page d'un compte d'exemple : ce que c'est, et une place pour la sienne.
 const modeles=(x,titre='Des pages pour t’inspirer',mots='Les comptes marqués « Exemple » sont inventés. La prochaine vraie page peut être la tienne.',geste=[icone('plume'),'Écrire la mienne'])=>
  h('section',{class:'modeles'},h('h2',{},titre),h('p',{},mots),h('div',{class:'cote'},bt(geste,()=>t.publier(x),'bouton or petit'),bt('Masquer les exemples',()=>montrerExemples(false),'lire')));
 async function montrerExemples(oui){
  // On quitte la page d'un exemple qu'on masque : la liste d'où l'on vient le montre mieux.
  if(!oui&&visible&&(R.exemple(visible.membre)||R.exemple(cartes.get(visible.post)?.a)))retour();
  m.regler({exemples:oui});habiller();message(oui?'Les exemples sont de retour.':'Exemples masqués. Tu peux les remettre dans Moi, sous « Lecture ».');
  relireListes();if(visible&&!visible.trier&&!visible.post&&!visible.membre)await visible.rafraichir?.();
 }
 // Des exemples viennent d'entrer dans Tawfeex ou d'en sortir : chaque liste ouverte se relit, devant ou dessous.
 function relireListes(){for(const l of Object.values(piles))for(const p of l)void p.trier?.()}
 function bienvenue(){
  return h('section',{class:'page aplat bienvenue','data-ton':'emeraude'},motif('rosace'),img(A.astre('emeraude'),'grand-astre'),h('h2',{class:'dit t3'},'Demande, partage, trouve.'),
   h('p',{},'Tout se lit sans compte. Rejoins Tawfeex pour répondre, publier et vendre. C’est gratuit.'),bt('Rejoindre Tawfeex',()=>o.demander({action:'moi'},'Un compte, un nom, et c’est parti.'),'bouton or'));
 }
 const attente=n=>Array.from({length:n},(_,i)=>h('div',{class:'page aplat attente','data-ton':['emeraude','nuit','bordeaux'][i%3],'aria-hidden':'true'},h('i',{}),h('i',{}),h('i',{})));
 const rienIci=(ico,titre,phrase,...actions)=>h('div',{class:'rien-ici'},img(A.arche('emeraude',ico)),h('h2',{},titre),phrase?h('p',{},phrase):null,actions);
 // La connexion a expiré : relire la page n'y changerait rien. On se reconnecte, et elle se relit d'elle-même.
 const EXPIREE='Ta connexion a expiré. Reconnecte-toi pour retrouver cette page.';
 const retenter=(x,fn,cls)=>x?.code==='session'?bt('Me reconnecter',()=>o.demander(null,EXPIREE),cls):bt('Réessayer',fn,cls);
 const panne=(x,fn)=>rienIci(x?.code==='session'?'personne':'monde',x?.status||x?.code==='busy'?'Un instant':'Hors connexion',x?.code==='session'?EXPIREE:dire(x),retenter(x,async()=>await o.renouer()||fn(),'bouton or'));
 const LISTES={toi:['Pour toi','astre','emeraude'],questions:['Questions','question','nuit'],suivis:['Suivis','suivre','violet'],recents:['Récents','horloge','canard'],'sans-reponse':['À toi d’aider','don','corail'],partages:['Partages','plume','bordeaux']};
 function pageFil(){
  const p=page('fil','Le fil de Tawfeex'),el=p.el,tete=h('div',{class:'tete'}),accueil=h('div',{class:'une'}),avis=h('div',{class:'avis-fil'}),portes=h('div',{class:'glisse portes',role:'tablist','aria-label':'Choisir le fil'}),liste=h('div',{class:'liste'}),pied=h('div',{class:'pied-fil'}),neuf=bt([icone('fil'),'Nouvelles pages'],()=>{poser(p.attend);p.attend=null;neuf.hidden=true;el.scrollTo({top:0,behavior:calme()?'auto':'smooth'})},'verre neuf');
  neuf.hidden=true;
  let filtre={mode:'toi',s:''},apres=null,vol=0,charge=false,dernier=null,themes=[],montres=new Set(),dites=false;
  const entete=()=>tete.replaceChildren(...[o.maison?bt([icone('retour'),img(A.marque())],o.maison,'retour',{'aria-label':'Revenir à TURÂTH'}):null,h('h1',{},'Tawfeex',h('span',{lang:'ar','aria-hidden':'true'},'توفيق')),
   bt(icone('recherche'),()=>t.chercher(),'rond',{'aria-label':'Rechercher'}),
   moi()||o.suspendue()?bt(icone('cloche'),()=>t.activite(),'rond cloche',{'aria-label':'Activité'}):bt('Entrer',()=>o.demander({action:'moi'}),'bouton or petit')].filter(Boolean));
  // Qui arrive sans compte lit tout de suite à quoi sert cette page ; une inscription restée en chemin se reprend d'un appui.
  function peindreAvis(){
   const visiteur=!moi()&&!o.suspendue(),e=visiteur?m.etape():null;
   avis.replaceChildren(...[visiteur?h('p',{class:'devise'},h('b',{},'Demande, partage, trouve.'),' Tout se lit sans compte.'):null,
    partout&&!reglages.eco?h('p',{class:'devise'},h('b',{},'Beaucoup de monde ce mois-ci.'),' Touche une photo pour la voir.'):null,
    rempli>=60&&o.staff()?bt([icone('sante'),h('span',{},'La formule Supabase est remplie à '+rempli+' %.'),h('b',{},rempli>=85?'Agrandir':'Voir')],()=>o.equipe(()=>t.sante()),'etape'):null,
    e?bt([icone('cadenas'),h('span',{},{confirm:'Il reste à confirmer ton adresse.','verify-login':'Ton code de connexion t’attend.',reset:'Ton nouveau mot de passe t’attend.'}[e.mode]),h('b',{},'Entrer le code')],()=>o.reprendreEtape(e),'etape'):null].filter(Boolean));
  }
  // L'en-tête s'efface quand on descend, et revient dès qu'on remonte un peu.
  let y0=0;
  el.addEventListener('scroll',()=>{const y=Math.max(0,el.scrollTop),d=y-y0;if(Math.abs(d)<7&&y>8)return;tete.classList.toggle('loin',d>0&&y>150);tete.classList.toggle('posee',y>8);y0=y},{passive:true});
  function peindrePortes(){
   const arc=(cle,label,ico,ton,fn)=>{const ici=cle===(filtre.s||filtre.mode);return bt([img(A.arche(ton,ico,ici),'ar'),h('span',{},label)],fn,ici?'theme choisi':'theme',{role:'tab','aria-selected':String(ici)})};
   const x=portes.scrollLeft,[toi,...listes]=Object.entries(LISTES).filter(([k])=>k!=='suivis'||o.membre()).map(([k,[l,i,c]])=>arc(k,l,i,c,()=>choisir({mode:k,s:''})));
   portes.replaceChildren(toi,bt([img(A.arche('nuit','defiler'),'ar'),h('span',{},'Le cahier')],()=>defiler(),'theme',{'aria-label':'Le cahier du jour, une page à la fois'}),...listes,
    ...R.portes(themes,m.sujets()).map(x=>arc(x.s,x.s,x.icone,x.ton,()=>choisir({mode:'toi',s:x.s}))),arc('+','Mes sujets','plus','ivoire',()=>t.mesSujets(()=>{peindrePortes();recharger()})));
   portes.scrollLeft=x;
  }
  function choisir(f,force=false){
   if(!force&&f.mode===filtre.mode&&f.s===filtre.s){el.scrollTo({top:0,behavior:'smooth'});return}
   filtre=f;peindrePortes();el.scrollTop=0;liste.replaceChildren(...attente(2));void recharger();
  }
  // Poser une page du fil : les publications, deux petites côte à côte, un rayon du Marché après la deuxième, des membres après la sixième.
  function elements(l,debut,extra={}){
   const r=[];let n=debut,vitrine=Infinity;
   const rayon=(cle,dessin)=>{const x=extra[cle];extra[cle]=null;if(x?.length>1)r.push(dessin(x))};
   for(let i=0;i<l.length;i++){
    const c=l[i],s=l[i+1];
    // Tout ce qui vient de vrais membres passe avant le premier exemple, et l'explication avant les annonces inventées.
    if(!dites&&R.exemple(c.a)&&!R.exemple(moi())){dites=true;rayon('marche',rayonMarche);rayon('membres',rayonMembres);vitrine=n+2;r.push(modeles({s:filtre.s,...(filtre.mode==='questions'?{k:'q'}:{})}))}
    if(petit(c)&&s&&petit(s)&&R.exemple(c.a)===R.exemple(s.a)){r.push(h('div',{class:'double'},demie(c),demie(s)));i++;n+=2}else{r.push(publication(c));n++}
    if(n>=2)rayon('marche',rayonMarche);
    if(n>=6)rayon('membres',rayonMembres);
    if(n>=vitrine)rayon('vitrine',rayonMarche);
    if(extra.accueillir&&n>=extra.accueillir){r.push(bienvenue());extra.accueillir=0}
   }
   rayon('marche',rayonMarche);rayon('membres',rayonMembres);if(extra.accueillir)r.push(bienvenue());
   return r;
  }
  function poser(v,fini=true){
   const l=R.ordonner(recues(v.posts).filter(montrable),{vus:m.vus(),sujets:filtre.s?[]:m.sujets()}),mode=filtre.mode;
   dites=false;montres=new Set(l.map(c=>c.id));dernier=l.at(-1)||null;apres=v.apres||null;p.posts=l;
   if(v.themes){themes=v.themes;peindrePortes()}
   const accueil=mode==='toi'&&!filtre.s;
   const offres=recues(v.marche).filter(c=>!montres.has(c.id)&&montrable(c)),vraie=c=>!R.exemple(c.a)||R.exemple(moi());
   const extra=accueil?{marche:offres.filter(vraie),vitrine:offres.filter(c=>!vraie(c)),membres:v.membres,accueillir:o.membre()?0:l.length?1:0}:{};
   liste.replaceChildren(...elements(l,0,extra));
   if(!l.length&&fini)liste.append(vide(mode));
   finir();
  }
  function vide(mode){
   if(mode==='suivis')return rienIci('suivre','Personne à suivre pour l’instant','Suis un auteur depuis sa page : ses publications t’attendront ici.',bt('Trouver des membres',()=>t.annuaire(),'bouton or'));
   if(mode==='sans-reponse')return rienIci('don','Aucune question n’attend','Reviens plus tard, ou pose la tienne.',bt('Voir les questions',()=>choisir({mode:'questions',s:''}),'bouton or'));
   return rienIci('plume',filtre.s?'Rien encore sur « '+filtre.s+' »':'Le cahier est ouvert','La première page peut être la tienne.',bt('Écrire',()=>t.publier({s:filtre.s}),'bouton or'));
  }
  function finir(){
   pied.replaceChildren(...(apres?[h('span',{class:'tourne','aria-hidden':'true'},img(A.marque('#c1932c')))]:p.posts?.length>3?[h('p',{},'Tu as tout lu.'),h('div',{class:'cote'},bt('Remonter',()=>el.scrollTo({top:0,behavior:calme()?'auto':'smooth'}),'puce'),bt('Poser une question',()=>t.publier({k:'q'}),'puce'))]:[]));
  }
  async function recharger(doux=false,muet=false){
   const id=++vol,f=filtre,accueil=f.mode==='toi'&&!f.s;charge=true;
   try{
    const v=accueil?await lire('accueil',{n:16}):await lire('fil',{mode:f.mode,s:f.s,n:16});
    if(id!==vol)return;
    if(accueil){partout=v.doigt===true;caches=v.ex===0;rempli=v.plein||0;peindreAvis();m.poserAccueil(moi(),{posts:v.posts,marche:v.marche,themes:v.themes,membres:v.membres,doigt:partout,...(caches?{ex:0}:{})});compter(v.pouls);t.menage(v.menage)}
    // On ne change pas la page sous les yeux de quelqu'un qui lit : un bouton annonce les nouvelles pages.
    if(doux&&el.scrollTop>240&&p.posts?.length){if((v.posts||[]).slice(0,6).some(c=>!montres.has(c.id))){p.attend=v;neuf.hidden=false}else recues(v.posts).forEach(c=>maj(c.id))}
    else{neuf.hidden=true;p.attend=null;poser(v)}
    p.le=Date.now();
   }catch(x){if(id!==vol)return;if(liste.querySelector('[data-post]')&&doux){if(!muet&&!o.suspendue())message(dire(x))}else{liste.replaceChildren(panne(x,()=>{liste.replaceChildren(...attente(2));return recharger()}));pied.replaceChildren()}}
   finally{if(id===vol){charge=false;reveil()}}
  }
  async function continuer(){
   if(charge||!apres)return;const id=vol,f=filtre;charge=true;
   try{
    const v=await lire('fil',{mode:f.mode,s:f.s,n:16,apres});if(id!==vol)return;
    const l=R.ordonner(recues(v.posts).filter(c=>!montres.has(c.id)),{vus:m.vus(),sujets:f.s?[]:m.sujets(),dernier});
    for(const c of l)montres.add(c.id);dernier=l.at(-1)||dernier;apres=v.apres||null;p.posts.push(...l);liste.append(...elements(l,100));finir();
   }catch(x){if(id===vol)pied.replaceChildren(h('p',{},dire(x)),retenter(x,()=>{finir();charge=false;return continuer()},'puce'));return}
   finally{if(id===vol)charge=false}
   reveil();
  }
  const oeil=new IntersectionObserver(l=>{if(l.some(x=>x.isIntersecting))void continuer()},{root:el,rootMargin:'1100px'}),reveil=()=>{oeil.unobserve(pied);oeil.observe(pied)};
  p.peindre=()=>{entete();peindreAvis();peindrePortes()};
  p.rafraichir=(force)=>{if(force||Date.now()-(p.le||0)>120000)return recharger(!force)};
  p.revenir=()=>{peindreAvis();void p.rafraichir();presenter()};
  p.choisir=choisir;p.recharger=recharger;p.filtre=()=>filtre;
  // Les exemples partent ou reviennent : ce qui est à l'écran se range d'abord, et reste là si le réseau manque.
  p.trier=()=>{p.haut=0;el.scrollTop=0;poser(filtre.mode==='toi'&&!filtre.s&&m.accueil(moi())||{posts:p.posts||[],apres},false);return recharger(true,true)};
  accueil.append(avis,portes);p.peindre();el.append(tete,accueil,neuf,liste,pied);tirer(el,()=>recharger());
  const garde0=m.accueil(o.suspendue()?null:moi());
  if(garde0){partout=garde0.doigt===true;caches=garde0.ex===0;peindreAvis();poser(garde0,false);p.le=0}else liste.append(...attente(2));
  return p;
 }
 // Tirer vers le bas pour rafraîchir.
 function tirer(el,fn){
  const roue=h('span',{class:'roue','aria-hidden':'true'},img(A.marque('#c1932c')));el.prepend(roue);
  let y0=null,d=0,x0=0;
  el.addEventListener('touchstart',e=>{y0=el.scrollTop<=0&&e.touches.length===1?e.touches[0].clientY:null;x0=e.touches[0].clientX;d=0},{passive:true});
  el.addEventListener('touchmove',e=>{
   if(y0===null)return;const dy=e.touches[0].clientY-y0;
   if(Math.abs(e.touches[0].clientX-x0)>Math.abs(dy)||el.scrollTop>0){d=0;roue.style.setProperty('--d',0);return}
   d=Math.max(0,Math.min(1.3,dy/150));roue.style.setProperty('--d',d);
  },{passive:true});
  el.addEventListener('touchend',async()=>{
   if(y0===null)return;y0=null;
   if(d>=1){roue.classList.add('va');try{await fn()}finally{roue.classList.remove('va')}}
   roue.style.setProperty('--d',0);d=0;
  });
 }

 // ---- La discussion ----
 function champ(attrs){
  const z=h('textarea',{rows:1,dir:'auto',...attrs}),ajuster=()=>{z.style.height='auto';if(z.scrollHeight)z.style.height=Math.min(z.scrollHeight,190)+'px'};
  z.addEventListener('input',ajuster);z.ajuster=ajuster;return z;
 }
 // Les réponses sous une publication : la retenue ou la plus utile d'abord, leurs réactions, la suite à la demande.
 function filReponses(id,carte,quai){
  let tri='',reponses=[],suite=false,cachees=0;
  const l=h('div',{class:'fil-rep','aria-live':'polite'}),bas=h('div',{class:'pied-fil'});
  const fil={el:h('div',{class:'bloc-rep'},l,bas),viser:null,poser(v){reponses=v.reponses||[];suite=!!v.suite;cachees=v.cachees||0;peindre()},
   // Renvoyée après une coupure, la même réponse remplace la première : elle ne se voit jamais deux fois.
   ajouter(r){const i=reponses.findIndex(x=>x.id===r.id);if(i<0){reponses.push(r);const c=carte();c.n=(c.n||0)+1;maj(id)}else reponses[i]=r;peindre(r.id)},montrer(x){l.replaceChildren(x);bas.replaceChildren()},attendre(){l.replaceChildren(h('div',{class:'attente-rep','aria-hidden':'true'}))}};
  function peindre(vers){
   const c=carte(),q=c.k==='q',mien=c.a===moi(),vide=c.k==='a'?h('p',{class:'doux marges'},'Aucune question pour l’instant.'):!lie(c.a)?rienIci(q?'question':'repondre',q?'Une question qui attend':'Aucun commentaire',q?'Quand tu poses la tienne, les réponses arrivent ici.':'Quand tu écris la tienne, les commentaires arrivent ici.'):rienIci(q?'question':'repondre',q?'Personne n’a encore répondu':'Aucun commentaire',q&&mien?'Invite quelqu’un qui connaît le sujet.':'Le premier mot peut être le tien.',q&&mien&&!c.et?bt('Demander une réponse',()=>inviter(c),'bouton or'):null);
   l.replaceChildren(...(reponses.length?[reponses.length>2?h('div',{class:'tri',role:'tablist'},[['','Les plus utiles'],['recentes','Les plus récentes']].map(([k,x])=>bt(x,async()=>{const v=await lire('reponses',{id,...(k?{tri:k}:{})});tri=k;fil.poser(v)},'puce'+(k===tri?' choisi':''),{role:'tab','aria-selected':String(k===tri)}))):null,
    q&&mien&&!reponses.some(r=>r.ch)&&reponses.some(r=>r.a!==moi())?h('p',{class:'doux conseil-rep'},icone('coche'),h('span',{},'Une réponse t’a servi ? Touche « Retenir » : elle passe en tête, et la personne qui l’a écrite le saura.')):null,...reponses.map(reponse)]:cachees?[]:[vide]).filter(Boolean));
   if(cachees)l.append(rienIci('cadenas',R.pluriel(cachees,'réponse')+' entre membres','Connecte-toi pour '+(cachees>1?'les':'la')+' lire.',bt('Entrer',()=>o.demander({post:id}),'bouton or')));
   // La suite se demande par ce qu'on a déjà : une réponse aimée ou retirée entre-temps ne fait ni trou ni doublon.
   bas.replaceChildren(...[suite?bt('Voir plus de réponses',async()=>{const v=await lire('reponses',{id,...(tri?{tri}:{}),vus:reponses.slice(-900).map(r=>r.id)});reponses.push(...v.reponses.filter(r=>!reponses.some(x=>x.id===r.id)));suite=!!v.suite;peindre()},'puce'):null,
    q&&mien&&!c.et&&reponses.length?bt('Demander à quelqu’un d’autre',()=>inviter(c),'puce'):null].filter(Boolean));
   if(vers)l.querySelector('[data-reponse="'+vers+'"]')?.scrollIntoView({block:'center',behavior:calme()?'auto':'smooth'});
  }
  function reponse(r){
   const c=carte(),mien=r.a===moi(),libre=lie(c.a)&&lie(r.a),el=h('article',{class:'feuille rep'+(r.ch?' retenue':'')+(r.sv?' savant aplat':''),'data-reponse':r.id,'data-auteur':r.a,'data-ton':r.sv?'nuit':null});
   const utile=bt('',(e,b)=>voter(r,b),'utile');
   r.dessiner=()=>{utile.replaceChildren(icone('coeur',r.um?'plein':''),h('span',{},r.u?R.compte(r.u):'Utile'));utile.setAttribute('aria-pressed',String(!!r.um));utile.setAttribute('aria-label',(r.um?'Ne plus trouver utile':'Trouver utile')+(r.u?', '+R.pluriel(r.u,'voix','voix'):''))};r.dessiner();
   const ech=h('div',{class:'echanges'}),images=(r.m||[]).filter(f=>f.t==='i'),parole=(r.m||[]).find(f=>f.t==='v');
   const menuEchange=x=>o.sheet('Réaction',[x.a===moi()?choix('corbeille','Retirer',async()=>{await oter('retirer-replique',x.id);r.rs=r.rs.filter(y=>y!==x);r.rn--;peindreEchanges()},'','grave'):choix('drapeau','Signaler',async()=>{if(await pouvoir('Connecte-toi pour signaler.',{post:id}))signaler('replique',x.id,x.nom)})],'tw-feuille');
   const echange=x=>h('div',{class:'echange','data-auteur':x.a},bt(img(A.embleme(x.a,x.nom),'em'),()=>t.profil(x.a),'rien',{'aria-label':'Page de '+R.sansMention(x.nom)}),h('div',{},h('b',{},nomSeul(x.a,x.nom)),h('small',{},precise(x.a,R.age(x))),texte('p','',x.x)),bt(icone('points'),()=>menuEchange(x),'rien plus',{'aria-label':'Options de la réaction'}));
   const peindreEchanges=()=>ech.replaceChildren(...(r.rs||[]).map(echange),...(r.rn>(r.rs||[]).length?[bt('Voir les '+r.rn+' réactions',async()=>{r.rs=await lire('repliques',{id:r.id});r.rn=r.rs.length;peindreEchanges()},'lire')]:[]));
   peindreEchanges();r.echanger=x=>{r.rs=[...(r.rs||[]),x];r.rn=(r.rn||0)+1;peindreEchanges()};
   el.append(...[r.sv?motif('rosace'):null,r.ch?accolade():null,r.ch?img(A.cachet(),'cachet'):null,r.ch?h('span',{class:'sur'},'La réponse retenue'):null,qui(r,R.age(r),bt(icone('points'),()=>menuReponse(r),'rien plus',{'aria-label':'Options de la réponse'})),r.x?texte('p','corps',r.x):null,parole?voixLigne(parole,'Écouter '+r.nom):null,
    images.length?h('div',{class:'photos',on:{click:e=>{const k=e.target.closest('.case');if(k)agrandir({m:images,t:'Photo de '+R.sansMention(r.nom)},[...k.parentNode.children].indexOf(k))}}},album({...r,t:'Photo de '+R.sansMention(r.nom)},{grand:true})):null,r.c?h('div',{class:'source'},icone('source'),h('span',{dir:'auto'},r.c)):null,
    h('div',{class:'pied-rep'},libre&&!mien?utile:mien||r.u?h('span',{class:'utile','aria-label':R.pluriel(r.u||0,'voix','voix')},icone('coeur'),h('span',{},R.compte(r.u||0))):null,libre?bt([icone('repondre'),h('span',{},'Réagir')],()=>{fil.viser?.();quai().viser(r)},'rien'):null,c.k==='q'&&c.a===moi()&&!mien?bt([icone('coche'),h('span',{},r.ch?'Annuler le choix':'Retenir')],()=>choisir(r),'rien'):null),ech].filter(Boolean));
   return el;
  }
  async function voter(r,b){
   if(!await pouvoir('Connecte-toi pour dire que cette réponse t’a servi.',{post:id}))return;
   const avant=!!r.um,n=r.u||0;r.um=!avant;r.u=n+(avant?-1:1);r.dessiner();if(!avant)eclat(b);
   try{r.u=(await lire('utile',{id:r.id,oui:!avant})).u;r.dessiner()}catch(x){r.um=avant;r.u=n;r.dessiner();throw x}
  }
  async function choisir(r){
   const oui=!r.ch;await lire('choisir',{id:r.id,oui});for(const x of reponses)x.ch=undefined;if(oui){r.ch=true;reponses=[r,...reponses.filter(x=>x!==r)]}
   peindre(r.id);message(oui?'Réponse retenue. '+R.prenom(r.nom)+' va le voir.':'Choix annulé.');
  }
  function menuReponse(r){
   const mien=r.a===moi(),c=carte();
   o.sheet('Réponse de '+R.sansMention(r.nom),[mien?null:choix('personne','Voir la page de '+R.prenom(r.nom),()=>t.profil(r.a)),mien||!lie(r.a)?null:choix('messages','Écrire en privé',()=>ecrire(r.a,c)),r.x?choix('page','Copier le texte',async()=>{await navigator.clipboard.writeText(R.nu(r.x));message('Texte copié.')}):null,
    mien?choix('corbeille','Retirer ma réponse',async()=>{const v=await oter('retirer-reponse',r.id);void o.api().effacer(v?.effacer||[]).catch(()=>{});reponses=reponses.filter(x=>x!==r);c.n=Math.max(0,(c.n||1)-1);maj(id);peindre()},'','grave')
     :signalable(r.a)?choix('drapeau','Signaler',async()=>{if(await pouvoir('Connecte-toi pour signaler.',{post:id}))signaler('reponse',r.id,r.nom)}):null],'tw-feuille');
  }
  return fil;
 }
 // Au bas d'une page ouverte par un lien partagé : TURÂTH, en deux phrases. Jamais dans l'application installée.
 const autour=id=>{const a=o.arrivee();return a?.id===id?h('aside',{class:'autour aplat','data-ton':'nuit'},motif('rosace'),img(A.astre('emeraude'),'astre'),
  h('div',{},h('b',{},'Tawfeex fait partie de TURÂTH'),h('p',{},'Le Coran expliqué, les heures de prière, les wirds, le Khatm Kamil. Gratuit, sans publicité.')),bt(a.mots,()=>a.aller(),'bouton or')):null};
 // Et tout en haut, pour qui n'a pas de compte : où l'on est, et comment entrer.
 const bandeau=id=>o.arrivee()?.id===id&&!moi()?h('div',{class:'bandeau'},img(A.astre('emeraude')),h('div',{},h('b',{},'Tawfeex'),h('small',{},'Demande, partage, trouve.')),bt('Entrer',()=>o.demander({post:id,action:'voir'}),'bouton or petit')):null;
 function discussion(id,{repondre=false}={}){
  const connue=cartes.get(id);if(connue?.k==='a')return t.annonce(id,{repondre});
  const p=page('discussion','Discussion');p.post=id;let c=connue;
  const invite=h('div',{class:'quai',hidden:true}),sujet=h('div',{class:'sujet aplat'}),quai=t.quaiReponse(()=>c,r=>fil.ajouter(r)),fil=filReponses(id,()=>c,()=>quai),barreHaut=(...x)=>h('div',{class:'barre-haut'},bt(icone('retour'),retour,'rien',{'aria-label':'Retour'}),x);
  p.el.append(...[bandeau(id),sujet,fil.el,autour(id),quai.el,invite].filter(Boolean));p.fermer=()=>quai.annuler();p.quitter=()=>quai.quitter();p.repondre=()=>{if(!c||lie(c.a))quai.ouvrir()};p.aPerdre=()=>quai.aPerdre();
  // Sous un exemple, personne n'attend de réponse : on propose d'écrire la sienne, sur le même sujet.
  const poserQuai=()=>{const x=!lie(c.a),q=c.k==='q';quai.el.hidden=x;invite.hidden=!x;if(x)invite.replaceChildren(bt([icone(q?'question':'plume'),q?'Poser ma question':'Écrire ma page'],()=>t.publier({k:q?'q':'p',s:c.s}),'bouton or'))};
  function peindreSujet(){
   const images=(c.m||[]).filter(f=>f.t!=='v'),parole=(c.m||[]).find(f=>f.t==='v'),g=gestes(c,{principal:false}),ton=R.encre(c);
   sujet.dataset.ton=ton==='ivoire'?'emeraude':ton;
   sujet.replaceChildren(...[motif(R.decor(c)),barreHaut(qui(c,sous(c),[c.a!==moi()?boutonSuivre(c.a,c.nom,c.sm,'puce verre suivre-haut'):null,plusDe(c)])),
    c.t?texte('h1','dit t'+Math.max(2,R.taille(c.t)),c.t):null,c.x?texte('p','corps'+(c.t?'':' seul'),c.x):null,c.lg?h('p',{class:'doux'},'Chargement de la suite…'):null,
    images.length?h('div',{class:'photos'},album(c,{grand:true})):null,parole?voixLigne(parole,'Écouter '+R.sansMention(c.nom)):null,
    c.am?bt([icone('photo'),premieres(c)],(e,b)=>anciennes(c,b),'puce verre'):null,g,etat(c)].filter(Boolean));
   sujet.dataset.post=id;sujet.maj=g.maj;
   sujet.querySelector('.photos')?.addEventListener('click',e=>{const k=e.target.closest('.case');if(k)agrandir(c,[...k.parentNode.children].filter(x=>x.matches('.case')).indexOf(k))});
  }
  async function charger(){
   const v=await lire('un',{id});
   if(v.absent){
    cartes.delete(id);sujet.dataset.ton='emeraude';sujet.replaceChildren(barreHaut());quai.el.remove();invite.remove();
    fil.montrer(rienIci(v.membres?'cadenas':'page',v.membres?'Entre membres':'Cette page n’est plus là',v.membres?'Cette publication se lit avec un compte Tawfeex.':'Elle a été retirée.',v.membres?bt('Entrer',()=>o.demander({post:id}),'bouton or'):bt('Revenir au fil',()=>aller('fil'),'bouton or')));return;
   }
   c=recevoir(v.post);
   // C'est une annonce : sa page prend la place de celle-ci, si on la regarde encore.
   if(c.k==='a'){const devant=visible===p;oterPage(p);return devant?t.annonce(id,{repondre}):undefined}
   poserQuai();
   peindreSujet();quai.peindre();m.voir(id);fil.poser(v);
  }
  if(c){peindreSujet();poserQuai();quai.peindre()}else{sujet.dataset.ton='emeraude';sujet.append(barreHaut(),h('div',{class:'attente-sujet','aria-hidden':'true'},h('i',{}),h('i',{}),h('i',{})));quai.el.hidden=true}
  fil.attendre();p.rafraichir=()=>charger();
  charger().then(()=>{if(repondre&&visible===p&&c?.k!=='a')p.repondre()}).catch(x=>fil.montrer(panne(x,()=>charger())));
  return ouvrir(p);
 }
 // Les photos des premières publications sont encore dans la base : on les demande une fois, au toucher. D'autres ont pu s'ajouter depuis.
 const premieres=c=>'Voir '+(c.m?(c.am>1?'les '+c.am+' premières photos':'la première photo'):c.am>1?'les '+c.am+' photos':'la photo');
 async function anciennes(c,b){
  if(!await pouvoir('Connecte-toi pour voir ces photos.',{post:c.id}))return;
  const l=(await o.api().market('media',{id:c.id})).filter(x=>/^data:(image\/(jpeg|png|webp)|video\/(mp4|webm));base64,/.test(x));
  b.replaceWith(h('div',{class:'photos'},l.map(x=>x.startsWith('data:video')?h('video',{src:x,controls:true,playsinline:true,preload:'metadata'}):h('img',{src:x,alt:R.nu(c.t||'Photo')}))));
 }

 // ---- Défiler : le cahier du jour ---- Vingt pages au plus, puis une fin. Une page à la fois, d'un geste du pouce.
 async function defiler(){
  const p=page('defiler','Le cahier du jour'),el=p.el,fil=piles.fil[0];
  const compte=h('span',{},''),jauge=h('i',{}),haut=h('div',{class:'haut-cahier'},bt(icone('fermer'),retour,'rond verre',{'aria-label':'Fermer le cahier'}),h('span',{class:'verre compte'},compte,jauge));
  el.append(haut,h('div',{class:'folio aplat attente','data-ton':'nuit'},h('i',{}),h('i',{})));ouvrir(p);
  let posts=(fil?.posts||[]).filter(montrable),apres=null;
  if(posts.length<20)try{const v=await lire('fil',{mode:'toi',n:30});posts=[...posts,...recues(v.posts)];apres=v.apres}catch(x){if(!posts.length){el.replaceChildren(haut,panne(x,()=>{retour();return defiler()}));return}}
  let folios=R.cahier(posts,{vus:m.vus()}),ici=-1;
  const vide=()=>el.replaceChildren(haut,rienIci('plume','Le cahier est vide','Écris la première page.',bt('Écrire',()=>t.publier(),'bouton or')));
  if(!folios.length)return vide();
  let vues=folios.map(folio);const fin=h('section',{class:'folio aplat fin','data-ton':'emeraude'},motif('rosace'),img(A.astre('emeraude'),'grand-astre'),h('div',{class:'jadwal'},h('h2',{class:'dit t3'},'C’est la fin du cahier.'),h('p',{},'Garde ce qui t’a plu, ou ajoute ta page.'),
   h('div',{class:'cote'},bt('Revenir au fil',retour,'bouton or'),bt('Écrire',()=>t.publier(),'bouton contour'))));
  el.replaceChildren(haut,...vues,fin);
  const regard=new IntersectionObserver(l=>{
   for(const x of l)if(x.isIntersecting){
    const i=x.target===fin?folios.length:vues.indexOf(x.target);if(i===ici)continue;ici=i;
    compte.textContent=i<folios.length?(i+1)+' sur '+folios.length:'Fin';jauge.style.setProperty('--part',Math.min(1,(i+1)/folios.length));
    taire();const c=folios[i];if(!c)continue;m.voir(c.id);
    const f=(c.m||[]).find(f=>f.t==='v');if(f&&sonne)void jouer(f.p,srcDe(f),f.s).catch(()=>{});
   }
  },{root:el,threshold:.62});
  for(const x of [...vues,fin])regard.observe(x);
  // Les exemples masqués d'ici quittent le cahier : on est à la fin des vraies pages.
  p.trier=()=>{
   if(folios.every(montrable))return;
   folios.forEach((c,i)=>{if(!montrable(c)){regard.unobserve(vues[i]);vues[i].remove()}});vues=vues.filter((x,i)=>montrable(folios[i]));folios=folios.filter(montrable);
   if(folios.length){ici=-1;regard.unobserve(fin);regard.observe(fin)}else vide();
  };
 }
 function folio(c){
  const images=(c.m||[]).filter(f=>f.t==='i'||f.t==='f'),parole=(c.m||[]).find(f=>f.t==='v'),t1=c.k==='q'||c.k==='a'||images.length&&c.t?c.t:R.uni(c.t,c.x),ton=R.encre(c)==='ivoire'?'nuit':R.encre(c);
  const el=h('article',{class:'folio aplat','data-post':c.id,'data-auteur':c.a,'data-ton':ton}),corps=[];
  const signe=h('div',{class:'signe'},qui(c,sous(c),c.a!==moi()?boutonSuivre(c.a,c.nom,c.sm,'rien suivre'):null));
  const n=parole?160:260,dit=texte('h2','dit '+(R.taille(t1)<=2?'t2':R.taille(t1)===3?'t3':'t4'),R.nu(t1).length>n?R.nu(t1).slice(0,n).replace(/\s+\S*$/,'')+'…':t1);
  const long=c.lg||R.nu(t1).length>n||(c.k==='q'&&c.x)?bt(['Lire la suite',icone('droite')],()=>discussion(c.id),'lire'):null;
  if(images.length){el.classList.add('plein');corps.push(images[0].t==='f'?film(images[0],R.nu(t1)):cliche(images[0],{alt:R.nu(t1)}),h('div',{class:'pied-folio'},c.k==='a'?h('strong',{class:'prix'},R.prix(c)):null,t1?dit:null,c.k==='p'&&c.t&&c.x?texte('p','suite',c.x):null,long,signe))}
  else if(parole)corps.push(motif(R.decor(c)),voixRonde(parole,c),h('div',{class:'pied-folio'},t1?dit:null,signe));
  else corps.push(motif(R.decor(c)),img(A.astre(ton),'grand-astre'),h('div',{class:'jadwal'},c.k==='q'?h('span',{class:'genre'},'Question'):c.k==='a'?h('strong',{class:'prix'},R.prix(c)):null,dit,long,signe));
  const marge=h('div',{class:'marge'});
  const grain=(ico,x,label,fn,cls='')=>{const b=bt([h('span',{class:'grain'},icone(ico,cls==='aime'||cls==='garde'?'plein':'')),x?h('span',{},x):null],fn,cls);b.setAttribute('aria-label',label);return b};
  marge.maj=()=>marge.replaceChildren(...[grain('coeur',c.j?R.compte(c.j):'',c.jm?'Ne plus aimer':'Aimer',(e,b)=>aimer(c,b.firstChild),c.jm?'aime':''),c.k==='a'?grain('marche','','Voir l’annonce',()=>t.annonce(c.id)):grain('repondre',c.n?R.compte(c.n):'',c.n?R.pluriel(c.n,'réponse'):lie(c.a)?'Répondre':'Lire',()=>discussion(c.id,{repondre:!c.n&&lie(c.a)})),
   grain('garder','',c.gm?'Ne plus garder':'Garder',()=>garder(c),c.gm?'garde':''),o.partager?grain('partager','','Partager',()=>partager(c)):null,grain('points','','Options',()=>menu(c))].filter(Boolean));
  marge.maj();el.append(...corps,marge);el.maj=marge.maj;
  let dernier=0;el.addEventListener('click',e=>{if(e.target.closest('button,video'))return;const k=e.timeStamp;if(k-dernier<320){dernier=0;eclat(el,e.clientX,e.clientY);if(!c.jm)void aimer(c).catch(x=>message(dire(x)))}else dernier=k});
  return el;
 }

 // ---- L'apparence ----
 function habiller(){
  reglages=m.reglages();const nuit=reglages.theme==='nuit'||(reglages.theme==='auto'&&o.sombre());
  racine.dataset.theme=nuit?'nuit':'clair';racine.dataset.texte=reglages.texte;
  // Le bord de l'écran prend la couleur de la page.
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',nuit?'#04120d':'#f8f3e6');
 }
 matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',habiller);habiller();
 // Le clavier du téléphone : la barre s'efface, la page garde sa hauteur visible.
 let plein=0;const v=window.visualViewport;
 function mesurer(){const n=v?v.height*(v.scale||1):innerHeight;if(innerWidth!==mesurer.l){plein=0;mesurer.l=innerWidth}plein=Math.max(plein,n);racine.style.setProperty('--haut',Math.round(n)+'px');document.body.classList.toggle('clavier',plein-n>150);document.body.classList.toggle('deux',innerWidth>=760&&plein>500);
  racine.style.setProperty('--decale',(v&&(v.scale||1)<=1.01?Math.round(v.offsetTop):0)+'px')}
 (v||window).addEventListener('resize',mesurer);v?.addEventListener('scroll',mesurer);mesurer();
 document.addEventListener('visibilitychange',()=>{if(document.hidden){son.pause();figer(document)}else{void battre();if(actif())visible?.rafraichir&&visible.nom==='fil'&&visible.rafraichir()}});

 // Entrer dans Tawfeex, ou y revenir après une connexion : tout repart de la bonne personne.
 function entrer({onglet:ou='fil'}={}){
  oterTout();cartes.clear();taire();habiller();ancien(false);reveiller();onglet=ou==='fil'?'fil':ou;
  piles[onglet].push(RACINES[onglet]());montrer(piles[onglet][0]);
 }
 // La première arrivée : une seule question, celle qui rend le fil utile. Elle attend qu'on soit devant le fil, et ne se pose qu'une fois.
 let arrivant='';
 function accueillir(nom){if(!nom||m.accueilli(moi()))return false;arrivant=nom;return presenter()}
 function presenter(){
  if(!arrivant||!actif()||visible?.nom!=='fil'||document.querySelector('dialog[open]'))return false;
  const nom=arrivant;arrivant='';m.accueillir(moi());t.mesSujets(()=>{const f=t.accueil();if(m.sujets().length){f?.peindre();void f?.recharger()}},nom);return true;
 }
 // La session revient avec le réseau : les pages ouvertes se mettent à jour, celle où l'on écrit ne bouge pas.
 function reconnecter(){
  reveiller();void battre();for(const k of Object.keys(piles))for(const p of piles[k]){p.le=0;if(p!==visible||p.nom!=='publier')p.peindre?.()}
  peindreBarre();t.repartir(true);if(actif()&&visible&&visible.nom!=='publier')void visible.rafraichir?.();
 }
 addEventListener('online',()=>{if(!o.suspendue()&&actif()&&visible?.nom!=='publier')void visible?.rafraichir?.()});
 // Reprendre le geste laissé avant la connexion.
 async function reprendre(x){
  if(!x)return;
  // La page qu'il faut est déjà devant, avec ce qui s'y écrivait : le geste se fait là, sans en ouvrir une seconde.
  const p=visible;
  if(p&&(['publier','publish'].includes(x.action)?p.nom==='publier':x.post&&!x.membre&&p.post===x.post)){
   if(!actif())rentrer();
   if(['aimer','garder'].includes(x.action)){await lire(x.action,{id:x.post,oui:true}).catch(()=>{});await p.rafraichir?.()}
   else if(x.action==='reserver')await p.reserver?.();
   else if(['repondre','reply'].includes(x.action))p.repondre?.();
   return p;
  }
  if(x.action==='publier'||x.action==='publish')return t.publier({pret:true,bienvenue:x.bienvenue||''});
  if(x.action==='moi')return;
  if(x.action==='messages')return aller('messages');
  if(['activite','annuaire','reservations'].includes(x.action))return t[x.action]();
  if(x.membre&&x.action==='suivre'){await lire('suivre',{id:x.membre,oui:true}).catch(()=>{});return t.profil(x.membre)}
  if(x.membre&&x.action==='ecrire'){
   // La publication dont on voulait parler revient avec la conversation.
   if(x.post&&!cartes.has(x.post)){const v=await lire('un',{id:x.post}).catch(()=>null);if(v?.post)recevoir(v.post)}
   return ecrire(x.membre,cartes.get(x.post),x.amorce||'');
  }
  if(x.membre)return t.profil(x.membre);
  if(x.action==='reserver'){const p=t.annonce(x.post);return p.rafraichir().then(p.reserver)}
  if(x.post){
   const p=discussion(x.post,{repondre:x.action==='repondre'||x.action==='reply'});
   if(['aimer','garder'].includes(x.action)){await lire(x.action,{id:x.post,oui:true}).catch(()=>{});await piles[onglet].at(-1)?.rafraichir?.()}
   return p;
  }
 }
 const t={enTete,libelle,puce,rangee,interrupteur,motifs,o,h,R,A,m,cartes,scene,lire,lie,nomme,nomSeul,precise,mention,modeles,montrerExemples,relireListes,signalable,masquable,copier,moi,auteur,bt,img,icone,texte,motif,accolade,cadre,sceau,medaille,qui,sous,choix,dire,maj,recevoir,recues,page,ouvrir,retour,aller,fermerPage,montrer,actif,ancien,pouvoir,nommer,
  // La page de santé vient de tout relever : le fil le dit de même au retour.
  releve(pc,doigt){rempli=pc;partout=doigt===true},
  // Là où toute la ligne est un lien, une photo qui attend laisse sa place à la gravure du rayon.
  petite:(f,gravure)=>f&&!auToucher(vue(f))?cliche(vue(f)):img(gravure,'gravure'),
  aimer,garder,suivre,boutonSuivre,ecrire,propos,eclat,signaler,bloquer,menu,inviter,plusDe,etat,corrigeable,echec,etal,gestes,publication,cliche,vue,album,agrandir,voixLigne,voixRonde,taire,jouer,champ,rienIci,panne,retenter,attente,autour,discussion,filReponses,defiler,bosse,oterPage,oterPages,peindreBarre,compter,presser,battre,habiller,tirer,calme,partager,anciennes,premieres,film,bandeau,aGarder,plainte,
  reglages:()=>reglages,exemplesCaches:()=>caches,visible:()=>visible,accueil:()=>piles.fil[0],nonLus:()=>compte.m};
 poserEcriture(t);poserEcrans(t);poserMessages(t);
 return {entrer,reconnecter,plainte,reprendre,
  // Ce qui se perdrait si la page se rechargeait : une correction, une réaction, des photos pas encore envoyées.
  enSuspens:()=>!!visible?.aPerdre?.(),retour,aller,ancien,peindreBarre,compter,battre,profil:id=>t.profil(id),discussion,annonce:id=>t.annonce(id),visible:()=>visible,actif,rentrer,
  // Une page qui se ferme range ce qu'on y écrivait : l'appareil se vide donc après.
  oublier(){this.changer();m.vider()},
  // Passer d'un compte à l'autre : ce qui est en mémoire s'oublie, ce que chacun garde sur l'appareil reste à lui.
  // Pendant l'essai d'un compte d'exemple, ce que l'administration avait commencé d'écrire attend son retour.
  changer(garde=false){oterTout();arrivant='';cartes.clear();t.oublierMoi(garde);clearInterval(pouls);compter(null)},enChemin:()=>t.enChemin(),exemples:()=>t.exemples(),dire,nommer,memoire:m,choix,enTete:t.enTete,converser:(qui,x)=>t.converser(qui,x),monProfil:()=>t.monProfil(),accueillir};
}
