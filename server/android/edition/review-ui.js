const reviewStorage='turath-revision-planning-1';
let reviewRun=null;
function scheduled(){
  const corpus=Quran.reading().corpus;
  try{return ReviewPlan.parse(localStorage.getItem(reviewStorage),key=>!!corpus.byKey(key))}
  catch{return null}
}
function displayDate(days){
  return new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(days*86400000));
}
function changePlan(key,action){
  const rows=scheduled();
  if(!rows||!Quran.reading().corpus.byKey(key))return false;
  try{
    const result=ReviewPlan.change(rows,key,action,ReviewPlan.day());
    if(result.length)localStorage.setItem(reviewStorage,JSON.stringify(result));
    else localStorage.removeItem(reviewStorage);
    return true;
  }catch{return false}
}
function planButton(key){
  const rows=scheduled();
  if(!rows)return '<p>La liste ne peut pas être lue. Elle reste intacte.</p>';
  const item=rows.find(row=>row.key===key);
  return `<button type="button" data-plan-toggle="${key}" aria-pressed="${!!item}">
    ${icon('saved',16)} ${item?'Retirer de mes révisions':'Ajouter à mes révisions'}</button>`;
}
function planSection(){
  const rows=scheduled(),today=ReviewPlan.day();
  if(!rows)return '<p>Impossible de lire la liste de révision sur cet appareil.</p>';
  const due=ReviewPlan.keys(rows,today),next=rows.length?Math.min(...rows.map(r=>r.due)):null;
  return `<div class="t-source t-calendar">
    <h2>Mes révisions</h2>
    ${rows.length?`<p>${due.length?`${due.length} verset${due.length===1?'':'s'} à revoir aujourd’hui`:'Prochaine révision le '+displayDate(next)} · ${rows.length} au total</p>
      <div class="t-control">
      ${due.length?'<a class="button primary" href="#revision/jour">Réviser aujourd’hui</a>':''}
      <a class="button" href="#revision/liste">Parcourir la liste</a></div>`:
    '<p>Révèle un verset, puis ajoute-le à tes révisions. La liste reste sur cet appareil.</p>'}
    <details><summary>Comment fonctionne le calendrier ?</summary>
      <p>Tu décides quand revoir un verset. « Je le connais » espace les retours de 1, 3, 7, 14, 30 puis 60 jours. « Revoir demain » reprend le rythme du début.</p>
      <p>Seules les références, les dates et les étapes que tu choisis sont conservées ici. Tu peux retirer chaque verset de la liste.</p>
    </details></div>`;
}
function reviewScreen(source){
  const onlyFlags=source==='marques';
  if(onlyFlags)source='direct';
  const corpus=Quran.reading().corpus,rows=scheduled();
  const keys=source==='direct'?ReviewPlan.distinct(QuranLive.lastKeys(onlyFlags),k=>!!corpus.byKey(k)):
    ReviewPlan.keys(rows||[],ReviewPlan.day(),source==='liste');
  const heading=onlyFlags?'Mes repères du Direct':source==='direct'?'Après le Direct':source==='jour'?'Aujourd’hui':'Mes révisions';
  if(!keys.length)return `<section class="t-page t-drill"><h1>${heading}</h1>
    <p>${source==='direct'?'Aucune référence disponible. La session temporaire est effacée à la fermeture de l’application.':'Aucun verset à revoir ici.'}</p>
    ${discreetLink('revision','Choisir un passage')}</section>`;
  reviewRun={keys,source,index:0,visible:false,completed:0};
  return `<section class="t-page t-drill"><p class="t-kicker">Révision · Hors ligne</p>
    <h1>${heading}</h1>${source==='direct'?'<p class="t-lead">Les versets proposés sont regroupés sans répétition. Vérifie chaque référence avant de la conserver.</p>':''}
    <div id="review-run"></div><p>${discreetLink('revision','Retour aux révisions')}</p></section>`;
}
function showReview(){
  const root=$('#review-run');
  if(!root||!reviewRun)return;
  const {keys,index,visible,source,completed}=reviewRun;
  if(index>=keys.length){
    root.innerHTML=`<div class="t-source"><h2>Parcours terminé</h2>
      <p>Tu as révélé ${completed} verset${completed>1?'s':''} sur ${keys.length}.</p>
      ${source==='direct'?discreetLink('quran/live-intelligent','Retour au Direct'):''}</div>${planSection()}`;
    reviewRun=null;
    return;
  }
  const key=keys[index],c=Quran.reading().corpus,v=c.byKey(key);
  const item=scheduled()?.find(r=>r.key===key);
  const n=ReviewPlan.cadence[item?.level||0];
  const known=item?`<button data-review="later">Revoir demain</button>
    <button class="primary" data-review="known">Je le connais · +${n} j</button>`:'';
  root.innerHTML=`<div class="t-source"><div class="t-head"><strong>${e(c.data.surahs[v.s-1].name)} · ${key}</strong>
      <span>${index+1} / ${keys.length}</span></div>
    <progress max="${keys.length}" value="${index+1}" aria-label="Verset en cours"></progress>
    <div class="t-reveal" aria-live="polite">${visible?`<p lang="ar" dir="rtl">${e(v.ar)}</p>`:`${icon('quran',40)}<p>Récite le verset ${v.a}.</p>`}</div>
    <div class="t-control">${visible?`<button data-review="hide">Masquer</button>${known}`:'<button data-review="reveal" class="primary">Révéler le verset</button>'}
       <button data-review="next">${visible?(index+1===keys.length?'Terminer':'Suivant'):'Passer'}</button></div>
    ${visible||source!=='direct'?`<hr><span class="t-plan-slot">${planButton(key)}</span>`:''}
    ${item?`<p class="muted">Révision prévue le ${displayDate(item.due)}</p>`:''}</div>`;
  root.querySelector('[data-review]')?.focus({preventScroll:true});
}
main.addEventListener('click',ev=>{
  const b=ev.target.closest('button');
  if(!b)return;
  const key=b.dataset.planToggle;
  if(key){
    const remove=b.getAttribute('aria-pressed')==='true';
    if(!changePlan(key,remove?'remove':'add')){notice('Modification impossible. La liste est inchangée.');return;}
    if(reviewRun)showReview();
    else b.closest('.t-plan-slot').innerHTML=planButton(key);
    notice(remove?'Verset retiré de tes révisions.':'Verset ajouté à tes révisions.');
    return;
  }
  const action=b.dataset.review;
  if(!reviewRun||!action)return;
  if(action==='reveal'||action==='hide')reviewRun.visible=action==='reveal';
  else if(['known','later','next'].includes(action)){
    if(action!=='next'){
      if(!reviewRun.visible||!changePlan(reviewRun.keys[reviewRun.index],action)){
        notice('Impossible de modifier la date de révision.');return;
      }
    }
    if(reviewRun.visible)reviewRun.completed++;
    reviewRun.index++;reviewRun.visible=false;
  }
  showReview();
});
