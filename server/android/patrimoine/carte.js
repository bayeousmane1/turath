/* L'atlas : une vraie carte, hors connexion, avec les côtes déjà fournies pour la Qibla.
   Projection simple centrée sur le Sahel ; les épingles sont des boutons, lisibles au clavier et à la voix. */
const PatrimoineCarte=(()=>{
  'use strict';
  const K=Math.cos(25*Math.PI/180),X=lng=>lng*K,Y=lat=>-lat,borne=(v,a,b)=>Math.min(b,Math.max(a,v));
  /* ouest, sud, est, nord */
  const VUES={tout:[-19,-6,62,41],senegal:[-17.9,12.3,-11.4,16.9],afrique:[-18.6,2.5,14,24],maghreb:[-13,26,14,37.6],orient:[29,19.5,62.5,39.5]};
  const calme=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let attente=null;
  function lire(){
    return attente||=fetch('qibla/monde.json').then(r=>{if(!r.ok)throw Error('carte absente');return r.json()}).then(d=>{
      const terre=new Path2D,trait=new Path2D;
      const trace=(p,plat,fermer)=>{let x=0,y=0;for(let i=0;i<plat.length;i+=2){x+=plat[i];y+=plat[i+1];if(i)p.lineTo(X(x/100),Y(y/100));else p.moveTo(X(x/100),Y(y/100))}if(fermer)p.closePath()};
      for(const poly of d.terres)for(const anneau of poly)trace(terre,anneau,true);
      for(const b of d.frontieres)trace(trait,b,false);
      return {terre,trait};
    }).catch(err=>{attente=null;throw err});
  }
  function monter(boite,{lieux,numeros=null,traits=[],vue='tout',choisir=()=>{},libre=true}){
    const toile=document.createElement('canvas'),zone=document.createElement('div'),zoom=document.createElement('div');
    toile.setAttribute('aria-hidden','true');zone.className='pt-epingles';zoom.className='pt-zoom';
    zoom.innerHTML=`<button type="button" aria-label="Agrandir la carte">${icon('plus',20)}</button><button type="button" aria-label="Réduire la carte">${icon('moins',20)}</button>`;
    boite.replaceChildren(toile,zone,zoom);boite.classList.toggle('pt-libre',libre);
    const c=toile.getContext('2d'),par=new Map,style=getComputedStyle(boite),teinte=n=>style.getPropertyValue('--pt-'+n).trim();
    let l=0,h=0,d=1,cx=X(-5),cy=Y(16),z=10,monde=null,choisi='',lignes=traits,trame=0,vol=null;
    for(const x of lieux){
      const b=document.createElement('button');b.type='button';b.className='pt-epingle';b.dataset.lieu=x.id;b.setAttribute('aria-pressed','false');
      const n=numeros?.get(x.id);
      b.innerHTML=`<i>${n?e(n):''}</i><span>${e(x.court||x.nom)}</span>`;b.setAttribute('aria-label',`${x.nom}, ${x.pays}`);
      b.addEventListener('click',()=>choisir(x.id));zone.append(b);
      par.set(x.id,{...x,x:X(x.lng),y:Y(x.lat),b,large:0});
    }
    const ecranDe=p=>[(p.x-cx)*z+l/2,(p.y-cy)*z+h/2];
    const bornes=()=>[Math.max(2.5,Math.min(l/(84*K),h/50)),900];
    function limiter(){const [a,b]=bornes();z=borne(z,a,b);cx=borne(cx,X(-24),X(66));cy=borne(cy,Y(44),Y(-12))}
    function cadre(v){
      let o,s,x,n;
      if(Array.isArray(v)){
        const ps=v.map(i=>par.get(i)).filter(Boolean);
        o=Math.min(...ps.map(p=>p.lng));x=Math.max(...ps.map(p=>p.lng));s=Math.min(...ps.map(p=>p.lat));n=Math.max(...ps.map(p=>p.lat));
        // Un lieu seul garde un peu de pays autour de lui.
        const m=ps.length===1?5.5:Math.max(.05,(.32-(x-o))/2,(.24-(n-s))/2);
        o-=m;x+=m;s-=m;n+=m;
      }else [o,s,x,n]=VUES[v]||VUES.tout;
      // Un trajet laisse libre la colonne des boutons + et −.
      const bord=Math.min(46,l*.11),marge=Array.isArray(v)?34:0,ech=Math.min((l-marge-2*bord)/(X(x)-X(o)),(h-2*bord)/(n-s));
      return {cx:(X(o)+X(x))/2+marge/2/ech,cy:(Y(s)+Y(n))/2,z:ech};
    }
    function aller(v,anime=true){
      vue=v;if(!l||!h)return;
      const but=cadre(v),[a,b]=bornes();but.z=borne(but.z,a,b);
      if(!anime||calme()){({cx,cy,z}=but);limiter();demander();return}
      vol={de:{cx,cy,z:Math.log(z)},vers:{...but,z:Math.log(but.z)},t0:performance.now(),duree:borne(420+90*Math.abs(Math.log(but.z/z)),420,900)};demander();
    }
    /* Un arc doux entre deux lieux, avec sa pointe. */
    function arc(a,b,plein){
      const [x1,y1]=ecranDe(a),[x2,y2]=ecranDe(b),dx=x2-x1,dy=y2-y1,long=Math.hypot(dx,dy);if(long<16)return;
      // Toujours du même côté du trajet : l'aller et le retour ne se recouvrent pas.
      const mx=(x1+x2)/2+dy*.16,my=(y1+y2)/2-dx*.16,u=1-13/long,q=(p,i,j,k)=>(1-p)*(1-p)*i+2*p*(1-p)*j+p*p*k;
      const ex=q(u,x1,mx,x2),ey=q(u,y1,my,y2),ang=Math.atan2(ey-q(u-.05,y1,my,y2),ex-q(u-.05,x1,mx,x2));
      c.lineCap='round';c.setLineDash([]);c.strokeStyle=teinte('halo');c.lineWidth=5.5;c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo(mx,my,x2,y2);c.stroke();
      c.strokeStyle=c.fillStyle=teinte('route');c.lineWidth=2.4;c.setLineDash(plein?[]:[7,6]);c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo(mx,my,x2,y2);c.stroke();c.setLineDash([]);
      c.beginPath();c.moveTo(ex+Math.cos(ang)*6,ey+Math.sin(ang)*6);c.lineTo(ex+Math.cos(ang+2.5)*9,ey+Math.sin(ang+2.5)*9);c.lineTo(ex+Math.cos(ang-2.5)*9,ey+Math.sin(ang-2.5)*9);c.closePath();c.fill();
    }
    function dessiner(t){
      trame=0;if(!boite.isConnected||!l)return;
      if(vol){
        const u=borne((t-vol.t0)/vol.duree,0,1),p=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
        cx=vol.de.cx+(vol.vers.cx-vol.de.cx)*p;cy=vol.de.cy+(vol.vers.cy-vol.de.cy)*p;z=Math.exp(vol.de.z+(vol.vers.z-vol.de.z)*p);
        if(u>=1)vol=null;
      }
      c.setTransform(d,0,0,d,0,0);c.fillStyle=teinte('mer');c.fillRect(0,0,l,h);
      c.save();c.translate(l/2,h/2);c.scale(z,z);c.translate(-cx,-cy);
      c.strokeStyle=teinte('grille');c.lineWidth=1/z;c.beginPath();
      const pas=z>90?1:z>28?5:10;
      for(let g=-60;g<=100;g+=pas){c.moveTo(X(g),Y(60));c.lineTo(X(g),Y(-40))}
      for(let g=-40;g<=60;g+=pas){c.moveTo(X(-60),Y(g));c.lineTo(X(100),Y(g))}c.stroke();
      if(monde){
        c.lineJoin='round';c.strokeStyle=teinte('ecume');c.lineWidth=7/z;c.stroke(monde.terre);
        c.fillStyle=teinte('terre');c.fill(monde.terre,'evenodd');
        c.setLineDash([4/z,4/z]);c.strokeStyle=teinte('frontiere');c.lineWidth=1/z;c.stroke(monde.trait);c.setLineDash([]);
        c.strokeStyle=teinte('cote');c.lineWidth=1.3/z;c.stroke(monde.terre);
      }
      c.restore();
      for(const x of lignes)for(let i=1;i<x.length;i++){const a=par.get(x[i-1]),b=par.get(x[i]);if(a&&b)arc(a,b)}
      epingler();
      if(vol)demander();
    }
    /* Les grandes villes d'abord ; une épingle qui en couvrirait une autre attend que l'on s'approche.
       Le nom cherche une place libre : à droite, à gauche, dessus, dessous. */
    function epingler(){
      const vues=[],noms=[],suite=[...par.values()].sort((a,b)=>(b.id===choisi)-(a.id===choisi)||!!numeros?.get(b.id)-!!numeros?.get(a.id)||a.rang-b.rang);
      for(const p of suite){
        const [x,y]=ecranDe(p),dehors=x<-20||y<-20||x>l+20||y>h+20;
        p.b.hidden=dehors||p.id!==choisi&&!numeros&&vues.some(v=>Math.hypot(v.x-x,v.y-y)<27);if(p.b.hidden)continue;
        p.b.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;p.large||=p.b.lastChild.offsetWidth;vues.push({p,x,y});
      }
      for(const v of vues){
        const {p,x,y}=v,w=p.large+4,cale=borne(x-w/2,4,l-4-w),places={'':[x+13,y-10],'pt-gauche':[x-13-w,y-10],'pt-haut':[cale,y-34],'pt-bas':[cale,y+14]};
        const libre=([a,b])=>a>2&&a+w<l-2&&b>2&&b+20<h-2&&!noms.some(n=>a<n[0]+n[2]&&n[0]<a+w&&b<n[1]+20&&n[1]<b+20)&&!vues.some(o=>o!==v&&o.x>a-9&&o.x<a+w+9&&o.y>b-8&&o.y<b+28);
        const place=Object.keys(places).find(k=>libre(places[k])),mot=place??(x+13+w>l-2?'pt-gauche':'');
        for(const k of ['pt-gauche','pt-haut','pt-bas'])p.b.classList.toggle(k,k===mot);
        p.b.style.setProperty('--pt-dx',(cale-x+w/2).toFixed(1)+'px');
        const muet=place===undefined&&p.id!==choisi;p.b.classList.toggle('pt-muet',muet);
        if(!muet)noms.push([...places[mot],w]);
      }
      boite.classList.toggle('pt-vol',!!vol);
    }
    function demander(){if(!trame)trame=requestAnimationFrame(dessiner)}
    function mesurer(){
      const L=boite.clientWidth,H=boite.clientHeight,premier=!l;if(!L||!H||L===l&&H===h)return;
      l=L;h=H;d=Math.min(2,devicePixelRatio||1);toile.width=Math.round(l*d);toile.height=Math.round(h*d);
      if(premier||!vol)aller(vue,false);
    }
    const doigts=new Map,ici=ev=>{const r=boite.getBoundingClientRect(),k=boite.clientWidth/r.width;return {x:(ev.clientX-r.left)*k,y:(ev.clientY-r.top)*k}};
    const grossir=(f,x=l/2,y=h/2)=>{vol=null;const [a,b]=bornes(),n=borne(z*f,a,b),gx=cx+(x-l/2)/z,gy=cy+(y-h/2)/z;z=n;cx=gx-(x-l/2)/z;cy=gy-(y-h/2)/z;limiter();demander()};
    toile.addEventListener('pointerdown',ev=>{doigts.set(ev.pointerId,ici(ev));toile.setPointerCapture(ev.pointerId);vol=null});
    toile.addEventListener('pointermove',ev=>{
      const avant=doigts.get(ev.pointerId);if(!avant)return;
      const p=ici(ev),autre=[...doigts].find(([i])=>i!==ev.pointerId)?.[1];
      if(autre){
        const f=Math.hypot(p.x-autre.x,p.y-autre.y)/Math.max(8,Math.hypot(avant.x-autre.x,avant.y-autre.y));
        cx-=(p.x-avant.x)/2/z;cy-=(p.y-avant.y)/2/z;grossir(f,(p.x+autre.x)/2,(p.y+autre.y)/2);
      }else{cx-=(p.x-avant.x)/z;cy-=(p.y-avant.y)/z;limiter();demander()}
      doigts.set(ev.pointerId,p);
    });
    for(const n of ['pointerup','pointercancel'])toile.addEventListener(n,ev=>doigts.delete(ev.pointerId));
    toile.addEventListener('dblclick',ev=>{const p=ici(ev);grossir(2,p.x,p.y)});
    if(libre)boite.addEventListener('wheel',ev=>{ev.preventDefault();const p=ici(ev);grossir(Math.exp(-ev.deltaY*.0016),p.x,p.y)},{passive:false});
    zoom.firstChild.addEventListener('click',()=>grossir(1.7));zoom.lastChild.addEventListener('click',()=>grossir(1/1.7));
    const oeil=new ResizeObserver(()=>{if(!boite.isConnected){oeil.disconnect();return}mesurer()});oeil.observe(boite);
    mesurer();
    lire().then(m=>{monde=m;boite.dataset.pret='1';demander()}).catch(()=>{boite.dataset.pret='0';boite.classList.add('pt-sans-carte')});
    return {
      aller,
      tracer(t){lignes=t;demander()},
      montrer(id){choisi=id;for(const p of par.values())p.b.setAttribute('aria-pressed',String(p.id===id));demander()},
      suivre(id){const p=par.get(id);if(!p||!l)return;const [x,y]=ecranDe(p);if(x<60||y<50||x>l-60||y>h-50||z<20)aller([id]);else demander()}
    };
  }
  return {monter,VUES};
})();
