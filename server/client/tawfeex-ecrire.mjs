// Tawfeex, écrire : répondre, réagir, publier, corriger. Ce qu'on écrit reste sur l'appareil jusqu'à ce que le serveur l'ait reçu,
// et porte une clé tirée au départ : renvoyé après une coupure, il ne paraît jamais deux fois.
import * as F from './tawfeex-fichiers.mjs';

export function poserEcriture(t){
 const {o,h,R,A,m,cartes,lire,moi,auteur,bt,img,icone,cadre,recevoir,page,ouvrir,retour,pouvoir,champ,voixLigne,discussion,dire,echec,enTete,libelle,puce,rangee,interrupteur}=t,{message}=o;
 const cleNeuve=()=>crypto.randomUUID();

 // ---- Mon compte, côté serveur ---- La règle de publication, la marge, mes compteurs.
 let compte=null;
 t.compte=()=>compte;t.chargerMoi=async()=>{compte=await lire('moi');t.presser((compte?.equipe?.relire||0)+(compte?.equipe?.valider||0));return compte};
 // Les fichiers que plus rien ne montre s'effacent à l'ouverture. Ceux de cette visite attendent peut-être encore de partir.
 t.menage=l=>{const x=(l||[]).filter(n=>!F.deposes.has(n));if(x.length)void o.api().effacer(x).catch(()=>{})};
 t.total=net=>net+Math.floor((net*(compte?.bp||0)*2+10000)/20000);
 // Un écran où l'on écrit est à qui l'a ouvert : si un autre compte prend la place, il ne garde plus rien. Ouvert sans compte, il est à qui se connecte.
 const deQui=()=>{const de=auteur();return ()=>!!de&&auteur()!==de};
 const directe=px=>compte?.policy==='instant'||compte?.policy==='notes'&&!px;
 t.oublierMoi=garde=>{
  if(garde){if(enCours&&enCoursDe)attente.set(enCoursDe,enCours)}else{attente.clear();tenus.clear()}
  compte=null;enCours=null;envoi?.arret?.abort();envoi=null;peindreLigne();
 };
 t.choisirVille=(actuelle,fn)=>{
  const i=h('input',{type:'text',maxlength:100,value:actuelle||'',placeholder:'Une ville, un quartier','aria-label':'Ville',autocomplete:'address-level2'});
  const prendre=v=>{o.closeSheets();fn(v.trim())};
  o.sheet('Où ?',o.form([i,h('div',{class:'rangee large'},puce('monde','Partout',()=>prendre(''),!actuelle),R.VILLES.map(v=>puce('',v,()=>prendre(v),v===actuelle)))],'Choisir',()=>prendre(i.value)),'tw-feuille');
 };

 // ---- Les pièces jointes ----
 const TYPES='image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm',IMAGES='image/jpeg,image/png,image/webp';
 function vignettes(pieces,max,change){
  const el=h('div',{class:'pieces'});let avant=0;
  el.peindre=()=>{el.replaceChildren(...pieces.map((p,i)=>h('div',{class:'piece'+(p.t==='v'?' voix':'')},p.t==='v'?voixLigne({...(p.depot||{}),...p,p:p.depot?.p},'Écouter ta voix'):h('img',{src:p.url,alt:'Pièce '+(i+1)}),p.t==='f'?icone('lecture','plein'):null,
   bt(icone('fermer'),()=>{pieces.splice(i,1);F.oublier(p);el.peindre();change()},'rond verre oter',{'aria-label':'Retirer la pièce '+(i+1)}),i&&p.t!=='v'&&max>3?bt('En premier',()=>{pieces.unshift(...pieces.splice(i,1));el.peindre();change()},'verre devant'):null)));
   if(pieces.length>avant)el.scrollLeft=el.scrollWidth;avant=pieces.length};
  el.peindre();return el;
 }
 // Chaque fichier à part : une photo illisible n'empêche pas les autres d'arriver.
 async function joindre(fichiers,pieces,max,arrivee){
  const rates=[];let trop=false;
  for(const f of fichiers){
   if(pieces.length>=max){trop=true;break}
   const video=f.type.startsWith('video/');
   if(video&&pieces.some(p=>p.t==='f')){rates.push(Error('Une seule vidéo par publication.'));continue}
   try{pieces.push(await (video?F.film(f):F.photo(f)));arrivee?.()}catch(x){rates.push(x)}
  }
  const n=rates.length;
  if(n)message((fichiers.length<2?'':n+(n>1?' pièces':' pièce')+' sur '+fichiers.length+(n>1?' n’ont pas été ajoutées. ':' n’a pas été ajoutée. '))+dire(rates[0]));
  else if(trop)message(max+' pièces au plus.');
 }
 // Le magnétophone : l'onde qui vit, le temps qui passe ; jeter ou garder. On peut le quitter pendant que le téléphone demande l'accès au micro.
 function enregistrer(zone,fini){
  if(!F.microPossible())throw Error('Le micro n’est pas disponible ici.');
  t.taire();const N=32,niveaux=Array(N).fill(0),barres=Array.from({length:N},()=>h('i',{})),temps=h('b',{},'…');let clos=false;
  const fin=v=>{if(clos)return;clos=true;el.remove();fini(v)};
  const r=F.dicter({battement(n,s){niveaux.push(n);niveaux.shift();barres.forEach((b,i)=>b.style.setProperty('--n',niveaux[i].toFixed(2)));temps.textContent=R.duree(s)+(s>F.DUREE-15?' / '+R.duree(F.DUREE):'')},
   fini(v){if(!v&&!clos)message('Rien entendu. Parle un peu plus longtemps.');fin(v)}});
  const garder=bt([icone('coche'),'Garder'],()=>r.arreter(),'bouton or petit');garder.disabled=true;
  const el=h('div',{class:'magneto',role:'group','aria-label':'Enregistrement en cours'},bt(icone('corbeille'),()=>{r.annuler();fin(null)},'rond',{'aria-label':'Jeter la voix'}),h('span',{class:'point'}),temps,h('span',{class:'vive','aria-hidden':'true'},barres),garder);
  zone.append(el);r.pret.then(()=>{garder.disabled=false},x=>{if(!clos){fin(null);message(dire(x))}});
  return {annuler(){if(!clos){r.annuler();fin(null)}}};
 }

 // ---- Répondre ---- Le quai du bas : écrire, dicter, joindre, citer sa source ; ou réagir à une réponse.
 // Ce qu'on écrivait, par publication : avec ses photos tant que l'application est ouverte, et sans elles sur l'appareil (les dix dernières).
 const tenus=new Map(),enRoute=new Map(),sien=k=>auteur()+'|'+k;
 t.quaiReponse=(carte,fini,quitte=()=>{})=>{
  let cible=null,cote=null,rec=null,occupe=false,cle='',cleReaction='',minuterie;const pieces=[],id=()=>carte()?.id,parti=deQui();
  const z=champ({maxlength:3000,placeholder:'Ta réponse…','aria-label':'Ta réponse',enterkeyhint:'enter'}),source=h('input',{type:'text',maxlength:360,placeholder:'Ouvrage, page ou lien de ta source','aria-label':'Ta source',hidden:true}),vues=vignettes(pieces,3,()=>{peindre();retenir()}),viseur=h('div',{class:'viseur',hidden:true}),zone=h('div',{class:'zone-voix'}),avance=h('i',{class:'avance','aria-hidden':'true'});
  const fichier=h('input',{type:'file',multiple:true,accept:IMAGES,hidden:true,tabindex:'-1','aria-hidden':'true'});
  fichier.addEventListener('change',async()=>{const l=[...fichier.files];fichier.value='';el.classList.add('occupe');try{await joindre(l,pieces,3)}finally{el.classList.remove('occupe');vues.peindre();peindre();retenir()}});
  const outils=h('div',{class:'outils-rep'},bt([icone('photo'),'Photo'],()=>fichier.click(),'rien'),bt([icone('source'),'Source'],()=>{source.hidden=!source.hidden;if(!source.hidden)source.focus()},'rien'));
  const micro=bt(icone('micro'),dicter,'rond or micro',{'aria-label':'Répondre avec ta voix'}),part=bt(icone('envoyer'),envoyer,'rond or micro',{'aria-label':'Envoyer'});
  const el=h('div',{class:'quai repondre'},avance,viseur,vues,source,h('div',{class:'rang'},z,micro,part),outils,zone,fichier);
  const pret=()=>R.signes(z.value)>0||pieces.length>0;
  const montrerPieces=()=>{vues.peindre();requestAnimationFrame(z.ajuster)};
  function peindre(){
   const c=carte(),q=c?.k==='q',v=!!cible,a=pret(),ouvert=el.classList.contains('ouvert');
   z.maxLength=v?1000:3000;z.placeholder=v?'Réagis à '+R.prenom(cible.nom)+'…':q?'Ta réponse…':c?.k==='a'?'Ta question au vendeur…':'Ton commentaire…';z.setAttribute('aria-label',z.placeholder.replace('…',''));
   viseur.hidden=!v;if(v)viseur.replaceChildren(icone('repondre'),h('span',{},'Tu réagis à '+R.sansMention(cible.nom)),bt(icone('fermer'),()=>reposer(),'rien plus',{'aria-label':'Ne plus réagir à cette réponse'}));
   outils.hidden=!ouvert||v;micro.hidden=a||v||!F.microPossible()||!!rec;part.hidden=!a&&!v&&F.microPossible()||!!rec;part.disabled=!a||occupe;if(v)source.hidden=true;
  }
  // Une réaction est courte et se lit tout de suite : la réponse commencée est mise de côté, puis revient telle quelle.
  function retenir(){
   const k=id();if(!k||cible||parti())return;
   if(pret()||source.value.trim()){cle||=cleNeuve();tenus.set(sien(k),{x:z.value,c:source.value,cle,pieces:[...pieces]})}else{tenus.delete(sien(k));cle=''}
   clearTimeout(minuterie);minuterie=setTimeout(()=>inscrire(k),400);
  }
  function inscrire(k){clearTimeout(minuterie);minuterie=0;if(parti())return;const g=tenus.get(sien(k));m.tenir(auteur(),k,g&&(g.x.trim()||g.c.trim())?{x:g.x,c:g.c,cle:g.cle,n:g.pieces.length}:null)}
  function viser(r){
   if(!cible){retenir();cote={x:z.value,c:source.value,pieces:[...pieces]};pieces.length=0;z.value=source.value='';montrerPieces()}
   cible=r;cleReaction=cleNeuve();el.classList.add('ouvert');peindre();z.focus();
  }
  function reposer(){
   const dit=z.value;cible=null;z.value=cote.x.trim()?cote.x:dit;source.value=cote.c;source.hidden=!cote.c;pieces.push(...cote.pieces);cote=null;montrerPieces();peindre();retenir();
  }
  z.addEventListener('input',()=>{peindre();retenir()});source.addEventListener('input',retenir);
  z.addEventListener('focus',async()=>{el.classList.add('ouvert');peindre();if(!moi()||!o.membre()){z.blur();el.classList.remove('ouvert');peindre();await pouvoir('Connecte-toi pour répondre. C’est gratuit.',{post:id(),action:'repondre'}).catch(()=>{})}});
  async function dicter(){
   if(!await pouvoir('Connecte-toi pour répondre avec ta voix.',{post:id(),action:'repondre'})||!el.isConnected)return;
   el.classList.add('ouvert','dicte');
   try{rec=enregistrer(zone,v=>{rec=null;el.classList.remove('dicte');if(v){for(const x of pieces.filter(y=>y.t==='v'))pieces.splice(pieces.indexOf(x),1);pieces.push(v)}vues.peindre();peindre();retenir()});peindre()}
   catch(x){el.classList.remove('dicte');throw x}
  }
  async function envoyer(){
   if(occupe||!pret())return;
   // Une réaction peut tenir en un émoji ; une réponse, non : le serveur demande au moins deux signes.
   if(!cible&&!pieces.length&&R.signes(z.value)<2){message('Ajoute un mot : un seul signe ne suffit pas pour répondre.');z.focus();return}
   if(!await pouvoir('Connecte-toi pour répondre.',{post:id(),action:'repondre'},true))return;
   const k=id(),de=auteur();occupe=true;el.classList.add('occupe');avance.style.setProperty('--part',.06);peindre();
   try{
    if(cible){
     const vers=cible,r=await lire('repliquer',{id:vers.id,x:z.value.trim(),cle:cleReaction});vers.echanger({...r,nom:r.nom||o.profil()?.display_name||''});z.value='';reposer();if(!pret()&&!source.value)fermer();message('Réaction publiée.');return;
    }
    retenir();inscrire(k);const g=tenus.get(sien(k))||{cle:cle||=cleNeuve()};
    const course=F.envoyer(o.api(),pieces,v=>avance.style.setProperty('--part',.06+v*.86),undefined,ms=>{if(auteur()!==de)throw Object.assign(Error('Envoi arrêté.'),{name:'AbortError'});return lire('repondre',{id:k,x:z.value.trim(),c:source.value.trim(),cle:g.cle,...(ms.length?{m:ms}:{})})});
    enRoute.set(k,course);let r;try{r=await course}finally{enRoute.delete(k)}
    for(const x of pieces)F.oublier(x);pieces.length=0;z.value=source.value='';source.hidden=true;cle='';tenus.delete(sien(k));inscrire(k);montrerPieces();fermer();fini(r);message('Réponse publiée.');
   }catch(x){
    if(auteur()!==de)return;
    // On a changé de page entre-temps : la réponse attend sous sa publication.
    if(x?.code!=='session'&&!el.isConnected)throw Error('Ta réponse n’est pas partie. Elle t’attend sous la publication. '+dire(x));
    throw x;
   }finally{occupe=false;el.classList.remove('occupe');avance.style.setProperty('--part',0);peindre()}
  }
  function fermer(){z.blur();el.classList.remove('ouvert')}
  const quai={el,viser,
   peindre(){
    const k=id(),route=enRoute.get(k);
    // Une réponse partie d'ici et pas encore arrivée : on l'attend au lieu de la proposer une seconde fois.
    if(route&&!occupe){occupe=true;el.classList.add('occupe');route.then(fini,()=>{}).finally(()=>{occupe=false;el.classList.remove('occupe');quai.peindre()})}
    else if(!route&&!pret()&&!cible&&!source.value){
     const g=tenus.get(sien(k))||m.reponse(auteur(),k)||m.reponse('',k);
     if(g){z.value=g.x;source.value=g.c||'';source.hidden=!g.c;cle=g.cle||'';pieces.push(...(g.pieces||[]));montrerPieces();if(!g.pieces&&g.n)message('Ta réponse est là. '+(g.n>1?'Les pièces jointes sont':'La pièce jointe est')+' à remettre.')}
    }
    peindre();
   },
   ouvrir(){el.classList.add('ouvert');peindre();if(moi())z.focus()},
   // Le retour du téléphone referme d'abord ce qui est ouvert ici.
   annuler(){if(rec){rec.annuler();return false}if(cible){reposer();return false}if(!el.hidden&&el.classList.contains('ouvert')){fermer();peindre();quitte();return false}return true},
   aPerdre:()=>pieces.length>0||!!cible&&pret(),
   quitter(){rec?.annuler();if(cible&&!occupe)reposer();if(minuterie)inscrire(id())}};
  peindre();return quai;
 };

 // ---- Écrire et publier ---- On écrit sur la page elle-même, telle qu'elle paraîtra : la couleur qu'on voit est celle qui sera publiée.
 // Une page commencée est à son auteur : celle d'un autre compte attend à part, avec ses photos.
 let enCours=null,enCoursDe='',perdues=0;const attente=new Map();
 const neuf=()=>({k:'',texte:'',titre:'',detail:'',s:'',r:'',e:'',v:m.reglages().vente,px:'',dn:false,st:1,f:0,encre:R.ENCRES[Math.floor(Math.random()*7)],motif:R.DECORS[Math.floor(Math.random()*2)],cle:cleNeuve(),pieces:[]});
 const ecrit=b=>!!(b.texte.trim()||b.titre.trim()||b.detail.trim()||b.px);
 t.publier=(x={})=>{
  if(enCours&&enCoursDe&&enCoursDe!==auteur())enCours=null;
  if(!enCours&&attente.has(auteur())){enCours=attente.get(auteur());attente.delete(auteur())}
  if(!enCours){const g=m.brouillon(auteur())||m.brouillon('');enCours={...neuf(),...(g?.b||{}),pieces:[]};perdues=g?.n||0}
  enCoursDe=auteur();
  // « Poser la question » après une recherche : les mots cherchés sont déjà là, sauf si un texte attendait.
  if(x.texte&&!ecrit(enCours))enCours.texte=x.texte;
  const p=composer(enCours,x),plein=ecrit(enCours);
  if(perdues)message('Ton texte est là. '+(perdues>1?'Les pièces jointes sont':'La pièce jointe est')+' à remettre.');
  else if(x.pret&&plein)message((x.bienvenue?'Bienvenue, '+x.bienvenue+'. ':'')+{q:'Ta question est prête',a:'Ton annonce est prête',p:'Ta page est prête'}[p.genre()]+' : touche « Publier ».');
  perdues=0;return p;
 };
 t.modifier=async c=>{
  const devant=t.visible(),[v]=await Promise.all([lire('un',{id:c.id}),t.chargerMoi()]);
  if(t.visible()!==devant)return;
  if(v.absent)throw Error('Cette publication n’est plus là.');c=recevoir(v.post);
  return composer({...neuf(),k:c.k,texte:R.uni(c.t,c.x),titre:c.t||'',detail:c.x||'',s:c.s||'',v:c.v||'',r:c.r||'divers',e:c.e||'',px:c.nt||c.px?String(c.nt||c.px):'',dn:!!c.dn,st:c.st||0,f:c.f||0,encre:R.encre(c),motif:R.decor(c),
   pieces:(c.m||[]).map(d=>({t:d.t,s:d.s,o:d.o,w:d.w,h:d.h,c:d.c,url:o.api().adresse(d.t==='f'?d.a:d.p),depot:d,depuis:true}))},{edit:c});
 };
 function composer(b,x){
  t.oterPages('publier');const parti=deQui(),edit=x.edit||null,p=page('publier',edit?'Modifier':'Écrire'),el=p.el;
  // Un texte commencé garde sa nature et son sujet, d'où qu'on vienne. L'annonce a ses propres cases : on y passe sans rien changer au texte.
  const vierge=!R.nu(b.texte).trim();if(x.k&&(x.k==='a'||b.k==='a'||vierge))b.k=x.k;if(x.s&&vierge)b.s=x.s;if(x.r&&!b.r)b.r=x.r;
  let panneau='',rec=null,vol=0,proches=[],enTrain=false;
  const genre=p.genre=()=>b.k||(R.question(b.texte)?'q':'p'),annonce=()=>genre()==='a',montant=()=>R.montant(b.px)||0;
  const ton=()=>annonce()?R.encre({k:'a',r:b.r}):b.f?R.ENCRES[(b.f-1)%8]:R.SUJETS[b.s]?R.SUJETS[b.s][1]:b.encre,decor=()=>annonce()?'rosace':b.f?R.DECORS[Math.floor((b.f-1)/8)]:genre()==='q'?'rosace':b.motif;
  // Un prix qu'on n'a pas touché garde la marge acceptée ce jour-là ; un prix changé prend la règle d'aujourd'hui.
  const prixTouche=()=>!edit||b.dn!==!!edit.dn||montant()!==(edit.nt||edit.px||0),paye=()=>b.dn?0:prixTouche()?t.total(montant()):edit.px;
  // Le texte se lit doré pendant qu'on l'écrit : un miroir dessine, la zone de saisie garde le curseur.
  const miroir=h('div',{class:'miroir','aria-hidden':'true'}),z=h('textarea',{class:'saisie',dir:'auto',maxlength:3000,placeholder:'Pose une question, partage une page…','aria-label':'Ton texte'});z.value=b.texte;
  const feuille=h('div',{class:'brouillon aplat'},h('span',{class:'motif'}),h('span',{class:'coins'}),h('div',{class:'encrier'},miroir,z));
  const change=()=>{retenir();peindre()},vues=vignettes(b.pieces,6,change),vues2=vignettes(b.pieces,6,change),conseil=h('p',{class:'conseil','aria-live':'polite'}),voisines=h('div',{class:'voisines'}),fonds=h('div',{class:'glisse fonds',hidden:true}),zone=h('div',{class:'zone-voix'}),avance=h('i',{class:'avance','aria-hidden':'true'}),gardee=h('span',{class:'gardee','aria-live':'polite'}),loi=h('p',{class:'loi'});
  const fichier=h('input',{type:'file',multiple:true,accept:TYPES,hidden:true,tabindex:'-1','aria-hidden':'true'});
  fichier.addEventListener('change',async()=>{const l=[...fichier.files];fichier.value='';if(!l.length)return;el.classList.add('occupe');try{await joindre(l,b.pieces,6,peindre)}finally{el.classList.remove('occupe');change()}});
  // L'annonce a ses propres cases.
  const ecrirePrix=()=>{const n=montant();px.value=n?R.nombre(n):''};
  const titre=h('input',{type:'text',maxlength:140,dir:'auto',value:b.titre,placeholder:'Que vends-tu ?','aria-label':'Titre de l’annonce'}),px=h('input',{type:'text',inputmode:'decimal',maxlength:16,placeholder:'5 000','aria-label':'Ton prix en francs CFA'}),lieu=h('input',{type:'text',maxlength:100,dir:'auto',value:b.v,placeholder:'Dakar, Touba, livraison…','aria-label':'Lieu de remise',list:'tw-villes'}),detail=champ({rows:3,maxlength:3000,placeholder:'Édition, taille, état, remise…','aria-label':'Description'}),calcul=h('small',{class:'calcul','aria-live':'polite'}),stock=h('strong',{},String(b.st));detail.value=b.detail;ecrirePrix();
  const rayons=rangee('Rayon',Object.entries(R.RAYONS).map(([k,[nom,ico]])=>[k,nom,ico]),b.r,v=>{b.r=v;change()},'glisse'),etats=rangee('État',Object.entries(R.ETATS),b.e,v=>{b.e=v;retenir()},'large'),don=interrupteur('À donner','Gratuit, sans contrepartie.',b.dn,v=>{b.dn=v;change()}),pas=d=>{b.st=Math.max(edit?0:1,Math.min(1000,b.st+d));stock.textContent=String(b.st);retenir()};
  const ligneEtat=libelle('État',etats),lignePrix=h('div',{},libelle('Ton prix',h('span',{class:'avec-unite'},px,'F CFA')),calcul);
  // Des photos mises avec la première application : elles restent, on le dit là où l'on en ajoute.
  const dejaLa=edit?.am?h('p',{class:'conseil'},(edit.am>1?'Les '+edit.am+' premières photos restent':'La première photo reste')+' en place. Ce que tu ajoutes vient à la suite.'):null;
  const cases=h('div',{class:'cases'},bt([icone('photo'),h('strong',{},'Ajoute des photos'),h('small',{},edit?.am?'Six au plus.':'La première fait la couverture. Six au plus.')],()=>fichier.click(),'ajout'),edit?.k==='a'?dejaLa:null,vues2,libelle('Titre',titre),h('div',{class:'libelle'},h('span',{},'Rayon'),rayons),ligneEtat,don,lignePrix,h('div',{class:'libelle cote'},h('span',{},'Exemplaires'),h('div',{class:'compteur petit'},bt('−',()=>pas(-1),'rond',{'aria-label':'Un de moins'}),stock,bt('+',()=>pas(1),'rond',{'aria-label':'Un de plus'}))),libelle('Lieu ou remise',lieu),libelle('Description',detail),h('datalist',{id:'tw-villes'},R.VILLES.map(v=>h('option',{value:v}))));
  titre.addEventListener('input',()=>{b.titre=titre.value;retenir();peindreBarre()});detail.addEventListener('input',()=>{b.detail=detail.value;retenir()});lieu.addEventListener('input',()=>{b.v=lieu.value;retenir()});
  // Le prix se range pendant qu'on le tape, sauf si l'on y met une virgule ou un point : il se range alors en quittant la case.
  px.addEventListener('input',()=>{b.px=px.value;if(!/[.,٫٬]/.test(px.value)&&px.selectionEnd===px.value.length)ecrirePrix();retenir();peindrePrix();peindreBarre()});px.addEventListener('blur',ecrirePrix);
  const libre=!edit||edit.k!=='a'&&!edit.n,sortes=h('div',{class:'sortes',role:'radiogroup','aria-label':'Que publies-tu ?',hidden:!libre}),sujet=bt('',()=>t.choisirSujet(b.s,s=>{b.s=s;change()}),'puce'),outils=h('nav',{class:'barre outils','aria-label':'Outils'});
  const corps=h('div',{class:'corps-publier'},feuille,edit?.k==='a'?null:dejaLa,cases,conseil,voisines,h('div',{class:'ligne-sujet'},sujet,bt([icone('oeil'),'Aperçu'],apercu,'puce')),loi);
  el.append(...[avance,h('div',{class:'tete simple'},bt(icone('fermer'),retour,'rond',{'aria-label':'Fermer'}),h('h1',{},edit?'Modifier':'Écrire'),gardee,edit?null:bt('Effacer',()=>effacer(),'rien effacer')),sortes,corps,fonds,zone,outils,fichier].filter(Boolean));
  // Ce qui a changé depuis qu'on a ouvert « Modifier ».
  const trace=()=>JSON.stringify([genre(),b.texte,b.titre,b.detail,b.s,b.r,b.e,b.v,montant(),b.dn,b.st,b.f,b.pieces.map(y=>y.depot?.p||y.url)]),depart=edit?trace():'';
  let minuterie;
  function retenir(){if(edit)return;clearTimeout(minuterie);gardee.textContent='';minuterie=setTimeout(ecrireBrouillon,500)}
  function ecrireBrouillon(){
   clearTimeout(minuterie);if(edit||p.parti||parti())return true;
   const {pieces,...reste}=b,plein=ecrit(b),ok=m.garder(auteur(),plein?{texte:b.texte||b.titre||b.detail,px:b.px,n:pieces.length,b:reste}:null);
   gardee.textContent=!plein?'':!ok?'Téléphone plein':pieces.length?'Texte gardé':'Gardé';return ok;
  }
  function effacer(){
   o.sheet('Tout effacer ?',[h('p',{},'Le texte et les pièces jointes disparaissent.'),bt('Effacer',()=>{o.closeSheets();for(const y of b.pieces)F.oublier(y);const k=b.k;b.pieces.length=0;Object.assign(b,neuf(),{k,pieces:b.pieces});m.garder(auteur(),null);z.value=titre.value=px.value=detail.value='';lieu.value=b.v;stock.textContent='1';rayons.choisir('');etats.choisir('');don.querySelector('input').checked=false;peindre();gardee.textContent=''},'bouton danger')],'tw-feuille');
  }
  function peindreTexte(){
   const n=R.taille(b.texte);feuille.className='brouillon aplat t'+Math.max(2,n);
   miroir.replaceChildren(...R.dores(b.texte).flatMap(y=>y.or?[h('i',{class:'etoile'},'*'),h('span',{class:'dore'},y.v),h('i',{class:'etoile'},'*')]:[y.v]),'\u200b');
  }
  function peindrePrix(){
   const n=montant(),v=paye(),deux=b.dn?null:R.deuxPrix(n,v),e=R.euros(v);
   calcul.replaceChildren(...(b.dn||!n?[]:deux?[h('span',{},deux[0]),h('span',{},deux[1]+(e?' ('+e+')':''))]:[e]).filter(Boolean));
  }
  function peindre(){
   const k=genre(),a=k==='a';
   if(libre)sortes.replaceChildren(...[['p','plume','Partage'],['q','question','Question'],['a','marche','Annonce']].filter(y=>!edit||y[0]!=='a').map(([v,ico,nom])=>bt([icone(ico),nom],()=>changerGenre(v),v===k?'choisi':'',{role:'radio','aria-checked':String(v===k)})));
   feuille.hidden=a;cases.hidden=!a;feuille.dataset.ton=ton();
   const mo=feuille.querySelector('.motif'),co=feuille.querySelector('.coins');mo.className='motif '+({rosace:'m12',cadre:'m10'}[decor()]||'');co.replaceChildren(...(decor()==='cadre'?[cadre()]:[]));
   z.placeholder=k==='q'?'Ta question…':b.k==='p'?'Ta page…':'Pose une question, partage une page…';peindreTexte();
   if(!vues.isConnected)feuille.append(vues);vues.peindre();vues2.peindre();
   conseil.textContent=!edit&&!b.k&&k==='q'&&b.texte.trim()?'Ta phrase est une question : elle ira dans les Questions.':k==='q'&&!b.pieces.length&&b.texte.length>140?'Le début devient le titre, la suite se lit en dessous.':'';
   sujet.replaceChildren(icone(R.SUJETS[b.s]?R.SUJETS[b.s][0]:'livre'),b.s||'Choisir un sujet');sujet.hidden=a;
   ligneEtat.hidden=['cours','services'].includes(b.r);lignePrix.hidden=b.dn;peindrePrix();
   loi.textContent='En publiant, tu confirmes que ce contenu est à toi, ou que tu as le droit de le partager. '+(compte&&!compte.ouvert?'Visible par les membres.':'Visible par tous, même sans compte.')+(compte&&(edit?edit.et&&edit.et!=='published':!directe(a&&!b.dn?1:0))?' L’équipe le relit avant de le mettre en ligne.':'');
   if(a&&panneau==='fond')panneau='';fonds.hidden=panneau!=='fond';if(!fonds.hidden)peindreFonds();voisines.hidden=k!=='q';peindreBarre();
  }
  function changerGenre(v){
   if(v==='a'&&!annonce()&&b.texte.trim()&&!b.titre){const y=R.partager(b.texte);b.titre=titre.value=y.t;b.detail=detail.value=y.x}
   if(v!=='a'&&annonce()&&!b.texte.trim()){b.texte=z.value=R.uni(b.titre,b.detail)}
   b.k=v;change();(v==='a'?titre:z).focus();requestAnimationFrame(detail.ajuster);
  }
  function peindreFonds(){
   const y=fonds.scrollLeft;
   fonds.replaceChildren(...R.ENCRES.map(c=>bt([img(A.arche(c,'plume',c===ton()),'ar'),h('span',{},{emeraude:'Émeraude',nuit:'Nuit',bordeaux:'Bordeaux',ocre:'Ocre',violet:'Violet',canard:'Canard',corail:'Corail',ivoire:'Ivoire'}[c])],()=>{b.f=R.fond(c,decor());change()},c===ton()?'theme choisi':'theme',{'aria-pressed':String(c===ton())})),
    h('span',{class:'trait-v'}),...R.DECORS.map(d=>puce('',{etoiles:'Étoiles',rosace:'Rosace',cadre:'Cadre'}[d],()=>{b.f=R.fond(ton(),d);change()},d===decor(),{'aria-pressed':String(d===decor())})));
   fonds.scrollLeft=y;
  }
  function peindreBarre(){
   const outil=(ico,nom,fn,ici=false,off=false)=>{const y=bt([icone(ico),h('span',{},nom)],fn,ici?'ici':'');y.disabled=off;return y};
   outils.replaceChildren(outil('photo','Photo',()=>fichier.click(),false,b.pieces.length>=6),outil('micro','Voix',dicter,!!rec,!F.microPossible()||b.pieces.length>=6&&!b.pieces.some(y=>y.t==='v')),
    bt([t.bosse(),img(A.bouton(),'astre'),h('span',{},edit?'Enregistrer':'Publier')],envoyer,'publier'+(manque()?' pas-pret':'')),
    ...(annonce()?[outil('lieu','Ville',()=>t.choisirVille(b.v,v=>{b.v=lieu.value=v;retenir()})),outil('oeil','Aperçu',apercu)]:[outil('dorer','Fond',()=>{panneau=panneau==='fond'?'':'fond';peindre()},panneau==='fond'),outil('etoile','Dorer',dorer,false,!b.texte.trim())]));
  }
  function dorer(){
   const r=R.dorer(z.value,z.selectionStart,z.selectionEnd);if(r.texte===z.value){message('Touche un mot, puis « Dorer ».');z.focus();return}
   if(r.texte.length>3000)return;z.value=b.texte=r.texte;z.focus();z.setSelectionRange(r.a,r.b);retenir();peindreTexte();
  }
  function dicter(){
   if(rec){rec.annuler();return}
   el.classList.add('dicte');
   try{rec=enregistrer(zone,v=>{rec=null;el.classList.remove('dicte');if(v){for(const y of b.pieces.filter(w=>w.t==='v')){b.pieces.splice(b.pieces.indexOf(y),1);F.oublier(y)}b.pieces.push(v)}change()});peindreBarre()}catch(e){el.classList.remove('dicte');throw e}
  }
  // Ce qui part au serveur, et ce qui manque encore.
  function assembler(){
   const k=genre();
   if(k==='a')return {k,t:b.titre.trim(),x:b.detail.trim(),r:b.r||'divers',e:['cours','services'].includes(b.r)?'':b.e,v:b.v.trim(),dn:b.dn,st:b.st,s:''};
   let {t:t1,x:x1}=R.partager(b.texte);if(k==='q'&&!t1&&x1)t1=R.couper(x1,136).replace(/\s+\S*$/,'').replace(/\*/g,'')+'…';
   return {k,t:t1,x:x1,s:b.s,f:R.fond(ton(),decor())};
  }
  function manque(){
   const y=assembler();
   if(y.k==='a')return y.t.length<2?'Donne un titre à ton annonce.':!b.r?'Choisis un rayon.':!b.dn&&!montant()?'Indique ton prix, ou choisis « À donner ».':montant()>1e8?'Ce prix est trop élevé.':'';
   if(y.k==='q')return y.t.length<6?'Écris ta question en quelques mots.':'';
   return (y.t+y.x).length<2&&!b.pieces.length?'Écris quelques mots, ou ajoute une photo ou une voix.':'';
  }
  function carte(){
   const y=assembler();
   return {id:'apercu',a:moi()||'moi',nom:o.profil()?.display_name||'Toi',k:y.k,t:y.t,x:y.x,s:y.s,r:y.r,e:y.e,v:y.v,dn:y.dn,px:paye(),st:y.st,f:y.f,le:Date.now()/1000,m:b.pieces.map(w=>({...(w.depot||{}),t:w.t,w:w.w||w.depot?.w,h:w.h||w.depot?.h,s:w.s,o:w.o,c:w.c||w.depot?.c,url:w.url,p:w.depot?.p||w.url}))};
  }
  function apercu(){const e=manque();if(e){message(e);return}const a=t.publication(carte());a.inert=true;a.classList.add('inerte');o.sheet('Aperçu',[a],'tw-feuille haute apercu')}
  async function envoyer(){if(p.parti||enTrain)return;enTrain=true;try{await publier()}finally{enTrain=false}}
  async function publier(){
   if(rec){message('Garde ou jette d’abord ta voix.');return}
   const e=manque();if(e){message(e);(annonce()?(b.titre.trim().length<2?titre:px):z).focus();return}
   if(edit&&trace()===depart&&!t.corrigeable(edit)){message('Rien n’a changé.');return}
   ecrireBrouillon();if(!await pouvoir('Connecte-toi pour publier. Ton texte t’attend ici.',{action:'publier'},true))return;
   if(envoi?.etat==='part'){message(ATTENDS);return}
   if(!compte)await t.chargerMoi();
   if(t.visible()!==p)return;
   const y=assembler(),n=y.dn?0:montant(),d={...y};
   if(edit){
    d.id=edit.id;if(y.k===edit.k)delete d.k;
    if(y.k==='a'){if(prixTouche())Object.assign(d,{px:n,total:paye()});if(y.st===(edit.st||0))delete d.st;else d.st0=edit.st||0;delete d.s}
   }else Object.assign(d,{cle:b.cle,droits:true},y.k==='a'?{px:n,total:paye()}:{});
   if(y.k==='a'&&y.v)m.regler({vente:y.v});
   clearTimeout(minuterie);p.parti=true;el.classList.add('occupe');
   await partir({b,d,edit,page:p,k:y.k,avance:v=>avance.style.setProperty('--part',v),
    // L'envoi n'a pas abouti et l'on est encore là : la page redevient libre, avec tout son contenu.
    rendre(x,garder){
     p.parti=false;el.classList.remove('occupe');avance.style.setProperty('--part',0);if(garder)ecrireBrouillon();if(x?.raison==='prix')void t.chargerMoi().then(peindre).catch(()=>{});
     if(edit&&x?.raison==='stock'&&t.visible()===p){void recompter();return true}
    }});
  }
  // Une réservation est arrivée pendant qu'on corrigeait, ou l'enregistrement d'avant était passé sans le dire : on relit le vrai nombre, et l'essai suivant passe.
  async function recompter(){
   try{
    const v=await lire('un',{id:edit.id});if(!v.post||t.visible()!==p)return;
    const voulu=b.st,n=v.post.st||0;recevoir(v.post);edit.st=b.st=n;stock.textContent=String(n);peindre();
    if(n===voulu)return envoyer();
    message(n?'Le nombre a changé pendant que tu corrigeais : il en reste '+n+'. Vérifie-le, puis enregistre.':'Le dernier vient de partir. Ajoute-en si tu en as d’autres, puis enregistre.');
   }catch(x){message(dire(x))}
  }
  // Avant de demander : a-t-on déjà répondu à cette question ?
  let attendre;
  function chercherVoisines(){
   clearTimeout(attendre);if(edit||genre()!=='q'||b.texte.trim().length<12){if(proches.length){proches=[];voisines.replaceChildren()}return}
   attendre=setTimeout(async()=>{const id=++vol;try{const l=await lire('semblables',{t:R.couper(R.nu(R.partager(b.texte).t||b.texte),140)});if(id!==vol)return;proches=l;
    voisines.replaceChildren(...(l.length?[h('h2',{},'Déjà demandé ?'),...l.slice(0,3).map(y=>bt([h('span',{dir:'auto'},R.nu(y.t)),h('small',{},y.n?R.pluriel(y.n,'réponse'):'Sans réponse'),icone('droite')],()=>{ecrireBrouillon();return discussion(y.id)},'voisine'))]:[]))}catch{}},700);
  }
  z.addEventListener('input',()=>{const avant=genre();b.texte=z.value;retenir();if(genre()!==avant)peindre();else{peindreTexte();peindreBarre()}chercherVoisines()});
  z.addEventListener('scroll',()=>{z.scrollTop=0});
  p.fermer=()=>{
   if(rec){rec.annuler();return false}if(panneau){panneau='';peindre();return false}
   if(p.parti||p.fini)return true;
   if(edit){
    return trace()===depart||t.aGarder(p,envoyer);
   }
   const ok=ecrireBrouillon();
   if(ecrit(b)||b.pieces.length)message(!ok?'Téléphone plein : ton texte n’est pas gardé.':b.pieces.length?'Brouillon gardé. Les pièces jointes restent là tant que TURÂTH est ouvert.':'Brouillon gardé.');
   return true;
  };
  p.quitter=()=>{rec?.annuler();if(!p.parti)ecrireBrouillon()};p.aPerdre=()=>edit?!p.fini&&trace()!==depart:b.pieces.length>0;
  if(!edit&&(ecrit(b)||b.pieces.length))gardee.textContent='Brouillon repris';
  ouvrir(p);peindre();requestAnimationFrame(detail.ajuster);chercherVoisines();
  if(moi()&&o.membre()&&!compte)t.chargerMoi().then(peindre).catch(()=>{});
  if(!annonce())z.focus({preventScroll:true});
  return p;
 }

 // ---- L'envoi ---- Un seul à la fois. On peut quitter l'écran : il continue, et une ligne le suit partout.
 const ATTENDS='Ta publication précédente part encore. Attends un instant.';
 let envoi=null,effaceLigne=0,fermee=false;
 addEventListener('pagehide',()=>{fermee=true});addEventListener('pageshow',()=>{fermee=false});
 const commence=b=>enCours&&enCours!==b?ecrit(enCours)||enCours.pieces.length>0:!enCours&&!!m.brouillon(auteur());
 const reprendre=b=>{
  if(commence(b)){message('Termine ou efface d’abord la page commencée. L’autre t’attend ici.');return t.publier()}
  enCours=b;enCoursDe=auteur();m.partir(auteur(),null);envoi=null;peindreLigne();return t.publier();
 };
 const ligne=h('div',{class:'envoi',role:'status',hidden:true});document.body.append(ligne);
 async function partir({b,d,edit,page:p,k,avance,rendre}){
  // L'envoi reste à la personne qui l'a lancé. Si une autre se connecte entre-temps, rien ne lui est montré ni rendu : le texte attend son auteur sur l'appareil.
  const de=auteur(),ailleurs=()=>{if(auteur()===de)return false;if(envoi===course)envoi=null;peindreLigne();return true};
  const course=envoi={de,b,edit,page:p,etat:'part',part:.04,arret:new AbortController()},voir=v=>{course.part=v;avance(v);if(envoi===course)peindreLigne()},{pieces,...reste}=b;
  // Si TURÂTH se ferme avant la réponse, le texte se retrouve au retour, avec la même clé.
  if(!edit){m.partir(de,{b:reste,n:pieces.length});m.garder(de,null);if(enCours===b)enCours=null}
  voir(.04);let r;
  try{
   r=await F.envoyer(o.api(),pieces,v=>voir(.05+v*.85),course.arret.signal,ms=>{
    if(course.arret.signal.aborted||auteur()!==de)throw Object.assign(Error('Envoi arrêté.'),{name:'AbortError'});
    // À partir d'ici la publication peut être reçue : on ne propose plus d'annuler.
    course.scelle=true;voir(.92);return lire(edit?'modifier':'publier',{...d,...(ms.length||edit?.m?{m:ms}:{})});
   });
  }catch(x){
   // La page se ferme en plein envoi : sa trace reste sur l'appareil et le dira au retour. Si la page revient, on reprend ici.
   if(fermee)await new Promise(r=>addEventListener('pageshow',r,{once:true}));
   if(ailleurs())return;
   const encore=t.visible()===p&&t.actif();
   // Le texte reprend sa place dans « Écrire », sauf si une autre page y est commencée : il attend alors sur la ligne et sur l'appareil.
   const place=!edit&&!commence(b);if(place){enCours=b;enCoursDe=de;m.partir(de,null)}
   const suivi=rendre(x,place);
   if(encore||x?.code==='session'){envoi=null;peindreLigne();if(course.stop||suivi)return;return echec(x,{action:'publier'})}
   if(course.stop){envoi=null;peindreLigne();message('Envoi arrêté. Ton texte t’attend dans « Écrire ».');return}
   Object.assign(course,{etat:'rate',mots:dire(x).replace(/^Connexion indisponible.*/,'Pas de réseau.')});finir();return;
  }
  voir(1);for(const w of pieces)F.oublier(w);
  if(edit)void o.api().effacer(r.effacer||[]).catch(()=>{});else m.partir(de,null);
  compte=null;p.fini=true;cartes.delete(r.id);if(ailleurs())return;
  const devant=t.visible()===p&&t.actif(),relu=!edit&&r.et!=='published'||edit&&r.et==='pending',mots=relu?'Bien reçu. L’équipe relit avant de mettre en ligne.':edit?'Modifié.':'C’est publié.',aller=()=>relu&&!edit?t.mesPublications():k==='a'?t.annonce(r.id):discussion(r.id);
  t.oterPage(p);const fil=t.accueil();if(fil)fil.le=0;
  if(devant){envoi=null;peindreLigne();message(mots);return aller()}
  Object.assign(course,{etat:'parti',mots,aller});finir();clearTimeout(effaceLigne);effaceLigne=setTimeout(()=>{if(envoi===course){envoi=null;peindreLigne()}},12000);
 }
 // L'envoi est fini : le mot qui disait d'attendre n'a plus lieu d'être.
 const finir=()=>{if(document.getElementById('notice').textContent===ATTENDS)message('');peindreLigne()};
 // La ligne : où en est l'envoi, et ce qu'on peut faire. Elle se tait sur l'écran qui envoie, et dans le cahier.
 function peindreLigne(){
  if(envoi&&envoi.etat!=='part'&&envoi.de!==auteur())envoi=null;
  const v=t.visible(),nom=t.actif()?v?.nom:'',reste=!envoi&&moi()&&o.membre()&&nom!=='publier'?m.parti(moi()):null;
  const cache=envoi?envoi.de!==auteur()||t.actif()&&v===envoi.page||nom==='defiler':!reste||nom==='defiler';
  ligne.hidden=cache;document.body.classList.toggle('avec-envoi',!cache);if(cache)return;
  const fin=()=>{envoi=null;peindreLigne()};
  if(envoi?.etat==='part'){
   if(ligne.dataset.etat!=='part'||ligne.course!==envoi||ligne.scelle!==!!envoi.scelle){const c=envoi;ligne.replaceChildren(h('i',{class:'avance'}),icone('envoyer'),h('span',{},c.edit?'Envoi de ta correction…':'Envoi de ta publication…'),...(c.scelle?[]:[bt('Annuler',()=>{c.stop=true;c.arret.abort()},'lire')]));ligne.course=c;ligne.scelle=!!c.scelle}
   ligne.style.setProperty('--part',envoi.part);
  }else if(envoi?.etat==='parti'){const {aller,mots}=envoi;ligne.replaceChildren(icone('coche'),h('span',{},mots),bt('Voir',()=>{fin();return aller()},'lire'))}
  else if(envoi){const {b,edit,mots}=envoi;ligne.replaceChildren(icone('envoyer'),h('span',{},'Pas envoyé. '+mots),bt('Reprendre',()=>{if(!edit)return reprendre(b);fin();return composer(b,{edit})},'lire'))}
  else ligne.replaceChildren(icone('envoyer'),h('span',{},'Ta publication n’est pas partie.'),bt('Reprendre',()=>{const g=m.parti(moi());if(!g)return t.publier();if(!commence(null))perdues=g.n||0;return reprendre({...neuf(),...g.b,pieces:[]})},'lire'),bt(icone('fermer'),()=>{m.partir(moi(),null);peindreLigne()},'rien plus',{'aria-label':'Effacer ce texte'}));
  ligne.dataset.etat=envoi?.etat||'reste';
 }
 t.pageVue=peindreLigne;t.partEncore=()=>envoi?.etat==='part';
 // Ce qui empêche de changer de compte tout de suite : rien ne doit partir sous un autre nom, ni perdre ses photos.
 t.enChemin=()=>envoi?.etat==='part'?'Une publication est en train de partir. Attends qu’elle soit en ligne.':envoi?.etat==='rate'?'Une publication n’est pas partie. Reprends-la d’abord, pour ne pas perdre ses photos.':enRoute.size?'Une réponse est en train de partir. Attends un instant.':'';
}
