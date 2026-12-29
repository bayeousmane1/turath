import {createCommunityApi,mergeWird} from './community-api.mjs';
import {creerTawfeex} from './tawfeex.mjs';
import {astre,embleme} from './tawfeex-art.mjs';
import {adresse,invitation as inviter,lireAdresse,typo} from './tawfeex-regles.mjs';
const main=document.getElementById('main'),nav=document.getElementById('nav'),account=document.getElementById('account'),notice=document.getElementById('notice');
// L'application, le site et la page « Supprimer mon compte » ouvrent ce même code. Ce qui les distingue est écrit dans la page (voir assembler.py).
const dit=nom=>document.querySelector('meta[name='+nom+']')?.getAttribute('content')||'';
const maison=document.querySelector('link[rel=up]')?.getAttribute('href')||'',partage=dit('partage'),parCourriel=dit('connexion')==='e-mail',seulCompte=document.documentElement.dataset.seul==='compte';
let api=null,access=null,profile=null,route='discover',activeThread=null,seq=0,noticeTimer,chatPoll=null,archivedThreads=false;
const categories={teaching:'Enseignement',consultation:'Consultation',translation:'Traduction',research:'Recherche',manuscripts:'Manuscrits',events:'Événements',other:'Autre'};
const languages={ar:'Arabe',fr:'Français',wo:'Wolof',en:'Anglais',other:'Autre'};
const modes={online:'À distance',in_person:'En présentiel',hybrid:'Hybride'};
const statuses={draft:'Brouillon',submitted:'Soumise',withdrawn:'Retirée',approved:'Validée',rejected:'Refusée',revoked:'Révoquée',in_review:'En traitement',resolved:'Résolu',dismissed:'Classé'};
const BRUT=new Set(['textarea','option','pre']);   // ce qui se relit tel quel : aucune espace n'y est changée
function h(tag,attrs={},...children){const el=document.createElement(tag),lu=BRUT.has(tag)?String:typo;for(const [k,v] of Object.entries(attrs)){if(v===null||v===undefined||v===false)continue;if(k==='class')el.className=v;else if(k==='on')for(const [event,fn] of Object.entries(v))el.addEventListener(event,fn);else if(k==='checked')el.checked=!!v;else if(k==='value')el.value=v;else el.setAttribute(k,v===true?'':String(v));}for(const c of children.flat(Infinity)){if(c!==null&&c!==undefined)el.append(c instanceof Node?c:document.createTextNode(lu(c)));}return el;}
const p=(s,cls)=>h('p',{class:cls},s),card=(...c)=>h('section',{class:'card'},c),row=(...c)=>h('div',{class:'row'},c),tag=s=>h('span',{class:'tag'},s);
const empty=s=>h('div',{class:'empty'},s);
// Un mot en bas de l'écran, au-dessus de tout, même d'une feuille ouverte.
function message(text){
 notice.textContent=text;try{notice.hidePopover?.();if(text)notice.showPopover?.()}catch{}
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{notice.textContent='';try{notice.hidePopover?.()}catch{}},Math.min(7000,2600+text.length*45));
}
function explain(e){
 if(!e?.status)return e?.name==='TypeError'?'Connexion indisponible. Vérifie le réseau puis réessaie.':e?.message||'Connexion interrompue. Réessaie.';
 const errors={'40001':'Le tarif vient de changer. Actualise les conditions et vérifie le nouveau prix.',
 '23505':'Déjà enregistré. Actualise la page pour voir le résultat.',
 '23514':'Vérifie la longueur du texte, le prix ou la quantité. Ta saisie est conservée.',
 '42501':'Cette action est indisponible. Vérifie ton profil et les droits associés.',
 'PGRST202':'Cette fonction est en cours de mise à jour. Réessaie dans un instant.'};
 return errors[e.code]||(e.status===401?'Reconnecte-toi à Tawfeex.':e.status===429?'Trop de tentatives. Patiente un instant.':e.status>=500?'Service indisponible. Réessaie dans un instant.':'Vérifie les champs et les autorisations de ce compte.');
}
function button(label,fn,cls=''){return h('button',{type:'button',class:cls,on:{click:async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(err){message(explain(err));}finally{b.disabled=false;}}}},label);}
function field(name,label,{type='text',value='',options,maxlength,required=true}={}){
 let input;if(options){input=h('select',{name,required},Object.entries(options).map(([v,t])=>h('option',{value:v},t)));input.value=value||Object.keys(options)[0]||'';}
 else if(type==='textarea')input=h('textarea',{name,maxlength,required},value);
 else input=h('input',{name,type,value,required,maxlength,autocomplete:type==='password'?'current-password':name==='email'?'email':'off'});
 return h('label',{},label,input);
}
function check(name,label,checked=false){return h('label',{class:'check'},h('input',{type:'checkbox',name,checked}),label);}
function form(fields,label,fn){const f=h('form',{},fields,h('button',{type:'submit',class:'primary'},label));f.addEventListener('submit',async e=>{e.preventDefault();const btn=f.querySelector('button[type=submit]');if(btn.disabled)return;btn.disabled=true;f.querySelector('.inline-error')?.remove();try{await fn(Object.fromEntries(new FormData(f)),f);}catch(err){const issue=h('p',{class:'inline-error',role:'alert'},explain(err));btn.before(issue);issue.scrollIntoView({block:'nearest'});}finally{btn.disabled=false;}});return f;}
function hero(k,t,d){return h('section',{class:'hero'},p(k,'eyebrow'),h('h1',{},t),p(d));}
// Les règles de Tawfeex : lues avant de rejoindre, relues depuis « Compte et données ».
const REGLES=['Publie seulement tes propres contenus, ou des extraits que tu as le droit de partager.',
 'Ni insulte, ni haine, ni harcèlement, ni menace.',
 'Aucun contenu sexuel ou violent, et rien que la loi interdit.',
 'Ni publicité, ni arnaque, ni demande d’argent.',
 'Ne te fais pas passer pour quelqu’un d’autre, et ne publie pas les informations privées d’une autre personne.',
 'Signale ce qui enfreint ces règles. L’équipe l’examine, retire ce qui doit l’être et peut suspendre un compte.'];
const regles=()=>h('ul',{class:'rules'},REGLES.map(r=>h('li',{},r)));
function stopPoll(){if(chatPoll!==null){clearInterval(chatPoll);chatPoll=null;}}
function configure(){stopPoll();seq++;vieux();nav.hidden=true;main.replaceChildren(h('div',{class:'narrow'},hero('APERÇU PRIVÉ','Un espace pour la science.','Connecter uniquement un projet de test ou le serveur TURÂTH autorisé. Aucun compte de démonstration ni contenu fictif.'),card(h('h2',{},'Connexion au serveur'),form([field('url','URL du projet Supabase',{type:'url'}),field('key','Clé publiable sb_publishable_…')],'Continuer',async data=>{api=createCommunityApi(data.url,data.key,{onSession:keepSession});await start();}),p('N’utilise jamais une clé secrète ou service_role. La configuration reste en mémoire. La session n’est gardée que si tu choisis « Rester connecté ».','muted'))));}
function authError(e,mode){
 const messages={
  bad_login_link:'Utilise le code reçu ou le lien de connexion original de Tawfeex. Les liens de récupération et les liens redirigés ne conviennent pas.',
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
// Venue pour supprimer son compte, la personne arrive à « Compte et données » quel que soit le moyen de connexion.
let viaManage=false;
function login(mode='signin',email='',info=''){
 if(seulCompte&&mode==='signin')mode='manage';
 if(mode==='manage')viaManage=true;else if(mode==='signin')viaManage=false;
 stopPoll();
 const visit=++seq;
 route='login';vieux('Connexion');nav.hidden=true;notice.replaceChildren();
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
 const generic='Si cette adresse est la bonne, un code arrive dans quelques minutes. Regarde aussi dans les courriers indésirables.';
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
  if(seq===visit)login(type,address,generic+' Seul le dernier code reçu fonctionne.');
 }
 const resend=(type,label)=>button(label,()=>{
  const input=main.querySelector('input[name=email]');
  if(input.reportValidity())return run(()=>request(type,input.value.trim()));
 },'auth-link');
 async function finish(address){
  const manage=viaManage;viaManage=false;
  try{await (manage?manageData():enter())}catch(err){
   try{await api.signOut()}catch{}
   login('signin',address,'Connexion acceptée, mais Tawfeex est indisponible. Réessaie dans un instant.');
  }
 }
 let title,description,body,links;
 if(mode==='manage'){
  title='Suppression de compte';
  description='Connecte-toi pour demander la suppression de ton compte TURÂTH et de ses données, ou pour suivre une demande. Aucune invitation nécessaire.';
  body=authForm([emailField(),passwordField()],'Accéder à mes données',async d=>{
   await api.signIn(d.email,d.password);await manageData();
  });
  links=[switchTo('Sans mot de passe : recevoir un code','send-login'),switchTo('Mot de passe oublié ?','recover'),seulCompte?null:switchTo('Retour à la connexion','signin')];
 }else if(mode==='send-login'){
  title='Recevoir un code de connexion';
  description='Pour un compte déjà créé. Nous demanderons un seul e-mail de connexion, sans changer ton mot de passe.';
  body=authForm([emailField()],'Envoyer mon code de connexion',d=>request('verify-login',d.email));
  links=[switchTo('J’ai déjà le message','verify-login'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='verify-login'||mode==='verify-link'){
  const byLink=mode==='verify-link';
  title=byLink?'Utiliser le lien reçu':'Saisir le code de connexion';
  description=byLink?'Si tu as reçu un bouton de connexion, copie son adresse sans l’ouvrir. Colle-la seulement ici. Tawfeex ne suit aucune redirection.':'Saisis les chiffres du dernier e-mail de connexion. Garde ce code pour toi.';
  const proof=byLink?field('code','Lien de connexion',{type:'password',maxlength:2048}):codeField();
  if(byLink)proof.querySelector('input').autocomplete='off';
  body=authForm([emailField(),proof],viaManage?'Continuer':'Entrer dans Tawfeex',async d=>{
   proof.querySelector('input').value='';
   await api.signInCode(d.email,d.code);await finish(d.email);
  });
  links=[switchTo(byLink?'Saisir un code':'Mon message contient un lien',byLink?'verify-login':'verify-link'),
    resend('verify-login','Renvoyer le code de connexion'),switchTo('Retour à la connexion','signin')];
 }else if(mode==='signup'){
  title='Créer un compte';
  description='Une fois ton adresse confirmée, tu pourras rejoindre Tawfeex. Si tu as déjà un compte, connecte-toi avec ton mot de passe habituel.';
  body=authForm([emailField(),passwordField(true)],'Créer mon compte',async d=>{
   const answer=await api.signUp(d.email,d.password);
   if(answer.signedIn)return finish(d.email);
   sent('confirm',d.email);
   login('confirm',d.email,generic+' Tu avais déjà un compte ? Reviens à la connexion.');
  });
  body=h('div',{},providers(),body);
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
  body=h('div',{},providers(),body,keepBox());
  links=[switchTo('Créer un compte','signup'),switchTo('Mot de passe oublié ?','recover'),h('details',{},h('summary',{},'Autres façons d’entrer'),switchTo('Recevoir un code de connexion','send-login'),switchTo('J’ai déjà le message','verify-login'),switchTo('Confirmer mon e-mail','confirm')),switchTo('Compte et données','manage')];
 }
 const managing=mode==='manage';
 const intro=h('div',{class:'auth-intro'},h('img',{src:astre('emeraude'),alt:''}),
  h('h1',{},managing?'Compte et données':['Tawfeex',h('span',{lang:'ar','aria-hidden':'true'},'توفيق')]),
  p(managing?'Après connexion, confirme ta demande. L’équipe vérifie le compte, le profil, les publications, les favoris et les messages avant toute suppression.':'Demande, partage, trouve.'));
 const help=['reset','confirm'].includes(mode)?h('details',{class:'auth-help'},h('summary',{},'Aucun code reçu ?'),
    p('Vérifie l’adresse et le type de demande. La confirmation concerne les comptes en attente. Pour changer un mot de passe, utilise la récupération.'),
    p('Si tu reçois un bouton, copie son adresse sans l’ouvrir et sélectionne « Mon message contient un lien ». Ne partage jamais ce lien ni ton code.')):null;
 main.replaceChildren(h('div',{class:'auth-screen'},intro,card(h('h2',{},title),p(description,'muted'),status,body,h('div',{class:'auth-links'},links),help)),...[seulCompte?null:
  button('Lire Tawfeex sans compte',lire,'auth-link guest-back')].filter(Boolean),
  p('Tes lectures, tes notes et tes pratiques restent sur ton appareil.','auth-footer'),...([button('Changer de serveur',configure)].filter(Boolean)));
 window.scrollTo(0,0);
}
// ---- Reading without an account, kept sessions, Google/Facebook and wird sync ----
const KEEP='turath.cercle.keep',REMEMBER='turath.cercle.remember',PKCE='turath.cercle.pkce';
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}};
// Search alerts: kept on this device only, at most ten, cleared on sign-out.
const ALERTS='turath.cercle.alerts',alertModes={books:'Marché',feed:'Fil',questions:'Questions'};
function savedAlerts(){
 try{const a=JSON.parse(store.get(ALERTS)||'[]');
  return Array.isArray(a)?a.filter(x=>x&&Object.hasOwn(alertModes,x.mode)&&typeof x.query==='string'&&x.query.length<=100&&typeof x.topic==='string'&&x.topic.length<=60&&!Number.isNaN(Date.parse(x.seen))).slice(0,10):[]}
 catch{return[]}
}
const keepAlerts=a=>store.set(ALERTS,a.length?JSON.stringify(a.slice(0,10)):null);
const alertName=x=>alertModes[x.mode]+' · '+[x.query?'« '+x.query+' »':'',x.topic].filter(Boolean).join(' · ');
function addAlert(mode,query,topic){
 if(!Object.hasOwn(alertModes,mode)||!(query||topic))return;
 const a=savedAlerts();
 if(a.some(x=>x.mode===mode&&x.query===query&&x.topic===topic)){message('Cette alerte existe déjà.');return}
 if(a.length>=10){message('Garde dix alertes au plus. Retires-en une dans Moi › Mes alertes.');return}
 a.unshift({mode,query,topic,seen:new Date().toISOString()});keepAlerts(a);
 message('Alerte créée. Les nouveautés apparaîtront dans ton Activité.');
}
function seenAlert(x){keepAlerts(savedAlerts().map(y=>y.mode===x.mode&&y.query===x.query&&y.topic===x.topic?{...y,seen:new Date().toISOString()}:y))}
function alertsMenu(){
 const list=h('div',{});
 const paint=()=>{const a=savedAlerts();list.replaceChildren(...(a.length?a.map(x=>h('div',{class:'ask-row alert-row'},iconLine('bell'),h('div',{},h('strong',{},alertName(x)),p('Depuis le '+new Date(x.seen).toLocaleDateString('fr-FR'),'muted')),
   button('Retirer',()=>{keepAlerts(savedAlerts().filter(y=>!(y.mode===x.mode&&y.query===x.query&&y.topic===x.topic)));paint()}))):[empty('Aucune alerte. Lance une recherche puis touche « Créer une alerte ».')]))};
 paint();
 sheet('Mes alertes',[p('Les alertes restent sur cet appareil. Les nouveautés apparaissent dans ton Activité.','muted'),list],'tw-feuille');
}
const remember=()=>store.get(REMEMBER)!=='0';
function keepSession(s){if(s&&remember())store.set(KEEP,s.refresh);else store.set(KEEP,null);}
const onAndroid=()=>location.hostname==='community.turath.invalid';
let pendingIntent=null,pendingWird=null,starting=false,suspendue=false,reprise=null;
function keepBox(){
 return h('label',{class:'check keep-signed'},h('input',{type:'checkbox',name:'keep',checked:remember(),on:{change:e=>{store.set(REMEMBER,e.target.checked?'1':'0');if(!e.target.checked)store.set(KEEP,null)}}}),'Rester connecté sur cet appareil');
}
async function oauth(provider){
 const back=onAndroid()?'org.turath.cercle://auth':location.origin+location.pathname;
 const {url,verifier}=await api.oauthStart(provider,back);
 store.set(PKCE,JSON.stringify({verifier,intent:pendingIntent,wird:pendingWird,at:Date.now()}));
 location.href=url;
}
function providers(){
 return parCourriel?null:h('div',{class:'oauth'},
  button([h('span',{class:'oauth-mark g','aria-hidden':'true'},'G'),'Continuer avec Google'],()=>oauth('google'),'oauth-btn'),
  button([h('span',{class:'oauth-mark f','aria-hidden':'true'},'f'),'Continuer avec Facebook'],()=>oauth('facebook'),'oauth-btn'),
  h('p',{class:'oauth-or'},h('span',{},'ou avec ton e-mail')));
}
// Called by the Android activity, or by start() on the web, with the query of the return address.
async function oauthReturn(query){
 const q=new URLSearchParams(query),saved=(()=>{try{return JSON.parse(store.get(PKCE)||'null')}catch{return null}})();
 store.set(PKCE,null);
 if(q.get('error')||!q.get('code')){guest();message(q.get('error')==='access_denied'?'Connexion annulée.':'Connexion impossible. Réessaie ou utilise ton e-mail.');return}
 if(!saved?.verifier||Date.now()-saved.at>15*60000){guest();message('Connexion expirée. Recommence depuis Tawfeex.');return}
 pendingIntent=saved.intent||null;if(saved.wird&&!pendingWird)pendingWird=saved.wird;
 route='attente';vieux();nav.hidden=true;main.replaceChildren(p('Connexion en cours…','muted'));
 try{await api.oauthFinish(q.get('code'),saved.verifier);await enter();}
 catch(e){guest();message(explain(e));}
}
window.turathOAuth=raw=>{void oauthReturn(String(raw||''))};
function signInSheet(why){
 const body=h('div',{class:'signin-sheet'},p(why||'Lis librement. Pour aimer, répondre, enregistrer ou contacter un auteur, connecte-toi. Tu reviendras ensuite à la même publication.'),
  providers(),
  button('Se connecter avec mon e-mail',()=>{closeSheets();login()},'primary'),
  button('Créer un compte',()=>{closeSheets();login('signup')}),
  keepBox());
 return sheet('Rejoindre Tawfeex',body,'signin tw-feuille');
}
async function ask(intent,why){
 pendingIntent=intent;
 if(suspendue){
  if(await renouer())return;
  if(suspendue){pendingIntent=null;message('Hors connexion. Ta session reviendra avec le réseau.');return}
 }
 signInSheet(why);
}
// Une session gardée que le réseau a empêché de reprendre : elle revient avec lui, ou au premier geste qui en a besoin.
// Ce qu'on lisait ou écrivait reste à l'écran.
function renouer(){
 if(!suspendue)return Promise.resolve(false);
 return reprise??=(async()=>{
  try{
   await api.resume(store.get(KEEP)||'');const a=await api.access();
   if(!a.member){suspendue=false;await enter();return true}
   access=a;profile=await api.profile();suspendue=false;tw.reconnecter();
   const intent=pendingIntent;pendingIntent=null;if(intent)await tw.reprendre(intent);
   return true;
  }catch(e){if(e?.status>=400&&e?.status<500)suspendue=false;return false}
  finally{reprise=null}
 })();
}
addEventListener('online',()=>void renouer());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void renouer()});
// Lire sans compte : les mêmes écrans que les membres. La connexion n'est demandée que pour agir.
function guest(){
 if(seulCompte)return login('manage');
 stopPoll();closeSheets();seq++;route='guest';access=null;profile=null;tw.entrer();
}
// Le bouton Retour : d'abord ce que l'écran d'origine sait refermer (une conversation, une étape), sinon la page qu'on lisait.
function retourAncien(){
 if(route==='messages'&&activeThread){activeThread=null;void show('messages');return true}
 if(route==='listings'){void show('discover');return true}
 return false;
}
window.turathWird=raw=>{
 if(typeof raw!=='string'||raw.length>900000)return;
 pendingWird=raw;
 if(starting)return;
 if(api?.signedIn())void wirdSync();
 else signInSheet('Connecte-toi pour synchroniser tes wirds entre tes appareils. Ta progression est envoyée uniquement à ton compte.');
};
// Sur Android, le téléphone donne à la page le thème de TURÂTH. Sur le site, TURÂTH est à la même adresse : son choix se lit là où il le garde.
const sombre=()=>{
 if(maison&&!onAndroid())try{const x=JSON.parse(localStorage.getItem('turath.reglages.1'));if(x?.theme)return x.theme!=='ivory'}catch{}
 return matchMedia('(prefers-color-scheme: dark)').matches;
};
// Revenir à TURÂTH : sur le site, sa page prend la place de Tawfeex dans l'historique, et le geste Retour n'y ramène pas.
const rentrerChezSoi=(ou='')=>{if(onAndroid())location.href=maison;else location.replace(maison+ou)};
// Qui arrive par un lien partagé ne connaît peut-être pas TURÂTH. Sur Android, le bouton ouvre l'application si elle est là, sinon le site.
let arrivee=null;
function arriver(id){
 const site=new URL('../../',location.href).href,ua=navigator.userAgent,app=/Android/.test(ua)&&!/; wv\)/.test(ua);
 if(navigator.standalone||matchMedia('(display-mode: standalone)').matches)return null;
 return {id,mots:app?'Ouvrir dans TURÂTH':'Découvrir TURÂTH',aller(){
  location.href=app?'intent://publication?p='+adresse(id)+'#Intent;scheme=org.turath.cercle;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url='+encodeURIComponent(site)+';end':site}};
}
// Une publication partagée, ouverte par son adresse : elle se lit sans compte, le fil attend derrière elle.
window.turathOuvre=adresse=>{
 const id=lireAdresse(adresse);if(!id)return;
 const vers={post:id,action:'voir'};
 if(starting||['login','invitation','attente'].includes(route)){pendingIntent=vers;return}
 closeSheets();void tw.reprendre(vers);
};
async function partager(c){
 const {texte,lien}=inviter(c,partage);
 if(onAndroid()){location.href='/actions/partager?t='+encodeURIComponent(texte+'\n'+lien);return}
 if(navigator.share){try{await navigator.share({text:texte,url:lien})}catch(e){if(e?.name!=='AbortError')throw new Error('Le partage n’a pas abouti. Réessaie.')}return}
 await navigator.clipboard.writeText(texte+'\n'+lien);message('Lien copié.');
}
const ENVOI='turath.wird.envoi',RETOUR='turath.wird.retour';
async function wirdSync(confirmed=false){
 const raw=pendingWird;pendingWird=null;if(!raw)return false;
 stopPoll();closeSheets();++seq;route='wird';vieux('Mes wirds');nav.hidden=true;
 if(!confirmed){
  // Nothing is sent before this tap, even if another app opened this screen.
  let count=0;try{count=Object.values(JSON.parse(raw).entries||{}).filter(x=>x?.done).length}catch{}
  main.replaceChildren(h('div',{class:'narrow'},hero('MES WIRDS','Synchroniser ta progression ?',count+' séance'+(count>1?'s':'')+' terminée'+(count>1?'s':'')+' sur cet appareil.'),
   card(p('Les compteurs, les dates et les rythmes de cet appareil seront fusionnés avec ceux de ton compte. Les textes ne sont jamais envoyés.'),
    button('Synchroniser maintenant',()=>{pendingWird=raw;return wirdSync(true)},'primary'),button('Annuler',()=>maison?rentrerChezSoi('#wirds'):show('market')))));
  return true;
 }
 main.replaceChildren(p('Synchronisation de tes wirds…','muted'));
 try{
  const local=JSON.parse(raw);let merged=null,revision=0;
  for(let i=0;i<3&&!merged;i++){
   const server=await api.personal('get'),next=mergeWird(local,server?.snapshot||{selected:'',profile:{},entries:{}});
   const r=await api.personal('save',{revision:server?.revision||0,snapshot:next});
   if(!r?.conflict){merged=next;revision=r.revision}
  }
  if(!merged)throw new Error('Un autre appareil synchronise en même temps. Réessaie.');
  const done=Object.values(merged.entries).filter(x=>x.done).length;
  const back=onAndroid()?h('a',{class:'button primary',href:'/actions/wird-done?s='+encodeURIComponent(JSON.stringify(merged))},'Revenir à mes wirds')
   :maison?button('Revenir à mes wirds',()=>{sessionStorage.setItem(RETOUR,JSON.stringify(merged));rentrerChezSoi('#wirds')},'primary'):null;
  main.replaceChildren(h('div',{class:'narrow'},hero('MES WIRDS','Synchronisation terminée.',done+' séance'+(done>1?'s':'')+' terminée'+(done>1?'s':'')+' sur ton compte.'),
   card(p(back?'Rapporte maintenant cette progression dans tes wirds sur cet appareil.':'La synchronisation se termine dans l’application TURÂTH.'),back,
    button('Effacer la copie de mon compte',async()=>{
     if(!await confirmer('Effacer la copie ?','La progression enregistrée sur ton compte sera effacée. Tes appareils gardent leur propre copie.','Effacer'))return;
     const r=await api.personal('erase',{revision});if(r?.conflict)throw new Error('Copie modifiée entre-temps. Recharge.');
     message('Copie du compte effacée.');
    }),
    p('Seuls les compteurs, les dates et les rythmes sont envoyés. Jamais les textes, les feuillets ni les notes.','muted'))));
  return true;
 }catch(e){
  main.replaceChildren(card(p(explain(e)),button('Réessayer',()=>{pendingWird=raw;return wirdSync(true)})));
  return true;
 }
}
async function start(){
 starting=true;
 try{
  if(!onAndroid()){
   const q=new URLSearchParams(location.search);
   if(location.search)history.replaceState(null,'',location.pathname);
   if(q.has('code')||q.has('error')){starting=false;return oauthReturn(q.toString())}
   const id=lireAdresse(q.get('p'));if(id){pendingIntent={post:id,action:'voir'};if(maison&&!seulCompte)arrivee=arriver(id)}
   // Le suivi des wirds, confié par TURÂTH le temps de l'aller-retour : lu une fois, puis effacé de cet onglet.
   if(maison&&location.hash==='#wirds'){history.replaceState(null,'',location.pathname);try{const w=sessionStorage.getItem(ENVOI);sessionStorage.removeItem(ENVOI);if(w&&w.length<900000)pendingWird=w}catch{}}
  }
  if(seulCompte){starting=false;return login('manage')}
  const kept=store.get(KEEP);
  if(kept){
   route='attente';vieux();main.replaceChildren(p('Reconnexion…','muted'));
   try{await api.resume(kept);starting=false;await enter();return}
   catch(e){if(!(e?.status>=400&&e?.status<500)){suspendue=true;message('Hors connexion. Ta session reviendra avec le réseau.')}}
  }
  starting=false;
  guest();
  if(pendingIntent){const vers=pendingIntent;pendingIntent=null;void tw.reprendre(vers)}
  if(pendingWird)signInSheet('Connecte-toi pour synchroniser tes wirds entre tes appareils. Ta progression est envoyée uniquement à ton compte.');
 }finally{starting=false}
}
async function enter(){
 suspendue=false;chatDrafts.clear();chatContext=null;access=await api.access();activeThread=null;archivedThreads=false;
 if(!access.member){invitation();return}
 profile=await api.profile();mailWait.clear();
 if(pendingWird&&await wirdSync())return;
 const intent=pendingIntent;pendingIntent=null;
 route='tawfeex';tw.entrer();void tw.battre();
 if(intent)await tw.reprendre(intent);
}
// Arriver : un nom, les règles sous les yeux, et l'on revient à ce qu'on voulait faire.
function invitation(){
 stopPoll();closeSheets();seq++;route='invitation';vieux('Bienvenue');nav.hidden=true;account.replaceChildren(button('Déconnexion',leave));
 const nom=field('name','Ton nom',{value:profile?.display_name||'',maxlength:100}),i=nom.querySelector('input'),em=h('img',{class:'em',alt:'','aria-hidden':'true',src:embleme(api.userId(),i.value||'✦',true)});
 i.autocomplete='name';i.addEventListener('input',()=>{em.src=embleme(api.userId(),i.value.trim()||'✦',true)});
 main.replaceChildren(h('div',{class:'narrow arrivee'},em,h('h1',{},'Comment t’appelle-t-on ?'),
  form([nom,p('Ce nom s’affiche à côté de ce que tu écris, et dans l’annuaire des membres. Ton adresse reste privée.','muted')],'Entrer dans Tawfeex',async d=>{
   const nomVu=d.name.trim();if(!nomVu)throw new Error('Écris le nom que verront les autres.');
   await api.market('join');const deja=await api.profile();
   profile=await api.saveProfile({display_name:nomVu,bio:deja?.bio||'',languages:deja?.languages||[],directory_visible:true});
   await enter();
  }),
  card(h('h2',{},'Les règles de Tawfeex'),p('En entrant, tu les acceptes. Aucun paiement ne te sera demandé ici.'),regles(),p('L’équipe peut suspendre un compte qui ne les respecte pas.','muted')),
  h('details',{class:'card'},h('summary',{},'J’ai un code d’invitation'),form([field('code','Code d’invitation',{maxlength:64})],'Activer mon accès',async d=>{if(!await api.redeemInvite(d.code))throw new Error('Invitation invalide, utilisée ou expirée.');await enter();})),
  h('div',{class:'row pied-ancien'},button('Continuer à lire sans rejoindre',lire),button('Compte et données',manageData))));
}
async function leave(){suspendue=false;chatDrafts.clear();chatContext=null;pendingIntent=null;tw.oublier();stopPoll();seq++;access=null;profile=null;activeThread=null;mailWait.clear();const done=api.signOut();store.set(KEEP,null);store.set(ALERTS,null);guest();try{await done}catch{message('Connexion fermée ici. La fin de session sur le serveur reste à confirmer.');}}
let chatContext=null;
// Écrire à quelqu'un, à propos d'une publication s'il y en a une. « amorce » est un premier message proposé : la personne le relit et l'envoie elle-même.
async function startChat(user,post=null,amorce=''){
 if(!profile){await show('profile');message('Choisis un nom avant d’écrire.');return}
 const ticket=seq;
 const t=await api.openThread(user);
 if(ticket!==seq)return;
 await api.setThreadPrefs(t.id,{archived:false});
 if(ticket!==seq)return;
 activeThread=t.id;archivedThreads=false;chatContext=post?{thread:t.id,title:post.title,book:post.net>0,total:post.total,amorces:post.amorces||null}:null;
 if(amorce&&!chatDrafts.get(t.id)?.body?.trim())chatDrafts.set(t.id,{body:amorce,reference:'',reply:null,retry:null,subject:chatContext});
 await show('messages');
}
function staff(){
 return !!access&&['super_admin','admin','moderator'].includes(access.role);
}
const specialPaths={
 home:'M3 10 12 3 21 10V20H15V14H9V20H3Z',
 library:'M4 4v16M8 5v15M12 3v17M16 5l5 14M3 8h6M3 17h6',
 add:'M12 5V19M5 12H19',
 bell:'M4 17H20L18 14V10C18 2 6 2 6 10V14ZM10 20Q12 23 14 20M12 3V2',
 more:'M5 12h.07m6.93 0h.07m6.93 0h.07',
 close:'M6 6 18 18M6 18 18 6',
 back:'M19 12H5M12 5 5 12 12 19',send:'M21 3 3 10 10 13 14 21ZM10 13 21 3',
 tune:'M3 7H8M12 7H21M3 17H13M17 17H21M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 network:'M13 8A4 4 0 1 1 5 8A4 4 0 0 1 13 8ZM2 21C2 12 16 12 16 21M16 5C20 5 21 11 16 12M18 15Q22 16 22 21',
 logout:'M14 4H4V20H14M11 12H21M17 8 21 12 17 16',
 refresh:'M20 6V12H14M20 12A8 8 0 1 0 18 18',right:'M9 6 15 12 9 18',
 photo:'M3 4H21V20H3ZM3 17L9 11L13 15L16 12L21 17M16 8h.1',
 reply:'M20 11C20 5 14 4 11 4C6 4 3 7 3 11Q3 15 7 17L6 21L11 18Q20 18 20 11Z',
 sign:'M12 2 21 7 21 16 12 22 3 16 3 7ZM3 7 21 16M3 16 21 7M12 2V22',
 list:'M4 6H5M9 6H20M4 12H5M9 12H20M4 18H5M9 18H20',
 grid:'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
 copy:'M9 9H20V21H9ZM5 16H4V3H15V5',
 sort:'M8 4V20M4 16L8 20L12 16M13 5H21M13 10H19M15 15H17'
};
function iconButton(kind,label,fn,cls=''){
 const el=button(iconLine(kind),fn,'icon-tap '+cls);el.setAttribute('aria-label',label);el.title=label;return el;
}
function sheet(label,body,cls=''){
 const close=()=>{d.close();d.remove()};
 const d=h('dialog',{class:'mobile-sheet '+cls,'aria-label':label},h('div',{class:'sheet-line'}),
   h('div',{class:'sheet-head'},h('h2',{},label),iconButton('close','Fermer',close)),
   h('div',{class:'sheet-inner'},body));
 d.addEventListener('close',()=>d.remove(),{once:true});
 d.addEventListener('click',e=>{if(e.target===d&&e.clientY<d.getBoundingClientRect().top)close()});
 document.body.append(d);d.showModal();return d;
}
// Avant un geste qu'on ne rattrape pas : notre feuille, jamais la boîte du système.
function confirmer(titre,texte,oui,grave=true){
 return new Promise(fin=>{
  let dit=false;const d=sheet(titre,[p(texte),h('div',{class:'choix-final'},button('Annuler',()=>d.close(),'bouton contour'),button(oui,()=>{dit=true;d.close()},grave?'bouton danger':'bouton or'))],'tw-feuille');
  d.addEventListener('close',()=>fin(dit),{once:true});
 });
}
function closeSheets(){for(const d of document.querySelectorAll('dialog.mobile-sheet')){d.close();d.remove()}}
// Seller reviews: stars, a summary line that opens the list, and the form for a completed purchase.
const starText=n=>'★'.repeat(n)+'☆'.repeat(5-n);
async function sellerReviews(seller,name){
 const r=await api.reviews('seller',{seller});
 if(!r?.count){message('Pas encore d’avis sur ce vendeur.');return}
 const avg=Number(r.average).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
 sheet('Avis sur '+name,[
  h('p',{class:'mk-rating-sum'},h('strong',{},avg),' sur 5 · '+r.count+' avis'),
  ...r.items.map(x=>card(row(h('span',{class:'mk-stars','aria-label':x.stars+' sur 5'},starText(x.stars)),p(x.display_name+(x.mine?' (toi)':'')+' · '+new Date(x.created).toLocaleDateString('fr-FR'),'muted')),x.body?p(x.body):null)),
  p('Seuls les acheteurs dont la remise est confirmée peuvent laisser un avis.','muted')],'tw-feuille');
}
// Ask up to five members to answer a question; they see it in their Activité.
function askSheet(x){
 const list=h('div',{class:'ask-list'},p('Chargement…','muted'));
 const search=h('input',{type:'search',placeholder:'Nom d’un membre',maxlength:100,'aria-label':'Chercher un membre'});
 const why=e=>e?.code==='P0001'?'Limite atteinte : 5 personnes par question et 30 demandes par jour.':e?.status===403?'Ce membre ne peut pas recevoir de demande.':explain(e);
 let ticket=0;
 const paint=async()=>{
  const mine=++ticket;
  try{
   const rows=await api.ask('candidates',{post:x.id,query:search.value});
   if(mine!==ticket)return;
   list.replaceChildren(...(rows.length?rows.map(m=>{
    const b=button(m.asked?'Demandé':'Demander',async()=>{
     try{await api.ask('ask',{post:x.id,target:m.user_id});const done=button('Demandé',()=>{});done.disabled=true;b.replaceWith(done);message('Demande envoyée à '+m.display_name+'.');}
     catch(e){message(why(e))}
    });
    b.disabled=!!m.asked;
    return h('div',{class:'ask-row'},mono(m.display_name,m.user_id),h('div',{},h('strong',{},m.display_name),p([m.scholar?'Savant vérifié':'',m.followed?'Tu suis':''].filter(Boolean).join(' · ')||'Membre','muted')),b);
   }):[empty('Aucun membre à proposer pour cette recherche.')]));
  }catch(e){if(mine===ticket)list.replaceChildren(p(why(e),'inline-error'))}
 };
 let timer;search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(paint,250)});
 sheet('Demander une réponse',[p('Cinq personnes au plus. Elles le verront dans leur Activité.','muted'),search,list],'tw-feuille');
 paint();
}
// La note se donne en touchant une étoile ; aucune n'est choisie d'avance.
const NOTES=['Mauvais','Décevant','Correct','Très bien','Excellent'];
function noter(valeur){
 const dit=h('b',{}),cases=NOTES.map((x,i)=>h('input',{type:'radio',name:'stars',value:String(i+1),'aria-label':(i+1)+' sur 5, '+x,checked:valeur===i+1}));
 const el=h('fieldset',{class:'noter'},h('legend',{},'Ta note'),h('div',{},cases.map(x=>h('label',{},x,h('span',{'aria-hidden':'true'},'★')))),dit);
 const peindre=()=>{const n=cases.findIndex(x=>x.checked);cases.forEach((x,i)=>x.parentNode.classList.toggle('pleine',i<=n));dit.textContent=NOTES[n]||'Touche une étoile'};
 el.addEventListener('change',peindre);peindre();return el;
}
async function reviewSheet(order,seller){
 const mine=(await api.reviews('mine').catch(()=>({})))[order]||null;
 const fields=[noter(mine?.stars),
  field('body','Ton avis (facultatif)',{type:'textarea',maxlength:500,required:false,value:mine?.body||''})];
 const box=sheet(mine?'Modifier mon avis':'Donner un avis',[p('Ton avis aide les autres lecteurs à acheter en confiance. Il sera visible sur le profil de '+seller+'.','muted'),
  form(fields,mine?'Enregistrer':'Publier mon avis',async d=>{if(!d.stars)throw Error('Touche une étoile pour donner ta note.');await api.reviews('leave',{order,stars:Number(d.stars),body:d.body});closeSheets();message('Merci, ton avis est publié.');}),
  mine?button('Retirer mon avis',async()=>{await api.reviews('remove',{order});closeSheets();message('Ton avis est retiré.');},'ghost'):null],'tw-feuille');
 return box;
}
const mono=(name,id='')=>h('img',{class:'em',src:embleme(id||name||'M',name||'M'),alt:'','aria-hidden':'true'});
// Les écrans d'origine (connexion, messages, compte, administration) s'affichent dans « main » ; ceux de Tawfeex se posent par-dessus. Un seul se voit.
const TITRES={messages:'Messages',profile:'Mon profil',discover:'Annonces de savants',listings:'Mes annonces',admin:'Administration'};
function vieux(titre=''){tw.ancien(true);document.body.dataset.ancien=route;document.getElementById('titre').textContent=titre||'Tawfeex';account.replaceChildren();main.scrollTop=0;scrollTo(0,0)}
// Revenir à la page qu'on lisait, ou au fil si l'on n'en lisait pas.
function lire(){if(!tw.rentrer())tw.entrer()}
let suiteEquipe=null;
async function show(next){
 if(next!=='admin')suiteEquipe=null;
 if(next==='market'){lire();return}
 closeSheets();stopPoll();if(route!==next){clearTimeout(noticeTimer);notice.replaceChildren()}
 if(!access?.member){invitation();return;}
 const id=++seq;route=next;
 if(!profile&&!(staff()&&next==='admin'))route='profile';
 vieux(TITRES[route]);tw.peindreBarre();
 main.replaceChildren(p('Chargement…','muted'));
 try{
  const node=await ({discover,profile:profilePage,listings,messages,admin}[route]||discover)();
  if(seq===id){
   main.replaceChildren(node);
   window.scrollTo(0,0);
   const chat=main.querySelector('.chatlist');
   if(chat){main.querySelector('.chat-compose textarea')?.fit?.();chat.scrollTop=chat.scrollHeight;requestAnimationFrame(()=>chat.dispatchEvent(new Event('scroll')))}
  }
 }catch(e){
  if(seq===id)main.replaceChildren(card(p(explain(e)),button('Réessayer',()=>show(route))));
 }
}
function choose(options){return {'':'Toutes',...options};}
const askReport=(type,id)=>tw.plainte(type==='message'?'Seuls ce message et sa référence seront envoyés à l’équipe.':'L’équipe lira ton signalement.',reason=>api.report(type,id,reason));
async function discover(){
 const wrap=h('div',{},hero('ESPACE DES SAVANTS','À la rencontre du savoir.','Trouver une compétence, une recherche ou un enseignement. Chaque annonce publiée a été examinée par un administrateur.'));
 wrap.append(row(button('Mes annonces',()=>show('listings'),'primary')));
 const results=h('div',{class:'grid'}),more=h('div',{class:'row'}),favoriteIds=new Set((await api.favorites()).map(x=>x.listing_id));
 let cursor=null,filters={},gen=0,savedMode=false;
 const renderItem=item=>{const fav=button(favoriteIds.has(item.id)?'♥ Enregistrée':'♡ Enregistrer',async()=>{if(favoriteIds.has(item.id)){await api.unfavorite(item.id);favoriteIds.delete(item.id);fav.textContent='♡ Enregistrer';if(savedMode)await display(true);}else{await api.favorite(item.id);favoriteIds.add(item.id);fav.textContent='♥ Enregistrée';}});return card(tag('Savant vérifié'),h('h3',{dir:'auto'},item.title),p(item.display_name||'Annonce enregistrée','muted'),h('p',{dir:'auto'},item.description),row(tag(categories[item.category]||item.category),tag(languages[item.language]||item.language),tag(modes[item.mode]||item.mode)),row(item.owner_id!==api.userId()?button('Contacter',()=>startChat(item.owner_id),'primary'):null,fav,button('Signaler',()=>askReport('listing',item.id))));};
 const display=async(reset)=>{const ticket=++gen;if(reset){cursor=null;results.replaceChildren();}const rows=savedMode?await api.savedListings():await api.search({...filters,...(cursor||{})});if(ticket!==gen)return;if(!rows.length&&reset)results.append(empty(savedMode?'Aucune annonce enregistrée accessible.':'Aucune annonce publiée pour le moment. Retrouve les membres dans l’annuaire.'));for(const item of rows)results.append(renderItem(item));const last=rows.at(-1);cursor=last?{before:last.created_at,beforeId:last.id}:null;more.replaceChildren(...(!savedMode&&rows.length===30?[button('Voir plus',()=>display(false))]:[]));};
 const searchForm=form([h('div',{class:'filters'},field('query','Rechercher',{required:false,maxlength:200}),field('category','Domaine',{options:choose(categories),required:false}),field('language','Langue',{options:choose(languages),required:false}),field('mode','Modalité',{options:choose(modes),required:false}))],'Rechercher',async d=>{filters=d;savedMode=false;await display(true);});
 wrap.append(row(button('Toutes les annonces',async()=>{savedMode=false;await display(true);}),button('Mes favoris',async()=>{savedMode=true;await display(true);})),h('details',{class:'card'},h('summary',{},'Chercher et filtrer'),searchForm),results,more);await display(true);return wrap;
}
// Submission and withdrawal only. Administrative processing is a separate, human action.
async function manageData(){
 stopPoll();
 const visit=++seq;
 closeSheets();route='donnees';vieux('Mon compte');nav.hidden=true;
 account.replaceChildren(button('Déconnexion',leave));
 const output=h('div',{'aria-live':'polite'});
 const page=h('div',{class:'narrow'},
  hero('COMPTE TURÂTH','Compte et données','Demande la suppression de ton compte Tawfeex et des données associées, même sans invitation.'),
  card(h('h2',{},'Ce que couvre la demande'),
   p('La demande concerne ton compte, ton profil, tes contributions, tes favoris et les données de messagerie qui te concernent.'),
   p('L’équipe vérifie la demande avant toute suppression. Tes lectures, notes et fichiers locaux restent sur tes appareils.')),
  output,card(h('h2',{},'Les règles de Tawfeex'),regles()),seulCompte?null:button('Retour à Tawfeex',()=>tw.rentrer()||enter()));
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
async function profilePage(){access=await api.access();const current=await api.profile(),review=await api.scholarReview(),application=await api.application().catch(e=>{if(e.status===403)return null;throw e;});const wrap=h('div',{class:'people-space'},h('div',{class:'people-heading'},mono(current?.display_name,api.userId()),h('div',{},h('h1',{},current?.display_name||'Mon profil'),p(current?.directory_visible?'Visible dans l’annuaire':'Profil privé','muted'))));

 wrap.append(card(h('h2',{},'Profil personnel'),form([field('name','Nom affiché',{value:current?.display_name||'',maxlength:100}),field('bio','Présentation',{value:current?.bio||'',type:'textarea',maxlength:2000,required:false}),field('languages','Langues (séparées par des virgules)',{value:current?.languages?.join(', ')||'',required:false,maxlength:100}),check('visible','Rendre mon profil visible aux comptes connectés',current?.directory_visible)],'Enregistrer',async d=>{profile=await api.saveProfile({display_name:d.name,bio:d.bio,languages:d.languages.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8),directory_visible:d.visible==='on'});await show('market');message('Profil enregistré.');})));
 if(current)wrap.append(card(h('h2',{},'Vérification scientifique'),access.verified?tag('Profil vérifié'):application?p(review?'Décision : '+(statuses[review.status]||review.status)+' — '+review.reason:'Demande enregistrée, en attente de décision.'):form([field('specialties','Domaines de compétence',{type:'textarea',maxlength:1000}),field('evidence','Références et éléments justificatifs (10 caractères minimum)',{type:'textarea',maxlength:8000}),p('Indique un ouvrage, un établissement ou une référence vérifiable. Aucun justificatif n’est nécessaire pour vendre un livre ou poser une question.','muted')],'Envoyer ma demande',async d=>{await api.requestVerification(d.specialties,d.evidence);await show('profile');message('Demande transmise.');}),p('Le statut vérifié est une décision de l’équipe, pas une garantie d’autorité religieuse.','muted')));
 if(current){const blocked=await api.blocks();wrap.append(card(h('h2',{},'Comptes bloqués'),blocked.length?blocked.map(b=>row(p(b.blocked_id.slice(0,8)+'…','muted'),button('Débloquer',async()=>{await api.unblock(b.blocked_id);await show('profile');}))):empty('Aucun compte bloqué.')));}
 wrap.append(card(h('h2',{},'Compte et données'),button('Suivre ou demander une suppression',manageData)));
 return wrap;}
async function listings(){access=await api.access();const rows=await api.myListings(),reviews=new Map((await api.listingReviews()).map(r=>[r.listing_id,r]));const wrap=h('div',{},hero('CONTRIBUTIONS','Mes annonces.','Proposer un service de savoir. La publication nécessite une certification et une validation indépendante.'));if(access.verified)wrap.append(card(h('h2',{},'Nouvelle annonce'),form([field('title','Titre',{maxlength:160}),field('description','Description',{type:'textarea',maxlength:8000}),field('category','Domaine',{options:categories}),field('language','Langue',{options:languages}),field('mode','Modalité',{options:modes})],'Soumettre à validation',async d=>{await api.createListing({...d,status:'submitted'});message('Annonce soumise, non publiée.');await show('listings');})));else wrap.append(card(p('Tu dois obtenir un profil vérifié pour proposer une annonce.'),button('Demander une vérification',()=>show('profile'))));
 wrap.append(h('h2',{},'Mes contributions'),...(rows.length?rows.map(l=>card(tag(l.status==='submitted'&&reviews.has(l.id)?statuses[reviews.get(l.id).status]:statuses[l.status]||l.status),h('h3',{},l.title),p(l.description),reviews.has(l.id)?p(reviews.get(l.id).reason,'muted'):null,l.status!=='withdrawn'?button('Retirer',async()=>{if(await confirmer('Retirer cette annonce ?','Elle ne sera plus visible. Ce choix est définitif.','Retirer')){await api.withdraw(l.id);await show('listings');}},'danger'):null)):[empty('Aucune annonce.')]));return wrap;}
/* Private session only. In-progress messages never enter browser storage. */
const chatDrafts=new Map();
async function messages(){
 const viewId=seq,uid=api.userId(),store=api,archive=archivedThreads;
 const wrap=h('div',{class:'cb-chat'});
 let threads=await store.threads(archive),pageCount=1,hasMore=threads.length===50,unreadOnly=false;
 const valid=()=>seq===viewId&&api===store;
 const other=t=>t.member_low===uid?t.member_high:t.member_low,name=t=>t.peer_name||'Compte '+other(t).slice(0,8);
 function combine(a,b){return [...new Map([...a,...b].map(t=>[t.id,t])).values()]}
 async function nextPage(){
   if(!hasMore||pageCount>200)return;
   const page=await store.threads(archive,pageCount*50);
   if(!valid())return;
   pageCount++;threads=combine(threads,page);hasMore=page.length===50&&pageCount<=200;
 }
 while(valid()&&activeThread&&!threads.some(t=>t.id===activeThread)&&hasMore)await nextPage();
 const selected=threads.find(t=>t.id===activeThread);
 const threadList=h('div',{class:'mail-list'}),search=h('input',{type:'search',placeholder:'Nom ou dernier message','aria-label':'Filtrer les conversations',maxlength:100}),
  unread=button('Non lus',()=>{unreadOnly=!unreadOnly;renderThreads()}),next=button('Voir plus de conversations',async()=>{await nextPage();renderThreads()});
 const sidebar=card(h('div',{class:'mail-titre'},h('h1',{},archive?'Archives':'Messages')),search,row(unread,button(archive?'Actives':'Archivées',async()=>{
   archivedThreads=!archive;activeThread=null;await show('messages');
 })),threadList,next);
 sidebar.classList.add('mail-rail');
 const normalize=s=>s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 function renderThreads(){
   unread.setAttribute('aria-pressed',String(unreadOnly));
   const q=normalize(search.value.trim());
   const visible=threads.filter(t=>(!unreadOnly||t.unread>0)&&(!q||normalize(name(t)+' '+(t.last_message||'')).includes(q)));
   next.hidden=!hasMore;
   threadList.replaceChildren(...(visible.length?visible.map(t=>{
     const draft=chatDrafts.get(t.id);
     const btn=button([mono(name(t),other(t)),h('span',{class:'mail-copy'},
       h('strong',{},name(t)),h('span',{class:'muted',dir:'auto'},draft?.body?'Brouillon · '+draft.body:t.last_message||'Nouvelle conversation')),
       t.unread>0?h('span',{class:'mail-count','aria-label':t.unread+' non lus'},String(t.unread)):null],
       async()=>{activeThread=t.id;await show('messages')},'thread '+(t.id===activeThread?'selected':t.unread>0?'non-lu':''));
     if(t.id===activeThread)btn.setAttribute('aria-current','true');
     return btn;
   }):[empty(q||unreadOnly?'Aucun échange correspondant.':archive?'Aucune conversation archivée.':'Contacte un membre depuis l’annuaire ou une annonce.')]));
 }
 search.addEventListener('input',renderThreads);renderThreads();
 let panel=card(h('h2',{},'Tes échanges privés'),p('Choisis une conversation ou écris à un auteur depuis Tawfeex.'),button('Explorer le fil',()=>show('market'),'primary')),
     refreshBusy=false,sendBusy=false,refreshMessages=async()=>{};
 async function refresh(force=false){
   if(refreshBusy||sendBusy||!valid()||(!force&&document.hidden))return;
   refreshBusy=true;
   try{
    const currentAccess=await store.access();if(!valid())return;
    if(!currentAccess.member){chatDrafts.clear();chatContext=null;access=currentAccess;profile=null;activeThread=null;invitation();return}
    const list=await store.threads(archive);if(!valid())return;
    threads=pageCount===1?list:combine(list,threads);
    if(pageCount===1)hasMore=list.length===50;
    renderThreads();
    if(selected)await refreshMessages();
   }catch(e){if(force&&valid())message('Actualisation indisponible.')}
   finally{refreshBusy=false}
 }
 const reload=()=>iconButton('refresh','Actualiser',()=>refresh(true),'mail-reload');
 if(!selected)sidebar.querySelector('.mail-titre').append(iconButton('refresh','Actualiser',()=>refresh(true),'mail-reload'));
 if(selected){
  wrap.classList.add('mail-active');
  const chat=h('div',{class:'chatlist',role:'log','aria-label':'Messages','aria-live':'polite'}),read=new Set(),byId=new Map(),replyBox=h('div',{}),status=p('','muted'),searchOut=h('div',{}),blockedSet=new Set((await store.blocks()).map(x=>x.blocked_id));
  const previous=chatDrafts.get(selected.id)||{};
  let reply=previous.reply||null,pending=previous.retry||null,more=true,initial=true,olderBusy=false,readThrough=null;
  const sorted=()=>[...byId.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
  const latestButton=button('Voir les derniers messages',()=>{chat.scrollTop=chat.scrollHeight;latestButton.hidden=true;markRead()},'mail-jump');
  latestButton.hidden=true;
  const day=d=>new Date(d).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const time=d=>new Date(d).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  function selectReply(m,focus=true){
    reply=m;replyBox.replaceChildren();
    if(m)replyBox.append(h('div',{class:'mail-quote'},p(m.body.slice(0,160)),button('Annuler la réponse',()=>selectReply(null))));
    remember();if(focus)compose.elements.body.focus();
  }
  function markRead(){
    if(!valid()||document.hidden||!chat.isConnected||!byId.size||chat.scrollHeight-chat.scrollTop-chat.clientHeight>48)return;
    const rect=chat.getBoundingClientRect(),end=chat.lastElementChild?.getBoundingClientRect();
    if(!end||rect.height===0||end.bottom>Math.min(innerHeight,nav.offsetHeight?nav.getBoundingClientRect().top:innerHeight)+1||end.bottom<document.querySelector('header').getBoundingClientRect().bottom)return;
    const latest=sorted().at(-1).id;if(readThrough===latest)return;
    readThrough=latest;
    store.markThreadRead(selected.id,latest).then(()=>{if(valid()&&readThrough===latest){
     const t=threads.find(t=>t.id===selected.id);if(t?.unread){t.unread=0;renderThreads()}
    }}).catch(()=>{if(readThrough===latest)readThrough=null});
  }
  chat.addEventListener('scroll',()=>{if(chat.scrollHeight-chat.scrollTop-chat.clientHeight<48){latestButton.hidden=true;markRead()}},{passive:true});
  function renderChat(bottom=false,preserve=false){
    const prevHeight=chat.scrollHeight,prevTop=chat.scrollTop;let before='';
    const children=[];
    for(const m of sorted()){
      const own=m.sender_id===uid,original=m.reply_to?byId.get(m.reply_to):null;
      const date=day(m.created_at);
      if(date!==before){children.push(p(date,'mail-date'));before=date}
      children.push(h('article',{class:'bubble '+(own?'mine':'')},
       m.reply_to?h('div',{class:'quote',dir:'auto'},original?original.body.slice(0,160):'Réponse à un message précédent'):null,
       h('p',{dir:'auto'},m.body),m.reference?h('p',{class:'quote',dir:'auto'},m.reference):null,
       h('div',{class:'message-meta'},h('time',{datetime:m.created_at},time(m.created_at),own?(read.has(m.id)?' · Lu':' · Envoyé'):''),
         button('Répondre',()=>selectReply(m)),own?null:button('Signaler',()=>askReport('message',m.id)))));
    }
    chat.replaceChildren(...(children.length?children:[empty('Ton premier message restera dans cette conversation.')]));
    if(bottom){chat.scrollTop=chat.scrollHeight;latestButton.hidden=true}
    else chat.scrollTop=preserve?prevTop+chat.scrollHeight-prevHeight:prevTop;
    olderButton.hidden=!more;
  }
  const olderButton=button('Messages précédents',async()=>{
    if(olderBusy||!more)return;const first=sorted()[0];if(!first)return;
    olderBusy=true;
    try{
     const rows=await store.messages(selected.id,{before:first.created_at,beforeId:first.id});
     if(!valid())return;
     if(rows.length){
      const rr=await store.receipts(selected.id,rows.map(m=>m.id));if(!valid())return;
      for(const r of rr)read.add(r.message_id);
     }
     for(const m of rows)byId.set(m.id,m);
     more=rows.length===50;renderChat(false,true);
    }finally{olderBusy=false}
  });
  refreshMessages=async()=>{
    if(!valid())return;
    const latest=await store.messages(selected.id);if(!valid())return;
    let changed=initial,additional=false;
    if(latest.length){
     const rr=await store.receipts(selected.id,latest.map(m=>m.id));if(!valid())return;
     for(const r of rr)if(!read.has(r.message_id)){read.add(r.message_id);changed=true}
    }
    for(const m of latest){if(!byId.has(m.id))additional=changed=true;byId.set(m.id,m)}
    if(initial)more=latest.length===50;
    const atBottom=initial||chat.scrollHeight-chat.scrollTop-chat.clientHeight<68;
    if(changed)renderChat(atBottom);
    if(additional&&!atBottom)latestButton.hidden=false;
    requestAnimationFrame(markRead);initial=false;
    status.textContent='Mis à jour à '+time(new Date());
  };
  const ref=field('reference','Référence bibliographique (facultative)',{value:previous.reference||'',required:false,maxlength:1500});
  const refBox=h('details',{class:'mail-ref',open:!!previous.reference&&previous.reference!==previous.subject?.label},h('summary',{},'Joindre une référence'),ref);
  const incoming=chatContext?.thread===selected.id?chatContext:null;
  const keepDraft=!!(incoming&&previous.body?.trim()&&incoming.title!==previous.subject?.title);
  const subject=keepDraft?previous.subject:incoming||previous.subject;
  if(incoming)chatContext=null;
  if(keepDraft)message('Ton brouillon a été conservé. Vérifie sa référence avant l’envoi.');
  const quick=h('div',{class:'mail-quick'}),about=h('div');
  const compose=form([replyBox,about,quick,refBox,field('body','Message',{type:'textarea',maxlength:8000})],'Envoyer',async(d,f)=>{
    if(!valid())return;
    if(blockedSet.has(other(selected)))throw Error('Ce compte est bloqué.');
    if(!d.body.trim())throw Error('Écris un message avant de l’envoyer.');
    const content={body:d.body,reference:d.reference||'',replyTo:reply?.id||null},key=JSON.stringify(content);
    if(!pending||pending.key!==key)pending={key,id:crypto.randomUUID()};
    remember();const snapshot=chatDrafts.get(selected.id);sendBusy=true;
    const controls=[...f.querySelectorAll('input,textarea,button')];for(const x of controls)x.disabled=true;
    try{
      await store.send(selected.id,content.body,pending.id,content);
      if(chatDrafts.get(selected.id)===snapshot)chatDrafts.delete(selected.id);
      if(!valid())return;
      pending=null;reply=null;replyBox.replaceChildren();quick.replaceChildren();about.replaceChildren();
      f.reset();f.elements.body.value='';f.elements.body.rows=1;f.elements.reference.value='';refBox.open=false;context=null;
      chat.scrollTop=chat.scrollHeight;renderThreads();
    }finally{
     sendBusy=false;for(const x of controls)x.disabled=false;
    }
    await refresh(true);
  });
  compose.classList.add('chat-compose');
  const input=compose.elements.body;
  const send=compose.querySelector('button[type=submit]');
  send.setAttribute('aria-label','Envoyer');send.replaceChildren(iconLine('send'));
  input.setAttribute('aria-label','Message');input.value=previous.body||'';
  let context=subject;
  function remember(){
   if(!valid())return;
   const record={body:input.value,reference:compose.elements.reference.value,reply,retry:pending,subject:context};
   if(record.body||record.reference||reply||context)chatDrafts.set(selected.id,record);
   else chatDrafts.delete(selected.id);
  }
  function forgetSubject(){
   context=null;quick.replaceChildren();about.replaceChildren();
   remember();
  }
  if(context){
    const label='À propos de « '+context.title+' »';
    context={...context,label};
    if(!compose.elements.reference.value||compose.elements.reference.value===previous.subject?.label)compose.elements.reference.value=label;
    about.append(h('div',{class:'mail-about'},iconLine(context.book?'book':'pen'),h('strong',{dir:'auto'},context.title),
      context.book?tag(fcfa(context.total)):null,button('Détacher',()=>{if(compose.elements.reference.value===label)compose.elements.reference.value='';forgetSubject()})));
    const replies=context.amorces?context.amorces.map(x=>[x,x]):context.book?[['Disponibilité','Salam, cet ouvrage est-il encore disponible ?'],['Édition','De quelle édition s’agit-il ?'],['Livraison','Quelles sont les possibilités de livraison ?']]:[['Source','Salam, pourrais-tu préciser la référence de ce passage ?'],['Remercier','Merci pour ce partage.']];
    for(const [text,body] of replies)quick.append(button(text,()=>{
      if(input.value.trim()){input.focus();message('Termine ton brouillon ou efface-le avant de choisir une suggestion.');return}
      input.value=body;remember();input.focus();fit();
    }));
    remember();
  }
  if(reply)selectReply(reply,false);
  compose.addEventListener('input',remember);
  input.rows=1;input.placeholder='Ton message…';
  const fit=()=>{
    if(!input.isConnected)return;
    const wasBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<50;
    input.rows=1;
    if(input.scrollHeight>input.clientHeight+1)input.rows=Math.max(2,Math.min(4,Math.ceil((input.scrollHeight-20)/21)));
    if(wasBottom)chat.scrollTop=chat.scrollHeight;
  };
  if('ResizeObserver' in window){
    let lastWidth=0;
    const box=new ResizeObserver(([e])=>{
     if(!valid()){box.disconnect();return}
     if(e.contentRect.width!==lastWidth){lastWidth=e.contentRect.width;requestAnimationFrame(fit)}
    });
    box.observe(input);
  }
  input.fit=fit;
  input.addEventListener('input',fit);requestAnimationFrame(fit);
  input.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();compose.requestSubmit()}});
  const searchForm=form([field('query','Rechercher dans cette conversation',{maxlength:200})],'Chercher',async d=>{
    const rows=await store.searchMessages(selected.id,d.query);if(!valid())return;
    searchOut.replaceChildren(h('h3',{},'Résultats'),...(rows.length?rows.map(m=>card(h('p',{dir:'auto'},m.body),p(m.reference,'muted'),p(new Date(m.created_at).toLocaleString('fr-FR'),'muted'))):[empty('Aucun résultat.')]),button('Fermer la recherche',()=>{searchOut.replaceChildren();finder.hidden=true}));
  });
  searchForm.elements.query.placeholder='Un mot de cette conversation';
  const find=iconButton('lens','Rechercher',()=>{tools.open=false;finder.hidden=!finder.hidden;if(!finder.hidden)searchForm.elements.query.focus()},'mail-find');
  const finder=h('div',{class:'mail-find-panel',hidden:true},searchForm,searchOut);
  const tools=h('details',{class:'mail-tools'},h('summary',{'aria-label':'Options'},iconLine('more')),row(
    button(archive?'Désarchiver':'Archiver',async()=>{await store.setThreadPrefs(selected.id,{archived:!archive});activeThread=null;await show('messages')}),
    button(blockedSet.has(other(selected))?'Débloquer':'Bloquer',async()=>{
      const id=other(selected);
      if(blockedSet.has(id)){await store.unblock(id);message('Compte débloqué.')}
      else if(await confirmer('Bloquer '+name(selected)+' ?','Vous ne verrez plus vos publications ni vos messages. Tu peux débloquer depuis Moi › Mon profil.','Bloquer')){await store.block(id);chatDrafts.delete(selected.id);message('Compte bloqué.')}
      else return;
      await show('messages');
    },'danger')),status,p('Échange privé sans chiffrement de bout en bout. Les brouillons restent en mémoire jusqu’à la déconnexion ou la fermeture de la page.','muted'));
  tools.addEventListener('toggle',()=>{if(tools.open)finder.hidden=true});
  panel=card(h('div',{class:'mail-head'},iconButton('back','Discussions',()=>{activeThread=null;return show('messages')},'mail-back'),
    mono(name(selected),other(selected)),h('h2',{},name(selected)),reload(),find,tools),
    h('div',{class:'mail-bar'},finder),olderButton,chat,latestButton,compose);
  panel.classList.add('mail-panel');
  await refreshMessages();
 }
 wrap.append(h('div',{class:'conversation'},sidebar,panel));
 if(valid())chatPoll=setInterval(()=>{if(wrap.isConnected)void refresh()},8000);
 return wrap;
}

// Administrators publish the wirds every reader receives, from a TURÂTH carnet or the plain text format.
function wirdPanel(){
 const list=h('div',{class:'stack'}),preview=h('div',{}),date=x=>x?new Date(x).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'}):'—';
 let reader=null;
 const tool=async()=>reader||(reader=await import('./wird-file.mjs'));
 const read=file=>new Promise((ok,ko)=>{
  if(!file)return ko(Error('Choisis un fichier.'));
  if(file.size>8*1024*1024)return ko(Error('Le fichier dépasse 8 Mio.'));
  const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>ko(Error('Lecture du fichier impossible.'));r.readAsText(file,'utf-8');
 });
 const picker=(label,fn)=>{
  const input=h('input',{type:'file',accept:'.txt,.tsv,.json,text/plain,application/json,text/tab-separated-values',hidden:true});
  input.addEventListener('change',async()=>{const f=input.files?.[0];input.value='';if(!f)return;try{await fn(f)}catch(e){message(explain(e))}});
  return h('label',{class:'button wird-file'},label,input);
 };
 const summary=w=>p(w.versions+' version'+(w.versions>1?'s':'')+' · '+w.passages+' passage'+(w.passages>1?'s':''),'muted');
 async function load(){
  const rows=await api.wirds('list');
  const groups=new Map();for(const w of rows){if(!groups.has(w.voie))groups.set(w.voie,[]);groups.get(w.voie).push(w)}
  list.replaceChildren(...(rows.length?[...groups].flatMap(([voie,items])=>[h('h3',{},voie),...items.map(w=>card(
   h('div',{class:'wird-admin-head'},h('strong',{dir:'auto'},w.title),tag(w.published?'Publié':'Brouillon')),
   w.summary?p(w.summary):null,
   p((w.versions||1)+' version'+((w.versions||1)>1?'s':'')+' · ordre '+w.position+' · '+Math.ceil((w.size||0)/1024)+' Kio · modifié le '+date(w.changed),'muted'),
   row(picker('Remplacer le fichier',async f=>{
     const x=await (await tool()).readWirdFile(await read(f),f.name);
     if(!await confirmer('Remplacer « '+w.title+' » ?','Le nouveau fichier contient '+x.versions+' version'+(x.versions>1?'s':'')+' et '+x.passages+' passage'+(x.passages>1?'s':'')+'.','Remplacer',false))return;
     await api.wirds('save',{id:w.id,voie:x.voie,title:x.title,summary:x.summary,position:x.position||w.position,published:w.published,pack:x.pack});
     message('Wird remplacé.');await load();
    }),
    button(w.published?'Repasser en brouillon':'Publier',async()=>{await api.wirds('publish',{id:w.id,published:!w.published});message(w.published?'Wird retiré du catalogue.':'Wird publié.');await load()}),
    button('Supprimer',async()=>{if(!await confirmer('Supprimer « '+w.title+' » ?','Il quitte le catalogue pour de bon. Les lecteurs le gardent jusqu’à leur prochaine mise à jour.','Supprimer'))return;await api.wirds('remove',{id:w.id});message('Wird supprimé.');await load()},'danger'))))]):[empty('Aucun wird publié pour l’instant.')]));
 }
 const add=picker('Joindre un fichier de wird',async f=>{
  const x=await (await tool()).readWirdFile(await read(f),f.name);
  const first=x.pack.entries[0]?.steps?.[0];
  const publish=check('published','Publier tout de suite dans le catalogue',true);
  preview.replaceChildren(card(p('APERÇU AVANT PUBLICATION','eyebrow'),h('h3',{dir:'auto'},x.title),p(x.voie,'muted'),x.summary?p(x.summary):null,summary(x),
   first?h('blockquote',{class:'wird-first',dir:'auto'},first.ar||first.ph):null,
   row(button('Enregistrer',async()=>{
     const published=publish.querySelector('input').checked;
     await api.wirds('save',{voie:x.voie,title:x.title,summary:x.summary,position:x.position,published,pack:x.pack});
     preview.replaceChildren();message(published?'Wird publié. Les lecteurs le reçoivent à leur prochaine mise à jour.':'Brouillon enregistré.');await load();
    },'primary'),button('Annuler',()=>preview.replaceChildren())),publish));
 });
 const model=h('pre',{class:'wird-model',hidden:true});
 return card(h('h2',{},'Wirds publiés'),
  p('Joins un fichier par wird : un carnet exporté par TURÂTH (.json) ou un fichier texte (.txt, .tsv) au format du modèle. Chaque lecteur reçoit le catalogue en appuyant sur « Mettre à jour » dans ses Wirds.','muted'),
  row(add,button('Voir le modèle de fichier',async()=>{model.textContent=(await tool()).MODEL;model.hidden=!model.hidden}),
   button('Copier le modèle',async()=>{await navigator.clipboard.writeText((await tool()).MODEL);message('Modèle copié.')})),
  model,preview,button('Afficher le catalogue',load),list);
}
async function admin(){access=await api.access();const wrap=h('div',{},p('Chaque décision est enregistrée. Les conversations privées ne se lisent pas ici.','muted'));
 if(access.role==='user'){wrap.append(empty('Accès réservé.'));return wrap;}
 if(!access.can_review&&!access.can_moderate){
const ticket=seq;
  const mfa=card(h('h2',{},'Ton code à six chiffres'),
   p('Relire, valider et régler demandent ce code. Lire, publier et discuter n’en demandent pas.','muted'));
  const factors=await api.mfaFactors(),active=factors.filter(f=>f.status==='verified'),old=factors.filter(f=>f.status==='unverified');
  const verify=id=>{
   const code=field('code','Code temporaire à 6 chiffres',{maxlength:6});
   const input=code.querySelector('input');input.inputMode='numeric';input.autocomplete='one-time-code';
   return form([code],'Ouvrir l’administration',async(d,f)=>{
    if(!/^\d{6}$/.test(d.code))throw Error('Saisis les six chiffres affichés pour TURÂTH dans ton authentificateur.');
    try{
     access=await api.verifyTotp(id,d.code);
     if(seq!==ticket)return;
     const suite=suiteEquipe;suiteEquipe=null;if(suite)suite();else await show('admin');
    }catch(error){f.reset();throw Error(authError(error))}
   });
  };
  if(active.length){
   mfa.append(p('Ouvre ton application d’authentification, trouve le compte TURÂTH et recopie le code. Il ne vient pas par e-mail.'));
   for(const f of active)mfa.append(p(f.friendly_name||'Authentificateur'),verify(f.id));
  }else{
   const setup=h('div',{class:'factor-setup'});
   mfa.append(setup);
   if(old.length){
    setup.append(h('h3',{},'Configuration à reprendre'),
      p('Aucun authentificateur actif. '+old.length+' essai(s) inachevé(s). Annule les essais précédents si une clé a été partagée ou photographiée.'),
      button('Annuler les essais inachevés',()=>{
       const prompt=card(p('Seules les configurations non validées seront retirées.'),
        row(button('Confirmer l’annulation',async()=>{
         for(const f of old){if(seq!==ticket)return;await api.discardPendingTotp(f.id)}
         if(seq===ticket)await show('admin');
        },'primary'),button('Retour',()=>prompt.remove())));
       if(!setup.querySelector('.card'))setup.append(prompt);
      }));
   }else{
    setup.append(h('h3',{},'Associer un authentificateur'),
     p('Ouvre une application de codes temporaires comme Google Authenticator ou Microsoft Authenticator. Choisis l’ajout d’un compte.'),
     p('Sur deux appareils, scanne le QR code avec cette application. Sur cette même tablette, choisis la saisie manuelle et un code basé sur le temps.'),
     button('Créer une nouvelle association',async()=>{
      const f=await api.enrollTotp();if(seq!==ticket)return;
      setup.replaceChildren(h('h3',{},'Associer TURÂTH'),p('Le QR code et la clé sont privés. Ne les photographie jamais.'));
      let timer;
      const hide=()=>{
       clearTimeout(timer);
       setup.replaceChildren(p('Association masquée. Si tu as déjà ajouté TURÂTH, saisis le code de l’application.'),verify(f.id),cancel);
      };
      const cancel=button('Abandonner cette association',async()=>{
       await api.discardPendingTotp(f.id);clearTimeout(timer);if(seq===ticket)await show('admin');
      });
      const reveal=button('Afficher le QR code privé',()=>{
       const raw=String(f.totp.qr_code||'').trim();
       // The REST response may contain raw SVG. Never insert it into the DOM as markup.
       const qr=/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(raw)?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(raw):raw;
       if(!/^data:image\/(?:svg\+xml|png)[;,]/.test(qr||''))throw Error('Utilise la saisie manuelle.');
       reveal.replaceWith(h('img',{src:qr,alt:'QR code privé à scanner',class:'mfa-qr'}));
      });
      const manual=button('Afficher la clé de saisie manuelle',()=>{
       manual.replaceWith(h('div',{class:'mfa-manual'},h('pre',{class:'mfa-secret'},f.totp.secret),
        button('Copier la clé',async()=>{await navigator.clipboard.writeText(f.totp.secret);message('Clé copiée. Colle-la dans ton authentificateur.')}),
        h('ol',{class:'mfa-steps'},h('li',{},'Dans ton authentificateur, touche « + » puis « Saisir une clé de configuration ».'),
         h('li',{},'Nom du compte : TURÂTH. Clé : colle la clé copiée. Type : basé sur l’heure.'),
         h('li',{},'Reviens ici et saisis le code à 6 chiffres affiché pour TURÂTH.'))));
      });
      // On Android, the authenticator can take the account directly from an otpauth link.
      const uri=String(f.totp.uri||'');
      const direct=/^otpauth:\/\/totp\//.test(uri)&&onAndroid()?h('a',{class:'button primary',href:uri},'Ajouter dans mon authentificateur'):null;
      setup.append(p('Ouvre ton authentificateur et ajoute TURÂTH. Choisis une seule des méthodes ci-dessous.'),
       ...(direct?[direct]:[]),row(reveal,manual),p('Les informations seront masquées après dix minutes.'),
       button('Masquer maintenant',hide),verify(f.id),cancel);
      timer=setTimeout(()=>{if(seq===ticket)hide()},600000);
     },'primary'));
   }
  }
  wrap.append(mfa);return wrap;
 }
 if(access.can_review){
 wrap.append(wirdPanel(),intakePanel());
 const inviteOut=h('div',{}),inviteList=h('div',{class:'stack'}),memberList=h('div',{class:'stack'}),auditList=h('div',{class:'stack'});
 const date=x=>x?new Date(x).toLocaleString('fr-FR'):'—';
 async function loadInvites(){const rows=await api.adminInvites();inviteList.replaceChildren(...(rows.length?rows.map(i=>card(tag(i.claimed_at?'Utilisée':i.revoked_at?'Révoquée':new Date(i.expires_at)<new Date()?'Expirée':'Disponible'),p('Expire : '+date(i.expires_at),'muted'),!i.claimed_at&&!i.revoked_at&&new Date(i.expires_at)>new Date()?button('Révoquer',async()=>{if(await confirmer('Révoquer cette invitation ?','Le code ne pourra plus servir.','Révoquer')){await api.revokeInvite(i.id);await loadInvites();await loadAudit();}},'danger'):null)):[empty('Aucune invitation créée.')]));}
 async function loadMembers(query=''){const rows=await api.adminMembers(query);memberList.replaceChildren(...(rows.length?rows.map(m=>card(h('h3',{},m.display_name||'Compte sans profil'),tag(m.revoked_at?'Suspendu':'Actif'),p(m.user_id,'muted'),p('Membre depuis '+date(m.joined_at),'muted'),button(m.revoked_at?'Rétablir':'Suspendre',async()=>{if(!await confirmer(m.revoked_at?'Rétablir cet accès ?':'Suspendre cet accès ?',(m.display_name||'Ce compte')+(m.revoked_at?' pourra de nouveau entrer dans Tawfeex.':' ne pourra plus entrer dans Tawfeex.'),m.revoked_at?'Rétablir':'Suspendre',!m.revoked_at))return;if(!await api.setMemberRevoked(m.user_id,!m.revoked_at))throw new Error('Membre introuvable.');await loadMembers(query);await loadAudit();},m.revoked_at?'':'danger'))):[empty('Aucun membre correspondant.')]));}
 async function loadAudit(){const rows=await api.adminAudit();auditList.replaceChildren(...(rows.length?rows.map(a=>card(h('strong',{},a.action),p(date(a.created_at),'muted'),p('Entité : '+a.entity_id,'muted'))):[empty('Aucune opération enregistrée.')]));}
 wrap.append(card(h('h2',{},'Invitations'),p('Code valable 7 jours, utilisable une seule fois.'),button('Créer une invitation',async()=>{const code=await api.createInvite();inviteOut.replaceChildren(h('pre',{},code),p('Transmets ce code en privé. Il ne sera plus affiché après fermeture de cet écran.','muted'),button('Copier',async()=>{await navigator.clipboard.writeText(code);message('Code copié.');}));await loadInvites();await loadAudit();},'primary'),inviteOut,inviteList),card(h('h2',{},'Accès des membres'),form([field('query','Nom ou identifiant',{required:false,maxlength:100})],'Rechercher',async d=>loadMembers(d.query)),memberList),card(h('h2',{},'Journal administratif'),button('Actualiser',loadAudit),auditList));
 await Promise.all([loadInvites(),loadMembers(),loadAudit()]);
}
 const queues=[...(access.can_review?[['scholars','Demandes de certification','user_id',['approved','rejected','revoked']],['listings','Annonces soumises','id',['approved','rejected','revoked']]]:[]),...(access.can_moderate?[['reports','Signalements','id',['in_review','resolved','dismissed']]]:[])];
 for(const [kind,title,key,states] of queues){const rows=await api.staffQueue(kind);wrap.append(h('h2',{},title),...(rows.length?rows.map(item=>card(h('h3',{},item.title||item.specialties||item.target_type),p(item.description||item.evidence||item.reason),p(item[key],'muted'),kind==='reports'&&item.target_type==='message'?button('Consulter uniquement le message signalé',async()=>{const rows=await api.reportEvidence(item.id);const box=card(h('h3',{},'Pièce signalée'),...rows.map(r=>h('div',{},h('p',{dir:'auto'},r.body),p(r.reference,'muted'),p(new Date(r.sent_at).toLocaleString('fr-FR'),'muted'))));main.append(box);box.scrollIntoView({block:'nearest'});}):null,form([field('status','Décision',{options:Object.fromEntries(states.map(s=>[s,statuses[s]||s]))}),field('reason','Justification',{type:'textarea',maxlength:2000})],'Enregistrer la décision',async d=>{await api.review(kind,item[key],d.status,d.reason);message('Décision enregistrée.');await show('admin');}))):[empty('Aucun élément.')]));}
 return wrap;}
const fcfa=n=>new Intl.NumberFormat('fr-FR').format(n)+' F CFA';
function iconLine(name){
 const d={user:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21C4 11 20 11 20 21',shield:'M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9',book:'M12 6Q6 2 2 5V20Q6 17 12 20Q18 17 22 20V5Q18 2 12 6V20',talk:'M4 4H20Q22 4 22 6V16Q22 18 20 18H9L3 22V6Q3 4 4 4M8 9H17M8 13H14',mark:'M6 3H18V22L12 17L6 22Z',pen:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',lens:'M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',list:'M3 5H21M3 12H15M3 19H18',share:'M12 16V3L7 8M12 3L17 8M5 11H3V21H21V11H19',clock:'M12 6V12L17 15M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12',check:'M4 12L9 17L20 6',heart:'M12 21L3 12C-2 4 7 0 12 6C17 0 26 4 21 12Z',star:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z'};
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 if(name==='more')svg.setAttribute('stroke-width',4);path.setAttribute('d',specialPaths[name]||d[name]||d.star);svg.append(path);return svg;
}
const glyph=(i,label,fn,cls='')=>button([iconLine(i),label],fn,'cb-btn '+cls);
// ---- Les écrans de Tawfeex ----
const tw=creerTawfeex({h,message,explain,store,main,nav,form,sheet,closeSheets,api:()=>api,membre:()=>!!access?.member,profil:()=>profile,staff,gerant:()=>['admin','super_admin'].includes(access?.role),
 // Relire, valider et régler demandent le code à six chiffres : on le demande une fois, puis on va où l'on allait.
 equipe(ouvrir,gerer=false){if(access?.can_review||!gerer&&access?.can_moderate)return ouvrir();suiteEquipe=ouvrir;void show('admin')},route:()=>route,
 demander:ask,renouer,suspendue:()=>suspendue,rejoindre(intent){pendingIntent=intent;invitation()},async enregistrerProfil(d){profile=await api.saveProfile(d)},
 ecrire:startChat,askSheet,avis:sellerReviews,donnerAvis:reviewSheet,alertes:{ajouter:addAlert,lister:savedAlerts,nom:alertName,vue:seenAlert,menu:alertsMenu},
 montrerAncien:x=>x==='donnees'?manageData():show(x),quitterAncien(){stopPoll();closeSheets();seq++;route='tawfeex'},retourAncien,
 maison:maison?()=>rentrerChezSoi():null,sombre,arrivee:()=>arrivee,partager:partage?partager:null,partir:leave,android:onAndroid()});
document.getElementById('revenir').addEventListener('click',()=>{if(!tw.retour()&&maison)rentrerChezSoi()});
configure();
