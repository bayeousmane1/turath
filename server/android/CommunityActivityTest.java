package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Looper;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import java.time.Duration;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSystemClock;
import org.robolectric.shadows.ShadowToast;
import org.robolectric.util.ReflectionHelpers;

/** L'écran Android de Tawfeex, sur un vrai Android 15 : le retour, le partage, le micro, les photos, les liens reçus, et tout ce qu'il refuse. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class CommunityActivityTest {
    private static final String ICI="https://community.turath.invalid",API="https://fsktclgccjayztlmorwy.supabase.co";
    private ActivityController<CommunityActivity> c;private CommunityActivity a;private WebView w;

    private void ouvrir(Intent i){
        c=Robolectric.buildActivity(CommunityActivity.class,i).setup();a=c.get();w=trouver(a.getWindow().getDecorView(),WebView.class);
    }
    private static <T> T trouver(View v,Class<T> quoi){
        if(quoi.isInstance(v)&&(quoi!=Button.class||v.getClass()==Button.class))return quoi.cast(v);
        if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++){T t=trouver(((ViewGroup)v).getChildAt(i),quoi);if(t!=null)return t;}
        return null;
    }
    private String dernier(){return shadowOf(w).getLastEvaluatedJavascript();}
    private void repondre(String r){ValueCallback<String> cb=shadowOf(w).getLastEvaluatedJavascriptCallback();cb.onReceiveValue(r);}
    /** La page finit de se charger, et dit si elle sait revenir en arrière. */
    private void charger(boolean vivante){shadowOf(w).getWebViewClient().onPageFinished(w,ICI+"/assets/community/index.html");if("!!window.turathBack".equals(dernier()))repondre(String.valueOf(vivante));}
    private static WebResourceRequest demande(String url,boolean geste,boolean cadre){
        return new WebResourceRequest(){
            public Uri getUrl(){return Uri.parse(url);}public boolean isForMainFrame(){return cadre;}public boolean isRedirect(){return false;}
            public boolean hasGesture(){return geste;}public String getMethod(){return "GET";}public Map<String,String> getRequestHeaders(){return Collections.emptyMap();}
        };
    }
    private boolean aller(String url,boolean geste){return shadowOf(w).getWebViewClient().shouldOverrideUrlLoading(w,demande(url,geste,true));}
    private Intent lance(){return shadowOf(a).getNextStartedActivity();}

    @Test public void leRetourDuTelephoneFermeUnEtageALaFois(){
        // Avant que la page réponde, retour sort tout de suite.
        ouvrir(null);assertEquals(ICI+"/assets/community/index.html",shadowOf(w).getLastLoadedUrl());
        a.onBackPressed();assertTrue(a.isFinishing());
        // La page ferme une feuille ou une page : on reste. Quand il n'y a plus rien derrière, on sort.
        ouvrir(null);charger(true);
        a.onBackPressed();assertEquals("window.turathBack?turathBack():''",dernier());assertFalse(a.isFinishing());repondre("\"1\"");
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));assertFalse("la page a répondu : on reste",a.isFinishing());
        a.onBackPressed();repondre("\"\"");assertTrue(a.isFinishing());
        // Une page figée ne retient personne.
        ouvrir(null);charger(true);a.onBackPressed();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(1400));assertFalse(a.isFinishing());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(200));assertTrue(a.isFinishing());
    }

    @Test public void laSortieDeSecoursNApparaitQueSiLaPageResteMuette(){
        ouvrir(null);Button sortie=trouver(a.getWindow().getDecorView(),Button.class);
        assertEquals(View.GONE,sortie.getVisibility());charger(true);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6));assertEquals(View.GONE,sortie.getVisibility());
        ouvrir(null);sortie=trouver(a.getWindow().getDecorView(),Button.class);charger(false);assertEquals(View.VISIBLE,sortie.getVisibility());
        ouvrir(null);sortie=trouver(a.getWindow().getDecorView(),Button.class);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));assertEquals(View.VISIBLE,sortie.getVisibility());
        sortie.performClick();assertTrue(a.isFinishing());
    }

    @Test public void revenirATurathOuvreLApplicationSiTawfeexEstSeul(){
        ouvrir(null);charger(true);shadowOf(a).setIsTaskRoot(false);
        assertTrue(aller(ICI+"/actions/bibliotheque",false));assertFalse("sans geste, rien",a.isFinishing());
        assertTrue(aller(ICI+"/actions/bibliotheque",true));assertTrue(a.isFinishing());assertNull(lance());
        ouvrir(null);charger(true);shadowOf(a).setIsTaskRoot(true);
        assertTrue(aller(ICI+"/actions/bibliotheque",true));assertTrue(a.isFinishing());assertEquals(MainActivity.class.getName(),lance().getComponent().getClassName());
    }

    @Test public void partagerOuvreLeChoixDAndroidApresUnGeste(){
        ouvrir(null);charger(true);String texte="Où trouver ce recueil ?\n\nUne question de Khady sur Tawfeex.\nhttps://bayeousmane1.github.io/turath/t/?jJmjpU1MSnmYx-uAqCWnZg",url=ICI+"/actions/partager?t="+Uri.encode(texte);
        assertTrue(aller(url,false));assertNull(lance());
        assertTrue(aller(url,true));Intent i=lance();assertEquals(Intent.ACTION_CHOOSER,i.getAction());
        Intent dedans=i.getParcelableExtra(Intent.EXTRA_INTENT);assertEquals(Intent.ACTION_SEND,dedans.getAction());assertEquals("text/plain",dedans.getType());assertEquals(texte,dedans.getStringExtra(Intent.EXTRA_TEXT));
        for(String non:new String[]{ICI+"/actions/partager",ICI+"/actions/partager?t=",ICI+"/actions/partager?t="+"a".repeat(4001),"https://ailleurs.example/actions/partager?t=a",ICI+"/actions/inconnue?t=a"}){
            assertTrue(non.length()<200?non:"trop long",aller(non,true));assertNull(lance());assertFalse(a.isFinishing());}
    }

    @Test public void unLienRecuOuvreLaPublicationEtRienDAutre(){
        Intent vue=new Intent(Intent.ACTION_VIEW,Uri.parse("org.turath.cercle://publication?p=jJmjpU1MSnmYx-uAqCWnZg"));
        ouvrir(vue);shadowOf(w).getWebViewClient().onPageFinished(w,ICI+"/assets/community/index.html");
        assertEquals("window.turathOuvre&&turathOuvre(\"jJmjpU1MSnmYx-uAqCWnZg\")",dernier());
        // L'écran déjà ouvert reçoit le lien suivant sans recharger la page.
        c.newIntent(new Intent(Intent.ACTION_VIEW,Uri.parse("org.turath.cercle://publication?p=AAAApU1MSnmYx-uAqCWnZg")));
        assertEquals("window.turathOuvre&&turathOuvre(\"AAAApU1MSnmYx-uAqCWnZg\")",dernier());
        for(String non:new String[]{"org.turath.cercle://publication","org.turath.cercle://publication?p=court","org.turath.cercle://publication?p=%22);alert(1)//","org.turath.cercle://ailleurs?p=jJmjpU1MSnmYx-uAqCWnZg","autre://publication?p=jJmjpU1MSnmYx-uAqCWnZg","org.turath.cercle:publication"}){
            c.newIntent(new Intent(Intent.ACTION_VIEW,Uri.parse(non)));assertEquals(non,"window.turathOuvre&&turathOuvre(\"AAAApU1MSnmYx-uAqCWnZg\")",dernier());}
        // Le retour d'une connexion suit toujours son chemin.
        c.newIntent(new Intent(Intent.ACTION_VIEW,Uri.parse("org.turath.cercle://auth?code=abc-123")));assertEquals("window.turathOAuth&&turathOAuth(\"code=abc-123\")",dernier());
    }

    private static final class Micro extends PermissionRequest {
        final String origine;final String[] voulu;String[] donne;boolean refuse;
        Micro(String origine,String... voulu){this.origine=origine;this.voulu=voulu;}
        @Override public Uri getOrigin(){return Uri.parse(origine);}@Override public String[] getResources(){return voulu;}
        @Override public void grant(String[] r){donne=r;}@Override public void deny(){refuse=true;}
    }
    /** La réponse de la personne à la demande d'Android, qui n'en pose qu'une à la fois. */
    private void accord(boolean oui){
        if(oui)shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(Manifest.permission.RECORD_AUDIO);else shadowOf(RuntimeEnvironment.getApplication()).denyPermissions(Manifest.permission.RECORD_AUDIO);
        ReflectionHelpers.setField(Activity.class,a,"mHasCurrentPermissionsRequest",false);
        a.onRequestPermissionsResult(703,new String[]{Manifest.permission.RECORD_AUDIO},new int[]{oui?0:-1});
    }
    @Test public void leMicroSOuvrePourLaVoixApresAccordEtJamaisLaCamera(){
        ouvrir(null);charger(true);WebChromeClient k=shadowOf(w).getWebChromeClient();String son=PermissionRequest.RESOURCE_AUDIO_CAPTURE;
        // Pas encore d'accord : Android le demande, une fois à la fois.
        Micro m=new Micro(ICI+"/",son),autre=new Micro(ICI+"/",son);k.onPermissionRequest(m);k.onPermissionRequest(autre);
        assertNull(m.donne);assertFalse(m.refuse);assertTrue(autre.refuse);assertArrayEquals(new String[]{Manifest.permission.RECORD_AUDIO},shadowOf(a).getLastRequestedPermission().requestedPermissions);
        accord(false);assertTrue(m.refuse);assertNull(m.donne);
        m=new Micro(ICI+"/",son);k.onPermissionRequest(m);accord(true);assertArrayEquals(new String[]{son},m.donne);assertFalse(m.refuse);
        // Accord déjà donné : tout de suite, et le son seul.
        m=new Micro(ICI+"/",son);k.onPermissionRequest(m);assertArrayEquals(new String[]{son},m.donne);
        for(Micro non:new Micro[]{new Micro(ICI+"/",PermissionRequest.RESOURCE_VIDEO_CAPTURE),new Micro(ICI+"/",son,PermissionRequest.RESOURCE_VIDEO_CAPTURE),new Micro("https://ailleurs.example/",son),new Micro("http://community.turath.invalid/",son)}){
            k.onPermissionRequest(non);assertTrue(non.origine,non.refuse);assertNull(non.donne);}
        // Une demande que la page retire ne laisse rien derrière elle.
        shadowOf(RuntimeEnvironment.getApplication()).denyPermissions(Manifest.permission.RECORD_AUDIO);
        m=new Micro(ICI+"/",son);k.onPermissionRequest(m);k.onPermissionRequestCanceled(m);accord(true);assertNull(m.donne);assertFalse(m.refuse);
        // Quitter l'écran pendant la demande referme le micro.
        shadowOf(RuntimeEnvironment.getApplication()).denyPermissions(Manifest.permission.RECORD_AUDIO);
        m=new Micro(ICI+"/",son);k.onPermissionRequest(m);c.pause().stop().destroy();assertTrue(m.refuse);
    }

    /** Les fichiers d'une autre application : leur type est dans leur adresse. */
    public static final class Photos extends ContentProvider {
        @Override public boolean onCreate(){return true;}
        @Override public String getType(Uri u){return u.getPathSegments().get(0)+"/"+u.getPathSegments().get(1);}
        @Override public Cursor query(Uri u,String[] p,String s,String[] v,String o){return null;}
        @Override public Uri insert(Uri u,ContentValues v){return null;}
        @Override public int delete(Uri u,String s,String[] v){return 0;}
        @Override public int update(Uri u,ContentValues v,String s,String[] x){return 0;}
    }
    private Uri[] recu;private boolean rendu;
    private Intent demander(boolean plusieurs,String... types){
        recu=null;rendu=false;
        assertTrue(shadowOf(w).getWebChromeClient().onShowFileChooser(w,x->{recu=x;rendu=true;},new WebChromeClient.FileChooserParams(){
            @Override public int getMode(){return plusieurs?MODE_OPEN_MULTIPLE:MODE_OPEN;}@Override public String[] getAcceptTypes(){return types;}
            @Override public boolean isCaptureEnabled(){return false;}@Override public CharSequence getTitle(){return null;}@Override public String getFilenameHint(){return null;}@Override public Intent createIntent(){return null;}}));
        return shadowOf(a).getNextStartedActivityForResult().intent;
    }
    private void choisir(String... types){
        Intent i=new Intent();ClipData l=null;
        for(int n=0;n<types.length;n++){ClipData.Item x=new ClipData.Item(Uri.parse("content://essai.photos/"+types[n]+"/"+n));if(l==null)l=new ClipData("",new String[]{"*/*"},x);else l.addItem(x);}
        i.setClipData(l);a.onActivityResult(702,Activity.RESULT_OK,i);
    }
    @Test public void lesPhotosViennentDuChoixDuTelephone(){
        Robolectric.setupContentProvider(Photos.class,"essai.photos");ouvrir(null);charger(true);
        String[] images={"image/jpeg","image/png","image/webp"},tout={"image/jpeg","image/png","image/webp","video/mp4","video/webm"};
        Intent i=demander(true,images);assertEquals(MediaStore.ACTION_PICK_IMAGES,i.getAction());assertEquals("image/*",i.getType());assertEquals(6,i.getIntExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,0));
        choisir("image/jpeg","image/webp");assertEquals(2,recu.length);assertEquals("content://essai.photos/image/jpeg/0",recu[0].toString());
        i=demander(true,tout);assertNull("photos et films",i.getType());choisir("image/jpeg","image/jpeg","image/jpeg","image/jpeg","image/jpeg","image/jpeg","image/jpeg","image/jpeg");assertEquals("six au plus",6,recu.length);
        i=demander(false,images);assertFalse(i.hasExtra(MediaStore.EXTRA_PICK_IMAGES_MAX));choisir("video/mp4");assertEquals(1,recu.length);
        // Ce que la page ne saurait pas lire est refusé avec une phrase, et elle peut redemander.
        demander(true,images);choisir("image/heic");assertTrue(rendu);assertNull(recu);assertTrue(ShadowToast.getTextOfLatestToast().startsWith("Ce format n’est pas lu ici"));
        demander(true,images);a.onActivityResult(702,Activity.RESULT_CANCELED,null);assertTrue(rendu);assertNull(recu);
        // Un fichier de wird vient des documents.
        i=demander(false,".txt",".tsv",".json","text/plain","application/json");assertEquals(Intent.ACTION_OPEN_DOCUMENT,i.getAction());choisir("text/plain");assertEquals(1,recu.length);
        demander(false,"text/plain");choisir("image/jpeg");assertNull(recu);assertTrue(ShadowToast.getTextOfLatestToast().startsWith("Ce fichier n’est pas un texte"));
    }
    @Test public void avantAndroidTreizeLesPhotosViennentDeLaGalerie(){
        Robolectric.setupContentProvider(Photos.class,"essai.photos");ouvrir(null);charger(true);
        int vrai=Build.VERSION.SDK_INT;ReflectionHelpers.setStaticField(Build.VERSION.class,"SDK_INT",32);
        try{
            Intent i=demander(true,"image/jpeg","image/png","image/webp");assertEquals(Intent.ACTION_GET_CONTENT,i.getAction());assertEquals("image/*",i.getType());assertTrue(i.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE,false));
            choisir("image/png");assertEquals(1,recu.length);
        }finally{ReflectionHelpers.setStaticField(Build.VERSION.class,"SDK_INT",vrai);}
    }

    private boolean sombre(){android.util.TypedValue v=new android.util.TypedValue();a.getTheme().resolveAttribute(android.R.attr.isLightTheme,v,true);return v.data==0;}
    @Test public void tawfeexPrendLeThemeDeTurathOuCeluiDuTelephone(){
        ouvrir(new Intent().putExtra("nuit",true));assertTrue(sombre());
        ouvrir(new Intent().putExtra("nuit",false));assertFalse(sombre());
        ouvrir(null);assertFalse("un lien, téléphone en clair",sombre());
        RuntimeEnvironment.setQualifiers("+night");ouvrir(null);assertTrue("un lien, téléphone en sombre",sombre());
        ouvrir(new Intent().putExtra("nuit",false));assertFalse("TURÂTH choisit avant le téléphone",sombre());
    }

    /** Android arrête le moteur qui dessine la page ; l'écran qui est là ensuite. */
    private void arreterLeMoteur(){assertTrue("l'application resterait ouverte",shadowOf(w).getWebViewClient().onRenderProcessGone(w,null));shadowOf(Looper.getMainLooper()).idle();}
    private boolean rouvert(){CommunityActivity avant=a;a=c.get();w=trouver(a.getWindow().getDecorView(),WebView.class);return a!=avant;}
    @Test public void leMoteurArreteParAndroidRouvreTawfeexSeul(){
        ShadowSystemClock.advanceBy(Duration.ofMinutes(2));
        ouvrir(new Intent(Intent.ACTION_VIEW,Uri.parse("org.turath.cercle://auth?code=abc-123")).putExtra("nuit",true));charger(true);
        assertEquals("window.turathOAuth&&turathOAuth(\"code=abc-123\")",dernier());
        // À l'écran : la page se rouvre tout de suite, dans son thème, et ne reçoit pas une seconde fois ce que le lien apportait.
        WebView morte=w;arreterLeMoteur();assertTrue(rouvert());assertTrue(sombre());
        assertTrue("la page arrêtée est rendue tout de suite",shadowOf(morte).wasDestroyCalled());assertEquals("et ne reçoit plus rien",ICI+"/assets/community/index.html",shadowOf(morte).getLastLoadedUrl());
        assertEquals(ICI+"/assets/community/index.html",shadowOf(w).getLastLoadedUrl());charger(true);assertEquals("!!window.turathBack",dernier());
        // Pendant que l'on est ailleurs : elle attend le retour.
        ShadowSystemClock.advanceBy(Duration.ofSeconds(31));c.pause().stop();
        arreterLeMoteur();assertFalse("rien ne se charge derrière une autre application",rouvert());assertFalse(a.isFinishing());
        c.restart().start().resume();shadowOf(Looper.getMainLooper()).idle();assertTrue(rouvert());assertFalse(a.isFinishing());
        // Deux arrêts de suite : on retrouve TURÂTH, au lieu de tourner en rond.
        arreterLeMoteur();assertTrue(a.isFinishing());
    }

    @Test public void laPageNeParleQuASonServeur(){
        for(String oui:new String[]{"/rest/v1/rpc/tawfeex","/auth/v1/token?grant_type=password","/storage/v1/object/public/tawfeex/a/b.webp","/storage/v1/object/tawfeex/a/b.webm"})assertTrue(oui,CommunityActivity.apiRequest(Uri.parse(API+oui),"GET",false));
        for(String non:new String[]{"/storage/v1/bucket","/functions/v1/x","/storage/v1/object/../bucket","/storage/v1/object/%2e%2e/bucket","/"})assertFalse(non,CommunityActivity.apiRequest(Uri.parse(API+non),"GET",false));
        assertFalse(CommunityActivity.apiRequest(Uri.parse(API+"/rest/v1/rpc/tawfeex"),"GET",true));assertFalse(CommunityActivity.apiRequest(Uri.parse("https://ailleurs.example/rest/v1/x"),"GET",false));
        assertTrue(CommunityActivity.localAsset(Uri.parse(ICI+"/assets/community/tawfeex-ecrans.mjs")));assertFalse(CommunityActivity.localAsset(Uri.parse(ICI+"/assets/www/index.html")));
        for(String oui:new String[]{"bazin.webp","tapis-priere.webp","mer.m4a","magnetophone.mp4"})assertTrue(oui,CommunityActivity.localAsset(Uri.parse(ICI+"/assets/community/exemples/"+oui)));
        for(String non:new String[]{"","x.html","x.mjs","a/b.webp","../index.html","%2e%2e/index.html","X.webp","x.webp?a=1","x.webp/"})assertFalse(non,CommunityActivity.localAsset(Uri.parse(ICI+"/assets/community/exemples/"+non)));
        ouvrir(null);assertEquals("les photos déjà vues ne se rechargent pas",WebSettings.LOAD_DEFAULT,w.getSettings().getCacheMode());
        assertEquals(Arrays.asList(false,false),Arrays.asList(w.getSettings().getAllowFileAccess(),w.getSettings().getAllowContentAccess()));
    }
}
