package org.turath.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Khatm Kamil : l'organisateur est prévenu d'une part prise ou demandée, même quand il regarde ailleurs.
 * La page locale confie ici la liste de ses Kamils à surveiller. Les noms des lecteurs ne sont jamais enregistrés :
 * ils ne vivent que dans la notification.
 */
final class KamilAvis {
    static final String PRISES="kamil-prises",SUIVI="kamil-suivi";
    static final String VEILLE="org.turath.app.KAMIL_VEILLE",REPONSE="org.turath.app.KAMIL_REPONSE";
    static final int NUMERO=94,RESULTAT=95,SEPARES=6;
    private static final String CODE="[A-Z2-9]{6}",JETON="[A-Za-z0-9_-]{22,64}";
    private static final long QUART=15*60000L;
    /** Le Kamil affiché en ce moment : son écran dit déjà tout, il n'est pas signalé une seconde fois. */
    private static volatile String visible="";
    private static long alerte;

    private KamilAvis(){}

    /* Ce que la page confie : la liste, puis ce qui est déjà vu. */
    private static SharedPreferences memoire(Context c){return c.getSharedPreferences("kamil-veille",Context.MODE_PRIVATE);}
    private static JSONObject etats(Context c){try{return new JSONObject(memoire(c).getString("etats","{}"));}catch(JSONException e){return new JSONObject();}}
    static List<JSONObject> liste(Context c){
        List<JSONObject> l=new ArrayList<>();
        try{JSONArray a=new JSONArray(memoire(c).getString("liste","[]"));for(int i=0;i<a.length();i++)l.add(a.getJSONObject(i));}catch(JSONException ignored){}
        return l;
    }
    static JSONObject trouver(Context c,String code){for(JSONObject k:liste(c))if(k.optString("c").equals(code))return k;return null;}
    /** Un Kamil en ligne à surveiller, notifications permises et surveillance non arrêtée. */
    static boolean active(Context c){
        if(memoire(c).getBoolean("pause",false)||!permises(c))return false;
        for(JSONObject k:liste(c))if(!k.optBoolean("local"))return true;
        return false;
    }
    static boolean permises(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(!m.areNotificationsEnabled())return false;
        NotificationChannel n=m.getNotificationChannel(PRISES);
        return n==null||n.getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    static synchronized void noter(Context c,JSONArray l) throws JSONException{
        JSONArray garde=new JSONArray();
        JSONObject avant=etats(c),apres=new JSONObject();
        for(int i=0;i<l.length()&&garde.length()<30;i++){
            JSONObject k=l.getJSONObject(i);
            String code=k.optString("c");
            if(!code.matches(CODE)||!k.optBoolean("local")&&!k.optString("adm").matches(JETON))continue;
            garde.put(k);
            // Un Kamil qui entre dans la liste : seul ce qui arrive ensuite est signalé.
            JSONObject e=avant.optJSONObject(code);
            apres.put(code,e!=null?e:new JSONObject().put("vu",System.currentTimeMillis()));
        }
        for(java.util.Iterator<String> i=avant.keys();i.hasNext();){String code=i.next();if(!apres.has(code))effacer(c,code);}
        memoire(c).edit().putString("liste",garde.toString()).putString("etats",apres.toString()).apply();
    }
    private static synchronized void retenir(Context c,String code,JSONObject e) throws JSONException{
        JSONObject t=etats(c);
        if(t.has(code))memoire(c).edit().putString("etats",t.put(code,e).toString()).apply();
    }
    private static synchronized void oublier(Context c,String code){
        JSONArray l=new JSONArray();
        for(JSONObject k:liste(c))if(!k.optString("c").equals(code))l.put(k);
        try{noter(c,l);}catch(JSONException ignored){}
    }
    /** L'écran d'un Kamil s'ouvre ou se ferme : tout ce qu'il montre est vu, ses notifications s'effacent. */
    static void regarder(Context c,String code){
        String avant=visible;
        visible=code;
        for(String x:avant.equals(code)?new String[]{code}:new String[]{avant,code})if(!x.isEmpty()){
            JSONObject e=etats(c).optJSONObject(x);
            if(e==null)continue;
            try{e.put("vu",System.currentTimeMillis());e.remove("dits");retenir(c,x,e);}catch(JSONException ignored){}
            effacer(c,x);
        }
        if(!code.isEmpty()&&memoire(c).getBoolean("pause",false))memoire(c).edit().putBoolean("pause",false).apply();
    }
    /** « Arrêter » : plus rien n'est signalé jusqu'à ce que l'organisateur rouvre un Kamil. */
    static void arreter(Context c){memoire(c).edit().putBoolean("pause",true).apply();armer(c);}

    /** Interroge le serveur pour chaque Kamil en ligne qui n'est pas à l'écran. Rend vrai si l'un d'eux a changé. */
    static boolean verifier(Context c,int patience){
        boolean change=false;
        for(JSONObject k:liste(c)){
            String code=k.optString("c");
            if(k.optBoolean("local")||code.equals(visible))continue;
            try{
                JSONObject e=etats(c).optJSONObject(code);
                if(e==null)continue;
                JSONObject d=new JSONObject().put("c",code).put("admin",k.getString("adm")).put("d",1);
                if(e.has("v"))d.put("v",e.getInt("v")).put("l",e.getInt("l"));
                JSONObject r=new JSONObject(KamilBridge.appeler(new JSONObject().put("p_action","state").put("p_data",d).toString(),patience));
                // Clos, ou disparu : il n'est plus à suivre. Tout autre refus (serveur très demandé) est passager : on repassera.
                if(r.optInt("z")==1||"code".equals(r.optString("e"))){oublier(c,code);continue;}
                if(r.has("e"))continue;
                JSONArray qui=r.optJSONArray("who");
                // Pendant l'échange, l'organisateur a pu ouvrir ce Kamil ou toucher « Vu ».
                JSONObject f=etats(c).optJSONObject(code);
                if(f==null||code.equals(visible))continue;
                if(qui!=null){change|=e.has("v");prevenir(c,k,qui,f);}
                retenir(c,code,f.put("v",r.getInt("v")).put("l",r.getInt("l")));
            }catch(IOException|JSONException|RuntimeException ignored){}
        }
        return change;
    }

    /**
     * Les lignes du serveur : [tour, verset, statut, nom, âge, vu, position, numéro, prise par le lecteur lui-même], ou [tour, verset, 0].
     * Sont signalées celles arrivées depuis que l'organisateur a regardé, une seule fois chacune.
     */
    static void prevenir(Context c,JSONObject k,JSONArray qui,JSONObject e) throws JSONException{
        String code=k.getString("c");
        boolean dem=k.optInt("av")==2;
        int moi=k.optInt("no");
        long depuis=(System.currentTimeMillis()-e.optLong("vu"))/1000+2;
        JSONArray dits=e.optJSONArray("dits");
        if(dits==null)dits=new JSONArray();
        for(int i=0;i<qui.length();i++){
            JSONArray w=qui.getJSONArray(i);
            int n=w.getInt(0),a=w.getInt(1),st=w.getInt(2),no=w.optInt(7);
            // Demande retirée, ou réponse déjà donnée ailleurs : sa notification n'a plus lieu d'être.
            if(dem&&st!=3)annuler(c,code+":"+n+":"+a);
            if(dem?st!=3:st!=1&&st!=2)continue;
            if(w.optInt(8)!=1||moi>0&&no==moi||w.getLong(4)>depuis)continue;
            String cle=n+":"+a+":"+no;
            boolean dit=false;
            for(int j=0;j<dits.length()&&!dit;j++)dit=cle.equals(dits.getString(j));
            if(dit)continue;
            dits.put(cle);
            signaler(c,k,n,a,no,w.optString(3),partie(k,n,a),dem);
        }
        if(dits.length()>1500)dits=new JSONArray();
        e.put("dits",dits);
    }
    /** « Juz 5 », et le tour quand il y en a plusieurs. */
    static String partie(JSONObject k,int n,int a){
        JSONArray s=k.optJSONArray("s");
        int i=0,l=s==null?0:s.length();
        while(i+1<l&&s.optInt(i+1)<=a)i++;
        return k.optString("u","Part")+" "+(i+1)+(l>0&&s.optInt(i)<a?" (suite)":"")+(n>1?" du Kamil n° "+n:"");
    }

    /* Notifications. */
    static void canaux(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel p=new NotificationChannel(PRISES,"Khatm Kamil : parts prises et demandes",NotificationManager.IMPORTANCE_HIGH);
        p.setDescription("Quand un lecteur prend ou demande une part d’un Kamil que vous organisez.");
        p.enableVibration(true);
        m.createNotificationChannel(p);
        NotificationChannel s=new NotificationChannel(SUIVI,"Khatm Kamil : suivi en cours",NotificationManager.IMPORTANCE_LOW);
        s.setShowBadge(false);
        m.createNotificationChannel(s);
    }
    static PendingIntent ouvrir(Context c,String code){
        Intent i=new Intent(c,MainActivity.class).setData(Uri.parse("turath-kamil:"+code)).putExtra("kamil",code).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private static Notification.Builder base(Context c,String canal,String titre,String texte,String code){
        return new Notification.Builder(c,canal).setSmallIcon(android.R.drawable.ic_menu_agenda).setColor(0xFF0B4A3B).setContentTitle(titre).setContentText(texte).setContentIntent(ouvrir(c,code)).setAutoCancel(true);
    }
    /** Écran verrouillé : ni nom ni part, si le réglage du téléphone demande de les cacher. */
    private static Notification publique(Context c,boolean dem,String code){return base(c,PRISES,"Khatm Kamil",dem?"Une demande attend votre réponse.":"Une part vient d’être prise.",code).build();}
    private static PendingIntent choix(Context c,String code,int n,int a,int no,int st,String qui,String part){
        Intent i=new Intent(c,KamilRecepteur.class).setAction(REPONSE).setData(Uri.parse("turath-kamil:"+code+"/"+n+"/"+a+"/"+no+"/"+st))
            .putExtra("c",code).putExtra("n",n).putExtra("a",a).putExtra("no",no).putExtra("st",st).putExtra("qui",qui).putExtra("part",part);
        return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private static List<StatusBarNotification> affichees(Context c,String debut){
        List<StatusBarNotification> l=new ArrayList<>();
        for(StatusBarNotification s:c.getSystemService(NotificationManager.class).getActiveNotifications())if(s.getId()==NUMERO&&s.getTag()!=null&&s.getTag().startsWith(debut))l.add(s);
        return l;
    }
    private static void annuler(Context c,String marque){c.getSystemService(NotificationManager.class).cancel(marque,NUMERO);}
    static void effacer(Context c,String code){for(StatusBarNotification s:affichees(c,code+":"))annuler(c,s.getTag());}

    /** Une demande a sa propre notification, avec « Accepter » et « Refuser » ; les prises d'un Kamil se rassemblent en une seule. */
    static void signaler(Context c,JSONObject k,int n,int a,int no,String nom,String part,boolean dem){
        if(!permises(c))return;
        canaux(c);
        String code=k.optString("c"),titre=k.optString("t","Khatm Kamil"),qui=nom.isEmpty()?no>0?"Lecteur "+no:"Un lecteur":nom;
        NotificationManager m=c.getSystemService(NotificationManager.class);
        // Plusieurs arrivées à la suite ne sonnent qu'une fois. Et aucune ne coupe l'appel ou le réveil d'une prière : Android n'a qu'un lecteur.
        long t=SystemClock.elapsedRealtime();
        boolean muet=PriereRappel.joue(c,m),calme=muet||alerte>0&&t-alerte<8000;
        if(!calme)alerte=t;
        if(dem){
            int autres=affichees(c,code+":").size();
            if(autres<SEPARES){m.notify(code+":"+n+":"+a,NUMERO,demande(c,code,titre,n,a,no,qui,part,null).setOnlyAlertOnce(calme).setGroupAlertBehavior(calme?Notification.GROUP_ALERT_SUMMARY:Notification.GROUP_ALERT_ALL).build());return;}
            m.notify(code+":plus",NUMERO,base(c,PRISES,"D’autres demandes attendent votre réponse",titre,code).setGroup("kamil-"+code).setGroupAlertBehavior(muet?Notification.GROUP_ALERT_SUMMARY:Notification.GROUP_ALERT_ALL).setOnlyAlertOnce(true).setPublicVersion(publique(c,true,code)).build());
            return;
        }
        List<CharSequence> lignes=new ArrayList<>();
        lignes.add(qui+" · "+part);
        int nb=1;
        for(StatusBarNotification s:affichees(c,code+":prises")){
            nb+=s.getNotification().extras.getInt("nb",1);
            CharSequence[] l=s.getNotification().extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
            if(l!=null)for(CharSequence x:l)if(lignes.size()<6)lignes.add(x);
        }
        Notification.InboxStyle boite=new Notification.InboxStyle().setSummaryText(titre);
        for(CharSequence x:lignes)boite.addLine(x);
        Notification.Builder b=base(c,PRISES,nb==1?qui+" a pris "+part:nb+" nouvelles prises",titre,code).setStyle(boite).setNumber(nb).setOnlyAlertOnce(calme).setPublicVersion(publique(c,false,code));
        b.getExtras().putInt("nb",nb);
        if(muet)b.setGroup("kamil-"+code).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
        m.notify(code+":prises",NUMERO,b.build());
    }
    private static Notification.Builder demande(Context c,String code,String titre,int n,int a,int no,String qui,String part,String note){
        return base(c,PRISES,qui+" demande "+part,note==null?titre:note,code).setGroup("kamil-"+code).setAutoCancel(false).setPublicVersion(publique(c,true,code))
            .addAction(new Notification.Action.Builder((Icon)null,"Accepter",choix(c,code,n,a,no,1,qui,part)).build())
            .addAction(new Notification.Action.Builder((Icon)null,"Refuser",choix(c,code,n,a,no,0,qui,part)).build());
    }
    /** Une prise arrivée chez cet appareil, dans un Kamil sans Internet. */
    static void local(Context c,JSONObject o){
        JSONObject k=trouver(c,o.optString("c"));
        if(k==null||!k.optBoolean("local")||k.optString("c").equals(visible))return;
        signaler(c,k,o.optInt("n"),o.optInt("a"),o.optInt("no"),o.optString("nom"),o.optString("part"),o.optBoolean("dem"));
    }

    /** « Accepter » ou « Refuser », touché dans la notification. */
    static void repondre(Context c,Intent i){
        String code=i.getStringExtra("c"),qui=i.getStringExtra("qui"),part=i.getStringExtra("part");
        int n=i.getIntExtra("n",0),a=i.getIntExtra("a",0),no=i.getIntExtra("no",0),st=i.getIntExtra("st",1);
        JSONObject k=code==null?null:trouver(c,code);
        if(k==null)return;
        String marque=code+":"+n+":"+a,dit=st==1?"Accepté : "+qui+" peut lire "+part+".":"Refusé. "+part+" est de nouveau libre.";
        if(k.optBoolean("local")){
            annuler(c,marque);
            if(KamilBridge.decider(code,n,a,no,st))confirmer(c,dit,code);
            return;
        }
        try{
            JSONObject d=new JSONObject().put("c",code).put("admin",k.getString("adm")).put("lot",new JSONArray().put(new JSONArray().put(n).put(a).put(3).put(no))).put("st",st);
            JSONObject r=new JSONObject(KamilBridge.appeler(new JSONObject().put("p_action","mark").put("p_data",d).toString(),4000));
            annuler(c,marque);
            confirmer(c,r.optInt("nb")>0?dit:"Cette demande a été retirée.",code);
        }catch(IOException|JSONException|RuntimeException e){
            c.getSystemService(NotificationManager.class).notify(marque,NUMERO,demande(c,code,k.optString("t"),n,a,no,qui,part,"Pas de réseau. Touchez de nouveau votre réponse.").setOnlyAlertOnce(true).build());
        }
    }
    private static void confirmer(Context c,String texte,String code){
        canaux(c);
        c.getSystemService(NotificationManager.class).notify(RESULTAT,base(c,SUIVI,"Khatm Kamil",texte,code).setTimeoutAfter(6000).build());
    }

    /** Un contrôle de temps en temps, quand le suivi en direct est arrêté ou que le téléphone a redémarré. */
    static void armer(Context c){
        AlarmManager m=c.getSystemService(AlarmManager.class);
        PendingIntent p=PendingIntent.getBroadcast(c,0,new Intent(c,KamilRecepteur.class).setAction(VEILLE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        if(active(c))m.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,SystemClock.elapsedRealtime()+QUART,p);else m.cancel(p);
    }
}
