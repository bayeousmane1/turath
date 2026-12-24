/* Livrets du mushaf : ouverture, refus, place des versets, recherche, planches. Livrets dessinés, sans texte coranique. */
const test=require('node:test'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const M=require('./livret.js'),E=require('./livret_essai.js');
const tous=async b=>{const o=[];for await(const x of M.livrets(new Blob([b])))o.push(x);return o};
const DEUX={juz:2,s:2,a:142},TROIS={juz:3,s:2,a:284,titre:1};

test('un livret, plusieurs livrets, des livrets dans un ZIP, compressés ou non',async()=>{
  const a=await E.fabriquer(DEUX),b=await E.fabriquer(TROIS);
  const[x]=await tous(a);
  assert.equal(x.juz,2);assert.equal(x.meta.pages.length,4);assert.equal(x.pages.byteLength,x.meta.pages.reduce((s,p)=>s+p.o,0));
  assert.equal(new TextDecoder().decode(x.pages.slice(0,x.meta.pages[0].o)),'page 2');
  const z=E.zip([['lisez-moi.txt',E.texte('rien')],['livrets/mushaf-warsh-02.zip',a],['livrets/mushaf-warsh-03.zip',b,zlib.deflateRawSync(b)],['__MACOSX/._mushaf-warsh-02.zip',E.texte('x')]]);
  assert.deepEqual((await tous(z)).map(x=>x.juz),[2,3]);
});

test('tout fichier douteux est refusé, avec un message clair',async()=>{
  const faux=/n’est pas un livret du mushaf/,bon=await E.fabriquer(DEUX);
  await assert.rejects(tous(E.texte('bonjour')),faux);
  await assert.rejects(tous(new Uint8Array(0)),faux);
  await assert.rejects(tous(bon.slice(0,bon.length-40)),faux);
  await assert.rejects(tous(E.zip([['photo.jpg',E.texte('x')]])),/ne contient aucun livret/);
  const casse=bon.slice(),i=Buffer.from(bon).indexOf('page 3');casse[i]=88;
  await assert.rejects(tous(casse),/juz 2 est abîmé : demandez-le de nouveau/);
  for(const change of[
    m=>({...m,v:2}),m=>({...m,juz:31}),m=>({...m,juz:5}),m=>({...m,L:9e9}),m=>({...m,sha256:'0'}),m=>({...m,pages:[]}),
    m=>(m.pages[0].o++,m),m=>(m.pages[0].v[0][4]=115,m),m=>(m.pages[0].v[0][10]=40,m),m=>(m.pages[0].v[0][0]=null,m),m=>(m.pages[0].v[0].pop(),m),
    m=>(m.pages[0].l[0]=[1,2],m),m=>(m.pages[1].c='<img>',m),m=>(m.pages[1].n='2',m),m=>({...m,couverture:'url(x)'})])
    await assert.rejects(E.fabriquer(DEUX,undefined,change).then(tous),faux,change.toString());
});

test('chaque verset couvre ses lignes, d’une page à l’autre, sans le titre ni la basmala',async()=>{
  const{meta:m}=(await tous(await E.fabriquer(TROIS)))[0];
  const Z=M.zones(m,0);
  assert.deepEqual(Z.map(z=>[z.v[4],z.v[5],z.fin,z.debut]),[[2,284,true,true],[2,285,true,true],[2,286,true,true],[2,287,false,true]]);
  // Première page : du haut jusqu'au premier cercle, puis de cercle en cercle ; la dernière ligne appartient au verset qui se termine plus loin.
  assert.equal(Z[0].z.length,2);assert.equal(Z[1].z.length,5);assert.equal(Z[3].z.length,2);
  const cercle=Z[0].v,[a,b]=[Z[0].z[1],Z[1].z[0]];
  assert.equal(a[1],b[1]);assert.equal(a[0],cercle[0]);assert.equal(b[0]+b[2],cercle[0]);
  // Page du titre : la fin de la sourate 2 s'arrête au bandeau, la sourate 3 commence après la basmala.
  const T=M.zones(m,1),basmala=m.pages[1].l.find(l=>l[4]);
  assert.equal(T[0].debut,false);assert.equal(T[1].v[4],3);
  for(const z of T)for(const r of z.z)assert.ok(r[1]+r[3]<=basmala[0]||r[1]>=basmala[1],'une bande touche la basmala');
  assert.ok(T[1].z.some(r=>r[1]===m.pages[1].l.find(l=>l[0]>basmala[0])[0]));
  // Toute la page est couverte une seule fois.
  for(let k=0;k<m.pages.length-1;k++){
    const p=m.pages[k],R=M.zones(m,k).flatMap(z=>z.z),surface=R.reduce((s,r)=>s+r[2]*r[3],0),pleine=p.l.filter(l=>!l[4]).reduce((s,l)=>s+(l[3]-l[2]+8)*(l[1]-l[0]),0);
    assert.ok(Math.abs(surface-pleine)<1,`page ${k}`);
  }
});

test('le doigt trouve le verset : sur son numéro, sur son texte, jamais dans la marge',async()=>{
  const{meta:m}=(await tous(await E.fabriquer(DEUX)))[0],v=m.pages[1].v[1];
  const c=M.toucher(m,1,v[0]+30,v[1]+25);assert.equal(c.cercle,true);assert.equal(c.v[5],146);
  assert.equal(M.toucher(m,1,v[0]+v[2]+20,v[1]+28).cercle,true,'un peu à côté du numéro');
  const t=M.toucher(m,1,700,v[1]-150);assert.equal(t.v[5],146);assert.ok(!t.cercle);
  assert.equal(M.toucher(m,1,5,5),null);assert.equal(M.toucher(m,1,790,600),null);
});

test('recherche dans les deux comptes, page où le verset commence et page de son numéro',async()=>{
  const L=[(await tous(await E.fabriquer(DEUX)))[0].meta,(await tous(await E.fabriquer(TROIS)))[0].meta];
  assert.deepEqual(M.chercher(L,2,145).filter((_,i)=>i!==2),[2,0,1],'2:145 commence en bas de la première page');
  assert.deepEqual(M.chercher(L,2,144,'w').filter((_,i)=>i!==2),[2,0,1],'le même verset, compte de Médine');
  assert.deepEqual(M.chercher(L,2,142).filter((_,i)=>i!==2),[2,0,0]);
  assert.equal(M.chercher(L,3,1)[0],3);assert.equal(M.chercher(L,3,1,'w')[2][5],1);
  assert.equal(M.chercher(L,4,1),null);assert.deepEqual(M.sourates(L[1]).map(x=>x[0]),[2,3]);
});

test('numéros de page déduits, et livre ouvert du bon côté',()=>{
  const m={L:E.L,H:E.H,juz:2,pages:E.pages(2,142,5)};
  assert.deepEqual(M.planches(m,false),[[0],[1],[2],[3],[4]]);
  assert.deepEqual(M.planches(m,true),[[0,1],[2,3],[4]],'les pages paires, marge à droite, s’ouvrent à droite');
  const n={...m,pages:m.pages.slice(1)};
  assert.deepEqual(M.planches(n,true),[[0],[1,2],[3]]);
  const s={...m,pages:m.pages.map((p,i)=>i===0||i===3?{...p,n:null}:p)};
  assert.deepEqual(s.pages.map((_,k)=>M.numero(s,k)),[2,3,4,5,6]);
});
