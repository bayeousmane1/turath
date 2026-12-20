/* Heritage workshops: one route (#ateliers/<outil>), a registry of tools and a common frame.
   Tools receive a small context and never touch other modules' storage directly. */
const AtSources={
  // Current, non-withdrawn editions from the private collections, if any.
  async works(){
    try{
      if(typeof FondsStore==='undefined')return [];
      const books=await FondsStore.all('books');
      return books.filter(b=>b.status!=='withdrawn').sort((a,b)=>a.meta.title.localeCompare(b.meta.title,'fr'));
    }catch{return []}
  },
  async passages(book){
    const v=await FondsStore.get('versions',[book.id,book.rev]);
    if(!v)throw Error('Version introuvable. Rouvre le fonds.');
    return FondsCore.passages(v.text,v.mode);
  },
  label:b=>b.meta.title+' · '+b.meta.author+' · v'+b.rev
};
const Ateliers=(()=>{
  'use strict';
  const K=AtKit,tools=new Map();
  const groups=[
    ['critique','Critique des textes','Comparer les copies, établir l’apparat, restituer avec prudence, échanger en TEI et IIIF.'],
    ['provenance','Provenance et droits','Retracer les possesseurs et les lieux, suivre les droits par support, juxtaposer les attributions.'],
    ['oral','Archives orales','Segmenter une leçon, respecter chaque consentement, restaurer le son sans toucher à l’original.'],
    ['transmission','Transmission','Construire un parcours, garder des retours privés, traduire à plusieurs, chercher avec références.'],
    ['preservation','Préservation','Chiffrer, signer, vérifier et fusionner les données entre appareils, sans service distant.'],
    ['acces','Accès et langues','Clavier des écritures locales, mode familial, basse vision, commandes mains libres et langue de l’interface.']
  ];
  function tool(def){
    if(!def.key||!/^[a-z0-9-]+$/.test(def.key)||tools.has(def.key))throw Error('Outil mal déclaré : '+def.key);
    tools.set(def.key,def);
  }
  const render=()=>`<div id="at-root" class="at-root"><p class="at-empty">Ouverture de l’atelier…</p></div>`;
  function hub(root){
    const count=tools.size;
    root.innerHTML=`<header class="at-banner">
        <div><p class="at-kicker">Ateliers du patrimoine</p><h1>Établir, documenter, transmettre</h1>
        <p>${count} outils sur cet appareil. Rien ne quitte la tablette sans ton geste. Aucun outil ne certifie une attribution ni une pratique.</p></div>
        <div class="at-seal" aria-hidden="true">${typeof TurathArt!=='undefined'?TurathArt.seal:''}</div>
      </header>
      <label class="at-search"><span class="at-sr">Filtrer les outils</span><input type="search" id="at-filter" placeholder="Chercher un outil · collation, TEI, consentement…" maxlength="80" dir="auto"></label>
      ${groups.map(([g,title,desc])=>{
        const list=[...tools.values()].filter(t=>t.group===g);
        if(!list.length)return '';
        return `<section class="at-group" data-group="${g}"><h2>${K.esc(title)}</h2><p class="at-sub">${K.esc(desc)}</p>
          <div class="at-cards">${list.map(t=>`<a class="at-card" href="#ateliers/${t.key}" data-words="${K.esc((t.title+' '+t.summary+' '+(t.words||'')).toLowerCase())}">
            <span class="at-glyph" aria-hidden="true">${K.esc(t.glyph||'✦')}</span>
            <span class="at-card-body"><strong>${K.esc(t.title)}</strong><small>${K.esc(t.summary)}</small></span>
            <span class="at-nos">${(t.no||[]).map(n=>'n° '+n).join(' · ')}</span></a>`).join('')}</div></section>`;
      }).join('')}
      <p class="at-foot">Les numéros renvoient aux capacités de <em>TURÂTH · 100 capacités</em>. Chaque outil précise ce qu’il fait et ce qu’il ne fait pas.</p>`;
    const input=root.querySelector('#at-filter');
    input.addEventListener('input',()=>{
      const q=input.value.trim().toLowerCase();
      for(const c of root.querySelectorAll('.at-card'))c.hidden=!!q&&!c.dataset.words.includes(q);
      for(const s of root.querySelectorAll('.at-group'))s.hidden=![...s.querySelectorAll('.at-card')].some(c=>!c.hidden);
    });
  }
  function context(root,t,rec){
    const handlers=new Map(),files=new Map();
    const msg=()=>root.querySelector('.at-msg');
    const ctx={
      root,rec,tool:t,
      body:()=>root.querySelector('.at-body'),
      alive:()=>root.isConnected,
      // One visible status line per tool, cleared after a while so it never hides the work.
      say(text){
        const m=msg();
        if(!m){if(typeof notice==='function')notice(text);return}
        m.textContent=text;clearTimeout(m._t);
        m._t=setTimeout(()=>{if(m.textContent===text)m.textContent=''},9000);
      },
      on(act,fn){handlers.set(act,fn)},
      file(act,fn){files.set(act,fn)},
      go(hash){location.hash=hash},
      $:s=>root.querySelector(s),
      $$:s=>[...root.querySelectorAll(s)],
      form:sel=>K.form(root,sel)
    };
    const observer=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();return}K.paint(root)});
    observer.observe(root,{childList:true,subtree:true});
    root.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-at]');
      if(!b||!root.contains(b)||b.disabled)return;
      const fn=handlers.get(b.dataset.at);
      if(!fn)return;
      ev.preventDefault();
      b.setAttribute('aria-busy','true');
      Promise.resolve().then(()=>fn(b.dataset.v,b,ev)).catch(err=>ctx.say(err.message||String(err))).finally(()=>b.isConnected&&b.removeAttribute('aria-busy'));
    });
    root.addEventListener('change',ev=>{
      const f=ev.target.closest('[data-at-file]');
      if(!f||!f.files?.[0])return;
      const fn=files.get(f.dataset.atFile);
      if(!fn)return;
      const file=f.files[0];
      Promise.resolve().then(()=>fn(file,f)).catch(err=>ctx.say(err.message||String(err))).finally(()=>{try{f.value=''}catch{}});
    });
    return ctx;
  }
  async function mounted(p,id){
    if(p!=='ateliers')return;
    const root=document.getElementById('at-root');
    if(!root)return;
    const [key,...rest]=String(id||'').split('.');
    if(!key){hub(root);return}
    const t=tools.get(key);
    if(!t){root.innerHTML=`<p class="at-empty">Outil inconnu. <a href="#ateliers">Tous les ateliers</a></p>`;return}
    const group=groups.find(g=>g[0]===t.group);
    root.innerHTML=`<nav class="at-crumbs"><a href="#ateliers">Ateliers</a><span aria-hidden="true">›</span><span>${K.esc(group?group[1]:'')}</span></nav>
      <header class="at-head"><div><p class="at-kicker">${(t.no||[]).map(n=>'Capacité '+n).join(' · ')}</p><h1>${K.esc(t.title)}</h1><p class="at-sub">${K.esc(t.intro||t.summary)}</p></div></header>
      <div class="at-body"></div><p class="at-msg" role="status" aria-live="polite"></p>
      ${t.limits?`<details class="at-limits"><summary>Ce que cet outil ne fait pas</summary><p>${K.esc(t.limits)}</p></details>`:''}`;
    const ctx=context(root,t,rest.join('.'));
    try{await t.mount(ctx)}catch(err){ctx.say(err.message||String(err))}
  }
  return {tool,render,mounted,tools,groups};
})();
