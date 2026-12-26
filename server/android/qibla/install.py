"""Ajoute la Qibla à l'édition : calculs, écran, données hors connexion, capteurs Android.
Usage : python3 server/android/qibla/install.py <racine des sources extraites>
À lancer après edition/install.py et avant build.cjs."""
from pathlib import Path
import json
import shutil
import sys

HERE = Path(__file__).resolve().parent


sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402


def app(s):
    s = module(s, '\n'.join((HERE / n).read_text(encoding='utf-8') for n in ('aimant.js', 'core.js', 'ui.js')))
    return module(s, "ajouter('qibla',{page:Qibla.page,mount:Qibla.mount});")


def activity(s):
    s = once(s, 'private NativeQuranVoice quranVoice;', 'private NativeQuranVoice quranVoice; private QiblaSensors qibla;') \
        if 'private NativeQuranVoice quranVoice;' in s else once(s, 'private WebView web;', 'private WebView web; private QiblaSensors qibla;')
    s = once(s, 'quranVoice.install();', 'quranVoice.install();qibla=new QiblaSensors(this,web);qibla.install();')
    s = once(s, '            @Override public void onHideCustomView(){hideFull();}',
             '            @Override public void onHideCustomView(){hideFull();}\n'
             '            // La caméra ne sert qu\'à la vue RA de la Qibla ; toute autre demande est refusée.\n'
             '            @Override public void onPermissionRequest(android.webkit.PermissionRequest r){if(qibla!=null)qibla.webRequest(r);else r.deny();}')
    s = once(s, '@Override protected void onPause(){', '''@Override public void onRequestPermissionsResult(int req,String[] names,int[] grants){super.onRequestPermissionsResult(req,names,grants);if(qibla!=null)qibla.permission(req);}
    @Override protected void onResume(){super.onResume();if(qibla!=null)qibla.resume();}
    @Override protected void onPause(){if(qibla!=null)qibla.pause();''')
    return once(s, '@Override protected void onDestroy(){', '@Override protected void onDestroy(){if(qibla!=null)qibla.stop();')


def project(s):
    s = once(s, '<application android:label=', '''<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>
<uses-permission android:name="android.permission.CAMERA"/>
<uses-permission android:name="android.permission.VIBRATE"/>
<uses-feature android:name="android.hardware.location" android:required="false"/>
<uses-feature android:name="android.hardware.location.gps" android:required="false"/>
<uses-feature android:name="android.hardware.camera" android:required="false"/>
<uses-feature android:name="android.hardware.camera.autofocus" android:required="false"/>
<uses-feature android:name="android.hardware.sensor.compass" android:required="false"/>
<uses-feature android:name="android.hardware.sensor.gyroscope" android:required="false"/>
<application android:label=''')
    return once(s, "'AudioWindow.java']", "'AudioWindow.java','QiblaSensors.java']")


def main():
    root = Path(sys.argv[1]).resolve()
    out = root / 'dist' / 'qibla'
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    for name in ('lieux.json', 'monde.json'):
        data = (HERE / name).read_text(encoding='utf-8')
        json.loads(data)
        (out / name).write_text(data, encoding='utf-8')
    shutil.copyfile(HERE.parent / 'droits/LICENCE-LIEUX.txt', out / 'LICENCE-LIEUX.txt')
    shutil.copyfile(HERE / 'QiblaSensors.java', root / 'QiblaSensors.java')
    for name, change in {
        'app.js': app,
        'MainActivity.java': activity,
        'android-project.py': project,
        'style.css': lambda s: s + '\n' + (HERE / 'qibla.css').read_text(encoding='utf-8'),
        'QURAN-SOURCES.md': lambda s: s + '\n' + (HERE / 'SOURCES.md').read_text(encoding='utf-8'),
    }.items():
        path = root / name
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed the Qibla route,', sum(f.stat().st_size for f in out.iterdir()) // 1000, 'kB of offline data, native sensors.')


if __name__ == '__main__':
    main()
