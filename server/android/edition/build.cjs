/* Assemble la page unique de l'application, avec ses empreintes de sécurité. */
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const racine=__dirname,lire=n=>fs.readFileSync(path.join(racine,n),'utf8'),empreinte=s=>crypto.createHash('sha256').update(s).digest('base64');
const json=n=>JSON.stringify(JSON.parse(lire(n))).replace(/</g,'\\u003c');
// La traduction d'aperçu est réservée à un usage non commercial : la version publiable part sans elle.
const donnees=`const QuranData=${json('quran-data.json')};\nconst QuranPreview=${process.env.TURATH_COMMERCIAL==='1'?'{}':json('quran-preview-nc.json')};\n`;
const MODULES=['acoustic-match.js','quran-core.js','live-core.js','asr-text.js','fragment-guard.js','fragment-guard-intelligent.js','live-assist.js','live-intelligent.js','live.js','quran.js','app.js'];
// Pendant qu'il attend un programme (web.js, dans l'édition iPhone), le navigateur lit la suite en avance pour y trouver de quoi charger : il prendrait
// pour de vraies images celles que nos modules écrivent (« <img src="${…}"> »). Première lettre codée : même texte pour le programme, plus rien à charger.
const discret=s=>s.replace(/<(img|source|video|link|script|style|meta|base)\b/gi,(_,t)=>`<\\u${t.charCodeAt(0).toString(16).padStart(4,'0')}${t.slice(1)}`);
const style=lire('style.css'),script=discret(donnees+MODULES.map(lire).join('\n;\n').replace('/*@@MODULES@@*/',''));
const page=lire('template.html').replace('__SCRIPT_HASH__',empreinte(script)).replace('__STYLE_HASH__',empreinte(style)).replace('__STYLE__',()=>style).replace('__SCRIPT__',()=>script);
const sortie=path.join(racine,'dist');
fs.mkdirSync(sortie,{recursive:true});
fs.writeFileSync(path.join(sortie,'index.html'),page);
for(const n of ['manifest.webmanifest','sw.js','icon-192.png','icon-512.png','QURAN-SOURCES.md','ASR-NORMALIZATION-LICENSE.txt'])fs.copyFileSync(path.join(racine,n),path.join(sortie,n));
// PDF.js ouvre les livres en PDF, sur l'appareil.
const pdf=path.join(racine,'node_modules/pdfjs-dist');
if(fs.existsSync(path.join(pdf,'legacy/build/pdf.mjs'))){
  const vendor=path.join(sortie,'vendor');
  fs.mkdirSync(vendor,{recursive:true});
  for(const n of ['pdf.mjs','pdf.worker.mjs'])fs.copyFileSync(path.join(pdf,'legacy/build',n),path.join(vendor,n));
  for(const n of ['cmaps','standard_fonts'])fs.cpSync(path.join(pdf,n),path.join(vendor,n),{recursive:true});
  fs.copyFileSync(path.join(pdf,'LICENSE'),path.join(vendor,'LICENSE'));
}
console.log(`dist/index.html : ${Math.round(page.length/1024)} Kio de page, dont ${Math.round(style.length/1024)} de styles et ${Math.round((script.length-donnees.length)/1024)} de code.`);
