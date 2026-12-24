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
replace(src/'AndroidManifest.xml','android:label="TURÂTH"','android:label="TURÂTH Cercle"')
replace(src/'AndroidManifest.xml','<activity android:name=".PdfActivity" android:exported="false"/>','<activity android:name=".PdfActivity" android:exported="false" android:configChanges="orientation|screenSize|keyboardHidden|uiMode"/>\n<activity android:name=".CommunityActivity" android:exported="true" android:launchMode="singleTask" android:configChanges="orientation|screenSize|keyboardHidden|uiMode"><intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="org.turath.cercle" android:host="auth"/></intent-filter></activity>')
shutil.copyfile(server/'android/CommunityActivity.java',java/'CommunityActivity.java')
from edition.native_edition import install
install(app)
dest=src/'assets/community';dest.mkdir(parents=True,exist_ok=True)
for n in ('index.html','community.css','community-api.mjs','community-ui.mjs','wird-file.mjs'):
    shutil.copyfile(server/'client'/n,dest/n)
shutil.copyfile(server/'android/community-config.mjs',dest/'community-config.mjs')
config=(dest/'community-config.mjs').read_text()
assert 'sb_publishable_' in config and 'sb_secret_' not in config and 'service_role' not in config
assert 'https://fsktclgccjayztlmorwy.supabase.co' in config
replace(dest/'index.html','connect-src https://*.supabase.co','connect-src https://fsktclgccjayztlmorwy.supabase.co')
ui=dest/'community-ui.mjs'
replace(ui,"import {createCommunityApi,mergeWird} from './community-api.mjs';","import {createCommunityApi,mergeWird} from './community-api.mjs';\nimport {config} from './community-config.mjs';")
replace(ui,"button('Changer de serveur',configure)","null")
s=ui.read_text();assert s.endswith('configure();\n')
s,n=re.subn(r'^function configure\(\).*\n','',s,flags=re.M)
assert n==1 and s.count('configure()')==1
ui.write_text(s[:-len('configure();\n')]+'api=createCommunityApi(config.url,config.key,{onSession:keepSession});start();\n')
# Every packaged file must also be on the list the activity agrees to serve.
allowed=set(re.findall(r'"/assets/community/([a-z.-]+)"',(java/'CommunityActivity.java').read_text()))
assert allowed=={f.name for f in dest.iterdir()},allowed
assert 'NativeQuranVoice' not in (java/'CommunityActivity.java').read_text()
assert 'addJavascriptInterface' not in (java/'CommunityActivity.java').read_text()
assert 'setDomain(ORIGIN)' in (java/'CommunityActivity.java').read_text()
print('PASS: isolated community activity, fixed endpoint, no native bridge, separate applicationId.')
