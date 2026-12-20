"""Install the heritage workshops after the reader edition, before build.cjs hashes inline assets.
Usage: python3 server/android/ateliers/install.py <extracted source root>"""
from pathlib import Path
import sys

src = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve()

# Order matters: pure cores, shared kit and store, the hub, then every tool registering itself.
MODULES = [
    'kit.js', 'critique-core.js', 'tei-core.js', 'iiif-core.js', 'provenance-core.js', 'preserve-core.js', 'oral-core.js',
    'store.js', 'preserve-idb.js', 'hub.js',
    'critique-ui.js', 'provenance-ui.js', 'preserve-ui.js', 'oral-ui.js',
]


def once(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)


def app(s):
    # Route and mount, ahead of the existing chain.
    s = once(s, "main.innerHTML=p==='vertical'?", "main.innerHTML=p==='ateliers'?Ateliers.render(id):p==='vertical'?")
    s = once(s, "Fonds.mounted(p,id);", "Fonds.mounted(p,id);Ateliers.mounted(p,id).catch(err=>notice(err.message));")
    # Navigation entry with its own line icon.
    s = once(s, "['trouver','Rechercher']];", "['trouver','Rechercher'],['ateliers','Ateliers']];")
    s = once(s, "const byPage={fonds:'archive',", "const byPage={ateliers:'atelier',fonds:'archive',")
    s = once(s, "    home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',",
             "    home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',\n    atelier:'M4 20l5-1L20 8l-4-4L5 15zM14 6l4 4M4 20h16M15 20l3-3',")
    # Home shortcut below the vertical studio entry.
    s = once(s, """<a class="rg-shortcut" href="#vertical"><span>${icon('play',18)} Régie verticale</span><small>Audio et sous-titres · 9:16</small></a>""",
             """<a class="rg-shortcut" href="#vertical"><span>${icon('play',18)} Régie verticale</span><small>Audio et sous-titres · 9:16</small></a>
    <a class="at-shortcut" href="#ateliers"><span><strong>Ateliers du patrimoine</strong><small>Collation des copies · provenance · archives orales · préservation</small></span><span aria-hidden="true">›</span></a>""")
    missing = [m for m in MODULES if not (src / m).is_file()]
    assert not missing, missing
    code = '\n'.join((src / m).read_text(encoding='utf-8') for m in MODULES)
    for banned in ('eval(', 'new Function', 'document.write', 'innerHTML=location', 'fetch(\'http:'):
        assert banned not in code, banned
    marker = '\nfunction library('
    assert s.count(marker) == 1
    return s.replace(marker, '\n' + code + marker)


path = root / 'app.js'
before = path.read_text(encoding='utf-8')
after = app(before)
assert after != before
path.write_text(after, encoding='utf-8')
style = root / 'style.css'
style.write_text(style.read_text(encoding='utf-8') + '\n' + (src / 'ateliers.css').read_text(encoding='utf-8'), encoding='utf-8')
print('Installed', len(MODULES), 'workshop modules and the #ateliers route.')
