/* Paramètres : l'apparence, le confort de lecture, et la sauvegarde en un seul fichier. Tout reste sur l'appareil. */
const Reglages=(()=>{
  const CLE='turath.reglages.1',VU='turath.sauvegarde.1';
  const THEMES=[['ivory','Ivoire','Clair, comme une page'],['emerald','Émeraude','Sombre et vert'],['lapis','Lapis','Sombre et bleu nuit']];
  const DEFAUT={theme:'ivory',size:32,spacing:1.9,phonetic:true,translation:true};
  const borne=(v,a,b,d)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
  const sain=x=>({theme:THEMES.some(t=>t[0]===x?.theme)?x.theme:DEFAUT.theme,size:borne(x?.size,22,56,DEFAUT.size),spacing:borne(x?.spacing,1.4,2.6,DEFAUT.spacing),phonetic:x?.phonetic!==false,translation:x?.translation!==false});
  const lire=()=>{try{return JSON.parse(localStorage.getItem(CLE)||'null')}catch{return null}};
  let etat=sain(lire()),venu=null;
  function appliquer(){
    const h=document.documentElement;
    h.dataset.theme=etat.theme;
    h.style.setProperty('--arabic',etat.size+'px');
    h.style.setProperty('--leading',String(etat.spacing));
    Quran.teindre();
  }
  function changer(cle,v){
    etat=sain({...etat,[cle]:v});
    try{localStorage.setItem(CLE,JSON.stringify(etat))}catch{notice('Réglage appliqué, mais impossible à garder sur cet appareil.')}
    appliquer();
  }
  const suivant=()=>{const i=THEMES.findIndex(t=>t[0]===etat.theme);changer('theme',THEMES[(i+1)%THEMES.length][0])};
  const neuf=()=>!lire();
  const jour=d=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long'}).format(d);
  const derniere=()=>{const t=Number((()=>{try{return localStorage.getItem(VU)}catch{return 0}})());return t?`Dernière sauvegarde : ${jour(new Date(t))}.`:'Aucune sauvegarde faite sur cet appareil.'};

  function page(){
    const bascule=(k,t,s)=>`<label class="rg-ligne"><span><strong>${t}</strong><small>${s}</small></span><input type="checkbox" role="switch" data-rg="${k}"${etat[k]?' checked':''}></label>`;
    return `<section class="t-page rg-page"><h1>Paramètres</h1>
      <section class="rg-garde"><span class="t-disc">${icon('garder',27)}</span><div>
        <h2>Sauvegarder ou restaurer mes favoris et notes</h2>
        <p>Un seul fichier garde tes versets, tes notes, tes livres en texte, ton apprentissage et tes réglages.</p>
        <div class="t-control"><button type="button" class="primary" data-rg-faire="sauver">${icon('garder',18)} Sauvegarder</button>
          <button type="button" data-rg-faire="choisir">${icon('ouvrir',18)} Restaurer</button></div>
        <input type="file" id="rg-fichier" accept=".json,application/json" hidden aria-label="Choisir une sauvegarde">
        <p class="rg-note" id="rg-etat"><span id="rg-date">${derniere()}</span> Les PDF et les audios ajoutés restent à part : garde leurs fichiers d’origine. Un Khatm Kamil en cours se mène depuis l’appareil qui l’a créé.</p>
        <div id="rg-venu" aria-live="polite"></div></div></section>
      <h2 class="rg-titre">Apparence</h2>
      <div class="rg-themes" role="group" aria-label="Thème">${THEMES.map(([k,t,s])=>`<button type="button" data-rg-theme="${k}" aria-pressed="${etat.theme===k}"><i class="rg-${k}" aria-hidden="true"><b></b><b></b><b></b></i><strong>${t}</strong><small>${s}</small></button>`).join('')}</div>
      <h2 class="rg-titre">Texte arabe</h2>
      <div class="rg-carte"><p class="rg-apercu" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
        <label class="rg-regle"><span>Taille</span><input type="range" min="22" max="56" step="2" value="${etat.size}" data-rg="size"></label>
        <label class="rg-regle"><span>Interligne</span><input type="range" min="1.4" max="2.6" step="0.1" value="${etat.spacing}" data-rg="spacing"></label></div>
      <h2 class="rg-titre">Dans mes livres</h2>
      <div class="rg-carte">${bascule('phonetic','Phonétique','L’afficher quand le texte en contient une')}${bascule('translation','Traduction','L’afficher sous chaque passage')}</div>
      <h2 class="rg-titre">Confort</h2>
      <div class="t-grid">${utility('affichage','loupe','Affichage','Agrandir, renforcer le contraste')}${utility('famille','famille','Mode familial','Un accueil en trois grands boutons')}</div>
      <p class="rg-pied">TURÂTH 0.9.0 · <a href="#quran/about">Sources et licences</a> · <a href="https://bayeousmane1.github.io/turath/confidentialite/" rel="noopener">Confidentialité</a></p></section>`;
  }

  async function sauver(){
    const parties={};
    for(const [nom,x] of espaces)if(x.garde){const d=await x.garde.lire();if(d)parties[x.garde.nom||nom]=d}
    parties.reglages={...etat};
    const jourISO=new Date().toLocaleDateString('sv-SE');
    const fait=()=>{try{localStorage.setItem(VU,String(Date.now()))}catch{}const z=$('#rg-date');if(z)z.textContent=derniere()},texte=await Sauvegarde.composer(parties);
    // Sur Android, la date n'est notée qu'une fois le fichier écrit à l'endroit choisi.
    if(nativeEdition&&window.TurathSave)window.TurathSave.onmessage=ev=>{if(ev.data==='enregistre')fait()};
    download(`TURATH-sauvegarde-${jourISO}.json`,texte);
    // Installée sur un iPhone, l'application ne télécharge rien toute seule : c'est la feuille de partage qui range le fichier.
    if(!nativeEdition){fait();notice(window.TurathWeb?.ios&&window.TurathWeb.installee()?'Choisis « Enregistrer dans Fichiers » pour garder ta sauvegarde.':'Sauvegarde enregistrée dans tes téléchargements.')}
  }
  const gardes=()=>[...espaces].filter(([,x])=>x.garde).map(([nom,x])=>[x.garde.nom||nom,x.garde]);
  async function ouvrir(fichier){
    venu=null;const boite=$('#rg-venu');
    try{
      if(fichier.size>Sauvegarde.MAX*3)throw Error('Ce fichier est trop lourd pour une sauvegarde TURÂTH.');
      const s=await Sauvegarde.ouvrir(await fichier.text()),l=gardes().map(([nom,g])=>s.contenu[nom]&&g.dire?.(s.contenu[nom])).filter(Boolean);
      if(!l.length&&!s.contenu.reglages)throw Error('Cette sauvegarde ne contient rien à restaurer ici.');
      venu=s;
      boite.innerHTML=`<div class="rg-venu"><p><strong>${s.date?'Sauvegarde du '+e(jour(s.date)):'Ancienne sauvegarde'}</strong></p>
        <ul>${l.map(x=>`<li>${e(x)}</li>`).join('')||'<li>Réglages seulement</li>'}</ul>
        <p>Rien ne sera effacé : ce contenu s’ajoute à ce que tu as déjà.</p>
        <div class="t-control"><button type="button" class="primary" data-rg-faire="restaurer">Restaurer</button><button type="button" data-rg-faire="laisser">Annuler</button></div></div>`;
      boite.querySelector('button').focus({preventScroll:true});boite.scrollIntoView({block:'nearest'});
    }catch(err){boite.innerHTML=`<p class="rg-erreur" role="alert">${e(err.message)}</p>`}
  }
  async function restaurer(){
    const s=venu;if(!s)return;venu=null;
    const rate=[],dits=[];      // dits : ce que les rubriques en disent elles-mêmes ; une panne de l'appareil, elle, parlerait anglais
    for(const [nom,g] of gardes())if(s.contenu[nom])try{const dit=await g.rendre(s.contenu[nom]);if(typeof dit==='string'&&dit)dits.push(dit)}catch(err){rate.push(nom);if(err.name==='Error')dits.push(err.message)}
    if(s.contenu.reglages&&neuf()){etat=sain(s.contenu.reglages);changer('theme',etat.theme)}
    route();
    $('#rg-venu').innerHTML=rate.length?`<p class="rg-erreur" role="alert">Une partie n’a pas pu être restaurée (${e(rate.join(', '))}). Le reste est en place.${dits.map(m=>'<br>'+e(m)).join('')}</p>`:`<p class="rg-ok">${icon('coche',18)} <span>${dits.length?'Ta sauvegarde est revenue.'+dits.map(m=>'<br>'+e(m)).join(''):'Tout est restauré.'}</span></p>`;
    $('#rg-venu').scrollIntoView({block:'nearest'});
  }
  main.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-rg-theme],[data-rg-faire]');if(!b)return;
    if(b.dataset.rgTheme){
      changer('theme',b.dataset.rgTheme);
      for(const x of main.querySelectorAll('[data-rg-theme]'))x.setAttribute('aria-pressed',String(x===b));
      return;
    }
    const faire={sauver,restaurer,choisir:()=>$('#rg-fichier').click(),laisser:()=>{venu=null;$('#rg-venu').replaceChildren()}}[b.dataset.rgFaire];
    b.disabled=true;
    Promise.resolve().then(faire).catch(err=>notice(err.message)).finally(()=>{b.disabled=false});
  });
  main.addEventListener('input',ev=>{const t=ev.target;if(t.dataset.rg&&t.type==='range')changer(t.dataset.rg,Number(t.value))});
  main.addEventListener('change',ev=>{
    const t=ev.target;
    if(t.id==='rg-fichier'&&t.files[0]){const f=t.files[0];ouvrir(f).finally(()=>{t.value=''})}
    else if(t.dataset.rg&&t.type==='checkbox')changer(t.dataset.rg,t.checked);
  });
  /* Les réglages de l'ancienne version sont repris une fois. */
  const reprendre=ancien=>{if(neuf()&&ancien){etat=sain(ancien);changer('theme',etat.theme)}};
  return {page,appliquer,suivant,changer,reprendre,etat:()=>etat};
})();
ajouter('parametres',{page:Reglages.page});
