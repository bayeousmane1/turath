/* Heures de prière : les règles, sans écran.
   Un jour donne six instants : Fajr, lever, Dhuhr, Asr, Maghrib, Isha. Les heures affichées sont celles où le temps de la prière commence.
   L'heure où une mosquée prie ensemble est autre chose : la personne la note, et l'application ne confond jamais les deux. */
const PriereCoeur=(()=>{
'use strict';
const S=typeof module==='object'?require('./soleil.js'):PriereSoleil,V=typeof module==='object'?require('./conventions.js'):PriereConventions;
const {plier,nu}=(typeof module==='object'?require('../calendrier/coeur.js'):CalendrierCoeur).ics;
const {zoneSure}=typeof module==='object'?require('../qibla/core.js'):QiblaCore;
const {JOUR,MIN,local,instant}=S;

/* Le nom courant, le nom wolof, le nom arabe et le moment du jour. */
const PRIERES=[
 {cle:'fajr',nom:'Fajr',wo:'Fajar',ar:'الفجر',quand:'L’aube'},
 {cle:'dhuhr',nom:'Dhuhr',wo:'Tisbaar',ar:'الظهر',quand:'Le milieu du jour'},
 {cle:'asr',nom:'Asr',wo:'Tàkkusaan',ar:'العصر',quand:'L’après-midi'},
 {cle:'maghrib',nom:'Maghrib',wo:'Timis',ar:'المغرب',quand:'Le coucher du soleil'},
 {cle:'isha',nom:'Isha',wo:'Gee',ar:'العشاء',quand:'La nuit'}];
const LEVER={cle:'lever',nom:'Lever du soleil',wo:'',ar:'الشروق',quand:'Fin du temps du Fajr'};
const CLES=PRIERES.map(p=>p.cle),INSTANTS=['fajr','lever','dhuhr','asr','maghrib','isha'];
const PAR_CLE=new Map([...PRIERES,LEVER].map(p=>[p.cle,p]));
const LOCAUX=['methode','perso','asr','hautes','ecarts','horloge','su','mosquee'];   // à garder avec leur ville
const HAUTES=['part','repere','septieme'],CLOCHES=['','doux','appel','reveil'],AVANCES=[0,5,10,15,20,30,45,60];
const ECART=30,NOM=60,PORTEE=60,GARDES=4;

/* ---- L'état gardé sur l'appareil ---- */
const vide=()=>({v:1,lieu:null,pays:null,methode:'auto',perso:{fajr:18,isha:17,apres:0},asr:1,hautes:'part',ecarts:{},horloge:0,su:false,
 mosquee:{nom:'',h:{}},cloches:{},avance:{},commun:{},suhur:0,noms:'deux',enseigne:null,gardes:[]});
const propre=(t,max)=>(typeof t==='string'?t:'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const minutes=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h)?+h.slice(0,2)*60+ +h.slice(3):null;
const p2=n=>String(n).padStart(2,'0');
const heure=m=>p2(Math.floor(m/60))+':'+p2(m%60);
const entre=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
function unLieu(l){
 if(!l||typeof l!=='object'||!entre(l.lat,-90,90)||!entre(l.lon,-180,180))return null;
 // La position de l'appareil n'est gardée qu'au kilomètre près : c'est trois secondes sur l'heure, et rien de plus précis ne reste.
 const gps=l.src==='gps',x=v=>+(+v).toFixed(gps?2:4);
 return {nom:propre(l.nom,NOM)||'Ici',cc:typeof l.cc==='string'&&/^[A-Z]{2}$/.test(l.cc)?l.cc:'',lat:x(l.lat),lon:x(l.lon),zone:zoneSure(l.zone),src:gps?'gps':'ville'};
}
const garde=(o,ok)=>{const r={};for(const c of INSTANTS)if(o&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,c)&&ok(o[c],c))r[c]=o[c];return r};
/* Une heure de prière en commun : à heure fixe (« t ») ou tant de minutes après l'appel (« p »). */
const unCommun=x=>x&&typeof x==='object'&&(minutes(x.t)!=null||Number.isInteger(x.p)&&x.p>=0&&x.p<=90);
/* Des angles et des minutes relevés sur une mosquée, ou réglés à la main. */
function unPerso(p){
 const r=vide().perso;
 if(!p||typeof p!=='object')return r;
 if(entre(p.fajr,8,22))r.fajr=+p.fajr.toFixed(1);
 if(entre(p.isha,8,22))r.isha=+p.isha.toFixed(1);
 if(Number.isInteger(p.apres)&&entre(p.apres,0,180))r.apres=p.apres;
 if(r.apres&&Number.isInteger(p.ramadan)&&entre(p.ramadan,1,180))r.ramadan=p.ramadan;
 for(const k of ['matin','soir'])if(entre(p[k],.84,5))r[k]=+p[k].toFixed(2);
 for(const k of ['proche','midi'])if(p[k]===true)r[k]=true;
 if(p.ombre===1||p.ombre===2)r.ombre=p.ombre;   // l'ombre de l'Asr choisie par la personne, quand sa mosquée en suit une autre
 return r;
}
const desEcarts=o=>garde(o,x=>Number.isInteger(x)&&x!==0&&Math.abs(x)<=ECART);
/* Ce qui ne vaut qu'autour d'une ville : la convention, les minutes ajoutées, la mosquée et ses heures. */
function reglages(b){
 const v=vide(),e={};
 for(const k of LOCAUX)e[k]=v[k];
 if(b.methode==='perso'||b.methode==='mosquee'||V.PAR_ID.has(b.methode))e.methode=b.methode;
 e.perso=unPerso(b.perso);
 if(e.methode!=='mosquee')delete e.perso.ombre;       // elle n'a de sens qu'à côté d'une mosquée
 if(b.asr===2)e.asr=2;
 if(HAUTES.includes(b.hautes))e.hautes=b.hautes;
 if(b.horloge===-60||b.horloge===60)e.horloge=b.horloge;
 e.su=b.su===true;
 e.ecarts=desEcarts(b.ecarts);
 const m=b.mosquee&&typeof b.mosquee==='object'?b.mosquee:{};
 e.mosquee.nom=propre(m.nom,NOM);
 for(const c of [...CLES,'jumua'])if(unCommun(m.h?.[c]))e.mosquee.h[c]=minutes(m.h[c].t)!=null?{t:m.h[c].t}:{p:m.h[c].p};
 const r=m.releve;
 if(e.methode!=='mosquee'&&r&&typeof r==='object')e.mosquee.releve={perso:unPerso(r.perso),ecarts:desEcarts(r.ecarts),asr:r.asr===2?2:1};
 return e;
}
/* L'ombre de l'Asr choisie par la personne, même quand sa mosquée en suit une autre. */
const ombre=e=>e.perso.ombre||e.asr;
/* Suivre autre chose que sa mosquée. Ses minutes s'en vont, et l'ombre de l'Asr redevient celle que la personne avait choisie ; mais le
   réglage relevé sur elle est rangé à côté, et se reprend d'un geste. */
function quitter(e,methode){
 const n=net(e);
 if(n.methode==='mosquee')n.mosquee.releve={perso:n.perso,ecarts:n.ecarts,asr:n.asr};
 n.asr=ombre(n);n.perso={...n.perso};delete n.perso.ombre;n.ecarts={};n.methode=methode;
 return net(n);
}
function reprendre(e){
 const n=net(e),r=n.mosquee.releve;
 if(!r)return n;
 const {ombre,...perso}=r.perso;
 return net({...n,methode:'mosquee',su:true,perso:n.asr===r.asr?perso:{...perso,ombre:n.asr},ecarts:r.ecarts,asr:r.asr});
}
function net(brut){
 const b=brut&&typeof brut==='object'?brut:{},e={...vide(),...reglages(b)};
 e.lieu=unLieu(b.lieu);e.pays=unLieu(b.pays);
 for(const g of Array.isArray(b.gardes)?b.gardes.slice(0,GARDES):[]){const l=unLieu(g?.lieu);if(l)e.gardes.push({lieu:l,...reglages(g)})}
 for(const g of [e,...e.gardes])if(tenue(g.lieu))g.horloge=0;
 e.cloches=garde(b.cloches,(x,c)=>c!=='lever'&&!!x&&CLOCHES.includes(x)&&(x!=='reveil'||c==='fajr'));
 e.avance=garde(b.avance,(x,c)=>c!=='lever'&&AVANCES.includes(x)&&x>0);
 e.commun=garde(b.commun,(x,c)=>c!=='lever'&&AVANCES.includes(x)&&x>0);
 if([5,10,15,20].includes(b.suhur))e.suhur=b.suhur;
 if(['deux','fr','wo'].includes(b.noms))e.noms=b.noms;
 // Le nom écrit en haut des images : une mosquée, un dahira. Rien d'écrit encore (null) : l'image propose la mosquée. Effacé (''): plus de nom.
 e.enseigne=typeof b.enseigne==='string'?propre(b.enseigne,NOM):null;
 return e;
}
/* Au Maroc, soleil.js connaît lui-même l'heure légale, même sur un appareil qui n'est pas à jour : il n'y a rien à corriger à la main. */
const tenue=l=>l?.cc==='MA'||l?.cc==='EH';
const lire=t=>{let o=null;try{o=JSON.parse(t)}catch{}return net(o)};

/* ---- Changer de ville ----
   Les réglages d'une mosquée n'ont de sens qu'autour d'elle. En partant loin, on les range avec leur ville, et la nouvelle suit la
   convention de son pays ; au retour, ils reviennent d'eux-mêmes. */
const rad=Math.PI/180;
function km(a,b){
 const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
 return 12742*Math.asin(Math.min(1,Math.sqrt(h)));
}
const locaux=e=>Object.fromEntries(LOCAUX.map(k=>[k,e[k]]));
/* Réglé à la main : quelque chose à garder. La convention du pays, elle, se retrouve toute seule. */
const regle=e=>e.methode!=='auto'||e.hautes!=='part'||e.horloge!==0||Object.keys(e.ecarts).length>0||Object.keys(e.mosquee.h).length>0||!!e.mosquee.nom||!!e.mosquee.releve;
function demenager(e,lieu){
 const n=net(e),l=unLieu(lieu),avant=n.lieu;
 if(!l)return n;
 n.lieu=l;
 if(!avant||km(avant,l)<=PORTEE)return n;
 const autres=n.gardes.filter(g=>km(g.lieu,avant)>PORTEE),la=autres.find(g=>km(g.lieu,l)<=PORTEE);
 n.gardes=[...regle(n)?[{lieu:avant,...locaux(n)}]:[],...autres.filter(g=>g!==la)].slice(0,GARDES);
 // L'ombre de l'Asr est un choix de la personne : elle la suit. Si c'est la mosquée qui l'avait changée, on revient à la sienne.
 Object.assign(n,la?locaux(la):{...locaux(vide()),asr:ombre(n)});
 // On arrive dans la ville que l'on suivait de loin : c'est celle d'où l'on vient qui devient la ville lointaine.
 if(n.pays&&km(n.pays,l)<=PORTEE)n.pays=avant;
 return net(n);
}
/* Les heures de l'autre ville, « au pays », avec ses propres réglages s'il y en a. */
const auPays=e=>e.pays?{...demenager({...e,pays:null},e.pays),lieu:e.pays}:null;

/* Restaurer une sauvegarde : ce qui est déjà réglé ici reste, la sauvegarde remplit le reste. Quelqu'un qui a seulement choisi sa ville
   sur un téléphone neuf, ou répondu à la question sur sa mosquée, retrouve donc son réglage et ses rappels : une convention prise dans la
   liste cède devant une mosquée relevée. Les réglages d'une autre ville sont rangés avec elle. La correction de l'horloge ne voyage pas :
   elle répare un appareil, pas un lieu. */
const muet=e=>!CLES.some(c=>e.cloches[c]||e.avance[c]||e.commun[c]);
function completer(n,g){
 const deux=n.mosquee.nom&&g.mosquee.nom&&n.mosquee.nom!==g.mosquee.nom;
 if(deux)return;                                     // deux mosquées de la même ville : celle d'ici reste
 const choisie=!['auto','perso','mosquee'].includes(n.methode)&&!n.mosquee.nom,quittee=n.mosquee.releve;   // quittée ici exprès : on n'y revient pas
 const relevee=n.methode==='mosquee',mienne=n.asr;
 if(!quittee&&(n.methode==='auto'||choisie&&g.methode==='mosquee')&&!Object.keys(n.ecarts).length)Object.assign(n,{methode:g.methode,perso:g.perso,ecarts:g.ecarts});
 // Une mosquée relevée garde l'ombre et les nuits claires lues sur elle, ici comme dans la sauvegarde ; à côté, le choix fait ici reste.
 if(n.methode!=='mosquee'){if(n.asr===1)n.asr=ombre(g);if(n.hautes==='part')n.hautes=g.hautes}
 else if(!relevee){
  n.asr=g.asr;n.hautes=g.hautes;
  if(mienne===2){const {ombre:_,...p}=g.perso;n.perso=g.asr===2?p:{...p,ombre:2}}
 }
 n.su=n.su||g.su;
 const releve=quittee||n.methode!=='mosquee'&&(g.mosquee.releve||g.methode==='mosquee'&&{perso:g.perso,ecarts:g.ecarts,asr:g.asr});
 n.mosquee={nom:n.mosquee.nom||g.mosquee.nom,h:{...g.mosquee.h,...n.mosquee.h},...releve?{releve}:{}};
}
function reunir(e,brut){
 const n=net(e),x=net(brut);
 x.horloge=0;for(const g of x.gardes)g.horloge=0;
 if(!x.lieu)return n;
 if(!n.lieu)return x;
 const connues=[n,...n.gardes];
 for(const g of [{lieu:x.lieu,...locaux(x)},...x.gardes]){
  const ici=connues.find(k=>km(k.lieu,g.lieu)<=PORTEE);
  if(ici)completer(ici,g);else if(regle(g)){n.gardes.push(g);connues.push(g)}
 }
 // Une autre ville, mais la même personne : son choix pour l'Asr la suit, comme quand elle déménage.
 if(n.asr===1&&n.methode!=='mosquee'&&km(n.lieu,x.lieu)>PORTEE)n.asr=ombre(x);
 if(muet(n))for(const k of ['cloches','avance','commun'])n[k]=x[k];
 n.suhur=n.suhur||x.suhur;
 if(n.noms==='deux')n.noms=x.noms;
 // Rentré au pays, avec la sauvegarde faite au loin : la ville lointaine est celle d'où l'on vient.
 n.pays=n.pays||(x.pays&&km(x.pays,n.lieu)<=PORTEE?x.lieu:x.pays);n.enseigne=n.enseigne??x.enseigne;
 return net(n);
}

/* ---- La convention suivie ---- */
/* Ce qu'une mosquée garde des usages de son pays : à combien de degrés sous l'horizon le Soleil est compté levé, ou couché, quand ce n'est
   pas au bord du disque ; des heures arrondies à la minute la plus proche, plutôt qu'à la suivante ; un Dhuhr compté depuis le méridien. */
const usages=c=>({...c.matin?{matin:c.matin}:{},...c.soir?{soir:c.soir}:{},...c.proche?{proche:true}:{},...c.midi||c.marges?.dhuhr!=null?{midi:true}:{}});
function convention(e){
 if(e.methode==='perso'||e.methode==='mosquee'){
  const p=e.perso;
  return {id:e.methode,nom:e.methode==='mosquee'?e.mosquee.nom||'Ta mosquée':'Mes propres angles',fajr:p.fajr,isha:p.isha,apres:p.apres||0,...p.ramadan?{ramadan:p.ramadan}:{},...usages(p),sous:direAngles(p)};
 }
 return e.methode==='auto'?V.duPays(e.lieu?.cc):V.PAR_ID.get(e.methode);
}
const deg=x=>String(x).replace('.',',')+'°';
const direApres=c=>`${c.apres} min après le Maghrib${c.ramadan?` (${c.ramadan} pendant le Ramadan)`:''}`;
const direAngles=c=>`Fajr à ${deg(c.fajr)}, Isha ${c.apres?direApres(c):'à '+deg(c.isha)}`;
/* Faut-il demander à la personne quelle convention suit sa mosquée ? Une fois qu'elle a répondu, ou réglé, on n'y revient plus. */
const aDemander=e=>!!e.lieu&&e.methode==='auto'&&!e.su&&V.VARIE.has(e.lieu.cc);

/* ---- Un jour ---- */
/* Le point le plus bas du Soleil au solstice d'été : s'il dépasse à peine l'angle demandé, ou ne l'atteint pas, l'heure doit être bornée. */
const fragile=(lat,angle)=>90-Math.abs(lat)-23.44<angle+1.5;
const COURTE=40*MIN;   // une nuit plus brève que cela ne laisse pas la place aux heures d'une nuit
const repere45=p=>({...p,lat:p.lat<0?-45:45});
function crepuscule(p,j,m,angle,sens,nuit,bord,hautes){
 const t=S.passage(p,m,-angle,sens);
 if(!fragile(p.lat,angle))return {t,estime:false};
 // La résolution de la Ligue islamique mondiale ne parle que des nuits où le signe n'existe pas : la part de nuit relevée au 45e parallèle.
 if(hautes==='repere'){
  if(t!=null)return {t,estime:false};
  const q=repere45(p),n=S.meridien(q,j),b=S.passage(q,n,S.HORIZON,sens),a=S.passage(q,n,-angle,sens),autre=S.passage(q,n+sens*JOUR,S.HORIZON,-sens);
  return {t:bord+(a-b)/Math.abs(autre-b)*nuit,estime:true};
 }
 const borne=bord+sens*nuit*(hautes==='septieme'?1/7:angle/60);
 return t==null||(borne-t)*sens<0?{t:borne,estime:true}:{t,estime:false};
}
/* La clarté d'un jour, telle qu'on la voit : entre le lever et le coucher vrais, sans les minutes de prudence des heures affichées.
   Près des pôles, ce que fait le Soleil ce jour-là : il ne se lève pas (« nuit »), à peine (« ras »), ne se couche pas (« jour »), à peine
   (« bref »). */
function clarte(e,j){
 const c=jour(e,j).clair;
 if(c!=null)return {genre:'',min:Math.round(c/MIN)};
 const l=e.lieu,m=S.meridien(l,j),midi=S.hauteur(m,l);
 return {genre:midi<S.HORIZON?'nuit':midi<1?'ras':S.hauteur(m+JOUR/2,l)>S.HORIZON?'jour':'bref',min:null};
}
const haut=t=>Math.ceil(t/MIN)*MIN,bas=t=>Math.floor(t/MIN)*MIN,proche=t=>Math.round(t/MIN)*MIN;
function calcul(e,j,ramadan){
 const l=e.lieu,c=convention(e),mg=c.marges||{};
 let p={lat:l.lat,lon:l.lon,zone:l.zone},m,polaire=false;
 let lever,coucher,asr,veille,suivant;
 const placer=()=>{
  m=S.meridien(p,j);lever=S.passage(p,m,S.HORIZON,-1);coucher=S.passage(p,m,S.HORIZON,1);asr=S.ombre(p,m,e.asr);
  if(lever==null||coucher==null||asr==null)return false;
  veille=S.passage(p,S.meridien(p,j-1),S.HORIZON,1)??coucher-JOUR;suivant=S.passage(p,S.meridien(p,j+1),S.HORIZON,-1)??lever+JOUR;
  return Math.min(lever-veille,suivant-coucher)>COURTE;
 };
 // Là où le Soleil ne se lève pas, ne se couche pas, ou à peine, toutes les heures sont celles du 45e parallèle, à la même longitude.
 if(!placer()){p=repere45(p);polaire=true;placer()}
 const f=crepuscule(p,j,m,c.fajr,-1,lever-veille,lever,e.hautes),apres=suivi(c,ramadan);
 const i=apres?null:crepuscule(p,j,m,c.isha,1,suivant-coucher,coucher,e.hautes);
 // Au méridien, le Soleil doit encore reculer d'un demi-disque (64 s) : le Dhuhr commence quand il l'a quitté.
 const brut={fajr:f.t,lever:c.matin&&S.passage(p,m,-c.matin,-1)||lever,dhuhr:m+64e3,asr,maghrib:c.soir&&S.passage(p,m,-c.soir,1)||coucher,isha:i?.t};
 const t={},estime={},arrondi=c.proche?proche:haut;
 let court=false;
 for(const k of INSTANTS){
  let x=brut[k];
  if(k==='dhuhr'&&(c.midi||mg.dhuhr!=null))x=m;   // l'organisme a sa propre règle, comptée depuis le méridien ; ses mosquées aussi
  // Un écart fixe après le Maghrib ne peut pas dépasser la moitié d'une nuit d'été très courte.
  if(k==='isha'&&apres){const demi=arrondi(coucher+(suivant-coucher)/2);t.isha=Math.min(t.maghrib+apres*MIN,Math.max(demi,t.maghrib+MIN));court=t.isha<t.maghrib+apres*MIN;continue}
  x+=(mg[k]||0)*MIN;
  t[k]=k==='lever'?(c.proche?proche:bas)(x):arrondi(x);
 }
 // Une Isha comptée depuis le Maghrib suit celui que l'on affiche, minutes réglées comprises.
 for(const k of INSTANTS){t[k]+=((e.ecarts[k]||0)+(k==='isha'&&apres&&e.ecarts.maghrib||0))*MIN;estime[k]=polaire}
 // Un jour très court, ou de grosses minutes de prudence : deux heures ne se marchent jamais dessus.
 for(let k=1;k<INSTANTS.length;k++)if(t[INSTANTS[k]]<=t[INSTANTS[k-1]])t[INSTANTS[k]]=t[INSTANTS[k-1]]+MIN;
 if(f.estime)estime.fajr=true;
 if(i?.estime||court)estime.isha=true;
 return {j,t,estime,polaire,midi:m,clair:polaire?null:coucher-lever};
}
const memo=new Map;
const empreinte=e=>JSON.stringify([e.lieu,e.methode,e.perso,e.asr,e.hautes,e.ecarts]);
function jour(e,j,ramadan=false){
 const k=empreinte(e)+j+(ramadan?'r':'');
 let r=memo.get(k);
 if(!r){if(memo.size>900)memo.clear();memo.set(k,r=calcul(e,j,ramadan))}
 return r;
}
const zone=e=>e.lieu?.zone||'';
/* L'horloge du lieu. « horloge » corrige un téléphone dont les règles d'heure d'été sont périmées. */
function horaire(e,t){const x=local(t+(e.horloge||0)*MIN,zone(e));return {j:x.j,min:x.min,texte:heure(x.min)}}
const dire=(e,t)=>t==null?'—':horaire(e,t).texte;
const jourDe=(e,ms)=>horaire(e,ms).j;
const enInstant=(e,j,min)=>instant(j,min,zone(e))-(e.horloge||0)*MIN;

/* ---- La prière en commun, à la mosquée ---- */
const LOIN=18*60*MIN;   // au-delà, c'est l'heure du lendemain ; en deçà, une erreur de saisie, que l'écran signale
const vendredi=j=>(j+4)%7===5;
function enCommun(e,j,cle,t){
 const h=e.mosquee.h,x=cle==='dhuhr'&&vendredi(j)&&h.jumua||h[cle];
 if(!x)return null;
 if(x.p!=null)return t+x.p*MIN;
 let v=enInstant(e,j,minutes(x.t));
 if((cle==='isha'||cle==='maghrib')&&v<t-LOIN)v+=JOUR;   // notée après minuit, elle appartient à la nuit qui commence
 return v;
}
/* L'heure en commun de ce Dhuhr est celle de la prière du vendredi : seulement si la personne l'a notée, jamais supposée. */
const duVendredi=(e,x)=>!!x.jumua&&!!e.mosquee.h.jumua;
/* Les lignes d'un jour, dans l'ordre. */
function lignes(e,j,ramadan){
 const d=jour(e,j,ramadan);
 return INSTANTS.map(cle=>{
  const t=d.t[cle],commun=cle==='lever'?null:enCommun(e,j,cle,t);
  // « tot » : l'heure notée tombe avant que le temps commence. La saison a tourné, la mosquée a sûrement changé la sienne.
  return {...PAR_CLE.get(cle),t,estime:d.estime[cle],commun,tot:commun!=null&&commun<t,jumua:cle==='dhuhr'&&vendredi(j)};
 });
}
/* Où en est-on ? La prière dont le temps court, la suivante, et le jour à montrer : une Isha d'après minuit garde la veille ouverte. */
function moment(e,ms,ramadan=()=>false){
 const j0=jourDe(e,ms),d=k=>jour(e,k,ramadan(k));
 const actif=d(j0-1).t.isha>ms?j0-1:j0,suite=[];
 for(const k of [j0-1,j0,j0+1])for(const cle of INSTANTS)suite.push({cle,j:k,t:d(k).t[cle],estime:d(k).estime[cle]});
 suite.sort((a,b)=>a.t-b.t);
 const n=suite.findIndex(x=>x.t>ms),avant=suite[n-1],apres=suite.slice(n).find(x=>x.cle!=='lever');
 return {j:actif,avant,courante:avant.cle==='lever'?null:avant,suivante:apres,reste:apres.t-ms,passe:(ms-avant.t)/(suite[n].t-avant.t)};
}
/* La nuit, du Maghrib au Fajr du lendemain : son milieu, et le début de son dernier tiers. */
function nuit(e,j,ramadan=()=>false){
 const x=jour(e,j,ramadan(j)),y=jour(e,j+1,ramadan(j+1)),a=x.t.maghrib,b=y.t.fajr;
 return {debut:a,fin:b,milieu:haut(a+(b-a)/2),tiers:haut(b-(b-a)/3),estime:x.estime.maghrib||y.estime.fajr};
}
/* « 1 h 12 », « 45 min », « moins d'une minute ». */
function duree(ms){
 const m=Math.ceil(ms/MIN);
 return m<=1?'moins d’une minute':m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+p2(m%60):'');
}

/* ---- Se régler sur sa mosquée ----
   La personne recopie les heures affichées aujourd'hui. Pour chacune, on cherche ce qui l'explique : un angle, des minutes de prudence,
   ou bien l'heure de la prière en commun, qui n'est pas le début du temps. Quand les deux se défendent, l'autre lecture est gardée
   (« autre ») : la personne tranche. */
const ANGLES=[18,15,12,17,16,19,20,13,14,18.5,19.5,17.5],PRES=4;
/* Les angles qu'une mosquée peut suivre. Hors d'Europe et d'Amérique du Nord, aucune convention connue ne place le Fajr sous 16° : une
   heure plus tardive y est celle de la prière en commun. Aucune ne porte l'Isha au-delà de 18°. */
const plausible=(e,cle,a)=>{const large=V.VARIE.has(e.lieu.cc);return cle==='fajr'?a>=(large?12:16)&&a<=20:a>=(large?12:15)&&a<=18};
function caler(e,j,saisie,ramadan=false){
 const actuel=convention(e),p={...e,methode:'perso',ecarts:{},perso:{fajr:18,isha:17,apres:0,...usages(actuel)}},r={};
 // À partir de quand l'heure recopiée peut être celle de la prière en commun : un Fajr de 18° au moins, et l'Isha suivie ici.
 const ref=jour({...p,asr:1,perso:{...p.perso,fajr:Math.max(18,actuel.fajr),isha:actuel.isha||17}},j,ramadan).t,d2=jour({...p,asr:2},j,ramadan).t;
 const lu=c=>{const m=minutes(saisie?.[c]);if(m==null)return null;const x=enInstant(e,j,m);return c==='maghrib'&&x<ref.maghrib-LOIN?x+JOUR:x};
 const angleDe=(cle,t,ok)=>{
  let mieux=null,estimee=null;
  for(const a of new Set([actuel[cle],...ANGLES].filter(x=>x&&ok(x)))){
   const x=jour({...p,perso:{...p.perso,[cle]:a}},j,ramadan),ecart=Math.round((t-x.t[cle])/MIN);
   if(x.estime[cle]){if(!estimee&&Math.abs(ecart)<=1)estimee={sorte:'angle',angle:a,ecart,estime:true}}
   else if(!mieux||Math.abs(ecart)<Math.abs(mieux.ecart))mieux={sorte:'angle',angle:a,ecart};
  }
  // Une heure estimée ne dit l'angle que si elle tombe juste, et qu'aucun angle vu dans le ciel ce jour-là ne l'explique mieux.
  if(estimee&&(!mieux||Math.abs(mieux.ecart)>1))return estimee;
  return mieux&&Math.abs(mieux.ecart)<=PRES?mieux:null;
 };
 /* La mosquée affiche la même heure qu'ici, à une minute près : elle suit la même règle, minutes de prudence comprises, et chercher un
    autre angle à cette heure-là dérèglerait le reste de l'année. L'été, loin de l'équateur, l'heure n'est plus celle d'un angle mais une
    estimation, que plusieurs angles donnent : on accepte alors quelques minutes de plus. */
 const tenu=jour(e,j,ramadan);
 const commeIci=(cle,t)=>{
  const a=actuel[cle],flou=tenu.estime[cle];
  if(!a||cle==='isha'&&actuel.apres||Math.abs(t-tenu.t[cle])>(flou?PRES:1)*MIN)return null;
  return {sorte:'angle',angle:a,ecart:Math.round((t-jour({...p,perso:{...p.perso,[cle]:a}},j,ramadan).t[cle])/MIN),...flou?{estime:true}:{}};
 };
 /* Une heure de crépuscule : un angle plausible d'abord, sinon la prière en commun ; l'angle rare reste proposé. */
 const lire2=(cle,t,commun)=>{
  const meme=commeIci(cle,t);
  if(meme)return meme;
  const sur=angleDe(cle,t,a=>a===actuel[cle]||plausible(e,cle,a));
  // Au bout de la plage, une minute de trop suffit (deux, si l'heure d'ici est arrondie au plus proche) : ce n'est plus un angle, c'est
  // l'heure où l'on prie ensemble. Sauf pour l'angle suivi ici : quelques minutes de plus y sont plutôt une marge de prudence.
  if(sur&&commun&&sur.ecart>(actuel.proche?2:1)&&sur.angle!==actuel[cle]&&!plausible(e,cle,sur.angle+(cle==='fajr'?-.5:.5)))return {sorte:'commun',autre:sur};
  if(sur)return commun&&sur.angle!==actuel[cle]?{...sur,autre:{sorte:'commun'}}:sur;
  const rare=angleDe(cle,t,()=>true);
  return commun?{sorte:'commun',...rare?{autre:rare}:{}}:rare||{sorte:'loin'};
 };
 const marge=(t,debut,avant,apres)=>{const n=Math.round((t-debut)/MIN);return n>=-avant&&n<=apres?{sorte:'marge',ecart:n}:null};
 let t=lu('fajr');
 if(t!=null)r.fajr=lire2('fajr',t,t>ref.fajr+PRES*MIN&&t<ref.lever+10*MIN);
 t=lu('dhuhr');
 if(t!=null)r.dhuhr=marge(t,ref.dhuhr,2,12)||{sorte:t>ref.dhuhr&&t<ref.asr+30*MIN?'commun':'loin'};
 t=lu('asr');
 if(t!=null){
  const un=marge(t,ref.asr,8,8),deux=marge(t,d2.asr,4,4);
  // La même heure qu'ici garde l'ombre d'ici : l'hiver, au nord de 64°, les deux Asr se touchent presque.
  r.asr=Math.abs(t-tenu.t.asr)<=MIN?{sorte:'marge',ecart:Math.round((t-(e.asr===2?d2:ref).asr)/MIN),ombre:e.asr}:un?{...un,ombre:1}:deux?{...deux,ombre:2,autre:{sorte:'commun'}}:{sorte:t>ref.asr&&t<ref.maghrib?'commun':'loin'};
 }
 t=lu('maghrib');
 if(t!=null)r.maghrib=marge(t,ref.maghrib,2,12)||{sorte:t>ref.maghrib&&t<ref.maghrib+45*MIN?'commun':'loin'};
 let u=lu('isha');
 if(u!=null){
  if(u<ref.dhuhr)u+=JOUR;
  // Depuis le Maghrib que l'on suivra : celui de la feuille, sauf si c'est l'heure où l'on prie ensemble, ou une heure écartée.
  const n=Math.round((u-(r.maghrib?.sorte==='marge'?lu('maghrib'):tenu.t.maghrib))/MIN),d=suivi(actuel,ramadan);
  r.isha=lire2('isha',u,u>ref.isha+PRES*MIN&&n<=240);
  // « regle » : l'Isha d'ici se compte déjà depuis le Maghrib, et la mosquée affiche la même. « rond » : un écart rond avec le Maghrib
  // affiché peut être une règle à lui seul ; on le signale, la personne tranche.
  if(d&&Math.abs(u-tenu.t.isha)<=MIN)Object.assign(r.isha,{rond:tenu.estime.isha?d:n,regle:true});
  else if(r.maghrib?.sorte==='marge'&&n>=45&&n<=150&&n%15===0)Object.assign(r.isha,{rond:n,...n===d?{regle:true}:{}});
 }
 return r;
}
/* De combien de minutes l'Isha suit le Maghrib ce jour-là, quand c'est la règle ; sinon rien. */
const suivi=(c,ramadan)=>(ramadan&&c.ramadan)||c.apres||0;
/* Ce que veut dire « n minutes après le Maghrib » : la règle du pays, ou de la convention suivie, se garde entière (en Arabie saoudite,
   90 minutes, et 120 pendant le Ramadan, quel que soit le jour où l'on se règle) ; sinon, cet écart-là toute l'année. Une mosquée du pays
   qui affiche l'écart du pays suit sa règle, même si l'on avait choisi une autre convention. */
function apresMaghrib(e,{rond,regle},ramadan){
 const c=convention(e),p=V.duPays(e.lieu?.cc);
 return !c.ramadan&&p.ramadan&&rond===suivi(p,ramadan)?p:regle?c:{apres:rond};
}
/* Les nuits claires de l'été, loin de l'équateur : le Soleil ne descend pas assez pour qu'on y lise un angle, et plusieurs conventions
   donnent la même heure. Un réglage fait ces jours-là reste à vérifier ; voici le premier jour où il sera sûr (null : il l'est déjà). */
const claires=(e,j)=>{const x=jour({...e,methode:'perso',ecarts:{},perso:{fajr:18,isha:18,apres:0}},j);return !!(x.estime.fajr||x.estime.isha)};
function finClaires(e,j){
 if(claires(e,j))for(let k=j+1;k<j+300;k++)if(!claires(e,k))return k;
 return null;
}
/* Ce que devient l'état une fois le réglage accepté. « fixe » : l'Isha est toujours à cet écart du Maghrib. Une prière que la personne
   n'a pas recopiée, ou dont l'heure est celle de la prière en commun, garde l'heure qu'elle avait ce jour-là. Une autre mosquée, sous un
   autre nom, n'hérite pas des heures en commun de la première. */
function adopter(e,j,saisie,r,{fixe=false,nom=null,ramadan=false}={}){
 const n=net(e),actuel=convention(e),dit=nom==null?n.mosquee.nom:propre(nom,NOM),autre=dit&&n.mosquee.nom&&dit!==n.mosquee.nom,h=autre?{}:{...n.mosquee.h},rond=fixe&&r.isha?.rond||0;
 const mienne=n.perso.ombre||n.asr;
 const compte=rond?apresMaghrib(n,r.isha,ramadan):r.isha?.sorte!=='angle'&&actuel.apres?actuel:null;
 n.methode='mosquee';n.su=true;n.ecarts={};
 n.perso={fajr:r.fajr?.sorte==='angle'?r.fajr.angle:actuel.fajr,isha:r.isha?.sorte==='angle'?r.isha.angle:actuel.isha||17,apres:compte?.apres||0,...compte?.ramadan?{ramadan:compte.ramadan}:{},...usages(actuel)};
 if(r.asr?.ombre)n.asr=r.asr.ombre;
 if(n.asr!==mienne)n.perso.ombre=mienne;
 for(const c of CLES)if(r[c]?.sorte==='commun'&&!(c==='isha'&&rond))h[c]={t:saisie[c]};
 n.mosquee={nom:dit,h};
 const avant=jour(e,j,ramadan).t,base=jour(n,j,ramadan).t,m={};
 for(const c of INSTANTS)m[c]=c==='isha'&&rond?rond-suivi(compte,ramadan):r[c]&&'ecart' in r[c]?r[c].ecart:Math.round((avant[c]-base[c])/MIN);
 // Une Isha comptée depuis le Maghrib le suit déjà : pour qu'elle garde son heure, on en retire les minutes du Maghrib.
 if(n.perso.apres&&!rond)m.isha-=m.maghrib;
 for(const c of INSTANTS)m[c]=Math.max(-ECART,Math.min(ECART,m[c]));
 n.ecarts=m;
 return net(n);
}

/* ---- Les rappels ---- */
/* Tout ce qui doit sonner, à partir de « ms » : l'appel, l'avertissement avant l'appel, l'avertissement avant la prière en commun. Une
   heure en commun devenue plus tôt que le début du temps ne sonne pas : la saison a tourné, la mosquée a sûrement changé la sienne. */
function rappels(e,ms,jours,ramadan=()=>false){
 const o=[],j0=jourDe(e,ms)-1;
 if(!e.lieu)return o;
 for(let j=j0;j<=j0+jours+1;j++)for(const x of lignes(e,j,ramadan(j))){
  if(x.cle==='lever')continue;
  const a=e.avance[x.cle],c=e.commun[x.cle],son=e.cloches[x.cle];
  if(son)o.push({t:x.t,cle:x.cle,sorte:'appel',son,pour:x.t});
  if(a)o.push({t:x.t-a*MIN,cle:x.cle,sorte:'avant',pour:x.t,min:a});
  if(c&&x.commun&&!x.tot)o.push({t:x.commun-c*MIN,cle:x.cle,sorte:'commun',pour:x.commun,min:c,jumua:duVendredi(e,x)});
 }
 return o.filter(x=>x.t>ms&&x.t<=ms+jours*JOUR).sort((a,b)=>a.t-b.t);
}
const sonne=e=>CLES.some(c=>e.cloches[c]||e.avance[c]||e.commun[c]&&(e.mosquee.h[c]||c==='dhuhr'&&e.mosquee.h.jumua));

/* ---- Pour Android : un an d'heures, serré dans une chaîne ----
   La page calcule, le téléphone ne fait que lire l'heure suivante, même si l'application n'est plus ouverte. Chaque jour tient en six
   instants de cinq signes en base 36 : trois pour les minutes comptées depuis la veille à 0 h (temps universel), deux pour l'avance de
   l'horloge du lieu, en quarts d'heure. Viennent ensuite, si la mosquée a ses heures, cinq instants de trois signes (« --- » : aucun),
   le jour lunaire de chaque jour (quantième, mois), pour le widget, et les heures estimées de chaque jour, un signe par jour. */
const JOURS_PAQUET=370,b36=(n,k)=>n.toString(36).padStart(k,'0');
/* Un seul nom là où la place manque (notification, agenda), les deux ailleurs, selon le choix de la personne. */
const nomCourt=(e,cle)=>{const x=PAR_CLE.get(cle);return e.noms==='wo'&&x.wo?x.wo:x.nom};
const nomDe=(e,cle)=>{const x=PAR_CLE.get(cle);return e.noms==='deux'&&x.wo?x.nom+' · '+x.wo:nomCourt(e,cle)};
function paquet(e,ms,ramadan=()=>false,jours=JOURS_PAQUET,lune=null,mois=null){
 if(!e.lieu)return null;
 const j0=jourDe(e,ms)-1,mosquee=Object.keys(e.mosquee.h).length>0;
 let h='',c='',l='',flou='';
 for(let j=j0;j<j0+jours;j++){
  if(l!=null&&lune){const x=lune(j);l=x?l+b36(x.jour,1)+b36(x.mois+(x.doute?12:0),1):null}
  const base=(j-1)*1440,jour=lignes(e,j,ramadan(j));
  flou+=b36(CLES.reduce((n,k,i)=>n+(jour.find(x=>x.cle===k).estime?2**i:0),0),1);
  for(const x of jour){
   const m=x.t/MIN,q=horaire(e,x.t);
   h+=b36(m-base,3)+b36((q.j*1440+q.min-m)/15+56,2);
   if(mosquee&&x.cle!=='lever')c+=x.commun==null||x.tot?'---':b36(x.commun/MIN-base,3);
  }
 }
 return {v:1,depart:j0,lieu:e.lieu.nom,mosquee:e.mosquee.nom,noms:CLES.map(k=>nomCourt(e,k)),h,c,
  sons:CLES.map(k=>e.cloches[k]||''),avance:CLES.map(k=>e.avance[k]||0),commun:CLES.map(k=>e.commun[k]||0),
  ...e.mosquee.h.jumua?{jumua:1}:{},.../[^0]/.test(flou)?{flou}:{},...l&&mois?{lune:l,mois}:{}};
}

/* ---- Sans l'application Android : les appels se confient à l'agenda du téléphone, par un fichier .ics ---- */
const utc=ms=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
/* Une prière par événement, à l'heure où son temps commence, avec une alerte à cette heure ou quelques minutes avant.
   « cles » : les prières voulues. L'identifiant ne dépend que du jour et de la prière : un second ajout remplace le premier. La ville n'est
   écrite nulle part : un agenda en ligne n'a pas à la connaître. */
function agenda(e,ms,jours,{ramadan=()=>false,cles=CLES,avant=0}={}){
 const l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TURATH//Heures de priere//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Heures de prière'],j0=jourDe(e,ms);
 let n=0;
 for(let j=j0;j<j0+jours;j++)for(const x of lignes(e,j,ramadan(j))){
  if(x.cle==='lever'||!cles.includes(x.cle)||x.t<=ms)continue;
  n++;
  l.push('BEGIN:VEVENT',`UID:priere-${j}-${x.cle}@turath`,'DTSTAMP:'+utc(ms),'DTSTART:'+utc(x.t),'DTEND:'+utc(x.t+10*MIN),'SUMMARY:'+nu(`${nomCourt(e,x.cle)} · ${direTemps(e,x)}`),'TRANSP:TRANSPARENT',
   ...x.commun&&!x.tot?['DESCRIPTION:'+nu(`${duVendredi(e,x)?'Prière du vendredi':'En commun'} à ${dire(e,x.commun)}`)]:[],'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+nu(nomCourt(e,x.cle)),`TRIGGER:${avant?'-PT'+avant+'M':'PT0S'}`,'END:VALARM','END:VEVENT');
 }
 l.push('END:VCALENDAR');
 return {n,texte:l.map(plier).join('\r\n')+'\r\n'};
}
/* D'où viennent les heures, en une ligne, au bas d'une image ou d'un texte partagé : « ta mosquée », ou « mes propres angles », ne diraient
   rien à qui le reçoit. Le nom de la mosquée effacé dans la feuille d'envoi ne part nulle part. */
const origine=(e,c=convention(e))=>`Heures calculées, ${e.methode==='mosquee'?`réglées sur ${e.enseigne!==''&&e.mosquee.nom||'une mosquée de la ville'}`:e.methode==='perso'?'angles choisis à la main':'convention : '+c.nom}`;
/* Une heure, avec le signe des heures estimées. */
const direTemps=(e,x)=>(x.estime?'≈ ':'')+dire(e,x.t);
/* Les heures d'un jour, en texte, pour un message : celui qui le reçoit doit savoir qu'elles sont calculées, et sur quoi. */
function texte(e,j,titre,ramadan){
 const c=convention(e);
 return `🕌 Heures de prière · ${e.lieu.nom}\n${titre}\n\n`+lignes(e,j,ramadan).map(x=>`${x.cle==='lever'?'Lever':nomDe(e,x.cle)} : ${direTemps(e,x)}${x.commun&&!x.tot?` (${duVendredi(e,x)?'vendredi':'en commun'} ${dire(e,x.commun)})`:''}`).join('\n')+`\n\n${origine(e,c)}${e.methode==='perso'?' : '+direAngles(c):''}`;
}
return {PRIERES,LEVER,CLES,INSTANTS,PAR_CLE,HAUTES,CLOCHES,AVANCES,ECART,NOM,JOUR,MIN,vide,net,lire,km,demenager,auPays,reunir,regle,PORTEE,propre,minutes,heure,unLieu,
 convention,direAngles,direApres,deg,clarte,aDemander,fragile,jour,horaire,dire,jourDe,enInstant,vendredi,enCommun,lignes,moment,nuit,duree,haut,
 caler,finClaires,apresMaghrib,adopter,quitter,reprendre,rappels,sonne,zone,tenue,nomDe,nomCourt,duVendredi,direTemps,origine,paquet,JOURS_PAQUET,agenda,texte};
})();
if(typeof module==='object')module.exports=PriereCoeur;
