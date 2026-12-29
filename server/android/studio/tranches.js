/* Studio de répétition : un long enregistrement, lu une minute à la fois.
   Décodé d'un seul coup, un son prend jusqu'à 50 Mo de mémoire par minute : une demi-heure de chant arrêterait la page d'un petit appareil.
   Un son compressé est une suite de petits blocs indépendants. On retrouve ces blocs (MP3, AAC, M4A, OGG Opus, WAV), puis chaque
   tranche devient un petit fichier complet, que l'appareil sait décoder seul. Rien n'est réécrit : l'enregistrement d'origine ne change pas. */
const StudioTranches=(()=>{
'use strict';
const mot=(o,p,n=4)=>String.fromCharCode(...o.subarray(p,p+n)),vue=o=>new DataView(o.buffer,o.byteOffset,o.byteLength);
const pgcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a};
const coller=l=>{const r=new Uint8Array(l.reduce((n,o)=>n+o.length,0));let p=0;for(const o of l){r.set(o,p);p+=o.length}return r};

/* ---- Des blocs posés bout à bout : MP3 et AAC. `lire(p)` rend {n,taux,pas} : la taille du bloc, et sa durée (pas ÷ taux). ---- */
const DEBITS=[[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160],[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]];
function blocMp3(o,p){
 if(o[p]!==255||(o[p+1]&0xe6)!==0xe2)return null;
 const v=o[p+1]>>3&3,d=o[p+2]>>4,t=o[p+2]>>2&3,un=v===3;
 if(v===1||!d||d===15||t===3)return null;
 const taux=[44100,48000,32000][t]/(un?1:v===2?2:4);
 return {n:Math.floor((un?144e3:72e3)*DEBITS[un?1:0][d]/taux)+(o[p+2]>>1&1),taux,pas:un?1152:576}
}
const TAUX_AAC=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350];
function blocAac(o,p){
 if(o[p]!==255||(o[p+1]&0xf6)!==0xf0||o[p+6]&3)return null;
 const taux=TAUX_AAC[o[p+2]>>2&15],n=(o[p+3]&3)<<11|o[p+4]<<3|o[p+5]>>5;
 return taux&&n>7?{n,taux,pas:1024}:null
}
function bout(o,p,lire){
 const d=[],f=o.length;let a=null,fin=p,pris=0;const de=p;
 while(p+8<f){
  const b=lire(o,p),q=b&&p+b.n;
  // Un bloc est sûr quand un autre le suit. Entre deux, des octets abîmés se sautent.
  if(b&&q<=f&&(q+8>f||lire(o,q))&&(!a||b.taux===a.taux&&b.pas===a.pas)){a=a||b;d.push(p);pris+=b.n;p=fin=q}else p++
 }
 if(!a||d.length<50||pris<(f-de)*.900)return null;
 const n=d.length;d.push(fin);
 return {n,taux:a.taux,pas:a.pas,saut:0,debut:i=>i*a.pas,octets:(i,j)=>o.subarray(d[i],d[j]),d}
}
function mp3(o){
 let p=0;while(mot(o,p,3)==='ID3')p+=10+((o[p+6]&127)<<21|(o[p+7]&127)<<14|(o[p+8]&127)<<7|o[p+9]&127)+(o[p+5]&16?10:0);
 while(p<o.length&&!o[p])p++;
 if(!blocMp3(o,p))return null;
 const s=bout(o,p,blocMp3);if(!s)return null;
 // Le premier bloc peut n'être qu'une fiche (« Xing », « Info ») : elle ne s'entend pas, et dit combien d'échantillons de tête passer.
 const t=s.d[0],un=(o[t+1]>>3&3)===3,seul=o[t+3]>>6===3,x=t+4+(un?seul?17:32:seul?9:17);
 if(!['Xing','Info'].includes(mot(o,x)))return s;
 const k=o[x+7],y=x+8+(k&1?4:0)+(k&2?4:0)+(k&4?100:0)+(k&8?4:0);
 const d=s.d.slice(1),saut=['LAME','Lavf','Lavc'].includes(mot(o,y))?(o[y+21]<<4|o[y+22]>>4)+529:0;
 return {...s,n:s.n-1,saut,octets:(i,j)=>o.subarray(d[i],d[j])}
}

/* ---- M4A : les blocs sont rangés dans une table. On les redonne un à un, chacun avec sa petite étiquette AAC. ---- */
function m4a(o){
 if(mot(o,4)!=='ftyp')return null;
 const d=vue(o),u=p=>d.getUint32(p);
 const boites=(a,b)=>{const r=[];while(a+8<=b){let n=u(a),e=8;if(n===1){n=Number(d.getBigUint64(a+8));e=16}else if(!n)n=b-a;if(n<e||a+n>b)break;r.push({t:mot(o,a+4),a:a+e,b:a+n});a+=n}return r};
 const dans=(x,...noms)=>{for(const n of noms)x=x&&boites(x.a,x.b).find(y=>y.t===n);return x};
 const moov=dans({a:0,b:o.length},'moov');if(!moov)return null;
 const piste=boites(moov.a,moov.b).filter(x=>x.t==='trak').find(x=>{const h=dans(x,'mdia','hdlr');return h&&mot(o,h.a+8)==='soun'}),mdia=dans(piste,'mdia'),tables=dans(mdia,'minf','stbl');
 if(!tables)return null;
 const [md,sd,tt,sc,sz]=[dans(mdia,'mdhd'),...['stsd','stts','stsc','stsz'].map(n=>dans(tables,n))],co=dans(tables,'stco')||dans(tables,'co64');
 if(!md||!sd||!tt||!sc||!sz||!co)return null;
 // La recette du son (AudioSpecificConfig), au fond de la boîte « esds ».
 const e=sd.a+8;if(mot(o,e+4)!=='mp4a')return null;
 const v=d.getUint16(e+16),dedans={a:e+36+(v===1?16:v===2?36:0),b:e+u(e)},es=dans(dedans,'esds')||dans(dedans,'wave','esds');if(!es)return null;
 let p=es.a+4;const fiche=()=>{const t=o[p++];let n=0,b;do{b=o[p++];n=n<<7|b&127}while(b&128);return {t,n}};
 if(fiche().t!==3)return null;
 const drap=o[p+2];p+=3+(drap&128?2:0)+(drap&32?2:0);if(drap&64)p+=1+o[p];
 if(fiche().t!==4||o[p]!==0x40)return null;
 p+=13;if(fiche().t!==5)return null;
 let bit=p*8;const lire=n=>{let r=0;while(n--){r=r<<1|o[bit>>3]>>7-(bit&7)&1;bit++}return r};
 const taux=()=>{const i=lire(4);if(i===15)lire(24);return i};
 let sorte=lire(5);const rang=taux(),voies=lire(4);if(sorte===5||sorte===29){taux();sorte=lire(5)}
 if(sorte<1||sorte>4||rang>12||!voies||voies>7)return null;
 const n=u(sz.a+8),egal=u(sz.a+4),taille=i=>egal||u(sz.a+12+4*i),pas=u(tt.a+12);
 if(n<50||!pas||u(tt.a+8)<n*.990)return null;
 // Où commence chaque bloc dans le fichier : les blocs vont par paquets.
 const d64=co.t==='co64',paquets=u(co.a+4),suites=u(sc.a+4),ou=new Float64Array(n);let i=0;
 for(let s=0;s<suites&&i<n;s++){
  const de=u(sc.a+8+12*s),par=u(sc.a+12+12*s),a=s+1<suites?u(sc.a+20+12*s):paquets+1;
  for(let c=de;c<a&&i<n;c++){let q=d64?Number(d.getBigUint64(co.a+8+8*(c-1))):u(co.a+8+4*(c-1));for(let k=0;k<par&&i<n;k++){ou[i]=q;q+=taille(i);i++}}
 }
 if(i<n||ou[n-1]+taille(n-1)>o.length)return null;
 // Les échantillons d'avant le début, que tout lecteur passe.
 const el=dans(piste,'edts','elst');let saut=0;
 if(el){if(u(el.a+4)!==1||o[el.a])return null;saut=Math.max(0,d.getInt32(el.a+12))}
 const temps=o[md.a]?u(md.a+20):u(md.a+12),bloc=i=>{const t=taille(i),l=t+7,r=new Uint8Array(l);r.set([255,241,sorte-1<<6|rang<<2|voies>>2,(voies&3)<<6|l>>11,l>>3&255,(l&7)<<5|31,252]);r.set(o.subarray(ou[i],ou[i]+t),7);return r};
 return {n,taux:temps,pas,saut,debut:i=>i*pas,octets(i,j){const l=[];for(;i<j;i++)l.push(bloc(i));return coller(l)}}
}

/* ---- OGG Opus (les vocaux WhatsApp) : des pages, chacune dit l'heure de sa fin. Les pages de tête repartent avec chaque tranche. ---- */
function ogg(o){
 if(mot(o,0)!=='OggS')return null;
 const d=vue(o),l=[];let p=0,tete=0,de=0,serie=d.getUint32(14,true);
 while(p+27<=o.length&&mot(o,p)==='OggS'){
  const k=o[p+26];let f=p+27+k;for(let i=0;i<k;i++)f+=o[p+27+i];
  if(f>o.length)break;
  if(d.getUint32(p+14,true)!==serie)return null;
  const g=Number(d.getBigInt64(p+6,true));
  if(!l.length&&g<=0)tete=de=f;else if(g>=0){if(l.length&&g<l.at(-1).g)return null;l.push({a:de,g});de=f}
  p=f
 }
 if(l.length<20||mot(o,28,8)!=='OpusHead')return null;
 l.push({a:de});
 return {n:l.length-1,taux:48000,pas:0,saut:d.getUint16(38,true),debut:i=>i?l[i-1].g:0,octets:(i,j)=>coller([o.subarray(0,tete),o.subarray(l[i].a,l[j].a)])}
}

/* ---- WAV : les échantillons tels quels, par dixièmes de seconde ---- */
function wav(o){
 if(mot(o,0)!=='RIFF'||mot(o,8)!=='WAVE')return null;
 const d=vue(o);let p=12,f=null;
 while(p+8<=o.length){
  const t=mot(o,p),n=d.getUint32(p+4,true);
  if(t==='fmt ')f=o.slice(p,p+8+n);
  if(t==='data'){
   if(!f)return null;
   const g=vue(f),taux=g.getUint32(12,true),large=g.getUint16(20,true),pas=Math.round(taux/10),a=p+8,c=Math.floor(Math.min(n,o.length-a)/large/pas);
   if(![1,3,0xfffe].includes(g.getUint16(8,true))||!large||!pas||c<50)return null;
   return {n:c,taux,pas,saut:0,debut:i=>i*pas,octets(i,j){
    const s=o.subarray(a+i*pas*large,a+j*pas*large),h=new Uint8Array(20+f.length),v=vue(h);
    h.set([82,73,70,70],0);v.setUint32(4,12+f.length+s.length,true);h.set([87,65,86,69],8);h.set(f,12);h.set([100,97,116,97],12+f.length);v.setUint32(16+f.length,s.length,true);
    return coller([h,s])}}
  }
  p+=8+n+(n&1)
 }
 return null
}

/* Les blocs d'un son, sa durée en millisecondes, ou null s'il ne se découpe pas : il se décodera alors d'un seul coup. */
function lire(o){
 for(const f of [ogg,wav,m4a,mp3,o=>blocAac(o,0)&&bout(o,0,blocAac)]){let s=null;try{s=f(o)}catch{}if(s&&s.taux>0)return {...s,duree:Math.max(0,s.debut(s.n)-s.saut)/s.taux*1000}}
 return null
}
/* Les tranches d'un son, pour un décodage à `taux` échantillons par seconde. Chacune commence un peu avant et finit un peu après ce qu'elle
   donne : le décodeur a besoin d'élan, et un raccord ne doit pas s'entendre. {de,a} : ce qu'elle donne ; {d,f} : ce qu'elle décode, en échantillons. */
function tranches(s,taux,secondes=60){
 const rang=i=>(s.debut(i)-s.saut)*taux/s.taux,r=[];
 // Une tranche commence là où un échantillon demandé tombe juste sur un bloc : les tranches se raccordent alors au même pas.
 const q=s.pas?s.taux/pgcd(s.pas*taux,s.taux):1,moyen=s.duree/1000/s.n,long=q*Math.max(1,Math.ceil(secondes/moyen/q)),elan=q*Math.ceil(12/q);
 for(let i=0;i<s.n;i+=long){
  const j=Math.min(s.n,i+long),x=Math.max(0,i-elan),y=Math.min(s.n,j+4);
  r.push({de:Math.max(0,Math.round(rang(i))),a:Math.round(rang(j)),d:Math.round(rang(x)),f:Math.round(rang(y)),octets:()=>s.octets(x,y)})
 }
 return r
}
return {lire,tranches}
})();
if(typeof module==='object')module.exports=StudioTranches;
