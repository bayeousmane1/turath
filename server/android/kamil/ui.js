/* Khatm Kamil dans l'application : créer, montrer le QR, suivre les parts en direct, lire la sienne, projeter, imprimer. */
const Kamil=(()=>{
  const CLE='turath.kamil.1',SUR_PLACE='turath.kamil.local.1',BASE='__BASE__';
  const D=KamilDecoupages.make(KAMIL_BORNES),{esc}=KC,RIWAYA={h:'Hafs',w:'Warsh'};
  const TITRES=['Grand Kamil du Daara','Kamil du Magal','Kamil du Gamou','Kamil de Ramadan','Kamil de la famille'];
  const ERREURS={code:'Ce Kamil n’existe plus.',admin:'Cet appareil n’est pas l’organisateur de ce Kamil.',closed:'Ce Kamil est clos.',paused:'La distribution est en pause.',many:'Vous avez déjà dix parts en cours. Terminez-en une d’abord.',
    taken:'Cette part vient d’être prise. Choisissez-en une autre.',none:'Toutes les parts sont prises.',lost:'Cette part ne vous est plus attribuée.',busy:'Le service est très demandé en ce moment. Réessayez un peu plus tard.',trop:'Trop de Kamils créés en ce moment. '+(window.TurathWeb?'Réessayez un peu plus tard.':'Choisissez « Sans Internet », ou réessayez plus tard.'),
    bad:'Demande refusée : vérifiez le titre (pas de lien) et le découpage.',nom:'L’organisateur demande votre nom.',appli:'Aucune application de cet appareil ne peut le faire.',pont:'Cette fonction demande l’application Android.',reseau:'Pas de réseau. Réessayez dans un instant.',wifi:'Le Wi-Fi du Kamil n’a pas pu démarrer.'};
  const MOTS={kamil:'Kamil n°',hafs:'Hafs',warsh:'Warsh',hors:'Hors ligne',direct:'En direct',complet:'Le Kamil est complet',lecteurs:n=>n+(n>1?' lecteurs':' lecteur'),tele:'Scannez pour prendre une part',regarder:'Scannez pour suivre la lecture',
    scanner:'Scannez avec l’appareil photo. Sans application, sans compte.',ou:'ou ouvrez',etats:['Libres','En lecture','Terminées'],fin:'Fin estimée vers',libre:'libre',encours:'en lecture',termine:'terminé'};
  const mot=(c,n)=>typeof MOTS[c]==='function'?MOTS[c](n):MOTS[c];
  const DESSINS={retour:'M15 5l-7 7 7 7',plus:'M12 5v14M5 12h14',qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4z',tv:'M3 5h18v11H3zM8 20h8M12 16v4',partage:'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',imprimer:'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
    message:'M4 5h16v11H10l-5 4v-4H4z',cible:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',pause:'M8 5v14M16 5v14',jouer:'M7 5l12 7-12 7z',horloge:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2',crayon:'M4 20l4-1L19 8l-3-3L5 16z',fin:'M5 13l5 5L19 7',
    corbeille:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',bas:'M6 9l6 6 6-6',wifi:'M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9.500 16.500a4 4 0 0 1 5 0M12 20h.01',copier:'M9 9h11v11H9zM5 15H4V4h11v1',livre:'M12 6c-3-2-6-2-8-1v13c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1zM12 6v13',gens:'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',coche:'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13.500 17l2.500 2.500 4.500-5',main:'M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 6.500-5.500 6.500S6.500 18.500 5 15l-1-2.500c.8-1.200 2.300-1 3 0l1 1.500',cloche:'M6 17v-6a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21.500h4',tel:'M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z',loupe:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
    whatsapp:'M4 20l1.200-3.800a8 8 0 1 1 3 2.900zM9 9c0 3 3 6 6 6l1-1.600-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200l.8-1-1-2z',globe:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'};
  const ic=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DESSINS[n]}"/></svg>`;
  const bt=(f,x,c='',o='')=>`<button type="button" data-k="${f}" class="${c}" ${o}>${x}</button>`;

  let mem=null,locaux={},root=null,vue='',k=null,arg=[],memo={},horloge=0,occupe=false,echec=0,battements=0;
  let filtre=0,tout=false,tourVu=0,avant=null,vus=null,texte=null,choixFin=0,apres=null,neuf=null,prise=false,qui=-1,cherche='',demande=null,arretVoulu=0,marque=null,tard='';
  const $=s=>root&&root.querySelector(s);
  const lireCle=(c,d)=>{try{return JSON.parse(localStorage.getItem(c))||d}catch{return d}};
  const ecrire=(c,v)=>{try{localStorage.setItem(c,JSON.stringify(v));return true}catch{return false}};
  const jeton=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g,'-').replace(/\//g,'_');
  function charger(){
    if(mem)return;
    mem=Object.assign({dev:jeton(),nom:'',tel:'',i:1,av:0,r:'h',m:'juz',taille:2,liste:[]},lireCle(CLE,{}));locaux=lireCle(SUR_PLACE,{});
    // Après un arrêt brutal, les dernières secondes peuvent manquer : un numéro jamais donné évite qu'un téléphone se croie à jour.
    for(const K of Object.values(locaux))for(const x of['v','l','pv'])K[x]=(K[x]||0)+100;
    for(const e of mem.liste)if(e.K){delete e.K.who;delete e.K.recu}
    moteur=KamilMoteur.service(locaux);garder();veiller();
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
      if(m.op==='decision')return decider(m);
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
  const ecran=()=>{if(brancher())envoyer({i:0,op:'ecran',veille:vue==='tv'||vue==='qr'||vue==='lire'||!!reseau.port,tv:vue==='tv',clair:vue==='qr',kamil:root&&k&&k.adm?k.c:''})};

  /* ---- Demandes : au serveur en ligne, ou au moteur de cet appareil ---- */
  async function appeler(net,a,d){
    if(net==='local'){const r=moteur(a,d);garderLocaux();return r}
    return JSON.parse((await demander('rpc',{b:JSON.stringify({p_action:a,p_data:d})})).r);
  }
  async function agir(e,a,d={}){
    const s=e.adm&&suivi(e),r=await appeler(e.net,a,{c:e.c,dev:mem.dev,...(s?{admin:e.adm,d:1,p:s.p}:{}),...(e.K&&(!s||s.who)?{v:e.K.v,l:e.K.l}:{}),...d});
    if(r.e){if(r.e==='code')e.perdu=1;throw Object.assign(Error(r.e),{refus:1})}
    if(!r.gone)recevoir(e,r);
    return r;
  }
  /* Suivi des lecteurs (noms, téléphones, dernier signe) : en mémoire vive seulement, jamais enregistré sur l'appareil. */
  const suivis=new WeakMap,suivi=e=>{let s=suivis.get(e);if(!s)suivis.set(e,s={who:null,gens:{},p:0});return s};
  function recevoir(e,r){
    // Réseau lent : une réponse plus ancienne que la précédente ne remplace rien.
    if(e.net==='web'&&e.K&&r.v<e.K.v)return;
    const t=Date.now(),date=x=>x<0?0:t-x*1000;
    if(e.K)delete e.K.ap;e.K={...KC.fusion(e.K,r)};for(const x of['who','gens','p','suite','part','dem','nb','recu'])delete e.K[x];
    if(!e.adm)return;
    const s=suivi(e);
    if(r.who){
      const connues=s.who,st=[0,1,3][e.K.av];if(!r.suite||!connues)s.who={};
      for(const w of r.who){
        const c=w[0]+':'+w[1],x=connues&&connues[c];if(!w[2]){delete s.who[c];continue}
        // Une prise ou une demande d'un lecteur, que l'organisateur n'a pas encore vue passer.
        if(connues&&st&&w[2]===st&&w[8]&&w[7]!==e.K.no&&!(x&&x.no===w[7]))(s.neuves=s.neuves||[]).push(c);
        s.who[c]={st:w[2],nom:w[3],pris:date(w[4]),vu:w[5]<0?-1:date(w[5]),pos:w[6],no:w[7]||0,seul:w[8]};
      }
    }
    if(e.K.z)s.gens={};
    for(const g of r.gens||[])s.gens[g[0]]={cle:String(g[0]),no:g[0],nom:g[1],tel:g[2],vu:date(g[4]),ap:date(g[5]),rep:g[6],repT:date(g[7])};
    if(r.p>s.p)s.p=r.p;
  }
  const chef=()=>!!(k&&k.adm);
  const fem=K=>['sourate','page','carte'].includes(K.m);
  // Une fin de lecture ou un relais ne se perd pas : la demande attend le retour du réseau.
  const differer=(a,d)=>{(k.file=k.file||[]).push({a,d});garder()};
  async function vider(e){
    while(e.file&&e.file.length){
      const f=e.file[0];
      // Serveur très demandé : la demande attendra son tour, sans retenir les suivantes.
      try{await agir(e,f.a,f.d)}catch(x){if(x.message==='busy'){e.file.push(e.file.shift());garder();return}if(!x.refus)throw x}
      e.file.shift();garder();
    }
  }
  async function battre(){
    clearTimeout(horloge);const e=k;if(!e||!root)return;
    if(document.hidden&&vue!=='tv'){horloge=setTimeout(battre,15000);return}
    if(!occupe){
      occupe=true;battements++;
      try{await vider(e);await agir(e,'state',{...(e.adm&&battements%5===0?{w:vue==='lecteurs'?2:1}:{}),...(vue==='lire'&&arg.length?{pos:(mem.pos||{})[position()]||arg[1]}:{})});echec=0;e.maj=Date.now()}
      catch(x){if(x.refus&&x.message==='code'){occupe=false;return absent(e)}echec++}
      occupe=false;garder();if(e!==k||!root)return;
    }
    peindre();appelRecu();confiees();annoncer();clearTimeout(horloge);
    horloge=setTimeout(battre,e.net==='local'?1200:echec?Math.min(20000,1500*2**Math.min(echec,4)):vue==='lire'?30000:e.K&&e.K.z?30000:e.adm?2000:4000);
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
    try{charger();const q=JSON.parse(m.b);if(q&&q.p_action!=='new'&&typeof q.p_data==='object'){r=moteur(q.p_action,q.p_data);garderLocaux();if(q.p_action==='take')horsEcran(q.p_data,r)}}catch{}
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
    (f&&f.open?f:document.body).append(e);e.textContent=t;e.classList.toggle('km-haut',!!$('.km-marque,.km-bandeau'));e.classList.add('on');clearTimeout(dit);dit=setTimeout(()=>e.classList.remove('on'),5200);
  }
  const echouer=x=>dire(ERREURS[x&&x.message]||ERREURS.reseau);
  const zone=(id,h)=>{if(memo[id]!==h){memo[id]=h;const e=$('#km-'+id);if(e)e.innerHTML=h}};
  const zones=(...l)=>l.map(x=>`<div id="km-${x}"></div>`).join('');
  const poser=h=>{memo={};root.innerHTML=h+'<div id="km-bandeau"></div><dialog class="km-f" id="km-feuille"></dialog>';$('#km-feuille').addEventListener('cancel',ev=>{ev.preventDefault();fermer()});$('#km-feuille').addEventListener('click',ev=>{if(ev.target===ev.currentTarget)fermer()})};
  const entete=(t,vers,droite='')=>`<div class="km-t"><a class="km-rond" href="${vers}" aria-label="Retour">${ic('retour',24)}</a><h1>${t}</h1>${droite}</div>`;
  const direct=()=>`<span class="k-direct${echec>1||k.K&&k.K.z?' k-off':''}"><i></i>${k.K&&k.K.z?'Clos':echec>1?'Hors ligne':'En direct'+(k.K&&k.K.n?' · '+k.K.n:'')}</span>`;
  // Réseau perdu : dire depuis quand les chiffres n'ont plus bougé, et que la lecture continue quand même.
  const arret=()=>{
    if(echec<2||k.net!=='web'||!k.K||k.K.z)return '';
    const h=k.maj?heure(k.maj):'';
    return `Chiffres arrêtés${h?h.includes(', ')?' le '+h.replace(', ',' à '):' à '+h:''}. Les lecteurs peuvent continuer : tout se remettra à jour au retour du réseau.`;
  };
  const noteArret=c=>{const a=arret();return a?`<p class="${c} km-arret" role="status">${a}</p>`:''};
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
    if(e!==k){avant=null;vus=null;tourVu=0;tout=false;filtre=0;echec=0;qui=-1;cherche='';tard=''}marque=null;
    k=e||null;vue=a==='nouveau'?'nouveau':!e?'accueil':['qr','tv','affiche','lire','lecteurs'].includes(b)?b:'tableau';
    if(a&&a!=='nouveau'&&!e)return location.replace('#kamil');
    document.body.classList.toggle('km-seul',['tv','lire','qr'].includes(vue));ranger();
    ({accueil,nouveau,tableau,qr:ecranQR,tv,affiche,lire:lecture,lecteurs})[vue]();
    ecran();veiller();window.scrollTo(0,0);if(k){peindre();battre()}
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
      <h2 class="k-sec">Rejoindre un Kamil</h2><form class="km-code" id="km-joindre"><label for="km-c">Code à six signes affiché sous le QR</label><div><input id="km-c" name="c" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="k-vert">Rejoindre</button></div></form>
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

  /* Nouveau : une seule question d'abord, « Combien serez-vous ? », qui règle le découpage ; le reste est déjà choisi, un seul appui suffit. */
  /* Venu de la fiche d'une séance pour créer son Kamil : le repère qu'elle a laissé, valable trente minutes, dit laquelle.
     Le Kamil en ligne créé ici y ramène ; la séance le rattache alors toute seule et efface son repère. Un Kamil sans Internet ne se rattache pas. */
  const pourSeance=()=>{
    try{
      const r=JSON.parse(sessionStorage.getItem('turath.seance.retour')),depuis=r?Date.now()-r.t:-1;
      return r&&r.k==='k'&&typeof r.id==='string'&&/^[a-z0-9]{6,12}$/.test(r.id)&&typeof r.n==='string'&&r.n.trim()&&depuis>=0&&depuis<30*60000?r:null;
    }catch{return null}
  };
  // Le pas d'avant est d'ordinaire la fiche elle-même : y revenir ne laisse aucun écran en double. Sinon, la fiche prend la place de cet écran.
  const versSeance=id=>{
    const but='#seance/'+id,arrive=()=>{removeEventListener('hashchange',arrive);clearTimeout(garde);if(location.hash!==but)location.replace(but)},garde=setTimeout(arrive,600);
    addEventListener('hashchange',arrive);history.back();
  };
  const titreDuJour=()=>'Kamil du '+new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}).replace(' 1 ',' 1er ');
  const moyenne=(r,m,n)=>KC.poids(r,1,KC.TOTAL[r])/KC.VITESSE/n;
  const nombre=(r,m)=>m==='carte'?neuf.parts:D.debuts(r,m).length;
  function rythme(r,m){
    if(m!=='sourate')return KC.duree(moyenne(r,m,nombre(r,m)))+' chacune';
    const s=D.debuts(r,m),l=s.map((a,i)=>KC.poids(r,a,(s[i+1]||KC.TOTAL[r]+1)-1)/KC.VITESSE);
    return `de ${KC.duree(Math.min(...l)).slice(1)} à ${KC.duree(Math.max(...l)).slice(1)}`;
  }
  function nouveau(){
    const s=pourSeance();
    // Pour une séance, le Kamil prend d'abord son nom : on peut le changer.
    if(!neuf)neuf={t:s?s.n.trim().slice(0,60):'',r:mem.r,m:mem.m,parts:40,g:1,gens:0,i:mem.i,av:mem.av,net:brancher()?'web':'local',cle:''};
    if(!D.modes(neuf.r).includes(neuf.m))neuf.m='juz';
    poser(entete('Nouveau Kamil','#kamil')+`<div class="km-c km-nouveau">${s?zones('seance'):''}${zones('gens')}<label class="km-l">Titre<input id="km-titre" maxlength="60" value="${esc(neuf.t)}" placeholder="Ex. ${TITRES[0]}" autocomplete="off"></label>${zones('titres','riwaya','modes','but','noms','avis','acces')}</div><div class="km-bas">${bt('creer','<span id="km-va"></span>','k-or km-g')}<p id="km-resume"></p></div>`);
    peindre();
  }
  const segment=(f,l,v,nom)=>`<div class="km-seg" role="group" aria-label="${nom}">${l.map(([x,t,s])=>bt(f+':'+x,`<b>${t}</b>${s?`<small>${s}</small>`:''}`,'',`aria-pressed="${x===v}"`)).join('')}</div>`;
  const pas=(f,n,t)=>`<div class="km-pas">${bt(f+':-1','−','','aria-label="Moins"')}<output>${t}</output>${bt(f+':1','+','','aria-label="Plus"')}</div>`;
  const NOMS=[[1,'Nom','vous savez qui lit quoi'],[2,'Nom et téléphone','pour joindre chacun'],[0,'Sans nom','un numéro par lecteur']];
  const AVIS=[[0,'Libre','chacun prend la sienne'],[1,'Je suis prévenu','à chaque part prise'],[2,'Je valide','j’accepte ou je refuse']];
  function peindreNouveau(){
    const n=neuf,l=D.modes(n.r),c=n.gens?D.conseil(n.r,n.gens):'',s=pourSeance();
    zone('seance',s?`<p class="km-doux km-seance" role="note">${n.net==='web'?`Ce Kamil sera rattaché à votre séance <bdi>« ${esc(s.n)} »</bdi>. Vous y reviendrez dès qu’il sera créé.`:`Un Kamil sans Internet ne peut pas être rattaché à votre séance <bdi>« ${esc(s.n)} »</bdi>. Pour le rattacher, choisissez « En ligne » plus bas.`}</p>`:'');
    zone('va',`${ic('qr')} ${s&&n.net==='web'?'Créer et revenir à la séance':'Créer et afficher le QR Code'}`);
    zone('titres',`<div class="km-puces">${TITRES.filter(x=>x!==n.t).map((x,i)=>bt('titre:'+TITRES.indexOf(x),x)).join('')}</div>`);
    zone('riwaya','<h2 class="k-sec">Riwaya</h2>'+segment('riwaya',[['h','Hafs','6 236 versets'],['w','Warsh','6 214 versets']],n.r,'Riwaya'));
    // Ici la durée se rapporte au découpage nommé, comme sur l'affiche : « chacun » pour des Juz ou des Hizb, « chacune » pour des pages.
    zone('gens',`<div class="km-gens"><span class="km-l">Combien <span class="km-ins">serez-vous ?</span></span>${pas('gens',n.gens,n.gens||'–')}</div><div class="km-puces km-combien" role="group" aria-label="Combien serez-vous ?">${[10,30,50,100].map(x=>bt('combien:'+x,x,'',`aria-pressed="${n.gens===x}"`)).join('')}</div>${c?`<p class="km-doux km-conseil">Découpage conseillé : ${nombre(n.r,c)} ${KC.MODES[c][1]}, ${KC.duree(moyenne(n.r,c,nombre(n.r,c)))} ${fem({m:c})?'chacune':'chacun'}.</p>`:''}`);
    zone('modes',`<h2 class="k-sec">Découpage</h2><div class="km-modes">${l.map(m=>bt('mode:'+m,`<b>${m==='carte'?'Versets':KC.MODES[m][1]}</b><span>${nombre(n.r,m)} parts</span><small>${rythme(n.r,m)}</small>${m===c?'<em>Conseillé</em>':''}`,'',`aria-pressed="${m===n.m}"`)).join('')}</div>${n.m==='carte'?`<div class="km-gens"><span>Autant de parts que vous voulez, de longueur égale, coupées entre deux versets</span>${pas('parts',n.parts,n.parts)}</div>`:''}`);
    zone('but','<h2 class="k-sec">Objectif</h2>'+segment('but',[['un','1 Kamil'],['plusieurs','Plusieurs'],['boucle','En boucle','sans s’arrêter']],n.g===0?'boucle':n.g===1?'un':'plusieurs','Objectif')+(n.g>1?`<div class="km-gens"><span>Un nouveau Kamil s’ouvre dès que le précédent est distribué</span>${pas('g',n.g,n.g)}</div>`:''));
    zone('noms','<h2 class="k-sec">Suivi des lecteurs</h2>'+segment('noms',NOMS,n.i,'Suivi des lecteurs'));
    zone('avis','<h2 class="k-sec">Prise des parts</h2>'+segment('avis',AVIS,n.av,'Prise des parts'));
    // Le Kamil sans Internet passe par le Wi-Fi que seule l'application Android sait ouvrir : dans l'édition iPhone, il n'est pas proposé.
    if(!window.TurathWeb)zone('acces','<h2 class="k-sec">Réseau</h2>'+segment('net',[['web','En ligne','chacun avec son réseau, même à distance'],['local','Sans Internet','sur place, par le Wi-Fi de cet appareil']],n.net,'Réseau'));
    const p=nombre(n.r,n.m);zone('resume',`${n.m==='carte'?p+' parts égales':nb(p,KC.MODES[n.m][0],KC.MODES[n.m][1])} · ${RIWAYA[n.r]} · ${n.g?objectif(n.g):'sans fin'} · ${n.net==='web'?'en ligne':'sans Internet'}`);
  }
  async function creer(){
    if(prise)return;prise=true;
    const n=neuf,t=$('#km-titre').value.trim(),b=$('[data-k=creer]');n.t=t;b.disabled=true;b.classList.add('km-attend');
    // Sans titre, le Kamil porte la date du jour plutôt qu'un nom que personne n'a choisi.
    const d={t:t||titreDuJour(),r:n.r,m:n.m,s:D.debuts(n.r,n.m,n.parts),g:n.g,i:n.i,av:n.av},forme=JSON.stringify(d)+n.net;
    // Même clé si l'on réessaie après une coupure : le serveur rend alors le Kamil déjà créé.
    if(n.forme!==forme){n.forme=forme;n.cle=jeton()}
    try{
      if(n.net==='web'&&!await enLigne())throw Error('page');
      const r=await appeler(n.net,'new',{admin:n.cle,...d});if(r.e)throw Error(r.e==='busy'?'trop':r.e);
      const e={c:r.c,adm:n.cle,net:n.net,le:Date.now()};recevoir(e,r);mem.liste=mem.liste.filter(x=>x.c!==e.c);mem.liste.push(e);mem.r=n.r;mem.i=n.i;mem.av=n.av;mem.m=n.m==='carte'?'juz':n.m;garder();neuf=null;veiller();
      const s=e.net==='web'&&pourSeance();
      history.replaceState(null,'','#kamil/'+e.c);if(s)versSeance(s.id);else location.hash=`#kamil/${e.c}/qr`;
    }catch(x){
      if(x.message==='page')feuille(`<h2>La page en ligne ne répond pas</h2><p>Les participants ne pourraient pas ouvrir le QR Code. Vérifiez le réseau de cet appareil${window.TurathWeb?'':', ou lancez le Kamil sans Internet : les téléphones se relieront à son Wi-Fi'}.</p>${window.TurathWeb?'':bt('net:local',ic('wifi')+' Continuer sans Internet','k-or')}${bt('fermer','Réessayer plus tard','km-lien')}`);else echouer(x);
      if(b.isConnected){b.disabled=false;b.classList.remove('km-attend')}
    }finally{prise=false}
  }
  // On ne montre pas un QR qui n'ouvrirait rien : la page publique est vérifiée avant.
  const enLigne=async()=>{try{return(await demander('page')).ok}catch{return false}};

  /* Tableau de bord */
  function tableau(){poser(entete('Khatm Kamil','#kamil',`<span id="km-direct"></span>${`<a class="km-rond" href="#kamil/${k.c}/qr" aria-label="Afficher le QR Code">${ic('qr',24)}</a>`}`)+`<div class="km-c km-deux"><div>${zones('arret','hero','demandes','suivi','note','moi','filtres','liste')}</div><div>${zones('grille','gestion')}</div></div>${zones('marque')}`)}
  const tourChoisi=()=>{const K=k.K,c=KC.courant(K);return K.rd.some(x=>x[0]===tourVu)?tourVu:c};
  const depuis=t=>(Date.now()-t)/1000;
  const infos=(n,a)=>{const s=k.adm&&suivi(k),w=s&&s.who&&s.who[n+':'+a],g=w&&s.gens[w.no];return w?{no:w.no,seul:w.seul,nom:g?g.nom:w.nom,pris:depuis(w.pris),vu:w.vu<0?-1:depuis(Math.max(w.vu,g?g.vu:0)),pos:w.pos}:null};
  const nomDe=p=>p.no&&p.no===k.K.no?'Vous':p.nom?`<bdi>${esc(p.nom)}</bdi>`:p.no?'Lecteur '+p.no:p.sans||p.vu===-1?'Personne sans téléphone':'Un lecteur';
  const heure=t=>{const d=new Date(t),h=d.toLocaleTimeString('fr-FR',{hour:'numeric',minute:'2-digit'}).replace(/^0(?=\d)/,'').replace(':',' h ');return d.toDateString()===new Date().toDateString()?h:d.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})+', '+h};
  /* Fin estimée : ce qui reste à lire, partagé entre ceux qui lisent en ce moment. */
  function finEstimee(){
    const K=k.K,l=KC.parts(K),m=x=>KC.poids(K.r,x.a,x.b)/KC.VITESSE,cours=l.filter(x=>x.st===1);
    if(!cours.length||!k.adm||K.g===0||!K.o)return '';
    const reste=cours.map(x=>{const w=infos(x.n,x.a);return Math.max(1,m(x)-(w?w.pris/60:0))}),libre=l.filter(x=>!x.st).reduce((o,x)=>o+m(x),0);
    const min=Math.max(...reste,(reste.reduce((a,b)=>a+b,0)+libre)/cours.length);
    return min>720?'':heure(Date.now()+min*60000).split(', ').pop();
  }
  function peindre(){
    if(!root)return;
    if(vue==='nouveau')return peindreNouveau();
    if(!k)return;
    if(!k.K){if(vue==='tableau')zone('hero',`<p class="km-doux">${echec?'Pas de réseau. Nouvel essai…':'Ouverture du Kamil…'}</p>`);return}
    ({tableau:peindreTableau,qr:peindreQR,tv:peindreTV,lire:peindreLecture,lecteurs:peindreLecteurs,affiche:()=>{}})[vue]();
    bandeau();
  }
  function hero(T){
    const K=k.K,c=chef(),f=T.finis===T.total,fin=finEstimee();
    return `${KV.coins()}<div class="k-he"><p class="k-puce">Kamil n° ${T.n} · ${k.net==='local'?'Sur place':'Assemblée'}</p><h2 dir="auto">${esc(K.t)}</h2><progress class="km-jauge" max="100" value="${T.pct}" aria-label="Avancement"></progress><p class="k-cpt"><b>${T.finis}</b> / ${T.total} ${KC.unite(K,2)} ${fem(K)?'terminées':'terminés'}</p><p class="km-sous">${[RIWAYA[K.r],K.k?nb(K.k,'Kamil terminé','Kamils terminés'):'',f?'complet':K.du&&!K.z?`à terminer avant <b>${heure(K.du*6e4)}</b>`:'',f?'':fin?`fin vers <b>${fin}</b>`:K.du?'':'code '+K.c].filter(Boolean).map(x=>`<span>${x}</span>`).join(' · ')}</p></div>${KV.anneau(T.pct,`${T.finis} / ${T.total}`)}
      <div class="km-deuxb"><a class="k-or" href="#kamil/${K.c}/qr">${ic('qr')} Afficher le QR Code</a><a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Mode Écran TV</a></div>`;
  }
  function carte(x,f){
    const K=k.K,p=KC.portee(K.r,x.a,x.b),w=f&&infos(x.n,x.a),dem=x.st===3,lie=s=>s.split(' ').map(y=>`<span>${y}</span>`).join(' '),d=`data-n="${x.n}" data-a="${x.a}"`;
    const titre=`${KC.titre(K,x.a,x.b)}<i> · </i><bdi>${lie(p.noms)}</bdi>`,court=`${KC.titre(K,x.a,x.b)} · ${p.noms}`,tour=x.n!==KC.courant(K)?`Kamil n° ${x.n} · `:'';
    // Une part prise ou lue : le nom d'abord, puis ce que lit cette personne.
    const corps=f&&w?`<b>${nomDe(w)}</b><small>${tour}${court}</small><small><span>${dem?'demandé '+ilya(w.pris):f===1?'pris '+ilya(w.pris):'terminé'}</span>${dem?'':f===1&&w.vu>1800?' · <span class="km-alerte">sans nouvelles</span>':f===1&&w.pos>x.a?` · <span>au verset ${KC.ref(K.r,w.pos).join(':')}</span>`:''}</small>`
      :`<b>${titre}</b><small>${tour}${p.detail} · <span>${KC.temps(K.r,x.a,x.b)}</span>${f===0&&k.net!=='local'?' · <span>Sans compte requis</span>':''}</small>`;
    return `<li class="k-carte km-e${f}">${bt('part',`${KV.badge(f===2?'✓':x.u+1)}<span class="k-ct">${corps}</span>`,'km-corps',d)}${f===0?bt('prendre',`${aDemander()?'Demander':'Prendre'} ${KV.FLECHE}`,'k-prendre',d+` aria-label="${aDemander()?'Demander':'Prendre'} ${KC.titre(K,x.a,x.b)}"`):chef()&&f===1?bt('part',dem?'Répondre':'Gérer','km-gerer',d+` aria-label="${dem?'Répondre pour':'Gérer'} ${KC.titre(K,x.a,x.b)}"`):''}</li>`;
  }
  // Mes parts en cours, sauf celles dont la fin attend encore le réseau.
  const miennes=()=>KC.parts(k.K).filter(x=>x.st===1&&(k.K.me||[]).some(y=>y[0]===x.n&&y[1]===x.a&&y[3]===1)&&!(k.file||[]).some(f=>f.d.n===x.n&&f.d.a===x.a));
  // L'organisateur a choisi de valider : ici, on demande une part au lieu de la prendre.
  const aDemander=()=>k.K.av===2&&!k.adm;
  const enAttente=()=>k.adm?[]:KC.parts(k.K).filter(x=>x.st===3&&(k.K.me||[]).some(y=>y[0]===x.n&&y[1]===x.a&&y[3]===3));
  function peindreTableau(){
    const K=k.K,n=tourChoisi(),T=KC.tour(K,n),toutes=KC.parts(K),l=[toutes.filter(x=>!x.st),toutes.filter(x=>x.st%2),T.p.filter(x=>x.st===2)],c=chef(),fini=!l[0].length&&!l[1].length;
    zone('direct',direct());zone('arret',noteArret('km-note'));
    if(memo.hero!==hero(T)){const de=avant;zone('hero',`<section class="k-hero${T.pct===100?' km-plein':''}">${hero(T)}</section>`);memo.hero=hero(T);avant=T.pct;const a=$('.kr-arc');if(a&&de!==null&&de!==T.pct){a.style.strokeDasharray=de+' 100';setTimeout(()=>{a.style.strokeDasharray=T.pct+' 100'},60)}}
    zone('demandes',c&&!K.z?carteDemandes()+carteNouvelles():'');
    zone('suivi',c&&!K.z?resumeLecteurs():'');
    zone('note',(K.ap&&!K.z?`<section class="km-note km-appel"><b>L’organisateur vous fait signe</b>${K.ap[1]?`<span dir="auto">${esc(K.ap[1])}</span>`:''}${bt('repondre','Répondre','k-or')}</section>`:'')+(k.file&&k.file.some(f=>f.d.n)?'<p class="km-note">Pas de réseau : votre lecture sera transmise dès son retour.</p>':'')+(K.note?`<p class="km-note"><b>Message aux lecteurs</b><span dir="auto">${esc(K.note)}</span></p>`:'')+(!K.o&&!K.z?'<p class="km-note"><b>Distribution en pause</b>Personne ne peut prendre de nouvelle part.</p>':'')+(k.net==='local'&&c&&!K.z?noteLocale():'')
      +(fini?`<section class="km-note km-fini">${KV.badge('✓','grand')}<h2>${K.k>1?`${K.k} Kamils complets`:'Le Kamil est complet'}</h2><p>${nb(K.lec||0,'lecteur')}${K.el?' · '+KC.duree(K.el/60).slice(1):''}</p>${c&&!K.z?bt('but+','Ouvrir un Kamil de plus','k-or'):''}${bt('bilan',ic('partage')+' Envoyer le bilan','km-contour')}${cloture()}</section>`:''));
    const m=miennes(),d=enAttente();
    zone('moi',(d.length?`<section class="km-note km-attente"><b>En attente de l’accord de l’organisateur</b>${d.map(x=>`<p><span><strong>${KC.titre(K,x.a,x.b)}</strong><small><bdi>${KC.portee(K.r,x.a,x.b).noms}</bdi></small></span>${bt('retracter','Annuler','km-contour',`data-n="${x.n}" data-a="${x.a}" aria-label="Annuler ma demande pour ${KC.titre(K,x.a,x.b)}"`)}</p>`).join('')}</section>`:'')+(m.length?`<h2 class="k-sec">Ma lecture en cours</h2><ul class="k-liste">${m.map(x=>KV.carte(K,x,{l:'fr',f:'',mot:'Continuer'}).replace('data-f=""','data-k="lire"')).join('')}</ul>`:''));
    if(!K.z)zone('filtres',`<div class="km-filtres" role="group" aria-label="Parts">${['✨ Libres','En cours','Terminés'].map((x,i)=>bt('filtre:'+i,`${x} (${l[i].length})`,'',`aria-pressed="${filtre===i}"`)).join('')}${c&&l[0].length&&K.m!=='page'?bt('couper',`<span>Par </span>${K.m==='carte'?'part':KC.MODES[K.m][0]} ${ic('bas',16)}`,'km-couper','aria-label="Redécouper les parts libres"'):''}</div>${K.rd.length>1?`<div class="km-puces">${K.rd.map(([y])=>{const t=KC.tour(K,y);return bt('tour:'+y,`Kamil n° ${y} · ${t.pct} %`,'',`aria-pressed="${y===n}"`)}).join('')}</div>`:''}`);else zone('filtres','');
    const v=l[filtre],vide=['Toutes les parts sont prises. Une part rendue apparaîtra ici.','Aucune lecture en cours.','Aucune part terminée pour l’instant.'][filtre];
    zone('liste',K.z||fini&&filtre!==2?'':`<h2 class="k-sec">${['Parts disponibles — choisir en 1 clic','En lecture maintenant','Parts terminées'][filtre]}</h2>${filtre===0&&v.length>1&&K.o?bt('hasard',aDemander()?'✨ Demander une part libre':'✨ Me donner une part libre','km-contour km-g'):''}${v.length?`<ul class="k-liste">${v.slice(0,tout?400:filtre?8:5).map(x=>carte(x,filtre)).join('')}</ul>${v.length>(tout?400:filtre?8:5)?bt('tout',`Afficher les ${v.length}`,'km-lien'):''}`:`<p class="km-doux">${vide}</p>`}`);
    if(K.z)marque=null;
    zone('grille',`<div class="km-tg"><h2 class="k-sec">Vue d’ensemble des ${T.total>120?'30 Juz':`${T.total} ${KC.unite(K,2)}`}</h2>${c&&!K.z?bt('marquer',marque?'Annuler':ic('coche',18)+' Marquer','km-contour'):''}</div>${marque?'<p class="km-doux km-consigne">Touchez une ou plusieurs cases, puis choisissez en bas de l’écran.</p>':''}${KV.grille(K,T,{l:'fr'})}<p class="km-legende"><span class="kg-2"></span>terminé <span class="kg-1"></span>en lecture ${T.cases.some(x=>x.dem)?'<span class="kg-1 kg-d"></span>demandé ':''}<span class="kg-0"></span>libre</p>`);
    for(const e of root.querySelectorAll('#km-grille [data-kg]')){const oui=!!marque&&marque.has(+e.dataset.kg);e.classList.toggle('km-choisi',oui);if(marque)e.setAttribute('aria-pressed',oui);else e.removeAttribute('aria-pressed')}
    zone('marque',barreMarque());
    // La case qui vient de passer au vert s'illumine un instant.
    const f=new Set(T.cases.filter(x=>x.st===2).map(x=>T.n+':'+x.a));if(vus)for(const x of f)if(!vus.has(x)){const e=$(`[data-kg="${x.split(':')[1]}"]`);if(e)e.classList.add('neuf')}vus=f;
    zone('gestion',c?gestion(l):`<h2 class="k-sec">Ce Kamil</h2><div class="km-menu">${K.i&&!K.z?ligne('nom','crayon','Mon nom',mem.nom?esc(mem.nom):'demandé par l’organisateur'):''}${ligne('envoyer','partage','Envoyer le lien','à un proche, par WhatsApp')}${ligne('retirer','corbeille','Retirer de cet appareil','le Kamil continue pour les autres')}</div>`);
  }
  const ligne=(f,i,t,s='',o='')=>bt(f,`${ic(i,22)}<span><b>${t}</b>${s?`<small>${s}</small>`:''}</span>${KV.FLECHE}`,'',o);
  const muets=()=>KC.parts(k.K).filter(x=>x.st===1).filter(x=>{const w=infos(x.n,x.a);return w&&w.vu>1800}).length;
  const noteLocale=()=>reseau.port&&reseau.ips.length?'':`<p class="km-note"><b>Le Wi-Fi du Kamil n’est pas ouvert</b>Les téléphones ne peuvent pas encore rejoindre cet appareil.${`<a href="#kamil/${k.c}/qr">Ouvrir le Wi-Fi et le QR Code</a>`}</p>`;
  function gestion(){
    const K=k.K,m=muets();
    return `<h2 class="k-sec">Gérer le Kamil</h2><div class="km-menu">${K.z?'':ligne('message','message','Message à tous les lecteurs',K.note?esc(K.note):'affiché sur chaque téléphone')
      +ligne('limite','horloge','Heure limite',K.du?'avant '+heure(K.du*6e4):'aucune')+ligne('noms','gens','Nom des lecteurs',['non demandé','demandé à chacun','demandé, avec le téléphone'][K.i||0])+ligne('avis','main','Prise des parts',['libre','libre, et vous êtes prévenu','avec votre accord'][K.av||0])+ligne('but','cible','Objectif',objectif(K.g))+ligne('marquer:1','coche','Marquer des parts','données de la main à la main, déjà lues ou libres')+ligne('ouvert',K.o?'pause':'jouer',K.o?'Mettre la distribution en pause':'Reprendre la distribution',K.o?'les lectures en cours continuent':'')
      +ligne('muets','corbeille','Libérer les parts sans nouvelles',m?`${nb(m,'part')} depuis plus de 30 min`:'aucune pour l’instant')}${k.net==='web'&&!K.z?ligne('envoyer','partage','Envoyer le lien','par WhatsApp ou autre')+`<a href="#kamil/${K.c}/affiche">${ic('imprimer',22)}<span><b>Affiche et billets à imprimer</b><small>pour l’entrée, ou à distribuer</small></span>${KV.FLECHE}</a>`:''}${ligne('bilan','partage','Envoyer le bilan','où en est la lecture, qui lit quoi')}${K.z?'':ligne('titre','crayon','Changer le titre')+ligne('clore','fin','Clore le Kamil','fin des prises, noms effacés')}${ligne('supprimer','corbeille','Supprimer ce Kamil')}</div>`;
  }

  /* ---- Feuille du bas : une part, un réglage. Le bouton Retour d'Android la ferme. ---- */
  function feuille(h){const f=$('#km-feuille');f.innerHTML=`<div>${h}</div>`;if(!f.open){f.showModal();history.pushState({feuille:1},'')}f.scrollTop=0}
  function fermer(suite){const f=$('#km-feuille');if(!f||!f.open)return suite&&suite();apres=suite||null;history.back()}
  addEventListener('popstate',()=>{const f=root&&$('#km-feuille');if(f&&f.open){f.close();const s=apres;apres=null;if(s)s()}});
  const faire=async(a,d,puis)=>{try{const r=await agir(k,a,d);garder();veiller();fermer(()=>{peindre();if(puis)puis(r)});return r}catch(x){echouer(x);battre()}};
  function ficheCase(a){
    const K=k.K,T=KC.tour(K,tourChoisi()),g=KV.groupes(K,T).find(y=>y.a===a);if(!g)return;
    const l=g.l.flatMap(c=>c.l);if(l.length===1)return fichePart(l[0]);
    feuille(`<h2>${T.total>120?'Juz':KC.unite(K,1)} ${g.n}</h2><ul class="k-liste">${l.map(x=>carte(x,x.st)).join('')}</ul>${bt('fermer','Fermer','km-lien')}`);
  }
  // Ce que la fiche montre : le statut de la part et le numéro de son lecteur. Une part qui change pendant qu'elle est ouverte reste telle quelle.
  const tenue=(x,w)=>`data-s="${x.st}" data-w="${w?w.no:0}"`;
  const marquerUne=(d,st)=>faire('mark',{lot:[[d.n,d.a,d.s,d.w]],st},r=>{if(!r.nb)dire('Cette part vient de changer : rien n’a été modifié.')});
  function fichePart(x){
    const K=k.K,p=KC.portee(K.r,x.a,x.b),w=infos(x.n,x.a),d=`data-n="${x.n}" data-a="${x.a}" ${tenue(x,w)}`,c=chef(),b=(f,i,t,z='km-contour')=>bt(f,`${ic(i)} ${t}`,z,d);
    if(c&&x.st===1){const g=gens().find(q=>q.enc.some(y=>y.n===x.n&&y.a===x.a));if(g)return ficheLecteur(g,x)}
    if(c&&x.st===3&&w)return feuille(`${KV.badge(initiales(w),'grand')}<h2>${nomDe(w)} demande ${KC.titre(K,x.a,x.b)}</h2><p><bdi>${p.noms}</bdi><br><small>${KC.temps(K.r,x.a,x.b)} · demandé ${ilya(w.pris)}</small></p>${bt('accepter','Accepter','k-or',d+` data-p="${w.no}"`)}${bt('refuser','Refuser','km-contour',d+` data-p="${w.no}"`)}${b('confier','gens','La confier à quelqu’un d’autre')}${bt('fermer','Fermer','km-lien')}`);
    const etat=x.st===3?'Demandée':x.st===0?'Libre':x.st===2?'Terminée'+(w?' · '+nomDe(w):''):'En lecture';
    feuille(`${KV.badge(x.st===2?'✓':x.u+1,'grand')}<h2>${KC.titre(K,x.a,x.b)}</h2><p><bdi>${p.noms}</bdi><br><small dir="ltr">${p.exact} · ${KC.temps(K.r,x.a,x.b)} · Kamil n° ${x.n}</small></p><p class="km-etat km-e${x.st===3?1:x.st}">${etat}</p>
      ${x.st===0?(K.o?b('prendre','livre',aDemander()?'La demander':'La lire maintenant','k-or'):'')+(c?b('confier','gens','La confier à quelqu’un')+b('faite','fin','Déjà lue : la marquer terminée'):''):x.st===2&&c?b('liberer','jouer','La remettre à lire'):''}${bt('fermer','Fermer','km-lien')}`);
  }
  const trouver=(n,a)=>KC.parts(k.K).find(x=>x.n===n&&x.a===a);
  const identite=()=>({nom:mem.nom,...(k.K.i===2?{tel:mem.tel}:{})});
  async function prendre(d){
    if(prise)return;if(k.K.i&&[...mem.nom].length<2)return ficheNom(d);
    prise=true;
    try{
      const r=await agir(k,'take',{...d,q:jeton(),...identite()}),[n,a]=r.part||r.dem,c=n+':'+a;
      if(r.dem){k.dm=(k.dm||[]).concat(c);garder();fermer(()=>{peindre();scrollTo(0,0);dire('Demande envoyée. Vous pourrez lire dès l’accord de l’organisateur.')})}
      else{k.pr=(k.pr||[]).concat(c);garder();veiller();fermer(()=>{location.hash=`#kamil/${k.c}/lire/${n}/${a}`})}
    }
    catch(x){if(x.message==='nom')ficheNom(d);else fermer(()=>{echouer(x);battre()})}finally{prise=false}
  }
  // Demandé une fois, gardé sur cet appareil ; « d » est la part voulue, prise dès que le nom est écrit.
  function ficheNom(d){
    demande=d||null;
    feuille(`<h2>Votre nom</h2><p>L’organisateur le voit à côté de votre part, et peut l’annoncer à l’assemblée. Il est effacé à la fin du Kamil.</p><form id="km-fn"><label class="km-l">Nom et prénom<input name="nom" maxlength="32" autocomplete="name" autocapitalize="words" value="${esc(mem.nom)}"></label>${k.K.i===2?`<label class="km-l">Téléphone (facultatif)<input name="tel" type="tel" maxlength="22" autocomplete="tel" dir="ltr" value="${esc(mem.tel||(KC.indicatif()&&'+'+KC.indicatif()+' '))}"></label><p class="km-doux">Pour que l’organisateur puisse vous joindre. Lui seul le voit.</p>`:''}<button class="k-or">${d?'Continuer et prendre la part':'Enregistrer'}</button></form>${bt('fermer','Annuler','km-lien')}`);
  }
  async function nommer(f){
    const nom=f.elements.nom.value.replace(/\s+/g,' ').trim(),x=f.elements.tel?f.elements.tel.value.replace(/[^\d+]/g,''):'',tel=x==='+'+KC.indicatif()||x==='+'?'':x;
    if([...nom].length<2)return dire('Écrivez votre nom : au moins deux lettres.');
    if(tel&&!/^\+?\d{6,15}$/.test(tel))return dire('Ce numéro semble incomplet. Corrigez-le, ou laissez vide.');
    mem.nom=nom;if(f.elements.tel)mem.tel=tel;garder();const d=demande;demande=null;
    if(d)prendre(d);else faire('name',identite(),()=>dire('Votre nom est enregistré.'));
  }

  /* Ce que l'organisateur décide pour cet appareil : demande acceptée ou non, part confiée. Celles prises ici sont déjà dans k.pr. */
  function confiees(){
    if(!k||!k.K||k.adm)return;
    const cle=x=>x[0]+':'+x[1],me=k.K.me||[],l=me.filter(x=>x[3]===1).map(cle),d=me.filter(x=>x[3]===3).map(cle),p=k.pr,q=k.dm||[];k.pr=l;k.dm=d;
    const neuves=p?l.filter(x=>!p.includes(x)):[],refus=q.some(x=>!me.some(y=>cle(y)===x));if(!neuves.length&&!refus)return;
    garder();if(navigator.vibrate)navigator.vibrate([40,60,40]);
    if(!k.K.z)dire(neuves.some(x=>q.includes(x))?'L’organisateur a accepté. Bonne lecture !':neuves.length?'L’organisateur vous confie une part.':'L’organisateur n’a pas retenu votre demande.');
  }
  /* L'organisateur fait signe à cet appareil : la question s'ouvre une fois, puis reste affichée jusqu'à la réponse. */
  function appelRecu(){
    const a=k&&k.K&&k.K.ap,t=a&&Date.now()-a[0]*1000;if(!a||k.K.z||vue==='tv'||vue==='qr'||t-(k.sg||0)<20000)return;
    k.sg=t;garder();if(navigator.vibrate)navigator.vibrate([80,80,80]);if(!$('#km-feuille').open)repondre();
  }
  function repondre(){
    const a=k.K.ap,m=miennes(),c=m.length===1&&m[0];if(!a)return;
    feuille(`<h2>L’organisateur vous fait signe</h2>${a[1]?`<p class="km-note" dir="auto">${esc(a[1])}</p>`:''}${m.length?'<p>Où en êtes-vous de votre part ?</p>':''}${c?bt('jaifini',KV.COCHE+'J’ai terminé ma lecture','k-vert',`data-n="${c.n}" data-a="${c.a}"`):m.length?`<ul class="k-liste">${m.map(x=>KV.carte(k.K,x,{l:'fr',f:'',mot:'Lire'}).replace('data-f=""','data-k="lire"')).join('')}</ul>`:''}${bt('jelis',m.length?'Je lis encore':'D’accord',c?'km-contour':'k-or')}${c?bt('jepeuxpas','Je ne pourrai pas finir','km-contour',`data-n="${c.n}" data-a="${c.a}"`):''}`);
  }
  function redecouper(){
    const K=k.K,l=KC.parts(K).filter(x=>!x.st),actuel=l.length,choix=D.modes(K.r).filter(m=>m!=='carte').map(m=>{const s=D.debuts(K.r,m).filter(y=>l.some(x=>y>x.a&&y<=x.b));return[m,s,l.reduce((o,x)=>o+1+s.filter(y=>y>x.a&&y<=x.b).length,0)]}).filter(x=>x[2]>actuel&&x[1].length<=1000).sort((a,b)=>a[2]-b[2]);
    feuille(`<h2>Des parts plus courtes</h2><p>Les ${nb(actuel,'part libre','parts libres')} seront redécoupées. Les parts prises ou lues ne bougent pas.</p>${choix.map(([m,,n])=>bt('coupe:'+m,`<b>${KC.MODES[m][1]}</b> <small>${n} parts libres</small>`,'km-contour')).join('')||'<p>Les parts libres sont déjà au plus court.</p>'}${bt('fermer','Fermer','km-lien')}`);
  }
  // L'invocation imprimée à la fin du mushaf, pour ceux qui veulent la lire ensemble.
  const cloture=()=>{const h=typeof Mushaf!=='undefined'&&Mushaf.cloture();return h?`<a class="km-contour" href="${h}">Lire l’invocation de clôture</a>`:''};
  /* Bilan : un aperçu exact de ce qui part, avec ou sans les noms, en bref ou en détail. */
  let tourBilan=0;
  const lecteursConnus=()=>{const s=suivi(k),q={};if(k.adm&&s.who)for(const [c,w] of Object.entries(s.who)){const g=s.gens[w.no];q[c]={nom:w.no&&w.no===k.K.no&&mem.nom||(g?g.nom:w.nom),no:w.no}}return q};
  const donneesBilan=()=>({K:k.K,n:tourBilan,qui:lecteursConnus(),date:new Date,lien:k.net==='web'?lien():'',noms:mem.bn!==0,detail:mem.bd!==0});
  function ficheBilan(n){
    const K=k.K,max=Math.max(...K.rd.map(x=>x[0])),q=lecteursConnus();tourBilan=n||(K.k&&!KC.tour(K,KC.courant(K)).p.some(x=>x.st)?Math.max(1,KC.courant(K)-1):tourChoisi());
    const d=donneesBilan(),nommes=Object.values(q).some(x=>x.nom),choix=(f,t,v)=>bt(f,t,'',`aria-pressed="${v}"`);
    feuille(`<h2>Envoyer le bilan</h2>${max>1?`<div class="km-puces">${Array.from({length:max},(_,i)=>i+1).slice(-12).map(x=>choix('bilan:'+x,'Kamil n° '+x,x===tourBilan)).join('')}</div>`:''}<div class="km-bilan" dir="auto">${KamilBilan.apercu(KamilBilan.texte(d))}</div><div class="km-puces">${choix('bd:'+(d.detail?0:1),'Toutes les parts',d.detail)}${nommes?choix('bn:'+(d.noms?0:1),'Avec les noms',d.noms):''}</div>
      ${bt('bilantexte',ic('partage')+' Envoyer','k-or')}${bt('bilanimage','Envoyer en image','km-contour')}${bt('bilancopie','Copier le texte','km-lien')}${bt('fermer','Fermer','km-lien')}`);
  }
  const imageBilan=()=>{const d=donneesBilan(),f=KamilBilan.faits(d),K=k.K;return dessinPng(KamilAffiche.bilan({K,T:f.T,titre:K.t,sous:`${K.g===1&&tourBilan===1?'':`Kamil n° ${tourBilan} · `}${RIWAYA[K.r]} · ${KamilBilan.quand(d.date,{year:'numeric'})}`,lecteurs:f.lecteurs,pied:f.plein||!d.lien?'TURÂTH · Khatm Kamil':`${court(BASE)}  ·  code ${K.c}`}),1350)};
  const invitation=()=>`${k.K.t}\nPrenez une part du Coran et lisez-la, sans application ni compte :\n${lien()}`;
  const partager=(t,png)=>demander('partager',{texte:t,...(png?{png}:{})}).catch(echouer);

  /* ---- Prise des parts : prévenir l'organisateur, ou attendre son accord ---- */
  const suiteDe=(q,st)=>{const s=suivi(k);return k.adm&&s.who&&!k.K.z?KC.parts(k.K).filter(x=>st.includes(x.st)).map(x=>({...x,w:infos(x.n,x.a)})).filter(x=>x.w&&q(x)).sort((a,b)=>b.w.pris-a.w.pris):[]};
  const demandes=()=>suiteDe(()=>true,[3]);
  // Celles prises par les lecteurs eux-mêmes, moins celles que l'organisateur a déjà vues (part et numéro du lecteur, jamais un nom).
  const cleVue=x=>x.n+':'+x.a+':'+x.w.no;
  const nouvelles=()=>{const v=new Set(k.vues);return k.K.av===1?suiteDe(x=>x.w.seul&&x.w.no!==k.K.no&&!v.has(cleVue(x)),[1,2]).reverse():[]};
  const toutVu=()=>{k.vues=suiteDe(()=>true,[1,2,3]).map(cleVue);garder()};
  const cible=x=>`data-n="${x.n}" data-a="${x.a}" data-p="${x.w.no}"`;
  const ouiNon=x=>`<span class="km-oui-non">${bt('refuser','Refuser','km-contour',cible(x))}${bt('accepter','Accepter','k-vert',cible(x))}</span>`;
  function carteDemandes(){
    const l=demandes(),K=k.K,max=tout?300:5;if(!l.length)return'';
    return `<section class="km-note km-demandes" aria-label="Demandes"><b>${l.length>1?l.length+' demandes attendent':'Une demande attend'} votre réponse</b><ul>${l.slice(0,max).map(x=>`<li>${KV.badge(initiales(x.w))}<span class="k-ct"><b>${nomDe(x.w)}</b><small><strong>${KC.titre(K,x.a,x.b)}</strong> · <bdi>${KC.portee(K.r,x.a,x.b).noms}</bdi></small><small>${ilya(x.w.pris)}</small></span>${ouiNon(x)}</li>`).join('')}</ul>${l.length>max?bt('tout',`Afficher les ${l.length}`,'km-lien'):''}${l.length>1?bt('accepter+',`Accepter les ${l.length}`,'k-or'):''}</section>`;
  }
  function carteNouvelles(){
    const l=nouvelles(),K=k.K,max=4;if(!l.length)return'';
    return `<section class="km-note km-nouvelles" aria-label="Nouvelles prises"><b>${l.length>1?l.length+' nouvelles prises':'Une nouvelle prise'}</b><ul>${l.slice(0,max).map(x=>`<li>${bt('part',`<b>${nomDe(x.w)}</b><small>${KC.titre(K,x.a,x.b)}${x.st===2?' · terminé':''} · ${ilya(x.w.pris)}</small>`,'',cible(x))}</li>`).join('')}</ul>${l.length>max?`<p>et ${nb(l.length-max,'autre')}</p>`:''}${bt('vu','Vu','km-contour')}</section>`;
  }
  /* Sur le QR, la lecture ou l'affiche, une demande s'annonce en bas : on y répond sans quitter l'écran. À la télé, un nombre seulement, jamais un nom. */
  function bandeau(){
    const l=k&&k.adm&&k.K&&!['tableau','lecteurs','tv'].includes(vue)?demandes():[],x=l[0],K=k&&k.K,cle=l.map(y=>y.n+':'+y.a+':'+y.w.no).join();
    zone('bandeau',!x||cle===tard?'':`<section class="km-bandeau km-sur-${vue}" role="status"><p><b>${nomDe(x.w)}</b> demande <b>${KC.titre(K,x.a,x.b)}</b>${l.length>1?` · <a href="#kamil/${K.c}">${nb(l.length-1,'autre')}</a>`:''}</p>${bt('tard','×','km-x','aria-label="Répondre plus tard"')}${ouiNon(x)}</section>`);
    if(vue==='tv'){const n=demandes().length;zone('appels',n?bt('sortir',nb(n,'demande'),'k-or'):'')}
  }
  // Une prise ou une demande arrive : l'appareil vibre, et le dit.
  function annoncer(){
    const s=k&&k.adm&&suivi(k),l=s&&s.neuves;if(!l||!l.length)return;s.neuves=[];
    const K=k.K,p=KC.parts(K).filter(x=>l.includes(x.n+':'+x.a)).map(x=>({x,w:infos(x.n,x.a)})).filter(y=>y.w);if(!p.length)return;
    if(navigator.vibrate)navigator.vibrate([60,50,60]);
    if(vue==='tv')return reveiller();
    const nom=w=>w.nom||'Lecteur '+w.no,dem=K.av===2;if(dem&&!['tableau','lecteurs'].includes(vue))return;
    dire(p.length===1?`${nom(p[0].w)} ${dem?'demande':'a pris'} ${KC.titre(K,p[0].x.a,p[0].x.b)}.`:`${p.length} nouvelles ${dem?'demandes':'prises'} : ${p.slice(0,3).map(y=>nom(y.w)).join(', ')}${p.length>3?'…':'.'}`);
  }
  async function trancher(l,st,mot){
    if(prise||!l.length)return;prise=true;
    const x=l[0],t=KC.titre(k.K,x.a,x.b);
    try{await faire('mark',{lot:l.map(y=>[y.n,y.a,3,y.w.no]),st,...(mot?{mot}:{})},r=>dire(!r.nb?'Cette demande vient d’être retirée.':st?r.nb>1?`${r.nb} demandes acceptées. Chacun peut lire.`:`Accepté : ${x.w.nom||'ce lecteur'} peut lire ${t}.`:`Refusé. ${t} est de nouveau libre.`))}finally{prise=false}
  }
  const demandeDe=d=>demandes().filter(x=>x.n===d.n&&x.a===d.a&&x.w.no===+d.p);
  const REFUS=['Cette part est déjà réservée.','Prenez plutôt une autre part.','Venez me voir.'];
  function ficheRefus(d){
    const x=demandeDe(d)[0];if(!x)return;
    feuille(`<h2>Refuser cette demande ?</h2><p><b>${nomDe(x.w)}</b> · ${KC.titre(k.K,x.a,x.b)}</p><form id="km-fr" ${cible(x)}><textarea name="v" maxlength="140" rows="2" aria-label="Un mot pour ce lecteur" placeholder="Un mot pour lui (facultatif)"></textarea><div class="km-puces">${REFUS.map((t,i)=>bt('phrase:'+i,t)).join('')}</div><button class="k-or">Refuser</button></form>${bt('fermer','Annuler','km-lien')}`);
  }
  const ficheAvis=()=>{const n=demandes().length;feuille(`<h2>Prise des parts</h2><p>Que se passe-t-il quand quelqu’un choisit une part ?</p>${AVIS.map(([i,t,x])=>bt('accord:'+i,`<b>${t}</b> <small>${x}</small>`,i===(k.K.av||0)?'k-or':'km-contour')).join('')}${n?`<p class="km-doux">Si vous ne validez plus, ${n>1?`les ${n} demandes en attente seront acceptées`:'la demande en attente sera acceptée'}.</p>`:''}${bt('fermer','Annuler','km-lien')}`)};
  /* Le téléphone prévient aussi hors de cet écran : il reçoit la liste des Kamils à surveiller, et demande une fois l'autorisation d'Android. */
  let veillee='';
  function veiller(){
    if(!brancher())return;
    const l=mem.liste.filter(e=>e.adm&&e.K&&e.K.av&&!e.K.z&&!e.fini).map(e=>({c:e.c,local:e.net==='local',adm:e.net==='local'?'':e.adm,t:e.K.t,av:e.K.av,no:e.K.no||0,u:KC.unite(e.K,1),s:e.K.s})),t=JSON.stringify(l);
    if(t!==veillee){veillee=t;envoyer({i:0,op:'veille',l})}
  }
  const autoriser=()=>demander('notifier',{},90000).catch(x=>{if(x.message==='refus')dire('Sans les notifications, vous serez prévenu seulement quand cet écran est ouvert.')});
  // Sans Internet, c'est cet appareil qui reçoit la prise : il la signale lui-même si l'organisateur regarde ailleurs.
  function horsEcran(d,r){
    const e=mem.liste.find(x=>x.c===d.c&&x.adm),K=e&&locaux[d.c],x=K&&(K.av===2?r.dem:K.av===1&&r.part);if(!x||root&&k===e&&!document.hidden)return;
    const g=K.dev[d.dev]||{};envoyer({i:0,op:'avis',c:K.c,t:K.t,n:x[0],a:x[1],no:g.no||0,nom:g.nom||'',part:KC.titre(K,x[1],x[2]),dem:K.av===2});
  }
  // « Accepter » ou « Refuser » touché dans la notification d'un Kamil sans Internet.
  function decider(m){
    const e=mem.liste.find(x=>x.c===m.c&&x.adm&&x.net==='local');if(!e)return;
    moteur('mark',{c:e.c,admin:e.adm,lot:[[m.n,m.a,3,m.no]],st:m.st});garderLocaux();if(k===e&&root)battre();
  }

  /* ---- Marquer plusieurs parts d'un coup : données de la main à la main, déjà lues, ou remises à disposition ---- */
  const casesTour=()=>KV.groupes(k.K,KC.tour(k.K,tourChoisi()));
  const choisies=()=>casesTour().filter(g=>marque.has(g.a)).flatMap(g=>g.l.flatMap(c=>c.l));
  const accord=n=>(fem(k.K)?'e':'')+(n>1?'s':'');
  function barreMarque(){
    if(!marque)return'';
    const K=k.K,g=casesTour(),l=g.filter(x=>marque.has(x.a)),p=choisies(),n=p.length,gros=K.s.length>120,reste=g.filter(x=>x.libre&&!marque.has(x.a)).length,u=gros?'Juz':KC.unite(K,l.length);
    return `<div class="km-marque" role="group" aria-label="Marquer les parts"><p>${n?`<b>${u} ${KamilBilan.plages(l.map(x=>x.n))}</b>${gros?` · ${nb(n,'part')}`:''}`:'Aucune case choisie'}${reste?bt('marquer+',l.length?'+ toutes les libres':`Choisir les ${reste} libres`,'km-lien'):''}</p><div>${bt('marque:1','Pris'+(fem(K)?'e'+(n>1?'s':''):''),'k-or',n?'':'disabled')}${bt('marque:2','Terminé'+accord(n),'k-vert',n?'':'disabled')}${bt('marque:0','Libre'+(n>1?'s':''),'km-contour',n?'':'disabled')}</div></div>`;
  }
  // Celles que ce choix change vraiment. « Pris » ne retire rien à ceux qui lisent ou ont déjà lu.
  const aMarquer=st=>choisies().filter(x=>st===1?!(x.st===1||x.st===2):x.st!==st).slice(0,1000).map(x=>({...x,w:infos(x.n,x.a)}));
  let montrees=[];
  function ficheMarque(st){
    const K=k.K,l=montrees=aMarquer(st),n=l.length,tenues=l.filter(x=>x.w&&x.st%2),lues=l.filter(x=>x.st===2).length,sans=l.some(x=>!x.st),t=n===1?KC.titre(K,l[0].a,l[0].b):`${n} ${K.s.length>120?'parts':KC.unite(K,2).toLowerCase()}`,e=accord(n);
    if(!n)return dire([`Déjà libre${choisies().length>1?'s':''}.`,'Déjà en lecture, ou déjà lu.','Déjà terminé.'][st]);
    const qui=q=>q.slice(0,5).map(x=>`<li>${nomDe(x.w)} · ${KC.titre(K,x.a,x.b)}</li>`).join('')+(q.length>5?`<li>et ${nb(q.length-5,'autre')}</li>`:'');
    feuille(`<h2>${st===0?`Remettre ${t} à disposition ?`:`${t} ${st===1?'pris'+(fem(K)?'e'+(n>1?'s':''):''):'terminé'+e}`}</h2>${st===1&&sans?`<p>Les autres lecteurs ne pourront plus ${n>1?'les':fem(K)?'la':'le'} prendre.</p>`:''}
      ${tenues.length?`<p>${st===0?'Ces lecteurs n’auront plus leur part :':st===1?'Ces demandes seront acceptées :':'Encore en lecture chez :'}</p><ul class="km-noms">${qui(tenues)}</ul>`:''}${st===0&&lues?`<p>${lues>1?`${lues} parts déjà lues seront`:'Une part déjà lue sera'} à relire.</p>`:''}
      <form id="km-fk" data-st="${st}">${st&&sans?'<input name="v" maxlength="32" placeholder="Par qui ? (facultatif)" aria-label="Nom" autocomplete="off">':''}<button class="k-or">${['Remettre à disposition','Enregistrer','Enregistrer'][st]}</button></form>${bt('fermer','Annuler','km-lien')}`);
  }
  function noterMarque(st,nom){
    const l=montrees;if(!l.length)return fermer();
    faire('mark',{lot:l.map(x=>[x.n,x.a,x.st,x.w?x.w.no:0]),st,...(nom?{nom}:{})},r=>{marque=null;peindre();dire(r.nb<l.length?r.nb?`${r.nb} sur ${l.length} : le reste vient de changer.`:'Tout vient de changer : rien n’a été modifié.':r.nb>1?`C’est noté pour ${r.nb} parts.`:'C’est noté.')});
  }

  /* ---- Suivi des lecteurs : qui lit quoi, où il en est, et comment le joindre ---- */
  const SILENCE=18e5;
  function gens(){
    const s=suivi(k),K=k.K,m=new Map,la=new Map(KC.parts(K).map(x=>[x.n+':'+x.a,x])),t=Date.now();
    for(const g of Object.values(s.gens))m.set(g.cle,{...g,enc:[],att:[],faits:[]});
    for(const [c,w] of Object.entries(s.who||{})){
      const x=la.get(c);if(!x&&w.st!==2)continue;
      // Sans numéro : une personne sans téléphone, reconnue à son nom.
      const cle=w.no?String(w.no):w.nom?'~'+w.nom.toLowerCase():'~'+c;let p=m.get(cle);
      if(!p)m.set(cle,p={cle,no:w.no,nom:w.nom,tel:'',vu:0,ap:0,rep:0,repT:0,enc:[],att:[],faits:[],sans:w.vu<0});
      // Un tour complet n'est plus détaillé par le serveur : la part compte, sans son titre.
      if(x&&x.st===1)p.enc.push({...x,w});else if(x&&x.st===3)p.att.push({...x,w});else if(!x||x.st===2)p.faits.push(x||{n:+c.split(':')[0]});
    }
    for(const p of m.values()){
      p.vu=Math.max(p.vu,...p.enc.map(x=>x.w.vu));p.moi=!!p.no&&p.no===K.no;
      const signe=Math.max(p.vu,p.repT,...p.enc.map(x=>x.w.pris));
      p.retard=!!K.du&&t>K.du*6e4&&t-p.repT>9e5;p.muet=!p.sans&&t-signe>SILENCE;p.silence=signe;
      p.etat=p.enc.length?!p.moi&&(p.retard||p.muet)?0:1:p.att.length?1:p.faits.length?2:3;
    }
    return[...m.values()].sort((a,b)=>a.etat-b.etat||(a.no||1e9)-(b.no||1e9)||a.nom.localeCompare(b.nom));
  }
  const FILTRES=[['À appeler',p=>p.etat===0],['Lisent',p=>p.enc.length>0],['Ont terminé',p=>p.etat===2],['Sans part',p=>p.etat===3]];
  const initiales=p=>{const n=p.nom&&p.nom.split(' ').filter(x=>/\p{L}/u.test(x));return n&&n.length?/[\u0600-\u06ff]/.test(p.nom)?[...n[0]][0]:n.slice(0,2).map(x=>[...x].find(y=>/\p{L}/u.test(y))).join('').toUpperCase():p.no||'·'};
  const lu=x=>x.w&&x.w.pos>x.a?Math.max(1,Math.round(KC.poids(k.K.r,x.a,Math.min(x.w.pos,x.b))/KC.poids(k.K.r,x.a,x.b)*100)):0;
  const ouverte=p=>p.no&&depuis(p.vu)<120;
  // Ce qui compte pour l'organisateur, en une ligne : le retard, l'appel et sa réponse, sinon le dernier signe.
  function signe(p){
    const l=[],r=p.ap&&depuis(p.ap)<86400;
    if(p.moi)return'';
    if(p.enc.length&&p.retard)l.push('<span class="km-alerte">heure limite passée</span>');
    if(r&&!p.rep)l.push(`<span${p.enc.length?' class="km-alerte"':''}>prévenu ${ilya(depuis(p.ap))}, sans réponse</span>`);
    else if(r&&p.rep===1)l.push(`<span>« ${p.enc.length?'Je lis encore':'D’accord'} », ${ilya(depuis(p.repT))}</span>`);
    else if(r&&p.rep===2&&!p.enc.length)l.push(`<span>n’a pas pu finir, ${ilya(depuis(p.repT))}</span>`);
    else if(p.enc.length&&p.muet)l.push(`<span class="km-alerte">sans nouvelles depuis ${ilya(depuis(p.silence)).replace('il y a ','')}</span>`);
    if(ouverte(p))l.push('<span class="km-la">page ouverte</span>');else if(p.no&&!p.muet&&!(r&&!p.rep))l.push(`<span>vu ${ilya(depuis(p.vu))}</span>`);
    if(p.sans&&p.enc.length)l.push(`<span>pris ${ilya(depuis(p.enc[0].w.pris))}, sans téléphone</span>`);
    return l.join(' · ');
  }
  const occupation=p=>p.enc.length?nb(p.enc.length,'part')+' en lecture':p.att.length?'demande '+p.att.map(x=>KC.titre(k.K,x.a,x.b)).join(', '):p.faits.length?nb(p.faits.length,'part terminée','parts terminées'):'pas de part en ce moment';
  function resumeLecteurs(){
    const l=gens(),n=FILTRES.map(f=>l.filter(f[1]).length);
    return `<a class="km-suivi" href="#kamil/${k.c}/lecteurs">${ic('gens',26)}<span><b>${l.length?nb(l.length,'lecteur'):'Suivi des lecteurs'}</b><small>${l.length?[n[1]&&`${n[1]} ${n[1]>1?'lisent':'lit'}`,n[2]&&`${n[2]} ${n[2]>1?'ont terminé':'a terminé'}`,n[3]&&`${n[3]} sans part`].filter(Boolean).join(' · '):'Qui lit quoi : tout s’affichera ici, dès la première part prise.'}</small></span>${n[0]?`<em>${n[0]} à appeler</em>`:''}${KV.FLECHE}</a>`;
  }
  function lecteurs(){
    if(!chef()||k.K&&k.K.z)return location.replace('#kamil/'+k.c);
    battements=4;
    poser(entete('Les lecteurs',`#kamil/${k.c}`,'<span id="km-direct"></span>')+`<div class="km-c km-lecteurs">${zones('demandes','tuiles','signes')}<label class="km-cherche" hidden>${ic('loupe')}<input id="km-qui" type="search" placeholder="Chercher un nom" aria-label="Chercher un nom" autocomplete="off" value="${esc(cherche)}"></label>${zones('gens','partage')}</div>`);
  }
  const simple=t=>String(t).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const cherchees=l=>{const c=simple(cherche).trim();return c?l.filter(p=>simple(p.nom+' '+(p.no?'lecteur '+p.no:'')+' '+p.enc.map(x=>KC.titre(k.K,x.a,x.b)).join(' ')).includes(c)):l};
  function rang(p){
    const K=k.K,x=p.enc[0];
    return `<li class="k-carte km-lect km-l${p.etat}">${bt('lecteur',`${KV.badge(initiales(p))}<span class="k-ct"><b>${nomDe(p)}</b>${p.enc.slice(0,3).map(y=>`<small>${y.n!==KC.courant(K)?`Kamil n° ${y.n} · `:''}<strong>${KC.titre(K,y.a,y.b)}</strong>${y.w.pos>y.a?` · au verset ${KC.ref(K.r,y.w.pos).join(':')}`:` · ${KC.portee(K.r,y.a,y.b).noms}`}</small><progress max="100" value="${lu(y)}" aria-label="Avancement"></progress>`).join('')||`<small>${occupation(p)}</small>`}${p.enc.length>3?`<small>et ${nb(p.enc.length-3,'autre part','autres parts')}</small>`:''}${signe(p)?`<small>${signe(p)}</small>`:''}</span>`,'km-corps',`data-p="${esc(p.cle)}"`)}${x&&p.no&&!p.moi?bt('signe',ic('cloche',22),'km-rond',`data-p="${esc(p.cle)}" aria-label="Faire signe à ${p.nom?esc(p.nom):'ce lecteur'}"`):''}</li>`;
  }
  // Déjà prévenus il y a moins de cinq minutes : on leur laisse le temps de répondre.
  const attendus=l=>l.filter(p=>p.etat===0&&p.no&&depuis(p.ap)>300);
  function peindreLecteurs(){
    const l=gens(),v=cherchees(qui<0?l:l.filter(FILTRES[qui][1])),a=attendus(l),max=tout?2000:60;
    if(k.K.z)return location.replace('#kamil/'+k.c);
    zone('direct',direct());
    zone('demandes',carteDemandes());
    zone('tuiles',l.length?`<div class="km-tuiles" role="group" aria-label="Lecteurs">${FILTRES.map(([t,f],i)=>{const n=l.filter(f).length;return bt('qui:'+i,`<b>${n}</b><span>${t}</span>`,i===0&&n?'km-urgent':'',`aria-pressed="${qui===i}"`)}).join('')}</div>`:`<section class="km-note km-fini">${KV.badge('0','grand')}<h2>Personne n’a encore pris de part</h2><p>Montrez le QR Code : chaque lecteur s’affichera ici${k.K.i?' avec son nom':''}, sa part et son avancement.</p><a class="k-or" href="#kamil/${k.c}/qr">${ic('qr')} Afficher le QR Code</a></section>`);
    zone('signes',a.length&&qui<1?bt('signes',`${ic('cloche')} ${a.length>1?`Faire signe aux ${a.length} lecteurs`:'Faire signe à ce lecteur'}`,'k-or km-g'):'');
    $('.km-cherche').hidden=l.length<8;
    zone('gens',!l.length?'':`<h2 class="k-sec">${qui<0?nb(l.length,'lecteur'):FILTRES[qui][0]}${qui<0?'':` · ${bt('qui:-1','voir tous','km-lien')}`}</h2>${v.length?`<ul class="k-liste">${v.slice(0,max).map(rang).join('')}</ul>${v.length>max?bt('tout',`Afficher les ${v.length}`,'km-lien'):''}`:`<p class="km-doux">${cherche.trim()?'Aucun nom ne correspond.':['Personne à appeler : tous ont donné de leurs nouvelles.','Aucune lecture en cours.','Personne n’a encore terminé.','Tous les lecteurs ont une part, ou ont terminé.'][qui]||''}</p>`}`);
    zone('partage',l.length?bt('liste',ic('partage')+' Envoyer la liste des lecteurs','km-contour km-g')+'<p class="km-doux">Les noms et les parts, jamais les numéros. Tout est effacé quand vous closez le Kamil.</p>':'');
  }
  const liste=()=>{const K=k.K,l=gens(),n=p=>p.moi&&mem.nom?mem.nom:p.nom||(p.no?'Lecteur '+p.no:'Personne sans téléphone'),bloc=(t,q,f)=>q.length?`\n\n${t}\n${q.map(p=>'- '+n(p)+f(p)).join('\n')}`:'';
    return K.t+bloc('Lisent :',l.filter(FILTRES[1][1]),p=>' : '+p.enc.map(x=>KC.titre(K,x.a,x.b)).join(', '))+bloc('Ont terminé :',l.filter(FILTRES[2][1]),p=>{const t=p.faits.filter(x=>x.a).map(x=>KC.titre(K,x.a,x.b));return' : '+(t.length===p.faits.length&&t.length<5?t.join(', '):nb(p.faits.length,'part'))})};
  const lecteur=cle=>gens().find(p=>p.cle===cle);

  /* Fiche d'un lecteur : le prévenir, le joindre, puis ce qu'on peut faire de sa part. */
  function ficheLecteur(p,x){
    const K=k.K;x=x||p.enc[0];const w=x&&x.w||x&&infos(x.n,x.a),d=(x?`data-n="${x.n}" data-a="${x.a}" ${tenue(x,w)} `:'')+`data-p="${esc(p.cle)}"`,b=(f,i,t,z='km-contour')=>bt(f,`${ic(i)} ${t}`,z,d),y=x&&p.enc.find(q=>q.n===x.n&&q.a===x.a),reste=p.enc.filter(q=>q!==y),v=y?lu(y):0;
    const libre=!x&&K.o&&KC.parts(K).find(q=>!q.st),wa=p.tel&&international(p.tel);
    feuille(`${KV.badge(initiales(p),'grand')}<h2>${nomDe(p)}</h2>${signe(p)?`<p class="km-dernier">${signe(p)}</p>`:''}
      ${x?`<section class="km-part"><b>${KC.titre(K,x.a,x.b)}</b><small><bdi>${KC.portee(K.r,x.a,x.b).noms}</bdi>${x.n!==KC.courant(K)?` · Kamil n° ${x.n}`:''} · pris ${ilya(y?depuis(y.w.pris):w?w.pris:0)}</small><progress max="100" value="${v}" aria-label="Avancement"></progress><small>${v?`au verset ${KC.ref(K.r,y.w.pos).join(':')} · ${v} % de la part`:p.sans?'lit dans son Coran':'lecture pas encore commencée à l’écran'}</small></section>`:`<p>${occupation(p)}</p>`}
      ${p.no&&!p.moi?b('signe','cloche','Faire signe','k-or')+bt('signemot','Avec un message…','km-lien',d)+(p.enc.length&&!ouverte(p)?'<p class="km-doux">Sa page est fermée : la question s’affichera quand il la rouvrira.</p>':''):''}
      ${p.tel&&!p.moi?`<div class="km-liens">${wa?bt('joindre',ic('whatsapp',24)+'<span>WhatsApp</span>','',d+' data-j="whatsapp"'):''}${bt('joindre',ic('tel',24)+'<span>Appeler</span>','',d+' data-j="appel"')}${bt('joindre',ic('message',24)+'<span>SMS</span>','',d+' data-j="sms"')}</div><p class="km-doux" dir="ltr">${esc(p.tel)}</p>`:''}
      ${x?`<h3>Sa part</h3>${b('faite','fin','Marquer terminée')}${b('confier','gens','La confier à quelqu’un d’autre')}${b('liberer','jouer','La remettre à disposition')}`:libre?bt('offrir',`${ic('livre')} Lui confier ${KC.titre(K,libre.a,libre.b)}`,'km-contour',`data-n="${libre.n}" data-a="${libre.a}" data-p="${esc(p.cle)}"`):''}
      ${reste.length?`<h3>${x?'Lit aussi':'Lit'}</h3><ul class="k-liste">${reste.map(q=>carte(q,1)).join('')}</ul>`:''}${p.moi&&K.i?bt('nom',ic('crayon')+' Changer mon nom','km-contour'):''}${bt('fermer','Fermer','km-lien')}`);
  }
  const prevenir=(l,mot)=>faire('call',{qui:l,...(mot?{mot}:{})},r=>dire(r.nb>1?`${r.nb} lecteurs prévenus. Leurs réponses s’afficheront ici.`:'C’est fait. Sa réponse s’affichera ici.'));
  const PHRASES=['Nous terminons bientôt.','Prenez votre temps, dites-moi seulement où vous en êtes.','Pouvez-vous venir me voir ?'];
  const ficheMot=p=>feuille(`<h2>Faire signe à ${p.nom?`<bdi>${esc(p.nom)}</bdi>`:'ce lecteur'}</h2><form id="km-fs" data-p="${esc(p.cle)}"><textarea name="v" maxlength="140" rows="3" aria-label="Message" placeholder="Votre message, affiché sur son téléphone."></textarea><div class="km-puces">${PHRASES.map((t,i)=>bt('phrase:'+i,t)).join('')}</div><button class="k-or">Envoyer</button></form>${bt('fermer','Annuler','km-lien')}`);
  /* Numéro international pour WhatsApp : l'indicatif écrit, sinon celui du pays où se trouve l'organisateur. Le zéro initial se retire dans ces pays-là. */
  const SANS_ZERO=['33','212','213','32','44','49','41','31','90','234','233','20','966','971','249','218','243','232'],AVEC_ZERO=['225','229','242','39'];
  function international(tel){
    const t=tel.replace(/^00/,'+'),i=KC.indicatif();if(t[0]==='+')return t.slice(1);
    if(!i)return'';if(t.startsWith(i)&&t.length>i.length+7)return t;
    return t[0]!=='0'||AVEC_ZERO.includes(i)?i+t:SANS_ZERO.includes(i)?i+t.slice(1):'';
  }
  function joindreLecteur(p,par){
    const K=k.K,x=p.enc[0],l=k.net==='web'?'\n'+lien():'';
    const texte=`Assalâmou alaykoum${p.nom?' '+p.nom:''}. ${x?`Vous lisez ${KC.titre(K,x.a,x.b)} (${KC.portee(K.r,x.a,x.b).noms}) pour « ${K.t} ». Où en êtes-vous ?`:`Au sujet de « ${K.t} » :`}${l}`;
    demander('joindre',{par,tel:par==='whatsapp'?international(p.tel):p.tel,texte}).catch(echouer);
  }
  /* À qui confier une part : d'abord ceux qui ont terminé, puis ceux qui n'ont rien, puis les autres. */
  function confier(d){
    const K=k.K,x=trouver(d.n,d.a);if(!x||x.st===2)return;
    const o=[3,2,0,1],l=gens().filter(p=>p.no&&!p.enc.some(y=>y.n===x.n&&y.a===x.a)).sort((a,b)=>o[a.etat]-o[b.etat]||!!ouverte(b)-!!ouverte(a)||a.enc.length-b.enc.length||a.no-b.no),w=infos(x.n,x.a),de=x.st%2?` data-de="${w?w.no:0}"`:'';
    feuille(`<h2>À qui confier ${KC.titre(K,x.a,x.b)} ?</h2>${l.length?`<p>La part s’ajoute sur son téléphone, sans rien scanner.</p><div class="km-menu km-choix">${l.slice(0,80).map(p=>bt('don',`${KV.badge(initiales(p))}<span><b>${nomDe(p)}</b><small>${occupation(p)}${ouverte(p)?' · <span class="km-la">page ouverte</span>':''}</small></span>`,'',`data-n="${x.n}" data-a="${x.a}" data-p="${esc(p.cle)}"${de}`)).join('')}</div><h3>Ou quelqu’un sans téléphone</h3>`:'<p>À une personne sans téléphone, qui lira dans son Coran.</p>'}<form id="km-fd" data-n="${x.n}" data-a="${x.a}"${de}><input name="v" maxlength="32" placeholder="Nom (facultatif)" aria-label="Nom" autocomplete="off"><button class="k-or">Donner la part</button></form>${bt('fermer','Annuler','km-lien')}`);
  }
  const donner=(d,x)=>faire('give',{n:d.n,a:d.a,...x,...(d.de===undefined?{}:{de:d.de})},()=>{battre();dire(x.no?'Part confiée. Son téléphone le lui annonce.':'Part donnée.')});
  /* Heure limite : passée, les lecteurs qui n'ont pas terminé sont signalés. */
  function ficheLimite(){
    const m=k.K.du,l=x=>new Date(x-new Date(x).getTimezoneOffset()*6e4).toISOString().slice(0,16);
    feuille(`<h2>Heure limite</h2><p>Elle s’affiche chez chaque lecteur. Une fois passée, ceux qui n’ont pas terminé vous sont signalés.</p>${m?`<p class="km-gros">${heure(m*6e4)}</p>`:''}<div class="km-puces">${[30,60,120,180].map(x=>bt('dans:'+x,'Dans '+(x<60?x+' min':x/60+' h'))).join('')}</div><form id="km-fl"><label class="km-l">Ou à une heure précise<input type="datetime-local" name="v" value="${l(m?m*6e4:Date.now()+36e5)}" min="${l(Date.now())}" required></label><button class="k-or">Fixer cette heure</button></form>${m?bt('dans:0','Enlever l’heure limite','km-contour'):''}${bt('fermer','Annuler','km-lien')}`);
  }
  const ficheNoms=()=>feuille(`<h2>Nom des lecteurs</h2><p>Demandé une seule fois, au moment de prendre une part. Vous seul voyez les noms et les numéros.</p>${NOMS.map(([i,t,x])=>bt('demander:'+i,`<b>${t}</b> <small>${x}</small>`,i===(k.K.i||0)?'k-or':'km-contour')).join('')}${k.K.i===2?'<p class="km-doux">Si vous ne demandez plus le téléphone, les numéros déjà donnés sont effacés.</p>':''}${bt('fermer','Annuler','km-lien')}`);

  /* QR plein écran */
  function ecranQR(){poser(`<div class="km-qr">${KV.coins()}${entete('',`#kamil/${k.c}`,'<span id="km-direct"></span>')}${zones('qr')}</div>`);if(k.net==='local'&&k.adm&&!reseau.port)ouvrirServeur()}
  function peindreQR(){
    const K=k.K,l=lien(),T=KC.tour(K,KC.courant(K)),libres=KC.parts(K).filter(x=>!x.st).length;zone('direct',direct());
    const code=(t,q,s)=>`<figure><h2>${t}</h2><div class="k-qr">${q}</div><figcaption>${s}</figcaption></figure>`;
    const tete=`<div class="km-cote"><p class="k-puce">Kamil n° ${T.n} · ${RIWAYA[K.r]}</p><h1 dir="auto">${esc(K.t)}</h1></div>`;
    if(k.net==='web')return zone('qr',`${tete}<div class="km-codes">${code(mot(libres?'tele':'regarder'),KamilQR.svg(l),`<span class="k-code">${K.c}</span><small>${esc(court(BASE))}</small>`)}</div><div class="km-cote"><p class="km-vie">${libres?`<b>${libres}</b> ${libres>1?'parts libres':'part libre'}`:'Toutes les parts sont prises'} · <b>${T.finis}</b> / ${T.total} terminées</p>${noteArret('km-vie')}
      <div class="km-actes">${bt('envoyer',ic('partage')+' Envoyer','km-verre')}<a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Écran TV</a><a class="km-verre" href="#kamil/${K.c}/affiche">${ic('imprimer')} Imprimer</a>${bt('copier',ic('copier')+' Copier','km-verre')}</div></div>`);
    const w=reseau.wifi,ip=reseau.ips,e=reseau.erreur;
    zone('qr',`${tete}${l?`<div class="km-codes">${w?code('1. Rejoindre le Wi-Fi',KamilQR.svg(qrWifi(w)),`<b>${esc(w.ssid)}</b><small>Clé : ${esc(w.cle)}</small>`):''}${code(w?'2. Ouvrir le Kamil':'Ouvrir le Kamil',KamilQR.svg(l),`<span class="k-code">${K.c}</span><small>${esc(court(adresse()))}</small>`)}</div>`:''}<div class="km-cote">${l?`<p class="km-vie">${w?'« Pas d’accès à Internet » s’affiche ? Répondez <b>Rester connecté</b>.':'Chaque téléphone doit être sur <b>le même Wi-Fi</b> que cet appareil.'}</p>${ip.length>1?`<div class="km-puces">${ip.map((x,i)=>bt('ip:'+i,esc(court(x.url)),'',`aria-pressed="${ip[reseau.choix]===x}"`)).join('')}</div>`:''}`:`<p class="km-vie">${reseau.port?'Cet appareil n’est relié à aucun Wi-Fi. Créez celui du Kamil, ou rejoignez celui du lieu.':'Ouverture…'}</p>`}
      ${e?`<p class="km-vie km-alerte" role="alert">${e}</p>`:''}<div class="km-actes">${w?bt('wifi-',ic('wifi')+' Arrêter ce Wi-Fi','km-verre'):bt('wifi+',ic('wifi')+(reseau.essai?' Création du Wi-Fi…':' Créer le Wi-Fi du Kamil'),l?'km-verre':'k-or',reseau.essai?'disabled':'')}${l?`<a class="km-verre" href="#kamil/${K.c}/tv">${ic('tv')} Écran TV</a>`:''}${bt('reglages',ic('globe')+' Réglages Wi-Fi','km-verre')}${bt('ips','Actualiser','km-verre')}</div>
      <p class="km-petit">Cet appareil distribue les parts, même écran éteint : ne fermez pas TURÂTH avant la fin. Un téléphone accepte une dizaine d’appareils à la fois ; avec une borne Wi-Fi, bien davantage. Une fois sa part ouverte, chacun peut lire puis revenir valider.</p></div>`);
  }

  /* Écran TV : cet appareil relié à une télé, ou l'adresse ouverte dans le navigateur de la télé. */
  let repos=0;
  function tv(){poser(`<div class="km-tv" id="km-tele"></div><div class="km-tv-b">${bt('sortir',ic('retour')+' Quitter','km-verre')}${bt('tele',ic('tv')+' Afficher sur une télé','km-verre')}<span id="km-appels"></span></div>`);reveiller();if(k.net==='local'&&k.adm&&!reseau.port)ouvrirServeur()}
  // Les deux boutons s'effacent d'eux-mêmes ; un appui sur l'écran les ramène.
  function reveiller(){const b=$('.km-tv-b');if(!b)return;b.classList.remove('km-cache');clearTimeout(repos);repos=setTimeout(()=>b.classList.add('km-cache'),6000)}
  for(const x of['pointerdown','keydown'])document.addEventListener(x,()=>{if(vue==='tv'&&root)reveiller()});
  const surTele=()=>feuille(`<h2>Afficher sur une télé</h2>${bt('diffuser',ic('tv')+' Recopier cet écran','k-or')}<p>Smart View, Chromecast ou un câble HDMI conviennent.</p>${adresse()?`<p>Ou ouvrez cette adresse dans le navigateur de la télé :</p><p class="km-adr" dir="ltr">${esc(court(adresse())).replace(/[./]/g,'$&<wbr>')}/<wbr>#${k.c}/<wbr>tv</p>`:''}${bt('fermer','Fermer','km-lien')}`);
  function peindreTV(){
    const K=k.K,T=KC.tour(K,tourChoisi()),l=lien();
    // Réseau perdu : la phrase prend la place de la fin estimée, et l'anneau lui laisse un peu de hauteur.
    const w=reseau.wifi,pas=k.net==='local',a=arret(),ecran=$('#km-tele');if(ecran)ecran.classList.toggle('km-fige',!!a);
    zone('tele',KV.tele(K,T,{l:'fr',titre:!l?'Wi-Fi à ouvrir sur cet appareil':pas&&w?'2. Ouvrir le Kamil':pas?'Sur le même Wi-Fi, scannez':'',wifi:pas&&w&&l?`<div class="kt-p"><h2>1. Rejoindre le Wi-Fi</h2><div class="k-qr">${KamilQR.svg(qrWifi(w))}</div><p><b>${esc(w.ssid)}</b><br>clé ${esc(w.cle)}</p></div>`:'',qr:l?KamilQR.svg(l):'',lien:esc(court(adresse())),t:mot,off:echec>1,fin:finEstimee(),arret:a&&`<p class="kt-f kt-arret" role="status">${a}</p>`}));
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
  const dessinPng=(svg,h)=>new Promise((oui,non)=>{const i=new Image;i.onload=()=>{const c=document.createElement('canvas');c.width=1080;c.height=h;c.getContext('2d').drawImage(i,0,0,1080,h);oui(c.toDataURL('image/png').split(',')[1])};i.onerror=()=>non(Error('bad'));i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ',`<svg width="1080" height="${h}" `))});
  const image=()=>dessinPng(dessin(),1527);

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
    try{const v=await KC.versets(k.K.r,x.a,x.b,fichier);if(vue!=='lire'||!$('#km-texte'))return;texte=KC.lecture(k.K.r,x.a,x.b,v)+`<p class="km-doux">Texte : ${k.K.r==='h'?'Tanzil, Hafs':'KFGQPC, Warsh'}</p>`;$('#km-texte').innerHTML=texte;if(arretVoulu){arretVoulu=0;GESTES.arret()}const q=(mem.pos||{})[position()],e=q>x.a&&$(`[data-i="${q}"]`);if(e)reprendre(e)}
    catch{if($('#km-texte'))$('#km-texte').innerHTML=`<p class="km-note">Texte indisponible. Lisez ces versets dans votre Coran : <b dir="ltr">${p.exact}</b></p>`}
  }
  /* On revient au verset quitté. L'écriture arabe arrive après le texte et change sa hauteur : on se replace alors, sauf si la page a déjà défilé.
     Ce mouvement-là n'est pas une lecture : il ne déplace pas le repère. */
  function reprendre(e){
    const va=()=>{dernier=Date.now();e.scrollIntoView({block:'center'})};va();const y=scrollY;
    document.fonts.load('1em TC','بسم').then(()=>{if(e.isConnected&&scrollY===y)va()},()=>{});
  }
  function peindreLecture(){
    const moi=(k.K.me||[]).some(y=>y[0]===arg[0]&&y[1]===arg[1]);
    zone('etat',choixFin?`<p>Lu jusqu’au verset ${ref(choixFin)}<small>Touchez le dernier verset que vous avez lu.</small></p>`:!moi?'<p>Cette part n’est plus à votre nom. Vous pouvez la lire, et la terminer si personne d’autre ne l’a prise.</p>':k.K.ap?bt('repondre','L’organisateur vous fait signe · <b>Répondre</b>','km-lien'):k.K.du?`<p>À terminer avant ${heure(k.K.du*6e4)}</p>`:'');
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
    delete k.K.ap;differer('done',{n:arg[0],a:arg[1],b:arg[2]});for(const y of k.K.me||[])if(y[0]===arg[0]&&y[1]===arg[1])y[3]=2;
    delete(mem.pos||{})[position()];garder();dire('Votre lecture est comptée.');sortir();
  }
  function relayer(i){
    if(i===arg[2])return finir();
    delete k.K.ap;    differer('back',i?{n:arg[0],a:arg[1],at:i}:{n:arg[0],a:arg[1]});k.K.me=(k.K.me||[]).filter(y=>!(y[0]===arg[0]&&y[1]===arg[1]));
    delete(mem.pos||{})[position()];garder();dire(i?'Merci. La suite est proposée à un autre lecteur.':'La part est de nouveau libre.');sortir();
  }

  const sortir=()=>{if(vue==='tableau'){peindre();battre()}else location.hash='#kamil/'+k.c};

  /* ---- Gestes ---- */
  const GESTES={
    fermer:()=>fermer(),
    creer,titre(v){if(v===undefined)return feuille(`<h2>Titre du Kamil</h2><form id="km-ft"><input name="v" maxlength="60" value="${esc(k.K.t)}" aria-label="Titre" required><button class="k-or">Enregistrer</button></form>${bt('fermer','Annuler','km-lien')}`);neuf.t=TITRES[v];$('#km-titre').value=neuf.t;peindreNouveau()},
    riwaya(v){neuf.t=$('#km-titre').value;neuf.r=v;if(!D.modes(v).includes(neuf.m))neuf.m='juz';peindreNouveau()},
    mode(v){neuf.m=v;peindreNouveau()},
    gens(v){const n=neuf.gens;neuf.gens=Math.max(0,Math.min(1000,n+v*(n>=100?20:n>=30?10:n>=10||n===10&&v>0?5:n<2&&v>0?2-n:1)));if(neuf.gens<2)neuf.gens=0;else{neuf.m=D.conseil(neuf.r,neuf.gens)}neuf.parts=Math.max(2,neuf.gens||40);peindreNouveau()},
    // Un choix tout prêt répond à la question d'un seul appui : il règle le découpage conseillé, que l'on peut encore changer plus bas.
    combien(v){neuf.gens=v;neuf.m=D.conseil(neuf.r,v);neuf.parts=Math.max(2,v);peindreNouveau()},
    parts(v){const n=neuf.parts;neuf.parts=Math.max(2,Math.min(1000,n+v*(n>=200?20:n>=60?5:1)));peindreNouveau()},
    but(v){if(v===undefined)return ficheBut();neuf.g=v==='boucle'?0:v==='un'?1:Math.max(2,neuf.g);peindreNouveau()},
    g(v){neuf.g=Math.max(2,Math.min(1000,neuf.g+v));peindreNouveau()},
    net(v){const relance=$('#km-feuille').open;neuf.net=v;fermer(()=>{peindreNouveau();if(relance)creer()})},
    filtre(v){filtre=v;tout=false;peindre()},tour(v){tourVu=v;if(marque)marque=new Set;peindre()},tout(){tout=true;peindre()},
    hasard:()=>prendre({}),prendre:(_,d)=>prendre({n:d.n,a:d.a}),
    lire:(_,d)=>{location.hash=`#kamil/${k.c}/lire/${d.n}/${d.a}`},
    part(_,d){const x=trouver(d.n,d.a);if(x)fichePart(x)},
    faite:(_,d)=>marquerUne(d,2),liberer:(_,d)=>marquerUne(d,0),
    confier:(_,d)=>confier(d),don:(_,d)=>donner(d,{no:+d.p}),offrir:(_,d)=>donner(d,{no:+d.p}),
    qui(v){qui=qui===v?-1:v;tout=false;peindre()},lecteur(_,d){const p=lecteur(d.p);if(p)ficheLecteur(p)},liste:()=>partager(liste()),
    avis(v){if(v===undefined)return ficheAvis();neuf.av=v;peindreNouveau();if(v)autoriser()},accord:v=>faire('edit',{av:v},()=>{toutVu();if(v)autoriser()}),
    accepter:(_,d)=>trancher(demandeDe(d),1),'accepter+':()=>trancher(demandes().slice(0,1000),1),refuser:(_,d)=>ficheRefus(d),tard(){tard=demandes().map(y=>y.n+':'+y.a+':'+y.w.no).join();bandeau()},vu(){toutVu();peindre()},
    retracter(_,d){k.dm=(k.dm||[]).filter(x=>x!==d.n+':'+d.a);faire('back',{n:d.n,a:d.a},()=>dire('Demande annulée.'))},
    marquer(v){marque=marque&&!v?null:new Set;peindre();if(v)$('#km-grille').scrollIntoView({block:'start',behavior:'smooth'})},'marquer+'(){for(const g of casesTour())if(g.libre)marque.add(g.a);peindre()},marque:v=>ficheMarque(v),
    signe:(_,d)=>prevenir([+d.p]),signes:()=>prevenir(attendus(gens()).map(p=>p.no)),signemot(_,d){const p=lecteur(d.p);if(p)ficheMot(p)},
    phrase(i){const f=$('#km-fr'),e=(f||$('#km-fs')).elements.v;e.value=(f?REFUS:PHRASES)[i];e.focus()},joindre(_,d){const p=lecteur(d.p);if(p)joindreLecteur(p,d.j)},
    noms(v){if(v===undefined)return ficheNoms();neuf.i=v;peindreNouveau()},demander:v=>faire('edit',{i:v}),limite:ficheLimite,dans:v=>faire('edit',{du:v&&Math.round(Date.now()/6e4)+v}),
    nom:()=>ficheNom(),repondre,async jelis(){delete k.K.ap;try{await agir(k,'reply');garder()}catch(x){echouer(x)}fermer(()=>{peindre();dire('Réponse envoyée à l’organisateur.')})},
    jaifini:(_,d)=>{const x=trouver(d.n,d.a);fermer(()=>{if(x){arg=[x.n,x.a,x.b];finir()}})},jepeuxpas:(_,d)=>fermer(()=>{arretVoulu=1;if(vue==='lire'){arretVoulu=0;GESTES.arret()}else location.hash=`#kamil/${k.c}/lire/${d.n}/${d.a}`}),
    couper:redecouper,coupe:v=>faire('cut',{s:D.debuts(k.K.r,v)}),
    message:()=>feuille(`<h2>Message à tous les lecteurs</h2><form id="km-fm"><textarea name="v" maxlength="140" rows="3" aria-label="Message" placeholder="Ex. Rassemblement après la prière du soir.">${esc(k.K.note)}</textarea><button class="k-or">Envoyer</button></form>${bt('fermer','Annuler','km-lien')}`),
    ouvert:()=>faire('open',{o:k.K.o?0:1}),
    'g+':()=>faire('goal',{g:k.K.g+1}),'g-':()=>faire('goal',{g:k.K.g-1}),'g0':()=>faire('goal',{g:0}),'g1':()=>faire('goal',{g:Math.max(1,...k.K.rd.map(x=>x[0]))}),
    'but+':()=>faire('goal',{g:k.K.g?Math.max(k.K.g,...k.K.rd.map(x=>x[0]))+1:0}),
    muets:()=>feuille(`<h2>Parts sans nouvelles</h2><p>Le téléphone du lecteur n’a plus donné signe depuis un moment. S’il termine malgré tout, sa lecture comptera.</p>${[15,30,60,180].map(m=>bt('libere:'+m,`Libérer celles sans nouvelles depuis ${m<60?m+' min':m/60+' h'}`,'km-contour')).join('')}${bt('fermer','Fermer','km-lien')}`),
    libere:v=>faire('free',{min:v},r=>dire(r.nb?nb(r.nb,'part libérée','parts libérées')+'.':'Aucune part à libérer.')),
    envoyer:()=>partager(invitation()),bilan:v=>ficheBilan(v),bd(v){mem.bd=v;garder();ficheBilan(tourBilan)},bn(v){mem.bn=v;garder();ficheBilan(tourBilan)},
    bilantexte:()=>partager(KamilBilan.texte(donneesBilan())),bilancopie:()=>demander('copier',{texte:KamilBilan.texte(donneesBilan())}).then(()=>dire('Bilan copié.')).catch(echouer),
    // La légende d'une image reste courte : le détail part avec le texte.
    async bilanimage(){try{partager(KamilBilan.texte({...donneesBilan(),detail:false}),await imageBilan())}catch(x){echouer(x)}},
    copier:()=>demander('copier',{texte:lien()}).then(()=>dire('Lien copié.')).catch(echouer),
    clore:()=>feuille(`<h2>Clore ce Kamil ?</h2><p>Plus personne ne pourra prendre ni valider de part. Les noms et les téléphones sont effacés.</p>${bt('bilan',ic('partage')+' Envoyer d’abord le bilan','km-contour')}${bt('close','Clore le Kamil','k-or')}${bt('fermer','Annuler','km-lien')}`),close:()=>faire('close',{},()=>{if(k.net==='local')arreterReseau()}),
    supprimer:()=>feuille(`<h2>Supprimer ce Kamil ?</h2><p>Il disparaît pour tous les participants, tout de suite et définitivement.</p>${bt('delete','Supprimer','k-or')}${bt('fermer','Annuler','km-lien')}`),
    async delete(){const e=k;try{await agir(e,'delete')}catch(x){if(x.message!=='code')return echouer(x)}mem.liste=mem.liste.filter(x=>x!==e);garder();veiller();if(e.net==='local')arreterReseau();fermer(()=>{location.hash='#kamil'})},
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
    const g=ev.target.closest('[data-kg]');if(g&&vue==='tableau'){const a=+g.dataset.kg;if(!marque)return ficheCase(a);if(!marque.delete(a))marque.add(a);return peindre()}
    const v=choixFin&&ev.target.closest('#km-texte [data-i]');if(v){choixFin=+v.dataset.i;marquer();return peindreLecture()}
    const b=ev.target.closest('[data-k]');if(!b||b.disabled)return;
    const [f,x]=b.dataset.k.split(':');if(Object.hasOwn(GESTES,f))GESTES[f](x===undefined||isNaN(x)?x:+x,{n:+b.dataset.n,a:+b.dataset.a,s:+b.dataset.s,w:+b.dataset.w,p:b.dataset.p,j:b.dataset.j,...(b.dataset.de===undefined?{}:{de:+b.dataset.de})});
  });
  document.addEventListener('submit',ev=>{
    if(!root||!root.contains(ev.target))return;ev.preventDefault();const f=ev.target,v=f.elements.v&&f.elements.v.value.trim();
    if(f.id==='km-joindre')joindre(f.elements.c.value);
    else if(f.id==='km-fd')donner({n:+f.dataset.n,a:+f.dataset.a,...(f.dataset.de===undefined?{}:{de:+f.dataset.de})},{nom:v});
    else if(f.id==='km-fn')nommer(f);
    else if(f.id==='km-fr')trancher(demandeDe({n:+f.dataset.n,a:+f.dataset.a,p:f.dataset.p}),0,v);
    else if(f.id==='km-fk')noterMarque(+f.dataset.st,v);
    else if(f.id==='km-fs')prevenir([+f.dataset.p],v);
    else if(f.id==='km-fl'){const t=Date.parse(v);if(t>Date.now())faire('edit',{du:Math.round(t/6e4)});else dire('Choisissez une heure à venir.')}
    else if(f.id==='km-fm')faire('edit',{note:v});
    else if(f.id==='km-ft')faire('edit',{t:v});
  });
  document.addEventListener('input',ev=>{if(vue==='nouveau'&&ev.target.id==='km-titre')neuf.t=ev.target.value;else if(vue==='lecteurs'&&ev.target.id==='km-qui'){cherche=ev.target.value;tout=false;peindreLecteurs()}});

  /* Carte de l'accueil : le Kamil en cours, ou l'invitation à en créer un. */
  function raccourci(){
    charger();const e=mem.liste.filter(x=>x.K&&!x.K.z&&!x.fini).sort((a,b)=>b.le-a.le)[0],a=e&&apercu(e);
    return `<a class="km-raccourci" href="#kamil${e?'/'+e.c:''}">${e?KV.anneau(a.pct):KV.badge('ختم')}<span><strong>${e?esc(e.K.t):'Khatm Kamil'}</strong><small>${e?a.ligne:'Le Coran lu en assemblée'}</small></span>${KV.FLECHE}</a>`;
  }
  return{page,mount,raccourci,actif:()=>vue};
})();
