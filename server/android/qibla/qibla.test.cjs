const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Q=require('./core.js');
// Valeurs de référence produites par GeographicLib, pygeomag (WMM 2025) et PyEphem : aucune ne vient de core.js.
const refs=JSON.parse(fs.readFileSync(path.join(__dirname,'references.json'),'utf8'));
const DAKAR={lat:14.694,lon:-17.444};
const sep=(a,[az,alt])=>Math.acos(Math.min(1,Q.sin(a.alt)*Q.sin(alt)+Q.cos(a.alt)*Q.cos(alt)*Q.cos(a.az-az)))*180/Math.PI;
const near=(a,b,d,m)=>assert.ok(Math.abs(a-b)<=d,`${m||''} ${a} au lieu de ${b}`);
const flat=(h,tilt=0)=>Q.fromEuler(-h,tilt,0);

test('Direction et distance de la Kaaba, contre GeographicLib',()=>{
  assert.ok(refs.length>=50);
  for(const r of refs){const g=Q.qibla(r);near(Q.turn(g.az,r.az),0,.001,r.nom||r.lat+','+r.lon);near(g.km,r.km,.02)}
  const g=Q.qibla(DAKAR);assert.equal(Math.round(g.az),74);assert.equal(Q.wind(g.az),'ENE');assert.equal(Math.round(g.km),6078);
});
test('Près du point opposé à la Kaaba, une réponse finie',()=>{
  const g=Q.qibla({lat:-21.42,lon:-140.17});assert.ok(Number.isFinite(g.az)&&g.km>19900);
  assert.equal(Q.qibla(Q.KAABA).km,0);
});
test('Champ magnétique, contre une autre écriture du modèle mondial',()=>{
  for(const r of refs){const m=Q.magnetic(r,r.ms);near(Q.turn(m.declination,r.dec),0,.01);near(m.inclination,r.inc,.01);near(m.total,r.f,.01)}
  assert.equal(Q.magnetic(DAKAR,Date.UTC(2031,0,1)).expired,true);
});
test('Soleil, lune, planètes et étoiles, contre PyEphem',()=>{
  const max={sun:.03,moon:.05,venus:.05,mars:.06,jupiter:.08,saturn:.1,sirius:.03,polaris:.02,spica:.02};
  const own={sun:Q.sun,moon:Q.moon,venus:(p,t)=>Q.planet('Vénus',p,t),mars:(p,t)=>Q.planet('Mars',p,t),jupiter:(p,t)=>Q.planet('Jupiter',p,t),saturn:(p,t)=>Q.planet('Saturne',p,t),sirius:(p,t)=>Q.star('Sirius',p,t),polaris:(p,t)=>Q.star('Polaire',p,t),spica:(p,t)=>Q.star('Spica',p,t)};
  for(const r of refs){for(const k in own)if(r[k][1]>1)assert.ok(sep(own[k](r,r.ms),r[k])<max[k],k+' '+r.lat+','+r.lon);near(Q.moon(r,r.ms).lit,r.lit,.01)}
});
test('Raṣd al-qibla : le soleil au-dessus de la Kaaba, puis à son opposé',()=>{
  const a=Q.rasd({lat:21,lon:40},Date.UTC(2027,0,20),2).map(x=>new Date(x.at).toISOString().slice(0,16));
  assert.deepEqual(a,['2027-05-28T09:17','2027-07-16T09:26']);
  assert.ok(Q.rasd({lat:-33.9,lon:151.2},Date.UTC(2027,0,20),3).every(x=>x.mode==='oppose'));
  // La veille et le lendemain, à la même heure, l'écart reste sous un degré.
  for(const p of [DAKAR,{lat:48.86,lon:2.35},{lat:-6.2,lon:106.8},{lat:24.47,lon:39.61},{lat:34.05,lon:-118.24}])for(const r of Q.rasd(p,Date.UTC(2027,0,20),3))for(const d of [-1,0,1]){
    const axis=Q.qibla(p).az+(r.mode==='oppose'?180:0);near(Q.turn(axis,Q.sun(p,r.at+d*864e5).az),0,1,'raṣd');
  }
});
test('Moments du jour : le soleil est vraiment dans l’axe annoncé',()=>{
  const add={devant:0,droite:90,derriere:180,gauche:-90};let n=0;
  for(const p of [DAKAR,{lat:48.86,lon:2.35},{lat:-6.2,lon:106.8},{lat:40.71,lon:-74},{lat:-33.92,lon:18.42}])for(const m of [0,3,6,9]){
    const a=Date.UTC(2027,m,12);
    for(const x of Q.sunMoments(p,a,a+864e5)){n++;const s=Q.sun(p,x.at);near(Q.turn(Q.qibla(p).az+add[x.side],s.az),0,.05);assert.ok(s.alt>3.9)}
  }
  assert.ok(n>20,'trop peu de moments : '+n);
  const h=Q.sunHours(DAKAR,Date.UTC(2026,11,24),Date.UTC(2026,11,25));
  assert.equal(new Date(h.rise).toISOString().slice(11,16),'07:31');assert.equal(new Date(h.set).toISOString().slice(11,16),'18:47');
});
test('La nuit, seulement des astres visibles, le plus proche de la Kaaba d’abord',()=>{
  assert.deepEqual(Q.nightSky(DAKAR,Date.UTC(2026,11,24,13),74),[]);
  const s=Q.nightSky(DAKAR,Date.UTC(2026,11,24,21),74);assert.ok(s.length>4);
  for(let i=1;i<s.length;i++)assert.ok(Math.abs(s[i-1].off)<=Math.abs(s[i].off));
  assert.ok(s.every(x=>x.alt>8&&x.alt<72));
});
test('Cap de l’appareil : à plat, incliné, debout, et selon la rotation de l’écran',()=>{
  for(const h of [0,74,180,275])for(const t of [0,20,44,60,88])near(Q.turn(Q.pose(flat(h,t)).heading,h),0,.001,'cap '+h+' incl. '+t);
  assert.equal(Q.pose(flat(10,80)).upright,true);assert.equal(Q.pose(flat(10,10)).upright,false);
  // Tablette tournée : le haut de l'écran n'est plus le haut de l'appareil.
  near(Q.turn(Q.pose(flat(30),90).heading,120),0,.001);near(Q.turn(Q.pose(flat(30),180).heading,210),0,.001);near(Q.turn(Q.pose(flat(30),270).heading,300),0,.001);
  near(Q.pose(flat(0,110)).pitch,20,.001);near(Q.pose(flat(0,0)).tilt,0,.001);
});
test('Corriger le nord décale le cap, sans toucher l’inclinaison',()=>{
  const q=flat(80,35);near(Q.pose(Q.yaw(q,-5.7)).heading,74.3,.001);near(Q.pose(Q.yaw(q,-5.7)).tilt,Q.pose(q).tilt,1e-6);
  near(Q.pose(Q.blend(flat(350),flat(10),.5)).heading%360,0,.001);
});
test('Vue RA : une direction visée tombe au centre, à droite si elle est à droite',()=>{
  const c=Q.project(flat(74,90),0,74,0,60,45);near(c.x,0,1e-6);near(c.y,0,1e-6);
  assert.ok(Q.project(flat(74,90),0,84,0,60,45).x>0);near(Q.project(flat(74,90),0,104,0,60,45).x,1,1e-6);
  assert.ok(Q.project(flat(74,90),0,74,10,60,45).y<0);assert.equal(Q.project(flat(74,90),0,254,0,60,45),null);
  // Même scène, tablette couchée.
  const land=Q.fromEuler(-74,90,0),roll=Q.unit([land[0],land[1],land[2],land[3]]);assert.ok(Q.project(roll,90,74,10,60,45));
});
test('Précision annoncée : le métal, un mauvais calibrage et l’âge du calage la dégradent',()=>{
  const m=Q.magnetic(DAKAR,Date.UTC(2026,11,24)),good=Q.compassError({status:3,estimate:4,field:m.total,expected:m});
  assert.ok(good.deg<5&&good.cause==='');
  const metal=Q.compassError({status:3,estimate:4,field:m.total+20,expected:m});assert.equal(metal.cause,'metal');assert.ok(metal.deg>25);
  assert.equal(Q.compassError({status:0,expected:m,field:m.total}).cause,'calibrage');
  assert.ok(Q.lockError(0,0)<2&&Q.lockError(0,600000)>5);
  assert.deepEqual([2,6,12,30].map(Q.grade),['Optimale','Bonne','Moyenne','Faible']);
});
test('Marche : direction du GPS seulement si elle est assez longue et droite',()=>{
  const line=(n,step,wobble=0)=>Array.from({length:n},(_,i)=>({...Q.destination(DAKAR,120+(i%2?wobble:0),i*step/111195),acc:4}));
  assert.equal(Q.walk(line(2,3)).ready,false);
  const w=Q.walk(line(9,5));assert.equal(w.ready,true);near(w.az,120,.5);
  assert.equal(Q.walk([{...DAKAR,acc:80},{...DAKAR,acc:90}]),null);
});
test('Lieux : recherche sans accents, ville la plus proche, trajet',()=>{
  const list=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8')));
  assert.ok(list.length>30000&&list.every(p=>Q.valid(p)&&p.name&&p.zone));
  assert.equal(Q.searchPlaces(list,'touba')[0].cc,'SN');assert.equal(Q.searchPlaces(list,'thies')[0].name,'Thiès');
  assert.equal(Q.searchPlaces(list,'saint louis')[0].cc!==undefined,true);assert.equal(Q.searchPlaces(list,'mecque')[0].name,'La Mecque');
  assert.equal(Q.nearest(list,{lat:14.862,lon:-15.875}).name,'Touba');assert.equal(Q.nearest(list,{lat:-45,lon:-130}),null);
  const way=Q.along(list,DAKAR);assert.ok(way.length>=3);
  // Distance réelle à la ligne, mesurée point par point : aucune ville annoncée n'en est loin.
  const line=Array.from({length:1200},(_,i)=>Q.destination(DAKAR,Q.sphere(DAKAR,Q.KAABA).az,i*.0456));
  for(const c of way)assert.ok(Math.min(...line.map(p=>Q.sphere(p,c).km))<110,c.name);
  assert.deepEqual(way.map(x=>x.km),way.map(x=>x.km).sort((a,b)=>a-b));
});
test('Lieux du Sénégal : orthographes courantes, quartiers, homonymes',()=>{
  const list=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8'))),first=q=>Q.searchPlaces(list,q)[0];
  for(const [typed,name,by] of [['mbacke','Mbacké',''],['darou mousty','Darou Mousty',''],['porokhane','Porokhane',''],['saly','Saly',''],['yoff','Dakar','Yoff'],['ouakam','Dakar','Ouakam'],
    ['medina baye','Kaolack','Médina Baye'],['leona niassene','Kaolack','Léona Niassène'],['tivaouane peulh','Niaga Peul','Tivaouane Peulh'],['keur massar sud','Keur Massar','Keur Massar Sud'],
    ['medina','Médine','Medina'],['mecca','La Mecque','Mecca']]){
    const p=first(typed);assert.equal(p.name,name,typed);assert.equal(Q.known(p,typed),by,typed);
  }
  assert.equal(Q.known(first('touba'),'touba'),'');assert.ok(Q.sphere(first('mbacke'),{lat:14.803,lon:-15.910}).km<4);
  // Deux villages du même nom : chacun se reconnaît à la ville la plus proche ; une grande ville n'en a pas besoin.
  const same=Q.searchPlaces(list,'toubacouta',14).filter(p=>p.name==='Toubacouta'),near=same.map(p=>Q.landmark(list,p,same));
  assert.ok(same.length>1&&near.every(x=>x&&x.km>0)&&new Set(near.map(x=>x.name)).size===near.length,JSON.stringify(near));
  assert.equal(Q.landmark(list,first('dakar'),[]),null);
  // Le petit mot devant un nom de ville : il s'élide, ou se contracte, comme on le dit.
  const mots={'Évreux':'près d’Évreux','Touba':'près de Touba','Le Mans':'près du Mans','Les Ulis':'près des Ulis','La Rochelle':'près de La Rochelle',Yoff:'près de Yoff',Yvetot:'près d’Yvetot',Ouakam:'près de Ouakam',Oujda:'près d’Oujda','Hyères':'près d’Hyères',Hammamet:'près de Hammamet','Lens':'près de Lens'};
  for(const [name,dit] of Object.entries(mots))assert.equal(Q.near({name,cc:'FR'}),dit);
  assert.equal(Q.near({name:'Le Mars',cc:'US'}),'près de Le Mars');
  // Aucun village n'est répété à côté de lui-même.
  const sn=list.filter(p=>p.cc==='SN'),seen=new Map();assert.ok(sn.length>1000);
  for(const p of sn){const k=Q.plain(p.name);for(const q of seen.get(k)||[])assert.ok(Q.sphere(p,q).km>4,p.name);seen.set(k,[...seen.get(k)||[],p])}
});
test('Lieux : le nom écrit sur place, abrégé, sans accents ni espaces',()=>{
  const list=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8'))),first=q=>Q.searchPlaces(list,q)[0];
  for(const [typed,name,cc,by=''] of [['st louis','Saint-Louis','SN'],['st denis','Saint-Denis','RE'],['st etienne','Saint-Étienne','FR'],['ndjamena',"N'Djaména",'TD'],['xian',"Xi'an",'CN'],
    ['sacre coeur','Dakar','SN','Sacré-Cœur'],['tromso','Tromsø','NO'],['diyarbakir','Diyarbakır','TR'],['wroclaw','Wrocław','PL'],['lodz','Łódź','PL'],['lyon 3e','Lyon 03','FR'],['paris 18e','Paris 18 Buttes-Montmartre','FR'],
    ['milano','Milan','IT','Milano'],['roma','Rome','IT','Roma'],['torino','Turin','IT','Torino'],['lisboa','Lisbonne','PT','Lisboa'],['wien','Vienne','AT','Wien'],['dunkerque','Dunkerque','FR'],['bassorah','Bassorah','IQ'],
    ['al quds','Jérusalem','IL','Al-Quds'],['hanoi','Hanoï','VN'],['kafr el cheikh','Kafr el-Cheikh','EG'],['bethleem','Bethléem','PS'],['djerba','Houmt Souk','TN','Djerba'],['doubai','Dubaï','AE','Doubaï'],['ypres','Ieper','BE','Ypres'],['keurmassar','Keur Massar','SN']]){
    const p=first(typed);assert.ok(p,typed);assert.equal(p.name,name,typed);assert.equal(p.cc,cc,typed);assert.equal(Q.known(p,typed),by,typed);
  }
  // Un nombre se lit en entier : le 1er arrondissement passe avant le 15e, et chacun n'est écrit qu'une fois.
  for(const [typed,name] of [['paris 1','Paris 01 Louvre'],['paris 1er','Paris 01 Louvre'],['Paris 2e','Paris 02 Bourse'],['marseille 1','Marseille 01']])assert.equal(first(typed).name,name,typed);
  assert.deepEqual(Q.searchPlaces(list,'paris 10e').map(p=>p.name),['Paris 10 Entrepôt']);
});
test('Lieux du Sénégal : les communes, sous leur nom officiel',()=>{
  const list=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8'))),first=q=>Q.searchPlaces(list,q)[0];
  for(const [typed,name,lat,lon] of [['gandon','Gandon',15.96,-16.45],['ngoundiane','Ngoundiane',14.75,-16.73],['taiba ndiaye','Taïba Ndiaye',15.03,-16.88],['mont rolland','Mont-Rolland',14.92,-16.99],['cherif lo','Chérif Lo',14.94,-16.8],
    ['dionewar','Dionewar',13.89,-16.73],['ndangalma','Ndangalma',14.72,-16.57],['touba toul','Touba Toul',14.83,-16.65],['khelcom birane','Khelcom Birane',14.22,-16.07],['mbacke cadior','Mbacké Cadior',15.11,-16.19],
    ['bambilor','Bambylor',14.8,-17.18],['saly portudal','Saly',14.44,-17.01],['maka coulibantang','Makacolibantang',13.67,-14.3],['dakar plateau','Dakar',14.69,-17.44],['pikine est','Pikine',14.76,-17.39],['thies ouest','Thiès',14.79,-16.93]]){
    const p=first(typed);assert.ok(p,typed);assert.equal(p.name,name,typed);assert.equal(p.cc,'SN',typed);assert.equal(p.zone,'Africa/Dakar');assert.ok(Q.sphere(p,{lat,lon}).km<12,`${typed} : ${p.lat}, ${p.lon}`);
  }
  // Le foyer de Médina Gounass passe avant le quartier du même nom, à Guédiawaye.
  assert.deepEqual(Q.searchPlaces(list,'medina gounass').map(p=>p.name),['Médina Gounass','Guédiawaye']);
  // Toutes les communes ajoutées sont là, sans exception.
  const rows=fs.readFileSync(path.join(__dirname,'communes.tsv'),'utf8').split('\n').filter(x=>x&&x[0]!=='#').map(x=>x.split('\t'));assert.ok(rows.length>250);
  for(const [name,lat,lon] of rows)assert.ok(list.some(p=>p.cc==='SN'&&p.name===name&&Math.abs(p.lat-lat)<.002&&Math.abs(p.lon-lon)<.002),name);
  // Deux Mlomp : la grande ville voisine est la même, une plus petite les distingue.
  const mlomp=Q.searchPlaces(list,'mlomp').filter(p=>p.name==='Mlomp'),by=mlomp.map(p=>Q.landmark(list,p,mlomp).name);
  assert.equal(mlomp.length,2);assert.equal(new Set(by).size,2,by.join());assert.ok(by.includes('Oussouye'));
});
test('Lieux : un fuseau juste, même là où la liste d’origine se trompe',()=>{
  const list=Q.readPlaces(JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8')));
  for(const [cc,zone,lat,lon] of [['US','America/Indiana/Vincennes',38.677,-87.529],['BR','America/Manaus',-2.186,-56.713],['MX','America/Bahia_Banderas',20.764,-105.228],['MN','Asia/Ulaanbaatar',47.742,96.844],['MN','Asia/Ulaanbaatar',46.372,96.258],
    ['MX','America/Matamoros',25.985,-98.09],['MX','America/Matamoros',25.673,-97.813],['MX','America/Matamoros',26.398,-99.029],['MX','America/Matamoros',28.421,-100.766],['MX','America/Matamoros',28.341,-100.851]]){
    const p=list.find(x=>x.cc===cc&&Math.abs(x.lat-lat)<.002&&Math.abs(x.lon-lon)<.002);assert.ok(p,`${cc} ${lat}`);assert.equal(p.zone,zone,p.name);
  }
  for(const z of new Set(list.map(p=>p.zone)))assert.doesNotThrow(()=>new Intl.DateTimeFormat('fr',{timeZone:z}),z);
  // Un téléphone plus ancien ne connaît pas encore les noms récents : le lieu garde des heures justes, sous l'ancien nom.
  const vrai=Intl.DateTimeFormat,data=JSON.parse(fs.readFileSync(path.join(__dirname,'lieux.json'),'utf8')),neufs=/Kyiv|Nuuk|Ciudad_Juarez|Coyhaique/;
  Intl.DateTimeFormat=function(l,o){if(neufs.test(o?.timeZone||''))throw new RangeError('fuseau inconnu');return new vrai(l,o)};
  try{const vieux=Q.readPlaces(data);assert.ok(vieux.every(p=>p.zone&&!neufs.test(p.zone)));assert.equal(vieux.find(p=>p.cc==='UA'&&p.rank>60).zone,'Europe/Kiev')}finally{Intl.DateTimeFormat=vrai}
});
test('Carte : tracés valides, pas de point hors du globe',()=>{
  const w=JSON.parse(fs.readFileSync(path.join(__dirname,'monde.json'),'utf8'));
  const check=r=>{let x=0,y=0;assert.equal(r.length%2,0);for(let i=0;i<r.length;i+=2){x+=r[i];y+=r[i+1];assert.ok(Math.abs(x)<=18000&&Math.abs(y)<=9000)}return [x,y]};
  assert.ok(w.terres.length>400);
  for(const p of w.terres)for(const r of p){const end=check(r);assert.deepEqual(end,[r[0],r[1]])}
  w.frontieres.forEach(check);
});
