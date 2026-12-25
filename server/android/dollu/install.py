"""Pose « Mes Dollu et Distribution Qaṣâ'id » après le Kamil (dont il reprend le QR) et les livres : écrans, pont Android, rappels.
Usage : python3 server/android/dollu/install.py <racine des sources extraites>"""
from pathlib import Path
import json
import re
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import module, once  # noqa: E402

MODULES = ('coeur.js', 'vues.js', 'invite.js', 'magasin.js', 'reseau.js', 'ui.js')
JAVA = ('DolluRegles.java', 'DolluPont.java', 'DolluRappel.java')
# L'adresse de la page des invités, écrite dans les liens et les QR : la page de l'application ne s'y connecte pas.
LIEN = 'https://bayeousmane1.github.io/turath/d/#'
lire = lambda nom: (ICI / nom).read_text(encoding='utf-8')
propre = lambda s: re.sub(r"\nif\(typeof module!=='undefined'\)module\.exports=\w+;", '', s)


def app(s):
    assert 'const LivresPlanches=' in s and 'const KamilQR=' in s, 'le Dollu se pose après les livres et le Kamil'
    return module(s, once('\n'.join(propre(lire(n)) for n in MODULES), '__LIEN__', LIEN), LIEN)


def activite(s):
    s = once(s, 'private KamilBridge kamil;', 'private KamilBridge kamil; private DolluPont dollu;')
    s = once(s, 'kamil=new KamilBridge(this,web);kamil.install();', 'kamil=new KamilBridge(this,web);kamil.install();dollu=new DolluPont(this,web);dollu.install();')
    # Un rappel touché ouvre son Dollu : au lancement par l'adresse ; application déjà ouverte, par onNewIntent (edition/native_edition.py).
    s = once(s, '+KamilBridge.vise(getIntent()));', '+DolluPont.vise(getIntent(),KamilBridge.vise(getIntent())));')
    s = once(s, 'if(kamil!=null)kamil.permission(req);', 'if(kamil!=null)kamil.permission(req);if(dollu!=null)dollu.permission(req);')
    return once(s, 'if(kamil!=null)kamil.close();', 'if(dollu!=null)dollu.close();if(kamil!=null)kamil.close();')


def projet(s):
    s = once(s, '<service android:name=".NativeAudioService"', '''<receiver android:name=".DolluRappel" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/><action android:name="android.intent.action.TIME_SET"/><action android:name="android.intent.action.TIMEZONE_CHANGED"/></intent-filter></receiver>
<service android:name=".NativeAudioService"''')
    return once(s, "'KamilRecepteur.java',", "'KamilRecepteur.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')


def main():
    racine = Path(sys.argv[1]).resolve()
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', (ICI.parent / 'community-config.mjs').read_text(), re.S)[1])
    assert config['key'].startswith('sb_publishable_')
    for nom in (*JAVA, 'DolluReglesTest.java'):
        (racine / nom).write_text(lire(nom).replace('__URL__', config['url']).replace('__CLE__', config['key']), encoding='utf-8')
    for nom, change in {'app.js': app, 'MainActivity.java': activite, 'android-project.py': projet,
                        'style.css': lambda s: s + '\n' + lire('vues.css') + '\n' + lire('dollu.css')}.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Mes Dollu et Distribution Qaṣâ’id posés.')


if __name__ == '__main__':
    main()
