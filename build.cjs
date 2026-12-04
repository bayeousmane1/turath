const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=__dirname,read=n=>fs.readFileSync(path.join(root,n),'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('base64');
const style=read('style.css'),script=['core.js','storage.js','studio-core.js','docx.js','epub.js','heritage-core.js','backup-core.js','media-store.js','demo-media.js','studio.js','heritage.js','research-core.js','research.js','scan-reader.js','app.js'].map(read).join('\n;\n');
const html=read('template.html').replace('__SCRIPT_HASH__',hash(script)).replace('__STYLE_HASH__',hash(style)).replace('__STYLE__',()=>style).replace('__SCRIPT__',()=>script);
const out=path.join(root,'dist');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'index.html'),html);for(const n of ['manifest.webmanifest','sw.js','icon-192.png','icon-512.png'])fs.copyFileSync(path.join(root,n),path.join(out,n));console.log('Build OK: dist/index.html');

let projection=read('projection-template.html').replace('__DOCX__',()=>read('docx.js'));const projectionCode=projection.match(/<script>([\s\S]*?)<\/script>/)[1];projection=projection.replace('__PROJECTION_HASH__',hash(projectionCode));fs.writeFileSync(path.join(out,'projection.html'),projection);
