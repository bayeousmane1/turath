// Production client + real isolated local Supabase Auth + captured SMTP.
// Never read a project token from the environment, log a code, or contact the public project.
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createCommunityApi} from '../client/community-api.mjs';
import {tawfeex} from './tawfeex.mjs';
import {exemples} from './exemples.mjs';

const config=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));
const key=config.PUBLISHABLE_KEY||config.ANON_KEY;
assert(typeof key==='string'&&key.length>15,'No local publishable key');
const email=`lecture-${randomBytes(8).toString('hex')}@example.com`;
const pwd=()=>randomBytes(18).toString('hex')+'!aA9';
const old=pwd(),next=pwd();
let detour=null; // Remplace un chemin en route, pour demander au serveur ce que le client refuse déjà.
const client=()=>createCommunityApi('https://localtest.supabase.co','sb_publishable_isolated',{
 fetcher:(url,opts)=>{
  const u=new URL(url);
  assert(u.origin==='https://localtest.supabase.co'&&(
   u.pathname.startsWith('/auth/v1/')||u.pathname==='/rest/v1/rpc/community_access'||
   u.pathname.startsWith('/storage/v1/object/tawfeex')||
   ['/rest/v1/rpc/tawfeex','/rest/v1/account_removal_requests','/rest/v1/rpc/community_forum','/rest/v1/rpc/community_market','/rest/v1/community_profiles',
    '/rest/v1/direct_threads','/rest/v1/direct_messages','/rest/v1/rpc/list_thread_messages',
    '/rest/v1/community_blocks','/rest/v1/thread_preferences'].includes(u.pathname)));
  const dest='http://127.0.0.1:54321'+(detour?detour(u.pathname):u.pathname)+u.search;
  return fetch(dest,{...opts,headers:{...opts.headers,apikey:key},redirect:'error'});
 }
});
const api=client();
async function mail(path){
 const r=await fetch('http://127.0.0.1:54324/api/v1/'+path,{redirect:'error',signal:AbortSignal.timeout(3000)});
 assert(r.ok,'Local Mailpit unavailable ('+r.status+')');
 return r.json();
}
async function code(type,recipient=email){
 for(let attempt=0;attempt<30;attempt++){
  const inbox=await mail('messages');
  const message=inbox.messages.find(m=>m.Subject==='TURATH '+type&&m.To.some(to=>to.Address===recipient));
  if(message){
   const data=await mail('message/'+encodeURIComponent(message.ID));
   const token=data.HTML.match(/<strong[^>]*>\s*(\d{6,8})\s*<\/strong>/i);
   assert(token,'Expected a numeric code in the application template');
   return token[1];
  }
  await delay(500);
 }
 throw Error('Timed out waiting for local '+type+' email');
}
await api.signUp(email,old);
const confirmation=await code('confirmation');
console.log('PASS captured registration via isolated SMTP');
await api.confirmEmail(email,confirmation);
await api.signIn(email,old);
if((await api.mfaFactors()).length===0){
 const draft=await api.enrollTotp();
 if(!draft.id||!draft.totp?.qr_code)throw Error('Missing isolated QR response');
 await api.discardPendingTotp(draft.id);
 if((await api.mfaFactors()).length)throw Error('Unconfirmed enrollment was not removed');
 console.log('PASS isolated Auth enrollment and cancellation without activating a factor');
}
await api.signOut();
console.log('PASS verified registration and signed in with password');
await delay(1500);
await api.requestSignIn(email);
const loginProof=await code('magic_link');
await api.signInCode(email,loginProof);
assert.equal((await api.access()).member,false);
await api.signOut();
await assert.rejects(api.signInCode(email,loginProof));
console.log('PASS isolated sign-in by email, active session, invitation unchanged and single use');
await delay(1600);
await api.requestRecovery(email);
const recovery=await code('recovery');
console.log('PASS captured password recovery via isolated SMTP');
await api.resetPassword(email,recovery,next);
await api.signIn(email,next);
assert.equal((await api.access()).member,false);
assert.equal(await api.myRemoval(),null);
assert.equal((await api.requestRemoval()).status,'pending');
assert.equal((await api.myRemoval()).user_id,api.userId());
assert.equal((await api.requestRemoval()).user_id,api.userId());
await assert.rejects(api.pendingRemovals(),/vérification/);
await api.cancelRemoval();
assert.equal(await api.myRemoval(),null);
console.log('PASS authenticated REST request, retry and withdrawal without a community invitation');
await api.signOut();
console.log('PASS updated password, signed in and closed the session');

// Real Auth and PostgREST for two isolated users, never a production mail service.
const viewer=client(),recipient='buyer-'+randomBytes(8).toString('hex')+'@example.com',pw=pwd();
await viewer.signUp(recipient,pw);
await viewer.confirmEmail(recipient,await code('confirmation',recipient));
await viewer.signIn(recipient,pw);
await api.signIn(email,next);
for(const [user,name] of [[api,'Vendeur test'],[viewer,'Lecteur test']]){
 assert.equal(await user.market('join'),true);
 assert.equal((await user.access()).member,true);
 const profile=await user.saveProfile({display_name:name,directory_visible:true});
 assert.equal(profile.display_name,name);
}
const item=await api.market('post',{net:3000,stock:1,title:'Exemple',body:'Essai isolé',rights:true});
assert.equal((await api.market('feed',{mode:'mine'}))[0].id,item.id);
assert.deepEqual(await viewer.market('feed'),[]);
await assert.rejects(viewer.market('approve',{id:item.id,margin:300}));
console.log('PASS real PostgREST user enrolment, profiles, publication and separation before approval');
// Cross-check the browser journeys over real local Auth and PostgREST.
const rules=await api.forum('rules');
assert.equal(rules.policy,'instant');
assert.equal(rules.basis_points,0);
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const draft={kind:'book',title:'Atelier des manuscrits',topic:'Histoire',body:'Exemple pour la librairie',net:5250,stock:1,total:5250,rights:true,media:[dot]};
const book=await api.forum('post',draft);
assert.equal(book.state,'published');
const otherBook=await api.forum('post',{...draft,net:2500,total:2500,title:'Deuxième volume',media:[]});
const offers=await viewer.forum('feed',{mode:'books',sort:'price',topic:'Histoire',available:true});
assert.deepEqual(offers.map(x=>x.id),[otherBook.id,book.id]);
const one=id=>viewer.forum('feed',{mode:'one',id});
const picks=await Promise.all(offers.map(x=>one(x.id)));
assert.deepEqual(picks.map(r=>r[0].total),[2500,5250]);
assert.deepEqual(await viewer.market('media',{id:book.id}),[dot]);
for(const action of ['like','save'])await viewer.market(action,{id:book.id,on:true});
await viewer.forum('follow',{author:api.userId(),on:true});
assert.equal((await viewer.forum('feed',{mode:'following'})).length,2);
assert.equal((await viewer.forum('feed',{mode:'saved'}))[0].likes,1);
const q=await viewer.forum('post',{kind:'question',title:'Quelle édition ?',body:'Quelle traduction est utilisée ?',net:0,total:0,stock:0,rights:true});
const response=await api.forum('answer',{id:q.id,body:'Une édition bilingue.',citation:'Volume I, p. 12'});
assert.equal((await viewer.forum('feed',{mode:'activity'}))[0].id,q.id);
for(const action of ['vote','choose'])await viewer.forum(action,{id:q.id,answer:response.answer,on:true});
const rows=await viewer.forum('answers',{id:q.id});
assert.equal(rows[0].votes,1);assert.equal(rows[0].chosen,true);
console.log('PASS member feed, photos, price comparison, subscriptions, likes, saves, answers, activity and votes');
const orderReq={id:book.id,total:draft.total};
await viewer.market('reserve',orderReq);
assert.equal((await one(book.id))[0].stock,0);
await assert.rejects(viewer.market('reserve',orderReq));
const orders=await viewer.market('orders');
assert.equal(orders[0].post,book.id);
const step={id:book.id,order:orders[0].id};
await api.market('accept',step);
await api.market('deliver',step);
await viewer.market('complete',step);
assert.equal((await api.market('orders'))[0].state,'completed');
console.log('PASS reservation, stock exclusion, handover and buyer confirmation without any payment provider');
const thread=await viewer.openThread(api.userId());
await viewer.setThreadPrefs(thread.id,{archived:false});
const first=await viewer.send(thread.id,'Ce livre est-il disponible ?');
assert.equal((await api.messages(thread.id))[0].id,first.id);
const answer=await api.send(thread.id,'Oui, un exemplaire.',undefined,{replyTo:first.id});
assert.equal((await viewer.messages(thread.id))[0].id,answer.id);
await viewer.block(api.userId());
await assert.rejects(api.send(thread.id,'Bloqué'));
assert.deepEqual(await one(book.id),[]);
assert.deepEqual(await viewer.market('media',{id:book.id}),[]);
await viewer.unblock(api.userId());
await api.market('withdraw',{id:book.id});
await api.market('withdraw',{id:otherBook.id});
await viewer.market('withdraw',{id:q.id});
assert.deepEqual(await one(book.id),[]);
await api.market('withdraw',{id:item.id});
await Promise.all([viewer.signOut(),api.signOut()]);
console.log('PASS real buyer to seller chat, reply, blocking, withdrawal and sign out');

// Exercise Supabase's own link format on another isolated mailbox.
// Substitute only the test service origin mapped by the client above.
// Never navigate to the link and never log message bodies or proofs.
await delay(1600);
await viewer.requestSignIn(recipient);
await code('magic_link',recipient);
const inbox=await mail('messages');
const envelope=inbox.messages.find(m=>m.Subject==='TURATH magic_link'&&m.To.some(to=>to.Address===recipient));
const html=(await mail('message/'+encodeURIComponent(envelope.ID))).HTML;
const href=html.match(/<a href="([^"]+)">Sign in<\/a>/i)?.[1];
assert(href,'Button absent from the local test message');
const proofURL=new URL(href.replaceAll('&amp;','&'));
assert.equal(proofURL.pathname,'/auth/v1/verify');
assert.equal(proofURL.searchParams.get('type'),'magiclink');
const pasted='https://localtest.supabase.co'+proofURL.pathname+proofURL.search;
await viewer.signInCode(recipient,pasted);
assert.equal((await viewer.access()).member,true);
await viewer.signOut();
await assert.rejects(viewer.signInCode(recipient,pasted));
console.log('PASS native Supabase Sign in link from Mailpit, direct exchange without redirect and one use');

// Tawfeex par-dessus : ses vraies fonctions, le vrai service de fichiers, et un visiteur sans compte.
execFileSync('python3',['check_schema.py','tawfeex'],{stdio:'inherit'});
await viewer.signIn(recipient,pw);await api.signIn(email,next);
await tawfeex({vendeur:api,lecteur:viewer,visiteur:client(),
 lire:adresse=>fetch(adresse.replace('https://localtest.supabase.co','http://127.0.0.1:54321'),{redirect:'error',signal:AbortSignal.timeout(8000)}),
 detourner:async(f,action)=>{detour=f;try{return await action()}finally{detour=null}}});
// Les comptes d'exemple, avec une administratrice qui a une vraie vérification en deux étapes.
execFileSync('python3',['check_schema.py','exemples'],{stdio:'inherit'});
const equipe=client(),adresse='equipe-'+randomBytes(8).toString('hex')+'@example.com',mot=pwd();
await equipe.signUp(adresse,mot);await equipe.confirmEmail(adresse,await code('confirmation',adresse));await equipe.signIn(adresse,mot);
execFileSync('python3',['check_schema.py','equipe',equipe.userId()],{stdio:'inherit'});
await exemples({equipe,membre:viewer,visiteur:client(),nouveau:client()});
await Promise.all([viewer.signOut(),api.signOut()]);
// Les parcours finis, la base se vide et chaque module repasse ses propres contrôles.
execFileSync('python3',['check_schema.py','controles'],{stdio:'inherit'});
