/* La page des versets : un en-tête épuré, le bandeau de la sourate, des versets aérés, un lecteur réduit.
   Chaque morceau, séparé par « //--- », remplace la fonction du même nom dans quran.js ; le premier s'ajoute devant.
   Le texte du Coran passe tel quel : rien n'est redessiné, retouché ni coupé. */
const LC=LectureCoeur;
let aLire=0,lu=0,gesteRecent=-1e4,suiviPrevu=0,gardePrevue=0,fiche=false,notePrevue=0,noteEcrite=false;
const ETOILE=`<svg class="ql-etoile" viewBox="0 0 48 48" aria-hidden="true"><path d="${LC.etoile(24,22)}"/><circle cx="24" cy="24" r="15.5"/></svg>`;
const FILET=`<i class="ql-filet" aria-hidden="true"><svg viewBox="-12 -12 24 24"><path d="${LC.etoile(0,10)}"/><circle r="2.6"/></svg></i>`;
const rosace=taille=>`<svg class="ql-rosace" viewBox="-24 -24 48 48" width="${taille}" height="${taille}" aria-hidden="true"><path d="${LC.etoile(0,22)}"/><path d="${LC.etoile(0,13.5)}" transform="rotate(22.5)"/><circle r="4"/></svg>`;
const TRAITS={bas:'M6 9l6 6 6-6',haut:'M6 15l6-6 6 6',gauche:'M15 5l-7 7 7 7',droite:'M9 5l7 7-7 7'};
const chevron=(sens,taille=18)=>`<svg class="ql-chevron" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRAITS[sens]}"/></svg>`;
const choix=(k,liste)=>`<div class="ql-choix" role="group">${liste.map(([x,t,dit])=>`<button type="button" data-q="pref" data-k="${k}" data-v="${x}" aria-pressed="${String(state.prefs[k])===String(x)}"${dit?` aria-label="${dit}"`:''}>${t}</button>`).join('')}</div>`;
/* Dans le lecteur réduit, la place est comptée : le récitant y porte son nom d'usage. */
function voix(){const r=state.prefs.reciter;return r?Recitants.court(Recitants.gardable(r)?Recitants.sure(r):r)||reciterName().split(' · ')[0]:'Récitant à choisir'}
/* La voix choisie : la lecture reprend avec elle là où l'on était. Une voix de Warsh s'écoute à part : le texte de cette page suit Hafs. */
async function prendreVoix(id){
 if(Recitants.de(id)?.lecture==='w')return ctx.ecouter(id);
 if(!Recitants.de(id)&&!localVoices.some(r=>r.id===id))return;
 const was=playing&&!audio.paused;if(id!==state.prefs.reciter)stopAudio();state.prefs.reciter=id;save();$('#q-modal')?.close();
 if(!reader){location.hash='#quran/'+state.last;return}
 const suite=aLire;aLire=0;paintReader();if(was||suite)await play(suite||selected);
}
function voixEnLigne(){const z=$('#q-voix-en-ligne');if(z)z.innerHTML=ctx.voix.liste('h',state.prefs.reciter)+`<h2>Lecture de Warsh</h2><p class="q-note">Ces voix s’écoutent dans Écoute & Trajet et dans l’Apprentissage. Le texte de « Lire » suit la lecture de Hafs.</p>`+ctx.voix.liste('w','')}
/* « Juz 1 · Hizb 1 · Page 1 » : si la ligne doit se couper, c'est entre deux repères, jamais entre un mot et son nombre. */
function repereDe(i){const c=getCorpus();return LC.repere(c.division('juz',i),c.division('quarters',i),c.division('pages',i)).replace(/([a-z]) (\d)/g,'$1\u00a0$2')}
function situer(i){const r=$('#q-repere');if(r)r.textContent=repereDe(i)}
/* Un verset devient le verset courant sans que la page soit refaite. */
function marquer(i){
 document.querySelectorAll('.q-verse.q-current').forEach(e=>e.classList.remove('q-current'));
 const page=$('#q-passages .q-page-text');
 if(page){
  // Affichage « Page » : le verset s'éclaire dans le texte, et la fiche qui le suit devient la sienne.
  page.querySelectorAll('.q-page-active').forEach(e=>e.classList.remove('q-page-active'));page.querySelector(`[data-i="${i}"]`)?.classList.add('q-page-active');
  const c=$('#q-passages .q-verse');if(c&&Number(c.dataset.i)!==i&&vAt(i))c.outerHTML=verseCard(vAt(i));
 }
 $('#q-v-'+i)?.classList.add('q-current');situer(i);
}
/* Un appui sur un verset le choisit : ses gestes apparaissent, et la lecture reprendra ici. */
function choisir(i){const v=vAt(i);if(!v||i===selected)return;selected=i;lu=0;state.last=v.key;save();adresser();marquer(i);updateAudio()}
/* Un défilement accompagné, sauf si l'appareil demande moins d'animations. */
function glisse(){return matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}
/* Affichage « Page » : toucher un verset ouvre sa fiche (le sens et les gestes) au-dessus du lecteur, sans quitter la page ; le toucher encore la referme. */
function ficher(i){
 if(i===selected&&fiche){fermerFiche();return}
 const neuve=!fiche;
 fiche=true;choisir(i);$('#quran-space .ql')?.classList.add('ql-apercu');
 if(neuve)pasV?.prendre();
 requestAnimationFrame(()=>degager());
}
function fermerFiche(){if(!fiche)return;fiche=false;$('#quran-space .ql')?.classList.remove('ql-apercu');pasV?.rendre()}
/* Le verset de la fiche reste lisible entre l'en-tête et elle. Le choix se fait ici, et non avec « nearest » :
   tous les moteurs ne comptent pas la marge de défilement pour décider s'il faut bouger. Le navigateur fait ensuite défiler,
   avec pour marges la hauteur réelle de l'en-tête et celle de la fiche. Rend vrai si la fiche est là. */
function degager(allure=glisse()){
 const ql=$('#quran-space .ql'),v=$('#q-passages .q-page-active'),f=$('#q-passages .q-verse'),t=$('#quran-space .q-reader-head');
 if(!fiche||!ql||!v||!f)return false;
 ql.style.setProperty('--ql-fiche',f.offsetHeight+'px');if(t)ql.style.setProperty('--ql-tete',t.offsetHeight+'px');
 // La fiche arrive en glissant : sa place est celle d'après le glissement.
 const a=v.getBoundingClientRect(),glissement=new DOMMatrixReadOnly(getComputedStyle(f).transform).m42||0;
 const bloc=LC.ranger({haut:a.top,bas:a.bottom,tete:t?t.getBoundingClientRect().bottom:0,fiche:f.getBoundingClientRect().top-glissement});
 if(bloc)v.scrollIntoView({block:bloc,behavior:allure});
 return true;
}
/* Le verset voulu vient au milieu de l'écran ; s'il est plus haut que l'écran, on le prend à son début. Dans une page de texte, c'est le verset dans le texte ;
   et quand sa fiche est ouverte, il se range au-dessus d'elle : au milieu de l'écran, elle le couvrirait. */
function montrer(i,allure='instant'){
 const page=state.prefs.layout==='page';if(page&&degager(allure))return;
 const haut=i===rangeStart,e=haut?$('#quran-space'):page?$('#q-passages .q-page-active'):$('#q-v-'+i);
 if(e)e.scrollIntoView({block:haut||e.offsetHeight>innerHeight*.72?'start':'center',behavior:allure});
}
/* À l'ouverture, l'écriture arabe arrive juste après le texte et change la hauteur de la page. Le moteur d'Android garde alors la place ; celui de l'iPhone non :
   le verset voulu glisserait hors de l'écran. On le replace donc, sauf si la page a déjà défilé. */
function placer(i){
 montrer(i);const y=scrollY;
 document.fonts.load('1em TC','بسم').then(()=>requestAnimationFrame(()=>{if(reader&&selected===i&&scrollY===y)montrer(i)}),()=>{});
}
/* Le verset par lequel le bouton du lecteur commence : le verset courant s'il est à l'écran, sinon celui que l'on lit. */
function depart(){const e=$('#q-v-'+selected);if(!e||!lu||lu===selected||!vAt(lu))return selected;const r=e.getBoundingClientRect();return r.bottom>70&&r.top<innerHeight-90?selected:lu}
/* En faisant défiler, on avance dans sa lecture : le repère suit, et « Reprendre » retrouvera cet endroit. */
function suivre(){
 suiviPrevu=0;if(!reader||audioFocus||state.prefs.layout!=='verse')return;
 const cartes=[...document.querySelectorAll('#q-passages .q-verse')];if(!cartes.length)return;
 const i=Number(cartes[LC.enVue(cartes.map(e=>e.getBoundingClientRect().top),innerHeight*.42)].dataset.i);
 if(i===lu||!vAt(i))return;
 lu=i;situer(i);if(!playing)updateAudio();
 clearTimeout(gardePrevue);gardePrevue=setTimeout(()=>{if(reader&&lu&&!playing&&vAt(lu)){state.last=vAt(lu).key;save()}},600);
}
function majSon(){const b=$('.q-player [data-q=vitesse]'),v=LC.dire(state.prefs.speed);if(b){b.textContent=v;b.setAttribute('aria-label','Vitesse de lecture : '+v)}}
/* La feuille « Écoute » : le récitant, la vitesse, la répétition, et les deux autres façons d'écouter. */
function ecoute(){
 dialogType='ecoute';aLire=0;const p=state.prefs,v=vAt(playing||selected),s=sur(v),joue=!!playing&&!audio.paused;
 showModal('Écoute',`<div class="ql-feuille"><p class="ql-ou" id="q-ou">${esc(s.name)} · verset ${v.a}</p>`
  +`<div class="ql-transport">${button('prev',pic('avant',22),'aria-label="Verset précédent"')}${button('toggle-play',pic(joue?'pause':'play',26),`class="q-play-main" data-pause="${!joue}" aria-label="${joue?'Mettre en pause':'Écouter'}"`)}${button('next',pic('apres',22),'aria-label="Verset suivant"')}</div>`
  +`${ctx.present('ecoute')?`<button type="button" class="ql-grand" data-ec="grand:${s.id}:${v.a}"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M8 12h8" stroke-width="2.6"/><path d="M9.5 8.6h5M9.5 15.4h5" stroke-opacity=".55"/></svg><span><b>Suivre en grand écran</b><small>Chaque mot s’éclaire avec la voix</small></span></button>`:''}`
  +`<button type="button" data-q="select-reciter" class="ql-ligne"><span><small>Récitant</small><b>${esc(p.reciter?reciterName():'Choisir un récitant')}</b></span>${chevron('droite')}</button>`
  +`<div class="ql-reglage"><span>Vitesse</span>${choix('speed',LC.VITESSES.map(x=>[x,LC.dire(x)]))}</div>`
  +`<div class="ql-reglage"><span>Répéter chaque verset</span>${choix('repeat',LC.REPRISES.map(x=>[x,x?x+'×':'∞',x?'':'Sans fin']))}</div>`
  +`<div class="ql-reglage"><span>À la fin du verset</span>${choix('mode',[['verse','S’arrêter'],['chain','Enchaîner']])}</div>`
  +check('follow','Suivre le verset à l’écran')
  +`<div class="ql-autres">${button('audio-focus',pic('page',18)+(audioFocus?' Quitter l’écoute immersive':' Écoute immersive'),`aria-pressed="${audioFocus}"`)}${ctx.present('ecoute')?`<button type="button" class="ec-vers" data-ec="ecouter:s:${s.id}">${pic('casque',18)} Écoute &amp; Trajet</button>`:''}</div>`
  +`<p class="ql-dit" id="q-ecoute-dit" role="status"></p><p class="q-note">Les voix en ligne s’écoutent à la demande, avec Internet.</p></div>`);
}
//---
function verseCard(v){
 const p=state.prefs,k=v.key,note=!!state.notes[k];
 return `<article id="q-v-${v.i}" class="q-verse${selected===v.i?' q-current':''}${playing===v.i?' q-playing':''}" data-i="${v.i}">`
  +`<div class="q-verse-top"><span class="q-verse-ref${k.length>5?' ql-long':''}">${ETOILE}<b>${k}</b></span><span class="q-verse-gestes">`
  +button('play',`<span class="ql-lire">${pic('play',19)}</span><span class="ql-pause">${pic('pause',19)}</span>`,`data-i="${v.i}" aria-label="Écouter le verset ${k}"`)
  +button('bookmark',pic('saved',19),`data-i="${v.i}" aria-pressed="${state.saved.includes(k)}" aria-label="Garder le verset ${k}"`)
  +button('partager',pic('partager',19),`data-i="${v.i}" aria-label="Envoyer le verset ${k}"`)
  +(p.layout==='page'?button('fiche-fermer',pic('close',19),'class="ql-fermer" aria-label="Fermer la fiche du verset"'):'')+'</span></div>'
  +(p.ar?`<p class="q-ar" lang="ar" dir="rtl">${esc(v.ar)} <span class="q-ayah-number">۝${LC.chiffres(v.a)}</span></p>`:'')
  +(p.fr&&v.fr?`<p class="q-fr">${esc(v.fr)}</p>`:'')+(p.ph&&v.ph?`<p class="q-ph">${esc(v.ph)}</p>`:'')
  +`<div class="q-verse-actions">${button('explain',pic('star',16)+' Explication',`data-i="${v.i}" class="q-explain"`)}${button('note',pic('notes',16)+`<span>${note?'Ma note':'Note'}</span>`,`data-i="${v.i}" class="ql-note${note?' ql-ecrite':''}" aria-label="Note privée ${k}"`)}</div></article>`;
}
//---
function readerMarkup(){
 const v=vAt(selected),s=sur(v),c=getCorpus(),p=state.prefs,mode=p.layout,tete=mode==='verse'&&rangeStart===s.start,joue=!!playing&&!!audio&&!audio.paused;
 const n=LC.voisins({mode,debut:rangeStart,fin:rangeEnd,sourate:i=>sur(vAt(i)),page:i=>c.division('pages',i)});
 const aller=(x,sens)=>x?`<button type="button" data-q="range-${sens<0?'prev':'next'}" data-i="${x.i}" class="ql-suite${sens<0?'':' ql-apres'}">${sens<0?chevron('gauche'):''}<span>${x.sous?`<small>${esc(x.sous)}</small>`:''}<b>${esc(x.titre)}</b></span>${sens<0?'':chevron('droite')}</button>`:'<span></span>';
 const sous=tete?`${esc(s.place)} · ${s.count} verset${s.count>1?'s':''}`:mode==='page'?`Page ${c.division('pages',selected)} du mushaf`:mode==='focus'?`Verset ${v.a} sur ${s.count}`:`Versets ${rangeStart-s.start+1} à ${rangeEnd-s.start+1} sur ${s.count}`;
 const bandeau=`<div class="ql-bandeau${tete?'':' ql-mince'}">${rosace(34)}<div><h1 lang="ar" dir="rtl">سورة ${esc(s.ar)}</h1><p>${sous}</p></div>${rosace(34)}</div>`;
 const basmala=mode!=='page'&&rangeStart===s.start&&s.id!==1&&s.id!==9?`<p class="q-basmala" lang="ar" dir="rtl">${esc(vAt(1).ar)}</p>`:'';
 const texte=mode==='page'?`<div class="q-page-text" dir="rtl" lang="ar">${Array.from({length:rangeEnd-rangeStart+1},(_,j)=>{const w=vAt(rangeStart+j);return (w.a===1?`<div class="q-page-chapter">سورة ${esc(sur(w).ar)}${w.s!==1&&w.s!==9?`<p>${esc(vAt(1).ar)}</p>`:''}</div>`:'')+`<button type="button" data-q="page-verse" data-i="${w.i}" class="${w.i===selected?'q-page-active':''}">${esc(w.ar)} <span>۝${LC.chiffres(w.a)}</span></button>`}).join('')}</div>${verseCard(v)}`:Array.from({length:rangeEnd-rangeStart+1},(_,j)=>verseCard(vAt(rangeStart+j))).join(FILET);
 return `<div class="ql${audioFocus?' ql-immersif':''}${fiche&&mode==='page'?' ql-apercu':''}" data-mode="${mode}">`
  +`<header class="q-reader-head"><a class="ql-rond q-back" href="#quran" aria-label="Toutes les sourates">${chevron('gauche',22)}</a>`
  +`<button type="button" class="q-reader-title" data-q="info" aria-haspopup="dialog"><strong>${esc(s.name)}${chevron('bas',16)}</strong><span class="ql-repere" id="q-repere">${repereDe(selected)}</span><span class="ql-cache">Ouvrir la fiche de la sourate</span></button>`
  +`<span class="ql-outils">${button('prefs','<b aria-hidden="true">Aa</b>','class="ql-rond" aria-label="Affichage"')}${button('ecoute',pic('casque',21),'class="ql-rond" aria-label="Écoute"')}</span></header>`
  +(audioFocus?`<p class="ql-quitter">${button('audio-focus',pic('close',16)+' Quitter l’écoute immersive','aria-pressed="true"')}</p>`:bandeau)
  +`<div id="q-immersive" ${audioFocus?'':'hidden'}></div><div id="q-passages" ${audioFocus?'hidden':''}>${basmala}${texte}</div>`
  +`<nav class="q-page-nav" aria-label="Suite de la lecture" ${audioFocus?'hidden':''}>${aller(n.avant,-1)}${aller(n.apres,1)}</nav>`
  +`<p class="q-sourcebar" ${audioFocus?'hidden':''}>Texte arabe : Tanzil, écriture othmanienne.${v.fr?' Traduction du sens : Muhammad Hamidullah (aperçu non commercial).':''} <a href="#quran/about">Sources et licences</a></p>`
  +`<div class="ql-pied"><div class="q-player${joue?' ql-joue':''}${playing?'':' ql-vide'}" role="group" aria-label="Lecteur">`
  +button('toggle-play',pic(joue?'pause':'play',22),`class="q-play-main" data-pause="${!joue}" aria-label="${joue?'Mettre en pause':'Écouter'}"`)
  +`<div class="ql-son"><p class="ql-son-titre${p.reciter?'':' ql-sans-voix'}"><span id="q-reciter-label">${esc(voix())}</span><strong id="q-playing-label">Verset ${vAt(playing||selected).key}</strong></p>`
  +`<div class="q-timeline"><input id="q-seek" type="range" min="0" max="1000" value="0" aria-label="Position de lecture"${playing?'':' disabled'}><span class="ql-temps"><span id="q-time">0:00</span> / <span id="q-duration">0:00</span></span></div></div>`
  +`<span class="ql-voisins">${button('prev',pic('avant',19),'aria-label="Verset précédent"')}${button('next',pic('apres',19),'aria-label="Verset suivant"')}</span>`
  +button('vitesse',LC.dire(p.speed),`class="ql-pastille" aria-label="Vitesse de lecture : ${LC.dire(p.speed)}"`)
  +button('ecoute',chevron('haut',20),'class="ql-plus" aria-label="Réglages de l’écoute"')
  +`<p id="q-audio-message" role="status" class="ql-cache"></p></div></div></div>`;
}
//---
function prefs(){
 dialogType='prefs';aLire=0;const p=state.prefs,appli=document.documentElement.dataset.theme||'ivory';
 showModal('Affichage',`<div class="ql-feuille">`
  +`<div class="ql-reglage"><span>Ambiance</span><div class="ql-teintes" role="group">${[['auto','Auto','Comme l’application'],['ivory','Ivoire'],['emerald','Émeraude'],['lapis','Lapis'],['night','Nuit']].map(([k,t,dit])=>`<button type="button" data-q="pref" data-k="theme" data-v="${k}" class="ql-teinte" aria-pressed="${p.theme===k}" aria-label="${dit||t}"><i class="q-${k==='auto'?appli:k}"></i><span>${t}</span></button>`).join('')}</div></div>`
  +`<div class="ql-reglage"><span>Taille du texte arabe <output id="q-size-label">${p.size}</output></span><div class="ql-taille"><span lang="ar" aria-hidden="true">ع</span><input type="range" data-qp="size" min="24" max="68" step="2" value="${p.size}" aria-label="Taille du texte arabe"><span lang="ar" aria-hidden="true">ع</span></div></div>`
  +`<div class="ql-reglage"><span>Disposition</span>${choix('layout',[['verse','Versets','Verset par verset'],['page','Page','Page de texte'],['focus','Un verset','Un seul verset à la fois']])}</div>`
  +check('ar','Texte arabe')+check('fr','Traduction du sens')+check('ph','Translittération')
  +`<p class="ql-dit" id="q-prefs-dit" role="status"></p><p class="q-note">Réglages propres au Coran. Le texte, lui, ne change jamais.</p>${button('close','Terminé','class="q-primary"')}</div>`);
}
//---
function info(){
 const v=vAt(selected),s=sur(v),toutes=getCorpus().data.surahs,avant=toutes[s.id-2],apres=toutes[s.id];dialogType='info';aLire=0;
 showModal(s.name,`<div class="ql-feuille ql-fiche"><p class="q-ar ql-nom" dir="rtl" lang="ar">سورة ${esc(s.ar)}</p><p class="ql-sens">${esc(s.fr)}</p>`
  +`<dl class="q-info"><div><dt>Numéro</dt><dd>${s.id}</dd></div><div><dt>Versets</dt><dd>${s.count}</dd></div><div><dt>Classification</dt><dd>${esc(s.place)}</dd></div><div><dt>Ordre de révélation</dt><dd>${s.rank}</dd></div></dl>`
  +`<form id="q-aller" class="ql-aller" novalidate><span><label for="q-jump">Aller au verset</label><small>${s.count>1?`de 1 à ${s.count}`:'un seul verset'}</small></span><input id="q-jump" type="number" min="1" max="${s.count}" value="${v.a}" inputmode="numeric"><button type="submit" class="q-primary">Aller</button><small id="q-aller-dit" role="alert"></small></form>`
  +`<div class="ql-voisines">${avant?`<a href="#quran/${avant.id}:1">${chevron('gauche')}<span><small>Sourate précédente</small><b>${esc(avant.name)}</b></span></a>`:'<span></span>'}${apres?`<a href="#quran/${apres.id}:1" class="ql-apres"><span><small>Sourate suivante</small><b>${esc(apres.name)}</b></span>${chevron('droite')}</a>`:'<span></span>'}</div>`
  +`<a class="ql-ligne" href="#quran"><span><b>Toutes les sourates</b></span>${chevron('droite')}</a>`
  +`<p class="q-note">Ordre et classification d’après Tanzil ; ils peuvent différer selon les sources, et pour certains versets.</p></div>`);
}
//---
function reciterModal(){
 const v=vAt(aLire||playing||selected);if($('#q-modal')?.open)$('#q-modal').close();
 ctx.voix.choisir({valeur:state.prefs.reciter,lecture:'h',verset:[v.s,v.a],sourate:v.s,locales:localVoices.map(r=>({id:r.id,nom:r.name,sous:r.keys.length+' verset(s) · '+(r.source||'')})),ok:prendreVoix,
  pied:`<a class="rc-lien" href="#quran/collection"><span>Ajouter mes propres récitations</span>${chevron('droite')}</a>`});
}
//---
function setPref(k,val){
 if(!Object.hasOwn(defaults.prefs,k))return;
 const p=state.prefs,permis={theme:['auto','night','ivory','emerald','lapis'],layout:['verse','page','focus'],speed:LC.VITESSES,repeat:LC.REPRISES,mode:['verse','chain']},vues=['ar','fr','ph'];
 if(['size','speed','repeat'].includes(k))val=Number(val);
 if(k==='size')val=Math.max(24,Math.min(68,Math.round(val)||defaults.prefs.size));
 if(permis[k]&&!permis[k].includes(val))return;
 if([...vues,'follow'].includes(k))val=!!val;
 if(vues.includes(k)&&!val&&!vues.some(a=>a!==k&&p[a])){const dit=$('#q-prefs-dit'),c=$(`#q-modal [data-qp="${k}"]`),m='Garde au moins un des trois affichages.';if(c)c.checked=true;if(dit)dit.textContent=m;else n(m);return}
 p[k]=val;save();if(k==='speed'&&audio)audio.playbackRate=val;if(k==='layout')fermerFiche();
 const box=$('#quran-space'),d=$('#q-modal');
 if(reader){
  if(k==='size')box?.style.setProperty('--q-size',val+'px');
  else if(['speed','repeat','mode','follow'].includes(k))majSon();
  else{setRange(selected);paintReader()}
 }else if(box)box.className='q-space q-'+ambiance();
 if(d?.open){d.className='q-modal q-'+ambiance();const o=$('#q-size-label');if(o)o.textContent=p.size}
}
//---
function updateAudio(){
 if(!audio)return;
 const imm=$('#q-immersive');
 if(imm&&audioFocus){const k=String(playing||selected)+'/'+state.prefs.ar+'/'+state.prefs.fr+'/'+state.prefs.ph;if(imm.dataset.key!==k){imm.dataset.key=k;const center=playing||selected,cur=vAt(center);imm.innerHTML=[center-1,center,center+1].filter(i=>vAt(i)?.s===cur.s).map(i=>{const w=vAt(i),now=i===center;return `<article class="q-immersive-card ${now?'active':''}"><p class="q-kicker">${now?'EN COURS · ':''}${esc(w.key)}</p>${state.prefs.ar?`<p dir="rtl" lang="ar" class="q-ar">${esc(w.ar)}</p>`:''}${state.prefs.fr&&w.fr?`<p class="q-fr">${esc(w.fr)}</p>`:''}${state.prefs.ph&&w.ph?`<p class="q-ph">${esc(w.ph)}</p>`:''}${now?button('explain','Explication',`data-i="${i}"`):button('play','Écouter',`data-i="${i}"`)}</article>`}).join('')}}
 const joue=!!playing&&!audio.paused,ici=vAt(playing||depart()),part=playing?LC.avance(audio.currentTime,audio.duration):0;
 const a=$('#q-playing-label'),b=$('#q-time'),d=$('#q-duration'),seek=$('#q-seek'),ou=$('#q-ou');
 if(a)a.textContent=(joue&&audio.readyState<3?'Chargement… ':'Verset ')+ici.key;
 if(ou)ou.textContent=`${sur(ici).name} · verset ${ici.a}`;
 if(b)b.textContent=LC.duree(playing?audio.currentTime:0);
 if(d)d.textContent=LC.duree(playing?audio.duration:0);
 if(seek){seek.disabled=!playing;if(!seek.matches(':active'))seek.value=Math.round(part*1000);seek.style.setProperty('--ql-fait',(part*100).toFixed(1)+'%')}
 const lecteur=$('.q-player');if(lecteur){lecteur.classList.toggle('ql-joue',joue);lecteur.classList.toggle('ql-vide',!playing)}
 for(const p of document.querySelectorAll('[data-q=toggle-play]'))if(p.dataset.pause!==String(!joue)){p.dataset.pause=String(!joue);p.innerHTML=pic(joue?'pause':'play',p.closest('.ql-transport')?26:22);p.setAttribute('aria-label',joue?'Mettre en pause':'Écouter')}
 for(const e of document.querySelectorAll('.q-verse.q-playing'))if(Number(e.dataset.i)!==playing){e.classList.remove('q-playing','ql-en-pause');e.querySelector('[data-q=play]')?.setAttribute('aria-label','Écouter le verset '+vAt(Number(e.dataset.i)).key)}
 const e=playing&&$('#q-v-'+playing);
 if(e){e.classList.add('q-playing');e.classList.toggle('ql-en-pause',audio.paused);e.querySelector('[data-q=play]')?.setAttribute('aria-label',(audio.paused?'Reprendre le verset ':'Mettre en pause le verset ')+vAt(playing).key)}
}
