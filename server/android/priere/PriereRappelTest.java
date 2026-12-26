package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.location.Location;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.shadows.ShadowAlarmManager;
import org.robolectric.shadows.ShadowMediaMetadataRetriever;
import org.robolectric.shadows.util.DataSource;

/** Les heures de prière sur un vrai Android 15, avec les vrais dessins du widget : l'alarme exacte, l'avis, le réveil, le widget, le pont. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class PriereRappelTest {
    private static final String ICI="https://appassets.androidplatform.net";
    // Quatre jours à Dakar depuis le vendredi 25 décembre 2026 : les mêmes que dans PriereReglesTest.
    private static final String DAKAR="1eg1k1gk1k1pz1k1vc1k1zc1k21c1k1eg1k1gk1k1q01k1vc1k1zd1k21d1k1eh1k1gk1k1q01k1vd1k1zd1k21d1k1eh1k1gl1k1q11k1ve1k1ze1k21e1k";
    private static final String ENSEMBLE="---1rc------21r---1rr------21s---1rr------21s---1rr------21t";
    private final List<String> recus=new ArrayList<>();
    private final JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
    private Application c;
    private NotificationManager m;
    private AlarmManager a;

    private static long le(String iso){return java.time.Instant.parse(iso).toEpochMilli();}
    /** L'heure que voit l'application. */
    private static void aller(String iso){PriereRappel.avance=le(iso)-System.currentTimeMillis();}
    /** Dix jours de plus, pareils au dernier : l'année d'heures n'est pas près de finir. */
    private static JSONObject paquet(String fajr,String maghrib) throws Exception{return court(fajr,maghrib).put("h",DAKAR+DAKAR.substring(90).repeat(10)).put("c",ENSEMBLE+ENSEMBLE.substring(45).repeat(10)).put("lune","f7g7h7i7"+"i7".repeat(10));}
    private static JSONObject court(String fajr,String maghrib) throws Exception{
        return new JSONObject().put("v",1).put("depart",20812).put("h",DAKAR).put("c",ENSEMBLE).put("lieu","Dakar").put("mosquee","Masjid")
            .put("noms",new JSONArray(new String[]{"Fajr","Dhuhr","Asr","Maghrib","Isha"})).put("sons",new JSONArray(new String[]{fajr,"","",maghrib,""}))
            .put("avance",new JSONArray(new int[]{20,0,0,0,0})).put("commun",new JSONArray(new int[]{0,10,0,0,0}))
            .put("lune","f7g7h7i7").put("mois",new JSONArray(new String[]{"Muharram","Safar","Rabi I","Rabi II","Joumada I","Joumada II","Rajab","Chaabane","Ramadan","Chawwal","Dhou al-Qida","Dhou al-Hijja"}));
    }
    private ShadowAlarmManager.ScheduledAlarm alarme(int code){
        for(ShadowAlarmManager.ScheduledAlarm s:shadowOf(a).getScheduledAlarms())if(shadowOf(s.operation).getRequestCode()==code)return s;
        return null;
    }
    private long prochaine(){ShadowAlarmManager.ScheduledAlarm s=alarme(75);return s==null?0:s.getTriggerAtMs();}
    private void recevoir(String action){new PriereRappel().onReceive(c,new Intent(c,PriereRappel.class).setAction(action));}
    private void sonner(){recevoir(PriereRappel.SONNE);}
    private StatusBarNotification[] vues(){return m.getActiveNotifications();}
    private Notification vue(){assertEquals("un seul avis à la fois",1,vues().length);return vues()[0].getNotification();}
    private static String titre(Notification n){return n.extras.getString(Notification.EXTRA_TITLE);}
    private static String texte(Notification n){return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));}

    @Before public void preparer(){
        c=RuntimeEnvironment.getApplication();m=c.getSystemService(NotificationManager.class);a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        ShadowAlarmManager.setCanScheduleExactAlarms(true);
        shadowOf(c).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        aller("2026-12-26T12:00:00Z");
    }

    /* ---- L'alarme et l'avis ---- */
    @Test public void unAppelALaMinuteEtSaSuite() throws Exception{
        assertTrue(PriereRappel.regler(c,paquet("appel","appel")));
        // Samedi midi : le prochain rappel est « Dhuhr en commun dans 10 min », à 14 h 05.
        assertEquals(le("2026-12-26T14:05:00Z"),prochaine());
        assertEquals(AlarmManager.RTC_WAKEUP,alarme(75).getType());
        assertTrue("à la minute, même téléphone en veille",alarme(75).isAllowWhileIdle());
        assertEquals("exacte : aucune marge laissée à Android",0,alarme(75).getWindowLengthMs());
        assertNull("rien d'un réveil",alarme(75).getAlarmClockInfo());
        aller("2026-12-26T14:05:01Z");sonner();
        Notification n=vue();
        assertEquals("Dhuhr en commun dans 10 min",titre(n));assertEquals("À 14:15 · Masjid",texte(n));
        assertEquals(PriereRappel.AVANT,n.getChannelId());
        assertEquals(le("2026-12-26T18:49:00Z"),prochaine());

        aller("2026-12-26T18:49:02Z");sonner();
        n=vue();
        assertEquals("l'appel remplace l'avis précédent","Maghrib · 18:49",titre(n));assertEquals("Le temps commence · Dakar",texte(n));
        assertEquals("priere_appel",n.getChannelId());assertEquals(Notification.CATEGORY_REMINDER,n.category);
        assertEquals("l'heure affichée est celle de la prière",le("2026-12-26T18:49:00Z"),n.when);
        assertEquals("il s'efface au bout d'une heure",3600000L,n.getTimeoutAfter());
        assertNull(n.actions);
        NotificationChannel k=m.getNotificationChannel("priere_appel");
        assertEquals("Appel à la prière",String.valueOf(k.getName()));assertEquals(NotificationManager.IMPORTANCE_HIGH,k.getImportance());
        assertEquals("il suit le volume et le silence du téléphone",AudioAttributes.USAGE_NOTIFICATION,k.getAudioAttributes().getUsage());
        Intent ouvre=shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(),ouvre.getComponent().getClassName());
        assertEquals("#prieres",PrierePont.vise(ouvre,""));
        assertEquals("#calendrier",PrierePont.vise(new Intent(),"#calendrier"));assertEquals("",PrierePont.vise(new Intent().putExtra("priere","../home"),""));
        // Sur un écran verrouillé qui masque le contenu sensible : ni la prière, ni la ville.
        assertEquals(Notification.VISIBILITY_PRIVATE,n.visibility);
        assertEquals("TURÂTH",titre(n.publicVersion));assertEquals("Un rappel t’attend.",texte(n.publicVersion));
        // La suite, la nuit : « Fajr dans 20 min », puis le Fajr.
        assertEquals(le("2026-12-27T05:57:00Z"),prochaine());
        m.cancelAll();sonner();
        assertEquals("sonner deux fois ne répète rien",0,vues().length);
        assertEquals("personne ne l'a demandée : pas d'Isha",le("2026-12-27T05:57:00Z"),prochaine());
    }

    @Test public void leReveilDuFajrInsisteEtSeRepousse() throws Exception{
        PriereRappel.regler(c,paquet("reveil",""));
        aller("2026-12-27T05:57:01Z");sonner();
        assertEquals("Fajr dans 20 min",titre(vue()));
        ShadowAlarmManager.ScheduledAlarm s=alarme(75);
        assertEquals(le("2026-12-27T06:17:00Z"),s.getTriggerAtMs());
        assertNotNull("posé comme un réveil, qu'Android montre dans la barre d'état",s.getAlarmClockInfo());
        assertEquals("#prieres",PrierePont.vise(shadowOf(s.getAlarmClockInfo().getShowIntent()).getSavedIntent(),""));
        aller("2026-12-27T06:17:01Z");sonner();
        Notification n=vue();
        assertEquals("Fajr · 06:17",titre(n));assertEquals("priere_reveil",n.getChannelId());
        assertTrue("il sonne jusqu'à la réponse",(n.flags&Notification.FLAG_INSISTENT)!=0);
        assertEquals("ou quatre minutes au plus",240000L,n.getTimeoutAfter());
        assertEquals(Notification.CATEGORY_ALARM,n.category);
        assertEquals("au volume des alarmes, même en silencieux",AudioAttributes.USAGE_ALARM,m.getNotificationChannel("priere_reveil").getAudioAttributes().getUsage());
        assertEquals(2,n.actions.length);assertEquals("Arrêter",String.valueOf(n.actions[0].title));assertEquals("Dans 10 min",String.valueOf(n.actions[1].title));

        recevoir(PriereRappel.ENCORE);
        assertEquals("il se tait aussitôt",0,vues().length);
        assertEquals("dix minutes plus tard",le("2026-12-27T06:27:01Z"),prochaine(),3000);assertNotNull(alarme(75).getAlarmClockInfo());
        aller("2026-12-27T06:27:05Z");sonner();
        n=vue();assertEquals("Fajr",titre(n));assertEquals("Dix minutes ont passé.",texte(n));assertEquals("priere_reveil",n.getChannelId());
        recevoir(PriereRappel.ARRET);
        assertEquals(0,vues().length);
        assertEquals("la suite de la journée reprend",le("2026-12-27T14:05:00Z"),prochaine());assertNull(alarme(75).getAlarmClockInfo());
    }

    @Test public void sansLAutorisationDesAlarmesExactesLeRappelResteEtUneSecondeAlarmeVeille() throws Exception{
        ShadowAlarmManager.setCanScheduleExactAlarms(false);
        PriereRappel.regler(c,paquet("reveil","appel"));
        assertEquals(le("2026-12-26T14:05:00Z"),prochaine());
        assertTrue("Android peut la retarder",alarme(75).isAllowWhileIdle()&&alarme(75).getWindowLengthMs()!=0);
        assertEquals("la seconde alarme, deux minutes plus tard, n'éveille pas le téléphone",AlarmManager.RTC,alarme(80).getType());
        assertEquals(le("2026-12-26T14:07:00Z"),alarme(80).getTriggerAtMs());
        // La personne autorise les alarmes exactes : Android le dit, et la prochaine est reposée à la minute.
        ShadowAlarmManager.setCanScheduleExactAlarms(true);
        c.sendBroadcast(new Intent(AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED).setPackage(c.getPackageName()));
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("le récepteur du manifeste a été appelé",0,alarme(75).getWindowLengthMs());
        // Elle les retire : Android annule l'alarme exacte. La seconde montre quand même ce qui est dû, et repose la suite.
        a.cancel(alarme(75).operation);ShadowAlarmManager.setCanScheduleExactAlarms(false);
        aller("2026-12-26T14:09:00Z");
        alarme(80).operation.send();shadowOf(Looper.getMainLooper()).idle();
        assertEquals("quatre minutes de retard : il dit ce qui reste","Dhuhr en commun dans 6 min",titre(vue()));
        assertEquals(360000L,vue().getTimeoutAfter(),2000);
        assertEquals(le("2026-12-26T18:49:00Z"),prochaine());
        // Android peut livrer une heure après : l'appel se montre encore, avec son heure, mais sans le son qui ferait croire qu'il commence.
        aller("2026-12-26T19:09:00Z");sonner();
        assertEquals("priere_appel",vue().getChannelId());assertEquals("Le temps a commencé · Dakar",texte(vue()));
        PriereRappel.prefs(c).edit().putLong("vu",le("2026-12-26T18:00:00Z")).apply();
        aller("2026-12-26T19:35:00Z");sonner();
        assertEquals("Maghrib · 18:49",titre(vue()));assertEquals(PriereRappel.DOUX,vue().getChannelId());
        aller("2026-12-27T07:10:00Z");sonner();
        assertEquals("le réveil, lui, sonne encore : le temps du Fajr n'est pas fini","priere_reveil",vue().getChannelId());
        m.cancelAll();PriereRappel.prefs(c).edit().putLong("vu",le("2026-12-27T06:00:00Z")).apply();
        aller("2026-12-27T07:35:00Z");sonner();assertEquals("le soleil est levé",0,vues().length);
    }

    /** Fajr en commun quelques minutes après l'appel, tous les jours. */
    private static JSONObject communApres(int apres,int avant) throws Exception{
        StringBuilder k=new StringBuilder();String h=DAKAR+DAKAR.substring(90).repeat(10);
        for(int j=0;j<h.length();j+=30)k.append(Integer.toString(Integer.parseInt(h.substring(j,j+3),36)+apres,36)).append("------------");
        return paquet("reveil","").put("c",k.toString()).put("commun",new JSONArray(new int[]{avant,0,0,0,0})).put("avance",new JSONArray(new int[]{0,0,0,0,0}));
    }
    @Test public void unAvertissementNeFaitJamaisTaireLAppel() throws Exception{
        // La prière en commun dix minutes après l'appel, son rappel dix minutes avant : les deux tombent à 06:17.
        aller("2026-12-27T00:00:00Z");PriereRappel.regler(c,communApres(10,10));
        assertEquals(le("2026-12-27T06:17:00Z"),prochaine());assertNotNull(alarme(75).getAlarmClockInfo());
        aller("2026-12-27T06:17:01Z");sonner();
        assertEquals("Fajr · 06:17",titre(vue()));assertEquals("Le temps commence · Dakar · en commun à 06:27",texte(vue()));
        assertTrue((vue().flags&Notification.FLAG_INSISTENT)!=0);
        // Une minute après : le rappel se montre à côté, et le réveil sonne toujours.
        PriereRappel.regler(c,null);aller("2026-12-27T00:00:00Z");PriereRappel.regler(c,communApres(11,10));
        aller("2026-12-27T06:17:01Z");sonner();aller("2026-12-27T06:18:01Z");sonner();
        assertEquals(2,vues().length);
        for(StatusBarNotification v:vues())assertEquals(v.getId()==1?"Fajr · 06:17":"Fajr en commun dans 10 min",titre(v.getNotification()));
        for(StatusBarNotification v:vues())assertEquals("Android n'a qu'un lecteur : l'avertissement se tait, sinon il couperait le réveil",v.getId()==1?Notification.GROUP_ALERT_ALL:Notification.GROUP_ALERT_SUMMARY,v.getNotification().getGroupAlertBehavior());
        // « Arrêter » fait taire le réveil ; l'avertissement reste.
        recevoir(PriereRappel.ARRET);assertEquals("Fajr en commun dans 10 min",titre(vue()));
        // Le réveil arrêté, l'avertissement suivant sonne comme d'habitude.
        PriereRappel.regler(c,null);aller("2026-12-27T00:00:00Z");PriereRappel.regler(c,communApres(12,10));
        aller("2026-12-27T06:17:01Z");sonner();recevoir(PriereRappel.ARRET);aller("2026-12-27T06:19:01Z");sonner();
        assertEquals("Fajr en commun dans 10 min",titre(vue()));assertEquals(Notification.GROUP_ALERT_ALL,vue().getGroupAlertBehavior());
        // Le réveil repoussé et un avertissement livrés ensemble : le réveil sonne, et porte l'avertissement.
        PriereRappel.regler(c,null);aller("2026-12-27T00:00:00Z");PriereRappel.regler(c,communApres(20,10));
        aller("2026-12-27T06:17:01Z");sonner();recevoir(PriereRappel.ENCORE);aller("2026-12-27T06:28:00Z");sonner();
        assertEquals("Fajr",titre(vue()));assertEquals("Dix minutes ont passé. Fajr en commun dans 9 min.",texte(vue()));
        assertTrue((vue().flags&Notification.FLAG_INSISTENT)!=0);
    }
    @Test public void unAppelAuSonChoisiJoueJusquAuBout() throws Exception{
        // Un enregistrement de trois minutes ; la prière en commun six ou douze minutes après l'appel, son rappel cinq minutes avant.
        for(int apres:new int[]{6,12}){
            PriereRappel.regler(c,null);aller("2026-12-27T00:00:00Z");
            PriereRappel.regler(c,communApres(apres,5).put("sons",new JSONArray(new String[]{"appel","","","",""})));
            PriereRappel.nouveauSon(c,"appel",Uri.parse("content://media/external_primary/audio/media/5"),"Mon adhan");
            PriereRappel.prefs(c).edit().putLong("duree_appel",180000).apply();
            aller("2026-12-27T06:17:01Z");sonner();assertEquals("Couper le son",String.valueOf(vue().actions[0].title));
            aller("2026-12-27T06:"+(12+apres)+":01Z");sonner();
            if(apres==6)assertEquals("il joue encore : l'avertissement se pose à côté",2,vues().length);
            else{assertEquals("il a fini","Fajr en commun dans 5 min",titre(vue()));assertEquals(Notification.GROUP_ALERT_ALL,vue().getGroupAlertBehavior());}
        }
    }
    @Test public void unRappelDUneAutreRubriqueNeCoupePasLeReveil() throws Exception{
        aller("2026-12-26T21:00:00Z");DouasRappel.avance=DolluRappel.avance=PriereRappel.avance;PriereRappel.regler(c,paquet("reveil",""));
        JSONArray jours=new JSONArray("[0,1,2,3,4,5,6]"),heures=new JSONArray("[\"06:18\",\"06:40\"]");
        DouasRappel.regler(c,new JSONArray().put(new JSONObject().put("id","fajr").put("vers","moment/fajr").put("titre","Fajr").put("texte","").put("jours",jours).put("heures",heures)));
        DolluRappel.regler(c,new JSONArray().put(new JSONObject().put("id","abcdef123456").put("titre","Recueil").put("jours",jours).put("heures",heures)));
        aller("2026-12-27T06:17:01Z");sonner();
        for(String h:new String[]{"06:18","06:40"}){
            aller("2026-12-27T"+h+":02Z");DouasRappel.avance=DolluRappel.avance=PriereRappel.avance;
            new DouasRappel().onReceive(c,new Intent(DouasRappel.SONNE));new DolluRappel().onReceive(c,new Intent(DolluRappel.SONNE));
            int autres=0;boolean reveil=false;
            for(StatusBarNotification v:vues()){
                if("priere".equals(v.getTag())){reveil=true;continue;}
                autres++;
                assertEquals(v.getTag()+" à "+h,h.equals("06:18")?Notification.GROUP_ALERT_SUMMARY:Notification.GROUP_ALERT_ALL,v.getNotification().getGroupAlertBehavior());
                assertEquals("l'heure affichée est celle du rappel",le("2026-12-27T"+h+":00Z"),v.getNotification().when);
            }
            assertEquals("le carnet et le Dollu sont montrés",2,autres);assertEquals(h.equals("06:18"),reveil);
            recevoir(PriereRappel.ARRET);
        }
        // Sans l'autorisation des alarmes exactes, Android livre tout ensemble, le carnet d'abord : le réveil passe devant, et n'est montré qu'une fois.
        m.cancelAll();ShadowAlarmManager.setCanScheduleExactAlarms(false);
        DouasRappel.regler(c,new JSONArray().put(new JSONObject().put("id","fajr").put("vers","moment/fajr").put("titre","Fajr").put("texte","").put("jours",jours).put("heures",new JSONArray("[\"06:15\"]"))));
        aller("2026-12-28T06:30:00Z");DouasRappel.avance=PriereRappel.avance;new DouasRappel().onReceive(c,new Intent(DouasRappel.SONNE));
        assertEquals(2,vues().length);
        for(StatusBarNotification v:vues())assertEquals(v.getTag(),"priere".equals(v.getTag())?Notification.GROUP_ALERT_ALL:Notification.GROUP_ALERT_SUMMARY,v.getNotification().getGroupAlertBehavior());
        for(StatusBarNotification v:vues())if("priere".equals(v.getTag()))m.cancel("priere",v.getId());
        sonner();for(StatusBarNotification v:vues())assertNotEquals("le réveil ne revient pas","priere",v.getTag());
        ShadowAlarmManager.setCanScheduleExactAlarms(true);
        // Une part de Khatm Kamil prise pendant le réveil : montrée, muette ; et sonore quand rien ne joue.
        for(boolean pendant:new boolean[]{true,false}){
            m.cancelAll();aller(pendant?"2026-12-29T06:17:01Z":"2026-12-29T09:00:00Z");if(pendant)sonner();
            shadowOf(Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(20));
            for(boolean demande:new boolean[]{false,true})KamilAvis.signaler(c,new JSONObject().put("c","ABC234").put("t","Un Kamil"),1,1,3,"Un lecteur","Juz 5",demande);
            int kamil=0;
            for(StatusBarNotification v:vues())if(!"priere".equals(v.getTag())){kamil++;if(pendant)assertEquals(v.getTag(),Notification.GROUP_ALERT_SUMMARY,v.getNotification().getGroupAlertBehavior());else if(v.getTag().endsWith(":prises"))assertEquals(Notification.GROUP_ALERT_ALL,v.getNotification().getGroupAlertBehavior());}
            assertEquals(2,kamil);
        }
    }
    @Test public void uneApplicationOublieeLeDitAvantQuAndroidNeLEndorme() throws Exception{
        // Le même jour, répété trois cents fois : la personne lit l'avis sans jamais ouvrir l'application.
        aller("2026-12-26T21:00:00Z");
        assertTrue(PriereRappel.regler(c,court("","appel").put("h",DAKAR+DAKAR.substring(90).repeat(300)).put("c","").put("commun",new JSONArray(new int[]{0,0,0,0,0})).put("lune","").put("mois",new JSONArray())));
        for(String j:new String[]{"2027-01-25","2027-03-04","2027-03-08","2027-03-20"}){
            aller(j+"T18:52:00Z");PriereRappel.prefs(c).edit().putLong("vu",le(j+"T18:00:00Z")).apply();m.cancelAll();sonner();
            assertEquals(j+" "+texte(vue()),j.compareTo("2027-03-06")>0,texte(vue()).endsWith(" · ouvre TURÂTH pour garder tes rappels"));
        }
        // Exemptée de cette mise en veille dans les réglages du téléphone, elle n'a rien à dire.
        shadowOf(c.getPackageManager()).setAutoRevokeWhitelisted(true);
        aller("2027-03-21T18:52:00Z");PriereRappel.prefs(c).edit().putLong("vu",le("2027-03-21T18:00:00Z")).apply();m.cancelAll();sonner();
        assertFalse(texte(vue()),texte(vue()).contains("ouvre TURÂTH"));
    }
    @Test public void lesMinutesAnnonceesSontCellesQuiRestent() throws Exception{
        aller("2026-12-27T04:00:00Z");PriereRappel.regler(c,paquet("",""));
        aller("2026-12-27T06:14:00Z");recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals("téléphone rallumé trois minutes avant","Fajr dans 3 min",titre(vue()));
        assertEquals("et l'avis s'efface à l'heure du Fajr",180000L,vue().getTimeoutAfter(),2000);
    }
    @Test public void unArretForceNEteintLesRappelsQueJusquALaProchaineOuverture() throws Exception{
        PriereRappel.regler(c,paquet("reveil","appel"));
        for(ShadowAlarmManager.ScheduledAlarm x:new ArrayList<>(shadowOf(a).getScheduledAlarms()))a.cancel(x.operation);
        assertEquals(0,prochaine());
        ecran("home");
        assertEquals("reposée avant que la page n'ait rien demandé",le("2026-12-26T14:05:00Z"),prochaine());assertNotNull(alarme(80));
        // Android n'avait pas encore livré l'appel de 18:49 : l'ouverture de l'application le montre, au lieu de l'oublier.
        aller("2026-12-26T18:52:00Z");ecran=null;ecran("home");
        assertEquals("Maghrib · 18:49",titre(vue()));assertEquals(le("2026-12-27T05:57:00Z"),prochaine());
    }
    @Test public void toutCouperFaitTaireCeQuiSonneEtLesDixMinutes() throws Exception{
        PriereRappel.regler(c,paquet("reveil","appel"));
        aller("2026-12-27T06:17:01Z");sonner();recevoir(PriereRappel.ENCORE);
        assertEquals(le("2026-12-27T06:27:01Z"),prochaine(),3000);
        // Un autre réglage, le réveil toujours choisi : les dix minutes restent dues.
        PriereRappel.regler(c,paquet("reveil",""));assertEquals(le("2026-12-27T06:27:01Z"),prochaine(),3000);
        JSONObject vide=paquet("","").put("avance",new JSONArray(new int[]{0,0,0,0,0})).put("commun",new JSONArray(new int[]{0,0,0,0,0}));
        PriereRappel.regler(c,vide);
        assertEquals("plus rien n'attend",0,prochaine());
        aller("2026-12-27T06:27:03Z");sonner();assertEquals(0,vues().length);
        aller("2026-12-27T00:00:00Z");PriereRappel.regler(c,paquet("reveil","appel"));
        aller("2026-12-27T06:17:01Z");sonner();assertEquals("Fajr · 06:17",titre(vue()));
        PriereRappel.regler(c,vide);assertEquals("le réveil qui sonne se tait",0,vues().length);
    }
    @Test public void avantAndroid12UnAppelProcheDuRappelPasseParLHorloge() throws Exception{
        int vrai=android.os.Build.VERSION.SDK_INT;
        JSONObject p=paquet("","appel").put("avance",new JSONArray(new int[]{0,0,0,5,0})).put("commun",new JSONArray(new int[]{0,0,0,0,0}));
        try{
            org.robolectric.util.ReflectionHelpers.setStaticField(android.os.Build.VERSION.class,"SDK_INT",30);
            aller("2026-12-26T18:30:00Z");PriereRappel.regler(c,p);
            assertNull("le rappel, plus de dix minutes après",alarme(75).getAlarmClockInfo());
            aller("2026-12-26T18:44:01Z");sonner();
            assertEquals(le("2026-12-26T18:49:00Z"),prochaine());assertNotNull("l'appel, cinq minutes après lui",alarme(75).getAlarmClockInfo());
        }finally{org.robolectric.util.ReflectionHelpers.setStaticField(android.os.Build.VERSION.class,"SDK_INT",vrai);}
        PriereRappel.programmer(c);assertNull("Android 12 et après n'en ont pas besoin",alarme(75).getAlarmClockInfo());
    }
    /** Android 12 refuse un avis dont le canal a un son disparu. */
    @org.robolectric.annotation.Implements(NotificationManager.class) public static class Android12 extends org.robolectric.shadows.ShadowNotificationManager{
        static boolean disparu;static int refus;
        @org.robolectric.annotation.RealObject NotificationManager vrai;
        @org.robolectric.annotation.Implementation @Override protected void notify(String tag,int id,Notification n){
            Uri u=vrai.getNotificationChannel(n.getChannelId()).getSound();
            if(disparu&&u!=null&&"media".equals(u.getAuthority())){refus++;throw new SecurityException("UID 10123 does not have permission to "+u);}
            super.notify(tag,id,n);
        }
    }
    @Test @Config(sdk=35,shadows=Android12.class) public void unSonEffaceDuTelephoneEstRemplaceEtLaPageLeDit() throws Exception{
        Android12.disparu=false;Android12.refus=0;
        org.robolectric.shadows.ShadowEnvironment.setExternalStorageState(android.os.Environment.MEDIA_MOUNTED);
        Robolectric.buildContentProvider(FauxSons.class).create("media");
        try(FileOutputStream o=new FileOutputStream(new File(c.getCacheDir(),"copie"))){o.write(new byte[9]);}
        ecran("prieres");
        PriereRappel.nouveauSon(c,"reveil",Uri.parse("content://media/external_primary/audio/media/7"),"Mon adhan");
        PriereRappel.regler(c,paquet("reveil",""));
        assertEquals("Mon adhan",op("etat").getJSONObject("reveil").getString("nom"));assertFalse(op("etat").getJSONObject("reveil").getBoolean("perdu"));
        assertTrue(new File(c.getCacheDir(),"copie").delete());Android12.disparu=true;
        aller("2026-12-27T06:17:01Z");sonner();
        assertEquals("Fajr · 06:17",titre(vue()));assertTrue((vue().flags&Notification.FLAG_INSISTENT)!=0);assertEquals("sans même être refusé",0,Android12.refus);
        assertEquals("le son d'alarme du téléphone",android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM),m.getNotificationChannel(vue().getChannelId()).getSound());
        JSONObject r=op("etat").getJSONObject("reveil");
        assertTrue(r.getBoolean("perdu"));assertFalse(r.getBoolean("mien"));
        assertFalse("un nouveau choix efface le mot",op("sondefaut","pour","reveil").getJSONObject("reveil").getBoolean("perdu"));
        // La carte n'est pas encore prête : le choix est gardé, et l'avis passe quand même, avec un autre son.
        PriereRappel.nouveauSon(c,"reveil",Uri.parse("content://media/external_primary/audio/media/8"),"Mon adhan");
        org.robolectric.shadows.ShadowEnvironment.setExternalStorageState(android.os.Environment.MEDIA_CHECKING);
        aller("2026-12-28T06:17:01Z");sonner();
        assertEquals("Fajr · 06:17",titre(vue()));assertEquals(1,Android12.refus);assertEquals(PriereRappel.AVANT,vue().getChannelId());
        assertTrue(PriereRappel.prefs(c).contains("son_reveil"));
        Android12.disparu=false;
    }

    /* ---- Le téléphone a redémarré dans la nuit et attend son code ---- */
    private void verrou(boolean oui){shadowOf(c.getSystemService(android.os.UserManager.class)).setUserUnlocked(!oui);}
    /** Avant le code, Android refuse les réglages ordinaires d'une application : seuls ceux mis à part se lisent. */
    private static final class SousCle extends android.content.ContextWrapper{
        SousCle(Context c){super(c);}
        @Override public android.content.SharedPreferences getSharedPreferences(String n,int m){
            if(!getSystemService(android.os.UserManager.class).isUserUnlocked())throw new IllegalStateException("SharedPreferences in credential encrypted storage are not available until after user is unlocked");
            return super.getSharedPreferences(n,m);
        }
    }
    private void veille(String action){new PriereVeille().onReceive(new SousCle(c),new Intent(c,PriereVeille.class).setAction(action));}
    @Test public void unTelephoneRedemarreLaNuitReveilleAvantSonCode() throws Exception{
        PriereRappel.regler(c,paquet("reveil","appel"));
        PriereRappel.nouveauSon(c,"reveil",Uri.parse("content://media/external_primary/audio/media/7"),"Mon adhan");PriereRappel.programmer(c);
        assertNull("rien de plus tant que le téléphone est ouvert",alarme(81));
        // Trois heures du matin : une mise à jour redémarre le téléphone. Android retire les alarmes, et garde les réglages sous clé.
        for(ShadowAlarmManager.ScheduledAlarm x:new ArrayList<>(shadowOf(a).getScheduledAlarms()))a.cancel(x.operation);
        aller("2026-12-27T03:00:00Z");verrou(true);
        try{PriereRappel.annee(new SousCle(c));fail("les réglages devraient être sous clé");}catch(IllegalStateException e){/* c'est bien le cas étudié */}
        c.sendBroadcast(new Intent(Intent.ACTION_LOCKED_BOOT_COMPLETED).setPackage(c.getPackageName()));shadowOf(Looper.getMainLooper()).idle();
        assertEquals("le récepteur du manifeste a été appelé",le("2026-12-27T06:17:00Z"),alarme(81).getTriggerAtMs());assertNotNull(alarme(81).getAlarmClockInfo());
        assertEquals(0,vues().length);
        aller("2026-12-27T06:17:01Z");veille(PriereVeille.SONNE);
        Notification n=vue();
        assertEquals("Fajr · 06:17",titre(n));assertEquals("sans la ville","Le temps commence",texte(n));assertTrue((n.flags&Notification.FLAG_INSISTENT)!=0);
        assertEquals("son fichier est sous clé : la sonnerie du téléphone",PriereVeille.SECOURS,n.getChannelId());
        assertEquals(AudioAttributes.USAGE_ALARM,m.getNotificationChannel(PriereVeille.SECOURS).getAudioAttributes().getUsage());
        assertEquals(PriereVeille.class.getName(),shadowOf(n.actions[1].actionIntent).getSavedIntent().getComponent().getClassName());
        assertEquals("le lendemain",le("2026-12-28T06:17:00Z"),alarme(81).getTriggerAtMs());
        // « Dans 10 min », toujours sans le code.
        veille(PriereRappel.ENCORE);assertEquals(0,vues().length);assertEquals(le("2026-12-27T06:27:01Z"),alarme(81).getTriggerAtMs(),3000);
        // Le code est donné : l'appel n'est pas répété, et les dix minutes restent dues.
        aller("2026-12-27T06:20:00Z");verrou(false);recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals(0,vues().length);assertNull(alarme(81));assertEquals(le("2026-12-27T06:27:01Z"),prochaine(),3000);
        aller("2026-12-27T06:27:05Z");sonner();assertEquals("Dix minutes ont passé.",texte(vue()));assertEquals("priere_reveil_1",vue().getChannelId());
        recevoir(PriereRappel.ARRET);assertEquals(le("2026-12-27T14:05:00Z"),prochaine());
    }
    @Test public void avantLeCodeSeulLeReveilSonneEtSeulementSIlEstChoisi() throws Exception{
        PriereRappel.regler(c,paquet("reveil",""));aller("2026-12-27T06:20:00Z");verrou(true);
        veille(Intent.ACTION_LOCKED_BOOT_COMPLETED);
        assertEquals("rallumé trois minutes après","Le temps a commencé",texte(vue()));
        assertEquals("avec le son du téléphone, son canal ordinaire suffit","priere_reveil",vue().getChannelId());
        veille(PriereRappel.ARRET);assertEquals(0,vues().length);
        veille(Intent.ACTION_LOCKED_BOOT_COMPLETED);assertEquals("un second redémarrage ne le répète pas",0,vues().length);
        // La personne a rendu ce rappel muet dans les réglages d'Android : il le reste, avant le code comme après.
        m.getNotificationChannel("priere_reveil").setSound(null,null);aller("2026-12-28T06:18:00Z");veille(PriereVeille.SONNE);
        assertEquals("priere_reveil",vue().getChannelId());veille(PriereRappel.ARRET);aller("2026-12-28T06:30:00Z");
        // Déverrouillé entre-temps : le bouton d'un avis d'avant le code agit encore, et rien ne sonne en double.
        verrou(false);veille(PriereVeille.SONNE);assertEquals(0,vues().length);
        PriereRappel.essayer(c,"reveil","Fajr","Un essai");veille(PriereRappel.ARRET);assertEquals(0,vues().length);
        // Sans l'autorisation des alarmes exactes, Android livre en retard : quarante minutes après, le réveil d'avant le code sonne encore.
        ShadowAlarmManager.setCanScheduleExactAlarms(false);verrou(true);aller("2026-12-28T23:00:00Z");veille(Intent.ACTION_LOCKED_BOOT_COMPLETED);
        aller("2026-12-29T06:57:00Z");veille(PriereVeille.SONNE);assertEquals("Fajr · 06:17",titre(vue()));veille(PriereRappel.ARRET);
        // Là où le Soleil se lève trois quarts d'heure après le Fajr, on n'annonce plus le début du temps une fois ce temps fini.
        for(String h:new String[]{"06:57","07:07"}){
            verrou(false);aller("2026-12-28T23:00:00Z");
            String court="";for(int k=0;k<DAKAR.length();k+=30)court+=DAKAR.substring(k,k+5)+Integer.toString(Integer.parseInt(DAKAR.substring(k,k+3),36)+45,36)+DAKAR.substring(k+3,k+5)+DAKAR.substring(k+10,k+30);
            assertTrue(PriereRappel.regler(c,paquet("reveil","").put("h",court+court.substring(90).repeat(10))));
            verrou(true);aller("2026-12-29T"+h+":00Z");veille(PriereVeille.SONNE);assertEquals(h,h.equals("06:57")?1:0,vues().length);m.cancelAll();
        }
        ShadowAlarmManager.setCanScheduleExactAlarms(true);verrou(false);
        // Le réveil n'est plus choisi : la copie est retirée, le téléphone redémarré reste silencieux.
        PriereRappel.regler(c,paquet("appel",""));verrou(true);aller("2026-12-29T06:18:00Z");veille(Intent.ACTION_LOCKED_BOOT_COMPLETED);
        assertEquals(0,vues().length);assertNull(alarme(81));verrou(false);
    }

    @Test public void telephoneEteintSeulCeQuiEstEncoreVraiEstMontre() throws Exception{
        PriereRappel.regler(c,paquet("appel","appel"));
        aller("2026-12-26T19:05:00Z");recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals("rallumé seize minutes après l'appel","Maghrib · 18:49",titre(vue()));
        m.cancelAll();recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals("un second redémarrage ne le répète pas",0,vues().length);
        aller("2026-12-27T09:00:00Z");recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals("rallumé trois heures après le Fajr : rien",0,vues().length);
        assertEquals(le("2026-12-27T14:05:00Z"),prochaine());
        // L'horloge reculée : rien ne sonne une seconde fois avant l'heure, et l'alarme suit la nouvelle heure.
        aller("2026-12-27T08:00:00Z");recevoir(Intent.ACTION_TIME_CHANGED);
        assertEquals(0,vues().length);assertEquals(le("2026-12-27T14:05:00Z"),prochaine());
    }

    @Test public void sansNotificationsRienNePlanteEtRienNEstRejoue() throws Exception{
        PriereRappel.regler(c,paquet("appel","appel"));
        shadowOf(m).setNotificationsEnabled(false);
        aller("2026-12-26T18:49:01Z");sonner();
        assertEquals(0,vues().length);assertEquals(le("2026-12-27T05:57:00Z"),prochaine());
        shadowOf(m).setNotificationsEnabled(true);sonner();
        assertEquals(0,vues().length);
        assertTrue("l'essai le dit",PriereRappel.essayer(c,"appel","Maghrib · 18:49","Un essai"));
        shadowOf(m).setNotificationsEnabled(false);
        assertFalse(PriereRappel.essayer(c,"appel","Maghrib · 18:49","Un essai"));
    }

    @Test public void uneNouvelleAnneeRemplaceLAncienneEtUneFausseEstRefusee() throws Exception{
        PriereRappel.regler(c,paquet("appel","appel"));
        assertFalse(PriereRappel.regler(c,paquet("appel","appel").put("h",DAKAR.substring(1))));
        assertFalse(PriereRappel.regler(c,paquet("appel","appel").put("v",2)));
        assertFalse(PriereRappel.regler(c,paquet("fort","appel")));
        assertEquals("l'ancienne reste",le("2026-12-26T14:05:00Z"),prochaine());
        // L'alarme a tardé, et l'application s'ouvre : l'appel dû est montré avant que les heures ne changent.
        aller("2026-12-26T18:52:00Z");
        assertTrue(PriereRappel.regler(c,paquet("","appel")));
        assertEquals("Maghrib · 18:49",titre(vue()));
        assertTrue(PriereRappel.regler(c,paquet("","")));
        assertEquals("l'appel que l'on coupe se tait",0,vues().length);
        assertEquals("restent l'avant-Fajr et la prière en commun",le("2026-12-27T05:57:00Z"),prochaine());
        assertTrue(PriereRappel.regler(c,null));
        assertEquals("tout arrêter retire l'alarme",0,prochaine());assertNull(alarme(80));assertEquals("et l'avis",0,vues().length);
        assertNull(PriereRappel.annee(c));
    }

    @Test public void aLaFinDeLAnneeDHeuresLAvisLeDit() throws Exception{
        PriereRappel.regler(c,court("appel","appel"));
        aller("2026-12-28T18:50:00Z");sonner();
        assertEquals("Maghrib · 18:50",titre(vue()));
        assertEquals("Le temps commence · Dakar · ouvre TURÂTH pour garder tes rappels",texte(vue()));
        assertEquals("plus rien ensuite",0,prochaine());
    }

    /* ---- Le widget, avec ses vrais dessins ---- */
    private FrameLayout poser(android.widget.RemoteViews v,int l,int h){
        FrameLayout f=new FrameLayout(c);
        View w=v.apply(c,f);f.addView(w,new FrameLayout.LayoutParams(-1,-1));
        dessiner(f,l,h);
        return f;
    }
    private void dessiner(View f,int l,int h){
        float d=c.getResources().getDisplayMetrics().density;
        f.measure(View.MeasureSpec.makeMeasureSpec((int)(l*d),View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec((int)(h*d),View.MeasureSpec.EXACTLY));
        f.layout(0,0,f.getMeasuredWidth(),f.getMeasuredHeight());
        shadowOf(Looper.getMainLooper()).idle();
        f.measure(View.MeasureSpec.makeMeasureSpec((int)(l*d),View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec((int)(h*d),View.MeasureSpec.EXACTLY));
        f.layout(0,0,f.getMeasuredWidth(),f.getMeasuredHeight());
    }
    private void photo(View f,String nom) throws Exception{
        Bitmap b=Bitmap.createBitmap(f.getWidth(),f.getHeight(),Bitmap.Config.ARGB_8888);
        f.draw(new Canvas(b));
        String vert=Integer.toHexString(b.getPixel(b.getWidth()/2,2));
        assertNotEquals("le fond est dessiné","0",vert);
        String d=System.getProperty("photos");
        if(d!=null)try(FileOutputStream o=new FileOutputStream(new File(d,nom+".png"))){b.compress(Bitmap.CompressFormat.PNG,100,o);}
    }
    private static String dit(View f,int id){return String.valueOf(((TextView)f.findViewById(id)).getText());}
    /** Rien n'est coupé : chaque ligne tient dans sa place, et chaque étage la montre entière, jusqu'au bord du widget. */
    private final List<String> coupes=new ArrayList<>();
    private void tient(String ou,View f,int... ids){
        for(int id:ids){
            TextView t=f.findViewById(id);
            if(t.getLayout().getLineCount()!=1||t.getLayout().getEllipsisCount(0)!=0||t.getLayout().getLineWidth(0)>t.getWidth()-t.getPaddingLeft()-t.getPaddingRight()+1)coupes.add(ou+" : « "+t.getText()+" » ne tient pas en largeur");
            int haut=t.getTop(),bas=t.getTop()+Math.max(t.getHeight(),t.getLayout().getHeight());
            for(View v=(View)t.getParent();;v=(View)v.getParent()){
                if(haut<0||bas>v.getHeight()){coupes.add(ou+" : « "+t.getText()+" » coupé en hauteur, "+haut+" à "+bas+" dans "+v.getHeight());break;}
                if(v==f)break;
                haut+=v.getTop();bas+=v.getTop();
            }
        }
    }

    @Test @Config(qualifiers="w411dp-h914dp-xxhdpi") public void leWidgetMontreLaProchainePriereEtLesHeuresDuJour() throws Exception{
        PriereRegles.Annee an=PriereRappel.lire(court("",""));
        long midi=le("2026-12-26T17:36:56Z");
        int[] deux={R.id.priere_nom,R.id.priere_heure,R.id.priere_reste};
        int[] cinq={R.id.priere_nom0,R.id.priere_nom1,R.id.priere_nom2,R.id.priere_nom3,R.id.priere_nom4,R.id.priere_heure0,R.id.priere_heure1,R.id.priere_heure2,R.id.priere_heure3,R.id.priere_heure4};
        // Des noms longs, en wolof, dans la plus petite place de chaque dessin ; puis les noms courts dans une place ordinaire.
        PriereRegles.Annee wo=PriereRappel.lire(court("","").put("lieu","Saint-Louis du Sénégal").put("noms",new JSONArray(new String[]{"Fajar","Tisbaar","Tàkkusaan","Timis","Gee"})));
        for(int k=0;k<PriereWidget.DESSINS.length;k++){
            int d=PriereWidget.DESSINS[k],l=PriereWidget.TAILLES[k][0],h=PriereWidget.TAILLES[k][1];
            FrameLayout f=poser(PriereWidget.vue(c,wo,le("2026-12-26T14:36:56Z"),d),l,h);
            photo(f,"widget-"+k+"-serre");
            tient("serré "+k,f,deux);if(k>0)tient("serré "+k,f,cinq);
            assertEquals("Tàkkusaan",dit(f,R.id.priere_nom));
            int[][] place={{180,56},{340,90},{340,130},{340,190}};
            f=poser(PriereWidget.vue(c,an,midi,d),place[k][0],place[k][1]);
            photo(f,"widget-"+k);
            tient("aisé "+k,f,deux);if(k>0)tient("aisé "+k,f,cinq);
            assertEquals("Maghrib",dit(f,R.id.priere_nom));assertEquals("18:49",dit(f,R.id.priere_heure));assertEquals("dans 1:12:04",dit(f,R.id.priere_reste));
            if(k>1){tient("lieu "+k,f,R.id.priere_lieu);assertEquals("Dakar · 16 Rajab",dit(f,R.id.priere_lieu));}
            if(k>0)assertEquals("06:16 13:12 16:24 18:49 20:01",dit(f,R.id.priere_heure0)+" "+dit(f,R.id.priere_heure1)+" "+dit(f,R.id.priere_heure2)+" "+dit(f,R.id.priere_heure3)+" "+dit(f,R.id.priere_heure4));
            assertEquals("Android 8 à 11 : le même choix, à la main",d,PriereWidget.dessin(l,h));
        }
        assertEquals(PriereWidget.DESSINS[0],PriereWidget.dessin(400,60));assertEquals(PriereWidget.DESSINS[1],PriereWidget.dessin(255,300));
        // La plus grande police du téléphone : tout reste entier, dans la plus petite place de chaque dessin.
        for(float e:new float[]{1.3f,2f}){
            RuntimeEnvironment.setFontScale(e);
            for(int k=0;k<4;k++){
                FrameLayout f=poser(PriereWidget.vue(c,an,midi,PriereWidget.DESSINS[k]),PriereWidget.TAILLES[k][0],PriereWidget.TAILLES[k][1]);
                photo(f,"widget-"+k+"-police"+(int)(e*100));
                tient("police "+e+" "+k,f,deux);if(k>0)tient("police "+e+" "+k,f,cinq);
            }
        }
        RuntimeEnvironment.setFontScale(1f);
        // Sans alarme exacte, la peinture peut tarder : pas de compte à rebours qui pourrait mentir.
        int grand=R.layout.priere_widget;
        ShadowAlarmManager.setCanScheduleExactAlarms(false);
        FrameLayout f=poser(PriereWidget.vue(c,an,midi,grand),320,130);
        assertEquals(View.GONE,f.findViewById(R.id.priere_reste).getVisibility());
        // Après l'Isha : le Fajr de demain, avec les heures et la date de demain.
        f=poser(PriereWidget.vue(c,an,le("2026-12-26T21:00:00Z"),grand),320,130);
        assertEquals("Dakar · 17 Rajab",dit(f,R.id.priere_lieu));assertEquals("Fajr",dit(f,R.id.priere_nom));assertEquals("06:17",dit(f,R.id.priere_heure));
        // Un mois dont le premier jour n'est pas sûr : la date porte le signe des heures estimées.
        PriereRegles.Annee doute=PriereRappel.lire(court("","").put("lune","fjgjhjij"));
        f=poser(PriereWidget.vue(c,doute,midi,grand),320,130);assertEquals("Dakar · ≈ 16 Rajab",dit(f,R.id.priere_lieu));tient("date à un jour près",f,R.id.priere_lieu);
        // Aucune ville, ou une année finie.
        for(int d:PriereWidget.DESSINS){
            f=poser(PriereWidget.vue(c,null,0,d),340,130);assertEquals("Choisis ta ville",dit(f,R.id.priere_nom));tient("vide "+d,f,R.id.priere_nom);
            if(d!=R.layout.priere_widget_petit)assertEquals(View.GONE,f.findViewById(R.id.priere_rangee).getVisibility());
        }
        photo(f,"widget-vide");
        f=poser(PriereWidget.vue(c,an,le("2027-06-01T00:00:00Z"),grand),320,130);assertEquals("Ouvre TURÂTH",dit(f,R.id.priere_nom));
        // L'aperçu de la liste des widgets d'Android.
        View apercu=LayoutInflater.from(c).inflate(R.layout.priere_widget_apercu,new FrameLayout(c),false);
        dessiner(apercu,320,130);photo(apercu,"widget-apercu");
        // Le signe de la barre d'état.
        android.graphics.drawable.Drawable d=c.getDrawable(R.drawable.priere_avis);
        Bitmap b=Bitmap.createBitmap(192,192,Bitmap.Config.ARGB_8888);Canvas k=new Canvas(b);k.drawColor(0xFF0E4D36);d.setBounds(12,12,180,180);d.draw(k);
        if(System.getProperty("photos")!=null)try(FileOutputStream o=new FileOutputStream(new File(System.getProperty("photos"),"signe.png"))){b.compress(Bitmap.CompressFormat.PNG,100,o);}
        assertEquals("rien n'est coupé","[]",coupes.toString());
    }

    @Test public void leWidgetPoseSurLAccueilSuitLesHeuresEtSeRepeintALaPriereSuivante() throws Exception{
        AppWidgetManager w=c.getSystemService(AppWidgetManager.class);
        AppWidgetProviderInfo info=null;
        for(AppWidgetProviderInfo i:w.getInstalledProviders())if(i.provider.getClassName().equals(PriereWidget.class.getName()))info=i;
        assertEquals("rien n'est posé : rien n'est peint",0,PriereWidget.poses(c).length);
        PriereRappel.regler(c,paquet("",""));
        assertNull(alarme(79));
        int id=shadowOf(w).createWidget(PriereWidget.class,R.layout.priere_widget);
        if(info==null){ComponentName moi=new ComponentName(c,PriereWidget.class);shadowOf(w).bindAppWidgetId(id,moi);}
        assertEquals(1,PriereWidget.poses(c).length);
        PriereWidget.peindre(c);
        assertEquals("Dhuhr",dit(shadowOf(w).getViewFor(id),R.id.priere_nom));
        ShadowAlarmManager.ScheduledAlarm t=alarme(79);
        assertEquals(le("2026-12-26T13:12:00Z"),t.getTriggerAtMs());assertEquals("la peinture n'éveille pas le téléphone",AlarmManager.RTC,t.getType());
        aller("2026-12-26T13:12:01Z");
        t.operation.send();shadowOf(Looper.getMainLooper()).idle();
        assertEquals("Asr",dit(shadowOf(w).getViewFor(id),R.id.priere_nom));
        // Un autre réglage dans l'application : le widget suit tout de suite.
        PriereRappel.regler(c,paquet("","").put("noms",new JSONArray(new String[]{"Fajar","Tisbaar","Tàkkusaan","Timis","Gee"})));
        assertEquals("Tàkkusaan",dit(shadowOf(w).getViewFor(id),R.id.priere_nom));
        Intent ouvre=shadowOf(PriereRappel.ouvrir(c)).getSavedIntent();
        assertEquals("#prieres",PrierePont.vise(ouvre,""));
    }

    @Test public void unReveilRenduSilencieuxLeResteAvantLeCode() throws Exception{
        // Un son choisi, puis le canal passé sur « Silencieux » d'un appui long : le canal de secours ne doit pas sonner à sa place.
        aller("2026-12-26T21:00:00Z");PriereRappel.regler(c,paquet("reveil",""));
        PriereRappel.nouveauSon(c,"reveil",Uri.parse("content://media/external_primary/audio/media/7"),"Mon adhan");PriereRappel.programmer(c);
        String canal=PriereRappel.canal(c,"reveil");m.getNotificationChannel(canal).setImportance(NotificationManager.IMPORTANCE_LOW);
        verrou(true);aller("2026-12-27T03:00:00Z");veille(Intent.ACTION_LOCKED_BOOT_COMPLETED);
        aller("2026-12-27T06:17:01Z");veille(PriereVeille.SONNE);
        assertEquals("Fajr · 06:17",titre(vue()));assertEquals(canal,vue().getChannelId());assertNull(m.getNotificationChannel(PriereVeille.SECOURS));
        verrou(false);
    }

    /* ---- Le pont : ce que la page peut demander, et d'où ---- */
    private MainActivity ecran;
    private WebView web;
    private PrierePont pont;
    private void ouvrir(String adresse){
        if(ecran==null){ecran=Robolectric.buildActivity(MainActivity.class).setup().get();web=new WebView(ecran);pont=new PrierePont(ecran,web);pont.install();}
        web.loadUrl(adresse);
    }
    private void ecran(String fragment){ouvrir(ICI+"/assets/www/index.html#"+fragment);}
    private JSONObject dire(String json,String origine,boolean cadre) throws Exception{
        recus.clear();
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(json),Uri.parse(origine),cadre,page);
        shadowOf(Looper.getMainLooper()).idle();
        return recus.isEmpty()?null:new JSONObject(recus.get(recus.size()-1));
    }
    private JSONObject dire(String json) throws Exception{return dire(json,ICI,true);}
    private JSONObject op(String nom) throws Exception{return dire(new JSONObject().put("i",9).put("op",nom).toString());}
    private JSONObject op(String nom,String k,Object v) throws Exception{return dire(new JSONObject().put("i",9).put("op",nom).put(k,v).toString());}
    /** L'écran d'Android ouvert ensuite, hors la question d'autorisation elle-même. */
    private Intent parti(){
        Intent i=shadowOf(ecran).getNextStartedActivity();
        while(i!=null&&"android.content.pm.action.REQUEST_PERMISSIONS".equals(i.getAction()))i=shadowOf(ecran).getNextStartedActivity();
        return i;
    }

    @Test public void lesHeuresSeReglentDePartoutLesQuestionsSeulementDepuisLesPrieres() throws Exception{
        shadowOf(c).denyPermissions(Manifest.permission.POST_NOTIFICATIONS);
        ecran("home");
        JSONObject r=op("regler","p",paquet("appel","appel"));
        assertTrue(r.getBoolean("ok"));assertFalse("pas encore autorisées, et la page le sait",r.getBoolean("permis"));assertTrue(r.getBoolean("exact"));
        assertEquals("ce qui sonnera ensuite",le("2026-12-26T14:05:00Z"),r.getJSONObject("suite").getLong("t"));assertEquals("Dhuhr en commun dans 10 min",r.getJSONObject("suite").getString("titre"));
        for(String o:new String[]{"permis","exact","canal","batterie","son","sondefaut","essayer","taire","widget"})assertEquals(o,"ecran",op(o).getString("e"));
        assertEquals("garder l'écran allumé non plus","ecran",op("veille","oui",true).getString("e"));
        assertTrue("mais le laisser s'éteindre, toujours",op("veille","oui",false).getBoolean("ok"));
        assertNull(parti());assertNull(shadowOf(ecran).getLastRequestedPermission());
        assertEquals("un paquet faux est refusé","paquet",op("regler","p",new JSONObject().put("v",1)).getString("e"));
        assertEquals("une demande sans paquet ne coupe pas les rappels","paquet",op("regler").getString("e"));
        assertEquals(le("2026-12-26T14:05:00Z"),prochaine());

        ecran("prieres");
        assertNull("la réponse attend le choix de la personne",op("permis"));
        assertEquals(Manifest.permission.POST_NOTIFICATIONS,shadowOf(ecran).getLastRequestedPermission().requestedPermissions[0]);
        shadowOf(c).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        recus.clear();pont.permission(94);shadowOf(Looper.getMainLooper()).idle();assertEquals("la réponse d'une autre rubrique",0,recus.size());
        pont.permission(95);shadowOf(Looper.getMainLooper()).idle();
        assertTrue(new JSONObject(recus.get(0)).getBoolean("permis"));assertEquals(9,new JSONObject(recus.get(0)).getInt("i"));
        pont.permission(95);shadowOf(Looper.getMainLooper()).idle();assertEquals("une seule réponse par demande",1,recus.size());

        ShadowAlarmManager.setCanScheduleExactAlarms(false);
        r=op("exact");assertFalse(r.getBoolean("exact"));
        Intent i=parti();assertEquals(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,i.getAction());assertEquals("package:"+c.getPackageName(),i.getDataString());
        ShadowAlarmManager.setCanScheduleExactAlarms(true);
        assertTrue(op("exact").getBoolean("exact"));assertNull("déjà autorisées : rien à ouvrir",parti());
        op("canal","pour","reveil");i=parti();
        assertEquals(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS,i.getAction());assertEquals("priere_reveil",i.getStringExtra(Settings.EXTRA_CHANNEL_ID));
        op("batterie");assertEquals(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,parti().getAction());
        assertTrue(op("veille","oui",true).getBoolean("ok"));assertTrue((ecran.getWindow().getAttributes().flags&WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)!=0);
        ecran("home");op("veille","oui",false);assertEquals(0,ecran.getWindow().getAttributes().flags&WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ecran("prieres");
        assertTrue(dire("{\"i\":3,\"op\":\"essayer\",\"son\":\"reveil\",\"titre\":\"Fajr · 06:16\",\"texte\":\"Un essai\"}").getBoolean("ok"));
        assertEquals("Fajr · 06:16",titre(vue()));
        assertTrue(op("taire").getBoolean("ok"));assertEquals(0,vues().length);
        assertEquals("bad",op("essayer","son","fort").getString("e"));assertEquals("bad",op("autre").getString("e"));
        // « p » à null : tout arrêter.
        assertTrue(dire("{\"i\":4,\"op\":\"regler\",\"p\":null}").getBoolean("ok"));assertEquals(0,prochaine());
        assertFalse(op("etat").has("suite"));
    }

    @Test public void laPageSaitCeQuiNeSEntendraPas() throws Exception{
        AudioManager son=c.getSystemService(AudioManager.class);
        son.setRingerMode(AudioManager.RINGER_MODE_NORMAL);
        for(int x:new int[]{AudioManager.STREAM_NOTIFICATION,AudioManager.STREAM_ALARM})son.setStreamVolume(x,5,0);
        PriereRappel.regler(c,paquet("reveil","appel"));
        ecran("prieres/reglages");JSONObject r=op("etat");
        assertFalse(r.getBoolean("silence"));assertFalse(r.getBoolean("sourd"));assertFalse(r.getJSONObject("appel").getBoolean("coupe"));
        assertTrue("endormie au bout de trois mois sans ouvrir, sauf si la personne l'en dispense",r.getBoolean("dort"));
        shadowOf(c.getPackageManager()).setAutoRevokeWhitelisted(true);assertFalse(op("etat").getBoolean("dort"));
        // Le volume des notifications à zéro : l'appel ne s'entend pas, le réveil si.
        son.setStreamVolume(AudioManager.STREAM_NOTIFICATION,0,0);r=op("etat");assertTrue(r.getBoolean("silence"));assertFalse(r.getBoolean("sourd"));
        son.setStreamVolume(AudioManager.STREAM_NOTIFICATION,5,0);assertFalse(op("etat").getBoolean("silence"));
        son.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);assertTrue(op("etat").getBoolean("silence"));son.setRingerMode(AudioManager.RINGER_MODE_NORMAL);
        son.setStreamVolume(AudioManager.STREAM_ALARM,0,0);r=op("etat");assertTrue("même le réveil du Fajr se tairait",r.getBoolean("sourd"));assertFalse(r.getBoolean("silence"));
        son.setStreamVolume(AudioManager.STREAM_ALARM,5,0);
        // « Ne pas déranger » : l'appel se tait ; le silence total tait aussi les alarmes.
        shadowOf(m).setNotificationPolicyAccessGranted(true);
        m.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);r=op("etat");assertTrue(r.getBoolean("silence"));assertFalse(r.getBoolean("sourd"));
        m.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_NONE);assertTrue(op("etat").getBoolean("sourd"));
        m.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);r=op("etat");assertFalse(r.getBoolean("silence")||r.getBoolean("sourd"));
        // « Silencieux », choisi d'un appui long sur un avis : Android garde le son du canal, et ne le joue plus.
        for(int v:new int[]{NotificationManager.IMPORTANCE_LOW,NotificationManager.IMPORTANCE_NONE}){
            m.getNotificationChannel("priere_appel").setImportance(v);r=op("etat");
            assertTrue(r.getJSONObject("appel").getBoolean("coupe"));assertFalse(r.getJSONObject("reveil").getBoolean("coupe"));
        }
    }

    /** Écran éteint pendant que le GPS cherche : la recherche s'arrête, puis reprend, et la page reçoit la position. */
    @Test public void lEcranEteintNeFaitPasPerdreLaPositionDemandee() throws Exception{
        shadowOf(c).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION);
        LocationManager l=(LocationManager)c.getSystemService(Context.LOCATION_SERVICE);shadowOf(l).setProviderEnabled(LocationManager.GPS_PROVIDER,true);
        ecran=Robolectric.buildActivity(MainActivity.class).setup().get();web=new WebView(ecran);web.loadUrl(ICI+"/assets/www/index.html#prieres");
        QiblaSensors q=new QiblaSensors(ecran,web);q.install();
        dire("{\"action\":\"locate\"}");assertEquals(1,shadowOf(l).getRequestLocationUpdateListeners().size());
        q.pause();assertEquals("écran éteint, le GPS se repose",0,shadowOf(l).getRequestLocationUpdateListeners().size());
        q.resume();assertEquals(1,shadowOf(l).getRequestLocationUpdateListeners().size());
        recus.clear();
        Location x=new Location(LocationManager.GPS_PROVIDER);x.setLatitude(14.69);x.setLongitude(-17.45);x.setAccuracy(12);x.setTime(System.currentTimeMillis());
        shadowOf(l).simulateLocation(x);shadowOf(Looper.getMainLooper()).idle();
        assertTrue(String.valueOf(recus),recus.size()>0&&recus.get(recus.size()-1).contains("14.69"));
        // Une position précise reçue, la recherche est finie : rien ne reprend au prochain retour.
        q.pause();q.resume();assertEquals(0,shadowOf(l).getRequestLocationUpdateListeners().size());
        // Partie ailleurs entre-temps, la personne ne cherche plus : rien ne repart, même quand elle revient aux prières.
        dire("{\"action\":\"locate\"}");q.pause();
        for(String ou:new String[]{"quran","prieres"}){web.loadUrl(ICI+"/assets/www/index.html#"+ou);q.resume();assertEquals(ou,0,shadowOf(l).getRequestLocationUpdateListeners().size());}
    }

    @Test public void uneNotificationRefuseeDeuxFoisMeneAuxReglages() throws Exception{
        shadowOf(c).denyPermissions(Manifest.permission.POST_NOTIFICATIONS);
        ecran("prieres");
        assertNull(op("permis"));pont.permission(95);shadowOf(Looper.getMainLooper()).idle();
        assertNull("la première fois, Android pose sa question",parti());
        assertFalse(op("permis").getBoolean("permis"));
        assertEquals("ensuite, il ne la pose plus : ses réglages s'ouvrent",Settings.ACTION_APP_NOTIFICATION_SETTINGS,parti().getAction());
    }

    @Test public void uneAutrePageNePeutRienRegler() throws Exception{
        String bon=new JSONObject().put("i",1).put("op","regler").put("p",paquet("appel","appel")).toString();
        for(String u:new String[]{"https://exemple.org/assets/www/index.html#prieres",ICI+"/assets/www/index.html.autre#prieres",ICI+"/assets/www/autre.html#prieres"}){ouvrir(u);assertEquals(u,"ecran",dire(bon).getString("e"));}
        ecran("prieres");
        assertNull(dire(bon,"https://exemple.org",true));assertNull(dire(bon,ICI,false));assertNull(dire("pas du json"));assertNull(dire("x".repeat(70000)));
        assertEquals(0,prochaine());
        pont.close();assertNull("l'application fermée, le pont ne répond plus",dire(bon));
    }

    @Test public void leSonChoisiEstRangeParmiLesSonsDuTelephone() throws Exception{
        ecran("prieres");
        assertFalse(op("etat").getJSONObject("appel").getBoolean("mien"));
        assertNull(op("son","pour","appel"));
        Intent i=parti();assertEquals(Intent.ACTION_OPEN_DOCUMENT,i.getAction());assertEquals("audio/*",i.getType());
        assertEquals("audio/*",i.getType());assertEquals("un choix à la fois","occupe",op("son","pour","appel").getString("e"));
        assertFalse("un résultat pour une autre rubrique passe son chemin",pont.resultat(41,Activity.RESULT_OK,null));
        recus.clear();assertTrue(pont.resultat(96,Activity.RESULT_CANCELED,null));shadowOf(Looper.getMainLooper()).idle();
        assertEquals("rien",new JSONObject(recus.get(0)).getString("e"));
        assertTrue("un second résultat est sans effet",pont.resultat(96,Activity.RESULT_OK,null));

        Uri u=Uri.parse("content://essai/appel.mp3");byte[] son=new byte[50000];son[7]=3;
        shadowOf(c.getContentResolver()).registerInputStream(u,new ByteArrayInputStream(son));
        org.robolectric.shadows.ShadowMimeTypeMap.reset();
        Robolectric.buildContentProvider(FauxFichiers.class).create("essai");
        FauxSons sons=Robolectric.buildContentProvider(FauxSons.class).create("media").get();
        ShadowMediaMetadataRetriever.addMetadata(DataSource.toDataSource(c,u),MediaMetadataRetriever.METADATA_KEY_DURATION,"180000");
        op("son","pour","appel");parti();
        recus.clear();pont.resultat(96,Activity.RESULT_OK,new Intent().setData(u));
        for(int k=0;k<100&&recus.isEmpty();k++){Thread.sleep(30);shadowOf(Looper.getMainLooper()).idle();}
        JSONObject r=new JSONObject(recus.get(0));
        assertTrue(recus.get(0),r.getBoolean("ok"));
        assertEquals("Mon adhan",r.getJSONObject("appel").getString("nom"));assertTrue(r.getJSONObject("appel").getBoolean("mien"));assertFalse(r.getJSONObject("reveil").getBoolean("mien"));
        assertEquals(50000,new File(c.getCacheDir(),"copie").length());
        assertEquals("rangé avec les sons de notification","Notifications/TURATH",sons.valeurs.getAsString("relative_path"));
        assertEquals("un nouveau son, un nouveau canal",1,PriereRappel.prefs(c).getInt("n_appel",0));
        assertNull(m.getNotificationChannel("priere_appel"));
        assertEquals("content://media/external_primary/audio/media/7",m.getNotificationChannel("priere_appel_1").getSound().toString());
        // L'avis utilise ce canal, et un bouton coupe un son qui peut durer.
        PriereRappel.regler(c,paquet("appel","appel"));aller("2026-12-26T18:49:01Z");sonner();
        assertEquals("priere_appel_1",vue().getChannelId());assertEquals("Couper le son",String.valueOf(vue().actions[0].title));
        // Retour au son du téléphone : la copie est retirée.
        r=op("sondefaut","pour","appel");assertFalse(r.getJSONObject("appel").getBoolean("mien"));assertTrue(sons.efface);
        assertEquals("priere_appel_2",PriereRappel.canal(c,"appel"));

        // Un fichier trop long, ou qui n'est pas un son, est refusé.
        ShadowMediaMetadataRetriever.addMetadata(DataSource.toDataSource(c,u),MediaMetadataRetriever.METADATA_KEY_DURATION,"3600000");
        op("son","pour","reveil");recus.clear();pont.resultat(96,Activity.RESULT_OK,new Intent().setData(u));
        for(int k=0;k<100&&recus.isEmpty();k++){Thread.sleep(30);shadowOf(Looper.getMainLooper()).idle();}
        assertEquals("long",new JSONObject(recus.get(0)).getString("e"));
        fichiersType="application/pdf";
        op("son","pour","reveil");recus.clear();pont.resultat(96,Activity.RESULT_OK,new Intent().setData(u));
        for(int k=0;k<100&&recus.isEmpty();k++){Thread.sleep(30);shadowOf(Looper.getMainLooper()).idle();}
        assertEquals("type",new JSONObject(recus.get(0)).getString("e"));
        fichiersType="audio/mpeg";
    }
    @Test public void unSonVenuDUnNuageGardeSonExtensionEtUnChoixInterrompuNEstPasPerdu() throws Exception{
        ecran("prieres/reglages");
        Uri u=Uri.parse("content://essai/appel.m4a");
        shadowOf(c.getContentResolver()).registerInputStream(u,new ByteArrayInputStream(new byte[900]));
        org.robolectric.shadows.ShadowMimeTypeMap types=shadowOf(android.webkit.MimeTypeMap.getSingleton());
        org.robolectric.shadows.ShadowMimeTypeMap.reset();types.addExtensionMimeTypeMapping("m4a","audio/mp4");
        Robolectric.buildContentProvider(FauxFichiers.class).create("essai");
        FauxSons sons=Robolectric.buildContentProvider(FauxSons.class).create("media").get();
        ShadowMediaMetadataRetriever.addMetadata(DataSource.toDataSource(c,u),MediaMetadataRetriever.METADATA_KEY_DURATION,"180000");
        fichiersType="audio/x-m4a";fichiersNom="Adhan de Touba.m4a";
        try{
            op("son","pour","reveil");parti();
            // Pendant le choix, Android ferme l'application et la refait : le nouveau pont n'attendait rien, mais le son est gardé.
            pont=new PrierePont(ecran,web);pont.install();recus.clear();
            assertTrue(pont.resultat(96,Activity.RESULT_OK,new Intent().setData(u)));
            for(int k=0;k<100&&!PriereRappel.prefs(c).contains("son_reveil");k++){Thread.sleep(30);shadowOf(Looper.getMainLooper()).idle();}
            assertEquals("Adhan de Touba",PriereRappel.prefs(c).getString("nom_reveil",null));assertFalse(PriereRappel.prefs(c).contains("son_appel"));
            assertEquals("TURATH Adhan de Touba.m4a",sons.valeurs.getAsString("_display_name"));assertEquals("audio/mp4",sons.valeurs.getAsString("mime_type"));assertEquals("Adhan de Touba",sons.valeurs.getAsString("title"));
            assertTrue("le même résultat, une seconde fois, est sans effet",pont.resultat(96,Activity.RESULT_OK,new Intent().setData(u)));
            assertEquals(1,PriereRappel.prefs(c).getInt("n_reveil",0));
        }finally{fichiersType="audio/mpeg";fichiersNom="Mon adhan.mp3";}
    }
    static String fichiersType="audio/mpeg",fichiersNom="Mon adhan.mp3";
    /** Le fichier choisi par la personne, et l'étagère des sons du téléphone. */
    static class FauxFichiers extends android.content.ContentProvider{
        @Override public boolean onCreate(){return true;}
        @Override public android.database.Cursor query(Uri u,String[] p,String s,String[] a,String o){
            android.database.MatrixCursor k=new android.database.MatrixCursor(new String[]{"_display_name","_size"});k.addRow(new Object[]{fichiersNom,50000});return k;
        }
        @Override public String getType(Uri u){return fichiersType;}
        @Override public Uri insert(Uri u,android.content.ContentValues v){return null;}
        @Override public int delete(Uri u,String s,String[] a){return 0;}
        @Override public int update(Uri u,android.content.ContentValues v,String s,String[] a){return 0;}
    }
    static class FauxSons extends FauxFichiers{
        android.content.ContentValues valeurs;boolean efface=false;
        @Override public android.database.Cursor query(Uri u,String[] p,String s,String[] a,String o){return null;}
        @Override public Uri insert(Uri u,android.content.ContentValues v){valeurs=new android.content.ContentValues(v);return Uri.parse("content://media/external_primary/audio/media/7");}
        @Override public int delete(Uri u,String s,String[] a){efface=true;return 1;}
        @Override public android.os.ParcelFileDescriptor openFile(Uri u,String mode) throws java.io.FileNotFoundException{
            return android.os.ParcelFileDescriptor.open(new File(getContext().getCacheDir(),"copie"),android.os.ParcelFileDescriptor.parseMode(mode.contains("w")?"rwt":"r"));
        }
    }
    @Test public void lesRecepteursSontDansLeManifeste() throws Exception{
        PackageManager p=c.getPackageManager();
        assertFalse(p.getReceiverInfo(new ComponentName(c,PriereRappel.class),0).exported);
        assertFalse(p.getReceiverInfo(new ComponentName(c,PriereWidget.class),0).exported);
        android.content.pm.ActivityInfo v=p.getReceiverInfo(new ComponentName(c,PriereVeille.class),PackageManager.MATCH_DIRECT_BOOT_AWARE|PackageManager.MATCH_DIRECT_BOOT_UNAWARE);
        assertFalse(v.exported);assertTrue("le seul qui tourne avant le code",v.directBootAware);
        assertFalse(p.getReceiverInfo(new ComponentName(c,PriereRappel.class),PackageManager.MATCH_DIRECT_BOOT_AWARE|PackageManager.MATCH_DIRECT_BOOT_UNAWARE).directBootAware);
        for(String x:new String[]{Intent.ACTION_BOOT_COMPLETED,Intent.ACTION_MY_PACKAGE_REPLACED,Intent.ACTION_TIME_CHANGED,Intent.ACTION_TIMEZONE_CHANGED,AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED})
            assertTrue(x,p.queryBroadcastReceivers(new Intent(x).setPackage(c.getPackageName()),0).stream().anyMatch(r->r.activityInfo.name.equals(PriereRappel.class.getName())));
    }
}
