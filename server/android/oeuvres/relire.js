/* Relire les vers d'une œuvre, avant de l'enregistrer ou bien après : ceux qui laissent un doute d'abord, puis tous les autres.
   Un vers se corrige dans une feuille, où l'on touche les mots au lieu de les retaper. Rien n'est gardé ici : l'écran qui montre l'œuvre décide. */
function OeuvresRelire({signe,bouton,dialogue,clore,dire,val}){
 const T=OeuvresTexte,PAGE=20,PEU=6,CINQ=5,CHAMPS=['Première moitié','Seconde moitié','Phonétique','Français','Wolof'],AUTRES=['ensemble','titre'];
 /* hote : {numero : celui de l'étape, porte(vers) : ce qui partirait avec lui, change() : l'œuvre vient de changer ;
    ou, pour un seul vers gardé aussitôt, neuf() : l'œuvre telle qu'elle est gardée, seul(o, redit) : la garder, redit étant le rang du vers dont celui-ci n'est qu'une reprise} */
 let o=null,hote={},vu=[];      // vu : le vers de la feuille, tel qu'il est gardé
 const maj=s=>s?s[0].toUpperCase()+s.slice(1):'';
 // Le vers est sous les yeux : on n'en répète pas les mots, et l'on dit quoi toucher.
 const raison=([,s,sorte])=>sorte==='coupe'&&/étoile/.test(s)?'Où finit la première moitié ? Touche le vers pour la montrer.':maj(s).replace(/ : « .*» et « .*»$/s,'.');
 const douteux=x=>{const m=new Map();for(const r of x.relire)if(!AUTRES.includes(r[2]))m.set(r[0],[...m.get(r[0])||[],raison(r)]);return [...m].sort((a,b)=>a[0]-b[0])};
 const titresDouteux=x=>x.parties.flatMap(([i,t],k)=>x.relire.some(r=>r[2]==='titre'&&r[0]===i)?[[i,t,k]]:[]);
 const reste=x=>douteux(x).length+titresDouteux(x).length;
 /* Ce qui vaut du texte entier. Des vers restés d'une pièce : tant qu'il y en a, leur nombre du moment, et le geste d'ici plutôt qu'une étoile. */
 const ENTIERS=/^\d+ vers restent d’une pièce[^.]*\. S’ils ont deux moitiés[^.]*/;
 const remarques=()=>{
  const n=o.vers.filter(v=>!v[1]).length,quoi=(n>1?n+' vers restent d’une pièce. S’ils ont deux moitiés, touche-les':'1 vers reste d’une pièce. S’il a deux moitiés, touche-le')+' pour montrer où finit la première';
  return o.relire.flatMap(([,s,sorte])=>sorte!=='ensemble'||!n&&ENTIERS.test(s)?[]:[maj(s.replace(ENTIERS,quoi))+'.'])
 };
 function ligne(i,raisons){
  const v=o.vers[i];
  return `<article class="oe-lu${raisons?' oe-doute':''}"><button type="button" class="oe-extrait" data-oe="editer:${i}"><small>${i+1}</small><span><span class="oe-moities" ${T.arabe(v[0])?'lang="ar" dir="rtl"':'dir="auto"'}>${v.slice(0,2).filter(Boolean).map(s=>`<b>${e(s)}</b>`).join('')||'<b>…</b>'}</span>${v.slice(2).filter(Boolean).map(s=>`<small dir="auto">${e(s)}</small>`).join('')}</span>${signe('suite',16)}</button>
  ${raisons?`<div class="oe-note"><p>${raisons.map(e).join('<br>')}</p>${bouton('juste:'+i,'C’est juste')}</div>`:''}</article>`
 }
 const titre=(t,k,doute)=>`<article class="oe-lu oe-titre-lu${doute?' oe-doute':''}"><strong dir="auto">${e(t)}</strong><div class="oe-note"><p>${doute?'Pris pour un titre.':'Titre'}</p>${doute?bouton('titre-juste:'+k,'C’est un titre'):''}${bouton('en-vers:'+k,'C’est un vers')}</div></article>`;
 function montrer(x,h){o=x;hote=h;dessiner()}
 function dessiner(vise){
  const zone=$('#oe-apercu');if(!zone||!o)return;
  const n=o.vers.length,l=douteux(o),t=titresDouteux(o),r=l.length+t.length,compte=k=>o.vers.filter(v=>v[k]).length,voix=o.voix.filter(v=>v.temps).length;
  if(!o.vue||o.vue==='relire'&&!r)o.vue=r?'relire':n<=PEU?'tous':'peu';
  o.debut=Math.min(o.debut||0,PAGE*Math.floor((n-1)/PAGE));
  const vus=['Vers en deux moitiés','Phonétique','Français','Wolof'].flatMap((s,k)=>{const c=compte(k+1);return c?[`<li>${signe('valide',14)} ${s}${c<n?' · '+c+' sur '+n:''}</li>`]:k?[]:['<li class="oe-absent">Vers d’une pièce</li>']});
  if(o.parties.length)vus.push(`<li>${signe('valide',14)} ${o.parties.length} titre${o.parties.length>1?'s':''}</li>`);
  if(voix)vus.push(`<li>${signe('valide',14)} ${voix>1?'Temps de '+voix+' voix':'Temps de la voix'}</li>`);
  const titres=new Map(o.parties.map(([i,s],k)=>[i,[s,k]])),ote=o.avant?`<p class="oe-remarque oe-ote">Vers ${o.avant.rang+1} retiré. ${bouton('remettre','Le remettre')}</p>`:'';
  const suite=(de,a)=>Array.from({length:a-de},(_,j)=>{const i=de+j,s=titres.get(i);return (ote&&o.avant.rang===i?ote:'')+(s?titre(...s):'')+ligne(i)}).join('')+(ote&&o.avant.rang===a&&a===n?ote:'');
  const dedans=ote&&o.vue==='tous'&&o.avant.rang>=o.debut&&o.avant.rang<=o.debut+PAGE;
  zone.innerHTML=`<section class="oe-bloc"><h2 class="oe-etape-titre"><i>${hote.numero}</i>${hote.nom||'Relis les vers'}</h2>
  <ul class="oe-vus">${vus.join('')}</ul>${remarques().map(s=>`<p class="oe-remarque">${e(s)}</p>`).join('')}
  ${r?`<div class="oe-modes oe-vues">${bouton('vue:relire','À relire · '+r)}${bouton('vue:tous','Tous les vers')}</div>`:o.touche||!hote.neuf||remarques().length?'':'<p class="oe-remarque oe-bien">Rien ne semble à revoir. Parcours-le quand même.</p>'}${dedans?'':ote}
  ${o.vue==='relire'?t.slice(0,CINQ).map(([,s,k])=>titre(s,k,true)).join('')+l.slice(0,CINQ).map(([i,s])=>ligne(i,s)).join('')+(t.length>CINQ||l.length>CINQ?'<p class="oe-suite">Les autres viendront à mesure que tu relis.</p>':'')
  :o.vue==='peu'?bouton('vue:tous',`Voir les ${n} vers`)
  :suite(o.debut,Math.min(n,o.debut+PAGE))+(n>PAGE?`<nav class="oe-pages" aria-label="Pages">${o.debut?bouton('page:'+(o.debut-PAGE),'Précédents'):'<span></span>'}<label>Aller au vers<input id="oe-aller" type="number" inputmode="numeric" min="1" max="${n}" value="${o.debut+1}"></label>${o.debut+PAGE<n?bouton('page:'+(o.debut+PAGE),'Suivants'):'<span></span>'}</nav>`:'')}</section>`;
  for(const b of zone.querySelectorAll('.oe-vues button'))b.setAttribute('aria-pressed',b.dataset.oe==='vue:'+o.vue);
  const aller=$('#oe-aller');
  if(aller)aller.onchange=()=>{const i=+aller.value-1;if(OeuvresCoeur.entier(i,0,n-1)){o.debut=PAGE*Math.floor(i/PAGE);dessiner(i);$(`#oe-apercu [data-oe="editer:${i}"]`).scrollIntoView({block:'center'})}};
  // Le curseur reste là où l'on travaille : le vers touché, sinon le doute suivant, sinon l'étape.
  if(vise!==undefined){const b=$(`#oe-apercu [data-oe="editer:${vise}"]`)||zone.querySelector('.oe-doute button,.oe-extrait');b?.focus({preventScroll:true})}
 }

 /* ---- Un vers ---- */

 /* Ce que cette œuvre n'a nulle part se replie : on ne montre que ce qui sert. */
 const champs=v=>{
  const champ=k=>`<label>${CHAMPS[k]}${k<2?`<input id="oe-champ${k}" maxlength="2400" dir="auto" autocomplete="off" value="${e(v[k])}">`:`<textarea id="oe-champ${k}" rows="2" maxlength="2400" dir="auto">${e(v[k])}</textarea>`}</label>`,[sert,plus]=[true,false].map(q=>[2,3,4].filter(k=>o.vers.some(v=>v[k])===q));
  return `<div id="oe-mots"></div>${[0,1,...sert].map(champ).join('')}${plus.length?`<details><summary><span>${e(maj(plus.map(k=>CHAMPS[k].toLowerCase()).join(', ')))}</span></summary>${plus.map(champ).join('')}</details>`:''}`
 };
 const lus=()=>CHAMPS.map((_,k)=>val('champ'+k));
 /* cle : ce vers-là, tel qu'il est. S'y remet ce qu'on y avait écrit sans le valider. */
 function feuille(html,...cle){
  dialogue(html,cle.join('\n'));$('#oe-champ0').oninput=$('#oe-champ1').oninput=mots;mots();
  vu=CHAMPS.map((_,k)=>{const c=$('#oe-champ'+k),s=c.value;c.value=c.defaultValue;const l=c.value.trim();c.value=s;return l})
 }
 function editer(i){
  const v=o.vers[i],r=o.relire.filter(r=>r[0]===i&&!AUTRES.includes(r[2])),porte=hote.porte?.(v);
  feuille(`<h2>Vers ${i+1}</h2>${r.length?`<div class="oe-note"><p>${r.map(r=>e(r[2]==='coupe'&&/étoile/.test(r[1])?'Où finit la première moitié ?':maj(r[1]))).join('<br>')}</p></div>`:''}
  ${champs(v)}${bouton('valider:'+i,'Valider')}
  ${hote.seul?'':`${porte?`<p class="oe-porte">${e(porte)} : retirer ce vers, ou en faire un titre, l’effacerait.</p>`:''}<div class="oe-suites">${bouton('inserer:'+i,'Ajouter un vers après')}${!v[0]||i>o.vers.length-2?'':bouton('titre:'+i,'C’est un titre')}${o.vers.length<2?'':bouton('retirer:'+i,'Retirer')}</div>`}`,'vers',o.cle,i,...v)
 }
 /* Où finit la première moitié : on touche son dernier mot, sans rien retaper. */
 function mots(){
  const l=T.motsDe([val('champ0'),val('champ1')]),k=T.motsDe([val('champ0'),'']).length;
  $('#oe-mots').innerHTML=l.length<2?'':`<p>Touche le dernier mot de la première moitié.</p><div ${T.arabe(l.join(' '))?'lang="ar" dir="rtl"':''}>${l.map((s,j)=>`<button type="button" data-oe="mot:${j+1}" aria-pressed="${j<k}">${e(s)}</button>`).join('')}</div>`
 }
 function mot(k){
  const l=T.motsDe([val('champ0'),val('champ1')]);[$('#oe-champ0').value,$('#oe-champ1').value]=T.enDeux(l,k);mots();$(`#oe-mots [data-oe="mot:${k}"]`).focus()
 }
 /* Ce qu'il faut pour se raviser : les mêmes vers, les mêmes titres, les mêmes temps. */
 const cliche=rang=>({rang,vers:[...o.vers],parties:[...o.parties],relire:[...o.relire],temps:new Map(o.voix.map(v=>[v,v.temps]))});
 function remettre(){
  const {vers,parties,relire,temps,rang}=o.avant;o.vers.splice(0,o.vers.length,...vers);Object.assign(o,{parties,relire,avant:null});
  for(const v of o.voix)if(temps.has(v))v.temps=temps.get(v);
  fini(rang)
 }
 function fini(vise){o.touche=true;if(o.vue==='tous'&&vise!==undefined)o.debut=PAGE*Math.floor(Math.min(vise,o.vers.length-1)/PAGE);dessiner(vise);hote.change?.()}
 const plein=v=>v[0]||(dire('Il faut au moins la première moitié du vers.'),$('#oe-champ0').focus(),false);
 /* Le vers est relu : ses doutes s'en vont, et ce qui n'a pas été touché reste comme il était. */
 function poser(i,v,neuf){o.avant=null;if(neuf||v.some((s,k)=>s!==vu[k]))o.vers[i].splice(0,5,...v);o.relire=o.relire.filter(r=>r[0]!==i||AUTRES.includes(r[2]))}
 /* Des sous-titres où un vers redit s'écrivait autrement : le voilà pareil. Il ne compte plus deux fois, et son temps devient une reprise du premier. Rend le rang de celui-ci. */
 function redit(i,doutes){
  const [x,z]=o.vers[i],j=o.vers.findIndex((w,k)=>k!==i&&w[0]===x&&w[1]===z);
  if(j<0||!doutes.some(r=>(r[0]===i||r[0]===j)&&/^presque le même que le vers/.test(r[1])))return;
  const a=Math.min(i,j),b=Math.max(i,j),[v,w]=[o.vers[a],o.vers[b]];
  for(const x of o.voix)if(x.temps)x.temps={...x.temps,debuts:x.temps.debuts.map(([ms,n])=>[ms,n===b?a:n])};
  for(const k of [2,3,4])v[k]||=w[k];
  if(o.origine)o.origine=o.origine.map(x=>x===w?v:x);
  T.retirer(o,b);return a
 }
 function valider(i){
  const v=lus();if(!plein(v))return;
  if(hote.seul)o=hote.neuf();      // chaque essai repart de ce qui est gardé
  const doutes=o.relire;poser(i,v);const a=redit(i,doutes);
  if(hote.seul)return hote.seul(o,a);
  clore();fini(a??i);if(a!==undefined)notice(`C’est le vers ${a+1}, redit : il n’est plus compté deux fois.`)
 }
 const gestes={
  vue:k=>{o.vue=k;o.debut=0;dessiner(0);$(`#oe-apercu [data-oe="vue:${k}"]`)?.focus({preventScroll:true});$('#oe-apercu .oe-vues,#oe-apercu .oe-lu')?.scrollIntoView({block:'nearest'})},page:k=>{o.debut=+k;dessiner();$('#oe-apercu').scrollIntoView()},
  editer:k=>editer(+k),mot:k=>mot(+k),valider:k=>valider(+k),remettre,
  inserer:k=>{const v=lus();if(!plein(v))return;poser(+k,v);feuille(`<h2>Nouveau vers, après le ${+k+1}</h2>${champs(['','','','',''])}${bouton('ajouter-vers:'+k,'Valider')}`,'nouveau',o.cle,k,...o.vers[k]);fini(+k);$('#oe-champ0').focus()},
  'ajouter-vers':k=>{const v=lus();if(!plein(v))return;clore();T.inserer(o,+k);poser(+k+1,v,true);fini(+k+1)},
  retirer:k=>{const c=cliche(+k);clore();T.retirer(o,+k);o.avant=c;fini(+k)},
  // Le vers reste entier, avec ses temps, à côté du titre qu'il devient : on peut se raviser à tout moment.
  titre:k=>{
   const i=+k,v=lus();if(!plein(v))return;clore();poser(i,v);const w=o.vers[i];
   (o.titres??=new Map()).set(w.slice(0,2).filter(Boolean).join(' '),{v:w,siens:o.voix.flatMap(x=>x.temps?[[x,x.temps.debuts.filter(r=>r[1]===i)]]:[])});
   T.enTitre(o,i);fini(i)
  },
  juste:k=>{o.avant=null;o.relire=o.relire.filter(r=>r[0]!==+k||AUTRES.includes(r[2]));fini();const l=douteux(o),d=l.find(([i])=>i>+k)||l[0];(d?$(`#oe-apercu [data-oe="editer:${d[0]}"]`):$('#oe-apercu button'))?.focus()},
  'titre-juste':k=>{const i=o.parties[k][0];o.avant=null;o.relire=o.relire.filter(r=>r[0]!==i||r[2]!=='titre');fini();$('#oe-apercu .oe-doute button,#oe-apercu button')?.focus()},
  'en-vers':k=>{
   const [i,t]=o.parties[k],a=o.titres?.get(t);o.avant=null;o.relire=o.relire.filter(r=>r[0]!==i||r[2]!=='titre');T.enVers(o,+k);
   if(a){o.titres.delete(t);o.vers[i]=a.v;for(const [x,l] of a.siens)if(x.temps)x.temps={...x.temps,debuts:[...x.temps.debuts,...l.map(([ms])=>[ms,i])].sort((p,q)=>p[0]-q[0])}}
   fini(i)
  }
 };
 return {montrer,reste,seul:(i,h)=>{hote=h;o=h.neuf();editer(i)},gestes}
}
