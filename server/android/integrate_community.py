"""Integrate a dedicated community WebView into the 0.9.0 source after Android generation."""
from pathlib import Path
import shutil
import sys
import json
import re
root=Path(sys.argv[1]).resolve()
server=Path(__file__).resolve().parents[1]
android=root/'android-build'
app=android/'app'
src=app/'src/main'
java=src/'java/org/turath/app'
def replace(path,old,new):
    s=path.read_text(encoding='utf-8')
    assert s.count(old)==1,(str(path),old)
    path.write_text(s.replace(old,new),encoding='utf-8')
# Separate applicationId: never replace stable TURATH or its private local data.
# Depuis Android 16, le geste Retour n'appelle plus onBackPressed, sauf refus explicite : sans lui, Retour quitterait l'application au lieu de fermer une feuille.
replace(src/'AndroidManifest.xml','android:label="TURÂTH"','android:label="TURÂTH" android:enableOnBackInvokedCallback="false"')
# Brancher ou détacher un clavier ne recharge pas la page : la lecture en cours et la saisie restent.
replace(src/'AndroidManifest.xml','android:name=".MainActivity" android:exported="true" android:configChanges="orientation|screenSize|keyboardHidden|uiMode"','android:name=".MainActivity" android:exported="true" android:configChanges="orientation|screenSize|smallestScreenSize|screenLayout|keyboard|keyboardHidden|navigation|uiMode"')
replace(src/'AndroidManifest.xml','<activity android:name=".PdfActivity" android:exported="false"/>','<activity android:name=".PdfActivity" android:exported="false" android:configChanges="orientation|screenSize|keyboardHidden|uiMode"/>\n<activity android:name=".CommunityActivity" android:exported="true" android:launchMode="singleTask" android:configChanges="orientation|screenSize|smallestScreenSize|screenLayout|keyboard|keyboardHidden|navigation|uiMode"><intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="org.turath.cercle" android:host="auth"/><data android:host="publication"/></intent-filter></activity>')
shutil.copyfile(server/'android/CommunityActivity.java',java/'CommunityActivity.java')
from edition.native_edition import install
install(app)
# Tawfeex, par la même préparation que sur le site. Ici, revenir et partager passent par l'activité.
sys.path.insert(0,str(server/'client'))
from assembler import assembler,exemples,poser
site=json.loads((server/'site/site.json').read_text(encoding='utf-8'))['adresse']
dest=src/'assets/community'
fichiers=assembler(maison='/actions/bibliotheque',partage=site+'t/')
assert 'https://fsktclgccjayztlmorwy.supabase.co' in fichiers['community-config.mjs']
images=exemples()
poser(dest,{**fichiers,**images})
# Every packaged file must also be on the list the activity agrees to serve.
allowed=set(re.findall(r'"/assets/community/([a-z.-]+)"',(java/'CommunityActivity.java').read_text()))
poses={f.relative_to(dest).as_posix() for f in dest.rglob('*') if f.is_file()}
assert allowed=={n for n in poses if '/' not in n}==set(fichiers),allowed
assert {n for n in poses if '/' in n}==set(images),poses
assert 'NativeQuranVoice' not in (java/'CommunityActivity.java').read_text()
assert 'addJavascriptInterface' not in (java/'CommunityActivity.java').read_text()
assert 'setDomain(ORIGIN)' in (java/'CommunityActivity.java').read_text()
print(f'PASS: Tawfeex isolé dans son activité, {len(fichiers)} fichiers et {len(images)} images et sons des comptes d’exemple, un seul serveur, aucun pont natif.')
