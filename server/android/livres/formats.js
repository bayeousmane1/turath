/* Ouvre un fichier choisi par le lecteur et n'en garde que les mots : TXT, Word, LibreOffice, EPUB, page web.
   Rien n'est exécuté, aucune image ni adresse du fichier n'est suivie. */
const LivresFormats=(()=>{
  'use strict';
  const MAX=64*1024*1024,MAX_XML=24*1024*1024,ABIME='Ce fichier est abîmé, protégé, ou d’un autre type que son nom l’annonce.';
  const refuser=(c,m=ABIME)=>{if(!c)throw Error(m)};
  async function archive(blob){
    const n=blob.size,t=new DataView(await blob.slice(Math.max(0,n-65558)).arrayBuffer()),base=n-t.byteLength;
    let e=t.byteLength-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;
    refuser(e>=0);
    const nb=t.getUint16(e+10,true),long=t.getUint32(e+12,true),pos=t.getUint32(e+16,true);
    refuser(nb<=8000&&long<4e6&&pos+long<=base+e);
    const d=new DataView(await blob.slice(pos,pos+long).arrayBuffer()),out=new Map();
    for(let i=0,p=0;i<nb;i++){
      refuser(p+46<=long&&d.getUint32(p,true)===0x02014b50);
      const l=d.getUint16(p+28,true);
      out.set(new TextDecoder().decode(new Uint8Array(d.buffer,p+46,l)),{mode:d.getUint16(p+10,true),taille:d.getUint32(p+20,true),plein:d.getUint32(p+24,true),debut:d.getUint32(p+42,true)});
      p+=46+l+d.getUint16(p+30,true)+d.getUint16(p+32,true);
    }
    let lu=0;
    const lire=async nom=>{
      const f=out.get(nom);refuser(f&&(f.mode===0||f.mode===8)&&(lu+=f.plein)<=MAX_XML);
      const h=new DataView(await blob.slice(f.debut,f.debut+30).arrayBuffer());refuser(h.byteLength===30&&h.getUint32(0,true)===0x04034b50);
      const a=f.debut+30+h.getUint16(26,true)+h.getUint16(28,true),b=blob.slice(a,a+f.taille);refuser(b.size===f.taille);
      let octets;
      if(!f.mode)octets=new Uint8Array(await b.arrayBuffer());
      else{
        // La taille annoncée borne la lecture : une archive piégée s'arrête là.
        const flux=b.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();octets=new Uint8Array(f.plein);let k=0;
        for(;;){const {done,value}=await flux.read().catch(()=>refuser(false));if(done)break;if(k+value.length>f.plein){flux.cancel().catch(()=>{});refuser(false)}octets.set(value,k);k+=value.length}
        refuser(k===f.plein);
      }
      return new TextDecoder('utf-8').decode(octets);
    };
    return {a:nom=>out.has(nom),lire};
  }
  function xml(texte){
    refuser(!/<!ENTITY/i.test(texte));
    const d=new DOMParser().parseFromString(texte.replace(/^\uFEFF/,''),'application/xml');refuser(!d.getElementsByTagName('parsererror').length);
    return d;
  }
  const tous=(d,nom)=>[...d.getElementsByTagNameNS('*',nom)];
  const propre=s=>s.replace(/[ \u00a0\r]+/g,' ').replace(/ ?\n ?/g,'\n').trim();
  async function word(z){
    const d=xml(await z.lire('word/document.xml')),out=[],w=(x,n)=>[...x.attributes].find(a=>a.localName===n)?.value||'';
    for(const f of tous(d,'Fallback'))f.remove();
    for(const p of tous(d,'p')){
      let t='';
      for(const x of p.getElementsByTagName('*')){
        if(x.localName==='t')t+=x.textContent;else if(x.localName==='tab'&&x.parentNode.localName==='r')t+='\t';else if(x.localName==='br'||x.localName==='cr')t+='\n';else if(x.localName==='noBreakHyphen')t+='-';
      }
      const style=tous(p,'pStyle')[0],titre=style&&/^(heading|titre|title|t[ií]tulo)\s*\d?$/i.test(w(style,'val'))||tous(p,'outlineLvl').some(x=>Number(w(x,'val'))<4);
      t=t.replace(/[ \u00a0]+$/,'');
      out.push(titre&&t.trim()?'# '+propre(t).replace(/\n/g,' '):t);
    }
    return {texte:out.join('\n')};
  }
  async function odt(z){
    const d=xml(await z.lire('content.xml')),out=[];
    for(const p of d.getElementsByTagName('*'))if(p.localName==='p'||p.localName==='h'){
      let t='';
      const voir=x=>{for(const c of x.childNodes)if(c.nodeType===3)t+=c.data.replace(/\s+/g,' ');else if(c.nodeType===1){if(c.localName==='s')t+=' '.repeat(Math.min(80,Number(c.getAttribute('text:c'))||1));else if(c.localName==='tab')t+='\t';else if(c.localName==='line-break')t+='\n';else if(!['note','annotation','p','h'].includes(c.localName))voir(c)}};
      voir(p);out.push(p.localName==='h'&&t.trim()?'# '+propre(t):t);
    }
    return {texte:out.join('\n')};
  }
  const BLOCS=new Set(['p','h1','h2','h3','h4','h5','h6','li','blockquote','div','pre','dt','dd','td','section','article','figcaption']);
  function blocs(corps){
    for(const x of [...corps.getElementsByTagName('*')])if(['script','style','svg','iframe','object','audio','video','noscript','template','nav'].includes(x.localName.toLowerCase()))x.remove();
    const out=[],nom=x=>x.localName.toLowerCase(),feuille=x=>![...x.getElementsByTagName('*')].some(y=>BLOCS.has(nom(y)));
    let suite='';
    const texte=x=>{let t='';for(const c of x.childNodes)if(c.nodeType===3)t+=c.data.replace(/\s+/g,' ');else if(c.nodeType===1)t+=nom(c)==='br'?'\n':texte(c);return t};
    const poser=(t,titre)=>{t=propre(t);if(t)out.push(titre?'# '+t.replace(/\n/g,' '):t)};
    const voir=x=>{
      for(const c of x.childNodes){
        if(c.nodeType===3){suite+=c.data.replace(/\s+/g,' ');continue}
        if(c.nodeType!==1)continue;
        if(BLOCS.has(nom(c))){poser(suite);suite='';if(feuille(c))poser(texte(c),/^h[1-4]$/.test(nom(c)));else{voir(c);poser(suite);suite=''}}
        else if(nom(c)==='br')suite+='\n';
        else if(feuille(c))suite+=texte(c);else voir(c);
      }
    };
    voir(corps);poser(suite);
    return out;
  }
  function page(texte){
    let d=null;
    if(/^\s*(<\?xml|<!DOCTYPE html[^>]*XHTML|<html[^>]*xmlns)/i.test(texte)){d=new DOMParser().parseFromString(texte,'application/xhtml+xml');if(d.getElementsByTagName('parsererror').length)d=null}
    d=d||new DOMParser().parseFromString(texte.replace(/<(title|script|style)([^>]*)\/>/gi,'<$1$2></$1>'),'text/html');
    const corps=d.getElementsByTagNameNS('*','body')[0];
    return corps?blocs(corps):[];
  }
  const relier=(base,lien)=>{const pile=base.split('/').slice(0,-1);let l=lien.split('#')[0];try{l=decodeURIComponent(l)}catch{}for(const x of l.split('/'))if(x==='..')pile.pop();else if(x&&x!=='.')pile.push(x);return pile.join('/')};
  async function epub(z){
    const racine=tous(xml(await z.lire('META-INF/container.xml')),'rootfile')[0]?.getAttribute('full-path');refuser(racine);
    const d=xml(await z.lire(racine)),objets=new Map(tous(d,'item').map(x=>[x.getAttribute('id'),x])),out=[];
    for(const r of tous(d,'itemref')){
      const o=objets.get(r.getAttribute('idref'));
      if(!o||r.getAttribute('linear')==='no'||/\bnav\b/.test(o.getAttribute('properties')||'')||!/x?html/.test(o.getAttribute('media-type')||''))continue;
      const nom=relier(racine,o.getAttribute('href')||'');
      if(z.a(nom))out.push(...page(await z.lire(nom)));
    }
    refuser(out.length,z.a('META-INF/encryption.xml')?'Ce livre est protégé contre la copie : TURÂTH ne peut pas l’ouvrir.':'Ce livre ne contient pas de texte. S’il s’agit d’images, ajoute plutôt son PDF.');
    // Un bloc par passage : la mise en page du livre est déjà faite.
    return {texte:out.map(x=>x.replace(/\n/g,' ')).join('\n'),titre:tous(d,'title')[0]?.textContent.trim(),auteur:tous(d,'creator')[0]?.textContent.trim(),mode:'lignes'};
  }
  /* Un vieux fichier texte arabe n'est pas toujours en UTF-8. */
  function decoder(octets){
    if(octets[0]===0xff&&octets[1]===0xfe)return new TextDecoder('utf-16le').decode(octets);
    if(octets[0]===0xfe&&octets[1]===0xff)return new TextDecoder('utf-16be').decode(octets);
    try{return new TextDecoder('utf-8',{fatal:true}).decode(octets)}catch{}
    const a=new TextDecoder('windows-1256').decode(octets),ar=(a.match(/[\u0621-\u064a]/g)||[]).length;
    return ar>octets.length*.3?a:new TextDecoder('windows-1252').decode(octets);
  }
  /* Le contenu décide, pas l'extension : {type:'pdf'|'image'|'texte', texte, titre, auteur, mode}. */
  async function ouvrir(fichier){
    refuser(fichier.size,'Ce fichier est vide.');
    const tete=new Uint8Array(await fichier.slice(0,1024).arrayBuffer()),debut=String.fromCharCode(...tete);
    if(debut.includes('%PDF-'))return {type:'pdf'};
    if(/^(\xff\xd8\xff|\x89PNG|GIF8|RIFF....WEBP|....ftyp(heic|heix|avif|mif1))/s.test(debut)||/^image\//.test(fichier.type))return {type:'image'};
    refuser(fichier.size<=MAX,'Ce fichier dépasse 64 Mo.');
    if(debut.startsWith('PK\u0003\u0004')){
      const z=await archive(fichier),x=z.a('word/document.xml')?await word(z):z.a('META-INF/container.xml')?await epub(z):z.a('content.xml')?await odt(z):null;
      refuser(x,'TURÂTH lit les fichiers PDF, Word (DOCX), LibreOffice (ODT), EPUB et texte.');
      return {type:'texte',...x};
    }
    refuser(!debut.startsWith('\xd0\xcf\x11\xe0'),'Ce fichier Word est d’un ancien format. Enregistre-le en DOCX ou en PDF, puis ajoute-le.');
    refuser(!debut.startsWith('{\\rtf'),'Ce format (RTF) n’est pas lu. Enregistre le texte en DOCX ou en PDF, puis ajoute-le.');
    refuser(!/^(ID3|OggS|RIFF|....ftyp)/s.test(debut)&&!/^(audio|video)\//.test(fichier.type),'Ceci est un enregistrement. Ajoute d’abord le texte, puis joins-lui cet audio.');
    const texte=decoder(new Uint8Array(await fichier.arrayBuffer()));
    if(/^\s*<(!doctype html|html|\?xml)/i.test(texte))return {type:'texte',texte:page(texte).join('\n')};
    return {type:'texte',texte};
  }
  return {ouvrir,decoder};
})();
