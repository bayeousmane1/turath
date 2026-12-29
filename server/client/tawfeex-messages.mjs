// Tawfeex, les messages : la liste, une conversation, l'envoi. Un message s'affiche dès qu'on l'envoie ; s'il n'arrive pas, il reste là et se renvoie sans jamais se doubler.
// Les brouillons ne vivent qu'en mémoire : ils partent à la déconnexion ou à la fermeture, et rien de privé ne s'écrit sur l'appareil.
export function poserMessages(t){
 const {o,h,R,A,bt,img,icone,choix,page,ouvrir,retour,moi,lire,champ,rienIci,panne,echec}=t,message=o.message,api=()=>o.api();
 const PAGE=50,REFUSE='Cette personne ne peut pas recevoir ton message.';
 const listes=[null,null],salles=new Map(),brouillons=new Map(),rapides=new Map();
 let racine=null,connu=0,battement=null,tic=0,occupe=false,chez='',enVol=0;
 const autre=f=>f.member_low===moi()?f.member_high:f.member_low,cle=qui=>moi()+'|'+qui,mien=m=>m.sender_id===moi();
 const large=()=>document.body.classList.contains('deux'),ecran=()=>{const p=t.actif()?t.visible():null;return p?.messagerie?p:null},vue=()=>ecran()?.vue||null;
 const bref=(x,n)=>{x=String(x||'').replace(/\s+/g,' ').trim();return x.length>n?x.slice(0,n).replace(/\s+\S*$/,'')+'…':x};
 // Poser une suite d'éléments en laissant en place ceux qui y sont déjà : ni saut, ni relecture par le lecteur d'écran.
 function aligner(el,voulu){voulu.forEach((n,i)=>{if(el.childNodes[i]!==n)el.insertBefore(n,el.childNodes[i]||null)});while(el.childNodes.length>voulu.length)el.lastChild.remove()}

 // ---- Ce que l'on sait d'une conversation ---- Gardé le temps de la visite : la rouvrir ne fait pas attendre.
 function vider(){listes[0]=listes[1]=null;salles.clear();brouillons.clear();rapides.clear();connu=0;membres=[]}
 // D'un compte à l'autre, ce qui était commencé ou pas encore parti se range à part, sous son compte, et attend son retour. Ce qu'on avait lu se relira.
 const rangs=new Map(),SACS=[salles,brouillons,rapides];
 function ranger(){
  for(const [k,s] of salles)if(s.envois.length){s.m.clear();s.lus.clear();Object.assign(s,{fil:'',pret:false,suite:false,le:0})}else salles.delete(k);
  if(chez)rangs.set(chez,SACS.map(x=>[...x]));vider();
 }
 const verifier=()=>{const x=moi();if(!x||x===chez)return;if(chez)vider();chez=x;(rangs.get(x)||[]).forEach((l,i)=>{for(const [k,v] of l)SACS[i].set(k,v)});rangs.delete(x)};
 function salle(qui,nom=''){
  verifier();const k=cle(qui);let s=salles.get(k);
  if(!s){
   s={qui,nom:'',fil:'',m:new Map(),lus:new Set(),envois:[],file:Promise.resolve(),suite:false,pret:false,vu:'',neuf:'',nouveaux:0,le:0,archive:null,bloque:false};salles.set(k,s);
   if(salles.size>20)for(const [i,x] of salles)if(x!==s&&x!==vue()?.s&&!x.envois.length&&!brouillons.get(i)?.x.trim()){salles.delete(i);break}
  }
  if(nom)s.nom=R.sansMention(nom);return s;
 }
 function brouillon(qui){const k=cle(qui);if(!brouillons.has(k))brouillons.set(k,{x:'',ref:'',propos:null,reponse:null});return brouillons.get(k)}
 const ordre=s=>[...s.m.values()].sort((a,b)=>a.created_at<b.created_at?-1:a.created_at>b.created_at?1:a.id<b.id?-1:1);
 const filDe=s=>s.fil?listes.flatMap(L=>L?.l||[]).find(f=>f.id===s.fil):null;
 // Les derniers messages, et qui les a lus. Rien ne se demande pour une conversation qui n'existe pas encore.
 async function relever(s,n=PAGE){
  if(!s.fil){const f=await api().findThread(s.qui);if(!f){s.pret=true;return}s.fil=f.id}
  const l=await api().messages(s.fil,{n});
  // Tout est nouveau : il en manque peut-être entre les anciens et ceux-ci. On en reprend une page entière.
  if(l.length===n&&s.m.size&&!l.some(m=>s.m.has(m.id))){if(n<PAGE)return relever(s);s.m.clear();s.suite=true}
  if(!s.pret)s.suite=l.length===PAGE;
  for(const m of l)s.m.set(m.id,m);
  s.pret=true;await recus(s);
 }
 async function recus(s){
  const l=ordre(s).filter(mien),d=l.at(-1);if(!s.fil||!d||s.lus.has(d.id))return;
  const apres=l.slice(l.findLastIndex(m=>s.lus.has(m.id))+1).slice(-PAGE);
  for(const r of await api().receipts(s.fil,apres.map(m=>m.id)))s.lus.add(r.message_id);
 }
 async function anciens(s){
  const p=ordre(s)[0];if(!p||!s.suite)return;
  const l=await api().messages(s.fil,{before:p.created_at,beforeId:p.id});
  for(const m of l)s.m.set(m.id,m);s.suite=l.length===PAGE;
 }

 // ---- Envoyer ---- La conversation se crée au premier message, jamais avant. La même clé repart à chaque essai : le serveur n'en garde qu'un.
 const raison=x=>x?.status===403?REFUSE:x?.code==='P0001'?'Tu envoies beaucoup de messages. Attends une minute, puis réessaie.':t.dire(x);
 async function poster(s,texte,cleEnvoi,reference,reponse=null){
  enVol++;
  try{
   if(!s.fil)s.fil=(await api().openThread(s.qui)).id;
   const m=await api().send(s.fil,texte,cleEnvoi,{reference,replyTo:reponse});
   s.m.set(m.id,m);return m;
  }finally{enVol--}
 }
 // La conversation remonte en tête de liste. Si elle n'y était pas, on relit la liste ; archivée, elle en sort.
 async function remonter(s,m){
  const L=listes[0],f=L?.l?.find(f=>f.id===s.fil);
  if(f){f.last_message=m.body.slice(0,160);f.last_at=m.created_at;L.l.sort((a,b)=>a.last_at<b.last_at?1:-1);return peindreListe()}
  await recevoir(0);
  if(!listes[0].l.some(f=>f.id===s.fil)){await api().setThreadPrefs(s.fil,{archived:false});s.archive=false;listes[1]=null;await recevoir(0)}
  peindreListe();
 }
 function repeindre(s){const v=vue();if(v?.s===s)v.peindre();peindreListe()}
 function envoyer(s,e){e.etat='envoi';repeindre(s);s.file=s.file.then(()=>partir(s,e));return s.file}
 async function partir(s,e){
  // Une conversation appartient à la personne qui l'a ouverte : ce qu'elle a laissé en attente ne part pas sous le nom de la suivante.
  verifier();if(!s.envois.includes(e)||moi()&&salles.get(cle(s.qui))!==s)return;
  try{const m=await poster(s,e.x,e.cle,e.ref,e.reponse);s.envois=s.envois.filter(x=>x!==e);repeindre(s);void remonter(s,m).catch(()=>{})}
  catch(x){e.etat='rate';e.fini=x?.code==='session';e.reseau=!x?.status&&!e.fini;e.pourquoi=raison(x);repeindre(s);if(x?.code==='session')echec(x,{membre:s.qui,action:'ecrire'});else if(!e.reseau)message(e.pourquoi)}
 }
 // Le réseau revient, ou l'on s'est reconnecté : ce qui n'était pas parti repart tout seul.
 t.repartir=connecte=>{verifier();for(const s of [...salles.values()])for(const e of s.envois)if(e.etat==='rate'&&(e.reseau||connecte&&e.fini))void envoyer(s,e)};
 addEventListener('online',()=>t.repartir());
 // Un mot d'un seul geste, depuis une annonce. Rejette si le message n'est pas parti ; retenté, il garde sa clé.
 t.envoyerMessage=async(qui,texte,propos)=>{
  const s=salle(qui),x=texte.trim(),k=[qui,propos?.id||'',x].join('|');if(!rapides.has(k))rapides.set(k,crypto.randomUUID());
  try{const m=await poster(s,x,rapides.get(k),R.joindre('',propos,o.partage));rapides.delete(k);void remonter(s,m).catch(()=>{})}
  catch(e){throw e?.status===403||e?.code==='P0001'?Error(raison(e)):e}
 };

 // ---- Rester à jour ---- Toutes les huit secondes, une seule petite question : combien de messages non lus ? On ne relit la suite que si le nombre monte.
 async function sonder(tout=false){
  const p=ecran();if(!p||document.hidden||occupe)return;occupe=true;
  try{
   const x=await lire('pouls'),plus=(x.m||0)>connu;connu=x.m||0;t.compter(x);tic++;
   if(plus||tout||tic%5===0){if(p===racine||plus)await recevoir(0);if(p.vue){await relever(p.vue.s,tout?PAGE:20);p.vue.arrive()}peindreListe()}
   else if(p.vue&&tic%2===0){const s=p.vue.s,n=s.lus.size;await recus(s);if(s.lus.size!==n)p.vue.peindre()}
  }catch(x){if(x?.code==='session')dormir()}finally{occupe=false}
 }
 const dormir=()=>{clearInterval(battement);battement=null},veiller=()=>{dormir();tic=0;battement=setInterval(()=>void sonder(),8000)};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ecran())void sonder(true)});

 // ---- Une conversation ---- « estLa » dit si on la regarde : une page entière au téléphone, à côté de la liste sur un grand écran.
 function conversation(s,estLa){
  const b=brouillon(s.qui),noeuds=new Map();let colle=true,fini=false,montant=false,rate=0,recherche=0,minuterie;
  const prenom=()=>R.prenom(s.nom)||'ce membre';
  const em=img('','em'),nom=h('b',{}),log=h('div',{class:'chatlist',role:'log',tabindex:'-1'});
  const plus=bt('Messages précédents',()=>avant(),'puce mail-avant'),saut=bt([icone('bas'),h('span')],()=>bas(true),'puce mail-jump',{hidden:true});
  const aFond=()=>log.scrollHeight-log.scrollTop-log.clientHeight<60,bas=doux=>{log.scrollTo({top:log.scrollHeight,behavior:doux&&!t.calme()?'smooth':'auto'});colle=true;saut.hidden=true};

  // L'en-tête : la personne, chercher, le reste.
  const tete=h('div',{class:'mail-head'},bt(icone('retour'),retour,'rond mail-back',{'aria-label':'Retour'}),bt([em,nom],()=>t.profil(s.qui),'rien mail-qui'),
   bt(icone('recherche'),()=>chercher(panneau.hidden),'rond mail-find',{'aria-label':'Chercher dans la conversation'}),bt(icone('points'),()=>options(),'rond mail-tools',{'aria-label':'Options de la conversation'}));
  function nommer(){nom.replaceChildren(...t.nomme(s.qui,s.nom||'Membre').filter(Boolean));em.src=A.embleme(s.qui,s.nom||'·');nom.parentNode.setAttribute('aria-label','Page de '+(s.nom||'ce membre'));log.setAttribute('aria-label','Messages avec '+(s.nom||'ce membre'))}
  function options(){
   o.sheet(s.nom||'Conversation',[choix('personne','Voir sa page',()=>t.profil(s.qui)),choix('recherche','Chercher un mot',()=>chercher(true)),
    s.fil?choix('archive',s.archive?'Désarchiver':'Archiver',async()=>{
     const oui=!s.archive;await api().setThreadPrefs(s.fil,{archived:oui});s.archive=oui;listes[0]=listes[1]=null;message(oui?'Conversation archivée.':'Conversation de retour dans tes messages.');fermer();
    },s.archive?'':'Elle quitte la liste. Tu la retrouves dans « Archivées »'):null,
    choix('defiler','Actualiser',()=>charger()),
    s.bloque?choix('interdit','Débloquer',()=>debloquer()):choix('interdit','Bloquer '+prenom(),()=>t.bloquer(s.qui,s.nom||'ce membre',()=>{s.bloque=true;Object.assign(b,{x:'',ref:'',propos:null,reponse:null});peindreBas()}),'','grave'),
    h('p',{class:'doux'},'Échange privé, sans chiffrement de bout en bout. Un brouillon reste en mémoire jusqu’à la déconnexion ou la fermeture de Tawfeex.')],'tw-feuille');
  }
  const debloquer=async()=>{await api().unblock(s.qui);s.bloque=false;message('Blocage retiré.');peindreBas()};
  const fermer=()=>racine?.vue?.s===s&&t.visible()===racine?fermerSalle():retour();

  // Chercher un mot : ce qui est déjà ici d'abord, puis tout l'historique.
  const q=h('input',{type:'search',maxlength:200,placeholder:'Un mot de cette conversation','aria-label':'Chercher dans la conversation',enterkeyhint:'search'}),trouves=h('div',{class:'trouves'});
  const panneau=h('div',{class:'mail-find-panel',hidden:true},h('div',{class:'cherche'},icone('recherche'),q),trouves);
  function chercher(oui){panneau.hidden=!oui;if(oui)q.focus();else{q.value='';trouves.replaceChildren()}}
  q.addEventListener('input',()=>{clearTimeout(minuterie);minuterie=setTimeout(()=>trouver().catch(echec),300)});
  async function trouver(){
   const x=q.value.trim(),n=++recherche,mot=R.recherche(x);if(mot.length<2||!s.fil){trouves.replaceChildren();return}
   const ici=ordre(s).filter(m=>R.recherche(m.body+' '+m.reference).includes(mot)),la=await api().searchMessages(s.fil,x).catch(e=>{if(e?.status)throw e;return []});if(n!==recherche||fini)return;
   const l=[...new Map([...ici,...la].map(m=>[m.id,m])).values()].sort((a,c)=>a.created_at<c.created_at?1:-1);
   trouves.replaceChildren(h('small',{class:'doux',role:'status'},l.length?R.pluriel(l.length,'message'):'Aucun message avec ce mot.'),
    ...l.map(m=>bt([h('small',{},(mien(m)?'Toi':prenom())+' · '+R.quand(m.created_at)),h('span',{dir:'auto'},bref(m.body,120))],()=>viser(m.id),'trouve')));
  }
  // Aller jusqu'à un message, même ancien : on remonte page par page.
  async function viser(id){
   for(let i=0;i<20&&!s.m.has(id)&&s.suite;i++)await anciens(s);
   if(fini)return;chercher(false);peindre({ancien:true});
   const n=s.m.has(id)&&noeuds.get(clef(s.m.get(id)));if(!n){message('Ce message est trop ancien pour s’afficher ici.');return}
   colle=false;n.scrollIntoView({block:'center'});n.classList.remove('vise');void n.offsetWidth;n.classList.add('vise');
  }

  // Les bulles. Un message envoyé d'ici garde la même bulle quand le serveur le confirme.
  const clef=m=>m.sender_id===moi()?'e'+m.client_id:'m'+m.id;
  const noeud=(k,faire)=>{if(!noeuds.has(k))noeuds.set(k,faire());return noeuds.get(k)};
  const emoji=x=>x.length<40&&!/\d/.test(x)&&/\p{Extended_Pictographic}/u.test(x)&&/^[\p{Extended_Pictographic}\p{Emoji_Component}\s]+$/u.test(x);
  function bulle(m0){
   let m=m0;const {ref,titre,id}=R.relire(m.reference),cite=id||R.citee(m.body,o.partage),moiMeme=mien(m),avantLui=m.reply_to?s.m.get(m.reply_to):null;
   const temps=h('time',{}),etat=h('span',{class:'mail-etat'}),souci=h('div',{class:'mail-souci',hidden:true}),el=h('article',{class:'bubble'+(moiMeme?' mine':'')+(emoji(m.body)?' emoji':'')},
    m.reply_to?bt(avantLui?bref(avantLui.body,140):'Un message plus ancien',()=>viser(m.reply_to),'quote',{dir:'auto','aria-label':'Voir le message d’origine'}):null,
    h('p',{class:'dit-message',dir:'auto',lang:R.arabe(m.body)?'ar':null},m.body),
    ref?h('p',{class:'ref',dir:'auto'},icone('source'),h('span',{},ref)):null,
    titre||cite?h(cite?'button':'p',{type:cite?'button':null,class:'lien-pub',dir:'auto'},icone('page'),h('span',{},titre||'Voir la publication'),cite?icone('droite'):null):null,
    h('div',{class:'message-meta'},temps,etat,bt(icone('points'),()=>gestes(),'rien plus',{'aria-label':'Options du message'})),souci);
   if(cite)el.querySelector('.lien-pub').addEventListener('click',e=>{e.stopPropagation();void t.discussion(cite)});
   el.addEventListener('click',e=>{if(!e.target.closest('button')&&!String(getSelection()||''))gestes()});
   function gestes(){
    const e=m.envoi,manque=e?.etat==='rate';
    o.sheet('Message',[h('p',{class:'extrait',dir:'auto'},bref(m.body,180)),manque?choix('envoyer','Réessayer',()=>void envoyer(s,e)):null,!e?choix('repondre','Répondre',()=>{b.reponse=m;peindreBas();zone.focus()}):null,
     choix('page','Copier',()=>t.copier(m.body,'Message copié.')),
     manque?choix('corbeille','Supprimer',()=>{s.envois=s.envois.filter(x=>x!==e);repeindre(s)},'','grave'):null,
     !moiMeme?choix('drapeau','Signaler ce message',()=>t.plainte('Seuls ce message et sa référence seront envoyés à l’équipe.',x=>api().report('message',m.id,x)),'','grave'):null],'tw-feuille');
   }
   el.maj=(x,suivi,quoi)=>{
    m=x;el.classList.toggle('suivi',suivi);el.classList.toggle('manque',quoi==='rate');temps.dateTime=m.created_at;temps.textContent=R.heure(m.created_at);
    const signe=(quoi||'')+(m.envoi?.pourquoi||'');if(el.dataset.quoi===signe)return;el.dataset.quoi=signe;
    etat.textContent={lu:' · Lu',envoye:' · Envoyé',envoi:' · Envoi…'}[quoi]||'';souci.hidden=quoi!=='rate';
    souci.replaceChildren(...quoi==='rate'?[h('span',{},m.envoi.reseau?'Pas parti':m.envoi.pourquoi),bt('Réessayer',()=>void envoyer(s,m.envoi),'rien')]:[]);
   };
   return el;
  }
  function peindre({ancien=false}={}){
   if(fini)return;
   // La publication dont on vient de parler ne se répète pas à chaque message.
   if(b.propos&&[...ordre(s).slice(-10).map(m=>m.reference),...s.envois.map(e=>e.ref)].map(x=>R.relire(x).id).filter(Boolean).at(-1)===b.propos.id){b.propos=null;peindreBas()}
   const recus=ordre(s),tout=[...recus,...s.envois.map(e=>({envoi:e,id:e.cle,client_id:e.cle,sender_id:moi(),body:e.x,reference:e.ref,reply_to:e.reponse,created_at:e.le}))];
   const dernier=tout.at(-1),lu=recus.filter(m=>mien(m)&&s.lus.has(m.id)).at(-1),fond=colle,h0=log.scrollHeight,y=log.scrollTop,voulu=[];
   if(s.suite)voulu.push(plus);
   let jour='',avant=null;
   for(const m of tout){
    const j=new Date(m.created_at).toDateString();
    if(j!==jour){const d=noeud('j'+j,()=>h('p',{class:'mail-date'}));d.textContent=R.jour(m.created_at);voulu.push(d);jour=j;avant=null}
    if(m.id===s.neuf){voulu.push(noeud('neuf',()=>h('p',{class:'mail-neuf'},'Nouveaux messages')));avant=null}
    const n=noeud(clef(m),()=>bulle(m));
    // « Envoyé » ou « Lu » ne se dit que sous le dernier : quand l'autre a répondu, on sait qu'il a lu.
    n.maj(m,!!avant&&avant.sender_id===m.sender_id&&Date.parse(m.created_at)-Date.parse(avant.created_at)<6e5,m.envoi?m.envoi.etat:!mien(dernier)?'':m===lu?'lu':m===recus.filter(mien).at(-1)?'envoye':'');
    voulu.push(n);avant=m;
   }
   if(!tout.length)voulu.push(s.pret?noeud('vide',()=>h('div',{class:'mail-vide'},img(A.embleme(s.qui,s.nom||'·',true),'em'),h('b',{dir:'auto'},s.nom||'Membre'),h('p',{},'Ton premier message ouvre la conversation. Elle reste entre vous deux.'))):noeud('attente',()=>h('div',{class:'mail-attente','aria-hidden':'true'},h('i',{}),h('i',{}),h('i',{}))));
   aligner(log,voulu);
   if(fond)log.scrollTop=log.scrollHeight;else log.scrollTop=ancien?y+log.scrollHeight-h0:y;
  }
  async function avant(){
   if(montant||!s.suite||Date.now()-rate<4000)return;montant=true;
   try{await anciens(s);peindre({ancien:true})}catch(x){rate=Date.now();if(!fini)message(t.dire(x))}finally{montant=false}
  }
  // Lu : seulement quand le dernier message est vraiment sous les yeux.
  async function marquer(){
   if(fini||document.hidden||!estLa()||!s.fil||!aFond())return;
   const d=ordre(s).filter(m=>!mien(m)).at(-1),avantLui=s.vu;if(!d||s.vu===d.id)return;s.vu=d.id;
   try{
    const n=Number(await api().markThreadRead(s.fil,d.id))||0,f=filDe(s);if(f)f.unread=0;s.nouveaux=0;
    if(n){connu=Math.max(0,connu-n);void t.battre()}peindreListe();
   }catch{s.vu=avantLui}
  }
  log.addEventListener('scroll',()=>{colle=aFond();if(colle){saut.hidden=true;void marquer()}else if(log.scrollHeight-log.scrollTop-log.clientHeight>900&&saut.hidden){saut.lastChild.textContent='Derniers messages';saut.hidden=false}if(log.scrollTop<260)void avant()},{passive:true});
  const taille=new ResizeObserver(()=>{if(colle)log.scrollTop=log.scrollHeight});taille.observe(log);

  // Écrire. La publication dont on parle reste visible au-dessus du texte, avec de quoi la rouvrir ou la détacher.
  const zone=champ({name:'body',maxlength:8000,placeholder:'Ton message…','aria-label':'Ton message'}),ref=h('input',{type:'text',name:'reference',maxlength:1200,dir:'auto',placeholder:'Livre, page, verset…','aria-label':'Référence (facultatif)'});
  const envoi=h('button',{type:'submit',class:'rond or mail-envoi','aria-label':'Envoyer'},icone('envoyer')),dessus=h('div',{class:'mail-dessus'}),quick=h('div',{class:'glisse mail-quick'}),refs=h('div',{class:'mail-ref',hidden:true},icone('source'),ref,bt(icone('fermer'),()=>{ref.value=b.ref='';refs.hidden=true;zone.focus()},'rien',{'aria-label':'Retirer la référence'}));
  const joindre=bt(icone('source'),()=>{refs.hidden=!refs.hidden;if(!refs.hidden)ref.focus()},'rond mail-joindre',{'aria-label':'Joindre une référence'});
  const rang=h('div',{class:'rang'},joindre,zone,envoi),compose=h('form',{class:'chat-compose'},dessus,quick,refs,rang);
  zone.addEventListener('input',()=>{b.x=zone.value;envoi.disabled=!zone.value.trim()});ref.addEventListener('input',()=>{b.ref=ref.value});
  zone.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();expedier()}});
  envoi.addEventListener('pointerdown',e=>e.preventDefault());envoi.addEventListener('mousedown',e=>e.preventDefault()); // le clavier du téléphone reste ouvert
  compose.addEventListener('submit',e=>{e.preventDefault();expedier()});
  function poser(x){zone.value=b.x=x;envoi.disabled=!x.trim();requestAnimationFrame(zone.ajuster)}
  function peindreBas(){
   compose.classList.toggle('bloque',s.bloque);
   if(s.bloque){dessus.replaceChildren(h('div',{class:'mail-bloque'},h('p',{},'Tu as bloqué '+prenom()+' : vous ne pouvez plus vous écrire.'),bt('Débloquer',()=>debloquer(),'puce')));quick.replaceChildren();refs.hidden=true;rang.hidden=true;return}
   const p=b.propos,r=b.reponse,mots=p?p.amorces||['Salam, pourrais-tu préciser la référence de ce passage ?','Merci pour ce partage.']:[];rang.hidden=false;
   dessus.replaceChildren(...[r?h('div',{class:'mail-quote'},h('span',{},h('small',{},mien(r)?'Ton message':'Réponse à '+prenom()),h('span',{dir:'auto'},bref(r.body,120))),bt(icone('fermer'),()=>{b.reponse=null;peindreBas()},'rien',{'aria-label':'Annuler la réponse'})):null,
    p?h('div',{class:'mail-about'},bt([img(p.image,'vignette'),h('span',{},h('strong',{dir:'auto'},p.titre||'Publication'),h('small',{},[p.prix,'Voir'].filter(Boolean).join(' · ')))],()=>t.discussion(p.id),'rien',{'aria-label':'Voir '+(p.titre||'la publication')}),bt(icone('fermer'),()=>{b.propos=null;peindreBas()},'rien',{'aria-label':'Détacher la publication'})):null].filter(Boolean));
   quick.replaceChildren(...mots.map(x=>bt(x,()=>{
    if(zone.value.trim()&&!mots.includes(zone.value.trim())){zone.focus();message('Termine ton brouillon, ou efface-le, avant de choisir une suggestion.');return}
    poser(x);zone.focus();
   },'puce')));
  }
  function expedier(){
   const x=zone.value.trim();if(!x)return;
   const e={cle:crypto.randomUUID(),x,ref:R.joindre(b.ref,b.propos,o.partage),reponse:b.reponse?.id||null,le:new Date().toISOString(),etat:'envoi'};
   Object.assign(b,{x:'',ref:'',propos:null,reponse:null});poser('');ref.value='';refs.hidden=true;peindreBas();s.neuf='';s.envois.push(e);colle=true;void envoyer(s,e);bas();
  }

  // Ouvrir : ce que l'on connaît déjà, tout de suite ; le reste arrive.
  async function charger(){
   try{
    const [,bl,p]=await Promise.all([relever(s),api().blocks(),s.nom?null:lire('profil',{id:s.qui}).catch(()=>null)]);s.le=Date.now();if(fini)return;
    if(p?.nom)s.nom=R.sansMention(p.nom);s.bloque=bl.some(x=>x.blocked_id===s.qui);nommer();peindreBas();
    const n=s.nouveaux,l=ordre(s).filter(m=>!mien(m));if(n){s.neuf=l.at(-Math.min(n,l.length))?.id||'';s.nouveaux=0}
    peindre();const d=n&&noeuds.get('neuf');if(d?.isConnected&&d.offsetTop<log.scrollTop){log.scrollTop=d.offsetTop-10;colle=aFond();if(!colle){saut.lastChild.textContent='Derniers messages';saut.hidden=false}}
    void marquer();
   }catch(x){if(fini)return;if(x?.code==='session')echec(x,{membre:s.qui,action:'ecrire'});if(s.m.size||s.envois.length)message(t.dire(x));else aligner(log,[panne(x,()=>charger())])}
  }
  // De nouveaux messages pendant qu'on regarde : en bas on suit, plus haut on le dit sans bouger.
  function arrive(){
   if(fini)return;const d=ordre(s).at(-1),nouveau=d&&!mien(d)&&!noeuds.has(clef(d));
   if(nouveau&&!colle){if(!s.neuf||!s.m.has(s.neuf))s.neuf=d.id;saut.lastChild.textContent='Nouveau message';saut.hidden=false}
   peindre();void marquer();
  }
  const el=h('div',{class:'mail-panel'},tete,panneau,log,saut,compose);
  nommer();peindreBas();poser(b.x);ref.value=b.ref;refs.hidden=!b.ref;
  return {s,el,peindre,charger,arrive,marquer,
   montrer(){peindre();if(colle)bas();zone.ajuster();if(s.pret&&!s.nouveaux&&Date.now()-s.le<15000)void marquer();else void charger()},
   reprendre(){peindreBas();poser(b.x);ref.value=b.ref;refs.hidden=!b.ref;if(matchMedia('(pointer:fine)').matches)zone.focus()},
   // Partir sans avoir rien écrit : la publication attachée ne reste pas pour la prochaine fois.
   fermer(){fini=true;taille.disconnect();if(!b.x.trim()&&!b.ref.trim())Object.assign(b,{propos:null,reponse:null});s.neuf=''},cacher(){panneau.hidden||chercher(false)}};
 }

 // ---- Au téléphone, une page ---- Le retour ramène où l'on était : la liste, ou l'annonce d'où l'on écrivait.
 function pageConversation(s){
  const p=page('conversation',s.nom?'Conversation avec '+s.nom:'Conversation');p.messagerie=true;p.qui=s.qui;p.intention={membre:s.qui,action:'ecrire'};
  p.vue=conversation(s,()=>t.actif()&&t.visible()===p);p.el.append(p.vue.el);
  p.revenir=()=>{veiller();p.vue.montrer()};p.quitter=()=>{dormir();if(p.partie)p.vue.fermer();else p.vue.cacher()};p.rafraichir=()=>p.vue.charger();
  ouvrir(p);p.vue.reprendre();return p;
 }
 // ---- Sur un grand écran, à côté de la liste ----
 function fermerSalle(){if(!racine?.vue)return;racine.vue.fermer();racine.vue=null;racine.el.classList.remove('mail-active');racine.salle.replaceChildren(accueilSalle());peindreListe();if(Date.now()-(listes[archives]?.le||0)>2e4)void rafraichirListe()}
 const accueilSalle=()=>rienIci('messages','Tes échanges privés','Choisis une conversation, ou écris à un membre.',bt([icone('plume'),'Écrire à quelqu’un'],()=>nouveau(),'bouton contour'));
 function ouvrirSalle(s){
  racine.vue?.fermer();racine.vue=conversation(s,()=>t.actif()&&t.visible()===racine&&racine.vue?.s===s);racine.salle.replaceChildren(racine.vue.el);racine.el.classList.add('mail-active');
  peindreListe();racine.vue.montrer();racine.vue.reprendre();
 }
 const entrer=s=>racine&&t.visible()===racine&&t.actif()&&large()?ouvrirSalle(s):pageConversation(s);
 // Écrire à quelqu'un, d'où que l'on vienne. « propos » : la publication dont on parle ; « amorce » : un début de message.
 t.converser=(qui,{propos=null,amorce='',nom=''}={})=>{
  if(!qui||qui===moi())return;const s=salle(qui,nom),b=brouillon(qui);
  if(propos){if(b.x.trim()&&b.propos?.id!==propos.id)message('Ton brouillon a été gardé. Vérifie de quoi il parle avant de l’envoyer.');else b.propos=propos}
  if(amorce&&!b.x.trim())b.x=amorce;
  const v=vue();if(v?.s===s){v.reprendre();return}
  entrer(s);
 };

 // ---- La liste ----
 let archives=0,nonLus=false,mot='',membres=[],vol=0,minuterie;
 async function recevoir(a,plus=false){
  const qui=moi(),L=listes[a]||{l:[],pages:1,suite:false,le:0},l=await api().threads(!!a,plus?L.pages*PAGE:0);if(qui!==moi())return;
  // Les premières remplacent les anciennes ; les pages déjà ouvertes plus bas restent.
  const base=plus||L.pages>1?L.l:[];L.l=[...new Map([...base,...l].map(f=>[f.id,f])).values()].sort((x,y)=>x.last_at<y.last_at?1:-1);
  if(plus)L.pages++;if(plus||L.pages===1)L.suite=l.length===PAGE;L.le=Date.now();listes[a]=L;
  for(const f of l){const s=salles.get(cle(autre(f)));if(s){s.fil=f.id;s.archive=f.archived;if(f.peer_name)s.nom=R.sansMention(f.peer_name)}}
  const v=vue(),f=v&&l.find(f=>f.id===v.s.fil);if(f&&v.s.vu&&ordre(v.s).filter(m=>!mien(m)).at(-1)?.id===v.s.vu)f.unread=0;
 }
 const rafraichirListe=async()=>{try{await recevoir(archives);if(!archives&&!listes[0].l.length&&!listes[1])await recevoir(1);if(racine){racine.panne?.remove();racine.panne=null}}catch(x){if(!listes[archives]&&racine){racine.panne=panne(x,()=>rafraichirListe());racine.signe='';racine.liste.replaceChildren(racine.panne);return}message(t.dire(x))}peindreListe()};
 function rangFil(f){
  const s=salles.get(cle(f.qui)),b=brouillons.get(cle(f.qui)),e=s?.envois.at(-1),nom=f.nom||'Compte fermé',ici=racine.vue?.s.qui===f.qui;
  const dit=e?[e.etat==='rate'?'Pas parti':'Envoi…',e.x]:b?.x.trim()&&!ici?['Brouillon',b.x]:['',f.last_message||'Nouvelle conversation'];
  const r=bt([img(A.embleme(f.qui,f.nom||'·'),'em'),h('span',{class:'mail-copy'},h('strong',{},t.nomSeul(f.qui,nom)),h('span',{class:'muted',dir:'auto'},R.exemple(f.qui)?[t.mention(),' ']:null,dit[0]?h('b',{class:e?.etat==='rate'?'rate':''},dit[0]):null,(dit[0]?' · ':'')+bref(dit[1],90))),
   h('span',{class:'mail-fin'},h('time',{},f.last_at?R.quand(f.last_at):''),f.unread>0?h('span',{class:'mail-count','aria-label':R.pluriel(f.unread,'non lu')},f.unread>99?'99+':String(f.unread)):null)],
   ()=>{const x=salle(f.qui,f.nom);if(f.id)x.fil=f.id;x.archive=!!f.archived;x.nouveaux=f.unread||0;entrer(x)},'thread'+(ici?' selected':f.unread>0?' non-lu':''));
  if(ici)r.setAttribute('aria-current','true');return r;
 }
 function peindreListe(){
  if(!racine||racine.panne)return;const L=listes[archives],q=R.recherche(mot);
  if(!L){racine.signe='';racine.liste.replaceChildren(...t.attentesLignes());return}
  // Un message commencé pour quelqu'un avec qui la conversation n'existe pas encore se retrouve aussi ici.
  const connus=new Set(listes.flatMap(x=>x?.l||[]).map(autre)),seuls=archives?[]:[...salles.values()].filter(s=>!connus.has(s.qui)&&(s.envois.length||brouillons.get(cle(s.qui))?.x.trim())).map(s=>({qui:s.qui,nom:s.nom,id:s.fil,unread:0}));
  const tous=[...seuls,...L.l.map(f=>({...f,qui:autre(f),nom:f.peer_name}))],vides=!tous.length&&!archives,l=tous.filter(f=>(!nonLus||f.unread>0)&&(!q||R.recherche((f.nom||'')+' '+(f.last_message||'')).includes(q)));
  racine.el.classList.toggle('sans-fil',vides&&!listes[1]?.l.length);
  const deja=new Set(l.map(f=>f.qui)),gens=q.length>1?membres.filter(x=>!deja.has(x.id)&&x.id!==moi()):[],y=racine.liste.scrollTop;
  const signe=JSON.stringify([archives,nonLus,q,L.suite,racine.vue?.s.qui,gens.map(x=>x.id),l.map(f=>[f.qui,f.nom,f.last_message,f.unread,R.quand(f.last_at),brouillons.get(cle(f.qui))?.x.slice(0,120),salles.get(cle(f.qui))?.envois.at(-1)?.etat])]);
  if(signe===racine.signe&&racine.liste.childNodes.length)return;racine.signe=signe;
  racine.liste.replaceChildren(...[...l.map(rangFil),
   !l.length&&!gens.length?q||nonLus?h('p',{class:'doux mail-rien'},nonLus&&!q?'Tout est lu.':'Aucun échange à ce nom.'):archives?h('p',{class:'doux mail-rien'},'Aucune conversation archivée.')
    :rienIci('messages','Pas encore de message','Demande une précision, réserve un article, remercie quelqu’un : tes échanges privés arrivent ici.',bt('Trouver un membre',()=>nouveau(),'bouton or'),bt('Voir le Marché',()=>t.aller('marche'),'bouton contour')):null,
   gens.length?h('h2',{class:'inter'},'Écrire à'):null,...gens.map(rangMembre),
   L.suite&&!q&&!nonLus?bt('Voir plus de conversations',async()=>{await recevoir(archives,true);peindreListe()},'puce mail-suite'):null].filter(Boolean));
  racine.liste.scrollTop=y;
 }
 const rangMembre=x=>bt([img(A.embleme(x.id,x.nom),'em'),h('span',{class:'mail-copy'},h('strong',{},t.nomSeul(x.id,x.nom,x.sv)),h('span',{class:'muted',dir:'auto'},t.precise(x.id,x.bio||'Membre')))],()=>{o.closeSheets();t.converser(x.id,{nom:x.nom})},'thread');
 // Commencer une conversation : un nom, et l'on écrit.
 function nouveau(){
  const q=h('input',{type:'search',maxlength:100,placeholder:'Un nom, un métier, un savoir','aria-label':'Chercher un membre'}),l=h('div',{class:'mail-choix'},t.attentesLignes());let n=0,attente;
  const chercher=async()=>{const k=++n,x=(await lire('membres',{q:q.value.trim(),n:20})).filter(x=>x.id!==moi());if(k===n)l.replaceChildren(...x.length?x.map(rangMembre):[h('p',{class:'doux mail-rien'},(q.value.trim()?'Personne à ce nom.':'Aucun autre membre à montrer pour l’instant.')+' Seuls ceux qui montrent leur profil apparaissent.')])};
  q.addEventListener('input',()=>{clearTimeout(attente);attente=setTimeout(()=>chercher().catch(echec),300)});
  o.sheet('Écrire à quelqu’un',[h('div',{class:'cherche'},icone('recherche'),q),l],'tw-feuille haute');chercher().catch(x=>{l.replaceChildren();echec(x)});if(matchMedia('(pointer:fine)').matches)q.focus();
 }
 t.pageMessages=()=>{
  verifier();const p=racine=page('messages','Messages');p.messagerie=true;p.intention={action:'messages'};archives=0;nonLus=false;mot='';membres=[];
  const q=h('input',{type:'search',maxlength:100,placeholder:'Nom ou dernier message','aria-label':'Filtrer les conversations'});p.liste=h('div',{class:'mail-list'});p.salle=h('section',{class:'mail-salle','aria-label':'Conversation'},accueilSalle());
  q.addEventListener('input',()=>{mot=q.value;peindreListe();clearTimeout(minuterie);const n=++vol,x=mot.trim();if(x.length<2){membres=[];return}
   minuterie=setTimeout(async()=>{try{const l=await lire('membres',{q:x,n:8});if(n===vol){membres=l;peindreListe()}}catch{}},350)});
  const choisir=async v=>{nonLus=v==='nonlus';archives=v==='archives'?1:0;peindreListe();if(Date.now()-(listes[archives]?.le||0)>2e4)await rafraichirListe()};
  p.el.append(h('section',{class:'mail-rail','aria-label':'Conversations'},h('div',{class:'tete'},h('h1',{},'Messages'),bt(icone('plume'),()=>nouveau(),'rond',{'aria-label':'Écrire à quelqu’un'})),
   h('div',{class:'cherche'},icone('recherche'),q),t.rangee('Montrer',[['','Toutes'],['nonlus','Non lus'],['archives','Archivées']],'',choisir,'mail-tri'),p.liste),p.salle);
  let y=0;p.revenir=()=>{
   veiller();const L=listes[archives];if(!L||Date.now()-L.le>2e4||t.nonLus()!==connu){connu=t.nonLus();void rafraichirListe()}peindreListe();p.liste.scrollTop=y;p.vue?.montrer();
  };
  p.quitter=()=>{dormir();y=p.liste.scrollTop;if(p.partie){p.vue?.fermer();if(racine===p)racine=null}};
  p.rafraichir=()=>Promise.all([rafraichirListe(),p.vue?.charger()]);
  // L'écran a rétréci pendant une conversation : le retour ramène d'abord à la liste.
  p.fermer=()=>{if(p.vue&&!large()){fermerSalle();return false}};
  return p;
 };

 const oublier=t.oublierMoi;t.oublierMoi=garde=>{oublier(garde);dormir();if(garde)ranger();else{rangs.clear();vider()}chez=''};
 // Les exemples repartent de zéro : leurs conversations n'existent plus.
 t.oublierExemples=()=>{for(const [k,s] of salles)if(R.exemple(s.qui))salles.delete(k);listes[0]=listes[1]=null};
 const chemin=t.enChemin;t.enChemin=()=>chemin()||(enVol?'Un message est en train de partir. Attends un instant.':'');
}
