/* Khatm Kamil dans l'application : créer, montrer le QR, suivre les parts en direct, lire la sienne, projeter, imprimer. */
const Kamil=(()=>{
  const CLE='turath.kamil.1',SUR_PLACE='turath.kamil.local.1',BASE='__BASE__';
  const D=KamilDecoupages.make(KAMIL_BORNES),{esc}=KC,RIWAYA={h:'Hafs',w:'Warsh'};
  const TITRES=['Grand Kamil du Daara','Kamil du Magal','Kamil du Gamou','Kamil de Ramadan','Kamil de la famille'];
  const ERREURS={code:'Ce Kamil n’existe plus.',admin:'Cet appareil n’est pas l’organisateur de ce Kamil.',closed:'Ce Kamil est clos.',paused:'La distribution est en pause.',many:'Vous avez déjà dix parts en cours. Terminez-en une d’abord.',
    taken:'Cette part vient d’être prise. Choisissez-en une autre.',none:'Toutes les parts sont prises.',lost:'Cette part ne vous est plus attribuée.',busy:'Trop de Kamils créés aujourd’hui depuis ce réseau. Choisissez « Sans Internet », ou réessayez demain.',
    bad:'Demande refusée : vérifiez le titre (pas de lien) et le découpage.',pont:'Cette fonction demande l’application Android.',reseau:'Pas de réseau. Nouvel essai…',wifi:'Le Wi-Fi du Kamil n’a pas pu démarrer.'};
  const MOTS={kamil:'Kamil n°',hafs:'Hafs',warsh:'Warsh',hors:'Hors ligne',direct:'En direct',complet:'Le Kamil est complet',lecteurs:n=>n+(n>1?' lecteurs':' lecteur'),tele:'Scannez pour prendre une part',
    scanner:'Scannez avec l’appareil photo. Sans application, sans compte.',ou:'ou ouvrez',etats:['Libres','En lecture','Terminées'],fin:'Fin estimée vers',libre:'libre',encours:'en lecture',termine:'terminé'};
  const mot=(c,n)=>typeof MOTS[c]==='function'?MOTS[c](n):MOTS[c];
  const DESSINS={retour:'M15 5l-7 7 7 7',plus:'M12 5v14M5 12h14',qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4z',tv:'M3 5h18v11H3zM8 20h8M12 16v4',partage:'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',imprimer:'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
    message:'M4 5h16v11H10l-5 4v-4H4z',cible:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',pause:'M8 5v14M16 5v14',jouer:'M7 5l12 7-12 7z',horloge:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2',crayon:'M4 20l4-1L19 8l-3-3L5 16z',fin:'M5 13l5 5L19 7',
    corbeille:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',bas:'M6 9l6 6 6-6',wifi:'M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9.500 16.500a4 4 0 0 1 5 0M12 20h.01',copier:'M9 9h11v11H9zM5 15H4V4h11v1',livre:'M12 6c-3-2-6-2-8-1v13c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1zM12 6v13',gens:'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',globe:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'};
  const ic=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DESSINS[n]}"/></svg>`;
  const bt=(f,x,c='',o='')=>`<button type="button" data-k="${f}" class="${c}" ${o}>${x}</button>`;

  let mem=null,locaux={},root=null,vue='',k=null,arg=[],memo={},horloge=0,occupe=false,echec=0,battements=0;
  let filtre=0,tout=false,tourVu=0,avant=null,vus=null,texte=null,choixFin=0,apres=null,neuf=null,prise=false;
  const $=s=>root&&root.querySelector(s);
  const lireCle=(c,d)=>{try{return JSON.parse(localStorage.getItem(c))||d}catch{return d}};
  const ecrire=(c,v)=>{try{localStorage.setItem(c,JSON.stringify(v));return true}catch{return false}};
  const jeton=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g,'-').replace(/\//g,'_');
  function charger(){
    if(mem)return;
    mem=Object.assign({dev:jeton(),nom:'',r:'h',m:'juz',taille:2,liste:[]},lireCle(CLE,{}));locaux=lireCle(SUR_PLACE,{});
    moteur=KamilMoteur.service(locaux);garder();
  }
  const garder=()=>ecrire(CLE,mem);
  let moteur=null,aGarder=0;
  // Le moteur local écrit beaucoup : une seule sauvegarde par quart de seconde.
  const ecrireLocaux=()=>{clearTimeout(aGarder);aGarder=0;if(!ecrire(SUR_PLACE,locaux))dire('Mémoire de l’appareil pleine : le Kamil n’est plus sauvegardé.')};
  // En arrière-plan, Android ralentit les minuteries : on écrit alors sans attendre.
  const garderLocaux=()=>{if(document.hidden)ecrireLocaux();else if(!aGarder)aGarder=setTimeout(ecrireLocaux,250)};
  addEventListener('pagehide',()=>{if(aGarder)ecrireLocaux()});

  /* ---- Pont avec le téléphone : une réponse par numéro de demande ---- */
  let numero=0,oreille=null;const attente=new Map;
  const envoyer=o=>{try{window.TurathKamil.postMessage(JSON.stringify(o));return true}catch{return false}};
  function brancher(){
    const x=window.TurathKamil;if(!x||x===oreille)return !!x;oreille=x;
    x.onmessage=ev=>{
      let m;try{m=JSON.parse(ev.data)}catch{return}
      if(m.op==='api')return servir(m);
      if(m.op==='wifi'){reseau.wifi=null;return redessinerReseau()}
      if(m.op==='serveur'){Object.assign(reseau,{port:0,ips:[],wifi:null});return redessinerReseau()}
      const a=attente.get(m.i);if(!a)return;attente.delete(m.i);clearTimeout(a.h);if(m.ok)a.oui(m);else a.non(Error(m.e||'reseau'));
    };
    return true;
  }
  const demander=(op,d={},ms=15000)=>new Promise((oui,non)=>{
    if(!brancher())return non(Error('pont'));
    const i=++numero;attente.set(i,{oui,non,h:setTimeout(()=>{attente.delete(i);non(Error('reseau'))},ms)});
    if(!envoyer({i,op,...d}))non(Error('pont'));
  });
  const ecran=()=>{if(brancher())envoyer({i:0,op:'ecran',veille:vue==='tv'||vue==='qr'||vue==='lire'||!!reseau.port,tv:vue==='tv',clair:vue==='qr'})};

  /* ---- Demandes : au serveur en ligne, ou au moteur de cet appareil ---- */
  async function appeler(net,a,d){
    if(net==='local'){const r=moteur(a,d);garderLocaux();return r}
    return JSON.parse((await demander('rpc',{b:JSON.stringify({p_action:a,p_data:d})})).r);
  }
  async function agir(e,a,d={}){
    const r=await appeler(e.net,a,{c:e.c,dev:mem.dev,...(e.adm?{admin:e.adm}:{}),...(e.K?{v:e.K.v,l:e.K.l}:{}),...d});
    if(r.e){if(r.e==='code')e.perdu=1;throw Object.assign(Error(r.e),{refus:1})}
    if(!r.gone)recevoir(e,r);
    return r;
  }
  function recevoir(e,r){const w=e.K&&e.K.who,t=e.K&&e.K.recu;e.K=KC.fusion(e.K,r);if(r.who)e.K.recu=Date.now();else if(w&&!e.K.who){e.K.who=w;e.K.recu=t}delete e.K.part}
  const chef=()=>!!(k&&k.adm);
  const fem=K=>['sourate','page','carte'].includes(K.m);
  // Une fin de lecture ou un relais ne se perd pas : la demande attend le retour du réseau.
  const differer=(a,d)=>{(k.file=k.file||[]).push({a,d});garder()};
  async function vider(e){
    while(e.file&&e.file.length){
      const f=e.file[0];
      try{await agir(e,f.a,f.d)}catch(x){if(!x.refus)throw x}
      e.file.shift();garder();
    }
  }
  async function battre(){
    clearTimeout(horloge);const e=k;if(!e||!root)return;
    if(document.hidden&&vue!=='tv'){horloge=setTimeout(battre,15000);return}
    if(!occupe){
      occupe=true;battements++;
      try{await vider(e);await agir(e,'state',{...(e.adm&&battements%5===0?{w:1}:{}),...(vue==='lire'&&arg.length?{pos:(mem.pos||{})[position()]||arg[1]}:{})});echec=0}
      catch(x){if(x.refus&&x.message==='code'){occupe=false;return absent(e)}echec++}
      occupe=false;garder();if(e!==k||!root)return;
    }
    peindre();clearTimeout(horloge);
    horloge=setTimeout(battre,e.net==='local'?1200:echec?Math.min(20000,1500*2**Math.min(echec,4)):vue==='lire'?55000:e.K&&e.K.z?30000:e.adm?2000:4000);
  }
  function absent(e){
    if(e.net==='local'||!e.K)mem.liste=mem.liste.filter(x=>x!==e);else e.fini=1;
    garder();k=null;dire(ERREURS.code);location.hash='#kamil';
  }

  /* ---- Sans Internet : cet appareil sert la page aux téléphones reliés à son Wi-Fi ---- */
  const reseau={port:0,ips:[],wifi:null,erreur:'',choix:0,essai:false};
  function servir(m){
    let r={e:'bad'};
    // « new » reste réservé à l'organisateur ; le reste suit exactement les règles du serveur en ligne.
    try{charger();const q=JSON.parse(m.b);if(q&&q.p_action!=='new'&&typeof q.p_data==='object'){r=moteur(q.p_action,q.p_data);garderLocaux()}}catch{}
    envoyer({i:m.i,op:'reponse',r:JSON.stringify(r)});
    if(k&&k.net==='local'&&root&&!document.hidden){clearTimeout(horloge);horloge=setTimeout(battre,120)}
  }
  async function ouvrirServeur(){
    try{Object.assign(reseau,{erreur:''},await demander('serveur',{marche:true}));reseau.ips=reseau.ips||[]}
    catch(x){reseau.erreur=ERREURS[x.message]||ERREURS.pont}
    ecran();redessinerReseau();
  }
  async function creerWifi(){
    reseau.essai=true;redessinerReseau();
    try{const w=await demander('wifi',{marche:true},90000);reseau.wifi={ssid:w.ssid,cle:w.cle};reseau.erreur='';await new Promise(r=>setTimeout(r,700));await ouvrirServeur();const i=reseau.ips.findIndex(x=>x.wifi);if(i>=0)reseau.choix=i}
    catch(x){reseau.erreur={refus:'Autorisez l’accès aux appareils à proximité (ou à la position), puis réessayez : Android l’exige pour créer un Wi-Fi.',partage:'Le partage de connexion est déjà actif : utilisez-le comme Wi-Fi, ou coupez-le puis réessayez.',lieu:'Activez la localisation de l’appareil, puis réessayez : Android l’exige pour créer un Wi-Fi. TURÂTH ne lit pas votre position.'}[x.message]||ERREURS.wifi+' Utilisez un Wi-Fi existant ou le partage de connexion.'}
    reseau.essai=false;redessinerReseau();
  }
  // Plus aucun Kamil ouvert ici : le Wi-Fi s'arrête, une fois les téléphones prévenus.
  const arreterReseau=()=>setTimeout(()=>{
    if(!reseau.port&&!reseau.wifi||mem.liste.some(e=>e.net==='local'&&e.adm&&e.K&&!e.K.z))return;
    demander('serveur',{marche:false}).catch(()=>{});Object.assign(reseau,{port:0,ips:[],wifi:null});ecran();
  },120000);
  const redessinerReseau=()=>{if(root&&(vue==='qr'||vue==='tv'||vue==='tableau'))peindre()};
  const adresse=()=>k.net==='local'?(reseau.ips[reseau.choix]||reseau.ips[0]||{}).url||'':BASE;
  const lien=()=>adresse()&&adresse()+'#'+k.c;
  const court=u=>u.replace(/^\w+:\/\//,'').replace(/\/$/,'');
  const qrWifi=w=>`WIFI:T:WPA;S:${w.ssid.replace(/([\\;,":])/g,'\\$1')};P:${w.cle.replace(/([\\;,":])/g,'\\$1')};;`;

  /* ---- Affichage ---- */
  let dit=0;
  function dire(t){
    const f=$('#km-feuille'),e=document.querySelector('.km-dit')||Object.assign(document.createElement('div'),{className:'km-dit',role:'status'});
    (f&&f.open?f:document.body).append(e);e.textContent=t;e.classList.add('on');clearTimeout(dit);dit=setTimeout(()=>e.classList.remove('on'),5200);
  }
  const echouer=x=>dire(ERREURS[x&&x.message]||ERREURS.reseau);
  const zone=(id,h)=>{if(memo[id]!==h){memo[id]=h;const e=$('#km-'+id);if(e)e.innerHTML=h}};
  const zones=(...l)=>l.map(x=>`<div id="km-${x}"></div>`).join('');
  const poser=h=>{memo={};root.innerHTML=h+'<dialog class="km-f" id="km-feuille"></dialog>';$('#km-feuille').addEventListener('cancel',ev=>{ev.preventDefault();fermer()});$('#km-feuille').addEventListener('click',ev=>{if(ev.target===ev.currentTarget)fermer()})};
  const entete=(t,vers,droite='')=>`<div class="km-t"><a class="km-rond" href="${vers}" aria-label="Retour">${ic('retour',24)}</a><h1>${t}</h1>${droite}</div>`;
  const direct=()=>`<span class="k-direct${echec>1||k.K&&k.K.z?' k-off':''}"><i></i>${k.K&&k.K.z?'Clos':echec>1?'Hors ligne':'En direct'+(k.K&&k.K.n?' · '+k.K.n:'')}</span>`;
  const ilya=s=>s<60?'à l’instant':s<3600?`il y a ${Math.round(s/60)} min`:s<86400?`il y a ${Math.round(s/3600)} h`:`il y a ${Math.round(s/86400)} j`;
  const nb=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`;
  const objectif=g=>g===0?'Sans fin':g===1?'1 Kamil':g+' Kamils';

  function page(){return '<section class="km" id="kamil-espace" aria-label="Khatm Kamil"></section>'}
  function mount(p){
    if(p!=='kamil'){if(root)quitter();return}
    charger();brancher();
    const [,a='',b='',c,d]=location.hash.slice(1).split('/');
    clearTimeout(horloge);root=document.getElementById('kamil-espace');if(!root)return;
    apres=null;choixFin=0;arg=[+c||0,+d||0];
    const e=/^[A-Z2-9]{6}$/.test(a)?mem.liste.find(x=>x.c===a):null;
    if(e!==k){avant=null;vus=null;tourVu=0;tout=false;filtre=0;echec=0}
    k=e||null;vue=a==='nouveau'?'nouveau':!e?'accueil':['qr','tv','affiche','lire'].includes(b)?b:'tableau';
    if(a&&a!=='nouveau'&&!e)return location.replace('#kamil');
    document.body.classList.toggle('km-seul',['tv','lire','qr'].includes(vue));ranger();
    ({accueil,nouveau,tableau,qr:ecranQR,tv,affiche,lire:lecture})[vue]();
    ecran();window.scrollTo(0,0);if(k){peindre();battre()}
    document.addEventListener('visibilitychange',revenir);
  }
  const revenir=()=>{if(root&&k&&!document.hidden)battre()};
  function quitter(){clearTimeout(horloge);root=null;vue='';k=null;document.body.classList.remove('km-seul');ranger();document.removeEventListener('visibilitychange',revenir);ecran()}

  /* Accueil : mes Kamils, en créer un, en rejoindre un. */
  const apercu=e=>{const K=e.K;if(!K)return{pct:0,ligne:'…'};const T=KC.tour(K,KC.courant(K));return{pct:T.pct,ligne:`${T.finis} / ${T.total} ${KC.unite(K,2)}${K.k?` · ${nb(K.k,'Kamil terminé','Kamils terminés')}`:''}`,etat:K.z?'Clos':!K.o?'En pause':T.pct===100?'Complet':'En cours'}};
  function accueil(){
    const l=mem.liste.slice().sort((a,b)=>(a.K&&a.K.z||a.fini?1:0)-(b.K&&b.K.z||b.fini?1:0)||b.le-a.le);
    poser(entete('Khatm Kamil','#home')+`<div class="km-c"><section class="k-hero km-une">${KV.coins()}<div><p class="k-puce">Le Coran en assemblée</p><h2>Un Coran complet, lu tous ensemble</h2><p>Chacun scanne le QR Code, prend une part et la lit. Sans application, sans compte.</p><a class="k-or km-b" href="#kamil/nouveau">${ic('plus')} Nouveau Kamil</a></div>${KV.badge('ختم','grand')}</section>
      ${l.length?`<h2 class="k-sec">Mes Kamils</h2><ul class="k-liste">${l.map(e=>{const a=apercu(e);return `<li><a class="k-carte" href="#kamil/${e.c}">${KV.anneau(a.pct)}<span class="k-ct"><b>${esc(e.K?e.K.t:e.c)}</b><small>${a.ligne}</small><small>${e.fini?'Effacé du serveur':a.etat} · ${e.adm?'organisateur':'lecteur'} · ${e.net==='local'?'sans Internet':'en ligne'}</small></span>${KV.FLECHE}</a></li>`}).join('')}</ul>`:''}
      <h2 class="k-sec">Rejoindre un Kamil</h2><form class="km-code" id="km-joindre"><label for="km-c">Code à six signes affiché sous le QR</label><div><input id="km-c" name="c" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="k-vert">Rejoindre</button></div></form>
      <h2 class="k-sec">En trois gestes</h2><ol class="km-gestes"><li>${KV.badge(1)}<span><b>Créez</b>Un titre, la riwaya, le découpage : le QR Code s’affiche aussitôt.</span></li><li>${KV.badge(2)}<span><b>Montrez le QR</b>Plein écran, imprimé à l’entrée, sur une télé ou envoyé par WhatsApp.</span></li><li>${KV.badge(3)}<span><b>Suivez en direct</b>Chaque part prise puis lue s’allume ici. Personne ne lit deux fois la même.</span></li></ol></div>`);
  }
  async function joindre(c){
    c=c.toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(c.length!==6)return dire('Le code compte six signes.');
    if(!mem.liste.some(e=>e.c===c)){
      const e={c,net:'web',le:Date.now()};
      try{await agir(e,'state')}catch(x){return x.message==='code'?dire('Aucun Kamil ne porte ce code.'):echouer(x)}
      mem.liste.push(e);garder();
    }
    location.hash='#kamil/'+c;
  }

  /* Nouveau : tout est prérempli, un seul appui suffit. */
  const moyenne=(r,m,n)=>KC.poids(r,1,KC.TOTAL[r])/KC.VITESSE/n;
  const nombre=(r,m)=>m==='carte'?neuf.parts:D.debuts(r,m).length;
  function rythme(r,m){
    if(m!=='sourate')return KC.duree(moyenne(r,m,nombre(r,m)))+' chacune';
    const s=D.debuts(r,m),l=s.map((a,i)=>KC.poids(r,a,(s[i+1]||KC.TOTAL[r]+1)-1)/KC.VITESSE);
    return `de ${KC.duree(Math.min(...l)).slice(1)} à ${KC.duree(Math.max(...l)).slice(1)}`;
  }
  function nouveau(){
    if(!neuf)neuf={t:TITRES[0],r:mem.r,m:mem.m,parts:40,g:1,gens:0,net:brancher()?'web':'local',cle:''};
    if(!D.modes(neuf.r).includes(neuf.m))neuf.m='juz';
    poser(entete('Nouveau Kamil','#kamil')+`<div class="km-c km-nouveau"><label class="km-l">Titre<input id="km-titre" maxlength="60" value="${esc(neuf.t)}" autocomplete="off"></label>${zones('titres','riwaya','gens','modes','but','acces')}</div><div class="km-bas">${bt('creer',`${ic('qr')} Créer et afficher le QR Code`,'k-or km-g')}<p id="km-resume"></p></div>`);
    peindre();
  }
  const segment=(f,l,v,nom)=>`<div class="km-seg" role="group" aria-label="${nom}">${l.map(([x,t,s])=>bt(f+':'+x,`<b>${t}</b>${s?`<small>${s}</small>`:''}`,'',`aria-pressed="${x===v}"`)).join('')}</div>`;
  const pas=(f,n,t)=>`<div class="km-pas">${bt(f+':-1','−','','aria-label="Moins"')}<output>${t}</output>${bt(f+':1','+','','aria-label="Plus"')}</div>`;
  function peindreNouveau(){
    const n=neuf,l=D.modes(n.r),c=n.gens?D.conseil(n.r,n.gens):'';
    zone('titres',`<div class="km-puces">${TITRES.filter(x=>x!==n.t).map((x,i)=>bt('titre:'+TITRES.indexOf(x),x)).join('')}</div>`);
    zone('riwaya','<h2 class="k-sec">Riwaya</h2>'+segment('riwaya',[['h','Hafs','6 236 versets'],['w','Warsh','6 214 versets']],n.r,'Riwaya'));
    zone('gens',`<h2 class="k-sec">Découpage</h2><div class="km-gens"><span>${n.gens?`Pour ${nb(n.gens,'lecteur')}`:'Combien serez-vous ? <small>facultatif</small>'}</span>${pas('gens',n.gens,n.gens||'–')}</div>`);
    zone('modes',`<div class="km-modes">${l.map(m=>bt('mode:'+m,`<b>${m==='carte'?'Versets':KC.MODES[m][1]}</b><span>${nombre(n.r,m)} parts</span><small>${rythme(n.r,m)}</small>${m===c?'<em>Conseillé</em>':''}`,'',`aria-pressed="${m===n.m}"`)).join('')}</div>${n.m==='carte'?`<div class="km-gens"><span>Autant de parts que vous voulez, de longueur égale, coupées entre deux versets</span>${pas('parts',n.parts,n.parts)}</div>`:''}`);
    zone('but','<h2 class="k-sec">Objectif</h2>'+segment('but',[['un','1 Kamil'],['plusieurs','Plusieurs'],['boucle','En boucle','sans s’arrêter']],n.g===0?'boucle':n.g===1?'un':'plusieurs','Objectif')+(n.g>1?`<div class="km-gens"><span>Un nouveau Kamil s’ouvre dès que le précédent est distribué</span>${pas('g',n.g,n.g)}</div>`:''));
    zone('acces','<h2 class="k-sec">Réseau</h2>'+segment('net',[['web','En ligne','chacun avec son réseau, même à distance'],['local','Sans Internet','sur place, par le Wi-Fi de cet appareil']],n.net,'Réseau'));
    const p=nombre(n.r,n.m);zone('resume',`${n.m==='carte'?p+' parts égales':nb(p,KC.MODES[n.m][0],KC.MODES[n.m][1])} · ${RIWAYA[n.r]} · ${n.g?objectif(n.g):'sans fin'} · ${n.net==='web'?'en ligne':'sans Internet'}`);
  }
  async function creer(){
    if(prise)return;prise=true;
    const n=neuf,t=$('#km-titre').value.trim(),b=$('[data-k=creer]');n.t=t||TITRES[0];b.disabled=true;b.classList.add('km-attend');
    const d={t:n.t,r:n.r,m:n.m,s:D.debuts(n.r,n.m,n.parts),g:n.g},forme=JSON.stringify(d)+n.net;
    // Même clé si l'on réessaie après une coupure : le serveur rend alors le Kamil déjà créé.
    if(n.forme!==forme){n.forme=forme;n.cle=jeton()}
    try{
      if(n.net==='web'&&!await enLigne())throw Error('page');
      const r=await appeler(n.net,'new',{admin:n.cle,...d});if(r.e)throw Error(r.e);
      const e={c:r.c,adm:n.cle,net:n.net,le:Date.now()};recevoir(e,r);mem.liste=mem.liste.filter(x=>x.c!==e.c);mem.liste.push(e);mem.r=n.r;mem.m=n.m==='carte'?'juz':n.m;garder();neuf=null;
      history.replaceState(null,'','#kamil/'+e.c);location.hash=`#kamil/${e.c}/qr`;
    }catch(x){
      if(x.message==='page')feuille(`<h2>La page en ligne ne répond pas</h2><p>Les participants ne pourraient pas ouvrir le QR Code. Vérifiez le réseau de cet appareil, ou lancez le Kamil sans Internet : les téléphones se relieront à son Wi-Fi.</p>${bt('net:local',ic('wifi')+' Continuer sans Internet','k-or')}${bt('fermer','Réessayer plus tard','km-lien')}`);else echouer(x);
      if(b.isConnected){b.disabled=false;b.classList.remove('km-attend')}
    }finally{prise=false}
  }
  // On ne montre pas un QR qui n'ouvrirait rien : la page publique est vérifiée avant.
  const enLigne=async()=>{try{return(await demander('page')).ok}catch{return false}};

  /* Tableau de bord */
  function tableau(){poser(entete('Khatm Kamil','#kamil',`<span id="km-direct"></span>${`<a class="km-rond" href="#kamil/${k.c}/qr" aria-label="Afficher le QR Code">${ic('qr',24)}</a>`}`)+`<div class="km-c km-deux"><div>${zones('hero','note','moi','filtres','liste')}</div><div>${zones('grille','gestion')}</div></div>`)}
  const tourChoisi=()=>{const K=k.K,c=KC.courant(K);return K.rd.some(x=>x[0]===tourVu)?tourVu:c};
  const infos=(n,a)=>{const w=(k.K.who||[]).find(x=>x[0]===n&&x[1]===a),d=(Date.now()-(k.K.recu||Date.now()))/1000;return w?{nom:w[3],pris:w[4]+d,vu:w[5]<0?-1:w[5]+d,pos:w[6]}:null};
  /* Fin estimée : ce qui reste à lire, partagé entre ceux qui lisent en ce moment. */
  function finEstimee(){
    const K=k.K,l=KC.parts(K),m=x=>KC.poids(K.r,x.a,x.b)/KC.VITESSE,cours=l.filter(x=>x.st===1);
    if(!cours.length||!k.adm||K.g===0||!K.o)return '';
    const reste=cours.map(x=>{const w=infos(x.n,x.a);return Math.max(1,m(x)-(w?w.pris/60:0))}),libre=l.filter(x=>!x.st).reduce((o,x)=>o+m(x),0);
    const min=Math.max(...reste,(reste.reduce((a,b)=>a+b,0)+libre)/cours.length);
    return min>720?'':new Date(Date.now()+min*60000).toLocaleTimeString('fr-FR',{hour:'numeric',minute:'2-digit'}).replace(/^0/,'').replace(':',' h ');
  }
  function peindre(){
    if(!root)return;
    if(vue==='nouveau')return peindreNouveau();
    if(!k)return;
    if(!k.K){if(vue==='tableau')zone('hero',`<p class="km-doux">${echec?ERREURS.reseau:'Ouverture du Kamil…'}</p>`);return}
    ({tableau:peindreTableau,qr:peindreQR,tv:peindreTV,lire:peindreLecture,affiche:()=>{}})[vue]();
  }
  function hero(T){
    const K=k.K,c=chef(),f=T.finis===T.total,fin=finEstimee();
    return `${KV.coins()}<div class="k-he"><p class="k-puce">Kamil n° ${T.n} · ${k.net==='local'?'Sur place':'Assemblée'}</p><h2 dir="auto">${esc(K.t)}</h2><progress class="km-jauge" max="100" value="${T.pct}" aria-label="Avancement"></progress><p class="k-cpt"><b>${T.finis}</b> / ${T.total} ${KC.unite(K,2)} ${fem(K)?'terminées':'terminés'}</p><p class="km-sous">${[RIWAYA[K.r],K.k?nb(K.k,'Kamil terminé','Kamils terminés'):'',f?'complet':fin?`fin vers <b>${fin}</b>`:'code '+K.c].filter(Boolean).map(x=>`<span>${x}</span>`).join(' · ')}</p></div>${KV.anneau(T.pct,`${T.finis} / ${T.total}`)}
      <div class="km-deuxb"><a class="k-or" href="#kamil/${K.c}/qr">${ic('qr')} Afficher le QR Code</a><a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Mode Écran TV</a></div>`;
  }
  function carte(x,f){
    const K=k.K,p=KC.portee(K.r,x.a,x.b),w=f&&infos(x.n,x.a),lie=s=>s.split(' ').map(y=>`<span>${y}</span>`).join(' '),d=`data-n="${x.n}" data-a="${x.a}"`;
    let info=`${p.detail} · <span>${KC.temps(K.r,x.a,x.b)}</span>`;
    if(f===0)info+=k.net==='local'?'':' · <span>Sans compte requis</span>';
    if(f&&w)info=`<strong>${esc(w.nom||(w.vu<0?'Sans téléphone':'Un lecteur'))}</strong> · <span>${f===1?'pris '+ilya(w.pris):'terminé'}</span>${f===1&&w.vu>1800?' · <span class="km-alerte">sans nouvelles</span>':f===1&&w.pos>x.a?` · <span>au verset ${KC.ref(K.r,w.pos).join(':')}</span>`:''}`;
    return `<li class="k-carte km-e${f}">${bt('part',`${KV.badge(f===2?'✓':x.u+1)}<span class="k-ct"><b>${KC.titre(K,x.a,x.b)}<i> · </i><bdi>${lie(p.noms)}</bdi></b><small>${x.n!==KC.courant(K)?`Kamil n° ${x.n} · `:''}${info}</small></span>`,'km-corps',d)}${f===0?bt('prendre',`Prendre ${KV.FLECHE}`,'k-prendre',d+` aria-label="Prendre ${KC.titre(K,x.a,x.b)}"`):chef()&&f===1?bt('part','Gérer','km-gerer',d+` aria-label="Gérer ${KC.titre(K,x.a,x.b)}"`):''}</li>`;
  }
  function peindreTableau(){
    const K=k.K,n=tourChoisi(),T=KC.tour(K,n),toutes=KC.parts(K),l=[toutes.filter(x=>!x.st),toutes.filter(x=>x.st===1),T.p.filter(x=>x.st===2)],c=chef(),fini=!l[0].length&&!l[1].length;
    zone('direct',direct());
    if(memo.hero!==hero(T)){const de=avant;zone('hero',`<section class="k-hero${T.pct===100?' km-plein':''}">${hero(T)}</section>`);memo.hero=hero(T);avant=T.pct;const a=$('.kr-arc');if(a&&de!==null&&de!==T.pct){a.style.strokeDasharray=de+' 100';setTimeout(()=>{a.style.strokeDasharray=T.pct+' 100'},60)}}
    zone('note',(k.file&&k.file.length?'<p class="km-note">Pas de réseau : votre lecture sera transmise dès son retour.</p>':'')+(K.note?`<p class="km-note"><b>Message aux lecteurs</b><span dir="auto">${esc(K.note)}</span></p>`:'')+(!K.o&&!K.z?'<p class="km-note"><b>Distribution en pause</b>Personne ne peut prendre de nouvelle part.</p>':'')+(k.net==='local'&&c&&!K.z?noteLocale():'')
      +(fini?`<section class="km-note km-fini">${KV.badge('✓','grand')}<h2>${K.k>1?`${K.k} Kamils complets`:'Le Kamil est complet'}</h2><p>${nb(K.lec||0,'lecteur')}${K.el?' · '+KC.duree(K.el/60).slice(1):''}</p>${c&&!K.z?bt('but+','Ouvrir un Kamil de plus','k-or'):''}${bt('bilan',ic('partage')+' Envoyer le bilan','km-contour')}${cloture()}</section>`:''));
    const m=toutes.filter(x=>x.st===1&&(K.me||[]).some(y=>y[0]===x.n&&y[1]===x.a&&y[3]===1)&&!(k.file||[]).some(f=>f.d.n===x.n&&f.d.a===x.a));
    zone('moi',m.length?`<h2 class="k-sec">Ma lecture en cours</h2><ul class="k-liste">${m.map(x=>KV.carte(K,x,{l:'fr',f:'',mot:'Continuer'}).replace('data-f=""','data-k="lire"')).join('')}</ul>`:'');
    if(!K.z)zone('filtres',`<div class="km-filtres" role="group" aria-label="Parts">${['✨ Libres','En cours','Terminés'].map((x,i)=>bt('filtre:'+i,`${x} (${l[i].length})`,'',`aria-pressed="${filtre===i}"`)).join('')}${c&&l[0].length&&K.m!=='page'?bt('couper',`<span>Par </span>${K.m==='carte'?'part':KC.MODES[K.m][0]} ${ic('bas',16)}`,'km-couper','aria-label="Redécouper les parts libres"'):''}</div>${K.rd.length>1?`<div class="km-puces">${K.rd.map(([y])=>{const t=KC.tour(K,y);return bt('tour:'+y,`Kamil n° ${y} · ${t.pct} %`,'',`aria-pressed="${y===n}"`)}).join('')}</div>`:''}`);else zone('filtres','');
    const v=l[filtre],vide=['Toutes les parts sont prises. Une part rendue apparaîtra ici.','Aucune lecture en cours.','Aucune part terminée pour l’instant.'][filtre];
    zone('liste',K.z||fini&&filtre!==2?'':`<h2 class="k-sec">${['Parts disponibles — choisir en 1 clic','En lecture maintenant','Parts terminées'][filtre]}</h2>${filtre===0&&v.length>1&&K.o?bt('hasard',`✨ Me donner une part libre`,'km-contour km-g'):''}${v.length?`<ul class="k-liste">${v.slice(0,tout?400:filtre?8:5).map(x=>carte(x,filtre)).join('')}</ul>${v.length>(tout?400:filtre?8:5)?bt('tout',`Afficher les ${v.length}`,'km-lien'):''}`:`<p class="km-doux">${vide}</p>`}`);
    zone('grille',`<h2 class="k-sec">Vue d’ensemble des ${T.total>120?'30 Juz':`${T.total} ${KC.unite(K,2)}`}</h2>${KV.grille(K,T,{l:'fr'})}<p class="km-legende"><span class="kg-2"></span>terminé <span class="kg-1"></span>en lecture <span class="kg-0"></span>libre</p>`);
    // La case qui vient de passer au vert s'illumine un instant.
    const f=new Set(T.cases.filter(x=>x.st===2).map(x=>T.n+':'+x.a));if(vus)for(const x of f)if(!vus.has(x)){const e=$(`[data-kg="${x.split(':')[1]}"]`);if(e)e.classList.add('neuf')}vus=f;
    zone('gestion',c?gestion(l):`<h2 class="k-sec">Ce Kamil</h2><div class="km-menu">${ligne('envoyer','partage','Envoyer le lien','à un proche, par WhatsApp')}${ligne('retirer','corbeille','Retirer de cet appareil','le Kamil continue pour les autres')}</div>`);
  }
  const ligne=(f,i,t,s='',o='')=>bt(f,`${ic(i,22)}<span><b>${t}</b>${s?`<small>${s}</small>`:''}</span>${KV.FLECHE}`,'',o);
  const muets=()=>KC.parts(k.K).filter(x=>x.st===1).filter(x=>{const w=infos(x.n,x.a);return w&&w.vu>1800}).length;
  const noteLocale=()=>reseau.port&&reseau.ips.length?'':`<p class="km-note"><b>Le Wi-Fi du Kamil n’est pas ouvert</b>Les téléphones ne peuvent pas encore rejoindre cet appareil.${`<a href="#kamil/${k.c}/qr">Ouvrir le Wi-Fi et le QR Code</a>`}</p>`;
  function gestion(){
    const K=k.K,m=muets();
    return `<h2 class="k-sec">Gérer le Kamil</h2><div class="km-menu">${K.z?'':ligne('message','message','Message à tous les lecteurs',K.note?esc(K.note):'affiché sur chaque téléphone')
      +ligne('but','cible','Objectif',objectif(K.g))+ligne('ouvert',K.o?'pause':'jouer',K.o?'Mettre la distribution en pause':'Reprendre la distribution',K.o?'les lectures en cours continuent':'')
      +ligne('muets','horloge','Libérer les parts sans nouvelles',m?`${nb(m,'part')} depuis plus de 30 min`:'aucune pour l’instant')}${k.net==='web'&&!K.z?ligne('envoyer','partage','Envoyer le lien','par WhatsApp ou autre')+`<a href="#kamil/${K.c}/affiche">${ic('imprimer',22)}<span><b>Affiche et billets à imprimer</b><small>pour l’entrée, ou à distribuer</small></span>${KV.FLECHE}</a>`:''}${ligne('bilan','gens','Envoyer le bilan','parts lues, lecteurs, durée')}${K.z?'':ligne('titre','crayon','Changer le titre')+ligne('clore','fin','Clore le Kamil','fin des prises, prénoms effacés')}${ligne('supprimer','corbeille','Supprimer ce Kamil')}</div>`;
  }

  /* ---- Feuille du bas : une part, un réglage. Le bouton Retour d'Android la ferme. ---- */
  function feuille(h){const f=$('#km-feuille');f.innerHTML=`<div>${h}</div>`;if(!f.open){f.showModal();history.pushState({feuille:1},'')}f.scrollTop=0}
  function fermer(suite){const f=$('#km-feuille');if(!f||!f.open)return suite&&suite();apres=suite||null;history.back()}
  addEventListener('popstate',()=>{const f=root&&$('#km-feuille');if(f&&f.open){f.close();const s=apres;apres=null;if(s)s()}});
  const faire=async(a,d,puis)=>{try{const r=await agir(k,a,d);garder();fermer(()=>{peindre();if(puis)puis(r)});return r}catch(x){echouer(x);battre()}};
  function ficheCase(a){
    const K=k.K,T=KC.tour(K,tourChoisi()),g=KV.groupes(K,T).find(y=>y.a===a);if(!g)return;
    const l=g.l.flatMap(c=>c.l);if(l.length===1)return fichePart(l[0]);
    feuille(`<h2>${T.total>120?'Juz':KC.unite(K,1)} ${g.n}</h2><ul class="k-liste">${l.map(x=>carte(x,x.st)).join('')}</ul>${bt('fermer','Fermer','km-lien')}`);
  }
  function fichePart(x){
    const K=k.K,p=KC.portee(K.r,x.a,x.b),w=infos(x.n,x.a),d=`data-n="${x.n}" data-a="${x.a}"`,c=chef(),b=(f,i,t,z='km-contour')=>bt(f,`${ic(i)} ${t}`,z,d);
    const etat=x.st===0?'Libre':x.st===2?'Terminée'+(w&&w.nom?' par '+esc(w.nom):''):`En lecture${w?` : ${esc(w.nom||(w.vu<0?'personne sans téléphone':'un lecteur'))}, prise ${ilya(w.pris)}${w.vu>=0?`, vue ${ilya(w.vu)}`:''}`:''}`;
    feuille(`${KV.badge(x.st===2?'✓':x.u+1,'grand')}<h2>${KC.titre(K,x.a,x.b)}</h2><p><bdi>${p.noms}</bdi><br><small dir="ltr">${p.exact} · ${KC.temps(K.r,x.a,x.b)} · Kamil n° ${x.n}</small></p><p class="km-etat km-e${x.st}">${etat}</p>${w&&x.st===1&&w.pos>x.a?`<p><small>Lecture arrivée au verset ${KC.ref(K.r,w.pos).join(':')}</small></p>`:''}
      ${x.st===0?(K.o?b('prendre','livre','La lire maintenant','k-or'):'')+(c?b('donner','gens','La donner à quelqu’un sans téléphone')+b('faite','fin','Déjà lue : la marquer terminée'):'')
        :x.st===1&&c?b('faite','fin','Marquer terminée','k-or')+b('liberer','jouer','Remettre la part à disposition'):x.st===2&&c?b('liberer','jouer','La remettre à lire'):''}${bt('fermer','Fermer','km-lien')}`);
  }
  const trouver=(n,a)=>KC.parts(k.K).find(x=>x.n===n&&x.a===a);
  async function prendre(d){
    if(prise)return;prise=true;
    try{const r=await agir(k,'take',{...d,q:jeton(),nom:mem.nom});garder();const[n,a]=r.part;fermer(()=>{location.hash=`#kamil/${k.c}/lire/${n}/${a}`})}
    catch(x){fermer(()=>{echouer(x);battre()})}finally{prise=false}
  }
  function redecouper(){
    const K=k.K,l=KC.parts(K).filter(x=>!x.st),actuel=l.length,choix=D.modes(K.r).filter(m=>m!=='carte').map(m=>{const s=D.debuts(K.r,m).filter(y=>l.some(x=>y>x.a&&y<=x.b));return[m,s,l.reduce((o,x)=>o+1+s.filter(y=>y>x.a&&y<=x.b).length,0)]}).filter(x=>x[2]>actuel&&x[1].length<=1000).sort((a,b)=>a[2]-b[2]);
    feuille(`<h2>Des parts plus courtes</h2><p>Les ${nb(actuel,'part libre','parts libres')} seront redécoupées. Les parts prises ou lues ne bougent pas.</p>${choix.map(([m,,n])=>bt('coupe:'+m,`<b>${KC.MODES[m][1]}</b> <small>${n} parts libres</small>`,'km-contour')).join('')||'<p>Les parts libres sont déjà au plus court.</p>'}${bt('fermer','Fermer','km-lien')}`);
  }
  // L'invocation imprimée à la fin du mushaf, pour ceux qui veulent la lire ensemble.
  const cloture=()=>{const h=typeof Mushaf!=='undefined'&&Mushaf.cloture();return h?`<a class="km-contour" href="${h}">Lire l’invocation de clôture</a>`:''};
  const bilan=()=>{const K=k.K,T=KC.tour(K,KC.courant(K)),u=`${T.finis} / ${T.total} ${KC.unite(K,2)}`,l=K.lec||new Set((K.who||[]).filter(w=>w[2]===2).map(w=>w[3])).size;return `${K.t}\n${T.pct===100||K.k?`${nb(Math.max(K.k,1),'Kamil complet','Kamils complets')} (${RIWAYA[K.r]})`:`${u} terminés (${RIWAYA[K.r]})`}${K.lec?`\n${nb(K.lec,'lecteur')}`:''}${K.el?`\nDurée : ${KC.duree(K.el/60).slice(1)}`:''}`};
  const invitation=()=>`${k.K.t}\nPrenez une part du Coran et lisez-la, sans application ni compte :\n${lien()}`;
  const partager=(t,png)=>demander('partager',{texte:t,...(png?{png}:{})}).catch(echouer);

  /* QR plein écran */
  function ecranQR(){poser(`<div class="km-qr">${KV.coins()}${entete('',`#kamil/${k.c}`,'<span id="km-direct"></span>')}${zones('qr')}</div>`);if(k.net==='local'&&k.adm&&!reseau.port)ouvrirServeur()}
  function peindreQR(){
    const K=k.K,l=lien(),T=KC.tour(K,KC.courant(K)),libres=KC.parts(K).filter(x=>!x.st).length;zone('direct',direct());
    const code=(t,q,s)=>`<figure><h2>${t}</h2><div class="k-qr">${q}</div><figcaption>${s}</figcaption></figure>`;
    const tete=`<div class="km-cote"><p class="k-puce">Kamil n° ${T.n} · ${RIWAYA[K.r]}</p><h1 dir="auto">${esc(K.t)}</h1></div>`;
    if(k.net==='web')return zone('qr',`${tete}<div class="km-codes">${code('Scannez pour prendre une part',KamilQR.svg(l),`<span class="k-code">${K.c}</span><small>${esc(court(BASE))}</small>`)}</div><div class="km-cote"><p class="km-vie"><b>${libres}</b> ${libres>1?'parts libres':'part libre'} · <b>${T.finis}</b> / ${T.total} terminées</p>
      <div class="km-actes">${bt('envoyer',ic('partage')+' Envoyer','km-verre')}<a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Écran TV</a><a class="km-verre" href="#kamil/${K.c}/affiche">${ic('imprimer')} Imprimer</a>${bt('copier',ic('copier')+' Copier','km-verre')}</div></div>`);
    const w=reseau.wifi,ip=reseau.ips,e=reseau.erreur;
    zone('qr',`${tete}${l?`<div class="km-codes">${w?code('1. Rejoindre le Wi-Fi',KamilQR.svg(qrWifi(w)),`<b>${esc(w.ssid)}</b><small>Clé : ${esc(w.cle)}</small>`):''}${code(w?'2. Ouvrir le Kamil':'Ouvrir le Kamil',KamilQR.svg(l),`<span class="k-code">${K.c}</span><small>${esc(court(adresse()))}</small>`)}</div>`:''}<div class="km-cote">${l?`<p class="km-vie">${w?'« Pas d’accès à Internet » s’affiche ? Répondez <b>Rester connecté</b>.':'Chaque téléphone doit être sur <b>le même Wi-Fi</b> que cet appareil.'}</p>${ip.length>1?`<div class="km-puces">${ip.map((x,i)=>bt('ip:'+i,esc(court(x.url)),'',`aria-pressed="${ip[reseau.choix]===x}"`)).join('')}</div>`:''}`:`<p class="km-vie">${reseau.port?'Cet appareil n’est relié à aucun Wi-Fi. Créez celui du Kamil, ou rejoignez celui du lieu.':'Ouverture…'}</p>`}
      ${e?`<p class="km-vie km-alerte" role="alert">${e}</p>`:''}<div class="km-actes">${w?bt('wifi-',ic('wifi')+' Arrêter ce Wi-Fi','km-verre'):bt('wifi+',ic('wifi')+(reseau.essai?' Création du Wi-Fi…':' Créer le Wi-Fi du Kamil'),l?'km-verre':'k-or',reseau.essai?'disabled':'')}${l?`<a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Écran TV</a>`:''}${bt('reglages',ic('globe')+' Réglages Wi-Fi','km-verre')}${bt('ips','Actualiser','km-verre')}</div>
      <p class="km-petit">Cet appareil distribue les parts, même écran éteint : ne fermez pas TURÂTH avant la fin. Un téléphone accepte une dizaine d’appareils à la fois ; avec une borne Wi-Fi, bien davantage. Une fois sa part ouverte, chacun peut lire puis revenir valider.</p></div>`);
  }

  /* Écran TV : cet appareil relié à une télé, ou l'adresse ouverte dans le navigateur de la télé. */
  let repos=0;
  function tv(){poser(`<div class="km-tv" id="km-tele"></div><div class="km-tv-b">${bt('sortir',ic('retour')+' Quitter','km-verre')}${bt('tele',ic('tv')+' Afficher sur une télé','km-verre')}</div>`);reveiller();if(k.net==='local'&&k.adm&&!reseau.port)ouvrirServeur()}
  // Les deux boutons s'effacent d'eux-mêmes ; un appui sur l'écran les ramène.
  function reveiller(){const b=$('.km-tv-b');if(!b)return;b.classList.remove('km-cache');clearTimeout(repos);repos=setTimeout(()=>b.classList.add('km-cache'),6000)}
  for(const x of['pointerdown','keydown'])document.addEventListener(x,()=>{if(vue==='tv'&&root)reveiller()});
  const surTele=()=>feuille(`<h2>Afficher sur une télé</h2>${bt('diffuser',ic('tv')+' Recopier cet écran','k-or')}<p>Smart View, Chromecast ou un câble HDMI conviennent.</p>${adresse()?`<p>Ou ouvrez cette adresse dans le navigateur de la télé :</p><p class="km-adr" dir="ltr">${esc(court(adresse()))}/#${k.c}/tv</p>`:''}${bt('fermer','Fermer','km-lien')}`);
  function peindreTV(){
    const K=k.K,T=KC.tour(K,tourChoisi()),l=lien();
    const w=reseau.wifi,pas=k.net==='local';
    zone('tele',KV.tele(K,T,{l:'fr',titre:!l?'Wi-Fi à ouvrir sur cet appareil':pas&&w?'2. Ouvrir le Kamil':pas?'Sur le même Wi-Fi, scannez':'',wifi:pas&&w&&l?`<div class="kt-p"><h2>1. Rejoindre le Wi-Fi</h2><div class="k-qr">${KamilQR.svg(qrWifi(w))}</div><p><b>${esc(w.ssid)}</b><br>clé ${esc(w.cle)}</p></div>`:'',qr:l?KamilQR.svg(l):'',lien:esc(court(adresse())),t:mot,off:echec>1,fin:finEstimee()}));
    const f=new Set(T.cases.filter(x=>x.st===2).map(x=>T.n+':'+x.a));if(vus)for(const x of f)if(!vus.has(x)){const e=$(`#km-tele [data-kg="${x.split(':')[1]}"]`);if(e)e.classList.add('neuf')}vus=f;
  }

  /* Affiche et billets */
  function dessin(){const K=k.K,n=K.s.length;return KamilAffiche.affiche({titre:K.t,sous:`Riwaya ${RIWAYA[K.r]} · ${n} ${KC.unite(K,2)}${K.m==='sourate'?'':` · environ ${KC.duree(moyenne(K.r,K.m,n)).slice(1)} ${fem(K)?'chacune':'chacun'}`}`,lien:lien(),adresse:court(BASE),code:K.c})}
  function affiche(){
    if(!k.K||k.net!=='web')return location.replace('#kamil/'+k.c);
    const l=KC.parts(k.K).filter(x=>!x.st);
    poser(entete('Affiche et billets',`#kamil/${k.c}`)+`<div class="km-c km-deux km-papiers"><div><h2 class="k-sec">Affiche pour l’entrée</h2><div class="km-feuillet">${dessin()}</div>${bt('imprimer:affiche',ic('imprimer')+' Imprimer l’affiche','k-or km-g')}${bt('image',ic('partage')+' Envoyer l’image','km-contour km-g')}</div><div><h2 class="k-sec">Billets à découper</h2><p class="km-doux">Un billet par part libre. Son QR ouvre directement cette part.</p><div class="km-feuillet km-apercu">${KamilAffiche.billets(k.K,l.slice(0,4),lien())}</div>${l.length?bt('imprimer:billets',`${ic('imprimer')} Imprimer ${nb(Math.min(l.length,240),'billet')}`,'k-or km-g'):''}${l.length>240?'<p class="km-doux">Les 240 premiers, pour ne pas gaspiller le papier.</p>':''}</div></div>`);
  }
  const papier=()=>document.getElementById('km-papier')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'km-papier'}));
  const ranger=()=>{document.body.classList.remove('km-imprime');const e=document.getElementById('km-papier');if(e)e.remove()};
  async function imprimer(q){
    const l=KC.parts(k.K).filter(x=>!x.st).slice(0,240);papier().innerHTML=q==='affiche'?dessin():KamilAffiche.billets(k.K,l,lien());document.body.classList.add('km-imprime');
    try{await demander('imprimer',{nom:(q==='affiche'?'Affiche - ':'Billets - ')+k.K.t})}catch(x){echouer(x)}
  }
  // L'affiche devient une image à envoyer : dessin SVG, puis PNG.
  const image=()=>new Promise((oui,non)=>{const i=new Image;i.onload=()=>{const c=document.createElement('canvas');c.width=1080;c.height=1527;c.getContext('2d').drawImage(i,0,0,1080,1527);oui(c.toDataURL('image/png').split(',')[1])};i.onerror=()=>non(Error('bad'));i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(dessin().replace('<svg ','<svg width="1080" height="1527" '))});

  /* ---- Lecture d'une part, textes embarqués ---- */
  const position=()=>`${k.c}:${arg[0]}:${arg[1]}`,ref=i=>KC.ref(k.K.r,i).join(':');
  const fichier=async f=>{const r=await fetch(`kamil/site/t/${f}.txt`);if(!r.ok)throw Error('reseau');return r.text()};
  async function lecture(){
    const x=k.K&&trouver(...arg);if(!x)return location.replace('#kamil/'+k.c);
    arg=[x.n,x.a,x.b];const p=KC.portee(k.K.r,x.a,x.b);
    poser(`<div class="km-lt"><a class="km-rond" href="#kamil/${k.c}" aria-label="Retour">${ic('retour',24)}</a><div><b>${KC.titre(k.K,x.a,x.b)}</b><small><bdi>${p.noms}</bdi> · ${RIWAYA[k.K.r]}</small></div>${bt('taille:-1','A−','','aria-label="Texte plus petit"')}${bt('taille:1','A+','','aria-label="Texte plus grand"')}<i id="km-avance"></i></div><article id="km-texte" class="km-lecture" data-t="${mem.taille}"><p class="km-doux">Ouverture du texte…</p></article><div class="km-lb">${zones('etat','fin')}</div>`);
    peindre();
    // La même part sur la page imprimée, si son livret est sur l'appareil ou en ligne.
    if(k.K.r==='w'&&typeof Mushaf!=='undefined')Mushaf.lien(...KC.ref('w',x.a),'w',KC.ref('w',x.b)).then(y=>{const e=$('#km-texte');if(y&&e&&vue==='lire')e.insertAdjacentHTML('beforebegin',`<a class="km-contour km-imprimee" href="${y.h}"><span>Lire sur la page du mushaf${y.manque?`<small>livret à télécharger, ${y.manque}</small>`:''}</span></a>`)});
    try{const v=await KC.versets(k.K.r,x.a,x.b,fichier);if(vue!=='lire'||!$('#km-texte'))return;texte=KC.lecture(k.K.r,x.a,x.b,v)+`<p class="km-doux">Texte : ${k.K.r==='h'?'Tanzil, Hafs':'KFGQPC, Warsh'}</p>`;$('#km-texte').innerHTML=texte;const q=(mem.pos||{})[position()],e=q>x.a&&$(`[data-i="${q}"]`);if(e)e.scrollIntoView({block:'center'})}
    catch{if($('#km-texte'))$('#km-texte').innerHTML=`<p class="km-note">Texte indisponible. Lisez ces versets dans votre Coran : <b dir="ltr">${p.exact}</b></p>`}
  }
  function peindreLecture(){
    const moi=(k.K.me||[]).some(y=>y[0]===arg[0]&&y[1]===arg[1]);
    zone('etat',choixFin?`<p>Lu jusqu’au verset ${ref(choixFin)}<small>Touchez le dernier verset que vous avez lu.</small></p>`:!moi?'<p>Cette part n’est plus à votre nom. Vous pouvez la lire, et la terminer si personne d’autre ne l’a prise.</p>':'');
    zone('fin',choixFin?bt('annuler','Annuler','km-contour')+bt('valider','Valider','k-or')+bt('rendre','Je n’ai rien lu : rendre la part','km-lien'):bt('arret','Je m’arrête ici','km-contour')+bt('termine',KV.COCHE+'J’ai terminé ma lecture','k-vert'));
  }
  function ici(){for(const y of[.45,.3,.6,.2]){const e=document.elementFromPoint(innerWidth/2,innerHeight*y),v=e&&e.closest('[data-i]');if(v)return+v.dataset.i}return 0}
  const marquer=()=>{for(const e of root.querySelectorAll('#km-texte [data-i]'))e.classList.toggle('lu',!!choixFin&&+e.dataset.i<=choixFin)};
  let dernier=0;
  addEventListener('scroll',()=>{
    if(vue!=='lire'||!root)return;const h=document.documentElement.scrollHeight-innerHeight,a=$('#km-avance');if(a)a.style.width=(h<40?100:Math.min(100,scrollY/h*100))+'%';
    if(Date.now()-dernier>700&&!choixFin){dernier=Date.now();const i=ici();if(i){mem.pos=mem.pos||{};mem.pos[position()]=i;garder()}}
  },{passive:true});
  function finir(){
    differer('done',{n:arg[0],a:arg[1],b:arg[2]});for(const y of k.K.me||[])if(y[0]===arg[0]&&y[1]===arg[1])y[3]=2;
    delete(mem.pos||{})[position()];garder();dire('Votre lecture est comptée.');location.hash='#kamil/'+k.c;
  }
  function relayer(i){
    if(i===arg[2])return finir();
    differer('back',i?{n:arg[0],a:arg[1],at:i}:{n:arg[0],a:arg[1]});k.K.me=(k.K.me||[]).filter(y=>!(y[0]===arg[0]&&y[1]===arg[1]));
    delete(mem.pos||{})[position()];garder();dire(i?'Merci. La suite est proposée à un autre lecteur.':'La part est de nouveau libre.');location.hash='#kamil/'+k.c;
  }

  /* ---- Gestes ---- */
  const GESTES={
    fermer:()=>fermer(),
    creer,titre(v){if(v===undefined)return feuille(`<h2>Titre du Kamil</h2><form id="km-ft"><input name="v" maxlength="60" value="${esc(k.K.t)}" aria-label="Titre" required><button class="k-or">Enregistrer</button></form>${bt('fermer','Annuler','km-lien')}`);neuf.t=TITRES[v];$('#km-titre').value=neuf.t;peindreNouveau()},
    riwaya(v){neuf.t=$('#km-titre').value;neuf.r=v;if(!D.modes(v).includes(neuf.m))neuf.m='juz';peindreNouveau()},
    mode(v){neuf.m=v;peindreNouveau()},
    gens(v){const n=neuf.gens;neuf.gens=Math.max(0,Math.min(1000,n+v*(n>=100?20:n>=30?10:n>=10||n===10&&v>0?5:n<2&&v>0?2-n:1)));if(neuf.gens<2)neuf.gens=0;else{neuf.m=D.conseil(neuf.r,neuf.gens)}neuf.parts=Math.max(2,neuf.gens||40);peindreNouveau()},
    parts(v){const n=neuf.parts;neuf.parts=Math.max(2,Math.min(1000,n+v*(n>=200?20:n>=60?5:1)));peindreNouveau()},
    but(v){if(v===undefined)return ficheBut();neuf.g=v==='boucle'?0:v==='un'?1:Math.max(2,neuf.g);peindreNouveau()},
    g(v){neuf.g=Math.max(2,Math.min(1000,neuf.g+v));peindreNouveau()},
    net(v){const relance=$('#km-feuille').open;neuf.net=v;fermer(()=>{peindreNouveau();if(relance)creer()})},
    filtre(v){filtre=v;tout=false;peindre()},tour(v){tourVu=v;peindre()},tout(){tout=true;peindre()},
    hasard:()=>prendre({}),prendre:(_,d)=>prendre({n:d.n,a:d.a}),
    lire:(_,d)=>{location.hash=`#kamil/${k.c}/lire/${d.n}/${d.a}`},
    part(_,d){const x=trouver(d.n,d.a);if(x)fichePart(x)},
    faite:(_,d)=>faire('mark',{n:d.n,a:d.a,st:2}),liberer:(_,d)=>faire('mark',{n:d.n,a:d.a,st:0}),
    donner:(_,d)=>feuille(`<h2>À qui donner cette part ?</h2><p>Pour une personne sans téléphone, qui lira dans son Coran.</p><form id="km-fd" data-n="${d.n}" data-a="${d.a}"><input name="v" maxlength="24" placeholder="Prénom (facultatif)" aria-label="Prénom" autocomplete="off"><button class="k-or">Donner la part</button></form>${bt('fermer','Annuler','km-lien')}`),
    couper:redecouper,coupe:v=>faire('cut',{s:D.debuts(k.K.r,v)}),
    message:()=>feuille(`<h2>Message à tous les lecteurs</h2><form id="km-fm"><textarea name="v" maxlength="140" rows="3" aria-label="Message" placeholder="Ex. Rassemblement après la prière du soir.">${esc(k.K.note)}</textarea><button class="k-or">Envoyer</button></form>${bt('fermer','Annuler','km-lien')}`),
    ouvert:()=>faire('open',{o:k.K.o?0:1}),
    'g+':()=>faire('goal',{g:k.K.g+1}),'g-':()=>faire('goal',{g:k.K.g-1}),'g0':()=>faire('goal',{g:0}),'g1':()=>faire('goal',{g:Math.max(1,...k.K.rd.map(x=>x[0]))}),
    'but+':()=>faire('goal',{g:k.K.g?Math.max(k.K.g,...k.K.rd.map(x=>x[0]))+1:0}),
    muets:()=>feuille(`<h2>Parts sans nouvelles</h2><p>Le téléphone du lecteur n’a plus donné signe depuis un moment. S’il termine malgré tout, sa lecture comptera.</p>${[15,30,60,180].map(m=>bt('libere:'+m,`Libérer celles sans nouvelles depuis ${m<60?m+' min':m/60+' h'}`,'km-contour')).join('')}${bt('fermer','Fermer','km-lien')}`),
    libere:v=>faire('free',{min:v},r=>dire(r.nb?nb(r.nb,'part libérée','parts libérées')+'.':'Aucune part à libérer.')),
    envoyer:()=>partager(invitation()),bilan:()=>partager(bilan()),
    copier:()=>demander('copier',{texte:lien()}).then(()=>dire('Lien copié.')).catch(echouer),
    clore:()=>feuille(`<h2>Clore ce Kamil ?</h2><p>Plus personne ne pourra prendre ni valider de part. Les prénoms sont effacés ; le bilan reste.</p>${bt('close','Clore le Kamil','k-or')}${bt('fermer','Annuler','km-lien')}`),close:()=>faire('close',{},()=>{if(k.net==='local')arreterReseau()}),
    supprimer:()=>feuille(`<h2>Supprimer ce Kamil ?</h2><p>Il disparaît pour tous les participants, tout de suite et définitivement.</p>${bt('delete','Supprimer','k-or')}${bt('fermer','Annuler','km-lien')}`),
    async delete(){const e=k;try{await agir(e,'delete')}catch(x){if(x.message!=='code')return echouer(x)}mem.liste=mem.liste.filter(x=>x!==e);garder();if(e.net==='local')arreterReseau();fermer(()=>{location.hash='#kamil'})},
    retirer(){mem.liste=mem.liste.filter(x=>x!==k);garder();location.hash='#kamil'},
    'wifi+':creerWifi,async 'wifi-'(){await demander('wifi',{marche:false}).catch(()=>{});reseau.wifi=null;ouvrirServeur()},ip(v){reseau.choix=v;peindre()},ips:ouvrirServeur,reglages:()=>demander('reglages').catch(echouer),
    sortir:()=>history.back(),tele:surTele,diffuser:()=>demander('diffuser').catch(()=>dire('Ouvrez « Smart View » ou « Diffuser » dans les réglages rapides de l’appareil.')),imprimer,async image(){try{partager(invitation(),await image())}catch(x){echouer(x)}},
    taille(v){mem.taille=Math.max(0,Math.min(6,mem.taille+v));garder();$('#km-texte').dataset.t=mem.taille},
    arret(){choixFin=(mem.pos||{})[position()]||ici()||arg[1];marquer();peindreLecture()},annuler(){choixFin=0;marquer();peindreLecture()},valider:()=>relayer(choixFin),rendre:()=>relayer(0),
    termine(){const h=document.documentElement.scrollHeight-innerHeight,i=ici();if(!i||h<40||scrollY/h>.93)return finir();feuille(`<h2>Avez-vous tout lu ?</h2><p>Sur cet écran, vous êtes au verset ${ref(i)}. Si vous lisez dans votre propre Coran, confirmez simplement.</p>${bt('oui','Oui, j’ai terminé','k-vert')}${bt('fermer','Continuer','km-lien')}`)},
    oui:()=>fermer(finir)
  };
  const ficheBut=()=>{const g=k.K.g,n=Math.max(...k.K.rd.map(x=>x[0]));feuille(`<h2>Objectif</h2><p>Un nouveau Kamil s’ouvre dès que toutes les parts du précédent sont prises.</p><p class="km-gros">${objectif(g)}</p>${bt('g+',g?'Un Kamil de plus':'S’arrêter au Kamil en cours','km-contour').replace(g?'':'data-k="g+"',g?'':'data-k="g1"')}${g>n?bt('g-','Un Kamil de moins','km-contour'):''}${g?bt('g0','En boucle, sans s’arrêter','km-contour'):''}${bt('fermer','Fermer','km-lien')}`)};
  document.addEventListener('click',ev=>{
    if(!root||!root.contains(ev.target))return;
    const g=ev.target.closest('[data-kg]');if(g&&vue==='tableau')return ficheCase(+g.dataset.kg);
    const v=choixFin&&ev.target.closest('#km-texte [data-i]');if(v){choixFin=+v.dataset.i;marquer();return peindreLecture()}
    const b=ev.target.closest('[data-k]');if(!b||b.disabled)return;
    const [f,x]=b.dataset.k.split(':');if(Object.hasOwn(GESTES,f))GESTES[f](x===undefined||isNaN(x)?x:+x,{n:+b.dataset.n,a:+b.dataset.a});
  });
  document.addEventListener('submit',ev=>{
    if(!root||!root.contains(ev.target))return;ev.preventDefault();const f=ev.target,v=f.elements.v&&f.elements.v.value.trim();
    if(f.id==='km-joindre')joindre(f.elements.c.value);
    else if(f.id==='km-fd')faire('give',{n:+f.dataset.n,a:+f.dataset.a,nom:v});
    else if(f.id==='km-fm')faire('edit',{note:v});
    else if(f.id==='km-ft')faire('edit',{t:v});
  });
  document.addEventListener('input',ev=>{if(vue==='nouveau'&&ev.target.id==='km-titre')neuf.t=ev.target.value});

  /* Carte de l'accueil : le Kamil en cours, ou l'invitation à en créer un. */
  function raccourci(){
    charger();const e=mem.liste.filter(x=>x.K&&!x.K.z&&!x.fini).sort((a,b)=>b.le-a.le)[0],a=e&&apercu(e);
    return `<a class="km-raccourci" href="#kamil${e?'/'+e.c:''}">${e?KV.anneau(a.pct):KV.badge('ختم')}<span><strong>${e?esc(e.K.t):'Khatm Kamil'}</strong><small>${e?a.ligne:'Le Coran lu en assemblée'}</small></span>${KV.FLECHE}</a>`;
  }
  return{page,mount,raccourci,actif:()=>vue};
})();
