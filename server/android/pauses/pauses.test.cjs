/* Le Direct ligne à ligne, sans écran : la découpe aux signes de pause, la position que donne le garde-fou, ce que l'adaptateur en dit.
   Les modules sont ceux des sources extraites, une fois la rubrique posée : PAUSES_SOURCES les désigne (à défaut, le dossier courant). */
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const SOURCES=process.env.PAUSES_SOURCES||process.cwd(),charger=n=>require(path.join(SOURCES,n));
const Q=charger('quran-core.js'),G=charger('fragment-guard-intelligent.js'),P=charger('live-pauses.js'),I=charger('live-intelligent.js');
const c=Q.make(charger('quran-data.json')),ix=G.buildIndex(c),p=P.make(c);
const mots=(cle,de,a)=>G.K(c.byKey(cle).ar).slice(de,a).join(' ');
const PAUSE=/[\u06d6\u06d7\u06d8\u06da\u06db][^\p{L}]*$/u;

test('les lignes, remises bout à bout, sont le verset : aucun signe changé, sur les 6 236 versets',()=>{
  let lignes=0,plusieurs=0;
  for(const v of c.verses){
    const l=p.lignes(v);
    assert.equal(l.map(x=>x.texte).join(' '),v.ar,v.key);
    lignes+=l.length;if(l.length>1)plusieurs++;
  }
  assert.deepEqual([lignes,plusieurs],[10521,2605]);
});

test('une ligne finit sur un signe de pause du mushaf ; jamais sur « ne t’arrête pas » ni sur un simple silence',()=>{
  for(const v of c.verses){
    const l=p.lignes(v);
    for(const x of l.slice(0,-1))assert.match(x.texte,PAUSE,v.key);
  }
  // Les essais comptent les mots et les signes, sans recopier de texte : la première vérification dit déjà que rien n'est changé.
  const dessin=cle=>p.lignes(c.byKey(cle)).map(x=>x.a-x.de+1+':'+[...x.texte].filter(l=>l>='\u06d6'&&l<='\u06dc').map(l=>l.codePointAt(0).toString(16)).join('+'));
  assert.deepEqual(dessin('2:186'),['6:6d6','5:6d6','6:']);
  // Les trois points vont par deux : on ne coupe qu'après le second.
  assert.deepEqual(dessin('2:2'),['5:6db+6db','2:']);
  // « Ne t'arrête pas » (ۙ) reste au milieu de sa ligne ; le silence (ۜ) ne coupe pas non plus, mais le signe de pause qui le suit, si.
  assert.deepEqual(dessin('2:25'),['12:6d6','12:6d9+6d6','3:6d6','4:6d6','3:']);
  assert.deepEqual(dessin('75:27'),['3:6dc']);
  assert.deepEqual(dessin('83:14'),['1:6d6','7:6dc']);
  assert.deepEqual(dessin('36:52').slice(0,1),['6:6dc+6d7']);
  // Un verset sans signe de pause reste d'une seule ligne.
  assert.deepEqual(dessin('112:1'),['4:']);
});

test('les rangs des mots sont ceux du garde-fou : chaque mot du verset est dans une ligne, et une seule',()=>{
  const compte=new Map(),V=ix.variants[0];
  for(let i=0;i<V.words.length;i++)compte.set(V.verse[i],V.pos[i]+1);
  for(const v of c.verses){
    const l=p.lignes(v);
    assert.equal(l[0].de,0,v.key);
    for(let i=1;i<l.length;i++)assert.ok(l[i].de===l[i-1].a+1||l[i].de===l[i-1].a,v.key);
    assert.equal(l.at(-1).a+1,compte.get(v.i),v.key);
    for(const x of l)assert.ok(x.de>=0&&x.a>=x.de,v.key);
  }
});

test('la position suit les mots retrouvés nets, dans le verset annoncé seulement',()=>{
  const s=G.session(ix),v=c.byKey('2:186'),suivant=c.byKey('2:187'),ligne=()=>p.ligne(c.byKey(s.position().key),s.position());
  assert.equal(s.position(),null);
  let r=s.feed(mots('2:186',0,6),1000,true);
  assert.deepEqual(r.events.map(e=>e.type+' '+e.key),['confirm 2:186']);
  assert.deepEqual(s.position(),{key:'2:186',word:5,variant:0});
  assert.equal(ligne(),0);
  s.feed(mots('2:186',6,8),2000,true);
  assert.deepEqual([s.position().word,ligne()],[7,1]);
  // Un mot que le modèle a mal entendu ne fait pas avancer la ligne.
  s.feed('خطا',2500,true);
  assert.deepEqual([s.position().word,ligne()],[7,1]);
  s.feed(mots('2:186',9,17),3000,true);
  assert.deepEqual([s.position().word,ligne()],[16,2]);
  // Le premier mot du verset suivant ne suffit pas : rien n'est annoncé, la position reste à la fin du verset en cours.
  r=s.feed(mots('2:187',0,1),4000,true);
  assert.deepEqual(r.events,[]);
  assert.deepEqual(s.position(),{key:'2:186',word:16,variant:0});
  assert.equal(p.ligne(suivant,s.position()),-1);
  // Au deuxième mot net, le garde-fou annonce le verset : la position y entre avec lui.
  r=s.feed(mots('2:187',1,2),5000,true);
  assert.deepEqual(r.events.map(e=>e.type+' '+e.key),['advance 2:187']);
  assert.deepEqual(s.position(),{key:'2:187',word:1,variant:0});
  assert.equal(p.ligne(suivant,s.position()),0);
  assert.equal(p.ligne(v,s.position()),-1);
  s.reset();
  assert.equal(s.position(),null);
});

test('dire sa position ne change rien à ce que le garde-fou rend ni à ce qu’il annonce',()=>{
  const a=G.session(ix),b=G.session(ix),texte=[mots('2:255',0,9),mots('2:255',9,20),'كلام غير معروف',mots('2:255',20,50),mots('2:256',0,6)];
  texte.forEach((t,i)=>{
    const x=a.feed(t,i*1000,true);b.position();const y=b.feed(t,i*1000,true);b.position();
    assert.deepEqual(Object.keys(x),['events','tracking','committed']);
    assert.deepEqual(x,y);
  });
  assert.deepEqual(a.events(),b.events());
});

test('une position qui n’est pas celle du verset, ou comptée dans une autre écriture, ne situe rien',()=>{
  const v=c.byKey('2:255');
  assert.equal(p.ligne(v,null),-1);
  assert.equal(p.ligne(v,{key:'2:254',word:3,variant:0}),-1);
  assert.equal(p.ligne(v,{key:'2:255',word:-1,variant:0}),-1);
  assert.equal(p.ligne(v,{key:'2:255',word:undefined,variant:0}),-1);
  assert.equal(p.ligne(v,{key:'2:255',word:99,variant:0}),-1);
  assert.equal(p.ligne(v,{key:'2:255',word:15,variant:0}),2);
  // 2:21 ne compte pas autant de mots dans sa seconde écriture : un rang lu dans celle-ci ne vaut pas ici.
  const autre=c.byKey('2:21');
  assert.notEqual(G.K(c.data.searchText[autre.i-1]).length,G.K(autre.ar).length);
  assert.equal(p.ligne(autre,{key:'2:21',word:2,variant:1}),-1);
  assert.equal(p.ligne(autre,{key:'2:21',word:2,variant:0}),0);
});

test('la suite montrée : trois versets au moins, puis d’autres de la même sourate tant qu’il reste peu de lignes devant soi',()=>{
  const rangs=(cle,n)=>{const v=c.byKey(cle),out=[v];for(let j=1;j<=n;j++){const x=c.byId(v.i+j);if(!x||x.s!==v.s)break;out.push(x)}return out};
  const cles=l=>l.map(v=>v.key);
  assert.deepEqual(cles(p.suite(rangs('2:255',3))),['2:255','2:256','2:257','2:258']);
  assert.deepEqual(cles(p.suite(rangs('93:3',3))),['93:3','93:4','93:5','93:6','93:7','93:8','93:9']);
  assert.deepEqual(cles(p.suite(rangs('2:2',3))),['2:2','2:3','2:4','2:5','2:6','2:7']);
  // Jamais au-delà de la sourate.
  assert.deepEqual(cles(p.suite(rangs('114:4',3))),['114:4','114:5','114:6']);
  assert.deepEqual(p.suite([]),[]);
});

test('l’adaptateur du Direct rend la position avec l’état du suivi, et n’annonce rien de plus',()=>{
  const s=I.make(c).session();
  assert.equal(s.snapshot().position,null);
  s.feed(mots('2:186',0,6),1000,{windowId:1});
  let e=s.snapshot();
  assert.deepEqual(e.events.map(x=>x.key+' '+x.method),['2:186 guard-v4']);
  assert.deepEqual(e.position,{key:'2:186',word:5,variant:0});
  s.interim(mots('2:186',6,11),{windowId:2},2000);
  s.interim(mots('2:186',6,13),{windowId:2},2400);
  e=s.snapshot();
  assert.equal(e.events.length,1);
  assert.equal(e.tracking,'2:186');
  assert.ok(e.position.word>=10&&e.position.word<=12);
  s.skip();
  assert.equal(s.snapshot().position,null);
});
