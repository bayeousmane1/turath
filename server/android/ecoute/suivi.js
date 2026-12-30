/* Écoute & Trajet : suivre des yeux.
   En grand écran, tant que l'écran reste allumé, ce qui se récite s'écrit comme dans un manuscrit enluminé, un verset à la fois, au milieu de
   son cadre d'or : l'arabe, qui s'éclaire mot après mot avec la voix ; la phonétique, qui avance avec lui ; la traduction. Le verset suivant
   attend dessous, et monte prendre sa place. Les lettres prennent la plus grande taille qui laisse tout tenir, du téléphone à l'écran d'une salle.
   Un verset trop long se donne en plusieurs temps, coupé là où l'on s'arrête : le cadre et la traduction restent, l'arabe avance.
   Une khassaïde fait de même, vers après vers, quand sa voix est calée sur son texte ; sinon, son texte se lit en liste et se tourne à la main. */
const EcouteSuivi=(()=>{
'use strict';
const C=EcouteCoeur;
const AVANCE=120,ENCRE=60;      // le vers, puis le mot, s'allument un rien avant la voix : l'œil est déjà là quand elle commence
const LEVER=340,RESTE=240;      // la suite monte juste avant d'être dite, et jamais avant que le dernier mot soit fini
const VIF=30,CALME=140;         // entre deux images : pendant la voix, et le reste du temps
const PAS=900;                  // la durée d'un passage d'un verset à l'autre
const arabe=s=>/\p{Script=Arabic}/u.test(s),lecture=voix=>Recitants.de(Recitants.sure(voix)).lecture;
const pose=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne=(a,x,b)=>Math.max(a,Math.min(b,x));

/* ---- Ce qui s'écrit ---- */
/* À quel instant chaque mot est dit, pour cette voix. Un verset que l'on n'a pas su caler, ou dont les mots ne sont pas ceux de l'écran, s'éclaire en entier. */
async function calage(voix,l,mots){
 const t=new Map();
 for(const s of new Set(l.map(x=>x.s)))t.set(s,await Recitants.mots(voix,s).catch(()=>null));
 return l.map((x,i)=>{const suite=C.suiteDe(t.get(x.s)?.[x.a-1]||'');return C.combien(suite)===mots[i].length?suite:null});
}
/* Les mots où ce récitant s'arrête pour reprendre son souffle, puis continue. */
const souffles=suite=>(suite||[]).flatMap(([,m],i,l)=>{const a=l[i-1]?.[1],b=l[i+1]?.[1];return m===-2&&a>=0&&(b===a+1||b===-1||b===undefined)?[a]:[]});
async function sourate(p,voix,corps){
 const warsh=lecture(voix)==='w';
 let t=null;
 if(warsh)try{t=(await Apprendre.sourate('w',p.s)).map(v=>v.t)}catch{notice('Le texte Warsh n’a pas pu être lu : voici le texte Hafs.')}
 const l=C.suite(p),vers=l.map(x=>corps.byKey(x.s+':'+x.a)),ar=l.map((x,i)=>t&&!x.b?t[x.a-1]:vers[i].ar);
 const mots=ar.map(x=>{const m=Oreille.mots(x).map(m=>m.t);return m.join(' ')===x?m:[x]});
 const suites=warsh&&!t?[]:await calage(Recitants.sure(voix),l,mots);
 return {coran:true,l:l.map((x,i)=>{
  const suite=suites[i]||null,haltes=souffles(suite);
  // La phonétique suit la lecture Hafs, écrite avec toutes ses voyelles ; les signes propres au Warsh ne se transcrivent pas de même.
  return {...(x.b?{b:true}:{n:x.a,fr:vers[i].fr||''}),mots:[mots[i]],suite,haltes,ph:warsh?null:()=>Phonetique.verset(mots[i],haltes)};
 })};
}
async function oeuvre(p){
 const x=await OeuvresMagasin.fiche(p.id),t=x?.f.pistes.find(y=>y.id===p.p);
 if(!t||!x.f.vers.length)return null;
 const parties=new Map(x.f.parties),l=x.f.vers.map((v,i)=>({n:i+1,titre:parties.get(i)||'',mots:[v[0],v[1]].filter(Boolean).map(m=>m.trim().split(/\s+/)),haltes:v[1]&&v[0]?[v[0].trim().split(/\s+/).length-1]:[],ph:v[2]?()=>v[2].trim().split(/\s+/):null,fr:v[3]||v[4]||''}));
 const part=(k,m)=>l[k]?m&&l[k].mots[m-1]||l[k].mots.flat():[];
 return {reperes:t.reperes,l,part,pas:C.rythme(t.reperes,(k,m)=>part(k,m).reduce((n,x)=>n+C.lettres(x),0)),suites:new Map};
}
/* Les mots du passage en cours d'une œuvre : son vers, ou la moitié que dit le repère. */
function passage(x,ms,duree){
 const r=x.reperes;
 let i=r.length;
 while(i&&r[i-1][0]>ms)i--;
 i--;
 if(i<0||r[i][1]<0||!x.l[r[i][1]])return null;
 if(!x.suites.has(i)){
  const [de,k,m]=r[i],n=m===2&&x.l[k].mots[1]?x.l[k].mots[0].length:0;
  x.suites.set(i,C.partage(x.part(k,m),de,r[i+1]?.[0]??Math.max(duree,de+1500),x.pas,n));
 }
 return x.suites.get(i);
}

/* ---- L'enluminure ---- */
/* Une étoile à n branches, autour du centre : l'entrelacs, les rosaces et le médaillon sont faits d'elle. */
const etoile=(R,n=8,k=.7654,d=0)=>'M'+Array.from({length:2*n},(_,i)=>{const r=i%2?R*k:R,a=d+Math.PI*i/n;return (r*Math.sin(a)).toFixed(2)+' '+(-r*Math.cos(a)).toFixed(2)}).join('L')+'Z';
const rosace=(c='')=>`<svg class="ec-ros${c}" viewBox="-12 -12 24 24" aria-hidden="true"><path d="${etoile(11)}"/><circle r="4.6"/><circle r="1.8"/></svg>`;
const treillis=(nom,t)=>`<svg class="ec-treillis ${nom}" aria-hidden="true"><defs><pattern id="${nom}" width="${t}" height="${t}" patternUnits="userSpaceOnUse"><g transform="translate(${t/2} ${t/2})"><path d="${etoile(t/2)}"/><path d="${etoile(t*.24,8,.7654,Math.PI/8)}"/><path d="${[0,1,2,3,4,5,6,7].map(i=>{const a=Math.PI/8+Math.PI*i/4,s=Math.sin(a),c=-Math.cos(a);return `M${(s*t*.24).toFixed(2)} ${(c*t*.24).toFixed(2)}L${(s*t*.3827).toFixed(2)} ${(c*t*.3827).toFixed(2)}`}).join('')}"/></g></pattern></defs><rect width="100%" height="100%" fill="url(#${nom})"/></svg>`;
const MEDAILLON=`<svg class="ec-medaillon" viewBox="-100 -100 200 200" aria-hidden="true"><g><circle r="99"/><circle r="96.5"/>${[0,1,2,3,4,5,6,7].map(i=>`<rect x="-68" y="-68" width="136" height="136" transform="rotate(${i*11.25})"/>`).join('')}<circle r="66"/></g></svg>`;
const bout=c=>`<svg class="ec-bout ${c}" viewBox="0 0 30 48" preserveAspectRatio="none" aria-hidden="true"><path d="M30.5 1L2 24L30.5 47"/><path d="M30.5 5.5L8 24L30.5 42.5"/></svg>`;
const CARTOUCHE=[bout('ec-b-g'),bout('ec-b-d')];
const COINS=`<span class="ec-marge" aria-hidden="true">${rosace().repeat(4)}</span>`;

/* De la poussière d'or, qui se lève de la lumière : peu de grains, lents. Elle s'arrête avec la voix. */
function poudre(toile){
 const g=toile.getContext('2d'),grains=[],point=document.createElement('canvas');
 let l=0,h=0,avant=0,du=0;
 point.width=point.height=16;
 return {
  tailler(w,y,couleur){
   l=toile.width=w;h=toile.height=y;grains.length=0;
   const q=point.getContext('2d'),d=q.createRadialGradient(8,8,0,8,8,8);
   d.addColorStop(0,couleur);d.addColorStop(.35,couleur+'88');d.addColorStop(1,couleur+'00');
   q.clearRect(0,0,16,16);q.fillStyle=d;q.fillRect(0,0,16,16);
  },
  tour(t,x,y,r,vif){
   const dt=Math.min(80,t-avant)/1000;
   avant=t;
   if(!l||!vif&&!grains.length)return;
   du+=vif?dt*Math.min(9,l/70):0;
   while(du>=1){du--;if(grains.length<48){const a=Math.random()*6.28,q=Math.sqrt(Math.random())*r;grains.push({x:x+Math.cos(a)*q,y:y+Math.sin(a)*q*.5,s:1.6+Math.random()*3.4,v:9+Math.random()*20,b:Math.random()*6.28,t:0,d:2.6+Math.random()*2.8})}}
   g.clearRect(0,0,l,h);
   for(let i=grains.length;i--;){
    const p=grains[i];
    p.t+=dt;p.y-=p.v*dt;p.b+=dt*1.3;
    if(p.t>p.d){grains.splice(i,1);continue}
    g.globalAlpha=Math.sin(Math.PI*p.t/p.d)*.75;
    g.drawImage(point,p.x+Math.sin(p.b)*7-p.s,p.y-p.s,p.s*2,p.s*2);
   }
   g.globalAlpha=1;
  }
 };
}

function creer({son,corps,change}){
 let cle='',texte=null,attend=false,bat=0,apres=0,tour=0;
 let z=null,plateau=null,Z=null,mises=new Map,cartes=new Map,ici=null,sens=null,suite=0,grains=null;
 let mot=NaN,lieuDit=null,ecrit=null;      // « ecrit » : le texte qui est sur la scène
 const cleDe=()=>{const p=son.position()?.piste;return p?C.cle(p)+(p.t==='s'?'|'+Recitants.sure(son.memoire.voix):''):''};
 /* Le texte de la piste en cours ; il se lit une fois, puis l'écran est redit. */
 function charger(){
  const p=son.position()?.piste,k=cleDe(),t=++tour;
  cle=k;texte=null;attend=!!p&&p.t!=='l';
  if(!attend)return;
  (p.t==='s'?sourate(p,son.memoire.voix,corps()):oeuvre(p)).catch(()=>null).then(x=>{if(t===tour){attend=false;texte=x;change()}});
 }
 /* Y a-t-il un texte à suivre ? Vrai aussi pendant qu'il se lit : l'écran ne change pas deux fois de visage entre deux pistes. */
 const a=()=>{if(cle!==cleDe())charger();return attend||!!texte};
 const main=()=>!!texte?.reperes&&!texte.reperes.length;
 const plat=x=>x.plat||(x.plat=x.mots.flat());
 const dire=x=>x.lu||(x.lu=x.ph?x.ph():[]);
 const langue=x=>arabe(x.mots[0][0]||'')?' lang="ar" dir="rtl"':' dir="auto"';

 /* ---- Une voix qui n'est pas calée : tout le texte, en liste ---- */
 const ligne=x=>`${x.titre?`<h3>${e(x.titre)}</h3>`:''}<div class="ec-l" data-t="${C.corpsDe(plat(x).join(' '))}">
  <p class="ec-l-t"${langue(x)}>${x.mots.map(v=>`<b>${e(v.join(' '))}</b>`).join(' ')}</p>${x.ph?`<em>${e(dire(x).join(' '))}</em>`:''}${x.fr?`<small>${e(x.fr)}</small>`:''}</div>`;
 const dedans=()=>main()?texte.l.map(ligne).join('')
  :`${treillis('ec-tr-or',96)}<div class="ec-plateau">${MEDAILLON}<span class="ec-cadre ec-fond"></span><span class="ec-lueur"><i></i></span>${treillis('ec-tr-nuit',48)}<canvas class="ec-poudre" aria-hidden="true"></canvas>
  <span class="ec-cadre ec-flanc"></span><span class="ec-cadre ec-flanc ec-c-d"></span><span class="ec-cadre ec-haute" aria-hidden="true"><i></i>${rosace()}<i></i></span>
  <span class="ec-cadre ec-basse" aria-hidden="true"><i></i><b class="ec-num"><svg viewBox="-24 -24 48 48"><path d="${etoile(23)}"/><path d="${etoile(18.5)}"/></svg><span></span></b><i></i></span>
  <div class="ec-gabarit" aria-hidden="true"></div></div>`;

 /* ---- La mise en page : la plus grande lettre qui laisse tout tenir ---- */
 function mesurer(){
  const s=z.parentElement,w=s.clientWidth,h=s.clientHeight,U=Math.min(w,h),v=son.memoire.vue;
  if(!w||!h)return false;
  const q=n=>s.querySelector(n),tete=q('.ec-tete-s'),debout=h>w*1.1,G=[.82,1,1.2,1.42][v.t];
  const haut=tete.offsetTop+tete.offsetHeight+U*.035,touches=q('.ec-commandes').offsetTop-U*.02,bas=q('.ec-avance').offsetTop-U*.02,fin=debout?touches:bas;
  const marge=debout?borne(14,U*.05,46):borne(16,U*.11,150),large=w-2*marge,pad=borne(13,U*.042,44),ecart=borne(8,U*.026,28),astre=borne(36,U*.064,66)/2;      // l'étoile du numéro mord sur le bas du cadre
  const dessous=debout?borne(64,(fin-haut)*.2,210):Math.max(bas-touches,h*.17);
  Z={cle:[w,h,v.t,v.ph,v.fr].join(),w,h,U,G,haut,fin,bas,pad,ecart,dessous,debout,x:marge,large,W:large-2*pad,astre,H:fin-haut-dessous-2*pad-ecart-astre*1.8,min:borne(22,U*.06*G,100),max:borne(36,U*.14*G,230),vise:borne(26,U*.08*G,150),suivant:debout?borne(30,U*.084,74):borne(21,U*.066,72)};
  const p=(n,x)=>z.style.setProperty(n,x);
  p('--cx',marge+'px');p('--cl',large+'px');p('--x',marge+pad+'px');p('--l',Z.W+'px');
  p('--pmin',borne(15,U*.031,38)+'px');p('--pmax',borne(20,U*.05,66)+'px');p('--smin',borne(15,U*.029,36)+'px');p('--smax',borne(18,U*.042,54)+'px');
  Z.baisse=debout?Math.max(0,bas-touches)*.5:0;p('--baisse',Z.baisse+'px');
  z.dataset.debout=debout?'1':'';
  const toile=z.querySelector('.ec-poudre');
  grains=pose()?null:grains||poudre(toile);
  grains?.tailler(w,h,getComputedStyle(s).getPropertyValue('--grain').trim()||'#ffd978');
  return true;
 }
 /* Une carte : les mots de « de » à « a », et leur phonétique dessous. */
 function carte(x,de,a){
  const v=son.memoire.vue,lu=v.ph?dire(x):[],n=plat(x).length,un=(l,c)=>l.map(t=>`<span class="${c}">${e(t)}</span>`).join(' ');
  let i=0;
  const ar=x.mots.map(m=>{const b=m.slice(Math.max(0,de-i),Math.max(0,a-i));i+=m.length;return b.length?`<b>${un(b,'ec-w')}</b>`:''}).filter(Boolean).join(' ');
  return `${x.titre&&!de?`<h3>${e(x.titre)}</h3>`:''}<p class="ec-c-ar${texte.coran?' ec-l-coran':''}"${langue(x)}>${ar}</p>${lu.length?`<p class="ec-c-ph" lang="ar-Latn">${un(lu.length===n?lu.slice(de,a):lu,'ec-m')}</p>`:''}`;
 }
 /* Où couper un verset trop long : à peu près en parts égales, de préférence là où le récitant respire, ou là où le texte marque un arrêt. */
 function couper(x,m){
  const l=plat(x),cumul=[0];
  for(const t of l)cumul.push(cumul.at(-1)+C.lettres(t));
  const part=cumul.at(-1)/m,b=[0];
  for(let j=1;j<m;j++){
   let mieux=null;
   for(let i=b.at(-1)+1;i<=l.length-(m-j);i++){
    const loin=Math.abs(cumul[i]-part*j)/part,s=loin-(loin<.5?(x.haltes.includes(i-1)?.45:0)+(/[ۖۗۘۚۛ]\s*$/.test(l[i-1])?.3:0):0);
    if(!mieux||s<mieux[0])mieux=[s,i];
   }
   b.push(mieux?mieux[1]:l.length);
  }
  return b.map((d,i)=>[d,b[i+1]??l.length]).filter(([d,f])=>f>d);
 }
 /* Les temps d'un long verset : le moins possible, pourvu que les lettres restent grandes. La largeur de chaque mot se mesure une fois ;
    toutes les tailles s'essaient ensuite par le calcul, sans rien redessiner. */
 function temps(x,c,libre){
  const g=c.parentElement,l=plat(x),n=l.length,ph=c.querySelector('.ec-c-ph'),ar=c.querySelector('.ec-c-ar'),deux=!!ph&&ph.childElementCount===n;
  g.style.setProperty('--f','100px');
  const large=(z,q)=>{const t=parseFloat(getComputedStyle(z).fontSize),b=[...z.querySelectorAll(q)],r=b.map(y=>y.getBoundingClientRect().width/t),m=document.createElement('span');m.style.whiteSpace='pre';m.textContent=' ';z.append(m);const e=m.getBoundingClientRect().width/t;m.remove();return {r,e:e||.25}};
  const A=large(ar,'.ec-w'),B=deux?large(ph,'.ec-m'):null,[pmin,pmax]=['--pmin','--pmax'].map(v=>parseFloat(z.style.getPropertyValue(v)));
  const lignes=(m,t,d,a)=>{let k=1,w=0;for(let i=d;i<a;i++){const q=m.r[i]*t;if(w&&w+m.e*t+q>Z.W){k++;w=q}else w+=(w?m.e*t:0)+q}return k};
  const haut=(f,[d,a])=>{const p=borne(pmin,f*.4,pmax);return f*(2.02*lignes(A,f,d,a)-.32)+(B?p*(1.42*lignes(B,p,d,a)+.42):0)};
  let bon=null;
  for(let m=1;m<=n;m++){
   const parts=couper(x,m),tient=f=>parts.every(p=>haut(f,p)<=libre);
   if(!tient(Z.min))continue;
   let a=Z.min,b=Z.vise;
   if(tient(b))a=b;else for(let i=0;i<6;i++){const q=(a+b)/2;if(tient(q))a=q;else b=q}
   if(!bon||a>bon.f*1.04)bon={parts,f:a};
   if(a>=Z.vise*.94||n/m<5)break;
  }
  return bon||{parts:couper(x,Math.max(1,Math.ceil(n/3))),f:Z.min};
 }
 function tenir(k){
  const q=k+'|'+Z.cle;
  if(mises.has(q))return mises.get(q);
  const x=texte.l[k],g=z.querySelector('.ec-gabarit'),n=plat(x).length,fr=son.memoire.vue.fr&&x.fr;
  g.innerHTML=`<div class="ec-g-c">${carte(x,0,n)}</div>${fr?`<p class="ec-sens">${e(x.fr)}</p>`:''}`;
  const c=g.firstElementChild,s=g.children[1],ecart=fr?Z.ecart:0;
  const taille=f=>g.style.setProperty('--f',f+'px'),bas=()=>s?s.offsetHeight:0,remplir=([d,f])=>{c.innerHTML=carte(x,d,f)};
  const plusGrand=tient=>{let a=Z.min,b=Z.max;if(tient(b))return b;for(let i=0;i<7;i++){const m=(a+b)/2;if(tient(m))a=m;else b=m}return a};
  const essai=f=>{taille(f);return c.offsetHeight+bas()+ecart<=Z.H};
  let parts=[[0,n]],f=Z.min,hs=0,pas=0;
  const entier=essai(Z.min);
  if(entier){
   // Un hémistiche se dit d'un trait : chacun garde sa ligne tant que les lettres restent assez grandes pour cela, sauf si l'on en demande de plus grandes.
   const trait=f=>essai(f)&&[...c.querySelectorAll('.ec-c-ar b')].every(b=>b.offsetHeight<f*2.7);
   f=plusGrand(!texte.coran&&son.memoire.vue.t<2&&trait(Z.vise*.7)?trait:essai);
   if(!son.memoire.vue.t)f=Math.max(Z.min,f*.8);
   taille(f);hs=bas();
  }
  // En entier d'un seul coup d'œil, tant que les lettres restent grandes ; sinon, en plusieurs temps. Un vers ne se coupe que si l'on demande de grandes lettres.
  if(!entier||(texte.coran||son.memoire.vue.t>1)&&f<Z.vise*.82){
   const seul=entier&&{f,hs};
   if(entier)taille(Z.min);
   // La traduction garde une fenêtre de lignes entières, qui la déroule avec la voix ; l'arabe prend le reste, en plusieurs temps s'il le faut.
   const fenetre=()=>{if(!s)return;const tout=bas();pas=parseFloat(getComputedStyle(s).lineHeight);hs=Math.min(tout,Math.max(2,Math.floor(Z.H*.3/pas))*pas);if(hs>tout-2){hs=tout;pas=0}};
   const placer=()=>{fenetre();({parts,f}=temps(x,c,Z.H-hs-ecart));taille(f)};
   placer();
   const avant=hs;fenetre();                                 // ses lettres ont grandi avec l'arabe : autant de lignes entières qu'il en tient à cette taille
   if(hs>avant+1){taille(f);placer();fenetre()}
   if(seul&&f<seul.f*1.12){parts=[[0,n]];({f,hs}=seul);pas=0}
   taille(f);
  }
  const hc=parts.map(p=>{if(parts.length>1)remplir(p);return c.offsetHeight}),haut=Math.max(...hc);
  const r={k,f,parts,hc,haut,hs,fr:s?s.offsetHeight:0,pas,H:haut+(hs?hs+ecart:0)+2*Z.pad+Z.astre*.8,ecart};
  g.replaceChildren();
  mises.set(q,r);
  return r;
 }
 /* Ce qui vient après : la suite du même verset, ou le verset d'après. */
 const suivant=(k,p)=>{const m=tenir(k);return p+1<m.parts.length?[k,p+1]:k+1<texte.l.length?[k+1,0]:null};

 /* ---- Les cartes ---- */
 function batir(k,p){
  const x=texte.l[k],m=tenir(k),[de,a]=m.parts[p],el=document.createElement('div');
  el.className='ec-carte'+(x.suite||texte.reperes?'':' ec-tout')+(x.b?' ec-basmala':'');
  el.dataset.k=k;el.dataset.p=p;el.setAttribute('aria-hidden','true');
  el.style.setProperty('--f',m.f+'px');
  el.innerHTML=carte(x,de,a);
  plateau.append(el);
  const c={el,k,p,de,a,x,m,w:[...el.querySelectorAll('.ec-w')],ph:[...el.querySelectorAll('.ec-m')]};
  cartes.set(k+':'+p,c);
  return c;
 }
 /* Le verset qui attend dessous est plus petit, et s'arrête toujours au-dessus de la ligne d'avancée. */
 const reduit=(m,p)=>borne(.2,Math.min(Z.suivant/m.f,(Z.bas-Z.baisse-ici.sous-Z.U*.012)/m.hc[p]),.72);
 function placer(c,etat){
  const {m,p,el}=c;
  c.etat=etat;
  const h=m.hc[p],y=etat==='ici'?ici.y+(m.haut-h)/2:etat==='apres'?ici.sous:ici.y-h*.55-Z.U*.06,s=etat==='apres'?reduit(m,p):etat==='passe'?.86:1;
  if(etat==='apres')z.dataset.serre=ici.sous+h*s>Z.fin?'1':'';
  el.style.setProperty('--y',y.toFixed(1)+'px');el.style.setProperty('--e',s.toFixed(3));
  el.classList.toggle('ec-ici',etat==='ici');el.classList.toggle('ec-apres',etat==='apres');el.classList.toggle('ec-passe',etat==='passe');
  if(etat==='ici')el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden','true');
 }
 const oter=(c,t)=>setTimeout(()=>{if(c.etat==='passe'){c.el.remove();if(cartes.get(c.k+':'+c.p)===c)cartes.delete(c.k+':'+c.p)}},t);
 function preparer(){
  clearTimeout(suite);
  const v=ici&&suivant(ici.k,ici.p);
  if(!v)return;
  let c=cartes.get(v.join(':'));
  if(c?.etat==='passe'){c.el.remove();c=null}
  if(!c){c=batir(...v);placer(c,'passe');c.el.classList.add('ec-net');c.el.style.setProperty('--y',ici.sous+Z.U*.09+'px');c.el.style.setProperty('--e',reduit(c.m,c.p).toFixed(3));void c.el.offsetWidth;c.el.classList.remove('ec-net')}
  placer(c,'apres');
 }
 /* Le verset change : l'ancien s'élève et s'efface, le suivant monte et grandit, le cadre prend sa taille. */
 function entrer(k,p,net){
  const m=tenir(k),avant=ici,meme=avant?.k===k,v=suivant(k,p);
  const dessous=v?Math.min(Z.dessous,tenir(v[0]).hc[v[1]]*borne(.2,Z.suivant/tenir(v[0]).f,.72)):Z.dessous*.6;
  const libre=Z.fin-Z.haut-m.H-Z.astre-Z.ecart*.6-dessous,top=Z.haut+Math.max(0,libre/2);
  ici={k,p,x:texte.l[k],m,top,y:top+Z.pad,sous:top+m.H+Z.astre+Z.ecart*.6};
  ici.sens=ici.y+m.haut+m.ecart;
  if(net)z.classList.add('ec-net');
  z.style.setProperty('--ct',top.toFixed(1)+'px');z.style.setProperty('--chp',m.H.toFixed(1)+'px');z.style.setProperty('--ch',(m.H/100).toFixed(4));
  const c=cartes.get(k+':'+p)||batir(k,p),recule=avant&&(k<avant.k||meme&&p<avant.p);
  for(const [q,d] of cartes)if(d!==c&&d.etat!=='passe'){
   if(recule&&v&&q===v.join(':'))placer(d,'apres');else{placer(d,'passe');oter(d,net?0:PAS)}
  }
  if(!c.etat&&!net){c.el.classList.add('ec-net');placer(c,'passe');c.el.style.setProperty('--y',ici.y+Z.U*.12+'px');void c.el.offsetWidth;c.el.classList.remove('ec-net')}
  placer(c,'ici');ici.c=c;mot=NaN;
  if(!meme||net||!sens)traduire(net);
  const num=z.querySelector('.ec-num'),n=ici.x.n?String(ici.x.n):'';
  if(num.lastChild.textContent!==n||!num.dataset.n){num.lastChild.textContent=n;num.dataset.n=n.length;if(!net&&!pose())num.firstChild.animate?.([{transform:'rotate(-45deg)'},{transform:'none'}],{duration:PAS,easing:'cubic-bezier(.22,.8,.2,1)'})}
  z.dataset.b=ici.x.b?'1':'';
  z.style.setProperty('--my',(top+m.H/2).toFixed(1)+'px');
  if(net){void z.offsetWidth;z.classList.remove('ec-net');z.dataset.la='1';preparer()}else{clearTimeout(suite);suite=setTimeout(preparer,PAS*.6)}
 }
 /* La traduction a sa place à elle : elle ne bouge pas tant que le verset dure. Trop longue pour sa fenêtre, elle se déroule avec la voix. */
 function traduire(net){
  const vieux=sens,x=ici.x;
  sens=null;
  if(vieux){vieux.el.classList.remove('ec-ici');setTimeout(()=>vieux.el.remove(),net?0:PAS)}
  if(!ici.m.hs)return;
  const el=document.createElement('div');
  el.className='ec-dit'+(ici.m.pas?' ec-deroule':'');
  el.innerHTML=`<p class="ec-sens">${e(x.fr)}</p>`;
  el.style.setProperty('--f',ici.m.f+'px');el.style.setProperty('--y',ici.sens.toFixed(1)+'px');el.style.setProperty('--hs',ici.m.hs.toFixed(1)+'px');
  plateau.append(el);void el.offsetWidth;el.classList.add('ec-ici');
  sens={el,reste:ici.m.pas?Math.max(0,ici.m.fr-ici.m.hs):0,y:0};
 }
 function derouler(part){
  if(!sens?.reste)return;
  const y=Math.round(sens.reste*borne(0,part*1.12-.06,1)/ici.m.pas)*ici.m.pas;      // d'une ligne à la fois
  if(y!==sens.y){sens.y=y;sens.el.firstChild.style.transform=`translateY(${-y}px)`}
 }

 /* ---- Les mots, un à un ---- */
 /* La lueur se pose derrière le mot dit, et glisse jusqu'au suivant : elle passe sous l'entrelacs, qui se découpe dans sa lumière. */
 function lueur(w){
  const l=z.querySelector('.ec-lueur');
  l.classList.toggle('ec-la',!!w);
  if(!w)return;
  const L=w.offsetWidth,H=w.offsetHeight,x=Z.x+Z.pad+w.offsetLeft+L/2,y=ici.y+(ici.m.haut-ici.m.hc[ici.p])/2+w.offsetTop+H/2;
  lieuDit={x,y,r:Math.max(L,H)/2};
  l.style.setProperty('--h',H+'px');
  l.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${borne(1,L/H,2.6).toFixed(2)},1)`;
 }
 function eclairer(o){
  const c=ici.c,m=!o?-2:o.fini?o.m-.5:o.m,w=c.w[m-c.de]||null;    // entre deux mots : ceux d'avant sont dits, aucun n'est en cours
  if(m!==mot){
   c.w.forEach((x,i)=>{x.classList.toggle('ec-dit-w',i+c.de<m);x.classList.toggle('ec-ici-w',i+c.de===m);if(i+c.de!==m)x.style.removeProperty('--p')});
   if(w)w.dataset.m=w.textContent;
   if(c.ph.length===c.w.length)c.ph.forEach((x,i)=>{x.classList.toggle('ec-dit-w',i+c.de<m);x.classList.toggle('ec-ici-w',i+c.de===m)});
   mot=m;
   lueur(o&&!o.fini?c.w[Math.max(0,m-c.de)]:null);
  }
  z.classList.toggle('ec-souffle',!!o?.tait);
  if(!w)return;
  const part=o.tait||pose()?1:o.part;
  w.style.setProperty('--p',part.toFixed(3));
  // La phonétique d'une khassaïde n'a pas toujours autant de mots que l'arabe : elle avance avec lui, en proportion.
  if(c.ph.length!==c.w.length&&c.ph.length){
   const l=t=>t.length+1,tout=c.w.reduce((n,x)=>n+C.lettres(x.textContent),0),dit=c.w.slice(0,m).reduce((n,x)=>n+C.lettres(x.textContent),0)+part*C.lettres(w.textContent);
   let reste=dit/tout*c.ph.reduce((n,x)=>n+l(x.textContent),0),j=0;
   while(j<c.ph.length-1&&reste>l(c.ph[j].textContent))reste-=l(c.ph[j++].textContent);
   c.ph.forEach((x,i)=>{x.classList.toggle('ec-dit-w',i<j);x.classList.toggle('ec-ici-w',i===j)});
  }
 }

 /* L'écran vient d'être redessiné : on retrouve sa place, sans rien faire glisser. */
 function poser(el){
  clearTimeout(suite);
  z=el;plateau=z.querySelector('.ec-plateau');Z=null;ici=null;sens=null;grains=null;mot=NaN;lieuDit=null;ecrit=null;cartes=new Map;
  if(!plateau)return;
  let prise=null;
  z.addEventListener('pointerdown',ev=>{prise={x:ev.clientX,y:ev.clientY}});
  z.addEventListener('pointerup',ev=>{
   if(!prise)return;
   const x=ev.clientX-prise.x,y=ev.clientY-prise.y;
   prise=null;
   if(Math.abs(y)>46&&Math.abs(y)>1.4*Math.abs(x)){z.dataset.glisse='1';setTimeout(()=>{if(z)delete z.dataset.glisse},60);pas(y<0?1:-1)}
  });
  z.addEventListener('keydown',ev=>{const s={ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1}[ev.key];if(s){ev.preventDefault();pas(s)}});
  refaire();
  // La première fois, les lettres du Coran arrivent parfois après la page : on remesure avec elles.
  document.fonts?.load?.('40px TC','بسم').then(l=>{if(l.length&&z===el&&!el.dataset.lettres){el.dataset.lettres='1';refaire()}}).catch(()=>{});
 }
 function refaire(){
  if(!z?.isConnected||!texte||main())return;
  z.querySelectorAll('.ec-carte,.ec-dit').forEach(x=>x.remove());
  cartes=new Map;mises.clear();sens=null;ici=null;mot=NaN;Z=null;ecrit=texte;
  if(mesurer())suivre(true);
 }
 /* Une autre sourate, un autre poème : la scène reste, avec son cadre et sa lumière ; ce qui était écrit s'élève, et le nouveau texte vient à sa place. */
 function changer(){
  if(!plateau||!z.isConnected||ecrit===texte)return;
  clearTimeout(suite);
  if(ici){
   for(const c of cartes.values()){if(c.etat!=='passe')placer(c,'passe');setTimeout(()=>c.el.remove(),PAS)}
   if(sens){const {el}=sens;el.classList.remove('ec-ici');setTimeout(()=>el.remove(),PAS)}
   lueur(null);z.classList.remove('ec-souffle');
  }
  cartes=new Map;mises.clear();sens=null;ici=null;mot=NaN;ecrit=texte;
  if(texte)if(Z)suivre();else refaire();
 }
 addEventListener('resize',()=>{if(z?.isConnected&&Z&&(z.parentElement.clientWidth!==Z.w||z.parentElement.clientHeight!==Z.h))refaire()});

 /* Où en est la voix : le vers, le temps du verset, le mot. */
 function suivre(net){
  if(!z?.isConnected||!texte||!Z)return;
  const p=son.position();
  if(!p||cle!==cleDe())return;
  const r=texte.reperes,ms=r?p.ms:p.duree?p.au:-1;
  let k,q=null,o;
  if(r){
   o=C.lieu(r,ms+AVANCE,p.duree);
   k=o.l;
   if(k<0){const i=r.findIndex(x=>x[0]>ms&&x[1]>=0);k=i<0?ici?.k??r.findLast?.(x=>x[1]>=0)?.[1]??0:r[i][1]}      // l'ouverture, un interlude : le vers à venir est déjà là
   else q=C.motA(passage(texte,ms+ENCRE,p.duree)||[],ms+ENCRE);
  }else{
   o={part:p.duree?Math.min(1,p.au/p.duree):0};k=p.n;
   const s=texte.l[k]?.suite;
   if(s)q=C.motA(s,ms+ENCRE);
   // Le dernier mot est dit : le verset suivant monte pendant que la voix se tait.
   if(s&&son.etat()==='lecture'&&k+1<texte.l.length&&ms>s.at(-1)[0]+RESTE){k++;q=null}
  }
  if(!texte.l[k])return;
  const m=tenir(k);
  let t=0;
  if(m.parts.length>1){
   const n=plat(texte.l[k]).length,dans=i=>Math.max(0,m.parts.findIndex(([d,f])=>i>=d&&i<f));
   if(!texte.l[k].suite&&!r)t=dans(Math.min(n-1,Math.floor(o.part*n)));
   else if(q){
    t=dans(borne(0,Math.floor(q.fini?n-1:q.m),n-1));
    const s=r?null:texte.l[k].suite,b=s&&son.etat()==='lecture'?C.motA(s,ms+LEVER):null;      // le temps suivant se lève un instant avant son premier mot
    if(b&&!b.fini&&b.m>=0&&dans(b.m)===t+1)t++;
   }
  }
  if(!ici||ici.k!==k||ici.p!==t)entrer(k,t,net||!z.dataset.la);
  eclairer(q&&{...q,m:q.m});
  const n=plat(ici.x).length;
  derouler(q&&q.m>=0?q.fini?1:(q.m+q.part)/n:q||ici.x.suite||r?0:o.part);
  return q;
 }
 /* Une image après l'autre pendant la voix ; bien moins souvent à l'arrêt, et jamais page cachée. */
 function image(t){
  bat=requestAnimationFrame(image);
  const lit=son.etat()==='lecture';
  if(t<apres||document.hidden)return;
  apres=t+(lit?VIF:CALME);
  const q=suivre();
  if(grains&&lieuDit)grains.tour(t,lieuDit.x,lieuDit.y,lieuDit.r,lit&&!!q&&!q.tait);
 }
 /* D'un vers à l'autre, à la main : la voix y va. Une khassaïde qui revient sur un vers est prise à son passage le plus proche. */
 function pas(s){
  if(!texte||!ici)return;
  if(texte.coran){son.amorcer();return son.glisser(s)}
  const r=texte.reperes,k=ici.k+s,i=k<0||k>=texte.l.length?-1:OeuvresCoeur.passage(r,k,son.position()?.ms||0);
  if(i>=0){son.amorcer();son.viser(r[i][0])}
 }
 return {
  a,dedans,poser,pas,
  /* Une voix qui n'est pas calée : le texte est là, mais il se tourne à la main. */
  get main(){return main()},
  get long(){return (texte?.l.length||0)>400},
  get plus(){return texte?{ph:texte.l.some(x=>x.ph),fr:texte.l.some(x=>x.fr)}:{}},
  battre(oui){cancelAnimationFrame(bat);bat=0;apres=0;if(oui&&!main())bat=requestAnimationFrame(image)},
  replacer:refaire,changer
 };
}
return {creer,CARTOUCHE,COINS,rosace};
})();
