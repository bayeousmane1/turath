/* Qaṣâ’id des Cheikhs : les règles, sans écran, sans réseau et sans son. Le catalogue et les fiches publiés sont contrôlés champ par champ
   avant d'être crus ; tout ce qui décide (quel vers à cet instant, quel morceau ensuite, quoi télécharger) se calcule ici et s'essaie dans Node.
   Un enregistrement est un seul flux coupé en « morceaux » : l'énoncé d'un vers, une reprise du même vers, ou un passage hors vers (introduction, refrain). */
const QasaidCoeur=(()=>{
'use strict';
const VOIX_MAX=5,STYLES={kurel:{nom:'Kurel',dit:'Groupe',long:'Récitation en groupe'},rajass:{nom:'Rajass',dit:'Solo',long:'Récitation solo'}};
const FOIS=[1,3,5],VITESSES=[.75,.9,1,1.1,1.25];
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const texte=(s,n=240)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(s);
const requis=(s,n)=>texte(s,n)&&!!s.trim();
const libre=(s,n)=>s===undefined||texte(s,n);
const vrai=x=>x===undefined||x===true;
const RESERVES=['cache','essai','cheikh'];  // des adresses de l'onglet : #qasaid/cache…
const cleQ=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,59}$/.test(s)&&!RESERVES.includes(s);
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const liste=(l,min,max)=>Array.isArray(l)&&l.length>=min&&l.length<=max;
const champs=(o,noms)=>!!o&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>noms.includes(k));
const depot=s=>typeof s==='string'&&/^turath-qasaid-audio(-[2-9])?$/.test(s);
/* Un nom de fichier porte l'empreinte de ce qu'il contient : un ancien catalogue ne peut pas être mêlé à un nouveau fichier. */
const fichier=(s,debut,fin,sha)=>typeof s==='string'&&s===`${debut}-${sha}.${fin}`;

/* ---- Le catalogue public ---- */
const CHAMPS_Q=['id','maitre','voie','titre','arabe','vers','une','exemple','fiche','voix'],CHAMPS_V=['id','nom','style','origine','duree','octets'];
function voixCourte(v){return champs(v,CHAMPS_V)&&cleQ(v.id)&&requis(v.nom,80)&&!!STYLES[v.style]&&libre(v.origine,80)&&entier(v.duree,1000,6*36e5)&&entier(v.octets,100,1e8)}
/* Rend {du, l, par} ou null : un catalogue douteux est refusé en entier, et l'application garde celui qu'elle connaît. */
function catalogue(c){
 if(!champs(c,['v','du','qasaid'])||c.v!==1||!/^\d{4}-\d\d-\d\d(\.\d\d)?$/.test(c.du)||!liste(c.qasaid,0,2000))return null;
 const par=new Map;
 for(const q of c.qasaid){
  if(!champs(q,CHAMPS_Q)||!cleQ(q.id)||par.has(q.id)||!requis(q.maitre,80)||!libre(q.voie,60)||!requis(q.titre,120)||!libre(q.arabe,200)||!entier(q.vers,1,3000)||!vrai(q.une)||!vrai(q.exemple))return null;
  const f=q.fiche;
  if(!champs(f,['fichier','octets','sha256'])||!hex(f.sha256,64)||!entier(f.octets,50,4e6)||!fichier(f.fichier,'qasaid/'+q.id,'json',f.sha256.slice(0,8)))return null;
  if(!liste(q.voix,1,VOIX_MAX)||!q.voix.every(voixCourte)||new Set(q.voix.map(v=>v.id)).size!==q.voix.length)return null;
  par.set(q.id,q);
 }
 return{du:c.du,l:[...par.values()],par}
}

/* ---- Une qaṣîda publiée : son texte, sa source, ses voix ---- */
const CHAMPS_F=['schema','id','maitre','voie','titre','arabe','source','relecteur','exemple','parties','vers','voix'];
const CHAMPS_VF=[...CHAMPS_V,'source','accord','depot','fichier','sha256','tete','reperes','morceaux','onde'];
function voixEntiere(v,id,n){
 if(!champs(v,CHAMPS_VF)||!voixCourte(Object.fromEntries(CHAMPS_V.filter(k=>k in v).map(k=>[k,v[k]]))))return false;
 // Chaque voix garde sa source et l'accord donné : sans eux, elle ne se publie pas et ne se lit pas.
 if(!requis(v.source,600)||!requis(v.accord,600)||!depot(v.depot)||!hex(v.sha256,64)||!fichier(v.fichier,`voix/${id}-${v.id}`,'weba',v.sha256.slice(0,8)))return false;
 if(!texte(v.tete,2000)||!/^[A-Za-z0-9+/]{100,}={0,2}$/.test(v.tete)||!texte(v.onde,256)||!/^[A-Za-z0-9+/]{256}$/.test(v.onde))return false;
 const r=v.reperes,m=v.morceaux;
 if(!liste(r,1,30000)||!r.every((x,i)=>liste(x,3,3)&&entier(x[0],i?r[i-1][0]+1:0,v.duree-1)&&entier(x[1],-1,n-1)&&entier(x[2],0,x[1]<0?0:2)))return false;
 if(!liste(m,1,30000)||!m.every((x,i)=>liste(x,5,5)&&entier(x[0],i?m[i-1][0]+20:0,i?v.duree-1:0)&&x[0]%20===0&&entier(x[1],20,1e7)&&hex(x[2],32)&&entier(x[3],-1,n-1)&&entier(x[4],0,x[3]<0?0:1)))return false;
 if(m.some((x,i)=>x[3]>=0&&!x[4]&&(!i||m[i-1][3]!==x[3])))return false;  // une reprise suit toujours son vers
 return m.some(x=>x[4]===1)&&octetsDe(v.tete)+m.reduce((s,x)=>s+x[1],0)<=v.octets
}
const octetsDe=b64=>b64.length/4*3-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
/* Rend la fiche si elle est entière et si elle va avec son annonce au catalogue ; sinon null. */
function fiche(f,q){
 if(!champs(f,CHAMPS_F)||f.schema!=='turath-qasida-1'||!cleQ(f.id)||!requis(f.maitre,80)||!libre(f.voie,60)||!requis(f.titre,120)||!libre(f.arabe,200)||!libre(f.relecteur,200)||!vrai(f.exemple))return null;
 if(!champs(f.source,['texte','traduction','droits'])||!requis(f.source.texte,1000)||!libre(f.source.traduction,1000)||!libre(f.source.droits,1000))return null;
 if(!liste(f.vers,1,3000)||!f.vers.every(v=>liste(v,2,5)&&v.every(s=>texte(s,2400))&&!!v[0].trim()))return null;
 const n=f.vers.length;
 if(!liste(f.parties??[],0,n)||!(f.parties??[]).every((p,i,l)=>liste(p,2,2)&&entier(p[0],i?l[i-1][0]+1:0,n-1)&&requis(p[1],200)))return null;
 if(!liste(f.voix,1,VOIX_MAX)||!f.voix.every(v=>voixEntiere(v,f.id,n))||new Set(f.voix.map(v=>v.id)).size!==f.voix.length)return null;
 if(q&&(q.id!==f.id||q.vers!==n||!q.exemple!==!f.exemple||q.voix.length!==f.voix.length||q.voix.some((v,i)=>v.id!==f.voix[i].id||v.style!==f.voix[i].style||v.octets!==f.voix[i].octets)))return null;
 return f
}

/* ---- Une voix prête à être lue ---- */
const DEPLIEES=new WeakMap;
function deplier(v){
 if(DEPLIEES.has(v))return DEPLIEES.get(v);
 let place=octetsDe(v.tete);
 const m=v.morceaux.map(([debut,octets,cle,vers,genre],i,l)=>{const x={i,debut,fin:i+1<l.length?l[i+1][0]:v.duree,octets,cle,vers,reprise:vers>=0&&!genre,a:place,b:place+octets,moities:[]};place+=octets;return x});
 for(const [ms,,marque] of v.reperes)if(marque===2){const x=m[dernier(m,ms)];if(x)x.moities.push(ms)}
 const premiers=new Map;for(const x of m)if(x.vers>=0&&!x.reprise&&!premiers.has(x.vers))premiers.set(x.vers,x.i);
 const o={v,id:v.id,nom:v.nom,style:v.style,duree:v.duree,poids:m.reduce((s,x)=>s+x.octets,0),m,premiers,reprises:m.some(x=>x.reprise)};
 DEPLIEES.set(v,o);return o
}
/* Recherche par moitiés : le dernier élément commencé à cet instant, ou -1. */
function dernier(l,ms,lire=x=>x.debut){let a=0,b=l.length;while(a<b){const k=(a+b)>>1;if(lire(l[k])<=ms)a=k+1;else b=k}return a-1}
const morceauA=(d,ms)=>Math.max(0,dernier(d.m,ms));
/* Le vers, sa moitié et sa marque à un instant donné, d'après les repères ; vers -1 avant le premier vers et pendant un refrain. */
function versA(v,ms){const i=dernier(v.reperes,ms,r=>r[0]);if(i<0)return{vers:-1,moitie:1};const[,vers,marque]=v.reperes[i];return{vers,moitie:marque===2?2:1}}
/* Dans un morceau déjà connu : le vers est mis en valeur dès le début du morceau, un souffle avant la voix. */
const moitieA=(x,ms)=>x.moities.length&&x.moities[dernier(x.moities,ms,t=>t)]!==undefined?2:1;
/* L'énoncé d'un vers et les reprises qui le suivent forment un passage. */
function passage(d,i){
 const v=d.m[i].vers;let a=i,b=i;
 while(a>0&&d.m[a].reprise&&d.m[a-1].vers===v)a--;
 while(b+1<d.m.length&&d.m[b+1].reprise&&d.m[b+1].vers===v)b++;
 return[a,b]
}
/* Où commence un vers dans cette voix. Une voix peut ne pas le réciter : on prend alors le premier vers récité qui le suit, sinon le dernier.
   « pres » : quand un vers est dit à plusieurs endroits, celui qui vient à partir de ce morceau. */
function depart(d,vers,pres=0){
 for(const x of d.m)if(x.i>=pres&&x.vers===vers&&!x.reprise)return x.i;
 if(d.premiers.has(vers))return d.premiers.get(vers);
 const l=[...d.premiers.keys()].sort((a,b)=>a-b),v=l.find(k=>k>vers)??l.at(-1);
 return d.premiers.get(v)
}
/* Une autre voix, au même vers. */
function changer(d,i,autre){
 const x=d?.m[i];
 if(!x)return{i:0,vers:autre.m[0].vers,debut:autre.m[0].debut};
 const vers=x.vers>=0?x.vers:d.m.slice(i).find(y=>y.vers>=0)?.vers??d.m.findLast(y=>y.vers>=0).vers;
 if(x.vers<0&&!d.m.slice(0,i).some(y=>y.vers>=0))return{i:0,vers:autre.m[0].vers,debut:autre.m[0].debut};  // encore dans l'introduction
 const j=depart(autre,vers);return{i:j,vers:autre.m[j].vers,debut:autre.m[j].debut}
}
/* Le morceau d'après. ici : {i, tour} ; regles : {fois: chaque vers dit n fois, boucle: {x, y, fois} d'un morceau à un autre, sans: sauter les reprises}.
   Rend {i, tour}, avec fini:true quand une boucle vient de se terminer, ou null à la fin. */
function suivant(d,ici,regles={}){
 const n=d.m.length,joue=k=>!(regles.sans&&d.m[k].reprise),tour=ici.tour||1;
 let k=ici.i+1;while(k<n&&!joue(k))k++;
 const B=regles.boucle;
 if(B&&ici.i>=B.x&&ici.i<=B.y){
  if(k<=B.y&&k<n)return{i:k,tour};
  if(tour<B.fois)return{i:B.x,tour:tour+1};
  return k<n?{i:k,tour:1,fini:true}:null
 }
 if(regles.fois>1&&d.m[ici.i].vers>=0){
  const[a,b]=passage(d,ici.i);
  if(k<=b&&k<n)return{i:k,tour};
  if(tour<regles.fois)return{i:a,tour:tour+1}
 }
 return k<n?{i:k,tour:1}:null
}
/* La boucle du vers a au vers b, au plus près du morceau écouté ; null si l'un d'eux n'est pas récité dans cet ordre. */
function boucle(d,a,b,fois,pres=0){
 if(!(b>=a)||!d.premiers.has(a)||!d.premiers.has(b))return null;
 const x=passage(d,Math.min(pres,d.m.length-1))[0],debuts=d.m.filter(m=>m.vers===a&&!m.reprise).map(m=>m.i);
 for(const i of [...debuts.filter(i=>i>=x),...debuts].slice(0,debuts.length*2)){
  const j=d.m.find(m=>m.i>=i&&m.vers===b&&!m.reprise)?.i;
  if(j!==undefined)return{x:i,y:passage(d,j)[1],fois,a,b}
 }
 return null
}
/* Le début du vers précédent ou suivant, tel que la voix les enchaîne. */
function voisin(d,i,sens){
 const[a,b]=passage(d,i);
 if(sens>0){for(let k=b+1;k<d.m.length;k++)if(d.m[k].vers>=0&&!d.m[k].reprise)return k;return -1}
 for(let k=a-1;k>=0;k--)if(d.m[k].vers>=0&&!d.m[k].reprise)return k;
 return -1
}

/* ---- Ce qui est gardé sur l'appareil ---- */
/* gardes : l'ensemble des empreintes présentes. */
function etat(d,gardes,enCours=false){
 let n=0,octets=0;for(const x of d.m)if(gardes.has(x.cle)){n++;octets+=x.octets}
 return{etat:n===d.m.length?'prete':enCours?'en-cours':n?'partielle':'absente',n,total:d.m.length,octets,poids:d.poids,pour:n===d.m.length?100:Math.min(99,Math.floor(100*octets/d.poids))}
}
/* Un vers est gardé quand son énoncé et ses reprises le sont, au premier endroit où il est dit. */
function versGarde(d,vers,gardes){
 const i=d.premiers.get(vers);if(i===undefined)return true;
 const[a,b]=passage(d,i);for(let k=a;k<=b;k++)if(!gardes.has(d.m[k].cle))return false;
 return true
}
/* Ce qui manque, en demandes d'octets qui se suivent : peu de demandes, et rien de ce qui est déjà là. */
function lots(d,gardes,max=393216){
 const l=[];let c=null;
 for(const x of d.m){
  if(gardes.has(x.cle)){c=null;continue}
  if(!c||x.b-c.a>max)l.push(c={a:x.a,b:x.b,m:[x]});else{c.b=x.b;c.m.push(x)}
 }
 return l
}
/* Ce qu'il est utile de préparer d'avance : la fin du vers écouté, puis les deux vers suivants. */
function preparer(d,i,vers=2){
 const l=[];let k=passage(d,i)[1];
 for(let j=i+1;j<=k;j++)l.push(j);
 for(let n=0;n<vers&&k+1<d.m.length;){k++;l.push(k);if(d.m[k].vers>=0&&!(d.m[k+1]?.reprise))n++}
 return l
}

/* ---- Chercher et filtrer ---- */
const plier=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـʿʾʼ‘’'`´]/gu,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/œ/g,'oe').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* Le même titre s'écrit de bien des façons (un « j » se lit aussi « dj » ou « di », un « q » aussi « kh ») : on compare alors les seules consonnes, par familles de sons. */
const sons=s=>plier(s).replace(/[^a-z ]/g,'').replace(/d[iy]?(?=[iy]?a)j?|dj/g,m=>m==='d'?'d':'j').replace(/dh/g,'z').replace(/(sh|ch|th|c(?=[ei]))/g,'s').replace(/(kh|gh|q|c|x)/g,'k').replace(/ph/g,'f').replace(/[aeiouyhw ]/g,'').replace(/(.)\1+/g,'$1');
function trouve(mots,...ou){
 const q=plier(mots);if(!q)return true;
 const dit=plier(ou.join(' ')),serre=dit.replace(/ /g,'');
 if(q.split(' ').every(m=>dit.includes(m))||serre.includes(q.replace(/ /g,'')))return true;
 const k=sons(mots);return k.length>=3&&ou.some(o=>sons(o).includes(k))
}
/* o : {maitre, style ('tous', 'kurel', 'rajass'), mots, gardees (fonction qui dit si une qaṣîda est écoutable sans Internet), nom (du maître)} */
function filtrer(l,{maitre='',style='tous',mots='',gardees=null,nom=q=>q.maitre}={}){
 return l.filter(q=>(!maitre||q.maitre===maitre)&&(style==='tous'||q.voix.some(v=>v.style===style))&&(!gardees||gardees(q))&&trouve(mots,q.titre,q.arabe||'',nom(q),q.voie||'',...q.voix.map(v=>v.nom)))
}
const compter=voix=>({voix:voix.length,kurel:voix.filter(v=>v.style==='kurel').length,rajass:voix.filter(v=>v.style==='rajass').length});
const decompte=(voix,lien=' · ')=>{const c=compter(voix);return[[c.kurel,'Kurel'],[c.rajass,'Rajass']].filter(([n])=>n).map(([n,t])=>`${n} ${t}`).join(lien)};

/* ---- Ce que l'on retient : où l'on en est, la voix choisie, les réglages ; jamais les sons ---- */
const neuf=()=>({v:1,q:{},regles:{vitesse:1,fois:1}});
function memoire(o){
 const m=neuf();if(!o||o.v!==1||typeof o!=='object')return m;
 for(const [id,x] of Object.entries(o.q||{})){
  if(!cleQ(id)||!x||typeof x!=='object'||Object.keys(m.q).length>=3000)continue;
  const y={};
  if(cleQ(x.voix))y.voix=x.voix;
  if(entier(x.vers,0,2999))y.vers=x.vers;
  if(entier(x.loin,0,2999))y.loin=x.loin;
  if(entier(x.quand,0,9e15))y.quand=x.quand;
  if(x.garde===true)y.garde=true;
  if(liste(x.marques,1,3000)){const l=[...new Set(x.marques.filter(n=>entier(n,0,2999)))].sort((a,b)=>a-b);if(l.length)y.marques=l}
  if(Object.keys(y).length)m.q[id]=y
 }
 const r=o.regles||{};
 if(VITESSES.includes(r.vitesse))m.regles.vitesse=r.vitesse;
 if(FOIS.includes(r.fois))m.regles.fois=r.fois;
 for(const k of ['sans','simple','phon','trad','wolof'])if(typeof r[k]==='boolean')m.regles[k]=r[k];
 if(entier(r.taille,20,44))m.regles.taille=r.taille;
 return m
}
/* Une sauvegarde rejoint ce qui est là : le plus récent l'emporte pour la place, rien de marqué n'est perdu, et un réglage jamais touché ici reprend celui de la
   sauvegarde ; sauf « simple », qui dépend de l'appareil. */
function reunir(a,b){
 const m=memoire(a),n=memoire(b);
 for(const [id,x] of Object.entries(n.q)){
  const y=m.q[id]||{},recent=(x.quand||0)>(y.quand||0),z={...(recent?y:x),...(recent?x:y)};
  if(x.loin!==undefined||y.loin!==undefined)z.loin=Math.max(x.loin??0,y.loin??0);
  if(x.garde||y.garde)z.garde=true;
  const l=[...new Set([...(x.marques||[]),...(y.marques||[])])].sort((p,q)=>p-q);if(l.length)z.marques=l;
  m.q[id]=z
 }
 const zero=neuf().regles;
 for(const k of ['vitesse','fois','sans','phon','trad','wolof','taille'])if(m.regles[k]===zero[k]&&n.regles[k]!==undefined)m.regles[k]=n.regles[k];
 return m
}
const avancee=(vers,n)=>Math.round(100*(vers+1)/n);

/* ---- Dire les choses ---- */
const temps=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600);return (h?h+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0')};
const minutes=ms=>ms<6e4?Math.round(ms/1000)+'\u00a0s':Math.round(ms/6e4)+'\u00a0min';
const mo=o=>o<1e5?Math.max(1,Math.round(o/1e3))+'\u00a0ko':(o<9.95e6?(o/1e6).toFixed(1).replace('.',','):Math.round(o/1e6))+'\u00a0Mo';
return{VOIX_MAX,STYLES,FOIS,VITESSES,catalogue,fiche,deplier,dernier,morceauA,versA,moitieA,passage,depart,changer,suivant,boucle,voisin,etat,versGarde,lots,preparer,plier,sons,trouve,filtrer,compter,decompte,neuf,memoire,reunir,avancee,temps,minutes,mo,octetsDe}
})();
if(typeof module==='object')module.exports=QasaidCoeur;
