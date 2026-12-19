/* Sidecars are matched by exact path, never by an inferred attribution.
   Existing media remain untouched until the user accepts the preview. */
const Companions=(()=>{
 'use strict';
 const path=f=>(f.webkitRelativePath||f.name).normalize('NFC');
 const stem=key=>key.replace(/\.[^./]+$/,'');
 function kind(f){
   const key=path(f);
   if(/(^|\/)\./.test(key))return '';
   if(/\.(wav|mp3|m4a|flac|ogg)$/i.test(key))return 'audio';
   if(/\.(jpe?g|png|webp)$/i.test(key))return 'page';
   if(/\.(srt|vtt|lrc)$/i.test(key))return 'time';
   return '';
 }
 function match(files,books,index=new Map()){
   const byName=new Map(),byAudio=new Map(),captions=new Map(),freq=new Map(),warnings=[],matches=[],used=new Set();
   function put(map,key,v){if(!map.has(key))map.set(key,[]);map.get(key).push(v)}
   for(const book of books)put(byName,stem(book.path.normalize('NFC')),book);
   const grouped=files.filter(kind).sort((a,b)=>path(a).localeCompare(path(b),'fr',{numeric:true}));
   for(const file of grouped){
     const key=path(file);
     if(kind(file)==='time')put(captions,stem(key),file);
     if(kind(file)==='audio')put(byAudio,stem(key),file);
     freq.set(file.name,(freq.get(file.name)||0)+1);
   }
   for(const file of grouped){
     const key=path(file),type=kind(file),base=stem(key);
     if(type==='time'){
       if(byAudio.get(base)?.length!==1)warnings.push(key+' · enregistrement absent ou ambigu');
       continue;
     }
     const sep=base.lastIndexOf('--'),alias=sep>base.lastIndexOf('/')?base.slice(0,sep):base;
     const choices=[...new Set([base,alias])].flatMap(k=>byName.get(k)||[]);
     if(choices.length!==1){
       warnings.push(key+' · '+(choices.length?'plusieurs textes possibles':'aucun texte du même nom dans ce dossier'));
       continue;
     }
     const [work]=choices,clocks=type==='audio'?captions.get(base)||[]:[];
     if(clocks.length>1||clocks.length&&byAudio.get(base)?.length!==1){
       warnings.push(key+' · minutage ambigu, sépare les lectures et leurs repères');continue;
     }
     const ref=[key,key.split('/').slice(1).join('/'),...(freq.get(file.name)===1?[file.name]:[])].find(q=>q&&index.has(q));
     if(ref)used.add(ref);
     const data=index.get(ref)||{};
     matches.push({key,work,file,kind:type,clock:clocks[0],
       fields:{credit:data.credit||'',origin:data.source||'',rights:data.rights||'',date:data.edition||''}});
   }
   return {matches,warnings,used};
 }
 function combine(current,values){
   const next={};
   for(const [k,max] of Object.entries({credit:350,date:60,origin:1000,rights:2000})){
     next[k]=(current[k]||values[k]||'').trim();
     if(next[k].length>max)throw Error('Mention trop longue · '+k+' ('+max+' caractères).');
   }
   return next;
 }
 async function assemble(list,existing,defaults,progress){
   const updates=new Map(),warnings=[];
   let done=0;
   for(const {work,file,key,kind,fields,clock} of list){
     try{
       const media=updates.get(work)||existing.get(work)||MediaEdition.empty(work.digest);
       if(media.sum!==work.digest)throw Error('Transcription modifiée.');
       const target=kind==='audio'?'tracks':'folios',prior=media[target];
       if(prior.length>=(kind==='audio'?8:60)||MediaEdition.total(media)+file.size>128*FondsCore.MiB)throw Error('Limite de médias pour cette œuvre.');
       const rows=FondsCore.passages(work.text,work.mode);
       const {v}=await ListeningRoom.prepare(file,kind,rows);
       if(prior.some(x=>x.digest===v.digest))throw Error('Fichier déjà associé.');
       if(clock){
         if(clock.size>4*FondsCore.MiB)throw Error('Sous-titres supérieurs à 4 Mio.');
         v.cues=Score.captions(Batch.decode(new Uint8Array(await clock.arrayBuffer())),rows.length,v.duration);
       }
       Object.assign(v,combine(fields,defaults[kind]));
       updates.set(work,{...media,[target]:[...prior,v]});
     }catch(err){warnings.push(key+' · '+err.message)}
     progress(++done);
   }
   return {updates,warnings};
 }
 function subset(media,enabled){
   if(!media)return null;
   const result={sum:media.sum,tracks:media.tracks.filter(x=>enabled.has(x)),folios:media.folios.filter(x=>enabled.has(x))};
   return result.tracks.length||result.folios.length?result:null;
 }
 return {kind,match,combine,assemble,subset};
})();
if(typeof module!=='undefined')module.exports=Companions;
