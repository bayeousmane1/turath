const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const lire=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
test('la page porte les empreintes exactes de son code et de ses styles',()=>{
  const html=lire('dist/index.html');
  for(const t of ['script','style']){
    const code=html.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))[1],h=crypto.createHash('sha256').update(code).digest('base64');
    assert(html.includes(`${t}-src 'sha256-${h}'`),t);
    if(t==='script')new vm.Script(code);
  }
  assert(!/<(?:script|link|img)\b[^>]*(?:src|href)=["']https?:/i.test(html));
  assert(!html.includes('unsafe-inline')&&!html.includes('unsafe-eval')&&!html.includes('@@')&&!html.includes('__SCRIPT'));
});
test('aucune ancienne rubrique ne revient dans la page',()=>{
  const html=lire('dist/index.html');
  for(const x of ['Ateliers du patrimoine','Régie verticale','projection.html','AtelierSpace','MediaEdition','FondsCore','QuranStudy','studio-audio'])assert(!html.includes(x),x);
  assert(!fs.existsSync(path.join(__dirname,'dist/projection.html')));
});
test('le manifeste et ses icônes sont présents',()=>{
  const m=JSON.parse(lire('dist/manifest.webmanifest'));
  assert.equal(m.start_url,'./');assert.equal(m.display,'standalone');
  for(const i of m.icons){const b=fs.readFileSync(path.join(__dirname,'dist',i.src)),n=Number(i.sizes.split('x')[0]);assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n)}
});
test('hors connexion, la page déjà visitée s’ouvre',async()=>{
  const g={},otes=[],gardes=[],version='turath-shell-'+lire('sw.js').match(/PREFIX\+'([\d.]+)'/)[1];let tache,reponse;
  const self={registration:{scope:'https://example.test/turath/'},location:{origin:'https://example.test'},clients:{claim:async()=>{}},addEventListener:(k,f)=>{g[k]=f}};
  const caches={open:async()=>({addAll:async a=>gardes.push(...a)}),keys:async()=>['turath-shell-old','autre',version],delete:async k=>otes.push(k),match:async k=>({cached:k})};
  vm.runInNewContext(lire('sw.js'),{self,caches,URL,fetch:async()=>{throw Error('hors ligne')}});
  g.install({waitUntil:p=>{tache=p}});await tache;assert(gardes.includes('./index.html'));for(const f of gardes)assert(f==='./'||fs.existsSync(path.join(__dirname,'dist',f)),f);
  g.activate({waitUntil:p=>{tache=p}});await tache;assert.deepEqual(otes,['turath-shell-old']);
  g.fetch({request:{method:'GET',mode:'navigate',url:'https://example.test/turath/x'},respondWith:p=>{reponse=p}});
  assert.equal((await reponse).cached,'https://example.test/turath/index.html');
});
for(const n of ['quran','live','acoustic','live-assist','fragment-guard-intelligent','live-intelligent'])require(`./${n}.test.cjs`);
