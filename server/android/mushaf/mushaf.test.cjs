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
    m=>(m.pages[0].l[0]=[1,2],m),m=>(m.pages[1].c='<img>',m),m=>(m.pages[1].n='2',m),m=>({...m,couverture:'url(x)'}),
    m=>(m.pages[0].i=[[9,65]],m),m=>(m.pages[0].i='65',m),m=>({...m,a:[[40,'cloture']]}),m=>({...m,a:[[1,{}]]})])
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

test('numéros mal imprimés, et pages qui suivent la dernière sourate',async()=>{
  const[{meta:m}]=await tous(await E.fabriquer({juz:30,s:78,a:1},undefined,E.fin));
  const v=M.toucher(m,0,368,595).v;assert.equal(v[5],2);assert.equal(M.imprime(m,v),99);
  for(const x of m.pages.flatMap(p=>p.v))if(x!==v)assert.equal(M.imprime(m,x),0);
  assert.deepEqual(m.pages.map((_,k)=>M.annexe(m,k)),['','','cloture','notice']);
  assert.deepEqual([M.zones(m,2),M.zones(m,3),M.toucher(m,2,368,595)],[[],[],null]);
  // Un livret sans ces ajouts, comme ceux d'avant, s'ouvre pareil.
  const[{meta:x}]=await tous(await E.fabriquer(DEUX));assert.equal(M.imprime(x,x.pages[0].v[1]),0);assert.equal(M.annexe(x,3),'');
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

/* ---- Livrets en ligne ---- */
const G=require('./ligne.js'),crypto_=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const sha=b=>crypto_.createHash('sha256').update(b).digest('hex');
const fiche=(b,juz=2)=>({juz,fichier:`mushaf-warsh-0${juz}-${sha(b).slice(0,8)}.zip`,octets:b.length,sha256:sha(b),cle:'0123456789abcdef',pages:4,versets:12,h:['2:142','2:153'],w:['2:141','2:152']});
const cata=(...l)=>({v:1,du:'2026-12-24',livrets:l});

test('le catalogue embarqué est valable, et chaque verset en ligne y est trouvé dans les deux comptes',()=>{
  const brut=JSON.parse(fs.readFileSync(path.join(__dirname,'catalogue.json'))),c=G.catalogue(brut);
  assert.ok(c&&c.size===brut.livrets.length);
  for(const x of c.values())for(const k of['h','w'])for(const r of x[k])assert.equal(G.livretDe(c,...r.split(':').map(Number),k),x.juz,`${x.juz} ${k} ${r}`);
  assert.equal(G.livretDe(c,1,1),1);assert.equal(G.livretDe(c,2,255),3);assert.equal(G.livretDe(c,2,253,'w'),3);assert.equal(G.livretDe(new Map,2,255),0);
});

test('un catalogue douteux est refusé en entier',()=>{
  const b=Buffer.from('livret'),x=fiche(b);
  assert.equal(G.catalogue(cata(x)).get(2),x);
  for(const c of[null,{},{...cata(x),v:2},{...cata(x),du:'hier'},{...cata(x),livrets:{}},cata(x,x),cata(null),cata({...x,juz:3}),cata({...x,juz:'2'}),cata({...x,fichier:'../'+x.fichier}),
    cata({...x,fichier:'https://ailleurs.invalid/a.zip'}),cata({...x,octets:0}),cata({...x,octets:1e9}),cata({...x,sha256:'0'.repeat(64)}),cata({...x,sha256:x.sha256.toUpperCase()}),
    cata({...x,cle:'<img>'}),cata({...x,h:['2:153','2:142']}),cata({...x,w:['2:141']}),cata({...x,h:['2:142','<b>']})])assert.equal(G.catalogue(c),null,JSON.stringify(c));
});

test('la clé d’un livret se recalcule depuis sa fiche, et change avec le moindre numéro',async()=>{
  const[x]=await tous(await E.fabriquer(DEUX)),k=await G.cle(x.meta);
  assert.match(k,/^[0-9a-f]{16}$/);assert.equal(await G.cle(structuredClone(x.meta)),k);
  const y=structuredClone(x.meta);y.pages[1].v[0][5]++;assert.notEqual(await G.cle(y),k);
});

/* Un site d'essai : chaque réponse est décrite par une fonction (en-tête Range) => [statut, octets, coupure]. */
function site(...reponses){
  const vues=[];
  return{vues,demander:async(u,o)=>{
    const plage=o.headers.Range||'',f=reponses[Math.min(vues.length,reponses.length-1)];vues.push(plage);
    const[statut,octets,coupure]=f(plage);if(!statut)throw TypeError('Failed to fetch');
    let i=0;const corps=new ReadableStream({pull(c){if(o.signal.aborted)return c.error(new DOMException('','AbortError'));if(i<octets.length){c.enqueue(new Uint8Array(octets.slice(i,i+=1000)));return}if(coupure==='muet')return new Promise(()=>o.signal.addEventListener('abort',()=>{try{c.error(new DOMException('','AbortError'))}catch{}}));coupure?c.error(TypeError('network error')):c.close()}});
    return new Response(corps,{status:statut});
  }};
}
const DONNEES=crypto_.randomBytes(9500),debut=p=>+/\d+/.exec(p)[0];
async function tirer(reponses,o={}){
  const s=site(...reponses),coupes=[],recus=[],arret=new AbortController;
  const b=await G.telecharger('x',fiche(DONNEES),{arret:arret.signal,avance:n=>recus.push(n),coupe:v=>coupes.push(v),demander:s.demander,attendre:async()=>{},...o,...(o.avec?o.avec(arret):{})});
  assert.equal(sha(Buffer.from(await b.arrayBuffer())),sha(DONNEES));return{vues:s.vues,coupes,recus};
}
test('un téléchargement coupé reprend au dernier octet reçu',async()=>{
  const entier=()=>[200,DONNEES],suite=p=>[206,DONNEES.subarray(debut(p))],rien=()=>[0];
  assert.deepEqual((await tirer([entier])).vues,['']);
  const a=await tirer([()=>[200,DONNEES.subarray(0,4000),true],suite]);
  assert.deepEqual(a.vues,['','bytes=4000-']);assert.deepEqual(a.coupes,[],'une coupure brève ne se dit pas');assert.equal(a.recus.at(-1),DONNEES.length);assert.ok(a.recus.every((x,i)=>!i||x>a.recus[i-1]),'l’avancement ne recule jamais');
  // Fin de réponse trop tôt, erreurs du serveur, réseau absent : on insiste.
  const c=await tirer([()=>[200,DONNEES.subarray(0,3000)],()=>[503,Buffer.alloc(0)],rien,()=>[429,Buffer.alloc(0)],suite]);
  assert.deepEqual(c.vues,['','bytes=3000-','bytes=3000-','','bytes=3000-']);assert.deepEqual(c.coupes,[true,true,true,false]);
  // Un serveur qui ignore la reprise renvoie tout : on ne colle pas deux débuts.
  assert.deepEqual((await tirer([()=>[200,DONNEES.subarray(0,4000),true],entier])).vues,['','bytes=4000-']);
  // La suite ne correspond pas au début : tout est repris une fois.
  assert.equal((await tirer([()=>[200,Buffer.alloc(4000,1),true],suite,entier])).vues.length,3);
  // Plus un octet n'arrive : la demande est relancée.
  assert.deepEqual((await tirer([()=>[200,DONNEES.subarray(0,4000),'muet'],suite],{silence:60})).vues,['','bytes=4000-']);
});
test('fichier absent ou différent du catalogue : refusé ; arrêt : immédiat',async()=>{
  await assert.rejects(tirer([()=>[404,Buffer.alloc(0)]]),/absent/);await assert.rejects(tirer([()=>[403,Buffer.alloc(0)]]),/absent/);
  await assert.rejects(tirer([()=>[200,Buffer.alloc(9500,7)]]),/faux/);await assert.rejects(tirer([()=>[200,Buffer.concat([DONNEES,DONNEES])]]),/faux/);
  await assert.rejects(tirer([()=>[200,DONNEES.subarray(0,4000),'muet']],{avec:a=>({avance:()=>setTimeout(()=>a.abort(),5)})}),{name:'AbortError'});
  await assert.rejects(tirer([()=>[0]],{avec:a=>({attendre:async()=>a.abort()})}),{name:'AbortError'});
});
test('les couvertures arrivent une par une, et ne sont gardées qu’entières et exactes',async()=>{
  const images=[1500,2300,900].map(n=>crypto_.randomBytes(n)),tout=Buffer.concat(images),h=sha(tout);
  const decrire=(o={})=>G.couvertures({couvertures:{fichier:`toutes-${h.slice(0,8)}.bin`,sha256:h,octets:images.map((b,i)=>[i+4,b.length]),...o}});
  const tirer=async(corps,suite,statut=200)=>{
    let i=0;const vues=[],demander=async(u,o)=>new Response(new ReadableStream({pull(c){if(i<corps.length)c.enqueue(new Uint8Array(corps.subarray(i,i+=700)));else if(!suite)c.close();else if(suite==='coupe')c.error(TypeError('network error'));else return new Promise((_,non)=>o.signal.addEventListener('abort',()=>non(Error('AbortError'))))}},{highWaterMark:0}),{status:statut});
    const b=await G.vignettes('x',decrire(),{vue:(j,o)=>vues.push([j,sha(Buffer.from(o))]),demander,silence:60});return{b:b&&sha(Buffer.from(b)),vues};
  };
  const vues=images.map((b,i)=>[i+4,sha(b)]);
  assert.deepEqual(await tirer(tout),{b:h,vues});
  // Coupure, silence ou fin trop tôt : ce qui est arrivé se voit, rien n'est gardé.
  for(const s of['coupe','muet',''])assert.deepEqual(await tirer(tout.subarray(0,4000),s),{b:null,vues:vues.slice(0,2)});
  const faux=Buffer.from(tout);faux[4100]^=1;assert.equal((await tirer(faux)).b,null);
  assert.equal((await tirer(Buffer.concat([tout,tout]))).b,null);assert.deepEqual(await tirer(tout,'',404),{b:null,vues:[]});
  // Une fiche douteuse est ignorée : l'étagère montre alors les numéros.
  for(const o of[{fichier:'../toutes-00000000.bin'},{fichier:'toutes-00000000.bin'},{sha256:'x'},{octets:[]},{octets:[[31,5]]},{octets:[[1,5],[1,5]]},{octets:[[1,0]]},{octets:[[1,3e5]]},{octets:'x'}])assert.equal(decrire(o),null,JSON.stringify(o));
  assert.equal(G.couvertures(null),null);assert.equal(G.couvertures({}),null);
  assert.equal(G.couvertures(JSON.parse(fs.readFileSync(path.join(__dirname,'catalogue.json')))).l.length,30);
});
