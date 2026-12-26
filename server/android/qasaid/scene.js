/* Qaṣâ’id : la lumière qui passe de mot en mot, et la scène plein écran que partagent la lecture immersive et Le Fil.
   Rien ne se mesure ni ne se redessine à chaque image : les mots changent de couleur quand la voix en change, et tout ce qui bouge n'est que déplacement et opacité. */
const QasaidScene=(()=>{
'use strict';
const C=QasaidCoeur,V=QasaidVues;

/* ---- La lumière ----
   Elle part un souffle avant le mot : le temps que l'œil la voie monter, l'oreille l'entend. Le texte reste du texte : seuls des mots entiers portent une couleur. */
const AVANCE=60;
function lumiere(){
 let l=[],mots=[],j=-1,k=0,vif=-1;
 const peindre=(k2,vif2)=>{
  for(let i=Math.min(k,k2);i<Math.max(k,k2);i++)mots[i]?.classList.toggle('qs-lueur',i<k2);
  if(vif!==vif2){mots[vif]?.classList.remove('qs-vif');mots[vif2]?.classList.add('qs-vif')}
  k=k2;vif=vif2
 };
 return{
  /* z : ce qui porte les mots du vers, déjà un par un ; temps : ce que rend C.paroles, vide quand rien ne se dit (un refrain). */
  poser(z,temps){
   const m=z?[...z.querySelectorAll('.qs-parole')]:[];
   if(m.length!==mots.length||m[0]!==mots[0]){peindre(0,-1);mots=m}
   l=temps;j=-2
  },
  /* Où en est la voix, en millisecondes. Rend le mot qui commence, ou null si rien n'a changé : c'est le cas de presque toutes les images. */
  suivre(ms,vite=1){
   const n=C.dernier(l,ms+AVANCE,x=>x.t);if(n===j)return null;j=n;
   const x=l[n];if(!x){peindre(0,-1);return{k:0}}
   const dure=((l[n+1]?.t??x.t+600)-x.t)/vite,mot=x.vif?x.k:-1;
   mots[mot]?.style.setProperty('--monte',Math.round(Math.max(140,Math.min(640,dure*.7)))+'ms');
   peindre(x.k,mot);return{k:x.k,mot:mots[mot],dure}
  }
 }
}

/* ---- La scène ----
   Le film tient en trois tableaux : le vers que l'on dit, celui d'avant, celui d'après, chacun posé à sa hauteur. Passer au suivant, c'est déplacer ces trois-là.
   La mise en page ne se calcule qu'une fois par vers, quand rien ne bouge ; le reste n'est que transformation et opacité.
   o : {z (la page), c (ce que l'on montre), echelle() (le réglage « taille du texte »), libre() (les commandes peuvent s'effacer), toucher(), pas(±1), peut(±1), sortir(),
        revenir() (les commandes reparaissent), feuille(±1) (dans Le Fil : {k, c} du passage d'après, ou d'avant, s'il est prêt)}
   c : {textes() (les moitiés de vers, pour choisir la taille), dire(clé) (le tableau, en HTML), demis(clé) (ses moitiés), autour(clé) ([la clé d'avant, celle d'après])} */
const DUREE=380,EFFACE=4200,SEUIL=52,entre=(x,a,b)=>Math.max(a,Math.min(b,x));
function creer(o){
 const z=o.z,q=s=>z.querySelector(s),toile=q('.qs-toile'),tete=q('.qs-haut'),bord=q('.qs-bord'),halo=q('.qs-halo'),cran=q('.qs-cran'),cadre=q('.qs-cadre'),pose=matchMedia('(prefers-reduced-motion: reduce)');
 const g=document.createElement('canvas').getContext('2d'),fin=new AbortController,signal=fin.signal,lueur=lumiere();
 let film={z:q('.qs-film'),c:o.c,t0:0},place=null,avant=null,ici=null,apres=null,voisine=null,partis=[],suite=0,crans=0,cache=0,basse=false,doigt=null;

 /* ---- Les mesures ----
    Relire une taille juste après avoir écrit fait recalculer toute la page. Ce qui ne change qu'avec l'écran se lit donc une fois, dans placer() ; le reste s'écrit d'abord, puis se mesure d'un coup. */
 const mesurer=(l,ar)=>{g.font=`${ar?500:600} 100px ${place.police[ar?1:0]}`;return l.map(s=>g.measureText(s).width/(ar?100:125))};
 function placer(){
  const l=z.clientWidth,h=z.clientHeight,couche=l>h&&h<500||l>h*1.500&&h<570;
  // L'encoche et les barres de l'appareil : le cadre s'en tient déjà à dix pixels. Ce qui compte, c'est la largeur qu'elles laissent.
  const cote=Math.max(cadre.offsetLeft,l-cadre.offsetLeft-cadre.offsetWidth)-10,dessus=cadre.offsetTop-10,dessous=h-cadre.offsetTop-cadre.offsetHeight-10;
  // Couchés ou debout, l'en-tête et les commandes n'ont pas la même hauteur : ils se rangent d'abord, et se mesurent ensuite.
  z.classList.toggle('qs-couche',couche);z.classList.toggle('qs-courte',!couche&&h<480);for(const[c,m]of[['qs-serre',960],['qs-mince',740],['qs-etroit',640]])z.classList.toggle(c,couche&&l-2*cote<m);
  const haut=tete.offsetHeight,bas=h-bord.offsetHeight,style=getComputedStyle(z);vues=tailles();
  place={H:h,police:[style.getPropertyValue('--book'),style.getPropertyValue('--q-ar')],tete:haut,bas,haut:haut+(couche?2:10),marge:Math.max(entre(l*.055,16,64),cote+12),couche};z.style.setProperty('--marge',place.marge+'px');
  place.l=Math.min(l-2*place.marge,1080);place.h=Math.max(120,bas-place.haut-(couche?8:42));
  place.un=couche?place.l/2.180:place.l;place.plein=[dessus+18,h-dessous-18];
  // Sur un affichage agrandi, un point vaut plus d'un pixel : ce qui reste lisible descend d'autant.
  const zoom=Math.sqrt(Math.max(1,z.getBoundingClientRect().height/h));place.petit=[20/zoom,13/zoom]
 }
 /* L'arabe garde la même taille d'un vers à l'autre : la plus grande où neuf moitiés sur dix tiennent sur une ligne, sans devenir petite pour autant. */
 function gabarit(c){
  const x=c.textes(),pas=Math.max(1,x.length/80),bouts=[];for(let i=0;i<x.length;i+=pas)bouts.push(x[Math.floor(i)]);
  const w=mesurer(bouts,V.ARABE.test(bouts.join(''))).sort((a,b)=>a-b),neuf=w[Math.floor((w.length-1)*.9)]||1,grand=Math.min(place.h*(place.couche?.200:.120),72);
  return entre(entre(place.un/(neuf*1.040),Math.min(grand,entre(21+place.un*.024,28,40)),grand)*o.echelle(),20,96)
 }
 /* Des vers à leur taille : une moitié un peu longue se serre ; bien trop longue, elle va à la ligne ; et si tout ne tient pas en hauteur, tout se réduit un peu. */
 function tailler(...l){
  const mettre=(x,t,s)=>{x.a.style.setProperty('--ar',t.toFixed(1)+'px');x.a.style.setProperty('--sens',s.toFixed(1)+'px')};
  for(const x of l){
   const t0=x.f.t0,ar=x.ar=x.a.querySelector('.qs-ar,.qs-lat');if(!ar)continue;
   const arabe=ar.matches('.qs-ar'),demis=x.f.c.demis(x.k),long=Math.max(...mesurer(demis,arabe)),tient=place.un/(long*1.040),plis=tient<t0*.76;
   if(plis&&demis.length>1)x.a.style.setProperty('--pli',(long*(arabe?.6:.75)).toFixed(2)+'em');  // couché, les deux moitiés côte à côte se plient ensemble, à la même largeur
   x.T=plis?Math.min(t0,Math.max(t0*.62,tient*1.740)):Math.min(t0,tient);x.S=entre(8.500+x.T*.205,14,23);
   x.a.classList.toggle('qs-plis',plis);x.a.classList.remove('qs-dense');mettre(x,x.T,x.S)
  }
  for(const x of l){
   const{a,ar,T,S}=x,[petit,menu]=place.petit;let t=T,s=S;x.h=a.offsetHeight;x.haut=0;x.bas=x.h;x.ligne=0;
   if(ar){
    for(let n=0;n<21&&x.h>place.h&&(t>petit||s>menu);n++){
     if(n===3){a.classList.add('qs-dense');t=T;s=S}  // sans l'étoile (le numéro du vers est aussi dans l'en-tête), le texte retrouve de la place
     else{t=Math.max(petit,t*.94);s=Math.max(menu,s*.96)}
     mettre(x,t,s);x.h=a.offsetHeight
    }
    x.haut=ar.offsetTop;x.bas=x.haut+ar.offsetHeight;x.ligne=t*1.500
   }
   else if(a.querySelector('.qs-ensuite'))x.ligne=x.h+4;  // l'annonce du passage d'après se montre entière, au-dessus du voile, ou pas du tout
   x.vers=!!ar;x.sens=!!a.querySelector('.qs-sens')?.offsetHeight
  }
 }
 /* Un tableau écrit dans la page ; il reste à le tailler. */
 function creerTableau(k,f=film){
  const a=document.createElement('article');a.className='qs-tableau';a.dataset.k=k;a.innerHTML=f.c.dire(k);f.z.append(a);return{k,a,f,neuf:true}
 }
 /* L'arabe se tient toujours à la même hauteur, un peu au-dessus du milieu (un peu plus haut dans Le Fil d'un téléphone : ce qui vient ensuite s'annonce dessous) ; le tableau reste entre l'en-tête et les commandes. S'il est plus haut que cette place
    (un très long vers sur un petit écran agrandi), il prend toute la hauteur dès que les commandes s'effacent ; et s'il n'y tient pas encore, il montre la moitié que l'on récite. */
 function hauteur(x){
  if(x.h>place.h){
   const nu=effacees(),[a,b]=nu?place.plein:[place.haut,place.haut+place.h],libre=b-a-x.h;
   if(libre>=0)return a+libre/2;
   if(basse&&x===ici&&(o.feuille||x.h>place.plein[1]-place.plein[0]))return a+libre;
   return nu?a:entre(place.bas-x.h,place.tete,a)  // à quelques pixels près, il remonte sous l'en-tête plutôt que de passer sous les commandes
  }
  const complet=x.vers&&x.sens;let y=place.haut+place.h*(complet?.400:.500)-(x.haut+x.bas)/2;
  if(o.feuille&&complet&&place.h<560)y=Math.max(y-place.h*.050,Math.min(y,place.haut+24));  // sans aller se mettre sous le voile de l'en-tête
  return entre(y,place.haut,place.haut+place.h-x.h)
 }
 function ranger(de=0){
  if(!ici)return;const y=hauteur(ici),e=entre(place.h*.060,16,44),poses=[[ici,'ici',y]],neufs=[];z.classList.toggle('qs-pleine',ici.h>place.h-30);
  if(avant)poses.push([avant,'avant',y-e-avant.bas]);if(apres)poses.push([apres,'apres',y+ici.h+e-apres.haut]);
  for(const p of poses){const[x,r,h]=p,a=x.a;if(x.neuf){a.style.setProperty('--y',Math.round(h+(r==='ici'?de:0))+'px');neufs.push(p)}else situer(...p)}
  if(neufs.length){void film.z.offsetWidth;for(const p of neufs){p[0].neuf=false;situer(...p)}}  // d'abord à sa place, invisible ; puis il paraît
  bribes()
 }
 /* Un voisin se voit au moins sur une ligne, ou pas du tout : des bribes de lettres au bord d'un voile ne disent rien. Et quand le vers, les commandes parties, s'étend
    jusqu'aux bords, il n'a ni voisin ni vignette ; plus près encore, le cadre lui laisse la place. */
 function bribes(){
  const seul=effacees(),[a,b]=seul?place.plein:[place.haut,place.haut+place.h+14],libre=Math.min(ici.y+ici.haut+ici.ligne*.2-place.plein[0],place.plein[1]-ici.y-ici.h),rase=libre<82;
  z.classList.toggle('qs-rase',rase);z.classList.toggle('qs-comble',libre<50);
  avant?.a.classList.toggle('qs-bribe',seul&&rase||avant.y+avant.bas-a<avant.ligne);apres?.a.classList.toggle('qs-bribe',seul&&rase||b-apres.y-apres.haut<apres.ligne)
 }
 function situer(x,r,y){
  x.y=y;x.a.dataset.r=r;x.a.style.setProperty('--y',Math.round(y)+'px');x.a.style.removeProperty('--o');
  if(r==='ici')x.a.removeAttribute('aria-hidden');else x.a.setAttribute('aria-hidden','true')
 }
 const partir=(x,y)=>{if(!x)return;x.a.dataset.r='parti';x.a.setAttribute('aria-hidden','true');if(y!==undefined)x.a.style.setProperty('--y',Math.round(y)+'px');partis.push(x.a)};
 /* Montrer un vers : son voisin glisse à sa place ; plus loin, l'un s'efface pendant que l'autre paraît. */
 function montrer(k,sens=0){
  if(ici?.k===k)return;
  finir(false);basse=false;const h=place.H;
  if(apres&&apres.k===k){partir(avant,-h*.3);avant=ici;ici=apres;apres=null;crans++;ranger()}
  else if(avant&&avant.k===k){partir(apres,h*1.100);apres=ici;ici=avant;avant=null;crans--;ranger()}
  else{for(const x of [avant,ici,apres])partir(x);avant=apres=null;ici=creerTableau(k);tailler(ici);crans+=sens||0;ranger(sens*34)}
  if(!doigt?.tire){toile.classList.remove('qs-tenu');film.z.style.setProperty('--d','0px')}  // un doigt qui tire garde la main
  cran?.style.setProperty('--cran',crans*11.250+'deg');suite=setTimeout(finir,pose.matches?0:DUREE+40)
 }
 /* La fin d'un passage : ce qui est sorti s'en va, et les voisins qui manquent se préparent, sans hâte. */
 function finir(voisins=true){
  clearTimeout(suite);suite=0;for(const a of partis.splice(0))a.remove();
  if(!voisins||!ici)return;const[a,b]=film.c.autour(ici.k),neufs=[];
  if(!avant&&a!=null)neufs.push(avant=creerTableau(a));if(!apres&&b!=null)neufs.push(apres=creerTableau(b));
  const v=doigt?.tire?null:apporter(1);if(v)neufs.push(v.ici);tailler(...neufs);ranger();if(v)coucher(v)
 }
 /* Une autre feuille : le passage d'après dans Le Fil, ou la partie suivante. Tout le film s'en va d'un côté, un autre arrive de l'autre.
    Dans Le Fil, celle d'après se tient prête, hors de vue : elle monte avec le doigt, et la montrer ne coûte plus rien. */
 const ecart=()=>place.H*.620,retirer=()=>{voisine?.film.z.remove();voisine=null};
 function nouveau(c,d){
  const f={z:document.createElement('div'),c,t0:gabarit(c)};f.z.className='qs-film qs-sorti';f.z.setAttribute('aria-hidden','true');f.z.style.setProperty('--d',d+'px');toile.append(f.z);return f
 }
 function apporter(sens){  // la feuille voulue, si elle n'est pas déjà là : écrite, pas encore taillée
  const y=o.feuille?.(sens)||null;if(voisine&&y&&voisine.sens===sens&&voisine.film.c===y.c&&voisine.ici.k===y.k)return null;
  retirer();if(!y)return null;
  const f=nouveau(y.c,sens*ecart());return voisine={sens,film:f,ici:creerTableau(y.k,f)}
 }
 function coucher({film:f,ici:x}){const y=hauteur(x);x.neuf=false;x.a.style.setProperty('--y',Math.round(y)+'px');void f.z.offsetWidth;situer(x,'ici',y)}
 function tendre(sens){const v=apporter(sens);if(v){tailler(v.ici);coucher(v)}}
 function changer(k,sens,c=film.c){
  finir(false);const vieux=film,G=ecart(),v=voisine&&voisine.sens===sens&&voisine.film.c===c&&voisine.ici.k===k?voisine:null;
  basse=false;avant=apres=null;toile.classList.remove('qs-tenu');if(v)voisine=null;else retirer();
  vieux.z.classList.add('qs-sorti');vieux.z.setAttribute('aria-hidden','true');vieux.z.style.removeProperty('--f');vieux.z.style.setProperty('--d',-sens*G+'px');setTimeout(()=>vieux.z.remove(),pose.matches?0:DUREE+40);
  if(v){film=v.film;ici=v.ici}else{placer();film=nouveau(c,sens*G);ici=creerTableau(k);tailler(ici);ranger();void film.z.offsetWidth}
  film.z.classList.remove('qs-sorti');film.z.removeAttribute('aria-hidden');film.z.style.removeProperty('--f');film.z.style.setProperty('--d','0px');
  crans+=sens*2;cran?.style.setProperty('--cran',crans*11.250+'deg');suite=setTimeout(finir,pose.matches?0:DUREE+40)
 }
 /* L'écran a tourné, le texte a changé de taille, une police est arrivée : tout se remesure, sans mouvement. */
 function ajuster(){
  finir(false);retirer();film.z.classList.add('qs-net');placer();film.t0=gabarit(film.c);tailler(...[avant,ici,apres].filter(Boolean));
  ranger();void film.z.offsetWidth;film.z.classList.remove('qs-net');if(ici)suite=setTimeout(finir,30)
 }

 /* ---- Les commandes : elles s'effacent quand on écoute ; un toucher, la souris, une touche du clavier les ramènent ---- */
 const tenues=()=>{
  const b=document.activeElement;
  return (tete.contains(b)||bord.contains(b))&&b.matches(':focus-visible')||!!document.querySelector('dialog[open]')||matchMedia('(hover:hover)').matches&&!!z.querySelector(':is(.qs-haut,.qs-bord):hover')
 };
 const effacees=()=>z.classList.contains('qs-efface');
 function armer(ms=EFFACE){clearTimeout(cache);if(o.libre()&&!pose.matches)cache=setTimeout(()=>{if(o.libre())tenues()?armer():effacer(true)},ms)}
 function eveiller(ms){if(effacees()){effacer(false);o.revenir?.()}armer(ms)}
 function effacer(oui){z.classList.toggle('qs-efface',oui);if(ici)ici.h>place.h?ranger():bribes()}

 /* ---- Les gestes ---- */
 const echelle=()=>z.clientHeight/z.getBoundingClientRect().height||1;  // les pixels du doigt, ramenés à ceux de la page quand l'affichage est agrandi
 const ecouter=(c,n,h,plus)=>c.addEventListener(n,h,{signal,...plus});
 /* Les commandes effacées reparaissent sous le doigt qui les ramène : ce toucher-là s'arrête là, il n'actionne pas celle qui se trouve dessous. */
 let dormaient=false;
 ecouter(z,'pointerdown',()=>{dormaient=effacees()},{capture:true});
 ecouter(z,'touchend',ev=>{if(dormaient&&ev.cancelable)ev.preventDefault()},{capture:true,passive:false});
 ecouter(z,'pointerdown',ev=>{
  if(!ev.isPrimary||ev.button||ev.target.closest('input,dialog'))return;
  doigt={id:ev.pointerId,x:ev.clientX,y:ev.clientY,t:ev.timeStamp,souris:ev.pointerType==='mouse',libre:!ev.target.closest('a,button,.qs-bord,.qs-haut'),tire:false,l:[[ev.timeStamp,ev.clientY]]}
 });
 ecouter(z,'pointermove',ev=>{
  const p=doigt;if(!p||ev.pointerId!==p.id){if(ev.pointerType==='mouse'&&!doigt)eveiller();return}
  const dy=ev.clientY-p.y,dx=ev.clientX-p.x;if(p.souris)return;  // à la souris, glisser sélectionne le texte
  if(!p.tire){
   if(Math.hypot(dx,dy)<9)return;if(Math.abs(dy)<Math.abs(dx)*1.100||String(getSelection()))return void(doigt=null);
   p.tire=true;try{z.setPointerCapture(p.id)}catch{}toile.classList.add('qs-tenu');finir()
  }
  p.l.push([ev.timeStamp,ev.clientY]);if(p.l.length>6)p.l.shift();
  if(pose.matches)return;
  const d=dy*echelle(),sens=d<0?1:-1,va=o.peut(sens),e=va?d:d*.220;film.z.style.setProperty('--d',e.toFixed(1)+'px');
  if(o.feuille){
   // Une feuille entière sous le doigt : l'une s'éloigne pendant que l'autre arrive
   if(va)tendre(sens);const G=ecart(),part=entre(Math.abs(d)/G,0,1),v=va&&voisine;film.z.style.setProperty('--f',va?(1-.8*part).toFixed(2):'1');
   if(v){v.film.z.style.setProperty('--d',(e+sens*G).toFixed(1)+'px');v.film.z.style.setProperty('--f',(.9*part).toFixed(2))}
   return
  }
  const x=d<0?apres:avant,part=entre(Math.abs(d)/(place.h*.45),0,1);
  if(va&&x)x.a.style.setProperty('--o',(.17+.6*part).toFixed(2));if(va&&ici)ici.a.style.setProperty('--o',(1-.6*part).toFixed(2))
 });
 const lacher=()=>{
  toile.classList.remove('qs-tenu');film.z.style.setProperty('--d','0px');film.z.style.removeProperty('--f');for(const x of [avant,ici,apres])x?.a.style.removeProperty('--o');
  if(voisine){voisine.film.z.style.setProperty('--d',voisine.sens*ecart()+'px');voisine.film.z.style.removeProperty('--f')}
  if(o.feuille){clearTimeout(suite);suite=setTimeout(finir,DUREE+40)}
 };
 ecouter(z,'pointerup',ev=>{
  const p=doigt;if(!p||ev.pointerId!==p.id)return;doigt=null;
  if(p.tire){
   const [t,y]=p.l[0],v=(ev.clientY-y)/Math.max(1,ev.timeStamp-t),dy=ev.clientY-p.y,sens=dy<0?1:-1,assez=Math.abs(dy)>SEUIL&&v*dy>=0||Math.abs(v)>.45&&v*dy>0;
   if(!assez||!o.peut(sens))lacher();else if(o.feuille){const f=film;o.pas(sens,true);if(film===f)lacher()}else{lacher();o.pas(sens,true);eveiller()}
   return
  }
  if(!p.libre||ev.timeStamp-p.t>600||Math.hypot(ev.clientX-p.x,ev.clientY-p.y)>10||String(getSelection()))return;
  // Là où se cachent les commandes, toucher les ramène ; ailleurs, c'est pause ou lecture.
  const r=bord.getBoundingClientRect(),cachees=effacees()&&(ev.clientY>r.top||ev.clientY<tete.getBoundingClientRect().bottom);eveiller();if(!cachees)o.toucher()
 });
 ecouter(z,'pointercancel',()=>{if(doigt?.tire)lacher();doigt=null});
 let roule=0,roulee=0,coule=0;
 ecouter(z,'wheel',ev=>{
  if(ev.ctrlKey||ev.target.closest('dialog'))return;const t=ev.timeStamp,elan=t-coule<70;coule=t;
  if(t-roulee<520||elan&&roulee&&!roule)return;  // l'élan d'un pavé tactile, après le geste, ne passe rien de plus
  roule=Math.sign(ev.deltaY)===Math.sign(roule)?roule+ev.deltaY:ev.deltaY;
  if(Math.abs(roule)>70){const s=roule>0?1:-1;roule=0;roulee=t;eveiller();if(o.peut(s))o.pas(s)}
 },{passive:true});
 ecouter(document,'keydown',ev=>{
  if(ev.altKey||ev.ctrlKey||ev.metaKey||document.querySelector('dialog[open]'))return;eveiller();
  const t=ev.target,k=ev.key;if(t.closest?.('input,textarea,select'))return;
  const s={ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1}[k];
  if(s){ev.preventDefault();if(o.peut(s)&&!(ev.repeat&&o.feuille))o.pas(s)}  // une touche tenue parcourt les vers, mais pas les passages du Fil
  else if(k===' '&&!t.closest?.('button,a')){ev.preventDefault();o.toucher()}
  else if(k==='Escape'){ev.preventDefault();o.sortir()}
 });
 for(const n of ['focusin','input','change'])ecouter(z,n,()=>eveiller());  // tant qu'on tire la ligne du temps, les commandes restent
 const tailles=()=>[z.clientWidth,z.clientHeight,tete.offsetHeight,bord.offsetHeight,cadre.offsetLeft,cadre.offsetWidth].join();
 let prevu=0,vues='';const vu=new ResizeObserver(()=>{cancelAnimationFrame(prevu);prevu=requestAnimationFrame(()=>{if(z.isConnected&&vues!==tailles())ajuster()})});
 for(const x of [z,tete,bord,cadre])vu.observe(x);

 /* ---- Ce que la voix demande ---- */
 let souffle=-1;
 /* Le halo respire avec la voix : il s'ouvre sur un mot fort ou longtemps tenu, et se referme en pause. */
 const respirer=h=>{h=pose.matches?.5:h;if(Math.abs(h-souffle)<.02)return;souffle=h;halo?.style.setProperty('--h',h.toFixed(2))};
 placer();film.t0=gabarit(film.c);
 return{
  montrer,changer,ajuster,eveiller,armer,respirer,
  /* Le texte de ce passage vient d'arriver : sa taille se choisit d'après lui. */
  jauger(){film.t0=gabarit(film.c)},
  /* Le passage d'après est prêt, ou n'est plus le même : sa feuille se prépare quand rien ne bouge. */
  tendre(){
   if(suite||doigt?.tire)return;tendre(1);
   const b=ici&&film.c.autour(ici.k)[1];if(ici&&(apres?.k??null)!==(b??null)){apres?.a.remove();apres=null;finir()}  // ce qui vient a changé : son annonce aussi
  },
  /* Un doigt est posé sur le vers : le Fil attend qu'il se lève pour avancer de lui-même. Pas indéfiniment : un appareil peut oublier de dire qu'il s'est levé. */
  get tenu(){return!!doigt&&!doigt.souris&&performance.now()-doigt.t<8000},
  get cle(){return ici?.k},
  /* Les instants des mots du tableau en cours. */
  moments(l){lueur.poser(ici?.a||null,l)},
  /* À chaque image : rien ne s'écrit tant que le mot n'a pas changé. */
  suivre(ms,vite,ampleur){const m=lueur.suivre(ms,vite);if(m)respirer(m.mot?entre(.18+.62*ampleur(ms)+.2*Math.min(1,m.dure/900),0,1):.12)},
  moitie(m){const b=m===2;if(b===basse)return;basse=b;if(ici&&ici.h>place.h)ranger()},
  fermer(){fin.abort();vu.disconnect();clearTimeout(suite);clearTimeout(cache);cancelAnimationFrame(prevu)}
 }
}
return{lumiere,creer}
})();
