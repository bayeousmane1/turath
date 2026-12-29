/* Calendrier spirituel, dans l'application : les temps forts de l'année lunaire, par tradition, et les rappels que l'on choisit.
   Les dates sont calculées pour le ciel du Sénégal : l'écran le dit, montre l'autre jour possible quand le croissant sera difficile
   à voir, et laisse régler un mois sur l'annonce. Tout reste sur l'appareil ; rien n'est prescrit. */
const Calendrier=(()=>{
'use strict';
const C=CalendrierCoeur,CLE='turath.calendrier.1',VU='turath.calendrier.vu',pl=C.pl;
const page=()=>$('#cl-page');
const maj=t=>t.replace(/^./,c=>c.toUpperCase());

/* ---- Les signes ---- */
const trait=d=>`fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}`;
const SIGNES={
 cloche:trait('<path d="M6.5 16.5v-5a5.5 5.5 0 0 1 11 0v5l1.5 2H5zM10 20.5a2.2 2.2 0 0 0 4 0"/>'),
 coche:trait('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
 croix:trait('<path d="M6 6l12 12M18 6L6 18"/>'),
 recul:trait('<path d="M14.5 6l-6 6 6 6"/>'),
 avance:trait('<path d="M9.5 6l6 6-6 6"/>'),
 plus:trait('<path d="M12 5v14M5 12h14"/>'),
 moins:trait('<path d="M5 12h14"/>'),
 crayon:trait('<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/><path d="M14 7l3 3"/>'),
 corbeille:trait('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10 11v5M14 11v5"/>'),
 agenda:trait('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/>'),
 confier:trait('<path d="M4.5 12.5l14-7-5 14.5-2.5-6z"/><path d="M11 14l7.5-8.5"/>'),
 info:trait('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>'),
 lune:trait('<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>'),
 annonce:trait('<path d="M4.5 10v4l3 .5 7 4V5.5l-7 4zM18 9.5a3.5 3.5 0 0 1 0 5M9 15l1 4.5"/>'),
 monde:trait('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17"/>'),
 grille:trait('<rect x="4" y="4.5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M4 14.5h16M9.3 4.5v15M14.7 4.5v15"/>'),
 // Les emblèmes des traditions : des signes simples, sans portrait ni blason.
 islam:trait('<path d="M16.6 15.4A6.6 6.6 0 0 1 8.6 7.4a6.6 6.6 0 1 0 8 8z"/><path d="M16.8 4.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.900-.8 1.900-.8z"/>'),
 mouride:trait('<path d="M3.5 20.5h17M6 20.5V9.5L7.5 7 9 9.5v11M7.5 7V4.5M11.5 20.5v-5a4 4 0 0 1 8 0v5M15.5 11.5v-2"/>'),
 tidiane:trait('<path d="M3 20.5h18M5 20.5V11c0-3.500 3.500-4.500 7-7.500 3.500 3 7 4 7 7.500v9.500M9.5 20.500v-6.500c0-1.500 1.200-2.200 2.500-3.300 1.300 1.100 2.500 1.800 2.500 3.300v6.500"/>'),
 layene:trait('<path d="M3 15.5c1.500-1.500 3-1.500 4.500 0s3 1.500 4.500 0 3-1.500 4.500 0 3 1.500 4.500 0M3 19.500c1.500-1.500 3-1.500 4.500 0s3 1.500 4.500 0 3-1.500 4.500 0 3 1.500 4.500 0M7.500 11.500a4.500 4.500 0 0 1 9 0M12 4v1.500M5.800 6.500l1.100 1.100M18.200 6.500l-1.100 1.100"/>'),
 qadiriyya:trait('<path d="M12 6.5C9.5 4.8 6 4.8 3.5 5.7v12.5c2.5-.9 6-.9 8.5.8 2.5-1.700 6-1.700 8.500-.8V5.700C18 4.800 14.500 4.800 12 6.500zM12 6.500V19"/>'),
 perso:trait('<path d="M12 3.5l2.3 5.3 5.7.5-4.3 3.8 1.3 5.6-5-3-5 3 1.3-5.6L4 9.3l5.7-.5z"/>')
};
const signe=(nom,t=22)=>`<svg class="cl-s" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true" ${SIGNES[nom]}</svg>`;
const touche=(op,dedans,classe='',plus='')=>`<button type="button" data-cl="${op}"${classe?` class="${classe}"`:''}${plus}>${dedans}</button>`;
const dit=t=>` aria-label="${e(t)}"`;
const bascule=(op,oui,nom)=>`<button type="button" class="cl-bascule" role="switch" aria-checked="${oui}" data-cl="${op}"${dit(nom)}><span class="cl-inter"></span></button>`;
/* Les quatre coins d'une carte d'honneur, et la silhouette qui s'y devine : un décor, sans prétention de relevé. */
const COIN='<path d="M3 34V15A12 12 0 0 1 15 3h19"/><path d="M9 34V17a8 8 0 0 1 8-8h17" opacity=".5"/><path d="M15 15l4-4 4 4-4 4z" fill="currentColor" stroke="none"/>';
const coins=`<span class="cl-coins" aria-hidden="true">${[1,2,3,4].map(i=>`<svg class="cl-c${i}" viewBox="0 0 37 37" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round">${COIN}</svg>`).join('')}</span>`;
/* La Lune de ce soir, telle qu'elle est : la part éclairée d'après son âge (C.phase). Un décor, que les lecteurs d'écran passent. */
function lune(f,t=44){
 const r=10,c=Math.cos(2*Math.PI*f),rx=(Math.abs(c)*r).toFixed(2),croit=f<.5;
 return `<svg class="cl-lune-soir" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="12" r="11.5" fill="none" stroke="currentColor" stroke-width=".5" opacity=".45"/><circle cx="12" cy="12" r="${r}" opacity=".22"/><path d="M12 2A${r} ${r} 0 0 ${croit?1:0} 12 22A${rx} ${r} 0 0 ${(c>0)===croit?0:1} 12 2z"/></svg>`;
}
const DECOR='<svg class="cl-decor" viewBox="0 0 260 120" aria-hidden="true" fill="currentColor"><path d="M40 120V82h6V52l5-13 5 13v30h20V76c0-20 20-28 34-46 14 18 34 26 34 46v6h20V52l5-13 5 13v30h6v38zM108 120V96a12 12 0 0 1 24 0v24z" fill-rule="evenodd"/></svg>';

/* ---- Ce qui tient à l'appareil ---- */
let etat=null;
function lire(){
 if(!etat){let x=null;try{x=JSON.parse(localStorage.getItem(CLE))}catch{}etat=C.net(x)}
 return etat;
}
const pont=()=>window.TurathCalendrier||null;
let serie=0,permis=null;const attentes=new Map;
function demander(o,delai=6000){
 const p=pont();
 if(!p)return Promise.reject(Error('absent'));
 if(!p.onmessage)p.onmessage=ev=>{let r;try{r=JSON.parse(ev.data)}catch{return}const ok=attentes.get(r.i);if(ok){attentes.delete(r.i);ok(r)}};
 return new Promise((ok,non)=>{const i=++serie;attentes.set(i,ok);setTimeout(()=>{if(attentes.delete(i))non(Error('muet'))},delai);p.postMessage(JSON.stringify({...o,i}))});
}
/* Les rappels sonnent grâce à Android, application fermée : il reçoit des jours, une heure et deux lignes par rappel, pour un peu plus d'un an. */
async function rappeler(demande){
 if(!pont())return null;
 try{
  const r=await demander({op:'rappels',l:C.rappels(lire(),Date.now()),demande:!!demande},demande?60000:6000),avant=permis;
  permis=r.permis!==false;
  if(permis!==avant&&ecran().p==='calendrier'){if(!boite?.open)peindre();else if(feuilleNom==='evenement')suite(feuilleDe)}
  return r;
 }catch{return null}
}
/* « quoi » : « vue » pour ce qui ne touche pas aux rappels, « demande » quand la personne vient d'en vouloir un. */
function garder(neuf,quoi=''){
 etat=neuf;
 try{localStorage.setItem(CLE,JSON.stringify(neuf))}catch{notice('Réglage appliqué, mais impossible à garder sur cet appareil.')}
 if(quoi==='vue')return;
 rappeler(quoi==='demande').then(r=>{if(quoi==='demande'&&r&&r.permis===false)notice('C’est noté, mais les notifications de TURÂTH sont coupées : autorise-les dans les réglages du téléphone.')});
}

/* Au premier passage, le calendrier invite à choisir ses traditions ; l'invitation s'efface dès qu'on a ouvert « Mes rappels » ou qu'on la referme. */
const accueilli=()=>{try{return !!localStorage.getItem(VU)}catch{return true}};
const accueillir=()=>{try{localStorage.setItem(VU,'1')}catch{}};

/* ---- L'état de l'écran ---- */
let vue={mode:'semaine',j:null,r:null},moisVu=null,vise=null,ici=false,feuilleNom='',feuilleDe='',brouillon=null;
const jour0=()=>C.aujourdhui(Date.now());
/* Le mois que montre « Observation lunaire » : celui dont le début est le plus proche, tant que la personne n'en a pas choisi un autre. */
const moisMontre=h=>Math.max(C.R0+1,Math.min(C.R0+C.N-1,moisVu??(h.jour>15?h.rang+1:h.rang)));
const delaisDits=et=>et.delais.map(d=>d?pl(d,'jour','jours')+' avant':'le jour même').join(', ')+' à '+et.heure;

/* ---- Le calendrier ---- */
// Le téléphone garde le dernier mot : tant qu'il coupe les notifications, la page ne promet aucun rappel.
const coupes=()=>!!pont()&&permis===false;
function phare(et,o,j0){
 const ev=o.ev,son=C.sonne(et,ev),ou=[maj(C.dateHegire(o,et,false)),ev.sous||ev.lieu].filter(Boolean).join(' · ');
 return `<button type="button" class="cl-phare" data-cl="voir:${ev.id}">${coins}${DECOR}${lune(C.phase(Date.now()))}
  <span class="cl-rang">Prochain temps fort · ${e(C.tradition(ev.tr).court)}</span>
  <strong class="cl-nom" dir="auto">${e(ev.nom)}</strong>
  <span class="cl-ou" dir="auto">${e(ou)}</span>
  <span class="cl-quand">${e(maj(C.quand(o)))}</span>
  <span class="cl-pilules"><b>${e(C.dans(o,j0))}</b><i${son&&!coupes()?' class="cl-oui"':''}>${signe('cloche',16)} ${!son?'Sans rappel':coupes()?'Rappel à autoriser':'Rappel '+e(C.pastille(et))+' '+signe('coche',14)}</i></span>
  ${o.source==='calcul'?`<small class="cl-sure">${e(maj(C.sure(o)))} · l’annonce fait foi</small>`:''}
 </button>`;
}
function insigne(et,o){
 if(o.sansDate)return `<span class="cl-date cl-attente" aria-hidden="true">${signe('annonce',22)}</span>`;
 const h=o.ev.mois?{jour:o.ev.jour,mois:o.ev.mois}:C.hegire(o.fin,et);
 return h?`<span class="cl-date" aria-hidden="true"><b>${C.premier(h.jour)}</b><small>${e(C.MOIS_C[h.mois-1])}</small></span>`:`<span class="cl-date cl-attente" aria-hidden="true">${signe('agenda',22)}</span>`;
}
function rangee(et,o,j0){
 const ev=o.ev,son=!o.sansDate&&C.sonne(et,ev),outil=!o.sansDate&&o.debut-j0<=30&&ev.outil&&present(C.OUTILS[ev.outil].vers)?C.OUTILS[ev.outil].court+' →':'';
 const sous=[C.tradition(ev.tr).nom,outil||ev.lieu||(ev.tr==='perso'?'':ev.sous)].filter(Boolean).join(' · ');
 return `<li class="cl-rangee"><button type="button" class="cl-ligne" data-cl="voir:${ev.id}">${insigne(et,o)}
   <span class="cl-quoi"><strong dir="auto">${e(ev.nom)}</strong>
    <span class="cl-greg">${o.sansDate?'Touche pour noter la date':`${e(maj(C.quand(o,'bref')))} <i>${e(C.dans(o,j0).toLowerCase())}</i>${o.limite?' <i class="cl-pres">à un jour près</i>':''}`}</span>
    <small dir="auto">${e(sous)}</small></span></button>
  ${o.sansDate?touche('voir:'+ev.id,signe('crayon',18),'cl-cloche',dit('Noter la date annoncée : '+ev.nom))
   :touche('cloche:'+ev.id,son?`<span class="cl-c-pilule">${signe('cloche',15)}${e(C.pastille(et))}</span>`:signe('cloche',19),'cl-cloche'+(son&&!coupes()?' cl-oui':''),` aria-pressed="${son}"`+dit('Rappel : '+ev.nom))}</li>`;
}
/* La liste, avec un repère à chaque nouvelle année de l'hégire ; les dates annoncées chaque année viennent à part, à la fin. */
function liste(et,l,j0,an){
 let annoncees=false;
 return l.map(o=>{
  let repere='';
  if(o.sansDate){if(!annoncees){annoncees=true;repere='Annoncées chaque année'}}
  else if(o.an!=null&&o.an!==an){an=o.an;repere=`Année ${an} de l’hégire`}
  return (repere?`<li class="cl-an">${repere}</li>`:'')+rangee(et,o,j0);
 }).join('');
}
function caseJour(c,j0,mois){
 if(!c)return '<li class="cl-creux" aria-hidden="true"></li>';
 const n=c.tenues.length,auj=c.j===j0,nom=maj(C.direJour(c.j,'court'))+(c.h?', '+C.dateH(c.h.jour,c.h.mois):'')+(n?' : '+c.tenues.map(t=>t.ev.nom).join(', '):'');
 const dedans=`<b>${c.h?c.h.jour:'·'}</b><small>${mois?c.g:c.sigle}</small>${n?'<i class="cl-point"></i>':''}`,classe='cl-case'+(auj?' cl-auj':'')+(n?' cl-fete':'')+(C.semaineDe(c.j)===5?' cl-vendredi':''),la=auj?' aria-current="date"':'';
 return `<li><button type="button" class="${classe}" data-cl="jour:${c.j}"${dit(nom)}${la}>${dedans}</button></li>`;
}
function lunaison(et,j0){
 const f=et.filtre,h0=C.hegire(j0,et),fleches=(avant,apres,ailleurs,quoi)=>`<div class="cl-s-nav">${ailleurs?touche('auj','Aujourd’hui','cl-mini'):''}${touche('avant',signe('recul',18),'cl-fleche',dit(quoi+' d’avant')+(avant?'':' disabled'))}${touche('apres',signe('avance',18),'cl-fleche',dit(quoi+' d’après')+(apres?'':' disabled'))}${touche('mode',signe(vue.mode==='mois'?'agenda':'grille',17)+`<span>${vue.mode==='mois'?'Semaine':'Mois'}</span>`,'cl-mini')}</div>`;
 if(vue.mode==='mois'){
  const r=vue.r??h0.rang,g=C.grille(et,r,f);
  if(g)return `<section class="cl-lunaison" aria-label="Mois lunaire"><div class="cl-s-tete"><div><h2>${e(g.titre)}</h2><p>${e(g.sous)}${g.mois.limite?' · début à un jour près':''}</p></div>${fleches(!!C.unMois(r-1,et),!!C.unMois(r+1,et),r!==h0.rang,'Mois')}</div>
   <ol class="cl-entetes" aria-hidden="true">${[1,2,3,4,5,6,0].map(i=>`<li>${C.SIGLES[i]}</li>`).join('')}</ol>
   <ol class="cl-mois">${g.lignes.flat().map(c=>caseJour(c,j0,true)).join('')}</ol></section>`;
 }
 const j=vue.j??j0,s=C.semaine(et,j,f),bord=k=>!!C.hegire(s.lundi+k,et);
 return `<section class="cl-lunaison" aria-label="Semaine lunaire"><div class="cl-s-tete"><div><h2>Semaine lunaire</h2><p>${e(s.titre)}</p></div>${fleches(bord(-7),bord(13),s.lundi!==C.semaine(et,j0,f).lundi,'Semaine')}</div>
  <ol class="cl-jours">${s.jours.map(c=>caseJour(c,j0,false)).join('')}</ol></section>`;
}
function pageCalendrier(){
 const et=lire(),j0=jour0(),h=C.hegire(j0,et);
 if(!h)return `<header class="cl-tete"><a class="cl-rond" href="#home" aria-label="Retour à l’accueil">${signe('recul',21)}</a><div><h1>Calendrier spirituel</h1></div></header>
  <p class="cl-aide">Ce calendrier couvre les années 2018 à 2077. La date de cet appareil est en dehors : vérifie-la dans ses réglages.</p>`;
 const f=et.filtre,p=C.prochain(et,j0,f),tous=C.aVenir(et,j0,f),l=p&&tous[0]?.ev.id===p.ev.id?tous.slice(1):tous;
 const puces=[['tous','Tous'],...C.TRADITIONS.map(t=>[t.id,t.court]),...(et.perso.length?[['perso','Mes dates']]:[])];
 return `<header class="cl-tete"><a class="cl-rond" href="#home" aria-label="Retour à l’accueil">${signe('recul',21)}</a>
   <div><h1>Calendrier spirituel</h1><p>${e(C.dateH(h.jour,h.mois,h.an))} · Calendrier lunaire</p></div>
   <a class="cl-or" href="#calendrier/rappels" aria-label="Mes rappels">${signe('cloche',18)}<span>Mes rappels</span></a></header>
  <div class="cl-filtres" role="tablist" aria-label="Traditions">${puces.map(([id,nom])=>touche('filtre:'+id,e(nom),'',` role="tab" aria-selected="${f===id}"`)).join('')}</div>
  ${p?phare(et,p,j0):`<div class="cl-rien">${signe('agenda',26)}<p>${f==='perso'?'Aucune de tes dates n’est à venir.':'Aucune date à venir pour cette tradition.'}</p></div>`}
  ${!accueilli()&&!C.change(et)?`<div class="cl-invite"><span class="cl-embleme" aria-hidden="true">${signe('cloche',24)}</span><p><strong>Quelles traditions suis-tu ?</strong><span>Choisis-les librement pour recevoir tes rappels avant chaque temps fort.</span></p>
    <a class="cl-plein" href="#calendrier/rappels">Choisir mes traditions</a>${touche('invite-non',signe('croix',18),'cl-f-fin',dit('Plus tard'))}</div>`:coupes()&&C.change(et)?appareil():''}
  ${lunaison(et,j0)}
  ${l.length?`<h2 class="cl-titre">Prochains événements</h2><ul class="cl-liste">${liste(et,l,j0,h.an)}</ul>`:''}
  <div class="cl-pied">${touche('perso',`${signe('plus',19)} Ajouter une date à moi`,'cl-contour')}${touche('comment',`${signe('info',19)} D’où viennent ces dates ?`,'cl-contour')}</div>`;
}

/* ---- Mes rappels ---- */
function blocLune(et,j0){
 const h=C.hegire(j0,et),r=moisMontre(h),m=C.unMois(r,et),n=m.debut-m.calcul;
 const etatDit=m.regle!=null?'Réglé sur l’annonce'+(n?` · calcul : ${C.direJour(m.calcul,'court')}`:''):m.limite?`Calcul à un jour près : peut-être le ${C.direJour(m.autre,'court')}`:et.ailleurs?'Calendrier d’Arabie saoudite':'D’après le calcul';
 return `<div class="cl-lune"><div class="cl-reglage"><span><strong>Observation lunaire</strong><small>Le croissant est annoncé un autre soir ? Décale le début du mois.</small></span>
   <span class="cl-pas">${touche('lune:-1',signe('moins',18),'',dit('Un jour plus tôt')+(n<=-C.ECART?' disabled':''))}<output id="cl-ecart">${n>0?'+'+n:n<0?'−'+-n:'0'} j</output>${touche('lune:1',signe('plus',18),'',dit('Un jour plus tard')+(n>=C.ECART?' disabled':''))}</span></div>
  <div class="cl-mois-vu">${touche('lune-mois:-1',signe('recul',17),'',dit('Mois d’avant')+(r<=C.R0+1?' disabled':''))}
   <p aria-live="polite"><span><strong>${e(m.nom)} ${m.an}</strong> ${m.debut<=j0?'a commencé':'commence'} le <b>${e(C.direJour(m.debut,m.debut<=j0?'court':'long'))}</b></span><small>${e(etatDit)}</small></p>
   ${touche('lune-mois:1',signe('avance',17),'',dit('Mois d’après')+(r>=C.R0+C.N-1?' disabled':''))}</div>
  ${m.regle!=null?touche('lune-calcul',`${signe('lune',16)} Revenir au calcul`,'cl-lien'):''}</div>`;
}
function appareil(){
 if(pont())return permis===false?`<div class="cl-alerte" role="status"><p>${signe('cloche',19)} Les notifications de TURÂTH sont coupées sur ce téléphone : aucun rappel ne sonnera.</p>${touche('autoriser','Autoriser les notifications','cl-plein')}</div>`
  :`<p class="cl-note">${signe('cloche',16)} Les rappels sonnent même application fermée.</p>`;
 return `<div class="cl-agenda"><p>${signe('agenda',19)} Sur cet appareil, les rappels passent par ton agenda : c’est lui qui te prévient, application fermée.</p>
  ${touche('agenda',`${signe('agenda',19)} Mettre mes dates dans mon agenda`,'cl-plein')}<small>Refais-le après avoir changé tes traditions, tes délais ou une date.</small></div>`;
}
/* Le premier rappel qui sonnera, en clair : la preuve que les réglages ont pris. */
function prochainRappel(et){
 if(!pont())return '';
 const r=C.rappels(et,Date.now())[0];
 return `<p class="cl-note" id="cl-prochain">${signe('cloche',16)}<span>${r?`Prochain rappel : <strong>${e(C.direJour(C.jourIso(r.date),'court'))} à ${r.heure}</strong> · ${e(r.titre)}`:'Aucun rappel à venir : active une tradition, ou la cloche d’une date.'}</span></p>`;
}
function pageRappels(){
 const et=lire(),j0=jour0(),h=C.hegire(j0,et),n=et.perso.length;
 return `<header class="cl-tete"><a class="cl-rond" href="#calendrier" aria-label="Retour au calendrier">${signe('recul',21)}</a>
   <div><h1>Mes rappels</h1><p>Choisis librement tes traditions</p></div>${touche('comment',signe('lune',21),'cl-rond',dit('D’où viennent ces dates ?'))}</header>
  <section class="cl-delai">${coins}<h2>Délai de notification</h2>
   <div class="cl-delais" role="group" aria-label="Quand me prévenir">${[[7,'7 jours avant'],[2,'2 jours avant'],[0,'Jour J']].map(([d,nom])=>touche('delai:'+d,`<span>${nom}</span>${et.delais.includes(d)?signe('coche',15):''}`,'',` aria-pressed="${et.delais.includes(d)}"`)).join('')}</div>
   <label class="cl-reglage"><span><strong>Heure du rappel</strong><small>La même pour tous les rappels</small></span><input type="time" id="cl-heure" value="${et.heure}" required></label>
   ${h?blocLune(et,j0):''}</section>
  <h2 class="cl-titre">Mes traditions</h2>
  <ul class="cl-traditions">${C.TRADITIONS.map(t=>`<li><span class="cl-embleme" aria-hidden="true">${signe(t.id,26)}</span><span class="cl-t-nom"><strong>${e(t.nom)}</strong><small>${e(t.sous)}</small></span>${bascule('tradition:'+t.id,C.active(et,t.id),'Rappels : '+t.nom)}</li>`).join('')}
   <li><span class="cl-embleme" aria-hidden="true">${signe('perso',26)}</span><span class="cl-t-nom"><strong>Mes dates</strong><small>${n?pl(n,'date notée','dates notées'):e(C.PERSO.sous)}</small></span>${touche('perso',signe('plus',20),'cl-rond',dit('Ajouter une date à moi'))}</li></ul>
  ${n?`<ul class="cl-miennes">${et.perso.map(p=>{const o=C.prochaine(et,p,j0);return `<li>${touche('perso:'+p.id,`<span><strong dir="auto">${e(p.nom)}</strong><small>${o?e(maj(C.quand(o,'bref'))):'Date passée'}</small></span>${signe('crayon',17)}`,'')}</li>`}).join('')}</ul>`:''}
  <div class="cl-ailleurs"><span class="cl-embleme" aria-hidden="true">${signe('monde',26)}</span><span class="cl-t-nom"><strong>Je vis hors du Sénégal</strong><small>Les fêtes islamiques suivent alors le calendrier d’Arabie saoudite. Magal, Gamou et Appel restent à la date du Sénégal.</small></span>${bascule('ailleurs',et.ailleurs,'Je vis hors du Sénégal')}</div>
  <p class="cl-bilan" id="cl-bilan" role="status">${e(C.resume(et))}</p>
  ${prochainRappel(et)}
  ${appareil()}`;
}
function peindre(){
 const z=page();if(!z)return;
 const garde=document.activeElement?.closest?.('#cl-page')?document.activeElement.dataset.cl||document.activeElement.id:'',{id}=ecran();
 z.className='t-page cl'+(id==='rappels'?' cl-reglages':'');
 z.innerHTML=id==='rappels'?pageRappels():pageCalendrier();
 // Le clavier reste là où il était : la page vient d'être redessinée sous lui.
 if(garde)(z.querySelector(`[data-cl="${CSS.escape(garde)}"]`)||z.querySelector('#'+CSS.escape(garde)))?.focus({preventScroll:true});
}

/* ---- Les feuilles ---- */
let boite=null,pasF=null;
function feuille(){
 if(boite)return boite;
 const d=boite=document.createElement('dialog');
 d.id='cl-feuille';d.className='cl-feuille';document.body.append(d);
 d.addEventListener('click',ev=>{const r=d.getBoundingClientRect();if(ev.target===d&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
 d.addEventListener('close',()=>{feuilleNom='';feuilleDe='';brouillon=null;d.replaceChildren();pasF.rendre()});
 d.addEventListener('submit',ev=>{ev.preventDefault();const f=ev.target.dataset.cl;if(f)agir(f,ev.target)});
 // Le bouton Retour d'Android referme la feuille, au lieu de quitter l'écran qui est dessous.
 pasF=pasDeFeuille('calendrier',d);
 return d;
}
function ouvrir(nom,titre,dedans,retour='',de=''){
 const d=feuille();
 feuilleNom=nom;feuilleDe=de;
 d.setAttribute('aria-label',titre);
 d.innerHTML=`<div class="cl-f-tete">${retour?touche(retour,signe('recul',20),'cl-f-fin',dit('Revenir')):''}<h2 dir="auto">${e(titre)}</h2>${touche('fermer',signe('croix',20),'cl-f-fin',dit('Fermer'))}</div>${dedans}`;
 if(!d.open){d.showModal();pasF.prendre()}
 d.scrollTop=0;
}
function fermer(){if(boite?.open)boite.close()}

const OUTILS=[['dollu','read'],['kamil','kamil'],['seance','seance']];
function ponts(ev){
 if(!ev.outil&&ev.tr!=='perso')return '';
 const l=OUTILS.filter(([id])=>present(C.OUTILS[id].vers)).sort((a,b)=>(b[0]===ev.outil)-(a[0]===ev.outil)).map(([id,image])=>{const o=C.OUTILS[id];return `<a class="cl-outil" href="#${o.vers}"><span class="t-disc">${icon(image)}</span><span><strong>${e(o.nom)}</strong><small>${e(o.sous)}</small></span>${signe('avance',17)}</a>`});
 if(present('qasaid'))l.push(`<a class="cl-outil" href="#qasaid"><span class="t-disc">${icon('qasaid')}</span><span><strong>Qaṣâ’id des Cheikhs</strong><small>Suivre une qaṣîda vers par vers</small></span>${signe('avance',17)}</a>`);
 if(ev.id==='ramadan'&&present('prieres'))l.unshift(`<a class="cl-outil" href="#prieres/ramadan"><span class="t-disc">${icon('mosquee')}</span><span><strong>Les heures du Ramadan</strong><small>Fin du repas et rupture, jour par jour</small></span>${signe('avance',17)}</a>`);
 return l.length?`<h3>Préparer avec TURÂTH</h3><div class="cl-outils">${l.join('')}</div>`:'';
}
function feuilleEvenement(id){
 const et=lire(),ev=C.trouver(et,id);
 if(!ev){fermer();return}
 const j0=jour0(),o=C.prochaine(et,ev,j0),tr=C.tradition(ev.tr),son=C.sonne(et,ev),moi=ev.tr==='perso',noter=!ev.mois&&!moi,suite=C.suivantes(et,o);
 const tete=`<div class="cl-f-phare">${coins}<span class="cl-embleme" aria-hidden="true">${signe(ev.tr,28)}</span>
   <p class="cl-f-tr" dir="auto">${e([tr.nom,ev.lieu].filter(Boolean).join(' · '))}</p>
   ${o?`<p class="cl-f-quand">${e(maj(C.quand(o)))}</p>${C.dateHegire(o,et)?`<p class="cl-f-heg">${e(maj(C.dateHegire(o,et)))}</p>`:''}<b class="cl-f-dans">${e(C.dans(o,j0))}</b>`
    :`<p class="cl-f-quand">${noter?'Date annoncée chaque année':'Cette date est passée'}</p>`}</div>`;
 const formulaire=noter?`<form class="cl-noter" data-cl="noter:${id}"><label for="cl-annoncee">${o?'Changer la date notée':'Tu connais la date annoncée ? Note-la :'}</label>
   <div><input type="date" id="cl-annoncee" min="${C.iso(j0)}" max="${C.iso(j0+800)}" value="${et.dates[id]||''}" required><button type="submit" class="cl-plein">Enregistrer</button></div>
   ${o?touche('oublier:'+id,'Retirer cette date','cl-lien'):''}</form>`:'';
 ouvrir('evenement',ev.nom,`${tete}
  ${o?`<p class="cl-origine">${signe('info',17)}<span>${e(C.origine(o))}</span></p>`:''}
  ${ev.note?`<p class="cl-f-note">${e(ev.note)}</p>`:''}
  ${formulaire}
  ${o?`<div class="cl-reglage cl-f-cloche"><span><strong>Me le rappeler</strong><small>${e(maj(delaisDits(et)))}</small></span>${bascule('cloche:'+id,son,'Rappel : '+ev.nom)}</div>${son&&coupes()?appareil():''}`:''}
  ${o&&ev.mois?touche('annonce:'+id,`${signe('annonce',19)}<span>Une autre date est annoncée ?</span>${signe('avance',17)}`,'cl-rang-lien'):''}
  ${ponts(ev)}
  ${suite.length?`<h3>Les années suivantes</h3><ul class="cl-suite">${suite.map(x=>`<li><b>${x.an}</b><span>${e(maj(C.quand(x)))}</span>${x.limite?'<small>à un jour près</small>':''}</li>`).join('')}</ul>
   <p class="cl-aide">Des dates calculées longtemps à l’avance, pour préparer un voyage : l’annonce, le moment venu, fera foi.</p>`:''}
  <div class="cl-gestes">${o?touche('partager:'+id,`${signe('confier',19)} Partager la date`,'cl-contour'):''}${o&&!pont()?touche('agenda:'+id,`${signe('agenda',19)} Ajouter à mon agenda`,'cl-contour'):''}
   ${moi?touche('perso:'+id,`${signe('crayon',19)} Modifier`,'cl-contour')+touche('perso-oter:'+id,`${signe('corbeille',19)} Supprimer`,'cl-contour cl-rouge'):''}</div>`,'',id);
}
function feuilleAnnonce(id){
 const et=lire(),ev=C.trouver(et,id),o=ev&&C.prochaine(et,ev,jour0());
 if(!o||!ev.mois){feuilleEvenement(id);return}
 const m=C.unMois(C.rang(o.an,ev.mois),et,o.repere),l=C.annonces(et,o);
 ouvrir('annonce','La date annoncée',`<p class="cl-aide">Choisis le jour annoncé pour <strong>${e(ev.nom)}</strong>. Tout le mois de ${e(m.nom)} ${m.an} suivra.</p>
  <div class="cl-choix" role="radiogroup" aria-label="Jour annoncé">${l.map(x=>touche(`regle:${id}:${x.c}`,`<span><strong>${e(maj(C.quand(x)))}</strong><small>${x.calcul?'Le calcul de TURÂTH':x.c<0?pl(-x.c,'jour','jours')+' plus tôt':pl(x.c,'jour','jours')+' plus tard'}</small></span>${x.choisi?signe('coche',20):''}`,'cl-option',` role="radio" aria-checked="${x.choisi}"`)).join('')}</div>
  ${m.regle!=null?touche('calcul:'+id,`${signe('lune',16)} Revenir au calcul`,'cl-lien'):''}`,'voir:'+id,id);
}
function feuilleJour(j){
 const et=lire(),l=C.ceJour(et,j,et.filtre),h=C.hegire(j,et),j0=jour0();
 if(l.length===1){feuilleEvenement(l[0].ev.id);return}
 if(!h)return;
 ouvrir('jour',maj(C.direJour(j,'long')),`<div class="cl-j-dates"><p class="cl-j-heg">${e(C.dateH(h.jour,h.mois,h.an))}</p>
   <p class="cl-j-ecart">${j===j0?'Aujourd’hui':j>j0?'Dans '+pl(j-j0,'jour','jours'):'Il y a '+pl(j0-j,'jour','jours')}</p></div>
  <p class="cl-aide">Dans le calendrier lunaire, ce jour commence la veille, au coucher du soleil.</p>
  ${l.length?`<div class="cl-choix">${l.map(o=>touche('voir:'+o.ev.id,`<span><strong dir="auto">${e(o.ev.nom)}</strong><small>${e(C.tradition(o.ev.tr).nom)}</small></span>${signe('avance',18)}`,'cl-option')).join('')}</div>`:''}
  ${touche('perso-jour:'+j,`${signe('plus',19)} Ajouter une date à moi ce jour-là`,'cl-contour')}`);
}
function feuillePerso(id){
 const et=lire(),p=id&&et.perso.find(x=>x.id===id),h=C.hegire(jour0(),et);
 if(!brouillon||brouillon.id!==(id||''))brouillon=p?{id,nom:p.nom,lieu:p.lieu,forme:p.forme,mode:p.mois?'hegire':'jour',mois:p.mois||h?.mois||1,jour:p.jour||h?.jour||1,date:p.date||''}:{id:'',nom:'',lieu:'',forme:'jour',mode:'hegire',mois:h?.mois||1,jour:h?.jour||1,date:''};
 const b=brouillon,choix=(op,val,nom,sous)=>touche(op+':'+val,`<span><strong>${nom}</strong><small>${sous}</small></span>`,'cl-option cl-demi',` aria-pressed="${b[op==='p-mode'?'mode':'forme']===val}"`);
 ouvrir('perso',p?'Modifier ma date':'Ajouter une date à moi',`<form class="cl-perso" data-cl="perso-garder">
   <label for="cl-p-nom">Nom</label><input id="cl-p-nom" dir="auto" maxlength="${C.NOM}" required autocomplete="off" placeholder="Gamou annuel de mon dahira" value="${e(b.nom)}">
   <label for="cl-p-lieu">Lieu <small>(facultatif)</small></label><input id="cl-p-lieu" dir="auto" maxlength="${C.LIEU}" autocomplete="off" value="${e(b.lieu)}">
   <p class="cl-p-rang" id="cl-p-q">Quand ?</p>
   <div class="cl-deux" role="group" aria-labelledby="cl-p-q">${choix('p-mode','hegire','Chaque année','À une date de l’hégire')}${choix('p-mode','jour','Un jour précis','Une seule fois')}</div>
   ${b.mode==='hegire'?`<div class="cl-hegire"><label for="cl-p-jour">Jour</label><select id="cl-p-jour">${[...Array(30).keys()].map(i=>`<option${i+1===b.jour?' selected':''}>${i+1}</option>`).join('')}</select>
     <label for="cl-p-mois">Mois</label><select id="cl-p-mois">${C.MOIS.map((nom,i)=>`<option value="${i+1}"${i+1===b.mois?' selected':''}>${e(nom)}</option>`).join('')}</select></div>`
    :`<label for="cl-p-date">Date</label><input type="date" id="cl-p-date" required min="${C.iso(jour0())}" max="${C.iso(jour0()+1500)}" value="${b.date}">`}
   <p class="cl-p-rang" id="cl-p-f">C’est…</p>
   <div class="cl-deux" role="group" aria-labelledby="cl-p-f">${choix('p-forme','jour','Une journée','Ce jour-là')}${choix('p-forme','nuit','Une veillée',b.mode==='hegire'?'La nuit qui mène à ce jour':'Le soir de ce jour')}</div>
   <button type="submit" class="cl-plein">${signe('coche',19)} Enregistrer</button>
   ${p?touche('perso-oter:'+id,`${signe('corbeille',18)} Supprimer cette date`,'cl-lien cl-rouge'):''}</form>`,feuilleDe&&p?'voir:'+id:'',id||'');
}
/* Ce que la personne a déjà tapé reste quand elle change un choix du formulaire. */
function relever(){
 const b=brouillon;if(!b)return;
 const v=s=>$(s)?.value;
 b.nom=v('#cl-p-nom')??b.nom;b.lieu=v('#cl-p-lieu')??b.lieu;
 if($('#cl-p-jour')){b.jour=+v('#cl-p-jour');b.mois=+v('#cl-p-mois')}
 if($('#cl-p-date'))b.date=v('#cl-p-date');
}
function feuilleComment(){
 const et=lire();
 ouvrir('comment','D’où viennent ces dates ?',`<div class="cl-comment">
  <p>Un mois lunaire commence le soir où le premier croissant est vu. TURÂTH calcule, pour le ciel du Sénégal, le soir où il devient bien visible, et en déduit les dates de l’année.</p>
  <p><strong>Ce calcul retrouve 25 des 28 débuts de mois annoncés au Sénégal depuis 2019.</strong> Les trois autres étaient à un jour près.</p>
  <p>Quand le croissant sera difficile à voir, la date porte la mention <strong>« à un jour près »</strong>, avec l’autre jour possible.</p>
  <p><strong>L’annonce fait foi</strong> : celle de la commission nationale, de ta communauté ou de ta mosquée. Elles ne tombent pas toujours le même jour. Si l’annonce que tu suis diffère du calcul, ouvre la date puis « Une autre date est annoncée ? » : tout le mois suit.</p>
  <p>Le Magal de Porokhane et la Ziarra générale de Tivaouane n’ont pas de date fixe dans le calendrier lunaire : note la date quand elle est annoncée.</p>
  <p>${et.ailleurs?'Tu as indiqué vivre hors du Sénégal : les fêtes islamiques suivent le calendrier d’Arabie saoudite, et les temps forts des confréries restent à la date du Sénégal.':'Hors du Sénégal, les fêtes tombent souvent un jour plus tôt : dans « Mes rappels », « Je vis hors du Sénégal » les règle sur le calendrier d’Arabie saoudite.'}</p>
  <p class="cl-note">${signe('info',16)} Rien ne quitte cet appareil : tes traditions, tes dates et tes rappels y restent.</p></div>`);
}

/* ---- Les gestes ---- */
function suite(id){
 // Après un réglage : la page, puis la fiche si elle est ouverte.
 peindre();
 if(boite?.open&&id){const h=boite.scrollTop;feuilleEvenement(id);boite.scrollTop=h}
}
const actes={
 fermer,
 'invite-non'(){accueillir();peindre()},
 voir:id=>feuilleEvenement(id),
 jour:j=>feuilleJour(+j),
 comment:feuilleComment,
 filtre(f){garder(C.net({...lire(),filtre:f}),'vue');vue={...vue,j:null,r:null};peindre()},
 mode(){vue={mode:vue.mode==='mois'?'semaine':'mois',j:null,r:null};peindre()},
 auj(){vue={...vue,j:null,r:null};peindre()},
 avant(){pas(-1)},apres(){pas(1)},
 cloche(id){
  const et=lire(),ev=C.trouver(et,id);if(!ev)return;
  const oui=!C.sonne(et,ev);
  garder(C.cloche(et,id,oui),oui?'demande':'');
  notice(!oui?`Plus de rappel pour ${ev.nom}.`:pont()?`Rappel en route pour ${ev.nom} : ${delaisDits(lire())}.`:`C’est noté pour ${ev.nom}. Sur cet appareil, c’est ton agenda qui prévient : ajoute-lui tes dates depuis « Mes rappels ».`);
  suite(feuilleNom==='evenement'?id:'');
 },
 tradition(id){
  const oui=!C.active(lire(),id);
  garder(C.basculer(lire(),id),oui?'demande':'');peindre();
 },
 delai(d){const avant=lire(),neuf=C.delai(avant,+d);if(neuf===avant)notice('Garde au moins un délai. Pour ne rien recevoir, coupe tes traditions.');else{garder(neuf);peindre()}},
 ailleurs(){
  const et=lire();garder(C.net({...et,ailleurs:!et.ailleurs}));moisVu=null;peindre();
  notice(lire().ailleurs?'Les fêtes islamiques suivent maintenant le calendrier d’Arabie saoudite.':'Toutes les dates suivent de nouveau le croissant du Sénégal.');
 },
 lune(n){
  const et=lire(),h=C.hegire(jour0(),et);if(!h)return;
  const r=moisMontre(h),m=C.unMois(r,et);
  if(!m)return;
  moisVu=r;garder(C.regler(et,r,m.debut-m.calcul+ +n));peindre();
 },
 'lune-mois'(n){const h=C.hegire(jour0(),lire());if(!h)return;moisVu=moisMontre(h)+ +n;moisVu=moisMontre(h);peindre()},
 'lune-calcul'(){const et=lire(),h=C.hegire(jour0(),et);if(!h)return;garder(C.regler(et,moisMontre(h),null));peindre()},
 annonce:id=>feuilleAnnonce(id),
 regle(arg){
  const k=arg.lastIndexOf(':'),id=arg.slice(0,k),c=+arg.slice(k+1),et=lire(),ev=C.trouver(et,id),o=ev&&C.prochaine(et,ev,jour0());
  if(!o||!ev.mois)return;
  garder(C.regler(et,C.rang(o.an,ev.mois),c,o.repere));
  notice(`C’est réglé : tout le mois de ${C.MOIS[ev.mois-1]} suit cette annonce.`);
  suite(id);
 },
 calcul(id){
  const et=lire(),ev=C.trouver(et,id),o=ev&&C.prochaine(et,ev,jour0());
  if(!o||!ev.mois)return;
  garder(C.regler(et,C.rang(o.an,ev.mois),null,o.repere));notice('Le mois est revenu au calcul.');suite(id);
 },
 noter(id){
  const d=$('#cl-annoncee')?.value;
  if(C.jourIso(d)==null)return;
  garder(C.annoncer(lire(),id,d),C.sonne(lire(),C.trouver(lire(),id))?'demande':'');notice('Date notée.');suite(id);
 },
 oublier(id){garder(C.annoncer(lire(),id,''));suite(id)},
 perso(id){if(feuilleNom!=='perso')brouillon=null;feuillePerso(id||'')},
 'perso-jour'(j){
  const h=C.hegire(+j,lire());if(!h)return;
  brouillon={id:'',nom:'',lieu:'',forme:'jour',mode:'hegire',mois:h.mois,jour:h.jour,date:+j>=jour0()?C.iso(+j):''};
  feuillePerso('');
 },
 'p-mode'(v){relever();brouillon.mode=v;feuillePerso(brouillon.id)},
 'p-forme'(v){relever();brouillon.forme=v;feuillePerso(brouillon.id)},
 'perso-garder'(){
  relever();
  const b=brouillon,r=C.persoPoser(lire(),{id:b.id||undefined,nom:b.nom,lieu:b.lieu,forme:b.forme,...(b.mode==='hegire'?{mois:b.mois,jour:b.jour}:{date:b.date})});
  if(!r){notice(lire().perso.length>=C.MAX_PERSO?`Tu as déjà ${C.MAX_PERSO} dates : retires-en une d’abord.`:'Donne un nom et une date.');return}
  garder(r.etat,'demande');brouillon=null;notice('Date enregistrée.');suite(r.id);
 },
 'perso-oter'(id){
  const p=lire().perso.find(x=>x.id===id);if(!p)return;
  garder(C.persoOter(lire(),id));
  if(lire().filtre==='perso'&&!lire().perso.length)garder(C.net({...lire(),filtre:'tous'}),'vue');
  fermer();peindre();notice(`« ${p.nom} » est retirée.`);
 },
 partager(id){const et=lire(),ev=C.trouver(et,id),o=ev&&C.prochaine(et,ev,jour0());if(o)partager(C.partage(o,et),ev.nom)},
 agenda(id){
  const t=C.agenda(lire(),Date.now(),id||undefined);
  if(t){download('turath-calendrier.ics',t,'text/calendar');notice('Ouvre ce fichier pour l’ajouter à ton agenda.')}
  else notice(id?'Cette date n’est pas encore connue.':'Choisis d’abord une tradition ou une date à rappeler.');
 },
 async autoriser(){const r=await rappeler(true);if(r&&r.permis===false)notice('Ouvre les réglages du téléphone, puis Notifications, et autorise TURÂTH.');else suite(feuilleNom==='evenement'?feuilleDe:'')}
};
function pas(sens){
 const et=lire(),j0=jour0(),h=C.hegire(j0,et);if(!h)return;
 if(vue.mode==='mois'){const r=(vue.r??h.rang)+sens;if(C.grille(et,r,et.filtre))vue={...vue,r}}
 else{const j=(vue.j??j0)+7*sens;if(C.hegire(j,et))vue={...vue,j}}
 peindre();
}
function agir(op,b){
 const k=op.indexOf(':'),nom=k<0?op:op.slice(0,k),f=actes[nom];
 if(f)f(k<0?'':op.slice(k+1),b);
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-cl]');
 if(b&&b.tagName!=='FORM'&&!b.disabled&&b.closest('#cl-page,#cl-feuille')){ev.preventDefault();agir(b.dataset.cl,b)}
});
document.addEventListener('change',ev=>{
 if(ev.target.id!=='cl-heure'||!C.heure(ev.target.value))return;
 garder(C.net({...lire(),heure:ev.target.value}));
 const z=$('#cl-bilan');if(z)z.textContent=C.resume(lire());
 const y=$('#cl-prochain');if(y)y.outerHTML=prochainRappel(lire());
});
// La page restée ouverte passe minuit, ou l'application revient au premier plan : le compte à rebours se remet à jour.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ici&&!boite?.open)peindre()});

function mount(p,id){
 const la=p==='calendrier';
 if(!la){if(ici){ici=false;fermer()}return}
 ici=true;
 // Un lien venu d'un rappel ou de la recherche : on retient le temps fort, puis on l'efface de l'adresse.
 if(id==='evenement'){vise=ecran().suite[1]||'';location.replace('#calendrier');return}
 if(id&&id!=='rappels'){location.replace('#calendrier');return}
 if(id==='rappels')accueillir();
 peindre();
 if(id==='rappels'&&pont()&&permis==null)rappeler(false);
 const v=vise;vise=null;
 if(v)setTimeout(()=>feuilleEvenement(v),0);
}

/* ---- Sur l'accueil, dans la recherche et dans la sauvegarde ---- */
/* Tout en haut de l'accueil, sous la date du jour : la date de l'hégire. Un appui ouvre le calendrier. */
function enTete(date){
 const h=C.hegire(jour0(),lire());
 return h?`<a class="cl-jour" href="#calendrier"><time>${e(date)}</time><span>${signe('lune',14)}${e(C.dateH(h.jour,h.mois,h.an))}</span></a>`:'';
}
/* Plus bas sur l'accueil : la date de l'hégire du jour, et le prochain temps fort. */
function accueil(){
 const et=lire(),j0=jour0(),h=C.hegire(j0,et);
 if(!h)return '';
 const p=C.prochain(et,j0,'tous');
 return `<a class="cl-accueil" href="#calendrier"><span class="cl-date" aria-hidden="true"><b>${C.premier(h.jour)}</b><small>${e(C.MOIS_C[h.mois-1])}</small></span>
  <span class="cl-a-mots"><em>Calendrier spirituel</em><strong>${e(maj(C.JOURS[C.semaineDe(j0)]))} ${e(C.dateH(h.jour,h.mois,h.an))}</strong>${p?`<small dir="auto">${e(p.ev.nom)}, ${e(C.dans(p,j0).toLowerCase())}</small>`:''}</span>${icon('arrow',17)}</a>`;
}
/* Tout en haut de l'accueil : ce qui arrive dans les deux jours, pour les rappels que l'on a choisis. */
function bandeau(){
 const et=lire(),j0=jour0();
 return C.proches(et,j0).slice(0,2).map(o=>`<a class="cl-bandeau" href="#calendrier/evenement/${o.ev.id}"><span class="cl-embleme" aria-hidden="true">${signe(o.ev.tr,24)}</span>
  <span><strong dir="auto">${e(o.debut>j0?o.ev.nom+', '+C.dans(o,j0).toLowerCase():o.debut===j0?C.titreRappel(o,0):o.ev.nom+', aujourd’hui')}</strong><small>${e(maj(C.quand(o,'court')))}</small></span>${signe('avance',18)}</a>`).join('');
}
function cherche(mots){
 const q=plier(mots),et=lire(),j0=jour0();
 if(q.length<3)return [];
 const l=C.tousLes(et).filter(ev=>plier(ev.nom+' '+(ev.lieu||'')).includes(q)).slice(0,6).map(ev=>{const o=C.prochaine(et,ev,j0);return utility('calendrier/evenement/'+ev.id,'calendrier',ev.nom,o?maj(C.quand(o)):'Date annoncée chaque année')});
 if(/calendrier|hegire|lunaire|croissant|rappel|temps fort/.test(q))l.unshift(utility('calendrier','calendrier','Calendrier spirituel','Les temps forts de l’année lunaire, par tradition'));
 return l.length?[['Calendrier spirituel',l]]:[];
}
const garde={
 lire(){const x=lire();return C.change(x)?{...x,filtre:'tous'}:null},
 dire(x){const n=C.net(x),t=C.TRADITIONS.filter(y=>n.traditions[y.id]).length;return 'Calendrier : '+([t&&pl(t,'tradition','traditions'),n.perso.length&&pl(n.perso.length,'date à toi','dates à toi')].filter(Boolean).join(', ')||'tes réglages')},
 rendre(x){garder(C.reunir(lire(),x))}
};
// À chaque ouverture de l'application, Android reçoit les rappels de l'année qui vient : la liste avance avec le temps.
if(pont())setTimeout(()=>rappeler(false),1800);
ajouter('calendrier',{nom:'Calendrier spirituel',page:()=>'<section class="t-page cl" id="cl-page"></section>',mount,accueil,aujourdhui:bandeau,jour:enTete,cherche,garde});
return {lire,rappeler};
})();
