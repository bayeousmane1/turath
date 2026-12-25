const test=require('node:test'),assert=require('node:assert');
const C=require('./coeur.js');
// Une mesure simple et régulière : chaque signe vaut une demi-taille.
const mesure=(g,taille,t)=>[...t].length*taille*.500;
const large=n=>t=>[...t].length*n;
// Textes d'essai, inventés pour l'essai : ils ne citent rien.
const mot=i=>['jardin','matin','rosée','chemin','lumière','source','olivier','silence','voyage','colline','ruisseau','fenêtre'][i%12];
const phrase=n=>Array.from({length:n},(_,i)=>mot(i*7+n)).join(' ');
const motAr=i=>['بستان','صباح','طريق','نور','ماء','شجرة','سكون','سفر','تل','نافذة'][i%10];
const phraseAr=n=>Array.from({length:n},(_,i)=>motAr(i*3+n)).join(' ');

test('couper : les lignes tiennent, rien n’est perdu, les retours voulus sont gardés',()=>{
 const t=phrase(40)+'\n'+phrase(9),l=C.couper(t,300,large(10));
 assert.ok(l.length>3);
 for(const x of l)assert.ok(large(10)(x)<=300,x);
 assert.ok(C.pareil(l,t));
 // Le retour voulu sépare bien deux lignes.
 assert.ok(l.some(x=>x.endsWith(phrase(40).split(' ').pop())));
 assert.deepStrictEqual(C.couper('  un   deux \n\n trois ',1e4,large(1)),['un deux','trois'])
});
test('couper : lignes équilibrées, pas de mot seul à la fin',()=>{
 const t='aaaa bbbb cccc dddd eeee ffff gggg',l=C.couper(t,200,large(10));
 assert.strictEqual(l.length,2);
 assert.ok(Math.abs(l[0].length-l[1].length)<=5,l.join('|'))
});
test('couper : un signe de pause ou un numéro de verset ne commence jamais une ligne',()=>{
 for(let w=60;w<400;w+=17){
  const t=phraseAr(6)+' \u06da '+phraseAr(5)+' \u06d6 '+phraseAr(4)+' \u06dd'+C.chiffres(12),l=C.couper(t,w,large(10));
  for(const x of l)assert.ok(!/^[\u06d6-\u06ed\u0660-\u0669]/.test(x),w+' : '+x);
  assert.ok(C.pareil(l,t))
 }
});
test('composer : un texte court tient sur une carte, en grand, dans la zone sûre',()=>{
 for(const f of Object.keys(C.FORMATS)){
  const r=C.composer({genre:'verset',ar:phraseAr(8)+' \u06dd'+C.chiffres(3),fr:phrase(14),tete:'Titre d’essai',teteAr:'عنوان',ref:'Essai 1:3',credit:'Mention d’essai'},f,mesure);
  assert.strictEqual(r.pages.length,1,f);
  const F=C.FORMATS[f],p=r.pages[0],ar=p.traits.filter(x=>x.g==='ar');
  assert.ok(ar[0].taille>=60,f+' '+ar[0].taille);
  for(const x of p.traits){assert.ok(x.y>=F.h*F.haut&&x.y<=F.h*(1-F.bas),f+' '+x.g+' '+x.y)}
  // Du haut vers le bas, sans chevauchement.
  const ys=p.traits.filter(x=>x.g!=='signature'&&x.g!=='suite').map(x=>x.y);
  assert.deepStrictEqual(ys,[...ys].sort((a,b)=>a-b));
  assert.ok(p.traits.find(x=>x.g==='ref').y<p.traits.find(x=>x.g==='signature').y-30);
  for(const x of p.traits.filter(x=>x.t&&['ar','fr'].includes(x.g)))assert.ok(mesure(x.g,x.taille,x.t)<=F.l-2*C.MARGE)
 }
});
test('composer : un long texte passe sur plusieurs cartes, entier et dans l’ordre',()=>{
 for(const f of Object.keys(C.FORMATS))for(const [na,nf] of [[150,220],[140,0],[0,400],[260,10]]){
  const m={genre:'verset',ar:na?phraseAr(na):'',fr:nf?phrase(nf):'',ref:'Essai 2:9',tete:'Essai',credit:'Mention d’essai'},r=C.composer(m,f,mesure);
  assert.ok(!r.e,f+' '+na+' '+nf+' '+r.e);
  assert.ok(r.pages.length>1&&r.pages.length<=C.PAGES_MAX,f+' '+r.pages.length);
  assert.ok(C.pareil(r.pages.flatMap(p=>p.ar),m.ar),'arabe entier '+f);
  assert.ok(C.pareil(r.pages.flatMap(p=>p.fr),m.fr),'second texte entier '+f);
  const F=C.FORMATS[f];
  r.pages.forEach((p,i)=>{
   assert.ok(p.traits.find(x=>x.g==='ref').t.endsWith(`${i+1} / ${r.pages.length}`));
   // La mention du traducteur n'apparaît que sur les cartes qui portent la traduction.
   assert.strictEqual(p.traits.some(x=>x.g==='credit'),p.fr.length>0,f+' mention');
   for(const x of p.traits)assert.ok(x.y>=F.h*F.haut-1&&x.y<=F.h*(1-F.bas)+1,f+' '+x.g+' '+x.y);
   const corps=p.traits.filter(x=>['ar','fr','filet','titre'].includes(x.g));
   assert.ok(corps.length&&corps[0].g!=='filet'&&corps[corps.length-1].g!=='filet','pas de filet au bord')
  });
  // Les cartes sont remplies de façon égale : la dernière n'est pas presque vide.
  const n=r.pages.map(p=>p.ar.length+p.fr.length);
  assert.ok(Math.min(...n)>=Math.max(...n)*.300,f+' '+n)
 }
});
test('composer : sans la traduction, l’arabe grandit ; la traduction seule reste si elle est seule',()=>{
 const m={genre:'verset',ar:phraseAr(30),fr:phrase(60),ref:'Essai'},avec=C.composer(m,'carre',mesure),sans=C.composer(m,'carre',mesure,{fr:false});
 assert.ok(!sans.pages.some(p=>p.fr.length));
 assert.ok(sans.pages.length<=avec.pages.length);
 // Quand tout tient sur une carte dans les deux cas, l'arabe profite de la place rendue.
 const court={genre:'verset',ar:phraseAr(26),fr:phrase(70),ref:'Essai'},a1=C.composer(court,'statut',mesure),a2=C.composer(court,'statut',mesure,{fr:false});
 assert.strictEqual(a1.pages.length,1);assert.strictEqual(a2.pages.length,1);
 assert.ok(a2.pages[0].traits.find(x=>x.g==='ar').taille>a1.pages[0].traits.find(x=>x.g==='ar').taille);
 assert.ok(!sans.pages[0].traits.some(x=>x.g==='credit'||x.g==='filet'));
 const seul=C.composer({genre:'vers',fr:phrase(12),ref:'Essai'},'statut',mesure,{fr:false});
 assert.ok(C.pareil(seul.pages[0].fr,phrase(12)))
});
test('composer : un vers reste sur sa ligne quand une taille lisible le permet',()=>{
 const deux=phraseAr(5)+'\n'+phraseAr(5),r=C.composer({genre:'vers',ar:deux,ref:'Essai'},'statut',mesure);
 assert.deepStrictEqual(r.pages[0].ar,deux.split('\n'));
 const latin=phrase(7)+'\n'+phrase(7),q=C.composer({genre:'vers',fr:latin,ref:'Essai'},'carre',mesure);
 assert.deepStrictEqual(q.pages[0].fr,latin.split('\n'));
 // Trop long pour une ligne lisible : le vers est replié, mais rien n'est perdu.
 const long=phraseAr(40)+'\n'+phraseAr(40),z=C.composer({genre:'vers',ar:long,ref:'Essai'},'statut',mesure);
 assert.ok(C.pareil(z.pages.flatMap(p=>p.ar),long))
});
test('composer : un passage d’une seule ligne se replie en lignes égales, à une grande taille',()=>{
 const une=phrase(9),r=C.composer({genre:'vers',fr:une,ref:'Essai'},'statut',mesure);
 assert.strictEqual(r.pages.length,1);
 assert.ok(r.pages[0].fr.length>1&&C.pareil(r.pages[0].fr,une));
 const l=r.pages[0].traits.filter(x=>x.g==='fr'),w=l.map(x=>mesure('fr',x.taille,x.t));
 assert.ok(l[0].taille>=60,'taille '+l[0].taille);
 assert.ok(Math.min(...w)>Math.max(...w)*.550,'lignes égales '+w)
});
test('composer : un texte qui demanderait plus de dix cartes rétrécit avant d’être refusé',()=>{
 let retreci=0,refuse=0;
 for(let n=200;n<=1500;n+=25){
  const m={genre:'verset',ar:phraseAr(n),ref:'Essai'},r=C.composer(m,'carre',mesure);
  if(r.e){assert.strictEqual(r.e,'long');refuse++;continue}
  // Passé le premier refus, tout texte plus long est refusé aussi.
  assert.strictEqual(refuse,0,'accepté après un refus : '+n);
  assert.ok(r.pages.length<=C.PAGES_MAX&&C.pareil(r.pages.flatMap(p=>p.ar),m.ar),'entier '+n);
  const t=r.pages[0].traits.find(x=>x.g==='ar').taille;
  assert.ok(t>=44&&t<=62,'taille '+t);
  // On ne rétrécit que pour tenir en dix cartes.
  if(t<62){retreci++;assert.ok(r.pages.length>=C.PAGES_MAX-1,n+' : '+r.pages.length+' cartes à '+t)}
 }
 assert.ok(retreci>0&&refuse>0,retreci+' '+refuse)
});
test('composer : un mot plus large que la carte n’est jamais coupé, la carte est refusée',()=>{
 assert.strictEqual(C.composer({genre:'vers',fr:'x'.repeat(400)},'statut',mesure).e,'mot');
 assert.strictEqual(C.composer({genre:'vers',fr:''},'statut',mesure).e,'vide');
 assert.strictEqual(C.composer({genre:'verset',ar:phraseAr(6000)},'carre',mesure).e,'long')
});
test('composer : une étape avec image garde le haut pour l’image, et le titre vient d’abord',()=>{
 const r=C.composer({genre:'etape',image:'x',tete:'Nom d’essai',titre:'Un titre d’essai assez long pour passer à la ligne suivante',date:'vers 1900',fr:phrase(50),ref:'Essai'},'statut',mesure);
 assert.strictEqual(r.pages.length,1);
 const p=r.pages[0],F=C.FORMATS.statut;
 assert.ok(r.image[0]>F.h*.300);
 for(const x of p.traits.filter(x=>x.g!=='signature'))assert.ok(x.y>r.image[0],x.g);
 assert.ok(!p.traits.some(x=>x.g==='embleme'));
 const g=p.traits.map(x=>x.g);
 assert.ok(g.indexOf('titre')<g.indexOf('date')&&g.indexOf('date')<g.indexOf('fr'));
 assert.ok(C.pareil(p.titre,'Un titre d’essai assez long pour passer à la ligne suivante'))
});
test('modèle, légende et lecture à voix haute',()=>{
 assert.strictEqual(C.modele({}),null);
 const m=C.modele({genre:'inconnu',fr:' a  b ',ref:'R',credit:'K',tete:'T'});
 assert.strictEqual(m.genre,'vers');assert.strictEqual(m.fr,'a b');
 assert.strictEqual(C.legende(m),'T · R');
 const r=C.composer(m,'carre',mesure);
 assert.strictEqual(C.lire(r.modele,r.pages[0]),'T\na b\nR\nK');
 assert.strictEqual(C.chiffres(286),'٢٨٦')
});
test('tout texte, toute largeur : jamais un signe perdu',()=>{
 let g=7;const alea=()=>(g=(g*1103515245+12345)%2147483648)/2147483648;
 for(let i=0;i<300;i++){
  const n=1+Math.floor(alea()*120),t=Array.from({length:n},()=>alea()<.08?'\n':alea()<.5?motAr(Math.floor(alea()*10)):mot(Math.floor(alea()*12))).join(' '),w=80+alea()*900;
  assert.ok(C.pareil(C.couper(t,w,large(9)),t),t)
 }
});
