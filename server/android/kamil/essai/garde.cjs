/* Limites d'usage : une adresse insiste, les autres ne doivent rien remarquer. Quarante connexions à la vraie base, demandes simultanées,
   une transaction et une adresse par demande, comme chez l'hébergeur. Usage : KAMIL_PG=postgres://… node garde.cjs [lecteurs] */
const assert=require('node:assert/strict'),KC=require('../commun.js'),{Client}=require(process.env.KAMIL_PG_MODULE||'pg');
assert.match(process.env.KAMIL_PG||'',/127\.0\.0\.1|localhost/,'Base locale seulement.');
const LECTEURS=+process.argv[2]||300,run='g'+Date.now(),jeton=x=>String(run+x).padEnd(24,'_'),BUSY='{"e":"busy"}',S=[1,670,1365,2030,2933,3789,4631];
(async()=>{
 const L=await Promise.all(Array.from({length:40},async()=>{const d=new Client({connectionString:process.env.KAMIL_PG});await d.connect();return d}));
 const sql=async(q,v)=>(await L[0].query(q,v)).rows;
 const demander=async(d,ip,a,x)=>{
  await d.query('begin');
  try{
   await d.query("select set_config('request.headers',$1,true)",[JSON.stringify({'cf-connecting-ip':ip})]);
   const r=(await d.query('select public.community_kamil($1,$2) r',[a,JSON.stringify(x)])).rows[0].r;await d.query('commit');return r;
  }catch(e){await d.query('rollback');throw e}
 };
 // n demandes, servies par les quarante connexions à la fois.
 const foule=async(n,f)=>{const R=[];let i=0;await Promise.all(L.map(async d=>{while(i<n){const k=i++;R[k]=await f(d,k)}}));return R};
 const creer=(d,ip,i)=>demander(d,ip,'new',{admin:jeton(i),t:'Essai des limites',r:'h',m:'manzil',s:S,g:0});
 const compte=R=>{const ok=R.filter(r=>r.c).length;assert.ok(R.every(r=>r.c||JSON.stringify(r)===BUSY),'réponse inattendue');return ok};
 const[{un}]=await sql("select un::int from turath_private.garde_plafonds where quoi='kamil-new'");
 const total=async()=>(await sql("select turath_private.garde_pris('kamil-new',1)::int n"))[0].n,avant=await total();
 // Une adresse demande bien plus de Kamils qu'elle n'en a le droit : elle obtient exactement sa part, les refus ne prennent rien aux autres.
 let t=Date.now();const ok=compte(await foule(un+80,(d,i)=>creer(d,'192.0.2.1',i)));t=Date.now()-t;
 assert.equal(ok,un);assert.equal(await total()-avant,un);
 const voisin=await creer(L[1],'192.0.2.2','voisin');assert.ok(voisin.c,'la connexion voisine est bloquée');
 console.log(`PASS une adresse : ${un+80} créations simultanées, exactement ${ok} acceptées (${t} ms) ; la connexion voisine crée le sien`);
 // Une assemblée entière derrière une seule adresse d'opérateur : personne n'est refusé.
 const ip='198.51.100.1',c=(await creer(L[0],ip,'chef')).c;t=Date.now();let appels=0;
 const servi=r=>{appels++;assert.ok(!r.e,'refusé : '+JSON.stringify(r));return r};
 await foule(LECTEURS,async(d,i)=>{
  const dev=jeton('l'+i);let r=servi(await demander(d,ip,'state',{c,dev}));
  const[n,a,b]=servi(await demander(d,ip,'take',{c,dev,q:'1'})).part;
  for(let k=0;k<4;k++)r=servi(await demander(d,ip,'state',{c,dev,v:r.v,l:r.l,pos:a}));
  servi(await demander(d,ip,'done',{c,dev,n,a,b}));
 });
 const fin=await demander(L[0],ip,'state',{c,dev:jeton('l0')});
 assert.equal(fin.n,LECTEURS);assert.equal(fin.k,Math.floor(LECTEURS/S.length));
 t=Date.now()-t;console.log(`PASS assemblée : ${LECTEURS} lecteurs derrière une seule adresse, ${appels} demandes, aucune refusée (${(t/appels*L.length).toFixed(1)} ms par demande, ${L.length} à la fois)`);
 // Trente et un vieux tours restent ouverts, chacun pour une page que son lecteur a emportée. La réponse à un lecteur reste assez courte pour partir
 // toujours, sans être comptée, et il voit pourtant la même chose que l'organisateur, qui reçoit tout.
 {
  const P=Array.from({length:604},(_,i)=>1+i*10),admin=jeton('vieux'),c=(await demander(L[0],'192.0.2.7','new',{admin,t:'Vieux tours',r:'h',m:'page',s:P,g:0})).c;
  const[{id}]=await sql('select id from turath_private.kamils where code=$1',[c]),part=n=>P[n*7],vues={},max={debut:0,ensuite:0,chef:0};
  for(let n=1;n<32;n++){
   await sql(`update turath_private.kamil_parts set taken=now(),state=case when a=$3 then 1 else 2 end,done=case when a<>$3 then now() end,
     holder=case when a=$3 then sha256(convert_to($4,'UTF8')) end where kamil=$1 and round=$2`,[id,n,part(n),jeton('parti'+n)]);
   await sql('select turath_private.kamil_next($1)',[id]);
  }
  await sql('select turath_private.kamil_bump($1)',[id]);
  const faire=async(a,x)=>{const r=await demander(L[0],'192.0.2.7',a,{c,...x});assert.ok(!r.e,a+' : '+JSON.stringify(r).slice(0,80));return r};
  const voir=async(qui,x)=>{
   const v=vues[qui],[{t}]=await sql("select public.community_kamil('state',$1)::text t",[JSON.stringify({c,...x,...(v?{v:v.v,l:v.l}:{})})]),r=JSON.parse(t),m=qui==='chef'?'chef':r.s?'debut':'ensuite';
   max[m]=Math.max(max[m],Buffer.byteLength(t));return vues[qui]=KC.fusion(v,r);
  };
  const comparer=async()=>{
   const C=await voir('chef',{admin}),n=KC.courant(C);
   for(const[qui,x]of[['tele',{}],['neuf',{dev:jeton('neuf')}],['ancien',{dev:jeton('parti3')}]]){
    const V=await voir(qui,x),me=(V.me||[]).filter(y=>y[3]!==2),siennes=k=>KC.parts(k).filter(p=>me.some(y=>y[0]===p.n&&y[1]===p.a));
    assert.equal(KC.courant(V),n);assert.deepEqual(KC.tour(V,n),KC.tour(C,n));assert.deepEqual(siennes(V),siennes(C));assert.equal(siennes(V).length,me.length);
    for(const r of V.rd)assert.deepEqual(r,C.rd.find(y=>y[0]===r[0]));
   }
  };
  const lire=async()=>{const[n,a,b]=(await faire('take',{dev:jeton('neuf')})).part;await comparer();await faire('done',{dev:jeton('neuf'),n,a,b});await comparer()};
  await comparer();
  // Plus aucune page libre, puis de nouveau. L'organisateur rend les pages abandonnées, sauf celle du tour 3 ; deux tours sont redécoupés ; les tours
  // se terminent l'un après l'autre.
  for(const[de,a]of[[0,1],[1,0]]){await sql('update turath_private.kamil_parts set state=$3 where kamil=$1 and round=32 and state=$2',[id,de,a]);await sql('select turath_private.kamil_bump($1)',[id]);await comparer()}
  await faire('mark',{admin,st:0,lot:Array.from({length:31},(_,i)=>[i+1,part(i+1),1]).filter(x=>x[0]!==3)});await comparer();
  for(let i=0;i<3;i++)await lire();
  await faire('cut',{admin,s:[part(20)+4]});await comparer();
  for(let i=0;i<24;i++)await lire();
  await faire('done',{dev:jeton('parti3'),n:3,a:part(3),b:part(3)+9});await comparer();
  // « debut » compte le découpage de chaque tour redécoupé : c'est la réponse la plus lourde, envoyée une fois à chacun.
  assert.ok(max.ensuite<4000&&max.debut<16000&&max.chef>18000,JSON.stringify(max));
  console.log(`PASS vieux tours : 31 tours ouverts, un lecteur reçoit ${max.ensuite} octets au plus (l'organisateur ${max.chef}) et voit les mêmes parts`);
 }
 // Au changement de jour, les empreintes de la veille s'effacent sans qu'aucune demande n'attende ni n'échoue.
 await sql("insert into turath_private.garde_connexions(jour,cle,quoi,n) select (now() at time zone 'utc')::date-1,sha256(i::text::bytea),'kamil-new',1 from generate_series(1,20000) i");
 t=Date.now();assert.equal(compte(await foule(40,(d,i)=>creer(d,'203.0.113.'+i,'jour'+i))),40);
 assert.equal((await sql("select count(*)::int n from turath_private.garde_connexions where jour<(now() at time zone 'utc')::date"))[0].n,0);
 console.log(`PASS lendemain : 20000 empreintes effacées pendant 40 créations simultanées (${Date.now()-t} ms)`);
 // Le total commun : au pire dépassé du nombre de demandes simultanées. Ensuite chaque connexion garde sa petite part du jour, exactement.
 const[{garanti}]=await sql("select garanti::int from turath_private.garde_plafonds where quoi='kamil-new'");
 await sql("update turath_private.garde_plafonds set garanti=0,tous=(select n from turath_private.garde_totaux where quoi='kamil-new')+20 where quoi='kamil-new'");
 const tous=compte(await foule(200,(d,i)=>creer(d,`203.0.113.${100+i%100}`,'tous'+i)));
 assert.ok(tous>=20&&tous<20+L.length,tous+' acceptées');assert.equal(JSON.stringify(await creer(L[0],'192.0.2.3','tard')),BUSY);
 await sql('update turath_private.garde_plafonds set garanti=$1 where quoi=$2',[garanti,'kamil-new']);
 for(const k of[3,4])assert.equal(compte(await foule(60,(d,i)=>creer(d,'192.0.2.'+k,`part${k}_${i}`))),garanti);
 assert.equal(JSON.stringify(await creer(L[0],'192.0.2.1','encore')),BUSY);
 await sql("update turath_private.garde_plafonds set tous=5000 where quoi='kamil-new'");
 console.log(`PASS total commun : 200 demandes pour 20 places, ${tous} acceptées ; ensuite chaque connexion en crée encore ${garanti}, pas une de plus`);
 await sql('truncate turath_private.kamils cascade');await Promise.all(L.map(d=>d.end()));
})().catch(e=>{console.error(e);process.exit(1)});
