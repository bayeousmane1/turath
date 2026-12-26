/* Qaṣâ’id : ce que l'on voit, en HTML. Tout texte venu du catalogue, d'une fiche ou d'une saisie passe par e() ; aucun style en ligne, aucun dessin à demander.
   Les médaillons sont des ornements et des silhouettes de lieux, jamais des portraits. */
const QasaidVues=(()=>{
'use strict';
const C=typeof module==='object'?require('./coeur.js'):QasaidCoeur;
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pl=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`,ARABE=/[\u0600-\u06ff]/;

/* ---- Les signes ---- */
const TRAITS={
 retour:'M15 5l-7 7 7 7',suite:'M9 5l7 7-7 7',fleche:'M4 12h15m-6-6 6 6-6 6',valide:'M4.500 12.500l5 5L20 6.500',croix:'M6 6l12 12M18 6 6 18',plus:'M12 5v14M5 12h14',
 chercher:'M20.500 20.500 15.800 15.800M18 10.500a7.500 7.500 0 1 1-15 0 7.500 7.500 0 0 1 15 0Z',
 fichier:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6m-2.500-2.500L12 17l2.500-2.500',
 tous:'M13.500 4.500c.8 4.400 2.600 6.400 7 7.500-4.400 1.100-6.200 3.100-7 7.500-.8-4.400-2.600-6.400-7-7.500 4.400-1.100 6.200-3.100 7-7.500ZM5 3v4M3 5h4M5 17v4M3 19h4',
 kurel:'M3 10.500v3M6.500 8v8M10 4v16M13.500 7v10M17 5.500v13M20.500 9.500v5',
 rajass:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500M8.500 21.500h7',
 groupe:'M15 8.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6.500 19v-1a5.500 5.500 0 0 1 11 0v1M7.400 9.300a2.300 2.300 0 1 1-1.700-3.800M1.500 17v-.6a3.700 3.700 0 0 1 3.600-3.700M16.600 9.300a2.300 2.300 0 1 0 1.700-3.800M22.500 17v-.6a3.700 3.700 0 0 0-3.600-3.700',
 nuage:'M7.500 17.500H7A4.500 4.500 0 0 1 6.400 8.500a6 6 0 0 1 11.500 1.300 3.900 3.900 0 0 1-.4 7.700h-1M12 11.500v9m-3-3 3 3 3-3',
 stock:'M12 3.500v11.500m-4-4 4 4 4-4M4 15v4a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-4',
 partager:'M18 8a2.700 2.700 0 1 0-2.700-2.700A2.700 2.700 0 0 0 18 8ZM6 14.700A2.700 2.700 0 1 0 3.300 12 2.700 2.700 0 0 0 6 14.700ZM18 21.400a2.700 2.700 0 1 0-2.700-2.700 2.700 2.700 0 0 0 2.700 2.700ZM8.400 13.400l7.200 4M15.600 6.700l-7.200 4',
 boucle:'M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20m-3.500-3.500L20 6l-3.500 3.500M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4m3.500 3.500L4 18l3.500-3.500',
 garde:'M6.500 4.500A1.500 1.500 0 0 1 8 3h8a1.500 1.500 0 0 1 1.500 1.500V20.500L12 16.500 6.500 20.500z',
 lune:'M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500Z',info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5.500M12 7.500v.3',
 corbeille:'M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13.500h9l1-13.500M10.500 11v5.500m3-5.500v5.500',appareil:'M8 2.500h8A1.500 1.500 0 0 1 17.500 4v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500ZM10.500 18.500h3',
 recommencer:'M4 12a8 8 0 1 0 2.600-5.900M6.500 2.500v4h4'
},PLEINS={
 jouer:'M8 5.300v13.400a.9.900 0 0 0 1.400.750l10.300-6.700a.9.900 0 0 0 0-1.500L9.400 4.550A.9.900 0 0 0 8 5.300Z',pause:'M7 4.500h3.200a.5.500 0 0 1 .5.500v14a.5.500 0 0 1-.5.500H7a.5.500 0 0 1-.5-.5V5a.5.500 0 0 1 .5-.5ZM13.800 4.500H17a.5.500 0 0 1 .5.500v14a.5.500 0 0 1-.5.500h-3.200a.5.500 0 0 1-.5-.5V5a.5.500 0 0 1 .5-.5Z',
 avant:'M4.500 4.500h2.300v15H4.500zM19.500 5.600v12.800a.7.700 0 0 1-1.100.580L9 12.600a.7.700 0 0 1 0-1.200l9.400-6.400a.7.700 0 0 1 1.100.600Z',apres:'M17.200 4.500h2.300v15h-2.300zM4.500 5.600v12.800a.7.700 0 0 0 1.100.580L15 12.600a.7.700 0 0 0 0-1.200L5.600 5a.7.700 0 0 0-1.100.600Z',
 bas:'M5.500 8.500h13a.5.500 0 0 1 .4.800l-6.500 8a.5.500 0 0 1-.8 0l-6.500-8a.5.500 0 0 1 .4-.8Z',marque:TRAITS.garde
};
const signe=(n,t=22)=>`<svg class="qs-s" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"${PLEINS[n]?' fill="currentColor"':' fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"'}><path d="${PLEINS[n]||TRAITS[n]}"/></svg>`;
/* L'étoile à huit branches : deux carrés croisés, comme sur les carreaux. */
const ETOILE='M22 1.500l6 6h8.500v8.500l6 6-6 6v8.500H28l-6 6-6-6H7.500V28l-6-6 6-6V7.500H16Z';
const VERIFIE='M22 4l4.600 3.300 5.600-.3 1.500 5.400 4.700 3.100L36.500 22l1.900 6.500-4.700 3.100-1.500 5.400-5.600-.3L22 40l-4.600-3.300-5.600.3-1.500-5.400-4.700-3.100L7.500 22l-1.900-6.500 4.700-3.100L11.800 7l5.600.3Z';
const tuile=(dedans,css='')=>`<svg class="qs-etoile ${css}" viewBox="0 0 44 44" aria-hidden="true"><path d="${ETOILE}"/>${dedans}</svg>`;
const ONDELETTE='<path class="qs-trait" d="M11.500 20.500v3M14.500 18.500v7M17.500 15.500v13M20.500 18v8M23.500 13.500v17M26.500 17v10M29.500 18.500v7M32.500 20.500v3"/>';
const dans=(n,t=20)=>`<svg x="${22-t/2}" y="${22-t/2}" width="${t}" height="${t}" viewBox="0 0 24 24" class="qs-trait"><path d="${TRAITS[n]}"/></svg>`;
const badge=n=>`<span class="qs-badge"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="${ETOILE}"/><path class="qs-trait" d="M22 6l4.600 4.600H33.400V17.400L38 22l-4.600 4.600v6.800H26.600L22 38l-4.600-4.600H10.600V26.600L6 22l4.600-4.600V10.600H17.400Z"/></svg><b>${n>9?n:'0'+n}</b></span>`;
/* L'égaliseur de la voix qui récite : des barres, immobiles à l'arrêt et pour qui préfère moins de mouvement. */
const egaliseur='<span class="qs-egal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>';

/* ---- Les médaillons ---- */
const HUES=[['#2b7a58','#0b3d2c'],['#3b6fb4','#122f63'],['#239088','#08484a'],['#e2993a','#a35a0d'],['#a8374f','#560f22'],['#7a57a8','#36215f'],['#5c7683','#22343d'],['#8a8a35','#434410']];
const n2=x=>+x.toFixed(2),tourne=(n,x,dec=0)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${n2(360/n*i+dec)})">${x}</g>`).join('');
const branches=(n,saut,r)=>{const p=i=>{const a=(2*i/n-.5)*Math.PI;return n2(r*Math.cos(a))+' '+n2(r*Math.sin(a))};return Array.from({length:n},(_,i)=>`M${p(i)}L${p(i+saut)}`).join('')};
const ligne=(d,t=1.700)=>`<path d="${d}" stroke-width="${t}"/>`,plein=d=>`<path d="${d}" class="qs-plein"/>`;
const ORNEMENTS=[
 /* une grande mosquée et ses minarets, en silhouette */
 `<g class="qs-plein"><path d="M-36 25h72v20h-72z"/><path d="M-13 26v-5C-13 12-5 11 0 4 5 11 13 12 13 21v5ZM-5.500 12v-23h-1.700v-3h1.700v-9h-2v-3h15v3h-2v9h1.700v3H5.500v23ZM-4.200-27.500v-3.700h8.400v3.700ZM-4.200-32C-4.200-36.500-1-37.500 0-42 1-37.500 4.200-36.500 4.200-32ZM-25.500 26V8.500h-1.300V6.300h1.300V-1h7v7.300h1.300v2.200h-1.300V26ZM-25.500-2.200C-25.500-6-22.700-7-22-10.500-21.300-7-18.500-6-18.500-2.200ZM18.500 26V8.500h-1.300V6.300h1.300V-1h7v7.300h1.300v2.200h-1.300V26ZM18.500-2.200C18.500-6 21.300-7 22-10.500 22.700-7 25.500-6 25.500-2.200Z"/></g><g class="qs-creux"><path d="M-3.700 42V32.500C-3.700 28.500-1 28 0 25.500 1 28 3.700 28.500 3.700 32.500V42ZM-1.300 8V1.500C-1.300 0-.4-.3 0-1.500.4-.3 1.300 0 1.300 1.500V8ZM-1.300-15.500v-5C-1.300-22-.4-22.300 0-23.500.4-22.300 1.300-22 1.300-20.500v5ZM-16 38v-5.500C-16 30-14.500 29.500-14 28 -13.500 29.500-12 30-12 32.500V38ZM12 38v-5.500C12 30 13.500 29.500 14 28 14.500 29.500 16 30 16 32.500V38Z"/></g>`,
 tourne(8,ligne('M0-34C8-28 11-21 0-12-11-21-8-28 0-34Z'))+tourne(8,ligne('M0-26v7M-3-24 0-20.500 3-24',1.300)+`<circle cy="-28.500" r="1.500" class="qs-plein"/>`,22.5),
 tourne(8,ligne('M0-35C6-30 13-29 13-22.500 13-17.500 6.500-17.500 6.500-21.500M0-35C-6-30-13-29-13-22.500-13-17.500-6.500-17.500-6.500-21.500')+plein('M0-30C2.500-27.500 2.500-25 0-22.500-2.500-25-2.500-27.500 0-30Z'))+`<circle r="12.500" stroke-width="1.500"/>`,
 ligne(branches(8,3,34),4)+`<g class="qs-fil">${ligne(branches(8,3,34),1.500)}</g><circle r="35.500" stroke-width="1.200"/>`,
 tourne(8,ligne('M0-35C7-30 9-24 0-17-9-24-7-30 0-35Z')+plein('M0-30.500C3-27.500 3-25 0-22-3-25-3-27.500 0-30.500Z'))+tourne(8,plein('M0-15.500C4-12 4-8 0-3.500-4-8-4-12 0-15.500Z'),22.5)+`<circle r="3" class="qs-plein"/>`,
 ligne(branches(12,5,34),3.200)+`<g class="qs-fil">${ligne(branches(12,5,34),1.100)}</g>`+tourne(12,plein('M0-13.500C2.500-11 2.500-8 0-4.500-2.500-8-2.500-11 0-13.500Z')),
 tourne(6,ligne('M0-35C9-31 14-20 0-8-14-20-9-31 0-35Z')+plein('M0-28C4-24 4-19 0-14.500-4-19-4-24 0-28Z'))+tourne(6,ligne('M0-31v6M-4.500-27.500C-3-23.500 3-23.500 4.500-27.500',1.400),30),
 tourne(4,ligne('M-24.500-24.500h49v49h-49z',0)+ligne('M-22-34V-22H-34M-22-22 0 0',1.300))+ligne('M0-35 35 0 0 35-35 0ZM-25-25H25V25H-25Z',1.800)+tourne(8,plein('M0-20C4-15 4-9 0-3-4-9-4-15 0-20Z'))
];
const MAITRES={'cheikh-ahmadou-bamba':[0,0],'el-hadj-malick-sy':[1,1],'cheikh-ibrahim-niass':[2,2],'seydina-limamou-laye':[3,3],'imam-al-ghazali':[4,4],'mame-diarra-bousso':[5,6],'cheikh-saad-bouh':[6,5],'sidi-al-mukhtar-al-kunti':[3,7],'cheikh-ahmad-at-tijani':[7,1],'cheikh-abdelkader-al-jilani':[1,5],'al-junayd':[0,4],'rabia-al-adawiyya':[4,2]};
const hasard=s=>{let h=7;for(const c of String(s))h=(h*31+c.codePointAt(0))>>>0;return h};
function medaillon(id){
 const h=hasard(id),[t,o]=MAITRES[id]||[h%HUES.length,1+(h>>>4)%(ORNEMENTS.length-1)];
 return `<svg class="qs-medaillon" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48.500" class="qs-anneau"/><circle r="42.500" fill="url(#qs-t${t})"/><circle r="39.500" class="qs-lisere"/><g class="qs-orne" clip-path="url(#qs-rond)" fill="none" color="${HUES[t][1]}">${ORNEMENTS[o]}</g><path d="M-33-14C-29-29-15-38 2-37-14-32-25-23-28-8-29-5-34-9-33-14Z" class="qs-reflet"/></svg>`
}
/* Les dégradés partagés par toute la page : un seul exemplaire, invisible. */
const defs=`<svg class="qs-defs" width="0" height="0" aria-hidden="true"><defs>${HUES.map(([a,b],i)=>`<radialGradient id="qs-t${i}" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('')}<linearGradient id="qs-or" gradientUnits="userSpaceOnUse" x1="-36" y1="-36" x2="36" y2="40"><stop offset="0" stop-color="#f7e2a4"/><stop offset=".5" stop-color="#d9b058"/><stop offset="1" stop-color="#f0d183"/></linearGradient><linearGradient id="qs-or44" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="40" y2="42"><stop offset="0" stop-color="#f5dd98"/><stop offset=".55" stop-color="#cfa349"/><stop offset="1" stop-color="#ba8c33"/></linearGradient><linearGradient id="qs-vert44" gradientUnits="userSpaceOnUse" x1="8" y1="2" x2="36" y2="42"><stop offset="0" stop-color="#14664a"/><stop offset="1" stop-color="#062f22"/></linearGradient><clipPath id="qs-rond"><circle r="38.500"/></clipPath></defs></svg>`;

/* ---- L'accueil ---- */
const bouton=(op,dedans,css='',plus='')=>`<button type="button" data-qs="${e(op)}"${css?` class="${css}"`:''}${plus}>${dedans}</button>`;
const nomDit=n=>` aria-label="${e(n)}"`,enfonce=x=>` aria-pressed="${!!x}"`;
const puces=(style,noms={tous:'Tous',kurel:'Kurel · Groupe',rajass:'Rajass · Solo'},op='style')=>['tous','kurel','rajass'].filter(s=>noms[s]).map(s=>bouton(op+':'+s,signe(s,19)+`<span>${e(noms[s])}</span>`,'',enfonce(s===style))).join('');
const maitres=(l,choisi)=>l.map(m=>bouton('maitre:'+m.id,medaillon(m.id)+`<span>${e(m.nom)}</span>`,m.n?'':'qs-vide',enfonce(m.id===choisi)+(m.n?'':nomDit(m.nom+', aucune qaṣîda publiée pour l’instant')))).join('');
const horsLigne=(t='Hors-ligne')=>`<span class="qs-prete">${signe('valide',15)} ${t}</span>`;
/* x : {q, voie, place (vers où l'on en est, ou -1), prete, dans (son recueil et son rang, s'il y a lieu)} */
function hero(x,coins){
 const {q,place}=x,n=q.vers,vers=Math.max(0,place),fini=place===n-1,neuve=place<0;
 return `<section class="qs-une qs-emeraude" aria-labelledby="qs-une-t">${coins}
 <div class="qs-une-haut"><b class="qs-ruban">${e([x.voie,pl(q.voix.length,'voix','voix')].filter(Boolean).join(' · '))}</b>${x.prete?`<span class="qs-voile">Hors-ligne ${signe('valide',16)}</span>`:''}</div>
 ${x.dans?`<p class="qs-une-dans">${e(x.dans)}</p>`:''}<h2 id="qs-une-t">${e(q.titre)}</h2>
 <p>Synchro vers par vers · ${e(C.decompte(q.voix,' & '))}</p>
 <p class="qs-une-ou">${neuve?`${pl(n,'vers','vers')} · Commencer`:`Vers ${vers+1} / ${n} · ${fini?'Recommencer':'Reprendre'}`}</p>
 ${neuve?'':`<progress max="${n}" value="${vers+1}"${nomDit(`Vers ${vers+1} sur ${n}`)}></progress>`}
 <div class="qs-duo">${bouton('lancer:'+q.id,`Écouter & Suivre ${signe('fleche',19)}`,'qs-or')}<a class="qs-clair" href="#qasaid/${e(q.id)}/voix">Choisir la voix ${signe('bas',15)}</a></div></section>`
}
/* Les noms d'une ligne : le titre, son écriture arabe à côté quand la place le permet, et le nom sous lequel on la connaît aussi. */
const noms=(x,plus='')=>`<span class="qs-noms"><strong>${e(x.titre)}${plus}</strong>${x.arabe?`<bdi class="qs-ar-t" lang="ar" dir="rtl">${e(x.arabe)}</bdi>`:''}</span>${x.aussi?`<small class="qs-aussi">${e(x.aussi)}</small>`:''}`;
const FEUILLETS='<path class="qs-trait" d="M13.500 14h17M13.500 19.300h17M13.500 24.700h17M13.500 30h10"/>';
/* x : {q, nom, etat ('prete', 'partielle', …), joue ; dans un recueil : rang (son numéro), ou (« Vers 12 / 40 », si elle est commencée) ;
   sortie de son recueil par une recherche : dans (« Titre du recueil · partie 3 / 30 ») ; aimee : elle est dans les favoris} */
const SIGNET=` <i class="qs-aimee" role="img"${nomDit('Dans tes favoris')}>${signe('marque',15)}</i>`;
function carte(x){
 const {q}=x,sous=x.rang?[pl(q.vers,'vers','vers'),C.decompte(q.voix)]:[pl(q.voix.length,'voix','voix'),C.decompte(q.voix)];
 return `<article class="qs-carte" data-q="${e(q.id)}"><a href="#qasaid/${e(q.id)}">${x.rang?badge(x.rang):tuile(ONDELETTE)}<span>${noms(q,x.aimee?SIGNET:'')}${x.dans?`<small class="qs-dans">${e(x.dans)}</small>`:''}<small>${e(sous.join(' · '))}</small>${x.ou?`<small class="qs-etape">${e(x.ou)}</small>`:''}${x.nom?`<small class="qs-qui">${e(x.nom)}</small>`:''}</span></a>
 ${x.etat==='prete'?horsLigne():`<a class="qs-prendre" href="#qasaid/${e(q.id)}/voix"${nomDit(`${q.titre} : choisir une voix à garder sur l’appareil`)}>${signe('stock',24)}</a>`}
 ${bouton((x.joue?'lire':'lancer:'+q.id),`<i>${signe(x.joue==='lecture'?'pause':'jouer',19)}</i>`,'qs-petit',nomDit(x.joue==='lecture'?'Mettre en pause':'Écouter '+q.titre))}</article>`
}
/* Tout un recueil en une ligne. x : {r, l (celles des siennes qui répondent aux filtres), nom, prete, vers (celle que « Écouter » ouvre), joue} */
function recueil(x){
 // « 12 parties sur 30 » quand l'œuvre en compte davantage que ce qui est publié ; « 3 sur 12 parties » quand un filtre n'en retient que quelques-unes.
 const {r,l}=x,g=C.GENRES[r.genre],n=r.l.length,sous=l.length<n?`${l.length} sur ${pl(n,g.un,g.des)}`:pl(n,g.un,g.des)+(r.total>n?` sur ${r.total}`:'');
 return `<article class="qs-carte qs-recueil" data-r="${e(r.id)}"><a href="#qasaid/recueil/${e(r.id)}">${tuile(FEUILLETS)}<span>${noms(r)}<small>${e(sous)}</small>${x.nom?`<small class="qs-qui">${e(x.nom)}</small>`:''}</span>${signe('suite',20)}</a>
 ${x.prete?horsLigne():''}
 ${bouton((x.joue?'lire':'lancer:'+x.vers.id),`<i>${signe(x.joue==='lecture'?'pause':'jouer',19)}</i>`,'qs-petit',nomDit(x.joue==='lecture'?'Mettre en pause':`Écouter ${r.titre} : ${x.vers.titre}`))}</article>`
}
/* La suite d'une liste longue : elle arrive d'elle-même quand on approche du bas ; le bouton sert au clavier et au lecteur d'écran. */
const encore=n=>`<div class="qs-encore" id="qs-encore">${bouton('encore-liste',`Afficher la suite ${signe('bas',14)}`,'qs-lien')}<small>${n>1?`Encore ${n} lignes`:'Encore une ligne'}</small></div>`;
/* Dans le lecteur, pour une qaṣîda d'un recueil : où l'on est, puis, sous le texte, ses voisines. x : {r, rang, avant, apres} */
const fil=(x,qui)=>`<p class="qs-chemin">${qui?`<em>${e(qui)}</em>`:''}<a href="#qasaid/recueil/${e(x.r.id)}">${e(x.r.titre)}</a><span>${C.GENRES[x.r.genre].rang} ${x.rang}${x.r.total?' / '+x.r.total:''}</span></p>`;
function voisines(x){
 const une=(q,sens)=>q?bouton('partie:'+q.id,`${sens<0?signe('retour',20):''}<span><small>${C.nomVoisine(x,sens)}</small><strong>${e(q.titre)}</strong></span>${sens>0?signe('suite',20):''}`,sens>0?'qs-apres':''):'';
 return x.avant||x.apres?`<nav class="qs-voisines" aria-label="${e(x.r.titre)}">${une(x.avant,-1)}${une(x.apres,1)}</nav>`:''
}

/* ---- Le lecteur ---- */
const demis=v=>[v[0],v[1]].filter(s=>s&&s.trim());
/* Un vers : ses deux moitiés l'une à côté de l'autre quand la place le permet, sinon l'une sous l'autre, en escalier. */
function moities(v){
 const l=demis(v),ar=ARABE.test(l.join(''));
 return `<div class="${ar?'qs-ar" lang="ar" dir="rtl':'qs-lat" dir="auto'}"><span${l.length<2?' class="qs-seul"':''}>${l.map(s=>`<b>${e(s)}</b>`).join('<i aria-hidden="true"></i>')}</span></div>`
}
const vers=(v,i,n)=>`<article class="qs-vers" id="qs-v${i+1}" data-v="${i}">${bouton('vers:'+i,'','qs-touche',nomDit('Écouter le vers '+(i+1)))}
 <small class="qs-num">Vers ${i+1} / ${n}</small>${moities(v)}${v[2]?`<p class="qs-phon">${e(v[2])}</p>`:''}${v[3]?`<p class="qs-trad">${e(v[3])}</p>`:''}${v[4]?`<p class="qs-wolof" lang="wo">${e(v[4])}</p>`:''}
 <span class="qs-cote" aria-hidden="true"><i>${signe('jouer',17)}</i>${signe('nuage',23)}</span></article>`;
const teteActive=(i,coins,dit='Actif')=>`${coins}<div class="qs-act-haut">${badge(i+1)}<span class="qs-voile">${e(dit)}</span></div>`;
const piedActif=(i,marque)=>`<div class="qs-act-bas"><span class="qs-sync">${signe('kurel',16)}<b></b></span>${bouton('marquer:'+i,signe(marque?'marque':'garde',20),'qs-carre',enfonce(marque)+nomDit('Marquer ce vers'))}${bouton('passage:'+i,signe('boucle',20),'qs-carre',nomDit('Répéter un passage à partir de ce vers'))}${bouton('partager:'+i,signe('partager',20),'qs-carre',nomDit('Partager ce vers'))}</div>`;
/* Les deux styles gardent leur place ; celui qui récite s'ouvre et montre le nom de la voix. */
function bascule(f,v){
 const c=C.compter(f.voix);
 return ['kurel','rajass'].filter(s=>c[s]).map(s=>s===v.style
  ?`<a class="qs-pilule qs-choisie" href="#qasaid/${e(f.id)}/voix" aria-current="true"${nomDit(`Voix choisie : ${C.STYLES[s].nom}, ${v.nom}. Changer de voix`)}>${signe(s,20)}<span class="qs-nom"><em>${C.STYLES[s].nom}<i> · ${pl(c.voix,'voix','voix')}</i>${c.voix>1?'<i> en tout</i>':''}</em><b>${e(v.nom)}</b></span>${signe('bas',12)}<small>${pl(c.voix,'voix','voix')}</small></a>`
  :bouton('bascule:'+s,signe(s,20)+`<span>${C.STYLES[s].nom}</span>`,'qs-pilule',nomDit(`Passer à une voix ${C.STYLES[s].nom}, au même vers`))).join('')
}
const poche=(f,e1)=>`<a class="qs-pilule qs-poche" href="#qasaid/${e(f.id)}/voix"${nomDit(e1.etat==='prete'?'Cette voix est gardée en entier sur l’appareil':`Cache automatique : ${e1.pour} % de cette voix est gardé sur l’appareil`)}><span${e1.etat==='prete'?' class="qs-mot"':''}>${e1.file==='en-cours'?`${signe('stock',16)}<span>${e1.pour} %</span>`:e1.etat==='prete'?`Hors-<span>ligne ${signe('valide',14)}</span>`:`Cache <span>auto ${signe('valide',14)}</span>`}</span></a>`;
const chiffre=v=>String(v).replace('.',',');
const vitesse=v=>chiffre(Number.isInteger(v)||v===1.1||v===.9?v.toFixed(1):v)+'×';
/* Au-dessus de la console, de bas en haut : ce qu'il y a à dire, une voix gardée quand le réseau manque, le retour au vers. Seule une coupure s'annonce au lecteur d'écran, sans couvrir la récitation. */
const console_=(d,r,coins)=>`<section class="qs-console" aria-label="Lecture">${coins}<div class="qs-dessus"><button type="button" id="qs-retour" data-qs="retour" hidden></button><button type="button" id="qs-secours" data-qs="" hidden></button><p class="qs-dit" id="qs-dit"></p><p class="qs-annonce" id="qs-annonce" role="status"></p></div>
 <div class="qs-fil-temps"><output id="qs-t" aria-live="off">${C.temps(0)}</output><div class="qs-onde"><canvas></canvas><span><canvas></canvas></span><input type="range" id="qs-curseur" min="0" max="${d.duree}" step="100" value="0"${nomDit('Place dans la récitation')}><b id="qs-bulle" hidden></b></div><span>${C.temps(d.duree)}</span></div>
 <div class="qs-rang">${bouton('fois',signe('boucle',19)+'<span></span>','qs-puce')}${bouton('pas:-1',signe('avant',27),'qs-saut',nomDit('Vers précédent'))}${bouton('lire',`<i>${signe('jouer',31)}</i>`,'qs-lire',nomDit('Écouter'))}${bouton('pas:1',signe('apres',27),'qs-saut',nomDit('Vers suivant'))}${bouton('vitesse','<span></span>','qs-puce')}</div></section>`;
const entete=(retour,ou,titre,sous,droite)=>`<header class="qs-haut"><a class="qs-rond" href="${e(retour)}"${nomDit(ou)}>${signe('retour',22)}</a><div><h1>${e(titre)}</h1><p>${sous}</p></div>${droite}</header>`;
/* D'où viennent le texte et les voix : visible de tous, avec l'accord donné. */
const provenance=f=>`<details class="qs-dou"><summary>D’où viennent ce texte et ces voix</summary><dl><dt>Texte</dt><dd>${e(f.source.texte)}</dd>${f.source.traduction?`<dt>Traduction</dt><dd>${e(f.source.traduction)}</dd>`:''}${f.source.droits?`<dt>Droits</dt><dd>${e(f.source.droits)}</dd>`:''}${f.relecteur?`<dt>Relecture</dt><dd>${e(f.relecteur)}</dd>`:''}${f.voix.map(v=>`<dt>${C.STYLES[v.style].nom} · ${e(v.nom)}</dt><dd>${e(v.source)}<br>${e(v.accord)}</dd>`).join('')}</dl></details>`;

/* ---- Voix & Hors-ligne ---- */
const anneau=(p,dedans)=>`<svg class="qs-anneau-p" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19.500"/><circle cx="22" cy="22" r="19.500" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 22 22)"/></svg>${dedans}`;
const POURQUOI={faux:'reçu abîmé, à reprendre',absent:'pas en ligne pour l’instant',place:'plus de place sur l’appareil','réseau':'connexion coupée'};
/* Ce que dit la ligne sous le nom : si elle récite, la durée, puis l'état. */
function etatVoix(v,x,joue=false){
 const debut=[joue&&'En lecture',v.origine,x.dits<x.vers?`${x.dits} vers sur ${x.vers}`:'Vers par vers',C.minutes(v.duree)].filter(Boolean),mo=C.mo(x.poids);
 return [...debut,x.etat==='prete'?'100 % hors-ligne ✓':x.file==='attente'?'en attente':x.file==='en-cours'?(x.coupee?`connexion coupée, reprend seule · ${x.pour} %`:`téléchargement ${x.pour} %`):x.file==='pause'?`en pause à ${x.pour} %`:x.file==='arret'?(POURQUOI[x.erreur]||'arrêté')+` · ${x.pour} %`:x.n?`${mo} · ${x.pour} % gardés`:mo].join(' · ')
}
/* Toucher une voix la choisit ; toucher celle qui est choisie l'écoute, ou la met en pause. */
/* Une clé qui ne change que si la carte doit être refaite ; les pourcentages, eux, se mettent à jour sur place. */
const cleVoix=(v,x,choisie,joue)=>[choisie,choisie&&joue,x.etat,x.file,x.erreur,x.n>0].join('/');
function voix(v,x,choisie,joue,coins){
 const file=x.file,marche=file==='en-cours'||file==='attente',long=C.mo(x.poids-x.octets);
 const cote=x.etat==='prete'?(choisie?`<span class="qs-verifie"${nomDit('Gardée en entier sur l’appareil')} role="img"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="${VERIFIE}"/><path class="qs-trait" d="M14.500 22.500l5.500 5.500 10-11"/></svg></span>`:horsLigne())
  :marche||file==='pause'||file==='arret'||x.n?bouton((marche?'pause:':'garder-voix:')+v.id,anneau(x.pour,`<b>${marche||file==='pause'||!file?`<span>${x.pour}</span>%`:signe('recommencer',18)}</b>`),'qs-roue',nomDit(marche?`Mettre en pause le téléchargement de ${v.nom}`:`Reprendre le téléchargement de ${v.nom}, ${long}`))
  :bouton('garder-voix:'+v.id,`<i>${signe('stock',21)}</i>`,'qs-petit',nomDit(`Télécharger ${v.nom}, ${long}`));
 return `<article class="qs-voix${choisie?' qs-emeraude':''}${choisie&&joue?' qs-sonne':''}" data-voix="${e(v.id)}" data-cle="${e(cleVoix(v,x,choisie,joue))}">${choisie?coins:''}${bouton(choisie?'battre':'voix:'+v.id,'','qs-touche',enfonce(choisie)+nomDit(`${choisie?'Voix choisie : ':'Choisir '}${C.STYLES[v.style].nom}, ${v.nom}${choisie?joue?'. Mettre en pause':'. Écouter':''}`))}
 ${tuile(dans(v.style==='kurel'?'groupe':'rajass'),'qs-creuse')}<div><strong>${e(v.nom)}</strong><small class="qs-ligne">${e(etatVoix(v,x,choisie&&joue))}</small>${marche||file==='pause'||file==='arret'?`<span class="qs-gestes">${bouton((marche?'pause:':'garder-voix:')+v.id,marche?'Pause':'Reprendre')}${bouton('annuler:'+v.id,'Annuler')}</span>`:''}</div>
 <span class="qs-cote">${choisie?egaliseur:''}${cote}</span></article>`
}
const NOMS_VOIX=c=>({tous:`Tous (${c.voix})`,...(c.kurel?{kurel:`Kurel · Groupe (${c.kurel})`}:{}),...(c.rajass?{rajass:`Rajass · Solo (${c.rajass})`}:{})});
/* Les voix rangées par style ; etats : (voix) → son état. */
function sections(f,style,etats,choisie,joue,coins){
 return ['kurel','rajass'].filter(s=>(style==='tous'||style===s)&&f.voix.some(v=>v.style===s)).map(s=>{
  const l=f.voix.filter(v=>v.style===s);
  return `<h2 class="qs-titre">${tuile('')}${C.STYLES[s].nom} · ${C.STYLES[s].long} (${l.length})</h2>${l.map(v=>voix(v,etats(v),v.id===choisie,joue,coins)).join('')}`
 }).join('')
}
function basVoix(v,x){
 const reste=C.mo(x.poids-x.octets);
 return `${x.etat==='prete'?bouton('suivre',`${signe('jouer',18)} Écouter & Suivre, même sans Internet`,'qs-or')
  :x.file==='en-cours'||x.file==='attente'?bouton('pause:'+v.id,`${signe('pause',18)} Mettre en pause <span class="qs-pc">${x.pour}</span> %`,'qs-or')
  :bouton('garder-voix:'+v.id,x.n||x.file?`Reprendre le téléchargement (${reste})`:`Télécharger la voix active (${reste})`,'qs-or')}<a class="qs-lien" href="#qasaid/cache">Gérer le cache audio</a>`
}

/* ---- Le cache ---- */
const garde=x=>`<article class="qs-garde">${tuile(dans(x.v.style==='kurel'?'groupe':'rajass'),'qs-creuse')}<div><strong>${e(x.q.titre)}</strong><small>${C.STYLES[x.v.style].nom} · ${e(x.v.nom)}</small><small>${C.mo(x.octets)}${x.etat==='prete'?' · prête hors-ligne':` · ${x.pour} % de la voix`}</small></div>${bouton(`effacer:${x.q.id}/${x.v.id}`,signe('corbeille',22),'qs-rond',nomDit(`Effacer ${x.v.nom}, ${x.q.titre}, ${C.mo(x.octets)}`))}</article>`;
return{e,pl,ARABE,signe,tuile,badge,medaillon,defs,bouton,nomDit,enfonce,puces,maitres,horsLigne,hero,noms,carte,recueil,encore,fil,voisines,demis,moities,vers,teteActive,piedActif,bascule,poche,vitesse,console:console_,entete,provenance,etatVoix,cleVoix,voix,NOMS_VOIX,sections,basVoix,garde,ETOILE}
})();
if(typeof module==='object')module.exports=QasaidVues;
