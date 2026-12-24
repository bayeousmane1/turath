/* Generic access to TURÂTH's own IndexedDB databases, for backup, audit, sealing and restore.
   Never creates or upgrades a database by accident: an open without version that would create one is aborted.
   A missing database is created only at the exact version this build uses, or in the isolated drill namespace. */
const PreserveDB=(()=>{
  'use strict';
  const KNOWN={'turath-fonds-v1':4,'turath-ateliers-v1':1,'turath-awrad-1':1,'turath-library':1,'turath-editorial':1,'turath-atlas':1,
    'turath-facsimiles':1,'turath-studio':1,'turath-quran-study-v1':1,'turath-quran-audio-v1':1,'turath-mushaf-1':1};
  const LABEL={'turath-fonds-v1':'Fonds privés','turath-ateliers-v1':'Ateliers du patrimoine','turath-awrad-1':'Carnet de wirds','turath-library':'Bibliothèque',
    'turath-editorial':'Suivi éditorial','turath-atlas':'Atlas','turath-facsimiles':'Fac-similés','turath-studio':'Studio','turath-quran-study-v1':'Étude du Coran',
    'turath-quran-audio-v1':'Lectures audio importées','turath-mushaf-1':'Livrets du mushaf Warsh, à retélécharger d’un appui','#localStorage':'Préférences de lecture'};
  const DRILL='turath-reprise-',BENCH='turath-capacite-essai';
  const HEAVY=new Set(['originals','binary','blobs','media','clips','files','pages','audio']);
  const label=n=>LABEL[n]||(n.startsWith(DRILL)?'Exercice : '+(LABEL[n.slice(DRILL.length)]||n.slice(DRILL.length)):n);
  const mine=n=>typeof n==='string'&&n.startsWith('turath-')&&!n.startsWith(DRILL)&&n!==BENCH;
  async function list(){
    if(typeof indexedDB==='undefined'||!indexedDB.databases)throw Error('Ce navigateur ne permet pas d’inventorier ses bases locales.');
    return (await indexedDB.databases()).filter(d=>mine(d.name)).map(d=>({name:d.name,version:d.version,label:label(d.name),known:KNOWN[d.name]===d.version}))
      .sort((a,b)=>a.name.localeCompare(b.name));
  }
  function open(name,{version=null,stores=null}={}){
    return new Promise((ok,fail)=>{
      const req=version?indexedDB.open(name,version):indexedDB.open(name);
      let refused=false;
      req.onupgradeneeded=ev=>{
        const d=req.result;
        if(!stores||ev.oldVersion!==0){refused=true;req.transaction.abort();return}
        for(const s of stores){
          const os=d.createObjectStore(s.name,{keyPath:s.keyPath??undefined,autoIncrement:!!s.autoIncrement});
          for(const i of s.indexes||[])os.createIndex(i.name,i.keyPath,{unique:!!i.unique,multiEntry:!!i.multiEntry});
        }
      };
      req.onsuccess=()=>{const d=req.result;d.onversionchange=()=>d.close();ok(d)};
      req.onerror=()=>fail(Error(refused?(stores?'La base « '+label(name)+' » existe déjà dans une autre version.':'Base absente de cet appareil : '+label(name)+'.'):'Base indisponible : '+label(name)+'.'));
      req.onblocked=()=>fail(Error('Base occupée. Ferme les autres fenêtres de TURÂTH puis recommence.'));
    });
  }
  async function using(name,fn,opts){const d=await open(name,opts);try{return await fn(d)}finally{d.close()}}
  const done=t=>new Promise((ok,fail)=>{t.oncomplete=()=>ok();t.onabort=t.onerror=()=>fail(Error(t.error?.name==='QuotaExceededError'?'Espace insuffisant. Rien n’a été écrit.':'Opération interrompue. Rien n’a été écrit.'))});
  function schema(name){
    return using(name,async d=>{
      const names=[...d.objectStoreNames];
      if(!names.length)return {name,version:d.version,stores:[]};
      const t=d.transaction(names,'readonly');
      const stores=names.map(n=>{const s=t.objectStore(n);return {name:n,keyPath:s.keyPath,autoIncrement:s.autoIncrement,
        indexes:[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}})}});
      await done(t);
      return {name,version:d.version,stores};
    });
  }
  function counts(name){
    return using(name,async d=>{
      const names=[...d.objectStoreNames],out={};
      if(!names.length)return out;
      const t=d.transaction(names,'readonly');
      for(const n of names){const r=t.objectStore(n).count();r.onsuccess=()=>{out[n]=r.result}}
      await done(t);
      return out;
    });
  }
  // Batches in short transactions: the work done between batches (hashing, sealing) is asynchronous.
  async function each(name,store,fn,{range=null,batch=HEAVY.has(store)?16:200}={}){
    return using(name,async d=>{
      let lower=null;
      for(;;){
        const t=d.transaction(store,'readonly'),s=t.objectStore(store);
        let r=range;
        if(lower!==null)r=range&&range.upper!==undefined?IDBKeyRange.bound(lower,range.upper,true,range.upperOpen):IDBKeyRange.lowerBound(lower,true);
        const k=s.getAllKeys(r,batch),v=s.getAll(r,batch);
        await done(t);
        for(let i=0;i<k.result.length;i++)await fn(k.result[i],v.result[i]);
        if(k.result.length<batch)return;
        lower=k.result[k.result.length-1];
      }
    });
  }
  async function rows(name,store,range=null){const out=[];await each(name,store,(key,value)=>{out.push({key,value})},{range});return out}
  // One transaction for every write and deletion, with an optional check run first inside it.
  function write(name,{puts=[],dels=[],guard=null}={}){
    return using(name,async d=>{
      const stores=[...new Set([...puts.map(p=>p.store),...dels.map(x=>x.store),...(guard?.stores||[])])];
      if(!stores.length)return 0;
      const t=d.transaction(stores,'readwrite');
      const finished=done(t);
      let reason='';
      const go=()=>{
        for(const x of dels)t.objectStore(x.store).delete(x.range??x.key);
        for(const p of puts){const s=t.objectStore(p.store);if(s.keyPath!==null)s.put(p.value);else s.put(p.value,p.key)}
      };
      try{
        if(guard)guard.check(n=>t.objectStore(n),msg=>{reason=msg;t.abort()},go);else go();
      }catch(err){reason=err.message;try{t.abort()}catch{}}
      try{await finished}catch(err){throw Error(reason||err.message)}
      return puts.length+dels.length;
    });
  }
  async function ensure(name,meta,{drill=false}={}){
    const existing=(await indexedDB.databases()).find(d=>d.name===name);
    if(existing)return false;
    const base=drill?name.slice(DRILL.length):name;
    if(!drill&&KNOWN[base]!==meta.version)throw Error('« '+label(name)+' » vient d’une autre version de TURÂTH : ouvre d’abord cette partie de l’application, puis recommence.');
    await using(name,async()=>{},{version:meta.version,stores:meta.stores});
    return true;
  }
  function drop(name){
    if(!name.startsWith(DRILL)&&name!==BENCH)throw Error('Suppression refusée : seule une base d’exercice peut être effacée ici.');
    return new Promise((ok,fail)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=()=>ok(true);r.onerror=()=>fail(Error('Effacement impossible.'));r.onblocked=()=>ok(false)});
  }
  // Reading preferences live in localStorage. Anything that looks like a credential is left out.
  const SECRET=/token|secret|passw|auth|session|sb-|supabase|key$/i;
  function local(){
    const out=[];
    try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&!SECRET.test(k))out.push({key:k,value:localStorage.getItem(k)})}}catch{}
    return out.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  }
  function setLocal(k,v){if(SECRET.test(k))throw Error('Clé refusée.');localStorage.setItem(k,v)}
  return {KNOWN,LABEL,DRILL,BENCH,label,list,open,schema,counts,each,rows,write,ensure,drop,local,setLocal};
})();
