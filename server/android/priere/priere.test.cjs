'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const S=require('./soleil.js'),V=require('./conventions.js'),C=require('./coeur.js'),K=require('../calendrier/coeur.js'),Q=require('../qibla/core.js');
const J=d=>Date.parse(d+'T00:00:00Z')/864e5,MIN=6e4;
const lieu=(nom,cc,lat,lon,zone)=>({nom,cc,lat,lon,zone});
const DAKAR=lieu('Dakar','SN',14.694,-17.444,'Africa/Dakar'),PARIS=lieu('Paris','FR',48.8566,2.3522,'Europe/Paris'),MECQUE=lieu('La Mecque','SA',21.4225,39.8262,'Asia/Riyadh');
const etat=(l,o={})=>C.net({lieu:l,...o});
const heures=(e,j,r)=>C.lignes(e,j,r).map(x=>C.dire(e,x.t));
const ecart=(a,b)=>{let d=C.minutes(a)-C.minutes(b);return d-Math.round(d/1440)*1440};

test('le Soleil : 48 jours dans 12 villes, à moins de 6 secondes de l’éphéméride du JPL',()=>{
 const r=JSON.parse(fs.readFileSync(path.join(__dirname,'reference.json'),'utf8'));
 let n=0;
 for(const [lat,lon,zone,jour,l] of r.jours){
  const p={lat,lon,zone},m=S.meridien(p,J(jour));
  for(const [h,sens,t] of l){
   const x=sens?S.passage(p,m,h===-.8333?S.HORIZON:h,sens):m;
   assert.ok(Math.abs(x/1e3-t)<6,`${zone} ${jour} ${h}° : ${(x/1e3-t).toFixed(1)} s`);n++;
  }
 }
 assert.ok(n>270);
});
test('le jour et l’heure d’un lieu ne dépendent pas du téléphone, même quand l’horloge change',()=>{
 assert.deepEqual(S.local(Date.parse('2026-03-29T00:59:30Z'),'Europe/Paris'),{j:J('2026-03-29'),min:119,s:30});
 assert.deepEqual(S.local(Date.parse('2026-03-29T01:00:00Z'),'Europe/Paris'),{j:J('2026-03-29'),min:180,s:0});
 assert.equal(S.instant(J('2026-03-29'),60,'Europe/Paris'),Date.parse('2026-03-29T00:00:00Z'));
 assert.equal(S.instant(J('2026-03-29'),720,'Europe/Paris'),Date.parse('2026-03-29T10:00:00Z'));
 assert.equal(S.instant(J('2026-10-25'),720,'Europe/Paris'),Date.parse('2026-10-25T11:00:00Z'));
 assert.equal(S.instant(J('2026-12-26'),0,'Pacific/Kiritimati'),Date.parse('2026-12-25T10:00:00Z'));
 assert.equal(S.instant(J('2026-12-26'),0,'America/New_York'),Date.parse('2026-12-26T05:00:00Z'));
 assert.equal(S.local(Date.parse('2026-12-26T12:00:00Z'),'Nulle/Part').j,J('2026-12-26'));   // un fuseau inconnu : l'horloge du téléphone
});
test('au Maroc, un appareil dont les fuseaux ne sont pas à jour donne quand même l’heure légale',()=>{
 // La base périmée croit encore à une heure d'avance ; la vraie est à l'heure GMT depuis le 20 septembre 2026.
 const vrai=Intl.DateTimeFormat,cle=require.resolve('./soleil.js'),CASA='Africa/Casablanca';
 Intl.DateTimeFormat=function(l,o){return new vrai(l,o?.timeZone===CASA?{...o,timeZone:'Etc/GMT-1'}:o)};
 let vieux;
 try{delete require.cache[cle];vieux=require('./soleil.js');assert.equal(vieux.perime(CASA),true)}finally{Intl.DateTimeFormat=vrai;delete require.cache[cle];require.cache[cle]={id:cle,filename:cle,loaded:true,exports:S}}
 for(const x of [S,vieux]){
  assert.deepEqual(x.local(Date.parse('2026-12-26T12:00:00Z'),CASA),{j:J('2026-12-26'),min:720,s:0});
  assert.deepEqual(x.local(Date.parse('2027-02-20T18:00:00Z'),CASA),{j:J('2027-02-20'),min:1080,s:0});   // pendant le Ramadan aussi
  assert.equal(x.local(Date.parse('2026-09-19T12:00:00Z'),CASA).min,780);                                // avant : une heure d'avance
  assert.equal(x.instant(J('2026-12-26'),720,CASA),Date.parse('2026-12-26T12:00:00Z'));
  assert.equal(x.local(Date.parse('2026-12-26T12:00:00Z'),'Africa/Dakar').min,720);
 }
 assert.equal(vieux.perime('Africa/Dakar'),false);
});
test('là où le Soleil ne se couche pas, rien n’est inventé',()=>{
 const p={lat:69.6492,lon:18.9553,zone:'Europe/Oslo'};
 for(const d of ['2027-06-21','2030-12-21']){const m=S.meridien(p,J(d));assert.equal(S.passage(p,m,S.HORIZON,-1),null);assert.equal(S.passage(p,m,S.HORIZON,1),null)}
 const c=S.courbe({lat:14.694,lon:-17.444,zone:'Africa/Dakar'},J('2026-12-26'));
 assert.equal(c.length,97);assert.ok(c.every(([k,h])=>k>=0&&k<=1440&&h>-90&&h<90));
});
test('les conventions : complètes, plausibles, et chaque pays renvoie à l’une d’elles',()=>{
 assert.equal(new Set(V.LISTE.map(c=>c.id)).size,V.LISTE.length);
 for(const c of V.LISTE){
  assert.ok(c.nom&&c.sous&&c.fajr>=12&&c.fajr<=20,c.id);
  assert.ok(c.apres?c.apres===90:c.isha>=12&&c.isha<=18.2,c.id);
  for(const [k,v] of Object.entries(c.marges||{}))assert.ok(C.INSTANTS.includes(k)&&Number.isInteger(v)&&Math.abs(v)<=7,c.id);
  for(const x of [c.matin,c.soir])assert.ok(x===undefined||x>=1&&x<=2.25,c.id);
 }
 for(const id of [...Object.values(V.PAYS),...V.choix('FR'),...V.choix('CA')])assert.ok(V.PAR_ID.has(id),id);
 for(const [cc,id] of Object.entries({SN:'lim',ML:'lim',GM:'lim',FR:'douze',US:'isna',CA:'canada',IT:'lim',MA:'maroc',DZ:'algerie',AE:'emirats',JO:'jordanie',ID:'indonesie',SG:'singapour',BN:'singapour',MY:'malaisie',ZZ:'lim'}))assert.equal(V.duPays(cc).id,id);
 // « Celle du pays » ne se dit que là où l'État publie ces horaires. La question, elle, propose toujours la convention d'office.
 for(const cc of ['SN','FR','US','CA','PK','IT','ZZ'])assert.ok(!V.duPays(cc).officielle,cc);
 for(const cc of ['MA','DZ','TN','EG','SA','QA','KW','AE','JO','TR','MY','SG','BN','ID'])assert.ok(V.duPays(cc).officielle,cc);
 for(const cc of V.VARIE)assert.ok(V.choix(cc).includes(V.duPays(cc).id)&&new Set(V.choix(cc)).size===3,cc);
});

/* Des lignes relevées sur des horaires publiés (sources dans SOURCES.md) : [ville, lat, lon, convention, avance de l'horloge, jour, heures]. */
const PUBLIE=[
 ['Rabat',34.02,-6.84,'maroc','UTC','2026-07-06','03:31 05:19 12:37 16:17 19:46 21:19'],
 ['Casablanca',33.5731,-7.5898,'maroc','UTC','2026-10-15','05:07 06:33 12:21 15:29 18:00 19:15'],
 ['Istanbul',41.0082,28.9784,'diyanet','Europe/Istanbul','2026-12-26','06:48 08:21 13:09 15:28 17:48 19:15'],
 ['Tunis',36.8065,10.1815,'tunisie','Africa/Tunis','2026-12-23','05:56 - 12:26 14:50 17:11 18:42'],
 ['Alger',36.7538,3.0588,'algerie','Africa/Algiers','2026-11-18','05:59 07:29 12:33 15:17 - 19:02'],
 ['El Tarf',36.7672,8.3138,'algerie','Africa/Algiers','2026-02-19','- - - - 18:15 -'],
 ['Tindouf',27.6711,-8.1474,'algerie','Africa/Algiers','2026-02-19','- - - - 19:30 -'],
 ['La Mecque',21.4225,39.8262,'oumalqura','Asia/Riyadh','2026-12-23','05:33 06:55 12:20 15:24 17:45 19:15'],
 ['La Mecque',21.4225,39.8262,'oumalqura','Asia/Riyadh','2026-08-31','04:46 06:04 12:21 15:46 18:38 20:08'],
 ['Kuala Lumpur',3.139,101.6869,'malaisie','Asia/Kuala_Lumpur','2026-06-01','05:49 07:02 13:14 16:39 19:22 20:37'],
 ['Kuala Lumpur',3.139,101.6869,'malaisie','Asia/Kuala_Lumpur','2026-06-30','05:54 07:07 13:20 16:45 19:29 20:44'],
 ['Singapour',1.3521,103.8198,'singapour','Asia/Singapore','2026-01-31','05:57 07:17 13:20 16:41 19:21 20:33'],
 ['Bandar Seri Begawan',4.8903,114.9422,'singapour','Asia/Brunei','2026-12-24','05:01 06:24 12:21 15:42 18:15 19:30']];
test('les horaires publiés sont retrouvés, à deux minutes près au plus',()=>{
 let somme=0,n=0;
 for(const [nom,lat,lon,methode,zone,jour,attendu] of PUBLIE){
  const e=etat(lieu(nom,'',lat,lon,zone),{methode}),l=heures(e,J(jour));
  attendu.split(' ').forEach((h,i)=>{if(h==='-')return;const d=Math.abs(ecart(l[i],h));assert.ok(d<=2,`${nom} ${jour} ${C.INSTANTS[i]} : ${l[i]} au lieu de ${h}`);somme+=d;n++});
 }
 assert.ok(somme/n<.6,'écart moyen '+(somme/n).toFixed(2)+' min');
});
test('les minutes officielles : celles que les ministères ajoutent, en moyenne sur l’année',()=>{
 // Écart entre l'heure affichée et le Soleil lui-même : [convention, lieu, moyennes attendues du lever, du Dhuhr, de l'Asr et du Maghrib].
 const Q2={doha:[25.2854,51.531,'Asia/Qatar'],dubai:[25.2048,55.2708,'Asia/Dubai'],amman:[31.9539,35.9106,'Asia/Amman'],jakarta:[-6.2088,106.8456,'Asia/Jakarta'],alger:[36.7538,3.0588,'Africa/Algiers']};
 for(const [methode,ou,...attendu] of [['qatar','doha',0,1,1,2],['emirats','dubai',-3,3,1,3],['jordanie','amman',-6.5,0,0,6.6],['algerie','alger',.5,.5,.5,3.5],['indonesie','jakarta',-2.5,3.5,2.5,3.2]]){
  const [lat,lon,zone]=Q2[ou],p={lat,lon,zone},e=etat(lieu(ou,'',lat,lon,zone),{methode}),n=[0,0,0,0];let k=0;
  for(let j=J('2027-01-01');j<J('2028-01-01');j+=5,k++){const m=S.meridien(p,j),t=C.jour(e,j).t;[[t.lever,S.passage(p,m,S.HORIZON,-1)],[t.dhuhr,m],[t.asr,S.ombre(p,m,1)],[t.maghrib,S.passage(p,m,S.HORIZON,1)]].forEach(([a,b],i)=>{n[i]+=(a-b)/MIN})}
  n.forEach((x,i)=>assert.ok(Math.abs(x/k-attendu[i])<=.25,`${methode} ${['lever','dhuhr','asr','maghrib'][i]} : ${(x/k).toFixed(2)} au lieu de ${attendu[i]}`));
 }
});
test('la clarté d’un jour se compte du lever au coucher vrais, et le Soleil de minuit n’est pas une nuit',()=>{
 const dit=(e,d)=>{const {genre,min}=C.clarte(e,J(d));return genre||min};
 const vrai=dit(etat(DAKAR),'2026-12-26');assert.ok(vrai>=675&&vrai<=679,String(vrai));
 // Les minutes de prudence d'un pays ou d'une mosquée n'allongent pas le jour.
 for(const o of [{methode:'diyanet'},{methode:'jordanie'},{ecarts:{maghrib:7}}])assert.equal(dit(etat(DAKAR,o),'2026-12-26'),vrai);
 const nord=etat(lieu('Tromsø','NO',69.6492,18.9553,'Europe/Oslo'));
 assert.deepEqual([dit(nord,'2026-12-26'),dit(nord,'2027-06-21')],['nuit','jour']);assert.ok(dit(nord,'2027-03-20')>720);
 assert.equal(dit(etat(lieu('Rovaniemi','FI',66.5,25.73,'Europe/Helsinki')),'2027-06-05'),'bref');
 // Au solstice, à cette latitude, seul le haut du disque paraît à midi : c'est le jour qui est bref, pas la nuit.
 assert.equal(dit(etat(lieu('Sodankylä','FI',67.1,26.59,'Europe/Helsinki')),'2026-12-22'),'ras');
 // Ces jours-là, tout est estimé, la nuit comprise.
 assert.equal(C.nuit(nord,J('2026-12-26')).estime,true);assert.equal(!!C.nuit(etat(DAKAR),J('2026-12-26')).estime,false);
});
test('une journée à Dakar, puis sa nuit',()=>{
 const e=etat(DAKAR),j=J('2026-12-26');
 assert.deepEqual(heures(e,j),['06:16','07:32','13:12','16:24','18:49','20:01']);
 const n=C.nuit(e,j);assert.deepEqual([C.dire(e,n.milieu),C.dire(e,n.tiers)],['00:33','02:28']);
 assert.equal(C.convention(e).id,'lim');
 assert.equal(C.direAngles(C.convention(e)),'Fajr à 18°, Isha à 17°');
 assert.equal(C.direAngles({fajr:18.5,apres:90}),'Fajr à 18,5°, Isha 90 min après le Maghrib');
});

/* Une centaine de lieux pris dans la liste embarquée : les plus grandes villes de chaque latitude. */
const VILLES=(()=>{
 const t=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'../qibla/lieux.json'),'utf8'))).sort((a,b)=>b.rank-a.rank),vu={},l=[];
 for(const v of t){const k=Math.round(v.lat/2);if((vu[k]=(vu[k]||0)+1)<=2)l.push(lieu(v.name,v.cc,v.lat,v.lon,v.zone))}
 return l;
})();
test('partout, toute l’année, sous toutes les règles : six heures, dans l’ordre, et la nuit suivante après',()=>{
 assert.ok(VILLES.length>100&&VILLES.some(v=>Math.abs(v.lat)>66));
 for(const [i,v] of VILLES.entries())for(const hautes of C.HAUTES)for(const c of Math.abs(v.lat)>55?V.LISTE:[V.LISTE[i%V.LISTE.length]]){
  const e=etat(v,{hautes,methode:c.id});
  for(let k=0;k<12;k++){
   const j=J('2027-01-05')+k*30+i%9,t=C.jour(e,j).t,l=[...C.INSTANTS.map(c=>t[c]),C.jour(e,j+1).t.fajr];
   assert.ok(l.every(Number.isFinite),`${v.nom} ${hautes} ${k}`);
   for(let a=1;a<l.length;a++)assert.ok(l[a]>l[a-1],`${v.nom} (${v.lat}) ${c.id} ${hautes} jour ${k} : ${C.INSTANTS[a]||'fajr suivant'}`);
   assert.ok(l.every(x=>x%MIN===0));
   assert.equal(C.jourDe(e,t.dhuhr),j);
  }
 }
});
test('d’un jour à l’autre, une heure ne saute pas (règle par défaut)',()=>{
 for(const v of [DAKAR,PARIS,lieu('Londres','GB',51.5074,-.1278,'Europe/London'),lieu('Oslo','NO',59.9139,10.7522,'Europe/Oslo'),lieu('Montréal','CA',45.5089,-73.5617,'America/Toronto')])
  for(const methode of ['lim','douze','isna']){
   const e=etat(v,{methode});let a=null;
   for(let j=J('2027-01-01');j<J('2028-01-02');j++){
    const t=C.jour(e,j).t;
    if(a)for(const c of C.INSTANTS){const d=(t[c]-a[c]-C.JOUR)/MIN;assert.ok(Math.abs(d)<=11,`${v.nom} ${methode} ${c} ${new Date(j*864e5).toISOString().slice(0,10)} : ${d} min`)}
    a=t;
   }
  }
});
test('les hautes latitudes : l’heure bornée est signalée, et seulement elle',()=>{
 const ete=J('2027-06-21'),hiver=J('2027-12-21'),e=etat(PARIS,{methode:'lim'});
 const l=C.lignes(e,ete);
 assert.deepEqual(l.filter(x=>x.estime).map(x=>x.cle),['fajr','isha']);
 assert.ok(!C.lignes(e,hiver).some(x=>x.estime));
 assert.ok(!C.lignes(etat(PARIS),ete).some(x=>x.estime),'12° existe toute l’année à Paris');
 assert.ok(!C.fragile(48.8566,12)&&C.fragile(48.8566,18)&&!C.fragile(14.694,20)&&C.fragile(-55,12));
 // Une part de la nuit : 18/60 avant le lever, 17/60 après le coucher.
 const t=C.jour(e,ete).t,veille=C.jour(e,ete-1).t;
 assert.ok(Math.abs((t.lever-t.fajr)/(t.lever-veille.maghrib)-18/60)<.01);
 // Le 45e parallèle ne sert que lorsque le signe n'existe pas.
 const r=etat(PARIS,{methode:'lim',hautes:'repere'});
 assert.ok(C.jour(r,ete).estime.fajr&&!C.jour(r,J('2027-05-01')).estime.fajr);
 const p=etat(lieu('Tromsø','NO',69.6492,18.9553,'Europe/Oslo'),{methode:'lim'});
 for(const j of [ete,hiver]){const d=C.jour(p,j);assert.ok(d.polaire&&Object.values(d.estime).every(Boolean))}
 assert.ok(!C.jour(p,J('2027-03-20')).polaire);
});
test('l’Isha qui passe minuit garde sa soirée ouverte',()=>{
 const e=etat(PARIS,{methode:'isna'}),j=J('2027-06-21'),t=C.jour(e,j).t;
 assert.equal(C.dire(e,t.isha),'00:24');assert.equal(C.jourDe(e,t.isha),j+1);
 let m=C.moment(e,t.isha-10*MIN);
 assert.deepEqual([m.j,m.suivante.cle,m.suivante.j,m.courante.cle,C.duree(m.reste)],[j,'isha',j,'maghrib','10 min']);
 m=C.moment(e,t.isha);assert.deepEqual([m.j,m.suivante.cle,m.suivante.j,m.courante.cle],[j+1,'fajr',j+1,'isha']);
});
test('où en est la journée',()=>{
 const e=etat(DAKAR),j=J('2026-12-26'),a=h=>C.moment(e,C.enInstant(e,j,C.minutes(h)));
 let m=a('17:37');assert.deepEqual([m.courante.cle,m.suivante.cle,C.duree(m.reste),m.j],['asr','maghrib','1 h 12',j]);assert.ok(m.passe>.5&&m.passe<.51);
 m=a('08:00');assert.deepEqual([m.courante,m.suivante.cle,m.avant.cle],[null,'dhuhr','lever']);
 m=a('06:30');assert.deepEqual([m.courante.cle,m.suivante.cle],['fajr','dhuhr']);
 m=a('21:30');assert.deepEqual([m.courante.cle,m.suivante.cle,m.suivante.j,C.duree(m.reste),m.j],['isha','fajr',j+1,'8 h 47',j]);
 m=a('00:10');assert.deepEqual([m.courante.cle,m.suivante.cle,m.suivante.j,m.j],['isha','fajr',j,j]);
 assert.deepEqual([0,30e3,60e3,61e3,59*MIN,60*MIN,65*MIN].map(C.duree),['moins d’une minute','moins d’une minute','moins d’une minute','2 min','59 min','1 h','1 h 05']);
});
test('le Ramadan : l’écart de l’Isha change en Arabie saoudite, pas ailleurs',()=>{
 const e=etat(MECQUE),j=J('2027-02-15'),d=(e,r)=>{const t=C.jour(e,j,r).t;return (t.isha-t.maghrib)/MIN};
 assert.deepEqual([d(e,false),d(e,true),d(etat({...MECQUE,cc:'QA'}),true)],[90,120,90]);
 const s={maghrib:heures(e,j)[4],isha:heures(e,j)[5]},r=C.caler(e,j,s);
 assert.deepEqual([r.isha.rond,r.isha.regle],[90,true]);
 const n=C.adopter(e,j,s,r,{fixe:true});assert.deepEqual([d(n,false),d(n,true)],[90,120]);
 // Réglée pendant le Ramadan, la mosquée retrouve ses 90 minutes le reste de l'année ; et le réglage se garde.
 const t=C.jour(e,j,true).t,q={maghrib:C.dire(e,t.maghrib),isha:C.dire(e,t.isha)},u=C.caler(e,j,q,true);
 assert.deepEqual([u.isha.rond,u.isha.regle],[120,true]);
 const m=C.adopter(e,j,q,u,{fixe:true,ramadan:true});
 assert.deepEqual([m.perso,d(m,false),d(m,true)],[{fajr:18.5,isha:17,apres:90,ramadan:120,proche:true,midi:true},90,120]);
 assert.deepEqual(C.lire(JSON.stringify(m)),m);
 assert.equal(C.direAngles(C.convention(m)),'Fajr à 18,5°, Isha 90 min après le Maghrib (120 pendant le Ramadan)');
 // La personne suivait une autre convention : une mosquée du pays qui affiche ses 90 minutes, ou ses 120, suit quand même la règle du pays.
 for(const methode of ['lim','qatar'])for(const [mois,n] of [[false,90],[true,120]]){
  const x=etat(MECQUE,{methode}),y=C.jour(x,j,mois).t,v={maghrib:C.dire(x,y.maghrib),isha:C.dire(x,y.maghrib+n*MIN)},k=C.adopter(x,j,v,C.caler(x,j,v,mois),{fixe:true,ramadan:mois});
  assert.deepEqual([k.perso.apres,k.perso.ramadan,d(k,false),d(k,true)],[90,120,90,120],methode+n);
 }
 const dk=etat(DAKAR),y=C.jour(dk,j,true).t,v={maghrib:C.dire(dk,y.maghrib),isha:C.dire(dk,y.maghrib+120*MIN)},k=C.adopter(dk,j,v,C.caler(dk,j,v,true),{fixe:true,ramadan:true});
 assert.deepEqual([k.perso.apres,k.perso.ramadan],[120,undefined],'la règle saoudienne ne sort pas de son pays');
 // Des angles choisis à la main n'ont pas de Ramadan à part, même en Arabie saoudite.
 assert.deepEqual([d(etat(MECQUE,{methode:'perso',perso:{fajr:18,isha:17,apres:90}}),true)],[90]);
});
test('en Arabie saoudite et au Qatar, un Maghrib recopié à l’heure de la prière en commun ne déplace pas l’Isha',()=>{
 const an=J('2026-12-26'),DOHA=lieu('Doha','QA',25.2854,51.531,'Asia/Qatar'),RIYAD=lieu('Riyad','SA',24.7136,46.6753,'Asia/Riyadh');
 for(const [l,maghrib,sorte] of [[MECQUE,'18:01','commun'],[MECQUE,'18:16','commun'],[MECQUE,'17:41','loin'],[DOHA,'17:09','commun'],[RIYAD,'17:27','commun']]){
  const e=etat(l),h=heures(e,an),s={maghrib,isha:h[5]},r=C.caler(e,an,s);
  assert.deepEqual([r.maghrib.sorte,r.isha.rond,r.isha.regle],[sorte,90,true],l.nom+maghrib);
  const n=C.adopter(e,an,s,r,{fixe:true});
  assert.deepEqual(heures(n,an),h);
  for(let j=an;j<an+365;j+=23)for(const [k,x] of heures(n,j).entries())assert.ok(Math.abs(ecart(x,heures(e,j)[k]))<=1,`${l.nom} ${maghrib} ${k} ${j}`);   // l'arrondi de l'organisme
  assert.deepEqual(n.mosquee.h,sorte==='commun'?{maghrib:{t:maghrib}}:{});
  // La règle dite à la personne est celle qui sera gardée, Ramadan compris.
  assert.equal(C.direApres(C.apresMaghrib(e,r.isha,false)),'90 min après le Maghrib'+(l.cc==='SA'?' (120 pendant le Ramadan)':''));
 }
 const dk=etat(DAKAR),t=C.jour(dk,an).t,v={maghrib:C.dire(dk,t.maghrib),isha:C.dire(dk,t.maghrib+60*MIN)};
 assert.equal(C.direApres(C.apresMaghrib(dk,C.caler(dk,an,v).isha,false)),'60 min après le Maghrib');
});

test('l’état est contrôlé : rien d’étrange n’entre, rien d’utile ne se perd',()=>{
 const propre=C.net({lieu:{nom:' Touba\u202e\n ',cc:'SN',lat:14.85,lon:-15.88333333,zone:'Africa/Dakar',src:'gps'},pays:DAKAR,methode:'perso',perso:{fajr:18.25,isha:17,apres:75},asr:2,hautes:'repere',ecarts:{fajr:3,isha:-30},horloge:60,su:true,
  mosquee:{nom:'Grande mosquée',h:{dhuhr:{t:'14:15'},isha:{p:15},jumua:{t:'14:00'}}},cloches:{fajr:'reveil',maghrib:'appel'},avance:{fajr:20},commun:{dhuhr:10},suhur:10,noms:'wo'});
 assert.deepEqual(propre.lieu,{nom:'Touba',cc:'SN',lat:14.85,lon:-15.88,zone:'Africa/Dakar',src:'gps'});
 assert.deepEqual(C.lire(JSON.stringify(propre)),propre);assert.deepEqual(C.net(propre),propre);
 for(const brut of [null,undefined,7,'x',[],{lieu:{lat:91,lon:0}},{lieu:{lat:NaN,lon:0}},{lieu:{lat:'14',lon:0}},{methode:'nulle'},{perso:{fajr:3,isha:99,apres:1.5}},{ecarts:{fajr:31,lever:.5,__proto__:{isha:2}}},{asr:3},{hautes:'x'},{horloge:30},
  {cloches:{dhuhr:'reveil',lever:'appel',fajr:'bruit'}},{avance:{fajr:7,lever:5}},{commun:{isha:-5}},{suhur:60},{noms:'<b>'},{mosquee:{h:{dhuhr:{t:'25:00'},asr:{p:-1},fajr:'06:00',lever:{t:'07:00'}}}}])
  assert.deepEqual(C.net(brut),C.vide(),JSON.stringify(brut));
 // Des valeurs fabriquées, que l'on ne peut même pas comparer à un nombre : toute la sauvegarde ne doit pas être refusée pour elles.
 for(const k of ['avance','commun','cloches','ecarts','perso','lieu','mosquee','suhur','asr'])assert.deepEqual(C.net(JSON.parse(`{"${k}":{"fajr":{"toString":1,"valueOf":1},"lat":{"valueOf":1}}}`)),C.vide(),k);
 assert.deepEqual(C.lire('{'),C.vide());
 assert.equal(C.net({lieu:{lat:1,lon:1,zone:'Nulle/Part'}}).lieu.zone,'');
 assert.equal(C.unLieu({lat:0,lon:0}).nom,'Ici');
});
test('on ne demande la convention que là où elle varie, et une seule fois',()=>{
 assert.equal(C.aDemander(etat(DAKAR)),false);assert.equal(C.aDemander(etat(PARIS)),true);
 assert.equal(C.aDemander(etat(PARIS,{su:true})),false);assert.equal(C.aDemander(etat(PARIS,{methode:'lim'})),false);assert.equal(C.aDemander(C.vide()),false);
});
test('l’horloge périmée d’un téléphone se corrige d’une heure sans toucher aux instants',()=>{
 const e=etat(DAKAR),d=etat(DAKAR,{horloge:-60}),j=J('2026-12-26');
 assert.deepEqual(C.jour(d,j).t,C.jour(e,j).t);
 assert.equal(heures(d,j)[2],'12:12');assert.equal(C.enInstant(d,j,732),C.jour(d,j).t.dhuhr);
});

test('se régler sur sa mosquée : la liste de Dakar du 18 février donne, un mois plus tard, celle du 18 mars',()=>{
 const e=etat(DAKAR),j=J('2026-02-18'),s={fajr:'06:18',dhuhr:'14:15',asr:'17:00',maghrib:'19:22',isha:'20:22'},r=C.caler(e,j,s);
 assert.deepEqual([r.fajr.sorte,r.dhuhr.sorte,r.asr.sorte,r.maghrib,r.isha.sorte,r.isha.rond],['angle','commun','commun',{sorte:'marge',ecart:6},'angle',60]);
 const n=C.adopter(e,j,s,r,{nom:'Ma mosquée'});
 assert.equal(n.methode,'mosquee');assert.equal(C.convention(n).nom,'Ma mosquée');assert.equal(C.aDemander(n),false);
 const l=d=>{const x=C.lignes(n,J(d));return [x[0].t,x[2].commun,x[3].commun,x[4].t,x[5].t].map(t=>C.dire(n,t))};
 assert.deepEqual(l('2026-02-18'),['06:18','14:15','17:00','19:22','20:22']);
 assert.deepEqual(l('2026-03-18'),['06:02','14:15','17:00','19:27','20:27']);
});
test('le nom écrit sur les images : contrôlé, gardé, et rendu par une sauvegarde sans écraser celui d’ici',()=>{
 const e=etat(DAKAR,{enseigne:' Dahira\u202e de l’essai\n '});assert.equal(e.enseigne,'Dahira de l’essai');
 assert.equal(etat(DAKAR,{enseigne:'x'.repeat(300)}).enseigne.length,C.NOM);assert.equal(etat(DAKAR,{enseigne:{a:1}}).enseigne,null);assert.equal(etat(DAKAR,{enseigne:''}).enseigne,'');
 assert.equal(C.reunir(etat(DAKAR),e).enseigne,'Dahira de l’essai');assert.equal(C.reunir(etat(DAKAR,{enseigne:'Le mien'}),e).enseigne,'Le mien');assert.equal(C.reunir(etat(DAKAR,{enseigne:''}),e).enseigne,'');
 // Le nom retiré des images ne revient pas par la ligne qui dit d'où viennent les heures.
 const m={methode:'mosquee',mosquee:{nom:'Mosquée du quartier',h:{}}};
 assert.equal(C.origine(etat(DAKAR,m)),'Heures calculées, réglées sur Mosquée du quartier');
 assert.equal(C.origine(etat(DAKAR,{...m,enseigne:''})),'Heures calculées, réglées sur une mosquée de la ville');
 assert.equal(C.texte(etat(DAKAR,{...m,enseigne:''}),J('2026-12-26'),'Samedi').includes('Mosquée du quartier'),false);
 assert.equal(C.demenager(e,PARIS).enseigne,'Dahira de l’essai');
});
test('se régler : une Isha « 60 min après le Maghrib » suit le Maghrib de la mosquée, ses minutes comprises',()=>{
 const e=etat(DAKAR),j=J('2026-12-26'),s={fajr:'06:21',maghrib:'18:56',isha:'19:56'},r=C.caler(e,j,s),n=C.adopter(e,j,s,r,{fixe:true});
 assert.deepEqual([r.maghrib.ecart,r.isha.rond,n.perso.apres,n.ecarts.maghrib],[7,60,60,7]);
 assert.deepEqual([heures(n,j)[0],heures(n,j)[4],heures(n,j)[5]],['06:21','18:56','19:56']);
 for(const d of ['2027-02-14','2027-06-21','2027-10-05']){const t=C.jour(n,J(d)).t;assert.equal((t.isha-t.maghrib)/MIN,60,d)}
 // Réglée à la main en Arabie saoudite, l'Isha garde ses 90 minutes ; et ses propres minutes s'ajoutent encore.
 const m=etat(MECQUE,{ecarts:{maghrib:2}}),t=C.jour(m,j).t;assert.equal((t.isha-t.maghrib)/MIN,90);
 const u=C.jour(etat(MECQUE,{ecarts:{maghrib:2,isha:-5}}),j).t;assert.equal((u.isha-u.maghrib)/MIN,85);
});
test('se régler : chaque convention se reconnaît à ses propres heures',()=>{
 for(const v of [DAKAR,PARIS,lieu('New York','US',40.7128,-74.006,'America/New_York'),lieu('Rabat','MA',34.02,-6.84,'UTC')])for(const c of V.LISTE){
  // Hors d'Europe et d'Amérique du Nord, une heure plus tardive se lit comme celle de la prière en commun ; et partout au-delà de 18°.
  if(!V.VARIE.has(v.cc)&&(c.fajr<16||c.isha<15)||c.marges?.isha>1)continue;
  const e=etat(v),f=etat(v,{methode:c.id});
  for(const d of ['2026-12-26','2027-03-10','2027-09-20']){
   const h=heures(f,J(d)),s=Object.fromEntries(C.INSTANTS.map((k,i)=>[k,h[i]])),r=C.caler(e,J(d),s),n=C.adopter(e,J(d),s,r,{fixe:!!c.apres});
   assert.equal(r.fajr.sorte,'angle',`${v.nom} ${c.id}`);assert.ok(Math.abs(r.fajr.angle-c.fajr)<=.5+(c.marges?1:0),`${v.nom} ${c.id} ${d} ${r.fajr.angle}`);
   const l=heures(n,J(d));
   C.INSTANTS.forEach((k,i)=>{if(k!=='lever')assert.equal(l[i],h[i],`${v.nom} ${c.id} ${d} ${k}`)});
  }
 }
});
test('se régler sur une mosquée qui affiche les mêmes heures ne change rien, quel que soit le jour',()=>{
 const TEMOINS=['2027-01-20','2027-03-20','2027-05-15','2027-06-21','2027-08-01','2027-10-05','2027-12-21'].map(J),ram=j=>j>=J('2027-02-08')&&j<J('2027-03-09');
 for(const l of [DAKAR,PARIS,MECQUE,lieu('Londres','GB',51.5074,-0.1278,'Europe/London'),lieu('Oslo','NO',59.91,10.75,'Europe/Oslo')])for(const c of V.LISTE)for(const hautes of C.HAUTES){
  const e=etat(l,{methode:c.id,hautes}),ailleurs=l===MECQUE&&c.id==='qatar';   // en Arabie saoudite, une Isha à 90 min suit la règle du pays, Ramadan compris
  for(let j=J('2027-01-07');j<J('2027-12-31');j+=37){
   const d=C.jour(e,j,ram(j)),s=Object.fromEntries(C.CLES.map(k=>[k,C.dire(e,d.t[k])])),r=C.caler(e,j,s,ram(j)),n=C.adopter(e,j,s,r,{fixe:!!r.isha.regle,ramadan:ram(j)});
   for(const t of [j,...TEMOINS]){const x=C.jour(e,t,ram(t)).t,y=C.jour(n,t,ram(t)).t;for(const k of C.INSTANTS)assert.ok(x[k]===y[k]||ailleurs&&k==='isha'&&ram(t),`${l.nom} ${c.id} ${hautes} réglé en ${j-J('2027-01-01')}, ${k} en ${t-J('2027-01-01')} : ${(y[k]-x[k])/MIN} min`)}
  }
 }
});
test('refaire le réglage de sa mosquée, sur les mêmes heures : rien ne bouge, un autre jour de l’année non plus',()=>{
 const TEMOINS=['2027-01-20','2027-05-15','2027-06-21','2027-10-05'].map(J);
 for(const l of [DAKAR,PARIS,MECQUE,lieu('Oslo','NO',59.91,10.75,'Europe/Oslo')])for(const perso of [{fajr:18.5,isha:16,apres:0},{fajr:19,isha:17,apres:60},{fajr:17,isha:18,apres:75}])for(const ecarts of [{},{fajr:3,maghrib:7,isha:-2},{fajr:-4,dhuhr:5,asr:2,maghrib:3,isha:4}]){
  const e=etat(l,{methode:'mosquee',su:true,perso,ecarts});
  for(let j=J('2027-01-07');j<J('2027-12-31');j+=43){
   const d=C.jour(e,j),s=Object.fromEntries(C.CLES.map(k=>[k,C.dire(e,d.t[k])])),r=C.caler(e,j,s),n=C.adopter(e,j,s,r,{fixe:!!r.isha.regle});
   for(const t of [j,...TEMOINS]){const x=C.jour(e,t).t,y=C.jour(n,t).t;for(const k of C.INSTANTS)assert.equal(y[k],x[k],`${l.nom} ${JSON.stringify(perso)} ${JSON.stringify(ecarts)} refait en ${j-J('2027-01-01')}, ${k} : ${(y[k]-x[k])/MIN} min`)}
  }
 }
 // Une seule heure recopiée, l'Isha, là où elle se compte depuis le Maghrib : la règle reste entière.
 const e=etat(MECQUE),j=J('2026-12-26'),s={isha:heures(e,j)[5]},r=C.caler(e,j,s),n=C.adopter(e,j,s,r,{fixe:!!r.isha.regle});
 assert.deepEqual([r.isha.regle,n.perso.apres,n.perso.ramadan],[true,90,120]);assert.deepEqual(heures(n,j),heures(e,j));
 // Le lever et le coucher comptés plus bas que le bord du disque, en Jordanie, restent aussi dans la règle de la mosquée.
 const a=etat(lieu('Amman','JO',31.9539,35.9106,'Asia/Amman')),q={maghrib:heures(a,j)[4]},m=C.adopter(a,j,q,C.caler(a,j,q));
 assert.deepEqual([m.perso.matin,m.perso.soir],[2.15,2.15]);assert.deepEqual(C.lire(JSON.stringify(m)),m);
});
test('se régler l’hiver, au nord de 64° : les deux Asr se touchent, et l’ombre suivie ici reste',()=>{
 for(const l of [lieu('Reykjavik','IS',64.1355,-21.8954,'Atlantic/Reykjavik'),lieu('Luleå','SE',65.5842,22.1547,'Europe/Stockholm'),lieu('Tromsø','NO',69.6492,18.956,'Europe/Oslo')])for(const asr of [1,2]){
  const e=etat(l,{asr});
  for(const d of ['2026-11-18','2026-12-01','2026-12-26','2027-01-20','2027-02-03']){
   const j=J(d),h=heures(e,j)[3],n=C.adopter(e,j,{asr:h},C.caler(e,j,{asr:h}));
   assert.equal(n.asr,asr,l.nom+d);assert.equal(heures(n,J('2027-06-21'))[3],heures(e,J('2027-06-21'))[3],l.nom+d);
  }
 }
});
test('se régler l’été, loin de l’équateur : la nuit claire se reconnaît, et la bonne date pour recommencer est dite',()=>{
 const jour=d=>d==null?null:new Date(d*C.JOUR).toISOString().slice(0,10),e=etat(PARIS),fin=d=>jour(C.finClaires(e,J(d)));
 assert.deepEqual([fin('2027-04-01'),fin('2027-12-21'),C.finClaires(etat(DAKAR),J('2027-06-21'))],[null,null,null]);
 const f=fin('2027-06-21');assert.ok(f>'2027-07-20'&&f<'2027-08-10',f);assert.equal(fin(f),null);
 // Une autre convention, un soir de juin : l'heure estimée tombe juste, l'angle est retrouvé pour le reste de l'année.
 const j=J('2027-06-21');
 for(const id of ['lim','diyanet']){
  const h=heures(etat(PARIS,{methode:id}),j),s={fajr:h[0],maghrib:h[4],isha:h[5]},r=C.caler(e,j,s),n=C.adopter(e,j,s,r);
  assert.deepEqual([r.fajr.estime,r.isha.estime],[true,true],id);
  const x=heures(n,J('2027-12-21')),v=heures(etat(PARIS,{methode:id}),J('2027-12-21'));
  assert.ok(Math.abs(C.minutes(x[0])-C.minutes(v[0]))<=1&&Math.abs(C.minutes(x[5])-C.minutes(v[5]))<=1,`${id} ${x} ${v}`);
 }
});
test('se régler : l’heure de la prière en commun n’est pas prise pour un angle',()=>{
 const e=etat(DAKAR),j=J('2026-02-18');
 let r=C.caler(e,j,{fajr:'06:33',isha:'20:35',maghrib:'19:20'});
 assert.deepEqual([r.fajr.sorte,r.fajr.autre.sorte,r.isha.sorte],['commun','angle','commun']);
 r=C.caler(e,j,{fajr:'03:00',dhuhr:'10:00',asr:'22:00',maghrib:'12:00',isha:'04:00'});
 for(const c of C.CLES)assert.equal(r[c].sorte,'loin',c);
 assert.deepEqual(C.caler(e,j,{}),{});assert.deepEqual(C.caler(e,j,{fajr:'x'}),{});
 // Asr quand l'ombre vaut deux fois l'objet : reconnu, et gardé.
 const d=etat(DAKAR,{asr:2}),h=heures(d,j)[3];r=C.caler(e,j,{asr:h});assert.equal(r.asr.ombre,2);assert.equal(heures(C.adopter(e,j,{asr:h},r),j)[3],h);
});
test('se régler sur une seule prière ne déplace pas les autres',()=>{
 for(const [l,z] of [[lieu('Casablanca','MA',33.5731,-7.5898,'UTC')],[DAKAR],[PARIS],[MECQUE],[lieu('Istanbul','TR',41.0082,28.9784,'Europe/Istanbul')]]){
  const e=etat(l),j=J('2026-12-26'),h=heures(e,j),tard=C.heure(C.minutes(h[4])+2),s={maghrib:tard},n=C.adopter(e,j,s,C.caler(e,j,s));
  assert.deepEqual(heures(n,j),[...h.slice(0,4),tard,h[5]],l.nom);
 }
});

test('changer de ville : les réglages restent avec leur mosquée, et reviennent avec elle',()=>{
 const TOUBA=lieu('Touba','SN',14.85,-15.883,'Africa/Dakar'),MONTREUIL=lieu('Montreuil','FR',48.861,2.443,'Europe/Paris');
 assert.ok(Math.abs(C.km(DAKAR,PARIS)-4205)<25,String(C.km(DAKAR,PARIS)));assert.equal(C.km(DAKAR,DAKAR),0);
 const paris=etat(PARIS,{methode:'mosquee',su:true,asr:2,perso:{fajr:15,isha:13,apres:0,ombre:1},ecarts:{maghrib:3},mosquee:{nom:'Ma mosquée',h:{isha:{t:'21:00'}}},cloches:{fajr:'reveil'},pays:TOUBA,noms:'wo'});
 // À Dakar, la convention du pays, sans rien de la mosquée de Paris ; ce qui tient à la personne la suit.
 const dakar=C.demenager(paris,DAKAR);
 assert.equal(dakar.lieu.nom,'Dakar');assert.equal(dakar.methode,'auto');assert.equal(C.convention(dakar).id,'lim');
 assert.deepEqual([dakar.ecarts,dakar.mosquee,dakar.asr,dakar.su],[{},{nom:'',h:{}},1,false]);
 assert.deepEqual([dakar.cloches,dakar.noms,dakar.pays.nom],[{fajr:'reveil'},'wo','Touba']);
 assert.equal(dakar.gardes.length,1);
 // De retour, même par une ville voisine : tout est là, et rien ne reste rangé en double.
 const retour=C.demenager(dakar,MONTREUIL);
 assert.deepEqual([retour.methode,retour.perso,retour.ecarts,retour.mosquee,retour.asr],[paris.methode,paris.perso,paris.ecarts,paris.mosquee,2]);
 assert.equal(retour.gardes.length,0);assert.equal(retour.lieu.nom,'Montreuil');
 // Une ville toute proche ne change aucun réglage.
 assert.deepEqual({...C.demenager(paris,MONTREUIL),lieu:0},{...paris,lieu:0});
 // On arrive dans la ville du pays : c'est Paris que l'on suit maintenant de loin, avec les heures de sa mosquée.
 const touba=C.demenager(paris,TOUBA);
 assert.equal(touba.pays.nom,'Paris');assert.equal(touba.methode,'auto');
 const loin=C.auPays(touba),j=J('2026-12-26');
 assert.deepEqual(heures(loin,j),heures({...paris,pays:null},j));assert.equal(loin.lieu.nom,'Paris');
 assert.deepEqual(heures(C.auPays(paris),j),heures(etat(TOUBA),j));assert.equal(C.auPays(etat(DAKAR)),null);
 // L'ombre double choisie pour soi suit la personne ; quatre villes au plus sont gardées ; un lieu faux ne change rien.
 assert.equal(C.demenager(etat(PARIS,{asr:2}),DAKAR).asr,2);
 let e=paris;for(const [k,l] of [DAKAR,MECQUE,lieu('Rome','IT',41.9,12.5,'Europe/Rome'),lieu('New York','US',40.71,-74,'America/New_York'),lieu('Oslo','NO',59.9,10.7,'Europe/Oslo'),TOUBA].entries())e=C.demenager({...e,ecarts:{fajr:k+1}},l);
 assert.equal(e.gardes.length,4);assert.deepEqual(C.lire(JSON.stringify(e)),e);
 assert.deepEqual(C.demenager(paris,{lat:200,lon:0}),paris);
 assert.deepEqual(C.net({lieu:DAKAR,gardes:[null,3,{lieu:{}},{lieu:PARIS,methode:'faux',ecarts:{fajr:99}}]}).gardes,[{lieu:C.unLieu(PARIS),methode:'auto',perso:{fajr:18,isha:17,apres:0},asr:1,hautes:'part',ecarts:{},horloge:0,su:false,mosquee:{nom:'',h:{}}}]);
});
test('l’ombre de l’Asr choisie pour soi revient quand on quitte une mosquée qui en suit une autre',()=>{
 const ISTANBUL=lieu('Istanbul','TR',41.0082,28.9784,'Europe/Istanbul'),ANKARA=lieu('Ankara','TR',39.93,32.86,'Europe/Istanbul'),j=J('2026-12-26');
 const regler=(e,s)=>C.adopter(e,j,s,C.caler(e,j,s));
 // Deux ombres par choix : régler le seul Fajr sur sa mosquée n'y touche pas, et le voyage non plus.
 const moi=etat(ISTANBUL,{asr:2}),m=regler(moi,{fajr:heures(moi,j)[0]});
 assert.deepEqual([m.asr,m.perso.ombre,C.demenager(m,ANKARA).asr],[2,undefined,2]);
 // La mosquée suit une ombre, la personne deux : on suit la mosquée, et l'on retrouve son choix en partant.
 const une=regler(moi,{asr:heures(etat(ISTANBUL),j)[3]});
 assert.deepEqual([une.asr,une.perso.ombre,C.lire(JSON.stringify(une)).perso.ombre,C.demenager(une,ANKARA).asr],[1,2,2,2]);
 // Refaire le réglage n'oublie pas le choix d'origine.
 assert.equal(regler(une,{fajr:heures(une,j)[0]}).perso.ombre,2);
});
test('restaurer une sauvegarde ne déplace pas l’Asr d’une mosquée déjà relevée, et n’oublie pas l’ombre choisie',()=>{
 const j=J('2026-12-26'),LYON=lieu('Lyon','FR',45.7485,4.8467,'Europe/Paris'),asr=e=>heures(e,j)[3];
 const regler=(o,ombre,nom='Mosquée du quartier')=>{const e=etat(PARIS,o),s={fajr:'07:07',asr:heures(etat(PARIS,{asr:ombre}),j)[3]};return C.adopter(e,j,s,C.caler(e,j,s),{nom})};
 const une=regler({},1),deux=etat(PARIS,{methode:'lim',asr:2,hautes:'repere'});
 // Relevée ici à une ombre : une vieille sauvegarde, où l'on en suivait deux, n'y touche pas.
 for(const ici of [une,regler({},1,'')])for(const autre of [deux,regler({asr:2},2)]){const r=C.reunir(ici,autre);assert.deepEqual([r.asr,r.hautes,heures(r,j)],[ici.asr,ici.hautes,heures(ici,j)])}
 // Relevée dans la sauvegarde : elle revient avec son ombre à elle, et le choix fait ici attend qu'on la quitte.
 const r=C.reunir(etat(PARIS,{asr:2}),une);
 assert.deepEqual([r.methode,r.asr,r.perso.ombre,asr(r)],['mosquee',1,2,asr(une)]);assert.equal(C.quitter(r,'auto').asr,2);
 // Le choix de la personne la suit dans une autre ville, comme quand elle déménage ; celui de sa mosquée, non.
 assert.equal(C.reunir(etat(LYON),deux).asr,2);assert.equal(C.demenager(deux,LYON).asr,2);
 assert.equal(C.reunir(etat(LYON),regler({},2)).asr,1);assert.equal(C.reunir(etat(LYON),regler({asr:2},1)).asr,2);
 for(const [a,b] of [[une,deux],[etat(PARIS,{asr:2}),une],[etat(LYON),deux],[etat(LYON),regler({asr:2},1)]]){const u=C.reunir(a,b);assert.deepEqual(C.reunir(u,b),u)}
 // Trois cents fusions tirées au hasard : une mosquée relevée ici ne bouge pas d'une minute, celle qui revient est celle de la sauvegarde,
 // l'ombre choisie pour soi ne se perd jamais, et la même sauvegarde rendue deux fois ne change plus rien.
 let g=20261226;const un=l=>l[Math.floor((g=(g*1103515245+12345)%2147483648)/2147483648*l.length)],peu=()=>un([1,1,2]),n={ici:0,rendue:0};
 const jours=[j,J('2027-06-21')],tout=e=>jours.map(x=>heures(e,x)),mienne=e=>e.perso.ombre||e.asr;
 const hasard=l=>{
  const o={asr:peu(),hautes:un(['part','part','septieme','repere'])},q=un([0,1,1,2]);
  if(q===2)return etat(l,{...o,methode:un(V.LISTE).id});
  if(!q)return etat(l,o);
  const e=etat(l,o),h=heures(etat(l,{asr:peu(),methode:un(['lim','isna','douze'])}),j),s={fajr:h[0],asr:h[3],...un([{},{maghrib:h[4],isha:h[5]}])};
  return C.adopter(e,j,s,C.caler(e,j,s),{nom:un(['','Mosquée A','Mosquée B'])});
 };
 for(let k=0;k<300;k++){
  const ou=un([PARIS,PARIS,LYON]),a=hasard(PARIS),b=hasard(ou),r=C.reunir(a,b);
  if(a.methode==='mosquee'){n.ici++;assert.deepEqual(tout(r),tout(a))}
  else if(r.methode==='mosquee'){n.rendue++;assert.deepEqual(tout(r),tout(b))}
  if(mienne(a)===2)assert.equal(mienne(r),2);
  assert.deepEqual(C.reunir(r,b),r);
 }
 assert.ok(n.ici>50&&n.rendue>10,JSON.stringify(n));
 // Une ombre à part n'a de sens qu'à côté d'une mosquée.
 assert.equal('ombre' in C.net({lieu:PARIS,perso:{ombre:2}}).perso,false);
});
test('essayer une autre convention ne perd pas le réglage de sa mosquée : il attend à côté, et se reprend d’un geste',()=>{
 const j=J('2026-12-26'),moi=etat(DAKAR,{asr:2}),saisie={fajr:'06:21',dhuhr:'14:15',asr:heures(etat(DAKAR),j)[3],maghrib:'18:56',isha:'19:56'};
 const m=C.adopter(moi,j,saisie,C.caler(moi,j,saisie),{nom:'Mosquée du quartier'});
 assert.deepEqual([m.methode,m.asr,m.perso.ombre,m.mosquee.releve],['mosquee',1,2,undefined]);
 // L'autre convention est suivie pour de bon : ni les minutes de la mosquée, ni son ombre de l'Asr.
 const q=C.quitter(m,'isna');
 assert.deepEqual([q.methode,q.asr,q.ecarts,q.mosquee.nom,q.mosquee.h],['isna',2,{},m.mosquee.nom,m.mosquee.h]);
 assert.deepEqual(heures(q,j),heures(etat(DAKAR,{methode:'isna',asr:2}),j));
 assert.deepEqual(C.lire(JSON.stringify(q)),q);
 // Une deuxième, une troisième : le réglage attend toujours, et revient entier. L'ombre choisie entre-temps reste celle de la personne.
 const r=C.quitter(C.quitter(q,'douze'),'auto');
 assert.deepEqual(r.mosquee.releve,q.mosquee.releve);
 assert.deepEqual(C.reprendre(r),m);assert.deepEqual(heures(C.reprendre(r),j),heures(m,j));
 assert.equal(C.reprendre({...r,asr:1}).perso.ombre,undefined);
 assert.deepEqual(C.reprendre(moi),moi);
 // Il voyage avec sa ville, revient par une sauvegarde, et une mosquée quittée exprès n'est pas remise en route par une vieille copie.
 assert.deepEqual(C.demenager(C.demenager(q,PARIS),DAKAR).mosquee,q.mosquee);
 assert.deepEqual(C.reunir(C.vide(),q),q);
 const reunie=C.reunir(q,m);assert.deepEqual([reunie.methode,reunie.mosquee.releve],['isna',q.mosquee.releve]);
 // Ici, des minutes réglées à la main : elles restent, et le relevé de la sauvegarde attend à côté au lieu de se perdre.
 const main=C.reunir(etat(DAKAR,{ecarts:{fajr:2}}),m);
 assert.deepEqual([main.methode,main.ecarts],['auto',{fajr:2}]);assert.deepEqual(heures(C.reprendre(main),j),heures(m,j));
 // Un nouveau réglage remplace l'ancien ; un relevé abîmé est nettoyé, valeur par valeur.
 assert.equal(C.adopter(q,j,{fajr:'06:30'},C.caler(q,j,{fajr:'06:30'})).mosquee.releve,undefined);
 assert.deepEqual(C.net({lieu:DAKAR,mosquee:{releve:{perso:{fajr:99,isha:'x',apres:60},ecarts:{fajr:99,isha:4,lune:3},asr:7}}}).mosquee.releve,{perso:{fajr:18,isha:17,apres:60},ecarts:{isha:4},asr:1});
 for(const x of [null,3,'x'])assert.equal('releve' in C.net({mosquee:{releve:x}}).mosquee,false);
});
test('en voyage : la règle des nuits claires et la correction de l’horloge attendent dans leur ville',()=>{
 const OSLO=lieu('Oslo','NO',59.91,10.75,'Europe/Oslo');
 for(const o of [{hautes:'repere'},{horloge:60}]){const e=etat(OSLO,o),r=C.demenager(C.demenager(e,DAKAR),OSLO);assert.deepEqual([r.hautes,r.horloge],[e.hautes,e.horloge])}
 // Au Maroc, l'heure légale est tenue par le calcul : une correction à la main n'y ferait que du mal.
 assert.equal(etat(lieu('Rabat','MA',34.02,-6.84,'Africa/Casablanca'),{horloge:-60}).horloge,0);
 assert.deepEqual([C.tenue({cc:'MA'}),C.tenue({cc:'EH'}),C.tenue({cc:'SN'}),C.tenue(null)],[true,true,false,false]);
});
test('un fuseau renommé depuis peu garde son heure sur un moteur plus ancien',()=>{
 const vrai=Intl.DateTimeFormat,refuse=new Set(['Europe/Kyiv','America/Nuuk','America/Coyhaique','America/Ciudad_Juarez']);
 Intl.DateTimeFormat=function(l,o){if(refuse.has(o?.timeZone))throw RangeError('inconnu');return new vrai(l,o)};
 try{
  assert.equal(C.unLieu(lieu('Kiev','UA',50.45,30.52,'Europe/Kyiv')).zone,'Europe/Kiev');assert.equal(C.unLieu(lieu('Nuuk','GL',64.18,-51.72,'America/Nuuk')).zone,'America/Godthab');
  assert.equal(C.unLieu(lieu('Coyhaique','CL',-45.57,-72.07,'America/Coyhaique')).zone,'America/Punta_Arenas');assert.equal(C.unLieu(lieu('Juárez','MX',31.72,-106.46,'America/Ciudad_Juarez')).zone,'America/Denver');
 }finally{Intl.DateTimeFormat=vrai}
 for(const z of ['__proto__','constructor','Nulle/Part',7])assert.equal(C.unLieu({lat:1,lon:1,zone:z}).zone,'');
 for(const cc of [['MA'],{toString:1,valueOf:1},'ma'])assert.equal(C.unLieu({lat:1,lon:1,cc}).cc,'');
});
test('la position se garde à un kilomètre près, sans déplacer une heure',()=>{
 const net=C.unLieu({nom:'Ici',cc:'SN',lat:14.693725,lon:-17.444061,zone:'Africa/Dakar',src:'gps'});
 assert.deepEqual([net.lat,net.lon,net.src],[14.69,-17.44,'gps']);
 const j=J('2026-12-26');
 heures(etat(DAKAR),j).forEach((h,i)=>assert.ok(Math.abs(ecart(h,heures(etat(net),j)[i]))<=1));
});
test('restaurer une sauvegarde : un appareil neuf reprend tout, un appareil réglé garde ce qu’il a',()=>{
 const TOUBA=lieu('Touba','SN',14.85,-15.883,'Africa/Dakar'),mosquee={methode:'mosquee',su:true,ecarts:{maghrib:3},mosquee:{nom:'Ma mosquée',h:{isha:{t:'21:00'}}}};
 const paris=etat(PARIS,{...mosquee,pays:TOUBA,cloches:{fajr:'reveil'}});
 assert.deepEqual(C.reunir(C.vide(),paris),paris);
 assert.deepEqual(C.reunir(paris,C.vide()),paris);
 for(const x of [null,'x',{lieu:{}},[]])assert.deepEqual(C.reunir(paris,x),paris);
 // À Dakar : les heures ne changent pas, les réglages de Paris attendent qu'on y retourne, et les rappels reviennent s'il n'y en avait aucun.
 const r=C.reunir(etat(DAKAR,{asr:2}),paris);
 assert.deepEqual([r.lieu.nom,r.methode,r.asr,r.cloches,r.pays.nom],['Dakar','auto',2,{fajr:'reveil'},'Touba']);
 // Rentré à Touba avec la sauvegarde faite à Paris : l'autre ville devient Paris, pas Touba une seconde fois ; une autre ville choisie ici reste.
 assert.deepEqual([C.reunir(etat(TOUBA),paris).pays.nom,C.reunir(etat(TOUBA,{pays:DAKAR}),paris).pays.nom],['Paris','Dakar']);
 assert.deepEqual(C.reunir(etat(DAKAR,{cloches:{isha:'doux'}}),paris).cloches,{isha:'doux'});
 assert.deepEqual(C.reunir(etat(DAKAR,{avance:{asr:10}}),paris).cloches,{});
 assert.deepEqual(r.gardes.map(g=>[g.lieu.nom,g.mosquee.nom,g.ecarts]),[['Paris','Ma mosquée',{maghrib:3}]]);
 assert.equal(C.demenager(r,PARIS).mosquee.nom,'Ma mosquée');
 // Deux fois la même sauvegarde ne double rien, et les réglages déjà faits dans cette ville l'emportent.
 assert.deepEqual(C.reunir(r,paris),r);
 for(const ici of [{methode:'perso',perso:{fajr:15,isha:15}},{methode:'lim',ecarts:{fajr:1}},{methode:'lim',mosquee:{nom:'Une autre',h:{}}}])
  assert.equal(C.reunir(etat(PARIS,ici),paris).methode,ici.methode);
 // « Laquelle est l'heure de ta mosquée ? » : la réponse, prise dans une liste, cède devant la mosquée relevée ; pas devant une autre convention.
 const repondu=C.reunir(etat(PARIS,{methode:'douze',su:true}),paris);
 assert.deepEqual([repondu.methode,repondu.mosquee,repondu.ecarts],['mosquee',paris.mosquee,paris.ecarts]);
 assert.equal(C.reunir(etat(PARIS,{methode:'douze',su:true}),etat(PARIS,{methode:'isna',su:true})).methode,'douze');
});
test('restaurer sur un téléphone neuf où l’on a déjà choisi sa ville : la mosquée et les rappels reviennent',()=>{
 const sauvee=etat(DAKAR,{methode:'mosquee',su:true,perso:{fajr:17,isha:16,apres:60},asr:2,hautes:'repere',ecarts:{maghrib:7},horloge:60,mosquee:{nom:'Mosquée du quartier',h:{dhuhr:{t:'14:15'},asr:{p:15}}},
  cloches:{fajr:'reveil',maghrib:'appel'},avance:{fajr:10},commun:{dhuhr:15},suhur:15,noms:'fr',enseigne:'Dahira'}),neuf=C.reunir(etat(lieu('Pikine','SN',14.7549,-17.3943,'Africa/Dakar')),sauvee);
 // Tout, sauf la ville choisie ici et la correction de l'horloge : elle répare un appareil, pas un lieu.
 assert.deepEqual(neuf,{...sauvee,lieu:neuf.lieu,horloge:0});assert.equal(neuf.lieu.nom,'Pikine');
 assert.equal(C.reunir(C.vide(),sauvee).horloge,0);
 // Ce qui est réglé ici reste, réglage par réglage.
 const deja=C.reunir(etat(DAKAR,{mosquee:{h:{dhuhr:{t:'14:00'}}},cloches:{isha:'doux'},suhur:5}),sauvee);
 assert.deepEqual([deja.mosquee,deja.cloches,deja.avance,deja.suhur,deja.methode],[{nom:'Mosquée du quartier',h:{dhuhr:{t:'14:00'},asr:{p:15}}},{isha:'doux'},{},5,'mosquee']);
 const regle=C.reunir(etat(DAKAR,{ecarts:{fajr:2}}),sauvee);
 assert.deepEqual([regle.methode,regle.ecarts,regle.mosquee.nom],['auto',{fajr:2},'Mosquée du quartier']);
 // Deux mosquées de la même ville ne se mélangent pas : celle d'ici garde ses heures.
 const autre=C.reunir(etat(DAKAR,{mosquee:{nom:'Une autre',h:{}}}),sauvee);
 assert.deepEqual([autre.methode,autre.ecarts,autre.mosquee,autre.asr],['auto',{},{nom:'Une autre',h:{}},1]);
 // La ville de la sauvegarde est rangée ici sans réglage : elle les retrouve aussi.
 const loin=C.reunir(etat(PARIS,{gardes:[{lieu:DAKAR,mosquee:{h:{isha:{p:5}}}}]}),sauvee);
 assert.deepEqual([loin.gardes.length,loin.gardes[0].methode,loin.gardes[0].mosquee.nom,loin.gardes[0].mosquee.h.isha],[1,'mosquee','Mosquée du quartier',{p:5}]);
});
test('sonner : seulement s’il y a de quoi',()=>{
 assert.equal(C.sonne(etat(DAKAR)),false);
 assert.equal(C.sonne(etat(DAKAR,{cloches:{isha:'doux'}})),true);assert.equal(C.sonne(etat(DAKAR,{avance:{asr:10}})),true);
 // Un rappel avant la prière en commun ne sert que si son heure est connue ; celle du vendredi compte pour le Dhuhr.
 assert.equal(C.sonne(etat(DAKAR,{commun:{dhuhr:15}})),false);
 assert.equal(C.sonne(etat(DAKAR,{commun:{dhuhr:15},mosquee:{h:{jumua:{t:'14:00'}}}})),true);
 assert.equal(C.sonne(etat(DAKAR,{commun:{asr:15},mosquee:{h:{jumua:{t:'14:00'}}}})),false);
});
test('la prière en commun : heure fixe, minutes après l’appel, vendredi, après minuit, trop tôt',()=>{
 const e=etat(DAKAR,{mosquee:{nom:'',h:{fajr:{p:20},dhuhr:{t:'14:15'},jumua:{t:'14:00'},asr:{t:'16:00'},isha:{t:'00:15'}}}}),x=d=>C.lignes(e,J(d)).map(l=>l.commun==null?null:C.dire(e,l.commun));
 assert.ok(C.vendredi(J('2026-12-25'))&&!C.vendredi(J('2026-12-26')));
 assert.deepEqual(x('2026-12-26'),['06:36',null,'14:15','16:00',null,'00:15']);
 assert.equal(x('2026-12-25')[2],'14:00');
 const l=C.lignes(e,J('2026-12-26'));
 assert.deepEqual(l.map(x=>x.tot),[false,false,false,true,false,false]);
 assert.equal(C.jourDe(e,l[5].commun),J('2026-12-27'));
 // Un Maghrib noté par erreur le matin n'est pas renvoyé au lendemain : il reste « à revoir ».
 const faux=C.lignes(etat(DAKAR,{mosquee:{h:{maghrib:{t:'06:30'}}}}),J('2026-12-26'))[4];
 assert.deepEqual([C.jourDe(e,faux.commun),faux.tot],[J('2026-12-26'),true]);
});
test('un Maghrib d’après minuit, l’été dans le Nord : la prière en commun et le réglage restent dans la bonne nuit',()=>{
 const e=etat(lieu('Reykjavik','IS',64.1355,-21.8954,'Atlantic/Reykjavik'),{mosquee:{h:{maghrib:{t:'00:10'}}}}),j=J('2027-06-21'),m=C.lignes(e,j)[4];
 assert.equal(C.dire(e,m.t),'00:04');assert.deepEqual([m.commun-m.t,m.tot],[6*MIN,false]);
 assert.deepEqual(C.caler(e,j,{maghrib:'00:04'}).maghrib,{sorte:'marge',ecart:0});
});
test('« Prière du vendredi » ne se dit que si son heure est notée ; une heure devenue trop tôt ne sonne pas',()=>{
 const ms=Date.parse('2026-12-25T06:30:00Z'),h={dhuhr:{t:'14:15'}},o={commun:{dhuhr:10},mosquee:{h}},e=etat(DAKAR,o),f=etat(DAKAR,{...o,mosquee:{h:{...h,jumua:{t:'14:00'}}}});
 assert.deepEqual([e,f].map(x=>C.rappels(x,ms,1).filter(r=>r.sorte==='commun').map(r=>[C.dire(x,r.pour),r.jumua])),[[['14:15',false]],[['14:00',true]]]);
 assert.match(C.agenda(e,ms,1).texte,/DESCRIPTION:En commun à 14:15/);assert.match(C.agenda(f,ms,1).texte,/DESCRIPTION:Prière du vendredi à 14:00/);
 assert.deepEqual([C.paquet(e,ms).jumua,C.paquet(f,ms).jumua],[undefined,1]);
 assert.match(C.texte(f,J('2026-12-25'),'x'),/Dhuhr · Tisbaar : 13:11 \(vendredi 14:00\)/);
 // Asr à 16:00, noté l'hiver : au printemps, son temps ne commence qu'après. Rien ne l'annonce plus.
 const t=etat(DAKAR,{commun:{asr:10},mosquee:{h:{asr:{t:'16:20'}}}}),mai=Date.parse('2026-12-26T06:30:00Z');
 assert.equal(C.lignes(t,J('2026-12-26'))[3].tot,true);assert.deepEqual(C.rappels(t,mai,1),[]);
 assert.ok(!/En commun/.test(C.agenda(t,mai,1).texte));assert.ok(!/en commun/.test(C.texte(t,J('2026-12-26'),'x')));assert.equal(C.paquet(t,mai,()=>false,3).c.slice(24,27),'---');
});
test('une autre mosquée ne reprend pas les heures en commun de la première, et un nom effacé reste effacé',()=>{
 const e=etat(DAKAR,{methode:'mosquee',mosquee:{nom:'Mosquée A',h:{dhuhr:{t:'13:30'},isha:{t:'20:15'}}}}),j=J('2026-12-26'),s={fajr:'06:16'},r=C.caler(e,j,s),avec=nom=>C.adopter(e,j,s,r,{nom}).mosquee;
 assert.deepEqual(avec('Mosquée B'),{nom:'Mosquée B',h:{}});assert.deepEqual(avec('Mosquée A').h,e.mosquee.h);
 assert.deepEqual(avec(''),{nom:'',h:e.mosquee.h});assert.equal(C.adopter(e,j,s,r).mosquee.nom,'Mosquée A');
});
test('en France aussi, l’heure de la prière en commun est proposée quand elle s’explique autant qu’un angle',()=>{
 const e=etat(PARIS),j=J('2026-12-26'),debut=C.minutes(heures(e,j)[5]);
 // Le Fajr de 07:13 est peut-être celui d'une mosquée à 18°, qui appelle à 06:48 et prie ensemble vingt-cinq minutes plus tard : on demande.
 for(const h of ['06:53','06:58','07:03','07:08','07:13','07:18'])assert.equal(C.caler(e,j,{fajr:h}).fajr.autre?.sorte,'commun',h);
 assert.equal(C.caler(e,j,{fajr:heures(e,j)[0]}).fajr.autre,undefined);
 for(const n of [10,15,20])assert.deepEqual(C.caler(e,j,{isha:C.heure(debut+n)}).isha.autre,{sorte:'commun'},String(n));
 assert.equal(C.caler(e,j,{isha:C.heure(debut+2)}).isha.autre,undefined);
 // Deux à quatre minutes après l'heure d'ici : une marge de prudence, qui se garde toute l'année ; pas une heure fixe, notée à part.
 const l=[PARIS,DAKAR,lieu('Tunis','TN',36.819,10.1658,'Africa/Tunis'),lieu('Karachi','PK',24.8608,67.0104,'Asia/Karachi'),lieu('Le Caire','EG',30.0626,31.2497,'Africa/Cairo')];
 for(const x of l)for(const jour of ['2026-12-26','2027-03-20'])for(const [cle,k] of [['fajr',0],['isha',5]])for(const n of [2,3,4]){
  const e=etat(x),j=J(jour),h=C.minutes(heures(e,j)[k])+n;
  assert.equal(C.caler(e,j,{[cle]:C.heure(h)})[cle].sorte,'angle',`${x.nom} ${jour} ${cle} +${n}`);
 }
});
test('les rappels : à l’appel, avant l’appel, avant la prière en commun, dans l’ordre',()=>{
 const e=etat(DAKAR,{cloches:{fajr:'reveil',maghrib:'appel'},avance:{fajr:20},commun:{dhuhr:10,isha:10},mosquee:{h:{dhuhr:{t:'14:15'}}}}),ms=Date.parse('2026-12-26T06:00:00Z'),r=C.rappels(e,ms,1);
 assert.deepEqual(r.map(x=>x.cle+' '+x.sorte+' '+C.dire(e,x.t)),['fajr appel 06:16','dhuhr commun 14:05','maghrib appel 18:49','fajr avant 05:57']);
 assert.equal(r[0].son,'reveil');assert.ok(r.every(x=>x.t>ms&&x.t<=ms+C.JOUR));
 assert.ok(C.sonne(e)&&!C.sonne(etat(DAKAR))&&!C.sonne(etat(DAKAR,{commun:{dhuhr:10}})));
 assert.deepEqual(C.rappels(C.vide(),ms,5),[]);
 // Trente jours francs depuis 6 h : le premier et le dernier rappel d'avant l'aube tombent hors de la fenêtre, d'un côté puis de l'autre.
 const n={};for(const x of C.rappels(e,ms,30))n[x.cle+' '+x.sorte]=(n[x.cle+' '+x.sorte]||0)+1;
 assert.deepEqual(n,{'fajr appel':30,'dhuhr commun':30,'maghrib appel':30,'fajr avant':29});
});

/* Ce que fait le téléphone de la chaîne reçue : la même lecture que PriereRegles.java. */
function depaqueter(p){
 const l=[];
 for(let k=0;k<p.h.length/30;k++)for(let i=0;i<6;i++){
  const a=k*30+i*5,m=parseInt(p.h.slice(a,a+3),36)+(p.depart+k-1)*1440;
  const c=i===1||!p.c?'---':p.c.slice(k*15+(i?i-1:0)*3,k*15+(i?i-1:0)*3+3);
  l.push({j:p.depart+k,cle:C.INSTANTS[i],t:m*MIN,min:(m+(parseInt(p.h.slice(a+3,a+5),36)-56)*15)%1440,commun:c==='---'?null:(parseInt(c,36)+(p.depart+k-1)*1440)*MIN});
 }
 return l;
}
test('le paquet confié à Android : un an d’heures, relu à l’identique, sous la limite du pont',()=>{
 const ms=Date.parse('2026-12-26T12:00:00Z'),ram=K.vide(),estRamadan=j=>K.hegire(j,ram)?.mois===9;
 for(const e of [etat(DAKAR,{mosquee:{nom:'Masjid',h:{dhuhr:{t:'14:15'},jumua:{t:'14:00'},isha:{p:15}}},cloches:{fajr:'reveil'}}),etat(PARIS,{methode:'isna'}),etat(MECQUE),etat(lieu('Kiritimati','KI',1.87,-157.4,'Pacific/Kiritimati')),
  etat(lieu('Honolulu','US',21.3,-157.86,'Pacific/Honolulu')),etat(lieu('Katmandou','NP',27.7172,85.324,'Asia/Kathmandu')),etat(lieu('Tromsø','NO',69.6492,18.9553,'Europe/Oslo')),etat(DAKAR,{horloge:60})]){
  const p=C.paquet(e,ms,estRamadan),l=depaqueter(p);
  assert.ok(JSON.stringify(p).length<24000);assert.match(p.h,/^[0-9a-z]+$/);assert.match(p.c,/^[0-9a-z-]*$/);
  assert.equal(l.length,C.JOURS_PAQUET*6);assert.equal(p.depart,C.jourDe(e,ms)-1);
  for(const x of l){
   const v=C.lignes(e,x.j,estRamadan(x.j)).find(y=>y.cle===x.cle);
   assert.equal(x.t,v.t);assert.equal(C.heure(x.min),C.dire(e,v.t),`${e.lieu.nom} ${x.cle}`);assert.equal(x.commun,v.commun);
  }
 }
 const p=C.paquet(etat(DAKAR,{cloches:{fajr:'reveil',maghrib:'doux'},avance:{asr:10},noms:'wo'}),ms);
 assert.deepEqual([p.noms,p.sons,p.avance,p.c],[['Fajar','Tisbaar','Tàkkusaan','Timis','Gee'],['reveil','','','doux',''],[0,0,10,0,0],'']);
 assert.equal(C.paquet(C.vide(),ms),null);
});
test('le paquet dit quelles heures sont estimées : un signe par jour, et rien si aucune ne l’est',()=>{
 const ms=Date.parse('2027-06-20T12:00:00Z'),e=etat(PARIS,{methode:'lim'}),p=C.paquet(e,ms);
 assert.equal(p.flou.length,C.JOURS_PAQUET);assert.match(p.flou,/^[0-9a-v]+$/);
 for(const k of [0,1,60,180,300]){const l=C.lignes(e,p.depart+k).filter(x=>x.cle!=='lever'),n=parseInt(p.flou[k],36);l.forEach((x,i)=>assert.equal(!!(n>>i&1),x.estime,`${k} ${x.cle}`))}
 assert.equal(parseInt(p.flou[1],36),17);assert.equal('flou' in C.paquet(etat(DAKAR),ms),false);
});
test('le paquet porte aussi la date lunaire de chaque jour, pour le widget, ou aucune',()=>{
 const ms=Date.parse('2026-12-26T12:00:00Z'),cal=K.vide(),e=etat(DAKAR),lune=j=>{const h=K.hegire(j,cal);return h&&{jour:h.jour,mois:h.mois}};
 const p=C.paquet(e,ms,()=>false,C.JOURS_PAQUET,lune,K.MOIS);
 assert.equal(p.lune.length,C.JOURS_PAQUET*2);assert.deepEqual(p.mois,K.MOIS);
 for(const k of [0,1,45,200,C.JOURS_PAQUET-1]){
  const h=K.hegire(p.depart+k,cal);
  assert.equal(parseInt(p.lune[2*k],36),h.jour);assert.equal(parseInt(p.lune[2*k+1],36),h.mois);
 }
 // Le 26 décembre 2026 est le 16 Rajab 1448.
 assert.equal(p.lune.slice(2,4),'g7');
 // Un mois qui peut commencer un jour plus tôt ou plus tard est marqué, douze plus haut : le widget écrira « ≈ 1er Ramadan ».
 const doute=C.paquet(e,ms,()=>false,30,j=>({...lune(j),doute:j-p.depart>10}),K.MOIS).lune;
 for(const k of [0,10,11,29]){const h=K.hegire(p.depart+k,cal);assert.equal(parseInt(doute[2*k+1],36),h.mois+(k>10?12:0),k)}
 // Un seul jour hors du calendrier, et le widget se passe de date lunaire plutôt que d'en montrer une fausse.
 const sans=C.paquet(e,ms,()=>false,30,j=>j===p.depart+29?null:lune(j),K.MOIS);
 assert.equal('lune' in sans,false);assert.equal('mois' in sans,false);
 assert.ok(Buffer.byteLength(JSON.stringify(p))<64e3);
});
test('l’agenda : des instants universels, des lignes courtes, un identifiant par prière',()=>{
 const e=etat(DAKAR,{mosquee:{h:{dhuhr:{t:'14:15'},jumua:{t:'14:00'}}}}),ms=Date.parse('2026-12-31T08:00:00Z'),a=C.agenda(e,ms,30,{cles:['fajr','dhuhr'],avant:10});
 assert.equal(a.n,59);
 const l=a.texte.split('\r\n'),depliee=a.texte.replace(/\r\n /g,'');
 assert.ok(l.every(x=>Buffer.byteLength(x)<=75));assert.ok(!a.texte.replace(/\r\n/g,'').includes('\n'));
 assert.equal(new Set(l.filter(x=>x.startsWith('UID:'))).size,59);
 assert.match(depliee,/DTSTART:20261231T131400Z\r\nDTEND:20261231T132400Z\r\nSUMMARY:Dhuhr · 13:14\r\n/);
 assert.match(depliee,/DESCRIPTION:Prière du vendredi à 14:00/);assert.match(depliee,/TRIGGER:-PT10M/);
 assert.equal((a.texte.match(/BEGIN:VEVENT/g)||[]).length,(a.texte.match(/END:VALARM/g)||[]).length);
 assert.match(C.agenda(e,ms,2).texte,/TRIGGER:PT0S/);
 // La ville n'y est écrite nulle part ; une heure estimée garde son signe.
 assert.ok(!/Dakar|LOCATION/.test(a.texte));
 assert.match(C.agenda(etat(PARIS,{methode:'lim'}),Date.parse('2027-06-21T00:00:00Z'),1).texte.replace(/\r\n /g,''),/SUMMARY:Isha · ≈ \d\d:\d\d/);
});
test('le message texte dit la ville, le jour, les heures et la convention',()=>{
 const e=etat(DAKAR,{mosquee:{h:{dhuhr:{t:'14:15'}}}}),t=C.texte(e,J('2026-12-26'),'Samedi 26 décembre 2026');
 assert.equal(t,'🕌 Heures de prière · Dakar\nSamedi 26 décembre 2026\n\nFajr · Fajar : 06:16\nLever : 07:32\nDhuhr · Tisbaar : 13:12 (en commun 14:15)\nAsr · Tàkkusaan : 16:24\nMaghrib · Timis : 18:49\nIsha · Gee : 20:01\n\nHeures calculées, convention : Ligue islamique mondiale');
 // Celui qui reçoit le message ne doit pas croire que c'est de sa mosquée qu'il s'agit.
 const m=C.net({...e,noms:'fr',methode:'mosquee'});
 assert.match(C.texte(m,J('2026-12-26'),'x'),/\nFajr : [\s\S]*\nHeures calculées, réglées sur une mosquée de la ville$/);
 assert.match(C.texte(C.net({...m,mosquee:{...m.mosquee,nom:'Masjid'}}),J('2026-12-26'),'x'),/réglées sur Masjid$/);
 assert.match(C.texte(etat(PARIS,{methode:'lim'}),J('2027-06-21'),'x'),/Isha · Gee : ≈ \d\d:\d\d/);
 // « Mes propres angles » : lesquels ? Celui qui lit doit pouvoir les retrouver.
 assert.match(C.texte(etat(PARIS,{methode:'perso',perso:{fajr:16,isha:15}}),J('2026-12-26'),'x'),/\nHeures calculées, angles choisis à la main : Fajr à 16°, Isha à 15°$/);
});
test('un an d’heures se calcule d’un trait',()=>{
 const e=etat(lieu('Touba','SN',14.85,-15.88,'Africa/Dakar')),t=process.hrtime.bigint();C.paquet(e,Date.parse('2026-12-26T12:00:00Z'));
 assert.ok(Number(process.hrtime.bigint()-t)/1e6<1500);
});
