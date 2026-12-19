/* Separate private collections in IndexedDB. A batch or a revision commits in full. */
const FondsStore=(()=>{
  let db;
  async function connect(){
    if(db)return db;
    return new Promise((ok,fail)=>{
      const req=indexedDB.open('turath-fonds-v1',4);
      req.onupgradeneeded=ev=>{
        const d=req.result;
        if(ev.oldVersion<4)d.createObjectStore('binary');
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
      tr.onabort=()=>fail(Error(reason||({QuotaExceededError:'Espace insuffisant. Aucune modification enregistrée.',ConstraintError:'Cette édition existe déjà. Recharge le fonds.'}[tr.error?.name]||'Opération annulée · '+(tr.error?.name||'stockage indisponible')+'. Aucun changement enregistré.')));
      try{result=apply(store,msg=>{reason=msg;tr.abort()})}catch(err){reason=err.message;tr.abort()}
    });
  }
  const raw=(name,key)=>tx([name],'readonly',s=>s(name).get(key));
  const blockSize=48*1024;
  const binaryRange=(id,rev)=>IDBKeyRange.bound([id,rev,0],[id,rev,Number.MAX_SAFE_INTEGER]);
  // The Android picker can hand us a temporary content URI. Keep only copied
  // bytes in IndexedDB. No File, object URL, or picker-backed Blob survives.
  async function encode(media,rev){
    const buffers=[],stored={sum:media.sum,storageRev:rev,tracks:[],folios:[]};
    for(const key of ['tracks','folios'])for(const {blob,...info} of media[key]){
      const data=await blob.arrayBuffer();
      if(await FondsCore.digest(data)!==info.digest)throw Error('Fichier modifié. Choisis à nouveau ce média.');
      buffers.push(data);
      stored[key].push({...info,bytes:data.byteLength,type:blob.type});
    }
    return {buffers,stored};
  }
  function writeMedia(s,key,parts,serial){
    const binary=s('binary');
    binary.delete(binaryRange(...key));
    let i=0;
    for(const data of parts.buffers)for(let start=0;start<data.byteLength;start+=blockSize){
      binary.add(data.slice(start,start+blockSize),[...key,i++]);
    }
    s('media').put({...parts.stored,serial},key);
  }
  async function readMedia(key){
    const data=await tx(['media','binary'],'readonly',s=>{
      const result={},r=s('media').get(key);
      r.onsuccess=()=>{
        const media=r.result;
        if(!media?.storageRev){result.result={media};return}
        const chunks=s('binary').getAll(binaryRange(key[0],media.storageRev));
        chunks.onsuccess=()=>{result.result={media,blocks:chunks.result}};
      };
      return result;
    });
    if(!data?.blocks)return data?.media;
    const {blocks,media}=data;
    let pos=0;
    for(const k of ['tracks','folios'])for(const v of media[k]){
      const end=pos+Math.ceil(v.bytes/blockSize);
      v.blob=new Blob(blocks.slice(pos,end),{type:v.type});
      if(v.blob.size!==v.bytes||await FondsCore.digest(await v.blob.arrayBuffer())!==v.digest)
        throw Error('Média local incomplet. Vérifie la copie d’origine.');
      pos=end;delete v.type;delete v.bytes;
    }
    if(pos!==blocks.length)throw Error('Stockage multimédia incohérent.');
    return media;
  }
  async function get(name,key){
    if(name==='media')return readMedia(key);
    const v=await raw(name,key);
    if(name==='originals'&&v?.bytes)return {...v,file:new Blob([v.bytes],{type:v.type})};
    return v;
  }
  const all=(name,id)=>tx([name],'readonly',s=>s(name).getAll(id?IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]):undefined));
  const put=(name,key,value)=>tx([name],'readwrite',s=>s(name).put(value,key));
  const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
  function event({id,seq,at,rev,status,who,why}){return {id,seq,at,rev,status,who,why}}
  const tables=['books','versions','events','originals','reading','media','practice','glossary','binary'];
  async function importBatch(pairs){
    if(!pairs.length)throw Error('Sélectionne une œuvre.');
    const encoded=[];
    for(const {book,version,original,media} of pairs){
      const parts=media?await encode(media,book.rev):null;
      let copy=null;
      if(original){
        const bytes=await original.file.arrayBuffer();
        if(await FondsCore.digest(bytes)!==original.digest)throw Error('Fichier source modifié avant la copie.');
        copy={name:original.name,digest:original.digest,bytes,type:original.file.type};
      }
      encoded.push({book,version,copy,parts});
    }
    return tx(tables,'readwrite',s=>{
      for(const {book,version,copy,parts} of encoded){
        s('books').add(book);
        s('versions').add(version);
        s('events').add(event(book));
        if(parts)writeMedia(s,[book.id,book.rev],parts,1);
        if(copy)s('originals').add(copy,book.id);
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
          for(const k of ['versions','events','reading','media','practice','glossary','binary'])s(k).delete(range(before.id));
          return;
        }
        s('books').put(after);
        s('events').add(event(after));
        if(version)s('versions').add(version);
      };
    });
  }
  const forget=key=>tx(['templates'],'readwrite',s=>s('templates').delete(key));
  async function storeMedia(book,media,serial){
    const parts=await encode(media,book.rev);
    return tx(['books','media','binary'],'readwrite',(s,abort)=>{
      const key=[book.id,book.rev],b=s('books').get(book.id);
      b.onsuccess=()=>{
        if(!b.result||b.result.rev!==book.rev||b.result.sum!==media.sum||b.result.status==='withdrawn')
          return abort('Cette version a changé ou a été retirée.');
        const old=s('media').get(key);
        old.onsuccess=()=>{
          if((old.result?.serial||0)!==serial)return abort('Les médias ont changé. Rouvre la fiche.');
          writeMedia(s,key,parts,serial+1);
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
  return {glossary,raw,get,all,put,importBatch,change,forget,storeMedia,recover};
})();
