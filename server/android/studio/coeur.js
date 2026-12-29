/* Studio de répétition : les règles, sans écran ni son. Tout est en millisecondes de l'enregistrement d'origine,
   qui n'est jamais modifié : couper, c'est seulement dire quoi sauter. */
const StudioCoeur=(()=>{
'use strict';
const SCHEMA='turath-repetition-1',VITESSES=[.65,.75,.85,1,1.15,1.25],ETATS=['a-retravailler','en-cours','maitrise'];
const NOMS_ETATS={'a-retravailler':'À retravailler','en-cours':'En cours','maitrise':'Maîtrisé'};
const ZONES_COURANTES=['Intro','Refrain','Couplet','Montée','Final'];
const FONDU=8,COURT=60,POINTS=720;
const borne=(v,a,b)=>Math.min(b,Math.max(a,v)),ent=v=>Math.round(Number(v)||0);
const texte=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const plier=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const cle=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const BON_ID=/^[a-z0-9]{6,24}$/;

/* ---- Montage non destructif ---- */
function coupes(duree,liste){
 const l=(liste||[]).map(c=>[borne(ent(c[0]),0,duree),borne(ent(c[1]),0,duree)]).filter(c=>c[1]-c[0]>=COURT).sort((a,b)=>a[0]-b[0]),r=[];
 for(const c of l)if(r.length&&c[0]<=r.at(-1)[1])r.at(-1)[1]=Math.max(r.at(-1)[1],c[1]);else r.push([...c]);
 return r
}
/* Ce qui reste à entendre : la liste des passages gardés, dans l'ordre. */
function segments(duree,debut,fin,liste){
 duree=Math.max(0,ent(duree));
 const a=borne(ent(debut),0,duree),b=fin==null?duree:borne(ent(fin),0,duree),r=[];
 if(b-a<COURT)return r;
 let t=a;
 for(const [x,y] of coupes(duree,liste)){
  if(y<=t)continue;if(x>=b)break;
  if(x-t>=COURT)r.push([t,Math.min(x,b)]);
  t=Math.max(t,y)
 }
 if(b-t>=COURT)r.push([t,b]);
 return r
}
const montage=(p)=>segments(p.duree,p.debut||0,p.fin??p.duree,p.coupes);
const longueur=segs=>segs.reduce((n,[a,b])=>n+b-a,0);
/* Où reprendre quand la lecture arrive à t : t lui-même, le début du passage suivant, ou rien (fin). */
function suite(segs,t){
 for(const [a,b] of segs){if(t<a)return a;if(t<b)return t}
 return null
}
function versMontage(segs,t){let n=0;for(const [a,b] of segs){if(t<=a)return n;if(t<b)return n+t-a;n+=b-a}return n}
function versSource(segs,m){for(const [a,b] of segs){if(m<b-a)return a+Math.max(0,m);m-=b-a}return segs.length?segs.at(-1)[1]:0}

/* ---- Annuler, rétablir ---- */
function historique(depart,max=60){
 let passe=[],futur=[],ici=JSON.stringify(depart);
 return {
  etat:()=>JSON.parse(ici),
  poser(n){const s=JSON.stringify(n);if(s===ici)return false;passe.push(ici);if(passe.length>max)passe.shift();futur=[];ici=s;return true},
  annuler(){if(!passe.length)return null;futur.push(ici);ici=passe.pop();return JSON.parse(ici)},
  retablir(){if(!futur.length)return null;passe.push(ici);ici=futur.pop();return JSON.parse(ici)},
  peut:()=>({annuler:passe.length>0,retablir:futur.length>0})
 }
}

/* ---- Zones ---- */
function zoneA(zones,t){
 let z=null;
 for(const x of zones||[])if(t>=x.a&&t<x.b&&(!z||x.b-x.a<z.b-z.a))z=x;
 return z
}
function nomLibre(zones,nom){
 nom=texte(nom,28)||'Zone';
 const pris=new Set((zones||[]).map(z=>plier(z.nom)));
 if(!pris.has(plier(nom)))return nom;
 for(let i=2;;i++)if(!pris.has(plier(nom+' '+i)))return nom+' '+i
}
function poserZone(p,{id,nom,a,b,page,ligne}){
 a=borne(ent(a),0,p.duree);b=borne(ent(b),0,p.duree);
 if(b-a<300)throw Error('Ce passage est trop court : écarte un peu A et B.');
 const autres=p.zones.filter(z=>z.id!==id),z={id:id||cle(),nom:nomLibre(autres,nom),a,b,page:pageSure(p,page)};
 if(ligne!=null)z.ligne=borne(Number(ligne)||0,0,1);
 p.zones=[...autres,z].sort((x,y)=>x.a-y.a||x.b-y.b);
 return z
}
function oterZone(p,id){
 p.zones=p.zones.filter(z=>z.id!==id);
 for(const l of [p.essais,p.retours])for(const x of l)if(x.zone===id)x.zone='';
}
const pageSure=(p,n)=>p.pages?borne(ent(n)||1,1,p.pages):0;
const zone=(p,id)=>p.zones.find(z=>z.id===id)||null;

/* ---- Silences : pour proposer des coupes et des zones ---- */
function silences(niveaux,pas,{seuil=.045,min=1200,marge=140}={}){
 const max=niveaux.reduce((m,v)=>v>m?v:m,1),r=[];let d=-1;
 for(let i=0;i<=niveaux.length;i++){
  const calme=i<niveaux.length&&niveaux[i]/max<seuil;
  if(calme&&d<0)d=i;
  if(!calme&&d>=0){if((i-d)*pas>=min)r.push([Math.round(d*pas+marge),Math.round(i*pas-marge)]);d=-1}
 }
 return r.filter(c=>c[1]-c[0]>=COURT)
}
/* Les passages chantés entre deux silences deviennent des zones proposées. */
function zonesProposees(duree,calmes,min=4000){
 const r=[];let t=0;
 for(const [a,b] of [...calmes,[duree,duree]]){if(a-t>=min)r.push([t,a]);t=b}
 return r.slice(0,24)
}

/* ---- Onde ---- */
function niveaux(canal,n=POINTS){
 const r=new Uint8Array(n),pas=canal.length/n;
 for(let i=0;i<n;i++){let m=0;for(let k=Math.floor(i*pas),f=Math.min(canal.length,Math.max(k+1,Math.floor((i+1)*pas)));k<f;k++){const v=Math.abs(canal[k]);if(v>m)m=v}r[i]=Math.min(255,Math.round(m*255))}
 return r
}
/* ---- Onde agrandie, A et B posés au curseur ---- */
// Le plus fort agrandissement montre environ 8 secondes sur la largeur de l'écran.
const zoomMax=duree=>borne(Math.round(duree/8000),1,400);
// Un cran de plus ou de moins : ×1, ×2, ×4, ×8… jusqu'au maximum.
function cran(zoom,sens,duree){
 const m=zoomMax(duree);
 if(sens>0)return Math.min(m,zoom<1.010?2:zoom*2);
 const v=zoom/2;return v<1.500?1:v
}
// L'agrandissement et le début de vue qui montrent juste le passage A–B, avec un peu d'air autour.
function cadrer(duree,a,b){
 const zoom=borne(duree/Math.max(2000,(b-a)*1.300),1,zoomMax(duree)),vu=duree/zoom;
 return {zoom,debut:borne((a+b)/2-vu/2,0,duree-vu)}
}
// A ou B posé à l'instant t de la lecture. Rend le passage, ou {e:'ordre'} si B viendrait avant A.
function poserIci(p,k,t){
 const d=p.duree,long=Math.max(300,p.b-p.a);t=Math.round(borne(t,0,d));
 if(k==='a'){
  if(t<=p.b-300)return {a:t,b:p.b};
  // A posé après B : le passage garde sa longueur et repart de là.
  const b=Math.min(d,t+long);return b-t>=300?{a:t,b}:{a:Math.max(0,d-300),b:d}
 }
 return t<p.a+300?{e:'ordre'}:{a:p.a,b:t}
}
// L'écart entre deux graduations pour qu'elles restent lisibles : `ms` visibles sur `px` de large.
const PAS=[100,200,500,1000,2000,5000,10000,15000,30000,60000,120000,300000,600000];
const graduation=(ms,px,ecart=76)=>{const brut=ms/Math.max(1,px/ecart);return PAS.find(v=>v>=brut)||PAS[PAS.length-1]};
// Le niveau le plus fort entre deux instants, dans une suite de niveaux qui couvre toute la durée.
function crete(o,duree,t0,t1){
 const n=o.length;if(!n||!duree)return 0;
 let i=Math.max(0,Math.floor(t0/duree*n)),m=0;const f=Math.min(n,Math.max(i+1,Math.ceil(t1/duree*n)));
 for(;i<f;i++)if(o[i]>m)m=o[i];
 return m
}
// mm:ss,d : les dixièmes de seconde, pour viser de près.
const fin10=ms=>{const d=Math.max(0,Math.round(ms/100));return String(Math.floor(d/600)).padStart(2,'0')+':'+String(Math.floor(d/10)%60).padStart(2,'0')+','+d%10};
/* La ligne chantée à l'instant t. Chaque passage lié à une page est un point d'appui ; entre deux appuis, la ligne
   avance régulièrement de l'un vers l'autre. Rend {page,ligne}, ou null avant le premier appui. */
function suivreVoix(zones,t,ligne=.300){
 const l=(zones||[]).filter(z=>z.page>0).sort((u,v)=>u.a-v.a);
 let i=-1;for(let k=0;k<l.length;k++)if(l[k].a<=t)i=k;
 if(i<0)return null;
 const z=l[i],n=l[i+1],pz=z.page-1+(z.ligne??ligne),ici={page:z.page,ligne:z.ligne??ligne};
 if(!n)return ici;
 const pn=n.page-1+(n.ligne??ligne);
 // On n'avance que vers le bas de la qaṣîda, et pas à travers un long silence.
 if(pn<=pz||n.a<=z.a||n.a-z.a>600000)return ici;
 const pos=pz+(pn-pz)*(t-z.a)/(n.a-z.a),page=Math.floor(pos)+1;
 return {page,ligne:pos-(page-1)}
}
const ecrire64=o=>{let s='';for(const v of o)s+=String.fromCharCode(v);return btoa(s)};
const lire64=s=>{try{return Uint8Array.from(atob(s||''),c=>c.charCodeAt(0))}catch{return new Uint8Array(0)}};
/* La part d'une onde entre deux instants, ramenée à n points. */
function extrait(onde,duree,a,b,n=160){
 const r=new Uint8Array(n);if(!onde.length||duree<=0)return r;
 for(let i=0;i<n;i++){const x=Math.floor((a+(b-a)*i/n)/duree*onde.length),y=Math.max(x+1,Math.floor((a+(b-a)*(i+1)/n)/duree*onde.length));let m=0;for(let k=x;k<y&&k<onde.length;k++)if(onde[k]>m)m=onde[k];r[i]=m}
 return r
}

/* ---- Rendu : coller les passages gardés, avec un fondu très court à chaque raccord ---- */
function monter(canaux,taux,segs,fondu=FONDU){
 const f=Math.max(1,Math.round(fondu*taux/1000)),parts=segs.map(([a,b])=>[Math.round(a*taux/1000),Math.min(canaux[0].length,Math.round(b*taux/1000))]).filter(([a,b])=>b>a);
 const total=parts.reduce((n,[a,b])=>n+b-a,0);
 return canaux.map(c=>{
  const r=new Float32Array(total);let o=0;
  for(const [a,b] of parts){
   r.set(c.subarray(a,b),o);
   const g=Math.min(f,(b-a)>>1);
   for(let i=0;i<g;i++){r[o+i]*=i/g;r[o+b-a-1-i]*=i/g}
   o+=b-a
  }
  return r
 })
}
function wav(canaux,taux){
 const n=canaux[0]?.length||0,k=canaux.length||1,o=new Uint8Array(44+n*k*2),d=new DataView(o.buffer),mot=(p,s)=>{for(let i=0;i<4;i++)o[p+i]=s.charCodeAt(i)};
 mot(0,'RIFF');d.setUint32(4,36+n*k*2,true);mot(8,'WAVE');mot(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,k,true);
 d.setUint32(24,taux,true);d.setUint32(28,taux*k*2,true);d.setUint16(32,k*2,true);d.setUint16(34,16,true);mot(36,'data');d.setUint32(40,n*k*2,true);
 for(let i=0,p=44;i<n;i++)for(let c=0;c<k;c++,p+=2)d.setInt16(p,entier(canaux[c][i]),true);
 return o
}
const entier=v=>{v=borne(v,-1,1);return v<0?v*32768:v*32767};
/* Le même montage, reçu morceau par morceau : le WAV se remplit au fur et à mesure, sans tenir tout le son en mémoire. */
function monteur(segs,taux,longueur,fondu=FONDU){
 const f=Math.max(1,Math.round(fondu*taux/1000)),l=segs.map(([a,b])=>[Math.round(a*taux/1000),Math.min(longueur,Math.round(b*taux/1000))]).filter(([a,b])=>b>a);
 let n=0;for(const x of l){x.push(n);n+=x[1]-x[0]}
 const o=new Uint8Array(44+n*2),d=new DataView(o.buffer);o.set(wav([new Float32Array(0)],taux));d.setUint32(4,36+n*2,true);d.setUint32(40,n*2,true);
 return {
  utile:(a,b)=>l.some(x=>x[0]<b&&x[1]>a),
  poser(m,de){
   for(const [a,b,ou] of l){
    const g=Math.min(f,(b-a)>>1),fin=Math.min(b,de+m.length);
    for(let i=Math.max(a,de);i<fin;i++){const x=i-a,y=b-1-i;d.setInt16(44+(ou+x)*2,entier(m[i-de]*(x<g?x/g:1)*(y<g?y/g:1)),true)}
   }
  },
  fin:()=>o
 }
}

/* ---- Paquet d'un projet : un ZIP sans compression, que tout appareil sait ouvrir ---- */
const TABLE=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i});
const crc=o=>{let n=-1;for(const v of o)n=TABLE[(n^v)&255]^(n>>>8);return ~n>>>0};
const BON_NOM=/^[a-z0-9][a-z0-9._-]{0,59}$/;
function zipper(fichiers){
 const morceaux=[],index=[],enc=new TextEncoder();let pos=0;
 for(const [nom,o] of fichiers){
  if(!BON_NOM.test(nom))throw Error('Nom de fichier refusé.');
  const n=enc.encode(nom),c=crc(o),t=new Uint8Array(30+n.length),d=new DataView(t.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,c,true);d.setUint32(18,o.length,true);d.setUint32(22,o.length,true);d.setUint16(26,n.length,true);t.set(n,30);
  const i=new Uint8Array(46+n.length),x=new DataView(i.buffer);
  x.setUint32(0,0x02014b50,true);x.setUint16(4,20,true);x.setUint16(6,20,true);x.setUint32(16,c,true);x.setUint32(20,o.length,true);x.setUint32(24,o.length,true);x.setUint16(28,n.length,true);x.setUint32(42,pos,true);i.set(n,46);
  morceaux.push(t,o);index.push(i);pos+=t.length+o.length
 }
 const taille=index.reduce((n,i)=>n+i.length,0),fin=new Uint8Array(22),d=new DataView(fin.buffer);
 d.setUint32(0,0x06054b50,true);d.setUint16(8,index.length,true);d.setUint16(10,index.length,true);d.setUint32(12,taille,true);d.setUint32(16,pos,true);
 return [...morceaux,...index,fin]
}
function dezipper(o){
 const d=new DataView(o.buffer,o.byteOffset,o.byteLength),dec=new TextDecoder(),r=new Map();
 let f=o.length-22;while(f>=0&&d.getUint32(f,true)!==0x06054b50)f--;
 if(f<0)throw Error('Ce fichier n’est pas un projet du Studio.');
 let p=d.getUint32(f+16,true);const n=d.getUint16(f+10,true);
 if(n>300)throw Error('Ce paquet contient trop de fichiers.');      // au plus : 60 pages, la référence, 200 vocaux et la fiche
 for(let i=0;i<n;i++){
  if(p+46>o.length||d.getUint32(p,true)!==0x02014b50)throw Error('Ce paquet est abîmé.');
  const methode=d.getUint16(p+10,true),somme=d.getUint32(p+16,true),taille=d.getUint32(p+24,true),ln=d.getUint16(p+28,true),lx=d.getUint16(p+30,true),lc=d.getUint16(p+32,true),ou=d.getUint32(p+42,true);
  const nom=dec.decode(o.subarray(p+46,p+46+ln));
  if(methode!==0||d.getUint32(p+20,true)!==taille||!BON_NOM.test(nom)||r.has(nom))throw Error('Ce paquet ne vient pas du Studio de TURÂTH.');
  const corps=ou+30+d.getUint16(ou+26,true)+d.getUint16(ou+28,true),part=o.subarray(corps,corps+taille);
  if(corps+taille>o.length||crc(part)!==somme)throw Error('Ce paquet est abîmé : redemande-le.');
  r.set(nom,part);p+=46+ln+lx+lc
 }
 return r
}

/* ---- Projet ---- */
function neuf(titre){
 return {schema:SCHEMA,id:cle(),titre:texte(titre,90)||'Nouvelle répétition',kourel:'',cree:Date.now(),ouvert:Date.now(),
  pages:0,feuilles:[],audio:null,duree:0,onde:'',debut:0,fin:null,coupes:[],zones:[],essais:[],retours:[],vitesse:1,nuit:false,ligne:.3,page:1,vue:0,zoneActive:'',a:0,b:0,oreille:false,decompte:true,de:''}
}
/* Tout projet venu d'ailleurs (paquet reçu, sauvegarde) repasse ici : rien d'inattendu n'entre. */
function verifier(x){
 if(!x||x.schema!==SCHEMA||!BON_ID.test(x.id))throw Error('Ce projet n’est pas lisible par cette version.');
 const p=neuf(x.titre);p.id=x.id;p.kourel=texte(x.kourel,60);p.cree=ent(x.cree)||Date.now();p.ouvert=ent(x.ouvert)||p.cree;
 const fichier=f=>f&&BON_ID.test(f.id)?{id:f.id,nom:texte(f.nom,90),type:/^(audio|image|application\/pdf)[a-z0-9./+;= -]{0,40}$/i.test(f.type)?f.type:'',octets:Math.max(0,ent(f.octets))}:null;
 p.feuilles=(Array.isArray(x.feuilles)?x.feuilles:[]).slice(0,60).map(f=>{const g=fichier(f);return g&&{...g,pages:borne(ent(f.pages)||1,1,2000),forme:[Math.max(1,ent(f.forme?.[0])||3),Math.max(1,ent(f.forme?.[1])||4)]}}).filter(Boolean);
 p.pages=p.feuilles.reduce((n,f)=>n+f.pages,0);
 p.audio=fichier(x.audio);p.duree=borne(ent(x.duree),0,6*3600e3);
 p.onde=typeof x.onde==='string'&&x.onde.length<=1400&&/^[A-Za-z0-9+/]*=*$/.test(x.onde)?x.onde:'';
 p.debut=borne(ent(x.debut),0,p.duree);p.fin=x.fin==null?null:borne(ent(x.fin),p.debut,p.duree);
 p.coupes=coupes(p.duree,Array.isArray(x.coupes)?x.coupes.slice(0,400):[]);
 for(const z of (Array.isArray(x.zones)?x.zones:[]).slice(0,60))if(BON_ID.test(z?.id))try{poserZone(p,z)}catch{}
 const lien=id=>zone(p,id)?id:'';
 p.essais=(Array.isArray(x.essais)?x.essais:[]).slice(0,200).map(v=>{const f=fichier(v?.fichier);return f&&BON_ID.test(v.id)?{id:v.id,zone:lien(v.zone),n:borne(ent(v.n)||1,1,9999),date:ent(v.date),duree:borne(ent(v.duree),0,3600e3),debut:Math.max(0,ent(v.debut)),fin:v.fin==null?null:Math.max(0,ent(v.fin)),onde:typeof v.onde==='string'&&v.onde.length<=400?v.onde:'',fichier:f}:null}).filter(Boolean);
 p.retours=(Array.isArray(x.retours)?x.retours:[]).slice(0,200).map(v=>{const f=fichier(v?.fichier);return f&&BON_ID.test(v.id)?{id:v.id,de:texte(v.de,40),zone:lien(v.zone),page:pageSure(p,v.page),note:texte(v.note,240),etat:ETATS.includes(v.etat)?v.etat:ETATS[0],date:ent(v.date),duree:borne(ent(v.duree),0,3600e3),onde:typeof v.onde==='string'&&v.onde.length<=400?v.onde:'',fichier:f}:null}).filter(Boolean);
 p.vitesse=VITESSES.includes(x.vitesse)?x.vitesse:1;p.nuit=x.nuit===true;p.ligne=borne(Number(x.ligne)||0,0,1);p.page=pageSure(p,x.page)||1;p.vue=p.pages?borne(Number(x.vue)||0,0,p.pages):0;
 p.oreille=x.oreille===true;p.decompte=x.decompte!==false;p.de=texte(x.de,40);p.zoneActive=lien(x.zoneActive);p.a=borne(ent(x.a),0,p.duree);p.b=borne(ent(x.b),p.a,p.duree);
 return p
}
/* Les fichiers qu'un projet possède, pour les copier ou les effacer avec lui. */
const fichiers=p=>[...p.feuilles,p.audio,...p.essais.map(v=>v.fichier),...p.retours.map(v=>v.fichier)].filter(Boolean);
function essai(p,zoneId,f,duree,onde){
 const v={id:cle(),zone:zone(p,zoneId)?zoneId:'',n:1+Math.max(0,...p.essais.filter(x=>x.zone===zoneId).map(x=>x.n)),date:Date.now(),duree:ent(duree),debut:0,fin:null,onde:onde||'',fichier:f};
 p.essais.unshift(v);return v
}
function retour(p,f,{de,zone:z,page,note,duree,onde}){
 const v={id:cle(),de:texte(de,40)||'Djeuwrign',zone:zone(p,z)?z:'',page:pageSure(p,page??zone(p,z)?.page),note:texte(note,240),etat:ETATS[0],date:Date.now(),duree:ent(duree),onde:onde||'',fichier:f};
 p.retours.unshift(v);return v
}
const etatSuivant=e=>ETATS[(ETATS.indexOf(e)+1)%ETATS.length];
const attente=p=>p.retours.filter(r=>r.etat!=='maitrise').length;
/* Le retour à montrer sous la console : celui de la zone en cours, le plus récent encore à travailler d'abord. */
function retourDe(p,zoneId){
 const l=p.retours.filter(r=>r.zone===zoneId&&zoneId);
 return l.find(r=>r.etat!=='maitrise')||l[0]||null
}
const dernierEssai=(p,zoneId)=>p.essais.find(v=>!zoneId||v.zone===zoneId)||p.essais[0]||null;
const mmss=ms=>{const s=Math.max(0,Math.round(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const duree=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<60?s+' s':Math.floor(s/60)+' min'+(s%60?' '+String(s%60).padStart(2,'0'):'')};
/* Le mot qui accompagne un essai envoyé : factuel, court, lisible dans une conversation. */
function legende(p,v){
 const z=zone(p,v?.zone),l=['Répétition · '+p.titre+(p.kourel?' ('+p.kourel+')':'')];
 if(z)l.push('Passage : '+z.nom+' ('+mmss(z.a)+' – '+mmss(z.b)+')'+(z.page?' · page '+z.page:''));
 if(v)l.push('Essai n° '+v.n+' · '+duree((v.fin??v.duree)-(v.debut||0)));
 l.push('Envoyé depuis TURÂTH');
 return l.join('\n')
}
const resume=p=>[p.pages?p.pages+(p.pages>1?' pages':' page'):'',p.duree?duree(longueur(montage(p))):'',p.zones.length?p.zones.length+(p.zones.length>1?' zones':' zone'):''].filter(Boolean).join(' · ');
const fichierNom=s=>plier(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'repetition';

return {SCHEMA,VITESSES,ETATS,NOMS_ETATS,ZONES_COURANTES,FONDU,POINTS,borne,texte,plier,cle,coupes,segments,montage,longueur,suite,versMontage,versSource,historique,
 zoneA,nomLibre,poserZone,oterZone,zone,silences,zonesProposees,niveaux,zoomMax,cran,cadrer,poserIci,graduation,crete,fin10,suivreVoix,ecrire64,lire64,extrait,monter,monteur,wav,zipper,dezipper,neuf,verifier,fichiers,essai,retour,
 etatSuivant,attente,retourDe,dernierEssai,mmss,duree,legende,resume,fichierNom}
})();
if(typeof module==='object')module.exports=StudioCoeur;
