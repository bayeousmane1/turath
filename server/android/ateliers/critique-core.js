/* Textual criticism without network or attribution claims.
   Collation of witnesses, apparatus entries, cautious restitution markup and incipit search. */
const Critique=(()=>{
  'use strict';
  const LIMIT_PASSAGES=3000,LIMIT_TOKENS=4000;
  // Normalisation levels. 'strict' keeps the surface, 'normal' ignores diacritics, tatweel,
  // case and punctuation, 'loose' also merges common orthographic alternations (ة/ه, ء).
  function norm(input,level='normal'){
    let s=String(input??'').normalize('NFKC');
    if(level==='strict')return s.replace(/\s+/g,' ').trim();
    s=s.normalize('NFKD').replace(/\p{M}/gu,'').replace(/\u0640/g,'').toLowerCase()
      .replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي');
    if(level==='loose')s=s.replace(/ة/g,'ه').replace(/ء/g,'').replace(/[ڤ]/g,'ف');
    return s.replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  const WORD=/[\p{L}\p{N}][\p{L}\p{M}\p{N}\u0640'’-]*/gu;
  function tokens(text,level='normal'){
    const out=[];
    for(const m of String(text??'').matchAll(WORD)){
      const n=norm(m[0],level==='strict'?'strict':level).replace(/ /g,'');
      if(n)out.push({s:m[0],n,at:m.index});
    }
    return out;
  }
  function grams(s){
    const t=' '+s.replace(/ /g,'')+' ',map=new Map();
    for(let i=0;i<t.length-2;i++){const g=t.slice(i,i+3);map.set(g,(map.get(g)||0)+1)}
    return map;
  }
  function dice(a,b){
    let inter=0,total=0;
    for(const v of a.values())total+=v;
    for(const v of b.values())total+=v;
    if(!total)return 0;
    for(const [k,v] of a){const w=b.get(k);if(w)inter+=Math.min(v,w)}
    return 2*inter/total;
  }
  function bag(list){const m=new Map();for(const t of list)m.set(t.n,(m.get(t.n)||0)+1);return m}
  function profile(text,level){
    const tk=tokens(text,level);
    return {text,tk,bag:bag(tk),grams:grams(tk.map(t=>t.n).join(' ')),key:tk.map(t=>t.n).join(' ')};
  }
  function similarity(a,b){
    if(!a.tk.length&&!b.tk.length)return 1;
    if(!a.tk.length||!b.tk.length)return 0;
    if(a.key===b.key)return 1;
    return .5*dice(a.bag,b.bag)+.5*dice(a.grams,b.grams);
  }
  // Weighted monotone alignment of two passage lists. Only pairs above the threshold may match.
  function align(A,B,threshold=.38){
    const n=A.length,m=B.length;
    if(n>LIMIT_PASSAGES||m>LIMIT_PASSAGES)throw Error('Au plus '+LIMIT_PASSAGES+' passages par témoin.');
    const index=new Map();
    B.forEach((p,j)=>{for(const g of p.grams.keys()){if(!index.has(g))index.set(g,[]);index.get(g).push(j)}});
    const sims=new Map();
    A.forEach((p,i)=>{
      const seen=new Set();
      for(const g of p.grams.keys())for(const j of index.get(g)||[]){
        if(seen.has(j))continue;seen.add(j);
        const s=similarity(p,B[j]);
        if(s>=threshold*.75)sims.set(i*m+j,s);
      }
      if(!p.tk.length)B.forEach((q,j)=>{if(!q.tk.length)sims.set(i*m+j,1)});
    });
    const W=m+1,H=new Float64Array((n+1)*W),dir=new Uint8Array((n+1)*W);
    for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
      let best=H[(i-1)*W+j],d=1;
      if(H[i*W+j-1]>best){best=H[i*W+j-1];d=2}
      const s=sims.get((i-1)*m+j-1);
      if(s!==undefined&&s>=threshold&&H[(i-1)*W+j-1]+s>best){best=H[(i-1)*W+j-1]+s;d=3}
      H[i*W+j]=best;dir[i*W+j]=d;
    }
    const pairs=[];
    for(let i=n,j=m;i>0&&j>0;){
      const d=dir[i*W+j];
      if(d===3){pairs.push([i-1,j-1,sims.get((i-1)*m+j-1)]);i--;j--}
      else if(d===1)i--;else j--;
    }
    pairs.reverse();
    return {pairs,sim:(i,j)=>sims.get(i*m+j)||0};
  }
  // Word-level comparison. Operations refer to token indexes of each side.
  function diff(a,b){
    const n=a.length,m=b.length;
    if(n*m>LIMIT_TOKENS*LIMIT_TOKENS/4)throw Error('Passage trop long pour la comparaison mot à mot.');
    const W=m+1,L=new Uint32Array((n+1)*W);
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
      L[i*W+j]=a[i].n===b[j].n?L[(i+1)*W+j+1]+1:Math.max(L[(i+1)*W+j],L[i*W+j+1]);
    const raw=[];let i=0,j=0;
    const push=(op,ai,bj)=>{
      const last=raw[raw.length-1];
      if(last&&last.op===op){if(op!=='add')last.a[1]=ai+1;if(op!=='om')last.b[1]=bj+1;return}
      raw.push({op,a:[ai,op==='add'?ai:ai+1],b:[bj,op==='om'?bj:bj+1]});
    };
    while(i<n&&j<m){
      if(a[i].n===b[j].n){push('eq',i,j);i++;j++}
      else if(L[(i+1)*W+j]>=L[i*W+j+1]){push('om',i,j);i++}
      else{push('add',i,j);j++}
    }
    while(i<n){push('om',i,j);i++}
    while(j<m){push('add',i,j);j++}
    // Adjacent omission and addition read as a substitution.
    const ops=[];
    for(let k=0;k<raw.length;k++){
      const x=raw[k],y=raw[k+1];
      if(y&&((x.op==='om'&&y.op==='add')||(x.op==='add'&&y.op==='om'))){
        const om=x.op==='om'?x:y,ad=x.op==='add'?x:y;
        ops.push({op:'sub',a:[om.a[0],om.a[1]],b:[ad.b[0],ad.b[1]]});k++;
      }else ops.push(x);
    }
    // A sequence omitted in one place and added elsewhere is a transposition.
    const key=(arr,[s,e])=>arr.slice(s,e).map(t=>t.n).join(' ');
    for(const om of ops.filter(o=>o.op==='om'))for(const ad of ops.filter(o=>o.op==='add'&&!o.pair)){
      if(om.pair)break;
      if(key(a,om.a)===key(b,ad.b)&&om.a[1]>om.a[0]){om.op='tr';ad.op='tr';om.pair=ad;ad.pair=om;om.to=ad.b.slice();om.at=ad.a[0]}
    }
    // Same words in another order, even when a proclitic و or ف travels with them: an inversion.
    const bare=t=>t.n.length>2&&/^[وف]/.test(t.n)?t.n.slice(1):t.n;
    const bag=(arr,[s,e])=>arr.slice(s,e).map(bare).sort().join(' ');
    for(const o of ops)if(o.op==='sub'&&o.a[1]-o.a[0]>1&&o.a[1]-o.a[0]===o.b[1]-o.b[0]&&bag(a,o.a)===bag(b,o.b))o.op='inv';
    return ops.map(({op,a:x,b:y,to,at})=>to?{op,a:x,b:y,to,at}:{op,a:x,b:y});
  }
  const join=(list,[s,e])=>list.slice(s,e).map(t=>t.s).join(' ');
  function sigla(i){return i<26?String.fromCharCode(65+i):'W'+(i+1)}
  // witnesses: [{siglum,label,passages:[string]}]. The first witness is the base.
  function collate(witnesses,{level='normal',threshold=.38,moves=.5}={}){
    if(!Array.isArray(witnesses)||witnesses.length<2||witnesses.length>6)throw Error('Compare de 2 à 6 témoins.');
    const W=witnesses.map((w,k)=>{
      const passages=(w.passages||[]).map(String);
      if(!passages.length)throw Error('Le témoin '+(w.siglum||sigla(k))+' ne contient aucun passage.');
      return {siglum:String(w.siglum||sigla(k)).slice(0,12),label:String(w.label||'').slice(0,200),p:passages.map(t=>profile(t,level))};
    });
    if(new Set(W.map(w=>w.siglum)).size!==W.length)throw Error('Chaque témoin doit avoir un sigle distinct.');
    const base=W[0];
    const rows=base.p.map((p,i)=>({key:'b'+i,base:i,text:p.text,cells:[{w:0,j:i,status:'base'}]}));
    const extra=[],stats=W.map(()=>({same:0,variant:0,lacuna:0,moved:0,added:0}));
    for(let k=1;k<W.length;k++){
      const w=W[k],{pairs,sim}=align(base.p,w.p,threshold);
      const toBase=new Map(),usedBase=new Set();
      for(const [i,j,s] of pairs){toBase.set(j,{i,s,moved:false});usedBase.add(i)}
      // Moves: an unmatched passage that strongly resembles an unmatched base passage.
      const lonelyB=base.p.map((_,i)=>i).filter(i=>!usedBase.has(i));
      const lonelyW=w.p.map((_,j)=>j).filter(j=>!toBase.has(j));
      const cand=[];
      for(const i of lonelyB)for(const j of lonelyW){const s=sim(i,j)||similarity(base.p[i],w.p[j]);if(s>=moves)cand.push([s,i,j])}
      cand.sort((x,y)=>y[0]-x[0]);
      for(const [s,i,j] of cand){if(usedBase.has(i)||toBase.has(j))continue;toBase.set(j,{i,s,moved:true});usedBase.add(i)}
      for(const [j,{i,s,moved}] of toBase){
        const same=base.p[i].key===w.p[j].key;
        const status=moved?'moved':same?'same':'variant';
        stats[k][same&&!moved?'same':status]++;
        const cell={w:k,j,status,sim:+s.toFixed(3),text:w.p[j].text};
        if(!same||moved)cell.ops=diff(base.p[i].tk,w.p[j].tk);
        if(moved){
          // Where the witness places it: after the base passage aligned before it in the witness order.
          let prev=-1;for(let q=j-1;q>=0;q--){const t=toBase.get(q);if(t&&!t.moved){prev=t.i;break}}
          cell.after=prev;
        }
        rows[i].cells.push(cell);
      }
      for(const i of lonelyB)if(!usedBase.has(i)){rows[i].cells.push({w:k,status:'lacuna'});stats[k].lacuna++}
      for(const j of w.p.map((_,j)=>j).filter(j=>!toBase.has(j))){
        let anchor=-1;for(let q=j-1;q>=0;q--){const t=toBase.get(q);if(t){anchor=t.i;break}}
        const near=extra.find(x=>x.anchor===anchor&&!x.cells.some(c=>c.w===k)&&similarity(x.profile,w.p[j])>=threshold);
        if(near)near.cells.push({w:k,j,status:'added',text:w.p[j].text});
        else extra.push({key:'x'+k+'-'+j,anchor,base:null,text:w.p[j].text,profile:w.p[j],cells:[{w:k,j,status:'added',text:w.p[j].text}]});
        stats[k].added++;
      }
    }
    const ordered=[];
    for(const x of extra.filter(x=>x.anchor===-1))ordered.push(x);
    rows.forEach((r,i)=>{ordered.push(r);for(const x of extra.filter(x=>x.anchor===i))ordered.push(x)});
    for(const r of ordered){
      delete r.profile;
      r.cells.sort((a,b)=>a.w-b.w);
      r.agree=r.cells.every(c=>c.status==='base'||c.status==='same')&&r.cells.length===W.length;
    }
    return {schema:'turath-collation-1',level,threshold,witnesses:W.map(w=>({siglum:w.siglum,label:w.label,count:w.p.length})),rows:ordered,stats};
  }
  // Apparatus entries for one collation. Readings are grouped by their normalised text.
  function apparatus(col){
    const entries=[],S=k=>col.witnesses[k].siglum,lv=col.level;
    for(const r of col.rows){
      if(r.base===null){
        const wits=r.cells.map(c=>S(c.w));
        entries.push({id:r.key+':add',row:r.key,kind:'verse-add',lemma:'',span:null,readings:[{text:r.text,wits,kind:'add'}],lemmaWits:[]});
        continue;
      }
      const baseTk=tokens(r.text,lv),groups=new Map();
      for(const c of r.cells){
        if(c.status==='lacuna'){
          const k='verse-om';
          if(!groups.has(k))groups.set(k,{kind:'verse-om',span:[0,baseTk.length],readings:new Map()});
          const g=groups.get(k);if(!g.readings.has(''))g.readings.set('',{text:'',wits:[],kind:'om'});g.readings.get('').wits.push(S(c.w));
          continue;
        }
        if(c.status==='moved'){
          const k='verse-tr';
          if(!groups.has(k))groups.set(k,{kind:'verse-tr',span:[0,baseTk.length],readings:new Map()});
          const g=groups.get(k),t='après '+(c.after<0?'le début':'le passage '+(c.after+1));
          if(!g.readings.has(t))g.readings.set(t,{text:t,wits:[],kind:'tr'});g.readings.get(t).wits.push(S(c.w));
        }
        if(!c.ops)continue;
        const wTk=tokens(c.text,lv);
        for(const o of c.ops){
          if(o.op==='eq')continue;
          if(o.op==='tr'&&o.a[0]===o.a[1])continue;
          const k=o.op+':'+o.a[0]+'-'+o.a[1];
          if(!groups.has(k))groups.set(k,{kind:o.op,span:o.a,readings:new Map()});
          const words=o.op==='tr'?join(wTk,o.to):'',after=o.op==='tr'&&o.at>0?join(baseTk,[o.at-1,o.at]):'';
          const text=o.op==='om'?'':o.op==='tr'?words+(after?' après '+after:' au début'):join(wTk,o.b),nk=norm(text,lv);
          const g=groups.get(k);
          if(!g.readings.has(nk))g.readings.set(nk,o.op==='tr'?{text,wits:[],kind:'tr',words,after,at:o.at}:{text,wits:[],kind:o.op});
          g.readings.get(nk).wits.push(S(c.w));
        }
      }
      for(const [k,g] of groups){
        const variantWits=new Set([...g.readings.values()].flatMap(x=>x.wits));
        const lemmaWits=r.cells.filter(c=>c.status!=='lacuna'&&!variantWits.has(S(c.w))).map(c=>S(c.w));
        entries.push({id:r.key+':'+k,row:r.key,kind:g.kind,span:g.span,
          lemma:g.kind==='add'?'':join(baseTk,g.span),
          anchor:g.kind==='add'?join(baseTk,[Math.max(0,g.span[0]-1),g.span[0]]):'',
          lemmaWits,readings:[...g.readings.values()]});
      }
    }
    return entries;
  }
  const label={sub:'',om:'om.',add:'add.',tr:'transp.',inv:'inv.','verse-om':'om. le passage','verse-add':'passage ajouté','verse-tr':'passage déplacé'};
  // The apparatus line as typed parts, so a page can isolate each script (bidi) and a file can join them.
  function lineParts(entry){
    const P=[],push=(t,v)=>{if(v)P.push({t,v})};
    if(entry.kind==='verse-add')push('mark','+');
    else if(entry.kind.startsWith('verse'))push('mark','§');
    else if(entry.kind==='add'){if(entry.anchor){push('text',entry.anchor);push('mark',' +')}else push('mark','+')}
    else push('text',entry.lemma);
    push('sep',' ] ');
    if(entry.lemmaWits.length){push('sig',entry.lemmaWits.join(', '));push('sep',' — ')}
    entry.readings.forEach((r,i)=>{
      if(i)push('sep',' — ');
      if(entry.kind==='verse-om'||r.kind==='om')push('label',entry.kind==='verse-om'?label['verse-om']:'om.');
      else if(entry.kind==='verse-tr')push('label',label['verse-tr']+' '+r.text);
      else if(entry.kind==='verse-add')push('label',label['verse-add']);
      else if(r.kind==='tr'){push('label','transp. ');push('text',r.words);push('label',r.after?' après ':' au début');push('text',r.after)}
      else{if(label[r.kind])push('label',label[r.kind]+' ');push('text',r.text)}
      push('sep',' ');push('sig',r.wits.join(', '));
    });
    return P;
  }
  const line=entry=>lineParts(entry).map(p=>p.v).join('');
  // Apply editorial choices to the base passage. Choices: {entryId:{pick:-1 lemma | n reading | 'custom',text}}.
  function edited(col,entries,choices){
    const out=[],conflicts=[];
    for(const r of col.rows){
      const choose=entries.filter(x=>x.row===r.key&&choices[x.id]&&choices[x.id].pick!==-1);
      if(r.base===null){
        const c=choose.find(x=>x.kind==='verse-add');
        if(c)out.push({row:r.key,text:choices[c.id].pick==='custom'?String(choices[c.id].text||''):c.readings[choices[c.id].pick]?.text||r.text,chosen:true});
        continue;
      }
      if(choose.some(x=>x.kind==='verse-om')){out.push({row:r.key,text:'',omitted:true,chosen:true});continue}
      const tk=tokens(r.text,col.level),n=tk.length;
      const gone=new Array(n).fill(false),before=Array.from({length:n+1},()=>[]);
      const spans=choose.filter(x=>!x.kind.startsWith('verse')).sort((a,b)=>a.span[0]-b.span[0]||a.span[1]-b.span[1]);
      let applied=0;
      for(const x of spans){
        const ch=choices[x.id],[s0,s1]=x.span;
        if(gone.slice(s0,s1).some(Boolean)){conflicts.push(x.id);continue}
        const pick=ch.pick==='custom'?null:x.readings[ch.pick];
        if(ch.pick!=='custom'&&!pick){conflicts.push(x.id);continue}
        const text=ch.pick==='custom'?String(ch.text||''):pick.kind==='tr'?pick.words:pick.text;
        const words=text.split(/\s+/).filter(Boolean);
        for(let i=s0;i<s1;i++)gone[i]=true;
        // A transposition puts the words back where the witness has them; anything else replaces in place.
        const at=pick?.kind==='tr'?Math.min(n,Math.max(0,pick.at)):s0;
        before[at].push(...words);
        applied++;
      }
      const parts=[];
      for(let i=0;i<=n;i++){parts.push(...before[i]);if(i<n&&!gone[i])parts.push(tk[i].s)}
      out.push({row:r.key,text:applied?parts.join(' '):r.text,chosen:applied>0});
    }
    return {passages:out,conflicts};
  }
  // Cautious restitution markup.
  // [...] or […] unknown gap · […5] or [?5] estimated characters · [texte?] unclear
  // ⟨texte⟩ or {texte} supplied by the editor · ⟦texte⟧ or [[texte]] deleted in the source.
  function restitution(input){
    const s=String(input??''),seg=[],errors=[];
    let i=0,buf='';
    const flush=()=>{if(buf){seg.push({t:'text',v:buf});buf=''}};
    const close=(open,end,type,len=1)=>{
      const k=s.indexOf(end,i+len);
      if(k<0){errors.push({at:i,msg:'Signe '+open+' sans fermeture.'});buf+=s.slice(i,i+len);i+=len;return}
      const inner=s.slice(i+len,k);
      if(/[[\]⟨⟩{}⟦⟧]/.test(inner))errors.push({at:i,msg:'Signes imbriqués dans '+open+'…'+end+'.'});
      flush();
      if(type==='bracket'){
        const gap=inner.match(/^(?:\.\.\.|…|\?)(\d{1,3})?$/);
        if(gap)seg.push({t:'gap',n:gap[1]?+gap[1]:0});
        else if(/\?$/.test(inner)&&inner.length>1)seg.push({t:'unclear',v:inner.slice(0,-1)});
        else{errors.push({at:i,msg:'Crochets sans sens défini · utiliser […], […3], [mot?].'});seg.push({t:'text',v:'['+inner+']'})}
      }else seg.push({t:type,v:inner});
      i=k+end.length;
    };
    while(i<s.length){
      const c=s[i];
      if(s.startsWith('[[',i))close('[[',']]','del',2);
      else if(c==='[')close('[',']','bracket');
      else if(c==='⟨')close('⟨','⟩','supplied');
      else if(c==='{')close('{','}','supplied');
      else if(c==='⟦')close('⟦','⟧','del');
      else if(']⟩}⟧'.includes(c)){errors.push({at:i,msg:'Signe '+c+' sans ouverture.'});buf+=c;i++}
      else{buf+=c;i++}
    }
    flush();
    const visible=seg.map(x=>x.t==='text'||x.t==='unclear'||x.t==='del'?x.v:x.t==='gap'?' ':'').join('').replace(/\s+/g,' ').trim();
    const reading=seg.map(x=>x.t==='text'||x.t==='unclear'||x.t==='supplied'?x.v:x.t==='gap'?' … ':'').join('').replace(/\s+/g,' ').trim();
    const marked=seg.some(x=>x.t!=='text');
    return {segments:seg,errors,visible,reading,marked,counts:{gap:seg.filter(x=>x.t==='gap').length,unclear:seg.filter(x=>x.t==='unclear').length,supplied:seg.filter(x=>x.t==='supplied').length,del:seg.filter(x=>x.t==='del').length}};
  }
  function restitutionHtml(input,esc){
    const r=restitution(input);
    return r.segments.map(x=>x.t==='text'?esc(x.v):
      x.t==='gap'?`<span class="at-gap" title="${x.n?'Environ '+x.n+' caractères illisibles':'Lacune d’étendue inconnue'}">[${x.n?'…'+x.n:'…'}]</span>`:
      x.t==='unclear'?`<span class="at-unclear" title="Lecture incertaine">${esc(x.v)}</span>`:
      x.t==='supplied'?`<span class="at-supplied" title="Restitution proposée, non visible">⟨${esc(x.v)}⟩</span>`:
      `<del class="at-del" title="Supprimé dans la source">${esc(x.v)}</del>`).join('');
  }
  // Search one layer: 'visible' excludes proposals, 'reading' includes them.
  function findInLayer(passages,query,layer='visible',level='normal'){
    const q=norm(query,level);
    if(q.length<2)return [];
    return passages.map((p,i)=>({i,r:restitution(p)})).filter(({r})=>norm(layer==='visible'?r.visible:r.reading,level).includes(q)).map(({i,r})=>({i,visible:r.visible,reading:r.reading}));
  }
  // Two independent transcriptions of the same folio. Divergences are listed, never merged silently.
  function divergences(a,b,level='normal'){
    const A=a.map(t=>profile(restitution(t).reading,level)),B=b.map(t=>profile(restitution(t).reading,level));
    const {pairs}=align(A,B,.3),out=[];
    const mA=new Set(pairs.map(p=>p[0])),mB=new Set(pairs.map(p=>p[1]));
    for(const [i,j] of pairs){
      if(A[i].key===B[j].key)continue;
      for(const o of diff(A[i].tk,B[j].tk)){
        if(o.op==='eq')continue;
        out.push({id:'l'+i+'.'+o.a[0]+'-'+o.a[1]+'.'+j+'.'+o.b[0]+'-'+o.b[1],line:i,lineB:j,op:o.op,a:o.a,b:o.b,
          aText:join(A[i].tk,o.a),bText:join(B[j].tk,o.b)});
      }
    }
    a.forEach((t,i)=>{if(!mA.has(i))out.push({id:'onlyA'+i,line:i,lineB:-1,op:'line-a',aText:t,bText:''})});
    b.forEach((t,j)=>{if(!mB.has(j))out.push({id:'onlyB'+j,line:-1,lineB:j,op:'line-b',aText:'',bText:t})});
    return out.sort((x,y)=>(x.line<0?(x.lineB+.5):x.line)-(y.line<0?(y.lineB+.5):y.line));
  }
  function reconcile(a,list,decisions,level='normal'){
    const lines=a.map(t=>({tk:tokens(restitution(t).reading,level),keep:true,extra:[]}));
    const open=[];
    const changes=new Map();
    for(const d of list){
      const pick=decisions[d.id]?.pick;
      if(!pick){open.push(d.id);continue}
      const text=pick==='a'?d.aText:pick==='b'?d.bText:String(decisions[d.id].text||'');
      if(d.op==='line-a'){if(pick!=='a')lines[d.line].keep=pick==='c'?text:false;continue}
      if(d.op==='line-b'){if(pick!=='a'){const anchor=Math.min(lines.length-1,Math.max(0,d.lineB-1));lines[anchor].extra.push(text)}continue}
      if(!changes.has(d.line))changes.set(d.line,[]);
      changes.get(d.line).push({a:d.a,text,op:d.op});
    }
    const out=lines.map((l,i)=>{
      if(l.keep===false)return null;
      if(typeof l.keep==='string')return l.keep;
      const parts=l.tk.map(t=>t.s);
      for(const c of (changes.get(i)||[]).sort((x,y)=>y.a[0]-x.a[0])){
        const words=c.text?c.text.split(/\s+/):[];
        parts.splice(c.a[0],c.op==='add'?0:c.a[1]-c.a[0],...words);
      }
      return parts.join(' ');
    });
    const text=[];
    out.forEach((t,i)=>{if(t!==null)text.push(t);text.push(...lines[i].extra)});
    return {text,open};
  }
  // Incipit inquiry: rank catalogued beginnings by trigram similarity. Never attributes.
  function incipit(text,words=12,level='loose'){
    const first=String(text??'').split(/\n/).find(l=>l.trim())||'';
    return tokens(restitution(first).reading,level).slice(0,words).map(t=>t.n).join(' ');
  }
  function inquire(query,candidates,{limit=8,min=.28,level='loose'}={}){
    const q=incipit(query,16,level);
    if(q.replace(/ /g,'').length<6)throw Error('Saisis au moins quelques mots du début du texte.');
    const qg=grams(q),qt=tokens(q,level);
    return candidates.map(c=>{
      const inc=incipit(c.text,16,level),g=grams(inc);
      const score=dice(qg,g);
      return {...c,incipit:inc,score:+score.toFixed(3),ops:score>=min?diff(qt,tokens(inc,level)):[]};
    }).filter(x=>x.score>=min).sort((a,b)=>b.score-a.score).slice(0,limit);
  }
  return {norm,tokens,similarity,profile,align,diff,collate,apparatus,line,lineParts,edited,restitution,restitutionHtml,findInLayer,divergences,reconcile,incipit,inquire,sigla,join};
})();
if(typeof module!=='undefined')module.exports=Critique;
