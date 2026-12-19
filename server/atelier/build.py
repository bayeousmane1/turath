"""Build a self-contained offline workstation using the same adapters as the reader."""
from pathlib import Path
import base64, hashlib, sys, zipfile

src=Path(__file__).parent
root=src.parents[1]
def sha256(data):return hashlib.sha256(data).digest()
def modules(source):
    if source.suffix=='.zip':
        assert sha256(source.read_bytes()).hex()=='a54b5b0b9d35edb828bc68ee5c8dfacb7378c1f4f51b87328ad284588036ad04'
        with zipfile.ZipFile(source) as bundle:
            scripts=[bundle.read(n).decode('utf-8') for n in bundle.namelist() if n.endswith('.js') and '/' not in n]
    elif source.suffix=='.apk':
        with zipfile.ZipFile(source) as bundle:
            scripts=[bundle.read('assets/www/index.html').decode('utf-8')]
    else:raise ValueError('Expected source archive or built Android preview')
    for name in ['Docx','Epub']:
        start='const '+name+'=(()=>{'
        finish='return {extractEntry,crc32,xmlText,text,LIMIT,OUTPUT};})();' if name=='Docx' else 'return {resolve,text};})();'
        script=next(s for s in scripts if start in s and finish in s)
        yield script[script.index(start):script.index(finish,script.index(start))+len(finish)]
out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
script='\n'.join([*modules(Path(sys.argv[1])),(root/'server/android/edition/fonds-core.js').read_text(),
                 *( (root/'server/media'/n).read_text() for n in ('score.js','edition.js','room.js') ),(src/'batch.js').read_text(),(src/'workbench.js').read_text(),(src/'companions.js').read_text(),(src/'assembly.js').read_text(),(src/'conductor.js').read_text(),(src/'steward.js').read_text(),(src/'desk.js').read_text()])
assert '</script' not in script.lower()
digest=base64.b64encode(sha256(script.encode())).decode()
page=(src/'frame.html').read_text().replace('@@CSS@@',(root/'server/media/room.css').read_text()).replace('@@HASH@@',digest).replace('@@SCRIPT@@',script)
assert '@@' not in page
path=out/'TURATH-Studio-0.6.0.html'
path.write_text(page)
print(sha256(path.read_bytes()).hex(),path)
