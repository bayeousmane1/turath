/* Explication d'un verset: a written synthesis, a short commentary, then the classical texts themselves. All offline. */
const Tafsir=(()=>{'use strict';
const T=TafsirCore,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sizeKey='turath-tafsir-taille',pages=new Map(),files=new Map();
let ctx=null,verse=null,page=null,books=null,cites=[],trail=[],run=0,left=0,scale=1,reading=null;
try{const n=Number(localStorage.getItem(sizeKey));if(n>=.8&&n<=1.8)scale=n}catch{}
const dialog=()=>document.querySelector('#q-modal'),body=()=>dialog()?.querySelector('.q-modal-body');
async function load(path,kind){const r=await fetch('tafsir/'+path);if(!r.ok)throw Error('Texte absent de cette installation : '+path);return r[kind]()}
// Two surahs of texts at most are kept: some commentaries hold a megabyte for a single surah.
async function kept(map,key,max,get){if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);return v}const v=await get();map.set(key,v);while(map.size>max)map.delete(map.keys().next().value);return v}
const act=(a,html,attrs='')=>`<button type="button" data-tf="${a}" ${attrs}>${html}</button>`;
const dead=a=>`m. ${a.h} H / ${a.ad}`;
const where=(s,from,to)=>from===to?`verset ${s}:${from}`:`versets ${s}:${from} à ${to}`;
const goTo=(i,html,attrs='')=>`<button type="button" data-q="explain" data-i="${i}" ${attrs}>${html}</button>`;

function cite([id,view,quote,ref]){
  const a=T.author(id),n=cites.push({id,quote,ref})-1;
  return `<li>${act('cite',`<span class="tf-who"><strong>${esc(a.name)}</strong><small>${dead(a)}</small></span><span class="tf-view">${esc(view)}</span><span class="tf-quote" lang="ar" dir="rtl">${esc(quote)}</span><span class="tf-open">${esc(a.book)}, lire le passage ›</span>`,`data-n="${n}" class="tf-cite"`)}</li>`;
}
function written(x){
  const people=new Set([...x.c,...x.q.flatMap(q=>q[1])].map(c=>c[0]));
  return `<section class="tf-core"><p class="tf-kicker">Explication croisée</p><p class="tf-lead">${esc(x.e)}</p>${x.t.map(p=>`<p>${esc(p)}</p>`).join('')}</section>
  ${x.w.length?`<section><h3>Les mots</h3><dl class="tf-words">${x.w.map(([ar,tr,sense])=>`<div><dt><span lang="ar" dir="rtl">${esc(ar)}</span><i>${esc(tr)}</i></dt><dd>${esc(sense)}</dd></div>`).join('')}</dl></section>`:''}
  ${x.c.length?`<section><h3>Les circonstances</h3><ul class="tf-cites">${x.c.map(cite).join('')}</ul></section>`:''}
  <section><h3>Ce que disent les commentateurs</h3><p class="q-note">${people.size} commentateurs cités ici. Chaque avis ouvre son texte arabe, à la phrase citée.</p>${x.q.map(([q,list])=>`${q?`<h4>${esc(q)}</h4>`:''}<ul class="tf-cites">${list.map(cite).join('')}</ul>`).join('')}</section>
  ${x.l.length?`<section><h3>À relire avec ce verset</h3><div class="tf-near">${x.l.map(k=>{const v=ctx.corpus.byKey(k);return v?goTo(v.i,`<b>${esc(k)}</b><span>${esc(v.fr||ctx.corpus.data.surahs[v.s-1].name)}</span>`,'data-back="1"'):''}).join('')}</div></section>`:''}`;
}
function shortNote(text){
  return `<section class="tf-short"><h3>En bref</h3><p class="tf-prose">${esc(text.replace(/\s?\(\s*\)/g,''))}</p><p class="q-note">Al-Mukhtaṣar, commentaire abrégé contemporain du Centre Tafsir (Riyad), traduit en français. Une lecture parmi d’autres.</p></section>`;
}
function shelf(){
  const rows=T.AUTHORS.map(a=>({a,span:T.covers(page.b[a.id],verse.a)})),here=rows.filter(r=>r.span),none=rows.filter(r=>!r.span);
  return `<section><h3>Lire les textes</h3><p class="q-note">${here.length} commentaires classiques en arabe, du plus ancien au plus récent, sur cet appareil.</p><ol class="tf-shelf">${here.map(({a,span})=>`<li>${act('read',`<span class="tf-year">${a.ad}</span><span><strong>${esc(a.name)}</strong> <i>${esc(a.book)}</i><small>${esc(a.trait)}${span[0]!==span[1]?` Explique ensemble les ${where(verse.s,...span)}.`:''}</small></span><span aria-hidden="true">›</span>`,`data-book="${a.id}"`)}</li>`).join('')}</ol>${none.length?`<p class="q-note">Sans commentaire propre à ce verset : ${none.map(r=>esc(r.a.name)).join(', ')}.</p>`:''}</section>`;
}
function footer(x){
  return `<details class="tf-about"><summary>D’où vient cette explication ?</summary>${x?`<p>L’explication croisée est rédigée à partir des commentaires cités. Chaque citation arabe a été retrouvée mot pour mot dans le livre indiqué. Le résumé français des avis reste une rédaction de TURÂTH : aucun savant ne l’a encore relu.</p>`:''}<p>Les textes arabes viennent de la collection libre tafsir_api. Les notes des éditeurs modernes ont été retirées, la rédaction des auteurs est inchangée. En cas de doute, l’édition imprimée fait foi.</p><p>Ceci aide à comprendre et ne remplace pas une fatwa ni un enseignant.</p></details>`;
}
function paint(){
  const v=verse,x=page.x[v.a],out=body();if(!out)return;
  cites=[];reading=null;
  const packs=ctx.packs.flatMap(p=>p.entries.filter(e=>e.key===v.key).map(e=>({p,e})));
  out.innerHTML=`<div class="tf">${trail.length?`<p>${goTo(trail.at(-1).i,`‹ Revenir à ${esc(trail.at(-1).key)}`,'data-back="0" class="tf-return"')}</p>`:''}
  <section class="tf-verse"><p class="q-ar" lang="ar" dir="rtl">${esc(v.ar)}</p>${v.fr?`<p class="tf-fr">${esc(v.fr)}</p><p class="q-note">Traduction du sens : Muhammad Hamidullah.</p>`:''}</section>
  ${x?written(x):''}${shortNote(page.m[v.a-1])}
  ${x?'':`<p class="tf-wait">L’explication croisée de ce verset n’est pas encore écrite. Les commentaires ci-dessous sont complets.</p>`}
  ${shelf()}
  <section id="tf-mine" ${packs.length?'':'hidden'}><h3>Mes commentaires importés</h3><div id="study-compare"></div>${packs.map(({p,e})=>`<details><summary>${esc(p.title)} · ${esc(p.author)}</summary><p class="q-note">Import privé non relu · ${esc(p.source)} · ${esc(e.ref)} · ${esc(p.rights)}</p><p class="q-longtext" dir="auto">${esc(e.text)}</p></details>`).join('')}</section>
  ${footer(x)}
  <div class="q-page-nav">${goTo(v.i-1,'‹ Verset précédent',v.i===1?'disabled':'')}${goTo(v.i+1,'Verset suivant ›',v.i===6236?'disabled':'')}</div></div>`;
  const gen=run;
  Promise.resolve(QuranStudy.show(v.key)).then(()=>{const mine=document.querySelector('#tf-mine');if(gen===run&&mine?.querySelector('.study-comment'))mine.hidden=false;else if(gen===run)mine?.querySelector('#study-compare')?.replaceChildren()}).catch(()=>{});
}
async function open(v,c){
  if(c.back&&verse&&verse.key!==v.key)trail.push(verse);
  else if(trail.at(-1)?.key===v.key)trail.pop();
  else trail=[];
  ctx=c;verse=v;reading=null;left=0;const gen=++run,name=c.corpus.data.surahs[v.s-1].name;
  c.show(`Explication · ${name} ${v.key}`,`<p class="tf-load" role="status">Ouverture des commentaires…</p>`);
  dialog()?.classList.add('tf-sheet');dialog()?.scrollTo(0,0);
  try{
    const p=await kept(pages,v.s,3,()=>load(v.s+'.json','json'));
    if(gen!==run)return;
    page=p;paint();
  }catch(e){if(gen===run&&body())body().innerHTML=`<div class="tf"><p class="q-ar" lang="ar" dir="rtl">${esc(v.ar)}</p><p>${esc(v.fr)}</p><p role="alert">Les commentaires n’ont pas pu s’ouvrir. ${esc(e.message)}</p></div>`}
}
/* The original Arabic text, at the quoted sentence or where the verse is quoted. */
async function read(id,quote='',ref=''){
  const a=T.author(id),v=ref?ctx.corpus.byKey(ref):verse,out=body(),gen=++run;if(!a||!v||!out)return;
  if(!reading)left=dialog().scrollTop;
  out.innerHTML=`<div class="tf"><p class="tf-load" role="status">Ouverture de ${esc(a.name)}…</p></div>`;
  try{
    books??=await load('livres.json','json');
    const buffer=await kept(files,id+'/'+v.s,2,()=>load(`${id}/${v.s}.bin`,'arrayBuffer')),b=await T.passage(buffer,books.tables[id],v.a);
    if(gen!==run)return;
    if(!b)throw Error('Ce commentaire ne s’arrête pas sur ce verset.');
    reading={id,quote,ref};
    const mark=quote?T.locate(b.text,quote):null,seen=mark?-1:T.verseAt(b.text,v.ws.join(' ')),from=seen>(b.from===b.to?1500:0)?seen:-1,rows=T.pieces(b.text,mark||(from>0?[from,b.text.indexOf('﴾',from)+1]:null));
    const spans=page.b,near=T.AUTHORS.filter(x=>T.covers(spans[x.id],verse.a)),at=near.findIndex(x=>x.id===id);
    out.innerHTML=`<div class="tf tf-text"><div class="tf-bar">${act('back','‹ Explication')}<span>${act('small','A−','aria-label="Réduire le texte"')}${act('large','A+','aria-label="Agrandir le texte"')}</span></div>
    <header><p class="tf-kicker">${dead(a)}</p><h3>${esc(a.full)}</h3><p class="tf-book"><span lang="ar" dir="rtl">${esc(a.ar)}</span> · ${esc(a.book)}</p><p class="q-note">${esc(a.trait)} Commentaire des ${where(v.s,b.from,b.to)}.</p></header>
    <div class="tf-ar" lang="ar" dir="rtl">${rows.map(row=>`<p>${row.map(p=>{const t=esc(p.text),s=p.verse?`<b>${t}</b>`:t;return p.mark?`<mark>${s}</mark>`:s}).join('')}</p>`).join('')}</div>
    ${ref?'':`<div class="q-page-nav">${at>0?act('read','‹ '+esc(near[at-1].name),`data-book="${near[at-1].id}"`):'<span></span>'}${at>=0&&at<near.length-1?act('read',esc(near[at+1].name)+' ›',`data-book="${near[at+1].id}"`):''}</div>`}</div>`;
    size();
    out.style.setProperty('--tf-top',(dialog().querySelector('.q-modal-head')?.offsetHeight||78)+'px');
    const spot=out.querySelector('mark');
    if(spot)spot.scrollIntoView({block:'center',behavior:'instant'});else dialog().scrollTo(0,0);
  }catch(e){if(gen===run)out.innerHTML=`<div class="tf"><div class="tf-bar">${act('back','‹ Explication')}</div><p role="alert">${esc(e.message)}</p></div>`;reading={id,quote,ref}}
}
function size(){body()?.querySelector('.tf-ar')?.style.setProperty('--tf-scale',scale)}
function click(ev){
  const b=ev.target.closest('[data-tf]');if(!b||!verse)return;
  const a=b.dataset.tf;
  if(a==='cite'){const c=cites[Number(b.dataset.n)];if(c)read(c.id,c.quote,c.ref)}
  else if(a==='read')read(b.dataset.book);
  else if(a==='back'){run++;const y=left;paint();dialog().scrollTo(0,y)}
  else if(a==='small'||a==='large'){scale=Math.min(1.8,Math.max(.8,Math.round((scale+(a==='large'?.1:-.1))*10)/10));try{localStorage.setItem(sizeKey,scale)}catch{}size()}
}
document.addEventListener('click',click);
return {open};
})();
