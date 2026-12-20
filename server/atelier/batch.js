/* Bulk preparation. Parsing and alignment never write to the source files. */
const Batch=(()=>{
 const map={fichier:'path',titre:'title',graphie:'alt',fonds:'folder',auteur:'author',langue:'lang',genre:'genre',source:'source',edition:'edition',droits:'rights',credits:'credit',variantes:'notes'};
 const sample=Object.keys(map).join(';')+'\r\n';
 const decode=buf=>new TextDecoder(buf[0]===255&&buf[1]===254?'utf-16le':buf[0]===254&&buf[1]===255?'utf-16be':'utf-8',{fatal:true}).decode(buf);
 function table(raw){
   const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
   const head=text.split('\n',1)[0],sep=head.includes('\t')?'\t':head.includes(';')?';':',';
   const rows=[];let quoted=false,cell='',row=[],after=false;
   for(let i=0;i<=text.length;i++){
     const c=text[i]??'\n';
     if(quoted){
       if(c!=='"')cell+=c;
       else if(text[i+1]==='"'){cell+='"';i++}
       else{quoted=false;after=true}
     }else if(c===sep||c==='\n'){
       row.push(cell.trim());cell='';after=false;
       if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
     }else if(c==='"'&&!cell&&!after)quoted=true;
     else if(after||c==='"')throw Error('Guillemets incorrects dans le tableau.');
     else cell+=c;
   }
   if(quoted||!rows.length)throw Error('Tableau vide ou incomplet.');
   const fields=rows.shift().map(x=>map[FondsCore.norm(x)]);
   if(!fields.includes('path')||fields.some(x=>typeof x!=='string')||new Set(fields).size!==fields.length)
     throw Error('Colonnes invalides. Utilise les en-têtes du modèle, avec la colonne fichier.');
   const records=new Map();
   for(const [i,r] of rows.entries()){
     if(r.length!==fields.length)throw Error('Nombre de colonnes incorrect à la ligne '+(i+2));
     const values=Object.fromEntries(fields.map((f,j)=>[f,r[j]]));
     const path=values.path.replace(/\\/g,'/').normalize('NFC');
     if(!path||records.has(path))throw Error('Chemin vide ou répété à la ligne '+(i+2));
     delete values.path;
     records.set(path,values);
   }
   return records;
 }
 function combine(src,ph,tr){
   const split=s=>s.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
   const base=split(src),a=ph==null?null:split(ph),b=tr==null?null:split(tr);
   if([a,b].some(v=>v&&v.length!==base.length))throw Error('Décalage des couches · '+[base.length,a?.length,b?.length].map(n=>n??'—').join(' / '));
   return base.map((s,i)=>{
     const x=a?.[i]?.trim()||'',y=b?.[i]?.trim()||'';
     if(!s.trim()&&(x||y))throw Error('Original manquant à la ligne '+(i+1));
     if([s,x,y].some(v=>v.includes(' | ')))throw Error('Séparateur déjà présent à la ligne '+(i+1));
     return y?[s.trim(),x,y].join(' | '):x?[s.trim(),x].join(' | '):s.trim();
   }).join('\n');
 }
 function organize(files,byPath){
   const source=new Map(),side=new Map(),errors=[];
   for(const f of files){
     const key=(f.webkitRelativePath||f.name).normalize('NFC');
     if(/(^|\/)\./.test(key))continue;
     if(!/\.(txt|md|tsv|docx|epub)$/i.test(key)){errors.push(key+' · format ignoré');continue}
     if(source.has(key)||side.has(key))throw Error('Même chemin sélectionné deux fois · '+key);
     if(/\.(ph|tr)\.txt$/i.test(key))side.set(key,f);else source.set(key,f);
   }
   const jobs=[];
   for(const [key,file] of source){
     const dirs=key.split('/'),base=key.replace(/\.[^.]+$/,''),title=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ');
     const meta={title};
     if(byPath&&dirs.length>=3){meta.folder=dirs.at(-3);meta.author=dirs.at(-2)}
     const job={key,file,meta};
     for(const layer of ['ph','tr']){
       const name=base+'.'+layer+'.txt';
       if(side.has(name)){job[layer]=side.get(name);side.delete(name)}
     }
     jobs.push(job);
   }
   for(const key of side.keys())errors.push(key+' · couche sans original associé');
   return {jobs,errors};
 }
 async function read(file){
   if(!file)return null;
   const ext=file.name.split('.').pop().toLowerCase();
   if(file.size>(ext==='docx'?16:ext==='epub'?1:4)*FondsCore.MiB)throw Error('Fichier trop grand.');
   const buf=new Uint8Array(await file.arrayBuffer());
   return ext==='docx'?Docx.text(buf):ext==='epub'?Epub.text(buf):decode(buf);
 }
 async function load(job,mode){
   const [base,ph,tr]=await Promise.all([read(job.file),read(job.ph),read(job.tr)]);
   const layered=ph!==null||tr!==null;
   const text=layered?combine(base,ph,tr):base;
   const split=layered?'line':/\.tsv$/i.test(job.key)?'tsv':mode;
   if(new Blob([text]).size>4*FondsCore.MiB)throw Error('Plus de 4 Mio après extraction.');
   const lines=FondsCore.passages(text,split);
   const digest=await FondsCore.digest(JSON.stringify(lines));
   return {path:job.key,text,mode:split,meta:job.meta,digest,n:lines.length,ph:lines.filter(v=>v.phonetic).length,tr:lines.filter(v=>v.translation).length};
 }
 async function bundles(entries){
   const result=[];
   let current=[],bytes=160;
   for(const item of entries){
     const size=new Blob([JSON.stringify({meta:FondsCore.clean(item.meta),mode:item.mode,text:item.text})]).size+1;
     if(size+160>8*FondsCore.MiB)throw Error('Œuvre trop grande pour un lot · '+item.path);
     if(current.length===40||bytes+size>8*FondsCore.MiB){result.push(await FondsCore.pack(current));current=[];bytes=160}
     current.push(item);bytes+=size;
   }
   if(current.length)result.push(await FondsCore.pack(current));
   return result;
 }
 return {sample,decode,table,combine,organize,load,bundles};
})();
