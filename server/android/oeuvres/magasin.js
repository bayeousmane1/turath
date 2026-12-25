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
/* Les voix reçues rejoignent celles d'ici. Pour un même son, les repères les plus complets l'emportent quand ils contiennent les autres ;
   deux calages différents restent côte à côte : rien de ce qui a été calé n'est remplacé en silence. */
const contient=(a,b)=>{const l=new Set(a.map(String));return b.every(r=>l.has(String(r)))};
/* La marque d'un calage déjà reçu pour un son : le même fichier rouvert n'apporte rien, même si l'on a depuis déplacé ou retiré des repères. */
const marque=p=>{let h=2166136261;for(const c of String(p.reperes))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return p.sha256.slice(0,12)+p.reperes.length+'-'+h.toString(36)};
function voix(ici,recues,recu,deja){
 const l=ici.map(p=>({...p}));
 for(const p of recues){
 if(deja.has(marque(p))&&l.some(t=>t.sha256===p.sha256))continue;
 const vide=recu&&!p.reperes.length&&p.nom.includes(' · à caler');  // l'outil la rend sans repère, exprès : elle se range à côté de la voix déjà calée
 if(l.some(t=>t.sha256===p.sha256&&contient(t.reperes,p.reperes)&&!(vide&&t.reperes.length)))continue;
 const t=l.find(t=>t.id===p.id),meme=t?.sha256===p.sha256;
 if(meme&&contient(p.reperes,t.reperes)){t.reperes=p.reperes;if(p.onde)t.onde=p.onde;continue}
 if(meme&&!recu||l.length>=16)continue;
 let k=1,id=p.id;while(l.some(t=>t.id===id))id=p.id.slice(0,76)+'-'+ ++k;
 l.push(k>1?{...p,id,nom:p.nom.slice(0,225)+' (reçue)'}:p)
 }
 return l
}
function reunir(a,x,recu){
 const b=neuf(x.f),n=x.f.vers.length-1,ok=i=>C.entier(i,0,n);
 if(a&&JSON.stringify(a.f.vers)!==JSON.stringify(x.f.vers))throw Error('Une autre version porte déjà ce nom. Ton texte est conservé.');
 const deja=new Set([...(a?.recus||[]),...(!recu&&x.recus||[])]);
 if(a)b.f={...a.f,pistes:voix(a.f.pistes,x.f.pistes,recu,new Set(a.recus))};
 if(recu)for(const p of x.f.pistes)deja.add(marque(p));
 if(deja.size)b.recus=[...deja].slice(-200);
 for(const d of [x,a].filter(Boolean)){
 for(const [k,v] of Object.entries(d.notes||{}))if(ok(+k)&&String(+k)===k&&typeof v==='string'&&v.length<=5000)b.notes[k]=v;
 for(const i of d.favoris||[])if(ok(i)&&!b.favoris.includes(i))b.favoris.push(i);
 for(const p of b.f.pistes)if(C.entier(d.positions?.[p.id],0,p.duree))b.positions[p.id]=d.positions[p.id];
 if(b.f.pistes.some(p=>p.id===d.voix))b.voix=d.voix;
 if(ok(d.place))b.place=d.place;
 if(Number.isSafeInteger(d.ouvert))b.ouvert=d.ouvert;
 if(d.garde===true)b.garde=true;
 }
 for(const p of b.f.pistes){const d=a?.f.pistes.some(q=>q.id===p.id)?a:x,ms=d.verifie?.[p.id];if(C.entier(ms,0,p.duree))b.verifie={...b.verifie,[p.id]:ms}}  // la place de la vérification à l'oreille
 C.verifier(b.f);return b
}
const garde={lire:async()=>({oeuvres:await liste()}),dire:d=>(d?.oeuvres?.length||0)+' œuvre(s) sans les sons',async rendre(d){for(const x of d?.oeuvres||[]){C.verifier(x.f);await sauver(reunir(await fiche(x.f.id),x))}}};
return {agir,liste,fiche,sauver,neuf,son,ajouter,reunir,garde}
})();
if(typeof module==='object')module.exports=OeuvresMagasin;
