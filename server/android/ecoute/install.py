"""Ajoute « Écoute & Trajet » à l'édition : sourates, khassaïdes et récitations à la suite, écran éteint, au casque, avec une minuterie de sommeil.
Aucun son n'est embarqué et aucune adresse n'est ajoutée : les sourates viennent des récitants déjà ouverts pour l'Apprentissage,
les autres sons sont ceux que l'appareil garde déjà.
Usage : python3 server/android/ecoute/install.py <racine des sources extraites>
À lancer après apprendre/, oeuvres/ et qasaid/install.py, et avant build.cjs."""
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
# Les deux sites des récitants : ceux que la politique de la page et l'application Android laissent déjà passer (apprendre/install.py).
HAFS, WARSH = 'https://verses.quran.foundation/', 'https://everyayah.com/data/warsh/'
JAVA = ('EcouteService.java', 'EcoutePont.java', 'EcouteRegles.java')
ECRAN = 'u.startsWith(ORIGIN+"/assets/www/index.html#qasaid/"));'


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    assert 'const OeuvresMagasin=' in s and 'const LivresMagasin=' in s, "l'Écoute se pose après les Livres et les Œuvres"
    return module(s, '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('coeur.js', 'moteur.js', 'ui.js')), HAFS, WARSH)


def coran(s):
    """Dans le lecteur du Coran : envoyer la sourate ouverte vers l'écoute. L'appui lance le son, puis ouvre l'écran."""
    return once(s, "${button('audio-focus',audioFocus?'Quitter l’écoute immersive':'Écoute immersive','aria-pressed=\"'+audioFocus+'\"')}",
                "${button('audio-focus',audioFocus?'Quitter l’écoute immersive':'Écoute immersive','aria-pressed=\"'+audioFocus+'\"')}"
                "<button type=\"button\" class=\"ec-vers\" data-ec=\"ecouter:s:${s.id}\">${pic('audio',17)} Écoute &amp; Trajet</button>")


def activite(s):
    """Le pont vers le service de lecture."""
    s = once(s, 'private QasaidPont qasaid;', 'private QasaidPont qasaid; private EcoutePont ecoute;')
    s = once(s, 'qasaid=new QasaidPont(this,web);qasaid.install();', 'qasaid=new QasaidPont(this,web);qasaid.install();ecoute=new EcoutePont(this,web);ecoute.install();')
    return once(s, 'if(qasaid!=null)qasaid.close();', 'if(ecoute!=null)ecoute.close();if(qasaid!=null)qasaid.close();')


def pont(s):
    """En grand écran, le téléphone posé sur le tableau de bord peut rester allumé."""
    return once(s, ECRAN, ECRAN[:-2] + '||u.startsWith(ORIGIN+"/assets/www/index.html#ecoute/grand"));')


def projet(s):
    """Le service qui garde la lecture en vie écran éteint, avec ses boutons dans l'avis et au casque."""
    s = once(s, "'QasaidRegles.java',", "'QasaidRegles.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')
    return once(s, '<service android:name=".QasaidService"', '''<service android:name=".EcouteService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>
<service android:name=".QasaidService"''')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'EcouteReglesTest.java'):
        shutil.copy(HERE / nom, root / nom)
    for nom, change in {
        'app.js': app,
        'quran.js': coran,
        'MainActivity.java': activite,
        'KamilBridge.java': pont,
        'style.css': lambda s: s + '\n' + lire('ecoute.css'),
        'android-project.py': projet,
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Ecoute & Trajet (no sound embedded, no new address).')


if __name__ == '__main__':
    main()
