/* Les essais de l'Apprentissage. Les séances de essais/seances.json viennent de vraies récitations, passées dans le moteur de l'application. */
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path');
global.AsrText=fs.existsSync(path.join(__dirname,'asr-text.js'))?require('./asr-text'):require(path.join(process.cwd(),'asr-text.js'));
const racine=fs.existsSync(path.join(__dirname,'quran-data.json'))?__dirname:process.cwd(),Q=JSON.parse(fs.readFileSync(path.join(racine,'quran-data.json'))),corpus=require(path.join(racine,'quran-core.js')).make(Q);
const O=require('./oreille'),S=require('./seance'),T=require('./textes'),M=require('./memoire'),R=require('./reperage');
const seances=JSON.parse(fs.readFileSync(path.join(__dirname,'essais/seances.json'))),lexique=new Set(Q.text.flatMap(t=>AsrText.words(t))),rep=R.ouvrir(corpus);
const situer=t=>{const x=rep.certain(t);return x&&{cle:corpus.byId(x.v).key}};
const texte=(s,x,y)=>Array.from({length:y-x+1},(_,i)=>({cle:s+':'+(x+i),mots:O.mots(corpus.byKey(s+':'+(x+i)).ar)}));
function jouer(id,passage,plus={}){
  const x=seances.find(y=>y.id===id),[s,p,q]=(passage||x.passage).split(/[:-]/).map(Number),o=S.ouvrir(texte(s,p,q),{lexique,situer,...plus}),vus=[];let derive=null,t=0;
  for(const [i,borne,debut,fin,texte,temps] of x.fenetres){t=fin;const r=o.recevoir({id:i,final:borne!=='partial',borne,debut,fin,texte,temps},fin);if(r){vus.push(...r.nouveaux.map(w=>[w,fin]));derive=r.derive||derive}}
  return {o,vus,derive,b:o.bilan(),t};
}
const dit=(o,p)=>o.versets[p.v].cle+' '+p.type;

test('Une récitation juste : tous les mots se révèlent, aucune fausse alerte',()=>{
  for(const [id,n] of [['mulk',117],['reprise',38],['w-ala',72]]){const {o,b,vus}=jouer(id);a.equal(new Set(vus.map(x=>x[0])).size,n,id);a.equal(b.endroits.length,0,id);a.ok(b.notes.every(x=>x.note===3),id);a.ok(o.fini,id)}
  const {vus}=jouer('mulk');let max=0;for(const [w] of vus){a.ok(w>=max-3,'les mots viennent dans l’ordre, à un petit mot près');max=Math.max(max,w)}
});
test('Une voix de Warsh se suit aussi avec le texte Hafs',()=>{const {b}=jouer('w-ala');a.equal(b.dits,72)});
test('Un verset sauté est signalé, et lui seul',()=>{
  const {o,b}=jouer('oubli-verset');a.deepEqual(b.endroits.map(p=>dit(o,p)),['67:3 manque']);a.deepEqual(b.notes.map(x=>x.note),[3,3,0,3,3]);
});
test('Un mot sauté est signalé',()=>{const {o,b}=jouer('oubli-mot'),p=b.endroits[0];a.equal(dit(o,p),'67:2 manque');a.match(o.versets[1].mots[o.W[p.a].m].t,/وَٱلْحَيَوٰةَ/)});
test('« رحيم » à la place de « حكيم » : le mot entendu est montré',()=>{const {o,b}=jouer('fin-changee');a.deepEqual(b.endroits.map(p=>dit(o,p)+' '+p.entendu),['5:38 autre رحيم'])});
test('La fin d’un autre verset est vue',()=>{const {o,b}=jouer('mot-change');a.deepEqual(b.endroits.map(p=>dit(o,p)),['59:23 manque']);a.equal(b.notes[1].note,1)});
test('Un long arrêt au milieu d’un verset est une hésitation, pas une faute',()=>{const {b}=jouer('pause');a.deepEqual(b.endroits.map(p=>p.type),['hesite']);a.deepEqual(b.notes.map(x=>x.note),[3,2])});
test('Réciter un autre passage ne valide rien, et l’application dit où l’on est',()=>{const {b,vus,derive}=jouer('kahf-b');a.equal(vus.length,0);a.equal(b.notes.length,0);a.match(derive.cle,/^18:/)});
test('« C’était juste » retire le signe',()=>{const {o,b}=jouer('fin-changee');o.juste(b.endroits[0].a);a.equal(o.bilan().endroits.length,0)});
test('Une séance qui commence en route ignore ce qui précède',()=>{
  const x=seances.find(y=>y.id==='mulk'),t=x.fenetres.find(f=>f[4].includes('الذي خلق الموت'))[3],{vus}=jouer('mulk','67:1-10',{apres:t});a.ok(vus.length);a.ok(vus.every(([,f])=>f>=t));
});
test('L’aide vient après un silence : une lettre, puis le mot',()=>{
  const {o,t}=jouer('oubli-mot','67:1-6',{souffle:5}),w=o.suivant();a.equal(o.battre(t+3),null);a.deepEqual(o.battre(t+5.1),{w,degre:1});a.equal(o.battre(t+6),null);const r=o.battre(t+7.7);a.equal(r.degre,2);a.equal(r.w,w);a.notEqual(o.suivant(),w);
  a.equal(o.battre(t+9),null,'le compte repart');a.equal(o.indice(t+9).degre,1);a.equal(o.indice(t+9.2).degre,2);a.equal(o.bilan().signes.get(w).type,'aide');
});
test('Les signes de pause restent avec leur mot',()=>{const m=O.mots('ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًۭى ۞ لِّلْمُتَّقِينَ');a.equal(m.length,7);a.ok(m[3].t.endsWith('ۛ'));a.ok(m[6].t.startsWith('۞'))});

test('Retrouver un passage : certain seulement quand il est unique',()=>{
  a.equal(situer('الذي خلق سبع سموت طباقا').cle,'67:3');a.equal(situer('وللذين كفروا بربهم عذاب جهنم').cle,'67:6');a.equal(situer('فباي ءالاء ربكما تكذبان'),null);a.equal(situer('الله'),null);
});
test('Les versets qui se ressemblent',()=>{a.equal(rep.jumeaux('2:62')[0].cle,'5:69');a.equal(rep.jumeaux('2:48')[0].cle,'2:123');a.equal(rep.jumeaux('17:31')[0].cle,'6:151');a.deepEqual(rep.jumeaux('112:1'),[]);const [x,y]=rep.differences(corpus.byKey('2:48').ar,corpus.byKey('2:123').ar);a.ok(x.length&&y.length)});

test('Warsh dans la numérotation de l’application',()=>{
  a.deepEqual(T.regrouper(['a ۖ','ا ب ۖ ت','ث'].slice(1),[2,1,1],''),['ا ب ۖ','ت','ث']);a.throws(()=>T.regrouper(['ب ت'],[1],''));a.equal(T.regrouper(['ب ت'],[0,2],'بسم')[0],'بسم');
});
test('Un texte ajouté : une ligne à la fois, avec ou sans lettres arabes',async()=>{
  const t=T.ouvrir({corpus:Q,coupes:[],livre:async()=>['بيت أول للتجربة','','Ligne en français','***']}),l=await t.texte('x1');
  // Une œuvre corrigée s'apprend corrigée ; un livre, qui ne change pas, n'est lu qu'une fois.
  let dit='Le vent se lève';const o=T.ouvrir({corpus:Q,coupes:[],livre:async()=>[dit]});for(const id of ['oe_x','x'])await o.texte(id);dit='Le vent tombe';a.deepEqual([(await o.texte('oe_x'))[0].t,(await o.texte('x'))[0].t],['Le vent tombe','Le vent se lève']);
  a.deepEqual(l.map(v=>[v.cle,v.arabe,v.mots.length]),[['Lx1:1',true,3],['Lx1:2',false,3]]);
});

test('La mémoire : réussir éloigne le retour, oublier le rapproche',()=>{
  let r=M.apres(null,3,100);a.deepEqual(r,[4,100,1]);a.equal(M.echeance(r),104);
  const suite=[];for(let i=0;i<7;i++){const j=M.echeance(r);r=M.apres(r,3,j);suite.push(M.attente(r[0]))}a.ok(suite.every((x,i)=>!i||x>=suite[i-1]));a.equal(suite.at(-1),60);
  const o=M.apres(r,0,500);a.ok(o[0]<=6&&M.echeance(o)<=506);a.ok(M.apres([10,0,1],2,10)[0]>10);a.ok(M.apres([10,0,1],1,10)[0]<M.apres([10,0,1],2,10)[0]);
  a.ok(Math.abs(M.souvenir([10,0,1],10)-.9)<1e-9);
});
test('Une révision en avance compte peu',()=>{const r=[10,100,3];a.ok(M.apres(r,3,101)[0]<M.apres(r,3,110)[0])});
test('Les passages du jour, le plus fragile d’abord',()=>{
  const e=M.vide();for(const [k,r] of Object.entries({'67:1':[4,90,1],'67:2':[4,90,1],'67:4':[4,90,1],'67:20':[1,99,1],'2:255':[1,80,1,[3]],'36:1':[30,99,2]}))e.versets[k]=r;
  a.deepEqual(M.passages(e,100).map(p=>`${p.s}:${p.a}-${p.b}`),['2:255-255','67:1-4','67:20-20']);const x=M.eclair(e,100,()=>70);a.equal(x.passages.length,2);a.equal(x.passages[0].s,'2');a.equal(M.aVenir(e,100)[0],5);
});
test('« Je connais déjà » étale les vérifications',()=>{const e=M.vide();a.equal(M.declarer(e,Array.from({length:45},(_,i)=>'78:'+(i+1>40?i-39:i+1)),100,10),40);const d=M.aVenir(e,100,8);a.deepEqual(d.slice(0,6),[10,10,10,10,0,0]);a.equal(M.declarer(e,['78:1'],100),0)});
test('Un jour manqué n’efface rien',()=>{const e=M.vide();for(const j of [100,99,97,80,60])e.jours[j]=1;a.equal(M.regularite(e,100),4);a.equal(M.regularite(e,101),4)});
test('Un stockage abîmé ne casse rien',()=>{
  a.deepEqual(M.nettoyer('x'),M.vide());const e=M.nettoyer({v:1,objectif:7,versets:{'1:1':[1,2,3],'x':[1,2,3],'1:2':[NaN,1,1],'1:3':[4,10,1,[2,999]]},cours:{s:200,a:1,b:2,i:1},khassida:{livre:'b-1',a:1,b:9,i:4,niveau:2},reglages:{fois:4,vitesse:.85}});
  a.deepEqual(Object.keys(e.versets),['1:1','1:3']);a.deepEqual(e.versets['1:3'],[4,10,1,[2]]);a.equal(e.objectif,0);a.equal(e.cours,null);a.deepEqual(e.khassida,{livre:'b-1',a:1,b:9,i:4,niveau:2});a.equal(M.nettoyer({v:1,cours:{livre:'x',a:1,b:2,i:1}}).cours,null);a.equal(e.reglages.fois,3);a.equal(e.reglages.vitesse,.85);
});
test('Les anciennes révisions gardent leurs dates',()=>{const e=M.reprendre(M.vide(),JSON.stringify([{key:'2:255',due:20000,level:3},{key:'x',due:1,level:1}]),JSON.stringify({s:67,from:1,to:7,pos:3}));a.equal(M.echeance(e.versets['2:255']),20000);a.deepEqual(e.cours,{s:67,a:1,b:7,i:3,niveau:3})});
