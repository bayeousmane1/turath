/* Provenance and rights tools. Records stay on the device; the fonds are read, never rewritten. */
(()=>{
  'use strict';
  const K=AtKit,P=Prov,S=AtStore,esc=K.esc;
  const today=()=>new Date().toISOString().slice(0,10);
  const lines=t=>String(t||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.trim()).filter(Boolean);
  const pairs=t=>lines(t).map(l=>{const i=l.indexOf('|');return i<0?[l,'']:[l.slice(0,i).trim(),l.slice(i+1).trim()]});
  const label=(list,k)=>(list.find(x=>x[0]===k)||['',k])[1];
  const checks=(name,list,selected=[])=>`<fieldset class="at-checks"><legend>${esc(name)}</legend>${list.map(([v,t])=>`<label class="at-check"><input type="checkbox" name="${esc(name)}" value="${esc(v)}" ${selected.includes(v)?'checked':''}> ${esc(t)}</label>`).join('')}</fieldset>`;
  const checked=(ctx,sel,name)=>ctx.$$(`${sel} input[name="${name}"]:checked`).map(i=>i.value);
  const short=h=>h?h.slice(0,12)+'…':'';

  // 17 · Rights per support, territory and period.
  Ateliers.tool({key:'droits',group:'provenance',no:[17],glyph:'⚖',title:'Droits par support et territoire',
    summary:'Consigner chaque autorisation avec sa preuve, simuler une date et un pays, et lister toutes les copies à réexaminer.',
    words:'droits autorisation licence territoire expiration contrat ayant droit',
    intro:'Chaque autorisation précise les supports, les pays, la période et la preuve. La simulation indique les œuvres des fonds qui ne seraient plus couvertes.',
    limits:'L’outil n’interprète pas un contrat et ne remplace pas un avis juridique. Il signale seulement les écarts entre les autorisations saisies et les copies rattachées.',
    async mount(ctx){
      let edit=null,result='';
      const copies=async()=>(await AtSources.works()).map(b=>({id:b.id,title:b.meta.title,author:b.meta.author,kind:'Œuvre des fonds',supports:['texte',...(b.translated?['traduction']:[])]}));
      async function render(){
        const [auths,cs]=await Promise.all([S.list('droit'),copies()]);
        const d=edit?.data||{supports:['texte'],territories:['SN'],copies:[]};
        const now=today();
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Autorisations</h2>${K.btn('new','Nouvelle autorisation')}</div>
          ${auths.length?auths.map(a=>{const st=P.rightState(a.data,{date:now});return `<article class="at-item"><div><strong dir="auto">${esc(a.data.holder)}</strong>
            <small>${a.data.supports.map(s=>label(P.SUPPORTS,s)).join(', ')} · ${a.data.territories.includes('*')?'monde':a.data.territories.join(', ')} · ${a.data.start||'…'} → ${a.data.end||'sans fin'} · ${K.plural(a.data.copies.length,'copie rattachée','copies rattachées')}</small>
            <small dir="auto">Preuve : ${esc(a.data.proof)}</small></div><div class="at-row">${K.chip(st.ok?'Active':st.why,st.ok?'added':'warn')}${K.btn('edit','Modifier',{value:a.id})}${K.btn('drop','Supprimer',{value:a.id})}</div></article>`}).join(''):K.empty('Aucune autorisation saisie.')}</section>
          <form class="at-panel" id="at-right"><h2>${edit?'Modifier l’autorisation':'Saisir une autorisation'}</h2>
            <div class="at-cols">${K.field('holder','Ayant droit ou titulaire',{value:d.holder||'',max:200})}${K.field('territories','Territoires (codes pays ou MONDE)',{value:(d.territories||[]).map(t=>t==='*'?'MONDE':t).join(', '),max:200,hint:'Exemple : SN, ML, GM'})}</div>
            ${checks('supports',P.SUPPORTS,d.supports)}
            <div class="at-cols">${K.field('start','Début',{type:'date',value:d.start||''})}${K.field('end','Fin (vide si sans terme)',{type:'date',value:d.end||''})}</div>
            ${K.area('proof','Preuve (contrat, lettre, courriel, référence)',{value:d.proof||'',rows:2,max:1000})}
            ${K.area('conditions','Conditions particulières',{value:d.conditions||'',rows:2,max:1500})}
            <fieldset class="at-checks"><legend>Copies rattachées</legend>${cs.length?cs.map(c=>`<label class="at-check"><input type="checkbox" name="copies" value="${esc(c.id)}" ${d.copies.includes(c.id)?'checked':''}> <span dir="auto">${esc(c.title)} · ${esc(c.author)}</span></label>`).join(''):K.empty('Aucune œuvre dans les fonds.')}</fieldset>
            <div class="at-row">${K.btn('save','Enregistrer l’autorisation',{primary:true})}</div></form>
          <section class="at-panel" id="at-sim"><h2>Simulation</h2>
            <div class="at-cols">${K.field('date','Date simulée',{type:'date',value:now})}${K.field('territory','Pays de consultation (code)',{value:'SN',max:2})}</div>
            ${K.field('horizon','Prévenir si l’échéance tombe dans les … jours',{type:'number',value:'90',max:4,attrs:'min="0" max="3650"'})}
            <div class="at-row">${K.btn('simulate','Simuler',{primary:true})}${K.btn('csv','Exporter la liste (CSV)')}</div><div id="at-sim-out">${result}</div></section>`;
      }
      let last=[];
      ctx.on('new',async()=>{edit=null;await render();ctx.$('input[name="holder"]').focus()});
      ctx.on('edit',async id=>{edit=await S.get('droit',id);await render();ctx.$('#at-right').scrollIntoView({block:'start'})});
      ctx.on('drop',async id=>{if(confirm('Supprimer cette autorisation ? Les œuvres ne sont pas modifiées.')){await S.remove('droit',id);if(edit?.id===id)edit=null;await render()}});
      ctx.on('save',async()=>{
        const f=ctx.form('#at-right');
        const data=P.authorization({...f,supports:checked(ctx,'#at-right','supports'),copies:checked(ctx,'#at-right','copies')});
        await S.save('droit',data,{id:edit?.id,rev:edit?.rev||0,title:data.holder});
        edit=null;ctx.say('Autorisation enregistrée.');await render();
      });
      ctx.on('simulate',async()=>{
        const f=ctx.form('#at-sim');
        const territory=String(f.territory||'').toUpperCase().trim();
        if(territory&&!/^[A-Z]{2}$/.test(territory))throw Error('Pays : deux lettres, par exemple SN.');
        last=P.review(await S.list('droit'),await copies(),{date:f.date||today(),territory,horizon:Math.max(0,+f.horizon||0)});
        const bad=last.filter(x=>x.level==='reexaminer'),soon=last.filter(x=>x.level==='bientot');
        result=`<div class="at-stats"><div><strong>${bad.length}</strong><small>à réexaminer</small></div><div><strong>${soon.length}</strong><small>échéance proche</small></div></div>
          ${last.length?`<ol class="at-review">${last.map(x=>`<li class="${x.level==='reexaminer'?'at-bad':'at-soon'}"><strong dir="auto">${esc(x.copy.title)}</strong> ${K.chip(x.level==='reexaminer'?'À réexaminer':'Bientôt',x.level==='reexaminer'?'warn':'variant')}<small>${x.reasons.map(esc).join(' · ')}</small></li>`).join('')}</ol>`:K.empty('Toutes les copies rattachées restent couvertes à cette date.')}`;
        ctx.$('#at-sim-out').innerHTML=result;
        ctx.say(bad.length?K.plural(bad.length,'copie','copies')+' à réexaminer au '+(f.date||today())+'.':'Aucune copie à réexaminer.');
      });
      ctx.on('csv',async()=>{
        if(!last.length)throw Error('Lance d’abord une simulation.');
        await K.save('droits-a-reexaminer','csv',K.csv([['Copie','Type','Niveau','Motifs'],...last.map(x=>[x.copy.title,x.copy.kind,x.level==='reexaminer'?'À réexaminer':'Échéance proche',x.reasons.join(' ; ')])]));
        ctx.say('Liste exportée.');
      });
      await render();
    }
  });

  // 18 · Contested attributions.
  Ateliers.tool({key:'attributions',group:'provenance',no:[18],glyph:'◐',title:'Attributions contestées',
    summary:'Juxtaposer des avis signés avec leurs références, sans transformer une attribution incertaine en certitude.',
    words:'attribution auteur avis contesté incertain référence signature',
    intro:'Choisis une œuvre. L’attribution déclarée dans la fiche reste inchangée. Chaque avis est signé, référencé et scellé par une empreinte.',
    limits:'L’outil ne tranche jamais. Des avis concordants restent un état documentaire. L’empreinte détecte une modification de l’avis, elle ne prouve pas l’identité du signataire.',
    async mount(ctx){
      let current=null;
      const verify=async o=>o.seal===await K.sha256(P.canonical(o));
      async function list(){
        const [all,works]=await Promise.all([S.list('attribution'),AtSources.works()]);
        ctx.body().innerHTML=`<section class="at-panel" id="at-pick"><h2>Ouvrir un dossier</h2>
          ${K.select('work','Œuvre des fonds',[['','Autre œuvre (saisie libre)'],...works.map(b=>[b.id,AtSources.label(b)])])}
          <div class="at-cols">${K.field('title','Titre (si saisie libre)',{max:300})}${K.field('declared','Attribution déclarée (si saisie libre)',{max:300})}</div>
          ${K.btn('open-new','Ouvrir le dossier',{primary:true})}</section>
          <section class="at-panel"><h2>Dossiers</h2>${all.length?all.map(r=>{const st=P.attributionState(r.data.declared,r.data.opinions);return `<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small dir="auto">Déclarée : ${esc(r.data.declared||'—')} · ${K.plural(r.data.opinions.length,'avis')}</small></div><div class="at-row">${K.chip(st.label,st.code==='contestee'?'warn':st.code==='concordante'?'added':'variant')}${K.btn('open','Ouvrir',{value:r.id})}</div></article>`}).join(''):K.empty('Aucun dossier d’attribution.')}</section>`;
      }
      async function show(){
        const d=current.data,st=P.attributionState(d.declared,d.opinions);
        const seals=await Promise.all(d.opinions.map(verify));
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(current.title)}</h2>${K.btn('back','Dossiers')}</div>
          <dl class="at-dl"><dt>Attribution déclarée</dt><dd dir="auto">${esc(d.declared||'non renseignée')}</dd><dt>Source</dt><dd>${d.bookId?'Fiche des fonds (non modifiée)':'Saisie libre'}</dd><dt>État documentaire</dt><dd>${K.chip(st.label,st.code==='contestee'?'warn':st.code==='concordante'?'added':'variant')} <small>${esc(st.detail)}</small></dd></dl>
          <div class="at-juxta">${d.opinions.map((o,i)=>`<article class="at-opinion"><header><strong dir="auto">${esc(o.by)}</strong><small dir="auto">${esc([o.role,o.at].filter(Boolean).join(' · '))}</small></header>
            <p class="at-attr" dir="auto">${esc(o.attribution)}</p>${K.chip(label(P.DEGREES,o.degree),o.degree==='rejetee'?'warn':o.degree==='affirmee'?'added':'variant')}
            <ul class="at-refs">${o.refs.map(r=>`<li dir="auto">${esc(r.text)}${r.locator?' · <em>'+esc(r.locator)+'</em>':''}</li>`).join('')}</ul>
            ${o.argument?`<p dir="auto">${esc(o.argument)}</p>`:''}
            <small class="${seals[i]?'at-ok':'at-bad-text'}">${seals[i]?'Empreinte intègre':'Avis modifié depuis sa signature'} · ${esc(short(o.seal))}</small>
            <div class="at-row">${K.btn('withdraw','Retirer cet avis',{value:String(i)})}</div></article>`).join('')||K.empty('Aucun avis. Ajoute au moins deux avis signés pour juxtaposer les positions.')}</div></section>
          <form class="at-panel" id="at-op"><h2>Ajouter un avis signé</h2>
            <div class="at-cols">${K.field('by','Signataire',{max:200})}${K.field('role','Qualité (chercheur, gardien du fonds…)',{max:200})}</div>
            <div class="at-cols">${K.field('attribution','Attribution examinée',{value:d.declared||'',max:300})}${K.select('degree','Degré',P.DEGREES,'possible')}</div>
            ${K.area('refs','Références, une par ligne : source | localisation',{rows:3,max:6000,hint:'Exemple : Catalogue du fonds | p. 12'})}
            ${K.area('argument','Argument',{rows:3,max:4000})}
            ${K.btn('add','Signer et ajouter',{primary:true})}</form>
          <div class="at-row">${K.btn('md','Exporter le dossier (Markdown)')}${K.btn('json','Exporter (JSON)')}</div>`;
      }
      const store=async()=>{current=await S.save('attribution',current.data,{id:current.id,rev:current.rev,title:current.title})};
      ctx.on('open-new',async()=>{
        const f=ctx.form('#at-pick');
        let title,declared,bookId='';
        if(f.work){const b=(await AtSources.works()).find(x=>x.id===f.work);if(!b)throw Error('Œuvre introuvable.');title=b.meta.title;declared=b.meta.author;bookId=b.id}
        else{title=K.text(f.title,300,{required:true,label:'Le titre'});declared=K.text(f.declared,300)}
        const existing=(await S.list('attribution')).find(r=>bookId?r.data.bookId===bookId:r.title===title);
        current=existing||{id:null,rev:0,title,data:{bookId,declared,opinions:[]}};
        if(!existing)await store();
        await show();
      });
      ctx.on('open',async id=>{current=await S.get('attribution',id);await show()});
      ctx.on('back',list);
      ctx.on('add',async()=>{
        const f=ctx.form('#at-op');
        const o=P.opinion({...f,refs:pairs(f.refs).map(([text,locator])=>({text,locator}))});
        o.seal=await K.sha256(P.canonical(o));
        current.data.opinions.push(o);await store();await show();ctx.say('Avis signé et ajouté. L’attribution déclarée n’a pas changé.');
      });
      ctx.on('withdraw',async i=>{
        if(!confirm('Retirer cet avis du dossier ?'))return;
        current.data.opinions.splice(+i,1);await store();await show();
      });
      ctx.on('md',async()=>{
        const d=current.data,st=P.attributionState(d.declared,d.opinions);
        const md=['# Dossier d’attribution · '+current.title,'','- Attribution déclarée : '+(d.declared||'non renseignée'),'- État documentaire : '+st.label+' — '+st.detail,'- Aucune attribution n’est certifiée par ce dossier.','',
          ...d.opinions.flatMap((o,i)=>['## Avis '+(i+1)+' · '+o.by+(o.role?' ('+o.role+')':''),'','- Attribution examinée : '+o.attribution,'- Degré : '+label(P.DEGREES,o.degree),'- Date : '+o.at,'- Empreinte SHA-256 : '+o.seal,'','### Références',...o.refs.map(r=>'- '+r.text+(r.locator?' · '+r.locator:'')),'',...(o.argument?['### Argument','',o.argument,'']:[])])].join('\n');
        await K.save(current.title+'-attribution','md',md);ctx.say('Dossier exporté.');
      });
      ctx.on('json',async()=>{await K.save(current.title+'-attribution','json',JSON.stringify({schema:'turath-attribution-1',title:current.title,...current.data,state:P.attributionState(current.data.declared,current.data.opinions)},null,1));ctx.say('Dossier exporté.')});
      await list();
    }
  });

  // 27 · Provenance chain.
  Ateliers.tool({key:'provenance',group:'provenance',no:[27],glyph:'⛓',title:'Chaîne de provenance',
    summary:'Retracer copie, détenteurs, lieux, dates et numérisations d’un objet, chaque étape avec sa référence et son niveau de preuve.',
    words:'provenance possesseur ex-libris colophon numérisation historique manuscrit',
    intro:'Ajoute les événements connus d’un manuscrit ou d’un enregistrement. Les dates incertaines sont acceptées. Les étapes sans référence ou contradictoires sont signalées.',
    limits:'La chaîne reflète les références saisies. Une étape non documentée n’est jamais déduite ; elle apparaît comme une lacune.',
    async mount(ctx){
      let obj=null;
      const places=async()=>(await S.list('lieu'));
      async function list(){
        const [all,works]=await Promise.all([S.list('objet'),AtSources.works()]);
        ctx.body().innerHTML=`<form class="at-panel" id="at-obj"><h2>Nouvel objet</h2>
            <div class="at-cols">${K.field('title','Désignation (manuscrit, copie, enregistrement)',{max:200})}${K.field('shelf','Cote ou identifiant',{max:200})}</div>
            ${K.select('work','Œuvre liée',[['','Aucune'],...works.map(b=>[b.id,AtSources.label(b)])])}
            ${K.btn('create','Créer l’objet',{primary:true})}</form>
          <section class="at-panel"><h2>Objets suivis</h2>${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.title)}</strong><small>${esc(r.data.shelf||'sans cote')} · ${K.plural(r.data.events.length,'événement')}</small></div>${K.btn('open','Ouvrir',{value:r.id})}</article>`).join(''):K.empty('Aucun objet suivi.')}</section>`;
      }
      async function show(){
        const d=obj.data,ch=P.chain(d.events),pl=await places();
        const placeName=id=>{const p=pl.find(x=>x.id===id);return p?p.data.name+(p.data.sensitive?' (sensible)':''):''};
        const warn=new Map();for(const w of ch.warnings){if(!warn.has(w.id))warn.set(w.id,[]);warn.get(w.id).push(w.msg)}
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2 dir="auto">${esc(obj.title)}</h2>${K.btn('back','Objets')}</div>
          <p class="at-sub">${esc(d.shelf||'Sans cote')}${d.work?' · œuvre liée dans les fonds':''}</p>
          ${ch.holders.length?`<ol class="at-chain">${ch.holders.map(h=>`<li><strong dir="auto">${esc(h.agent)}</strong><small>${esc(label(P.EVENTS,h.type))} · ${esc(h.from)}${h.until?' → '+esc(h.until):' → aujourd’hui ou inconnu'}${h.place?' · '+esc(placeName(h.place)):''}</small></li>`).join('')}</ol>`:''}
          ${ch.warnings.length?`<ul class="at-warn">${ch.warnings.slice(0,20).map(w=>`<li>${esc(w.msg)}</li>`).join('')}</ul>`:''}
          <div class="at-table-wrap"><table class="at-table"><thead><tr><th>Date</th><th>Événement</th><th>Agent</th><th>Lieu</th><th>Référence</th><th></th></tr></thead><tbody>
          ${ch.events.map(e=>`<tr class="${warn.has(e.id)?'at-r-warn':''}"><td>${esc(e.date?.label||e.when||'—')}</td><td>${esc(label(P.EVENTS,e.type))}<br>${K.chip(label(P.EVIDENCE,e.evidence).split(' (')[0],e.evidence==='hypothese'?'warn':'')}</td><td dir="auto">${esc(e.agent||'—')}</td><td dir="auto">${esc(placeName(e.place)||e.placeText||'—')}</td><td dir="auto">${esc(e.ref||'—')}${e.note?`<br><small>${esc(e.note)}</small>`:''}</td><td>${K.btn('del','Retirer',{value:e.id})}</td></tr>`).join('')||`<tr><td colspan="6">Aucun événement.</td></tr>`}
          </tbody></table></div></section>
          <form class="at-panel" id="at-ev"><h2>Ajouter un événement</h2>
            <div class="at-cols">${K.select('type','Événement',P.EVENTS,'possession')}${K.field('when','Date (1907, vers 1907, 1325 H, XIXe siècle…)',{max:80})}</div>
            <div class="at-cols">${K.field('agent','Personne ou institution',{max:200})}${K.select('place','Lieu de l’atlas',[['','Aucun ou saisie libre'],...pl.map(p=>[p.id,p.data.name])])}</div>
            ${K.field('placeText','Lieu (saisie libre)',{max:200})}
            <div class="at-cols">${K.field('ref','Référence vérifiable',{max:400,hint:'Colophon f. 40v, registre n° 12, entretien du 3 mai 2024…'})}${K.select('evidence','Niveau de preuve',P.EVIDENCE,'mention')}</div>
            ${K.field('note','Note',{max:600})}
            <div class="at-row">${K.btn('add','Ajouter',{primary:true})}<span id="at-when-out" class="at-sub" role="status"></span></div></form>
          <div class="at-row">${K.btn('csv','Exporter (CSV)')}${K.btn('tei','Exporter l’historique (TEI msDesc)')}${K.btn('json','Exporter (JSON)')}</div>`;
        const when=ctx.$('input[name="when"]'),out=ctx.$('#at-when-out');
        when.addEventListener('input',()=>{if(!when.value.trim()){out.textContent='';return}try{const d=P.parseDate(when.value);out.textContent='Lu : '+d.label+' ('+(d.lo===d.hi?d.lo:d.lo+'–'+d.hi)+')'}catch(e){out.textContent=e.message}});
      }
      const store=async()=>{obj=await S.save('objet',obj.data,{id:obj.id,rev:obj.rev,title:obj.title})};
      ctx.on('create',async()=>{
        const f=ctx.form('#at-obj');
        obj={id:null,rev:0,title:K.text(f.title,200,{required:true,label:'La désignation'}),data:{shelf:K.text(f.shelf,200),work:f.work||'',events:[]}};
        await store();await show();
      });
      ctx.on('open',async id=>{obj=await S.get('objet',id);await show()});
      ctx.on('back',list);
      ctx.on('add',async()=>{
        const f=ctx.form('#at-ev');
        if(f.when)P.parseDate(f.when);
        if(!f.agent&&!['restauration','perte','transcription'].includes(f.type))throw Error('Indique la personne ou l’institution concernée.');
        obj.data.events.push({id:K.uid(),type:f.type,when:K.text(f.when,80),agent:K.text(f.agent,200),place:f.place||'',placeText:K.text(f.placeText,200),ref:K.text(f.ref,400),evidence:f.evidence,note:K.text(f.note,600)});
        await store();await show();ctx.say('Événement ajouté.');
      });
      ctx.on('del',async id=>{obj.data.events=obj.data.events.filter(e=>e.id!==id);await store();await show()});
      ctx.on('csv',async()=>{const ch=P.chain(obj.data.events);await K.save(obj.title+'-provenance','csv',K.csv([['Date','Bornes','Événement','Agent','Lieu','Référence','Preuve','Note'],...ch.events.map(e=>[e.date?.label||e.when,e.date?e.date.lo+'-'+e.date.hi:'',label(P.EVENTS,e.type),e.agent,e.placeText||'',e.ref,label(P.EVIDENCE,e.evidence),e.note])]));ctx.say('Chaîne exportée.')});
      ctx.on('json',async()=>{await K.save(obj.title+'-provenance','json',JSON.stringify({schema:'turath-provenance-1',title:obj.title,...obj.data,analysis:P.chain(obj.data.events)},null,1));ctx.say('Chaîne exportée.')});
      ctx.on('tei',async()=>{
        const pl=await places();
        const x=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
        const ch=P.chain(obj.data.events);
        const when=d=>!d?'':d.lo===d.hi?` when="${d.lo}"`:` notBefore="${d.lo}" notAfter="${d.hi}"`+(d.kind==='circa'?' precision="low"':'');
        const place=e=>{const p=pl.find(q=>q.id===e.place);const v=p?P.publicPlace(p.data):null;return v?` <placeName>${x(v.name)}</placeName>`:e.placeText?` <placeName>${x(e.placeText)}</placeName>`:''};
        const el=e=>e.type==='copie'?'origin':['acquisition','don','heritage'].includes(e.type)?'acquisition':'provenance';
        const body=ch.events.map(e=>`      <${el(e)}${when(e.date)} type="${x(e.type)}" cert="${e.evidence==='hypothese'?'low':e.evidence==='vu'?'high':'medium'}"><date>${x(e.date?.label||e.when||'sans date')}</date> ${x(label(P.EVENTS,e.type))}${e.agent?` <name>${x(e.agent)}</name>`:''}${place(e)}${e.ref?` <ref>${x(e.ref)}</ref>`:''}${e.note?` <note>${x(e.note)}</note>`:''}</${el(e)}>`).join('\n');
        const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<msDesc xmlns="http://www.tei-c.org/ns/1.0">\n  <msIdentifier><idno>${x(obj.data.shelf||obj.title)}</idno></msIdentifier>\n  <history>\n${body}\n  </history>\n</msDesc>\n`;
        await K.save(obj.title+'-historique','xml',xml);ctx.say('Historique TEI exporté. Les lieux sensibles y sont masqués.');
      });
      await list();
    }
  });

  // 52 · Name authority.
  Ateliers.tool({key:'noms',group:'provenance',no:[52],glyph:'☰',title:'Répertoire des noms',
    summary:'Rattacher les graphies latines et arabes d’un nom à une personne vérifiée, et garder les homonymes séparés.',
    words:'nom personne autorité variante graphie homonyme auteur copiste',
    intro:'Chaque fiche réunit la forme retenue, les variantes et leurs sources. La recherche rapproche les graphies latines et arabes. Les homonymes ne sont jamais fusionnés.',
    limits:'Le rapprochement des graphies est une aide : il propose, l’humain décide. Le statut « vérifiée » exige une référence et le nom de la personne qui vérifie.',
    async mount(ctx){
      let edit=null,pending=null;
      async function render(found){
        const all=await S.list('personne'),groups=P.homonyms(all);
        const d=edit?.data||{variants:[]};
        ctx.body().innerHTML=`<section class="at-panel" id="at-nsearch"><h2>Chercher</h2>${K.field('q','Nom dans n’importe quelle graphie',{max:200,hint:'Exemple : Ahmadou, Ahmad ou أحمد'})}${K.btn('find','Chercher',{primary:true})}<div id="at-nfound">${found||''}</div></section>
          ${groups.length?`<section class="at-panel"><h2>Homonymes gardés séparés</h2>${groups.map(g=>`<div class="at-juxta">${g.ids.map(id=>{const p=all.find(x=>x.id===id);return `<article class="at-opinion"><strong dir="auto">${esc(p.data.name)}</strong><small dir="auto">${esc([p.data.dates||'dates inconnues',p.data.places].filter(Boolean).join(' · '))}</small><p dir="auto">${esc(p.data.distinct||'Aucune note distinctive : ajoute ce qui sépare ces personnes.')}</p>${K.btn('edit','Ouvrir',{value:id})}</article>`}).join('')}</div>`).join('')}</section>`:''}
          <section class="at-panel"><div class="at-row"><h2>Personnes</h2>${K.btn('new','Nouvelle fiche')}</div>${all.length?all.map(p=>`<article class="at-item"><div><strong dir="auto">${esc(p.data.name)}</strong><small dir="auto">${[esc(p.data.dates||''),K.plural(p.data.variants.length,'variante'),esc(p.data.roles||'')].filter(Boolean).join(' · ')}</small></div><div class="at-row">${K.chip(p.data.status==='verifiee'?'Vérifiée':'À vérifier',p.data.status==='verifiee'?'added':'variant')}${K.btn('edit','Ouvrir',{value:p.id})}</div></article>`).join(''):K.empty('Aucune personne au répertoire.')}</section>
          <form class="at-panel" id="at-person"><h2>${edit?'Fiche · '+esc(d.name):'Nouvelle fiche'}</h2>
            <div class="at-cols">${K.field('name','Forme retenue',{value:d.name||'',max:200})}${K.field('dates','Dates (1853-1927, XIXe siècle…)',{value:d.dates||'',max:80})}</div>
            ${K.area('variants','Variantes, une par ligne : forme | source',{value:d.variants.map(v=>v.form+(v.source?' | '+v.source:'')).join('\n'),rows:4,max:20000})}
            <div class="at-cols">${K.field('places','Lieux',{value:d.places||'',max:300})}${K.field('roles','Rôles (auteur, copiste, possesseur…)',{value:d.roles||'',max:300})}</div>
            ${K.field('ids','Identifiants externes (VIAF, ISNI, Wikidata…)',{value:d.ids||'',max:300})}
            ${K.area('distinct','Ce qui distingue cette personne de ses homonymes',{value:d.distinct||'',rows:2,max:1000})}
            <div class="at-cols">${K.select('status','Statut',[['a-verifier','À vérifier'],['verifiee','Vérifiée']],d.status||'a-verifier')}${K.field('verifier','Vérifiée par',{value:d.verifier||'',max:200})}</div>
            ${K.area('proof','Référence de la vérification',{value:d.proof||'',rows:2,max:1000})}
            <div id="at-conflict"></div>
            <div class="at-row">${K.btn('save','Enregistrer la fiche',{primary:true})}${edit?K.btn('drop','Supprimer la fiche',{value:edit.id}):''}</div>
            ${edit?`<div id="at-works"></div>`:''}</form>`;
        if(edit){
          const works=await AtSources.works();
          const hits=works.filter(b=>P.nameMatches(b.meta.author,[edit],{min:.8}).length);
          ctx.$('#at-works').innerHTML=`<h3>Œuvres des fonds dont l’attribution correspond</h3>${hits.length?`<ul>${hits.map(b=>`<li dir="auto"><a href="#fonds/d-${esc(b.id)}">${esc(b.meta.title)}</a> · ${esc(b.meta.author)}</li>`).join('')}</ul>`:K.empty('Aucune œuvre rapprochée.')}<p class="at-sub">Rapprochement par graphie. Les fiches des fonds ne sont pas modifiées.</p>`;
        }
      }
      ctx.on('find',async()=>{
        const q=ctx.$('#at-nsearch input[name="q"]').value;
        const hits=P.nameMatches(q,await S.list('personne'),{min:.5});
        await render(hits.length?`<ol class="at-review">${hits.map(h=>`<li><strong dir="auto">${esc(h.person.data.name)}</strong> ${K.chip(Math.round(h.score*100)+' %','')} <small dir="auto">par la forme « ${esc(h.form)} » · ${esc(h.person.data.dates||'dates inconnues')}</small> ${K.btn('edit','Ouvrir',{value:h.person.id})}</li>`).join('')}</ol><p class="at-sub">Plusieurs personnes peuvent correspondre : vérifie dates, lieux et notes distinctives.</p>`:'<p role="status">Aucune fiche ne correspond.</p>');
        ctx.$('#at-nsearch input[name="q"]').value=q;
      });
      ctx.on('new',async()=>{edit=null;pending=null;await render()});
      ctx.on('edit',async id=>{edit=await S.get('personne',id);pending=null;await render();ctx.$('#at-person').scrollIntoView({block:'start'})});
      ctx.on('drop',async id=>{if(confirm('Supprimer cette fiche du répertoire ?')){await S.remove('personne',id);edit=null;await render()}});
      ctx.on('save',async()=>{
        const f=ctx.form('#at-person');
        const data=P.person({...f,variants:pairs(f.variants).map(([form,source])=>({form,source}))});
        const others=(await S.list('personne')).filter(p=>p.id!==edit?.id);
        const clash=[...new Map([data.name,...data.variants.map(v=>v.form)].flatMap(form=>P.nameMatches(form,others,{min:.82})).map(h=>[h.person.id,h])).values()];
        const sig=clash.map(h=>h.person.id).sort().join('|');
        if(clash.length&&pending!==sig){
          pending=sig;
          ctx.$('#at-conflict').innerHTML=`<div class="at-warn"><p><strong>Homonymie possible.</strong> Ces fiches portent une forme proche :</p><ul>${clash.map(h=>`<li dir="auto">${esc(h.person.data.name)} · ${esc(h.person.data.dates||'dates inconnues')} · ${esc(h.person.data.distinct||'sans note distinctive')}</li>`).join('')}</ul><p>Les fiches resteront séparées. Précise ce qui distingue cette personne, puis enregistre à nouveau pour confirmer.</p></div>`;
          ctx.$('textarea[name="distinct"]').focus();
          return;
        }
        if(clash.length&&!data.distinct)throw Error('Précise ce qui distingue cette personne de ses homonymes.');
        edit=await S.save('personne',data,{id:edit?.id,rev:edit?.rev||0,title:data.name});pending=null;
        ctx.say(clash.length?'Fiche enregistrée, séparée de '+K.plural(clash.length,'homonyme')+'.':'Fiche enregistrée.');await render();
      });
      await render();
    }
  });

  // 56 · Documentary atlas.
  Ateliers.tool({key:'atlas',group:'provenance',no:[56],glyph:'⌖',title:'Atlas documentaire',
    summary:'Relier chaque lieu de copie, de conservation ou de collecte à ses pièces, et masquer un lieu sensible dans tout partage.',
    words:'lieu carte atlas géographie conservation copie collecte sensible masquer',
    intro:'Saisis les lieux avec, si tu le souhaites, leurs coordonnées. Le plan reste schématique et hors ligne. Un lieu sensible n’apparaît jamais en clair dans les exports.',
    limits:'Aucun fond de carte n’est téléchargé : le plan montre les positions relatives sur une grille de latitudes et longitudes. Le masquage s’applique aux exports de cet atelier et à l’historique TEI.',
    async mount(ctx){
      let edit=null,shared=false;
      async function links(){
        const [objs,people]=await Promise.all([S.list('objet'),S.list('personne')]);
        return {objs,people};
      }
      async function render(){
        const all=await S.list('lieu'),{objs,people}=await links();
        const view=all.map(p=>({id:p.id,...(shared?P.publicPlace(p.data):{...p.data,masked:false})}));
        const proj=P.project(view,{w:640,h:360});
        const pieces=p=>{
          const ev=objs.flatMap(o=>o.data.events.filter(e=>e.place===p.id).map(e=>({obj:o,e})));
          const ps=people.filter(x=>p.data.name&&P.fold(x.data.places).includes(P.fold(p.data.name)));
          return {ev,ps};
        };
        const d=edit?.data||{mask:'region'};
        const kinds=[['copie','Lieu de copie'],['conservation','Lieu de conservation'],['enseignement','Lieu d’enseignement'],['collecte','Lieu de collecte'],['autre','Autre']];
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Plan schématique</h2><label class="at-check"><input type="checkbox" id="at-shared" ${shared?'checked':''}> Aperçu tel que partagé</label></div>
          ${proj.items.length?`<svg class="at-map" viewBox="0 0 640 360" role="img" aria-label="Plan des lieux">
            ${proj.grid.map(g=>g.kind==='lon'?`<line x1="${g.x}" y1="0" x2="${g.x}" y2="360" class="at-grid"/><text x="${g.x+3}" y="352" class="at-gridlabel">${Math.abs(g.v)}°${g.v<0?'O':'E'}</text>`:`<line x1="0" y1="${g.y}" x2="640" y2="${g.y}" class="at-grid"/><text x="4" y="${g.y-3}" class="at-gridlabel">${Math.abs(g.v)}°${g.v<0?'S':'N'}</text>`).join('')}
            ${proj.items.map(p=>`<g class="at-pt at-pt-${esc(p.kind||'autre')}"><circle cx="${p.x}" cy="${p.y}" r="7"/><text x="${p.x+10}" y="${p.y+4}">${esc(p.name)}</text></g>`).join('')}</svg>`:K.empty(shared?'Aucun lieu partageable avec coordonnées.':'Ajoute des coordonnées pour situer les lieux sur le plan.')}
          ${shared?`<p class="at-sub">Les lieux sensibles sont retirés du plan et généralisés dans les exports.</p>`:''}</section>
          <section class="at-panel"><div class="at-row"><h2>Lieux</h2>${K.btn('new','Nouveau lieu')}</div>
          ${all.length?all.map(p=>{const v=shared?P.publicPlace(p.data):p.data,{ev,ps}=pieces(p);return `<article class="at-item"><div><strong dir="auto">${esc(v.name)}</strong><small dir="auto">${esc([label(kinds,p.data.kind),v.region,v.country].filter(Boolean).join(' · '))}${v.lat!=null?' · '+v.lat.toFixed(3)+', '+v.lon.toFixed(3):''}</small>
            <small>${K.plural(ev.length,'événement de provenance','événements de provenance')} · ${K.plural(ps.length,'personne liée','personnes liées')}</small>
            ${ev.length&&!shared?`<ul class="at-mini">${ev.slice(0,6).map(({obj,e})=>`<li dir="auto">${esc(obj.title)} · ${esc(label(P.EVENTS,e.type))} · ${esc(e.when||'sans date')}</li>`).join('')}</ul>`:''}</div>
            <div class="at-row">${p.data.sensitive?K.chip('Sensible','warn'):''}${shared?'':K.btn('edit','Modifier',{value:p.id})}</div></article>`}).join(''):K.empty('Aucun lieu.')}</section>
          ${shared?'':`<form class="at-panel" id="at-place"><h2>${edit?'Modifier le lieu':'Nouveau lieu'}</h2>
            <div class="at-cols">${K.field('name','Nom',{value:d.name||'',max:200})}${K.field('alt','Autres noms ou graphies',{value:d.alt||'',max:300})}</div>
            <div class="at-cols">${K.select('kind','Nature',kinds,d.kind||'conservation')}${K.field('country','Pays',{value:d.country||'',max:80})}</div>
            <div class="at-cols">${K.field('region','Région',{value:d.region||'',max:120})}<div class="at-cols">${K.field('lat','Latitude',{value:d.lat??'',type:'number',max:12,attrs:'step="any" min="-90" max="90" inputmode="decimal"'})}${K.field('lon','Longitude',{value:d.lon??'',type:'number',max:12,attrs:'step="any" min="-180" max="180" inputmode="decimal"'})}</div></div>
            <label class="at-check"><input type="checkbox" name="sensitive" ${d.sensitive?'checked':''}> Lieu sensible : ne jamais le partager en clair</label>
            ${K.select('mask','En cas de partage',P.MASKS,d.mask)}
            ${K.field('note','Note',{value:d.note||'',max:1000})}
            <div class="at-row">${K.btn('save','Enregistrer le lieu',{primary:true})}${edit?K.btn('drop','Supprimer',{value:edit.id}):''}</div></form>`}
          <div class="at-row">${K.btn('geojson','Exporter les lieux partageables (GeoJSON)')}${K.btn('csv','Exporter (CSV)')}</div>`;
        ctx.$('#at-shared').addEventListener('change',ev=>{shared=ev.target.checked;render()});
      }
      ctx.on('new',async()=>{edit=null;await render();ctx.$('#at-place input[name="name"]')?.focus()});
      ctx.on('edit',async id=>{edit=await S.get('lieu',id);await render();ctx.$('#at-place')?.scrollIntoView({block:'start'})});
      ctx.on('drop',async id=>{if(confirm('Supprimer ce lieu ? Les événements qui le citent garderont une référence vide.')){await S.remove('lieu',id);edit=null;await render()}});
      ctx.on('save',async()=>{
        const data=P.place(ctx.form('#at-place'));
        await S.save('lieu',data,{id:edit?.id,rev:edit?.rev||0,title:data.name});
        edit=null;ctx.say('Lieu enregistré'+(data.sensitive?', masqué dans les partages.':'.'));await render();
      });
      ctx.on('geojson',async()=>{
        const all=await S.list('lieu');
        const features=all.map(p=>P.publicPlace(p.data)).filter(p=>p.lat!=null).map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{name:p.name,alt:p.alt,kind:p.kind,region:p.region,country:p.country}}));
        const masked=all.filter(p=>p.data.sensitive).length;
        await K.save('atlas-lieux','json',JSON.stringify({type:'FeatureCollection',features,turath:{masked,note:'Lieux sensibles retirés.'}},null,1));
        ctx.say(K.plural(features.length,'lieu exporté','lieux exportés')+(masked?' · '+K.plural(masked,'lieu sensible retiré','lieux sensibles retirés'):'')+'.');
      });
      ctx.on('csv',async()=>{
        const all=await S.list('lieu');
        await K.save('atlas-lieux','csv',K.csv([['Nom','Nature','Région','Pays','Latitude','Longitude','Masqué'],...all.map(p=>{const v=P.publicPlace(p.data);return [v.name,v.kind,v.region,v.country,v.lat??'',v.lon??'',v.masked?'oui':'non']})]));
        ctx.say('Lieux exportés, sensibles masqués.');
      });
      await render();
    }
  });

  // 57 · Timeline of editions and copies.
  Ateliers.tool({key:'frise',group:'provenance',no:[57],glyph:'⟷',title:'Frise des éditions',
    summary:'Disposer éditions, copies et enregistrements sur une chronologie qui montre aussi les datations incertaines, ouvertes ou hégiriennes.',
    words:'frise chronologie date édition copie incertaine siècle hégire timeline',
    intro:'Ajoute des jalons avec une date libre. Les événements datés des chaînes de provenance peuvent s’y joindre. Chaque forme de date garde son incertitude.',
    limits:'Les conversions hégiriennes suivent le calendrier tabulaire et peuvent différer d’un jour ou d’une année selon l’observation. Une date lue dans une fiche est signalée comme telle.',
    async mount(ctx){
      let withProv=true,withFonds=true;
      const KINDS=[['edition','Édition'],['copie','Copie manuscrite'],['enregistrement','Enregistrement'],['traduction','Traduction'],['autre','Autre']];
      async function items(){
        const out=[];
        for(const r of await S.list('frise'))out.push({id:r.id,label:r.data.label,kind:r.data.kind,date:P.safeDate(r.data.when),when:r.data.when,src:'Jalon saisi',own:true,ref:r.data.ref});
        if(withProv)for(const o of await S.list('objet'))for(const e of o.data.events)if(e.when){const d=P.safeDate(e.when);if(d)out.push({id:o.id+e.id,label:o.title+' · '+label(P.EVENTS,e.type),kind:e.type==='copie'?'copie':e.type==='numerisation'?'enregistrement':'autre',date:d,when:e.when,src:'Chaîne de provenance'})}
        if(withFonds)for(const b of await AtSources.works()){
          const ed=String(b.meta.edition||''),h=ed.match(/(1[0-4]\d\d)\s*(?:h|ah|هـ)(?![a-z])/i),g=ed.match(/\b([12]\d{3})\b/);
          const when=h?h[1]+' H':g?g[1]:'',d=when?P.safeDate(when):null;
          if(d)out.push({id:b.id,label:b.meta.title,kind:'edition',date:d,when,src:'Date lue dans la fiche des fonds',ref:ed});
        }
        return out;
      }
      function svg(L){
        const W=900;
        return `<svg class="at-frise" viewBox="0 0 ${W} ${L.height+30}" role="img" aria-label="Frise chronologique">
          <defs><marker id="at-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="at-arrowhead"/></marker></defs>
          ${L.ticks.map(t=>`<line x1="${t.x}" y1="8" x2="${t.x}" y2="${L.height+6}" class="at-grid"/><text x="${t.x}" y="${L.height+22}" text-anchor="middle" class="at-gridlabel">${t.year}</text>`).join('')}
          ${L.bars.map(b=>{
            const y=b.y,cls='at-bar at-bar-'+esc(b.kind),d=b.date;
            const shape=d.kind==='circa'?`<rect x="${b.x0}" y="${y}" width="${(b.x1-b.x0).toFixed(1)}" height="12" rx="6" class="${cls} at-fuzzy"/>`:
              d.open?`<line x1="${d.open==='lo'?b.x1:b.x0}" y1="${y+6}" x2="${d.open==='lo'?b.x0:b.x1}" y2="${y+6}" class="${cls} at-open" marker-end="url(#at-arrow)"/>`:
              `<rect x="${b.x0}" y="${y}" width="${(b.x1-b.x0).toFixed(1)}" height="12" rx="3" class="${cls}"/>`;
            return `<g><title>${esc(b.label)} · ${esc(d.label)} · ${esc(b.src)}</title>${shape}${d.uncertain?`<text x="${b.x1+3}" y="${y+11}" class="at-q">?</text>`:''}<text x="${b.x0}" y="${y-3}" class="at-barlabel">${esc(b.label.length>38?b.label.slice(0,37)+'…':b.label)}</text></g>`;
          }).join('')}</svg>`;
      }
      async function render(){
        const all=await items(),L=P.layout(all.map(i=>({...i,y:0})),{width:900,row:34});
        const undated=all.filter(i=>!i.date);
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Frise</h2><div class="at-row">
            <label class="at-check"><input type="checkbox" id="at-wprov" ${withProv?'checked':''}> Chaînes de provenance</label>
            <label class="at-check"><input type="checkbox" id="at-wfonds" ${withFonds?'checked':''}> Dates des fiches</label></div></div>
          ${L.bars.length?`<div class="at-frise-wrap">${svg(L)}</div>`:K.empty('Aucun jalon daté pour le moment.')}
          <ul class="at-legend"><li><i class="at-lg-exact"></i>Date précise ou intervalle</li><li><i class="at-lg-fuzzy"></i>Date approximative (± 10 ans)</li><li><i class="at-lg-open"></i>Avant ou après une date</li><li><b>?</b> Date douteuse</li></ul></section>
          <section class="at-panel"><h2>Jalons</h2>${all.length?`<ol class="at-review">${[...all].sort(P.byDate).map(i=>`<li><strong dir="auto">${esc(i.label)}</strong> ${K.chip(label(KINDS,i.kind)||i.kind,'')} <small>${esc(i.date?i.date.label+' · '+(i.date.lo===i.date.hi?i.date.lo:i.date.lo+'–'+i.date.hi):'date illisible : '+i.when)} · ${esc(i.src)}</small>${i.own?' '+K.btn('del','Retirer',{value:i.id}):''}</li>`).join('')}</ol>`:''}
          ${undated.length?`<p class="at-warn">${K.plural(undated.length,'jalon sans date lisible','jalons sans date lisible')}.</p>`:''}</section>
          <form class="at-panel" id="at-mile"><h2>Ajouter un jalon</h2>
            <div class="at-cols">${K.field('label','Désignation',{max:200})}${K.select('kind','Nature',KINDS,'edition')}</div>
            <div class="at-cols">${K.field('when','Date',{max:80,hint:'1907 · vers 1907 · 1907 ? · 1900/1910 · avant 1900 · XIXe siècle · 1325 H'})}${K.field('ref','Référence',{max:300})}</div>
            <div class="at-row">${K.btn('add','Ajouter à la frise',{primary:true})}<span id="at-when-out" class="at-sub" role="status"></span></div></form>
          <div class="at-row">${K.btn('html','Exporter la frise (HTML)')}${K.btn('csv','Exporter les jalons (CSV)')}</div>`;
        ctx.$('#at-wprov').addEventListener('change',e=>{withProv=e.target.checked;render()});
        ctx.$('#at-wfonds').addEventListener('change',e=>{withFonds=e.target.checked;render()});
        const when=ctx.$('#at-mile input[name="when"]'),out=ctx.$('#at-when-out');
        when.addEventListener('input',()=>{if(!when.value.trim()){out.textContent='';return}try{const d=P.parseDate(when.value);out.textContent='Lu : '+d.label+' ('+(d.lo===d.hi?d.lo:d.lo+'–'+d.hi)+')'}catch(e){out.textContent=e.message}});
      }
      ctx.on('add',async()=>{
        const f=ctx.form('#at-mile');
        const lab=K.text(f.label,200,{required:true,label:'La désignation'});
        P.parseDate(K.text(f.when,80,{required:true,label:'La date'}));
        await S.save('frise',{label:lab,kind:f.kind,when:K.text(f.when,80),ref:K.text(f.ref,300)},{title:lab});
        ctx.say('Jalon ajouté.');await render();
      });
      ctx.on('del',async id=>{await S.remove('frise',id);await render()});
      ctx.on('csv',async()=>{const all=await items();await K.save('frise','csv',K.csv([['Jalon','Nature','Date saisie','Lecture','Début','Fin','Source'],...all.map(i=>[i.label,label(KINDS,i.kind),i.when,i.date?.label||'illisible',i.date?.lo??'',i.date?.hi??'',i.src])]));ctx.say('Jalons exportés.')});
      ctx.on('html',async()=>{
        const all=await items(),L=P.layout(all.map(i=>({...i})),{width:900,row:34});
        if(!L.bars.length)throw Error('Aucun jalon daté.');
        const css='body{font:15px/1.5 Georgia,serif;margin:24px;color:#213d34;background:#fffdf7}svg{width:100%;height:auto}.at-grid{stroke:#d6d9cd}.at-gridlabel,.at-barlabel{font:11px sans-serif;fill:#52665e}.at-bar{fill:#155b47}.at-bar-copie{fill:#8a5f22}.at-bar-enregistrement{fill:#2c4f70}.at-fuzzy{fill-opacity:.45}.at-open{stroke:#155b47;stroke-width:3;stroke-dasharray:5 4}.at-arrowhead{fill:#155b47}.at-q{font:bold 13px sans-serif;fill:#8b2a1f}li{margin:4px 0}';
        const html=`<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>Frise des éditions</title><style>${css}</style><h1>Frise des éditions</h1>${svg(L)}<ol>${[...all].sort(P.byDate).map(i=>`<li>${esc(i.label)} · ${esc(i.date?i.date.label:'date illisible')} · ${esc(i.src)}</li>`).join('')}</ol><p>Export TURÂTH. Les datations incertaines sont représentées comme telles.</p></html>`;
        await K.save('frise-des-editions','html',html);ctx.say('Frise exportée.');
      });
      await render();
    }
  });

  // 79 · Documentary donations.
  Ateliers.tool({key:'dons',group:'provenance',no:[79],glyph:'✉',title:'Dons documentaires',
    summary:'Établir un reçu numéroté avec inventaire des pièces, usages consentis, empreintes des fichiers et procédure de retrait.',
    words:'don dépôt reçu inventaire consentement retrait archive famille',
    intro:'Inventorie les pièces confiées, coche les usages consentis et remets le reçu au déposant. Un retrait se consigne sans effacer l’historique.',
    limits:'Le reçu n’est pas un contrat. Les fichiers joints ne sont pas copiés : seule leur empreinte SHA-256 figure à l’inventaire. Les coordonnées du déposant restent sur cet appareil.',
    async mount(ctx){
      let cur=null,rows=1;
      const TYPES=[['manuscrit','Manuscrit'],['imprime','Imprimé'],['audio','Enregistrement audio'],['video','Vidéo'],['photo','Photographie'],['fichier','Fichier numérique'],['objet','Objet']];
      const files=new Map();
      const itemRow=i=>`<fieldset class="at-wit" data-item="${i}"><legend>Pièce ${i+1}</legend><div class="at-cols">${K.field('label'+i,'Désignation',{max:300})}${K.select('type'+i,'Type',TYPES,'manuscrit')}</div>
        <div class="at-cols">${K.field('qty'+i,'Quantité',{type:'number',value:'1',max:6,attrs:'min="1"'})}${K.field('state'+i,'État',{max:200})}</div>${K.filePick('file'+i,'Joindre le fichier pour son empreinte (facultatif)')}<small id="at-fsum${i}"></small></fieldset>`;
      async function list(){
        const all=await S.list('don');
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>Reçus</h2>${K.btn('new','Nouveau don',{primary:true})}</div>
          ${all.length?all.map(r=>`<article class="at-item"><div><strong dir="auto">${esc(r.data.number)} · ${esc(r.data.donor)}</strong><small>${esc(r.data.date)} · ${K.plural(r.data.items.length,'pièce')} · ${r.data.uses.length?K.plural(r.data.uses.length,'usage consenti','usages consentis'):'conservation seule'}</small></div><div class="at-row">${K.chip(r.data.status==='actif'?'Actif':r.data.status==='partiel'?'Retrait partiel':'Retiré',r.data.status==='actif'?'added':'warn')}${K.btn('open','Ouvrir',{value:r.id})}</div></article>`).join(''):K.empty('Aucun don enregistré.')}</section>`;
      }
      function editor(){
        files.clear();rows=1;
        ctx.body().innerHTML=`<form class="at-panel" id="at-don"><div class="at-row"><h2>Nouveau don</h2>${K.btn('list','Reçus')}</div>
          <div class="at-cols">${K.field('donor','Déposant',{max:200})}${K.field('contact','Contact (reste sur l’appareil)',{max:300})}</div>
          <div class="at-cols">${K.field('receiver','Reçu par (personne ou institution)',{max:200})}${K.field('date','Date',{type:'date',value:today()})}</div>
          <div id="at-items">${itemRow(0)}</div>${K.btn('additem','Ajouter une pièce')}
          ${checks('uses',P.USES,['consultation'])}
          <div class="at-cols">${K.field('embargo','Embargo jusqu’au (facultatif)',{type:'date'})}${K.field('restrictions','Restrictions',{max:2000})}</div>
          ${K.area('withdrawal','Procédure de retrait',{value:P.donation({donor:'x',receiver:'x',items:[{label:'x'}]}).withdrawal,rows:3,max:2000})}
          ${K.btn('create','Établir le reçu',{primary:true})}</form>`;
      }
      async function show(){
        const d=cur.data,text=P.receiptText(d),hash=await K.sha256(text);
        ctx.body().innerHTML=`<section class="at-panel"><div class="at-row"><h2>${esc(d.number)}</h2>${K.btn('list','Reçus')}</div>
          ${K.chip(d.status==='actif'?'Actif':d.status==='partiel'?'Retrait partiel':'Retiré',d.status==='actif'?'added':'warn')}
          <pre class="at-receipt" dir="auto">${esc(text)}</pre><p class="at-sub">Empreinte du reçu (SHA-256) : <span class="at-mono">${hash}</span></p>
          <div class="at-row">${K.btn('html','Exporter le reçu imprimable (HTML)',{primary:true})}${K.btn('txt','Exporter (texte)')}${K.btn('json','Exporter (JSON)')}</div></section>
          ${d.status!=='retire'?`<form class="at-panel" id="at-wd"><h2>Consigner un retrait</h2>
            <fieldset class="at-checks"><legend>Pièces retirées</legend><label class="at-check"><input type="checkbox" name="all" value="tout"> Toutes les pièces</label>${d.items.map((it,n)=>`<label class="at-check"><input type="checkbox" name="scope" value="${n+1}"> ${n+1}. <span dir="auto">${esc(it.label)}</span></label>`).join('')}</fieldset>
            <div class="at-cols">${K.field('date','Date',{type:'date',value:today()})}${K.field('who','Consigné par',{max:200})}</div>
            ${K.field('reason','Motif ou forme de la demande',{max:1000})}
            ${K.btn('withdraw','Consigner le retrait')}</form>`:''}`;
      }
      ctx.on('new',editor);
      ctx.on('list',list);
      ctx.on('additem',()=>{if(rows>=200)return ctx.say('200 lignes au plus par reçu.');ctx.$('#at-items').insertAdjacentHTML('beforeend',itemRow(rows));rows++});
      for(let i=0;i<200;i++)ctx.file('file'+i,async file=>{
        if(file.size>512*1024*1024)throw Error('Fichier supérieur à 512 Mio : calcule l’empreinte sur l’ordinateur du fonds.');
        const sum=await K.sha256(await file.arrayBuffer());
        files.set(i,{name:file.name,size:file.size,sha256:sum});
        const o=ctx.$('#at-fsum'+i);if(o)o.textContent=file.name+' · SHA-256 '+sum.slice(0,16)+'…';
      });
      ctx.on('create',async()=>{
        const f=ctx.form('#at-don');
        const items=[];for(let i=0;i<rows;i++)items.push({label:f['label'+i],type:f['type'+i],qty:f['qty'+i],state:f['state'+i],file:files.get(i)||null});
        const d=P.donation({...f,items,uses:checked(ctx,'#at-don','uses')});
        const rnd=Array.from(crypto.getRandomValues(new Uint8Array(2)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
        d.number='DON-'+d.date.replace(/-/g,'')+'-'+rnd;
        cur=await S.save('don',d,{title:d.number});
        await show();ctx.say('Reçu '+d.number+' établi.');
      });
      ctx.on('open',async id=>{cur=await S.get('don',id);await show()});
      ctx.on('withdraw',async()=>{
        const f=ctx.form('#at-wd');
        const scope=ctx.$('#at-wd input[name="all"]').checked?'tout':checked(ctx,'#at-wd','scope');
        cur=await S.save('don',P.withdraw(cur.data,{date:f.date,scope,reason:f.reason,who:f.who}),{id:cur.id,rev:cur.rev,title:cur.title});
        await show();ctx.say('Retrait consigné. Les usages concernés doivent cesser.');
      });
      ctx.on('txt',async()=>{await K.save(cur.data.number,'txt',P.receiptText(cur.data));ctx.say('Reçu exporté.')});
      ctx.on('json',async()=>{const t=P.receiptText(cur.data);await K.save(cur.data.number,'json',JSON.stringify({schema:'turath-don-1',...cur.data,contact:undefined,receiptSha256:await K.sha256(t)},null,1));ctx.say('Reçu exporté sans les coordonnées.')});
      ctx.on('html',async()=>{
        const d=cur.data,t=P.receiptText(d),hash=await K.sha256(t);
        const css='body{font:15px/1.55 Georgia,serif;max-width:760px;margin:32px auto;padding:0 18px;color:#1f3029}h1{font-size:24px;border-bottom:2px solid #155b47;padding-bottom:8px}pre{white-space:pre-wrap;font:14px/1.6 ui-monospace,monospace;background:#f7f4ea;padding:16px;border-radius:8px}.sig{display:flex;gap:40px;margin-top:48px}.sig div{flex:1;border-top:1px solid #555;padding-top:6px}@media print{pre{background:none}}';
        const html=`<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>${esc(d.number)}</title><style>${css}</style><h1>Reçu de don documentaire · ${esc(d.number)}</h1><pre>${esc(t)}</pre><p>Empreinte SHA-256 du reçu : <code>${hash}</code></p><div class="sig"><div>Le déposant</div><div>Pour le fonds</div></div></html>`;
        await K.save(d.number,'html',html);ctx.say('Reçu imprimable exporté.');
      });
      await list();
    }
  });
})();
