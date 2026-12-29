/* Heures de prière, dans l'application : le jour, ses rappels, le mois, le Ramadan, les réglages et l'écran de la mosquée.
   Tout est calculé sur l'appareil pour la ville choisie (coeur.js). L'écran donne des heures ; il ne prescrit rien, et quand la
   mosquée affiche autre chose, c'est sur elle que l'on se règle. */
const Priere=(()=>{
'use strict';
const C=PriereCoeur,V=PriereConventions,K=CalendrierCoeur,D=PriereCiel,{MIN}=C,pl=K.pl;
const CLE='turath.prieres.1',ENVOI='turath.prieres.envoi',VU='turath.prieres.vu';
const page=()=>$('#pr-page');
const maj=t=>t.replace(/^./,c=>c.toUpperCase());
/* La ponctuation double ne se retrouve jamais seule au début d'une ligne. */
const insecable=h=>h.replace(/« /g,'«\u00a0').replace(/ (?=[»?!:;])/g,'\u00a0').replace(/([^>]) ·/g,'$1\u00a0·');

/* ---- Les signes ---- */
const trait=d=>`fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}`;
const SIGNES={
 recul:trait('<path d="M14.5 5.5L8 12l6.5 6.5"/>'),
 avance:trait('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
 bas:trait('<path d="M6 9.5l6 6 6-6"/>'),
 reglage:trait('<path d="M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8"/><circle cx="14.5" cy="7.5" r="2.5"/><circle cx="9.5" cy="16.5" r="2.5"/>'),
 lieu:trait('<path d="M12 21.5c-4.4-4.3-7-7.7-7-11.2a7 7 0 0 1 14 0c0 3.5-2.6 6.9-7 11.2z"/><circle cx="12" cy="10.2" r="2.5"/>'),
 viser:trait('<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
 cloche:trait('<path d="M6.2 10.3a5.8 5.8 0 0 1 11.6 0c0 4.7 2 6.2 2 6.2H4.2s2-1.5 2-6.2z"/><path d="M9.7 19.7a2.6 2.6 0 0 0 4.6 0"/>'),
 vibre:trait('<rect x="8.5" y="4.5" width="7" height="15" rx="1.8"/><path d="M5.5 8.5v7M2.8 10v4M18.5 8.5v7M21.2 10v4"/>'),
 reveil:trait('<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.8M4 6.5l3-2.7M20 6.5l-3-2.7M7 18.7L5.5 20.5M17 18.7l1.5 1.8"/>'),
 mosquee:trait('<path d="M3 20.5h18M5 20.5V8.2l1.5-3 1.5 3v12.3M10.5 20.5v-6.3c0-2.7 1.9-3.9 4.5-6.2 2.6 2.3 4.5 3.5 4.5 6.2v6.3M13.3 20.5v-3a1.7 1.7 0 0 1 3.4 0v3"/>'),
 mois:trait('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 16.8h.01M12 16.8h.01"/>'),
 ramadan:trait('<path d="M19 14.8A8 8 0 1 1 10.3 4.5a6.6 6.6 0 0 0 8.7 10.3z"/><path d="M17.5 4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
 image:trait('<path d="M12 14.5V3.8M8.3 7.5L12 3.8l3.7 3.7M7 10.5H5.5v9.7h13v-9.7H17"/>'),
 ecran:trait('<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 17v3.5M12 8v3l2 1.3"/>'),
 qibla:trait('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
 agenda:trait('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16M12 13v5M9.5 15.5h5"/>'),
 lune:trait('<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>'),
 monde:trait('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17"/>'),
 muette:trait('<path d="M8.3 8.4A4.1 4.1 0 0 1 16.1 10v1.6c0 .9.1 1.6.2 2.3M14.6 16.6H6.2c1.2-1.3 1.7-2.5 1.7-5V11M10.3 19.3a1.9 1.9 0 0 0 3.4 0M5 4.5l14 15"/>'),
 sonne:trait('<path d="M6.2 16.6h11.6c-1.2-1.3-1.7-2.5-1.7-5V10a4.1 4.1 0 0 0-8.2 0v1.6c0 2.5-.5 3.7-1.7 5z"/><path d="M10.3 19.3a1.9 1.9 0 0 0 3.4 0"/>'),
 coche:trait('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
 croix:trait('<path d="M6 6l12 12M18 6L6 18"/>'),
 plus:trait('<path d="M12 5v14M5 12h14"/>'),
 moins:trait('<path d="M5 12h14"/>'),
 info:trait('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>'),
 alerte:trait('<path d="M12 4L2.8 19.5h18.4zM12 10v4.5M12 17v.2"/>'),
 crayon:trait('<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/><path d="M14 7l3 3"/>'),
 corbeille:trait('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10 11v5M14 11v5"/>'),
 jouer:trait('<path d="M8.5 6v12l9.5-6z"/>'),
 taire:trait('<path d="M4 10v4h3.5l4.5 4V6L7.5 10zM16 9.5l5 5M21 9.5l-5 5"/>'),
 son:trait('<path d="M4 10v4h3.5l4.5 4V6L7.5 10zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>'),
 chercher:trait('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
 widget:trait('<rect x="4" y="4" width="7" height="7" rx="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.8"/><rect x="4" y="13" width="16" height="7" rx="1.8"/>'),
 pile:trait('<rect x="3.5" y="8" width="15" height="8" rx="2"/><path d="M21 10.5v3M7 10.8v2.4"/>')
};
const signe=(nom,t=22)=>`<svg class="pr-s" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true" ${SIGNES[nom]}</svg>`;
const touche=(op,dedans,classe='',plus='')=>`<button type="button" data-pr="${op}"${classe?` class="${classe}"`:''}${plus}>${dedans}</button>`;
const lien=(vers,dedans,classe='',plus='')=>`<a href="#${vers}"${classe?` class="${classe}"`:''}${plus}>${dedans}</a>`;
const dit=t=>` aria-label="${e(t)}"`;
const embleme=(nom,t=22)=>`<span class="pr-oct" aria-hidden="true">${signe(nom,t)}</span>`;
const bascule=(op,oui,nom)=>`<button type="button" class="pr-bascule" role="switch" aria-checked="${oui}" data-pr="${op}"${dit(nom)}><span></span></button>`;
/* Un choix parmi quelques-uns, tous visibles. */
const choix=(op,l,ici,nom)=>`<div class="pr-choix" role="radiogroup"${dit(nom)}>${l.map(([v,t])=>touche(`${op}:${v}`,e(t),'',` role="radio" aria-checked="${String(v)===String(ici)}"`)).join('')}</div>`;
/* Une ligne de menu : une image, deux lignes de texte, une flèche. « op » commence par # pour un écran. */
const rang=(op,image,titre,sous,plus='')=>{
 const d=`${embleme(image)}<span><strong>${e(titre)}</strong>${sous?`<small>${e(sous)}</small>`:''}</span>${plus||signe('avance',19)}`;
 return op[0]==='#'?lien(op.slice(1),d,'pr-rang'):touche(op,d,'pr-rang');
};

/* ---- Ce qui tient à l'appareil ---- */
let etat=null;
function lire(){
 if(!etat){let t=null;try{t=localStorage.getItem(CLE)}catch{}etat=C.lire(t)}
 return etat;
}
function garder(neuf){
 etat=C.net(neuf);
 try{localStorage.setItem(CLE,JSON.stringify(etat))}catch{notice('Réglage appliqué, mais impossible à garder sur cet appareil.')}
 confier();
}
const deja=()=>{try{return !!localStorage.getItem(VU)}catch{return true}};
const vu=()=>{try{localStorage.setItem(VU,'1')}catch{}};
/* La date de l'hégire et le Ramadan viennent du calendrier de la personne, avec les mois qu'elle a réglés sur l'annonce. */
const hegire=j=>K.hegire(j,Calendrier.lire()),ramadan=j=>hegire(j)?.mois===9;
const lune=j=>{const x=hegire(j);return x&&{jour:x.jour,mois:x.mois,doute:!!moisLunaire(x)?.limite}};

/* ---- Android ---- */
const pont=()=>window.TurathPriere||null;
let serie=0,tel=null,envoi=0;const attentes=new Map;
function demander(o,delai=8000){
 const p=pont();
 if(!p)return Promise.reject(Error('absent'));
 if(!p.onmessage)p.onmessage=ev=>{let r;try{r=JSON.parse(ev.data)}catch{return}const ok=attentes.get(r.i);if(ok){attentes.delete(r.i);ok(r)}else if(!r.i&&r.ok&&'permis' in r){tel=r;rafraichir()}};
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('muet'))},delai);p.postMessage(JSON.stringify({...o,i}))});
}
/* Une demande à Android. Ce qu'il répond de son état (autorisations, sons, widget) est gardé pour l'écran. */
async function android(op,plus={},delai){
 if(!pont())return null;
 try{const r=await demander({op,...plus},delai);if(r.ok&&'permis' in r)tel=r;return r}catch{return null}
}
/* Le téléphone reçoit une année d'heures : il sonne et tient le widget à jour, application fermée. On ne la lui redonne que si quelque
   chose a changé, ou une fois par jour, et jamais pendant que l'on touche l'écran. */
const empreinte=t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return (h>>>0).toString(36)};
const envoye=v=>{try{if(v!=null)localStorage.setItem(ENVOI,v);return localStorage.getItem(ENVOI)||''}catch{return ''}};
async function livrer(){
 clearTimeout(envoi);envoi=0;
 if(!pont())return null;
 const et=lire(),cal=Calendrier.lire(),marque=et.lieu?empreinte(JSON.stringify([et,cal.lune,cal.ailleurs,C.jourDe(et,Date.now())])):'';
 if(marque===envoye())return tel;
 const r=await android('regler',{p:et.lieu?C.paquet(et,Date.now(),ramadan,C.JOURS_PAQUET,lune,K.MOIS):null});
 if(r?.ok)envoye(marque);
 return r;
}
function confier(){if(pont()){clearTimeout(envoi);envoi=setTimeout(livrer,900)}}
/* Une cloche vient d'être allumée : l'année part tout de suite, et la question des notifications se pose maintenant, pas avant. */
async function allumer(){
 if(!pont())return;
 await livrer();
 if(!tel)await android('etat');
 if(tel&&!tel.permis)await android('permis',{},120000);
 rafraichir();
}

/* ---- L'état de l'écran ---- */
let vue={j:null,mois:null,an:0},ici=false,feuilleNom='',feuilleArg='',calage=null,villes=null,trouvees=[],voisines=[],cible='lieu',quete=0,taireGps=null,motGps='',renoncer=null,patience=0,battement=0,signature='',jourPeint=null,mot='',dOu='';
const ouSuisJe=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'';
const pays=cc=>{try{return cc?new Intl.DisplayNames(['fr'],{type:'region'}).of(cc):''}catch{return ''}};
/* Une heure. Estimée, elle porte son signe partout où on la lit. */
const hr=(et,t,estime)=>`<time>${estime?'<i title="Heure estimée" aria-hidden="true">≈</i><span class="pr-vh">environ </span>':''}${C.dire(et,t)}</time>`;
const nomDe=C.nomCourt;
const second=(et,cle)=>et.noms==='deux'?C.PAR_CLE.get(cle).wo:'';
const aCommun=(et,cle)=>!!(et.mosquee.h[cle]||cle==='dhuhr'&&et.mosquee.h.jumua);
/* L'horloge du téléphone et celle de la ville : de combien de minutes elles s'écartent. Android dit ce que marque la sienne : la page
   peut suivre d'autres règles de fuseau que le reste du téléphone. */
function decalage(et,ms){
 const x=C.horaire(et,ms).min-Math.floor(ms/MIN)-(tel?.avance??-new Date(ms).getTimezoneOffset());
 return x-Math.round(x/1440)*1440;
}
/* Le mois lunaire d'un jour, comme le calendrier le connaît : « limite » quand son début est à un jour près. */
const moisLunaire=x=>K.unMois(x.rang,Calendrier.lire());
const PRES='à\u00a0un\u00a0jour\u00a0près';
const dates=(et,j)=>{const x=hegire(j);return [maj(K.direJour(j,'long')),x?K.dateH(x.jour,x.mois,x.an)+(moisLunaire(x)?.limite?' · '+PRES:''):'']};

/* ---- L'écran du jour ---- */
/* Le jour regardé : aujourd'hui, ou celui qu'on a choisi. Le mur, lui, montre toujours aujourd'hui. Un jour choisi la veille et devenu
   aujourd'hui n'est plus un choix : l'écran se remet à suivre l'heure. */
function contexte(et,mur=false){
 const ms=Date.now(),m=C.moment(et,ms,ramadan);
 if(vue.j===m.j)vue.j=null;
 const auj=mur||vue.j==null,j=auj?m.j:vue.j;
 return {ms,m,auj,j,jour:C.jour(et,j,ramadan(j))};
}
const tete=(titre,sous,retour,droite='')=>`<header class="pr-tete">${lien(retour,signe('recul'),'pr-rond',dit('Retour'))}<div><h1>${e(titre)}</h1>${sous?`<p>${e(sous)}</p>`:''}</div>${droite||'<span></span>'}</header>`;
/* Les noms posés dans le ciel font quinze pixels, quelle que soit la taille du dessin (les mêmes règles que --s, dans priere.css). */
const corps=()=>{
 const w=page()?.clientWidth||innerWidth,h=innerHeight/(+getComputedStyle(document.documentElement).getPropertyValue('--lv-zoom')||1);
 const s=innerHeight<=520&&innerWidth>innerHeight?(h-70)*1.06:w>=900?Math.min(.7*w,h):w>=620?Math.min(1.2112*w,640):1.2112*w;
 return +Math.min(20,Math.max(9,15*476/s)).toFixed(1);
};
/* Le texte de l'en-tête descend jusqu'ici dans le dessin (voir le bas de .pr-ciel) : aucun nom ne monte plus haut. */
const TEXTE=224;
/* Le ciel de l'instant, la prochaine prière écrite dedans. Un autre jour garde la lumière de cette heure-ci. */
function heros(et,x){
 const {m,auj,j}=x,l=et.lieu,s=m.suivante,peint=x.ms+(j-m.j)*C.JOUR,g=new Date(j*C.JOUR);
 const dessin=D.scene({p:l,ms:peint,midi:PriereSoleil.meridien(l,j),prieres:C.INSTANTS.map(k=>({cle:k,nom:k==='lever'?'Lever':nomDe(et,k),t:x.jour.t[k]})),suivante:auj?s:null,corps:corps(),texte:TEXTE,id:'prs'});
 return `<section class="pr-ciel${D.nocturne(l,peint)?' pr-ciel-nuit':''}" id="pr-heros" aria-label="${auj?'Prochaine prière':'Le jour choisi'}">${dessin}
  <header class="pr-tete">${lien('home',signe('recul'),'pr-rond',dit('Retour à l’accueil'))}
   <div><h1>Heures de prière</h1>${touche('ville',`${signe('lieu',16)}<span>${e(l.nom)}${l.cc?`<i>, ${e(pays(l.cc))}</i>`:''}</span>${signe('bas',16)}`,'pr-ville',dit(`${l.nom}. Changer de ville`))}</div>
   ${lien('prieres/reglages',signe('reglage'),'pr-rond',dit('Réglages et rappels'))}</header>
  <div class="pr-suite">${auj?`<p class="pr-s-nom">${e(nomDe(et,s.cle))}${second(et,s.cle)?` <span lang="wo">${e(second(et,s.cle))}</span>`:''}${s.j>m.j?' <span>· demain</span>':''}</p><p class="pr-s-heure">${hr(et,s.t,s.estime)}</p><p class="pr-s-reste"><span>dans ${C.duree(m.reste)}</span></p>`
   :`<p class="pr-s-nom">${e(maj(K.JOURS[K.semaineDe(j)]))}</p><p class="pr-s-heure">${g.getUTCDate()}</p><p class="pr-s-mois">${e(g.toLocaleDateString('fr-FR',{month:'long',timeZone:'UTC'}))} · ${e(clarte(et,j))}</p>`}</div></section>`;
}
/* Près des pôles, le Soleil ne fait pas toujours un jour et une nuit : on dit ce qu'il fait, et d'où viennent alors les heures. */
const POLE={nuit:'ne se lève pas',ras:'se lève à peine',jour:'ne se couche pas',bref:'se couche à peine'};
const clarte=(et,j)=>{const {genre,min}=C.clarte(et,j);return genre?`le soleil ${POLE[genre]}`:`${Math.floor(min/60)} h ${String(min%60).padStart(2,'0')} de jour`};
const SONNERIES={'':'éteint',doux:'allumé, sans son',appel:'allumé, avec son',reveil:'allumé, comme un réveil'};
function ligne(et,y,x){
 const {cle}=y;
 if(cle==='lever')return `<li class="pr-l-lever pr-h-lever"><span class="pr-l-pt"></span><span class="pr-l-nom">Lever du soleil</span><span class="pr-l-heure">${hr(et,y.t,y.estime)}</span></li>`;
 const s=x.auj&&x.m.suivante.cle===cle&&x.m.suivante.j===x.j,cours=x.auj&&x.m.courante?.cle===cle&&x.m.courante.j===x.j,quelque=et.cloches[cle]||et.avance[cle]||et.commun[cle]&&aCommun(et,cle);
 const sous=[second(et,cle),y.jumua?'vendredi':''].filter(Boolean).join(' · '),mosquee=y.commun!=null?`<span class="pr-l-mosquee${y.tot?' pr-tot':x.auj&&y.commun<=x.ms?' pr-fini':''}">${y.tot?signe('alerte',15):''}${y.jumua&&et.mosquee.h.jumua?'vendredi':'mosquée'} ${hr(et,y.commun)}${y.tot?'<span class="pr-vh">, avant le début du temps : à revoir</span>':''}</span>`:'';
 return `<li class="${['pr-l','pr-h-'+cle,s?'pr-l-suite':cours?'pr-l-cours':x.auj&&y.t<=x.ms?'pr-l-passe':''].filter(Boolean).join(' ')}">${D.astre(cle)}<div class="pr-l-txt"><p><span class="pr-l-noms"><span class="pr-l-nom">${e(nomDe(et,cle))}</span><span class="pr-l-ar" lang="ar" dir="rtl">${y.ar}</span></span><span class="pr-l-heure">${hr(et,y.t,y.estime)}</span></p>${sous||mosquee?`<p><span class="pr-l-wo">${e(sous)}</span>${mosquee}</p>`:''}</div>
  ${pont()?touche('cloche:'+cle,signe(quelque?{doux:'vibre',reveil:'reveil'}[et.cloches[cle]]||'sonne':'muette',22),'pr-cloche',` aria-pressed="${!!quelque}"`+dit(`Rappel ${nomDe(et,cle)} : ${quelque&&!et.cloches[cle]?'avant la prière':SONNERIES[et.cloches[cle]||'']}`)):''}</li>`;
}
/* La ligne qui nomme la convention s'ouvre d'un toucher : un lecteur d'écran entend la convention, puis ce que la ligne ouvre. */
const VIENNENT='<span class="pr-vh">. D’où viennent ces heures ?</span>';
/* Entre deux prières, une ligne dit l'heure qu'il est : c'est là que l'on en est de la journée. */
const maintenant=(et,x,vers)=>`<li class="pr-l-la pr-h-${vers}"><span class="pr-l-point"></span><span>${hr(et,x.ms)}${x.m.courante?` · ${e(nomDe(et,x.m.courante.cle))} en cours`:x.jour.polaire?'':' · le soleil est levé'}</span></li>`;
function leJour(et,x){
 const l=C.lignes(et,x.j,ramadan(x.j)),[jour,hijri]=dates(et,x.j),mots=jour.split(' '),an=mots.pop(),rang=x.auj?l.filter(y=>y.t<=x.ms).length:-1,li=l.map(y=>ligne(et,y,x)),c=C.convention(et);
 if(x.auj)li.splice(rang,0,maintenant(et,x,l[rang]?.cle||'fajr'));
 if(x.auj&&x.m.suivante.j>x.j)li.push(`<li class="pr-l-lever pr-l-demain pr-h-fajr"><span class="pr-l-pt"></span><span class="pr-l-nom">Demain, ${e(nomDe(et,x.m.suivante.cle))}</span><span class="pr-l-heure">${hr(et,x.m.suivante.t,x.m.suivante.estime)}</span></li>`);
 return `<section class="pr-jour${pont()?'':' pr-muet'}" id="pr-jour" aria-label="Les heures du jour">
  <div class="pr-date">${touche('hier',signe('recul'),'pr-rond',dit('Jour précédent')+(x.j<=x.m.j-366?' disabled':''))}
   ${touche('auj',`<strong>${e(mots.join(' '))} <span>${an}</span></strong>${hijri?`<small>${e(hijri)}</small>`:''}${x.auj?'':'<em>Revenir à aujourd’hui</em>'}`,'pr-d-txt',x.auj?' disabled':dit(`${[jour,hijri].filter(Boolean).join(', ')}. Revenir à aujourd’hui`))}
   ${touche('demain',signe('avance'),'pr-rond',dit('Jour suivant')+(x.j>=x.m.j+366?' disabled':''))}</div>
  <ol class="pr-liste">${li.join('')}</ol>
  ${l.some(y=>y.commun!=null)?touche('commun',`${signe('mosquee',20)}<span>Prière en commun${et.mosquee.nom?` à <b>${e(et.mosquee.nom)}</b>`:' : tes heures'}</span>`,'pr-legende'):''}
  ${l.some(y=>y.estime)?`<p class="pr-note">${signe('info',16)}<span>≈ ${x.jour.polaire?`Ces jours-ci, le Soleil ${POLE[C.clarte(et,x.j).genre]} ici : ces heures sont celles du 45ᵉ parallèle.`:'Ces nuits-ci, le ciel ne devient pas assez sombre : l’heure est estimée.'} ${touche('comment','Comment ?','pr-lien')}</span></p>`:''}
  ${C.aDemander(et)?`<p class="pr-note">${signe('info',16)}<span>Dans ta région, les mosquées ne suivent pas toutes le même calcul. ${touche('reconnaitre','Laquelle est la tienne ?','pr-lien')}</span></p>`:''}
  <p class="pr-source">${touche('comment',`${e(et.methode==='mosquee'?'D’après ta mosquée':c.nom)} · ${e(C.direAngles(c))}${VIENNENT}`,'pr-lien')}</p></section>`;
}
/* Pendant le Ramadan : la fin du repas, la rupture, et ce qui reste avant la prochaine des deux. */
const finRepas=(et,d)=>d.t.fajr-MIN-et.suhur*MIN;
function jeune(et,x){
 const j=x.j,veille=x.auj&&!ramadan(j)&&ramadan(j+1);
 if(!ramadan(j)&&!veille)return '';
 const d=x.jour,apres=x.auj&&x.ms>=d.t.maghrib,k=veille||apres?j+1:j,h0=hegire(k);
 if(h0?.mois!==9)return '';
 const dk=C.jour(et,k,true),lunaire=moisLunaire(h0),fin=finRepas(et,dk),rupture=dk.t.maghrib,suite=!x.auj?'':x.ms<fin?['Fin du repas',fin]:x.ms<rupture?['Rupture',rupture]:'';
 return `<section class="pr-carte pr-jeune" id="pr-jeune" aria-label="Le jeûne"><h2 class="pr-carte-t">${signe('ramadan',20)} ${e(K.premier(h0.jour))} Ramadan${k>j?' · demain':''}</h2>
  <dl class="pr-reperes"><div><dt>Fin du repas</dt><dd>${hr(et,fin,dk.estime.fajr)}</dd></div><div><dt>Rupture</dt><dd>${hr(et,rupture,dk.estime.maghrib)}</dd></div></dl>
  ${suite?`<p class="pr-bientot">${suite[0]} dans <b>${C.duree(suite[1]-x.ms)}</b></p>`:''}${lunaire&&lunaire.regle==null?`<p class="pr-doute">Début calculé${lunaire.limite?', '+PRES:''} : l’annonce fait foi.</p>`:''}</section>`;
}
function laNuit(et,x){
 // Avant le Fajr, « cette nuit » est celle qui finit ; ensuite, celle qui vient.
 const encours=x.auj&&x.ms<x.jour.t.fajr,n=C.nuit(et,encours?x.j-1:x.j,ramadan);
 return `<section class="pr-carte pr-nuit" id="pr-nuit" aria-label="La nuit"><h2 class="pr-carte-t">${x.auj?'Cette nuit':'La nuit qui suit'}</h2>${D.nuit(n,x.auj?x.ms:null,[nomDe(et,'maghrib'),nomDe(et,'fajr')])}
  <dl class="pr-reperes"><div><dt><i class="pr-rep"></i>Milieu de la nuit</dt><dd>${hr(et,n.milieu,n.estime)}</dd></div><div><dt><i class="pr-rep pr-rep-or"></i>Dernier tiers</dt><dd><small>dès</small> ${hr(et,n.tiers,n.estime)}</dd></div></dl></section>`;
}
/* « Au pays », pour qui en est loin. Au Sénégal, c'est simplement une autre ville. */
const ailleurs=et=>et.lieu.cc==='SN'?['Une autre ville','Aussi']:['Une ville au pays','Au pays'];
function lePays(et,x){
 const p=C.auPays(et);
 if(!p)return touche('ville:pays',`${signe('plus',18)} Suivre aussi ${et.lieu.cc==='SN'?'une autre ville':'une ville au pays'}`,'pr-contour pr-large');
 const m=C.moment(p,x.ms,ramadan),autre=C.horaire(p,x.ms).min!==C.horaire(et,x.ms).min;
 const ecart=Math.round((m.suivante.t-x.m.suivante.t)/MIN),dit2=autre||m.suivante.cle!==x.m.suivante.cle?'dans '+C.duree(m.reste):ecart?`${Math.abs(ecart)} min ${ecart<0?'avant':'après'} toi`:'en même temps que toi';
 return touche('pays',`${D.vitre(p.lieu,x.ms,PriereSoleil.meridien(p.lieu,m.j),true)}<span class="pr-p-corps"><span class="pr-p-txt"><span class="pr-p-sur">${ailleurs(et)[1]}</span><strong>${e(p.lieu.nom)}</strong>${autre?`<small>Il y est ${hr(p,x.ms)}</small>`:''}</span>
  <span class="pr-p-h"><b>${e(nomDe(et,m.suivante.cle))} ${hr(p,m.suivante.t,m.suivante.estime)}</b><small>${dit2}</small></span></span>`,'pr-carte pr-pays',' id="pr-pays"');
}
const AUTREMENT='Tu suis une autre convention en ce moment';
function laMosquee(et){
 const regle=et.methode==='mosquee',nom=et.mosquee.nom,quittee=!!et.mosquee.releve;
 return `<section class="pr-carte pr-ma" aria-label="Ma mosquée"><div class="pr-ma-tete"><div><p class="pr-p-sur">Ma mosquée</p><h2 class="pr-carte-t" dir="auto">${e(nom||(regle?'Réglé sur ses heures':'Elle affiche d’autres heures ?'))}</h2></div>${D.silhouette()}</div>
  ${rang(regle||quittee?'mosquee':'caler','reglage',regle||quittee?'Ses heures et son réglage':'Régler sur ma mosquée',regle?C.direAngles(C.convention(et)):quittee?AUTREMENT:'Recopie ses heures une fois')}
  ${rang('#prieres/ecran','ecran','Écran de la mosquée','Les heures en grand, sur une télé ou une tablette')}</section>`;
}
function entrees(et,x){
 const r=prochainRamadan(),j0=C.jourDe(et,x.ms),dans=r?r.debut-j0:0,plus=r?.limite?r.autre-j0:dans,l=[['#prieres/mois','mois','Le mois',''],['#prieres/ramadan','ramadan','Ramadan',r?dans>0?`dans ${plus===dans||plus<1?'':Math.min(dans,plus)+' ou '}${pl(plus<1?dans:Math.max(dans,plus),'jour','jours')}`:'en ce moment':''],['partager:jour','image','Partager en image','']];
 return `<nav class="pr-acces" aria-label="Autres vues">${l.map(([op,dessin,t,s])=>{const d=`${D.vignette(dessin)}<span>${t}</span>${s?`<small>${s}</small>`:''}`;return op[0]==='#'?lien(op.slice(1),d,'pr-tuile'):touche(op,d,'pr-tuile')}).join('')}</nav>`;
}
function voisins(){
 const l=[present('qibla')&&rang('#qibla','qibla','La Qibla','La direction de la Kaaba, d’ici'),present('calendrier')&&rang('#calendrier','lune','Calendrier spirituel','Les temps forts qui viennent'),!pont()&&rang('agenda','agenda','Dans mon agenda','Les heures de chaque jour, avec une alerte')].filter(Boolean);
 return l.length?`<div class="pr-carte pr-voisins">${l.join('')}</div>`:'';
}
/* Ce qui empêcherait un appel de sonner, dit clairement, une chose à la fois. */
function alerte(et){
 if(!pont()||!tel||!C.sonne(et))return '';
 const l=!tel.permis?['Les notifications de TURÂTH sont coupées : aucun appel ne sonnera.','permis','Les autoriser']
  :tel.bride?['Android limite la batterie de TURÂTH : les appels ne sonneront pas, application fermée.','batterie','Ouvrir les réglages']
  :!tel.exact?['Android peut retarder l’appel, parfois d’une heure. Autorise les alarmes pour qu’il sonne à la minute.','exact','Autoriser']
  :Object.values(et.cloches).includes('appel')&&tel.appel?.coupe?['Le rappel « Appel à la prière » est coupé, ou rendu silencieux, dans les réglages d’Android.','canal:appel','Le rétablir']
  :et.cloches.fajr==='reveil'&&tel.reveil?.coupe?['Le « Réveil du Fajr » est coupé, ou rendu silencieux, dans les réglages d’Android.','canal:reveil','Le rétablir']:null;
 return l?`<div class="pr-alerte" role="status">${signe('alerte',20)}<p>${l[0]}</p><div>${touche(l[1],l[2],'pr-plein')}</div></div>`:'';
}
function ecart(et,x){
 const d=decalage(et,x.ms);
 if(!d)return '';
 // Le téléphone est bien au Maroc, mais il ne sait pas encore que le pays est revenu à l'heure GMT.
 if(d===-60&&PriereSoleil.revenu(ouSuisJe(),x.ms))return `<div class="pr-alerte" role="status">${signe('monde',20)}<p><strong>Il est ${hr(et,x.ms)}.</strong> Depuis septembre 2026, l’heure légale est GMT toute l’année ; ton téléphone ne le sait pas encore, et affiche une heure de trop. Les heures de cette page sont les bonnes.</p></div>`;
 return `<div class="pr-alerte" role="status">${signe('monde',20)}<p><strong>${e(et.lieu.nom)}</strong> : il y est ${hr(et,x.ms)}. Ton téléphone affiche une autre heure.</p>
   <div>${touche('gps',`${signe('viser',17)} Je suis ailleurs`,'pr-plein')}</div><p class="pr-gps" hidden></p></div>`;
}
const invitation=et=>pont()&&!C.sonne(et)&&!deja()?`<div class="pr-carte pr-invite">${embleme('cloche')}<p><strong>Être prévenu à chaque prière ?</strong><span>Le téléphone sonne à l’heure, sans internet et application fermée.</span></p>${touche('invite-non',signe('croix',18),'pr-fin',dit('Plus tard'))}
   <div>${touche('toutes','Oui, aux cinq','pr-plein')}${lien('prieres/reglages','Je choisis','pr-contour')}</div></div>`:'';
function eclairer(et,x){
 const f=$('.pr-feuille');if(!f)return;
 const l=D.lueur(et.lieu,x.ms+(x.j-x.m.j)*C.JOUR,PriereSoleil.meridien(et.lieu,x.j));
 f.style.setProperty('--pr-lx',`calc(50% + var(--s)*${((l.x-.5)*.8256).toFixed(3)})`);
 f.style.setProperty('--pr-lc',l.c+Math.round(l.f*255).toString(16).padStart(2,'0'));
}
const marque=x=>[x.m.j,x.m.suivante.cle,x.m.courante?.cle].join();
function pageJour(et){
 const x=contexte(et);
 signature=marque(x);
 return `${heros(et,x)}<div class="pr-feuille">${ecart(et,x)}${alerte(et)}${leJour(et,x)}<div class="pr-reste">${invitation(et)}${jeune(et,x)}${entrees(et,x)}${laNuit(et,x)}${lePays(et,x)}${laMosquee(et)}${voisins()}</div></div>`;
}
/* Première visite : une seule question, la ville. Le ciel est déjà celui de l'heure qu'il est, d'après le fuseau du téléphone. */
const placeQibla=()=>{try{const p=JSON.parse(localStorage.getItem('turath.qibla.1')||'{}').place;return p&&C.unLieu({...p,nom:p.label||'Ma position'})}catch{return null}};
function herosDebut(){
 const v=voisines[0],ms=Date.now(),p=v?{lat:v.lat,lon:v.lon,zone:v.zone}:{lat:14.7,lon:-new Date(ms).getTimezoneOffset()/4,zone:''};
 return `<section class="pr-ciel pr-debut${D.nocturne(p,ms)?' pr-ciel-nuit':''}" id="pr-heros" aria-label="Choisir sa ville">${D.scene({p,ms,midi:PriereSoleil.meridien(p,PriereSoleil.local(ms,'').j),id:'prs'})}${tete('Heures de prière','','home')}
   <div class="pr-suite"><p class="pr-s-nom">Où es-tu ?</p><p class="pr-s-mot">Les heures se calculent ici, sur ton appareil, sans internet.</p></div></section>`;
}
function pageDebut(){
 const q=placeQibla();
 return `${herosDebut()}<div class="pr-feuille"><div class="pr-ou">${q?touche('qibla',`${signe('lieu',20)} Ici : ${e(q.nom)}`,'pr-plein pr-large'):''}
   ${touche('gps',`${signe('viser',20)} Utiliser ma position`,(q?'pr-contour':'pr-plein')+' pr-large')}${touche('ville',`${signe('chercher',20)} Choisir ma ville`,'pr-contour pr-large')}
   <p class="pr-gps" role="status" hidden></p>
   <div id="pr-proches" class="pr-proches"></div>
   <p class="pr-aide">Ta position reste sur cet appareil. TURÂTH ne l’envoie nulle part.</p></div></div>`;
}

/* ---- Le mois et le Ramadan ---- */
/* Les colonnes et les lignes d'un tableau, déjà en mots : l'écran et l'image à partager disent la même chose. */
const colonnes=(et,ram)=>(ram?['repas','fajr','dhuhr','asr','rupture','isha']:C.INSTANTS).map(c=>({nom:{repas:'Fin du repas',rupture:'Rupture',lever:'Lever'}[c]||nomDe(et,c),ar:{repas:'الإمساك',rupture:'الإفطار'}[c]||C.PAR_CLE.get(c).ar}));
function rangs(et,l,ram){
 const j0=C.jourDe(et,Date.now());
 return l.map((j,i)=>{
  const d=C.jour(et,j,ramadan(j)),x=hegire(j),g=new Date(j*C.JOUR),n=K.semaineDe(j);
  return {haut:String(ram?x.jour:g.getUTCDate()),jour:K.JOURS[n]+(ram?` ${g.getUTCDate()}/${g.getUTCMonth()+1}`:''),sigle:K.SIGLES[n],civil:ram?`${g.getUTCDate()}/${g.getUTCMonth()+1}`:'',
   // À l'étroit, le mois ne s'écrit qu'au premier jour du tableau et quand il change.
   bref:!ram?'':i&&g.getUTCDate()>1?String(g.getUTCDate()):`${g.getUTCDate()}/${g.getUTCMonth()+1}`,lune:ram||!x?'':x.jour,lunaison:!ram&&x&&(x.jour===1||!i)?`${K.MOIS[x.mois-1]} ${x.an}${x.jour===1&&moisLunaire(x)?.limite?' · début '+PRES:''}`:'',
   cours:j===j0,ven:C.vendredi(j),heures:(ram?[finRepas(et,d),...['fajr','dhuhr','asr','maghrib','isha'].map(k=>d.t[k])]:C.INSTANTS.map(k=>d.t[k])).map(t=>C.dire(et,t)),
   polaire:d.polaire,estime:(ram?['fajr',...C.CLES]:C.INSTANTS).map(k=>d.estime[k])};
 });
}
/* Pourquoi des heures sont en italique : la nuit trop claire, le Soleil des pôles, ou les deux dans le même mois. */
const estimees=r=>{const nuit=r.some(q=>!q.polaire&&q.estime.some(Boolean)),pole=r.some(q=>q.polaire);return nuit||pole?`En italique : ${[nuit&&'le ciel ne devient pas assez sombre, l’heure est estimée',pole&&'le Soleil ne se lève pas, ou ne se couche presque pas, l’heure est celle du 45ᵉ parallèle'].filter(Boolean).join(' ; ')}.`:''};
function tableau(et,l,ram,titre){
 const r=rangs(et,l,ram);
 return `<div class="pr-carte pr-table"><table><caption class="pr-vh">${e(titre)}</caption><thead><tr><th scope="col">Jour</th>${colonnes(et,ram).map(c=>`<th scope="col">${e(c.nom)}</th>`).join('')}</tr></thead><tbody>${r.map(q=>
  `${q.lunaison?`<tr class="pr-lunaison"><th colspan="7" scope="rowgroup">${signe('lune',14)} ${e(q.lunaison)}</th></tr>`:''}<tr class="${[q.cours?'pr-auj':'',q.ven?'pr-ven':''].filter(Boolean).join(' ')}"${q.cours?' aria-current="date"':''}><th scope="row"><b>${q.haut}</b> ${q.lune?`<i>${q.lune}</i> `:''}<small>${q.sigle}${q.bref?' '+q.bref:''}</small></th>${q.heures.map((t,i)=>`<td${q.estime[i]?' class="pr-est"><span class="pr-vh">environ </span>':'>'}${t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${estimees(r)?`<p class="pr-note">${signe('info',16)}<span>${estimees(r)} ${touche('comment','Comment ?','pr-lien')}</span></p>`:''}`;
}
const jours=(a,n)=>Array.from({length:n},(_,i)=>a+i);
const moisDe=j=>{const d=new Date(j*C.JOUR);return d.getUTCFullYear()*12+d.getUTCMonth()};
const debutMois=n=>Date.UTC(Math.floor(n/12),n%12,1)/C.JOUR;
const nomMois=n=>maj(new Date(debutMois(n)*C.JOUR).toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}));
const nav=(op,titre,sous,gauche,droite)=>`<div class="pr-nav">${touche(op+':-1',signe('recul'),'pr-rond',dit('Avant')+(gauche?'':' disabled'))}<p aria-live="polite"><strong>${e(titre)}</strong>${sous?`<small>${e(sous)}</small>`:''}</p>${touche(op+':1',signe('avance'),'pr-rond',dit('Après')+(droite?'':' disabled'))}</div>`;
const gestes=(quoi,et)=>`<div class="pr-gestes">${touche('partager:'+quoi,`${signe('image',19)} Partager en image`,'pr-plein')}${pont()?'':touche('agenda',`${signe('agenda',19)} Dans mon agenda`,'pr-contour')}</div>
 <p class="pr-source">${touche('comment',`${e(C.convention(et).nom)} · ${e(C.direAngles(C.convention(et)))}${VIENNENT}`,'pr-lien')}</p>`;
function lunaisons(n){
 const a=debutMois(n),b=debutMois(n+1)-1,x=hegire(a),y=hegire(b);
 return !x||!y?'':x.rang===y.rang?`${K.MOIS[x.mois-1]} ${x.an}`:`${K.MOIS[x.mois-1]} – ${K.MOIS[y.mois-1]} ${y.an}`;
}
function pageMois(et){
 const n0=moisDe(C.jourDe(et,Date.now())),n=vue.mois??n0,a=debutMois(n);
 return `${tete('Le mois',et.lieu.nom,'prieres')}${nav('mois',nomMois(n),lunaisons(n),n>n0-12,n<n0+12)}${tableau(et,jours(a,debutMois(n+1)-a),false,`${nomMois(n)}, ${et.lieu.nom}`)}${gestes('mois',et)}`;
}
/* Le Ramadan qui court, ou le prochain ; « ans » avance ou recule d'autant d'années. */
function prochainRamadan(ans=0){
 const x=hegire(K.aujourdhui(Date.now()));
 return x&&K.unMois(K.rang(x.an+(x.mois>9?1:0)+ans,9),Calendrier.lire());
}
/* « 9 février », « 1er mars 2027 ». */
const jourEtMois=(j,o={month:'long'})=>new Date(j*C.JOUR).toLocaleDateString('fr-FR',{day:'numeric',timeZone:'UTC',...o}).replace(/^1(?!\d)/,'1er');
/* « 9 février – 9 mars 2027 ». */
const entreDates=m=>`${jourEtMois(m.debut)} – ${jourEtMois(m.debut+m.longueur-1,{month:'long',year:'numeric'})}`;
/* « 8 ou 9 février », ou « 28 février ou 1er mars ». */
const deuxJours=(a,b)=>`${jourEtMois(a,moisDe(a)===moisDe(b)?{}:undefined)} ou ${jourEtMois(b)}`;
function pageRamadan(et){
 const m=prochainRamadan(vue.an);
 if(!m)return `${tete('Ramadan',et.lieu.nom,'prieres')}<p class="pr-aide">Cette année est en dehors du calendrier.</p>`;
 return `${tete('Ramadan '+m.an,et.lieu.nom,'prieres')}${nav('an',entreDates(m),m.limite?`Début ${PRES} : ${deuxJours(Math.min(m.autre,m.debut),Math.max(m.autre,m.debut))}`:'',vue.an>-1&&!!prochainRamadan(vue.an-1),vue.an<4&&!!prochainRamadan(vue.an+1))}
  <p class="pr-note">${signe('info',16)}<span>Le premier jour dépend du croissant : l’annonce fait foi. ${present('calendrier')?'Si elle diffère, règle le mois dans le calendrier, et ce tableau suivra.':''}</span></p>
  ${tableau(et,jours(m.debut,m.longueur),true,`Ramadan ${m.an}, ${et.lieu.nom}`)}
  <div class="pr-carte pr-bloc"><div class="pr-reglage"><span><strong>Finir le repas plus tôt</strong><small>« Fin du repas » est la minute avant le Fajr${et.suhur?`, moins ${et.suhur} min`:''}.</small></span></div>${choix('suhur',[[0,'Non'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[20,'20 min']],et.suhur,'Minutes de prudence avant le Fajr')}</div>
  ${gestes('ramadan',et)}`;
}

/* Ce que dit une image à partager : le jour, le mois ou le Ramadan de l'écran d'où l'on part. */
const source=et=>{const c=C.convention(et);return `${C.origine(et,c)} · ${C.direAngles(c)}`};
function fiche(quoi){
 const et=lire(),h=et.mosquee.h,commun=k=>h[k].t||`${h[k].p} min après l’appel`;
 const f={quoi,p:et.lieu,ville:et.lieu.nom,enseigne:et.enseigne??et.mosquee.nom,source:source(et)};
 if(quoi==='jour'){
  const x=contexte(et),{j}=x,jeune=ramadan(j);
  return {...f,midi:PriereSoleil.meridien(et.lieu,j),t:x.jour.t,dates:dates(et,j),j,
   prieres:C.lignes(et,j,jeune).map(y=>({cle:y.cle,t:y.t,nom:nomDe(et,y.cle),ar:y.ar,heure:C.direTemps(et,y),sous:second(et,y.cle),
    note:y.cle==='fajr'?(jeune?`fin du repas ${C.direTemps(et,{t:finRepas(et,x.jour),estime:x.jour.estime.fajr})}`:`lever du soleil ${C.direTemps(et,{t:x.jour.t.lever,estime:x.jour.estime.lever})}`):jeune&&y.cle==='maghrib'?'rupture du jeûne':'',
    commun:y.commun!=null&&!y.tot?`${y.jumua&&h.jumua?'vendredi':'en commun'} ${C.dire(et,y.commun)}`:''}))};
 }
 const ram=quoi==='ramadan',m=ram?prochainRamadan(vue.an):null,n=vue.mois??moisDe(C.jourDe(et,Date.now())),a=ram?m.debut:debutMois(n),l=jours(a,ram?m.longueur:debutMois(n+1)-a),milieu=a+(l.length>>1),lignes=rangs(et,l,ram);
 // Une heure en commun qui tomberait, ne serait-ce qu'un jour, avant le début du temps ne s'écrit pas au bas de l'affiche.
 const tot=new Set(l.flatMap(j=>C.lignes(et,j,ramadan(j)).filter(y=>y.tot).map(y=>y.jumua&&h.jumua?'jumua':y.cle)));
 const ensemble=[...C.CLES.filter(k=>h[k]&&!tot.has(k)).map(k=>`${nomDe(et,k)} ${commun(k)}`),...h.jumua&&!tot.has('jumua')?['Vendredi '+commun('jumua')]:[]];
 return {...f,midi:PriereSoleil.meridien(et.lieu,milieu),t:C.jour(et,milieu,ram).t,titre:ram?'Ramadan '+m.an:nomMois(n),sous:ram?entreDates(m):lunaisons(n),colonnes:colonnes(et,ram),lignes,forts:ram?[0,4]:[],
  pied:[...ensemble.length?['Prière en commun : '+ensemble.join(' · ')]:[],...ram?['Le premier jour dépend du croissant : l’annonce fait foi.']:[],...estimees(lignes)?[estimees(lignes)]:[]]};
}

/* ---- Les réglages ---- */
function resumeCloche(et,cle){
 const l=[],s=et.cloches[cle],a=et.avance[cle],c=aCommun(et,cle)&&et.commun[cle];
 if(s)l.push({doux:'à l’heure, sans son',appel:'à l’heure, avec son',reveil:'à l’heure, comme un réveil'}[s]);
 if(a)l.push(a+' min avant');
 if(c)l.push(c+' min avant la prière en commun');
 return l.length?maj(l.join(' · ')):'Aucun rappel';
}
const ligneEtat=(ok,image,titre,sous,op,mot)=>`<li class="${ok?'pr-bon':'pr-manque'}">${signe(image,20)}<span><strong>${titre}</strong><small>${sous}</small></span>${ok?signe('coche',19):touche(op,mot,'pr-mini')}</li>`;
function leSon(sorte,titre,sous){
 const s=tel[sorte]||{};
 return `<div class="pr-son"><span><strong>${titre}</strong><small>${e(s.coupe?'Coupé, ou silencieux, dans les réglages d’Android':s.muet?'Sans son':s.perdu?`Le son choisi n’est plus sur le téléphone. À sa place : ${s.nom||sous}`:s.nom||sous)}</small></span>
  <div>${touche('essayer:'+sorte,`${signe('jouer',17)} Écouter`,'pr-mini')}${tel.importer?touche('son:'+sorte,`${signe('son',17)} Choisir un son`,'pr-mini'):touche('canal:'+sorte,'Changer','pr-mini')}${s.mien?touche('sondefaut:'+sorte,'Son du téléphone','pr-mini'):''}</div></div>`;
}
function blocAndroid(et){
 if(!pont())return `<div class="pr-carte pr-bloc"><p class="pr-aide">Sur cet appareil, une page web ne peut pas sonner toute seule. Ton agenda, lui, le peut : confie-lui les heures.</p>${touche('agenda',`${signe('agenda',19)} Mettre les heures dans mon agenda`,'pr-plein')}</div>`;
 const allume=C.sonne(et),suite=tel?.suite;
 return `<div class="pr-carte pr-bloc"><ul class="pr-cloches">${C.CLES.map(cle=>`<li>${touche('cloche:'+cle,`<span class="pr-etat${et.cloches[cle]||et.avance[cle]||et.commun[cle]&&aCommun(et,cle)?' pr-oui':''}">${signe({doux:'vibre',reveil:'reveil'}[et.cloches[cle]]||'cloche',19)}</span><span><strong>${e(C.nomDe(et,cle))}</strong><small>${e(resumeCloche(et,cle))}</small></span>${signe('avance',18)}`,'pr-rang')}</li>`).join('')}</ul>
   <div class="pr-gestes">${touche('toutes',`${signe('cloche',17)} Les cinq, avec son`,'pr-mini')}${allume?touche('aucune',`${signe('muette',17)} Tout couper`,'pr-mini'):''}</div>
   ${suite?`<p class="pr-note">${signe('cloche',16)}<span>Prochain : <strong>${e(suite.titre)}</strong>, ${e(quandSonne(et,suite.t))}</span></p>`:''}</div>
  ${tel&&allume?`<h2>Pour que ça sonne à l’heure</h2><ul class="pr-carte pr-etats">
   ${ligneEtat(tel.permis,'cloche','Notifications',tel.permis?'Autorisées':'Coupées : rien ne sonnera','permis','Autoriser')}
   ${ligneEtat(tel.exact,'reveil','À la minute près',tel.exact?'Alarmes autorisées':'Android peut retarder l’appel, parfois d’une heure','exact','Autoriser')}
   ${ligneEtat(!tel.bride,'pile','Batterie',tel.bride?'Limitée : les appels seront bloqués':'Sans limite d’Android','batterie','Changer')}
</ul>
   ${tel.silence&&Object.values(et.cloches).includes('appel')?`<p class="pr-note">${signe('taire',16)}<span>Ton téléphone est en silencieux, en « Ne pas déranger », ou le volume des notifications est à zéro : l’appel ne fera pas de bruit.${tel.sourd?'':' Le « réveil du Fajr », lui, sonne quand même.'}</span></p>`:''}
   ${tel.sourd&&et.cloches.fajr==='reveil'?`<p class="pr-note">${signe('taire',16)}<span>Le volume des alarmes est à zéro, ou le téléphone est en silence total : le réveil du Fajr ne fera pas de bruit.</span></p>`:''}
   <p class="pr-aide">Sur Samsung, ajoute aussi TURÂTH aux « Applications jamais en veille » : Réglages, Batterie, Limites d’utilisation en arrière-plan.</p>${tel.dort?`
   <p class="pr-aide">Ouvre TURÂTH au moins une fois tous les trois mois : sinon Android l’endort, et ses rappels s’arrêtent.</p>`:''}
   <h2>Les sons</h2><div class="pr-carte pr-bloc">${leSon('appel','L’appel','Son des notifications')}${leSon('reveil','Le réveil du Fajr','Son des alarmes')}
   <p class="pr-aide">Tu as l’enregistrement d’un appel que tu aimes ? Choisis le fichier : il reste sur ton téléphone.</p></div>`:''}`;
}
function quandSonne(et,t){
 const a=C.horaire(et,t),j0=C.jourDe(et,Date.now());
 return (a.j===j0?'aujourd’hui':a.j===j0+1?'demain':K.direJour(a.j,'court'))+' à '+a.texte;
}
function blocCalcul(et){
 const c=C.convention(et),haute=C.fragile(et.lieu.lat,Math.max(c.fajr||0,c.apres?0:c.isha||0)),dr=C.PRIERES.concat(C.LEVER);
 return `<h2>Le calcul</h2><div class="pr-carte pr-bloc">
   ${rang('convention','info',c.nom,C.direAngles(c))}
   <div class="pr-reglage"><span><strong>L’Asr</strong><small>Quand l’ombre d’un objet, en plus de celle de midi, vaut une fois sa hauteur, ou deux (école hanafite)</small></span></div>${choix('asr',[[1,'Une ombre'],[2,'Deux ombres']],et.asr,'L’ombre de l’Asr')}
   ${haute?`<div class="pr-reglage"><span><strong>Les nuits trop claires</strong><small>Quand le ciel ne s’assombrit pas assez, le Fajr et l’Isha sont estimés</small></span></div>${choix('hautes',[['part','Part de la nuit'],['septieme','Un septième'],['repere','Comme au 45ᵉ parallèle']],et.hautes,'Les nuits trop claires')}`:''}
   <details class="pr-fin-reglage"${Object.keys(et.ecarts).length||et.horloge?' open':''}><summary>Ajuster à la minute</summary><ul>${['fajr','lever','dhuhr','asr','maghrib','isha'].map(k=>{const n=et.ecarts[k]||0,nom=dr.find(y=>y.cle===k).nom;return `<li><span>${e(k==='lever'?nom:nomDe(et,k))}</span><span class="pr-pas">${touche(`ecart:${k}:-1`,signe('moins',17),'',dit(nom+' : une minute plus tôt')+(n<=-C.ECART?' disabled':''))}<output>${n>0?'+'+n:n<0?'−'+-n:'0'} min</output>${touche(`ecart:${k}:1`,signe('plus',17),'',dit(nom+' : une minute plus tard')+(n>=C.ECART?' disabled':''))}</span></li>`}).join('')}</ul>
    ${Object.keys(et.ecarts).length?touche('ecarts-zero','Tout remettre à zéro','pr-lien'):''}
    ${C.tenue(et.lieu)?'':`<div class="pr-reglage"><span><strong>L’horloge</strong><small>Si toutes les heures ont une heure de trop ou de moins</small></span></div>${choix('horloge',[[-60,'− 1 h'],[0,'Juste'],[60,'+ 1 h']],et.horloge,'Corriger l’horloge')}`}</details></div>`;
}
function pageReglages(et){
 const p=et.pays,m=et.mosquee,n=Object.keys(m.h).length;
 return `${tete('Mes réglages',et.lieu.nom,'prieres',touche('comment',signe('info'),'pr-rond',dit('D’où viennent ces heures ?')))}
  ${alerte(et)}
  <h2>Mes rappels</h2>${blocAndroid(et)}
  <h2>Ma mosquée</h2><div class="pr-carte pr-bloc">${rang(m.releve?'mosquee':'caler','mosquee',et.methode==='mosquee'?m.nom||'Réglé sur ma mosquée':m.releve?m.nom||'Ma mosquée':'Régler sur ma mosquée',et.methode==='mosquee'?'Refaire le réglage':m.releve?AUTREMENT:'Recopie ses heures une fois')}
   ${rang('commun','agenda','Les heures de la prière en commun',n?pl(n,'heure notée','heures notées'):'Celles où l’on prie ensemble, vendredi compris')}
   ${rang('ville','lieu',et.lieu.nom,'Changer de ville')}
   ${rang(p?'pays':'ville:pays','monde',p?p.nom:ailleurs(et)[0],p?'Suivie de loin':'Ses heures à côté des tiennes')}</div>
  ${blocCalcul(et)}
  <h2>L’affichage</h2><div class="pr-carte pr-bloc"><div class="pr-reglage"><span><strong>Les noms des prières</strong></span></div>${choix('noms',[['deux','Maghrib · Timis'],['fr','Maghrib'],['wo','Timis']],et.noms,'Les noms des prières')}
   ${pont()&&tel&&(tel.widgetPossible||tel.widget)?`<div class="pr-reglage"><span><strong>Sur l’écran d’accueil</strong><small>${tel.widget?'Le widget est posé':'La prochaine prière, sans ouvrir l’application'}</small></span>${tel.widgetPossible?touche('widget',`${signe('widget',17)} ${tel.widget?'En ajouter un':'Ajouter'}`,'pr-mini'):''}</div>`:''}</div>
  <p class="pr-aide">Ta ville, ta mosquée et tes rappels restent sur cet appareil.</p>`;
}

/* ---- L'écran de la mosquée : une horloge que l'on lit du fond de la salle ---- */
let nus=0;
function pageEcran(et){
 // Une heure en commun devenue impossible (elle tombe avant le début du temps) ne s'affiche pas devant toute la salle.
 const x=contexte(et,true),l=C.lignes(et,x.j,ramadan(x.j)).filter(y=>y.cle!=='lever').map(y=>y.tot?{...y,commun:null}:y),[jour,hijri]=dates(et,C.jourDe(et,x.ms)),s=x.m.suivante,commun=l.some(y=>y.commun!=null);
 return `<section class="pr-mur${D.nocturne(et.lieu,x.ms)?' pr-ciel-nuit':''}" id="pr-mur" aria-label="Écran de la mosquée">${D.scene({p:et.lieu,ms:x.ms,midi:PriereSoleil.meridien(et.lieu,x.j),prieres:C.INSTANTS.map(k=>({cle:k,nom:'',t:x.jour.t[k]})),suivante:s,noms:false,id:'prm'})}
  <header><p dir="auto">${e(et.mosquee.nom||et.lieu.nom)}</p><p><span>${e(jour)}</span>${hijri?`<span>${e(hijri)}</span>`:''}</p></header>
  <div class="pr-mur-h"><p id="pr-montre" role="timer">${montrer(et,x.ms)}</p><p id="pr-mur-s"><b>${e(nomDe(et,s.cle))}</b> dans <span>${rebours(x.m.reste)}</span></p></div>
  <ol>${l.map(y=>`<li class="${y.cle===s.cle&&s.j===x.j?'pr-ici':x.m.courante?.cle===y.cle&&x.m.courante.j===x.j?'pr-la':''}">${D.astre(y.cle)}<strong>${e(nomDe(et,y.cle))}</strong><span lang="ar" dir="rtl">${y.ar}</span>${hr(et,y.t,y.estime)}${commun?`<small>${y.commun!=null?`${y.jumua&&et.mosquee.h.jumua?'Vendredi':'En commun'} <b>${C.dire(et,y.commun)}</b>`:''}</small>`:''}</li>`).join('')}</ol>
  <div class="pr-mur-b">${lien('prieres',`${signe('recul',19)} Quitter`,'pr-verre')}${document.fullscreenEnabled?touche('plein',`${signe('ecran',19)} Plein écran`,'pr-verre'):''}${touche('commun',`${signe('crayon',18)} Heures en commun`,'pr-verre')}</div></section>`;
}
/* Le mur a une trotteuse : dans la dernière minute, il compte les secondes. */
const rebours=ms=>ms>MIN?C.duree(ms):Math.ceil(ms/1000)+' s';
const montrer=(et,ms)=>`${C.dire(et,ms)}<small>:${String(new Date(ms).getUTCSeconds()).padStart(2,'0')}</small>`;
function devetir(mur=true){clearTimeout(nus);document.body.classList.remove('pr-nu');if(mur)nus=setTimeout(denuder,6000)}
/* Le bouton qu'on vient de toucher ne garde pas la barre à l'écran ; au clavier, elle reste tant qu'on y est. Un nom tapé dans une feuille
   ouverte par-dessus n'est pas « être au clavier » sur le mur. */
let clavier=false;
function denuder(){
 const f=document.activeElement;
 if(f?.closest('.pr-mur-b')&&!(clavier&&f.matches(':focus-visible')))f.blur();
 document.body.classList.add('pr-nu');
}
let verrou=null,eveille=false;
async function veiller(oui){
 // Le mur reste allumé : par Android dans l'application, par le navigateur ailleurs. On le rend toujours en partant.
 if(!oui&&!eveille)return;
 eveille=oui;
 if(pont()){android('veille',{oui});return}
 try{if(oui){if(!verrou&&navigator.wakeLock){verrou=await navigator.wakeLock.request('screen');verrou.addEventListener('release',()=>{verrou=null})}}else{const v=verrou;verrou=null;await v?.release()}}catch{verrou=null}
}

/* ---- Dessiner ---- */
const PAGES={reglages:pageReglages,mois:pageMois,ramadan:pageRamadan,ecran:pageEcran};
function peindre(){
 const z=page();if(!z)return;
 const et=lire(),{id}=ecran(),f=et.lieu?PAGES[id]||pageJour:pageDebut,a=document.activeElement?.closest?.('#pr-page')?document.activeElement:null,garde=a&&(a.dataset.pr||a.getAttribute('href'));
 const dehors=[...z.querySelectorAll('details')].map(d=>d.open);
 z.className=et.lieu&&PAGES[id]?(id==='ecran'?'pr pr-salle':'t-page pr pr-sous pr-p-'+id):'pr pr-ecran';
 z.innerHTML=insecable(f(et));taille=corps();jourPeint=et.lieu?C.jourDe(et,Date.now()):null;
 if(f===pageJour)eclairer(et,contexte(et));
 z.querySelectorAll('details').forEach((d,i)=>{if(dehors[i]!=null)d.open=dehors[i]});
 // Le clavier reste là où il était : la page vient d'être redessinée sous lui.
 if(garde)(z.querySelector(`[data-pr="${CSS.escape(garde)}"]`)||z.querySelector(`[href="${CSS.escape(garde)}"]`))?.focus({preventScroll:true});
 if(!et.lieu)proches();
 if(motGps)dirGps(motGps);                            // une recherche en cours, ou son échec, reste écrit
}
let taille=14;
function rafraichir(){
 if(ici)peindre();
 // Quelqu'un est en train d'écrire dans la feuille : la redessiner lui ferait perdre le champ et le clavier.
 const a=document.activeElement;
 if(boite?.open&&!(a?.tagName==='INPUT'&&boite.contains(a)))rouvrir();
}
/* L'écran avance avec l'heure : chaque minute, ou chaque seconde sur le mur de la mosquée. */
function battre(){
 clearTimeout(battement);
 const accueil=!!$('#pr-bandeau');
 if(!ici&&!accueil||document.hidden)return;
 const pas=$('#pr-montre')?1000:MIN;
 battement=setTimeout(()=>{avancer();battre()},pas-Date.now()%pas+20);
}
/* Un morceau de la page, remplacé seul : le reste ne bouge pas sous le doigt, et le clavier garde sa place. */
function remplacer(ou,html){
 const z=$('#pr-page '+ou);if(!z)return;
 const a=z.contains(document.activeElement)?document.activeElement:null,cle=a&&(a.dataset.pr||a.getAttribute('href'));
 z.outerHTML=insecable(html);
 if(cle){const n=$('#pr-page '+ou);(n?.querySelector(`[data-pr="${CSS.escape(cle)}"]`)||n?.querySelector(`[href="${CSS.escape(cle)}"]`))?.focus({preventScroll:true})}
}
function avancer(){
 const et=lire(),b=$('#pr-bandeau');
 if(b){const la=b===document.activeElement;b.outerHTML=bandeau();if(la)$('#pr-bandeau')?.focus({preventScroll:true})}
 if(!ici||!et.lieu)return;
 const mur=$('#pr-montre');
 if(mur){
  const ms=Date.now(),m=C.moment(et,ms,ramadan),cle=[m.j,m.suivante.cle,C.jourDe(et,ms)].join();
  // Le ciel du mur suit aussi, une fois par minute.
  if(signature!==cle||new Date(ms).getUTCSeconds()===0){signature=cle;peindre();return}
  mur.innerHTML=montrer(et,ms);
  $('#pr-mur-s span').textContent=rebours(m.reste);
  return;
 }
 if(boite?.open)return;
 // Minuit est passé : c'est toute la page qui a vieilli, le mois et le Ramadan compris.
 if(jourPeint!==C.jourDe(et,Date.now())){peindre();return}
 if(ecran().id)return;
 const x=contexte(et);
 if(x.auj&&signature!==marque(x)){peindre();return}
 // Même prière : seuls avancent le ciel, les comptes à rebours et la nuit.
 remplacer('#pr-heros',heros(et,x));eclairer(et,x);
 if(x.auj){remplacer('#pr-jour',leJour(et,x));remplacer('#pr-nuit',laNuit(et,x));remplacer('#pr-jeune',jeune(et,x))}
 remplacer('#pr-pays',lePays(et,x));
}

/* ---- Les feuilles ---- */
let boite=null,pasF=null;
function feuille(){
 if(boite)return boite;
 const d=boite=document.createElement('dialog');
 d.id='pr-boite';d.className='pr-boite';document.body.append(d);
 d.addEventListener('click',ev=>{const r=d.getBoundingClientRect();if(ev.target===d&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
 d.addEventListener('close',()=>{
  feuilleNom='';feuilleArg='';calage=null;mot='';
  if(ici)lacher();else oublier();
  d.replaceChildren();pasF.rendre();
  // Le bouton d'où l'on vient a pu être redessiné sous la feuille : le clavier y revient.
  if(ici&&dOu&&(document.activeElement||document.body)===document.body)$(`#pr-page [data-pr="${CSS.escape(dOu)}"]`)?.focus({preventScroll:true});
  dOu='';
 });
 d.addEventListener('submit',ev=>{ev.preventDefault();const f=ev.target.dataset.pr;if(f)agir(f,ev.target)});
 d.addEventListener('input',ev=>{if(ev.target.id==='pr-cherche')montrerVilles(ev.target.value)});
 d.addEventListener('change',ev=>{const f=ev.target.dataset.change;if(f)agir(f,ev.target)});
 // Le bouton Retour d'Android referme la feuille, au lieu de quitter l'écran qui est dessous.
 pasF=pasDeFeuille('priere',d);
 return d;
}
/* Une phrase courte : dans la feuille quand elle est ouverte, car l'avis de l'application resterait caché derrière elle. */
function avis(m){
 const z=boite?.open&&boite.querySelector('.pr-dit');
 if(!z){notice(m);return}
 mot=m;z.textContent=m;
}
function ouvrir(nom,titre,dedans,retour='',arg=''){
 const d=feuille(),meme=feuilleNom===nom&&feuilleArg===arg&&d.open,haut=meme?d.scrollTop:0,garde=meme&&d.contains(document.activeElement)?document.activeElement.dataset.pr||'':'';
 feuilleNom=nom;feuilleArg=arg;
 if(!meme)mot='';
 if(!d.open)dOu=document.activeElement?.closest('#pr-page [data-pr]')?.dataset.pr||'';
 d.setAttribute('aria-label',titre);
 d.innerHTML=`<div class="pr-f-tete">${retour?touche(retour,signe('recul',20),'pr-fin',dit('Revenir')):''}<h2 dir="auto" tabindex="-1" autofocus>${insecable(e(titre))}</h2>${touche('fermer',signe('croix',20),'pr-fin',dit('Fermer'))}<p class="pr-dit" role="alert">${e(mot)}</p></div>${insecable(dedans)}`;
 if(!d.open){d.showModal();pasF.prendre()}
 d.scrollTop=haut;
 // La feuille redessinée garde le clavier à sa place ; une autre feuille le reçoit sur son titre.
 if(garde)d.querySelector(`[data-pr="${CSS.escape(garde)}"]`)?.focus({preventScroll:true});
 else if(!meme)d.querySelector('h2').focus({preventScroll:true});
}
function fermer(){if(boite?.open)boite.close()}
/* Une feuille qui montre un réglage se redessine quand il change. */
function rouvrir(){
 const f={cloche:()=>feuilleCloche(feuilleArg),convention:feuilleConvention,commun:feuilleCommun,mosquee:feuilleMosquee,agenda:feuilleAgenda,calage:feuilleLecture}[feuilleNom];
 if(f)f();
}

/* La ville : la position de l'appareil, ou une recherche parmi 35 000 lieux gardés dans l'application. */
function chargerVilles(){return villes?Promise.resolve(villes):Qibla.villes().then(l=>villes=l)}
const laVille=v=>({nom:v.name,cc:v.cc,lat:v.lat,lon:v.lon,zone:v.zone,src:'ville'});
/* La ligne dit pourquoi elle est là (l'autre nom, le quartier qu'on a tapé) et distingue deux lieux du même nom. */
const rangVille=(v,i,l,q)=>{
 const autre=QiblaCore.known(v,q),pres=QiblaCore.landmark(villes,v,l);
 return `<li>${touche('choisir:'+i,`<strong dir="auto">${e(v.name)}</strong><small>${e([autre,pays(v.cc)+(pres?`, ${pres.km<60?QiblaCore.near(pres):'vers '+pres.name}`:'')].filter(Boolean).join(' · '))}</small>`,'')}</li>`;
};
/* Certains téléphones appellent encore leur fuseau par son ancien nom (Asia/Calcutta) : on cherche alors, une fois, celui de la liste
   que l'appareil tient pour le même. */
let fuseau='';
function monFuseau(l){
 const ici=ouSuisJe();
 if(!fuseau)fuseau=l.some(v=>v.zone===ici)?ici:[...new Set(l.map(v=>v.zone))].find(z=>{try{return new Intl.DateTimeFormat('fr',{timeZone:z}).resolvedOptions().timeZone===ici}catch{return false}})||ici;
 return fuseau;
}
const grandes=(l,ok)=>{const z=ok?'':monFuseau(l);return l.filter(ok||(v=>v.zone===z)).sort((a,b)=>b.rank-a.rank)};
async function proches(){
 let l;try{l=grandes(await chargerVilles()).slice(0,6)}catch{return}
 const z=$('#pr-proches');if(!z||!l.length)return;
 voisines=l;remplacer('#pr-heros',herosDebut());
 z.innerHTML=`<p>Dans ta région</p><div>${l.map((v,i)=>touche('proche:'+i,e(v.name),'pr-puce')).join('')}</div>`;
}
function feuilleVille(pour='lieu'){
 cible=pour;
 ouvrir('ville',pour==='pays'?ailleurs(lire())[0]:'Ta ville',`${pour==='pays'?`<p class="pr-aide">Pour appeler la famille au bon moment${lire().lieu.cc==='SN'?'':', ou suivre les heures de chez toi'}.</p>`:touche('gps',`${signe('viser',19)} Utiliser ma position`,'pr-plein pr-large')+'<p class="pr-gps" role="status" hidden></p>'}
  <label class="pr-champ">${signe('chercher',19)}<input type="search" id="pr-cherche" placeholder="Chercher une ville" aria-label="Chercher une ville" autocomplete="off" enterkeyhint="search"></label>
  <p class="pr-compte" id="pr-compte" role="status"></p>
  <ul class="pr-villes" id="pr-villes"></ul>
  <p class="pr-aide">Ta ville n’y est pas ? Prends la plus proche : à 25 km, l’heure change en général d’une à trois minutes.</p>`,'',pour);
 montrerVilles('');
}
async function montrerVilles(q){
 let l;const z=()=>$('#pr-villes');
 try{l=await chargerVilles()}catch{if(z())z().innerHTML='<li class="pr-aide">La liste des villes manque dans cette installation.</li>';return}
 if(!z())return;
 // Sans rien taper : les grandes villes du fuseau, ou celles du Sénégal quand on cherche la ville du pays depuis l'étranger.
 const loin=cible==='pays'&&lire().lieu?.cc!=='SN';
 trouvees=QiblaCore.plain(q).length<2?grandes(l,loin?v=>v.cc==='SN':undefined).slice(0,8):QiblaCore.searchPlaces(l,q,14);
 z().innerHTML=trouvees.map((v,i)=>rangVille(v,i,trouvees,q)).join('')||(QiblaCore.plain(q).length<2?'':'<li class="pr-aide">Aucune ville de ce nom. Essaie une ville voisine.</li>');
 // Un lecteur d'écran entend le compte, pas toute la liste à chaque lettre.
 $('#pr-compte').textContent=QiblaCore.plain(q).length<2?'':trouvees.length?pl(trouvees.length,'ville','villes'):'Aucune ville';
}
function dirGps(t){motGps=t;for(const z of document.querySelectorAll('.pr-gps')){z.textContent=t;z.hidden=!t}}
const GPS={cherche:'Recherche de ta position…',refus:'La position est refusée. Choisis ta ville : les heures seront justes aussi.',jamais:'La position est refusée. Autorise-la dans les réglages d’Android, ou choisis ta ville.',eteint:'La localisation est coupée sur cet appareil. Allume-la, ou choisis ta ville.',rien:'Aucun signal ici. Approche-toi d’une fenêtre, ou choisis ta ville.'};
/* Une recherche abandonnée (on a choisi sa ville, fermé la feuille, relancé) ne change plus rien, et le récepteur s'éteint. */
function lacher(){taireGps?.();oublier();dirGps('')}
/* En changeant d'écran, on ne dit rien au récepteur : la Qibla vient peut-être de l'allumer. */
function oublier(){quete++;taireGps=null;motGps='';renoncer=null;clearTimeout(patience)}
/* Cinquante secondes, l'écran allumé. Éteint, le récepteur s'arrête ; il repart avec lui, et le compte aussi. */
function patienter(){clearTimeout(patience);if(renoncer&&!document.hidden)patience=setTimeout(renoncer,50000)}
function situer(){
 lacher();
 const moi=quete,q=window.TurathQibla,rate=k=>{if(moi===quete){lacher();dirGps(GPS[k])}};
 const pris=p=>{if(moi!==quete||!QiblaCore.valid(p))return;lacher();arriver(p,quete)};
 dirGps(GPS.cherche);renoncer=()=>rate('rien');patienter();
 if(q){
  taireGps=()=>{try{q.postMessage('{"action":"stop"}')}catch{}};
  q.onmessage=ev=>{let r;try{r=JSON.parse(ev.data)}catch{return}
   if(r.event==='place')pris({lat:r.lat,lon:r.lon});else if(r.event==='denied')rate(r.forever?'jamais':'refus');else if(r.event==='off')rate('eteint');else if(r.event==='nofix')rate('rien')};
  q.postMessage('{"action":"locate"}');
 }else if(navigator.geolocation)navigator.geolocation.getCurrentPosition(p=>pris({lat:p.coords.latitude,lon:p.coords.longitude}),er=>rate(er.code===1?'refus':'rien'),{timeout:25000,maximumAge:600000});
 else rate('rien');
}
/* La ville la plus proche donne le nom et le pays ; le fuseau est celui du téléphone, puisqu'il est ici. */
async function arriver(p,moi){
 let v=null;try{v=QiblaCore.nearest(await chargerVilles(),p)}catch{}
 if(moi!==quete)return;                               // le temps de lire la liste, on a choisi une ville ou changé d'écran
 prendre({nom:v?v.km>12?maj(QiblaCore.near(v)):v.name:'Ma position',cc:v?v.cc:'',lat:p.lat,lon:p.lon,zone:ouSuisJe(),src:'gps'});
}
function prendre(l){
 lacher();
 const avant=lire(),n=C.demenager(avant,l),revient=n.methode==='mosquee'&&avant.methode!=='mosquee',laisse=avant.methode==='mosquee'&&n.methode!=='mosquee';
 garder(n);vue.j=null;vue.mois=null;dirGps('');peindre();battre();
 if(C.aDemander(n)){feuilleReconnaitre();return}
 fermer();
 notice(revient?`${n.lieu.nom} : les réglages de ta mosquée sont revenus.`:laisse?`${n.lieu.nom} : ${C.convention(n).nom}. Au retour, les réglages de ta mosquée reviendront.`:`C’est prêt : ${n.lieu.nom}.`);
}
/* Là où les mosquées ne suivent pas toutes le même calcul : on montre les heures, on ne parle pas d'angles. */
function feuilleReconnaitre(){
 const et=lire(),j=C.jourDe(et,Date.now());
 ouvrir('reconnaitre','Laquelle est l’heure de ta mosquée ?',`<p class="pr-aide">Dans ta région, les mosquées ne suivent pas toutes le même calcul. Voici les heures d’aujourd’hui, selon trois calculs courants.</p>
  <div class="pr-trois">${V.choix(et.lieu.cc).map(id=>{const d=C.jour({...et,methode:id},j,ramadan(j)),c=V.PAR_ID.get(id);return touche('suivre:'+id,`<span><small>Fajr</small>${hr(et,d.t.fajr,d.estime.fajr)}</span><span><small>Isha</small>${hr(et,d.t.isha,d.estime.isha)}</span><em>${e(c.nom)}</em>`)}).join('')}</div>
  ${touche('caler',`${signe('mosquee',19)} Aucune des trois : recopier ses heures`,'pr-contour pr-large')}${touche('plus-tard','Je ne sais pas encore','pr-lien')}`);
}

/* Le rappel d'une prière. */
const minutesDe=(et,x)=>[[0,'Non'],...C.AVANCES.filter(Boolean).map(n=>[n,n===60?'1 h':n+' min'])];
function feuilleCloche(cle){
 const et=lire(),nom=nomDe(et,cle),s=et.cloches[cle]||'',sons=[['','Rien','Pas de rappel à l’heure','taire'],['doux','Discret','Une vibration, sans son','vibre'],['appel','Avec son',tel?.appel?.nom?`Son : ${tel.appel.nom}`:'Le son de l’appel','cloche'],...cle==='fajr'?[['reveil','Comme un réveil','Au volume des alarmes, même en silencieux','reveil']]:[]];
 ouvrir('cloche','Rappel : '+nom,`<h3>Quand le temps commence</h3><div class="pr-options" role="radiogroup" aria-label="À l’heure">${sons.map(([v,t,d,i])=>touche(`sonne:${cle}:${v}`,`${signe(i,21)}<span><strong>${t}</strong><small>${e(d)}</small></span>${v===s?signe('coche',20):''}`,'pr-option',` role="radio" aria-checked="${v===s}"`)).join('')}</div>
  <h3>Un peu avant</h3>${choix('avant:'+cle,minutesDe(),et.avance[cle]||0,'Avant l’heure')}
  ${aCommun(et,cle)?`<h3>Avant la prière en commun</h3>${choix('communav:'+cle,minutesDe(),et.commun[cle]||0,'Avant la prière en commun')}`:''}
  ${touche('partout:'+cle,s||et.avance[cle]?'Faire pareil pour les cinq prières':'Rien non plus pour les quatre autres','pr-contour pr-large')}
  ${tel&&s&&s!=='doux'?touche('essayer:'+s,`${signe('jouer',18)} Écouter`,'pr-lien'):''}`,'',cle);
}

/* Ma mosquée : ce qui est réglé, et ce qu'on peut y changer. En la quittant, on revient à la convention du lieu, appelée par son nom : elle
   n'est « celle du pays » que là où l'État publie les heures. */
function feuilleMosquee(){
 const et=lire(),m=et.mosquee;
 if(et.methode!=='mosquee'&&!Object.keys(m.h).length&&!m.nom&&!m.releve){calage=null;feuilleCaler();return}
 ouvrir('mosquee',m.nom||'Ma mosquée',`<p class="pr-aide">${et.methode==='mosquee'?`Les heures suivent celles que tu as recopiées : ${e(C.direAngles(C.convention(et)))}.`:`Les heures suivent la convention : ${e(C.convention(et).nom)}.`}</p>
  ${m.releve?rang('reprendre-mosquee','coche',`Suivre de nouveau ${m.nom||'ma mosquée'}`,C.direAngles(C.convention(C.reprendre(et)))):''}${rang('commun','agenda','Les heures de la prière en commun','Vendredi compris')}${rang('caler','mosquee',et.methode==='mosquee'||m.releve?'Refaire le réglage':'Régler sur ma mosquée','Recopier les heures affichées aujourd’hui')}
  ${et.methode==='mosquee'?touche('oublier-mosquee',`Revenir à la convention : ${e(V.duPays(et.lieu.cc).nom)}`,'pr-lien'):''}`);
}
function feuilleCaler(){
 const et=lire(),j=C.jourDe(et,Date.now()),d=C.jour(et,j,ramadan(j));
 if(!calage)calage={j,saisie:{},nom:et.mosquee.nom,fixe:false,r:null};
 ouvrir('caler','Régler sur ma mosquée',`<p class="pr-aide">Recopie les heures affichées <strong>aujourd’hui</strong> à la mosquée, sur son site ou sur sa feuille. TURÂTH comprend sa règle et la suit toute l’année.</p>
  <form class="pr-caler" data-pr="caler-lire">${C.PRIERES.map(p=>`<label for="pr-c-${p.cle}"><span><strong>${e(nomDe(et,p.cle))}</strong><small>Ici : ${C.direTemps(et,{t:d.t[p.cle],estime:d.estime[p.cle]})}</small></span><input type="time" id="pr-c-${p.cle}" value="${calage.saisie[p.cle]||''}"></label>`).join('')}
   <label for="pr-c-nom" class="pr-nomme"><span><strong>Son nom</strong><small>Facultatif</small></span><input id="pr-c-nom" dir="auto" maxlength="${C.NOM}" autocomplete="off" value="${e(calage.nom)}"></label>
   <button type="submit" class="pr-plein pr-large">Voir ce que TURÂTH comprend</button></form>
  <p class="pr-aide">Une seule heure suffit pour commencer. Laisse vide ce que tu ne connais pas.</p>`);
}
const minutesDites=n=>n===0?'à la minute près':n>0?`et ${n} min de plus`:`et ${-n} min de moins`;
function lecture(et,cle,r,polaire){
 // Comptée depuis le Maghrib, l'Isha est suivie telle quelle, même si aucun angle ne l'explique.
 if(cle==='isha'&&r.rond&&calage.fixe)return ['coche','Le temps commence','Comptée depuis le Maghrib.'];
 if(r.sorte==='commun')return ['mosquee','L’heure où l’on prie ensemble','TURÂTH la note à part : le temps, lui, commence plus tôt.'];
 if(r.sorte==='loin')return ['alerte','Heure inattendue','Trop loin de l’heure d’ici aujourd’hui. Vérifie-la ; elle ne sera pas suivie.'];
 if(r.sorte==='angle')return ['coche','Le temps commence',r.estime?polaire?`Heure du 45ᵉ parallèle, comme ici, ${minutesDites(r.ecart)}.`:`Heure estimée comme ici, ${minutesDites(r.ecart)} : la nuit reste trop claire pour ${C.deg(r.angle)}.`:`Soleil à ${C.deg(r.angle)} sous l’horizon, ${minutesDites(r.ecart)}.`];
 if(cle==='asr'&&r.ombre!==et.asr)return ['coche','Le temps commence',`${r.ombre===2?'Deux ombres (école hanafite)':'Une ombre'}, ${minutesDites(r.ecart)}.`];
 // Par rapport à l'heure affichée ici, que la personne vient de lire : les minutes de prudence du pays y sont déjà.
 const ici=C.dire(et,C.jour(et,calage.j,ramadan(calage.j)).t[cle]);
 return ['coche','Le temps commence',`Comme ici, ${minutesDites((C.minutes(calage.saisie[cle])-C.minutes(ici)+2160)%1440-720)}.`];
}
const dureeApres=(et,r)=>C.direApres(C.apresMaghrib(et,r,ramadan(calage.j)));
function feuilleLecture(){
 const et=lire(),{r,saisie}=calage,l=C.CLES.filter(c=>r[c]),sur=(r.fajr||r.isha)&&C.finClaires(et,calage.j),polaire=C.jour(et,calage.j,ramadan(calage.j)).polaire;
 ouvrir('calage','Ce que TURÂTH comprend',`<ul class="pr-lecture">${l.map(c=>{const [image,t,s]=lecture(et,c,r[c],polaire),rond=c==='isha'&&r[c].rond&&(r[c].sorte!=='loin'||r[c].regle),a=!(rond&&calage.fixe)&&r[c].autre;
   return `<li class="pr-l-${r[c].sorte}">${signe(image,20)}<span><strong>${e(nomDe(et,c))} <time>${saisie[c]}</time></strong><b>${t}</b><small>${e(s)}</small>${a?touche('caler-autre:'+c,a.sorte==='commun'?'Non, c’est l’heure où l’on prie ensemble':'Non, c’est le début du temps','pr-lien'):''}
    ${rond?`<span class="pr-reglage"><span>Toujours ${dureeApres(et,r[c])}</span>${bascule('caler-fixe',calage.fixe,`Isha toujours ${dureeApres(et,r[c])}`)}</span>`:''}</span></li>`}).join('')}</ul>
  ${sur?`<p class="pr-aide">${polaire?`Ces jours-ci, le Soleil ${POLE[C.clarte(et,calage.j).genre]} ici : toutes les heures sont celles du 45ᵉ parallèle.`:'En ce moment, la nuit d’ici reste trop claire : plusieurs règles donnent la même heure du Fajr et de l’Isha.'} Refais ce réglage à partir du ${jourEtMois(sur)}, il sera plus sûr.</p>`:''}${l.every(c=>r[c].sorte==='loin'&&!r[c].regle)?`<p class="pr-aide">Aucune de ces heures ne ressemble à celles d’ici aujourd’hui. Vérifie la ville, ou la feuille.</p>${touche('caler-corriger','Corriger','pr-plein pr-large')}`:touche('adopter',`${signe('coche',19)} Suivre cette mosquée`,'pr-plein pr-large')}`,'caler-corriger');
}
/* Les heures où la mosquée prie ensemble. */
const APRES=[5,10,15,20,25,30,45];
function feuilleCommun(){
 const et=lire(),h=et.mosquee.h,champ=(cle,nom,sous,d)=>{
  const x=h[cle],v=!x?'':x.t?'t':'p'+x.p;
  return `<li><span><strong>${e(nom)}</strong><small>${e(sous)}</small></span><select data-change="commun-sorte:${cle}" aria-label="${e(nom)}">${[['','Pas notée'],['t','À heure fixe'],...cle==='jumua'?[]:[...new Set([...APRES,...x?.p!=null?[x.p]:[]])].sort((a,b)=>a-b).map(n=>['p'+n,n+' min après'])].map(([w,t])=>`<option value="${w}"${w===v?' selected':''}>${t}</option>`).join('')}</select>${v==='t'?`<input type="time" data-change="commun-heure:${cle}" aria-label="Heure : ${e(nom)}" value="${x.t}" required>`:''}</li>`;
 },j=C.jourDe(et,Date.now()),d=C.jour(et,j,ramadan(j));
 ouvrir('commun','La prière en commun',`<p class="pr-aide">L’heure où ta mosquée prie ensemble, souvent quelques minutes après l’appel. Elle s’affiche à côté, sans changer l’heure où le temps commence.</p>
  <ul class="pr-communs">${C.PRIERES.map(p=>champ(p.cle,nomDe(et,p.cle),`Le temps commence ${d.estime[p.cle]?'vers':'à'} ${C.dire(et,d.t[p.cle])}`)).join('')}${champ('jumua','Vendredi','La prière du vendredi')}</ul>
  <label class="pr-champ"><span class="pr-vh">Nom de la mosquée</span>${signe('mosquee',19)}<input id="pr-nom-mosquee" data-change="nommer" dir="auto" maxlength="${C.NOM}" autocomplete="off" placeholder="Nom de la mosquée (facultatif)" value="${e(et.mosquee.nom)}"></label>
  ${touche('fermer','C’est bon','pr-plein pr-large')}`);
}
function feuilleConvention(){
 const et=lire(),d=V.duPays(et.lieu.cc),suivie=et.methode==='mosquee',relevee=suivie||!!et.mosquee.releve;
 ouvrir('convention','La convention',`<p class="pr-aide">Elle dit de combien de degrés le Soleil est sous l’horizon au Fajr et à l’Isha. Certaines ajoutent aussi quelques minutes de prudence aux autres heures.</p>
  <div class="pr-options" role="radiogroup" aria-label="La convention">${touche('methode:auto',`<span><strong>${d.officielle&&et.lieu.cc!=='EH'?'Celle du pays':'Proposée ici'}</strong><small>${e(d.nom)} · ${e(C.direAngles(d))}</small></span>${et.methode==='auto'?signe('coche',20):''}`,'pr-option',` role="radio" aria-checked="${et.methode==='auto'}"`)}
   ${relevee?touche('methode:mosquee',`<span><strong>${e(et.mosquee.nom||'Ta mosquée')}</strong><small>${e(C.direAngles(C.convention(C.reprendre(et))))}</small></span>${suivie?signe('coche',20):''}`,'pr-option',` role="radio" aria-checked="${suivie}"`):''}
   ${V.LISTE.map(c=>touche('methode:'+c.id,`<span><strong>${e(c.nom)}</strong><small>${e(C.direAngles(c))}</small></span>${et.methode===c.id?signe('coche',20):''}`,'pr-option',` role="radio" aria-checked="${et.methode===c.id}"`)).join('')}</div>
  ${touche('caler',`${signe('mosquee',19)} ${relevee?'Refaire le réglage de ma mosquée':'Plutôt suivre ma mosquée'}`,'pr-contour pr-large')}`);
}
/* L'autre ville, en entier. */
function feuillePays(){
 const et=lire(),p=C.auPays(et);if(!p){feuilleVille('pays');return}
 const ms=Date.now(),m=C.moment(p,ms,ramadan),x={ms,m,auj:true,j:m.j};
 ouvrir('pays',p.lieu.nom,`<p class="pr-aide">Il y est ${hr(p,ms)}. ${e(nomDe(et,m.suivante.cle))} dans ${C.duree(m.reste)}.</p>
  <ul class="pr-simple">${C.lignes(p,x.j,ramadan(x.j)).map(y=>`<li class="${y.cle===m.suivante.cle&&m.suivante.j===x.j?'pr-ici':''}"><span>${e(y.cle==='lever'?'Lever du soleil':C.nomDe({...p,noms:et.noms},y.cle))}</span>${hr(p,y.t,y.estime)}</li>`).join('')}</ul>
  <p class="pr-source">${e(C.convention(p).nom)}</p>
  <div class="pr-gestes">${touche('y-aller',`${signe('lieu',18)} J’y suis`,'pr-contour')}${touche('ville:pays','Changer','pr-contour')}${touche('pays-oter','Retirer','pr-lien')}</div>`);
}
/* Sans l'application Android : l'agenda de l'appareil sonne à notre place. */
let choixAgenda={jours:30,avant:0,cles:[...C.CLES]};
function feuilleAgenda(){
 const et=lire(),a=choixAgenda,{n}=C.agenda(et,Date.now(),a.jours,{ramadan,cles:a.cles,avant:a.avant});
 ouvrir('agenda','Dans mon agenda',`<p class="pr-aide">Les heures s’ajoutent à l’agenda de cet appareil, chacune avec une alerte. S’il garde les alertes du fichier, il sonnera à chaque prière, même application fermée.</p>
  <h3>Quelles prières</h3><div class="pr-choix" role="group" aria-label="Quelles prières">${C.CLES.map(c=>touche('ag-cle:'+c,e(nomDe(et,c)),'',` aria-pressed="${a.cles.includes(c)}"`)).join('')}</div>
  <h3>Quand prévenir</h3>${choix('ag-avant',[[0,'À l’heure'],[5,'5 min avant'],[10,'10 min avant'],[15,'15 min avant']],a.avant,'Quand prévenir')}
  <h3>Pour combien de temps</h3>${choix('ag-jours',[[7,'7 jours'],[30,'30 jours'],[90,'3 mois']],a.jours,'Pour combien de temps')}
  ${touche('ag-faire',`${signe('agenda',19)} Ajouter ${pl(n,'prière','prières')}`,'pr-plein pr-large')}
  <p class="pr-aide">Choisis si tu peux un agenda à part, pour l’effacer d’un geste. Refais-le quand la période se termine, ou si tu changes de ville.</p>`);
}
const LIVRE={fajr:['انصداع الفجر المعترض بالضياء في أقصى المشرق','Quand l’aube s’ouvre, étendue, à l’extrême orient.'],dhuhr:['إذا زالت الشمس عن كبد السماء وأخذ الظل في الزيادة','Quand le soleil quitte le milieu du ciel et que l’ombre s’allonge.'],
 asr:['أن يصير ظل كل شيء مثله بعد ظل نصف النهار','Quand l’ombre de toute chose l’égale, en plus de l’ombre de midi.'],maghrib:['غروب الشمس','Au coucher du soleil.'],isha:['غيبوبة الشفق والشفق الحمرة الباقية في المغرب','Quand disparaît le crépuscule, c’est-à-dire la rougeur restée au couchant.']};
function feuilleComment(){
 const et=lire(),c=et.lieu?C.convention(et):V.duPays(''),haute=et.lieu&&C.fragile(et.lieu.lat,Math.max(c.fajr||0,c.apres?0:c.isha||0));
 // Les minutes ajoutées, celles de la convention et celles que la personne a réglées : l'heure affichée les compte, la ligne les dit.
 const mg=c.marges||{},bas=a=>`Soleil à ${C.deg(a)} sous l’horizon`,avec=(cle,t)=>{const n=(mg[cle]||0)+(et.ecarts[cle]||0);return t+(n?', '+minutesDites(n):'')};
 const ici={fajr:avec('fajr',bas(c.fajr)),dhuhr:avec('dhuhr','Le midi solaire'+(c.midi||mg.dhuhr!=null?'':', une minute après')),asr:avec('asr',`L’ombre, en plus de celle de midi, vaut ${et.asr===2?'deux':'une'} fois la hauteur`),maghrib:avec('maghrib',c.soir?bas(c.soir):'Le disque a disparu'),isha:avec('isha',c.apres?C.direApres(c):bas(c.isha))};
 ouvrir('comment','D’où viennent ces heures ?',`<div class="pr-comment"><p>Du Soleil. TURÂTH calcule sa position pour ta ville, sur ton appareil. Ces calculs ont été comparés aux éphémérides de la NASA : ils tombent à quelques secondes près.</p>
  <ul>${C.PRIERES.map(p=>`<li><strong>${e(nomDe(et,p.cle))}</strong><q lang="ar" dir="rtl">${LIVRE[p.cle][0]}</q><span>« ${LIVRE[p.cle][1].replace(/\.$/,'')} »</span><small>Ici : ${ici[p.cle]}</small></li>`).join('')}</ul>
  <p class="pr-aide">Citations : la <i>Risâla</i> d’Ibn Abî Zayd al-Qayrawânî, manuel malikite. Traduction de TURÂTH.</p>
  <h3>Pourquoi l’heure change d’une mosquée à l’autre</h3><p>L’aube et la fin de la rougeur se voient plus ou moins tôt selon le ciel. Pour les prévoir, chacun choisit un angle : c’est la convention. Ici : <strong>${e(c.nom)}</strong>. ${et.lieu?.cc==='SN'&&c.id==='lim'?'Nous n’avons trouvé aucun angle publié par une autorité au Sénégal ; celui-ci est courant dans la région.':'Aucune n’est la seule juste.'}</p>
  ${haute?'<p>Loin de l’équateur, certaines nuits d’été ne deviennent jamais assez sombres. L’heure est alors estimée : elle porte le signe ≈, et dans les tableaux elle est en italique.</p>':''}
  ${et.lieu&&C.clarte(et,C.jourDe(et,Date.now())).genre?'<p>Près des pôles, il y a des jours où le Soleil ne se lève pas, ou ne se couche pas. Toutes les heures sont alors celles du 45ᵉ parallèle, à la même longitude, et se reconnaissent de la même façon.</p>':''}
  <p><strong>Ta mosquée fait foi.</strong> Si elle affiche autre chose, règle TURÂTH sur elle : c’est fait en une minute.</p>
  <p>Beaucoup de listes donnent, pour certaines prières, l’heure où l’on prie ensemble. TURÂTH donne celle où le temps commence, et affiche l’autre à côté.</p>
  <p class="pr-note">${signe('info',16)}<span>TURÂTH n’envoie rien : ni ta ville, ni tes heures.</span></p></div>
  ${et.lieu?touche('caler',`${signe('mosquee',19)} Régler sur ma mosquée`,'pr-contour pr-large'):''}`);
}

/* ---- Les gestes ---- */
const change=f=>{const n=C.net(JSON.parse(JSON.stringify(lire())));f(n);garder(n)};
const son=(cle,v)=>change(n=>{if(v)n.cloches[cle]=v;else delete n.cloches[cle]});
const suite=()=>{peindre();rouvrir()};
const deux=a=>{const k=a.indexOf(':');return [a.slice(0,k),a.slice(k+1)]};
const RATE={vieux:'Il faut Android 10 pour choisir son propre son. Tu peux en choisir un dans les réglages du téléphone.',fichiers:'Aucune application ne permet de choisir un fichier sur ce téléphone.',lourd:'Ce fichier est trop lourd : 15 Mo au plus.',type:'Ce fichier n’est pas un son que le téléphone sait lire.',long:'Ce son dure plus de dix minutes.',place:'La copie du son a échoué : vérifie la place libre.',occupe:'Un choix de son est déjà ouvert.',permis:'Autorise d’abord les notifications de TURÂTH.',widget:'Pose-le depuis l’écran d’accueil : appuie longtemps sur le fond, puis Widgets, puis TURÂTH.'};
const suivi=async(op,plus,delai)=>{const r=await android(op,plus,delai);rafraichir();if(r&&!r.ok&&RATE[r.e])avis(RATE[r.e]);return r};
const actes={
 fermer,reconnaitre:feuilleReconnaitre,comment:feuilleComment,convention:feuilleConvention,commun:feuilleCommun,mosquee:feuilleMosquee,pays:feuillePays,agenda:feuilleAgenda,
 ville:a=>feuilleVille(a||'lieu'),gps:situer,
 async qibla(){
  const q=placeQibla(),moi=quete;if(!q)return;
  // La Qibla garde un point, pas toujours son pays ni son fuseau. Le pays est celui de la ville la plus proche. Le fuseau est celui du
  // téléphone s'il a cours par ici, même de l'autre côté d'une frontière ; sinon celui de cette ville : on a pu voyager depuis.
  if(!q.zone||!q.cc)try{
   const l=await chargerVilles(),v=QiblaCore.nearest(l,q),ici=monFuseau(l);
   q.cc=q.cc||v?.cc||'';
   if(!q.zone&&v&&!QiblaCore.nearest(l.filter(x=>x.zone===ici),q))q.zone=v.zone;
  }catch{}
  if(moi===quete)prendre({...q,zone:q.zone||ouSuisJe()});
 },
 proche(i){const v=voisines[+i];if(v)prendre(laVille(v))},
 choisir(i){
  const v=trouvees[+i];if(!v)return;
  const l=laVille(v);
  if(cible!=='pays'){prendre(l);return}
  change(n=>{n.pays=l});fermer();peindre();
 },
 'y-aller'(){const p=lire().pays;if(p)prendre(p)},
 'pays-oter'(){change(n=>{n.pays=null});fermer();peindre()},
 suivre(id){change(n=>{n.methode=id;n.su=true});fermer();peindre();notice(`C’est réglé : ${V.PAR_ID.get(id).nom}.`)},
 'plus-tard'(){fermer();notice(`En attendant : ${C.convention(lire()).nom}. La question reste sous les heures.`)},
 hier(){aller(-1)},demain(){aller(1)},auj(){vue.j=null;peindre();battre();if((document.activeElement||document.body)===document.body)$('#pr-page [data-pr=demain]')?.focus({preventScroll:true})},
 mois(n){vue.mois=(vue.mois??moisDe(C.jourDe(lire(),Date.now())))+ +n;peindre()},
 an(n){vue.an+=+n;peindre()},
 cloche(cle){feuilleCloche(cle);if(pont()&&!tel)android('etat').then(()=>{if(feuilleNom==='cloche')rouvrir()})},
 sonne(a){const [cle,v]=deux(a),avant=C.sonne(lire());son(cle,v);vu();suite();if(v){if(!avant)avis(`${nomDe(lire(),cle)} : rappel allumé.`);allumer()}},
 avant(a){const [cle,v]=deux(a);change(n=>{if(+v)n.avance[cle]=+v;else delete n.avance[cle]});vu();suite();if(+v)allumer()},
 communav(a){const [cle,v]=deux(a);change(n=>{if(+v)n.commun[cle]=+v;else delete n.commun[cle]});vu();suite();if(+v)allumer()},
 partout(cle){
  const et=lire(),s=et.cloches[cle]||'';
  change(n=>{for(const c of C.CLES){const v=s==='reveil'&&c!=='fajr'?'appel':s;if(v)n.cloches[c]=v;else delete n.cloches[c];if(et.avance[cle])n.avance[c]=et.avance[cle];else delete n.avance[c]}});
  fermer();peindre();
  const reste=C.sonne(lire());
  notice(s==='reveil'?'Le Fajr sonne comme un réveil, les quatre autres avec le son de l’appel.':s||et.avance[cle]?'Les cinq prières ont le même rappel.':'Les cinq rappels sont coupés.'+(reste?' Ceux d’avant la prière en commun restent.':''));
  if(reste)allumer();else livrer().then(rafraichir);
 },
 toutes(){change(n=>{for(const c of C.CLES)n.cloches[c]=n.cloches[c]&&n.cloches[c]!=='doux'?n.cloches[c]:'appel'});vu();peindre();allumer().then(()=>{if(!tel||tel.permis)notice('Le téléphone sonnera aux cinq prières.')})},
 aucune(){change(n=>{n.cloches={};n.avance={};n.commun={}});peindre();notice('Tous les rappels sont coupés.');livrer().then(rafraichir)},
 'invite-non'(){vu();peindre()},
 permis:()=>suivi('permis',{},120000),exact:()=>suivi('exact'),batterie:()=>suivi('batterie'),canal:a=>suivi('canal',{pour:a}),widget:()=>suivi('widget'),
 son:a=>suivi('son',{pour:a},600000),sondefaut:a=>suivi('sondefaut',{pour:a}),
 async essayer(a){const r=await suivi('essayer',{son:a,titre:a==='reveil'?'Fajr':'Essai',texte:'Voici le son choisi.'});if(r?.ok)avis('L’essai sonne comme une vraie notification. Touche-la pour l’arrêter.')},
 caler(){calage=null;feuilleCaler()},'caler-corriger':feuilleCaler,
 'caler-lire'(){
  for(const c of C.CLES)calage.saisie[c]=$('#pr-c-'+c)?.value||'';
  calage.nom=$('#pr-c-nom')?.value||'';
  const s=Object.fromEntries(Object.entries(calage.saisie).filter(([,v])=>v));
  if(!Object.keys(s).length){avis('Recopie au moins une heure.');return}
  calage.r=C.caler(lire(),calage.j,s,ramadan(calage.j));calage.fixe=!!calage.r.isha?.regle;feuilleLecture();
 },
 'caler-autre'(c){const {autre,rond,regle,...moi}=calage.r[c];calage.r[c]={...autre,...rond?{rond,regle}:{},autre:moi};feuilleLecture()},
 'caler-fixe'(){calage.fixe=!calage.fixe;feuilleLecture()},
 adopter(){
  const c=calage,n=C.adopter(lire(),c.j,c.saisie,c.r,{fixe:c.fixe,nom:c.nom,ramadan:ramadan(c.j)});
  garder(n);fermer();peindre();notice(`C’est réglé : TURÂTH suit ${n.mosquee.nom||'ta mosquée'}.`);
 },
 'oublier-mosquee'(){garder(C.quitter(lire(),'auto'));fermer();peindre();notice(`Convention : ${C.convention(lire()).nom}. Les heures de la prière en commun sont gardées.`)},
 'commun-sorte'(cle,b){change(n=>{if(!b.value)delete n.mosquee.h[cle];else if(b.value==='t'){const et=lire(),j=C.jourDe(et,Date.now()),t=C.jour(et,j,ramadan(j)).t[cle==='jumua'?'dhuhr':cle];n.mosquee.h[cle]={t:C.dire(et,Math.ceil((t+10*MIN)/(5*MIN))*5*MIN)}}else n.mosquee.h[cle]={p:+b.value.slice(1)}});suite();$(`#pr-boite [data-change="commun-${b.value==='t'?'heure':'sorte'}:${cle}"]`)?.focus()},
 'commun-heure'(cle,b){if(C.minutes(b.value)==null)return;change(n=>{n.mosquee.h[cle]={t:b.value}});peindre()},
 nommer(_,b){change(n=>{n.mosquee.nom=b.value});peindre()},
 methode(id){
  const et=lire();
  if(id!=='mosquee')garder({...C.quitter(et,id),su:true});
  else if(et.methode===id){feuilleMosquee();return}
  else garder(C.reprendre(et));                         // son réglage attendait : il revient entier
  suite();
 },
 'reprendre-mosquee'(){garder(C.reprendre(lire()));fermer();peindre();notice(`TURÂTH suit de nouveau ${lire().mosquee.nom||'ta mosquée'}.`)},
 asr(v){change(n=>{n.asr=+v;delete n.perso.ombre});suite()},
 hautes(v){change(n=>{n.hautes=v});suite()},
 ecart(a){const [k,d]=deux(a);change(n=>{const x=(n.ecarts[k]||0)+ +d;if(x)n.ecarts[k]=x;else delete n.ecarts[k]});peindre()},
 'ecarts-zero'(){change(n=>{n.ecarts={}});peindre()},
 horloge(v){change(n=>{n.horloge=+v});peindre();battre()},
 suhur(v){change(n=>{n.suhur=+v});peindre()},
 noms(v){change(n=>{n.noms=v});peindre()},
 'ag-cle'(c){const l=choixAgenda.cles;choixAgenda.cles=C.CLES.filter(x=>x===c?!l.includes(c):l.includes(x));if(!choixAgenda.cles.length)choixAgenda.cles=[c];feuilleAgenda()},
 'ag-avant'(v){choixAgenda.avant=+v;feuilleAgenda()},'ag-jours'(v){choixAgenda.jours=+v;feuilleAgenda()},
 'ag-faire'(){const a=choixAgenda,r=C.agenda(lire(),Date.now(),a.jours,{ramadan,cles:a.cles,avant:a.avant});download('turath-prieres.ics',r.texte,'text/calendar');fermer();notice('Ouvre ce fichier pour l’ajouter à ton agenda.')},
 partager(quoi){
  const f=fiche(quoi);
  // Le nom écrit dans la feuille vaut pour toute l'image, et pour le texte : effacé, il ne part nulle part.
  PriereImage.ouvrir(f,{texte:quoi==='jour'?()=>C.texte(lire(),f.j,f.dates[0],ramadan(f.j)):'',retenir(v){garder({...lire(),enseigne:v});const n=lire();f.source=source(n);return n.enseigne}});
 },
 async plein(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Le plein écran n’est pas possible ici.')}}
};
function aller(n){const x=contexte(lire()),j=x.j+n;vue.j=j===x.m.j?null:j;peindre();battre()}
function agir(op,b){
 const k=op.indexOf(':'),f=actes[k<0?op:op.slice(0,k)];
 if(mot){mot='';const z=boite?.querySelector('.pr-dit');if(z)z.textContent=''}
 if(f)f(k<0?'':op.slice(k+1),b);
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-pr]');
 if(b&&b.tagName!=='FORM'&&!b.disabled&&b.closest('#pr-page,#pr-boite')){ev.preventDefault();agir(b.dataset.pr,b)}
});
// Sur le mur, le toucher qui fait revenir les boutons n'en presse aucun, même s'il dure : on ne les voyait pas.
let reveil=false;
for(const x of ['pointerdown','keydown'])document.addEventListener(x,()=>{
 reveil=x==='pointerdown'&&document.body.classList.contains('pr-nu');
 clavier=x==='keydown'&&!boite?.open;
 if($('#pr-mur'))devetir();
});
// Sur un ordinateur, bouger la souris suffit à faire revenir le curseur et les boutons.
document.addEventListener('pointermove',ev=>{if(ev.pointerType==='mouse'&&(ev.movementX||ev.movementY)&&$('#pr-mur'))devetir()});
document.addEventListener('click',ev=>{
 if(reveil&&ev.target.closest('.pr-mur-b')){ev.preventDefault();ev.stopPropagation()}
 reveil=false;
},true);
// Dans un navigateur, un autre onglet a pu changer les réglages : on les relit, au lieu de les écraser.
addEventListener('storage',ev=>{if(ev.key===CLE||ev.key===null){etat=null;rafraichir();avancer()}});
// L'écran tourné, la fenêtre agrandie : les noms du ciel reprennent la bonne taille.
addEventListener('resize',()=>{if(ici&&$('#pr-heros')&&taille!==corps())peindre()});
// Au retour dans l'application : l'heure a tourné, et une autorisation a pu changer dans les réglages du téléphone.
document.addEventListener('visibilitychange',()=>{
 patienter();
 if(document.hidden)return;
 if($('#pr-mur'))veiller(true);
 // On revient un autre jour : l'écran repart d'aujourd'hui.
 if(ici&&jourPeint!=null&&jourPeint!==C.jourDe(lire(),Date.now()))vue={j:null,mois:null,an:0};
 avancer();
 if(ici&&pont())android('etat').then(r=>{if(r)rafraichir()});
 battre();
});

function mount(p,id){
 const la=p==='prieres',mur=la&&id==='ecran'&&!!lire().lieu;
 document.body.classList.toggle('pr-seul',mur);
 devetir(mur);
 if(!mur){veiller(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
 if(!la){if(ici){ici=false;oublier();fermer()}battre();return}
 if(id&&(!PAGES[id]||!lire().lieu)){location.replace('#prieres');return}
 if(!ici){vue={j:null,mois:null,an:0};ici=true}
 signature='';
 peindre();battre();
 // Le mois et le Ramadan s'ouvrent sur la ligne d'aujourd'hui, si elle est plus bas que l'écran.
 const ligneJour=$('#pr-page tr[aria-current]');
 if(ligneJour&&ligneJour.getBoundingClientRect().bottom>innerHeight-110)requestAnimationFrame(()=>ligneJour.isConnected&&ligneJour.scrollIntoView({block:'center'}));
 if(mur)veiller(true);
 else if(pont()&&(!id||id==='reglages'))android('etat').then(r=>{if(r&&ici)rafraichir()});
}

/* ---- Sur l'accueil, dans la recherche et dans la sauvegarde ---- */
/* Tout en haut, la prochaine prière. Tant qu'aucune ville n'est choisie, une simple entrée, plus bas. */
function bandeau(){
 const et=lire();
 if(!et.lieu)return '';
 const ms=Date.now(),m=C.moment(et,ms,ramadan),s=m.suivante;
 return `<a class="pr-bandeau" id="pr-bandeau" href="#prieres">${D.vitre(et.lieu,ms,PriereSoleil.meridien(et.lieu,m.j))}<span class="pr-p-corps"><span class="pr-p-txt"><small>${e(et.lieu.nom)}</small><strong>${e(nomDe(et,s.cle))}${second(et,s.cle)?` <i lang="wo">${e(second(et,s.cle))}</i>`:''}</strong></span><span class="pr-p-h"><b>${hr(et,s.t,s.estime)}</b><small>dans ${C.duree(m.reste)}</small></span></span></a>`;
}
function cherche(mots){
 const q=plier(mots),l=[];
 if(q.length<3)return [];
 if(/^(heures?|horaires?)|prier|salat|adhan|appel|mosquee/.test(q)||C.PRIERES.some(p=>plier(p.nom+' '+p.wo).split(' ').some(m=>m.startsWith(q))))l.push(utility('prieres','mosquee','Heures de prière','Le jour, les rappels, ta mosquée'));
 if(/ramadan|jeune|rupture|imsak/.test(q))l.push(utility('prieres/ramadan','mosquee','Les heures du Ramadan','Fin du repas et rupture, jour par jour'));
 return l.length?[['Heures de prière',l]]:[];
}
const invite=()=>lire().lieu?'':`<a class="pr-bandeau pr-vierge" href="#prieres">${embleme('mosquee')}<span><strong>Heures de prière</strong><small>Choisis ta ville : elles se calculent ici, sans internet</small></span>${signe('avance',19)}</a>`;
const garde={
 lire(){const x=lire();return x.lieu?x:null},
 dire(x){const n=C.net(x);return n.lieu?'Prières : '+[n.lieu.nom,n.mosquee.nom,C.sonne(n)&&'rappels'].filter(Boolean).join(', '):''},
 rendre(x){garder(C.reunir(lire(),x))}
};
/* L'heure du Fajr d'un jour, pour le carnet de douas. Rien tant qu'aucune ville n'est choisie. */
const fajr=(ms=Date.now())=>{const et=lire();if(!et.lieu)return null;const j=C.jourDe(et,ms),d=C.jour(et,j,ramadan(j));return {heure:C.dire(et,d.t.fajr),lieu:et.lieu.nom,estime:!!d.estime.fajr}};
// À chaque ouverture de l'application, le téléphone reçoit l'année qui vient, si elle a changé.
if(pont())setTimeout(()=>{if(lire().lieu)livrer()},2600);
ajouter('prieres',{nom:'Heures de prière',page:()=>'<section class="t-page pr" id="pr-page"></section>',mount,aujourdhui:bandeau,accueil:invite,cherche,garde});
return {lire,fajr};
})();
