/* Calendrier spirituel : l'outil qui prépare la table des mois.
   Il calcule, lunaison après lunaison, le soir où le premier croissant devient visible à l'œil nu depuis Dakar, et en tire le
   premier jour de chaque mois de l'hégire comme on le fixe au Sénégal : on regarde le ciel le soir du 29, et sans croissant
   le mois compte 30 jours. L'application n'embarque que le résultat (mois.js) ; cet outil ne part pas avec elle.

   Les formules sont celles de Jean Meeus, « Astronomical Algorithms » : le Soleil (chap. 25), la Lune (chap. 47), les nouvelles
   lunes (chap. 49). La visibilité suit le critère de B. D. Yallop (HM Nautical Almanac Office, note technique 69).
   Deux contrôles disent si le calcul est juste (lune.test.cjs) : la règle du calendrier Umm al-Qura, appliquée à La Mecque,
   doit redonner le calendrier officiel saoudien ; et les débuts de mois annoncés au Sénégal doivent être retrouvés.

   node lune.cjs            écrit mois.js
   node lune.cjs --bilan    compare aux dates annoncées au Sénégal, seuil par seuil */
'use strict';
const R=Math.PI/180,sin=d=>Math.sin(d*R),cos=d=>Math.cos(d*R),mod=d=>((d%360)+360)%360;
const asin=x=>Math.asin(Math.max(-1,Math.min(1,x)))/R,atan2=(y,x)=>Math.atan2(y,x)/R;

/* ---- Le temps ---- */
// Un jour est compté depuis le 1er janvier 1970 ; « t » est ce compte avec sa fraction, en temps universel.
const jour=iso=>Math.round(Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))/864e5);
const iso=j=>new Date(j*864e5).toISOString().slice(0,10);
const julien=t=>t+2440587.5;
// Écart entre le temps des éphémérides et le temps universel, en secondes (Espenak et Meeus).
function ecart(annee){
  const u=annee-2000;
  if(annee<2005)return 63.86+.3345*u-.060374*u*u+.0017275*u**3+.000651814*u**4+.00002373599*u**5;
  if(annee<2050)return 62.92+.32217*u+.005589*u*u;
  return -20+32*((annee-1820)/100)**2-.5628*(2150-annee);
}
const siecle=t=>{const jd=julien(t),a=2000+(jd-2451545)/365.25;return (jd+ecart(a)/86400-2451545)/36525};

/* ---- Le Soleil et la Lune vus du centre de la Terre ---- */
function nutation(T){
  const O=125.04452-1934.136261*T,L=280.4665+36000.7698*T,N=218.3165+481267.8813*T;
  return {psi:(-17.2*sin(O)-1.32*sin(2*L)-.23*sin(2*N)+.21*sin(2*O))/3600,
    eps:23.4392911-.0130042*T-1.64e-7*T*T+5.04e-7*T**3+(9.2*cos(O)+.57*cos(2*L)+.1*cos(2*N)-.09*cos(2*O))/3600};
}
function equatorial(l,b,eps){
  return {ad:mod(atan2(sin(l)*cos(eps)-Math.tan(b*R)*sin(eps),cos(l))),dec:asin(sin(b)*cos(eps)+cos(b)*sin(eps)*sin(l))};
}
function soleil(t){
  const T=siecle(t),M=357.52911+35999.05029*T-.0001537*T*T;
  const C=(1.914602-.004817*T-.000014*T*T)*sin(M)+(.019993-.000101*T)*sin(2*M)+.000289*sin(3*M);
  const l=mod(280.46646+36000.76983*T+.0003032*T*T+C-.00569-.00478*sin(125.04-1934.136*T));
  return {l,...equatorial(l,0,nutation(T).eps)};
}
// Les soixante termes de la longitude et de la distance, puis les soixante de la latitude : D, M, M′, F, coefficients.
const LR=[[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],
  [0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],
  [0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],
  [0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],
  [2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],[2,0,2,0,3994,-10445],
  [4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],[2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],
  [1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],[0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],
  [2,0,1,-2,-1773,4130],[2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0],[3,0,-1,0,-892,3258],
  [2,1,1,0,-810,2616],[4,-1,-2,0,759,-1897],[0,2,-1,0,-713,-2117],[2,2,-1,0,-700,2354],[2,1,-2,0,691,0],
  [2,-1,0,-2,596,0],[4,0,1,0,549,-1423],[0,0,4,0,537,-1117],[4,-1,0,0,520,-1571],[1,0,-2,0,-487,-1739],
  [2,1,0,-2,-399,0],[0,0,2,-2,-381,-4421],[1,1,1,0,351,0],[3,0,-2,0,-340,0],[4,0,-3,0,330,0],
  [2,-1,2,0,327,0],[0,2,1,0,-323,1165],[1,1,-1,0,299,0],[2,0,3,0,294,0],[2,0,-1,-2,0,8752]];
const LB=[[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],
  [2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
  [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],
  [4,0,-1,-1,1828],[0,1,0,1,-1794],[0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],
  [0,1,1,-1,-1410],[0,1,0,-1,-1344],[1,0,0,-1,-1335],[0,0,3,1,1107],[4,0,0,-1,1021],[4,0,-1,1,833],
  [0,0,1,-3,777],[4,0,-2,1,671],[2,0,0,-3,607],[2,0,2,-1,596],[2,-1,1,-1,491],[2,0,-2,1,-451],
  [0,0,3,-1,439],[2,0,2,1,422],[2,0,-3,-1,421],[2,1,-1,1,-366],[2,1,0,1,-351],[4,0,0,1,331],
  [2,-1,1,1,315],[2,-2,0,-1,302],[0,0,1,3,-283],[2,1,1,-1,-229],[1,1,0,-1,223],[1,1,0,1,223],
  [0,1,-2,-1,-220],[2,1,-1,-1,-220],[1,0,1,1,-185],[2,-1,-2,-1,181],[0,1,2,1,-177],[4,0,-2,-1,176],
  [4,-1,-1,-1,166],[1,0,1,-1,-164],[4,0,1,-1,132],[1,0,-1,-1,-119],[4,-1,0,-1,115],[2,-2,0,1,107]];
function lune(t){
  const T=siecle(t);
  const L=218.3164477+481267.88123421*T-.0015786*T*T+T**3/538841-T**4/65194000;
  const D=297.8501921+445267.1114034*T-.0018819*T*T+T**3/545868-T**4/113065000;
  const M=357.5291092+35999.0502909*T-.0001536*T*T+T**3/24490000;
  const N=134.9633964+477198.8675055*T+.0087414*T*T+T**3/69699-T**4/14712000;
  const F=93.272095+483202.0175233*T-.0036539*T*T-T**3/3526000+T**4/863310000;
  const E=1-.002516*T-.0000074*T*T,A1=119.75+131.849*T,A2=53.09+479264.29*T,A3=313.45+481266.484*T;
  let l=0,r=0,b=0;
  for(const [d,m,n,f,a,c] of LR){const k=E**Math.abs(m),x=d*D+m*M+n*N+f*F;l+=a*k*sin(x);r+=c*k*cos(x)}
  for(const [d,m,n,f,a] of LB)b+=a*E**Math.abs(m)*sin(d*D+m*M+n*N+f*F);
  l+=3958*sin(A1)+1962*sin(L-F)+318*sin(A2);
  b+=-2235*sin(L)+382*sin(A3)+175*sin(A1-F)+175*sin(A1+F)+127*sin(L-N)-115*sin(L+N);
  const nu=nutation(T),lon=mod(L+l/1e6+nu.psi),lat=b/1e6,km=385000.56+r/1000;
  return {l:lon,b:lat,km,parallaxe:asin(6378.14/km),...equatorial(lon,lat,nu.eps)};
}
// L'instant de la nouvelle lune numéro k (0 : celle du 6 janvier 2000), en temps universel.
function nouvelleLune(k){
  const T=k/1236.85,E=1-.002516*T-.0000074*T*T;
  const M=2.5534+29.1053567*k-.0000014*T*T-.00000011*T**3;
  const N=201.5643+385.81693528*k+.0107582*T*T+.00001238*T**3-.000000058*T**4;
  const F=160.7108+390.67050284*k-.0016118*T*T-.00000227*T**3+.000000011*T**4;
  const O=124.7746-1.56375588*k+.0020672*T*T+.00000215*T**3;
  let jde=2451550.09766+29.530588861*k+.00015437*T*T-.00000015*T**3+.00000000073*T**4;
  jde+=-.4072*sin(N)+.17241*E*sin(M)+.01608*sin(2*N)+.01039*sin(2*F)+.00739*E*sin(N-M)-.00514*E*sin(N+M)+.00208*E*E*sin(2*M)
    -.00111*sin(N-2*F)-.00057*sin(N+2*F)+.00056*E*sin(2*N+M)-.00042*sin(3*N)+.00042*E*sin(M+2*F)+.00038*E*sin(M-2*F)
    -.00024*E*sin(2*N-M)-.00017*sin(O)-.00007*sin(N+2*M)+.00004*sin(2*N-2*F)+.00004*sin(3*M)+.00003*sin(N+M-2*F)
    +.00003*sin(2*N+2*F)-.00003*sin(N+M+2*F)+.00003*sin(N-M+2*F)-.00002*sin(N-M-2*F)-.00002*sin(3*N+M)+.00002*sin(4*N);
  const P=[[299.77,.107408,325],[251.88,.016321,165],[251.83,26.651886,164],[349.42,36.412478,126],[84.66,18.206239,110],
    [141.74,53.303771,62],[207.14,2.453732,60],[154.84,7.30686,56],[34.52,27.261239,47],[207.19,.121824,42],[291.34,1.844379,40],
    [161.72,24.198154,37],[239.56,25.513099,35],[331.55,3.592518,23]];
  P.forEach(([a,v,c],i)=>{jde+=c/1e6*sin(a+v*k-(i?0:.009173*T*T))});
  return jde-2440587.5-ecart(2000+k/12.3685)/86400;
}

/* ---- Le ciel d'un lieu ---- */
const DAKAR={lat:14.6928,lon:-17.4467},MECQUE={lat:21.4225,lon:39.8262};
function sideral(t,lon){
  const d=julien(t)-2451545,T=d/36525,nu=nutation(T);
  return mod(280.46061837+360.98564736629*d+.000387933*T*T-T**3/38710000+nu.psi*cos(nu.eps)+lon);
}
function horizon(astre,t,lieu){
  const H=sideral(t,lieu.lon)-astre.ad;
  return {h:asin(sin(lieu.lat)*sin(astre.dec)+cos(lieu.lat)*cos(astre.dec)*cos(H)),
    az:mod(atan2(-cos(astre.dec)*sin(H),sin(astre.dec)*cos(lieu.lat)-cos(astre.dec)*sin(lieu.lat)*cos(H)))};
}
function racine(f,a,b){for(let i=0;i<34;i++){const m=(a+b)/2;if(f(m)>0)a=m;else b=m}return (a+b)/2}
// Le coucher du Soleil d'un jour donné : son bord supérieur passe l'horizon, réfraction comprise.
function coucherSoleil(j,lieu){
  const midi=j+.5-lieu.lon/360;
  return racine(t=>horizon(soleil(t),t,lieu).h+.8333,midi,midi+.5);
}
// La hauteur du bord supérieur de la Lune, vue du lieu et relevée par la réfraction : nulle à son coucher.
function bordLune(t,lieu){
  const m=lune(t),h=horizon(m,t,lieu).h,vue=atan2(sin(h)-sin(m.parallaxe),cos(h));
  return vue+.2725*m.parallaxe+.5667;
}
// Le coucher de la Lune ce soir-là, ou rien si elle se couche avant le Soleil.
function coucherLune(soir,lieu){return bordLune(soir,lieu)<=0?null:racine(t=>bordLune(t,lieu),soir,soir+.4)}

/* Le croissant d'un soir : le nombre q de Yallop, calculé au meilleur moment (4/9 du délai entre les deux couchers).
   q > 0,216 : visible facilement ; q > −0,014 : visible par beau temps ; en dessous, il faut une aide optique, ou rien ne se voit. */
function croissant(j,lieu){
  const soir=coucherSoleil(j,lieu),fin=coucherLune(soir,lieu);
  if(fin===null)return {soir,q:-9,retard:0};
  const t=soir+(fin-soir)*4/9,s=soleil(t),m=lune(t),hs=horizon(s,t,lieu),hm=horizon(m,t,lieu);
  const arcv=hm.h-hs.h,arcl=Math.acos(Math.max(-1,Math.min(1,sin(s.dec)*sin(m.dec)+cos(s.dec)*cos(m.dec)*cos(s.ad-m.ad))))/R;
  const demi=.27245*m.parallaxe*60*(1+sin(hm.h)*sin(m.parallaxe)),w=demi*(1-cos(arcl));
  return {soir,fin,retard:(fin-soir)*1440,arcv,arcl,w,q:(arcv-(11.8371-6.3226*w+.7319*w*w-.1018*w**3))/10};
}

/* ---- Les mois ---- */
// La nouvelle lune 291 (17 juillet 2023) ouvre mouharram 1445 : de là, chaque lunaison a son mois.
const K0=291,RANG0=1445*12,rang=(an,mois)=>an*12+mois-1;
const lunaison=r=>K0+r-RANG0;
/* Le calendrier Umm al-Qura, d'après sa règle (depuis 1423) : le mois commence le lendemain du premier soir où, à La Mecque,
   la conjonction a eu lieu avant le coucher du Soleil et où la Lune se couche après lui. Sert à contrôler le calcul. */
function ummAlQura(r){
  const c=nouvelleLune(lunaison(r));
  for(let j=Math.floor(c+MECQUE.lon/360);;j++){
    const soir=coucherSoleil(j,MECQUE);
    if(c<soir&&coucherLune(soir,MECQUE)!==null)return j+1;
  }
}
// Le premier soir, après la conjonction, où le croissant passe le seuil : le mois commencerait le lendemain.
function premierCroissant(r,seuil,lieu=DAKAR){
  const c=nouvelleLune(lunaison(r));
  for(let j=Math.floor(c+lieu.lon/360);;j++)if(croissant(j,lieu).q>seuil)return j+1;
}
/* Le seuil. Pour Yallop, un croissant se voit « par beau temps » dès q > −0,014 et « facilement » dès q > 0,216. Au Sénégal,
   l'horizon chargé de poussière ou de nuages demande davantage : sur les débuts de mois annoncés depuis 2019 (ANNONCES), tout seuil
   entre 0,35 et 0,60 en retrouve le plus grand nombre. On prend le milieu de ce palier.
   Entre BAS et HAUT, l'annonce a déjà penché des deux côtés : ces soirs-là, la date calculée vaut « à un jour près ». */
const SEUIL=.45,BAS=.15,HAUT=.75;
/* Les débuts de mois comme on les fixe au Sénégal, du rang a au rang b : le soir du 29, le croissant est visible ou non.
   La chaîne part quatre ans plus tôt, d'un premier croissant : elle a largement le temps de se caler.
   Rend, pour chaque mois, son premier jour et le q du soir qui l'a décidé (le 29 du mois d'avant). */
function chaine(a,b,seuil=SEUIL,lieu=DAKAR){
  const sortie=[];
  let d=premierCroissant(a-48,seuil,lieu),q=9;
  for(let r=a-48;r<=b;r++){
    if(r>=a)sortie.push({jour:d,q});
    q=croissant(d+28,lieu).q;
    d+=q>seuil?29:30;
  }
  return sortie;
}
const debuts=(a,b,seuil,lieu)=>chaine(a,b,seuil,lieu).map(x=>x.jour);

/* ---- Les débuts de mois annoncés au Sénégal, pour étalonner et contrôler ----
   Chaque ligne : année, mois, premier jour du mois, et le fait dont il découle (presse sénégalaise : APS, Le Soleil, Seneweb,
   Dakaractu, Senego). Une fête de nuit (Gamou, Tamkharit, Kazu Rajab) se tient la veille au soir du jour de l'hégire. */
const ANNONCES=[
  [1441,2,'2019-09-30','Grand Magal le 17 octobre 2019'],
  [1441,10,'2020-05-24','Korité le 24 mai 2020'],
  [1442,2,'2020-09-19','Grand Magal le 6 octobre 2020'],
  [1442,12,'2021-07-12','Tabaski le 21 juillet 2021'],
  [1443,2,'2021-09-09','Grand Magal le 26 septembre 2021'],
  [1444,1,'2022-07-31','Tamkharit le soir du 8 août 2022'],
  [1444,2,'2022-08-29','Grand Magal le 15 septembre 2022'],
  [1444,12,'2023-06-20','Tabaski le 29 juin 2023'],
  [1445,7,'2024-01-13','Kazu Rajab le 7 février 2024, cérémonie officielle le 8'],
  [1445,12,'2024-06-08','Tabaski le 17 juin 2024'],
  [1446,2,'2024-08-06','Grand Magal le 23 août 2024'],
  [1446,3,'2024-09-05','Gamou la nuit du 15 au 16 septembre 2024'],
  [1446,7,'2025-01-02','Kazu Rajab le 27 janvier 2025, cérémonie officielle le 28'],
  [1446,8,'2025-01-31','Appel des Layènes les 30 et 31 janvier 2025'],
  [1446,12,'2025-05-29','Tabaski le 7 juin 2025'],
  [1447,1,'2025-06-27','Tamkharit le soir du 5 juillet 2025'],
  [1447,2,'2025-07-27','Grand Magal le 13 août 2025'],
  [1447,3,'2025-08-25','Gamou la nuit du 4 au 5 septembre 2025'],
  [1447,7,'2025-12-22','Kazu Rajab le 16 janvier 2026, cérémonie officielle le 17'],
  [1447,8,'2026-01-20','Appel des Layènes les 19 et 20 janvier 2026'],
  [1447,9,'2026-02-19','Ramadan le 19 février 2026'],
  [1447,10,'2026-03-21','Korité le 21 mars 2026'],
  [1447,12,'2026-05-19','Tabaski le 28 mai 2026'],
  [1448,1,'2026-06-17','Tamkharit le soir du 25 juin 2026'],
  [1448,2,'2026-07-16','Grand Magal le 2 août 2026'],
  [1448,3,'2026-08-15','Gamou la nuit du 25 au 26 août 2026'],
  [1448,7,'2026-12-11','Rajab annoncé pour le vendredi 11 décembre 2026'],
  [1448,8,'2027-01-10','Appel des Layènes les 9 et 10 janvier 2027']];

/* ---- La table embarquée ---- */
const DE=1440,A=1500;
// Quatre mois par chiffre hexadécimal, le premier mois sur le bit de poids fort.
const serrer=bits=>{let s='';for(let i=0;i<bits.length;i+=4)s+=parseInt(bits.slice(i,i+4).join('').padEnd(4,'0'),2).toString(16);return s};
function longueurs(d){
  const l=d.slice(1).map((x,i)=>x-d[i]);
  if(l.some(n=>n!==29&&n!==30))throw Error('un mois ne fait ni 29 ni 30 jours');
  return serrer(l.map(n=>n-29));
}
function table(){
  const a=rang(DE,1),b=rang(A+1,1),sn=chaine(a,b),uq=[];
  for(let r=a;r<=b;r++)uq.push(ummAlQura(r));
  return {an:DE,
    sn:{jour:sn[0].jour,mois:longueurs(sn.map(x=>x.jour)),limite:serrer(sn.slice(0,-1).map(x=>+(x.q>BAS&&x.q<HAUT)))},
    uq:{jour:uq[0],mois:longueurs(uq)}};
}
function fichier(){
  return `/* Calendrier spirituel : le premier jour de chaque mois de l'hégire, de ${DE} à ${A}.
   Écrit par lune.cjs : ne pas le retoucher à la main.
     sn  comme on le fixe au Sénégal, d'après la visibilité du croissant à Dakar le soir du 29
     uq  le calendrier d'Arabie saoudite (Umm al-Qura), d'après sa règle de calcul
   « jour » compte depuis le 1er janvier 1970 ; chaque chiffre de « mois » donne quatre mois à la suite (1 : trente jours,
   0 : vingt-neuf) ; « limite » marque de la même façon les mois dont le début s'est joué sur un croissant difficile à voir.
   Ce sont des dates calculées : l'annonce fait foi. */
const CalendrierMois=${JSON.stringify(table())};
if(typeof module==='object')module.exports=CalendrierMois;
`;
}

module.exports={jour,iso,soleil,lune,nouvelleLune,coucherSoleil,coucherLune,bordLune,croissant,ummAlQura,premierCroissant,chaine,debuts,table,fichier,rang,lunaison,
  ANNONCES,DAKAR,MECQUE,SEUIL,BAS,HAUT,DE,A};

if(require.main===module){
  if(process.argv.includes('--bilan')){
    const a=rang(1440,1),b=rang(1449,12);
    for(const seuil of [-.014,.1,.216,.3,.35,.4,.45,.5,.55,.6,.65,.7,.8]){
      const d=debuts(a,b,seuil),juste=ANNONCES.filter(([an,m,x])=>iso(d[rang(an,m)-a])===x).length;
      console.log(`seuil ${String(seuil).padStart(6)} : ${juste} sur ${ANNONCES.length}`);
    }
    const c=chaine(a,b);
    for(const [an,m,x,fait] of ANNONCES){
      const {jour:d,q}=c[rang(an,m)-a];
      console.log(`${an}-${String(m).padStart(2,'0')} annoncé ${x} calculé ${iso(d)} ${iso(d)===x?'=':'≠'} q du 29 = ${q.toFixed(3)}${q>BAS&&q<HAUT?' (limite)':''} — ${fait}`);
    }
  }else{
    require('fs').writeFileSync(require('path').join(__dirname,'mois.js'),fichier());
    console.log('mois.js écrit :',JSON.stringify(table()).length,'octets de table');
  }
}
