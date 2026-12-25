/* Dollu : règles sans écran, pour l'application, la page des invités et les essais.
   Un Dollu réunit plusieurs textes (PDF, photos, textes de l'application) en un seul livre aux pages numérotées de 1 à N.
   Une salle est ce que les autres rejoignent par un code : un Dollu partagé (k « d », la page du guide est suivie)
   ou une répartition de qaṣâ'id (k « q », chacun prend un nombre de récitations).
   server/sql/community-dollu.sql applique les mêmes règles en ligne ; essai/concorde.cjs vérifie que les deux répondent pareil. */
const DolluCoeur=(()=>{'use strict';
const SIGNES='ABCDEFGHJKMNPQRSTUVWXYZ23456789',SCHEMA='turath-dollu-1',MAX_TEXTES=40,MAX_PAGES=400,MAX_PARTS=3000;
const non=(e,plus)=>({e,...plus});
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const texte=(s,n)=>[...String(s==null?'':s).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()].slice(0,n).join('');
const lien=s=>/https?:|www\.|\.[a-z]{2,}\//i.test(s);
const jeton=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{22,64}$/.test(s);
const repere=s=>typeof s==='string'&&/^[a-z0-9]{6,24}$/.test(s);
const code=s=>typeof s==='string'&&/^[A-HJKMNP-Z2-9]{6}$/.test(s);
const hasard=(n,alea=Math.random)=>Array.from({length:n},()=>'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(alea()*31)]).join('');
function secret(){const b=new Uint8Array(24);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}

/* ── Le livre unifié ── */
const total=d=>d.textes.reduce((n,t)=>n+t.pages,0);
// Pour chaque texte, sa première et sa dernière page dans le Dollu.
const plages=d=>{let p=0;return d.textes.map(t=>({id:t.id,de:p+1,a:p+=t.pages}))};
function resoudre(d,page){
 if(!entier(page,1,total(d)))return null;
 let p=page;for(let i=0;i<d.textes.length;i++){const t=d.textes[i];if(p<=t.pages)return{i,texte:t,locale:p};p-=t.pages}
 return null;
}
const globale=(d,id,locale=1)=>{const g=plages(d).find(x=>x.id===id);return g&&entier(locale,1,g.a-g.de+1)?g.de+locale-1:0};
/* Réordonner sans perdre sa place : la page lue reste celle du même texte. */
function deplacer(d,de,vers){
 if(!entier(de,0,d.textes.length-1)||!entier(vers,0,d.textes.length-1)||de===vers)return d;
 const ici=resoudre(d,d.page),l=d.textes.slice(),[x]=l.splice(de,1);l.splice(vers,0,x);
 const n={...d,textes:l};n.page=ici?globale(n,ici.texte.id,ici.locale):1;return n;
}
function oter(d,id){
 const ici=resoudre(d,d.page),n={...d,textes:d.textes.filter(t=>t.id!==id)};
 n.page=ici&&ici.texte.id!==id?globale(n,ici.texte.id,ici.locale):Math.max(1,Math.min(d.page,total(n)));return n;
}
const neuf=(titre,now=Date.now())=>({schema:SCHEMA,id:hasard(12),titre:texte(titre,60),cree:now,maj:now,textes:[],page:1,plan:{actif:false,jours:[],heures:[],faits:[]},partage:null});
/* Un Dollu relu depuis une sauvegarde ou un fichier : rien n'est repris sans contrôle. */
function verifier(x){
 if(!x||x.schema!==SCHEMA||!repere(x.id)||!Array.isArray(x.textes)||x.textes.length>MAX_TEXTES)return null;
 const textes=[];let pages=0;
 for(const t of x.textes){
  if(!t||!repere(t.id)||!['pdf','photos','appli'].includes(t.source)||!entier(t.pages,1,MAX_PAGES)||textes.some(y=>y.id===t.id))return null;
  pages+=t.pages;textes.push({id:t.id,source:t.source,ref:texte(t.ref,80),titre:texte(t.titre,80)||'Sans titre',pages:t.pages});
 }
 if(pages>MAX_PAGES)return null;
 const p=x.plan||{},heures=[...new Set((Array.isArray(p.heures)?p.heures:[]).filter(h=>/^([01]\d|2[0-3]):[0-5]\d$/.test(h)))].sort().slice(0,4);
 const jours=[...new Set((Array.isArray(p.jours)?p.jours:[]).filter(j=>entier(j,0,6)))].sort();
 const faits=[...new Set((Array.isArray(p.faits)?p.faits:[]).filter(j=>/^\d{4}-\d\d-\d\d$/.test(j)))].sort().slice(-120);
 const g=x.partage,partage=g&&code(g.code)&&jeton(g.admin)?{code:g.code,admin:g.admin,suivre:!!g.suivre,envoye:entier(g.envoye,0,MAX_PAGES)?g.envoye:0}:null;
 return{schema:SCHEMA,id:x.id,titre:texte(x.titre,60)||'Dollu',cree:+x.cree||0,maj:+x.maj||0,textes,page:entier(x.page,1,Math.max(1,pages))?x.page:1,
  plan:{actif:!!p.actif&&jours.length>0&&heures.length>0,jours,heures,faits},partage};
}

/* ── Planning et rappels. Jours : 0 dimanche … 6 samedi, à l'heure de l'appareil. ── */
const deux=n=>String(n).padStart(2,'0');
const jour=(now=new Date())=>`${now.getFullYear()}-${deux(now.getMonth()+1)}-${deux(now.getDate())}`;
function prochain(plan,now=new Date()){
 if(!plan||!plan.actif||!plan.jours.length||!plan.heures.length)return null;
 for(let k=0;k<8;k++){
  const j=new Date(now.getFullYear(),now.getMonth(),now.getDate()+k);
  if(!plan.jours.includes(j.getDay()))continue;
  for(const h of plan.heures.slice().sort()){const d=new Date(j.getFullYear(),j.getMonth(),j.getDate(),+h.slice(0,2),+h.slice(3));if(d>now)return d}
 }
 return null;
}
/* La semaine en cours, du lundi au dimanche : les jours prévus, les jours où le Dollu a été lu. Un constat, sans série ni score. */
function semaine(plan,now=new Date()){
 const lundi=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(now.getDay()+6)%7),jours=[];
 for(let k=0;k<7;k++){const d=new Date(lundi.getFullYear(),lundi.getMonth(),lundi.getDate()+k);jours.push({n:d.getDay(),date:jour(d),prevu:plan.jours.includes(d.getDay()),lu:plan.faits.includes(jour(d)),ici:jour(d)===jour(now)})}
 const prevus=jours.filter(j=>j.prevu).length;
 return{jours,lus:jours.filter(j=>j.lu&&(j.prevu||!prevus)).length,sur:prevus||7};
}
const marquer=(plan,now=new Date())=>plan.faits.includes(jour(now))?plan:{...plan,faits:[...plan.faits,jour(now)].sort().slice(-120)};

/* ── « Laisser suivre mes pages » : le lecteur suit le guide, s'en détache s'il tourne lui-même, y revient d'un geste. ──
   suit : sa page est celle du guide. detache : il lit ailleurs, le guide continue. seul : le guide ne partage pas ses pages. */
const suivi={
 creer:(page=1)=>({etat:'seul',guide:0,page}),
 recu(s,guide,actif,n){
  if(!actif||!entier(guide,1,n))return{etat:'seul',guide:0,page:s.page};
  if(s.etat==='detache')return{...s,guide,etat:s.page===guide?'suit':'detache'};
  return{etat:'suit',guide,page:guide};
 },
 tourner(s,page,n){
  if(!entier(page,1,n))return s;
  return{...s,page,etat:s.etat==='seul'?'seul':page===s.guide?'suit':'detache'};
 },
 revenir:s=>s.guide?{...s,etat:'suit',page:s.guide}:s,
};
/* Le guide n'envoie sa page que si elle a changé, quatre fois par seconde au plus. */
const emettre=(e,page,now)=>e.page!==page&&now-(e.quand||0)>=250?{page,quand:now}:null;

/* ── La salle : les règles du serveur, pour les essais et pour une répartition tenue sur un seul appareil. ── */
function tirer(alea=Math.random){return Array.from({length:6},()=>SIGNES[Math.floor(alea()*SIGNES.length)]).join('')}
function lesTextes(l,k){
 if(!Array.isArray(l)||l.length<1||l.length>MAX_TEXTES)return null;
 const r=[];let pages=0;
 for(const t of l){
  const titre=texte(t&&t.t,80);
  if(!t||!repere(t.id)||r.some(y=>y.id===t.id)||titre.length<1||lien(titre)||!entier(t.n,0,MAX_PAGES)||!entier(t.g,k==='q'?1:0,k==='q'?99:0))return null;
  pages+=t.n;r.push({id:t.id,t:titre,n:t.n,g:t.g});
 }
 return pages>MAX_PAGES||k==='d'&&!pages?null:r;
}
function creer(d,now=Date.now(),alea=Math.random){
 const t=texte(d.t,60),k=d.k,textes=lesTextes(d.textes,k);
 if(!jeton(d.admin)||!['d','q'].includes(k)||t.length<2||lien(t)||!textes)return non('bad');
 return{c:tirer(alea),admin:d.admin,t,k,v:1,suivre:0,page:1,textes,parts:[],no:0,ne:now};
}
const chef=(S,d)=>d.admin===S.admin;
const pris=(S,i)=>S.parts.reduce((n,p)=>n+(p.i===i?p.x:0),0);
const fait=(S,i)=>S.parts.reduce((n,p)=>n+(p.i===i?p.d:0),0);
/* Prendre x récitations d'une qaṣîda. Tout dépassement est refusé d'un bloc, avec ce qui reste vraiment. */
function prendre(S,d,now=Date.now()){
 const T=S.textes.find(t=>t.id===d.i);let nom=texte(d.nom,32);if(lien(nom))nom='';
 if(S.k!=='q'||!T||!jeton(d.dev)||!entier(d.x,1,99))return non('bad');
 const reste=T.g-pris(S,T.id);
 if(d.x>reste)return non('reste',{r:reste,v:S.v});
 if(S.parts.length>=MAX_PARTS)return non('busy');
 // Une deuxième prise du même lecteur sur la même qaṣîda s'ajoute à sa part en cours.
 const p=S.parts.find(p=>p.i===T.id&&p.dev===d.dev);
 if(p){p.x+=d.x;if(nom)p.nom=nom}else S.parts.push({cl:++S.no,i:T.id,dev:d.dev,nom,x:d.x,d:0,ne:now});
 S.v++;return{ok:1,cl:(p||S.parts[S.parts.length-1]).cl};
}
/* Une récitation terminée de plus (ou de moins, pour corriger un appui de trop). */
function avancer(S,d){
 const p=S.parts.find(p=>p.cl===d.cl);
 if(!p||p.dev!==d.dev&&!chef(S,d)||![1,-1].includes(d.d))return non('bad');
 if(p.d+d.d<0||p.d+d.d>p.x)return non('borne');
 p.d+=d.d;S.v++;return{ok:1};
}
/* Rendre ce qui n'est pas terminé : par le lecteur lui-même ou par l'organisateur. Ce qui est récité reste acquis. */
function rendre(S,d){
 const k=S.parts.findIndex(p=>p.cl===d.cl),p=S.parts[k];
 if(!p||p.dev!==d.dev&&!chef(S,d))return non('bad');
 if(p.d===p.x)return non('fini');
 if(p.d)p.x=p.d;else S.parts.splice(k,1);
 S.v++;return{ok:1};
}
/* L'organisateur : objectif d'une qaṣîda (jamais sous ce qui est déjà pris), ajout, retrait d'une qaṣîda que personne n'a prise. */
function regler(S,d){
 if(!chef(S,d)||S.k!=='q')return non('bad');
 if(d.op==='objectif'){const T=S.textes.find(t=>t.id===d.i);if(!T||!entier(d.g,1,99))return non('bad');if(d.g<pris(S,T.id))return non('reste',{r:pris(S,T.id)});T.g=d.g}
 else if(d.op==='ajout'){const l=lesTextes([...S.textes,d.texte],'q');if(!l)return non('bad');S.textes=l}
 else if(d.op==='retrait'){if(!S.textes.some(t=>t.id===d.i)||S.textes.length<2)return non('bad');if(pris(S,d.i))return non('reste',{r:pris(S,d.i)});S.textes=S.textes.filter(t=>t.id!==d.i)}
 else return non('bad');
 S.v++;return{ok:1};
}
/* Le guide tourne la page, ouvre ou ferme le suivi. */
function tourner(S,d){
 const n=S.textes.reduce((a,t)=>a+t.n,0);
 if(!chef(S,d)||S.k!=='d'||d.page!==undefined&&!entier(d.page,1,n)||d.suivre!==undefined&&![0,1].includes(d.suivre))return non('bad');
 if(d.page!==undefined)S.page=d.page;if(d.suivre!==undefined)S.suivre=d.suivre;
 S.v++;return{ok:1};
}
/* Ce que voit un appareil. Les noms ne sont rendus qu'à l'organisateur ; chacun retrouve ses propres parts. */
function etat(S,dev,admin){
 const c=admin===S.admin;
 const textes=S.textes.map(T=>{
  const l=S.parts.filter(p=>p.i===T.id),o={id:T.id,t:T.t,n:T.n,g:T.g,pris:pris(S,T.id),fait:fait(S,T.id),
   miens:l.filter(p=>p.dev===dev).map(p=>({cl:p.cl,x:p.x,d:p.d}))};
  if(c)o.tous=l.map(p=>({cl:p.cl,nom:p.nom,x:p.x,d:p.d}));
  return o;
 });
 return{c:S.c,t:S.t,k:S.k,v:S.v,suivre:S.suivre,page:S.page,textes,chef:c?1:0};
}
/* Les totaux d'une répartition, pour la barre et les pastilles. */
function bilan(E){
 const g=E.textes.reduce((n,t)=>n+t.g,0),p=E.textes.reduce((n,t)=>n+t.pris,0),f=E.textes.reduce((n,t)=>n+t.fait,0);
 return{objectif:g,pris:p,fait:f,libres:g-p,complet:g>0&&f===g};
}
const statut=T=>T.fait>=T.g?'complet':T.pris>=T.g?'pris':'libre';
return{SCHEMA,MAX_TEXTES,MAX_PAGES,texte,lien,jeton,repere,code,hasard,secret,entier,total,plages,resoudre,globale,deplacer,oter,neuf,verifier,
 jour,prochain,semaine,marquer,suivi,emettre,salle:{creer,prendre,avancer,rendre,regler,tourner,etat},bilan,statut};
})();
if(typeof module!=='undefined')module.exports=DolluCoeur;
