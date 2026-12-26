"""Ajoute « Qaṣâ’id des Cheikhs » à l'édition : la récitation suivie vers par vers. Aucun son n'est embarqué : la page demande au site des voix les vers que l'on touche.
Usage : python3 server/android/qasaid/install.py <racine des sources extraites>
À lancer après patrimoine/, mushaf/, oeuvres/ et cartes/install.py, et avant build.cjs."""
from pathlib import Path
import re
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
# Le seul site, et les seuls fichiers, que la page peut demander (voir preparer.py). Quand un dépôt de voix est plein, le suivant prend un numéro : -2 à -99.
HOTE, DEPOTS = 'bayeousmane1.github.io', ['turath-qasaid-audio'] + [f'turath-qasaid-audio-{n}' for n in range(2, 100)]
SUITE = '(-([2-9]|[1-9][0-9]))?'    # le même motif que dans coeur.js : le filtre d'Android et la politique de la page nomment les mêmes dépôts
assert all(re.fullmatch('turath-qasaid-audio' + SUITE, d) for d in DEPOTS) and not re.fullmatch('turath-qasaid-audio' + SUITE, 'turath-qasaid-audio-100')
FICHIERS = '(catalogue\\\\.json|qasaid/[a-z0-9-]{1,60}-[0-9a-f]{8}\\\\.json|voix/[a-z0-9-]{1,120}-[0-9a-f]{8}\\\\.weba)'


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    code = '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('coeur.js', 'cache.js', 'moteur.js', 'vues.js', 'scene.js', 'controle.js', 'ui.js'))
    code = once(code, '@@SITE@@', f'https://{HOTE}/')
    return module(s, code, f'https://{HOTE}/')


def activity(s):
    """Le site des voix : le catalogue, les textes et les enregistrements, et rien d'autre ; puis le pont vers le service de lecture."""
    s = once(s, 'private KamilBridge kamil;', 'private KamilBridge kamil; private QasaidPont qasaid;')
    s = once(s, 'kamil=new KamilBridge(this,web);kamil.install();', 'kamil=new KamilBridge(this,web);kamil.install();qasaid=new QasaidPont(this,web);qasaid.install();')
    s = once(s, 'if(kamil!=null)kamil.close();', 'if(qasaid!=null)qasaid.close();if(kamil!=null)kamil.close();')
    return once(s, '(("bayeousmane1.github.io".equals(u.getHost())&&', f'(("{HOTE}".equals(u.getHost())&&u.getQuery()==null&&u.getPath().matches("/turath-qasaid-audio{SUITE}/{FICHIERS}"))||("{HOTE}".equals(u.getHost())&&')


def politique(s):
    """La politique de la page nomme chaque dépôt de voix, un par un."""
    return once(s, f'https://{HOTE}/turath-mushaf-warsh/;', f'https://{HOTE}/turath-mushaf-warsh/ ' + ' '.join(f'https://{HOTE}/{d}/' for d in DEPOTS) + ';')


def pont(s):
    """L'écran reste allumé pendant que l'on suit une récitation, comme pour une page du mushaf."""
    return once(s, 'u.startsWith(ORIGIN+"/assets/www/index.html#mushaf/");', '(u.startsWith(ORIGIN+"/assets/www/index.html#mushaf/")||u.startsWith(ORIGIN+"/assets/www/index.html#qasaid/"));')


def projet(s):
    """Le service qui garde la récitation en vie écran éteint, avec ses boutons dans l'avis."""
    s = once(s, "'KamilRecepteur.java',", "'KamilRecepteur.java','QasaidService.java','QasaidPont.java','QasaidRegles.java',")
    # Savoir s'il y a du réseau (sans rien demander à la personne) : la page propose alors tout de suite une voix gardée.
    s = once(s, '<application android:label=', '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE"/>\n<application android:label=')
    return once(s, '<service android:name=".NativeAudioService"', '''<service android:name=".QasaidService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>
<service android:name=".NativeAudioService"''')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in ('QasaidService.java', 'QasaidPont.java', 'QasaidRegles.java', 'QasaidReglesTest.java'):
        shutil.copy(HERE / nom, root / nom)
    for nom, change in {
        'app.js': app,
        'MainActivity.java': activity,
        'template.html': politique,
        'KamilBridge.java': pont,
        'style.css': lambda s: s + '\n' + lire('qasaid.css'),
        'android-project.py': projet,
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Qasaid (no sound embedded).')


if __name__ == '__main__':
    main()
