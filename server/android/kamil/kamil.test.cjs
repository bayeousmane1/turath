const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const KC=require('./commun.js'),B=require('./bornes.json'),D=require('./decoupages.js').make(B),QR=require('./qr.js'),M=require('./moteur.js'),A=require('./affiche.js'),BL=require('./bilan.js');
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
test('Clôture : noms et téléphones effacés, totaux gardés',()=>{
  const K=nouveau(),p=M.agir(K,'take',{c:K.c,dev:jeton('awa'),nom:'Awa',q:'1'},T0).part;M.agir(K,'done',{c:K.c,dev:jeton('awa'),n:p[0],a:p[1],b:p[2]},T0);
  assert.equal(M.agir(K,'close',{c:K.c,admin:jeton('faux')},T0).e,'admin');
  const r=M.agir(K,'close',{c:K.c,admin:jeton('chef')},T0);assert.equal(r.z,1);assert.equal(r.lec,1);
  assert.doesNotMatch(JSON.stringify(K),/Awa|awa_/);assert.equal(M.agir(K,'take',{c:K.c,dev:jeton('b'),q:'2'},T0).e,'closed');
});
test('Noms : demandés une fois, vus du seul organisateur, effacés à la clôture',()=>{
  const K=nouveau({i:2}),chef={c:K.c,admin:jeton('chef')},awa={c:K.c,dev:jeton('awa')},suivi=(x={},t=T0)=>M.agir(K,'state',{...chef,d:1,p:0,...x},t);
  assert.equal(M.agir(K,'take',{...awa,q:'1'},T0).e,'nom');assert.equal(M.agir(K,'take',{...awa,q:'1',nom:'A'},T0).e,'nom');assert.equal(M.agir(K,'take',{...awa,q:'1',nom:'www.exemple.org'},T0).e,'nom');
  const r=M.agir(K,'take',{...awa,q:'1',nom:' Awa  Ndiaye ',tel:'+221 77 123 45 67'},T0);assert.equal(r.no,1);assert.doesNotMatch(JSON.stringify(r),/Awa|77123/);
  assert.deepEqual(suivi({},T0+5000).gens,[[1,'Awa Ndiaye','+221771234567',5,5,-1,0,-1]]);assert.equal(suivi({p:undefined}).gens,undefined);
  assert.equal(M.agir(K,'take',{...awa,q:'2'},T0).e,undefined,'le nom reste connu');
  M.agir(K,'edit',{...chef,i:1},T0);assert.doesNotMatch(JSON.stringify(K),/77123/);
  M.agir(K,'close',chef,T0);assert.doesNotMatch(JSON.stringify(K),/Awa/);
});
test('Faire signe : un seul lecteur prévenu, sa réponse, puis la part confiée à un autre',()=>{
  const K=nouveau({i:1}),chef={c:K.c,admin:jeton('chef')},de=(n,x)=>({c:K.c,dev:jeton(n),...x}),lire=(n,t=T0)=>M.agir(K,'state',de(n),t);
  for(const n of['awa','modou','khady'])M.agir(K,'take',de(n,{q:'1',nom:n,n:1,a:K.s[{awa:0,modou:1,khady:2}[n]]}),T0);
  assert.equal(M.agir(K,'call',{...chef,qui:[1],mot:'Où en êtes-vous ?'},T0).nb,1);assert.equal(M.agir(K,'call',{...chef,qui:[9]},T0).e,'lost');
  assert.deepEqual(lire('awa',T0+3000).ap,[3,'Où en êtes-vous ?']);assert.equal(lire('modou').ap,undefined);
  M.agir(K,'reply',de('awa'),T0);assert.equal(lire('awa').ap,undefined);
  const etat=n=>M.agir(K,'state',{...chef,d:1,p:0},T0).gens.find(g=>g[0]===n)[6];assert.equal(etat(1),1);
  M.agir(K,'call',{...chef,qui:[1,2]},T0);M.agir(K,'done',de('awa',{n:1,a:1,b:K.s[1]-1}),T0);M.agir(K,'back',de('modou',{n:1,a:K.s[1]}),T0);assert.deepEqual([etat(1),etat(2)],[3,2]);
  // « de » protège une part qui vient de changer de mains.
  const a=K.s[2];assert.equal(M.agir(K,'give',{...chef,n:1,a,no:1},T0).e,'taken');assert.equal(M.agir(K,'give',{...chef,n:1,a,no:1,de:2},T0).e,'taken');
  assert.equal(M.agir(K,'give',{...chef,n:1,a,no:1,de:3},T0).e,undefined);assert.equal(lire('khady').me.length,0);assert.equal(lire('awa').me.length,2);
  assert.equal(M.agir(K,'done',de('khady',{n:1,a,b:K.s[3]-1}),T0).e,undefined,'lue quand même : elle compte');
  assert.equal(M.agir(K,'give',{...chef,n:1,a:K.s[5],nom:'Serigne'},T0).who.at(-1)[3],'Serigne');
});
test('Accord de l’organisateur : la part attend, puis elle est accordée, refusée avec un mot, ou retirée',()=>{
  const K=nouveau({i:1,av:2}),chef={c:K.c,admin:jeton('chef')},de=(n,x)=>({c:K.c,dev:jeton(n),...x}),lire=(n,t=T0)=>M.agir(K,'state',de(n),t),s=i=>K.rd[0].p[i].st;
  const r=M.agir(K,'take',de('awa',{q:'1',nom:'Awa',n:1,a:1}),T0);assert.equal(r.part,undefined);assert.deepEqual(r.dem,[1,1,K.s[1]-1]);assert.equal(r.av,2);assert.equal(r.me[0][3],3);
  assert.deepEqual(M.agir(K,'take',de('awa',{q:'1'}),T0).dem,r.dem,'même appui, même demande');
  // Retenue pour elle seule, et jamais comptée comme lue avant l'accord.
  assert.equal(M.agir(K,'take',de('modou',{q:'1',nom:'Modou',n:1,a:1}),T0).e,'taken');assert.equal(M.agir(K,'done',de('awa',{n:1,a:1,b:K.s[1]-1}),T0).e,'lost');
  assert.equal(M.agir(K,'free',{...chef,min:5},T0+9e6).nb,0,'une demande n’est pas un oubli');
  assert.equal(M.agir(K,'mark',{...chef,lot:[[1,1,3,1]],st:1},T0+5000).nb,1);assert.equal(s(0),1);assert.equal(K.rd[0].p[0].t,T0+5000);
  assert.equal(M.agir(K,'done',de('awa',{n:1,a:1,b:K.s[1]-1}),T0).e,undefined);assert.equal(s(0),2);
  // Refus : la part redevient libre, et le lecteur reçoit le mot.
  M.agir(K,'take',de('modou',{q:'2',nom:'Modou',n:1,a:K.s[1]}),T0);M.agir(K,'mark',{...chef,lot:[[1,K.s[1],3,2]],st:0,mot:'Prenez plutôt le juz 12.'},T0);
  assert.equal(s(1),0);assert.deepEqual(lire('modou',T0+2000).ap,[2,'Prenez plutôt le juz 12.']);assert.equal(lire('modou').me.length,0);assert.equal(lire('awa').ap,undefined);
  assert.equal(M.agir(K,'mark',{...chef,lot:[[1,1]],st:0,mot:'www.exemple.org'},T0).e,'bad');
  // Demande retirée par le lecteur, puis reprise par une autre : l'accord donné trop tard ne vaut que pour la première.
  M.agir(K,'take',de('khady',{q:'3',nom:'Khady',n:1,a:K.s[2]}),T0);assert.equal(M.agir(K,'back',de('khady',{n:1,a:K.s[2]}),T0).e,undefined);assert.equal(s(2),0);
  M.agir(K,'take',de('fatou',{q:'4',nom:'Fatou',n:1,a:K.s[2]}),T0);assert.equal(M.agir(K,'mark',{...chef,lot:[[1,K.s[2],3,3]],st:1},T0).nb,0);assert.equal(s(2),3);
  // L'organisateur lit aussi : il ne se demande rien. Quand il cesse de valider, les demandes en attente sont acceptées.
  assert.deepEqual(M.agir(K,'take',{...chef,dev:jeton('chef-lit'),nom:'Serigne',q:'5',n:1,a:K.s[3]},T0).part,[1,K.s[3],K.s[4]-1]);
  M.agir(K,'edit',{...chef,av:0},T0);assert.equal(s(2),1);assert.ok(M.agir(K,'take',de('omar',{q:'6',nom:'Omar'}),T0,alea).part);
  // Clore ne laisse aucune demande en suspens.
  M.agir(K,'edit',{...chef,av:2},T0);M.agir(K,'take',de('binta',{q:'7',nom:'Binta',n:1,a:K.s[29]}),T0);assert.equal(s(29),3);M.agir(K,'close',chef,T0);assert.equal(s(29),0);
  for(const av of[3,-1,'2'])assert.equal(nouveau({av}).e,'bad');
});
test('Marquer plusieurs parts d’un coup : prises, terminées ou libres, sans toucher ce qui vient de changer',()=>{
  const K=nouveau(),chef={c:K.c,admin:jeton('chef')},etats=()=>K.rd[0].p.map(x=>x.st).join('').slice(0,6),lot=(l,st,x)=>M.agir(K,'mark',{...chef,lot:l,st,...x},T0);
  assert.equal(lot([0,1,2].map(i=>[1,K.s[i],0]),1,{nom:'Daara de Kaolack'}).nb,3);assert.equal(etats(),'111000');assert.equal(K.rd[0].p[2].nom,'Daara de Kaolack');
  M.agir(K,'take',{c:K.c,dev:jeton('awa'),n:1,a:K.s[3]},T0);
  assert.equal(lot([[1,K.s[3],0],[1,K.s[4],0]],2).nb,1,'prise entre-temps par un lecteur : laissée telle quelle');assert.equal(etats(),'111120');
  assert.equal(lot([[1,K.s[0]],[1,K.s[4]]],0).nb,2);assert.equal(etats(),'011100');assert.equal(K.rd[0].p[0].nom,'');
  for(const l of[[],[[1]],[[1,2,3,4,5]],[['1',1]],Array(1001).fill([1,1])])assert.equal(lot(l,1).e,'bad');
  // Application déjà installée : une seule part, et son numéro de version « p » ne gêne pas.
  assert.equal(M.agir(K,'mark',{...chef,n:1,a:K.s[5],st:2,p:7},T0).e,undefined);assert.equal(etats(),'011102');assert.equal(M.agir(K,'mark',{...chef,n:1,a:2,st:2},T0).e,'bad');
});
const suivre=K=>{const r=M.agir(K,'state',{c:K.c,admin:K.admin,d:1,p:0},T0);return{K:KC.fusion(null,{...r}),qui:Object.fromEntries((r.who||[]).filter(w=>w[2]).map(w=>[w[0]+':'+w[1],{nom:w[3],no:w[7]}]))}};
test('Bilan : des faits, dans l’ordre utile, sans numéro de téléphone',()=>{
  const K=nouveau({i:2,t:'Grand *Kamil* du Daara',av:2}),chef={c:K.c,admin:K.admin},lien='https://exemple.org/k/#'+K.c,date=new Date(2026,11,24,18,5);
  const prend=(nom,i,fin)=>{const d={c:K.c,dev:jeton(nom.replace(/[^a-z]/gi,'_')),n:1,a:K.s[i]};M.agir(K,'take',{...d,q:'q'+i,nom,tel:'+221771234567'},T0);if(fin!==undefined)M.agir(K,'mark',{...chef,lot:[[1,K.s[i]]],st:1},T0);if(fin)M.agir(K,'done',{...d,b:(K.s[i+1]||6237)-1},T0)};
  for(let i=0;i<24;i++)prend(['Moussa Diop','Awa','محمد'][i%3]+(i>8?' '+'ABCDEFGHIJKLMNO'[i-9]:''),i,true);prend('Fatou',24,false);prend('Ibra_hima',25);
  const dit=o=>BL.texte({...suivre(K),n:1,date,lien,...o}),t=dit();
  assert.equal(t.split('\n').slice(0,4).join('\n'),'*Grand Kamil du Daara*\nHafs · jeu. 24 déc. 2026, 18 h 05\n▓▓▓▓▓▓▓▓░░ 80 %\n24 juz terminés sur 30 · 20 lecteurs');
  const ordre=['⬜ *Encore libres (4)*','Juz 27 · ','Pour demander une part : '+lien,'⏳ *En lecture (2)*','Juz 25 · ','Fatou','Ibra hima, à confirmer','✅ *Terminés (24)*','Juz 1 · Al-Fatiha → Al-Baqara · Moussa Diop','\u2068محمد\u2069'];
  let i=-1;for(const x of ordre){const j=t.indexOf(x,i+1);assert.ok(j>i,x+'\n'+t);i=j}
  assert.doesNotMatch(t,/77123|\+221|undefined|NaN|📊|👉|━/);assert.equal(t.split('\n').at(-1),'TURÂTH · Khatm Kamil');
  const court=dit({detail:false});assert.match(court,/2 en lecture · 4 libres/);assert.doesNotMatch(court,/Moussa|Fatou/);assert.ok(court.length<450);
  assert.doesNotMatch(dit({noms:false}),/Moussa|Fatou|محمد/);assert.doesNotMatch(dit({lien:''}),/Pour demander/);
  // Clôture : le récapitulatif complet, puis après « Clore » les seuls totaux.
  M.agir(K,'mark',{...chef,lot:K.s.map(a=>[1,a]),st:2},T0+36e5);
  const f=dit();assert.match(f,/^\*Grand Kamil du Daara\*\n✅ \*Kamil complet\* · Hafs · jeu\. 24 déc\. 2026, 18 h 05\n30 juz sur 30 · /);assert.equal(f.match(/^Juz \d+ · /gm).length,30);assert.match(f,/Qu’Allah accepte cette lecture collective\./);assert.doesNotMatch(f,/libre|En lecture|%/);
  M.agir(K,'close',chef,T0+36e5);const z=dit();assert.match(z,/\d+ lecteurs/);assert.doesNotMatch(z,/Moussa|Juz 1 /);
});
test('Bilan : beaucoup de parts se disent en plages, un relais garde ses lecteurs dans l’ordre',()=>{
  assert.equal(BL.plages([1,2,3,7,8,11]),'1 à 3, 7, 8, 11');assert.equal(BL.plages([4]),'4');
  const K=nouveau({m:'page',g:3}),chef={c:K.c,admin:K.admin};M.agir(K,'mark',{...chef,lot:K.s.slice(0,300).map(a=>[1,a]),st:2,nom:'Daara'},T0);
  const t=BL.texte({...suivre(K),n:1,lien:'x'});assert.match(t,/^Kamil n° 1 sur 3 · Hafs/m);assert.match(t,/300 pages terminées sur 604/);assert.match(t,/Encore libres \(304\)\*\nPages 301 à 604/);assert.match(t,/Daara · Pages 1 à 300/);assert.ok(t.length<600,String(t.length));
  const R=nouveau({i:1}),a={c:R.c,dev:jeton('awa')},b={c:R.c,dev:jeton('modou')};M.agir(R,'take',{...a,q:'1',nom:'Awa',n:1,a:1},T0);M.agir(R,'back',{...a,n:1,a:1,at:50},T0);
  M.agir(R,'take',{...b,q:'1',nom:'Modou',n:1,a:51},T0);assert.match(BL.texte({...suivre(R),n:1}),/0 juz terminé sur 30/);
  M.agir(R,'done',{...b,n:1,a:51,b:R.s[1]-1},T0);const r=BL.texte({...suivre(R),n:1});assert.match(r,/1 juz terminé sur 30/);assert.match(r,/Al-Baqara · Awa, puis Modou/);
  const f=BL.faits({...suivre(R),n:1}),svg=A.bilan({K:suivre(R).K,T:f.T,titre:R.t,sous:'Hafs · jeu. 24 déc.',lecteurs:f.lecteurs,pied:'TURÂTH'});assert.match(svg,/^<svg/);assert.match(svg,/>1 \/ 30</);assert.doesNotMatch(svg,/Awa|Modou/,'aucun nom sur l’image');
});
test('Seuls les changements sont renvoyés à l’organisateur, et ils suffisent',()=>{
  const K=nouveau({i:1,g:0}),chef={c:K.c,admin:jeton('chef'),d:1};let v,l,p=0,who={},gens={};
  for(let i=0;i<400;i++){
    const n=Math.floor(alea()*25),dev=jeton('t'+n),moi=K.rd.flatMap(r=>r.p.map(x=>[r.n,x])).find(([,x])=>x.h===dev&&x.st===1),d={c:K.c,dev};
    if(!moi||alea()<.2)M.agir(K,'take',{...d,q:'q'+i,nom:'Lecteur '+n},T0+i*1000,alea);else M.agir(K,alea()<.7?'done':'back',{...d,n:moi[0],a:moi[1].a,b:moi[1].b},T0+i*1000);
    if(alea()<.1)M.agir(K,'call',{...chef,qui:[1+Math.floor(alea()*20)]},T0+i*1000);
    if(alea()<.4)continue;
    const r=M.agir(K,'state',{...chef,v,l,p},T0+i*1000);v=r.v;l=r.l;p=r.p;
    if(r.who){if(!r.suite)who={};for(const w of r.who)if(w[2])who[w[0]+':'+w[1]]=w;else delete who[w[0]+':'+w[1]]}for(const g of r.gens||[])gens[g[0]]=g;
    const tout=M.agir(K,'state',{...chef,p:0},T0+i*1000),cle=o=>Object.values(o).map(w=>w.slice(0,3).join()+w[7]).sort().join('|'),nom=o=>Object.values(o).map(g=>[g[0],g[1],g[6]].join()).sort().join('|');
    assert.equal(cle(who),cle(tout.who));assert.equal(nom(gens),nom(tout.gens));
  }
});
test('Tour terminé puis rouvert : le découpage des relais revient juste',()=>{
  const K=nouveau({g:2}),d={c:K.c,dev:jeton('awa')},etat=()=>M.agir(K,'state',{c:K.c},T0);let e=KC.fusion(null,etat());
  const suivre=()=>{e=KC.fusion(e,M.agir(K,'state',{c:K.c,v:e.v,l:e.l},T0));assert.deepEqual(KC.parts(e),KC.parts(KC.fusion(null,etat())))};
  M.agir(K,'take',{...d,q:'1',n:1,a:1},T0);M.agir(K,'back',{...d,n:1,a:1,at:50},T0);suivre();
  for(let i=0;i<30;i++){const[n,a,b]=M.agir(K,'take',{...d,q:'t'+i},T0,alea).part;assert.equal(n,1);M.agir(K,'done',{...d,n,a,b},T0);suivre()}
  assert.equal(e.k,1);assert.ok(e.rd.every(x=>x[0]===2));
  M.agir(K,'undo',{...d,n:1,a:1,b:50},T0);suivre();assert.equal(e.rd[0][0],1);assert.equal(e.rd[0][2].length,31);
});
test('Kamil enregistré par la version précédente : repris tel quel',()=>{
  const K=nouveau();M.agir(K,'take',{c:K.c,dev:jeton('awa'),q:'1',n:1,a:1},T0);
  for(const x of['i','du','pv','no'])delete K[x];K.dev={[jeton('awa')]:T0};
  const r=M.agir(K,'state',{c:K.c,admin:jeton('chef'),d:1,p:0},T0+9e4);assert.equal(r.who.length,1);assert.equal(r.who[0][7],0);assert.deepEqual(r.gens,[]);
  assert.equal(M.agir(K,'name',{c:K.c,dev:jeton('awa'),nom:'Awa'},T0).no,1);
});
test('Indicatif du pays, d’après le fuseau horaire',()=>{
  for(const[z,i]of[['Africa/Dakar','221'],['Europe/Paris','33'],['Africa/Nouakchott','222'],['Africa/Casablanca','212'],['Africa/Banjul','220'],['America/New_York','1'],['UTC',''],['','']])assert.equal(KC.indicatif(z||'/'),i,z);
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
