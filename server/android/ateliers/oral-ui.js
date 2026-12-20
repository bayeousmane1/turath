/* Oral archives: field library, multilingual lesson with each person's consent and selective withdrawal,
   chapters over long sessions and reversible listening treatments. The recording is stored once and never
   rewritten; segments, chapters and treatments are times and parameters laid over it. */
(()=>{
  'use strict';
  const K=AtKit,O=Oral,S=AtStore,esc=K.esc;
  Object.assign(K.KINDS,{intervenant:'Intervenants',enregistrement:'Enregistrements de terrain',pret:'Matériel prêté'});
  Object.assign(K.FIELDS,{segments:'Segments',chapters:'Chapitres',start:'Début',speaker:'Intervenant',lang:'Langue',code:'Cote',collector:'Collecte',
    participants:'Participants',restrictions:'Restrictions',consents:'Consentements',alias:'Pseudonyme',languages:'Langues',summary:'Résumé',checked:'Vérifié',
    treatments:'Traitements',equipment:'Matériel',embargo:'Fin de restriction',due:'Retour prévu',item:'Matériel',owner:'À rendre à',returned:'Rendu le'});
  const checked=(ctx,sel,name)=>ctx.$$(`${sel} input[name="${name}"]:checked`).map(i=>i.value);
  const CHIP={accorde:'added',restreint:'variant',retire:'warn',attente:'moved'};
  const consentChip=p=>{const c=O.consentOf(p);return K.chip(O.STATUS[c.status],CHIP[c.status])};
  const scopesText=c=>c.status==='attente'?'écoute de travail seulement':c.scopes?.length?c.scopes.map(s=>O.SCOPES.find(x=>x[0]===s)[1].toLowerCase()).join(', '):'aucun usage';
  const mb=n=>(n/1048576).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Mio';
  const boxes=(name,options,chosen=[])=>options.map(([v,t])=>`<label class="at-check"><input type="checkbox" name="${esc(name)}" value="${esc(v)}" ${chosen.includes(v)?'checked':''}> <span dir="auto">${esc(t)}</span></label>`).join('');
  const AUDIO='audio/*,.wav,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm';
  // A refresh must never wipe what is being typed in another form of the page.
  function snapshot(ctx,sel){const f=ctx.$(sel);return f?[...f.querySelectorAll('input,select,textarea')].filter(e=>e.name&&e.type!=='file').map(e=>[e.name,e.value,e.type==='checkbox'||e.type==='radio'?e.checked:null]):null}
  function restore(ctx,sel,snap){
    const f=ctx.$(sel);if(!f||!snap)return;
    for(const [name,value,on] of snap)for(const e of f.querySelectorAll('[name="'+name+'"]')){
      if(on===null){if(e.type!=='checkbox'&&e.type!=='radio')e.value=value}else if(e.value===value)e.checked=on;
    }
  }
  async function peopleOf(){const list=await S.list('intervenant');return {list,map:new Map(list.map(r=>[r.id,r.data]))}}
  const today=()=>new Date().toISOString().slice(0,10);
  // Use refused by the recording's own restrictions, whatever the consents say.
  function refused(rec,scope){
    const r=rec.restrictions||{};
    if(scope!=='ecoute'&&r.embargo&&r.embargo>today())return 'Enregistrement fermé jusqu’au '+r.embargo+' : seule l’écoute de travail est possible.';
    if(scope==='publication'&&(r.noPublication||r.community))return r.noPublication?'Cet enregistrement ne doit jamais être publié.':'Cet enregistrement est réservé à la communauté d’origine.';
    return '';
  }
  function restrictionChips(rec){
    const r=rec.restrictions||{},out=[];
    if(r.embargo&&r.embargo>today())out.push(K.chip('Fermé jusqu’au '+r.embargo,'warn'));
    if(r.community)out.push(K.chip('Communauté d’origine','variant'));
    if(r.noPublication)out.push(K.chip('Jamais publié','variant'));
    return out.join(' ');
  }
  async function probe(blob){
    const el=document.createElement('audio'),url=URL.createObjectURL(blob);
    try{
      return await new Promise((ok,no)=>{
        const fail=()=>{clearTimeout(timer);no(Error('Ce fichier audio ne peut pas être lu ici. Essaie WAV, MP3 ou M4A.'))};
        const timer=setTimeout(fail,20000);
        el.onloadedmetadata=()=>{clearTimeout(timer);Number.isFinite(el.duration)&&el.duration>0?ok(Math.round(el.duration*1000)/1000):fail()};
        el.onerror=fail;el.preload='metadata';el.src=url;
      });
    }finally{el.onerror=null;el.removeAttribute('src');el.load();URL.revokeObjectURL(url)}
  }
  async function choose(ctx,tool){
    const recs=(await S.list('enregistrement')).filter(r=>r.data.file);
    ctx.body().innerHTML=`<section class="at-panel"><h2>Choisir un enregistrement</h2>${recs.length?`<ol class="at-review">${recs.map(r=>`<li><a href="#ateliers/${tool}.${esc(r.id)}"><strong dir="auto">${esc(r.data.code)} · ${esc(r.data.title)}</strong></a>
      <small dir="auto">${esc([r.data.date,r.data.duration?O.clock(r.data.duration):'',K.plural((r.data.segments||[]).length,'segment'),K.plural((r.data.chapters||[]).length,'chapitre')].filter(Boolean).join(' · '))}</small></li>`).join('')}</ol>`
      :K.empty('Aucun enregistrement avec son fichier audio. Ajoute-le dans la <a href="#ateliers/terrain">bibliothèque de terrain</a>.')}</section>`;
  }
  async function load(ctx){const rec=await S.get('enregistrement',ctx.rec);if(!rec)throw Error('Enregistrement introuvable.');return rec}
  // One persistent player per page. Withdrawn voices are skipped however the position changes.
  async function mountPlayer(ctx,rec,masks){
    const box=ctx.$('#at-player');
    const got=rec.data.file?await S.getMedia(rec.data.file.id):null;
    if(!got){box.innerHTML=K.empty('Fichier audio absent de cet appareil. Associe-le depuis la <a href="#ateliers/terrain">bibliothèque de terrain</a>.');return null}
    const url=URL.createObjectURL(got.blob);
    box.innerHTML=`<audio id="at-audio" controls preload="metadata"></audio>
      <div class="at-row at-transport">${K.btn('back','− 5 s')}${K.btn('fwd','+ 5 s')}<output id="at-now">0:00.000</output><span class="at-sub" id="at-mask-note" role="status"></span></div>`;
    const el=box.querySelector('#at-audio'),now=box.querySelector('#at-now'),note=box.querySelector('#at-mask-note');
    el.src=url;
    let timer=0,stop=null;
    function guard(){
      clearTimeout(timer);
      const t=el.currentTime,ranges=masks(),to=O.skip(t,ranges);
      now.value=O.clock(t,{ms:true});
      if(to!==null){note.textContent='Passage masqué : intervention retirée.';el.currentTime=Math.min(to,el.duration||to);return}
      if(stop!==null&&t>=stop-0.02){stop=null;el.pause();return}
      if(el.paused)return;
      const next=Math.min(...ranges.filter(r=>r.start>t).map(r=>r.start),stop??Infinity);
      if(Number.isFinite(next))timer=setTimeout(guard,Math.max(5,(next-t)*1000/(el.playbackRate||1)-12));
    }
    for(const ev of ['seeking','seeked','play','playing','timeupdate','ratechange'])el.addEventListener(ev,guard);
    el.addEventListener('pause',()=>clearTimeout(timer));
    const free=()=>setTimeout(()=>{if(!ctx.alive()){el.pause();URL.revokeObjectURL(url);window.removeEventListener('hashchange',free)}},300);
    window.addEventListener('hashchange',free);
    ctx.on('back',()=>{stop=null;el.currentTime=Math.max(0,el.currentTime-5)});
    ctx.on('fwd',()=>{stop=null;el.currentTime=Math.min(el.duration||0,el.currentTime+5)});
    return {el,blob:got.blob,
      play(start,end){stop=end;el.currentTime=start;return el.play().catch(()=>ctx.say('Appuie sur lecture pour démarrer le son.'))},
      time:()=>Math.round(el.currentTime*1000)/1000,
      refresh:guard};
  }
  const frame=(ctx,rec,extra='')=>{
    // Only the compact player stays on screen while scrolling, so the forms below remain readable.
    ctx.body().innerHTML=`<section class="at-panel at-rec-head"><div class="at-row"><h2 dir="auto">${esc(rec.data.code)} · ${esc(rec.data.title)}</h2>${restrictionChips(rec.data)}</div>
      <p class="at-sub">${esc([rec.data.date,rec.data.duration?O.clock(rec.data.duration):'',rec.data.languages.map(O.langLabel).join(', ')].filter(Boolean).join(' · '))}${extra}</p></section>
      <section class="at-panel at-player-panel" aria-label="Lecteur"><div id="at-player"></div></section><div id="at-main"></div>`;
    return ctx.$('#at-main');
  };

  // 68 · Field library.
  const LOAN={'en-retard':['En retard','warn'],bientot:['À rendre bientôt','moved'],'en-cours':['Emprunté',''],rendu:['Rendu','added']};
  Ateliers.tool({key:'terrain',group:'oral',no:[68],glyph:'◉',title:'Bibliothèque de terrain',
    summary:'Inventorier hors connexion les enregistrements collectés, le consentement de chaque personne, les restrictions et le matériel à rendre.',
    words:'terrain collecte enregistrement inventaire consentement restriction embargo matériel prêt cote',
    intro:'Chaque enregistrement reçoit une cote, ses participants, ses langues et ses restrictions. Le fichier audio est conservé une seule fois sur cet appareil, avec une empreinte qui permet d’en vérifier l’intégrité.',
    limits:'L’inventaire ne remplace pas le formulaire de consentement lui-même : garde l’original papier ou l’enregistrement de l’accord. Les contacts restent sur cet appareil et ne figurent dans aucun export. Les fichiers très longs occupent beaucoup d’espace : vérifie l’espace libre avant la collecte.',
    async mount(ctx){
      let edit=null,editPerson=null,preset=null,pending=null,busy='';
      const progress=t=>{busy=t;const p=ctx.$('#at-field-progress');if(p)p.textContent=t};
      const FORMS=['#at-field','#at-person-form','#at-loan-form'];
      // `fresh` names the forms that must show their new state; every other form keeps what was typed.
      async function render(fresh=[]){
        const kept=FORMS.filter(f=>!fresh.includes(f)).map(f=>[f,snapshot(ctx,f)]);
        await paint();
        for(const [f,snap] of kept)restore(ctx,f,snap);
      }
      async function paint(){
        const [recs,{list:ppl,map},loans,places]=await Promise.all([S.list('enregistrement'),peopleOf(),S.list('pret'),S.list('lieu')]);
        const now=new Date(),st=new Map(recs.map(r=>[r.id,O.fieldStatus(r.data,map,now)]));
        const open=loans.filter(l=>!l.data.returned),late=open.filter(l=>O.loanState(l.data,now)==='en-retard');
        const todo=recs.filter(r=>['incomplet','aucun'].includes(st.get(r.id).consent)).length,gone=recs.filter(r=>st.get(r.id).consent==='retrait').length;
        const d=edit?.data||{},pd=editPerson?.data||{};
        const placeName=r=>{const p=places.find(x=>x.id===r.place);return p?(p.data.sensitive?p.data.name+' (sensible)':p.data.name):r.placeText||''};
        const chips=r=>{const s=st.get(r.id);return [
          s.consent==='complet'?K.chip('Consentements recueillis','added'):s.consent==='retrait'?K.chip(K.plural(s.withdrawn,'retrait'),'warn'):s.consent==='aucun'?K.chip('Aucun participant','moved'):K.chip(K.plural(s.missing,'accord en attente','accords en attente'),'moved'),
          restrictionChips(r.data),r.data.file?'':K.chip('Fichier à associer','moved')].join(' ')};
        ctx.body().innerHTML=`<section class="at-panel"><h2>État de la collecte</h2><p>
            ${K.chip(K.plural(recs.length,'enregistrement'),'')} ${K.chip(K.plural(todo,'consentement à compléter','consentements à compléter'),todo?'moved':'added')}
            ${gone?K.chip(K.plural(gone,'enregistrement avec retrait','enregistrements avec retrait'),'warn'):''}
            ${K.chip(K.plural(open.length,'matériel à rendre','matériels à rendre')+(late.length?' · '+late.length+' en retard':''),late.length?'warn':open.length?'moved':'added')}</p></section>
          <section class="at-panel" id="at-inventory"><div class="at-row"><h2>Inventaire</h2>${K.btn('new','Nouvel enregistrement')}</div>
            ${recs.length?recs.map(r=>{const s=st.get(r.id);return `<article class="at-item" data-rec="${esc(r.id)}"><div><strong dir="auto">${esc(r.data.code)} · ${esc(r.data.title)}</strong>
              <small dir="auto">${esc([r.data.date,placeName(r.data),r.data.languages.map(O.langLabel).join(', '),r.data.duration?O.clock(r.data.duration):''].filter(Boolean).join(' · '))}</small>
              <small>${K.plural(r.data.participants.length,'participant')} · ${K.plural(s.segments,'segment')} · ${K.plural(s.chapters,'chapitre')}${r.data.file?' · '+esc(mb(r.data.file.size))+' · empreinte '+esc(r.data.file.digest.slice(0,8)):''}</small>
              <div>${chips(r)}</div></div>
              <div class="at-row">${r.data.file?K.btn('go','Segmenter',{value:'lecon.'+r.id})+K.btn('go','Chapitres',{value:'chapitres.'+r.id})+K.btn('go','Écoute',{value:'ecoute.'+r.id})
                :`<label class="at-file">Associer le fichier audio<input type="file" data-at-file="media" data-rec="${esc(r.id)}" accept="${AUDIO}"></label>`}${K.btn('edit','Modifier',{value:r.id})}</div></article>`}).join(''):K.empty('Aucun enregistrement inventorié.')}
            ${recs.length?`<div class="at-row">${K.btn('csv','Exporter l’inventaire (CSV)')}${K.btn('json','Exporter l’inventaire (JSON)')}</div>`:''}</section>
          <form class="at-panel" id="at-field"><h2>${edit?'Modifier l’enregistrement':'Nouvel enregistrement'}</h2>
            <div class="at-cols">${K.field('code','Cote',{value:d.code||O.nextCode(recs.map(r=>r.data.code),now.getFullYear()),max:40})}${K.field('date','Date de collecte',{value:d.date||today(),type:'date',max:10})}</div>
            ${K.field('title','Titre',{value:d.title||'',max:200})}
            <div class="at-cols">${K.select('place','Lieu de l’atlas',[['','— Aucun —'],...places.map(p=>[p.id,p.data.name+(p.data.sensitive?' (sensible)':'')])],d.place||'')}${K.field('placeText','Lieu, s’il n’est pas dans l’atlas',{value:d.placeText||'',max:160})}</div>
            <div class="at-cols">${K.field('collector','Collecte par',{value:d.collector||'',max:120})}${K.field('equipment','Matériel utilisé',{value:d.equipment||'',max:200})}</div>
            <fieldset class="at-checks"><legend>Langues parlées</legend>${boxes('languages',O.LANGS,d.languages||[])}</fieldset>
            <fieldset class="at-checks"><legend>Participants</legend>${ppl.length?boxes('participants',ppl.map(p=>[p.id,p.data.name]),d.participants||[]):K.empty('Ajoute d’abord les intervenants plus bas.')}</fieldset>
            <fieldset class="at-checks"><legend>Restrictions</legend>
              ${K.field('embargo','Fermé jusqu’au (facultatif)',{value:d.restrictions?.embargo||'',type:'date',max:10})}
              <label class="at-check"><input type="checkbox" name="community" ${d.restrictions?.community?'checked':''}> Réservé à la communauté d’origine</label>
              <label class="at-check"><input type="checkbox" name="noPublication" ${d.restrictions?.noPublication?'checked':''}> Jamais de publication ouverte</label>
              ${K.field('restrictNote','Précision sur les restrictions',{value:d.restrictions?.note||'',max:400})}</fieldset>
            ${K.area('notes','Notes de terrain',{value:d.notes||'',rows:3,max:2000})}
            ${edit?.data.file?`<p class="at-sub">Fichier : ${esc(edit.data.file.name)} · ${esc(mb(edit.data.file.size))} · empreinte ${esc(edit.data.file.digest.slice(0,16))}…</p>`
              :`<label class="at-file"><span id="at-pick-name">${pending?'Fichier choisi : '+esc(pending.name)+' · '+esc(mb(pending.size)):'Fichier audio (facultatif)'}</span><input type="file" data-at-file="pick" accept="${AUDIO}"></label>`}
            <div class="at-row">${K.btn('save','Enregistrer',{primary:true})}${edit?K.btn('cancel','Annuler'):''}<span class="at-sub" id="at-field-progress" role="status">${esc(busy)}</span></div></form>
          <section class="at-panel" id="at-people"><h2>Intervenants et consentements</h2>
            ${ppl.length?`<ol class="at-review">${ppl.map(p=>{const c=O.consentOf(p.data);return `<li><strong dir="auto">${esc(p.data.name)}</strong>${p.data.alias?` <small dir="auto">pseudonyme « ${esc(p.data.alias)} »</small>`:''} ${consentChip(p.data)}
              <small>${esc(scopesText(c))}${c.at?' · '+esc(K.day(c.at)):''} · ${K.plural(p.data.consents.length,'décision')} · ${K.plural(recs.filter(r=>r.data.participants.includes(p.id)).length,'enregistrement')}</small> ${K.btn('person','Modifier',{value:p.id})}</li>`}).join('')}</ol>`:K.empty('Aucun intervenant.')}
            <form id="at-person-form"><h3>${editPerson?'Modifier : '+esc(pd.name):'Nouvel intervenant'}</h3>
              <div class="at-cols">${K.field('name','Nom ou désignation',{value:pd.name||'',max:120})}${K.field('alias','Pseudonyme pour les partages',{value:pd.alias||'',max:80,hint:'Remplace le nom dans tout document partagé.'})}</div>
              <fieldset class="at-checks"><legend>Rôles</legend>${boxes('roles',O.ROLES,pd.roles||[])}</fieldset>
              <fieldset class="at-checks"><legend>Langues</legend>${boxes('plang',O.LANGS,pd.languages||[])}</fieldset>
              ${K.field('contact','Contact (reste sur cet appareil)',{value:pd.contact||'',max:200})}
              <fieldset class="at-checks"><legend>${editPerson?'Nouvelle décision de consentement (facultatif)':'Consentement'}</legend>
                ${K.select('status','État',[['',editPerson?'— Inchangé —':'— En attente —'],...Object.entries(O.STATUS).filter(([k])=>k!=='attente')],preset?.status||'')}
                <div>${boxes('scopes',O.SCOPES,preset?.scopes||[])}</div>
                ${K.select('form','Recueilli par',[['','—'],...O.FORMS],'')}
                <div class="at-cols">${K.field('witness','Témoin',{max:120})}${K.field('reason','Motif (obligatoire pour un retrait)',{max:600})}</div></fieldset>
              ${editPerson&&pd.consents.length?`<details><summary>Historique des décisions</summary><ol class="at-review">${pd.consents.map(c=>`<li>${esc(K.day(c.at))} · ${esc(O.STATUS[c.status])} · ${esc(scopesText(c))}<small dir="auto">${esc([c.form?O.FORMS.find(f=>f[0]===c.form)?.[1]:'',c.witness?'témoin : '+c.witness:'',c.reason].filter(Boolean).join(' · '))}</small></li>`).join('')}</ol></details>`:''}
              <div class="at-row">${K.btn('save-person','Enregistrer l’intervenant',{primary:true})}${editPerson?K.btn('cancel-person','Annuler'):''}</div></form></section>
          <section class="at-panel" id="at-loans"><h2>Matériel à rendre</h2>
            ${loans.length?`<ol class="at-review">${[...loans].sort((a,b)=>Number(!!a.data.returned)-Number(!!b.data.returned)||a.data.due.localeCompare(b.data.due)).map(l=>{const s=O.loanState(l.data,now);return `<li class="${s==='en-retard'?'at-bad':''}"><strong dir="auto">${esc(l.data.item)}</strong> ${K.chip(LOAN[s][0],LOAN[s][1])}
              <small dir="auto">à rendre à ${esc(l.data.owner)} · ${l.data.returned?'rendu le '+esc(l.data.returned):'avant le '+esc(l.data.due)}${l.data.note?' · '+esc(l.data.note):''}</small> ${l.data.returned?'':K.btn('returned','Marquer rendu',{value:l.id})}</li>`}).join('')}</ol>`:K.empty('Aucun matériel emprunté.')}
            <form id="at-loan-form"><div class="at-cols">${K.field('item','Matériel',{max:160})}${K.field('owner','À rendre à',{max:120})}</div>
              <div class="at-cols">${K.field('out','Emprunté le',{type:'date',max:10,value:today()})}${K.field('due','À rendre avant le',{type:'date',max:10})}</div>
              ${K.field('note','Note',{max:300})}${K.btn('save-loan','Ajouter le matériel')}</form></section>`;
      }
      async function attach(recId,file){
        if(!/^audio\//.test(file.type)&&!/\.(wav|mp3|m4a|aac|ogg|oga|opus|flac|webm)$/i.test(file.name))throw Error('Choisis un fichier audio.');
        progress('Lecture de la durée…');
        const duration=await probe(file);
        let est=null;try{est=await navigator.storage?.estimate?.()}catch{}
        if(est?.quota&&est.quota-est.usage<file.size*1.1)throw Error('Espace insuffisant pour ce fichier ('+mb(file.size)+').');
        const id='son-'+recId;
        const meta=await S.putMedia(id,file,{name:file.name,tick:(a,b)=>progress('Empreinte : '+mb(a)+' sur '+mb(b)+'…')});
        progress('');
        return {file:{id,name:file.name.slice(0,200),size:meta.size,type:meta.type,digest:meta.digest},duration};
      }
      ctx.file('pick',async f=>{pending=f;const n=ctx.$('#at-pick-name');if(n)n.textContent='Fichier choisi : '+f.name+' · '+mb(f.size);ctx.say('Fichier prêt : il sera conservé à l’enregistrement de la fiche.')});
      ctx.file('media',async(file,input)=>{
        const r=await S.get('enregistrement',input.dataset.rec);
        if(!r)throw Error('Enregistrement introuvable.');
        const add=await attach(r.id,file);
        await S.save('enregistrement',{...r.data,...add},{id:r.id,rev:r.rev,title:r.title});
        await render();ctx.say('Fichier associé : '+O.clock(add.duration)+', empreinte enregistrée.');
      });
      ctx.on('go',v=>ctx.go('#ateliers/'+v));
      ctx.on('new',async()=>{edit=null;pending=null;await render(['#at-field']);ctx.$('#at-field')?.scrollIntoView({block:'start'});ctx.$('#at-field input[name="title"]')?.focus()});
      ctx.on('edit',async id=>{edit=await S.get('enregistrement',id);pending=null;await render(['#at-field']);ctx.$('#at-field')?.scrollIntoView({block:'start'})});
      ctx.on('cancel',async()=>{edit=null;pending=null;await render(['#at-field'])});
      ctx.on('save',async()=>{
        const f=ctx.form('#at-field');
        const data=O.fieldItem({...f,languages:checked(ctx,'#at-field','languages'),participants:checked(ctx,'#at-field','participants')});
        if((await S.list('enregistrement')).some(r=>r.data.code===data.code&&r.id!==edit?.id))throw Error('Cette cote existe déjà.');
        const old=edit?.data||{},id=edit?.id||K.uid();
        const rec={...data,segments:old.segments||[],chapters:old.chapters||[],treatments:old.treatments||{versions:[],current:0},abx:old.abx||[],file:old.file||null,duration:old.duration??null};
        if(pending){Object.assign(rec,await attach(id,pending));pending=null}
        await S.save('enregistrement',rec,{id,rev:edit?.rev||0,title:data.code+' · '+data.title});
        edit=null;await render(['#at-field']);ctx.say('Enregistrement inventorié'+(rec.file?' avec son fichier audio.':'.'));
      });
      ctx.on('person',async id=>{editPerson=await S.get('intervenant',id);preset=null;await render(['#at-person-form']);ctx.$('#at-person-form')?.scrollIntoView({block:'start'})});
      ctx.on('cancel-person',async()=>{editPerson=null;preset=null;await render(['#at-person-form'])});
      ctx.on('save-person',async()=>{
        const f=ctx.form('#at-person-form');
        const data=O.person({...f,roles:checked(ctx,'#at-person-form','roles'),languages:checked(ctx,'#at-person-form','plang')},editPerson?.data);
        if(f.status)data.consents=[...data.consents,O.consentEntry({...f,scopes:checked(ctx,'#at-person-form','scopes')},{who:(await S.meta('device-name'))||''})];
        await S.save('intervenant',data,{id:editPerson?.id,rev:editPerson?.rev||0,title:data.name});
        editPerson=null;preset=null;await render(['#at-person-form']);ctx.say('Intervenant enregistré · consentement : '+O.STATUS[O.consentOf(data).status].toLowerCase()+'.');
      });
      ctx.on('save-loan',async()=>{
        const data=O.loan(ctx.form('#at-loan-form'));
        await S.save('pret',data,{title:data.item});await render(['#at-loan-form']);ctx.say('Matériel ajouté à rendre avant le '+data.due+'.');
      });
      ctx.on('returned',async id=>{const l=await S.get('pret',id);await S.save('pret',{...l.data,returned:today()},{id,rev:l.rev,title:l.title});await render();ctx.say('Matériel marqué rendu.')});
      // Shared inventories carry codes, dates and states; never contacts, and sensitive places stay masked.
      async function rows(){
        const [recs,{map},places]=await Promise.all([S.list('enregistrement'),peopleOf(),S.list('lieu')]);
        return recs.map(r=>{
          const s=O.fieldStatus(r.data,map),p=places.find(x=>x.id===r.data.place),pub=p?Prov.publicPlace(p.data):null;
          return {code:r.data.code,title:r.data.title,date:r.data.date,place:pub?[pub.name,pub.region,pub.country].filter(Boolean).join(', '):r.data.placeText,languages:r.data.languages.map(O.langLabel),
            participants:r.data.participants.length,consent:s.consent,restrictions:{embargo:r.data.restrictions.embargo,community:r.data.restrictions.community,noPublication:r.data.restrictions.noPublication},
            duration:r.data.duration,file:r.data.file?{size:r.data.file.size,sha256:r.data.file.digest,method:'SHA-256 des empreintes par tranches de 8 Mio'}:null,segments:s.segments,chapters:s.chapters};
        });
      }
      const CONSENT={complet:'recueillis',incomplet:'à compléter',retrait:'retrait',aucun:'aucun participant'};
      ctx.on('csv',async()=>{
        const list=await rows();
        await K.save('terrain-inventaire-'+today(),'csv',K.csv([['Cote','Titre','Date','Lieu','Langues','Participants','Consentements','Fermé jusqu’au','Communauté seulement','Jamais publié','Durée','Empreinte','Segments','Chapitres'],
          ...list.map(x=>[x.code,x.title,x.date,x.place,x.languages.join(' / '),x.participants,CONSENT[x.consent]||x.consent,x.restrictions.embargo||'',x.restrictions.community?'oui':'non',x.restrictions.noPublication?'oui':'non',x.duration?O.clock(x.duration):'',x.file?.sha256||'',x.segments,x.chapters])]));
        ctx.say(K.plural(list.length,'enregistrement exporté','enregistrements exportés')+', sans contacts.');
      });
      ctx.on('json',async()=>{const list=await rows();await K.save('terrain-inventaire-'+today(),'json',JSON.stringify({schema:'turath-terrain-1',created:new Date().toISOString(),items:list},null,1));ctx.say('Inventaire exporté, sans contacts.')});
      await render();
    }});

  // 63 and 70 · Multilingual lesson, consent of each participant and selective withdrawal.
  Ateliers.tool({key:'lecon',group:'oral',no:[63,70],glyph:'❝',title:'Leçon multilingue et consentements',
    summary:'Segmenter une leçon par langue et par intervenant, appliquer le consentement de chacun et retirer un témoignage sans toucher aux autres.',
    words:'segmentation langue intervenant consentement retrait témoignage transcription wolof arabe français pulaar webvtt',
    intro:'Chaque segment porte un intervenant et une langue. Le consentement de chaque personne décide de ce qui s’entend et de ce qui peut être partagé ; un retrait masque toutes ses interventions, à l’écoute comme dans les documents.',
    limits:'Le fichier d’origine n’est jamais modifié : un retrait masque les passages à l’écoute et dans les exports sans les effacer du fichier. Seuls les passages segmentés sont masqués : vérifie que toutes les interventions de la personne ont été repérées. Aucune reconnaissance automatique de la voix ni de la langue.',
    async mount(ctx){
      if(!ctx.rec)return choose(ctx,'lecon');
      let rec=await load(ctx),people=(await peopleOf()).map;
      let editing=null,keep={speaker:'',lang:''},filter={speaker:'',lang:''},decide=null,scope='communaute';
      const masks=()=>O.masks(rec.data.segments,people);
      const main=frame(ctx,rec);
      const pl=await mountPlayer(ctx,rec,masks);
      async function save(data,msg,fresh=[]){
        rec=await S.save('enregistrement',data,{id:rec.id,rev:rec.rev,title:rec.title});
        render(fresh);pl?.refresh();if(msg)ctx.say(msg);
      }
      const nameOf=id=>people.get(id)?.name||'Non attribué';
      // A segment being typed or a decision being written survives every other refresh of the page.
      function render(fresh=[]){
        const kept=['#at-seg','#at-decision'].filter(f=>!fresh.includes(f)).map(f=>[f,snapshot(ctx,f)]);
        paint();
        for(const [f,snap] of kept)restore(ctx,f,snap);
      }
      function paint(){
        const segs=[...rec.data.segments].sort((a,b)=>a.start-b.start),hidden=masks(),clash=O.overlaps(segs),cov=O.coverage(segs,people);
        const shown=segs.filter(s=>(!filter.speaker||s.speaker===filter.speaker)&&(!filter.lang||s.lang===filter.lang));
        const parts=rec.data.participants.filter(id=>people.has(id));
        const langs=[...new Set([...rec.data.languages,...O.LANGS.map(l=>l[0])])];
        const e=editing?segs.find(s=>s.id===editing):null;
        const masked=s=>!!s.speaker&&people.has(s.speaker)&&!O.allows(people.get(s.speaker),'ecoute');
        main.innerHTML=`<form class="at-panel" id="at-seg"><h2>${e?'Modifier le segment':'Nouveau segment'}</h2>
            <div class="at-cols"><div>${K.field('start','Début',{value:e?O.clock(e.start,{ms:true}):'',max:16,attrs:'inputmode="decimal" placeholder="0:00.000"'})}${K.btn('mark-start','Début = position de lecture')}</div>
              <div>${K.field('end','Fin',{value:e?O.clock(e.end,{ms:true}):'',max:16,attrs:'inputmode="decimal" placeholder="0:00.000"'})}${K.btn('mark-end','Fin = position de lecture')}</div></div>
            <div class="at-cols">${K.select('speaker','Intervenant',[['','Non attribué'],...parts.map(id=>[id,people.get(id).name])],e?e.speaker:keep.speaker)}${K.select('lang','Langue',langs.map(l=>[l,O.langLabel(l)]),e?e.lang:keep.lang||rec.data.languages[0]||'und')}</div>
            ${e&&masked(e)?'<p class="at-sub">Transcription masquée : intervention retirée.</p>':K.area('text','Transcription ou résumé (facultatif)',{value:e?e.text:'',rows:3,max:4000})}
            <div class="at-row">${K.btn('add',e?'Enregistrer le segment':'Ajouter le segment',{primary:true})}${e?K.btn('cancel','Annuler'):''}</div></form>
          <section class="at-panel" id="at-segs"><div class="at-row"><h2>Segments</h2><span class="at-sub">${K.plural(segs.length,'segment')} · ${O.clock(cov.covered)} repérées${hidden.length?' · '+K.plural(hidden.length,'passage masqué','passages masqués'):''}</span></div>
            <div class="at-cols" id="at-seg-filter">${K.select('fs','Intervenant',[['','Tous'],...[...new Set(segs.map(s=>s.speaker))].map(id=>[id,nameOf(id)])],filter.speaker)}${K.select('fl','Langue',[['','Toutes'],...[...new Set(segs.map(s=>s.lang))].map(l=>[l,O.langLabel(l)])],filter.lang)}</div>
            ${shown.length?`<ol class="at-review at-segs">${shown.map(s=>{
              const m=masked(s),mine=clash.filter(c=>c.a===s.id||c.b===s.id),p=people.get(s.speaker);
              return `<li data-seg="${esc(s.id)}" class="${m?'at-masked':''}${mine.some(c=>c.same)?' at-bad':''}"><div class="at-row at-line"><strong>${O.clock(s.start,{ms:true})} → ${O.clock(s.end,{ms:true})}</strong>${K.chip(O.langLabel(s.lang),'')}<span dir="auto">${esc(nameOf(s.speaker))}</span>${p?consentChip(p):''}</div>
                ${m?'<p class="at-sub">Intervention retirée : masquée à l’écoute et dans les documents.</p>':s.text?`<p dir="auto">${esc(s.text)}</p>`:''}
                ${mine.map(c=>`<small class="${c.same?'at-bad-text':''}">${c.same?'Chevauche un autre segment du même intervenant':'Deux voix en même temps'} de ${O.clock(c.from,{ms:true})} à ${O.clock(c.to,{ms:true})}</small>`).join('')}
                <div class="at-row">${m?'':K.btn('play','Écouter',{value:s.id})}${m?(s.text?K.btn('erase','Effacer la transcription',{value:s.id}):''):K.btn('edit','Modifier',{value:s.id})+K.btn('del','Supprimer',{value:s.id})}</div></li>`}).join('')}</ol>`:K.empty(segs.length?'Aucun segment pour ce filtre.':'Place la lecture, marque le début et la fin, choisis l’intervenant et la langue.')}</section>
          <section class="at-panel" id="at-consents"><h2>Consentements de cette leçon</h2>
            ${parts.length?`<ol class="at-review">${parts.map(id=>{const p=people.get(id),c=O.consentOf(p),n=segs.filter(s=>s.speaker===id);return `<li><strong dir="auto">${esc(p.name)}</strong> ${consentChip(p)} <small>${esc(scopesText(c))} · ${K.plural(n.length,'segment')}${c.at?' · décision du '+esc(K.day(c.at)):''}</small>
              <div class="at-row">${c.status==='retire'?K.btn('decide','Enregistrer un nouvel accord',{value:id+'|accorde'}):K.btn('decide','Retirer son témoignage',{value:id+'|retire'})}</div></li>`}).join('')}</ol>`:K.empty('Aucun participant déclaré pour cet enregistrement. Ajoute-les dans la bibliothèque de terrain.')}
            ${decide?`<form id="at-decision" class="at-decision"><h3>${decide.status==='retire'?'Retrait du témoignage de ':'Nouvel accord de '}${esc(people.get(decide.id)?.name||'')}</h3>
              ${decide.status==='retire'?`<p class="at-sub">Toutes ses interventions repérées seront masquées à l’écoute et exclues de tout document, dans tous les enregistrements. Les autres interventions restent intactes.</p>`
                :`${K.select('status','État',Object.entries(O.STATUS).filter(([k])=>k==='accorde'||k==='restreint'),'accorde')}<div>${boxes('scopes',O.SCOPES,['ecoute'])}</div>`}
              ${K.select('form','Décision reçue par',O.FORMS,'oral')}
              <div class="at-cols">${K.field('witness','Témoin',{max:120})}${K.field('reason',decide.status==='retire'?'Motif ou demande':'Précision',{max:600})}</div>
              <div class="at-row">${K.btn('confirm',decide.status==='retire'?'Confirmer le retrait':'Enregistrer l’accord',{primary:true})}${K.btn('cancel-decision','Annuler')}</div></form>`:''}</section>
          <section class="at-panel"><h2>Couverture</h2><div class="at-cols">
            <div><h3>Par langue</h3>${cov.languages.length?`<ul class="at-mini">${cov.languages.map(l=>`<li>${esc(l.label)} · ${O.clock(l.seconds)} · ${K.plural(l.count,'segment')}</li>`).join('')}</ul>`:K.empty('—')}</div>
            <div><h3>Par intervenant</h3>${cov.speakers.length?`<ul class="at-mini">${cov.speakers.map(p=>`<li dir="auto">${esc(p.name)} · ${O.clock(p.seconds)} · ${esc(O.STATUS[p.status].toLowerCase())}</li>`).join('')}</ul>`:K.empty('—')}</div></div></section>
          <form class="at-panel" id="at-export"><h2>Documents</h2>
            ${K.select('scope','Usage prévu',O.SCOPES,scope)}
            <p class="at-sub">Seules les interventions autorisées pour cet usage sont exportées ; hors écoute de travail, le pseudonyme remplace le nom.</p>
            <div class="at-row">${K.btn('vtt','Sous-titres (WebVTT)')}${K.btn('md','Transcription (Markdown)')}${K.btn('csv','Tableau (CSV)')}</div></form>`;
        ctx.$('#at-seg-filter').addEventListener('change',ev=>{if(ev.target.name==='fs')filter.speaker=ev.target.value;else filter.lang=ev.target.value;render()});
        ctx.$('#at-export select[name="scope"]').addEventListener('change',ev=>{scope=ev.target.value});
      }
      const setTime=name=>{if(!pl)throw Error('Aucun fichier audio à écouter.');ctx.$(`#at-seg input[name="${name}"]`).value=O.clock(pl.time(),{ms:true})};
      ctx.on('mark-start',()=>setTime('start'));
      ctx.on('mark-end',()=>setTime('end'));
      ctx.on('add',async()=>{
        const f=ctx.form('#at-seg'),old=editing?rec.data.segments.find(s=>s.id===editing):null;
        const seg=O.segment({...f,text:f.text??old?.text??'',id:old?.id||K.uid()},rec.data.duration||pl?.el.duration||0);
        keep={speaker:seg.speaker,lang:seg.lang};
        const segments=old?rec.data.segments.map(s=>s.id===old.id?seg:s):[...rec.data.segments,seg];
        const same=O.overlaps(segments).filter(c=>c.same&&(c.a===seg.id||c.b===seg.id));
        editing=null;
        await save({...rec.data,segments},(old?'Segment modifié':'Segment ajouté')+(same.length?' · attention : il chevauche un segment du même intervenant.':'.'),['#at-seg']);
        ctx.$('#at-seg input[name="start"]').value=O.clock(seg.end,{ms:true});
      });
      ctx.on('cancel',()=>{editing=null;render(['#at-seg'])});
      ctx.on('edit',id=>{editing=id;render(['#at-seg']);ctx.$('#at-seg')?.scrollIntoView({block:'start'})});
      ctx.on('play',id=>{const s=rec.data.segments.find(x=>x.id===id);if(s&&pl)pl.play(s.start,s.end)});
      ctx.on('del',async id=>{
        const s=rec.data.segments.find(x=>x.id===id);
        // Deleting a withdrawn voice's segment would make it audible again: never allowed.
        if(s.speaker&&people.has(s.speaker)&&!O.allows(people.get(s.speaker),'ecoute'))throw Error('Ce segment masque une intervention retirée : il ne peut pas être supprimé.');
        if(!confirm('Supprimer ce segment ? L’enregistrement lui-même ne change pas.'))return;
        await save({...rec.data,segments:rec.data.segments.filter(x=>x.id!==id)},'Segment supprimé.');
      });
      ctx.on('erase',async id=>{await save({...rec.data,segments:rec.data.segments.map(s=>s.id===id?{...s,text:''}:s)},'Transcription effacée. Le passage reste masqué.')});
      ctx.on('decide',v=>{const [id,status]=v.split('|');decide={id,status};render(['#at-decision']);ctx.$('#at-decision')?.scrollIntoView({block:'start'})});
      ctx.on('cancel-decision',()=>{decide=null;render(['#at-decision'])});
      ctx.on('confirm',async()=>{
        const r=await S.get('intervenant',decide.id);
        if(!r)throw Error('Intervenant introuvable.');
        const f=ctx.form('#at-decision');
        const entry=O.consentEntry({...f,status:decide.status==='retire'?'retire':f.status,scopes:checked(ctx,'#at-decision','scopes')},{who:(await S.meta('device-name'))||''});
        await S.save('intervenant',{...r.data,consents:[...r.data.consents,entry]},{id:r.id,rev:r.rev,title:r.title});
        people=(await peopleOf()).map;decide=null;
        const n=rec.data.segments.filter(s=>s.speaker===r.id);
        render(['#at-decision']);pl?.refresh();
        ctx.say(entry.status==='retire'?`Témoignage de ${r.data.name} retiré : ${K.plural(n.length,'segment masqué','segments masqués')} ici, et dans tous ses autres enregistrements.`:'Nouvel accord enregistré. L’historique garde la décision précédente.');
      });
      async function exportDoc(kind){
        const why=refused(rec.data,scope);if(why)throw Error(why);
        const all=rec.data.segments,list=O.visible(all,people,scope);
        if(!list.length)throw Error('Aucune intervention autorisée pour cet usage.');
        const base=rec.data.code+'-'+scope;
        if(kind==='vtt')await K.save(base,'vtt',O.exportVtt(rec.data,all,people,scope));
        else if(kind==='md')await K.save(base,'md',O.exportMarkdown(rec.data,all,people,scope,rec.data.chapters));
        else await K.save(base,'csv',K.csv([['Début','Fin','Durée (s)','Intervenant','Langue','Texte'],...O.exportRows(all,people,scope)]));
        ctx.say(K.plural(list.length,'segment exporté','segments exportés')+(all.length>list.length?' · '+K.plural(all.length-list.length,'exclu')+' (retrait, accord en attente ou usage non autorisé).':'.'));
      }
      ctx.on('vtt',()=>exportDoc('vtt'));
      ctx.on('md',()=>exportDoc('md'));
      ctx.on('csv',()=>exportDoc('csv'));
      render();
    }});

  // 66 · Chapters over long sessions, without duplicating the source.
  async function analyse(blob,progress){
    const win=0.1,head=new Uint8Array(await blob.slice(0,Math.min(blob.size,1<<16)).arrayBuffer()),info=O.wavInfo(head);
    if(info){
      const bytes=Math.min(info.bytes>0?info.bytes:Infinity,blob.size-info.offset),frames=Math.max(1,Math.round(info.rate*win)),w=frames*info.align;
      const step=w*Math.max(1,Math.floor(4*1048576/w)),stride=Math.max(1,Math.floor(info.rate/8000)),levels=[];
      for(let at=0;at<bytes;at+=step){
        for(const x of O.rms(new Uint8Array(await blob.slice(info.offset+at,info.offset+Math.min(bytes,at+step)).arrayBuffer()),info,frames,stride))levels.push(x);
        progress('Analyse des pauses : '+mb(Math.min(bytes,at+step))+' sur '+mb(bytes)+'…');
      }
      return {pauses:O.pauses(levels,win),note:''};
    }
    if(blob.size<=36*1048576){
      progress('Décodage…');
      try{
        const data=await new OfflineAudioContext(1,1,8000).decodeAudioData(await blob.arrayBuffer());
        return {pauses:O.pauses(O.levels(data.getChannelData(0),Math.round(data.sampleRate*win)),win),note:''};
      }catch{return {pauses:[],note:'format non décodable ici : limites à durée fixe'}}
    }
    return {pauses:[],note:'fichier compressé de plus de 36 Mio : limites à durée fixe, à ajuster en écoutant'};
  }
  Ateliers.tool({key:'chapitres',group:'oral',no:[66],glyph:'≡',title:'Découpage des séances longues',
    summary:'Diviser plusieurs heures d’enregistrement en chapitres corrigeables, calés sur les pauses, sans dupliquer le fichier source.',
    words:'chapitres découpage séance longue pauses sommaire webvtt minutage',
    intro:'Un chapitre n’est qu’un repère de temps posé sur l’enregistrement : le fichier reste unique. Les limites proposées se calent sur les pauses ; chacune se corrige en écoutant.',
    limits:'La détection des pauses lit directement les fichiers WAV, quelle que soit leur durée ; les autres formats ne sont analysés que jusqu’à 36 Mio. Une pause n’est pas forcément un changement de sujet : chaque chapitre reste « à vérifier » tant que tu ne l’as pas validé.',
    async mount(ctx){
      if(!ctx.rec)return choose(ctx,'chapitres');
      let rec=await load(ctx);
      const people=(await peopleOf()).map;
      let proposal=null,editing=null,busy='',every='600';
      const masks=()=>O.masks(rec.data.segments||[],people);
      const main=frame(ctx,rec);
      const pl=await mountPlayer(ctx,rec,masks);
      const dur=()=>rec.data.duration||pl?.el.duration||0;
      const progress=t=>{busy=t;const p=ctx.$('#at-chap-progress');if(p)p.textContent=t};
      async function save(chapters,msg,fresh=[]){rec=await S.save('enregistrement',{...rec.data,chapters},{id:rec.id,rev:rec.rev,title:rec.title});render(fresh);if(msg)ctx.say(msg)}
      function render(fresh=[]){
        const kept=['#at-chap-edit','#at-propose'].filter(f=>!fresh.includes(f)).map(f=>[f,snapshot(ctx,f)]);
        paint();
        for(const [f,snap] of kept)restore(ctx,f,snap);
      }
      function paint(){
        const d=dur(),parts=O.chapterRanges(rec.data.chapters,d),e=editing?parts.find(c=>c.id===editing):null,done=parts.filter(c=>c.checked).length;
        main.innerHTML=`<section class="at-panel" id="at-chapters"><div class="at-row"><h2>Chapitres</h2><span class="at-sub">${K.plural(parts.length,'chapitre')} · ${K.plural(done,'vérifié')}</span></div>
            ${parts.length?`<div class="at-timeline" role="img" aria-label="${esc('Découpage en '+K.plural(parts.length,'chapitre'))}">${parts.map(c=>`<span class="at-tl${c.checked?' at-tl-ok':''}" data-css="width:${Math.max(0.2,100*(c.end-c.start)/(d||1)).toFixed(3)}%"></span>`).join('')}</div>
              <ol class="at-review">${parts.map((c,i)=>`<li data-chap="${esc(c.id)}"><div class="at-row at-line"><strong dir="auto">${esc(c.title||'Chapitre '+(i+1))}</strong>${c.checked?K.chip('Vérifié','added'):K.chip('À vérifier','moved')}<small>${O.clock(c.start)} → ${O.clock(c.end)} · ${O.clock(c.end-c.start)}</small></div>
                ${c.summary?`<p dir="auto">${esc(c.summary)}</p>`:''}
                <div class="at-row">${K.btn('play','Écouter',{value:c.id})}${K.btn('edit','Modifier',{value:c.id})}${i?K.btn('move','Début = position de lecture',{value:c.id}):''}${i+1<parts.length?K.btn('merge','Fusionner avec le suivant',{value:c.id}):''}</div></li>`).join('')}</ol>`
              :K.empty('Aucun chapitre. Propose un découpage, ou place des limites en écoutant.')}
            <div class="at-row">${K.btn('split','Nouveau chapitre à la position de lecture',{primary:true})}</div></section>
          ${e?`<form class="at-panel" id="at-chap-edit"><h2>Modifier le chapitre</h2>${K.field('title','Titre',{value:e.title||'',max:160})}${K.area('summary','Résumé',{value:e.summary||'',rows:3,max:1200})}
            <label class="at-check"><input type="checkbox" name="checked" ${e.checked?'checked':''}> Limites et titre vérifiés à l’écoute</label>
            <div class="at-row">${K.btn('save-chap','Enregistrer le chapitre',{primary:true})}${K.btn('cancel','Annuler')}</div></form>`:''}
          <form class="at-panel" id="at-propose"><h2>Proposer un découpage</h2>
            ${K.select('every','Un chapitre environ toutes les',[['60','1 minute'],['120','2 minutes'],['300','5 minutes'],['600','10 minutes'],['900','15 minutes'],['1200','20 minutes'],['1800','30 minutes']],every)}
            <label class="at-check"><input type="checkbox" name="snap" checked> Caler les limites sur les pauses détectées</label>
            <div class="at-row">${K.btn('propose','Proposer')}<span class="at-sub" id="at-chap-progress" role="status">${esc(busy)}</span></div>
            ${proposal?`<p>${K.plural(proposal.list.length,'chapitre proposé','chapitres proposés')} · ${K.plural(proposal.list.filter(x=>x.source==='pause').length,'limite calée sur une pause','limites calées sur une pause')}${proposal.note?' · '+esc(proposal.note):''}</p>
              <ol class="at-mini">${proposal.list.map((c,i)=>`<li>${O.clock(c.start)} · ${c.source==='pause'?'pause':c.source==='debut'?'début':'durée fixe'}</li>`).join('')}</ol>${K.btn('adopt','Adopter ce découpage',{primary:true})}`:''}</form>
          <section class="at-panel"><h2>Exporter</h2><div class="at-row">${K.btn('vtt','Chapitres (WebVTT)')}${K.btn('md','Sommaire (Markdown)')}${K.btn('json','Chapitres (JSON)')}</div>
            <p class="at-sub">Repères de temps seulement : l’enregistrement source n’est jamais dupliqué${rec.data.file?' (empreinte '+esc(rec.data.file.digest.slice(0,16))+'…)':''}.</p></section>`;
      }
      const now=()=>{if(!pl)throw Error('Aucun fichier audio à écouter.');return pl.time()};
      const chapter=start=>({id:K.uid(),start,title:'',summary:'',checked:false});
      ctx.on('split',async()=>{
        const t=now(),d=dur(),list=rec.data.chapters.length?rec.data.chapters:[chapter(0)];
        await save([...list,chapter(O.splitAt(list,t,d))],'Nouveau chapitre à '+O.clock(t)+'. Donne-lui un titre.');
      });
      ctx.on('move',async id=>{const t=O.moveStart(rec.data.chapters,id,now(),dur());await save(rec.data.chapters.map(c=>c.id===id?{...c,start:t,checked:false}:c),'Limite déplacée à '+O.clock(t)+'.')});
      ctx.on('merge',async id=>{
        const parts=O.chapterRanges(rec.data.chapters,dur()),i=parts.findIndex(c=>c.id===id),next=parts[i+1];
        await save(rec.data.chapters.filter(c=>c.id!==next.id).map(c=>c.id===id?{...c,summary:[c.summary,next.summary].filter(Boolean).join('\n'),checked:false}:c),'Chapitres fusionnés.');
      });
      ctx.on('play',id=>{const c=O.chapterRanges(rec.data.chapters,dur()).find(x=>x.id===id);if(c&&pl)pl.play(c.start,c.end)});
      ctx.on('edit',id=>{editing=id;render(['#at-chap-edit']);ctx.$('#at-chap-edit')?.scrollIntoView({block:'start'})});
      ctx.on('cancel',()=>{editing=null;render(['#at-chap-edit'])});
      ctx.on('save-chap',async()=>{
        const f=ctx.form('#at-chap-edit'),id=editing;editing=null;
        await save(rec.data.chapters.map(c=>c.id===id?{...c,title:K.text(f.title,160),summary:K.text(f.summary,1200),checked:!!f.checked}:c),'Chapitre enregistré.',['#at-chap-edit']);
      });
      ctx.on('propose',async()=>{
        const f=ctx.form('#at-propose');every=f.every;
        const d=dur();
        let found={pauses:[],note:''};
        if(f.snap&&pl)found=await analyse(pl.blob,progress);
        progress('');
        proposal={list:O.proposeChapters(d,Number(f.every),found.pauses),note:found.note};
        render();ctx.say('Découpage proposé. Rien n’est encore enregistré.');
      });
      ctx.on('adopt',async()=>{
        if(rec.data.chapters.length&&!confirm('Remplacer les '+rec.data.chapters.length+' chapitres actuels par cette proposition ?'))return;
        const list=proposal.list.map(c=>chapter(c.start));proposal=null;
        await save(list,K.plural(list.length,'chapitre créé','chapitres créés')+' : écoute chaque limite puis marque-la vérifiée.');
      });
      const parts=()=>O.chapterRanges(rec.data.chapters,dur());
      ctx.on('vtt',async()=>{if(!rec.data.chapters.length)throw Error('Aucun chapitre.');await K.save(rec.data.code+'-chapitres','vtt',O.exportChaptersVtt({...rec.data,duration:dur()},rec.data.chapters));ctx.say('Chapitres exportés.')});
      ctx.on('md',async()=>{if(!rec.data.chapters.length)throw Error('Aucun chapitre.');await K.save(rec.data.code+'-sommaire','md',`# ${rec.data.title}\n\n${parts().map((c,i)=>`${i+1}. [${O.clock(c.start)}] ${c.title||'Chapitre '+(i+1)}${c.checked?'':' (à vérifier)'}${c.summary?'\n   '+c.summary.replace(/\n/g,'\n   '):''}`).join('\n')}\n`);ctx.say('Sommaire exporté.')});
      ctx.on('json',async()=>{if(!rec.data.chapters.length)throw Error('Aucun chapitre.');await K.save(rec.data.code+'-chapitres','json',JSON.stringify({schema:'turath-chapitres-1',code:rec.data.code,title:rec.data.title,duration:dur(),source:rec.data.file?{sha256:rec.data.file.digest,size:rec.data.file.size}:null,chapters:parts().map(c=>({start:c.start,end:c.end,title:c.title,summary:c.summary,checked:c.checked}))},null,1));ctx.say('Chapitres exportés.')});
      render();
    }});

  // 64 · Reversible restoration: a live chain of built-in Web Audio nodes; the file is never rewritten.
  function makeGraph(el){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw Error('Écoute comparée indisponible dans ce navigateur.');
    const ac=new AC(),src=ac.createMediaElementSource(el),dry=ac.createGain(),wet=ac.createGain();
    dry.connect(ac.destination);wet.connect(ac.destination);
    let nodes=[];
    function apply(p){
      const t=O.treatment(p);
      src.disconnect();for(const n of nodes)n.disconnect();nodes=[];
      const add=n=>{nodes.push(n);return n},bq=(type,f,q)=>{const n=add(ac.createBiquadFilter());n.type=type;n.frequency.value=f;n.Q.value=q;return n};
      if(t.highpass)bq('highpass',t.highpass,0.707);
      if(t.hum)for(let k=1;k<=t.harmonics;k++)bq('notch',t.hum*k,30);
      if(t.lowpass)bq('lowpass',t.lowpass,0.707);
      if(t.presence)bq('peaking',3000,1).gain.value=t.presence;
      if(t.compress!=='non'){const c=add(ac.createDynamicsCompressor());c.threshold.value=t.compress==='fort'?-34:-24;c.ratio.value=t.compress==='fort'?6:3;c.knee.value=6;c.attack.value=0.01;c.release.value=0.25}
      add(ac.createGain()).gain.value=10**(t.gain/20);
      src.connect(dry);let prev=src;for(const n of nodes){prev.connect(n);prev=n}prev.connect(wet);
    }
    function listen(which){const t=ac.currentTime;dry.gain.setTargetAtTime(which==='A'?1:0,t,0.006);wet.gain.setTargetAtTime(which==='A'?0:1,t,0.006)}
    listen('A');
    return {apply,listen,resume:()=>ac.state==='suspended'?ac.resume():Promise.resolve()};
  }
  const TREAT_LABEL={highpass:['Coupe-bas (grondement)',v=>v?v+' Hz':'Aucun'],hum:['Réjection du ronflement',v=>v?v+' Hz':'Aucune'],harmonics:['Harmoniques rejetées',v=>String(v)],
    lowpass:['Coupe-haut (souffle)',v=>v?v/1000+' kHz':'Aucun'],presence:['Présence de la voix',v=>v?'+'+v+' dB':'Neutre'],compress:['Compression',v=>({non:'Aucune',leger:'Légère',fort:'Forte'})[v]],gain:['Gain',v=>(v>0?'+':'')+v+' dB']};
  Ateliers.tool({key:'ecoute',group:'oral',no:[64],glyph:'∿',title:'Restauration sonore réversible',
    summary:'Essayer des filtres sans toucher à l’original, comparer à l’aveugle, annuler un traitement et garder chaque jeu de paramètres.',
    words:'restauration son filtre ronflement souffle comparaison aveugle abx original annuler paramètres',
    intro:'Le traitement est appliqué pendant l’écoute par des filtres du navigateur : l’original n’est jamais réécrit. Chaque réglage enregistré devient une version que tu peux annuler ou rétablir ; la comparaison à l’aveugle dit si la différence s’entend vraiment.',
    limits:'Filtres classiques seulement (coupe-bas, réjection du ronflement et de ses harmoniques, coupe-haut, présence, compression) : pas de débruitage par apprentissage. Un gain différent se reconnaît au volume : pour une comparaison équitable, laisse le gain à 0 dB. Les écouteurs donnent un jugement plus sûr que le haut-parleur de la tablette.',
    async mount(ctx){
      if(!ctx.rec)return choose(ctx,'ecoute');
      let rec=await load(ctx);
      const people=(await peopleOf()).map;
      let graph=null,draft=null,monitor='A',test=null,result=null;
      const masks=()=>O.masks(rec.data.segments||[],people);
      const main=frame(ctx,rec);
      const pl=await mountPlayer(ctx,rec,masks);
      const hist=()=>O.history(rec.data.treatments);
      async function ready(){
        if(!pl)throw Error('Aucun fichier audio à écouter.');
        if(!graph){graph=makeGraph(pl.el);graph.apply(draft||O.active(rec.data.treatments))}
        await graph.resume();return graph;
      }
      async function save(data,msg,fresh=[]){rec=await S.save('enregistrement',data,{id:rec.id,rev:rec.rev,title:rec.title});render(fresh);if(msg)ctx.say(msg)}
      function render(fresh=[]){
        const kept=['#at-treat','#at-abx-form'].filter(f=>!fresh.includes(f)).map(f=>[f,snapshot(ctx,f)]);
        paint();
        for(const [f,snap] of kept)restore(ctx,f,snap);
      }
      function paint(){
        const h=hist(),cur=draft||O.active(h),t=O.treatment(cur);
        main.innerHTML=`<section class="at-panel" id="at-monitor"><h2>Écoute</h2>${test?'<p class="at-sub">Comparaison à l’aveugle en cours : l’écoute passe par A, B et X ci-dessous.</p>'
              :`<div class="at-row" role="group" aria-label="Source entendue">${K.btn('listen','Original',{value:'A',cls:monitor==='A'?'at-on':'',attrs:`aria-pressed="${monitor==='A'}"`})}${K.btn('listen','Version traitée',{value:'B',cls:monitor==='B'?'at-on':'',attrs:`aria-pressed="${monitor==='B'}"`})}</div>`}
            <p class="at-sub">${draft?'Essai en cours, non enregistré : ':'Version en cours : '}${esc(O.describe(t))}.</p></section>
          <form class="at-panel" id="at-treat"><h2>Réglages</h2><div class="at-cols">
            ${Object.entries(TREAT_LABEL).map(([k,[label,fmt]])=>K.select(k,label,O.TREAT[k].map(v=>[String(v),fmt(v)]),String(t[k]))).join('')}</div>
            ${K.field('label','Nom de la version (facultatif)',{max:120})}
            <div class="at-row">${K.btn('try','Essayer ces réglages')}${K.btn('keep','Enregistrer comme version',{primary:true})}</div></form>
          <section class="at-panel" id="at-versions"><h2>Versions</h2>
            <ol class="at-review"><li class="${h.current===0?'at-current':''}"><strong>Original</strong> <small>fichier tel que collecté, jamais modifié</small>${h.current===0?K.chip('En cours','added'):''}</li>
              ${h.versions.map(v=>`<li class="${h.current===v.n?'at-current':''}"><strong>Version ${v.n}</strong> ${h.current===v.n?K.chip('En cours','added'):''}<small dir="auto">${esc(v.label)} · ${esc(K.stamp(v.at))}</small></li>`).join('')}</ol>
            <div class="at-row">${K.btn('undo','Annuler le dernier traitement',{attrs:h.current?'':'disabled'})}${K.btn('redo','Rétablir',{attrs:h.current<h.versions.length?'':'disabled'})}${h.versions.length?K.btn('params','Exporter les réglages (JSON)'):''}</div></section>
          <section class="at-panel" id="at-abx"><h2>Comparaison à l’aveugle</h2>
            <p class="at-sub">A est l’original, B la version en cours. X est l’un des deux, tiré au hasard à chaque essai. Écoute, puis dis ce qu’est X.</p>
            ${test?`<p><strong>Essai ${test.k+1} sur ${test.order.length}</strong> · extrait de ${O.clock(test.start)} à ${O.clock(test.start+test.len)}</p>
              <div class="at-row">${K.btn('hear','Écouter A',{value:'A'})}${K.btn('hear','Écouter B',{value:'B'})}${K.btn('hear','Écouter X',{value:'X'})}</div>
              <div class="at-row">${K.btn('answer','X est A',{value:'A',primary:true})}${K.btn('answer','X est B',{value:'B',primary:true})}${K.btn('abort','Abandonner')}</div>`
            :`<form id="at-abx-form" class="at-cols">${K.select('n','Nombre d’essais',[['8','8'],['12','12'],['16','16']],'8')}${K.select('len','Durée de l’extrait',[['10','10 s'],['20','20 s'],['30','30 s']],'20')}</form>
              <p class="at-sub">L’extrait commence à la position de lecture actuelle.</p>${K.btn('abx','Commencer le test',{primary:true})}`}
            ${result?`<p class="at-ok" role="status">${result.correct} bonnes réponses sur ${result.trials} · probabilité d’y parvenir au hasard : ${(result.p*100).toLocaleString('fr-FR',{maximumFractionDigits:1})} %. ${esc(result.text)}</p>`:''}
            ${(rec.data.abx||[]).length?`<details><summary>${K.plural(rec.data.abx.length,'test enregistré','tests enregistrés')}</summary><ul class="at-mini">${rec.data.abx.map(a=>`<li>${esc(K.stamp(a.at))} · version ${a.version} · ${a.correct}/${a.trials} · p = ${a.p.toFixed(3)}</li>`).join('')}</ul></details>`:''}</section>`;
      }
      const params=()=>O.treatment(ctx.form('#at-treat'));
      ctx.on('listen',async w=>{const g=await ready();monitor=w;g.listen(w);render()});
      ctx.on('try',async()=>{draft=params();const g=await ready();g.apply(draft);monitor='B';g.listen('B');render();ctx.say('Essai appliqué à l’écoute. L’original est intact.')});
      ctx.on('keep',async()=>{
        const p=params(),label=ctx.form('#at-treat').label;
        const h=O.pushVersion(rec.data.treatments,p,label);draft=null;
        await save({...rec.data,treatments:h},'Version '+h.current+' enregistrée : '+O.describe(p)+'.',['#at-treat']);
        if(graph){graph.apply(O.active(h));monitor='B';graph.listen('B');render()}
      });
      ctx.on('undo',async()=>{const h=O.undo(rec.data.treatments);draft=null;await save({...rec.data,treatments:h},h.current?'Retour à la version '+h.current+'. Les réglages annulés restent dans la liste.':'Retour à l’original. Les versions restent disponibles.',['#at-treat']);graph?.apply(O.active(h))});
      ctx.on('redo',async()=>{const h=O.redo(rec.data.treatments);draft=null;await save({...rec.data,treatments:h},'Version '+h.current+' rétablie.',['#at-treat']);graph?.apply(O.active(h))});
      ctx.on('params',async()=>{const h=hist();await K.save(rec.data.code+'-traitements','json',JSON.stringify({schema:'turath-traitements-1',code:rec.data.code,source:rec.data.file?{sha256:rec.data.file.digest}:null,current:h.current,versions:h.versions,chain:'Web Audio : BiquadFilter, DynamicsCompressor, Gain'},null,1));ctx.say('Réglages exportés.')});
      ctx.on('abx',async()=>{
        const h=hist();
        if(!h.current)throw Error('Enregistre d’abord une version traitée : il n’y a rien à comparer à l’original.');
        const f=ctx.form('#at-abx-form'),len=Number(f.len),d=rec.data.duration||pl.el.duration||0;
        const g=await ready();draft=null;g.apply(O.active(h));
        test={order:O.abxOrder(Number(f.n)),k:0,correct:0,len,start:Math.max(0,Math.min(pl.time(),d-len))};result=null;render(['#at-treat']);
        ctx.say('Test commencé : écoute A, B et X autant que nécessaire.');
      });
      ctx.on('hear',async w=>{const g=await ready();const which=w==='X'?test.order[test.k]:w;g.listen(which);monitor=null;pl.play(test.start,test.start+test.len)});
      ctx.on('answer',async w=>{
        if(w===test.order[test.k])test.correct++;
        test.k++;
        if(test.k<test.order.length){render();return}
        const n=test.order.length,v=O.verdict(test.correct,n),h=hist();
        result={correct:test.correct,trials:n,...v};test=null;pl.el.pause();graph?.listen('A');monitor='A';
        await save({...rec.data,abx:[...(rec.data.abx||[]),{at:new Date().toISOString(),version:h.current,params:O.active(h),trials:n,correct:result.correct,p:v.p}]},'Test terminé.');
      });
      ctx.on('abort',()=>{test=null;pl?.el.pause();render();ctx.say('Test abandonné : rien n’est enregistré.')});
      render();
    }});
})();
