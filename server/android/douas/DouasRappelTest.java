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
import android.view.WindowManager;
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

/** Le carnet de douas sur un vrai Android 15 : l'alarme, l'avis discret, ce qu'il ouvre, l'écran protégé. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class DouasRappelTest {
    private static final String ICI="https://appassets.androidplatform.net",PHRASE="C’est le moment que tu as choisi.";
    private final List<String> recus=new ArrayList<>();
    private final JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
    private Application c;
    private NotificationManager m;
    private AlarmManager a;

    private static JSONArray tousLesJours(){JSONArray j=new JSONArray();for(int i=0;i<7;i++)j.put(i);return j;}
    /** L'heure que voit l'application : celle de la machine, avancée par l'essai. */
    private static long ici(){return System.currentTimeMillis()+DouasRappel.avance;}
    private static void passer(long minutes,long ms){DouasRappel.avance+=minutes*60000+ms;}
    private static Calendar dansK(int minutes){Calendar k=Calendar.getInstance();k.setTimeInMillis(ici());k.add(Calendar.MINUTE,minutes);return k;}
    /** « HH:MM », dans tant de minutes à cette horloge. */
    private static String dans(int minutes){Calendar k=dansK(minutes);return String.format("%02d:%02d",k.get(Calendar.HOUR_OF_DAY),k.get(Calendar.MINUTE));}
    private static String jour(int minutes){Calendar k=dansK(minutes);return String.format("%04d-%02d-%02d",k.get(Calendar.YEAR),k.get(Calendar.MONTH)+1,k.get(Calendar.DAY_OF_MONTH));}
    private static JSONObject moment(String id,String titre,JSONArray jours,String heure) throws Exception{
        return new JSONObject().put("id",id).put("vers","moment/"+id).put("titre",titre).put("texte",PHRASE).put("jours",jours).put("heures",new JSONArray().put(heure));
    }
    private static JSONObject date(String id,String date,String heure) throws Exception{
        return new JSONObject().put("id",id).put("vers","jour").put("titre","TURÂTH").put("texte",PHRASE).put("date",date).put("heures",new JSONArray().put(heure));
    }
    private void sonner(){new DouasRappel().onReceive(c,new Intent(c,DouasRappel.class).setAction(DouasRappel.SONNE));}
    private StatusBarNotification[] vues(){return m.getActiveNotifications();}
    private long prochaine(){ShadowAlarmManager.ScheduledAlarm s=shadowOf(a).peekNextScheduledAlarm();return s==null?0:s.getTriggerAtMs();}
    private static String titre(Notification n){return n.extras.getString(Notification.EXTRA_TITLE);}
    private static String texte(Notification n){return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));}

    @Before public void preparer(){
        c=RuntimeEnvironment.getApplication();m=c.getSystemService(NotificationManager.class);a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        // Loin de minuit, pour que « dans dix minutes » reste le même jour quel que soit l'instant de l'essai.
        Calendar k=Calendar.getInstance();k.set(2026,Calendar.DECEMBER,25,9,15,20);
        DouasRappel.avance=k.getTimeInMillis()-System.currentTimeMillis();
    }

    @Test public void lAlarmeAttendLeMomentChoisiEtLAvisNeDitRien() throws Exception{
        long ici=ici();
        DouasRappel.regler(c,new JSONArray()
            .put(moment("fajr","TURÂTH",tousLesJours(),dans(10)))
            .put(new JSONObject().put("id","nuit").put("vers","reglages").put("titre","Lien refusé").put("texte",PHRASE).put("jours",tousLesJours()).put("heures",new JSONArray().put(dans(5))))
            .put(moment("../etc","Repère refusé",tousLesJours(),dans(5)))
            .put(moment("vendredi","Heure fausse",tousLesJours(),"25:99"))
            .put(moment("mab12cd","Aucun jour",new JSONArray(),dans(5))));
        long t=prochaine();
        assertTrue("dans dix minutes, à la minute près : "+(t-ici),t>ici+9*60000&&t<=ici+10*60000);
        assertEquals(AlarmManager.RTC_WAKEUP,shadowOf(a).peekNextScheduledAlarm().getType());
        assertEquals(0,vues().length);

        passer(0,t-ici+1500);
        sonner();
        assertEquals("un seul rappel : les quatre autres ont été écartés",1,vues().length);
        Notification n=vues()[0].getNotification();
        assertEquals("douas",vues()[0].getTag());
        assertEquals("TURÂTH",titre(n));
        assertEquals(PHRASE,texte(n));
        NotificationChannel canal=m.getNotificationChannel(DouasRappel.CANAL);
        assertEquals("Rappels du carnet",String.valueOf(canal.getName()));
        assertEquals(Notification.CATEGORY_REMINDER,n.category);
        Intent ouvre=shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(),ouvre.getComponent().getClassName());
        assertEquals("#douas/moment/fajr",DouasPont.vise(ouvre,""));
        assertEquals("un autre lien garde sa route","#dollu/lire/x",DouasPont.vise(new Intent(),"#dollu/lire/x"));
        assertEquals("un lien forgé n'ouvre rien","",DouasPont.vise(new Intent().putExtra("douas","../home"),""));
        assertEquals("",DouasPont.vise(new Intent().putExtra("douas","reglages"),""));
        // L'alarme s'est reposée d'elle-même sur demain, à la même heure.
        long suite=prochaine();
        assertTrue("demain : "+(suite-t),suite>t+23*3600000L&&suite<=t+24*3600000L+60000);
        // Sonner deux fois ne répète pas le rappel déjà montré.
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
    }

    @Test public void unRappelNommeResteNeutreSurLEcranVerrouille() throws Exception{
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","Carnet de douas · Fajr\n\u202eet la suite",tousLesJours(),dans(10))));
        passer(11,0);
        sonner();
        Notification n=vues()[0].getNotification();
        assertEquals("une ligne, sans signe de commande","Carnet de douas · Fajr et la suite",titre(n));
        assertEquals(Notification.VISIBILITY_PRIVATE,n.visibility);
        assertNotNull("téléphone verrouillé : une version neutre",n.publicVersion);
        assertEquals("TURÂTH",titre(n.publicVersion));
        assertEquals(PHRASE,texte(n.publicVersion));
        // Un texte trop long ou vide est remplacé : l'avis ne peut pas servir à afficher autre chose que ces deux lignes.
        m.cancelAll();
        DouasRappel.regler(c,new JSONArray().put(moment("nuit","",tousLesJours(),dans(10)).put("texte","x".repeat(400))));
        passer(11,0);
        sonner();
        n=vues()[0].getNotification();
        assertEquals("TURÂTH",titre(n));
        assertEquals(80,texte(n).length());
    }

    @Test public void uneDateNoteeSonneUneSeuleFois() throws Exception{
        long ici=ici();
        DouasRappel.regler(c,new JSONArray()
            .put(date("jaaaaaa01",jour(20),dans(20)))
            .put(date("jaaaaaa02",jour(20),dans(20)))
            .put(date("jaaaaaa03",jour(-24*60),dans(20)))
            .put(date("jaaaaaa04","2027-02-30",dans(20))));
        long t=prochaine();
        assertTrue("dans vingt minutes : "+(t-ici),t>ici+19*60000&&t<=ici+20*60000);
        passer(0,t-ici+1500);
        sonner();
        assertEquals("deux dates le même jour à la même heure : un seul avis",1,vues().length);
        assertEquals("TURÂTH",titre(vues()[0].getNotification()));
        assertEquals("#douas/jour",DouasPont.vise(shadowOf(vues()[0].getNotification().contentIntent).getSavedIntent(),""));
        assertEquals("la date passée, plus rien n'est prévu",0,prochaine());
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
    }

    @Test public void unRappelTresEnRetardEstPasseSousSilence() throws Exception{
        long ici=ici();
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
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
            DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
            long t=prochaine();
            passer(10+retard,0);
            sonner();
            assertEquals(retard+" minutes après",1,vues().length);
            assertEquals(t,vues()[0].getNotification().when);
        }
    }

    /** L'application s'ouvre après l'heure d'un rappel, avant qu'Android n'ait livré son alarme : il est montré, au lieu d'être remis à demain. */
    @Test public void ouvrirLApplicationNeFaitPasPerdreUnRappelDu() throws Exception{
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
        long t=prochaine();
        passer(16,0);
        ouvrir("home");
        assertEquals(1,vues().length);
        assertTrue("la suite est demain",prochaine()>t+23*3600000L);
        // L'alarme en retard arrive ensuite : elle ne répète rien. Une nouvelle liste, réglée après l'heure, ne perd rien non plus.
        m.cancelAll();sonner();
        assertEquals(0,vues().length);
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
        passer(12,0);
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
        assertEquals(1,vues().length);
    }

    @Test public void sansAutorisationRienNeSAfficheEtRienNePlante() throws Exception{
        long ici=ici();
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
        shadowOf(m).setNotificationsEnabled(false);
        passer(11,0);
        sonner();
        assertEquals(0,vues().length);
        assertTrue("le rappel de demain reste prévu",prochaine()>ici+23*3600000L);
    }

    @Test public void apresUnRedemarrageLAlarmeEstReposeeEtUneListeVideLaRetire() throws Exception{
        long ici=ici();
        DouasRappel.regler(c,new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(30))));
        long t=prochaine();
        a.cancel(shadowOf(a).peekNextScheduledAlarm().operation);
        assertEquals(0,prochaine());
        new DouasRappel().onReceive(c,new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(t,prochaine());
        assertEquals("redémarrer ne sonne pas",0,vues().length);
        // « Forcer l'arrêt » retire les alarmes sans prévenir l'application : la prochaine ouverture les remet, sans passer par le carnet.
        a.cancel(shadowOf(a).peekNextScheduledAlarm().operation);
        ouvrir("home");
        assertEquals("reposée à l'ouverture",t,prochaine());
        // Carnet effacé, ou rappels coupés : plus d'alarme.
        DouasRappel.regler(c,new JSONArray());
        assertEquals(0,prochaine());
        DouasRappel.regler(c,null);
        assertEquals(0,prochaine());
        assertTrue(t>ici);
    }

    /* ---- Le pont : ce que la page peut demander, et d'où ---- */
    private MainActivity ecran;
    private WebView web;
    private DouasPont pont;
    private void ouvrir(String fragment){
        if(ecran==null){ecran=Robolectric.buildActivity(MainActivity.class).setup().get();web=new WebView(ecran);pont=new DouasPont(ecran,web);pont.install();}
        web.loadUrl(ICI+"/assets/www/index.html#"+fragment);
    }
    private JSONObject dire(String json,String origine,boolean cadre) throws Exception{
        recus.clear();
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(json),Uri.parse(origine),cadre,page);
        shadowOf(Looper.getMainLooper()).idle();
        return recus.isEmpty()?null:new JSONObject(recus.get(recus.size()-1));
    }
    private JSONObject dire(String json) throws Exception{return dire(json,ICI,true);}
    private boolean drapeau(int f){return (ecran.getWindow().getAttributes().flags&f)!=0;}
    private static final int SECRET=WindowManager.LayoutParams.FLAG_SECURE,ALLUME=WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;

    @Test public void dansLeCarnetLEcranEstProtegeEtNeResteAllumeQuePendantLeRecueillement() throws Exception{
        ouvrir("douas");
        assertTrue(dire("{\"i\":1,\"op\":\"ecran\",\"secret\":true,\"veille\":false}").getBoolean("ok"));
        assertTrue("ni capture, ni aperçu dans les applications récentes",drapeau(SECRET));
        assertFalse(drapeau(ALLUME));
        assertTrue(dire("{\"i\":2,\"op\":\"ecran\",\"secret\":true,\"veille\":true}").getBoolean("ok"));
        assertTrue(drapeau(SECRET)&&drapeau(ALLUME));
        assertTrue(dire("{\"i\":3,\"op\":\"ecran\",\"secret\":true,\"veille\":false}").getBoolean("ok"));
        assertTrue(drapeau(SECRET));
        assertFalse("le recueillement fini, l'écran peut s'éteindre",drapeau(ALLUME));
        // En quittant le carnet, la protection est levée : la demande arrive depuis l'écran suivant, et reste permise.
        ouvrir("home");
        assertTrue(dire("{\"i\":4,\"op\":\"ecran\",\"secret\":false,\"veille\":false}").getBoolean("ok"));
        assertFalse(drapeau(SECRET));
        // L'écran qu'une autre rubrique garde allumé n'est pas touché par le carnet.
        ecran.getWindow().addFlags(ALLUME);
        ouvrir("douas/reglages");
        dire("{\"i\":5,\"op\":\"ecran\",\"secret\":true,\"veille\":false}");
        ouvrir("ecoute");
        dire("{\"i\":6,\"op\":\"ecran\",\"secret\":false,\"veille\":false}");
        assertTrue(drapeau(ALLUME));
        assertFalse(drapeau(SECRET));
        ouvrir("douas");
        dire("{\"i\":7,\"op\":\"ecran\",\"secret\":true,\"veille\":true}");
        pont.close();
        assertFalse("l'application fermée, plus rien n'est retenu",drapeau(SECRET));
    }

    @Test public void horsDuCarnetLaPageNePeutRienDemander() throws Exception{
        ouvrir("home");
        JSONObject r=dire("{\"i\":1,\"op\":\"ecran\",\"secret\":true,\"veille\":true}");
        assertFalse(r.getBoolean("ok"));
        assertEquals("ecran",r.getString("e"));
        assertFalse(drapeau(SECRET)||drapeau(ALLUME));
        String liste=new JSONObject().put("i",2).put("op","rappels").put("l",new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10)))).toString();
        assertEquals("ecran",dire(liste).getString("e"));
        assertEquals("aucun rappel réglé depuis un autre écran",0,prochaine());
        assertEquals("ecran",dire("{\"i\":3,\"op\":\"partager\",\"texte\":\"Un texte\"}").getString("e"));
        assertNull(shadowOf(ecran).getNextStartedActivity());
        // Une autre page, ou un cadre dans la page : pas même une réponse.
        ouvrir("douas");
        assertNull(dire(liste,"https://exemple.org",true));
        assertNull(dire(liste,ICI,false));
        assertNull(dire("pas du json"));
        assertEquals(0,prochaine());
        assertEquals("bad",dire("{\"i\":4,\"op\":\"autre\"}").getString("e"));
    }

    @Test public void lesRappelsSontReglesEtLAutorisationEstDemandeeUneFois() throws Exception{
        ouvrir("douas/reglages");
        long ici=ici();
        JSONObject liste=new JSONObject().put("i",1).put("op","rappels").put("demande",false).put("l",new JSONArray().put(moment("fajr","TURÂTH",tousLesJours(),dans(10))));
        JSONObject r=dire(liste.toString());
        assertTrue(r.getBoolean("ok"));
        assertFalse("pas encore autorisées, et la page le sait",r.getBoolean("permis"));
        assertTrue(prochaine()>ici);
        // La personne vient d'activer un rappel : Android pose sa question, et la réponse suit son choix.
        assertNull("la réponse attend le choix de la personne",dire(liste.put("i",2).put("demande",true).toString()));
        assertEquals(Manifest.permission.POST_NOTIFICATIONS,shadowOf(ecran).getLastRequestedPermission().requestedPermissions[0]);
        shadowOf(c).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        recus.clear();
        pont.permission(93);
        shadowOf(Looper.getMainLooper()).idle();
        r=new JSONObject(recus.get(0));
        assertEquals(2,r.getInt("i"));
        assertTrue(r.getBoolean("permis"));
        pont.permission(93);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("une seule réponse par demande",1,recus.size());
        assertTrue(dire(liste.put("i",3).toString()).getBoolean("permis"));
        // Une liste vide les arrête tous.
        assertTrue(dire("{\"i\":4,\"op\":\"rappels\",\"l\":[]}").getBoolean("ok"));
        assertEquals(0,prochaine());
    }

    @Test public void confierOuvreLePartageDuTelephoneAvecLeTexteSeul() throws Exception{
        ouvrir("douas");
        assertTrue(dire(new JSONObject().put("i",1).put("op","partager").put("texte","Un texte confié").toString()).getBoolean("ok"));
        Intent choix=shadowOf(ecran).getNextStartedActivity();
        assertEquals(Intent.ACTION_CHOOSER,choix.getAction());
        Intent envoi=choix.getParcelableExtra(Intent.EXTRA_INTENT);
        assertEquals(Intent.ACTION_SEND,envoi.getAction());
        assertEquals("text/plain",envoi.getType());
        assertEquals("Un texte confié",envoi.getStringExtra(Intent.EXTRA_TEXT));
        assertEquals("bad",dire("{\"i\":2,\"op\":\"partager\",\"texte\":\"\"}").getString("e"));
        assertNull(shadowOf(ecran).getNextStartedActivity());
    }
}
