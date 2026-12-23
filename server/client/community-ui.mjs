import {createCommunityApi,mergeWird} from './community-api.mjs';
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
function explain(e){
 if(!e?.status)return e?.name==='TypeError'?'Connexion indisponible. Vérifie le réseau puis réessaie.':e?.message||'Connexion interrompue. Réessaie.';
 const errors={'40001':'Le tarif vient de changer. Actualise les conditions et vérifie le nouveau prix.',
 '23505':'Déjà enregistré. Actualise la page pour voir le résultat.',
 '23514':'Vérifie la longueur du texte, le prix ou la quantité. Ta saisie est conservée.',
 '42501':'Cette action est indisponible. Vérifie ton profil et les droits associés.',
 'PGRST202':'Cette fonction est en cours de mise à jour. Réessaie dans un instant.'};
 return errors[e.code]||(e.status===401?'Reconnecte-toi au Cercle.':e.status===429?'Trop de tentatives. Patiente un instant.':e.status>=500?'Service indisponible. Réessaie dans un instant.':'Vérifie les champs et les autorisations de ce compte.');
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
function stopPoll(){if(eventTick!==null){clearInterval(eventTick);eventTick=null;}if(chatPoll!==null){clearInterval(chatPoll);chatPoll=null;}}
function configure(){stopPoll();seq++;nav.hidden=true;account.replaceChildren();main.replaceChildren(h('div',{class:'narrow'},hero('APERÇU PRIVÉ','Un espace pour la science.','Connecter uniquement un projet de test ou le serveur TURÂTH autorisé. Aucun compte de démonstration ni contenu fictif.'),card(h('h2',{},'Connexion au serveur'),form([field('url','URL du projet Supabase',{type:'url'}),field('key','Clé publiable sb_publishable_…')],'Continuer',async data=>{api=createCommunityApi(data.url,data.key,{onSession:keepSession});await start();}),p('N’utilise jamais une clé secrète ou service_role. La configuration reste en mémoire. La session n’est gardée que si tu choisis « Rester connecté ».','muted'))));}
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
  links=[switchTo('Recevoir un code de connexion','send-login'),switchTo('J’ai déjà le message','verify-login'),switchTo('Mot de passe oublié ?','recover'),switchTo('Créer un compte','signup'),switchTo('Confirmer mon e-mail','confirm'),switchTo('Compte et données','manage')];
 }
 const managing=mode==='manage';
 const intro=h('div',{class:'auth-intro'},p(managing?'TURÂTH · LE CERCLE':'TURÂTH · LIVRES ET ÉCHANGES','eyebrow'),
  h('h1',{},managing?'Compte et données':'Le Cercle des savants'),
  p(managing?'Après connexion, confirme ta demande. L’équipe vérifie le compte, le profil, les publications, les favoris et les messages avant toute suppression.':'Partage une page, découvre un ouvrage et discute en privé avec son auteur.'),
  h('div',{class:'city-art','aria-hidden':'true'},h('i',{class:'sun'}),h('i',{class:'hill'}),Array.from({length:7},(_,i)=>h('i',{class:'tower t'+i})),h('i',{class:'dune'})));
 const help=['reset','confirm'].includes(mode)?h('details',{class:'auth-help'},h('summary',{},'Aucun code reçu ?'),
    p('Vérifie l’adresse et le type de demande. La confirmation concerne les comptes en attente. Pour changer un mot de passe, utilise la récupération.'),
    p('Si tu reçois un bouton, copie son adresse sans l’ouvrir et sélectionne « Mon message contient un lien ». Ne partage jamais ce lien ni ton code.')):null;
 main.replaceChildren(h('div',{class:'auth-screen'},intro,card(h('h2',{},title),p(description,'muted'),status,body,h('div',{class:'auth-links'},links),help)),
  button('Lire le Cercle sans compte',()=>guest(),'auth-link guest-back'),
  p('Tes lectures, tes notes et tes pratiques restent sur ton appareil.','auth-footer'),...([button('Changer de serveur',configure)].filter(Boolean)));
 window.scrollTo(0,0);
}
// ---- Reading without an account, kept sessions, Google/Facebook and wird sync ----
const KEEP='turath.cercle.keep',REMEMBER='turath.cercle.remember',PKCE='turath.cercle.pkce';
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}};
// Search alerts: kept on this device only, at most ten, cleared on sign-out.
const ALERTS='turath.cercle.alerts',alertModes={books:'Livres',feed:'Fil',questions:'Questions'};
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
 if(a.length>=10){message('Garde dix alertes au plus. Retire-en une dans Mon espace.');return}
 a.unshift({mode,query,topic,seen:new Date().toISOString()});keepAlerts(a);
 message('Alerte créée. Les nouveautés apparaîtront dans ton Activité.');
}
function seenAlert(x){keepAlerts(savedAlerts().map(y=>y.mode===x.mode&&y.query===x.query&&y.topic===x.topic?{...y,seen:new Date().toISOString()}:y))}
async function alertNews(){
 const found=await Promise.all(savedAlerts().map(async x=>{
  try{const rows=await api.forum('feed',{mode:x.mode,id:null,author:null,query:x.query,topic:x.topic,offset:0,sort:'recent',available:false});
   return {alert:x,count:(Array.isArray(rows)?rows:[]).filter(r=>Date.parse(r.created)>Date.parse(x.seen)).length}}
  catch{return {alert:x,count:0}}
 }));
 return found.filter(f=>f.count>0);
}
function alertsMenu(){
 const list=h('div',{});
 const paint=()=>{const a=savedAlerts();list.replaceChildren(...(a.length?a.map(x=>h('div',{class:'ask-row alert-row'},iconLine('bell'),h('div',{},h('strong',{},alertName(x)),p('Depuis le '+new Date(x.seen).toLocaleDateString('fr-FR'),'muted')),
   button('Retirer',()=>{keepAlerts(savedAlerts().filter(y=>!(y.mode===x.mode&&y.query===x.query&&y.topic===x.topic)));paint()}))):[empty('Aucune alerte. Lance une recherche puis touche « Créer une alerte ».')]))};
 paint();
 sheet('Mes alertes',[p('Les alertes restent sur cet appareil. Les nouveautés apparaissent dans ton Activité.','muted'),list],'cb');
}
const remember=()=>store.get(REMEMBER)!=='0';
function keepSession(s){if(s&&remember())store.set(KEEP,s.refresh);else store.set(KEEP,null);}
const onAndroid=()=>location.hostname==='community.turath.invalid';
let pendingIntent=null,pendingWird=null,starting=false;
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
 return h('div',{class:'oauth'},
  button([h('span',{class:'oauth-mark g','aria-hidden':'true'},'G'),'Continuer avec Google'],()=>oauth('google'),'oauth-btn'),
  button([h('span',{class:'oauth-mark f','aria-hidden':'true'},'f'),'Continuer avec Facebook'],()=>oauth('facebook'),'oauth-btn'),
  h('p',{class:'oauth-or'},h('span',{},'ou avec ton e-mail')));
}
// Called by the Android activity, or by start() on the web, with the query of the return address.
async function oauthReturn(query){
 const q=new URLSearchParams(query),saved=(()=>{try{return JSON.parse(store.get(PKCE)||'null')}catch{return null}})();
 store.set(PKCE,null);
 if(q.get('error')||!q.get('code')){guest();message(q.get('error')==='access_denied'?'Connexion annulée.':'Connexion impossible. Réessaie ou utilise ton e-mail.');return}
 if(!saved?.verifier||Date.now()-saved.at>15*60000){guest();message('Connexion expirée. Recommence depuis le Cercle.');return}
 pendingIntent=saved.intent||null;if(saved.wird&&!pendingWird)pendingWird=saved.wird;
 main.replaceChildren(p('Connexion en cours…','muted'));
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
 return sheet('Rejoindre la conversation',body,'signin');
}
function ask(intent,why){pendingIntent=intent;signInSheet(why);}
async function resumeIntent(x){
 if(!x)return;
 if(x.action==='publish')return newPostMenu();
 if(x.post)return visitMarket('one','','',{post:x.post,thread:x.action==='reply'});
}
function guest(kind='feed',query=''){
 stopPoll();closeSheets();const visit=++seq;route='guest';access=null;profile=null;
 nav.hidden=false;nav.classList.add('app-nav');
 const tabs=[['feed','home','Fil'],['questions','reply','Questions'],['books','library','Livres'],['notes','pen','Partages'],['new','add','Publier']];
 nav.replaceChildren(...tabs.map(([id,ic,label])=>{
  const b=button([h('span',{class:'tab-icon'},iconLine(ic)),h('span',{},label)],()=>id==='new'?ask({action:'publish'},'Connecte-toi pour publier une question, un partage ou un livre. Ta publication paraît tout de suite.'):guest(id,''));
  b.dataset.tab=id;if(id===kind){b.classList.add('active');b.setAttribute('aria-current','page')}return b;
 }));
 account.replaceChildren(button('TURÂTH',()=>guest(),'wordmark'),button('Se connecter',()=>{pendingIntent=null;signInSheet()},'primary guest-signin'));
 const list=h('div',{class:'guest-list','aria-live':'polite'}),more=button('Voir plus',()=>load(true),'guest-more');more.hidden=true;
 const input=h('input',{type:'search',name:'q',value:query,placeholder:'Rechercher une question, un livre, un auteur',maxlength:100,'aria-label':'Rechercher dans le Cercle'});
 const find=h('form',{class:'guest-search',role:'search'},input,button(iconLine('lens'),()=>{},'icon-tap'));
 find.addEventListener('submit',e=>{e.preventDefault();guest(kind,input.value.trim())});
 find.lastChild.type='submit';find.lastChild.setAttribute('aria-label','Rechercher');
 const intro={feed:'Questions, partages et livres de la communauté, en lecture libre.',questions:'Les questions posées au Cercle et leurs réponses.',books:'Livres proposés par les membres.',notes:'Pages, extraits et notes partagés.'}[kind];
 main.replaceChildren(h('div',{class:'guest cb'},h('section',{class:'guest-hero'},p('LE CERCLE · LECTURE LIBRE','eyebrow'),h('h1',{},{feed:'Le fil du Cercle',questions:'Questions',books:'Livres',notes:'Partages'}[kind]),p(intro),find),list,more,
  p('Tout le monde peut lire. Connecte-toi pour aimer, répondre, publier ou écrire à un membre.','muted guest-foot')));
 let last=null;
 async function load(next=false){
  more.disabled=true;
  if(!next)list.replaceChildren(p('Chargement…','muted'));
  try{
   const rows=await api.guest({kind,query,before:next?last.created:null,cursor:next?last.id:null});
   if(visit!==seq)return;
   if(!next)list.replaceChildren();
   list.append(...rows.map(guestCard));
   if(!list.children.length)list.append(card(p(query?'Aucune publication ouverte ne correspond à cette recherche.':'Aucune publication ouverte pour l’instant.'),button('Se connecter pour voir tout le Cercle',()=>signInSheet(),'primary')));
   last=rows.at(-1)||last;more.hidden=rows.length<16;
  }catch(e){if(visit===seq)list.replaceChildren(card(p(explain(e)),button('Réessayer',()=>load())))}
  finally{more.disabled=false}
 }
 void load();
}
function guestCard(x){
 const long=x.body&&x.body.length>360;
 const body=h('p',{class:'guest-body'+(long?' clamp':''),dir:'auto'},x.body||'');
 const kind=x.question?'Question':x.total!==null&&x.total!==undefined?'Livre':'Partage';
 return h('article',{class:'card guest-card'},
  h('div',{class:'guest-meta'},mono(x.display_name),h('div',{},h('strong',{},x.display_name),h('small',{},[x.topic,ago(x.created)].filter(Boolean).join(' · '))),tag(kind)),
  h('h2',{dir:'auto'},x.title),body,
  long?h('button',{type:'button',class:'auth-link',on:{click:e=>{body.classList.remove('clamp');e.currentTarget.remove()}}},'Lire la suite'):null,
  kind==='Livre'?p(fcfa(x.total)+(x.available?' · disponible':' · épuisé'),'guest-price'):null,
  h('div',{class:'guest-actions'},
   button([iconLine('heart'),'J’aime'],()=>ask({post:x.id,action:'open'},'Connecte-toi pour aimer cette publication.')),
   button([iconLine('reply'),x.question?'Répondre':'Commenter'],()=>ask({post:x.id,action:'reply'},'Connecte-toi pour répondre. Tu reviendras directement à cette discussion.')),
   button([iconLine('talk'),'Contacter'],()=>ask({post:x.id,action:'open'},'Connecte-toi pour écrire à '+x.display_name+'.')),
   button([iconLine('mark'),'Enregistrer'],()=>ask({post:x.id,action:'open'},'Connecte-toi pour enregistrer cette publication.'))));
}
window.turathWird=raw=>{
 if(typeof raw!=='string'||raw.length>900000)return;
 pendingWird=raw;
 if(starting)return;
 if(api?.signedIn())void wirdSync();
 else signInSheet('Connecte-toi pour synchroniser tes wirds entre tes appareils. Ta progression est envoyée uniquement à ton compte.');
};
async function wirdSync(confirmed=false){
 const raw=pendingWird;pendingWird=null;if(!raw)return false;
 stopPoll();closeSheets();++seq;route='wird';
 if(!confirmed){
  // Nothing is sent before this tap, even if another app opened this screen.
  let count=0;try{count=Object.values(JSON.parse(raw).entries||{}).filter(x=>x?.done).length}catch{}
  main.replaceChildren(h('div',{class:'narrow'},hero('MES WIRDS','Synchroniser ta progression ?',count+' séance'+(count>1?'s':'')+' terminée'+(count>1?'s':'')+' sur cet appareil.'),
   card(p('Les compteurs, les dates et les rythmes de cet appareil seront fusionnés avec ceux de ton compte. Les textes ne sont jamais envoyés.'),
    button('Synchroniser maintenant',()=>{pendingWird=raw;return wirdSync(true)},'primary'),button('Annuler',()=>show('market')))));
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
  const back=h('a',{class:'button primary',href:'/actions/wird-done?s='+encodeURIComponent(JSON.stringify(merged))},'Revenir à mes wirds');
  main.replaceChildren(h('div',{class:'narrow'},hero('MES WIRDS','Synchronisation terminée.',done+' séance'+(done>1?'s':'')+' terminée'+(done>1?'s':'')+' sur ton compte.'),
   card(p(onAndroid()?'Rapporte maintenant cette progression dans tes wirds sur cet appareil.':'La synchronisation se termine dans l’application Android TURÂTH.'),onAndroid()?back:null,
    button('Effacer la copie de mon compte',async()=>{
     if(!confirm('Effacer la progression enregistrée sur ton compte ? Tes appareils gardent leur propre copie.'))return;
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
   if(q.has('code')||q.has('error')){history.replaceState(null,'',location.pathname);starting=false;return oauthReturn(q.toString())}
  }
  const kept=store.get(KEEP);
  if(kept){
   main.replaceChildren(p('Reconnexion…','muted'));
   try{await api.resume(kept);starting=false;await enter();return}
   catch(e){if(!(e?.status>=400&&e?.status<500))message('Hors connexion. Ta session reste enregistrée.')}
  }
  starting=false;
  guest();
  if(pendingWird)signInSheet('Connecte-toi pour synchroniser tes wirds entre tes appareils. Ta progression est envoyée uniquement à ton compte.');
 }finally{starting=false}
}
async function enter(){chatDrafts.clear();localPosts.clear();chatContext=null;access=await api.access();activeThread=null;archivedThreads=false;if(!access.member){invitation();return;}profile=await api.profile();mailWait.clear();route='market';if(pendingWird&&await wirdSync())return;await show(route);const intent=pendingIntent;pendingIntent=null;if(intent)await resumeIntent(intent);}
function invitation(){stopPoll();seq++;nav.hidden=true;account.replaceChildren(button('Déconnexion',leave));main.replaceChildren(h('div',{class:'narrow'},button('Compte et données',manageData),hero('ADHÉSION','Rejoindre le cercle.','Ouvert aux comptes confirmés. Tu choisis ce que les autres membres verront.'),card(p('Publie seulement tes propres contenus ou des extraits autorisés. Respecte tes interlocuteurs et signale les abus. Aucun paiement ne sera demandé ici.'),button('Rejoindre avec mon e-mail confirmé',async()=>{await api.market('join');await enter()},'primary')),card(form([field('code','Code d’invitation',{maxlength:64})],'Activer mon accès',async d=>{if(!await api.redeemInvite(d.code))throw new Error('Invitation invalide, utilisée ou expirée.');await enter();}),p('L’accès peut être suspendu par l’administration.','muted'))));}
async function leave(){surface=agenda=null;chatDrafts.clear();localPosts.clear();chatContext=null;stopPoll();seq++;access=null;profile=null;activeThread=null;mailWait.clear();const done=api.signOut();store.set(KEEP,null);store.set(ALERTS,null);guest();try{await done}catch{message('Connexion fermée ici. La fin de session sur le serveur reste à confirmer.');}}
let chatContext=null;
async function startChat(user,post=null){
 if(!profile){await show('profile');message('Choisis un nom avant d’écrire.');return}
 const ticket=seq;
 const t=await api.openThread(user);
 if(ticket!==seq)return;
 await api.setThreadPrefs(t.id,{archived:false});
 if(ticket!==seq)return;
 activeThread=t.id;archivedThreads=false;chatContext=post?{thread:t.id,title:post.title,book:post.net>0,total:post.total}:null;
 await show('messages');
}
async function directory(){
 const ticket=seq;
 const view=h('div',{class:'people-space'},h('div',{class:'people-heading'},h('h1',{},'Annuaire'),
  p('Membres qui ont choisi de partager leur profil.','muted')));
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
   h('div',{class:'member-heading'},mono(m.display_name),h('h2',{dir:'auto'},m.display_name)),
   m.verified?tag('Profil vérifié'):null,
   h('p',{dir:'auto',class:'profile-note'},m.bio||''),row((m.languages||[]).map(l=>tag(languages[l]||l))),
   button('Ses publications',()=>visitMarket('author','',m.user_id),'author-posts'),m.user_id===api.userId()?button('Mon profil',()=>show('profile')):row(button('Contacter',()=>startChat(m.user_id),'primary'),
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
let surface=null,agenda=null,eventTick=null;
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
 main.append(d);d.showModal();return d;
}
// A sheet opened while a page is still loading stays open: only the page underneath changes.
function place(node){
 for(const child of [...main.childNodes])if(!child.matches?.('dialog.mobile-sheet[open]'))child.remove();
 main.prepend(node);
}
function closeSheets(){for(const d of main.querySelectorAll('dialog.mobile-sheet')){d.close();d.remove()}}
// Seller reviews: stars, a summary line that opens the list, and the form for a completed purchase.
const starText=n=>'★'.repeat(n)+'☆'.repeat(5-n);
function sellerRating(seller,name){
 const line=h('div',{class:'mk-rating'});
 api.reviews('seller',{seller}).then(r=>{
  if(!r||!r.count){line.replaceChildren(p('Pas encore d’avis sur ce vendeur','muted'));return}
  const avg=Number(r.average).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
  line.replaceChildren(button('★ '+avg+' · '+r.count+' avis',()=>sheet('Avis sur '+name,[
    h('p',{class:'mk-rating-sum'},h('strong',{},avg),' sur 5 · '+r.count+' avis'),
    ...r.items.map(x=>card(row(h('span',{class:'mk-stars','aria-label':x.stars+' sur 5'},starText(x.stars)),p(x.display_name+(x.mine?' (toi)':'')+' · '+new Date(x.created).toLocaleDateString('fr-FR'),'muted')),x.body?p(x.body):null)),
    p('Seuls les acheteurs dont la remise est confirmée peuvent laisser un avis.','muted')],'cb'),'mk-rating-link'));
 }).catch(()=>line.replaceChildren());
 return line;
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
    },m.asked?'':'primary');
    b.disabled=!!m.asked;
    return h('div',{class:'ask-row'},mono(m.display_name),h('div',{},h('strong',{},m.display_name),p([m.scholar?'Savant vérifié':'',m.followed?'Abonnement':''].filter(Boolean).join(' · ')||'Membre','muted')),b);
   }):[empty('Aucun membre à proposer pour cette recherche.')]));
  }catch(e){if(mine===ticket)list.replaceChildren(p(why(e),'inline-error'))}
 };
 let timer;search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(paint,250)});
 sheet('Demander une réponse',[p('Invite jusqu’à 5 personnes à répondre à « '+x.title+' ». Elles le verront dans leur Activité.','muted'),search,list],'cb');
 paint();
}
async function reviewSheet(order,seller){
 const mine=(await api.reviews('mine').catch(()=>({})))[order]||null;
 const fields=[field('stars','Ta note',{options:{5:starText(5)+' Excellent',4:starText(4)+' Très bien',3:starText(3)+' Correct',2:starText(2)+' Décevant',1:starText(1)+' Mauvais'},value:String(mine?.stars||5)}),
  field('body','Ton avis (facultatif)',{type:'textarea',maxlength:500,required:false,value:mine?.body||''})];
 const box=sheet(mine?'Modifier mon avis':'Donner un avis',[p('Ton avis aide les autres lecteurs à acheter en confiance. Il sera visible sur le profil de '+seller+'.','muted'),
  form(fields,mine?'Enregistrer':'Publier mon avis',async d=>{await api.reviews('leave',{order,stars:Number(d.stars),body:d.body});closeSheets();message('Merci, ton avis est publié.');}),
  mine?button('Retirer mon avis',async()=>{await api.reviews('remove',{order});closeSheets();message('Ton avis est retiré.');},'ghost'):null],'cb');
 return box;
}
function opt(kind,label,fn,sub='',cls=''){
 const item=button([iconLine(kind),h('span',{},h('strong',{},label),sub?h('small',{},sub):null),iconLine('right')],async()=>{closeSheets();await fn()},'sheet-option '+cls);item.setAttribute('aria-label',label);return item;
}
function mono(name){
 const value=(name||'M').trim(),letters=value.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toLocaleUpperCase();
 return h('span',{class:'avatar tone'+(value.codePointAt(0)%5),'aria-hidden':'true'},letters);
}
async function publicReading(){
 let open;
 try{open=await api.personal('author-public',{})}catch(e){if(e?.status===400||e?.code==='PGRST202'||e?.status===404)throw new Error('Option disponible après la mise à jour « Cercle ouvert » du serveur.');throw e}
 const next=!open;
 if(!confirm(open?'Tes nouvelles publications sont lisibles sans compte. Les réserver aux membres connectés ?':'Tes nouvelles publications sont réservées aux membres connectés. Les rendre lisibles par tous ?'))return;
 await api.personal('author-public',{open:next});
 message(next?'Tes nouvelles publications sont lisibles sans compte.':'Tes nouvelles publications sont réservées aux membres.');
}
function accountMenu(){
 const hasAdmin=staff(),tools=access?.can_review;
 sheet('Mon espace',[
   h('div',{class:'my-id'},mono(profile?.display_name),h('div',{},h('strong',{},profile?.display_name||'Mon compte'),p(profile?.directory_visible?'Profil visible dans le Cercle':'Profil privé','muted'))),
   opt('user','Profil',()=>show('profile')),opt('pen','Mes publications',()=>visitMarket('mine')),
   opt('mark','Enregistrés',()=>visitMarket('saved')),opt('book','Réservations',()=>visitMarket('orders')),opt('bell','Mes alertes',alertsMenu),
   opt('network','Annuaire',()=>show('directory')),opt('list','Annonces',()=>show('discover'),'Cours, traduction, recherche et services'),
   opt('reply','Réponses reçues',()=>visitMarket('activity')),opt('clock','Sans réponse',()=>visitMarket('unanswered')),
   opt('lens','Lecture sans compte',publicReading,'Tes nouvelles publications, lisibles par tous'),
   hasAdmin?opt('shield','Admin',()=>show('admin')):null,
   tools?[opt('check','À valider',()=>visitMarket('review')),opt('shield','Signalements',()=>visitMarket('flags')),opt('star','Marges et règles',()=>visitMarket('ledger'))]:null,
   document.querySelector('.to-library')?h('a',{href:'../',class:'sheet-option'},iconLine('back'),h('strong',{},'Revenir à TURÂTH')):null,
   opt('logout','Déconnexion',leave,'','is-logout')
 ],'space-dialog');
}
function newPostMenu(){
 const drafts=['question','note','book'].map(kind=>{
   const d=localPosts.get(api.userId()+'-'+kind);if(!d)return null;
   return opt('pen','Reprendre le brouillon',()=>visitMarket('new',kind),d.values.title||({question:'Question',note:'Partage',book:'Livre'})[kind]);
 });
 sheet('Publier',[drafts,
   opt('talk','Poser une question',()=>visitMarket('new','question'),'Demande une explication ou une source.'),
   opt('photo','Partager',()=>visitMarket('new','note'),'Texte, extrait, photo ou vidéo.'),
   opt('book','Vendre un livre',()=>visitMarket('new','book'),'Présente ton livre, son prix et sa disponibilité.')
 ],'publish-dialog');
}
async function visitMarket(mode='feed',kind='',owner='',options={}){
 closeSheets();
 if(route==='market'&&surface?.visit===seq)return surface.open(mode,kind,owner,options);
 agenda={mode,kind,owner,options};await show('market');
}
function searchMenu(){
 const q=field('query','Recherche',{type:'search',required:false,maxlength:100,value:surface?.state?.().query||''});
 q.querySelector('input').placeholder='Livre, auteur, ville ou expression';
 const content=h('div',{},form([q],'Rechercher',async d=>visitMarket('feed','','',{query:d.query})),
   h('h3',{},'Parcourir par thème'),h('div',{class:'menu-themes'},subjects.map(t=>button(t,()=>visitMarket('feed','','',{topic:t})))),
   opt('network','Trouver un membre',()=>show('directory')),opt('list','Explorer les services',()=>show('discover')));
 sheet('Recherche',content);q.querySelector('input').focus()
}
const subjects=['Coran','Soufisme','Mouridiyya','Tijaniyya','Qadiriyya','Al-Ghazali','Ibn Arabi','Histoire','Langues','Manuscrits','Autre'];
function ago(iso){
 if(!iso)return 'Récent';
 const n=Math.floor((Date.now()-new Date(iso).getTime())/60000);
 if(n<1)return 'À l’instant';
 if(n<60)return n+' min';
 if(n<1440)return Math.floor(n/60)+' h';
 if(n<10080)return Math.floor(n/1440)+' j';
 return new Date(iso).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
}
async function alerts(){
 const view=seq,node=h('div',{},p('Chargement…','muted'));
 const d=sheet('Activité',node);
 const data=await Promise.allSettled([api.threads(false),api.forum('feed',{mode:'activity'}),api.market('orders',{}),api.forum('rules')]);
 // Requests to answer are optional: an older server without them must not mark the panel as failing.
 const asked=access?.member?await api.ask('inbox').catch(()=>[]):[];
 const news=await alertNews();
 if(!d.isConnected||view!==seq)return;
 const [threads,replies,reservations,summary]=data.map(x=>x.value||[]);
 const cards=[];
 for(const n of news)cards.push(opt('bell',alertName(n.alert),()=>{seenAlert(n.alert);return visitMarket(n.alert.mode,'','',{query:n.alert.query,topic:n.alert.topic})},n.count+' nouveauté'+(n.count>1?'s':'')));
 for(const r of asked.filter(r=>!r.answered))cards.push(opt('network',r.asker_name+' te demande de répondre',()=>visitMarket('one','','',{post:r.post,thread:true}),r.title+' · '+ago(r.created)));
 if(summary.pending)cards.push(opt('pen','Tes envois',()=>visitMarket('mine'),summary.pending+' à vérifier'));
 for(const t of threads.filter(x=>x.unread>0))cards.push(opt('talk',t.peer_name||'Conversation',()=>{activeThread=t.id;archivedThreads=false;return show('messages')},t.unread+' non lu'+(t.unread>1?'s':'')+' · '+ago(t.last_at)));
 for(const x of replies)cards.push(opt('reply',x.title,()=>visitMarket('one','','',{post:x.id,thread:true}),x.answers+' réponse'+(x.answers>1?'s':'')+' · '+ago(x.last_reply)));
 for(const x of reservations.filter(x=>!['cancelled','completed'].includes(x.state)))cards.push(opt('book',x.title,()=>visitMarket('orders'),marketState[x.state]+' · '+ago(x.changed)));
 node.replaceChildren(...(cards.length?cards:[empty('Pas de nouvelle réponse ou de réservation en cours.')]),data.some(t=>t.status==='rejected')?p('Une rubrique est momentanément indisponible.','muted'):nullNode(),opt('refresh','Actualiser l’activité',alerts));
}
function nullNode(){return document.createDocumentFragment()}
function paintNav(which){
 const key=route==='market'?(which==='books'?'books':which==='new'?'new':'feed'):route==='messages'?'messages':'space';
 for(const item of nav.querySelectorAll('[data-tab]')){
   item.classList.toggle('active',item.dataset.tab===key);
   if(item.dataset.tab===key)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
 }
}
function navigation(){
 nav.hidden=false;nav.classList.add('app-nav');const view=seq;
 const tabs=[['feed','home','Fil',()=>visitMarket()],['books','library','Livres',()=>visitMarket('books')],['new','add','Publier',newPostMenu],
  ['messages','talk','Messages',()=>{activeThread=null;archivedThreads=false;return show('messages')}],['space','user','Espace',accountMenu]];
 const unread=h('span',{class:'unread-pill',hidden:true});
 nav.replaceChildren(...tabs.map(([id,ic,label,fn])=>{
   const b=button([h('span',{class:'tab-icon'},iconLine(ic),id==='messages'?unread:null),h('span',{},label)],fn);
   b.dataset.tab=id;return b;
 }));
 paintNav('feed');
 const current=profile?.display_name||'Mon compte';
 const me=button(mono(current),accountMenu,'member-menu');me.setAttribute('aria-label','Mon espace');
 const brand=button('TURÂTH',()=>visitMarket(),'wordmark');
 account.replaceChildren(me,brand,iconButton('lens','Rechercher',searchMenu),iconButton('bell','Activité',alerts));
 async function count(){
   if(!profile||view!==seq||document.hidden||route==='messages')return;
   try{
    const rows=await api.threads(false);if(view!==seq)return;
    const n=rows.reduce((s,t)=>s+Number(t.unread||0),0);
    unread.hidden=!n;unread.textContent=n>99?'99+':String(n);
   }catch{}
 }
 void count();if(eventTick)clearInterval(eventTick);eventTick=setInterval(count,45000);
}

async function show(next){
 closeSheets();if(next!=='market'){surface=agenda=null;}
 stopPoll();if(route!==next){clearTimeout(noticeTimer);notice.replaceChildren()}
 if(!access?.member){invitation();return;}
 const id=++seq;route=next;
 if(!profile&&next!=='market'&&!(staff()&&next==='admin'))route='profile';
 navigation();
 main.replaceChildren(p('Chargement…','muted'));
 try{
  const node=await ({market,discover,profile:profilePage,listings,messages,admin,directory}[route]||discover)();
  if(seq===id){
   place(node);
   window.scrollTo(0,0);
   const chat=main.querySelector('.chatlist');
   if(chat){main.querySelector('.chat-compose textarea')?.fit?.();chat.scrollTop=chat.scrollHeight;requestAnimationFrame(()=>chat.dispatchEvent(new Event('scroll')))}
  }
 }catch(e){
  if(seq===id)place(card(p(explain(e)),button('Réessayer',()=>show(route))));
 }
}
function choose(options){return {'':'Toutes',...options};}
function askReport(type,id){
 const old=main.querySelector('.report-sheet');
 if(old?.dataset.id===id){old.querySelector('select')?.focus();return}
 old?.remove();
 const box=h('dialog',{class:'report-sheet','data-id':id,'aria-labelledby':'report-title'});
 const stop=()=>{box.close();box.remove()};
 box.append(h('h2',{id:'report-title'},type==='message'?'Signaler ce message':'Signaler ce contenu'),
 p(type==='message'?'Seuls le message choisi et sa référence seront joints au signalement.':'Ton motif sera transmis à la modération.','muted'),
 form([field('kind','Motif du signalement',{options:{'Spam ou publicité':'Spam ou publicité','Harcèlement':'Harcèlement','Fraude présumée':'Fraude présumée','Contenu inapproprié':'Contenu inapproprié','Autre':'Autre'}}),
 field('reason','Précisions (facultatif)',{type:'textarea',required:false,maxlength:1900})],'Transmettre le signalement',async d=>{
 await api.report(type,id,d.kind+(d.reason.trim()?' · '+d.reason.trim():''));stop();message('Signalement transmis.');
 }),button('Annuler',stop));
 box.addEventListener('close',()=>box.remove(),{once:true});main.append(box);box.showModal();
}
async function discover(){
 const wrap=h('div',{},hero('ESPACE DES SAVANTS','À la rencontre du savoir.','Trouver une compétence, une recherche ou un enseignement. Chaque annonce publiée a été examinée par un administrateur.'));
 wrap.append(row(button('Mes annonces',()=>show('listings'),'primary'),button('Livres et discussions',()=>show('market'))));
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
async function profilePage(){access=await api.access();const current=await api.profile(),review=await api.scholarReview(),application=await api.application().catch(e=>{if(e.status===403)return null;throw e;});const wrap=h('div',{class:'people-space'},h('div',{class:'people-heading'},mono(current?.display_name),h('div',{},h('h1',{},current?.display_name||'Mon profil'),p(current?.directory_visible?'Visible dans l’annuaire':'Profil privé','muted'))));

 wrap.append(card(h('h2',{},'Profil personnel'),form([field('name','Nom affiché',{value:current?.display_name||'',maxlength:100}),field('bio','Présentation',{value:current?.bio||'',type:'textarea',maxlength:2000,required:false}),field('languages','Langues (séparées par des virgules)',{value:current?.languages?.join(', ')||'',required:false,maxlength:100}),check('visible','Rendre mon profil visible aux comptes connectés',current?.directory_visible)],'Enregistrer',async d=>{profile=await api.saveProfile({display_name:d.name,bio:d.bio,languages:d.languages.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8),directory_visible:d.visible==='on'});await show('market');message('Profil enregistré.');})));
 if(current)wrap.append(card(h('h2',{},'Vérification scientifique'),access.verified?tag('Profil vérifié'):application?p(review?'Décision : '+(statuses[review.status]||review.status)+' — '+review.reason:'Demande enregistrée, en attente de décision.'):form([field('specialties','Domaines de compétence',{type:'textarea',maxlength:1000}),field('evidence','Références et éléments justificatifs (10 caractères minimum)',{type:'textarea',maxlength:8000}),p('Indique un ouvrage, un établissement ou une référence vérifiable. Aucun justificatif n’est nécessaire pour vendre un livre ou poser une question.','muted')],'Envoyer ma demande',async d=>{await api.requestVerification(d.specialties,d.evidence);await show('profile');message('Demande transmise.');}),p('Le statut vérifié est une décision de l’équipe, pas une garantie d’autorité religieuse.','muted')));
 if(current){const blocked=await api.blocks();wrap.append(card(h('h2',{},'Comptes bloqués'),blocked.length?blocked.map(b=>row(p(b.blocked_id.slice(0,8)+'…','muted'),button('Débloquer',async()=>{await api.unblock(b.blocked_id);await show('profile');}))):empty('Aucun compte bloqué.')));}
 wrap.append(card(h('h2',{},'Compte et données'),button('Suivre ou demander une suppression',manageData)));
 return wrap;}
async function listings(){access=await api.access();const rows=await api.myListings(),reviews=new Map((await api.listingReviews()).map(r=>[r.listing_id,r]));const wrap=h('div',{},hero('CONTRIBUTIONS','Mes annonces.','Proposer un service de savoir. La publication nécessite une certification et une validation indépendante.'));if(access.verified)wrap.append(card(h('h2',{},'Nouvelle annonce'),form([field('title','Titre',{maxlength:160}),field('description','Description',{type:'textarea',maxlength:8000}),field('category','Domaine',{options:categories}),field('language','Langue',{options:languages}),field('mode','Modalité',{options:modes})],'Soumettre à validation',async d=>{await api.createListing({...d,status:'submitted'});message('Annonce soumise, non publiée.');await show('listings');})));else wrap.append(card(p('Tu dois obtenir un profil vérifié pour proposer une annonce.'),button('Demander une vérification',()=>show('profile'))));
 wrap.append(h('h2',{},'Mes contributions'),...(rows.length?rows.map(l=>card(tag(l.status==='submitted'&&reviews.has(l.id)?statuses[reviews.get(l.id).status]:statuses[l.status]||l.status),h('h3',{},l.title),p(l.description),reviews.has(l.id)?p(reviews.get(l.id).reason,'muted'):null,l.status!=='withdrawn'?button('Retirer',async()=>{if(confirm('Retirer définitivement cette annonce ?')){await api.withdraw(l.id);await show('listings');}},'danger'):null)):[empty('Aucune annonce.')]));return wrap;}
/* Private session only. In-progress messages never enter browser storage. */
const chatDrafts=new Map(),localPosts=new Map();
async function messages(){
 const viewId=seq,uid=api.userId(),store=api,archive=archivedThreads;
 const wrap=h('div',{class:'cb-chat'});
 let threads=await store.threads(archive),pageCount=1,hasMore=threads.length===50,unreadOnly=false;
 const valid=()=>seq===viewId&&api===store;
 const other=t=>t.member_low===uid?t.member_high:t.member_low,name=t=>t.peer_name||'Compte '+other(t).slice(0,8);
 const initials=t=>Array.from(name(t).trim())[0]?.toLocaleUpperCase()||'·';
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
 const sidebar=card(h('h1',{},archive?'Archives':'Messages'),search,row(unread,button(archive?'Actives':'Archivées',async()=>{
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
     const btn=button([h('span',{class:'mail-avatar','aria-hidden':'true'},initials(t)),h('span',{class:'mail-copy'},
       h('strong',{},name(t)),h('span',{class:'muted',dir:'auto'},draft?.body?'Brouillon · '+draft.body:t.last_message||'Nouvelle conversation')),
       t.unread>0?h('span',{class:'mail-count','aria-label':t.unread+' non lus'},String(t.unread)):null],
       async()=>{activeThread=t.id;await show('messages')},'thread '+(t.id===activeThread?'selected':''));
     if(t.id===activeThread)btn.setAttribute('aria-current','true');
     return btn;
   }):[empty(q||unreadOnly?'Aucun échange correspondant.':archive?'Aucune conversation archivée.':'Contacte un membre depuis l’annuaire ou une annonce.')]));
 }
 search.addEventListener('input',renderThreads);renderThreads();
 let panel=card(h('h2',{},'Tes échanges privés'),p('Choisis une conversation ou écris à un auteur depuis le Cercle.'),button('Explorer le fil',()=>show('market'),'primary')),
     refreshBusy=false,sendBusy=false,refreshMessages=async()=>{};
 async function refresh(force=false){
   if(refreshBusy||sendBusy||!valid()||(!force&&document.hidden))return;
   refreshBusy=true;
   try{
    const currentAccess=await store.access();if(!valid())return;
    if(!currentAccess.member){chatDrafts.clear();localPosts.clear();chatContext=null;access=currentAccess;profile=null;activeThread=null;invitation();return}
    const list=await store.threads(archive);if(!valid())return;
    threads=pageCount===1?list:combine(list,threads);
    if(pageCount===1)hasMore=list.length===50;
    renderThreads();
    if(selected)await refreshMessages();
   }catch(e){if(force&&valid())message('Actualisation indisponible.')}
   finally{refreshBusy=false}
 }
 const reload=()=>selected?iconButton('refresh','Actualiser',()=>refresh(true),'mail-reload'):glyph('refresh','Actualiser',()=>refresh(true),'mail-reload');
 if(!selected)sidebar.append(reload());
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
    if(!end||rect.height===0||end.bottom>Math.min(innerHeight,nav.getBoundingClientRect().top)+1||end.bottom<document.querySelector('header').getBoundingClientRect().bottom)return;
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
    const replies=context.book?[['Disponibilité','Salam, cet ouvrage est-il encore disponible ?'],['Édition','De quelle édition s’agit-il ?'],['Livraison','Quelles sont les possibilités de livraison ?']]:[['Source','Salam, pourrais-tu préciser la référence de ce passage ?'],['Remercier','Merci pour ce partage.']];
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
  const find=iconButton('lens','Rechercher',()=>{tools.open=false;finder.hidden=!finder.hidden;if(!finder.hidden)searchForm.elements.query.focus()},'mail-find');
  const finder=h('div',{class:'mail-find-panel',hidden:true},searchForm,searchOut);
  const tools=h('details',{class:'mail-tools'},h('summary',{'aria-label':'Options'},iconLine('more')),row(
    button(archive?'Désarchiver':'Archiver',async()=>{await store.setThreadPrefs(selected.id,{archived:!archive});activeThread=null;await show('messages')}),
    button(blockedSet.has(other(selected))?'Débloquer':'Bloquer',async()=>{
      const id=other(selected);
      if(blockedSet.has(id)){await store.unblock(id);message('Compte débloqué.')}
      else if(confirm('Bloquer les nouveaux messages de ce compte ?')){await store.block(id);chatDrafts.delete(selected.id);message('Compte bloqué.')}
      await show('messages');
    },'danger')),status,p('Échange privé sans chiffrement de bout en bout. Les brouillons restent en mémoire jusqu’à la déconnexion ou la fermeture de la page.','muted'));
  tools.addEventListener('toggle',()=>{if(tools.open)finder.hidden=true});
  panel=card(h('div',{class:'mail-head'},iconButton('back','Discussions',()=>{activeThread=null;return show('messages')},'mail-back'),
    mono(name(selected)),h('h2',{},name(selected)),reload(),find,tools),
    h('div',{class:'mail-bar'},finder),olderButton,chat,latestButton,compose);
  panel.classList.add('mail-panel');
  await refreshMessages();
 }
 wrap.append(h('div',{class:'conversation'},sidebar,panel));
 if(valid())chatPoll=setInterval(()=>{if(wrap.isConnected)void refresh()},8000);
 return wrap;
}

/* Private studio. User action is required at both preview and submission.
   The Android Circle WebView deliberately has no file or local collection access. */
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
     if(!confirm('Remplacer « '+w.title+' » par ce fichier ? '+x.versions+' version(s), '+x.passages+' passage(s).'))return;
     await api.wirds('save',{id:w.id,voie:x.voie,title:x.title,summary:x.summary,position:x.position||w.position,published:w.published,pack:x.pack});
     message('Wird remplacé.');await load();
    }),
    button(w.published?'Repasser en brouillon':'Publier',async()=>{await api.wirds('publish',{id:w.id,published:!w.published});message(w.published?'Wird retiré du catalogue.':'Wird publié.');await load()}),
    button('Supprimer',async()=>{if(!confirm('Supprimer définitivement « '+w.title+' » du catalogue ? Les lecteurs le gardent jusqu’à leur prochaine mise à jour.'))return;await api.wirds('remove',{id:w.id});message('Wird supprimé.');await load()},'danger'))))]):[empty('Aucun wird publié pour l’instant.')]));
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
const ticket=seq;
  const mfa=card(h('h2',{},'Protéger l’administration'),
   p('Ton compte est connecté. Tu peux lire, publier et discuter sans code supplémentaire. La validation des tarifs et la modération demandent un code à six chiffres.'),
   row(button('Retour au fil',()=>show('market'),'primary')));
  const factors=await api.mfaFactors(),active=factors.filter(f=>f.status==='verified'),old=factors.filter(f=>f.status==='unverified');
  const verify=id=>{
   const code=field('code','Code temporaire à 6 chiffres',{maxlength:6});
   const input=code.querySelector('input');input.inputMode='numeric';input.autocomplete='one-time-code';
   return form([code],'Ouvrir l’administration',async(d,f)=>{
    if(!/^\d{6}$/.test(d.code))throw Error('Saisis les six chiffres affichés pour TURÂTH dans ton authentificateur.');
    try{
     access=await api.verifyTotp(id,d.code);
     if(seq===ticket)await show('admin');
    }catch(error){f.reset();throw Error(authError(error))}
   });
  };
  if(active.length){
   mfa.append(h('h3',{},'Ouvre ton application d’authentification'),p('Trouve le compte TURÂTH puis recopie le code en cours de validité. Ce code ne vient pas par e-mail.'));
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
 wrap.append(wirdPanel(),editorialPanel(),intakePanel());
 const inviteOut=h('div',{}),inviteList=h('div',{class:'stack'}),memberList=h('div',{class:'stack'}),auditList=h('div',{class:'stack'});
 const date=x=>x?new Date(x).toLocaleString('fr-FR'):'—';
 async function loadInvites(){const rows=await api.adminInvites();inviteList.replaceChildren(...(rows.length?rows.map(i=>card(tag(i.claimed_at?'Utilisée':i.revoked_at?'Révoquée':new Date(i.expires_at)<new Date()?'Expirée':'Disponible'),p('Expire : '+date(i.expires_at),'muted'),!i.claimed_at&&!i.revoked_at&&new Date(i.expires_at)>new Date()?button('Révoquer',async()=>{if(confirm('Révoquer cette invitation ?')){await api.revokeInvite(i.id);await loadInvites();await loadAudit();}},'danger'):null)):[empty('Aucune invitation créée.')]));}
 async function loadMembers(query=''){const rows=await api.adminMembers(query);memberList.replaceChildren(...(rows.length?rows.map(m=>card(h('h3',{},m.display_name||'Compte sans profil'),tag(m.revoked_at?'Suspendu':'Actif'),p(m.user_id,'muted'),p('Membre depuis '+date(m.joined_at),'muted'),button(m.revoked_at?'Rétablir':'Suspendre',async()=>{if(!confirm('Confirmer la modification des accès ?'))return;if(!await api.setMemberRevoked(m.user_id,!m.revoked_at))throw new Error('Membre introuvable.');await loadMembers(query);await loadAudit();},m.revoked_at?'':'danger'))):[empty('Aucun membre correspondant.')]));}
 async function loadAudit(){const rows=await api.adminAudit();auditList.replaceChildren(...(rows.length?rows.map(a=>card(h('strong',{},a.action),p(date(a.created_at),'muted'),p('Entité : '+a.entity_id,'muted'))):[empty('Aucune opération enregistrée.')]));}
 wrap.append(card(h('h2',{},'Invitations'),p('Code valable 7 jours, utilisable une seule fois.'),button('Créer une invitation',async()=>{const code=await api.createInvite();inviteOut.replaceChildren(h('pre',{},code),p('Transmets ce code en privé. Il ne sera plus affiché après fermeture de cet écran.','muted'),button('Copier',async()=>{await navigator.clipboard.writeText(code);message('Code copié.');}));await loadInvites();await loadAudit();},'primary'),inviteOut,inviteList),card(h('h2',{},'Accès des membres'),form([field('query','Nom ou identifiant',{required:false,maxlength:100})],'Rechercher',async d=>loadMembers(d.query)),memberList),card(h('h2',{},'Journal administratif'),button('Actualiser',loadAudit),auditList));
 await Promise.all([loadInvites(),loadMembers(),loadAudit()]);
}
 const queues=[...(access.can_review?[['scholars','Demandes de certification','user_id',['approved','rejected','revoked']],['listings','Annonces soumises','id',['approved','rejected','revoked']]]:[]),...(access.can_moderate?[['reports','Signalements','id',['in_review','resolved','dismissed']]]:[])];
 for(const [kind,title,key,states] of queues){const rows=await api.staffQueue(kind);wrap.append(h('h2',{},title),...(rows.length?rows.map(item=>card(h('h3',{},item.title||item.specialties||item.target_type),p(item.description||item.evidence||item.reason),p(item[key],'muted'),kind==='reports'&&item.target_type==='message'?button('Consulter uniquement le message signalé',async()=>{const rows=await api.reportEvidence(item.id);const box=card(h('h3',{},'Pièce signalée'),...rows.map(r=>h('div',{},h('p',{dir:'auto'},r.body),p(r.reference,'muted'),p(new Date(r.sent_at).toLocaleString('fr-FR'),'muted'))));main.append(box);box.scrollIntoView({block:'nearest'});}):null,form([field('status','Décision',{options:Object.fromEntries(states.map(s=>[s,statuses[s]||s]))}),field('reason','Justification',{type:'textarea',maxlength:2000})],'Enregistrer la décision',async d=>{await api.review(kind,item[key],d.status,d.reason);message('Décision enregistrée.');await show('admin');}))):[empty('Aucun élément.')]));}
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
 let origin;
 item.addEventListener('touchstart',e=>{origin=e.touches.length===1?e.touches[0]:null},{passive:true});
 item.addEventListener('touchend',e=>{
   const end=e.changedTouches[0];if(!origin||!end||files.length<2||item.querySelector('video'))return;
   const dx=end.clientX-origin.clientX,dy=end.clientY-origin.clientY;origin=null;
   if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){at=(at+(dx<0?1:-1)+files.length)%files.length;paint()}
 },{passive:true});
 gallery.append(item,controls);if(files.length)paint();return gallery;
}
function iconLine(name){
 const d={user:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21C4 11 20 11 20 21',shield:'M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9',book:'M12 6Q6 2 2 5V20Q6 17 12 20Q18 17 22 20V5Q18 2 12 6V20',talk:'M4 4H20Q22 4 22 6V16Q22 18 20 18H9L3 22V6Q3 4 4 4M8 9H17M8 13H14',mark:'M6 3H18V22L12 17L6 22Z',pen:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',lens:'M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',list:'M3 5H21M3 12H15M3 19H18',share:'M12 16V3L7 8M12 3L17 8M5 11H3V21H21V11H19',clock:'M12 6V12L17 15M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12',check:'M4 12L9 17L20 6',heart:'M12 21L3 12C-2 4 7 0 12 6C17 0 26 4 21 12Z',star:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z'};
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 if(name==='more')svg.setAttribute('stroke-width',4);path.setAttribute('d',specialPaths[name]||d[name]||d.star);svg.append(path);return svg;
}
const glyph=(i,label,fn,cls='')=>button([iconLine(i),label],fn,'cb-btn '+cls);
async function market(){
 const visit=seq,uid=api.userId(),rpc=api.market,forum=api.forum;
 access=await api.access();
 const admin=access.can_review,root=h('div',{class:'mk cb'}),bar=h('div',{class:'cb-tabs'}),panel=h('div',{class:'cb-panel'}),side=h('aside',{class:'cb-aside'});
 const topics=['Coran','Soufisme','Mouridiyya','Tijaniyya','Qadiriyya','Al-Ghazali','Ibn Arabi','Histoire','Langues','Manuscrits','Autre'];
 const tabs={feed:'Récents',following:'Abonnements',questions:'Questions'};
 let mode='feed',author='',query='',ticket=0,sort='recent',onlyAvailable=false,topic='',rules=await forum('rules'),observer;
 const current=id=>seq===visit&&ticket===id;
 const costOf=n=>n+Math.round(n*rules.basis_points/10000);
 const immediate=n=>rules.policy==='instant'||(!n&&rules.policy==='notes');
 
 const feedTools=h('div',{class:'cb-post-update'}),updated=h('span',{'aria-live':'polite'});
 let baseline=null,busy=false,focused=null;
 const snapshot=rows=>JSON.stringify(rows.map(x=>[x.id,x.last_reply,x.answers,x.stock,x.state]));
 const refreshFeed=async()=>{
   if(!current(ticket)||mode==='new')return;
   if([...panel.querySelectorAll('textarea,input[name=citation],input[name=reason]')].some(el=>el.value.trim())
     &&!confirm('Actualiser le fil effacera la réponse ou le signalement en cours. Continuer ?'))return;
   await load(mode,author,query,{sort,topic,onlyAvailable,post:focused});
 };
 const updateButton=button('Actualiser le fil',refreshFeed);
 const tick=()=>{updated.textContent='Fil à jour à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})};
 feedTools.append(updated,updateButton);
 async function peekFeed(){
   if(document.hidden||busy||!root.isConnected||!current(ticket)||!baseline||!feedTools.isConnected)return;
   const epoch=ticket;busy=true;
   try{
    const rows=await forum('feed',{mode,author:author||null,query,topic,offset:0,sort,available:onlyAvailable});
    if(!current(epoch))return;
    if(snapshot(rows)!==baseline){
     if(baseline==='[]'&&mode==='feed'&&!query&&!topic&&!rules.pending&&!panel.querySelector('details[open]')&&!panel.querySelector('input[name=query]')?.value){
       await load('feed');return;
     }
     updated.textContent='Du nouveau dans le fil';
     updateButton.classList.add('primary');updateButton.textContent='Voir les nouveautés';
    }else tick();
   }catch{if(current(epoch))updated.textContent='Actualisation en attente.'}
   finally{busy=false}
 }
 const title=h('h1',{class:'sr-only'},'Le Cercle'),privateArea=h('div',{class:'cb-private'});
 const labels={orders:'Réservations',mine:'Mes publications',saved:'Enregistrés',unanswered:'Sans réponse',activity:'Réponses reçues',review:'À valider',flags:'Signalements',author:'Du même auteur',ledger:'Marges et règles',one:'Discussion',notes:'Partages',new:'Publier'};
 const strip=h('div',{class:'applied'});
const selectedBooks=new Set();
 const counter=button('',compare,'compare-open');
 function updateCompare(){
   counter.hidden=selectedBooks.size<1||mode!=='books';
   counter.textContent='Comparer ('+selectedBooks.size+')';
   for(const b of panel.querySelectorAll('.compare-one')){
     const selected=selectedBooks.has(b.dataset.book);
     b.setAttribute('aria-pressed',String(selected));b.replaceChildren(iconLine(selected?'check':'add'),selected?'Sélectionné':'Comparer');
   }
 }
 function picker(x){
  const btn=button([iconLine(selectedBooks.has(x.id)?'check':'add'),selectedBooks.has(x.id)?'Sélectionné':'Comparer'],()=>{
   if(selectedBooks.has(x.id))selectedBooks.delete(x.id);
   else if(selectedBooks.size>=3){message('Compare jusqu’à trois livres à la fois.');return}
   else selectedBooks.add(x.id);
   updateCompare();
  },'compare-one');
  btn.dataset.book=x.id;btn.setAttribute('aria-pressed',String(selectedBooks.has(x.id)));return btn;
 }
 async function compare(){
  if(!selectedBooks.size)return;
  const key=ticket;
  const data=await Promise.all([...selectedBooks].map(async id=>(await forum('feed',{mode:'one',id}))[0]));
  if(!current(key))return;
  const list=h('div',{class:'compare-list'});
  const render=()=>{
   const entries=data.filter(x=>x&&x.net&&selectedBooks.has(x.id)).sort((a,b)=>a.total-b.total);
   list.replaceChildren(...entries.map((x,i)=>{
    const info=h('div',{class:'compare-entry'},
     h('div',{},h('strong',{},fcfa(x.total)),i&&x.total!==entries[0].total?tag('+'+fcfa(x.total-entries[0].total)):null,iconButton('close','Retirer de la comparaison',()=>{selectedBooks.delete(x.id);render();updateCompare()})),
     h('h3',{dir:'auto'},x.title),p(x.display_name+' · '+(x.stock?x.stock+' en stock':'Épuisé')),
     x.locality?p(x.locality):null,p(fcfa(x.margin)+' de marge incluse','muted'),
     button('Ouvrir la fiche',()=>sheet('Détails du livre',publication(x,key,true),'book-sheet cb mk'),'primary'));
    return info;
   }));
   if(entries.length<selectedBooks.size)list.append(p('Une offre n’est plus disponible.'));
   if(entries.length<2)list.append(p('Sélectionne deux ou trois livres dans la grille pour comparer leurs prix et leurs conditions.'));
   list.append(button('Vider la comparaison',()=>{selectedBooks.clear();updateCompare();closeSheets()}));
  };
  render();sheet('Comparer les livres',list);
 }

 root.append(title,bar,strip,counter,privateArea,h('div',{class:'cb-layout'},panel,side));
 let grid=true;
 function tabsView(){
  root.dataset.view=mode;paintNav(mode);updateCompare();
  const items=[];
  if(mode==='books'){
    const view=iconButton(grid?'list':'grid',grid?'Vue en liste':'Vue en grille',()=>{grid=!grid;return refreshFeed()});
    items.push(h('h2',{},'Librairie'),view);
  }else if(labels[mode]){
    items.push(iconButton('back','Retour au fil',()=>load('feed')),h('h2',{},labels[mode]));
  }else{
    for(const [k,v] of Object.entries(tabs)){
     const b=button(v,k===mode?refreshFeed:()=>load(k),k===mode?'selected':'');if(mode===k)b.setAttribute('aria-current','page');items.push(b);
    }
  }
  if(!['orders','new','ledger','one','review','flags'].includes(mode))items.push(iconButton('tune','Filtrer',()=>sheet('Rechercher et filtrer',filters(),'filter-dialog')));
  bar.replaceChildren(...items);strip.replaceChildren();
  if(!['new','one'].includes(mode)&&(query||topic||onlyAvailable||sort!=='recent')){
   const desc=[query?'« '+query+' »':'',topic,onlyAvailable?'En stock':'',sort==='price'?'Prix croissant':sort==='popular'?'Populaires':''].filter(Boolean).join(' · ');
   strip.append(p(desc),(query||topic)&&Object.hasOwn(alertModes,mode)&&!author?button([iconLine('bell'),'Créer une alerte'],()=>addAlert(mode,query,topic),'alert-add'):null,iconButton('close','Tout effacer',()=>load(mode,author)));
  }
  const menu=(key,label,icon,n)=>glyph(icon,[h('span',{},label),n?tag(n):null],()=>load(key),key===mode?'selected':'');
  const accountLinks=()=>[menu('mine','Mes publications','pen',rules.pending||rules.mine),menu('activity','Réponses reçues','talk'),menu('saved','Enregistrés','mark',rules.saved),menu('orders','Réservations','book'),menu('unanswered','Sans réponse','clock')];
  const adminItems=()=>admin?[menu('review','À valider','check'),menu('flags','Signalements','list'),menu('ledger','Marges et règles','star')]:[];
  side.replaceChildren(h('section',{class:'cb-shelf'},h('h3',{},profile?.display_name||'Mon espace'),...accountLinks(),...adminItems()),
    h('section',{class:'cb-shelf cb-topics'},h('h3',{},'Explorer par thème'),...topics.slice(0,-1).map(t=>button(t,()=>load('feed','','',{topic:t}),topic===t?'selected':''))));
 }

 function profileGate(){
   return card(h('h2',{},'Donner un nom à ta publication'),p('Enregistre un nom et coche la visibilité du profil. Les lecteurs pourront te répondre dans le Cercle.'),button('Régler mon profil',()=>show('profile'),'primary'));
 }
 function compose(kind){
  mode='new';++ticket;observer?.disconnect();privateArea.replaceChildren();tabsView();panel.replaceChildren();window.scrollTo(0,0);
  if(!profile?.directory_visible){panel.append(profileGate());return}
  const book=kind==='book',question=kind==='question';
  const heading=question?'Poser une question':book?'Vendre un livre':'Partager un texte ou un média';
  const titleField=field('title',question?'Ta question':book?'Titre du livre':'Titre',{maxlength:140}),body=field('body',question?'Contexte de ta question':'Description ou extrait',{type:'textarea',maxlength:3000});
  titleField.querySelector('input').minLength=2;titleField.querySelector('input').placeholder=question?'Quel passage aimerais-tu éclaircir ?':book?'Titre et auteur':'Donne un titre à ton partage';
  const theme=field('topic','Thème',{required:false,options:Object.fromEntries(['',...topics].map(t=>[t,t||'Sans thème']))});
  const preview=h('div'),net=field('net','Montant vendeur (FCFA)',{type:'number'}),stock=field('stock','Exemplaires',{type:'number',value:1}),quote=h('div',{class:'mk-price','aria-live':'polite'});
  for(const [el,max] of [[net,100000000],[stock,1000]]){const x=el.querySelector('input');x.min=1;x.max=max;x.step=1;}
  const quoteNow=()=>{
    const n=Number(net.querySelector('input').value);
    quote.replaceChildren(p(!immediate(1)?'Le prix sera proposé après examen. Tu le confirmeras avant la mise en vente.':'Marge TURÂTH de '+rules.basis_points/100+' % incluse dans le prix lecteur.'));
    if(n>0&&n<=100000000&&immediate(1))quote.append(h('strong',{},fcfa(costOf(n))+' pour le lecteur'),p(fcfa(n)+' pour toi · '+fcfa(costOf(n)-n)+' de marge'));
  };
  net.oninput=quoteNow;quoteNow();
  const upload=h('input',{type:'file',multiple:true,accept:'image/jpeg,image/png,image/webp,video/mp4,video/webm'});
let media=[],reading=false,version=0,invalid=false;
 const cacheKey=uid+'-'+kind,previous=localPosts.get(cacheKey);
 const note=p('Brouillon privé tant que cette page reste ouverte.','draft-note');
 const warning=h('div',{role:'alert'});
 const galleryPreview=h('div',{class:'media-order'});
 function keep(){
  if(!current(draftTicket))return;
  const values=Object.fromEntries(new FormData(editor));
  delete values.rights;
  const dirty=media.length||values.title||values.body||values.topic||values.net||values.locality||(values.stock&&values.stock!=='1');
  if(!dirty){localPosts.delete(cacheKey);note.textContent='Brouillon privé tant que cette page reste ouverte.';return}
  localPosts.set(cacheKey,{values,media:media.slice()});
  note.textContent='Brouillon gardé jusqu’à la fermeture de cette page ou la déconnexion.';
 }
 function updatePhotos(){
  warning.replaceChildren();invalid=false;
  galleryPreview.replaceChildren(...media.map((url,i)=>{
   const remove=iconButton('close','Supprimer la pièce '+(i+1),()=>{if(reading)return;media.splice(i,1);updatePhotos()});
   const feature=button(i?'Mettre en premier':'En tête',()=>{if(reading)return;media.unshift(...media.splice(i,1));updatePhotos()},'make-first');
   feature.disabled=i===0;
   return h('div',{class:'media-item'},url.startsWith('data:image')?h('img',{src:url,alt:'Pièce '+(i+1)}):h('video',{src:url,muted:true,playsinline:true,preload:'metadata'}),remove,feature);
  }));
  upload.disabled=media.length>=4;
  keep();
 }
 upload.onchange=async()=>{
    const batch=++version,files=Array.from(upload.files);
    if(!files.length)return;
    const ready=media.slice();
    reading=true;invalid=false;warning.replaceChildren(p('Préparation…'));upload.disabled=true;
    try{
     if(files.length+ready.length>4)throw Error('Quatre pièces maximum. Retire une pièce pour en ajouter une autre.');
     for(const f of files)ready.push(await marketFile(f));
     if(JSON.stringify(ready).length>3750000)throw Error('Réduis les pièces à 2,7 Mo au total.');
     if(version!==batch||!current(draftTicket))return;
     media=ready;updatePhotos();
    }catch(e){if(version===batch){invalid=true;warning.replaceChildren(p(e.message,'inline-error'),button('Continuer sans cet ajout',()=>{invalid=false;warning.replaceChildren()}))}}
    finally{if(version===batch){reading=false;upload.value='';upload.disabled=media.length>=4}}
 };
 preview.append(warning,galleryPreview);
 const tools=h('div',{class:'draft-tools'},button('Aperçu',()=>{
   if(reading||invalid)throw Error('Termine la préparation de tes pièces.');
   const v=Object.fromEntries(new FormData(editor));
   const price=Number(v.net||0);
   const previewTitle=v.title.trim()||'Ton titre';
   const sample=h('section',{class:'post-sample'},h('div',{class:'my-id'},mono(profile.display_name),h('strong',{},profile.display_name)),
     media.length?marketGallery(media,previewTitle):book?jacket({title:previewTitle}):null,
     v.topic?tag(v.topic):null,h('h2',{dir:'auto'},previewTitle),
     price>0?h('strong',{class:'buyer-price'},fcfa(immediate(price)?costOf(price):price)+(immediate(price)?'':' proposés')):null,
     v.locality?p(v.locality):null,h('p',{dir:'auto',class:'mk-body'},v.body||'Ajoute ton texte pour le relire ici.'));
   sheet('Aperçu privé',sample,'preview-dialog cb');
  }),button('Effacer',()=>sheet('Effacer ce brouillon ?',[
    p('Le texte et tous les médias préparés pour cette publication seront retirés de la page.'),
    button('Supprimer ce brouillon',()=>{closeSheets();localPosts.delete(cacheKey);compose(kind)},'danger')
  ])));
 const draftTicket=ticket;

  const editor=form([titleField,theme,body,book?[field('locality','Ville ou modalités de remise',{required:false,maxlength:100}),row(net,stock),quote]:null,
    h('label',{},'Couverture, photo, page ou courte vidéo',upload),p('4 pièces maximum · 2,7 Mo au total après compression. Vérifie les informations visibles dans tes médias.','muted'),preview,
    tools,
    check('rights','J’ai le droit de diffuser ces contenus auprès des membres du Cercle.'),
    p(immediate(book?1:0)?'Visible tout de suite par les membres. Tu pourras retirer cette publication.':'Cette publication sera soumise à une validation.','muted')],
    immediate(book?1:0)?'Publier maintenant':'Envoyer en relecture',async d=>{
      if(!d.rights)throw Error('Confirme les droits de diffusion.');
      if(reading||invalid)throw Error('Vérifie les pièces ou retire-les avant de publier.');
      if(Array.from(d.title.trim()).length<2||Array.from(d.body.trim()).length<2)throw Error('Le titre et le texte nécessitent chacun deux caractères au moins.');
      const price=book?Number(d.net):0;
      if(!current(draftTicket))return;
      const result=await forum('post',{kind,topic:d.topic,title:d.title,body:d.body,locality:d.locality||'',rights:true,net:price,total:costOf(price),stock:book?Number(d.stock):0,media});
      if(seq===visit){localPosts.delete(cacheKey);if(!current(draftTicket))return;message(result.state==='published'?'Ta publication est en ligne.':'En attente de validation.');await load(result.state==='published'?'feed':'mine')}
    });
  const editorBox=card(h('h2',{},heading),note,editor);
  if(previous){
   for(const [k,v] of Object.entries(previous.values))if(editor.elements.namedItem(k))editor.elements.namedItem(k).value=v;
   media=previous.media.slice();updatePhotos();quoteNow();
  }
  editor.addEventListener('input',keep);
  editorBox.classList.add('creator');panel.append(editorBox);
 }
 function promptInside(slot,title,info,confirm,fn){
  slot.replaceChildren(card(h('strong',{},title),p(info),row(button(confirm,fn,'primary'),button('Retour',()=>slot.replaceChildren()))));
  slot.scrollIntoView({block:'nearest'});
 }
function discussion(x,id){
   const thread=h('section',{class:'cb-thread'}),replyList=h('div'),later=row(),toggle=glyph('talk','',toggleThread);
   let epoch=0;
   const label=()=>toggle.replaceChildren(iconLine('talk'),(x.answers||0)+' réponse'+(x.answers>1?'s':''));
   label();thread.hidden=true;
   async function toggleThread(){
     thread.hidden=!thread.hidden;toggle.setAttribute('aria-expanded',String(!thread.hidden));
     if(thread.hidden){epoch++;return}
     if(!thread.firstChild){
       const box=h('div',{class:'cb-response'});
       if(profile?.directory_visible){
        const body=field('body',x.question?'Ta réponse':'Ton commentaire',{type:'textarea',maxlength:3000});
        body.querySelector('textarea').rows=3;
        box.append(form([body,field('citation','Ouvrage, page ou source (facultatif)',{required:false,maxlength:360})],'Publier la réponse',async(d,f)=>{
          if(Array.from(d.body.trim()).length<2)throw Error('Ajoute quelques mots.');
          await forum('answer',{id:x.id,body:d.body,citation:d.citation});f.reset();x.answers=(x.answers||0)+1;label();
          message('Réponse publiée.');await refresh();
        }));
       }else box.append(profileGate());
       thread.append(replyList,later,box);
     }
     await refresh();
   }
   async function refresh(offset=0){
    const stamp=++epoch;
    const rows=await forum('answers',{id:x.id,offset});if(stamp!==epoch||!current(id))return;
    if(!offset)replyList.replaceChildren();
    for(const a of rows){
      const own=a.author===uid,postOwner=x.author===uid,slot=h('div'),tools=row();
      const act=async(k,extra={})=>{
       await forum(k,{id:x.id,answer:a.id,...extra});
       if(k==='remove'){x.answers=Math.max(0,x.answers-1);label()}
       if(k==='report'){slot.replaceChildren(p('Signalement transmis.'));return}
       await refresh();
      };
      if(own)tools.append(button('Retirer',()=>promptInside(slot,'Retirer ma réponse','Elle disparaîtra du fil.','Retirer la réponse',()=>act('remove'))));
      else{
       tools.append(button((a.voted?'✓ Utile':'Utile')+' · '+a.votes,()=>act('vote',{on:!a.voted})),button('Écrire',()=>startChat(a.author,x)),
         button('Signaler',()=>slot.replaceChildren(form([field('reason','Motif',{maxlength:300})],'Transmettre',d=>{if(d.reason.trim().length<2)throw Error('Précise le motif en deux caractères au moins.');return act('report',d)}),button('Annuler',()=>slot.replaceChildren()))));
       if(postOwner&&x.question)tools.append(button(a.chosen?'Annuler le choix':'Retenir cette réponse',()=>act('choose',{on:!a.chosen})));
      }
      replyList.append(h('article',{class:'cb-answer'},row(h('strong',{},a.display_name),a.scholar?tag('Vérifié'):null,a.chosen?tag('Réponse retenue'):null),
       h('p',{class:'mk-body',dir:'auto'},a.body),a.citation?h('blockquote',{dir:'auto'},a.citation):null,tools,slot));
    }
    later.replaceChildren();
    if(rows.length===20)later.append(button('Plus de réponses',()=>refresh(offset+20)));
    if(!rows.length&&!offset)later.append(p('Ouvre la discussion avec la première réponse.','muted'));
   }
   return {thread,toggle};
 }
 function jacket(x){
  const stamp=document.querySelector('.seal svg')?.cloneNode(true);
  const tone=(x.title.codePointAt(0)+x.title.length+(x.topic||'').length)%4;
  const words=x.title.trim().split(/\s+/).slice(0,4).join(' ').replace(/(?:\s+(?:la|le|l’|de|du|un|une|les|des|et|à))+$/i,'');
  return h('div',{class:'jacket-stage','aria-label':'Illustration typographique, couverture non fournie',role:'img'},
    h('div',{class:'jacket cover'+tone,'aria-hidden':'true'},stamp,h('b',{dir:'auto'},(words||x.title).slice(0,49)),h('i',{})));
 }
 function picture(x,id,small=false){
   if(!x.media)return x.net?jacket(x):null;
   const gallery=h('div',{class:'cb-visual cb-loading'});
   const fetchPhoto=async()=>{
    if(!current(id)||gallery.dataset.loading)return;
    gallery.dataset.loading='1';
    try{
     const files=await rpc('media',{id:x.id});
     if(!current(id))return;
     if(!files.length)throw Error('Pièces indisponibles.');
     const preview=files[0];
     if(small&&/^data:image\/(jpeg|png|webp);base64,/.test(preview)){
       const img=h('img',{src:preview,alt:'',decoding:'async'});
       img.onerror=()=>gallery.replaceChildren(jacket(x));
       gallery.replaceChildren(img);
     }else if(small)gallery.replaceChildren(jacket(x),h('span',{class:'video-pill'},'Vidéo'));
     else gallery.replaceChildren(marketGallery(files,x.title));
     gallery.classList.remove('cb-loading');
    }catch{delete gallery.dataset.loading;gallery.replaceChildren(small?jacket(x):button('Réessayer l’affichage',fetchPhoto))}
   };
   gallery.append(small?p('…'):button('Voir les médias ('+x.media+')',fetchPhoto));gallery.loadFiles=fetchPhoto;
   if(observer)observer.observe(gallery);else void fetchPhoto();
   return gallery;
 }
 function tile(x,id){
   const fav=iconButton('mark','Garder',async()=>{
    await rpc('save',{id:x.id,on:!x.saved});x.saved=!x.saved;paint();
   },'tile-save');
   const paint=()=>{fav.setAttribute('aria-pressed',String(!!x.saved));fav.setAttribute('aria-label',x.saved?'Retirer des enregistrements':'Garder')};
   paint();
   const open=button([picture(x,id,true),h('strong',{},fcfa(x.total)),h('b',{class:'limited',dir:'auto'},x.title),h('small',{},x.stock?(x.locality||x.display_name):'Indisponible')],()=>{
    const detail=sheet('Détails du livre',publication(x,id,true),'book-sheet cb mk');
    detail.addEventListener('close',paint,{once:true});
   },'tile-link');
   open.setAttribute('aria-label',x.title+' · '+fcfa(x.total));
   return h('article',{class:'tile'},open,fav,picker(x));
 }
 function openReading(x,id){
   const el=h('article',{class:'reading-surface',lang:'fr'},p(x.display_name+' · '+ago(x.created),'muted'),
    h('h2',{dir:'auto'},x.title),h('p',{dir:'auto',class:'reading-body'},x.body));
   if(x.media)el.append(picture(x,id));
   const control=h('div',{class:'type-tools'});
   let scale=1;
   const update=()=>{
    el.className='reading-surface size'+scale;
    less.disabled=scale===0;more.disabled=scale===3;
    readout.textContent=['100 %','120 %','140 %','160 %'][scale];
   };
   const less=button('A−',()=>{scale--;update()}),more=button('A+',()=>{scale++;update()});
   less.setAttribute('aria-label','Réduire le texte');more.setAttribute('aria-label','Agrandir le texte');
   const readout=h('span',{'aria-live':'polite'});control.append(less,readout,more);update();
   sheet('Lecture',[control,el],'reading-sheet');
 }
 function publication(x,id,expanded=false){
   const me=x.author===uid,mine=mode==='mine',live=x.state==='published',action=h('div',{class:'cb-prompt'}),book=!!x.net;
   const act=async(k,d={},dest=mode)=>{
    if(!current(id))return;
    await rpc(k,{id:x.id,...d});
    if(current(id))await load(dest,author,dest===mode?query:'',{sort,topic,onlyAvailable,post:focused});
   };
   const name=button(x.display_name,()=>load('author',x.author),'mk-name');
   const kind=x.scholar?'Savant vérifié':book?'Vendeur':x.question?'Question':'Partage';
   const by=h('div',{class:'cb-by'},mono(x.display_name),h('div',{class:'cb-bio'},name,
     p(kind+' · '+ago(x.created),'muted')));
   if(!me&&live&&profile){
    const follow=button('',async()=>{
     await forum('follow',{author:x.author,on:!x.followed});x.followed=!x.followed;
     if(mode==='following'&&!x.followed){await load(mode);return}
     for(const btn of main.querySelectorAll('.cb-follow'))if(btn.dataset.author===x.author)btn.reflect(x.followed);
    },'cb-follow');
    follow.dataset.author=x.author;
    follow.reflect=on=>{x.followed=on;follow.textContent=on?'Abonné':'Suivre';follow.setAttribute('aria-pressed',String(!!on))};
    follow.reflect(x.followed);by.append(follow);
   }
   const box=h('article',{class:'card mk-post'+(book?' cb-book':'')+(expanded?' reading':'')},by);
   if(book&&expanded&&live)box.append(sellerRating(x.author,x.display_name));
   const withdraw=()=>promptInside(action,'Retrait du fil','Les réservations en cours resteront dans ton historique.','Confirmer le retrait',()=>act('withdraw'));
   const chat=()=>startChat(x.author,x);
   const security=()=>sheet('Signaler cette publication',form([field('reason','Motif du signalement',{maxlength:300})],'Signaler au Cercle',async d=>{
     if(d.reason.trim().length<2)throw Error('Précise le motif en deux caractères au moins.');
     await act('report',d,'feed');message('Signalement transmis.');
   }));
   if(live)by.append(iconButton('more','Options de publication',()=>{
    const menu=sheet('Publication',[
     opt('user','Publications de '+x.display_name,()=>load('author',x.author)),
     !me?opt('talk',book?'Écrire au vendeur':'Écrire à l’auteur',chat):null,
     opt('book','Lecture agrandie',()=>openReading(x,id)),
     opt('copy','Copier le titre',async()=>{await navigator.clipboard.writeText(x.title);message('Titre copié.')}),
     !me?opt('shield','Signaler au Cercle',security):null,
     !me?opt('shield','Bloquer ce membre',()=>sheet('Bloquer ce membre',[p('Vos échanges seront interrompus.'),button('Confirmer le blocage',async()=>{await api.block(x.author);await load('feed')},'danger')])):null,
     me?button('Retirer ma publication',()=>{menu.close();withdraw()},'danger'):null
    ]);
   },'post-more'));
   if(!live||mine)box.append(tag(me&&x.state==='pending'&&immediate(x.net)?'Prêt à mettre en ligne':marketState[x.state]));
   const gallery=picture(x,id),heading=h('h2',{dir:'auto'},x.title),body=h('p',{dir:'auto',class:'mk-body'},x.body);
   const topicLink=x.topic?button(x.topic,()=>load('feed','','',{topic:x.topic}),'cb-topic'):null;
   if(book){
    const info=h('div',{class:'book-info'},topicLink||h('small',{},'Livre à vendre'));
    const price=h('strong',{class:'buyer-price'},fcfa(x.total));
    const stock=h('span',{class:x.stock?'is-stock':'sold'},x.stock?x.stock+' disponible'+(x.stock>1?'s':''):'Indisponible');
    const details=h('section',{class:'book-copy'},body,
     x.locality?p(x.locality):null,p(x.state==='pending'?'Prix vendeur proposé':fcfa(x.net)+' vendeur + '+fcfa(x.margin)+' de marge TURÂTH','muted'),
     !x.media?p('Illustration typographique · Couverture non fournie.','muted'):null);
    if(expanded){
     if(gallery)box.append(gallery);
     info.append(heading,price,stock);box.append(info);
    }else{
     const expand=button([heading,h('span',{},'Voir la fiche')],()=>{
      const open=details.hidden;details.hidden=!open;box.classList.toggle('open-copy',open);
      expand.setAttribute('aria-expanded',String(open));expand.lastChild.textContent=open?'Réduire':'Voir la fiche';
     },'book-expand');
     expand.setAttribute('aria-expanded','false');
     details.hidden=true;
     info.append(expand,price,stock);
     box.append(h('div',{class:'book-line'},gallery,info));
    }
    box.append(details);
    if(live&&!me){
     box.append(h('div',{class:'deal-row'},glyph('talk','Écrire au vendeur',chat,'primary'),
      x.stock?button('Réserver',()=>promptInside(action,'Demander un exemplaire',fcfa(x.total)+' au total. Aucun paiement en ligne. Organise la remise dans la messagerie.','Confirmer la demande',()=>act('reserve',{total:x.total},'orders'))):null));
    }
   }else{
    const text=h('div',{class:'cb-text'},heading,body);
    if(x.body.length>170||x.body.split('\n').length>4){
     let full=false;
     body.classList.add('limited');
     const expand=button('Lire la suite',()=>{full=!full;body.classList.toggle('limited',!full);expand.textContent=full?'Réduire':'Lire la suite';expand.setAttribute('aria-expanded',String(full))},'cb-link');
     text.append(expand,button('Lecture agrandie',()=>openReading(x,id),'cb-link magnify'));
    }
    box.append(text);
    if(topicLink||x.accepted)box.append(row(topicLink,x.accepted?tag('Réponse retenue'):null));
    if(gallery)box.append(gallery);
   }
   if(x.comment)box.append(p(x.comment,'muted'));
   if(live){
    const like=button('',async()=>{await rpc('like',{id:x.id,on:!x.liked});x.likes+=x.liked?-1:1;x.liked=!x.liked;paint()});
    const save=button('',async()=>{await rpc('save',{id:x.id,on:!x.saved});x.saved=!x.saved;paint();if(mode==='saved'&&!x.saved){box.remove();if(!panel.querySelector('article'))await load('saved')}});
    const paint=()=>{
     like.replaceChildren(iconLine('heart'),(x.liked?'Aimé · ':'J’aime · ')+x.likes);
     save.replaceChildren(iconLine('mark'));save.setAttribute('aria-label',x.saved?'Retirer des enregistrements':'Garder');save.title=save.getAttribute('aria-label');
     for(const [el,on] of [[like,x.liked],[save,x.saved]])el.setAttribute('aria-pressed',String(!!on));
    };
    paint();
    const d=discussion(x,id);
    const actions=h('div',{class:'cb-actions'},like,d.toggle,x.question&&live&&access?.member?iconButton('network','Demander une réponse',()=>askSheet(x),'ask-answer'):null,!book&&!me?iconButton('send','Écrire à l’auteur',chat):null,save);
    box.append(actions,d.thread);
   }

  if(me&&x.state==='pending'){
    if(!profile?.directory_visible)box.append(profileGate());
    else if(immediate(x.net)){
      const total=costOf(x.net);
      box.append(h('div',{class:'cb-release'},p(x.net?'Prix final de '+fcfa(total)+' dont '+fcfa(total-x.net)+' de marge.':'Vérifie ton texte et tes médias avant de publier.'),
       button('Mettre en ligne',()=>promptInside(action,'Publier dans le Cercle',x.net?'Confirme le prix lecteur de '+fcfa(total)+'.':'Les membres verront ton texte et ses médias.','Confirmer la publication',async()=>{
        await forum('release',{id:x.id,total});if(current(id)){message('Ta publication est en ligne.');await load('feed')}
       }),'primary')));
    }else box.append(p('En attente d’un autre responsable. Tu retrouveras la décision ici.'));
  }
  if(me&&x.state==='offer')box.append(button('Publier à '+fcfa(x.total),()=>act('publish',{total:x.total}),'primary'));
  if(me&&(!live||mine)&&!['withdrawn','rejected'].includes(x.state))box.append(button('Retirer ma publication',withdraw,'danger'));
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
   if(buyer&&x.state==='completed')actions.append(button('Donner un avis',()=>reviewSheet(x.id,x.display_name)));
   return card(row(tag(buyer?'Achat':'Vente'),tag(marketState[x.state])),h('h2',{},x.title),p(x.display_name+' · '+new Date(x.changed).toLocaleDateString('fr-FR')),p(fcfa(x.net+x.margin)+' dont '+fcfa(x.margin)+' de marge'),actions,prompt);
 }
function filters(){
   const q=field('query','Rechercher',{required:false,value:query,maxlength:100}),which=field('topic','Thème',{required:false,options:Object.fromEntries(['',...topics].map(t=>[t,t||'Tous les thèmes'])),value:topic});
   q.querySelector('input').placeholder='Titre, auteur, ville, thème…';
   const order=field('sort','Classer par',{options:{recent:'Plus récents',popular:'Plus discutés',...(mode==='books'?{price:'Prix croissant'}:{})},value:sort});
   return h('div',{},form([q,which,order,mode==='books'?check('available','En stock',onlyAvailable):null],'Afficher les résultats',d=>load(mode,author,d.query,{sort:d.sort,topic:d.topic,onlyAvailable:!!d.available})),
     opt('refresh','Actualiser le fil',refreshFeed),opt('close','Tout effacer',()=>load(mode,author)),opt('pen','Partages',()=>load('notes')),opt('talk','Sans réponse',()=>load('unanswered')));
 }
 async function load(next,owner='',search='',opts={}){
  if(visit!==seq)return;
  closeSheets();focused=opts.post||null;privateArea.replaceChildren();baseline=null;updateButton.classList.remove('primary');updateButton.textContent='Actualiser le fil';updated.textContent='';
  observer?.disconnect();
  mode=next;query=search;author=owner;sort=opts.sort||'recent';topic=opts.topic||'';onlyAvailable=!!opts.onlyAvailable;
  const id=++ticket;
  if('IntersectionObserver' in window)observer=new IntersectionObserver((records,o)=>{
    for(const entry of records)if(entry.isIntersecting){o.unobserve(entry.target);void entry.target.loadFiles()}
  },{rootMargin:'180px'});
  const list=h('div',{class:'mk-grid'+(mode==='books'&&grid?' bookstore':'')}),tail=row(),pending=p('Chargement…','muted');
  panel.replaceChildren();
  tabsView();if(root.isConnected)window.scrollTo(0,0);

  if(mode==='ledger'){
    const totals=await rpc('ledger');
    if(!current(id))return;
    panel.append(card(h('h2',{},'Marges sur les remises confirmées'),p(totals.count+' exemplaire(s) · '+fcfa(totals.net)+' pour les vendeurs'),h('h2',{},fcfa(totals.margin)),p('Montant théorique. Aucun encaissement ni virement dans cette version.')));
    const percent=field('rate','Marge sur le montant vendeur (%)',{type:'number',value:rules.basis_points/100}),example=p('','muted');
    const input=percent.querySelector('input');input.min=0;input.max=100;input.step=.01;
    const update=()=>{example.textContent='Exemple pour 5 000 F CFA vendeur · '+fcfa(5000+Math.round(50*Number(input.value)))+' pour le lecteur.'};
    input.oninput=update;update();
    const policy=field('policy','Mise en ligne',{options:{instant:'Immédiate pour tous les formats',notes:'Immédiate sauf livres à vendre',review:'Relecture préalable pour tous les formats'},value:rules.policy});
    panel.append(card(h('h2',{},'Règles de publication'),p('La marge automatique est arrondie au franc. Les livres déjà en ligne et les réservations conservent leur prix.'),form([policy,percent,example],
     'Enregistrer les règles',async d=>{rules=await forum('configure',{policy:d.policy,basis_points:Math.round(Number(d.rate)*100)});message('Règles enregistrées.');await load('ledger')})));
    return;
  }
  if(mode==='flags'){
    const replies=await forum('flags');
    if(!current(id))return;
    for(const a of replies){
      const resolve=async k=>{await forum(k,{id:a.post,answer:a.id});await load('flags')};
      panel.append(card(tag('Réponse signalée'),h('h3',{},a.title),p(a.body),p(a.citation),p(a.flags.join(' · ')),row(button('Masquer la réponse',()=>resolve('hide'),'danger'),button('Classer',()=>resolve('dismiss')))));
    }
    panel.append(h('h3',{},'Publications signalées'));
  }
  if(mode==='orders')panel.append(p('Organise la remise en messagerie. Aucun prélèvement dans le Cercle.'));
  else if(!['flags','review','one'].includes(mode))panel.append(feedTools);
  panel.append(list,tail,pending);
  async function more(offset){
   const op=mode==='orders'?rpc('orders',{offset}):['review','flags'].includes(mode)?rpc('feed',{mode,offset}):forum('feed',{mode,id:focused,author:author||null,query,topic,offset,sort,available:onlyAvailable});
   const rows=await op;if(!current(id))return;
   if(!offset&&panel.contains(feedTools)){baseline=snapshot(rows);tick()}
   if(!offset&&mode==='feed'&&!query&&!topic&&rules.pending){
     const pendingPosts=(await forum('feed',{mode:'mine',offset:0})).filter(x=>['pending','offer'].includes(x.state));
     if(!current(id))return;
     if(pendingPosts.length){
       const own=h('details',{class:'cb-awaiting',open:true},h('summary',{},(pendingPosts.some(x=>x.state==='offer'||immediate(x.net))?'À toi de publier':'Tes envois en attente')+' · '+pendingPosts.length),
        p('Aperçu privé pour toi et la modération.','muted'));
       for(const entry of pendingPosts)own.append(publication(entry,id));
       if(!rows.length){pending.remove();privateArea.append(own);return}
       list.append(own);
     }
   }
   pending.remove();
   if(!offset&&!rows.length){
     const intro=empty(query||topic||onlyAvailable?'Aucun résultat avec ces filtres.':mode==='feed'?'La première discussion peut commencer.':mode==='following'?'Suis un auteur dans le fil pour retrouver ses publications ici.':'Aucun élément ici pour le moment.');
     if(mode==='feed'&&!query&&rules.pending)intro.replaceChildren(h('strong',{},'Tes publications sont encore en attente.'),p('Ouvre-les pour vérifier leur statut et les mettre en ligne.'),button('Voir mes publications',()=>load('mine'),'primary'));
     else if(mode==='feed'&&!query)intro.append(button('Poser la première question',()=>compose('question'),'primary'));
     list.append(intro);
   }
   for(const x of rows)list.append(mode==='orders'?reservation(x,id):mode==='books'&&grid?tile(x,id):publication(x,id));
   if(mode==='one'&&opts.thread)list.querySelector('.cb-actions button:nth-child(2)')?.click();
   tail.replaceChildren();if(rows.length===12)tail.append(button('Voir la suite',()=>more(offset+12)));
  }
  try{await more(0)}catch(e){if(current(id))pending.replaceChildren(explain(e),' ',button('Réessayer',()=>load(mode,author,query)))}
  if(current(id))forum('rules').then(r=>{if(current(id)){rules=r;tabsView()}}).catch(()=>{});
 }
 if(visit!==seq)return root;
 surface={visit,open:async (m,kind,owner,opts)=>m==='new'?compose(kind):load(m,owner,opts.query||'',opts),state:()=>({query,topic,sort})};
 const req=agenda;agenda=null;
 if(req)await surface.open(req.mode,req.kind,req.owner,req.options);else await load('feed');
 if(visit===seq)chatPoll=setInterval(()=>void peekFeed(),30000);
 return root;
}
configure();
