/* Ce que l'oreille doit entendre d'une voix calée par l'atelier : node --test oreille.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),O=require('./oreille.js');
const DITS=Array.from({length:40},(_,i)=>[i*1400,i,1]),REPERES=DITS.flatMap(r=>[r,[r[0]+700,r[1],2]]),BILAN={incertain:'',ecouter:[14000,7000],faibles:[[28000,30800]]};
const premier=()=>O.choisir(REPERES,BILAN,()=>.5),entendre=e=>({...e,vus:[...new Set([...e.vus,...e.l])]});
/* L'écoute et les repères, une fois un début déplacé. */
const bouger=(e,r,ms,d)=>{const s=r.map(m=>m[0]===ms?[ms+d,...m.slice(1)]:m);return [O.changer(e,r,s),s]};

test('les doutes, les passages mal reconnus, les deux bouts, et dix témoins',()=>{
 const e=premier();
 assert.deepEqual([O.reste(e,REPERES),O.reste({...e,vus:e.l.slice(1)},REPERES),O.reste(null,REPERES,51800),O.reste(null,REPERES).length],[e.l,[0],[53200,54600],40]);
 assert.equal(e.temoins.length,10);assert.equal(e.l.length,2+2+3+10);
 for(const ms of [0,7000,14000,28000,29400,30800,54600])assert.ok(e.l.includes(ms)&&!e.temoins.includes(ms),String(ms));
 assert.ok(e.l.every((ms,i)=>(!i||ms>e.l[i-1])&&DITS.some(r=>r[0]===ms)),'des débuts de vers, dans l’ordre');
 for(let k=0;k<50;k++){const t=O.choisir(REPERES,BILAN).temoins;assert.equal(new Set(t).size,10);assert.ok(t.at(-1)-t[0]>30000,'un peu partout')}
});
test('tout s’écoute quand l’atelier le demande, ou quand la voix est courte',()=>{
 assert.equal(O.choisir(REPERES,{...BILAN,incertain:'tout peut être décalé'}),null);
 assert.equal(O.choisir(REPERES.slice(0,40),BILAN),null);
});
test('des témoins justes : c’est fini, même si un début dont l’atelier doutait a bougé',()=>{
 assert.equal(O.suivante(entendre(premier()),REPERES),null);
 const [e,r]=bouger(premier(),REPERES,7000,100);
 assert.deepEqual([e.l.length,e.l.includes(7100),e.l.includes(7000)],[17,true,false]);
 assert.equal(O.suivante(entendre(e),r),null);
});
test('un témoin faux : dix autres. Encore un : tout le reste',()=>{
 const t=premier().temoins,[un,r1]=bouger(premier(),REPERES,t[4],-100),deux=O.suivante(entendre(un),r1,()=>.5);
 assert.deepEqual([un.l.length,deux.l.length,deux.temoins],[17,10,deux.l]);
 assert.ok(deux.l.every(ms=>!un.l.includes(ms)),'de nouveaux témoins');
 assert.equal(O.suivante(entendre(deux),r1),null,'ceux-là sont justes');
 const [trois,r2]=bouger(deux,r1,deux.temoins[0],100),tout=O.suivante(entendre(trois),r2);
 assert.deepEqual([tout.l.length,tout.temoins],[40-17-10,[]]);
 assert.equal(O.suivante(entendre(tout),r2),null);
 // Deux faux dès le premier tour : tout le reste aussitôt.
 const [x,r3]=bouger(un,r1,t[7],200);
 assert.deepEqual(O.suivante(entendre(x),r3).l.length,40-17);
 // Avancé puis remis à sa place, un témoin était juste.
 const [y,r4]=bouger(un,r1,t[4]-100,100);
 assert.deepEqual([r4,O.suivante(entendre(y),r4)],[REPERES,null]);
});
test('un repère ajouté à la main s’écoute ; une sauvegarde ne rend que des instants de cette voix',()=>{
 const plus=[...REPERES.slice(0,2),[1100,0,0],...REPERES.slice(2)],e=O.changer(premier(),REPERES,plus);
 assert.ok(e.l.includes(1100));assert.equal(O.suivante(entendre(e),plus),null);
 assert.deepEqual(O.lire(JSON.parse(JSON.stringify(premier())),REPERES),premier());
 assert.deepEqual(O.lire({l:[7000,'x',700,3],temoins:[7000,6900,-1],vus:null,encore:1},REPERES),{l:[7000],temoins:[6900,7000],vus:[]});
 for(const x of [null,{},{l:[]},{l:[3]},{l:'7000'}])assert.equal(O.lire(x,REPERES),null);
});
