/* Écoute & Trajet : suivre des yeux.
   En grand écran, tant que l'écran reste allumé, ce qui se récite s'écrit en grand et avance avec la voix : les versets d'une sourate,
   dans la lecture du récitant, avec leur traduction ; les vers d'une khassaïde, quand sa voix est calée sur son texte.
   On fait défiler à la main quand on veut lire plus loin : après quelques secondes, le texte revient de lui-même à la voix.
   Un appui sur une ligne y emmène la voix. Écran éteint, ou sans texte à montrer, la présentation simple reste celle d'avant. */
const EcouteSuivi=(()=>{
'use strict';
const C=EcouteCoeur,REVENIR=6000,BATTRE=120,AVANCE=120;  // la ligne s'allume un rien avant la voix : l'œil est déjà là quand elle commence
const arabe=s=>/\p{Script=Arabic}/u.test(s),lecture=voix=>Recitants.de(Recitants.sure(voix)).lecture;

/* ---- Ce qui s'écrit ---- */
async function sourate(p,voix,corps){
 let t=null;
 if(lecture(voix)==='w')try{t=(await Apprendre.sourate('w',p.s)).map(v=>v.t)}catch{notice('Le texte Warsh n’a pas pu être lu : voici le texte Hafs.')}
 return {coran:true,l:C.suite(p).map(x=>{const v=corps.byKey(x.s+':'+x.a);return x.b?{ar:[v.ar]}:{n:x.a,ar:[t?t[x.a-1]:v.ar],fr:v.fr||''}})};
}
async function oeuvre(p){
 const x=await OeuvresMagasin.fiche(p.id),t=x?.f.pistes.find(y=>y.id===p.p);
 if(!t||!x.f.vers.length)return null;
 const parties=new Map(x.f.parties);
 return {reperes:t.reperes,l:x.f.vers.map((v,i)=>({titre:parties.get(i)||'',ar:[v[0],v[1]].filter(Boolean),ph:v[2]||'',fr:v[3]||v[4]||''}))};
}

function creer({son,corps,change}){
 let cle='',texte=null,attend=false,z=null,ici=-2,demi=-1,libre=0,bat=0,tour=0;
 const cleDe=()=>{const p=son.position()?.piste;return p?C.cle(p)+(p.t==='s'?'|'+lecture(son.memoire.voix):''):''};
 /* Le texte de la piste en cours ; il se lit une fois, puis l'écran est redit. */
 function charger(){
  const p=son.position()?.piste,k=cleDe(),t=++tour;
  cle=k;texte=null;attend=!!p&&p.t!=='l';
  if(!attend)return;
  (p.t==='s'?sourate(p,son.memoire.voix,corps()):oeuvre(p)).catch(()=>null).then(x=>{if(t===tour){attend=false;texte=x;change()}});
 }
 /* Y a-t-il un texte à suivre ? Vrai aussi pendant qu'il se lit : l'écran ne change pas deux fois de visage entre deux pistes. */
 const a=()=>{if(cle!==cleDe())charger();return attend||!!texte};
 const ligne=(x,k)=>`${x.titre?`<h3>${e(x.titre)}</h3>`:''}<button type="button" class="ec-l" id="ec-l${k}" data-ec="ligne:${k}" data-t="${C.corpsDe(x.ar.join(' '))}">
  <span class="ec-l-t${texte.coran?' ec-l-coran':''}"${arabe(x.ar[0])?' lang="ar" dir="rtl"':' dir="auto"'}>${x.ar.map(v=>`<b>${e(v)}</b>`).join(' ')}</span>
  ${x.ph?`<em>${e(x.ph)}</em>`:''}${x.fr?`<small>${e(x.fr)}</small>`:''}${x.n?`<i>${x.n}</i>`:''}</button>`;
 const dedans=()=>texte?texte.l.map(ligne).join(''):'';
 /* L'écran vient d'être redessiné : on retrouve sa place, sans glisser depuis le début. */
 function poser(el){
  z=el;ici=-2;demi=-1;libre=0;
  for(const n of ['pointerdown','wheel','touchmove'])z.addEventListener(n,()=>{libre=Date.now()+REVENIR},{passive:true});
  suivre(true);
 }
 function viser(el,part,net){
  const vue=z.clientHeight,haut=el.offsetHeight,marge=vue*.12;  // le haut et le bas du cadre s'estompent : un long verset commence sous le voile
  const y=haut<=vue-2*marge?el.offsetTop-(vue-haut)/2:el.offsetTop-marge+(haut-vue+2*marge)*part;
  if(Math.abs(z.scrollTop-y)<1)return;
  z.scrollTo({top:y,behavior:net||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 function suivre(net){
  if(!z?.isConnected||!texte)return;
  const p=son.position();
  if(!p||cle!==cleDe())return;
  const o=texte.reperes?C.lieu(texte.reperes,p.ms+AVANCE,p.duree):{l:p.n,m:0,part:p.duree?Math.min(1,p.au/p.duree):0};
  const neuf=o.l!==ici;
  if(neuf||o.m!==demi){
   const avant=z.querySelector('.ec-ici'),el=o.l<0?null:z.querySelector('#ec-l'+o.l);
   if(avant!==el){avant?.classList.remove('ec-ici');avant?.removeAttribute('aria-current');el?.classList.add('ec-ici');el?.setAttribute('aria-current','true')}
   z.querySelector('.ec-dit')?.classList.remove('ec-dit');
   if(el&&o.m)el.querySelectorAll('b')[o.m-1]?.classList.add('ec-dit');
   ici=o.l;demi=o.m;
  }
  // À la main, on lit où l'on veut ; à l'arrêt aussi. La voix ne reprend le texte que lorsqu'elle avance.
  if(net||Date.now()>libre&&son.etat()==='lecture'){
   const el=ici<0?null:z.querySelector('#ec-l'+ici);
   if(el)viser(el,o.part,net||!neuf&&el.offsetHeight>z.clientHeight*.76);
  }
 }
 /* Un appui sur une ligne : la voix y va. Une khassaïde qui revient sur un vers est prise à son passage le plus proche. */
 function aller(k){
  libre=0;
  if(texte?.coran)return son.viser(k);
  const r=texte?.reperes||[],i=OeuvresCoeur.passage(r,k,son.position()?.ms||0);
  if(i<0){notice(r.length?'Ce vers n’est pas dit dans cette voix.':'Cette voix n’est pas encore calée sur le texte.');return}
  son.amorcer();son.viser(r[i][0]);
 }
 return {
  a,dedans,poser,aller,
  /* Une voix qui n'est pas calée : le texte est là, mais il se tourne à la main. */
  get main(){return !!texte?.reperes&&!texte.reperes.length},
  get long(){return (texte?.l.length||0)>400},
  get plus(){return texte?{ph:texte.l.some(x=>x.ph),fr:texte.l.some(x=>x.fr)}:{}},
  battre(oui){clearInterval(bat);bat=0;if(oui)bat=setInterval(()=>{if(!document.hidden)suivre()},BATTRE)},
  replacer(){if(z)suivre(true)}
 };
}
return {creer};
})();
