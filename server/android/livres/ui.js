/* Mes livres et khassaïdes : l'étagère, l'ajout, la lecture. Tout se passe sur l'appareil. */
const Livres=(()=>{
  'use strict';
  const C=LivresCoeur,F=LivresFormats,M=LivresMagasin,REPRIS='turath.livres.repris',BLOC=40,PDF_MAX=300*1024*1024;
  let fiches=null,lecture=null,projet=null,demande=null,tour=0,minuterie=0,urls=[],colle='';  // colle : le texte collé, gardé jusqu'à ce qu'il soit sur l'étagère
  const pause=ms=>new Promise(ok=>setTimeout(ok,ms)),pluriel=(n,s,p=s+'s')=>`${n.toLocaleString('fr-FR')} ${n>1?p:s}`;
  async function charger(){if(!fiches)fiches=new Map((await M.fiches()).map(f=>[f.id,f]));return fiches}
  const triees=()=>[...fiches.values()].sort((a,b)=>(b.ouvert||b.ajout)-(a.ouvert||a.ajout));
  const avance=f=>f.n>1?Math.round((f.place||0)/(f.n-1)*100):f.ouvert?100:0;
  const lien=(b)=>{const u=URL.createObjectURL(b);urls.push(u);return u};
  const bouton=(faire,image,texte,css='')=>`<button type="button" class="${css}" data-lr="${faire}">${icon(image,20)}<span>${texte}</span></button>`;
  const rond=(faire,image,nom)=>`<button type="button" class="lr-rond" data-lr="${faire}" aria-label="${nom}">${icon(image,22)}</button>`;
  /* Le patrimoine et les livres personnels partagent le même espace. */
  function onglets(ici){
    const l=[['patrimoine','arche','Patrimoine'],['oeuvres','audio','Œuvres'],['qasaid','qasaid','Qaṣâ’id'],['studio','live','Studio'],['dollu','read','Dollu'],['livres','library',present('oeuvres')?'Fichiers':'Mes livres']].filter(([c])=>present(c)&&(!Famille.on()||Famille.allowed('#'+c)));  // le mode familial ne montre que ce qu'il ouvre
    // Trop étroit pour une seule ligne (petit téléphone, affichage agrandi) : deux rangées égales, plutôt qu'un onglet tout seul.
    requestAnimationFrame(()=>{const b=$('.lr-onglets');if(b&&b.lastElementChild.offsetTop>b.firstElementChild.offsetTop)b.classList.add('lr-rangs')});
    return l.length<2?'':`<nav class="lr-onglets" aria-label="Espace Livres">${l.map(([c,i,t])=>`<a href="#${c}"${c===ici?' aria-current="page"':''}>${icon(i,19)} ${t}</a>`).join('')}</nav>`;
  }
  const couverture=f=>`<span class="lr-couv lr-c${C.teinte(f.titre)}${f.vignette?' lr-image':''}">${f.vignette?`<img alt="" data-vignette="${e(f.id)}">`:`${seal}<b dir="auto">${e(f.arabe||f.titre)}</b>`}${f.favori?`<i>${icon('saved',15)}</i>`:''}</span>`;
  const vignettes=zone=>{for(const x of zone.querySelectorAll('[data-vignette]')){const v=fiches.get(x.dataset.vignette)?.vignette;if(v)x.src=lien(new Blob([v.octets],{type:v.type}))}};
  const etat=f=>f.absent?'Fichier à rajouter':avance(f)>=100?'Lu jusqu’au bout':f.place?`${avance(f)} %`:f.type==='texte'?pluriel(f.n,'passage'):pluriel(f.n,'page');
  const voies=()=>`<div class="lr-voies">
      <label class="lr-voie"><input type="file" id="lr-fichier" accept=".pdf,.docx,.odt,.epub,.txt,.html,application/pdf,text/plain"><span class="t-disc">${icon('pdf',25)}</span><span><strong>Choisir un fichier</strong><small>PDF, Word, EPUB ou texte</small></span></label>
      <button type="button" class="lr-voie" data-lr="coller"><span class="t-disc">${icon('coller',25)}</span><span><strong>Coller un texte</strong><small>Reçu par message, ou copié d’un site</small></span></button>
      <label class="lr-voie"><input type="file" id="lr-photos" accept="image/*" multiple><span class="t-disc">${icon('photo',25)}</span><span><strong>Photos de pages</strong><small>Un livret photographié, page après page</small></span></label></div>`;

  /* ---- Les écrans ---- */
  function page(id){
    if(id==='ajouter')return `<section class="t-page lr"><a class="lr-retour" href="#livres">${icon('back',18)} Mes livres</a><h1>Ajouter un livre</h1>
      <div id="lr-choix">${demande?`<p class="lr-demande">${icon('library',22)}<span><strong>${e(demande.titre)}</strong>${demande.auteur?` · ${e(demande.auteur)}`:''}<small>Ce texte n’est pas encore sur ton appareil. Ajoute-le ici : TURÂTH le retrouvera ensuite tout seul.</small></span></p>`:''}${voies()}<p class="lr-pied">Le livre reste sur ton appareil. TURÂTH ne l’envoie nulle part.</p></div>
      <div id="lr-projet"></div></section>`;
    if(id)return `<section class="lr lr-lecture" id="lr-lecture" aria-busy="true"><p class="lr-attente">Ouverture du livre…</p></section>`;
    return `<section class="t-page lr"><div class="lr-tete"><h1>${present('oeuvres')?'Mes fichiers':'Mes livres'}</h1><a class="lr-ajouter" href="#livres/ajouter">${icon('plus',20)} Ajouter</a></div>${onglets('livres')}<div id="lr-etagere"><p class="lr-attente">Ouverture de l’étagère…</p></div></section>`;
  }
  function etagere(){
    const zone=$('#lr-etagere');if(!zone)return;
    const l=triees();
    if(!l.length){
      // Le premier livre s'ajoute ici même, sans changer d'écran.
      zone.innerHTML=`<div id="lr-choix"><div class="lr-vide">${icon('library',46)}<h2>Tes khassaïdes, tes livres, à portée de main</h2><p>Ajoute un premier texte. Tu pourras le lire, y poser des signets et des notes, lui joindre une récitation.</p></div>${voies()}</div><div id="lr-projet"></div>`;
      return;
    }
    const der=l.find(f=>f.ouvert&&f.place&&avance(f)<100&&!f.absent);
    zone.innerHTML=`${der?`<a class="lr-reprise" href="#livres/${der.id}">${couverture(der)}<span><small class="t-kicker">Reprendre</small><strong dir="auto">${e(der.titre)}</strong>${der.auteur?`<small>${e(der.auteur)}</small>`:''}<progress max="100" value="${avance(der)}">${avance(der)} %</progress></span>${icon('play',26)}</a>`:''}
      ${l.length>8?`<label class="t-search">${icon('search')}<input type="search" id="lr-filtre" dir="auto" maxlength="120" placeholder="Titre ou auteur" aria-label="Chercher un livre"></label>`:''}
      <ul class="lr-etagere">${l.map(f=>`<li data-nom="${e(C.plier(f.titre+' '+f.auteur+' '+(f.arabe||'')))}"><a href="#livres/${f.id}">${couverture(f)}<strong dir="auto">${e(f.titre)}</strong><small>${e(etat(f))}</small></a></li>`).join('')}</ul>
      <p class="lr-aucun" hidden>Aucun livre ne porte ce nom.</p>`;
    vignettes(zone);
  }

  /* ---- Ajouter ---- */
  const octets=b=>b.arrayBuffer();
  async function miniature(source,l,h){
    const k=Math.min(1,260/l),c=document.createElement('canvas');c.width=Math.round(l*k);c.height=Math.round(h*k);
    c.getContext('2d').drawImage(source,0,0,c.width,c.height);
    const b=await new Promise(ok=>c.toBlob(ok,'image/webp',.8));
    return b?{type:b.type,octets:await octets(b)}:null;
  }
  async function depuisPdf(fichier){
    if(fichier.size>PDF_MAX)throw Error('Ce PDF dépasse 300 Mo. Ouvre-le plutôt avec « Ouvrir un PDF ».');
    // Une copie complète : le lien donné par Android ne dure pas.
    const o=await octets(fichier),p=await LivresPlanches.pdf(new Blob([o]));
    try{
      const c=document.createElement('canvas');await p.peindre(0,c,260);
      return {type:'pdf',n:p.n,titre:p.titre||'',auteur:p.auteur||'',vignette:await miniature(c,c.width,c.height),fichiers:{pdf:[{octets:o,type:'application/pdf'}]},empreinte:await hacher(o)};
    }finally{p.fermer()}
  }
  const hacher=async o=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',o))].map(x=>x.toString(16).padStart(2,'0')).join('');
  async function depuisPhotos(l,dire){
    const pages=[],noms=[...l].sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}));let vignette=null,somme='';
    if(noms.length>400)throw Error('Ajoute 400 photos au plus à la fois.');
    for(const [i,f] of noms.entries()){
      dire(`Page ${i+1} sur ${noms.length}…`);
      const x=await createImageBitmap(f,{imageOrientation:'from-image'}).catch(()=>{throw Error(`« ${f.name} » n’est pas une image lisible ici.`)}),k=Math.min(1,2200/Math.max(x.width,x.height)),c=document.createElement('canvas');
      c.width=Math.round(x.width*k);c.height=Math.round(x.height*k);c.getContext('2d').drawImage(x,0,0,c.width,c.height);x.close();
      if(!i)vignette=await miniature(c,c.width,c.height);
      const b=await new Promise(ok=>c.toBlob(ok,'image/webp',.84)),o=await octets(b);
      pages.push({octets:o,type:b.type,l:c.width,h:c.height});somme+=await hacher(o);c.width=0;
    }
    return {type:'photos',n:pages.length,titre:'',auteur:'',vignette,tailles:pages.map(p=>[p.l,p.h]),fichiers:{page:pages},empreinte:await Sauvegarde.empreinte(somme)};
  }
  async function preparer(lire){
    const zone=$('#lr-projet'),moi=++tour,dire=m=>{if(moi===tour&&zone.isConnected)zone.innerHTML=`<p class="lr-attente" role="status">${e(m)}</p>`};
    projet=null;dire('Lecture du fichier…');await pause(30);
    try{
      const p=await lire(dire);
      if(moi!==tour||!zone.isConnected)return;
      projet=p;
      if(demande){p.titre=demande.titre;p.auteur=demande.auteur||p.auteur;p.arabe=demande.arabe||''}
      const deja=[...(await charger()).values()].find(f=>f.empreinte===p.empreinte&&!f.absent);
      if(deja){projet=null;colle='';zone.innerHTML=`<p class="lr-demande">${icon('coche',22)}<span><strong>${e(deja.titre)}</strong><small>Ce livre est déjà sur ton étagère.</small></span></p><p><a class="t-go" href="#livres/${deja.id}">Ouvrir</a></p>`;return}
      $('#lr-choix').hidden=true;proposer();
    }catch(err){if(moi===tour&&zone.isConnected)zone.innerHTML=`<p class="lr-erreur" role="alert">${e(err.message)}</p>`}
  }
  const decoupe=async(p,mode)=>{const r=C.decouper(p.texte,mode);p.passages=r.passages;p.mode=r.mode;p.n=r.passages.length;p.empreinte=await Sauvegarde.empreinte(JSON.stringify(r.passages))};
  function proposer(){
    const p=projet,zone=$('#lr-projet');
    const extrait=p.type==='texte'?`<label class="lr-champ"><span>Mise en page</span><select id="lr-mode">${Object.entries(C.MODES).map(([k,t])=>`<option value="${k}"${k===p.mode?' selected':''}>${t}</option>`).join('')}</select></label>
      <div class="lr-apercu" id="lr-apercu">${apercu(p.passages)}</div>`:'';
    zone.innerHTML=`<form id="lr-fiche" class="lr-fiche"><div class="lr-deux"><span class="lr-couv lr-c${C.teinte(p.titre)}${p.vignette?' lr-image':''}">${p.vignette?'<img alt="" id="lr-mini">':`${seal}<b dir="auto">${e(p.arabe||p.titre||'Titre')}</b>`}</span>
      <div><label class="lr-champ"><span>Titre</span><input name="titre" dir="auto" required maxlength="160" value="${e(p.titre)}" autocomplete="off"></label>
      <label class="lr-champ"><span>Auteur, si tu le connais</span><input name="auteur" dir="auto" maxlength="160" value="${e(p.auteur)}" autocomplete="off"></label></div></div>
      <p class="lr-resume" id="lr-resume">${p.type==='texte'?e(C.resume(p.passages)):pluriel(p.n,'page')}</p>${extrait}
      <div class="t-control"><button type="submit" class="primary">${icon('coche',19)} Ajouter à mes livres</button><button type="button" data-lr="autre">Annuler</button></div></form>`;
    if(p.vignette)$('#lr-mini').src=lien(new Blob([p.vignette.octets],{type:p.vignette.type}));
    if(!p.titre)$('#lr-fiche [name=titre]').focus();
    zone.scrollIntoView({block:'start'});
  }
  const apercu=l=>l.slice(0,3).map(x=>passageHtml(x,-1)).join('')+(l.length>3?`<p class="lr-suite">… et ${pluriel(l.length-3,'autre passage','autres passages')}</p>`:'');
  function coller(){
    $('#lr-choix').hidden=true;
    $('#lr-projet').innerHTML=`<form id="lr-coller" class="lr-fiche"><label class="lr-champ"><span>Le texte</span><textarea name="texte" dir="auto" required rows="11" placeholder="Colle ici. TURÂTH reconnaît tout seul l’arabe, la phonétique et la traduction."></textarea></label>
      <div class="t-control"><button type="submit" class="primary">Continuer ${icon('arrow',18)}</button><button type="button" data-lr="autre">Annuler</button></div></form>`;
    const z=$('#lr-coller textarea');z.value=colle;z.focus();
  }
  async function enregistrer(form){
    const p=projet;if(!p)return;
    const titre=form.titre.value.trim(),auteur=form.auteur.value.trim();if(!titre)return form.titre.reportValidity();
    const manque=[...fiches.values()].find(f=>f.absent&&f.empreinte===p.empreinte),id=manque?.id||crypto.randomUUID();
    const f={...(manque||{signets:[],notes:{},place:0,favori:false,ajout:Date.now()}),id,titre,auteur,type:p.type,n:p.n,empreinte:p.empreinte};
    delete f.absent;
    if(p.arabe)f.arabe=p.arabe;if(p.vignette)f.vignette=p.vignette;if(p.tailles)f.tailles=p.tailles;
    await M.ajouter(f,p.type==='texte'?p.passages:null,p.fichiers);
    navigator.storage?.persist?.().catch(()=>{});
    fiches.set(id,f);projet=null;demande=null;colle='';const ici='#livres/'+id;if(range())ouverte=ici;location.replace(ici);
  }

  /* ---- Lire ---- */
  function passageHtml(p,i){
    const r=Reglages.etat(),f=i<0?null:lecture.f;
    if(p[3]===2)return `<h2 class="lr-titre" data-i="${i}" dir="auto">${e(p[0])}</h2>`;
    const ar=C.arabe(p[0]),note=f?.notes[i];
    return `<article class="lr-p${ar?' lr-ar':''}${p[3]===1?' lr-refrain':''}${f?.signets.includes(i)?' lr-marque':''}" data-i="${i}">${f?`<button type="button" class="lr-num" data-lr="passage" aria-label="Passage ${lecture.rang[i]}, signet et note">${lecture.rang[i]}</button>`:''}
      <p class="lr-x"${ar?' lang="ar" dir="rtl"':' dir="auto"'}>${p[0].split('\n').map(x=>`<span>${e(x)}</span>`).join(' ')}</p>${p[1]&&r.phonetic?`<p class="lr-ph" dir="auto">${e(p[1])}</p>`:''}${p[2]&&r.translation?`<p class="lr-tr" dir="auto">${e(p[2])}</p>`:''}${note?`<p class="lr-note" dir="auto">${icon('notes',16)}<span>${e(note)}</span></p>`:''}</article>`;
  }
  const seul=oui=>document.body.classList.toggle('lr-seul',oui);
  function quitter(){
    // Un livre encore en train de s'ouvrir est abandonné : sa suite ne doit plus rien toucher.
    const x=lecture;lecture=null;tour++;clearTimeout(minuterie);seul(false);
    for(const u of urls.splice(0))URL.revokeObjectURL(u);
    if(!x)return;
    x.fin?.();x.audio?.pause();x.oeil?.disconnect();x.planches?.fermer();
    if(x.change)M.garder(x.f).catch(()=>{});
  }
  async function ouvrir(id,rang){
    const moi=++tour,zone=$('#lr-lecture');
    const f=(await charger()).get(id);
    if(moi!==tour||!zone.isConnected)return;
    zone.removeAttribute('aria-busy');
    if(!f){zone.innerHTML=`<div class="t-page"><p class="lr-erreur">Ce livre n’est plus sur cet appareil.</p><p><a class="t-go" href="#livres">Mes livres</a></p></div>`;return}
    if(f.absent){rajouter(f);return}
    lecture={f,rang:[],change:false};f.ouvert=Date.now();lecture.change=true;
    seul(true);
    zone.innerHTML=`<header class="lr-barre"><a class="lr-rond" href="#livres" aria-label="Retour à mes livres">${icon('back',22)}</a><div><strong dir="auto">${e(f.titre)}</strong><small id="lr-ou"></small></div>
      ${f.type==='texte'?rond('chercher','search','Chercher dans ce livre'):''}${f.type==='texte'?rond('texte','texte','Taille du texte'):rond('reduire','moins','Réduire')+rond('agrandir','plus','Agrandir')}${rond('livre','more','Ce livre')}<progress id="lr-avance" max="100" value="0" aria-label="Avancée"></progress></header>
      <div id="lr-corps"></div><div id="lr-audio"></div><dialog id="lr-feuille" class="lr-feuille"></dialog>`;
    const aller=Number.isInteger(rang)&&rang>0?rang-1:f.place||0;
    if(f.type==='texte'){lecture.l=await M.texte(id)||[];if(moi!==tour)return;texte(aller)}else await planches(aller,moi);
    if(moi!==tour||!lecture)return;
    if(f.audio)audio();
    suivre();
  }
  /* Un long livre se remplit par blocs, à l'approche : la hauteur des autres est estimée. */
  function texte(place){
    const {l}=lecture,corps=$('#lr-corps');let n=0;
    lecture.rang=l.map(p=>p[3]===2?0:++n);
    corps.className='lr-texte'+(n>1&&l.filter(p=>C.arabe(p[0])).length<l.length*.3&&l.reduce((s,p)=>s+p[0].length,0)/l.length>140?' lr-prose':'');
    const nb=Math.ceil(l.length/BLOC);
    corps.innerHTML=Array.from({length:nb},(_,k)=>`<div class="lr-bloc" data-k="${k}"></div>`).join('')+`<footer class="lr-fin">${icon('star',26)}<p>Fin du livre</p><a class="t-inline" href="#livres">Retour à mes livres</a></footer>`;
    const moyenne=()=>{const p=[...corps.querySelectorAll('.lr-plein')];return p.length?p.reduce((s,b)=>s+b.offsetHeight,0)/p.length:BLOC*150};
    const remplir=b=>{if(b.classList.contains('lr-plein'))return;const k=+b.dataset.k;b.innerHTML=l.slice(k*BLOC,(k+1)*BLOC).map((p,j)=>passageHtml(p,k*BLOC+j)).join('');b.classList.add('lr-plein');b.style.removeProperty('min-height')};
    lecture.remplir=i=>{const k=Math.floor(i/BLOC);for(const j of [k-1,k,k+1])if(corps.children[j]?.dataset.k)remplir(corps.children[j]);const h=moyenne();for(const b of corps.querySelectorAll('.lr-bloc:not(.lr-plein)'))b.style.minHeight=h+'px'};
    lecture.refaire=()=>{const i=lecture.f.place||0;for(const b of corps.querySelectorAll('.lr-plein')){const k=+b.dataset.k;b.innerHTML=l.slice(k*BLOC,(k+1)*BLOC).map((p,j)=>passageHtml(p,k*BLOC+j)).join('')}viser(i)};
    lecture.oeil=new IntersectionObserver(v=>{for(const x of v)if(x.isIntersecting)remplir(x.target)},{rootMargin:'1400px 0px'});
    for(const b of corps.querySelectorAll('.lr-bloc'))lecture.oeil.observe(b);
    viser(Math.min(place,l.length-1),false);
  }
  const cible=i=>$(`#lr-corps [data-i="${i}"]`);
  function viser(i,eclat=false){
    lecture.remplir?.(i);const x=cible(i);if(!x)return;
    if(i===0)scrollTo(0,0);else x.scrollIntoView({block:'start'});
    lecture.f.place=i;
    if(eclat){x.classList.add('lr-eclat');setTimeout(()=>x.classList.remove('lr-eclat'),1800)}
  }
  async function planches(place,moi){
    const {f}=lecture,corps=$('#lr-corps');corps.className='lr-planches';corps.innerHTML='<p class="lr-attente" role="status">Ouverture des pages…</p>';
    let p;
    try{
      if(f.type==='pdf'){const b=await M.fichier(f.id,'pdf');if(!b)throw Error('Le fichier de ce livre a disparu de l’appareil. Supprime-le, puis ajoute-le à nouveau.');p=await LivresPlanches.pdf(b)}
      else p=LivresPlanches.photos(f.n,f.tailles||[],n=>M.fichier(f.id,'page',n));
    }catch(err){if(moi===tour)corps.innerHTML=`<p class="lr-erreur" role="alert">${e(err.message)}</p>`;return}
    if(moi!==tour||!lecture){p.fermer();return}
    lecture.planches=p;lecture.zoom=1;lecture.rang=Array.from({length:p.n},(_,i)=>i+1);
    corps.innerHTML=`<div class="lr-pages">${lecture.rang.map((n,i)=>`<figure class="lr-page${f.signets.includes(i)?' lr-marque':''}" data-i="${i}"><canvas></canvas><button type="button" class="lr-num" data-lr="passage" aria-label="Page ${n}, signet et note">${n}</button></figure>`).join('')}</div>`;
    const cadre=corps.firstElementChild,mesurer=()=>{cadre.style.width=Math.round(Math.min(corps.clientWidth,980)*lecture.zoom)+'px'};
    const formes=[...cadre.children];
    for(const [i,x] of formes.entries()){const [a,b]=p.taille(i);x.style.aspectRatio=`${a} / ${b}`}
    mesurer();
    const peindre=async x=>{const c=x.firstElementChild,l=Math.round(x.clientWidth*Math.min(2,devicePixelRatio||1));if(c.dataset.l===String(l))return;c.dataset.l=l;try{const t=await p.peindre(+x.dataset.i,c,l);if(t)x.style.aspectRatio=`${t[0]} / ${t[1]}`}catch(err){if(err?.name!=='RenderingCancelledException')delete c.dataset.l}};
    const effacer=x=>{const c=x.firstElementChild;if(c.dataset.l){delete c.dataset.l;p.arreter(+x.dataset.i);c.width=c.height=0}};
    lecture.oeil=new IntersectionObserver(v=>{for(const x of v)(x.isIntersecting?peindre:effacer)(x.target)},{rootMargin:'1300px 0px'});
    for(const x of formes)lecture.oeil.observe(x);
    lecture.zoomer=k=>{const i=lecture.f.place||0;lecture.zoom=Math.max(1,Math.min(4,k));mesurer();corps.scrollLeft=(cadre.clientWidth-corps.clientWidth)/2;for(const x of formes)if(x.firstElementChild.dataset.l)peindre(x);viser(i)};
    viser(Math.min(place,p.n-1),false);
  }
  /* La place se lit à l'écran : le premier passage sous la barre. */
  function suivre(){
    let prevu=0;
    const noter=()=>{
      prevu=0;if(!lecture)return;
      const {f}=lecture,bas=innerHeight+scrollY>=document.documentElement.scrollHeight-60,x=bas?null:document.elementsFromPoint(innerWidth/2,Math.min(150,innerHeight/3)).map(y=>y.closest('#lr-corps [data-i]')).find(Boolean),i=bas?f.n-1:x?+x.dataset.i:f.place||0,pc=f.n>1?Math.round(i/(f.n-1)*100):100;
      $('#lr-avance').value=pc;$('#lr-ou').textContent=f.type==='texte'?`${f.auteur?f.auteur+' · ':''}${pc} %`:`Page ${i+1} sur ${f.n}`;
      if(i!==f.place){f.place=i;lecture.change=true;clearTimeout(minuterie);minuterie=setTimeout(()=>{if(lecture?.f===f){lecture.change=false;M.garder(f).catch(()=>{})}},900)}
    };
    const defile=()=>{prevu=prevu||requestAnimationFrame(noter)};
    addEventListener('scroll',defile,{passive:true});lecture.fin=()=>removeEventListener('scroll',defile);noter();
  }
  function audio(){
    const {f}=lecture,zone=$('#lr-audio');
    zone.innerHTML=`<div class="lr-son"><button type="button" class="lr-jouer" data-lr="jouer" aria-label="Écouter">${icon('play',24)}</button>${rond('recul','recul','Reculer de dix secondes')}<label><span class="lr-cache">Position</span><input type="range" min="0" max="1000" value="0" id="lr-temps"></label><small id="lr-duree">0:00</small><button type="button" class="lr-vitesse" data-lr="vitesse" aria-label="Vitesse">1×</button></div>`;
    const a=lecture.audio=new Audio(),mn=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;a.preload='metadata';
    M.fichier(f.id,'audio').then(b=>{if(b&&lecture?.audio===a)a.src=lien(b)});
    const montrer=()=>{const d=a.duration;if(!Number.isFinite(d))return;const t=$('#lr-temps');if(t&&document.activeElement!==t)t.value=Math.round(a.currentTime/d*1000);if($('#lr-duree'))$('#lr-duree').textContent=mn(d-a.currentTime)};
    a.ontimeupdate=a.onloadedmetadata=montrer;
    a.onplay=a.onpause=()=>{const b=$('.lr-jouer');if(b){b.innerHTML=icon(a.paused?'play':'pause',24);b.setAttribute('aria-label',a.paused?'Écouter':'Pause')}};
    a.onerror=()=>notice('Cet enregistrement ne peut pas être lu ici.');
  }

  /* ---- Les feuilles qui montent du bas ---- */
  function feuille(html){const d=$('#lr-feuille');d.innerHTML=`<button type="button" class="lr-fermer" data-lr="fermer" aria-label="Fermer">${icon('close',20)}</button>${html}`;d.onclose=()=>{refermee();pasF.rendre()};if(!d.open){d.showModal();pasF.prendre()}return d}
  const fermer=()=>$('#lr-feuille')?.close();
  // La touche Retour ferme la feuille, sans quitter l'écran.
  const pasF=pasDeFeuille('livres',{get open(){return !!$('#lr-feuille')?.open},close(){fermer()}});
  const court=(p,n=110)=>{const t=p[0].replace('\n',' … ');return t.length>n?t.slice(0,n).trimEnd()+'…':t};
  function surPassage(i){
    const {f}=lecture,p=lecture.l?.[i],m=f.signets.includes(i);lecture.choisi=i;
    feuille(`<h2>${p?'Passage':'Page'} ${lecture.rang[i]}</h2>${p?`<p class="lr-court" dir="auto">${e(court(p))}</p>`:''}
      <div class="lr-actes">${bouton('signet','saved',m?'Retirer le signet':'Signet',m?'lr-actif':'')}${bouton('noter','notes',f.notes[i]?'Ma note':'Note')}${p?bouton('copier','copier','Copier')+bouton('envoyer','partager','Envoyer'):''}</div><div id="lr-ecrire"></div>`);
  }
  const partage=p=>[p[0].replace('\n',' *** '),p[1],p[2]].filter(Boolean).join('\n')+`\n\n${lecture.f.titre}${lecture.f.auteur?' · '+lecture.f.auteur:''}`;
  function noter(){
    const i=lecture.choisi,avant=lecture.f.notes[i]||'';
    $('#lr-ecrire').innerHTML=`<form id="lr-note"><textarea dir="auto" maxlength="4000" rows="5" aria-label="Ma note" placeholder="Ce que tu veux retenir ici">${e(lecture.f.notes[i]||'')}</textarea><div class="t-control"><button type="submit" class="primary">Garder</button>${lecture.f.notes[i]?'<button type="button" data-lr="effacer">Effacer la note</button>':''}</div></form>`;
    const t=$('#lr-note textarea');t.focus();t.setSelectionRange(t.value.length,t.value.length);
    // Ce qui s'écrit rejoint la fiche tout de suite. Un champ vidé n'efface rien : « Garder » ou « Effacer la note » le font.
    t.oninput=()=>{const v=t.value.trim()||avant;if(v)lecture.f.notes[i]=v;else delete lecture.f.notes[i];lecture.change=true;lecture.note=v===avant?-1:i};
  }
  // Fermer la feuille, d'un appui à côté ou du bouton Retour, garde la note commencée.
  function refermee(){
    const x=lecture,i=x?.note??-1;if(i<0)return;
    x.note=-1;x.change=false;redessiner(i);M.garder(x.f).then(()=>notice('Note gardée.')).catch(signaler);
  }
  async function garderNote(texte){
    const {f,choisi:i}=lecture;lecture.note=-1;if(texte)f.notes[i]=texte;else delete f.notes[i];
    await M.garder(f);fermer();redessiner(i);notice(texte?'Note gardée.':'Note effacée.');
  }
  function redessiner(i){
    const x=cible(i);if(!x)return;
    if(lecture.l){const d=document.createElement('div');d.innerHTML=passageHtml(lecture.l[i],i);x.replaceWith(d.firstElementChild)}
    else x.classList.toggle('lr-marque',lecture.f.signets.includes(i));
  }
  const ligne=(i,t,s)=>`<button type="button" class="lr-ligne" data-lr="aller:${i}"><span dir="auto">${e(t)}</span><small>${e(s)}</small></button>`;
  function surLivre(){
    const {f,l}=lecture,titres=l?l.map((p,i)=>p[3]===2?[i,p[0]]:0).filter(Boolean):[],rep=[...new Set([...f.signets,...Object.keys(f.notes).map(Number)])].sort((a,b)=>a-b);
    feuille(`<h2 dir="auto">${e(f.titre)}</h2>
      <div class="lr-actes">${bouton('favori','star',f.favori?'Retirer des favoris':'Favori',f.favori?'lr-actif':'')}${l&&present('apprendre')?`<a href="#apprendre/livre/${f.id}">${icon('apprendre',20)}<span>L’apprendre</span></a>`:''}${bouton('modifier','reglages','Titre, récitation')}</div>
      ${rep.length?`<h3>Signets et notes</h3>${rep.map(i=>ligne(i,f.notes[i]||(l?court(l[i],70):`Page ${i+1}`),l?`Passage ${lecture.rang[i]||''}`:`Page ${i+1}`)).join('')}`:''}
      ${titres.length?`<h3>Sommaire</h3>${titres.slice(0,300).map(([i,t])=>ligne(i,t,`${f.n>1?Math.round(i/(f.n-1)*100):0} %`)).join('')}`:''}
      ${rep.length||titres.length?'':`<p class="lr-pied">Touche ${l?'un passage':'le numéro d’une page'} pour poser un signet ou écrire une note.</p>`}`);
  }
  function modifier(){
    const {f}=lecture;
    feuille(`<h2>Ce livre</h2><form id="lr-changer"><label class="lr-champ"><span>Titre</span><input name="titre" dir="auto" required maxlength="160" value="${e(f.titre)}"></label><label class="lr-champ"><span>Auteur</span><input name="auteur" dir="auto" maxlength="160" value="${e(f.auteur)}"></label><div class="t-control"><button type="submit" class="primary">Garder</button></div></form>
      <h3>Récitation</h3>${f.audio?`<p class="lr-court">${e(f.audio.nom)}</p>${bouton('sans-audio','corbeille','Retirer cette récitation','lr-simple')}`:`<label class="lr-voie"><input type="file" id="lr-son" accept="audio/*"><span class="t-disc">${icon('audio',24)}</span><span><strong>Joindre un enregistrement</strong><small>Pour l’écouter en lisant</small></span></label>`}
      <h3>Supprimer</h3>${bouton('supprimer','corbeille','Supprimer ce livre','lr-simple lr-danger')}<div id="lr-sur"></div>`);
  }
  function reglerTexte(){
    const r=Reglages.etat(),{l}=lecture,b=(k,t)=>`<label class="rg-ligne"><span><strong>${t}</strong></span><input type="checkbox" role="switch" data-lr-vue="${k}"${r[k]?' checked':''}></label>`;
    feuille(`<h2>Le texte</h2><label class="rg-regle"><span>Taille</span><input type="range" min="22" max="56" step="2" value="${r.size}" data-lr-vue="size"></label><label class="rg-regle"><span>Interligne</span><input type="range" min="1.4" max="2.6" step="0.1" value="${r.spacing}" data-lr-vue="spacing"></label>${l.some(p=>p[1])?b('phonetic','Phonétique'):''}${l.some(p=>p[2])?b('translation','Traduction'):''}`);
  }
  function chercherIci(){
    feuille(`<h2>Chercher</h2><label class="t-search">${icon('search')}<input type="search" id="lr-mots" dir="auto" maxlength="120" autocomplete="off" aria-label="Chercher dans ce livre" placeholder="Un mot, avec ou sans voyelles"></label><div id="lr-trouve" aria-live="polite"></div>`);
    $('#lr-mots').focus();
  }
  async function joindre(fichier){
    if(fichier.size>200*1024*1024)throw Error('Cet enregistrement dépasse 200 Mo.');
    if(fichier.type&&!/^(audio|video)\//.test(fichier.type))throw Error('Ce fichier n’est pas un enregistrement.');
    const f=lecture.f;f.audio={nom:fichier.name.slice(0,160)};
    await M.ajouter(f,null,{audio:[{octets:await octets(fichier),type:fichier.type||'audio/mpeg'}]});
    fermer();lecture.audio?.pause();audio();notice('Récitation jointe.');
  }
  /* Une sauvegarde ne contient pas les PDF : la fiche attend son fichier, avec ses notes. */
  function rajouter(f){
    $('#lr-lecture').innerHTML=`<div class="t-page lr"><a class="lr-retour" href="#livres">${icon('back',18)} Mes livres</a><h1 dir="auto">${e(f.titre)}</h1><p class="t-lead">Tes signets et tes notes sont là. Il manque le fichier, qui ne voyage pas dans une sauvegarde.</p>
      <label class="lr-voie"><input type="file" id="lr-rendre" ${f.type==='pdf'?'accept="application/pdf,.pdf"':'accept="image/*" multiple'}><span class="t-disc">${icon(f.type==='pdf'?'pdf':'photo',25)}</span><span><strong>${f.type==='pdf'?'Choisir le PDF':'Choisir les photos'}</strong><small>${pluriel(f.n,'page')}</small></span></label>${bouton('oublier:'+f.id,'corbeille','Retirer de l’étagère','lr-simple lr-danger')}<p id="lr-dire" role="status"></p></div>`;
    lecture=null;
  }
  async function rendreFichier(id,l){
    const f=fiches.get(id),dire=m=>{const x=$('#lr-dire');if(x)x.textContent=m};dire('Lecture du fichier…');
    const p=f.type==='pdf'?await depuisPdf(l[0]):await depuisPhotos(l,dire);
    if(p.n!==f.n&&p.empreinte!==f.empreinte)throw Error(`Ce n’est pas le même livre : il compte ${pluriel(p.n,'page')}, et non ${f.n}.`);
    Object.assign(f,{vignette:p.vignette,tailles:p.tailles,empreinte:p.empreinte});delete f.absent;
    await M.ajouter(f,null,p.fichiers);route();
  }

  /* ---- Reprise des anciens textes, sauvegarde et liens avec le reste ---- */
  const depuisAncien=s=>(s.works||[]).filter(w=>w&&w.status!=='demo'&&!w.archived&&w.passages?.length).map(w=>({titre:String(w.title||'Sans titre'),auteur:String(w.author||''),arabe:String(w.arabicTitle||''),type:'texte',passages:w.passages.map(p=>[String(p.text||''),String(p.phonetic||''),String(p.translation||''),p.refrain?1:0]).filter(p=>p[0]),favori:!!s.favorites?.includes(w.id),place:s.progress?.[w.id]?.index||0}));
  const depuisFonds=l=>l.map(x=>({titre:String(x.meta?.title||'Sans titre'),auteur:String(x.meta?.author||''),type:'texte',passages:C.decouper(String(x.text||''),{plain:'lignes',para:'paragraphes'}[x.mode]||'auto').passages}));
  async function integrer(l){
    await charger();let n=0;
    for(const x of l){
      if(!x||typeof x.titre!=='string'||!['texte','pdf','photos'].includes(x.type))continue;
      const passages=x.type==='texte'?(Array.isArray(x.passages)?x.passages.filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&p[0]).map(p=>[p[0],String(p[1]||''),String(p[2]||''),[0,1,2].includes(p[3])?p[3]:0]):[]):null;
      if(passages&&!passages.length)continue;
      const empreinte=passages?await Sauvegarde.empreinte(JSON.stringify(passages)):String(x.empreinte||''),total=passages?passages.length:Math.max(1,Math.min(20000,Math.trunc(x.n)||1)),deja=[...fiches.values()].find(f=>f.empreinte===empreinte);
      const f=C.reunir(deja||{id:crypto.randomUUID(),titre:x.titre.slice(0,160),auteur:String(x.auteur||'').slice(0,160),type:x.type,n:total,empreinte,ajout:Number(x.ajout)||Date.now(),...(x.arabe?{arabe:String(x.arabe).slice(0,160)}:{}),...(passages||x.fichiers?.page||x.fichiers?.pdf?{}:{absent:true})},x,total,Sauvegarde.noter);
      if(deja)await M.garder(f);else await M.ajouter(f,passages,x.fichiers);
      fiches.set(f.id,f);n++;
    }
    return n;
  }
  /* Les textes ajoutés avec les versions d'avant rejoignent l'étagère, une seule fois. Les anciennes bases restent intactes. */
  async function reprendre(){
    try{if(localStorage.getItem(REPRIS))return}catch{return}
    const l=[];let ancien=null;
    const a=await M.ancienne('turath-library');
    if(a){if(a.objectStoreNames.contains('state'))ancien=await M.attendre(a.transaction('state').objectStore('state').get('turath-v1-snapshot'));a.close()}
    if(!ancien)try{ancien=JSON.parse(localStorage.getItem('turath-v1-snapshot')||'null')}catch{}
    if(ancien?.works){Reglages.reprendre(ancien.settings);l.push(...depuisAncien(ancien))}
    const b=await M.ancienne('turath-fonds-v1');
    if(b){
      try{
        const lire=(n,k)=>M.attendre(b.transaction(n).objectStore(n).get(k));
        for(const x of await M.attendre(b.transaction('books').objectStore('books').getAll())){
          const cle=[x.id,x.rev],v=x.status==='withdrawn'?null:await lire('versions',cle);if(!v)continue;
          const [livre]=depuisFonds([v]),r=await lire('reading',cle),m=b.objectStoreNames.contains('media')?await lire('media',cle):null;
          Object.assign(livre,{place:r?.at||0,signets:r?.marks||[],notes:r?.notes||{}});l.push(livre);
          if(m?.storageRev&&b.objectStoreNames.contains('binary')){
            const blocs=await M.attendre(b.transaction('binary').objectStore('binary').getAll(IDBKeyRange.bound([x.id,m.storageRev,0],[x.id,m.storageRev,Number.MAX_SAFE_INTEGER])));let k=0;
            const prendre=async y=>{const fin=k+Math.ceil(y.bytes/49152),o=await new Blob(blocs.slice(k,fin)).arrayBuffer();k=fin;return {octets:o,type:y.type}},sons=[],feuilles=[];
            for(const y of m.tracks||[])sons.push(await prendre(y));for(const y of m.folios||[])feuilles.push(await prendre(y));
            if(sons.length){livre.fichiers={audio:sons.slice(0,1)};livre.son=m.tracks[0].name||'Récitation'}
            if(feuilles.length)l.push({titre:livre.titre+' (feuillets)',auteur:livre.auteur,type:'photos',n:feuilles.length,empreinte:await Sauvegarde.empreinte(x.id+feuilles.length),fichiers:{page:feuilles}});
          }
        }
      }catch{}
      b.close();
    }
    const n=await integrer(l);
    for(const x of l)if(x.son)for(const f of fiches.values())if(f.titre===x.titre&&!f.audio){f.audio={nom:x.son};await M.garder(f)}
    try{localStorage.setItem(REPRIS,'1')}catch{}
    if(n){notice(`${pluriel(n,'texte')} de la version précédente ${n>1?'ont rejoint':'a rejoint'} « Mes livres ».`);if(['livres','home'].includes(ecran().p))route()}
  }
  const garde={
    async lire(){
      await charger();const l=[];
      for(const f of fiches.values()){const {titre,auteur,arabe,type,n,empreinte,place,favori,signets,notes,ajout}=f;l.push({titre,auteur,...(arabe?{arabe}:{}),type,n,empreinte,place,favori,signets,notes,ajout,...(type==='texte'?{passages:await M.texte(f.id)}:{})})}
      return l.length?{livres:l}:null;
    },
    dire(d){const l=listeDe(d),t=l.filter(x=>x.type==='texte').length,a=l.length-t;return [t&&pluriel(t,'livre en texte','livres en texte'),a&&`${pluriel(a,'livre')} en images, sans ${a>1?'leurs fichiers':'son fichier'}`].filter(Boolean).join(', ')},
    rendre:d=>integrer(listeDe(d))
  };
  const listeDe=d=>Array.isArray(d?.livres)?d.livres:d?.ancien?depuisAncien(d.ancien):Array.isArray(d?.fonds)?depuisFonds(d.fonds):[];
  async function carnet(){
    await charger();const l=triees(),fav=l.filter(f=>f.favori),rep=[];
    for(const f of l)for(const i of [...new Set([...f.signets,...Object.keys(f.notes).map(Number)])].sort((a,b)=>a-b)){
      if(rep.length>=200)break;
      const p=f.type==='texte'?(await M.texte(f.id))?.[i]:null;
      rep.push({lien:`livres/${f.id}/${i+1}`,titre:f.notes[i]||(p?court(p,80):`Page ${i+1}`),sous:`${f.titre} · ${p?'passage':'page'} ${i+1}`,image:f.notes[i]?'notes':'saved'});
    }
    return [{titre:'Livres favoris',lignes:fav.map(f=>({lien:'livres/'+f.id,titre:f.titre,sous:f.auteur,image:'library'}))},{titre:'Dans mes livres',lignes:rep}];
  }
  async function cherche(mots){
    await charger();const l=triees(),p=[];
    if(C.plier(mots).length>2)for(const f of l.slice(0,60)){
      if(p.length>=12)break;if(f.type!=='texte')continue;
      const t=await M.texte(f.id)||[];for(const i of C.chercher(t,mots,4))p.push(utility(`livres/${f.id}/${i+1}`,'notes',court(t[i],90),f.titre));
    }
    return [['Mes livres',l.filter(f=>contient(mots,f.titre,f.auteur,f.arabe||'')).slice(0,8).map(f=>utility('livres/'+f.id,'library',f.titre,f.auteur||etat(f)))],['Dans mes livres',p]];
  }
  /* Une œuvre citée ailleurs dans TURÂTH : on ouvre le livre s'il est là, sinon on aide à l'ajouter. */
  async function oeuvre({titre='',arabe='',auteur=''},sansProposer){
    const f=[...(await charger()).values()].find(x=>[x.titre,x.arabe].some(t=>C.memeTitre(t,titre)||C.memeTitre(t,arabe)));
    if(f){location.hash='livres/'+f.id;return true}
    if(sansProposer)return false;
    demande={titre,arabe,auteur};location.hash='livres/ajouter';return false;
  }
  async function accueil(){
    const zone=$('#t-suite');if(!zone)return;
    const f=(await charger()).size&&triees().find(x=>x.ouvert&&!x.absent);
    if(!f||!zone.isConnected)return;
    zone.innerHTML=section('Ton livre',discreetLink('livres','Mes livres'))+`<a class="lr-reprise" href="#livres/${f.id}">${couverture(f)}<span><strong dir="auto">${e(f.titre)}</strong>${f.auteur?`<small>${e(f.auteur)}</small>`:''}<progress max="100" value="${avance(f)}">${avance(f)} %</progress></span>${icon('play',26)}</a>`;
    vignettes(zone);
  }

  /* Les livres ouverts depuis l'étagère, par numéro d'écran : elle est juste derrière eux, même quand on les quitte un moment et qu'on y revient. */
  let ouverte='';
  const rangs=new Map(),range=()=>rangs.get(history.state?.pas)===location.hash;

  /* ---- Les gestes ---- */
  const actes={
    coller,autre(){projet=null;tour++;if($('#lr-coller'))colle='';$('#lr-projet').replaceChildren();$('#lr-choix').hidden=false},
    chercher:chercherIci,texte:reglerTexte,livre:surLivre,modifier,noter,fermer,
    agrandir:()=>lecture.zoomer?.(lecture.zoom*1.4),reduire:()=>lecture.zoomer?.(lecture.zoom/1.4),
    aller(i){fermer();viser(Number(i),true)},
    async signet(){const {f,choisi:i}=lecture;f.signets=f.signets.includes(i)?f.signets.filter(x=>x!==i):[...f.signets,i].sort((a,b)=>a-b);await M.garder(f);fermer();redessiner(i)},
    effacer:()=>garderNote(''),
    async copier(){await navigator.clipboard.writeText(partage(lecture.l[lecture.choisi]));fermer();notice('Passage copié.')},
    async envoyer(){const t=partage(lecture.l[lecture.choisi]);fermer();await partager(t,lecture.f.titre)},
    async favori(){const f=lecture.f;f.favori=!f.favori;await M.garder(f);surLivre()},
    jouer(){const a=lecture.audio;if(a.paused)dispatchEvent(new CustomEvent('turath-son',{detail:'livres'})),a.play().catch(()=>notice('Cet enregistrement ne peut pas être lu ici.'));else a.pause()},
    recul(){lecture.audio.currentTime=Math.max(0,lecture.audio.currentTime-10)},
    vitesse(_,b){const v=[1,1.25,1.5,.75],a=lecture.audio;a.playbackRate=v[(v.indexOf(a.playbackRate)+1)%v.length];b.textContent=String(a.playbackRate).replace('.',',')+'×'},
    async 'sans-audio'(){const f=lecture.f;lecture.audio?.pause();lecture.audio=null;delete f.audio;await M.oter(f,'audio');$('#lr-audio').replaceChildren();modifier()},
    supprimer(){$('#lr-sur').innerHTML=`<div class="lr-sur"><p>Supprimer « ${e(lecture.f.titre)} » ? Ses signets et ses notes partent aussi.</p><div class="t-control">${bouton('oublier:'+lecture.f.id,'corbeille','Supprimer','lr-oui')}<button type="button" data-lr="modifier">Garder</button></div></div>`;$('#lr-sur').scrollIntoView({block:'nearest'})},
    // La feuille rend d'abord son pas, puis on retrouve l'étagère d'où l'on venait ; ouvert d'ailleurs, le livre lui laisse sa place. Retour ne ramène pas à un livre qui n'est plus là.
    async oublier(id){await M.supprimer(id);fiches.delete(id);if(lecture)lecture.change=false;const partir=()=>{if(range())history.back();else if(location.hash.startsWith('#livres/'+id))location.replace('#livres')};history.state?.livres?addEventListener('popstate',partir,{once:true}):partir();fermer();notice('Livre supprimé.')}
  };
  // Seules nos propres phrases sont montrées : une erreur du moteur est en anglais et ne dit rien au lecteur.
  const signaler=err=>{if(err)notice(err.name==='Error'&&err.message||'Cela n’a pas marché. Réessaie.')};
  main.addEventListener('click',ev=>{
    const lien=ev.target.closest('a[href^="#livres/"]');if(lien&&location.hash==='#livres')ouverte=lien.getAttribute('href');
    const b=ev.target.closest('[data-lr]');
    if(b){
      const [nom,...x]=b.dataset.lr.split(':');
      if(nom==='passage'){surPassage(+b.closest('[data-i]').dataset.i);return}
      Promise.resolve().then(()=>actes[nom]?.(x.join(':'),b)).catch(signaler);return;
    }
    if(ev.target.id==='lr-feuille'){fermer();return}
    const p=ev.target.closest('#lr-corps .lr-p');
    if(p&&lecture&&!String(getSelection()))surPassage(+p.dataset.i);
  });
  main.addEventListener('submit',ev=>{
    const f=ev.target;if(!/^lr-/.test(f.id))return;
    ev.preventDefault();
    const faire={'lr-fiche':()=>enregistrer(f),'lr-note':()=>garderNote(f.querySelector('textarea').value.trim()),
      'lr-coller':()=>{const t=f.texte.value;return preparer(async()=>{const p={type:'texte',texte:t,titre:'',auteur:''};await decoupe(p);p.titre=C.titreDe('',p.passages);return p})},
      async 'lr-changer'(){const x=lecture.f;x.titre=f.titre.value.trim()||x.titre;x.auteur=f.auteur.value.trim();await M.garder(x);fermer();$('.lr-barre strong').textContent=x.titre;notice('C’est noté.')}}[f.id];
    const b=f.querySelector('[type=submit]');b.disabled=true;
    Promise.resolve().then(faire).catch(signaler).finally(()=>{b.disabled=false});
  });
  main.addEventListener('change',ev=>{
    const t=ev.target;
    if(t.dataset.lrVue){if(t.type==='checkbox'){Reglages.changer(t.dataset.lrVue,t.checked);lecture?.refaire?.()}return}
    if(t.id==='lr-mode'){const p=projet;Promise.resolve().then(()=>decoupe(p,t.value)).then(()=>{$('#lr-apercu').innerHTML=apercu(p.passages);$('#lr-resume').textContent=C.resume(p.passages)}).catch(signaler);return}
    if(!t.files?.length||!/^lr-/.test(t.id))return;
    const l=[...t.files];t.value='';
    if(t.id==='lr-fichier')preparer(async dire=>{
      const f=l[0],x=await F.ouvrir(f);
      if(x.type==='pdf'){const p=await depuisPdf(f);p.titre=C.titreDe(f.name,[])||p.titre;return p}
      if(x.type==='image')return depuisPhotos([f],dire);
      const p={type:'texte',texte:x.texte,titre:x.titre||'',auteur:x.auteur||''};await decoupe(p,x.mode);p.titre=p.titre||C.titreDe(f.name,p.passages);return p;
    });
    else if(t.id==='lr-photos')preparer(dire=>depuisPhotos(l,dire));
    else if(t.id==='lr-son')joindre(l[0]).catch(signaler);
    else if(t.id==='lr-rendre')rendreFichier(ecran().id,l).catch(err=>{const x=$('#lr-dire');if(x)x.textContent=err.message});
  });
  main.addEventListener('input',ev=>{
    const t=ev.target;
    if(t.dataset.lrVue&&t.type==='range')Reglages.changer(t.dataset.lrVue,Number(t.value));
    else if(t.form?.id==='lr-coller')colle=t.value;
    else if(t.id==='lr-temps'){const a=lecture?.audio;if(a&&Number.isFinite(a.duration))a.currentTime=t.value/1000*a.duration}
    else if(t.id==='lr-filtre'){const m=C.plier(t.value).split(' ');let n=0;for(const x of main.querySelectorAll('.lr-etagere li')){x.hidden=!m.every(y=>x.dataset.nom.includes(y));if(!x.hidden)n++}$('.lr-aucun').hidden=n>0}
    else if(t.id==='lr-mots'){const l=C.chercher(lecture.l,t.value,60);$('#lr-trouve').innerHTML=l.map(i=>ligne(i,court(lecture.l[i],100),`Passage ${lecture.rang[i]||''}`)).join('')||(t.value.trim()?'<p class="lr-pied">Aucun passage.</p>':'')}
  });
  addEventListener('turath-son',ev=>{if(ev.detail!=='livres')lecture?.audio?.pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&lecture?.change){lecture.change=false;M.garder(lecture.f).catch(()=>{})}});

  let premier=true;
  function mount(p,id){
    quitter();
    if(p!=='livres'||id!=='ajouter')demande=null;
    if(premier){premier=false;reprendre().catch(()=>{})}
    if(p==='home'&&!Famille.on())accueil().catch(()=>{});
    if(ouverte===location.hash)rangs.set(history.state?.pas,ouverte);
    ouverte='';
    if(p!=='livres')return;
    if(!id)charger().then(etagere).catch(err=>{const z=$('#lr-etagere');if(z)z.innerHTML=`<p class="lr-erreur" role="alert">${e(err.message)}</p>`});
    else if(id!=='ajouter')ouvrir(id,Number(ecran().suite[1])).catch(signaler);
  }
  return {page,mount,onglets,oeuvre,garde,carnet,cherche,fiche:async id=>(await charger()).get(id),texte:M.texte,liste:async()=>{await charger();return triees()},couverture,vignettes};
})();
ajouter('livres',{nom:'Livres',page:Livres.page,mount:Livres.mount,onglet:'patrimoine',carnet:Livres.carnet,cherche:Livres.cherche,garde:Livres.garde});
