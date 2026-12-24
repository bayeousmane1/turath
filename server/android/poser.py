"""Pose toutes les rubriques sur les sources extraites, dans l'ordre. Une nouvelle rubrique s'ajoute ici, et nulle part ailleurs.
Usage : python3 server/android/poser.py <sources extraites>            pose les rubriques, avant « node build.cjs »
        python3 server/android/poser.py <sources extraites> --essais   lance leurs essais Node"""
from pathlib import Path
import os
import subprocess
import sys

ICI = Path(__file__).resolve().parent
RUBRIQUES = ['edition', 'tafsir', 'qibla', 'patrimoine', 'kamil', 'mushaf', 'oeuvres']
ESSAIS = ['wird/wird.test.cjs', 'edition/review.test.cjs', 'edition/sauvegarde.test.cjs', 'livres/livres.test.cjs',
          'qibla/qibla.test.cjs', 'kamil/kamil.test.cjs', 'mushaf/mushaf.test.cjs', 'patrimoine/patrimoine.test.cjs', 'oeuvres/oeuvres.test.cjs']


def lancer(*commande, **env):
    subprocess.run([str(x) for x in commande], check=True, env={**os.environ, **env})


def main():
    racine = Path(sys.argv[1]).resolve()
    if '--essais' in sys.argv:
        lancer('node', '--test', ICI / 'tafsir/tafsir.test.cjs', TAFSIR_DIST=str(racine / 'dist/tafsir'))
        lancer('node', '--test', *[ICI / x for x in ESSAIS], TZ='Europe/Paris')
        return
    # La page des participants est livrée construite : elle doit correspondre à ses sources.
    lancer(sys.executable, ICI / 'kamil/build_page.py', '--verifie')
    for nom in RUBRIQUES:
        lancer(sys.executable, ICI / nom / 'install.py', racine)


if __name__ == '__main__':
    main()
