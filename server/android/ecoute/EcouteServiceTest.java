package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Intent;
import android.media.AudioManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowPowerManager;

/** Écoute & Trajet écran éteint sur un vrai Android 15 : la page qui annonce, l'avis et ses boutons, le casque, l'appel, la pause. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class EcouteServiceTest {
    private static final String ICI="https://appassets.androidplatform.net";
    private final List<String> recus=new ArrayList<>();
    private final JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
    private Application app;
    private WebView web;
    private EcoutePont pont;
    private ServiceController<EcouteService> service;

    @Before public void preparer(){
        app=RuntimeEnvironment.getApplication();
        MainActivity a=Robolectric.buildActivity(MainActivity.class).setup().get();
        web=new WebView(a);ecran("ecoute");
        pont=new EcoutePont(a,web);pont.install();
    }
    @After public void ranger(){pont.close();if(service!=null&&EcouteService.ici()!=null)service.destroy();}

    private void ecran(String fragment){web.loadUrl(ICI+"/assets/www/index.html#"+fragment);}
    private void annoncer(String json,String origine,boolean cadre){WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(json),Uri.parse(origine),cadre,page);}
    private void annoncer(String etat,String titre,String sous){annoncer("{\"etat\":\""+etat+"\",\"titre\":\""+titre+"\",\"sous\":\""+sous+"\"}",ICI,true);}
    /** Le service que la page vient de demander, né comme Android le fait naître. */
    private EcouteService naitre(){
        Intent i=shadowOf(app).getNextStartedService();assertNotNull("aucun service demandé",i);
        service=Robolectric.buildService(EcouteService.class,i).create().startCommand(0,1);return service.get();
    }
    private void passer(Duration d){shadowOf(Looper.getMainLooper()).idleFor(d);}
    private Notification avis(){return app.getSystemService(NotificationManager.class).getActiveNotifications()[0].getNotification();}
    private String titres(Notification n){StringBuilder s=new StringBuilder();for(Notification.Action a:n.actions)s.append(a.title).append('|');return s.toString();}
    /** Un doigt sur un bouton de l'avis. */
    private void toucher(int rang){service.get().onStartCommand(shadowOf(avis().actions[rang].actionIntent).getSavedIntent(),0,2);passer(Duration.ZERO);}

    @Test public void laLectureSeMontreEtSeCommandeDepuisLAvis(){
        annoncer("lecture","Le jardin\\nau matin","Verset 2 / 8 · Voix d’essai");
        EcouteService s=naitre();
        Notification n=shadowOf(s).getLastForegroundNotification();
        assertEquals("Le jardin au matin",n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Verset 2 / 8 · Voix d’essai",String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals("Piste précédente|Pause|Piste suivante|Fermer|",titres(n));
        assertEquals("toucher l'avis ouvre l'application",MainActivity.class.getName(),shadowOf(n.contentIntent).getSavedIntent().getComponent().getClassName());
        assertTrue("l'appareil reste éveillé",ShadowPowerManager.getLatestWakeLock().isHeld());

        // Un autre verset : le même service, sans en demander un second.
        annoncer("lecture","Le jardin au matin","Verset 3 / 8 · Voix d’essai");
        assertNull(shadowOf(app).getNextStartedService());
        assertEquals("Verset 3 / 8 · Voix d’essai",String.valueOf(avis().extras.getCharSequence(Notification.EXTRA_TEXT)));

        toucher(0);toucher(2);toucher(1);
        assertEquals(List.of("avant","apres","pause"),recus);
        annoncer("pause","Le jardin au matin","Verset 3 / 8 · Voix d’essai");
        assertEquals("Piste précédente|Lire|Piste suivante|Fermer|",titres(avis()));
        assertFalse("en pause, l'appareil peut dormir",ShadowPowerManager.getLatestWakeLock().isHeld());
        toucher(1);
        assertEquals("lire",recus.get(3));
        annoncer("lecture","Le jardin au matin","Verset 3 / 8 · Voix d’essai");
        assertTrue(ShadowPowerManager.getLatestWakeLock().isHeld());

        // Fermer : la page se tait, puis dit « arret », et le service s'en va.
        toucher(3);
        assertEquals("arret",recus.get(4));assertFalse(shadowOf(s).isStoppedBySelf());
        annoncer("{\"etat\":\"arret\"}",ICI,true);
        assertTrue(shadowOf(s).isStoppedBySelf());
        service.destroy();
        assertNull(EcouteService.ici());assertFalse(ShadowPowerManager.getLatestWakeLock().isHeld());
    }

    @Test public void ceQueLaPageDitPendantQueLeServiceNaitNEstPasPerdu(){
        // Entre la basmala et le premier verset, il se passe moins de temps qu'il n'en faut au service pour naître.
        annoncer("lecture","Le jardin au matin","Basmala · Voix d’essai");annoncer("pause","Le jardin au matin","Verset 1 / 8 · Voix d’essai");
        EcouteService s=naitre();
        assertEquals("Piste précédente|Lire|Piste suivante|Fermer|",titres(avis()));
        assertEquals("Verset 1 / 8 · Voix d’essai",String.valueOf(avis().extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertFalse("en pause, l'appareil peut dormir",ShadowPowerManager.getLatestWakeLock().isHeld());
        annoncer("{\"etat\":\"arret\"}",ICI,true);assertTrue(shadowOf(s).isStoppedBySelf());service.destroy();
        annoncer("lecture","Le jardin au matin","Basmala · Voix d’essai");annoncer("{\"etat\":\"arret\"}",ICI,true);
        s=naitre();
        assertNotEquals("Android exige l'avis, même pour un instant",0,shadowOf(s).getLastForegroundNotificationId());
        assertTrue("né pour se taire",shadowOf(s).isStoppedBySelf());
    }

    @Test public void dixMinutesDePausePuisLAvisSeRetire(){
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");EcouteService s=naitre();
        passer(Duration.ofMinutes(12));
        assertFalse("une longue lecture ne s'arrête pas",shadowOf(s).isStoppedBySelf());
        annoncer("pause","Le jardin au matin","Verset 1 / 8");
        passer(Duration.ofMinutes(9));
        assertFalse(shadowOf(s).isStoppedBySelf());
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");
        passer(Duration.ofMinutes(9));
        assertFalse("la reprise efface le compte",shadowOf(s).isStoppedBySelf());
        annoncer("pause","Le jardin au matin","Verset 1 / 8");
        passer(Duration.ofMinutes(10).plusSeconds(1));
        assertTrue(shadowOf(s).isStoppedBySelf());
    }

    @Test public void unCasqueDebrancheOuUnAppelMettentEnPause(){
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");naitre();
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));passer(Duration.ZERO);
        assertEquals(List.of("pause"),recus);
        annoncer("pause","Le jardin au matin","Verset 1 / 8");
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));passer(Duration.ZERO);
        assertEquals("déjà en pause : rien à dire",1,recus.size());
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");
        AudioManager m=app.getSystemService(AudioManager.class);
        m.setMode(AudioManager.MODE_RINGTONE);passer(Duration.ZERO);
        assertEquals(List.of("pause","pause"),recus);
    }

    @Test public void lesTouchesDUnCasqueParlentALaPage(){
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");EcouteService s=naitre();
        PlaybackState e=s.session().getController().getPlaybackState();
        long veut=PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        assertTrue(e==null||(e.getActions()&veut)==veut);
        s.touches().onPause();s.touches().onPlay();s.touches().onSkipToNext();s.touches().onSkipToPrevious();passer(Duration.ZERO);
        assertEquals(List.of("pause","lire","apres","avant"),recus);
    }

    @Test public void laLectureAccompagnePartoutSaufAuMicro(){
        annoncer("{\"etat\":\"lecture\",\"titre\":\"x\",\"sous\":\"\"}","https://exemple.test",true);
        annoncer("{\"etat\":\"lecture\",\"titre\":\"x\",\"sous\":\"\"}",ICI,false);
        annoncer("pas du JSON",ICI,true);
        for(String f:new String[]{"quran/live-intelligent","quran/voice","apprendre/36","studio/abc","ecoute/../studio"}){ecran(f);annoncer("lecture","x","");}
        // Rien de permis n'a été dit : aucun service, et une demande venue d'ailleurs reste sans réponse.
        assertNull(shadowOf(app).getNextStartedService());assertFalse(EcoutePont.demander("pause"));
        // Une pause ne fait rien naître non plus : il faut une lecture.
        ecran("quran/2:255");annoncer("pause","x","");assertNull(shadowOf(app).getNextStartedService());
        // En lisant le Coran, sur l'accueil, dans un livre : la lecture peut naître et continuer.
        annoncer("lecture","x","");EcouteService s=naitre();
        ecran("home");annoncer("lecture","y","");assertEquals("y",avis().extras.getString(Notification.EXTRA_TITLE));
        // Au micro, la page ne peut plus qu'arrêter.
        ecran("studio/abc");annoncer("lecture","z","");assertEquals("y",avis().extras.getString(Notification.EXTRA_TITLE));
        ecran("home");
        assertFalse(EcoutePont.demander("javascript:x"));assertTrue(EcoutePont.demander("pause"));
        // L'application se ferme : le service aussi.
        pont.close();assertTrue(shadowOf(s).isStoppedBySelf());assertFalse(EcoutePont.demander("pause"));
    }

    @Test public void balayerLApplicationArreteTout(){
        annoncer("lecture","Le jardin au matin","Verset 1 / 8");EcouteService s=naitre();
        s.onTaskRemoved(new Intent());assertTrue(shadowOf(s).isStoppedBySelf());
    }
}
