"""Pose toutes les rubriques sur les sources extraites, dans l'ordre. Une nouvelle rubrique s'ajoute ici, et nulle part ailleurs.
Usage : python3 server/android/poser.py <sources extraites>            pose les rubriques, avant « node build.cjs »
        python3 server/android/poser.py <sources extraites> --essais   lance leurs essais (Node, et Java pour le micro)"""
from pathlib import Path
import os
import re
import shutil
import subprocess
import sys
import tempfile

ICI = Path(__file__).resolve().parent
RUBRIQUES = ['edition', 'tafsir', 'qibla', 'patrimoine', 'kamil', 'mushaf', 'oeuvres', 'apprendre', 'studio', 'dollu', 'cartes', 'qasaid', 'direct', 'seance', 'ecoute', 'douas', 'calendrier', 'priere', 'lecture', 'atelier']
ESSAIS = ['wird/wird.test.cjs', 'edition/sauvegarde.test.cjs', 'edition/recherche.test.cjs', 'livres/livres.test.cjs',
          'qibla/qibla.test.cjs', 'kamil/kamil.test.cjs', 'mushaf/mushaf.test.cjs', 'patrimoine/patrimoine.test.cjs',
          'oeuvres/oeuvres.test.cjs', 'oeuvres/texte.test.cjs', 'oeuvres/oreille.test.cjs', 'atelier/atelier.test.cjs', 'oeuvres/fiche.test.cjs', 'oeuvres/lot.test.cjs', 'oeuvres/panier.test.cjs', 'apprendre/apprendre.test.cjs', 'studio/studio.test.cjs', 'dollu/dollu.test.cjs',
          'cartes/cartes.test.cjs', 'qasaid/qasaid.test.cjs', 'qasaid/cache.test.cjs', 'qasaid/moteur.test.cjs', 'qasaid/vues.test.cjs', 'seance/seance.test.cjs', 'ecoute/ecoute.test.cjs', 'douas/douas.test.cjs', 'calendrier/lune.test.cjs', 'calendrier/calendrier.test.cjs', 'priere/priere.test.cjs', 'priere/ciel.test.cjs', 'lecture/lecture.test.cjs']


def lancer(*commande, **env):
    subprocess.run([str(x) for x in commande], check=True, env={**os.environ, **env})


def main():
    racine = Path(sys.argv[1]).resolve()
    if '--essais' in sys.argv:
        lancer('node', '--test', ICI / 'tafsir/tafsir.test.cjs', TAFSIR_DIST=str(racine / 'dist/tafsir'))
        lancer('node', '--test', *[ICI / x for x in ESSAIS], TZ='Europe/Paris')
        # Le découpage du micro aux respirations s'essaie en Java, sans Android.
        with tempfile.TemporaryDirectory() as d:
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('AudioWindow.java', 'SuiviWindow.java', 'SuiviWindowTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.SuiviWindowTest')
            # Les règles du Studio (écrans permis, noms de fichiers, sons acceptés), sans Android non plus.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('StudioRegles.java', 'StudioReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.StudioReglesTest')
            # Les règles du Dollu (écrans permis, actions, prochain rappel), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('DolluRegles.java', 'DolluReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.DolluReglesTest')
            # Les règles des cartes à partager (écrans permis, images acceptées), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('CartesRegles.java', 'CartesReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.CartesReglesTest')
            # Les règles de l'écoute écran éteint (écrans permis, commandes, titres), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('QasaidRegles.java', 'QasaidReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.QasaidReglesTest')
            # Les règles de la Séance (écrans permis, actions, rendez-vous confié à l'agenda), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('SeanceRegles.java', 'SeanceReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.SeanceReglesTest')
            # Les règles d'Écoute & Trajet écran éteint (là où la lecture accompagne, là où elle se tait), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('EcouteRegles.java', 'EcouteReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.EcouteReglesTest')
            # Les rappels du carnet de douas (les mêmes instants que douas.test.cjs), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('DouasRegles.java', 'DouasReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.DouasReglesTest')
            # Les rappels du calendrier spirituel (l'instant d'un rappel, le rappel manqué téléphone éteint), de même.
            lancer('javac', '-nowarn', '-d', d, *[racine / x for x in ('CalendrierRegles.java', 'CalendrierReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.CalendrierReglesTest')
            # Les rappels des heures de prière (l'année confiée au téléphone, le prochain appel, le widget), de même.
            lancer('javac', '-nowarn', '-encoding', 'UTF-8', '-d', d, *[racine / x for x in ('PriereRegles.java', 'PriereReglesTest.java')])
            lancer('java', '-cp', d, 'org.turath.app.PriereReglesTest')
            # Le moteur web du téléphone : sa version lue, et le plancher sous lequel la page ne s'ouvre pas, de même.
            lancer('javac', '-nowarn', '-encoding', 'UTF-8', '-d', d, ICI / 'edition/MoteurRegles.java', ICI / 'edition/MoteurReglesTest.java')
            lancer('java', '-cp', d, 'org.turath.app.MoteurReglesTest')
            planchers = [int(re.search(motif, (ICI / f).read_text(encoding='utf-8'))[1]) for f, motif in (
                ('edition/garde.js', r'var PLANCHER=(\d+);'), ('edition/MoteurRegles.java', r'PLANCHER = (\d+);'), ('../device-test/moteur.py', r'DEMARRE, PLANCHER = \d+, (\d+)'))]
            assert len(set(planchers)) == 1, ('le plancher du moteur web diffère', planchers)
        return
    # La page des participants est livrée construite : elle doit correspondre à ses sources.
    lancer(sys.executable, ICI / 'kamil/build_page.py', '--verifie')
    lancer(sys.executable, ICI / 'dollu/build_page.py', '--verifie')
    lancer(sys.executable, ICI / 'seance/build_page.py', '--verifie')
    for nom in RUBRIQUES:
        lancer(sys.executable, ICI / nom / 'install.py', racine)
    shutil.copyfile(ICI / 'droits/NOTICES.txt', racine / 'NOTICES.txt')
    # Ce qui réduit le code et les styles : deux outils aux versions figées par package-lock.json, installés sans exécuter aucun de leurs scripts.
    shutil.copytree(ICI / 'outils', racine / 'outils', dirs_exist_ok=True, ignore=shutil.ignore_patterns('node_modules', '__pycache__'))
    lancer('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--silent', '--prefix', racine / 'outils')


if __name__ == '__main__':
    main()
