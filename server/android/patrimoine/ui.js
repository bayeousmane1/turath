/* Patrimoine Soufi : l'accueil de la rubrique, la vie de chaque maître, l'atlas et les lignées. */
const Patrimoine=(()=>{
  'use strict';
  const C=PatrimoineCoeur,S=PatrimoineScenes,P=C.ouvrir(PATRIMOINE_DONNEES),t=x=>e(C.fin(x));
  let etat=C.vide(),vue={region:'',voie:'',epoque:'',volet:'',gardes:false,mots:'',tout:false,champ:false},carteVive=null,oeil=null,pas=0,chaine='',lieuChoisi='';
  try{etat=C.nettoyer(JSON.parse(localStorage.getItem(C.CLE)||'null'))}catch{}
  function ecrire(x){etat=x;try{localStorage.setItem(C.CLE,JSON.stringify(x));return true}catch{notice('La mémoire de cet appareil est pleine : ce choix ne sera pas gardé.');return false}}
  /* Une illustration n'est dessinée qu'une fois, puis servie comme une image. */
  const images=new Map,image=n=>{if(!images.has(n))images.set(n,URL.createObjectURL(new Blob([S.scene(n)],{type:'image/svg+xml'})));return images.get(n)};
  const vignette=(m,classe='pt-image')=>`<span class="${classe}"><img src="${image(m.scene)}" alt="" width="640" height="360" loading="lazy" decoding="async"></span>`;
  const quand=m=>`<span class="pt-quand">${C.dates(m).replace(/\s–\s/,'–')}</span>`;
  const ville=m=>P.lieu(m.ville).court||P.lieu(m.ville).nom.split(' · ')[0];
  const rubrique=(titre,lien='')=>`<div class="pt-rubrique"><h2>${t(titre)}</h2>${lien||'<i></i>'}</div>`;

  /* ---- L'accueil de la rubrique ---- */
  /* L'arche de la carte à la une : une ogive à double filet, l'illustration dedans. */
  const OGIVE='M6 268V92H15Q14 66 38 50Q80 26 100 4Q120 26 162 50Q186 66 185 92H194V268Z',OGIVE2='M0 274V86H8Q8 60 33 43Q78 18 100-6Q122 18 167 43Q192 60 192 86H200V274Z';
  const arche=m=>`<svg class="pt-ogive" viewBox="-3 -10 206 288" aria-hidden="true"><clipPath id="pt-o"><path d="${OGIVE}"/></clipPath><image href="${image(m.scene)}" x="-140" y="0" width="480" height="270" clip-path="url(#pt-o)"/><g fill="none" stroke="#e9c477"><path d="${OGIVE}" stroke-width="2.600"/><path d="${OGIVE2}" stroke-width="1.300"/></g></svg>`;
  const une=m=>`<a class="pt-une" href="#patrimoine/${m.id}"><span class="pt-filet">${S.coins}</span><span class="pt-une-texte"><span class="pt-pastille">Portrait à la une · ${t(ville(m))}</span><strong>${t(m.nom)}</strong><small>${C.dates(m)} · ${t(m.accroche)}</small><span class="pt-or">Découvrir sa vie ${icon('arrow',18)}</span></span>${arche(m)}</a>`;
  function carte(m){
    const a=C.avance(etat,m);
    return `<a class="pt-carte" href="#patrimoine/${m.id}">${vignette(m).replace('</span>',`<span class="pt-filet">${S.coins}</span></span>`)}${etat.gardes[m.id]?`<span class="pt-marque">${icon('saved',15)}<span class="pt-dit">Gardé</span></span>`:''}<span class="pt-legende"><strong>${t(m.nom)}</strong><small class="pt-suite"><span>${t(ville(m))}</span><span>${quand(m)}</span></small>${a.lus?`<span class="pt-lu">${a.fini?icon('coche',14)+' Vie lue':a.lus+' étape'+(a.lus>1?'s':'')+' sur '+a.total}</span>`:''}</span></a>`;
  }
  const BOUSSOLE=`<svg class="pt-boussole" viewBox="-50 -50 100 100" width="58" height="58" aria-hidden="true"><circle r="45" fill="none" stroke="currentColor" stroke-width="3"/><circle r="38" fill="none" stroke="currentColor" stroke-width="1.200"/>${Array.from({length:24},(_,i)=>`<path d="M0-38V-${i%6?41:45}" transform="rotate(${i*15})" stroke="currentColor" stroke-width="1.600"/>`).join('')}${[0,90,180,270].map(a=>`<g transform="rotate(${a})"><path d="M0-34L7-7 0 0Z" fill="#0d594b"/><path d="M0-34L-7-7 0 0Z" fill="currentColor"/></g><path transform="rotate(${a+45})" d="M0-23L5-5 0 0-5-5Z" fill="currentColor" opacity=".65"/>`).join('')}<circle r="4" fill="#fffaf0" stroke="currentColor" stroke-width="2"/></svg>`;
  const atlas=()=>`<a class="pt-vers" href="#patrimoine/atlas">${BOUSSOLE}<span><strong>Atlas et lignée spirituelle</strong><small>De Touba à Tombouctou, Fès et Bagdad : les lieux, les voies, le temps</small></span>${icon('arrow',20)}</a>`;
  const puce=(champ,valeur,nom,actif,signe='')=>`<button type="button" data-pt="filtre:${champ}:${e(valeur)}" aria-pressed="${actif}">${signe}${t(nom)}</button>`;
  const libre=()=>!vue.region&&!vue.voie&&!vue.epoque&&!vue.volet&&!vue.gardes&&!vue.mots;
  const ETOILE='<svg viewBox="-12 -12 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M0-11 2.800-2.800 11 0 2.800 2.800 0 11-2.800 2.800-11 0-2.800-2.800Z"/></svg>';
  function puces(){
    const l=[puce('tous','','Tous',libre(),ETOILE),...C.REGIONS.map(([id,n])=>puce('region',id,n,vue.region===id)),puce('volet','voie','Voies et tarîqas',vue.volet==='voie'),puce('volet','epoque','Époques',vue.volet==='epoque')].join('');
    const sous=vue.volet==='voie'?Object.keys(P.voies).map(v=>puce('voie',v,v,vue.voie===v)).join(''):vue.volet==='epoque'?C.EPOQUES.map(([id,n])=>puce('epoque',id,n,vue.epoque===id)).join(''):'';
    return `<div class="pt-puces" role="group" aria-label="Choisir une région">${l}</div>${sous?`<div class="pt-puces pt-sous" role="group" aria-label="Préciser">${sous}</div>`:''}${vue.voie?`<p class="pt-note">${t(P.voies[vue.voie])}</p>`:''}`;
  }
  function liste(){
    if(libre()){
      const m=P.une(),autres=P.maitres.filter(x=>x!==m),r=P.reprise(etat);
      return une(m)+(r?`<a class="pt-reprise" href="#patrimoine/${r.maitre.id}/etapes/${r.etape+1}">${vignette(r.maitre,'pt-rondeau')}<span><small>Reprendre</small><strong>${t(r.maitre.nom)}</strong><small>${t(r.maitre.etapes[r.etape].an)} · ${t(r.maitre.etapes[r.etape].titre)}</small></span>${icon('play',22)}</a>`:'')+
        rubrique('Grands maîtres soufis',`<button type="button" class="pt-lien" data-pt="tout" aria-expanded="${vue.tout}">${vue.tout?'Réduire':'Tout voir'} ${icon('arrow',16)}</button>`)+
        `<div class="pt-grille${vue.tout?'':' pt-court'}">${autres.map(carte).join('')}</div>`+atlas();
    }
    const l=P.filtrer({...vue,gardes:vue.gardes?etat.gardes:null}),quoi=vue.gardes?'Mes maîtres gardés':vue.mots?'Résultats':vue.voie||(vue.volet==='voie'&&'Toutes les voies')||C.EPOQUES.find(([x])=>x===vue.epoque)?.[1]||(vue.volet==='epoque'&&'Toutes les époques')||P.region(vue.region);
    const tri=vue.volet==='epoque'?[...l].sort((a,b)=>a.ne-b.ne):l;
    if(!l.length)return `<div class="pt-vide">${S.rosace(64)}<p><strong>${vue.gardes?'Rien de gardé pour l’instant.':'Personne ne correspond.'}</strong></p><p>${vue.gardes?'Ouvre une vie et touche le marque-page : elle t’attendra ici.':'Essaie un prénom, une ville ou le titre d’une œuvre.'}</p><button type="button" class="pt-lien" data-pt="filtre:tous:">Voir tous les maîtres</button></div>`;
    return rubrique(quoi,`<span class="pt-compte">${l.length} ${l.length>1?'maîtres':'maître'}</span>`)+`<div class="pt-grille">${tri.map(carte).join('')}</div>`+atlas();
  }
  const accueilRubrique=()=>`<section class="t-page pt">
    <header class="pt-tete">${S.rosace(50)}<h1>Patrimoine Soufi</h1><button type="button" class="pt-carre" data-pt="champ" aria-expanded="${vue.champ}" aria-controls="pt-champ" aria-label="Rechercher un maître">${icon('search',22)}</button><button type="button" class="pt-carre" data-pt="gardes" aria-pressed="${vue.gardes}" aria-label="Mes maîtres gardés">${icon('saved',22)}</button></header>${Livres.onglets('patrimoine')}
    <label class="t-search pt-champ" id="pt-champ"${vue.champ?'':' hidden'}>${icon('search')}<input type="search" id="pt-mots" dir="auto" autocomplete="off" maxlength="80" aria-label="Rechercher un maître" placeholder="Un nom, une ville, une œuvre…" value="${e(vue.mots)}"></label>
    <div id="pt-filtres">${puces()}</div><div id="pt-liste" aria-live="off">${liste()}</div>
    <p class="pt-pied">Les illustrations évoquent des lieux ; ce ne sont pas des relevés d’architecture. Les notices s’appuient sur les ouvrages cités à la fin de chaque vie.</p></section>`;
  function peindre(tout=true){if(tout&&$('#pt-filtres')){const x=$('#pt-filtres .pt-puces')?.scrollLeft||0;$('#pt-filtres').innerHTML=puces();$('#pt-filtres .pt-puces').scrollLeft=x}$('#pt-liste').innerHTML=liste();$('[data-pt=gardes]').setAttribute('aria-pressed',String(vue.gardes))}

  /* ---- La vie d'un maître ---- */
  const VOLETS=[['vie','Sa vie'],['etapes','Étapes'],['oeuvres','Œuvres'],['lieux','Lieux']];
  /* Le contour de l'arche, en proportions : il épouse toutes les largeurs. */
  const VOUTE='M.035 1V.56Q.02 .53 .02 .49C.02 .33 .17 .235 .32 .155C.42 .1 .475 .05 .5 -.02C.525 .05 .58 .1 .68 .155C.83 .235 .98 .33 .98 .49Q.98 .53 .965 .56V1Z';
  const filets=()=>`<svg width="0" height="0" class="pt-cache" aria-hidden="true"><clipPath id="pt-voute" clipPathUnits="objectBoundingBox"><path clip-rule="evenodd" d="M0 0H1V1H0Z${VOUTE}"/></clipPath></svg><div class="pt-ecoincons">${S.coins}</div><svg class="pt-voute" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><path d="${VOUTE.slice(0,-1)}"/></svg>`;
  const lieuxDits=m=>{const [a]=m.reperes.origine.split(','),b=ville(m);return a.includes(b)||b.includes(a)?b:`${a} et ${b}`};
  function vie(m){
    const lus=etat.lus[m.id]||[];
    return `<p class="pt-resume">${t(m.resume)}</p>${rubrique('Chronologie de sa vie')}
      <ol class="pt-frise">${m.etapes.map((x,i)=>`<li><a href="#patrimoine/${m.id}/etapes/${i+1}"${lus.includes(i)?' class="pt-vu"':''}><i>${lus.includes(i)?icon('coche',12):''}</i><strong>${t(x.an)} · ${t(x.titre)}</strong><small>${t(x.sous)} · <b>Lire ${icon('arrow',13)}</b></small></a></li>`).join('')}</ol>
      ${rubrique('Ce que l’on retient')}<div class="pt-transmis">${m.transmis.map((x,i)=>`<section><b>${i+1}</b><h3>${t(x.titre)}</h3><p>${t(x.texte)}</p></section>`).join('')}</div>
      <button type="button" class="pt-vert" data-pt="volet:oeuvres"><span class="pt-carreau">${icon('quran',28)}</span><span><strong>${m.oeuvres.length?'Explorer ses œuvres et sources':'Explorer ses sources'}</strong><small>Titres en arabe, sujets et livres de référence</small></span>${icon('arrow',22)}</button>`;
  }
  function etapes(m){
    const a=C.avance(etat,m),suite=m.autour.filter(x=>x.id).map(x=>P.par(x.id)).find(x=>!C.avance(etat,x).fini);
    return `<div class="pt-marche"><progress max="${a.total}" value="${a.lus}" aria-label="Étapes lues"></progress><span id="pt-marche">${a.lus?`${a.lus} sur ${a.total} lues`:`${a.total} étapes`}</span></div>
      ${m.etapes.map((x,i)=>`<article class="pt-etape" id="pt-e${i+1}"><p class="pt-an">${t(x.an)}</p><h2 tabindex="-1">${t(x.titre)}</h2><p class="pt-chapo">${t(x.sous)}</p>${x.texte.map(p=>`<p>${t(p)}</p>`).join('')}
        ${x.detail?`<aside class="pt-detail">${ETOILE}<div><p>${t(x.detail)}</p>${x.verset?`<a href="#quran/${x.verset}">Lire le verset ${x.verset} ${icon('arrow',14)}</a>`:''}</div></aside>`:''}
        ${x.lieu?`<button type="button" class="pt-ou" data-pt="etape:${i}">${icon('carte',17)} ${t(P.lieu(x.lieu).nom)}, ${t(P.lieu(x.lieu).pays)}</button>`:''}<i class="pt-fin" data-fin="${i}"></i></article>`).join('')}
      ${suite?`${rubrique('À lire ensuite')}<div class="pt-grille pt-seul">${carte(suite)}</div>`:''}`;
  }
  function oeuvres(m){
    return `${rubrique(m.oeuvres.length?'Ses œuvres':'Ses paroles')}${m.sansOeuvre?`<p class="pt-resume">${t(m.sansOeuvre)}</p>`:''}
      ${m.oeuvres.length?`<div class="pt-livres">${m.oeuvres.map((o,i)=>`<article><span class="pt-genre">${t(o.genre)}</span><p class="pt-titre-ar" lang="ar" dir="rtl">${e(o.arabe)}</p><h3>${t(o.titre)}</h3><p>${t(o.texte)}</p>${o.verset?`<a class="pt-lien" href="#quran/${o.verset}">Lire le verset ${o.verset} ${icon('arrow',15)}</a>`:''}<button type="button" class="pt-lire" data-pt="oeuvre:${i}">${icon('library',18)} <span>Lire dans mes livres</span></button></article>`).join('')}</div><p class="pt-pied">TURÂTH ne fournit pas ces textes. Si l’œuvre est déjà dans tes livres, elle s’ouvre ; sinon, tu peux l’ajouter depuis un fichier.</p>`:''}
      ${rubrique('Sources')}<ul class="pt-sources">${m.sources.map(x=>`<li>${t(x)}</li>`).join('')}</ul>`;
  }
  function lieux(m){
    const v=P.voyage(m),autres=m.lieux.filter(l=>!v.some(x=>x.lieu===l));
    return `${rubrique('Le voyage de sa vie')}<div class="pt-carte-vive" id="pt-carte"></div><div class="pt-escale" id="pt-escale" aria-live="polite"></div>
      ${autres.length?`<div class="pt-aussi">${autres.map(l=>`<a href="#patrimoine/atlas/${l}">${icon('carte',18)}<span><strong>${t(P.lieu(l).nom)}</strong><small>${t(P.lieu(l).pays)}</small></span></a>`).join('')}</div>`:''}
      ${rubrique('Son entourage')}<ul class="pt-autour">${m.autour.map(a=>{const x=a.id&&P.par(a.id);return `<li>${x?`<a href="#patrimoine/${x.id}">${vignette(x,'pt-rondeau')}<span><strong>${t(x.nom)}</strong><small>${t(a.lien)}</small></span>${icon('arrow',17)}</a>`:`<div><span class="pt-rondeau pt-signe">${S.rosace(26)}</span><span><strong>${t(a.nom)}</strong><small>${t(a.lien)}</small></span></div>`}</li>`}).join('')}</ul>`;
  }
  function escale(m){
    const v=P.voyage(m);if(!v.length)return;pas=Math.min(Math.max(0,pas),v.length-1);const x=v[pas],l=P.lieu(x.lieu);
    $('#pt-escale').innerHTML=`<button type="button" class="pt-carre" data-pt="escale:-1" aria-label="Escale précédente"${pas?'':' disabled'}>${icon('back',20)}</button><div><p class="pt-an">${pas+1} sur ${v.length} · ${t(x.an)}</p><strong>${t(l.nom)}, ${t(l.pays)}</strong><p>${t(x.titre)}</p><p class="pt-petit">${t(l.texte)}${l.approche?' <em>Position approchée.</em>':''}</p></div><button type="button" class="pt-carre" data-pt="escale:1" aria-label="Escale suivante"${pas<v.length-1?'':' disabled'}>${icon('arrow',20)}</button>`;
    carteVive?.montrer(x.lieu);
  }
  function carteDeVie(m){
    const v=P.voyage(m),numeros=new Map;v.forEach((x,i)=>numeros.set(x.lieu,(numeros.has(x.lieu)?numeros.get(x.lieu)+'·':'')+(i+1)));
    const ids=[...numeros.keys()],route=v.map(x=>x.lieu).filter((x,i,a)=>x!==a[i-1]);
    carteVive=PatrimoineCarte.monter($('#pt-carte'),{lieux:ids.map(id=>({id,...P.lieu(id),court:P.lieu(id).nom.split(' · ')[0]})),numeros,traits:[route],vue:ids,libre:false,choisir(id){pas=v.findIndex((x,i)=>x.lieu===id&&i>pas);if(pas<0)pas=v.findIndex(x=>x.lieu===id);escale(m)}});
    escale(m);
  }
  const CORPS={vie,etapes,oeuvres,lieux};
  const volet=suite=>VOLETS.some(([v])=>v===suite[1])?suite[1]:'vie';
  function fiche(m,suite){
    const v=volet(suite),g=!!etat.gardes[m.id];
    return `<section class="t-page pt pt-fiche"><header class="pt-hero"><img class="pt-fond" src="${image(m.scene)}" alt="" width="640" height="360">${filets()}${arche(m)}<div class="pt-barre"><a class="pt-rond" href="#patrimoine" aria-label="Tous les maîtres">${icon('back',22)}</a><span></span><button type="button" class="pt-rond" data-pt="garder" aria-pressed="${g}" aria-label="Garder cette vie">${icon('saved',21)}</button><button type="button" class="pt-rond" data-pt="envoyer" aria-label="Envoyer cette vie">${icon('partager',21)}</button></div>
      <div class="pt-titre"><span class="pt-pastille">${t(P.region(m.region))} · ${t(m.voie)}</span><h1>${t(m.nom)}</h1><p class="pt-ar" lang="ar" dir="rtl">${e(m.arabe)}</p><p class="pt-dates">${C.dates(m)} · ${t(lieuxDits(m))}</p></div></header>
      <dl class="pt-reperes"><div><dt>Origine</dt><dd>${t(m.reperes.origine)}</dd></div><div><dt>Héritage</dt><dd>${t(m.reperes.heritage)}</dd></div><div><dt>Écrits</dt><dd>${t(m.reperes.ecrits)}</dd></div></dl>
      <div class="pt-segments" role="tablist" aria-label="Parties de la notice">${VOLETS.map(([id,n])=>`<button type="button" role="tab" id="pt-t-${id}" data-pt="volet:${id}" aria-controls="pt-corps" aria-selected="${id===v}" tabindex="${id===v?0:-1}">${n}</button>`).join('')}</div>
      <div id="pt-corps" role="tabpanel" aria-labelledby="pt-t-${v}">${CORPS[v](m)}</div></section>`;
  }
  /* Une étape compte comme lue quand sa fin est restée un instant au cœur de l'écran, pas au bord : ouvrir une étape ne valide pas la précédente. */
  function observer(m){
    oeil?.disconnect();oeil=null;if(!('IntersectionObserver'in window))return;
    const attentes=new Map;
    oeil=new IntersectionObserver(l=>{for(const x of l){
      const i=Number(x.target.dataset.fin);clearTimeout(attentes.get(i));
      if(x.isIntersecting)attentes.set(i,setTimeout(()=>{
        if(!x.target.isConnected||(etat.lus[m.id]||[]).includes(i)&&etat.dernier?.id===m.id)return;
        ecrire(C.lire(etat,m.id,i));const a=C.avance(etat,m);$('.pt-marche progress').value=a.lus;$('#pt-marche').textContent=`${a.lus} sur ${a.total} lues`;
      },1100));
    }},{rootMargin:'-20% 0px -12% 0px'});
    for(const x of document.querySelectorAll('[data-fin]'))oeil.observe(x);
  }
  function animer(m,v,etape){
    carteVive=null;oeil?.disconnect();
    if(v==='lieux')carteDeVie(m);
    if(v==='etapes'){observer(m);const x=etape>0&&$('#pt-e'+etape);if(x)requestAnimationFrame(()=>{x.scrollIntoView({block:'start'});x.querySelector('h2').focus({preventScroll:true})})}
  }
  function changerVolet(m,v){
    for(const b of document.querySelectorAll('.pt-segments [role=tab]')){const ici=b.id==='pt-t-'+v;b.setAttribute('aria-selected',String(ici));b.tabIndex=ici?0:-1}
    const c=$('#pt-corps');c.innerHTML=CORPS[v](m);c.setAttribute('aria-labelledby','pt-t-'+v);
    history.replaceState(history.state,'',`#patrimoine/${m.id}${v==='vie'?'':'/'+v}`);
    animer(m,v,0);
    // On garde les onglets sous les yeux, sans remonter jusqu'à l'image.
    const y=$('.pt-segments').getBoundingClientRect().top;if(y<0||y>innerHeight*.6)$('.pt-reperes').scrollIntoView({block:'start'});
  }

  /* ---- L'atlas ---- */
  const ONGLETS_ATLAS=[['carte','Carte'],['lignee','Lignées'],['temps','Époques']];
  const ZONES=[['tout','Tout'],['senegal','Sénégal'],['afrique','Afrique de l’Ouest'],['maghreb','Maghreb'],['orient','Orient']];
  const ateliers={
    carte:()=>`<div class="pt-puces" role="group" aria-label="Se déplacer">${ZONES.map(([id,n],i)=>`<button type="button" data-pt="zone:${id}" aria-pressed="${!i}">${t(n)}</button>`).join('')}</div>
      <div class="pt-carte-vive pt-grande" id="pt-carte"></div>
      <div class="pt-puces pt-sous" role="group" aria-label="Suivre une voie"><span>Suivre une voie</span>${[...new Set(P.chemins.map(c=>c.voie))].map(v=>`<button type="button" data-pt="route:${e(v)}" aria-pressed="false">${t(v)}</button>`).join('')}</div>
      <div id="pt-lieu" aria-live="polite"></div>
      ${rubrique('Tous les lieux')}<div class="pt-aussi">${P.atlas().sort((a,b)=>a.nom.localeCompare(b.nom,'fr')).map(l=>`<button type="button" data-pt="lieu:${l.id}">${icon('carte',18)}<span><strong>${t(l.nom)}</strong><small>${t(l.pays)}</small></span></button>`).join('')}</div>`,
    lignee(){
      const voies=[...new Set(P.chaines.map(c=>c.voie))];if(!voies.includes(chaine))chaine=voies[0];
      return `<div class="pt-puces" role="group" aria-label="Choisir une voie">${voies.map(v=>`<button type="button" data-pt="chaine:${e(v)}" aria-pressed="${v===chaine}">${t(v)}</button>`).join('')}</div><p class="pt-note">${t(P.voies[chaine])}</p>
        <div class="pt-chaines">${P.chaines.filter(c=>c.voie===chaine).map(c=>`<section>${c.titre?`<h2>${t(c.titre)}</h2>`:''}<p class="pt-petit">${t(c.note)}</p><ol>${c.maillons.map(x=>{const m=x.id&&P.par(x.id),nom=m?m.nom:x.nom,ou=[m?ville(m):x.ou,m?C.dates(m):x.dates].filter(Boolean).join(' · ');return `<li${x.saut?' class="pt-saut"':''}>${m?`<a href="#patrimoine/${m.id}">${vignette(m,'pt-rondeau')}`:`<div><span class="pt-rondeau pt-signe">${S.rosace(26)}</span>`}<span><strong>${t(nom)}</strong><small>${t(ou)}</small>${x.suite?`<small>${t(x.suite)}</small>`:''}</span>${m?icon('arrow',17)+'</a>':'</div>'}</li>`}).join('')}</ol></section>`).join('')}</div>
        <p class="pt-pied">Un trait en pointillés : d’autres maîtres se trouvent entre les deux.</p>`;
    },
    temps(){
      const l=[...P.maitres].sort((a,b)=>a.ne-b.ne);
      return `<p class="pt-note">Deux grands moments : les fondateurs, en Orient, puis l’Afrique à partir du XVIIIᵉ siècle. Les traits qui se chevauchent montrent qui a vécu en même temps.</p><div class="pt-temps"><div class="pt-siecles" aria-hidden="true">${[[700,'700'],[900,'900'],[1100,'1100'],[1700,'1700'],[1800,'1800'],[1900,'1900']].map(([a,n])=>`<i data-a="${a}">${n}</i>`).join('')}</div>${l.map(m=>`<a href="#patrimoine/${m.id}" data-ne="${m.ne}" data-mort="${m.mort}"><i></i><span><strong>${t(m.nom)}</strong> <small>${C.dates(m)}</small></span></a>`).join('')}</div>`;
    }
  };
  /* L'axe saute les siècles sans notice : 700–1200 puis 1700–2000. */
  const axe=an=>an<=1200?(an-700)/500*46:54+(an-1700)/300*46;
  const pageAtlas=suite=>{const o=suite[1]==='lignee'?'lignee':suite[1]==='epoques'?'temps':'carte';return `<section class="t-page pt pt-atlas"><header class="pt-tete"><a class="pt-carre" href="#patrimoine" aria-label="Tous les maîtres">${icon('back',22)}</a><h1>Atlas et lignée</h1></header><div class="pt-segments pt-trois" role="tablist" aria-label="Atlas">${ONGLETS_ATLAS.map(([id,n])=>`<button type="button" role="tab" id="pt-t-${id}" data-pt="atlas:${id}" aria-controls="pt-corps" aria-selected="${id===o}" tabindex="${id===o?0:-1}">${n}</button>`).join('')}</div><div id="pt-corps" role="tabpanel" aria-labelledby="pt-t-${o}">${ateliers[o]()}</div></section>`};
  function montrerLieu(id,bouger=true){
    const l=P.lieu(id);if(!l)return;lieuChoisi=id;carteVive?.montrer(id);if(bouger)carteVive?.suivre(id);
    $('#pt-lieu').innerHTML=`<section class="pt-lieu"><h2>${t(l.nom)}</h2><p class="pt-petit">${t(l.pays)}${l.approche?' · position approchée':''}</p><p>${t(l.texte)}</p><ul class="pt-autour">${P.presents(id).map(m=>`<li><a href="#patrimoine/${m.id}">${vignette(m,'pt-rondeau')}<span><strong>${t(m.nom)}</strong><small>${C.dates(m)}</small></span>${icon('arrow',17)}</a></li>`).join('')}</ul></section>`;
  }
  function animerAtlas(o,lieu){
    carteVive=null;
    if(o==='carte'){
      carteVive=PatrimoineCarte.monter($('#pt-carte'),{lieux:P.atlas().map(l=>({...l,court:l.nom.split(' · ')[0]})),vue:lieu?[lieu]:'tout',choisir:id=>montrerLieu(id,false)});
      if(lieu)montrerLieu(lieu,false);else $('#pt-lieu').innerHTML='<p class="pt-note">Touche une ville pour voir qui y a vécu.</p>';
    }
    if(o==='temps'){
      for(const i of document.querySelectorAll('.pt-siecles i'))i.style.left=axe(+i.dataset.a)+'%';
      for(const a of document.querySelectorAll('.pt-temps a')){const g=axe(+a.dataset.ne),d=axe(+a.dataset.mort);a.firstChild.style.marginLeft=g+'%';a.firstChild.style.width=Math.max(3,d-g)+'%';a.classList.toggle('pt-droite',g>50)}
    }
  }
  function changerAtlas(o){
    for(const b of document.querySelectorAll('.pt-segments [role=tab]')){const ici=b.id==='pt-t-'+o;b.setAttribute('aria-selected',String(ici));b.tabIndex=ici?0:-1}
    const c=$('#pt-corps');c.innerHTML=ateliers[o]();c.setAttribute('aria-labelledby','pt-t-'+o);
    history.replaceState(history.state,'','#patrimoine/atlas'+({lignee:'/lignee',temps:'/epoques'}[o]||''));animerAtlas(o);
  }

  /* ---- Les gestes ---- */
  const ici=()=>P.par(ecran().id);
  const gestes={
    filtre(champ,valeur){
      const v=vue;
      if(champ==='tous')vue={...v,region:'',voie:'',epoque:'',volet:'',gardes:false,mots:'',champ:false};
      else if(champ==='region')vue={...v,region:v.region===valeur?'':valeur,voie:'',epoque:'',volet:'',gardes:false};
      else if(champ==='volet')vue={...v,volet:v.volet===valeur?'':valeur,region:'',voie:'',epoque:'',gardes:false};
      else vue={...v,[champ]:v[champ]===valeur?'':valeur};
      if(champ==='tous'){const c=$('#pt-champ');c.hidden=true;c.querySelector('input').value='';$('[data-pt=champ]').setAttribute('aria-expanded','false')}
      peindre();$(`#pt-filtres [data-pt="filtre:${champ}:${valeur}"]`)?.focus({preventScroll:true});
    },
    champ(){vue.champ=!vue.champ;const c=$('#pt-champ');c.hidden=!vue.champ;$('[data-pt=champ]').setAttribute('aria-expanded',String(vue.champ));if(vue.champ)c.querySelector('input').focus();else if(vue.mots){vue.mots='';c.querySelector('input').value='';peindre()}},
    gardes(){vue={...vue,region:'',voie:'',epoque:'',volet:'',gardes:!vue.gardes};peindre()},
    tout(){vue.tout=!vue.tout;peindre(false);$('[data-pt=tout]').focus({preventScroll:true})},
    volet:v=>changerVolet(ici(),v),
    atlas:changerAtlas,
    garder(){const m=ici();if(!ecrire(C.garder(etat,m.id)))return;const g=!!etat.gardes[m.id];$('[data-pt=garder]').setAttribute('aria-pressed',String(g));notice(g?'Gardé dans tes favoris.':'Retiré de tes favoris.')},
    envoyer(){const m=ici();partager(C.fin(`${m.nom} (${C.dates(m)})\n${m.accroche}\n\n${m.resume}\n\nTURÂTH · Patrimoine Soufi`),m.nom)},
    etape(i){const m=ici();pas=P.voyage(m).findIndex(x=>x.i===Number(i));changerVolet(m,'lieux')},
    escale(n){const v=n==='1'?1:-1;pas+=v;escale(ici());$(`[data-pt="escale:${n}"]`)?.focus({preventScroll:true})},
    async oeuvre(i){const m=ici(),o=m.oeuvres[i],q={titre:o.titre,arabe:o.arabe,auteur:m.nom},oe=typeof Oeuvres==='object'&&Oeuvres;
      /* Le texte suivi vers par vers d'abord, puis un fichier du lecteur, puis la fiche de l'œuvre. */
      if(oe&&(await oe.ouvrir({...q,texte:true})||await Livres.oeuvre(q,true)||await oe.ouvrir(q)))return;
      if(!await Livres.oeuvre(q))notice(`« ${o.titre} » n’est pas encore dans tes livres : ajoute-la depuis un fichier.`)},
    zone(z){for(const b of document.querySelectorAll('[data-pt^="zone:"]'))b.setAttribute('aria-pressed',String(b.dataset.pt==='zone:'+z));carteVive.aller(z)},
    route(v,b){
      const deja=b.getAttribute('aria-pressed')==='true';for(const x of document.querySelectorAll('[data-pt^="route:"]'))x.setAttribute('aria-pressed',String(x===b&&!deja));
      const l=deja?[]:P.chemins.filter(c=>c.voie===v).map(c=>c.lieux);carteVive.tracer(l);carteVive.aller(deja?'tout':[...new Set(l.flat())]);
      for(const x of document.querySelectorAll('[data-pt^="zone:"]'))x.setAttribute('aria-pressed',String(deja&&x.dataset.pt==='zone:tout'));
      $('#pt-lieu').innerHTML=`<p class="pt-note">${deja?'Touche une ville pour voir qui y a vécu.':t(P.voies[v])+' Les tracés sont simplifiés.'}</p>`;
    },
    chaine(v){chaine=v;$('#pt-corps').innerHTML=ateliers.lignee();$(`[data-pt="chaine:${v}"]`)?.focus({preventScroll:true})},
    lieu(id){montrerLieu(id);$('#pt-carte').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
  };
  main.addEventListener('click',ev=>{const b=ev.target.closest('[data-pt]');if(!b)return;const [nom,...x]=b.dataset.pt.split(':');gestes[nom]?.(...x,b)});
  main.addEventListener('input',ev=>{if(ev.target.id!=='pt-mots')return;vue={...vue,mots:ev.target.value,region:'',voie:'',epoque:'',volet:'',gardes:false};peindre()});
  main.addEventListener('keydown',ev=>{
    const b=ev.target.closest?.('.pt-segments [role=tab]'),d={ArrowRight:1,ArrowLeft:-1}[ev.key];if(!b||!d)return;
    ev.preventDefault();const l=[...b.parentNode.children],x=l[(l.indexOf(b)+d+l.length)%l.length];x.click();x.focus();
  });

  /* ---- Ce que la rubrique offre au reste de TURÂTH ---- */
  function page(id){const {suite}=ecran();if(id==='atlas')return pageAtlas(suite);const m=P.par(id);return m?fiche(m,suite):accueilRubrique()}
  function mount(p,id){
    oeil?.disconnect();oeil=null;carteVive=null;if(p!=='patrimoine')return;
    const {suite}=ecran();
    if(id==='atlas')return animerAtlas(suite[1]==='lignee'?'lignee':suite[1]==='epoques'?'temps':'carte',P.lieu(suite[1])&&suite[1]);
    const m=P.par(id);if(m){pas=0;animer(m,volet(suite),Number(suite[2])||0)}
  }
  const accueil=()=>{const m=P.duJour();return `<a class="pt-jour" href="#patrimoine/${m.id}">${vignette(m)}<span><small>Portrait du jour</small><strong>${t(m.nom)}</strong><span>${t(m.accroche)}</span></span>${icon('arrow',18)}</a>`};
  const gardes=()=>P.maitres.filter(m=>etat.gardes[m.id]).sort((a,b)=>etat.gardes[b.id]-etat.gardes[a.id]);
  return {page,mount,accueil,
    cherche:mots=>[['Grands maîtres',P.filtrer({mots}).slice(0,8).map(m=>utility('patrimoine/'+m.id,'arche',m.nom,`${ville(m)} · ${C.dates(m)}`))],['Lieux du patrimoine',P.lieux(mots).slice(0,6).map(l=>utility('patrimoine/atlas/'+l.id,'carte',l.nom,l.pays))]],
    carnet:()=>[{titre:'Grands maîtres',lignes:gardes().map(m=>({lien:'patrimoine/'+m.id,titre:m.nom,sous:m.accroche,image:'arche'}))}],
    garde:{nom:'patrimoine',lire:()=>etat,rendre:d=>{ecrire(C.reunir(etat,d))},dire(d){const x=C.nettoyer(d),n=Object.keys(x.gardes).length,l=Object.keys(x.lus).length;return [n&&`${n} ${n>1?'maîtres gardés':'maître gardé'}`,l&&`${l} ${l>1?'vies commencées':'vie commencée'}`].filter(Boolean).join(', ').replace(/^(?=.)/,'Patrimoine : ')||'Patrimoine'}}};
})();
