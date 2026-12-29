"""Pose le Studio de répétition après les livres et les œuvres : écrans, sons, pont Android.
Usage : python3 server/android/studio/install.py <racine des sources extraites>"""
from pathlib import Path
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import module, once  # noqa: E402

MODULES = ('coeur.js', 'tranches.js', 'magasin.js', 'son.js', 'ui.js')
JAVA = ('StudioRegles.java', 'StudioPont.java', 'StudioFichier.java', 'StudioRecevoir.java')
lire = lambda nom: (ICI / nom).read_text(encoding='utf-8')


def app(s):
    assert 'const LivresPlanches=' in s, 'le Studio se pose après les livres'
    return module(s, '\n'.join(lire(n) for n in MODULES))


def activite(s):
    s = once(s, 'private KamilBridge kamil;', 'private KamilBridge kamil; private StudioPont studio;')
    s = once(s, 'kamil=new KamilBridge(this,web);kamil.install();', 'kamil=new KamilBridge(this,web);kamil.install();studio=new StudioPont(this,web);studio.install();')
    # Le micro du Studio d'abord (le son seul, sur ses écrans) ; toute autre demande suit son chemin d'avant.
    s = once(s, '@Override public void onPermissionRequest(android.webkit.PermissionRequest r){if(qibla!=null)',
             '@Override public void onPermissionRequest(android.webkit.PermissionRequest r){if(studio!=null&&studio.webRequest(r))return;if(qibla!=null)')
    s = once(s, 'if(kamil!=null)kamil.permission(req);', 'if(kamil!=null)kamil.permission(req);if(studio!=null)studio.permission(req);')
    # À chaque retour dans l'application, le Studio regarde si un vocal vient d'être partagé.
    s = once(s, 'if(kamil!=null)kamil.visible(true);', 'if(kamil!=null)kamil.visible(true);if(studio!=null)studio.annoncer();')
    return once(s, 'if(kamil!=null)kamil.close();', 'if(studio!=null)studio.close();if(kamil!=null)kamil.close();')


def projet(s):
    # Le micro ouvert depuis la page (« Se tester ») : Android exige aussi cette autorisation, accordée d'office à l'installation.
    # Sans elle, la page reçoit un refus alors même que le micro est autorisé.
    s = once(s, '<uses-permission android:name="android.permission.RECORD_AUDIO"/>',
             '<uses-permission android:name="android.permission.RECORD_AUDIO"/>\n<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>')
    # Ce que « Ajouter une œuvre » sait lire ; un fichier dont Android ignore le type (« octet-stream ») se reconnaît à son nom.
    types = ''.join(f'<data android:mimeType="{t}"/>' for t in ('audio/*', 'application/ogg', 'text/plain', 'text/markdown', 'text/html', 'text/vtt', 'application/x-subrip', 'application/epub+zip',
                                                              'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.oasis.opendocument.text', 'application/octet-stream'))
    oeuvre = '\n'.join(f'<intent-filter><action android:name="android.intent.action.{a}"/><category android:name="android.intent.category.DEFAULT"/>{types}</intent-filter>' for a in ('SEND', 'SEND_MULTIPLE'))
    s = once(s, '<service android:name=".NativeAudioService"', '''<provider android:name=".StudioFichier" android:authorities="${applicationId}.studio" android:exported="false" android:grantUriPermissions="true"/>
<activity android:name=".StudioRecevoir" android:exported="true" android:label="TURÂTH · Studio" android:theme="@android:style/Theme.Translucent.NoTitleBar" android:excludeFromRecents="true" android:noHistory="true">
<intent-filter><action android:name="android.intent.action.SEND"/><category android:name="android.intent.category.DEFAULT"/><data android:mimeType="audio/*"/><data android:mimeType="application/ogg"/></intent-filter>
<intent-filter><action android:name="android.intent.action.SEND_MULTIPLE"/><category android:name="android.intent.category.DEFAULT"/><data android:mimeType="audio/*"/><data android:mimeType="application/ogg"/></intent-filter>
</activity>
<activity-alias android:name=".OeuvreRecevoir" android:targetActivity=".StudioRecevoir" android:exported="true" android:label="TURÂTH · Ajouter une œuvre">
''' + oeuvre + '''
</activity-alias>
<service android:name=".NativeAudioService"''')
    return once(s, "'KamilRecepteur.java']", "'KamilRecepteur.java'," + ','.join(f"'{n}'" for n in JAVA) + ']')


def main():
    racine = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'StudioReglesTest.java'):
        (racine / nom).write_text(lire(nom), encoding='utf-8')
    for nom, change in {'app.js': app, 'MainActivity.java': activite, 'android-project.py': projet,
                        'style.css': lambda s: s + '\n' + lire('studio.css')}.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Studio de répétition posé.')


if __name__ == '__main__':
    main()
