/* Studio de répétition : les écrans. Une répétition = une qaṣîda (PDF ou photos), un audio de référence,
   des passages nommés, mes essais et les retours du Djeuwrign. Tout reste sur l'appareil. */
const Studio=(inscrire=>{
'use strict';
const C=StudioCoeur,M=StudioMagasin,S=StudioSon;
const I={
 jouer:'<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',pause:'<path d="M7.500 5.500v13M16.500 5.500v13" stroke-width="3"/>',
 micro:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
 ciseaux:'<circle cx="6.500" cy="7" r="2.500"/><circle cx="6.500" cy="17" r="2.500"/><path d="M8.700 8.300L20 17M8.700 15.700L20 7"/>',
 boucle:'<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
 lune:'<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>',zoom:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500M11 8.500v5M8.500 11h5"/>',
 annuler:'<path d="M8 6L4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3"/>',retablir:'<path d="M16 6l4 4-4 4M20 10H10a5 5 0 0 0 0 10h3"/>',
 envoi:'<path d="M8 16L18 6M10 6h8v8"/>',coche:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',onde:'<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
 points:'<circle cx="5" cy="12" r="1.300" fill="currentColor"/><circle cx="12" cy="12" r="1.300" fill="currentColor"/><circle cx="19" cy="12" r="1.300" fill="currentColor"/>',
 son:'<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',gauche:'<path d="M14.500 5.500L8 12l6.500 6.500"/>',droite:'<path d="M9.500 5.500L16 12l-6.500 6.500"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',reglages:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>',
 lampe:'<path d="M9 18h6M10 21h4M8.500 14.500a6 6 0 1 1 7 0c-.700.600-1 1.300-1 2h-5c0-.700-.300-1.400-1-2z"/>',page:'<path d="M7 3h7l4 4v14H7zM14 3v4h4"/>',
 repons:'<path d="M4 6h10v7H8l-4 3zM20 10v9l-3-2.500h-6"/>',moins:'<path d="M5 12h14"/>',
 cadre:'<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M9 12h6"/>',etendre:'<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>'
};
const ic=(n,t=22)=>`<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const bouton=(k,t,cl='',plus='')=>`<button type="button" data-st="${k}"${cl?` class="${cl}"`:''}${plus}>${t}</button>`;
const choisir=(k,t,cl,accepte,plusieurs)=>`<label class="st-choix ${cl}">${t}<input type="file" data-fichier="${k}" accept="${accepte}"${plusieurs?' multiple':''}></label>`;
/* Sur Android, « audio/* » montre aussi les vocaux WhatsApp (.opus) ; une liste d'extensions ouvrirait tous les fichiers. */
const PAGES='application/pdf,image/*',SONS='audio/*';
const attendre=ms=>new Promise(r=>setTimeout(r,ms));
/* Un refus expliqué à la personne (Error simple) n'est pas une panne : seules les vraies pannes vont au journal. */
const erreur=err=>{if(err?.constructor!==Error)console.error(err);notice(err?.constructor===Error?err.message:'Cela n’a pas marché. Réessaie.')};
let x=null,brouillon=null,aPoser=[],jeton=0,minuteur=0,trame=0;
const sauver=()=>M.sauver(x.p);
const sauverBientot=()=>{clearTimeout(minuteur);const moi=x;minuteur=setTimeout(()=>{if(moi===x)sauver().catch(erreur)},450)};
const aSon=()=>!!x.p.audio&&!x.absents.has(x.p.audio.id);
const aPages=()=>x.p.pages>0&&x.p.feuilles.every(f=>!x.absents.has(f.id));
const sansExt=n=>String(n||'').replace(/\.[a-z0-9]{2,5}$/i,'');
/* Une petite onde dessinée en traits, pour les essais et les vocaux. */
function ondeSvg(onde,n=56){
 const o=C.lire64(onde),max=Math.max(30,...o);let d='';
 for(let i=0;i<n;i++){const a=Math.floor(i*o.length/n),b=Math.max(a+1,Math.floor((i+1)*o.length/n));let m=0;for(let k=a;k<b&&k<o.length;k++)m=Math.max(m,o[k]);const h=Math.max(1.500,m/max*11);d+=`M${i*3+1.500} ${(12-h).toFixed(1)}v${(h*2).toFixed(1)}`}
 return `<svg class="st-trait" viewBox="0 0 ${n*3} 24" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`
}
function dialogue(html,large){
 fermerDialogue();
 const d=document.createElement('dialog');d.id='st-dialogue';d.className='st-dialogue'+(large?' st-large':'');
 // Fermée par la touche Retour ou Échap, la feuille s'en va comme par son bouton.
 d.addEventListener('close',()=>{if(d.isConnected)fermerDialogue()});
 d.innerHTML=html+bouton('fermer','Fermer','st-discret');document.body.append(d);d.showModal();pasF.prendre();return d
}
const fermerDialogue=()=>{const d=$('#st-dialogue');if(d){d.remove();pasF.rendre()}};
// La touche Retour ferme la feuille, sans quitter l'écran.
const pasF=pasDeFeuille('studio',{get open(){return !!$('#st-dialogue')},close(){$('#st-dialogue')?.remove()}});

/* ---------- Ouvrir, fermer ---------- */
function page(){return '<section class="t-page st" id="st"><p class="st-attente">Ouverture du studio…</p></section>'}
function mount(p){
 if(p!=='studio'){fermerProjet();fermerDialogue();return}
 const [,a='',b='']=location.hash.slice(1).split('/');
 ouvrir(a,b).catch(erreur)
}
function fermerProjet(){
 if(!x)return;
 clearTimeout(minuteur);arreterTest();x.lect.fermer();x.aux.fermer();x.vues?.disconnect();
 for(const d of x.docs.values())try{d.fermer()}catch{}
 M.sauver(x.p).catch(()=>{});x=null;fermerDialogue()
}
async function ouvrir(a,b){
 const moi=++jeton;fermerDialogue();   // le retour arrière ne laisse pas une fenêtre ouverte sur un autre écran
 if(!a||a==='nouveau'||a==='recu'){fermerProjet();const l=await M.liste();if(moi!==jeton)return;return a==='nouveau'?nouveau():a==='recu'?recu(l):accueil(l)}
 if(!x||x.p.id!==a){
  fermerProjet();
  const p=await M.lire(a);if(moi!==jeton)return;
  if(!p){$('#st').innerHTML='<p class="st-vide">Cette répétition n’est plus sur cet appareil.</p><a class="st-lien" href="#studio">Toutes les répétitions</a>';return}
  await charger(p);if(moi!==jeton)return
 }
 x.onglet=['couper','retours'].includes(b)?b:'repeter';
 if(x.micro)arreterTest();
 x.lect.pause();x.aux.pause();projet();
 if(aPoser.length&&x.onglet==='retours')epingler()
}
async function charger(brut){
 const p=C.verifier(brut);p.ouvert=Date.now();
 const ids=C.fichiers(p).map(f=>f.id),la=await M.presents(ids),absents=new Set(ids.filter(i=>!la.has(i)));
 p.essais=p.essais.filter(v=>!absents.has(v.fichier.id));p.retours=p.retours.filter(v=>!absents.has(v.fichier.id));
 if(p.b-p.a<300){p.a=0;p.b=Math.min(p.duree,20000)}
 x={p,absents,onglet:'repeter',lect:S.lecteur('studio'),aux:S.lecteur('studio-aux'),docs:new Map(),boucle:!!C.zone(p,p.zoneActive),repons:false,vue:1,zoom:1,gauche:0,libre:false,haute:false,voix:null,pause:0,peintes:new Map(),file:Promise.resolve(),vues:null,
  histo:C.historique({debut:p.debut,fin:p.fin,coupes:p.coupes}),auxId:'',sel:null,micro:null,niveaux:null,onde:C.lire64(p.onde),ab:0};
 x.lect.ecouter({temps:surTemps,etat:surEtat,fin:finLecture,repons:surRepons});
 x.aux.ecouter({etat:surAux,fin:finAux});
 if(aSon())x.lect.charger(await M.fichier(p.audio.id));
 reglerLecteur();await M.sauver(p)
}
function reglerLecteur(){
 const p=x.p;
 x.lect.regler({segs:C.montage(p),vitesse:p.vitesse,stop:null,volume:1,boucle:x.onglet==='repeter'&&x.boucle&&p.b-p.a>=300?{a:p.a,b:p.b,repons:x.repons}:null})
}

/* ---------- Accueil : mes répétitions ---------- */
function accueil(l){
 const carte=p=>{const n=C.attente(p);return `<article class="st-projet"><a href="#studio/${p.id}"><span class="st-medaille">${ic('onde',24)}</span><span class="st-qui"><b>${e(p.titre)}</b><small>${e([p.kourel,C.resume(p)].filter(Boolean).join(' · ')||'À compléter')}</small>${n?`<i class="st-etat st-a-retravailler">${n} retour${n>1?'s':''} à travailler</i>`:p.retours.length?`<i class="st-etat st-maitrise">Retours maîtrisés ${ic('coche',14)}</i>`:''}</span></a>${bouton('menu:'+p.id,ic('points'),'st-carre',` aria-label="Options de ${e(p.titre)}"`)}</article>`};
 $('#st').innerHTML=`<header class="st-tete"><div class="st-titres"><p class="st-sur">Kourel · Qaṣâ’id</p><h1>Studio de répétition</h1></div><a class="st-or" href="#studio/nouveau">${ic('plus',18)} Nouvelle</a></header>
 ${typeof Livres==='object'?Livres.onglets('studio'):''}
 ${l.length?`<div class="st-liste">${l.map(carte).join('')}</div>`:`<section class="st-console st-accueil"><p class="st-sur">Pour commencer</p><h2>Répète une qaṣîda passage par passage</h2>
 <ol><li>Ajoute la qaṣîda : un PDF ou des photos.</li><li>Ajoute l’audio de référence de ton Kourel.</li><li>Marque les passages, écoute-les en boucle, teste-toi au micro et garde les retours du Djeuwrign.</li></ol>
 <a class="st-or" href="#studio/nouveau">${ic('plus',18)} Créer ma première répétition</a></section>`}
 <div class="st-pied">${choisir('paquet',ic('page',18)+' Ouvrir une répétition reçue (.zip)','st-ligne-choix','.zip,application/zip')}<p>Tes pages, tes sons et tes essais restent sur cet appareil. Rien n’est envoyé sans que tu le décides.</p></div>`
}
function menuProjet(id){
 dialogue(`<h2>Cette répétition</h2><div class="st-pile">${bouton('dupliquer:'+id,'Dupliquer (pages, audio et zones)')}${bouton('paquet:'+id,'Envoyer la répétition au Kourel (.zip)')}${bouton('supprimer:'+id,'Supprimer','st-danger')}</div>`)
}

/* ---------- Nouvelle répétition : deux fichiers, et c'est prêt ---------- */
function nouveau(){
 brouillon=brouillon||{titre:'',kourel:'',pages:[],audio:null};const b=brouillon;
 const pages=b.pages.reduce((n,f)=>n+f.pages,0);
 $('#st').innerHTML=`<header class="st-tete st-haut"><a class="st-carre" href="#studio" aria-label="Retour">${ic('gauche')}</a><div class="st-titres"><h1>Nouvelle répétition</h1><p>Deux fichiers, et c’est prêt</p></div></header>
 <div class="st-fiche"><label>Nom de la qaṣîda<input id="st-titre" maxlength="90" dir="auto" value="${e(b.titre)}" placeholder="Le titre que tu lui donnes"></label>
 <label>Kourel <small>(facultatif)</small><input id="st-kourel" maxlength="60" dir="auto" value="${e(b.kourel)}"></label></div>
 <section class="st-etape${pages?' st-fait':''}"><span class="st-numero">${pages?ic('coche',18):'1'}</span><div><h2>La qaṣîda</h2><p>${pages?e(b.pages.map(f=>f.nom).slice(0,3).join(', '))+' · '+pages+(pages>1?' pages':' page'):'Un PDF, ou des photos des pages dans l’ordre.'}</p>${choisir('pages-neuf',pages?'Changer':'Choisir le PDF ou les photos','st-contour',PAGES,true)}</div></section>
 <section class="st-etape${b.audio?' st-fait':''}"><span class="st-numero">${b.audio?ic('coche',18):'2'}</span><div><h2>L’audio de référence</h2><p>${b.audio?e(b.audio.nom)+' · '+C.duree(b.audio.duree):'L’enregistrement de ton Kourel : MP3, M4A, WAV ou vocal WhatsApp.'}</p>${choisir('audio-neuf',b.audio?'Changer':'Choisir l’audio','st-contour',SONS)}</div></section>
 ${bouton('creer','Créer la répétition','st-or st-grand')}<p class="st-note">Tu pourras ajouter ou changer ces fichiers plus tard.</p>`
}
const garderSaisie=()=>{if(brouillon&&$('#st-titre')){brouillon.titre=$('#st-titre').value;brouillon.kourel=$('#st-kourel').value}};
/* Les pages : un PDF compte ses pages, une photo en vaut une. */
async function lirePages(fichiers,deja=0){
 if(deja+fichiers.length>60)throw Error('Une répétition tient 60 photos ou PDF au plus. Réunis tes photos dans un PDF, puis ajoute-le.');
 const r=[];
 for(const f of fichiers){
  if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
   const b=f.type?f:new Blob([f],{type:'application/pdf'}),d=await LivresPlanches.pdf(b);
   r.push({blob:b,nom:f.name,pages:d.n,forme:d.taille(0).map(Math.round)});d.fermer()
  }else if(f.type.startsWith('image/')){
   let i;try{i=await createImageBitmap(f)}catch{throw Error('« '+f.name+' » n’est pas une image lisible.')}
   r.push({blob:f,nom:f.name,pages:1,forme:[i.width,i.height]});i.close()
  }else throw Error('« '+f.name+' » n’est ni un PDF ni une photo.')
 }
 if(!r.length)throw Error('Aucune page à ajouter.');
 return r
}
const poserPages=async l=>{const r=[];for(const f of l)r.push({...await M.poser(f.blob,f.nom),type:f.blob.type||'application/pdf',pages:f.pages,forme:f.forme});return r};
// Un long enregistrement prend du temps : on dit où l'on en est.
const avance=mot=>f=>notice(f<1?mot+'… '+Math.round(f*100)+' %':'');
const SANS_ONDE='Enregistrement long : il s’écoute, se répète et se coupe, mais son onde n’est pas dessinée sur cet appareil.';
async function lireSon(f){
 if(!f)throw Error('Aucun son choisi.');
 const a=await S.analyser(f,C.POINTS,avance('Écoute de l’enregistrement'));if(a.long)notice(SANS_ONDE);return {blob:f,nom:f.name||'audio',...a}
}
async function creer(){
 garderSaisie();const b=brouillon;
 if(!b.titre.trim()){$('#st-titre').focus();throw Error('Donne un nom à cette répétition.')}
 if(!b.pages.length&&!b.audio)throw Error('Ajoute au moins la qaṣîda ou l’audio de référence.');
 if(b.part)return;b.part=true;notice('Je prépare la répétition…');      // un second appui pendant la copie ne crée rien de plus
 try{
  const p=C.neuf(b.titre);p.kourel=C.texte(b.kourel,60);
  p.feuilles=await poserPages(b.pages);p.pages=p.feuilles.reduce((n,f)=>n+f.pages,0);
  if(b.audio){p.audio=await M.poser(b.audio.blob,b.audio.nom);p.duree=b.audio.duree;p.onde=b.audio.onde;p.b=Math.min(p.duree,20000)}
  await M.sauver(C.verifier(p));brouillon=null;notice('Répétition prête.');location.hash='studio/'+p.id
 }finally{b.part=false}
}

/* ---------- Une répétition ---------- */
function projet(){
 const p=x.p,n=C.attente(p),o=x.onglet,lien=(k,t)=>`<a role="tab" href="#studio/${p.id}${k==='repeter'?'':'/'+k}" aria-selected="${o===k}">${t}</a>`;
 $('#st').innerHTML=`<header class="st-tete st-haut"><a class="st-carre" href="#studio" aria-label="Toutes les répétitions">${ic('gauche')}</a>
 <div class="st-titres"><h1>Studio de répétition</h1><p dir="auto">${e([p.kourel,p.titre].filter(Boolean).join(' · '))}</p></div>
 ${bouton('ajouter',ic('plus'),'st-carre',' aria-label="Ajouter des pages, un audio ou un vocal"')}${bouton('reglages',ic('reglages'),'st-carre',' aria-label="Réglages de la répétition"')}</header>
 <nav class="st-onglets" role="tablist" aria-label="Studio">${lien('repeter',ic('onde',18)+' Répéter')}${lien('couper','Couper / Éditer')}${lien('retours',`Djeuwrign (${p.retours.length})${n?`<i class="st-point" title="${n} à travailler"></i>`:''}`)}</nav>
 <div id="st-corps" class="st-${o}"></div>`;
 reglerLecteur();({repeter,couper,retours})[o]()
}
const sansSon=()=>`<section class="st-console st-manque"><h2>${x.p.audio?'L’audio de référence n’est pas sur cet appareil':'Ajoute l’audio de référence'}</h2><p>${x.p.audio?'Rajoute-le pour retrouver tes passages et tes coupes.':'L’enregistrement de ton Kourel : MP3, M4A, WAV ou vocal WhatsApp.'}</p>${choisir('audio','Choisir l’audio','st-or',SONS)}</section>`;
const ondeHtml=(grande,poignees)=>`<div class="st-defile"><div class="st-onde${grande?' st-grande':''}" id="st-onde"><canvas aria-hidden="true"></canvas><div class="st-ab" id="st-ab"></div><div class="st-curseur" id="st-curseur"></div>${poignees.map(([k,t,nom])=>`<div class="st-poignee st-p-${k}" data-p="${k}" role="slider" tabindex="0" aria-label="${nom}" aria-valuemin="0" aria-valuemax="${Math.round(x.p.duree/1000)}">${t}</div>`).join('')}</div></div>
<div class="st-apercu" id="st-apercu" hidden><div class="st-carte" aria-hidden="true"><canvas></canvas><i class="st-c-ab" id="st-c-ab"></i><i class="st-c-vue" id="st-c-vue"></i><i class="st-c-t" id="st-c-t"></i></div><output id="st-zoom" aria-label="Agrandissement de l’onde">×1</output></div>`;
const loupe=()=>`<span class="st-loupe" role="group" aria-label="Agrandir l’onde">${bouton('onde-moins',ic('moins',20),'',' aria-label="Réduire l’onde"')}${bouton('onde-plus',ic('plus',20),'',' aria-label="Agrandir l’onde"')}${bouton('cadrer',ic('cadre',20),'',' aria-label="Cadrer le passage, ou revoir tout l’enregistrement"')}</span>`;

/* ----- Onglet Répéter ----- */
function repeter(){
 const p=x.p;
 $('#st-corps').innerHTML=`${aPages()?`<section class="st-feuille${p.nuit?' st-nuit':''}${x.haute?' st-haute':''}" id="st-feuille"><header><span class="st-badge" id="st-badge">Page 1 / ${p.pages}</span><span class="st-outils">${bouton('etendre',ic('etendre',20),'',` aria-label="Voir plus de lignes à la fois" aria-pressed="${x.haute}"`)}${bouton('zoom',ic('zoom',20),'',' aria-label="Agrandir les pages"')}${bouton('nuit',ic('lune',20),'',` aria-label="Mode nuit doux" aria-pressed="${p.nuit}"`)}</span></header>
 <div class="st-vue" id="st-vue" tabindex="0" role="group" aria-label="Pages de la qaṣîda : fais défiler"><div class="st-toile" id="st-toile">${Array.from({length:p.pages},(_,i)=>`<div class="st-page" data-n="${i+1}"><canvas role="img" aria-label="Page ${i+1}"></canvas></div>`).join('')}<div class="st-repere" id="st-repere" role="slider" tabindex="0" aria-label="Repère de ligne" aria-valuemin="0" aria-valuemax="100"></div></div></div></section>`
 :`<section class="st-feuille st-manque"><h2>${p.pages?'Les pages ne sont pas sur cet appareil':'Ajoute la qaṣîda'}</h2><p>Un PDF, ou des photos des pages dans l’ordre.</p>${choisir('pages','Choisir le PDF ou les photos','st-contour',PAGES,true)}</section>`}
 ${aSon()?`<section class="st-console" id="st-console"><header><b>${ic('son',20)} <span dir="auto">${e(sansExt(p.audio.nom))}</span></b><span class="st-modes">${bouton('repons',ic('repons',17)+'<span>À toi</span>','st-pastille',` aria-pressed="${x.repons}" aria-label="Écoute, puis à toi : un silence après chaque passage"`)}${bouton('boucle',ic('boucle',17)+'<span>Boucle A↔B</span>','st-pastille st-dore',` aria-pressed="${x.boucle}"`)}</span></header>
 <p class="st-zone-nom" id="st-zone-nom"></p>${ondeHtml(false,[['a','A','Début du passage'],['b','B','Fin du passage']])}
 <div class="st-viser">${bouton('ici:a','<b>A</b> ici','st-ici',' aria-label="Placer A là où en est la lecture"')}${loupe()}${bouton('ici:b','<b>B</b> ici','st-ici',' aria-label="Placer B là où en est la lecture"')}</div>
 <div class="st-temps"><span id="st-t">00:00</span><span id="st-info"></span><span>${C.mmss(p.duree)}</span></div>
 <div class="st-zones" id="st-zones"></div>
 <div class="st-commandes">${bouton('vitesse',p.vitesse+'x','st-pastille',' aria-label="Vitesse, la voix garde sa hauteur"')}${bouton('jouer',ic('jouer',34),'st-jouer',' aria-label="Lire"')}<span class="st-test">${bouton('tester',ic('micro',30),'st-micro',' aria-label="Se tester au micro"')}<small id="st-test-mot">Se tester</small></span><a class="st-pastille" href="#studio/${p.id}/couper">${ic('ciseaux',17)}<span>Couper</span></a></div>
 <div class="st-voile" id="st-voile" hidden></div></section>
 <section class="st-retour" id="st-retour"></section>`:sansSon()}`;
 if(aPages())monterPages();
 if(aSon()){brancherOnde();zones();placer();dessiner();carteRetour();surEtat(x.lect.joue())}
}
/* Les pages : toutes à la suite, on les fait défiler. Seules celles qu'on voit sont dessinées, les autres rendent leur mémoire. */
function feuilleDe(n){let k=n-1;for(const f of x.p.feuilles){if(k<f.pages)return [f,k];k-=f.pages}return [x.p.feuilles[0],0]}
async function planche(f){
 const moi=x;let d=moi.docs.get(f.id);if(d)return d;
 const b=await M.fichier(f.id);if(!b)throw Error('Cette page n’est pas sur cet appareil.');
 d=f.type==='application/pdf'?await LivresPlanches.pdf(b):LivresPlanches.photos(1,[f.forme],async()=>b);
 // La répétition a pu être fermée pendant l'ouverture du fichier : on ne garde rien d'ouvert.
 if(moi!==x||moi.docs.has(f.id)){try{d.fermer()}catch{}if(moi!==x)throw Object.assign(Error('Répétition fermée.'),{name:'Cancelled'});return moi.docs.get(f.id)}
 moi.docs.set(f.id,d);return d
}
const pageEl=n=>$('#st-toile')?.querySelector(`.st-page[data-n="${n}"]`);
// La page qui se trouve à la hauteur y de la bande de pages.
function pageSous(y){let n=1;for(const el of $('#st-toile').querySelectorAll('.st-page')){if(el.offsetTop>y)break;n=Number(el.dataset.n)}return n}
function monterPages(){
 const v=$('#st-vue'),t=$('#st-toile'),r=$('#st-repere'),p=x.p;
 x.vues?.disconnect();x.peintes=new Map();x.file=Promise.resolve();
 t.style.width=Math.round(v.clientWidth*x.vue)+'px';
 // Chaque page prend déjà sa place avant d'être dessinée : rien ne saute quand elle arrive.
 for(const el of t.querySelectorAll('.st-page')){const [f]=feuilleDe(Number(el.dataset.n));el.style.aspectRatio=f.forme[0]+' / '+f.forme[1]}
 x.vues=new IntersectionObserver(l=>{if(!x)return;for(const i of l){const n=Number(i.target.dataset.n);if(i.isIntersecting)peindrePage(n);else lacherPage(n)}},{root:v,rootMargin:'90% 0px'});
 for(const el of t.querySelectorAll('.st-page'))x.vues.observe(el);
 v.addEventListener('scroll',surDefile,{passive:true});
 v.addEventListener('wheel',()=>{x.pause=Date.now()+6000},{passive:true});
 v.addEventListener('pointerdown',()=>{x.pause=Date.now()+6000});
 pincer(v);
 // Toucher une ligne : le repère doré s'y pose.
 t.addEventListener('click',ev=>{if(!ev.target.closest('.st-repere'))garderRepereA(ev.clientY)});
 r.addEventListener('pointerdown',tirerRepere);
 r.addEventListener('keydown',ev=>{
  const d=ev.key==='ArrowUp'?-.020:ev.key==='ArrowDown'?.020:0;if(!d)return;
  ev.preventDefault();const s=repere();let n=s.page,l=s.ligne+d;
  if(l>1&&n<p.pages){n++;l-=1}else if(l<0&&n>1){n--;l+=1}
  garderRepere(n,l);const el=pageEl(n),y=el.offsetTop+C.borne(l,0,1)*el.offsetHeight;
  if(y<v.scrollTop+24||y>v.scrollTop+v.clientHeight-24)montrer(n,l)
 });
 // On revient où l'on était : la page demandée, sinon l'endroit quitté, sinon la ligne du repère.
 const s=x.aVoir||(p.vue?null:repere());x.aVoir=null;
 if(s)montrer(s.page,s.ligne);else{const n=C.borne(Math.floor(p.vue)+1,1,p.pages),el=pageEl(n);v.scrollTop=el.offsetTop+(p.vue-(n-1))*el.offsetHeight}
 placerRepere();surDefile()
}
function peindrePage(n){
 const el=pageEl(n);if(!el||!x)return;
 const large=Math.round($('#st-toile').clientWidth*Math.min(2.500,devicePixelRatio||1)),moi=x,c=el.firstElementChild,[f,i]=feuilleDe(n);
 if(x.peintes.get(n)===large)return;
 x.peintes.set(n,large);
 // Une page à la fois : un long PDF ne sature pas l'appareil.
 x.file=x.file.then(async()=>{
  if(moi!==x||!c.isConnected||x.peintes.get(n)!==large)return;
  try{
   const d=await planche(f),t=await d.peindre(i,c,large);
   if(moi!==x||!c.isConnected)return;
   if(x.peintes.get(n)==null){c.width=c.height=0;return}
   if(t){el.style.aspectRatio=t[0]+' / '+t[1];el.classList.add('st-prete');placerRepere()}
  }catch(err){if(moi===x&&x.peintes.get(n)===large)x.peintes.delete(n);if(!/cancel/i.test(err?.name||''))erreur(err)}
 })
}
function lacherPage(n){
 const el=pageEl(n);if(!el||!x.peintes.has(n))return;
 x.peintes.delete(n);const c=el.firstElementChild,[f,i]=feuilleDe(n);c.width=c.height=0;el.classList.remove('st-prete');
 try{x.docs.get(f.id)?.arreter(i)}catch{}
}
// En défilant : le numéro de la page qu'on lit, et l'endroit à retrouver la prochaine fois.
function surDefile(){
 if(!x)return;
 cancelAnimationFrame(x.trameVue);
 x.trameVue=requestAnimationFrame(()=>{
  const v=$('#st-vue');if(!v||!x)return;
  const p=x.p,haut=v.scrollTop,bout=v.scrollHeight-v.clientHeight,n=haut<2?1:haut>=bout-2?p.pages:pageSous(haut+v.clientHeight*.350),[f]=feuilleDe(n),k=pageSous(haut),el=pageEl(k);
  $('#st-badge').textContent=`${f.type==='application/pdf'?'PDF':'Photo'} · Page ${n} / ${p.pages}`;
  const vue=k-1+C.borne((haut-el.offsetTop)/(el.offsetHeight||1),0,.999);
  if(Math.abs(vue-p.vue)>.004){p.vue=vue;sauverBientot()}
 })
}
const calme=matchMedia('(prefers-reduced-motion:reduce)');
// Amène une ligne d'une page un peu au-dessus du milieu de la vue.
function montrer(n,ligne,doux){
 const v=$('#st-vue'),el=pageEl(C.borne(n||1,1,x.p.pages));if(!v||!el)return;
 const haut=C.borne(el.offsetTop+C.borne(ligne??.300,0,1)*el.offsetHeight-v.clientHeight*.350,0,Math.max(0,v.scrollHeight-v.clientHeight));
 if(Math.abs(haut-v.scrollTop)<2)return;
 if(doux&&!calme.matches&&Math.abs(haut-v.scrollTop)<v.clientHeight*2)v.scrollTo({top:haut,behavior:'smooth'});else v.scrollTop=haut
}
// Agrandir ou réduire les pages sans perdre la ligne qu'on lisait.
function largeurPages(sansPeindre){
 const v=$('#st-vue'),t=$('#st-toile');if(!v||!t||!x)return;
 const fy=v.scrollHeight?(v.scrollTop+v.clientHeight*.350)/v.scrollHeight:0,fx=v.scrollWidth?(v.scrollLeft+v.clientWidth/2)/v.scrollWidth:.500;
 t.style.width=Math.round(v.clientWidth*x.vue)+'px';
 v.scrollTop=fy*v.scrollHeight-v.clientHeight*.350;v.scrollLeft=fx*v.scrollWidth-v.clientWidth/2;
 placerRepere();if(!sansPeindre)for(const n of [...x.peintes.keys()])peindrePage(n)
}
/* Le repère doré montre la ligne en cours : chaque passage garde la sienne, avec sa page. */
const repere=()=>{const p=x.p,z=C.zone(p,p.zoneActive);return {page:C.borne(z?.page||p.page||1,1,p.pages||1),ligne:z?.ligne??p.ligne}};
function placerRepere(s=x.voix||repere()){
 const r=$('#st-repere'),el=pageEl(s.page);if(!r||!el)return;
 r.style.top=(el.offsetTop+C.borne(s.ligne,0,1)*el.offsetHeight).toFixed(1)+'px';
 r.setAttribute('aria-valuenow',Math.round(s.ligne*100));r.setAttribute('aria-valuetext','Page '+s.page+', à '+Math.round(s.ligne*100)+' % de la hauteur')
}
function garderRepere(n,ligne){
 const p=x.p,z=C.zone(p,p.zoneActive);n=C.borne(n,1,p.pages);ligne=C.borne(ligne,0,1);
 if(z){z.page=n;z.ligne=ligne}else{p.page=n;p.ligne=ligne}
 x.voix=null;sauverBientot();placerRepere()
}
function garderRepereA(cy){const y=cy-$('#st-toile').getBoundingClientRect().top,n=pageSous(y),el=pageEl(n);garderRepere(n,(y-el.offsetTop)/(el.offsetHeight||1))}
// L'endroit du texte où l'on se trouve : le repère s'il est à l'écran, sinon ce qu'on regarde.
function ici(){
 const v=$('#st-vue'),s=repere(),el=v&&pageEl(s.page);if(!el)return s;
 const y=el.offsetTop+s.ligne*el.offsetHeight;
 if(y>=v.scrollTop&&y<=v.scrollTop+v.clientHeight)return s;
 const yy=v.scrollTop+v.clientHeight*.350,n=pageSous(yy),e2=pageEl(n);
 return {page:n,ligne:C.borne((yy-e2.offsetTop)/(e2.offsetHeight||1),0,1)}
}
function tirerRepere(ev){
 ev.preventDefault();ev.stopPropagation();const r=ev.currentTarget;x.pause=Date.now()+8000;
 r.setPointerCapture(ev.pointerId);
 const bouger=e2=>garderRepereA(e2.clientY),fin=()=>{r.removeEventListener('pointermove',bouger);r.removeEventListener('pointerup',fin);r.removeEventListener('pointercancel',fin)};
 r.addEventListener('pointermove',bouger);r.addEventListener('pointerup',fin);r.addEventListener('pointercancel',fin)
}
/* Deux doigts : les pages grossissent sous les doigts, puis se redessinent nettes. Un doigt : on fait défiler. */
function pincer(v){
 let pince=null;
 const ecart=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)||1;
 v.addEventListener('touchstart',ev=>{if(x&&ev.touches.length===2)pince={depart:ecart(ev.touches),avant:x.vue}},{passive:true});
 v.addEventListener('touchmove',ev=>{
  if(!pince||!x||ev.touches.length!==2)return;
  if(ev.cancelable)ev.preventDefault();
  x.vue=C.borne(pince.avant*ecart(ev.touches)/pince.depart,1,3);largeurPages(true)
 },{passive:false});
 const fin=ev=>{if(pince&&ev.touches.length<2){pince=null;if(x)largeurPages()}};
 v.addEventListener('touchend',fin);v.addEventListener('touchcancel',fin)
}
// Hors boucle, la page et le repère suivent la voix d'un passage lié à l'autre.
function suivrePages(t){
 const maintenant=Date.now();if(!$('#st-vue')||maintenant<x.pause||maintenant-(x.vuLe||0)<350)return;
 x.vuLe=maintenant;const s=C.suivreVoix(x.p.zones,t,x.p.ligne);if(!s)return;
 x.voix=s;placerRepere(s);montrer(s.page,s.ligne,true)
}

/* L'onde : dessin, poignées, curseur. On peut l'agrandir : elle montre alors la durée/x.zoom, à partir de l'instant x.gauche. */
const vu=()=>x.p.duree/x.zoom;
const cadre=()=>{x.zoom=C.borne(x.zoom,1,C.zoomMax(x.p.duree));x.gauche=C.borne(x.gauche,0,Math.max(0,x.p.duree-vu()))};
const part=t=>(t-x.gauche)/(vu()||1);
const heure=t=>x.zoom>1.500?C.fin10(t):C.mmss(t);
// Un trait (poignée, curseur) ou une bande (passage, coupe) : cachés quand ils sortent de la vue.
function point(el,t){if(!el)return;const f=part(t);el.hidden=f<-.0005||f>1.0005;el.style.left=(C.borne(f,0,1)*100).toFixed(3)+'%'}
function bande(el,a,b){
 if(!el)return;const g=C.borne(part(a),0,1),d=C.borne(part(b),0,1);
 el.hidden=d<=g;el.style.left=(g*100).toFixed(3)+'%';el.style.width=((d-g)*100).toFixed(3)+'%';
 el.classList.toggle('st-suite-g',part(a)<-.0005);el.classList.toggle('st-suite-d',part(b)>1.0005)
}
const sommets=new WeakMap();
const sommet=o=>{let m=sommets.get(o);if(m==null){m=48;for(let i=0;i<o.length;i++)if(o[i]>m)m=o[i];sommets.set(o,m)}return m};
function dessiner(){
 cancelAnimationFrame(trame);
 trame=requestAnimationFrame(()=>{
  const c=$('#st-onde canvas');if(!c||!x)return;
  // De près, on dessine avec les niveaux fins (un tous les 20 ms) dès qu'ils sont prêts.
  const p=x.p,o=x.zoom>2.500&&x.niveaux?.niveaux||x.onde,r=c.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1),W=c.width=Math.max(10,Math.round(r.width*k)),H=c.height=Math.max(10,Math.round(r.height*k)),g=c.getContext('2d');
  const d=vu(),n=Math.max(24,Math.min(x.zoom>1?1e4:o.length||24,Math.floor(r.width/4))),pas=W/n,segs=C.montage(p),max=sommet(o),montage=x.onglet==='couper',regle=x.zoom>1?Math.round(15*k):0,X=t=>part(t)*W;
  for(let i=0;i<n;i++){
   const t0=x.gauche+i/n*d,t=t0+d/n/2,m=C.crete(o,p.duree,t0,t0+d/n);
   const h=Math.max(2*k,m/max*(H-regle)*.860),garde=C.suite(segs,t)===t,dans=montage?x.sel&&t>=x.sel[0]&&t<x.sel[1]:t>=p.a&&t<p.b;
   g.fillStyle=!garde?'#ffffff30':dans?(montage?'#fffaf0':'#f6d57e'):montage?'#d9b765':'#a48a48';
   g.fillRect(Math.round(i*pas+pas*.220),Math.round(regle+(H-regle-h)/2),Math.max(1,Math.round(pas*.560)),Math.round(h))
  }
  if(montage){
   g.fillStyle='#ffffff16';const f=p.fin??p.duree,voile=(a,b)=>{const g0=Math.max(0,X(a)),d0=Math.min(W,X(b));if(d0>g0)g.fillRect(g0,regle,d0-g0,H-regle)};
   for(const [a,b] of C.coupes(p.duree,p.coupes))voile(a,b);
   voile(0,p.debut);voile(f,p.duree)
  }
  if(regle){
   // La règle du temps : des repères ronds, jamais trop serrés.
   const pasT=C.graduation(d,r.width);g.font=`${Math.round(10.500*k)}px system-ui,sans-serif`;g.textBaseline='top';
   for(let t=Math.ceil(x.gauche/pasT)*pasT;t<=x.gauche+d;t+=pasT){
    const X0=Math.round(X(t)),mot=pasT<1000?C.fin10(t):C.mmss(t);
    g.fillStyle='#e5c77b80';g.fillRect(X0,0,Math.max(1,Math.round(k)),Math.round(12*k));
    if(X0+5*k+g.measureText(mot).width<W){g.fillStyle='#e9e4cfd9';g.fillText(mot,X0+5*k,Math.round(k))}
   }
  }
  apercu()
 })
}
/* Sous l'onde agrandie : tout l'enregistrement en petit, avec la fenêtre qu'on regarde. */
function apercu(){
 const el=$('#st-apercu');if(!el||!x)return;
 el.hidden=x.zoom<=1;if(el.hidden)return;
 const p=x.p,pc=v=>(C.borne(v/p.duree,0,1)*100).toFixed(3)+'%',[a,b]=x.onglet==='couper'?x.sel||[0,0]:[p.a,p.b],ab=$('#st-c-ab'),fen=$('#st-c-vue'),bout=el.firstElementChild;
 fen.style.left=pc(x.gauche);fen.style.width=pc(vu());ab.style.left=pc(a);ab.style.width=pc(b-a);ab.hidden=b<=a;$('#st-c-t').style.left=pc(x.lect.ms());
 const c=bout.firstElementChild,large=bout.clientWidth;if(c.dataset.fait===String(large))return;
 const k=Math.min(2,devicePixelRatio||1),W=c.width=Math.max(10,Math.round(large*k)),H=c.height=Math.max(6,Math.round(bout.clientHeight*k)),g=c.getContext('2d'),o=x.onde,max=sommet(o),n=Math.max(24,Math.floor(large/3));
 c.dataset.fait=String(large);g.fillStyle='#a48a48';
 for(let i=0;i<n;i++){const h=Math.max(k,C.crete(o,p.duree,i/n*p.duree,(i+1)/n*p.duree)/max*H*.900);g.fillRect(Math.round(i*W/n),Math.round((H-h)/2),Math.max(1,Math.round(W/n*.600)),Math.round(h))}
}
// Les niveaux fins se préparent une seule fois, sans bloquer l'écran.
function affiner(){
 if(!x||x.zoom<=2.500||x.niveaux||x.affine||!aSon())return;
 const moi=x;x.affine=true;
 M.fichier(x.p.audio.id).then(b=>S.analyser(b)).then(a=>{if(moi===x){x.niveaux=x.niveaux||a;dessiner()}}).catch(()=>{})
}
// Agrandir ou réduire en gardant fixe un instant : celui qu'on donne, sinon la lecture si on la voit, sinon le milieu.
function zoomer(z,ancre){
 const d=vu(),c=x.lect.ms(),t=ancre??(c>=x.gauche&&c<=x.gauche+d?c:x.gauche+d/2),f=(t-x.gauche)/d;
 x.zoom=z;cadre();x.gauche=t-f*vu();cadre();placer();dessiner();affiner()
}
function placer(){
 if(!x||!$('#st-onde'))return;
 const p=x.p,montage=x.onglet==='couper',[a,b]=montage?x.sel||[0,0]:[p.a,p.b],poser=(k,t,cache)=>{const h=$('.st-p-'+k);if(!h)return;point(h,t);if(cache)h.hidden=true;h.setAttribute('aria-valuenow',Math.round(t/1000));h.setAttribute('aria-valuetext',heure(t))};
 bande($('#st-ab'),a,b);if(montage&&!x.sel)$('#st-ab').hidden=true;
 if(montage){poser('d',p.debut);poser('f',p.fin??p.duree);poser('s1',a,!x.sel);poser('s2',b,!x.sel);for(const m of $('#st-onde').querySelectorAll('.st-coupe'))bande(m,Number(m.dataset.a),Number(m.dataset.b))}
 else{poser('a',a);poser('b',b);const z=C.zone(p,p.zoneActive),i=z?p.zones.indexOf(z)+1:0;$('#st-zone-nom').textContent=z?`Zone ${i} · ${z.nom} (${heure(z.a)} – ${heure(z.b)})`:`Passage libre (${heure(p.a)} – ${heure(p.b)})`}
 $('#st-onde').classList.toggle('st-pres',x.zoom>1);
 const mot=$('#st-zoom');
 if(mot){mot.textContent='×'+String(x.zoom<10?Math.round(x.zoom*10)/10:Math.round(x.zoom)).replace('.',',');$('[data-st="onde-moins"]').disabled=x.zoom<=1;$('[data-st="onde-plus"]').disabled=x.zoom>=C.zoomMax(p.duree)}
 apercu();surTemps(x.lect.ms())
}
function deplacer(k,t){
 const p=x.p,fin=p.fin??p.duree;
 if(k==='a')p.a=C.borne(t,0,p.b-300);else if(k==='b')p.b=C.borne(t,p.a+300,p.duree);
 else if(k==='d')p.debut=C.borne(t,0,fin-500);else if(k==='f')p.fin=C.borne(t,p.debut+500,p.duree);
 else if(k==='s1')x.sel[0]=C.borne(t,0,x.sel[1]-80);else if(k==='s2')x.sel[1]=C.borne(t,x.sel[0]+80,p.duree);
 p.a=Math.round(p.a);p.b=Math.round(p.b);placer();dessiner()
}
function lacher(k){
 const p=x.p;
 if(k==='a'||k==='b'){const z=C.zone(p,p.zoneActive);if(z){z.a=p.a;z.b=p.b;p.zones.sort((u,v)=>u.a-v.a)}reglerLecteur();if(!x.lect.joue())x.lect.aller(p.a);zones();sauverBientot()}
 else if(k==='d'||k==='f')noterMontage();else if(x.sel)x.sel=x.sel.map(Math.round);
 placer()
}
/* A ou B posé là où en est la lecture (le trait blanc), même pendant qu'elle joue. */
function poserIci(k){
 const p=x.p,r=C.poserIci(p,k,x.lect.ms());
 if(r.e)return notice('B doit venir après A. Laisse la lecture avancer, ou pose d’abord A ici.');
 p.a=r.a;p.b=r.b;const z=C.zone(p,p.zoneActive);if(z){z.a=p.a;z.b=p.b;p.zones.sort((u,v)=>u.a-v.a)}
 // Comme sur un lecteur A–B : B posé, le passage se met à tourner.
 if(k==='b')x.boucle=true;
 x.libre=false;reglerLecteur();majPastilles();zones();placer();dessiner();sauverBientot();
 const h=$('.st-p-'+k);if(h){h.classList.remove('st-pose');void h.offsetWidth;h.classList.add('st-pose')}
}
function brancherOnde(){
 const zone=$('#st-onde'),doigts=new Map();let geste=null,pince=null;
 const temps=cx=>{const r=zone.getBoundingClientRect();return C.borne(x.gauche+(cx-r.left)/r.width*vu(),0,x.p.duree)};
 const toucher=t=>{x.libre=false;x.lect.aller(t);if(x.onglet==='couper'&&!x.lect.joue()){x.sel=[C.borne(t-1500,0,x.p.duree),C.borne(t+1500,0,x.p.duree)];majMontage()}placer()};
 zone.addEventListener('pointerdown',ev=>{
  const h=ev.target.closest('[data-p]');
  if(h){
   // Une poignée : elle suit le doigt, et la vue glisse quand on approche d'un bord.
   ev.preventDefault();h.setPointerCapture(ev.pointerId);x.libre=true;
   const k=h.dataset.p;let cx=ev.clientX,suite=0;
   const pas=()=>{const r=zone.getBoundingClientRect(),bord=x.zoom>1?(cx<r.left+22?-1:cx>r.right-22?1:0):0;if(bord){x.gauche+=bord*vu()*.012;cadre()}deplacer(k,temps(cx));suite=bord?requestAnimationFrame(pas):0};
   const bouger=e2=>{cx=e2.clientX;if(!suite)pas()},fin=()=>{cancelAnimationFrame(suite);suite=0;h.removeEventListener('pointermove',bouger);h.removeEventListener('pointerup',fin);h.removeEventListener('pointercancel',fin);lacher(k)};
   h.addEventListener('pointermove',bouger);h.addEventListener('pointerup',fin);h.addEventListener('pointercancel',fin);return
  }
  // Un premier doigt : aucun autre n'est posé, on repart d'un état propre.
  if(ev.isPrimary){doigts.clear();pince=null}
  doigts.set(ev.pointerId,ev.clientX);try{zone.setPointerCapture(ev.pointerId)}catch{}
  if(doigts.size===2){const [a,b]=[...doigts.values()];pince={ecart:Math.abs(a-b)||1,zoom:x.zoom,t:temps((a+b)/2)};geste=null}
  else if(doigts.size===1)geste={x0:ev.clientX,g0:x.gauche,bouge:false}
 });
 zone.addEventListener('pointermove',ev=>{
  if(!doigts.has(ev.pointerId))return;doigts.set(ev.pointerId,ev.clientX);
  const r=zone.getBoundingClientRect();
  if(pince&&doigts.size===2){
   // Deux doigts : l'onde s'étire, l'instant pincé reste sous les doigts.
   const [a,b]=[...doigts.values()];x.zoom=pince.zoom*(Math.abs(a-b)||1)/pince.ecart;cadre();
   x.gauche=pince.t-((a+b)/2-r.left)/r.width*vu();cadre();x.libre=true;placer();dessiner()
  }else if(geste&&doigts.size===1){
   const dx=ev.clientX-geste.x0;if(!geste.bouge&&Math.abs(dx)<7)return;
   geste.bouge=true;
   // Un doigt : agrandie, l'onde glisse ; entière, la lecture suit le doigt.
   if(x.zoom>1){x.gauche=geste.g0-dx/r.width*vu();cadre();x.libre=true;placer();dessiner()}else toucher(temps(ev.clientX))
  }
 });
 const fin=ev=>{
  if(!doigts.delete(ev.pointerId))return;
  if(pince){if(doigts.size<2){pince=null;affiner()}return}
  if(geste&&!geste.bouge&&ev.type==='pointerup')toucher(temps(ev.clientX));
  if(!doigts.size)geste=null
 };
 zone.addEventListener('pointerup',fin);zone.addEventListener('pointercancel',fin);
 // À la souris : Ctrl + molette agrandit, la molette de côté fait glisser.
 zone.addEventListener('wheel',ev=>{
  if(ev.ctrlKey){ev.preventDefault();zoomer(x.zoom*(ev.deltaY<0?1.250:.800),temps(ev.clientX));return}
  const dx=ev.shiftKey?ev.deltaY:ev.deltaX;
  if(x.zoom>1&&dx&&(ev.shiftKey||Math.abs(dx)>Math.abs(ev.deltaY))){ev.preventDefault();x.gauche+=dx/zone.clientWidth*vu();cadre();x.libre=true;placer();dessiner()}
 },{passive:false});
 zone.addEventListener('keydown',ev=>{
  const h=ev.target.closest('[data-p]'),d=ev.key==='ArrowLeft'?-1:ev.key==='ArrowRight'?1:0;if(!h||!d)return;
  ev.preventDefault();const k=h.dataset.p,p=x.p,avant={a:p.a,b:p.b,d:p.debut,f:p.fin??p.duree,s1:x.sel?.[0],s2:x.sel?.[1]}[k],pres=x.zoom>4,t=avant+d*(ev.shiftKey?(pres?200:1000):(pres?50:200));
  // La poignée reste à l'écran, sinon elle perdrait le clavier.
  if(x.zoom>1&&(part(t)<.030||part(t)>.970)){x.gauche=t-vu()/2;cadre()}
  deplacer(k,t);lacher(k)
 });
 const ap=$('#st-apercu')?.firstElementChild;
 if(ap){
  const viser=ev=>{const r=ap.getBoundingClientRect();x.gauche=C.borne((ev.clientX-r.left)/r.width,0,1)*x.p.duree-vu()/2;cadre();x.libre=true;placer();dessiner()};
  ap.addEventListener('pointerdown',ev=>{
   ev.preventDefault();ap.setPointerCapture(ev.pointerId);viser(ev);
   const fin2=()=>{ap.removeEventListener('pointermove',viser);ap.removeEventListener('pointerup',fin2);ap.removeEventListener('pointercancel',fin2)};
   ap.addEventListener('pointermove',viser);ap.addEventListener('pointerup',fin2);ap.addEventListener('pointercancel',fin2)
  })
 }
}
function surTemps(t){
 const c=$('#st-curseur');if(!c||!x)return;
 // Onde agrandie : la vue suit la lecture, sauf si on l'a déplacée soi-même.
 if(x.zoom>1&&!x.libre&&x.lect.joue()){const d=vu(),g=C.borne(t-d*.100,0,Math.max(0,x.p.duree-d));if((t<x.gauche||t>x.gauche+d*.900)&&Math.abs(g-x.gauche)>1){x.gauche=g;placer();dessiner();return}}
 point(c,t);const m=$('#st-t');if(m)m.textContent=heure(t);
 const ct=$('#st-c-t');if(ct&&x.zoom>1)ct.style.left=(C.borne(t/x.p.duree,0,1)*100).toFixed(3)+'%';
 // Hors boucle, le nom du passage, la page et le repère suivent la voix.
 if(x.onglet==='repeter'&&!x.boucle&&x.lect.joue()){
  const z=C.zoneA(x.p.zones,t);
  if(z&&z.id!==x.suivi){x.suivi=z.id;$('#st-info').textContent=z.nom}else if(!z&&x.suivi){x.suivi='';$('#st-info').textContent=''}
  suivrePages(t)
 }
}
function surEtat(joue){
 const b=$('[data-st="jouer"]');if(b){b.innerHTML=ic(joue?'pause':'jouer',34);b.setAttribute('aria-label',joue?'Pause':'Lire');b.classList.toggle('st-actif',joue)}
 const r=$('[data-st="resultat"]');if(r)r.innerHTML=ic(joue?'pause':'jouer',20)+(joue?' Pause':' Écouter le résultat');
 if(!joue&&x?.voix){const p=x.p;if(!C.zone(p,p.zoneActive)){p.page=x.voix.page;p.ligne=x.voix.ligne;sauverBientot()}x.voix=null;placerRepere()}
}
function surRepons(ms){
 const v=$('#st-voile');if(!v)return;
 v.hidden=!ms;v.className='st-voile st-a-toi';v.textContent=ms?'À toi':''
}
function finLecture(){
 surEtat(false);
 if(x?.micro&&!x.micro.fin)setTimeout(()=>arreterTest(),700);
 else if(x?.ab===1){x.ab=2;jouerAux(x.abEssai,true)}
}

/* Les passages nommés */
function zones(){
 const p=x.p,el=$('#st-zones');if(!el)return;
 el.innerHTML=p.zones.map(z=>bouton('zone:'+z.id,e(z.nom)+(z.id===p.zoneActive?ic('boucle',15):''),'st-zone',` aria-pressed="${z.id===p.zoneActive}"`)).join('')+bouton('marquer',ic('plus',15)+' Marquer','st-zone st-marquer')+(p.zones.length?'':bouton('proposer','Proposer des passages','st-zone st-marquer'))
}
function activer(id){
 const p=x.p,z=C.zone(p,id);
 if(!z){p.zoneActive='';x.boucle=false}
 else{p.zoneActive=id;p.a=z.a;p.b=z.b;x.boucle=true;x.suivi='';x.voix=null;x.libre=false;if(z.page)montrer(z.page,z.ligne??p.ligne,true);if(x.zoom>1&&(z.a<x.gauche||z.b>x.gauche+vu())){const c=C.cadrer(p.duree,z.a,z.b);x.zoom=Math.min(x.zoom,c.zoom);cadre();x.gauche=(z.a+z.b)/2-vu()/2;cadre();x.libre=true}x.lect.aller(z.a)}
 reglerLecteur();zones();placer();dessiner();carteRetour();majPastilles();sauverBientot();placerRepere()
}
const majPastilles=()=>{$('[data-st="boucle"]')?.setAttribute('aria-pressed',x.boucle);$('[data-st="repons"]')?.setAttribute('aria-pressed',x.repons)};
function ficheZone(id){
 const p=x.p,z=C.zone(p,id),neuve=!z;
 dialogue(`<h2>${neuve?'Marquer ce passage':'Le passage « '+e(z.nom)+' »'}</h2><p class="st-note">De ${C.mmss(neuve?p.a:z.a)} à ${C.mmss(neuve?p.b:z.b)}${neuve?' : règle A et B sur l’onde avant de marquer.':''}</p>
 <label>Nom<input id="st-z-nom" maxlength="28" dir="auto" value="${e(z?.nom||'')}"></label><div class="st-idees">${C.ZONES_COURANTES.map(n=>bouton('idee:'+n,n,'st-idee')).join('')}</div>
 ${p.pages?`<label>Page de la qaṣîda<input id="st-z-page" type="number" inputmode="numeric" min="1" max="${p.pages}" value="${z?.page||ici().page}"></label>`:''}
 <div class="st-deux">${bouton('zone-ok:'+(id||''),neuve?'Marquer':'Enregistrer','st-or')}${neuve?'':bouton('zone-oter:'+id,'Retirer','st-danger')}</div>${neuve?'':bouton('zone-libre','Revenir au passage libre','st-discret')}`);
 $('#st-z-nom').focus()
}
function validerZone(id){
 const p=x.p,z=C.zone(p,id),nom=$('#st-z-nom').value.trim()||'Passage '+(p.zones.length+1),s=ici(),page=Number($('#st-z-page')?.value)||s.page;
 const n=C.poserZone(p,z?{...z,nom,page}:{nom,a:p.a,b:p.b,page,ligne:s.page===page?s.ligne:.300});
 fermerDialogue();activer(n.id)
}
/* Les passages chantés entre deux silences, proposés d'un coup : il reste à les nommer. */
const LONG='Cet appareil ne peut pas chercher les silences d’un enregistrement aussi long';
async function niveauxSon(){
 if(!x.niveaux){notice('Écoute de l’enregistrement…');const a=await S.analyser(await M.fichier(x.p.audio.id),C.POINTS,avance('Écoute de l’enregistrement'));x.niveaux=a}
 return x.niveaux
}
async function proposer(){
 const p=x.p,a=await niveauxSon(),l=C.zonesProposees(p.duree,C.silences(a.niveaux,a.pas,{min:900}));
 if(l.length<2)return notice(a.long?LONG+' : marque les passages avec A et B.':'Pas de silence net entre les passages : marque-les avec A et B.');
 l.forEach(([d,f],i)=>C.poserZone(p,{nom:'Passage '+(i+1),a:d,b:f,page:ici().page}));
 await sauver();zones();notice(l.length+' passages proposés : touche-en un pour l’écouter, puis renomme-le.')
}

/* Lecture, vitesse, test au micro */
async function jouer(){
 if(x.micro)return arreterTest();
 x.ab=0;if(x.lect.joue())return x.lect.pause();
 // Lire, c'est vouloir suivre : l'onde et les pages reviennent à la voix.
 x.libre=false;x.pause=0;
 reglerLecteur();await x.lect.jouer()
}
function vitesse(){
 const p=x.p,l=C.VITESSES;p.vitesse=l[(l.indexOf(p.vitesse)+1)%l.length];
 $('[data-st="vitesse"]').textContent=p.vitesse+'x';reglerLecteur();sauverBientot()
}
function majTest(){
 const b=$('[data-st="tester"]'),m=$('#st-test-mot'),k=x?.micro;if(!b)return;
 // L'icône ne change qu'avec l'état : redessinée pendant qu'on appuie, elle ferait perdre l'appui d'une souris.
 if(b.classList.contains('st-actif')!==!!k){b.classList.toggle('st-actif',!!k);b.innerHTML=ic(k?'stop':'micro',30);b.setAttribute('aria-label',k?'Arrêter l’essai':'Se tester au micro')}
 m.textContent=k?(k.debut?C.mmss(Math.floor((Date.now()-k.debut)/1000)*1000):'Prépare-toi'):'Se tester'
}
async function tester(){
 if(x.micro)return arreterTest();
 const p=x.p,moi=x,z=C.zone(p,p.zoneActive);
 x.ab=0;x.lect.pause();x.aux.pause();
 const k=x.micro={m:null,debut:0,zone:z?.id||'',fin:false};majTest();
 try{k.m=await S.micro()}catch(err){if(moi===x)x.micro=null;majTest();throw err}
 if(moi!==x||x.micro!==k){k.m.annuler();return}
 const v=$('#st-voile');
 if(p.decompte&&v)for(const n of [3,2,1]){v.hidden=false;v.className='st-voile';v.textContent=n;await attendre(650);if(x!==moi||x.micro!==k){k.m.annuler();return}}
 if(v)v.hidden=true;
 k.m.demarrer();k.debut=Date.now();
 // Avec un casque, la référence peut jouer doucement dans l'oreille pendant l'essai.
 if(p.oreille){x.lect.regler({boucle:null,stop:z?z.b:p.b,volume:.350});x.lect.jouer(z?z.a:p.a).catch(()=>{})}
 k.horloge=setInterval(()=>{if(x!==moi||x.micro!==k)return clearInterval(k.horloge);majTest();const b=$('[data-st="tester"]');if(b)b.style.setProperty('--niveau',k.m.niveau().toFixed(2));if(Date.now()-k.debut>600000)arreterTest()},120)
}
async function arreterTest(){
 const k=x?.micro;if(!k||k.fin)return;k.fin=true;clearInterval(k.horloge);
 const moi=x;x.lect.pause();reglerLecteur();
 const rendre=()=>{if(moi.micro===k)moi.micro=null;if(moi===x){majTest();const v=$('#st-voile');if(v)v.hidden=true}};
 if(!k.m||!k.debut){k.m?.annuler();return rendre()}
 if(Date.now()-k.debut<900){k.m.annuler();rendre();return notice('Essai trop court : chante au moins une seconde.')}
 notice('Je garde ton essai…');
 try{
  const w=await S.versWav(await k.m.arreter()),f=await M.poser(w.blob,'essai.wav');
  // On a pu partir, et même revenir, pendant la préparation : l'essai rejoint la répétition à l'écran si c'est la même, sinon la sienne.
  const la=x&&x.p.id===moi.p.id?x:moi,v=C.essai(la.p,k.zone,f,w.duree,w.onde);
  la.essai=v.id;      // c'est lui que l'on compare et que l'on envoie, même après en avoir regardé un autre
  await M.sauver(la.p);rendre();
  if(la!==x)return notice('Essai n° '+v.n+' gardé dans « '+la.p.titre+' ».');
  notice('Essai n° '+v.n+' gardé. Compare-le à la référence.');
  if(x.onglet==='retours')projet();else if(x===moi&&x.onglet==='repeter')location.hash='studio/'+la.p.id+'/retours'
 }catch(err){rendre();erreur(err)}
}

/* Le retour du Djeuwrign pour le passage en cours */
const nomZone=id=>C.zone(x.p,id)?.nom||'Toute la qaṣîda';
const vocal=(v,titre)=>`<div class="st-vocal">${bouton('aux:'+v.id,ic('jouer',20),'st-rond',` aria-label="Écouter ${e(titre)}"`)}<span class="st-vocal-texte"><b dir="auto">${e(titre)}</b>${ondeSvg(v.onde)}</span><small>${C.mmss((v.fin??v.duree)-(v.debut||0))}</small></div>`;
function carteRetour(){
 const el=$('#st-retour');if(!el)return;
 const p=x.p,r=C.retourDe(p,p.zoneActive)||(!p.zoneActive&&p.retours.find(v=>v.etat!=='maitrise'))||null;
 el.innerHTML=`<h2><i>✦</i> Retour du Djeuwrign <i>✦</i></h2>`+(r?`<div class="st-rang">${vocal(r,'Vocal '+r.de+' · '+nomZone(r.zone))}${bouton('envoyer','WhatsApp '+ic('envoi',16),'st-vert',' aria-label="Envoyer mon dernier essai sur WhatsApp"')}</div>${r.note?`<p class="st-mot" dir="auto">${e(r.note)}</p>`:''}`
 :`<p>${p.retours.length?'Aucun retour pour ce passage.':'Quand le Djeuwrign t’envoie un vocal, épingle-le ici : il restera lié au passage et à la page.'}</p><a class="st-lien" href="#studio/${p.id}/retours">Ouvrir les retours ${ic('droite',16)}</a>`)
}

/* ----- Onglet Couper / Éditer : rien n'est effacé, on dit seulement quoi sauter ----- */
function couper(){
 if(!aSon()){$('#st-corps').innerHTML=sansSon();return}
 $('#st-corps').innerHTML=`<section class="st-console st-montage"><header><b>${ic('ciseaux',20)} Montage</b><span class="st-modes">${bouton('annuler',ic('annuler',18),'st-pastille',' aria-label="Annuler"')}${bouton('retablir',ic('retablir',18),'st-pastille',' aria-label="Rétablir"')}</span></header>
 <p class="st-zone-nom" id="st-bilan"></p>${ondeHtml(true,[['d','Début','Début gardé'],['f','Fin','Fin gardée'],['s1','','Début de la coupe'],['s2','','Fin de la coupe']])}
 <div class="st-viser st-seule">${loupe()}</div>
 <div class="st-temps"><span id="st-t">00:00</span><span id="st-info" class="st-aide">Touche l’onde pour choisir ce qu’il faut couper</span><span>${C.mmss(x.p.duree)}</span></div>
 <div class="st-commandes st-trois">${bouton('resultat',ic('jouer',20)+' Écouter le résultat','st-pastille')}${bouton('couper',ic('ciseaux',18)+' Couper la sélection','st-pastille st-dore')}${bouton('silences','Proposer les silences','st-pastille')}</div></section>
 <section class="st-coupes" id="st-coupes"></section>
 <div class="st-pied">${bouton('exporter',ic('envoi',18)+' Exporter l’audio nettoyé (WAV)','st-or st-grand')}<p>L’enregistrement d’origine n’est jamais modifié : tu peux tout rétablir à tout moment.</p></div>`;
 brancherOnde();majMontage()
}
function majMontage(){
 const p=x.p,segs=C.montage(p),l=C.coupes(p.duree,p.coupes),peut=x.histo.peut(),el=$('#st-coupes');if(!el)return;
 $('#st-bilan').textContent=`${C.duree(C.longueur(segs))} gardées sur ${C.duree(p.duree)}`+(l.length?` · ${l.length} coupe${l.length>1?'s':''}`:'');
 $('[data-st="annuler"]').disabled=!peut.annuler;$('[data-st="retablir"]').disabled=!peut.retablir;$('[data-st="couper"]').disabled=!x.sel;
 el.innerHTML=l.length||p.debut||p.fin!=null&&p.fin<p.duree?`<h2>Ce qui est sauté</h2><ul>${p.debut?`<li><span>Avant ${C.mmss(p.debut)}</span>${bouton('rogner:d','Rétablir','st-discret')}</li>`:''}${l.map(([a,b],i)=>`<li><span>${C.mmss(a)} – ${C.mmss(b)} <small>${C.duree(b-a)}</small></span>${bouton('ecouter-coupe:'+i,'Écouter le raccord','st-discret')}${bouton('recoller:'+i,'Rétablir','st-discret')}</li>`).join('')}${p.fin!=null&&p.fin<p.duree?`<li><span>Après ${C.mmss(p.fin)}</span>${bouton('rogner:f','Rétablir','st-discret')}</li>`:''}</ul>`:'<p class="st-note">Rien n’est coupé. Tire « Début » et « Fin » pour rogner, ou touche l’onde puis « Couper la sélection ».</p>';
 const onde=$('#st-onde');for(const m of onde.querySelectorAll('.st-coupe'))m.remove();
 for(const [a,b] of l){const m=document.createElement('div');m.className='st-coupe';m.dataset.a=a;m.dataset.b=b;m.innerHTML=ic('ciseaux',15);onde.insertBefore(m,$('#st-ab'))}
 reglerLecteur();placer();dessiner()
}
function noterMontage(){const p=x.p;p.coupes=C.coupes(p.duree,p.coupes);if(x.histo.poser({debut:p.debut,fin:p.fin,coupes:p.coupes}))sauverBientot();majMontage()}
function remonter(e2){if(!e2)return;Object.assign(x.p,e2);x.sel=null;sauverBientot();majMontage()}
async function silences(){
 const p=x.p,a=await niveauxSon(),l=C.silences(a.niveaux,a.pas).filter(([d,f])=>C.suite(C.montage(p),d)===d||C.suite(C.montage(p),f-1)===f-1);
 if(!l.length)return notice(a.long?LONG+' : coupe-les à la main.':'Aucun long silence à couper.');
 p.coupes=[...p.coupes,...l];noterMontage();notice(`${l.length} silence${l.length>1?'s':''} coupé${l.length>1?'s':''} (${C.duree(l.reduce((n,[d,f])=>n+f-d,0))}). « Annuler » les rétablit.`)
}
async function exporter(){
 const p=x.p,segs=C.montage(p);if(!segs.length)throw Error('Il ne reste rien à exporter.');
 notice('Préparation de l’audio nettoyé…');
 const b=await S.rendre(await M.fichier(p.audio.id),segs,avance('Préparation de l’audio nettoyé')),par=await S.envoyer(b,C.fichierNom(p.titre)+'-nettoye.wav',p.titre+' · audio nettoyé',false);
 notice(par==='fichier'?'L’audio nettoyé est téléchargé.':par?'Choisis où garder ou envoyer l’audio nettoyé.':'')
}

/* ----- Onglet Djeuwrign : mon essai face à la référence, et les corrections reçues ----- */
function retours(){
 const p=x.p,v=x.essai&&p.essais.find(u=>u.id===x.essai)||C.dernierEssai(p,p.zoneActive),z=v&&C.zone(p,v.zone),a=z?z.a:p.a,b=z?z.b:p.b;
 x.essai=v?.id||'';
 const etat=r=>`<article class="st-correction st-c-${r.etat}"><span class="st-medaille">${ic(r.etat==='maitrise'?'coche':'onde',24)}</span><div class="st-qui"><h3 dir="auto">${e(r.de)} · ${e(nomZone(r.zone))}</h3><small>Vocal${r.page?' · lié à la page '+r.page:''} · ${C.mmss(r.duree)}</small></div>${bouton('retour-menu:'+r.id,ic('points'),'st-carre',' aria-label="Modifier ou retirer ce retour"')}
 ${vocal(r,'Écouter')}${r.note?`<p class="st-mot" dir="auto">${e(r.note)}</p>`:''}<div class="st-rang">${bouton('etat:'+r.id,C.NOMS_ETATS[r.etat]+(r.etat==='maitrise'?' '+ic('coche',14):''),'st-etat st-'+r.etat,' aria-label="État : '+C.NOMS_ETATS[r.etat]+'. Toucher pour changer"')}${bouton('voir:'+r.id,(p.pages?'Voir la page':'Aller au passage')+' '+ic('droite',16),'st-lien')}</div></article>`;
 $('#st-corps').innerHTML=`<section class="st-console st-compare"><p class="st-sur">Mon dernier essai · comparateur</p>
 ${v&&aSon()?`<div class="st-piste">${bouton('ref',ic('jouer',20),'st-rond',' aria-label="Écouter la référence"')}<span class="st-vocal-texte"><small>Référence · ${e(z?.nom||'passage libre')}</small>${ondeSvg(C.ecrire64(C.extrait(x.onde,p.duree,a,b)))}</span><small>${C.mmss(b-a)}</small></div>
 <div class="st-piste st-moi">${bouton('aux:'+v.id,ic('jouer',20),'st-rond',' aria-label="Écouter mon essai"')}<span class="st-vocal-texte"><small>Mon essai n° ${v.n} · ${C.mmss((v.fin??v.duree)-v.debut)}</small>${ondeSvg(v.onde)}</span><small>${new Date(v.date).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</small></div>
 <div class="st-deux">${bouton('envoyer','Envoyer sur WhatsApp '+ic('envoi',17),'st-or')}${bouton('ab',ic('boucle',17)+' Réécouter A/B','st-pastille')}</div>
 <div class="st-modes st-bas">${bouton('recouper',ic('ciseaux',16)+'<span>Recouper</span>','st-pastille')}${p.essais.length>1?bouton('essais',`<span>Mes ${p.essais.length} essais</span>`,'st-pastille'):''}${bouton('oter-essai','<span>Effacer</span>','st-pastille')}<a class="st-pastille" href="#studio/${p.id}">${ic('micro',16)}<span>Refaire</span></a></div>`
 :`<h2>Pas encore d’essai</h2><p>Dans « Répéter », choisis un passage puis touche le micro : ton essai viendra se placer ici, face à la référence.</p><a class="st-or" href="#studio/${p.id}">${ic('micro',18)} Me tester</a>`}</section>
 <div class="st-rang st-titre-rang"><h2>Corrections du Djeuwrign</h2>${choisir('vocal',ic('micro',17)+' Importer vocal','st-or',SONS,true)}</div>
 ${p.retours.length?p.retours.map(etat).join(''):'<p class="st-note">Aucun vocal épinglé. Importe celui que le Djeuwrign t’a envoyé : il restera lié au passage et à la page.</p>'}
 <p class="st-astuce">${ic('lampe',20)}<span>${S.natif()?'Dans WhatsApp, touche longuement un vocal, puis « Partager » et « TURÂTH · Studio » : il vient s’épingler sur la qaṣîda de ton choix.':'Enregistre le vocal reçu dans tes fichiers, puis importe-le ici.'}</span></p>`
}
const duVocal=id=>x.p.retours.find(v=>v.id===id)||x.p.essais.find(v=>v.id===id);
async function jouerAux(id,suite){
 const v=duVocal(id);if(!v)return;
 if(!suite)x.ab=0;
 if(x.auxId===id&&x.aux.joue())return x.aux.pause();
 x.lect.pause();
 if(x.auxId!==id){x.aux.charger(await M.fichier(v.fichier.id));x.auxId=id}
 x.aux.regler({segs:[[v.debut||0,v.fin??v.duree]],vitesse:1});
 await x.aux.jouer(v.debut||0)
}
function surAux(joue){for(const b of document.querySelectorAll('[data-st^="aux:"]')){const ici=joue&&b.dataset.st==='aux:'+x?.auxId;b.innerHTML=ic(ici?'pause':'jouer',20);b.classList.toggle('st-actif',ici)}}
function finAux(){surAux(false);if(x?.ab===2)x.ab=0}
async function reference(seule){
 const p=x.p,v=duVocal(x.essai),z=v&&C.zone(p,v.zone),a=z?z.a:p.a,b=z?z.b:p.b;
 if(seule){x.ab=0;if(x.lect.joue())return x.lect.pause()}
 x.aux.pause();x.lect.regler({segs:C.montage(p),boucle:null,stop:b,vitesse:1,volume:1});await x.lect.jouer(a)
}
/* A/B : la référence, puis mon essai, à la suite. */
async function ab(){if(x.ab){x.ab=0;x.lect.pause();x.aux.pause();return}x.ab=1;x.abEssai=x.essai;await reference()}
async function envoyer(){
 const p=x.p,v=duVocal(x.essai)||C.dernierEssai(p,p.zoneActive);
 if(!v)return notice('Teste-toi d’abord : touche le micro, puis envoie ton essai.');
 let b=await M.fichier(v.fichier.id);
 if(v.debut||v.fin!=null){notice('Préparation de ton essai…');b=await S.rendre(b,[[v.debut,v.fin??v.duree]])}
 const par=await S.envoyer(b,('essai-'+C.fichierNom(p.titre)).slice(0,50)+'-'+v.n+'.wav',C.legende(p,v));
 notice(par==='choix'?'WhatsApp n’est pas installé : choisis où envoyer ton essai.':par==='fichier'?'Ton essai est téléchargé et sa légende copiée : joins-les dans WhatsApp.':'')
}
function recouper(){
 const v=duVocal(x.essai);if(!v)return;
 dialogue(`<h2>Recouper mon essai n° ${v.n}</h2><p class="st-note">Enlève le souffle du début ou la fin de trop. L’enregistrement complet reste gardé.</p>
 <label>Début <output id="st-r-d">${C.mmss(v.debut)}</output><input type="range" id="st-rd" min="0" max="${v.duree}" step="50" value="${v.debut}"></label>
 <label>Fin <output id="st-r-f">${C.mmss(v.fin??v.duree)}</output><input type="range" id="st-rf" min="0" max="${v.duree}" step="50" value="${v.fin??v.duree}"></label>
 <div class="st-deux">${bouton('recoupe-ecouter',ic('jouer',18)+' Écouter','st-pastille st-sombre')}${bouton('recoupe-ok','Garder','st-or')}</div>`)
}
function lireRecoupe(){
 const v=duVocal(x.essai),d=Number($('#st-rd').value),f=Math.max(d+300,Number($('#st-rf').value));
 $('#st-r-d').textContent=C.mmss(d);$('#st-r-f').textContent=C.mmss(f);return [v,d,Math.min(f,v.duree)]
}
function listeEssais(){
 dialogue(`<h2>Mes essais</h2><div class="st-pile">${x.p.essais.map(v=>bouton('essai:'+v.id,`<b>${e(nomZone(v.zone))} · n° ${v.n}</b><small>${new Date(v.date).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})} · ${C.mmss(v.duree)}</small>`,v.id===x.essai?'st-choisi':'')).join('')}</div>`)
}
/* Épingler un vocal du Djeuwrign : à quel passage, à quelle page, avec quel mot. */
function epingler(){
 const f=aPoser[0],p=x?.p;if(!f||!p)return;
 dialogue(`<h2>Épingler ce vocal</h2><p class="st-note" dir="auto">${e(f.name||'vocal')}${aPoser.length>1?' · encore '+(aPoser.length-1)+' après celui-ci':''}</p>
 <label>De qui ?<input id="st-v-de" maxlength="40" dir="auto" value="${e(p.de||'Djeuwrign')}"></label>
 <label>Passage<select id="st-v-zone"><option value="">Toute la qaṣîda</option>${p.zones.map(z=>`<option value="${z.id}"${z.id===p.zoneActive?' selected':''}>${e(z.nom)} (${C.mmss(z.a)})</option>`).join('')}</select></label>
 ${p.pages?`<label>Page <small>(facultatif)</small><input id="st-v-page" type="number" inputmode="numeric" min="1" max="${p.pages}" value="${C.zone(p,p.zoneActive)?.page||''}" placeholder="celle du passage"></label>`:''}
 <label>Un mot pour t’en souvenir <small>(facultatif)</small><input id="st-v-note" maxlength="240" dir="auto"></label>
 <div class="st-deux">${bouton('epingle-ok','Épingler','st-or')}${bouton('epingle-non','Passer','st-discret')}</div>`)
}
async function validerEpingle(){
 const f=aPoser[0],p=x.p,z=$('#st-v-zone').value,page=Number($('#st-v-page')?.value)||C.zone(p,z)?.page||0;
 const champs={de:$('#st-v-de').value,zone:z,page,note:$('#st-v-note').value};
 notice('Écoute du vocal…');
 const a=await S.analyser(f,160),fiche=await M.poser(f,f.name||'vocal');
 C.retour(p,fiche,{...champs,duree:a.duree,onde:a.onde});p.de=C.texte(champs.de,40);await sauver();
 aPoser.shift();fermerDialogue();
 if(aPoser.length)epingler();else{S.viderRecus();notice('Vocal épinglé.')}
 if(x.onglet==='retours'){projet()}else location.hash='studio/'+p.id+'/retours'
}
function ficheRetour(id){
 const r=duVocal(id);if(!r)return;
 dialogue(`<h2>Ce retour</h2><label>De qui ?<input id="st-v-de" maxlength="40" dir="auto" value="${e(r.de)}"></label>
 <label>Passage<select id="st-v-zone"><option value="">Toute la qaṣîda</option>${x.p.zones.map(z=>`<option value="${z.id}"${z.id===r.zone?' selected':''}>${e(z.nom)} (${C.mmss(z.a)})</option>`).join('')}</select></label>
 ${x.p.pages?`<label>Page<input id="st-v-page" type="number" inputmode="numeric" min="1" max="${x.p.pages}" value="${r.page||''}"></label>`:''}
 <label>Un mot pour t’en souvenir<input id="st-v-note" maxlength="240" dir="auto" value="${e(r.note)}"></label>
 <div class="st-deux">${bouton('retour-ok:'+id,'Enregistrer','st-or')}${bouton('retour-oter:'+id,'Retirer ce vocal','st-danger')}</div>`)
}

/* ---------- Reçu par « Partager vers TURÂTH » : des vocaux à épingler ici, ou de quoi ajouter une œuvre (oeuvres/ajout.js) ---------- */
async function recu(l){
 const f=aPoser;
 $('#st').innerHTML=`<header class="st-tete st-haut"><a class="st-carre" href="#studio" aria-label="Retour">${ic('gauche')}</a><div class="st-titres"><h1>Vocal reçu</h1><p>${f.length?f.length+' son'+(f.length>1?'s':'')+' à épingler':'Rien à épingler'}</p></div></header>
 ${f.length?`<ul class="st-recus">${f.map(v=>`<li dir="auto">${ic('onde',18)} ${e(v.name)}</li>`).join('')}</ul><h2 class="st-question">Sur quelle répétition ?</h2>
 <div class="st-pile">${l.map(p=>bouton('vers:'+p.id,`<b dir="auto">${e(p.titre)}</b><small>${e(C.resume(p)||'À compléter')}</small>`)).join('')}${f.length===1?bouton('vers-neuf','<b>Une nouvelle répétition</b><small>Ce son devient son audio de référence</small>'):''}</div>${bouton('recus-non','Ne rien garder','st-discret')}`
 :'<p class="st-vide">Aucun vocal en attente.</p><a class="st-lien" href="#studio">Toutes les répétitions</a>'}`
}
const PAS_PRIS={sorte:'Ce n’est ni un texte, ni un enregistrement.',taille:'Trop lourd pour un partage : 120 Mo par fichier, 600 en tout. Choisis-le ici.',nombre:'Quarante fichiers au plus à la fois.',lecture:'Ce fichier n’a pas pu être lu.'};
let enReception=false;
async function prendreRecus(){
 if(enReception)return;
 enReception=true;
 const f=[],refus=[];let oeuvre;
 try{
  const l=await S.recus();oeuvre=l.some(v=>v.oeuvre);
  if(!l.length||aPoser.length&&!oeuvre)return;
  for(const v of l)if(v.refus)refus.push({nom:v.nom,raison:PAS_PRIS[v.refus]||PAS_PRIS.lecture});else try{f.push(await S.recu(v))}catch(err){refus.push({nom:v.nom,raison:err.message})}
 }finally{enReception=false}
 if(oeuvre){S.viderRecus();return Oeuvres.prendre(f,refus)}
 if(refus.length)notice(refus.length>1?refus.length+' fichiers ne sont pas pris : le Studio reçoit des enregistrements.':'« '+refus[0].nom+' » n’est pas pris. '+refus[0].raison);
 if(!f.length)return S.viderRecus();
 aPoser=f;if(location.hash==='#studio/recu')ouvrir('recu','').catch(erreur);else location.hash='studio/recu'
}

/* ---------- Envoyer ou recevoir une répétition entière ---------- */
async function paquet(id){
 const p=C.verifier(await M.lire(id));p.essais=[];
 notice('Préparation du paquet…');
 const l=[],garde=new Set();
 for(const f of C.fichiers(p)){const b=await M.fichier(f.id);if(b){l.push([f.id+'.bin',new Uint8Array(await b.arrayBuffer())]);garde.add(f.id)}}
 p.feuilles=p.feuilles.filter(f=>garde.has(f.id));p.retours=p.retours.filter(r=>garde.has(r.fichier.id));if(p.audio&&!garde.has(p.audio.id))p.audio=null;
 const z=new Blob(C.zipper([['projet.json',new TextEncoder().encode(JSON.stringify(p))],...l]),{type:'application/zip'});
 const par=await S.envoyer(z,('repetition-'+C.fichierNom(p.titre)).slice(0,56)+'.zip','Répétition · '+p.titre+'\nÀ ouvrir dans TURÂTH : Studio de répétition, « Ouvrir une répétition reçue ».',false);
 notice(par==='fichier'?'Le paquet est téléchargé : envoie-le à ton Kourel.':'')
}
async function ouvrirPaquet(f){
 if(f.size>220e6)throw Error('Ce paquet est trop lourd.');
 notice('Ouverture du paquet…');
 const z=C.dezipper(new Uint8Array(await f.arrayBuffer())),brut=z.get('projet.json');
 if(!brut)throw Error('Ce fichier n’est pas un projet du Studio.');
 let p;try{p=C.verifier(JSON.parse(new TextDecoder().decode(brut)))}catch{throw Error('Ce paquet n’est pas lisible par cette version.')}
 p.id=C.cle();p.essais=[];p.cree=p.ouvert=Date.now();
 // Chaque fichier reçoit un nouveau nom d'appareil : un paquet ne remplace jamais ce que tu as déjà.
 const poser=async g=>{const o=z.get(g.id+'.bin');if(!o)return null;const n=await M.poser(new Blob([o],{type:g.type}),g.nom);return {...g,...n,type:g.type}};
 const feuilles=[];for(const g of p.feuilles){const n=await poser(g);if(n)feuilles.push(n)}
 p.feuilles=feuilles;p.audio=p.audio&&await poser(p.audio);
 const r=[];for(const v of p.retours){const n=await poser(v.fichier);if(n)r.push({...v,fichier:n})}
 p.retours=r;await M.sauver(C.verifier(p));notice('Répétition « '+p.titre+' » ajoutée.');location.hash='studio/'+p.id
}

/* ---------- Réglages, ajouts ---------- */
function reglages(){
 const p=x.p,coche=(k,t,s)=>`<label class="st-coche"><input type="checkbox" data-reglage="${k}"${p[k]?' checked':''}><span><b>${t}</b><small>${s}</small></span></label>`;
 dialogue(`<h2>Réglages de la répétition</h2><label>Nom de la qaṣîda<input id="st-titre" maxlength="90" dir="auto" value="${e(p.titre)}"></label><label>Kourel<input id="st-kourel" maxlength="60" dir="auto" value="${e(p.kourel)}"></label>
 ${coche('decompte','Décompte avant l’essai','3, 2, 1 avant que le micro n’enregistre.')}${coche('oreille','La référence dans l’oreille','Pendant l’essai, le passage joue doucement. À utiliser avec un casque.')}
 <div class="st-pile">${bouton('nommer','Enregistrer','st-or')}${bouton('dupliquer:'+p.id,'Dupliquer cette répétition')}${bouton('paquet:'+p.id,'Envoyer la répétition au Kourel (.zip)')}${bouton('supprimer:'+p.id,'Supprimer cette répétition','st-danger')}</div>`)
}
function ajouts(){
 dialogue(`<h2>Ajouter</h2><div class="st-pile">${choisir('pages',x.p.pages?'Ajouter des pages (PDF ou photos)':'La qaṣîda (PDF ou photos)','st-ligne-choix',PAGES,true)}${x.p.pages?choisir('pages-remplace','Remplacer toutes les pages','st-ligne-choix',PAGES,true):''}${choisir('audio',x.p.audio?'Changer l’audio de référence':'L’audio de référence','st-ligne-choix',SONS)}${choisir('vocal','Un vocal du Djeuwrign','st-ligne-choix',SONS,true)}</div>`)
}
async function changerSon(f){
 const p=x.p,a=await lireSon(f),ancien=p.audio,meme=Math.abs(a.duree-p.duree)<1500;
 p.audio=await M.poser(f,a.nom);p.duree=a.duree;p.onde=a.onde;
 if(!meme){p.debut=0;p.fin=null;p.coupes=[]}
 if(ancien)await M.oter([ancien.id]);
 const q=C.verifier(p);await M.sauver(q);fermerProjet();
 notice(a.long?SANS_ONDE:meme?'Audio de référence remplacé.':'Audio remplacé. Les coupes ont été remises à zéro : vérifie tes passages.');
 await ouvrir(q.id,'')
}
async function changerPages(fichiers,remplace){
 const p=x.p,l=await poserPages(await lirePages(fichiers,remplace||!aPages()?0:p.feuilles.length)),anciens=remplace||!aPages()?p.feuilles.map(f=>f.id):[];
 for(const d of x.docs.values())try{d.fermer()}catch{}
 x.docs.clear();
 p.feuilles=anciens.length?l:[...p.feuilles,...l];p.pages=p.feuilles.reduce((n,f)=>n+f.pages,0);p.page=C.borne(p.page,1,p.pages);if(anciens.length)p.vue=0;
 for(const id of anciens)x.absents.delete(id);
 await M.oter(anciens);await sauver();fermerDialogue();projet();notice(p.pages+(p.pages>1?' pages':' page')+' dans cette répétition.')
}

/* ---------- Gestes ---------- */
const actions={
 fermer:fermerDialogue,jouer,vitesse,tester,marquer:()=>ficheZone(''),proposer,reglages,ajouter:ajouts,creer,silences,exporter,ab,envoyer,recouper,essais:listeEssais,
 menu:menuProjet,paquet:id=>{fermerDialogue();return paquet(id)},
 async dupliquer(id){fermerDialogue();const n=await M.dupliquer(id);if(n){notice('Copie créée : « '+n.titre+' ».');if(x)location.hash='studio/'+n.id;else ouvrir('','')}},
 async supprimer(id,b){
  if(b.dataset.sur!=='1'){b.dataset.sur='1';b.textContent='Toucher encore pour tout effacer : pages, sons et essais';return}
  fermerDialogue();if(x?.p.id===id){clearTimeout(minuteur);const v=x;x=null;v.micro?.m?.annuler();clearInterval(v.micro?.horloge);v.lect.fermer();v.aux.fermer()}
  await M.supprimer(id);notice('Répétition supprimée.');if(location.hash==='#studio')ouvrir('','');else location.hash='studio'
 },
 zoom(){x.vue=x.vue>=2.300?1:x.vue>=1.500?2.400:1.600;largeurPages()},
 etendre(_,b){x.haute=!x.haute;$('#st-feuille').classList.toggle('st-haute',x.haute);b.setAttribute('aria-pressed',x.haute);placerRepere();surDefile()},
 ici:poserIci,
 'onde-plus':()=>zoomer(C.cran(x.zoom,1,x.p.duree)),
 'onde-moins':()=>zoomer(C.cran(x.zoom,-1,x.p.duree)),
 // Cadrer le passage (ou la coupe choisie) ; une seconde fois, on revoit tout l'enregistrement.
 cadrer(){
  const p=x.p,[a,b]=x.onglet==='couper'?x.sel||[p.debut,p.fin??p.duree]:[p.a,p.b],c=C.cadrer(p.duree,a,b),deja=Math.abs(c.zoom-x.zoom)<.010&&Math.abs(c.debut-x.gauche)<vu()*.020;
  x.zoom=deja?1:c.zoom;x.gauche=deja?0:c.debut;x.libre=!deja;cadre();placer();dessiner();affiner()
 },
 nuit(_,b){x.p.nuit=!x.p.nuit;$('#st-feuille').classList.toggle('st-nuit',x.p.nuit);b.setAttribute('aria-pressed',x.p.nuit);sauverBientot()},
 boucle(){x.boucle=!x.boucle;if(!x.boucle)x.repons=false;reglerLecteur();majPastilles()},
 repons(){x.repons=!x.repons;if(x.repons)x.boucle=true;reglerLecteur();majPastilles();if(x.repons)notice('Écoute, puis à toi : après chaque passage, un silence de la même durée pour le redire.')},
 zone:id=>id===x.p.zoneActive?ficheZone(id):activer(id),
 idee:n=>{$('#st-z-nom').value=n},
 'zone-ok':validerZone,
 'zone-oter'(id){C.oterZone(x.p,id);fermerDialogue();activer('');sauver()},
 'zone-libre'(){fermerDialogue();activer('')},
 annuler:()=>remonter(x.histo.annuler()),retablir:()=>remonter(x.histo.retablir()),
 async resultat(){if(x.lect.joue())return x.lect.pause();reglerLecteur();await x.lect.jouer(C.suite(C.montage(x.p),x.lect.ms())===null?x.p.debut:undefined)},
 couper(){if(!x.sel)return;x.p.coupes=[...x.p.coupes,x.sel];x.sel=null;noterMontage()},
 recoller(i){const l=C.coupes(x.p.duree,x.p.coupes);l.splice(Number(i),1);x.p.coupes=l;noterMontage()},
 rogner(k){if(k==='d')x.p.debut=0;else x.p.fin=null;noterMontage()},
 async 'ecouter-coupe'(i){const [a]=C.coupes(x.p.duree,x.p.coupes)[Number(i)];reglerLecteur();await x.lect.jouer(Math.max(x.p.debut,a-2500))},
 aux:id=>jouerAux(id),ref:()=>reference(true),
 'oter-essai':async(_,b)=>{
  if(b.dataset.sur!=='1'){b.dataset.sur='1';b.lastElementChild.textContent='Effacer ?';return}
  const v=duVocal(x.essai);if(!v)return;x.aux.pause();x.auxId='';x.p.essais=x.p.essais.filter(u=>u!==v);x.essai='';await M.oter([v.fichier.id]);await sauver();projet()
 },
 essai(id){x.essai=id;fermerDialogue();projet()},
 'recoupe-ecouter':async()=>{const [v,d,f]=lireRecoupe();if(x.auxId!==v.id){x.aux.charger(await M.fichier(v.fichier.id));x.auxId=v.id}x.aux.regler({segs:[[d,f]],vitesse:1});await x.aux.jouer(d)},
 'recoupe-ok':async()=>{const [v,d,f]=lireRecoupe();x.aux.pause();v.debut=d;v.fin=f>=v.duree?null:f;await sauver();fermerDialogue();projet()},
 etat:async id=>{const r=duVocal(id);r.etat=C.etatSuivant(r.etat);await sauver();projet()},
 voir(id){const r=duVocal(id),p=x.p;if(C.zone(p,r.zone)){p.zoneActive=r.zone;const z=C.zone(p,r.zone);p.a=z.a;p.b=z.b;x.boucle=true}const z=C.zone(p,r.zone),n=r.page||z?.page;if(n&&p.pages)x.aVoir={page:C.borne(n,1,p.pages),ligne:z?.page===n?z.ligne??p.ligne:.300};location.hash='studio/'+p.id},
 'retour-menu':ficheRetour,
 'retour-ok':async id=>{const r=duVocal(id);r.de=C.texte($('#st-v-de').value,40)||'Djeuwrign';r.zone=C.zone(x.p,$('#st-v-zone').value)?$('#st-v-zone').value:'';r.page=x.p.pages?C.borne(Number($('#st-v-page')?.value)||0,0,x.p.pages):0;r.note=C.texte($('#st-v-note').value,240);await sauver();fermerDialogue();projet()},
 'retour-oter':async id=>{const r=duVocal(id);x.aux.pause();x.auxId='';x.p.retours=x.p.retours.filter(u=>u!==r);await M.oter([r.fichier.id]);await sauver();fermerDialogue();projet()},
 'epingle-ok':validerEpingle,
 'epingle-non'(){aPoser.shift();fermerDialogue();if(aPoser.length)epingler();else S.viderRecus()},
 vers(id){location.hash='studio/'+id+'/retours'},
 async 'vers-neuf'(){const f=aPoser[0];aPoser=[];S.viderRecus();notice('Écoute du son…');brouillon={titre:'',kourel:'',pages:[],audio:await lireSon(f)};location.hash='studio/nouveau'},
 'recus-non'(){aPoser=[];S.viderRecus();location.hash='studio'},
 async nommer(){const p=x.p;p.titre=C.texte($('#st-titre').value,90)||p.titre;p.kourel=C.texte($('#st-kourel').value,60);await sauver();fermerDialogue();projet()}
};
const fichiers={
 'pages-neuf':async l=>{garderSaisie();brouillon.pages=await lirePages(l);nouveau()},
 'audio-neuf':async l=>{garderSaisie();notice('Écoute de l’enregistrement…');brouillon.audio=await lireSon(l[0]);nouveau()},
 pages:l=>changerPages(l,false),'pages-remplace':l=>changerPages(l,true),
 audio:async l=>{fermerDialogue();notice('Écoute de l’enregistrement…');await changerSon(l[0])},
 vocal:async l=>{fermerDialogue();aPoser=[...l].slice(0,5);if(x.onglet==='retours')epingler();else location.hash='studio/'+x.p.id+'/retours'},
 paquet:l=>ouvrirPaquet(l[0])
};
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-st]');if(!b||!b.closest('#st,#st-dialogue'))return;
 const [k,...v]=b.dataset.st.split(':');
 Promise.resolve().then(()=>actions[k]?.(v.join(':'),b)).catch(erreur)
});
document.addEventListener('change',ev=>{
 const i=ev.target;
 if(i.dataset?.reglage&&x){x.p[i.dataset.reglage]=i.checked;sauverBientot();return}
 if(i.id==='st-rd'||i.id==='st-rf'){lireRecoupe();return}
 if(!i.dataset?.fichier||!i.files?.length)return;
 const l=[...i.files];i.value='';
 Promise.resolve().then(()=>fichiers[i.dataset.fichier](l)).catch(erreur)
});
document.addEventListener('input',ev=>{if(ev.target.id==='st-rd'||ev.target.id==='st-rf')lireRecoupe()});
addEventListener('resize',()=>{if(!x)return;if($('#st-onde')){cadre();placer();dessiner()}if($('#st-vue'))largeurPages()});
/* Un vocal partagé vers TURÂTH : à l'ouverture, ou pendant que l'application est déjà là. */
if(S.natif()){S.surEvenement(o=>{if(o.event==='recu')prendreRecus().catch(erreur)});setTimeout(()=>prendreRecus().catch(()=>{}),900)}

async function cherche(mots){
 const q=C.plier(mots),a=[];
 if(q)for(const p of await M.liste())if(C.plier(p.titre+' '+p.kourel).includes(q))a.push(utility('studio/'+p.id,'live',p.titre,'Répétition'+(C.resume(p)?' · '+C.resume(p):'')));
 return [['Studio de répétition',a]]
}
inscrire('studio',{nom:'Studio de répétition',onglet:'patrimoine',page,mount,cherche,garde:M.garde});
return {page,mount}
})(ajouter);
