package org.turath.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Les rappels du calendrier spirituel. La page confie ici, pour l'année qui vient, des jours, une heure et deux lignes par rappel
 * (« Kazu Rajab dans 2 jours ») : c'est elle qui connaît le calendrier lunaire. La liste est gardée sur l'appareil ; une seule alarme
 * attend le prochain rappel, puis se repose. Elle est remise après un redémarrage, une mise à jour ou un changement d'heure, sans que
 * l'application ait besoin d'être ouverte. Un rappel manqué parce que le téléphone était éteint est montré au rallumage, tant que c'est
 * encore le même jour. Rien ne sort de l'appareil.
 * L'alarme n'est pas « exacte » : Android peut la retarder de quelques minutes pour épargner la batterie.
 */
public final class CalendrierRappel extends BroadcastReceiver {
    static final String SONNE="org.turath.app.CALENDRIER_RAPPEL",CANAL="calendrier_rappels",DISCRET="TURÂTH",PHRASE="Un temps fort approche.";
    private static final String PREFS="calendrier_rappels",LISTE="liste",VU="vu";
    private static final int MAX=60,TITRE=60,TEXTE=90;
    /** Toujours 0 dans l'application : les essais s'en servent pour avancer l'horloge. */
    static long avance=0;
    private static long heure(){return System.currentTimeMillis()+avance;}

    /** L'alarme, un redémarrage, une mise à jour, un changement d'heure : on montre ce qui est dû aujourd'hui, puis on attend la suite. */
    @Override public void onReceive(Context c,Intent i){
        sonner(c);
        programmer(c);
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    private static JSONArray liste(Context c){try{return new JSONArray(prefs(c).getString(LISTE,"[]"));}catch(JSONException e){return new JSONArray();}}
    private static long instant(JSONObject o){return CalendrierRegles.instant(o.optString("date"),o.optString("heure"),TimeZone.getDefault());}

    /** La page donne la liste des rappels à venir : elle est contrôlée, gardée, et l'alarme est reposée. Une liste vide les arrête tous. */
    static void regler(Context c,JSONArray l){
        // Ce qui était dû dans l'ancienne liste est montré avant qu'elle soit remplacée : la nouvelle ne contient que l'avenir.
        sonner(c);
        long ici=heure();
        JSONArray net=new JSONArray();
        for(int k=0;l!=null&&k<l.length()&&net.length()<MAX;k++){
            JSONObject o=l.optJSONObject(k);
            if(o==null||!CalendrierRegles.repere(o.optString("id"))||!CalendrierRegles.vers(o.optString("vers",null)))continue;
            try{
                JSONObject n=new JSONObject().put("id",o.optString("id")).put("vers",o.optString("vers")).put("date",o.optString("date")).put("heure",o.optString("heure"))
                    .put("titre",CalendrierRegles.ligne(o.optString("titre"),DISCRET,TITRE)).put("texte",CalendrierRegles.ligne(o.optString("texte"),PHRASE,TEXTE));
                if(instant(n)>ici)net.put(n);
            }catch(JSONException ignored){}
        }
        prefs(c).edit().putString(LISTE,net.toString()).putLong(VU,ici).apply();
        programmer(c);
    }
    private static PendingIntent alarme(Context c){
        return PendingIntent.getBroadcast(c,74,new Intent(c,CalendrierRappel.class).setAction(SONNE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void programmer(Context c){
        AlarmManager m=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        if(m==null)return;
        JSONArray l=liste(c);long tot=0,ici=heure();
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            long t=instant(o);
            if(t>ici&&(tot==0||t<tot))tot=t;
        }
        PendingIntent p=alarme(c);
        if(tot==0){m.cancel(p);return;}
        try{m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,tot,p);}catch(RuntimeException ignored){}
    }
    private static Notification.Builder avis(Context c,String titre,String texte){
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CANAL):new Notification.Builder(c);
        return b.setSmallIcon(android.R.drawable.ic_menu_my_calendar).setColor(0xFF0E4D36).setContentTitle(titre).setContentText(texte).setCategory(Notification.CATEGORY_EVENT).setAutoCancel(true);
    }
    /** Montre un avis pour chaque rappel dont l'heure est passée depuis la dernière fois, si son jour n'est pas fini. */
    private static void sonner(Context c){
        SharedPreferences s=prefs(c);long ici=heure(),depuis=Math.min(s.getLong(VU,ici),ici);
        s.edit().putLong(VU,ici).apply();
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null||(Build.VERSION.SDK_INT>=24&&!m.areNotificationsEnabled()))return;
        JSONArray l=liste(c);
        boolean canal=false;
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            String vers=o.optString("vers",null);
            if(!CalendrierRegles.vers(vers)||!CalendrierRegles.du(o.optString("date"),o.optString("heure"),depuis,ici,TimeZone.getDefault()))continue;
            if(!canal&&Build.VERSION.SDK_INT>=26){
                NotificationChannel n=new NotificationChannel(CANAL,"Temps forts du calendrier",NotificationManager.IMPORTANCE_DEFAULT);
                n.setDescription("Les rappels que vous avez choisis avant un temps fort de l'année lunaire.");
                m.createNotificationChannel(n);
            }
            canal=true;
            Intent i=new Intent(c,MainActivity.class).setData(Uri.parse("turath-calendrier:"+vers)).putExtra("calendrier",vers).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent p=PendingIntent.getActivity(c,vers.hashCode(),i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            String titre=CalendrierRegles.ligne(o.optString("titre"),DISCRET,TITRE),texte=CalendrierRegles.ligne(o.optString("texte"),PHRASE,TEXTE);
            // Sur un écran verrouillé qui masque le contenu sensible, seule la version neutre se montre : la tradition que l'on suit reste à soi.
            Notification.Builder b=avis(c,titre,texte).setContentIntent(p).setStyle(new Notification.BigTextStyle().bigText(texte)).setWhen(instant(o)).setShowWhen(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(avis(c,DISCRET,PHRASE).build());
            PriereRappel.accompagner(c,m,b,"calendrier");
            // Le rappel d'un même temps fort remplace le précédent : « dans 7 jours », puis « dans 2 jours », puis le jour venu.
            try{m.notify("calendrier",vers.hashCode(),b.build());}catch(RuntimeException ignored){}
        }
    }
}
