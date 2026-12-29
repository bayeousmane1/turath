/* Carnet de douas : les règles, sans écran ni stockage.
   Une intention est un texte que la personne écrit avec ses mots. Rien n'est proposé à sa place : ni formule, ni mérite, ni heure de prière.
   Les « moments » (Fajr, Vendredi, Nuit, ou les siens) rangent les intentions ; chacun peut avoir un rappel, à l'heure qu'elle choisit elle-même. */
const DouasCoeur=(()=>{
'use strict';
const MAX=400,TEXTE=2000,MERCI=600,NOM=28,MOMENTS=12,AVANT=30,APRES=120;
const POUR=[['parents','Mes parents'],['defunts','Mes défunts'],['famille','Ma famille'],['sante','Santé'],['etudes','Études & examens'],['projets','Projets']];
const TOUS=[0,1,2,3,4,5,6],ETATS=['cours','exaucee','rangee'],VERROUS=[0,1,5];
const FIXES=[{id:'fajr',nom:'Fajr',jours:TOUS},{id:'vendredi',nom:'Vendredi',jours:[5]},{id:'nuit',nom:'Nuit',jours:TOUS}];
const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'],SIGLES=['SU','MO','TU','WE','TH','FR','SA'];
/* Ce que dit un rappel. Discret : rien qui laisse deviner de quoi il s'agit à qui verrait l'écran. */
const DISCRET='TURÂTH',PHRASE='C’est le moment que tu as choisi.';

/* ---- Nettoyer ce qui vient de l'écran, de l'appareil ou d'une sauvegarde ---- */
const propre=(t,max)=>String(t??'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').replace(/\t/g,' ').replace(/ {2,}/g,' ').replace(/[ \u00a0]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim().slice(0,max).trim();
const ligne=(t,max)=>propre(t,max*2).replace(/\s+/g,' ').slice(0,max).trim();
const heure=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);
/* Une référence « sourate:verset » plausible (114 sourates, 286 versets au plus) ; l'écran vérifie ensuite qu'elle existe dans le texte. */
const verset=v=>{const m=typeof v==='string'&&/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(v);return !!m&&+m[1]<=114&&+m[2]<=286};
const entier=x=>Number.isFinite(x)&&x>0?Math.floor(x):0;
const p2=n=>String(n).padStart(2,'0');
/* Une date du calendrier, écrite AAAA-MM-JJ : le 30 février n'en est pas une. */
function date(d){
 const m=typeof d==='string'&&/^(2[01]\d\d)-(\d\d)-(\d\d)$/.exec(d);
 if(!m)return false;
 const t=new Date(+m[1],+m[2]-1,+m[3]);
 return t.getFullYear()===+m[1]&&t.getMonth()===+m[2]-1&&t.getDate()===+m[3];
}
const jour=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const minuit=d=>new Date(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8)).getTime();
/* Dans combien de jours tombe cette date : 0 aujourd'hui, 1 demain, négatif une fois passée. L'arrondi absorbe le changement d'heure. */
const ecart=(d,maintenant)=>Math.round((minuit(d)-minuit(jour(maintenant)))/864e5);
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function quand(d,maintenant){
 const n=ecart(d,maintenant),a=+d.slice(0,4),le=(+d.slice(8)===1?'1er':+d.slice(8))+' '+MOIS[+d.slice(5,7)-1]+(a===new Date(maintenant).getFullYear()?'':' '+a);
 return n===0?'aujourd’hui':n===1?'demain':n>1&&n<=14?'dans '+n+' jours':n<0?'c’était le '+le:'le '+le;
}
const LETTRES='abcdefghijklmnopqrstuvwxyz0123456789';
const repere=(alea=Math.random)=>Array.from({length:8},()=>LETTRES[Math.floor(alea()*36)%36]).join('');

function moment(o,fixe){
 const h=heure(o?.heure)?o.heure:'';
 if(fixe)return {id:fixe.id,nom:fixe.nom,jours:[...fixe.jours],heure:h,rappel:!!o?.rappel&&!!h};
 if(!o||typeof o!=='object'||!/^m[a-z0-9]{5,10}$/.test(o.id||''))return null;
 const nom=ligne(o.nom,NOM),jours=[...new Set((Array.isArray(o.jours)?o.jours:[]).filter(j=>Number.isInteger(j)&&j>=0&&j<=6))].sort((a,b)=>a-b);
 return nom?{id:o.id,nom,jours:jours.length?jours:[...TOUS],heure:h,rappel:!!o.rappel&&!!h}:null;
}
function intention(o,connus){
 if(!o||typeof o!=='object'||!/^[a-z0-9]{6,12}$/.test(o.id||''))return null;
 const t=propre(o.t,TEXTE),v=verset(o.verset)?o.verset:'';
 if(!t&&!v)return null;
 const etat=ETATS.includes(o.etat)?o.etat:'cours',cree=entier(o.cree);
 const i={id:o.id,t,pour:ligne(o.pour,NOM),moments:[...new Set((Array.isArray(o.moments)?o.moments:[]).filter(m=>connus.has(m)))],cree,maj:entier(o.maj)||cree,etat};
 if(v)i.verset=v;
 if(date(o.date)){i.date=o.date;if(heure(o.alerte))i.alerte=o.alerte}
 if(etat!=='cours')i.quand=entier(o.quand)||i.maj;
 if(etat==='exaucee'){const m=propre(o.merci,MERCI);if(m)i.merci=m}
 return i;
}
/* Tout carnet lu passe par ici : ce qui n'est pas reconnu est laissé de côté, jamais deviné. */
function net(x){
 const brut=x&&typeof x==='object'&&!Array.isArray(x)?x:{},ms=Array.isArray(brut.moments)?brut.moments:[];
 const moments=FIXES.map(f=>moment(ms.find(o=>o&&o.id===f.id),f));
 for(const o of ms){if(moments.length>=MOMENTS)break;const m=moment(o);if(m&&!moments.some(y=>y.id===m.id))moments.push(m)}
 const connus=new Set(moments.map(m=>m.id)),vus=new Set,intentions=[];
 for(const o of Array.isArray(brut.intentions)?brut.intentions:[]){
  if(intentions.length>=MAX)break;
  const i=intention(o,connus);
  if(i&&!vus.has(i.id)){vus.add(i.id);intentions.push(i)}
 }
 const r=brut.reglages&&typeof brut.reglages==='object'?brut.reglages:{};
 return {v:1,intentions,moments,reglages:{discret:r.discret!==false,verrou:VERROUS.includes(r.verrou)?r.verrou:1,vu:!!r.vu}};
}
const vide=()=>net(null);
const ids=m=>new Set(m.moments.map(x=>x.id));

/* ---- Écrire, corriger, ranger. Chaque geste rend {m} (le carnet d'après) ou {e} (pourquoi rien n'a changé). ---- */
function ajouter(m,d,maintenant,id=repere()){
 const i=intention({t:d?.t,pour:d?.pour,moments:d?.moments,verset:d?.verset,date:d?.date,alerte:d?.alerte,id,cree:maintenant,maj:maintenant,etat:'cours'},ids(m));
 if(!i)return {e:'vide'};
 if(m.intentions.some(x=>x.id===i.id))return {e:'bad'};
 if(m.intentions.length>=MAX)return {e:'plein'};
 return {m:{...m,intentions:[...m.intentions,i]},id:i.id};
}
function changer(m,id,d,maintenant){
 const k=m.intentions.findIndex(x=>x.id===id);
 if(k<0)return {e:'absent'};
 const i=intention({...m.intentions[k],...d,id,cree:m.intentions[k].cree,maj:maintenant},ids(m));
 if(!i)return {e:'vide'};
 const l=[...m.intentions];l[k]=i;
 return {m:{...m,intentions:l},id};
}
const oter=(m,id)=>({...m,intentions:m.intentions.filter(x=>x.id!==id)});
const exaucer=(m,id,merci,maintenant)=>changer(m,id,{etat:'exaucee',quand:maintenant,merci},maintenant);
const ranger=(m,id,maintenant)=>changer(m,id,{etat:'rangee',quand:maintenant,merci:''},maintenant);
const reprendre=(m,id,maintenant)=>changer(m,id,{etat:'cours',quand:0,merci:''},maintenant);

/* ---- Lire le carnet ---- */
const enCours=m=>m.intentions.filter(i=>i.etat==='cours');
/* « libre » : les intentions qui n'ont pas de moment. */
const duMoment=(m,id)=>enCours(m).filter(i=>id==='libre'?!i.moments.length:id==='toutes'||i.moments.includes(id));
const nomPour=p=>p?(POUR.find(x=>x[0]===p)||[0,p])[1]:'';
const trouver=(m,id)=>m.intentions.find(x=>x.id===id)||null;
const leMoment=(m,id)=>m.moments.find(x=>x.id===id)||null;
/* Pour qui, pour quoi : les rubriques proposées d'abord, puis celles que la personne a nommées, puis le reste. */
function parPour(m){
 const l=enCours(m),groupes=[];
 for(const [id,nom] of POUR){const g=l.filter(i=>i.pour===id);if(g.length)groupes.push({id,nom,l:g})}
 const libres=[...new Set(l.map(i=>i.pour).filter(p=>p&&!POUR.some(x=>x[0]===p)))].sort((a,b)=>a.localeCompare(b,'fr'));
 for(const p of libres)groupes.push({id:p,nom:p,l:l.filter(i=>i.pour===p)});
 const sans=l.filter(i=>!i.pour);
 if(sans.length)groupes.push({id:'',nom:'Sans précision',l:sans});
 return groupes;
}
const passees=(m,etat)=>m.intentions.filter(i=>i.etat===etat).sort((a,b)=>b.quand-a.quand);
const compter=m=>({cours:enCours(m).length,exaucees:passees(m,'exaucee').length,rangees:passees(m,'rangee').length});
/* Changer l'ordre dans une liste : l'intention échange sa place avec sa voisine de la même liste. */
function deplacer(m,id,sens,liste){
 const l=duMoment(m,liste).map(i=>i.id),k=l.indexOf(id),autre=l[k+(sens<0?-1:1)];
 if(k<0||!autre)return m;
 const t=[...m.intentions],a=t.findIndex(x=>x.id===id),b=t.findIndex(x=>x.id===autre);
 [t[a],t[b]]=[t[b],t[a]];
 return {...m,intentions:t};
}
const plier=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـʿʾʼ’']/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function chercher(m,mots){
 const q=plier(mots).split(' ').filter(Boolean);
 if(!q.length)return [];
 return m.intentions.filter(i=>{const t=plier([i.t,nomPour(i.pour),i.merci||'',i.verset||''].join(' '));return q.every(x=>t.includes(x))});
}

/* ---- Les moments ---- */
function momentAjouter(m,d,id='m'+repere().slice(0,6)){
 const mo=moment({id,nom:d?.nom,jours:d?.jours,heure:d?.heure,rappel:d?.rappel});
 if(!mo)return {e:'vide'};
 if(m.moments.length>=MOMENTS)return {e:'plein'};
 if(m.moments.some(x=>x.id===mo.id||plier(x.nom)===plier(mo.nom)))return {e:'double'};
 return {m:{...m,moments:[...m.moments,mo]},id:mo.id};
}
function momentChanger(m,id,d){
 const k=m.moments.findIndex(x=>x.id===id);
 if(k<0)return {e:'absent'};
 const fixe=FIXES.find(f=>f.id===id),mo=moment({...m.moments[k],...d,id},fixe);
 if(!mo)return {e:'vide'};
 if(m.moments.some((x,j)=>j!==k&&plier(x.nom)===plier(mo.nom)))return {e:'double'};
 const l=[...m.moments];l[k]=mo;
 return {m:{...m,moments:l},id};
}
/* Un moment que la personne a créé peut partir ; ses intentions restent, sans ce moment. Fajr, Vendredi et Nuit restent toujours. */
function momentOter(m,id){
 if(FIXES.some(f=>f.id===id)||!m.moments.some(x=>x.id===id))return m;
 return {...m,moments:m.moments.filter(x=>x.id!==id),intentions:m.intentions.map(i=>i.moments.includes(id)?{...i,moments:i.moments.filter(x=>x!==id)}:i)};
}
const minutes=h=>+h.slice(0,2)*60+ +h.slice(3);
/* Les moments du jour, dans l'ordre du carnet. « la » : l'heure choisie est proche (une demi-heure avant, deux heures après). */
function aujourdhui(m,maintenant){
 const d=new Date(maintenant),j=d.getDay(),mn=d.getHours()*60+d.getMinutes();
 return m.moments.filter(mo=>mo.jours.includes(j)).map(mo=>{
  const ecart=mo.heure?mn-minutes(mo.heure):NaN;
  return {mo,n:duMoment(m,mo.id).length,la:ecart>=-AVANT&&ecart<=APRES};
 });
}
/* Les intentions dont la date est aujourd'hui, et celles dont la date est passée sans qu'on y soit revenu. */
const duJour=(m,maintenant)=>enCours(m).filter(i=>i.date&&ecart(i.date,maintenant)===0);
const dateDerriere=(m,maintenant)=>enCours(m).filter(i=>i.date&&ecart(i.date,maintenant)<0);
/* Le moment proposé à l'ouverture. D'abord une heure que la personne a choisie et qui est proche ; puis un moment propre à ce jour
   (Vendredi, le vendredi) ; puis, pour Fajr et Nuit sans heure, une tranche large de la journée. Ce n'est qu'un onglet ouvert d'avance :
   rien ici ne dit qu'il est l'heure d'une prière. */
function enCeMoment(m,maintenant){
 const l=aujourdhui(m,maintenant).filter(x=>x.n),d=new Date(maintenant),mn=d.getHours()*60+d.getMinutes();
 const la=l.filter(x=>x.la).sort((a,b)=>Math.abs(mn-minutes(a.mo.heure))-Math.abs(mn-minutes(b.mo.heure)))[0];
 if(la)return la.mo.id;
 const propre=l.find(x=>!x.mo.heure&&x.mo.jours.length<7);
 if(propre)return propre.mo.id;
 const large=l.find(x=>!x.mo.heure&&(x.mo.id==='fajr'&&mn>=180&&mn<540||x.mo.id==='nuit'&&(mn>=1200||mn<180)));
 return large?large.mo.id:'toutes';
}
/* Le prochain rappel d'un moment après « maintenant », ou 0. Même règle que DouasRegles.prochain (Java). */
function prochain(mo,maintenant){
 if(!mo||!mo.rappel||!heure(mo.heure)||!mo.jours.length)return 0;
 const d=new Date(maintenant),H=+mo.heure.slice(0,2),M=+mo.heure.slice(3);
 for(let k=0;k<8;k++){
  const t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+k,H,M,0,0);
  if(mo.jours.includes(t.getDay())&&t.getTime()>maintenant)return t.getTime();
 }
 return 0;
}
const quels=jours=>jours.length===7?'chaque jour':jours.length===1?'chaque '+JOURS[jours[0]]:'les '+jours.map(j=>JOURS[j]).join(', ').replace(/, ([^,]*)$/,' et $1');
const titreRappel=(m,mo)=>m.reglages.discret?DISCRET:'Carnet de douas · '+mo.nom;
const titreDate=m=>m.reglages.discret?DISCRET:'Carnet de douas · une date que tu as notée';
const instant=(d,h)=>new Date(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8),+h.slice(0,2),+h.slice(3)).getTime();
/* Ce que l'application Android reçoit pour faire sonner les rappels : des jours, une heure, deux lignes. Jamais une intention. */
const rappels=(m,maintenant)=>[
 ...m.moments.filter(mo=>mo.rappel&&mo.heure).map(mo=>({id:mo.id,vers:'moment/'+mo.id,titre:titreRappel(m,mo),texte:PHRASE,jours:[...mo.jours],heures:[mo.heure]})),
 ...enCours(m).filter(i=>i.date&&i.alerte&&instant(i.date,i.alerte)>maintenant).slice(0,40).map(i=>({id:'j'+i.id,vers:'jour',titre:titreDate(m),texte:PHRASE,date:i.date,heures:[i.alerte]}))];

/* ---- Sans l'application Android : le rappel se confie à l'agenda du téléphone, par un fichier .ics ---- */
const octets=c=>{const p=c.codePointAt(0);return p<0x80?1:p<0x800?2:p<0x10000?3:4};
function plierLigne(l){
 const o=[];let cours='',n=0;
 for(const c of l){const k=octets(c);if(n+k>73){o.push(cours);cours=' ';n=1}cours+=c;n+=k}
 o.push(cours);return o.join('\r\n');
}
function agenda(m,id,maintenant){
 const mo=leMoment(m,id);
 if(!mo||!heure(mo.heure))return '';
 const d=new Date(maintenant),H=+mo.heure.slice(0,2),M=+mo.heure.slice(3);
 let debut=null;
 for(let k=0;k<8&&!debut;k++){const t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+k,H,M,0,0);if(mo.jours.includes(t.getDay()))debut=t}
 return fiche('douas-'+mo.id,titreRappel(m,mo),debut,mo.jours.length===7?'RRULE:FREQ=DAILY':'RRULE:FREQ=WEEKLY;BYDAY='+mo.jours.map(j=>SIGLES[j]).join(','),maintenant);
}
/* Le même fichier pour une date : un seul rendez-vous, sans répétition. */
function agendaDate(m,id,maintenant){
 const i=trouver(m,id);
 return i&&i.date&&i.alerte?fiche('douas-j'+i.id,titreDate(m),new Date(instant(i.date,i.alerte)),'',maintenant):'';
}
function fiche(uid,titre,debut,regle,maintenant){
 const nu=s=>s.replace(/[\\;,]/g,x=>'\\'+x),u=new Date(maintenant);
 const l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TURATH//Douas//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT','UID:'+uid+'@turath',
  'DTSTAMP:'+u.getUTCFullYear()+p2(u.getUTCMonth()+1)+p2(u.getUTCDate())+'T'+p2(u.getUTCHours())+p2(u.getUTCMinutes())+p2(u.getUTCSeconds())+'Z',
  'DTSTART:'+debut.getFullYear()+p2(debut.getMonth()+1)+p2(debut.getDate())+'T'+p2(debut.getHours())+p2(debut.getMinutes())+'00','DURATION:PT15M',
  regle,'SUMMARY:'+nu(titre),'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+nu(PHRASE),'TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'].filter(Boolean);
 return l.map(plierLigne).join('\r\n')+'\r\n';
}

/* ---- Restaurer ajoute, sans rien effacer : de deux versions d'une même intention, la plus récente reste. ---- */
function reunir(ici,venue){
 const a=net(ici),b=net(venue),moments=[...a.moments];
 for(const mo of b.moments){
  const k=moments.findIndex(x=>x.id===mo.id);
  if(k>=0){if(!moments[k].heure&&mo.heure)moments[k]={...moments[k],heure:mo.heure,rappel:mo.rappel}}
  else if(moments.length<MOMENTS&&!moments.some(x=>plier(x.nom)===plier(mo.nom)))moments.push(mo);
 }
 const connus=new Set(moments.map(x=>x.id)),intentions=a.intentions.map(i=>({...i}));
 for(const i of b.intentions){
  const k=intentions.findIndex(x=>x.id===i.id),j={...i,moments:i.moments.filter(x=>connus.has(x))};
  if(k>=0){if(j.maj>intentions[k].maj)intentions[k]=j}
  else if(intentions.length<MAX)intentions.push(j);
 }
 return net({intentions,moments,reglages:a.reglages});
}
const patience=n=>n<5?0:Math.min(300,30*2**(n-5))*1000;
const pl=(n,un,des)=>n+' '+(n>1?des:un);
const resume=m=>{const c=compter(net(m));return !c.cours?c.exaucees?pl(c.exaucees,'intention exaucée','intentions exaucées'):'':pl(c.cours,'intention','intentions')+(c.exaucees?', '+pl(c.exaucees,'exaucée','exaucées'):'')};

return {MAX,TEXTE,MERCI,NOM,MOMENTS,POUR,FIXES,JOURS,VERROUS,DISCRET,PHRASE,propre,ligne,heure,verset,date,jour,ecart,quand,repere,net,vide,ajouter,changer,oter,exaucer,ranger,reprendre,
 enCours,duMoment,nomPour,trouver,leMoment,parPour,passees,compter,deplacer,plier,chercher,momentAjouter,momentChanger,momentOter,aujourdhui,duJour,dateDerriere,enCeMoment,prochain,instant,quels,rappels,agenda,agendaDate,reunir,patience,pl,resume};
})();
if(typeof module==='object')module.exports=DouasCoeur;
