/* Affichage basse vision : agrandissement de toute l'interface et contraste renforcé. Réglage local. */
const Affichage=(()=>{
  const KEY='turath.affichage.1',SIZES=[[1,'Normal'],[1.15,'Grand'],[1.3,'Très grand'],[1.5,'Maximum']];
  function read(){
    try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');
      return {zoom:SIZES.some(([v])=>v===x.zoom)?x.zoom:1,contrast:!!x.contrast,bold:!!x.bold};
    }catch{return {zoom:1,contrast:false,bold:false}}
  }
  /* Un téléphone réglé en grands caractères grossit les lettres de la page sans agrandir le reste : il y a moins de place pour les
     mêmes mots. On mesure de combien, une fois. Les écrans prennent alors le rangement de l'affichage agrandi, et les plus grandes
     lettres du Coran en tiennent compte, pour que chaque mot y reste entier (lecture.css, kamil.css). */
  const TEXTE=(()=>{
    const h=document.documentElement,e=document.createElement('i');
    e.style.fontSize='100px';h.append(e);
    const fois=Math.round(parseFloat(getComputedStyle(e).fontSize))/100;
    e.remove();return fois||1;
  })();
  function apply(v=read()){
    const h=document.documentElement;
    h.style.setProperty('--lv-zoom',String(v.zoom));
    if(TEXTE>1)h.style.setProperty('--lv-texte',String(TEXTE));
    h.classList.toggle('lv-zoom',v.zoom!==1||TEXTE>=1.25);
    h.classList.toggle('lv-contrast',v.contrast);
    h.classList.toggle('lv-bold',v.bold);
  }
  function save(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}apply(v)}
  function page(){
    const v=read();
    const radio=([z,label])=>'<label class="lv-choice"><input type="radio" name="lv-zoom" value="'+z+'"'+(v.zoom===z?' checked':'')+'><span class="lv-t'+SIZES.findIndex(x=>x[0]===z)+'">'+label+'</span></label>';
    const toggle=(k,h,p)=>'<label class="lv-choice lv-toggle"><input type="checkbox" name="lv-'+k+'"'+(v[k]?' checked':'')+'><span><b>'+h+'</b><small>'+p+'</small></span></label>';
    return '<section class="fam fam-setup lv-page"><p class="fam-eyebrow">Accessibilité</p><h1>Affichage</h1>'+
      '<p>Ces réglages s’appliquent à toute l’application sur cet appareil. Le mode Prière et le plein écran des wirds gardent leur propre taille, calculée pour remplir l’écran.</p>'+
      '<fieldset><legend>Taille de l’interface</legend><div class="lv-sizes">'+SIZES.map(radio).join('')+'</div></fieldset>'+
      '<fieldset><legend>Lisibilité</legend>'+toggle('contrast','Contraste renforcé','Couleurs plus marquées, textes plus nets.')+toggle('bold','Texte plus épais','Caractères latins en gras.')+'</fieldset>'+
      '<p class="lv-sample" dir="rtl" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p><p class="lv-sample">Aperçu du texte avec les réglages choisis.</p>'+
      '<a class="fam-quiet" href="#parametres">Revenir aux paramètres</a></section>';
  }
  document.addEventListener('change',ev=>{
    const t=ev.target;if(!t.closest?.('.lv-page'))return;
    const v=read();
    if(t.name==='lv-zoom')v.zoom=Number(t.value);
    if(t.name==='lv-contrast')v.contrast=t.checked;
    if(t.name==='lv-bold')v.bold=t.checked;
    save(v);
  });
  apply();
  return {page,apply};
})();
ajouter('affichage',{page:Affichage.page,garde:{nom:'affichage',lire(){try{return JSON.parse(localStorage.getItem('turath.affichage.1')||'null')}catch{return null}},rendre(d){try{if(!localStorage.getItem('turath.affichage.1')&&d&&typeof d==='object')localStorage.setItem('turath.affichage.1',JSON.stringify({zoom:d.zoom,contrast:!!d.contrast,bold:!!d.bold}))}catch{}Affichage.apply()}}});
