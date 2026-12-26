/* Qibla : tous les calculs, sans réseau ni accès à la page. Angles en degrés, azimuts depuis le nord vrai. */
const QiblaCore=(()=>{
  const AIMANT=typeof QiblaAimant!=='undefined'?QiblaAimant:require('./aimant.js');
  const KAABA=Object.freeze({lat:21.422487,lon:39.826206});
  const R=Math.PI/180,D=180/Math.PI;
  const sin=x=>Math.sin(x*R),cos=x=>Math.cos(x*R),tan=x=>Math.tan(x*R);
  const mod=(x,n=360)=>((x%n)+n)%n;
  // Écart signé le plus court, entre -180 et 180 : positif = vers la droite.
  const turn=(from,to)=>mod(to-from+180)-180;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const valid=p=>!!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;

  /* ---- La Terre ---- */
  // Vincenty (ellipsoïde WGS84). Près du point opposé le calcul ne converge pas : la sphère prend le relais.
  function sphere(a,b){
    const dl=b.lon-a.lon,y=sin(dl)*cos(b.lat),x=cos(a.lat)*sin(b.lat)-sin(a.lat)*cos(b.lat)*cos(dl);
    const c=Math.atan2(Math.hypot(x,y),sin(a.lat)*sin(b.lat)+cos(a.lat)*cos(b.lat)*cos(dl));
    return {az:mod(Math.atan2(y,x)*D),km:c*6371.0088,arc:c*D};
  }
  function geodesic(a,b){
    const A=6378.137,f=1/298.257223563,B=A*(1-f),L=(b.lon-a.lon)*R;
    const U1=Math.atan((1-f)*tan(a.lat)),U2=Math.atan((1-f)*tan(b.lat));
    const s1=Math.sin(U1),c1=Math.cos(U1),s2=Math.sin(U2),c2=Math.cos(U2);
    let l=L,ss=0,cs=0,sg=0,c2a=0,cm=0;
    const round=sphere(a,b);
    if(round.arc<1e-9)return {az:0,km:0,arc:0};
    for(let i=0;i<200;i++){
      const sl=Math.sin(l),cl=Math.cos(l);
      ss=Math.hypot(c2*sl,c1*s2-s1*c2*cl);cs=s1*s2+c1*c2*cl;sg=Math.atan2(ss,cs);
      const sa=ss?c1*c2*sl/ss:0;c2a=1-sa*sa;cm=c2a>1e-12?cs-2*s1*s2/c2a:0;
      const C=f/16*c2a*(4+f*(4-3*c2a)),next=L+(1-C)*f*sa*(sg+C*ss*(cm+C*cs*(-1+2*cm*cm)));
      if(!Number.isFinite(next)||Math.abs(next)>Math.PI*1.5)return round;
      if(Math.abs(next-l)<1e-12){
        l=next;
        const u=c2a*(A*A-B*B)/(B*B),P=1+u/16384*(4096+u*(-768+u*(320-175*u))),Q=u/1024*(256+u*(-128+u*(74-47*u)));
        const ds=Q*ss*(cm+Q/4*(cs*(-1+2*cm*cm)-Q/6*cm*(-3+4*ss*ss)*(-3+4*cm*cm)));
        return {az:mod(Math.atan2(c2*Math.sin(l),c1*s2-s1*c2*Math.cos(l))*D),km:B*P*(sg-ds),arc:sg*D};
      }
      l=next;
    }
    return round;
  }
  const qibla=p=>geodesic(p,KAABA);
  function destination(p,az,arc){
    const lat=Math.asin(clamp(sin(p.lat)*cos(arc)+cos(p.lat)*sin(arc)*cos(az),-1,1))*D;
    const lon=p.lon+Math.atan2(sin(az)*sin(arc)*cos(p.lat),cos(arc)-sin(p.lat)*sin(lat))*D;
    return {lat,lon:turn(0,lon)};
  }
  const ROSE=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
  const NAMES=['nord','nord-nord-est','nord-est','est-nord-est','est','est-sud-est','sud-est','sud-sud-est','sud','sud-sud-ouest','sud-ouest','ouest-sud-ouest','ouest','ouest-nord-ouest','nord-ouest','nord-nord-ouest'];
  const wind=az=>ROSE[Math.round(mod(az)/22.5)%16],windName=az=>NAMES[Math.round(mod(az)/22.5)%16];

  /* ---- Champ magnétique terrestre (WMM) ---- */
  const yearOf=ms=>{const d=new Date(ms),y=d.getUTCFullYear(),a=Date.UTC(y,0,1);return y+(ms-a)/(Date.UTC(y+1,0,1)-a)};
  function magnetic(p,ms=Date.now(),km=0){
    const year=yearOf(ms),dt=clamp(year,AIMANT.epoch,AIMANT.fin+1)-AIMANT.epoch;
    const A=6378.137,B=6356.7523142,e2=1-B*B/(A*A),lat=clamp(p.lat,-89.99,89.99);
    const rc=A/Math.sqrt(1-e2*sin(lat)**2),pr=(rc+km)*cos(lat),z=(rc*(1-e2)+km)*sin(lat);
    const r=Math.hypot(pr,z),gc=Math.asin(z/r)*D,s=sin(gc),c=cos(gc);
    const P=[[1]],Q=[[0]];
    let X=0,Y=0,Z=0;
    for(let n=1;n<=12;n++){
      P[n]=[];Q[n]=[];
      const ratio=(6371.2/r)**(n+2);
      for(let m=0;m<=n;m++){
        if(n===m){
          const k=n===1?1:Math.sqrt((2*n-1)/(2*n));
          P[n][m]=k*c*P[n-1][m-1];Q[n][m]=k*(c*Q[n-1][m-1]-s*P[n-1][m-1]);
        }else{
          const k=Math.sqrt(n*n-m*m),j=n-1===m?0:Math.sqrt((n-1)**2-m*m);
          const p2=j?P[n-2][m]:0,q2=j?Q[n-2][m]:0;
          P[n][m]=((2*n-1)*s*P[n-1][m]-j*p2)/k;Q[n][m]=((2*n-1)*(s*Q[n-1][m]+c*P[n-1][m])-j*q2)/k;
        }
        const [g0,h0,gt,ht]=AIMANT.c[n*(n+1)/2+m-1],g=g0+dt*gt,h=h0+dt*ht,cm=cos(m*p.lon),sm=sin(m*p.lon);
        X-=ratio*(g*cm+h*sm)*Q[n][m];
        Y+=ratio*m*(g*sm-h*cm)*P[n][m]/c;
        Z-=ratio*(n+1)*(g*cm+h*sm)*P[n][m];
      }
    }
    const turnLat=gc-lat,x=X*cos(turnLat)-Z*sin(turnLat),zz=X*sin(turnLat)+Z*cos(turnLat),h=Math.hypot(x,Y);
    return {declination:Math.atan2(Y,x)*D,inclination:Math.atan2(zz,h)*D,total:Math.hypot(h,zz)/1000,horizontal:h/1000,
      // Erreur du modèle publiée avec le WMM 2025.
      error:Math.hypot(.26,5417/h),expired:year>AIMANT.fin};
  }

  /* ---- Le ciel ---- */
  const julian=ms=>ms/86400000+2440587.5;
  const century=ms=>(julian(ms)+69.2/86400-2451545)/36525;
  const sidereal=(ms,lon)=>{const d=julian(ms)-2451545,T=d/36525;return mod(280.46061837+360.98564736629*d+.000387933*T*T+lon)};
  const obliquity=T=>23.4392911-.0130042*T+.00256*cos(125.04-1934.136*T);
  function equatorial(l,b,eps){
    return {ra:mod(Math.atan2(sin(l)*cos(eps)-tan(b)*sin(eps),cos(l))*D),dec:Math.asin(clamp(sin(b)*cos(eps)+cos(b)*sin(eps)*sin(l),-1,1))*D};
  }
  function sunLong(T){
    const M=357.52911+35999.05029*T-.0001537*T*T;
    const C=(1.914602-.004817*T-.000014*T*T)*sin(M)+(.019993-.000101*T)*sin(2*M)+.000289*sin(3*M);
    const e=.016708634-.000042037*T,v=M+C;
    return {l:280.46646+36000.76983*T+.0003032*T*T+C-.00569-.00478*sin(125.04-1934.136*T),r:1.000001018*(1-e*e)/(1+e*cos(v))};
  }
  function sunEq(ms){const T=century(ms),s=sunLong(T);return {...equatorial(s.l,0,obliquity(T)),r:s.r,l:mod(s.l)}}
  // Lune : principaux termes de la théorie de Meeus (chapitre 47), environ 0,03° d'écart.
  const LR=[[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],[2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403]];
  const LB=[[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065]];
  function moonEq(ms){
    const T=century(ms),L=218.3164477+481267.88123421*T-.0015786*T*T,Dm=297.8501921+445267.1114034*T-.0018819*T*T;
    const M=357.5291092+35999.0502909*T,N=134.9633964+477198.8675055*T+.0087414*T*T,F=93.272095+483202.0175233*T-.0036539*T*T,E=1-.002516*T;
    let l=0,b=0,r=0;
    for(const [d,m,n,f,a,c] of LR){const k=E**Math.abs(m),t=d*Dm+m*M+n*N+f*F;l+=a*k*sin(t);r+=c*k*cos(t)}
    for(const [d,m,n,f,a] of LB)b+=a*E**Math.abs(m)*sin(d*Dm+m*M+n*N+f*F);
    const A1=119.75+131.849*T,A3=313.45+481266.484*T;
    l+=3958*sin(A1)+1962*sin(L-F)+318*sin(53.09+479264.29*T);
    b+=-2235*sin(L)+382*sin(A3)+175*sin(A1-F)+175*sin(A1+F)+127*sin(L-N)-115*sin(L+N);
    const lon=L+l/1e6-.00478*sin(125.04-1934.136*T);
    return {...equatorial(lon,b/1e6,obliquity(T)),km:385000.56+r/1000,l:mod(lon)};
  }
  // Planètes : éléments moyens du JPL (Standish), valables de 1800 à 2050.
  const PLANETS={
    Vénus:[.72333566,.00000390,.00677672,-.00004107,3.39467605,-.0007889,181.9790995,58517.81538729,131.60246718,.00268329,76.67984255,-.27769418],
    Mars:[1.52371034,.00001847,.0933941,.00007882,1.84969142,-.00813131,-4.55343205,19140.30268499,-23.94362959,.44441088,49.55953891,-.29257343],
    Jupiter:[5.202887,-.00011607,.04838624,-.00013253,1.30439695,-.00183714,34.39644051,3034.74612775,14.72847983,.21252668,100.47390909,.20469106],
    Saturne:[9.53667594,-.0012506,.05386179,-.00050991,2.48599187,.00193609,49.95424423,1222.49362201,92.59887831,-.41897216,113.66242448,-.28867794],
    Terre:[1.00000261,.00000562,.01671123,-.00004392,-.00001531,-.01294668,100.46457166,35999.37244981,102.93768193,.32327364,0,0]};
  function helio(name,T){
    const e=PLANETS[name],[a,ec,i,L,w,N]=[0,2,4,6,8,10].map(k=>e[k]+e[k+1]*T);
    const M=turn(0,L-w);let E=M+ec*D*sin(M);
    for(let k=0;k<8;k++)E+=(M-(E-ec*D*sin(E)))/(1-ec*cos(E));
    const x=a*(cos(E)-ec),y=a*Math.sqrt(1-ec*ec)*sin(E),o=w-N;
    return [(cos(o)*cos(N)-sin(o)*sin(N)*cos(i))*x+(-sin(o)*cos(N)-cos(o)*sin(N)*cos(i))*y,
      (cos(o)*sin(N)+sin(o)*cos(N)*cos(i))*x+(-sin(o)*sin(N)+cos(o)*cos(N)*cos(i))*y,(sin(o)*sin(i))*x+(cos(o)*sin(i))*y];
  }
  function planetEq(name,ms){
    const T=century(ms),t=helio('Terre',T);let v,delay=0;
    for(let k=0;k<2;k++){const p=helio(name,T-delay/36525);v=p.map((x,i)=>x-t[i]);delay=Math.hypot(...v)*.0057755183}
    return precess(Math.atan2(v[1]*cos(23.43928)-v[2]*sin(23.43928),v[0])*D,Math.asin((v[1]*sin(23.43928)+v[2]*cos(23.43928))/Math.hypot(...v))*D,T);
  }
  function precess(ra,dec,T){
    const z1=(2306.2181*T+.30188*T*T)/3600,z2=(2306.2181*T+1.09468*T*T)/3600,th=(2004.3109*T-.42665*T*T)/3600;
    const A=cos(dec)*sin(ra+z1),B=cos(th)*cos(dec)*cos(ra+z1)-sin(th)*sin(dec),C=sin(th)*cos(dec)*cos(ra+z1)+cos(th)*sin(dec);
    return {ra:mod(Math.atan2(A,B)*D+z2),dec:Math.asin(clamp(C,-1,1))*D};
  }
  // Étoiles faciles à repérer : ascension droite et déclinaison J2000, éclat.
  const STARS=[['Sirius',101.2872,-16.7161,-1.46],['Canopus',95.988,-52.6957,-.74],['Arcturus',213.9153,19.1824,-.05],['Véga',279.2347,38.7837,.03],['Capella',79.1723,45.998,.08],['Rigel',78.6345,-8.2016,.13],['Procyon',114.8255,5.225,.34],['Bételgeuse',88.7929,7.4071,.5],['Achernar',24.4286,-57.2368,.46],['Hadar',210.9559,-60.373,.61],['Altaïr',297.6958,8.8683,.76],['Aldébaran',68.9802,16.5093,.86],['Antarès',247.3519,-26.432,.96],['Spica',201.2983,-11.1613,.97],['Pollux',116.329,28.0262,1.14],['Fomalhaut',344.4127,-29.6222,1.16],['Deneb',310.358,45.2803,1.25],['Régulus',152.093,11.9672,1.35],['Castor',113.6494,31.8883,1.58],['Polaire',37.9546,89.2641,1.98]];
  function horizontal(eq,p,ms){
    const H=sidereal(ms,p.lon)-eq.ra,alt=Math.asin(clamp(sin(p.lat)*sin(eq.dec)+cos(p.lat)*cos(eq.dec)*cos(H),-1,1))*D;
    return {az:mod(Math.atan2(-cos(eq.dec)*sin(H),sin(eq.dec)*cos(p.lat)-cos(eq.dec)*sin(p.lat)*cos(H))*D),alt};
  }
  const refraction=alt=>alt<-1.5?0:1.02/tan(alt+10.3/(alt+5.11))/60;
  const seen=h=>({az:h.az,alt:h.alt+refraction(h.alt)});
  const sun=(p,ms)=>seen(horizontal(sunEq(ms),p,ms));
  function moon(p,ms){
    const eq=moonEq(ms),h=horizontal(eq,p,ms),s=sunEq(ms);
    h.alt-=Math.asin(6378.14/eq.km*cos(h.alt))*D;
    const elong=Math.acos(clamp(sin(s.dec)*sin(eq.dec)+cos(s.dec)*cos(eq.dec)*cos(s.ra-eq.ra),-1,1))*D;
    return {...seen(h),lit:(1-cos(elong))/2,waxing:mod(eq.l-s.l)<180};
  }
  const star=(name,p,ms)=>{const s=STARS.find(x=>x[0]===name);return seen(horizontal(precess(s[1],s[2],century(ms)),p,ms))};
  const planet=(name,p,ms)=>seen(horizontal(planetEq(name,ms),p,ms));
  // Ce qui se voit maintenant à l'œil nu, soleil couché. Le plus proche de la direction en premier.
  function nightSky(p,ms,az){
    if(sun(p,ms).alt>-7)return [];
    const all=[...['Vénus','Jupiter','Mars','Saturne'].map(n=>({name:n,kind:'planète',mag:n==='Vénus'?-4:n==='Jupiter'?-2.2:.8,...planet(n,p,ms)})),
      ...STARS.map(([n,,,mag])=>({name:n,kind:'étoile',mag,...star(n,p,ms)}))];
    return all.filter(x=>x.alt>8&&x.alt<72).map(x=>({...x,off:turn(az,x.az)})).sort((a,b)=>Math.abs(a.off)-Math.abs(b.off));
  }

  /* ---- Le soleil comme repère ---- */
  function root(f,a,b){let fa=f(a);for(let i=0;i<40&&b-a>200;i++){const m=(a+b)/2,fm=f(m);if((fa<0)===(fm<0)){a=m;fa=fm}else b=m}return Math.round((a+b)/2)}
  // Moments de la journée où le soleil est exactement devant, derrière, à gauche ou à droite quand on fait face à la Kaaba.
  const SIDES=[['devant',0],['droite',90],['derriere',180],['gauche',-90]];
  function sunMoments(p,from,to){
    const q=qibla(p).az,step=240000,out=[];
    let prev=null;
    for(let t=from;t<=to;t+=step){
      const s=sun(p,t);
      if(prev)for(const [side,add] of SIDES){
        const f=x=>turn(q+add,sun(p,x).az),a=turn(q+add,prev.az),b=turn(q+add,s.az);
        if((a<0)!==(b<0)&&Math.abs(a)<90&&Math.abs(b)<90){
          const at=root(f,t-step,t),alt=sun(p,at).alt;
          if(alt>4)out.push({side,at,alt,shadow:1/tan(clamp(alt,1,89.9)),short:alt>78});
        }
      }
      prev=s;
    }
    return out;
  }
  function sunHours(p,from,to){
    let rise=null,set=null,noon=from,top=-90,prev=null;
    for(let t=from;t<=to;t+=300000){
      const a=sun(p,t).alt+.27;
      if(a>top){top=a;noon=t}
      if(prev!==null&&(prev<0)!==(a<0)){const at=root(x=>sun(p,x).alt+.27,t-300000,t);if(prev<0)rise=at;else set=at}
      prev=a;
    }
    return {rise,set,noon,top};
  }
  // Soleil à la verticale d'un point : il culmine le plus haut deux fois par an.
  function overhead(p,year){
    let list=[];
    const noon=Date.UTC(year,0,1,12)-p.lon*240000;
    for(let d=0;d<366;d++){
      let a=noon+d*86400000-1500000,b=a+3000000;
      const alt=t=>horizontal(sunEq(t),p,t).alt;
      for(let i=0;i<34;i++){const x=a+(b-a)*.382,y=a+(b-a)*.618;if(alt(x)<alt(y))a=x;else b=y}
      list.push({at:Math.round((a+b)/2),alt:alt((a+b)/2)});
    }
    return list.filter((x,i)=>i&&i<list.length-1&&x.alt>89&&x.alt>=list[i-1].alt&&x.alt>list[i+1].alt);
  }
  const rasdCache={};
  function rasdYear(year){
    return rasdCache[year]||=[...overhead(KAABA,year).map(x=>({at:x.at,mode:'soleil'})),
      ...overhead({lat:-KAABA.lat,lon:KAABA.lon-180},year).map(x=>({at:x.at,mode:'oppose'}))].sort((a,b)=>a.at-b.at);
  }
  // Prochains jours où toutes les ombres du monde sont dans l'axe de la Kaaba.
  function rasd(p,ms,count=2){
    const y=new Date(ms).getUTCFullYear();
    return [...rasdYear(y),...rasdYear(y+1)].filter(x=>x.at>ms-600000).map(x=>({...x,alt:sun(p,x.at).alt})).filter(x=>x.alt>4).slice(0,count);
  }

  /* ---- L'appareil dans l'espace ---- */
  // Quaternion appareil vers monde (x est, y nord, z ciel), comme TYPE_ROTATION_VECTOR sur Android.
  const rotate=([x,y,z,w],[a,b,c])=>{
    const tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);
    return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx];
  };
  const inverse=([x,y,z,w])=>[-x,-y,-z,w];
  const unit=q=>{const n=Math.hypot(...q)||1;return q.map(x=>x/n)};
  function blend(a,b,k){
    const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1;
    return unit(a.map((x,i)=>x*(1-k)+b[i]*s*k));
  }
  // Tourne le nord du capteur : +deg quand le vrai cap est plus grand que le cap mesuré.
  const yaw=([x,y,z,w],deg)=>{const s=sin(-deg/2),c=cos(deg/2);return [c*x-s*y,c*y+s*x,c*z+s*w,c*w-s*z]};
  // Angles W3C (deviceorientation) vers quaternion : Z puis X puis Y.
  function fromEuler(alpha,beta,gamma){
    const [cx,cy,cz]=[beta,gamma,alpha].map(v=>cos(v/2)),[sx,sy,sz]=[beta,gamma,alpha].map(v=>sin(v/2));
    return [sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz+sx*sy*cz,cx*cy*cz-sx*sy*sz];
  }
  // Haut et droite de l'écran, exprimés dans le repère de l'appareil, selon la rotation de l'affichage.
  const screenUp=a=>[[0,1,0],[1,0,0],[0,-1,0],[-1,0,0]][mod(Math.round(a/90),4)];
  const screenRight=a=>[[1,0,0],[0,-1,0],[-1,0,0],[0,1,0]][mod(Math.round(a/90),4)];
  function pose(q,angle=0){
    const up=rotate(q,screenUp(angle)),out=rotate(q,[0,0,-1]),face=rotate(q,[0,0,1]);
    const flat=Math.hypot(up[0],up[1]),deep=Math.hypot(out[0],out[1]);
    // À plat, c'est le haut de l'écran qui montre la direction ; debout, c'est le dos de l'appareil.
    const v=flat>=deep?up:out;
    return {heading:mod(Math.atan2(v[0],v[1])*D),camera:mod(Math.atan2(out[0],out[1])*D),pitch:Math.asin(clamp(out[2],-1,1))*D,
      tilt:Math.acos(clamp(face[2],-1,1))*D,upright:flat<deep,down:face[2]<-.25};
  }
  // Position à l'écran d'une direction, en demi-largeurs et demi-hauteurs ; null derrière la caméra.
  function project(q,angle,az,alt,fovX,fovY){
    const v=rotate(inverse(q),[sin(az)*cos(alt),cos(az)*cos(alt),sin(alt)]);
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],front=-v[2];
    if(front<.05)return null;
    return {x:dot(v,screenRight(angle))/front/tan(fovX/2),y:-dot(v,screenUp(angle))/front/tan(fovY/2)};
  }

  /* ---- Précision annoncée ---- */
  // status : 0 à 3 comme Android ; estimate : incertitude donnée par le capteur ; field : champ mesuré en µT.
  function compassError({status=3,estimate=0,field=0,expected=null}){
    const base=[40,20,10,5][clamp(status|0,0,3)];
    let deg=estimate>0?(status>=3?clamp(estimate,3,8):clamp(estimate,base/2,base*1.5)):base,cause=status<2?'calibrage':'';
    if(expected&&field>0){
      const extra=Math.abs(field-expected.total);
      // Trois microteslas d'écart sont ordinaires pour un téléphone ; au-delà, un métal ou un aimant dévie l'aiguille.
      if(extra>3){const bend=Math.atan(extra/expected.horizontal)*D;deg=Math.hypot(deg,bend);if(extra>8||extra>.2*expected.total)cause='metal'}
      deg=Math.hypot(deg,expected.error);
      if(expected.horizontal<6)cause='pole';
    }
    return {deg:Math.min(deg,90),cause};
  }
  const lockError=(start,now)=>1.5+Math.max(0,now-start)/60000*.6;
  const placeError=(km,metres)=>km<=0?180:Math.atan(metres/1000/km)*D;
  const grade=deg=>deg<=5.5?'Optimale':deg<=10?'Bonne':deg<=18?'Moyenne':'Faible';
  function walk(points){
    // Direction d'une marche en ligne droite, à partir des positions GPS.
    const good=points.filter(p=>valid(p)&&p.acc>0&&p.acc<=35);
    if(good.length<2)return null;
    const a=good[0],b=good[good.length-1],g=geodesic(a,b),metres=g.km*1000;
    if(metres<12)return {metres,ready:false};
    const side=Math.max(0,...good.map(p=>{const h=geodesic(a,p);return Math.abs(sin(turn(g.az,h.az)))*h.km*1000}));
    const error=Math.atan2(Math.hypot(a.acc,b.acc)*.6+side,metres)*D;
    return {metres,az:g.az,error,ready:metres>=30&&error<=15};
  }

  /* ---- Lieux ---- */
  /* Ce que l'on compare : sans accents, sans majuscules, sans apostrophes ni tirets. « st denis » vaut « Saint-Denis », et « paris 18e » « Paris 18 ». */
  const SEULES={'ø':'o','ł':'l','ı':'i','ß':'ss','œ':'oe','æ':'ae','đ':'d','ð':'d','þ':'th','ŋ':'n','ə':'a'};
  const plain=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[øłıßœæđðþŋə]/g,c=>SEULES[c]).replace(/[’'`ʼ‘ʻ.–-]/g,' ').replace(/\s+/g,' ').trim()
    .replace(/(^| )st(e?) (?=.)/g,'$1saint$2 ').replace(/(\d)(?:er|e|eme)(?= |$)/g,'$1').replace(/(^| )0+(?=\d)/g,'$1');
  /* Des fuseaux renommés ou créés depuis 2020 : un moteur plus ancien ne les connaît que sous cet autre nom, aux mêmes heures. */
  const ANCIENS={'Europe/Kyiv':'Europe/Kiev','America/Nuuk':'America/Godthab','America/Ciudad_Juarez':'America/Denver','America/Coyhaique':'America/Punta_Arenas'};
  function zoneSure(z){
    if(typeof z!=='string'||!z||z.length>60)return '';
    for(const n of [z,ANCIENS[z]])if(typeof n==='string')try{new Intl.DateTimeFormat('fr',{timeZone:n});return n}catch{}
    return '';
  }
  function readPlaces(data){
    const out=[],zones=data.fuseaux.map(z=>ANCIENS[z]?zoneSure(z):z);
    for(const [cc,rows] of Object.entries(data.pays))for(const row of rows.split('\n')){
      const [name,lat,lon,rank,zone,alias='']=row.split('\t');
      out.push({name,cc,lat:lat/1000,lon:lon/1000,rank:+rank,zone:zones[zone],alias,key:[name,...alias?alias.split('|'):[]].map(plain).join('|')});
    }
    return out;
  }
  // La meilleure place de « q » dans les noms d'un lieu : un nom entier, un début de nom, un début de mot, ailleurs ; -1 si elle n'y est pas.
  function fit(key,q){
    let best=-1;
    for(let i=key.indexOf(q);i>=0&&best<200;i=key.indexOf(q,i+1)){
      const start=i===0||key[i-1]==='|',end=key.length===i+q.length||key[i+q.length]==='|';
      // Un nombre qui continue n'est pas le même : « paris 1 » veut dire Paris 01, avant Paris 15.
      const more=/\d$/.test(q)&&/\d/.test(key[i+q.length]||'');
      best=Math.max(best,start&&!more?end?200:100:start||key[i-1]===' '?50:0);
    }
    return best;
  }
  function searchPlaces(list,text,limit=12){
    const q=plain(text),glued=q.replace(/ /g,'');if(q.length<2)return [];
    const hit=[];
    for(const p of list){const n=fit(p.key,q);if(n>=0)hit.push([n+p.rank,p])}
    // Sans les espaces : « xian », « ndjamena », « villeneuve dascq ». Un nom entier ; ou un début de nom, quand il y a peu de réponses.
    const seen=new Set(hit.map(x=>x[1])),least=hit.length<limit?100:200;
    for(const p of list){
      const n=seen.has(p)?-1:fit(p.glued??=p.key.replace(/ /g,''),glued);
      if(n>=least)hit.push([n-20+p.rank,p]);
    }
    return hit.sort((a,b)=>b[0]-a[0]).slice(0,limit).map(x=>x[1]);
  }
  // Ce qu'on a tapé peut être un autre nom du lieu, ou un de ses quartiers : la ligne le montre, pour s'expliquer.
  const known=(p,text)=>{
    const q=plain(text),l=p.alias.split('|'),glued=t=>t.replace(/ /g,'');
    return q.length<2||plain(p.name).includes(q)||glued(plain(p.name)).startsWith(glued(q))?''
      :l.find(a=>plain(a)===q)||l.find(a=>plain(a).startsWith(q))||l.find(a=>plain(a).includes(q))||l.find(a=>glued(plain(a)).startsWith(glued(q)))||'';
  };
  // Un village, ou une ville qui a une plus grande homonyme dans le même pays : la grande ville la plus proche la situe.
  function landmark(list,p,among=[]){
    const same=o=>o!==p&&o.cc===p.cc&&plain(o.name)===plain(p.name);
    if(p.rank>=36&&!among.some(o=>same(o)&&o.rank>=p.rank))return null;
    const about=(from,least)=>{
      let best=null,far=400;
      for(const c of list){
        if(c.rank<least||c===from||c.cc!==from.cc||Math.abs(c.lat-from.lat)>3.6)continue;
        const km=Math.hypot((c.lat-from.lat)*111.2,turn(from.lon,c.lon)*111.2*cos(from.lat));
        if(km<far&&plain(c.name)!==plain(from.name)){far=km;best={name:c.name,cc:c.cc,km}}
      }
      return best;
    };
    const best=about(p,50);
    // Deux Mlomp, tous deux près de Ziguinchor : une plus petite ville les distingue, Oussouye pour l'un, Bignona pour l'autre.
    return best&&among.some(o=>same(o)&&about(o,50)?.name===best.name)&&about(p,36)||best;
  }
  // « près d'Évreux », « près du Mans », « près de Yoff », « près de Ouakam » : le petit mot s'accorde avec le nom qui suit.
  function near(c){
    const n=c.name,le=c.cc!=='US'&&/^(Le|Les) (?=\S)/.exec(n);
    if(le)return 'près '+(le[1]==='Le'?'du ':'des ')+n.slice(le[0].length);
    return 'près '+(/^([aeuàâäéèêëîïôöùûüœ]|i(?!a)|o(?!u[aeiouàâéèêëîïô])|y(?![aeiouàâéèêëîïô])|h[yé])/i.test(n)?'d’':'de ')+n;
  }
  function nearest(list,p,max=120){
    let best=null,score=Infinity;
    for(const c of list){
      if(Math.abs(c.lat-p.lat)>1.5)continue;
      const km=Math.hypot((c.lat-p.lat)*111.2,turn(p.lon,c.lon)*111.2*cos(p.lat)),s=km-c.rank/12;
      if(km<max&&s<score){score=s;best={...c,km}}
    }
    return best;
  }
  // Villes proches de la ligne entre soi et la Kaaba, réparties sur le trajet.
  function along(list,p,count=6){
    const q=qibla(p),way=sphere(p,KAABA),bins=Array(count).fill(null);
    for(const c of list){
      if(c.rank<46)continue;
      const g=sphere(p,c),off=turn(way.az,g.az);
      if(g.arc>=way.arc||g.arc<way.arc*.04||Math.abs(off)>30)continue;
      const side=Math.asin(sin(g.arc)*sin(off))*6371,k=Math.floor(g.arc/way.arc*count),s=c.rank*3-Math.abs(side)*.5;
      if(Math.abs(side)<100&&(!bins[k]||s>bins[k].s))bins[k]={...c,s,km:g.km,side};
    }
    return bins.filter(b=>b&&q.km-b.km>60);
  }
  return {KAABA,mod,turn,valid,geodesic,sphere,qibla,destination,wind,windName,magnetic,sidereal,sunEq,moonEq,sun,moon,star,planet,nightSky,sunMoments,sunHours,rasd,
    rotate,inverse,unit,blend,yaw,fromEuler,screenUp,screenRight,pose,project,compassError,lockError,placeError,grade,walk,plain,zoneSure,readPlaces,searchPlaces,known,landmark,near,nearest,along,tan,sin,cos};
})();
if(typeof module!=='undefined')module.exports=QiblaCore;
