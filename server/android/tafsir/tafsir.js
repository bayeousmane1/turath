/* Explication d'un verset : un résumé croisé des commentaires classiques, en français, hors connexion. */
const Tafsir=(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pages=new Map();
let ctx=null,verse=null,trail=[],run=0;
const dialog=()=>document.querySelector('#q-modal'),body=()=>dialog()?.querySelector('.q-modal-body');
async function load(s){
  if(!pages.has(s)){const r=await fetch(`tafsir/${s}.json`);if(!r.ok)throw Error('Texte absent de cette installation.');pages.set(s,await r.json())}
  return pages.get(s);
}
const goTo=(i,html,attrs='')=>`<button type="button" data-q="explain" data-i="${i}" ${attrs}>${html}</button>`;
const says=list=>`<ul class="tf-says">${list.map(([name,view])=>`<li><strong>${esc(name)}</strong><span>${esc(view)}</span></li>`).join('')}</ul>`;

function written(x){
  return `<section class="tf-core"><p class="tf-lead">${esc(x.e)}</p>${x.t.map(p=>`<p>${esc(p)}</p>`).join('')}</section>
  ${x.c.length?`<section><h3>Les circonstances</h3>${says(x.c)}</section>`:''}
  <section><h3>Ce que disent les commentateurs</h3>${x.q.map(([q,list])=>`${q?`<h4>${esc(q)}</h4>`:''}${says(list)}`).join('')}</section>
  ${x.w.length?`<section><h3>Les mots</h3><dl class="tf-words">${x.w.map(([ar,tr,sense])=>`<div><dt><span lang="ar" dir="rtl">${esc(ar)}</span><i>${esc(tr)}</i></dt><dd>${esc(sense)}</dd></div>`).join('')}</dl></section>`:''}
  ${x.l.length?`<section><h3>À relire avec ce verset</h3><div class="tf-near">${x.l.map(k=>{const v=ctx.corpus.byKey(k);return v?goTo(v.i,`<b>${esc(k)}</b><span>${esc(v.fr||ctx.corpus.data.surahs[v.s-1].name)}</span>`,'data-back="1"'):''}).join('')}</div></section>`:''}
  <details class="tf-about"><summary>D’où vient cette explication ?</summary><p>C’est un résumé de TURÂTH, rédigé à partir de seize commentaires arabes classiques, de Ṭabarî aux Jalâlayn. Chaque avis s’appuie sur une phrase retrouvée dans le livre de son auteur, mais aucun savant n’a encore relu ce résumé.</p><p>Il aide à comprendre et ne remplace pas une fatwa ni un enseignant.</p></details>`;
}
const brief=text=>`<section class="tf-short"><h3>En bref</h3><p class="tf-prose">${esc(text.replace(/\s?\(\s*\)/g,''))}</p><p class="q-note">Al-Mukhtaṣar, commentaire abrégé du Centre Tafsir (Riyad). Le résumé croisé de ce verset n’est pas encore écrit.</p></section>`;

function paint(page){
  const v=verse,x=page.x[v.a],out=body();if(!out)return;
  const packs=ctx.packs.flatMap(p=>p.entries.filter(e=>e.key===v.key).map(e=>({p,e})));
  out.innerHTML=`<div class="tf">${trail.length?`<p>${goTo(trail.at(-1).i,`‹ Revenir à ${esc(trail.at(-1).key)}`,'data-back="0" class="tf-return"')}</p>`:''}
  <section class="tf-verse"><p class="q-ar" lang="ar" dir="rtl">${esc(v.ar)}</p>${v.fr?`<p class="tf-fr">${esc(v.fr)}</p><p class="q-note">Traduction du sens : Muhammad Hamidullah.</p>`:''}</section>
  ${x?written(x):brief(page.m[v.a])}
  <section id="tf-mine" ${packs.length?'':'hidden'}><h3>Mes commentaires importés</h3><div id="study-compare"></div>${packs.map(({p,e})=>`<details><summary>${esc(p.title)} · ${esc(p.author)}</summary><p class="q-note">Import privé non relu · ${esc(p.source)} · ${esc(e.ref)} · ${esc(p.rights)}</p><p class="q-longtext" dir="auto">${esc(e.text)}</p></details>`).join('')}</section>
  <div class="q-page-nav">${goTo(v.i-1,'‹ Verset précédent',v.i===1?'disabled':'')}${goTo(v.i+1,'Verset suivant ›',v.i===6236?'disabled':'')}</div></div>`;
  const gen=run;
  Promise.resolve(QuranStudy.show(v.key)).then(()=>{const mine=document.querySelector('#tf-mine');if(gen===run&&mine?.querySelector('.study-comment'))mine.hidden=false;else if(gen===run)mine?.querySelector('#study-compare')?.replaceChildren()}).catch(()=>{});
}
async function open(v,c){
  if(c.back&&verse&&verse.key!==v.key)trail.push(verse);
  else if(trail.at(-1)?.key===v.key)trail.pop();
  else trail=[];
  ctx=c;verse=v;const gen=++run;
  c.show(`Explication · ${c.corpus.data.surahs[v.s-1].name} ${v.key}`,`<p class="tf-load" role="status">Ouverture de l’explication…</p>`);
  dialog()?.classList.add('tf-sheet');dialog()?.scrollTo(0,0);
  try{const page=await load(v.s);if(gen===run)paint(page)}
  catch(e){if(gen===run&&body())body().innerHTML=`<div class="tf"><p class="q-ar" lang="ar" dir="rtl">${esc(v.ar)}</p><p>${esc(v.fr)}</p><p role="alert">L’explication n’a pas pu s’ouvrir. ${esc(e.message)}</p></div>`}
}
return {open};
})();
