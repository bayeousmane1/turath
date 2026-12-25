"""Pose la Séance après le Kamil (dont elle reprend le QR) et le Dollu (dont elle ouvre les partages) : écrans et pont Android.
Usage : python3 server/android/seance/install.py <racine des sources extraites>"""
from pathlib import Path
import json
import re
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import module, once  # noqa: E402

MODULES = ('coeur.js', 'vues.js', 'magasin.js', 'reseau.js', 'ui.js')
JAVA = ('SeanceRegles.java', 'SeancePont.java')
# Le site des pages ouvertes sans application : la fiche de la séance (s/), le Kamil (k/) et le Dollu (d/).
# Ces adresses ne servent qu'à écrire les liens et les QR : la page de l'application ne s'y connecte pas.
SITE = 'https://bayeousmane1.github.io/turath/'
lire = lambda nom: (ICI / nom).read_text(encoding='utf-8')
propre = lambda s: re.sub(r"\nif\(typeof module!=='undefined'\)module\.exports=\w+;", '', s)


def app(s):
    assert 'const KamilQR=' in s and 'const DolluMagasin=' in s, 'la Séance se pose après le Kamil et le Dollu'
    return module(s, once('\n'.join(propre(lire(n)) for n in MODULES), '__SITE__', SITE), SITE)


def activite(s):
    s = once(s, 'private DolluPont dollu;', 'private DolluPont dollu; private SeancePont seance;')
    s = once(s, 'dollu=new DolluPont(this,web);dollu.install();', 'dollu=new DolluPont(this,web);dollu.install();seance=new SeancePont(this,web);seance.install();')
    return once(s, 'if(dollu!=null)dollu.close();', 'if(seance!=null)seance.close();if(dollu!=null)dollu.close();')


def projet(s):
    return once(s, "'DolluRappel.java',", "'DolluRappel.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')


def main():
    racine = Path(sys.argv[1]).resolve()
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', (ICI.parent / 'community-config.mjs').read_text(), re.S)[1])
    assert config['key'].startswith('sb_publishable_')
    for nom in (*JAVA, 'SeanceReglesTest.java'):
        (racine / nom).write_text(lire(nom).replace('__URL__', config['url']).replace('__CLE__', config['key']).replace('__PAGE__', SITE + 's/#'), encoding='utf-8')
    for nom, change in {'app.js': app, 'MainActivity.java': activite, 'android-project.py': projet,
                        'style.css': lambda s: s + '\n' + lire('vues.css') + '\n' + lire('seance.css')}.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Séance posée.')


if __name__ == '__main__':
    main()
