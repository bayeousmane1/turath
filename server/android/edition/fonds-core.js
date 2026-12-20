/* Editorial data only. No UI, identity claims or network access. */
const FondsCore=(()=>{
  'use strict';
  const MiB=1024*1024, format='turath-fonds-v1';
  const folders=[
    ['Mouridiyya','Cheikh Ahmadou Bamba','Mouride · Mourides · Khadim Rassoul'],
    ['Tijaniyya','El-Hadj Malick Sy','Tidjan · Tidiane · Tijane'],
    ['Tijaniyya','Baye Niass','Tidjan · Niassène · Ibrahim Niasse'],
    ['Qadiriyya','','Qadriyya · Qadiri'],
    ['Auteurs','Al-Ghazali','Ghazali · Ghazālī'],
    ['Auteurs','Ibn Arabi','Ibn ʿArabī']
  ];
  const states={draft:'Brouillon',submitted:'À relire',correction:'À corriger',reviewed:'Relu localement',withdrawn:'Retiré'};
  const actions={draft:['submitted','withdrawn'],submitted:['correction','reviewed','withdrawn'],correction:['submitted','withdrawn'],reviewed:['correction','withdrawn'],withdrawn:['draft']};
  const fields={title:'Titre',alt:'Autre titre ou graphie',folder:'Fonds',author:'Auteur ou attribution',lang:'Langue',genre:'Genre',source:'Source ou cote',edition:'Édition, date et pages',rights:'Droits et preuve par support',credit:'Traduction ou transcription',notes:'Variantes et incertitudes'};
  const tidy=(s,max=350)=>{
    if(typeof s!=='string'||s.length>max||s.includes('\0'))throw Error('Champ absent, illisible ou trop long.');
    return s.trim();
  };
  const clean=obj=>Object.fromEntries(Object.keys(fields).map(k=>[k,tidy(obj[k]??'',limit(k))]));
  const limit=k=>['source','rights','notes'].includes(k)?2000:350;
  const norm=t=>String(t??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const tokens=t=>norm(t).split(' ').filter(Boolean);
  function hits(hay,query){
    const text=norm(hay);
    return tokens(query).every(t=>text.includes(t));
  }
  function catalog(meta){
    const keys=folders.filter(([f,a])=>f===meta.folder&&(!a||meta.author===a)).map(x=>x[2]);
    return [meta.title,meta.alt,meta.folder,meta.author,meta.source,meta.lang,meta.genre,meta.edition,...keys].join(' ');
  }
  function passages(input,split='line'){
    const text=tidy(input,4*MiB).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    if(!['line','para','tsv','plain'].includes(split))throw Error('Découpage inconnu.');
    if(/[\u0001-\u0008\u000b\u000e-\u001f]/.test(text))throw Error('Format binaire. Utilise du texte brut.');
    const lines=text.split(split==='para'?/\n[ \t]*\n+/:/\n/).filter(v=>v.trim());
    if(!lines.length||lines.length>20000)throw Error('Prévoir entre 1 et 20 000 passages.');
    return lines.map((line,i)=>{
      const cols=split==='plain'?[line]:line.split(split==='tsv'?'\t':' | ');
      const [a,p='',t='']=cols.map(v=>v.trim());
      const refrain=split!=='plain'&&/^R:(?:\s|$)/i.test(a), original=refrain?a.slice(2).trim():a;
      if(!original||cols.length>3||cols.some(v=>v.length>10000))throw Error('Vérifie le passage '+(i+1)+' et ses trois colonnes. Essaie le mode texte seul.');
      return {text:original,phonetic:p,translation:t,refrain};
    });
  }
  const bytes=s=>new TextEncoder().encode(s);
  async function digest(data){
    const sum=await crypto.subtle.digest('SHA-256',typeof data==='string'?bytes(data):data);
    return Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('');
  }
  async function prepare(meta,text,mode){
    const m=clean(meta);
    if(!m.title||!m.folder||!m.author)throw Error('Ajoute un titre, un fonds et une attribution. Précise si elle est incertaine.');
    if(bytes(text).length>4*MiB)throw Error('Transcription supérieure à 4 Mio.');
    const rows=passages(text,mode);
    const sum=await digest(JSON.stringify(rows));
    const key=await digest(JSON.stringify([sum,m.folder,m.author,m.edition,m.source]));
    return {meta:m,text,mode,sum,key,count:rows.length,translated:rows.filter(r=>r.translation).length,
      phonetic:rows.filter(r=>r.phonetic).length,refrains:rows.filter(r=>r.refrain).length};
  }
  function missing(entry){
    return ['lang','edition','source','rights',...(entry.translated||entry.phonetic?['credit']:[])].filter(k=>!entry.meta[k]).map(k=>fields[k]);
  }
  function transition(entry,next,person='',reason=''){
    if(!actions[entry.status]?.includes(next))throw Error('Transition impossible.');
    if(['submitted','reviewed'].includes(next)&&missing(entry).length)throw Error('À documenter · '+missing(entry).join(', '));
    const who=tidy(person,180),why=tidy(reason,1000);
    if(['reviewed','correction','withdrawn'].includes(next)&&(!who||!why))throw Error('Précise le responsable et le motif.');
    return {...entry,status:next,seq:entry.seq+1,at:Date.now(),who,why};
  }
  function record(data,old=null){
    if(old?.status==='withdrawn')throw Error('Réintègre le dossier avant de le corriger.');
    const {text,...details}=data;
    const book={...details,id:old?.id||crypto.randomUUID(),rev:(old?.rev||0)+1,seq:(old?.seq||0)+1,at:Date.now(),status:'draft',who:'',why:''};
    return {book,version:{...book,text}};
  }
  async function pack(versions){
    if(!versions.length||versions.length>40)throw Error('Sélectionne 1 à 40 œuvres.');
    const items=versions.map(v=>({meta:clean(v.meta),mode:v.mode,text:v.text}));
    const json=JSON.stringify({schema:format,items,checksum:await digest(JSON.stringify(items))});
    if(bytes(json).length>8*MiB)throw Error('Lot supérieur à 8 Mio. Réduis la sélection.');
    return json;
  }
  async function unpack(raw){
    if(bytes(raw).length>8*MiB)throw Error('Lot supérieur à 8 Mio.');
    const obj=JSON.parse(raw);
    if(obj?.schema!==format||!Array.isArray(obj.items)||!obj.items.length||obj.items.length>40||
       await digest(JSON.stringify(obj.items))!==obj.checksum)throw Error('Lot incomplet, altéré ou incompatible.');
    const out=[];
    for(const v of obj.items)out.push(await prepare(v.meta,v.text,v.mode));
    return out;
  }
  // Index distinct tokens once. Common words alone never trigger a jump.
  function tracker(rows){
    const index=new Map(),lines=rows.map((r,i)=>{
      const words=tokens(r.text);
      for(const token of new Set(words)){
        if(!index.has(token))index.set(token,[]);
        index.get(token).push(i);
      }
      return words;
    });
    return input=>{
      const q=tokens(input).slice(-24);
      if(q.length<2||new Set(q).size<2)return [];
      const rare=[...new Set(q)].map(w=>index.get(w)||[]).filter(arr=>arr.length).sort((a,b)=>a.length-b.length);
      const pool=new Set(rare.slice(0,4).flatMap(a=>a.slice(0,600)));
      const ranked=[];
      for(const i of pool){
        const line=lines[i],needle=' '+q.join(' ')+' ',source=' '+line.join(' ')+' ';
        const exact=source.includes(needle);
        let longest=0;
        if(!exact){
          for(let a=0;a<q.length;a++)for(let b=q.length;b>=a+Math.max(2,Math.ceil(q.length*.6),longest+1);b--){
            if(source.includes(' '+q.slice(a,b).join(' ')+' ')){longest=b-a;break}
          }
        }
        if(exact||longest>=Math.max(2,Math.ceil(q.length*.6)))ranked.push({i,score:exact?1:longest/q.length,exact:exact&&rare[0].length<=600});
      }
      return ranked.sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,5);
    };
  }
  const certain=(list,input)=>list.length>0&&list[0].exact&&new Set(tokens(input)).size>=3&&list[1]?.score!==1;
  return {folders,fields,states,actions,limit,clean,norm,hits,catalog,passages,digest,prepare,missing,record,transition,pack,unpack,tracker,certain,MiB};
})();
if(typeof module!=='undefined')module.exports=FondsCore;
