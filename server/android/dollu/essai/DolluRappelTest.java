package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlarmManager;

/** Les rappels du Dollu sur un vrai Android 15 : l'alarme, la notification, ce qu'elle ouvre. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class DolluRappelTest {
    private static final String ID="k9x2ab77cd12";
    private Context c;
    private NotificationManager m;
    private AlarmManager a;

    private static JSONArray tousLesJours(){JSONArray j=new JSONArray();for(int i=0;i<7;i++)j.put(i);return j;}
    /** L'heure que voit l'application : celle de la machine, avancée par l'essai. */
    private static long ici(){return System.currentTimeMillis()+DolluRappel.avance;}
    private static void passer(long minutes,long ms){DolluRappel.avance+=minutes*60000+ms;}
    /** « HH:MM », dans tant de minutes à cette horloge. */
    private static String dans(int minutes){Calendar k=Calendar.getInstance();k.setTimeInMillis(ici());k.add(Calendar.MINUTE,minutes);return String.format("%02d:%02d",k.get(Calendar.HOUR_OF_DAY),k.get(Calendar.MINUTE));}
    private static JSONObject dollu(String id,String titre,JSONArray jours,String... heures) throws Exception{return new JSONObject().put("id",id).put("titre",titre).put("jours",jours).put("heures",new JSONArray(heures));}
    private void sonner(){new DolluRappel().onReceive(c,new Intent(c,DolluRappel.class).setAction(DolluRappel.SONNE));}
    private StatusBarNotification[] vues(){return m.getActiveNotifications();}
    private long prochaine(){ShadowAlarmManager.ScheduledAlarm s=shadowOf(a).peekNextScheduledAlarm();return s==null?0:s.getTriggerAtMs();}

    @Before public void preparer(){
        c=RuntimeEnvironment.getApplication();m=c.getSystemService(NotificationManager.class);a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        // Loin de minuit, pour que « dans dix minutes » reste le même jour quel que soit l'instant de l'essai.
        Calendar k=Calendar.getInstance();k.set(2026,Calendar.DECEMBER,25,9,15,20);
        DolluRappel.avance=k.getTimeInMillis()-System.currentTimeMillis();
    }

    @Test public void lAlarmeAttendLeProchainRappelPuisLaNotificationOuvreLeDollu() throws Exception{
        long ici=ici();
        DolluRappel.regler(c,new JSONArray()
            .put(dollu(ID,"Recueil\ndu \u202ejeudi",tousLesJours(),dans(10),dans(200)))
            .put(dollu("../../etc",  "Repère refusé",tousLesJours(),dans(5)))
            .put(dollu("abcdef123456","Heure fausse",tousLesJours(),"25:99"))
            .put(dollu("zzzzzz999999","Aucun jour",new JSONArray(),dans(5))));
        long t=prochaine();
        assertTrue("dans dix minutes, à la minute près : "+(t-ici),t>ici+9*60000&&t<=ici+10*60000);
        assertEquals(AlarmManager.RTC_WAKEUP,shadowOf(a).peekNextScheduledAlarm().getType());
        assertEquals(0,vues().length);

        passer(0,t-ici+1500);
        sonner();
        assertEquals("un seul rappel : les trois autres Dollu ont été écartés",1,vues().length);
        Notification n=vues()[0].getNotification();
        assertEquals("dollu",vues()[0].getTag());
        assertEquals("Recueil du jeudi",n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("C’est l’heure de ton Dollu. Touche pour l’ouvrir.",String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        NotificationChannel canal=m.getNotificationChannel(DolluRappel.CANAL);
        assertEquals("Rappels Dollu",String.valueOf(canal.getName()));
        assertEquals(DolluRappel.CANAL,n.getChannelId());
        Intent ouvre=shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(),ouvre.getComponent().getClassName());
        assertEquals("#dollu/lire/"+ID,DolluPont.vise(ouvre,""));
        assertEquals("un autre lien garde sa route","#kamil/x",DolluPont.vise(new Intent(),"#kamil/x"));
        assertEquals("un repère forgé n'ouvre rien","",DolluPont.vise(new Intent().putExtra("dollu","../home"),""));
        // L'alarme s'est reposée d'elle-même sur le rappel suivant du même jour.
        long suite=prochaine();
        assertTrue("rappel suivant : "+(suite-t),suite>t+189*60000&&suite<=t+190*60000);
        // Sonner deux fois ne répète pas le rappel déjà montré.
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
    }

    @Test public void unRappelTresEnRetardEstPasseSousSilence() throws Exception{
        long ici=ici();
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
        // Téléphone éteint trois heures : on ne sonne pas pour une heure passée depuis longtemps, on attend demain.
        passer(190,0);
        sonner();
        assertEquals(0,vues().length);
        long t=prochaine();
        assertTrue("demain à la même heure : "+(t-ici),t>ici+23*3600000L&&t<=ici+24*3600000L+10*60000);
    }

    /** L'alarme n'est jamais exacte : Android la livre jusqu'à une heure après. L'heure montrée reste celle du rappel. */
    @Test public void unRappelLivreEnRetardParAndroidEstMontre() throws Exception{
        for(int retard:new int[]{19,21,45,59}){
            m.cancelAll();
            DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
            long t=prochaine();
            passer(10+retard,0);
            sonner();
            assertEquals(retard+" minutes après",1,vues().length);
            assertEquals(t,vues()[0].getNotification().when);
        }
    }

    /** L'application s'ouvre après l'heure d'un rappel, avant qu'Android n'ait livré son alarme : il est montré, au lieu d'être remis à demain. */
    @Test public void ouvrirLApplicationNeFaitPasPerdreUnRappelDu() throws Exception{
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
        long t=prochaine();
        passer(16,0);
        MainActivity ecran=Robolectric.buildActivity(MainActivity.class).setup().get();
        new DolluPont(ecran,new WebView(ecran)).install();
        assertEquals(1,vues().length);
        assertTrue("la suite est demain",prochaine()>t+23*3600000L);
        // L'alarme en retard arrive ensuite : elle ne répète rien. Une nouvelle liste, réglée après l'heure, ne perd rien non plus.
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
        passer(12,0);
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
        assertEquals(1,vues().length);
    }

    @Test public void sansAutorisationRienNeSAfficheEtRienNePlante() throws Exception{
        long ici=ici();
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(10))));
        shadowOf(m).setNotificationsEnabled(false);
        passer(11,0);
        sonner();
        assertEquals(0,vues().length);
        assertTrue("le rappel de demain reste prévu",prochaine()>ici+23*3600000L);
    }

    @Test public void apresUnRedemarrageLAlarmeEstReposeeEtUneListeVideLaRetire() throws Exception{
        long ici=ici();
        DolluRappel.regler(c,new JSONArray().put(dollu(ID,"Recueil du jeudi",tousLesJours(),dans(30))));
        long t=prochaine();
        a.cancel(shadowOf(a).peekNextScheduledAlarm().operation);
        assertEquals(0,prochaine());
        new DolluRappel().onReceive(c,new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(t,prochaine());
        assertEquals("redémarrer ne sonne pas",0,vues().length);
        // « Forcer l'arrêt » retire les alarmes sans prévenir l'application : la prochaine ouverture les remet.
        a.cancel(shadowOf(a).peekNextScheduledAlarm().operation);
        MainActivity ecran=Robolectric.buildActivity(MainActivity.class).setup().get();
        new DolluPont(ecran,new WebView(ecran)).install();
        assertEquals("reposée à l'ouverture",t,prochaine());
        // Plus aucun Dollu à rappeler (rappels coupés ou Dollu supprimé) : plus d'alarme.
        DolluRappel.regler(c,new JSONArray());
        assertEquals(0,prochaine());
        DolluRappel.regler(c,null);
        assertEquals(0,prochaine());
        assertTrue(t>ici);
    }
}
