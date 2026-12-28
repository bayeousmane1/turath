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
test('les textes libres sont dans leur propre fichier, exacts, et la page les charge d’abord',()=>{
  const html=lire('dist/index.html'),g=vm.createContext({});
  assert(html.includes('<script src="donnees.js"></script>\n<script>'));
  vm.runInContext(lire('dist/donnees.js')+';this.d=QuranData;this.p=QuranPreview',g);
  assert.equal(JSON.stringify(g.d),JSON.stringify(JSON.parse(lire('quran-data.json'))));
  assert.equal(JSON.stringify(g.p),process.env.TURATH_COMMERCIAL==='1'?'{}':JSON.stringify(JSON.parse(lire('quran-preview-nc.json'))));
  const tete=lire('dist/donnees.js').split('\n',1)[0];
  assert(tete.startsWith('/* Tanzil Quran Text'));assert(!html.includes('const QuranData='));
  assert.equal(tete.includes('Hamidullah'),process.env.TURATH_COMMERCIAL!=='1');
});
test('la garde passe avant tout le reste, et un moteur trop vieux pour l’application sait encore la lire',()=>{
  const html=lire('dist/index.html'),garde=lire('dist/garde.js');
  assert(html.includes('<p id="ouverture">Ouverture…</p>'));
  assert(html.includes('<script src="garde.js"></script>\n<script src="donnees.js"></script>\n<script>'));
  assert.equal(garde,lire('garde.js'),'la garde est livrée telle quelle, hors de la réduction du code');
  // Ni flèche, ni const ou let, ni gabarit, ni « ?. » ou « ?? », ni classe, ni décomposition : rien qu’un moteur de 2015 refuserait à la lecture.
  const code=garde.replace(/\/\*[\s\S]*?\*\//g,'').replace(/'(?:[^'\\]|\\.)*'/g,"''");
  assert.deepEqual(code.match(/=>|`|\b(?:const|let|class|async|await|of)\b|\?\.|\?\?|\.\.\./g),null);
  new vm.Script(garde);
  assert.match(garde,/var PLANCHER=\d+;/);
  assert(!/eval\(|new Function|document\.write|innerHTML|https?:/.test(code));
});
test('le code part réduit, avec ses droits et la licence de ce qui vient d’ailleurs',()=>{
  const html=lire('dist/index.html');
  for(const t of ['script','style']){
    const code=html.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))[1];
    assert(code.startsWith('/*! TURÂTH © 2026, tous droits réservés'),t);
    // Une seule autre mention demeure : celle de la licence MIT. Les commentaires de travail restent dans les sources.
    assert.deepEqual((code.match(/\/\*[!\s\S]{0,60}/g)||[]).slice(1).filter(c=>!c.startsWith('/*! Normalisation du texte arabe')&&/^\/\*!? ?[A-ZÀ-Ý]/.test(c)),[],t);
  }
  assert(html.includes('licence MIT, voir ASR-NORMALIZATION-LICENSE.txt'));
  const m=lire('dist/NOTICES.txt');
  for(const x of ['Tanzil Project','OpenStreetMap','GeoNames','SIL Open Font License','Mozilla Foundation','Apache License','Licence MIT'])assert(m.toLowerCase().includes(x.toLowerCase()),x);
  assert.equal(m.includes('Hamidullah'),process.env.TURATH_COMMERCIAL!=='1');
  assert(lire('dist/qibla/LICENCE-LIEUX.txt').includes('Open Database License'));assert(lire('dist/kamil/site/LICENCES.txt').includes('SIL OPEN FONT LICENSE'));
});
test('le navigateur ne trouve rien à charger dans le texte du programme',()=>{
  const code=lire('dist/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(code.match(/<(?:img|source|video|link|script|style|meta|base)\b[^>]{0,60}/gi),null);
  // Les images des modules y sont toujours, écrites autrement : pour le programme, c'est le même texte.
  const codees=code.match(/<\\u0069mg\b/g);assert(codees&&codees.length>=10);
  assert.equal(vm.runInNewContext('`<\\u0069mg src="${1+1}">`'),'<img src="2">');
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
