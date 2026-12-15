"""Integrate a dedicated community WebView into the 0.4.5 source after Android generation."""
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
replace(app/'build.gradle',"applicationId 'org.turath.app'","applicationId 'org.turath.app.communitypreview'")
replace(app/'build.gradle',"versionCode 46; versionName '0.4.6'","versionCode 46; versionName '0.4.6-community-preview'")
replace(src/'AndroidManifest.xml','android:label="TURÂTH"','android:label="TURÂTH Cercle (test)"')
replace(src/'AndroidManifest.xml','<activity android:name=".PdfActivity" android:exported="false"/>','<activity android:name=".PdfActivity" android:exported="false"/>\n<activity android:name=".CommunityActivity" android:exported="false" android:configChanges="orientation|screenSize|keyboardHidden|uiMode"/>')
replace(java/'MainActivity.java','web=new WebView(this);base.addView(web,new LinearLayout.LayoutParams(-1,0,1));','Button community=new Button(this);community.setText("Cercle des savants");community.setContentDescription("Ouvrir le Cercle des savants en ligne");tools.addView(community,new LinearLayout.LayoutParams(0,-2,1));community.setOnClickListener(v->{if(quranVoice!=null)quranVoice.stop();startActivity(new Intent(this,CommunityActivity.class));});\n        web=new WebView(this);base.addView(web,new LinearLayout.LayoutParams(-1,0,1));')
shutil.copyfile(server/'android/CommunityActivity.java',java/'CommunityActivity.java')
dest=src/'assets/community';dest.mkdir(parents=True,exist_ok=True)
for n in ('index.html','community.css','community-api.mjs','community-ui.mjs'):
    shutil.copyfile(server/'client'/n,dest/n)
shutil.copyfile(server/'android/community-config.mjs',dest/'community-config.mjs')
config=(dest/'community-config.mjs').read_text()
assert 'sb_publishable_' in config and 'sb_secret_' not in config and 'service_role' not in config
assert 'https://fsktclgccjayztlmorwy.supabase.co' in config
replace(dest/'index.html','connect-src https://*.supabase.co','connect-src https://fsktclgccjayztlmorwy.supabase.co')
ui=dest/'community-ui.mjs'
replace(ui,"import {createCommunityApi} from './community-api.mjs';","import {createCommunityApi} from './community-api.mjs';\nimport {config} from './community-config.mjs';")
replace(ui,"button('Changer de serveur',configure)","p('Serveur TURÂTH configuré.','muted')")
s=ui.read_text();assert s.endswith('configure();\n')
ui.write_text(s[:-len('configure();\n')]+'api=createCommunityApi(config.url,config.key);login();\n')
assert 'NativeQuranVoice' not in (java/'CommunityActivity.java').read_text()
assert 'addJavascriptInterface' not in (java/'CommunityActivity.java').read_text()
assert 'setDomain(ORIGIN)' in (java/'CommunityActivity.java').read_text()
print('PASS: isolated community activity, fixed endpoint, no native bridge, separate applicationId.')
