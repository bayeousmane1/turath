"""Ajoute le Patrimoine Soufi à l'édition : notices, illustrations, carte et lignées.
Usage : python3 server/android/patrimoine/install.py <racine des sources extraites>
À lancer après edition/install.py (et ses livres) et qibla/install.py (fond de carte), avant build.cjs."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module  # noqa: E402

MODULES = ('coeur.js', 'scenes.js', 'carte.js', 'ui.js')
ESPACE = ("ajouter('patrimoine',{nom:'Patrimoine Soufi',page:Patrimoine.page,mount:Patrimoine.mount,cherche:Patrimoine.cherche,"
          "carnet:Patrimoine.carnet,garde:Patrimoine.garde,accueil:Patrimoine.accueil});")


def app(s):
    notices = json.loads((HERE / 'maitres.json').read_text(encoding='utf-8'))
    donnees = 'const PATRIMOINE_DONNEES=' + json.dumps(notices, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
    return module(s, '\n'.join([donnees, *((HERE / n).read_text(encoding='utf-8') for n in MODULES), ESPACE]))


def main():
    root = Path(sys.argv[1]).resolve()
    assert (root / 'dist/qibla/monde.json').is_file(), 'La Qibla (fond de carte) doit être posée avant.'
    for nom, change in {
        'app.js': app,
        'style.css': lambda s: s + (HERE / 'patrimoine.css').read_text(encoding='utf-8'),
        'QURAN-SOURCES.md': lambda s: s + (HERE / 'SOURCES.md').read_text(encoding='utf-8'),
    }.items():
        p = root / nom
        p.write_text(change(p.read_text(encoding='utf-8')), encoding='utf-8')
    print('Patrimoine Soufi : notices, illustrations, carte et lignées ajoutées.')


if __name__ == '__main__':
    main()
