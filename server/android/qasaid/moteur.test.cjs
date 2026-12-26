/* La lecture, sans navigateur ni son : un faux tampon aussi strict que le vrai (une opération à la fois, aucun décalage changé ni morceau commencé
   sur un morceau inachevé), un réseau aux délais tirés au sort, et une horloge que l'essai avance lui-même. */
const test=require('node:test'),a=require('node:assert/strict');
const C=require('./coeur.js'),Moteur=require('./moteur.js');
const TETE=150,PARTS=3;

/* ---- Deux voix écrites à la main : introduction, vers 1 (deux fois), vers 2, refrain, vers 3, puis le vers 1 qui revient ; et les trois vers, sans plus ---- */
const voix=(id,duree,lettre,l)=>C.deplier({id,nom:id,style:'kurel',duree,octets:1e6,tete:lettre.repeat(TETE/3*4),
 reperes:l.map(([t,v,g])=>[t+100,v,g]),morceaux:l.map(([t,v,g],i)=>[t,300,(lettre==='A'?'0':'1')+String(i).padStart(31,'0'),v,g])});
const d=voix('groupe',36000,'A',[[0,-1,0],[2000,0,1],[8000,0,0],[14000,1,1],[20000,-1,0],[24000,2,1],[30000,0,1]]);
const e=voix('seule',13000,'B',[[0,0,1],[4500,1,1],[8700,2,1]]);

/* Une minuterie oubliée par un essai qui échoue ne retient pas les autres. */
{const vrai=setInterval;globalThis.setInterval=(...x)=>{const t=vrai(...x);t.unref?.();return t}}
/* ---- Le hasard, toujours le même d'une fois sur l'autre ---- */
const hasard=graine=>{let x=graine;const r=()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2**32};return{r,n:k=>Math.floor(r()*k),un:l=>l[Math.floor(r()*l.length)]}};
const tour=()=>new Promise(ok=>setImmediate(ok)),tours=async k=>{while(k-->0)await tour()};

/* ---- Le faux navigateur : chaque élément audio a son flux à lui ---- */
let image=null,sons=0,H=null;
const refus=m=>{throw Object.assign(Error(m),{name:'InvalidStateError'})};
class Tampon extends EventTarget{
 constructor(ms){super();this.ms=ms;this.l=[];this.updating=false;this.o=0;this.commence=null}
 get timestampOffset(){return this.o}
 set timestampOffset(v){if(this.updating||this.commence)refus('décalage changé au milieu d’un morceau');this.o=v}
 faire(f){if(this.ms.poste.error)refus('le flux est tombé');if(this.ms.readyState==='closed')refus('le flux est fermé');if(this.updating)refus('deux opérations à la fois');if(this.ms.readyState==='ended')this.ms.readyState='open';this.updating=true;tours(H.n(3)).then(()=>{f();this.updating=false;this.dispatchEvent(new Event('updateend'))})}
 appendBuffer(u){this.faire(()=>{
  if(u.length===TETE){this.voix=u[0]?e:d;return}
  const[i,k,v,casse]=u,m=(v?e:d).m[i],pas=(m.fin-m.debut)/PARTS/1000,x=this.commence;
  if(k?x?.i!==i||x.k!==k-1:x)this.ms.faute='un morceau commencé sur un morceau inachevé';
  if(this.voix!==(v?e:d))this.ms.faute='un morceau posé sous l’en-tête d’une autre voix';
  if(!k)this.n=this.ms.poste.poses.push(i);this.commence=k<PARTS-1?{i,k}:null;
  if(casse){this.ms.readyState='ended';this.ms.poste.error={code:3};this.ms.poste.dire('error');return}
  const de=m.debut/1000+this.o+k*pas;this.l.push({de,a:de+pas,i,n:this.n})
 })}
 remove(x,y){if(!(y>x)||x>this.ms.duration)throw TypeError('remove');this.faire(()=>{this.l=this.l.map(p=>p.de>=x&&p.a<=y?null:p.de<x&&p.a>x?{...p,a:x}:p.de<y&&p.a>y&&p.de>=x?{...p,de:y}:p).filter(Boolean)})}
 abort(){if(this.updating)refus('abort');this.commence=null}
}
class Source extends EventTarget{
 static isTypeSupported(){return true}
 constructor(){super();this.readyState='closed';this.duration=NaN;this.t=null;this.faute=''}
 addSourceBuffer(){return this.t=new Tampon(this)}
 endOfStream(){if(this.readyState!=='open'||this.t.updating)refus('endOfStream');this.readyState='ended';this.duration=Math.max(0,...this.t.l.map(p=>p.a))}
 /* L'appareil referme le flux de lui-même ; il peut avoir vidé l'élément, qui revient alors à zéro et le dit d'abord. */
 fermer(vide){const p=this.poste;this.readyState='closed';this.t.l=[];if(vide){p.t=0;p.paused=true;p.dire('timeupdate')}this.dispatchEvent(new Event('sourceclose'))}
}
class Audio extends EventTarget{
 constructor(){super();Object.assign(this,{t:0,paused:true,ended:false,error:null,attend:false,entendu:[],sonne:0,sauts:0,poses:[],source:null,sources:[]})}
 get currentTime(){return this.t} set currentTime(v){this.t=v;this.ended=false;this.sauts++}
 get faute(){return this.sources.map(x=>x.faute).find(Boolean)||''}
 /* Un flux que l'élément quitte se referme, et le dit un peu plus tard. */
 quitter(){const m=this.source;if(m&&m.readyState!=='closed'){m.readyState='closed';tour().then(()=>m.dispatchEvent(new Event('sourceclose')))}}
 set src(v){this.quitter();this.source=v;this.sources.push(v);v.poste=this;this.t=0;this.ended=false;this.attend=null;this.error=null}
 get morceau(){return this.source?.t?.l.find(p=>p.de<=this.t+1e-6&&p.a>this.t+1e-6)}
 get readyState(){return this.source?.readyState==='closed'?0:this.morceau?4:2}
 get buffered(){const l=[];for(const p of[...this.source?.t?.l||[]].sort((x,y)=>x.de-y.de)){const z=l.at(-1);if(z&&p.de-z[1]<1e-3)z[1]=Math.max(z[1],p.a);else l.push([p.de,p.a])}return{length:l.length,start:i=>l[i][0],end:i=>l[i][1]}}
 dire(n){this.dispatchEvent(new Event(n))}
 async play(){if(this.paused)this.attend=null;this.paused=false}  // relancé, l'élément dit « playing » dès qu'il a du son sous la tête de lecture
 pause(){if(!this.paused){this.paused=true;tour().then(()=>this.dire('pause'))}}
 /* Vidé, l'élément revient à zéro et le dit, un peu plus tard, comme dans un navigateur. */
 removeAttribute(){this.ote=true} load(){if(this.ote){const ailleurs=this.t>0;this.ote=false;this.quitter();this.source=null;this.t=0;this.paused=true;this.ended=false;this.error=null;if(ailleurs)tour().then(()=>this.dire('timeupdate'))}}
 /* Le système prend le son (un appel, une autre application), puis le rend. */
 prendre(){this.paused=true;this.dire('pause')} rendre(){this.paused=false;this.dire('playing')}
 /* Le temps passe ; ce qui est sous la tête de lecture est noté, morceau par morceau. */
 passer(s){
  while(s>1e-6&&!this.paused){
   const p=this.morceau;if(!this.source)return;
   if(!p){
    if(this.source.readyState==='ended'&&this.t>=this.source.duration-1e-6){this.ended=this.paused=true;this.dire('pause');this.dire('ended')}
    else if(!this.attend){this.attend=true;this.dire('waiting')}
    break
   }
   if(this.attend!==false||!this.entendu.length){this.attend=false;this.dire('playing')}
   if(this.entendu.at(-1)?.n!==p.n)this.entendu.push({i:p.i,n:p.n});
   const u=Math.min(s,p.a-this.t);this.t+=u;this.sonne+=u;s-=u
  }
  this.dire('timeupdate');const f=image;image=null;f?.()
 }
}
/* Ce que le lecteur écoute au-dehors de l'élément audio : la page qui se cache, un autre lecteur qui parle. */
const dehors=new Map,poste={addEventListener:(n,h)=>{dehors.set(h,n)},removeEventListener:(n,h)=>{dehors.delete(h)}},annoncer=(n,ev={})=>{for(const[h,m]of[...dehors])if(m===n)h(ev)};
Object.assign(globalThis,{MediaSource:Source,document:{hidden:false,...poste},requestAnimationFrame:f=>(image=f,1),cancelAnimationFrame:()=>{image=null},...poste,dispatchEvent:e=>{if(e.type==='turath-son')sons++;return true}});
URL.createObjectURL=o=>{if(o instanceof Source)tours(H.n(3)).then(()=>{o.readyState='open';o.dispatchEvent(new Event('sourceopen'))});return o};URL.revokeObjectURL=()=>{};

/* Pour la lecture simple : un morceau à la fois, dans un fichier à lui. */
class Poste extends EventTarget{
 constructor(){super();Object.assign(this,{currentTime:0,paused:true,ended:false,error:null,entendu:[],m:null,n:0,sonne:0})}  // « sonne » : combien de temps on a entendu quelque chose
 set src(v){this.m=v.m;this.currentTime=0;this.ended=false;this.error=null;this.neuf=true;this.n++}
 dire(n){this.dispatchEvent(new Event(n))}
 /* Relancé après sa fin, un élément audio redit depuis le début ce qu'il porte encore. */
 async play(){if(this.ended&&this.m){this.currentTime=0;this.ended=false;this.neuf=true}this.paused=false} pause(){this.paused=true} removeAttribute(){this.ote=true} load(){if(this.ote){const ailleurs=this.currentTime>0;this.ote=false;this.m=null;this.currentTime=0;this.paused=true;this.ended=false;if(ailleurs)tour().then(()=>this.dire('timeupdate'))}}
 prendre(){this.paused=true;this.dire('pause')} rendre(){this.paused=false;this.dire('playing')}
 passer(s){
  if(this.paused||!this.m||this.ended)return;
  if(this.neuf){this.neuf=false;this.dire('playing');this.entendu.push({i:this.m.i,n:this.n})}
  const ou=this.currentTime;this.currentTime=Math.min((this.m.fin-this.m.debut)/1000,ou+s);this.sonne+=this.currentTime-ou;this.dire('timeupdate');
  const f=image;image=null;f?.();
  if(this.currentTime>=(this.m.fin-this.m.debut)/1000){this.ended=this.paused=true;this.dire('ended')}
 }
}
globalThis.Blob=class{constructor([b]){const[i,,v]=b.subarray(TETE);this.m=(v?e:d).m[i]}};

/* pannes(morceau, combien de fois déjà demandé) : rien, ou « faux », « en-tête » (abîmé au point que le flux ne se lit plus), « absent », « décodeur ». */
function lecteur(graine,{pannes=()=>'',repli=false}={},sur={}){
 H=hasard(graine);image=null;sons=0;
 const audio=repli?new Poste:new Audio,rates=[],demandes=[],presses=[],arrives=[],cache={preparer(){},async*flux(y,i,{arret,presse}){
  const mal=pannes(i,demandes.filter(x=>x===i).length);demandes.push(i);if(presse)presses.push(i);
  if(mal==='décodeur'){await tours(H.n(5));audio.error={code:3};audio.dire('error')}
  for(let k=0;k<PARTS;k++){await tours(H.n(5));if(arret.aborted)throw new DOMException('Arrêté','AbortError');if(mal==='absent')throw Error(mal);yield new Uint8Array([i,k,y===e?1:0,mal==='en-tête'?1:0])}
  arrives.push(i);if(['faux','en-tête'].includes(mal))throw Error('faux')  // l'empreinte ne se vérifie qu'une fois tout reçu
 }};
 return{audio,rates,demandes,presses,arrives,m:Moteur.creer({cache,audio,repli,sur:{echec:e=>rates.push(e),...sur}})}
}
/* Ce que l'on doit entendre à partir d'ici, d'après les seules règles. */
const attendu=(p,regles,n)=>{const l=[p.i];let y=p;while(l.length<n&&(y=C.suivant(p.d,y,regles)))l.push(y.i);return l};
async function ecouter({m,audio},n){
 for(let k=0;k<400&&audio.entendu.length<n&&m.etat()!=='fin';k++){audio.passer(.3+H.r()*2);await tours(1+H.n(12))}
}

/* Le morceau qui sonne en ce moment, et rien d'entendu avant lui. */
async function ici({m,audio}){
 audio.entendu=[];
 for(let k=0;k<400&&m.etat()!=='fin';k++){audio.passer(.01);await tours(2);const p=m.position(),e=audio.entendu.at(-1);if(e?.i===p.i&&!audio.attend){audio.entendu=[e];return p}}
}

test('une qaṣîda d’un bout à l’autre : chaque morceau une fois, dans l’ordre, sans un seul saut',async()=>{
 for(const hidden of[false,true]){
  document.hidden=hidden;const x=lecteur(7);x.m.jouer(d,0);await ecouter(x,99);
  a.deepEqual(x.audio.entendu.map(e=>e.i),[0,1,2,3,4,5,6],String(hidden));a.equal(x.m.etat(),'fin');a.deepEqual([x.audio.sauts,sons,x.rates.length],[0,1,0])
 }
 document.hidden=false
});
test('en pause, une page qui se cache ne fait rien demander de plus ; l’écoute reprise, la suite arrive et tout s’entend dans l’ordre',async()=>{
 const x=lecteur(6),{m,audio}=x;m.jouer(d,1);await ecouter(x,1);m.pause();await tours(30);
 const avant=x.demandes.length;a.ok(avant<6,'il reste des morceaux à demander');
 document.hidden=true;annoncer('visibilitychange');await tours(60);
 a.deepEqual([x.demandes.length,m.etat()],[avant,'pause']);
 m.reprendre();await ecouter(x,99);
 a.deepEqual([sansDoubles(audio.entendu),m.etat(),x.rates.length,audio.faute],[[1,2,3,4,5,6],'fin',0,'']);
 document.hidden=false;m.fermer()
});
test('écran éteint : trois minutes d’avance, puis plus aucune demande tant qu’il en reste plus d’une',async()=>{
 const x=lecteur(11),{m,audio}=x;m.regler({boucle:C.boucle(d,0,2,Infinity,0)});m.jouer(d,1);await tours(200);a.ok(m.avance<52);  // quarante-cinq secondes, plus le passage commencé
 document.hidden=true;annoncer('visibilitychange');await tours(1500);a.ok(m.avance>=180&&m.avance<190,'avance '+m.avance);
 const n=x.demandes.length;for(let k=0;k<120&&m.avance>=77;k++){audio.passer(1);await tours(4)}a.deepEqual([x.demandes.length,m.avance<77],[n,true]);
 audio.passer(1);await tours(4);audio.passer(1);await tours(1500);a.ok(x.demandes.length>n+12);a.ok(m.avance>=180&&m.avance<190,'avance '+m.avance);
 // L'écran rallumé, rien de plus ne se demande ; la suite s'entend toujours dans l'ordre, sans un saut.
 const k=x.demandes.length;document.hidden=false;annoncer('visibilitychange');await tours(200);a.equal(x.demandes.length,k);
 a.deepEqual([audio.sauts,x.rates.length,audio.faute,m.etat()],[0,0,'','lecture']);m.fermer()
});
test('l’appareil oublie ce qu’on lui a donné, ou referme le flux : la voix reprend au même endroit',async()=>{
 for(let graine=1;graine<=120;graine++)for(const quoi of['devant','tout','fermé','vidé']){
  const x=lecteur(graine),{m,audio}=x,dit=`graine ${graine}, ${quoi}`;m.jouer(d,0);await ecouter(x,1+graine%5);
  for(let k=0;k<200&&(audio.paused||audio.attend);k++){audio.passer(.05);await tours(3)}
  const s=audio.source,avant=m.position();
  if(quoi==='fermé'||quoi==='vidé'){s.fermer(quoi==='vidé');const p=m.position();a.ok(p.i===avant.i&&Math.abs(p.ms-avant.ms)<1,dit)}
  else s.t.l=quoi==='tout'?[]:s.t.l.filter(p=>p.a<=audio.t+2);
  await ecouter(x,999);for(let k=0;k<9&&m.etat()!=='fin';k++)await ecouter(x,999);
  a.deepEqual([sansDoubles(audio.entendu),m.etat(),x.rates,audio.faute],[[0,1,2,3,4,5,6],'fin',[],''],dit)
 }
 // En pause, rien ne se dit et rien ne se redemande ; relancée, la voix repart d'où elle était.
 const x=lecteur(4),{m,audio}=x;m.jouer(d,2);await ecouter(x,1);audio.passer(.4);await tours(9);m.pause();await tours(30);
 const p=m.position(),n=x.demandes.length;audio.source.fermer(true);await tours(60);
 a.deepEqual([m.etat(),m.position().i,Math.round(m.position().ms),x.rates,x.demandes.length],['pause',p.i,Math.round(p.ms),[],n]);
 m.reprendre();await ecouter(x,999);a.deepEqual([sansDoubles(audio.entendu),m.etat(),x.rates],[[2,3,4,5,6],'fin',[]])
});
test('à la fin, l’écran reste sur le dernier passage ; la lecture, elle, reprendra au début',async()=>{
 for(const repli of[false,true]){
  const lieux=[],x=lecteur(7,{repli},{lieu:p=>lieux.push(p.i),temps:p=>lieux.push(p.i)});x.m.jouer(d,5);await ecouter(x,99);
  a.equal(x.m.etat(),'fin');await tours(5);annoncer('visibilitychange');x.audio.dire('timeupdate');
  a.equal(lieux.at(-1),6,String(repli));a.equal(x.m.position().i,0);
  x.m.viser(d,4);a.equal(lieux.at(-1),4,'un vers touché se montre de nouveau')
 }
});
test('les règles changent, on touche un vers, on change de voix, on s’arrête : quel que soit l’enchaînement, la voix suit et ne reste jamais bloquée',async()=>{
 for(let graine=1;graine<=(+process.env.ENCHAINEMENTS||500);graine++){
  const x=lecteur(graine),{m,audio}=x,fait=[];let lancers=0,la=d;
  const toucher=()=>{const i=H.n(la.m.length),q=la.m[i],ms=H.n(3)?q.debut:q.debut+H.n(q.fin-q.debut-500);m.jouer(la,i,ms);lancers++;fait.push('toucher '+i)};
  const gestes={
   toucher,
   fois(){const fois=H.un([1,3,5]);m.regler({fois});fait.push('fois '+fois)},
   sans(){const sans=!m.regles.sans;m.regler({sans});fait.push('sans reprises '+sans)},
   boucler(){const de=H.n(3),b=C.boucle(la,de,de+H.n(3-de),H.un([3,5]),m.position()?.i??0);if(!b)return;m.regler({boucle:b,sans:false});m.jouer(la,b.x);lancers++;fait.push(`boucle ${b.x}-${b.y}`)},
   voix(){const autre=la===d?e:d,p=C.changer(la,m.position()?.i??0,autre);la=autre;m.regler({boucle:null});m.jouer(la,p.i,p.debut);lancers++;fait.push('voix '+la.id)},
   deboucler(){m.regler({boucle:null});fait.push('fin de boucle')},
   borner(){const y=H.n(3)?C.passage(la,Math.min(la.m.length-1,(m.position()?.i??0)+H.n(4)))[1]:null;m.regler({borne:y,boucle:null});fait.push('borne '+y)},
   pause(){m.pause();fait.push('pause')},
   reprendre(){if(m.etat()==='pause'||m.etat()==='fin'){m.reprendre();lancers++;fait.push('reprendre')}}
  };
  toucher();
  for(let k=0,n=2+H.n(9);k<n;k++){
   gestes[H.un(Object.keys(gestes))]();
   if(H.n(2)){await tours(H.n(6));if(H.n(2)){audio.passer(H.r()*9);await tours(H.n(3))}}
  }
  const dit=`graine ${graine} : ${fait.join(', ')}`;
  await tours(3);if(m.etat()==='pause'||m.etat()==='fin'){m.reprendre();lancers++}
  // Ce qui sonne maintenant, puis les morceaux qui suivent.
  const p=await ici(x),regles={...m.regles};
  if(p){
   await ecouter(x,9);const l=audio.entendu.map(e=>e.i);
   a.ok(l.length>=9||m.etat()==='fin',dit+' : arrêtée après '+l);
   a.deepEqual(l.slice(0,9),attendu(p,regles,9),dit)
  }else a.equal(m.etat(),'fin',dit+' : muette');
  a.deepEqual([x.rates.length,audio.faute,sons],[0,'',lancers],dit);
  m.fermer();await tours(8)
 }
});
test('la minuterie : on finit le vers commencé, reprises comprises, puis le son s’arrête ; « lecture » repart au vers qui suit',async()=>{
 for(let graine=1;graine<=300;graine++){
  const x=lecteur(graine),{m,audio}=x,i=H.n(7),fois=H.un([1,3]);m.regler({fois});m.jouer(d,i);await tours(H.n(20));
  const p=await ici(x);m.minuterie(-1);audio.passer(.01);await tours(20);await ecouter(x,99);
  const l=audio.entendu.map(y=>y.i),b=Math.max(p.i,C.passage(d,p.i)[1]);
  a.deepEqual([l,m.etat(),m.heure],[Array.from({length:b-p.i+1},(_,k)=>p.i+k),'fin',0],`graine ${graine}, morceau ${i}, ×${fois}`);
  const v=C.voisin(d,b,1);m.reprendre();a.equal((await ici(x)).i,v<0?0:v)
 }
});
for(const repli of[false,true])test(`un passage seul (${repli?'lecture simple':'flux continu'}) : la voix s’arrête à sa borne ; levée pendant l’écoute, elle continue sans un trou, levée après, au vers qui suit`,async()=>{
 for(let graine=1;graine<=200;graine++){
  const i=graine%4,y=C.passage(d,Math.min(5,i+1+graine%3))[1],tout=l=>Array.from({length:l-i+1},(_,k)=>i+k);
  const finir=async x=>{for(let t=0;t<9&&x.m.etat()!=='fin';t++)await ecouter(x,99)};
  let x=lecteur(graine,{repli}),{m,audio}=x;m.regler({borne:y});m.jouer(d,i);await finir(x);
  const v=C.voisin(d,y,1);a.deepEqual([audio.entendu.map(e=>e.i),m.etat(),m.position().i],[tout(y),'fin',v<0?0:v],`graine ${graine}, ${i}-${y}`);
  // « Suivre en entier », une fois le passage fini : la suite, puis jusqu'au bout.
  m.regler({borne:null});m.reprendre();await finir(x);
  a.deepEqual(audio.entendu.map(e=>e.i),[...tout(y),...Array.from({length:7-(v<0?0:v)},(_,k)=>(v<0?0:v)+k)],`graine ${graine}`);m.fermer();await tours(8);
  // Pendant l'écoute, à n'importe quel moment du passage, même quand tout ce qu'il faut est déjà posé : pas un saut, pas un morceau redit.
  x=lecteur(graine,{repli});({m,audio}=x);m.regler({borne:y});m.jouer(d,i);await ecouter(x,1+graine%(y-i+1));if(graine%2)await tours(90);
  const poses=[...audio.poses||[]],sauts=audio.sauts;m.regler({borne:null});await finir(x);
  a.deepEqual([audio.entendu.map(e=>e.i),x.rates,audio.sauts,sons,audio.faute||''],[tout(6),[],sauts,1,''],`graine ${graine}, ${i}-${y}, levée`);
  if(!repli)a.deepEqual(audio.poses,tout(6),`graine ${graine} : reposé, ${poses}`);m.fermer();await tours(8)
 }
});
/* Dans le dernier quart de seconde, la fin est déjà partie vers la sortie de son : l'élément la dit, même si les règles viennent de changer. */
test('« suivre en entier » tout près de la fin d’un passage : la voix reprend au vers qui suit, au lieu de s’arrêter',async()=>{
 for(let graine=1;graine<=60;graine++){
  const i=graine%4,y=C.passage(d,Math.min(5,i+1+graine%3))[1],x=lecteur(graine),{m,audio}=x;m.regler({borne:y});m.jouer(d,i);await tours(60);
  for(let t=0;t<900&&!(m.position().i===y&&d.m[y].fin-m.position().ms<200);t++){audio.passer(.1);await tours(8)}
  a.deepEqual([m.position().i,m.etat()],[y,'lecture'],`graine ${graine}`);
  if(graine%2)m.regler({borne:null});  // une fois sur deux, on ne demande rien : le passage finit comme prévu
  if(graine%4===1)await tours(graine%9);  // la suite a commencé d'arriver, ou pas encore
  audio.ended=audio.paused=true;audio.dire('pause');audio.dire('ended');await tours(60);audio.passer(.01);await tours(2);
  const v=C.voisin(d,y,1);
  // La suite est ce qui vient dans l'enregistrement, un refrain compris ; sans rien demander, la place attend au vers d'après.
  if(graine%2)a.deepEqual([m.etat(),m.position().i,x.rates],['lecture',y+1,[]],`graine ${graine}, ${i}-${y}`);else a.deepEqual([m.etat(),m.position().i],['fin',v<0?0:v],`graine ${graine}, sans rien demander`);
  m.fermer();await tours(8)
 }
});
/* Ce qui a été entendu, un même morceau repris au même endroit ne comptant qu'une fois. */
const sansDoubles=l=>l.map(x=>x.i).filter((i,k,t)=>i!==t[k-1]);
test('ce qui arrive d’avance n’est posé qu’une fois vérifié : un vers abîmé ne touche pas à celui que l’on écoute',async()=>{
 for(const mal of['faux','en-tête']){
  const x=lecteur(5,{pannes:i=>i===2?mal:''});x.m.jouer(d,0);await tours(90);x.audio.passer(1);await tours(90);
  a.deepEqual([x.demandes,x.audio.poses,x.m.etat(),x.rates,x.audio.sauts],[[0,1,2],[0,1],'lecture',[],0],mal)
 }
 // Celui que l'on vient de toucher, lui, se fait entendre avant d'être arrivé en entier.
 const x=lecteur(5);x.m.jouer(d,2);while(!x.audio.poses.length)await tour();a.deepEqual([x.audio.poses,x.arrives],[[2],[]])
});
for(const repli of[false,true])test(`un passage qui échoue (${repli?'lecture simple':'flux continu'}) : on écoute tout ce qui est bon, on le redemande une fois, puis on s’arrête dessus et on le dit`,async()=>{
 for(let graine=1;graine<=200;graine++){
  const k=graine%7,de=graine%3?0:k,mal=graine%2?'faux':'en-tête',dit=`graine ${graine}, morceau ${k} ${mal}, touché ${de}`,avant=Array.from({length:Math.max(0,k-de)},(_,i)=>de+i);
  // Abîmé à chaque fois.
  let x=lecteur(graine,{repli,pannes:i=>i===k?mal:''});x.m.jouer(d,de);await ecouter(x,99);
  for(let t=0;t<60&&!x.rates.length;t++){x.audio.passer(.3);await tours(9)}
  a.deepEqual([x.rates,x.m.etat(),x.m.position().i,x.m.position().ms],[['faux'],'pause',k,d.m[k].debut],dit);
  a.ok(x.demandes.filter(i=>i===k).length<=3&&(x.audio.poses||[]).filter(i=>i===k).length<=1,dit+' : redemandé '+x.demandes+', posé '+x.audio.poses);
  a.deepEqual(sansDoubles(x.audio.entendu).filter(i=>i<k),avant,dit);a.ok(!x.audio.entendu.some(y=>y.i>k),dit);
  // Pas en ligne : inutile d'insister.
  x=lecteur(graine,{repli,pannes:i=>i===k?'absent':''});x.m.jouer(d,de);await ecouter(x,99);
  for(let t=0;t<60&&!x.rates.length;t++){x.audio.passer(.3);await tours(9)}
  a.deepEqual([x.rates,x.m.etat(),x.m.position().i,x.demandes.filter(i=>i===k).length,sansDoubles(x.audio.entendu)],[['absent'],'pause',k,1,avant],dit);
  // Chacun abîmé une fois : tout s'entend quand même, dans l'ordre, sans un mot.
  x=lecteur(graine,{repli,pannes:(i,n)=>n?'':mal});x.m.jouer(d,0);for(let t=0;t<9&&x.m.etat()!=='fin';t++)await ecouter(x,999);
  a.deepEqual([sansDoubles(x.audio.entendu),x.m.etat(),x.rates],[[0,1,2,3,4,5,6],'fin',[]],dit);
  // Un appareil qui n'arrive pas à décoder : une seconde chance, pas davantage.
  x=lecteur(graine,{repli,pannes:()=>'décodeur'});x.m.jouer(d,de);await tours(80);
  a.deepEqual([x.rates,x.m.etat(),x.m.position().i],[['lecture'],'pause',de],dit)
 }
});
test('un lecteur fermé se tait pour de bon : le même élément audio sert au suivant',async()=>{
 H=hasard(3);image=null;const b=new Audio,vieux=[],neufs=[];
 const cache={preparer(){},async*flux(y,i){for(let k=0;k<PARTS;k++)yield new Uint8Array([i,k,y===e?1:0,0])}};
 const un=Moteur.creer({cache,audio:b,sur:{etat:s=>vieux.push(s)}});un.jouer(d,0);await tours(60);b.passer(.5);await tours(9);
 a.equal(un.etat(),'lecture');un.vitesse(.75);un.fermer();const dits=vieux.length;
 const deux=Moteur.creer({cache,audio:b,sur:{etat:s=>neufs.push(s)}});a.deepEqual([b.playbackRate,b.defaultPlaybackRate],[1,1],'le suivant ne garde pas la vitesse du premier');deux.jouer(e,1);await tours(60);b.passer(.5);await tours(9);
 a.deepEqual([vieux.length,un.etat(),un.position(),deux.etat(),deux.position().i,neufs.at(-1)],[dits,'vide',null,'lecture',1,'lecture']);
 const reste=dehors.size;deux.fermer();a.ok(dehors.size<reste);const b2=new Audio,avant=dehors.size;Moteur.creer({cache,audio:b2}).fermer();a.equal(dehors.size,avant,'aucun écouteur ne reste')
});
test('lecture simple : la qaṣîda dans l’ordre, la place juste pendant qu’un vers arrive, et l’attente qui se dit',async()=>{
 const x=lecteur(5,{repli:true});x.m.jouer(d,0);for(let t=0;t<9&&x.m.etat()!=='fin';t++)await ecouter(x,999);
 a.deepEqual([x.audio.entendu.map(y=>y.i),x.m.etat(),x.rates],[[0,1,2,3,4,5,6],'fin',[]]);
 // Le vers suivant tarde : la place est son début, et non la fin du précédent.
 let lacher;const lent=new Promise(ok=>{lacher=ok}),audio=new Poste,etats=[];
 const cache={preparer(){},async*flux(y,i){if(i===2)await lent;yield new Uint8Array([i,0,0])}};
 const m=Moteur.creer({cache,audio,repli:true,sur:{etat:s=>etats.push(s)}});m.jouer(d,1);await tours(5);
 for(let t=0;t<30;t++){audio.passer(1);await tours(2)}
 a.deepEqual([m.position().i,m.position().ms,m.etat()],[2,d.m[2].debut,'lecture']);
 await new Promise(ok=>setTimeout(ok,300));a.equal(m.etat(),'attente');
 lacher();await tours(5);audio.passer(.5);a.deepEqual([m.etat(),m.position().ms],['lecture',d.m[2].debut+500]);m.arreter()
});
test('lecture simple : pause puis « écouter » pendant qu’un vers se fait attendre ne redit pas celui d’avant',async()=>{
 let lacher;const lent=new Promise(ok=>{lacher=ok}),audio=new Poste;
 const cache={preparer(){},async*flux(y,i){if(i===2)await lent;yield new Uint8Array([i,0,0])}};
 const m=Moteur.creer({cache,audio,repli:true,sur:{}});m.jouer(d,1);await tours(5);
 for(let t=0;t<30;t++){audio.passer(1);await tours(2)}
 await new Promise(ok=>setTimeout(ok,300));a.deepEqual([audio.entendu.map(p=>p.i),m.etat()],[[1],'attente']);
 m.pause();await tours(3);a.equal(m.etat(),'pause');m.reprendre();await tours(3);
 for(let t=0;t<10;t++){audio.passer(1);await tours(2)}
 a.deepEqual([audio.entendu.map(p=>p.i),m.position().i,m.etat()],[[1],2,'attente'],'rien n’est redit, et l’attente se dit encore');
 lacher();await tours(5);audio.passer(.5);a.deepEqual([audio.entendu.map(p=>p.i),m.etat()],[[1,2],'lecture']);m.arreter()
});
for(const repli of[false,true])test(`un passage répété qui finit sur le dernier vers s’éteint avec la récitation (${repli?'lecture simple':'flux continu'})`,async()=>{
 let dits=0;const x=lecteur(5,{repli},{regles:()=>dits++}),{m,audio}=x;
 m.regler({boucle:C.boucle(e,1,2,3,1)});m.jouer(e,1);for(let t=0;t<9&&m.etat()!=='fin';t++)await ecouter(x,99);
 a.deepEqual([audio.entendu.map(p=>p.i),m.etat(),m.regles.boucle,dits],[[1,2,1,2,1,2],'fin',null,1]);
 audio.entendu=[];m.jouer(e,0);for(let t=0;t<9&&m.etat()!=='fin';t++)await ecouter(x,99);
 a.deepEqual([audio.entendu.map(p=>p.i),m.etat()],[[0,1,2],'fin']);m.fermer()
});
/* ---- Ce que fait le système, et ce que veut la personne ---- */
for(const repli of[false,true]){
 const nom=repli?'lecture simple':'flux continu';
 test(`le système prend le son puis le rend (${nom}) : l’état dit toujours vrai, et une pause voulue entre-temps est respectée`,async()=>{
  const x=lecteur(5,{repli}),{m,audio}=x;m.jouer(d,1);await ecouter(x,1);a.equal(m.etat(),'lecture');
  audio.prendre();a.equal(m.etat(),'pause');audio.rendre();a.equal(m.etat(),'lecture');
  await ecouter(x,3);a.deepEqual(audio.entendu.slice(0,3).map(y=>y.i),[1,2,3]);
  // La personne met en pause pendant que le son est pris : il ne repart pas de lui-même.
  audio.prendre();m.pause();audio.rendre();await tours(3);a.deepEqual([m.etat(),audio.paused],['pause',true]);
  m.reprendre();audio.passer(.2);await tours(3);a.deepEqual([m.etat(),audio.paused],['lecture',false]);
  // Un autre lecteur de l'application parle entre-temps : pareil.
  audio.prendre();annoncer('turath-son',{detail:'coran'});audio.rendre();await tours(3);a.deepEqual([m.etat(),audio.paused],['pause',true]);
  // Le son est pris, et l'on touche un vers : il part.
  m.reprendre();audio.passer(.2);await tours(3);audio.prendre();m.jouer(d,5);await ecouter(x,audio.entendu.length+1);a.deepEqual([m.etat(),audio.entendu.at(-1).i],['lecture',5]);m.fermer()
 });
 test(`une récitation arrêtée ou finie ne se remet pas à sonner quand on en prépare une autre (${nom})`,async()=>{
  for(const fin of[false,true]){
   const x=lecteur(8,{repli}),{m,audio}=x;m.jouer(d,fin?6:2);await ecouter(x,1);if(fin)await ecouter(x,9);else m.arreter();
   const n=audio.entendu.length,avant=audio.sonne;m.amorcer();for(let k=0;k<6;k++){audio.passer(1);await tours(3)}
   a.deepEqual([audio.entendu.length,audio.sonne-avant,m.etat()],[n,0,fin?'fin':'pause']);
   m.jouer(e,1);await ecouter(x,n+1);a.equal(m.etat(),'lecture');m.fermer()
  }
 });
 test(`le morceau que l’on attend est demandé tout de suite, les autres à leur tour (${nom})`,async()=>{
  const x=lecteur(5,{repli});x.m.jouer(d,2);await ecouter(x,3);a.deepEqual(x.demandes.slice(0,4),[2,3,4,5]);a.deepEqual(x.presses,[2]);x.m.fermer()
 });
 test(`la minuterie oubliée (${nom}) : passée pendant une pause, elle n’arrête pas l’écoute du lendemain`,async()=>{
  for(const debut of[false,true]){  // « debut » : elle avait commencé d'agir, le vers finissait
   const x=lecteur(4,{repli}),{m,audio}=x;m.jouer(d,1);await ecouter(x,1);
   if(debut){m.minuterie(-1);audio.passer(.01);await tours(9);m.pause()}else{m.pause();m.minuterie(-1)}
   annoncer('visibilitychange');await tours(9);a.deepEqual([m.etat(),m.heure],['pause',0]);
   m.reprendre();await ecouter(x,99);a.deepEqual([sansDoubles(audio.entendu),m.etat()],[[1,2,3,4,5,6],'fin'],String(debut));m.fermer()
  }
 });
 test(`la minuterie sans réseau (${nom}) : à l’heure dite l’attente s’arrête, et rien ne repart quand la connexion revient`,async t=>{
  t.mock.timers.enable({apis:['setInterval']});let lacher;const lent=new Promise(ok=>{lacher=ok}),audio=repli?new Poste:new Audio;H=hasard(2);
  const m=Moteur.creer({audio,repli,cache:{preparer(){},async*flux(y,i,{arret}){if(i===2)await lent;if(arret.aborted)throw new DOMException('Arrêté','AbortError');for(let k=0;k<PARTS;k++)yield new Uint8Array([i,k,0,0])}}});
  m.jouer(d,1);await tours(60);for(let k=0;k<9;k++){audio.passer(1);await tours(9)}
  if(repli)await new Promise(ok=>setTimeout(ok,300));a.equal(m.etat(),'attente');
  m.minuterie(-1);t.mock.timers.tick(5000);a.equal(m.etat(),'pause');lacher();await tours(60);for(let k=0;k<5;k++){audio.passer(1);await tours(5)}
  a.deepEqual([m.etat(),m.position().i,m.heure],['pause',2,0]);m.fermer()
 });
 test(`un passage répété se compte depuis sa première fois (${nom})`,async()=>{
  const x=lecteur(6,{repli}),{m,audio}=x;m.regler({fois:3});m.jouer(d,3);
  for(let k=0;k<200&&m.position().tour<3;k++){audio.passer(1);await tours(9)}
  const p=await ici(x);a.deepEqual([p.i,p.tour],[3,3]);m.regler({boucle:C.boucle(d,1,2,3,p.i)});a.equal(m.position().tour,1);await ecouter(x,10);
  a.deepEqual(audio.entendu.slice(0,10).map(y=>y.i),[3,4,5,3,4,5,3,4,5,6]);m.fermer()
 })
}
test('lecture simple : toucher un autre vers fait taire le premier tout de suite, et la fin du premier ne fait rien sauter',async()=>{
 let lacher;const lent=new Promise(ok=>{lacher=ok}),audio=new Poste,m=Moteur.creer({audio,repli:true,cache:{preparer(){},async*flux(y,i){if(i===5)await lent;yield new Uint8Array([i,0,0])}}});
 m.jouer(d,1);await tours(5);audio.passer(1);a.deepEqual(audio.entendu.map(y=>y.i),[1]);
 const avant=audio.sonne;m.jouer(d,5);await tours(5);for(let k=0;k<9;k++){audio.passer(1);await tours(3)}audio.dire('ended');await tours(5);
 a.deepEqual([audio.entendu.map(y=>y.i),audio.sonne-avant,m.position().i],[[1],0,5]);lacher();await tours(5);audio.passer(1);a.deepEqual([audio.entendu.map(y=>y.i),m.etat()],[[1,5],'lecture']);m.fermer()
});
/* ---- Safari ---- */
/* Un autre navigateur, le temps d'un essai : la valeur « undefined » retire ce que le nôtre sait faire. */
const ailleurs=async(moyens,f)=>{const avant=Object.keys(moyens).map(k=>[k,globalThis[k]]);Object.assign(globalThis,moyens);try{return await f()}finally{for(const[k,v]of avant)globalThis[k]=v}};
test('sur un iPhone, le flux « géré » sert de flux continu, et le son ne part pas vers un autre appareil',async()=>{
 await ailleurs({MediaSource:undefined,ManagedMediaSource:Source},async()=>{
  a.equal(Moteur.possible(),true);const x=lecteur(9);x.m.jouer(d,0);await ecouter(x,99);
  a.deepEqual([x.audio.entendu.map(e=>e.i),x.m.etat(),x.audio.sauts,x.audio.disableRemotePlayback],[[0,1,2,3,4,5,6],'fin',0,true])
 });
 await ailleurs({MediaSource:class{static isTypeSupported(){return false}},ManagedMediaSource:undefined},()=>a.equal(Moteur.possible(),false));
 await ailleurs({MediaSource:undefined,ManagedMediaSource:undefined},()=>a.equal(Moteur.possible(),false))
});
test('un flux qui ne s’ouvre jamais se dit, au lieu de laisser attendre',async t=>{
 const ouvrir=URL.createObjectURL;URL.createObjectURL=m=>m;t.mock.timers.enable({apis:['setTimeout']});
 try{
  const x=lecteur(3);x.m.jouer(d,1);await tours(5);a.deepEqual([x.m.etat(),x.rates],['attente',[]]);
  for(let k=0;k<2;k++){t.mock.timers.tick(3000);await tours(8)}  // il est rebâti une fois
  a.deepEqual([x.m.etat(),x.rates,x.m.position().i],['pause',['lecture'],1])
 }finally{URL.createObjectURL=ouvrir}
});
test('la lecture simple reçoit des échantillons ; si l’appareil refuse de décoder, ou ne répond pas, elle reçoit le WebM',async t=>{
 const Simple=globalThis.Blob;
 const essai=async decodeAudioData=>{
  const recus=new Set;let demandes=0;
  class Fichier{constructor([b],{type}){recus.add(type);if(type==='audio/wav')a.equal(String.fromCharCode(...b.subarray(0,4)),'RIFF');this.m=type==='audio/wav'?d.m[b[44]]:new Simple([b]).m}}
  return ailleurs({Blob:Fichier,OfflineAudioContext:class{decodeAudioData(b){demandes++;return decodeAudioData(b)}}},async()=>{
   const x=lecteur(5,{repli:true});x.m.jouer(d,3);for(let k=0;k<9&&x.m.etat()!=='fin';k++){await tours(5);t.mock.timers.tick(3000);await ecouter(x,99)}
   return[x.audio.entendu.map(y=>y.i),x.m.etat(),[...recus].join(),x.rates.length,demandes]
  })
 };
 t.mock.timers.enable({apis:['setTimeout']});
 // Le numéro du morceau sert d'échantillon : on reconnaît ainsi ce qui a été décodé.
 a.deepEqual(await essai(async b=>({getChannelData:()=>Float32Array.of((new Uint8Array(b)[TETE]+.5)/32767)})),[[3,4,5,6],'fin','audio/wav',0,4]);
 a.deepEqual(await essai(async()=>{throw Error('refus')}),[[3,4,5,6],'fin','audio/webm',0,1]);  // on ne le lui demande qu'une fois
 a.deepEqual(await essai(()=>new Promise(()=>{})),[[3,4,5,6],'fin','audio/webm',0,1])
});
