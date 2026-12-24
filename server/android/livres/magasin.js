/* Mes livres : rangement sur l'appareil. Les fiches se lisent vite ; les textes et les fichiers, seulement à l'ouverture. */
const LivresMagasin=(()=>{
  'use strict';
  const BASE='turath-livres-1',MORCEAU=2*1024*1024;
  let base=null;
  const attendre=r=>new Promise((ok,non)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
  async function ouvrir(){
    if(base)return base;
    base=await new Promise((ok,non)=>{
      let r;try{r=indexedDB.open(BASE,1)}catch(err){return non(err)}
      r.onupgradeneeded=()=>{r.result.createObjectStore('fiches',{keyPath:'id'});r.result.createObjectStore('textes');r.result.createObjectStore('fichiers')};
      r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>non(r.error||Error('occupé'));
    }).catch(()=>{throw Error('Cet appareil refuse de garder des livres. Libère de la place, puis rouvre TURÂTH.')});
    base.onversionchange=()=>{base.close();base=null};
    return base;
  }
  async function transaction(noms,mode,faire){
    const d=await ouvrir();
    return new Promise((ok,non)=>{
      const t=d.transaction(noms,mode);let rendu;
      t.oncomplete=()=>ok(rendu?.result);
      t.onabort=t.onerror=()=>non(Error(t.error?.name==='QuotaExceededError'?'Il n’y a plus assez de place sur cet appareil. Rien n’a été changé.':'L’enregistrement a échoué. Rien n’a été changé.'));
      rendu=faire(n=>t.objectStore(n));
    });
  }
  const fiches=()=>transaction(['fiches'],'readonly',s=>s('fiches').getAll());
  const texte=id=>transaction(['textes'],'readonly',s=>s('textes').get(id));
  const garder=f=>transaction(['fiches'],'readwrite',s=>s('fiches').put(f));
  const bornes=(id,quoi)=>quoi?IDBKeyRange.bound([id,quoi],[id,quoi,[]]):IDBKeyRange.bound([id],[id,[]]);
  /* fichiers : {quoi:[{octets,type}]} ; chacun est découpé, et tout s'écrit d'un bloc ou pas du tout. */
  function ajouter(fiche,passages,fichiers={}){
    return transaction(['fiches','textes','fichiers'],'readwrite',s=>{
      s('fiches').put(fiche);
      if(passages)s('textes').put(passages,fiche.id);
      for(const [quoi,l] of Object.entries(fichiers)){
        s('fichiers').delete(bornes(fiche.id,quoi));
        l.forEach(({octets,type},n)=>{for(let k=0,p=0;p<octets.byteLength||!p;k++,p+=MORCEAU)s('fichiers').put({type,octets:octets.slice(p,p+MORCEAU)},[fiche.id,quoi,n,k])});
      }
    });
  }
  async function fichier(id,quoi,n=0){
    const l=await transaction(['fichiers'],'readonly',s=>s('fichiers').getAll(IDBKeyRange.bound([id,quoi,n],[id,quoi,n,[]])));
    return l.length?new Blob(l.map(x=>x.octets),{type:l[0].type}):null;
  }
  const oter=(f,quoi)=>transaction(['fiches','fichiers'],'readwrite',s=>{s('fiches').put(f);s('fichiers').delete(bornes(f.id,quoi))});
  const supprimer=id=>transaction(['fiches','textes','fichiers'],'readwrite',s=>{s('fiches').delete(id);s('textes').delete(id);s('fichiers').delete(bornes(id))});
  /* Une ancienne base, ouverte en lecture seulement si elle existe : on ne la crée pas, et on ne l'efface jamais. */
  function ancienne(nom){
    return new Promise(ok=>{
      let r;try{r=indexedDB.open(nom)}catch{return ok(null)}
      r.onupgradeneeded=()=>r.transaction.abort();
      r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ok(null);
    });
  }
  return {fiches,texte,garder,ajouter,fichier,oter,supprimer,ancienne,attendre};
})();
