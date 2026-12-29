/* Dollu : ce qui reste sur l'appareil. Les Dollu et les répartitions d'un côté, les pages de leurs textes de l'autre. */
const DolluMagasin=(C=>{
'use strict';
let base;
const ouvrir=()=>base||(base=new Promise((ok,non)=>{
 const r=indexedDB.open('turath-dollu-1',1);
 r.onupgradeneeded=()=>{const b=r.result;b.createObjectStore('dollus',{keyPath:'id'});b.createObjectStore('salles',{keyPath:'id'});b.createObjectStore('pages');b.createObjectStore('reglages')};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>{base=null;non(Error('Le stockage de cet appareil est indisponible.'))}
}));
const fait=r=>new Promise((ok,non)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
async function agir(noms,mode,f){
 const t=(await ouvrir()).transaction(noms,mode),fin=new Promise((ok,non)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>non(t.error?.name==='QuotaExceededError'?Error('Il n’y a plus assez de place sur cet appareil.'):t.error||Error('Enregistrement impossible.'))});
 const r=await f(...noms.map(n=>t.objectStore(n)));await fin;return r
}
const tous=n=>async()=>(await agir([n],'readonly',s=>fait(s.getAll()))).sort((a,b)=>(b.maj||0)-(a.maj||0));
const un=n=>id=>agir([n],'readonly',s=>fait(s.get(id)));
const poser=n=>x=>agir([n],'readwrite',s=>fait(s.put({...x,maj:Date.now()})));
const dollus=tous('dollus'),dollu=un('dollus'),salles=tous('salles'),salle=un('salles'),sauver=poser('dollus'),sauverSalle=poser('salles');
const page=(texte,n)=>agir(['pages'],'readonly',s=>fait(s.get(texte+':'+n)));
const poserPage=(texte,n,v)=>agir(['pages'],'readwrite',s=>fait(s.put(v,texte+':'+n)));
/* Les pages d'un texte ne s'effacent que si plus aucun Dollu ni aucune répartition ne s'en sert. */
async function menage(ids){
 const pris=new Set([...(await dollus()).flatMap(d=>d.textes.map(t=>t.id)),...(await salles()).flatMap(s=>s.textes.map(t=>t.id))]);
 const l=ids.filter(id=>!pris.has(id));
 if(l.length)await agir(['pages'],'readwrite',s=>Promise.all(l.map(id=>fait(s.delete(IDBKeyRange.bound(id+':',id+':\uffff'))))));
}
async function oter(nom,id){
 const x=await un(nom)(id);if(!x)return;
 await agir([nom],'readwrite',s=>fait(s.delete(id)));await menage(x.textes.map(t=>t.id));
}
const reglage=async(k,defaut)=>{const v=await agir(['reglages'],'readonly',s=>fait(s.get(k)));return v===undefined?defaut:v};
const regler=(k,v)=>agir(['reglages'],'readwrite',s=>fait(s.put(v,k)));
/* Le jeton de cet appareil : il dit au serveur quelles parts sont les siennes, rien d'autre. */
async function appareil(){let d=await reglage('dev');if(!C.jeton(d)){d=C.secret();await regler('dev',d)}return d}
/* La sauvegarde en un seul fichier garde les Dollu et leur planning, pas les pages ni les partages en cours. */
const garde={
 lire:async()=>({dollus:(await dollus()).map(d=>({...d,partage:null}))}),
 dire:d=>{const n=d?.dollus?.length||0;return n?n+' Dollu sans '+(n>1?'leurs':'ses')+' pages':''},
 async rendre(d){for(const x of d?.dollus||[]){const v=C.verifier(x);if(v&&!(await dollu(v.id)))await sauver({...v,partage:null,vide:true})}}
};
return{dollus,dollu,sauver,salles,salle,sauverSalle,oter,menage,page,poserPage,reglage,regler,appareil,garde}
})(DolluCoeur);
