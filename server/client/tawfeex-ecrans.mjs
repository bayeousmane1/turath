// Tawfeex, la suite des écrans : le Marché et ses annonces, écrire et publier, les profils, l'activité, la recherche, « Moi » et l'équipe.
// tawfeex.mjs fournit la navigation, les gestes et les morceaux communs, rassemblés dans « t ».
import * as F from './tawfeex-fichiers.mjs';

export function poserEcrans(t){
 const {o,h,R,A,m,cartes,lire,moi,bt,img,icone,texte,motif,cadre,sceau,qui,sous,choix,dire,recevoir,recues,page,ouvrir,retour,pouvoir,garder,boutonSuivre,ecrire,
  plusDe,etat,cliche,vue,album,agrandir,voixLigne,champ,rienIci,panne,discussion}=t,{message}=o;
 const entete=(titre,...fin)=>h('div',{class:'tete simple'},bt(icone('retour'),retour,'rond',{'aria-label':'Retour'}),h('h1',{},titre),fin);
 const nombre=x=>{const n=Number(String(x??'').replace(/\D/g,''));return n>0?n:null};
 // Une case à remplir a son étiquette ; un choix parmi plusieurs est un groupe, pour qu'un doigt posé sur le titre ne coche rien.
 const libelle=(nom,el,aide)=>{const champ=el.matches('input,textarea,.avec-unite');return h(champ?'label':'div',{class:'libelle',role:champ?null:'group','aria-label':champ?null:nom},h('span',{},nom),el,aide?h('small',{},aide):null)};
 const pastille=(ico,label,fn,ici=false,attrs={})=>bt([ico?icone(ico):null,label],fn,'puce'+(ici?' choisi':''),attrs);
 // Un choix parmi plusieurs, en pastilles. poser(valeur) à chaque toucher.
 function rangee(nom,valeurs,choisi,poser,cls=''){
  const el=h('div',{class:'rangee '+cls,role:'radiogroup','aria-label':nom});
  const peindre=()=>el.replaceChildren(...valeurs.map(([v,label,ico])=>pastille(ico,label,()=>{choisi=v;poser(v);peindre()},v===choisi,{role:'radio','aria-checked':String(v===choisi)})));
  peindre();el.choisir=v=>{choisi=v;peindre()};return el;
 }
 const interrupteur=(titre,aide,oui,fn)=>{
  const i=h('input',{type:'checkbox',role:'switch',checked:oui});
  i.addEventListener('change',async()=>{i.disabled=true;try{await fn(i.checked)}catch(x){i.checked=!i.checked;message(dire(x))}finally{i.disabled=false}});
  return h('label',{class:'ligne-choix'},h('span',{},h('strong',{},titre),aide?h('small',{},aide):null),i,h('i',{class:'levier','aria-hidden':'true'}));
 };

 // ---- Mon compte, côté serveur ---- La règle de publication, la marge, mes compteurs.
 let compte=null;
 const chargerMoi=async()=>compte=await lire('moi');
 t.oublierMoi=()=>{compte=null;enCours=null;tenus.clear();comparer.clear()};
 const marge=net=>Math.floor((net*(compte?.bp||0)*2+10000)/20000),total=net=>net+marge(net);
 const directe=px=>compte?.policy==='instant'||compte?.policy==='notes'&&!px;
 // Le prix du vendeur retrouvé d'après le prix affiché, quand la règle de marge n'a pas changé depuis.
 function net(px){let n=Math.floor(px/(1+(compte?.bp||0)/10000));for(n=Math.max(0,n-2);n<=px;n++){const v=total(n);if(v===px)return n;if(v>px)return null}return null}
 const pour=bp=>String(bp/100).replace('.',',')+' %';

 // ---- Une liste qui s'allonge ---- charger(suite) rend {l,suite} ; « zone » reçoit les éléments.
 const enListe=el=>({vider:()=>el.replaceChildren(),ajouter:l=>el.append(...l),montrer:x=>el.replaceChildren(x)});
 function allonger(p,zone,pied,charger,vide){
  let suite=null,vol=0,charge=false;
  const oeil=new IntersectionObserver(l=>{if(l.some(x=>x.isIntersecting))void prendre(false)},{root:p.el,rootMargin:'900px'});
  const tourne=()=>h('span',{class:'tourne','aria-hidden':'true'},img(A.marque('#c1932c')));
  async function prendre(debut){
   if(!debut&&(charge||suite===null))return;
   const id=debut?++vol:vol;charge=true;if(debut&&!p.plein)pied.replaceChildren(tourne());
   try{
    const r=await charger(debut?null:suite);if(id!==vol)return;
    if(debut)zone.vider();zone.ajouter(r.l);p.plein=true;suite=r.suite??null;pied.replaceChildren(...(suite===null?[]:[tourne()]));
    if(debut&&!r.l.length){if(suite===null&&vide)zone.montrer(vide())}
   }catch(x){if(id!==vol)return;if(debut){zone.montrer(panne(x,()=>prendre(true)));pied.replaceChildren()}else pied.replaceChildren(h('p',{},dire(x)),bt('Réessayer',()=>{charge=false;return prendre(false)},'puce'));return}
   finally{if(id===vol)charge=false}
   oeil.unobserve(pied);oeil.observe(pied);
  }
  return ()=>prendre(true);
 }
 // La mosaïque : chaque tuile va dans la colonne la plus courte. Deux colonnes sur un téléphone, trois ou quatre sur une tablette.
 function mosaique(p){
  const boite=h('div',{class:'mosaique'}),el=h('div',{},boite);let cols=[],tout=[],n=0;
  const nb=()=>{const w=p.el.clientWidth||innerWidth;return w<600?2:w<900?3:4};
  const poser=l=>{for(const x of l){const c=cols.reduce((a,b)=>b.haut<a.haut-.01?b:a);c.append(x);c.haut+=x.ratio||1}};
  const refaire=()=>{n=nb();cols=Array.from({length:n},()=>{const d=h('div',{});d.haut=0;return d});boite.replaceChildren(...cols);poser(tout)};
  new ResizeObserver(()=>{if(p.el.clientWidth&&nb()!==n)refaire()}).observe(boite);refaire();
  return {el,vider(){tout=[];el.replaceChildren(boite);refaire()},ajouter(l){tout.push(...l);poser(l)},montrer(x){tout=[];el.replaceChildren(x)}};
 }

 // ---- Les vignettes ----
 const rayonDe=c=>R.RAYONS[c.r]||R.RAYONS.divers;
 function coeurDe(c){
  const b=bt('',()=>garder(c),'rond verre garde-tuile');b.maj=()=>{b.replaceChildren(icone('garder',c.gm?'plein':''));b.setAttribute('aria-pressed',String(!!c.gm));b.setAttribute('aria-label',c.gm?'Ne plus garder':'Garder')};b.maj();return b;
 }
 // Une tuile : une annonce avec son prix, ou une publication dans la page d'un membre.
 function tuile(c){
  const f=(c.m||[]).find(x=>x.t!=='v'),voix=(c.m||[]).find(x=>x.t==='v'),ton=R.encre(c),annonce=c.k==='a',dit=R.uni(c.t,c.x),long=R.nu(dit).length;
  const ratio=f?Math.max(.8,Math.min(1.36,(f.h||4)/(f.w||4))):annonce?1:voix?1.12:long<50?.92:long<110?1.12:1.34,coeur=annonce&&c.a!==moi()?coeurDe(c):null;
  const el=h('article',{class:'tuile'+(f?'':' aplat')+(annonce?' vente':''),'data-post':c.id,'data-auteur':c.a,'data-ton':ton});
  el.append(...[f?cliche(vue(f)):annonce?img(A.gravure(ton,rayonDe(c)[1]),'gravure'):motif(R.decor(c)),
   !f&&voix?h('span',{class:'onde'},img(A.ondeRonde(voix.o,'#ffe9ad'),'fond'),img(A.embleme(c.a,c.nom),'em')):null,
   annonce&&(c.st===undefined||c.st===0)?h('span',{class:'badge fini'},'Épuisé'):annonce&&c.e&&c.e!=='use'?h('span',{class:'badge'},R.ETATS[c.e]):c.k==='q'?h('span',{class:'badge'},'Question'):null,
   h('span',{class:'dit-tuile'},annonce?h('strong',{class:'prix'},R.prix(c)):null,dit?texte('b','',annonce?c.t:dit):voix?h('b',{},'Une voix de '+R.duree(voix.s)):null,
    annonce?c.v?h('span',{class:'ou'},icone('lieu'),h('span',{},c.v)):null:h('small',{},[c.n?R.pluriel(c.n,c.k==='q'?'réponse':'commentaire'):'',R.depuis(c.le)].filter(Boolean).join(' · '))),
   bt('',()=>annonce?t.annonce(c.id):discussion(c.id),'lien',{'aria-label':(annonce?R.prix(c)+', ':'')+(R.nu(annonce?c.t:dit)||'Voix')+(annonce&&c.v?', '+c.v:'')}),coeur].filter(Boolean));
  el.ratio=ratio;el.style.setProperty('--ratio',ratio);el.maj=()=>coeur?.maj();return el;
 }
 t.offre=c=>{
  const f=(c.m||[]).find(x=>x.t!=='v');
  return bt([h('span',{class:'vue'},f?cliche(vue(f)):img(A.gravure(R.encre(c),rayonDe(c)[1]),'gravure')),h('b',{},R.prix(c)),h('span',{class:'nom',dir:'auto'},R.nu(c.t))],()=>t.annonce(c.id),'offre',{'data-post':c.id,'data-auteur':c.a,'aria-label':R.nu(c.t)+', '+R.prix(c)});
 };
 // Une ligne : dans la recherche, mes publications, mes enregistrements.
 function ligne(c,fin){
  const f=(c.m||[]).find(x=>x.t!=='v'),voix=(c.m||[]).some(x=>x.t==='v'),ton=R.encre(c),dit=c.k==='a'?c.t:R.uni(c.t,c.x);
  const el=h('article',{class:'ligne-post','data-post':c.id,'data-auteur':c.a});
  el.append(...[h('span',{class:'vignette aplat','data-ton':ton},f?cliche(vue(f)):img(A.gravure(ton,c.k==='a'?rayonDe(c)[1]:c.k==='q'?'question':voix?'micro':'plume'),'gravure')),
   h('div',{},c.k==='a'?h('strong',{class:'px'},R.prix(c)):null,texte('b','',dit||'Une voix'),h('small',{},[c.a===moi()?'':c.nom,c.k==='q'?R.pluriel(c.n||0,'réponse'):c.n?R.pluriel(c.n,'commentaire'):'',R.depuis(c.le)].filter(Boolean).join(' · ')),etat(c)),
   bt('',()=>c.k==='a'?t.annonce(c.id):discussion(c.id),'lien',{'aria-label':R.nu(dit)||'Voix'}),fin].filter(Boolean));
  return el;
 }

 // ---- Le Marché ----
 const comparer=new Set();
 function choisirVille(actuelle,fn){
  const i=h('input',{type:'text',maxlength:100,value:actuelle||'',placeholder:'Une ville, un quartier','aria-label':'Ville',autocomplete:'address-level2'});
  const prendre=v=>{o.closeSheets();fn(v.trim())};
  o.sheet('Où ?',o.form([i,h('div',{class:'rangee large'},pastille('monde','Partout',()=>prendre(''),!actuelle),R.VILLES.map(v=>pastille('',v,()=>prendre(v),v===actuelle)))],'Choisir',()=>prendre(i.value)),'tw-feuille');
 }
 t.pageMarche=()=>{
  const p=page('marche','Le Marché'),el=p.el,vide0={q:'',r:'',e:'',min:null,max:null,dn:false,tout:false,tri:''},f={...vide0,v:m.reglages().ville};
  const q=h('input',{type:'search',maxlength:100,placeholder:'Livre, chapelet, parfum…','aria-label':'Chercher dans le Marché',enterkeyhint:'search'});
  const ville=bt('',()=>choisirVille(f.v,v=>{f.v=v;m.regler({ville:v});peindre();recharger()}),'verre ville'),rayons=h('div',{class:'glisse rayons',role:'tablist','aria-label':'Rayons'}),filtres=h('div',{class:'glisse filtres'}),mos=mosaique(p),pied=h('div',{class:'pied-fil'});
  let minuterie;const taper=()=>{clearTimeout(minuterie);const v=q.value.trim();if(v===f.q)return;f.q=v;peindre();void recharger()};
  q.addEventListener('input',()=>{clearTimeout(minuterie);minuterie=setTimeout(taper,450)});q.addEventListener('search',taper);
  const cherche=h('form',{class:'cherche',role:'search'},icone('recherche'),q);cherche.addEventListener('submit',e=>{e.preventDefault();q.blur();taper()});
  const poses=()=>[f.e,f.min,f.max,f.dn,f.tout,f.tri].filter(Boolean).length;
  const changer=x=>{Object.assign(f,x);peindre();return recharger()};
  function peindre(){
   ville.replaceChildren(icone('lieu'),h('span',{},f.v||'Partout'));ville.setAttribute('aria-label','Lieu : '+(f.v||'partout')+'. Changer');
   const x=rayons.scrollLeft,arc=(r,nom,ico,ton)=>bt([img(A.arche(ton,ico,f.r===r),'ar'),h('span',{},nom)],()=>changer({r}),f.r===r?'theme choisi':'theme',{role:'tab','aria-selected':String(f.r===r)});
   rayons.replaceChildren(arc('','Tout','tout','emeraude'),...Object.entries(R.RAYONS).map(([r,[nom,ico,ton]])=>arc(r,nom,ico,ton)));rayons.scrollLeft=x;
   filtres.replaceChildren(...[pastille('reglages','Filtrer'+(poses()?' · '+poses():''),filtrer,poses()>0),pastille('don','À donner',()=>changer({dn:!f.dn,min:null,max:null}),f.dn,{'aria-pressed':String(f.dn)}),pastille('','Neuf',()=>changer({e:f.e==='neuf'?'':'neuf'}),f.e==='neuf',{'aria-pressed':String(f.e==='neuf')}),
    pastille('','Moins de '+R.nombre(5000)+' F',()=>changer({max:f.max===5000?null:5000,dn:false}),f.max===5000,{'aria-pressed':String(f.max===5000)}),pastille('','Prix croissant',()=>changer({tri:f.tri==='prix'?'':'prix'}),f.tri==='prix',{'aria-pressed':String(f.tri==='prix')}),
    f.q&&moi()?pastille('cloche','Créer une alerte',()=>t.alerte('books',f.q,'')):null,comparer.size?pastille('comparer','Comparer · '+comparer.size,()=>t.comparer(),true):null].filter(Boolean));
  }
  function filtrer(){
   const g={...f},min=h('input',{inputmode:'numeric',value:f.min||'',placeholder:'0 F','aria-label':'Prix minimum'}),max=h('input',{inputmode:'numeric',value:f.max||'',placeholder:'Sans limite','aria-label':'Prix maximum'});
   o.sheet('Filtrer',o.form([libelle('Trier',rangee('Trier',[['','Récents'],['prix','Prix croissant'],['prix-haut','Prix décroissant']],g.tri,v=>g.tri=v,'large')),libelle('État',rangee('État',[['','Tous'],...Object.entries(R.ETATS)],g.e,v=>g.e=v,'large')),
    h('div',{class:'cote'},libelle('Prix minimum',min),libelle('Prix maximum',max)),interrupteur('À donner seulement','',g.dn,v=>{g.dn=v}),interrupteur('Montrer aussi ce qui est épuisé','',g.tout,v=>{g.tout=v}),
    bt('Tout effacer',()=>{o.closeSheets();q.value='';return changer(vide0)},'puce')],'Voir les annonces',()=>{o.closeSheets();return changer({...g,min:nombre(min.value),max:nombre(max.value)})}),'tw-feuille');
  }
  const vide=()=>f.q||f.r||f.v||poses()?rienIci('marche','Rien ici pour l’instant',f.v?'Essaie « Partout », ou un autre rayon.':'Essaie un autre mot, ou un autre rayon.',bt('Tout voir',()=>{q.value='';return changer({...vide0,v:''})},'bouton or'),f.q&&moi()?bt('Créer une alerte',()=>t.alerte('books',f.q,''),'bouton contour'):null)
   :rienIci('marche','Le Marché ouvre','Un livre, un chapelet, une tenue : le premier article peut être le tien.',bt('Vendre un article',()=>t.publier({k:'a'}),'bouton or'));
  const recharger=allonger(p,mos,pied,async de=>{const v=await lire('marche',{...f,n:24,de:de||0});return {l:recues(v.posts).map(tuile),suite:v.suite}},vide);
  p.peindre=peindre;p.revenir=peindre;p.rafraichir=()=>recharger();p.choisir=changer;
  el.append(h('div',{class:'etal aplat','data-ton':'ocre'},motif('etoiles'),h('div',{class:'tete'},h('h1',{},'Marché'),ville,bt([icone('plus'),'Vendre'],()=>t.publier({k:'a'}),'bouton or petit')),cherche,rayons),filtres,mos.el,pied);
  t.tirer(el,()=>recharger());void recharger();return p;
 };
 // Comparer jusqu'à trois annonces, du prix le plus bas au plus haut.
 t.comparer=()=>{
  const zone=h('div',{class:'compare'});
  const peindre=()=>{
   const l=[...comparer].map(id=>cartes.get(id)).filter(Boolean).sort((a,b)=>(a.px||0)-(b.px||0));
   zone.replaceChildren(...(l.length?l.map((c,i)=>h('article',{class:'feuille'},h('div',{class:'cote'},h('strong',{class:'px'},R.prix(c)),i&&c.px>l[0].px?h('span',{class:'doux'},'+ '+R.nombre(c.px-l[0].px)+' F'):null,bt(icone('fermer'),()=>{comparer.delete(c.id);peindre();t.visible()?.peindre?.()},'rien plus',{'aria-label':'Retirer de la comparaison'})),texte('b','',c.t),
    h('p',{class:'doux'},[c.nom,c.v,c.e?R.ETATS[c.e]:'',c.st?R.pluriel(c.st,'exemplaire'):'Épuisé'].filter(Boolean).join(' · ')),bt('Voir l’annonce',()=>{o.closeSheets();return t.annonce(c.id)},'puce'))):[h('p',{class:'doux'},'Ajoute deux ou trois annonces depuis leur menu « Comparer ».')]));
  };
  peindre();o.sheet('Comparer',[zone],'tw-feuille');
 };
 t.ajouterComparer=c=>{if(comparer.has(c.id)){comparer.delete(c.id);message('Retiré de la comparaison.');return}if(comparer.size>=3){message('Trois annonces au plus.');return}comparer.add(c.id);if(comparer.size>1)t.comparer();else message('Choisis une autre annonce à comparer.')};
 t.compare=id=>comparer.has(id);

 // ---- Une annonce ----
 t.annonce=(id,{repondre=false}={})=>{
  const p=page('annonce','Annonce');p.post=id;let c=cartes.get(id),v=null;
  const grande=h('div',{class:'grande'}),fiche=h('div',{class:'fiche'}),quai=h('div',{class:'quai'}),rep=t.quaiReponse(()=>c,r=>{fil.ajouter(r);basculer(false)},()=>basculer(false)),fil=t.filReponses(id,()=>c,()=>rep);
  const basculer=oui=>{quai.hidden=oui;rep.el.hidden=!oui;if(oui)rep.ouvrir()};rep.el.hidden=true;fil.viser=()=>basculer(true);
  p.el.append(grande,fiche,quai,rep.el);p.fermer=()=>rep.annuler();
  const seul=()=>c.a===moi(),reste=()=>c.st>0;
  function peindre(){
   const images=(c.m||[]).filter(f=>f.t!=='v'),coeur=seul()?null:coeurDe(c),e=R.ETATS[c.e];
   grande.dataset.ton=R.encre(c);grande.dataset.post=id;grande.maj=()=>coeur?.maj();grande.classList.toggle('sans',!images.length);
   grande.replaceChildren(...[images.length?album(c,{grand:true}):h('div',{class:'grave aplat'},img(A.gravure(R.encre(c),rayonDe(c)[1]))),h('div',{class:'haut'},bt(icone('retour'),retour,'rond verre',{'aria-label':'Retour'}),h('span',{}),o.partager?bt(icone('partager'),()=>o.partager(c),'rond verre',{'aria-label':'Partager'}):null,coeur,bt(icone('points'),()=>t.menu(c),'rond verre',{'aria-label':'Options de l’annonce'})),
    h('div',{class:'dit'},texte('h1','',c.t),h('p',{class:'prix'},R.prix(c),c.px?h('small',{},' '+R.euros(c.px)):null))].filter(Boolean));
   grande.querySelector('.album')?.addEventListener('click',x=>{const k=x.target.closest('.case');if(k)agrandir(c,[...k.parentNode.children].filter(y=>y.matches('.case')).indexOf(k))});
   const s=v?.vendeur,parole=(c.m||[]).find(f=>f.t==='v');
   fiche.replaceChildren(...[etat(c)?h('div',{class:'marges'},etat(c)):null,
    seul()&&c.et==='offer'?h('p',{class:'prudence'},icone('etiquette'),h('span',{},'L’équipe propose d’afficher '+R.prix(c)+(c.pr?', dont '+R.francs(c.pr)+' pour toi':'')+'. Rien n’est en ligne sans ton accord.')):null,
    h('div',{class:'faits'},e?h('div',{},h('b',{},e),h('small',{},'état')):h('div',{},h('b',{},rayonDe(c)[0]),h('small',{},'rayon')),h('div',{},h('b',{dir:'auto'},c.v||'À préciser'),h('small',{},'lieu')),h('div',{},h('b',{},reste()?String(c.st):'Épuisé'),h('small',{},reste()?(c.st>1?'disponibles':'disponible'):'pour l’instant'))),
    c.x?texte('p','corps',c.x):null,parole?h('div',{class:'marges'},voixLigne(parole,'Écouter le vendeur')):null,c.am&&!c.m?bt([icone('photo'),'Voir les photos'],(x,b)=>t.anciennes(c,b),'puce marges'):null,
    h('div',{class:'vendeur'},bt(img(A.embleme(c.a,c.nom),'em'),()=>t.profil(c.a),'rien',{'aria-label':'Page de '+c.nom,tabindex:'-1'}),bt([h('b',{},h('span',{dir:'auto'},c.nom),c.sv?sceau():null),h('small',{},s?s.annonces>1?R.pluriel(s.annonces,'annonce')+' en vente':'Publiée '+(/^\d/.test(R.depuis(c.le))?'il y a ':'')+R.depuis(c.le):'…')],()=>t.profil(c.a,'etal'),'rien nom'),
     s?.n?bt([icone('etoile','plein'),String(s.note).replace('.',','),h('small',{},'('+s.n+')')],()=>o.avis(c.a,c.nom),'note',{'aria-label':'Note '+s.note+' sur 5, '+R.pluriel(s.n,'avis','avis')}):seul()?null:boutonSuivre(c.a,c.nom,c.sm,'puce')),
    seul()||!reste()?null:h('div',{},h('h2',{},'Écris-lui tout de suite'),h('div',{class:'glisse amorces'},R.AMORCES(c).map(x=>pastille('',x,()=>ecrire(c.a,c,x))))),
    h('p',{class:'prudence'},icone('bouclier'),h('span',{},'Paie seulement quand tu as l’article en main. Tawfeex n’encaisse rien et ne demande jamais d’argent.')),
    h('div',{class:'titre-ligne'},h('h2',{},'Questions'+(c.n?' · '+R.compte(c.n):'')),bt([icone('plus'),'Poser une question'],()=>basculer(true),'puce')),fil.el,
    v?.proches?.length?h('div',{},h('h2',{},'Dans le même rayon'),h('div',{class:'glisse offres'},recues(v.proches).map(t.offre))):null,v?t.autour(id):null].filter(Boolean));
   const com=v?.ma_commande;
   quai.replaceChildren(...(seul()?[bt([icone('modifier'),'Modifier'],()=>t.modifier(c),'bouton contour'),c.et==='offer'?bt('Accepter ce prix',async()=>{await o.api().market('publish',{id,total:c.px});message('Ton annonce est en ligne.');await charger()},'bouton or'):bt(c.st?'Exemplaires : '+c.st:'Remettre en vente',()=>t.exemplaires(c),'bouton or')]
    :[bt([icone('messages'),'Écrire'],()=>ecrire(c.a,c),'bouton contour'),com?bt(R.SITUATIONS[com.et]||'Ma réservation',()=>t.reservations(),'bouton or'):reste()?bt(c.dn?'Demander':'Réserver',reserver,'bouton or'):h('span',{class:'bouton fini'},'Épuisé')]));
  }
  async function reserver(){
   if(!await pouvoir('Connecte-toi pour réserver cet article.',{post:id,action:'reserver'}))return;
   o.sheet(c.dn?'Demander cet article ?':'Réserver cet article ?',[h('div',{class:'resume'},texte('b','',c.t),h('strong',{class:'px'},R.prix(c))),h('p',{},'Un exemplaire est mis de côté. '+R.prenom(c.nom)+' accepte, puis vous convenez de la remise par message. Rien n’est payé en ligne.'),
    bt(c.dn?'Envoyer ma demande':'Confirmer la réservation',async()=>{await lire('reserver',{id,total:c.px||0});o.closeSheets();message('Demande envoyée à '+R.prenom(c.nom)+'. Sa réponse arrivera dans ton Activité.');await charger()},'bouton or')],'tw-feuille');
  }
  async function charger(){
   v=await lire('un',{id});
   if(v.absent){cartes.delete(id);grande.replaceChildren();quai.remove();rep.el.remove();fiche.replaceChildren(entete('Annonce'),rienIci(v.membres?'cadenas':'marche',v.membres?'Entre membres':'Cette annonce n’est plus là',v.membres?'Connecte-toi pour la voir.':'Elle a été retirée.',v.membres?bt('Entrer',()=>o.demander({post:id}),'bouton or'):bt('Voir le Marché',()=>t.aller('marche'),'bouton or')));return}
   c=recevoir(v.post);m.voir(id);fil.poser(v);peindre();rep.peindre();
  }
  if(c){peindre()}else grande.append(h('div',{class:'grave aplat attente','data-ton':'ocre'}));
  p.rafraichir=()=>charger();p.reserver=reserver;
  charger().then(()=>{if(repondre)basculer(true)}).catch(x=>fiche.replaceChildren(panne(x,()=>charger())));
  return ouvrir(p);
 };
 t.exemplaires=c=>{
  let n=c.st||1;const vu=h('strong',{},String(n)),poser=d=>{n=Math.max(0,Math.min(1000,n+d));vu.textContent=String(n)};
  o.sheet('Combien d’exemplaires ?',[h('div',{class:'compteur'},bt('−',()=>poser(-1),'rond',{'aria-label':'Un de moins'}),vu,bt('+',()=>poser(1),'rond',{'aria-label':'Un de plus'})),h('p',{class:'doux'},'À zéro, l’annonce reste en ligne et s’affiche comme épuisée.'),
   bt('Enregistrer',async()=>{await lire('modifier',{id:c.id,st:n});c.st=n||undefined;o.closeSheets();message(n?'Annonce à jour.':'Annonce marquée épuisée.');await t.visible()?.rafraichir?.()},'bouton or')],'tw-feuille');
 };

 // ---- Répondre ---- Le quai du bas : écrire, dicter, joindre, citer sa source ; ou réagir à une réponse.
 const tenus=new Map(); // ce qu'on écrivait, par publication, tant que l'application reste ouverte
 const TYPES='image/jpeg,image/png,image/webp,video/mp4,video/webm',IMAGES='image/jpeg,image/png,image/webp';
 function vignettes(pieces,max,change){
  const el=h('div',{class:'pieces'});let avant=0;
  el.peindre=()=>{el.replaceChildren(...pieces.map((p,i)=>h('div',{class:'piece'+(p.t==='v'?' voix':'')},p.t==='v'?voixLigne({...(p.depot||{}),...p,p:p.depot?.p},'Écouter ta voix'):h('img',{src:p.url,alt:'Pièce '+(i+1)}),p.t==='f'?icone('lecture','plein'):null,
   bt(icone('fermer'),()=>{pieces.splice(i,1);F.oublier(p);el.peindre();change()},'rond verre oter',{'aria-label':'Retirer la pièce '+(i+1)}),i&&p.t!=='v'&&max>3?bt('En premier',()=>{pieces.unshift(...pieces.splice(i,1));el.peindre();change()},'verre devant'):null)));
   if(pieces.length>avant)el.scrollLeft=el.scrollWidth;avant=pieces.length};
  el.peindre();return el;
 }
 async function joindre(fichiers,pieces,max){
  for(const f of fichiers){
   if(pieces.length>=max){message(max+' pièces au plus.');break}
   const video=f.type.startsWith('video/');
   if(video&&pieces.some(p=>p.t==='f')){message('Une seule vidéo par publication.');continue}
   pieces.push(await (video?F.film(f):F.photo(f)));
  }
 }
 // Le magnétophone : l'onde qui vit, le temps qui passe ; annuler ou garder.
 async function enregistrer(zone,fini){
  if(!F.microPossible())throw Error('Le micro n’est pas disponible ici.');
  t.taire();const N=32,niveaux=Array(N).fill(0),barres=Array.from({length:N},()=>h('i',{})),temps=h('b',{},'0:00');let r=null,clos=false;
  const fin=v=>{if(clos)return;clos=true;el.remove();fini(v)};
  const el=h('div',{class:'magneto',role:'group','aria-label':'Enregistrement en cours'},bt(icone('corbeille'),()=>{r.annuler();fin(null)},'rond',{'aria-label':'Jeter la voix'}),h('span',{class:'point'}),temps,h('span',{class:'vive','aria-hidden':'true'},barres),bt([icone('coche'),'Garder'],()=>r.arreter(),'bouton or petit'));
  r=await F.dicter({battement(n,s){niveaux.push(n);niveaux.shift();barres.forEach((b,i)=>b.style.setProperty('--n',niveaux[i].toFixed(2)));temps.textContent=R.duree(s)+(s>F.DUREE-15?' / '+R.duree(F.DUREE):'')},
   fini(v){if(!v&&!clos)message('Rien entendu. Parle un peu plus longtemps.');fin(v)}});
  zone.append(el);return {annuler(){if(!clos){r.annuler();fin(null)}}};
 }
 t.quaiReponse=(carte,fini,quitte=()=>{})=>{
  let cible=null,rec=null,envoi=false;const pieces=[],cle=()=>carte()?.id;
  const z=champ({maxlength:1000,placeholder:'Ta réponse…','aria-label':'Ta réponse',enterkeyhint:'enter'}),source=h('input',{type:'text',maxlength:360,placeholder:'Ouvrage, page ou lien de ta source','aria-label':'Ta source',hidden:true}),vues=vignettes(pieces,3,()=>peindre()),viseur=h('div',{class:'viseur',hidden:true}),zone=h('div',{class:'zone-voix'});
  const fichier=h('input',{type:'file',multiple:true,accept:IMAGES,hidden:true,tabindex:'-1','aria-hidden':'true'});
  fichier.addEventListener('change',async()=>{const l=[...fichier.files];fichier.value='';try{el.classList.add('occupe');await joindre(l,pieces,3)}catch(x){message(dire(x))}finally{el.classList.remove('occupe');vues.peindre();peindre()}});
  const outils=h('div',{class:'outils-rep'},bt([icone('photo'),'Photo'],()=>fichier.click(),'rien'),bt([icone('source'),'Source'],()=>{source.hidden=!source.hidden;if(!source.hidden)source.focus()},'rien'));
  const micro=bt(icone('micro'),dicter,'rond or micro',{'aria-label':'Répondre avec ta voix'}),part=bt(icone('partager'),envoyer,'rond or micro',{'aria-label':'Envoyer'});
  const el=h('div',{class:'quai repondre'},viseur,vues,source,h('div',{class:'rang'},z,micro,part),outils,zone,fichier);
  const pret=()=>z.value.trim().length>1||pieces.length>0;
  function peindre(){
   const c=carte(),q=c?.k==='q',v=!!cible,a=pret(),actif=el.classList.contains('ouvert');
   z.maxLength=v?1000:3000;z.placeholder=v?'Réagis à '+R.prenom(cible.nom)+'…':q?'Ta réponse…':c?.k==='a'?'Ta question au vendeur…':'Ton commentaire…';z.setAttribute('aria-label',z.placeholder.replace('…',''));
   viseur.hidden=!v;if(v)viseur.replaceChildren(icone('repondre'),h('span',{},'Tu réagis à '+cible.nom),bt(icone('fermer'),()=>{cible=null;peindre()},'rien plus',{'aria-label':'Ne plus réagir à cette réponse'}));
   outils.hidden=!actif||v;micro.hidden=a||v||!F.microPossible()||!!rec;part.hidden=!a&&!v&&F.microPossible()||!!rec;part.disabled=!a;if(v)source.hidden=true;
  }
  const retenir=()=>{const k=cle();if(!k)return;if(pret()||source.value)tenus.set(k,{x:z.value,c:source.value,pieces:[...pieces]});else tenus.delete(k)};
  z.addEventListener('input',()=>{peindre();retenir()});source.addEventListener('input',retenir);
  z.addEventListener('focus',async()=>{el.classList.add('ouvert');peindre();if(!moi()||!o.membre()){z.blur();el.classList.remove('ouvert');peindre();await pouvoir('Connecte-toi pour répondre. C’est gratuit.',{post:cle(),action:'repondre'}).catch(()=>{})}});
  async function dicter(){
   if(!await pouvoir('Connecte-toi pour répondre avec ta voix.',{post:cle(),action:'repondre'}))return;
   el.classList.add('ouvert','dicte');
   try{rec=await enregistrer(zone,v=>{rec=null;el.classList.remove('dicte');if(v){for(const x of pieces.filter(y=>y.t==='v'))pieces.splice(pieces.indexOf(x),1);pieces.push(v)}vues.peindre();peindre();retenir()});peindre()}
   catch(x){el.classList.remove('dicte');throw x}
  }
  async function envoyer(){
   if(envoi||!pret())return;if(!await pouvoir('Connecte-toi pour répondre.',{post:cle(),action:'repondre'},true))return;
   envoi=true;el.classList.add('occupe');
   try{
    if(cible){const r=await lire('repliquer',{id:cible.id,x:z.value.trim()});cible.echanger({...r,nom:r.nom||o.profil()?.display_name||''});cible=null;message('Réaction publiée.')}
    else{const ms=await F.deposer(o.api(),pieces),r=await lire('repondre',{id:cle(),x:z.value.trim(),c:source.value.trim(),...(ms.length?{m:ms}:{})});for(const x of pieces)F.oublier(x);pieces.length=0;source.value='';source.hidden=true;fini(r);message('Réponse publiée.')}
    z.value='';z.ajuster();z.blur();tenus.delete(cle());el.classList.remove('ouvert');vues.peindre();
   }finally{envoi=false;el.classList.remove('occupe');peindre()}
  }
  const quai={el,peindre(){const g=tenus.get(cle());if(g&&!pret()){z.value=g.x;source.value=g.c;source.hidden=!g.c;pieces.push(...g.pieces);vues.peindre();requestAnimationFrame(z.ajuster)}peindre()},
   ouvrir(){el.classList.add('ouvert');peindre();if(moi())z.focus()},viser(r){cible=r;el.classList.add('ouvert');peindre();z.focus()},
   // Le retour du téléphone referme d'abord ce qui est ouvert ici.
   annuler(){if(rec){rec.annuler();return false}if(cible){cible=null;peindre();return false}if(!el.hidden&&el.classList.contains('ouvert')){z.blur();el.classList.remove('ouvert');peindre();quitte();return false}return true},quitter(){rec?.annuler()}};
  peindre();return quai;
 };

 // ---- Écrire et publier ---- On écrit sur la page elle-même, telle qu'elle paraîtra. Le brouillon reste sur l'appareil.
 let enCours=null;
 const neuf=()=>({k:'',texte:'',titre:'',detail:'',s:'',r:'',e:'',v:m.reglages().ville,px:'',dn:false,st:1,ton:'emeraude',decor:'etoiles',f:0,pieces:[]});
 t.publier=async(x={})=>{
  if(!enCours||x.edit){
   const g=x.edit?null:m.brouillon(moi())||m.brouillon('');
   const b=x.edit?x.b:{...neuf(),...(g?.b||{}),pieces:[]};if(!x.edit)enCours=b;return composer(b,x);
  }
  return composer(enCours,x);
 };
 t.modifier=async c=>{
  const v=await lire('un',{id:c.id});if(v.absent)throw Error('Cette publication n’est plus là.');c=recevoir(v.post);await chargerMoi();
  const prix=c.px?net(c.px):null;
  return t.publier({edit:c,b:{...neuf(),k:c.k,texte:R.uni(c.t,c.x),titre:c.t||'',detail:c.x||'',s:c.s||'',v:c.v||'',r:c.r||'divers',e:c.e||'',px:c.px?String(prix??c.px):'',dn:!!c.dn,st:c.st||1,f:c.f||0,ton:R.encre(c),decor:R.decor(c),pieces:(c.m||[]).map(d=>({t:d.t,s:d.s,o:d.o,url:o.api().adresse(d.t==='f'?d.a:d.p),depot:d,depuis:true}))}});
 };
 function composer(b,x){
  t.oterPages('publier');const edit=x.edit||null,p=page('publier',edit?'Modifier':'Écrire'),el=p.el;if(x.k)b.k=x.k;if(x.s)b.s=x.s;
  let panneau='',rec=null,envoi=false,proches=[],vol=0;const px0=b.px;
  const genre=()=>b.k||(R.question(b.texte)?'q':'p'),annonce=()=>genre()==='a',aFond=()=>genre()==='p'&&!b.pieces.length;
  const ton=()=>genre()==='p'?b.f?R.ENCRES[(b.f-1)%8]:R.encre({k:'p',s:b.s,id:'x'}):R.encre({k:genre(),s:b.s,r:b.r,id:'x'}),decor=()=>genre()==='p'?b.f?R.DECORS[Math.floor((b.f-1)/8)]:'etoiles':'rosace';
  // Le texte se lit doré pendant qu'on l'écrit : un miroir dessine, la zone de saisie garde le curseur.
  const miroir=h('div',{class:'miroir','aria-hidden':'true'}),z=h('textarea',{class:'saisie',dir:'auto',maxlength:3000,placeholder:'Pose une question, partage une page…','aria-label':'Ton texte'});z.value=b.texte;
  const feuille=h('div',{class:'brouillon aplat'},h('span',{class:'motif'}),h('span',{class:'coins'}),h('div',{class:'encrier'},miroir,z));
  const vues=vignettes(b.pieces,6,()=>{retenir();peindre()}),vues2=vignettes(b.pieces,6,()=>{retenir();peindre()}),conseil=h('p',{class:'conseil','aria-live':'polite'}),voisines=h('div',{class:'voisines'}),fonds=h('div',{class:'glisse fonds',hidden:true}),zone=h('div',{class:'zone-voix'}),avance=h('i',{class:'avance','aria-hidden':'true'}),gardee=h('span',{class:'gardee','aria-live':'polite'}),loi=h('p',{class:'loi'});
  const fichier=h('input',{type:'file',multiple:true,accept:TYPES,hidden:true,tabindex:'-1','aria-hidden':'true'});
  fichier.addEventListener('change',async()=>{const l=[...fichier.files];fichier.value='';if(!l.length)return;el.classList.add('occupe');try{await joindre(l,b.pieces,6)}catch(e){message(dire(e))}finally{el.classList.remove('occupe');retenir();peindre()}});
  // L'annonce a ses propres cases.
  const titre=h('input',{type:'text',maxlength:140,dir:'auto',value:b.titre,placeholder:'Que vends-tu ?','aria-label':'Titre de l’annonce'}),px=h('input',{type:'text',inputmode:'numeric',maxlength:13,value:b.px?R.nombre(b.px):'',placeholder:'5 000','aria-label':'Ton prix en francs CFA'}),lieu=h('input',{type:'text',maxlength:100,dir:'auto',value:b.v,placeholder:'Dakar, Touba, livraison…','aria-label':'Lieu de remise',list:'tw-villes'}),detail=champ({rows:3,maxlength:3000,placeholder:'Édition, taille, état, remise…','aria-label':'Description'}),calcul=h('small',{class:'calcul','aria-live':'polite'}),stock=h('strong',{},String(b.st));detail.value=b.detail;
  const rayons=rangee('Rayon',Object.entries(R.RAYONS).map(([k,[nom,ico]])=>[k,nom,ico]),b.r,v=>{b.r=v;retenir();peindre()},'glisse'),etats=rangee('État',Object.entries(R.ETATS),b.e,v=>{b.e=v;retenir()},'large'),don=interrupteur('À donner','Gratuit, sans contrepartie.',b.dn,v=>{b.dn=v;retenir();peindre()}),pas=d=>{b.st=Math.max(1,Math.min(1000,b.st+d));stock.textContent=String(b.st);retenir()};
  const ligneEtat=libelle('État',etats),lignePrix=h('div',{},libelle('Ton prix',h('span',{class:'avec-unite'},px,'F CFA')),calcul);
  const cases=h('div',{class:'cases'},bt([icone('photo'),h('strong',{},'Ajoute des photos'),h('small',{},'La première fait la couverture. Six au plus.')],()=>fichier.click(),'ajout'),vues2,libelle('Titre',titre),h('div',{class:'libelle'},h('span',{},'Rayon'),rayons),ligneEtat,don,lignePrix,h('div',{class:'libelle cote'},h('span',{},'Exemplaires'),h('div',{class:'compteur petit'},bt('−',()=>pas(-1),'rond',{'aria-label':'Un de moins'}),stock,bt('+',()=>pas(1),'rond',{'aria-label':'Un de plus'}))),libelle('Lieu ou remise',lieu),libelle('Description',detail),h('datalist',{id:'tw-villes'},R.VILLES.map(v=>h('option',{value:v}))));
  titre.addEventListener('input',()=>{b.titre=titre.value;retenir();peindreBarre()});detail.addEventListener('input',()=>{b.detail=detail.value;retenir()});lieu.addEventListener('input',()=>{b.v=lieu.value;retenir()});
  px.addEventListener('input',()=>{b.px=String(nombre(px.value)||'');px.value=b.px?R.nombre(b.px):'';retenir();peindrePrix();peindreBarre()});
  const sortes=h('div',{class:'sortes',role:'radiogroup','aria-label':'Que publies-tu ?',hidden:!!edit}),sujet=bt('',()=>t.choisirSujet(b.s,s=>{b.s=s;retenir();peindre()}),'puce'),outils=h('nav',{class:'barre outils','aria-label':'Outils'});
  const corps=h('div',{class:'corps-publier'},feuille,cases,conseil,voisines,h('div',{class:'ligne-sujet'},sujet,bt([icone('oeil'),'Aperçu'],apercu,'puce')),loi);
  el.append(...[avance,h('div',{class:'tete simple'},bt(icone('fermer'),retour,'rond',{'aria-label':'Fermer'}),h('h1',{},edit?'Modifier':'Écrire'),gardee,edit?null:bt('Effacer',()=>effacer(),'rien effacer')),sortes,corps,fonds,zone,outils,fichier].filter(Boolean));
  let minuterie;
  function retenir(){if(edit)return;clearTimeout(minuterie);gardee.textContent='';minuterie=setTimeout(ecrireBrouillon,500)}
  function ecrireBrouillon(){clearTimeout(minuterie);if(edit)return;const {pieces,...reste}=b,plein=b.texte.trim()||b.titre.trim()||b.detail.trim()||b.px;m.garder(moi(),plein?{texte:b.texte||b.titre||b.detail||b.px,b:reste}:null);gardee.textContent=plein||pieces.length?'Gardé':''}
  function effacer(){
   o.sheet('Tout effacer ?',[h('p',{},'Le texte et les pièces jointes disparaissent.'),bt('Effacer',()=>{o.closeSheets();for(const y of b.pieces)F.oublier(y);const k=b.k;Object.assign(b,neuf(),{k,pieces:b.pieces});b.pieces.length=0;m.garder(moi(),null);z.value=titre.value=px.value=detail.value='';lieu.value=b.v;stock.textContent='1';rayons.choisir('');etats.choisir('');don.querySelector('input').checked=false;peindre();gardee.textContent=''},'bouton danger')],'tw-feuille');
  }
  function peindreTexte(){
   const n=R.taille(b.texte);feuille.className='brouillon aplat t'+Math.max(2,n);
   miroir.replaceChildren(...R.dores(b.texte).flatMap(y=>y.or?[h('i',{class:'etoile'},'*'),h('span',{class:'dore'},y.v),h('i',{class:'etoile'},'*')]:[y.v]),'\u200b');
  }
  function peindrePrix(){
   const n=nombre(b.px)||0;calcul.replaceChildren(...(b.dn||!n?[]:[R.euros(n),compte?.bp?' · affiché '+R.francs(total(n))+', marge de TURÂTH de '+pour(compte.bp)+' incluse':''].filter(Boolean)));
  }
  function peindre(){
   const k=genre(),a=k==='a';
   if(!edit)sortes.replaceChildren(...[['p','plume','Partage'],['q','question','Question'],['a','marche','Annonce']].map(([v,ico,nom])=>bt([icone(ico),nom],()=>changerGenre(v),v===k?'choisi':'',{role:'radio','aria-checked':String(v===k)})));
   feuille.hidden=a;cases.hidden=!a;feuille.dataset.ton=ton();
   const mo=feuille.querySelector('.motif'),co=feuille.querySelector('.coins');mo.className='motif '+({rosace:'m12',cadre:'m10'}[decor()]||'');co.replaceChildren(...(decor()==='cadre'?[cadre()]:[]));
   z.placeholder=k==='q'?'Ta question…':b.k==='p'?'Ta page…':'Pose une question, partage une page…';peindreTexte();
   if(!vues.isConnected)feuille.append(vues);vues.peindre();vues2.peindre();
   conseil.textContent=!edit&&!b.k&&k==='q'&&b.texte.trim()?'Ta phrase est une question : elle ira dans les Questions.':k==='q'&&b.pieces.length===0&&b.texte.length>140?'Le début devient le titre, la suite se lit en dessous.':'';
   sujet.replaceChildren(icone(b.s&&R.SUJETS[b.s]?R.SUJETS[b.s][0]:'livre'),b.s||'Choisir un sujet');sujet.hidden=a;
   ligneEtat.hidden=['cours','services'].includes(b.r);lignePrix.hidden=b.dn;peindrePrix();
   loi.textContent='En publiant, tu confirmes que ce contenu est à toi, ou que tu as le droit de le partager. '+(compte&&!compte.ouvert?'Visible par les membres.':'Visible par tous, même sans compte.')+(compte&&!edit&&!directe(a&&!b.dn?1:0)?' L’équipe le relit avant de le mettre en ligne.':'');
   if(!aFond()&&panneau==='fond')panneau='';fonds.hidden=panneau!=='fond';if(!fonds.hidden)peindreFonds();voisines.hidden=k!=='q';peindreBarre();
  }
  function changerGenre(v){
   if(v==='a'&&!annonce()&&b.texte.trim()&&!b.titre){const y=R.partager(b.texte);b.titre=titre.value=y.t;b.detail=detail.value=y.x}
   if(v!=='a'&&annonce()&&!b.texte.trim()){b.texte=z.value=R.uni(b.titre,b.detail)}
   b.k=v;retenir();peindre();(v==='a'?titre:z).focus();requestAnimationFrame(detail.ajuster);
  }
  function peindreFonds(){
   const x=fonds.scrollLeft;
   fonds.replaceChildren(...R.ENCRES.map(c=>bt([img(A.arche(c,'plume',c===ton()),'ar'),h('span',{},{emeraude:'Émeraude',nuit:'Nuit',bordeaux:'Bordeaux',ocre:'Ocre',violet:'Violet',canard:'Canard',corail:'Corail',ivoire:'Ivoire'}[c])],()=>{b.f=R.fond(c,decor());retenir();peindre()},c===ton()?'theme choisi':'theme',{'aria-pressed':String(c===ton())})),
    h('span',{class:'trait-v'}),...R.DECORS.map(d=>pastille('',{etoiles:'Étoiles',rosace:'Rosace',cadre:'Cadre'}[d],()=>{b.f=R.fond(ton(),d);retenir();peindre()},d===decor(),{'aria-pressed':String(d===decor())})));
   fonds.scrollLeft=x;
  }
  function peindreBarre(){
   const outil=(ico,nom,fn,ici=false,off=false)=>{const y=bt([icone(ico),h('span',{},nom)],fn,ici?'ici':'');y.disabled=off;return y};
   outils.replaceChildren(outil('photo','Photo',()=>fichier.click(),false,b.pieces.length>=6),outil('micro','Voix',dicter,!!rec,!F.microPossible()||b.pieces.length>=6&&!b.pieces.some(y=>y.t==='v')),
    bt([t.bosse(),img(A.bouton(),'astre'),h('span',{},edit?'Enregistrer':'Publier')],envoyer,'publier'+(manque()?' pas-pret':'')),
    ...(annonce()?[outil('lieu','Ville',()=>choisirVille(b.v,v=>{b.v=lieu.value=v;retenir()})),outil('oeil','Aperçu',apercu)]:[outil('dorer','Fond',()=>{panneau=panneau==='fond'?'':'fond';peindre()},panneau==='fond',!aFond()),outil('etoile','Dorer',dorer,false,!b.texte.trim())]));
  }
  function dorer(){
   const r=R.dorer(z.value,z.selectionStart,z.selectionEnd);if(r.texte===z.value){message('Touche un mot, puis « Dorer ».');z.focus();return}
   if(r.texte.length>3000)return;z.value=b.texte=r.texte;z.focus();z.setSelectionRange(r.a,r.b);retenir();peindreTexte();
  }
  async function dicter(){
   if(rec){rec.annuler();return}
   el.classList.add('dicte');
   try{rec=await enregistrer(zone,v=>{rec=null;el.classList.remove('dicte');if(v){for(const y of b.pieces.filter(w=>w.t==='v')){b.pieces.splice(b.pieces.indexOf(y),1);F.oublier(y)}b.pieces.push(v)}retenir();peindre()});peindreBarre()}catch(e){el.classList.remove('dicte');throw e}
  }
  // Ce qui part au serveur, et ce qui manque encore.
  function assembler(){
   const k=genre();
   if(k==='a')return {k,t:b.titre.trim(),x:b.detail.trim(),r:b.r||'divers',e:['cours','services'].includes(b.r)?'':b.e,v:b.v.trim(),dn:b.dn,st:b.st,s:''};
   let {t:t1,x:x1}=R.partager(b.texte);if(k==='q'&&!t1&&x1)t1=x1.slice(0,136).replace(/\s+\S*$/,'').replace(/\*/g,'')+'…';
   return {k,t:t1,x:x1,s:b.s,f:aFond()?b.f:0};
  }
  function manque(){
   const y=assembler();
   if(y.k==='a')return y.t.length<2?'Donne un titre à ton annonce.':!b.r?'Choisis un rayon.':!b.dn&&!nombre(b.px)?'Indique ton prix, ou choisis « À donner ».':(nombre(b.px)||0)>1e8?'Ce prix est trop élevé.':'';
   if(y.k==='q')return y.t.length<6?'Écris ta question en quelques mots.':'';
   return (y.t+y.x).length<2&&!b.pieces.length?'Écris quelques mots, ou ajoute une photo ou une voix.':'';
  }
  function carte(){
   const y=assembler(),n=nombre(b.px)||0;
   return {id:'apercu',a:moi()||'moi',nom:o.profil()?.display_name||'Toi',k:y.k,t:y.t,x:y.x,s:y.s,r:y.r,e:y.e,v:y.v,dn:y.dn,px:y.dn?0:total(n),st:y.st,f:y.f,le:Date.now()/1000,m:b.pieces.map(w=>({...(w.depot||{}),t:w.t,w:w.w||w.depot?.w,h:w.h||w.depot?.h,s:w.s,o:w.o,c:w.c||w.depot?.c,url:w.url,p:w.depot?.p||w.url}))};
  }
  function apercu(){const e=manque();if(e){message(e);return}const a=t.publication(carte());a.inert=true;o.sheet('Aperçu',[a],'tw-feuille haute apercu')}
  async function envoyer(){
   if(envoi)return;if(rec){message('Garde ou jette d’abord ta voix.');return}
   const e=manque();if(e){message(e);(annonce()?(b.titre.trim().length<2?titre:px):z).focus();return}
   ecrireBrouillon();if(!await pouvoir('Connecte-toi pour publier. Ton texte t’attend ici.',{action:'publier'},true))return;
   envoi=true;el.classList.add('occupe');avance.style.setProperty('--part',.04);
   try{
    if(!compte)await chargerMoi();
    const y=assembler(),n=nombre(b.px)||0,ms=await F.deposer(o.api(),b.pieces,v=>avance.style.setProperty('--part',.05+v*.85));
    let r;
    if(edit){
     const d={id:edit.id,t:y.t,x:y.x,m:ms,...(y.k==='a'?{r:y.r,e:y.e,v:y.v,dn:y.dn,st:y.st}:{s:y.s,f:y.f})};
     if(!ms.length&&!edit.m)delete d.m;
     if(y.k==='a'&&(b.px!==px0||y.dn!==!!edit.dn)){d.px=y.dn?0:n;d.total=y.dn?0:total(n)}
     r=await lire('modifier',d);void o.api().effacer(r.effacer||[]).catch(()=>{});
    }else r=await lire('publier',{...y,...(y.k==='a'?{px:y.dn?0:n,total:y.dn?0:total(n)}:{}),...(ms.length?{m:ms}:{}),droits:true});
    avance.style.setProperty('--part',1);for(const w of b.pieces)F.oublier(w);
    if(!edit){enCours=null;m.garder(moi(),null);clearTimeout(minuterie)}
    compte=null;p.fini=true;t.quitterPage();const fil=t.accueil();if(fil)fil.le=0;
    if(!edit&&r.et!=='published'){message('Bien reçu. L’équipe relit avant de mettre en ligne.');return t.mesPublications()}
    message(edit?'Modifié.':'C’est publié.');cartes.delete(r.id);y.k==='a'?t.annonce(r.id):discussion(r.id);
   }catch(err){if(err?.raison==='prix'||err?.code==='40001')await chargerMoi().then(peindre).catch(()=>{});throw err}
   finally{envoi=false;el.classList.remove('occupe');avance.style.setProperty('--part',0)}
  }
  // Avant de demander : a-t-on déjà répondu à cette question ?
  let attendre;
  function chercherVoisines(){
   clearTimeout(attendre);if(edit||genre()!=='q'||b.texte.trim().length<12){if(proches.length){proches=[];voisines.replaceChildren()}return}
   attendre=setTimeout(async()=>{const id=++vol;try{const l=await lire('semblables',{t:R.nu(R.partager(b.texte).t||b.texte).slice(0,140)});if(id!==vol)return;proches=l;
    voisines.replaceChildren(...(l.length?[h('h2',{},'Déjà demandé ?'),...l.slice(0,3).map(y=>bt([h('span',{dir:'auto'},R.nu(y.t)),h('small',{},y.n?R.pluriel(y.n,'réponse'):'Sans réponse'),icone('droite')],()=>{ecrireBrouillon();return discussion(y.id)},'voisine'))]:[]))}catch{}},700);
  }
  z.addEventListener('input',()=>{const avant=genre();b.texte=z.value;retenir();if(genre()!==avant)peindre();else{peindreTexte();peindreBarre()}chercherVoisines()});
  z.addEventListener('scroll',()=>{z.scrollTop=0});
  p.fermer=()=>{if(rec){rec.annuler();return false}if(panneau){panneau='';peindre();return false}ecrireBrouillon();if(!edit&&(b.texte.trim()||b.titre||b.pieces.length)&&!p.fini)message('Brouillon gardé.');return true};
  p.quitter=()=>{rec?.annuler()};
  if(!edit&&(b.texte||b.titre||b.pieces.length))gardee.textContent='Brouillon repris';
  ouvrir(p);peindre();requestAnimationFrame(detail.ajuster);chercherVoisines();
  if(moi()&&o.membre()&&!compte)chargerMoi().then(peindre).catch(()=>{});
  if(!x.k||x.k!=='a')z.focus({preventScroll:true});
  return p;
 }
 t.choisirSujet=(actuel,fn)=>{
  const prendre=s=>{o.closeSheets();fn(s)};
  o.sheet('Un sujet',[h('div',{class:'grille-arches'},Object.entries(R.SUJETS).map(([s,[ico,ton]])=>bt([img(A.arche(ton,ico,s===actuel),'ar'),h('span',{},s)],()=>prendre(s),s===actuel?'theme choisi':'theme',{'aria-pressed':String(s===actuel)}))),actuel?bt('Sans sujet',()=>prendre(''),'puce'):null],'tw-feuille haute');
 };
 t.mesSujets=fini=>{
  const pris=new Set(m.sujets()),grille=h('div',{class:'grille-arches'});
  const peindre=()=>grille.replaceChildren(...Object.entries(R.SUJETS).filter(([s])=>s!=='Autre').map(([s,[ico,ton]])=>bt([img(A.arche(ton,ico,pris.has(s)),'ar'),h('span',{},s)],()=>{if(pris.has(s))pris.delete(s);else if(pris.size>=12)message('Douze sujets au plus.');else pris.add(s);m.choisir([...pris]);peindre()},pris.has(s)?'theme choisi':'theme',{'aria-pressed':String(pris.has(s))})));
  peindre();const d=o.sheet('Mes sujets',[h('p',{class:'doux'},'Ceux que tu choisis passent en premier dans ton fil. Ce choix reste sur ton appareil.'),grille,bt('C’est bon',()=>o.closeSheets(),'bouton or')],'tw-feuille haute');d.addEventListener('close',()=>fini?.(),{once:true});
 };

 // ---- La page d'un membre ----
 t.profil=(id,onglet='')=>{
  const p=page('profil','Profil'),haut=h('div',{class:'membre aplat','data-ton':R.ENCRES[A.hasard(id)%7]}),onglets=h('div',{class:'onglets',role:'tablist'}),corps=h('div',{class:'corps-profil'});let v=null;
  p.membre=id;p.el.append(haut,onglets,corps);
  function peindre(){
   const n=v.q+v.p,l=[['pub',R.compte(n),n>1?'publications':'publication'],['rep',R.compte(v.rp),v.rp>1?'réponses':'réponse'],['etal',R.compte(v.an),v.an>1?'annonces':'annonce']];
   if(!onglet)onglet=!n&&v.rp?'rep':!n&&v.an?'etal':'pub';
   haut.replaceChildren(...[motif('rosace'),img(A.filigrane(),'astre-trait'),h('div',{class:'barre-haut'},bt(icone('retour'),retour,'rond verre',{'aria-label':'Retour'}),h('span',{}),v.moi?bt(icone('modifier'),()=>o.montrerAncien('profile'),'rond verre',{'aria-label':'Modifier mon profil'}):bt(icone('points'),()=>options(),'rond verre',{'aria-label':'Options'})),
    img(A.embleme(id,v.nom,true),'grand-em'),h('h1',{},h('span',{dir:'auto'},v.nom),v.sv?sceau():null),h('p',{class:'lieu'},v.sv?h('b',{},'Savant vérifié'):null,h('span',{},'Membre depuis '+new Date(v.depuis+'-15').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))),v.bio?h('p',{class:'bio',dir:'auto'},v.bio):null,
    h('p',{class:'chiffres'},...[v.ut?[h('b',{},R.compte(v.ut)),v.ut>1?' personnes aidées':' personne aidée']:null,v.ab?[h('b',{},R.compte(v.ab)),v.ab>1?' abonnés':' abonné']:null,v.nv?bt([icone('etoile','plein'),h('b',{},String(v.note).replace('.',',')),' · '+R.pluriel(v.nv,'avis','avis')],()=>o.avis(id,v.nom),'rien'):null].filter(Boolean).map(y=>h('span',{},y))),
    v.bq?bt('Débloquer',async()=>{await o.api().unblock(id);message('Blocage retiré.');await charger()},'bouton or'):v.moi?h('div',{class:'deux'},bt([icone('plume'),'Écrire'],()=>t.publier(),'bouton or'),bt('Mon espace',()=>t.aller('moi'),'bouton contour')):h('div',{class:'deux'},boutonSuivre(id,v.nom,v.sm,'bouton or'),v.ecrire||!moi()?bt([icone('messages'),'Écrire'],()=>ecrire(id,null),'bouton contour'):null)].filter(Boolean));
   onglets.replaceChildren(...l.map(([k,x,nom])=>bt([h('b',{},x),nom],()=>{if(k!==onglet){onglet=k;peindre();remplir()}},k===onglet?'ici':'',{role:'tab','aria-selected':String(k===onglet)})));
  }
  const options=()=>o.sheet(v.nom,[choix('drapeau','Signaler ce membre',async()=>{if(await pouvoir('Connecte-toi pour signaler.',{membre:id}))t.signaler('membre',id,v.nom)}),v.bq?null:choix('interdit','Bloquer '+R.prenom(v.nom),async()=>{if(await pouvoir('Connecte-toi pour bloquer un membre.',{membre:id}))t.bloquer(id,v.nom,retour)},'','grave')],'tw-feuille');
  function remplir(){
   const pied=h('div',{class:'pied-fil'}),nom=R.prenom(v.nom);p.plein=false;
   if(onglet==='rep'){
    const l=h('div',{class:'lignes'});corps.replaceChildren(l,pied);
    return allonger(p,enListe(l),pied,async de=>{const x=await lire('reponses-de',{id,de:de||0});return {l:x.map(r=>h('article',{class:'feuille reponse-de'},r.ch?h('span',{class:'sur'},'Réponse retenue'):null,h('small',{class:'doux',dir:'auto'},'À : '+R.nu(r.t||'une publication')),r.x?texte('p','',r.x):null,(r.m||[]).some(f=>f.t==='v')?h('p',{class:'en-voix'},icone('micro'),'Une réponse en voix'):null,h('small',{class:'doux'},[r.u?R.pluriel(r.u,'personne')+(r.u>1?' aidées':' aidée'):'',R.depuis(r.le)].filter(Boolean).join(' · ')),bt('',()=>discussion(r.post),'lien',{'aria-label':'Ouvrir la discussion'}))),suite:x.length===20?(de||0)+20:null}},
     ()=>rienIci('repondre',v.moi?'Tes réponses apparaîtront ici':nom+' n’a pas encore répondu',''))();
   }
   const mos=mosaique(p);corps.replaceChildren(mos.el,pied);
   if(onglet==='etal')return allonger(p,mos,pied,async de=>{const x=await lire('marche',{a:id,tout:true,n:20,de:de||0});return {l:recues(x.posts).map(tuile),suite:x.suite}},()=>rienIci('marche',v.moi?'Ton étal est vide':'Rien à vendre pour l’instant','',v.moi?bt('Vendre un article',()=>t.publier({k:'a'}),'bouton or'):null))();
   return allonger(p,mos,pied,async apres=>{const x=await lire('fil',{mode:'auteur',a:id,n:20,...(apres?{apres}:{})});return {l:recues(x.posts).filter(c=>c.k!=='a').map(tuile),suite:x.apres}},()=>rienIci('plume',v.moi?'Ta page est encore blanche':nom+' n’a encore rien publié','',v.moi?bt('Écrire',()=>t.publier(),'bouton or'):null))();
  }
  async function charger(){
   v=await lire('profil',{id});
   if(v.absent){haut.remove();onglets.remove();corps.replaceChildren(...[entete('Profil'),rienIci('personne','Ce profil n’est pas visible',moi()?'Cette personne a fermé son profil ou son compte.':'Connecte-toi pour voir les membres.',moi()?null:bt('Entrer',()=>o.demander({membre:id}),'bouton or'))].filter(Boolean));return}
   peindre();return remplir();
  }
  haut.append(h('div',{class:'grand-em attente-em'}));p.rafraichir=()=>charger();charger().catch(x=>corps.replaceChildren(panne(x,()=>charger())));
  return ouvrir(p);
 };
 const membre=x=>h('article',{class:'ligne-membre','data-auteur':x.id},bt([img(A.embleme(x.id,x.nom),'em'),h('span',{},h('b',{},h('span',{dir:'auto'},x.nom),x.sv?sceau():null),h('small',{dir:'auto'},[x.ut?R.pluriel(x.ut,'personne')+(x.ut>1?' aidées':' aidée'):'',x.bio||''].filter(Boolean).join(' · ')||'Membre'))],()=>t.profil(x.id),'rien'),boutonSuivre(x.id,x.nom,x.sm,'puce'));
 t.annuaire=async()=>{
  if(!await pouvoir('Connecte-toi pour voir les membres.',{action:'annuaire'}))return;
  const p=page('annuaire','Annuaire'),q=h('input',{type:'search',maxlength:100,placeholder:'Un nom, un métier, un savoir','aria-label':'Chercher un membre'}),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});let minuterie;
  let sv=false,lg='';
  const tris=h('div',{class:'glisse sortes-puces',role:'group','aria-label':'Filtrer les membres'}),peindre=()=>tris.replaceChildren(pastille('coche','Savants vérifiés',()=>{sv=!sv;peindre();return recharger()},sv,{'aria-pressed':String(sv)}),...['Français','Wolof','Arabe','Anglais'].map(x=>pastille('',x,()=>{lg=lg===x?'':x;peindre();return recharger()},lg===x,{'aria-pressed':String(lg===x)})));peindre();
  const recharger=allonger(p,enListe(l),pied,async de=>{const x=await lire('membres',{q:q.value.trim(),n:30,de:de||0,...(sv?{sv}:{}),...(lg?{lg}:{})});return {l:x.map(membre),suite:x.length===30?(de||0)+30:null}},()=>q.value.trim()?rienIci('famille','Personne à ce nom','Vérifie l’orthographe. Seuls les membres qui montrent leur profil apparaissent.'):rienIci('famille','Personne pour ce choix','Seuls les membres qui montrent leur profil apparaissent.'));
  q.addEventListener('input',()=>{clearTimeout(minuterie);minuterie=setTimeout(recharger,350)});
  p.el.append(entete('Annuaire'),h('div',{class:'cherche'},icone('recherche'),q),tris,l,pied);p.rafraichir=()=>recharger();ouvrir(p);void recharger();return p;
 };

 // ---- Mes listes ----
 function liste(titre,params,vide,fin){
  const p=page('liste',titre),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  const recharger=allonger(p,enListe(l),pied,async apres=>{const x=await lire('fil',{...params,n:20,...(apres?{apres}:{})});return {l:recues(x.posts).map(c=>ligne(c,fin?.(c))),suite:x.apres}},vide);
  p.el.append(entete(titre),l,pied);p.rafraichir=()=>recharger();t.tirer(p.el,()=>recharger());ouvrir(p);void recharger();return p;
 }
 t.mesPublications=()=>liste('Mes publications',{mode:'miens'},()=>rienIci('plume','Tu n’as encore rien publié','Une question, un partage, un article : lance-toi.',bt('Écrire',()=>t.publier(),'bouton or')),c=>plusDe(c));
 t.gardes=()=>liste('Gardés',{mode:'gardes'},()=>rienIci('garder','Rien de gardé','Touche le signet d’une publication pour la retrouver ici.',bt('Ouvrir le fil',()=>t.aller('fil'),'bouton or')));

 // ---- Les réservations ---- Demande, accord, remise, confirmation : chacun voit l'étape et ce qu'il peut faire.
 const ETAPES=['requested','accepted','delivered','completed'];
 t.reservations=async()=>{
  if(!await pouvoir('Connecte-toi pour voir tes réservations.',{action:'reservations'}))return;
  const p=page('liste','Réservations'),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  function fiche(x){
   const achat=x.buyer===moi(),i=ETAPES.indexOf(x.state),nom=x.display_name;
   const faire=(label,action,texte,cls='bouton or')=>bt(label,()=>o.sheet(label,[h('p',{},texte),bt('Confirmer',async()=>{await o.api().market(action,{id:x.post,order:x.id});o.closeSheets();message('C’est noté. '+R.prenom(nom)+' va le voir.');await recharger()},cls)],'tw-feuille'),cls+' petit');
   return h('article',{class:'feuille reservation'},h('div',{class:'cote'},h('span',{class:'genre'},achat?'Achat':'Vente'),h('strong',{class:'px'},x.net+x.margin?R.francs(x.net+x.margin):'À donner')),bt(texte('b','',x.title),()=>t.annonce(x.post),'rien',{'aria-label':'Voir l’annonce : '+R.nu(x.title)}),h('small',{class:'doux'},(achat?'Chez ':'Pour ')+nom+' · '+R.depuis(Date.parse(x.changed)/1000)),
    x.state==='cancelled'?h('p',{class:'doux'},'Réservation annulée.'):h('ol',{class:'etapes'},['Demandée','Acceptée','Remise','Confirmée'].map((e,n)=>h('li',{class:n<=i?'fait':'','aria-current':n===i?'step':null},e))),
    h('div',{class:'actions'},x.contact?bt([icone('messages'),'Écrire'],()=>o.ecrire(x.peer,null),'puce'):null,!achat&&x.state==='requested'?faire('Accepter','accept','Tu confirmes que cet article est disponible.'):null,!achat&&x.state==='accepted'?faire('Déclarer la remise','deliver',nom+' devra confirmer l’avoir reçu.'):null,
     achat&&x.state==='delivered'?faire('J’ai bien reçu','complete','Confirme seulement si tu as l’article en main.'):null,['requested','accepted'].includes(x.state)?faire('Annuler','cancel','L’exemplaire redevient disponible.','bouton contour'):null,achat&&x.state==='completed'?bt([icone('etoile'),'Donner un avis'],()=>o.donnerAvis(x.id,nom),'puce'):null));
  }
  const recharger=allonger(p,enListe(l),pied,async de=>{const x=await o.api().market('orders',{offset:de||0});return {l:x.map(fiche),suite:x.length===12?(de||0)+12:null}},()=>rienIci('marche','Aucune réservation','Réserve un article au Marché : tu suivras la remise ici.',bt('Voir le Marché',()=>t.aller('marche'),'bouton or')));
  p.el.append(entete('Réservations'),l,pied);p.rafraichir=()=>recharger();t.tirer(p.el,()=>recharger());ouvrir(p);void recharger();return p;
 };

 // ---- L'activité ----
 t.activite=async()=>{
  if(!await pouvoir('Connecte-toi pour voir ton activité.',{action:'activite'}))return;
  const p=page('activite','Activité'),l=h('div',{class:'lignes'});
  const ouvrirAvis=x=>x.o==='commande'?t.reservations():x.o==='suivi'?t.profil(x.a):x.post?x.k==='a'?t.annonce(x.post):discussion(x.post,{repondre:x.o==='demande'}):null;
  function entree(x,vu){
   const a=R.avis(x),nouveau=x.le>vu;
   return h('article',{class:'avis'+(nouveau?' nouveau':'')+(a.or?' dore-avis':'')},h('span',{class:'medaillon'},x.a?img(A.embleme(x.a,x.nom||'·'),'em'):img(A.marque('#c1932c'),'em'),h('span',{class:'coin aplat','data-ton':a.ton},icone(a.icone))),h('div',{},h('p',{},h('b',{dir:'auto'},a.titre),' '+a.texte),x.t?h('small',{class:'doux',dir:'auto'},'« '+R.nu(x.t)+' »'):null,a.plus?h('small',{class:'doux'},a.plus):null,h('small',{class:'doux'},R.depuis(x.le))),bt('',()=>ouvrirAvis(x),'lien',{'aria-label':a.titre+' '+a.texte}));
  }
  async function charger(){
   const [v,news]=await Promise.all([lire('activite'),t.nouvelles()]),vu=v.vu||0,neufs=v.avis.filter(x=>x.le>vu),vieux=v.avis.filter(x=>x.le<=vu);
   const alerte=n=>h('article',{class:'avis nouveau'},h('span',{class:'medaillon'},img(A.arche('ocre','cloche'),'em arche-avis')),h('div',{},h('p',{},h('b',{},o.alertes.nom(n.x))),h('small',{class:'doux'},R.pluriel(n.n,'nouveauté'))),bt('',()=>{o.alertes.vue(n.x);return t.chercher(n.x.query,{k:MODES[n.x.mode],s:n.x.topic})},'lien',{'aria-label':'Voir '+R.pluriel(n.n,'nouveauté')}));
   l.replaceChildren(...[news.length||neufs.length?h('h2',{class:'inter'},'Nouveau'):null,...news.map(alerte),...neufs.map(x=>entree(x,vu)),vieux.length?h('h2',{class:'inter'},neufs.length||news.length?'Plus tôt':'Récemment'):null,...vieux.map(x=>entree(x,vu)),
    v.avis.length||news.length?null:rienIci('cloche','Tout est calme','Les réponses, les réservations et les personnes qui te suivent arriveront ici.',bt('Aider quelqu’un',()=>{void t.aller('fil');t.accueil()?.choisir({mode:'sans-reponse',s:''})},'bouton or'))].filter(Boolean));
   await lire('vu').catch(()=>{});void t.battre();
  }
  p.el.append(entete('Activité',bt(icone('messages'),()=>t.aller('messages'),'rond',{'aria-label':'Messages'})),l);p.rafraichir=()=>charger();t.tirer(p.el,()=>charger());ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 t.attentesLignes=()=>Array.from({length:5},()=>h('div',{class:'ligne-vide','aria-hidden':'true'},h('i',{}),h('span',{},h('i',{}),h('i',{}))));

 // ---- Les alertes de recherche ---- Gardées sur l'appareil : au plus dix, vérifiées en ouvrant l'Activité.
 const MODES={books:'a',feed:'',questions:'q'};
 t.alerte=(mode,q,s)=>o.alertes.ajouter(mode,q,s);
 t.nouvelles=async()=>(await Promise.all(o.alertes.lister().map(async x=>{
  try{
   const depuis=Date.parse(x.seen)/1000,v=x.query?await lire('chercher',{q:x.query,k:MODES[x.mode],n:20}):await lire('fil',{mode:'recents',s:x.topic,k:MODES[x.mode],n:20});
   return {x,n:(v.posts||[]).filter(c=>c.le>depuis&&c.a!==moi()&&(!x.topic||c.s===x.topic)).length};
  }catch{return {x,n:0}}
 }))).filter(r=>r.n);

 // ---- La recherche ----
 t.chercher=(q0='',{k='',s=''}={})=>{
  const p=page('recherche','Rechercher'),q=h('input',{type:'search',maxlength:100,value:q0,placeholder:'Un mot, un livre, un nom','aria-label':'Rechercher dans Tawfeex',enterkeyhint:'search'}),sortes=h('div',{class:'glisse filtres'}),gens=h('div',{class:'glisse gens'}),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'}),accueil=h('div',{class:'depart'});let minuterie;
  const recharger=allonger(p,enListe(l),pied,async de=>{
   const mot=q.value.trim();if(!mot&&!s){gens.replaceChildren();return {l:[],suite:null}}
   if(!mot){const v=await lire('fil',{mode:'recents',s,k,n:20,...(de?{apres:de}:{})});gens.replaceChildren();return {l:recues(v.posts).map(c=>ligne(c)),suite:v.apres}}
   const v=await lire('chercher',{q:mot,k,n:20,de:de||0});if(!de)gens.replaceChildren(...(k?[]:(v.membres||[]).map(x=>bt([img(A.embleme(x.id,x.nom),'em'),h('b',{dir:'auto'},x.nom),x.sv?sceau():null],()=>t.profil(x.id),'personne'))));
   return {l:recues(v.posts).map(c=>ligne(c)),suite:v.suite};
  },()=>q.value.trim()||s?rienIci('recherche','Rien pour « '+(q.value.trim()||s)+' »','Essaie un autre mot, ou pose la question : quelqu’un sait peut-être.',bt('Poser la question',()=>t.publier({k:'q'}),'bouton or')):h('span',{}));
  function peindre(){
   const mot=q.value.trim(),plein=!!(mot||s);accueil.hidden=plein;sortes.hidden=!plein;pied.hidden=!plein;
   sortes.replaceChildren(...[...[['','Tout'],['q','Questions'],['p','Partages'],['a','Annonces']].map(([v,nom])=>pastille('',nom,()=>{k=v;peindre();return recharger()},v===k,{'aria-pressed':String(v===k)})),s?pastille('fermer',s,()=>{s='';peindre();return recharger()},true,{'aria-label':'Retirer le sujet '+s}):null,moi()&&k!=='p'?pastille('cloche','Créer une alerte',()=>t.alerte({a:'books',q:'questions'}[k]||'feed',mot,s)):null].filter(Boolean));
   if(!plein){
    const r=m.recherches();
    accueil.replaceChildren(...[r.length?h('div',{},h('div',{class:'titre-ligne'},h('h2',{},'Récemment'),bt('Effacer',()=>{m.oublier();peindre()},'rien effacer')),h('div',{class:'rangee large'},r.map(x=>pastille('horloge',x,()=>{q.value=x;return lancer()})))):null,h('h2',{},'Explorer un sujet'),h('div',{class:'grille-arches'},Object.entries(R.SUJETS).filter(([x])=>x!=='Autre').map(([x,[ico,ton]])=>bt([img(A.arche(ton,ico),'ar'),h('span',{},x)],()=>{s=x;peindre();return recharger()},'theme'))),bt([icone('famille'),'Voir l’annuaire des membres'],()=>t.annuaire(),'puce large')].filter(Boolean));
   }
  }
  const lancer=()=>{clearTimeout(minuterie);const mot=q.value.trim();if(mot.length>1)m.chercher(mot);peindre();return recharger()};
  q.addEventListener('input',()=>{clearTimeout(minuterie);peindre();minuterie=setTimeout(()=>void recharger(),400)});
  const f=h('form',{class:'cherche',role:'search'},icone('recherche'),q);f.addEventListener('submit',e=>{e.preventDefault();q.blur();void lancer()});
  p.el.append(h('div',{class:'tete simple'},bt(icone('retour'),retour,'rond',{'aria-label':'Retour'}),f),sortes,gens,accueil,l,pied);p.quitter=()=>{if(q.value.trim().length>1)m.chercher(q.value)};
  peindre();ouvrir(p);if(q0||s)void recharger();else q.focus({preventScroll:true});return p;
 };

 // ---- Moi ----
 t.pageMoi=()=>{
  const p=page('moi','Moi'),el=p.el;
  const carre=(ico,ton,nom,n,fn,vif)=>bt([img(A.arche(ton,ico),'ar'),h('strong',{},nom),n?h('span',{class:vif?'pastille':'nb'},R.compte(n)):null],fn,'carre',{'aria-label':nom+(n?', '+n:'')});
  const rang=(ico,nom,fn,aide='',cls='',n=0)=>bt([icone(ico),h('span',{},h('strong',{},nom),aide?h('small',{},aide):null),n?h('span',{class:'pastille'},R.compte(n)):null,icone('droite')],fn,'rang-moi '+cls,{'aria-label':nom});
  const segment=(nom,valeurs,actuel,poser)=>h('div',{class:'ligne-choix segment'},h('strong',{},nom),rangee(nom,valeurs,actuel,poser,'segments'));
  function reglages(){
   const r=m.reglages();
   return h('section',{class:'bloc'},h('h2',{},'Lecture'),segment('Apparence',[['auto','Auto'],['clair','Jour'],['nuit','Nuit']],r.theme,v=>{m.regler({theme:v});t.habiller()}),segment('Taille du texte',[0,1,2,3].map(n=>[n,h('span',{class:'a'+n,'aria-label':['Normale','Grande','Très grande','La plus grande'][n]},'A')]),r.texte,v=>{m.regler({texte:v});t.habiller()}),
    interrupteur('Économiser mes données','Les photos se chargent quand tu les touches.',r.eco,v=>{m.regler({eco:v});t.habiller()}),rang('etoile','Mes sujets',()=>t.mesSujets(()=>{t.accueil()?.peindre();if(t.accueil())t.accueil().le=0}),m.sujets().join(', ')||'Choisis ce qui passe en premier dans ton fil'),rang('lieu','Ma ville',()=>choisirVille(r.ville,v=>{m.regler({ville:v});peindre()}),r.ville||'Pour le Marché'));
  }
  function peindre(){
   const uid=moi(),pr=o.profil(),x=compte;
   if(!uid){
    el.replaceChildren(h('div',{class:'membre aplat accueil-moi','data-ton':'emeraude'},motif('rosace'),img(A.filigrane(),'astre-trait'),img(A.astre('emeraude'),'grand-em'),h('h1',{},'Bienvenue'),h('p',{},'Lis librement. Un compte sert à répondre, publier, vendre et écrire en privé.'),h('div',{class:'deux'},bt('Entrer',()=>o.demander({action:'moi'},'Un compte, un nom, et c’est parti.'),'bouton or'))),h('div',{class:'corps-moi'},reglages(),o.maison?rang('retour','Revenir à TURÂTH',o.maison):null));return;
   }
   el.replaceChildren(h('div',{class:'membre aplat moi-haut','data-ton':R.ENCRES[A.hasard(uid)%7]},motif('rosace'),img(A.filigrane(),'astre-trait'),img(A.embleme(uid,pr?.display_name||'✦',true),'grand-em'),h('h1',{},h('span',{dir:'auto'},pr?.display_name||'Choisis ton nom')),
     x?h('p',{class:'chiffres'},h('span',{},h('b',{},R.compte(x.publiees)),x.publiees>1?' publications':' publication'),h('span',{},h('b',{},R.compte(x.abonnes)),x.abonnes>1?' abonnés':' abonné'),h('span',{},h('b',{},R.compte(x.suivis)),x.suivis>1?' suivis':' suivi')):null,h('div',{class:'deux'},bt('Voir ma page',()=>pr?t.profil(uid):pouvoir('',{action:'moi'},true),'bouton or'),bt([icone('modifier'),'Mon profil'],()=>o.montrerAncien('profile'),'bouton contour'))),
    h('div',{class:'corps-moi'},h('div',{class:'carres'},carre('plume','emeraude','Publications',x?.attente,()=>t.mesPublications(),true),carre('garder','bordeaux','Gardés',x?.gardees,()=>t.gardes()),carre('marche','ocre','Réservations',x?.commandes,()=>t.reservations(),true),carre('cloche','nuit','Activité',0,()=>t.activite())),
     h('section',{class:'bloc'},h('h2',{},'Découvrir'),rang('famille','Annuaire des membres',()=>t.annuaire()),rang('livre','Annonces de savants',()=>o.montrerAncien('discover'),'Cours, traduction, recherche'),rang('cloche','Mes alertes',()=>o.alertes.menu(),o.alertes.lister().length?R.pluriel(o.alertes.lister().length,'alerte')+' sur cet appareil':'Un livre ou une question à guetter')),reglages(),
     h('section',{class:'bloc'},h('h2',{},'Qui peut me lire'),x?interrupteur('Lecture sans compte','Tes publications et tes réponses se lisent par tous. Sinon, seulement entre membres.',x.ouvert,async v=>{await lire('ouvrir',{oui:v});x.ouvert=v;message(v?'Lisible par tous.':'Réservé aux membres.')}):null),
     o.staff()?h('section',{class:'bloc equipe'},h('h2',{},'Équipe'),rang('drapeau','À relire',()=>o.equipe(t.relire),'Ce que les membres ont signalé'),o.gerant()?rang('coche','À valider',()=>o.equipe(t.valider,true),'Publications en attente'):null,o.gerant()?rang('etiquette','Règles et marge',()=>o.equipe(t.regler,true),x?{instant:'Publication immédiate',notes:'Annonces relues avant',review:'Tout est relu avant'}[x.policy]+' · marge '+pour(x.bp):''):null,o.gerant()?rang('sante','Santé de Tawfeex',()=>o.equipe(t.sante,true),'Place, trafic, et quand il faudra payer'):null,rang('bouclier','Console d’administration',()=>o.montrerAncien('admin'),'Membres, invitations, wirds')):null,
     h('section',{class:'bloc'},h('h2',{},'Compte'),x?h('p',{class:'doux place'},'Tes photos et voix : '+R.octets(x.octets)+' sur '+R.octets(x.octets_max)):null,rang('cadenas','Compte et données',()=>o.montrerAncien('donnees'),'Règles, suppression du compte'),o.maison?rang('retour','Revenir à TURÂTH',o.maison):null,rang('quitter','Se déconnecter',o.partir,'','grave'))));
  }
  const charger=async()=>{peindre();if(moi()&&o.membre()){await chargerMoi();peindre()}};
  p.rafraichir=()=>charger();p.revenir=()=>{void charger().catch(()=>{})};t.tirer(el,()=>charger());return p;
 };

 // ---- L'équipe ----
 // Ce que les membres ont signalé : le texte, les motifs, garder ou masquer. L'auteur est toujours averti de la décision.
 t.relire=()=>{
  const p=page('liste','À relire'),l=h('div',{class:'lignes'});
  function fiche(quoi,x){
   const c=quoi==='post'?x:null,decider=garder=>async()=>{await lire('trancher',{quoi,id:x.id,garder,...(garder?{}:{motif:motifs.value.trim()||x.motifs[0]||'Contraire aux règles de Tawfeex'})});el.remove();message(garder?'Gardé en ligne.':'Masqué. L’auteur verra le motif.');if(!l.querySelector('article'))await charger()};
   const motifs=h('input',{type:'text',maxlength:300,placeholder:'Motif lu par l’auteur',value:'','aria-label':'Motif lu par l’auteur'}),susp=x.susp||x.et==='paused';
   const el=h('article',{class:'feuille relire'},h('div',{class:'cote'},h('span',{class:'genre'},{post:'Publication',reponse:'Réponse',replique:'Réaction'}[quoi]),susp?h('span',{class:'genre fini'},'Déjà masquée'):null,h('span',{class:'doux'},R.pluriel(x.n,'signalement'))),bt([img(A.embleme(x.a,x.nom),'em'),h('b',{dir:'auto'},x.nom)],()=>t.profil(x.a),'rien auteur'),x.t?texte('h3','',x.t):null,x.x?texte('p','',x.x):null,(x.m||[]).length?h('div',{class:'petites'},x.m.map(f=>f.t==='v'?voixLigne(f):cliche(vue(f)))):null,
    h('ul',{class:'motifs-lus'},x.motifs.map(y=>h('li',{},y))),motifs,h('div',{class:'actions'},bt('Garder',decider(true),'bouton contour petit'),bt('Masquer',decider(false),'bouton danger petit'),bt('Ouvrir',()=>c?.et==='paused'?message('Elle est masquée : personne ne la voit.'):discussion(c?x.id:x.post),'puce')));
   return el;
  }
  async function charger(){
   const v=await lire('a-relire'),f=[...v.posts.map(x=>fiche('post',x)),...v.reponses.map(x=>fiche('reponse',x)),...v.repliques.map(x=>fiche('replique',x))];
   l.replaceChildren(...(f.length?f:[rienIci('bouclier','Rien à relire','Personne n’a signalé de contenu.')]));
  }
  p.el.append(entete('À relire'),l);p.rafraichir=()=>charger();ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 // Quand la règle demande une relecture avant la mise en ligne : valider, proposer un prix, ou refuser.
 t.valider=()=>{
  const p=page('liste','À valider'),l=h('div',{class:'lignes'}),pied=h('div',{class:'pied-fil'});
  function fiche(x){
   const mg=h('input',{type:'text',inputmode:'numeric',maxlength:12,value:String(marge(x.net||0)),'aria-label':'Marge de TURÂTH en francs CFA'}),motif0=h('input',{type:'text',maxlength:300,placeholder:'Motif du refus','aria-label':'Motif du refus'}),final=h('small',{class:'calcul'}),n=()=>nombre(mg.value)||0,calc=()=>{final.textContent='Prix affiché : '+R.francs(x.net+n())};mg.addEventListener('input',calc);calc();
   const fini=(action,d)=>async()=>{await o.api().market(action,{id:x.id,...d()});el.remove();message(action==='approve'?'Validé.':'Refusé.');if(!l.querySelector('article'))await recharger()};
   const el=h('article',{class:'feuille relire'},h('div',{class:'cote'},h('span',{class:'genre'},x.net?'Annonce':'Publication'),x.net?h('strong',{class:'px'},R.francs(x.net)):null),bt([img(A.embleme(x.author,x.display_name),'em'),h('b',{dir:'auto'},x.display_name)],()=>t.profil(x.author),'rien auteur'),texte('h3','',x.title),texte('p','',x.body),x.net?h('div',{},libelle('Marge de TURÂTH, en francs',mg),final):null,motif0,
    x.author===moi()?h('p',{class:'doux'},'C’est la tienne : un autre responsable doit la valider.'):h('div',{class:'actions'},bt(x.net?'Proposer ce prix':'Mettre en ligne',fini('approve',()=>({margin:x.net?n():0})),'bouton or petit'),bt('Refuser',async()=>{if(motif0.value.trim().length<2)throw Error('Écris le motif du refus.');await fini('reject',()=>({reason:motif0.value.trim()}))()},'bouton danger petit')));
   return el;
  }
  const recharger=allonger(p,enListe(l),pied,async de=>{if(!compte)await chargerMoi();const x=await o.api().market('feed',{mode:'review',offset:de||0});return {l:x.map(fiche),suite:x.length===12?(de||0)+12:null}},()=>rienIci('coche','Rien à valider',compte?.policy==='instant'?'La règle actuelle met tout en ligne aussitôt.':'Tout est à jour.'));
  p.el.append(entete('À valider'),l,pied);p.rafraichir=()=>recharger();ouvrir(p);void recharger();return p;
 };
 t.regler=()=>{
  const p=page('liste','Règles et marge'),l=h('div',{class:'corps-moi'});
  async function charger(){
   await chargerMoi();const bilan=await o.api().market('ledger').catch(()=>null),g={policy:compte.policy},taux=h('input',{type:'text',inputmode:'decimal',maxlength:6,value:String(compte.bp/100).replace('.',','),'aria-label':'Marge en pourcentage'}),ex=h('small',{class:'calcul'});
   const bp=()=>{const n=Number(taux.value.replace(',','.'));return n>=0&&n<=100?Math.round(n*100):NaN},calc=()=>{const b=bp();ex.textContent=Number.isNaN(b)?'Entre 0 et 100.':'Un article à '+R.francs(5000)+' s’affichera à '+R.francs(5000+Math.round(5000*b/10000))+'.'};taux.addEventListener('input',calc);calc();
   l.replaceChildren(h('section',{class:'bloc'},h('h2',{},'Mise en ligne'),rangee('Mise en ligne',[['instant','Tout de suite'],['notes','Annonces relues avant'],['review','Tout relu avant']],g.policy,v=>g.policy=v,'large'),h('p',{class:'doux'},'« Tout de suite » garde le fil vivant : les membres signalent ce qui ne va pas, et l’équipe tranche ensuite.')),
    h('section',{class:'bloc'},h('h2',{},'Marge sur les ventes'),libelle('Marge, en %',taux),ex,h('p',{class:'doux'},'Les annonces déjà en ligne gardent leur prix.'),bt('Enregistrer',async()=>{const b=bp();if(Number.isNaN(b))throw Error('La marge va de 0 à 100 %.');await o.api().forum('configure',{policy:g.policy,basis_points:b});await chargerMoi();message('Règles enregistrées.')},'bouton or')),
    bilan?h('section',{class:'bloc'},h('h2',{},'Remises confirmées'),h('p',{},R.pluriel(bilan.count,'article')+' · '+R.francs(bilan.net)+' pour les vendeurs · '+R.francs(bilan.margin)+' de marge'),h('p',{class:'doux'},'Montants déclarés par les membres : Tawfeex n’encaisse rien.')):null);
  }
  p.el.append(entete('Règles et marge'),l);ouvrir(p);charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
 // La santé : ce que la formule gratuite permet encore, et le moment où il faudra payer.
 t.sante=()=>{
  const p=page('liste','Santé de Tawfeex'),l=h('div',{class:'corps-moi'});
  async function charger(){
   const s=await lire('sante'),q=R.quandPayer(s),nb=(n,nom,sem)=>h('div',{},h('b',{},R.compte(n)),h('small',{},nom),sem===undefined?null:h('small',{class:'doux'},'+ '+R.compte(sem)+' en 7 jours'));
   l.replaceChildren(h('section',{class:'verdict '+q.etat},icone(q.etat==='calme'?'coche':'sante'),h('div',{},h('strong',{},q.titre),h('p',{},q.texte))),h('section',{class:'bloc'},h('h2',{},'La communauté'),h('div',{class:'faits quatre'},nb(s.comptes,'comptes',s.comptes_7j),nb(s.actifs_30j,'actifs ce mois-ci'),nb(s.publications,'publications',s.publications_7j),nb(s.reponses,'réponses',s.reponses_7j))),
    h('section',{class:'bloc'},h('h2',{},'Ce qui se remplit'),R.jauges(s).sort((a,b)=>b.pc-a.pc).map(j=>h('div',{class:'jauge '+j.etat},h('span',{},h('strong',{},j.nom),h('small',{},j.texte)),h('i',{'aria-hidden':'true'}),h('b',{},j.pc+' %')))),
    h('section',{class:'bloc'},h('h2',{},'Fichiers'),h('p',{},R.pluriel(s.fichiers.n,'fichier')+' · '+R.octets(s.fichiers.octets)),s.orphelins?[h('p',{class:'doux'},R.pluriel(s.orphelins,'fichier')+(s.orphelins>1?' ne servent':' ne sert')+' plus à rien : envois interrompus ou publications retirées.'),bt('Faire de la place',async()=>{let n=0;for(let i=0;i<10;i++){const x=await lire('orphelins');if(!x.length)break;await o.api().effacer(x);n+=x.length;if(x.length<100)break}message(R.pluriel(n,'fichier')+(n>1?' effacés.':' effacé.'));await charger()},'bouton contour')]:h('p',{class:'doux'},'Rien à nettoyer.')));
   for(const [i,j] of R.jauges(s).sort((a,b)=>b.pc-a.pc).entries())l.querySelectorAll('.jauge')[i].style.setProperty('--pc',j.pc);
  }
  p.el.append(entete('Santé de Tawfeex'),l);p.rafraichir=()=>charger();ouvrir(p);l.append(...t.attentesLignes());charger().catch(x=>l.replaceChildren(panne(x,()=>charger())));return p;
 };
}
