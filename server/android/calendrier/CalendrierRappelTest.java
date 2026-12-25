package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Looper;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.util.ArrayList;
import java.util.Calendar;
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
import org.robolectric.shadows.ShadowAlarmManager;

/** Le calendrier spirituel sur un vrai Android 15 : l'alarme, l'avis, ce qu'il ouvre, le rappel manqué téléphone éteint. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class CalendrierRappelTest {
    private static final String ICI="https://appassets.androidplatform.net",PHRASE="Un temps fort approche.";
    private final List<String> recus=new ArrayList<>();
    private final JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
    private Application c;
    private NotificationManager m;
    private AlarmManager a;

    /** L'heure que voit l'application : celle de la machine, avancée par l'essai. */
    private static long ici(){return System.currentTimeMillis()+CalendrierRappel.avance;}
    private static void passer(long minutes,long ms){CalendrierRappel.avance+=minutes*60000+ms;}
    private static Calendar dansK(int minutes){Calendar k=Calendar.getInstance();k.setTimeInMillis(ici());k.add(Calendar.MINUTE,minutes);return k;}
    private static String dans(int minutes){Calendar k=dansK(minutes);return String.format("%02d:%02d",k.get(Calendar.HOUR_OF_DAY),k.get(Calendar.MINUTE));}
    private static String jour(int minutes){Calendar k=dansK(minutes);return String.format("%04d-%02d-%02d",k.get(Calendar.YEAR),k.get(Calendar.MONTH)+1,k.get(Calendar.DAY_OF_MONTH));}
    private static JSONObject rappel(String id,String vers,String titre,String texte,int minutes) throws Exception{
        return new JSONObject().put("id",id).put("vers",vers).put("titre",titre).put("texte",texte).put("date",jour(minutes)).put("heure",dans(minutes));
    }
    private static JSONObject kazu(int minutes) throws Exception{return rappel("c00","evenement/kazu-rajab","Kazu Rajab dans 2 jours","Nuit du mardi 5 au mercredi 6 janvier 2027 · date calculée",minutes);}
    private void recevoir(String action){new CalendrierRappel().onReceive(c,action==null?new Intent(c,CalendrierRappel.class).setAction(CalendrierRappel.SONNE):new Intent(action));}
    private void sonner(){recevoir(null);}
    private StatusBarNotification[] vues(){return m.getActiveNotifications();}
    private long prochaine(){ShadowAlarmManager.ScheduledAlarm s=shadowOf(a).peekNextScheduledAlarm();return s==null?0:s.getTriggerAtMs();}
    private static String titre(Notification n){return n.extras.getString(Notification.EXTRA_TITLE);}
    private static String texte(Notification n){return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));}

    @Before public void preparer(){
        c=RuntimeEnvironment.getApplication();m=c.getSystemService(NotificationManager.class);a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        // Le matin, loin de minuit : « dans vingt minutes » et « dans six heures » restent le même jour quel que soit l'instant de l'essai.
        Calendar k=Calendar.getInstance();k.set(2027,Calendar.JANUARY,3,8,40,20);
        CalendrierRappel.avance=k.getTimeInMillis()-System.currentTimeMillis();
    }

    @Test public void lAlarmeAttendLeRappelEtLAvisOuvreLaFicheDuTempsFort() throws Exception{
        long ici=ici();
        CalendrierRappel.regler(c,new JSONArray()
            .put(kazu(20))
            .put(rappel("c01","rappels","Lien refusé",PHRASE,5))
            .put(rappel("../x","evenement/magal","Repère refusé",PHRASE,5))
            .put(rappel("c02","evenement/magal","Heure fausse",PHRASE,5).put("heure","25:99"))
            .put(rappel("c03","evenement/magal","Date fausse",PHRASE,5).put("date","2027-02-30"))
            .put(rappel("c04","evenement/magal","Déjà passé",PHRASE,-5))
            .put("pas un objet"));
        long t=prochaine();
        assertTrue("dans vingt minutes, à la minute près : "+(t-ici),t>ici+19*60000&&t<=ici+20*60000);
        assertEquals(AlarmManager.RTC_WAKEUP,shadowOf(a).peekNextScheduledAlarm().getType());
        assertEquals(0,vues().length);

        passer(0,t-ici+1500);
        sonner();
        assertEquals("un seul rappel : les six autres ont été écartés",1,vues().length);
        Notification n=vues()[0].getNotification();
        assertEquals("calendrier",vues()[0].getTag());
        assertEquals("Kazu Rajab dans 2 jours",titre(n));
        assertEquals("Nuit du mardi 5 au mercredi 6 janvier 2027 · date calculée",texte(n));
        NotificationChannel canal=m.getNotificationChannel(CalendrierRappel.CANAL);
        assertEquals("Temps forts du calendrier",String.valueOf(canal.getName()));
        assertEquals(Notification.CATEGORY_EVENT,n.category);
        Intent ouvre=shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(),ouvre.getComponent().getClassName());
        assertEquals("#calendrier/evenement/kazu-rajab",CalendrierPont.vise(ouvre,""));
        assertEquals("un autre lien garde sa route","#douas/jour",CalendrierPont.vise(new Intent(),"#douas/jour"));
        assertEquals("un lien forgé n'ouvre rien","",CalendrierPont.vise(new Intent().putExtra("calendrier","../home"),""));
        assertEquals("",CalendrierPont.vise(new Intent().putExtra("calendrier","rappels"),""));
        assertEquals("un avis qui réunit plusieurs temps forts ouvre le calendrier","#calendrier",CalendrierPont.vise(new Intent().putExtra("calendrier",""),""));
        assertEquals("ce rappel passé, plus rien n'est prévu",0,prochaine());
        // Sonner deux fois ne répète pas le rappel déjà montré.
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
    }

    @Test public void surUnEcranVerrouilleLAvisNeDitPasLaTraditionSuivie() throws Exception{
        CalendrierRappel.regler(c,new JSONArray().put(rappel("c00","evenement/magal","Grand Magal de Touba\n\u202edans 7 jours","x".repeat(400),10)).put(rappel("c01","","",PHRASE,10)));
        passer(11,0);
        sonner();
        assertEquals(2,vues().length);
        for(StatusBarNotification v:vues()){
            Notification n=v.getNotification();
            assertEquals(Notification.VISIBILITY_PRIVATE,n.visibility);
            assertNotNull("téléphone verrouillé : une version neutre",n.publicVersion);
            assertEquals("TURÂTH",titre(n.publicVersion));
            assertEquals(PHRASE,texte(n.publicVersion));
            boolean magal="#calendrier/evenement/magal".equals(CalendrierPont.vise(shadowOf(n.contentIntent).getSavedIntent(),"?"));
            if(magal){
                assertEquals("une ligne, sans signe de commande","Grand Magal de Touba dans 7 jours",titre(n));
                assertEquals("un texte trop long est coupé",90,texte(n).length());
            }else{
                assertEquals("#calendrier",CalendrierPont.vise(shadowOf(n.contentIntent).getSavedIntent(),"?"));
                assertEquals("un titre vide est remplacé","TURÂTH",titre(n));
            }
        }
    }

    @Test public void unRappelManqueTelephoneEteintEstMontreAuRallumageLeJourMeme() throws Exception{
        CalendrierRappel.regler(c,new JSONArray().put(kazu(20)));
        // Téléphone éteint à 9 h, rallumé six heures plus tard : « dans 2 jours » est encore vrai.
        passer(6*60,0);
        recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals(1,vues().length);
        assertEquals("Kazu Rajab dans 2 jours",titre(vues()[0].getNotification()));
        assertEquals(0,prochaine());
        m.cancelAll();
        recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals("un second redémarrage ne le répète pas",0,vues().length);
    }

    @Test public void unRappelDeLaVeilleEstPasseSousSilence() throws Exception{
        long ici=ici();
        CalendrierRappel.regler(c,new JSONArray().put(kazu(20)).put(rappel("c01","evenement/kazu-rajab","Kazu Rajab, c’est ce soir","Nuit du mardi 5 au mercredi 6 janvier 2027",2*24*60+20)));
        // Téléphone éteint jusqu'au lendemain : « dans 2 jours » ne serait plus vrai.
        passer(24*60,0);
        recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals(0,vues().length);
        long t=prochaine();
        assertTrue("le rappel suivant reste prévu : "+(t-ici),t>ici+2*24*3600000L&&t<=ici+2*24*3600000L+20*60000);
    }

    @Test public void uneNouvelleListeMontreDAbordCeQuiEtaitDu() throws Exception{
        CalendrierRappel.regler(c,new JSONArray().put(kazu(20)));
        // L'alarme a été retardée par Android et la personne ouvre l'application : la page envoie sa liste, où ce rappel n'est déjà plus.
        passer(25,0);
        CalendrierRappel.regler(c,new JSONArray().put(rappel("c00","evenement/appel","Appel des Layènes dans 7 jours","Samedi 9 et dimanche 10 janvier 2027",3*60)));
        assertEquals(1,vues().length);
        assertEquals("Kazu Rajab dans 2 jours",titre(vues()[0].getNotification()));
        assertTrue(prochaine()>ici());
        // Le rappel suivant du même temps fort remplace le précédent dans le volet, au lieu de s'y ajouter.
        m.cancelAll();
        CalendrierRappel.regler(c,new JSONArray().put(kazu(10)).put(rappel("c01","evenement/kazu-rajab","Kazu Rajab, c’est ce soir",PHRASE,30)));
        passer(11,0);sonner();
        passer(20,0);sonner();
        assertEquals(1,vues().length);
        assertEquals("Kazu Rajab, c’est ce soir",titre(vues()[0].getNotification()));
    }

    @Test public void sansAutorisationRienNeSAfficheEtRienNePlante() throws Exception{
        long ici=ici();
        CalendrierRappel.regler(c,new JSONArray().put(kazu(10)).put(rappel("c01","evenement/appel","Appel des Layènes dans 7 jours",PHRASE,3*60)));
        shadowOf(m).setNotificationsEnabled(false);
        passer(11,0);
        sonner();
        assertEquals(0,vues().length);
        assertTrue("le rappel suivant reste prévu",prochaine()>ici+2*3600000L);
        // Les notifications rétablies plus tard : le rappel passé sous silence n'est pas rejoué.
        shadowOf(m).setNotificationsEnabled(true);
        sonner();
        assertEquals(0,vues().length);
    }

    @Test public void apresUnRedemarrageLAlarmeEstReposeeEtUneListeVideLaRetire() throws Exception{
        long ici=ici();
        CalendrierRappel.regler(c,new JSONArray().put(kazu(30)));
        long t=prochaine();
        a.cancel(shadowOf(a).peekNextScheduledAlarm().operation);
        assertEquals(0,prochaine());
        recevoir(Intent.ACTION_BOOT_COMPLETED);
        assertEquals(t,prochaine());
        assertEquals("redémarrer ne sonne pas avant l'heure",0,vues().length);
        // L'horloge reculée par la personne : rien ne sonne, et l'alarme attend toujours la même heure.
        passer(-90,0);
        recevoir(Intent.ACTION_TIME_CHANGED);
        assertEquals(0,vues().length);
        assertEquals(t,prochaine());
        // Toutes les traditions coupées : plus d'alarme.
        CalendrierRappel.regler(c,new JSONArray());
        assertEquals(0,prochaine());
        CalendrierRappel.regler(c,null);
        assertEquals(0,prochaine());
        assertTrue(t>ici);
    }

    @Test public void pasPlusDeSoixanteRappelsGardes() throws Exception{
        JSONArray l=new JSONArray();
        for(int k=0;k<80;k++)l.put(rappel("c"+Integer.toString(k%36,36)+Integer.toString(k/36,36),"evenement/e"+k,"Rappel "+k,PHRASE,6*60+k*24*60));
        CalendrierRappel.regler(c,l);
        assertEquals(60,new JSONArray(c.getSharedPreferences("calendrier_rappels",Context.MODE_PRIVATE).getString("liste","[]")).length());
    }

    /* ---- Le pont : ce que la page peut demander, et d'où ---- */
    private MainActivity ecran;
    private WebView web;
    private CalendrierPont pont;
    private void ouvrir(String adresse){
        if(ecran==null){ecran=Robolectric.buildActivity(MainActivity.class).setup().get();web=new WebView(ecran);pont=new CalendrierPont(ecran,web);pont.install();}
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
    private JSONObject liste(int i,boolean demande) throws Exception{return new JSONObject().put("i",i).put("op","rappels").put("demande",demande).put("l",new JSONArray().put(kazu(20)));}

    @Test public void laListeEstRafraichieDepuisToutLEcranMaisLaQuestionNEstPoseeQueDansLeCalendrier() throws Exception{
        // À l'ouverture de l'application, sur l'accueil : la liste avance avec le temps, sans rien demander à la personne.
        ecran("home");
        long ici=ici();
        JSONObject r=dire(liste(1,true).toString());
        assertTrue(r.getBoolean("ok"));
        assertFalse("pas encore autorisées, et la page le sait",r.getBoolean("permis"));
        assertTrue(prochaine()>ici);
        assertNull("aucune question hors du calendrier",shadowOf(ecran).getLastRequestedPermission());
        ouvrir(ICI+"/assets/www/index.html");
        assertTrue(dire(liste(2,false).toString()).getBoolean("ok"));
        // Dans le calendrier, la personne vient de demander un rappel : Android pose sa question, et la réponse suit son choix.
        ecran("calendrier/rappels");
        assertTrue("sans demande, pas de question",dire(liste(3,false).toString()).getBoolean("ok"));
        assertNull(shadowOf(ecran).getLastRequestedPermission());
        assertNull("la réponse attend le choix de la personne",dire(liste(4,true).toString()));
        assertEquals(Manifest.permission.POST_NOTIFICATIONS,shadowOf(ecran).getLastRequestedPermission().requestedPermissions[0]);
        shadowOf(c).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        recus.clear();
        pont.permission(93);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("la réponse à la question d'une autre rubrique n'est pas la sienne",0,recus.size());
        pont.permission(94);
        shadowOf(Looper.getMainLooper()).idle();
        r=new JSONObject(recus.get(0));
        assertEquals(4,r.getInt("i"));
        assertTrue(r.getBoolean("permis"));
        pont.permission(94);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("une seule réponse par demande",1,recus.size());
        ecran("calendrier");
        assertTrue(dire(liste(5,true).toString()).getBoolean("permis"));
        // Une liste vide les arrête tous.
        assertTrue(dire("{\"i\":6,\"op\":\"rappels\",\"l\":[]}").getBoolean("ok"));
        assertEquals(0,prochaine());
    }

    @Test public void uneAutrePageNePeutRienRegler() throws Exception{
        ouvrir("https://exemple.org/assets/www/index.html#calendrier");
        JSONObject r=dire(liste(1,true).toString());
        assertFalse(r.getBoolean("ok"));
        assertEquals("ecran",r.getString("e"));
        ouvrir(ICI+"/assets/www/index.html.autre#calendrier");
        assertEquals("ecran",dire(liste(2,true).toString()).getString("e"));
        ouvrir(ICI+"/assets/www/autre.html#calendrier");
        assertEquals("ecran",dire(liste(3,true).toString()).getString("e"));
        assertEquals("aucun rappel réglé",0,prochaine());
        // Une autre origine, ou un cadre dans la page : pas même une réponse.
        ecran("calendrier");
        assertNull(dire(liste(4,true).toString(),"https://exemple.org",true));
        assertNull(dire(liste(5,true).toString(),ICI,false));
        assertNull(dire("pas du json"));
        assertNull(dire("x".repeat(70000)));
        assertEquals(0,prochaine());
        assertNull(shadowOf(ecran).getLastRequestedPermission());
        assertEquals("bad",dire("{\"i\":6,\"op\":\"ecran\",\"secret\":true}").getString("e"));
        assertEquals("bad",dire("{\"i\":7,\"op\":\"partager\",\"texte\":\"x\"}").getString("e"));
        // L'application fermée, le pont ne répond plus.
        pont.close();
        assertNull(dire(liste(8,false).toString()));
    }
}
