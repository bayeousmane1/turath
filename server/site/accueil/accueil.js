/* TURÂTH, page d'accueil. Rien ici n'est indispensable : sans ce fichier, tout se lit et tous les liens marchent. */
(function(){
'use strict';
var racine=document.documentElement,un=function(s,d){return(d||document).querySelector(s)},tous=function(s,d){return[].slice.call((d||document).querySelectorAll(s))},
calme=matchMedia('(prefers-reduced-motion: reduce)'),annonce=un('.annonce'),
app=new URL('app/#installer',location.href).href,ici=new URL('./',location.href).href;

/* ── Copier l'adresse de l'application, partager celle de la page. */
function copier(texte){
 if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(texte).catch(function(){return ancien(texte)});
 return ancien(texte);
}
function ancien(texte){ // les navigateurs intégrés refusent parfois le presse-papiers moderne
 return new Promise(function(oui,non){
  var z=document.createElement('textarea');z.value=texte;z.readOnly=true;z.className='saut';document.body.appendChild(z);z.select();z.setSelectionRange(0,texte.length);
  var bien=false;try{bien=document.execCommand('copy')}catch(e){}
  z.remove();bien?oui():non();
 });
}
function dire(bouton,texte){
 var avant=bouton.dataset.avant||(bouton.dataset.avant=bouton.textContent);
 bouton.textContent=annonce.textContent=texte;clearTimeout(bouton.minuterie);
 bouton.minuterie=setTimeout(function(){bouton.textContent=avant;annonce.textContent=''},3200);
}
tous('[data-copier]').forEach(function(b){
 b.hidden=false;
 b.addEventListener('click',function(){
  copier(app).then(function(){dire(b,'Copiée. Ouvre '+(b.dataset.copier||'Safari')+'.')},function(){dire(b,'Recopie-la : '+app.replace(/^https?:\/\/|#.*$/g,''))});
 });
});
tous('[data-partager]').forEach(function(b){
 b.hidden=false;
 if(!navigator.share)b.textContent='Copier le lien';
 b.addEventListener('click',function(){
  if(navigator.share)navigator.share({title:'TURÂTH',text:'TURÂTH : le Coran expliqué, les heures de prière, le Khatm du dahira. Gratuit, sans App Store.',url:ici}).catch(function(){});
  else copier(ici).then(function(){dire(b,'Lien copié')},function(){dire(b,'Le lien est écrit dessous')});
 });
});

/* ── Déjà venu ? L'application de ce navigateur demande sa nouvelle version dès maintenant : elle a une chance d'être là au moment d'ouvrir. */
if('serviceWorker'in navigator)navigator.serviceWorker.getRegistration('app/').then(function(r){return r&&r.update()}).catch(function(){});

/* ── La bande des lieux ne prend le clavier que si elle défile. */
var bande=un('.arcade');
if(bande.scrollWidth<=bande.clientWidth)bande.removeAttribute('tabindex');

/* ── La ville de ton fuseau est celle qui porte le soleil. */
try{
 var l=un('[data-fuseau="'+Intl.DateTimeFormat().resolvedOptions().timeZone+'"]');
 if(l){un('.ici').classList.remove('ici');l.classList.add('ici')}
}catch(e){}

/* ── La page suit la journée d'aujourd'hui, à Dakar, et midi dans chaque ville. Sans ce calcul, elle garde celle qui est écrite. */
/* Les heures du Soleil, à la minute, par les formules de l'almanach de l'USNO. */
function soleil(t){ // sa déclinaison, en radians, et l'avance de l'heure vraie sur l'heure moyenne, en degrés
 var r=Math.PI/180,n=(t-946728e6)/864e5,g=(357.529+.98560028*n)*r,q=280.459+.98564736*n,i=(23.439-4e-7*n)*r,l=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*r;
 return{d:Math.asin(Math.sin(i)*Math.sin(l)),e:((q-Math.atan2(Math.cos(i)*Math.sin(l),Math.cos(l))/r)%360+540)%360-180};
}
function dhuhr(jour,lon){ // le milieu du jour, plus le demi-disque du soleil
 var t=jour*864e5+432e5-lon*24e4;return Math.ceil((t-soleil(t).e*24e4+64e3)/6e4)*6e4;
}
function passage(jour,lat,lon,haut,sens){ // l'instant où il est à cette hauteur, avant (-1) ou après (1) midi ; sans hauteur, l'Asr : l'ombre a grandi d'une longueur
 var r=Math.PI/180,m=jour*864e5+432e5-lon*24e4,t=m+sens*216e5,k=5,s,h=haut==null?Math.atan(1/(1+Math.tan(Math.abs(lat*r-soleil(m).d)))):haut*r;
 while(k--){s=soleil(t);t=m-s.e*24e4+sens*24e4/r*Math.acos((Math.sin(h)-Math.sin(lat*r)*Math.sin(s.d))/Math.cos(lat*r)/Math.cos(s.d))}
 return Math.ceil(t/6e4)*6e4;
}
try{
 var jourLocal=function(zone){var p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).split('-');return Date.UTC(p[0],p[1]-1,p[2])/864e5},
 lue=function(t,zone){return new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(t)},
 dakar='Africa/Dakar',j=jourLocal(dakar),la=14.694,lo=-17.444,
 jour={fajr:passage(j,la,lo,-18,-1),dhuhr:dhuhr(j,lo),asr:passage(j,la,lo,null,1),maghrib:passage(j,la,lo,-5/6,1),isha:passage(j,la,lo,-17,1),installer:passage(j+1,la,lo,-18,-1)},
 heures=tous('.villes th').map(function(v){return lue(dhuhr(jourLocal(v.dataset.zone),+v.dataset.lon),v.dataset.zone)});
 for(var c in jour)jour[c]=lue(jour[c],dakar);
 if(heures.concat(Object.keys(jour).map(function(c){return jour[c]})).every(function(h){return/^\d\d:\d\d$/.test(h)})){
  tous('.villes td').forEach(function(x,i){x.textContent=heures[i]});
  for(c in jour){var s=document.getElementById(c),h=un('.rang time',s);s.dataset.heure=h.dateTime=h.textContent=jour[c]}
  un('.sans').dataset.heure=lue(passage(j,la,lo,-18,-1)-336e4,dakar); // la nuit finit une petite heure avant le Fajr
  un('.parole').dataset.heure=lue((passage(j,la,lo,-5/6,1)+passage(j,la,lo,-17,1))/2,dakar); // entre les deux prières du soir
  tous('time.du-jour').forEach(function(x){x.removeAttribute('datetime');x.textContent='aujourd’hui'});
 }
}catch(e){}


/* ── L'en-tête suit la journée : l'heure avance avec la lecture. */
var tete=un('.tete'),agir=un('.tete-agir'),vers='fenetre'in racine.dataset?'#android':{iphone:'app/#installer',android:'app/#installer','iphone-integre':'#iphone'}[racine.dataset.appareil],heure=un('.horloge b'),nom=un('.horloge span'),hero=un('.hero'),couleur=un('meta[name=theme-color]'),
tons=tous('[data-ton]').slice(1),libres=tous('[data-libre]'),boussole=un('.boussole'),prevu=0,
bornes=tous('[data-heure]').map(function(e){var h=e.dataset.heure.split(':');return{e:e,m:h[0]*60+ +h[1],nom:e.dataset.priere||''}});
bornes.forEach(function(b,i){if(i&&b.m<bornes[i-1].m)b.m+=1440});
if(vers)agir.href=vers; // là où l'installation est possible, un seul appui suffit
function deux(n){return(n<10?'0':'')+n}
function ecrire(m,n){m=Math.round(m)%1440;heure.textContent=deux(m/60|0)+':'+deux(m%60);nom.textContent=n}
function suivre(){
 prevu=0;
 var vh=innerHeight,ligne=vh*.42,passe=hero.getBoundingClientRect().bottom<ligne,i,r,clair=false,cachee=false;
 if(boussole){r=boussole.getBoundingClientRect();
  var p=Math.max(0,Math.min(1,(vh*.98-r.top)/(vh*.62)));
  if(r.bottom>-50&&r.top<vh+50)boussole.style.setProperty('--tour',(calme.matches?0:Math.pow(1-p,2.2)*118).toFixed(2)+'deg');
 }
 tete.classList.toggle('suit',passe);
 if(!passe){
  tete.classList.remove('clair','cachee');agir.hidden=false;couleur.content=getComputedStyle(racine).getPropertyValue('--haut').trim();
  return;
 }
 tons.forEach(function(t){r=t.getBoundingClientRect();if(r.top<=30&&r.bottom>30)clair=t.dataset.ton==='clair'});
 libres.forEach(function(t){r=t.getBoundingClientRect();if(r.top<150&&r.bottom>-4)cachee=true});
 tete.classList.toggle('clair',clair);tete.classList.toggle('cachee',cachee&&!tete.contains(document.activeElement));
 couleur.content=clair?'#fdf8ec':'#091422';
 for(i=bornes.length-1;i>0&&bornes[i].e.getBoundingClientRect().top>ligne;)i--;
 var a=bornes[i],b=bornes[i+1],m=a.m;
 if(b&&!calme.matches){var h0=a.e.getBoundingClientRect().top,h1=b.e.getBoundingClientRect().top;m+=(b.m-a.m)*Math.max(0,Math.min(1,(ligne-h0)/(h1-h0)))}
 ecrire(m,a.nom);
 agir.hidden=a.e.id==='installer'&&agir!==document.activeElement; // dans le guide, ce bouton n'apprend plus rien
}
function plus(){if(!prevu)prevu=requestAnimationFrame(suivre)}
addEventListener('scroll',plus,{passive:true});addEventListener('resize',plus);tete.addEventListener('focusin',plus);suivre();

/* ── Ce qui bouge ne bouge que sous les yeux. L'état dessiné est l'état final : rien n'est caché en attendant. */
if('IntersectionObserver'in window&&!calme.matches){
 var gestes=new IntersectionObserver(function(l){l.forEach(function(x){x.target.classList.toggle('actif',x.isIntersecting)})},{rootMargin:'-12% 0px'});
 tous('.dessin').forEach(function(d){gestes.observe(d)});

 /* Les parts se prennent une à une, puis le compte y est. */
 var cercle=un('.cercle'),parts=tous('g',cercle),compte=un('.compte',cercle),total=compte.textContent;
 jouer(cercle,'.45',function(){
  var n=0;parts.forEach(function(g,i){setTimeout(function(){g.classList.add('vu');if(g.classList.contains('lu'))compte.textContent=++n},160+i*70)});
 },function(){compte.textContent='0'});

 var sans=un('.sans'),mots=tous('h2 span',sans);
 jouer(sans,'.2',function(){mots.forEach(function(m,i){setTimeout(function(){m.classList.add('vu')},i*240)})});
}
function jouer(bloc,part,debut,avant){
 var pret=false,
 approche=new IntersectionObserver(function(l){if(!l[l.length-1].isIntersecting)return;approche.disconnect();
  if(bloc.getBoundingClientRect().top>innerHeight*.8){pret=true;bloc.classList.add('attend');if(avant)avant()}},{rootMargin:'0px 0px 40% 0px'}),
 vue=new IntersectionObserver(function(l){if(l[l.length-1].intersectionRatio<part)return;vue.disconnect();if(pret)debut()},{threshold:[0,+part]});
 approche.observe(bloc);vue.observe(bloc);
}
})();
