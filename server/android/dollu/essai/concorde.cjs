// Le serveur et coeur.js répondent-ils pareil ? Des centaines d'opérations au hasard, jouées des deux côtés, sur une base d'essai locale.
// Usage : DOLLU_PG=postgres://… node concorde.cjs [tours] [opérations]
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),D=require('../coeur.js');
const pg=process.env.DOLLU_PG;assert.match(pg||'',/127\.0\.0\.1|localhost/,'Base locale seulement.');
const sql=q=>execFileSync('psql',[pg,'-v','ON_ERROR_STOP=1','-qAt','-c',q],{encoding:'utf8',maxBuffer:1<<26}).trim();
const lit=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'::jsonb";
let graine=20261225;const alea=()=>(graine=(graine*1103515245+12345)&0x7fffffff)/0x7fffffff,de=n=>Math.floor(alea()*n),un=l=>l[de(l.length)];
const tours=+process.argv[2]||12,ops=+process.argv[3]||160;let total=0;
for(let t=0;t<tours;t++){
 const admin='adm'+String(t).padStart(3,'0')+'x'.repeat(20),devs=Array.from({length:6},(_,i)=>`dev${t}n${i}`+'y'.repeat(20));
 const textes=Array.from({length:2+de(4)},(_,i)=>({id:'texte'+'abcdef'[i]+'00',t:'Texte '+(i+1),n:de(3),g:1+de(9)}));
 const S=D.salle.creer({admin,k:'q',t:'Cercle '+t,textes});
 S.c=JSON.parse(sql(`select public.community_dollu('new',${lit({admin,k:'q',t:'Cercle '+t,textes})})`)).c;
 const liste=[],attendu=[];
 for(let k=0;k<ops;k++){
  const dev=un(devs),i=un([...S.textes.map(x=>x.id),'inconnu9']),cl=1+de(S.no+2),chef=de(5)===0;let action,d;
  switch(de(9)){
   case 0:case 1:case 2:action='take';d={dev,i,x:un([1,1,2,3,5,0,100]),nom:un(['Awa','','voir www.exemple.fr/x',undefined])};attendu.push(D.salle.prendre(S,d));break;
   case 3:case 4:action='step';d={cl,d:un([1,1,1,-1,2]),...(chef?{admin}:{dev})};attendu.push(D.salle.avancer(S,d));break;
   case 5:action='drop';d={cl,...(chef?{admin}:{dev})};attendu.push(D.salle.rendre(S,d));break;
   case 6:action='rule';d={admin:de(6)?admin:dev,op:'objectif',i,g:1+de(12)};attendu.push(D.salle.regler(S,d));break;
   case 7:action='rule';d={admin,op:'ajout',texte:{id:un(['texteg00','texteh00','textea00','x']),t:un(['Ajout','',' www.a.fr/b']),n:de(3),g:de(6)}};attendu.push(D.salle.regler(S,d));break;
   default:action='rule';d={admin,op:'retrait',i};attendu.push(D.salle.regler(S,d));
  }
  liste.push(`select public.community_dollu('${action}',${lit({...d,c:S.c})})`);
 }
 const recu=sql(liste.join(';\n')).split('\n').map(l=>JSON.parse(l));
 recu.forEach((r,k)=>assert.deepEqual(r,attendu[k],`tour ${t}, opération ${k} : ${liste[k]}`));
 for(const [dev,adm] of [[devs[0]],[devs[3]],[undefined,admin]]){
  const e=JSON.parse(sql(`select public.community_dollu('get',${lit({c:S.c,dev,admin:adm})})`));
  delete e.la;e.textes.forEach(x=>delete x.pr);
  assert.deepEqual(e,D.salle.etat(S,dev,adm),`tour ${t} : état final`);
 }
 total+=ops;
}
console.log(`PASS concordance : ${total} opérations, ${tours} salles, le serveur et l'appareil répondent pareil`);
