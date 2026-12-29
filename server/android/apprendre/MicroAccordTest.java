package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import java.util.ArrayList;
import java.util.List;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowActivity;

/** Le premier appui sur le micro, sur Android 15 : la question, puis l'écoute ou la phrase qui aide. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35)
public class MicroAccordTest {
    private static final String MICRO=Manifest.permission.RECORD_AUDIO;
    private Activity ecran;private MicroAccord accord;private final List<String> suite=new ArrayList<>();

    @Before public void ouvrir(){
        ecran=Robolectric.buildActivity(MainActivity.class).setup().get();accord=new MicroAccord(ecran);
        shadowOf(RuntimeEnvironment.getApplication()).denyPermissions(MICRO);
    }
    private void appuyer(){accord.demander(()->suite.add("écoute"),suite::add);}
    private void repondre(boolean oui,boolean encore){
        if(oui)shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(MICRO);
        shadowOf(RuntimeEnvironment.getApplication().getPackageManager()).setShouldShowRequestPermissionRationale(MICRO,encore);
        accord.permission(MicroAccord.DEMANDE);
    }

    @Test public void auOuiLecouteCommenceSansSecondAppui(){
        assertFalse(accord.donne());
        appuyer();
        ShadowActivity.PermissionsRequest q=shadowOf(ecran).getLastRequestedPermission();
        assertEquals(MicroAccord.DEMANDE,q.requestCode);assertArrayEquals(new String[]{MICRO},q.requestedPermissions);
        assertTrue("rien avant la réponse",suite.isEmpty());
        accord.permission(MicroAccord.DEMANDE+1);
        assertTrue("la réponse à une autre question ne compte pas",suite.isEmpty());
        repondre(true,false);
        assertEquals(List.of("écoute"),suite);assertTrue(accord.donne());
        accord.permission(MicroAccord.DEMANDE);
        assertEquals("une seule écoute par appui",List.of("écoute"),suite);
    }
    @Test public void auNonLaPhraseDitQuoiFaire(){
        appuyer();repondre(false,true);
        appuyer();repondre(false,false);
        assertEquals(List.of("Autorise le microphone, puis touche de nouveau le bouton.","Le micro n’est pas autorisé. Touche de nouveau le bouton, ou autorise-le pour TURÂTH dans les réglages d’Android."),suite);
    }
    @Test public void arreterAvantDeRepondreNouvreRien(){
        appuyer();accord.oublier();repondre(true,false);
        assertTrue(suite.isEmpty());
        assertEquals(PackageManager.PERMISSION_GRANTED,ecran.checkSelfPermission(MICRO));
    }
}
