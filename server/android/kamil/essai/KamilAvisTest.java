package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowPowerManager;

/** Les notifications du Khatm Kamil sur un vrai Android 15, face au serveur d'essai. Lancé par avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class KamilAvisTest {
    private static final String JUZ="[1,149,260,386,517,641,751,900,1042,1201,1328,1479,1649,1803,2030,2215,2484,2674,2876,3215,3386,3564,3733,4090,4265,4511,4706,5105,5242,5673]";
    private Context c;
    private NotificationManager m;
    private String code,chef;

    private static JSONObject api(String action,JSONObject d) throws Exception{return new JSONObject(KamilBridge.appeler(new JSONObject().put("p_action",action).put("p_data",d).toString(),4000));}
    private static JSONObject o(Object... x) throws Exception{JSONObject r=new JSONObject();for(int i=0;i<x.length;i+=2)r.put((String)x[i],x[i+1]);return r;}
    private static void serveur(int etat) throws Exception{new URL(System.getProperty("essai")+"/coupe?"+etat).openStream().close();}
    private static void reseau(boolean ok) throws Exception{serveur(ok?0:1);}
    private static String dev(String nom){StringBuilder b=new StringBuilder(nom.replaceAll("[^A-Za-z]","_"));while(b.length()<24)b.append('_');return b.toString();}
    /** « noms » : 1 si le nom des lecteurs est demandé, 0 s'il est libre. */
    private String creer(int av,int noms) throws Exception{return api("new",o("admin",chef,"t","Grand Kamil du Daara","r","h","m","juz","s",new JSONArray(JUZ),"g",1,"i",noms,"av",av)).getString("c");}
    private JSONObject prend(String nom,int juz) throws Exception{return api("take",o("c",code,"dev",dev(nom),"q",nom+juz,"nom",nom,"n",1,"a",new JSONArray(JUZ).getInt(juz-1)));}
    private char etat(int juz) throws Exception{return api("state",o("c",code)).getJSONArray("rd").getJSONArray(0).getString(2).charAt(juz-1);}
    private void suivre(int av) throws Exception{KamilAvis.noter(c,new JSONArray().put(o("c",code,"local",false,"adm",chef,"t","Grand Kamil du Daara","av",av,"no",0,"u","Juz","s",new JSONArray(JUZ))));}
    /** Ce que l'organisateur voit : marque → titre. */
    private TreeMap<String,String> vues(){TreeMap<String,String> t=new TreeMap<>();for(StatusBarNotification s:m.getActiveNotifications())if(s.getId()==KamilAvis.NUMERO)t.put(s.getTag(),s.getNotification().extras.getString(Notification.EXTRA_TITLE));return t;}
    private Notification avis(String marque){for(StatusBarNotification s:m.getActiveNotifications())if(marque.equals(s.getTag()))return s.getNotification();throw new AssertionError(marque+" absente de "+vues());}
    private void toucher(Notification n,String bouton){for(Notification.Action a:n.actions)if(bouton.contentEquals(a.title)){KamilAvis.repondre(c,shadowOf(a.actionIntent).getSavedIntent());return;}throw new AssertionError(bouton);}
    private String confirmation(){for(StatusBarNotification s:m.getActiveNotifications())if(s.getId()==KamilAvis.RESULTAT)return s.getNotification().extras.getString(Notification.EXTRA_TEXT);return"";}
    private void passer(long ms){shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofMillis(ms));}

    @Before public void preparer() throws Exception{
        c=RuntimeEnvironment.getApplication();m=c.getSystemService(NotificationManager.class);
        // Une clé par essai : la même clé rendrait le même Kamil.
        chef="chef-"+System.nanoTime()+"____________________";
        KamilAvis.regarder(c,"");reseau(true);passer(20000);
    }

    @Test public void demandesAccepteesRefuseesRetirees() throws Exception{
        code=creer(2,1);suivre(2);
        assertFalse(KamilAvis.verifier(c,4000));
        assertTrue(vues().isEmpty());
        prend("Moussa Diop",5);
        assertTrue(KamilAvis.verifier(c,4000));
        assertEquals("{"+code+":1:517=Moussa Diop demande Juz 5}",vues().toString());
        Notification n=avis(code+":1:517");
        assertEquals("Grand Kamil du Daara",n.extras.getString(Notification.EXTRA_TEXT));
        assertEquals(2,n.actions.length);
        assertEquals(KamilAvis.PRISES,n.getChannelId());
        assertEquals(NotificationManager.IMPORTANCE_HIGH,m.getNotificationChannel(KamilAvis.PRISES).getImportance());
        // Écran verrouillé : aucun nom.
        assertFalse((n.publicVersion.extras.getString(Notification.EXTRA_TITLE)+n.publicVersion.extras.getString(Notification.EXTRA_TEXT)).contains("Moussa"));
        // La toucher ouvre ce Kamil.
        assertEquals("#kamil/"+code,KamilBridge.vise(shadowOf(n.contentIntent).getSavedIntent()));
        toucher(n,"Accepter");
        assertEquals('1',etat(5));
        assertTrue(vues().isEmpty());
        assertEquals("Accepté : Moussa Diop peut lire Juz 5.",confirmation());
        assertTrue(KamilAvis.verifier(c,4000));
        assertTrue("une réponse donnée n'est pas annoncée",vues().isEmpty());

        prend("Awa Ba",6);prend("Fatou Kane",7);
        KamilAvis.verifier(c,4000);
        assertEquals(2,vues().size());
        toucher(avis(code+":1:641"),"Refuser");
        assertEquals('0',etat(6));
        assertEquals("Refusé. Juz 6 est de nouveau libre.",confirmation());
        // Fatou annule sa demande : la notification disparaît d'elle-même.
        api("back",o("c",code,"dev",dev("Fatou Kane"),"n",1,"a",751));
        KamilAvis.verifier(c,4000);
        assertTrue(vues().isEmpty());

        // Sans réseau, la réponse n'est pas perdue de vue.
        prend("Omar Thiam",9);KamilAvis.verifier(c,4000);
        Notification x=avis(code+":1:1042");
        reseau(false);toucher(x,"Accepter");
        assertTrue(avis(code+":1:1042").extras.getString(Notification.EXTRA_TEXT).startsWith("Pas de réseau"));
        assertFalse(KamilAvis.verifier(c,4000));
        reseau(true);toucher(avis(code+":1:1042"),"Accepter");
        assertEquals('1',etat(9));
        // Une demande retirée juste avant la réponse n'est pas accordée à un autre.
        prend("Khady",10);KamilAvis.verifier(c,4000);
        Notification y=avis(code+":1:1201");
        api("back",o("c",code,"dev",dev("Khady"),"n",1,"a",1201));prend("Modou",10);
        toucher(y,"Accepter");
        assertEquals('3',etat(10));
        assertEquals("Cette demande a été retirée.",confirmation());
        // Aucun nom n'est écrit sur l'appareil.
        String garde=c.getSharedPreferences("kamil-veille",Context.MODE_PRIVATE).getAll().toString();
        assertFalse(garde,garde.matches("(?s).*(Moussa|Awa|Fatou|Omar|Khady|Modou).*"));
    }

    @Test public void prisesRassemblees() throws Exception{
        code=creer(1,0);suivre(1);
        KamilAvis.verifier(c,4000);
        prend("Moussa Diop",5);
        KamilAvis.verifier(c,4000);
        assertEquals("{"+code+":prises=Moussa Diop a pris Juz 5}",vues().toString());
        assertEquals(null,avis(code+":prises").actions);
        prend("Awa",6);prend("",7);
        KamilAvis.verifier(c,4000);
        Notification n=avis(code+":prises");
        assertEquals("3 nouvelles prises",n.extras.getString(Notification.EXTRA_TITLE));
        CharSequence[] lignes=n.extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        assertEquals("trois lignes",3,lignes.length);
        String tout=java.util.Arrays.toString(lignes);
        assertTrue(tout,tout.contains("Moussa Diop · Juz 5")&&tout.contains("Awa · Juz 6")&&tout.contains("Lecteur 3 · Juz 7"));
        // Terminer une part déjà annoncée ne l'annonce pas de nouveau.
        api("done",o("c",code,"dev",dev("Awa"),"n",1,"a",641,"b",750));
        assertTrue(KamilAvis.verifier(c,4000));
        assertEquals("3 nouvelles prises",vues().get(code+":prises"));
        // L'organisateur ouvre son Kamil : tout est vu, et rien n'est signalé tant qu'il le regarde.
        KamilAvis.regarder(c,code);
        assertTrue(vues().isEmpty());
        prend("Fatou",8);
        assertFalse(KamilAvis.verifier(c,4000));
        Thread.sleep(2500);
        KamilAvis.regarder(c,"");
        Thread.sleep(2500);
        KamilAvis.verifier(c,4000);
        assertTrue("prise pendant que l'écran était ouvert",vues().isEmpty());
        prend("Omar",9);KamilAvis.verifier(c,4000);
        assertEquals("{"+code+":prises=Omar a pris Juz 9}",vues().toString());
        // Clos ailleurs : le suivi s'arrête de lui-même.
        api("close",o("c",code,"admin",chef));KamilAvis.verifier(c,4000);
        assertTrue(KamilAvis.liste(c).isEmpty()&&vues().isEmpty()&&!KamilAvis.active(c));
    }

    /** Une coupure ou un serveur très demandé ne fait pas oublier un Kamil : on repasse, et rien n'est perdu. Disparu, il n'est plus suivi. */
    @Test public void refusPassager() throws Exception{
        code=creer(1,0);suivre(1);KamilAvis.verifier(c,4000);
        prend("Moussa Diop",5);
        for(int etat:new int[]{2,1,2}){
            serveur(etat);KamilAvis.verifier(c,4000);
            assertEquals("toujours suivi",1,KamilAvis.liste(c).size());
            assertTrue(KamilAvis.active(c)&&vues().isEmpty());
        }
        serveur(0);KamilAvis.verifier(c,4000);
        assertEquals("{"+code+":prises=Moussa Diop a pris Juz 5}",vues().toString());
        api("delete",o("c",code,"admin",chef));KamilAvis.verifier(c,4000);
        assertTrue(KamilAvis.liste(c).isEmpty()&&vues().isEmpty()&&!KamilAvis.active(c));
    }

    @Test public void foule() throws Exception{
        code=creer(2,1);suivre(2);KamilAvis.verifier(c,4000);
        for(int i=1;i<=9;i++)prend("Lecteur"+(char)('A'+i),i);
        KamilAvis.verifier(c,4000);
        assertEquals("six demandes, puis un rappel",7,vues().size());
        assertEquals("D’autres demandes attendent votre réponse",vues().get(code+":plus"));
        KamilAvis.regarder(c,code);
        assertTrue(vues().isEmpty());
    }

    @Test public void suiviEnDirectPuisEspace() throws Exception{
        code=creer(1,1);suivre(1);
        assertTrue(KamilAvis.active(c));
        KamilVeille.ajuster(c);
        Intent demarre=shadowOf(RuntimeEnvironment.getApplication()).getNextStartedService();
        assertEquals(KamilVeille.class.getName(),demarre.getComponent().getClassName());
        AlarmManager a=c.getSystemService(AlarmManager.class);
        long dans=shadowOf(a).peekNextScheduledAlarm().getTriggerAtMs()-android.os.SystemClock.elapsedRealtime();
        assertTrue(""+dans,dans>14*60000&&dans<=15*60000);
        ServiceController<KamilVeille> s=Robolectric.buildService(KamilVeille.class,demarre).create().startCommand(0,1);
        assertTrue(KamilVeille.enMarche());
        Notification n=shadowOf(s.get()).getLastForegroundNotification();
        assertEquals("Vous serez prévenu à chaque part prise",n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals(android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,s.get().getForegroundServiceType());
        PowerManager.WakeLock eveil=ShadowPowerManager.getLatestWakeLock();
        assertTrue(eveil.isHeld());
        // Une prise est signalée au contrôle suivant, sans rien toucher.
        Thread.sleep(700);prend("Moussa",5);
        for(int i=0;i<100&&vues().isEmpty();i++)Thread.sleep(100);
        assertEquals("{"+code+":prises=Moussa a pris Juz 5}",vues().toString());
        // « Arrêter » : plus de suivi, plus de contrôle, jusqu'à ce qu'il rouvre un Kamil.
        s.withIntent(shadowOf(n.actions[0].actionIntent).getSavedIntent()).startCommand(0,2);
        assertTrue(shadowOf(s.get()).isStoppedBySelf());
        s.destroy();
        assertFalse(KamilVeille.enMarche()||eveil.isHeld()||KamilAvis.active(c));
        assertNull(shadowOf(a).peekNextScheduledAlarm());
        KamilAvis.regarder(c,code);
        assertTrue(KamilAvis.active(c));
        // Six heures atteintes : Android demande l'arrêt.
        ServiceController<KamilVeille> t=Robolectric.buildService(KamilVeille.class,demarre).create().startCommand(0,1);
        t.get().onTimeout(1,1);
        assertTrue(shadowOf(t.get()).isStoppedBySelf());
        t.destroy();
        KamilAvis.regarder(c,"");
        // Le contrôle espacé, et la reprise après un redémarrage.
        prend("Awa",6);
        for(String action:new String[]{KamilAvis.VEILLE,Intent.ACTION_BOOT_COMPLETED}){
            shadowOf(a).getScheduledAlarms().clear();
            new KamilRecepteur().onReceive(c,new Intent(action));
            for(int i=0;i<60&&shadowOf(a).peekNextScheduledAlarm()==null;i++)Thread.sleep(100);
            assertNotNull(action,shadowOf(a).peekNextScheduledAlarm());
        }
        assertEquals("Awa a pris Juz 6",vues().get(code+":prises"));
        assertEquals(8000,KamilVeille.delai(0));
        assertEquals(45000,KamilVeille.delai(30*60000));
        // Notifications refusées : aucun suivi inutile.
        shadowOf(m).setNotificationsEnabled(false);
        assertFalse(KamilAvis.active(c));
        shadowOf(m).setNotificationsEnabled(true);
        KamilAvis.noter(c,new JSONArray());
        assertTrue(vues().isEmpty()&&!KamilAvis.active(c));
    }

    @Test public void sansInternet() throws Exception{
        code="ABC234";
        KamilAvis.noter(c,new JSONArray().put(o("c",code,"local",true,"adm","","t","Kamil du Daara","av",2,"no",0,"u","Juz","s",new JSONArray(JUZ))).put(o("c","mauvais","adm",chef)).put(o("c","DEF567","adm","court")));
        assertEquals("entrées invalides écartées",1,KamilAvis.liste(c).size());
        assertFalse("rien à demander au serveur",KamilAvis.active(c));
        KamilAvis.local(c,o("c",code,"n",1,"a",517,"no",3,"nom","","part","Juz 5","dem",true));
        assertEquals("Lecteur 3 demande Juz 5",vues().get(code+":1:517"));
        toucher(avis(code+":1:517"),"Accepter");
        assertTrue(vues().isEmpty());
        KamilAvis.regarder(c,code);
        KamilAvis.local(c,o("c",code,"n",1,"a",517,"no",3,"nom","Awa","part","Juz 5","dem",true));
        assertTrue("à l'écran, rien n'est signalé",vues().isEmpty());
        KamilAvis.regarder(c,"");
        assertEquals("",KamilBridge.vise(new Intent().putExtra("kamil","../x")));
        assertEquals("",KamilBridge.vise(null));
        assertEquals("Juz 5 (suite) du Kamil n° 2",KamilAvis.partie(o("u","Juz","s",new JSONArray(JUZ)),2,520));
    }

    /** Le pont entre la page et Android : ce que la page écrit, et ce qu'elle reçoit. */
    @Test public void pontDeLaPage() throws Exception{
        Activity a=Robolectric.buildActivity(Activity.class).setup().get();
        WebView web=new WebView(a);
        KamilBridge pont=new KamilBridge(a,web);
        pont.install();
        List<String> recu=new ArrayList<>();
        JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recu.add(m);}};
        Uri origine=Uri.parse("https://appassets.androidplatform.net");
        java.util.function.Consumer<JSONObject> ecrit=x->{WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(x.toString()),origine,true,page);passer(50);};
        code=creer(2,1);
        web.loadUrl(origine+"/assets/www/index.html#kamil/"+code);

        // « Je valide » choisi : Android demande l'autorisation, et la page apprend la réponse.
        shadowOf(m).setNotificationsEnabled(false);
        ecrit.accept(o("i",7,"op","notifier"));
        assertEquals("[]",recu.toString());
        assertArrayEquals(new String[]{Manifest.permission.POST_NOTIFICATIONS},shadowOf(a).getLastRequestedPermission().requestedPermissions);
        pont.permission(82);passer(50);
        assertEquals(new JSONObject(recu.remove(0)).toString(),o("i",7,"ok",false,"e","refus").toString());
        ecrit.accept(o("i",8,"op","notifier"));
        shadowOf(m).setNotificationsEnabled(true);
        pont.permission(82);passer(50);
        assertEquals(8,new JSONObject(recu.get(0)).getInt("i"));
        assertTrue(new JSONObject(recu.remove(0)).getBoolean("ok"));

        // La liste arrive de n'importe quelle page de l'application ; un autre site, ou un cadre, n'est pas écouté.
        web.loadUrl(origine+"/assets/www/index.html#home");
        JSONObject liste=o("i",0,"op","veille","l",new JSONArray().put(o("c",code,"local",false,"adm",chef,"t","Grand Kamil du Daara","av",2,"no",0,"u","Juz","s",new JSONArray(JUZ))).put(o("c","ABC234","local",true,"adm","","t","Kamil du Wi-Fi","av",2,"no",0,"u","Juz","s",new JSONArray(JUZ))));
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(liste.toString()),Uri.parse("https://exemple.org"),true,page);
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(liste.toString()),origine,false,page);
        assertTrue(KamilAvis.liste(c).isEmpty());
        ecrit.accept(liste);
        assertEquals(2,KamilAvis.liste(c).size());
        assertEquals("le suivi démarre pendant que l'application est à l'écran",KamilVeille.class.getName(),shadowOf(a).getNextStartedService().getComponent().getClassName());

        // Kamil affiché : silence. L'organisateur quitte l'application : il est prévenu. Il revient : tout s'efface.
        web.loadUrl(origine+"/assets/www/index.html#kamil/"+code);
        ecrit.accept(o("i",0,"op","ecran","veille",true,"kamil",code));
        prend("Moussa Diop",5);
        KamilAvis.verifier(c,4000);
        assertTrue(vues().isEmpty());
        // Une demande arrivée dans les deux dernières secondes n'a peut-être pas été vue : elle serait signalée quand même.
        Thread.sleep(2500);
        pont.visible(false);
        Thread.sleep(2500);
        prend("Awa",6);
        KamilAvis.verifier(c,4000);
        assertEquals("{"+code+":1:641=Awa demande Juz 6}",vues().toString());
        pont.visible(true);
        assertTrue(vues().isEmpty());

        // Kamil sans Internet : la réponse donnée dans la notification revient à la page, qui tient ce Kamil.
        ecrit.accept(o("i",0,"op","avis","c","ABC234","n",1,"a",517,"no",3,"nom","Fatou","part","Juz 5","dem",true));
        toucher(avis("ABC234:1:517"),"Refuser");
        passer(50);
        assertEquals(o("op","decision","c","ABC234","n",1,"a",517,"no",3,"st",0).toString(),new JSONObject(recu.remove(0)).toString());
        pont.close();
        assertFalse(KamilBridge.decider("ABC234",1,517,3,1));
    }
}
