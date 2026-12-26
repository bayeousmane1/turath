/* Heures de prière : le ciel. À partir d'un lieu et d'un instant, le dessin du moment : la couleur du ciel, le Soleil sur sa course, la vraie
   Lune, les prières posées à leur place. En travers, un jour de 24 heures, midi solaire au milieu ; en hauteur, le sinus de la hauteur du
   Soleil : sa course est donc un cosinus, et chaque prière est exactement là où il se trouve à cette heure. Au-dessus de l'eau, le jour ;
   dans l'eau, la nuit. Tout sort en SVG, sans style en ligne ni script : l'écran, l'accueil, le mur de la mosquée et les images à partager
   se servent des mêmes dessins. */
const PriereCiel=(()=>{
'use strict';
const seul=typeof module==='object',S=seul?require('./soleil.js'):PriereSoleil,Q=seul?require('../qibla/core.js'):QiblaCore,D=seul?require('./decor.js'):PriereDecor;
const {JOUR,MIN}=S,{sin,cos,turn}=Q;
const LARGE=393,EAU=352,HAUT=112,FOND=50;   // la hauteur d'un Soleil au zénith au-dessus de l'eau, et sa plus grande profondeur dessous
const borne=(v,a,b)=>Math.max(a,Math.min(b,v)),n1=v=>String(+v.toFixed(1)),n2=v=>String(+v.toFixed(2));
const texte=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---- Les couleurs ----
   Cinq ciels peints à la main, du plus sombre au plein midi. Entre deux, on mélange dans OKLab, où un mélange garde sa clarté. */
const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};
const oct=c=>Math.round(255*borne(c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055,0,1));
function lab(h){
 const [r,g,b]=[0,2,4].map(i=>lin(parseInt(h.slice(i,i+2),16)));
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
function hexa([L,a,b]){
 const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
 return '#'+[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(c=>oct(c).toString(16).padStart(2,'0')).join('');
}
const mele=(x,y,k)=>x.map((v,i)=>v+(y[i]-v)*k);
const AIR=Array.from({length:17},(_,i)=>i*6.25),MER=[0,1.5,3,6,9,16.5,24,39.5,55,77.5,100];
/* « 0 050a20 35 0a1738 … » : une couleur tous les tant de pour cent, lue aux paliers communs. */
function paliers(t,ou){
 const l=t.split(' ').reduce((a,x,i)=>(i%2?a[a.length-1].push(lab(x)):a.push([+x]),a),[]);
 return ou.map(o=>{let i=0;while(i<l.length-2&&o>l[i+1][0])i++;return mele(l[i][1],l[i+1][1],borne((o-l[i][0])/(l[i+1][0]-l[i][0]),0,1))});
}
const NOMS=['rive','mosquee','banc','nuage','onde','lueur','eclat','astre'];
const teinte=(air,mer,noms,voile)=>({air:paliers(air,AIR),mer:paliers(mer,MER),noms:noms.split(' ').map(lab),voile});
const CIELS={
 nuit:teinte('0 050a20 35 0a1738 68 142c55 88 21476b 100 35657d','0 33646f 5 1f4a57 20 123541 55 0b2429 100 07191a','040d14 0c1c2a 1c3a55 38557c 9cc3dc 4a7d94 eee9d6 0b1d2c',.16),
 aube:teinte('0 0a1534 35 13244b 60 263a66 73 3d4d75 82 6d6a88 90 c9978c 94.5 f0b88e 100 f8cd96','0 cfa184 4 7f7788 12 33496a 45 13294a 100 07172c','0a1424 1b2740 5a5c80 f3bfa4 c7b7c4 ffbd92 ffd7ae 0c1a30',.5),
 soir:teinte('0 0f1839 32 1d2852 56 3a3866 72 5f466f 82 8d5a6c 90 dc845b 94.5 f5a560 100 ffc272','0 e09a66 4 8e6069 12 443f63 45 1a2140 100 0a1128','150f20 2c1f36 7c4a62 ffb583 f0b08a ff9a55 ffc486 1a1430',.6),
 dore:teinte('0 0a323e 25 104a55 50 195a60 62 236668 69.5 357a75 78 86b8a4 85.5 cad5aa 93 f3d797 100 f7bc70','0 e3bb78 3 a9b587 9 578f7d 24 1f5f56 55 0d4137 100 06241b','0a372e 1d5649 86a98c fff0c4 bfe0c4 ffca6e ffe3a0 0a2f27',.66),
 midi:teinte('0 0a3a58 30 0e4e6e 55 135e79 68 1a6a83 77 8fc6c6 88 c3e0d3 100 eaf0d8','0 a9d3c4 5 6fb3ab 16 2f857d 50 115a55 100 063a35','0b443c 2c7468 7fb8ae ffffff e6fbf2 fff1c4 fffbe2 0a3a36',.62)
};
const MATIN=[[-19,'nuit'],[-10,'aube'],[13,'dore'],[46,'midi']],SOIR=[[-19,'nuit'],[-6,'soir'],[13,'dore'],[46,'midi']];
const memo=new Map;
const entre=(x,y,k)=>k<=0?x:k>=1?y:{air:x.air.map((c,n)=>mele(c,y.air[n],k)),mer:x.mer.map((c,n)=>mele(c,y.mer[n],k)),noms:x.noms.map((c,n)=>mele(c,y.noms[n],k)),voile:x.voile+(y.voile-x.voile)*k};
function serie(l,a){
 let i=0;while(i<l.length-2&&a>l[i+1][0])i++;
 return entre(CIELS[l[i][1]],CIELS[l[i+1][1]],(a-l[i][0])/(l[i+1][0]-l[i][0]));
}
/* Les couleurs du ciel quand le Soleil est à cette hauteur. « soir » : 0 le matin, 1 l'après-midi, entre les deux autour de midi et de minuit. */
function palette(alt,soir){
 const a=Math.round(borne(alt,-19,46)*4)/4,part=a<=-19||a>=13?0:Math.round(soir*20)/20,cle=a+'/'+part;
 if(memo.has(cle))return memo.get(cle);
 const x=entre(serie(MATIN,a),serie(SOIR,a),part),r={air:x.air.map(hexa),mer:x.mer.map(hexa),voile:x.voile};
 NOMS.forEach((n,j)=>{r[n]=hexa(x.noms[j])});
 if(memo.size>400)memo.clear();
 memo.set(cle,r);return r;
}
/* Le matin à gauche du dessin, l'après-midi à droite ; une heure de passage de l'un à l'autre, au milieu et aux deux bords. */
const versSoir=x=>{const h=(x/LARGE-.5)*24;return borne(Math.abs(h)>6?.5+Math.sign(h)*(12-Math.abs(h)):.5+h,0,1)};
/* La couleur derrière un point du dessin, et le contraste de deux couleurs. */
function derriere(pal,y){
 const [ou,l,o]=y<EAU?[AIR,pal.air,y/EAU*100]:[MER,pal.mer,(y-EAU)/1.28];
 let i=0;while(i<ou.length-2&&o>ou[i+1])i++;
 return hexa(mele(lab(l[i].slice(1)),lab(l[i+1].slice(1)),borne((o-ou[i])/(ou[i+1]-ou[i]),0,1)));
}
const lum=h=>{const [r,g,b]=[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)));return .2126*r+.7152*g+.0722*b};
const contraste=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const ENCRE='#0a2f27',IVOIRE='#fff9ea';

/* ---- Les formes ---- */
/* L'étoile à huit branches : deux carrés croisés, de rayon r. */
function huit(x,y,r){
 const a=r*.2929,b=r*.7071,l=[[0,-r],[a,-b],[b,-b],[b,-a],[r,0],[b,a],[b,b],[a,b],[0,r],[-a,b],[-b,b],[-b,a],[-r,0],[-b,-a],[-b,-b],[-a,-b]];
 return 'M'+l.map(([u,v])=>n2(x+u)+' '+n2(y+v)).join('L')+'Z';
}
/* Un hasard toujours le même : les étoiles et les vagues ne bougent pas d'une minute à l'autre. */
const hasard=g=>()=>(g=g*16807%2147483647)/2147483647;
/* Les étoiles laissent libre la place du texte, au-dessus de la course. */
const ETOILES=[[300,.9],[118,1.3],[44,1.8],[15,2.4]].map(([n,w],k)=>{
 const r=hasard(7919*(k+3));let d='';
 for(let i=0;i<n;){const x=-340+r()*1080,y=-190+r()*534;if(x>42&&x<351&&y<236)continue;d+=`M${n1(x)} ${n1(y)}h.01`;i++}
 return [w,d];
});
const vague=(x,y,l,h)=>`M${n1(x)} ${n1(y)}q${n1(l/2)} ${n2(-h)} ${n1(l)} 0q${n1(-l/2)} ${n2(h)} ${n1(-l)} 0Z`;
const VAGUES=(()=>{const r=hasard(4321);let d='';for(let i=0;i<112;i++){const k=r()**1.5,y=360+k*150,l=9+k*46*(.5+r());d+=vague(-360+r()*1080,y,l,.55+k*1.1)}return d})();
/* La traînée d'un astre sur l'eau, comptée depuis son aplomb : serrée près de l'horizon, plus large et plus rare vers le bord. */
const TRAINEE=[[46,0,.95],[13,8,.7],[12,36,.42]].map(([n,y0,o],k)=>{
 const r=hasard(977*(k+2));let d='';
 for(let i=0;i<n;i++){const y=y0+(k?r()*(k===1?34:62):r()**1.35*50),e=6+y*.22,l=5+y*.16+r()*(9+y*.12);d+=vague((r()+r()-1)*e-l/2,EAU+2+y,l,.5+y*.011)}
 return [o,d];
});
const NUAGES=[[334,286,86,3.1,1],[312,281.5,48,2.1,.95],[366,291,58,2.3,.9],[296,289.5,26,1.3,.75],[352,277,40,1.5,.6],[40,305,82,3,.8],[70,299.5,46,2,.76],[12,311,56,2.1,.7],[96,309.5,30,1.3,.62],[34,295,34,1.3,.5],
 [112,268,72,2.8,.4],[140,263.5,40,1.7,.36],[84,273,40,1.5,.34],[322,254,84,3,.36],[286,249.5,40,1.6,.3],[-150,300,110,3.8,.75],[-110,293,60,2.4,.64],[-250,272,140,4.2,.42],[520,292,120,4,.82],[480,284,64,2.4,.76],[640,268,150,4.2,.42]];
const arrets=(l,ou)=>l.map((c,i)=>`<stop offset="${ou[i]}%" stop-color="${c}"/>`).join('');
/* Un halo : une couleur, et ce qu'il en reste en s'éloignant du centre. */
const halo=(id,c,l)=>`<radialGradient id="${id}">${l.map(([o,a])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const LUEUR=[[0,.95],[.16,.7],[.36,.34],[.62,.1],[1,0]],AURA=[[0,1],[.24,.92],[.42,.5],[.7,.16],[1,0]],FEU=[[0,.95],[.22,.62],[.45,.26],[.7,.07],[1,0]],NUEE=[[0,1],[.45,.55],[1,0]];
const mosquee=pal=>`<g fill="${pal.mosquee}"><path d="${D.mosquee}"/><path d="${D.poutres}" fill="none" stroke="${pal.mosquee}"/></g>`;
const baobab=c=>`<g fill="${c}" stroke="${c}" stroke-linecap="round"><path d="${D.baobab.plein}" stroke="none"/>${D.baobab.branches.map(([w,d])=>`<path d="${d}" fill="none" stroke-width="${w}"/>`).join('')}</g>`;
const palmier=(x,c)=>`<g fill="${c}" stroke="${c}" stroke-linecap="round"><path d="${x.tronc}" transform="scale(.8 1)" stroke="none"/><path d="${x.palmes}" fill="none" stroke-width=".7"/><path d="${x.folioles}" fill="none" stroke-width=".45"/></g>`;

/* ---- La course du Soleil ce jour-là ---- */
/* « midi » : l'instant où il passe au méridien. x va de 0 à 393 en vingt-quatre heures, minuit solaire aux deux bords. */
function course(p,midi){
 const dec=Q.sunEq(midi).dec,a=sin(p.lat)*sin(dec),b=cos(p.lat)*cos(dec);
 const x=ms=>{const v=((ms-midi)/JOUR+.5)*LARGE;return v-Math.floor(v/LARGE)*LARGE};
 // Là où elle coupe l'eau. Rien quand le Soleil ne se couche pas, ou ne se lève pas.
 const c=-a/b,bord=Math.abs(c)<1?LARGE*Math.acos(c)/2/Math.PI:c<=-1?LARGE/2:0;
 // Plus haute l'été que l'hiver, mais toujours entre le texte et la mosquée ; un jour très court garde une course à sa mesure.
 const cime=a+b,k=cime>0?Math.min(HAUT-28+28*cime,1.36*bord)/cime:HAUT;
 // Sous l'eau, elle s'aplatit : l'astre de la nuit ne passe jamais derrière la feuille des heures.
 const sinus=v=>a+b*Math.cos(2*Math.PI*(v/LARGE-.5)),creux=s=>FOND*Math.tanh(HAUT*s/FOND);
 const y=v=>{const s=sinus(v);return s>0?EAU-k*s:EAU-creux(s)};
 return {x,y,lever:LARGE/2-bord,coucher:LARGE/2+bord,pente:(v,sous)=>(sous?HAUT/Math.cosh(HAUT*sinus(v)/FOND)**2:k)*b*2*Math.PI/LARGE*Math.sin(2*Math.PI*(v/LARGE-.5))};
}
/* La courbe entre deux abscisses, en Béziers : les tangentes sont exactes, quelques points suffisent. */
function trace(c,x0,x1){
 const n=Math.max(2,Math.ceil((x1-x0)/28)),h=(x1-x0)/n,sous=c.y((x0+x1)/2)>EAU;let d=`M${n1(x0)} ${n1(c.y(x0))}`;
 for(let i=0;i<n;i++){const a=x0+i*h,b=a+h;d+=`C${n1(a+h/3)} ${n1(c.y(a)+c.pente(a,sous)*h/3)} ${n1(b-h/3)} ${n1(c.y(b)-c.pente(b,sous)*h/3)} ${n1(b)} ${n1(c.y(b))}`}
 return d;
}

/* ---- Les noms, sans se gêner ----
   Chaque nom essaie plusieurs places autour de son étoile et prend la moins encombrée : ni hors du cadre, ni sur un autre nom, ni sur un
   astre, ni sur le rivage. La prochaine prière choisit la première. */
const PLACES={d:[1,0],g:[-1,0],b:[0,1],h:[0,-1],dh:[1,-1],gh:[-1,-1],db:[1,1],gb:[-1,1],hh:[0,-2]};   // « hh » : plus haut, pour les jours de deux heures du Grand Nord
/* Où la pirogue peut flotter, de sa place habituelle à la plus éloignée. */
const PLACES_B=[[46,365,.8],[34,365,.8],[84,365,.8],[24,365,.8],[334,365,.8],[366,365,.8],...[62,96,330,300].map(x=>[x,398,1]),[196,404,1]];
const PREFERE=Object.fromEntries(Object.entries({fajr:'g d gb db',lever:'gh g dh gb',dhuhr:'b h dh gh',asr:'d dh g gb',maghrib:'dh d db gh',isha:'d g db gb'}).map(([k,v])=>[k,[...new Set([...v.split(' '),...'g d gh dh gb db h b hh'.split(' ')])]]));
const large=(nom,gras)=>nom.length*(gras?8.6:7.6)+2;
const mange=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const autour=(x,y,r)=>[x-r,y-r,x+r,y+r];
/* l : [{cle,nom,x,y,r,gras}], gene : [[boîte, poids]], k : la taille des lettres (1 : quatorze unités). Rend les mêmes, avec {tx,ty,sens,boite}.
   Tous se placent ensemble : on parcourt les dispositions, et l'on abandonne une piste dès qu'elle coûte plus que la meilleure trouvée. */
function placer(l,gene,k=1){
 const ordre=[...l].sort((a,b)=>(b.gras?1:0)-(a.gras?1:0));
 const essais=ordre.map(s=>{
  const w=large(s.nom,s.gras)*k;
  return PREFERE[s.cle].map((ou,rang)=>{
   const [u,v]=PLACES[ou],tx=u?s.x+u*(s.r+(v?2:5)*k):s.x,cy=v?s.y+v*(s.r+(u?6:11)*k):s.y,g=u>0?tx:u<0?tx-w:tx-w/2,boite=[g,cy-7*k,g+w,cy+7*k];
   let prix=rang*(s.gras?40:14)+Math.max(0,8-boite[0],boite[2]-LARGE+8)*400;
   for(const o of l)if(o!==s)prix+=mange(boite,autour(o.x,o.y,o.r+1))*6;
   for(const [b,p] of gene)prix+=mange(boite,b)*p;
   if(boite[1]<EAU&&boite[3]>EAU)prix+=30;
   return {prix,tx,ty:cy+4.8*k,sens:u>0?'start':u<0?'end':'middle',boite,cy};
  }).sort((a,b)=>a.prix-b.prix);
 });
 const reste=[0];for(const c of [...essais].reverse())reste.unshift(reste[0]+c[0].prix);
 let bas=1/0,choix=[];const pris=[];
 (function suite(i,prix){
  if(i===essais.length){bas=prix;choix=[...pris];return}
  for(const c of essais[i]){
   let q=prix+c.prix;
   if(q+reste[i+1]>=bas)break;
   for(const {boite:b} of pris){const m=mange([c.boite[0]-3,c.boite[1],c.boite[2]+3,c.boite[3]],b);if(m)q+=90+m*12}
   if(q+reste[i+1]<bas){pris.push(c);suite(i+1,q);pris.pop()}
  }
 })(0,0);
 return ordre.map((s,i)=>({...s,...choix[i]}));
}

/* ---- La Lune ---- */
/* Sa place dans le dessin, sa part éclairée, et de quel côté : vers le Soleil. */
function lune(p,ms,c,xs){
 const m=Q.moon(p,ms),x=LARGE*(turn(0,Q.sidereal(ms,p.lon)-Q.moonEq(ms).ra)/360+.5),y=EAU-HAUT*sin(m.alt),r=25-14*borne(m.alt/38,0,1);
 const dx=xs-x-Math.round((xs-x)/LARGE)*LARGE;
 return {x,y,r,part:m.lit,alt:m.alt,vers:Math.atan2(c.y(xs)-y,dx)*180/Math.PI};
}
function disqueLune({x,y,r,part,vers},id){
 const e=r*Math.abs(1-2*part),gros=r>16;
 return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r*2.6)}" fill="url(#${id}lu)" fill-opacity="${n2(.2+.5*part)}"/><g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(vers)})"><circle r="${n1(r)}" fill="#c9d6e8" fill-opacity=".13"/><path d="M0 ${n1(-r)}A${n1(r)} ${n1(r)} 0 0 1 0 ${n1(r)}A${n2(e)} ${n1(r)} 0 0 ${part>.5?1:0} 0 ${n1(-r)}Z" fill="#fbf1d6"/></g>${gros&&part>.9?`<g fill="#a9a48f" fill-opacity=".34">${[[-.36,-.34,.2,.13],[-.08,-.45,.15,.09],[.24,-.38,.17,.11],[.5,-.24,.13,.1],[.1,.12,.2,.12],[-.4,.14,.12,.09]].map(([u,v,a,b])=>`<ellipse cx="${n1(x+u*r)}" cy="${n1(y+v*r)}" rx="${n1(a*r)}" ry="${n1(b*r)}"/>`).join('')}</g>`:''}`;
}

/* ---- La scène ----
   o : {p : le lieu, ms : l'instant peint, midi : le passage au méridien du jour montré, prieres : [{cle,nom,t}] (le lever compris),
   suivante : {cle,t} ou rien, id : un préfixe, titre : ce que dit le dessin à qui ne le voit pas, corps : la taille des noms, texte : la hauteur que prend le texte posé sur le ciel, où aucun nom ne va, cadre, coupe, noms : faux pour les taire, cours : faux pour un fond, sans course ni Lune,
   pose : une image à garder, qui vaut pour tout le jour : l'instant n'y est pas marqué, et la Lune ne se met pas sur un repère}. */
let numero=0;
function scene(o){
 const {p,ms,midi,corps=14}=o,q14=corps/14,id=o.id||'pc'+(++numero),c=course(p,midi),alt=S.hauteur(ms,p),xs=c.x(ms),ys=c.y(xs),pal=palette(alt,versSoir(xs)),nuit=borne((-3-alt)/11,0,1),jour=alt>-.95;
 const clair=lum(derriere(pal,296))>.24,trait=clair?'#0a352c':IVOIRE,L=[];
 const lu=o.cours!==false&&(nuit>0||alt<-1)?lune(p,ms,c,xs):null,m=lu&&!(o.pose&&(o.prieres||[]).some(q=>Math.hypot(c.x(q.t)-lu.x,c.y(c.x(q.t))-lu.y)<lu.r+14))?lu:null,voir=m&&m.y<EAU+m.r*.85&&m.part>.004;
 const g=(nom)=>`url(#${id}${nom})`;
 L.push(`<defs><linearGradient id="${id}a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${EAU}">${arrets(pal.air,AIR)}</linearGradient><linearGradient id="${id}m" gradientUnits="userSpaceOnUse" x1="0" y1="${EAU}" x2="0" y2="480">${arrets(pal.mer,MER)}</linearGradient><linearGradient id="${id}or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdeebd"/><stop offset="1" stop-color="#dcb45f"/></linearGradient>${halo(id+'l',pal.lueur,LUEUR)}${halo(id+'n',pal.nuage,NUEE)}${halo(id+'f','#ffe0a0',FEU)}${jour?halo(id+'s','#ffe8ae',AURA):''}${voir?halo(id+'lu','#dfe6f2',FEU):''}${nuit?halo(id+'v','#a9bfe6',[[0,.5],[.5,.2],[1,0]]):''}</defs>`);
 L.push(`<path fill="${g('a')}" d="M-900 -900H1300V353H-900Z"/>`);
 if(nuit){
  L.push(`<g opacity="${n2(nuit)}"><circle r="1" transform="translate(60 120) rotate(-38) scale(330 52)" fill="${g('v')}" fill-opacity=".42"/>`+
   ETOILES.map(([w,d],k)=>`<path class="pr-scint-${k+1}" d="${d}" fill="none" stroke="${['#c3d2ee','#dfe8f8','#fff4d6','#fffaf0'][k]}" stroke-opacity="${[.62,.85,.95,1][k]}" stroke-width="${w}" stroke-linecap="round"/>`).join('')+'</g>');
 }
 // La lueur suit le Soleil sous l'horizon, et s'éteint avec lui.
 const feu=borne((alt+17)/13,0,1)*borne((62-alt)/40,.25,1);
 if(feu)L.push(`<circle r="1" transform="translate(${n1(xs)} ${n1(Math.min(ys,EAU-6)+12)}) scale(${n1(250-borne(alt,0,40)*2)} ${n1(148-borne(alt,0,40)*.8)})" fill="${g('l')}" fill-opacity="${n2(feu)}"/>`);
 L.push(`<g fill="${g('n')}" opacity="${n2(pal.voile)}">${NUAGES.map(([x,y,a,b,f])=>`<circle r="1" transform="translate(${x} ${y}) scale(${a} ${b})" fill-opacity="${f}"/>`).join('')}</g>`);
 if(voir)L.push(`<g opacity="${n2(borne((-1-alt)/5,0,1))}">${disqueLune(m,id)}</g>`);
 if(jour)L.push(`<circle cx="${n1(xs)}" cy="${n1(ys)}" r="${n1(62-borne(alt/50,0,1)*32)}" fill="${g('s')}"/>`);
 if(o.cours!==false&&c.coucher>c.lever)L.push(`<path d="${trace(c,c.lever,c.coucher)}" fill="none" stroke="${trait}" stroke-opacity="${clair?.62:.5}" stroke-width="1.2"/>`);
 if(alt>-4&&alt<44)L.push(`<path d="${D.oiseaux}" fill="none" stroke="${trait}" stroke-opacity=".65" stroke-width=".9" stroke-linecap="round"/>`);
 if(jour)L.push(`<circle cx="${n1(xs)}" cy="${n1(ys)}" r="${n1(14.5-borne(alt/50,0,1)*4.6)}" fill="${alt>8?'#fffdf0':hexa(mele(lab('ffe3ad'),lab('fffbe6'),borne((alt+1)/9,0,1)))}"/>`);
 // Le rivage, puis son reflet.
 const rive=`<g transform="translate(203 349) scale(.82)">${mosquee(pal)}</g><path d="${D.rive}" fill="${pal.rive}"/><g transform="translate(141 349) scale(.52)">${baobab(pal.rive)}</g><g transform="translate(243 349)">${palmier(D.palmiers[0],pal.rive)}</g><g transform="translate(251 349)">${palmier(D.palmiers[1],pal.rive)}</g>`;
 L.push(`<path fill="${pal.banc}" fill-opacity=".8" d="M-900 353V349C-700 346 -560 350 -400 348S-160 346 -60 348.6S60 349 118 353ZM282 353C330 349.6 372 348 430 348S640 345 760 348S1100 346 1300 349V353Z"/><g id="${id}r">${rive}</g>`);
 if(nuit)L.push(`<circle cx="203" cy="345" r="21" fill="${g('f')}" fill-opacity="${n2(nuit*.55)}"/>`);
 L.push(`<g transform="translate(203 349) scale(.82)"><path d="${D.aretes}" fill="none" stroke="${hexa(mele(lab('ffe6a6'),lab('a9bfd6'),nuit))}" stroke-opacity="${n2((.9-.45*nuit)*(jour?1:.5))}" stroke-width=".8"/><path d="${D.trous}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-linecap="round"/><path d="${D.porte}" fill="${hexa(mele(lab(pal.rive.slice(1)),lab('ffd993'),borne(nuit*1.6,0,1)))}"/></g>`);
 L.push(`<path fill="${g('m')}" d="M-900 ${EAU}H1300V900H-900Z"/><use href="#${id}r" transform="translate(0 ${EAU*1.5}) scale(1 -.5)" opacity="${n2(.3+.2*nuit)}"/><path d="${VAGUES}" fill="${pal.onde}" fill-opacity="${n2(.15-.04*nuit)}"/>`);
 const traine=(x,f,cl)=>`<g transform="translate(${n1(x)} 0)" fill="${cl}">${TRAINEE.map(([a,d],k)=>`<path class="pr-eclat-${k+1}" d="${d}" fill-opacity="${n2(a*f)}"/>`).join('')}</g>`;
 if(alt>-7)L.push(traine(xs,borne((alt+7)/7,0,1)*(1-.55*borne(alt/50,0,1)),pal.eclat));
 else if(voir&&m.y<EAU+4)L.push(traine(m.x,.35+.6*m.part,'#eee9d6'));
 // Les prières, à leur place sur la course, et leurs noms : la pirogue s'écarte d'eux.
 const l=(o.prieres||[]).map(q=>{const x=c.x(q.t),la=!!o.suivante&&o.suivante.cle===q.cle;return {...q,x,y:c.y(x),r:q.cle==='lever'?4:la?11:8,gras:la}}),but=l.find(q=>q.gras);
 const gene=[[[156,300,250,352],3],[[118,330,164,352],2]];
 if(o.texte)gene.push([[0,0,LARGE,o.texte],40]);
 if(jour)gene.push([autour(xs,ys,15),5]);
 if(voir)gene.push([autour(m.x,m.y,m.r),4]);
 const noms=o.noms!==false&&l.length?placer(l,gene,q14):[],pris=[...l.map(q=>autour(q.x,q.y,11)),...noms.map(q=>q.boite)];
 const barque=PLACES_B.map(([x,y,k])=>[`${x} ${y}) scale(${k}`,pris.reduce((n,z)=>n+mange([x-27*k,y-14*k,x+31*k,y+10*k],z),0)]).reduce((n,z)=>z[1]<n[1]?z:n)[0];
 // La pirogue, et sa lampe la nuit.
 L.push(`<g class="pr-pirogue" transform="translate(${barque})"><path d="${D.pirogue.coque}" fill="${pal.rive}"/><path d="${D.pirogue.liston}" fill="none" stroke="#f3d999" stroke-opacity="${jour?.75:.5}" stroke-width=".9" stroke-linecap="round"/><path d="${D.pirogue.reflet}" fill="none" stroke="${pal.rive}" stroke-opacity=".38" stroke-width=".9" stroke-linecap="round"/>${nuit?`<g opacity="${n2(nuit)}"><circle cx="17" cy="-6" r="11" fill="${g('f')}"/><path d="M17 -2.4v-3" stroke="${pal.rive}" stroke-width=".7"/><circle cx="17" cy="-6.4" r="1.4" fill="#ffe3a0"/><path d="M15.4 4.2h3.2M15.9 6.8h2.2M16.2 9.4h1.6" stroke="#ffcf7a" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round"/></g>`:''}</g>`);
 // Sous l'eau, la course continue en pointillé, d'un jour à l'autre.
 const fil=(a,b)=>b-a>1?trace(c,a,b):'';
 if(o.cours!==false)L.push(`<path d="${[-1,0,1].map(k=>{const u=k*LARGE;return k?fil(u,u+c.lever)+fil(u+c.coucher,u+LARGE):fil(0,c.lever)+fil(c.coucher,LARGE)}).join('')}" fill="none" stroke="#f1d894" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round" stroke-dasharray=".1 4.6"/>`);
 if(!jour&&ys>EAU&&o.cours!==false&&!o.pose)L.push(`<circle cx="${n1(xs)}" cy="${n1(ys)}" r="22" fill="${g('f')}" fill-opacity=".8"/><circle cx="${n1(xs)}" cy="${n1(ys)}" r="5" fill="#ffdf9a"/>`);
 // Une lumière toutes les dix minutes mène à la prochaine prière.
 if(but&&o.suivante.t>ms){
  let haut='',bas='',n=0;
  for(let t=o.suivante.t-10*MIN;t>ms+4*MIN;t-=10*MIN){
   const x=c.x(t),y=c.y(x);
   if(Math.hypot(x-but.x,y-but.y)<14||Math.hypot(x-xs,y-ys)<(jour?17:8))continue;
   n++;if(y<EAU)haut+=`M${n1(x)} ${n1(y)}h.01`;else bas+=`M${n1(x)} ${n1(y)}h.01`;
  }
  const lustre=(d,cl,w)=>d?`<path d="${d}" fill="none" stroke="${cl}" stroke-width="${w}" stroke-linecap="round"/>`:'';
  // Deux ou trois points isolés ne mènent nulle part : on n'en met pas.
  if(n>3)L.push(lustre(haut,clair?'#0a352c':'#ffe9b8',clair?3.2:2.6)+lustre(bas,'#ffe3a0',2.4));
 }
 for(const q of l){
  if(q.cle==='lever')L.push(`<circle cx="${n1(q.x)}" cy="${n1(q.y)}" r="3.2" fill="${pal.astre}" stroke="#f3d999" stroke-width="1.2"/>`);
  else if(q.gras)L.push(`<circle class="pr-halo" cx="${n1(q.x)}" cy="${n1(q.y)}" r="34" fill="${g('f')}"/><path d="${huit(q.x,q.y,10.5)}" fill="${g('or')}" stroke="#0a2f27" stroke-width="1.1" stroke-linejoin="round"/><path d="${huit(q.x,q.y,4.6)}" fill="#0a2f27"/>`);
  else L.push(`<path d="${huit(q.x,q.y,7.2)}" fill="${pal.astre}" stroke="#f3d999" stroke-width="1.2" stroke-linejoin="round"/><circle cx="${n1(q.x)}" cy="${n1(q.y)}" r="1.7" fill="#f3d999"/>`);
 }
 for(const q of noms){
  const fond=derriere(pal,q.cy),sur=mange(q.boite,[156,300,250,350])>20||voir&&mange(q.boite,autour(m.x,m.y,m.r))>20||jour&&mange(q.boite,autour(xs,ys,13))>20||q.boite[1]<EAU&&q.boite[3]>EAU;
  const encre=contraste(ENCRE,fond)>contraste(IVOIRE,fond)?ENCRE:IVOIRE,pastille=sur||contraste(encre,fond)<4.6;
  L.push((pastille?`<rect x="${n1(q.boite[0]-6*q14)}" y="${n1(q.cy-11*q14)}" width="${n1(q.boite[2]-q.boite[0]+12*q14)}" height="${n1(22*q14)}" rx="${n1(11*q14)}" fill="#06241b" fill-opacity=".66"/>`:'')+
   `<text class="pr-c-nom${q.gras?' pr-c-fort':''}" x="${n1(q.tx)}" y="${n1(q.ty)}" text-anchor="${q.sens}" font-family="system-ui,sans-serif"${q.gras?' font-weight="700"':''} font-size="${n1(corps)}" fill="${pastille?IVOIRE:encre}">${texte(q.nom)}</text>`);
 }
 return `<svg class="pr-scene" xmlns="http://www.w3.org/2000/svg" ${o.titre?`role="img" aria-label="${texte(o.titre)}"`:'aria-hidden="true"'} viewBox="${o.cadre||'0 0 393 476'}" preserveAspectRatio="${o.coupe||'xMidYMax meet'}">${L.join('')}</svg>`;
}
/* Fait-il nuit, au point que l'écran passe au bleu ? */
const nocturne=(p,ms)=>S.hauteur(ms,p)<-8;
/* La lumière qui déborde du ciel sur la page : où elle tombe (de 0 à 1 dans la largeur du dessin), sa couleur et sa force. */
function lueur(p,ms,midi){
 const x=course(p,midi).x(ms),alt=S.hauteur(ms,p),f=borne((alt+9)/9,0,1)*borne((60-alt)/45,0,1);
 return {x:x/LARGE,c:palette(alt,versSoir(x)).lueur,f:+(f*.34).toFixed(2)};
}

/* ---- Les petits dessins ---- */
/* Chaque prière porte son ciel, dans une étoile à huit branches : on reconnaît l'heure à la couleur, même sans lire. */
const POINTS={
 fajr:['0a1536 22386b 6d7ba3 f2cba6','0b1b33','<path d="M13 11h.01M24 8.5h.01M29 14.5h.01" fill="none" stroke="#dfe8f8" stroke-width="1.4" stroke-linecap="round"/><path d="M4 26.6Q20 23.5 36 26.6V28H4Z" fill="#fff0d6" fill-opacity=".75"/>'],
 lever:['22386b 8a7f9c f0b88e ffd79a','5b4a52','<circle cx="13" cy="28" r="9" fill="#fff3c9" fill-opacity=".32"/><circle cx="13" cy="28" r="5" fill="#fffbea"/>'],
 dhuhr:['0b6f93 3ea3bd 97d5da dcefe0','136a63','<circle cx="20" cy="10.7" r="8.2" fill="#fff3c9" fill-opacity=".32"/><circle cx="20" cy="10.7" r="4.2" fill="#fffbea"/>'],
 asr:['3a8480 b9cfa6 f3d790 f7c26c','1a5c51','<circle cx="26" cy="18.1" r="8.2" fill="#fff3c9" fill-opacity=".32"/><circle cx="26" cy="18.1" r="4.2" fill="#fffbea"/>'],
 maghrib:['27406a 8a5f7c e98a5a ffc36a','3a3444','<circle cx="27" cy="28" r="9" fill="#fff3c9" fill-opacity=".32"/><circle cx="27" cy="28" r="5" fill="#fffbea"/>','<path d="M23 30.5h8M24.5 33h5" stroke="#ffe3a0" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".8"/>'],
 isha:['060c22 101f45 1d3a60 2f5a72','07121f','<path d="M12 13h.01M26 9.5h.01M29.5 18h.01M18.5 19h.01M21 11.5h.01M10.5 21h.01" fill="none" stroke="#fff6dc" stroke-width="1.7" stroke-linecap="round"/>']
};
const TOUR=huit(20,20,18.4);
function astre(cle){
 const [ciel,mer,dedans,devant='']=POINTS[cle],id='pa'+(++numero),ou=['0','.45','.8','1'];
 return `<svg class="pr-astre" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="3" x2="0" y2="28">${ciel.split(' ').map((c,i)=>`<stop offset="${ou[i]}" stop-color="#${c}"/>`).join('')}</linearGradient><clipPath id="${id}c"><path d="${TOUR}"/></clipPath></defs><g clip-path="url(#${id}c)"><path fill="url(#${id})" d="M0 0H40V28H0Z"/>${dedans}<path fill="#${mer}" d="M0 28H40V40H0Z"/>${devant}</g><path d="${TOUR}" fill="none" stroke="#c8a24e" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
}
/* Une petite fenêtre sur un autre ciel : la ville du pays, ou l'accueil. */
function vitre(p,ms,midi,arbre){
 const id='pv'+(++numero),c=course(p,midi),alt=S.hauteur(ms,p),xs=c.x(ms),pal=palette(alt,versSoir(xs)),nuit=borne((-3-alt)/11,0,1),X=x=>36+(x-LARGE/2)*.31,Y=y=>54-(EAU-y)*.34,L=[];
 L.push(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${arrets(pal.air.filter((_,i)=>i%2===0),AIR.filter((_,i)=>i%2===0))}</linearGradient>${halo(id+'f','#ffdf98',FEU)}</defs><path fill="url(#${id})" d="M0 0H72V56H0Z"/>`);
 if(nuit)L.push(`<path d="M9 12h.01M22 6h.01M33 17h.01M61 9h.01M66 24h.01M47 7h.01M14 28h.01M55 33h.01" fill="none" stroke="#fff6dc" stroke-opacity="${n2(nuit)}" stroke-width="1.6" stroke-linecap="round"/>`);
 if(alt>-.95)L.push(`<circle cx="${n1(X(xs))}" cy="${n1(Y(c.y(xs)))}" r="22" fill="url(#${id}f)"/><circle cx="${n1(X(xs))}" cy="${n1(Y(c.y(xs)))}" r="6.5" fill="#fffdf0"/>`);
 else{
  const m=lune(p,ms,c,xs);
  if(m.alt>1&&m.part>.004)L.push(`<g opacity="${n2(borne((-1-alt)/5,0,1))}">${disqueLune({...m,x:borne(X(m.x),9,63),y:Math.min(44,Y(m.y)),r:7},id).replace(/<circle cx[^>]*url[^>]*>/,'')}</g>`);
 }
 L.push(`<path d="M0 54C18 51 40 52 72 53V72H0Z" fill="${pal.rive}"/>`+(arbre?`<g transform="translate(24 54) scale(.5)">${baobab(pal.rive)}</g>`:`<g transform="translate(36 54.5) scale(.5)">${mosquee({...pal,mosquee:pal.rive})}<path d="${D.porte}" fill="${nuit?'#ffd993':'none'}" fill-opacity="${n2(nuit)}"/></g>`));
 return `<svg class="pr-vitre" viewBox="0 0 72 72" aria-hidden="true">${L.join('')}</svg>`;
}
/* La nuit, du coucher à l'aube : son milieu, puis son dernier tiers en or. « ms » : où l'on en est, ou rien. */
function nuit(n,ms,noms){
 const id='pn'+(++numero),lieu=k=>[20+288*k,72-51*Math.sin(Math.PI*k)],r=hasard(613),part=t=>(t-n.debut)/(n.fin-n.debut);
 let points='';for(let i=0;i<58;i++)points+=`M${n1(40+r()*248)} ${n1(5+r()*68)}h.01`;
 const arc=(a,b)=>{let d='';for(let i=0;i<=12;i++){const [x,y]=lieu(a+(b-a)*i/12);d+=(i?'L':'M')+n1(x)+' '+n1(y)}return d},[mx,my]=lieu(part(n.milieu)),[tx,ty]=lieu(part(n.tiers));
 const la=ms!=null&&ms>n.debut&&ms<n.fin?lieu(part(ms)):null;
 return `<svg class="pr-bande" viewBox="0 0 328 98" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="328">${[[0,'c9764f'],[.06,'7d5265'],[.17,'2a3763'],[.34,'0c1836'],[.68,'0a1531'],[.87,'24406b'],[.96,'8d8ea5'],[1,'e5b894']].map(([a,c])=>`<stop offset="${a}" stop-color="#${c}"/>`).join('')}</linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a1c" stop-opacity=".45"/><stop offset=".6" stop-color="#050a1c" stop-opacity="0"/></linearGradient><linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdeebd"/><stop offset="1" stop-color="#dcb45f"/></linearGradient>${halo(id+'f','#ffe0a0',FEU)}</defs>
  <path fill="url(#${id})" d="M-300 0H628V98H-300Z"/><path fill="url(#${id}b)" d="M-300 0H628V98H-300Z"/><path d="${points}" fill="none" stroke="#fff6dc" stroke-opacity=".75" stroke-width="1.1" stroke-linecap="round"/><path d="M-300 76H628V98H-300Z" fill="#071321"/>
  <path d="${arc(0,part(n.tiers))}" fill="none" stroke="#fff9ea" stroke-opacity=".6" stroke-width="1.4"/><path d="${arc(part(n.tiers),1)}" fill="none" stroke="#f3d28a" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="${n1(mx)}" cy="${n1(my)}" r="16" fill="url(#${id}f)" fill-opacity=".6"/><path d="${huit(mx,my,8)}" fill="#fff9ea" stroke="#0a1531" stroke-width="1.4"/><circle cx="${n1(tx)}" cy="${n1(ty)}" r="18" fill="url(#${id}f)" fill-opacity=".8"/><path d="${huit(tx,ty,8)}" fill="url(#${id}o)" stroke="#0a1531" stroke-width="1.4"/>
  ${la?`<circle cx="${n1(la[0])}" cy="${n1(la[1])}" r="15" fill="url(#${id}f)"/><circle cx="${n1(la[0])}" cy="${n1(la[1])}" r="4.4" fill="#fffbea" stroke="#0a1531" stroke-width="1.2"/>`:''}<text class="pr-b-bout" x="14" y="92" fill="#f6ecd2">${texte(noms[0])}</text><text class="pr-b-bout" x="314" y="92" text-anchor="end" fill="#f6ecd2">${texte(noms[1])}</text></svg>`;
}
/* Les vignettes des entrées, et la mosquée de sa carte. */
const fondVignette=(id,l)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${l.map((c,i)=>`<stop offset="${n2(i/(l.length-1))}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
const VIGNETTES={
 mois(id){let d='';for(let i=1;i<32;i++)if(i!==20)d+=`M${17+(i%7)*13} ${13+Math.floor(i/7)*11}h.01`;
  return [fondVignette(id,['0f4a55','2b7672','7bb1a0'])+fondVignette(id+'o',['fdeebd','dcb45f']),`<path d="${huit(17+6*13,13+2*11,7.6)}" fill="url(#${id}o)" stroke="#0a2f27"/><path d="${d}" fill="none" stroke="#fff9ea" stroke-opacity=".82" stroke-width="3.6" stroke-linecap="round"/>`]},
 ramadan:id=>[fondVignette(id,['0b1738','2a3c6d','8d6282','f0a070']),`<path d="M20 14h.01M34 26h.01M88 12h.01M96 30h.01M78 24h.01M14 34h.01" fill="none" stroke="#fff6dc" stroke-width="1.8" stroke-linecap="round"/><path d="M67.5 34.5A14.5 14.5 0 1 1 58 12.2A11.6 11.6 0 1 0 67.5 34.5Z" fill="#fdeebd"/><path d="M-260 62C-160 65 -60 60 0 61.5S90 62 130 60.5S290 64 372 61V92H-260Z" fill="#160f22"/><g transform="translate(84 62.5) scale(.34)">${mosquee({mosquee:'#160f22'})}</g>`],
 image:id=>[fondVignette(id,['114d57','3b8680'])+fondVignette(id+'c',['0f4a55','3b8680','efd99f','f6bd72']),`<path d="${huit(2,18,20)}${huit(2,18,11)}${huit(112,54,24)}${huit(112,54,13.5)}" fill="none" stroke="#f1d894" stroke-opacity=".3" stroke-width=".9" stroke-linejoin="round"/><g transform="rotate(9 66 38)"><rect x="45" y="10" width="42" height="52" rx="3" fill="#06241b" fill-opacity=".28"/><rect x="44" y="9" width="42" height="52" rx="3" fill="#e9dfc2"/></g><g transform="rotate(-6 50 37)"><rect x="30" y="8" width="42" height="53" rx="3" fill="#fffaf0"/><path d="M33.5 11.5h35V46h-35Z" fill="url(#${id}c)"/><path d="M36 46C39 24 45 19 51 19S63 24 66 46" fill="none" stroke="#0a352c" stroke-opacity=".6" stroke-width=".9"/><circle cx="62.5" cy="34" r="3.6" fill="#fffdf0"/><path d="M33.5 45h35v5h-35Z" fill="#0d4137"/><path d="M43 53.5h16M46.5 57h9" stroke="#0d594b" stroke-opacity=".55" stroke-width="1.8" stroke-linecap="round"/></g>`]
};
function vignette(nom){
 const id='pt'+(++numero),[defs,dedans]=VIGNETTES[nom](id);
 return `<svg class="pr-image" viewBox="0 0 112 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs><path fill="url(#${id})" d="M-260 -20H372V90H-260Z"/>${dedans}</svg>`;
}
const silhouette=()=>`<svg class="pr-ma-dessin" viewBox="-62 -66 124 67" aria-hidden="true">${mosquee({mosquee:'currentColor'})}</svg>`;

return {LARGE,EAU,HAUT,palette,derriere,contraste,course,placer,lune,scene,nocturne,lueur,astre,vitre,nuit,vignette,silhouette,huit};
})();
if(typeof module==='object')module.exports=PriereCiel;
