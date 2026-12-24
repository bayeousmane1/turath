/* Foule : n téléphones, chacun avec sa connexion, appuient au même instant sur la vraie base.
   Usage : KAMIL_PG=postgres://… node course.cjs [téléphones]. Aucune part ne doit être donnée deux fois, aucun verset perdu. */
const path=require('node:path'),{Client}=require(process.env.KAMIL_PG_MODULE||'pg'),K=path.join(__dirname,'..'),KC=require(K+'/commun.js'),D=require(K+'/decoupages.js').make(require(K+'/bornes.json'));
const N=+process.argv[2]||60,jeton=x=>String(x).padEnd(24,'_');
const relier=async()=>{const d=new Client({connectionString:process.env.KAMIL_PG});await d.connect();return Object.assign((a,x)=>d.query('select public.community_kamil($1,$2) r',[a,JSON.stringify(x)]).then(r=>r.rows[0].r),{fin:()=>d.end()})};
(async()=>{
 const L=await Promise.all(Array.from({length:N},relier)),run='r'+Date.now();
 for(const[m,g]of[['juz',1],['juz',3],['page',1],['manzil',0]]){
  const s=D.debuts('w',m),k=await L[0]('new',{admin:jeton(run+m+g),t:'Course',r:'w',m,s,g}),t0=Date.now();
  const R=await Promise.all(L.map((q,i)=>q('take',{c:k.c,dev:jeton(run+i),q:'1'}))),ok=R.filter(x=>x.part),duree=Date.now()-t0;
  if(new Set(ok.map(x=>x.part.join())).size!==ok.length)throw Error('part donnée deux fois');
  if(ok.length!==(g===0?N:Math.min(N,g*s.length)))throw Error(ok.length+' parts données');
  const k2=await L[0]('new',{admin:jeton(run+m+g+'b'),t:'Course',r:'w',m,s,g:1}),R2=await Promise.all(L.map((q,i)=>q('take',{c:k2.c,dev:jeton(run+i),n:1,a:1})));
  if(R2.filter(x=>x.part).length!==1)throw Error('la même part donnée '+R2.filter(x=>x.part).length+' fois');
  // Accord de l'organisateur : tous demandent la même part, et il répond pendant que le lecteur la retire.
  const cle=jeton(run+m+g+'d'),k3=await L[0]('new',{admin:cle,t:'Course',r:'w',m,s,g:1,av:2}),demander=o=>Promise.all(L.map((q,i)=>q('take',{c:k3.c,dev:jeton(run+i),...o})));
  if((await demander({n:1,a:1})).filter(x=>x.dem).length!==1)throw Error('la même part demandée par plusieurs');
  const D3=(await demander({q:'2'})).map((x,i)=>[i,x.dem]).filter(x=>x[1]).slice(0,10);
  for(const[i,[n,a]]of D3){
   const[oui,retire]=await Promise.all([L[0]('mark',{c:k3.c,admin:cle,lot:[[n,a,3]],st:1}),L[i]('back',{c:k3.c,dev:jeton(run+i),n,a})]),x=KC.parts(KC.fusion(null,await L[0]('state',{c:k3.c}))).find(y=>y.n===n&&y.a===a);
   // Accordée puis rendue, ou retirée puis plus rien à accorder : dans les deux ordres, elle est libre.
   if(oui.e||retire.e||x.st)throw Error('accord et retrait croisés : '+JSON.stringify([oui.nb,retire.e,x.st]));
  }
  await L[0]('delete',{c:k3.c,admin:cle});
  // Puis tout le monde prend, lit, passe le relais, rend et termine en même temps.
  let gestes=0;
  await Promise.all(L.map(async(q,i)=>{
   const dev=jeton(run+'v'+i);
   for(let j=0;j<8;j++){
    const r=await q('take',{c:k.c,dev,q:'v'+j});gestes++;if(!r.part)continue;const[n,a,b]=r.part;
    await q('state',{c:k.c,dev,pos:a,v:r.v,l:r.l});const x=await(j%3===0?q('back',{c:k.c,dev,n,a,at:Math.min(b,a+3)}):j%3===1?q('back',{c:k.c,dev,n,a}):q('done',{c:k.c,dev,n,a,b}));gestes+=2;
    if(x.e)throw Error(x.e);
   }
  }));
  const f=KC.fusion(null,await L[0]('state',{c:k.c}));
  for(const[n]of f.rd){const l=KC.parts(f).filter(y=>y.n===n);if(l[0].a!==1||l[l.length-1].b!==KC.TOTAL.w||l.some((y,j)=>j&&y.a!==l[j-1].b+1))throw Error('trou ou chevauchement au tour '+n)}
  for(const[x,y]of[[k,m+g],[k2,m+g+'b']])await L[0]('delete',{c:x.c,admin:jeton(run+y)});
  console.log(`PASS ${m}, objectif ${g||'sans fin'} : ${N} appuis au même instant, ${ok.length} parts, aucun doublon (${duree} ms), puis ${gestes} gestes mêlés sans trou`);
 }
 await Promise.all(L.map(q=>q.fin()));
})().catch(e=>{console.error(e);process.exit(1)});
