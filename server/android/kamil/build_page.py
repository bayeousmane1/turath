"""Assemble la page des participants (docs/k/index.html, docs/k/sw.js) : un seul fichier, sans dépendance.
« python3 build_page.py --verifie » contrôle que la page publiée correspond bien aux sources."""
from pathlib import Path
import base64
import gzip
import hashlib
import json
import re
import sys

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
BASE = 'https://bayeousmane1.github.io/turath/k/'


def compact(source, css=False):
    if css:
        source = re.sub(r'/\*.*?\*/', '', source, flags=re.S)
    else:
        source = re.sub(r'^\s*/\*.*?\*/\s*$', '', source, flags=re.S | re.M)
    lines = (line.strip() for line in source.splitlines())
    text = '\n'.join(line for line in lines if line and not line.startswith('//'))
    # Styles : après une accolade, un point-virgule ou une virgule, le saut de ligne ne sépare rien. L'enlever allège la page sans changer une règle.
    return re.sub(r'(?<=[{};,])\n', '', text) if css else text


def digest(text):
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode()).digest()).decode() + "'"


def build():
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', (HERE.parent / 'community-config.mjs').read_text(), re.S)[1])
    assert config['key'].startswith('sb_publishable_')
    # L'ordre qui se compresse le mieux, pour rester sous la limite de poids : vues.js après commun.js dont il se sert, page.js en dernier.
    js = '\n'.join(compact((HERE / name).read_text(encoding='utf-8')) for name in
                   ('page/langues.js', 'commun.js', 'qr.js', 'vues.js', 'page/page.js'))
    js = re.sub(r"\nif\(typeof module!=='undefined'\)module\.exports=\w+;", '', js)
    # Un saut de ligne après « ; », « { » ou « , » ne sépare rien : même programme, page plus légère. Jamais après « } ».
    js = re.sub(r'(?<=[;{,])\n', '', js)
    js = js.replace('__API__', config['url'] + '/rest/v1/rpc/community_kamil').replace('__CLE__', config['key'])
    css = compact(''.join((HERE / name).read_text(encoding='utf-8') + '\n' for name in ('vues.css', 'page/page.css')), css=True)
    for banned in ('eval(', 'new Function', 'document.write', ' style="', '?.', '??', '__'):
        assert banned not in js.replace('??=', ''), banned
    csp = (f"default-src 'none'; script-src {digest(js)}; style-src {digest(css)}; font-src 'self'; img-src 'self' data:; "
           f"connect-src 'self' {config['url']}; worker-src 'self'; base-uri 'none'; form-action 'none'")
    html = compact((HERE / 'page/index.html').read_text(encoding='utf-8'))
    for key, value in (('__CSP__', csp), ('__BASE__', BASE), ('__CSS__', css), ('__JS__', js)):
        assert html.count(key) == 1, key
        html = html.replace(key, value)
    html += '\n'
    version = hashlib.sha256(html.encode()).hexdigest()[:10]
    worker = compact((HERE / 'page/sw.js').read_text(encoding='utf-8')).replace('__VERSION__', version) + '\n'
    return {'index.html': html, 'sw.js': worker}


if __name__ == '__main__':
    files = build()
    if '--verifie' in sys.argv:
        for name, text in files.items():
            assert (SITE / name).read_text(encoding='utf-8') == text, f'docs/k/{name} : relancer build_page.py'
    else:
        for name, text in files.items():
            (SITE / name).write_text(text, encoding='utf-8')
    raw = files['index.html'].encode()
    sent = len(gzip.compress(raw, 9))
    assert sent < 40000, 'la page doit rester sous 40 ko'
    print(f'Page des participants : {len(raw) / 1000:.1f} ko, {sent / 1000:.1f} ko transmis')
