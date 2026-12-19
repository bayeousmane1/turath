/* Separate private collections in IndexedDB. A batch or a revision commits in full. */
const FondsStore=(()=>{
  let db;
  async function connect(){
    if(db)return db;
    return new Promise((ok,fail)=>{
      const req=indexedDB.open('turath-fonds-v1',3);
      req.onupgradeneeded=ev=>{
        const d=req.result;
        if(ev.oldVersion<3)d.createObjectStore('glossary');
        if(ev.oldVersion<2){
          d.createObjectStore('media');
          d.createObjectStore('practice');
        }
        if(ev.oldVersion!==0)return;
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
  const tables=['books','versions','events','originals','reading','media','practice','glossary'];
  function importBatch(pairs){
    if(!pairs.length)throw Error('Sélectionne une œuvre.');
    return tx(tables,'readwrite',s=>{
      for(const {book,version,original,media} of pairs){
        s('books').add(book);
        s('versions').add(version);
        s('events').add(event(book));
        if(media)s('media').add({...media,serial:1},[book.id,book.rev]);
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
          for(const k of ['versions','events','reading','media','practice','glossary'])s(k).delete(range(before.id));
          return;
        }
        s('books').put(after);
        s('events').add(event(after));
        if(version)s('versions').add(version);
      };
    });
  }
  const forget=key=>tx(['templates'],'readwrite',s=>s('templates').delete(key));
  function storeMedia(book,media,serial){
    return tx(['books','media'],'readwrite',(s,abort)=>{
      const key=[book.id,book.rev],b=s('books').get(book.id);
      b.onsuccess=()=>{
        if(!b.result||b.result.rev!==book.rev||b.result.sum!==media.sum||b.result.status==='withdrawn')
          return abort('Cette version a changé ou a été retirée.');
        const old=s('media').get(key);
        old.onsuccess=()=>{
          if((old.result?.serial||0)!==serial)return abort('Les médias ont changé. Rouvre la fiche.');
          s('media').put({...media,serial:serial+1},key);
        };
      };
    });
  }
  function recover(book,selection,oldRev,expected,carryMedia){
    return tx(['books','reading','practice','media'],'readwrite',(s,abort)=>{
      const key=[book.id,book.rev],src=[book.id,oldRev];
      const b=s('books').get(book.id),r=s('reading').get(key),p=s('practice').get(key);
      const old=s('reading').get(src),schedule=s('practice').get(src),media=s('media').get(src),current=s('media').get(key);
      current.onsuccess=()=>{
        if(b.result?.seq!==book.seq||JSON.stringify([r.result,p.result])!==expected)
          return abort('Une fiche a changé. Recharge les repères.');
        const merged=Mentor.merge(selection,old.result,schedule.result?.records||{},r.result,p.result?.records);
        s('reading').put({...merged.reading,rev:book.rev},key);
        s('practice').put({id:book.id,rev:book.rev,records:merged.plan},key);
        if(carryMedia){
          if(!media.result||media.result.sum!==book.sum||current.result)return abort('Les médias ne correspondent plus à cette version.');
          s('media').add({...media.result,serial:1},key);
        }
      };
    });
  }
  function glossary(book,rev,entry,day){
    return tx(['books','glossary','practice'],'readwrite',(s,abort)=>{
      const key=[book.id,rev],b=s('books').get(book.id),g=s('glossary').get(key),p=s('practice').get(key);
      p.onsuccess=()=>{
        if(b.result?.seq!==book.seq||b.result.status==='withdrawn')return abort('Le dossier a changé.');
        let picks=g.result?.picks||[];
        if(day===null)picks=picks.filter(x=>x.uid!==entry.uid);
        else{
          if(rev!==book.rev||entry.i<0||entry.i>=book.count)return abort('Cette version a changé.');
          if(!picks.some(x=>x.i===entry.i&&FondsCore.norm(x.q)===FondsCore.norm(entry.q))){
            if(picks.length>=2000)return abort('Limite de 2 000 exemples pour cette édition.');
            picks.push(entry);
          }
          const records=Mentor.schedule(p.result?.records||{},entry.i,'add',day);
          s('practice').put({id:book.id,rev,records},key);
        }
        if(picks.length)s('glossary').put({id:book.id,rev,picks},key);
        else s('glossary').delete(key);
      };
    });
  }
  return {glossary,get,all,put,importBatch,change,forget,storeMedia,recover};
})();
