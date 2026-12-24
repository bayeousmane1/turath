const test=require('node:test'),a=require('node:assert/strict'),C=require('./coeur.js'),M=require('./magasin.js');
const r=[[50,0,1],[100,0,2],[150,0,2],[200,0,0],[300,0,0],[400,-1,0],[500,1,1],[600,0,1]];
const p={id:'vent',nom:'Vent',duree:800,type:'audio/wav',octets:1,sha256:'a'.repeat(64),reperes:r};
const f={schema:'turath-oeuvre-1',id:'jardin',maitre:'Jardinier',titre:'Matin',arabe:'',source:{texte:'Carnet'},genre:'poeme',statut:'a-relire',parties:[],vers:[['La brise','ouvre les roses'],['Le vent','ferme la porte']],pistes:[p]};
test('dichotomie',()=>{
 a.equal(C.trouver([],1),-1);a.deepEqual([0,50,128,999].map(t=>C.trouver(r,t)),[-1,0,1,7]);
 a.equal(C.trouver(Array.from({length:5000},(_,i)=>[i]),4988),4988)
});
test('reprises et refrain',()=>{a.equal(C.passage(r,0,101),3);a.equal(C.passage(r,0,790),0);a.equal(r[C.trouver(r,450)][1],-1);a.equal(r[C.trouver(r,170)][2],2)});
test('trois fois puis suite à plusieurs vitesses',()=>{
 for(const vitesse of [.75,1,1.25]){
 const b=C.boucle(p,0,0,170,3);a.equal(b.debut,50);a.equal(b.fin,400);a.deepEqual([1,2,3].map(()=>C.retour(b,Math.ceil(400/vitesse)*vitesse)),[true,true,false])
 }
 a.equal(C.boucle(p,0,1,0,5).fin,600)
});
for(const sep of ['***','*','…','|','\t','\n'])test('séparation '+JSON.stringify(sep),()=>a.deepEqual(C.decouper('Brise'+sep+'légère')[0].slice(0,2),['Brise','légère']));
test('colonnes et recherche',()=>{a.deepEqual(C.decouper('a|b|c|d|e')[0],['a','b','c','d','e']);a.equal(C.plier('Été رِيح rīḥ'),'ete ريح rih')});
test('refus',async()=>{for(const changer of [x=>x.id='../',x=>x.source.texte='',x=>x.vers=[],x=>x.vers[0][1]=1,x=>x.statut='relu',x=>x.pistes[0].reperes.reverse(),x=>x.pistes[0].reperes[0][1]=2,x=>x.pistes[0].url='x']){let x=structuredClone(f);changer(x);a.throws(()=>C.verifier(x))}await a.rejects(C.controler(p,new Blob(['x'])))});
test('restauration répétée',()=>{const x=M.neuf(f);x.notes[1]='Rose';x.favoris=[0];x.positions.vent=50;const y=JSON.parse(JSON.stringify(x));a.deepEqual(M.reunir(M.reunir(null,y),y),x)});
