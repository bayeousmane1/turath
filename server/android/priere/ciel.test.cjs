'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./ciel.js'),K=require('./coeur.js'),S=require('./soleil.js'),Q=require('../qibla/core.js');
const J=d=>Date.parse(d+'T00:00:00Z')/864e5,MIN=6e4,IVOIRE='#fff9ea';
const lieu=(lat,lon,zone='UTC')=>K.net({lieu:{nom:'Ici',cc:'',lat,lon,zone}});
const DAKAR=K.net({lieu:{nom:'Dakar',cc:'SN',lat:14.694,lon:-17.444,zone:'Africa/Dakar'}});
const scene=(e,j,ms,o={})=>{
 const m=K.moment(e,ms),d=K.jour(e,j);
 return C.scene({p:e.lieu,ms,midi:d.midi,prieres:K.lignes(e,j).map(({cle,nom,t})=>({cle,nom,t})),suivante:m.suivante,titre:'Le ciel',...o});
};
const lab=h=>{const f=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},[r,g,b]=[1,3,5].map(i=>f(parseInt(h.slice(i,i+2),16))),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]};
const distance=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]));

test('le Soleil est peint sur la course du jour : plus haut quand il est plus haut, sur l’eau quand il se lève ou se couche',()=>{
 for(const [lat,lon] of [[14.694,-17.444],[48.85,2.35],[-33.9,18.4],[64,-21.9],[1.35,103.8]])for(const jour of ['2027-03-20','2026-06-21','2026-12-21','2027-10-05']){
  const p={lat,lon},m=S.meridien(p,J(jour)),c=C.course(p,m),vus=[];
  for(let h=-11.9;h<12;h+=.7){
   const ms=m+h*36e5,x=c.x(ms),alt=S.hauteur(ms,p),y=c.y(x);
   assert.ok(Math.abs(x-(C.LARGE/2+h/24*C.LARGE))<.05,'une heure vaut un vingt-quatrième de la largeur');
   if(Math.abs(alt)>1)assert.ok(alt>0?y<C.EAU:y>C.EAU,`${lat} ${jour} ${h}`);
   for(const [a,b] of vus)if(Math.abs(a-alt)>1)assert.ok(a>alt?b<y+.05:b>y-.05,`${lat} ${jour} ${h} ${a} ${alt}`);
   vus.push([alt,y]);
  }
  // Le lever et le coucher touchent l'eau, à la réfraction près : moins d'un degré, donc quelques unités.
  const l=S.passage(p,m,S.HORIZON,-1),k=S.passage(p,m,S.HORIZON,1);
  for(const t of [l,k])assert.ok(Math.abs(c.y(c.x(t))-C.EAU)<4,`${lat} ${jour}`);
  assert.ok(c.x(l)<=c.lever+.3&&c.x(k)>=c.coucher-.3,`${lat} ${jour}`);
 }
});
test('en toute saison, la course passe entre le texte et la mosquée, et l’astre de la nuit reste en vue',()=>{
 for(const lat of [-54.8,-33.9,0,14.694,21.4,33.6,48.85,55.7,59.9])for(let j=J('2026-01-05');j<J('2027-01-05');j+=9){
  const p={lat,lon:0},c=C.course(p,S.meridien(p,j)),haut=c.y(C.LARGE/2);
  assert.ok(haut>=C.EAU-C.HAUT-.01&&haut<=291,`${lat} ${j} ${haut}`);   // la mosquée monte à 300
  assert.ok(c.y(0)<=402.01,`${lat} ${j}`);
  assert.ok(C.EAU-haut<=.7*(c.coucher-c.lever),'jamais une aiguille');
 }
 // L'été garde le Soleil plus haut que l'hiver.
 const midi=(lat,jour)=>{const p={lat,lon:0};return C.course(p,S.meridien(p,J(jour))).y(C.LARGE/2)};
 for(const lat of [14.694,33.6,48.85,59.9])assert.ok(midi(lat,'2026-06-21')<midi(lat,'2026-12-21')-4,String(lat));
});
test('la course dessinée ne sort jamais du cadre, même au pôle, et ne se coupe pas là où le Soleil ne se couche pas',()=>{
 for(const lat of [-89,-70,-55,0,23.4,66,71,89])for(const jour of ['2026-06-21','2026-12-21','2027-03-20']){
  const p={lat,lon:0},c=C.course(p,S.meridien(p,J(jour)));
  assert.ok(c.lever>=0&&c.coucher<=C.LARGE&&c.lever<=c.coucher,`${lat} ${jour}`);
  for(let x=0;x<=C.LARGE;x+=9)assert.ok(c.y(x)>=C.EAU-C.HAUT-.01&&c.y(x)<=C.EAU+C.HAUT+.01);
 }
 const nord=C.course({lat:71,lon:25},S.meridien({lat:71,lon:25},J('2026-06-21')));
 assert.deepEqual([nord.lever,nord.coucher],[0,C.LARGE]);
});
test('les couleurs du ciel glissent sans marche, le matin comme le soir',()=>{
 for(const soir of [0,.35,.5,1]){
  let avant=null;
  for(let a=-20;a<=60;a+=.25){
   const p=C.palette(a,soir);
   assert.equal(p.air.length,17);assert.equal(p.mer.length,11);
   for(const c of [...p.air,...p.mer,p.rive,p.mosquee,p.lueur,p.astre])assert.match(c,/^#[0-9a-f]{6}$/);
   if(avant)p.air.forEach((c,i)=>assert.ok(distance(c,avant.air[i])<.03,`${a} ${soir} ${i}`));
   avant=p;
  }
 }
 // Autour de midi et de minuit, on passe du matin au soir par degrés : aux cercles polaires, le ciel ne saute pas d'un ton à l'autre.
 for(const a of [-9,-3,2,8])for(let s=0;s<1;s+=.05)C.palette(a,s).air.forEach((c,i)=>assert.ok(distance(c,C.palette(a,s+.05).air[i])<.03));
});
test('l’heure se lit sur le ciel à toute heure du jour et de la nuit',()=>{
 for(const soir of [0,.5,1])for(let a=-20;a<=60;a+=.5){
  const p=C.palette(a,soir);
  // Le nom, l'heure et l'attente sont écrits au-dessus de la course : jamais plus bas que le zénith du dessin.
  for(let y=0;y<=C.EAU-C.HAUT-8;y+=6)assert.ok(C.contraste(IVOIRE,C.derriere(p,y))>=4.5,`${a} ${soir} ${y} ${C.contraste(IVOIRE,C.derriere(p,y)).toFixed(2)}`);
 }
 assert.ok(Math.abs(C.contraste('#ffffff','#000000')-21)<.01);
});
test('les noms ne se chevauchent pas, ne sortent pas du cadre et ne cachent pas une étoile : du sud au nord, toute l’année',()=>{
 let n=0,serre=0;
 for(const k of [1,17/14,9.4/14])for(let lat=-55;lat<=66;lat+=5.5)for(let j=J('2026-01-05');j<J('2027-01-05');j+=11){
  const e=lieu(lat,0),d=K.jour(e,j),c=C.course(e.lieu,d.midi),l=K.lignes(e,j).map(q=>{const x=c.x(q.t);return {cle:q.cle,nom:q.nom.replace('Lever du soleil','Lever'),x,y:c.y(x),r:q.cle==='lever'?4:q.cle==='maghrib'?11:8,gras:q.cle==='maghrib'}});
  const r=C.placer(l,[[[156,300,250,352],3],[[118,330,164,352],2]],k);
  assert.equal(r.length,6);
  for(const q of r){
   n++;
   assert.ok(q.boite[0]>=0&&q.boite[2]<=C.LARGE,`${lat} ${j} ${q.cle} ${q.boite.map(Math.round)}`);
   assert.ok(['start','end','middle'].includes(q.sens));
   for(const o of r)if(o!==q){
    const x=Math.min(q.boite[2],o.boite[2])-Math.max(q.boite[0],o.boite[0]),y=Math.min(q.boite[3],o.boite[3])-Math.max(q.boite[1],o.boite[1]);
    assert.ok(x<=0||y<=1.5,`${lat} j${j} ×${k.toFixed(2)} : ${q.cle} sur ${o.cle}`);
    if(q.boite[0]<o.x&&o.x<q.boite[2]&&q.boite[1]<o.y&&o.y<q.boite[3])serre++;
   }
  }
 }
 assert.ok(n>9000);
 assert.ok(serre<n*.002,serre+' étoiles sous un nom, sur '+n);
});
test('la Lune : la vraie, à sa place, éclairée du côté du Soleil',()=>{
 // Pleine lune du 23 décembre 2026 : au milieu de la nuit, elle est haute, ronde, au milieu du dessin de la nuit.
 const e=DAKAR,j=J('2026-12-23'),d=K.jour(e,j),c=C.course(e.lieu,d.midi),minuit=d.midi+S.JOUR/2;
 const pleine=C.lune(e.lieu,minuit,c,c.x(minuit));
 assert.ok(pleine.part>.99&&pleine.alt>60,JSON.stringify(pleine));
 assert.ok(Math.abs(pleine.x-C.LARGE/2)<25);
 // Trois jours après la nouvelle lune du 7 février 2027 : un fin croissant le soir, à l'ouest, sa lumière tournée vers le Soleil couché.
 const j2=J('2027-02-09'),d2=K.jour(e,j2),c2=C.course(e.lieu,d2.midi),soir=d2.t.maghrib+20*MIN,xs=c2.x(soir),fin=C.lune(e.lieu,soir,c2,xs);
 assert.ok(fin.part>.02&&fin.part<.15&&fin.alt>5,JSON.stringify(fin));
 assert.ok(fin.x>C.LARGE/2&&fin.y<C.EAU);
 assert.ok(fin.vers>30&&fin.vers<150,'éclairée par en dessous : '+fin.vers);
 // Au dernier quartier, le matin, c'est l'autre côté.
 const j3=J('2026-12-30'),d3=K.jour(e,j3),c3=C.course(e.lieu,d3.midi),aube=d3.t.fajr,vieux=C.lune(e.lieu,aube,c3,c3.x(aube));
 assert.ok(vieux.part>.35&&vieux.part<.75&&vieux.vers>90&&vieux.vers<180,JSON.stringify(vieux));
});
const balises=s=>{   // un SVG bien formé : chaque balise ouverte se ferme, dans l'ordre
 const pile=[];
 for(const m of s.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)){if(m[1])assert.equal(pile.pop(),m[2]);else if(!m[4])pile.push(m[2])}
 assert.deepEqual(pile,[]);
 assert.equal(s.replace(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g,'').includes('<'),false);
};
const sain=(s,max)=>{
 balises(s);
 assert.doesNotMatch(s,/NaN|undefined|Infinity|null|\sstyle=|<script|<style|on[a-z]+=/);
 assert.ok(s.length<max,s.length+' signes');
 const ids=[...s.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const m of s.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g))assert.ok(ids.includes(m[1]||m[2]),'manque '+(m[1]||m[2]));
 return ids;
};
test('le dessin est un SVG propre, à toute heure, partout, même là où le Soleil ne se lève pas',()=>{
 const vus=new Set;
 for(const [lat,lon] of [[14.694,-17.444],[48.85,2.35],[-33.9,18.4],[69.65,18.96],[-78,166],[0,0]])for(const jour of ['2026-06-21','2026-12-26','2027-03-20'])for(let h=0;h<24;h+=3){
  const e=lieu(lat,lon),ms=J(jour)*864e5+h*36e5;
  for(const id of sain(scene(e,K.moment(e,ms).j,ms),62e3)){assert.ok(!vus.has(id),'deux dessins, un même identifiant : '+id);vus.add(id)}
 }
});
test('la prochaine prière est mise en avant, et les lumières y mènent',()=>{
 const j=J('2026-12-26'),ms=Date.UTC(2026,11,26,17,37),s=scene(DAKAR,j,ms,{id:'z'});
 assert.equal((s.match(/class="pr-halo"/g)||[]).length,1);
 assert.match(s,/<text class="pr-c-nom pr-c-fort"[^>]*>Maghrib<\/text>/);
 for(const nom of ['Fajr','Lever du soleil','Dhuhr','Asr','Isha'])assert.match(s,new RegExp(`<text class="pr-c-nom"[^>]*>${nom}</text>`));
 assert.match(s,/^<svg class="pr-scene"[^>]* role="img" aria-label="Le ciel"/);
 // Un jour choisi, sans prochaine prière ; puis les mêmes étoiles sans leurs noms, pour le mur de la mosquée.
 assert.doesNotMatch(scene(DAKAR,j,ms,{suivante:null}),/pr-halo|pr-c-fort/);
 const muet=scene(DAKAR,j,ms,{noms:false,titre:''});
 assert.doesNotMatch(muet,/<text/);assert.match(muet,/aria-hidden="true"/);
 // Un nom venu d'ailleurs reste du texte.
 assert.match(scene(DAKAR,j,ms,{titre:'<img onerror="x">'}),/aria-label="&lt;img onerror=&quot;x&quot;&gt;"/);
});
test('les étoiles du ciel laissent la place du texte, et rien ne bouge d’une minute à l’autre',()=>{
 const j=J('2026-12-26'),a=scene(DAKAR,j,Date.UTC(2026,11,26,23,0),{id:'a'}),b=scene(DAKAR,j,Date.UTC(2026,11,26,23,1),{id:'a'});
 const etoiles=s=>[...s.matchAll(/class="pr-scint-\d" d="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(etoiles(a).length,4);assert.deepEqual(etoiles(a),etoiles(b));
 for(const d of etoiles(a))for(const m of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h/g))assert.ok(!(+m[1]>43&&+m[1]<350&&+m[2]<235),m[0]);
 assert.equal(C.nocturne(DAKAR.lieu,Date.UTC(2026,11,26,23,0)),true);
 assert.equal(C.nocturne(DAKAR.lieu,Date.UTC(2026,11,26,18,55)),false);
});
test('la lumière qui déborde sur la page suit le Soleil',()=>{
 const d=K.jour(DAKAR,J('2026-12-26')),f=ms=>C.lueur(DAKAR.lieu,ms,d.midi);
 assert.ok(f(d.t.lever).x<.35&&f(d.t.maghrib).x>.65&&Math.abs(f(d.midi).x-.5)<.01);
 assert.equal(f(d.midi+S.JOUR/2).f,0);
 assert.ok(f(d.t.maghrib-60*MIN).f>f(d.midi).f);
 assert.match(f(d.midi).c,/^#[0-9a-f]{6}$/);
});
test('les petits dessins : une étoile par prière, la fenêtre d’une ville, la nuit, les vignettes',()=>{
 for(const c of K.INSTANTS)sain(C.astre(c),3e3);
 const d=K.jour(DAKAR,J('2026-12-26')),n=K.nuit(DAKAR,J('2026-12-26'));
 for(const ms of [d.midi,d.t.maghrib,d.t.isha+36e5])for(const arbre of [true,false])sain(C.vitre(DAKAR.lieu,ms,d.midi,arbre),20e3);
 for(const ms of [null,n.debut+36e5,n.fin+1])sain(C.nuit(n,ms,['Maghrib','<Fajr>']),8e3);
 for(const v of ['mois','ramadan','image'])sain(C.vignette(v),16e3);
 sain(C.silhouette(),12e3);
});
test('le ciel se peint en un clin d’œil',()=>{
 const j=J('2026-12-26'),t=process.hrtime.bigint();
 for(let i=0;i<100;i++)scene(DAKAR,j,Date.UTC(2026,11,26,5,i));
 const ms=Number(process.hrtime.bigint()-t)/1e8;
 assert.ok(ms<25,ms+' ms par dessin');
});
test('la pirogue s’écarte des prières et de leurs noms',()=>{
 let pire=0,bouge=0;
 for(const lat of [-54.8,-33.9,-10,1.35,14.694,21.4,33.6,40.7,48.85,55.7,59.9,64.1])for(let k=0;k<12;k++){
  const e=lieu(lat,0),j=J('2027-01-10')+k*30,d=K.jour(e,j);
  for(const ms of [d.midi,d.t.maghrib-40*MIN,d.t.isha+60*MIN]){
   const s=scene(e,j,ms),[x,y,t]=s.match(/class="pr-pirogue" transform="translate\((\d+) (\d+)\) scale\(([\d.]+)\)"/).slice(1).map(Number);
   if(x!==46)bouge++;
   for(const q of [...s.matchAll(/<text [^>]*x="([-\d.]+)" y="([-\d.]+)" text-anchor="(\w+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)</g)]){
    const l=q[5].length*+q[4]*.5,g={start:+q[1],middle:+q[1]-l/2,end:+q[1]-l}[q[3]],h=+q[2];
    pire=Math.max(pire,Math.min(x+27*t,g+l)-Math.max(x-25*t,g)>0&&Math.min(y+7*t,h+2)-Math.max(y-12*t,h-+q[4]*.7)>0?1:0);
   }
  }
 }
 assert.equal(pire,0);assert.ok(bouge>0,'elle ne se déplace que s’il le faut');
 assert.match(scene(DAKAR,J('2026-12-26'),Date.UTC(2026,11,26,17,37)),/class="pr-pirogue" transform="translate\(46 365\)/);
});
test('aucun nom ne monte dans la zone du texte, même celui du midi au zénith',()=>{
 for(const lat of [-33.9,1.35,14.694,33.6,48.85,59.9])for(let k=0;k<12;k++){
  const e=lieu(lat,0),j=J('2027-01-20')+k*30,d=K.jour(e,j);
  for(const ms of [d.t.lever-30*MIN,d.t.dhuhr-70*MIN,d.t.dhuhr-9*MIN,d.t.asr-20*MIN,d.t.maghrib+10*MIN])
   for(const q of scene(e,j,ms,{texte:224}).matchAll(/<text [^>]*y="([-\d.]+)"[^>]*font-size="([\d.]+)"/g))assert.ok(+q[1]-+q[2]*.74>=223,`${lat} ${k} ${q[1]}`);
 }
});
test('une image à garder ne marque pas l’instant, et la Lune ne s’y pose jamais sur une prière',()=>{
 const instant=/r="5" fill="#ffdf9a"/,disque=/<circle r="[\d.]+" fill="#c9d6e8"/,vus={otee:0,gardee:0};
 for(let j=J('2026-12-01');j<J('2027-02-01');j++)for(const e of [DAKAR,lieu(48.85,2.35)]){
  const d=K.jour(e,j),c=C.course(e.lieu,d.midi);
  for(const ms of [d.t.fajr+15*MIN,d.t.maghrib+25*MIN,d.t.isha+30*MIN]){
   const m=C.lune(e.lieu,ms,c,c.x(ms)),ecran=scene(e,j,ms),image=scene(e,j,ms,{pose:true});
   assert.match(ecran,instant);assert.doesNotMatch(image,instant);
   const sur=K.lignes(e,j).some(q=>Math.hypot(c.x(q.t)-m.x,c.y(c.x(q.t))-m.y)<m.r+14);
   if(!disque.test(ecran))assert.doesNotMatch(image,disque);
   else if(sur){assert.doesNotMatch(image,disque);vus.otee++}
   else{assert.match(image,disque);vus.gardee++}
  }
 }
 assert.ok(vus.otee>5&&vus.gardee>40,JSON.stringify(vus));
});
test('un fond sans course ne montre ni course ni Lune, et garde son ciel',()=>{
 const d=K.jour(DAKAR,J('2026-12-26')),nu=ms=>C.scene({p:DAKAR.lieu,ms,midi:d.midi,suivante:null,cours:false}),avec=ms=>C.scene({p:DAKAR.lieu,ms,midi:d.midi,suivante:null});
 for(const ms of [d.midi,d.t.maghrib-30*MIN,d.t.isha+75*MIN]){
  const a=nu(ms),b=avec(ms);
  sain(a,60e3);assert.ok(!a.includes('stroke-dasharray')&&b.includes('stroke-dasharray'));assert.ok(a.length<b.length);
  assert.equal((a.match(/<text/g)||[]).length,0);
 }
});
