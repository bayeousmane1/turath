/* Khatm Kamil : règles d'un Kamil, pour le mode sans Internet et les essais.
   server/sql/community-kamil.sql applique les mêmes règles en ligne ; concorde.cjs vérifie que les deux répondent pareil.
   Une part est un intervalle de versets [a, b] d'un tour n. Statut : 0 libre, 1 en lecture, 2 terminée. */
const KamilMoteur=(KC=>{'use strict';
const SIGNES='ABCDEFGHJKMNPQRSTUVWXYZ23456789',MAX=20000;
const non=e=>({e});
const texte=(s,n)=>String(s??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const lien=s=>/https?:|www\.|\.[a-z]{2,}\//i.test(s);
const jeton=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{22,64}$/.test(s);
function creer(d,now=Date.now(),alea=Math.random){
 const s=d.s,total=KC.TOTAL[d.r],t=texte(d.t,60);
 if(!total||!Object.hasOwn(KC.MODES,d.m)||!Array.isArray(s)||s.length<2||s.length>1000||s[0]!==1||s.some((x,i)=>!Number.isInteger(x)||x>total||i&&x<=s[i-1])
  ||!Number.isInteger(d.g)||d.g<0||d.g>1000||t.length<2||lien(t)||!jeton(d.admin))return non('bad');
 const K={c:Array.from({length:6},()=>SIGNES[Math.floor(alea()*SIGNES.length)]).join(''),admin:d.admin,t,r:d.r,m:d.m,s:s.slice(),g:d.g,o:1,z:0,note:'',v:1,l:1,ne:now,debut:0,rd:[],dev:{},lec:0};
 ouvrir(K);return K;
}
function ouvrir(K){
 K.rd.push({n:K.rd.length+1,p:K.s.map((a,i)=>({a,b:(K.s[i+1]||KC.TOTAL[K.r]+1)-1,st:0,passe:[]}))});K.l++;
}
const complet=r=>r.p.every(x=>x.st===2);
const libres=K=>{for(const r of K.rd){const p=r.p.filter(x=>!x.st);if(p.length)return[r,p]}return null};
// Un nouveau tour s'ouvre dès que la dernière part libre est prise, si l'objectif le permet.
const nombre=K=>K.rd.reduce((n,r)=>n+r.p.length,0);
const suite=K=>{if(K.o&&!libres(K)&&(K.g===0||K.rd.length<K.g)&&nombre(K)+K.s.length<=MAX)ouvrir(K)};
const bouge=(K,forme)=>{K.v++;if(forme)K.l++};
function lire(K,d,now){
 const same=d.v===K.v,forme=d.l===K.l,chef=d.admin===K.admin;
 const n=Object.values(K.dev).filter(t=>now-t<90000).length,o={v:K.v,l:K.l,n};
 if(!same){
  let rd=K.rd.filter(r=>!complet(r));const k=K.rd.length-rd.length;if(!rd.length)rd=K.rd.slice(-1);
  const dates=K.rd.flatMap(r=>r.p.map(x=>x.d||0)),finie=k===K.rd.length;
  Object.assign(o,{c:K.c,t:K.t,r:K.r,m:K.m,g:K.g,o:K.o,z:K.z,note:K.note,k,el:K.debut?Math.round(((finie?Math.max(...dates):now)-K.debut)/1000):0,
   lec:K.z?K.lec:finie?lecteurs(K):0,rd:rd.map(r=>[r.n,forme?null:r.p.every((x,i)=>x.a===K.s[i])&&r.p.length===K.s.length?0:r.p.map(x=>x.a),r.p.map(x=>x.st).join('')])});
  if(!forme)o.s=K.s.slice();
  if(jeton(d.dev))o.me=K.rd.flatMap(r=>r.p.filter(x=>x.h===d.dev).map(x=>[r.n,x.a,x.b,x.st]));
 }
 if(chef&&(!same||d.w===1))o.who=K.rd.flatMap(r=>r.p.filter(x=>x.st===1||x.st===2&&x.nom).map(x=>[r.n,x.a,x.st,x.nom||'',Math.round((now-x.t)/1000),x.h?Math.round((now-(x.vu||x.t))/1000):-1,x.pos||0]));
 return o;
}
// Téléphones distincts, plus les prénoms notés par l'organisateur pour ceux qui n'en ont pas.
const lecteurs=K=>{const p=K.rd.flatMap(r=>r.p.filter(x=>x.st===2));return new Set(p.filter(x=>x.h).map(x=>x.h)).size+new Set(p.filter(x=>!x.h&&x.nom).map(x=>x.nom.toLowerCase())).size};
function agir(K,action,d,now=Date.now(),alea=Math.random){
 d=d||{};
 if(!K||d.c!==K.c)return non('code');
 if(action==='delete')return d.admin===K.admin?{gone:1}:non('admin');
 const part=()=>{const r=K.rd.find(x=>x.n===d.n);return r&&r.p.find(x=>x.a===d.a)};
 const dans=()=>{const r=K.rd.find(x=>x.n===d.n);return r?r.p.filter(x=>x.a>=d.a&&x.b<=d.b):[]};
 const rend=(x={})=>({...x,...lire(K,d,now)});
 if(action==='state'){
  if(jeton(d.dev)&&!K.z){
   if(now-(K.dev[d.dev]||0)>20000)K.dev[d.dev]=now;
   for(const r of K.rd)for(const x of r.p)if(x.h===d.dev&&x.st===1){x.vu=now;if(Number.isInteger(d.pos)&&d.pos>=x.a&&d.pos<=x.b)x.pos=d.pos}
  }
  return rend();
 }
 if(['give','mark','cut','open','goal','edit','free','close'].includes(action)){
  if(d.admin!==K.admin)return non('admin');
  if(K.z)return non('closed');
 }else{
  if(!jeton(d.dev))return non('bad');
  if(K.z)return non('closed');
 }
 switch(action){
  case'take':{
   const deja=d.q&&K.rd.flatMap(r=>r.p.map(x=>[r,x])).find(([,x])=>x.h===d.dev&&x.q===d.q);
   if(deja)return rend({part:[deja[0].n,deja[1].a,deja[1].b]});
   if(!K.o)return non('paused');
   if(K.rd.reduce((n,r)=>n+r.p.filter(x=>x.h===d.dev&&x.st===1).length,0)>=10)return non('many');
   let r,x;
   if(d.a){r=K.rd.find(y=>d.n?y.n===d.n:y.p.some(z=>z.a===d.a&&!z.st));x=r&&r.p.find(z=>z.a===d.a&&!z.st);if(!x)return non('taken')}
   else{const l=libres(K);if(!l)return non('none');r=l[0];x=l[1][Math.floor(alea()*l[1].length)]}
   Object.assign(x,{st:1,h:d.dev,nom:texte(d.nom,24),q:texte(d.q,40),t:now,vu:now,pos:0});K.debut=K.debut||now;
   suite(K);bouge(K);return rend({part:[r.n,x.a,x.b]});
  }
  case'done':{
   const l=dans();if(!l.length)return non('bad');
   const m=l.filter(x=>x.st!==2&&(x.st===1&&x.h===d.dev||x.passe.includes(d.dev)));
   if(!m.length)return l.every(x=>x.st===2)?rend():non('lost');
   for(const x of m)Object.assign(x,{st:2,h:d.dev,d:now,nom:x.st===1&&x.h===d.dev?x.nom:''});
   bouge(K);return rend();
  }
  case'undo':{
   const m=dans().filter(x=>x.st===2&&x.h===d.dev&&now-x.d<900000);if(!m.length)return non('lost');
   for(const x of m)Object.assign(x,{st:1,d:0,vu:now});bouge(K);return rend();
  }
  case'back':{
   const x=part();if(!x||x.st!==1||x.h!==d.dev)return non('lost');
   if(d.at===undefined||d.at===null)Object.assign(x,{st:0,h:null,nom:'',q:'',pos:0,passe:[...x.passe,d.dev]});
   else{
    if(!Number.isInteger(d.at)||d.at<x.a||d.at>x.b)return non('bad');
    const r=K.rd.find(y=>y.n===d.n),b=x.b;Object.assign(x,{st:2,d:now,b:d.at});
    if(d.at<b)r.p.splice(r.p.indexOf(x)+1,0,{a:d.at+1,b,st:0,passe:[]});
   }
   bouge(K,d.at!==undefined&&d.at!==null);return rend();
  }
  case'name':{for(const x of K.rd.flatMap(r=>r.p))if(x.h===d.dev&&x.st===1)x.nom=texte(d.nom,24);return rend()}
  case'give':{const x=part();if(!x||x.st)return non('taken');Object.assign(x,{st:1,h:null,nom:texte(d.nom,24),q:'',t:now,pos:0});K.debut=K.debut||now;suite(K);bouge(K);return rend()}
  case'mark':{
   const x=part();if(!x||![0,1,2].includes(d.st))return non('bad');
   if(d.st===0)Object.assign(x,{st:0,passe:x.h?[...x.passe,x.h]:x.passe,h:null,nom:'',q:'',pos:0,d:0});
   else{Object.assign(x,{t:x.st?x.t:now,st:d.st,d:d.st===2?now:0});K.debut=K.debut||now;suite(K)}
   bouge(K);return rend();
  }
  case'cut':{
   if(!Array.isArray(d.s)||!d.s.length||d.s.length>1000||d.s.some(x=>!Number.isInteger(x)))return non('bad');
   const total=nombre(K);let ajout=0;
   for(const r of K.rd){const o=[];for(const x of r.p){const c=x.st?[]:[...new Set(d.s)].filter(y=>y>x.a&&y<=x.b).sort((a,b)=>a-b);ajout+=c.length;
    if(!c.length)o.push(x);else[x.a,...c].forEach((a,i,t)=>o.push({a,b:(t[i+1]||x.b+1)-1,st:0,passe:x.passe.slice()}))}r.neuf=o}
   if(!ajout||total+ajout>MAX){for(const r of K.rd)delete r.neuf;return non('bad')}
   for(const r of K.rd){r.p=r.neuf;delete r.neuf}bouge(K,true);return rend();
  }
  case'open':K.o=d.o?1:0;suite(K);bouge(K);return rend();
  case'goal':if(!Number.isInteger(d.g)||d.g<0||d.g>1000||d.g&&d.g<K.rd.length)return non('bad');K.g=d.g;suite(K);bouge(K);return rend();
  case'edit':{const t=d.t===undefined?K.t:texte(d.t,60),n=d.note===undefined?K.note:texte(d.note,140);if(t.length<2||lien(t)||lien(n))return non('bad');K.t=t;K.note=n;bouge(K);return rend()}
  case'free':{
   if(!Number.isInteger(d.min)||d.min<5)return non('bad');let c=0;
   for(const x of K.rd.flatMap(r=>r.p))if(x.st===1&&x.h&&now-(x.vu||x.t)>=d.min*60000){Object.assign(x,{st:0,passe:[...x.passe,x.h],h:null,nom:'',q:'',pos:0});c++}
   if(c)bouge(K);return rend({nb:c});
  }
  // Fin : prénoms et jetons d'appareil sont effacés, seuls les totaux restent.
  case'close':K.lec=lecteurs(K);K.z=1;K.o=0;K.dev={};for(const x of K.rd.flatMap(r=>r.p))Object.assign(x,{h:null,nom:'',q:'',pos:0,passe:[]});bouge(K);return rend();
 }
 return non('bad');
}
/* Un ou plusieurs Kamils sur un même appareil, avec les mêmes demandes et réponses que le serveur en ligne. */
const service=(tous,now=Date.now,alea=Math.random)=>(action,d)=>{
 d=d||{};
 if(action==='new'){
  let K=Object.values(tous).find(x=>x.admin===d.admin);
  if(!K){do K=creer(d,now(),alea);while(!K.e&&tous[K.c]);if(K.e)return K;tous[K.c]=K}
  return lire(K,{admin:K.admin},now());
 }
 const K=Object.hasOwn(tous,d.c)?tous[d.c]:null,r=agir(K,action,d,now(),alea);if(r.gone)delete tous[d.c];return r;
};
return{creer,agir,service};
})(typeof KC==='undefined'?require('./commun.js'):KC);
if(typeof module!=='undefined')module.exports=KamilMoteur;
