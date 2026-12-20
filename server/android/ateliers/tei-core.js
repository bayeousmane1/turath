/* TEI P5 exchange. A small XML reader without DTD or entity expansion, and a writer that keeps
   passage identifiers, apparatus entries, notes and cautious restitution markup. */
const Tei=(()=>{
  'use strict';
  const MAX=8*1024*1024,MAX_NODES=300000,MAX_DEPTH=256;
  const ENT={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"};
  function decode(s,at){
    return s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z]+);/g,(all,k)=>{
      if(k[0]==='#'){
        const n=k[1]==='x'?parseInt(k.slice(2),16):parseInt(k.slice(1),10);
        if(!(n>0&&n<=0x10FFFF)||(n>=0xD800&&n<=0xDFFF))throw Error('Caractère numérique invalide près de la position '+at+'.');
        return String.fromCodePoint(n);
      }
      if(!(k in ENT))throw Error('Entité &'+k+'; inconnue. Seules les entités XML de base sont acceptées.');
      return ENT[k];
    });
  }
  function parse(src){
    if(typeof src!=='string'||!src.trim())throw Error('Document XML vide ou illisible.');
    if(src.length>MAX)throw Error('Document TEI supérieur à 8 Mio.');
    src=src.replace(/^\uFEFF/,'');
    const doc={name:'#doc',attrs:{},children:[]},stack=[doc];
    let i=0,nodes=0;
    const line=at=>src.slice(0,at).split('\n').length;
    const top=()=>stack[stack.length-1];
    const text=t=>{if(t){const d=decode(t,i);if(stack.length===1){if(d.trim())throw Error('Texte hors de l’élément racine ligne '+line(i)+'.');return}top().children.push(d)}};
    while(i<src.length){
      const lt=src.indexOf('<',i);
      if(lt<0){text(src.slice(i));break}
      if(lt>i)text(src.slice(i,lt));
      if(++nodes>MAX_NODES)throw Error('Document trop volumineux pour cet appareil.');
      if(src.startsWith('<!--',lt)){const e=src.indexOf('-->',lt+4);if(e<0)throw Error('Commentaire non fermé ligne '+line(lt)+'.');i=e+3;continue}
      if(src.startsWith('<![CDATA[',lt)){const e=src.indexOf(']]>',lt+9);if(e<0)throw Error('Section CDATA non fermée.');top().children.push(src.slice(lt+9,e));i=e+3;continue}
      if(src.startsWith('<?',lt)){const e=src.indexOf('?>',lt+2);if(e<0)throw Error('Instruction non fermée.');i=e+2;continue}
      if(src.startsWith('<!',lt))throw Error('DOCTYPE ou déclaration d’entité refusés ligne '+line(lt)+'. Exporte le TEI sans DTD.');
      if(src[lt+1]==='/'){
        const e=src.indexOf('>',lt);if(e<0)throw Error('Balise fermante incomplète.');
        const name=src.slice(lt+2,e).trim(),cur=stack.pop();
        if(!cur||cur===doc||cur.name!==name)throw Error('Balise </'+name+'> inattendue ligne '+line(lt)+'.');
        i=e+1;continue;
      }
      const m=/^<([A-Za-z_][\w.:-]*)/.exec(src.slice(lt,lt+256));
      if(!m)throw Error('Balise illisible ligne '+line(lt)+'.');
      const el={name:m[1],attrs:{},children:[]};
      let j=lt+m[0].length,closed=false;
      for(;;){
        while(/\s/.test(src[j]||''))j++;
        if(src.startsWith('/>',j)){closed=true;j+=2;break}
        if(src[j]==='>'){j++;break}
        const a=/^([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/.exec(src.slice(j,j+65536));
        if(!a)throw Error('Attribut illisible dans <'+el.name+'> ligne '+line(j)+'.');
        if(a[1] in el.attrs)throw Error('Attribut répété '+a[1]+' ligne '+line(j)+'.');
        el.attrs[a[1]]=decode(a[2]??a[3],j);
        j+=a[0].length;
      }
      if(stack.length===1&&doc.children.some(c=>typeof c==='object'))throw Error('Plusieurs éléments racine.');
      top().children.push(el);
      if(!closed){if(stack.length>MAX_DEPTH)throw Error('Imbrication trop profonde.');stack.push(el)}
      i=j;
    }
    if(stack.length!==1)throw Error('Balise <'+top().name+'> non fermée.');
    const root=doc.children.find(c=>typeof c==='object');
    if(!root)throw Error('Aucun élément racine.');
    return root;
  }
  const local=n=>n.name.split(':').pop();
  const kids=(n,name)=>n.children.filter(c=>typeof c==='object'&&(!name||local(c)===name));
  const find=(n,path)=>{let cur=[n];for(const p of path.split('/'))cur=cur.flatMap(c=>kids(c,p));return cur};
  const first=(n,path)=>find(n,path)[0];
  const plain=n=>!n?'':typeof n==='string'?n:n.children.map(plain).join('');
  const squash=s=>String(s).replace(/\s+/g,' ').trim();
  const wits=v=>String(v||'').split(/\s+/).filter(Boolean).map(x=>x.replace(/^#/,''));
  // Inline content to cautious restitution markup. Apparatus and notes are collected aside.
  function inline(node,ctx){
    let out='';
    for(const c of node.children){
      if(typeof c==='string'){out+=c.replace(/\s+/g,' ');continue}
      const k=local(c);
      if(k==='note'){
        const type=c.attrs.type||'';
        const t=squash(plain(c));
        if(type==='transliteration'||type==='phonetic')ctx.phonetic=t;
        else if(type==='translation')ctx.translation=t;
        else if(t)ctx.notes.push({type,text:t});
        continue;
      }
      if(k==='app'){
        const lem=kids(c,'lem')[0],rdgs=kids(c,'rdg');
        const before=out.replace(/\s+$/,'');
        const lemText=squash(lem?inline(lem,ctx):rdgs[0]?inline(rdgs[0],ctx):'');
        const at=(before?before+' ':'').length;
        out=(before?before+' ':'')+lemText+' ';
        ctx.apps.push({at:-1,lemma:lemText,lemWit:wits(lem?.attrs.wit),readings:rdgs.filter(r=>r!==(!lem&&rdgs[0])).map(r=>({wit:wits(r.attrs.wit),text:squash(plain(r))})),_at:at});
        continue;
      }
      if(k==='gap'){const q=c.attrs.quantity&&/^\d{1,3}$/.test(c.attrs.quantity)&&(c.attrs.unit||'chars').startsWith('char')?c.attrs.quantity:'';out+='[…'+q+']';continue}
      if(k==='unclear'){out+='['+squash(inline(c,ctx))+'?]';continue}
      if(k==='supplied'){out+='⟨'+squash(inline(c,ctx))+'⟩';continue}
      if(k==='del'){out+='⟦'+squash(inline(c,ctx))+'⟧';continue}
      if(k==='choice'){
        const best=kids(c,'corr')[0]||kids(c,'reg')[0]||kids(c,'expan')[0];
        const other=kids(c,'sic')[0]||kids(c,'orig')[0]||kids(c,'abbr')[0];
        if(other)ctx.notes.push({type:'choice',text:'Source : '+squash(plain(other))+(best?' · retenu : '+squash(plain(best)):'')});
        out+=squash(inline(best||other||c,ctx));continue;
      }
      if(k==='lb'||k==='cb'||k==='pb'){out+=' ';continue}
      out+=inline(c,ctx);
    }
    return out;
  }
  function importTei(xml){
    const root=parse(xml),warnings=[];
    if(local(root)!=='TEI')throw Error('L’élément racine doit être <TEI>.');
    const head=first(root,'teiHeader');
    if(!head)throw Error('En-tête teiHeader absent.');
    const t=s=>squash(plain(first(head,s)));
    const titleNodes=find(head,'fileDesc/titleStmt/title');
    const meta={
      title:squash(plain(titleNodes[0]))||'Sans titre',
      alt:titleNodes.slice(1).map(x=>squash(plain(x))).filter(Boolean).join(' · '),
      author:t('fileDesc/titleStmt/author')||'Attribution à préciser',
      lang:'',genre:'',
      source:[t('fileDesc/sourceDesc/msDesc/msIdentifier/settlement'),t('fileDesc/sourceDesc/msDesc/msIdentifier/repository'),t('fileDesc/sourceDesc/msDesc/msIdentifier/idno'),t('fileDesc/sourceDesc/bibl')].filter(Boolean).join(' · '),
      edition:[t('fileDesc/editionStmt/edition'),t('fileDesc/publicationStmt/date')].filter(Boolean).join(' · '),
      rights:t('fileDesc/publicationStmt/availability'),
      credit:find(head,'fileDesc/titleStmt/respStmt').map(r=>squash(plain(r))).join(' · '),
      notes:t('fileDesc/notesStmt/note')
    };
    const lang=first(head,'profileDesc/langUsage/language');
    const text=first(root,'text');
    meta.lang=lang?.attrs.ident||text?.attrs['xml:lang']||'';
    const witnesses=find(head,'fileDesc/sourceDesc/listWit/witness').map(w=>({id:w.attrs['xml:id']||'',label:squash(plain(w))})).filter(w=>w.id);
    const body=text&&first(text,'body');
    if(!body)throw Error('Corps du texte <body> absent.');
    const passages=[],seen=new Set();
    function take(el,refrain){
      const ctx={notes:[],apps:[],phonetic:'',translation:''};
      const raw=inline(el,ctx);
      const textOut=squash(raw);
      // Offsets were computed on the unsquashed text. Recompute them on the final string.
      let cursor=0;
      for(const a of ctx.apps){
        const k=a.lemma?textOut.indexOf(a.lemma,cursor):-1;
        a.at=k<0?(a.lemma?-1:Math.min(cursor,textOut.length)):k;
        a.len=a.lemma.length;
        if(k>=0)cursor=k+a.lemma.length;
        if(a.at<0)warnings.push('Variante sans position retrouvée dans '+(el.attrs['xml:id']||'un passage')+'.');
        delete a._at;
      }
      let id=el.attrs['xml:id']||'';
      if(id&&seen.has(id)){warnings.push('Identifiant répété '+id+'.');id=''}
      if(id)seen.add(id);
      if(!textOut&&!ctx.apps.length)return;
      passages.push({id,n:el.attrs.n||'',text:textOut,phonetic:ctx.phonetic,translation:ctx.translation,
        refrain:el.attrs.type==='refrain'||refrain,notes:ctx.notes,apps:ctx.apps});
    }
    (function walk(n,refrain){
      for(const c of kids(n)){
        const k=local(c);
        if(k==='l'||k==='p'||k==='ab')take(c,refrain);
        else if(k==='head')continue;
        else if(k==='note'&&c.attrs.type)continue;
        else walk(c,refrain||(k==='lg'&&c.attrs.type==='refrain'));
      }
    })(body,false);
    if(!passages.length)throw Error('Aucun passage <l>, <p> ou <ab> dans le corps du texte.');
    if(passages.length>20000)throw Error('Au plus 20 000 passages.');
    passages.forEach((p,i)=>{if(!p.id){p.id='p'+(i+1);while(seen.has(p.id))p.id+='_';seen.add(p.id)}});
    return {meta,witnesses,passages,warnings};
  }
  const x=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const idsafe=s=>{const v=String(s||'').replace(/[^\w.-]/g,'_');return /^[A-Za-z_]/.test(v)?v:'id_'+v};
  // Cautious restitution markup to TEI elements.
  function markup(text){
    if(typeof Critique==='undefined')return x(text);
    return Critique.restitution(text).segments.map(s=>s.t==='text'?x(s.v):
      s.t==='gap'?(s.n?`<gap reason="illegible" quantity="${s.n}" unit="chars"/>`:'<gap reason="illegible"/>'):
      s.t==='unclear'?`<unclear>${x(s.v)}</unclear>`:s.t==='supplied'?`<supplied reason="illegible">${x(s.v)}</supplied>`:`<del>${x(s.v)}</del>`).join('');
  }
  const ref=list=>list.map(w=>'#'+idsafe(w)).join(' ');
  function exportTei(work){
    const m=work.meta||{},W=work.witnesses||[],P=work.passages||[];
    if(!P.length)throw Error('Aucun passage à exporter.');
    const lines=[];
    const ids=new Set();
    for(const [i,p] of P.entries()){
      let id=idsafe(p.id||'p'+(i+1));while(ids.has(id))id+='_';ids.add(id);
      const text=String(p.text||'');
      const apps=(p.apps||[]).filter(a=>a.at>=0&&a.at+(a.len??a.lemma.length)<=text.length).sort((a,b)=>a.at-b.at);
      let body='',cur=0;const standoff=[];
      for(const a of apps){
        const len=a.len??a.lemma.length;
        if(a.at<cur){standoff.push(a);continue}
        const piece=text.slice(cur,a.at),lem=text.slice(a.at,a.at+len);
        if(/[[\]⟨⟩{}⟦⟧]/.test(lem)){standoff.push(a);continue}
        body+=markup(piece)+`<app><lem${a.lemWit?.length?` wit="${ref(a.lemWit)}"`:''}>${x(lem)}</lem>`+
          (a.readings||[]).map(r=>`<rdg wit="${ref(r.wit||[])}">${x(r.text)}</rdg>`).join('')+'</app>';
        cur=a.at+len;
      }
      body+=markup(text.slice(cur));
      for(const a of standoff.concat((p.apps||[]).filter(a=>a.at<0)))
        body+=`<note type="apparatus">${x((a.lemma||'+')+' ] '+(a.readings||[]).map(r=>(r.text||'om.')+' '+(r.wit||[]).join(' ')).join(' · '))}</note>`;
      if(p.phonetic)body+=`<note type="transliteration">${x(p.phonetic)}</note>`;
      if(p.translation)body+=`<note type="translation">${x(p.translation)}</note>`;
      for(const n of p.notes||[])body+=`<note${n.type?` type="${x(n.type)}"`:''}>${x(n.text)}</note>`;
      lines.push(`        <l xml:id="${x(id)}"${p.n?` n="${x(p.n)}"`:''}${p.refrain?' type="refrain"':''}>${body}</l>`);
    }
    const listWit=W.length?`\n        <listWit>\n${W.map(w=>`          <witness xml:id="${x(idsafe(w.id))}">${x(w.label||w.id)}</witness>`).join('\n')}\n        </listWit>`:'';
    const lang=m.lang?`\n    <profileDesc><langUsage><language ident="${x(m.lang)}">${x(m.lang)}</language></langUsage></profileDesc>`:'';
    return `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0">
  <teiHeader>
    <fileDesc>
      <titleStmt>
        <title>${x(m.title||'Sans titre')}</title>${m.alt?`\n        <title type="alt">${x(m.alt)}</title>`:''}
        <author>${x(m.author||'Attribution à préciser')}</author>${m.credit?`\n        <respStmt><resp>Transcription et traduction</resp><name>${x(m.credit)}</name></respStmt>`:''}
      </titleStmt>${m.edition?`\n      <editionStmt><edition>${x(m.edition)}</edition></editionStmt>`:''}
      <publicationStmt><p>Export privé TURÂTH. Aucune attribution certifiée.</p>${m.rights?`<availability><p>${x(m.rights)}</p></availability>`:''}</publicationStmt>${m.notes?`\n      <notesStmt><note>${x(m.notes)}</note></notesStmt>`:''}
      <sourceDesc>
        <bibl>${x(m.source||'Source à préciser')}</bibl>${listWit}
      </sourceDesc>
    </fileDesc>${lang}
  </teiHeader>
  <text${m.lang?` xml:lang="${x(m.lang)}"`:''}>
    <body>
      <lg>
${lines.join('\n')}
      </lg>
    </body>
  </text>
</TEI>
`;
  }
  // Same structure on both sides: identifiers, text, layers, notes and apparatus.
  function signature(work){
    return JSON.stringify(work.passages.map(p=>[p.id,p.n,p.text,p.phonetic,p.translation,!!p.refrain,
      (p.notes||[]).map(n=>[n.type,n.text]),(p.apps||[]).map(a=>[a.at,a.lemma,a.lemWit,a.readings.map(r=>[r.wit,r.text])])]));
  }
  // Collation output to an exchangeable edition: base text with inline variants.
  function fromCollation(col,entries,meta){
    const byRow=new Map(entries.map(e=>[e.row,[]]));
    for(const e of entries)byRow.get(e.row).push(e);
    const passages=[];
    for(const r of col.rows){
      if(r.base===null)continue;
      const tk=Critique.tokens(r.text,col.level);
      const apps=[],notes=[];
      for(const e of byRow.get(r.key)||[]){
        // Verse-level differences, additions and transpositions are recorded as apparatus notes.
        if(e.kind.startsWith('verse')||e.kind==='add'||e.kind==='tr'){notes.push({type:'apparatus',text:Critique.line(e)});continue}
        const start=tk[e.span[0]],end=tk[e.span[1]-1];
        if(!start||!end){notes.push({type:'apparatus',text:Critique.line(e)});continue}
        const at=start.at,len=end.at+end.s.length-start.at;
        if(apps.some(a=>at<a.at+a.len&&a.at<at+len)){notes.push({type:'apparatus',text:Critique.line(e)});continue}
        apps.push({at,len,lemma:r.text.slice(at,at+len),lemWit:e.lemmaWits,readings:e.readings.map(x=>({wit:x.wits,text:x.kind==='om'?'':x.text}))});
      }
      apps.sort((a,b)=>a.at-b.at);
      passages.push({id:'p'+(r.base+1),n:String(r.base+1),text:r.text,apps,notes});
    }
    for(const r of col.rows.filter(r=>r.base===null)){
      const target=passages[Math.max(0,col.rows.indexOf(r)-1)]||passages[0];
      target?.notes.push({type:'apparatus',text:'Passage ajouté dans '+r.cells.map(c=>col.witnesses[c.w].siglum).join(', ')+' : '+r.text});
    }
    return {meta:meta||{title:'Collation'},witnesses:col.witnesses.map(w=>({id:w.siglum,label:w.label||w.siglum})),passages};
  }
  return {parse,importTei,exportTei,signature,fromCollation,plain,local};
})();
if(typeof module!=='undefined')module.exports=Tei;
