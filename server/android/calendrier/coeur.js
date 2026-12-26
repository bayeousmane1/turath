/* Calendrier spirituel : les règles, sans écran.
   Les mois de l'hégire viennent d'une table calculée pour le ciel du Sénégal (mois.js, écrit par lune.cjs). Une date d'ici est donc
   une date calculée : l'annonce fait foi, et la personne peut régler un mois sur l'annonce qu'elle suit.
   Aucune pratique n'est prescrite : le calendrier dit quand, rappelle si on le lui demande, et mène aux outils de l'application. */
const CalendrierCoeur=(()=>{
'use strict';
const T=typeof module==='object'?require('./mois.js'):CalendrierMois;

/* ---- Les jours ---- */
// Un jour est compté depuis le 1er janvier 1970, sans heure ni fuseau : c'est une date du calendrier.
const jourDe=(a,m,d)=>Math.round(Date.UTC(a,m-1,d)/864e5);
const iso=j=>new Date(j*864e5).toISOString().slice(0,10);
function jourIso(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const j=jourDe(+s.slice(0,4),+s.slice(5,7),+s.slice(8));
 return iso(j)===s?j:null;
}
const aujourdhui=ms=>{const d=new Date(ms);return jourDe(d.getFullYear(),d.getMonth()+1,d.getDate())};
const semaineDe=j=>(j+4)%7;   // 0 dimanche … 6 samedi
const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'],SIGLES=['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
const MOIS_G=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MOIS_B=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const MOIS=['Muharram','Safar','Rabîʿ al-Awwal','Rabîʿ ath-Thânî','Jumâdâ al-Ûlâ','Jumâdâ ath-Thâniya','Rajab','Chaabane','Ramadan','Chawwâl','Dhul-Qiʿda','Dhul-Hijja'];
/* Les mêmes mois, en court, pour tenir dans un insigne. */
const MOIS_C=['Muharram','Safar','Rabîʿ I','Rabîʿ II','Jumâdâ I','Jumâdâ II','Rajab','Chaabane','Ramadan','Chawwâl','Dhul-Qiʿda','Dhul-Hijja'];
const premier=n=>n===1?'1er':String(n);
const parts=j=>{const d=new Date(j*864e5);return {a:d.getUTCFullYear(),m:d.getUTCMonth(),d:d.getUTCDate()}};
/* « mardi 5 janvier 2027 » (long), « mardi 5 janvier » (court), « mar. 5 janv. 2027 » (bref). */
function direJour(j,style='long'){
 const p=parts(j),s=semaineDe(j);
 return style==='bref'?`${SIGLES[s].toLowerCase()}. ${premier(p.d)} ${MOIS_B[p.m]} ${p.a}`:`${JOURS[s]} ${premier(p.d)} ${MOIS_G[p.m]}${style==='court'?'':' '+p.a}`;
}
const jourLong=j=>direJour(j),jourCourt=j=>direJour(j,'court');
const dateH=(jour,mois,an)=>`${premier(jour)} ${MOIS[mois-1]}${an?' '+an:''}`;

/* ---- La table des mois ---- */
const bits=h=>{const o=[];for(const c of h){const n=parseInt(c,16);o.push(n>>3&1,n>>2&1,n>>1&1,n&1)}return o};
const suite=t=>{const d=[t.jour];for(const b of bits(t.mois))d.push(d[d.length-1]+29+b);return d};
const R0=T.an*12,BASE={sn:suite(T.sn),uq:suite(T.uq)},LIMITE=bits(T.sn.limite),N=BASE.sn.length-1;
const rang=(an,mois)=>an*12+mois-1;
/* Deux repères : « sn », le croissant visible au Sénégal ; « uq », le calendrier d'Arabie saoudite (Umm al-Qura).
   Hors du Sénégal, les fêtes islamiques et les jours affichés suivent « uq » ; les temps forts des confréries restent à la date du Sénégal. */
const suivi=etat=>etat?.ailleurs?'uq':'sn';
const reglages=(etat,rep)=>etat?.lune?.[rep]||null;
/* Les débuts de mois, une fois posés les réglages de la personne. Un mois réglé reste où elle l'a mis ; ses voisins ne bougent
   que s'il le faut, pour qu'aucun mois ne compte moins de 29 jours ni plus de 30. */
const memo={sn:{cle:'',d:null},uq:{cle:'',d:null}};
function debuts(lune,rep='sn'){
 const base=BASE[rep],cles=Object.keys(lune||{});
 if(!cles.length)return base;
 const cle=JSON.stringify(cles.map(k=>[k,lune[k]])),m=memo[rep];
 if(m.cle===cle)return m.d;
 const d=base.slice(),fixe=new Set;
 for(const k of cles){const i=k-R0;if(i>=0&&i<=N){d[i]=base[i]+lune[k];fixe.add(i)}}
 for(let i=1;i<=N;i++)if(!fixe.has(i))d[i]=Math.min(Math.max(d[i],d[i-1]+29),d[i-1]+30);
 for(let i=N-1;i>=0;i--)if(!fixe.has(i))d[i]=Math.min(Math.max(d[i],d[i+1]-30),d[i+1]-29);
 m.cle=cle;m.d=d;
 return d;
}
const lesDebuts=(etat,rep)=>debuts(reglages(etat,rep),rep);
/* La date de l'hégire d'un jour. Rien hors de la table (2018 à 2077). */
function hegire(j,etat,rep=suivi(etat)){
 const d=lesDebuts(etat,rep);
 if(!(j>=d[0]&&j<d[N]))return null;
 let a=0,b=N;
 while(b-a>1){const m=a+b>>1;if(d[m]<=j)a=m;else b=m}
 return {an:Math.floor((R0+a)/12),mois:(R0+a)%12+1,jour:j-d[a]+1,rang:R0+a,longueur:d[a+1]-d[a]};
}
/* Le jour d'une date de l'hégire. Un 30 dans un mois de 29 jours retombe sur le 29. */
function leJour(an,mois,jour,etat,rep=suivi(etat)){
 const i=rang(an,mois)-R0,d=lesDebuts(etat,rep);
 return i>=0&&i<N?d[i]+Math.min(jour,d[i+1]-d[i])-1:null;
}
/* Un mois : où il commence, ce que dit le calcul, et si ce début s'est joué de peu. */
function unMois(r,etat,rep=suivi(etat)){
 const i=r-R0;
 if(!(i>0&&i<N))return null;
 const d=lesDebuts(etat,rep),l=reglages(etat,rep)||{},pose=Object.prototype.hasOwnProperty.call(l,r),limite=rep==='sn'&&!!LIMITE[i]&&!pose&&d[i]===BASE.sn[i];
 return {rang:r,an:Math.floor(r/12),mois:r%12+1,nom:MOIS[r%12],repere:rep,debut:d[i],longueur:d[i+1]-d[i],calcul:BASE[rep][i],regle:pose?l[r]:null,limite,
  // Le soir du 29, le croissant a été compté vu (mois d'avant de 29 jours) ou non (30 jours) : l'autre jour possible est de l'autre côté.
  autre:limite?d[i]+(BASE.sn[i]-BASE.sn[i-1]===30?-1:1):null};
}

/* ---- Les traditions et leurs temps forts ----
   forme : « jour » (le jour de l'hégire), « nuit » (la nuit qui y mène : on se retrouve la veille au soir), « deux » (la veille et le jour).
   Sans mois ni jour, la date est annoncée chaque année : la personne la note quand elle la connaît.
   Les repères sont des faits vérifiés dans la presse sénégalaise ; aucun ne prescrit une pratique.
   « outil » nomme l'outil de l'application proposé en premier, sans rien imposer. */
const TRADITIONS=[
 {id:'islam',nom:'Fêtes islamiques',court:'Islam',sous:'Ramadan, Korité, Tabaski, Achoura'},
 {id:'mouride',nom:'Tradition Mouride',court:'Mouride',sous:'Grand Magal, Kazu Rajab, Porokhane'},
 {id:'tidiane',nom:'Tradition Tidiane',court:'Tidiane',sous:'Gamou de Tivaouane et de Médina Baye, Ziarra'},
 {id:'layene',nom:'Tradition Layène',court:'Layène',sous:'Appel des Layènes · Cambérène, Ngor et Yoff'},
 {id:'qadiriyya',nom:'Tradition Qadiriyya',court:'Qadiriyya',sous:'Gamou de Ndiassane'}];
const PERSO={id:'perso',nom:'Mes dates',court:'Mes dates',sous:'Le Gamou, la Ziarra ou le Thiant de ton dahira'};
const EVENEMENTS=[
 {id:'nouvel-an',tr:'islam',nom:'Nouvel An de l’hégire',mois:1,jour:1,forme:'jour',sous:'Début de l’année lunaire',
  note:'Premier jour de l’année lunaire, comptée depuis l’hégire : le départ du Prophète ﷺ de La Mecque vers Médine.'},
 {id:'tamkharit',tr:'islam',nom:'Tamkharit (Achoura)',mois:1,jour:10,forme:'nuit',sous:'Dixième jour de Muharram',
  note:'Achoura est le 10 Muharram. Au Sénégal, la Tamkharit se fête la veille au soir.'},
 {id:'gamou',tr:'islam',nom:'Mawlid (Gamou)',mois:3,jour:12,forme:'nuit',sous:'Naissance du Prophète ﷺ',outil:'seance',
  note:'Naissance du Prophète Muhammad ﷺ. Au Sénégal, le Gamou se veille dans la nuit qui mène au 12.'},
 {id:'ramadan',tr:'islam',nom:'Début du Ramadan',mois:9,jour:1,forme:'jour',sous:'Mois béni',outil:'kamil',note:'Premier jour du mois de jeûne.'},
 {id:'nuit27',tr:'islam',nom:'Nuit du 27 Ramadan',mois:9,jour:27,forme:'nuit',sous:'Dix dernières nuits',outil:'kamil',
  note:'Laylat al-Qadr se cherche dans les dix dernières nuits du Ramadan. Au Sénégal, beaucoup de mosquées veillent la nuit du 27.'},
 {id:'korite',tr:'islam',nom:'Korité (Aïd al-Fitr)',mois:10,jour:1,forme:'jour',sous:'Fin du Ramadan',note:'Fête de la fin du Ramadan.'},
 {id:'arafat',tr:'islam',nom:'Jour d’Arafat',mois:12,jour:9,forme:'jour',sous:'Veille de la Tabaski',note:'Les pèlerins se tiennent à Arafat, la veille de la Tabaski.'},
 {id:'tabaski',tr:'islam',nom:'Tabaski (Aïd al-Adha)',mois:12,jour:10,forme:'jour',sous:'Fête du sacrifice',note:'Fête du sacrifice, au moment du pèlerinage à La Mecque.'},
 {id:'magal',tr:'mouride',nom:'Grand Magal de Touba',mois:2,jour:18,forme:'jour',lieu:'Touba',sous:'Départ en exil de Cheikh Ahmadou Bamba',outil:'dollu',
  note:'Commémore le départ en exil de Cheikh Ahmadou Bamba, en 1895. La cérémonie officielle a lieu le lendemain.'},
 {id:'kazu-rajab',tr:'mouride',nom:'Kazu Rajab',mois:7,jour:27,forme:'nuit',lieu:'Touba',sous:'Naissance de Serigne Fallou Mbacké',outil:'dollu',
  note:'Célèbre la naissance de Serigne Fallou Mbacké, deuxième khalife général des mourides, dans la nuit du 27 Rajab. Les fidèles se retrouvent à Touba la veille ; la cérémonie officielle a lieu le lendemain.'},
 {id:'porokhane',tr:'mouride',nom:'Magal de Porokhane',forme:'jour',lieu:'Porokhane',sous:'Mame Diarra Bousso',outil:'dollu',
  note:'Pèlerinage annuel en l’honneur de Mame Diarra Bousso, mère de Cheikh Ahmadou Bamba. Sa date est annoncée chaque année.'},
 {id:'gamou-tivaouane',tr:'tidiane',nom:'Gamou de Tivaouane et de Médina Baye',mois:3,jour:12,forme:'nuit',remplace:'gamou',lieu:'Tivaouane, Kaolack',sous:'Nuit du Mawlid',outil:'seance',
  note:'La nuit du Mawlid, à Tivaouane, à Médina Baye (Kaolack) et dans les autres foyers.'},
 {id:'ziarra-tivaouane',tr:'tidiane',nom:'Ziarra générale de Tivaouane',forme:'jour',lieu:'Tivaouane',sous:'Rassemblement annuel',outil:'seance',
  note:'Rassemblement annuel institué par Serigne Babacar Sy. Sa date est annoncée chaque année.'},
 {id:'appel',tr:'layene',nom:'Appel des Layènes',mois:8,jour:1,forme:'deux',lieu:'Cambérène, Ngor et Yoff',sous:'Appel de Seydina Limamou Laye',outil:'seance',
  note:'Anniversaire de l’Appel de Seydina Limamou Laye. Deux jours de cérémonies, à Cambérène, Ngor et Yoff.'},
 {id:'ndiassane',tr:'qadiriyya',nom:'Gamou de Ndiassane',mois:3,jour:19,forme:'nuit',lieu:'Ndiassane',sous:'Une semaine après le Mawlid',outil:'seance',
  note:'Célébré une semaine après le Mawlid, autour de la famille Kounta.'}];
const DELAIS=[7,2,0],FORMES=['jour','nuit','deux'],MAX_PERSO=40,NOM=60,LIEU=60,ECART=2;
const OUTILS={dollu:{vers:'dollu',court:'Préparer un Dollu',nom:'Préparer un Dollu',sous:'Les khassaïdes de la soirée, dans l’ordre'},
 kamil:{vers:'kamil',court:'Organiser un Khatm',nom:'Organiser un Khatm Kamil',sous:'Une lecture du Coran partagée à plusieurs'},
 seance:{vers:'seance',court:'Préparer une Séance',nom:'Préparer une Séance de dahira',sous:'Le programme, avec un seul QR Code'}};

/* ---- Les réglages de la personne ---- */
const heure=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);
const propre=(t,max)=>String(t??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const repere=s=>typeof s==='string'&&/^[a-z0-9-]{2,24}$/.test(s);
const vide=()=>({v:1,traditions:{islam:true},delais:[2],heure:'09:00',cloches:{},lune:{sn:{},uq:{}},ailleurs:false,dates:{},perso:[],filtre:'tous'});
function unePerso(x){
 if(!x||typeof x!=='object'||!repere(x.id)||!/^p/.test(x.id))return null;
 const nom=propre(x.nom,NOM),forme=FORMES.includes(x.forme)?x.forme:'jour',lieu=propre(x.lieu,LIEU);
 if(!nom)return null;
 const mois=+x.mois,jour=+x.jour;
 if(Number.isInteger(mois)&&mois>=1&&mois<=12&&Number.isInteger(jour)&&jour>=1&&jour<=30)return {id:x.id,tr:'perso',nom,forme,lieu,mois,jour};
 return jourIso(x.date)==null?null:{id:x.id,tr:'perso',nom,forme,lieu,date:x.date};
}
/* Remet d'aplomb des réglages lus sur l'appareil ou dans une sauvegarde : rien d'inattendu n'y reste. */
function net(x){
 const o=vide();
 if(!x||typeof x!=='object')return o;
 if(x.traditions&&typeof x.traditions==='object'){o.traditions={};for(const t of TRADITIONS)if(x.traditions[t.id]===true)o.traditions[t.id]=true}
 if(Array.isArray(x.delais)){const d=DELAIS.filter(n=>x.delais.includes(n));if(d.length)o.delais=d}
 if(heure(x.heure))o.heure=x.heure;
 o.ailleurs=x.ailleurs===true;
 if(Array.isArray(x.perso)){const vus=new Set;for(const p of x.perso){const n=unePerso(p);if(n&&!vus.has(n.id)&&o.perso.length<MAX_PERSO){vus.add(n.id);o.perso.push(n)}}}
 const connus=new Set([...EVENEMENTS.map(e=>e.id),...o.perso.map(p=>p.id)]);
 if(x.cloches&&typeof x.cloches==='object')for(const k of Object.keys(x.cloches))if(connus.has(k)&&typeof x.cloches[k]==='boolean')o.cloches[k]=x.cloches[k];
 for(const rep of ['sn','uq']){
  const l=x.lune?.[rep],b=BASE[rep];let avant=null;
  // Les mois réglés sont gardés dans l'ordre, tant qu'ils tiennent ensemble : entre deux d'entre eux, chaque mois doit pouvoir compter 29 ou 30 jours.
  if(l&&typeof l==='object')for(const k of Object.keys(l).sort()){
   const c=l[k];
   if(!(/^\d{5}$/.test(k)&&k-R0>0&&k-R0<N&&Number.isInteger(c)&&c>=-ECART&&c<=ECART))continue;
   const d=b[k-R0]+c;
   if(avant&&(d-avant.d<29*(k-avant.k)||d-avant.d>30*(k-avant.k)))continue;
   o.lune[rep][k]=c;avant={k:+k,d};
  }
 }
 if(x.dates&&typeof x.dates==='object')for(const e of EVENEMENTS)if(!e.mois&&jourIso(x.dates[e.id])!=null)o.dates[e.id]=x.dates[e.id];
 o.filtre=x.filtre==='perso'||TRADITIONS.some(t=>t.id===x.filtre)?x.filtre:'tous';
 return o;
}
/* Ce qui vaut d'être mis dans la sauvegarde : rien, tant que la personne n'a touché à rien. */
const change=etat=>JSON.stringify({...net(etat),filtre:'tous'})!==JSON.stringify(vide());
/* Restaurer ajoute, sans rien effacer : ce que l'appareil a déjà réglé reste. Sur un appareil où rien n'est réglé, la sauvegarde revient telle quelle. */
function reunir(ici,recu){
 const a=net(ici);
 if(!recu||typeof recu!=='object')return a;
 const b=net(recu);
 if(!change(a))return {...b,filtre:a.filtre};
 const o={...a,traditions:{...b.traditions,...a.traditions},cloches:{...b.cloches,...a.cloches},dates:{...b.dates,...a.dates},
  lune:{sn:{...b.lune.sn,...a.lune.sn},uq:{...b.lune.uq,...a.lune.uq}},delais:DELAIS.filter(d=>a.delais.includes(d)||b.delais.includes(d)),ailleurs:a.ailleurs||b.ailleurs,perso:[...a.perso]};
 for(const p of b.perso)if(!o.perso.some(q=>q.id===p.id)&&o.perso.length<MAX_PERSO)o.perso.push(p);
 return net(o);
}
const active=(etat,tr)=>tr==='perso'||etat.traditions[tr]===true;
const tousLes=etat=>[...EVENEMENTS,...etat.perso];
const trouver=(etat,id)=>tousLes(etat).find(e=>e.id===id)||null;
const tradition=id=>id==='perso'?PERSO:TRADITIONS.find(t=>t.id===id)||null;
/* La cloche d'un temps fort : celle de sa tradition, sauf si la personne l'a réglée à part. */
const sonne=(etat,ev)=>etat.cloches[ev.id]??active(etat,ev.tr);
const basculer=(etat,tr)=>{const t={...etat.traditions};if(t[tr])delete t[tr];else t[tr]=true;return net({...etat,traditions:t})};
/* Régler la cloche d'un temps fort ; revenue à celle de sa tradition, elle n'est plus notée à part. */
function cloche(etat,id,oui){
 const ev=trouver(etat,id);if(!ev)return etat;
 const c={...etat.cloches};
 if(oui===active(etat,ev.tr))delete c[id];else c[id]=oui;
 return net({...etat,cloches:c});
}
/* Un délai s'ajoute ou se retire ; il en reste toujours un. */
function delai(etat,d){
 if(!DELAIS.includes(d))return etat;
 const l=etat.delais.includes(d)?etat.delais.filter(x=>x!==d):[...etat.delais,d];
 return l.length?net({...etat,delais:l}):etat;
}
/* Régler un mois sur une annonce : de −2 à +2 jours par rapport au calcul. 0 dit « c'est bien ça » ; null revient au calcul.
   Le dernier réglage l'emporte : un autre mois, réglé d'une façon qui ne tient plus avec celui-ci, revient au calcul. */
function regler(etat,r,c,rep=suivi(etat)){
 const l={...etat.lune[rep]},b=BASE[rep];
 if(c==null)delete l[r];
 else if(r-R0>0&&r-R0<N){
  l[r]=Math.max(-ECART,Math.min(ECART,Math.round(c)));
  const d=b[r-R0]+l[r];
  for(const k of Object.keys(l)){const n=Math.abs(k-r),g=Math.abs(b[k-R0]+l[k]-d);if(n&&(g<29*n||g>30*n))delete l[k]}
 }
 return net({...etat,lune:{...etat.lune,[rep]:l}});
}
const annoncer=(etat,id,date)=>{const d={...etat.dates};if(jourIso(date)==null)delete d[id];else d[id]=date;return net({...etat,dates:d})};
function persoPoser(etat,p){
 const id=repere(p.id)?p.id:'p'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36),n=unePerso({...p,id});
 if(!n)return null;
 if(!etat.perso.some(q=>q.id===id)&&etat.perso.length>=MAX_PERSO)return null;
 return {etat:net({...etat,perso:[...etat.perso.filter(q=>q.id!==id),n]}),id};
}
const persoOter=(etat,id)=>{const c={...etat.cloches};delete c[id];return net({...etat,cloches:c,perso:etat.perso.filter(p=>p.id!==id)})};

/* ---- Quand ? ---- */
const repereDe=(etat,ev)=>etat.ailleurs&&(ev.tr==='islam'||ev.tr==='perso')?'uq':'sn';
/* Une tenue : un temps fort, une année donnée. « debut » est le jour où l'on se retrouve, « fin » le dernier jour. */
function tenue(etat,ev,an){
 const avant=ev.forme==='jour'?0:1;
 if(!ev.mois){
  const j=jourIso(ev.tr==='perso'?ev.date:etat.dates[ev.id]);
  return j==null?null:{ev,an:null,debut:j,fin:j+avant,repere:null,source:ev.tr==='perso'?'perso':'annonce',limite:false,autre:null};
 }
 const rep=repereDe(etat,ev),fin=leJour(an,ev.mois,ev.jour,etat,rep);
 if(fin==null)return null;
 const m=unMois(rang(an,ev.mois),etat,rep),o={ev,an,debut:fin-avant,fin,repere:rep,source:m?.regle!=null?'annonce':'calcul',limite:false,autre:null};
 if(m?.limite){o.limite=true;o.autre=o.debut+(m.autre-m.debut)}
 // Hors du Sénégal, la date du pays reste dite à côté de la fête.
 if(rep==='uq'&&ev.tr==='islam'){const pays=leJour(an,ev.mois,ev.jour,etat,'sn');if(pays!=null&&pays!==fin)o.pays={ev,debut:pays-avant,fin:pays}}
 return o;
}
/* La prochaine tenue : celle dont le dernier jour n'est pas passé. */
/* Les fois suivantes d'un temps fort qui revient chaque année lunaire : pour qui prépare un voyage longtemps à l'avance. */
const suivantes=(etat,o,n=2)=>o?.an==null?[]:Array.from({length:n},(_,i)=>tenue(etat,o.ev,o.an+i+1)).filter(Boolean);
/* L'âge de la Lune, de 0 (nouvelle lune) à 1 (la suivante) ; 0,5 : pleine lune. D'après la lunaison moyenne : juste à une demi-journée près,
   assez pour dessiner la Lune du soir, pas pour annoncer un croissant (pour cela, voir lune.cjs). */
const phase=ms=>{const f=((ms/864e5-10962.59766)/29.530588861)%1;return f<0?f+1:f};
function prochaine(etat,ev,j0){
 if(!ev.mois){const o=tenue(etat,ev,0);return o&&o.fin>=j0?o:null}
 const h=hegire(j0,etat);
 if(!h)return null;
 for(let an=h.an-1;an<=h.an+2;an++){const o=tenue(etat,ev,an);if(o&&o.fin>=j0)return o}
 return null;
}
/* Ce que montre un filtre : « tous », une tradition, ou « perso ». Sous « tous », la nuit du Mawlid n'est dite qu'une fois :
   par le Gamou de Tivaouane quand ses rappels sont en route, sinon par le Mawlid. */
function visibles(etat,filtre='tous'){
 const l=tousLes(etat);
 return filtre==='tous'?l.filter(e=>e.remplace?sonne(etat,e):!l.some(x=>x.remplace===e.id&&sonne(etat,x))):l.filter(e=>e.tr===filtre);
}
/* Les temps forts à venir, dans l'ordre ; ceux dont la date n'est pas encore annoncée viennent à la fin. */
function aVenir(etat,j0,filtre='tous'){
 const dates=[],sans=[];
 for(const ev of visibles(etat,filtre)){const o=prochaine(etat,ev,j0);if(o)dates.push(o);else if(!ev.mois&&ev.tr!=='perso')sans.push({ev,sansDate:true})}
 dates.sort((a,b)=>a.debut-b.debut||a.fin-b.fin);
 return [...dates,...sans];
}
/* Le prochain temps fort : parmi ceux dont les rappels sont en route ; à défaut, le premier qui vient. */
function prochain(etat,j0,filtre='tous'){
 const l=aVenir(etat,j0,filtre).filter(o=>!o.sansDate);
 return (filtre==='tous'&&l.find(o=>sonne(etat,o.ev)))||l[0]||null;
}
/* Les temps forts d'un jour donné (passés compris), pour les points du calendrier. */
function ceJour(etat,j,filtre='tous'){
 const h=hegire(j,etat),o=[];
 for(const ev of visibles(etat,filtre))for(const an of ev.mois&&h?[h.an-1,h.an,h.an+1]:[0]){
  const t=tenue(etat,ev,an);
  if(t&&j>=t.debut&&j<=t.fin){o.push(t);break}
 }
 return o;
}
const caseDe=(etat,j,filtre)=>({j,sigle:SIGLES[semaineDe(j)],h:hegire(j,etat),g:parts(j).d,tenues:ceJour(etat,j,filtre)});
const lundiDe=j=>j-(semaineDe(j)+6)%7;
const titreMois=rangs=>rangs.map((r,i)=>MOIS[r%12]+(i===rangs.length-1?' '+Math.floor(r/12):'')).join(' – ');
/* La semaine d'un jour, du lundi au dimanche, avec la date de l'hégire de chaque jour. */
function semaine(etat,j,filtre='tous'){
 const lundi=lundiDe(j),jours=[];
 for(let k=0;k<7;k++)jours.push(caseDe(etat,lundi+k,filtre));
 return {lundi,jours,titre:titreMois([...new Set(jours.filter(x=>x.h).map(x=>x.h.rang))])};
}
/* Un mois lunaire entier, rangé en semaines du lundi au dimanche ; les cases d'avant le 1er et d'après le dernier jour restent vides. */
function grille(etat,r,filtre='tous'){
 const m=unMois(r,etat);
 if(!m)return null;
 const lignes=[],fin=m.debut+m.longueur-1,p=parts(m.debut),q=parts(fin);
 for(let l=lundiDe(m.debut);l<=fin;l+=7){const ligne=[];for(let k=0;k<7;k++){const j=l+k;ligne.push(j<m.debut||j>fin?null:caseDe(etat,j,filtre))}lignes.push(ligne)}
 return {mois:m,lignes,titre:`${m.nom} ${m.an}`,
  sous:p.m===q.m?`du ${premier(p.d)} au ${q.d} ${MOIS_G[q.m]} ${q.a}`:`du ${premier(p.d)} ${MOIS_G[p.m]}${p.a===q.a?'':' '+p.a} au ${premier(q.d)} ${MOIS_G[q.m]} ${q.a}`};
}

/* ---- Les mots ---- */
function dans(o,j0){
 const n=o.debut-j0;
 return n>1?`Dans ${n} jours`:n===1?'Demain':n===0&&o.ev.forme==='nuit'?'Ce soir':'Aujourd’hui';
}
/* « mardi 5 janvier 2027 », « nuit du mardi 5 au mercredi 6 janvier 2027 », « samedi 9 et dimanche 10 janvier 2027 ». */
function quand(o,style='long'){
 const fin=direJour(o.fin,style);
 if(o.debut===o.fin)return fin;
 const a=parts(o.debut),b=parts(o.fin),s=semaineDe(o.debut),nom=style==='bref'?SIGLES[s].toLowerCase()+'.':JOURS[s];
 const debut=a.m===b.m?`${nom} ${premier(a.d)}`:`${nom} ${premier(a.d)} ${(style==='bref'?MOIS_B:MOIS_G)[a.m]}`;
 return o.ev.forme==='nuit'?`nuit du ${debut} au ${fin}`:`${debut} et ${fin}`;
}
/* « 27 Rajab 1448 », « nuit du 27 Rajab 1448 » ; pour une date donnée en clair, la date de l'hégire de ce jour-là. */
function dateHegire(o,etat,an=true){
 if(o.ev.mois)return (o.ev.forme==='nuit'?'nuit du ':'')+dateH(o.ev.jour,o.ev.mois,an&&o.an);
 const h=hegire(o.fin,etat);
 return h?dateH(h.jour,h.mois,an&&h.an):'';
}
/* D'où vient la date, en une phrase. */
function origine(o){
 if(o.source==='perso')return 'Date que tu as notée.';
 if(o.source==='annonce')return o.ev.mois?'Date réglée sur l’annonce que tu suis.':'Date annoncée, que tu as notée.';
 if(o.repere==='uq')return 'Date du calendrier d’Arabie saoudite. L’annonce de ta mosquée fait foi.'+(o.pays?` Au Sénégal : ${quand(o.pays)}.`:'');
 return o.limite?`Date calculée, à un jour près : ce soir-là, le croissant sera difficile à voir. Ce sera peut-être le ${jourCourt(o.autre)}. L’annonce fait foi.`
  :'Date calculée d’après le croissant visible au Sénégal. L’annonce fait foi.';
}
/* En deux mots, sous un titre. */
const sure=o=>o.source==='perso'?'':o.source==='annonce'?'date annoncée':o.limite?'date calculée, à un jour près':'date calculée';
const pastille=etat=>etat.delais.map(d=>d?'J-'+d:etat.delais.length>1?'J':'Jour J').join(' · ');
const pl=(n,un,des)=>n+' '+(n>1?des:un);
function resume(etat){
 const n=TRADITIONS.filter(t=>etat.traditions[t.id]).length,d=etat.delais.map(x=>x?pl(x,'jour','jours')+' avant':'le jour même');
 return `${n?pl(n,'tradition active','traditions actives'):'Aucune tradition active'} · Rappel ${d.length>1?d.slice(0,-1).join(', ')+' et '+d[d.length-1]:d[0]} à ${etat.heure}`;
}
/* Le texte à partager : la date, d'où elle vient, et rien d'autre. */
function partage(o,etat){
 const h=dateHegire(o,etat);
 return `${o.ev.nom}\n${quand(o).replace(/^./,c=>c.toUpperCase())}${h?` (${h})`:''}\n${o.source==='calcul'?'Date calculée : l’annonce fait foi.\n':''}— TURÂTH`;
}
/* Les jours qu'une annonce peut désigner, autour du calcul : pour dire « l'annonce est différente ». */
function annonces(etat,o){
 if(!o.ev.mois||!o.repere)return [];
 const r=rang(o.an,o.ev.mois),m=unMois(r,etat,o.repere);
 if(!m)return [];
 const l=[];
 for(let c=-ECART;c<=ECART;c++){
  const essai=tenue(regler(etat,r,c,o.repere),o.ev,o.an);
  if(essai)l.push({c,debut:essai.debut,fin:essai.fin,ev:o.ev,calcul:c===0,choisi:essai.debut===o.debut});
 }
 return l;
}

/* ---- Les rappels ----
   Pour chaque temps fort dont la cloche est en route : un rappel à l'heure choisie, tant de jours avant le jour où l'on se retrouve.
   Deux rappels au même instant n'en font qu'un. La liste couvre un peu plus d'un an ; elle est refaite à chaque ouverture. */
const PORTEE=400,MAX_RAPPELS=60;
const instant=(j,h)=>{const p=parts(j);return new Date(p.a,p.m,p.d,+h.slice(0,2),+h.slice(3),0,0).getTime()};
function titreRappel(o,d){
 const n=o.ev.nom;
 return d?`${n} dans ${d} jours`:o.ev.forme==='nuit'?`${n}, c’est ce soir`:o.ev.forme==='deux'?`${n} : aujourd’hui et demain`:`${n}, c’est aujourd’hui`;
}
function rappels(etat,maintenant){
 const j0=aujourdhui(maintenant),parJour=new Map;
 for(const ev of visibles(etat,'tous')){
  if(!sonne(etat,ev))continue;
  // La prochaine tenue, et celle d'après quand elle tombe encore dans l'année qui vient.
  const l=[],o=prochaine(etat,ev,j0);
  if(o){l.push(o);if(ev.mois){const s=tenue(etat,ev,o.an+1);if(s)l.push(s)}}
  for(const t of l)for(const d of etat.delais){
   const j=t.debut-d;
   if(j-j0>PORTEE||instant(j,etat.heure)<=maintenant)continue;
   if(!parJour.has(j))parJour.set(j,[]);
   parJour.get(j).push({t,d});
  }
 }
 return [...parJour.keys()].sort((a,b)=>a-b).slice(0,MAX_RAPPELS).map((j,i)=>{
  const l=parJour.get(j),seul=l.length===1,{t,d}=l[0];
  return {id:'c'+i.toString(36).padStart(2,'0'),date:iso(j),heure:etat.heure,vers:seul?'evenement/'+t.ev.id:'',
   titre:(seul?titreRappel(t,d):`${l.length} temps forts approchent`).slice(0,60),
   texte:(seul?quand(t,'court')+(t.source==='calcul'?' · '+sure(t):''):l.map(x=>x.t.ev.nom).join(' · ')).slice(0,90)};
 });
}
/* Sur l'accueil : les temps forts dont la cloche est en route et qui arrivent dans les deux jours, ou qui ont lieu. */
const proches=(etat,j0)=>aVenir(etat,j0,'tous').filter(o=>!o.sansDate&&sonne(etat,o.ev)&&o.debut-j0<=2);

/* ---- Sans l'application Android : les dates se confient à l'agenda du téléphone, par un fichier .ics ---- */
const p2=n=>String(n).padStart(2,'0');
const octets=c=>{const p=c.codePointAt(0);return p<0x80?1:p<0x800?2:p<0x10000?3:4};
function plierLigne(l){
 const o=[];let cours='',n=0;
 for(const c of l){const k=octets(c);if(n+k>73){o.push(cours);cours=' ';n=1}cours+=c;n+=k}
 o.push(cours);return o.join('\r\n');
}
const nu=s=>String(s).replace(/[\\;,]/g,x=>'\\'+x).replace(/\n/g,'\\n');
const dateIcs=j=>iso(j).replace(/-/g,'');
/* L'alarme d'un rendez-vous d'une journée entière part de minuit : tant de jours avant, à l'heure choisie. */
function declic(d,h){
 const m=+h.slice(0,2)*60+ +h.slice(3)-d*1440,a=Math.abs(m),jours=Math.floor(a/1440),hh=Math.floor(a%1440/60),mm=a%60;
 return `${m<0?'-':''}P${jours?jours+'D':''}${hh||mm||!jours?'T'+(hh?hh+'H':'')+(mm||!hh?mm+'M':''):''}`;
}
/* Les tenues à venir dont la cloche est en route (un an), ou une seule si « id » est donné. */
function agenda(etat,maintenant,id){
 const j0=aujourdhui(maintenant),u=new Date(maintenant);
 const seul=id&&trouver(etat,id),l=(id?[seul&&prochaine(etat,seul,j0)].filter(Boolean):aVenir(etat,j0,'tous').filter(o=>!o.sansDate&&sonne(etat,o.ev))).filter(o=>o.debut-j0<=PORTEE);
 if(!l.length)return '';
 const tampon=u.getUTCFullYear()+p2(u.getUTCMonth()+1)+p2(u.getUTCDate())+'T'+p2(u.getUTCHours())+p2(u.getUTCMinutes())+p2(u.getUTCSeconds())+'Z';
 const o=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TURATH//Calendrier//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const t of l){
  const h=dateHegire(t,etat);
  o.push('BEGIN:VEVENT',`UID:calendrier-${t.ev.id}-${t.an||iso(t.debut)}@turath`,'DTSTAMP:'+tampon,'DTSTART;VALUE=DATE:'+dateIcs(t.debut),'DTEND;VALUE=DATE:'+dateIcs(t.fin+1),
   'SUMMARY:'+nu(t.ev.nom),'DESCRIPTION:'+nu([h&&h.replace(/^./,c=>c.toUpperCase())+'.',t.source==='calcul'&&'Date calculée : l’annonce fait foi.'].filter(Boolean).join(' ')),'TRANSP:TRANSPARENT');
  for(const d of etat.delais)o.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+nu(titreRappel(t,d)),'TRIGGER:'+declic(d,etat.heure),'END:VALARM');
  o.push('END:VEVENT');
 }
 o.push('END:VCALENDAR');
 return o.map(plierLigne).join('\r\n')+'\r\n';
}

return {MOIS,MOIS_C,JOURS,SIGLES,TRADITIONS,PERSO,EVENEMENTS,OUTILS,DELAIS,FORMES,NOM,LIEU,MAX_PERSO,ECART,N,R0,
 jourDe,iso,jourIso,aujourdhui,semaineDe,direJour,jourCourt,jourLong,dateH,premier,rang,suivi,debuts,hegire,leJour,unMois,
 heure,propre,vide,net,reunir,change,active,tousLes,trouver,tradition,sonne,basculer,cloche,delai,regler,annoncer,persoPoser,persoOter,
 repereDe,tenue,prochaine,suivantes,phase,visibles,aVenir,prochain,ceJour,semaine,grille,dans,quand,dateHegire,origine,sure,pastille,pl,resume,partage,annonces,
 instant,titreRappel,rappels,proches,declic,agenda,ics:{plier:plierLigne,nu}};
})();
if(typeof module==='object')module.exports=CalendrierCoeur;
