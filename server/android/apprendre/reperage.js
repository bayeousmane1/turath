/* Où, dans le Coran ? Retrouve le passage d'une récitation libre, et les versets qui se ressemblent au point de se confondre. */
const Reperage=(()=>{'use strict';
const T=typeof AsrText!=='undefined'?AsrText:(()=>{try{return require('./asr-text')}catch{return require('../asr-text')}})();
/* Alif et hamza varient d'une lecture à l'autre : on compare les mots sans eux. */
const os=k=>k.replace(/[اء]/g,'')||k;
const empreinte=(a,b)=>{let h=2166136261;for(const s of [a,' ',b])for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
function ouvrir(corpus){
  let I=null;
  function index(){
    if(I)return I;
    const mots=[],verset=[],debut=[0];
    for(const v of corpus.verses){for(const w of T.words(v.ar)){mots.push(os(w));verset.push(v.i)}debut.push(mots.length)}
    const n=mots.length,h=new Uint32Array(n),ordre=new Uint32Array(n);
    for(let i=0;i<n;i++){h[i]=i+1<n?empreinte(mots[i],mots[i+1]):0;ordre[i]=i}
    ordre.sort((a,b)=>h[a]-h[b]||a-b);
    return I={mots,verset,debut,h,ordre,tri:Uint32Array.from(ordre,i=>h[i])};
  }
  function places(a,b){
    const {tri,ordre,mots}=index(),x=empreinte(a,b);let lo=0,hi=tri.length;
    while(lo<hi){const m=(lo+hi)>>1;if(tri[m]<x)lo=m+1;else hi=m}
    const out=[];for(;lo<tri.length&&tri[lo]===x;lo++){const p=ordre[lo];if(mots[p]===a&&mots[p+1]===b)out.push(p)}return out;
  }
  /* Les endroits où ces mots se suivent, dans l'ordre et presque sans trou. */
  function chercher(texte,limite=6){
    const {mots,verset,debut}=index(),q=T.words(texte).map(os);if(q.length<2)return [];
    const vote=new Map();
    for(let i=0;i+1<q.length;i++){const l=places(q[i],q[i+1]);if(l.length>400)continue;for(const p of l){const d=p-i;vote.set(d,(vote.get(d)||0)+1/(1+Math.log2(l.length)*.35))}}
    const tas=[...vote].sort((a,b)=>b[1]-a[1]).slice(0,40),vus=new Set(),out=[];
    for(const [d] of tas){
      let a=Math.max(0,d-2),b=Math.min(mots.length,d+q.length+3);const c=commun(q,mots.slice(a,b));if(!c.paires.length)continue;
      const p0=a+c.paires[0][1],p1=a+c.paires.at(-1)[1],cle=p0>>2;if(vus.has(cle)||vus.has(cle-1)||vus.has(cle+1))continue;vus.add(cle);
      const poids=c.paires.reduce((t,[i])=>t+Math.min(4,q[i].length),0)/q.reduce((t,w)=>t+Math.min(4,w.length),0);
      out.push({score:poids*(c.paires.length/(p1-p0+1))**.5,mots:c.paires.length,v:verset[p0],m:p0-debut[verset[p0]-1],fin:verset[p1],mfin:p1-debut[verset[p1]-1]});
    }
    return out.sort((x,y)=>y.score-x.score).slice(0,limite);
  }
  /* Une seule place possible : assez de mots, et nettement devant la suivante. */
  function certain(texte){
    const r=chercher(texte);if(!r.length)return null;const [a,b]=r;
    return a.mots>=4&&a.score>=.72&&(!b||a.score-b.score>=.12)?a:null;
  }
  function jumeaux(cle,limite=4){
    const {mots,verset,debut}=index(),v=corpus.byKey(cle);if(!v)return [];
    const M=i=>mots.slice(debut[i-1],debut[i]),moi=M(v.i),vote=new Map(),rare=new Map();if(moi.length<4)return [];
    for(let i=0;i+1<moi.length;i++){const l=places(moi[i],moi[i+1]);if(l.length>250)continue;for(const p of l){const w=verset[p];if(w!==v.i&&verset[p+1]===w){vote.set(w,(vote.get(w)||0)+1);rare.set(w,(rare.get(w)||0)+1/Math.max(1,l.length-1))}}}
    const out=[];
    for(const [w] of [...vote].filter(x=>x[1]>=3||rare.get(x[0])>=1.5).sort((a,b)=>b[1]-a[1]).slice(0,30)){
      const lui=M(w),c=commun(moi,lui),n=c.paires.length;let suite=0,run=0,pi=-9,pj=-9;for(const [i,j] of c.paires){run=i===pi+1&&j===pj+1?run+1:1;pi=i;pj=j;suite=Math.max(suite,run)}
      /* Une même tournure, rare dans le Coran, suffit : « ولا تقتلوا أولادكم » en 6:151 et 17:31. */
      const part=n/Math.min(moi.length,lui.length),serre=c.paires.length?n/Math.max(c.paires.at(-1)[0]-c.paires[0][0]+1,c.paires.at(-1)[1]-c.paires[0][1]+1):0;
      if(n<4||!(suite>=5&&part>=.4||part>=.7&&suite>=3||n>=5&&serre>=.7&&rare.get(w)>=1.5))continue;
      out.push({cle:corpus.byId(w).key,commun:n,suite,part,pareil:n===moi.length&&n===lui.length});
    }
    return out.sort((a,b)=>b.commun*b.part-a.commun*a.part).slice(0,limite);
  }
  /* Plus longue suite de mots communs : paires [i, j]. */
  function commun(a,b){
    const n=a.length,m=b.length,d=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)d[i][j]=a[i]===b[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1]);
    const paires=[];let i=0,j=0;while(i<n&&j<m){if(a[i]===b[j]){paires.push([i,j]);i++;j++}else if(d[i+1][j]>=d[i][j+1])i++;else j++}
    return {paires};
  }
  /* Deux versets côte à côte : pour chacun, les mots qui ne sont pas dans l'autre. */
  function differences(a,b){const x=T.words(a).map(os),y=T.words(b).map(os),c=commun(x,y).paires,A=new Set(c.map(p=>p[0])),B=new Set(c.map(p=>p[1]));return [x.map((_,i)=>i).filter(i=>!A.has(i)),y.map((_,i)=>i).filter(i=>!B.has(i))]}
  return {chercher,certain,jumeaux,differences,commun,index};
}
return {ouvrir,os};
})();
if(typeof module!=='undefined')module.exports=Reperage;
