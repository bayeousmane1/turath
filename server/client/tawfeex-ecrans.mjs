// Tawfeex, la suite des écrans : le Marché et ses annonces, les réservations, les profils, l'activité, la recherche, « Moi » et l'équipe.
// tawfeex.mjs fournit la navigation, les gestes et les morceaux communs, rassemblés dans « t » ; tawfeex-ecrire.mjs y ajoute de quoi répondre et publier.
export function poserEcrans(t){
 const {o,h,R,A,m,cartes,lire,moi,bt,img,icone,texte,motif,cadre,sceau,qui,sous,choix,dire,recevoir,recues,page,ouvrir,retour,pouvoir,garder,boutonSuivre,ecrire,
  plusDe,etat,cliche,vue,album,agrandir,voixLigne,champ,rienIci,panne,retenter,discussion,echec,propos,libelle,rangee,interrupteur,motifs,chargerMoi,choisirVille,lie,nomme,nomSeul,precise,mention,modeles,montrerExemples,copier,enTete:entete,puce:pastille}=t,{message}=o;
 const pour=bp=>String(bp/100).replace('.',',')+' %';
 const oublier=t.oublierMoi;t.oublierMoi=garde=>{oublier(garde);comparer.clear();etals.clear()};

 // ---- Une liste qui s'allonge ---- charger(suite) rend {l,suite} ; « zone » reçoit les éléments.
 const enListe=el=>({vider:()=>el.replaceChildren(),ajouter:l=>el.append(...l),montrer:x=>el.replaceChildren(x),trier:f=>{for(const x of [...el.children])if(!f(x))x.remove();return el.childElementCount}});
 function allonger(p,zone,pied,charger,vide){
  let suite=null,vol=0,charge=false,juste=false;
  const oeil=new IntersectionObserver(l=>{if(l.some(x=>x.isIntersecting))void prendre(false)},{root:p.el,rootMargin:'900px'});
  const tourne=()=>h('span',{class:'tourne','aria-hidden':'true'},img(A.marque('#c1932c')));
  async function prendre(debut,doux){
   if(!debut&&(charge||suite===null))return;if(debut&&!doux)juste=false;
   const id=debut?++vol:vol;charge=true;if(debut&&!p.plein)pied.replaceChildren(tourne());
   try{
    const r=await charger(debut?null:suite);if(id!==vol)return;
    if(debut)zone.vider();zone.ajouter(r.l);p.plein=juste=true;suite=r.suite??null;pied.replaceChildren(...(suite===null?[]:[tourne()]));
    if(debut&&!r.l.length){if(suite===null&&vide)zone.montrer(vide())}
   }catch(x){
    if(id!==vol)return;
    // Rafraîchir sans réseau : ce qu'on lisait reste à l'écran.
    if(debut&&juste&&x?.code!=='session'){if(doux!=='muet')message(dire(x))}
    else if(debut){juste=false;zone.montrer(panne(x,()=>prendre(true)));pied.replaceChildren()}
    else pied.replaceChildren(h('p',{},dire(x)),retenter(x,()=>{charge=false;return prendre(false)},'puce'));
    return;
   }
   finally{if(id===vol)charge=false}
   oeil.unobserve(pied);oeil.observe(pied);
  }
  return doux=>prendre(true,doux);
 }
 // Les exemples qu'on vient de masquer quittent la liste aussitôt, avec ou sans réseau ; puis elle se relit.
 const trieur=(zone,recharger)=>()=>recharger(m.reglages().exemples||zone.trier(x=>x.dataset.auteur?!R.exemple(x.dataset.auteur):!x.matches('.modeles,.inter'))?'muet':false);
 // La mosaïque : chaque tuile va dans la colonne la plus courte. Deux colonnes sur un téléphone, trois ou quatre sur une tablette.
 function mosaique(p){
  const el=h('div',{}),nb=()=>{const w=p.el.clientWidth||innerWidth;return w<600?2:w<900?3:4};let blocs=[],n=nb();
  const poser=(b,l)=>{for(const x of l){const c=b.cols.reduce((a,z)=>z.haut<a.haut-.01?z:a);c.append(x);c.haut+=x.ratio||1}
   // Une seule tuile se pose au milieu, plus large : elle n'a pas l'air d'attendre une voisine.
   b.boite.classList.toggle('seule',b.tout.length===1)};
  const ranger=b=>{b.cols=Array.from({length:n},()=>{const d=h('div',{});d.haut=0;return d});b.boite.replaceChildren(...b.cols);poser(b,b.tout)};
  const ouvrirBloc=()=>{const b={boite:h('div',{class:'mosaique'}),tout:[]};blocs.push(b);el.append(b.boite);ranger(b);return b};
  const vider=()=>{blocs=[];el.replaceChildren();ouvrirBloc()};
  new ResizeObserver(()=>{if(p.el.clientWidth&&nb()!==n){n=nb();blocs.forEach(ranger)}}).observe(el);vider();
  // Ce qui n'est pas une tuile prend toute la largeur ; les tuiles qui suivent reprennent dessous.
  return {el,vider,montrer(x){blocs=[];el.replaceChildren(x)},trier(f){for(const b of blocs){b.tout=b.tout.filter(f);ranger(b)}for(const x of [...el.children])if(!x.matches('.mosaique')&&!f(x))x.remove();return blocs.some(b=>b.tout.length)},ajouter(l){
   if(!blocs.length)vider();
   for(const x of l)if(x.ratio){const b=blocs.at(-1);b.tout.push(x);poser(b,[x])}else{el.append(x);ouvrirBloc()}}};
 }

 // ---- Les vignettes ----
 const rayonDe=c=>R.RAYONS[c.r]||R.RAYONS.divers;
 function coeurDe(c){
  const b=bt('',()=>garder(c),'rond verre garde-tuile');b.maj=()=>{b.replaceChildren(icone('garder',c.gm?'plein':''));b.setAttribute('aria-pressed',String(!!c.gm));b.setAttribute('aria-label',c.gm?'Ne plus garder':'Garder')};b.maj();return b;
 }
 // Une tuile : une annonce avec son prix, ou une publication dans la page d'un membre. La mention « Exemple » ne quitte jamais une annonce ; ailleurs, chez la personne, le haut de la page la porte déjà.
 function tuile(c,chez=false){
  const f=(c.m||[]).find(x=>x.t!=='v'),voix=(c.m||[]).find(x=>x.t==='v'),ton=R.encre(c),annonce=c.k==='a',dit=R.uni(c.t,c.x),long=R.nu(dit).length;
  const ratio=f?Math.max(.8,Math.min(1.36,(f.h||4)/(f.w||4))):annonce?1:voix?1.12:long<50?.92:long<110?1.12:1.34,coeur=annonce&&c.a!==moi()?coeurDe(c):null;
  const el=h('article',{class:'tuile'+(f?'':' aplat')+(annonce?' vente':''),'data-post':c.id,'data-auteur':c.a,'data-ton':ton}),v=annonce?.62:0;
  el.append(...[f?cliche(vue(f)):annonce?img(A.gravure(ton,rayonDe(c)[1]),'gravure'):motif(R.decor(c)),
   !f&&voix?h('span',{class:'onde'},img(A.ondeRonde(voix.o,'#ffe9ad'),'fond'),img(A.embleme(c.a,c.nom),'em')):null,
   R.exemple(c.a)&&(annonce||!chez)?h('span',{class:'badge exemple'},'Exemple'):annonce&&(c.st===undefined||c.st===0)?h('span',{class:'badge fini'},'Épuisé'):annonce&&c.e&&c.e!=='use'?h('span',{class:'badge'},R.ETATS[c.e]):c.k==='q'?h('span',{class:'badge'},'Question'):null,
   h('span',{class:'dit-tuile'},annonce?h('strong',{class:'prix'},R.prix(c)):null,dit?texte('b','',annonce?c.t:dit):voix?h('b',{},'Une voix de '+R.duree(voix.s)):null,
    annonce?c.v?h('span',{class:'ou'},icone('lieu'),h('span',{},c.v)):null:h('small',{},[c.n?R.pluriel(c.n,c.k==='q'?'réponse':'commentaire'):'',R.age(c)].filter(Boolean).join(' · '))),
   bt('',()=>annonce?t.annonce(c.id):discussion(c.id),'lien',{'aria-label':(annonce?R.prix(c)+', ':'')+(R.nu(annonce?c.t:dit)||'Voix')+(annonce&&c.v?', '+c.v:'')+(R.exemple(c.a)?', exemple':'')}),coeur].filter(Boolean));
  el.ratio=ratio+v;el.style.setProperty('--ratio',ratio);el.maj=()=>coeur?.maj();return el;
 }
 t.offre=c=>{
  const f=(c.m||[]).find(x=>x.t!=='v');
  return bt([h('span',{class:'vue'},t.petite(f,A.gravure(R.encre(c),rayonDe(c)[1])),R.exemple(c.a)?h('span',{class:'badge exemple'},'Exemple'):null),h('b',{},R.prix(c)),h('span',{class:'nom',dir:'auto'},R.nu(c.t))],()=>t.annonce(c.id),'offre',{'data-post':c.id,'data-auteur':c.a,'aria-label':R.nu(c.t)+', '+R.prix(c)+(R.exemple(c.a)?', exemple':'')});
 };
 // Une ligne : dans la recherche, mes publications, mes enregistrements.
 function ligne(c,fin){
  const f=(c.m||[]).find(x=>x.t!=='v'),voix=(c.m||[]).some(x=>x.t==='v'),ton=R.encre(c),dit=c.t||c.x;
  const el=h('article',{class:'ligne-post','data-post':c.id,'data-auteur':c.a});
  el.append(...[h('span',{class:'vignette aplat','data-ton':ton},t.petite(f,A.gravure(ton,c.k==='a'?rayonDe(c)[1]:c.k==='q'?'question':voix?'micro':'plume'))),
   h('div',{},c.k==='a'?h('strong',{class:'px'},R.prix(c)):null,texte('b','',dit||'Une voix'),h('small',{},precise(c.a===moi()?'':c.a,[c.a===moi()?c.k==='a'&&(!c.et||c.et==='published')?R.etal(c):'':R.exemple(c.a)?R.sansMention(c.nom):c.nom,c.k==='q'?R.pluriel(c.n||0,'réponse'):c.n?R.pluriel(c.n,'commentaire'):'',R.age(c)].filter(Boolean).join(' · '))),etat(c)),
   bt('',()=>c.k==='a'?t.annonce(c.id):discussion(c.id),'lien',{'aria-label':(R.nu(dit)||'Voix')+(R.exemple(c.a)?', exemple':'')}),fin].filter(Boolean));
  return el;
 }

 // ---- Le Marché ----
 const comparer=new Set(),etals=new Map();
 t.pageMarche=()=>{
  const p=page('marche','Le Marché'),el=p.el,vide0={q:'',r:'',e:'',min:null,max:null,dn:false,tout:false,tri:''},f={...vide0,v:m.reglages().ville};
  const q=h('input',{type:'search',maxlength:100,placeholder:'Livre, chapelet, parfum…','aria-label':'Chercher dans le Marché',enterkeyhint:'search'});
  const ville=bt('',()=>choisirVille(f.v,v=>{m.regler({ville:v});return changer({v})}),'verre ville'),rayons=h('div',{class:'glisse rayons',role:'tablist','aria-label':'Rayons'}),filtres=h('div',{class:'glisse filtres'}),pres=h('div',{class:'pres','aria-live':'polite'}),mos=mosaique(p),pied=h('div',{class:'pied-fil'});
  let minuterie;const taper=()=>{clearTimeout(minuterie);const v=q.value.trim();if(v===f.q)return;f.q=v;peindre();void recharger()};
  q.addEventListener('input',()=>{clearTimeout(minuterie);minuterie=setTimeout(taper,450)});q.addEventListener('search',taper);
  const cherche=h('form',{class:'cherche',role:'search'},icone('recherche'),q);cherche.addEventListener('submit',e=>{e.preventDefault();q.blur();taper()});
  const poses=()=>[f.e,f.min||f.max,f.dn,f.tout,f.tri].filter(Boolean).length;
  // Deux prix donnés à l'envers se remettent dans l'ordre.
  const changer=x=>{Object.assign(f,x);if(f.min&&f.max&&f.min>f.max)[f.min,f.max]=[f.max,f.min];if('q' in x)q.value=f.q;peindre();return recharger()};
  const guetter=()=>t.alerte({mode:'books',query:f.q,topic:'',f}),aGuetter=()=>!!moi()&&!!(f.q||f.r||f.v||f.e||f.min||f.max||f.dn);
  // Chaque choix posé, avec de quoi l'enlever.
  const choisis=()=>[f.q?['« '+f.q+' »',{q:''}]:null,f.r?[R.RAYONS[f.r][0],{r:''}]:null,f.v?[f.v,{v:''}]:null,f.e?[R.ETATS[f.e],{e:''}]:null,f.min||f.max?[R.bornes(f.min,f.max),{min:null,max:null}]:null,f.dn?['À donner',{dn:false}]:null].filter(Boolean);
  const versRayon=()=>{const r=f.r?'':R.rayonDe(f.q);return r?bt([icone(R.RAYONS[r][1]),'Voir le rayon '+R.RAYONS[r][0]],()=>changer({q:'',r}),'puce'):null};
  function peindre(){
   ville.replaceChildren(icone('lieu'),h('span',{},f.v||'Partout'));ville.setAttribute('aria-label','Lieu : '+(f.v||'partout')+'. Changer');
   const x=rayons.scrollLeft,arc=(r,nom,ico,ton)=>bt([img(A.arche(ton,ico,f.r===r),'ar'),h('span',{},nom)],()=>changer({r}),f.r===r?'theme choisi':'theme',{role:'tab','aria-selected':String(f.r===r)});
   rayons.replaceChildren(arc('','Tout','tout','emeraude'),...Object.entries(R.RAYONS).map(([r,[nom,ico,ton]])=>arc(r,nom,ico,ton)));rayons.scrollLeft=x;
   filtres.replaceChildren(...[pastille('reglages','Filtrer'+(poses()?' · '+poses():''),filtrer,poses()>0),pastille('don','À donner',()=>changer({dn:!f.dn,min:null,max:null}),f.dn,{'aria-pressed':String(f.dn)}),pastille('','Neuf',()=>changer({e:f.e==='neuf'?'':'neuf'}),f.e==='neuf',{'aria-pressed':String(f.e==='neuf')}),
    pastille('','Moins de '+R.nombre(5000)+' F',()=>changer({min:null,max:f.max===5000&&!f.min?null:5000,dn:false}),f.max===5000&&!f.min,{'aria-pressed':String(f.max===5000&&!f.min)}),pastille('','Prix croissant',()=>changer({tri:f.tri==='prix'?'':'prix'}),f.tri==='prix',{'aria-pressed':String(f.tri==='prix')}),
    aGuetter()?pastille('cloche','Créer une alerte',guetter):null,comparer.size?pastille('comparer','Comparer · '+comparer.size,()=>t.comparer(),true):null].filter(Boolean));
  }
  function filtrer(){
   const g={...f},case0=(n,trou,nom)=>h('input',{type:'text',inputmode:'numeric',maxlength:16,value:n?R.nombre(n):'',placeholder:trou,'aria-label':nom}),min=case0(f.min,'0 F','Prix minimum'),max=case0(f.max,'Sans limite','Prix maximum');
   o.sheet('Filtrer',o.form([libelle('Trier',rangee('Trier',[['','Récents'],['prix','Prix croissant'],['prix-haut','Prix décroissant']],g.tri,v=>g.tri=v,'large')),libelle('État',rangee('État',[['','Tous'],...Object.entries(R.ETATS)],g.e,v=>g.e=v,'large')),
    h('div',{class:'cote'},libelle('Prix minimum',min),libelle('Prix maximum',max)),interrupteur('À donner seulement','',g.dn,v=>{g.dn=v}),interrupteur('Montrer aussi ce qui est épuisé','',g.tout,v=>{g.tout=v}),
    bt('Tout effacer',()=>{o.closeSheets();return changer(vide0)},'puce')],'Voir les annonces',()=>{
     const [a,b]=[min,max].map(i=>{const n=i.value.trim()?R.montant(i.value):null;return n===null?n:Math.min(1e8,n)});if(min.value.trim()&&a===null||max.value.trim()&&b===null)throw Error('Écris les prix en chiffres, par exemple 5 000.');
     o.closeSheets();return changer({...g,min:a||null,max:b||null})}),'tw-feuille');
  }
  // Avant la première annonce d'exemple : rien n'est à vendre plus bas, et une place pour la sienne.
  const montre=()=>modeles({k:'a',...(f.r?{r:f.r}:{})},'Des annonces pour t’inspirer','Celles marquées « Exemple » ne se réservent pas : elles montrent ce qu’une bonne annonce dit et fait voir.',[icone('plus'),'Publier mon annonce']);
  const vide=()=>choisis().length||poses()?rienIci('marche','Rien ici pour l’instant',choisis().length>1?'Enlève un choix pour en voir plus.':'Essaie un autre mot, ou un autre rayon.',h('div',{class:'rangee large'},choisis().map(([nom,x])=>pastille('fermer',nom,()=>changer(x),true,{'aria-label':'Enlever '+nom}))),versRayon(),bt('Tout voir',()=>changer({...vide0,v:''}),'bouton or'),aGuetter()?bt('Me prévenir s’il y en a',guetter,'bouton contour'):null)
   :rienIci('marche','Le Marché ouvre','Un livre, un chapelet, une tenue : le premier article peut être le tien.',bt('Vendre un article',()=>t.publier({k:'a'}),'bouton or'));
  const recharger=allonger(p,mos,pied,async apres=>{
   const {q:mot,...reste}=f,v=await lire('marche',{...reste,q:mot,n:24,...(apres?{apres}:{})});
   if(!apres){const r=versRayon();pres.replaceChildren(...[v.proches?h('p',{},'Rien d’exact pour « '+mot+' ». Voici ce qui s’en approche.'):null,v.posts.length?r:null].filter(Boolean))}
   let dit=!!apres&&!!mos.el.querySelector('.modeles')||R.exemple(moi());
   return {l:recues(v.posts).flatMap(c=>!dit&&R.exemple(c.a)?(dit=true,[montre(),tuile(c)]):[tuile(c)]),suite:v.apres};
  },vide);
  p.peindre=peindre;p.revenir=peindre;p.rafraichir=()=>recharger(true);p.trier=trieur(mos,recharger);
  // Venir d'ailleurs avec un choix précis : les choix d'avant s'effacent.
  p.choisir=x=>{el.scrollTop=0;return changer({...vide0,v:f.v,...x})};
  el.append(h('div',{class:'etal aplat','data-ton':'ocre'},motif('etoiles'),h('div',{class:'tete'},h('h1',{},'Marché'),ville,bt([icone('plus'),'Vendre'],()=>t.publier({k:'a'}),'bouton or petit')),cherche,rayons),filtres,pres,mos.el,pied);
  t.tirer(el,p.rafraichir);void recharger();return p;
 };
 // Comparer jusqu'à trois annonces, du prix le plus bas au plus haut. La note du vendeur se lit au passage. Un prix inventé vient après, et ne sert de repère à aucune vraie annonce.
 t.comparer=()=>{
  const zone=h('div',{class:'compare'});
  const peindre=()=>{
   const l=[...comparer].map(id=>cartes.get(id)).filter(Boolean).sort((a,b)=>R.exemple(a.a)-R.exemple(b.a)||(a.px||0)-(b.px||0)),ecart=c=>(c.px||0)-(l.find(x=>R.exemple(x.a)===R.exemple(c.a)).px||0);
   zone.replaceChildren(...(l.length?l.map(c=>{const s=etals.get(c.id);return h('article',{class:'feuille'},h('div',{class:'cote'},h('strong',{class:'px'},R.prix(c)),ecart(c)>0?h('span',{class:'doux'},'+ '+R.nombre(ecart(c))+' F'):null,bt(icone('fermer'),()=>{comparer.delete(c.id);peindre();t.visible()?.peindre?.()},'rien plus',{'aria-label':'Retirer de la comparaison'})),texte('b','',c.t),
    h('p',{class:'doux'},[R.exemple(c.a)?R.sansMention(c.nom)+' (exemple)':c.nom,c.v,c.e?R.ETATS[c.e]:'',c.st?R.pluriel(c.st,'exemplaire'):'Épuisé'].filter(Boolean).join(' · ')),s?.n?h('p',{class:'doux note-lue'},icone('etoile','plein'),String(s.note).replace('.',',')+' sur 5 · '+R.pluriel(s.n,'avis','avis')):null,bt('Voir l’annonce',()=>{o.closeSheets();return t.annonce(c.id)},'puce'))}):[h('p',{class:'doux'},'Ajoute deux ou trois annonces depuis leur menu « Comparer ».')]));
  };
  peindre();o.sheet('Comparer',[zone],'tw-feuille');
  for(const id of comparer)if(!etals.has(id))lire('un',{id}).then(v=>{if(v.vendeur)etals.set(id,v.vendeur);if(v.post){recevoir(v.post);peindre()}}).catch(()=>{});
 };
 t.ajouterComparer=c=>{if(comparer.has(c.id)){comparer.delete(c.id);message('Retiré de la comparaison.')}else if(comparer.size>=3)message('Trois annonces au plus.');else{comparer.add(c.id);if(comparer.size>1)t.comparer();else message('Choisis une autre annonce à comparer.')}t.visible()?.peindre?.()};
 t.compare=id=>comparer.has(id);

 // ---- Une réservation ---- La même carte dans la liste, chez le vendeur et sur l'annonce : où l'on en est, à qui de jouer, et les gestes possibles.
 function reservation(x,{ici=false,change=()=>{}}={}){
  const el=h('article',{class:'feuille reservation','data-commande':x.id}),ton=R.encre({k:'a',r:x.r}),nom=(R.exemple(x.a)?R.sansMention(x.nom):x.nom)||'Un membre',court=R.prenom(nom);
  const geste=g=>bt(g.label,()=>{
   const mo=g.motifs?motifs(g.motifs):null,oui={annuler:'Annuler la réservation',refuser:'Refuser la demande','pas-recu':'Prévenir '+court}[g.faire]||'Confirmer';
   o.sheet(g.label,[h('p',{},g.phrase),mo?.el,bt(oui,async()=>{
    let r;const motif=mo?.lu();
    try{r=await lire('commande',{id:x.id,faire:g.faire,...(motif?{motif}:{})})}
    catch(e){if(e?.raison!=='etape')throw e;o.closeSheets();message(dire(e));return change(null)}
    o.closeSheets();if(r.effacer){void o.api().effacer(r.effacer).catch(()=>{});delete r.effacer}
    x=r;peindre();message(R.fait(g.faire,court));void t.battre();return change(x);
   },g.grave?'bouton danger':'bouton or')],'tw-feuille');
  },'bouton petit '+(g.contour?'contour':'or'));
  function peindre(){
   const s=R.suivi(x),deux=x.vd&&!x.dn?R.deuxPrix(x.nt,x.px):null,prix=h('strong',{class:'px'},x.dn?'Don':R.francs(x.px||0));
   el.className='feuille reservation'+(s.toi?' a-toi':'');el.dataset.etat=x.et;
   el.replaceChildren(...[
    ici?x.vd?h('div',{class:'cote'},bt([img(A.embleme(x.a,nom),'em'),h('b',{},nomme(x.a,nom))],()=>t.profil(x.a),'rien auteur'),h('small',{class:'doux'},R.age(x))):null
     :h('div',{class:'tete-res'},h('span',{class:'vignette aplat','data-ton':ton},t.petite(x.p,A.gravure(ton,rayonDe(x)[1]))),h('div',{},texte('b','',x.t),h('small',{class:'doux'},precise(x.a,(x.vd?'Vente · pour ':'Achat · chez ')+nom)),prix),bt('',()=>t.annonce(x.post),'lien',{'aria-label':'Voir l’annonce : '+R.nu(x.t)})),
    h('p',{class:'ou-en-est'},s.toi?h('span',{class:'toi'},'C’est à toi'):null,h('strong',{},s.titre)),h('p',{class:'doux'},s.texte),deux&&!ici?h('p',{class:'doux'},deux[0]+'. '+deux[1]+'.'):null,
    s.etape<0?null:h('ol',{class:'etapes'},['Demandée','Acceptée','Remise','Confirmée'].map((e,n)=>h('li',{class:n<=s.etape?'fait':'','aria-current':n===s.etape?'step':null},e))),
    x.vd&&x.av?h('p',{class:'doux note-lue'},icone('etoile','plein'),x.av.n+' sur 5'+(x.av.x?' · « '+x.av.x+' »':'')):null,
    h('div',{class:'actions'},s.gestes.map(geste),x.et==='completed'&&!x.vd?bt([icone('etoile',x.av?'plein':''),x.av?'Mon avis : '+x.av.n+' sur 5':'Donner un avis'],()=>o.donnerAvis(x.id,nom,av=>{if(av)x.av=av;else delete x.av;peindre()}),x.av?'puce':'bouton or petit'):null,
     x.ec?bt([icone('messages'),'Écrire'],()=>ecrire(x.a,{id:x.post,k:'a',a:x.vd?moi():x.a,t:x.t,r:x.r,px:x.px,dn:x.dn,m:x.p?[x.p]:null},'',nom),'puce'):null)].filter(Boolean));
  }
  peindre();return el;
 }
 t.reservations=async(cote='')=>{
  if(!await pouvoir('Connecte-toi pour voir tes réservations.',{action:'reservations'}))return;
  const p=page('liste','Réservations'),tris=h('div',{class:'glisse sortes-puces',role:'tablist'}),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  const recharger=allonger(p,enListe(l),pied,async de=>{const v=await lire('commandes',{...(cote?{cote}:{}),...(de?{de}:{})});return {l:v.commandes.map(x=>reservation(x)),suite:v.suite}},
   ()=>cote==='ventes'?rienIci('marche','Aucune vente en cours','Quand quelqu’un réserve un de tes articles, tout se suit ici.',bt('Vendre un article',()=>t.publier({k:'a'}),'bouton or')):rienIci('marche','Aucune réservation','Réserve un article au Marché : tu suivras la remise ici.',bt('Voir le Marché',()=>t.aller('marche'),'bouton or')));
  const peindre=()=>tris.replaceChildren(...[['','Toutes'],['achats','J’achète'],['ventes','Je vends']].map(([k,nom])=>pastille('',nom,()=>{if(k===cote)return;cote=k;peindre();return recharger()},k===cote,{role:'tab','aria-selected':String(k===cote)})));
  peindre();p.el.append(entete('Réservations'),tris,l,pied);p.rafraichir=()=>recharger(true);t.tirer(p.el,p.rafraichir);ouvrir(p);void recharger();return p;
 };

 // ---- Une annonce ----
 t.annonce=(id,{repondre=false}={})=>{
  const p=page('annonce','Annonce');p.post=id;let c=cartes.get(id),v=null,lu=0,mot=null;
  const grande=h('div',{class:'grande'}),fiche=h('div',{class:'fiche'}),quai=h('div',{class:'quai'}),rep=t.quaiReponse(()=>c,r=>{fil.ajouter(r);basculer(false)},()=>basculer(false)),fil=t.filReponses(id,()=>c,()=>rep);
  const basculer=oui=>{quai.hidden=oui;rep.el.hidden=!oui;if(oui)rep.ouvrir()};rep.el.hidden=true;fil.viser=()=>basculer(true);
  p.el.append(...[t.bandeau(id),grande,fiche,quai,rep.el].filter(Boolean));p.fermer=()=>rep.annuler();p.quitter=()=>rep.quitter();p.repondre=()=>{if(c&&lie(c.a))basculer(true)};p.aPerdre=()=>rep.aPerdre();
  const seul=()=>c.a===moi(),reste=()=>c.st>0,enVente=()=>!c.et||c.et==='published';
  // Écrire au vendeur sans quitter l'annonce : la phrase est prête, on peut la changer, et elle part d'un appui.
  function motRapide(){
   const amorces=R.AMORCES(c),z=h('input',{type:'text',maxlength:500,dir:'auto',value:amorces[0],enterkeyhint:'send','aria-label':'Ton message à '+c.nom}),el=h('div',{class:'mot-rapide'});
   const f=h('form',{class:'rang'},z,bt(icone('envoyer'),()=>partir(),'rond or micro',{'aria-label':'Envoyer à '+c.nom}));
   async function partir(){
    const x=z.value.trim();if(!x){z.focus();return}
    if(!await pouvoir('Connecte-toi pour écrire à '+R.prenom(c.nom)+'.',{membre:c.a,post:id,action:'ecrire',amorce:x}))return;
    await t.envoyerMessage(c.a,x,propos(c));
    el.replaceChildren(h('p',{class:'envoye'},icone('coche'),h('span',{},'Message envoyé à '+R.prenom(c.nom)+'.')),bt('Voir la conversation',()=>ecrire(c.a,c),'puce'));
   }
   f.addEventListener('submit',e=>{e.preventDefault();f.querySelector('button').click()});
   el.append(h('h2',{},'Écris-lui tout de suite'),f,h('div',{class:'glisse amorces'},amorces.map(x=>pastille('',x,()=>{z.value=x;z.focus()}))));return el;
  }
  function peindre(){
   const images=(c.m||[]).filter(f=>f.t!=='v'),coeur=seul()?null:coeurDe(c),e=R.ETATS[c.e],com=v?.ma_commande,deux=seul()&&!c.dn&&c.et!=='offer'?R.deuxPrix(c.nt,c.px):null;
   grande.dataset.ton=R.encre(c);grande.dataset.post=id;grande.maj=()=>coeur?.maj();grande.classList.toggle('sans',!images.length);
   grande.replaceChildren(...[images.length?album(c,{grand:true}):h('div',{class:'grave aplat'},img(A.gravure(R.encre(c),rayonDe(c)[1]))),h('div',{class:'haut'},bt(icone('retour'),retour,'rond verre',{'aria-label':'Retour'}),h('span',{}),o.partager&&enVente()?bt(icone('partager'),()=>o.partager(c),'rond verre',{'aria-label':'Partager'}):null,coeur,bt(icone('points'),()=>t.menu(c),'rond verre',{'aria-label':'Options de l’annonce'})),
    h('div',{class:'dit'},R.exemple(c.a)?mention():null,texte('h1','',c.t),h('p',{class:'prix'},R.prix(c),c.px?h('small',{},' '+R.euros(c.px)):null))].filter(Boolean));
   grande.querySelector('.album')?.addEventListener('click',x=>{const k=x.target.closest('.case');if(k)agrandir(c,[...k.parentNode.children].filter(y=>y.matches('.case')).indexOf(k))});
   const s=v?.vendeur,parole=(c.m||[]).find(f=>f.t==='v'),relire=()=>charger();if(!seul()&&lie(c.a)&&reste()&&enVente()&&!com)mot??=motRapide();
   fiche.replaceChildren(...[c.et&&c.et!=='offer'?h('div',{class:'marges'},etat(c)):null,
    c.et==='offer'?h('p',{class:'prudence'},icone('etiquette'),h('span',{},h('b',{},R.SITUATIONS.offer),h('br'),'L’équipe propose d’afficher '+R.prix(c)+(c.nt?', dont '+R.francs(c.nt)+' pour toi':'')+'. Rien n’est en ligne sans ton accord.')):null,
    com?h('div',{class:'mes-res'},h('h2',{},'Ta réservation'),reservation(com,{ici:true,change:relire})):null,
    seul()&&v?.commandes?.length?h('div',{class:'mes-res'},h('h2',{},R.etal(c)),v.commandes.map(x=>reservation(x,{ici:true,change:relire}))):null,
    deux?h('p',{class:'prudence deux-prix'},icone('etiquette'),h('span',{},h('b',{},deux[0]),h('br'),deux[1]+'.')):null,
    h('div',{class:'faits'},e?h('div',{},h('b',{},e),h('small',{},'état')):h('div',{},h('b',{},rayonDe(c)[0]),h('small',{},'rayon')),h('div',{},h('b',{dir:'auto'},c.v||'À préciser'),h('small',{},'lieu')),h('div',{},h('b',{},reste()?String(c.st):'Épuisé'),h('small',{},reste()?(c.st>1?'disponibles':'disponible'):'pour l’instant'))),
    c.x?texte('p','corps',c.x):null,parole?h('div',{class:'marges'},voixLigne(parole,'Écouter le vendeur')):null,c.am?bt([icone('photo'),t.premieres(c)],(x,b)=>t.anciennes(c,b),'puce marges'):null,
    h('div',{class:'vendeur'},bt(img(A.embleme(c.a,c.nom),'em'),()=>t.profil(c.a),'rien',{'aria-label':'Page de '+R.sansMention(c.nom),tabindex:'-1'}),bt([h('b',{},nomSeul(c.a,c.nom,c.sv)),h('small',{},precise(c.a,R.graine(c.id)?'Compte inventé':s?s.annonces>1?R.pluriel(s.annonces,'annonce')+' en vente':'Publiée '+(/^\d/.test(R.depuis(c.le))?'il y a ':'')+R.depuis(c.le):'…'))],()=>t.profil(c.a,'etal'),'rien nom'),
     s?.n?bt([icone('etoile','plein'),String(s.note).replace('.',','),h('small',{},'('+s.n+')')],()=>o.avis(c.a,c.nom),'note',{'aria-label':'Note '+s.note+' sur 5, '+R.pluriel(s.n,'avis','avis')}):seul()?null:boutonSuivre(c.a,c.nom,c.sm,'puce')),
    seul()||!lie(c.a)||!reste()||!enVente()||com?null:mot,
    h('p',{class:'prudence'},icone('bouclier'),h('span',{},R.exemple(c.a)&&!R.exemple(moi())?'Cette annonce est un exemple : il n’y a rien à réserver. Elle montre ce qu’une bonne annonce dit et fait voir.':seul()?'Si quelqu’un réserve, tu as quelques jours pour répondre ; ensuite, la demande s’annule. Ton téléphone ne sonne pas : ouvre Tawfeex de temps en temps et regarde la cloche.':'Paie seulement quand tu as l’article en main. Tawfeex n’encaisse rien et ne demande jamais d’argent.')),
    ...(c.et==='withdrawn'?[]:[h('div',{class:'titre-ligne'},h('h2',{},'Questions'+(c.n?' · '+R.compte(c.n):'')),lie(c.a)?bt([icone('plus'),'Poser une question'],()=>basculer(true),'puce'):null),fil.el]),
    v?.proches?.length?h('div',{},h('h2',{},'Dans le même rayon'),h('div',{class:'glisse offres'},recues(v.proches).map(t.offre))):null,v?t.autour(id):null].filter(Boolean));
   const parler=bt([icone('messages'),'Écrire'],()=>ecrire(c.a,c),'bouton contour'),voirRes=()=>fiche.querySelector('.mes-res')?.scrollIntoView({block:'center',behavior:t.calme()?'auto':'smooth'});
   quai.replaceChildren(...(seul()?c.et==='withdrawn'?[bt('Mes ventes',()=>t.reservations('ventes'),'bouton or')]:[bt([icone('modifier'),'Modifier'],()=>t.modifier(c),'bouton contour'),c.et==='offer'?bt('Accepter ce prix',async()=>{await o.api().market('publish',{id,total:c.px});message('Ton annonce est en ligne.');await charger()},'bouton or'):enVente()?bt(c.st?'Exemplaires : '+c.st:'Remettre en vente',()=>t.exemplaires(c),'bouton or'):null].filter(Boolean)
    :!lie(c.a)?[bt([icone('plus'),'Publier mon annonce'],()=>t.publier({k:'a',r:c.r}),'bouton or')]:[parler,com?bt(com.toi?'As-tu bien reçu ?':'Ma réservation',voirRes,'bouton or'):c.et==='withdrawn'?h('span',{class:'bouton fini'},'Retirée'):reste()?bt(c.dn?'Demander':'Réserver',reserver,'bouton or'):h('span',{class:'bouton fini'},'Épuisé')]));
  }
  async function reserver(){
   if(c&&!lie(c.a)){message(dire({raison:'exemple'}));return}
   if(!await pouvoir('Connecte-toi pour réserver cet article.',{post:id,action:'reserver'}))return;
   if(!v)await charger();
   const prix=c.px||0,nom=R.prenom(c.nom);
   o.sheet(c.dn?'Demander cet article ?':'Réserver cet article ?',[h('div',{class:'resume'},texte('b','',c.t),h('strong',{class:'px'},R.prix(c))),h('p',{},'Un exemplaire est mis de côté. '+nom+' accepte ou refuse, puis vous convenez de la remise par message. Rien n’est payé en ligne.'),
    bt(c.dn?'Envoyer ma demande':'Confirmer la réservation',async()=>{
     try{await lire('reserver',{id,total:prix})}
     catch(x){
      // Le prix ou le stock a bougé pendant la lecture : on relit, et l'on repropose au bon prix.
      if(!['prix','epuise'].includes(x?.raison))throw x;
      o.closeSheets();await charger();if(x.raison==='epuise'||!reste()){message(dire({raison:'epuise'}));return}
      message('Le prix a changé : '+R.prix(c)+'.');return reserver();
     }
     o.closeSheets();message('Demande envoyée à '+nom+'. Sa réponse arrivera dans ton Activité.');await charger();
    },'bouton or')],'tw-feuille');
  }
  async function charger(){
   v=await lire('un',{id});lu=Date.now();
   if(v.absent){cartes.delete(id);grande.replaceChildren();quai.remove();rep.el.remove();fiche.replaceChildren(entete('Annonce'),rienIci(v.membres?'cadenas':'marche',v.membres?'Entre membres':'Cette annonce n’est plus là',v.membres?'Connecte-toi pour la voir.':'Elle a été retirée.',v.membres?bt('Entrer',()=>o.demander({post:id}),'bouton or'):bt('Voir le Marché',()=>t.aller('marche'),'bouton or')));return}
   c=recevoir(v.post);m.voir(id);fil.poser(v);peindre();rep.peindre();
  }
  if(c)peindre();else grande.append(h('div',{class:'grave aplat attente','data-ton':'ocre'}),h('div',{class:'haut'},bt(icone('retour'),retour,'rond verre',{'aria-label':'Retour'})));
  p.rafraichir=()=>charger();p.reserver=reserver;p.revenir=()=>{if(lu&&Date.now()-lu>20000)void charger().catch(()=>{})};
  charger().then(()=>{if(repondre&&t.visible()===p)p.repondre()}).catch(x=>fiche.replaceChildren(panne(x,()=>charger())));
  return ouvrir(p);
 };
 // Le compteur part du nombre lu : s'il a changé entre-temps, on le dit au lieu de l'effacer.
 t.exemplaires=c=>{
  let su=c.st||0,n=su||1;const vu=h('strong',{},String(n)),poser=d=>{n=Math.max(0,Math.min(1000,n+d));vu.textContent=String(n)},dit=h('p',{class:'doux','aria-live':'polite'},'À zéro, l’annonce reste en ligne et s’affiche comme épuisée.');
  o.sheet('Combien d’exemplaires ?',[h('div',{class:'compteur'},bt('−',()=>poser(-1),'rond',{'aria-label':'Un de moins'}),vu,bt('+',()=>poser(1),'rond',{'aria-label':'Un de plus'})),dit,
   bt('Enregistrer',async()=>{
    try{await lire('modifier',{id:c.id,st:n,st0:su})}
    catch(x){
     if(x?.raison!=='stock')throw x;
     const v=await lire('un',{id:c.id}),voulu=n;if(v.post)c=recevoir(v.post);su=n=c.st||0;vu.textContent=String(n);
     // Déjà le nombre demandé : l'essai d'avant était passé, seule sa réponse s'était perdue.
     if(n!==voulu){dit.textContent=n?'Le nombre a changé : il en reste '+n+'. Vérifie, puis enregistre.':'Le dernier vient de partir. Ajoute-en si tu en as d’autres.';return}
    }
    if(n)c.st=n;else delete c.st;o.closeSheets();message(n?'Annonce à jour.':'Annonce marquée épuisée.');await t.visible()?.rafraichir?.();
   },'bouton or')],'tw-feuille');
 };

 t.choisirSujet=(actuel,fn)=>{
  const prendre=s=>{o.closeSheets();fn(s)};
  o.sheet('Un sujet',[h('div',{class:'grille-arches'},Object.entries(R.SUJETS).map(([s,[ico,ton]])=>bt([img(A.arche(ton,ico,s===actuel),'ar'),h('span',{},s)],()=>prendre(s),s===actuel?'theme choisi':'theme',{'aria-pressed':String(s===actuel)}))),actuel?bt('Sans sujet',()=>prendre(''),'puce'):null],'tw-feuille haute');
 };
 t.mesSujets=(fini,arrive='')=>{
  const pris=new Set(m.sujets()),grille=h('div',{class:'grille-arches'});
  const peindre=()=>grille.replaceChildren(...Object.entries(R.SUJETS).filter(([s])=>s!=='Autre').map(([s,[ico,ton]])=>bt([img(A.arche(ton,ico,pris.has(s)),'ar'),h('span',{},s)],()=>{if(pris.has(s))pris.delete(s);else if(pris.size>=12)message('Douze sujets au plus.');else pris.add(s);m.choisir([...pris]);peindre()},pris.has(s)?'theme choisi':'theme',{'aria-pressed':String(pris.has(s))})));
  peindre();const d=o.sheet(arrive?'Bienvenue, '+arrive:'Mes sujets',[h('p',{class:'doux'},arrive?'Qu’est-ce qui t’intéresse ? Tes sujets passeront en premier dans ton fil. Tu pourras en changer quand tu veux.':'Ceux que tu choisis passent en premier dans ton fil. Ce choix reste sur ton appareil.'),grille,
   h('div',{class:'choix-final'},arrive?bt('Plus tard',()=>o.closeSheets(),'bouton contour'):null,bt(arrive?'Voir mon fil':'C’est bon',()=>o.closeSheets(),'bouton or'))],'tw-feuille haute');d.addEventListener('close',()=>fini?.(),{once:true});
 };

 // ---- La page d'un membre ----
 t.profil=(id,onglet='')=>{
  const p=page('profil','Profil'),haut=h('div',{class:'membre aplat','data-ton':R.ENCRES[A.hasard(id)%7]}),onglets=h('div',{class:'onglets',role:'tablist'}),corps=h('div',{class:'corps-profil'});let v=null;
  p.membre=id;p.el.append(haut,onglets,corps);
  function peindre(){
   const n=v.q+v.p,l=[['pub',R.compte(n),n>1?'publications':'publication'],['rep',R.compte(v.rp),v.rp>1?'réponses':'réponse'],['etal',R.compte(v.an),v.an>1?'annonces':'annonce']];
   if(!onglet)onglet=!n&&v.rp?'rep':!n&&v.an?'etal':'pub';
   haut.replaceChildren(...[motif('rosace'),img(A.filigrane(),'astre-trait'),h('div',{class:'barre-haut'},bt(icone('retour'),retour,'rond verre',{'aria-label':'Retour'}),h('span',{}),v.moi?bt(icone('modifier'),()=>t.monProfil(),'rond verre',{'aria-label':'Modifier mon profil'}):t.signalable(id)?bt(icone('points'),()=>options(),'rond verre',{'aria-label':'Options'}):h('span',{})),
    img(A.embleme(id,v.nom,true),'grand-em'),h('h1',{},nomme(id,v.nom,v.sv)),h('p',{class:'lieu'},v.sv?h('b',{},'Savant vérifié'):null,h('span',{},R.exemple(id)?'Un compte inventé, pour montrer':'Membre depuis '+new Date(v.depuis+'-15').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))),v.bio?h('p',{class:'bio',dir:'auto'},v.bio):null,
    h('p',{class:'chiffres'},...[v.ut?[h('b',{},R.compte(v.ut)),v.ut>1?' personnes aidées':' personne aidée']:null,v.ab?[h('b',{},R.compte(v.ab)),v.ab>1?' abonnés':' abonné']:null,v.nv?bt([icone('etoile','plein'),h('b',{},String(v.note).replace('.',',')),' · '+R.pluriel(v.nv,'avis','avis')],()=>o.avis(id,v.nom),'rien'):null].filter(Boolean).map(y=>h('span',{},y))),
    v.bq?bt('Débloquer',async()=>{await o.api().unblock(id);message('Blocage retiré.');await charger()},'bouton or'):v.moi?h('div',{class:'deux'},bt([icone('plume'),'Écrire'],()=>t.publier(),'bouton or'),bt('Mon espace',()=>t.aller('moi'),'bouton contour')):!lie(id)?h('div',{class:'deux'},bt([icone('modifier'),'Compléter ma page'],()=>t.monProfil(),'bouton or')):h('div',{class:'deux'},boutonSuivre(id,v.nom,v.sm,'bouton or'),v.ecrire||!moi()?bt([icone('messages'),'Écrire'],()=>ecrire(id,null),'bouton contour'):null)].filter(Boolean));
   onglets.replaceChildren(...l.map(([k,x,nom])=>bt([h('b',{},x),nom],()=>{if(k!==onglet){onglet=k;peindre();remplir()}},k===onglet?'ici':'',{role:'tab','aria-selected':String(k===onglet)})));
  }
  const options=()=>o.sheet(R.sansMention(v.nom),[t.signalable(id)?choix('drapeau','Signaler ce membre',async()=>{if(await pouvoir('Connecte-toi pour signaler.',{membre:id}))t.signaler('membre',id,v.nom)}):null,!lie(id)?!t.masquable(id)?null:choix('oeil','Masquer les exemples',()=>montrerExemples(false),'Sur cet appareil. Tu pourras les remettre dans Moi'):v.bq?null:choix('interdit','Bloquer '+R.prenom(v.nom),async()=>{if(await pouvoir('Connecte-toi pour bloquer un membre.',{membre:id}))t.bloquer(id,v.nom,retour)},'','grave')],'tw-feuille');
  function remplir(){
   const pied=h('div',{class:'pied-fil'}),nom=R.prenom(v.nom);p.plein=false;
   if(onglet==='rep'){
    const l=h('div',{class:'lignes'});corps.replaceChildren(l,pied);
    return allonger(p,enListe(l),pied,async de=>{const x=await lire('reponses-de',{id,de:de||0});return {l:x.map(r=>h('article',{class:'feuille reponse-de'},r.ch?h('span',{class:'sur'},'Réponse retenue'):null,h('small',{class:'doux',dir:'auto'},'À : '+R.nu(r.t||'une publication')),r.x?texte('p','',r.x):null,(r.m||[]).some(f=>f.t==='v')?h('p',{class:'en-voix'},icone('micro'),'Une réponse en voix'):null,h('small',{class:'doux'},[r.u?R.pluriel(r.u,'personne')+(r.u>1?' aidées':' aidée'):'',R.age(r)].filter(Boolean).join(' · ')),bt('',()=>discussion(r.post),'lien',{'aria-label':'Ouvrir la discussion'}))),suite:x.length===20?(de||0)+20:null}},
     ()=>rienIci('repondre',v.moi?'Tes réponses apparaîtront ici':nom+' n’a pas encore répondu',''))();
   }
   const mos=mosaique(p);corps.replaceChildren(mos.el,pied);
   if(onglet==='etal')return allonger(p,mos,pied,async apres=>{const x=await lire('marche',{a:id,tout:true,n:20,...(apres?{apres}:{})});return {l:recues(x.posts).map(c=>tuile(c,true)),suite:x.apres}},()=>rienIci('marche',v.moi?'Ton étal est vide':'Rien à vendre pour l’instant','',v.moi?bt('Vendre un article',()=>t.publier({k:'a'}),'bouton or'):null))();
   return allonger(p,mos,pied,async apres=>{const x=await lire('fil',{mode:'auteur',a:id,n:20,...(apres?{apres}:{})});return {l:recues(x.posts).filter(c=>c.k!=='a').map(c=>tuile(c,true)),suite:x.apres}},()=>rienIci('plume',v.moi?'Ta page est encore blanche':nom+' n’a encore rien publié','',v.moi?bt('Écrire',()=>t.publier(),'bouton or'):null))();
  }
  async function charger(){
   v=await lire('profil',{id});
   if(v.absent){haut.remove();onglets.remove();corps.replaceChildren(...[entete('Profil'),rienIci('personne','Ce profil n’est pas visible',moi()?'Cette personne a fermé son profil ou son compte.':'Connecte-toi pour voir les membres.',moi()?null:bt('Entrer',()=>o.demander({membre:id}),'bouton or'))].filter(Boolean));return}
   peindre();return remplir();
  }
  haut.append(h('div',{class:'grand-em attente-em'}));p.rafraichir=()=>charger();charger().catch(x=>corps.replaceChildren(panne(x,()=>charger())));
  return ouvrir(p);
 };
 // ---- Mon profil ---- Ce que les autres voient de moi. Rien ne part sans « Enregistrer ».
 const LANGUES=['Français','Wolof','Arabe','Anglais','Pulaar','Sérère','Mandinka','Soninké','Diola'];
 t.monProfil=async()=>{
  if(!await pouvoir('Connecte-toi pour voir ton profil.',{action:'moi'}))return;
  const p=page('liste','Mon profil'),pr=o.profil(),uid=moi(),parle=new Set(pr.languages||[]),api=o.api();let montre=!!pr.directory_visible;
  const nom=h('input',{type:'text',maxlength:100,dir:'auto',autocomplete:'name',value:pr.display_name||'','aria-label':'Ton nom'}),bio=champ({rows:3,maxlength:2000,placeholder:'Ce que tu fais, ce que tu étudies, où tu vis…','aria-label':'Ta présentation'}),em=img(A.embleme(uid,pr.display_name||'✦',true),'em-nom'),langues=h('div',{class:'rangee large'}),savoir=h('div',{});
  bio.value=pr.bio||'';nom.addEventListener('input',()=>{em.src=A.embleme(uid,nom.value||'✦',true)});
  const peindre=()=>langues.replaceChildren(...[...new Set([...LANGUES,...parle])].map(x=>pastille('',x,()=>{if(parle.has(x))parle.delete(x);else if(parle.size>=8){message('Huit langues au plus.');return}else parle.add(x);peindre()},parle.has(x),{'aria-pressed':String(parle.has(x))})));
  peindre();
  const trace=()=>JSON.stringify([nom.value.trim(),bio.value.trim(),[...parle].sort(),montre]),depart=trace();
  async function enregistrer(){
   if(nom.value.trim().length<2){message('Écris ton nom : au moins deux lettres.');nom.focus();return}
   await o.enregistrerProfil({display_name:nom.value.trim(),bio:bio.value.trim(),languages:[...parle],directory_visible:montre});
   for(const c of cartes.values())if(c.a===uid)c.nom=nom.value.trim();
   p.fini=true;message('Profil enregistré.');t.peindreBarre();retour();
  }
  p.fermer=()=>p.fini||trace()===depart||t.aGarder(p,enregistrer);p.aPerdre=()=>!p.fini&&trace()!==depart;
  p.el.append(entete('Mon profil'),h('div',{class:'corps-moi mon-profil'},h('section',{class:'bloc'},h('div',{class:'nommer'},em,nom),libelle('Présentation',bio),libelle('Langues parlées',langues),
    interrupteur('Montrer mon profil','Les membres te trouvent dans l’annuaire et peuvent t’écrire. Il en faut un visible pour publier et pour vendre. Ce que tu as déjà publié reste en ligne.',montre,v=>{montre=v}),bt('Enregistrer',enregistrer,'bouton or')),savoir,
   h('section',{class:'bloc'},rangMoi('interdit','Comptes bloqués',()=>t.bloques(),'Les revoir, les débloquer'),R.exemple(uid)?null:rangMoi('cadenas','Compte et données',()=>o.montrerAncien('donnees'),'Règles, suppression du compte'))));
  ouvrir(p);requestAnimationFrame(bio.ajuster);
  // La vérification : une décision de l'équipe, jamais une condition pour vendre ou demander.
  Promise.all([api.access(),api.scholarReview(),api.application().catch(x=>{if(x?.status===403)return null;throw x})]).then(([acces,avis,demande])=>{
   const refus=avis?.status==='rejected',bloc=h('section',{class:'bloc'},h('h2',{},'Vérification scientifique'),
    acces?.verified?h('p',{class:'verifie'},sceau(),' Ton savoir est vérifié par l’équipe.'):demande?h('p',{},avis?(refus?'Ta demande n’a pas été retenue':'Ta demande a été examinée')+(avis.reason?' : « '+avis.reason+' »':'.'):'Ta demande est enregistrée. La réponse de l’équipe s’affichera ici.')
     :h('div',{},h('p',{},'Tu enseignes ou tu traduis ? L’équipe peut vérifier ton savoir : un sceau apparaît alors près de ton nom.'),bt('Demander la vérification',demander,'bouton contour')),
    h('p',{class:'doux'},'Ce sceau est une décision de l’équipe, pas une garantie d’autorité religieuse. Il n’est pas nécessaire pour vendre un livre ou poser une question.'));
   savoir.replaceChildren(bloc);
  }).catch(()=>{});
  function demander(){
   const sp=champ({rows:2,maxlength:1000,placeholder:'Traduction, histoire, langue arabe…','aria-label':'Domaines de compétence'}),pv=champ({rows:4,maxlength:8000,placeholder:'Un ouvrage, un établissement, une référence vérifiable','aria-label':'Références'});
   o.sheet('Demander la vérification',o.form([libelle('Domaines de compétence',sp),libelle('Références et justificatifs',pv)],'Envoyer ma demande',async()=>{
    if(sp.value.trim().length<2)throw Error('Indique au moins un domaine.');if(pv.value.trim().length<10)throw Error('Décris tes références en quelques mots de plus.');
    await api.requestVerification(sp.value.trim(),pv.value.trim());o.closeSheets();savoir.replaceChildren(h('section',{class:'bloc'},h('h2',{},'Vérification scientifique'),h('p',{},'Ta demande est enregistrée. La réponse de l’équipe s’affichera ici.')));message('Demande envoyée.');
   }),'tw-feuille');
  }
  return p;
 };
 t.bloques=()=>{
  const p=page('liste','Comptes bloqués'),l=h('div',{class:'lignes'});
  async function charger(){
   const v=await lire('bloques');
   l.replaceChildren(...(v.length?v.map(x=>h('article',{class:'ligne-membre'},h('span',{class:'rien'},img(A.embleme(x.id,x.nom||'·'),'em'),h('span',{},h('b',{dir:'auto'},R.sansMention(x.nom)||'Compte fermé'),h('small',{},'Compte bloqué'))),bt('Débloquer',async()=>{await o.api().unblock(x.id);message('Blocage retiré.');await charger()},'puce',{'aria-label':'Débloquer '+(R.sansMention(x.nom)||'ce compte')}))):[rienIci('bouclier','Aucun compte bloqué','Tu peux bloquer un membre depuis sa page ou une de ses publications.')]));
  }
  p.el.append(entete('Comptes bloqués'),l);p.rafraichir=()=>charger();ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 const membre=x=>h('article',{class:'ligne-membre','data-auteur':x.id},bt([img(A.embleme(x.id,x.nom),'em'),h('span',{},h('b',{},nomSeul(x.id,x.nom,x.sv)),h('small',{dir:'auto'},precise(x.id,[x.ut?R.pluriel(x.ut,'personne')+(x.ut>1?' aidées':' aidée'):'',x.bio||''].filter(Boolean).join(' · ')||'Membre')))],()=>t.profil(x.id),'rien'),boutonSuivre(x.id,x.nom,x.sm,'puce'));
 t.annuaire=async()=>{
  if(!await pouvoir('Connecte-toi pour voir les membres.',{action:'annuaire'}))return;
  const p=page('annuaire','Annuaire'),q=h('input',{type:'search',maxlength:100,placeholder:'Un nom, un métier, un savoir','aria-label':'Chercher un membre'}),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});let minuterie;
  let sv=false,lg='';
  const tris=h('div',{class:'glisse sortes-puces',role:'group','aria-label':'Filtrer les membres'}),peindre=()=>tris.replaceChildren(pastille('coche','Savants vérifiés',()=>{sv=!sv;peindre();return recharger()},sv,{'aria-pressed':String(sv)}),...['Français','Wolof','Arabe','Anglais'].map(x=>pastille('',x,()=>{lg=lg===x?'':x;peindre();return recharger()},lg===x,{'aria-pressed':String(lg===x)})));peindre();
  const recharger=allonger(p,enListe(l),pied,async de=>{
   const x=await lire('membres',{q:q.value.trim(),n:30,de:de||0,...(m.reglages().exemples?{ex:1}:{}),...(sv?{sv}:{}),...(lg?{lg}:{})});
   let dit=!!de&&!!l.querySelector('.inter')||R.exemple(moi());
   return {l:x.flatMap(y=>!dit&&R.exemple(y.id)?(dit=true,[h('h2',{class:'inter'},'Des exemples, pour t’inspirer'),membre(y)]):[membre(y)]),suite:x.length===30?(de||0)+30:null}},()=>q.value.trim()?rienIci('famille','Personne à ce nom','Vérifie l’orthographe. Seuls les membres qui montrent leur profil apparaissent.'):rienIci('famille','Personne pour ce choix','Seuls les membres qui montrent leur profil apparaissent.'));
  q.addEventListener('input',()=>{clearTimeout(minuterie);minuterie=setTimeout(recharger,350)});
  p.el.append(entete('Annuaire'),h('div',{class:'cherche'},icone('recherche'),q),tris,l,pied);p.rafraichir=()=>recharger(true);p.trier=trieur(enListe(l),recharger);ouvrir(p);void recharger();return p;
 };

 // ---- Mes listes ----
 function liste(titre,params,vide,fin){
  const p=page('liste',titre),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  const recharger=allonger(p,enListe(l),pied,async apres=>{const x=await lire('fil',{...params,n:20,...(apres?{apres}:{})});return {l:recues(x.posts).map(c=>ligne(c,fin?.(c))),suite:x.apres}},vide);
  p.el.append(entete(titre),l,pied);p.rafraichir=()=>recharger(true);t.tirer(p.el,p.rafraichir);ouvrir(p);void recharger();return p;
 }
 t.mesPublications=()=>liste('Mes publications',{mode:'miens'},()=>rienIci('plume','Tu n’as encore rien publié','Une question, un partage, un article : lance-toi.',bt('Écrire',()=>t.publier(),'bouton or')),c=>plusDe(c));
 t.gardes=()=>liste('Gardés',{mode:'gardes'},()=>rienIci('garder','Rien de gardé','Touche le signet d’une publication pour la retrouver ici.',bt('Ouvrir le fil',()=>t.aller('fil'),'bouton or')));

 // ---- L'activité ----
 t.activite=async()=>{
  if(!await pouvoir('Connecte-toi pour voir ton activité.',{action:'activite'}))return;
  const p=page('activite','Activité'),l=h('div',{class:'lignes'});
  const ouvrirAvis=x=>x.o==='commande'?t.reservations(x.achat?'achats':'ventes'):x.o==='suivi'?t.profil(x.a):x.o==='note'?o.avis(moi(),o.profil()?.display_name||'toi'):x.post?x.k==='a'?t.annonce(x.post):discussion(x.post,{repondre:x.o==='demande'}):null;
  function entree(x,vu){
   const a=R.avis(x),nouveau=x.le>vu;
   return h('article',{class:'avis'+(nouveau?' nouveau':'')+(a.or?' dore-avis':'')},h('span',{class:'medaillon'},x.a?img(A.embleme(x.a,x.nom||'·'),'em'):img(A.marque('#c1932c'),'em'),h('span',{class:'coin aplat','data-ton':a.ton},icone(a.icone))),h('div',{},h('p',{},h('b',{dir:'auto'},a.titre),' '+a.texte),x.t?h('small',{class:'doux',dir:'auto'},'« '+R.nu(x.t)+' »'):null,a.plus?h('small',{class:'doux'},a.plus):null,h('small',{class:'doux'},precise(x.o==='relecture'?'':x.a,R.depuis(x.le))),a.geste?bt(a.geste,()=>x.et==='offer'?t.annonce(x.post):t.modifier({id:x.post}),'puce geste'):null),bt('',()=>ouvrirAvis(x),'lien',{'aria-label':a.titre+' '+a.texte}));
  }
  async function charger(){
   const [v,news]=await Promise.all([lire('activite'),t.nouvelles()]),vu=v.vu||0,neufs=v.avis.filter(x=>x.le>vu),vieux=v.avis.filter(x=>x.le<=vu);
   const alerte=n=>h('article',{class:'avis nouveau'},h('span',{class:'medaillon'},img(A.arche('ocre','cloche'),'em arche-avis')),h('div',{},h('p',{},h('b',{},o.alertes.nom(n.x))),h('small',{class:'doux'},R.pluriel(n.n,'nouveauté'))),bt('',()=>{o.alertes.vue(n.x);return n.x.mode==='books'?t.etal({v:'',...n.x.f,q:n.x.query}):t.chercher(n.x.query,{k:MODES[n.x.mode],s:n.x.topic})},'lien',{'aria-label':'Voir '+R.pluriel(n.n,'nouveauté')}));
   l.replaceChildren(...[news.length||neufs.length?h('h2',{class:'inter'},'Nouveau'):null,...news.map(alerte),...neufs.map(x=>entree(x,vu)),vieux.length?h('h2',{class:'inter'},neufs.length||news.length?'Plus tôt':'Récemment'):null,...vieux.map(x=>entree(x,vu)),
    v.avis.length||news.length?null:rienIci('cloche','Tout est calme','Les réponses, les réservations et les personnes qui te suivent arriveront ici.',bt('Aider quelqu’un',()=>{void t.aller('fil');t.accueil()?.choisir({mode:'sans-reponse',s:''})},'bouton or'))].filter(Boolean));
   await lire('vu').catch(()=>{});void t.battre();
  }
  p.el.append(entete('Activité',bt(icone('messages'),()=>t.aller('messages'),'rond',{'aria-label':'Messages'})),l);p.rafraichir=()=>charger();t.tirer(p.el,()=>charger());ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 t.attentesLignes=()=>Array.from({length:5},()=>h('div',{class:'ligne-vide','aria-hidden':'true'},h('i',{}),h('span',{},h('i',{}),h('i',{}))));

 // ---- Les alertes de recherche ---- Gardées sur l'appareil : au plus dix, vérifiées en ouvrant l'Activité.
 const MODES={feed:'',questions:'q'};
 t.alerte=x=>o.alertes.ajouter(x);
 t.nouvelles=async()=>(await Promise.all(o.alertes.lister().map(async x=>{
  try{
   const depuis=Date.parse(x.seen)/1000,k=MODES[x.mode],s=x.topic,v=x.mode==='books'?await lire('marche',{...x.f,q:x.query,n:20,ex:0}):x.query?await lire('chercher',{q:x.query,k,s,n:20,ex:0}):await lire('fil',{mode:'recents',s,k,n:20,ex:0});
   return {x,n:v.proches?0:(v.posts||[]).filter(c=>c.le>depuis&&c.a!==moi()).length};
  }catch{return {x,n:0}}
 }))).filter(r=>r.n);

 // ---- La recherche ----
 t.chercher=(q0='',{k='',s=''}={})=>{
  const p=page('recherche','Rechercher'),q=h('input',{type:'search',maxlength:100,value:q0,placeholder:'Un mot, un livre, un nom','aria-label':'Rechercher dans Tawfeex',enterkeyhint:'search'}),sortes=h('div',{class:'glisse filtres'}),gens=h('div',{class:'glisse gens'}),pres=h('div',{class:'pres','aria-live':'polite'}),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'}),accueil=h('div',{class:'depart'});let minuterie;
  // Le mot est aussi un sujet ou un rayon : on y mène d'un appui.
  const pistes=mot=>{const u=s||k==='a'?'':R.sujetDe(mot),r=k&&k!=='a'?'':R.rayonDe(mot);return [u?bt([icone(R.SUJETS[u][0]),'Tout le sujet '+u],()=>{s=u;q.value='';peindre();return recharger()},'puce'):null,r?bt([icone(R.RAYONS[r][1]),'Le rayon '+R.RAYONS[r][0]],()=>t.etal({r}),'puce'):null].filter(Boolean)};
  const recharger=allonger(p,enListe(l),pied,async apres=>{
   const mot=q.value.trim(),suite=apres?{apres}:{};if(!mot&&!s){gens.replaceChildren();pres.replaceChildren();return {l:[],suite:null}}
   if(!mot){const v=await lire('fil',{mode:'recents',s,k,n:20,...suite});gens.replaceChildren();pres.replaceChildren();return {l:recues(v.posts).map(c=>ligne(c)),suite:v.apres}}
   const v=await lire('chercher',{q:mot,k,s,n:20,...suite});
   if(!apres){
    gens.replaceChildren(...(v.membres||[]).map(x=>bt([img(A.embleme(x.id,x.nom),'em'),h('b',{dir:'auto'},R.exemple(x.id)?R.sansMention(x.nom):x.nom),x.sv?sceau():null,R.exemple(x.id)?mention():null],()=>t.profil(x.id),'personne')));
    const voies=pistes(mot);pres.replaceChildren(...[v.proches?h('p',{},'Rien d’exact pour « '+mot+' ». Voici ce qui s’en approche.'):null,v.posts.length&&voies.length?h('div',{class:'rangee large'},voies):null].filter(Boolean));
   }
   return {l:recues(v.posts).map(c=>ligne(c)),suite:v.apres};
  },()=>{const mot=q.value.trim();if(mot&&gens.childElementCount)return h('p',{class:'doux seul'},'Aucune publication avec « '+mot+' ».');return mot||s?rienIci('recherche','Rien pour « '+(mot||s)+' »','Essaie un autre mot, ou pose la question : quelqu’un sait peut-être.',h('div',{class:'rangee large'},pistes(mot)),bt('Poser la question',()=>t.publier({k:'q',s,texte:mot.length>12?mot:''}),'bouton or')):h('span',{})});
  function peindre(){
   const mot=q.value.trim(),plein=!!(mot||s);accueil.hidden=plein;sortes.hidden=!plein;pied.hidden=!plein;if(!mot){gens.replaceChildren();pres.replaceChildren()}
   sortes.replaceChildren(...[...[['','Tout'],['q','Questions'],['p','Partages'],s?null:['a','Annonces']].filter(Boolean).map(([v,nom])=>pastille('',nom,()=>{k=v;peindre();return recharger()},v===k,{'aria-pressed':String(v===k)})),s?pastille('fermer',s,()=>{s='';peindre();return recharger()},true,{'aria-label':'Retirer le sujet '+s}):null,moi()&&k!=='p'?pastille('cloche','Créer une alerte',()=>t.alerte({mode:{a:'books',q:'questions'}[k]||'feed',query:mot,topic:s})):null].filter(Boolean));
   requestAnimationFrame(()=>sortes.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'}));
   if(!plein){
    const r=m.recherches();
    accueil.replaceChildren(...[r.length?h('div',{},h('div',{class:'titre-ligne'},h('h2',{},'Récemment'),bt('Effacer',()=>{m.oublier();peindre()},'rien effacer')),h('div',{class:'rangee large'},r.map(x=>pastille('horloge',x,()=>{q.value=x;return lancer()})))):null,h('h2',{},'Explorer un sujet'),h('div',{class:'grille-arches'},Object.entries(R.SUJETS).filter(([x])=>x!=='Autre').map(([x,[ico,ton]])=>bt([img(A.arche(ton,ico),'ar'),h('span',{},x)],()=>{s=x;if(k==='a')k='';peindre();return recharger()},'theme'))),bt([icone('famille'),'Voir l’annuaire des membres'],()=>t.annuaire(),'puce large')].filter(Boolean));
   }
  }
  const lancer=()=>{clearTimeout(minuterie);const mot=q.value.trim();if(mot.length>1)m.chercher(mot);peindre();return recharger()};
  q.addEventListener('input',()=>{clearTimeout(minuterie);peindre();minuterie=setTimeout(()=>void recharger(),400)});
  const f=h('form',{class:'cherche',role:'search'},icone('recherche'),q);f.addEventListener('submit',e=>{e.preventDefault();q.blur();void lancer()});
  p.el.append(h('div',{class:'tete simple'},bt(icone('retour'),retour,'rond',{'aria-label':'Retour'}),f),sortes,gens,pres,accueil,l,pied);p.quitter=()=>{if(q.value.trim().length>1)m.chercher(q.value)};
  p.trier=()=>{if(q.value.trim()||s)return trieur(enListe(l),recharger)()};
  peindre();ouvrir(p);if(q0||s)void recharger();else q.focus({preventScroll:true});return p;
 };

 // ---- Moi ----
 function rangMoi(ico,nom,fn,aide='',cls='',n=0){return bt([icone(ico),h('span',{},h('strong',{},nom),aide?h('small',{},aide):null),n?h('span',{class:'pastille'},n>99?'99+':String(n)):null,icone('droite')],fn,'rang-moi '+cls,{'aria-label':nom+(n?', '+n:'')})}
 t.pageMoi=()=>{
  const p=page('moi','Moi'),el=p.el;
  const carre=(ico,ton,nom,n,fn,vif)=>bt([img(A.arche(ton,ico),'ar'),h('strong',{},nom),n?h('span',{class:vif?'pastille':'nb'},R.compte(n)):null],fn,'carre',{'aria-label':nom+(n?', '+n:'')});
  const rang=rangMoi;
  const segment=(nom,valeurs,actuel,poser)=>h('div',{class:'ligne-choix segment'},h('strong',{},nom),rangee(nom,valeurs,actuel,poser,'segments'));
  function reglages(){
   const r=m.reglages(),ici=R.exemple(moi());
   return h('section',{class:'bloc'},h('h2',{},'Lecture'),segment('Apparence',[['auto','Auto'],['clair','Jour'],['nuit','Nuit']],r.theme,v=>{m.regler({theme:v});t.habiller()}),segment('Taille du texte',[0,1,2,3].map(n=>[n,h('span',{class:'a'+n,'aria-label':['Normale','Grande','Très grande','La plus grande'][n]},'A')]),r.texte,v=>{m.regler({texte:v});t.habiller()}),
    interrupteur('Économiser mes données','Les photos se chargent quand tu les touches.',r.eco,v=>{m.regler({eco:v});t.habiller()}),ici||t.exemplesCaches()?null:interrupteur('Montrer les exemples','Des comptes inventés, marqués « Exemple », pour donner des idées.',r.exemples,v=>montrerExemples(v)),rang('etoile','Mes sujets',()=>t.mesSujets(()=>{t.accueil()?.peindre();if(t.accueil())t.accueil().le=0}),m.sujets().join(', ')||'Choisis ce qui passe en premier dans ton fil'),rang('lieu','Ma ville',()=>choisirVille(r.ville,v=>{m.regler({ville:v});peindre()}),r.ville||'Pour le Marché'));
  }
  function peindre(){
   const uid=moi(),pr=o.profil(),x=t.compte(),essai=R.exemple(uid);
   if(!uid){
    el.replaceChildren(h('div',{class:'membre aplat accueil-moi','data-ton':'emeraude'},motif('rosace'),img(A.filigrane(),'astre-trait'),img(A.astre('emeraude'),'grand-em'),h('h1',{},'Bienvenue'),h('p',{},'Lis librement. Un compte sert à répondre, publier, vendre et écrire en privé.'),h('div',{class:'deux'},bt('Entrer',()=>o.demander({action:'moi'},'Un compte, un nom, et c’est parti.'),'bouton or'))),h('div',{class:'corps-moi'},reglages(),o.maison?rang('retour','Revenir à TURÂTH',o.maison):null));return;
   }
   el.replaceChildren(h('div',{class:'membre aplat moi-haut','data-ton':R.ENCRES[A.hasard(uid)%7]},motif('rosace'),img(A.filigrane(),'astre-trait'),img(A.embleme(uid,pr?.display_name||'✦',true),'grand-em'),h('h1',{},pr?nomme(uid,pr.display_name):h('span',{dir:'auto'},'Choisis ton nom')),
     x?h('p',{class:'chiffres'},h('span',{},h('b',{},R.compte(x.publiees)),x.publiees>1?' publications':' publication'),h('span',{},h('b',{},R.compte(x.abonnes)),x.abonnes>1?' abonnés':' abonné'),h('span',{},h('b',{},R.compte(x.suivis)),x.suivis>1?' suivis':' suivi')):null,h('div',{class:'deux'},bt('Voir ma page',()=>pr?t.profil(uid):pouvoir('',{action:'moi'},true),'bouton or'),bt([icone('modifier'),'Mon profil'],()=>t.monProfil(),'bouton contour'))),
    h('div',{class:'corps-moi'},h('div',{class:'carres'},carre('plume','emeraude','Publications',x?.attente,()=>t.mesPublications(),true),carre('garder','bordeaux','Gardés',x?.gardees,()=>t.gardes()),carre('marche','ocre','Réservations',x?.a_toi||x?.commandes,()=>t.reservations(),!!x?.a_toi),carre('cloche','nuit','Activité',0,()=>t.activite())),
     h('section',{class:'bloc'},h('h2',{},'Découvrir'),rang('famille','Annuaire des membres',()=>t.annuaire()),rang('livre','Annonces de savants',()=>o.montrerAncien('discover'),'Cours, traduction, recherche'),rang('cloche','Mes alertes',()=>o.alertes.menu(),o.alertes.lister().length?R.pluriel(o.alertes.lister().length,'alerte')+' sur cet appareil':'Un livre ou une question à guetter')),reglages(),
     h('section',{class:'bloc'},h('h2',{},'Qui peut me lire'),x?interrupteur('Lecture sans compte','Tes publications et tes réponses se lisent par tous. Sinon, seulement entre membres.',x.ouvert,async v=>{await lire('ouvrir',{oui:v});x.ouvert=v;message(v?'Lisible par tous.':'Réservé aux membres.')}):null),
     o.staff()?h('section',{class:'bloc equipe'},h('h2',{},'Équipe'),rang('drapeau','À relire',()=>o.equipe(t.relire),'Ce que les membres ont signalé','',x?.equipe?.relire),o.gerant()?rang('coche','À valider',()=>o.equipe(t.valider,true),'Publications en attente','',x?.equipe?.valider):null,o.gerant()?rang('etiquette','Règles et marge',()=>o.equipe(t.regler,true),x?{instant:'Publication immédiate',notes:'Annonces relues avant',review:'Tout est relu avant'}[x.policy]+' · marge '+pour(x.bp):''):null,o.gerant()?rang('sante','Santé de Tawfeex',()=>o.equipe(t.sante,true),'Place, trafic, et quand il faudra payer'):null,o.gerant()?rang('famille','Comptes d’exemple',()=>o.equipe(t.exemples,true),'Les montrer, y entrer, les remettre à neuf'):null,o.gerant()?rang('bouclier','Console d’administration',()=>o.montrerAncien('admin'),'Membres, invitations, wirds'):null):null,
     h('section',{class:'bloc'},h('h2',{},'Compte'),x?h('p',{class:'doux place'},'Tes photos et voix : '+R.octets(x.octets)+' sur '+R.octets(x.octets_max)):null,essai?null:rang('cadenas','Compte et données',()=>o.montrerAncien('donnees'),'Règles, suppression du compte'),o.maison?rang('retour','Revenir à TURÂTH',o.maison):null,o.enVisite()?rang('quitter','Revenir à mon compte',o.partir):rang('quitter','Se déconnecter',o.partir,'','grave'))));
  }
  const charger=async()=>{peindre();if(moi()&&o.membre()){await chargerMoi();peindre()}};
  p.rafraichir=()=>charger();p.revenir=()=>{void charger().catch(()=>{})};t.tirer(el,()=>charger());return p;
 };

 // ---- L'équipe ----
 // Ce que les membres ont signalé : le texte, les motifs, garder ou masquer. L'auteur est toujours averti de la décision.
 t.relire=()=>{
  const p=page('liste','À relire'),l=h('div',{class:'lignes'});
  const ote=async(el,mots)=>{el.remove();message(mots);void t.battre();if(!l.querySelector('article'))await charger()};
  function fiche(quoi,x){
   const c=quoi==='post'?x:null,decider=garder=>async()=>{await lire('trancher',{quoi,id:x.id,garder,...(garder?{}:{motif:raison.value.trim()||x.motifs[0]||'Contraire aux règles de Tawfeex'})});await ote(el,garder?'Gardé en ligne.':'Masqué. L’auteur verra le motif.')};
   const raison=h('input',{type:'text',maxlength:300,placeholder:'Motif lu par l’auteur','aria-label':'Motif lu par l’auteur'}),susp=x.susp||x.et==='paused';
   const el=h('article',{class:'feuille relire'},h('div',{class:'cote'},h('span',{class:'genre'},{post:'Publication',reponse:'Réponse',replique:'Réaction'}[quoi]),susp?h('span',{class:'genre fini'},'Déjà masquée'):null,h('span',{class:'doux'},R.pluriel(x.n,'signalement'))),bt([img(A.embleme(x.a,x.nom),'em'),h('b',{},nomme(x.a,x.nom))],()=>t.profil(x.a),'rien auteur'),x.t?texte('h3','',x.t):null,x.x?texte('p','',x.x):null,(x.m||[]).length?h('div',{class:'petites'},x.m.map(f=>f.t==='v'?voixLigne(f):cliche(vue(f)))):null,
    h('ul',{class:'motifs-lus'},x.motifs.map(y=>h('li',{},y))),raison,h('div',{class:'actions'},bt('Garder',decider(true),'bouton contour petit'),bt('Masquer',decider(false),'bouton danger petit'),bt('Ouvrir',()=>c?.et==='paused'?message('Elle est masquée : personne ne la voit.'):discussion(c?x.id:x.post),'puce')));
   return el;
  }
  // Un profil, un message privé, une annonce de savant. Du message, l'équipe ne lit que celui qu'on lui a signalé, jamais la conversation.
  function plainte(x){
   const nom=x.nom||'Compte supprimé',savant=x.quoi==='savant',note=h('input',{type:'text',maxlength:300,placeholder:'Ta décision, pour l’équipe','aria-label':'Ta décision, pour l’équipe'});
   const noter=(garder,avant)=>async()=>{
    const motif=note.value.trim();if(!garder&&motif.length<2){note.focus();return message('Écris d’abord ta décision en quelques mots.')}
    if(avant&&!await avant(motif))return;
    await lire('trancher',{quoi:x.quoi,id:x.id,garder,motif});await ote(el,garder?'Classé sans suite.':'Décision gardée.');
   };
   const suspendre=async()=>{if(!await o.confirmer('Suspendre ce compte ?',nom+' ne pourra plus entrer dans Tawfeex. Tu pourras rétablir l’accès dans la console.','Suspendre'))return false;if(!await o.api().setMemberRevoked(x.a,true))throw Error('Ce compte ne peut pas être suspendu.');return true};
   const oter=async motif=>{if(!await o.confirmer('Retirer cette annonce ?','Elle quitte les annonces de savants. Son auteur lira ta décision.','Retirer'))return false;await o.api().review('listings',x.id,'revoked',motif);return true};
   const el=h('article',{class:'feuille relire'},h('div',{class:'cote'},h('span',{class:'genre'},{membre:'Profil',message:'Message privé',savant:'Annonce de savant'}[x.quoi]),x.susp?h('span',{class:'genre fini'},'Déjà suspendu'):null,h('span',{class:'doux'},R.pluriel(x.n,'signalement'))),
    x.a&&x.nom?bt([img(A.embleme(x.a,nom),'em'),h('b',{},nomme(x.a,nom))],()=>t.profil(x.a),'rien auteur'):h('p',{class:'doux'},nom),x.t?texte('h3','',x.t):null,x.x?texte('p','',x.x):null,h('ul',{class:'motifs-lus'},x.motifs.map(y=>h('li',{},y))),note,
    h('div',{class:'actions'},bt('Sans suite',noter(true),'bouton contour petit'),!o.gerant()?null:savant?bt('Retirer',noter(false,oter),'bouton danger petit',{'aria-label':'Retirer l’annonce'}):x.a&&x.nom&&!x.susp?bt('Suspendre',noter(false,suspendre),'bouton danger petit',{'aria-label':'Suspendre le compte'}):null,bt('Réglé',noter(false),'puce',{'aria-label':'C’est réglé'})),
    o.gerant()?null:h('p',{class:'doux'},savant?'Retirer une annonce revient à un administrateur : laisse-la dans la file.':'Suspendre un compte revient à un administrateur : laisse-le dans la file.'));
   return el;
  }
  async function charger(){
   const v=await lire('a-relire'),f=[...v.posts.map(x=>fiche('post',x)),...v.reponses.map(x=>fiche('reponse',x)),...v.repliques.map(x=>fiche('replique',x)),...v.autres.map(plainte)];
   l.replaceChildren(...(f.length?f:[rienIci('bouclier','Rien à relire','Personne n’a signalé de contenu.')]));
  }
  p.el.append(entete('À relire'),l);p.rafraichir=()=>charger();ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 // Quand la règle demande une relecture avant la mise en ligne : valider, proposer un autre prix, ou refuser avec un motif que l'auteur lira.
 t.valider=()=>{
  const p=page('liste','À valider'),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  function fiche(x){
   const net=x.nt||0,prevu=x.mg||0,mg=h('input',{type:'text',inputmode:'numeric',maxlength:16,value:R.nombre(prevu),'aria-label':'Marge de TURÂTH en francs CFA'}),raison=h('input',{type:'text',maxlength:300,placeholder:'Motif du refus, lu par l’auteur','aria-label':'Motif du refus'}),final=h('small',{class:'calcul'}),oui=bt('',()=>decider(true),'bouton or petit');
   const marge=()=>{const v=mg.value.trim();return !v||/^0+$/.test(R.latins(v))?0:R.montant(v)};
   const calc=()=>{const n=marge(),faux=net>0&&(n===null||n>net);final.textContent=faux?'Entre 0 et '+R.francs(net)+'.':'L’auteur touche '+R.francs(net)+', l’acheteur paie '+R.francs(net+n)+'.';oui.disabled=faux;oui.textContent=net&&!faux&&n!==prevu?'Proposer ce prix':'Mettre en ligne'};
   mg.addEventListener('input',calc);calc();
   async function decider(garder){
    const motif=raison.value.trim(),n=marge();if(!garder&&motif.length<2)throw Error('Écris le motif du refus : l’auteur le lira.');
    await lire('valider',{id:x.id,garder,...(garder?net?{marge:n}:{}:{motif})});el.remove();
    message(!garder?'Refusée. L’auteur verra le motif.':net&&n!==prevu?'Prix proposé : l’auteur doit l’accepter.':'Mise en ligne.');if(!l.querySelector('article'))await recharger();
   }
   const el=h('article',{class:'feuille relire'},h('div',{class:'cote'},h('span',{class:'genre'},{a:'Annonce',q:'Question',p:'Partage'}[x.k]),x.sig?h('span',{class:'genre fini'},R.pluriel(x.sig,'signalement')):null,h('span',{class:'doux'},R.depuis(x.le))),bt([img(A.embleme(x.a,x.nom),'em'),h('b',{dir:'auto'},x.nom)],()=>t.profil(x.a),'rien auteur'),
    x.t?texte('h3','',x.t):null,x.x?texte('p','',x.x):null,(x.m||[]).length?h('div',{class:'petites'},x.m.map(f=>f.t==='v'?voixLigne(f):bt(cliche(vue(f),{direct:true}),()=>agrandir(x,x.m.filter(y=>y.t!=='v').indexOf(f)),'rien',{'aria-label':'Voir la photo en grand'}))):null,
    x.k==='a'?h('p',{class:'doux'},[rayonDe(x)[0],x.e?R.ETATS[x.e]:'',x.v,x.dn?'À donner':'',R.pluriel(x.st||0,'exemplaire')].filter(Boolean).join(' · ')):null,net?h('div',{},libelle('Marge de TURÂTH, en francs',mg),final):null,raison,h('div',{class:'actions'},oui,bt('Refuser',()=>decider(false),'bouton danger petit')));
   return el;
  }
  const recharger=allonger(p,enListe(l),pied,async apres=>{if(!t.compte())await chargerMoi();const v=await lire('a-valider',apres?{apres}:{});return {l:v.posts.map(fiche),suite:v.apres}},()=>rienIci('coche','Rien à valider',t.compte()?.policy==='instant'?'La règle actuelle met tout en ligne aussitôt.':'Tout est à jour.'));
  p.el.append(entete('À valider'),l,pied);p.rafraichir=()=>recharger();ouvrir(p);void recharger();return p;
 };
 t.regler=()=>{
  const p=page('liste','Règles et marge'),l=h('div',{class:'corps-moi'});
  async function charger(){
   const compte=await chargerMoi(),bilan=await o.api().market('ledger').catch(()=>null),g={policy:compte.policy},taux=h('input',{type:'text',inputmode:'decimal',maxlength:6,value:String(compte.bp/100).replace('.',','),'aria-label':'Marge en pourcentage'}),ex=h('small',{class:'calcul'});
   const bp=()=>{const n=Number(taux.value.replace(',','.'));return n>=0&&n<=100?Math.round(n*100):NaN},calc=()=>{const b=bp();ex.textContent=Number.isNaN(b)?'Entre 0 et 100.':'Un article à '+R.francs(5000)+' s’affichera à '+R.francs(5000+Math.round(5000*b/10000))+'.'};taux.addEventListener('input',calc);calc();
   l.replaceChildren(h('section',{class:'bloc'},h('h2',{},'Mise en ligne'),rangee('Mise en ligne',[['instant','Tout de suite'],['notes','Annonces relues avant'],['review','Tout relu avant']],g.policy,v=>g.policy=v,'large'),h('p',{class:'doux'},'« Tout de suite » garde le fil vivant : les membres signalent ce qui ne va pas, et l’équipe tranche ensuite.')),
    h('section',{class:'bloc'},h('h2',{},'Marge sur les ventes'),libelle('Marge, en %',taux),ex,h('p',{class:'doux'},'Les annonces déjà en ligne gardent leur prix.'),bt('Enregistrer',async()=>{const b=bp();if(Number.isNaN(b))throw Error('La marge va de 0 à 100 %.');await o.api().forum('configure',{policy:g.policy,basis_points:b});await chargerMoi();message('Règles enregistrées.')},'bouton or')),
    bilan?h('section',{class:'bloc'},h('h2',{},'Remises confirmées'),h('p',{},R.pluriel(bilan.count,'article')+' · '+R.francs(bilan.net)+' pour les vendeurs · '+R.francs(bilan.margin)+' de marge'),h('p',{class:'doux'},'Montants déclarés par les membres : Tawfeex n’encaisse rien.')):null);
  }
  p.el.append(entete('Règles et marge'),l);ouvrir(p);charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 // Les comptes d'exemple : les montrer ou les cacher à tous, entrer dans l'un d'eux pour l'essayer, effacer ce qu'on y a fait.
 t.exemples=()=>{
  const p=page('liste','Comptes d’exemple'),l=h('div',{class:'corps-moi'});let v=null;
  const agir=async faire=>{v=await lire('exemples',{faire});if(faire==='neuf')t.oublierExemples();peindre();t.relireListes()};
  const plus=x=>o.sheet(R.sansMention(x.nom),[choix('personne','Voir sa page',()=>t.profil(x.id)),choix('lettre','Copier son adresse',()=>copier(x.m,'Adresse copiée.'),'Pour entrer depuis un autre téléphone, par « Se connecter »'),choix('cadenas','Copier le mot de passe',()=>copier(v.cle,'Mot de passe copié.'),'Le même pour tous. Garde-le pour toi')],'tw-feuille');
  const attend=x=>[x.toi?R.pluriel(x.toi,'réservation')+' à traiter':'',x.msg?R.pluriel(x.msg,'message')+' à lire':''].filter(Boolean);
  const compte=x=>h('article',{class:'feuille compte-exemple','data-compte':x.id},
   h('div',{class:'cote'},img(A.embleme(x.id,x.nom),'em'),h('div',{},h('b',{dir:'auto'},x.nom),h('small',{class:'doux'},x.ville)),bt('Entrer',()=>o.endosser(x,v),'bouton or petit',{'aria-label':'Entrer comme '+x.nom}),bt(icone('points'),()=>plus(x),'rien plus',{'aria-label':'Autres choix pour '+x.nom})),
   x.essai?h('p',{},h('b',{},'À essayer : '),x.essai):null,attend(x).length?h('p',{class:'attend'},attend(x).join(' · ')):null);
  function peindre(){
   if(v.absent){l.replaceChildren(rienIci('famille','Pas encore installés','Les comptes d’exemple ne sont pas sur ce serveur.'));return}
   l.replaceChildren(h('section',{class:'bloc'},h('h2',{},R.pluriel(v.comptes.length,'personne inventée','personnes inventées')),h('p',{class:'doux'},'Elles montrent à qui arrive ce qu’on peut faire ici. Leur nom porte la mention « Exemple », les vrais membres passent toujours devant, et seule l’administration y entre.'),
     interrupteur('Visibles par tous','Sinon, il n’en reste rien dans Tawfeex, sauf ici.',v.visibles,x=>agir(x?'montrer':'masquer')),
     bt('Remettre à neuf',async()=>{if(await o.confirmer('Remettre les exemples à neuf ?','Ce que tu as essayé avec eux s’efface : publications, réponses, réservations et messages. Leurs pages reviennent comme au premier jour. Rien ne change pour les vrais membres.','Remettre à neuf',false)){await agir('neuf');message('Les exemples sont comme au premier jour.')}},'bouton contour')),
    h('p',{class:'doux conseil-exemple'},'Entre dans un compte pour publier, réserver, répondre ou écrire à sa place. Un bandeau doré te ramène au tien d’un appui.'),...v.comptes.map(compte));
  }
  const charger=async()=>{v=await lire('exemples');peindre()};
  p.el.append(entete('Comptes d’exemple'),l);p.rafraichir=()=>charger();p.revenir=()=>void charger().catch(()=>{});t.tirer(p.el,()=>charger());ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 // La santé : ce que la formule gratuite permet encore, et le moment où il faudra payer.
 t.sante=()=>{
  const p=page('liste','Santé de Tawfeex'),l=h('div',{class:'corps-moi'});
  async function charger(){
   const s=await lire('sante'),q=R.quandPayer(s),nb=(n,nom,sem)=>h('div',{},h('b',{},R.compte(n)),h('small',{},nom),sem===undefined?null:h('small',{class:'doux'},'+ '+R.compte(sem)+' en 7 jours'));
   t.releve(Math.max(...R.jauges(s).map(j=>j.pc)),s.doigt);
   l.replaceChildren(h('section',{class:'verdict '+q.etat},icone(q.etat==='calme'?'coche':'sante'),h('div',{},h('strong',{},q.titre),h('p',{},q.texte))),h('section',{class:'bloc'},h('h2',{},'La communauté'),h('div',{class:'faits quatre'},nb(s.comptes,'comptes',s.comptes_7j),nb(s.actifs_30j,'actifs ce mois-ci'),nb(s.publications,'publications',s.publications_7j),nb(s.reponses,'réponses',s.reponses_7j))),
    h('section',{class:'bloc'},h('h2',{},'Ce qui se remplit'),R.jauges(s).sort((a,b)=>b.pc-a.pc).map(j=>h('div',{class:'jauge '+j.etat},h('span',{},h('strong',{},j.nom),h('small',{},j.texte)),h('i',{'aria-hidden':'true'}),h('b',{},j.pc+' %')))),
    h('section',{class:'bloc formule'},h('h2',{},s.formule==='pro'?'Formule Pro de Supabase':'Formule gratuite de Supabase'),
     h('p',{class:'doux'},s.formule==='pro'?'Les limites de Tawfeex, des Kamils, des Dollu, des séances et des wirds sont relevées.':'Au-delà, Supabase t’écrit un e-mail, laisse un délai, puis arrête tout jusqu’au mois suivant : Tawfeex, la connexion, les Kamils et les Dollu.'),
     s.formule==='pro'?bt('Revenir à la formule gratuite',async()=>{if(await o.confirmer('Revenir aux limites gratuites ?','Si la base ou les fichiers prennent déjà plus de place, personne ne pourra plus rien y ajouter.','Revenir')){await lire('formule',{nom:'gratuite'});message('Limites de la formule gratuite.');await charger()}},'bouton contour')
      :bt('J’ai pris la formule Pro',async()=>{if(await o.confirmer('Relever toutes les limites ?','Prends d’abord la formule Pro dans Supabase, page « Billing ». Sans elle, relever les limites mènerait à la coupure.','C’est fait, relever',false)){await lire('formule',{nom:'pro'});message('Toutes les limites sont relevées.');await charger()}},'bouton contour'),
     interrupteur('Photos au toucher, pour tous','Pour réduire le trafic dès maintenant. Sinon, cela se fait tout seul quand les photos ont pris 85 % de leur part.',s.photos==='doigt',async v=>{await lire('formule',{photos:v?'doigt':'auto'});await charger()}),
     h('p',{class:'doux'},'Le trafic est estimé. Le compte exact se lit dans Supabase, page « Usage ».')),
    h('section',{class:'bloc'},h('h2',{},'Fichiers'),h('p',{},R.pluriel(s.fichiers.n,'fichier')+' · '+R.octets(s.fichiers.octets)),s.orphelins?[h('p',{class:'doux'},R.pluriel(s.orphelins,'fichier')+(s.orphelins>1?' ne servent':' ne sert')+' plus à rien : envois interrompus ou publications retirées.'),bt('Faire de la place',async()=>{let n=0;for(let i=0;i<10;i++){const x=await lire('orphelins');if(!x.length)break;await o.api().effacer(x);n+=x.length;if(x.length<100)break}message(R.pluriel(n,'fichier')+(n>1?' effacés.':' effacé.'));await charger()},'bouton contour')]:h('p',{class:'doux'},'Rien à nettoyer.')));
   for(const [i,j] of R.jauges(s).sort((a,b)=>b.pc-a.pc).entries())l.querySelectorAll('.jauge')[i].style.setProperty('--pc',j.pc);
  }
  p.el.append(entete('Santé de Tawfeex'),l);p.rafraichir=()=>charger();ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
}
