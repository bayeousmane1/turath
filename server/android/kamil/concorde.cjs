/* Le moteur sans Internet (moteur.js) et le module SQL doivent répondre exactement la même chose.
   Usage : KAMIL_PG=postgres://… node concorde.cjs [scénarios] [actions] ; la base ne contient que des essais. */
const KC=require('./commun.js'),D=require('./decoupages.js').make(require('./bornes.json')),M=require('./moteur.js'),{Client}=require(process.env.KAMIL_PG_MODULE||'pg');
const N=+process.argv[2]||40,A=+process.argv[3]||120;
let graine=+process.env.GRAINE||20261224;const alea=()=>(graine=graine*48271%2147483647)/2147483647,pris=n=>Math.floor(alea()*n),un=l=>l[pris(l.length)];
const jeton=x=>String(x).padEnd(24,'_');
// Les âges, en secondes, dépendent de la vitesse de l'essai : comparés à part, à trois secondes près ; « jamais » (-1) doit être exact.
const net=(o,ages=[])=>{
 if(!o||o.e)return o;const{c,el,who,gens,ap,...x}=o,age=s=>{ages.push(s);return s<0?-1:0};
 return{...x,...(who?{who:who.map(w=>w.length>3?[...w.slice(0,4),age(w[4]),age(w[5]),...w.slice(6)]:w)}:{}),...(gens?{gens:gens.map(w=>[...w.slice(0,3),age(w[3]),age(w[4]),age(w[5]),w[6],age(w[7])])}:{}),...(ap?{ap:[age(ap[0]),ap[1]]}:{})};
};
const pareil=(y,w)=>{const p=[],q=[];return tri(net(y,p))===tri(net(w,q))&&p.length===q.length&&p.every((x,i)=>Math.abs(x-q[i])<4)};
const tri=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:1)):v);
(async()=>{
 const db=new Client({connectionString:process.env.KAMIL_PG});await db.connect();await db.query('select setseed($1)',[graine/2147483647]);
 const sql=async(a,d)=>(await db.query('select public.community_kamil($1,$2) r',[a,JSON.stringify(d)])).rows[0].r;
 let actions=0;const vus={};
 for(let s=0;s<N;s++){
  await db.query('truncate turath_private.kamil_limits');
  const r=un(['h','w']),m=un(['manzil','juz','hizb','carte','manzil']),n=2+pris(12),d={admin:jeton('chef'+s+'_'+graine),t:`Kamil d'essai ${s}`,r,m,s:D.debuts(r,m,n),g:pris(4),...(s%4?{i:s%4-1}:{}),...(s%5?{av:s%5%3}:{})};
  const K=M.creer(d,Date.now()),R=await sql('new',d);if(R.e)throw Error('création '+tri(R));
  K.c=R.c;
  const base=KC.fusion(null,R);let vue=base;const cl={v:0,l:0},gens=['a','b','c','d'].map(jeton),chefs={v:0,l:0,p:0,who:{},gens:{}};
  for(let i=0;i<A;i++){
   if(alea()<.05){
    // Le temps passe : 6 ou 80 minutes d'un coup, des deux côtés.
    const min=un([6,80]),ms=min*60000;for(const y of K.rd.flatMap(z=>z.p))for(const f of['t','vu','d'])if(y[f])y[f]-=ms;for(const y of Object.values(K.dev))for(const f of['vu','venu','ap','repT'])if(y[f])y[f]-=ms;if(K.debut)K.debut-=ms;
    await db.query(`update turath_private.kamil_parts set taken=taken-interval '${min} min',seen=seen-interval '${min} min',done=done-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
    await db.query(`update turath_private.kamil_devices set seen=seen-interval '${min} min',came=came-interval '${min} min',called=called-interval '${min} min',answered=answered-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
    await db.query(`update turath_private.kamils set begun=begun-interval '${min} min' where id=(select id from turath_private.kamils where code='${K.c}')`);await db.query(`update turath_private.kamil_rounds set ended=ended-interval '${min} min' where kamil=(select id from turath_private.kamils where code='${K.c}')`);
   }
   const dev=un(gens),p=un(KC.parts(vue)),chef=alea()<.45,q=chef?{admin:d.admin}:{dev};
   let a=chef?un(['give','give','mark','mark','cut','open','goal','edit','free','state','open','call','call']):un(['take','take','take','take','done','done','undo','back','back','name','state','reply']),x={c:K.c,...q};
   if(alea()<.06)x.admin=jeton('faux');if(alea()<.5)Object.assign(x,cl);if(alea()<.2)x.w=1+pris(2);if(alea()<.4)x.p=pris(K.pv+2);if(alea()<.3)x.d=1;
   const mien=un(K.rd.flatMap(y=>y.p.filter(z=>z.h===dev&&z.st%2).map(z=>[y.n,z.a,z.b])));
   if(a==='take'){if(alea()<.8)x.nom=un(['','A','Awa','  Modou  Fall ','é'.repeat(40),'www.exemple.org']);if(alea()<.4)x.tel=un(['+221 77 123 45 67','77.123.45.67','12','','+','0'.repeat(20)]);x.q=alea()<.2?'meme':'q'+i;if(alea()<.5)Object.assign(x,{n:p.n,a:p.a});if(alea()<.05)x.a=p.a}
   const fini=un(K.rd.flatMap(y=>y.p.filter(z=>z.h===dev&&z.st===2).map(z=>[y.n,z.a,z.b])));
   if(['done','undo','back'].includes(a)){const y=a==='undo'&&fini&&alea()<.8?fini:mien&&alea()<.8?mien:[p.n,p.a,p.b];Object.assign(x,{n:y[0],a:y[1],b:y[2]});if(a==='back'&&alea()<.6)x.at=y[1]+pris(y[2]-y[1]+2)}
   if(a==='name'){x.nom=un(['Fatou','']);if(alea()<.5)x.tel=un(['0612345678',''])}
   if(a==='state'&&mien)x.pos=mien[1]+pris(5);
   if(a==='give'){
    const tenu=K.rd.flatMap(y=>y.p.filter(z=>z.st%2).map(z=>[y.n,z.a,z.h&&K.dev[z.h]&&K.dev[z.h].no||0])),t=alea()<.5&&un(tenu);
    Object.assign(x,t?{n:t[0],a:t[1],...(alea()<.8?{de:t[2]}:{de:pris(4)})}:{n:p.n,a:p.a},alea()<.6?{no:1+pris(5)}:{nom:un(['Serigne','','Awa'])});
   }
   if(a==='call')Object.assign(x,un([{qui:[1+pris(4)]},{qui:[1,2,3,4],mot:'  On vous attend  pour la clôture '},{qui:[]},{qui:[99]},{qui:[1],mot:'voir www.exemple.org'},{qui:['1']},{}]));
   if(a==='mark'){
    // Une part, ou plusieurs avec leur statut connu et leur lecteur, dont certaines ont changé entre-temps ; accord ou refus d'une demande.
    const l=K.rd.flatMap(y=>y.p.map(z=>[y.n,z.a,z.st,z.h&&K.dev[z.h]&&K.dev[z.h].no||0])),dem=l.filter(z=>z[2]===3),st=pris(4);
    if(dem.length&&alea()<.6)Object.assign(x,{lot:alea()<.5?dem:[un(dem)],st:pris(2)},alea()<.3?{mot:un(['Cette part est réservée','',' www.exemple.org '])}:{});
    else if(alea()<.6)Object.assign(x,{st,lot:Array.from({length:1+pris(4)},()=>un(l)).map(z=>alea()<.2?[z[0],z[1],pris(4)]:alea()<.2?[z[0],z[1]]:alea()<.1?[...z.slice(0,3),pris(5)]:z)},alea()<.5?{nom:un(['Serigne','','  Oustaz   Fall '])}:{});
    else Object.assign(x,un([{n:p.n,a:p.a,st},{n:p.n,a:p.a,st,nom:'Awa'},{st,lot:[]},{st,lot:[[1]]},{st,lot:'non'},{st,lot:[[1,1,1,1,1]]},{st,lot:[[p.n,p.a+1]]},{st,lot:[['1',1]]}]));
   }
   if(a==='cut')x.s=un([D.debuts(r,'rub').slice(pris(200)).slice(0,1+pris(4)),[p.a+1],[],D.debuts(r,'hizb'),[7,7,9]]);
   if(a==='open')x.o=alea()<.8?1:0;if(a==='goal')x.g=pris(6);
   if(a==='edit')Object.assign(x,un([{t:'Autre titre'},{note:'Rendez-vous après la prière'},{t:'x'},{note:'voir https://exemple.org'},{t:'  Titre   bis '},{i:pris(4)},{i:2},{av:pris(4)},{av:2},{av:2},{av:1},{du:Math.floor(Date.now()/60000)+pris(90)},{du:0},{du:-1},{du:1.5}]));
   if(a==='free')x.min=un([3,5,60]);
   if(i===A-1){a='close';x={c:K.c,admin:d.admin}}
   const y=await sql(a,x);let z=x;
   // Le tirage au sort est refait à l'identique : le moteur reprend la part choisie par le serveur.
   const pr=y.part||y.dem;if(a==='take'&&!x.a&&pr)z={...x,n:pr[0],a:pr[1]};
   const w=M.agir(K,a,z,Date.now());
   if(!pareil(y,w))throw Error(`Écart au scénario ${s}, action ${i} ${a} ${JSON.stringify(x)}\nSQL ${tri(y)}\nJS  ${tri(w)}`);
   const quoi=a+(x.lot&&a==='mark'?' lot'+(y.nb===undefined?'':Math.min(y.nb,2)):'')+(y.dem?' dem':'')+(y.e?' '+y.e:'');vus[quoi]=(vus[quoi]||0)+1;actions++;
   const t=await sql('state',{c:K.c});vue=KC.fusion(null,t);
   for(const[o]of vue.rd){const l=KC.parts(vue).filter(y=>y.n===o);if(l[0].a!==1||l[l.length-1].b!==KC.TOTAL[r]||l.some((y,j)=>j&&y.a!==l[j-1].b+1))throw Error('Trou ou chevauchement')}
   // Un appareil qui ne reçoit que les différences doit reconstituer le même état.
   if(alea()<.3){const e=await sql('state',{c:K.c,v:cl.v,l:cl.l});if(e.v!==cl.v){cl.etat=KC.fusion(cl.etat,e);cl.v=e.v;cl.l=e.l;if(tri(KC.parts(cl.etat))!==tri(KC.parts(vue)))throw Error('Différence mal fusionnée')}}
   // L'organisateur, qui ne reçoit lui aussi que les différences, doit garder les mêmes listes que s'il redemandait tout.
   if(alea()<.3){
    const e=await sql('state',{c:K.c,admin:d.admin,v:chefs.v,l:chefs.l,p:chefs.p,d:1}),f=await sql('state',{c:K.c,admin:d.admin,w:2,p:0});
    if(e.who){if(!e.suite)chefs.who={};for(const w of e.who)if(w[2])chefs.who[w[0]+':'+w[1]]=w;else delete chefs.who[w[0]+':'+w[1]]}
    if(e.z)chefs.gens={};if(e.gens)for(const g of e.gens)chefs.gens[g[0]]=g;Object.assign(chefs,{v:e.v,l:e.l,p:e.p});
    const lus=l=>l.filter(w=>w[2]%2||w[3]||w[7]).map(w=>[w[0],w[1],w[2],w[7]?chefs.gens[w[7]][1]:w[3],w[7],w[8]]).sort((p,q)=>p[0]-q[0]||p[1]-q[1]),gs=l=>l.map(g=>[g[0],g[1],g[2],g[5]>=0,g[6]]).sort((p,q)=>p[0]-q[0]);
    if(tri(lus(Object.values(chefs.who)))!==tri(lus(f.who))||tri(gs(Object.values(chefs.gens)))!==tri(gs(f.gens)))throw Error(`Suivi mal fusionné, scénario ${s}, action ${i} ${a}\n${tri(lus(Object.values(chefs.who)))}\n${tri(lus(f.who))}\n${tri(gs(Object.values(chefs.gens)))}\n${tri(gs(f.gens))}`);
   }
  }
  await sql('delete',{c:K.c,admin:d.admin});
 }
 await db.end();console.log(`${N} Kamils, ${actions} actions identiques :`,Object.entries(vus).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>`${k} ${v}`).join(', '));
})().catch(e=>{console.error(e.message.slice(0,3000));process.exit(1)});
