/* Textual criticism tools. Witness texts are frozen inside each record so a collation stays reproducible. */
(()=>{
  'use strict';
  const K=AtKit,C=Critique,S=AtStore,esc=K.esc;
  const levels=[['normal','Sans voyelles ni ponctuation'],['loose','Graphies voisines (ة/ه, hamza)'],['strict','Graphie exacte']];
  const statusName={base:'Base',same:'Identique',variant:'Variante',lacuna:'Absent',moved:'Déplacé',added:'Ajouté'};
  const lines=t=>String(t||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.trim()).filter(Boolean);
  async function workOptions(){
    const works=await AtSources.works();
    return [['','Texte saisi ou fichier'],...works.map(b=>[b.id,AtSources.label(b)])];
  }
  // Word-level highlighting of a witness against the base.
  function marked(text,ops,side,level){
    const tk=C.tokens(text,level);
    if(!ops||!tk.length)return esc(text);
    const cls=new Array(tk.length).fill('');
    for(const o of ops){
      if(o.op==='eq')continue;
      const [s,e]=side==='a'?o.a:o.b;
      for(let i=s;i<e;i++)cls[i]=o.op==='sub'?'at-w-sub':o.op==='tr'||o.op==='inv'?'at-w-tr':side==='a'?'at-w-om':'at-w-add';
    }
    let out='',pos=0;
    tk.forEach((t,i)=>{out+=esc(text.slice(pos,t.at));out+=cls[i]?`<mark class="${cls[i]}">${esc(t.s)}</mark>`:esc(t.s);pos=t.at+t.s.length});
    return out+esc(text.slice(pos));
  }
  // Each Arabic or Latin fragment is isolated so sigla and brackets keep their place.
  const appLine=x=>C.lineParts(x).map(p=>p.t==='text'?`<bdi>${esc(p.v)}</bdi>`:p.t==='sig'?`<span class="at-sig">${esc(p.v)}</span>`:esc(p.v)).join('');
  function witnessForm(i,w,options){
    return `<fieldset class="at-wit" data-wit="${i}"><legend>Témoin ${esc(w.siglum||C.sigla(i))}${i===0?' · base':''}</legend>
      <div class="at-cols">${K.field('siglum'+i,'Sigle',{value:w.siglum||C.sigla(i),max:12})}${K.field('label'+i,'Description (cote, copiste, date)',{value:w.label||'',max:200})}</div>
      ${K.select('work'+i,'Source',options,w.bookId||'')}
      ${K.area('text'+i,'Passages, un par ligne',{value:(w.passages||[]).join('\n'),rows:5,hint:'Ignoré si une œuvre des fonds est choisie. Les signes de restitution sont lus.'})}
      ${K.filePick('wfile'+i,'Charger un fichier texte','.txt,.md,text/plain')}
    </fieldset>`;
  }
  Ateliers.tool({key:'collation',group:'critique',no:[24,25],glyph:'⫶',title:'Collation des témoins',
    summary:'Aligner jusqu’à six copies, repérer lacunes, ajouts, substitutions et strophes déplacées, puis établir l’apparat.',
    words:'variantes copies manuscrits comparer apparat lemme',
    intro:'Choisis une copie de base et jusqu’à cinq autres témoins. L’alignement tolère les strophes déplacées. Chaque différence reste attribuée à son témoin.',
    limits:'L’alignement est automatique et peut se tromper sur des passages très courts ou répétés. Il ne dit jamais quelle leçon est authentique : le choix éditorial reste humain, motivé et réversible.',
    async mount(ctx){
      let rec=null,col=null,entries=[],choices={},onlyDiff=true,tab='table';
      const options=await workOptions();
      async function list(){
        const all=await S.list('collation');
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Mes collations</h2>${K.btn('new','Nouvelle collation',{primary:true})}</div>
          ${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${r.data.witnesses.map(w=>esc(w.siglum)).join(' · ')} · ${K.stamp(r.at)}</small></div>
            <div class="at-row">${K.btn('open','Ouvrir',{value:r.id})}${K.btn('drop','Supprimer',{value:r.id})}</div></article>`).join(''):K.empty('Aucune collation enregistrée. Compare deux copies pour commencer.')}</section>`;
      }
      function editor(data){
        const ws=data?.witnesses||[{siglum:'A'},{siglum:'B'}];
        ctx.body().innerHTML=`<form class="at-panel" id="at-col-form"><div class="at-row"><h2>Témoins</h2>${K.btn('back','Mes collations')}</div>
          ${K.field('title','Titre de la collation',{value:data?.title||'',max:160})}
          ${K.select('level','Comparer',levels,data?.level||'normal')}
          <div id="at-wits">${ws.map((w,i)=>witnessForm(i,w,options)).join('')}</div>
          <div class="at-row">${K.btn('addwit','Ajouter un témoin')}${K.btn('run','Comparer les témoins',{primary:true})}</div></form>`;
      }
      async function readWitnesses(){
        const f=ctx.form('#at-col-form'),out=[];
        const n=ctx.$$('.at-wit').length;
        for(let i=0;i<n;i++){
          const siglum=K.text(f['siglum'+i],12,{required:true,label:'Le sigle'});
          let passages,source={type:'texte'};
          if(f['work'+i]){
            const book=(await AtSources.works()).find(b=>b.id===f['work'+i]);
            if(!book)throw Error('Œuvre introuvable pour le témoin '+siglum+'.');
            passages=(await AtSources.passages(book)).map(r=>r.text);
            source={type:'fonds',bookId:book.id,rev:book.rev,title:book.meta.title};
          }else passages=lines(f['text'+i]);
          if(!passages.length)throw Error('Le témoin '+siglum+' est vide.');
          out.push({siglum,label:K.text(f['label'+i],200),bookId:f['work'+i]||'',source,passages:passages.map(p=>C.restitution(p).reading)});
        }
        return {title:K.text(f.title,160)||'Collation '+out.map(w=>w.siglum).join('-'),level:f.level,witnesses:out};
      }
      function compute(data){
        col=C.collate(data.witnesses,{level:data.level});
        entries=C.apparatus(col);
        choices=data.choices||{};
      }
      function stats(){
        return `<div class="at-stats">${col.witnesses.map((w,k)=>k===0?`<div><strong>${esc(w.siglum)}</strong><small>Base · ${w.count} passages</small></div>`:
          `<div><strong>${esc(w.siglum)}</strong><small>${[[col.stats[k].same,'identique'],[col.stats[k].variant,'variante'],[col.stats[k].lacuna,'absent'],[col.stats[k].moved,'déplacé'],[col.stats[k].added,'ajouté']].map(([n,w])=>K.plural(n,w)).join(' · ')}</small></div>`).join('')}</div>`;
      }
      function table(){
        const rows=col.rows.filter(r=>!onlyDiff||!r.agree);
        const W=col.witnesses;
        return `<div class="at-table-wrap"><table class="at-table"><thead><tr><th>N°</th>${W.map(w=>`<th>${esc(w.siglum)}</th>`).join('')}</tr></thead><tbody>
          ${rows.map(r=>{
            const by=new Map(r.cells.map(c=>[c.w,c]));
            const baseOps=r.cells.filter(c=>c.ops).flatMap(c=>c.ops);
            return `<tr class="${r.base===null?'at-r-add':''}"><th>${r.base===null?'+':r.base+1}</th>${W.map((w,k)=>{
              const c=by.get(k);
              if(!c)return `<td class="at-c-none">—</td>`;
              if(c.status==='base')return `<td dir="auto">${marked(r.text,baseOps,'a',col.level)}</td>`;
              if(c.status==='lacuna')return `<td class="at-c-lacuna">${K.chip('Absent','warn')}</td>`;
              return `<td dir="auto" class="at-c-${c.status}">${c.status!=='same'?K.chip(statusName[c.status]+(c.status==='moved'?' · après n° '+(c.after+1):''),c.status):''}${c.status==='same'?esc(c.text):marked(c.text,c.ops,'b',col.level)}</td>`;
            }).join('')}</tr>`;
          }).join('')||`<tr><td colspan="${W.length+1}">Tous les témoins concordent.</td></tr>`}
          </tbody></table></div>`;
      }
      function app(){
        if(!entries.length)return K.empty('Aucune variante. Les témoins concordent au niveau de comparaison choisi.');
        const ed=C.edited(col,entries,choices);
        return `<ol class="at-app">${entries.map((x,n)=>{
          const ch=choices[x.id]||{pick:-1};
          const opts=[[-1,'Garder la base'+(x.lemma?' · '+x.lemma:'')],...x.readings.map((r,i)=>[i,(r.text||'omission')+' · '+r.wits.join(', ')]),['custom','Autre leçon']];
          return `<li id="app-${n}"><p class="at-app-line" dir="ltr">${appLine(x)}</p>
            <div class="at-cols">${K.select('pick-'+n,'Choix éditorial',opts,ch.pick,`data-entry="${esc(x.id)}"`)}
            ${K.field('custom-'+n,'Autre leçon',{value:ch.text||'',max:500,attrs:`data-entry-text="${esc(x.id)}"`})}</div>
            ${K.field('note-'+n,'Note de choix (motif, références)',{value:ch.note||'',max:1500,attrs:`data-entry-note="${esc(x.id)}"`})}</li>`;
        }).join('')}</ol>
        ${ed.conflicts.length?`<p class="at-warn">${ed.conflicts.length} choix se chevauchent et n’ont pas été appliqués.</p>`:''}
        <h3>Texte établi</h3><ol class="at-edited">${ed.passages.map(p=>`<li dir="auto" class="${p.chosen?'at-chosen':''}">${p.omitted?'<em>passage omis</em>':esc(p.text)}</li>`).join('')}</ol>`;
      }
      function view(){
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(rec?.title||'Collation')}</h2>
            <div class="at-row">${K.btn('back','Mes collations')}${K.btn('edit','Modifier les témoins')}</div></div>
          ${stats()}
          <div class="at-tabs" role="tablist">${[['table','Tableau'],['app','Apparat critique']].map(([k,t])=>`<button type="button" role="tab" aria-selected="${tab===k}" data-at="tab" data-v="${k}">${t}</button>`).join('')}</div>
          ${tab==='table'?`<label class="at-check"><input type="checkbox" id="at-only" ${onlyDiff?'checked':''}> Seulement les divergences</label>${table()}`:app()}
          <div class="at-row">${K.btn('save','Enregistrer',{primary:true})}${K.btn('tei','Exporter en TEI')}${K.btn('txt','Exporter l’apparat')}${K.btn('json','Exporter en JSON')}</div></section>`;
        ctx.$('#at-only')?.addEventListener('change',ev=>{onlyDiff=ev.target.checked;view()});
        ctx.$$('[data-entry]').forEach(el=>el.addEventListener('change',()=>{
          const id=el.dataset.entry,v=el.value;choices[id]={...(choices[id]||{}),pick:v==='custom'?'custom':+v};view();
          ctx.$(`select[name="${el.name}"]`)?.focus();
        }));
        ctx.$$('[data-entry-text]').forEach(el=>el.addEventListener('change',()=>{const id=el.dataset.entryText;choices[id]={...(choices[id]||{pick:'custom'}),text:el.value.slice(0,500)}}));
        ctx.$$('[data-entry-note]').forEach(el=>el.addEventListener('change',()=>{const id=el.dataset.entryNote;choices[id]={...(choices[id]||{pick:-1}),note:el.value.slice(0,1500)}}));
      }
      ctx.on('new',()=>{rec=null;editor(null)});
      ctx.on('back',()=>{rec=null;col=null;list()});
      ctx.on('edit',()=>editor(rec?.data||null));
      ctx.on('addwit',()=>{
        const n=ctx.$$('.at-wit').length;
        if(n>=6)return ctx.say('Six témoins au plus.');
        ctx.$('#at-wits').insertAdjacentHTML('beforeend',witnessForm(n,{siglum:C.sigla(n)},options));
      });
      ctx.on('run',async()=>{
        const data=await readWitnesses();
        data.choices=rec?.data?.choices||{};
        compute(data);
        rec={id:rec?.id||null,rev:rec?.rev||0,title:data.title,data};
        tab='table';view();
        ctx.say('Collation prête · '+entries.length+' entrées d’apparat.');
      });
      ctx.on('tab',v=>{tab=v;view()});
      ctx.on('save',async()=>{
        rec.data.choices=choices;
        const saved=await S.save('collation',rec.data,{id:rec.id,rev:rec.rev,title:rec.title});
        rec={id:saved.id,rev:saved.rev,title:saved.title,data:saved.data};
        ctx.say('Collation enregistrée sur cet appareil.');
      });
      ctx.on('open',async id=>{
        const r=await S.get('collation',id);
        if(!r)return ctx.say('Collation introuvable.');
        rec={id:r.id,rev:r.rev,title:r.title,data:r.data};compute(r.data);tab='table';view();
      });
      ctx.on('drop',async id=>{if(confirm('Supprimer cette collation ? Les œuvres des fonds ne sont pas touchées.')){await S.remove('collation',id);list()}});
      ctx.on('tei',async()=>{
        const work=Tei.fromCollation(col,entries,{title:rec.title,author:'Attribution à préciser',source:col.witnesses.map(w=>w.siglum+(w.label?' : '+w.label:'')).join(' · ')});
        // Editorial notes travel with the passage they concern.
        entries.forEach(x=>{const ch=choices[x.id];if(ch?.note){const p=work.passages.find(p=>'b'+(+p.n-1)===x.row);p?.notes.push({type:'editorial',text:C.line(x)+' · '+ch.note})}});
        await K.save(rec.title+'-collation','xml',Tei.exportTei(work));ctx.say('Fichier TEI préparé.');
      });
      ctx.on('txt',async()=>{
        const body=['Apparat critique · '+rec.title,'Témoins : '+col.witnesses.map(w=>w.siglum+(w.label?' ('+w.label+')':'')).join(', '),''].concat(entries.map(x=>{
          const row=col.rows.find(r=>r.key===x.row),ch=choices[x.id];
          return (row.base===null?'+':row.base+1)+'. '+C.line(x)+(ch&&ch.pick!==-1?' · choix : '+(ch.pick==='custom'?ch.text:x.readings[ch.pick]?.text||'omission'):'')+(ch?.note?' · '+ch.note:'');
        })).join('\n');
        await K.save(rec.title+'-apparat','txt',body);ctx.say('Apparat préparé.');
      });
      ctx.on('json',async()=>{await K.save(rec.title+'-collation','json',JSON.stringify({...col,apparatus:entries,choices},null,1));ctx.say('Collation exportée.')});
      for(let i=0;i<6;i++)ctx.file('wfile'+i,async file=>{const t=await K.readText(file,4*1024*1024);const a=ctx.$(`textarea[name="text${i}"]`);if(a){a.value=t;ctx.$(`select[name="work${i}"]`).value=''}ctx.say(lines(t).length+' passages chargés pour le témoin '+(i+1)+'.')});
      await list();
    }
  });

  // Cautious restitution editor.
  const marks=[['gap','[…]','Lacune d’étendue inconnue'],['gapn','[…3]','Lacune estimée en caractères'],['unclear','[?]','Lecture incertaine'],['supplied','⟨ ⟩','Restitution proposée'],['del','⟦ ⟧','Supprimé dans la source']];
  Ateliers.tool({key:'restitution',group:'critique',no:[26],glyph:'⟨⟩',title:'Restitution prudente',
    summary:'Marquer l’illisible, distinguer les caractères visibles des lectures proposées et chercher dans chaque couche.',
    words:'lacune illisible manuscrit restitution supplied gap',
    intro:'Saisis la transcription d’un folio. Les signes […], […3], [mot?], ⟨…⟩ et ⟦…⟧ gardent séparés ce qui se voit et ce qui est proposé.',
    limits:'Les restitutions restent des hypothèses signées par leur auteur. La recherche « visible » ignore toujours les lectures proposées.',
    async mount(ctx){
      let rec=null;
      const render=async()=>{
        const all=await S.list('restitution');
        ctx.body().innerHTML=`<section class="at-panel" id="at-rest">
          <div class="at-cols">${K.field('title','Folio ou passage',{value:rec?.title||'',max:160})}${K.field('who','Transcripteur',{value:rec?.data.who||'',max:120})}</div>
          <div class="at-tools" role="toolbar" aria-label="Signes de restitution">${marks.map(([k,s,t])=>`<button type="button" data-at="mark" data-v="${k}" title="${esc(t)}" aria-label="${esc(t)}">${esc(s)}</button>`).join('')}</div>
          ${K.area('text','Transcription',{value:rec?.data.text||'',rows:8,hint:'Une ligne par vers ou par ligne du folio.'})}
          <div class="at-layers" id="at-preview"></div>
          <div class="at-cols">${K.field('q','Chercher',{max:120})}${K.select('layer','Couche',[['visible','Caractères visibles seulement'],['reading','Avec les lectures proposées']])}</div>
          <div id="at-hits"></div>
          <div class="at-row">${K.btn('save','Enregistrer',{primary:true})}${K.btn('tei','Exporter en TEI')}${K.btn('new','Nouveau folio')}</div>
        </section>
        <section class="at-panel"><h2>Folios enregistrés</h2>${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${esc(r.data.who||'')} · ${K.stamp(r.at)}</small></div>${K.btn('open','Ouvrir',{value:r.id})}</article>`).join(''):K.empty('Aucun folio enregistré.')}</section>`;
        const area=ctx.$('textarea[name="text"]');
        const preview=()=>{
          const t=area.value,rows=lines(t);
          const all=rows.map(C.restitution),errs=all.flatMap((r,i)=>r.errors.map(e=>'Ligne '+(i+1)+' · '+e.msg));
          const sum=k=>all.reduce((a,r)=>a+r.counts[k],0);
          ctx.$('#at-preview').innerHTML=rows.length?`<div class="at-stats"><div><strong>${sum('gap')}</strong><small>lacunes</small></div><div><strong>${sum('unclear')}</strong><small>lectures incertaines</small></div><div><strong>${sum('supplied')}</strong><small>restitutions</small></div><div><strong>${sum('del')}</strong><small>suppressions</small></div></div>
            ${errs.length?`<ul class="at-warn">${errs.slice(0,12).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
            <div class="at-cols"><div><h3>Rendu</h3><ol class="at-render">${rows.map(r=>`<li dir="auto">${C.restitutionHtml(r,esc)}</li>`).join('')}</ol></div>
            <div><h3>Visible · Proposé</h3><ol class="at-render">${all.map(r=>`<li dir="auto"><span>${esc(r.visible)}</span><small>${esc(r.reading)}</small></li>`).join('')}</ol></div></div>`:K.empty('La prévisualisation apparaît pendant la saisie.');
        };
        const search=()=>{
          const q=ctx.$('input[name="q"]').value,layer=ctx.$('select[name="layer"]').value;
          const hits=q.trim().length>1?C.findInLayer(lines(area.value),q,layer):[];
          ctx.$('#at-hits').innerHTML=q.trim().length>1?`<p role="status">${K.plural(hits.length,'ligne trouvée','lignes trouvées')} dans la couche ${layer==='visible'?'visible':'proposée'}.</p>${hits.map(h=>`<p dir="auto" class="at-hit">L. ${h.i+1} · ${esc(layer==='visible'?h.visible:h.reading)}</p>`).join('')}`:'';
        };
        area.addEventListener('input',()=>{preview();search()});
        ctx.$('input[name="q"]').addEventListener('input',search);
        ctx.$('select[name="layer"]').addEventListener('change',search);
        preview();
      };
      ctx.on('mark',k=>{
        const a=ctx.$('textarea[name="text"]'),s=a.selectionStart,e=a.selectionEnd,sel=a.value.slice(s,e);
        const ins={gap:'[…]',gapn:'[…'+(sel.length||3)+']',unclear:'['+(sel||'mot')+'?]',supplied:'⟨'+(sel||'mot')+'⟩',del:'⟦'+(sel||'mot')+'⟧'}[k];
        a.setRangeText(ins,s,e,'end');a.focus();a.dispatchEvent(new Event('input'));
      });
      ctx.on('save',async()=>{
        const f=ctx.form('#at-rest');
        const data={who:K.text(f.who,120),text:K.text(f.text,200000,{required:true,label:'La transcription'})};
        const saved=await S.save('restitution',data,{id:rec?.id,rev:rec?.rev||0,title:K.text(f.title,160)||'Folio sans titre'});
        rec=saved;ctx.say('Folio enregistré.');await render();
      });
      ctx.on('open',async id=>{rec=await S.get('restitution',id);await render()});
      ctx.on('new',async()=>{rec=null;await render()});
      ctx.on('tei',async()=>{
        const f=ctx.form('#at-rest');
        const passages=lines(f.text).map((t,i)=>({id:'l'+(i+1),n:String(i+1),text:t,notes:[],apps:[]}));
        if(!passages.length)throw Error('Transcription vide.');
        await K.save((f.title||'folio')+'-restitution','xml',Tei.exportTei({meta:{title:f.title||'Folio',author:'Attribution à préciser',credit:f.who},passages}));
        ctx.say('Fichier TEI préparé avec gap, unclear, supplied et del.');
      });
      await render();
    }
  });

  // TEI exchange.
  Ateliers.tool({key:'tei',group:'critique',no:[29],glyph:'</>',title:'Échange TEI',
    summary:'Importer une édition TEI P5 avec variantes, notes et identifiants, la consulter, la réexporter ou la verser dans les fonds.',
    words:'tei xml import export edition',
    intro:'Le lecteur accepte un document TEI sans DTD. Les identifiants xml:id, les apparats <app>, les notes et les signes de restitution sont conservés.',
    limits:'Les éléments TEI non reconnus sont lus comme du texte. Les images, la mise en page fine et les schémas personnalisés ne sont pas interprétés. Le versement dans les fonds ne garde que les trois couches de lecture.',
    async mount(ctx){
      let current=null;
      const list=async()=>{
        const all=await S.list('edition');
        const works=await AtSources.works();
        ctx.body().innerHTML=`<section class="at-panel"><h2>Importer</h2>${K.filePick('import','Choisir un fichier TEI (.xml)','.xml,.tei,application/xml,text/xml')}</section>
          <section class="at-panel"><h2>Éditions importées</h2>${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${K.plural(r.data.passages.length,'passage')} · ${K.plural(r.data.passages.reduce((a,p)=>a+p.apps.length,0),'variante')} · ${K.stamp(r.at)}</small></div><div class="at-row">${K.btn('open','Consulter',{value:r.id})}${K.btn('drop','Supprimer',{value:r.id})}</div></article>`).join(''):K.empty('Aucune édition TEI importée.')}</section>
          <section class="at-panel"><h2>Exporter une œuvre des fonds</h2>${works.length?`${K.select('work','Œuvre',works.map(b=>[b.id,AtSources.label(b)]))}${K.btn('exportwork','Exporter en TEI',{primary:true})}`:K.empty('Aucune œuvre dans les fonds pour le moment.')}</section>`;
      };
      const show=()=>{
        const w=current.data;
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(w.meta.title)}</h2>${K.btn('back','Retour')}</div>
          <dl class="at-dl"><dt>Attribution déclarée</dt><dd dir="auto">${esc(w.meta.author)}</dd><dt>Source</dt><dd dir="auto">${esc(w.meta.source||'—')}</dd><dt>Langue</dt><dd>${esc(w.meta.lang||'—')}</dd><dt>Témoins</dt><dd>${w.witnesses.map(x=>esc(x.id+' · '+x.label)).join('<br>')||'—'}</dd></dl>
          ${w.warnings?.length?`<ul class="at-warn">${w.warnings.slice(0,10).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
          <ol class="at-passages">${w.passages.slice(0,400).map(p=>`<li id="${esc('tei-'+p.id)}"><span class="at-pid">${esc(p.id)}</span><p dir="auto">${C.restitutionHtml(p.text,esc)}</p>
            ${p.translation?`<p class="at-tr" dir="auto">${esc(p.translation)}</p>`:''}
            ${p.apps.map(a=>`<p class="at-app-line" dir="ltr"><bdi>${esc(a.lemma||'+')}</bdi> ] <span class="at-sig">${esc(a.lemWit.join(' '))}</span>${a.readings.map(r=>' — '+(r.text?`<bdi>${esc(r.text)}</bdi>`:'om.')+' <span class="at-sig">'+esc(r.wit.join(' '))+'</span>').join('')}</p>`).join('')}
            ${p.notes.map(n=>`<p class="at-note">${esc(n.text)}</p>`).join('')}</li>`).join('')}</ol>
          ${w.passages.length>400?`<p>${w.passages.length-400} passages supplémentaires sont conservés et seront exportés.</p>`:''}
          <div class="at-row">${K.btn('export','Réexporter en TEI',{primary:true})}${K.btn('tofonds','Verser dans les fonds')}</div></section>`;
      };
      ctx.file('import',async file=>{
        const text=await K.readText(file);
        const work=Tei.importTei(text);
        const saved=await S.save('edition',{...work,file:file.name.slice(0,120),digest:await K.sha256(text)},{title:work.meta.title});
        current=saved;show();
        ctx.say(K.plural(work.passages.length,'passage importé','passages importés')+', '+K.plural(work.passages.reduce((a,p)=>a+p.apps.length,0),'variante')+', '+K.plural(work.passages.reduce((a,p)=>a+p.notes.length,0),'note')+'.');
      });
      ctx.on('open',async id=>{current=await S.get('edition',id);show()});
      ctx.on('back',list);
      ctx.on('drop',async id=>{if(confirm('Supprimer cette édition importée ?')){await S.remove('edition',id);list()}});
      ctx.on('export',async()=>{await K.save(current.title+'-tei','xml',Tei.exportTei(current.data));ctx.say('TEI réexporté avec les mêmes identifiants.')});
      ctx.on('tofonds',async()=>{
        const w=current.data;
        const body=w.passages.map(p=>(p.refrain?'R: ':'')+[C.restitution(p.text).reading,p.phonetic,p.translation].map(s=>String(s||'').replace(/ \| /g,' / ')).join(' | ').replace(/( \| )+$/,'')).join('\n');
        const meta={title:w.meta.title.slice(0,350),alt:w.meta.alt.slice(0,350),folder:'Auteurs',author:w.meta.author.slice(0,350),lang:w.meta.lang.slice(0,350),genre:'Édition TEI',source:w.meta.source.slice(0,2000),edition:w.meta.edition.slice(0,350),rights:w.meta.rights.slice(0,2000),credit:w.meta.credit.slice(0,350),notes:('Importé depuis TEI. Variantes et notes conservées dans l’atelier TEI. '+w.meta.notes).slice(0,2000)};
        const entry=await FondsCore.prepare(meta,body,'line');
        const {book,version}=FondsCore.record(entry);
        await FondsStore.importBatch([{book,version}]);
        ctx.say('Œuvre versée dans les fonds au statut brouillon. Complète la fiche avant relecture.');
      });
      ctx.on('exportwork',async()=>{
        const id=ctx.$('select[name="work"]').value,book=(await AtSources.works()).find(b=>b.id===id);
        if(!book)throw Error('Choisis une œuvre.');
        const rows=await AtSources.passages(book);
        await K.save(book.meta.title+'-tei','xml',Tei.exportTei({meta:book.meta,passages:rows.map((r,i)=>({id:'p'+(i+1),n:String(i+1),text:r.text,phonetic:r.phonetic,translation:r.translation,refrain:r.refrain,notes:[],apps:[]}))}));
        ctx.say('TEI préparé pour '+book.meta.title+'.');
      });
      await list();
    }
  });

  // Two independent transcriptions, then arbitration.
  Ateliers.tool({key:'deux-mains',group:'critique',no:[30],glyph:'⇄',title:'Correction à deux mains',
    summary:'Deux transcriptions indépendantes du même folio, puis un arbitrage motivé de chaque divergence, sans effacer les contributions.',
    words:'double saisie transcription arbitrage relecture collaboratif',
    intro:'Chaque transcripteur saisit sans voir l’autre version. L’arbitre tranche chaque divergence. Les deux contributions restent intactes.',
    limits:'Le travail se fait sur cet appareil ou par échange de fichiers. Aucune synchronisation en ligne. L’arbitrage ne vaut pas validation éditoriale.',
    async mount(ctx){
      let rec=null,step='list';
      const data=()=>rec?.data||{a:{who:'',text:''},b:{who:'',text:''},decisions:{},arbiter:''};
      async function render(){
        if(step==='list'){
          const all=await S.list('deux-mains');
          ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Folios en double saisie</h2>${K.btn('new','Nouveau folio',{primary:true})}</div>
            ${all.length?all.map(r=>{const open=(r.data.open??'?');return `<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${esc(r.data.a.who||'A')} · ${esc(r.data.b.who||'B')} · ${open===0?'arbitrage terminé':open+' divergences ouvertes'}</small></div>${K.btn('open','Ouvrir',{value:r.id})}</article>`}).join(''):K.empty('Aucun folio en double saisie.')}</section>`;
          return;
        }
        const d=data();
        if(step==='a'||step==='b'){
          const side=d[step];
          ctx.body().innerHTML=`<form class="at-panel" id="at-hand"><div class="at-row"><h2>Transcription ${step.toUpperCase()}</h2>${K.btn('list','Tous les folios')}</div>
            <p class="at-sub">${step==='b'?'La transcription A reste masquée pendant cette saisie.':'Saisis le folio tel que tu le lis. Utilise les signes de restitution au besoin.'}</p>
            ${step==='a'?K.field('title','Folio (cote, page)',{value:rec?.title||'',max:160}):''}
            ${K.field('who','Transcripteur',{value:side.who,max:120})}
            ${K.area('text','Transcription',{value:side.text,rows:9})}
            <div class="at-row">${K.btn('keep','Enregistrer cette main',{primary:true,value:step})}</div></form>`;
          return;
        }
        const A=lines(d.a.text),B=lines(d.b.text);
        const list=C.divergences(A,B);
        const res=C.reconcile(A,list,d.decisions);
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(rec.title)}</h2><div class="at-row">${K.btn('list','Tous les folios')}${K.btn('hand','Revoir A',{value:'a'})}${K.btn('hand','Revoir B',{value:'b'})}</div></div>
          <div class="at-stats"><div><strong>${esc(d.a.who||'A')}</strong><small>${A.length} lignes</small></div><div><strong>${esc(d.b.who||'B')}</strong><small>${B.length} lignes</small></div><div><strong>${list.length}</strong><small>divergences</small></div><div><strong>${res.open.length}</strong><small>à arbitrer</small></div></div>
          ${K.field('arbiter','Arbitre',{value:d.arbiter||'',max:120})}
          ${list.length?`<ol class="at-div">${list.map(x=>{const dec=d.decisions[x.id]||{};return `<li class="${dec.pick?'at-done':''}"><p class="at-sub">${x.op==='line-a'?'Ligne présente seulement dans A':x.op==='line-b'?'Ligne présente seulement dans B':'Ligne '+(x.line+1)}</p>
            <div class="at-cols"><p dir="auto"><b>A</b> ${esc(x.aText||'∅')}</p><p dir="auto"><b>B</b> ${esc(x.bText||'∅')}</p></div>
            <div class="at-row" role="group" aria-label="Choix">${['a','b','c'].map(k=>`<button type="button" data-at="pick" data-v="${esc(x.id)}|${k}" aria-pressed="${dec.pick===k}">${k==='a'?'Garder A':k==='b'?'Garder B':'Autre'}</button>`).join('')}</div>
            ${dec.pick==='c'?K.field('c-'+x.id,'Leçon retenue',{value:dec.text||'',max:500,attrs:`data-dec-text="${esc(x.id)}"`}):''}
            ${K.field('n-'+x.id,'Motif',{value:dec.note||'',max:800,attrs:`data-dec-note="${esc(x.id)}"`})}
            ${dec.who?`<small>Tranché par ${esc(dec.who)} · ${K.stamp(dec.at)}</small>`:''}</li>`}).join('')}</ol>`:K.empty('Les deux transcriptions concordent.')}
          <h3>Texte réconcilié</h3><ol class="at-edited">${res.text.map(t=>`<li dir="auto">${esc(t)}</li>`).join('')}</ol>
          <div class="at-row">${K.btn('save','Enregistrer l’arbitrage',{primary:true})}${K.btn('export','Exporter le dossier')}</div></section>`;
        ctx.$$('[data-dec-text]').forEach(el=>el.addEventListener('change',()=>{const k=el.dataset.decText;d.decisions[k]={...d.decisions[k],text:el.value.slice(0,500)}}));
        ctx.$$('[data-dec-note]').forEach(el=>el.addEventListener('change',()=>{const k=el.dataset.decNote;d.decisions[k]={...(d.decisions[k]||{}),note:el.value.slice(0,800)}}));
        ctx.$('input[name="arbiter"]').addEventListener('change',ev=>{d.arbiter=ev.target.value.slice(0,120)});
      }
      async function persist(){
        const d=data();
        const A=lines(d.a.text),B=lines(d.b.text);
        if(A.length&&B.length)d.open=C.reconcile(A,C.divergences(A,B),d.decisions).open.length;
        const saved=await S.save('deux-mains',d,{id:rec?.id,rev:rec?.rev||0,title:rec?.title||'Folio'});
        rec=saved;
      }
      ctx.on('new',()=>{rec={id:null,rev:0,title:'',data:{a:{who:'',text:''},b:{who:'',text:''},decisions:{},arbiter:''}};step='a';render()});
      ctx.on('list',()=>{step='list';render()});
      ctx.on('hand',v=>{step=v;render()});
      ctx.on('keep',async side=>{
        const f=ctx.form('#at-hand'),d=data();
        if(side==='a'){rec.title=K.text(f.title,160)||'Folio sans cote'}
        d[side]={who:K.text(f.who,120,{required:true,label:'Le nom du transcripteur'}),text:K.text(f.text,200000,{required:true,label:'La transcription'})};
        rec.data=d;await persist();
        step=side==='a'&&!d.b.text?'b':'arbitrage';await render();
        ctx.say(side==='a'&&step==='b'?'Main A enregistrée. Passe l’appareil au second transcripteur.':'Comparaison prête.');
      });
      ctx.on('open',async id=>{rec=await S.get('deux-mains',id);step=rec.data.a.text&&rec.data.b.text?'arbitrage':rec.data.a.text?'b':'a';render()});
      ctx.on('pick',v=>{
        const [id,k]=v.split('|'),d=data();
        const who=K.text(ctx.$('input[name="arbiter"]')?.value||d.arbiter,120);
        if(!who)throw Error('Indique le nom de l’arbitre avant de trancher.');
        d.arbiter=who;d.decisions[id]={...(d.decisions[id]||{}),pick:k,who,at:Date.now()};render();
      });
      ctx.on('save',async()=>{await persist();ctx.say('Arbitrage enregistré. Les deux mains restent intactes.');render()});
      ctx.on('export',async()=>{const d=data();await K.save(rec.title+'-deux-mains','json',JSON.stringify({schema:'turath-deux-mains-1',title:rec.title,a:d.a,b:d.b,arbiter:d.arbiter,decisions:d.decisions,reconciled:C.reconcile(lines(d.a.text),C.divergences(lines(d.a.text),lines(d.b.text)),d.decisions).text},null,1));ctx.say('Dossier exporté.')});
      await render();
    }
  });

  // Incipit inquiry.
  Ateliers.tool({key:'incipit',group:'critique',no:[58],glyph:'❝',title:'Enquête par incipit',
    summary:'Rapprocher un début de texte sans titre des œuvres et témoins catalogués, divergences visibles, sans attribution automatique.',
    words:'incipit identification début texte sans titre',
    intro:'Saisis les premiers mots d’un texte. L’outil compare aux débuts des œuvres des fonds, des éditions TEI et de tes témoins catalogués.',
    limits:'Une ressemblance n’est pas une identification. L’attribution affichée est celle de la fiche consultée, avec son statut. Aucune fiche n’est modifiée.',
    async mount(ctx){
      async function candidates(){
        const out=[];
        for(const b of await AtSources.works()){
          try{const rows=await AtSources.passages(b);out.push({kind:'Fonds',title:b.meta.title,author:b.meta.author,status:FondsCore.states[b.status],text:rows.slice(0,2).map(r=>r.text).join('\n'),ref:'#fonds/d-'+b.id})}catch{}
        }
        for(const r of await S.list('edition'))out.push({kind:'Édition TEI',title:r.title,author:r.data.meta.author,status:'importée',text:r.data.passages.slice(0,2).map(p=>p.text).join('\n'),ref:'#ateliers/tei'});
        for(const r of await S.list('temoin'))out.push({kind:'Témoin catalogué',title:r.title,author:r.data.author,status:r.data.status||'déclaré',text:r.data.incipit,ref:'',source:r.data.source});
        return out;
      }
      async function render(found){
        const own=await S.list('temoin');
        ctx.body().innerHTML=`<section class="at-panel" id="at-inc">${K.area('q','Début du texte',{rows:3,max:2000,hint:'Quelques mots suffisent. Les voyelles et graphies voisines sont tolérées.'})}
          <div class="at-row">${K.btn('find','Rapprocher',{primary:true})}</div><div id="at-found">${found||''}</div></section>
          <section class="at-panel" id="at-tem"><h2>Mes témoins catalogués</h2>
            <div class="at-cols">${K.field('title','Titre ou désignation',{max:200})}${K.field('author','Attribution telle que notée',{max:200})}</div>
            <div class="at-cols">${K.field('source','Cote, fonds, page',{max:300})}${K.select('status','Statut de l’attribution',[['déclarée','Déclarée par la source'],['incertaine','Incertaine'],['contestée','Contestée']])}</div>
            ${K.area('incipit','Incipit',{rows:2,max:2000})}
            ${K.btn('addw','Ajouter le témoin')}
            ${own.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small dir="auto">${esc(r.data.author)} · ${esc(r.data.status)} · ${esc(r.data.source)}</small></div>${K.btn('dropw','Retirer',{value:r.id})}</article>`).join('')}</section>`;
      }
      ctx.on('find',async()=>{
        const q=ctx.$('textarea[name="q"]').value;
        const hits=C.inquire(q,await candidates());
        const qt=C.tokens(C.incipit(q,16,'loose'),'loose');
        const html=hits.length?`<p role="status">${K.plural(hits.length,'rapprochement')}. Vérifie chaque témoin avant toute conclusion.</p>${hits.map(h=>`<article class="at-item at-hitcard"><div>
            <small>${esc(h.kind)} · ressemblance ${Math.round(h.score*100)} %</small><strong dir="auto">${esc(h.title)}</strong>
            <small dir="auto">Attribution dans la fiche : ${esc(h.author||'non renseignée')} · ${esc(h.status||'')}${h.source?' · '+esc(h.source):''}</small>
            <p dir="auto" class="at-cmp">${marked(h.incipit,h.ops,'b','loose')}</p><div class="at-meter"><i data-css="width:${Math.round(h.score*100)}%"></i></div></div>
            ${h.ref?`<a class="button" href="${esc(h.ref)}">Ouvrir</a>`:''}</article>`).join('')}`:`<p role="status">Aucun début comparable. Le texte n’est peut-être pas encore catalogué.</p>`;
        ctx.$('#at-found').innerHTML=html;void qt;
      });
      ctx.on('addw',async()=>{
        const f=ctx.form('#at-tem');
        await S.save('temoin',{author:K.text(f.author,200),source:K.text(f.source,300),status:f.status,incipit:K.text(f.incipit,2000,{required:true,label:'L’incipit'})},{title:K.text(f.title,200,{required:true,label:'Le titre'})});
        ctx.say('Témoin ajouté au catalogue local.');render();
      });
      ctx.on('dropw',async id=>{await S.remove('temoin',id);render()});
      await render();
    }
  });

  // IIIF manifests and annotations.
  Ateliers.tool({key:'iiif',group:'critique',no:[28],glyph:'▦',title:'Échange IIIF',
    summary:'Ouvrir un manifeste IIIF autorisé, retrouver un folio par identifiant ou cote, annoter des zones et exporter sans copier les images.',
    words:'iiif manifeste canvas folio annotation bibliothèque numérique',
    intro:'Enregistre le manifeste depuis la bibliothèque qui l’autorise, puis charge le fichier ici. Les annotations visent l’identifiant de la page et une zone en pixels.',
    limits:'Les images ne sont ni téléchargées ni copiées : cet atelier fonctionne hors ligne sur les métadonnées du manifeste. Le respect des conditions d’usage reste à vérifier auprès de l’institution.',
    async mount(ctx){
      let rec=null,canvas=null;
      async function list(){
        const all=await S.list('iiif');
        ctx.body().innerHTML=`<section class="at-panel"><h2>Charger un manifeste</h2>${K.filePick('man','Fichier manifest.json','.json,application/json,application/ld+json')}</section>
          <section class="at-panel"><h2>Manifestes</h2>${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${r.data.man.canvases.length} pages · ${r.data.annos.length} annotations · IIIF ${r.data.man.version}</small></div>${K.btn('open','Ouvrir',{value:r.id})}</article>`).join(''):K.empty('Aucun manifeste chargé.')}</section>`;
      }
      function view(){
        const {man,annos}=rec.data;
        const pageAnnos=canvas?annos.filter(a=>a.canvas===canvas.id):[];
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(man.label)}</h2>${K.btn('back','Manifestes')}</div>
          <dl class="at-dl"><dt>Identifiant</dt><dd class="at-mono">${esc(man.id)}</dd><dt>Mention requise</dt><dd>${esc(man.attribution||'—')}</dd><dt>Droits</dt><dd class="at-mono">${esc(man.rights||'—')}</dd>${man.metadata.slice(0,8).map(m=>`<dt>${esc(m.label)}</dt><dd dir="auto">${esc(m.value)}</dd>`).join('')}</dl>
          <div class="at-cols">${K.field('folio','Aller au folio (identifiant ou libellé, ex. 12r)',{max:300})}<div class="at-row at-end">${K.btn('go','Retrouver',{primary:true})}</div></div>
          <div class="at-folios">${man.canvases.slice(0,600).map(c=>`<button type="button" data-at="pick" data-v="${esc(c.id)}" aria-pressed="${canvas?.id===c.id}"><strong>${esc(c.label||'Sans libellé')}</strong><small>${annos.filter(a=>a.canvas===c.id).length||''}</small></button>`).join('')}</div>
          ${canvas?`<div class="at-canvas"><h3>${esc(canvas.label||canvas.id)}</h3><p class="at-mono">${esc(canvas.id)}</p><p class="at-sub">${canvas.width}×${canvas.height} px · image non téléchargée</p>
            <div class="at-zone" data-css="aspect-ratio:${canvas.width||3} / ${canvas.height||4}">${pageAnnos.filter(a=>a.xywh).map(a=>`<i data-css="left:${(a.xywh[0]/canvas.width*100).toFixed(2)}%;top:${(a.xywh[1]/canvas.height*100).toFixed(2)}%;width:${(a.xywh[2]/canvas.width*100).toFixed(2)}%;height:${(a.xywh[3]/canvas.height*100).toFixed(2)}%" title="${esc(a.text)}"></i>`).join('')}</div>
            <form id="at-anno" class="at-cols4">${['x','y','w','h'].map(k=>K.field(k,k.toUpperCase(),{type:'number',max:6,attrs:'min="0" inputmode="numeric"'})).join('')}</form>
            <form id="at-anno2">${K.area('text','Annotation',{rows:2,max:4000})}<div class="at-cols">${K.field('passage','Passage lié (référence)',{max:200})}${K.select('motivation','Nature',[['commenting','Commentaire'],['transcribing','Transcription'],['describing','Description'],['tagging','Étiquette']])}</div></form>
            ${K.btn('add','Ajouter l’annotation',{primary:true})}
            ${pageAnnos.map(a=>`<article class="at-item"><div><small>${esc(a.motivation)}${a.xywh?' · xywh='+a.xywh.join(','):''}${a.passage?' · '+esc(a.passage):''}</small><p dir="auto">${esc(a.text)}</p></div>${K.btn('del','Retirer',{value:a.id})}</article>`).join('')}</div>`:''}
          <div class="at-row">${K.btn('export','Exporter les annotations (W3C)',{primary:true})}${K.filePick('annos','Importer une page d’annotations','.json')}</div></section>`;
      }
      const store=async()=>{rec=await S.save('iiif',rec.data,{id:rec.id,rev:rec.rev,title:rec.data.man.label})};
      ctx.file('man',async file=>{
        const man=Iiif.parse(await K.readText(file,4*1024*1024));
        rec={id:null,rev:0,data:{man,annos:[]}};await store();canvas=man.canvases[0];view();
        ctx.say(man.canvases.length+' pages lues. Aucune image téléchargée.');
      });
      ctx.on('open',async id=>{rec=await S.get('iiif',id);canvas=rec.data.man.canvases[0];view()});
      ctx.on('back',list);
      ctx.on('pick',id=>{canvas=rec.data.man.canvases.find(c=>c.id===id);view()});
      ctx.on('go',()=>{const c=Iiif.folio(rec.data.man,ctx.$('input[name="folio"]').value);if(!c)return ctx.say('Folio introuvable dans ce manifeste.');canvas=c;view();ctx.say('Folio '+(c.label||c.id)+' retrouvé.')});
      ctx.on('add',async()=>{
        const z=ctx.form('#at-anno'),t=ctx.form('#at-anno2');
        const has=['x','y','w','h'].every(k=>z[k]!=='');
        rec.data.annos.push(Iiif.annotation(rec.data.man,{canvas:canvas.id,xywh:has?z:null,text:t.text,passage:t.passage,motivation:t.motivation}));
        await store();view();ctx.say('Annotation ajoutée.');
      });
      ctx.on('del',async id=>{rec.data.annos=rec.data.annos.filter(a=>a.id!==id);await store();view()});
      ctx.on('export',async()=>{if(!rec.data.annos.length)throw Error('Aucune annotation à exporter.');await K.save(rec.data.man.label+'-annotations','json',JSON.stringify(Iiif.exportPage(rec.data.man,rec.data.annos),null,1));ctx.say('Page d’annotations préparée, sans image.')});
      ctx.file('annos',async file=>{const got=Iiif.importPage(rec.data.man,await K.readText(file,4*1024*1024));const known=new Set(rec.data.annos.map(a=>a.id));rec.data.annos.push(...got.filter(a=>!known.has(a.id)));await store();view();ctx.say(got.length+' annotations lues.')});
      await list();
    }
  });
})();
