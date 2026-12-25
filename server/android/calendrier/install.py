"""Ajoute le « Calendrier spirituel » à l'édition : les temps forts de l'année lunaire, par tradition, avec les rappels que la personne
choisit. Les mois sont calculés d'avance pour le ciel du Sénégal (lune.cjs → mois.js) ; rien n'est téléchargé, aucune adresse n'est
ajoutée, et les réglages ne quittent pas l'appareil.
Usage : python3 server/android/calendrier/install.py <racine des sources extraites>
À lancer après douas/install.py et avant build.cjs."""
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
JAVA = ('CalendrierPont.java', 'CalendrierRappel.java', 'CalendrierRegles.java')


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    assert "ajouter('douas'," in s, 'le calendrier se pose après le carnet de douas'
    return module(s, '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('mois.js', 'coeur.js', 'ui.js')))


def activite(s):
    """Le pont vers les rappels. Un rappel touché ouvre la fiche du temps fort : au lancement par l'adresse ;
    application déjà ouverte, par onNewIntent (edition/native_edition.py)."""
    s = once(s, 'private DouasPont douas;', 'private DouasPont douas; private CalendrierPont calendrier;')
    s = once(s, 'douas=new DouasPont(this,web);douas.install();', 'douas=new DouasPont(this,web);douas.install();calendrier=new CalendrierPont(this,web);calendrier.install();')
    route = 'DouasPont.vise(getIntent(),DolluPont.vise(getIntent(),KamilBridge.vise(getIntent())))'
    s = once(s, route, f'CalendrierPont.vise(getIntent(),{route})')
    s = once(s, 'if(douas!=null)douas.permission(req);', 'if(douas!=null)douas.permission(req);if(calendrier!=null)calendrier.permission(req);')
    return once(s, 'if(douas!=null)douas.close();', 'if(calendrier!=null)calendrier.close();if(douas!=null)douas.close();')


def projet(s):
    """Le récepteur qui fait sonner les rappels, et qui les reprogramme après un redémarrage ou un changement d'heure."""
    s = once(s, "'DouasPont.java',", "'DouasPont.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')
    return once(s, '<receiver android:name=".DouasRappel"', '''<receiver android:name=".CalendrierRappel" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/><action android:name="android.intent.action.TIME_SET"/><action android:name="android.intent.action.TIMEZONE_CHANGED"/></intent-filter></receiver>
<receiver android:name=".DouasRappel"''')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'CalendrierReglesTest.java'):
        shutil.copy(HERE / nom, root / nom)
    for nom, change in {
        'app.js': app,
        'MainActivity.java': activite,
        'style.css': lambda s: s + '\n' + lire('calendrier.css'),
        'android-project.py': projet,
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Calendrier spirituel (months computed ahead, no address, nothing leaves the device).')


if __name__ == '__main__':
    main()
