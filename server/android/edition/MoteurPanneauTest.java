package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.os.Bundle;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowToast;
import org.robolectric.shadows.ShadowWebView;

/** Le panneau du moteur web trop ancien : montré quand il le faut, jamais sinon, et ce que fait chacun de ses trois boutons. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class MoteurPanneauTest {
    public static class Ecran extends Activity {
        static int creations;
        @Override protected void onCreate(Bundle b){super.onCreate(b);creations++;}
    }
    private int ouvertures;

    private static PackageInfo moteur(String paquet,String version,String nom){
        PackageInfo p=new PackageInfo();p.packageName=paquet;p.versionName=version;
        p.applicationInfo=new ApplicationInfo();p.applicationInfo.packageName=paquet;p.applicationInfo.name=nom;p.applicationInfo.nonLocalizedLabel=nom;
        return p;
    }
    private static void textes(View v,List<String> lus,List<Button> boutons){
        if(v instanceof Button)boutons.add((Button)v);
        else if(v instanceof TextView)lus.add(String.valueOf(((TextView)v).getText()));
        if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++)textes(((ViewGroup)v).getChildAt(i),lus,boutons);
    }
    private static Button bouton(List<Button> boutons,String debut){
        for(Button b:boutons)if(String.valueOf(b.getText()).startsWith(debut))return b;
        throw new AssertionError("bouton absent : "+debut);
    }

    @Test public void lePanneauNeSeMontreQueSurUnMoteurTropAncienEtSesBoutonsMenentALaMiseAJour(){
        Ecran.creations=0;
        Ecran app=Robolectric.buildActivity(Ecran.class).setup().get();
        FrameLayout racine=new FrameLayout(app);app.setContentView(racine);
        Runnable ouvrir=()->ouvertures++;

        // Moteur inconnu, version illisible, moteur récent : rien n'est montré, la page s'ouvre comme d'habitude.
        ShadowWebView.setCurrentWebViewPackage(null);
        assertFalse(MoteurPanneau.montrer(app,racine,ouvrir));
        for(String v:new String[]{null,"","inconnue",MoteurRegles.PLANCHER+".0.5563.116","113.0.5672.136","140.0.7339.51"}){
            ShadowWebView.setCurrentWebViewPackage(moteur("com.google.android.webview",v,"Android System WebView"));
            assertFalse(String.valueOf(v),MoteurPanneau.montrer(app,racine,ouvrir));
        }
        assertEquals(0,racine.getChildCount());assertEquals(0,ouvertures);

        // Android 13 jamais mis à jour : le panneau couvre l'écran, nomme le composant, et la page n'est pas ouverte.
        ShadowWebView.setCurrentWebViewPackage(moteur("com.google.android.webview","101.0.4951.61","Android System WebView"));
        assertTrue(MoteurPanneau.montrer(app,racine,ouvrir));
        assertEquals(1,racine.getChildCount());assertEquals(0,ouvertures);
        List<String> lus=new ArrayList<>();List<Button> boutons=new ArrayList<>();textes(racine,lus,boutons);
        String tout=String.join(" | ",lus);
        assertTrue(tout,tout.contains("Une mise à jour gratuite est nécessaire")&&tout.contains("« Android System WebView »")&&tout.contains("Wi-Fi"));
        assertFalse(tout,tout.contains("null"));
        assertEquals(3,boutons.size());

        // « Mettre à jour » ouvre le Play Store sur ce composant précis.
        bouton(boutons,"Mettre à jour").performClick();
        Intent parti=shadowOf(app).getNextStartedActivity();
        assertEquals(Intent.ACTION_VIEW,parti.getAction());assertEquals("market://details?id=com.google.android.webview",String.valueOf(parti.getData()));
        assertEquals(0,ouvertures);

        // Sans magasin sur l'appareil : rien ne plante, une phrase dit quoi chercher.
        shadowOf(RuntimeEnvironment.getApplication()).checkActivities(true);
        bouton(boutons,"Mettre à jour").performClick();
        shadowOf(Looper.getMainLooper()).idle();
        assertTrue(String.valueOf(ShadowToast.getTextOfLatestToast()),String.valueOf(ShadowToast.getTextOfLatestToast()).contains("Android System WebView"));
        shadowOf(RuntimeEnvironment.getApplication()).checkActivities(false);

        // « C'est fait » relance l'écran, qui refait la vérification.
        int avant=Ecran.creations;
        bouton(boutons,"C’est fait").performClick();
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(avant+1,Ecran.creations);

        // « Continuer quand même » retire le panneau, ouvre la page une seule fois, et ne redemande plus.
        bouton(boutons,"Continuer quand même").performClick();
        assertEquals(1,ouvertures);assertEquals(0,racine.getChildCount());
        assertFalse(MoteurPanneau.montrer(app,racine,ouvrir));
        assertEquals(1,ouvertures);

        // Sur Android 8 et 9, c'est Chrome qui sert de moteur : le panneau le nomme. (Le choix de continuer vaut déjà pour cette ouverture.)
        ShadowWebView.setCurrentWebViewPackage(null);
    }
}
