const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const KC=require('./commun.js'),B=require('./bornes.json'),D=require('./decoupages.js').make(B),QR=require('./qr.js'),M=require('./moteur.js'),A=require('./affiche.js');
const SITE=path.join(__dirname,'../../../docs/k'),jeton=x=>String(x).padEnd(24,'_'),T0=Date.UTC(2026,11,24,20);
const NOMBRES={manzil:7,juz:30,hizb:60,sourate:114,nisf:120,rub:240,page:604,thumn:480};
let graine=7;const alea=()=>(graine=graine*48271%2147483647)/2147483647,pris=n=>Math.floor(alea()*n);
const nouveau=(o={})=>M.creer({admin:jeton('chef'),t:'Kamil du Daara',r:'h',m:'juz',s:D.debuts(o.r||'h',o.m||'juz',12),g:1,...o},T0,alea);
const plein=(K,m)=>{for(const r of K.rd){assert.equal(r.p[0].a,1,m);assert.equal(r.p.at(-1).b,KC.TOTAL[K.r],m);r.p.forEach((x,i)=>{assert.ok(x.a<=x.b,m);if(i)assert.equal(x.a,r.p[i-1].b+1,m)})}};

test('Chaque découpage couvre tout le Coran, sans trou ni chevauchement',()=>{
  assert.deepEqual(D.modes('h'),['manzil','juz','hizb','sourate','nisf','rub','page','carte']);
  assert.deepEqual(D.modes('w'),['manzil','juz','hizb','sourate','nisf','rub','page','thumn','carte']);
  for(const r of['h','w'])for(const m of D.modes(r)){
    const s=D.debuts(r,m,33);assert.equal(s.length,NOMBRES[m]||33,r+m);assert.equal(s[0],1);
    s.forEach((x,i)=>assert.ok(Number.isInteger(x)&&x<=KC.TOTAL[r]&&(!i||x>s[i-1]),r+m+i));
    plein(nouveau({r,m,s}),r+m);
  }
  assert.throws(()=>D.debuts('h','thumn'));for(const n of[0,1,1001,2.5])assert.throws(()=>D.debuts('h','carte',n));
});
test('Bornes connues des juz, hizb, manzil et pages',()=>{
  const dit=(r,m,u)=>{const s=D.debuts(r,m);return KC.portee(r,s[u-1],(s[u]||KC.TOTAL[r]+1)-1).exact};
  assert.equal(dit('h','juz',1),'1:1 → 2:141');assert.equal(dit('h','juz',14),'15:1 → 16:128');assert.equal(dit('h','juz',30),'78:1 → 114:6');
  assert.equal(dit('h','hizb',2),'2:75 → 2:141');assert.equal(dit('h','hizb',60),'87:1 → 114:6');assert.equal(dit('h','rub',2),'2:26 → 2:43');
  assert.equal(dit('h','manzil',7),'50:1 → 114:6');assert.equal(dit('h','page',604),'112:1 → 114:6');assert.equal(dit('h','page',2),'2:1 → 2:5');
  assert.equal(KC.COMPTE.h.reduce((a,b)=>a+b),6236);assert.equal(KC.COMPTE.w.reduce((a,b)=>a+b),6214);
  const p=KC.portee('h',...[D.debuts('h','juz')[13],D.debuts('h','juz')[14]-1]);assert.equal(p.noms,'Al-Hijr → An-Nahl');assert.equal(p.detail,'Sourates 15 à 16');
});
test('Parts à la carte : équilibrées, et jamais plus d’un verset d’écart avec la part idéale',()=>{
  for(const r of['h','w'])for(const n of[2,3,15,50,200]){
    const s=D.debuts(r,'carte',n),ideal=KC.poids(r,1,KC.TOTAL[r])/n;let fait=0;
    s.forEach((a,i)=>{const b=(s[i+1]||KC.TOTAL[r]+1)-1;fait+=KC.poids(r,a,b);assert.ok(Math.abs(fait-ideal*(i+1))<=Math.max(KC.poids(r,b,b),KC.poids(r,Math.min(b+1,KC.TOTAL[r]),Math.min(b+1,KC.TOTAL[r])))+1,`${r} ${n} ${i}`)});
  }
  assert.equal(D.debuts('h','carte',1000).length,1000);
  for(const[n,m]of[[3,'juz'],[30,'juz'],[31,'hizb'],[100,'nisf'],[240,'rub'],[500,'page'],[9000,'page']])assert.equal(D.conseil('h',n),m,n);
});
test('Textes servis : complets, dans l’ordre, un fichier par hizb',()=>{
  const empreinte={h:'',w:''};
  for(const r of['h','w']){
    const h=crypto.createHash('sha256');let i=1;
    for(let f=1;f<=60;f++){
      assert.equal(KC.HIZB[r][f-1],i,r+f);
      const t=fs.readFileSync(path.join(SITE,`t/${r}${String(f).padStart(2,'0')}.txt`),'utf8');h.update(t);i+=t.replace(/\n$/,'').split('\n').length;
    }
    assert.equal(i-1,KC.TOTAL[r]);empreinte[r]=h.digest('hex').slice(0,16);
  }
  // Empreintes relevées après la comparaison décrite dans SOURCES.md : un seul signe changé et l'essai échoue.
  assert.deepEqual(empreinte,{h:'ca22bd3de8ba1eaa',w:'db2ee65e8d3ea7f6'});
});
test('Page des participants : moins de 40 ko transmis, aucune adresse étrangère',()=>{
  const html=fs.readFileSync(path.join(SITE,'index.html'),'utf8');assert.ok(zlib.gzipSync(html,{level:9}).length<30000);
  const hotes=new Set([...html.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map(x=>x[1]));
  assert.deepEqual([...hotes].filter(h=>!/^(www\.w3\.org|bayeousmane1\.github\.io|tanzil\.net|[a-z]{20}\.supabase\.co)$/.test(h)),[]);
  assert.doesNotMatch(html,/sb_secret_|service_role|localStorage\.clear/);
});
test('Codes QR : identiques à ceux d’une autre bibliothèque',()=>{
  const h=t=>crypto.createHash('sha256').update(QR.make(t).map(l=>l.map(Number).join('')).join('/')).digest('hex').slice(0,16);
  for(const[t,e]of[['https://bayeousmane1.github.io/turath/k/#HCWHQH','f5bb3c7d9a37c7af'],['https://bayeousmane1.github.io/turath/k/#HCWHQH/14','e8cf0c01d882876d'],
    ['http://192.168.43.1:8080/#HCWHQH','66ce5d5932e198a1'],['WIFI:T:WPA;S:AndroidShare_4821;P:q7m2kz84tw;;','7ba7c46378fa7b42'],['HTTP://192.168.43.1:8080/','a3d14544e5c91630']])assert.equal(h(t),e,t);
});
test('Une part libre ne se prend qu’une fois',()=>{
  const K=nouveau(),a=K.s[13];
  assert.deepEqual(M.agir(K,'take',{c:K.c,dev:jeton('awa'),q:'1',n:1,a},T0).part,[1,a,K.s[14]-1]);
  assert.equal(M.agir(K,'take',{c:K.c,dev:jeton('modou'),q:'1',n:1,a},T0).e,'taken');
  assert.deepEqual(M.agir(K,'take',{c:K.c,dev:jeton('awa'),q:'1',n:1,a},T0).part,[1,a,K.s[14]-1],'même demande renvoyée : même part');
  const vus=new Set();for(let i=0;i<29;i++)vus.add(M.agir(K,'take',{c:K.c,dev:jeton('t'+i),q:'q'},T0,alea).part[1]);
  assert.equal(vus.size,29);assert.ok(!vus.has(a));assert.equal(M.agir(K,'take',{c:K.c,dev:jeton('retard'),q:'q'},T0).e,'none');
  assert.equal(M.agir(K,'take',{c:'AAAAAA',dev:jeton('awa'),q:'2'},T0).e,'code');assert.equal(M.agir(K,'take',{c:K.c,dev:'court',q:'2'},T0).e,'bad');
});
test('Relais au verset près, reprise, retour en arrière et boucle',()=>{
  const K=nouveau({g:2}),awa={c:K.c,dev:jeton('awa')},[n,a,b]=M.agir(K,'take',{...awa,q:'1',n:1,a:1},T0).part;
  assert.equal(M.agir(K,'done',{c:K.c,dev:jeton('autre'),n,a,b},T0).e,'lost');
  const v=M.agir(K,'back',{...awa,n,a,at:50},T0+6e5);assert.equal(v.rd[0][2].slice(0,2),'20');plein(K,'relais');
  assert.deepEqual(M.agir(K,'take',{c:K.c,dev:jeton('modou'),q:'1',n:1,a:51},T0).part,[1,51,b]);
  assert.ok(!M.agir(K,'undo',{...awa,n,a,b:50},T0+7e5).e);assert.equal(M.agir(K,'undo',{...awa,n,a,b:50},T0+9e6).e,'lost');
  M.agir(K,'done',{...awa,n,a,b:50},T0+8e5);M.agir(K,'done',{c:K.c,dev:jeton('modou'),n,a:51,b},T0+9e5);
  for(let i=1;i<30;i++){const[x,y,z]=M.agir(K,'take',{c:K.c,dev:jeton('t'+i),q:'q'+i},T0+1e6,alea).part;assert.equal(x,1);M.agir(K,'done',{c:K.c,dev:jeton('t'+i),n:x,a:y,b:z},T0+2e6)}
  assert.equal(K.rd.length,2,'le deuxième tour s’ouvre dès que le premier est distribué');
  const e=KC.fusion(null,M.agir(K,'state',{c:K.c},T0+2e6));assert.equal(e.k,1);assert.equal(KC.tour(e,2).finis,0);
});
test('Clôture : prénoms et téléphones effacés, totaux gardés',()=>{
  const K=nouveau(),p=M.agir(K,'take',{c:K.c,dev:jeton('awa'),nom:'Awa',q:'1'},T0).part;M.agir(K,'done',{c:K.c,dev:jeton('awa'),n:p[0],a:p[1],b:p[2]},T0);
  assert.equal(M.agir(K,'close',{c:K.c,admin:jeton('faux')},T0).e,'admin');
  const r=M.agir(K,'close',{c:K.c,admin:jeton('chef')},T0);assert.equal(r.z,1);assert.equal(r.lec,1);
  assert.doesNotMatch(JSON.stringify(K),/Awa|awa_/);assert.equal(M.agir(K,'take',{c:K.c,dev:jeton('b'),q:'2'},T0).e,'closed');
});
test('Six mille gestes au hasard : jamais de trou, jamais deux lecteurs sur un verset',()=>{
  for(let s=0;s<20;s++){
    const r=s%2?'w':'h',K=nouveau({r,m:'carte',s:D.debuts(r,'carte',2+pris(20)),g:pris(4)}),gens=['a','b','c','d'].map(jeton);
    for(let i=0;i<300;i++){
      const t=T0+i*6e4,y=K.rd[pris(K.rd.length)],x=y.p[pris(y.p.length)],dev=gens[pris(4)],q={c:K.c,n:y.n,a:x.a,b:x.b};
      const[g,d]=[['take',{dev,q:'q'+i}],['take',{dev,q:'q'+i}],['done',{dev}],['back',{dev,at:alea()<.6?x.a+pris(x.b-x.a+1):undefined}],['undo',{dev}],['mark',{admin:K.admin,st:pris(3)}],['cut',{admin:K.admin,s:[x.a+1,x.b]}],['give',{admin:K.admin,nom:'Awa'}],['free',{admin:K.admin,min:30}]][pris(9)];
      M.agir(K,g,g==='take'&&alea()<.5?{c:K.c,...d}:{...q,...d},t,alea);
    }
    plein(K,'scénario '+s);
    const e=KC.fusion(null,M.agir(K,'state',{c:K.c},T0));for(const[n]of e.rd){const c=KC.tour(e,n);assert.equal(c.cases.length,K.s.length);assert.ok(c.pct<100||c.finis===c.total)}
  }
});
test('Titres refusés : adresses web, vides, caractères de contrôle neutralisés',()=>{
  for(const t of['','x','voir https://exemple.org','www.exemple.org','exemple.com/abc'])assert.equal(nouveau({t}).e,'bad',t);
  assert.equal(nouveau({t:'  Grand\u202e  Kamil\n'}).t,'Grand Kamil');
  for(const s of[[2,5],[1,1],[1,9,5],[1,7000],[1],[1,2.5]])assert.equal(nouveau({s}).e,'bad',String(s));
});
test('Affiche : titre coupé proprement, texte échappé, lien exact dans le QR',()=>{
  assert.deepEqual(A.lignes('Grand Kamil du Daara de Touba, veille du Magal',22),['Grand Kamil du Daara','de Touba, veille du','Magal']);
  const lien='https://bayeousmane1.github.io/turath/k/#HCWHQH',svg=A.affiche({titre:'Daara <b> & "co"',sous:'Riwaya Hafs',lien,adresse:'bayeousmane1.github.io/turath/k',code:'HCWHQH'});
  assert.doesNotMatch(svg,/<b>|& "/);assert.ok(svg.includes(QR.svg(lien).match(/ d="([^"]{200,})"/)[1]));
});
