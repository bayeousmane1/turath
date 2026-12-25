"""Ajoute le « Carnet de douas » à l'édition : les intentions de la personne, écrites avec ses mots, rangées par moment,
avec des rappels discrets et un code qui chiffre le carnet. Rien n'est embarqué (aucune doua écrite d'avance) et aucune adresse
n'est ajoutée : le carnet ne quitte pas l'appareil.
Usage : python3 server/android/douas/install.py <racine des sources extraites>
À lancer après edition/install.py et avant build.cjs."""
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
JAVA = ('DouasPont.java', 'DouasRappel.java', 'DouasRegles.java')
NOTE = "${button('save-note','Enregistrer','class=\"q-primary\"')}`)}"


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    assert "ajouter('carnet'," in s, 'le carnet de douas se pose après les favoris et les notes'
    return module(s, '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('coeur.js', 'coffre.js', 'ui.js')))


def coran(s):
    """Dans le lecteur du Coran, la feuille « Note privée » d'un verset propose d'en faire une intention."""
    return once(s, NOTE, NOTE[:-3] + "${ctx.present('douas')?`<a class=\"q-carnet\" href=\"#douas/ecrire/${v.key}\">En faire une intention dans mon carnet de douas</a>`:''}`)}")


def activite(s):
    """Le pont vers les rappels et l'écran protégé. Un rappel touché ouvre le carnet au bon endroit : au lancement par l'adresse ;
    application déjà ouverte, par onNewIntent (edition/native_edition.py)."""
    s = once(s, 'private KamilBridge kamil;', 'private KamilBridge kamil; private DouasPont douas;')
    s = once(s, 'kamil=new KamilBridge(this,web);kamil.install();', 'kamil=new KamilBridge(this,web);kamil.install();douas=new DouasPont(this,web);douas.install();')
    s = once(s, 'DolluPont.vise(getIntent(),KamilBridge.vise(getIntent()))', 'DouasPont.vise(getIntent(),DolluPont.vise(getIntent(),KamilBridge.vise(getIntent())))')
    s = once(s, 'if(dollu!=null)dollu.permission(req);', 'if(dollu!=null)dollu.permission(req);if(douas!=null)douas.permission(req);')
    return once(s, 'if(kamil!=null)kamil.close();', 'if(douas!=null)douas.close();if(kamil!=null)kamil.close();')


def projet(s):
    """Le récepteur qui fait sonner les rappels, et qui les reprogramme après un redémarrage ou un changement d'heure."""
    s = once(s, "'KamilRecepteur.java',", "'KamilRecepteur.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')
    return once(s, '<receiver android:name=".DolluRappel"', '''<receiver android:name=".DouasRappel" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/><action android:name="android.intent.action.TIME_SET"/><action android:name="android.intent.action.TIMEZONE_CHANGED"/></intent-filter></receiver>
<receiver android:name=".DolluRappel"''')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'DouasReglesTest.java'):
        shutil.copy(HERE / nom, root / nom)
    for nom, change in {
        'app.js': app,
        'quran.js': coran,
        'MainActivity.java': activite,
        'style.css': lambda s: s + '\n' + lire('douas.css'),
        'android-project.py': projet,
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Carnet de douas (nothing embedded, no address, nothing leaves the device).')


if __name__ == '__main__':
    main()
