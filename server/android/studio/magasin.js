/* Studio de répétition : ce qui reste sur l'appareil. Les projets d'un côté, leurs fichiers (pages, sons) de l'autre. */
const StudioMagasin=(C=>{
'use strict';
let base;
const ouvrir=()=>base||(base=new Promise((ok,non)=>{
 const r=indexedDB.open('turath-studio-1',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('projets',{keyPath:'id'});r.result.createObjectStore('fichiers')};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>{base=null;non(Error('Le stockage de cet appareil est indisponible.'))}
}));
const fait=r=>new Promise((ok,non)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
async function agir(noms,mode,f){
 const t=(await ouvrir()).transaction(noms,mode),fin=new Promise((ok,non)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>non(t.error?.name==='QuotaExceededError'?Error('Il n’y a plus assez de place sur cet appareil.'):t.error||Error('Enregistrement impossible.'))});
 const r=await f(...noms.map(n=>t.objectStore(n)));await fin;return r
}
const liste=async()=>(await agir(['projets'],'readonly',p=>fait(p.getAll()))).sort((a,b)=>b.ouvert-a.ouvert);
const lire=id=>agir(['projets'],'readonly',p=>fait(p.get(id)));
const sauver=p=>agir(['projets'],'readwrite',s=>fait(s.put(p)));
/* Un fichier entre : il reçoit son nom d'appareil et sa fiche (nom d'origine, type, taille). */
async function poser(blob,nom){
 const f={id:C.cle(),nom:C.texte(nom,90),type:C.texte(blob.type,48),octets:blob.size};
 await agir(['fichiers'],'readwrite',s=>fait(s.put(blob,f.id)));return f
}
const fichier=id=>agir(['fichiers'],'readonly',s=>fait(s.get(id)));
const presents=async ids=>{const r=new Set();await agir(['fichiers'],'readonly',async s=>{for(const id of ids)if(await fait(s.count(id)))r.add(id)});return r};
const oter=ids=>ids.length?agir(['fichiers'],'readwrite',s=>Promise.all(ids.map(id=>fait(s.delete(id))))):null;
async function supprimer(id){
 const p=await lire(id);if(!p)return;
 await agir(['projets','fichiers'],'readwrite',(s,f)=>Promise.all([fait(s.delete(id)),...C.fichiers(p).map(x=>fait(f.delete(x.id)))]))
}
/* Une copie pour repartir de zéro sur la même qaṣîda : pages, référence et zones ; ni essais ni retours. */
async function dupliquer(id){
 const p=await lire(id);if(!p)return null;
 const n={...structuredClone(p),id:C.cle(),titre:C.texte(p.titre+' (copie)',90),cree:Date.now(),ouvert:Date.now(),essais:[],retours:[]};
 const copie=async f=>{const b=f&&await fichier(f.id);return b?{...f,...await poser(b,f.nom)}:f};
 n.feuilles=[];for(const f of p.feuilles)n.feuilles.push(await copie(f));
 n.audio=await copie(p.audio);
 await sauver(n);return n
}
/* La sauvegarde en un seul fichier garde le travail (zones, coupes, notes, états), pas les sons ni les pages. */
const garde={
 lire:async()=>({projets:await liste()}),
 dire:d=>{const n=d?.projets?.length||0;return n?n+(n>1?' répétitions':' répétition')+' sans les sons ni les pages':''},
 async rendre(d){for(const x of d?.projets||[])await sauver(C.verifier(x))}
};
return {liste,lire,sauver,poser,fichier,presents,oter,supprimer,dupliquer,garde}
})(StudioCoeur);
