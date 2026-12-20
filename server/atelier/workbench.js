/* Private session interchange, successive inventories and manual review of text variants. */
const Workbench=(()=>{
 'use strict';
 const C=FondsCore;
 function indexSummary(items){
   return items.map(x=>({fichier:x.path,titre:x.meta.title,fonds:x.meta.folder,auteur:x.meta.author,
     passages:x.n,phonetiques:x.ph,traductions:x.tr,empreinte:x.digest,notice:C.clean(x.meta)}));
 }
 function compareInventory(previous,items){
   if(!Array.isArray(previous)||previous.length>10000)throw Error('Inventaire invalide.');
   const old=new Map(),remaining=new Set();
   for(const v of previous){
     if(!v||typeof v.fichier!=='string'||!v.fichier||old.has(v.fichier)||!/^[a-f0-9]{64}$/.test(v.empreinte))throw Error('Chemin répété ou empreinte absente du bilan précédent.');
     old.set(v.fichier,v);remaining.add(v.fichier);
   }
   const changes=items.map(x=>{
     const prior=old.get(x.path);remaining.delete(x.path);
     if(!prior)return 'Nouveau fichier';
     if(prior.empreinte!==x.digest)return 'Transcription modifiée';
     if(!prior.notice||JSON.stringify(C.clean(prior.notice))!==JSON.stringify(C.clean(x.meta)))return 'Notice à vérifier';
     return 'Identique';
   });
   return {changes,absent:[...remaining]};
 }
 async function session(items){
   const data=items.map(x=>({meta:C.clean(x.meta),mode:x.mode,text:x.text,path:x.path,checked:!!x.checked}));
   if(data.length>10000||new Blob([JSON.stringify(data)]).size>170*C.MiB)throw Error('Séance trop volumineuse pour un seul fichier.');
   const checksum=await C.digest(JSON.stringify(data));
   return JSON.stringify({schema:'turath-studio-1',data,checksum});
 }
 async function restore(raw){
   const {schema,data,checksum}=JSON.parse(raw);
   if(schema!=='turath-studio-1'||!Array.isArray(data)||data.length>10000||
      await C.digest(JSON.stringify(data))!==checksum)throw Error('Fichier de travail absent ou altéré.');
   const items=[];let total=0;
   for(const row of data){
     if(typeof row.path!=='string'||row.path.length>8000||typeof row.text!=='string'||typeof row.checked!=='boolean')throw Error('Entrée de travail incorrecte.');
     const n=new Blob([row.text]).size;total+=n;
     if(total>150*C.MiB||n>4*C.MiB)throw Error('Séance trop volumineuse.');
     const r=C.passages(row.text,row.mode);
     items.push({path:row.path,meta:C.clean(row.meta),mode:row.mode,text:row.text,checked:row.checked,
       n:r.length,ph:r.filter(p=>p.phonetic).length,tr:r.filter(p=>p.translation).length,digest:await C.digest(JSON.stringify(r))});
   }
   return items;
 }
 function prepareEdit(items,fields){
   const entries=items.map(x=>({x,before:{...x.meta},after:C.clean({...x.meta,...fields})}));
   return {
     preview:entries.map(({x,before,after})=>({path:x.path,changes:Object.keys(fields).filter(k=>before[k]!==after[k])
        .map(k=>[C.fields[k],before[k]||'—',after[k]||'—'])})).filter(v=>v.changes.length),
     apply(){for(const v of entries)v.x.meta=v.after},
     undo(){for(const v of entries)v.x.meta=v.before}
   };
 }
 // Anchor on unique shared originals. Use the longest monotonic subsequence to avoid
 // crossing anchors, then pair intervening lines by position and label gaps explicitly.
 function collate(left,right){
   const key=p=>C.norm(p.text);
   function unique(list){
     const result=new Map();
     list.forEach((v,i)=>{const k=key(v);if(k)result.set(k,result.has(k)?-1:i)});
     return result;
   }
   const a=unique(left),b=unique(right),chain=[],tails=[],prev=[],pairs=[];
   for(const [k,i] of a){
     const j=b.get(k);
     if(i<0||j===undefined||j<0)continue;
     let lo=0,hi=tails.length;
     while(lo<hi){const mid=(lo+hi)>>1;if(pairs[tails[mid]][1]<j)lo=mid+1;else hi=mid}
     prev.push(lo?tails[lo-1]:-1);tails[lo]=pairs.length;pairs.push([i,j]);
   }
   for(let p=tails.at(-1);p>=0;p=prev[p])chain.push(pairs[p]);
   chain.reverse();chain.push([left.length,right.length]);
   let i=0,j=0;
   const rows=[];
   function add(l,r,anchor){
     const x=left[l],y=right[r];
     const status=!x?'Seulement à droite':!y?'Seulement à gauche':
       x.text!==y.text?key(x)===key(y)?'Graphie différente':'Texte différent':
       x.refrain!==y.refrain?'Refrain différent':
       x.phonetic!==y.phonetic||x.translation!==y.translation?'Couches différentes':'Identique';
     rows.push({left:l,right:r,status,anchor});
   }
   for(const [m,n] of chain){
     while(i<m||j<n)add(i<m?i++:null,j<n?j++:null,false);
     if(m<left.length)add(i++,j++,true);
   }
   return rows;
 }
 function bibliography(items){
   const refs=new Map();
   for(const x of items){
     const m=x.meta,k=JSON.stringify([m.author,m.title,m.edition,m.source,m.credit]);
     if(!refs.has(k))refs.set(k,[m.author||'Attribution à compléter',m.title||'Sans titre',m.edition||'Édition à compléter',m.source||'Source à compléter',m.credit].filter(Boolean).join(' · '));
   }
   return [...refs.values()].sort((a,b)=>a.localeCompare(b,'fr'));
 }
 return {indexSummary,compareInventory,session,restore,prepareEdit,collate,bibliography};
})();
