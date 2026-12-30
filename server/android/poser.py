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
RUBRIQUES = ['edition', 'tafsir', 'qibla', 'patrimoine', 'kamil', 'mushaf', 'oeuvres', 'apprendre', 'studio', 'dollu', 'cartes', 'qasaid', 'direct', 'pauses', 'seance', 'ecoute', 'douas', 'calendrier', 'priere', 'lecture', 'recitants', 'atelier', 'recitations']
ESSAIS = ['wird/wird.test.cjs', 'edition/sauvegarde.test.cjs', 'edition/recherche.test.cjs', 'livres/livres.test.cjs',
          'qibla/qibla.test.cjs', 'kamil/kamil.test.cjs', 'mushaf/mushaf.test.cjs', 'patrimoine/patrimoine.test.cjs',
          'oeuvres/oeuvres.test.cjs', 'oeuvres/texte.test.cjs', 'oeuvres/oreille.test.cjs', 'atelier/atelier.test.cjs', 'recitations/recitations.test.cjs', 'oeuvres/fiche.test.cjs', 'oeuvres/lot.test.cjs', 'oeuvres/panier.test.cjs', 'apprendre/apprendre.test.cjs', 'studio/studio.test.cjs', 'dollu/dollu.test.cjs',
          'cartes/cartes.test.cjs', 'qasaid/qasaid.test.cjs', 'qasaid/cache.test.cjs', 'qasaid/moteur.test.cjs', 'qasaid/vues.test.cjs', 'seance/seance.test.cjs', 'ecoute/ecoute.test.cjs', 'ecoute/phonetique.test.cjs', 'douas/douas.test.cjs', 'calendrier/lune.test.cjs', 'calendrier/calendrier.test.cjs', 'priere/priere.test.cjs', 'priere/ciel.test.cjs', 'lecture/lecture.test.cjs', 'recitants/recitants.test.cjs']


def lancer(*commande, **env):
    subprocess.run([str(x) for x in commande], check=True, env={**os.environ, **env})


# Une mesure nommée est un fond, sauf celle-ci : elle borde des cartes de la couleur du panneau, où elle se perdrait.
BORDS = {'--oe-fin': 'var(--line)'}


def replis(css):
    """Les couleurs mêlées (color-mix) manquent aux moteurs web 109 et 110, que l'application accepte : un bord ou un fond y disparaîtrait.
    La règle garde donc une couleur simple (la plus présente pour un fond, la première pour le reste) ; la vraie vient aussitôt après, sous une
    condition que ces deux moteurs ignorent. La suite de la règle y est recopiée : l'ordre des déclarations ne change pour personne."""
    mele = 'color-mix(in srgb,'

    def simple(valeur, fond):
        while mele in valeur:
            d = valeur.index(mele)
            parts, niveau, i = [''], 0, d + len(mele)
            while niveau or valeur[i] != ')':
                c = valeur[i]
                niveau += (c == '(') - (c == ')')
                if c == ',' and not niveau:
                    parts.append('')
                else:
                    parts[-1] += c
                i += 1
            premiere, part = re.fullmatch(r'(.+?) ([\d.]+)%', parts[0]).groups()
            valeur = valeur[:d] + (parts[1] if fond and float(part) < 40 else premiere) + valeur[i + 1:]
        return valeur

    sortie, fin, vues = [], 0, 0
    for m in re.finditer(r'([^{}]*)\{([^{}]*color-mix\([^{}]*)\}', css):
        assert 'url(' not in m[2], m[2][:120]
        gardees, suite = [], None
        for n, d in enumerate(lignes := m[2].split(';')):
            nom, _, valeur = d.partition(':')
            if mele in valeur:
                suite = lignes[n:] if suite is None else suite
                vues += valeur.count(mele)
                d = nom + ':' + (BORDS.get(nom.strip()) or simple(valeur, 'background' in nom or nom.strip().startswith('--')))
                if gardees and gardees[-1].strip() == d.strip():
                    continue
            gardees.append(d)
        selecteurs = re.sub(r'/\*.*?\*/', '', m[1], flags=re.S).strip()
        sortie += [css[fin:m.start(2)], ';'.join(gardees), '}@supports (color:color-mix(in srgb,red,blue)){', selecteurs, '{', ';'.join(suite), '}}']
        fin = m.end()
    assert vues and vues == css.count('color-mix('), ('une couleur mêlée d’une autre écriture', vues, css.count('color-mix('))
    return ''.join(sortie) + css[fin:]


def main():
    racine = Path(sys.argv[1]).resolve()
    if '--essais' in sys.argv:
        lancer('node', '--test', ICI / 'tafsir/tafsir.test.cjs', TAFSIR_DIST=str(racine / 'dist/tafsir'))
        lancer('node', '--test', *[ICI / x for x in ESSAIS], TZ='Europe/Paris')
        # Le Direct ligne à ligne s'essaie sur les modules posés dans les sources (le garde-fou, l'adaptateur, le texte du Coran).
        lancer('node', '--test', ICI / 'pauses/pauses.test.cjs', PAUSES_SOURCES=str(racine))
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
    styles = racine / 'style.css'
    styles.write_text(replis(styles.read_text(encoding='utf-8')), encoding='utf-8')
    shutil.copyfile(ICI / 'droits/NOTICES.txt', racine / 'NOTICES.txt')
    # Ce qui réduit le code et les styles : deux outils aux versions figées par package-lock.json, installés sans exécuter aucun de leurs scripts.
    shutil.copytree(ICI / 'outils', racine / 'outils', dirs_exist_ok=True, ignore=shutil.ignore_patterns('node_modules', '__pycache__'))
    lancer('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--silent', '--prefix', racine / 'outils')


if __name__ == '__main__':
    main()
