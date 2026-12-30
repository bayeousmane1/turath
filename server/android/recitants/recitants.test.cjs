/* Les récitants : une liste, des adresses que l'application laisse passer, et le catalogue de TURÂTH remis au propre. */
const test=require('node:test'),a=require('node:assert/strict'),D=require('./voix-essai.cjs'),R=require('./voix.js');
const L=x=>({id:'husary',nom:'Un récitant',lecture:'h',ou:[[1,Array.from({length:114},(_,i)=>i+1)]],...x});
test('les voix connues : un nom, une lecture, une adresse par verset',()=>{
 a.equal(new Set(D.voix.map(v=>v.id)).size,D.voix.length);a.equal(new Set(D.voix.map(v=>v.ou+v.dossier)).size,D.voix.length);
 for(const v of D.voix){
  a.match(v.id,/^[a-z][a-z0-9-]{1,30}$/);a.ok(!v.id.startsWith('t-')&&!v.id.startsWith('local-'),v.id);a.equal(v.lecture==='w',v.id.startsWith('w-'),v.id);
  a.ok(v.nom&&v.court&&v.court.length<=22,v.id);a.ok(Object.hasOwn(R.MANIERES,v.maniere)&&Object.hasOwn(R.LECTURES,v.lecture),v.id);
  const s=v.sourates?.[0]||36;a.equal(R.adresse(v.id,s,1),D.sites[v.ou]+v.dossier+`/${String(s).padStart(3,'0')}001.mp3`);a.ok(R.a(v.id,114));
 }
 a.equal(R.adresse('minshawi',2,255),'https://verses.quran.foundation/Minshawi/Murattal/mp3/002255.mp3');
 a.equal(R.adresse('w-dosary',36,1),'https://everyayah.com/data/warsh/warsh_ibrahim_aldosary_128kbps/036001.mp3');
 // Une voix rangée selon sa propre division ne sert que là où elle suit celle de l'application.
 a.equal(R.a('w-baset',36),false);a.equal(R.adresse('w-baset',36,1),'');a.match(R.manque(R.de('w-baset')),/55 sourates/);
 for(const [v,s,n] of [['inconnue',1,1],['afasy',0,1],['afasy',115,1],['afasy',1,0],['afasy',2,287],['constructor',1,1],[null,1,1]])a.equal(R.adresse(v,s,n),'');
 for(const k of ['h','w'])a.equal(R.de(R.DEFAUT[k]).lecture,k);
 a.equal(R.titre('baset-m'),'Abdul Basit Abdus-Samad · Mujawwad');a.equal(R.titre('w-dosary'),'Ibrahim ad-Dosary · Warsh');a.equal(R.titre('minshawi'),'Muhammad Siddiq al-Minshawi');
});
test('les photos : celle d’une personne vaut pour toutes ses voix',()=>{
 const base='https://bayeousmane1.github.io/turath-coran-audio/photos/',c=(photos,du,voix=[])=>R.recevoir({v:1,du,voix,photos});
 for(const v of D.voix)a.match(v.ar,/^[\p{Script=Arabic}\u00a0 ]{3,22}$/u,v.id);
 a.equal(R.photo('baset'),'');a.equal(c({baset:'0a1b2c3d',afasy:'zz','../x':'0a1b2c3d'},'2026-01-01'),true);
 for(const v of ['baset','baset-m','w-baset'])a.equal(R.photo(v),base+'baset-0a1b2c3d.jpg');for(const v of ['afasy','minshawi','inconnue',null])a.equal(R.photo(v),'');
 a.equal(c({baset:'0a1b2c3d','t-husary':'11112222'},'2026-01-02',[L({ar:'المقرئ'})]),true);a.equal(R.photo('t-husary'),base+'t-husary-11112222.jpg');a.equal(R.de('t-husary').ar,'المقرئ');
 a.equal(c({baset:'0a1b2c3d','t-husary':'11112222'},'2026-01-03',[L({ar:'المقرئ'})]),false,'rien n’a changé');a.equal(c(undefined,'2026-01-04',[L({ar:'Latin'})]),true);a.equal(R.photo('baset'),'');a.equal(R.de('t-husary').ar,'');
 c({},'2026-01-05');
});
test('un verset rangé sous un autre numéro : le verset que l’on voit reste celui que l’on entend',()=>{
 const E=D.sites.ea,dit=(v,s,n)=>R.adresse(v,s,n).replace(E,'');
 a.equal(dit('essai-ecarts',14,2),'essai_ecarts_64kbps/014001.mp3');a.equal(dit('essai-ecarts',14,50),'essai_ecarts_64kbps/014049.mp3');a.equal(dit('essai-ecarts',14,51),'essai_ecarts_64kbps/014051.mp3');
 a.equal(dit('w-jazairi',27,36),'warsh/warsh_yassin_al_jazaery_64kbps/027037.mp3');a.equal(dit('w-jazairi',4,14),'warsh/warsh_yassin_al_jazaery_64kbps/004012.mp3');a.equal(dit('w-jazairi',55,63),'warsh/warsh_yassin_al_jazaery_64kbps/055062.mp3');
 a.equal(dit('ayyoub',28,86),'Muhammad_Ayyoub_64kbps/028086.mp3');a.equal(dit('ayyoub',28,87),'Muhammad_Ayyoub_128kbps/028087.mp3');
 a.equal(R.adresse('essai-ecarts',14,1),'');a.equal(R.sans('essai-ecarts',14,1),'absent');a.equal(R.adresse('essai-ecarts',18,62),'');a.equal(R.sans('essai-ecarts',18,62),'avec');
 a.equal(R.adresse('abbad',7,7),'');a.equal(R.sans('abbad',7,7),'absent');a.equal(R.sans('w-jazairi',27,38),'absent');
 for(const [v,s,n] of [['essai-ecarts',14,2],['minshawi',14,1],['w-baset',36,1],['inconnue',1,1]])a.equal(R.sans(v,s,n),'');
 for(const v of D.voix)for(const [k,q] of Object.entries(v.ecarts||{})){
  a.match(k,/^\d{1,3}:\d{1,3}(-\d{1,3})?$/,v.id+' '+k);const [s,l]=k.split(':'),[de,au=de]=l.split('-').map(Number);a.ok(de<=au,v.id+' '+k);
  a.ok(Number.isInteger(q)&&q!==0&&Math.abs(q)<4||q===''||q==='avec'||/^[A-Za-z][\w./-]{5,80}$/.test(q)&&!q.includes('..'),v.id+' '+k);
  for(let n=de;n<=au;n++)if(typeof q==='number')a.ok(n+q>0,v.id+' '+k);
 }
});
test('le catalogue de TURÂTH : ce qui est propre entre, le reste est écarté',()=>{
 const c={v:1,du:'2026-12-30T10:00:00Z',voix:[L(),L({id:'warsh-1',lecture:'w',nom:'  Une\u202e voix\n de Warsh ',court:'Voix W',maniere:'mujawwad',ou:[[1,[1]],[2,[36,1.5,36,400,'2',114]],[41,[5]],[0,[6]],['1',[7]],[3,8],null]}),
  L(),L({id:'../x'}),L({id:'A'}),L({id:'x',ou:'autre'}),L({id:'y',ou:[[41,[1,2]]]}),L({id:'z',lecture:'q'}),L({id:'v',nom:' '}),L({id:'u',ou:[]}),null,'x']};
 a.equal(R.recevoir(c),true);a.equal(R.recevoir(c),false,'le même catalogue ne change rien');
 a.deepEqual(R.toutes().filter(v=>v.turath).map(v=>v.id),['t-husary','t-warsh-1']);
 const w=R.de('t-warsh-1');a.equal(w.nom,'Une voix de Warsh');a.equal(w.court,'Voix W');a.deepEqual([...w.sourates],[1,36,114]);a.equal(R.manque(w),'3 sourates');a.equal(R.manque(R.de('t-husary')),'');
 a.equal(R.adresse('t-warsh-1',36,83),'https://bayeousmane1.github.io/turath-coran-audio-2/warsh-1/036083.mp3');a.equal(R.adresse('t-warsh-1',1,1),'https://bayeousmane1.github.io/turath-coran-audio/warsh-1/001001.mp3');a.equal(R.adresse('t-warsh-1',2,1),'','une sourate que la voix n’a pas');
 a.equal(R.adresse('t-husary',2,286),'https://bayeousmane1.github.io/turath-coran-audio/husary/002286.mp3');
 a.equal(R.recevoir({...c,du:'2026-12-29T10:00:00Z',voix:[]}),false,'un catalogue plus ancien ne compte pas');a.ok(R.de('t-husary'));
 for(const x of [null,{},{v:2,du:'2027',voix:[]},{v:1,du:3,voix:[]},{v:1,du:'2027',voix:{}}])a.equal(R.recevoir(x),false);
});
test('une voix retirée laisse la place à celle de départ, dans la même lecture, sans effacer le choix',()=>{
 a.equal(R.recevoir({v:1,du:'2026-12-31T10:00:00Z',voix:[L()]}),true);
 a.equal(R.sure('t-warsh-1','w'),'w-dosary');a.equal(R.sure('t-husary'),'t-husary');a.equal(R.sure('t-husary','w'),'w-dosary');a.equal(R.sure('constructor'),'minshawi');
 a.ok(R.gardable('t-warsh-1'));a.ok(R.gardable('baset-m'));for(const x of ['constructor','t-',"t-x'",'local-1',null,3])a.ok(!R.gardable(x),String(x));
});
