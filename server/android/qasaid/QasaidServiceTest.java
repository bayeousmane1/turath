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

/** L'écoute écran éteint sur un vrai Android 15 : la page qui annonce, l'avis et ses boutons, le casque, l'appel, la pause. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class QasaidServiceTest {
    private static final String ICI="https://appassets.androidplatform.net";
    private final List<String> recus=new ArrayList<>();
    private final JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
    private Application app;
    private WebView web;
    private QasaidPont pont;
    private ServiceController<QasaidService> service;

    @Before public void preparer(){
        app=RuntimeEnvironment.getApplication();
        MainActivity a=Robolectric.buildActivity(MainActivity.class).setup().get();
        web=new WebView(a);ecran("qasaid/exemple-jardin");
        pont=new QasaidPont(a,web);pont.install();
    }
    @After public void ranger(){pont.close();if(service!=null&&QasaidService.ici()!=null)service.destroy();}

    private void ecran(String fragment){web.loadUrl(ICI+"/assets/www/index.html#"+fragment);}
    private void annoncer(String json,String origine,boolean cadre){WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(json),Uri.parse(origine),cadre,page);}
    private void annoncer(String etat,String titre,String sous){annoncer("{\"etat\":\""+etat+"\",\"titre\":\""+titre+"\",\"sous\":\""+sous+"\"}",ICI,true);}
    /** Le service que la page vient de demander, né comme Android le fait naître. */
    private QasaidService naitre(){
        Intent i=shadowOf(app).getNextStartedService();assertNotNull("aucun service demandé",i);
        service=Robolectric.buildService(QasaidService.class,i).create().startCommand(0,1);return service.get();
    }
    private void passer(Duration d){shadowOf(Looper.getMainLooper()).idleFor(d);}
    private Notification avis(){return app.getSystemService(NotificationManager.class).getActiveNotifications()[0].getNotification();}
    private String titres(Notification n){StringBuilder s=new StringBuilder();for(Notification.Action a:n.actions)s.append(a.title).append('|');return s.toString();}
    /** Un doigt sur un bouton de l'avis. */
    private void toucher(int rang){service.get().onStartCommand(shadowOf(avis().actions[rang].actionIntent).getSavedIntent(),0,2);passer(Duration.ZERO);}

    @Test public void laLectureSeMontreEtSeCommandeDepuisLAvis(){
        annoncer("lecture","Le jardin\\nau matin","Vers 2 / 8 · Groupe d’essai 1");
        QasaidService s=naitre();
        Notification n=shadowOf(s).getLastForegroundNotification();
        assertEquals("Le jardin au matin",n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Vers 2 / 8 · Groupe d’essai 1",String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals("Vers précédent|Pause|Vers suivant|Fermer|",titres(n));
        assertEquals("toucher l'avis ouvre l'application",MainActivity.class.getName(),shadowOf(n.contentIntent).getSavedIntent().getComponent().getClassName());
        int veut=Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP;
        assertEquals("sans en ouvrir une seconde",veut,shadowOf(n.contentIntent).getSavedIntent().getFlags()&veut);
        assertTrue("l'appareil reste éveillé",ShadowPowerManager.getLatestWakeLock().isHeld());

        // Un autre vers : le même service, sans en demander un second.
        annoncer("lecture","Le jardin au matin","Vers 3 / 8 · Groupe d’essai 1");
        assertNull(shadowOf(app).getNextStartedService());
        assertEquals("Vers 3 / 8 · Groupe d’essai 1",String.valueOf(avis().extras.getCharSequence(Notification.EXTRA_TEXT)));

        toucher(0);toucher(2);toucher(1);
        assertEquals(List.of("avant","apres","pause"),recus);
        annoncer("pause","Le jardin au matin","Vers 3 / 8 · Groupe d’essai 1");
        assertEquals("Vers précédent|Lire|Vers suivant|Fermer|",titres(avis()));
        assertFalse("en pause, l'appareil peut dormir",ShadowPowerManager.getLatestWakeLock().isHeld());
        toucher(1);
        assertEquals("lire",recus.get(3));
        annoncer("lecture","Le jardin au matin","Vers 3 / 8 · Groupe d’essai 1");
        assertTrue(ShadowPowerManager.getLatestWakeLock().isHeld());

        // Fermer : la page se tait, puis dit « arret », et le service s'en va.
        toucher(3);
        assertEquals("arret",recus.get(4));assertFalse(shadowOf(s).isStoppedBySelf());
        annoncer("{\"etat\":\"arret\"}",ICI,true);
        assertTrue(shadowOf(s).isStoppedBySelf());
        service.destroy();
        assertNull(QasaidService.ici());assertFalse(ShadowPowerManager.getLatestWakeLock().isHeld());
    }

    @Test public void lesMemesNouvellesRedonnentUnQuartDHeure(){
        annoncer("lecture","Le jardin au matin","Vers 2 / 8");
        naitre();
        passer(Duration.ofMinutes(14));
        assertTrue(ShadowPowerManager.getLatestWakeLock().isHeld());
        // Un vers répété sans fin : la page redit la même chose, et l'appareil reste éveillé.
        annoncer("lecture","Le jardin au matin","Vers 2 / 8");
        passer(Duration.ofMinutes(14));
        assertTrue("un quart d'heure de plus",ShadowPowerManager.getLatestWakeLock().isHeld());
        passer(Duration.ofMinutes(2));
        assertFalse("sans nouvelles de la page, l'appareil peut dormir",ShadowPowerManager.getLatestWakeLock().isHeld());
    }

    @Test public void ceQueLaPageDitPendantQueLeServiceNaitNEstPasPerdu(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");annoncer("pause","Le jardin au matin","Vers 2 / 8");
        QasaidService s=naitre();
        assertEquals("Vers précédent|Lire|Vers suivant|Fermer|",titres(avis()));
        assertEquals("Vers 2 / 8",String.valueOf(avis().extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertFalse("en pause, l'appareil peut dormir",ShadowPowerManager.getLatestWakeLock().isHeld());
        annoncer("{\"etat\":\"arret\"}",ICI,true);assertTrue(shadowOf(s).isStoppedBySelf());service.destroy();
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");annoncer("{\"etat\":\"arret\"}",ICI,true);
        s=naitre();
        assertNotEquals("Android exige l'avis, même pour un instant",0,shadowOf(s).getLastForegroundNotificationId());
        assertTrue("né pour se taire",shadowOf(s).isStoppedBySelf());
    }

    @Test public void unArretAvantLAvisNeTuePasLApplication(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");
        service=Robolectric.buildService(QasaidService.class,shadowOf(app).getNextStartedService()).create();
        annoncer("{\"etat\":\"arret\"}",ICI,true);
        assertFalse("Android ferme l'application d'un service arrêté avant son avis",shadowOf(service.get()).isStoppedBySelf());
        service.startCommand(0,1);
        assertNotEquals(0,shadowOf(service.get()).getLastForegroundNotificationId());assertTrue(shadowOf(service.get()).isStoppedBySelf());
    }

    @Test public void dixMinutesDePausePuisLAvisSeRetire(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");QasaidService s=naitre();
        passer(Duration.ofMinutes(12));
        assertFalse("une longue lecture ne s'arrête pas",shadowOf(s).isStoppedBySelf());
        annoncer("pause","Le jardin au matin","Vers 1 / 8");
        passer(Duration.ofMinutes(9));
        assertFalse(shadowOf(s).isStoppedBySelf());
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");
        passer(Duration.ofMinutes(9));
        assertFalse("la reprise efface le compte",shadowOf(s).isStoppedBySelf());
        annoncer("pause","Le jardin au matin","Vers 1 / 8");
        assertEquals(List.of(),recus);
        passer(Duration.ofMinutes(10).plusSeconds(1));
        assertTrue(shadowOf(s).isStoppedBySelf());
        assertEquals("sans avis, la voix ne revient pas d'elle-même",List.of("pause"),recus);
    }

    @Test public void unCasqueDebrancheOuUnAppelMettentEnPause(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");naitre();
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));passer(Duration.ZERO);
        assertEquals(List.of("pause"),recus);
        annoncer("pause","Le jardin au matin","Vers 1 / 8");
        app.sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY));passer(Duration.ZERO);
        assertEquals("coupée par un appel ou un message : elle ne doit pas revenir dans le haut-parleur",List.of("pause","pause"),recus);
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");
        AudioManager m=app.getSystemService(AudioManager.class);
        m.setMode(AudioManager.MODE_RINGTONE);passer(Duration.ZERO);
        assertEquals(List.of("pause","pause","pause"),recus);
    }

    @Test public void lesTouchesDUnCasqueParlentALaPage(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");QasaidService s=naitre();
        PlaybackState e=s.carte();
        long veut=PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        assertEquals(veut,e.getActions()&veut);assertEquals(PlaybackState.STATE_PLAYING,e.getState());
        s.touches().onPause();s.touches().onPlay();s.touches().onSkipToNext();s.touches().onSkipToPrevious();passer(Duration.ZERO);
        assertEquals(List.of("pause","lire","apres","avant"),recus);
        // « Fermer », sur la carte de lecture d'Android 13 et des suivants.
        assertEquals("Fermer",String.valueOf(e.getCustomActions().get(0).getName()));assertEquals("arret",e.getCustomActions().get(0).getAction());
        s.touches().onCustomAction("autre",null);s.touches().onCustomAction("arret",null);passer(Duration.ZERO);
        assertEquals(List.of("pause","lire","apres","avant","arret"),recus);
    }

    @Test public void uneAutreQasidaAvantQueLAncienServiceSoitMort(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");ServiceController<QasaidService> ancien;QasaidService un=naitre();ancien=service;
        annoncer("pause","Le jardin au matin","Vers 1 / 8");annoncer("{\"etat\":\"arret\"}",ICI,true);annoncer("lecture","La barque","Vers 1 / 4");
        assertTrue(shadowOf(un).isStoppedBySelf());
        QasaidService deux=naitre();ancien.destroy();
        assertSame("le nouveau tient la lecture",deux,QasaidService.ici());
        assertEquals("La barque",avis().extras.getString(Notification.EXTRA_TITLE));
        annoncer("{\"etat\":\"arret\"}",ICI,true);
        assertEquals("aucun avis orphelin",0,app.getSystemService(NotificationManager.class).getActiveNotifications().length);
    }

    @Test public void lesCommandesVontALaPageQuiRecite(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");naitre();
        // Une seconde page s'ouvre pendant que la première récite : les commandes restent à la première, et la fermer ne coupe rien.
        WebViewCompat.WebMessageListener premiere=WebViewCompat.recu;
        MainActivity a=Robolectric.buildActivity(MainActivity.class).setup().get();WebView w=new WebView(a);w.loadUrl(ICI+"/assets/www/index.html#home");
        QasaidPont autre=new QasaidPont(a,w);autre.install();
        toucher(1);assertEquals(List.of("pause"),recus);
        WebViewCompat.recu.onPostMessage(w,new WebMessageCompat("{\"etat\":\"arret\"}"),Uri.parse(ICI),true,page);
        assertFalse("un arrêt dit ailleurs ne la concerne pas",shadowOf(service.get()).isStoppedBySelf());
        autre.close();
        WebViewCompat.recu=premiere;
        annoncer("lecture","Le jardin au matin","Vers 2 / 8");
        assertFalse(shadowOf(service.get()).isStoppedBySelf());
        toucher(1);assertEquals(List.of("pause","pause"),recus);
        // La seconde récite à son tour : l'avis et les commandes passent chez elle.
        WebViewCompat.recu=null;autre=new QasaidPont(a,w);autre.install();List<String> siens=new ArrayList<>();w.loadUrl(ICI+"/assets/www/index.html#qasaid/exemple-barque");
        WebViewCompat.recu.onPostMessage(w,new WebMessageCompat("{\"etat\":\"lecture\",\"titre\":\"La barque\",\"sous\":\"Vers 1 / 6\"}"),Uri.parse(ICI),true,new JavaScriptReplyProxy(){@Override public void postMessage(String m){siens.add(m);}});
        assertEquals("La barque",avis().extras.getString(Notification.EXTRA_TITLE));
        toucher(1);assertEquals(List.of("pause"),siens);assertEquals("la première ne bouge pas",2,recus.size());
        autre.close();
    }

    @Test public void seulLEcranDUneQasidaPeutDemanderCeService(){
        annoncer("{\"etat\":\"lecture\",\"titre\":\"x\",\"sous\":\"\"}","https://exemple.test",true);
        annoncer("{\"etat\":\"lecture\",\"titre\":\"x\",\"sous\":\"\"}",ICI,false);
        annoncer("pas du JSON",ICI,true);
        for(String f:new String[]{"quran/2:255","quran/live-intelligent","kamil/MNB3A9"}){ecran(f);annoncer("lecture","x","");}
        // Rien de permis n'a été dit : aucun service, et une demande venue d'ailleurs reste sans réponse.
        assertNull(shadowOf(app).getNextStartedService());assertFalse(QasaidPont.demander("pause"));
        // Une pause ne fait rien naître non plus : il faut une lecture.
        ecran("qasaid/exemple-jardin");annoncer("pause","x","");assertNull(shadowOf(app).getNextStartedService());
        annoncer("lecture","x","");QasaidService s=naitre();
        assertFalse(QasaidPont.demander("javascript:x"));assertTrue(QasaidPont.demander("pause"));
        // L'application se ferme : le service aussi.
        pont.close();assertTrue(shadowOf(s).isStoppedBySelf());assertFalse(QasaidPont.demander("pause"));
    }

    @Test public void balayerLApplicationArreteTout(){
        annoncer("lecture","Le jardin au matin","Vers 1 / 8");QasaidService s=naitre();
        s.onTaskRemoved(new Intent());assertTrue(shadowOf(s).isStoppedBySelf());
    }
}
