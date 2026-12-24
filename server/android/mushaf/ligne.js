/* Livrets en ligne : le catalogue public, contrôlé champ par champ, et le téléchargement d'un livret, repris là où il s'est arrêté
   et vérifié avant d'être ouvert. Aucune dépendance : le même code sert dans l'application et dans les tests. */
const MushafLigne=(()=>{
const entier=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const empreinte=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
/* La clé d'un livret change dès qu'une page, un numéro ou une place change. */
const cle=async meta=>(await empreinte(new TextEncoder().encode(JSON.stringify(meta)))).slice(0,16);
const ordre=(a,b)=>{const[x,y]=a.split(':'),[u,v]=b.split(':');return x-u||y-v};

/* Rend les livrets par juz, ou null : un catalogue douteux est refusé en entier, et l'application garde celui qu'elle connaît. */
function catalogue(c){
  if(!c||c.v!==1||!/^\d{4}-\d\d-\d\d$/.test(c.du)||!Array.isArray(c.livrets)||c.livrets.length>30)return null;
  const o=new Map,bornes=x=>Array.isArray(x)&&x.length===2&&x.every(r=>/^\d{1,3}:\d{1,3}$/.test(r))&&ordre(x[0],x[1])<=0;
  for(const x of c.livrets){
    const m=x&&/^mushaf-warsh-(\d\d)-([0-9a-f]{8})\.zip$/.exec(x.fichier);
    if(!m||!entier(x.juz,1,30)||+m[1]!==x.juz||o.has(x.juz)||!entier(x.octets,1,64e6)||!/^[0-9a-f]{64}$/.test(x.sha256)||x.sha256.slice(0,8)!==m[2]||!/^[0-9a-f]{16}$/.test(x.cle)||!bornes(x.h)||!bornes(x.w))return null;
    o.set(x.juz,x);
  }
  return o;
}
/* Les petites couvertures, bout à bout dans un seul fichier : où commence et où finit chacune, ou null. */
function couvertures(c){
  const x=c&&c.couvertures,m=x&&/^toutes-([0-9a-f]{8})\.bin$/.exec(x.fichier),l=[],vus=new Set;let n=0;
  if(!m||!/^[0-9a-f]{64}$/.test(x.sha256)||x.sha256.slice(0,8)!==m[1]||!Array.isArray(x.octets)||!x.octets.length||x.octets.length>30)return null;
  for(const e of x.octets){
    if(!Array.isArray(e)||!entier(e[0],1,30)||vus.has(e[0])||!entier(e[1],1,2e5))return null;
    vus.add(e[0]);l.push([e[0],n,n+=e[1]]);
  }
  return{fichier:x.fichier,sha256:x.sha256,octets:n,l};
}
/* vue(juz, image) est appelée dès que les octets d'une couverture sont là. Rend le fichier entier et vérifié, ou null. */
async function vignettes(url,c,{vue,demander=(u,o)=>fetch(u,o),silence=20e3}){
  const a=new AbortController,veille=()=>setTimeout(()=>a.abort(),silence);let garde=veille();
  try{
    const r=await demander(url,{signal:a.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return null;
    const b=new Uint8Array(c.octets),l=r.body.getReader();let n=0,i=0;
    for(;;){
      const{done,value}=await l.read();if(done)break;
      clearTimeout(garde);garde=veille();
      if(n+value.length>c.octets)return null;
      b.set(value,n);n+=value.length;
      for(;i<c.l.length&&c.l[i][2]<=n;i++)vue(c.l[i][0],b.slice(c.l[i][1],c.l[i][2]));
    }
    return n===c.octets&&await empreinte(b)===c.sha256?b:null;
  }catch{return null}finally{clearTimeout(garde)}
}
/* Le juz du livret qui contient un verset, dans le compte voulu ('h' : Koufa, 'w' : Médine), ou 0. */
function livretDe(cat,s,a,compte='h'){
  const r=s+':'+a;
  for(const x of cat.values())if(ordre(x[compte][0],r)<=0&&ordre(r,x[compte][1])<=0)return x.juz;
  return 0;
}

const pause=(ms,arret)=>new Promise(oui=>{
  const fin=()=>{clearTimeout(t);removeEventListener('online',fin);arret.removeEventListener('abort',fin);oui()},t=setTimeout(fin,ms);
  addEventListener('online',fin);arret.addEventListener('abort',fin);
});
/* Une coupure n'efface rien : la suite est demandée à partir du dernier octet reçu, autant de fois qu'il le faut, jusqu'à l'arrêt.
   avance(octets reçus) ; coupe(vrai) si le premier nouvel essai échoue aussi, coupe(faux) quand la connexion revient.
   Erreurs : « AbortError » si on arrête, « absent » si le fichier n'existe plus, « faux » s'il n'est pas celui du catalogue. */
async function telecharger(url,x,{arret,avance=()=>{},coupe=()=>{},demander=(u,o)=>fetch(u,o),attendre=pause,silence=30e3}){
  let morceaux=[],n=0,echecs=0,repris=false;
  for(;;){
    // Un serveur qui ne sait pas reprendre est redemandé en entier au quatrième essai ; ce qui est reçu n'est jeté qu'à ce moment-là.
    const essai=new AbortController,stop=()=>essai.abort(),plage=n>0&&echecs%4!==3;let garde=setTimeout(stop,silence);
    if(arret.aborted)stop();arret.addEventListener('abort',stop);
    try{
      const r=await demander(url,{signal:essai.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',headers:plage?{Range:`bytes=${n}-`}:{}});
      if(r.status>=400&&r.status<500&&![408,429].includes(r.status))throw Error('absent');
      if(!r.ok)throw Error('réseau');
      if(r.status===206&&plage)repris=true;else{morceaux=[];n=0;repris=false}
      const l=r.body.getReader();
      for(;;){
        const{done,value}=await l.read();if(done)break;
        clearTimeout(garde);garde=setTimeout(stop,silence);
        morceaux.push(value);n+=value.length;if(n>x.octets)break;
        if(echecs>1)coupe(false);echecs=0;
        avance(n);
      }
      if(n<x.octets)throw Error('réseau');
      const b=new Blob(morceaux);
      if(n===x.octets&&await empreinte(await b.arrayBuffer())===x.sha256)return b;
      if(!repris)throw Error('faux');
      morceaux=[];n=0;  // deux moitiés qui ne vont pas ensemble : on reprend tout, une fois
    }catch(e){
      if(arret.aborted)throw new DOMException('Arrêté','AbortError');
      if(e.message==='absent'||e.message==='faux')throw e;
      if(echecs)coupe(true);await attendre(Math.min(30e3,1000*2**echecs++),arret);
      if(arret.aborted)throw new DOMException('Arrêté','AbortError');
    }finally{clearTimeout(garde);arret.removeEventListener('abort',stop)}
  }
}
return{catalogue,couvertures,vignettes,livretDe,telecharger,cle,empreinte};
})();
if(typeof module!=='undefined')module.exports=MushafLigne;
