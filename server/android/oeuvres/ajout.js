/* Ajouter des œuvres, une seule ou tout un dossier, et corriger le texte de celles qui sont là. texte.js, fiche.js et lot.js lisent ; panier.js range ;
   cette page montre ce qui a été compris et demande ce qui manque. Rien n'entre dans la bibliothèque avant « Enregistrer » ; ce qui attend survit à la fermeture de l'application. */
function OeuvresAjout({C,M,T,P,genres,signe,bouton,options,dialogue,clore,dire,erreur,maj,nom,image,val,temps,sorte,duree,faire,recevoir,liberer,revoir,retiens,revenir,relire,neuf}){
 const K=OeuvresPanier,F=OeuvresFiche,L=OeuvresLot,S=PatrimoineScenes,LOURD=5e7;
 const SON=/\.(?:mp3|m4a|m4b|mp4|aac|og[ga]|opus|wav|flac|webm|amr|3gpp?|wma)$/i;
 const MISES={auto:'Trouvée toute seule',ligne:'Un vers par ligne, sans le couper',moities:'Un vers par ligne, à couper en deux',paire:'Deux lignes par vers'};
 // Des phrases d'essai, pour montrer la mise en page et rien d'autre.
 const A=['الْوَلَدُ يَفْتَحُ الْبَابَ','يَكْتُبُ الدَّرْسَ'],B=['الْفَلَّاحُ يَزْرَعُ الْقَمْحَ','يَجْمَعُ الْخَشَبَ'],PH='al-waladu yaftaḥu l-bāba, yaktubu d-darsa',FR='L’enfant ouvre la porte, il écrit sa leçon.';
 const FORMATS=[
 ['Un vers par ligne',[A.join(' * '),B.join('   ')],'Une étoile, un blanc, ou aucun signe entre les deux moitiés.'],
 ['Deux lignes par vers',[...A,'',...B],'Une moitié sous l’autre.'],
 ['Avec phonétique et traduction',[A.join(' * '),PH,FR],'Sous chaque vers, ou à la suite de tout l’arabe.'],
 ['Sous-titres .srt ou .vtt',['1','00:00:01,200 --> 00:00:06,400',A.join(' '),PH],'Leurs temps calent la voix.'],
 ['Tableau',[A.join(' | ')+' |',PH+' |',FR],'Moitié | moitié | phonétique | français | wolof, sur une même ligne.']];
 const ENTETE=[['Titre','le titre de l’œuvre'],['Cheikh','son auteur'],['Source du texte','édition et page, ou personne'],['Voix','qui récite, puis Kurel ou Rajass']];
 const LIGNES=[['Le numéro du vers','1'],['Le vers, une étoile entre ses moitiés',A.join(' * ')],['Sa phonétique',PH],['En français',FR],['En wolof','…']];
 const NOMS={titre:'Titre',arabe:'Titre arabe',maitre:'Cheikh',voie:'Voie',recueil:'Recueil',rang:'Rang dans le recueil',source:'Source du texte',traduction:'Source de la traduction'},AUTRES=['arabe','voie','recueil','rang','traduction'];
 /* lot : ce qui attend d'être enregistré. lieu : l'écran ouvert, et o, l'œuvre qu'il montre ; d : celle de l'appareil dont on corrige le texte. file : les fichiers à lire.
    travail : {quoi, n, sur}, ce qui est en cours ; ecrite : l'œuvre qui s'enregistre. la : les œuvres de l'appareil. joint : la voix que l'on joint à l'une d'elles ; mises : celles qu'on a laissées en fermant leur feuille. dit : le bilan du dernier lot a été montré. */
 let lot=K.neuf(),lieu='',o=null,d=null,file=[],travail=null,ecrite=null,la=[],joint=null,projet=null,ote=null,colle='',no=0,plie=false,dit=false;
 const brouillons=new Map(),mises=new Map(),vues=new Map();

 /* ---- Petites briques ---- */

 const page=()=>$('#oe-page'),souffle=()=>new Promise(ok=>setTimeout(ok)),combien=(n,s,p=s+'s')=>n+' '+(n>1?p:s),poids=s=>s.b.size<1e6?'moins de 1 Mo':Math.ceil(s.b.size/1e6)+' Mo';
 const tete=(titre,cible,dit)=>`<header class="oe-entete"><button type="button" data-oe="revenir:${e(cible)}" aria-label="${dit}">${signe('retour')}</button><h1>${titre}</h1></header>`;
 const etape=(n,t)=>`<h2 class="oe-etape-titre"><i>${n}</i>${t}</h2>`;
 const orne=`${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div>`;
 const premier=x=>{const v=x.vers.find(v=>v[0])||['…',''];return `<p class="oe-premier"><span class="oe-moities" ${T.arabe(v[0])?'lang="ar" dir="rtl"':'dir="auto"'}>${v.slice(0,2).filter(Boolean).map(s=>`<b>${e(s)}</b>`).join('')}</span></p>`};
 const petit=(attribut,types,dit)=>`<label class="oe-choisir"><input type="file" ${attribut}${types?` accept="${types}"`:''}><span>${dit}</span></label>`;
 const choisir=(attribut,types,dit,sous)=>`<label class="oe-choix"><input type="file" ${attribut} accept="${types}"><span>${signe('plus',17)} ${dit}</span><small>${sous}</small></label>`;
 const formats=()=>`<div class="oe-formats" tabindex="0" role="group" aria-label="Les mises en page reconnues">${FORMATS.map(([t,l,s])=>`<figure><strong>${e(t)}</strong><div>${l.map(m=>m?`<span ${T.arabe(m)?'lang="ar" dir="rtl"':'dir="ltr"'}>${e(m)}</span>`:'<br>').join('')}</div><figcaption>${e(s)}</figcaption></figure>`).join('')}</div>`;
 /* Ce que le lecteur d'écran annonce : une fois, quand cela change, et pas à chaque lettre tapée. */
 const afficher=(z,s)=>{if(z.textContent!==s)z.textContent=s},nommer=(b,s)=>{if(b.textContent!==s){b.textContent=s;b.setAttribute('aria-label',s)}};
 /* Une zone cachée, qui reste d'un écran à l'autre : si elle naissait avec son texte, il pourrait ne pas être dit. */
 const oreille=document.createElement('p');oreille.className='oe-annonce';oreille.setAttribute('role','status');
 const lues=l=>oreille.textContent=l.length===1?combien(l[0].vers.length,'vers reconnu','vers reconnus')+'.':combien(l.length,'œuvre')+'.';
 /* Redessiner sans perdre le curseur, ni ce qui est déplié. */
 function poser(zone,html){
  if(!zone||zone.dit===html)return;zone.dit=html;
  const a=document.activeElement,id=zone.contains(a)?a.id||a.dataset.oe:'',ou=id&&a.selectionStart!==undefined?[a.selectionStart,a.selectionEnd]:null,plis=new Map([...zone.querySelectorAll('details[id]')].map(x=>[x.id,x.open]));
  zone.innerHTML=html;
  for(const x of zone.querySelectorAll('details[id]'))if(plis.has(x.id))x.open=plis.get(x.id);
  if(!id)return;
  const b=[...zone.querySelectorAll('[id],[data-oe]')].find(x=>x.id===id||x.dataset.oe===id);b?.focus({preventScroll:true});if(ou)try{b?.setSelectionRange(...ou)}catch{}
 }
 /* Ce que l'on a écrit la dernière fois, et les maîtres que TURÂTH connaît : un geste, au lieu de le retaper. */
 const dernier=()=>{try{return JSON.parse(localStorage.getItem('oe-dernier'))||{}}catch{return {}}};
 const offres=k=>{const a=dernier()[k];return k==='maitre'?[...new Set([a,...P.maitres.map(m=>m.nom)].filter(Boolean))]:[a].filter(Boolean)};
 const puces=k=>`<div class="oe-puces" id="oe-puces-${k}"></div>`;
 /* Rien sous un champ rempli, et une seule offre de la dernière fois : celle du cheikh dit aussi la source. */
 function offrir(maitre,source){
  const a=dernier();
  for(const [k,s] of [['maitre',maitre],['source',source||!maitre&&a.maitre]]){
   const z=$('#oe-puces-'+k),l=offres(k);z.hidden=!!s||!l.length;
   poser(z,l.map((s,i)=>bouton(`mettre:${k}-${i}`,s===a[k]?'Comme la dernière fois\u00a0: '+[s,k==='maitre'&&!source&&a.source].filter(Boolean).join(' · '):s)).join(''))
  }
 }
 const listeNoms=()=>`<datalist id="oe-noms">${P.maitres.map(m=>`<option value="${e(m.nom)}"></option>`).join('')}</datalist>`;

 /* ---- Écouter un enregistrement avant de le garder ---- */

 const essai=new Audio();let ecoute='',adresse='';
 const taire=()=>{essai.pause();if(adresse){essai.removeAttribute('src');URL.revokeObjectURL(adresse)}ecoute=adresse=''};
 const ecouter=s=>{const dit=ecoute===s.cle&&!essai.paused?'Pause':'Écouter';return `<div class="oe-son">${signe('son',22)}<span><strong dir="auto">${e(s.nom)}</strong><small>${temps(s.ms)} · ${poids(s)}</small></span>${bouton('ouir:'+s.cle,dit,dit+' '+s.nom)}</div>`};
 for(const ev of ['play','pause'])essai.addEventListener(ev,()=>{for(const b of document.querySelectorAll('[data-oe^="ouir:"]')){b.textContent=!essai.paused&&b.dataset.oe==='ouir:'+ecoute?'Pause':'Écouter';b.setAttribute('aria-label',b.textContent+' '+b.parentElement.querySelector('strong').textContent)}});
 addEventListener('turath-son',ev=>{if(ev.detail!=='ajout')essai.pause()});
 function ouir(cle){
  if(ecoute===cle&&!essai.paused)return essai.pause();
  if(ecoute!==cle){const s=[...lot.sons,...joint?[joint.son]:[],...o?o.voix.map(v=>v.son):[]].find(s=>s?.cle===cle);if(!s)return;taire();ecoute=cle;essai.src=adresse=URL.createObjectURL(s.b)}
  dispatchEvent(new CustomEvent('turath-son',{detail:'ajout'}));return essai.play()
 }

 /* ---- Ce qui attend, si l'application se ferme ---- */

 let delai=0,charge=null,lu=false,ecriture=Promise.resolve();
 /* Les écritures se suivent. */
 const ecris=f=>{const p=ecriture.then(f);ecriture=p.catch(()=>{});return p};
 const change=x=>x.touche||x.saisis.size>0||x.voix.some(v=>v.saisis.size),retenir=()=>{delai||=setTimeout(noter,travail?4000:700)};
 /* La liste sans ses enregistrements, trop lourds, les corrections commencées et le texte collé. Rien ne s'écrit avant d'avoir relu ce qui attendait. */
 function noter(){
  clearTimeout(delai);delai=0;if(!lu)return;
  const l=K.retenir(lot),corrections=[...brouillons].filter(([,b])=>change(b.o)).map(([id,b])=>[id,{o:K.sansSon(b.o),vers:b.vers}]);
  (colle||l.oeuvres.length||l.perdus.length||corrections.length?M.agir('partiels','put',{no,colle,lot:l,corrections},'ajout'):M.agir('partiels','delete','ajout')).catch(()=>{})
 }
 async function charger(){
  try{
   const x=await M.agir('partiels','get','ajout');
   if(x){
    await bibliotheque();for(const y of x.lot.oeuvres)K.rejoindre(y,await chercher(y));
    // Celles qui ont eu le temps de s'enregistrer n'attendent plus, ni leurs fichiers.
    for(const y of x.lot.oeuvres.filter(y=>K.rejoint(y)&&!y.differe&&!K.complete(y))){K.oter(x.lot,y);x.lot.perdus=x.lot.perdus.filter(s=>!y.voix.some(v=>v.fichier===s))}
    K.placer(x.lot,la);for(const [id,b] of x.corrections)if(la.some(y=>y.id===id))brouillons.set(id,b);
    ({no,colle,lot}=x)
   }
  }catch{}
  lu=true
 }
 /* Une œuvre ne s'ouvre qu'une fois finie l'écriture en cours : elle ne montre, et ne garde, rien de périmé. L'accueil et l'ajout n'attendent pas. */
 const pret=async id=>{await (charge??=charger());if(id&&id!=='ajouter')await ecriture};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&delai)noter()});addEventListener('pagehide',()=>{if(delai)noter()});

 /* ---- Les écrans ---- */

 const vide=()=>!lot.oeuvres.length&&!lot.seuls.length;
 /* Une liste neuve ne garde rien de la précédente : ni ce qui valait « Pour toutes », ni ce qui n'avait pas été lu. */
 const commencer=()=>{const neuve=vide();if(neuve){Object.assign(lot,{refus:[],faits:[],perdus:[],commun:K.neuf().commun});plie=false}return neuve};
 function ouvrir(cle){
  if(!oreille.isConnected)document.body.append(oreille);if(cle==='coller')return coller();
  const x=lot.oeuvres.find(x=>x.cle===cle&&ouvrable(x));
  if(x&&travail?.quoi!=='garder'){lieu='oeuvre';o=x;o.refus='';return montrer()}
  if(cle)return location.replace('#oeuvres/ajouter');
  return accueil()
 }
 const accueil=()=>vide()&&!travail&&!lot.faits.length?entree():liste();
 /* On quitte l'écran : le son se tait, et ce qui est corrigé sans être enregistré attend. Ce qui est dans le champ du texte est toujours ce qui sera gardé. */
 function quitter(){
  taire();
  if(lieu==='corriger'){if(!change(o))brouillons.delete(d.f.id);else if(o!==ecrite)notice('Tes corrections ne sont pas enregistrées. Elles t’attendent dans «\u00a0Corriger le texte\u00a0».')}
  if(lieu==='oeuvre'&&retouche(o)&&!o.touche)try{relu(o)}catch{}
  lieu='';o=d=ote=null;if(delai)noter()
 }

 function entree(){
  lieu='entree';
  page().innerHTML=`${tete('Ajouter une œuvre','oeuvres','Retour aux œuvres')}
  <div class="oe-carte oe-depart">${orne}${projet?.titre?`<small class="oe-ruban">${e(projet.titre)}</small>`:''}<h2>Choisis tout à la fois</h2>
  <p>Textes, Word, sous-titres, enregistrements\u00a0: TURÂTH reconnaît chaque fichier et le range avec son œuvre.</p><label class="oe-grand"><input type="file" id="oe-fichiers" multiple><span>${signe('plus',20)} Choisir mes fichiers</span></label></div>
  <div class="oe-voies"><a href="#oeuvres/ajouter/coller">Coller un texte</a>${bouton('biblio','Mes livres')}</div>
  ${lot.perdus.length?`<p class="oe-remarque">L’application s’est fermée avant la fin. Choisis de nouveau\u00a0: <span dir="auto">${e(K.suite(lot.perdus.slice(0,8)))}</span>${lot.perdus.length>8?'…':'.'}</p>`:''}<div id="oe-refus">${refuses()}</div>
  <section class="oe-feuille">${S.coins}<h2>La fiche TURÂTH</h2><p>Le même modèle pour tous tes documents.</p>
  <div class="oe-papier">${ENTETE.map(([k,s])=>`<p><strong>${k} :</strong> ${s}</p>`).join('')}<dl>${LIGNES.map(([k,s])=>`<dt>${k}</dt><dd ${T.arabe(s)?'lang="ar" dir="rtl"':''}>${s}</dd>`).join('')}</dl></div>
  <div class="oe-voies">${bouton('modele','Copier le modèle')}${bouton('modele-partager','Partager le modèle')}</div>
  <div class="oe-consigne">${bouton('consigne','Copier la consigne')}<small>à donner à la personne qui prépare tes documents</small></div></section>
  <details class="oe-bloc"><summary><span>Pas de fiche ? Donne ton texte comme il est</span></summary><p>TURÂTH y cherche lui-même les vers, leurs deux moitiés, la phonétique, les traductions, les titres et les numéros.</p>${formats()}</details>`
 }
 const refuses=()=>lot.refus.length?`<section class="oe-bloc oe-refus"${lieu==='entree'?' role="alert"':''}><h2>${lot.refus.length>1?lot.refus.length+' fichiers n’ont pas été lus':'Un fichier n’a pas été lu'}</h2><ul>${lot.refus.map(r=>`<li><strong dir="auto">${e(r.nom)}</strong><span>${e(r.raison)}</span></li>`).join('')}</ul>${bouton('refus','Compris')}</section>`:'';

 function coller(){
  lieu='coller';
  page().innerHTML=`${tete('Coller un texte','oeuvres/ajouter','Retour')}
  <section class="oe-bloc oe-collage"><label>Ton texte, comme tu l’as reçu<small>Les vers, la phonétique et les traductions sont reconnus tout seuls.</small><textarea id="oe-colle" dir="auto" placeholder="Appuie longuement ici, puis «\u00a0Coller\u00a0»">${e(colle)}</textarea></label></section>
  <div class="oe-agir">${bouton('apercu','Reconnaître le texte')}</div>`;
  const z=$('#oe-colle');z.addEventListener('paste',()=>setTimeout(()=>{if(z.value.includes('\n'))reconnaitre().catch(erreur)}));
  setTimeout(()=>z.focus({preventScroll:true}))
 }
 async function reconnaitre(){
  const s=val('colle'),b=$('.oe-agir button');if(!s)return dire('Colle d’abord le texte.');
  b.disabled=true;b.textContent='Lecture du texte…';
  try{await new Promise(ok=>setTimeout(ok,30));await nourrir('texte '+ ++no,s)}finally{b.disabled=false;b.textContent='Reconnaître le texte'}
 }

 /* ---- Lire ---- */

 const raison=err=>err instanceof SyntaxError?'Impossible de lire ce fichier.':(maj(err.message)||'Ce fichier n’a pas pu être lu.').replace(' ou en PDF','').replace('les fichiers PDF, Word','les fichiers Word');
 const bibliotheque=async()=>la=(await M.liste()).map(({f,attente})=>({id:f.id,titre:f.titre,maitre:nom(f),vers:f.vers,voix:[...f.pistes,...attente||[]]}));
 /* La même œuvre, si elle est sur l'appareil. Des centaines se comparent par petits paquets : la page reste vive. */
 async function chercher(x){
  const lui=K.dite(x);
  for(let i=0;i<la.length;i++){if(i%40===39)await souffle();if(L.places({...la[i],ecrit:true},lui))return la[i]}
 }
 /* Un enregistrement de plus. Deux du même poids et de la même durée sont peut-être le même, redonné : leur contenu le dit. Trop lourd pour être gardé, il ne se lit pas : son nom suffit. */
 async function enregistrement(b){
  const s={cle:String(++no),b,nom:b.name||'Enregistrement',ms:await duree(b),lourd:b.size>LOURD,get atelier(){return allegeable(b)}},prendre=async s=>s.sha??=await C.sha(s.b);
  for(const y of lot.sons.filter(y=>y.b.size===b.size&&y.ms===s.ms))if(s.lourd?y.nom===s.nom:await prendre(y)===await prendre(s))return y;
  if(!s.lourd&&la.some(x=>x.voix.some(p=>p.octets===b.size&&p.duree===s.ms)))await prendre(s);
  return s
 }
 /* Un texte : une œuvre par fiche. Rend celles qu'il a données ou rejointes. */
 async function ranger(fichier,texte,document){
  if(/\u0000/.test(texte))throw Error('Ce fichier n’est pas un texte.');
  const fiches=F.ouvrir(texte),pleines=fiches.filter(f=>f.vers.length),l=[];
  if(!pleines.length)throw Error(fiches.find(f=>f.erreur)?.erreur||(fiches.some(f=>f.champs.titre)?'Cette fiche n’a pas encore de vers.':'Aucun vers reconnu dans ce texte.'));
  for(const f of fiches)if(f.erreur||!f.vers.length&&f.champs.titre)lot.refus.push({nom:f.champs.titre||fichier,de:fichier,raison:f.erreur?maj(f.erreur):'Sa fiche n’a pas encore de vers.'});
  for(const [rang,f] of pleines.entries()){
   let avant=vue();const x=K.ranger(lot,{fichier,rang,document:pleines.length===1?document||'':'',fiches:[f],brut:fiches.length===1?texte:undefined});
   // C'est l'œuvre que l'on regarde : l'écran la montre aussitôt telle qu'elle sera gardée.
   const ouverte=()=>{if(x!==o||vue()===avant)return;avant=vue();$('#oe-dialog')?.close();montrer();notice('Un de tes fichiers vient de compléter cette œuvre.')};
   ouverte();if(!x.recue){K.rejoindre(x,await chercher(x));ouverte()}
   l.push(x);etaler();await souffle()
  }
  return l
 }
 const vue=()=>lieu==='oeuvre'?JSON.stringify([o.vers,o.champs,o.propose,o.deja]):'';
 /* Un fichier, quel qu'il soit : son nom, puis son contenu, disent ce que c'est. */
 async function lire(b,seul){
  if(sonore(b)||await sorte(b)){const s=await enregistrement(b);if(!lot.sons.includes(s))lot.sons.push(s);return}
  const debut=await b.slice(0,64).text(),archive=debut.startsWith('PK')&&(await MushafLivret.zip(b).catch(()=>[])).some(x=>x.nom==='oeuvre.json');
  if(archive||/\.json$/i.test(b.name)||/^\s*\{\s*"/.test(debut)){
   if(!archive&&JSON.parse(await b.text())?.schema==='turath-sauvegarde-1')throw Error('C’est la sauvegarde de toute l’application\u00a0: elle se restaure dans les Paramètres.');
   if(seul)return ecris(()=>recevoir(b));
   const {f}=await OeuvresZip.lire(b,C);K.recevoir(lot,b,f,nom(f),la.find(x=>x.id===f.id));return
  }
  const r=await LivresFormats.ouvrir(b);
  if(r.type==='pdf')throw Error('Un PDF montre des pages, pas un texte. Donne plutôt le Word, le texte ou les sous-titres, ou colle le texte.');
  if(r.type==='image')throw Error('Une photo ne se lit pas comme un texte. Colle le texte, ou donne son fichier.');
  await ranger(b.name,r.texte,r.titre)
 }
 const surPlace=()=>lieu==='entree'||lieu==='liste',sonore=b=>SON.test(b.name)||/^(?:audio|video)\//.test(b.type),ordre=b=>sonore(b)?2:/\.(?:zip|json)$/i.test(b.name)?0:1;
 /* Les fichiers choisis, l'un après l'autre : les œuvres reçues et les textes d'abord, pour que les cartes arrivent, puis les sons, qui vont à leur œuvre. */
 async function lireTout(l=[]){
  const noms=new Set(l.map(b=>b.name));lot.refus=lot.refus.filter(r=>!noms.has(r.de));lot.perdus=lot.perdus.filter(s=>!noms.has(s));      // redonnés, ils se relisent
  file=[...file,...l].sort((a,b)=>ordre(a)-ordre(b));if(travail||!file.length)return;
  const neuve=commencer(),seul=neuve&&file.length===1;let recue;
  travail={quoi:'lire',n:0,sur:file.length};lot.faits=[];oreille.textContent='Je lis '+combien(file.length,'fichier')+'.';
  if(seul&&lieu==='entree')attendre();else if(surPlace())liste();
  try{
   await bibliotheque();
   while(file.length){
    const b=file.shift();
    travail.n++;travail.sur=travail.n+file.length;avancer();await souffle();
    try{recue=await lire(b,seul)}catch(err){lot.refus.push({nom:b.name||'Fichier sans nom',de:b.name,raison:raison(err)})}
   }
   accueillir()
  }finally{travail=null}
  if(lieu==='oeuvre'){voix();etat()}      // on l'a ouverte pendant ce temps : ses enregistrements viennent d'arriver
  if(!surPlace())return;
  if(recue){location.hash='oeuvres/'+recue.id;return notice(recue.differe?'Ce texte diffère du tien\u00a0: le tien est conservé'+(recue.quoi==='voix'?', et les voix reçues l’ont rejoint.':'.'):{neuve:'Œuvre enregistrée sur cet appareil.',voix:'Tu l’avais déjà\u00a0: ses voix l’ont rejointe.',la:'Tu l’avais déjà\u00a0: rien n’a changé.'}[recue.quoi])}
  if(neuve&&lot.oeuvres.length===1&&!lot.seuls.length&&!lot.refus.length){location.hash='oeuvres/ajouter/'+lot.oeuvres[0].cle;lues(lot.oeuvres)}
  else if(vide())accueil();
  else{liste();oreille.textContent=lot.oeuvres.length?combien(lot.oeuvres.length,'œuvre')+'\u00a0: '+$('#oe-dit').textContent+'.':combien(lot.seuls.length,'enregistrement')+' à ranger.'}
 }
 /* Chaque son à sa voix, et à son œuvre ce que sa notice en disait. */
 function accueillir(){
  K.placer(lot,la);noter();
  if(projet?.titre)K.connaitre(lot,{titre:projet.titre,arabe:projet.arabe,maitre:nom(projet)})
 }
 /* Un texte collé, ou pris dans Mes livres. */
 async function nourrir(fichier,texte,titre){
  await bibliotheque();commencer();lot.faits=[];const l=await ranger(fichier,texte,titre);accueillir();colle='';lues(l);
  const vers='#oeuvres/ajouter'+(l.length===1?'/'+l[0].cle:'');
  if(lieu==='coller')location.replace(vers);else if(location.hash===vers)liste();else location.hash=vers
 }
 function attendre(){const b=$('.oe-grand');b.classList.add('oe-lit');b.querySelector('input').disabled=true;b.querySelector('span').textContent='Lecture en cours…'}

 /* ---- Mes livres ---- */

 let livres=[];
 async function biblio(){
  livres=(await Livres.liste()).filter(f=>f.type==='texte'&&!f.absent);
  dialogue(`<h2>Mes livres</h2>${livres.length?`<p>Choisis celui dont tu veux faire une œuvre.</p>${livres.map((f,i)=>`<button type="button" class="oe-rang" data-oe="livre:${i}"><strong dir="auto">${e(f.titre)}</strong>${f.auteur?`<small>${e(f.auteur)}</small>`:''}</button>`).join('')}`:'<p>Aucun livre en texte sur cet appareil.</p><a href="#livres/ajouter">Ajouter un livre en texte</a>'}`)
 }
 async function livre(i){
  const f=livres[i],l=await Livres.texte(f.id),ar=l.some(v=>v[3]!==2&&T.arabe(v[0])),s=l.map(v=>v[3]===2?'# '+v[0].replace(/\n/g,' '):ar&&!T.arabe(v[0])?C.ligneDeLivre(v).replace(/\|+$/,''):C.ligneDeLivre(v)).join('\n');
  const n=F.ouvrir(s).reduce((n,x)=>n+x.vers.length,0);
  if(n===1&&s.length>160)throw Error('Ce livre ne donne qu’un seul vers, car il est rangé en longs passages\u00a0: il lui faudrait la mise en page «\u00a0Une ligne par passage\u00a0». Ferme cette feuille, et donne plutôt son fichier avec «\u00a0Choisir mes fichiers\u00a0».');
  await nourrir(f.titre,s,f.titre);clore()
 }

 /* ---- La liste ---- */

 const miennes=()=>lot.oeuvres.filter(x=>!K.rejoint(x)),commun=()=>d?{}:lot.commun,surAppareil=x=>!!x.deja&&!x.part&&la.some(y=>y.id===x.deja),ouvrable=x=>!x.recue||x.voix.length>0;
 /* Son texte a été retouché, et n'a pas été relu depuis : des vers corrigés à la main l'attendent. */
 const retouche=x=>{const t=x.textes.length===1&&x.textes[0];return !!t&&t.brut!==undefined&&(t.essai??t.brut)!==t.brut};
 /* Ce qui empêche d'enregistrer, en quelques mots ; '' si rien. */
 const reste=x=>{const l=K.manque(x,commun());return l.length?'il manque '+K.suite(l.map(([,s])=>s)):retouche(x)?'son texte retouché est à relire':''},prete=x=>!reste(x);
 /* Le visage du cheikh, quand son nom dit sûrement lequel. */
 const visages=new Map(),visage=s=>{if(!visages.has(s))visages.set(s,P.par(F.maitreDe(s,P.maitres)));const m=visages.get(s);return `<span class="oe-medaille">${m?`<img alt="" src="${e(image(m))}">`:S.rosace(40)}</span>`};
 function liste(){
  lieu='liste';vues.clear();const faits=lot.faits.length&&!travail;
  page().innerHTML=`${tete(faits?vide()?'C’est fait':'Tes œuvres':vide()&&!travail?'Ajouter une œuvre':'Tes œuvres à ajouter','oeuvres','Retour aux œuvres')}<div id="oe-faites"></div><div id="oe-compte"></div><div id="oe-perdus"></div>
  <div class="oe-cours" id="oe-cours" hidden><p><span></span><strong></strong></p><progress></progress></div><div id="oe-tous"></div>
  <div id="oe-cartes" class="oe-cartes"></div><div id="oe-seuls"></div><div id="oe-refus"></div>
  <div id="oe-encore" class="oe-voies">${petit('id="oe-fichiers" multiple','',faits&&vide()?'＋ En ajouter d’autres':'＋ D’autres fichiers')}<a href="#oeuvres/ajouter/coller">Coller un texte</a>${bouton('biblio','Mes livres')}</div><div id="oe-abandon">${bouton('abandon','Abandonner cette liste')}</div>
  <div class="oe-agir"><p id="oe-dit"></p>${bouton('tout','Tout enregistrer')}</div>${listeNoms()}`;
  etaler()
 }
 /* Ce qui se fait, et ce que cela donne : la barre d'avancée prend la place de « Pour toutes », et les cartes ne bougent pas quand elle s'en va. */
 function avancer(){
  const z=$('#oe-cours');if(!z)return;
  const l=lot.oeuvres,n=l.length,s=lot.seuls.length,r=lot.refus.length,fini=lot.faits.length&&!travail,sons=l.reduce((n,x)=>n+x.voix.filter(v=>v.son).length,0),devines=l.filter(x=>x.propose&&!x.vu&&!K.rejoint(x)).length;
  // Après un lot, une œuvre déjà gardée n'attend plus : seulement le nom d'une de ses voix.
  const seules=fini&&voixSeules(),encore=fini?n>1?' attendent encore':' attend encore':'';
  poser($('#oe-compte'),n||s||r?`<p class="oe-compte">${seules?`<span>${seules.replace(/^\d+ voix/,'<strong>$&</strong>')}</span>`:n?`<span><strong>${combien(n,'œuvre')}</strong>${encore||(sons?' · '+combien(sons,'enregistrement'):'')}</span>`:''}${travail?'':(s?bouton('voir:seuls',combien(s,'enregistrement')+' à ranger'):'')+(r?bouton('voir:refus',combien(r,'fichier non lu','fichiers non lus')):'')}</p>${travail||!devines?'':`<p class="oe-devine">${devines>1?devines+' titres sont devinés\u00a0: parcours-les.':'Un titre est deviné\u00a0: vérifie-le.'}</p>`}`:'');
  z.hidden=!travail;if(!travail)return;
  const ou=travail.n+' sur '+travail.sur,barre=z.querySelector('progress');
  z.querySelector('span').textContent=travail.quoi==='lire'?'Je lis tes fichiers':'J’enregistre';z.querySelector('strong').textContent=ou;
  barre.max=travail.sur;barre.value=travail.n;barre.setAttribute('aria-label',ou)
 }
 /* Des voix pour des œuvres déjà gardées : ce n'est plus l'œuvre qui attend. */
 function voixSeules(){
  const l=miennes().length?[]:lot.oeuvres.flatMap(x=>x.voix.filter(v=>v.son)),n=l.filter(v=>!K.nomme(v)).length;
  return n?combien(n,'voix attend son nom','voix attendent leur nom'):l.length?combien(l.length,'voix attend d’être enregistrée','voix attendent d’être enregistrées'):''
 }
 /* Ce qui vient d'être enregistré. */
 const compte=q=>lot.faits.filter(f=>f.quoi===q).length,bilan=()=>{const n=compte('neuve'),v=compte('voix');return n?combien(n,'œuvre ajoutée','œuvres ajoutées'):v?combien(v,'œuvre complétée','œuvres complétées'):'Rien à ajouter'};
 const tropLourds=l=>l.length?`Trop ${l.length>1?'lourds, pas gardés':'lourd, pas gardé'}\u00a0: ${K.suite([...l.slice(0,3),...l.length>3?[combien(l.length-3,'autre')]:[]])}.`:'';
 function faites(){
  const l=lot.faits,neuves=compte('neuve'),jointes=compte('voix'),deja=compte('la'),lourds=tropLourds(l.flatMap(f=>f.lourds)),aussi=[neuves&&jointes?combien(jointes,'autre a reçu ses voix','autres ont reçu leurs voix'):'',deja?combien(deja,'y était déjà','y étaient déjà'):''].filter(Boolean);
  return `<div class="oe-carte oe-faites">${orne}<small class="oe-ruban">${neuves||jointes?'C’est enregistré':'Déjà sur ton appareil'}</small><h2 tabindex="-1">${bilan()}</h2>
  ${aussi.length?`<p>${aussi.join(', ')}.</p>`:''}${lourds?`<p dir="auto">${e(lourds)}</p>`:''}<ul>${l.slice(0,4).map(f=>`<li><a href="#oeuvres/${e(f.id)}"><span dir="auto">${e(f.titre)}</span>${signe('suite',15)}</a></li>`).join('')}</ul>${l.length>4?`<p>Et ${combien(l.length-4,'autre')}, dans ta bibliothèque.</p>`:''}
  ${publie()&&l.some(f=>f.quoi!=='la')?`<button type="button" class="oe-voir" data-at="lot:${e(l.map(f=>f.id).join(':'))}">Envoyer à l’atelier</button>`:''}
  <a class="oe-voir" href="#oeuvres">Voir mes œuvres</a></div>`
 }
 function etaler(){
  if(lieu!=='liste')return;
  const enTrain=!!travail,t=$('#oe-tous'),n=lot.perdus.length;
  avancer();dit=!enTrain&&lot.faits.length>0;poser($('#oe-faites'),dit?faites():'');poser($('#oe-refus'),enTrain?'':refuses());
  poser($('#oe-perdus'),enTrain||!n?'':`<div class="oe-remarque oe-ote"><span>Ta liste est revenue, sauf ${n>1?n+' fichiers\u00a0: choisis-les de nouveau, chacun retrouvera sa place.':'un fichier\u00a0: choisis-le de nouveau, il retrouvera sa place.'}</span>${petit('id="oe-rendus" multiple','',n>1?'Les choisir':'Le choisir')}</div>`);
  if(enTrain||miennes().length<2&&!Object.values(lot.commun).some(Boolean))t.replaceChildren();
  else if(!t.firstChild){
   t.innerHTML=`<details class="oe-bloc" id="oe-pour"><summary><span>Pour toutes<small id="oe-tous-dit"></small></span></summary>
  <label>Cheikh<input id="oe-tous-maitre" data-tous="maitre" list="oe-noms" maxlength="240" autocomplete="off" enterkeyhint="next" value="${e(lot.commun.maitre)}"></label>${puces('maitre')}
  <label>Source du texte<input id="oe-tous-source" data-tous="source" maxlength="1000" autocomplete="off" enterkeyhint="done" value="${e(lot.commun.source)}"></label>${puces('source')}
  <label>Genre<select id="oe-tous-genre" data-tous="genre">${options({'':'Poème',wird:'Wird',traite:'Traité'},lot.commun.genre)}</select></label></details>`;
   const pour=t.firstChild;pour.open=!plie&&manquent()>1;pour.ontoggle=()=>plie=!pour.open      // ouvert d'office s'il sert, jusqu'à ce qu'on le referme
  }
  cartes();
  poser($('#oe-seuls'),enTrain||!lot.seuls.length?'':`<section class="oe-bloc"><h2>À quelle œuvre ?</h2><p>${lot.seuls.length>1?'Le nom de ces enregistrements ne le dit pas.':'Le nom de cet enregistrement ne le dit pas.'}</p>${lot.seuls.map(({son:s,propose:q})=>{const p=q?.cle?K.valeur(q,'titre'):la.find(x=>x.id===q)?.titre;return `<article class="oe-seul">${ecouter(s)}${p?`<p>Peut-être «\u00a0${e(p)}\u00a0»\u00a0?</p>`:''}<div class="oe-suites">${p?bouton('oui:'+s.cle,'Oui, c’est elle'):''}${bouton('chez:'+s.cle,p?'Une autre œuvre':'Choisir son œuvre',(p?'Une autre œuvre pour ':'Choisir l’œuvre de ')+s.nom)}</div></article>`}).join('')}</section>`);
  for(const q of ['#oe-encore','#oe-abandon'])$(q).hidden=enTrain;$('#oe-abandon').hidden||=vide();
  $('.oe-agir').hidden=enTrain||!lot.oeuvres.length;$('#oe-cartes').inert=travail?.quoi==='garder';
  etat()
 }
 /* À combien d'œuvres il manque ce que « Pour toutes » donne d'un coup : le cheikh, ou la source. */
 const sans=k=>miennes().filter(x=>!K.valeur(x,k)).length,manquent=()=>Math.max(sans('maitre'),sans('source'));
 function carte(x){
  const titre=K.valeur(x,'titre')||'Sans titre',maitre=K.valeur(x,'maitre',lot.commun),r=K.rejoint(x),ici=surAppareil(x),manque=reste(x),neuves=x.neuves?.length||0,nb=x.voix.length+neuves;
  const n=r?0:relire.reste(x),lourds=x.voix.filter(v=>v.son?.lourd&&!v.son.atelier).length,attendent=x.voix.filter(v=>!v.son&&!v.gros&&!K.dejaLa(x,v)?.sha256).length,autres=x.ecarts.reduce((n,y)=>n+y.n,0),jointes=x.voix.filter(v=>K.apporte(x,v)).length+neuves;
  const notes=[n?n+' à relire':'',lourds?combien(lourds,'enregistrement trop lourd','enregistrements trop lourds'):'',attendent?combien(attendent,'voix attend son enregistrement','voix attendent leur enregistrement'):'',x.plus?combien(x.plus,'ligne vide sera remplie','lignes vides seront remplies'):'',
   ici&&x.differe?combien(x.differe,'vers diffère du tien, qui reste','vers diffèrent des tiens, qui restent'):'',!r&&autres?combien(autres,'vers différent laissé','vers différents laissés'):'',!r&&x.inconnus.length?combien(x.inconnus.length,'ligne sans place','lignes sans place'):''].filter(Boolean);
  const suite=manque||(ici&&jointes?jointes>1?'ses voix la rejoindront':'sa voix la rejoindra':''),dit=x.refus||(ici?'Déjà sur ton appareil'+(suite?'\u00a0: '+suite:''):manque?maj(manque):x.recue?'Œuvre reçue':'Prête'),nomme=`<strong dir="auto">${e(titre)}</strong>${maitre?`<small dir="auto">${e(maitre)}</small>`:''}`;
  return `<article class="oe-oeuvre${manque||x.refus?' oe-manque':''}">${visage(maitre)}${ouvrable(x)?`<a class="oe-nom" href="#oeuvres/ajouter/${x.cle}" aria-describedby="oe-e${x.cle}">${nomme}</a>`:`<div class="oe-nom">${nomme}</div>`}${bouton('ecarter:'+x.cle,'×',`Retirer « ${titre} » de la liste`)}
  ${premier(x)}<div class="oe-pied"><small>${x.vers.length} vers${nb?' · '+nb+' voix':''}${notes.length?' · '+e(notes.join(' · ')):''}</small><p class="oe-etat" id="oe-e${x.cle}">${manque||x.refus?'':signe('valide',15)}<span>${e(dit)}</span></p></div></article>`
 }
 /* Les cartes se posent une à une, et seules celles qui changent sont refaites : la liste ne saute pas sous le doigt. */
 function cartes(){
  const z=$('#oe-cartes'),l=lot.oeuvres.map(x=>['oe-o'+x.cle,carte(x)]);
  if(ote)l.splice(ote.rang,0,['oe-ote',`<p class="oe-remarque oe-ote">«\u00a0${e(ote.titre)}\u00a0» retirée de la liste. ${bouton('rendre','La remettre')}</p>`]);
  const cles=new Set(l.map(([c])=>c));for(const c of vues.keys())if(!cles.has(c)){document.getElementById(c)?.remove();vues.delete(c)}
  let ici=z.firstElementChild;
  for(const [c,html] of l){
   let x=document.getElementById(c);
   if(vues.get(c)!==html){
    const m=document.createElement('template');m.innerHTML=html;const neuve=m.content.firstElementChild;neuve.id=c;
    if(x){if(x===ici)ici=neuve;x.replaceWith(neuve)}else{if(travail)neuve.classList.add('oe-vient');z.insertBefore(neuve,ici)}
    x=neuve;vues.set(c,html)
   }else if(x!==ici)z.insertBefore(x,ici);
   ici=x.nextElementSibling
  }
 }
 function ecarter(cle){
  const x=lot.oeuvres.find(x=>x.cle===cle),rang=lot.oeuvres.indexOf(x);
  ote={rang,titre:K.valeur(x,'titre')||'Sans titre',rendre:K.oter(lot,x)};etaler();$('#oe-ote button').focus({preventScroll:true})
 }

 /* ---- Un enregistrement dont l'œuvre est inconnue ---- */

 let vise=null,trouvees=[],rang=0,sur=0;
 /* On l'écoute, on dit qui récite, on touche son œuvre, et le suivant arrive. */
 async function chez(cle,suite){
  const x=lot.seuls.find(x=>x.son.cle===cle);if(!x)return;
  vise=x.son;
  if(suite)rang++;else{rang=1;sur=lot.seuls.length;await bibliotheque()}
  dialogue(`<h2>À quelle œuvre ?${sur>1?` · ${rang} sur ${sur}`:''}</h2>${ecouter(vise)}<p class="oe-suite">Qui récite ? Dis-le, puis touche son œuvre.</p>${recite('recite:',vise.style??L.nomme(vise.nom).style)}<label>Chercher<input id="oe-qui" autocomplete="off" placeholder="Un titre, un cheikh"></label><div id="oe-qui-liste"></div>${bouton('laisser','Ne pas l’ajouter')}`);
  $('#oe-qui').oninput=lister;lister()
 }
 function lister(){
  const q=C.plier(val('qui')),dit=L.nomme(vise.nom).titre||L.lisible(vise.nom),vues=new Set(lot.oeuvres.map(x=>x.deja).filter(Boolean));
  const l=[...lot.oeuvres.map(x=>({x,titre:K.valeur(x,'titre')||'Sans titre',maitre:K.valeur(x,'maitre',lot.commun)})),...la.filter(x=>!vues.has(x.id))];
  trouvees=l.filter(x=>C.plier(x.titre+' '+x.maitre).includes(q)).map(x=>[F.titres(dit,x.titre),x]).sort((a,b)=>b[0]-a[0]).slice(0,30).map(([,x])=>x);
  $('#oe-qui-liste').innerHTML=trouvees.map((x,i)=>`<button type="button" class="oe-rang" data-oe="donner:${i}"><strong dir="auto">${e(x.titre)}</strong>${x.maitre?`<small>${e(x.maitre)}</small>`:''}</button>`).join('')||`<p>${l.length?'Aucune œuvre de ce nom.':'Ajoute d’abord le texte de son œuvre.'}</p>`
 }
 async function donner(x){
  let y=x.x;if(!y){const f=await M.fiche(x.id);y=K.depuis(lot,f);y.champs.maitre=nom(f.f)}
  const v=K.confier(lot,y,vise).voix.find(v=>v.son===vise);
  if(vise.style||v.nee&&vise.style===''){Object.assign(v,{style:vise.style,devine:false});v.saisis.add('style')}      // ce qu'on a touché dans la feuille
  return ensuite(y)
 }
 /* Au suivant. Après le dernier, la carte de l'œuvre qu'il a rejointe. */
 function ensuite(y){
  const x=lot.seuls[0],feuille=!!$('#oe-dialog');taire();
  if(vide())accueil();else etaler();
  if(x&&feuille)return chez(x.son.cle,true);
  if(feuille)clore();
  const z=$(x?`[data-oe="chez:${x.son.cle}"]`:y?`#oe-o${y.cle} a`:'#oe-fichiers');if(z)aller(z)
 }

 /* ---- Une œuvre ---- */

 const champ=(k,plus='')=>`<label>${NOMS[k]}<input id="oe-${k}" data-champ="${k}" maxlength="${/source|traduction/.test(k)?1000:240}" dir="auto" autocomplete="off" enterkeyhint="next" value="${e(o.champs[k]||(k==='titre'?o.propose:''))}"${plus}></label>`;
 const devine=ligne=>`<p class="oe-devine">D’après ${ligne?'la première ligne':'le nom du fichier'}\u00a0: vérifie-le.</p>`;
 function montrer(repris){
  const r=K.rejoint(o),ici=surAppareil(o),plusieurs=!d&&lot.oeuvres.length+lot.seuls.length>1,gagne=o.voix.some(v=>K.apporte(o,v))||o.plus>0;o.vu=true;
  page().innerHTML=`${tete(d?'Corriger le texte':plusieurs?'Vérifie cette œuvre':'Ajouter une œuvre',d?'oeuvres/'+d.f.id:'oeuvres/ajouter',d?'Retour à l’œuvre':'Retour à la liste')}
  <div class="oe-carte oe-reconnue">${orne}<small class="oe-ruban" id="oe-nombre"></small><h2 id="oe-nomme" dir="auto"></h2><div id="oe-premier"></div></div>
  ${repris?`<div class="oe-remarque oe-ote"><span>Tes corrections sont là, comme tu les avais laissées.</span>${bouton('repartir','Repartir du texte enregistré')}</div>`:''}
  ${r?`<section class="oe-bloc"><h2>${ici?'Elle est déjà sur ton appareil':'Tu l’as reçue'}</h2><p>${gagne?'Son texte ne change pas\u00a0: ce qui suit la rejoindra.':'Son texte ne change pas, et ce fichier n’apporte pas d’autre voix.'}${o.plus?` ${combien(o.plus,'ligne y était vide\u00a0: elle sera remplie','lignes y étaient vides\u00a0: elles seront remplies')}.`:''}${ici&&o.differe?` ${combien(o.differe,'vers y est écrit autrement\u00a0: le tien reste','vers y sont écrits autrement\u00a0: les tiens restent')}.`:''}</p><div class="oe-voies">${ici?`<a href="#oeuvres/${e(o.deja)}">Voir l’œuvre</a>`:''}${o.textes.length&&!o.recue?bouton('part','En faire une œuvre à part'):''}</div></section>`
  :`${o.ecarts.map(x=>`<p class="oe-remarque">«\u00a0${e(x.fichier)}\u00a0» a ${combien(x.n,'vers différent\u00a0: il n’a pas été repris','vers différents\u00a0: ils n’ont pas été repris')}.</p>`).join('')}<div id="oe-apercu"></div>${brut()}<section class="oe-bloc">${etape(2,'L’œuvre')}
  ${champ('titre')}${o.propose?`<div id="oe-titre-dit">${devine(o.ligne)}</div>`:''}
  ${champ('maitre',' list="oe-noms"')}<p class="oe-devine" id="oe-maitre-dit" hidden></p>${puces('maitre')}
  ${champ('source',' placeholder="Édition et page, ou personne"')}<p class="oe-devine" id="oe-source-dit" hidden></p>${puces('source')}
  <label>Genre<select id="oe-genre" data-champ="genre">${options(genres,K.valeur(o,'genre',commun())||'poeme')}</select></label>
  <details id="oe-autres"><summary><span>D’autres renseignements<small>${e(AUTRES.filter(k=>o.champs[k]).map(k=>NOMS[k]).join(' · ')||'Titre arabe, voie, recueil\u00a0: si tu les as')}</small></span></summary>${AUTRES.map(k=>champ(k)).join('')}</details>
  ${o.inconnus.length?`<p class="oe-remarque">Dans ta fiche, ces lignes n’ont pas trouvé leur place :<br>${o.inconnus.map(e).join('<br>')}</p>`:''}</section>`}
  <section class="oe-bloc" id="oe-chants"></section>
  <div class="oe-agir"><p id="oe-dit" role="status"></p>${plusieurs?bouton('suivante','La suivante'):bouton('sauver','Enregistrer')}</div>${listeNoms()}`;
  if(!r)relire.montrer(o,{numero:1,nom:d?'Les vers':'Relis les vers',neuf:!d,porte,change:()=>{voix();etat()}});
  voix();etat()
 }
 /* Ce qui partirait avec un vers retiré. */
 function porte(v){const i=d?o.origine.indexOf(v):-1;return i<0?'':d.notes[i]?'Ce vers porte ta note':d.favoris.includes(i)?'Tu as gardé ce vers':''}
 const suivante=()=>{const l=lot.oeuvres,i=l.indexOf(o);return [...l.slice(i+1),...l.slice(0,i)].find(x=>!prete(x))};

 /* Le texte tel qu'on l'a donné : on le retouche, et tout est relu. Ce qui est dans ce champ est toujours ce qui sera gardé. */
 const seulTexte=()=>o.textes.length===1&&o.textes[0].brut!==undefined?o.textes[0]:null;
 function brut(){
  const t=!d&&seulTexte();
  return t?`<details class="oe-bloc" id="oe-donne"${retouche(o)?' open':''}><summary><span>Le texte tel que tu l’as donné</span></summary><label>Retouche-le ici, puis fais-le relire<textarea rows="9" id="oe-brut" dir="auto">${e(t.essai??t.brut)}</textarea></label><div id="oe-relit"${retouche(o)?'':' hidden'}>${bouton('relire-texte','Relire ce texte')}</div>${T.estSousTitres(t.brut)?'':`<label>Mise en page du texte<select id="oe-mode">${options(MISES,t.mode||'auto')}</select></label>`}</details>`:''
 }
 function relireBrut(){
  const t=!d&&seulTexte(),mode=$('#oe-mode')?.value||'auto';
  if(!t||!retouche(o)&&mode===(t.mode||'auto'))return true;
  if(o.touche){dialogue(`<h2>Relire tout le texte ?</h2><p>Les corrections que tu as faites aux vers seraient perdues.</p>${bouton('relire-tout','Relire tout')}${bouton('garder-corrections','Garder mes corrections')}<p>Si tu les gardes, ce que tu viens de changer dans ce champ sera enlevé.</p>`);return false}
  refaire(mode);return true
 }
 function refaire(mode=$('#oe-mode')?.value||'auto'){
  if(relu(o,mode))return revenir('oeuvres/ajouter');
  montrer();$('#oe-donne').open=true;$('#oe-apercu').scrollIntoView();notice(combien(o.vers.length,'vers reconnu','vers reconnus')+'.')
 }
 /* Le texte de cette œuvre est relu. Rend vrai s'il en dit maintenant plusieurs : celle qui a ses vers garde ce qu'on y a écrit et ses enregistrements, les autres rejoignent la liste. */
 function relu(x,mode=x.textes[0].mode||'auto'){
  const t=x.textes[0],s=t.essai??t.brut,fiches=F.ouvrir(s,mode).filter(f=>f.vers.length),plusieurs=fiches.length>1;
  if(!fiches.length)throw Error('Aucun vers reconnu dans ce texte.');
  const rang=Math.max(0,fiches.findIndex(f=>L.places(K.dite(x),{titre:f.champs.titre,vers:f.vers})));
  Object.assign(t,{fiches:[fiches[rang]],rang,brut:plusieurs?undefined:s,mode});delete t.essai;
  Object.assign(x,{touche:false,vue:null,avant:null,debut:0});K.refaire(x);
  for(const y of [x,...fiches.flatMap((f,k)=>k===rang?[]:[K.ranger(lot,{fichier:t.fichier,rang:k,document:'',fiches:[f]})])])if(!y.recue)K.rejoindre(y,la.find(z=>L.places({...z,ecrit:true},K.dite(y))));
  K.placer(lot,la);return plusieurs
 }

 /* ---- Ses voix ---- */

 /* Qui publie peut donner un enregistrement de plus de 50 Mo : l'atelier le garde et l'allège. Au moment d'enregistrer, il le lui confie. */
 const publie=()=>present('atelier')&&Atelier.pret(),allegeable=b=>b.size>LOURD&&b.size<=5e8&&publie();
 async function confier(x){for(const {son:s} of x.voix)if(s?.atelier&&!s.gros)s.gros=await Atelier.confier(s.b,s.ms)}
 const sujet=()=>joint?.o||o,ORALE='Calée par ses sous-titres\u00a0: à vérifier à l’oreille',MUETTE='Le texte ne la suit pas encore';
 function calage(v){
  const x=sujet();
  if(v.piste)return !v.piste.reperes.length?MUETTE:/ · à vérifier/.test(v.piste.nom)?'Calée\u00a0: à vérifier à l’oreille':'Calée';
  if(K.dejaLa(x,v)?.sha256)return K.apporte(x,v)?ORALE:x.recue&&!surAppareil(x)?'Reçue avec l’œuvre':'Déjà sur ton appareil';
  if(!v.son&&v.gros)return Math.ceil(v.gros.octets/1e6)+' Mo\u00a0: l’atelier l’allégera';
  if(!v.son)return v.temps?'Ses sous-titres attendent son enregistrement':'Son enregistrement manque';
  return v.son.atelier?poids(v.son)+'\u00a0: l’atelier l’allégera':v.son.lourd?'Enregistrement trop lourd\u00a0: '+poids(v.son):v.temps&&!K.refuse(v)?ORALE:MUETTE
 }
 const TROP=s=>`Cet enregistrement pèse ${poids(s)}, et l’appareil en garde 50 au plus. Donne-le plus léger, en MP3 par exemple.`;
 const recite=(op,style)=>`<div class="oe-deux" role="group" aria-label="Kurel ou Rajass">${[['kurel','Kurel','un groupe'],['rajass','Rajass','une personne']].map(([s,t,x])=>`<button type="button" data-oe="${op}${s}" aria-pressed="${style===s}"><strong>${t}</strong><small>${x}</small></button>`).join('')}</div>`;
 const editeur=(v,k)=>`<label>Qui récite ?<input id="oe-nom${k}" data-dit="${k}:nom" maxlength="200" dir="auto" autocomplete="off" enterkeyhint="next" value="${e(v.nom||v.propose)}"></label>${v.propose&&!v.nom||v.devine?`<div id="oe-nom${k}-dit">${devine()}</div>`:''}
 ${recite(`style:${k}-`,v.style)}
 <label>D’où vient cette voix\u00a0? (si tu le sais)<input id="oe-de${k}" data-dit="${k}:source" maxlength="1000" dir="auto" autocomplete="off" enterkeyhint="done" placeholder="Une personne, un disque" value="${e(v.source)}"></label>${v.accord?`<label>Accord<input id="oe-accord${k}" data-dit="${k}:accord" maxlength="1000" dir="auto" autocomplete="off" value="${e(v.accord)}"></label>`:''}`;
 const sousTitres=k=>petit(`id="oe-srt${k}" data-srt="${k}"`,'.srt,.vtt,application/x-subrip,text/vtt','Donner ses sous-titres');
 function uneVoix(v,k){
  const refus=K.refuse(v),dit=K.nomme(v)||K.sansEtat(K.dejaLa(o,v)?.nom||'');
  return `<details class="oe-voix" id="oe-voix${k}"${o.voix.length<2||v.son&&!dit?' open':''}><summary>${signe('son',22)}<span><strong dir="auto">${e(dit||'Nouvelle voix')}</strong><small>${e(calage(v))}</small></span></summary>
  ${editeur(v,k)}${v.piste?'':`${v.son?ecouter(v.son):''}${v.son?.lourd&&!v.son.atelier?`<p class="oe-remarque">${TROP(v.son)}${v.temps?' Ses temps l’attendent.':''} Tout le reste s’enregistre.</p>`:''}${refus?`<p class="oe-remarque">${e(refus)} Ils attendront le bon.</p>`:''}
  ${v.son?'':choisir(`id="oe-son${k}" data-son="${k}"`,'audio/*','Choisir l’enregistrement','50 Mo au plus')}
  <div class="oe-suites">${v.son?petit(`id="oe-son${k}" data-son="${k}"`,'audio/*','Changer l’enregistrement'):''}${v.temps?'':sousTitres(k)}${bouton('oter-voix:'+k,'Retirer cette voix')}</div>`}</details>`
 }
 function voix(){
  const z=$('#oe-chants');if(joint)return dessinerJoint();if(!z)return;
  poser(z,`${etape(K.rejoint(o)?1:3,'Ses voix')}${o.voix.length?'':'<p>Tu peux l’enregistrer sans voix, et en joindre une plus tard.</p>'}${o.voix.map(uneVoix).join('')}${o.perdue?`<p class="oe-remarque oe-ote">Voix retirée. ${bouton('rendre-voix','La remettre')}</p>`:''}${o.voix.length<K.SEIZE?bouton('autre-voix','＋ '+(o.voix.length?'Une autre voix':'Ajouter une voix')):''}`)
 }
 /* Les sons du lot. Celui d'une œuvre que l'on corrige, ou que l'on joint à la sienne, n'en est pas : il n'ira à aucune autre. */
 const lacher=s=>{lot.sons=lot.sons.filter(y=>y!==s)},prendre=(x,s)=>{if(s&&lot.oeuvres.includes(x)&&!lot.sons.includes(s))lot.sons.push(s)};
 async function sonDe(k,b){
  const x=sujet(),v=x.voix[k],s=await enregistrement(b),n=L.nomme(s.nom,K.valeur(x,'titre'));
  lacher(v.son);prendre(x,s);lot.seuls=lot.seuls.filter(y=>y.son!==s);for(const w of x.voix)if(w.son===s)w.son=null;
  v.son=s;v.saisis.add('son');if(!v.nom)v.propose||=n.voix;if(!v.style&&n.style){v.style=n.style;v.devine=true}
  voix();etat()
 }
 async function tempsDe(k,b){
  const x=sujet(),v=x.voix[k],s=LivresFormats.decoder(new Uint8Array(await b.arrayBuffer()));v.temps=T.tempsDe(s,x.vers);v.saisis.add('temps');voix();etat()
 }

 /* ---- Joindre une voix à une œuvre déjà là ---- */

 const reconnu=x=>JSON.stringify([x.f.vers,x.f.pistes.map(p=>p.id),x.attente]);
 function joindre(x){
  const m=mises.get(x.f.id),l=K.neuf();
  joint=m?.vu===reconnu(x)?m:{vu:reconnu(x),d:x,lot:l,o:K.depuis(l,x),son:null};joint.d=x;dessinerJoint(true)
 }
 function dessinerJoint(neuve){
  const {o:x,son}=joint,k=x.voix.findIndex(v=>v.son===son&&son),v=x.voix[k],l=x.voix.filter(v=>!v.nee),noms=l.map(v=>K.nomme(v)||'Une voix sans nom'),refus=v?K.refuse(v):'';
  const html=!son?`${l.length?`<p class="oe-remarque">${l.length>1?'Attendent leur enregistrement':'Attend son enregistrement'} : ${e(noms.join(', '))}.</p>`:''}${choisir('id="oe-son"','audio/*','Choisir l’enregistrement','50 Mo au plus')}`
  :`${ecouter(son)}${l.length?`<label>Cette voix<select id="oe-cette">${options({...Object.fromEntries(noms.map((s,i)=>[i,s])),'':'Une autre voix'},v.nee?'':String(l.indexOf(v)))}</select></label>`:''}${editeur(v,k)}<p class="oe-remarque">${e(refus?refus+' Ils attendront le bon.':calage(v)+'.')}</p>${bouton('attacher','Joindre le son')}<div class="oe-suites">${petit('id="oe-son"','audio/*','Changer l’enregistrement')}${v.temps?'':sousTitres(k)}</div>`;
  if(neuve)dialogue(`<h2>Joindre une voix</h2><div id="oe-joint">${html}</div>`);else poser($('#oe-joint'),html)
 }
 async function sonJoint(b){
  if(b.size>LOURD&&!allegeable(b))throw Error(TROP({b}));
  const j=joint,{o:x,d:y,lot:l}=j,s=await enregistrement(b);if(!s.lourd)s.sha??=await C.sha(b);if(joint!==j)return;      // la feuille s'est refermée entre-temps
  const v=x.voix.find(v=>v.son);j.son=s;
  if(s.sha&&y.f.pistes.some(p=>p.sha256===s.sha)){x.voix=[K.voix({son:s})];return attacher(true)}
  if(!v)K.confier(l,x,s);else{v.son=s;if(v.nee)v.propose=L.nomme(s.nom,x.champs.titre).voix}
  dessinerJoint()
 }
 function cette(i){
  const {o:x,son}=joint;for(const v of x.voix)if(v.son===son)v.son=null;
  x.voix=x.voix.filter(v=>!v.nee);const v=i===''?null:x.voix[i],n=L.nomme(son.nom,x.champs.titre);
  if(v)v.son=son;else x.voix.push(K.voix({nee:true,propose:n.voix,style:n.style,devine:!!n.style,son}));
  dessinerJoint()
 }
 async function attacher(connue){
  const {o:x,d:{f:{id}},son}=joint,k=x.voix.findIndex(v=>v.son===son);
  if(!connue&&!K.nomme(x.voix[k])){$('#oe-nom'+k).focus();return dire('Dis qui récite\u00a0: un nom, ou seulement Kurel ou Rajass.')}
  await ecris(async()=>{await confier(x);liberer(id);const r=await K.composer(x,{ici:await M.fiche(id),faire,maitres:P.maitres});await M.poser(r.d,r.sons)});
  mises.delete(id);if(joint?.o===x){joint=null;clore()}
  taire();notice(connue?'L’enregistrement a retrouvé sa voix.':'Voix jointe.');return revoir(id)
 }

 /* ---- Écrire, et savoir où l'on en est ---- */

 function saisir({target:t}){
  const {champ:k,tous,dit}=t.dataset||{},s=t.value;
  if(tous)lot.commun[tous]=s;
  else if(k&&o){o.champs[k]=s;o.saisis.add(k);if(k==='titre')o.propose=''}
  else if(dit){const [i,q]=dit.split(':'),v=sujet().voix[i];v[q]=s;v.saisis.add(q);if(q==='nom'){v.propose='';v.devine=false;$(`#oe-nom${i}-dit`)?.remove()}}
  else if(t.id==='oe-brut'){seulTexte().essai=s;$('#oe-relit').hidden=!retouche(o)}
  else if(t.id==='oe-colle')colle=s;
  else return;
  t.removeAttribute('aria-invalid');t.removeAttribute('aria-describedby');etat()
 }
 /* Le bouton du bas dit ce qu'il va faire : « Compléter » mène au premier champ vide. */
 function etat(){
  retenir();
  if(lieu==='liste'){
   const l=lot.oeuvres,p=l.filter(prete),m=l.length-p.length,la=p.filter(x=>surAppareil(x)&&!K.complete(x)).length,n=p.length-la,{maitre,source}=lot.commun,t=$('#oe-tous-dit');
   afficher($('#oe-dit'),[n?combien(n,'prête'):'',la?la+' déjà là':'',m?m+' à compléter':''].filter(Boolean).join(' · '));
   nommer($('[data-oe=tout]'),!p.length?'Compléter':!m?l.length>1?'Tout enregistrer':'Enregistrer':p.length>1?`Enregistrer les ${p.length} prêtes`:'Enregistrer celle qui est prête');
   if(t){
    const a=sans('maitre'),b=sans('source'),plusieurs=manquent()>1;
    t.textContent=maitre||source?[maitre,source].filter(Boolean).join(' · ')+'\u00a0: mis partout où c’était vide.':plusieurs?`Il manque ${[a?'le cheikh':'',b?'la source':''].filter(Boolean).join(' et ')} à ${Math.max(a,b)} œuvres. Écris-${a&&b?'les':'le'} une seule fois, ici.`:'Le cheikh, la source, le genre\u00a0: mis partout où c’est vide.';
    $('#oe-pour').classList.toggle('oe-appel',plusieurs&&miennes().some(x=>['maitre','source'].some(k=>!K.valeur(x,k,lot.commun))));offrir(maitre,source)
   }
   return cartes()
  }
  if(!o||!$('#oe-dit'))return;
  const l=K.manque(o,commun()),r=K.rejoint(o),n=r?0:relire.reste(o),pas=reste(o),z=$('#oe-nomme'),b=$('.oe-agir button');
  z.textContent=K.valeur(o,'titre');z.hidden=!z.textContent;
  afficher($('#oe-nombre'),d||r?o.vers.length+' vers':combien(o.vers.length,'vers reconnu','vers reconnus'));poser($('#oe-premier'),premier(o));
  afficher($('#oe-dit'),pas?maj(pas)+'.':n?`Prête, avec ${n} vers à relire.`:'Tout y est.');
  b.disabled=ecrite===o;nommer(b,b.disabled?'Enregistrement…':l.length?'Compléter':b.dataset.oe==='sauver'?'Enregistrer':suivante()?'La suivante':'Revenir à la liste');
  if(r)return;
  if(!o.propose)$('#oe-titre-dit')?.remove();
  for(const k of ['maitre','source']){const p=$(`#oe-${k}-dit`),c=!o.champs[k].trim()&&commun()[k];p.hidden=!c;p.textContent=c?'Mis par «\u00a0Pour toutes\u00a0»\u00a0: '+c:''}
  offrir(K.valeur(o,'maitre',commun()),K.valeur(o,'source',commun()))
 }
 /* Une offre touchée remplit son champ ; celle de la dernière fois donne aussi la source, si elle manque. */
 function mettre(k,i){
  const s=offres(k)[i],a=dernier(),ou=k=>$((lieu==='liste'?'#oe-tous-':'#oe-')+k),ecrire=(k,s)=>{ou(k).value=s;saisir({target:ou(k)})};
  ecrire(k,s);if(k==='maitre'&&s===a.maitre&&a.source&&!$('#oe-puces-source').hidden)ecrire('source',a.source);
  apres(ou(k))
 }
 /* Où se remplit ce qui manque. */
 function place(k){
  if(k!=='voix')return $((lieu==='liste'?'#oe-tous-':'#oe-')+k);
  const i=o.voix.findIndex(v=>v.son&&!K.nomme(v)&&!K.dejaLa(o,v));$('#oe-voix'+i).open=true;return $('#oe-nom'+i)
 }
 const aller=z=>{z.scrollIntoView({block:'center'});z.focus({preventScroll:true})},vides=()=>lieu==='liste'?['maitre','source'].filter(k=>miennes().some(x=>!K.valeur(x,k,lot.commun))):K.manque(o,commun()).map(([k])=>k);
 /* D'un champ au suivant qui est vide. Après le dernier, le clavier se range. */
 function apres(z){const k=joint?'':vides().find(k=>k!=='vers');if(k)aller(place(k));else z.blur()}
 /* Ce qui manque est montré du doigt. */
 function viser(k){
  if(k==='vers')return relire.gestes.editer(o.vers.findIndex(v=>!v[0].trim()));
  const z=place(k);z.setAttribute('aria-invalid','true');z.setAttribute('aria-describedby','oe-dit');aller(z)
 }

 /* ---- Enregistrer ---- */

 /* Une œuvre du lot entre dans la bibliothèque, ou rejoint celle qui y est déjà ; elle quitte la liste dans le même élan. Rend {id, titre, quoi, lourds : les enregistrements trop lourds pour être gardés}. */
 async function garder(x,quand){
  const f=await ecris(async()=>{
   let ici=null,quoi='neuve';
   if(x.recue){
    const l=[];for(const b of x.recue)l.push((await recevoir(b)).quoi);
    quoi=['neuve','voix'].find(q=>l.includes(q))||'la';x.neuves=[]      // elles y sont
   }else if(K.rejoint(x))quoi='la';
   if(K.rejoint(x)){
    liberer(x.deja);ici=await M.fiche(x.deja);
    if(!ici){K.rejoindre(x);quoi='neuve';if(K.manque(x,lot.commun).length){if(x===o)montrer();throw Error('Elle n’est plus sur ton appareil. Complète ses renseignements pour l’enregistrer.')}}
    else if(quoi==='la'&&K.complete(x))quoi='voix'
   }
   await confier(x);const r=await K.composer(x,{commun:lot.commun,ici,faire,maitres:P.maitres,id:crypto.randomUUID(),quand});await M.poser(r.d,r.sons);
   if(!ici)retiens('dernier',JSON.stringify({maitre:K.valeur(x,'maitre',lot.commun),source:K.valeur(x,'source',lot.commun)}));
   K.oter(lot,x);return {id:r.d.f.id,titre:r.d.f.titre,quoi,lourds:x.voix.filter(v=>v.son?.lourd&&!v.son.gros).map(v=>v.son.nom)}
  });
  revoir(f.id).catch(erreur);return f
 }
 /* Un travail s'achève, qu'on soit resté ou non : la liste dit où l'on en est, et ce qu'on a choisi pendant ce temps se lit. */
 function finir(){
  travail=ecrite=null;if(vide())lot.perdus=[];
  if(surPlace())accueil();else revoir().catch(erreur);
  lireTout().catch(erreur)
 }
 async function sauver(){
  if(ecrite||!relireBrut()||!o)return;
  const x=o,y=d,l=vides();if(l.length)return viser(l[0]);
  if(!y&&travail)return notice('Un instant\u00a0: tes autres fichiers sont encore en cours de lecture.');
  const n=K.rejoint(x)?0:relire.reste(x),blocs=[...page().querySelectorAll('.oe-bloc')];let f;
  ecrite=x;if(!y)travail={quoi:'garder',n:1,sur:1};for(const z of blocs)z.inert=true;etat();
  try{
   if(y){
    const id=y.f.id;f={id,lourds:[]};
    await ecris(async()=>{await confier(x);liberer(id);const r=await K.composer(x,{ici:await M.fiche(id),faire,maitres:P.maitres});await M.poser(r.d,r.sons);if(brouillons.get(id)?.o===x)brouillons.delete(id)})
   }else f=await garder(x,Date.now())
  }catch(err){for(const z of blocs)z.inert=false;ecrite=null;if(!y)finir();etat();throw err}
  const ici=o===x;if(ici)lieu='';if(y)ecrite=null;else{projet=null;finir()}
  if(ici){if(y)revenir('oeuvres/'+f.id);else location.replace('#'+(x.voix.length&&publie()?'atelier/':'oeuvres/')+f.id)}      // qui publie va droit à la suite
  notice([f.quoi==='la'?'Rien à ajouter\u00a0: elle avait déjà tout.':n?'Enregistré. Il reste des vers à relire\u00a0: tu les retrouveras avec l’œuvre.':y?.publie?'Enregistrée ici. Les autres ont encore l’ancienne\u00a0: publie la mise à jour.':'Œuvre enregistrée sur cet appareil.',tropLourds(f.lourds)].filter(Boolean).join(' '));
  if(!y&&ici&&vide())$('#status').insertAdjacentHTML('beforeend',' <a href="#oeuvres/ajouter">En ajouter une autre</a>')
 }
 /* L'une après l'autre, chacune d'un seul bloc : si l'on s'arrête au milieu, celles qui restent attendent ici. */
 async function toutGarder(){
  if(travail)return;
  const l=lot.oeuvres.filter(prete),quand=Date.now();
  if(!l.length){
   const z=$('#oe-pour'),[k]=vides();
   if(!z||!k)return location.hash='oeuvres/ajouter/'+lot.oeuvres[0].cle;
   z.open=true;return viser(k)
  }
  K.repandre(lot);travail={quoi:'garder',n:0,sur:l.length};lot.faits=[];ote=null;scrollTo(0,0);oreille.textContent='J’enregistre '+combien(l.length,'œuvre')+'.';
  try{
   for(const [i,x] of l.entries()){
    travail.n=i+1;etaler();await souffle();
    try{lot.faits.push(await garder(x,quand-i))}catch(err){x.refus=raison(err);if(/assez de place/.test(x.refus))break}
   }
  }finally{projet=null;finir()}
  const s=lot.faits.length?bilan()+'.':l[0].refus;
  if(lieu==='liste'&&!travail){scrollTo(0,0);oreille.textContent=s;$('.oe-faites h2')?.focus({preventScroll:true})}
  if(!surPlace()||!lot.faits.length)notice(s)
 }

 /* ---- Corriger le texte d'une œuvre déjà là ---- */

 function corriger(x){
  const id=x.f.id,vers=x.f.vers.map(v=>[...v]);let b=brouillons.get(id);const repris=b?.vers.length===vers.length;
  if(repris){
   // Ce que l'appareil a reçu entre-temps suit ici, là où l'on n'avait rien écrit.
   for(const [i,w] of b.o.origine.entries())for(let k=0;k<5;k++){const avant=b.vers[i][k]||'';if(w[k]===avant)w[k]=vers[i][k]||''}
   b.vers=vers;K.rafraichir(b.o,x)
  }else{const y=K.reprendre(x);y.champs.maitre=nom(x.f);brouillons.set(id,b={o:y,vers})}
  lieu='corriger';d=x;o=b.o;montrer(repris)
 }
 /* Un vers corrigé depuis la lecture : une correction commencée ici le suit. ote : le rang de celui qui n'en était qu'une reprise, et qui n'est plus. */
 function suivre(x,i,ote){
  const b=brouillons.get(x.f.id);if(!b)return;const l=b.o.origine;
  if(ote!==undefined){const [w]=l.splice(ote,1),n=l.includes(w)?-1:b.o.vers.indexOf(w);if(n>=0)T.retirer(b.o,n)}
  l[i].splice(0,5,...x.f.vers[i]);b.vers=x.f.vers.map(v=>[...v]);retenir()
 }

 /* ---- Les gestes ---- */

 async function copier(texte,dit){try{await navigator.clipboard.writeText(texte);notice(dit)}catch{notice('La copie n’est pas possible ici. Partage plutôt le modèle.')}}
 /* Ce qui efface se touche deux fois, et deux touchers trop rapprochés n'en font qu'un. */
 const encore=(k,b,dit)=>{if(k==='oui')return true;b.dataset.oe+=':oui';nommer(b,dit);neuf(b.parentElement);return false};
 const gestes={
  ...relire.gestes,revenir,biblio,sauver,tout:toutGarder,attacher:()=>attacher(),ouir,chez:cle=>chez(cle),ecarter,
  modele:()=>copier(F.modele(),'Modèle copié\u00a0: colle-le dans ton document.'),consigne:()=>copier(F.consigne(),'Consigne copiée\u00a0: colle-la dans un message.'),
  'modele-partager':()=>navigator.share||nativeEdition&&window.TurathKamil?partager(F.modele(),'La fiche TURÂTH'):download('TURATH-fiche.txt',F.modele(),'text/plain'),
  refus:()=>{lot.refus=[];if(lieu==='liste')etaler();else poser($('#oe-refus'),'')},apercu:reconnaitre,livre:i=>livre(+i),
  voir:k=>$('#oe-'+k).scrollIntoView({block:'center'}),rendre:()=>{const c=ote;ote=null;c.rendre();etaler()},
  abandon:(k,b)=>{if(!encore(k,b,'Toucher encore pour tout retirer de cette liste'))return;lot=K.neuf();ote=null;entree();scrollTo(0,0);retenir()},
  oui:cle=>{const {son,propose:q}=lot.seuls.find(x=>x.son.cle===cle);vise=son;return donner(q.cle?{x:q}:{id:q})},donner:i=>donner(trouvees[i]),
  recite:(s,b)=>{vise.style=b.getAttribute('aria-pressed')==='true'?'':s;for(const c of b.parentElement.children)c.setAttribute('aria-pressed',c===b&&!!vise.style)},
  laisser:()=>{lacher(vise);lot.seuls=lot.seuls.filter(x=>x.son!==vise);return ensuite()},
  mettre:k=>mettre(...k.split('-')),
  suivante:()=>{if(!relireBrut()||!o)return;const [k]=vides(),x=suivante();return k?viser(k):x?location.replace('#oeuvres/ajouter/'+x.cle):revenir('oeuvres/ajouter')},
  part:()=>{o.part=true;montrer();scrollTo(0,0)},repartir:(k,b)=>{if(!encore(k,b,'Toucher encore pour effacer tes corrections'))return;brouillons.delete(d.f.id);corriger(d);scrollTo(0,0)},
  'relire-texte':relireBrut,'relire-tout':()=>{clore();refaire()},'garder-corrections':()=>{const t=seulTexte(),m=$('#oe-mode');delete t.essai;$('#oe-brut').value=t.brut;$('#oe-relit').hidden=true;if(m)m.value=t.mode||'auto';clore();etat()},
  style:k=>{const [i,s]=k.split('-'),v=sujet().voix[i];v.style=v.style===s?'':s;v.devine=false;v.saisis.add('style');voix();etat()},
  'autre-voix':()=>{o.voix.push(K.voix({saisis:new Set(['son'])}));o.perdue=null;voix();const z=$('#oe-voix'+(o.voix.length-1));z.open=true;z.querySelector('input').focus()},
  'oter-voix':k=>{const v=o.voix[k];o.perdue={k:+k,v};o.voix.splice(k,1);o.touche=true;lacher(v.son);taire();voix();etat();$('[data-oe=rendre-voix]').focus({preventScroll:true})},
  'rendre-voix':()=>{const {k,v}=o.perdue;o.voix.splice(k,0,v);prendre(o,v.son);o.perdue=null;voix();etat()}
 };
 document.addEventListener('input',saisir);
 document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.isComposing&&ev.target.matches?.('input[data-champ],input[data-dit],input[data-tous]')){ev.preventDefault();apres(ev.target)}});
 document.addEventListener('change',ev=>{
  const t=ev.target;if(!t.closest?.('.oe-zone'))return;
  const l=[...t.files||[]],{son,srt}=t.dataset;let suite;
  if(t.files)t.value='';
  if(['oe-fichiers','oe-rendus'].includes(t.id))suite=lireTout(l);
  else if(t.id==='oe-mode')try{relireBrut()}catch(err){erreur(err)}
  else if(t.id==='oe-cette')cette(t.value);
  else if(l[0])suite=t.id==='oe-son'?sonJoint(l[0]):son?sonDe(son,l[0]):srt?tempsDe(srt,l[0]):null;
  suite?.catch(erreur)
 });
 return {ouvrir,quitter,pret,joindre,poser,corriger,suivre,annoncer:f=>{projet=f?.titre?f:null},
  /* On est revenu parmi ses œuvres : le bilan du lot a été lu. */
  oublier(){projet=null;if(dit){lot.faits=[];dit=false}},geste:op=>Object.hasOwn(gestes,op)?gestes[op]:null,
  /* Des fichiers venus d'une autre application, par « Partager » (studio/StudioRecevoir.java) : la même page, sans les choisir de nouveau. */
  async prendre(l,refus=[]){
   await pret();const suite=lireTout(l);lot.refus.push(...refus);
   if(location.hash!=='#oeuvres/ajouter')location.hash='oeuvres/ajouter';else if(!l.length&&!travail)ouvrir('');
   return suite
  },
  /* La feuille se referme : l'enregistrement que l'on y écoutait se tait, et celui que l'on allait joindre y attend. */
  fermee(){
   if(joint||vise)taire();vise=null;if(!joint)return;
   if(joint.son){mises.set(joint.d.f.id,joint);notice('Cette voix n’est pas encore jointe\u00a0: rouvre «\u00a0Joindre une voix\u00a0», tu l’y retrouveras.')}
   joint=null
  },
  /* Sur l'accueil des œuvres : ce qui attend d'être enregistré. */
  attente(){
   const n=lot.oeuvres.length,s=lot.seuls.length;
   return n||s?`<a class="oe-reprise" href="#oeuvres/ajouter">${signe('garde')}<span><strong>${voixSeules()||(n?combien(n,'œuvre attend d’être enregistrée','œuvres attendent d’être enregistrées'):combien(s,'enregistrement attend son œuvre','enregistrements attendent leur œuvre'))}</strong><small>Reprendre</small></span>${signe('suite',16)}</a>`:''
  }}
}
