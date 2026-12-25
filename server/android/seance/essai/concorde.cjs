// Le serveur et coeur.js répondent-ils pareil ? Des fiches et des opérations au hasard, jouées des deux côtés, sur une base d'essai locale.
// Usage : SEANCE_PG=postgres://… node concorde.cjs [tours] [opérations]
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),C=require('../coeur.js');
const pg=process.env.SEANCE_PG;assert.match(pg||'',/127\.0\.0\.1|localhost/,'Base locale seulement.');
const sql=q=>execFileSync('psql',[pg,'-v','ON_ERROR_STOP=1','-qAt','-c',q],{encoding:'utf8',maxBuffer:1<<26}).trim();
const lit=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'::jsonb";
let graine=20261225;const alea=()=>(graine=(graine*1103515245+12345)&0x7fffffff)/0x7fffffff,de=n=>Math.floor(alea()*n),un=l=>l[de(l.length)];
const IDS=['ouverture1','kamil00001','dollu00001','partage001','cloture001','causerie01'];
const BONS=['Veillée du jeudi','  Soirée   des\tjardins ','Le cercle\u00a0des amis\u2003du matin','x'.repeat(70),'بستان الصباح','a\u202eb\u0007c','Rendez-vous, au marché ; porte 2'];
// Une fiche acceptable, tirée au hasard : champs présents ou absents, date ou jour de la semaine, étapes avec ou sans code.
function bonne(){
 const ids=IDS.slice().sort(()=>alea()-.500).slice(0,1+de(6)),f={t:un(BONS),e:ids.map(id=>{
  const k=un(['','','k','d','q']),y={id,t:un(BONS)};
  if(de(2))y.h=un(['','20:30','07:05','23:59']);
  if(k||de(2))y.k=k;
  if(k&&de(2))y.c=un(['','ABC234','ZZZ999']);else if(!de(4))y.c=un(['',null]);
  return y})};
 if(de(2))f.g=un(BONS.concat(['A','',null]));
 if(de(2))f.l=un(BONS.concat(['']));
 if(de(3))f.n=un(BONS.concat(['y'.repeat(300),'']));
 const sorte=de(3);
 if(sorte===0)f.d=un(['2026-12-31','2028-02-29','2027-01-01']);else if(sorte===1){f.j=un([0,4,6]);if(de(2))f.d=''}else if(de(2)){f.d='';f.j=un([-1,null])}
 if(de(2))f.h=un(['','21:00','00:00',null]);
 return f;
}
// Les défauts, un seul à la fois : chacun doit faire refuser la fiche des deux côtés.
const DEFAUTS=[f=>{f.t=un(['A','',' ',42,'voir www.exemple.fr/x','lire https://exemple.fr'])},f=>{f.g=un([3,'page exemple.org/a',[]])},f=>{f.l=un(['plan : site.fr/x',{}])},f=>{f.n=un([false,'www.exemple.fr/x'])},
 f=>{f.d=un(['2027-02-29','2026-04-31','2026-13-01','demain',20261231,'2019-01-01']);delete f.j},f=>{f.d='2026-12-31';f.j=4},f=>{f.j=un([7,-2,1.500,'4',true]);f.d=''},f=>{f.h=un(['24:00','21h','9:00',21])},
 f=>{f.e=un([[],'x',null,Array.from({length:25},(_,i)=>({id:'etape'+String(i).padStart(3,'0'),t:'Étape'}))])},f=>{f.e[0].id=un(['court','MAJUSCULE1',7,null,'tropdecaracteres'])},
 f=>{f.e.push({...f.e[0]})},f=>{f.e[de(f.e.length)].t=un(['',' ',42,null,'a.fr/b'])},f=>{f.e[de(f.e.length)].h=un(['25:00','9:00',7])},f=>{f.e[de(f.e.length)].k=un(['z','K',1])},
 f=>{const y=f.e[de(f.e.length)];y.k='';y.c='ABC234'},f=>{const y=f.e[de(f.e.length)];y.k='k';y.c=un(['abc234','ABCDE1','ABC23',7])},f=>{f.e[de(f.e.length)]=un([null,'x',[],3])}];
function fiche(){
 if(!de(30))return un([null,[],'fiche',7,{t:'Sans étapes'}]);
 const f=bonne();if(!de(3))un(DEFAUTS)(f);
 return f;
}
const tours=+process.argv[2]||10,ops=+process.argv[3]||120;let total=0,refus=0;
for(let t=0;t<tours;t++){
 const admin='adm'+String(t).padStart(3,'0')+'x'.repeat(20),autre='autre'+String(t).padStart(3,'0')+'z'.repeat(20);
 // La fiche de départ doit être acceptable : on en tire jusqu'à en trouver une, en vérifiant que les refus concordent.
 let f,S;
 for(;;){
  f=fiche();total++;
  const r=JSON.parse(sql(`select public.community_seance('new',${lit({admin,f})})`)),m=C.serveur.creer({admin,f},r.c);
  if(m.e){assert.deepEqual(r,m,`tour ${t}, création : ${JSON.stringify(f)}`);refus++;continue}
  delete r.vus;assert.deepEqual(r,C.serveur.etat(m,true),`tour ${t}, création : ${JSON.stringify(f)}`);S=m;break;
 }
 const liste=[],attendu=[];
 for(let k=0;k<ops;k++){
  const qui=de(6)?admin:un([autre,'court',undefined]);let action,d;
  if(de(3)){action='cur';d={admin:qui,id:un(IDS.concat(['','inconnue01',undefined,3]))};attendu.push(C.serveur.pointer(S,d))}
  else{action='set';d={admin:qui,f:fiche()};attendu.push(C.serveur.poser(S,d))}
  liste.push(`select public.community_seance('${action}',${lit({...d,c:S.c})})`);
 }
 const recu=sql(liste.join(';\n')).split('\n').map(l=>JSON.parse(l));
 recu.forEach((r,k)=>{delete r.vus;if(r.e)refus++;assert.deepEqual(r,attendu[k],`tour ${t}, opération ${k} : ${liste[k]}`)});
 for(const adm of [undefined,admin]){
  const e=JSON.parse(sql(`select public.community_seance('get',${lit({c:S.c,admin:adm})})`));delete e.vus;
  assert.deepEqual(e,C.serveur.etat(S,!!adm),`tour ${t} : état final`);
 }
 assert.deepEqual(JSON.parse(sql(`select public.community_seance('close',${lit({c:S.c,admin})})`)),{ok:1});
 total+=ops;
}
assert.ok(refus>total/5&&refus<total*.700,'le tirage doit mêler acceptations et refus : '+refus+' sur '+total);
console.log(`PASS concordance : ${total} opérations, dont ${refus} refus, ${tours} fiches ; le serveur et l'appareil répondent pareil`);
