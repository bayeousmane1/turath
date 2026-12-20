/* Oral archives: participants and their consent history, segments by language and speaker, selective
   withdrawal, chapters over long sessions, reversible listening treatments and the field inventory.
   Pure functions, testable without a page. Times are seconds (numbers with millisecond precision). */
const Oral=(()=>{
  'use strict';
  const SCOPES=[['ecoute','Écoute dans les archives de cet appareil'],['communaute','Partage dans la communauté'],['publication','Publication ouverte']];
  const STATUS={accorde:'Accordé',restreint:'Restreint',retire:'Retiré',attente:'En attente'};
  const FORMS=[['ecrit','Formulaire signé'],['oral','Accord oral enregistré'],['temoin','Accord devant témoin'],['representant','Accord d’un représentant']];
  const ROLES=[['enseignant','Enseignant ou enseignante'],['eleve','Élève'],['intervenant','Intervenant'],['traducteur','Traducteur ou traductrice'],['interprete','Interprète'],['collecteur','Collecteur ou collectrice']];
  const LANGS=[['fr','Français'],['ar','Arabe'],['wo','Wolof'],['ff','Pulaar'],['srr','Sérère'],['mnk','Mandinka'],['snk','Soninké'],['dyo','Diola'],['en','Anglais'],['und','Autre ou indéterminée']];
  const langLabel=c=>(LANGS.find(l=>l[0]===c)||[c,c])[1];
  const round=t=>Math.round(t*1000)/1000;
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const str=(v,max)=>String(v??'').replace(/\r\n?/g,'\n').trim().slice(0,max);

  // ---- Time ----
  function clock(t,{ms=false}={}){
    t=Math.max(0,Number(t)||0);
    const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=Math.floor(t%60),f=Math.round((t-Math.floor(t))*1000);
    const base=(h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s).padStart(2,'0');
    return ms?base+'.'+String(f===1000?999:f).padStart(3,'0'):base;
  }
  function vttTime(t){
    t=Math.max(0,Number(t)||0);
    const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=Math.floor(t%60),f=Math.min(999,Math.round((t-Math.floor(t))*1000));
    return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(f).padStart(3,'0');
  }
  // "1:02:03.5", "62:03", "3723" or "3723,5" → seconds.
  function parseTime(v){
    const s=String(v??'').trim().replace(',','.');
    if(!s)return null;
    if(/^\d+(\.\d+)?$/.test(s))return round(Number(s));
    const m=/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if(!m)return null;
    const h=Number(m[1]||0),mi=Number(m[2]),se=Number(m[3]);
    if(mi>59&&m[1]!==undefined||se>=60)return null;
    return round(h*3600+mi*60+se);
  }

  // ---- Participants and consent ----
  // The last entry of the history is the current consent; nothing is ever rewritten.
  function consentOf(p){const h=p?.consents||[];return h.length?h[h.length-1]:{status:'attente',scopes:[],at:''}}
  function consentEntry(input,{who='',now=new Date()}={}){
    const status=String(input.status||'');
    need(STATUS[status],'Choisis un état du consentement.');
    const scopes=status==='retire'?[]:SCOPES.map(s=>s[0]).filter(s=>[].concat(input.scopes||[]).includes(s));
    if(status==='accorde'||status==='restreint')need(scopes.length,'Coche au moins un usage autorisé.');
    const form=FORMS.some(f=>f[0]===input.form)?input.form:'';
    if(status!=='attente')need(form,'Indique comment l’accord a été recueilli.');
    const reason=str(input.reason,600);
    if(status==='retire')need(reason.length>=3,'Indique le motif ou la demande à l’origine du retrait.');
    return {at:now.toISOString(),status,scopes,form,witness:str(input.witness,120),by:str(who,120),reason,note:str(input.note,600)};
  }
  // Pending consent lets the archivist listen while documenting; nothing is shared before an explicit agreement.
  function allows(p,scope){
    const c=consentOf(p);
    if(c.status==='retire')return false;
    if(c.status==='attente')return scope==='ecoute';
    return c.scopes.includes(scope);
  }
  function person(input,old=null){
    const name=str(input.name,120);
    need(name,'Indique le nom ou la désignation de la personne.');
    const languages=LANGS.map(l=>l[0]).filter(l=>[].concat(input.languages||[]).includes(l));
    return {name,alias:str(input.alias,80),roles:ROLES.map(r=>r[0]).filter(r=>[].concat(input.roles||[]).includes(r)),languages,
      contact:str(input.contact,200),note:str(input.note,600),consents:old?.consents||[]};
  }
  // Shared documents never carry a civil name unless the person agreed to publication under it.
  function displayName(p,scope,n=1){
    if(!p)return 'Intervenant non identifié';
    if(scope==='ecoute')return p.name;
    return p.alias||('Intervenant '+n);
  }

  // ---- Segments ----
  function segment(input,duration){
    const start=parseTime(input.start),end=parseTime(input.end);
    need(start!==null&&end!==null,'Début ou fin illisible. Écris par exemple 1:02.5.');
    need(end>start,'La fin doit suivre le début.');
    need(end-start>=0.2,'Un segment dure au moins 0,2 s.');
    if(duration)need(start<duration&&end<=duration+0.5,'Le segment dépasse la durée de l’enregistrement ('+clock(duration)+').');
    return {id:input.id||'',start,end:duration?Math.min(end,round(duration)):end,speaker:str(input.speaker,64),lang:LANGS.some(l=>l[0]===input.lang)?input.lang:'und',text:str(input.text,4000)};
  }
  const sorted=list=>[...list].sort((a,b)=>a.start-b.start||a.end-b.end);
  // Same speaker overlapping is an error; two voices at once is a fact worth flagging, not an error.
  function overlaps(segs){
    const out=[],list=sorted(segs);
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length&&list[j].start<list[i].end;j++){
      const a=list[i],b=list[j];
      out.push({a:a.id,b:b.id,from:b.start,to:Math.min(a.end,b.end),same:a.speaker===b.speaker&&!!a.speaker});
    }
    return out;
  }
  function merged(ranges){
    const out=[];
    for(const r of [...ranges].sort((a,b)=>a.start-b.start)){
      const last=out[out.length-1];
      if(last&&r.start<=last.end+0.05)last.end=Math.max(last.end,r.end);else out.push({start:r.start,end:r.end});
    }
    return out;
  }
  const peopleMap=people=>people instanceof Map?people:new Map((people||[]).map(p=>[p.id,p.data||p]));
  // Ranges silenced during playback: every segment of a voice that may no longer be heard.
  function masks(segs,people){
    const map=peopleMap(people);
    return merged(segs.filter(s=>!s.speaker||!map.has(s.speaker)?false:!allows(map.get(s.speaker),'ecoute')).map(s=>({start:s.start,end:s.end})));
  }
  // Where playback must jump to when it enters a masked range, or null.
  function skip(t,ranges){for(const r of ranges)if(t>=r.start-0.02&&t<r.end)return r.end;return null}
  // Segments whose text may appear in a document for the given use. Unattributed speech stays internal.
  function visible(segs,people,scope){
    const map=peopleMap(people);
    return sorted(segs).filter(s=>{const p=map.get(s.speaker);return p?allows(p,scope):scope==='ecoute'});
  }
  function coverage(segs,people){
    const map=peopleMap(people),byLang=new Map(),bySpeaker=new Map();
    for(const s of segs){
      if(!byLang.has(s.lang))byLang.set(s.lang,[]);byLang.get(s.lang).push(s);
      if(!bySpeaker.has(s.speaker))bySpeaker.set(s.speaker,[]);bySpeaker.get(s.speaker).push(s);
    }
    const total=list=>merged(list).reduce((a,r)=>a+r.end-r.start,0);
    return {
      languages:[...byLang].map(([lang,list])=>({lang,label:langLabel(lang),seconds:round(total(list)),count:list.length})).sort((a,b)=>b.seconds-a.seconds),
      speakers:[...bySpeaker].map(([id,list])=>({id,name:map.get(id)?.name||'Non attribué',seconds:round(total(list)),count:list.length,status:map.has(id)?consentOf(map.get(id)).status:'attente'})).sort((a,b)=>b.seconds-a.seconds),
      covered:round(total(segs))
    };
  }
  const vttText=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/-->/g,'--&gt;');
  // Speaker numbering is stable within one export so pseudonymous documents stay readable.
  function numbering(segs){const n=new Map();for(const s of sorted(segs))if(!n.has(s.speaker))n.set(s.speaker,n.size+1);return n}
  function exportVtt(rec,segs,people,scope){
    const map=peopleMap(people),list=visible(segs,map,scope),n=numbering(list);
    const head=`WEBVTT - ${vttText(rec.title||'Enregistrement').replace(/\n/g,' ')}\n\nNOTE Usage : ${SCOPES.find(s=>s[0]===scope)?.[1]||scope}. Segments retirés ou non autorisés exclus.\n`;
    return head+list.map((s,i)=>`\n${i+1}\n${vttTime(s.start)} --> ${vttTime(s.end)}\n<v ${vttText(displayName(map.get(s.speaker),scope,n.get(s.speaker)))}><lang ${s.lang}>${vttText(s.text||'…')}</lang></v>\n`).join('');
  }
  function exportRows(segs,people,scope){
    const map=peopleMap(people),list=visible(segs,map,scope),n=numbering(list);
    return list.map(s=>[clock(s.start,{ms:true}),clock(s.end,{ms:true}),(s.end-s.start).toFixed(1),displayName(map.get(s.speaker),scope,n.get(s.speaker)),langLabel(s.lang),s.text]);
  }
  function exportMarkdown(rec,segs,people,scope,chapters=[]){
    const map=peopleMap(people),list=visible(segs,map,scope),n=numbering(list),parts=chapterRanges(chapters,rec.duration||0);
    const lines=[`# ${rec.title||'Enregistrement'}`,'',`- Cote : ${rec.code||'—'}`,`- Date : ${rec.date||'—'}`,`- Usage : ${SCOPES.find(s=>s[0]===scope)?.[1]||scope}`,'- Les interventions retirées ou non autorisées pour cet usage sont exclues.',''];
    let c=-1;
    for(const s of list){
      while(parts.length&&c+1<parts.length&&s.start>=parts[c+1].start){c++;lines.push('',`## ${parts[c].title||'Chapitre '+(c+1)} (${clock(parts[c].start)})`,'')}
      lines.push(`[${clock(s.start)}] **${displayName(map.get(s.speaker),scope,n.get(s.speaker))}** (${langLabel(s.lang)}) : ${String(s.text||'…').replace(/\n+/g,' ')}`);
    }
    return lines.join('\n')+'\n';
  }

  // ---- Chapters: a partition of the recording, stored by start time only ----
  function chapterRanges(chapters,duration){
    const list=[...(chapters||[])].sort((a,b)=>a.start-b.start);
    return list.map((c,i)=>({...c,end:i+1<list.length?list[i+1].start:duration}));
  }
  // Boundaries every `every` seconds, moved to the nearest pause within a window when one is known.
  function proposeChapters(duration,every,pauses=[],{window=null}={}){
    need(duration>0,'Durée inconnue : écoute le début de l’enregistrement puis réessaie.');
    need(every>=60,'Choisis des chapitres d’au moins une minute.');
    const w=window??Math.min(120,every/4),out=[{start:0,source:'debut'}];
    for(let t=every;t<duration-every/3;t+=every){
      const near=pauses.filter(p=>Math.abs(p.at-t)<=w).sort((a,b)=>Math.abs(a.at-t)-Math.abs(b.at-t)||b.length-a.length)[0];
      const at=round(near?near.at:t);
      if(at-out[out.length-1].start>=30)out.push({start:at,source:near?'pause':'duree'});
    }
    return out;
  }
  function splitAt(chapters,t,duration){
    t=round(t);
    need(t>0&&t<duration,'Place la lecture à l’intérieur de l’enregistrement.');
    const parts=chapterRanges(chapters,duration),cur=parts.find(c=>t>=c.start&&t<c.end);
    need(cur,'Aucun chapitre à cet instant.');
    need(t-cur.start>=5&&cur.end-t>=5,'Trop près d’une limite existante (moins de 5 s).');
    return t;
  }
  function moveStart(chapters,id,t,duration){
    const list=[...chapters].sort((a,b)=>a.start-b.start),i=list.findIndex(c=>c.id===id);
    need(i>0,'Le premier chapitre commence toujours au début.');
    const lo=list[i-1].start+5,hi=(i+1<list.length?list[i+1].start:duration)-5;
    need(t>=lo&&t<=hi,'La nouvelle limite doit rester entre '+clock(lo)+' et '+clock(hi)+'.');
    return round(t);
  }
  function exportChaptersVtt(rec,chapters){
    const parts=chapterRanges(chapters,rec.duration||0);
    return `WEBVTT - Chapitres · ${vttText(rec.title||'Enregistrement').replace(/\n/g,' ')}\n`+parts.map((c,i)=>`\nchapitre-${i+1}\n${vttTime(c.start)} --> ${vttTime(c.end)}\n${vttText(c.title||'Chapitre '+(i+1))}\n`).join('');
  }

  // ---- Audio analysis without decoding a whole session ----
  // Reads a RIFF/WAVE header: PCM 8/16/24/32 bits or float 32 bits, plain or extensible.
  function wavInfo(bytes){
    const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    const tag=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
    if(b.length<44||tag(0)!=='RIFF'||tag(8)!=='WAVE')return null;
    let o=12,fmt=null;
    while(o+8<=b.length){
      const id=tag(o),size=v.getUint32(o+4,true),body=o+8;
      if(id==='fmt '&&body+16<=b.length){
        let format=v.getUint16(body,true);
        const channels=v.getUint16(body+2,true),rate=v.getUint32(body+4,true),align=v.getUint16(body+12,true),bits=v.getUint16(body+14,true);
        if(format===0xFFFE&&size>=40&&body+26<=b.length)format=v.getUint16(body+24,true);
        fmt={format,channels,rate,align,bits};
      }else if(id==='data'){
        if(!fmt||![1,3].includes(fmt.format)||!fmt.channels||!fmt.rate||fmt.align!==fmt.channels*fmt.bits/8)return null;
        if(fmt.format===1&&![8,16,24,32].includes(fmt.bits)||fmt.format===3&&fmt.bits!==32)return null;
        return {...fmt,offset:body,bytes:size,duration:size/(fmt.rate*fmt.align)};
      }
      o=body+size+(size%2);
    }
    return null;
  }
  // Root mean square of each window of `frames` sample frames, all channels mixed, values 0..1.
  // A stride reads one frame in `stride`: enough for pause detection, far quicker on hours of sound.
  function rms(chunk,info,frames,stride=1){
    const b=chunk instanceof Uint8Array?chunk:new Uint8Array(chunk),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    const {channels,bits,format,align}=info,out=[],total=Math.floor(b.length/align);
    const read=format===3?(o=>v.getFloat32(o,true)):bits===16?(o=>v.getInt16(o,true)/32768):bits===8?(o=>(b[o]-128)/128):
      bits===24?(o=>{const x=b[o]|b[o+1]<<8|b[o+2]<<16;return (x&0x800000?x-0x1000000:x)/8388608}):(o=>v.getInt32(o,true)/2147483648);
    const step=bits/8;
    for(let f=0;f<total;f+=frames){
      const end=Math.min(total,f+frames);let sum=0,n=0;
      for(let i=f;i<end;i+=stride){let mix=0;for(let c=0;c<channels;c++)mix+=read(i*align+c*step);mix/=channels;sum+=mix*mix;n++}
      out.push(Math.sqrt(sum/Math.max(1,n)));
    }
    return out;
  }
  // Same measure on decoded samples (compressed files small enough to decode).
  function levels(samples,frames){
    const out=[];
    for(let f=0;f<samples.length;f+=frames){let sum=0;const end=Math.min(samples.length,f+frames);for(let i=f;i<end;i++)sum+=samples[i]*samples[i];out.push(Math.sqrt(sum/Math.max(1,end-f)))}
    return out;
  }
  // Pauses from window energies: quiet runs against the recording's own noise floor.
  function pauses(levels,windowSec,{min=0.7}={}){
    if(!levels.length)return [];
    const db=levels.map(x=>20*Math.log10(Math.max(x,1e-6))),q=[...db].sort((a,b)=>a-b);
    const floor=q[Math.floor(q.length*0.1)],loud=q[Math.floor(q.length*0.9)];
    if(loud-floor<10)return [];
    const limit=Math.min(floor+(loud-floor)*0.3,-28),out=[];
    let from=-1;
    for(let i=0;i<=db.length;i++){
      const quiet=i<db.length&&db[i]<limit;
      if(quiet&&from<0)from=i;
      if(!quiet&&from>=0){const len=(i-from)*windowSec;if(len>=min)out.push({at:round((from+i)/2*windowSec),length:round(len)});from=-1}
    }
    return out;
  }

  // ---- Reversible listening treatments ----
  const TREAT={highpass:[0,40,60,80,120,160],hum:[0,50,60],harmonics:[1,2,3,4],lowpass:[0,10000,8000,6000,4000],presence:[0,2,3,4,6],compress:['non','leger','fort'],gain:[-6,-3,0,3,6,9]};
  const NEUTRAL={highpass:0,hum:0,harmonics:2,lowpass:0,presence:0,compress:'non',gain:0};
  function treatment(p){
    const out={};
    for(const [k,allowed] of Object.entries(TREAT)){
      const raw=p?.[k],v=typeof allowed[0]==='number'?Number(raw):String(raw??'');
      out[k]=allowed.includes(v)?v:NEUTRAL[k];
    }
    return out;
  }
  const neutral=p=>JSON.stringify(treatment(p))===JSON.stringify(NEUTRAL);
  function describe(p){
    const t=treatment(p),parts=[];
    if(t.highpass)parts.push('passe-haut '+t.highpass+' Hz');
    if(t.hum)parts.push('réjection '+t.hum+' Hz'+(t.harmonics>1?' et '+(t.harmonics-1)+' harmonique'+(t.harmonics>2?'s':''):''));
    if(t.lowpass)parts.push('passe-bas '+t.lowpass/1000+' kHz');
    if(t.presence)parts.push('présence +'+t.presence+' dB');
    if(t.compress!=='non')parts.push('compression '+(t.compress==='leger'?'légère':'forte'));
    if(t.gain)parts.push('gain '+(t.gain>0?'+':'')+t.gain+' dB');
    return parts.length?parts.join(' · ').replace(/^./,c=>c.toUpperCase()):'Aucun traitement';
  }
  // History of parameter sets: undo and redo move a cursor, nothing is lost. Index 0 is the original.
  function history(h){
    const versions=Array.isArray(h?.versions)?h.versions:[];
    return {versions,current:Math.max(0,Math.min(versions.length,Number.isInteger(h?.current)?h.current:versions.length))};
  }
  function pushVersion(h,params,label,now=new Date()){
    const cur=history(h),t=treatment(params);
    need(!neutral(t),'Ces réglages ne changent rien : l’original reste la référence.');
    const prev=cur.current?cur.versions[cur.current-1].params:null;
    need(!prev||JSON.stringify(prev)!==JSON.stringify(t),'Ces réglages sont déjà ceux de la version en cours.');
    const versions=[...cur.versions,{n:cur.versions.length+1,at:now.toISOString(),params:t,label:str(label,120)||describe(t)}];
    return {versions,current:versions.length};
  }
  const undo=h=>{const c=history(h);return {...c,current:Math.max(0,c.current-1)}};
  const redo=h=>{const c=history(h);return {...c,current:Math.min(c.versions.length,c.current+1)}};
  const active=h=>{const c=history(h);return c.current?c.versions[c.current-1].params:{...NEUTRAL}};

  // ---- Blind comparison ----
  function abxOrder(n,rand=Math.random){return Array.from({length:n},()=>rand()<0.5?'A':'B')}
  // One-sided binomial probability of at least `k` right answers out of `n` by chance.
  function chance(k,n){
    let p=0,c=1;
    for(let i=0;i<=n;i++){if(i>=k)p+=c;c=c*(n-i)/(i+1)}
    return Math.min(1,p/2**n);
  }
  function verdict(k,n){
    const p=chance(k,n);
    if(n<6)return {p,text:'Trop peu d’essais pour conclure : fais-en au moins 8.'};
    return {p,text:p<=0.05?'Différence perçue à l’aveugle : le traitement s’entend.':'Pas de différence démontrée : le traitement n’est pas audible de façon fiable.'};
  }

  // ---- Field inventory ----
  const today=now=>now.toISOString().slice(0,10);
  function nextCode(codes,year){
    const used=new Set(codes),prefix='T-'+year+'-';
    for(let i=1;i<10000;i++){const c=prefix+String(i).padStart(3,'0');if(!used.has(c))return c}
    return prefix+Date.now();
  }
  function fieldItem(input,{duration=null}={}){
    const title=str(input.title,200),code=str(input.code,40);
    need(title,'Donne un titre à l’enregistrement.');
    need(/^[A-Za-z0-9][A-Za-z0-9._\/-]{0,39}$/.test(code),'Cote invalide : lettres, chiffres, points, tirets.');
    const date=str(input.date,10);
    need(!date||/^\d{4}-\d{2}-\d{2}$/.test(date),'Date au format AAAA-MM-JJ.');
    const embargo=str(input.embargo,10);
    need(!embargo||/^\d{4}-\d{2}-\d{2}$/.test(embargo),'Fin de restriction au format AAAA-MM-JJ.');
    return {code,title,date,place:str(input.place,64),placeText:str(input.placeText,160),collector:str(input.collector,120),equipment:str(input.equipment,200),
      languages:LANGS.map(l=>l[0]).filter(l=>[].concat(input.languages||[]).includes(l)),participants:[].concat(input.participants||[]).map(x=>str(x,64)).filter(Boolean).slice(0,60),
      restrictions:{embargo,community:!!input.community,noPublication:!!input.noPublication,note:str(input.restrictNote,400)},
      notes:str(input.notes,2000),duration:duration??null};
  }
  // What still needs attention for one recording.
  function fieldStatus(rec,people,now=new Date()){
    const map=peopleMap(people),ids=rec.participants||[];
    const states=ids.map(id=>map.has(id)?consentOf(map.get(id)).status:'attente');
    const consent=!ids.length?'aucun':states.includes('retire')?'retrait':states.every(s=>s==='accorde'||s==='restreint')?'complet':'incomplet';
    const r=rec.restrictions||{},embargo=r.embargo&&r.embargo>today(now)?r.embargo:'';
    return {consent,missing:ids.filter((id,i)=>states[i]==='attente').length,withdrawn:states.filter(s=>s==='retire').length,
      embargo,restricted:!!(embargo||r.community||r.noPublication),file:!!rec.file,segments:(rec.segments||[]).length,chapters:(rec.chapters||[]).length};
  }
  function loan(input){
    const item=str(input.item,160),owner=str(input.owner,120),due=str(input.due,10);
    need(item,'Décris le matériel.');
    need(owner,'Indique à qui le rendre.');
    need(/^\d{4}-\d{2}-\d{2}$/.test(due),'Date de retour au format AAAA-MM-JJ.');
    return {item,owner,due,out:str(input.out,10)||'',note:str(input.note,300),returned:''};
  }
  function loanState(l,now=new Date()){
    if(l.returned)return 'rendu';
    const t=today(now);
    if(l.due<t)return 'en-retard';
    const soon=new Date(now.getTime()+3*86400000).toISOString().slice(0,10);
    return l.due<=soon?'bientot':'en-cours';
  }

  return {SCOPES,STATUS,FORMS,ROLES,LANGS,langLabel,clock,vttTime,parseTime,consentOf,consentEntry,allows,person,displayName,
    segment,overlaps,merged,masks,skip,visible,coverage,exportVtt,exportRows,exportMarkdown,chapterRanges,proposeChapters,splitAt,moveStart,
    exportChaptersVtt,wavInfo,rms,levels,pauses,TREAT,NEUTRAL,treatment,neutral,describe,history,pushVersion,undo,redo,active,abxOrder,chance,verdict,
    nextCode,fieldItem,fieldStatus,loan,loanState};
})();
if(typeof module!=='undefined')module.exports=Oral;
