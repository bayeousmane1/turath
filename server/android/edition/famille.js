/* Mode familial : un accueil réduit à trois actions choisies. Rien n'est envoyé ; un réglage local. */
const Famille=(()=>{
  const KEY='turath.famille.1';
  const TOUTES=[
    {id:'quran',label:'Lire le Coran',hint:'Texte et traduction du sens',href:'#quran',open:['quran','mushaf'],icon:'quran'},
    {id:'prieres',label:'Heures de prière',hint:'La prochaine, et les cinq du jour',href:'#prieres',open:['prieres'],icon:'mosquee'},
    {id:'apprendre',label:'Apprendre',hint:'Mémoriser le Coran',href:'#apprendre',open:['apprendre'],icon:'apprendre'},
    {id:'direct',label:'Direct',hint:'Suivre une récitation',href:'#quran/live-intelligent',open:['quran/live-intelligent','quran/live'],icon:'live'},
    {id:'wirds',label:'Mes wirds',hint:'Lecture et chapelet',href:'#wirds',open:['wirds'],icon:'star'},
    {id:'ecoute',label:'Écouter',hint:'Sourates à la suite',href:'#ecoute',open:['ecoute'],icon:'casque'},
    {id:'qibla',label:'Qibla',hint:'Trouver la direction',href:'#qibla',open:['qibla'],icon:'qibla'},
    {id:'livres',label:'Mes livres',hint:'Khassaïdes et textes',href:'#livres',open:['livres'],icon:'library'},
    {id:'patrimoine',label:'Patrimoine Soufi',hint:'La vie des maîtres',href:'#patrimoine',open:['patrimoine','livres'],icon:'arche'}
  ];
  // Seules les rubriques présentes dans cette édition sont proposées.
  const ACTIONS=()=>TOUTES.filter(a=>present(a.href.slice(1)));
  const esc=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  let gate=null;
  function read(){
    try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');
      const keep=Array.isArray(x.keep)?x.keep.filter(id=>ACTIONS().some(a=>a.id===id)).slice(0,3):[];
      return {on:!!x.on&&keep.length>0,keep};
    }catch{return {on:false,keep:[]}}
  }
  function write(v){try{localStorage.setItem(KEY,JSON.stringify(v));return true}catch{return false}}
  const on=()=>read().on;
  const chosen=()=>read().keep.map(id=>ACTIONS().find(a=>a.id===id));
  function allowed(hash){
    const h=hash.replace(/^#/,'')||'home';
    if(h==='home'||h==='famille')return true;
    return chosen().some(a=>a.open.some(p=>h===p||h.startsWith(p+'/')));
  }
  // Called at the start of every route. True: this route is closed, home opens instead.
  function guard(page){
    const active=on();
    document.body.classList.toggle('fam-on',active);
    document.body.classList.toggle('fam-sub',active&&page!=='home');
    if(active&&!document.querySelector('.fam-back'))document.body.insertAdjacentHTML('beforeend','<a class="fam-back" href="#home">⌂ Accueil</a>');
    if(!active||allowed(location.hash))return false;
    location.replace('#home');
    return true;
  }
  function home(){
    return '<section class="fam"><p class="fam-eyebrow">TURÂTH · accueil familial</p><h1>Que veux-tu faire&nbsp;?</h1><div class="fam-grid">'+
      chosen().map(a=>'<a class="fam-tile" href="'+a.href+'"><span class="fam-icon" aria-hidden="true">'+icon(a.icon,34)+'</span><b>'+esc(a.label)+'</b><small>'+esc(a.hint)+'</small></a>').join('')+
      '</div><a class="fam-quiet" href="#famille">Réglages du mode familial</a></section>';
  }
  function exitGate(){
    gate={a:11+Math.floor(Math.random()*29),b:11+Math.floor(Math.random()*29)};
    return '<section class="fam fam-setup"><p class="fam-eyebrow">Mode familial actif</p><h1>Quitter le mode familial</h1>'+
      '<p>Pour un adulte : écris le résultat, puis valide.</p><form class="fam-gate" data-fam-form="exit"><label>'+gate.a+' + '+gate.b+' =<input name="answer" inputmode="numeric" autocomplete="off" required></label>'+
      '<button type="submit">Quitter</button></form><p class="fam-error" role="alert"></p><a class="fam-quiet" href="#home">Revenir à l’accueil familial</a></section>';
  }
  function setup(){
    const cur=read().keep;
    return '<section class="fam fam-setup"><p class="fam-eyebrow">Accessibilité</p><h1>Mode familial</h1>'+
      '<p>L’accueil ne montre plus que trois actions, en grand. Les notes, les fichiers, le Cercle et les paramètres sont masqués. Pour quitter, une petite opération est demandée.</p>'+
      '<form data-fam-form="on"><fieldset><legend>Choisis jusqu’à trois actions</legend>'+
      ACTIONS().map(a=>'<label class="fam-pick"><input type="checkbox" name="keep" value="'+a.id+'"'+(cur.includes(a.id)?' checked':'')+'><span class="fam-icon" aria-hidden="true">'+icon(a.icon,34)+'</span><span><b>'+esc(a.label)+'</b><small>'+esc(a.hint)+'</small></span></label>').join('')+
      '</fieldset><button type="submit">Activer le mode familial</button></form><p class="fam-error" role="alert"></p></section>';
  }
  const page=()=>on()?exitGate():setup();
  document.addEventListener('change',ev=>{
    const box=ev.target.closest?.('[data-fam-form=on] input[name=keep]');if(!box)return;
    const all=[...box.form.querySelectorAll('input[name=keep]')],n=all.filter(x=>x.checked).length;
    for(const x of all)x.disabled=!x.checked&&n>=3;
  });
  document.addEventListener('submit',ev=>{
    const form=ev.target.closest?.('[data-fam-form]');if(!form)return;
    ev.preventDefault();
    const err=form.parentElement.querySelector('.fam-error');
    if(form.dataset.famForm==='on'){
      const keep=[...form.querySelectorAll('input[name=keep]:checked')].map(x=>x.value).slice(0,3);
      if(!keep.length){err.textContent='Choisis au moins une action.';return}
      if(!write({on:true,keep})){err.textContent='Réglage impossible à enregistrer sur cet appareil.';return}
      location.hash='#home';
    }else{
      const v=Number(form.answer.value.trim());
      if(!gate||v!==gate.a+gate.b){err.textContent='Résultat incorrect.';form.answer.value='';return}
      write({on:false,keep:read().keep});gate=null;
      document.body.classList.remove('fam-on','fam-sub');
      location.hash='#home';
    }
  });
  return {on,guard,home,page,allowed};
})();
ajouter('famille',{page:Famille.page});
