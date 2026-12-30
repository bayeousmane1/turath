/* Récitations pour tous : les règles, sans écran ni réseau. Un récitant, les enregistrements que l'administrateur donne pour lui, les coupes que son oreille doit trancher, ce qui part et ce qui revient.
   La machine qui découpe est machine.py ; elle contrôle de son côté tout ce qu'elle reçoit (docs/RECITANTS.md). */
const RecitationsCoeur=(()=>{
'use strict';
const A=typeof AtelierCoeur!=='undefined'?AtelierCoeur:require('../atelier/coeur');
const {net,mots,appareil,corps,reponse}=A,GESTES=['couper','publier','retirer','fiche','photo'],MANIERES=['','mujawwad','enseignement','enfant'];
const LOURD=4e8,COURT=300,CHAMPS={nom:80,court:30,ar:30,lecture:1,maniere:20,source:200,accord:200};      // octets d'un enregistrement ; millisecondes sous lesquelles un verset n'en est pas un
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b,hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s),IDENT=/^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;
const numeros=k=>k.split(':').map(Number),verset=k=>/^\d{1,3}:\d{1,3}$/.test(k)&&entier(numeros(k)[0],1,114)&&entier(numeros(k)[1],1,286);
const plat=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’'`ʿʾ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');

/* ---- Le récitant ---- */

const fiche=r=>Object.fromEntries(Object.entries(CHAMPS).map(([k,n])=>[k,net(r?.[k],n)]));
/* Ce qu'il manque pour l'ajouter, dans l'ordre où l'écran le demande. */
/* La photo se demande pour une voix telle que l'application la nomme : « sudais », ou « t-hady-toure » pour un récitant d'ici. */
const deVoix=id=>'t-'+id,VOIX=/^[a-z0-9][a-z0-9-]{0,41}$/;
const manques=r=>{const f=fiche(r);return ['nom','lecture','maniere','source','accord'].filter(k=>k==='lecture'?!['h','w'].includes(r?.lecture):k==='maniere'?!MANIERES.includes(r?.maniere||''):!f[k])};
/* Son adresse sur le site : elle ne changera plus. Une même personne peut réciter dans les deux lectures, ou de deux manières. */
function adresse({nom,lecture,maniere},prise){
 const fin=[maniere,lecture==='w'&&'warsh'].filter(Boolean).map(s=>'-'+s).join(''),b=(plat(nom)||'recitant').slice(0,36-fin.length).replace(/-+$/,'')+fin;
 for(let i=1;;i++){const x=i>1?b+'-'+i:b;if(!prise(x))return x}
}

/* ---- Ce que l'on donne ---- */

/* Un dossier partagé de Google Drive : l'atelier l'ouvre comme un ZIP. */
const dossierDrive=s=>/^https:\/\/drive\.google\.com\/drive\/(\w+\/){0,3}folders\/[\w-]{20,}(?:[/?#]|$)/.test(s);
/* Le nom que l'on donne à ce qui est à une adresse. */
function nommer(lien){
 if(dossierDrive(lien))return 'Un dossier partagé';
 const s=lien.split(/[?#]/)[0].split('/').filter(Boolean).at(-1)||'';if(/^https:\/\/drive\.google\.com\//.test(lien)||!/\.\w{2,5}$/.test(s))return 'Un enregistrement en ligne';
 try{return net(decodeURIComponent(s),100)}catch{return net(s,100)}
}
/* Des fichiers choisis sur l'appareil : ceux d'un verset (036001.mp3) partent ensemble, sous leur seul numéro. Rend {versets : [[rang, « 036001.mp3 »]…], autres : [rang…]}. */
function trier(noms){
 const versets=[],autres=[],vus=new Set();
 noms.forEach((nom,i)=>{const m=/(?:^|\D)(\d{3})[_ -]?(\d{3})\.(\w{2,5})$/.exec(nom),k=m&&m[1]+m[2];if(!m||!entier(+m[1],1,114)||m[3].toLowerCase()==='zip')autres.push(i);else if(!vus.has(k)){vus.add(k);versets.push([i,k+'.'+m[3].toLowerCase()])}});
 return {versets,autres}
}
/* Des adresses, une par ligne. Celle d'une sourate rangée par son numéro (…/001.mp3), ou celle de son dossier, donne toutes les autres. Rend {liens : [{lien, sourate}], dossier : elles se sont devinées, partage : c'est un dossier de Google Drive, paquet : c'est peut-être un ZIP (un fichier de Google Drive, ou une adresse qui finit par .zip), mauvais : la première ligne qui n'en est pas une, ou une page de Google Drive qui n'est ni un fichier ni un dossier}. */
function liens(texte){
 const l=String(texte).split(/\s+/).filter(Boolean),bon=s=>/^https:\/\/[^\s"<>\\/]+\.[^\s"<>\\]{3,480}$/.test(s),mauvais=l.find(s=>!bon(s)||/^https:\/\/drive\.google\.com\/drive\//.test(s)&&!dossierDrive(s))||'';
 if(mauvais||!l.length)return {liens:[],dossier:false,mauvais};
 const m=l.length===1&&!dossierDrive(l[0])&&/^(.*\/)(?:(\d{3})(\.(?:mp3|m4a|aac|ogg|opus|wav|flac)(?:\?.*)?))?$/i.exec(l[0]);
 if(m&&(!m[2]||entier(+m[2],1,114)))return {liens:Array.from({length:114},(_,i)=>({lien:m[1]+String(i+1).padStart(3,'0')+(m[3]||'.mp3'),sourate:i+1})),dossier:true,mauvais:''};
 const seul=l.length===1&&l[0],paquet=seul&&!dossierDrive(seul)&&(/^https:\/\/drive\.google\.com\//.test(seul)||/\.zip$/i.test(seul.split(/[?#]/)[0]));
 return {liens:[...new Set(l)].map(lien=>({lien,sourate:0})),dossier:false,...(seul&&dossierDrive(seul)?{partage:true}:{}),...(paquet?{paquet:true}:{}),mauvais:''}
}
/* « 1-20, 36, 67 » : les sourates voulues ; toutes si rien n'est dit ; null si cela ne se lit pas. */
function sourates(texte){
 const l=new Set();for(const x of String(texte).split(/[\s,;]+/).filter(Boolean)){const m=/^(\d{1,3})(?:[-–](\d{1,3}))?$/.exec(x),a=m&&+m[1],b=m&&+(m[2]||m[1]);if(!m||!entier(a,1,114)||!entier(b,a,114))return null;for(let s=a;s<=b;s++)l.add(s)}
 return l.size?[...l].sort((a,b)=>a-b):Array.from({length:114},(_,i)=>i+1)
}

/* ---- Ce qui voyage ---- */

const pese=s=>!!s&&entier(s.octets,1,LOURD)&&hex(s.sha256,64)&&(s.parts===undefined||Array.isArray(s.parts)&&s.parts.every(p=>hex(p,40)));
/* Ce que demande un lot ; null pour un brouillon qui a une autre origine. */
function demande(lot){
 let d;try{d=JSON.parse(/<!-- turath (\{.*\}) -->/.exec(lot.body||'')[1])}catch{return null}
 const ok=d&&d.v===1&&d.sorte==='coran'&&entier(d.n,1,1e9)&&GESTES.includes(d.geste)&&(d.geste==='photo'?VOIX.test(d.id)&&(d.photo===''||hex(d.photo,40)):IDENT.test(d.id))&&(['retirer','photo'].includes(d.geste)||!manques({...d.recitant,source:'.',accord:'.'}).length)
  &&(!['couper','publier'].includes(d.geste)||pese(d.son)||d.geste==='couper'&&typeof d.son?.lien==='string');
 return ok?{sourates:[],...d,recitant:d.recitant&&fiche(d.recitant)}:null
}
/* Le carré que l'on garde d'une photo : z, de 1 (le plus grand carré) à 4 ; x et y, son centre, de 0 à 1. Il ne sort jamais de l'image. */
function cadre(l,h,{x=.5,y=.4,z=1}={}){
 const c=Math.min(l,h)/Math.min(4,Math.max(1,z)),place=(t,p)=>Math.min(t-c,Math.max(0,t*p-c/2)),gx=place(l,x),gy=place(h,y);
 return {gx,gy,c,x:(gx+c/2)/l,y:(gy+c/2)/h}
}
const ratees=l=>Array.isArray(l)?l.filter(z=>Array.isArray(z)&&z.length===2).slice(0,200).map(([nom,dit])=>[net(nom,120),net(dit,300)]):[];
/* Ce que la machine a découpé, contrôlé avant d'être cru : {sourates, versets : {'36:1' : [début, fin]}, manque, muets : ceux qu'elle n'a pas entendus, coupes, extraits, son, duree, autres : {13 : 14} quand le fichier de l'une contient l'autre, refus : [[un fichier, pourquoi il est laissé de côté]]}. Lève une erreur sinon. */
function decoupe(x){
 const ms=v=>entier(v,0,864e5),deux=v=>Array.isArray(v)&&v.length===2&&v.every(ms),cles=l=>Array.isArray(l)&&l.every(verset);
 const bon=x&&typeof x==='object'&&Array.isArray(x.sourates)&&x.sourates.every(s=>entier(s,1,114))&&x.versets&&Object.entries(x.versets).every(([k,v])=>verset(k)&&deux(v))&&cles(x.manque)&&cles(x.muets)&&pese(x.son)&&ms(x.duree)
  &&Array.isArray(x.extraits)&&x.extraits.every(z=>Array.isArray(z)&&hex(z[0],40)&&entier(z[1],1,1e8)&&deux(z.slice(2,4))&&ms(z[4]))
  &&Array.isArray(x.coupes)&&x.coupes.every(c=>c&&(c.avant||c.apres)&&[c.avant,c.apres].every(k=>k===''||verset(k)&&Object.hasOwn(x.versets,k))&&ms(c.fin)&&ms(c.debut)&&Array.isArray(c.places)&&c.places.every(deux));
 if(!bon)throw Error('Ce que l’atelier a rendu est arrivé abîmé : renvoie cet enregistrement.');
 const {sourates,versets,manque,muets,extraits,son,duree}=x,autres=Object.fromEntries(Object.entries(x.autres||{}).filter(([s,o])=>entier(+s,1,114)&&entier(o,1,114))),refus=ratees(x.refus);
 return {sourates,versets,manque,muets,extraits,duree,autres,refus,son:{octets:son.octets,sha256:son.sha256,parts:[]},coupes:x.coupes.map(({avant,apres,fin,debut,doute,places})=>({avant,apres,fin,debut,doute:net(doute,20),places}))}
}

/* ---- Trancher ---- */

const cleDe=c=>c.avant+'>'+c.apres;
/* Les coupes à écouter, dans l'ordre. absents : les versets que le récitant n'a pas dits ; autour d'un absent, ses deux coupes n'en font qu'une. juges : {clé : [fin de l'un, début de l'autre]}. */
function coupes(r,{absents=[],juges={}}={}){
 const l=[];
 for(const c of r.coupes){
  const d=l.at(-1);
  if(c.avant&&absents.includes(c.avant)){
   if(d&&d.apres===c.avant)Object.assign(d,{apres:c.apres,debut:c.debut,places:[...new Map([...d.places,...c.places].map(p=>[p.join(),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1])});
   else if(c.apres)l.push({...c,avant:''});
   continue
  }
  l.push({...c})
 }
 return l.map(c=>c.apres&&absents.includes(c.apres)?{...c,apres:''}:c).filter(c=>c.avant||c.apres).map(c=>({...c,cle:cleDe(c),duree:r.duree,juge:juges[cleDe(c)]||null,muet:[c.avant,c.apres].find(k=>r.muets.includes(k)&&!absents.includes(k))||''}))
}
const restent=(r,x)=>coupes(r,x).filter(c=>!c.juge);
/* Où tombe chaque verset, une fois les coupes tranchées. fautes : les clés des coupes qui laissent un verset sans durée, ou à cheval sur le suivant : elles sont à refaire. */
function placer(r,x){
 const v=Object.fromEntries(Object.entries(r.versets).filter(([k])=>!(x?.absents||[]).includes(k)).map(([k,t])=>[k,[...t]])),l=coupes(r,x),fautes=new Set();
 for(const c of l){const [fin,debut]=c.juge||[c.fin,c.debut];if(c.avant)v[c.avant][1]=fin;if(c.apres)v[c.apres][0]=debut}
 let avant='';for(const k of Object.keys(v)){
  const autour=(...cles)=>{for(const c of l)if(cles.some(k=>k&&(c.avant===k||c.apres===k)))fautes.add(c.cle)};
  if(v[k][1]-v[k][0]<COURT)autour(k);if(avant&&v[k][0]<v[avant][1])autour(avant,k);avant=k
 }
 return {versets:v,fautes:[...fautes]}
}
/* La place d'avant (sens -1) ou d'après (1) : le silence voisin ; passé le dernier, ou si on le demande, un pas de deux dixièmes. */
const PAS=200;
function deplacer(c,[fin,debut],sens,petit){
 const l=c.places.filter(p=>sens<0?p[0]<fin-1&&p[1]<debut+1:p[0]>fin-1&&p[1]>debut+1);
 return !petit&&l.length?(sens<0?l.at(-1):l[0]):[fin,debut].map(t=>Math.min(c.duree??Infinity,Math.max(0,t+sens*PAS)))
}
/* Où entendre cet instant : {sha : le son, de : où il y commence, duree, entier : ce que ce son doit durer}, en millisecondes ; null s'il n'est dans aucun extrait. */
function morceau(r,de,a){
 const z=r.extraits.map(([sha,,x,y,ou])=>({sha,ou:ou-x,d:Math.max(de,x),f:Math.min(a,y)})).filter(z=>z.f-z.d>100).sort((p,q)=>(q.f-q.d)-(p.f-p.d))[0];
 return z?{sha:z.sha,de:z.ou+z.d,duree:z.f-z.d,entier:r.extraits.reduce((n,[s,,x,y])=>s===z.sha?n+y-x:n,0)}:null
}

/* ---- Où en est chaque chose ---- */

/* file, envoi, attente (de l'atelier), ecouter, prete (rien ne reste à écouter), publication, refusee. */
const etat=x=>x.etape==='refusee'?'refusee':x.geste!=='couper'?'publication':x.etape==='rendue'?(restent(x.r,x).length?'ecouter':'prete'):x.etape;
/* Les 114 sourates d'un récitant. v : sa ligne dans machine.json ; l : ce qui est en route pour lui ; comptes : le nombre de versets de chacune. */
function carte(v,l,comptes){
 const c=Array.from({length:114},(_,i)=>{const [,octets=0,la=0]=v?.sourates?.[i+1]||[];return {sourate:i+1,la,sur:comptes[i],octets,etat:la>=comptes[i]?'ligne':la?'partie':''}});
 for(const x of l)for(const s of x.sourates||[]){const z=c[s-1],e=etat(x);if(z&&e!=='refusee'||z&&!z.etat)z.etat={ecouter:'ecouter',prete:'prete',refusee:'refusee'}[e]||'route'}
 return c
}
return {LOURD,PAS,MANIERES,GESTES,deVoix,cadre,fiche,manques,adresse,liens,dossierDrive,nommer,trier,sourates,demande,decoupe,ratees,corps,reponse,coupes,restent,placer,deplacer,morceau,etat,carte,numeros,net,mots,appareil,hex,entier}
})();
if(typeof module==='object')module.exports=RecitationsCoeur;
