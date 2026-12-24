/* Révision d'un passage, de mémoire. */
const drillKey='turath-revision-1';
let drill=null;
function revision(reference){
  if(['direct','marques','jour','liste'].includes(reference))return reviewScreen(reference);
  const {corpus,current:last}=Quran.reading();
  const current=corpus.byKey(reference)||last;
  const options=corpus.data.surahs.map(s=>`<option value="${s.id}" ${s.id===current.s?'selected':''}>${s.id}. ${e(s.name)} · ${s.ar}</option>`).join('');
  const max=corpus.data.surahs[current.s-1].count;
  let previous=null;
  try{
    const r=JSON.parse(localStorage.getItem(drillKey));
    if(r&&[r.s,r.from,r.to,r.pos].every(Number.isInteger)&&r.from>0&&r.from<=r.pos&&r.pos<=r.to&&r.to<=corpus.data.surahs[r.s-1]?.count)previous=r;
  }catch{}
  drill=previous;
  return `<section class="t-page t-drill"><p class="t-kicker">Coran · Hors ligne</p><h1>Révision</h1>
    <p class="t-lead">Récite de mémoire, puis révèle le verset pour le comparer au texte. Aucun micro nécessaire.</p>
    <div id="drill-body">${previous?`<div class="t-resume"><button class="primary" data-drill="resume">${icon('loop',18)} Reprendre ${previous.s}:${previous.pos}</button><button data-drill="erase">Effacer la reprise</button></div>`:''}
      <form class="t-source" id="drill-plan">
        <label>Sourate<select id="drill-surah">${options}</select></label>
        <div class="t-duo"><label>Premier verset<input id="drill-from" type="number" inputmode="numeric" min="1" max="${max}" required value="${current.a}"></label>
          <label>Dernier verset<input id="drill-to" type="number" inputmode="numeric" min="1" max="${max}" required value="${Math.min(max,current.a+6)}"></label></div>
        <button type="submit" class="primary">Commencer ${icon('arrow',18)}</button>
      </form>${planSection()}
    </div><p class="muted">Texte de Tanzil · <a href="#quran/about">Sources et édition</a></p></section>`;
}
function drillCard(visible=false){
  const c=Quran.reading().corpus,{s,from,to,pos}=drill,v=c.byKey(s+':'+pos);
  const control=(name,label,css='')=>`<button data-drill="${name}" class="${css}">${label}</button>`;
  $('#drill-body').innerHTML=`<div class="t-source"><div class="t-head"><strong>${e(c.data.surahs[s-1].name)} · ${v.key}</strong>
    <span>${pos-from+1} / ${to-from+1}</span></div>
    <progress max="${to-from+1}" value="${pos-from+1}" aria-label="Position dans le passage"></progress>
    <div class="t-reveal" aria-live="polite">${visible?`<p lang="ar" dir="rtl">${e(v.ar)}</p>`:`${icon('quran',40)}<p>Récite le verset ${pos}.</p>`}</div>
    <div class="t-control">${visible?control('hide','Masquer'):control('reveal','Révéler le verset','primary')}
      ${pos>from?control('prev','Précédent'):''}${visible?(pos===to?control('again','Recommencer','primary'):control('next','Suivant','primary')):''}</div>
    ${visible?`<span class="t-plan-slot">${planButton(v.key)}</span>`:''}
    <hr>${control('save','Sauvegarder ma position')} ${control('stop','Choisir un passage')}</div>`;
  $('#drill-body [data-drill]')?.focus({preventScroll:true});
}
function revisionMontee(page){
  if(!$('#review-run'))reviewRun=null;
  if(page!=='revision')drill=null;
  if(page==='revision'){
    if(!$('#drill-plan')){drill=null;showReview();return;}
    const first=$('#drill-from'),last=$('#drill-to'),surah=$('#drill-surah');
    surah.onchange=()=>{
      const max=QuranData.surahs[+surah.value-1].count;
      first.max=last.max=max;first.value=1;last.value=Math.min(max,7);last.setCustomValidity('');
    };
    first.oninput=last.oninput=()=>last.setCustomValidity('');
    $('#drill-plan').onsubmit=event=>{
      event.preventDefault();
      if(+first.value>+last.value){last.setCustomValidity('Le dernier verset doit suivre le premier ou être identique.');last.reportValidity();return;}
      drill={s:+surah.value,from:+first.value,to:+last.value,pos:+first.value};drillCard();
    };
  }
}
main.addEventListener('click',ev=>{
  const b=ev.target.closest('button');
  if(!b)return;
  if(drill&&b.dataset.drill){
    switch(b.dataset.drill){
      case 'erase': try{localStorage.removeItem(drillKey);route()}catch{notice('Effacement impossible.')}return;
      case 'stop':route();return;
      case 'save':try{localStorage.setItem(drillKey,JSON.stringify(drill));notice('Position conservée sur cet appareil.')}catch{notice('Enregistrement impossible.')}return;
      case 'next':drill.pos=Math.min(drill.to,drill.pos+1);break;
      case 'prev':drill.pos=Math.max(drill.from,drill.pos-1);break;
      case 'again':drill.pos=drill.from;break;
    }
    drillCard(b.dataset.drill==='reveal');
  }
});
ajouter('revision',{page:revision,mount:revisionMontee,onglet:'quran'});
