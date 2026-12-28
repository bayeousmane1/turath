/* L'accueil et la recherche générale. */
const RACCOURCIS=[['apprendre','apprendre','Apprendre'],['mushaf','page','Mushaf Warsh'],['wirds','star','Wirds'],['kamil','kamil','Khatm Kamil'],['qasaid','qasaid','Qaṣâ’id'],['quran/collection','audio','Récitants']];
/* Les outils du dahira sans carte à eux se rangent sous celle du Khatm Kamil. */
const DAHIRA=[['seance','seance','Séance de dahira','Le programme du soir, un seul QR Code pour tous'],['dollu','read','Mes Dollu et distribution','Tes recueils à réciter, à partager avec ton cercle']];
/* La première fois, une phrase dit ce qu'est TURÂTH ; elle reste le temps de cette première visite. */
const ACCUEIL_VU='turath.accueil.vu';let premiereVisite=null;
function bienvenue(commence){
  if(premiereVisite===null){
    try{premiereVisite=!commence&&!localStorage.getItem(ACCUEIL_VU);localStorage.setItem(ACCUEIL_VU,'1')}catch{premiereVisite=false}
  }
  return premiereVisite?'<p class="t-bienvenue"><b>Bienvenue.</b> Le Coran avec son sens, les heures de prière, les wirds et les outils du dahira. Tout est gratuit, sans publicité.</p>':'';
}
function accueil(){
  if(Famille.on())return Famille.home();
  const q=Quran.reading(),v=q.current,s=q.corpus.data.surahs[v.s-1],commence=v.key!=='1:1'||q.started;
  const date=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  const court=RACCOURCIS.filter(([c])=>present(c)).slice(0,6);
  const outils=DAHIRA.filter(([c])=>present(c)).map(l=>utility(...l)).join(''),dahira=outils&&`<div class="t-dahira">${outils}</div>`;
  // L'invitation des heures de prière n'est pas dans cette suite : tant que la ville n'est pas choisie, elle tient la place qu'elles auront, tout en haut.
  const cartes=[...espaces].filter(([n])=>n!=='prieres').map(([n,x])=>(x.accueil?.()||'')+(n==='kamil'?dahira:'')).join('')+(espaces.has('kamil')?'':dahira);
  return `<section class="t-home">
    <div class="t-day">${tous('jour')[0]?.(date)||`<time>${e(date)}</time>`}<a href="#trouver">${icon('search',18)} Rechercher</a></div>
    ${bienvenue(commence)}${[...espaces.values()].map(x=>x.aujourdhui?.()||'').join('')}${espaces.get('prieres')?.accueil?.()||''}
    <section class="daily-hero t-hero">${skyline('touba')}
      <div class="t-copy"><p class="t-kicker">${commence?'Reprendre le Coran':'Le Saint Coran'}</p>
        <h1>${e(s.name)}</h1>
        <p class="t-verse">Sourate ${v.s} <span class="t-sep">·</span> <span class="t-suite">Verset ${v.a} <span>·</span> Juz ${q.corpus.division('juz',v.i)}</span></p>
        <a class="t-go" href="#quran/${v.key}">${icon('quran',19)} ${commence?'Reprendre':'Lire le Coran'} ${icon('arrow',17)}</a>
      </div>
    </section>
    <nav class="t-short" aria-label="Accès rapides">${court.map(([c,i,t])=>`<a href="#${c}"><span>${icon(i,25)}</span>${t}</a>`).join('')}</nav>
    ${[...espaces.values()].map(x=>x.reprise?.()||'').join('')}
    <a class="t-live" href="#quran/live-intelligent"><span class="t-wave">${icon('live',30)}</span>
      <span><strong>Direct intelligent</strong><small>Suivre une récitation, avec le sens</small></span>
      <span class="t-launch">${icon('play',21)}</span></a>
    ${cartes}
    <div id="t-suite"></div>
    ${section('Sur cet appareil')}
    <div class="t-grid">${nativeEdition?utility('/actions/pdf','pdf','Ouvrir un PDF')+utility('/actions/audio','audio','Écouter un fichier'):''}
      ${utility('carnet','saved','Favoris et notes')+utility('parametres','garder','Sauvegarder')}</div>
  </section>`;
}
ajouter('home',{page:accueil});

/* Recherche : chaque espace répond avec ses propres résultats. */
const plier=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـʿʾʼ]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}:]+/gu,' ').trim();
const contient=(mots,...ou)=>{const t=plier(ou.join(' '));return plier(mots).split(' ').every(m=>t.includes(m))};
let attente=0,domaine='';
function recherche(){
  const lieux=[['','Tout'],...[...espaces].filter(([,x])=>x.cherche).map(([n,x])=>[n,x.nom])];
  if(!lieux.some(([n])=>n===domaine))domaine='';
  return `<section class="t-page"><h1>Rechercher</h1>
    <label class="t-search">${icon('search')}<input type="search" dir="auto" autocomplete="off" id="t-query" aria-label="Rechercher dans TURÂTH" maxlength="160" placeholder="Sourate, 2:255, mot, auteur…"></label>
    <nav class="t-tabs" id="t-domains" aria-label="Rechercher dans">${lieux.map(([n,t])=>`<button type="button" data-domaine="${n}" aria-pressed="${n===domaine}">${e(t)}</button>`).join('')}</nav>
    <div id="t-out" aria-live="polite"></div></section>`;
}
async function chercher(){
  const boite=$('#t-out');if(!boite)return;
  const mots=$('#t-query').value.trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15)).replace('：',':'),tour=boite.dataset.tour=String(Number(boite.dataset.tour||0)+1);
  let html='';
  if(!domaine){
    const l=MENU.flatMap(([,x])=>x).filter(([c,,t])=>present(c)&&c!=='trouver'&&contient(mots,t)).slice(0,mots?4:6);
    if(l.length)html+=section(mots?'Rubriques':'Accès rapides')+`<div class="t-grid">${l.map(x=>utility(x[0],x[1],x[2])).join('')}</div>`;
  }
  if(mots)for(const [n,x] of espaces)if(x.cherche&&(!domaine||domaine===n)){
    const l=await x.cherche(mots);
    for(const [titre,lignes] of l)if(lignes.length)html+=section(titre)+`<div class="t-grid">${lignes.join('')}</div>`;
  }
  if(boite.dataset.tour!==tour||!boite.isConnected)return;
  boite.innerHTML=html||`<p class="t-vide">Aucun résultat. Essaie une référence comme 2:255, ou une autre orthographe.</p>`;
}
main.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-domaine]');if(!b)return;
  domaine=b.dataset.domaine;
  for(const x of $('#t-domains').children)x.setAttribute('aria-pressed',String(x===b));
  chercher();
});
ajouter('trouver',{page:recherche,mount(p){
  clearTimeout(attente);
  if(p!=='trouver')return;
  chercher();
  $('#t-query').addEventListener('input',()=>{clearTimeout(attente);attente=setTimeout(chercher,140)});
  $('#t-query').focus({preventScroll:true});
}});

/* Le Coran s'inscrit comme les autres espaces. */
const versetEntree=(v,t,x,i)=>({lien:'quran/'+v.cle,titre:t,sous:x,ar:v.ar.split(' ').slice(0,5).join(' ')+(v.ar.split(' ').length>5?' …':''),image:i});
ajouter('quran',{
  nom:'Coran',page:id=>Quran.render(id),mount(p,id){if(p==='quran')Quran.mounted(id)},
  cherche(mots){
    const r=Quran.recherche(mots);
    return [['Sourates',r.sourates.map(s=>utility(`quran/${s.id}:1`,'quran',s.name,`${s.fr} · ${s.count} versets`))],['Versets',r.versets.map(v=>utility('quran/'+v.key,'quran',`${QuranData.surahs[v.s-1].name} ${v.a}`,v.fr||v.ar))]];
  },
  carnet(){
    const c=Quran.carnet();
    return [{titre:'Notes du Coran',lignes:c.notes.map(v=>versetEntree(v,v.nom,v.note,'notes'))},{titre:'Versets gardés',lignes:c.signets.map(v=>versetEntree(v,v.nom,v.fr,'saved'))}];
  },
  garde:{nom:'coran',lire:()=>Quran.donnees(),rendre:d=>Quran.fusionner(d,Sauvegarde.noter),
    dire(d){const n=(x,s,p)=>x?`${x} ${x>1?p:s}`:'';return [n(new Set([d.saved,d.likes].flatMap(x=>Array.isArray(x)?x:[])).size,'verset gardé','versets gardés'),n(Object.keys(d.notes||{}).length,'note','notes')].filter(Boolean).join(', ').replace(/^(?=.)/,'Coran : ')||'Ta place dans le Coran'}}
});
