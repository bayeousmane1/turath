/* Private editorial studio inside the reader. Inputs are escaped at every render. */
const Fonds=(()=>{
  const C=FondsCore,DB=FondsStore;
  const box=() => $('#f-root');
  const routeOf=(view,id)=>'#fonds/'+view+'-'+id;
  const btn=(act,label,value='',primary=false,attrs='')=>`<button type="button" data-f="${act}" data-v="${e(value)}" class="${primary?'primary':''}" ${attrs}>${label}</button>`;
  const link=(url,label,primary=false)=>`<a class="button ${primary?'primary':''}" href="${e(url)}">${label}</a>`;
  const row=content=>`<div class="f-actions">${content}</div>`;
  const col=(label,content)=>`<label>${label}${content}</label>`;
  const option=(v,text,selected)=>`<option value="${e(v)}" ${selected===v?'selected':''}>${e(text)}</option>`;
  const choices=(arr,selected)=>arr.map(([k,v])=>option(k,v,selected)).join('');
  const entry=(k,val='')=>col(C.fields[k],`<input name="${k}" maxlength="${C.limit(k)}" value="${e(val)}" dir="auto" ${k==='lang'?'list="f-langs"':''}>`);
  const fields=(keys,m)=>keys.map(k=>entry(k,m[k])).join('');
  const metaForm=(m,edit=false)=>`<div class="f-cols">${fields([...(edit?['title']:[]),'folder','author','lang','genre'],m)}</div>
    <datalist id="f-langs">${['Arabe','Wolof','Wolofal','Français','Pulaar','Mandinka','Multilingue'].map(v=>option(v,v)).join('')}</datalist>
    <details ${edit?'open':''}><summary>Source, édition et droits</summary>
      <div class="f-cols">${fields([...(edit?['alt']:[]),'source','edition','rights','credit','notes'],m)}</div>
    </details>`;
  const modeSelect=(mode='line')=>col('Découpage',`<select name="mode">${choices([['line','Une ligne par passage'],['para','Paragraphes séparés par un blanc'],['tsv','Colonnes séparées par des tabulations'],['plain','Texte seul, ligne par ligne']],mode)}</select>`);
  const info='Ordre des colonnes · original | phonétique | traduction. Utilise R: devant un refrain.';
  const date=n=>new Date(n).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});
  const header=(name,sub)=>`<div class="f-top"><div><p class="t-kicker">Atelier privé · hors ligne</p><h1>${e(name)}</h1></div>
    ${link('#fonds','Tous les fonds')}</div><p class="f-sub">${e(sub)}</p>`;
  const detailLink=(b)=>routeOf('d',b.id);
  const count=(n,label)=>n+' '+label+(n>1?'s':'');
  const summary=b=>`<span class="f-stamp">${C.states[b.status]}</span> · v${b.rev} · ${count(b.count,'passage')}`;
  const titleOf=([f,a])=>a||f;
  const coord=([f,a])=>a?f:'Auteur à préciser';
  const shelves=()=>C.folders.concat(templates.map(t=>[t.folder,t.author]));
  const initialFilter=()=>({q:'',author:'',folder:'',status:'',lang:'',order:'recent'});
  let room=null,transferPlan=null;
  let books=[],templates=[],filter=initialFilter(),chosen=new Set(),offset=0,work=null,current=null,stage=[],preset=-1,epoch=0,reading,rows,at=0;
  let lock=false,queued=null,voice=null,turn=null,scan=0,timing=6,show='both',size=1,reveal=false,lookup;
  const saying=message=>{const target=$('#f-msg');if(target)target.textContent=message;notice(message)};
  const anchor=id=>$(id)?.scrollIntoView({block:'start',behavior:'instant'});
  function showPage(html){
    box().innerHTML=html+'<p role="status" id="f-msg"></p>';
  }
  function dashboard(){
    const total=b=>books.filter(b).length;
    const available=books.filter(b=>b.status!=='withdrawn');
    const vals=(k,label)=>col(label,`<select data-f-filter="${k}">${option('','Tous')+choices([...new Set(books.map(b=>b.meta[k]).filter(Boolean))].sort().map(v=>[v,v]),filter[k])}</select>`);
    const shelvesList=shelves().map((pair,i)=>{
      const [f,a]=pair,n=total(b=>b.status!=='withdrawn'&&b.meta.folder===f&&(!a||b.meta.author===a));
      return `<article class="f-shelf"><button type="button" data-f="shelf" data-v="${i}"><small>${e(coord(pair))}</small><strong>${e(titleOf(pair))}</strong><small>${n?count(n,'œuvre'):'Fonds vide'}</small></button>
        ${btn('add',icon('notes',18)+' Ajouter',i)}</article>`;
    }).join('');
    showPage(`<div class="f-banner"><div><p class="t-kicker">Administration locale</p><h1>Les fonds</h1>
      <p>${count(available.length,'œuvre')} · ${available.reduce((a,b)=>a+b.count,0)} passages · ${total(b=>b.status==='submitted')} à relire</p></div>
      ${btn('add','Importer un lot',-1,true)}</div>
      <p class="f-sub">Les dossiers sont des repères de classement. Aucune attribution n’est certifiée. Tout reste sur cet appareil.</p>
      <div class="f-panel" hidden><h3>Rappels du jour</h3><div id="wp-today" class="f-actions"></div></div>
      <div class="f-shelves">${shelvesList}</div>
      <div class="f-top" id="f-catalog"><h2>Catalogue</h2>${btn('reset','Réinitialiser')}</div>
      <form id="f-filters" class="f-panel">
        ${col('Rechercher',`<input id="f-query" type="search" dir="auto" value="${e(filter.q)}" placeholder="Titre, auteur, cote ou extrait" maxlength="160">`)}
        <div class="f-cols">${vals('folder','Fonds')+vals('author','Attribution')+vals('lang','Langue')}
          ${col('Étape',`<select data-f-filter="status">${option('','Hors retraits')+choices(Object.entries(C.states),filter.status)}</select>`)}
        </div>
        <details><summary>Options de recherche dans les passages</summary><div class="f-cols">
          ${col('Couche','<select id="fc-layer"><option value="any">Toutes les couches</option><option value="text">Original</option><option value="phonetic">Phonétique</option><option value="translation">Traduction</option></select>')}
          ${col('Correspondance','<select id="fc-method"><option value="contains">Fragments de mots</option><option value="exact">Expression exacte</option><option value="words">Mots entiers</option></select>')}
        </div></details>
        ${row(btn('scan','Chercher dans les textes')+btn('lexicon','Mon lexique')+btn('order',filter.order==='recent'?'Trier par titre':'Trier par date'))}
      </form>
      <div id="f-results"></div>
      <aside class="f-panel"><strong>Transfert privé</strong><p>Le lot contient les textes et notices sélectionnés. Les fichiers sources, validations et repères personnels restent ici. Les œuvres reçues retrouvent le statut de brouillon. 8 Mio par lot.</p>
        <div id="f-transfer"></div></aside>
      ${row(link('#admin','Import personnel')+link('#library','Mes livres'))}`);
    WorkPractice.due($('#wp-today'),available).catch(err=>saying(err.message));
    results();
  }
  function filtered(){
    return books.filter(b=>(filter.status?b.status===filter.status:b.status!=='withdrawn')&&
      ['folder','author','lang'].every(k=>!filter[k]||filter[k]===b.meta[k])).sort((a,b)=>filter.order==='recent'?b.at-a.at:a.meta.title.localeCompare(b.meta.title,'fr'));
  }
  function transfer(){
    const el=$('#f-transfer');
    if(el)el.innerHTML=row(btn('pack','Exporter la sélection ('+chosen.size+')','',true,chosen.size?'':'disabled')+btn('clear','Effacer la sélection'));
  }
  function card(b,hit=null){
    return `<article class="f-item"><div><small>${e(b.meta.folder)} · ${e(b.meta.author)}</small>
      <h3 dir="auto"><a href="${detailLink(b)}">${e(b.meta.title)}</a></h3>
      ${b.meta.alt?`<p dir="auto">${e(b.meta.alt)}</p>`:''}<small>${summary(b)}</small>
      ${hit?`<p dir="auto">`+e(hit.preview)+' </p>':''}</div>
      ${row(link(detailLink(b),'Fiche')+(b.status==='withdrawn'?'':(hit?btn('hit','Passage '+(hit.i+1),b.id+'@'+hit.i,true):link(routeOf('l',b.id),'Lire',true))+`<label class="f-check"><input type="checkbox" data-pick="${b.id}" ${chosen.has(b.id)?'checked':''}>Inclure</label>`))}</article>`;
  }
  function results(){
    ++scan;concordance=null;
    const found=filtered().filter(b=>C.hits(C.catalog(b.meta),filter.q));
    $('#f-results').innerHTML=`<p role="status">${count(found.length,'fiche')}</p>`+found.slice(offset,offset+24).map(b=>card(b)).join('')+
      (!found.length?'<p>Aucune fiche ici. Ajoute une œuvre ou change les filtres.</p>':'')+
      row((offset?btn('page','Précédent',-24):'')+(offset+24<found.length?btn('page','Suivant',24):''));
    transfer();
  }
  let concordance=null;
  async function searchText(saved=false,all=false){
    const seq=++scan,root=$('#f-results');
    concordance=Concordance.create({C,DB,e,btn,link,routeOf,row,root,active:()=>seq===scan&&root.isConnected,
      open:(b,i)=>{pending={id:b.id,i};location.hash=routeOf('a',b.id)}});
    if(saved)await concordance.saved(books,all?'':filter.q.trim());
    else await concordance.search(filtered(),filter.q,$('#fc-layer').value,$('#fc-method').value);
    if(seq===scan)anchor('#f-results');
  }
  function fillTemplate(i){
    const t=i>=C.folders.length?templates[i-C.folders.length]:{};
    const [folder,author]=shelves()[i]||['',''];
    const m=C.clean({...t,folder,author});
    for(const el of $('#f-import').elements)if(Object.hasOwn(m,el.name)&&el.name!=='title')el.value=m[el.name];
  }
  function importer(){
    const opts=shelves().map((pair,i)=>option(i,titleOf(pair)+' · '+coord(pair),preset)).join('');
    showPage(header('Importer un lot','Vérifie les attributions avant de classer. Conserve uniquement des documents autorisés.')+`
      <form id="f-import" class="f-panel">
        <h2>1 · Destination commune</h2>
        ${col('Dossier ou modèle',`<select id="f-preset">${option(-1,'Nouveau dossier',preset)+opts}</select>`)}
        ${metaForm({})}
        ${row(btn('template','Mémoriser ce modèle')+btn('forget','Oublier le modèle','','','hidden'))}
        <h2>2 · Contenus</h2>
        <div id="f-drop">${col('Choisir plusieurs fichiers',`<input type="file" id="f-files" multiple>`)}
          <small>Une collection .turath (40 œuvres, 140 Mio maximum) ou des documents seuls. TXT, MD, TSV jusqu’à 4 Mio · DOCX, EPUB jusqu’à 1 Mio · lot JSON TURÂTH jusqu’à 8 Mio. 40 œuvres et 24 Mio de texte par import.</small></div>
        <details id="f-paste"><summary>Coller ou écrire une œuvre</summary>
          ${entry('title')+col('Texte',`<textarea name="body" dir="auto" rows="6"></textarea>`)}</details>
        ${modeSelect()}<small>${info} Les lots JSON conservent leurs propres fiches.</small>
        ${btn('preview','Préparer l’aperçu','',true)}
      </form><div id="f-stage"></div>`);
    fillTemplate(preset);
    $('[data-f=forget]').hidden=preset<C.folders.length;
    const zone=$('#f-drop');
    zone.ondragover=ev=>ev.preventDefault();
    zone.ondrop=ev=>{ev.preventDefault();$('#f-files').files=ev.dataTransfer.files;invalidate()};
  }
  function invalidate(){
    if($('#f-stage')){$('#f-stage').replaceChildren();stage=[]}
  }
  const values=id=>Object.fromEntries(new FormData($(id)));
  async function preview(){
    const seq=epoch,f=values('#f-import'),files=[...$('#f-files').files];
    const total=files.reduce((n,x)=>n+x.size,0)+new Blob([f.body]).size;
    const enriched=files.some(x=>/\.turath$/i.test(x.name));
    if(enriched&&(files.length!==1||f.body.trim()))throw Error('Choisis une seule collection multimédia à la fois.');
    if(!enriched&&(total>24*C.MiB||files.length>40))throw Error('Maximum 40 œuvres ou 24 Mio par import.');
    if(!total)throw Error('Choisis un fichier ou colle un texte.');
    const dest=$('#f-stage'),out=[],errors=[],seen=new Set(books.map(b=>b.key));
    let bytes=0;
    function add(item,original,media=null){
      bytes+=new Blob([item.text]).size;
      if(out.length>=40||bytes>24*C.MiB)throw Error('Lot trop volumineux une fois décompressé.');
      const duplicate=seen.has(item.key);
      out.push({item,original,duplicate,media});
      seen.add(item.key);
    }
    if(f.body.trim())files.push(new File([f.body],'saisie.txt',{type:'text/plain'}));
    for(const [i,file] of files.entries()){
      if(seq!==epoch)return;
      dest.textContent='Préparation · '+(i+1)+' / '+files.length;
      try{
        const typed=f.body.trim()&&i===files.length-1,ext=file.name.split('.').pop().toLowerCase();
        if(ext==='turath'){
          for(const {item,media} of await MediaEdition.receive(file))add(item,null,media);
          continue;
        }
        if(!['txt','tsv','md','docx','epub','json'].includes(ext))throw Error('Format non accepté.');
        if(file.size>(ext==='json'?8:['docx','epub'].includes(ext)?1:4)*C.MiB)throw Error('Taille dépassée.');
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(ext==='json'){
          const items=await C.unpack(Core.decode(bytes));
          for(const data of items)add(data,null);
        }else{
          const text=ext==='docx'?await Docx.text(bytes):ext==='epub'?await Epub.text(bytes):Core.decode(bytes);
          const title=typed?f.title:file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ');
          const item=await C.prepare({...f,title},text,ext==='tsv'?'tsv':f.mode);
          add(item,{file,name:file.name,digest:await C.digest(bytes)});
        }
      }catch(err){errors.push(file.name+' · '+err.message)}
    }
    if(seq!==epoch)return;
    if(out.length>40||bytes>24*C.MiB)throw Error('Réduis le volume du lot puis réessaie.');
    stage=out;
    const ready=out.filter(x=>!x.duplicate).length;
    const volume=out.filter(x=>!x.duplicate).reduce((n,x)=>n+(x.original?.file.size||0)+(x.media?MediaEdition.total(x.media):0)+new Blob([x.item.text]).size,0);
    dest.innerHTML=`<section class="f-panel"><h2>3 · Contrôler le lot</h2><p>${ready} disponible(s) · ${out.length-ready} doublon(s) · ${errors.length} erreur(s)</p><small>Volume des œuvres disponibles · ${(volume/C.MiB).toLocaleString('fr-FR',{maximumFractionDigits:2})} Mio hors index.</small>`+
      errors.map(s=>`<p class="f-warn">${e(s)}</p>`).join('')+
      out.map(({item:d,duplicate,media},i)=>`<article class="f-checkitem">
        <label class="f-check"><input type="checkbox" data-include="${i}" ${duplicate?'disabled':'checked'}>${duplicate?'Déjà présent · ':''}${e(d.meta.author)} · ${e(d.meta.folder)}</label>
        ${col('Titre',`<input dir="auto" id="f-title-${i}" value="${e(d.meta.title)}" maxlength="350" ${duplicate?'disabled':''}>`)}
        <small>${count(d.count,'passage')} · ${count(d.translated,'traduction')} · ${count(d.refrains,'refrain')}</small>
        ${media?'<strong>'+media.tracks.length+' lecture(s) · '+media.folios.length+' feuillet(s)</strong>':''}
        <p dir="auto">${e(d.text.slice(0,145))}${d.text.length>145?'…':''}</p></article>`).join('')+
      (ready?btn('save','Enregistrer les brouillons','',true):'')+'</section>';
    anchor('#f-stage');
  }
  async function save(){
    const pairs=[];
    for(const el of document.querySelectorAll('#f-stage [data-include]:checked')){
      const i=Number(el.dataset.include),x=stage[i];
      if(!x||x.duplicate)throw Error('Refais l’aperçu du lot.');
      const title=$('#f-title-'+i).value.trim();
      if(!title)throw Error('Un titre est vide.');
      pairs.push({...C.record({...x.item,meta:{...x.item.meta,title}}),original:x.original,media:x.media});
    }
    const enough=await navigator.storage?.estimate?.().catch(()=>null);
    const size=pairs.reduce((n,x)=>n+(x.original?.file.size||0)+(x.media?MediaEdition.total(x.media):0)+new Blob([x.version.text]).size,0);
    if(enough?.quota&&enough.quota-enough.usage<size)throw Error('Espace insuffisant. Il faut au moins '+Math.ceil(size/C.MiB)+' Mio pour ce lot.');
    const savedEpoch=epoch;
    saying('Enregistrement local · '+count(pairs.length,'œuvre')+'…');
    await DB.importBatch(pairs);
    if(savedEpoch!==epoch)return;
    filter=initialFilter();offset=0;preset=-1;
    saying(count(pairs.length,'brouillon')+(pairs.length>1?' enregistrés.':' enregistré.'));
    location.hash=pairs.length===1?detailLink(pairs[0].book):'#fonds';
  }
const decision={submitted:'Soumettre à relecture',reviewed:'Consigner la relecture',correction:'Demander des corrections',withdrawn:'Retirer',draft:'Réintégrer en brouillon'};
  async function dossier(seq){
    const b=work,m=b.meta,missing=C.missing(b);
    const [events,original]=await Promise.all([DB.all('events',b.id),DB.get('originals',b.id)]);
    if(seq!==epoch)return;
    const tools=b.status==='withdrawn'?btn('purge','Effacer définitivement'):
      link(routeOf('l',b.id),'Lire',true)+link(routeOf('a',b.id),'Écoute et feuillets',true)+link(routeOf('r',b.id),'Mémoriser')+link(routeOf('m',b.id),'Corriger')+btn('copy','Copier dans mes livres')+btn('export','Exporter cette fiche');
    showPage(header(m.title,[m.folder,m.author,m.lang].filter(Boolean).join(' · '))+`
      <div class="f-panel"><div>${summary(b)}</div>${row(tools)}
        <p>${count(b.translated,'traduction')} · ${count(b.phonetic,'phonétique')} · ${count(b.refrains,'refrain')}</p>
        <dl>${Object.entries(C.fields).filter(([k])=>m[k]&&!['title','folder','author','lang'].includes(k)).map(([k,label])=>`<dt>${label}</dt><dd dir="auto">${e(m[k])}</dd>`).join('')}</dl>
        <details><summary>Provenance et empreintes</summary><p>Identifiant · ${b.id}</p>
          ${original?`<p>Fichier source · ${e(original.name)} · ${original.file.size} octets</p><code>${original.digest}</code>${row(btn('integrity','Vérifier l’original'))}`:'<p>Lot reçu · fichier source absent.</p>'}
          <p>Transcription structurée · SHA-256</p><code>${b.sum}</code></details>
      </div>
      <section class="f-panel"><h2>Relecture</h2>
        <p>${missing.length?'À renseigner · '+missing.join(', '):'Champs documentaires remplis.'} La relecture est déclarative et privée. Elle ne vaut ni authentification ni autorisation de publier.</p>
        ${col('Responsable',`<input id="f-who" maxlength="180">`)}
        ${col('Motif, réserves ou preuve',`<textarea id="f-why" rows="2" maxlength="1000"></textarea>`)}
        ${row(C.actions[b.status].map(to=>btn('decide',decision[to],to,['submitted','reviewed'].includes(to))).join(''))}
      </section>
      <section class="f-panel"><h2>Journal des versions</h2>
      ${events.reverse().map(ev=>`<div class="f-checkitem"><strong>v${ev.rev} · ${C.states[ev.status]}</strong>
        <small>${e(date(ev.at))}</small><p>${e([ev.who,ev.why].filter(Boolean).join(' · '))}</p>
        ${ev.status==='draft'&&ev.rev<b.rev?btn('diff','Comparer à la version actuelle',ev.rev)+(b.status==='withdrawn'?'':btn('carry','Récupérer mes repères',ev.rev)):''}</div>`).join('')}
        <div id="f-diff"></div>
      </section>`);
  }
  async function previewTransfer(rev){
    const b=work,key=[b.id,b.rev],from=[b.id,rev];
    const [prev,old,plan,cur,now,source,media]=await Promise.all([
      DB.get('versions',from),DB.get('reading',from),DB.get('practice',from),
      DB.get('reading',key),DB.get('practice',key),DB.raw('media',from),DB.raw('media',key)
    ]);
    if(b!==work)return;
    const items=Mentor.transfer(C.passages(prev.text,prev.mode),rows,old,plan?.records||{});
    const canCopyMedia=source?.sum===b.sum&&!media;
    transferPlan={rev,items,expected:JSON.stringify([cur,now])};
    const roots=$('#f-diff');
    roots.innerHTML=`<h3>Reprendre les repères de v${rev}</h3>
      <p>Les signets, notes, rappels et positions des passages identiques et uniques peuvent être recopiés. Tes notes et rappels actuels restent prioritaires. Les refrains ambigus restent dans la version précédente.</p>
      ${items.length?'<p>'+count(items.length,'passage')+' à examiner. Choisis les correspondances à garder.</p>':'<p>Aucun repère personnel sur cette version.</p>'}
      <div class="wp-scroll">${items.map(({i,text,target,changed},idx)=>
        `<label class="f-check"><input type="checkbox" data-keep="${idx}" ${target===null?'disabled':changed?'':'checked'}>
        ${i+1} → ${target===null?'à retrouver manuellement':target+1}${changed?' · autres couches modifiées':''} · <bdi>${e(text.slice(0,75))}</bdi></label>`).join('')}</div>
      ${canCopyMedia?'<label class="f-check"><input type="checkbox" id="wp-duplicate">Copier aussi les médias et leurs repères. Le texte est identique.</label>':source?'<p>Les médias de l’ancienne version restent séparés.</p>':''}
      ${items.length||canCopyMedia?btn('merge','Copier les éléments choisis','',true):''}`;
    anchor('#f-diff');
  }
  async function diff(n){
    const old=await DB.get('versions',[work.id,n]),a=C.passages(old.text,old.mode);
    const changes=[];
    const fieldChanges=Object.keys(C.fields).filter(k=>old.meta[k]!==work.meta[k]);
    let total=0;
    for(let i=0;i<Math.max(a.length,rows.length);i++){
      if(JSON.stringify(a[i])===JSON.stringify(rows[i]))continue;
      total++;
      if(changes.length<20)changes.push(`<div class="f-checkitem"><strong>Passage ${i+1}</strong><p dir="auto"><del>${e(line(a[i]))}</del></p><p dir="auto"><ins>${e(line(rows[i]))}</ins></p></div>`);
    }
    $('#f-diff').innerHTML=`<h3>v${n} et v${work.rev}</h3>
      ${fieldChanges.map(k=>`<p>${C.fields[k]} · <del>${e(old.meta[k])}</del> → <ins>${e(work.meta[k])}</ins></p>`).join('')}
      <p>${count(total,'écart')} par position · 20 premiers affichés</p>${changes.join('')}
      ${work.status!=='withdrawn'?btn('restore','Restaurer v'+n+' en nouveau brouillon',n):''}`;
    anchor('#f-diff');
  }
  function line(p){return p?[p.refrain?'R:':'',p.text,p.phonetic,p.translation].filter(Boolean).join(' · '):'—'}
  function editorPage(){
    showPage(header('Corriger la fiche','Enregistrer crée un brouillon et garde la version précédente avec son journal.')+
      `<form id="f-edit" class="f-panel">${metaForm(work.meta,true)+modeSelect(current.mode)}
      ${col('Transcription',`<textarea rows="12" name="body" dir="auto">${e(current.text)}</textarea>`)}
      <small>${info}</small>${row(btn('revise','Créer une version','',true)+link(detailLink(work),'Annuler'))}</form>`);
  }
  async function revise(m,text,mode){
    const next=C.record(await C.prepare(m,text,mode),work);
    if(next.book.sum===work.sum&&JSON.stringify(work.meta)===JSON.stringify(next.book.meta)&&text===current.text&&mode===current.mode)
      throw Error('Aucun changement à enregistrer.');
    await DB.change(work,next.book,next.version);
    if(location.hash===detailLink(work))route();else location.hash=detailLink(work);
  }
  async function exportPack(ids){
    if(ids.length>40||!ids.length)throw Error('Choisis 1 à 40 œuvres.');
    const versions=[];
    let weight=0;
    for(const id of ids){
      const b=await DB.get('books',id);
      if(!b||b.status==='withdrawn')throw Error('Fiche retirée ou absente. Actualise la sélection.');
      const v=await DB.get('versions',[b.id,b.rev]);
      weight+=new Blob([v.text]).size;
      if(weight>8*C.MiB)throw Error('Plus de 8 Mio. Réduis le lot.');
      versions.push(v);
    }
    const raw=await C.pack(versions);
    if(nativeEdition&&!window.TurathSave)throw Error('Enregistrement Android indisponible.');
    if(!nativeEdition&&!confirm('Exporter les textes et notices en clair dans un fichier privé ?'))return;
    if(box())download('TURATH-fonds.json',raw,'application/json');
  }
  async function copyBook(){
    const m=work.meta;
    if(m.rights.length>500)throw Error('La mention des droits dépasse 500 caractères. Garde cette édition dans les fonds.');
    const w=Core.create({title:m.title,arabicTitle:m.alt,author:m.author,language:m.lang,category:m.genre,tradition:m.folder,source:[m.source,m.edition,m.credit,work.id+' v'+work.rev].filter(Boolean).join(' · '),rights:m.rights,aliases:'',
      passages:rows.map(p=>({...Core.pass(p.text,p.phonetic,p.translation),refrain:p.refrain}))});
    if(await commit(s=>s.works.push(w),()=>{location.hash='#learn/'+w.id}))notice('Copie indépendante ajoutée aux livres personnels.');
  }
  function readerPage(follow=false){
    showPage(`<div class="f-top"><a class="t-inline" href="${detailLink(work)}">${icon('back',17)} Fiche</a>
      ${follow?link(routeOf('l',work.id),'Fermer le Direct'):btn('follow',icon('live',18)+' Direct de l’œuvre','',true)}</div>
      <h1 dir="auto">${e(work.meta.title)}</h1><p class="f-sub">${e(work.meta.author)} · v${work.rev} · ${C.states[work.status]}</p>`+
      (follow?`<div class="f-panel f-live"><strong>Suivi de l’œuvre · arabe expérimental</strong>
        <small>Le modèle vocal est conçu pour le Coran. Sur cette page, les propositions sont limitées à cette œuvre. Aucune certification. Audio et transcription du micro jamais enregistrés.</small>
        ${row(btn('listen','Démarrer le micro','',true)+col('Avance',`<select id="f-auto"><option value="manual">Confirmer</option><option value="near">Passage voisin exact</option><option value="exact">Extrait exact et unique</option></select>`))}
        <p id="f-voice" role="status">Microphone inactif</p>
        <div class="f-track-tools">${btn('hold','Figer le suivi','','','aria-pressed="false"')+btn('rewind','Annuler le saut','','','hidden')}</div>
        <small id="f-direct-rule">Choisis un passage proposé pour avancer. Si le texte se répète, compare les lignes voisines.</small>
        <details><summary>Suivre par le texte</summary>
          ${col('Couche recherchée','<select id="f-match-layer"><option value="text">Original</option><option value="phonetic">Phonétique</option><option value="translation">Traduction</option></select>')}
          ${col('Quelques mots',`<input id="f-phrase" maxlength="320" dir="auto">`)+btn('match','Localiser')}</details>
          <div id="f-choices"></div>
        </div>`:'')+`<div class="f-panel f-read">
        <div id="f-verse"></div>
        ${follow?'':row(btn('room',icon('audio',17)+' Écouter ce passage'))}
        <div class="f-controls">${btn('move','Précédent',-1)+btn('mark','Marquer')+btn('move','Suivant',1,true)}</div>
        ${row(col('Affichage',`<select id="f-layer">${choices([['both','Toutes les lignes'],['original','Original seul'],['translation','Traduction'],['test','Rappel actif']],show)}</select>`)+btn('size','A−',-.15)+btn('size','A+',.15))}
        ${row(btn('plan','À mémoriser',at)+link(routeOf('r',work.id),'Mes révisions'))}
        <div id="f-notezone"></div>
        <details><summary>Défilement et navigation</summary>
        ${row(col('Secondes par passage',`<select id="f-speed">${[3,6,10,15,30].map(n=>option(n,n,timing)).join('')}</select>`)+btn('play','Défiler'))}
        ${row(col('N° de passage',`<input type="number" id="f-go" min="1" max="${rows.length}" value="${at+1}">`)+btn('go','Aller'))}
        ${col('Chercher dans cette œuvre',`<input id="f-inside" dir="auto" maxlength="100">`)}
        <div id="f-found"></div></details>
        <details><summary>Signets, notes et citation</summary>
          <div id="f-marks"></div>
          ${col('Note privée sur ce passage',`<textarea id="f-annotation" maxlength="2000" rows="3"></textarea>`)}
          ${row(btn('note','Enregistrer la note')+btn('cite','Préparer la citation'))}
          <div id="f-citation"></div></details>
      </div>`);
    renderVerse();
  }
  function renderVerse(){
    const p=rows[at],marked=reading.marks.includes(at),original=show!=='test'||reveal;
    const ar=/\p{Script=Arabic}/u.test(p.text);
    $('#f-verse').style.setProperty('--f-scale',size);
    $('#f-verse').innerHTML=`<small>Passage ${at+1} sur ${rows.length} ${p.refrain?'· Refrain':''}</small>
      <progress value="${at+1}" max="${rows.length}"></progress>`+
      (original&&show!=='translation'?`<p class="f-original" dir="auto" ${ar?'lang="ar"':''}>${e(p.text)}</p>`:'')+
      (show==='both'&&p.phonetic?`<em dir="auto">${e(p.phonetic)}</em>`:'')+
      (show!=='original'&&(p.translation||show==='translation')?`<p dir="auto">${e(p.translation||'Traduction absente de cette édition.')}</p>`:'')+
      (!original?btn('reveal','Révéler l’original'):'');
    const plan=$('[data-f=plan]');plan.dataset.v=String(at);
    WorkPractice.badge(plan,work,at).catch(err=>saying(err.message));
    const mark=$('[data-f=mark]');
    mark.textContent=marked?'Marqué':'Marquer';mark.setAttribute('aria-pressed',String(marked));
    $('[data-f=move][data-v="-1"]').disabled=at===0;
    $('[data-f=move][data-v="1"]').disabled=at===rows.length-1;
    $('#f-marks').innerHTML=row([...new Set([...reading.marks,...Object.keys(reading.notes).map(Number)])].sort((a,b)=>a-b).map(i=>btn('jump','N° '+(i+1)+(reading.notes[i]?' · note':''),i)).join('')||'<small>Aucun passage gardé</small>');
    $('#f-go').value=at+1;
    if($('#f-annotation').dataset.pos!==String(at)){
      $('#f-annotation').value=reading.notes[at]||'';
      $('#f-annotation').dataset.pos=String(at);
    }
    $('#f-notezone').textContent=reading.notes[at]?'Note personnelle · '+reading.notes[at]:'';
    $('#f-citation').replaceChildren();
  }
  const saveReading=()=>DB.put('reading',[work.id,work.rev],{...reading,at,rev:work.rev});
  function move(n){
    if(!Number.isInteger(n)||n<0||n>=rows.length)throw Error('Passage hors limites.');
    if($('#f-annotation').value!==(reading.notes[at]||'')){pause();throw Error('Enregistre ta note avant de changer de passage.')}
    priorJump=null;
    const rewind=$('[data-f=rewind]');if(rewind)rewind.hidden=true;
    at=n;reveal=false;renderVerse();saveReading().catch(err=>saying(err.message));
    if(n===rows.length-1)pause();
  }
  function pause(){
    clearInterval(turn);turn=null;
    const b=$('[data-f=play]');if(b)b.textContent='Défiler';
  }
  function cycle(){
    if(turn){pause();return}
    if(at===rows.length-1)move(0);
    stopVoice();
    $('[data-f=play]').textContent='Pause';
    turn=setInterval(()=>{try{move(at+1)}catch(err){pause();saying(err.message)}},timing*1000);
  }
  function match(input,live=false){
    const layer=live?'text':$('#f-match-layer').value;
    if(lookup?.layer!==layer)lookup={layer,find:Mentor.locator(rows,C,layer)};
    const {list,auto}=lookup.find(input,at),best=list[0],method=$('#f-auto').value;
    const held=$('[data-f=hold]').getAttribute('aria-pressed')==='true';
    const automatic=auto&&!held&&(method==='exact'||(method==='near'&&best.i===at+1));
    if(automatic&&best.i!==at){
      const start=at;move(best.i);priorJump=start;
      const back=$('[data-f=rewind]');back.hidden=false;back.textContent='Revenir au n° '+(start+1);
    }
    const header=held?'Suivi figé · propositions':automatic?'Extrait localisé':'Propositions à confirmer';
    const ambiguous=list.filter(x=>x.exact).length>1;
    const describe=x=>{
      const details=x.from===x.i?'':(x.from+1)+' → ';
      const neighbour=ambiguous?(rows[x.i+1]?.[layer]||'').slice(0,44):'';
      const first=details+(x.i+1)+' · '+rows[x.i][layer].slice(0,55);
      return btn('jump','<bdi>'+e(first)+'</bdi>'+(neighbour?'<small>Suite · <bdi>'+e(neighbour)+'</bdi></small>':''),x.i);
    };
    $('#f-choices').innerHTML=list.length?`<small>${header} · ${layer==='text'?'original':layer==='phonetic'?'phonétique':'traduction'}</small>`+
      row(list.map(describe).join('')):'<small>Aucun passage assez distinct. Essaie une phrase plus longue.</small>';
  }
  function directRule(){
    const held=$('[data-f=hold]').getAttribute('aria-pressed')==='true';
    $('#f-direct-rule').textContent=held?'Le texte reste en place. Le bouton du micro contrôle l’écoute.':
      ({manual:'Confirme chaque proposition. Pour un refrain, regarde la ligne suivante.',
        near:'Seul le passage suivant avance automatiquement, sur un extrait exact et unique.',
        exact:'Les extraits exacts et uniques autorisent un saut, même en arrière. Tu peux revenir au point précédent.'})[$('#f-auto').value];
  }
  let alarm,priorJump=null;
  function stopVoice(message='Microphone inactif'){
    const r=voice;voice=null;clearTimeout(alarm);
    if(r)try{r.abort()}catch{}
    if($('#f-voice')){$('#f-voice').textContent=message;$('[data-f=listen]').textContent='Démarrer le micro'}
  }
  function listen(){
    if(voice)return stopVoice();
    if(location.hash!=='#quran/live-intelligent'||document.hidden)return;
    const S=QuranLive.nativeClass();
    if(!S)throw Error('Modèle Android indisponible. Utilise la recherche par texte.');
    pause();
    const r=voice=new S();r.processLocally=true;
    $('#f-voice').textContent='Ouverture du micro…';
    $('[data-f=listen]').textContent='Arrêter le micro';
    r.onstart=()=>{if(voice===r)$('#f-voice').textContent='Écoute active · modèle local'};
    r.onresult=ev=>{
      if(voice!==r||document.hidden||location.hash!=='#quran/live-intelligent')return;
      const item=ev.results[ev.resultIndex];
      if(item.isFinal)try{match(String(item[0]?.transcript||'').slice(0,500),true)}catch(err){stopVoice(err.message)}
    };
    r.onerror=()=>{if(voice===r)stopVoice('Micro arrêté. Vérifie la permission et le modèle.')};
    alarm=setTimeout(()=>{if(voice===r)stopVoice('Limite de 30 minutes atteinte.')},1800000);
    try{r.start()}catch{stopVoice('Micro indisponible.')}
  }
let pending=null;
  function following(p,id){return p==='quran'&&id==='live-intelligent'&&queued!==null}
  async function loadPage(id,seq,follow){
    if(follow)id='l-'+queued;
    queued=null;
    const [list,saved]=await Promise.all([DB.all('books'),DB.all('templates')]);
    if(seq!==epoch)return;
    books=list;templates=saved;
    chosen=new Set([...chosen].filter(k=>books.some(b=>b.id===k&&b.status!=='withdrawn')));
    if(!id)return dashboard();
    if(id==='ajout')return importer();
    // Deep link from the workshops: #fonds/l-<id>~<n> opens the reader (or the listening room) at passage n.
    const deep=/^([la])-([^~]+)~(\d{1,5})$/.exec(id);
    if(deep){id=deep[1]+'-'+deep[2];pending={id:deep[2],i:Number(deep[3])}}
    const idKey=id.slice(2),b=books.find(x=>x.id===idKey);
    if(!b||!['d-','l-','m-','a-','r-'].includes(id.slice(0,2)))throw Error('Fiche introuvable.');
    const [v,savedPosition]=await Promise.all([DB.get('versions',[b.id,b.rev]),DB.get('reading',[b.id,b.rev])]);
    if(seq!==epoch)return;
    work=b;current=v;rows=C.passages(v.text,v.mode);
    if(b.status==='withdrawn'||id[0]==='d')return dossier(seq);
    if(id[0]==='m')return editorPage();
    reading=savedPosition||{marks:[],notes:{},at:0};
    at=Math.max(0,Math.min(rows.length-1,pending?.id===b.id?pending.i:reading.at));
    pending=null;
    if(id[0]==='r'){
      showPage(`<div class="f-top"><a class="t-inline" href="${detailLink(b)}">${icon('back',17)} Fiche</a>
        ${link(routeOf('l',b.id),'Relire l’œuvre')}</div><div id="wp-session"></div>`);
      return WorkPractice.open($('#wp-session'),b,rows,reading);
    }
    if(id[0]==='a'){
      const loaded=await DB.get('media',[b.id,b.rev]);
      if(seq!==epoch)return;
      let serial=loaded?.serial||0;
      showPage(`<div class="f-top"><a class="t-inline" href="${detailLink(b)}">${icon('back',17)} Fiche</a>
        <span>v${b.rev} · ${C.states[b.status]}</span></div><div id="f-room"></div>
        <p class="f-sub">Enregistre les modifications avant de quitter. Les médias restent liés à cette version. Le transfert JSON des fonds contient uniquement la notice et le texte.</p>`);
      room=ListeningRoom.create($('#f-room'),{
        work:v,media:loaded||MediaEdition.empty(b.sum),initial:at,
        persist:async value=>{await DB.storeMedia(b,value,serial);serial++},
        saveFile:(name,data,type)=>{
          if(nativeEdition&&!window.TurathSave)throw Error('Enregistrement Android indisponible.');
          download(name,data,type);
        },
        onPosition:i=>{
          if(b!==work||at===i)return;
          at=i;saveReading().catch(err=>{if(b===work)saying(err.message)});
        }
      });
      return;
    }
    readerPage(follow);
  }
  function mounted(p,id){
    if(room){room.close();room=null}
    epoch++;scan++;pause();stopVoice();lock=false;
    const follow=following(p,id);
    priorJump=null;concordance=null;lookup=null;transferPlan=null;stage=[];work=null;current=null;rows=null;reading=null;reveal=false;
    if(p!=='fonds'&&!follow){queued=null;pending=null;return}
    const seq=epoch;
    loadPage(id,seq,follow).catch(err=>{
      if(seq===epoch&&box())showPage(header('Atelier indisponible',err.message)+link('#home','Accueil'));
    });
  }
  async function run(action,value,element){
    const n=Number(value);
    switch(action){
      case 'shelf':{
        const [folder,author]=shelves()[n];
        filter={...initialFilter(),folder,author};offset=0;dashboard();anchor('#f-catalog');break;
      }
      case 'reset':filter=initialFilter();offset=0;dashboard();anchor('#f-catalog');break;
      case 'order':filter.order=filter.order==='recent'?'title':'recent';dashboard();anchor('#f-catalog');break;
      case 'page':offset+=n;results();anchor('#f-results');break;
      case 'scan':await searchText();break;
      case 'lexicon':await searchText(true);break;
      case 'c-close':offset=0;results();anchor('#f-catalog');break;
      case 'c-page':case 'c-delete':case 'c-audio':case 'c-add':case 'c-all':
        await concordance?.act(action,value,books,element);break;
      case 'clear':chosen.clear();results();break;
      case 'pack':await exportPack([...chosen]);break;
      case 'add':preset=n;location.hash='#fonds/ajout';break;
      case 'template':{
        const m=C.clean({...values('#f-import'),title:''});
        if(!m.folder||!m.author)throw Error('Renseigne le fonds et l’auteur du modèle.');
        await DB.put('templates',[m.folder,m.author],m);
        templates=await DB.all('templates');
        preset=C.folders.length+templates.findIndex(t=>t.folder===m.folder&&t.author===m.author);
        $('#f-preset').innerHTML=option(-1,'Nouveau dossier')+shelves().map((pair,i)=>option(i,titleOf(pair)+' · '+coord(pair),preset)).join('');
        $('[data-f=forget]').hidden=false;saying('Modèle conservé sur cet appareil.');break;
      }
      case 'forget':{
        const t=templates[preset-C.folders.length];
        if(!t)return;
        await DB.forget([t.folder,t.author]);
        $('#f-preset').options[preset+1].remove();
        templates.splice(preset-C.folders.length,1);preset=-1;
        $('#f-preset').value='-1';$('[data-f=forget]').hidden=true;
        saying('Modèle oublié. Les œuvres sont conservées.');break;
      }
      case 'preview':await preview();break;
      case 'save':await save();break;
      case 'integrity':{
        const orig=await DB.get('originals',work.id);
        const sum=await C.digest(await orig.file.arrayBuffer());
        saying(sum===orig.digest?'Empreinte de l’original inchangée.':'Attention, empreinte différente.');break;
      }
      case 'decide':{
        const next=C.transition(work,value,$('#f-who').value,$('#f-why').value);
        await DB.change(work,next);route();break;
      }
      case 'purge':
        if(work.status==='withdrawn'&&confirm('Supprimer définitivement cette œuvre, ses sources, versions et repères sur cet appareil ?')){
          await DB.change(work,null);filter=initialFilter();offset=0;location.hash='#fonds';
        }break;
      case 'revise':{const f=values('#f-edit');await revise(f,f.body,f.mode);break}
      case 'restore':{const v=await DB.get('versions',[work.id,n]);await revise(v.meta,v.text,v.mode);break}
      case 'diff':await diff(n);break;
      case 'copy':await copyBook();break;
      case 'carry':await previewTransfer(n);break;
      case 'merge':{
        const {items,rev,expected}=transferPlan;
        const chosen=[...document.querySelectorAll('#f-diff [data-keep]:checked')].map(x=>items[+x.dataset.keep]);
        const withMedia=!!$('#wp-duplicate')?.checked;
        if(!chosen.length&&!withMedia)throw Error('Choisis au moins un élément.');
        await DB.recover(work,chosen,rev,expected,withMedia);
        transferPlan=null;$('#f-diff').textContent='Repères copiés dans la version actuelle.';break;
      }
      case 'plan':{
        const b=work,index=at;
        const added=await WorkPractice.toggle(b,index);
        if(b===work){renderVerse();saying(added?'Passage ajouté aux révisions.':'Passage retiré du programme.')}
        break;
      }
      case 'export':await exportPack([work.id]);break;
      case 'hit':{
        const [id,i]=value.split('@');pending={id,i:+i};location.hash=routeOf('l',id);break;
      }
      case 'mark':reading.marks=reading.marks.includes(at)?reading.marks.filter(i=>i!==at):[...reading.marks,at];await saveReading();renderVerse();break;
      case 'reveal':reveal=true;renderVerse();break;
      case 'size':size=Math.max(.8,Math.min(2,size+n));$('#f-verse').style.setProperty('--f-scale',size);break;
      case 'move':move(at+n);break;
      case 'go':move(Number($('#f-go').value)-1);anchor('#f-verse');break;
      case 'jump':move(n);anchor('#f-verse');break;
      case 'play':cycle();break;
      case 'note':{
        const text=$('#f-annotation').value.trim();
        if(text)reading.notes[at]=text;else delete reading.notes[at];
        $('#f-annotation').value=text;await saveReading();renderVerse();saying(text?'Note enregistrée.':'Note retirée.');break;
      }
      case 'cite':{
        const m=work.meta;
        const cite=[rows[at].text,m.title,m.author,m.edition,m.source,'Passage '+(at+1)+' · v'+work.rev,'Attribution à vérifier'].filter(Boolean).join('\n');
        $('#f-citation').innerHTML=col('Citation privée à copier',`<textarea dir="auto" rows="6" readonly>${e(cite)}</textarea>`);
        $('#f-citation textarea').select();break;
      }
      case 'room':pending={id:work.id,i:at};location.hash=routeOf('a',work.id);break;
      case 'follow':queued=work.id;pending={id:work.id,i:at};location.hash='#quran/live-intelligent';break;
      case 'hold':{
        const held=element.getAttribute('aria-pressed')!=='true';
        element.setAttribute('aria-pressed',String(held));element.textContent=held?'Reprendre le suivi':'Figer le suivi';
        $('#f-choices').replaceChildren();directRule();break;
      }
      case 'rewind':
        if(priorJump!==null){
          move(priorJump);$('#f-auto').value='manual';directRule();$('#f-choices').replaceChildren();
        }break;
      case 'listen':listen();break;
      case 'match':match($('#f-phrase').value);break;
    }
  }
  main.addEventListener('submit',ev=>{if(ev.target.closest('#f-root'))ev.preventDefault()});
  main.addEventListener('click',async ev=>{
    const b=ev.target.closest('#f-root [data-f]');
    if(!b||lock)return;
    lock=true;
    const seq=epoch,form=$('#f-import'),busy=['preview','save'].includes(b.dataset.f);
    if(busy)form.inert=true;
    try{await run(b.dataset.f,b.dataset.v,b)}catch(err){if(seq===epoch)saying(err.message)}
    finally{if(seq===epoch)lock=false;if(busy)form.inert=false}
  });
  main.addEventListener('change',ev=>{
    const x=ev.target;if(!x.closest('#f-root'))return;
    if(x.id==='fc-layer'||x.id==='fc-method')results();
    if(x.dataset.fFilter){filter[x.dataset.fFilter]=x.value;offset=0;results()}
    if(x.dataset.pick){
      if(x.checked&&chosen.size>=40){x.checked=false;saying('Limite de 40 œuvres par transfert.');return}
      if(x.checked)chosen.add(x.dataset.pick);else chosen.delete(x.dataset.pick);
      transfer();
    }
    if(x.closest('#f-import'))invalidate();
    if(x.id==='f-preset'){preset=Number(x.value);fillTemplate(preset);$('[data-f=forget]').hidden=preset<C.folders.length}
    if(x.id==='f-auto'){directRule();$('#f-choices').replaceChildren()}
    if(x.id==='f-speed'){timing=Number(x.value);pause()}
    if(x.id==='f-layer'){show=x.value;reveal=false;renderVerse()}
  });
  main.addEventListener('input',ev=>{
    const x=ev.target;if(!x.closest('#f-root'))return;
    if(x.closest('#f-import'))invalidate();
    if(x.id==='f-query'){filter.q=x.value;offset=0;results()}
    if(x.id==='f-annotation')pause();
    if(x.id==='f-inside'){
      const out=[];
      if(C.norm(x.value))for(let i=0;i<rows.length&&out.length<25;i++){
        if(C.hits(line(rows[i]),x.value))out.push(btn('jump',e((i+1)+' · '+rows[i].text.slice(0,40)),i));
      }
      $('#f-found').innerHTML=row(out.join('')||(x.value?'Aucun résultat':''));
    }
  });
  window.addEventListener('pagehide',()=>{pause();stopVoice()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();stopVoice()}});
  document.addEventListener('click',ev=>{
    const a=ev.target.closest('a[href]');
    if(room?.dirty()&&a&&a.href!==location.href&&!confirm('Quitter sans enregistrer les changements de cette édition ?')){
      ev.preventDefault();ev.stopPropagation();
    }
  },true);
  const render=()=>'<section id="f-root" class="t-page" aria-label="Fonds privés"><p role="status">Ouverture des fonds…</p></section>';
  const invite=()=>utility('fonds','archive','Les fonds','Importer par auteur et tradition · relire une édition');
  return {mounted,following,render,invite};
})();
