/* Preservation core. Faithful encoding of local databases, bounded volumes, sealed bundles,
   signed collection packages and reconciliation of concurrent edits.
   All cryptography goes through WebCrypto: PBKDF2-SHA-256, AES-256-GCM, ECDSA P-256. No home-made cipher. */
const Preserve=(()=>{
  'use strict';
  const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
  const MiB=1024*1024,LONG=65536,VOLUME=5*MiB,SEALED_VOLUME=4*MiB,CHUNK=768*1024,ITERATIONS=600000;
  const subtle=()=>{const s=globalThis.crypto&&globalThis.crypto.subtle;if(!s)throw Error('Chiffrement indisponible sur cet appareil.');return s};
  const random=n=>globalThis.crypto.getRandomValues(new Uint8Array(n));
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function u8(x){
    if(x instanceof Uint8Array)return x;
    if(x instanceof ArrayBuffer)return new Uint8Array(x);
    if(ArrayBuffer.isView(x))return new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
    return enc.encode(String(x));
  }
  const hex=b=>Array.from(u8(b),v=>v.toString(16).padStart(2,'0')).join('');
  const sha256=async x=>hex(await subtle().digest('SHA-256',u8(x)));
  function b64(x){
    const u=u8(x);let s='';
    for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
    return btoa(s);
  }
  function unb64(s){
    if(typeof s!=='string'||s.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Données encodées invalides.');
    const t=atob(s),u=new Uint8Array(t.length);
    for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);
    return u;
  }
  function utf8len(s){
    let n=0;
    for(let i=0;i<s.length;i++){
      const c=s.charCodeAt(i);
      if(c<0x80)n++;else if(c<0x800)n+=2;else if(c>=0xd800&&c<0xdc00&&i+1<s.length){n+=4;i++}else n+=3;
    }
    return n;
  }
  const size=n=>n<1024?n+' o':n<MiB?(n/1024).toFixed(1).replace('.',',')+' Kio':(n/MiB).toFixed(1).replace('.',',')+' Mio';

  /* ---------- Faithful encoding ----------
     JSON cannot carry ArrayBuffer, Blob, Date, Map or undefined. Each becomes a tagged object; binary
     content and very long strings become parts named by their SHA-256, so identical bytes are kept once
     and an encoded record is the same on every device. */
  const VIEWS={};
  for(const n of ['Int8Array','Uint8Array','Uint8ClampedArray','Int16Array','Uint16Array','Int32Array','Uint32Array','Float32Array','Float64Array','BigInt64Array','BigUint64Array','DataView'])
    if(typeof globalThis[n]==='function')VIEWS[n]=globalThis[n];
  function put(o,k,v){if(k==='__proto__')Object.defineProperty(o,k,{value:v,enumerable:true,writable:true,configurable:true});else o[k]=v}
  async function encode(v,sink,depth=0){
    if(depth>80)throw Error('Structure trop profonde.');
    if(v===null||typeof v==='boolean')return v;
    if(typeof v==='number')return Number.isFinite(v)?(Object.is(v,-0)?{$t:'n',v:'-0'}:v):{$t:'n',v:String(v)};
    if(typeof v==='string')return v.length>LONG?{$t:'str',h:await sink(enc.encode(v),'texte')}:v;
    if(v===undefined)return {$t:'u'};
    if(typeof v==='bigint')return {$t:'bi',v:v.toString()};
    if(typeof v!=='object')throw Error('Valeur non sauvegardable ('+typeof v+').');
    if(v instanceof Date)return {$t:'d',v:Number.isNaN(v.getTime())?null:v.getTime()};
    if(v instanceof ArrayBuffer)return {$t:'ab',h:await sink(new Uint8Array(v),'binaire')};
    if(ArrayBuffer.isView(v)){
      const k=v.constructor&&v.constructor.name;
      if(!VIEWS[k])throw Error('Tableau binaire non pris en charge.');
      return {$t:'ta',k,h:await sink(new Uint8Array(v.buffer,v.byteOffset,v.byteLength),'binaire')};
    }
    if(typeof Blob!=='undefined'&&v instanceof Blob){
      const o={$t:'b',type:v.type||'',h:await sink(new Uint8Array(await v.arrayBuffer()),'fichier')};
      if(typeof File!=='undefined'&&v instanceof File){o.name=v.name;o.lm=v.lastModified}
      return o;
    }
    if(v instanceof Map){const out=[];for(const [k,x] of v)out.push([await encode(k,sink,depth+1),await encode(x,sink,depth+1)]);return {$t:'m',v:out}}
    if(v instanceof Set){const out=[];for(const x of v)out.push(await encode(x,sink,depth+1));return {$t:'s',v:out}}
    if(Array.isArray(v)){const out=new Array(v.length);for(let i=0;i<v.length;i++)out[i]=await encode(v[i],sink,depth+1);return out}
    if(v instanceof RegExp)return {$t:'re',v:v.source,f:v.flags};
    const proto=Object.getPrototypeOf(v);
    if(proto!==Object.prototype&&proto!==null)throw Error('Valeur non sauvegardable ('+((v.constructor&&v.constructor.name)||'objet')+').');
    const out={};
    for(const k of Object.keys(v))put(out,k,await encode(v[k],sink,depth+1));
    return own(out,'$t')?{$t:'o',v:out}:out;
  }
  function decode(v,part,depth=0){
    if(depth>80)throw Error('Structure trop profonde.');
    if(v===null||typeof v!=='object')return v;
    if(Array.isArray(v))return v.map(x=>decode(x,part,depth+1));
    const plain=o=>{const r={};for(const k of Object.keys(o))put(r,k,decode(o[k],part,depth+1));return r};
    if(!own(v,'$t'))return plain(v);
    const bytes=()=>{const u=part(v.h);return u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength)};
    switch(v.$t){
      case 'o':return plain(v.v);
      case 'u':return undefined;
      case 'n':return v.v==='-0'?-0:Number(v.v);
      case 'bi':return BigInt(v.v);
      case 'd':return new Date(v.v===null?NaN:v.v);
      case 'str':return dec.decode(part(v.h));
      case 'ab':return bytes();
      case 'ta':{const C=VIEWS[v.k];if(!C)throw Error('Tableau binaire inconnu.');return new C(bytes())}
      case 'b':{
        const data=part(v.h);
        return typeof File!=='undefined'&&typeof v.name==='string'?new File([data],v.name,{type:v.type||'',lastModified:v.lm}):new Blob([data],{type:v.type||''});
      }
      case 'm':return new Map(v.v.map(([k,x])=>[decode(k,part,depth+1),decode(x,part,depth+1)]));
      case 's':return new Set(v.v.map(x=>decode(x,part,depth+1)));
      case 're':return new RegExp(v.v,v.f);
      default:throw Error('Valeur inconnue dans la sauvegarde.');
    }
  }
  // In-memory sink, for bundles and tests.
  function memory(){
    const parts=new Map();
    const sink=async(bytes,kind)=>{const h=await sha256(bytes);if(!parts.has(h))parts.set(h,{h,kind,bytes:new Uint8Array(bytes)});return h};
    const part=h=>{const p=parts.get(h);if(!p)throw Error('Partie absente : '+String(h).slice(0,12));return p.bytes};
    return {sink,part,parts};
  }
  const rowHash=(key,value)=>sha256(JSON.stringify([key===undefined?null:key,value]));
  const keyId=key=>JSON.stringify(key===undefined?null:key);
  async function storeDigest(hashes){return sha256(hashes.join('\n'))}

  /* ---------- Volumes ----------
     A backup is a summary file plus volumes of at most 5 Mio (4 Mio before sealing), each small
     enough for the 8 Mio Android export. A volume carries whole rows and chunks of parts. */
  function volumes({set,key=null,budget=key?SEALED_VOLUME:VOLUME,chunk=CHUNK}){
    if(!/^[A-Za-z0-9-]{8,64}$/.test(set))throw Error('Identifiant de sauvegarde invalide.');
    const done=[],partsMeta=new Map();
    let rows=[],chunks=[],used=0,rowCount=0;
    async function flush(){
      if(!rows.length&&!chunks.length)return;
      const index=done.length+1;
      let text=`{"schema":"turath-backup-volume-1","set":${JSON.stringify(set)},"index":${index},"rows":[${rows.join(',')}],"chunks":[${chunks.join(',')}]}`;
      rows=[];chunks=[];used=0;
      if(key){
        const box=await seal(key,text,'turath-backup:'+set+':'+index);
        text=JSON.stringify({schema:'turath-backup-volume-1',set,index,sealed:'AES-256-GCM',iv:box.iv,data:box.data});
      }
      const bytes=utf8len(text);
      done.push({index,sha256:await sha256(text),bytes,blob:new Blob([text],{type:'application/json'})});
    }
    async function add(json,isRow){
      const n=utf8len(json)+1;
      if(used&&used+n>budget)await flush();
      (isRow?rows:chunks).push(json);used+=n;
    }
    async function part(bytes,kind){
      const data=u8(bytes),h=await sha256(data);
      if(partsMeta.has(h))return h;
      partsMeta.set(h,{size:data.byteLength,kind});
      const n=Math.max(1,Math.ceil(data.byteLength/chunk));
      for(let i=0;i<n;i++)await add(`{"h":"${h}","i":${i},"n":${n},"d":"${b64(data.subarray(i*chunk,(i+1)*chunk))}"}`,false);
      return h;
    }
    async function row(db,store,k,v){
      let json=JSON.stringify([db,store,k===undefined?null:k,v]);
      // A row bigger than half a volume travels as a part, so no volume ever exceeds its budget.
      if(utf8len(json)>budget/2)json=JSON.stringify({$row:await part(enc.encode(json),'ligne')});
      await add(json,true);rowCount++;
    }
    async function finish(){
      await flush();
      let bytes=0;for(const p of partsMeta.values())bytes+=p.size;
      return {volumes:done,parts:{count:partsMeta.size,bytes},rows:rowCount};
    }
    return {part,row,finish};
  }
  async function summary({set,created=new Date().toISOString(),volumes:list,manifest,key=null,kdf=null}){
    const out={schema:'turath-backup-1',set,created,app:'TURÂTH',volumes:list.map(v=>({index:v.index,sha256:v.sha256,bytes:v.bytes}))};
    if(key){
      out.sealed={cipher:'AES-256-GCM',kdf:'PBKDF2-SHA-256',iterations:kdf.iterations,salt:kdf.salt};
      out.manifest=await seal(key,JSON.stringify(manifest),'turath-backup:'+set+':manifest');
    }else out.manifest=manifest;
    return JSON.stringify(out);
  }
  function readSummary(text){
    let s;
    try{s=JSON.parse(text)}catch{throw Error('Sommaire illisible. Choisis le fichier « sommaire » de la sauvegarde.')}
    if(s?.schema!=='turath-backup-1'||!/^[A-Za-z0-9-]{8,64}$/.test(s.set||'')||!Array.isArray(s.volumes)||s.volumes.length>4000)
      throw Error('Ce fichier n’est pas un sommaire de sauvegarde TURÂTH.');
    s.volumes.forEach((v,i)=>{if(v.index!==i+1||!/^[a-f0-9]{64}$/.test(v.sha256))throw Error('Sommaire incohérent.')});
    if(s.sealed&&(s.sealed.cipher!=='AES-256-GCM'||s.sealed.kdf!=='PBKDF2-SHA-256'||!Number.isInteger(s.sealed.iterations)||s.sealed.iterations<10000||s.sealed.iterations>5000000))
      throw Error('Paramètres de chiffrement non pris en charge.');
    return s;
  }
  async function manifestOf(s,pass){
    if(!s.sealed)return {manifest:s.manifest,key:null};
    if(!pass)throw Error('Cette sauvegarde est chiffrée. Saisis sa phrase de passe.');
    const key=await deriveKey(pass,unb64(s.sealed.salt),s.sealed.iterations);
    const manifest=JSON.parse(dec.decode(await unseal(key,s.manifest,'turath-backup:'+s.set+':manifest')));
    return {manifest,key};
  }
  // Volumes are matched by fingerprint, never by file name: a renamed or foreign file is detected.
  async function openVolumes(s,texts,key){
    const want=new Map(s.volumes.map(v=>[v.sha256,v.index])),found=new Map(),foreign=[];
    for(const t of texts){
      const h=await sha256(t);
      if(want.has(h))found.set(want.get(h),t);else foreign.push(h.slice(0,12));
    }
    const missing=s.volumes.filter(v=>!found.has(v.index)).map(v=>v.index);
    if(missing.length)throw Error((missing.length>1?'Volumes manquants : ':'Volume manquant : ')+missing.join(', ')+(foreign.length?'. '+foreign.length+' fichier(s) étranger(s) à cette sauvegarde.':'.'));
    const rows=[],pieces=new Map();
    for(const v of s.volumes){
      let obj=JSON.parse(found.get(v.index));
      if(obj.schema!=='turath-backup-volume-1'||obj.set!==s.set||obj.index!==v.index)throw Error('Volume '+v.index+' incohérent.');
      if(obj.sealed){
        if(!key)throw Error('Volume chiffré : phrase de passe requise.');
        obj=JSON.parse(dec.decode(await unseal(key,obj,'turath-backup:'+s.set+':'+v.index)));
        if(obj.set!==s.set||obj.index!==v.index)throw Error('Volume '+v.index+' incohérent.');
      }
      for(const r of obj.rows)rows.push(r);
      for(const c of obj.chunks){
        if(!/^[a-f0-9]{64}$/.test(c.h)||!Number.isInteger(c.i)||!Number.isInteger(c.n)||c.i<0||c.i>=c.n||c.n>1e6)throw Error('Fragment invalide.');
        if(!pieces.has(c.h))pieces.set(c.h,new Array(c.n));
        pieces.get(c.h)[c.i]=c.d;
      }
    }
    const parts=new Map();
    for(const [h,list] of pieces){
      if(list.some(x=>x===undefined))throw Error('Fichier incomplet dans la sauvegarde ('+h.slice(0,12)+').');
      const bits=list.map(unb64),total=bits.reduce((a,b)=>a+b.byteLength,0),all=new Uint8Array(total);
      let at=0;for(const b of bits){all.set(b,at);at+=b.byteLength}
      if(await sha256(all)!==h)throw Error('Empreinte incorrecte dans la sauvegarde ('+h.slice(0,12)+').');
      parts.set(h,all);
    }
    const part=h=>{const p=parts.get(h);if(!p)throw Error('Partie absente de la sauvegarde ('+String(h).slice(0,12)+').');return p};
    const out=rows.map(r=>Array.isArray(r)?r:JSON.parse(dec.decode(part(r.$row))));
    return {rows:out,part,parts};
  }

  /* ---------- Inventories ---------- */
  function compareInventories(saved,current){
    const k=x=>x.db+'\u0000'+x.store,a=new Map(saved.map(x=>[k(x),x])),b=new Map(current.map(x=>[k(x),x]));
    const keys=[...new Set([...a.keys(),...b.keys()])].sort();
    return keys.map(key=>{
      const x=a.get(key),y=b.get(key),[db,store]=key.split('\u0000');
      const state=!x?'absent de la sauvegarde':!y?'absent de cet appareil':x.count===y.count&&x.digest===y.digest?'identique':'différent';
      return {db,store,saved:x||null,current:y||null,state};
    });
  }
  // What a restore would do, store by store: never overwrite silently.
  function plan(backupRows,deviceRows){
    const here=new Map(deviceRows.map(r=>[r.id,r.hash])),seen=new Set(),out={add:[],same:0,conflict:[],localOnly:0};
    for(const r of backupRows){
      seen.add(r.id);
      if(!here.has(r.id))out.add.push(r);else if(here.get(r.id)===r.hash)out.same++;else out.conflict.push(r);
    }
    for(const id of here.keys())if(!seen.has(id))out.localOnly++;
    return out;
  }
  function keyOf(value,path){
    if(path==null)return undefined;
    const one=p=>p.split('.').reduce((o,k)=>o==null?undefined:o[k],value);
    return Array.isArray(path)?path.map(one):one(path);
  }

  /* ---------- Sealing ---------- */
  async function deriveKey(pass,salt,iterations=ITERATIONS){
    if(typeof pass!=='string'||!pass)throw Error('Phrase de passe requise.');
    const base=await subtle().importKey('raw',enc.encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
    return subtle().deriveKey({name:'PBKDF2',hash:'SHA-256',salt:u8(salt),iterations},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(key,data,aad=''){
    const iv=random(12);
    const ct=await subtle().encrypt({name:'AES-GCM',iv,additionalData:enc.encode(aad)},key,u8(data));
    return {iv:b64(iv),data:b64(ct)};
  }
  async function unseal(key,box,aad=''){
    try{return new Uint8Array(await subtle().decrypt({name:'AES-GCM',iv:unb64(box.iv),additionalData:enc.encode(aad)},key,unb64(box.data)))}
    catch{throw Error('Phrase de passe incorrecte ou données altérées.')}
  }
  function strength(p){
    const s=String(p||''),words=s.trim().split(/\s+/).filter(w=>w.length>=3).length;
    const classes=[/[a-z]/,/[A-Z]/,/[0-9]/,/[^A-Za-z0-9\s]/].filter(r=>r.test(s)).length;
    const weak=/^(.)\1+$/.test(s)||/(.)\1{4,}/.test(s)||/^(?:0123456789|azerty|qwerty|motdepasse|password)/i.test(s.replace(/\s/g,''));
    const ok=!weak&&(words>=4&&s.length>=16||s.length>=20||s.length>=12&&classes>=3);
    return {ok,advice:ok?'Phrase acceptée. Note-la hors de l’appareil : sans elle, rien ne peut être déchiffré.':'Trop courte ou trop prévisible : au moins quatre mots (16 caractères), ou 12 caractères mêlant minuscules, majuscules, chiffres et signes.'};
  }
  // A sealed bundle keeps exact rows (keys and values) with their parts, inside one AES-GCM box.
  async function sealBundle(key,id,rows,parts){
    const plain=JSON.stringify({schema:'turath-scelle-1',id,rows,parts:Object.fromEntries([...parts].map(([h,p])=>[h,b64(p.bytes)]))});
    const box=await seal(key,plain,'turath-scelle:'+id);
    return {...box,sha256:await sha256(plain),bytes:utf8len(plain)};
  }
  async function openBundle(key,id,box){
    const plain=await unseal(key,box,'turath-scelle:'+id);
    if(await sha256(plain)!==box.sha256)throw Error('Scellé incohérent.');
    const obj=JSON.parse(dec.decode(plain));
    if(obj.schema!=='turath-scelle-1'||obj.id!==id)throw Error('Scellé étranger à ce dossier.');
    const parts=new Map();
    for(const [h,s] of Object.entries(obj.parts)){const b=unb64(s);if(await sha256(b)!==h)throw Error('Fichier altéré dans le scellé.');parts.set(h,b)}
    const part=h=>{const p=parts.get(h);if(!p)throw Error('Partie absente du scellé.');return p};
    return {rows:obj.rows,part};
  }

  /* ---------- Signed packages ---------- */
  function canonical(v){
    if(v===null||typeof v==='boolean'||typeof v==='string')return JSON.stringify(v);
    if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Nombre non signable.');return JSON.stringify(v)}
    if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
    if(typeof v==='object')return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
    throw Error('Valeur non signable.');
  }
  function jwk(k){
    if(!k||k.kty!=='EC'||k.crv!=='P-256'||!/^[A-Za-z0-9_-]{43}$/.test(k.x||'')||!/^[A-Za-z0-9_-]{43}$/.test(k.y||''))throw Error('Clé publique invalide.');
    return {kty:'EC',crv:'P-256',x:k.x,y:k.y};
  }
  async function fingerprint(k){return (await sha256(canonical(jwk(k)))).slice(0,32).toUpperCase().match(/.{4}/g).join(' ')}
  async function identity(name,pass,iterations=ITERATIONS){
    name=String(name||'').trim();
    if(!name||name.length>120)throw Error('Indique le nom de l’émetteur (120 caractères au plus).');
    const pair=await subtle().generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const publicJwk=jwk(await subtle().exportKey('jwk',pair.publicKey));
    const pkcs8=new Uint8Array(await subtle().exportKey('pkcs8',pair.privateKey));
    const salt=random(16),key=await deriveKey(pass,salt,iterations);
    const box=await seal(key,pkcs8,'turath-identite-1');
    pkcs8.fill(0);
    return {schema:'turath-identite-1',name,publicJwk,fingerprint:await fingerprint(publicJwk),wrapped:{kdf:'PBKDF2-SHA-256',iterations,salt:b64(salt),...box},created:new Date().toISOString()};
  }
  async function unlock(id,pass){
    const key=await deriveKey(pass,unb64(id.wrapped.salt),id.wrapped.iterations);
    const pkcs8=await unseal(key,id.wrapped,'turath-identite-1');
    try{return await subtle().importKey('pkcs8',pkcs8,{name:'ECDSA',namedCurve:'P-256'},false,['sign'])}
    finally{pkcs8.fill(0)}
  }
  const card=id=>({schema:'turath-emetteur-1',name:id.name,publicJwk:id.publicJwk,fingerprint:id.fingerprint});
  async function readCard(obj){
    if(obj?.schema!=='turath-emetteur-1'||typeof obj.name!=='string'||!obj.name.trim()||obj.name.length>120)throw Error('Carte d’émetteur illisible.');
    const fp=await fingerprint(obj.publicJwk);
    if(fp!==obj.fingerprint)throw Error('Empreinte de la carte incohérente : carte altérée.');
    return {name:obj.name.trim(),publicJwk:jwk(obj.publicJwk),fingerprint:fp};
  }
  const ITEM=/^[A-Za-z0-9-]{8,64}$/;
  async function makePackage(id,priv,{title,note='',seq,items=[],withdrawals=[],packageId}){
    title=String(title||'').trim();
    if(!title||title.length>200)throw Error('Donne un titre au paquet (200 caractères au plus).');
    if(!Number.isInteger(seq)||seq<1)throw Error('Numéro de paquet invalide.');
    if(!items.length&&!withdrawals.length)throw Error('Ajoute au moins une œuvre ou un retrait.');
    if(items.length>40)throw Error('40 œuvres au plus par paquet.');
    const list=[];
    for(const it of items){
      if(!ITEM.test(it.id)||typeof it.text!=='string'||!it.text||utf8len(it.text)>4*MiB||!it.meta||typeof it.meta!=='object')throw Error('Œuvre invalide dans le paquet.');
      list.push({id:it.id,meta:it.meta,mode:it.mode||'line',text:it.text,sha256:await sha256(it.text)});
    }
    const wd=withdrawals.map(w=>{
      if(!ITEM.test(w.id))throw Error('Retrait invalide.');
      const reason=String(w.reason||'').trim();
      if(!reason||reason.length>500)throw Error('Chaque retrait doit être motivé (500 caractères au plus).');
      return {id:w.id,reason,at:w.at||new Date().toISOString().slice(0,10)};
    });
    const payload={schema:'turath-paquet-1',id:packageId||globalThis.crypto.randomUUID(),seq,created:new Date().toISOString(),title,note:String(note||'').slice(0,2000),
      issuer:{name:id.name,publicJwk:id.publicJwk,fingerprint:id.fingerprint},items:list,withdrawals:wd};
    const signature=b64(await subtle().sign({name:'ECDSA',hash:'SHA-256'},priv,enc.encode(canonical(payload))));
    const file=JSON.stringify({schema:'turath-paquet-1',alg:'ES256',payload,signature});
    if(utf8len(file)>7.5*MiB)throw Error('Paquet supérieur à 7,5 Mio. Réduis la sélection.');
    return file;
  }
  async function checkPackage(text,trusted=[]){
    let f;
    try{f=typeof text==='string'?JSON.parse(text):text}catch{throw Error('Paquet illisible.')}
    const p=f?.payload;
    if(f?.schema!=='turath-paquet-1'||f.alg!=='ES256'||typeof f.signature!=='string'||p?.schema!=='turath-paquet-1'||!Array.isArray(p.items)||!Array.isArray(p.withdrawals)||!p.issuer)
      throw Error('Ce fichier n’est pas un paquet signé TURÂTH.');
    const fp=await fingerprint(p.issuer.publicJwk);
    let valid=fp===p.issuer.fingerprint,reason=valid?'':'Empreinte de l’émetteur incohérente.';
    if(valid){
      try{
        const pub=await subtle().importKey('jwk',{...jwk(p.issuer.publicJwk),ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
        valid=await subtle().verify({name:'ECDSA',hash:'SHA-256'},pub,unb64(f.signature),enc.encode(canonical(p)));
      }catch{valid=false}
      if(!valid)reason='Signature invalide : le paquet a été modifié après sa signature, ou il n’a pas été signé par cette clé.';
    }
    if(valid)for(const it of p.items)if(!ITEM.test(it.id||'')||await sha256(it.text)!==it.sha256){valid=false;reason='Une œuvre ne correspond pas à son empreinte.';break}
    const known=trusted.find(t=>t.fingerprint===fp);
    const status=!known?'inconnu':known.status==='revoque'?'revoque':'confiance';
    return {valid,reason,fingerprint:fp,issuer:p.issuer.name,status,trusted:valid&&status==='confiance',payload:p};
  }
  function reconcile(payload,registry){
    const reg=registry||{lastSeq:0,items:{}},out={add:[],update:[],same:[],withdraw:[],blocked:[],stale:payload.seq<=(reg.lastSeq||0)};
    const gone=new Set(payload.withdrawals.map(w=>w.id));
    for(const it of payload.items){
      if(gone.has(it.id))continue;
      const known=reg.items[it.id];
      if(known?.withdrawn&&out.stale){out.blocked.push(it);continue}
      if(!known)out.add.push(it);else if(known.sha256===it.sha256&&!known.withdrawn)out.same.push(it);else out.update.push({item:it,known});
    }
    for(const w of payload.withdrawals){const known=reg.items[w.id];if(known&&!known.withdrawn)out.withdraw.push({...w,known})}
    return out;
  }

  /* ---------- Concurrent edits ---------- */
  function vvCompare(a={},b={}){
    let lt=false,gt=false;
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const x=a[k]||0,y=b[k]||0;if(x<y)lt=true;if(x>y)gt=true}
    return lt&&gt?'concurrent':lt?'before':gt?'after':'equal';
  }
  function vvMax(a={},b={}){const o={...a};for(const [k,v] of Object.entries(b))o[k]=Math.max(o[k]||0,v);return o}
  function same(a,b){
    if(a===b)return true;
    if(typeof a!==typeof b||a===null||b===null||typeof a!=='object')return Number.isNaN(a)&&Number.isNaN(b);
    if(Array.isArray(a)!==Array.isArray(b))return false;
    const ka=Object.keys(a),kb=Object.keys(b);
    return ka.length===kb.length&&ka.every(k=>own(b,k)&&same(a[k],b[k]));
  }
  const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const byId=v=>Array.isArray(v)&&v.length>0&&v.every(x=>isObj(x)&&(typeof x.id==='string'||typeof x.id==='number'))&&new Set(v.map(x=>x.id)).size===v.length;
  const label=at=>at.map(s=>s.id!==undefined?'['+s.id+']':(typeof s.k==='number'?'['+s.k+']':'.'+s.k)).join('').replace(/^\./,'')||'(fiche entière)';
  // Three-way merge. With no common ancestor, nothing present on one side is dropped.
  function merge(base,mine,theirs){
    const conflicts=[];
    function walk(b,m,t,at,hasBase){
      if(same(m,t))return m;
      if(hasBase&&same(b,m))return t;
      if(hasBase&&same(b,t))return m;
      if(isObj(m)&&isObj(t)){
        const out={},keys=[...new Set([...Object.keys(m),...Object.keys(t)])];
        for(const k of keys){
          const inM=own(m,k),inT=own(t,k),bb=hasBase&&isObj(b)&&own(b,k);
          let v;
          if(inM&&inT)v=walk(bb?b[k]:undefined,m[k],t[k],[...at,{k}],bb);
          else if(inM)v=bb?(same(b[k],m[k])?undefined:keepDeleted(b[k],m[k],[...at,{k}],'theirs')):m[k];
          else v=bb?(same(b[k],t[k])?undefined:keepDeleted(b[k],t[k],[...at,{k}],'mine')):t[k];
          if(v!==undefined)put(out,k,v);
        }
        return out;
      }
      if(Array.isArray(m)&&Array.isArray(t)&&(m.length||t.length)&&(byId(m)||!m.length)&&(byId(t)||!t.length)){
        const bm=hasBase&&byId(b)?new Map(b.map(x=>[x.id,x])):new Map(),mm=new Map(m.map(x=>[x.id,x])),tm=new Map(t.map(x=>[x.id,x]));
        const order=[...m.map(x=>x.id),...t.map(x=>x.id).filter(id=>!mm.has(id))],out=[];
        for(const id of order){
          const inB=bm.has(id),x=mm.get(id),y=tm.get(id);let v;
          if(x&&y)v=walk(bm.get(id),x,y,[...at,{id}],inB);
          else if(x)v=inB?(same(bm.get(id),x)?undefined:keepDeleted(bm.get(id),x,[...at,{id}],'theirs')):x;
          else v=inB?(same(bm.get(id),y)?undefined:keepDeleted(bm.get(id),y,[...at,{id}],'mine')):y;
          if(v!==undefined)out.push(v);
        }
        return out;
      }
      conflicts.push({at,path:label(at),base:hasBase?b:undefined,mine:m,theirs:t});
      return m;
    }
    // One side edited what the other deleted: keep the edit, report it.
    function keepDeleted(b,v,at,deletedBy){
      conflicts.push({at,path:label(at),base:b,mine:deletedBy==='mine'?undefined:v,theirs:deletedBy==='theirs'?undefined:v,deleted:deletedBy});
      return v;
    }
    const value=walk(base,mine,theirs,[],base!==undefined);
    return {value,conflicts};
  }
  function setAt(obj,at,v){
    if(!at.length)return v;
    const [s,...rest]=at;
    if(s.id!==undefined){
      const list=Array.isArray(obj)?obj:[],i=list.findIndex(x=>x&&x.id===s.id);
      if(i<0)return v===undefined?list:[...list,setAt(undefined,rest,v)];
      const next=setAt(list[i],rest,v);
      return next===undefined?list.filter((_,j)=>j!==i):list.map((x,j)=>j===i?next:x);
    }
    const o=Array.isArray(obj)?[...obj]:{...(isObj(obj)?obj:{})},next=setAt(o[s.k],rest,v);
    if(next===undefined)delete o[s.k];else put(o,s.k,next);
    return o;
  }
  const INTERNAL=new Set(['blob','base-sync','variante','identite','emetteur','paquet-recu','coffre','scelle','controle','capacite','reprise']);
  function syncFile(device,records,kinds=null,label=''){
    const list=records.filter(r=>!INTERNAL.has(r.kind)&&(!kinds||kinds.includes(r.kind))).map(r=>({kind:r.kind,id:r.id,rev:r.rev,at:r.at,by:r.by,vv:r.vv||{},title:r.title||'',data:r.data}));
    label=String(label||'').replace(/\s+/g,' ').trim().slice(0,60);
    const text=JSON.stringify({schema:'turath-sync-1',device,...(label?{label}:{}),created:new Date().toISOString(),records:list});
    if(utf8len(text)>7.5*MiB)throw Error('Plus de 7,5 Mio : choisis moins d’ateliers à transmettre.');
    return {text,count:list.length};
  }
  function readSync(text){
    let f;try{f=JSON.parse(text)}catch{throw Error('Fichier de synchronisation illisible.')}
    if(f?.schema!=='turath-sync-1'||!/^d[a-f0-9]{12}$/.test(f.device||'')||!Array.isArray(f.records)||f.records.length>20000)throw Error('Ce fichier n’est pas un envoi de synchronisation TURÂTH.');
    for(const r of f.records)if(typeof r.kind!=='string'||typeof r.id!=='string'||INTERNAL.has(r.kind)||!isObj(r.vv)||r.data===undefined)throw Error('Fiche invalide dans l’envoi.');
    f.label=typeof f.label==='string'?f.label.replace(/\s+/g,' ').trim().slice(0,60):'';
    return f;
  }
  // For each incoming record: new, ahead, identical, behind, or concurrent with a proposed merge.
  function syncPlan(incoming,local,bases){
    const here=new Map(local.map(r=>[r.kind+'\u0000'+r.id,r]));
    return incoming.records.map(rec=>{
      const key=rec.kind+'\u0000'+rec.id,cur=here.get(key);
      if(!cur)return {rec,state:'nouveau'};
      const c=vvCompare(cur.vv,rec.vv);
      if(same(cur.data,rec.data)&&c!=='before')return {rec,cur,state:'identique'};
      if(c==='before')return {rec,cur,state:'avance'};
      if(c==='after')return {rec,cur,state:'en-retard'};
      // Concurrent, or equal counters with different content (two restores): never pick silently.
      const base=bases?.get(key);
      const usable=base&&['before','equal'].includes(vvCompare(base.vv,cur.vv))&&['before','equal'].includes(vvCompare(base.vv,rec.vv));
      const m=merge(usable?base.data:undefined,cur.data,rec.data);
      return {rec,cur,state:'conflit',merged:m.value,conflicts:m.conflicts,withBase:!!usable};
    });
  }

  /* ---------- Schedules and capacity ---------- */
  const DAY=86400000;
  function due(schedule,now=Date.now()){
    if(!schedule||!schedule.every)return {due:false,next:null};
    const next=(schedule.last||0)+schedule.every*DAY;
    return {due:now>=next,next};
  }
  function lcg(seed){let s=seed>>>0||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
  // Synthetic catalogue: technical words only, no real title, author or attribution.
  function synth(n,seed=7){
    const r=lcg(seed),LAT=['ka','ndi','sa','ba','lo','mu','ti','re','go','fa','ye','da','ni','ko','su','pe'],AR=['با','تي','نو','سا','ري','كو','لا','مي','دو','فا','هي','جو'];
    const w=(syl,k)=>{let s='';for(let i=0;i<k;i++)s+=syl[Math.floor(r()*syl.length)];return s};
    const out=new Array(n);
    for(let i=0;i<n;i++)out[i]={title:'Œuvre d’essai '+String(i).padStart(6,'0')+' '+w(LAT,3),alt:w(AR,3)+' '+w(AR,2),folder:'Fonds d’essai '+(i%40),author:'Auteur d’essai '+(i%997),
      source:'Cote E-'+i,lang:['fr','ar','wo'][i%3],genre:'Essai',edition:String(1800+(i%220)),notes:''};
    return out;
  }
  function stats(ms){
    const s=[...ms].sort((a,b)=>a-b),q=p=>s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0;
    return {n:s.length,p50:q(.5),p95:q(.95),max:s.length?s[s.length-1]:0,mean:s.length?s.reduce((a,b)=>a+b,0)/s.length:0};
  }
  return {MiB,LONG,VOLUME,SEALED_VOLUME,CHUNK,ITERATIONS,hex,sha256,b64,unb64,utf8len,size,encode,decode,memory,rowHash,keyId,storeDigest,
    volumes,summary,readSummary,manifestOf,openVolumes,compareInventories,plan,keyOf,deriveKey,seal,unseal,strength,sealBundle,openBundle,
    canonical,jwk,fingerprint,identity,unlock,card,readCard,makePackage,checkPackage,reconcile,
    vvCompare,vvMax,same,merge,setAt,INTERNAL,syncFile,readSync,syncPlan,due,lcg,synth,stats};
})();
if(typeof module!=='undefined')module.exports=Preserve;
