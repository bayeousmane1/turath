/* Provenance, rights and attribution records. Pure functions: no storage, no network, no verdict.
   Uncertain dates keep their uncertainty from input to timeline. */
const Prov=(()=>{
  'use strict';
  const ROMAN={I:1,V:5,X:10,L:50,C:100,M:1000};
  const roman=s=>{let n=0;for(let i=0;i<s.length;i++){const v=ROMAN[s[i]],w=ROMAN[s[i+1]]||0;n+=v<w?-v:v}return n};
  // Tabular Islamic calendar: Julian day of 1 Muharram of year h.
  const jdHijri=h=>1948439.5+354*(h-1)+Math.floor((3+11*h)/30);
  function gregorianYear(jd){
    const z=Math.floor(jd+.5),a=Math.floor((z-1867216.25)/36524.25),b=z+1+a-Math.floor(a/4)+1524;
    const c=Math.floor((b-122.1)/365.25),d=Math.floor(365.25*c),e=Math.floor((b-d)/30.6001);
    const month=e<14?e-1:e-13;
    return month>2?c-4716:c-4715;
  }
  const hijriSpan=h=>[gregorianYear(jdHijri(h)),gregorianYear(jdHijri(h+1)-1)];
  const CIRCA=10,OPEN=40;
  // Parse a free date expression. Result: {lo,hi,kind,label,uncertain,open,cal} with inclusive years.
  function parseDate(input){
    const raw=String(input??'').trim().replace(/\s+/g,' ');
    if(!raw)return null;
    if(raw.length>80)throw Error('Date trop longue.');
    let s=raw.toLowerCase().normalize('NFKC').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0));
    let uncertain=false;
    if(/\?\s*$/.test(s)){uncertain=true;s=s.replace(/\s*\?\s*$/,'')}
    const out=(lo,hi,kind,label,extra={})=>{
      if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo>hi||lo<-3000||hi>2200)throw Error('Date hors limites : '+raw);
      return {lo,hi,kind,label:label+(uncertain&&!/\?$/.test(label)?' ?':''),uncertain,open:extra.open||'',cal:extra.cal||'g',point:extra.point??null,input:raw};
    };
    let m;
    // Hijri year, optionally with its Gregorian equivalent: 1325 h, 1325 AH, 1325 هـ, 1325/1907.
    if((m=s.match(/^(\d{1,4})\s*(?:h|ah|a\.h\.|hég\.?|hégire|هـ|ه)(?:\s*[/(]\s*(\d{3,4})\s*\)?)?$/))){
      const h=+m[1],[lo,hi]=hijriSpan(h);
      if(m[2]&&(+m[2]<lo-1||+m[2]>hi+1))throw Error('L’équivalent grégorien '+m[2]+' ne correspond pas à '+h+' H ('+lo+'-'+hi+').');
      return out(lo,hi,'hijri',h+' H ('+(lo===hi?lo:lo+'-'+hi)+')',{cal:'h'});
    }
    if((m=s.match(/^(\d{3,4})-(\d{2})-(\d{2})$/))){
      const y=+m[1],mo=+m[2],d=+m[3];
      if(mo<1||mo>12||d<1||d>31)throw Error('Date invalide : '+raw);
      return out(y,y,'exact',`${m[3]}/${m[2]}/${y}`,{point:y});
    }
    const MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    if((m=s.match(/^(?:(\d{1,2})(?:er)?\s+)?(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)\s+(\d{3,4})$/))){
      const y=+m[3],mo=MONTHS.findIndex(x=>x.normalize('NFD').replace(/\p{M}/gu,'')===m[2].normalize('NFD').replace(/\p{M}/gu,''))+1;
      if(m[1]&&(+m[1]<1||+m[1]>31))throw Error('Date invalide : '+raw);
      return out(y,y,'exact',(m[1]?+m[1]+' ':'')+MONTHS[mo-1]+' '+y,{point:y});
    }
    if((m=s.match(/^(?:~\s*|c\.\s*|ca\.?\s*|circa\s*|vers\s*|env\.?\s*|environ\s*)(\d{1,4})$/))||(m=s.match(/^(\d{1,4})\s*~$/))){
      const y=+m[1];return out(y-CIRCA,y+CIRCA,'circa','vers '+y,{point:y});
    }
    if((m=s.match(/^(?:entre\s*)?(\d{1,4})\s*(?:\/|-|–|\.\.|et|à)\s*(\d{1,4})$/))){
      let a=+m[1],b=+m[2];
      if(m[2].length<m[1].length)b=+(m[1].slice(0,m[1].length-m[2].length)+m[2]);
      if(a>b)throw Error('Intervalle inversé : '+raw);
      return out(a,b,'interval','entre '+a+' et '+b);
    }
    if((m=s.match(/^(?:avant|av\.|<|\.\.|au plus tard en|ante)\s*(\d{1,4})$/))||(m=s.match(/^(\d{1,4})\s*au plus tard$/))){
      const y=+m[1];return out(y-OPEN,y,'before','avant '+y,{open:'lo'});
    }
    if((m=s.match(/^(?:après|apr\.|>|au plus tôt en|post)\s*(\d{1,4})$/))||(m=s.match(/^(\d{1,4})\s*(?:\.\.|au plus tôt)$/))){
      const y=+m[1];return out(y,y+OPEN,'after','après '+y,{open:'hi'});
    }
    if((m=s.match(/^(?:années\s*)(\d{2,3})0$/))||(m=s.match(/^(\d{2,3})0s$/))){
      const y=+(m[1]+'0');return out(y,y+9,'decade','années '+y);
    }
    // Centuries: XIXe siècle, 19e s., début du XIXe, seconde moitié du 18e siècle, 19th century.
    if((m=s.match(/^(?:(début|milieu|fin|première moitié|1re moitié|seconde moitié|deuxième moitié|2e moitié)\s+(?:du\s+)?)?([ivxlcdm]+|\d{1,2})\s*(?:e|ème|eme|er|th|st|nd|rd)?\s*(?:siècle|siecle|s\.|century|c\.)$/))){
      const n=/^\d/.test(m[2])?+m[2]:roman(m[2].toUpperCase());
      if(!n||n>22)throw Error('Siècle inconnu : '+raw);
      const lo=(n-1)*100+1,hi=n*100,part=m[1]||'';
      const name=(n<40?toRoman(n):n)+'e siècle';
      const cuts={'début':[lo,lo+32],'milieu':[lo+33,lo+65],'fin':[lo+66,hi],'première moitié':[lo,lo+49],'1re moitié':[lo,lo+49],'seconde moitié':[lo+50,hi],'deuxième moitié':[lo+50,hi],'2e moitié':[lo+50,hi]};
      const [a,b]=part?cuts[part]:[lo,hi];
      const lab=part?(part.includes('moitié')?(part.startsWith('premi')||part.startsWith('1re')?'première moitié du ':'seconde moitié du '):part+' du ')+name:name;
      return out(a,b,'century',lab);
    }
    if((m=s.match(/^(-?\d{1,4})$/))){const y=+m[1];return out(y,y,uncertain?'uncertain':'exact',String(y),{point:y})}
    throw Error('Date non reconnue : « '+raw+' ». Exemples : 1907, vers 1907, 1907 ?, 1900/1910, avant 1900, XIXe siècle, 1325 H.');
  }
  function toRoman(n){
    const t=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let s='';for(const [v,r] of t)while(n>=v){s+=r;n-=v}return s;
  }
  const mid=d=>d.point??(d.lo+d.hi)/2;
  const byDate=(a,b)=>(a.date?0:1)-(b.date?0:1)||(a.date&&b.date?(mid(a.date)-mid(b.date))||(a.date.lo-b.date.lo):0);
  const overlaps=(a,b)=>a.lo<=b.hi&&b.lo<=a.hi;
  const safeDate=v=>{try{return parseDate(v)}catch{return null}};

  // Rights per support, territory and period.
  const SUPPORTS=[['texte','Texte'],['traduction','Traduction'],['audio','Audio'],['image','Image ou fac-similé'],['impression','Impression'],['diffusion','Diffusion en ligne']];
  const ISO=/^[A-Z]{2}$/;
  function territories(input){
    const list=String(input||'').toUpperCase().split(/[\s,;]+/).filter(Boolean);
    if(!list.length)throw Error('Indique au moins un territoire (codes pays SN, ML… ou MONDE).');
    if(list.includes('MONDE')||list.includes('*'))return ['*'];
    for(const c of list)if(!ISO.test(c))throw Error('Code pays invalide : '+c+'. Utilise deux lettres (SN, FR, MA).');
    return [...new Set(list)].sort();
  }
  const isoDay=v=>{
    if(!v)return '';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||isNaN(Date.parse(v+'T00:00:00Z')))throw Error('Date invalide : '+v+' (AAAA-MM-JJ).');
    return v;
  };
  function authorization(input){
    const holder=String(input.holder||'').trim();
    if(!holder)throw Error('Indique l’ayant droit ou le titulaire.');
    const supports=(input.supports||[]).filter(s=>SUPPORTS.some(x=>x[0]===s));
    if(!supports.length)throw Error('Coche au moins un support couvert.');
    const start=isoDay(input.start),end=isoDay(input.end);
    if(start&&end&&end<start)throw Error('La fin précède le début.');
    const proof=String(input.proof||'').trim();
    if(!proof)throw Error('Indique la preuve (contrat, lettre, courriel, référence d’archive).');
    return {holder:holder.slice(0,200),supports,territories:territories(input.territories),start,end,proof:proof.slice(0,1000),
      conditions:String(input.conditions||'').trim().slice(0,1500),copies:[...new Set(input.copies||[])].slice(0,2000)};
  }
  const days=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  function rightState(auth,{date,territory,support}){
    if(auth.start&&date<auth.start)return {ok:false,code:'future',why:'commence le '+auth.start};
    if(auth.end&&date>auth.end)return {ok:false,code:'expired',why:'expirée le '+auth.end};
    if(territory&&!auth.territories.includes('*')&&!auth.territories.includes(territory))return {ok:false,code:'territory',why:'territoire '+territory+' non couvert'};
    if(support&&!auth.supports.includes(support))return {ok:false,code:'support',why:'support « '+support+' » non couvert'};
    const left=auth.end?days(date,auth.end):Infinity;
    return {ok:true,code:'active',left,why:auth.end?'valable jusqu’au '+auth.end:'sans date de fin'};
  }
  // copies: [{id,title,kind,supports:[...]}]. Every copy needs an active authorization for each of its supports.
  function review(auths,copies,{date,territory='',horizon=90}){
    isoDay(date);
    const out=[];
    for(const c of copies){
      const linked=auths.filter(a=>a.data.copies.includes(c.id));
      const reasons=[];let soon=null;
      if(!linked.length)reasons.push('aucune autorisation rattachée');
      else for(const sup of c.supports){
        const covering=linked.filter(a=>a.data.supports.includes(sup));
        if(!covering.length){reasons.push(sup+' : aucune autorisation pour ce support');continue}
        const states=covering.map(a=>({a,s:rightState(a.data,{date,territory,support:sup})}));
        const good=states.filter(x=>x.s.ok);
        if(!good.length)reasons.push(sup+' : '+[...new Set(states.map(x=>x.s.why))].join(' ; '));
        else{const best=Math.max(...good.map(x=>x.s.left));if(best<=horizon&&(soon===null||best<soon))soon=best}
      }
      if(reasons.length)out.push({copy:c,level:'reexaminer',reasons});
      else if(soon!==null)out.push({copy:c,level:'bientot',reasons:['expire dans '+soon+' jour'+(soon>1?'s':'')]});
    }
    return out.sort((a,b)=>(a.level==='reexaminer'?0:1)-(b.level==='reexaminer'?0:1)||a.copy.title.localeCompare(b.copy.title,'fr'));
  }

  // Contested attributions: opinions are juxtaposed, never merged into a certainty.
  const DEGREES=[['affirmee','Affirmée par l’auteur de l’avis'],['probable','Probable'],['possible','Possible'],['douteuse','Douteuse'],['rejetee','Rejetée']];
  const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function opinion(input){
    const by=String(input.by||'').trim(),attribution=String(input.attribution||'').trim();
    if(!by)throw Error('Un avis doit être signé : indique son auteur.');
    if(!attribution)throw Error('Indique l’attribution examinée.');
    if(!DEGREES.some(d=>d[0]===input.degree))throw Error('Choisis un degré.');
    const refs=(input.refs||[]).map(r=>({text:String(r.text||'').trim().slice(0,600),locator:String(r.locator||'').trim().slice(0,200)})).filter(r=>r.text);
    if(!refs.length)throw Error('Ajoute au moins une référence vérifiable (source, page, folio).');
    return {by:by.slice(0,200),role:String(input.role||'').trim().slice(0,200),attribution:attribution.slice(0,300),degree:input.degree,refs:refs.slice(0,20),
      argument:String(input.argument||'').trim().slice(0,4000),at:input.at||new Date().toISOString().slice(0,10)};
  }
  const canonical=o=>JSON.stringify([o.by,o.role,o.attribution,o.degree,o.refs.map(r=>[r.text,r.locator]),o.argument,o.at]);
  function attributionState(declared,opinions){
    if(!opinions.length)return {code:'non-examinee',label:'Attribution déclarée, non examinée',detail:'Aucun avis signé n’est encore joint.'};
    const d=fold(declared),cands=new Map();
    let rejectsDeclared=false;
    for(const o of opinions){
      const k=fold(o.attribution);
      if(o.degree==='rejetee'){if(k===d)rejectsDeclared=true;continue}
      if(!cands.has(k))cands.set(k,{name:o.attribution,ops:[]});
      cands.get(k).ops.push(o);
    }
    const names=[...cands.values()];
    if(names.length>1||rejectsDeclared||(names.length===1&&fold(names[0].name)!==d&&d))
      return {code:'contestee',label:'Attribution contestée',detail:(names.length?names.map(n=>n.name+' ('+n.ops.length+' avis)').join(' · '):'')+(rejectsDeclared?(names.length?' · ':'')+'attribution déclarée rejetée par au moins un avis':'')};
    if(!names.length)return {code:'contestee',label:'Attribution contestée',detail:'Les avis rejettent sans proposer d’autre attribution.'};
    const order=DEGREES.map(x=>x[0]);
    const weakest=names[0].ops.map(o=>o.degree).sort((a,b)=>order.indexOf(b)-order.indexOf(a))[0];
    const signers=new Set(names[0].ops.map(o=>fold(o.by))).size;
    if(weakest==='affirmee'&&signers>=2)return {code:'concordante',label:'Avis concordants',detail:signers+' signataires affirment la même attribution. Cela reste un état documentaire, pas une certification.'};
    return {code:'incertaine',label:'Attribution incertaine',detail:'Degré le plus faible exprimé : '+DEGREES.find(x=>x[0]===weakest)[1].toLowerCase()+(signers<2?' · un seul signataire':'')+'.'};
  }

  // Provenance chain: custody, places, dates and digitisation events with their evidence.
  const EVENTS=[['copie','Copie ou composition'],['possession','Possession attestée'],['acquisition','Acquisition ou achat'],['don','Don'],['heritage','Héritage'],['depot','Dépôt'],['pret','Prêt'],['restauration','Restauration'],['numerisation','Numérisation'],['transcription','Transcription'],['perte','Perte ou disparition'],['redecouverte','Redécouverte']];
  const EVIDENCE=[['vu','Document vu (colophon, ex-libris, cachet)'],['registre','Registre ou catalogue'],['mention','Mention dans une source'],['temoignage','Témoignage oral recueilli'],['hypothese','Hypothèse de travail']];
  const CUSTODY=new Set(['copie','possession','acquisition','don','heritage','depot','redecouverte']);
  function chain(events){
    const list=events.map(e=>({...e,date:safeDate(e.when)})).sort(byDate);
    const warnings=[];
    const copy=list.find(e=>e.type==='copie'&&e.date);
    for(const e of list){
      const name=(EVENTS.find(x=>x[0]===e.type)||['',e.type])[1];
      if(!e.ref)warnings.push({id:e.id,msg:name+' sans référence vérifiable.'});
      if(e.evidence==='hypothese')warnings.push({id:e.id,msg:name+' : hypothèse à confirmer.'});
      if(e.when&&!e.date)warnings.push({id:e.id,msg:name+' : date illisible « '+e.when+' ».'});
      if(!e.when)warnings.push({id:e.id,msg:name+' sans date.'});
      if(copy&&e!==copy&&e.date&&e.date.hi<copy.date.lo)warnings.push({id:e.id,msg:name+' daté avant la copie ('+copy.date.label+').'});
      if(e.type==='numerisation'&&!e.agent)warnings.push({id:e.id,msg:'Numérisation sans opérateur ni institution.'});
    }
    const custody=list.filter(e=>CUSTODY.has(e.type)&&e.date);
    for(let i=1;i<custody.length;i++){
      const a=custody[i-1],b=custody[i];
      if(a.date.kind==='exact'&&b.date.kind==='exact'&&a.date.lo===b.date.lo&&a.agent&&b.agent&&fold(a.agent)!==fold(b.agent)&&a.type!=='copie')
        warnings.push({id:b.id,msg:'Deux détenteurs différents la même année ('+a.date.label+') : '+a.agent+' et '+b.agent+'.'});
      const gap=b.date.lo-a.date.hi;
      if(gap>50)warnings.push({id:b.id,msg:'Aucun détenteur connu sur environ '+gap+' ans avant '+(b.agent||'cet événement')+'.'});
    }
    // Holders in order, each until the next custody change.
    const holders=custody.filter(e=>e.agent).map((e,i,arr)=>({agent:e.agent,from:e.date.label,until:arr[i+1]?arr[i+1].date.label:'',place:e.place||'',type:e.type}));
    return {events:list,warnings,holders};
  }

  // Name authority: variants across scripts, homonyms kept apart.
  const TITLES=/^(cheikh|cheikhouna|shaykh|sheikh|cheick|serigne|seriñ|el|al|elhadj|elhadji|el-hadj|hadj|hajj|hadji|haji|seydi|sidi|mame|maam|imam|ustaz|oustaz|thierno|tierno|ceerno)$/;
  const AR_TITLES=/^(الشيخ|شيخ|سيدي|الحاج|الإمام|الامام|السيد|سرين)$/;
  function nameKey(s){
    const words=fold(s).split(' ').filter(w=>w&&!TITLES.test(w)&&!AR_TITLES.test(w));
    return words.join(' ');
  }
  const AR={'ا':'','أ':'','إ':'','آ':'','ء':'','ئ':'y','ؤ':'w','ب':'b','ت':'t','ث':'t','ج':'j','ح':'','خ':'k','د':'d','ذ':'d','ر':'r','ز':'z','س':'s','ش':'s','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'','غ':'g','ف':'f','ق':'k','ك':'k','ل':'l','م':'m','ن':'n','ه':'','ة':'','و':'w','ي':'y','ى':'','ڤ':'f','پ':'b','ݒ':'b','ڠ':'g','ݧ':'n','ۑ':'n'};
  // Consonant skeleton shared by Latin and Arabic spellings: Amadou, Ahmad and أحمد give "md".
  // Weak consonants (h, ḥ, ʿ, hamza) and vowels are dropped; French di+vowel reads as j (Diop, جوب).
  function skeleton(s){
    const k=nameKey(s);
    let out='';
    for(const w of k.split(' ')){
      let t='';
      if(/[\u0600-\u06ff]/.test(w)){for(const ch of w.replace(/^ال/,''))t+=AR[ch]??''}
      else t=w.replace(/^(al|el)-?/,'').replace(/dj|di(?=[aeiou])/g,'j').replace(/kh/g,'k').replace(/sh|ch/g,'s').replace(/th|dh/g,'t').replace(/gh/g,'g').replace(/q|c(?=[aou])|ck/g,'k').replace(/x/g,'k').replace(/ou/g,'w').replace(/v/g,'f').replace(/p/g,'b').replace(/ñ/g,'n').replace(/h/g,'').replace(/[aeiouy]/g,'').replace(/(.)\1+/g,'$1');
      t=t.replace(/[wy]/g,'').replace(/(.)\1+/g,'$1');
      if(t)out+=(out?' ':'')+t;
    }
    return out;
  }
  function forms(p){return [p.name,...(p.variants||[]).map(v=>v.form)].filter(Boolean)}
  function nameMatches(query,persons,{min=.55}={}){
    const qk=nameKey(query),qs=skeleton(query);
    if(!qk)return [];
    return persons.map(p=>{
      let best=0,why='';
      for(const f of forms(p.data||p)){
        const k=nameKey(f),sk=skeleton(f);
        let sc=k===qk?1:sk&&sk===qs?.82:0;
        if(!sc&&k&&qk){const a=new Set(k.split(' ')),b=qk.split(' ');const inter=b.filter(x=>a.has(x)).length;sc=inter?.4+.4*inter/Math.max(a.size,b.length):0}
        if(sc>best){best=sc;why=f}
      }
      return {person:p,score:+best.toFixed(2),form:why};
    }).filter(x=>x.score>=min).sort((a,b)=>b.score-a.score);
  }
  // Groups of distinct records that share a form or skeleton. They are shown side by side, never merged.
  function homonyms(persons){
    const by=new Map();
    for(const p of persons)for(const f of forms(p.data||p)){
      for(const key of new Set([nameKey(f),skeleton(f)].filter(Boolean))){
        if(!by.has(key))by.set(key,new Set());by.get(key).add(p.id);
      }
    }
    const seen=new Set(),groups=[];
    for(const [key,ids] of by){
      if(ids.size<2)continue;
      const sig=[...ids].sort().join('|');
      if(seen.has(sig))continue;seen.add(sig);
      groups.push({key,ids:[...ids]});
    }
    return groups;
  }
  function person(input){
    const name=String(input.name||'').trim();
    if(!name)throw Error('Indique la forme retenue du nom.');
    const status=input.status==='verifiee'?'verifiee':'a-verifier';
    const proof=String(input.proof||'').trim(),verifier=String(input.verifier||'').trim();
    if(status==='verifiee'&&(!proof||!verifier))throw Error('Une personne vérifiée exige une référence et le nom de la personne qui vérifie.');
    const variants=(input.variants||[]).map(v=>({form:String(v.form||'').trim().slice(0,200),source:String(v.source||'').trim().slice(0,300)})).filter(v=>v.form);
    return {name:name.slice(0,200),variants:variants.slice(0,80),dates:String(input.dates||'').trim().slice(0,80),places:String(input.places||'').trim().slice(0,300),
      roles:String(input.roles||'').trim().slice(0,300),ids:String(input.ids||'').trim().slice(0,300),distinct:String(input.distinct||'').trim().slice(0,1000),
      status,proof:proof.slice(0,1000),verifier:verifier.slice(0,200)};
  }

  // Places: a sensitive place never leaves the device with its name or coordinates.
  const MASKS=[['region','Garder la région et le pays'],['country','Garder le pays seulement'],['hidden','Tout masquer']];
  function place(input){
    const name=String(input.name||'').trim();
    if(!name)throw Error('Nomme le lieu.');
    const lat=input.lat===''||input.lat==null?null:+input.lat,lon=input.lon===''||input.lon==null?null:+input.lon;
    if((lat===null)!==(lon===null))throw Error('Indique la latitude et la longitude, ou aucune des deux.');
    if(lat!==null&&(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180))throw Error('Coordonnées invalides.');
    const mask=MASKS.some(m=>m[0]===input.mask)?input.mask:'region';
    return {name:name.slice(0,200),alt:String(input.alt||'').trim().slice(0,300),kind:String(input.kind||'').trim().slice(0,80),country:String(input.country||'').trim().slice(0,80),
      region:String(input.region||'').trim().slice(0,120),lat,lon,sensitive:!!input.sensitive,mask,note:String(input.note||'').trim().slice(0,1000)};
  }
  function publicPlace(p){
    if(!p.sensitive)return {...p,masked:false};
    const keep=p.mask==='region'?{region:p.region,country:p.country}:p.mask==='country'?{region:'',country:p.country}:{region:'',country:''};
    return {name:'Lieu masqué',alt:'',kind:p.kind,...keep,lat:null,lon:null,sensitive:true,mask:p.mask,note:'',masked:true};
  }
  function project(points,{w=640,h=360,pad=28}={}){
    const pts=points.filter(p=>p.lat!=null&&p.lon!=null);
    if(!pts.length)return {items:[],grid:[],box:null};
    let [x0,x1,y0,y1]=[Math.min(...pts.map(p=>p.lon)),Math.max(...pts.map(p=>p.lon)),Math.min(...pts.map(p=>p.lat)),Math.max(...pts.map(p=>p.lat))];
    const span=Math.max(x1-x0,(y1-y0)*w/h,2);
    const cx=(x0+x1)/2,cy=(y0+y1)/2,sx=span*1.15/2,sy=sx*h/w;
    [x0,x1,y0,y1]=[cx-sx,cx+sx,cy-sy,cy+sy];
    const X=lon=>pad+(lon-x0)/(x1-x0)*(w-2*pad),Y=lat=>h-pad-(lat-y0)/(y1-y0)*(h-2*pad);
    const step=[.5,1,2,5,10,20,30][[.5,1,2,5,10,20,30].findIndex(s=>span/s<=8)]??45;
    const grid=[];
    for(let v=Math.ceil(x0/step)*step;v<=x1;v+=step)grid.push({kind:'lon',v:+v.toFixed(2),x:X(v)});
    for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step)grid.push({kind:'lat',v:+v.toFixed(2),y:Y(v)});
    return {items:pts.map(p=>({...p,x:+X(p.lon).toFixed(1),y:+Y(p.lat).toFixed(1)})),grid,box:[x0,x1,y0,y1]};
  }

  // Documentary donations: receipt, inventory, consented uses, withdrawal.
  const USES=[['consultation','Consultation sur place ou dans l’application'],['numerisation','Numérisation'],['cercle','Diffusion restreinte au Cercle'],['public','Diffusion publique'],['enseignement','Usage pédagogique'],['citation','Citation d’extraits avec référence'],['traduction','Traduction']];
  function donation(input){
    const donor=String(input.donor||'').trim(),receiver=String(input.receiver||'').trim();
    if(!donor)throw Error('Indique le déposant.');
    if(!receiver)throw Error('Indique la personne ou l’institution qui reçoit.');
    const items=(input.items||[]).map(i=>({label:String(i.label||'').trim().slice(0,300),type:String(i.type||'').trim().slice(0,60),qty:Math.max(1,Math.min(100000,Math.round(+i.qty||1))),
      state:String(i.state||'').trim().slice(0,200),file:i.file?{name:String(i.file.name).slice(0,200),size:+i.file.size||0,sha256:/^[0-9a-f]{64}$/.test(i.file.sha256)?i.file.sha256:''}:null})).filter(i=>i.label);
    if(!items.length)throw Error('Inventorie au moins une pièce.');
    const uses=(input.uses||[]).filter(u=>USES.some(x=>x[0]===u));
    const date=isoDay(input.date||new Date().toISOString().slice(0,10));
    const embargo=isoDay(input.embargo||'');
    if(embargo&&embargo<date)throw Error('L’embargo précède la date du don.');
    return {donor:donor.slice(0,200),contact:String(input.contact||'').trim().slice(0,300),receiver:receiver.slice(0,200),date,items:items.slice(0,1000),uses,embargo,
      restrictions:String(input.restrictions||'').trim().slice(0,2000),
      withdrawal:String(input.withdrawal||'').trim().slice(0,2000)||'Le déposant peut demander à tout moment le retrait de tout ou partie des pièces en citant le numéro de reçu. Les usages cessent dès réception de la demande ; les copies numériques sont retirées des paquets lors de la synchronisation suivante et la demande est consignée.',
      number:input.number||'',status:input.status==='retire'?'retire':input.status==='partiel'?'partiel':'actif',withdrawals:Array.isArray(input.withdrawals)?input.withdrawals:[]};
  }
  const receiptText=d=>[
    'REÇU DE DON DOCUMENTAIRE · '+d.number,
    'Date : '+d.date,'Déposant : '+d.donor+(d.contact?' · '+d.contact:''),'Reçu par : '+d.receiver,'',
    'INVENTAIRE ('+d.items.length+' ligne'+(d.items.length>1?'s':'')+')',
    ...d.items.map((i,n)=>(n+1)+'. '+i.label+' · '+(i.type||'pièce')+' · quantité '+i.qty+(i.state?' · état : '+i.state:'')+(i.file?.sha256?' · fichier '+i.file.name+' · SHA-256 '+i.file.sha256:'')),'',
    'USAGES CONSENTIS',...(d.uses.length?USES.filter(u=>d.uses.includes(u[0])).map(u=>'[x] '+u[1]):['Aucun usage consenti : conservation seulement.']),
    ...USES.filter(u=>!d.uses.includes(u[0])).map(u=>'[ ] '+u[1]),
    ...(d.embargo?['','Embargo jusqu’au '+d.embargo]:[]),...(d.restrictions?['','Restrictions : '+d.restrictions]:[]),'',
    'PROCÉDURE DE RETRAIT',d.withdrawal,
    ...(d.withdrawals.length?['','RETRAITS CONSIGNÉS',...d.withdrawals.map(w=>w.date+' · '+(w.scope==='tout'?'toutes les pièces':'pièces '+w.scope.join(', '))+' · '+w.reason+' · consigné par '+w.who)]:[])
  ].join('\n');
  function withdraw(d,{date,scope,reason,who}){
    isoDay(date);
    if(!String(reason||'').trim()||!String(who||'').trim())throw Error('Indique le motif et la personne qui consigne le retrait.');
    const all=scope==='tout'||(Array.isArray(scope)&&scope.length>=d.items.length);
    const sc=all?'tout':(scope||[]).map(n=>+n).filter(n=>n>=1&&n<=d.items.length);
    if(!all&&!sc.length)throw Error('Choisis les pièces retirées.');
    return {...d,status:all?'retire':'partiel',withdrawals:[...d.withdrawals,{date,scope:sc,reason:String(reason).trim().slice(0,1000),who:String(who).trim().slice(0,200)}]};
  }

  // Timeline layout: years to x, rows assigned without overlap.
  function layout(items,{width=900,row=30,pad=40}={}){
    const dated=items.filter(i=>i.date);
    if(!dated.length)return {rows:0,bars:[],ticks:[],height:0};
    let lo=Math.min(...dated.map(i=>i.date.lo)),hi=Math.max(...dated.map(i=>i.date.hi));
    if(hi-lo<10){lo-=5;hi+=5}
    const span=hi-lo,m=span*.04;lo=Math.floor(lo-m);hi=Math.ceil(hi+m);
    const X=y=>+(pad+(y-lo)/(hi-lo)*(width-2*pad)).toFixed(1);
    const steps=[1,2,5,10,20,25,50,100,200,250,500];
    const step=steps.find(s=>(hi-lo)/s<=10)||1000;
    const ticks=[];for(let y=Math.ceil(lo/step)*step;y<=hi;y+=step)ticks.push({year:y,x:X(y)});
    const ends=[];
    const bars=dated.sort((a,b)=>a.date.lo-b.date.lo||a.date.hi-b.date.hi).map(i=>{
      const x0=X(i.date.lo),x1=Math.max(X(i.date.hi+1),x0+6);
      const labelEnd=x0+Math.min(260,8+String(i.label).length*7);
      const need=Math.max(x1,labelEnd);
      let r=ends.findIndex(e=>e<x0-6);
      if(r<0){r=ends.length;ends.push(0)}
      ends[r]=need;
      return {...i,x0,x1,row:r,y:20+r*row};
    });
    return {rows:ends.length,bars,ticks,height:40+ends.length*row,lo,hi};
  }
  return {parseDate,safeDate,hijriSpan,toRoman,overlaps,byDate,SUPPORTS,territories,authorization,rightState,review,
    DEGREES,opinion,canonical,attributionState,EVENTS,EVIDENCE,chain,nameKey,skeleton,nameMatches,homonyms,person,
    MASKS,place,publicPlace,project,USES,donation,receiptText,withdraw,layout,fold};
})();
if(typeof module!=='undefined')module.exports=Prov;
