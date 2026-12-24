/* Le moteur sans Internet (moteur.js) et le module SQL doivent répondre exactement la même chose.
   Usage : KAMIL_PG=postgres://… node concorde.cjs [scénarios] [actions] ; la base ne contient que des essais. */
const KC=require('./commun.js'),D=require('./decoupages.js').make(require('./bornes.json')),M=require('./moteur.js'),{Client}=require(process.env.KAMIL_PG_MODULE||'pg');
const N=+process.argv[2]||40,A=+process.argv[3]||120;
let graine=+process.env.GRAINE||20261224;const alea=()=>(graine=graine*48271%2147483647)/2147483647,pris=n=>Math.floor(alea()*n),un=l=>l[pris(l.length)];
const jeton=x=>String(x).padEnd(24,'_');
const net=o=>{if(!o||o.e)return o;const{c,el,who,...x}=o;return{...x,...(who?{who:who.map(w=>[...w.slice(0,4),w[5]===-1,w[6]])}:{})}};
const tri=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:1)):v);
(async()=>{
 const db=new Client({connectionString:process.env.KAMIL_PG});await db.connect();
 const sql=async(a,d)=>(await db.query('select public.community_kamil($1,$2) r',[a,JSON.stringify(d)])).rows[0].r;
 let actions=0;const vus={};
 for(let s=0;s<N;s++){
  await db.query('truncate turath_private.kamil_limits');
  const r=un(['h','w']),m=un(['manzil','juz','hizb','carte','manzil']),n=2+pris(12),d={admin:jeton('chef'+s+'_'+graine),t:`Kamil d'essai ${s}`,r,m,s:D.debuts(r,m,n),g:pris(4)};
  const K=M.creer(d,Date.now()),R=await sql('new',d);if(R.e)throw Error('création '+tri(R));
  K.c=R.c;
  const base=KC.fusion(null,R);let vue=base;const cl={v:0,l:0},gens=['a','b','c','d'].map(jeton);
  for(let i=0;i<A;i++){
   if(alea()<.05){
    // Le temps passe : 6 ou 80 minutes d'un coup, des deux côtés.
    const min=un([6,80]),ms=min*60000;for(const y of K.rd.flatMap(z=>z.p))for(const f of['t','vu','d'])if(y[f])y[f]-=ms;for(const f in K.dev)K.dev[f]-=ms;if(K.debut)K.debut-=ms;
    await db.query(`update turath_private.kamil_parts set taken=taken-interval '${min} min',seen=seen-interval '${min} min',done=done-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
    await db.query(`update turath_private.kamil_devices set seen=seen-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
    await db.query(`update turath_private.kamils set begun=begun-interval '${min} min' where id=(select id from turath_private.kamils where code='${K.c}')`);await db.query(`update turath_private.kamil_rounds set ended=ended-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
   }
   const dev=un(gens),p=un(KC.parts(vue)),chef=alea()<.45,q=chef?{admin:d.admin}:{dev};
   let a=chef?un(['give','mark','mark','cut','open','goal','edit','free','state','open']):un(['take','take','take','take','done','done','undo','back','back','name','state']),x={c:K.c,...q};
   if(alea()<.06)x.admin=jeton('faux');if(alea()<.5)Object.assign(x,cl);if(alea()<.2)x.w=1;
   const mien=un(K.rd.flatMap(y=>y.p.filter(z=>z.h===dev&&z.st===1).map(z=>[y.n,z.a,z.b])));
   if(a==='take'){x.nom=un(['','Awa','  Modou  Fall ','é'.repeat(40)]);x.q=alea()<.2?'meme':'q'+i;if(alea()<.5)Object.assign(x,{n:p.n,a:p.a});if(alea()<.05)x.a=p.a}
   const fini=un(K.rd.flatMap(y=>y.p.filter(z=>z.h===dev&&z.st===2).map(z=>[y.n,z.a,z.b])));
   if(['done','undo','back'].includes(a)){const y=a==='undo'&&fini&&alea()<.8?fini:mien&&alea()<.8?mien:[p.n,p.a,p.b];Object.assign(x,{n:y[0],a:y[1],b:y[2]});if(a==='back'&&alea()<.6)x.at=y[1]+pris(y[2]-y[1]+2)}
   if(a==='name')x.nom=un(['Fatou','']);
   if(a==='state'&&mien)x.pos=mien[1]+pris(5);
   if(a==='give')Object.assign(x,{n:p.n,a:p.a,nom:un(['Serigne','','Awa'])});
   if(a==='mark')Object.assign(x,{n:p.n,a:p.a,st:pris(4)});
   if(a==='cut')x.s=un([D.debuts(r,'rub').slice(pris(200)).slice(0,1+pris(4)),[p.a+1],[],D.debuts(r,'hizb'),[7,7,9]]);
   if(a==='open')x.o=alea()<.8?1:0;if(a==='goal')x.g=pris(6);
   if(a==='edit')Object.assign(x,un([{t:'Autre titre'},{note:'Rendez-vous après la prière'},{t:'x'},{note:'voir https://exemple.org'},{t:'  Titre   bis '}]));
   if(a==='free')x.min=un([3,5,60]);
   if(i===A-1){a='close';x={c:K.c,admin:d.admin}}
   const y=await sql(a,x);let z=x;
   // Le tirage au sort est refait à l'identique : le moteur reprend la part choisie par le serveur.
   if(a==='take'&&!x.a&&y.part)z={...x,n:y.part[0],a:y.part[1]};
   const w=M.agir(K,a,z,Date.now());
   if(tri(net(y))!==tri(net(w)))throw Error(`Écart au scénario ${s}, action ${i} ${a} ${JSON.stringify(x)}\nSQL ${tri(net(y))}\nJS  ${tri(net(w))}`);
   vus[a+(y.e?' '+y.e:'')]=(vus[a+(y.e?' '+y.e:'')]||0)+1;actions++;
   const t=await sql('state',{c:K.c});vue=KC.fusion(null,t);
   for(const[o]of vue.rd){const l=KC.parts(vue).filter(y=>y.n===o);if(l[0].a!==1||l[l.length-1].b!==KC.TOTAL[r]||l.some((y,j)=>j&&y.a!==l[j-1].b+1))throw Error('Trou ou chevauchement')}
   // Un appareil qui ne reçoit que les différences doit reconstituer le même état.
   if(alea()<.3){const e=await sql('state',{c:K.c,v:cl.v,l:cl.l});if(e.v!==cl.v){cl.etat=KC.fusion(cl.etat,e);cl.v=e.v;cl.l=e.l;if(tri(KC.parts(cl.etat))!==tri(KC.parts(vue)))throw Error('Différence mal fusionnée')}}
   delete x.etat;
  }
  await sql('delete',{c:K.c,admin:d.admin});
 }
 await db.end();console.log(`${N} Kamils, ${actions} actions identiques :`,Object.entries(vus).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>`${k} ${v}`).join(', '));
})().catch(e=>{console.error(e.message.slice(0,3000));process.exit(1)});
