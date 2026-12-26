package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlertDialog;
import org.robolectric.shadows.ShadowToast;

/** Ce que chaque écran peut enregistrer, et une œuvre envoyée jusqu'au fichier choisi. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class ReaderExportTest {
    private static final String ICI="https://appassets.androidplatform.net";
    private static final String OEUVRE="{\"schema\":\"turath-oeuvre-1\",\"vers\":[[\"Le vent\",\"se lève\"]]}";
    private static final String INCONNU="Cet écran ne sait pas encore enregistrer ce fichier.",REFUS="Impossible de préparer ce fichier.";
    private final List<String> recus=new ArrayList<>();
    private MainActivity app;
    private WebView web;
    private ReaderExport export;

    @Before public void preparer(){
        app=Robolectric.buildActivity(MainActivity.class).setup().windowFocusChanged(true).get();
        web=new WebView(app);export=new ReaderExport(app);export.install(web);
    }
    @After public void ranger(){export.close();}

    private void attendre(BooleanSupplier fait) throws Exception{
        for(int i=0;i<500&&!fait.getAsBoolean();i++){Thread.sleep(10);shadowOf(Looper.getMainLooper()).idle();}
        assertTrue("rien ne s'est passé",fait.getAsBoolean());
    }
    /** La page demande à enregistrer. Rend la question posée, ou null si l'application a refusé. */
    private AlertDialog demander(String ecran,String json) throws Exception{
        ShadowAlertDialog.reset();ShadowToast.reset();
        web.loadUrl(ICI+"/assets/www/index.html#"+ecran);
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(json),Uri.parse(ICI),true,new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}});
        attendre(()->ShadowAlertDialog.getLatestAlertDialog()!=null||ShadowToast.getLatestToast()!=null);
        return ShadowAlertDialog.getLatestAlertDialog();
    }
    private void refuser(String phrase,String ecran,String json) throws Exception{
        assertNull(ecran+" "+json,demander(ecran,json));
        assertEquals(ecran+" "+json,phrase,ShadowToast.getTextOfLatestToast());
    }

    @Test public void uneOeuvreSEcritOuLOnVeut() throws Exception{
        AlertDialog d=demander("oeuvres/le-jardin/caler",OEUVRE);
        assertNotNull(d);
        assertEquals("Envoyer cette œuvre ?",shadowOf(d).getTitle().toString());
        assertTrue(shadowOf(d).getMessage().toString().contains("sans tes notes ni les sons"));
        assertEquals(OEUVRE,ecrire(d,"TURATH-oeuvre.json","application/json"));
    }
    /** On accepte, on choisit l'endroit, et le fichier s'écrit : rend ce qu'il contient. */
    private String ecrire(AlertDialog d,String nom,String type) throws Exception{
        recus.clear();
        d.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
        shadowOf(Looper.getMainLooper()).idle();
        Intent i=shadowOf(app).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT,i.getAction());
        assertEquals(nom,i.getStringExtra(Intent.EXTRA_TITLE));
        assertEquals(type,i.getType());
        Uri ou=Uri.parse("content://essai/"+nom);
        ByteArrayOutputStream ecrit=new ByteArrayOutputStream();
        shadowOf(app.getContentResolver()).registerOutputStream(ou,ecrit);
        assertTrue(export.result(37,Activity.RESULT_OK,new Intent().setData(ou)));
        attendre(()->!recus.isEmpty());
        assertEquals("enregistre",recus.get(0));
        return ecrit.toString("UTF-8");
    }
    private static String fiche(String nom,String texte) throws Exception{
        return new JSONObject().put("schema","turath-fiche-1").put("nom",nom).put("texte",texte).toString();
    }
    @Test public void saFicheSEcritEnTexte() throws Exception{
        String texte="Titre : Le jardin\nSource du texte : Jeu d’essai\n\n1\nالْوَلَدُ يَفْتَحُ الْبَابَ * يَكْتُبُ الدَّرْسَ\n";
        AlertDialog d=demander("oeuvres/le-jardin",fiche("TURATH-le-jardin.txt",texte));
        assertNotNull(d);
        assertEquals("Envoyer sa fiche ?",shadowOf(d).getTitle().toString());
        assertEquals(texte,ecrire(d,"TURATH-le-jardin.txt","text/plain"));
        // L'œuvre elle-même s'envoie encore après, sous son nom à elle.
        assertEquals(OEUVRE,ecrire(demander("oeuvres/le-jardin",OEUVRE),"TURATH-oeuvre.json","application/json"));
        for(String nom:new String[]{"../le-jardin.txt","TURATH-le-jardin.html","TURATH-.txt/x.txt","TURATH-Le jardin.txt",""})refuser(REFUS,"oeuvres/le-jardin",fiche(nom,texte));
        refuser(REFUS,"oeuvres/le-jardin",fiche("TURATH-le-jardin.txt"," \n"));
        for(String ecran:new String[]{"parametres","wirds","quran/live"})refuser(REFUS,ecran,fiche("TURATH-le-jardin.txt",texte));
    }
    @Test public void chaqueEcranNEnregistreQueLeSien() throws Exception{
        for(String ecran:new String[]{"home","oeuvres","livres/le-jardin","qasaid/exemple-jardin"})refuser(INCONNU,ecran,OEUVRE);
        for(String ecran:new String[]{"parametres","wirds","quran/live"})refuser(REFUS,ecran,OEUVRE);
        for(String json:new String[]{"{\"schema\":\"turath-wird-1\",\"vers\":[[\"a\",\"b\"]]}","{\"schema\":\"turath-oeuvre-1\",\"vers\":[]}","{\"schema\":\"turath-oeuvre-1\"}","rien"})
            refuser(REFUS,"oeuvres/le-jardin",json);
        assertNotNull(demander("parametres","{\"schema\":\"turath-sauvegarde-1\",\"somme\":\""+"a".repeat(64)+"\",\"contenu\":{\"favoris\":[]}}"));
    }
}
