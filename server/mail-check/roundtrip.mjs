// Production client + real isolated local Supabase Auth + captured SMTP.
// Never read a project token from the environment, log a code, or contact the public project.
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createCommunityApi} from '../client/community-api.mjs';

const config=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));
const key=config.PUBLISHABLE_KEY||config.ANON_KEY;
assert(typeof key==='string'&&key.length>15,'No local publishable key');
const email=`lecture-${randomBytes(8).toString('hex')}@example.com`;
const pwd=()=>randomBytes(18).toString('hex')+'!aA9';
const old=pwd(),next=pwd();
const api=createCommunityApi('https://localtest.supabase.co','sb_publishable_isolated',{
 fetcher:(url,opts)=>{
  const u=new URL(url);
  assert(u.origin==='https://localtest.supabase.co'&&(
   u.pathname.startsWith('/auth/v1/')||u.pathname==='/rest/v1/rpc/community_access'||
   u.pathname==='/rest/v1/account_removal_requests'));
  const dest='http://127.0.0.1:54321'+u.pathname+u.search;
  return fetch(dest,{...opts,headers:{...opts.headers,apikey:key},redirect:'error'});
 }
});
async function mail(path){
 const r=await fetch('http://127.0.0.1:54324/api/v1/'+path,{redirect:'error',signal:AbortSignal.timeout(3000)});
 assert(r.ok,'Local Mailpit unavailable ('+r.status+')');
 return r.json();
}
async function code(type){
 for(let attempt=0;attempt<30;attempt++){
  const inbox=await mail('messages');
  const message=inbox.messages.find(m=>m.Subject==='TURATH '+type&&m.To.some(to=>to.Address===email));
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
