import test from 'node:test';
import assert from 'node:assert/strict';
import {createCommunityApi,uuid,ApiError} from './community-api.mjs';
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',t='20000000-0000-4000-8000-000000000001',c='30000000-0000-4000-8000-000000000001';
const root='https://testproject.supabase.co',key='sb_publishable_fake_test_key';
const response=(data,status=200)=>new Response(data===null?null:JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
function fixture(handler=()=>response({})){
 const calls=[];let clock=1000000;
 const api=createCommunityApi(root,key,{now:()=>clock,fetcher:async(url,opts)=>{const u=new URL(url),req={path:u.pathname,params:u.searchParams,method:opts.method,headers:opts.headers,body:opts.body===undefined?undefined:JSON.parse(opts.body)};calls.push(req);if(u.pathname==='/auth/v1/token'){const refresh=u.searchParams.get('grant_type')==='refresh_token';return response({access_token:refresh?'token2':'token1',refresh_token:refresh?'refresh2':'refresh1',expires_in:3600,user:{id:a}});}return handler(req);}});
 return {api,calls,advance:n=>clock+=n};
}
test('rejects secret keys, hostile origins and malformed UUIDs',()=>{for(const u of ['http://testproject.supabase.co','https://evil.com','https://testproject.supabase.co.evil.com','https://testproject.supabase.co/foo','https://x@testproject.supabase.co'])assert.throws(()=>createCommunityApi(u,key));assert.throws(()=>createCommunityApi(root,'sb_secret_fake'));assert.throws(()=>uuid('a,b'));assert.equal(uuid(a.toUpperCase()),a);});
test('authentication required before data access; login never sends bearer publishable key',async()=>{const {api,calls}=fixture(req=>response({role:'user'}));await assert.rejects(api.access());await api.signIn('a@example.invalid','not-real');assert.equal(calls[0].headers.Authorization,undefined);assert.equal(calls[0].params.get('grant_type'),'password');assert.equal((await api.access()).role,'user');assert.equal(calls[1].headers.Authorization,'Bearer token1');});
test('parallel refresh is coalesced and new access token is used',async()=>{const {api,calls,advance}=fixture(()=>response({role:'user'}));await api.signIn('a@example.invalid','not-real');advance(3590000);await Promise.all([api.access(),api.access()]);assert.equal(calls.filter(r=>r.params.get('grant_type')==='refresh_token').length,1);assert.equal(calls.at(-1).headers.Authorization,'Bearer token2');});
test('profile and listing writes whitelist fields',async()=>{const {api,calls}=fixture(req=>response(req.method==='GET'?[]:[req.body]));await api.signIn('a@example.invalid','not-real');await api.saveProfile({display_name:'Test',directory_visible:true,role:'admin',user_id:b});assert.deepEqual(calls.at(-1).body,{user_id:a,display_name:'Test',bio:'',languages:[],directory_visible:true});await api.createListing({title:'Test title',description:'Test description',category:'research',language:'fr',mode:'online',status:'approved',owner_id:b});assert.equal(calls.at(-1).body.status,'draft');assert.equal(calls.at(-1).body.owner_id,undefined);});
test('search passes bounded query and cursor without concatenating SQL',async()=>{const {api,calls}=fixture(()=>response([]));await api.signIn('a@example.invalid','not-real');await api.search({query:'x'.repeat(500),category:'research',beforeId:t});assert.equal(calls.at(-1).body.p_query.length,200);assert.equal(calls.at(-1).body.p_before_id,t);assert.equal(calls.at(-1).body.p_limit,30);});
test('thread creation is canonical and cannot contact self',async()=>{const {api,calls}=fixture(req=>response(req.method==='GET'?[]:[{id:t,...req.body}]));await api.signIn('a@example.invalid','not-real');await assert.rejects(api.openThread(a));const r=await api.openThread(b);assert.equal(r.id,t);assert.deepEqual(calls.at(-1).body,{member_low:a,member_high:b});});
test('duplicate client message retrieves same payload, rejects identifier reuse',async()=>{const {api}=fixture(req=>req.method==='POST'?response({code:'23505'},409):response([{thread_id:t,client_id:c,body:'test'}]));await api.signIn('a@example.invalid','not-real');assert.equal((await api.send(t,'test',c)).client_id,c);await assert.rejects(api.send(t,'different',c),/réutilisé/);});
test('staff queues deny ordinary user before table access',async()=>{const {api,calls}=fixture(()=>response({role:'user',can_review:false,can_moderate:false}));await api.signIn('a@example.invalid','not-real');await assert.rejects(api.staffQueue('scholars'),/MFA/);assert.equal(calls.length,2);});
test('MFA challenge and verify rotate credentials',async()=>{const {api,calls}=fixture(req=>req.path.endsWith('/challenge')?response({id:c}):req.path.endsWith('/verify')?response({access_token:'aal2',refresh_token:'mfa_refresh',expires_in:3600,user:{id:a}}):response({can_review:true}));await api.signIn('a@example.invalid','not-real');assert.equal((await api.verifyTotp(t,'123456')).can_review,true);assert.equal(calls.at(-2).body.challenge_id,c);assert.equal(calls.at(-1).headers.Authorization,'Bearer aal2');});
test('logout clears local session even if network rejects logout',async()=>{const {api}=fixture(req=>response({code:'denied'},403));await api.signIn('a@example.invalid','not-real');await assert.rejects(api.signOut(),ApiError);await assert.rejects(api.access(),/Connecte/);});

test('signup cannot claim delivery even for repeated account response',async()=>{const {api,calls}=fixture(()=>response({id:a,identities:[]}));assert.deepEqual(await api.signUp('a@example.invalid','not-real'),{accepted:true});assert.equal(calls[0].path,'/auth/v1/signup');await assert.rejects(api.access());});
test('recovery uses isolated temporary session, PUT password and local logout',async()=>{const {api,calls}=fixture(req=>req.path.endsWith('/verify')?response({access_token:'recovery-only'}):response({}));await api.requestRecovery('a@example.invalid');await api.resetPassword('a@example.invalid','123456','not-real-12345');assert.deepEqual(calls.map(r=>r.path),['/auth/v1/recover','/auth/v1/verify','/auth/v1/user','/auth/v1/logout']);assert.equal(calls[1].body.type,'recovery');assert.equal(calls[2].method,'PUT');assert.equal(calls[2].headers.Authorization,'Bearer recovery-only');await assert.rejects(api.access());});
test('Auth error_code takes precedence over the numeric status in code',async()=>{
 const api=createCommunityApi(root,key,{fetcher:async()=>response({code:400,error_code:'invalid_credentials'},400)});
 await assert.rejects(api.signIn('a@example.invalid','wrong'),err=>err.status===400&&err.code==='invalid_credentials');
});
test('thread pagination retains the server microseconds',async()=>{
 const {api,calls}=fixture(()=>response([]));
 await api.signIn('a@example.invalid','not-real');
 const before='2026-12-15T12:00:00.123987+00:00';
 await api.messages(t,{before,beforeId:c});
 assert.equal(calls.at(-1).body.p_before,before);
});
test('empty verify response cannot be announced as a confirmation',async()=>{
 const {api}=fixture(()=>response({}));
 await assert.rejects(api.confirmEmail('a@example.invalid','123456'),e=>e.code==='missing_session');
 await assert.rejects(api.access());
});
test('successful password change survives a temporary logout failure',async()=>{
 const {api,calls}=fixture(req=>req.path.endsWith('/logout')?response({},500):response({access_token:'temporary'}));
 await api.resetPassword('a@example.invalid','001234','not-real-12345');
 assert.equal(calls[0].body.token,'001234');
 assert.equal(calls[1].method,'PUT');
 await assert.rejects(api.access());
});
test('existing verified authenticator is preserved',async()=>{
 const {api,calls}=fixture(()=>response({factors:[{id:c,factor_type:'totp',status:'verified'}]}));
 await api.signIn('a@example.invalid','fake');
 await assert.rejects(api.enrollTotp(),/déjà actif/);
 assert.equal(calls.length,2);
});
test('automatic confirmation proceeds only with a full authenticated session',async()=>{
 const {api}=fixture(()=>response({access_token:'signup',refresh_token:'refresh',user:{id:a}}));
 assert.equal((await api.signUp('a@example.invalid','not-real-12345')).signedIn,true);
 assert.equal(api.userId(),a);
});
test('directory returns only public columns and uses a deterministic page',async()=>{
 const {api,calls}=fixture(()=>response([]));
 await api.signIn('a@example.invalid','fake');
 await api.directory(50);
 const query=calls.at(-1).params;
 assert.equal(query.get('select'),'user_id,display_name,bio,languages,verified');
 assert.equal(query.get('order'),'display_name.asc,user_id.asc');
 assert.equal(query.get('offset'),'50');
});

test('pending requests belong to the current session, even on a retry',async()=>{
 const row={user_id:a,status:'pending'};
 const {api,calls}=fixture(req=>req.method==='POST'?response({code:'23505'},409):response([row]));
 await api.signIn('a@example.invalid','not-real');
 assert.deepEqual(await api.requestRemoval(b),row);
 assert.deepEqual(calls[1].body,{user_id:a});
 assert.equal(calls[2].params.get('user_id'),'eq.'+a);
 assert.deepEqual(await api.cancelRemoval(b),row);
 assert.equal(calls.at(-1).method,'DELETE');
 assert.equal(calls.at(-1).params.get('user_id'),'eq.'+a);
 assert.equal(calls.at(-1).params.get('status'),'eq.pending');
});
test('review queue requires elevated access and withdrawal cannot succeed on an empty result',async()=>{
 const {api,calls}=fixture(req=>response(req.path.endsWith('/community_access')?{can_review:false}:[]));
 await api.signIn('a@example.invalid','not-real');
 await assert.rejects(api.pendingRemovals(),/vérification/);
 assert.equal(calls.length,2);
 await assert.rejects(api.cancelRemoval(),/non autorisée/);
 assert.equal(await api.myRemoval(),null);
});
test('Sign-in by email never creates an account, scoped link, no redirect, wrong mailbox signed out',async()=>{
 const email='one@example.invalid';
 const {api,calls}=fixture(req=>response(req.path.endsWith('/verify')?{access_token:'access',refresh_token:'refresh',user:{id:a,email}}:{}));
 await api.requestSignIn(email);assert.deepEqual(calls[0].body,{email,create_user:false});
 await api.signInCode(email,'12345678');
 assert.equal(api.userId(),a);assert.deepEqual(calls.at(-1).body,{type:'email',token:'12345678',email});
 const token='x'.repeat(48),link=root+'/auth/v1/verify?token='+token+'&type=magiclink&redirect_to=https%3A%2F%2Fexample.invalid';
 for(const bad of [link.replace('testproject','other'),link.replace('magiclink','recovery'),link+'&token=a',link.replace('https','http'),'123'])await assert.rejects(api.signInCode(email,bad));
 assert.equal(calls.length,2);
 await api.signInCode(email,link);assert.deepEqual(calls.at(-1).body,{type:'email',token_hash:token});
 await assert.rejects(api.signInCode('other@example.invalid',link),x=>x.code==='wrong_mailbox');
 assert.equal(calls.at(-1).path,'/auth/v1/logout');await assert.rejects(api.access());
});

test('Only a confirmed request to discard an unfinished TOTP can delete that exact factor',async()=>{
 for(const status of ['verified','unverified']){
  const {api,calls}=fixture(req=>req.path.endsWith('/user')?response({factors:[{id:c,status,factor_type:'totp'}]}):response({}));
  await api.signIn('a@example.invalid','not-real');
  await assert.rejects(api.discardPendingTotp(b));
  if(status==='verified')await assert.rejects(api.discardPendingTotp(c));else await api.discardPendingTotp(c);
  assert.deepEqual(calls.filter(r=>r.method==='DELETE').map(r=>r.path),status==='verified'?[]:['/auth/v1/factors/'+c]);
 }
});
test('Helpful errors before sending short evidence or a short reason',async()=>{
 const {api,calls}=fixture();
 await assert.rejects(api.requestVerification('Études','Trop bref'),/10 caractères/);
 await assert.rejects(api.report('message',t,'Spam'),/motif/);
 assert.equal(calls.length,0);
});

test('wird sync keeps the newest session, joins rhythms and drops anything the server refuses',async()=>{
 const {mergeWird}=await import('./community-api.mjs');
 const e=(changed,extra={})=>({at:0,counts:[1,0],seen:[],done:0,changed,...extra});
 const local={selected:'lazim',profile:{lazim:[{since:'2026-01-02',mode:'pair'}]},entries:{'lazim:2026-01-02:am':e(20),'lazim:2026-01-03:am':e(5,{note:'texte privé'})}};
 const remote={selected:'wazifa',profile:{lazim:[{since:'2026-01-01',mode:'once'},{since:'2026-01-02',mode:'once'}],bad:[{since:'2026-01-01',mode:'pair'}]},entries:{'lazim:2026-01-02:am':e(10,{done:9}),'lazim:2026-01-04:pm':e(7),'zzz:2026-01-01:am':e(99),'lazim:2026-01-05:am':{at:5,counts:[1],seen:[],done:0,changed:1}}};
 const m=mergeWird(local,remote);
 assert.equal(m.selected,'lazim');
 assert.deepEqual(m.profile,{lazim:[{mode:'once',since:'2026-01-01'},{mode:'pair',since:'2026-01-02'}]});
 assert.deepEqual(Object.keys(m.entries).sort(),['lazim:2026-01-02:am','lazim:2026-01-03:am','lazim:2026-01-04:pm']);
 assert.equal(m.entries['lazim:2026-01-02:am'].changed,20);
 assert.equal(JSON.stringify(m).includes('texte privé'),false);
 assert.deepEqual(mergeWird({selected:'',profile:{},entries:{}},{selected:'x',profile:{},entries:{}}),{selected:'',profile:{},entries:{}});
});
test('guest reading sends no token, kept sessions resume and OAuth uses PKCE',async()=>{
 const seen=[];let kept='unset';
 const fetcher=async(url,opts)=>{seen.push({url,opts});const u=new URL(url);
  const body=u.pathname==='/rest/v1/rpc/community_guest'?[{id:'10000000-0000-4000-8000-000000000001',title:'T'}]:
   u.pathname==='/auth/v1/token'?{access_token:'a',refresh_token:'r2',expires_in:3600,user:{id:'10000000-0000-4000-8000-000000000001'}}:{};
  return new Response(JSON.stringify(body),{status:200});};
 const api=createCommunityApi('https://demo.supabase.co','sb_publishable_test',{fetcher,onSession:s=>kept=s?.refresh??null});
 const rows=await api.guest({kind:'questions',query:'x'});
 assert.equal(rows.length,1);assert.equal(seen[0].opts.headers.Authorization,undefined);
 assert.deepEqual(JSON.parse(seen[0].opts.body),{p_before:null,p_cursor:null,p_kind:'questions',p_query:'x'});
 await assert.rejects(api.guest({kind:'admin'}));
 await api.resume('refresh-token-1');assert.equal(kept,'r2');assert.equal(api.signedIn(),true);
 assert.equal(new URL(seen.at(-1).url).searchParams.get('grant_type'),'refresh_token');
 await assert.rejects(api.resume('bad token!'));
 const {url,verifier}=await api.oauthStart('google','org.turath.cercle://auth');
 const u=new URL(url);assert.equal(u.pathname,'/auth/v1/authorize');assert.equal(u.searchParams.get('provider'),'google');
 assert.equal(u.searchParams.get('code_challenge_method'),'s256');assert.notEqual(u.searchParams.get('code_challenge'),verifier);
 await assert.rejects(api.oauthStart('github','org.turath.cercle://auth'));
 await assert.rejects(api.oauthStart('google','javascript:alert(1)'));
 await api.oauthFinish('code-123456',verifier);
 const last=seen.at(-1);assert.equal(new URL(last.url).searchParams.get('grant_type'),'pkce');
 assert.deepEqual(JSON.parse(last.opts.body),{auth_code:'code-123456',code_verifier:verifier});
 await api.signOut();assert.equal(kept,null);
});
test('seller reviews are public to read, need a completed purchase to write, and are checked before sending',async()=>{
 const seen=[];
 const fetcher=async(url,opts)=>{seen.push({url,opts});return new Response(JSON.stringify({count:1,average:5,items:[]}),{status:200})};
 const api=createCommunityApi('https://demo.supabase.co','sb_publishable_test',{fetcher});
 const seller='10000000-0000-4000-8000-000000000002',order='10000000-0000-4000-8000-000000000003';
 const r=await api.reviews('seller',{seller});
 assert.equal(r.count,1);assert.equal(seen[0].opts.headers.Authorization,undefined);
 assert.equal(new URL(seen[0].url).pathname,'/rest/v1/rpc/community_reviews');
 assert.deepEqual(JSON.parse(seen[0].opts.body),{p_action:'seller',p_data:{seller}});
 await assert.rejects(api.reviews('seller',{seller:'nope'}));
 await assert.rejects(api.reviews('leave',{order,stars:6}),/1 à 5/);
 await assert.rejects(api.reviews('leave',{order,stars:4,body:'x'.repeat(501)}),/500/);
 await assert.rejects(api.reviews('drop',{order}));
 await assert.rejects(api.reviews('leave',{order,stars:4}),/Connecte-toi/);
 assert.equal(seen.length,1);
});
test('asking a member to answer checks identifiers before sending',async()=>{
 const api=createCommunityApi('https://demo.supabase.co','sb_publishable_test',{fetcher:async()=>new Response('[]',{status:200})});
 await assert.rejects(api.ask('spam',{}));
 await assert.rejects(api.ask('ask',{post:'10000000-0000-4000-8000-000000000001',target:'x'}),/Identifiant/);
 await assert.rejects(api.ask('inbox'),/Connecte-toi/);
});
test('the wird catalogue is public to read and checked before an administrator writes',async()=>{
 const seen=[];
 const fetcher=async(url,opts)=>{seen.push({url,opts});return new Response('[]',{status:200})};
 const api=createCommunityApi('https://demo.supabase.co','sb_publishable_test',{fetcher});
 const id='10000000-0000-4000-8000-000000000009';
 assert.deepEqual(await api.wirds('list'),[]);
 assert.equal(seen[0].opts.headers.Authorization,undefined);
 assert.equal(new URL(seen[0].url).pathname,'/rest/v1/rpc/community_wirds');
 await api.wirds('get',{ids:[id]});
 assert.deepEqual(JSON.parse(seen[1].opts.body),{p_action:'get',p_data:{ids:[id]}});
 await assert.rejects(api.wirds('get',{ids:[]}),/1 à 40/);
 await assert.rejects(api.wirds('save',{voie:'',title:'T',pack:{schema:'turath-wird-1',entries:[]}}),/voie/);
 await assert.rejects(api.wirds('save',{voie:'V',title:'T',pack:{schema:'autre'}}),/invalide/);
 await assert.rejects(api.wirds('save',{voie:'V',title:'T'}),/fichier/);
 await assert.rejects(api.wirds('save',{voie:'V',title:'T',pack:{schema:'turath-wird-1',entries:[]}}),/Connecte-toi/);
 await assert.rejects(api.wirds('drop'));
 assert.equal(seen.length,2);
});

// ---- Une session qui dure, et qui finit seulement quand le serveur la refuse ----
function serveur(){
 const x={appels:[],jeton:()=>response({access_token:'token'+x.appels.length,refresh_token:'refresh'+x.appels.length+'0000',expires_in:3600,user:{id:a,email:'a@example.invalid'}}),reste:()=>response([]),gardee:'rien',heure:1e9};
 x.api=createCommunityApi(root,key,{now:()=>x.heure,onSession:g=>{x.gardee=g?.refresh??null},fetcher:async(url,o)=>{const u=new URL(url),r={path:u.pathname,params:u.searchParams,method:o.method,headers:o.headers,body:typeof o.body==='string'?JSON.parse(o.body):undefined,signal:o.signal};x.appels.push(r);return r.path==='/auth/v1/token'?x.jeton(r):x.reste(r)}});
 return x;
}
const renouvellements=x=>x.appels.filter(r=>r.params.get('grant_type')==='refresh_token').length;
test('un jeton que le serveur ne reconnaît plus est renouvelé une fois, et la demande repart',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');let refus=1;x.reste=()=>refus-->0?response({code:'PGRST303'},401):response({posts:[]});
 assert.deepEqual(await x.api.tawfeex('pouls'),{posts:[]});assert.equal(renouvellements(x),1);assert.notEqual(x.appels[1].headers.Authorization,x.appels.at(-1).headers.Authorization);
 // Un second refus de suite n'entraîne pas de boucle.
 refus=9;const avant=x.appels.length;await assert.rejects(x.api.tawfeex('pouls'),e=>e.status===401);assert.equal(x.appels.length-avant,3);
});
test('trop de demandes ou une panne ne ferment jamais la session ; un refus la ferme et le dit',async()=>{
 for(const code of [429,500,503]){
  const x=serveur();await x.api.signIn('a@example.invalid','not-real');const gardee=x.gardee;x.heure+=3599e3;const bon=x.jeton;x.jeton=()=>response({},code);
  await assert.rejects(x.api.access(),e=>e.status===code&&e.code!=='session',String(code));assert.equal(x.api.signedIn(),true);assert.equal(x.gardee,gardee);x.jeton=bon;await x.api.access();
 }
 for(const code of [400,401,403]){
  const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.heure+=3599e3;x.jeton=()=>response({error_code:'refresh_token_not_found'},code);
  await assert.rejects(x.api.market('rules'),e=>e.code==='session'&&e.status===401,String(code));assert.equal(x.api.signedIn(),false);assert.equal(x.gardee,null);
 }
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.heure+=3599e3;x.jeton=()=>{throw new TypeError('Failed to fetch')};await assert.rejects(x.api.access(),TypeError);assert.equal(x.api.signedIn(),true);
});
test('session finie : la lecture continue sans compte, un geste demande de se reconnecter',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.heure+=3599e3;x.jeton=()=>response({},400);x.reste=()=>response({posts:[1]});
 assert.deepEqual(await x.api.tawfeex('fil',{mode:'recents'}),{posts:[1]});assert.equal(x.appels.at(-1).headers.Authorization,undefined);const n=x.appels.length;await assert.rejects(x.api.tawfeex('aimer',{id:t}),e=>e.code==='session');assert.equal(x.appels.length,n);
 const y=serveur();await y.api.signIn('a@example.invalid','not-real');y.heure+=3599e3;y.jeton=()=>response({},400);const avant=y.appels.length;await assert.rejects(y.api.tawfeex('publier',{k:'p'}),e=>e.code==='session');assert.equal(y.appels.length-avant,1,'rien ne part sans session');
});
test('session finie : ce qui n’est qu’à soi ne se relit pas en visiteur',async()=>{
 for(const mode of ['gardes','miens','suivis']){
  const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.heure+=3599e3;x.jeton=()=>response({},400);x.reste=()=>response({posts:[]});const n=x.appels.length;
  await assert.rejects(x.api.tawfeex('fil',{mode}),e=>e.code==='session',mode);assert.equal(x.appels.length-n,1,'une seule demande : le renouvellement');await assert.rejects(x.api.tawfeex('fil',{mode}),e=>e.code==='session');
 }
});
test('une moitié d’émoji ne fait plus refuser tout l’envoi',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');await x.api.tawfeex('repondre',{id:t,x:'Merci \ud83d',c:'\ude00 page 3, 😀'});
 assert.deepEqual(x.appels.at(-1).body.p_data,{id:t,x:'Merci ',c:' page 3, 😀'});
});
test('bloquer deux fois, parce que la première réponse s’est perdue : c’est fait, pas une erreur',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.reste=()=>response({code:'23505'},409);assert.equal(await x.api.block(b),null);
 x.reste=()=>response({code:'42501'},403);await assert.rejects(x.api.block(b),e=>e.status===403);
});
test('la durée d’une session se compte depuis son arrivée : une montre déréglée ne trompe personne',async()=>{
 const x=serveur();x.heure=4e12;await x.api.signIn('a@example.invalid','not-real');x.heure+=3500e3;await x.api.access();assert.equal(renouvellements(x),0);x.heure+=60e3;await x.api.access();assert.equal(renouvellements(x),1);
});
test('reprendre une session gardée : une coupure la garde, un refus l’oublie',async()=>{
 const x=serveur();x.jeton=()=>response({},503);await assert.rejects(x.api.resume('refresh-gardee'));assert.equal(x.gardee,'rien');x.jeton=()=>response({},400);await assert.rejects(x.api.resume('refresh-gardee'));assert.equal(x.gardee,null);
 for(const v of ['','court','avec espace long',null])await assert.rejects(x.api.resume(v),e=>e.code==='missing_session');
});
test('le code reçu par e-mail ouvre la session : on ne redemande pas le mot de passe',async()=>{
 const x=serveur();x.reste=r=>r.path.endsWith('/verify')?response({access_token:'acces',refresh_token:'refresh-inscription',expires_in:3600,user:{id:a,email:'A@example.invalid'}}):response({email:'a@example.invalid'});
 assert.deepEqual(await x.api.confirmEmail(' a@example.invalid ','123456'),{id:a});assert.deepEqual(x.appels[0].body,{type:'email',email:'a@example.invalid',token:'123456'});assert.equal(x.gardee,'refresh-inscription');assert.equal(await x.api.courriel(),'a@example.invalid');
 for(const code of ['12345','abcdef','123456789'])await assert.rejects(x.api.confirmEmail('a@example.invalid',code),e=>e.code==='otp_expired');
});
test('écrire à quelqu’un : on cherche la conversation sans en créer une vide',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');assert.equal(await x.api.findThread(b),null);assert.equal(x.appels.at(-1).method,'GET');assert.equal(x.appels.filter(r=>r.path.endsWith('/direct_threads')&&r.method==='POST').length,0);
 x.reste=()=>response([{id:t}]);assert.equal((await x.api.findThread(b)).id,t);await x.api.messages(t,{n:8});assert.equal(x.appels.at(-1).body.p_limit,8);await x.api.messages(t,{n:900});assert.equal(x.appels.at(-1).body.p_limit,50);await x.api.messages(t);assert.equal(x.appels.at(-1).body.p_limit,50);
});
test('un envoi de fichier s’arrête quand on le demande',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');const nom=a+'/'+t+'.webp',photo=new Blob(['x'],{type:'image/webp'}),arret=new AbortController();
 x.reste=r=>new Promise((_,non)=>{const fin=()=>non(Object.assign(new Error('arrêt'),{name:'AbortError'}));if(r.signal.aborted)fin();r.signal.addEventListener('abort',fin)});
 const p=x.api.deposer(nom,photo,arret.signal);setTimeout(()=>arret.abort(),20);await assert.rejects(p,e=>e.name==='AbortError');await assert.rejects(x.api.deposer(nom,photo,arret.signal),e=>e.name==='AbortError');
});
test('le serveur donne sa raison en un mot, jamais une phrase technique',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.reste=()=>response({code:'P0001',message:'limite-jour'},400);await assert.rejects(x.api.tawfeex('publier',{}),e=>e.raison==='limite-jour'&&e.code==='P0001');
 x.reste=()=>response({code:'P0001',message:'relation "x" does not exist'},400);await assert.rejects(x.api.tawfeex('publier',{}),e=>e.raison==='');
});
// ---- Les comptes d'exemple ----
const EX='00000000-0000-4000-8000-000000000005';
test('entrer dans un autre compte garde le sien ouvert, et le jeton rendu y ramène',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');const mien=x.gardee,bon=x.jeton;
 x.jeton=()=>response({access_token:'tokenexemple',refresh_token:'refreshexemple',expires_in:3600,user:{id:EX}});
 const r=await x.api.passer({email:'e@essai.invalid',password:'un-long-mot-de-passe'});assert.deepEqual(r,{id:EX,avant:mien});assert.equal(x.api.userId(),EX);assert.equal(x.gardee,'refreshexemple');
 assert.ok(!x.appels.some(q=>q.path==='/auth/v1/logout'),'la session quittée reste ouverte');assert.deepEqual(x.appels.at(-1).body,{email:'e@essai.invalid',password:'un-long-mot-de-passe'});assert.equal(x.appels.at(-1).params.get('grant_type'),'password');assert.equal(x.appels.at(-1).headers.Authorization,undefined);
 // Le retour : le jeton gardé ouvre la session, celle de l'exemple se ferme sur le serveur.
 x.jeton=bon;const b=await x.api.passer({refresh:r.avant},{fermer:true});assert.equal(b.id,a);assert.equal(x.api.userId(),a);await new Promise(f=>setTimeout(f,5));
 const jeton=x.appels.findLast(q=>q.path==='/auth/v1/token'),adieu=x.appels.findLast(q=>q.path==='/auth/v1/logout');assert.equal(jeton.params.get('grant_type'),'refresh_token');assert.deepEqual(jeton.body,{refresh_token:mien});
 assert.equal(adieu.params.get('scope'),'local');assert.equal(adieu.headers.Authorization,'Bearer tokenexemple');
});
test('un passage refusé ou coupé ne change rien : on reste dans son compte',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');const gardee=x.gardee;
 for(const j of [()=>response({error_code:'invalid_credentials'},400),()=>response({},503),()=>{throw new TypeError('Failed to fetch')},()=>response({})]){
  x.jeton=j;await assert.rejects(x.api.passer({email:'e@essai.invalid',password:'x'}));assert.equal(x.api.userId(),a);assert.equal(x.gardee,gardee);
 }
 const n=x.appels.length;for(const refresh of ['','court','avec espace long',null])await assert.rejects(x.api.passer({refresh}),e=>e.code==='missing_session');assert.equal(x.appels.length,n,'un jeton illisible ne part pas');
});
test('se déconnecter pendant un passage l’emporte : l’autre compte ne s’ouvre pas après coup',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');let livrer;x.jeton=()=>new Promise(f=>{livrer=()=>f(response({access_token:'tokenexemple',refresh_token:'refreshexemple',expires_in:3600,user:{id:EX}}))});
 const p=x.api.passer({email:'e@essai.invalid',password:'x'});await new Promise(f=>setTimeout(f,5));await x.api.signOut();livrer();await assert.rejects(p);assert.equal(x.api.signedIn(),false);assert.equal(x.gardee,null);
 await new Promise(f=>setTimeout(f,5));assert.equal(x.appels.at(-1).path,'/auth/v1/logout');assert.equal(x.appels.at(-1).headers.Authorization,'Bearer tokenexemple');
});
test('un renouvellement en cours au moment du passage : c’est le jeton neuf qui est rendu',async()=>{
 const x=serveur();await x.api.signIn('a@example.invalid','not-real');x.heure+=3599e3;let livrer;const bon=x.jeton;
 x.jeton=r=>r.params.get('grant_type')==='refresh_token'?new Promise(f=>{livrer=()=>f(response({access_token:'token2',refresh_token:'refreshneuf00',expires_in:3600,user:{id:a}}))}):response({access_token:'tokenexemple',refresh_token:'refreshexemple',expires_in:3600,user:{id:EX}});
 const lecture=x.api.access().catch(()=>{});await new Promise(f=>setTimeout(f,5));const p=x.api.passer({email:'e@essai.invalid',password:'x'});await new Promise(f=>setTimeout(f,5));livrer();const r=await p;await lecture;assert.equal(r.avant,'refreshneuf00');assert.equal(x.api.userId(),EX);x.jeton=bon;
});
test('une réponse destinée au compte qu’on vient de quitter ne dit rien ; deux refus ensemble disent la même chose',async()=>{
 // Le geste part, on change de compte, puis le serveur répond ou refuse : dans les deux cas, ce n'est plus pour personne.
 for(const fin of [()=>response({ok:true}),()=>response({code:'42501'},403),()=>response({},401)]){
  const x=serveur();await x.api.signIn('a@example.invalid','not-real');let livrer;x.reste=()=>new Promise(f=>{livrer=()=>f(fin())});const geste=x.api.tawfeex('aimer',{});await new Promise(f=>setTimeout(f,5));
  x.jeton=()=>response({access_token:'tokenexemple',refresh_token:'refreshexemple',expires_in:3600,user:{id:EX}});await x.api.passer({email:'e@essai.invalid',password:'x'});livrer();await assert.rejects(geste,/^Error: Session terminée$/);
 }
 // La session est finie sur le serveur : les deux demandes le disent, aucune ne parle d'autre chose.
 const y=serveur();await y.api.signIn('a@example.invalid','not-real');y.jeton=()=>response({},400);y.reste=()=>response({},401);
 const l=await Promise.allSettled([y.api.access(),y.api.profile()]);assert.deepEqual(l.map(r=>r.reason?.code),['session','session']);assert.equal(y.gardee,null);
});
test('un compte d’exemple garde sa mention, quel que soit le nom choisi ; un vrai nom ne change pas',async()=>{
 const x=serveur(),entree={directory_visible:true,languages:['Français'],bio:''},recu=[];x.jeton=()=>response({access_token:'t',refresh_token:'refreshexemple',expires_in:3600,user:{id:EX}});await x.api.signIn('e@essai.invalid','x');
 let ligne=null;x.reste=r=>{if(r.method==='GET')return response(ligne?[ligne]:[]);recu.push(r.body.display_name);ligne={user_id:EX,...ligne,...r.body};return response([ligne])};
 assert.equal((await x.api.saveProfile({...entree,display_name:'Awa Ndoye'})).display_name,'Awa Ndoye');assert.equal(recu.at(-1),'Awa Ndoye · Exemple');assert.equal((await x.api.profile()).display_name,'Awa Ndoye');
 await x.api.saveProfile({...entree,display_name:'😀'.repeat(100)});assert.equal(Array.from(recu.at(-1)).length,100);assert.ok(recu.at(-1).endsWith('😀 · Exemple'));
 const y=serveur();await y.api.signIn('a@example.invalid','x');y.reste=r=>r.method==='GET'?response([{user_id:a,display_name:'Mon nom · Exemple'}]):response([{user_id:a,...r.body}]);
 assert.equal((await y.api.profile()).display_name,'Mon nom · Exemple');assert.equal((await y.api.saveProfile({...entree,display_name:'Khady'})).display_name,'Khady');
});
test('les images des exemples se lisent sur place ; aucune autre adresse ne passe',()=>{
 const {api}=serveur();for(const n of ['exemples/bazin.webp','exemples/mer.m4a','exemples/magnetophone.mp4','exemples/tapis-priere.webp'])assert.equal(api.adresse(n),n);
 for(const n of ['exemples/../index.html','exemples/a/b.webp','exemples/Bazin.webp','exemples/x.html','/exemples/x.webp','autre/x.webp','exemples/x.webp?a=1','exemples/.webp','exemples/x.webp\n'])assert.throws(()=>api.adresse(n),/Fichier invalide/,n);
});
