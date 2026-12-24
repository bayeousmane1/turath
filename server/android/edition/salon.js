/* Installed inside the main application closure. All private records stay local. */
const {icon,seal,skyline}=TurathArt;
const worksBase='https://sites.bu.edu/nehajami/the-four-languages/wolof/';
const dossiers=[
  {
    id:'yoonu',theme:'pine',place:'Touba',title:'Yoonu Murid',type:'Arabe et wolofal',author:'Alhaaji Mbakke',
    intro:'Deux langues se rencontrent sur la page. Comment distinguer les écrits de Cheikh Ahmadou Bamba de la voix qui les commente ?',
    text:'La compilation réunit des textes arabes de Cheikh Ahmadou Bamba et des commentaires en wolofal. Alhaaji Mbakke y présente l’histoire et les pratiques de la communauté mouride. Le document conservé à Touba associe prose et poésie.',
    prompt:'Compare une page du document avec sa transcription. Repère où le commentaire commence. Pour citer une idée, relève la page, la langue et le nom de la personne à qui le passage est attribué.',
    source:'Fallou Ngom, Gana Ndiaye, Cheikh Mouhamadou S. Diop, Daivi Rodima-Taylor, Martin Aucoin et collaborateurs, « The Murid Way », Boston University, 2022.',
    url:worksBase+'wolof-manuscripts/yoonu-murid/'
  },{
    id:'nahju',theme:'lapis',place:'Touba',title:'Nahju Qaḍāʾi l-Ḥāji',type:'Poésie en wolofal',author:'Xaadim Njaay',
    intro:'D’un texte arabe de Cheikh Ahmadou Bamba à une composition poétique en wolof.',
    text:'Xaadim Njaay a mis en vers wolof un ouvrage de Cheikh Ahmadou Bamba pour en élargir la diffusion. La notice de Boston University décrit un document imprimé où la conduite personnelle et la vie en société occupent une place centrale.',
    prompt:'Choisis une strophe dans la transcription. Note quel terme se répète, puis regarde comment il apparaît dans la traduction. Dans tes notes, distingue l’auteur de l’original de celui de la version en wolof.',
    source:'Fallou Ngom, Gana Ndiaye, Cheikh Mouhamadou S. Diop, David Glovsky, Daivi Rodima-Taylor et collaborateurs, « Path to the Satisfaction of Needs », Boston University, 2022.',
    url:worksBase+'wolof-manuscripts/nahju/'
  },{
    id:'wolofal',theme:'sienna',place:'Sénégambie',title:'Écrire le wolof',type:'Histoire de l’écriture',author:'Projet NEH Ajami',
    intro:'Le wolofal désigne le wolof écrit en caractères arabes adaptés à la langue.',
    text:'Des traces du wolofal existent dès le début du XIXᵉ siècle. À la fin du siècle, des poètes et des lettrés liés à la Mouridiyya ont beaucoup contribué à sa diffusion. Boston University recense aussi des documents de la Tijaniyya. Les fonds réunissent des poèmes, des généalogies et même des journaux bilingues.',
    prompt:'En parcourant les documents, relève la langue, le système d’écriture et le genre de chaque pièce. Ces trois indices permettent de distinguer des textes qui se ressemblent à première vue.',
    source:'Boston University, NEH Ajami, « Wolof ».',url:worksBase
  },{
    id:'mali',theme:'plum',place:'Tombouctou',title:'Les bibliothèques de Tombouctou',type:'Manuscrits du Mali',author:'Library of Congress',
    intro:'Un voyage dans deux collections de manuscrits d’Afrique de l’Ouest.',
    text:'La Library of Congress présente plus de trente manuscrits numérisés des bibliothèques Mamma Haidara et Cheick Zayni Baye de Boujbeha. Plusieurs styles d’écriture arabe de la région y sont représentés.',
    prompt:'Choisis deux feuillets. Observe les marges, le tracé des lettres et l’emploi de la couleur. Conserve la cote de chaque document avec tes observations pour pouvoir les vérifier.',
    source:'Library of Congress, « Islamic Manuscripts from Mali », présentation de la collection.',
    url:'https://www.loc.gov/collections/islamic-manuscripts-from-mali/about-this-collection/'
  }
];
const nativeEdition=location.origin==='https://appassets.androidplatform.net';
const nativeUrl=action=>'/actions/'+action;
const locations=[
  ['quran','quran','Coran','Sourates, pages et versets'],
  ['quran/live-intelligent','live','Direct intelligent','Suivi local de la récitation'],
  ['revision','loop','Révision','Mémoriser un passage'],
  ['patrimoine','star','Patrimoine','Manuscrits et traditions'],
  ['library','library','Bibliothèque','Tes livres et tes imports'],
  ['quran/collection','audio','Récitants','Voix et fichiers audio'],
  ['practice','practice','Pratique','Carnet et compteurs'],
  ['quran/saved','saved','Signets','Notes et versets conservés'],
  ['quran/study','compass','Étudier','Par thèmes et références'],
  ['quran/voice','live','Identifier','Retrouver un verset'],
  ['admin','notes','Atelier','Importer une œuvre'],
  ['audio','audio','Audio','Écouter sur cet appareil'],
  ['fonds','archive','Les fonds','Atelier par auteur et tradition']
];
const href=target=>target.startsWith('/')?target:'#'+target;
const utility=(target,pic,label,sub='')=>`<a class="t-entry" href="${e(href(target))}"><span class="t-disc">${icon(pic)}</span><span><strong>${e(label)}</strong>${sub?`<small>${e(sub)}</small>`:''}</span>${icon('arrow',17)}</a>`;
const discreetLink=(path,label)=>`<a class="t-inline" href="${e(href(path))}">${e(label)} ${icon('arrow',16)}</a>`;
const section=(label,link='')=>`<div class="t-head"><h2>${e(label)}</h2>${link}</div>`;
const shelfKey='turath-guides-v1';
function savedDossiers(){
  try{
    const list=JSON.parse(localStorage.getItem(shelfKey)||'[]');
    return dossiers.filter(d=>Array.isArray(list)&&list.includes(d.id));
  }catch{return []}
}
function dossierCard(d){
  return `<a class="t-book" href="#patrimoine/${d.id}"><span class="t-cover ${d.theme}">${seal}</span>
    <span><small>${d.place}</small><strong>${d.title}</strong><span>${d.type}</span></span></a>`;
}
function patrimoine(id) {
  const d=dossiers.find(x=>x.id===id);
  if(!d){
    const pinned=id==='signets',list=pinned?savedDossiers():dossiers;
    return `<section class="t-page"><p class="t-kicker">Bibliothèque documentaire</p>
      <h1>Patrimoine</h1><p class="t-lead">Du Sénégal au Mali, ouvre une notice pour retrouver le document dans sa collection d’origine.</p>
      <nav class="t-tabs"><a href="#patrimoine" ${!pinned?'aria-current="page"':''}>Toutes les notices</a><a href="#patrimoine/signets" ${pinned?'aria-current="page"':''}>Mes signets</a></nav>
      <div class="t-books">${list.map(dossierCard).join('')||'<p>Utilise « Garder la notice » sur une fiche pour la retrouver ici.</p>'}</div>
      ${section('Poursuivre les recherches')}<div class="t-grid">${utility('people','circle','Personnalités')+utility('atlas','compass','Atlas')+utility('archives','archive','Archives')+utility('research','search','Recherche par passage')}</div></section>`;
  }
  const pinned=savedDossiers().includes(d);
  return `<article class="t-page t-article"><a href="#patrimoine" class="t-inline">${icon('back',17)} Toutes les notices</a>
    <div class="t-book"><span class="t-cover ${d.theme}">${seal}</span><div><p class="t-kicker">${d.place} · ${d.type}</p><h1>${d.title}</h1><span>${d.author}</span></div></div>
    <p class="t-lead">${d.intro}</p><p>${d.text}</p>
    <h2>Piste de lecture</h2><p>${d.prompt}</p>
    <div class="t-source"><p class="t-kicker">Notice originale</p><p>${d.source}</p>
      <a class="button primary" href="#fonds">Ajouter mon exemplaire</a>
      <button id="t-save-guide" data-guide="${d.id}" aria-pressed="${pinned}">${icon('saved',16)}${pinned?'Retirer la notice':'Garder la notice'}</button>
    </div>${section('À découvrir ensuite')}${dossierCard(dossiers[(dossiers.indexOf(d)+1)%dossiers.length])}</article>`;
}
function home(){
  const q=Quran.reading(),v=q.current,s=q.corpus.data.surahs[v.s-1],started=v.key!=='1:1'||q.started;
  const recent=Learning.recent(),last=recent&&recent.status!=='demo'?recent:live().find(w=>w.status!=='demo'&&Object.hasOwn(state.progress,w.id));
  const short=[locations[0],locations[2],locations[6],locations[5],locations[3]];
  const quick=[...short,locations[7]];
  const date=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  return `<section class="t-home">
    <div class="t-day"><time>${e(date)}</time><a class="w-access" href="#wirds"><span aria-hidden="true">✧</span> Wirds</a><a class="f-access" href="#fonds">${icon('archive',17)} Fonds</a><a href="#trouver" aria-label="Rechercher">${icon('search',18)} Rechercher</a></div>
    <section class="daily-hero t-hero">${skyline('touba')}
      <div class="t-copy"><p class="t-kicker">${started?'Reprendre le Coran':'Le Saint Coran'}</p>
        <h1>${e(s.name)}</h1>
        <p class="t-verse">Sourate ${v.s} <span>·</span> Verset ${v.a} <span>·</span> Juz ${q.corpus.division('juz',v.i)}</p>
        <a class="t-go" href="#quran/${v.key}">${icon('quran',19)} ${started?'Reprendre':'Lire le Coran'} ${icon('arrow',17)}</a>
      </div>
    </section>
    <nav class="t-short" aria-label="Accès rapides">${quick.map(([k,i,label])=>`<a href="${href(k)}"><span>${icon(i,25)}</span>${label}</a>`).join('')}</nav>
    <a class="t-live" href="#quran/live-intelligent"><span class="t-wave">${icon('live',30)}</span>
      <span><strong>Direct intelligent</strong><small>Suivre une récitation · micro local</small></span>
      <span class="t-launch">${icon('play',21)}</span></a>
    <a class="rg-shortcut" href="#vertical"><span>${icon('play',18)} Régie verticale</span><small>Audio et sous-titres · 9:16</small></a>
    ${last?section('Ta lecture')+utility('learn/'+last.id,'library',last.title,last.author):''}
    ${section('Patrimoine',discreetLink('patrimoine','Tout voir'))}
    <div class="t-books">${dossiers.slice(0,2).map(dossierCard).join('')}</div>
    ${section('Sur cet appareil',discreetLink('library','Bibliothèque'))}
    <div class="t-grid">${nativeEdition?utility('/actions/pdf','pdf','Ouvrir un PDF')+utility('/actions/audio','audio','Écouter un fichier'):''}
      ${utility('admin','notes','Importer un texte')+utility('quran/saved','saved','Carnet du Coran')}</div>
  </section>`;
}
function findPage(){
  return `<section class="t-page"><p class="t-kicker">Recherche sur l’appareil</p><h1>Rechercher</h1>
    <label class="t-search">${icon('search')}<input type="search" dir="auto" autocomplete="off" id="t-query" aria-label="Rechercher dans TURÂTH" maxlength="160" placeholder="Sourate, 2:255, mot, auteur…"></label>
    <nav class="t-tabs" id="t-domains" aria-label="Rechercher dans">${['Tout','Coran','Patrimoine','Mes livres'].map((x,i)=>`<button data-domain="${i}" aria-pressed="${!i}">${x}</button>`).join('')}</nav>
    <div id="t-out" aria-live="polite"></div></section>`;
}
function searchAll(){
  const box=$('#t-out');
  if(!box)return;
  const query=$('#t-query').value.trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15)).replace('：',':');
  const domain=+$('#t-domains [aria-pressed=true]').dataset.domain;
  const key=Core.norm(query),match=(...values)=>key.split(' ').every(t=>Core.norm(values.join(' ')).includes(t));
  let html='';
  const group=(title,rows)=>{if(rows.length)html+=section(title)+`<div class="t-grid">${rows.join('')}</div>`;};
  if(!domain)group('Accès rapides',locations.filter(x=>match(...x.slice(2))).slice(0,4).map(x=>utility(...x)));
  if(!domain||domain===2)group('Patrimoine',dossiers.filter(d=>match(...Object.values(d))).map(dossierCard));
  if(!domain||domain===1){
    const c=Quran.reading().corpus;
    const surahs=c.data.surahs.filter(s=>String(s.id)===query||(!/^\d+$/.test(query)&&match(s.ar,s.name,s.fr))).slice(0,6);
    group('Sourates',surahs.map(s=>utility('quran/'+s.id+':1','quran',s.id+' · '+s.name,s.ar+' · '+s.fr)));
    if(query.length>=2)group('Versets',c.search(query,20).map(v=>utility('quran/'+v.key,'quran',v.key+' · '+c.data.surahs[v.s-1].name,(/\p{Script=Arabic}/u.test(query)?v.ar:v.fr||v.ar).slice(0,105))));
  }
  if(!domain||domain===3)group('Mes livres',live().filter(w=>w.status!=='demo'&&Core.matches(w,query)).slice(0,25).map(w=>utility('learn/'+w.id,'library',w.title,w.author)));
  box.innerHTML=html||(domain===3&&!query?utility('admin','notes','Importer un texte'):'<p class="muted">Aucun résultat. Essaie une référence comme 2:255 ou une autre orthographe.</p>');
}

const drillKey='turath-revision-1';
let drill=null,queryDelay;
function revision(reference){
  if(['direct','marques','jour','liste'].includes(reference))return reviewScreen(reference);
  const {corpus,current:last}=Quran.reading();
  const current=corpus.byKey(reference)||last;
  const options=corpus.data.surahs.map(s=>`<option value="${s.id}" ${s.id===current.s?'selected':''}>${s.id}. ${e(s.name)} · ${s.ar}</option>`).join('');
  const max=corpus.data.surahs[current.s-1].count;
  let previous=null;
  try{
    const r=JSON.parse(localStorage.getItem(drillKey));
    if(r&&[r.s,r.from,r.to,r.pos].every(Number.isInteger)&&r.from>0&&r.from<=r.pos&&r.pos<=r.to&&r.to<=corpus.data.surahs[r.s-1]?.count)previous=r;
  }catch{}
  drill=previous;
  return `<section class="t-page t-drill"><p class="t-kicker">Coran · Hors ligne</p><h1>Révision</h1>
    <p class="t-lead">Récite de mémoire, puis révèle le verset pour le comparer au texte. Aucun micro nécessaire.</p>
    <div id="drill-body">${previous?`<div class="t-resume"><button class="primary" data-drill="resume">${icon('loop',18)} Reprendre ${previous.s}:${previous.pos}</button><button data-drill="erase">Effacer la reprise</button></div>`:''}
      <form class="t-source" id="drill-plan">
        <label>Sourate<select id="drill-surah">${options}</select></label>
        <div class="t-duo"><label>Premier verset<input id="drill-from" type="number" inputmode="numeric" min="1" max="${max}" required value="${current.a}"></label>
          <label>Dernier verset<input id="drill-to" type="number" inputmode="numeric" min="1" max="${max}" required value="${Math.min(max,current.a+6)}"></label></div>
        <button type="submit" class="primary">Commencer ${icon('arrow',18)}</button>
      </form>${planSection()}
    </div><p class="muted">Texte de Tanzil · <a href="#quran/about">Sources et édition</a></p></section>`;
}
function drillCard(visible=false){
  const c=Quran.reading().corpus,{s,from,to,pos}=drill,v=c.byKey(s+':'+pos);
  const control=(name,label,css='')=>`<button data-drill="${name}" class="${css}">${label}</button>`;
  $('#drill-body').innerHTML=`<div class="t-source"><div class="t-head"><strong>${e(c.data.surahs[s-1].name)} · ${v.key}</strong>
    <span>${pos-from+1} / ${to-from+1}</span></div>
    <progress max="${to-from+1}" value="${pos-from+1}" aria-label="Position dans le passage"></progress>
    <div class="t-reveal" aria-live="polite">${visible?`<p lang="ar" dir="rtl">${e(v.ar)}</p>`:`${icon('quran',40)}<p>Récite le verset ${pos}.</p>`}</div>
    <div class="t-control">${visible?control('hide','Masquer'):control('reveal','Révéler le verset','primary')}
      ${pos>from?control('prev','Précédent'):''}${visible?(pos===to?control('again','Recommencer','primary'):control('next','Suivant','primary')):''}</div>
    ${visible?`<span class="t-plan-slot">${planButton(v.key)}</span>`:''}
    <hr>${control('save','Sauvegarder ma position')} ${control('stop','Choisir un passage')}</div>`;
  $('#drill-body [data-drill]')?.focus({preventScroll:true});
}
function salonMount(page,sub){
  clearTimeout(queryDelay);
  if(!$('#review-run'))reviewRun=null;
  if(page!=='revision')drill=null;
  const live=page==='quran'&&['live','live-intelligent'].includes(sub);
  document.body.dataset.space=live?'direct':page;
  for(const a of document.querySelectorAll('.mobile-nav a')){
    const yes=a.hash.slice(1)===(live?'quran/live-intelligent':page);
    if(yes)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  if(page==='trouver'){
    searchAll();
    $('#t-query').addEventListener('input',()=>{clearTimeout(queryDelay);queryDelay=setTimeout(searchAll,140)});
    $('#t-query').focus({preventScroll:true});
  }
  if(page==='revision'){
    if(!$('#drill-plan')){drill=null;showReview();return;}
    const first=$('#drill-from'),last=$('#drill-to'),surah=$('#drill-surah');
    surah.onchange=()=>{
      const max=QuranData.surahs[+surah.value-1].count;
      first.max=last.max=max;first.value=1;last.value=Math.min(max,7);last.setCustomValidity('');
    };
    first.oninput=last.oninput=()=>last.setCustomValidity('');
    $('#drill-plan').onsubmit=event=>{
      event.preventDefault();
      if(+first.value>+last.value){last.setCustomValidity('Le dernier verset doit suivre le premier ou être identique.');last.reportValidity();return;}
      drill={s:+surah.value,from:+first.value,to:+last.value,pos:+first.value};drillCard();
    };
  }
}
main.addEventListener('click',ev=>{
  const b=ev.target.closest('button');
  if(!b)return;
  if(b.dataset.guide){
    const ids=new Set(savedDossiers().map(d=>d.id));
    if(ids.has(b.dataset.guide))ids.delete(b.dataset.guide);else ids.add(b.dataset.guide);
    try{localStorage.setItem(shelfKey,JSON.stringify([...ids]));route();$('#t-save-guide')?.focus({preventScroll:true})}
    catch{notice('Impossible de garder cette notice sur cet appareil.')}
  }
  if(b.hasAttribute('data-domain')){
    for(const filter of $('#t-domains').children)filter.setAttribute('aria-pressed',String(filter===b));
    searchAll();
  }
  if(drill&&b.dataset.drill){
    switch(b.dataset.drill){
      case 'erase': try{localStorage.removeItem(drillKey);route()}catch{notice('Effacement impossible.')}return;
      case 'stop':route();return;
      case 'save':try{localStorage.setItem(drillKey,JSON.stringify(drill));notice('Position conservée sur cet appareil.')}catch{notice('Enregistrement impossible.')}return;
      case 'next':drill.pos=Math.min(drill.to,drill.pos+1);break;
      case 'prev':drill.pos=Math.max(drill.from,drill.pos-1);break;
      case 'again':drill.pos=drill.from;break;
    }
    drillCard(b.dataset.drill==='reveal');
  }
});
function buildChrome(){
  const brand=`<a href="#home" class="t-brand" aria-label="TURÂTH accueil">${seal}<span>TURÂTH</span><b lang="ar" dir="rtl">تراث</b></a>`;
  $('.brand').outerHTML=brand;
  const tools=`<a class="t-square" href="#trouver" aria-label="Recherche générale">${icon('search')}</a>
    ${nativeEdition?`<a href="/actions/circle" class="t-circle">${icon('circle',20)} <span>Le Cercle</span></a>`:''}`;
  const top=$('.top');
  top.firstElementChild.outerHTML=brand;
  $('#theme').innerHTML=icon('moon',21);
  $('#theme').className='t-square';
  $('#theme').insertAdjacentHTML('beforebegin',tools);
  const menu=$('#main-nav');
  const extra=[['qibla','Direction de la Qibla'],['vertical','Régie verticale'],['fonds','Les fonds'],['quran/live-intelligent','Direct intelligent'],['revision','Révision'],['patrimoine','Patrimoine'],['trouver','Rechercher']];
  if(nativeEdition)extra.push(['/actions/circle','Cercle des savants'],['/actions/pdf','Ouvrir un PDF'],['/actions/audio','Fichier audio']);
  menu.firstElementChild.insertAdjacentHTML('afterend',extra.map(([target,label])=>`<a href="${href(target)}" data-nav="${target}"><span>${label}</span></a>`).join(''));
  const byPage={fonds:'archive',home:'home',qibla:'qibla',trouver:'search',patrimoine:'star',discover:'compass',atlas:'compass',quran:'quran',library:'library',learn:'quran',practice:'practice',people:'circle',audio:'audio',notes:'notes',archives:'archive',favorites:'saved',revision:'loop','quran/live-intelligent':'live','/actions/circle':'circle','/actions/pdf':'pdf','/actions/audio':'audio'};
  for(const a of menu.children){
    const target=a.dataset.nav;
    const label=a.querySelector('span').textContent;
    a.innerHTML=icon(byPage[target]||'star',18)+`<span>${e(label)}</span>`;
    a.addEventListener('click',()=>{document.body.classList.remove('nav-open');$('#mobile-more').setAttribute('aria-expanded','false')});
  }
  const mainLinks=[['home','home','Accueil'],['quran','quran','Coran'],['quran/live-intelligent','live','Direct'],['library','library','Livres'],['qibla','qibla','Qibla']];
  const bar=$('.mobile-nav');
  bar.innerHTML=mainLinks.map(([url,pic,label])=>`<a href="#${url}">${icon(pic)}<span>${label}</span></a>`).join('')+
    `<button type="button" id="mobile-more" aria-expanded="false" aria-controls="main-nav">${icon('more')}<span>Plus</span></button>`;
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&document.body.classList.contains('nav-open')){$('#mobile-more').click();$('#mobile-more').focus()}});
}
buildChrome();
