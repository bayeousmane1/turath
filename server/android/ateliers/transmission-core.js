/* Transmission: learning paths with explained prerequisites, private feedback anchored to a passage,
   remote review limited to a chosen extract with an expiry date, a shared translation space with
   context-dependent terms, and a sourced assistant that answers only with located extracts.
   Pure functions, testable without a page. Passage numbers are 0-based inside, 1-based on screen. */
const Trans=(()=>{
  'use strict';
  const DAY=86400000;
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const str=(v,max)=>String(v??'').replace(/\r\n?/g,'\n').replace(/\0/g,'').trim().slice(0,max);
  const uid=()=>(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():'id-'+Math.random().toString(36).slice(2)+Date.now().toString(36);
  const ID=/^[A-Za-z0-9_-]{1,80}$/;
  const iso=t=>new Date(t).toISOString();
  const json=(text,what)=>{try{return JSON.parse(text)}catch{throw Error(what+' illisible : ce n’est pas un fichier JSON.')}};

  // ---- Text folding shared by search, anchors and glossaries ----
  const MARKS=/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;
  function fold(s){
    return String(s??'').normalize('NFKD').replace(MARKS,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  const STOP=new Set(('le la les l de des du d un une et a au aux en que qui quoi qu est sont pour dans sur par avec ce cet cette ces il elle ils elles on ne n pas plus se s sa son ses '+
    'leur leurs y ou mais donc car comme quel quelle quels quelles comment pourquoi quand dit dire parle texte passage oeuvre auteur je tu nous vous me te mon ma mes ton ta tes '+
    'the of and to in is what who why how which '+
    'في من على الى إلى عن ما لا و او أو ان أن إن هذا هذه ذلك تلك الذي التي الذين كان كانت قد لم لن ثم هو هي هم انا نحن انت كيف لماذا متى اين هل '+
    'ci ak la nga bu yi gi bi mu ñu ma dafa dina ndax lan')
    .split(' ').map(fold));
  function stem(t){
    if(/^[\u0621-\u064a]+$/.test(t)){
      for(const p of ['وال','بال','كال','فال','لل','ال'])if(t.startsWith(p)&&t.length-p.length>=2)return t.slice(p.length);
      return t;
    }
    return t.length>4&&/[sx]$/.test(t)?t.slice(0,-1):t;
  }
  const terms=s=>fold(s).split(' ').filter(t=>t&&!STOP.has(t)&&(t.length>1||/\d/.test(t))).map(stem);

  // ---- 90 · Sourced assistant ----
  // A question that asks for a ruling is never answered: the tool states it and offers a plain word search.
  const NORMATIVE=/\b(halal|haram|licite|illicite|permis|interdit|obligatoire|fatwa|est il permis|a t on le droit|ai je le droit|dois je|faut il)\b|حلال|حرام|يجوز|فتوي|فتوى|ما حكم|هل يجب|مكروه/;
  const normative=q=>NORMATIVE.test(fold(q));
  /* docs: [{key, work:{id,rev,title,author,edition,status}, n, text, phonetic, translation}] */
  function index(docs){
    const post=new Map(),lens=[],seq=[];
    docs.forEach((d,i)=>{
      const layers=[terms(d.text),terms(d.phonetic),terms(d.translation)];
      const all=layers.flat();lens.push(all.length);seq.push(layers);
      const tf=new Map();for(const t of all)tf.set(t,(tf.get(t)||0)+1);
      for(const [t,n] of tf){if(!post.has(t))post.set(t,[]);post.get(t).push([i,n])}
    });
    return {docs,post,lens,seq,avg:lens.reduce((a,b)=>a+b,0)/Math.max(1,lens.length)};
  }
  const contains=(hay,needle)=>{if(!needle.length||needle.length>hay.length)return false;outer:for(let i=0;i+needle.length<=hay.length;i++){for(let j=0;j<needle.length;j++)if(hay[i+j]!==needle[j])continue outer;return true}return false};
  /* Answers only when passages carry enough of the question; otherwise abstains and says which words are missing. */
  function ask(question,idx,{k=5,k1=1.2,b=0.75}={}){
    const q=str(question,600);
    if(!q)return {status:'vide',terms:[],hits:[],missing:[]};
    if(normative(q))return {status:'avis',terms:terms(q),hits:[],missing:[]};
    const words=[...new Set(terms(q))];
    if(!words.length)return {status:'abstention',terms:[],hits:[],missing:[],reason:'Aucun mot significatif dans la question.'};
    const N=idx.docs.length,score=new Map(),seen=new Map();
    for(const t of words){
      const list=idx.post.get(t)||[];
      const idf=Math.log(1+(N-list.length+0.5)/(list.length+0.5));
      for(const [i,tf] of list){
        const s=idf*tf*(k1+1)/(tf+k1*(1-b+b*idx.lens[i]/(idx.avg||1)));
        score.set(i,(score.get(i)||0)+s);
        if(!seen.has(i))seen.set(i,new Set());seen.get(i).add(t);
      }
    }
    const need=words.length<=2?words.length:Math.ceil(words.length*0.6);
    const ranked=[...score].map(([i,s])=>{
      const got=seen.get(i),phrase=words.length>1&&idx.seq[i].some(layer=>contains(layer,terms(q)));
      return {doc:idx.docs[i],score:s*(phrase?1.25:1),matched:words.filter(t=>got.has(t)),coverage:got.size/words.length,phrase};
    }).filter(h=>h.matched.length>=need).sort((a,b)=>b.coverage-a.coverage||b.score-a.score||a.doc.n-b.doc.n);
    const found=new Set();for(const set of seen.values())for(const t of set)found.add(t);
    const missing=words.filter(t=>!found.has(t));
    if(!ranked.length)return {status:'abstention',terms:words,hits:[],missing,reason:missing.length?'Ces mots ne figurent dans aucun passage consulté.':'Aucun passage ne réunit assez de mots de la question.'};
    return {status:'reponse',terms:words,hits:ranked.slice(0,k),total:ranked.length,missing};
  }
  // Plain occurrences of words, labelled as such, for questions the assistant declines.
  function occurrences(question,idx,limit=20){
    const words=[...new Set(terms(question))],out=[];
    for(const t of words)for(const [i] of idx.post.get(t)||[])if(!out.includes(i))out.push(i);
    return out.slice(0,limit).map(i=>idx.docs[i]);
  }
  // Split a text into [segment, matched] so the page can mark the words that answered.
  function marks(text,words){
    const set=new Set(words),out=[];
    for(const part of String(text??'').split(/([\p{L}\p{M}\p{N}]+)/u)){
      if(!part)continue;
      const f=fold(part);
      out.push([part,!!f&&f.split(' ').some(w=>set.has(stem(w)))]);
    }
    return out;
  }
  // Character bigram similarity on folded text, 0..1.
  function similar(a,b){
    const A=fold(a).replace(/ /g,''),B=fold(b).replace(/ /g,'');
    if(!A||!B)return A===B?1:0;
    if(A===B)return 1;
    const grams=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const g=s.slice(i,i+2);m.set(g,(m.get(g)||0)+1)}return m};
    const x=grams(A),y=grams(B);let common=0;
    for(const [g,n] of x)common+=Math.min(n,y.get(g)||0);
    return 2*common/Math.max(1,A.length-1+B.length-1);
  }
  // The passage of another edition that corresponds to this one: same rank if close enough, else the closest.
  function counterpart(text,rows,n,threshold=0.55){
    if(rows[n]&&similar(text,rows[n].text)>=threshold)return n;
    let best=-1,score=threshold;
    rows.forEach((r,i)=>{const s=similar(text,r.text);if(s>score){score=s;best=i}});
    return best;
  }
  const locator=d=>[d.work.title,d.work.author,d.work.edition,'v'+d.work.rev,'passage '+(d.n+1)].filter(Boolean).join(' · ');
  function answerMarkdown(question,result,{divergences=new Map(),sources=[],created=Date.now()}={}){
    const lines=['# '+str(question,600).replace(/\n/g,' '),'',
      '_Réponse par extraits localisés, produite le '+iso(created).slice(0,10)+' sur cet appareil. Aucun avis : seulement des passages de tes fonds._',''];
    if(result.status!=='reponse'){
      lines.push(result.status==='avis'?'TURÂTH ne répond pas aux demandes d’avis sur une pratique.':'Abstention : '+(result.reason||'aucune référence ne permet une réponse.'));
      if(result.missing?.length)lines.push('','Mots absents des fonds consultés : '+result.missing.join(', ')+'.');
    }else result.hits.forEach((h,i)=>{
      lines.push((i+1)+'. « '+h.doc.text+' »'+(h.doc.translation?' — '+h.doc.translation:''),'   '+locator(h.doc));
      for(const d of divergences.get(h.doc.key)||[])lines.push('   Lecture divergente ('+d.source+') : « '+d.text+' »');
    });
    if(sources.length)lines.push('','Fonds consultés : '+sources.map(s=>s.title+' v'+s.rev).join(' ; ')+'.');
    return lines.join('\n')+'\n';
  }

  // ---- 47 · Learning path with explained prerequisites ----
  function path(input={}){
    const title=str(input.title,160);need(title,'Donne un titre au parcours.');
    return {title,audience:str(input.audience,160),note:str(input.note,1000),steps:[],links:[]};
  }
  function step(input={},id=uid()){
    const title=str(input.title,160);need(title,'Donne un titre à l’étape.');
    const kind=input.kind==='notion'?'notion':'oeuvre';
    const w=input.work||null;
    if(kind==='oeuvre')need(w&&w.id,'Choisis l’œuvre de cette étape, ou fais-en une notion.');
    const from=input.from===''||input.from==null?null:Math.max(0,Math.floor(Number(input.from))),to=input.to===''||input.to==null?null:Math.max(0,Math.floor(Number(input.to)));
    if(from!==null&&to!==null)need(to>=from,'La fin de l’extrait précède son début.');
    return {id,kind,title,goal:str(input.goal,600),duration:str(input.duration,40),
      work:kind==='oeuvre'?{id:String(w.id),rev:Number(w.rev)||1,title:str(w.title,200),author:str(w.author,200)}:null,from:kind==='oeuvre'?from:null,to:kind==='oeuvre'?to:null};
  }
  // True when `to` can be reached from `from` by following prerequisite links.
  function reaches(links,from,to){
    const next=new Map();for(const l of links){if(!next.has(l.from))next.set(l.from,[]);next.get(l.from).push(l.to)}
    const stack=[from],seen=new Set();
    while(stack.length){const x=stack.pop();if(x===to)return true;if(seen.has(x))continue;seen.add(x);stack.push(...(next.get(x)||[]))}
    return false;
  }
  function link(p,from,to,reason){
    const why=str(reason,600);
    need(p.steps.some(s=>s.id===from)&&p.steps.some(s=>s.id===to),'Étape introuvable.');
    need(from!==to,'Une étape ne peut pas être son propre prérequis.');
    need(!p.links.some(l=>l.from===from&&l.to===to),'Ce prérequis existe déjà.');
    need(why.length>=12,'Explique en une phrase pourquoi cette étape doit précéder l’autre.');
    need(!reaches(p.links,to,from),'Ce lien créerait une boucle : la seconde étape mène déjà à la première.');
    return {...p,links:[...p.links,{from,to,reason:why}]};
  }
  const unlink=(p,from,to)=>({...p,links:p.links.filter(l=>!(l.from===from&&l.to===to))});
  const removeStep=(p,id)=>({...p,steps:p.steps.filter(s=>s.id!==id),links:p.links.filter(l=>l.from!==id&&l.to!==id)});
  const prerequisites=(p,id)=>p.links.filter(l=>l.to===id);
  // Levels: an étape sits one level after its deepest prerequisite. Order inside a level follows creation.
  function levels(p){
    const depth=new Map(),rank=new Map(p.steps.map((s,i)=>[s.id,i]));
    const inc=new Map(p.steps.map(s=>[s.id,0]));
    for(const l of p.links)inc.set(l.to,(inc.get(l.to)||0)+1);
    let queue=p.steps.filter(s=>!inc.get(s.id)).map(s=>s.id);
    for(const id of queue)depth.set(id,0);
    const out=[];
    while(queue.length){
      queue.sort((a,b)=>rank.get(a)-rank.get(b));
      const id=queue.shift();out.push(id);
      for(const l of p.links.filter(x=>x.from===id)){
        depth.set(l.to,Math.max(depth.get(l.to)||0,depth.get(id)+1));
        inc.set(l.to,inc.get(l.to)-1);
        if(!inc.get(l.to))queue.push(l.to);
      }
    }
    need(out.length===p.steps.length,'Le parcours contient une boucle.');
    const lv=[];for(const id of out){const d=depth.get(id);(lv[d]||(lv[d]=[])).push(id)}
    return {order:out,levels:lv,depth};
  }
  // Progress without scores: done, open (every prerequisite done) or waiting, with what is missing.
  function state(p,done){
    const out=new Map();
    for(const s of p.steps){
      const missing=prerequisites(p,s.id).map(l=>l.from).filter(id=>!done.has(id));
      out.set(s.id,{status:done.has(s.id)?'fait':missing.length?'attente':'ouvert',missing});
    }
    return out;
  }
  // Steps whose work changed since the path was written, or vanished.
  function stale(p,works){
    const map=new Map(works.map(w=>[w.id,w]));
    return p.steps.filter(s=>s.work).map(s=>{
      const w=map.get(s.work.id);
      if(!w)return {step:s.id,reason:'absente'};
      if(w.status==='withdrawn')return {step:s.id,reason:'retirée'};
      if(Number(w.rev)!==s.work.rev)return {step:s.id,reason:'nouvelle édition',rev:Number(w.rev)};
      return null;
    }).filter(Boolean);
  }
  function exportPath(p,created=Date.now()){
    return JSON.stringify({schema:'turath-parcours-1',created:iso(created),title:p.title,audience:p.audience,note:p.note,steps:p.steps,links:p.links},null,1);
  }
  function readPath(text){
    const o=json(text,'Parcours');
    need(o&&o.schema==='turath-parcours-1','Ce fichier n’est pas un parcours TURÂTH.');
    need(Array.isArray(o.steps)&&o.steps.length<=300&&Array.isArray(o.links)&&o.links.length<=2000,'Parcours invalide ou trop grand.');
    let p=path(o);
    const ids=new Set();
    for(const s of o.steps){
      need(s&&ID.test(String(s.id))&&!ids.has(s.id),'Étape mal identifiée dans le parcours.');ids.add(s.id);
      p.steps.push(step(s,s.id));
    }
    for(const l of o.links){need(l&&ids.has(l.from)&&ids.has(l.to),'Prérequis vers une étape absente.');p=link(p,l.from,l.to,l.reason)}
    return p;
  }
  const range=s=>s.from===null&&s.to===null?'':s.to===null||s.to===s.from?'passage '+(s.from+1):'passages '+((s.from??0)+1)+' à '+(s.to+1);
  function markdown(p,names=new Map()){
    const {levels:lv}=levels(p),by=new Map(p.steps.map(s=>[s.id,s]));
    const out=['# '+p.title];
    if(p.audience)out.push('','Pour : '+p.audience);
    if(p.note)out.push('',p.note);
    lv.forEach((ids,i)=>{
      out.push('','## Niveau '+(i+1));
      for(const id of ids){
        const s=by.get(id);
        out.push('','### '+s.title+(s.duration?' ('+s.duration+')':''));
        if(s.work)out.push('Œuvre : '+[s.work.title,s.work.author,'v'+s.work.rev,range(s)].filter(Boolean).join(' · '));
        else out.push('Notion à travailler');
        if(s.goal)out.push('Objectif : '+s.goal);
        for(const l of prerequisites(p,id))out.push('- Après « '+(by.get(l.from)?.title||names.get(l.from)||'?')+' » : '+l.reason);
      }
    });
    return out.join('\n')+'\n';
  }

  // ---- 73 · Remote review of a chosen extract, 48 · private feedback ----
  const DURATIONS=[3,7,14,30];
  const work=w=>({id:String(w.id),rev:Number(w.rev)||1,title:str(w.title,200),author:str(w.author,200),edition:str(w.edition,200)});
  function request({by,w,rows,question,days=7,now=Date.now()}){
    need(DURATIONS.includes(Number(days)),'Durée de partage invalide.');
    need(Array.isArray(rows)&&rows.length>=1&&rows.length<=12,'Choisis entre 1 et 12 passages : seul cet extrait sera transmis.');
    const name=str(by,80);need(name,'Indique ton nom ou un pseudonyme.');
    return {schema:'turath-revision-demande-1',id:uid(),created:iso(now),expires:iso(now+Number(days)*DAY),by:name,work:work(w),
      passages:rows.map(r=>({n:Math.floor(Number(r.n)),text:str(r.text,4000),phonetic:str(r.phonetic,4000),translation:str(r.translation,4000)})),question:str(question,1200)};
  }
  const expired=(x,now=Date.now())=>!x.expires||Date.parse(x.expires)<=now;
  const left=(x,now=Date.now())=>Math.max(0,Math.ceil((Date.parse(x.expires)-now)/DAY));
  function readRequest(text,now=Date.now()){
    const o=json(text,'Demande');
    need(o&&o.schema==='turath-revision-demande-1','Ce fichier n’est pas une demande de révision TURÂTH.');
    need(ID.test(String(o.id))&&!isNaN(Date.parse(o.expires))&&!isNaN(Date.parse(o.created)),'Demande incomplète.');
    need(Date.parse(o.expires)-Date.parse(o.created)<=31*DAY,'Durée de partage supérieure à 30 jours.');
    need(!expired(o,now),'Partage expiré le '+o.expires.slice(0,10)+' : cet extrait n’est plus consultable.');
    need(Array.isArray(o.passages)&&o.passages.length>=1&&o.passages.length<=12,'Une demande contient de 1 à 12 passages.');
    const r=request({by:o.by,w:o.work||{},rows:o.passages,question:o.question,days:7,now:Date.parse(o.created)});
    return {...r,id:o.id,created:o.created,expires:o.expires};
  }
  function reply(req,{by,items=[],general='',now=Date.now()}){
    need(!expired(req,now),'Partage expiré : la réponse n’est plus possible.');
    const name=str(by,80);need(name,'Indique ton nom.');
    const allowed=new Map(req.passages.map(p=>[p.n,p]));
    const list=items.map(x=>({n:Math.floor(Number(x.n)),advice:str(x.advice,2000)})).filter(x=>x.advice);
    for(const x of list)need(allowed.has(x.n),'Le passage '+(x.n+1)+' ne fait pas partie de l’extrait soumis.');
    const gen=str(general,2000);
    need(list.length||gen,'Écris au moins un conseil.');
    return {schema:'turath-revision-reponse-1',id:uid(),request:req.id,created:iso(now),expires:req.expires,by:name,work:req.work,
      items:list.map(x=>({n:x.n,quote:allowed.get(x.n).text.slice(0,300),advice:x.advice})),general:gen};
  }
  // The learner only accepts advice on passages that were in the extract actually sent.
  function readReply(text,sent){
    const o=json(text,'Réponse');
    need(o&&o.schema==='turath-revision-reponse-1','Ce fichier n’est pas une réponse de révision TURÂTH.');
    need(ID.test(String(o.id))&&ID.test(String(o.request)),'Réponse incomplète.');
    const req=sent.find(r=>r.id===o.request);
    need(req,'Cette réponse ne correspond à aucune demande envoyée depuis cet appareil.');
    need(Array.isArray(o.items)&&o.items.length<=12,'Réponse invalide.');
    const allowed=new Map(req.passages.map(p=>[p.n,p]));
    const items=o.items.map(x=>({n:Math.floor(Number(x.n)),advice:str(x.advice,2000)}));
    for(const x of items)need(allowed.has(x.n),'Réponse refusée : elle commente le passage '+(x.n+1)+', qui n’a pas été soumis.');
    return {id:o.id,request:req.id,created:isNaN(Date.parse(o.created))?iso(Date.now()):o.created,by:str(o.by,80)||'Enseignant',
      items:items.filter(x=>x.advice).map(x=>({...x,quote:allowed.get(x.n).text.slice(0,300)})),general:str(o.general,2000),req};
  }
  // One private exchange per commented passage; a general remark rides with the first passage.
  function exchanges(rep){
    const w=rep.req.work,first=rep.req.passages[0];
    const anchor=(n,quote)=>({bookId:w.id,rev:w.rev,n,quote,title:w.title,author:w.author});
    const out=rep.items.map(x=>({anchor:anchor(x.n,x.quote),advice:x.advice,by:rep.by,at:rep.created,origin:{type:'revision',id:rep.id,request:rep.request},decision:'nouveau',replies:[]}));
    if(rep.general)out.push({anchor:anchor(first.n,first.text.slice(0,300)),advice:rep.general,general:true,by:rep.by,at:rep.created,origin:{type:'revision',id:rep.id,request:rep.request},decision:'nouveau',replies:[]});
    return out;
  }
  function advice({by,w,row,text,now=Date.now()}){
    const name=str(by,80),body=str(text,2000);
    need(name,'Indique ton nom.');need(body,'Écris le conseil.');
    need(row&&Number.isInteger(row.n)&&row.text,'Choisis le passage concerné.');
    return {schema:'turath-conseil-1',id:uid(),created:iso(now),by:name,work:work(w),passage:{n:row.n,quote:str(row.text,300)},advice:body};
  }
  function readAdvice(text){
    const o=json(text,'Conseil');
    need(o&&o.schema==='turath-conseil-1','Ce fichier n’est pas un conseil TURÂTH.');
    need(ID.test(String(o.id))&&o.passage&&Number.isInteger(o.passage.n)&&o.passage.n>=0,'Conseil incomplet.');
    const c=advice({by:o.by,w:o.work||{},row:{n:o.passage.n,text:o.passage.quote},text:o.advice});
    const w=c.work;
    return {anchor:{bookId:w.id,rev:w.rev,n:c.passage.n,quote:c.passage.quote,title:w.title,author:w.author},advice:c.advice,by:c.by,
      at:isNaN(Date.parse(o.created))?iso(Date.now()):o.created,origin:{type:'conseil',id:o.id},decision:'nouveau',replies:[]};
  }
  // After a new edition: same place, moved (unique match), uncertain (several) or gone.
  function relocate(anchor,rows){
    const q=fold(anchor.quote),same=t=>{const f=fold(t);return f===q||(q.length>=40&&f.startsWith(q))};
    if(rows[anchor.n]&&same(rows[anchor.n].text))return {status:'meme',n:anchor.n};
    const hits=rows.map((r,i)=>same(r.text)?i:-1).filter(i=>i>=0);
    if(hits.length===1)return {status:'deplace',n:hits[0]};
    if(hits.length>1)return {status:'incertain',candidates:hits};
    return {status:'absent'};
  }

  // ---- 77 · Translation space ----
  function project({title,source,target,translators=[],count}){
    const t=str(title,160);need(t,'Donne un titre au projet.');
    need(source&&source.id,'Choisis l’œuvre à traduire.');
    const names=translators.map(n=>str(n,80)).filter(Boolean);
    need(names.length>=1&&names.length<=12,'Indique de 1 à 12 traducteurs.');
    need(new Set(names.map(fold)).size===names.length,'Deux traducteurs portent le même nom.');
    need(Number.isInteger(count)&&count>=1,'Œuvre vide.');
    return {title:t,source:work(source),target:str(target,40)||'fr',count,translators:names.map((name,i)=>({id:'t'+(i+1),name})),
      assign:{},solutions:{},chosen:{},senses:{},glossary:[]};
  }
  // Even ranges, in reading order. With a second hand, each passage also goes to the next translator.
  function distribute(p,{second=false}={}){
    const ids=p.translators.map(t=>t.id),n=p.count,assign=Object.fromEntries(ids.map(id=>[id,[]]));
    const size=Math.ceil(n/ids.length);
    ids.forEach((id,i)=>{const from=i*size,to=Math.min(n,from+size)-1;if(from<=to)assign[id].push([from,to])});
    if(second&&ids.length>1)ids.forEach((id,i)=>{for(const r of assign[id].filter(r=>!r.second))assign[ids[(i+1)%ids.length]].push(Object.assign([r[0],r[1]],{second:true}))});
    for(const id of ids)assign[id]=assign[id].map(r=>[r[0],r[1]]);
    return {...p,assign};
  }
  function setRange(p,id,from,to){
    need(p.translators.some(t=>t.id===id),'Traducteur inconnu.');
    const a=Math.floor(Number(from))-1,b=Math.floor(Number(to))-1;
    need(a>=0&&b>=a&&b<p.count,'Plage de passages invalide (1 à '+p.count+').');
    return {...p,assign:{...p.assign,[id]:[...(p.assign[id]||[]),[a,b]]}};
  }
  const clearRanges=(p,id)=>({...p,assign:{...p.assign,[id]:[]}});
  const assignees=(p,n)=>p.translators.filter(t=>(p.assign[t.id]||[]).some(([a,b])=>n>=a&&n<=b)).map(t=>t.id);
  const ofTranslator=(p,id)=>{const out=[];for(const [a,b] of p.assign[id]||[])for(let n=a;n<=b;n++)if(!out.includes(n))out.push(n);return out.sort((x,y)=>x-y)};
  const unassigned=p=>{const out=[];for(let n=0;n<p.count;n++)if(!assignees(p,n).length)out.push(n);return out};
  function addSolution(p,id,n,text,now=Date.now()){
    need(assignees(p,n).includes(id),'Ce passage n’est pas confié à ce traducteur.');
    const t=str(text,4000);
    const list=p.solutions[n]||[],mine=list.filter(s=>s.by===id);
    if(!t||mine.at(-1)?.text===t)return {p,changed:false};
    // Earlier proposals stay: a new one is added, never written over.
    return {p:{...p,solutions:{...p.solutions,[n]:[...list,{by:id,text:t,at:iso(now)}]}},changed:true};
  }
  const latest=(p,n)=>{const by=new Map();for(const s of p.solutions[n]||[])by.set(s.by,s);return [...by.values()]};
  function lot(p,projectId,id,rows,now=Date.now()){
    const tr=p.translators.find(t=>t.id===id);need(tr,'Traducteur inconnu.');
    const ns=ofTranslator(p,id);need(ns.length,'Aucun passage confié à '+tr.name+'.');
    return {schema:'turath-traduction-lot-1',project:projectId,title:p.title,created:iso(now),translator:tr,source:p.source,target:p.target,
      passages:ns.map(n=>({n,text:rows[n].text,phonetic:rows[n].phonetic||'',mine:latest(p,n).find(s=>s.by===id)?.text||''})),glossary:p.glossary};
  }
  function readLot(text){
    const o=json(text,'Lot');
    need(o&&o.schema==='turath-traduction-lot-1'&&ID.test(String(o.project)),'Ce fichier n’est pas un lot de traduction TURÂTH.');
    need(o.translator&&ID.test(String(o.translator.id))&&Array.isArray(o.passages)&&o.passages.length<=5000,'Lot incomplet.');
    return {project:o.project,title:str(o.title,160),translator:{id:o.translator.id,name:str(o.translator.name,80)},source:work(o.source||{}),target:str(o.target,40),
      passages:o.passages.map(x=>({n:Math.floor(Number(x.n)),text:str(x.text,10000),phonetic:str(x.phonetic,10000),mine:str(x.mine,4000)})),
      glossary:(Array.isArray(o.glossary)?o.glossary:[]).slice(0,500).map(g=>term(g,g.id))};
  }
  function solutionsFile(l,texts,now=Date.now()){
    const passages=l.passages.map(x=>({n:x.n,text:str(texts[x.n],4000)})).filter(x=>x.text);
    need(passages.length,'Aucune traduction saisie.');
    return {schema:'turath-traduction-solutions-1',project:l.project,translator:l.translator,created:iso(now),passages};
  }
  // Incoming solutions only count for passages entrusted to that translator.
  function mergeSolutions(p,projectId,text,now=Date.now()){
    const o=json(text,'Traductions');
    need(o&&o.schema==='turath-traduction-solutions-1','Ce fichier n’est pas un envoi de traductions TURÂTH.');
    need(o.project===projectId,'Ces traductions appartiennent à un autre projet.');
    const tr=p.translators.find(t=>t.id===o.translator?.id);need(tr,'Traducteur inconnu dans ce projet.');
    need(Array.isArray(o.passages),'Envoi incomplet.');
    let out=p,added=0;
    for(const x of o.passages){
      const n=Math.floor(Number(x.n));
      need(assignees(p,n).includes(tr.id),'Envoi refusé : le passage '+(n+1)+' n’est pas confié à '+tr.name+'.');
      const r=addSolution(out,tr.id,n,x.text,now);out=r.p;if(r.changed)added++;
    }
    return {p:out,added,by:tr};
  }
  function choose(p,n,{by='',text='',note=''},now=Date.now()){
    const t=str(text,4000)||latest(p,n).find(s=>s.by===by)?.text||'';
    need(t,'Aucune traduction à retenir pour ce passage.');
    return {...p,chosen:{...p.chosen,[n]:{from:by,text:t,note:str(note,600),at:iso(now)}}};
  }
  // Word-level comparison of two solutions (longest common subsequence).
  function diff(a,b){
    const x=String(a??'').split(/\s+/).filter(Boolean),y=String(b??'').split(/\s+/).filter(Boolean);
    if(x.length*y.length>250000)return [{t:'del',w:x.join(' ')},{t:'add',w:y.join(' ')}];
    const L=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1));
    for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)L[i][j]=fold(x[i])===fold(y[j])?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    const out=[];let i=0,j=0;
    const push=(t,w)=>{const last=out.at(-1);if(last&&last.t===t)last.w+=' '+w;else out.push({t,w})};
    while(i<x.length&&j<y.length){if(fold(x[i])===fold(y[j])){push('same',y[j]);i++;j++}else if(L[i+1][j]>=L[i][j+1])push('del',x[i++]);else push('add',y[j++])}
    while(i<x.length)push('del',x[i++]);while(j<y.length)push('add',y[j++]);
    return out;
  }
  // Glossary: one source term, several renderings, each tied to the context where it applies.
  function term(input={},id=uid()){
    const t=str(input.term,120);need(t,'Indique le terme source.');
    const senses=(Array.isArray(input.senses)?input.senses:[]).map(s=>({rendering:str(s.rendering,160),context:str(s.context,300)})).filter(s=>s.rendering).slice(0,8);
    need(senses.length,'Indique au moins une traduction de ce terme.');
    if(senses.length>1)need(senses.every(s=>s.context),'Quand un terme a plusieurs traductions, précise le contexte de chacune.');
    return {id:ID.test(String(id))?String(id):uid(),term:t,senses,note:str(input.note,600)};
  }
  const present=(hay,needle)=>{const h=' '+fold(hay)+' ',n=fold(needle);return !!n&&h.includes(' '+n+' ')};
  const termsIn=(p,source)=>p.glossary.filter(g=>present(source,g.term));
  // For each glossary term of the source passage: which rendering the translation uses, and whether it is the one chosen here.
  function check(p,n,source,translation){
    return termsIn(p,source).map(g=>{
      const used=g.senses.map((s,i)=>present(translation,s.rendering)?i:-1).filter(i=>i>=0);
      const pick=p.senses?.[n]?.[g.id];
      const ok=used.length>0&&(pick===undefined||used.includes(pick));
      return {term:g,used,pick,ok,issue:!used.length?'aucune traduction du glossaire':pick!==undefined&&!used.includes(pick)?'autre sens que celui retenu ici':''};
    });
  }
  const setSense=(p,n,termId,i)=>({...p,senses:{...p.senses,[n]:{...(p.senses?.[n]||{}),[termId]:Number(i)}}});
  function report(p,rows){
    const out={missing:[],open:[],terms:[],done:0};
    for(let n=0;n<p.count;n++){
      const sols=latest(p,n),ch=p.chosen[n];
      if(!sols.length&&!ch){out.missing.push(n);continue}
      if(!ch){if(new Set(sols.map(s=>fold(s.text))).size>1)out.open.push(n);continue}
      out.done++;
      for(const c of check(p,n,rows[n]?.text||'',ch.text))if(!c.ok)out.terms.push({n,term:c.term.term,issue:c.issue});
    }
    return out;
  }
  // Translation retained, or the only proposal when translators agree.
  function final(p,n){
    if(p.chosen[n])return p.chosen[n].text;
    const sols=latest(p,n);
    return sols.length&&new Set(sols.map(s=>fold(s.text))).size===1?sols[0].text:'';
  }
  // Lines in the collection format: original | phonetic | translation.
  function exportLines(p,rows){
    return rows.map((r,n)=>[r.text,r.phonetic||'',final(p,n)].map(v=>String(v).replace(/\s*\|\s*/g,' / ').replace(/\n/g,' ')).join(' | ')).join('\n')+'\n';
  }

  return {DAY,fold,stem,terms,normative,index,ask,occurrences,marks,similar,counterpart,locator,answerMarkdown,
    path,step,link,unlink,removeStep,prerequisites,levels,state,stale,exportPath,readPath,markdown,range,
    DURATIONS,request,expired,left,readRequest,reply,readReply,exchanges,advice,readAdvice,relocate,
    project,distribute,setRange,clearRanges,assignees,ofTranslator,unassigned,addSolution,latest,lot,readLot,solutionsFile,mergeSolutions,choose,diff,
    term,termsIn,check,setSense,report,final,exportLines};
})();
if(typeof module!=='undefined')module.exports=Trans;
