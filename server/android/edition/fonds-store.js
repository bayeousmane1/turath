/* Separate private collections in IndexedDB. A batch or a revision commits in full. */
const FondsStore=(()=>{
  let db;
  async function connect(){
    if(db)return db;
    return new Promise((ok,fail)=>{
      const req=indexedDB.open('turath-fonds-v1',1);
      req.onupgradeneeded=()=>{
        const d=req.result;
        d.createObjectStore('books',{keyPath:'id'}).createIndex('identity','key',{unique:true});
        d.createObjectStore('versions',{keyPath:['id','rev']});
        d.createObjectStore('events',{keyPath:['id','seq']});
        d.createObjectStore('originals');
        d.createObjectStore('reading');
        d.createObjectStore('templates');
      };
      req.onerror=()=>fail(req.error);
      req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=null};ok(db)};
    });
  }
  async function tx(keys,mode,apply){
    const d=await connect();
    return new Promise((ok,fail)=>{
      const tr=d.transaction(keys,mode);
      const store=k=>tr.objectStore(k);
      let result,reason;
      tr.oncomplete=()=>ok(result?.result);
      tr.onabort=()=>fail(Error(reason||({QuotaExceededError:'Espace insuffisant. Aucune modification enregistrée.',ConstraintError:'Cette édition existe déjà. Recharge le fonds.'}[tr.error?.name]||'Écriture annulée. Vérifie le stockage.')));
      try{result=apply(store,msg=>{reason=msg;tr.abort()})}catch(err){reason=err.message;tr.abort()}
    });
  }
  const get=(name,key)=>tx([name],'readonly',s=>s(name).get(key));
  const all=(name,id)=>tx([name],'readonly',s=>s(name).getAll(id?IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]):undefined));
  const put=(name,key,value)=>tx([name],'readwrite',s=>s(name).put(value,key));
  const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
  function event({id,seq,at,rev,status,who,why}){return {id,seq,at,rev,status,who,why}}
  const tables=['books','versions','events','originals','reading'];
  function importBatch(pairs){
    if(!pairs.length)throw Error('Sélectionne une œuvre.');
    return tx(tables,'readwrite',s=>{
      for(const {book,version,original} of pairs){
        s('books').add(book);
        s('versions').add(version);
        s('events').add(event(book));
        if(original)s('originals').add(original,book.id);
      }
    });
  }
  function change(before,after,version){
    return tx(tables,'readwrite',(s,abort)=>{
      const req=s('books').get(before.id);
      req.onsuccess=()=>{
        if(req.result?.seq!==before.seq)return abort('Cette fiche a changé. Recharge-la.');
        if(!after){
          for(const k of ['books','originals'])s(k).delete(before.id);
          for(const k of ['versions','events','reading'])s(k).delete(range(before.id));
          return;
        }
        s('books').put(after);
        s('events').add(event(after));
        if(version)s('versions').add(version);
      };
    });
  }
  const forget=key=>tx(['templates'],'readwrite',s=>s('templates').delete(key));
  return {get,all,put,importBatch,change,forget};
})();
