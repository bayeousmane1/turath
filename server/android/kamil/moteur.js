/* Khatm Kamil : règles d'un Kamil, pour le mode sans Internet et les essais.
   server/sql/community-kamil.sql applique les mêmes règles en ligne ; concorde.cjs vérifie que les deux répondent pareil.
   Une part est un intervalle de versets [a, b] d'un tour n. Statut : 0 libre, 1 en lecture, 2 terminée, 3 demandée (attend l'accord de l'organisateur). */
const KamilMoteur=(KC=>{'use strict';
const SIGNES='ABCDEFGHJKMNPQRSTUVWXYZ23456789',MAX=20000;
const non=e=>({e});
const texte=(s,n)=>[...String(s??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()].slice(0,n).join('');
const numero=s=>{const t=String(s??'').slice(0,40).replace(/[^0-9+]/g,'');return/^\+?\d{6,15}$/.test(t)?t:''};
const lien=s=>/https?:|www\.|\.[a-z]{2,}\//i.test(s);
const jeton=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{22,64}$/.test(s);
function creer(d,now=Date.now(),alea=Math.random){
 const s=d.s,total=KC.TOTAL[d.r],t=texte(d.t,60);
 if(!total||!Object.hasOwn(KC.MODES,d.m)||!Array.isArray(s)||s.length<2||s.length>1000||s[0]!==1||s.some((x,i)=>!Number.isInteger(x)||x>total||i&&x<=s[i-1])
  ||!Number.isInteger(d.g)||d.g<0||d.g>1000||t.length<2||lien(t)||!jeton(d.admin)||[d.i,d.av].some(x=>x!==undefined&&![0,1,2].includes(x)))return non('bad');
 const K={c:Array.from({length:6},()=>SIGNES[Math.floor(alea()*SIGNES.length)]).join(''),admin:d.admin,t,r:d.r,m:d.m,s:s.slice(),g:d.g,o:1,z:0,note:'',v:1,l:1,ne:now,debut:0,rd:[],dev:{},lec:0,i:d.i||0,av:d.av||0,du:0,pv:1,no:0};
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
// Un tour terminé qui se rouvre : les appareils ne connaissent plus son découpage, il leur est renvoyé.
const bouge=(K,forme)=>{for(const r of K.rd){const f=complet(r);if(r.f&&!f)forme=true;r.f=f}K.v++;if(forme)K.l++};
// Kamil enregistré par une version plus ancienne : un appareil n'y était qu'une date.
const remettre=K=>{if(!K.pv){Object.assign(K,{i:0,du:0,pv:1,no:0});for(const x in K.dev)if(typeof K.dev[x]==='number')K.dev[x]={vu:K.dev[x],venu:K.dev[x]}}K.av=K.av||0;return K};
/* Un lecteur se présente : un numéro par ordre d'arrivée, son nom, son téléphone s'il est demandé. Rend l'erreur, ou rien. */
function personne(K,d,now){
 const g=K.dev[d.dev]||{},tel=K.i<2?'':d.tel!==undefined?numero(d.tel):g.tel||'';let nom=d.nom!==undefined?texte(d.nom,32):g.nom||'';
 if(lien(nom))nom='';
 if(K.i>0&&[...nom].length<2)return'nom';
 if(g.no&&g.nom===nom&&g.tel===tel)return;
 K.pv++;K.dev[d.dev]={vu:now,venu:now,...g,no:g.no||++K.no,nom,tel,rv:K.pv};
}
// Réponse à l'organisateur : 1 (lit encore) est donnée par le lecteur ; 2 et 3 se déduisent de sa dernière part, rendue ou terminée.
const repond=(K,dev,r,now)=>{
 const g=K.dev[dev];if(!g||!g.ap||(g.rep||0)>=r||r>1&&K.rd.some(y=>y.p.some(x=>x.h===dev&&x.st===1)))return;
 Object.assign(g,{rep:r,repT:now,rv:++K.pv});
};
function lire(K,d,now){
 const same=d.v===K.v,forme=d.l===K.l,chef=d.admin===K.admin,g=jeton(d.dev)&&K.dev[d.dev],age=t=>t?Math.round((now-t)/1000):-1;
 const n=Object.values(K.dev).filter(x=>now-x.vu<90000).length,o={v:K.v,l:K.l,n};
 if(g&&g.no)o.no=g.no;
 // L'organisateur fait signe à ce lecteur, qui n'a pas encore répondu.
 if(g&&g.ap&&!g.rep)o.ap=[age(g.ap),g.mot];
 if(!same){
  let rd=K.rd.filter(r=>!complet(r));const k=K.rd.length-rd.length;if(!rd.length)rd=K.rd.slice(-1);
  const dates=K.rd.flatMap(r=>r.p.map(x=>x.d||0)),finie=k===K.rd.length;
  Object.assign(o,{c:K.c,t:K.t,r:K.r,m:K.m,g:K.g,o:K.o,z:K.z,note:K.note,i:K.i,av:K.av,du:K.du||null,k,el:K.debut?Math.round(((finie?Math.max(...dates):now)-K.debut)/1000):0,
   lec:K.z?K.lec:finie?lecteurs(K):0,rd:rd.map(r=>[r.n,forme?null:r.p.every((x,i)=>x.a===K.s[i])&&r.p.length===K.s.length?0:r.p.map(x=>x.a),r.p.map(x=>x.st).join('')])});
  if(!forme)o.s=K.s.slice();
  if(jeton(d.dev))o.me=K.rd.flatMap(r=>r.p.filter(x=>x.h===d.dev).map(x=>[r.n,x.a,x.b,x.st]));
 }
 if(chef){
  // « d » : l'appareil de l'organisateur garde ses listes et ne demande que ce qui a changé. « w » : 1 rafraîchit les lectures, 2 tous les lecteurs.
  // Le dernier signe d'une ligne de « who » : 1 si le lecteur a pris la part lui-même.
  const w=d.w||0,suite=forme&&d.v>0&&d.d===1,p=Number.isInteger(d.p)?d.p:null;o.p=K.pv;
  if(!same||w>0){
   o.suite=suite?1:0;
   o.who=K.rd.flatMap(r=>r.p.map(x=>[x,x.h&&K.dev[x.h]||{}]).filter(([x,q])=>suite?!same&&(x.rv||0)>d.v||w>0&&x.st%2:x.st%2||x.st===2&&(q.no||x.nom))
    .map(([x,q])=>x.st?[r.n,x.a,x.st,q.nom||x.nom||'',age(x.t),x.h?age(x.vu||x.t):-1,x.pos||0,q.no||0,x.q?1:0]:[r.n,x.a,0]));
  }
  // « p » : la version de la liste déjà connue. Sans elle (application plus ancienne), la liste n'est pas envoyée.
  if(p!==null&&p!==K.pv||w===2)o.gens=Object.values(K.dev).filter(x=>x.no&&(w===2||x.rv>p)).sort((a,b)=>a.no-b.no).map(x=>[x.no,x.nom,x.tel,age(x.venu),age(x.vu),age(x.ap),x.rep||0,age(x.repT)]);
 }
 return o;
}
// Téléphones distincts, plus les noms notés par l'organisateur pour ceux qui n'en ont pas.
const lecteurs=K=>{const p=K.rd.flatMap(r=>r.p.filter(x=>x.st===2));return new Set(p.filter(x=>x.h).map(x=>x.h)).size+new Set(p.filter(x=>!x.h&&x.nom).map(x=>x.nom.toLowerCase())).size};
function agir(K,action,d,now=Date.now(),alea=Math.random){
 d=d||{};
 if(!K||d.c!==K.c)return non('code');
 remettre(K);
 if(action==='delete')return d.admin===K.admin?{gone:1}:non('admin');
 const part=()=>{const r=K.rd.find(x=>x.n===d.n);return r&&r.p.find(x=>x.a===d.a)},rangDe=x=>x.h&&K.dev[x.h]&&K.dev[x.h].no||0;
 const dans=()=>{const r=K.rd.find(x=>x.n===d.n);return r?r.p.filter(x=>x.a>=d.a&&x.b<=d.b):[]};
 const rend=(x={})=>({...x,...lire(K,d,now)});
 if(action==='state'){
  if(jeton(d.dev)&&!K.z){
   const g=K.dev[d.dev];if(!g)K.dev[d.dev]={vu:now,venu:now};else if(now-g.vu>20000)g.vu=now;
   for(const r of K.rd)for(const x of r.p)if(x.h===d.dev&&x.st===1){x.vu=now;if(Number.isInteger(d.pos)&&d.pos>=x.a&&d.pos<=x.b)x.pos=d.pos}
  }
  return rend();
 }
 if(['give','mark','cut','open','goal','edit','free','call','close'].includes(action)){
  if(d.admin!==K.admin)return non('admin');
  if(K.z)return non('closed');
 }else{
  if(!jeton(d.dev))return non('bad');
  if(K.z)return non('closed');
 }
 switch(action){
  case'take':{
   const deja=d.q&&K.rd.flatMap(r=>r.p.map(x=>[r,x])).find(([,x])=>x.h===d.dev&&x.q===d.q);
   if(deja)return rend({[deja[1].st===3?'dem':'part']:[deja[0].n,deja[1].a,deja[1].b]});
   if(!K.o)return non('paused');
   const refus=personne(K,d,now);if(refus)return non(refus);
   if(K.rd.reduce((n,r)=>n+r.p.filter(x=>x.h===d.dev&&x.st%2).length,0)>=10)return non('many');
   let r,x;
   if(d.a){r=K.rd.find(y=>d.n?y.n===d.n:y.p.some(z=>z.a===d.a&&!z.st));x=r&&r.p.find(z=>z.a===d.a&&!z.st);if(!x)return non('taken')}
   else{const l=libres(K);if(!l)return non('none');r=l[0];x=l[1][Math.floor(alea()*l[1].length)]}
   // L'accord de l'organisateur est demandé : la part est retenue (« dem »), sa lecture commencera quand il l'aura donné.
   const st=K.av===2&&d.admin!==K.admin?3:1;
   Object.assign(x,{st,h:d.dev,nom:'',q:texte(d.q,40),t:now,vu:now,pos:0,rv:K.v+1});K.debut=K.debut||now;
   suite(K);bouge(K);return rend({[st===3?'dem':'part']:[r.n,x.a,x.b]});
  }
  case'done':{
   const l=dans();if(!l.length)return non('bad');
   const m=l.filter(x=>x.st!==2&&(x.st===1&&x.h===d.dev||x.passe.includes(d.dev)));
   if(!m.length)return l.every(x=>x.st===2)?rend():non('lost');
   for(const x of m)Object.assign(x,{st:2,h:d.dev,d:now,t:x.t||now,nom:'',rv:K.v+1});
   repond(K,d.dev,3,now);bouge(K);return rend();
  }
  case'undo':{
   const m=dans().filter(x=>x.st===2&&x.h===d.dev&&now-x.d<900000);if(!m.length)return non('lost');
   for(const x of m)Object.assign(x,{st:1,d:0,vu:now,rv:K.v+1});bouge(K);return rend();
  }
  case'back':{
   const x=part();if(!x||!(x.st%2)||x.h!==d.dev)return non('lost');
   // Demande retirée avant la réponse : la part n'a jamais été à ce lecteur.
   if(x.st===3){Object.assign(x,{st:0,h:null,q:'',rv:K.v+1});bouge(K);return rend()}
   if(d.at===undefined||d.at===null)Object.assign(x,{st:0,h:null,nom:'',q:'',pos:0,passe:[...x.passe,d.dev],rv:K.v+1});
   else{
    if(!Number.isInteger(d.at)||d.at<x.a||d.at>x.b)return non('bad');
    const r=K.rd.find(y=>y.n===d.n),b=x.b;Object.assign(x,{st:2,d:now,b:d.at});
    if(d.at<b)r.p.splice(r.p.indexOf(x)+1,0,{a:d.at+1,b,st:0,passe:[]});
   }
   repond(K,d.dev,2,now);bouge(K,d.at!==undefined&&d.at!==null);return rend();
  }
  case'name':{const refus=personne(K,d,now);return refus?non(refus):rend()}
  case'reply':repond(K,d.dev,1,now);return rend();
  case'give':{
   // « no » : un lecteur, par son numéro ; sinon une personne sans téléphone. « de » : le numéro de celui qui l'avait (0 : sans téléphone),
   // pour ne jamais retirer une part prise à l'instant par quelqu'un d'autre.
   const x=part(),q=Number.isInteger(d.no)?Object.keys(K.dev).find(y=>K.dev[y].no===d.no):null;if(q===undefined)return non('bad');
   if(!x||x.st===2||x.st&&d.de!==rangDe(x))return non('taken');
   Object.assign(x,{st:1,passe:x.h&&x.st!==3?[...x.passe,x.h]:x.passe,h:q,nom:q?'':texte(d.nom,32),q:'',t:now,vu:q?K.dev[q].vu:0,pos:0,rv:K.v+1});K.debut=K.debut||now;suite(K);bouge(K);return rend();
  }
  case'mark':{
   // « lot » : plusieurs parts à la fois, [tour, verset, statut connu, numéro du lecteur] ; celle qui a changé entre-temps reste telle quelle.
   // Une part demandée : 1 l'accorde, 0 la refuse, avec un mot pour le lecteur s'il y en a un.
   const l=d.lot===undefined?[[d.n,d.a]]:d.lot,mot=texte(d.mot,140),mots=[];let nb=0;
   if(![0,1,2].includes(d.st)||lien(mot)||!Array.isArray(l)||!l.length||l.length>1000||l.some(y=>!Array.isArray(y)||y.length<2||y.length>4||y.some(z=>!Number.isInteger(z)||z<0||z>999999)))return non('bad');
   for(const r of K.rd)for(const x of r.p){
    if(!l.some(y=>y[0]===r.n&&y[1]===x.a&&(y.length<3||y[2]===x.st)&&(y.length<4||y[3]===rangDe(x))))continue;
    nb++;
    if(d.st)Object.assign(x,{t:x.st===0||x.st===3?now:x.t,st:d.st,d:d.st===2?now:0,nom:!x.h&&d.nom!==undefined?texte(d.nom,32):x.nom||'',rv:K.v+1});
    else{if(x.st===3)mots.push(x.h);Object.assign(x,{passe:x.h&&x.st!==3?[...x.passe,x.h]:x.passe,st:0,h:null,nom:'',q:'',pos:0,d:0,rv:K.v+1})}
   }
   if(!nb)return d.lot===undefined?non('bad'):rend({nb});
   if(d.st){K.debut=K.debut||now;suite(K)}
   else if(mot&&mots.length){K.pv++;for(const h of mots)if(K.dev[h])Object.assign(K.dev[h],{ap:now,mot,rep:0,repT:0,rv:K.pv})}
   bouge(K);return rend({nb});
  }
  case'cut':{
   if(!Array.isArray(d.s)||!d.s.length||d.s.length>1000||d.s.some(x=>!Number.isInteger(x)))return non('bad');
   const total=nombre(K);let ajout=0;
   for(const r of K.rd){const o=[];for(const x of r.p){const c=x.st?[]:[...new Set(d.s)].filter(y=>y>x.a&&y<=x.b).sort((a,b)=>a-b);ajout+=c.length;
    if(!c.length)o.push(x);else[x.a,...c].forEach((a,i,t)=>o.push({...(i?{}:x),a,b:(t[i+1]||x.b+1)-1,st:0,passe:x.passe.slice()}))}r.neuf=o}
   if(!ajout||total+ajout>MAX){for(const r of K.rd)delete r.neuf;return non('bad')}
   for(const r of K.rd){r.p=r.neuf;delete r.neuf}bouge(K,true);return rend();
  }
  case'open':K.o=d.o?1:0;suite(K);bouge(K);return rend();
  case'goal':if(!Number.isInteger(d.g)||d.g<0||d.g>1000||d.g&&d.g<K.rd.length)return non('bad');K.g=d.g;suite(K);bouge(K);return rend();
  // « du » : heure limite en minutes depuis 1970 ; 0 l'enlève.
  case'edit':{
   const t=d.t===undefined?K.t:texte(d.t,60),n=d.note===undefined?K.note:texte(d.note,140),i=d.i===undefined?K.i:d.i,av=d.av===undefined?K.av:d.av,du=d.du===undefined?K.du:d.du;
   if(t.length<2||lien(t)||lien(n)||![0,1,2].includes(i)||![0,1,2].includes(av)||!Number.isInteger(du)||du<0||du>=1e9)return non('bad');
   // Le téléphone n'est plus demandé : ceux déjà donnés sont effacés.
   if(i<2&&K.i===2){K.pv++;for(const x of Object.values(K.dev))if(x.tel)Object.assign(x,{tel:'',rv:K.pv})}
   // L'accord n'est plus demandé : les demandes en attente sont acceptées.
   if(av<2&&K.av===2)for(const x of K.rd.flatMap(r=>r.p))if(x.st===3)Object.assign(x,{st:1,t:now,rv:K.v+1});
   Object.assign(K,{t,note:n,i,av,du});bouge(K);return rend();
  }
  case'free':{
   if(!Number.isInteger(d.min)||d.min<5)return non('bad');let c=0;
   for(const x of K.rd.flatMap(r=>r.p))if(x.st===1&&x.h&&now-Math.max(x.vu||0,x.t)>=d.min*60000){Object.assign(x,{st:0,passe:[...x.passe,x.h],h:null,nom:'',q:'',pos:0,rv:K.v+1});c++}
   if(c)bouge(K);return rend({nb:c});
  }
  case'call':{
   const mot=texte(d.mot,140);
   if(!Array.isArray(d.qui)||!d.qui.length||d.qui.length>1000||d.qui.some(x=>!Number.isInteger(x)||x<0||x>999999)||lien(mot))return non('bad');
   const l=Object.values(K.dev).filter(x=>x.no&&d.qui.includes(x.no));if(!l.length)return non('lost');
   K.pv++;for(const x of l)Object.assign(x,{ap:now,mot,rep:0,repT:0,rv:K.pv});return rend({nb:l.length});
  }
  // Fin : noms, téléphones et jetons d'appareil sont effacés, seuls les totaux restent.
  case'close':K.lec=lecteurs(K);K.z=1;K.o=0;K.dev={};K.pv++;for(const x of K.rd.flatMap(r=>r.p))Object.assign(x,{st:x.st===3?0:x.st,h:null,nom:'',q:'',pos:0,passe:[]});bouge(K,true);return rend();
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
