/* Workshop records in their own IndexedDB. A write states the revision it replaces;
   each record carries a version vector so two devices can be reconciled without silent loss. */
const AtStore=(()=>{
  'use strict';
  const NAME='turath-ateliers-v1',CHUNK=256*1024;
  let db=null,device=null;
  function connect(){
    if(db)return Promise.resolve(db);
    return new Promise((ok,fail)=>{
      const req=indexedDB.open(NAME,1);
      req.onupgradeneeded=()=>{
        const d=req.result;
        d.createObjectStore('records',{keyPath:['kind','id']}).createIndex('kind','kind');
        d.createObjectStore('blobs');
        d.createObjectStore('meta');
      };
      req.onerror=()=>fail(Error('Base des ateliers indisponible.'));
      req.onblocked=()=>fail(Error('Base des ateliers ouverte dans une autre fenêtre.'));
      req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=null};ok(db)};
    });
  }
  async function tx(stores,mode,fn){
    const d=await connect();
    return new Promise((ok,fail)=>{
      const t=d.transaction(stores,mode),box={};
      let reason='';
      t.oncomplete=()=>ok(box.value);
      t.onabort=()=>fail(Error(reason||(t.error?.name==='QuotaExceededError'?'Espace insuffisant. Rien n’a été enregistré.':'Opération annulée. Rien n’a été enregistré.')));
      try{fn(n=>t.objectStore(n),box,msg=>{reason=msg;t.abort()})}catch(err){reason=err.message;t.abort()}
    });
  }
  async function deviceId(){
    if(device)return device;
    device=await tx(['meta'],'readwrite',(s,box)=>{
      const r=s('meta').get('device');
      r.onsuccess=()=>{
        if(r.result){box.value=r.result;return}
        box.value='d'+crypto.randomUUID().replace(/-/g,'').slice(0,12);
        s('meta').put(box.value,'device');
      };
    });
    return device;
  }
  const list=kind=>tx(['records'],'readonly',(s,box)=>{const r=s('records').index('kind').getAll(kind);r.onsuccess=()=>{box.value=r.result.sort((a,b)=>b.at-a.at)}});
  const get=(kind,id)=>tx(['records'],'readonly',(s,box)=>{const r=s('records').get([kind,id]);r.onsuccess=()=>{box.value=r.result||null}});
  async function save(kind,data,{id=null,rev=0,title=''}={}){
    const me=await deviceId();
    const key=id||crypto.randomUUID();
    return tx(['records'],'readwrite',(s,box,abort)=>{
      const r=s('records').get([kind,key]);
      r.onsuccess=()=>{
        const old=r.result;
        if((old?.rev||0)!==rev)return abort('Cette fiche a changé entre-temps. Recharge-la avant d’enregistrer.');
        const vv={...(old?.vv||{})};vv[me]=(vv[me]||0)+1;
        const rec={kind,id:key,rev:rev+1,at:Date.now(),by:me,vv,title:String(title||old?.title||'').slice(0,200),data};
        s('records').put(rec);box.value=rec;
      };
    });
  }
  function remove(kind,id,rev){
    return tx(['records'],'readwrite',(s,box,abort)=>{
      const r=s('records').get([kind,id]);
      r.onsuccess=()=>{
        if(!r.result)return;
        if(rev!==undefined&&r.result.rev!==rev)return abort('Cette fiche a changé. Recharge-la.');
        s('records').delete([kind,id]);box.value=true;
      };
    });
  }
  const meta=(key,value)=>value===undefined?
    tx(['meta'],'readonly',(s,box)=>{const r=s('meta').get(key);r.onsuccess=()=>{box.value=r.result}}):
    tx(['meta'],'readwrite',s=>{s('meta').put(value,key)});
  // Binary content split in chunks, verified by SHA-256 on every read.
  async function putBlob(id,buffer,type=''){
    const digest=await AtKit.sha256(buffer);
    return tx(['blobs','records'],'readwrite',(s,box)=>{
      const b=s('blobs');
      b.delete(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));
      let n=0;
      for(let at=0;at<buffer.byteLength;at+=CHUNK)b.put(buffer.slice(at,at+CHUNK),[id,n++]);
      const rec={kind:'blob',id,rev:1,at:Date.now(),by:device||'',vv:{},title:'',data:{size:buffer.byteLength,type,digest,chunks:n}};
      s('records').put(rec);box.value=rec.data;
    });
  }
  async function getBlob(id){
    const got=await tx(['blobs','records'],'readonly',(s,box)=>{
      const m=s('records').get(['blob',id]);
      m.onsuccess=()=>{
        if(!m.result){box.value=null;return}
        const r=s('blobs').getAll(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));
        r.onsuccess=()=>{box.value={meta:m.result.data,parts:r.result}};
      };
    });
    if(!got)return null;
    const blob=new Blob(got.parts,{type:got.meta.type});
    const buf=await blob.arrayBuffer();
    if(buf.byteLength!==got.meta.size||await AtKit.sha256(buf)!==got.meta.digest)throw Error('Fichier local incomplet ou altéré. Réimporte l’original.');
    return {buffer:buf,type:got.meta.type,digest:got.meta.digest};
  }
  const removeBlob=id=>tx(['blobs','records'],'readwrite',s=>{s('blobs').delete(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));s('records').delete(['blob',id])});
  // Long recordings stay one Blob, read from disk when played, never copied. Their fingerprint is the
  // SHA-256 of the SHA-256 of each 8 MiB slice, so checking hours of sound never needs it all in memory.
  const SLICE=8*1024*1024;
  async function slices(blob,tick){
    const out=[];
    for(let at=0;at<blob.size;at+=SLICE){out.push(await AtKit.sha256(await blob.slice(at,at+SLICE).arrayBuffer()));tick?.(Math.min(at+SLICE,blob.size),blob.size)}
    return out;
  }
  async function putMedia(id,blob,{name='',tick=null}={}){
    const list=await slices(blob,tick);
    const data={size:blob.size,type:blob.type||'',digest:await AtKit.sha256(list.join('')),chunks:1,media:true,slice:SLICE,slices:list,name:String(name).slice(0,200)};
    return tx(['blobs','records'],'readwrite',(s,box)=>{
      s('blobs').delete(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));
      s('blobs').put(blob,[id,0]);
      s('records').put({kind:'blob',id,rev:1,at:Date.now(),by:device||'',vv:{},title:'',data});box.value=data;
    });
  }
  async function getMedia(id){
    return tx(['blobs','records'],'readonly',(s,box)=>{
      const m=s('records').get(['blob',id]);
      m.onsuccess=()=>{
        if(!m.result?.data?.media){box.value=null;return}
        const r=s('blobs').get([id,0]);
        r.onsuccess=()=>{box.value=r.result instanceof Blob?{blob:r.result,meta:m.result.data}:null};
      };
    });
  }
  // Integrity of any workshop file, media included, slice by slice.
  async function checkBlob(id,tick){
    const meta=await get('blob',id);
    if(!meta)throw Error('Fichier absent.');
    if(!meta.data.media){await getBlob(id);return true}
    const got=await getMedia(id);
    if(!got||got.blob.size!==meta.data.size)throw Error('Enregistrement absent ou tronqué. Réimporte le fichier d’origine.');
    const list=await slices(got.blob,tick);
    const bad=list.findIndex((h,i)=>h!==meta.data.slices[i]);
    if(bad>=0||await AtKit.sha256(list.join(''))!==meta.data.digest)throw Error('Enregistrement altéré vers '+Math.round(Math.max(0,bad)*SLICE/1048576)+' Mio. Réimporte le fichier d’origine.');
    return true;
  }
  // Whole store, for backup, reconciliation and integrity checks.
  const everything=()=>tx(['records'],'readonly',(s,box)=>{const r=s('records').getAll();r.onsuccess=()=>{box.value=r.result.filter(x=>x.kind!=='blob')}});
  // Apply reconciled records in one transaction. Each must still match the revision it was based on.
  function apply(changes){
    return tx(['records'],'readwrite',(s,box,abort)=>{
      let done=0;
      for(const c of changes){
        const r=s('records').get([c.record.kind,c.record.id]);
        r.onsuccess=()=>{
          const cur=r.result;
          if(c.expect!==undefined&&(cur?.rev||0)!==c.expect)return abort('Une fiche a changé pendant la fusion. Recommence.');
          s('records').put(c.record);done++;box.value=done;
        };
      }
    });
  }
  return {connect,deviceId,list,get,save,remove,meta,putBlob,getBlob,removeBlob,putMedia,getMedia,checkBlob,everything,apply};
})();
