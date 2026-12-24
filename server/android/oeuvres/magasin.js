const OeuvresMagasin=(()=>{
const C=typeof module==='object'?require('./coeur.js'):OeuvresCoeur;
let ouverture;
function base(){
 return ouverture??=new Promise((ok,non)=>{
 const r=indexedDB.open('turath-oeuvres-1',1);
 r.onupgradeneeded=()=>['textes','sons','partiels'].forEach(n=>r.result.createObjectStore(n));
 r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)
 })
}
async function agir(n,op,...args){
 const db=await base();
 return new Promise((ok,non)=>{
 const t=db.transaction(n,op.startsWith('get')?'readonly':'readwrite'),r=t.objectStore(n)[op](...args);
 t.oncomplete=()=>ok(r.result);t.onabort=()=>non(t.error)
 })
}
const liste=()=>agir('textes','getAll'),fiche=id=>agir('textes','get',id),sauver=x=>agir('textes','put',x,x.f.id);
const son=p=>agir('sons','get',p.sha256),ajouter=async(p,b)=>agir('sons','put',await C.controler(p,b),p.sha256);
const neuf=f=>({f:C.verifier(f),notes:{},favoris:[],positions:{},voix:'',ouvert:0,place:0});
function reunir(a,x){
 const b=neuf(x.f),n=x.f.vers.length-1,ok=i=>C.entier(i,0,n);
 if(a&&JSON.stringify(a.f.vers)!==JSON.stringify(x.f.vers))throw Error('Une autre version porte déjà ce nom. Ton texte est conservé.');
 for(const d of [x,a].filter(Boolean)){
 if(d!==x)b.f=d.f;
 for(const [k,v] of Object.entries(d.notes||{}))if(ok(+k)&&String(+k)===k&&typeof v==='string'&&v.length<=5000)b.notes[k]=v;
 for(const i of d.favoris||[])if(ok(i)&&!b.favoris.includes(i))b.favoris.push(i);
 for(const p of d.f.pistes){
 if(!b.f.pistes.some(t=>t.id===p.id))b.f.pistes.push(p);
 if(C.entier(d.positions?.[p.id],0,p.duree))b.positions[p.id]=d.positions[p.id]
 }
 if(d.f.pistes.some(p=>p.id===d.voix))b.voix=d.voix;
 if(ok(d.place))b.place=d.place;
 if(Number.isSafeInteger(d.ouvert))b.ouvert=d.ouvert;
 if(d.garde===true)b.garde=true;
 }
 C.verifier(b.f);return b
}
const garde={lire:async()=>({oeuvres:await liste()}),dire:d=>(d?.oeuvres?.length||0)+' œuvre(s) sans les sons',async rendre(d){for(const x of d?.oeuvres||[]){C.verifier(x.f);await sauver(reunir(await fiche(x.f.id),x))}}};
return {agir,liste,fiche,sauver,neuf,son,ajouter,reunir,garde}
})();
if(typeof module==='object')module.exports=OeuvresMagasin;
