"""Pose les œuvres après les livres et le mushaf."""
from pathlib import Path
import sys

ici = Path(__file__).resolve().parent
sys.path.insert(0, str(ici.parent))
from pose import module, once

racine = Path(sys.argv[1])
app = racine / 'app.js'
css = racine / 'style.css'
s = app.read_text()
pat = ici.parent / 'patrimoine'
code = ''
if 'const PatrimoineCoeur=' not in s:
    code = (pat / 'coeur.js').read_text() + (pat / 'scenes.js').read_text()
    code += 'const PATRIMOINE_DONNEES=' + (pat / 'maitres.json').read_text() + ';\n'
s = once(s, 'return{livrets,verifier,zones', 'return{zip,extraire,livrets,verifier,zones')
code += '\n'.join((ici / nom).read_text() for nom in ['coeur.js','duree.js','oreille.js','texte.js','fiche.js','magasin.js','lot.js','panier.js','lecteur.js','zip.js','caler.js','relire.js','ajout.js','ui.js'])
app.write_text(module(s, code))
css.write_text(css.read_text()+'\n'+(ici / 'oeuvres.css').read_text())
