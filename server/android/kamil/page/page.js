/* Khatm Kamil : page des participants. Sans application, sans compte ; une fois la part ouverte, tout marche hors connexion. */
(()=>{'use strict';
// Page servie par l'appareil de l'organisateur (adresse IP locale) : tout reste sur le Wi-Fi, sans Internet.
const LOCAL=/^(\d+\.){3}\d+$/.test(location.hostname),esc=KC.esc,R=document.getElementById('app'),H=document.documentElement;
const $=(s,e)=>(e||document).querySelector(s);
const lit=(c,d)=>{try{const v=localStorage.getItem('tk:'+c);return v===null?d:JSON.parse(v)}catch(e){return d}};
const ecrit=(c,v)=>{try{localStorage.setItem('tk:'+c,JSON.stringify(v))}catch(e){}};
const alea=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x&63]).join('');
let dev=lit('dev');if(!dev)ecrit('dev',dev=alea(24));
let aff=lit('aff',{t:2,f:'clair'}),lang=lit('lang')||((navigator.language||'').match(/^(ar|en)/)||['fr'])[0];
let code='',adresse='',tv=false,billet=0,vue='',S={},echec=0,sature=0,lent=0,horloge=0,occupe=false,choixFin=0,max=0,tout=false,avant=null,texte=null,verrou=null,neufs={},voulu=null;
const t=(k,...a)=>{const v=LANGUES[lang][k];return typeof v==='function'?v(...a):v};
const cle=c=>`${c.n}:${c.a}:${c.b}`,vibre=x=>{const u=navigator.userActivation;if(navigator.vibrate&&(!u||u.hasBeenActive))navigator.vibrate(x)};

/* Échanges avec le serveur */
async function api(a,d){
 const ac=new AbortController(),m=setTimeout(()=>ac.abort(),15000);
 try{
  const r=await fetch(LOCAL?'/api':'__API__',{method:'POST',headers:LOCAL?{'Content-Type':'application/json'}:{'Content-Type':'application/json',apikey:'__CLE__'},body:JSON.stringify({p_action:a,p_data:Object.assign({c:code},d)}),signal:ac.signal});
  if(!r.ok)throw Error(r.status);return await r.json();
 }finally{clearTimeout(m)}
}
const garder=()=>ecrit(code,S);
function recevoir(r){
 if(r.e){if(r.e==='code'){S.k=null;vue='absent'}return}
 // Une réponse partie avant la dernière action ne ramène pas l'écran en arrière.
 const k=S.k;if(k&&r.v<k.v)return;
 if(k)delete k.ap;S.k=k?KC.fusion(k,r):r;delete S.k.part;delete S.k.dem;appel(confiees());garder();
}
/* Ce que l'organisateur a décidé depuis la dernière réponse : demande acceptée ou refusée, part confiée.
   Les parts prises par ce téléphone sont déjà dans S.pr, ses demandes dans S.dm. Rend vrai après un refus. */
function confiees(){
 const c=x=>x[0]+':'+x[1],me=S.k.me||[],l=me.filter(x=>x[3]===1),p=S.pr,q=S.dm||[],f=(S.file||[]).map(x=>x.d.n+':'+x.d.a);
 S.pr=l.map(c);S.dm=me.filter(x=>x[3]===3).map(c).filter(x=>!f.includes(x));if(!p||tv)return false;
 const n=l.filter(x=>!p.includes(c(x))),a=n.find(x=>q.includes(c(x)));
 if(n.length){vibre([40,60,40]);avis(t(a?'acceptee':'confie'));if(a&&vue!=='lecture')setTimeout(()=>{if(vue!=='lecture')ouvrir({n:a[0],a:a[1],b:a[2]})},0);return false}
 if(S.k.z||!q.some(x=>!f.includes(x)&&!me.some(y=>c(y)===x)))return false;
 vibre(60);if(!S.k.ap)avis(t('refusee'));return true;
}
// L'organisateur fait signe : la question s'ouvre une fois, puis reste affichée jusqu'à la réponse.
function appel(refus){
 const a=S.k.ap,q=a&&Date.now()-a[0]*1000;if(!a||tv||q-(S.sg||0)<20000)return;
 S.sg=q;S.rf=refus;vibre([80,80,80]);setTimeout(()=>{if(!$('#feuille').className)repondre()},0);
}
const vu=()=>S.k?{v:S.k.v,l:S.k.l}:{};
// Les validations partent dans l'ordre ; sans réseau elles attendent sur le téléphone.
async function vider(){
 while(S.file&&S.file.length){
  const f=S.file[0],r=await api(f.a,Object.assign({dev},f.d,vu()));
  // Serveur très demandé : la demande attendra son tour, sans retenir les suivantes.
  if(r.e==='busy'){sature=1;S.file.push(S.file.shift());return garder()}
  sature=0;S.file.shift();if(r.e==='closed'||r.e==='code'){S.file=[];recevoir({e:r.e});if(vue==='merci')vue='choix'}else if(!r.e)recevoir(r);else if(r.e==='lost'){if(!f.s)avis(t('deja'))}else if(r.e==='nom')S.qui=0;
  garder();
 }
}
async function tic(){
 clearTimeout(horloge);
 if(occupe||!code)return;
 if(document.hidden&&!tv){horloge=setTimeout(tic,60000);return}
 occupe=true;const c=code;
 try{await vider();const r=await api('state',Object.assign(tv?{}:{dev},vu(),vue==='lecture'?{pos:S.pos[cle(S.cur)]||S.cur.a}:{}));if(c===code){recevoir(r);echec=0;if(!tv&&document.fonts)document.fonts.load('30px TC','\u0628').catch(()=>{})}}
 // Un serveur qui répond mais refuse (trop de demandes) n'est pas une panne de réseau : echec descend alors sous zéro, la pastille reste « En direct » et les essais s'espacent de la même façon.
 catch(e){if(c===code)echec=e.message>0?Math.min(echec,0)-1:Math.max(echec,0)+1}
 occupe=false;if(c!==code)return tic();
 dessiner();
 const n=S.k?S.k.n||0:0;
 horloge=setTimeout(tic,echec?Math.min(20000,1500*Math.pow(2,Math.abs(echec))):tv?2000:vue==='lecture'?30000:vue==='absent'?30000:Math.max(3000,Math.min(10000,n*35)));
}

/* Affichage : chaque zone n'est redessinée que si son contenu change. */
let memo={};
const zone=(id,h)=>{if(memo[id]!==h){memo[id]=h;const e=document.getElementById(id);if(e)e.innerHTML=h}};
const cadre=(id,h)=>{if(memo.cadre!==id){memo={cadre:id};R.className='v-'+id;R.innerHTML=h;window.scrollTo(0,0)}};
const bouton=(f,x,c)=>`<button type="button" data-f="${f}" class="${c||''}">${x}</button>`;
const FLECHE=KV.FLECHE,QR='<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4z"/></svg>';
const quand=m=>{const d=new Date(m*6e4),h={hour:'2-digit',minute:'2-digit'};return d.toLocaleString(lang==='ar'?'ar-u-nu-latn':lang,d.toDateString()===new Date().toDateString()?h:Object.assign({weekday:'short',day:'numeric',month:'short'},h))};
const direct=()=>`<span class="k-direct${echec>1?' k-off':''}"><i></i>${echec>1?t('hors'):t('direct')+(S.k&&S.k.n?' · '+S.k.n:'')}</span>`;
let dite=0;
function avis(x){const e=$('#avis');e.textContent=x;e.className='on';clearTimeout(dite);dite=setTimeout(()=>{e.className=''},5200)}
function feuille(h,f){
 const e=$('#feuille'),d=document.activeElement;$('#avis').className='';e.innerHTML=`<div class="fe" role="dialog" aria-modal="true">${h}</div>`;e.className='on';
 e.onclick=x=>{x.stopPropagation();const b=x.target.closest('[data-f]');if(b)x.preventDefault();if(b||x.target===e){const v=b&&b.dataset.f;if(v&&f&&f(v,b)===true)return;fermer()}};
 const b=$('button,input',e);if(b)b.focus({preventScroll:true});e.retour=d;
}
const fermer=()=>{const e=$('#feuille');if(!e.className)return false;e.className='';e.innerHTML='';if(e.retour&&e.retour.isConnected)e.retour.focus({preventScroll:true});return true};

function hero(k,T){
 const fini=k.k>0&&T.finis===T.total&&(k.z||k.g&&k.k>=k.g);
 return `${KV.coins()}<div class="k-he"><p class="k-puce">${t('kamil')} ${T.n} · ${t(k.r==='h'?'hafs':'warsh')}</p><h1 dir="auto">${esc(k.t)}</h1><p class="k-cpt"><b>${T.finis}</b> / ${T.total} ${esc(KC.unite(k,2,lang))} ${t('sur')}</p>${k.k&&!fini?`<p class="k-tours">${t('tour',k.k)}</p>`:''}${k.du&&!k.z&&!fini?`<p class="k-tours">${t('avant',quand(k.du))}</p>`:''}</div>${KV.anneau(T.pct,`${T.finis} / ${T.total}`)}`;
}
/* Le nom, quand l'organisateur le demande : écrit une fois, ce téléphone s'en souvient. Tant que la fiche est là, elle n'est pas redessinée. */
const sansNom=()=>{const k=S.k;return!!k&&k.i>0&&!k.z&&!S.qui};
const champs=k=>`<label>${t('nom')}<input name="nom" maxlength="32" autocomplete="name" autocapitalize="words" value="${esc(lit('nom',''))}"></label>${k&&k.i===2?`<label>${t('tel')}<input name="tel" type="tel" maxlength="22" autocomplete="tel" dir="ltr" value="${esc(lit('tel','')||(KC.indicatif()&&'+'+KC.indicatif()+' '))}"><small>${t('telAide')}</small></label>`:''}`;
const fiche=k=>`<form id="fqui" class="k-qui"><h2>${t('quiTitre')}</h2>${champs(k)}<p class="k-doux">${t('quiAide')}</p><button class="k-or">${t('suivre')}</button></form>`;
// Rend vrai si les champs sont bons : ils sont alors gardés.
function noter(f){
 const nom=f.nom.value.replace(/\s+/g,' ').trim(),x=f.tel?f.tel.value.replace(/[^\d+]/g,''):'',tel=x==='+'+KC.indicatif()||x==='+'?'':x,k=S.k;
 if(k&&k.i>0&&nom.length<2||tel&&!/^\+?\d{6,15}$/.test(tel)){avis(t(tel&&nom.length>1?'telCourt':'nomCourt'));(tel&&nom.length>1?f.tel:f.nom).focus();return false}
 const neuf=nom!==lit('nom','')||f.tel&&tel!==lit('tel','');ecrit('nom',nom);if(f.tel)ecrit('tel',tel);
 if(k&&!k.z&&(neuf||sansNom())&&!voulu)envoyer('name',identite());
 if(k&&k.i)S.qui=1;garder();return true;
}
const identite=()=>Object.assign({nom:lit('nom','')},S.k&&S.k.i===2?{tel:lit('tel','')}:{});
function nommer(f){
 if(!noter(f))return;const x=voulu;voulu=null;document.activeElement.blur();dessiner();if(x)prendre(x);else tic();
}
const carte=(k,x,f)=>KV.carte(k,x,{l:lang,f,mot:t(f==='lire'?'continuer':k.av===2?'demander':'prendre')});
const miennes=(e=1)=>{const p=(S.file||[]).map(f=>f.d.n+':'+f.d.a);return(S.k&&S.k.me||[]).filter(x=>x[3]===e&&!p.includes(x[0]+':'+x[1])).map(([n,a,b])=>({n,a,b,u:KC.rang(S.k.s,a)}))};
function dessiner(){
 if(tv)return tele();
 if(vue==='lecture')return dessinerLecture();
 if(vue==='absent'||!code)return cadre('absent',`<main class="seul">${KV.badge('ق','grand')}<h1>Khatm Kamil</h1>${code&&vue==='absent'?`<p>${t('absent')}</p>`:''}<form id="saisie"><label>${t('code')}<input name="c" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" required></label><button class="k-or">${t('ouvrir')}</button></form></main>`);
 const k=S.k;
 // Ouverture qui dure : au bout de quelques secondes la page dit pourquoi et propose de réessayer, au lieu de tourner sans un mot.
 if(!k){cadre('charge',`<main class="seul"><div class="tourne">${KV.badge('')}</div><div id="patience" aria-live="polite"></div></main>`);return zone('patience',lent?`<p>${t(echec>0?'reseau':'foule')}</p>${bouton('reessayer',t('reessayer'),'k-contour')}`:'<p>Khatm Kamil</p>')}
 cadre('choix',`<header class="p-t"><b>Khatm Kamil</b><span id="direct"></span><select id="lg" aria-label="Langue / اللغة / Language">${Object.keys(LANGUES).map(l=>`<option value="${l}"${l===lang?' selected':''}>${LANGUES[l].langue}</option>`).join('')}</select></header><main><section id="hero" class="k-hero"></section><div id="qui"></div><div id="fil" aria-live="polite"></div><div id="corps"></div></main><footer class="p-b">${bouton('voisin',QR+t('voisin'),'k-contour')}${bouton('reglages','Aa','k-contour')}</footer>`);
 const n=KC.courant(k),T=KC.tour(k,n),ici=T.p.filter(x=>x.st===0),m=miennes(),d3=miennes(3),grand=T.total>120,fini=!ici.length&&T.finis===T.total;
 zone('direct',direct());
 if(memo.hero!==hero(k,T)){const de=avant;zone('hero',hero(k,T));avant=T.pct;const a=$('#hero .kr-arc');if(a&&de!==null&&de!==T.pct){a.style.strokeDasharray=de+' 100';setTimeout(()=>{a.style.strokeDasharray=T.pct+' 100'},60)}}
 // Sans part libre, le nom ne sert encore à rien : il n'est demandé que lorsqu'une part se libère.
 // La fiche n'est pas retirée à celui qui est en train d'y écrire : la dernière part peut partir pendant qu'il écrit son nom.
 zone('qui',sansNom()&&(m.length||d3.length||k.o&&(ici.length||(document.activeElement.form||0).id))?fiche(k):'');
 // Des validations attendent le réseau, ou un serveur moins demandé.
 const reste=(echec||sature)&&(S.file||[]).some(f=>f.d.n);
 zone('fil',(k.ap?`<div class="k-signe"><p><b>${t(S.rf?'refusee':'signe')}</b>${k.ap[1]?`<span dir="auto">${esc(k.ap[1])}</span>`:''}</p>${bouton('signe',t('repondre'),'k-or')}</div>`:'')+(reste?`<p class="k-note">${t(echec>0?'attente':'foule')}</p>`:'')+(vue==='merci'?`<section class="k-merci">${KV.badge('✓','grand')}<h2>${t('merci')}</h2>${reste?'':`<p>${S.mot||t('compte')}</p>`}${S.fait?bouton('pasfini',t('pasfini'),'k-lien'):''}</section>`:'')+(k.note?`<p class="k-note"><b>${t('message')}</b><span dir="auto">${esc(k.note)}</span></p>`:'')+d3.map(x=>`<section class="k-dem">${KV.badge(x.u+1)}<div><h2>${t('maDemande')}</h2><p><b>${KC.titre(k,x.a,x.b,lang)}</b> · <bdi>${KC.portee(k.r,x.a,x.b,lang).noms}</bdi></p><p class="k-doux">${t('patience')}</p><button type="button" class="k-lien" data-f="retirer" data-n="${x.n}" data-a="${x.a}">${t('retirer')}</button></div></section>`).join('')+(m.length?`<h2 class="k-sec">${t('mienne')}${k.i?S.qui?' · '+esc(lit('nom','')):'':k.no?' · '+t('numero',k.no):''}</h2><ul class="k-liste k-miennes">${m.map(x=>carte(k,x,'lire')).join('')}</ul>`:''));
 const d=x=>KC.poids(k.r,x.a,x.b)/KC.VITESSE,L=max?ici.filter(x=>d(x)<=max+.5):ici,du=ici.map(d),large=ici.length>3&&Math.max(...du)>3*Math.min(...du);
 let h='';
 if(k.z)h=`<p class="k-note">${t('clos')}</p>${k.lec?`<p class="k-fin">${t('lecteurs',k.lec)}</p>`:''}`;
 else if(fini)h=`<section class="k-fin"><h2>${t('complet')}</h2>${k.lec?`<p>${t('lecteurs',k.lec)} · ${KC.duree(k.el/60,lang).slice(1)}</p>`:''}</section>`;
 else if(!k.o)h=`<p class="k-note">${t('pause')}</p>`;
 else if(!ici.length)h=`<p class="k-note">${t('plein')}</p>`;
 else{
  const court=L.slice(0,grand?5:tout?999:6),b=billet&&ici.find(x=>x.a===billet);
  h=(b?`<h2 class="k-sec">${t('billet')}</h2><ul class="k-liste">${carte(k,b,'prendre')}</ul>`:'')+`<button type="button" class="k-or k-grand" data-f="donner"><span>✨ ${t(k.av===2?max?'demanderCourt':'demanderLibre':max?'donnerCourt':vue==='merci'?'autre':'donner')}</span><small>${t('libres',L.length)} · ${t('chacune')} ${KC.duree(du.reduce((a,b)=>a+b)/du.length,lang).slice(1)}</small></button><p class="k-doux">${t('peu')}</p>`+
   (large?`<div class="k-filtres">${[0,5,15].map(x=>bouton('max'+x,x?t('max',x):t('toutes'),max===x?'on':'')).join('')}</div>`:'')+
   `<h2 class="k-sec">${t('choisir')}</h2><ul class="k-liste">${court.map(x=>carte(k,x,'prendre')).join('')}</ul>`+(grand?`<p class="k-doux">${t('juz')}</p>`:L.length>court.length?bouton('tout',t('tout',L.length),'k-lien'):'');
 }
 zone('corps',h+`<h2 class="k-sec">${t('ensemble')}</h2>${KV.grille(k,T,{l:lang,etats:[t('libre'),t('encours'),t('termine'),t('demandee')]})}`);
}

/* Prendre une part. Le bouton rapide laisse le serveur choisir : il ne peut pas tomber sur une part déjà prise. */
let prise=false;
function exiger(x){
 voulu=x||{};dessiner();const f=$('#fqui');if(!f)return;
 $('button',f).textContent=t(S.k.av===2?'quiDemande':'quiPart');setTimeout(()=>{f.scrollIntoView({block:'center',behavior:'smooth'});f.nom.focus({preventScroll:true})},0);
}
async function prendre(x){
 if(prise||!S.k)return;
 if(sansNom())return exiger(x);
 prise=true;try{await demander(x)}finally{prise=false}
}
async function demander(x,q,n,b){
 const d=Object.assign({dev,q:q=q||alea(24)},identite(),x||{},vu()),c=code;R.classList.add('attend');
 // Panne de réseau : un second essai tout de suite (n), puis la page le dit. Un serveur qui répond mais refuse n'est pas une panne.
 let r;try{r=await api('take',d)}catch(e){if(e.message>0)r={e:'busy'};else{if(!n)return demander(x,q,1);R.classList.remove('attend');avis(t('reseau').split('.')[0]+'. '+t('reessayer'));return tic()}}
 // Refus du serveur (trop de demandes) : la page le dit, puis la même demande repart toute seule tant que ce Kamil reste ouvert, pas tous les téléphones au même instant. Le jeton q empêche de recevoir deux parts.
 // Tant que le refus dure, les essais s'espacent (b refus de suite) : 6 à 9 s, puis une fois et demie de plus à chaque refus, une minute au plus.
 if(r.e==='busy'){b|=0;avis(t('foule'));await new Promise(f=>setTimeout(f,Math.min(6e4,(6e3+3e3*Math.random())*Math.pow(1.5,b))));return c===code&&demander(x,q,0,b+1)}
 R.classList.remove('attend');
 if(r.part){const[n,a,b]=r.part;S.pr=(S.pr||[]).concat(n+':'+a);if(S.k.i)S.qui=1;recevoir(r);billet=0;return ouvrir({n,a,b})}
 // L'organisateur valide chaque part : la demande est partie, la part s'ouvrira dès son accord.
 if(r.dem){S.dm=(S.dm||[]).concat(r.dem[0]+':'+r.dem[1]);if(S.k.i)S.qui=1;recevoir(r);billet=0;fermer();vue='choix';vibre(30);dessiner();window.scrollTo({top:0,behavior:'smooth'});return tic()}
 if(r.e==='nom'){S.qui=0;return exiger(x)}
 avis(t({taken:'prise',none:'plein',paused:'pause',many:'trop',closed:'clos'}[r.e]||'reseau'));tic();
}
async function donner(){
 if(!max)return prendre();
 const k=S.k,T=KC.tour(k,KC.courant(k)),l=T.p.filter(x=>!x.st&&KC.poids(k.r,x.a,x.b)/KC.VITESSE<=max+.5);
 if(l.length){const x=l[Math.floor(Math.random()*l.length)];return prendre({n:x.n,a:x.a})}prendre();
}

/* Lecture */
const charger=async f=>{let v=lit('t:'+f);if(v)return v;const r=await fetch('t/'+f+'.txt');if(!r.ok)throw Error(r.status);v=await r.text();try{ecrit('t:'+f,v)}catch(e){}return v};
function ouvrir(c){
 S.cur=c;S.pos=S.pos||{};S.mot='';S.fait=null;garder();fermer();choixFin=0;
 if(vue!=='lecture')history.pushState({k:1},'');vue='lecture';texte=null;dessiner();lire();veiller();clearTimeout(horloge);horloge=setTimeout(tic,20000);
}
async function lire(){
 const c=S.cur,k=S.k;
 try{const v=await KC.versets(k.r,c.a,c.b,charger);if(S.cur!==c||vue!=='lecture')return;texte=KC.lecture(k.r,c.a,c.b,v,lang)+`<p class="l-fin">${KV.badge('✓')}</p><p class="l-src">${t('source')} : ${k.r==='h'?'<a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil</a>, Hafs':'KFGQPC, Warsh'}</p>`;zone('texte',texte);if(choixFin)marquer();reprendre()}
 catch(e){if(S.cur!==c||vue!=='lecture')return;const p=KC.portee(k.r,c.a,c.b,lang);zone('texte',`<p class="k-note">${t('texteKo')} <b dir="ltr">${p.exact}</b></p>`);setTimeout(()=>{if(S.cur===c&&vue==='lecture')lire()},6000)}
}
const reprendre=()=>{const p=S.pos[cle(S.cur)],e=p>S.cur.a&&$(`[data-i="${p}"]`);if(!e)return;
 /* L'écriture arabe arrive après le texte et change sa hauteur : on se replace alors, sauf si la page a déjà défilé. Ce mouvement ne déplace pas le repère. */
 const va=()=>{der=Date.now();e.scrollIntoView({block:'center'})};va();const y=window.scrollY;
 if(document.fonts)document.fonts.load('30px TC','\u0628').then(()=>{if(e.isConnected&&window.scrollY===y)va()},()=>{})};
const ref=i=>KC.ref(S.k.r,i).join(':');
function dessinerLecture(){
 const k=S.k,c=S.cur,p=KC.portee(k.r,c.a,c.b,lang),moi=(k.me||[]).some(x=>x[0]===c.n&&x[1]===c.a);
 cadre('lecture',`<header class="l-t">${bouton('retour',FLECHE,'l-r')}<div><b>${KC.titre(k,c.a,c.b,lang)}</b><small><bdi>${p.noms}</bdi> · ${t(k.r==='h'?'hafs':'warsh')}</small></div>${bouton('reglages','Aa')}<i id="avance"></i></header><article id="texte"></article><footer class="l-b"><p id="etat" aria-live="polite"></p><div id="gestes"></div></footer>`);
 if(!memo.texte)zone('texte',texte||`<p class="k-doux">${t('texte')}</p>`);
 $('.l-r').setAttribute('aria-label',t('retour'));
 zone('etat',choixFin?t('jusque',ref(choixFin))+` <small>${t('touchez')}</small>`:!moi&&!echec?t(k.z?'clos':'perdue'):echec>1?t('lisible'):k.ap?t(S.rf?'refusee':'signe')+bouton('signe',t('repondre'),'k-lien'):k.du?t('avant',quand(k.du)):'');
 zone('gestes',choixFin?bouton('annuler',t('annuler'),'k-contour')+bouton('valider',t('valider'),'k-or')+bouton('rien',t('rien'),'k-lien'):bouton('arret',t('arret'),'k-contour')+bouton('fini',KV.COCHE+t('fini'),'k-vert'));
}
function ici(){for(const y of[.45,.3,.6,.2]){const e=document.elementFromPoint(innerWidth/2,innerHeight*y),v=e&&e.closest('[data-i]');if(v)return+v.dataset.i}return 0}
const avancement=()=>{const h=document.body.scrollHeight-innerHeight;return h<40?1:Math.min(1,scrollY/h)};
let der=0;
addEventListener('scroll',()=>{
 if(vue!=='lecture')return;const a=$('#avance');if(a)a.style.width=avancement()*100+'%';
 if(Date.now()-der>700){der=Date.now();const i=ici();if(i&&!choixFin){S.pos[cle(S.cur)]=i;garder()}}
},{passive:true});
async function veiller(){try{if(navigator.wakeLock&&vue==='lecture')verrou=await navigator.wakeLock.request('screen')}catch(e){}}
function quitter(mot,fait){
 S.mot=mot;S.fait=fait;S.cur=null;choixFin=0;vue=mot?'merci':'choix';garder();if(verrou){verrou.release().catch(()=>{});verrou=null}
 dessiner();tic();
}
function envoyer(a,d,s){(S.file=S.file||[]).push({a,d,s});if(S.k&&a!=='name')delete S.k.ap;garder()}
function finir(){
 const c=S.cur;envoyer('done',{n:c.n,a:c.a,b:c.b});vibre(30);
 for(const x of S.k.me||[])if(x[0]===c.n&&x[1]===c.a)x[3]=2;quitter(t('compte'),c);
}
function relayer(i){
 const c=S.cur;if(i===c.b)return finir();
 envoyer('back',i?{n:c.n,a:c.a,at:i}:{n:c.n,a:c.a});S.k.me=(S.k.me||[]).filter(x=>!(x[0]===c.n&&x[1]===c.a));quitter(t(i?'relais':'rendue'),null);
}
function arreter(){choixFin=S.pos[cle(S.cur)]||ici()||S.cur.a;marquer();dessiner()}
/* Réponse à l'organisateur. Terminer ou rendre sa part vaut aussi réponse. */
function repondre(){
 const a=S.k&&S.k.ap,m=S.rf?[]:miennes(),c=m.length===1&&m[0];if(!a)return;
 feuille(`<h2>${t(S.rf?'refusee':'signe')}</h2>${a[1]?`<p class="k-note" dir="auto">${esc(a[1])}</p>`:''}${m.length?`<p>${t('ouen')}</p>`:''}${c?bouton('af',KV.COCHE+t('fini'),'k-vert'):m.length?`<ul class="k-liste">${m.map(x=>carte(S.k,x,'lire')).join('')}</ul>`:''}${bouton('ae',t(m.length?'encore':'accord'),c?'k-contour':'k-or')}${c?bouton('ap',t('peuxpas'),'k-contour'):''}`,(f,b)=>{
  if(f==='lire')ouvrir({n:+b.dataset.n,a:+b.dataset.a,b:+b.dataset.b});
  else if(f==='af'){S.cur=c;finir()}
  else if(f==='ap'){if(vue!=='lecture'||cle(S.cur)!==cle(c))ouvrir(c);arreter()}
  else{envoyer('reply',{});avis(t('repondu'));dessiner();tic()}
 });
}
const marquer=()=>{for(const e of document.querySelectorAll('#texte [data-i]'))e.classList.toggle('lu',choixFin&&+e.dataset.i<=choixFin)};

/* QR à montrer autour de soi, réglages */
const lien=()=>location.origin+location.pathname+'#'+code;
const montrer=()=>feuille(`<h2>${t('voisin')}</h2><div class="k-qr">${KamilQR.svg(lien())}</div><p>${t('scanner')}</p><p class="k-code" dir="ltr">${code}</p>${navigator.share?bouton('partage',t('envoyer'),'k-or'):''}${bouton('x',t('fermer'),'k-lien')}`,f=>{if(f==='partage'){navigator.share({title:'Khatm Kamil',text:S.k?S.k.t:'',url:lien()}).catch(()=>{});return true}});
const reglages=()=>feuille(`<h2>${t('reglages')}</h2><div class="k-tailles">${bouton('t-','A−')}<span lang="ar" class="ex">${KC.BASMALA.h}</span>${bouton('t+','A+')}</div><div class="k-filtres">${['clair','sepia','nuit'].map(f=>bouton(f,t(f),aff.f===f?'on':'')).join('')}</div><form>${champs(S.k)}<button data-f="ok" class="k-or">OK</button></form>`,(f,b)=>{
 if(f==='t-'||f==='t+'){aff.t=Math.max(0,Math.min(6,aff.t+(f==='t+'?1:-1)));habiller();return true}
 if(LANGUES.fr[f]&&f!=='ok'){aff.f=f;habiller();for(const x of b.parentNode.children)x.className=x===b?'on':'';return true}
 if(!noter($('#feuille form')))return true;dessiner();tic();
});
function habiller(){ecrit('aff',aff);H.dataset.th=aff.f;H.dataset.t=aff.t;H.lang=lang;H.dir=lang==='ar'?'rtl':'ltr'}

/* Écran TV : #CODE/tv */
function tele(){
 const k=S.k;H.classList.add('tv');
 if(vue==='absent')return cadre('absent',`<main class="seul"><h1>Khatm Kamil</h1><p>${t('absent')}</p></main>`);
 if(!k){cadre('charge',`<main class="seul"><div class="tourne">${KV.badge('')}</div><div id="patience" aria-live="polite"></div></main>`);return zone('patience',echec?t('reseau'):'')}
 const T=KC.tour(k,KC.courant(k));cadre('tele','<div id="tele"></div>');
 zone('tele',KV.tele(k,T,{l:lang,qr:KamilQR.svg(lien()),lien:lien().replace(/^https?:\/\/|#.*/g,''),n:k.n,t,off:echec>1}));
 const f=new Set(T.cases.filter(c=>c.st===2).map(c=>T.n+':'+c.a));if(neufs.c===k.c)for(const x of f)if(!neufs.f.has(x)){const e=$(`#tele [data-kg="${x.split(':')[1]}"]`);if(e){e.classList.add('neuf');setTimeout(()=>e.classList.remove('neuf'),5000)}}
 neufs={c:k.c,f};
}

/* Gestes */
document.addEventListener('click',e=>{
 if(tv){if(!document.fullscreenElement&&H.requestFullscreen)H.requestFullscreen().catch(()=>{});return}
 if(e.target.closest('#feuille'))return;
 const g=e.target.closest('[data-kg]');
 if(g&&S.k){
  const k=S.k,T=KC.tour(k,KC.courant(k)),x=KV.groupes(k,T).find(y=>y.a===+g.dataset.kg),p=x.l.reduce((o,c)=>o.concat(c.l),[]).filter(y=>!y.st);
  if(!p.length||!k.o||k.z)return avis((T.total>120?'Juz ':KC.unite(k,1,lang)+' ')+x.n+' : '+t(x.st===2?'termine':x.dem?'demandee':'encours'));
  return feuille(`<h2>${t('libres',p.length)}</h2><ul class="k-liste">${p.map(y=>carte(k,y,'prendre')).join('')}</ul>${bouton('x',t('fermer'),'k-lien')}`,(f,b)=>{if(f==='prendre')prendre({n:+b.dataset.n,a:+b.dataset.a})});
 }
 const v=choixFin&&e.target.closest('#texte [data-i]');if(v){choixFin=+v.dataset.i;marquer();return dessiner()}
 const b=e.target.closest('[data-f]');if(!b)return;const f=b.dataset.f,x={n:+b.dataset.n,a:+b.dataset.a,b:+b.dataset.b};
 if(f==='donner')donner();else if(f==='prendre')prendre({n:x.n,a:x.a});else if(f==='lire')ouvrir(x);else if(f==='tout'){tout=true;dessiner()}
 else if(f.startsWith('max')){max=+f.slice(3);dessiner()}else if(f==='voisin')montrer();else if(f==='reglages')reglages();else if(f==='retour')history.back();
 else if(f==='pasfini'){const c=S.fait,q=(S.file||[]).findIndex(y=>y.a==='done'&&y.d.n===c.n&&y.d.a===c.a);if(q>=0){S.file.splice(q,1);for(const y of S.k.me||[])if(y[0]===c.n&&y[1]===c.a)y[3]=1;ouvrir(c)}else api('undo',{dev,n:c.n,a:c.a,b:c.b}).then(r=>{if(r.e){S.fait=null;avis(t('deja'));dessiner()}else{S.pr=(S.pr||[]).concat(c.n+':'+c.a);recevoir(r);ouvrir(c)}}).catch(()=>avis(t('reseau')))}
 else if(f==='retirer'){const c=x.n+':'+x.a;S.dm=(S.dm||[]).filter(y=>y!==c);envoyer('back',{n:x.n,a:x.a},1);S.k.me=(S.k.me||[]).filter(y=>y[0]+':'+y[1]!==c);dessiner();tic()}
 else if(f==='arret')arreter();else if(f==='signe')repondre();else if(f==='reessayer'){vue='';entrer()}
 else if(f==='annuler'){choixFin=0;marquer();dessiner()}
 else if(f==='valider')relayer(choixFin);else if(f==='rien')relayer(0);
 else if(f==='fini'){const i=ici();if(avancement()>.93||!i)finir();else feuille(`<h2>${t('sur1')}</h2><p>${t('sur2',ref(i))}</p>${bouton('oui',t('oui'),'k-vert')}${bouton('non',t('non'),'k-lien')}`,y=>{if(y==='oui')finir()})}
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='fqui')return nommer(e.target);if(!e.target.c)return;const c=e.target.c.value.toUpperCase().replace(/[^A-Z0-9]/g,'');location.hash=c;entrer();if(!code)avis(t('absent'))});
document.addEventListener('change',e=>{if(e.target.id==='lg'){lang=e.target.value;ecrit('lang',lang);habiller();memo={};dessiner()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')fermer()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){veiller();tic()}});
addEventListener('online',()=>{echec=0;tic()});
addEventListener('popstate',()=>{if(fermer()){if(vue==='lecture')history.pushState({k:1},'');return}if(vue==='lecture'){choixFin=0;vue='choix';if(verrou){verrou.release().catch(()=>{});verrou=null}dessiner();tic()}});
function entrer(){
 const m=location.hash.slice(1).toUpperCase().match(/^([A-HJKMNP-Z2-9]{6})(?:\/(TV|\d{1,4}))?$/),c=m?m[1]:'',h=m?m[0]:'';
 if(h===adresse&&vue)return;adresse=h;clearTimeout(horloge);
 code=c;tv=!!(m&&m[2]==='TV');billet=m&&!tv?+m[2]||0:0;S=c?lit(c,{}):{};S.pos=S.pos||{};S.file=S.file||[];avant=null;echec=0;vue='choix';memo={};voulu=null;H.classList.toggle('tv',tv);
 lent=0;setTimeout(()=>{lent=1;dessiner()},4500);dessiner();
 // Retour après fermeture : la lecture en cours se rouvre là où elle s'était arrêtée.
 if(c&&!tv&&S.k&&S.cur&&!billet)ouvrir(S.cur);
 occupe=false;tic();
}
addEventListener('hashchange',entrer);habiller();entrer();
if(!LOCAL&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
