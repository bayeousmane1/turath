/* Private .turath container. UTF-8 manifest and length-bounded raw media.
   Never expands an archive, executes a file, or resolves an embedded URL. */
const MediaEdition=(()=>{
  'use strict';
  const C=FondsCore,S=Score,{need}=S,magic='TURATH1\n',max=128*C.MiB;
  const empty=sum=>({sum,tracks:[],folios:[]});
  const label=(s,n=350)=>{
    need(typeof s==='string'&&s.length<=n&&!s.includes('\0'),'Mention invalide ou trop longue.');
    return s.trim();
  };
  function total(media){return [...media.tracks,...media.folios].reduce((n,x)=>n+x.blob.size,0)}
  function verifySize(media){
    need(media.tracks.length<=8&&media.folios.length<=60&&total(media)<=max,'Maximum 8 lectures, 60 pages et 128 Mio de médias par édition.');
  }
  async function sniff(blob,kind){
    need(blob instanceof Blob&&blob.size>=12&&blob.size<=(kind==='audio'?64:12)*C.MiB,'Fichier absent ou trop grand. Audio 64 Mio, page 12 Mio.');
    const bytes=new Uint8Array(await blob.slice(0,20).arrayBuffer()),header=String.fromCharCode(...bytes);
    if(kind==='audio'){
      if(header.startsWith('RIFF')&&header.slice(8,12)==='WAVE')return 'audio/wav';
      if(header.startsWith('OggS'))return 'audio/ogg';
      if(header.startsWith('fLaC'))return 'audio/flac';
      if(header.startsWith('ID3')||bytes[0]===255&&(bytes[1]&224)===224)return 'audio/mpeg';
      if(header.slice(4,8)==='ftyp')return 'audio/mp4';
    }else{
      if(header.startsWith('\x89PNG\r\n\x1a\n'))return 'image/png';
      if(header.startsWith('\xff\xd8\xff'))return 'image/jpeg';
      if(header.startsWith('RIFF')&&header.slice(8,12)==='WEBP')return 'image/webp';
    }
    throw Error('Format non reconnu. Utilise WAV, MP3, M4A, Ogg, FLAC ou une page PNG, JPEG ou WebP.');
  }
  async function mediaFile(input,kind){
    const type=await sniff(input,kind);
    const blob=input.slice(0,input.size,type);
    const digest=await C.digest(await blob.arrayBuffer());
    return {blob,digest,name:label(input.name||'Fichier'),credit:'',date:'',origin:'',rights:''};
  }
  function clean(x,kind,n){
    const v={name:label(x.name),credit:label(x.credit),date:label(x.date,60),origin:label(x.origin,1000),rights:label(x.rights,2000),digest:x.digest};
    need(v.name&&/^[a-f0-9]{64}$/.test(v.digest),'Empreinte de fichier invalide.');
    if(kind==='audio'){
      need(Array.isArray(x.peaks)&&x.peaks.length<=720&&x.peaks.every(a=>Number.isInteger(a)&&a>=0&&a<=100),'Forme d’onde invalide.');
      return {...v,duration:x.duration,cues:S.check(x.cues,n,x.duration),peaks:x.peaks.slice()};
    }
    need(Array.isArray(x.regions)&&x.regions.length<=n&&new Set(x.regions.map(r=>r[0])).size===x.regions.length,'Zones de page en double.');
    return {...v,regions:x.regions.map(r=>S.region(r,n))};
  }
  function timing(track,sum){
    return {schema:'turath-time-v1',sum,digest:track.digest,duration:track.duration,cues:track.cues};
  }
  function timings(text,track,sum){
    const map=JSON.parse(text);
    need(map?.schema==='turath-time-v1'&&map.sum===sum&&map.digest===track.digest&&Math.abs(map.duration-track.duration)<=100,'Ce minutage ne correspond pas au texte ou à la lecture choisie.');
    return S.check(map.cues,track.cues.length,track.duration);
  }
  async function seal(work,media,textAllowed=false){
    const data=await C.prepare(work.meta,work.text,work.mode);
    need(data.sum===media.sum,'La transcription a changé. Vérifie les repères avant le transfert.');
    verifySize(media);
    const parts=[],assets=[];
    for(const kind of ['audio','page'])for(const x of kind==='audio'?media.tracks:media.folios){
      need(x.credit.trim()&&x.rights.trim()&&x.origin.trim(),'Précise le crédit, la source et les droits de chaque média.');
      const item=clean(x,kind,data.count);
      need(await C.digest(await x.blob.arrayBuffer())===item.digest,'Fichier modifié · '+item.name);
      assets.push({...item,kind,bytes:x.blob.size});parts.push(x.blob);
    }
    need(assets.length||textAllowed,'Associe au moins une lecture ou une page.');
    const manifest={schema:1,meta:data.meta,text:data.text,mode:data.mode,sum:data.sum,assets};
    const bytes=new TextEncoder().encode(JSON.stringify(manifest));
    need(bytes.length<=12*C.MiB,'Le manifeste dépasse 12 Mio.');
    const prefix=magic+String(bytes.length).padStart(8,'0')+await C.digest(bytes);
    return new Blob([prefix,bytes,...parts],{type:'application/octet-stream'});
  }
  async function open(blob,textAllowed=false){
    need(blob.size>80&&blob.size<=max+12*C.MiB+80,'Taille du paquet invalide.');
    const prefix=await blob.slice(0,80).text(),len=Number(prefix.slice(8,16));
    need(prefix.startsWith(magic)&&/^\d{8}$/.test(prefix.slice(8,16))&&len<=12*C.MiB&&len>0,'Ce fichier n’est pas une édition TURÂTH.');
    const bytes=await blob.slice(80,80+len).arrayBuffer();
    need(await C.digest(bytes)===prefix.slice(16),'La notice ou les repères ont changé depuis le transfert.');
    const m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    need(m?.schema===1&&Array.isArray(m.assets)&&(m.assets.length||textAllowed)&&m.assets.length<=68,'Structure incompatible.');
    const item=await C.prepare(m.meta,m.text,m.mode),media=empty(item.sum);
    need(item.sum===m.sum,'Empreinte du texte incorrecte.');
    let pos=80+len;
    const seen=new Set();
    for(const x of m.assets){
      need(['audio','page'].includes(x.kind)&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&pos+x.bytes<=blob.size,'Média incomplet.');
      const meta=clean(x,x.kind,item.count),part=blob.slice(pos,pos+x.bytes);
      const type=await sniff(part,x.kind);
      need(meta.credit&&meta.rights&&meta.origin,'Crédit, source ou droits du média absents.');
      need(!seen.has(meta.digest)&&await C.digest(await part.arrayBuffer())===meta.digest,'Média en double ou altéré.');
      seen.add(meta.digest);
      (x.kind==='audio'?media.tracks:media.folios).push({...meta,blob:part.slice(0,part.size,type)});
      pos+=x.bytes;
    }
    need(pos===blob.size,'Données supplémentaires dans le fichier.');
    verifySize(media);
    return {item,media};
  }
  // The directory binds the order, offsets and each child's manifest checksum.
  // Independent bounded editions allow incremental verification without unzipping.
  const signature='TURSET1\n',setLimit=140*C.MiB;
  async function collection(entries,tick=()=>{}){
    need(entries.length>0&&entries.length<=40,'Choisis de 1 à 40 œuvres par collection multimédia.');
    const children=[],directory=[],known=new Set();
    let size=0,bytes=0;
    for(const {work,media} of entries){
      try{
        const data=await C.prepare(work.meta,work.text,work.mode);
        need(!known.has(data.key),'Cette même édition figure deux fois dans la sélection.');
        known.add(data.key);
        bytes+=new Blob([data.text]).size;
        need(bytes<=24*C.MiB,'Réduis la sélection à 24 Mio de transcriptions.');
        const part=await seal(data,media||empty(data.sum),true);
        size+=part.size;
        need(size<=setLimit,'Collection supérieure à 140 Mio. Réduis la sélection.');
        directory.push([part.size,await part.slice(16,80).text()]);
        children.push(part);tick(children.length);
      }catch(err){throw Error(work.meta.title+' · '+err.message)}
    }
    const header=JSON.stringify(directory);
    const result=new Blob([signature,String(header.length).padStart(8,'0'),await C.digest(header),header,...children],{type:'application/octet-stream'});
    need(result.size<=setLimit,'Collection supérieure à 140 Mio. Réduis la sélection.');
    return result;
  }
  async function receive(blob){
    const pre=await blob.slice(0,80).text();
    if(!pre.startsWith(signature))return [await open(blob)];
    const n=Number(pre.slice(8,16));
    need(blob.size<=setLimit&&/^\d{8}$/.test(pre.slice(8,16))&&n>0&&n<=4200,'Index multimédia illisible.');
    const raw=await blob.slice(80,80+n).text();
    need(await C.digest(raw)===pre.slice(16),'Index de collection altéré.');
    const directory=JSON.parse(raw);
    need(Array.isArray(directory)&&directory.length>0&&directory.length<=40,'Collection trop grande ou vide.');
    const result=[],keys=new Set();
    let pos=80+n,bytes=0;
    for(const rec of directory){
      need(Array.isArray(rec)&&rec.length===2&&Number.isSafeInteger(rec[0])&&rec[0]>80&&pos+rec[0]<=blob.size,'Édition incomplète.');
      const child=blob.slice(pos,pos+rec[0]);pos+=rec[0];
      need(await child.slice(16,80).text()===rec[1],'Ordre des éditions modifié.');
      const {item,media}=await open(child,true);
      bytes+=new Blob([item.text]).size;
      need(!keys.has(item.key)&&bytes<=24*C.MiB,'Doublon ou trop de transcriptions dans la collection.');
      keys.add(item.key);
      result.push({item,media:media.tracks.length||media.folios.length?media:null});
    }
    need(pos===blob.size,'Fin de collection incorrecte.');
    return result;
  }
  return {empty,mediaFile,verifySize,total,seal,open,timing,timings,collection,receive};
})();
if(typeof module!=='undefined')module.exports=MediaEdition;
