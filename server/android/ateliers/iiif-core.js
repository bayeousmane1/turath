/* IIIF Presentation 2.x and 3.0 manifests read from a local file. No image is fetched or copied.
   Annotations are exported as a W3C Web Annotation page that targets canvas identifiers. */
const Iiif=(()=>{
  'use strict';
  const MAX=4*1024*1024;
  const str=v=>typeof v==='string'?v:'';
  // Language maps ({"fr":["..."],"none":["..."]}) or v2 strings/arrays.
  function label(v,prefer=['fr','ar','wo','en','none']){
    if(!v)return '';
    if(typeof v==='string')return v;
    if(Array.isArray(v))return v.map(x=>typeof x==='string'?x:x?.['@value']||'').filter(Boolean).join(' · ');
    if(typeof v==='object'){
      if(v['@value'])return String(v['@value']);
      for(const k of prefer)if(Array.isArray(v[k])&&v[k].length)return v[k].join(' · ');
      const any=Object.values(v).find(a=>Array.isArray(a)&&a.length);
      return any?any.join(' · '):'';
    }
    return '';
  }
  const httpsOnly=u=>/^https:\/\/[^\s<>"]+$/.test(u||'')?u:'';
  function metadata(list){
    return (Array.isArray(list)?list:[]).slice(0,60).map(m=>({label:label(m.label),value:label(m.value).replace(/<[^>]*>/g,'')})).filter(m=>m.label||m.value);
  }
  function parse(raw){
    if(typeof raw!=='string'||raw.length>MAX)throw Error('Manifeste illisible ou supérieur à 4 Mio.');
    let m;
    try{m=JSON.parse(raw)}catch{throw Error('Le fichier n’est pas un JSON valide.')}
    const ctx=[].concat(m['@context']||[]).join(' ');
    const v3=ctx.includes('presentation/3')||m.type==='Manifest';
    const v2=ctx.includes('presentation/2')||m['@type']==='sc:Manifest';
    if(!v3&&!v2)throw Error('Ce JSON n’est pas un manifeste IIIF Presentation 2 ou 3.');
    const id=httpsOnly(str(m.id||m['@id']));
    if(!id)throw Error('Identifiant du manifeste absent ou non HTTPS.');
    let canvases=[];
    if(v3){
      canvases=(m.items||[]).filter(c=>c?.type==='Canvas').map(c=>{
        const anno=c.items?.[0]?.items?.find(a=>a?.motivation==='painting');
        const body=Array.isArray(anno?.body)?anno.body[0]:anno?.body;
        const service=[].concat(body?.service||[])[0];
        return {id:httpsOnly(str(c.id)),label:label(c.label),width:+c.width||0,height:+c.height||0,
          image:httpsOnly(str(body?.id)),service:httpsOnly(str(service?.id||service?.['@id']))};
      });
    }else{
      const seq=(m.sequences||[])[0]||{};
      canvases=(seq.canvases||[]).map(c=>{
        const res=c.images?.[0]?.resource||{};
        return {id:httpsOnly(str(c['@id'])),label:label(c.label),width:+c.width||0,height:+c.height||0,
          image:httpsOnly(str(res['@id'])),service:httpsOnly(str(res.service?.['@id']))};
      });
    }
    canvases=canvases.filter(c=>c.id);
    if(!canvases.length)throw Error('Aucune page (canvas) avec un identifiant HTTPS.');
    if(canvases.length>5000)throw Error('Au plus 5 000 pages par manifeste.');
    if(new Set(canvases.map(c=>c.id)).size!==canvases.length)throw Error('Deux pages portent le même identifiant.');
    return {version:v3?3:2,id,label:label(m.label)||'Manifeste sans titre',
      rights:str(m.rights||m.license),attribution:label(m.requiredStatement?.value||m.attribution),
      metadata:metadata(m.metadata),canvases};
  }
  const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/^(?:fol(?:io)?\.?|f\.?|p\.?|page)\s*/,'').replace(/[\s.]+/g,'');
  // Find a folio by exact identifier, trailing identifier part or label ("f. 12r", "12r").
  function folio(man,query){
    const q=String(query||'').trim();
    if(!q)return null;
    return man.canvases.find(c=>c.id===q)||man.canvases.find(c=>c.id.endsWith('/'+q))||
      man.canvases.find(c=>fold(c.label)===fold(q))||null;
  }
  function region(r,canvas){
    const v=[r.x,r.y,r.w,r.h].map(n=>Math.round(+n));
    if(v.some(n=>!Number.isFinite(n)||n<0)||v[2]<1||v[3]<1)throw Error('Zone invalide.');
    if(canvas?.width&&canvas?.height&&(v[0]+v[2]>canvas.width||v[1]+v[3]>canvas.height))throw Error('La zone dépasse la page ('+canvas.width+'×'+canvas.height+').');
    return v;
  }
  function annotation(man,{canvas,xywh,text,passage='',motivation='commenting',id}){
    const c=man.canvases.find(x=>x.id===canvas);
    if(!c)throw Error('Page inconnue dans ce manifeste.');
    const t=String(text||'').trim();
    if(!t||t.length>4000)throw Error('Ajoute un texte de 1 à 4 000 caractères.');
    if(!['commenting','transcribing','describing','tagging'].includes(motivation))throw Error('Motivation inconnue.');
    const zone=xywh?region(xywh,c):null;
    return {id:id||'urn:uuid:'+crypto.randomUUID(),canvas:c.id,xywh:zone,text:t,passage:String(passage||'').slice(0,200),motivation};
  }
  // W3C Web Annotation JSON-LD. Targets reference the canvas; images are never embedded.
  function exportPage(man,annos,pageId){
    return {
      '@context':'http://iiif.io/api/presentation/3/context.json',
      id:pageId||man.id.replace(/\/manifest(\.json)?$/,'')+'/annotations/turath-'+Date.now(),
      type:'AnnotationPage',
      label:{fr:['Annotations TURÂTH · '+man.label]},
      items:annos.map(a=>({
        id:a.id,type:'Annotation',motivation:a.motivation,
        body:{type:'TextualBody',value:a.text,format:'text/plain',...(a.passage?{purpose:'linking'}:{})},
        target:{type:'SpecificResource',source:{id:a.canvas,type:'Canvas',partOf:[{id:man.id,type:'Manifest'}]},
          ...(a.xywh?{selector:{type:'FragmentSelector',conformsTo:'http://www.w3.org/TR/media-frags/',value:'xywh='+a.xywh.join(',')}}:{})},
        ...(a.passage?{'turath:passage':a.passage}:{})
      }))
    };
  }
  function importPage(man,raw){
    let page;
    try{page=JSON.parse(raw)}catch{throw Error('Page d’annotations illisible.')}
    if(page?.type!=='AnnotationPage'||!Array.isArray(page.items))throw Error('Ce fichier n’est pas une AnnotationPage.');
    const out=[];
    for(const it of page.items.slice(0,5000)){
      const src=it?.target?.source?.id||(typeof it?.target==='string'?it.target.split('#')[0]:'');
      const frag=it?.target?.selector?.value||(typeof it?.target==='string'?it.target.split('#')[1]||'':'');
      const m=/xywh=(\d+),(\d+),(\d+),(\d+)/.exec(frag||'');
      const body=Array.isArray(it.body)?it.body[0]:it.body;
      try{out.push(annotation(man,{canvas:src,xywh:m?{x:m[1],y:m[2],w:m[3],h:m[4]}:null,text:body?.value,passage:it['turath:passage'],motivation:it.motivation||'commenting',id:it.id}))}catch{}
    }
    return out;
  }
  return {parse,folio,annotation,exportPage,importPage,label};
})();
if(typeof module!=='undefined')module.exports=Iiif;
