"""Android-only, no JavaScript interface. Local links require a foreground user gesture."""
from pathlib import Path

def install(app):
    java=app/'src/main/java/org/turath/app'
    from .direct import meter
    meter(java)
    gradle=app/'build.gradle'
    s=gradle.read_text()
    assert s.count("applicationId 'org.turath.app'")==1
    assert "versionCode 90; versionName '0.9.0'" in s
    s=s.replace('compileSdk 35','compileSdk 36').replace('targetSdk 35','targetSdk 36')
    s=s.replace(" compileOptions {"," buildTypes { debug { applicationIdSuffix '.atelier090'; versionNameSuffix '-preview' } }\n compileOptions {")
    assert s.count("applicationIdSuffix '.atelier090'")==1
    assert 'compileSdk 36' in s and 'targetSdk 36' in s
    gradle.write_text(s)

    activity=java/'MainActivity.java'
    source=activity.read_text()
    (java/'ReaderExport.java').write_text((Path(__file__).parent/'ReaderExport.java').read_text())
    for before,after in [
        ('private WebView web;', 'private WebView web; private final ReaderExport libraryExport=new ReaderExport(this);'),
        ('quranVoice.install();','quranVoice.install();libraryExport.install(web);'),
        ('super.onActivityResult(req,result,data);','super.onActivityResult(req,result,data);if(libraryExport.result(req,result,data))return;'),
        ('protected void onDestroy(){','protected void onDestroy(){libraryExport.close();'),
        ('    @Override protected void onActivityResult(','''    // The Cercle hands back the merged wird progress after a sync the reader started.
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);String s=i.getStringExtra("wird");
        if(s!=null&&s.length()<900000&&web!=null)web.evaluateJavascript("window.turathWirdReceive&&turathWirdReceive("+org.json.JSONObject.quote(s)+")",null);}
    // Wirds: the reader may count with the volume keys. The page answers whether it counted;
    // otherwise the key keeps its usual role. Only on the local wird space.
    @Override public boolean dispatchKeyEvent(android.view.KeyEvent e){
        int k=e.getKeyCode();
        if((k==android.view.KeyEvent.KEYCODE_VOLUME_UP||k==android.view.KeyEvent.KEYCODE_VOLUME_DOWN)&&web!=null&&web.getUrl()!=null){
            Uri page=Uri.parse(web.getUrl());String f=page.getFragment();
            if(local(page)&&f!=null&&(f.equals("wirds")||f.startsWith("wirds/"))){
                if(e.getAction()==android.view.KeyEvent.ACTION_DOWN){
                    final int dir=k==android.view.KeyEvent.KEYCODE_VOLUME_UP?android.media.AudioManager.ADJUST_RAISE:android.media.AudioManager.ADJUST_LOWER;
                    web.evaluateJavascript("window.turathVolumeKey?turathVolumeKey("+(e.getRepeatCount()>0)+"):false",r->{
                        if(!"true".equals(r)){android.media.AudioManager a=(android.media.AudioManager)getSystemService(AUDIO_SERVICE);
                            if(a!=null)a.adjustSuggestedStreamVolume(dir,android.media.AudioManager.USE_DEFAULT_STREAM_TYPE,android.media.AudioManager.FLAG_SHOW_UI);}
                    });
                }
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }
    @Override protected void onActivityResult(''')
    ]:
        assert source.count(before)==1,before
        source=source.replace(before,after)
    start=source.index('Button pdf=new Button(this);')
    end=source.index('web=new WebView(this);',start)
    source=source[:start]+source[end:]
    marker='if(local(u))return false;'
    assert source.count(marker)==1
    source=source.replace(marker,marker+"""
                if (r.isForMainFrame() && r.hasGesture() && "GET".equals(r.getMethod())
                        && v.getUrl()!=null && local(Uri.parse(v.getUrl()))) {
                    final String prefix="https://"+ORIGIN+"/actions/";
                    final String url=u.toString();
                    if (url.startsWith(prefix+"wird-sync?")) {
                        String snapshot=u.getQueryParameter("s");
                        if(snapshot!=null&&snapshot.length()<900000)startActivity(new Intent(MainActivity.this,CommunityActivity.class).putExtra("wird",snapshot));
                        return true;
                    }
                    if (url.equals(prefix+"circle") || url.equals(prefix+"pdf") || url.equals(prefix+"audio")) {
                        if(quranVoice!=null)quranVoice.stop();
                        if(url.equals(prefix+"circle"))startActivity(new Intent(MainActivity.this,CommunityActivity.class));
                        else if(url.equals(prefix+"pdf"))startActivity(new Intent(MainActivity.this,PdfActivity.class));
                        else {
                            Intent choose=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                            choose.setType("audio/*");
                            choose.addCategory(Intent.CATEGORY_OPENABLE);
                            try{startActivityForResult(choose,AUDIO);}
                            catch(android.content.ActivityNotFoundException ex){
                                Toast.makeText(MainActivity.this,"Sélecteur audio indisponible",Toast.LENGTH_SHORT).show();
                            }
                        }
                        return true;
                    }
                }
                if(ORIGIN.equals(u.getHost()))return true;
                """)
    # Keep permission dialogs separate from Android's document picker.
    source=source.replace('if(req==AUDIO&&result==RESULT_OK&&data!=null&&data.getData()!=null){',
        '''if(req==AUDIO&&result==RESULT_OK&&data!=null&&data.getData()!=null){
        if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},32);
        ''')
    activity.write_text(source)
    pdf=java/'PdfActivity.java'
    pdf_source=pdf.read_text()
    i=pdf_source.index('    @Override public void onCreate(Bundle b)')
    j=pdf_source.index('    @Override protected void onActivityResult')
    pdf_source=pdf_source[:i]+(Path(__file__).parent/'PdfReader.java.inc').read_text()+pdf_source[j:]
    pdf_source=pdf_source.replace('count=0;current=0;zoom=1;rotation=0;', 'count=0;current=0;zoom=1;rotation=0;syncControls();image.setImageDrawable(null);if(currentBitmap!=null){currentBitmap.recycle();currentBitmap=null;}')
    pdf_source=pdf_source.replace('count=pages;render();','count=pages;syncControls();if(count>0)render();else label.setText("Ce document ne contient aucune page.");')
    pdf_source=pdf_source.replace('if(count==0||dead)return;int gen=', 'if(count==0||dead)return;syncControls();int gen=')
    pdf_source=pdf_source.replace('screen*z/page.getWidth()', 'screen*z/(rot%180==0?page.getWidth():page.getHeight())')
    pdf.write_text(pdf_source)
    (java/'ReaderInsets.java').write_text("""package org.turath.app;
import android.view.View;
import android.view.WindowInsets;

final class ReaderInsets {
    static void apply(View root) {
        if (android.os.Build.VERSION.SDK_INT < 30) return;
        root.setOnApplyWindowInsetsListener((view,insets)->{
            android.graphics.Insets bars=insets.getInsets(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return WindowInsets.CONSUMED;
        });
        root.requestApplyInsets();
    }
}
""")
    for name in ['MainActivity.java','PdfActivity.java','CommunityActivity.java']:
        file=java/name
        text=file.read_text()
        assert text.count('setContentView(root);')==1
        file.write_text(text.replace('setContentView(root);',
            '''root.setBackgroundColor(0xff0a352f);
        setContentView(root);
        ReaderInsets.apply(root);''' if name!='PdfActivity.java' else 'setContentView(root);ReaderInsets.apply(root);'))
    assert 'Button pdf=' not in activity.read_text()
    print('PASS: gesture-only native actions, separate package and API 36.')
