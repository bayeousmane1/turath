"""Ajoute Khatm Kamil à l'édition : écrans de l'organisateur, page des participants embarquée, pont Android.
Usage : python3 server/android/kamil/install.py <racine des sources extraites>
À lancer après qibla/install.py et avant build.cjs."""
from pathlib import Path
import json
import re
import shutil
import sys

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
sys.path.insert(0, str(HERE))
from build_page import BASE  # noqa: E402

MODULES = ('commun.js', 'decoupages.js', 'qr.js', 'moteur.js', 'vues.js', 'affiche.js', 'bilan.js')
JAVA = ('KamilBridge.java', 'KamilServer.java', 'KamilService.java', 'KamilImage.java', 'KamilAvis.java', 'KamilVeille.java', 'KamilRecepteur.java')
ESPACE_SVG = 'xmlns="http://www.w3.org/2000/svg"'


def once(text, old, new):
    assert text.count(old) == 1, (text.count(old), old)
    return text.replace(old, new)


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    ui = once(lire('ui.js'), '__BASE__', BASE)
    code = '\n'.join([*(lire(n) for n in MODULES), f'const KAMIL_BORNES={json.dumps(json.loads(lire("bornes.json")), separators=(",", ":"))};', ui])
    # Rien d'extérieur : la seule adresse est celle de la page des participants, écrite dans le QR.
    nu = once(code.replace(ESPACE_SVG, ''), BASE, '')
    for banni in ('eval(', 'new Function', 'document.write', 'http://', 'https://', ' style="'):
        assert banni not in nu, banni
    s = once(s, "main.innerHTML=p==='qibla'?Qibla.page():", "main.innerHTML=p==='kamil'?Kamil.page():p==='qibla'?Qibla.page():")
    s = once(s, 'Qibla.mount(p,id);', 'Qibla.mount(p,id);Kamil.mount(p,id);')
    s = once(s, "(live?'quran/live-intelligent':page)", "(live||page==='kamil'?'quran/live-intelligent':page)")
    s = once(s, '    <a class="rg-shortcut" href="#vertical">', '    ${Kamil.raccourci()}\n    <a class="rg-shortcut" href="#vertical">')
    s = once(s, "const extra=[['qibla',", "const extra=[['kamil','Khatm Kamil'],['qibla',")
    s = once(s, "home:'home',qibla:'qibla',", "home:'home',kamil:'kamil',qibla:'qibla',")
    return once(s, '\nfunction library(', '\n' + code + '\nfunction library(')


def direct(s):
    lien = ('${intelligent?\'<a class="km-direct" href="#kamil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">'
            '<path d="M12 2l2.900 3h4.100v4.100L22 12l-3 2.900V19h-4.100L12 22l-2.900-3H5v-4.100L2 12l3-2.900V5h4.100z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg>'
            'Khatm Kamil : le Coran en assemblée</a>\':\'\'}')
    return once(s, '</header><section class="live-intro">', '</header>' + lien + '<section class="live-intro">')


def activity(s):
    s = once(s, 'private QiblaSensors qibla;', 'private QiblaSensors qibla; private KamilBridge kamil;')
    s = once(s, 'qibla.install();', 'qibla.install();kamil=new KamilBridge(this,web);kamil.install();')
    s = once(s, 'if(qibla!=null)qibla.permission(req);', 'if(qibla!=null)qibla.permission(req);if(kamil!=null)kamil.permission(req);')
    # L'organisateur est prévenu quand il regarde ailleurs ; une notification touchée ouvre son Kamil.
    s = once(s, 'if(qibla!=null)qibla.resume();', 'if(qibla!=null)qibla.resume();if(kamil!=null)kamil.visible(true);')
    s = once(s, 'if(qibla!=null)qibla.pause();', 'if(qibla!=null)qibla.pause();if(kamil!=null)kamil.visible(false);')
    s = once(s, 'web.loadUrl("https://"+ORIGIN+"/assets/www/index.html");', 'web.loadUrl("https://"+ORIGIN+"/assets/www/index.html"+KamilBridge.vise(getIntent()));')
    return once(s, '@Override protected void onDestroy(){', '@Override protected void onDestroy(){if(kamil!=null)kamil.close();')


def project(s):
    s = once(s, '<application android:label=', '''<uses-permission android:name="android.permission.ACCESS_WIFI_STATE"/>
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE"/>
<uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" android:usesPermissionFlags="neverForLocation"/>
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE"/>
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC"/>
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>
<uses-permission android:name="android.permission.WAKE_LOCK"/>
<uses-feature android:name="android.hardware.wifi" android:required="false"/>
<application android:label=''')
    s = once(s, '<service android:name=".NativeAudioService"', '''<service android:name=".KamilService" android:exported="false" android:foregroundServiceType="connectedDevice"/>
<service android:name=".KamilVeille" android:exported="false" android:foregroundServiceType="dataSync"/>
<receiver android:name=".KamilRecepteur" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/></intent-filter></receiver>
<provider android:name=".KamilImage" android:authorities="${applicationId}.kamil" android:exported="false" android:grantUriPermissions="true"/>
<service android:name=".NativeAudioService"''')
    return once(s, "'QiblaSensors.java']", "'QiblaSensors.java'," + ','.join(f"'{n}'" for n in JAVA) + ']')


def pont(s):
    conf = (HERE.parent / 'community-config.mjs').read_text(encoding='utf-8')
    assert 'sb_secret_' not in conf and 'service_role' not in conf
    cfg = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', conf).group(1))
    assert re.fullmatch(r'https://[a-z0-9]+\.supabase\.co', cfg['url']) and cfg['key'].startswith('sb_publishable_')
    for marque, valeur in (('__URL__', cfg['url']), ('__CLE__', cfg['key']), ('__PAGE__', BASE)):
        s = once(s, marque, valeur)
    return s


def main():
    root = Path(sys.argv[1]).resolve()
    out = root / 'dist' / 'kamil' / 'site'
    shutil.rmtree(out.parent, ignore_errors=True)
    out.mkdir(parents=True)
    (out / 't').mkdir()
    # Même page et mêmes textes qu'en ligne : lecture dans l'application, et service sans Internet.
    for f in ['index.html', 'coran.woff2', *sorted(f't/{p.name}' for p in (SITE / 't').glob('*.txt'))]:
        shutil.copyfile(SITE / f, out / f)
    assert len(list((out / 't').iterdir())) == 120
    for nom in JAVA:
        texte = lire(nom)
        (root / nom).write_text(pont(texte) if nom == 'KamilBridge.java' else texte, encoding='utf-8')
    for nom, change in {
        'app.js': app,
        'live.js': direct,
        'MainActivity.java': activity,
        'android-project.py': project,
        'style.css': lambda s: s + '\n' + lire('vues.css') + '\n' + lire('kamil.css'),
        'QURAN-SOURCES.md': lambda s: s + '\n' + lire('SOURCES.md'),
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Khatm Kamil,', sum(f.stat().st_size for f in out.rglob('*') if f.is_file()) // 1000, 'kB of offline texts and participant page.')


if __name__ == '__main__':
    main()
