// Framework-independent browser client. No persistent tokens, no service key.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class ApiError extends Error {
 // raison : le mot court par lequel Tawfeex dit ce qui manque (« profil », « limite-jour »…), jamais une phrase du serveur.
 constructor(status,code,raison){super(code==='session'?'Connecte-toi à Tawfeex.':'Requête refusée ('+status+')');this.status=status;this.code=code;this.raison=/^[a-z-]{4,20}$/.test(raison||'')?raison:'';}
}
export function uuid(value){if(!UUID.test(value))throw new Error('Identifiant invalide');return value.toLowerCase();}
// Merge two wird progress snapshots. The most recently changed session wins, rhythms are joined by date.
// Only the fields the server accepts are kept: no text, page or note ever travels.
export function mergeWird(local,remote){
 const ID=/^(p-[a-f0-9]{32}|lazim|wazifa|hadra|dailyq|tawhibat|ghazali|ibn)$/,KEY=/^(p-[a-f0-9]{32}|lazim|wazifa|hadra|dailyq|tawhibat|ghazali|ibn):\d{4}-\d\d-\d\d:(am|pm|daily|noon|sunset|isha|fri|day|night)$/;
 const MODES=['pair','once','week','friday','combined','midday'],int=n=>Number.isSafeInteger(n)&&n>=0;
 const clean=v=>{
  if(!v||!Array.isArray(v.counts)||!Array.isArray(v.seen)||!int(v.at)||!int(v.done)||!int(v.changed)||!v.counts.length||v.counts.length>1000||v.at>=v.counts.length||!v.counts.concat(v.seen).every(n=>int(n)&&n<1000000))return null;
  const out={at:v.at,counts:v.counts.slice(),seen:v.seen.slice(),done:v.done,changed:v.changed};
  if(int(v.target)&&v.target<1000000)out.target=v.target;return out;
 };
 const entries={};
 for(const side of [remote,local])for(const [k,v] of Object.entries(side?.entries||{})){
  const c=KEY.test(k)&&clean(v);if(!c)continue;
  if(!entries[k]||c.changed>=entries[k].changed)entries[k]=c;
 }
 const profile={};
 for(const side of [remote,local])for(const [id,list] of Object.entries(side?.profile||{})){
  if(!ID.test(id)||!Array.isArray(list))continue;
  const m=new Map((profile[id]||[]).map(x=>[x.since,x]));
  for(const x of list)if(x&&/^\d{4}-\d\d-\d\d$/.test(x.since)&&MODES.includes(x.mode))m.set(x.since,{mode:x.mode,since:x.since});
  profile[id]=[...m.values()].sort((a,b)=>a.since<b.since?-1:1);
 }
 const pick=v=>typeof v==='string'&&ID.test(v)?v:'';
 return {selected:pick(local?.selected)||pick(remote?.selected),profile,entries};
}
// Ce que Tawfeex donne à lire à tout le monde. Le reste demande un compte.
const LECTURES=new Set(['accueil','fil','marche','un','reponses','repliques','chercher','semblables','themes','profil','reponses-de']);
// Les comptes d'exemple : le serveur leur réserve ces numéros et met « · Exemple » au bout de leur nom. Leurs images sont livrées avec la page.
const EXEMPLE=/^00000000-0000-4000-8000-0000000000[0-9a-f]{2}$/,MENTION=' · Exemple',LIVRE=/^exemples\/[a-z0-9-]{1,40}\.(webp|m4a|mp4)$/;
const nomSeul=x=>{if(x&&EXEMPLE.test(x.user_id)&&x.display_name?.endsWith(MENTION))x.display_name=x.display_name.slice(0,-MENTION.length);return x};
// Une session est finie quand le serveur la refuse : 400, 401 ou 403. Trop de demandes (429) ou une panne n'y changent rien.
const refusee=e=>[400,401,403].includes(e?.status);
// Une moitié d'émoji, laissée par une coupure, ferait refuser tout l'envoi : elle ne part pas.
const entiers=(_,v)=>typeof v==='string'?v.replace(/\p{Surrogate}/gu,''):v;
// Ce qui n'appartient qu'à soi ne se relit pas en visiteur.
const aSoi=(action,data)=>action==='fil'&&['gardes','miens','suivis'].includes(data?.mode);
export function createCommunityApi(url,key,{fetcher=globalThis.fetch,now=Date.now,onSession=null}={}){
 const root=new URL(url);
 if(root.protocol!=='https:'||!/^([a-z0-9]+)\.supabase\.co$/.test(root.hostname)||root.port||root.username||root.password||root.pathname!=='/'||root.search||root.hash)throw new Error('URL Supabase invalide');
 if(typeof key!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw new Error('Clé publiable requise. Jamais de clé secrète.');
 let session=null, refreshFlight=null, epoch=0, adieu=0;   // « adieu » : quand la personne s'est déconnectée elle-même pour la dernière fois
 // Only the refresh token leaves memory, and only through the caller's choice to stay signed in.
 const notify=()=>{try{onSession?.(session?{refresh:session.refresh}:null)}catch{}};
 // La durée d'un jeton se compte depuis son arrivée, à la montre du téléphone : une montre en avance ou en retard ne trompe personne.
 const setSession=(data,generation)=>{if(generation!==epoch)throw new Error('Session terminée');if(!data?.access_token||!data?.refresh_token)throw new Error('Session absente');session={access:data.access_token,refresh:data.refresh_token,expires:Math.floor(now()/1000)+Number(data.expires_in||3600),user:data.user||session?.user};notify();};
 async function raw(path,{method='GET',query={},body,token,prefer}={}){
  const u=new URL(path,root);for(const [k,v] of Object.entries(query))if(v!==undefined&&v!==null)u.searchParams.set(k,String(v));
  const headers={apikey:key,Accept:'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await fetcher(u.href,{method,headers,body:body===undefined?undefined:JSON.stringify(body,entiers),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   const txt=await r.text();let data=null;
   if(txt){try{data=JSON.parse(txt);}catch{if(r.ok)throw new Error('Réponse serveur invalide');}}
   if(!r.ok){
    let code=data?.error_code||(typeof data?.code==='string'?data.code:'');
    if(!code&&path==='/auth/v1/token'&&r.status===400&&[data?.msg,data?.error_description].includes('Invalid login credentials'))code='invalid_credentials';
    throw new ApiError(r.status,code,data?.message);
   }
   return data;
  }finally{clearTimeout(timeout);}
 }
 // Les photos, voix et vidéos vont dans l'espace de fichiers « tawfeex », sous le numéro du membre. Un nom ne sert qu'une fois : le téléphone peut garder le fichier un an.
 // Le réseau, lui, redemande au serveur après une semaine : un fichier effacé ne reste pas servi plus longtemps.
 const NOM=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|webm|m4a|mp4)$/;
 async function fichiers(method,path,body,headers,ms,arret){
  if(!session)throw new ApiError(401,'session');
  if(session.expires*1000-now()<60000)await refresh();
  const controller=new AbortController(),couper=()=>controller.abort(),timeout=setTimeout(couper,ms);
  if(arret?.aborted)couper();arret?.addEventListener('abort',couper,{once:true});
  try{
   const r=await fetcher(new URL('/storage/v1/object/tawfeex'+path,root).href,{method,headers:{apikey:key,Authorization:'Bearer '+session.access,...headers},body,signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   if(!r.ok)throw new ApiError(r.status,'fichier');
  }finally{clearTimeout(timeout);arret?.removeEventListener('abort',couper)}
 }
 async function refresh(){
  if(!session)throw new ApiError(401,'session');
  if(refreshFlight)return refreshFlight;
  const gen=epoch, rt=session.refresh;
  const task=(async()=>{try{const data=await raw('/auth/v1/token',{method:'POST',query:{grant_type:'refresh_token'},body:{refresh_token:rt}});setSession(data,gen);}catch(e){if(gen!==epoch||!refusee(e))throw e;session=null;epoch++;notify();throw new ApiError(401,'session');}})();
  refreshFlight=task;
  try{await task;}finally{if(refreshFlight===task)refreshFlight=null;}
 }
 async function authed(path,opts={}){
  if(!session)throw new ApiError(401,'session');
  if(session.expires*1000-now()<60000)await refresh();
  if(!session)throw new Error('Session terminée');
  const gen=epoch,jeton=session.access;let data;
  try{data=await raw(path,{...opts,token:jeton})}
  catch(e){
   // On a changé de compte ou l'on est sorti entre-temps : ce refus n'est plus pour personne.
   if(gen!==epoch&&(session||adieu>gen))throw new Error('Session terminée');
   if(e?.status!==401)throw e;
   // Une autre demande, refusée en même temps, vient de constater que la session est finie.
   if(gen!==epoch)throw new ApiError(401,'session');
   // Le serveur ne reconnaît plus ce jeton : rien n'a été fait. On le renouvelle une fois, puis on redemande.
   if(session.access===jeton)await refresh();
   if(gen!==epoch)throw new Error('Session terminée');
   data=await raw(path,{...opts,token:session.access});
  }
  if(gen!==epoch)throw new Error('Session terminée');
  return data;
 }
 const table=(name,opts)=>authed('/rest/v1/'+name,opts);
 const rpc=(name,body={})=>table('rpc/'+name,{method:'POST',body});
 const select=(name,query={})=>table(name,{query:{select:'*',...query}});
 const insert=(name,body)=>table(name,{method:'POST',body,prefer:'return=representation'});
 const update=(name,query,body)=>table(name,{method:'PATCH',query,body,prefer:'return=representation'});
 const userId=()=>uuid(session?.user?.id||'');
 const one=rows=>{if(!Array.isArray(rows)||rows.length!==1)throw new Error('Opération non autorisée ou ressource absente');return rows[0];};
 function projectLink(v,purpose){
    let u;try{u=new URL(v)}catch{throw new ApiError(400,'bad_login_link')}
    const token=u.searchParams.get('token');
    if(u.origin!==root.origin||u.username||u.password||u.pathname!=='/auth/v1/verify'||u.hash||
       u.searchParams.getAll('token').length!==1||u.searchParams.getAll('type').length!==1||
       u.searchParams.get('type')!==purpose||!/^[a-zA-Z0-9_-]{32,160}$/.test(token||''))throw new ApiError(400,'bad_login_link');
    return token;
 }
 // Entrer avec le code d'un e-mail, ou l'adresse de son bouton. Un lien du projet s'échange directement : aucune redirection n'est suivie.
 async function entrerPar(email,code,quoi){
  const adresse=email.trim(),preuve=String(code).trim(),lien=preuve.startsWith('https://');
  if(!lien&&!/^\d{6,8}$/.test(preuve))throw new ApiError(400,quoi==='signup'?'otp_expired':'bad_login_link');
  const body=lien?{type:'email',token_hash:projectLink(preuve,quoi)}:{type:'email',email:adresse,token:preuve};
  const gen=++epoch;session=null;refreshFlight=null;
  const data=await raw('/auth/v1/verify',{method:'POST',body});
  if(!data?.access_token)throw new ApiError(400,'missing_session');
  if(data.user?.email?.toLowerCase()!==adresse.toLowerCase()){
   try{await raw('/auth/v1/logout',{method:'POST',query:{scope:'local'},token:data.access_token})}catch{}
   throw new ApiError(400,'wrong_mailbox');
  }
  setSession(data,gen);return {id:userId()};
 }
 async function withVerification(email,code,type,action){
  const proof=String(code).trim(),link=proof.startsWith('https://');
  if(!link&&!/^\d{6,8}$/.test(proof))throw new ApiError(400,'otp_expired');
  const body=link?{token_hash:projectLink(proof,'recovery'),type}:{email,token:proof,type};
  const data=await raw('/auth/v1/verify',{method:'POST',body});
  if(!data?.access_token)throw new ApiError(400,'missing_session');
  try{
   if(link&&data.user?.email?.toLowerCase()!==email.trim().toLowerCase())throw new ApiError(400,'wrong_mailbox');
   await action(data.access_token);
  }finally{
   // Do not turn a completed password update into a false failure on a logout timeout.
   try{await raw('/auth/v1/logout',{method:'POST',query:{scope:'local'},token:data.access_token})}catch{}
  }
 }
 return Object.freeze({
  async signIn(email,password){const gen=++epoch;session=null;refreshFlight=null;setSession(await raw('/auth/v1/token',{method:'POST',query:{grant_type:'password'},body:{email,password}}),gen);return {id:userId()};},
  async requestSignIn(email){
   await raw('/auth/v1/otp',{method:'POST',body:{email:email.trim(),create_user:false}});
  },
  signInCode:(email,code)=>entrerPar(email,code,'magiclink'),
  async signUp(email,password){
   const gen=++epoch;
   session=null;refreshFlight=null;
   const data=await raw('/auth/v1/signup',{method:'POST',body:{email,password}});
   if(data?.access_token&&data?.refresh_token&&data?.user?.id){
    setSession(data,gen);return {accepted:true,signedIn:true};
   }
   return {accepted:true};
  },
  async resendConfirmation(email){await raw('/auth/v1/resend',{method:'POST',body:{email,type:'signup'}});},
  async requestRecovery(email){await raw('/auth/v1/recover',{method:'POST',body:{email}});},
  // Le code d'inscription, une fois vérifié, ouvre déjà une session : on la garde au lieu de redemander le mot de passe.
  confirmEmail:(email,code)=>entrerPar(email,code,'signup'),
  async resetPassword(email,code,password){
   if(typeof password!=='string'||password.length<12)throw new Error('12 caractères minimum');
   await withVerification(email,code,'recovery',token=>raw('/auth/v1/user',{method:'PUT',body:{password},token}));
  },
  // Passer à un autre compte. La session d'avant sert jusqu'à ce que l'autre soit ouverte : si le réseau coupe ou si le serveur refuse, rien n'a changé.
  // Rend le jeton de la session quittée, qui reste valable ; « fermer » la clôt au contraire sur le serveur.
  async passer({email,password,refresh:jeton}={},{fermer=false}={}){
   if(jeton!==undefined&&!/^[A-Za-z0-9_-]{8,512}$/.test(String(jeton)))throw new ApiError(400,'missing_session');
   const depart=epoch,data=await raw('/auth/v1/token',{method:'POST',query:{grant_type:jeton===undefined?'password':'refresh_token'},body:jeton===undefined?{email,password}:{refresh_token:jeton}});
   while(refreshFlight)await refreshFlight.catch(()=>{});
   if(!data?.access_token||!data?.refresh_token)throw new ApiError(400,'missing_session');
   // Pendant l'attente, la personne s'est déconnectée ou est entrée ailleurs : ce compte ne s'ouvre pas dans son dos.
   if(depart!==epoch&&(session||adieu>depart)){void raw('/auth/v1/logout',{method:'POST',query:{scope:'local'},token:data.access_token}).catch(()=>{});throw new Error('Session terminée')}
   const avant=session,gen=++epoch;session=null;refreshFlight=null;setSession(data,gen);
   if(fermer&&avant)void raw('/auth/v1/logout',{method:'POST',query:{scope:'local'},token:avant.access}).catch(()=>{});
   return {id:userId(),avant:avant?.refresh||''};
  },
  async signOut(){const old=session;session=null;adieu=++epoch;refreshFlight=null;notify();if(old)await raw('/auth/v1/logout',{method:'POST',query:{scope:'local'},token:old.access});},
  signedIn:()=>!!session,
  // Restore a kept session on this device. A rejected token is forgotten.
  async resume(refreshToken){
   if(typeof refreshToken!=='string'||!/^[A-Za-z0-9_-]{8,512}$/.test(refreshToken))throw new ApiError(400,'missing_session');
   const gen=++epoch;session=null;refreshFlight=null;
   try{setSession(await raw('/auth/v1/token',{method:'POST',query:{grant_type:'refresh_token'},body:{refresh_token:refreshToken}}),gen)}
   catch(e){if(refusee(e))notify();throw e}
   return {id:userId()};
  },
  // Google, Facebook… through Supabase Auth with PKCE. The verifier never leaves this device.
  async oauthStart(provider,redirectTo){
   if(!['google','facebook','apple'].includes(provider))throw new Error('Fournisseur inconnu');
   const r=new URL(redirectTo);if(!['https:','org.turath.cercle:'].includes(r.protocol))throw new Error('Retour de connexion invalide');
   const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
   const verifier=b64(globalThis.crypto.getRandomValues(new Uint8Array(32)));
   const challenge=b64(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
   const u=new URL('/auth/v1/authorize',root);
   u.searchParams.set('provider',provider);u.searchParams.set('redirect_to',redirectTo);
   u.searchParams.set('code_challenge',challenge);u.searchParams.set('code_challenge_method','s256');
   return {url:u.href,verifier};
  },
  async oauthFinish(code,verifier){
   if(!/^[A-Za-z0-9._~-]{8,512}$/.test(String(code))||!/^[A-Za-z0-9_-]{43,128}$/.test(String(verifier)))throw new ApiError(400,'bad_oauth_code');
   const gen=++epoch;session=null;refreshFlight=null;
   setSession(await raw('/auth/v1/token',{method:'POST',query:{grant_type:'pkce'},body:{auth_code:code,code_verifier:verifier}}),gen);
   return {id:userId()};
  },
  // Ask members to answer a published question. Members only.
  async ask(action,data={}){
   if(!['inbox','candidates','ask','dismiss'].includes(action))throw new Error('Action inconnue');
   const p_data={};
   if(action!=='inbox')p_data.post=uuid(data.post);
   if(action==='ask')p_data.target=uuid(data.target);
   if(action==='candidates')p_data.query=String(data.query??'').trim().slice(0,100);
   return rpc('community_ask',{p_action:action,p_data});
  },
  // Seller reviews. Reading is public; leaving or removing one needs a completed purchase.
  async reviews(action,data={}){
   if(!['seller','mine','leave','remove'].includes(action))throw new Error('Action inconnue');
   const p_data={};
   if(action==='seller')p_data.seller=uuid(data.seller);
   if(action==='leave'||action==='remove')p_data.order=uuid(data.order);
   if(action==='leave'){
    const stars=Number(data.stars),text=String(data.body??'').trim();
    if(!Number.isInteger(stars)||stars<1||stars>5)throw new Error('Choisis une note de 1 à 5.');
    if(text.length>500)throw new Error('L’avis ne doit pas dépasser 500 caractères.');
    Object.assign(p_data,{stars,body:text});
   }
   const body={p_action:action,p_data};
   return action==='seller'&&!session?raw('/rest/v1/rpc/community_reviews',{method:'POST',body}):rpc('community_reviews',body);
  },
  // Published wird catalogue: read by everyone, written by administrators with the second factor.
  async wirds(action,data={}){
   if(!['list','get','save','publish','remove'].includes(action))throw new Error('Action inconnue');
   const p_data={};
   if(action==='get'){
    const ids=Array.isArray(data.ids)?data.ids.map(uuid):[];
    if(!ids.length||ids.length>40)throw new Error('De 1 à 40 wirds par demande.');
    p_data.ids=ids;
   }
   if(action==='publish'||action==='remove'||(action==='save'&&data.id))p_data.id=uuid(data.id);
   if(action==='publish')p_data.published=!!data.published;
   if(action==='save'){
    const voie=String(data.voie??'').trim(),title=String(data.title??'').trim(),summary=String(data.summary??'').trim(),position=Number(data.position??0);
    if(!voie||voie.length>80)throw new Error('Indique la voie (80 caractères au plus).');
    if(!title||title.length>120)throw new Error('Indique le titre du wird (120 caractères au plus).');
    if(summary.length>400)throw new Error('Le résumé ne doit pas dépasser 400 caractères.');
    if(!Number.isInteger(position)||position<0||position>999)throw new Error('Ordre entre 0 et 999.');
    Object.assign(p_data,{voie,title,summary,position,published:data.published!==false});
    if(data.pack!==undefined){
     if(data.pack?.schema!=='turath-wird-1'||!Array.isArray(data.pack.entries))throw new Error('Carnet de wirds invalide.');
     p_data.pack=data.pack;
    }else if(!data.id)throw new Error('Joins le fichier du wird.');
   }
   const body={p_action:action,p_data};
   return (action==='list'||action==='get')&&!session?raw('/rest/v1/rpc/community_wirds',{method:'POST',body}):rpc('community_wirds',body);
  },
  // Public reading. No token: the server returns only what is open to everyone.
  async guest({kind='feed',query='',before=null,cursor=null}={}){
   if(!['feed','questions','books','notes'].includes(kind))throw new Error('Fil inconnu');
   const rows=await raw('/rest/v1/rpc/community_guest',{method:'POST',body:{p_before:before,p_cursor:cursor===null?null:uuid(cursor),p_kind:kind,p_query:String(query).slice(0,100)}});
   return Array.isArray(rows)?rows:[];
  },
  // Tawfeex : le fil, le Marché, les réponses. La lecture marche sans compte ; le serveur ne rend alors que ce qui est ouvert à tous.
  async tawfeex(p_action,p_data={}){
   const body={p_action,p_data},ouverte=LECTURES.has(p_action)&&!aSoi(p_action,p_data),libre=()=>raw('/rest/v1/rpc/tawfeex',{method:'POST',body});
   let r;
   if(!session){if(!ouverte)throw new ApiError(401,'session');r=await libre()}
   // La session vient de finir : ce qui se lit sans compte s'affiche quand même.
   else try{r=await rpc('tawfeex',body)}catch(e){if(e?.code!=='session'||!ouverte)throw e;r=await libre()}
   if(r&&r.e==='busy')throw new ApiError(429,'busy');
   return r;
  },
  adresse(nom){if(LIVRE.test(nom))return nom;if(!NOM.test(nom))throw new Error('Fichier invalide');return new URL('/storage/v1/object/public/tawfeex/'+nom,root).href},
  async deposer(nom,fichier,arret){
   if(!NOM.test(nom)||!nom.startsWith(userId()+'/'))throw new Error('Fichier invalide');
   await fichiers('POST','/'+nom,fichier,{'Content-Type':fichier.type,'cache-control':'max-age=31536000, s-maxage=604800','x-upsert':'false'},180000,arret);
  },
  async effacer(noms){
   const liste=(Array.isArray(noms)?noms:[]).filter(n=>NOM.test(n)).slice(0,100);
   if(liste.length)await fichiers('DELETE','',JSON.stringify({prefixes:liste}),{'Content-Type':'application/json'},30000);
   return liste.length;
  },
  personal:(p_action,p_data={})=>rpc('community_personal',{p_action,p_data}),
  userId, forum:(p_action,p_data={})=>rpc('community_forum',{p_action,p_data}), market:(p_action,p_data={})=>rpc('community_market',{p_action,p_data}), access:()=>rpc('community_access'),
  createInvite:()=>rpc('community_create_invite'),
  adminMembers:(query='')=>rpc('community_admin_members',{p_query:String(query).slice(0,100),p_limit:50,p_offset:0}),
  adminInvites:()=>rpc('community_admin_invites'),
  revokeInvite:id=>rpc('community_revoke_invite',{p_id:uuid(id)}),
  adminAudit:()=>rpc('community_admin_audit',{p_limit:50}),
  scholarReview:async()=> (await select('scholar_reviews',{user_id:'eq.'+userId(),limit:1}))[0]||null,
  listingReviews:()=>select('listing_reviews',{limit:100}),
  redeemInvite:code=>rpc('community_redeem_invite',{p_code:String(code).trim().toLowerCase()}),
  setMemberRevoked:(id,revoke)=>rpc('community_set_member_revoked',{p_user:uuid(id),p_revoke:revoke===true}),
  favorites:()=>select('listing_favorites',{order:'created_at.desc',limit:100}),
  savedListings:()=>rpc('list_favorite_listings',{p_limit:50,p_offset:0}),
  async favorite(id){try{return one(await insert('listing_favorites',{listing_id:uuid(id)}));}catch(e){if(e.status!==409)throw e;return null;}},
  unfavorite:id=>table('listing_favorites',{method:'DELETE',query:{listing_id:'eq.'+uuid(id)}}),
  profile:async()=>nomSeul((await select('community_profiles',{user_id:'eq.'+userId(),limit:1}))[0]||null),
  // Un compte d'exemple garde sa mention, quel que soit le nom qu'on lui donne.
  async saveProfile(input){const essai=EXEMPLE.test(userId()),body={display_name:essai?Array.from(String(input.display_name)).slice(0,90).join('').trim()+MENTION:input.display_name,bio:input.bio||'',languages:input.languages||[],directory_visible:input.directory_visible===true};const existing=await select('community_profiles',{user_id:'eq.'+userId(),limit:1});return nomSeul(one(existing.length?await update('community_profiles',{user_id:'eq.'+userId()},body):await insert('community_profiles',{user_id:userId(),...body})));},
  directory:(offset=0)=>select('community_directory',{select:'user_id,display_name,bio,languages,verified',order:'display_name.asc,user_id.asc',limit:50,offset:Math.max(0,Math.trunc(Number(offset)||0))}),
  search:(filters={})=>rpc('search_scholar_listings',{p_query:String(filters.query||'').slice(0,200),p_category:filters.category||null,p_language:filters.language||null,p_mode:filters.mode||null,p_limit:30,p_before:filters.before||null,p_before_id:filters.beforeId?uuid(filters.beforeId):null}),
  myListings:()=>select('scholar_listings',{owner_id:'eq.'+userId(),order:'created_at.desc,id.desc',limit:50}),
  createListing:async input=>one(await insert('scholar_listings',{title:input.title,description:input.description,category:input.category,language:input.language,mode:input.mode,status:input.status==='submitted'?'submitted':'draft'})),
  withdraw:async id=>one(await update('scholar_listings',{id:'eq.'+uuid(id)},{status:'withdrawn'})),
  application:async()=> (await select('scholar_applications',{user_id:'eq.'+userId(),limit:1}))[0]||null,
  requestVerification:async(specialties,evidence)=>{
   if(Array.from(specialties.trim()).length<2)throw Error('Indique ton domaine de compétence en deux caractères au moins.');
   if(Array.from(evidence.trim()).length<10)throw Error('Décris une référence vérifiable en 10 caractères au moins. Ton texte a été conservé.');
   return one(await insert('scholar_applications',{user_id:userId(),specialties:specialties.trim(),evidence:evidence.trim()}));
  },
  threads:(archived=false,offset=0)=>rpc('list_my_threads',{p_archived:archived===true,p_limit:50,p_offset:Math.max(0,Math.min(10000,Number(offset)||0))}),
  // La conversation déjà ouverte avec quelqu'un, ou rien. Elle ne se crée qu'au premier message.
  async findThread(other){const ids=[userId(),uuid(other)].sort();return (await select('direct_threads',{member_low:'eq.'+ids[0],member_high:'eq.'+ids[1],limit:1}))[0]||null},
  async openThread(other){const ids=[userId(),uuid(other)].sort();if(ids[0]===ids[1])throw new Error('Conversation avec soi-même interdite');const q={member_low:'eq.'+ids[0],member_high:'eq.'+ids[1],limit:1};const existing=await select('direct_threads',q);if(existing.length)return one(existing);try{return one(await insert('direct_threads',{member_low:ids[0],member_high:ids[1]}));}catch(e){if(e.status===409)return one(await select('direct_threads',q));throw e;}},
  messages:(threadId,cursor={})=>rpc('list_thread_messages',{p_thread:uuid(threadId),p_before:cursor.before?String(cursor.before):null,p_before_id:cursor.beforeId?uuid(cursor.beforeId):null,p_limit:Math.max(1,Math.min(50,cursor.n||50))}),
  searchMessages:(threadId,query)=>rpc('search_thread_messages',{p_thread:uuid(threadId),p_query:String(query).slice(0,200),p_limit:50}),
  markThreadRead:(threadId,messageId)=>rpc('mark_thread_read',{p_thread:uuid(threadId),p_through:uuid(messageId)}),
  async setThreadPrefs(threadId,input){const body={};if(typeof input.archived==='boolean')body.archived=input.archived;if(typeof input.muted==='boolean')body.muted=input.muted;const q={thread_id:'eq.'+uuid(threadId),user_id:'eq.'+userId()};const old=await select('thread_preferences',{...q,limit:1});if(old.length)return one(await update('thread_preferences',q,body));try{return one(await insert('thread_preferences',{thread_id:uuid(threadId),...body}));}catch(e){if(e.status!==409)throw e;return one(await update('thread_preferences',q,body));}},
  async send(threadId,body,clientId=globalThis.crypto.randomUUID(),options={}){const payload={thread_id:uuid(threadId),client_id:uuid(clientId),body:String(body),reference:String(options.reference||''),reply_to:options.replyTo?uuid(options.replyTo):null};try{return one(await insert('direct_messages',payload));}catch(e){if(e.status!==409)throw e;const row=one(await select('direct_messages',{sender_id:'eq.'+userId(),client_id:'eq.'+payload.client_id,limit:1}));if(row.thread_id!==payload.thread_id||row.body!==payload.body||(row.reference||'')!==payload.reference||(row.reply_to||null)!==payload.reply_to)throw new Error('Identifiant de message réutilisé');return row;}},
  receipts:(threadId,ids)=>select('message_receipts',{select:'message_id,reader_id,read_at,direct_messages!inner(thread_id)','direct_messages.thread_id':'eq.'+uuid(threadId),message_id:ids?.length?'in.('+ids.slice(0,50).map(uuid).join(',')+')':undefined,limit:100}),
  // Déjà fait : la première réponse s'était perdue.
  block:async other=>{try{return one(await insert('community_blocks',{blocked_id:uuid(other)}))}catch(e){if(e?.status!==409)throw e;return null}},
  unblock:other=>table('community_blocks',{method:'DELETE',query:{blocked_id:'eq.'+uuid(other)}}),
  blocks:()=>select('community_blocks',{limit:100}),
  report:async(type,id,reason)=>{
   const clean=reason.trim();
   if(Array.from(clean).length<5)throw Error('Sélectionne un motif ou ajoute quelques mots sur le problème.');
   return one(await insert('community_reports',{target_type:type,target_id:uuid(id),reason:clean}));
  },
  async staffQueue(kind){const names={scholars:'scholar_applications',listings:'scholar_listings'};if(!Object.hasOwn(names,kind))throw new Error('File inconnue');const access=await rpc('community_access');if(!access.can_review)throw new Error('Accès administratif MFA requis');return select(names[kind],{order:'created_at.desc',limit:50,...(kind==='listings'?{status:'eq.submitted'}:{})});},
  async review(kind,id,status,reason){const names={scholars:['scholar_reviews','user_id'],listings:['listing_reviews','listing_id']};if(!Object.hasOwn(names,kind))throw new Error('File inconnue');const [name,col]=names[kind];const q={[col]:'eq.'+uuid(id)};const existing=await select(name,{...q,limit:1});return one(existing.length?await update(name,q,{status,reason}):await insert(name,{[col]:uuid(id),status,reason}));},
  myRemoval:async()=> (await select('account_removal_requests',{user_id:'eq.'+userId(),limit:1}))[0]||null,
  async requestRemoval(){
   try{return one(await insert('account_removal_requests',{user_id:userId()}))}
   catch(error){if(error.status!==409)throw error;return one(await select('account_removal_requests',{user_id:'eq.'+userId(),limit:1}))}
  },
  cancelRemoval:async()=>one(await table('account_removal_requests',{method:'DELETE',query:{user_id:'eq.'+userId(),status:'eq.pending'},prefer:'return=representation'})),
  async pendingRemovals(){
   if(!(await rpc('community_access')).can_review)throw new Error('Administration avec vérification en deux étapes requise.');
   return select('account_removal_requests',{order:'requested_at.asc,user_id.asc',limit:100});
  },
  reviewRemoval:async id=>one(await update('account_removal_requests',{user_id:'eq.'+uuid(id),status:'eq.pending'},{status:'reviewing'})),
  async courriel(){return String((await authed('/auth/v1/user')).email||'')},
  async mfaFactors(){const u=await authed('/auth/v1/user');return (u.factors||[]).filter(f=>f.factor_type==='totp').map(f=>({id:f.id,status:f.status,friendly_name:f.friendly_name}));},
  async discardPendingTotp(factorId){
   const f=(await this.mfaFactors()).find(x=>x.id===uuid(factorId));
   if(!f||f.status!=='unverified')throw Error('Seul un essai non confirmé peut être annulé.');
   return authed('/auth/v1/factors/'+f.id,{method:'DELETE'});
  },
  async enrollTotp(){
   const existing=await this.mfaFactors();
   if(existing.some(f=>f.status==='verified'))throw new Error('Un authentificateur est déjà actif.');
   // A previous app session may have ended before verifying its new secret.
   // Use a new name. Never remove a registered factor from this client.
   return authed('/auth/v1/factors',{method:'POST',body:{factor_type:'totp',friendly_name:'TURÂTH '+String(now()).slice(-8)}});
  },
  async verifyTotp(factorId,code){const gen=epoch;const path='/auth/v1/factors/'+uuid(factorId);const challenge=await authed(path+'/challenge',{method:'POST',body:{}});const data=await authed(path+'/verify',{method:'POST',body:{challenge_id:challenge.id,code:String(code)}});setSession(data,gen);return rpc('community_access');}
 });
}
