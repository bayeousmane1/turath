import {createCommunityApi} from './community-api.mjs';
const main=document.getElementById('main'),nav=document.getElementById('nav'),account=document.getElementById('account'),notice=document.getElementById('notice');
let api=null,access=null,profile=null,route='discover',activeThread=null,seq=0,noticeTimer,chatPoll=null,archivedThreads=false;
const categories={teaching:'Enseignement',consultation:'Consultation',translation:'Traduction',research:'Recherche',manuscripts:'Manuscrits',events:'Événements',other:'Autre'};
const languages={ar:'Arabe',fr:'Français',wo:'Wolof',en:'Anglais',other:'Autre'};
const modes={online:'À distance',in_person:'En présentiel',hybrid:'Hybride'};
const statuses={draft:'Brouillon',submitted:'Soumise',withdrawn:'Retirée',approved:'Validée',rejected:'Refusée',revoked:'Révoquée',in_review:'En traitement',resolved:'Résolu',dismissed:'Classé'};
function h(tag,attrs={},...children){const el=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===null||v===undefined||v===false)continue;if(k==='class')el.className=v;else if(k==='on')for(const [event,fn] of Object.entries(v))el.addEventListener(event,fn);else if(k==='checked')el.checked=!!v;else if(k==='value')el.value=v;else el.setAttribute(k,v===true?'':String(v));}for(const c of children.flat(Infinity)){if(c!==null&&c!==undefined)el.append(c instanceof Node?c:document.createTextNode(String(c)));}return el;}
const p=(s,cls)=>h('p',{class:cls},s),card=(...c)=>h('section',{class:'card'},c),row=(...c)=>h('div',{class:'row'},c),tag=s=>h('span',{class:'tag'},s);
const empty=s=>h('div',{class:'empty'},s);
function message(text){notice.textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.textContent='',6500);}
function button(label,fn,cls=''){return h('button',{type:'button',class:cls,on:{click:async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(err){message(err?.status?'Action refusée par le serveur ('+err.status+').':String(err?.message||'Erreur réseau'));}finally{b.disabled=false;}}}},label);}
function field(name,label,{type='text',value='',options,maxlength,required=true}={}){
 let input;if(options){input=h('select',{name,required},Object.entries(options).map(([v,t])=>h('option',{value:v},t)));input.value=value||Object.keys(options)[0]||'';}
 else if(type==='textarea')input=h('textarea',{name,maxlength,required},value);
 else input=h('input',{name,type,value,required,maxlength,autocomplete:type==='password'?'current-password':name==='email'?'email':'off'});
 return h('label',{},label,input);
}
function check(name,label,checked=false){return h('label',{class:'check'},h('input',{type:'checkbox',name,checked}),label);}
function form(fields,label,fn){const f=h('form',{},fields,h('button',{type:'submit',class:'primary'},label));f.addEventListener('submit',async e=>{e.preventDefault();const btn=f.querySelector('button[type=submit]');btn.disabled=true;try{await fn(Object.fromEntries(new FormData(f)),f);}catch(err){message(err?.status?'Action refusée ('+err.status+').':String(err?.message||'Erreur réseau'));}finally{btn.disabled=false;}});return f;}
function hero(k,t,d){return h('section',{class:'hero'},p(k,'eyebrow'),h('h1',{},t),p(d));}
function stopPoll(){if(chatPoll!==null){clearInterval(chatPoll);chatPoll=null;}}
function configure(){stopPoll();seq++;nav.hidden=true;account.replaceChildren();main.replaceChildren(h('div',{class:'narrow'},hero('APERÇU PRIVÉ','Un espace pour la science.','Connecter uniquement un projet de test ou le serveur TURÂTH autorisé. Aucun compte de démonstration ni contenu fictif.'),card(h('h2',{},'Connexion au serveur'),form([field('url','URL du projet Supabase',{type:'url'}),field('key','Clé publiable sb_publishable_…')],'Continuer',async data=>{api=createCommunityApi(data.url,data.key);login();}),p('N’utilise jamais une clé secrète ou service_role. La configuration et les sessions restent en mémoire, sans stockage persistant.','muted'))));}
function authError(e,mode){
 const messages={
  bad_login_link:'Utilise le code reçu ou le lien de connexion original du Cercle. Les liens de récupération et les liens redirigés ne conviennent pas.',
  wrong_mailbox:'Vérifie que le message correspond à cette adresse. La session a été fermée.',
  otp_disabled:'La connexion par code est indisponible sur ce serveur. Utilise ton mot de passe.',
  invalid_credentials:'Adresse ou mot de passe incorrect. Vérifie le mot de passe de ton compte TURÂTH ou utilise « Mot de passe oublié ? ».',
  email_not_confirmed:'Adresse à confirmer. Ouvre « Confirmer mon e-mail » pour saisir un code ou en demander un autre.',
  email_address_not_authorized:'L’expéditeur ne peut pas écrire à cette adresse. Le service d’envoi doit être configuré par TURÂTH.',
  email_address_invalid:'Vérifie l’adresse e-mail saisie.',
  over_email_send_rate_limit:'La limite d’envoi est atteinte. Attends avant de demander un autre message.',
  over_request_rate_limit:'Trop de tentatives. Réessaie plus tard.',
  otp_expired:'Ce code est incorrect ou expiré. Demande un nouveau code depuis le même écran.',
  weak_password:'Choisis un mot de passe plus robuste.',
  same_password:'Choisis un mot de passe différent de l’ancien. Si le code a été utilisé, demande un autre code.',
  signup_disabled:'Les nouvelles inscriptions sont suspendues. Les membres peuvent toujours se connecter.',
  insufficient_aal:'Une vérification complémentaire est requise. Utilise ton application d’authentification.',
  user_already_exists:'Essaie de te connecter ou de récupérer le mot de passe de ton compte.',
  mfa_verification_failed:'Ce code de ton authentificateur n’a pas été accepté. Vérifie l’heure et le compte sélectionné.',
  missing_session:'La vérification n’a pas abouti. Demande un nouveau code.',
  network:'Connexion indisponible. Vérifie le réseau puis réessaie.'
 };
 if(Object.hasOwn(messages,e?.code))return messages[e.code];
 if(e?.status===429)return messages.over_request_rate_limit;
 if(e?.status>=500)return 'Service temporairement indisponible. Aucun envoi confirmé.';
 if(e?.status===400&&mode==='signin')return 'Connexion refusée. Vérifie l’adresse et le mot de passe TURÂTH, ou utilise « Mot de passe oublié ? ».';
 if(e?.status===400||e?.status===422)return 'La demande a été refusée. Vérifie les informations saisies avant de réessayer.';
 if(e?.name==='AbortError')return 'Le serveur ne répond pas. Réessaie.';
 return 'Impossible de terminer cette action. Vérifie le réseau et réessaie.';
}
const mailWait=new Map();
function login(mode='signin',email='',info=''){
 stopPoll();
 const visit=++seq;
 nav.hidden=true;account.replaceChildren();notice.replaceChildren();
 const currentMail=()=>main.querySelector('input[name=email]')?.value.trim()||email;
 const emailField=()=>field('email','Adresse e-mail',{type:'email',value:email,maxlength:254});
 const passwordField=(fresh=false)=>{
  const label=field('password',fresh?'Nouveau mot de passe':'Mot de passe',{type:'password',maxlength:128});
  const input=label.querySelector('input');
  input.autocomplete=fresh?'new-password':'current-password';
  if(fresh){input.minLength=12;input.placeholder='12 caractères minimum';}
  const toggle=button('Afficher',()=>{
   const visible=input.type==='text';input.type=visible?'password':'text';
   toggle.textContent=visible?'Afficher':'Masquer';toggle.setAttribute('aria-pressed',String(!visible));
  },'password-toggle');
  toggle.setAttribute('aria-pressed','false');
  return h('div',{class:'password-field'},label,toggle);
 };
 const codeField=()=>{
  const label=field('code','Code reçu par e-mail',{maxlength:8});
  const input=label.querySelector('input');
  input.inputMode='numeric';input.autocomplete='one-time-code';input.pattern='[0-9]{6,8}';
  if(mode==='confirm'||mode==='reset'){
   const toggle=button('Mon message contient un lien',()=>{
    const link=input.type!=='password';input.type=link?'password':'text';
    input.value='';input.inputMode=link?'url':'numeric';input.maxLength=link?2048:8;
    input.pattern=link?'https://.+':'[0-9]{6,8}';input.autocomplete=link?'off':'one-time-code';
    label.firstChild.textContent=link?'Adresse du bouton reçu par e-mail':'Code reçu par e-mail';
    toggle.textContent=link?'Utiliser un code':'Mon message contient un lien';
    input.focus();
   },'auth-link');
   return h('div',{},label,toggle);
  }
  return label;
 };
 const status=h('p',{class:'auth-status',role:'status','aria-live':'polite'},info);status.hidden=!info;
 const tell=(text,error=false)=>{
  status.textContent=text;status.hidden=false;
  status.classList.toggle('auth-error',error);
  status.scrollIntoView({block:'nearest'});
 };
 let busy=false;
 const run=async fn=>{
  if(busy||visit!==seq)return;
  busy=true;
  const screen=main.querySelector('.auth-screen');
  screen.setAttribute('aria-busy','true');
  screen.querySelectorAll('input,button').forEach(n=>n.disabled=true);
  try{await fn()}catch(err){if(seq===visit)tell(authError(err,mode),true)}
  finally{
   busy=false;
   screen.removeAttribute('aria-busy');
   screen.querySelectorAll('input,button').forEach(n=>n.disabled=false);
  }
 };
 const authForm=(fields,label,fn)=>form(fields,label,d=>run(async()=>{
  tell('Vérification en cours…');
  await fn({...d,email:d.email.trim()});
 }));
 const switchTo=(label,next)=>button(label,()=>login(next,currentMail()),'auth-link');
 const generic='Demande enregistrée. La livraison n’est pas confirmée.';
 const cooldown=(type,address)=>type+'|'+address.toLowerCase();
 function sent(type,address){
  const key=cooldown(type,address);
  mailWait.set(key,Date.now()+60000);
  setTimeout(()=>{if(mailWait.get(key)<=Date.now())mailWait.delete(key)},61000);
 }
 async function request(type,address){
  const wait=Math.ceil(((mailWait.get(cooldown(type,address))||0)-Date.now())/1000);
  if(wait>0){tell(`Attends encore ${wait} s avant une autre demande.`);return;}
  if(type==='confirm')await api.resendConfirmation(address);
  else if(type==='verify-login')await api.requestSignIn(address);
  else await api.requestRecovery(address);
  sent(type,address);
  if(seq===visit)login(type,address,generic+' Utilise le dernier code reçu pour cette adresse.');
 }
 const resend=(type,label)=>button(label,()=>{
  const input=main.querySelector('input[name=email]');
  if(input.reportValidity())return run(()=>request(type,input.value.trim()));
 },'auth-link');
 async function finish(address){
  try{await enter()}catch(err){
   try{await api.signOut()}catch{}
   login('signin',address,'Connexion acceptée, mais le Cercle est indisponible. Réessaie dans un instant.');
  }
 }
 let title,description,body,links;
 if(mode==='manage'){
  title='Suppression de compte';
  description='Connecte-toi pour demander la suppression de ton compte TURÂTH et de ses données, ou pour suivre une demande. Aucune invitation nécessaire.';
  body=authForm([emailField(),passwordField()],'Accéder à mes données',async d=>{
   await api.signIn(d.email,d.password);await manageData();
  });
  links=[switchTo('Mot de passe oublié ?','recover'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='send-login'){
  title='Recevoir un code de connexion';
  description='Pour un compte déjà créé. Nous demanderons un seul e-mail de connexion, sans changer ton mot de passe.';
  body=authForm([emailField()],'Envoyer mon code de connexion',d=>request('verify-login',d.email));
  links=[switchTo('J’ai déjà le message','verify-login'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='verify-login'||mode==='verify-link'){
  const byLink=mode==='verify-link';
  title=byLink?'Utiliser le lien reçu':'Saisir le code de connexion';
  description=byLink?'Si tu as reçu un bouton de connexion, copie son adresse sans l’ouvrir. Colle-la seulement ici. Le Cercle ne suit aucune redirection.':'Saisis les chiffres du dernier e-mail de connexion. Garde ce code pour toi.';
  const proof=byLink?field('code','Lien de connexion',{type:'password',maxlength:2048}):codeField();
  if(byLink)proof.querySelector('input').autocomplete='off';
  body=authForm([emailField(),proof],'Entrer dans le Cercle',async d=>{
   proof.querySelector('input').value='';
   await api.signInCode(d.email,d.code);await finish(d.email);
  });
  links=[switchTo(byLink?'Saisir un code':'Mon message contient un lien',byLink?'verify-login':'verify-link'),
    resend('verify-login','Renvoyer le code de connexion'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='signup'){
  title='Créer un compte';
  description='Une fois ton adresse confirmée, tu pourras rejoindre le Cercle. Si tu as déjà un compte, connecte-toi avec ton mot de passe habituel.';
  body=authForm([emailField(),passwordField(true)],'Créer mon compte',async d=>{
   const answer=await api.signUp(d.email,d.password);
   if(answer.signedIn)return finish(d.email);
   sent('confirm',d.email);
   login('confirm',d.email,generic+' Adresse déjà confirmée ? Choisis la connexion par code, sans refaire l’inscription.');
  });
  links=[switchTo('J’ai déjà un compte','signin'),switchTo('J’ai reçu un code','confirm')];
 }else if(mode==='confirm'){
  title='Confirmer mon e-mail';
  description='Saisis le code du message d’inscription. Si tu as déjà confirmé ton adresse, reviens à la connexion.';
  body=authForm([emailField(),codeField()],'Vérifier mon code',async d=>{
   await api.confirmEmail(d.email,d.code);login('signin',d.email,'Adresse confirmée. Connecte-toi.');
  });
  links=[switchTo('Compte existant · recevoir un code de connexion','send-login'),resend('confirm','Renvoyer le code'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='recover'){
  title='Mot de passe oublié';
  description='Saisis l’adresse utilisée dans TURÂTH. Si un compte est associé, tu pourras recevoir un code de récupération.';
  body=authForm([emailField()],'Demander un code',d=>request('reset',d.email));
  links=[switchTo('J’ai reçu un code','reset'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='reset'){
  title='Réinitialiser mon mot de passe';
  description='Utilise le code de récupération et choisis un nouveau mot de passe.';
  body=authForm([emailField(),codeField(),passwordField(true)],'Changer mon mot de passe',async d=>{
   await api.resetPassword(d.email,d.code,d.password);login('signin',d.email,'Mot de passe modifié. Connecte-toi.');
  });
  links=[resend('reset','Demander un autre code'),switchTo('Retour à la connexion','signin')];
 }else{
  title='Se connecter';
  description='Utilise ton adresse et le mot de passe choisi pour TURÂTH.';
  body=authForm([emailField(),passwordField()],'Connexion',async d=>{
   await api.signIn(d.email,d.password);await finish(d.email);
  });
  links=[switchTo('Recevoir un code de connexion','send-login'),switchTo('J’ai déjà le message','verify-login'),switchTo('Mot de passe oublié ?','recover'),switchTo('Créer un compte','signup'),switchTo('Confirmer mon e-mail','confirm'),switchTo('Compte et données','manage')];
 }
 const managing=mode==='manage';
 const intro=h('div',{class:'auth-intro'},p(managing?'TURÂTH · LE CERCLE':'TURÂTH · LIVRES ET ÉCHANGES','eyebrow'),
  h('h1',{},managing?'Compte et données':'Le Cercle des savants'),
  p(managing?'Après connexion, confirme ta demande. L’équipe vérifie le compte, le profil, les publications, les favoris et les messages avant toute suppression.':'Partage une page, découvre un ouvrage et discute en privé avec son auteur.'),
  h('div',{class:'arcade','aria-hidden':'true'},Array.from({length:5},()=>h('i'))));
 const help=['reset','confirm'].includes(mode)?h('details',{class:'auth-help'},h('summary',{},'Aucun code reçu ?'),
    p('Vérifie l’adresse et le type de demande. La confirmation concerne les comptes en attente. Pour changer un mot de passe, utilise la récupération.'),
    p('Si tu reçois un bouton, copie son adresse sans l’ouvrir et sélectionne « Mon message contient un lien ». Ne partage jamais ce lien ni ton code.')):null;
 main.replaceChildren(h('div',{class:'auth-screen'},intro,card(h('h2',{},title),p(description,'muted'),status,body,h('div',{class:'auth-links'},links),help)),
  p('Tes lectures, tes notes et tes pratiques restent sur ton appareil.','auth-footer'),...([button('Changer de serveur',configure)].filter(Boolean)));
 window.scrollTo(0,0);
}
async function enter(){access=await api.access();activeThread=null;archivedThreads=false;if(!access.member){invitation();return;}profile=await api.profile();mailWait.clear();route=profile?'discover':staff()?'admin':'profile';await show(route);}
function invitation(){stopPoll();seq++;nav.hidden=true;account.replaceChildren(button('Déconnexion',leave));main.replaceChildren(h('div',{class:'narrow'},button('Compte et données',manageData),hero('ADHÉSION','Rejoindre le cercle.','Ouvert aux comptes confirmés. Tu choisis ce que les autres membres verront.'),card(p('Publie seulement tes propres contenus ou des extraits autorisés. Respecte tes interlocuteurs et signale les abus. Aucun paiement ne sera demandé ici.'),button('Rejoindre avec mon e-mail confirmé',async()=>{await api.market('join');await enter()},'primary')),card(form([field('code','Code d’invitation',{maxlength:64})],'Activer mon accès',async d=>{if(!await api.redeemInvite(d.code))throw new Error('Invitation invalide, utilisée ou expirée.');await enter();}),p('L’accès peut être suspendu par l’administration.','muted'))));}
async function leave(){stopPoll();seq++;access=null;profile=null;activeThread=null;mailWait.clear();const done=api.signOut();login();try{await done}catch{message('Connexion fermée ici. La fin de session sur le serveur reste à confirmer.');}}
async function startChat(user){
 const ticket=seq;
 const t=await api.openThread(user);
 if(ticket!==seq)return;
 await api.setThreadPrefs(t.id,{archived:false});
 if(ticket!==seq)return;
 activeThread=t.id;archivedThreads=false;
 await show('messages');
}
async function directory(){
 const ticket=seq;
 const view=h('div',{},hero('LE CERCLE','Annuaire','Seuls les membres qui ont choisi d’apparaître ici sont visibles.'));
 const [first,blocked]=await Promise.all([api.directory(),api.blocks()]);
 const hidden=new Set(blocked.map(x=>x.blocked_id));
 const members=new Map();
 let skip=0;
 const name=field('query','Nom ou présentation',{type:'search',required:false,maxlength:100});
 const language=field('language','Langue',{options:choose(languages),required:false});
 const verified=check('verified','Profils vérifiés uniquement');
 const results=h('div',{class:'grid'}),count=p('','muted');
 const filters=h('div',{class:'directory-filters'},name,language,verified);
 const normalize=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const showMembers=()=>{
  const text=normalize(name.querySelector('input').value);
  const lang=language.querySelector('select').value;
  const rows=[...members.values()].filter(m=>!hidden.has(m.user_id)&&
   (!verified.querySelector('input').checked||m.verified)&&
   (!lang||(m.languages||[]).some(l=>[lang,normalize(languages[lang])].includes(normalize(l))))&&
   normalize(m.display_name+' '+(m.bio||'')).includes(text));
  count.textContent=rows.length+' profil'+(rows.length===1?'':'s')+' parmi les fiches chargées';
  results.replaceChildren(...rows.map(m=>card(
   h('div',{class:'member-heading'},h('span',{'aria-hidden':'true'},Array.from(m.display_name)[0]?.toUpperCase()),h('h2',{dir:'auto'},m.display_name)),
   m.verified?tag('Profil vérifié'):null,
   h('p',{dir:'auto'},m.bio||''),row((m.languages||[]).map(l=>tag(languages[l]||l))),
   m.user_id===api.userId()?button('Mon profil',()=>show('profile')):row(button('Contacter',()=>startChat(m.user_id),'primary'),
    button('Bloquer',async()=>{await api.block(m.user_id);hidden.add(m.user_id);showMembers();message('Compte bloqué. Tu peux le débloquer dans ton profil.');}))
  )));
  if(!rows.length)results.append(empty('Aucun profil à afficher pour cette sélection.'));
 };
 const append=rows=>{
  for(const user of rows)members.set(user.user_id,user);
  skip+=rows.length;
  more.hidden=rows.length<50;
  showMembers();
 };
 const more=button('Charger la suite',async()=>{const rows=await api.directory(skip);if(seq===ticket)append(rows)});
 filters.addEventListener('input',showMembers);filters.addEventListener('change',showMembers);
 append(first);view.append(card(filters),count,results,more);
 return view;
}
function staff(){
 return !!access&&['super_admin','admin','moderator'].includes(access.role);
}
function navigation(){
 nav.hidden=false;
 const items=[['market','▣','Marché'],['discover','⌕','Annonces'],['directory','◎','Annuaire'],['messages','✉','Messages'],['listings','▤','Mes annonces'],['profile','○','Profil']];
 if(staff())items.push(['admin','◇','Admin']);
 nav.replaceChildren(...items.map(([id,icon,label])=>{
  const b=button(label,()=>show(id),route===id?'active':'');
  b.prepend(h('span',{'aria-hidden':'true'},icon));
  if(route===id)b.setAttribute('aria-current','page');
  return b;
 }));
 account.replaceChildren(button('Déconnexion',leave));
}
async function show(next){
 stopPoll();
 if(!access?.member){invitation();return;}
 const id=++seq;route=next;
 if(!profile&&!(staff()&&['admin','market'].includes(next)))route='profile';
 navigation();
 main.replaceChildren(p('Chargement…','muted'));
 try{
  const node=await ({market,discover,profile:profilePage,listings,messages,admin,directory}[route]||discover)();
  if(seq===id){
   main.replaceChildren(node);
   window.scrollTo(0,0);
   const chat=main.querySelector('.chatlist');
   if(chat)chat.scrollTop=chat.scrollHeight;
  }
 }catch(e){
  if(seq===id)main.replaceChildren(card(p(e?.status?'Requête refusée ('+e.status+').':'Connexion indisponible.'),button('Réessayer',()=>show(route))));
 }
}
function choose(options){return {'':'Toutes',...options};}
function askReport(type,id){const box=card(h('h3',{},'Signaler ce contenu'),type==='message'?p('Le message signalé et sa référence seront copiés dans un dossier accessible aux modérateurs. Le reste de la conversation demeure privé.','muted'):null,form([field('reason','Motif du signalement',{type:'textarea',maxlength:2000})],'Envoyer',async d=>{await api.report(type,id,d.reason);box.remove();message('Signalement transmis.');}),button('Annuler',()=>box.remove()));main.append(box);box.scrollIntoView({block:'nearest'});}
async function discover(){
 const wrap=h('div',{},hero('ESPACE DES SAVANTS','À la rencontre du savoir.','Trouver une compétence, une recherche ou un enseignement. Chaque annonce publiée a été examinée par un administrateur.'));
 wrap.append(button('Marché du livre  ·  Acheter, vendre et partager',()=>show('market'),'primary'));
 const results=h('div',{class:'grid'}),more=h('div',{class:'row'}),favoriteIds=new Set((await api.favorites()).map(x=>x.listing_id));
 let cursor=null,filters={},gen=0,savedMode=false;
 const renderItem=item=>{const fav=button(favoriteIds.has(item.id)?'♥ Enregistrée':'♡ Enregistrer',async()=>{if(favoriteIds.has(item.id)){await api.unfavorite(item.id);favoriteIds.delete(item.id);fav.textContent='♡ Enregistrer';if(savedMode)await display(true);}else{await api.favorite(item.id);favoriteIds.add(item.id);fav.textContent='♥ Enregistrée';}});return card(tag('Savant vérifié'),h('h3',{dir:'auto'},item.title),p(item.display_name||'Annonce enregistrée','muted'),h('p',{dir:'auto'},item.description),row(tag(categories[item.category]||item.category),tag(languages[item.language]||item.language),tag(modes[item.mode]||item.mode)),row(item.owner_id!==api.userId()?button('Contacter',()=>startChat(item.owner_id),'primary'):null,fav,button('Signaler',()=>askReport('listing',item.id))));};
 const display=async(reset)=>{const ticket=++gen;if(reset){cursor=null;results.replaceChildren();}const rows=savedMode?await api.savedListings():await api.search({...filters,...(cursor||{})});if(ticket!==gen)return;if(!rows.length&&reset)results.append(empty(savedMode?'Aucune annonce enregistrée accessible.':'Aucune annonce publiée pour le moment. Retrouve les membres dans l’annuaire.'));for(const item of rows)results.append(renderItem(item));const last=rows.at(-1);cursor=last?{before:last.created_at,beforeId:last.id}:null;more.replaceChildren(...(!savedMode&&rows.length===30?[button('Voir plus',()=>display(false))]:[]));};
 const searchForm=form([h('div',{class:'filters'},field('query','Rechercher',{required:false,maxlength:200}),field('category','Domaine',{options:choose(categories),required:false}),field('language','Langue',{options:choose(languages),required:false}),field('mode','Modalité',{options:choose(modes),required:false}))],'Rechercher',async d=>{filters=d;savedMode=false;await display(true);});
 wrap.append(card(row(button('Toutes les annonces',async()=>{savedMode=false;await display(true);}),button('Mes favoris',async()=>{savedMode=true;await display(true);})),h('hr',{class:'divider'}),searchForm),results,more);await display(true);return wrap;
}
// Submission and withdrawal only. Administrative processing is a separate, human action.
async function manageData(){
 stopPoll();
 const visit=++seq;
 nav.hidden=true;
 account.replaceChildren(button('Déconnexion',leave));
 const output=h('div',{'aria-live':'polite'});
 const page=h('div',{class:'narrow'},
  hero('COMPTE TURÂTH','Compte et données','Demande la suppression de ton compte du Cercle et des données associées, même sans invitation.'),
  card(h('h2',{},'Ce que couvre la demande'),
   p('La demande concerne ton compte, ton profil, tes contributions, tes favoris et les données de messagerie qui te concernent.'),
   p('L’équipe vérifie la demande avant toute suppression. Tes lectures, notes et fichiers locaux restent sur tes appareils.')),
  output,button('Retour au Cercle',enter));
 main.replaceChildren(page);
 window.scrollTo(0,0);
 async function refresh(){
  output.replaceChildren(p('Consultation de ta demande…'));
  try{
   const request=await api.myRemoval();
   if(seq!==visit)return;
   if(request){
    const pending=request.status==='pending';
    output.replaceChildren(card(h('h2',{},pending?'Demande enregistrée':'En cours de traitement'),
     p('Reçue le '+new Date(request.requested_at).toLocaleDateString('fr-FR')+'. Ton compte reste actif pendant la vérification.'),
     pending?button('Retirer ma demande',async()=>{
      await api.cancelRemoval();
      if(seq===visit)await refresh();
     }):null));
    return;
   }
   const confirm=check('confirmed','Je souhaite demander la suppression de mon compte et de ses données.');
   confirm.querySelector('input').required=true;
   const f=form([confirm],'Envoyer ma demande de suppression',async d=>{
    if(d.confirmed!=='on'||seq!==visit)return;
    await api.requestRemoval();
    if(seq===visit)await refresh();
   });
   f.querySelector('button').className='danger';
   output.replaceChildren(card(h('h2',{},'Faire une demande'),p('Tu pourras la retirer tant que son examen n’a pas commencé.','muted'),f));
  }catch{if(seq===visit)output.replaceChildren(card(p('Le suivi des demandes est indisponible.'),button('Réessayer',refresh)));}
 }
 await refresh();
}
function intakePanel(){
 const rows=h('div',{class:'stack'});
 const load=async()=>{
  const requests=await api.pendingRemovals();
  rows.replaceChildren(...(requests.length?requests.map(request=>card(
   p(request.user_id),p(new Date(request.requested_at).toLocaleString('fr-FR'),'muted'),
   request.status==='pending'&&request.user_id!==api.userId()?button('Commencer l’examen',async()=>{
    await api.reviewRemoval(request.user_id);await load();
   }):tag(request.status==='pending'?'En attente':'Examen en cours'))):[empty('Aucune demande à traiter.')]));
 };
 return card(h('h2',{},'Demandes de suppression'),p('La prise en charge ferme la possibilité de retrait en libre-service. Elle ne supprime aucune donnée. Vérifie l’identité avant tout traitement.','muted'),
   button('Afficher les demandes',load),rows);
}
async function profilePage(){access=await api.access();const current=await api.profile(),review=await api.scholarReview(),application=await api.application().catch(e=>{if(e.status===403)return null;throw e;});const wrap=h('div',{},hero('MON COMPTE','Ton identité, ton choix.','Ton profil est privé par défaut. La visibilité dans l’annuaire est facultative.'));
 wrap.append(card(h('h2',{},'Compte et données'),button('Suivre ou demander une suppression',manageData)));
 wrap.append(card(h('h2',{},'Profil personnel'),form([field('name','Nom affiché',{value:current?.display_name||'',maxlength:100}),field('bio','Présentation',{value:current?.bio||'',type:'textarea',maxlength:2000,required:false}),field('languages','Langues (séparées par des virgules)',{value:current?.languages?.join(', ')||'',required:false,maxlength:100}),check('visible','Rendre mon profil visible aux comptes connectés',current?.directory_visible)],'Enregistrer',async d=>{profile=await api.saveProfile({display_name:d.name,bio:d.bio,languages:d.languages.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8),directory_visible:d.visible==='on'});message('Profil enregistré.');await show('discover');})));
 if(current)wrap.append(card(h('h2',{},'Vérification scientifique'),access.verified?tag('Profil vérifié'):application?p(review?'Décision : '+(statuses[review.status]||review.status)+' — '+review.reason:'Demande enregistrée, en attente de décision.'):form([field('specialties','Domaines de compétence',{type:'textarea',maxlength:1000}),field('evidence','Références et éléments justificatifs (texte uniquement)',{type:'textarea',maxlength:8000})],'Envoyer ma demande',async d=>{await api.requestVerification(d.specialties,d.evidence);message('Demande transmise.');await show('profile');}),p('Le statut vérifié est une décision de l’équipe, pas une garantie d’autorité religieuse.','muted')));
 if(current){const blocked=await api.blocks();wrap.append(card(h('h2',{},'Comptes bloqués'),blocked.length?blocked.map(b=>row(p(b.blocked_id.slice(0,8)+'…','muted'),button('Débloquer',async()=>{await api.unblock(b.blocked_id);await show('profile');}))):empty('Aucun compte bloqué.')));}
 return wrap;}
async function listings(){access=await api.access();const rows=await api.myListings(),reviews=new Map((await api.listingReviews()).map(r=>[r.listing_id,r]));const wrap=h('div',{},hero('CONTRIBUTIONS','Mes annonces.','Proposer un service de savoir. La publication nécessite une certification et une validation indépendante.'));if(access.verified)wrap.append(card(h('h2',{},'Nouvelle annonce'),form([field('title','Titre',{maxlength:160}),field('description','Description',{type:'textarea',maxlength:8000}),field('category','Domaine',{options:categories}),field('language','Langue',{options:languages}),field('mode','Modalité',{options:modes})],'Soumettre à validation',async d=>{await api.createListing({...d,status:'submitted'});message('Annonce soumise, non publiée.');await show('listings');})));else wrap.append(card(p('Tu dois obtenir un profil vérifié pour proposer une annonce.'),button('Demander une vérification',()=>show('profile'))));
 wrap.append(h('h2',{},'Mes contributions'),rows.length?rows.map(l=>card(tag(l.status==='submitted'&&reviews.has(l.id)?statuses[reviews.get(l.id).status]:statuses[l.status]||l.status),h('h3',{},l.title),p(l.description),reviews.has(l.id)?p(reviews.get(l.id).reason,'muted'):null,l.status!=='withdrawn'?button('Retirer',async()=>{if(confirm('Retirer définitivement cette annonce ?')){await api.withdraw(l.id);await show('listings');}},'danger'):null)):empty('Aucune annonce.'));return wrap;}
async function messages(){
 const viewId=seq,wrap=h('div',{},hero('MESSAGERIE','Conversations.','Messages privés entre participants. Pas de chiffrement de bout en bout ; actualisation toutes les 10 secondes lorsque la page est visible.'));
 let threads=await api.threads(archivedThreads),selected=threads.find(t=>t.id===activeThread);
 const other=t=>t.member_low===api.userId()?t.member_high:t.member_low,name=t=>t.peer_name||'Compte '+other(t).slice(0,8);
 const threadList=h('div',{class:'stack'}),sidebar=card(h('h2',{},'Messages'),row(button(archivedThreads?'Actives':'Archivées',async()=>{archivedThreads=!archivedThreads;activeThread=null;await show('messages');}),button('Actualiser',()=>refresh(true))),h('hr',{class:'divider'}),threadList);
 function renderThreads(){threadList.replaceChildren(...(threads.length?threads.map(t=>h('button',{type:'button',class:'thread '+(t.id===activeThread?'selected':''),on:{click:async()=>{activeThread=t.id;await show('messages');}}},h('strong',{},name(t),t.unread>0?' · '+t.unread+' non lus':''),p(t.last_message||'Nouvelle conversation','muted'))):[empty(archivedThreads?'Aucune conversation archivée.':'Contacte un membre depuis l’annuaire ou une annonce.')]));}
 renderThreads();
 let panel=card(empty('Choisis une conversation.')),refreshBusy=false,sendBusy=false;
 async function refresh(force=false){if(refreshBusy||sendBusy||seq!==viewId||(!force&&document.hidden))return;refreshBusy=true;try{const currentAccess=await api.access();if(seq!==viewId)return;if(!currentAccess.member){access=currentAccess;profile=null;activeThread=null;invitation();return;}threads=await api.threads(archivedThreads);if(seq!==viewId)return;renderThreads();if(selected)await refreshMessages();}catch(e){if(force)message('Actualisation indisponible.');}finally{refreshBusy=false;}}
 let refreshMessages=async()=>{};
 if(selected){
  const chat=h('div',{class:'chatlist',role:'log','aria-label':'Messages'}),read=new Set(),byId=new Map(),replyBox=h('div',{}),status=p('','muted'),searchOut=h('div',{}),blockedSet=new Set((await api.blocks()).map(x=>x.blocked_id));
  let reply=null,pending=null,more=true,initial=true,olderBusy=false,readThrough=null;
  const sorted=()=>[...byId.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
  const selectReply=m=>{reply=m;replyBox.replaceChildren(card(p('Réponse à : '+m.body.slice(0,160)),button('Annuler la réponse',()=>{reply=null;replyBox.replaceChildren();})));};
  function renderChat(bottom=false,preserve=false){const prevHeight=chat.scrollHeight,prevTop=chat.scrollTop;chat.replaceChildren(...sorted().map(m=>{const own=m.sender_id===api.userId(),original=m.reply_to?byId.get(m.reply_to):null;return h('article',{class:'bubble '+(own?'mine':'')},m.reply_to?h('div',{class:'quote'},original?'↳ '+original.body.slice(0,160):'↳ Réponse à un message précédent'):null,h('p',{dir:'auto'},m.body),m.reference?h('p',{class:'quote',dir:'auto'},'Réf. '+m.reference):null,h('div',{class:'message-meta'},new Date(m.created_at).toLocaleString('fr-FR'),own?(read.has(m.id)?' · Lu':' · Envoyé'):'',row(button('Répondre',()=>selectReply(m)),own?null:button('Signaler',()=>askReport('message',m.id)))));}));if(!byId.size)chat.append(empty('Démarrez votre échange.'));if(bottom)chat.scrollTop=chat.scrollHeight;else chat.scrollTop=preserve?prevTop+chat.scrollHeight-prevHeight:prevTop;olderButton.disabled=!more;}
  const olderButton=button('Messages précédents',async()=>{if(olderBusy||!more)return;const first=sorted()[0];if(!first)return;olderBusy=true;try{const rows=await api.messages(selected.id,{before:first.created_at,beforeId:first.id});for(const m of rows)byId.set(m.id,m);if(rows.length){const rr=await api.receipts(selected.id,rows.map(m=>m.id));for(const r of rr)read.add(r.message_id);}more=rows.length===50;renderChat(false,true);}finally{olderBusy=false;}});
  refreshMessages=async()=>{if(seq!==viewId)return;const atBottom=initial||chat.scrollHeight-chat.scrollTop-chat.clientHeight<100,latest=await api.messages(selected.id);if(seq!==viewId)return;let changed=initial;for(const m of latest){if(!byId.has(m.id))changed=true;byId.set(m.id,m);}if(initial)more=latest.length===50;if(latest.length){const rr=await api.receipts(selected.id,latest.map(m=>m.id));for(const r of rr)if(!read.has(r.message_id)){read.add(r.message_id);changed=true;}}if(seq!==viewId)return;
   if(changed)renderChat(atBottom);
   if(atBottom&&latest.length){
    const newest=latest[0].id;
    requestAnimationFrame(()=>{
     if(seq!==viewId||!chat.isConnected||document.hidden||chat.scrollHeight-chat.scrollTop-chat.clientHeight>50)return;
     const bounds=chat.getBoundingClientRect();
     if(bounds.bottom>innerHeight-60||bounds.top<0)return;
     if(readThrough===newest)return;
     readThrough=newest;
     api.markThreadRead(selected.id,newest).catch(()=>{readThrough=null;});
    });
   }
   initial=false;status.textContent='Actualisé à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});};
  const compose=form([replyBox,field('body','Message',{type:'textarea',maxlength:8000}),field('reference','Référence bibliographique (facultative)',{required:false,maxlength:1500})],'Envoyer',async(d,f)=>{if(blockedSet.has(other(selected)))throw new Error('Ce compte est bloqué.');const content={body:d.body,reference:d.reference||'',replyTo:reply?.id||null},key=JSON.stringify(content);if(!pending||pending.key!==key)pending={key,id:crypto.randomUUID()};sendBusy=true;try{await api.send(selected.id,content.body,pending.id,content);pending=null;reply=null;replyBox.replaceChildren();f.reset();}finally{sendBusy=false;}await refresh(true);});
  const searchForm=form([field('query','Rechercher dans cette conversation',{maxlength:200})],'Chercher',async d=>{const rows=await api.searchMessages(selected.id,d.query);searchOut.replaceChildren(h('h3',{},'Résultats'),...(rows.length?rows.map(m=>card(h('p',{dir:'auto'},m.body),p(m.reference,'muted'),p(new Date(m.created_at).toLocaleString('fr-FR'),'muted'))):[empty('Aucun résultat.')]),button('Fermer la recherche',()=>searchOut.replaceChildren()));});
  panel=card(h('h2',{},name(selected)),row(olderButton,button(archivedThreads?'Désarchiver':'Archiver',async()=>{await api.setThreadPrefs(selected.id,{archived:!archivedThreads});activeThread=null;await show('messages');}),button(blockedSet.has(other(selected))?'Débloquer':'Bloquer',async()=>{const id=other(selected);if(blockedSet.has(id)){await api.unblock(id);message('Compte débloqué.');}else if(confirm('Bloquer les nouveaux messages de ce compte ?')){await api.block(id);message('Compte bloqué.');}await show('messages');},'danger')),searchForm,searchOut,chat,status,compose);
  await refreshMessages();
 }
 wrap.append(h('div',{class:'conversation'},sidebar,panel));
 if(seq===viewId)chatPoll=setInterval(()=>{if(wrap.isConnected)void refresh();},10000);
 return wrap;
}
/* Private studio. User action is required at both preview and submission.
   The Android Circle WebView deliberately has no file or local collection access. */
function editorialPanel(){
 const labels={submitted:'À relire',reviewed:'Relu',changes:'Corrections demandées',withdrawn:'Retiré'};
 const panel=card(h('h2',{},'Fonds éditoriaux'),p('Espace privé de relecture entre administrateurs. Les dépôts restent hors du catalogue public.','muted'));
 const preview=h('div',{class:'stack'}),results=h('div',{class:'stack'}),receipt=h('p',{role:'status'});
 const native=location.hostname==='community.turath.invalid';
 const json=field('json','Coller le lot JSON de l’Atelier',{type:'textarea',required:false,maxlength:8388608});
 const picker=h('input',{type:'file',accept:'application/json,.json'});
 const direct=h('details',{},h('summary',{},'Saisir une œuvre'),p('Une ligne par passage. Sépare original, phonétique et traduction avec une barre verticale entourée d’espaces.'));
 const formFields={title:'Titre de l’œuvre',folder:'Fonds ou tradition',author:'Auteur ou attribution',lang:'Langue de l’œuvre',source:'Source ou cote',edition:'Édition, date et pages',rights:'Droits et preuve par support',credit:'Crédits des traductions et transcriptions'};
 let version=0,skip=0,query='',listing=0;
 function clear(){version++;preview.replaceChildren();receipt.textContent=''}
 function showPreview(items){
   const missing=items.filter(item=>!item?.text?.trim()||!['line','para','tsv','plain'].includes(item.mode)||
     Object.keys(formFields).some(k=>k!=='credit'&&!item.meta?.[k]?.trim()));
   if(missing.length)throw Error('Complète les sources, droits et métadonnées de chaque œuvre avant le dépôt.');
   const ticket=version,ok=check('rights_confirmed','Je peux partager ces textes et leurs notices avec les administrateurs.');
   const send=button('Envoyer à la relecture privée',async()=>{
     if(ticket!==version||!panel.isConnected)return;
     if(!ok.querySelector('input').checked)throw Error('Confirme les droits de partage avant le dépôt.');
     const count=await api.submitFonds(items);
     if(!panel.isConnected)return;
     if(ticket===version){
       picker.value='';json.querySelector('textarea').value='';direct.querySelector('form').reset();
       preview.replaceChildren();version++;
     }
     receipt.textContent=count+' œuvre(s) en attente de relecture.';
     skip=0;query='';filter.querySelector('input').value='';
     try{await list()}catch{message('Dépôt effectué. Actualise la file pour le retrouver.')}
   },'primary');
   preview.replaceChildren(h('h3',{},'Aperçu du dépôt'),...items.map(({meta,text})=>h('details',{},
     h('summary',{},meta.title+' · '+meta.author+' · '+meta.folder),p(meta.source+' · '+meta.edition),p(meta.rights),
     h('p',{dir:'auto'},text.slice(0,480)))),ok,send);
   preview.scrollIntoView({block:'center'});
 }
 direct.append(form([...Object.entries(formFields).map(([k,label])=>field(k,label,{maxlength:['source','rights'].includes(k)?2000:350,required:k!=='credit'})),field('text','Texte intégral',{type:'textarea',maxlength:4194304})],'Vérifier cette œuvre',async d=>{
   clear();
   const {text,...meta}=d;
   if(text.includes(' | ')&&!meta.credit.trim())throw Error('Ajoute les crédits des autres couches du texte.');
   showPreview([{text,meta,mode:'line'}]);
 }));
 const batch=h('details',{},h('summary',{},'Charger un lot TURÂTH'),p('Un seul fichier de l’Atelier, 40 œuvres et 8 Mio maximum. Les sources et les droits doivent être renseignés dans chaque notice.'),
   native?null:h('label',{},'Lot JSON à ouvrir',picker),json,button('Vérifier le lot',async()=>{
     clear();const ticket=version;
     const file=picker.files?.[0],value=json.querySelector('textarea').value.trim();
     if(file&&value)throw Error('Choisis le fichier ou le texte collé.');
     if(file?.size>8388608)throw Error('Limite de 8 Mio par lot.');
     const raw=file?await file.text():value;
     const items=await parseEditorialPack(raw);
     if(ticket===version&&panel.isConnected)showPreview(items);
   }));
 batch.addEventListener('input',clear);direct.addEventListener('input',clear);
 const filter=form([field('q','Rechercher un dépôt par titre, fonds, auteur ou cote',{maxlength:160,required:false})],'Afficher les dépôts',async d=>{skip=0;query=d.q;await list()});
 async function openSubmission(id,body){
   const data=await api.fondsDetail(id);
   if(!data||!body.isConnected)return;
   const {item,state,mine}=data;
   const render=h('div',{class:'stack'});
   for(const [k,v] of Object.entries(item.meta))if(v)render.append(p((formFields[k]||({notes:'Variantes',genre:'Genre',alt:'Autre titre'})[k]||k)+' · '+v));
   const excerpt=h('textarea',{dir:'auto',rows:12,readonly:true,'aria-label':'Transcription déposée'});excerpt.value=item.text;
   render.append(excerpt,p(data.reason||'Aucune décision consignée.'));
   if(state!=='withdrawn'){
     const options=state==='submitted'&&!mine?{changes:'Demander des corrections',reviewed:'Consigner la relecture',withdrawn:'Retirer'}:{withdrawn:'Retirer'};
     if(mine)render.append(p('Une autre personne doit relire ton dépôt.'));
     render.append(form([field('state','Décision',{options}),field('reason','Justification',{type:'textarea',maxlength:1000})],'Confirmer la décision',async d=>{
       await api.decideFonds(id,data.version,d.state,d.reason);
       receipt.textContent='Décision consignée. Aucun texte publié.';
       await list();
     }));
   }
   render.append(button('Fermer la fiche',()=>body.replaceChildren()));
   body.replaceChildren(render);
 }
 async function list(){
   const ticket=++listing,items=await api.fondsQueue(query,skip);
   if(ticket!==listing||!panel.isConnected)return;
   const cards=items.map(b=>{
     const body=h('div',{});
     return card(h('h3',{},b.title),p(b.folder+' · '+b.author),tag(labels[b.state]),button('Ouvrir le dépôt',()=>openSubmission(b.id,body)),body);
   });
   results.replaceChildren(...(cards.length?cards:[empty('Aucun dépôt ici.')]),row(
     skip?button('Dépôts précédents',()=>{skip-=25;return list()}):null,
     items.length===25?button('Dépôts suivants',()=>{skip+=25;return list()}):null));
 }
 panel.append(batch,direct,preview,receipt,filter,results);
 return panel;
}
async function parseEditorialPack(raw){
 if(!raw||new Blob([raw]).size>8388608)throw Error('Fichier absent ou supérieur à 8 Mio.');
 let doc;
 try{doc=JSON.parse(raw)}catch{throw Error('Format JSON illisible.')}
 if(doc?.schema!=='turath-fonds-v1'||!Array.isArray(doc.items)||doc.items.length<1||doc.items.length>40)throw Error('Format du lot incompatible.');
 const sha=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(doc.items)));
 if(Array.from(new Uint8Array(sha),n=>n.toString(16).padStart(2,'0')).join('')!==doc.checksum)throw Error('Empreinte du lot incorrecte.');
 return doc.items;
}

async function admin(){access=await api.access();const wrap=h('div',{},hero('CONSOLE PRIVÉE','Administration.','Chaque décision est enregistrée côté serveur. Les conversations privées ne sont pas consultables ici.'));
 if(access.role==='user'){wrap.append(empty('Accès réservé.'));return wrap;}
 if(!access.can_review&&!access.can_moderate){
  const mfa=card(h('h2',{},'Vérification en deux étapes'),p('Ouvre ton application d’authentification. Aucun code d’administration n’est envoyé par e-mail.'));
  const factors=(await api.mfaFactors()).filter(f=>f.status==='verified');
  const verify=id=>{
   const code=field('code','Code à 6 chiffres',{maxlength:6});
   code.querySelector('input').inputMode='numeric';
   return form([code],'Vérifier',async(d,f)=>{
    if(!/^\d{6}$/.test(d.code))throw new Error('Entre les six chiffres de ton authentificateur.');
    try{
     access=await api.verifyTotp(id,d.code);
     await show('admin');
    }catch(error){f.reset();message(authError(error));}
   });
  };
  for(const factor of factors)mfa.append(p(factor.friendly_name||'Authentificateur'),verify(factor.id));
  if(!factors.length)mfa.append(button('Configurer un authentificateur',async()=>{
   const factor=await api.enrollTotp();
   mfa.replaceChildren(h('h2',{},'Associer cet appareil'),p('Ajoute cette clé dans ton authentificateur puis saisis son code. Garde la clé privée.'),h('pre',{},factor.totp.secret),verify(factor.id));
  },'primary'));
  wrap.append(mfa);return wrap;
 }
 if(access.can_review){
 wrap.append(editorialPanel(),intakePanel());
 const inviteOut=h('div',{}),inviteList=h('div',{class:'stack'}),memberList=h('div',{class:'stack'}),auditList=h('div',{class:'stack'});
 const date=x=>x?new Date(x).toLocaleString('fr-FR'):'—';
 async function loadInvites(){const rows=await api.adminInvites();inviteList.replaceChildren(...(rows.length?rows.map(i=>card(tag(i.claimed_at?'Utilisée':i.revoked_at?'Révoquée':new Date(i.expires_at)<new Date()?'Expirée':'Disponible'),p('Expire : '+date(i.expires_at),'muted'),!i.claimed_at&&!i.revoked_at&&new Date(i.expires_at)>new Date()?button('Révoquer',async()=>{if(confirm('Révoquer cette invitation ?')){await api.revokeInvite(i.id);await loadInvites();await loadAudit();}},'danger'):null)):[empty('Aucune invitation créée.')]));}
 async function loadMembers(query=''){const rows=await api.adminMembers(query);memberList.replaceChildren(...(rows.length?rows.map(m=>card(h('h3',{},m.display_name||'Compte sans profil'),tag(m.revoked_at?'Suspendu':'Actif'),p(m.user_id,'muted'),p('Membre depuis '+date(m.joined_at),'muted'),button(m.revoked_at?'Rétablir':'Suspendre',async()=>{if(!confirm('Confirmer la modification des accès ?'))return;if(!await api.setMemberRevoked(m.user_id,!m.revoked_at))throw new Error('Membre introuvable.');await loadMembers(query);await loadAudit();},m.revoked_at?'':'danger'))):[empty('Aucun membre correspondant.')]));}
 async function loadAudit(){const rows=await api.adminAudit();auditList.replaceChildren(...(rows.length?rows.map(a=>card(h('strong',{},a.action),p(date(a.created_at),'muted'),p('Entité : '+a.entity_id,'muted'))):[empty('Aucune opération enregistrée.')]));}
 wrap.append(card(h('h2',{},'Invitations'),p('Code valable 7 jours, utilisable une seule fois.'),button('Créer une invitation',async()=>{const code=await api.createInvite();inviteOut.replaceChildren(h('pre',{},code),p('Transmets ce code en privé. Il ne sera plus affiché après fermeture de cet écran.','muted'),button('Copier',async()=>{await navigator.clipboard.writeText(code);message('Code copié.');}));await loadInvites();await loadAudit();},'primary'),inviteOut,inviteList),card(h('h2',{},'Accès des membres'),form([field('query','Nom ou identifiant',{required:false,maxlength:100})],'Rechercher',async d=>loadMembers(d.query)),memberList),card(h('h2',{},'Journal administratif'),button('Actualiser',loadAudit),auditList));
 await Promise.all([loadInvites(),loadMembers(),loadAudit()]);
}
 const queues=[...(access.can_review?[['scholars','Demandes de certification','user_id',['approved','rejected','revoked']],['listings','Annonces soumises','id',['approved','rejected','revoked']]]:[]),...(access.can_moderate?[['reports','Signalements','id',['in_review','resolved','dismissed']]]:[])];
 for(const [kind,title,key,states] of queues){const rows=await api.staffQueue(kind);wrap.append(h('h2',{},title),rows.length?rows.map(item=>card(h('h3',{},item.title||item.specialties||item.target_type),p(item.description||item.evidence||item.reason),p(item[key],'muted'),kind==='reports'&&item.target_type==='message'?button('Consulter uniquement le message signalé',async()=>{const rows=await api.reportEvidence(item.id);const box=card(h('h3',{},'Pièce signalée'),...rows.map(r=>h('div',{},h('p',{dir:'auto'},r.body),p(r.reference,'muted'),p(new Date(r.sent_at).toLocaleString('fr-FR'),'muted'))));main.append(box);box.scrollIntoView({block:'nearest'});}):null,form([field('status','Décision',{options:Object.fromEntries(states.map(s=>[s,statuses[s]||s]))}),field('reason','Justification',{type:'textarea',maxlength:2000})],'Enregistrer la décision',async d=>{await api.review(kind,item[key],d.status,d.reason);message('Décision enregistrée.');await show('admin');}))):empty('Aucun élément.'));}
 return wrap;}
const fcfa=n=>new Intl.NumberFormat('fr-FR').format(n)+' F CFA';
const marketState={pending:'En relecture',offer:'Prix à confirmer',published:'En ligne',withdrawn:'Retirée',paused:'Suspendue',rejected:'Refusée',requested:'Demandée',accepted:'Acceptée',cancelled:'Annulée',delivered:'Remise à confirmer',completed:'Remise confirmée'};
async function marketFile(file){
 const video=['video/mp4','video/webm'].includes(file.type);
 if(!video&&!['image/png','image/webp','image/jpeg'].includes(file.type))throw Error('Choisis une image JPEG, PNG, WebP ou une vidéo MP4 ou WebM.');
 if(!file.size||file.size>(video?2700000:12000000))throw Error('Fichier trop lourd. Réduis la vidéo à 2,7 Mo ou la photo à 12 Mo.');
 const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('Lecture du fichier impossible.'));reader.readAsDataURL(file)});
 if(video)return data;
 const img=new Image();img.src=data;await img.decode();
 const scale=Math.min(1,1560/Math.max(img.naturalWidth,img.naturalHeight));
 const canvas=document.createElement('canvas');
 canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 return canvas.toDataURL('image/jpeg',.84);
}
function marketGallery(files,title){
 const gallery=h('div',{class:'mk-gallery'}),item=h('div'),controls=row(),caption=p('','muted');
 let at=0;
 const paint=()=>{
  const src=files[at];
  if(!/^data:(image\/(jpeg|png|webp)|video\/(mp4|webm));base64,/.test(src))throw Error('Média non pris en charge.');
  const video=src.startsWith('data:video');
  const media=video?h('video',{src,controls:true,playsinline:true,preload:'metadata','aria-label':title}):h('img',{src,alt:title+' · '+(at+1)});
  media.addEventListener('error',()=>{item.replaceChildren(p('Ce média est illisible sur ton appareil.'))});
  item.replaceChildren(media);caption.textContent=(at+1)+' / '+files.length;
  controls.replaceChildren(files.length>1?button('‹ Préc.',()=>{at=(at+files.length-1)%files.length;paint()}):nullSafe(),caption,
    files.length>1?button('Suiv. ›',()=>{at=(at+1)%files.length;paint()}):nullSafe(),
    video?nullSafe():button('Agrandir',()=>{
     const d=h('dialog',{class:'mk-view'},button('Fermer',()=>d.close()),h('img',{src,alt:title}));
     d.addEventListener('close',()=>d.remove(),{once:true});gallery.append(d);d.showModal();
    }));
 };
 function nullSafe(){return document.createDocumentFragment()}
 gallery.append(item,controls);if(files.length)paint();return gallery;
}
async function market(){
 const visit=seq,uid=api.userId(),rpc=api.market;
 access=await api.access();
 const admin=access.can_review,root=h('div',{class:'mk'}),bar=h('div',{class:'mk-tabs'}),panel=h('div');
 const tabs={feed:'À la une',books:'Livres',notes:'Partages',saved:'Ma sélection',mine:'Mes publications',orders:'Réservations'};
 if(admin)Object.assign(tabs,{review:'À valider',flags:'Signalés',ledger:'Marges'});
 let mode='feed',author='',query='',ticket=0;
 root.append(h('section',{class:'mk-hero'},p('LE CERCLE   /   LIBRAIRIE','eyebrow'),h('h1',{},'Le marché du livre'),
   p('Une page à partager, un livre à transmettre.'),row(button('＋ Publier',compose),button('Actualiser',()=>load(mode,author,query),'mk-ghost'))),bar,panel);
 const current=id=>seq===visit&&ticket===id;
 function tabsView(){
  bar.replaceChildren(...Object.entries(tabs).map(([k,v])=>button(v,()=>load(k),mode===k?'primary':'')));
 }
 function compose(){
  mode='new';++ticket;tabsView();panel.replaceChildren();
  if(!profile?.directory_visible){
   panel.append(card(h('h2',{},'Publier avec un nom visible'),p('Active la visibilité de ton profil dans l’annuaire pour permettre aux lecteurs de te répondre.'),button('Régler mon profil',()=>show('profile'),'primary')));return;
  }
  const type=field('kind','Que veux-tu publier ?',{options:{book:'Livre à vendre',note:'Message, extrait, photo ou vidéo'}}),preview=h('div'),cost=field('net','Montant que tu souhaites recevoir par livre (FCFA)',{type:'number'}),stock=field('stock','Exemplaires disponibles',{type:'number',value:1});
  const price=h('div',{class:'mk-prices'},cost,stock,p('L’administration proposera une marge. Tu verras le prix final avant de le valider. Aucun paiement ici.','muted'));
  for(const [el,max] of [[cost,100000000],[stock,1000]]){const x=el.querySelector('input');x.min=1;x.max=max;x.step=1;}
  type.querySelector('select').onchange=e=>{price.hidden=e.target.value==='note';for(const el of price.querySelectorAll('input'))el.disabled=price.hidden};
  const upload=h('input',{type:'file',multiple:true,accept:'image/jpeg,image/png,image/webp,video/mp4,video/webm'});
  let media=[],reading=false,version=0;
  upload.onchange=async()=>{
   const batch=++version,files=Array.from(upload.files);media=[];reading=true;preview.replaceChildren(p('Préparation…'));
   try{
    if(files.length>4)throw Error('Quatre pièces maximum.');
    const ready=[];for(const f of files)ready.push(await marketFile(f));
    if(JSON.stringify(ready).length>3750000)throw Error('Réduis les pièces jointes à 2,7 Mo au total.');
    if(version!==batch)return;
    media=ready;preview.replaceChildren(marketGallery(media,'Aperçu'));
   }catch(e){if(version===batch){upload.value='';preview.replaceChildren(p(e.message))}}
   finally{if(version===batch)reading=false}
  };
  const editor=form([type,field('title','Titre',{maxlength:140}),field('body','Message ou description',{type:'textarea',maxlength:3000}),
    field('locality','Ville ou modalités de remise (facultatif)',{required:false,maxlength:100}),price,
    h('label',{},'Couverture, pages ou vidéo',upload),p('Jusqu’à quatre pièces, 2,7 Mo au total après compression. Évite les coordonnées personnelles et vérifie les métadonnées des vidéos.','muted'),preview,
    check('rights','J’ai le droit de diffuser ces contenus et j’accepte leur examen avant publication.')],
    'Envoyer en relecture',async d=>{
      if(!d.rights||reading||d.title.trim().length<2||d.body.trim().length<2)throw Error('Vérifie le titre, le message, les pièces et ton autorisation.');
      await rpc('post',{title:d.title,body:d.body,locality:d.locality,rights:true,net:d.kind==='book'?Number(d.net):0,stock:Number(d.stock||0),media});
      if(seq===visit){message('Publication envoyée en relecture.');await load('mine')}
    });
  panel.append(card(h('h2',{},'Nouvelle publication'),editor,button('Retour au fil',()=>load('feed'))));
 }
 function promptInside(slot,title,info,confirm,fn){
  slot.replaceChildren(card(h('strong',{},title),p(info),row(button(confirm,fn,'primary'),button('Retour',()=>slot.replaceChildren()))));
  slot.scrollIntoView({block:'nearest'});
 }
 function publication(x,id){
  const me=x.author===uid,mine=mode==='mine',live=x.state==='published',action=h('div'),gallery=h('div');
  const act=async(k,d={},dest=mode)=>{
   if(!current(id))return;
   await rpc(k,{id:x.id,...d});
   if(current(id))await load(dest,author,dest===mode?query:'');
  };
  const title=h('h2',{dir:'auto'},x.title),name=button(x.display_name,()=>load('author',x.author),'mk-name');
  const note=h('p',{dir:'auto',class:'mk-body'},x.body);
  const stats=row(tag(x.scholar?'Savant vérifié':x.net?'Vendeur':'Membre'),!live||mine?tag(marketState[x.state]):null,p(new Date(x.created).toLocaleDateString('fr-FR'),'muted'));
  const box=h('article',{class:'card mk-post'},row(h('span',{class:'mk-avatar','aria-hidden':'true'},Array.from(x.display_name)[0]),name),stats,title,note,
    x.locality?p(x.locality,'muted'):null,gallery);
  if(x.media){
    const showMedia=button('Voir les médias ('+x.media+')',async()=>{
     const files=await rpc('media',{id:x.id});
     if(!current(id))return;
     if(!files.length)throw Error('Pièces indisponibles.');
     gallery.replaceChildren(marketGallery(files,x.title),button('Masquer',()=>gallery.replaceChildren(showMedia)));
    });gallery.append(showMedia);
  }
  if(x.net)box.append(h('div',{class:'mk-price'},h('strong',{},fcfa(x.total)),p(x.state==='pending'?'Prix vendeur proposé':fcfa(x.net)+' vendeur + '+fcfa(x.margin)+' de marge TURÂTH'),p(x.stock?x.stock+' disponible'+(x.stock>1?'s':''):'Indisponible')));
  if(x.comment)box.append(p(x.comment,'muted'));
  if(live){
   const like=button('',async()=>{await rpc('like',{id:x.id,on:!x.liked});x.likes+=x.liked?-1:1;x.liked=!x.liked;paint()});
   const save=button('',async()=>{await rpc('save',{id:x.id,on:!x.saved});x.saved=!x.saved;paint();if(mode==='saved'&&!x.saved)box.remove()});
   const paint=()=>{like.textContent=(x.liked?'♥ Aimé · ':'♡ J’aime · ')+x.likes;save.textContent=x.saved?'Retirer de ma sélection':'＋ Garder';for(const [el,on] of [[like,x.liked],[save,x.saved]])el.setAttribute('aria-pressed',String(on))};
   paint();box.append(row(like,save));
   if(!me)box.append(row(button(x.net?'Écrire au vendeur':'Écrire à l’auteur',()=>startChat(x.author),'primary'),
    x.net&&x.stock?button('Réserver',()=>promptInside(action,'Demander un exemplaire',fcfa(x.total)+' au total. Aucun paiement en ligne. Organise la remise dans la messagerie.','Confirmer la demande',()=>act('reserve',{total:x.total},'orders'))):null),
    h('details',{},h('summary',{},'Sécurité et signalement'),form([field('reason','Motif du signalement',{maxlength:300})],'Signaler au Cercle',async d=>{await act('report',d);message('Signalement transmis.')}),button('Bloquer ce membre',async()=>{await api.block(x.author);await load('feed')},'danger')));
  }
  if(me&&x.state==='offer')box.append(button('Publier à '+fcfa(x.total),()=>act('publish',{total:x.total}),'primary'));
  if(me&&!['withdrawn','rejected'].includes(x.state))box.append(button('Retirer ma publication',()=>promptInside(action,'Retrait du fil','Les réservations en cours resteront dans ton historique.','Confirmer le retrait',()=>act('withdraw')),'danger'));
  if(mode==='flags'&&admin)box.append(p(x.flags.join(' · ')),form([field('reason','Motif de suspension',{maxlength:300})],'Suspendre la publication',d=>act('pause',d)));
  if(mode==='review'&&admin&&!me){
    const margin=field('margin','Marge de TURÂTH en FCFA',{type:'number',value:'0'}),amount=p('Prix final · '+fcfa(x.net));
    const input=margin.querySelector('input');input.min=0;input.max=x.net;input.oninput=()=>amount.textContent='Prix final · '+fcfa(x.net+Number(input.value));
    box.append(form(x.net?[margin,amount]:[],x.net?'Proposer ce prix':'Valider la publication',d=>act('approve',{margin:Number(d.margin||0)})),
     h('details',{},h('summary',{},'Refuser'),form([field('reason','Motif du refus',{maxlength:300})],'Confirmer le refus',d=>act('reject',d))));
  }
  box.append(action);return box;
 }
 function reservation(x,id){
   const buyer=x.buyer===uid,actions=row(),prompt=h('div');
   function add(label,key,info){
    actions.append(button(label,()=>promptInside(prompt,label,info,'Confirmer',async()=>{
     if(!current(id))return;
     await rpc(key,{id:x.post,order:x.id});if(current(id))await load('orders');
    })));
   }
   if(x.contact)actions.append(button('Écrire',()=>startChat(x.peer),'primary'));
   if(!buyer&&x.state==='requested')add('Accepter','accept','Confirme la disponibilité de cet exemplaire.');
   if(!buyer&&x.state==='accepted')add('Déclarer la remise','deliver','Le lecteur devra confirmer la réception.');
   if(buyer&&x.state==='delivered')add('Confirmer la réception','complete','Confirme seulement si tu as reçu le livre. Aucun débit ne sera effectué.');
   if(['requested','accepted'].includes(x.state))add('Annuler','cancel','Cet exemplaire redeviendra disponible.');
   return card(row(tag(buyer?'Achat':'Vente'),tag(marketState[x.state])),h('h2',{},x.title),p(x.display_name+' · '+new Date(x.changed).toLocaleDateString('fr-FR')),p(fcfa(x.net+x.margin)+' dont '+fcfa(x.margin)+' de marge'),actions,prompt);
 }
 async function load(next,owner='',search=''){
  if(visit!==seq)return;
  mode=next;query=search;author=owner;const id=++ticket;tabsView();
  const list=h('div',{class:'mk-grid'}),tail=row(),pending=p('Chargement…','muted');
  panel.replaceChildren();
  if(mode==='ledger'){
    const totals=await rpc('ledger');
    if(current(id))panel.append(card(h('h2',{},'Marges sur les remises confirmées'),p(totals.count+' exemplaire(s) · '+fcfa(totals.net)+' pour les vendeurs'),h('h2',{},fcfa(totals.margin)),p('Montant théorique. Aucun encaissement ni virement dans cette version.')));return;
  }
  if(mode!=='orders')panel.append(form([field('query','Titre, ville, auteur ou mot-clé',{required:false,value:query,maxlength:100})],'Rechercher',d=>load(next,owner,d.query)));
  else panel.append(p('Une réservation permet de convenir de la remise. Ne communique jamais ton code de connexion.'));
  panel.append(list,tail,pending);
  async function more(offset){
   const rows=mode==='orders'?await rpc('orders',{offset}):await rpc('feed',{mode,author:author||null,query,offset});
   if(!current(id))return;
   pending.remove();
   if(!offset&&!rows.length)list.append(empty(query?'Aucun résultat pour cette recherche.':mode==='feed'?'Aucune publication pour le moment. Partage une page ou propose un livre.':'Aucun élément ici pour le moment.'));
   for(const x of rows)list.append(mode==='orders'?reservation(x,id):publication(x,id));
   tail.replaceChildren();if(rows.length===12)tail.append(button('Voir la suite',()=>more(offset+12)));
  }
  try{await more(0)}catch(e){if(current(id))pending.textContent='Chargement impossible. Actualise le marché.'}
 }
 await load('feed');return root;
}
configure();
