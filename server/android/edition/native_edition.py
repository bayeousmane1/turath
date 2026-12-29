"""Android-only, no JavaScript interface. Local links require a foreground user gesture."""
import os
from pathlib import Path

# « debug » sert à mettre au point. « essai » est la version donnée à ceux qui essaient l'application : une vraie version de diffusion (non débogable, code et
# ressources réduits), au même nom et à la même signature que les APK d'essai d'avant, pour s'installer par-dessus sans rien perdre. « release » fait le bundle.
# « acote » est la même que « essai » sous un autre nom, TURÂTH Essai : elle s'installe à côté de l'application en place, sans la remplacer ni toucher à ses données.
VARIANTES=""" buildTypes {
  debug { applicationIdSuffix '.atelier090'; versionNameSuffix '-preview' }
  release { minifyEnabled true; shrinkResources true; proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro' }
  essai { initWith release; applicationIdSuffix '.atelier090'; versionNameSuffix '-preview'; signingConfig signingConfigs.debug; matchingFallbacks = ['release'] }
  acote { initWith essai; applicationIdSuffix '.essai'; versionNameSuffix '-essai'; matchingFallbacks = ['release'] }
 }
"""
# Son nom sous l'icône, et ceux que montre la feuille de partage d'Android quand les deux sont installées. Le retour de Google et de Facebook
# reste à l'application en place : une seule doit y répondre, sans quoi Android demanderait laquelle ouvrir et la connexion se perdrait.
A_COTE="""<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
<application android:label="TURÂTH Essai" tools:replace="android:label">
<activity android:name=".StudioRecevoir" android:label="TURÂTH Essai · Studio" tools:replace="android:label"/>
<activity-alias android:name=".OeuvreRecevoir" android:targetActivity=".StudioRecevoir" android:label="TURÂTH Essai · Ajouter une œuvre" tools:replace="android:label"/>
<activity android:name=".CommunityActivity" android:exported="false" tools:replace="android:exported"><intent-filter tools:node="removeAll"/></activity>
</application>
</manifest>
"""
# De la bibliothèque d'écoute, l'application n'appelle que la partie Java : ses deux entrées pour le C et le C++ ne servent à rien ici.
# Trois familles de processeurs : les téléphones et tablettes (64 et 32 bits), puis les ordinateurs (émulateur, ChromeOS). La quatrième, x86 en 32 bits, ne sert plus qu'à de vieux émulateurs.
BIBLIOTHEQUES=""" packaging { jniLibs { excludes += ['**/libsherpa-onnx-c-api.so', '**/libsherpa-onnx-cxx-api.so'] } }
"""

# L'icône de l'application, en deux couches : Android lui donne alors la forme du téléphone (ronde, carrée aux coins ronds) au lieu de la poser
# telle quelle dans un cadre. Le dessin est celui d'icon-512.png, mesuré sur l'image : une étoile à huit branches (rayons 160 et 68), percée d'un rond
# de 24, dans un anneau de 175 à 180. Il est ramené dans la toile de 108 des icônes adaptatives, où l'anneau garde sa place d'origine : 70 % du
# rayon visible. La même couche sert d'icône à thème, sur les Android qui en proposent.
ICONE={
 'drawable/turath_icone_avant.xml':"""<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
<path android:fillColor="#D5B875" android:fillType="evenOdd" android:pathData="M54.00,31.60 L57.64,45.20 L69.84,38.16 L62.80,50.36 L76.40,54.00 L62.80,57.64 L69.84,69.84 L57.64,62.80 L54.00,76.40 L50.36,62.80 L38.16,69.84 L45.20,57.64 L31.60,54.00 L45.20,50.36 L38.16,38.16 L50.36,45.20 Z M50.64,54 a3.36,3.36 0 1,0 6.72,0 a3.36,3.36 0 1,0 -6.72,0 Z"/>
<path android:strokeColor="#D5B875" android:strokeWidth="0.7" android:pathData="M29.15,54 a24.85,24.85 0 1,0 49.70,0 a24.85,24.85 0 1,0 -49.70,0 Z"/>
</vector>
""",
 'values/turath_icone.xml':"""<resources><color name="turath_icone_fond">#143E33</color></resources>
""",
 'mipmap-anydpi-v26/ic_launcher.xml':"""<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
<background android:drawable="@color/turath_icone_fond"/>
<foreground android:drawable="@drawable/turath_icone_avant"/>
<monochrome android:drawable="@drawable/turath_icone_avant"/>
</adaptive-icon>
"""}

def icone(principal):
    for chemin,texte in ICONE.items():
        f=principal/'res'/chemin
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_text(texte,encoding='utf-8')
    manifeste=principal/'AndroidManifest.xml'
    s=manifeste.read_text(encoding='utf-8')
    assert s.count('android:icon="@drawable/turath_icon"')==1
    manifeste.write_text(s.replace('android:icon="@drawable/turath_icon"','android:icon="@mipmap/ic_launcher"'),encoding='utf-8')

def install(app):
    java=app/'src/main/java/org/turath/app'
    icone(app/'src/main')
    from .direct import meter
    meter(java)
    gradle=app/'build.gradle'
    s=gradle.read_text()
    assert s.count("applicationId 'org.turath.app'")==1
    assert "versionCode 90; versionName '0.9.0'" in s
    # Le Play Store refuse deux envois qui portent le même numéro : un lancement à la main de la compilation peut en donner un plus grand.
    numero=os.environ.get('TURATH_NUMERO','').strip()
    if numero:
        assert numero.isdigit() and 90<int(numero)<2100000000,numero
        s=s.replace("versionCode 90; versionName '0.9.0'",f"versionCode {int(numero)}; versionName '0.9.0'")
    s=s.replace('compileSdk 35','compileSdk 36').replace('targetSdk 35','targetSdk 36')
    assert s.count(" compileOptions {")==1 and 'buildTypes' not in s
    s=s.replace(" compileOptions {",VARIANTES+BIBLIOTHEQUES+" compileOptions {")
    assert s.count("versionName '0.9.0' }")==1 and 'abiFilters' not in s
    s=s.replace("versionName '0.9.0' }","versionName '0.9.0'; ndk { abiFilters 'arm64-v8a', 'armeabi-v7a', 'x86_64' } }")
    assert 'compileSdk 36' in s and 'targetSdk 36' in s
    gradle.write_text(s)
    (app/'src/acote').mkdir(parents=True,exist_ok=True)
    (app/'src/acote/AndroidManifest.xml').write_text(A_COTE,encoding='utf-8')
    (app/'proguard-rules.pro').write_text((Path(__file__).parent/'proguard-rules.pro').read_text(encoding='utf-8'),encoding='utf-8')

    activity=java/'MainActivity.java'
    source=activity.read_text()
    (java/'ReaderExport.java').write_text((Path(__file__).parent/'ReaderExport.java').read_text())
    # Un moteur web trop ancien : un panneau le dit avant d'ouvrir la page. La règle (MoteurRegles) s'essaie sans Android, dans poser.py.
    for nom in ('MoteurRegles.java','MoteurPanneau.java'):
        (java/nom).write_text((Path(__file__).parent/nom).read_text(encoding='utf-8'),encoding='utf-8')
    for before,after in [
        ('private WebView web;', 'private WebView web; private final ReaderExport libraryExport=new ReaderExport(this);'),
        ('quranVoice.install();','quranVoice.install();libraryExport.install(web);'),
        # Les grands caractères du téléphone grossissent les lettres de la page : on les suit jusqu'à une fois et demie, la plus grande taille où
        # chaque écran a été vérifié. Au-delà, « Affichage », dans les paramètres, agrandit tout l'écran.
        ('WebSettings s=web.getSettings();','WebSettings s=web.getSettings();s.setTextZoom(Math.min(150,s.getTextZoom()));'),
        ('super.onActivityResult(req,result,data);','super.onActivityResult(req,result,data);if(libraryExport.result(req,result,data))return;'),
        ('protected void onDestroy(){','protected void onDestroy(){libraryExport.close();'),
        ('protected void onResume(){super.onResume();','protected void onResume(){super.onResume();enVue=true;if(pageMorte){pageMorte=false;root.post(this::rouvrir);}'),
        ('protected void onPause(){','protected void onPause(){enVue=false;'),
        ('protected void onSaveInstanceState(Bundle b){web.saveState(b);','protected void onSaveInstanceState(Bundle b){if(!parAccueil)web.saveState(b);'),
        ('web.setWebViewClient(new WebViewClient(){','''web.setWebViewClient(new WebViewClient(){
            @Override public void onPageStarted(WebView v,String u,android.graphics.Bitmap icon){pageReady=false;}
            @Override public void onPageFinished(WebView v,String u){pageReady=true;String js=pageWaiting;pageWaiting="";if(!js.isEmpty())v.evaluateJavascript(js,null);}
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){return moteurArrete();}'''),
        ('    @Override protected void onActivityResult(','''    // The web engine stopped: short of memory, Android took it back, or it failed. The page alone starts again, where it was;
    // left unanswered, Android would close the whole app. In the background it waits for the person to come back, so as not to ask for memory again.
    // A second stop within half a minute reopens at the home page, and after a third one the app closes, as before.
    private static long arretLe=0;private static int arrets=0;
    private boolean enVue=false,pageMorte=false,parAccueil=false;
    private boolean moteurArrete(){
        long t=android.os.SystemClock.elapsedRealtime();
        arrets=arretLe>0&&t-arretLe<30000?arrets+1:1;arretLe=t;
        if(arrets>3)return false;
        parAccueil=arrets>1;pageReady=false;
        if(ecoute!=null)ecoute.close();if(qasaid!=null)qasaid.close(); // The sound was in the page: its notification leaves with it.
        if(enVue)root.post(this::rouvrir);else pageMorte=true;
        return true;
    }
    private void rouvrir(){if(!isFinishing()&&!isDestroyed())recreate();}
    // Wirds: after a tap in the reader, fetch the catalogue the administration publishes.
    // Read-only calls, to the site and to the server with its public key; nothing about the reader is sent.
    private volatile boolean wirdFetching=false;
    private void wirdCatalog(){
        if(wirdFetching)return;wirdFetching=true;
        new Thread(()->{
            final String recu=WirdCatalogue.recevoir(WIRD_COPIE,WIRD_URL,WIRD_KEY);
            final String run="window.turathWirdCatalog&&turathWirdCatalog("+(recu==null?"null":org.json.JSONObject.quote(recu))+")";
            runOnUiThread(()->{wirdFetching=false;if(web!=null)web.evaluateJavascript(run,null);});
        }).start();
    }
    // Android may have closed the app in the background: the page is then still loading again when a tap arrives. What it asks for waits for the page.
    private boolean pageReady=false;private String pageWaiting="";
    private void inPage(String js){if(web==null)return;if(pageReady)web.evaluateJavascript(js,null);else pageWaiting+=js+";";}
    // Tawfeex opens in the theme of the page: light on Ivoire, dark on Émeraude and Lapis.
    private void tawfeex(final String wird){
        web.evaluateJavascript("document.documentElement.dataset.theme==='ivory'",clair->{
            Intent i=new Intent(MainActivity.this,CommunityActivity.class).putExtra("nuit","false".equals(clair));
            startActivity(wird==null?i:i.putExtra("wird",wird));
        });
    }
    // Tawfeex hands back the merged wird progress after a sync the reader started.
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);String s=i.getStringExtra("wird");
        if(s!=null&&s.length()<900000)inPage("window.turathWirdReceive&&turathWirdReceive("+org.json.JSONObject.quote(s)+")");
        // A tapped notification (or the widget) opens its screen: a Kamil, a Dollu, the notebook at the moment it was set for, a date of the calendar, or the prayer times.
        String k=PrierePont.vise(i,CalendrierPont.vise(i,DouasPont.vise(i,DolluPont.vise(i,KamilBridge.vise(i)))));if(!k.isEmpty())inPage("location.hash="+org.json.JSONObject.quote(k));}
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
    # L'ouverture de la page attend le panneau du moteur web, s'il est montré : elle part alors du bouton « Continuer quand même ».
    ouvre='if(b==null||web.restoreState(b)==null)web.loadUrl('
    assert source.count(ouvre)==1
    debut=source.index(ouvre); fin=source.index(';\n',debut)+1
    source=source[:debut]+'final Runnable ouvrirPage=()->{'+source[debut:fin]+'};if(!MoteurPanneau.montrer(this,root,ouvrirPage))ouvrirPage.run();'+source[fin:]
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
                    if (url.equals(prefix+"wird-catalog")) { wirdCatalog(); return true; }
                    if (url.startsWith(prefix+"wird-sync?")) {
                        String snapshot=u.getQueryParameter("s");
                        if(snapshot!=null&&snapshot.length()<900000)tawfeex(snapshot);
                        return true;
                    }
                    if (url.equals(prefix+"circle") || url.equals(prefix+"pdf") || url.equals(prefix+"audio")) {
                        if(quranVoice!=null)quranVoice.stop();
                        if(url.equals(prefix+"circle"))tawfeex(null);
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
    # The catalogue endpoint and its public key come from the Tawfeex configuration; never a secret key. The copy is served by the site, at its public address.
    import re,json as _json
    conf=(Path(__file__).resolve().parents[1]/'community-config.mjs').read_text()
    assert 'sb_secret_' not in conf and 'service_role' not in conf
    cfg=_json.loads(re.search(r'Object\.freeze\((\{.*?\})\)',conf).group(1))
    assert re.fullmatch(r'https://[a-z0-9]+\.supabase\.co',cfg['url']) and cfg['key'].startswith('sb_publishable_')
    marker='private volatile boolean wirdFetching=false;'
    assert source.count(marker)==1
    site=_json.loads((Path(__file__).resolve().parents[2]/'site/site.json').read_text(encoding='utf-8'))['adresse']
    assert re.fullmatch(r'https://[a-z0-9.-]+/([a-z0-9-]+/)*',site)
    source=source.replace(marker,marker+'\n    private static final String WIRD_COPIE='+_json.dumps(site+'wirds/catalogue.json')+',WIRD_URL='+_json.dumps(cfg['url']+'/rest/v1/rpc/community_wirds')+',WIRD_KEY='+_json.dumps(cfg['key'])+';')
    (java/'WirdCatalogue.java').write_text((Path(__file__).resolve().parents[1]/'wird/WirdCatalogue.java').read_text(encoding='utf-8'),encoding='utf-8')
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
