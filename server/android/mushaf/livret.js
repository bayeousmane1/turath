/* Livrets du mushaf : ouverture du fichier reçu, place de chaque verset sur la page, planches et recherche.
   Aucune dépendance : le même code sert dans l'application et dans les tests.

   Un livret tient dans trois fichiers d'un ZIP : NN.json (la fiche), NN.pages (les images bout à bout), NN.webp (la couverture).
   Dans la fiche, une page porte n (numéro imprimé), o (taille de l'image), c (cadre), d (intérieur), b (bord intérieur du cadre),
   l (lignes : haut, bas, gauche, droite, 1 pour une basmala), t (bandeaux de titre), m (médaillons) et v, un cercle par verset :
   [x, y, l, h, sourate, numéro, premier et dernier verset du compte de Koufa, les mêmes pour Médine, rang de la ligne].
   Deux ajouts rares : i sur une page (numéros faux dans le livre lui-même : [rang dans v, numéro imprimé]) et a sur la fiche
   (pages qui suivent la dernière sourate : [rang de la page, cloture, notice ou index]). */
const MushafLivret=(()=>{
const FAUX='Ce fichier n’est pas un livret du mushaf, ou il est abîmé.';
const refuser=(c,m=FAUX)=>{if(!c)throw Error(m)};

/* ---- ZIP : on ne lit que la table et les fichiers utiles, sans charger l'archive entière ---- */
async function zip(blob){
  const n=blob.size,t=new DataView(await blob.slice(Math.max(0,n-65558)).arrayBuffer()),base=n-t.byteLength;
  let e=t.byteLength-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;
  refuser(e>=0);
  const nb=t.getUint16(e+10,true),long=t.getUint32(e+12,true),pos=t.getUint32(e+16,true);
  refuser(nb<=400&&long<2e6&&pos+long<=base+e);
  const d=new DataView(await blob.slice(pos,pos+long).arrayBuffer()),out=[];
  for(let i=0,p=0;i<nb;i++){
    refuser(p+46<=long&&d.getUint32(p,true)===0x02014b50);
    const l=d.getUint16(p+28,true),nom=new TextDecoder().decode(new Uint8Array(d.buffer,p+46,l)).split('/').pop();
    out.push({nom,mode:d.getUint16(p+10,true),taille:d.getUint32(p+20,true),plein:d.getUint32(p+24,true),debut:d.getUint32(p+42,true)});
    p+=46+l+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  }
  return out;
}
async function extraire(blob,f){
  refuser(f.plein<64e6);
  const t=new DataView(await blob.slice(f.debut,f.debut+30).arrayBuffer());refuser(t.byteLength===30&&t.getUint32(0,true)===0x04034b50);
  const a=f.debut+30+t.getUint16(26,true)+t.getUint16(28,true),b=blob.slice(a,a+f.taille);
  refuser(b.size===f.taille&&(f.mode===0||f.mode===8));
  return f.mode?new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()]):b;
}

const entier=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function verifier(m){
  refuser(m&&m.v===1&&entier(m.juz,1,30)&&entier(m.L,400,4000)&&entier(m.H,400,8000)&&/^[0-9a-f]{64}$/.test(m.sha256)&&/^#[0-9a-f]{6}$/.test(m.couverture)&&Array.isArray(m.pages)&&entier(m.pages.length,1,160));
  for(const p of m.pages){
    refuser((p.n===null||entier(p.n,0,2000))&&entier(p.o,1,8e6)&&[p.c,p.d,p.b,p.l,p.t,p.m,p.v].every(Array.isArray)&&p.c.length===4&&p.d.length===4&&p.b.length%2===0&&p.l.length<=40);
    refuser([p.c,p.d,p.b,...p.l,...p.t,...p.m,...p.v].flat().every(Number.isFinite)&&p.l.every(l=>l.length===5)&&[...p.t,...p.m].every(t=>t.length===4));
    refuser(p.i===undefined||Array.isArray(p.i)&&p.i.every(x=>Array.isArray(x)&&entier(x[0],0,p.v.length-1)&&entier(x[1],1,999)));
    refuser(p.v.every(v=>v.length===11&&entier(v[4],1,114)&&v.slice(5,10).every(x=>entier(x,1,300))&&entier(v[10],0,p.l.length-1)));
  }
  refuser(m.a===undefined||Array.isArray(m.a)&&m.a.every(x=>Array.isArray(x)&&entier(x[0],0,m.pages.length-1)&&typeof x[1]==='string'));
  return m;
}
/* Tous les livrets d'un fichier : un seul, trente ensemble, ou des ZIP dans un ZIP. */
async function*livrets(blob,fond=0){
  const L=await zip(blob);let vu=0;
  for(const f of L){
    if(/^[^.].*\.zip$/i.test(f.nom)&&!fond){for await(const x of livrets(await extraire(blob,f),1)){vu++;yield x}continue}
    const j=/^(\d\d)\.json$/.exec(f.nom)?.[1];if(!j)continue;
    const de=e=>{const g=L.find(x=>x.nom===j+e);refuser(g);return extraire(blob,g)};
    let m;try{m=JSON.parse(await(await extraire(blob,f)).text())}catch{refuser(false)}
    verifier(m);refuser(m.juz===+j);
    const pages=await(await de('.pages')).arrayBuffer(),couverture=await(await de('.webp')).arrayBuffer();
    refuser(m.pages.reduce((s,p)=>s+p.o,0)===pages.byteLength);
    const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',pages))].map(x=>x.toString(16).padStart(2,'0')).join('');
    refuser(h===m.sha256,`Le livret du juz ${+j} est abîmé : demandez-le de nouveau.`);
    vu++;yield{juz:m.juz,meta:m,pages,couverture};
  }
  refuser(vu||fond,'Ce fichier ne contient aucun livret du mushaf.');
}

/* ---- Où est chaque verset ? ---- */
/* Le texte entre le cercle a et le cercle b d'une page (null : le bord de la page), ligne par ligne, sans titre ni basmala. */
function bandes(m,p,a,b){
  const o=[],e=Math.round(m.L*.005);
  for(let i=a?a[10]:0;i<=(b?b[10]:p.l.length-1);i++){
    const[y0,y1,g,d,basmala]=p.l[i];if(basmala)continue;
    const x0=b&&i===b[10]?b[0]:g-e,x1=a&&i===a[10]?a[0]:d+e;
    if(x1-x0>m.L*.02)o.push([x0,y0,x1-x0,y1-y0]);
  }
  return o;
}
/* Les versets visibles sur la page k : {v, z (bandes), fin (le cercle est ici), debut (le verset commence ici)}. */
function zones(m,k){
  const p=m.pages[k],o=[];if(!p)return o;
  p.v.forEach((v,i)=>o.push({v,z:bandes(m,p,p.v[i-1]||null,v),fin:true,debut:i>0||!reste(m,k-1)}));
  const r=reste(m,k);if(r)o.push(r);
  return o;
}
/* La fin de la page k, quand un verset y passe et se termine plus loin. */
function reste(m,k){
  const p=m.pages[k];if(!p||!p.l.length)return null;
  const s=m.pages.slice(k+1).find(x=>x.v.length),a=p.v.at(-1)||null,z=s?bandes(m,p,a,null):[];
  return z.length?{v:s.v[0],z,fin:false,debut:!!a||!reste(m,k-1)}:null;
}
function toucher(m,k,x,y){
  const Z=zones(m,k);let c=null,min=1e9;
  for(const z of Z)if(z.fin){const v=z.v,e=Math.hypot(x-v[0]-v[2]/2,y-v[1]-v[3]/2);if(e<min){min=e;c=z}}
  if(c&&min<Math.max(c.v[2],m.L*.05)*.95)return{...c,cercle:true};
  return Z.find(({z})=>z.some(r=>x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<r[1]+r[3]))||null;
}

/* Page où commence un verset, dans le compte voulu ('h' : Koufa, 'w' : Médine). Rend [juz, rang de la page, cercle, rang de la page du cercle]. */
function chercher(metas,s,a,compte='h'){
  const i=compte==='w'?8:6;
  for(const m of metas)for(let k=0;k<m.pages.length;k++){
    const v=m.pages[k].v.find(v=>v[4]===s&&v[i]<=a&&v[i+1]>=a);if(!v)continue;
    for(let q=k;q>=0&&q>k-4;q--){const z=zones(m,q).find(z=>z.v===v);if(z&&z.debut)return[m.juz,q,v,k]}
    return[m.juz,k,v,k];
  }
  return null;
}
/* Numéro imprimé, ou déduit des pages voisines (titre, page sans numéro). */
function numero(m,k){
  if(m.pages[k]?.n!=null)return m.pages[k].n;
  for(let e=1;e<m.pages.length;e++)for(const q of[k+e,k-e])if(m.pages[q]?.n!=null)return m.pages[q].n+k-q;
  return k+1;
}
/* Ce que le livre imprime dans le cercle d'un verset, quand ce n'est pas le bon numéro (sinon 0). */
function imprime(m,v){for(const p of m.pages){const i=p.v.indexOf(v);if(i>=0)return((p.i||[]).find(x=>x[0]===i)||[])[1]||0}return 0}
/* L'annexe où tombe la page k : cloture, notice, index, ou rien. */
const annexe=(m,k)=>((m.a||[]).filter(x=>x[0]<=k).pop()||[])[1]||'';
/* Livre ouvert. La grande marge est toujours du côté extérieur : elle dit quelles pages sont à droite, les paires ou les impaires,
   car cela change d'un livret à l'autre. */
const droite=m=>m.pages.reduce((s,p,k)=>p.v.length?s+(numero(m,k)%2?-1:1)*(m.L-p.c[2]-p.c[0]):s,0)<0?1:0;
function planches(m,double){
  const o=[],r=droite(m);
  for(let k=0;k<m.pages.length;k++){
    if(double&&numero(m,k)%2===r&&k+1<m.pages.length&&numero(m,k+1)===numero(m,k)+1)o.push([k,++k]);else o.push([k]);
  }
  return o;
}
/* Sourates du livret, avec la page où chacune apparaît d'abord. */
function sourates(m){
  const o=[];
  m.pages.forEach((p,k)=>{for(const z of zones(m,k))if(!o.some(x=>x[0]===z.v[4]))o.push([z.v[4],k])});
  return o;
}
return{livrets,verifier,zones,reste,toucher,chercher,numero,imprime,annexe,planches,sourates};
})();
if(typeof module!=='undefined')module.exports=MushafLivret;
