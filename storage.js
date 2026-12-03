/* A single atomic snapshot; storage errors are visible, never silently reported as saved. */
const Store=(()=>{
let db,mode='memory';const key='turath-v1-snapshot';
async function open(){try{db=await new Promise((ok,no)=>{const r=indexedDB.open('turath-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('Base bloquée'))});mode='indexeddb';return}catch(e){}try{localStorage.setItem(key+'-probe','1');localStorage.removeItem(key+'-probe');mode='localstorage'}catch(e){mode='memory'}}
function tx(kind,fn){return new Promise((ok,no)=>{const t=db.transaction('state',kind),r=fn(t.objectStore('state'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error||Error('Transaction annulée'))})}
async function load(){if(mode==='indexeddb')return await tx('readonly',s=>s.get(key));if(mode==='localstorage')return JSON.parse(localStorage.getItem(key)||'null');return null}
async function save(s){const json=JSON.stringify(s);if(new Blob([json]).size>Core.MAX_BACKUP)throw Error('Limite locale de 8 Mio atteinte');if(mode==='indexeddb')await tx('readwrite',o=>o.put(s,key));else if(mode==='localstorage')localStorage.setItem(key,json);else throw Error('Stockage indisponible : exporte une sauvegarde')}
return {open,load,save,mode:()=>mode};})();
