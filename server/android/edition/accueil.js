/* L'accueil et la recherche générale. */
const RACCOURCIS=[['apprendre','apprendre','Apprendre'],['mushaf','page','Mushaf Warsh'],['wirds','star','Wirds'],['kamil','kamil','Khatm Kamil'],['qasaid','qasaid','Qaṣâ’id'],['quran/collection','audio','Récitants']];
/* Les outils du dahira sans carte à eux se rangent sous celle du Khatm Kamil. */
const DAHIRA=[['seance','seance','Séance de dahira','Le programme du soir, un seul QR Code pour tous'],['dollu','read','Mes Dollu et distribution','Tes recueils à réciter, à partager avec ton cercle']];
/* Tawfeex, l'espace d'échanges, a sa carte à son nom : sur téléphone, la barre du haut n'en montre que l'icône. */
const TAWFEEX=['circle','Tawfeex','Questions, livres et partages de la communauté'];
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
  const outils=DAHIRA.filter(([c])=>present(c)).map(l=>utility(...l)).join(''),dahira=(outils&&`<div class="t-dahira">${outils}</div>`)+(CERCLE?`<div class="t-tawfeex">${utility(CERCLE,...TAWFEEX)}</div>`:'');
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
/* Un nom de sourate s'écrit de bien des façons. On compare des clés : minuscules, sans accents ni signes, mots collés, « e » muet et
   « h » de « -ah » tombés en fin de mot, voyelles longues et lettres doublées ramenées à une seule, sons que l'on écrit de plusieurs
   façons lus de même (e et y comme i, o et w comme u, q comme k, ch comme sh, dj comme j). « yasin », « Yassine » et « Ya-Seen » ont la même clé. */
const Sourates=(()=>{
  const mots=s=>String(s??'').normalize('NFD').toLowerCase().replace(/[\p{M}'’‘ʿʾʼ]/gu,'').split(/[^a-z0-9]+/).filter(Boolean).map(m=>m.replace(/(..[^aeiou])e$/,'$1').replace(/ah$/,'a'));
  // « ll » reste doublé : sans cela, « Allah » aurait la clé d'Al-Ala, la sourate 87.
  const coller=l=>l.join('').replace(/[ey]/g,'i').replace(/[ow]/g,'u').replace(/q/g,'k').replace(/ch/g,'sh').replace(/dj/g,'j').replace(/(sh|th|kh|dh|gh|[^l])\1+/g,'$1');
  const cle=s=>coller(mots(s));
  // L'article du nom, et ce qu'il reste de celui que l'on a écrit devant : al ou el, ou la voyelle seule d'un article assimilé (an-Nas, ach-Chams).
  const ARTICLE=/^(aal-e|a[a-z]{1,2})-/i,DEVANT=/^[ai]l?$/;
  // Ce que la règle ne peut pas deviner : l'autre nom, l'autre lecture ou l'autre écriture de quelques sourates (Yacine, où le c se lit s), et un verset que l'on cherche par son nom.
  const SURNOMS={36:['Yacine'],47:['Mohamed'],49:['Hujurat'],58:['Mujadala'],60:['Mumtahana'],93:['Duha'],94:['Sharh'],108:['Kawthar','Kawtar','Kawsar'],111:['Lahab']};
  const VERSETS=[['kursi','2:255'],['verset du trône','2:255']].map(([n,v])=>[cle(n),v]);
  let liste=null,noms=[];
  /* Les sourates dont on a écrit le nom : le nom entier, sinon le même nom derrière un autre article, sinon un nom commencé
     (cinq lettres au moins : en deçà, trop de mots français y ressemblent). verset : la référence d'un verset appelé par son nom. */
  function trouver(texte,sourates){
    if(sourates!==liste){liste=sourates;noms=sourates.map(s=>{const nus=[s.name.replace(ARTICLE,''),...(SURNOMS[s.id]||[])].map(cle);return {id:s.id,tous:[cle(s.name),...nus],nus}})}
    let m=mots(texte);if(m.length>1&&/^s(ou|u)rat?$/.test(m[0]))m=m.slice(1);
    const k=coller(m),rangs=[[],[],[]];
    if(k.length>2)for(const n of noms){
      const r=n.tous.includes(k)?0:n.nus.some(x=>k.endsWith(x)&&DEVANT.test(k.slice(0,-x.length)))?1:k.length>4&&n.tous.some(x=>x.startsWith(k))?2:3;
      if(r<3)rangs[r].push(n.id);
    }
    return {sourates:rangs.find(r=>r.length)||[],verset:VERSETS.find(([n])=>k.includes(n))?.[1]||null};
  }
  return {cle,trouver};
})();
let attente=0,domaine='';
/* Le mot tapé à chaque pas de l'historique. Revenu d'un résultat par le retour arrière, on le retrouve avec ses résultats ; arrivé par un lien, le champ est vide. */
const tapes=new Map();
function recherche(){
  const lieux=[['','Tout'],...[...espaces].filter(([,x])=>x.cherche).map(([n,x])=>[n,x.nom])];
  if(!lieux.some(([n])=>n===domaine))domaine='';
  const mot=tapes.get(history.state?.pas)||'';
  return `<section class="t-page"><h1>Rechercher</h1>
    <label class="t-search">${icon('search')}<input type="search" dir="auto" autocomplete="off" id="t-query" aria-label="Rechercher dans TURÂTH" maxlength="160" placeholder="Sourate, 2:255, mot, auteur…" value="${e(mot)}"></label>
    <nav class="t-tabs" id="t-domains" aria-label="Rechercher dans">${lieux.map(([n,t])=>`<button type="button" data-domaine="${n}" aria-pressed="${n===domaine}">${e(t)}</button>`).join('')}</nav>
    <div id="t-out" aria-live="polite"></div></section>`;
}
async function chercher(){
  const boite=$('#t-out');if(!boite)return;
  const tape=$('#t-query').value,pas=history.state?.pas,mots=tape.trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15)).replace('：',':'),tour=boite.dataset.tour=String(Number(boite.dataset.tour||0)+1);
  if(Number.isInteger(pas))tape?tapes.set(pas,tape):tapes.delete(pas);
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
  // Sous un filtre, les exemples ne mèneraient à rien : on dit où l'on a cherché, et comment chercher partout. Rien de tapé : on invite à écrire, sans annoncer un résultat que personne n'a demandé.
  const ou=espaces.get(domaine)?.nom;
  boite.innerHTML=html||`<p class="t-vide">${!ou?'Aucun résultat. Essaie : Ya-Sin, patience, Touba. Tu peux aussi écrire le numéro de la sourate et du verset, comme 2:255.':mots?`Aucun résultat dans «\u00a0${e(ou)}\u00a0». Touche «\u00a0Tout\u00a0» pour chercher partout.`:`Écris un mot pour chercher dans «\u00a0${e(ou)}\u00a0».`}</p>`;
}
/* Les filtres tiennent sur une ligne qui défile : celui qui est choisi vient tout entier en vue, au milieu de la ligne, dès qu'il en dépasse. */
function montrerFiltre(){
  const ligne=$('#t-domains'),choisi=ligne.querySelector('[aria-pressed=true]');if(!choisi)return;
  const x=choisi.offsetLeft-ligne.offsetLeft,l=choisi.offsetWidth;
  if(x<ligne.scrollLeft||x+l>ligne.scrollLeft+ligne.clientWidth)ligne.scrollLeft=x-(ligne.clientWidth-l)/2;
}
main.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-domaine]');if(!b)return;
  domaine=b.dataset.domaine;
  for(const x of $('#t-domains').children)x.setAttribute('aria-pressed',String(x===b));
  montrerFiltre();
  chercher();
});
ajouter('trouver',{page:recherche,mount(p){
  clearTimeout(attente);
  if(p!=='trouver')return;
  chercher();
  $('#t-query').addEventListener('input',()=>{clearTimeout(attente);attente=setTimeout(chercher,140)});
  $('#t-query').focus({preventScroll:true});
  montrerFiltre();
}});

/* Le Coran s'inscrit comme les autres espaces. */
const versetEntree=(v,t,x,i)=>({lien:'quran/'+v.cle,titre:t,sous:x,ar:v.ar.split(' ').slice(0,5).join(' ')+(v.ar.split(' ').length>5?' …':''),image:i});
ajouter('quran',{
  nom:'Coran',page:id=>Quran.render(id),mount(p,id){if(p==='quran')Quran.mounted(id)},
  cherche(mots){
    // Ce que le lecteur trouve déjà reste en tête, dans son ordre ; les noms reconnus à leur clé s'y ajoutent.
    const r=Quran.recherche(mots),n=Sourates.trouver(mots,QuranData.surahs),vues=new Set(r.sourates.map(s=>s.id));
    const sourates=[...r.sourates,...n.sourates.filter(i=>!vues.has(i)).map(i=>QuranData.surahs[i-1])].slice(0,12);
    const versets=[...(n.verset&&!r.versets.some(v=>v.key===n.verset)?Quran.recherche(n.verset).versets:[]),...r.versets];
    return [['Sourates',sourates.map(s=>utility(`quran/${s.id}:1`,'quran',s.name,`${s.fr} · ${s.count} versets`))],[`Versets (${versets.length}${versets.length>79?'+':''})`,versets.map(v=>utility('quran/'+v.key,'quran',`${QuranData.surahs[v.s-1].name} ${v.a}`,v.fr||v.ar))]];
  },
  carnet(){
    const c=Quran.carnet();
    return [{titre:'Notes du Coran',lignes:c.notes.map(v=>versetEntree(v,v.nom,v.note,'notes'))},{titre:'Versets gardés',lignes:c.signets.map(v=>versetEntree(v,v.nom,v.fr,'saved'))}];
  },
  garde:{nom:'coran',lire:()=>Quran.donnees(),rendre:d=>Quran.fusionner(d,Sauvegarde.noter),
    dire(d){const n=(x,s,p)=>x?`${x} ${x>1?p:s}`:'';return [n(new Set([d.saved,d.likes].flatMap(x=>Array.isArray(x)?x:[])).size,'verset gardé','versets gardés'),n(Object.keys(d.notes||{}).length,'note','notes')].filter(Boolean).join(', ').replace(/^(?=.)/,'Coran : ')||'Ta place dans le Coran'}}
});
