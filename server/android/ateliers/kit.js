/* Shared helpers for the heritage workshops. Pure helpers first; DOM helpers only run in a page. */
const AtKit=(()=>{
  'use strict';
  const enc=new TextEncoder();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
  async function sha256(data){return hex(await crypto.subtle.digest('SHA-256',typeof data==='string'?enc.encode(data):data))}
  const uid=()=>crypto.randomUUID();
  function text(v,max=2000,{required=false,label='Ce champ'}={}){
    if(v==null)v='';
    if(typeof v!=='string')throw Error(label+' est illisible.');
    v=v.replace(/\r\n?/g,'\n').trim();
    if(v.includes('\0'))throw Error(label+' contient un caractère invalide.');
    if(v.length>max)throw Error(label+' dépasse '+max+' caractères.');
    if(required&&!v)throw Error(label+' est obligatoire.');
    return v;
  }
  const bytes=s=>enc.encode(s).length;
  const plural=(n,word,many)=>n+' '+(n>1?(many||word+'s'):word);
  const day=t=>new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
  const stamp=t=>new Date(t).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});
  const isoDay=t=>new Date(t).toISOString().slice(0,10);
  const MIME={json:'application/json',xml:'application/xml',csv:'text/csv',tsv:'text/tab-separated-values',txt:'text/plain',md:'text/markdown',bib:'application/x-bibtex',ris:'application/x-research-info-systems',vtt:'text/vtt',html:'text/html'};
  function fileName(base,ext){
    const clean=String(base||'export').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^A-Za-z0-9._-]+/g,'-').replace(/\.{2,}/g,'.').replace(/-+/g,'-').replace(/^[-.]+|[-.]+$/g,'').slice(0,80)||'export';
    return 'TURATH-'+clean+'.'+ext;
  }
  async function envelope(base,ext,body){
    if(!MIME[ext])throw Error('Type de fichier non autorisé.');
    if(typeof body!=='string'||!body.length)throw Error('Fichier vide.');
    if(bytes(body)>8*1024*1024)throw Error('Fichier supérieur à 8 Mio. Réduis la sélection.');
    return {schema:'turath-atelier-file-1',name:fileName(base,ext),mime:MIME[ext],text:body,sha256:await sha256(body)};
  }
  // Android: the native bridge asks where to write. Elsewhere a regular download.
  async function save(base,ext,body){
    const env=await envelope(base,ext,body);
    if(typeof window!=='undefined'&&window.TurathSave&&location.origin==='https://appassets.androidplatform.net'){
      window.TurathSave.postMessage(JSON.stringify(env));
      return env;
    }
    const url=URL.createObjectURL(new Blob([body],{type:env.mime+';charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=env.name;a.hidden=true;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
    return env;
  }
  async function readText(file,max=8*1024*1024){
    if(!file)throw Error('Choisis un fichier.');
    if(file.size>max)throw Error('Fichier supérieur à '+Math.round(max/1048576)+' Mio.');
    try{return new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()).replace(/^\uFEFF/,'')}
    catch{throw Error('Ce fichier n’est pas un texte UTF-8 lisible.')}
  }
  const csvCell=v=>{const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n')+'\n';
  // HTML snippets. Every dynamic value goes through esc().
  const btn=(act,label,{value='',primary=false,attrs='',cls=''}={})=>`<button type="button" class="${primary?'primary ':''}${cls}" data-at="${esc(act)}" data-v="${esc(value)}" ${attrs}>${label}</button>`;
  const field=(name,label,{value='',type='text',max=300,attrs='',hint=''}={})=>`<label>${esc(label)}<input name="${esc(name)}" type="${type}" maxlength="${max}" value="${esc(value)}" dir="auto" ${attrs}>${hint?`<small>${esc(hint)}</small>`:''}</label>`;
  const area=(name,label,{value='',rows=6,max=200000,attrs='',hint=''}={})=>`<label>${esc(label)}<textarea name="${esc(name)}" rows="${rows}" maxlength="${max}" dir="auto" ${attrs}>${esc(value)}</textarea>${hint?`<small>${esc(hint)}</small>`:''}</label>`;
  const select=(name,label,options,selected='',attrs='')=>`<label>${esc(label)}<select name="${esc(name)}" ${attrs}>${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(selected)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  const filePick=(act,label,accept='')=>`<label class="at-file">${label}<input type="file" data-at-file="${esc(act)}" accept="${esc(accept)}"></label>`;
  const empty=(msg)=>`<p class="at-empty">${msg}</p>`;
  const chip=(t,kind='')=>`<span class="at-chip ${esc(kind)}">${esc(t)}</span>`;
  function form(root,sel){
    const f=root.querySelector(sel);
    if(!f)return {};
    const out={};
    // Works on <form> and on any container of fields.
    for(const el of f.elements||f.querySelectorAll('input,select,textarea')){
      if(!el.name||el.type==='file')continue;
      if(el.type==='radio'){if(el.checked)out[el.name]=el.value;continue}
      out[el.name]=el.type==='checkbox'?el.checked:el.value;
    }
    return out;
  }
  // The page CSP forbids style attributes. Geometry is declared in data-css and applied through the CSSOM.
  const PAINT=/^(width|height|left|top|right|bottom|aspect-ratio|inset-inline-start|background-color|--[a-z-]+)$/;
  const VALUE=/^(-?[\d.]+(%|px|deg|fr)?(\s*\/\s*[\d.]+)?|#[0-9a-fA-F]{3,8})$/;
  function paint(root){
    for(const el of root.querySelectorAll('[data-css]')){
      for(const part of el.dataset.css.split(';')){
        const i=part.indexOf(':');if(i<0)continue;
        const prop=part.slice(0,i).trim(),value=part.slice(i+1).trim();
        if(PAINT.test(prop)&&VALUE.test(value))el.style.setProperty(prop,value);
      }
      el.removeAttribute('data-css');
    }
  }
  // Plain names for record kinds and data fields; each workshop group adds its own.
  const KINDS={attribution:'Attributions',collation:'Collations',restitution:'Restitutions',edition:'Éditions critiques',temoin:'Témoins','deux-mains':'Deux mains',
    iiif:'Fac-similés IIIF',objet:'Objets',lieu:'Lieux',personne:'Personnes',frise:'Frises',droit:'Droits',don:'Dons','paquet-emis':'Paquets émis'};
  const FIELDS={name:'Nom',alt:'Autres noms',kind:'Nature',country:'Pays',region:'Région',lat:'Latitude',lon:'Longitude',note:'Note',notes:'Notes',
    sensitive:'Sensible',mask:'Masquage',title:'Titre',dates:'Dates',places:'Lieux',roles:'Rôles',variants:'Variantes',events:'Étapes',when:'Date',
    who:'Qui',type:'Type',source:'Source',status:'Statut',text:'Texte',author:'Auteur',license:'Licence',reason:'Motif'};
  const kindLabel=k=>KINDS[k]||k;
  const fieldPath=at=>(at||[]).map(s=>s.id!==undefined?'élément '+String(s.id).slice(0,8):typeof s.k==='number'?'n° '+(s.k+1):FIELDS[s.k]||s.k).join(' › ')||'Fiche entière';
  return {esc,sha256,hex,uid,text,bytes,plural,day,stamp,isoDay,fileName,envelope,save,readText,csv,btn,field,area,select,filePick,empty,chip,form,paint,MIME,KINDS,FIELDS,kindLabel,fieldPath};
})();
if(typeof module!=='undefined')module.exports=AtKit;
