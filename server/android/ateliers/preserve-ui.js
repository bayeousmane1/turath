/* Preservation tools: verifiable full backup, sealed works, signed packages, merge between devices,
   integrity audit, capacity measurement and recovery drill. Nothing leaves the device without a gesture. */
(()=>{
  'use strict';
  const K=AtKit,Z=Preserve,D=PreserveDB,S=AtStore,esc=K.esc;
  const FONDS='turath-fonds-v1',LS='#localStorage';
  const short=h=>h?String(h).slice(0,8):'—';
  // Store names in plain words; the technical name stays in the exported reports.
  const STORE={books:'œuvres',versions:'versions des textes',events:'journal des œuvres',originals:'fichiers d’origine',media:'médias',binary:'blocs de médias',
    reading:'positions de lecture',templates:'modèles',practice:'pratique',glossary:'glossaire',records:'fiches d’atelier',blobs:'fichiers d’atelier',meta:'réglages',items:'préférences'};
  const storeLabel=n=>STORE[n]||n;
  const dur=ms=>ms<1000?Math.max(1,Math.round(ms))+' ms':(ms/1000).toFixed(1).replace('.',',')+' s';
  const hashOnly=b=>Z.sha256(b);
  const checked=(ctx,sel,name)=>ctx.$$(`${sel} input[name="${name}"]:checked`).map(i=>i.value);
  const stamp=()=>new Date().toISOString().slice(0,16).replace(/[-:]/g,'').replace('T','-');
  const pad=n=>String(n).padStart(2,'0');
  const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
  const dbLabel=n=>n===LS?D.LABEL[LS]:D.label(n);
  const NEVER=new Set(['turath-ateliers-v1\u0000meta\u0000"device"']);
  const pw=(name,label,hint='')=>K.field(name,label,{type:'password',max:200,attrs:'autocomplete="off" spellcheck="false"',hint});

  // Every row of the chosen databases, in key order, encoded; the inventory is computed on the way.
  async function visit(names,{sink=hashOnly,onRow=null,tick=null}={}){
    const metas=[],inventory=[],skipped=[];let n=0;
    for(const name of names){
      if(name===LS){
        const hashes=[];
        for(const {key,value} of D.local()){
          const k=await Z.encode(key,sink),v=await Z.encode(value,sink);
          hashes.push(await Z.rowHash(k,v));if(onRow)await onRow(LS,'items',k,v);n++;
        }
        metas.push({name:LS,version:1,stores:[{name:'items',keyPath:null,autoIncrement:false,indexes:[]}]});
        inventory.push({db:LS,store:'items',count:hashes.length,digest:await Z.storeDigest(hashes)});
        continue;
      }
      const meta=await D.schema(name);metas.push(meta);
      for(const st of meta.stores){
        const hashes=[];
        await D.each(name,st.name,async(key,value)=>{
          let k,v;
          try{k=await Z.encode(key,sink);v=await Z.encode(value,sink)}
          catch(err){skipped.push({db:name,store:st.name,reason:err.message});return}
          hashes.push(await Z.rowHash(k,v));
          if(onRow)await onRow(name,st.name,k,v);
          if(++n%100===0&&tick)tick(n);
        });
        inventory.push({db:name,store:st.name,count:hashes.length,digest:await Z.storeDigest(hashes)});
      }
    }
    return {metas,inventory,skipped,rows:n};
  }
  async function makeBackup(names,pass,tick){
    const set=K.uid();let key=null,kdf=null;
    if(pass){const salt=crypto.getRandomValues(new Uint8Array(16));key=await Z.deriveKey(pass,salt);kdf={iterations:Z.ITERATIONS,salt:Z.b64(salt)}}
    const vol=Z.volumes({set,key});
    const res=await visit(names,{sink:vol.part,onRow:(db,store,k,v)=>vol.row(db,store,k,v),tick});
    const out=await vol.finish();
    const manifest={dbs:res.metas,inventory:res.inventory,skipped:res.skipped,rows:out.rows,parts:out.parts,device:await S.deviceId(),created:new Date().toISOString()};
    return {set,stamp:stamp(),sealed:!!key,manifest,volumes:out.volumes.map(v=>({...v,saved:false})),summary:await Z.summary({set,volumes:out.volumes,manifest,key,kdf}),summarySaved:false};
  }
  // Backup files arrive one by one or together; volumes are recognised by fingerprint.
  function collector(){
    const st={info:null,vols:new Map()};
    async function add(files){
      for(const f of files){
        const text=await K.readText(f,8*Z.MiB);
        let obj;try{obj=JSON.parse(text)}catch{throw Error(f.name+' : fichier illisible.')}
        if(obj?.schema==='turath-backup-1')st.info=Z.readSummary(text);
        else if(obj?.schema==='turath-backup-volume-1')st.vols.set(await Z.sha256(text),{text,set:obj.set,index:obj.index});
        else throw Error(f.name+' n’appartient pas à une sauvegarde TURÂTH.');
      }
    }
    function status(){
      if(!st.info)return {ready:false,total:0,have:0,missing:[],files:st.vols.size};
      const ok=new Set(st.info.volumes.filter(w=>st.vols.has(w.sha256)).map(w=>w.index));
      const missing=st.info.volumes.filter(w=>!ok.has(w.index)).map(w=>w.index);
      return {ready:!missing.length,total:st.info.volumes.length,have:ok.size,missing,foreign:[...st.vols.values()].filter(v=>v.set!==st.info.set).length,sealed:!!st.info.sealed,created:st.info.created};
    }
    const texts=()=>[...st.vols.values()].filter(v=>v.set===st.info.set).map(v=>v.text);
    return {st,add,status,texts};
  }
  async function openBackup(col,pass){
    const s=col.st.info;
    if(!s)throw Error('Ajoute le fichier « sommaire » de la sauvegarde.');
    const {manifest,key}=await Z.manifestOf(s,pass);
    const got=await Z.openVolumes(s,col.texts(),key);
    return {s,manifest,...got};
  }
  function pickerHtml(col,id){
    const st=col.status();
    const state=!st.total?`<p class="at-sub">${st.files?K.plural(st.files,'volume reçu','volumes reçus')+'. ':''}Ajoute le fichier « sommaire » puis chaque volume, ensemble ou l’un après l’autre.</p>`:
      `<p>${K.chip(st.ready?'Complète':'Incomplète',st.ready?'added':'warn')} Sauvegarde du ${esc(K.stamp(Date.parse(st.created)))} · ${st.have}/${st.total} ${st.total>1?'volumes':'volume'}${st.sealed?' · chiffrée':''}</p>
       ${st.missing.length?`<p class="at-sub">Manquant${st.missing.length>1?'s':''} : ${st.missing.slice(0,40).join(', ')}${st.missing.length>40?'…':''}</p>`:''}${st.foreign?`<p class="at-sub">${K.plural(st.foreign,'fichier ignoré','fichiers ignorés')} : autre sauvegarde.</p>`:''}`;
    return `<label class="at-file">Ajouter des fichiers de sauvegarde<input type="file" id="${id}" multiple accept="application/json,.json"></label>${state}
      ${st.sealed?pw('bkpass','Phrase de passe de la sauvegarde'):''}`;
  }
  function bindPicker(ctx,col,id,after){
    const input=ctx.$('#'+id);
    if(!input)return;
    input.addEventListener('change',()=>{
      const files=[...input.files];
      if(!files.length)return;
      col.add(files).then(after).catch(err=>ctx.say(err.message)).finally(()=>{try{input.value=''}catch{}});
    });
  }
  async function restorePlan(b){
    const groups=new Map();
    for(const [db,store,k,v] of b.rows){
      const id=Z.keyId(k);
      if(NEVER.has(db+'\u0000'+store+'\u0000'+id))continue;
      const g=db+'\u0000'+store;
      if(!groups.has(g))groups.set(g,[]);
      groups.get(g).push({id,hash:await Z.rowHash(k,v),k,v});
    }
    const present=new Set((await D.list()).map(d=>d.name)),out=[];
    for(const meta of b.manifest.dbs){
      const isLocal=meta.name===LS,exists=isLocal||present.has(meta.name);
      const device=exists&&!isLocal?new Map((await D.schema(meta.name)).stores.map(s=>[s.name,s])):null;
      for(const st of meta.stores){
        const rows=groups.get(meta.name+'\u0000'+st.name)||[],here=[];
        const mine=device?.get(st.name);
        let usable=isLocal||(!exists&&D.KNOWN[meta.name]===meta.version)||(!!mine&&JSON.stringify(mine.keyPath)===JSON.stringify(st.keyPath));
        let why=usable?'':!exists?'autre version de TURÂTH':'structure différente sur cet appareil';
        const add=async(key,value)=>{const k=await Z.encode(key,hashOnly),v=await Z.encode(value,hashOnly);here.push({id:Z.keyId(k),hash:await Z.rowHash(k,v)})};
        if(isLocal)for(const {key,value} of D.local())await add(key,value);
        else if(mine)await D.each(meta.name,st.name,add);
        out.push({db:meta.name,meta,store:st.name,exists,usable,why,plan:Z.plan(rows,here)});
      }
    }
    return out;
  }
  async function applyRestore(b,plans,choice){
    const byDb=new Map();
    for(const p of plans){
      const c=choice(p);
      if(!p.usable||!c.on)continue;
      const rows=[...p.plan.add,...(c.take?p.plan.conflict:[])];
      if(!rows.length)continue;
      if(!byDb.has(p.db))byDb.set(p.db,{meta:p.meta,puts:[]});
      for(const r of rows)byDb.get(p.db).puts.push({store:p.store,key:Z.decode(r.k,b.part),value:Z.decode(r.v,b.part)});
    }
    let written=0;
    for(const [db,{meta,puts}] of byDb){
      if(db===LS){for(const p of puts)D.setLocal(p.key,p.value);written+=puts.length;continue}
      await D.ensure(db,meta);
      written+=await D.write(db,{puts});
    }
    return {written,dbs:[...byDb.keys()]};
  }
  // Differences first; identical stores are folded so the table stays readable on a tablet.
  const invCell=x=>x?`${K.plural(x.count,'fiche')}${x.count?`<br><small><code>${esc(short(x.digest))}</code></small>`:''}`:'—';
  const invRows=rows=>rows.map(r=>`<tr data-store="${esc(r.db+'/'+r.store)}" class="${r.state==='identique'?'':'at-r-warn'}"><td>${esc(dbLabel(r.db))}<br><small>${esc(storeLabel(r.store))}</small></td><td>${invCell(r.saved)}</td><td>${invCell(r.current)}</td><td>${K.chip(r.state,r.state==='identique'?'added':'warn')}</td></tr>`).join('');
  function invTable(rows,{a='Sauvegarde',b='Cet appareil'}={}){
    const table=list=>`<div class="at-table-wrap"><table class="at-table at-inv"><thead><tr><th>Base · magasin</th><th>${esc(a)}</th><th>${esc(b)}</th><th>État</th></tr></thead><tbody>${invRows(list)}</tbody></table></div>`;
    const diff=rows.filter(r=>r.state!=='identique'),same=rows.filter(r=>r.state==='identique');
    if(!diff.length)return `<details><summary>${K.plural(same.length,'magasin identique','magasins identiques')}</summary>${table(same)}</details>`;
    return table(diff)+(same.length?`<details><summary>${K.plural(same.length,'autre magasin identique','autres magasins identiques')}</summary>${table(same)}</details>`:'');
  }
  const savedTable=inv=>`<div class="at-table-wrap"><table class="at-table at-inv"><thead><tr><th>Base · magasin</th><th>Fiches</th><th>Empreinte</th></tr></thead><tbody>
    ${inv.map(x=>`<tr><td>${esc(dbLabel(x.db))}<br><small>${esc(storeLabel(x.store))}</small></td><td>${x.count}</td><td><code>${esc(short(x.digest))}</code></td></tr>`).join('')}</tbody></table></div>`;
  async function inventoryOf(names){return (await visit(names)).inventory}

  // 91 · Full verifiable backup.
  Ateliers.tool({key:'sauvegarde',group:'preservation',no:[91],glyph:'▣',title:'Sauvegarde complète vérifiable',
    summary:'Tout sauvegarder hors ligne en volumes de 5 Mio, chiffrer si besoin, restaurer sur un second appareil et comparer les inventaires.',
    words:'sauvegarde restauration volumes inventaire carte mémoire second appareil empreinte chiffrement',
    intro:'Originaux, versions, preuves, repères, médias et ateliers sont copiés à l’identique. Chaque volume porte une empreinte ; la restauration ne remplace rien sans ton choix.',
    limits:'Les volumes sont des fichiers à ranger toi-même, un par un, sur une carte ou un autre support. L’outil ne remplace pas une seconde copie conservée ailleurs. Une restauration n’efface jamais les fiches présentes seulement sur cet appareil.',
    async mount(ctx){
      let made=null,opened=null,plans=null,compare=null,busy='',chosen=null,seal=false,restored=false;
      const col=collector();
      async function render(){
        const dbs=await D.list().catch(err=>{ctx.say(err.message);return []});
        const counts=await Promise.all(dbs.map(d=>D.counts(d.name).catch(()=>({}))));
        const local=D.local();
        let est=null;try{est=await navigator.storage?.estimate?.()}catch{}
        ctx.body().innerHTML=`<form class="at-panel" id="at-bk"><h2>Ce qui sera sauvegardé</h2>
            <fieldset class="at-checks"><legend>Bases de cet appareil</legend>
            ${dbs.map((d,i)=>{const n=Object.values(counts[i]).reduce((a,b)=>a+b,0);return `<label class="at-check"><input type="checkbox" name="db" value="${esc(d.name)}" ${(chosen?chosen.has(d.name):d.name!=='turath-mushaf-1')?'checked':''}> ${esc(d.label)} <small>· ${K.plural(n,'fiche')}</small></label>`}).join('')}
            <label class="at-check"><input type="checkbox" name="db" value="${LS}" ${!chosen||chosen.has(LS)?'checked':''}> ${esc(D.LABEL[LS])} <small>· ${K.plural(local.length,'réglage')}</small></label></fieldset>
            ${est?`<p class="at-sub">Espace utilisé par TURÂTH : ${esc(Z.size(est.usage||0))}${est.quota?' sur '+esc(Z.size(est.quota))+' autorisés':''}.</p>`:''}
            <label class="at-check"><input type="checkbox" name="seal" ${seal?'checked':''}> Chiffrer la sauvegarde avec une phrase de passe</label>
            <div class="at-cols">${pw('pass','Phrase de passe','Au moins quatre mots. Sans elle, la sauvegarde est illisible.')}${pw('pass2','Confirmer la phrase de passe')}</div>
            <div class="at-row">${K.btn('make','Préparer la sauvegarde',{primary:true})}<span class="at-sub" id="at-bk-progress" role="status">${esc(busy)}</span></div></form>
          ${made?`<section class="at-panel"><h2>Fichiers à enregistrer</h2>
            <p class="at-sub">${K.plural(made.volumes.length,'volume')} · ${esc(Z.size(made.volumes.reduce((a,v)=>a+v.bytes,0)))} · ${K.plural(made.manifest.rows,'fiche')} · ${K.plural(made.manifest.parts.count,'fichier binaire','fichiers binaires')}${made.sealed?' · chiffrée (AES-256-GCM)':''}</p>
            ${made.manifest.skipped.length?`<p class="at-warn">${K.plural(made.manifest.skipped.length,'fiche non sauvegardable','fiches non sauvegardables')} : ${esc(made.manifest.skipped.slice(0,3).map(x=>dbLabel(x.db)+' · '+x.store+' · '+x.reason).join(' ; '))}</p>`:''}
            <ol class="at-review">
              <li><strong>Sommaire</strong> ${made.summarySaved?K.chip('Enregistré','added'):''} ${K.btn('save-sum','Enregistrer')}</li>
              ${made.volumes.map(v=>`<li><strong>Volume ${v.index} sur ${made.volumes.length}</strong> <small>${esc(Z.size(v.bytes))} · ${esc(short(v.sha256))}</small> ${v.saved?K.chip('Enregistré','added'):''} ${K.btn('save-vol','Enregistrer',{value:v.index})}</li>`).join('')}
            </ol>
            <details><summary>Inventaire de la sauvegarde</summary>${savedTable(made.manifest.inventory)}</details></section>`:''}
          <section class="at-panel" id="at-bk-restore"><h2>Restaurer ou comparer</h2>${pickerHtml(col,'at-bk-files')}
            <div class="at-row">${K.btn('compare','Comparer les inventaires')}${K.btn('plan','Préparer la restauration',{primary:true})}</div></section>
          ${compare?`<section class="at-panel" id="at-bk-compare"><h2>Comparaison des inventaires</h2><p class="at-sub">${K.plural(compare.filter(r=>r.state==='identique').length,'magasin identique','magasins identiques')} sur ${compare.length}.</p>${invTable(compare)}
            ${restored?`<div class="at-row"><p class="at-sub">Les fonds restaurés apparaîtront dans les autres écrans après rechargement.</p>${K.btn('reload','Recharger l’application')}</div>`:''}</section>`:''}
          ${plans?`<form class="at-panel" id="at-bk-plan"><h2>Restauration proposée</h2>
            <p class="at-sub">Les fiches absentes de l’appareil sont ajoutées. Pour une fiche différente, choisis la version à garder. Rien n’est supprimé.</p>
            <div class="at-table-wrap"><table class="at-table"><thead><tr><th></th><th>Base · magasin</th><th>À ajouter</th><th>Identiques</th><th>Différentes</th><th>Seulement ici</th><th>Si différente</th></tr></thead><tbody>
            ${plans.map((p,i)=>`<tr data-store="${esc(p.db+'/'+p.store)}" class="${p.usable?'':'at-r-warn'}"><td>${p.usable?`<input type="checkbox" name="on" value="${i}" ${p.plan.add.length||p.plan.conflict.length?'checked':''} aria-label="Restaurer ${esc(dbLabel(p.db))}, ${esc(storeLabel(p.store))}">`:'—'}</td>
              <td>${esc(dbLabel(p.db))}<br><small>${esc(storeLabel(p.store))}${p.exists?'':' · base créée'}</small>${p.why?`<br><small>${esc(p.why)}</small>`:''}</td><td>${p.plan.add.length}</td><td>${p.plan.same}</td><td>${p.plan.conflict.length}</td><td>${p.plan.localOnly}</td>
              <td>${p.plan.conflict.length?`<select name="take-${i}" aria-label="Version à garder"><option value="keep">Garder cet appareil</option><option value="take">Prendre la sauvegarde</option></select>`:'—'}</td></tr>`).join('')}
            </tbody></table></div>${K.btn('restore','Restaurer la sélection',{primary:true})}</form>`:''}`;
        bindPicker(ctx,col,'at-bk-files',()=>render());
      }
      const progress=t=>{busy=t;const p=ctx.$('#at-bk-progress');if(p)p.textContent=t};
      ctx.on('make',async()=>{
        const names=checked(ctx,'#at-bk','db');
        if(!names.length)throw Error('Choisis au moins une base.');
        const f=ctx.form('#at-bk');
        chosen=new Set(names);seal=!!f.seal;
        let pass=null;
        if(f.seal){
          if(f.pass!==f.pass2)throw Error('Les deux phrases de passe diffèrent.');
          const s=Z.strength(f.pass);if(!s.ok)throw Error(s.advice);
          pass=f.pass;
        }
        progress('Lecture des bases…');
        made=await makeBackup(names,pass,n=>progress(K.plural(n,'fiche lue','fiches lues')+'…'));
        progress('');
        await render();
        ctx.say('Sauvegarde prête : enregistre le sommaire puis chaque volume.');
      });
      ctx.on('save-sum',async()=>{await K.save(`sauvegarde-${made.stamp}-${made.set.slice(0,8)}-sommaire`,'json',made.summary);made.summarySaved=true;await render();ctx.say('Sommaire transmis pour enregistrement.')});
      ctx.on('save-vol',async i=>{
        const v=made.volumes[Number(i)-1];
        await K.save(`sauvegarde-${made.stamp}-${made.set.slice(0,8)}-volume-${pad(v.index)}-sur-${pad(made.volumes.length)}`,'json',await v.blob.text());
        v.saved=true;await render();ctx.say('Volume '+v.index+' transmis pour enregistrement.');
      });
      const open=async()=>{
        const st=col.status();
        if(!st.total)throw Error('Ajoute le fichier « sommaire » de la sauvegarde.');
        if(!st.ready)throw Error('Il manque '+K.plural(st.missing.length,'volume')+' : '+st.missing.slice(0,12).join(', ')+'.');
        opened=await openBackup(col,ctx.$('#at-bk-restore input[name="bkpass"]')?.value||'');
        return opened;
      };
      ctx.on('compare',async()=>{
        const b=await open();
        const here=new Set((await D.list()).map(d=>d.name));
        const names=b.manifest.dbs.map(d=>d.name).filter(n=>n===LS||here.has(n));
        compare=Z.compareInventories(b.manifest.inventory,await inventoryOf(names));
        plans=null;restored=false;await render();ctx.$('#at-bk-compare')?.scrollIntoView({block:'start'});
        ctx.say(compare.every(r=>r.state==='identique')?'Inventaires identiques.':'Des différences existent : voir le tableau.');
      });
      ctx.on('plan',async()=>{const b=await open();plans=await restorePlan(b);compare=null;await render();ctx.$('#at-bk-plan')?.scrollIntoView({block:'start'});ctx.say('Plan de restauration prêt. Rien n’a encore été écrit.')});
      ctx.on('reload',()=>location.reload());
      ctx.on('restore',async()=>{
        const on=new Set(checked(ctx,'#at-bk-plan','on').map(Number));
        const f=ctx.form('#at-bk-plan');
        const res=await applyRestore(opened,plans,p=>{const i=plans.indexOf(p);return {on:on.has(i),take:f['take-'+i]==='take'}});
        const here=new Set((await D.list()).map(d=>d.name));
        const names=opened.manifest.dbs.map(d=>d.name).filter(n=>n===LS||here.has(n));
        compare=Z.compareInventories(opened.manifest.inventory.filter(x=>names.includes(x.db)),await inventoryOf(names));
        plans=null;restored=res.written>0;await render();ctx.$('#at-bk-compare')?.scrollIntoView({block:'start'});
        ctx.say(K.plural(res.written,'fiche restaurée','fiches restaurées')+'. L’inventaire ci-dessous a été recalculé.');
      });
      await render();
    }});

  // 92 · Sealed works at rest.
  const PARTS=[['books','key'],['originals','key'],['versions','range'],['events','range'],['reading','range'],['media','range'],['practice','range'],['glossary','range'],['binary','range']];
  const partRange=(how,id)=>how==='key'?IDBKeyRange.only(id):range(id);
  async function vaultKey(pass){
    const cfg=await S.get('coffre','config');
    if(!cfg)throw Error('Crée d’abord le coffre.');
    const key=await Z.deriveKey(pass,Z.unb64(cfg.data.salt),cfg.data.iterations);
    const ok=new TextDecoder().decode(await Z.unseal(key,cfg.data.check,'turath-coffre-check'));
    if(ok!=='turath-coffre-ok')throw Error('Phrase de passe incorrecte.');
    return key;
  }
  async function workRows(id,sink){
    const rows=[];
    for(const [store,how] of PARTS)for(const {key,value} of await D.rows(FONDS,store,partRange(how,id)))rows.push([store,await Z.encode(key,sink),await Z.encode(value,sink)]);
    return rows;
  }
  // Standalone page: its own script and style are pinned by hash and it may reach no network.
  async function recoveryPage(){
    const js=[
      "const $=s=>document.querySelector(s),enc=new TextEncoder(),dec=new TextDecoder();",
      "const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));",
      "$('#go').onclick=async()=>{const out=$('#out');out.textContent='';try{",
      "if(!window.crypto||!crypto.subtle)throw Error('Déchiffrement impossible dans ce navigateur : ouvre ce fichier dans un navigateur récent.');",
      "const f=$('#file').files[0];if(!f)throw Error('Choisis le fichier du coffre.');",
      "const vault=JSON.parse(await f.text());if(vault.schema!=='turath-coffre-export-1')throw Error('Ce fichier n’est pas un export de coffre TURÂTH.');",
      "const base=await crypto.subtle.importKey('raw',enc.encode($('#pass').value.normalize('NFC')),'PBKDF2',false,['deriveKey']);",
      "const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(vault.config.salt),iterations:vault.config.iterations},base,{name:'AES-GCM',length:256},false,['decrypt']);",
      "for(const e of vault.entries){let plain;",
      "try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(e.box.iv),additionalData:enc.encode('turath-scelle:'+e.book)},key,unb64(e.box.data))}catch(x){throw Error('Phrase de passe incorrecte ou fichier altéré.')}",
      "const obj=JSON.parse(dec.decode(plain)),str=v=>typeof v==='string'?v:v&&v.$t==='str'?dec.decode(unb64(obj.parts[v.h])):'';",
      "const li=document.createElement('li');li.append(e.label+' : ');",
      "const link=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.textContent=name;li.append(a,' ')};",
      "link('dossier-'+e.book.slice(0,8)+'.json',dec.decode(plain),'application/json');",
      "for(const r of obj.rows){const v=r[2];if(r[0]==='versions'&&v&&v.text!==undefined)link('texte-'+e.book.slice(0,8)+'-v'+v.rev+'.txt',str(v.text),'text/plain;charset=utf-8')}",
      "out.append(li)}}catch(err){const p=document.createElement('p');p.textContent=err.message;out.append(p)}};"
    ].join('\n');
    const css='body{font:17px/1.6 system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#16312a}input,button{font:inherit;padding:10px;margin:6px 0;display:block;width:100%;box-sizing:border-box}button{background:#115848;color:#fff;border:0;border-radius:10px}code{background:#f3efe4;padding:2px 5px}';
    const pin=async t=>'\'sha256-'+btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))))+'\'';
    const csp=`default-src 'none'; script-src ${await pin(js)}; style-src ${await pin(css)}; connect-src 'none'; form-action 'none'; base-uri 'none'`;
    return `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Récupération du coffre TURÂTH</title>
<style>${css}</style>
<h1>Récupération du coffre TURÂTH</h1>
<p>Cette page fonctionne hors ligne, sans TURÂTH. Choisis l’export du coffre (<code>TURATH-coffre-….json</code>), saisis la phrase de passe, puis télécharge les dossiers déchiffrés.</p>
<label>Export du coffre<input type="file" id="file" accept=".json,application/json"></label>
<label>Phrase de passe<input type="password" id="pass" autocomplete="off"></label>
<button id="go" type="button">Déchiffrer</button><ol id="out"></ol>
<h2>Procédé, pour un technicien</h2>
<p>Clé : PBKDF2-HMAC-SHA-256 sur la phrase de passe normalisée NFC en UTF-8, sel et nombre d’itérations indiqués dans <code>config</code>, 256 bits. Chiffrement : AES-256-GCM, vecteur <code>box.iv</code>, données <code>box.data</code> (base64, étiquette de 16 octets à la fin), données associées <code>turath-scelle:</code> suivi de l’identifiant <code>book</code>. Le contenu déchiffré est un JSON <code>turath-scelle-1</code> : lignes exactes des magasins du fonds et parties binaires en base64, nommées par leur SHA-256.</p>
${'<scr'+'ipt>'}${js}${'</scr'+'ipt>'}</html>`;
  }
  Ateliers.tool({key:'coffre',group:'preservation',no:[92],glyph:'⚿',title:'Coffre des fonds sensibles',
    summary:'Sceller une œuvre sensible par chiffrement, la retirer des fonds en clair, tester la récupération et garder un outil de secours autonome.',
    words:'chiffrement coffre scellé sensible phrase de passe récupération aes',
    intro:'Une œuvre scellée est chiffrée avec ta phrase de passe (PBKDF2 et AES-256-GCM de WebCrypto), vérifiée, puis retirée des fonds en clair. Elle revient à l’identique quand tu la rouvres.',
    limits:'Le coffre protège contre la lecture par quelqu’un qui utilise la tablette déverrouillée ou qui obtient une sauvegarde. Il ne protège pas d’un logiciel espion. Une phrase de passe perdue rend les scellés définitivement illisibles : personne ne peut la retrouver.',
    async mount(ctx){
      let report='';
      async function render(){
        const [cfg,sealed,works,test]=await Promise.all([S.get('coffre','config'),S.list('scelle'),AtSources.works(),S.meta('coffre-test')]);
        if(!cfg){
          ctx.body().innerHTML=`<form class="at-panel" id="at-vault-new"><h2>Créer le coffre</h2>
            <p>La phrase de passe n’est enregistrée nulle part. Écris-la sur papier et range-la loin de la tablette.</p>
            <div class="at-cols">${pw('pass','Phrase de passe','Au moins quatre mots, ou 12 caractères variés.')}${pw('pass2','Confirmer')}</div>
            ${K.btn('create','Créer le coffre',{primary:true})}</form>`;
          return;
        }
        ctx.body().innerHTML=`<form class="at-panel" id="at-seal"><h2>Sceller une œuvre</h2>
            ${works.length?`${K.select('work','Œuvre des fonds',works.map(b=>[b.id,AtSources.label(b)]))}
            ${K.field('label','Nom visible du dossier scellé',{max:120,value:'Dossier scellé du '+new Date().toLocaleDateString('fr-FR'),hint:'Ce nom reste lisible. Évite d’y mettre le titre si celui-ci est sensible.'})}
            ${pw('pass','Phrase de passe du coffre')}
            ${K.btn('seal','Chiffrer, vérifier puis retirer des fonds',{primary:true})}`:K.empty('Aucune œuvre en clair dans les fonds.')}</form>
          <section class="at-panel" id="at-sealed"><h2>Dossiers scellés</h2>
            ${sealed.length?`<ol class="at-review">${sealed.map(r=>`<li><strong dir="auto">${esc(r.data.label)}</strong> <small>${esc(K.stamp(r.data.at))} · ${esc(Z.size(r.data.box.bytes))} · ${K.plural(r.data.rows,'fiche')}</small> ${K.btn('unseal','Rouvrir dans les fonds',{value:r.id})}</li>`).join('')}</ol>`:K.empty('Aucun dossier scellé.')}
            ${pw('vpass','Phrase de passe du coffre')}
            <div class="at-row">${K.btn('test','Tester la récupération')}${K.btn('export','Exporter le coffre (JSON chiffré)')}${K.btn('kit','Exporter l’outil de récupération (HTML)')}</div>
            <p class="at-sub" id="at-vault-test">${esc(report||(test?'Dernier test : '+K.stamp(test.at)+' · '+test.text:'Aucun test de récupération enregistré.'))}</p></section>`;
      }
      ctx.on('create',async()=>{
        const f=ctx.form('#at-vault-new');
        if(f.pass!==f.pass2)throw Error('Les deux phrases de passe diffèrent.');
        const s=Z.strength(f.pass);if(!s.ok)throw Error(s.advice);
        const salt=crypto.getRandomValues(new Uint8Array(16)),key=await Z.deriveKey(f.pass,salt);
        await S.save('coffre',{salt:Z.b64(salt),iterations:Z.ITERATIONS,check:await Z.seal(key,'turath-coffre-ok','turath-coffre-check'),created:new Date().toISOString()},{id:'config',title:'Coffre'});
        await render();ctx.say('Coffre créé. '+s.advice);
      });
      ctx.on('seal',async()=>{
        const f=ctx.form('#at-seal'),key=await vaultKey(f.pass);
        const [{value:book}={}]=await D.rows(FONDS,'books',IDBKeyRange.only(f.work));
        if(!book)throw Error('Œuvre introuvable. Recharge la page.');
        const label=K.text(f.label,120,{required:true,label:'Le nom du dossier'});
        const m=Z.memory(),rows=await workRows(book.id,m.sink);
        const box=await Z.sealBundle(key,book.id,rows,m.parts);
        const back=await Z.openBundle(key,book.id,box);
        for(let i=0;i<rows.length;i++)if(await Z.rowHash(back.rows[i][1],back.rows[i][2])!==await Z.rowHash(rows[i][1],rows[i][2]))throw Error('Vérification du scellé impossible. Rien n’a été retiré.');
        await S.save('scelle',{label,book:book.id,rev:book.rev,at:Date.now(),rows:rows.length,box},{title:label});
        await D.write(FONDS,{dels:PARTS.map(([store,how])=>({store,range:partRange(how,book.id)})),
          guard:{stores:['books'],check:(s,abort,go)=>{const r=s('books').get(book.id);r.onsuccess=()=>{if(r.result?.seq!==book.seq)return abort('La fiche a changé pendant le scellement. Le scellé est gardé, la version en clair aussi.');go()}}}});
        await render();ctx.say('Œuvre scellée, vérifiée et retirée des fonds en clair.');
      });
      ctx.on('unseal',async id=>{
        const rec=await S.get('scelle',id),key=await vaultKey(ctx.$('#at-sealed input[name="vpass"]').value);
        const {rows,part}=await Z.openBundle(key,rec.data.book,rec.data.box);
        if((await D.rows(FONDS,'books',IDBKeyRange.only(rec.data.book))).length)throw Error('Cette œuvre est déjà présente dans les fonds.');
        await D.write(FONDS,{puts:rows.map(([store,k,v])=>({store,key:Z.decode(k,part),value:Z.decode(v,part)}))});
        const again=await workRows(rec.data.book,hashOnly);
        if(again.length!==rows.length)throw Error('Réintégration incomplète : le scellé est conservé.');
        await S.remove('scelle',rec.id,rec.rev);
        await render();ctx.say('Œuvre réintégrée dans les fonds à l’identique.');
      });
      ctx.on('test',async()=>{
        const key=await vaultKey(ctx.$('#at-sealed input[name="vpass"]').value),list=await S.list('scelle');
        let ok=0;const bad=[];
        for(const r of list){try{await Z.openBundle(key,r.data.book,r.data.box);ok++}catch(err){bad.push(r.data.label+' : '+err.message)}}
        const text=bad.length?K.plural(bad.length,'dossier illisible','dossiers illisibles')+' · '+bad.join(' ; '):(list.length?K.plural(ok,'dossier déchiffré et vérifié','dossiers déchiffrés et vérifiés'):'phrase de passe vérifiée, aucun dossier scellé');
        await S.meta('coffre-test',{at:Date.now(),text});
        report='Test du '+K.stamp(Date.now())+' · '+text;
        await render();ctx.say(bad.length?'Le test a trouvé un problème.':'Récupération vérifiée.');
      });
      ctx.on('export',async()=>{
        const cfg=await S.get('coffre','config'),list=await S.list('scelle');
        await K.save('coffre-'+stamp(),'json',JSON.stringify({schema:'turath-coffre-export-1',created:new Date().toISOString(),
          config:{salt:cfg.data.salt,iterations:cfg.data.iterations,check:cfg.data.check},entries:list.map(r=>({label:r.data.label,book:r.data.book,rev:r.data.rev,at:r.data.at,rows:r.data.rows,box:r.data.box}))}));
        ctx.say('Coffre exporté. Il reste chiffré.');
      });
      ctx.on('kit',async()=>{await K.save('recuperation-coffre','html',await recoveryPage());ctx.say('Outil de récupération exporté : il fonctionne sans TURÂTH, dans un navigateur.')});
      await render();
    }});

  // 98 · Signed collection packages carried offline.
  const fpId=fp=>fp.replace(/\s/g,'');
  async function trustedList(){return (await S.list('emetteur')).map(r=>({fingerprint:r.data.fingerprint,status:r.data.status,name:r.data.name,id:r.id,rev:r.rev}))}
  Ateliers.tool({key:'paquets',group:'preservation',no:[98],glyph:'✍',title:'Paquets signés hors réseau',
    summary:'Signer une collection pour la transporter sur carte mémoire, reconnaître l’émetteur autorisé et appliquer ses retraits.',
    words:'signature paquet émetteur carte mémoire retrait clé publique ecdsa distribution',
    intro:'Ton identité d’émetteur est une paire de clés ECDSA P-256 ; la clé privée reste chiffrée par ta phrase de passe. Un paquet reçu n’entre dans les fonds que si sa signature est valide et son émetteur reconnu.',
    limits:'Reconnaître un émetteur suppose de comparer son empreinte avec lui, de vive voix ou sur un document papier. L’outil ne transmet rien : le paquet voyage par carte mémoire ou par un partage que tu choisis.',
    async mount(ctx){
      let received=null,file=null;
      async function render(){
        const [me,trusted,sent,regs,works]=await Promise.all([S.get('identite','moi'),trustedList(),S.list('paquet-emis'),S.list('paquet-recu'),AtSources.works()]);
        const published=new Map();
        for(const p of [...sent].reverse()){for(const it of p.data.items)published.set(it.id,it);for(const w of p.data.withdrawals)published.delete(w.id)}
        ctx.body().innerHTML=`${me?`<section class="at-panel"><h2>Mon identité d’émetteur</h2>
            <dl class="at-dl"><dt>Nom</dt><dd dir="auto">${esc(me.data.name)}</dd><dt>Empreinte</dt><dd><code>${esc(me.data.fingerprint)}</code></dd><dt>Paquets signés</dt><dd>${sent.length}</dd></dl>
            ${K.btn('card','Exporter ma carte d’émetteur')}</section>`:
          `<form class="at-panel" id="at-id"><h2>Créer mon identité d’émetteur</h2>${K.field('name','Nom de l’émetteur (personne ou institution)',{max:120})}
            <div class="at-cols">${pw('pass','Phrase de passe de signature')}${pw('pass2','Confirmer')}</div>${K.btn('mkid','Créer les clés',{primary:true})}</form>`}
          ${me?`<form class="at-panel" id="at-pkg"><h2>Composer un paquet</h2>${K.field('title','Titre du paquet',{max:200})}
            <fieldset class="at-checks"><legend>Œuvres à transmettre (40 au plus)</legend>${works.length?works.map(b=>`<label class="at-check"><input type="checkbox" name="w" value="${esc(b.id)}"> <span dir="auto">${esc(AtSources.label(b))}</span></label>`).join(''):K.empty('Aucune œuvre dans les fonds.')}</fieldset>
            ${published.size?`<fieldset class="at-checks"><legend>Retirer des œuvres déjà publiées</legend>${[...published.values()].map(it=>`<label class="at-check"><input type="checkbox" name="wd" value="${esc(it.id)}"> <span dir="auto">${esc(it.title)}</span></label>`).join('')}</fieldset>${K.field('reason','Motif du retrait',{max:500})}`:''}
            ${K.area('note','Note pour les destinataires',{rows:2,max:2000})}${pw('pass','Phrase de passe de signature')}
            ${K.btn('sign','Signer et enregistrer le paquet',{primary:true})}</form>`:''}
          <section class="at-panel" id="at-recv"><h2>Recevoir un paquet</h2>${K.filePick('pkg','Choisir un paquet signé','application/json,.json')}
            ${received?verdict(received):''}</section>
          <section class="at-panel" id="at-trust"><h2>Émetteurs reconnus</h2>
            ${trusted.length?`<ol class="at-review">${trusted.map(t=>`<li><strong dir="auto">${esc(t.name)}</strong> <code>${esc(t.fingerprint)}</code> ${K.chip(t.status==='revoque'?'Révoqué':'Reconnu',t.status==='revoque'?'warn':'added')} ${t.status==='revoque'?'':K.btn('revoke','Révoquer',{value:t.id})}</li>`).join('')}</ol>`:K.empty('Aucun émetteur reconnu.')}
            ${K.filePick('card-in','Ajouter une carte d’émetteur','application/json,.json')}<div id="at-card-check"></div></section>
          ${regs.length?`<section class="at-panel"><h2>Paquets intégrés</h2><ol class="at-review">${regs.map(r=>`<li><strong dir="auto">${esc(r.data.issuer)}</strong> <small>dernier paquet n° ${r.data.lastSeq} · ${K.plural(Object.values(r.data.items).filter(x=>!x.withdrawn).length,'œuvre active','œuvres actives')} · ${K.plural(Object.values(r.data.items).filter(x=>x.withdrawn).length,'retrait')}</small></li>`).join('')}</ol></section>`:''}`;
      }
      function verdict(r){
        const c=r.check,p=r.plan;
        const head=`<div class="${c.trusted?'at-ok':'at-warn'}"><p><strong>${c.valid?'Signature valide':'Signature refusée'}</strong> · émetteur « ${esc(c.issuer)} » · <code>${esc(c.fingerprint)}</code> · ${c.status==='confiance'?'reconnu':c.status==='revoque'?'révoqué':'inconnu'}</p>
          ${c.reason?`<p>${esc(c.reason)}</p>`:''}<p class="at-sub">Paquet n° ${c.payload.seq} · ${esc(c.payload.title)} · ${K.plural(c.payload.items.length,'œuvre')} · ${K.plural(c.payload.withdrawals.length,'retrait')}</p></div>`;
        if(!c.trusted)return head+`<p>${c.valid?'Ajoute d’abord la carte de cet émetteur, après avoir comparé son empreinte avec lui. Rien n’a été intégré.':'Ce paquet ne sera pas intégré.'}</p>`;
        const li=(t,list)=>list.length?`<h3>${esc(t)}</h3><ul>${list.join('')}</ul>`:'';
        return head+(p.stale?'<p class="at-warn">Ce paquet est plus ancien que le dernier reçu de cet émetteur : ses œuvres retirées ne reviendront pas.</p>':'')+
          li('À ajouter',p.add.map(i=>`<li dir="auto">${esc(i.meta.title)}</li>`))+li('Nouvelle version',p.update.map(u=>`<li dir="auto">${esc(u.item.meta.title)}</li>`))+
          li('Déjà à jour',p.same.map(i=>`<li dir="auto">${esc(i.meta.title)}</li>`))+li('Retraits à appliquer',p.withdraw.map(w=>`<li>${esc(w.known.title||w.id)} · ${esc(w.reason)}</li>`))+
          li('Bloqué (retiré plus tard par l’émetteur)',p.blocked.map(i=>`<li dir="auto">${esc(i.meta.title)}</li>`))+
          (p.add.length||p.update.length||p.withdraw.length?K.btn('integrate','Intégrer dans les fonds',{primary:true}):'<p>Rien à intégrer.</p>');
      }
      ctx.on('mkid',async()=>{
        const f=ctx.form('#at-id');
        if(f.pass!==f.pass2)throw Error('Les deux phrases de passe diffèrent.');
        const s=Z.strength(f.pass);if(!s.ok)throw Error(s.advice);
        const id=await Z.identity(f.name,f.pass);
        await S.save('identite',id,{id:'moi',title:id.name});
        await S.save('emetteur',{...Z.card(id),status:'confiance',added:new Date().toISOString(),self:true},{id:fpId(id.fingerprint),title:id.name});
        await render();ctx.say('Clés créées. Exporte ta carte et transmets-la aux destinataires.');
      });
      ctx.on('card',async()=>{const me=await S.get('identite','moi');await K.save('emetteur-'+me.data.name,'json',JSON.stringify(Z.card(me.data)));ctx.say('Carte exportée : elle ne contient que la clé publique.')});
      ctx.file('card-in',async f=>{
        const c=await Z.readCard(JSON.parse(await K.readText(f,64*1024)));
        ctx.$('#at-card-check').innerHTML=`<div class="at-warn"><p>Carte de « ${esc(c.name)} ». Compare cette empreinte avec l’émetteur, de vive voix ou sur papier :</p><p><code>${esc(c.fingerprint)}</code></p>
          <label class="at-check"><input type="checkbox" name="compared"> J’ai comparé l’empreinte avec l’émetteur</label>${K.btn('trust','Reconnaître cet émetteur',{primary:true})}</div>`;
        file=c;
      });
      ctx.on('trust',async()=>{
        if(!file)throw Error('Choisis d’abord une carte d’émetteur.');
        if(!ctx.$('#at-card-check input[name="compared"]').checked)throw Error('Coche la case après avoir comparé l’empreinte.');
        const old=await S.get('emetteur',fpId(file.fingerprint));
        await S.save('emetteur',{...file,status:'confiance',added:new Date().toISOString()},{id:fpId(file.fingerprint),rev:old?.rev||0,title:file.name});
        file=null;received=null;await render();ctx.say('Émetteur reconnu.');
      });
      ctx.on('revoke',async id=>{const r=await S.get('emetteur',id);await S.save('emetteur',{...r.data,status:'revoque',revoked:new Date().toISOString()},{id,rev:r.rev,title:r.title});await render();ctx.say('Émetteur révoqué : ses paquets ne seront plus intégrés.')});
      ctx.on('sign',async()=>{
        const f=ctx.form('#at-pkg'),me=await S.get('identite','moi');
        const ids=checked(ctx,'#at-pkg','w'),wd=checked(ctx,'#at-pkg','wd');
        const books=(await AtSources.works()).filter(b=>ids.includes(b.id));
        const items=[];
        for(const b of books){const v=await FondsStore.get('versions',[b.id,b.rev]);items.push({id:b.id,meta:b.meta,mode:v.mode,text:v.text})}
        const sent=await S.list('paquet-emis'),seq=sent.reduce((a,r)=>Math.max(a,r.data.seq),0)+1;
        const priv=await Z.unlock(me.data,f.pass);
        const titleOf=new Map();for(const p of sent)for(const it of p.data.items)titleOf.set(it.id,it.title);
        const text=await Z.makePackage(me.data,priv,{title:f.title,note:f.note,seq,items,withdrawals:wd.map(id=>({id,reason:f.reason}))});
        const payload=JSON.parse(text).payload;
        await S.save('paquet-emis',{seq,id:payload.id,title:payload.title,at:Date.now(),items:payload.items.map(i=>({id:i.id,title:i.meta.title,sha256:i.sha256})),withdrawals:payload.withdrawals.map(w=>({...w,title:titleOf.get(w.id)||w.id}))},{title:payload.title});
        await K.save('paquet-'+payload.title+'-n'+seq,'json',text);
        await render();ctx.say('Paquet n° '+seq+' signé.');
      });
      ctx.file('pkg',async f=>{
        const text=await K.readText(f,8*Z.MiB),check=await Z.checkPackage(text,await trustedList());
        const reg=await S.get('paquet-recu',fpId(check.fingerprint));
        received={check,reg,plan:check.trusted?Z.reconcile(check.payload,reg?.data):null};
        await render();ctx.$('#at-recv')?.scrollIntoView({block:'start'});
        ctx.say(check.trusted?'Paquet vérifié. Relis le plan avant d’intégrer.':check.valid?'Émetteur non reconnu : rien n’est intégré.':'Signature refusée.');
      });
      ctx.on('integrate',async()=>{
        const {check,plan}=received,reg=await S.get('paquet-recu',fpId(check.fingerprint));
        if(reg&&(reg.rev!==(received.reg?.rev)))throw Error('Un autre paquet de cet émetteur vient d’être intégré. Choisis à nouveau le fichier.');
        const items={...(reg?.data.items||{})},p=check.payload,origin=' · paquet signé de '+check.issuer+' ('+check.fingerprint.slice(0,9)+'), n° '+p.seq;
        const books=await FondsStore.all('books'),byKey=new Map(books.map(b=>[b.key,b]));
        const pairs=[];let linked=0;
        const prep=it=>FondsCore.prepare({...it.meta,source:String(it.meta.source||'').slice(0,1800)+origin},it.text,it.mode);
        for(const it of plan.add){
          const pr=await prep(it),same=byKey.get(pr.key)||books.find(b=>b.sum===pr.sum&&b.meta.title===pr.meta.title&&b.meta.author===pr.meta.author);
          if(same){items[it.id]={sha256:it.sha256,bookId:same.id,title:it.meta.title};linked++;continue}
          const {book,version}=FondsCore.record(pr);pairs.push({book,version});items[it.id]={sha256:it.sha256,bookId:book.id,title:it.meta.title};
        }
        if(pairs.length)await FondsStore.importBatch(pairs);
        for(const {item,known} of plan.update){
          const old=(await FondsStore.all('books')).find(b=>b.id===known.bookId),pr=await prep(item);
          if(!old){const {book,version}=FondsCore.record(pr);await FondsStore.importBatch([{book,version}]);items[item.id]={sha256:item.sha256,bookId:book.id,title:item.meta.title};continue}
          const base=old.status==='withdrawn'?FondsCore.transition(old,'draft'):old;
          const {book,version}=FondsCore.record(pr,base);
          await FondsStore.change(old,book,version);
          items[item.id]={sha256:item.sha256,bookId:book.id,title:item.meta.title};
        }
        for(const w of plan.withdraw){
          const old=(await FondsStore.all('books')).find(b=>b.id===w.known.bookId);
          if(old&&old.status!=='withdrawn')await FondsStore.change(old,FondsCore.transition(old,'withdrawn',check.issuer,'Retrait publié par l’émetteur : '+w.reason));
          items[w.id]={...w.known,withdrawn:true,reason:w.reason};
        }
        const history=[...(reg?.data.history||[]),{seq:p.seq,id:p.id,title:p.title,at:Date.now(),added:plan.add.length-linked,linked,updated:plan.update.length,withdrawn:plan.withdraw.length}];
        await S.save('paquet-recu',{issuer:check.issuer,fingerprint:check.fingerprint,lastSeq:Math.max(reg?.data.lastSeq||0,p.seq),items,history},{id:fpId(check.fingerprint),rev:reg?.rev||0,title:check.issuer});
        received=null;await render();
        ctx.say('Paquet intégré : '+[K.plural(plan.add.length-linked,'œuvre ajoutée','œuvres ajoutées'),linked?K.plural(linked,'œuvre déjà présente rattachée','œuvres déjà présentes rattachées'):'',K.plural(plan.update.length,'nouvelle version','nouvelles versions'),K.plural(plan.withdraw.length,'retrait appliqué','retraits appliqués')].filter(Boolean).join(', ')+'.');
      });
      await render();
    }});

  // 93 · Merge between devices, keeping both variants of a conflict.
  const brief=v=>{const s=v===undefined?'(supprimé)':typeof v==='string'?v:JSON.stringify(v);return s.length>160?s.slice(0,159)+'…':s};
  Ateliers.tool({key:'fusion',group:'preservation',no:[93],glyph:'⇄',title:'Fusion entre appareils',
    summary:'Échanger les ateliers entre deux tablettes hors ligne, voir la fusion proposée et garder les deux variantes d’un conflit.',
    words:'synchronisation fusion conflit variantes appareils hors ligne vecteur de version',
    intro:'Chaque fiche d’atelier porte un vecteur de version. À la réception, les fiches nouvelles ou plus récentes sont proposées ; deux modifications concurrentes donnent une fusion champ par champ et les deux variantes sont gardées.',
    limits:'La fusion concerne les fiches des ateliers. Les fonds voyagent par la sauvegarde ou par les paquets signés. Les clés privées, scellés et fichiers binaires ne sont jamais envoyés par cet outil.',
    async mount(ctx){
      let plan=null,incoming=null;
      const KIND=r=>r.kind;
      async function render(){
        const [all,variants,me,name]=await Promise.all([S.everything(),S.list('variante'),S.deviceId(),S.meta('device-name')]);
        const kinds=new Map();for(const r of all)if(!Z.INTERNAL.has(r.kind))kinds.set(r.kind,(kinds.get(r.kind)||0)+1);
        ctx.body().innerHTML=`<form class="at-panel" id="at-sync-out"><h2>Envoyer vers un autre appareil</h2>
            ${K.field('device','Nom de cet appareil',{value:name||'',max:60,hint:'Par exemple « Tablette du bureau ». Il aide à reconnaître l’envoi ; identifiant technique : '+me+'.'})}
            ${kinds.size?`<fieldset class="at-checks"><legend>Fiches à envoyer</legend>${[...kinds].sort((a,b)=>K.kindLabel(a[0]).localeCompare(K.kindLabel(b[0]),'fr')).map(([k,n])=>`<label class="at-check"><input type="checkbox" name="k" value="${esc(k)}" checked> ${esc(K.kindLabel(k))} <small>· ${n}</small></label>`).join('')}</fieldset>${K.btn('send','Préparer l’envoi',{primary:true})}`:K.empty('Aucune fiche d’atelier à envoyer.')}</form>
          <section class="at-panel" id="at-sync-in"><h2>Recevoir</h2>${K.filePick('sync','Choisir un envoi d’un autre appareil','application/json,.json')}
            ${plan?planHtml():''}</section>
          <section class="at-panel"><h2>Variantes conservées</h2>${variants.length?`<ol class="at-review">${variants.map(v=>`<li><strong dir="auto">${esc(v.title)}</strong> <small>${esc(K.kindLabel(v.data.of.kind))} · reçue de ${esc(v.data.fromLabel?'« '+v.data.fromLabel+' »':v.data.from)} · ${esc(K.stamp(v.data.at))} · ${K.plural(v.data.conflicts.length,'conflit')}</small>
              <details><summary>Comparer</summary><div class="at-juxta"><article class="at-opinion"><header><strong>Cet appareil</strong></header><pre dir="auto">${esc(JSON.stringify(v.data.here,null,1).slice(0,4000))}</pre></article><article class="at-opinion"><header><strong>Autre appareil</strong></header><pre dir="auto">${esc(JSON.stringify(v.data.there,null,1).slice(0,4000))}</pre></article></div></details>
              ${K.btn('adopt','Adopter la variante de l’autre appareil',{value:v.id})} ${K.btn('drop','Clore la comparaison',{value:v.id})}</li>`).join('')}</ol>`:K.empty('Aucune variante en attente.')}</section>`;
      }
      const STATE={nouveau:['Nouvelle','added'],avance:['Plus récente','added'],identique:['Déjà à jour',''],'en-retard':['Plus ancienne : ignorée',''],conflit:['Conflit','warn']};
      function planHtml(){
        return `<form id="at-sync-plan"><p class="at-sub">Envoi de ${incoming.label?`« ${esc(incoming.label)} » `:''}<code>${esc(incoming.device)}</code> · ${esc(K.stamp(Date.parse(incoming.created)||Date.now()))} · ${K.plural(plan.length,'fiche')}</p><ol class="at-review">${plan.map((p,i)=>`<li><strong dir="auto">${esc(p.rec.title||p.rec.id)}</strong> <small>${esc(K.kindLabel(p.rec.kind))}</small> ${K.chip(STATE[p.state][0],STATE[p.state][1])}
          ${p.state==='conflit'?`<p class="at-sub">${p.withBase?'Fusion à trois voies depuis le dernier échange.':'Pas d’ancêtre commun connu : rien n’est perdu, les champs différents sont listés.'} ${p.conflicts.length?K.plural(p.conflicts.length,'champ en conflit','champs en conflit')+' : la valeur de cet appareil est proposée, l’autre est conservée en variante.':'Les modifications se complètent sans conflit.'}</p>
            ${p.conflicts.map((c,j)=>`<fieldset class="at-checks"><legend>${esc(K.fieldPath(c.at))}</legend><label class="at-check"><input type="radio" name="c-${i}-${j}" value="mine" checked> Cet appareil : <span dir="auto">${esc(brief(c.mine))}</span></label><label class="at-check"><input type="radio" name="c-${i}-${j}" value="theirs"> Autre appareil : <span dir="auto">${esc(brief(c.theirs))}</span></label></fieldset>`).join('')}`:''}</li>`).join('')}</ol>
          ${plan.some(p=>['nouveau','avance','conflit'].includes(p.state))?K.btn('apply','Appliquer la fusion',{primary:true}):'<p>Rien à appliquer.</p>'}</form>`;
      }
      async function bases(){const m=new Map();for(const r of await S.list('base-sync'))m.set(r.data.kind+'\u0000'+r.data.id,{vv:r.data.vv,data:r.data.data});return m}
      async function remember(recs){
        const old=new Map((await S.list('base-sync')).map(r=>[r.id,r]));
        for(const r of recs){const id=r.kind+':'+r.id;await S.save('base-sync',{kind:r.kind,id:r.id,vv:r.vv,data:r.data},{id,rev:old.get(id)?.rev||0,title:r.title})}
      }
      ctx.on('send',async()=>{
        const kinds=checked(ctx,'#at-sync-out','k');
        if(!kinds.length)throw Error('Choisis au moins un type de fiche.');
        const all=(await S.everything()).filter(r=>kinds.includes(KIND(r)));
        const label=String(ctx.form('#at-sync-out').device||'').trim().slice(0,60);
        await S.meta('device-name',label);
        const me=await S.deviceId(),{text,count}=Z.syncFile(me,all,kinds,label);
        await K.save('synchro-'+me+'-'+stamp(),'json',text);
        await remember(all.filter(r=>!Z.INTERNAL.has(r.kind)));
        ctx.say(K.plural(count,'fiche envoyée','fiches envoyées')+'. Ouvre ce fichier dans l’atelier « Fusion » de l’autre appareil.');
      });
      ctx.file('sync',async f=>{
        incoming=Z.readSync(await K.readText(f,8*Z.MiB));
        if(incoming.device===await S.deviceId())throw Error('Cet envoi vient de cet appareil.');
        plan=Z.syncPlan(incoming,await S.everything(),await bases());
        await render();ctx.$('#at-sync-in')?.scrollIntoView({block:'start'});ctx.say('Fusion proposée. Rien n’a encore été écrit.');
      });
      ctx.on('apply',async()=>{
        const me=await S.deviceId(),f=ctx.form('#at-sync-plan'),changes=[],keep=[],now=Date.now();
        plan.forEach((p,i)=>{
          if(p.state==='nouveau')changes.push({record:{...p.rec,rev:1,at:now},expect:0});
          else if(p.state==='avance')changes.push({record:{...p.rec,rev:p.cur.rev+1,at:now},expect:p.cur.rev});
          else if(p.state==='conflit'){
            let value=p.merged;
            p.conflicts.forEach((c,j)=>{if(f['c-'+i+'-'+j]==='theirs')value=Z.setAt(value,c.at,c.theirs)});
            const vv=Z.vvMax(p.cur.vv,p.rec.vv);vv[me]=(vv[me]||0)+1;
            changes.push({record:{kind:p.cur.kind,id:p.cur.id,rev:p.cur.rev+1,at:now,by:me,vv,title:p.cur.title,data:value},expect:p.cur.rev});
            keep.push({p});
          }
        });
        if(!changes.length)throw Error('Rien à appliquer.');
        await S.apply(changes);
        for(const {p} of keep)await S.save('variante',{of:{kind:p.cur.kind,id:p.cur.id},from:incoming.device,fromLabel:incoming.label||'',at:now,here:p.cur.data,there:p.rec.data,hereVv:p.cur.vv,thereVv:p.rec.vv,conflicts:p.conflicts.map(c=>({path:c.path,at:c.at}))},{title:p.cur.title||p.cur.id});
        await remember(changes.map(c=>c.record));
        const n=changes.length;plan=null;incoming=null;await render();
        ctx.say(K.plural(n,'fiche mise à jour','fiches mises à jour')+(keep.length?', '+K.plural(keep.length,'variante conservée','variantes conservées'):'')+'.');
      });
      ctx.on('adopt',async id=>{
        const v=await S.get('variante',id),cur=await S.get(v.data.of.kind,v.data.of.id);
        if(!cur)throw Error('La fiche d’origine n’existe plus.');
        await S.save(cur.kind,v.data.there,{id:cur.id,rev:cur.rev,title:cur.title});
        await S.remove('variante',id,v.rev);await render();ctx.say('Variante de l’autre appareil adoptée.');
      });
      ctx.on('drop',async id=>{const v=await S.get('variante',id);await S.remove('variante',id,v.rev);await render();ctx.say('Comparaison close. La fiche fusionnée reste telle quelle.')});
      await render();
    }});

  // 94 · Integrity of the archive.
  const BLOCK=48*1024;
  async function auditFonds(tick){
    const out={books:0,versions:0,originals:0,media:0,blobs:0,issues:[]};
    if((await D.list()).some(d=>d.name===FONDS)){
      const books=await D.rows(FONDS,'books');
      for(const {value:b} of books){
        out.books++;tick?.(out.books);
        const t=b.meta?.title||b.id,versions=await D.rows(FONDS,'versions',range(b.id)),revs=new Set(versions.map(v=>v.value.rev));
        for(let r=1;r<=b.rev;r++)if(!revs.has(r))out.issues.push({book:b.id,title:t,kind:'manque',rev:r,msg:'Version '+r+' absente'});
        for(const {key,value:v} of versions){
          out.versions++;
          let sum=null;try{sum=await FondsCore.digest(JSON.stringify(FondsCore.passages(v.text,v.mode)))}catch{}
          if(sum!==v.sum)out.issues.push({book:b.id,title:t,kind:'version',key,rev:v.rev,msg:'Texte de la version '+v.rev+' altéré'});
        }
        const [orig]=await D.rows(FONDS,'originals',IDBKeyRange.only(b.id));
        if(orig){
          out.originals++;
          const d=orig.value?.bytes?await FondsCore.digest(orig.value.bytes):null;
          if(d!==orig.value?.digest)out.issues.push({book:b.id,title:t,kind:'original',key:b.id,msg:'Fichier d’origine altéré ou incomplet'});
        }
        for(const {key,value:m} of await D.rows(FONDS,'media',range(b.id))){
          if(!m?.storageRev)continue;
          out.media++;
          const blocks=(await D.rows(FONDS,'binary',IDBKeyRange.bound([b.id,m.storageRev,0],[b.id,m.storageRev,Number.MAX_SAFE_INTEGER]))).map(x=>x.value);
          let pos=0,bad='';
          for(const k of ['tracks','folios'])for(const item of m[k]||[]){
            const n=Math.ceil(item.bytes/BLOCK),blob=new Blob(blocks.slice(pos,pos+n));pos+=n;
            if(blob.size!==item.bytes||await FondsCore.digest(await blob.arrayBuffer())!==item.digest)bad=bad||(item.name||item.title||'média');
          }
          if(bad||pos!==blocks.length)out.issues.push({book:b.id,title:t,kind:'media',key,storageRev:m.storageRev,msg:'Média incomplet ou altéré'+(bad?' · '+bad:'')});
        }
      }
    }
    for(const r of await S.list('blob')){out.blobs++;try{await S.checkBlob(r.id)}catch(err){out.issues.push({kind:'blob',title:'Fichier d’atelier',key:r.id,msg:err.message})}}
    return out;
  }
  async function scheduledAudit(){
    try{
      // Only when the workshops exist on this device: a start-up check never creates a database.
      if(!(await indexedDB.databases?.()||[]).some(d=>d.name==='turath-ateliers-v1'))return;
      const plan=await S.meta('controle-programme');
      if(!Z.due(plan).due)return;
      const res=await auditFonds();
      await S.meta('controle-programme',{...plan,last:Date.now()});
      await S.save('controle',{at:Date.now(),auto:true,...res},{title:'Contrôle programmé'});
      if(typeof notice==='function')notice(res.issues.length?'Contrôle d’intégrité : '+K.plural(res.issues.length,'anomalie')+'. Ouvre Ateliers › Intégrité.':'Contrôle d’intégrité programmé : aucune anomalie.');
    }catch{}
  }
  setTimeout(scheduledAudit,20000);
  Ateliers.tool({key:'integrite',group:'preservation',no:[94],glyph:'✓',title:'Intégrité de l’archive',
    summary:'Vérifier par empreinte chaque version, original et média des fonds, programmer le contrôle et restaurer une copie saine.',
    words:'intégrité empreinte sha-256 contrôle corruption restauration copie saine programmer',
    intro:'Chaque texte est recalculé et comparé à son empreinte, chaque original et chaque média relu bloc par bloc. Une anomalie se répare depuis une sauvegarde ou depuis le fichier d’origine, après vérification.',
    limits:'Le contrôle programmé a lieu au lancement de l’application après l’échéance : Android n’autorise pas ici de tâche en arrière-plan. Une réparation ne réécrit que l’élément altéré, jamais le reste du fonds.',
    async mount(ctx){
      let last=null,busy='',fixing=null;
      const col=collector();
      async function render(){
        const [plan,history]=await Promise.all([S.meta('controle-programme'),S.list('controle')]);
        last=last||history[0]?.data||null;
        const next=Z.due(plan);
        ctx.body().innerHTML=`<section class="at-panel"><h2>Contrôle</h2><div class="at-row">${K.btn('run','Contrôler maintenant',{primary:true})}<span class="at-sub" id="at-int-progress" role="status">${esc(busy)}</span></div>
            <form id="at-int-plan" class="at-row">${K.select('every','Contrôle programmé',[['0','Jamais'],['7','Chaque semaine'],['30','Chaque mois'],['90','Chaque trimestre']],String(plan?.every||0))}${K.btn('schedule','Enregistrer')}</form>
            <p class="at-sub">${plan?.every?'Prochain contrôle au premier lancement après le '+esc(K.day(next.next)):'Aucun contrôle programmé.'}</p></section>
          ${last?`<section class="at-panel"><h2>Résultat du ${esc(K.stamp(last.at))}</h2>
            <p>${K.plural(last.books,'œuvre')} · ${K.plural(last.versions,'version')} · ${K.plural(last.originals,'original','originaux')} · ${K.plural(last.media,'ensemble de médias','ensembles de médias')} · ${K.plural(last.blobs,'fichier d’atelier','fichiers d’atelier')}</p>
            ${last.issues.length?`<ol class="at-review">${last.issues.map((x,i)=>`<li class="at-bad"><strong dir="auto">${esc(x.title)}</strong> · ${esc(x.msg)} ${['version','original','media'].includes(x.kind)?K.btn('fix','Restaurer une copie saine',{value:i}):''} ${x.kind==='original'?K.filePick('orig-'+i,'Fichier d’origine…'):''}</li>`).join('')}</ol>`:'<p class="at-ok">Aucune anomalie.</p>'}</section>`:''}
          ${fixing!==null?`<section class="at-panel" id="at-int-fix"><h2>Copie saine depuis une sauvegarde</h2><p class="at-sub">${esc(last.issues[fixing].title)} · ${esc(last.issues[fixing].msg)}</p>${pickerHtml(col,'at-int-files')}${K.btn('heal','Vérifier et restaurer cet élément',{primary:true})}</section>`:''}`;
        bindPicker(ctx,col,'at-int-files',()=>render());
        last?.issues.forEach((x,i)=>{if(x.kind==='original')ctx.file('orig-'+i,f=>fromOriginal(x,f))});
      }
      async function run(){
        busy='Contrôle en cours…';await render();
        const res=await auditFonds(n=>{const p=ctx.$('#at-int-progress');if(p)p.textContent='Œuvre '+n+'…'});
        last={at:Date.now(),...res};busy='';
        await S.save('controle',last,{title:'Contrôle manuel'});
        const plan=await S.meta('controle-programme');if(plan?.every)await S.meta('controle-programme',{...plan,last:Date.now()});
        await render();
        ctx.say(res.issues.length?K.plural(res.issues.length,'anomalie trouvée','anomalies trouvées')+'.':'Aucune anomalie.');
      }
      async function fromOriginal(x,f){
        const [orig]=await D.rows(FONDS,'originals',IDBKeyRange.only(x.key));
        const bytes=await f.arrayBuffer();
        if(await FondsCore.digest(bytes)!==orig.value.digest)throw Error('Ce fichier n’est pas l’original enregistré : empreinte différente.');
        await D.write(FONDS,{puts:[{store:'originals',key:x.key,value:{...orig.value,bytes,type:orig.value.type||f.type}}]});
        await run();
      }
      ctx.on('run',run);
      ctx.on('schedule',async()=>{const every=Number(ctx.form('#at-int-plan').every);const old=await S.meta('controle-programme');await S.meta('controle-programme',every?{every,last:old?.last||Date.now()}:null);await render();ctx.say(every?'Contrôle programmé.':'Programmation retirée.')});
      ctx.on('fix',async i=>{fixing=Number(i);await render();ctx.$('#at-int-fix')?.scrollIntoView({block:'start'})});
      ctx.on('heal',async()=>{
        const x=last.issues[fixing],st=col.status();
        if(!st.ready)throw Error(st.total?'Il manque des volumes : '+st.missing.slice(0,12).join(', ')+'.':'Ajoute le sommaire et les volumes de la sauvegarde.');
        const b=await openBackup(col,ctx.$('#at-int-fix input[name="bkpass"]')?.value||'');
        const find=(store,pred)=>b.rows.filter(r=>r[0]===FONDS&&r[1]===store).map(r=>({key:Z.decode(r[2],b.part),value:Z.decode(r[3],b.part)})).filter(pred);
        const eqKey=(a,k)=>JSON.stringify(a)===JSON.stringify(k);
        let puts=[],dels=[];
        if(x.kind==='version'){
          const [row]=find('versions',r=>eqKey(r.key,x.key));
          if(!row)throw Error('Cette version est absente de la sauvegarde.');
          if(await FondsCore.digest(JSON.stringify(FondsCore.passages(row.value.text,row.value.mode)))!==row.value.sum)throw Error('La copie de la sauvegarde est elle aussi altérée.');
          puts=[{store:'versions',key:row.key,value:row.value}];
        }else if(x.kind==='original'){
          const [row]=find('originals',r=>r.key===x.key);
          if(!row||await FondsCore.digest(row.value.bytes)!==row.value.digest)throw Error('Aucune copie saine de cet original dans la sauvegarde.');
          puts=[{store:'originals',key:row.key,value:row.value}];
        }else if(x.kind==='media'){
          const [row]=find('media',r=>eqKey(r.key,x.key));
          if(!row)throw Error('Ces médias sont absents de la sauvegarde.');
          const rev=row.value.storageRev,blocks=find('binary',r=>r.key[0]===x.key[0]&&r.key[1]===rev).sort((a,c)=>a.key[2]-c.key[2]);
          let pos=0;
          for(const k of ['tracks','folios'])for(const item of row.value[k]||[]){
            const n=Math.ceil(item.bytes/BLOCK),blob=new Blob(blocks.slice(pos,pos+n).map(r=>r.value));pos+=n;
            if(blob.size!==item.bytes||await FondsCore.digest(await blob.arrayBuffer())!==item.digest)throw Error('La copie de la sauvegarde est elle aussi altérée.');
          }
          dels=[{store:'binary',range:IDBKeyRange.bound([x.key[0],rev,0],[x.key[0],rev,Number.MAX_SAFE_INTEGER])}];
          puts=[{store:'media',key:row.key,value:row.value},...blocks.map(r=>({store:'binary',key:r.key,value:r.value}))];
        }
        await D.write(FONDS,{puts,dels});
        fixing=null;await run();ctx.say('Copie saine vérifiée et restaurée.');
      });
      await render();
    }});

  // 97 · Capacity on this device, with a synthetic catalogue.
  Ateliers.tool({key:'capacite',group:'preservation',no:[97],glyph:'⏱',title:'Évaluation de capacité',
    summary:'Mesurer sur cet appareil la recherche dans un catalogue synthétique de 100 000 œuvres, la mémoire, le stockage et la batterie, puis publier le rapport.',
    words:'performance capacité 100000 recherche mémoire batterie mesure rapport appareil',
    intro:'Le catalogue est généré sur place avec des mots techniques, sans aucun titre réel. La recherche utilisée est celle des fonds ; une variante prénormalisée montre le gain possible d’un index.',
    limits:'L’énergie n’est pas mesurable directement par une page : seul le niveau de batterie avant et après est relevé, quand Android le fournit. Les mesures varient selon la charge de l’appareil : répète l’essai.',
    async mount(ctx){
      let busy='',result=null,size='100000',store=true;
      async function render(){
        const runs=await S.list('capacite');
        ctx.body().innerHTML=`<form class="at-panel" id="at-cap"><h2>Essai</h2>
            ${K.select('n','Taille du catalogue',[['10000','10 000 œuvres'],['50000','50 000 œuvres'],['100000','100 000 œuvres']],size)}
            <label class="at-check"><input type="checkbox" name="store" ${store?'checked':''}> Mesurer aussi l’écriture et la lecture en base locale (base d’essai effacée à la fin)</label>
            <div class="at-row">${K.btn('go','Lancer l’essai',{primary:true})}<span class="at-sub" id="at-cap-progress" role="status">${esc(busy)}</span></div></form>
          ${result?report(result):''}
          ${runs.length?`<section class="at-panel"><h2>Essais enregistrés</h2><div class="at-table-wrap"><table class="at-table"><thead><tr><th>Date</th><th>Œuvres</th><th>Recherche médiane</th><th>Avec index</th><th>Écriture</th><th></th></tr></thead><tbody>
            ${runs.map(r=>`<tr><td>${esc(K.stamp(r.data.at))}</td><td>${r.data.n}</td><td>${r.data.search.p50.toFixed(0)} ms</td><td>${r.data.indexed.p50.toFixed(1)} ms</td><td>${r.data.storage?Math.round(r.data.storage.writeMs)+' ms':'—'}</td><td>${K.btn('show','Voir',{value:r.id})}</td></tr>`).join('')}</tbody></table></div>
            <div class="at-row">${K.btn('json','Publier le dernier rapport (JSON)')}${K.btn('md','Publier le dernier rapport (Markdown)')}${K.btn('csv','Exporter tous les essais (CSV)')}</div></section>`:''}`;
      }
      const ms=v=>v<10?v.toFixed(1).replace('.',',')+' ms':Math.round(v)+' ms';
      function report(r){
        return `<section class="at-panel"><h2>Résultat · ${r.n.toLocaleString('fr-FR')} œuvres</h2><dl class="at-dl">
          <dt>Génération</dt><dd>${ms(r.generateMs)}</dd><dt>Préparation du catalogue</dt><dd>${ms(r.catalogMs)}</dd>
          <dt>Recherche actuelle des fonds</dt><dd>médiane ${ms(r.search.p50)} · 95 % sous ${ms(r.search.p95)} · ${r.search.n} requêtes</dd>
          <dt>Avec index prénormalisé</dt><dd>médiane ${ms(r.indexed.p50)} · 95 % sous ${ms(r.indexed.p95)} · ${r.indexed.n} requêtes</dd>
          <dt>Mémoire JavaScript</dt><dd>${r.memory?esc(Z.size(r.memory.before))+' → '+esc(Z.size(r.memory.after)):'non fournie par ce navigateur'}</dd>
          ${r.storage?`<dt>Base locale</dt><dd>écriture ${ms(r.storage.writeMs)} · lecture aléatoire médiane ${ms(r.storage.read.p50)} · ${esc(Z.size(r.storage.bytes||0))} estimés</dd>`:''}
          <dt>Batterie</dt><dd>${r.battery?esc(r.battery):'non fournie'}</dd><dt>Appareil</dt><dd>${esc(r.device.cores+' cœurs'+(r.device.memoryGb?' · '+r.device.memoryGb+' Go':'')+' · '+r.device.screen)}</dd></dl>
          <p>${r.search.p50>300?'La recherche actuelle dépasse 300 ms à cette taille : un index prénormalisé serait nécessaire.':'La recherche actuelle reste sous 300 ms à cette taille.'}</p></section>`;
      }
      const step=t=>{busy=t;const p=ctx.$('#at-cap-progress');if(p)p.textContent=t;return new Promise(r=>setTimeout(r,0))};
      ctx.on('go',async()=>{
        const f=ctx.form('#at-cap'),n=Number(f.n);size=String(n);store=!!f.store;
        const mem=()=>performance.memory?.usedJSHeapSize||null,m0=mem();
        let battery=null;try{const b=await navigator.getBattery?.();if(b)battery={start:b.level,charging:b.charging,b}}catch{}
        const t0=performance.now();
        await step('Génération du catalogue…');
        let t=performance.now();const items=Z.synth(n,7);const generateMs=performance.now()-t;
        await step('Préparation…');
        t=performance.now();const hay=items.map(FondsCore.catalog);const catalogMs=performance.now()-t;
        const queries=['000123','Auteur d’essai 512','kandi','باتي','Fonds d’essai 17','Cote E-99999','1999','introuvable zzz','sa ba','نوسا'];
        const search=[];
        for(let i=0;i<queries.length;i++){
          await step('Recherche '+(i+1)+'/'+queries.length+'…');
          const s=performance.now();let hits=0;for(const h of hay)if(FondsCore.hits(h,queries[i]))hits++;search.push(performance.now()-s);
        }
        await step('Index prénormalisé…');
        t=performance.now();const norm=hay.map(FondsCore.norm);const indexMs=performance.now()-t;
        const indexed=[];
        for(const q of queries)for(let rep=0;rep<2;rep++){const s=performance.now(),toks=FondsCore.norm(q).split(' ').filter(Boolean);let hits=0;for(const h of norm)if(toks.every(x=>h.includes(x)))hits++;indexed.push(performance.now()-s)}
        let storage=null;
        if(f.store){
          await step('Écriture en base d’essai…');
          await D.drop(D.BENCH).catch(()=>{});
          const db=await D.open(D.BENCH,{version:1,stores:[{name:'items',keyPath:null,autoIncrement:false,indexes:[]}]});
          let e0=null;try{e0=(await navigator.storage?.estimate?.())?.usage}catch{}
          try{
            t=performance.now();
            for(let at=0;at<n;at+=2000){
              await new Promise((ok,fail)=>{const tr=db.transaction('items','readwrite'),s=tr.objectStore('items');for(let i=at;i<Math.min(n,at+2000);i++)s.put(items[i],i);tr.oncomplete=ok;tr.onabort=tr.onerror=()=>fail(Error('Écriture d’essai interrompue : espace insuffisant ?'))});
            }
            const writeMs=performance.now()-t,read=[],rnd=Z.lcg(11);
            await step('Lecture aléatoire…');
            for(let i=0;i<300;i++){const k=Math.floor(rnd()*n),s=performance.now();await new Promise(ok=>{const r=db.transaction('items').objectStore('items').get(k);r.onsuccess=ok;r.onerror=ok});read.push(performance.now()-s)}
            let e1=null;try{e1=(await navigator.storage?.estimate?.())?.usage}catch{}
            storage={writeMs,read:Z.stats(read),bytes:e0!=null&&e1!=null?Math.max(0,e1-e0):null};
          }finally{db.close();await D.drop(D.BENCH).catch(()=>{})}
        }
        let bat=null;if(battery){bat='niveau '+Math.round(battery.start*100)+' % → '+Math.round(battery.b.level*100)+' %'+(battery.charging?' (en charge : mesure non significative)':'')}
        result={at:Date.now(),n,generateMs,catalogMs,indexMs,search:Z.stats(search),indexed:Z.stats(indexed),memory:m0!=null?{before:m0,after:mem()}:null,storage,battery:bat,totalMs:performance.now()-t0,
          device:{cores:navigator.hardwareConcurrency||0,memoryGb:navigator.deviceMemory||null,screen:screen.width+'×'+screen.height+' px · ×'+(devicePixelRatio||1),platform:(navigator.userAgentData?.platform||navigator.platform||'').slice(0,40)}};
        busy='';
        await S.save('capacite',result,{title:'Essai '+n});
        await render();ctx.say('Essai terminé en '+Math.round(result.totalMs/1000)+' s.');
      });
      ctx.on('show',async id=>{result=(await S.get('capacite',id)).data;await render()});
      const latest=async()=>{const r=(await S.list('capacite'))[0];if(!r)throw Error('Aucun essai.');return r.data};
      ctx.on('json',async()=>{const r=await latest();await K.save('capacite-'+r.n+'-'+K.isoDay(r.at),'json',JSON.stringify({schema:'turath-capacite-1',...r},null,1));ctx.say('Rapport publié.')});
      ctx.on('md',async()=>{const r=await latest();
        await K.save('capacite-'+r.n+'-'+K.isoDay(r.at),'md',`# Évaluation de capacité TURÂTH\n\n- Date : ${K.stamp(r.at)}\n- Catalogue synthétique : ${r.n} œuvres (mots techniques, aucun titre réel)\n- Appareil : ${r.device.cores} cœurs${r.device.memoryGb?', '+r.device.memoryGb+' Go':''}, écran ${r.device.screen}\n- Recherche actuelle des fonds : médiane ${r.search.p50.toFixed(0)} ms, 95 % sous ${r.search.p95.toFixed(0)} ms (${r.search.n} requêtes)\n- Index prénormalisé : médiane ${r.indexed.p50.toFixed(1)} ms, 95 % sous ${r.indexed.p95.toFixed(1)} ms\n- Mémoire JavaScript : ${r.memory?Z.size(r.memory.before)+' → '+Z.size(r.memory.after):'non fournie'}\n${r.storage?`- Base locale : écriture de ${r.n} fiches en ${Math.round(r.storage.writeMs)} ms, lecture aléatoire médiane ${r.storage.read.p50.toFixed(1)} ms\n`:''}- Batterie : ${r.battery||'non fournie'}\n\nMesures indicatives, sur un seul essai. Aucune donnée personnelle ni contenu de lecteur n’est inclus.\n`);ctx.say('Rapport publié.')});
      ctx.on('csv',async()=>{const runs=await S.list('capacite');await K.save('capacite-essais','csv',K.csv([['Date','Œuvres','Recherche médiane (ms)','Recherche 95 % (ms)','Index médiane (ms)','Écriture (ms)','Lecture médiane (ms)','Cœurs','Mémoire (Go)'],...runs.map(r=>[new Date(r.data.at).toISOString(),r.data.n,r.data.search.p50.toFixed(1),r.data.search.p95.toFixed(1),r.data.indexed.p50.toFixed(2),r.data.storage?r.data.storage.writeMs.toFixed(0):'',r.data.storage?r.data.storage.read.p50.toFixed(2):'',r.data.device.cores,r.data.device.memoryGb||''])]));ctx.say('Essais exportés.')});
      await render();
    }});

  // 99 · Recovery drill in an isolated namespace.
  async function restrictions(src){
    const read=async(db,store)=>{try{return (await D.rows(db,store)).map(r=>r.value)}catch{return []}};
    const out=[],A='turath-ateliers-v1';
    if(src.includes(FONDS)){
      const a=await read(FONDS,'books'),b=await read(D.DRILL+FONDS,'books');
      const wa=a.filter(x=>x.status==='withdrawn').length,wb=b.filter(x=>x.status==='withdrawn').length;
      out.push({label:'Œuvres retirées restées retirées',ok:wa===wb,detail:wb+' / '+wa});
    }
    if(src.includes(A)){
      const a=await read(A,'records'),b=await read(D.DRILL+A,'records');
      const sealedIds=a.filter(r=>r.kind==='scelle').map(r=>r.data.book);
      const fb=src.includes(FONDS)?await read(D.DRILL+FONDS,'books'):[];
      out.push({label:'Œuvres scellées absentes des fonds restaurés',ok:sealedIds.every(id=>!fb.some(x=>x.id===id)),detail:K.plural(sealedIds.length,'scellé')});
      const sa=JSON.stringify(a.filter(r=>r.kind==='scelle').map(r=>r.data.box)),sb=JSON.stringify(b.filter(r=>r.kind==='scelle').map(r=>r.data.box));
      out.push({label:'Scellés restés chiffrés à l’identique',ok:sa===sb,detail:K.plural(sealedIds.length,'scellé')});
      const la=a.filter(r=>r.kind==='lieu'&&r.data.sensitive).length,lb=b.filter(r=>r.kind==='lieu'&&r.data.sensitive).length;
      out.push({label:'Lieux sensibles toujours masqués',ok:la===lb,detail:lb+' / '+la});
      const ids=b.filter(r=>r.kind==='identite');
      out.push({label:'Clés privées toujours chiffrées',ok:ids.every(r=>!JSON.stringify(r.data).includes('"d":')&&r.data.wrapped?.data),detail:K.plural(ids.length,'identité')});
      const da=a.filter(r=>r.kind==='don'&&r.data.embargo).length,db=b.filter(r=>r.kind==='don'&&r.data.embargo).length;
      out.push({label:'Embargos des dons conservés',ok:da===db,detail:db+' / '+da});
      // A withdrawn testimony must stay withdrawn after any restoration.
      const gone=list=>list.filter(r=>r.kind==='intervenant'&&(r.data.consents||[]).at(-1)?.status==='retire').map(r=>r.id).sort().join();
      const wa2=gone(a),wb2=gone(b);
      if(a.some(r=>r.kind==='intervenant'))out.push({label:'Retraits de témoignage maintenus',ok:wa2===wb2,detail:K.plural(wa2?wa2.split(',').length:0,'retrait')});
    }
    return out;
  }
  Ateliers.tool({key:'reprise',group:'preservation',no:[99],glyph:'↺',title:'Exercice de reprise après incident',
    summary:'Simuler la perte des bases, les restaurer dans un espace isolé, mesurer ce qui est récupéré et vérifier que les restrictions tiennent.',
    words:'reprise incident perte restauration exercice isolé restrictions mesure',
    intro:'L’exercice sauvegarde les bases choisies, les restaure sous un autre nom, compare les inventaires, contrôle les restrictions d’accès puis efface l’espace d’exercice. Tes bases réelles ne sont jamais modifiées.',
    limits:'La perte est simulée : l’exercice ne supprime rien. Il prouve qu’une sauvegarde de cet appareil se restaure ; il ne remplace pas l’essai sur un second appareil.',
    async mount(ctx){
      let busy='';
      async function render(){
        const [dbs,runs]=await Promise.all([D.list().catch(()=>[]),S.list('reprise')]);
        const r=runs[0]?.data;
        ctx.body().innerHTML=`<form class="at-panel" id="at-drill"><h2>Préparer l’exercice</h2><fieldset class="at-checks"><legend>Bases à éprouver</legend>
            ${dbs.map(d=>`<label class="at-check"><input type="checkbox" name="db" value="${esc(d.name)}" ${[FONDS,'turath-ateliers-v1'].includes(d.name)?'checked':''}> ${esc(d.label)}</label>`).join('')||K.empty('Aucune base.')}</fieldset>
            <div class="at-row">${K.btn('go','Lancer l’exercice',{primary:true})}<span class="at-sub" id="at-drill-progress" role="status">${esc(busy)}</span></div></form>
          ${r?`<section class="at-panel"><h2>Exercice du ${esc(K.stamp(r.at))}</h2>
            <p>${K.chip(r.recovered===r.total&&r.checks.every(c=>c.ok)?'Réussi':'À examiner',r.recovered===r.total&&r.checks.every(c=>c.ok)?'added':'warn')} ${r.recovered} fiches récupérées sur ${r.total} · ${esc(Z.size(r.bytes))} · ${dur(r.ms)}</p>
            <ul class="at-review at-verdicts">${r.checks.map(c=>`<li class="${c.ok?'at-ok-line':'at-bad'}"><span aria-hidden="true">${c.ok?'✓':'✗'}</span> ${esc(c.label)}<span class="at-sr">${c.ok?' : réussi':' : échec'}</span> <small>${esc(c.detail)}</small></li>`).join('')}</ul>
            ${invTable(r.compare,{b:'Restauration'})}<div class="at-row">${K.btn('md','Exporter le rapport (Markdown)')}${K.btn('json','Exporter le rapport (JSON)')}</div></section>`:''}`;
      }
      const say=t=>{busy=t;const p=ctx.$('#at-drill-progress');if(p)p.textContent=t};
      ctx.on('go',async()=>{
        const names=checked(ctx,'#at-drill','db');
        if(!names.length)throw Error('Choisis au moins une base.');
        const t0=performance.now();
        say('Sauvegarde…');
        const bk=await makeBackup(names,null,n=>say(K.plural(n,'fiche lue','fiches lues')+'…'));
        const texts=await Promise.all(bk.volumes.map(v=>v.blob.text()));
        say('Perte simulée, restauration isolée…');
        const s=Z.readSummary(bk.summary),b=await Z.openVolumes(s,texts,null);
        for(const meta of bk.manifest.dbs)await D.drop(D.DRILL+meta.name).catch(()=>{});
        const by=new Map();
        for(const [db,store,k,v] of b.rows){if(!by.has(db))by.set(db,[]);by.get(db).push({store,key:Z.decode(k,b.part),value:Z.decode(v,b.part)})}
        let recovered=0,checks=[],compare=[];
        try{
          for(const meta of bk.manifest.dbs){
            const name=D.DRILL+meta.name;
            await D.ensure(name,meta,{drill:true});
            recovered+=await D.write(name,{puts:by.get(meta.name)||[]});
          }
          say('Comparaison des inventaires…');
          const inv=(await visit(bk.manifest.dbs.map(d=>D.DRILL+d.name))).inventory.map(x=>({...x,db:x.db.slice(D.DRILL.length)}));
          compare=Z.compareInventories(bk.manifest.inventory,inv);
          say('Contrôle des restrictions…');
          checks=await restrictions(names);
        }finally{for(const meta of bk.manifest.dbs)await D.drop(D.DRILL+meta.name).catch(()=>{})}
        checks.unshift({label:'Inventaires identiques',ok:compare.every(c=>c.state==='identique'),detail:K.plural(compare.filter(c=>c.state==='identique').length,'magasin')+' sur '+compare.length});
        const rep={at:Date.now(),dbs:names,total:bk.manifest.rows,recovered,bytes:bk.volumes.reduce((a,v)=>a+v.bytes,0),ms:performance.now()-t0,checks,compare};
        busy='';await S.save('reprise',rep,{title:'Exercice'});await render();
        ctx.say(rep.recovered===rep.total&&checks.every(c=>c.ok)?'Exercice réussi : tout est récupéré, les restrictions tiennent.':'Exercice terminé : des écarts sont à examiner.');
      });
      const latest=async()=>{const r=(await S.list('reprise'))[0];if(!r)throw Error('Aucun exercice.');return r.data};
      ctx.on('md',async()=>{const r=await latest();await K.save('reprise-'+K.isoDay(r.at),'md',`# Exercice de reprise TURÂTH\n\n- Date : ${K.stamp(r.at)}\n- Bases : ${r.dbs.map(dbLabel).join(', ')}\n- Fiches récupérées : ${r.recovered} sur ${r.total}\n- Volume : ${Z.size(r.bytes)} · durée ${dur(r.ms)}\n\n## Contrôles\n\n${r.checks.map(c=>`- ${c.ok?'Réussi':'Échec'} · ${c.label} (${c.detail})`).join('\n')}\n\n## Inventaires\n\n| Base | Magasin | Sauvegarde | Restauration | État |\n|---|---|---|---|---|\n${r.compare.map(c=>`| ${dbLabel(c.db)} | ${c.store} | ${c.saved?c.saved.count:'—'} | ${c.current?c.current.count:'—'} | ${c.state} |`).join('\n')}\n\nLa perte a été simulée dans un espace isolé, effacé après l’exercice.\n`);ctx.say('Rapport exporté.')});
      ctx.on('json',async()=>{const r=await latest();await K.save('reprise-'+K.isoDay(r.at),'json',JSON.stringify({schema:'turath-reprise-1',...r},null,1));ctx.say('Rapport exporté.')});
      await render();
    }});
})();
