"""Build a static Web edition from the release bundle. No signing or deployment."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import base64,hashlib,sys,re,json,subprocess
from tempfile import TemporaryDirectory
app=Path(sys.argv[1])
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=False)
hashof=lambda x:base64.b64encode(hashlib.sha256(x.encode()).digest()).decode()
def once(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)
with ZipFile(app) as z:
    prefix='base/assets/' if app.suffix=='.aab' else 'assets/'
    page=z.read(prefix+'www/index.html').decode()
    for rec in z.namelist():
        if not rec.startswith(prefix+'www/') or rec.endswith('/'):continue
        name=rec[len(prefix+'www/'):]
        if not (name.startswith(('vendor/','tafsir/','qibla/','kamil/')) or name in ('manifest.webmanifest','icon-192.png','icon-512.png','QURAN-SOURCES.md','ASR-NORMALIZATION-LICENSE.txt')):continue
        target=out/name
        assert target.resolve().is_relative_to(out.resolve())
        target.parent.mkdir(exist_ok=True,parents=True)
        target.write_bytes(z.read(rec))
    # Standalone same-site entry points. No account data is preloaded.
    for folder in ('cercle','compte'):
        dest=out/folder
        dest.mkdir()
        for name in ('index.html','community-config.mjs','community-api.mjs','community-ui.mjs','community.css','wird-file.mjs'):
            body=z.read(prefix+'community/'+name).decode()
            if name=='index.html':
                body=once(body,'<div class="brand">','<div class="brand"><a class="to-library" href="../" aria-label="Retour à TURÂTH">‹</a>')
                if folder=='cercle':
                    body=once(body,"default-src 'none';","default-src 'none'; manifest-src 'self';")
                    body=once(body,'</head>','''<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="../icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Le Cercle">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#14201f"></head>''')
                    manifest=dict(id='./',start_url='./',name='TURÂTH · Le Cercle',short_name='Le Cercle',
                        lang='fr',scope='./',display='standalone',theme_color='#086655',background_color='#ffffff',
                        icons=[dict(src=f'../icon-{n}.png',sizes=f'{n}x{n}',type='image/png',purpose='any') for n in (192,512)])
                    (dest/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False)+'\n')
                if folder=='compte':body=body.replace('Cercle des savants</title>','Compte et données</title>')
            if name=='community.css':
                body+='\n.to-library{font-size:30px;color:inherit;text-decoration:none;padding:0 10px}.brand{min-width:0}@media(max-width:440px){header .seal{display:none}}'
            if name=='community-ui.mjs':
                body=body.replace('\n \n','\n\n')
            if name=='community-ui.mjs' and folder=='compte':
                assert body.endswith(';login();\n')
                body=body[:-len("login();\n")]+"login('manage');\n"
            if name=='community-ui.mjs' and folder=='cercle':
                assert body.endswith(';login();\n')
                body=body[:-len("login();\n")]+"login(location.hash==='#lien'?'verify-link':'signin');\n"
                body=body.replace("Si tu as reçu un bouton de connexion, copie son adresse sans l’ouvrir. Colle-la seulement ici. Le Cercle ne suit aucune redirection.","Dans ton e-mail, maintiens le doigt sur « Sign in » et choisis « Copier le lien ». Saisis ton adresse puis colle le lien ci-dessous. Ne le partage jamais.")
            assert 'sb_secret_' not in body and 'service_role' not in body
            (dest/name).write_text(body)
    with TemporaryDirectory() as scratch:
        # The Studio also consumes the Docx and Epub extractors in this bundle.
        source=Path(scratch)/'source.apk'
        with ZipFile(source,'w',ZIP_DEFLATED) as a:
            a.writestr('assets/www/index.html',page)
        subprocess.run([sys.executable,str(Path(__file__).parents[1]/'atelier/build.py'),str(source),scratch],check=True)
        studio=next(Path(scratch).glob('TURATH-Studio*.html')).read_text()
        (out/'studio.html').write_text(studio.replace('<body>','<body><a href="./">‹ Retour à TURÂTH</a>',1))
script=page.split('<script>')[1].split('</script>')[0]
old=hashof(script)
script=once(script,"${nativeEdition?`<a href=\"/actions/circle\"", "${true?`<a href=\"./cercle/\"")
script=once(script,"Regie.mount(document.getElementById('rg'))","Regie.mount(document.getElementById('rg'),true)")
script=once(script,"$('.rg-home').hidden=true;","$('.rg-home').hidden=false;")
script=once(script,'<div class="t-grid">${nativeEdition?',"""<div class="t-grid"><a class="t-entry" href="./studio.html"><span class="t-disc">${icon('archive',20)}</span><strong>Studio des ouvrages</strong>${icon('arrow',17)}</a><a class="t-entry" href="./compte/"><span class="t-disc">${icon('circle',20)}</span><strong>Compte et données</strong>${icon('arrow',17)}</a>${nativeEdition?""")
script=script.replace('Suivre une récitation · micro local','Suivi manuel · micro local sur Android')
page=page[:page.index('<script>')]+'<script>'+script+'</script></body></html>'
page=once(page,"'sha256-"+old+"'","'sha256-"+hashof(script)+"'")
page=once(page,'<head>','<head><link rel="apple-touch-icon" href="./icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes">')
page=once(page,"media-src 'self' blob: https://verses.quran.foundation;","media-src 'self' blob: https:;")
assert 'window.open(' not in script and 'target="_blank"' not in script and 'turath-regie-1' in script
(out/'index.html').write_text(page)
assets=['./','./index.html','./icon-192.png','./icon-512.png','./manifest.webmanifest','./studio.html']
revision=hashlib.sha256(''.join(hashlib.sha256((out/path).read_bytes()).hexdigest() for path in assets[1:]).encode()).hexdigest()[:16]
worker="""'use strict';
const assets=ASSETS.map(path=>new URL(path,self.registration.scope).href);
const prefix='turath-shell-'+self.registration.scope+'@';
const version=prefix+'REVISION';
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!assets.includes(e.request.url))return;
 e.respondWith(caches.open(version).then(cache=>cache.match(e.request)).then(hit=>hit||fetch(e.request)));
});
"""
(out/'sw.js').write_text(worker.replace('ASSETS',json.dumps(assets)).replace('REVISION',revision))
(out/'_headers').write_text("""/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), geolocation=(self)
/sw.js
  Cache-Control: no-cache
/cercle/*
  Cache-Control: no-store
/compte/*
  Cache-Control: no-store
""")
print('PASS installable Web build',revision,flush=True)
