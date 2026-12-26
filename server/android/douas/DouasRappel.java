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
 * Les rappels du carnet de douas. La page ne confie ici que des jours, une heure et deux lignes neutres : jamais une intention.
 * La liste est gardée sur l'appareil ; une seule alarme attend le prochain rappel, puis se repose. Elle est remise après un redémarrage,
 * une mise à jour ou un changement d'heure, sans que le carnet ait besoin d'être ouvert. Rien ne sort de l'appareil.
 * L'alarme n'est pas « exacte » : Android peut la retarder de quelques minutes pour épargner la batterie.
 */
public final class DouasRappel extends BroadcastReceiver {
    static final String SONNE="org.turath.app.DOUAS_RAPPEL",CANAL="douas_rappels",DISCRET="TURÂTH",PHRASE="C’est le moment que tu as choisi.";
    private static final String PREFS="douas_rappels",LISTE="liste",VU="vu";
    /** L'alarme n'est pas exacte : Android la livre jusqu'à une heure après. Au-delà, le moment est passé. */
    private static final long FENETRE=65*60*1000L;
    /** Toujours 0 dans l'application : les essais s'en servent pour avancer l'horloge. */
    static long avance=0;
    private static long heure(){return System.currentTimeMillis()+avance;}

    @Override public void onReceive(Context c,Intent i){
        String a=i==null?null:i.getAction();
        if(SONNE.equals(a))sonner(c);
        programmer(c);
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    private static JSONArray liste(Context c){try{return new JSONArray(prefs(c).getString(LISTE,"[]"));}catch(JSONException e){return new JSONArray();}}
    private static int[] jours(JSONObject o){JSONArray j=o.optJSONArray("jours");int n=j==null?0:Math.min(7,j.length());int[] r=new int[n];for(int k=0;k<n;k++)r[k]=j.optInt(k,-1);return r;}
    private static String[] heures(JSONObject o){JSONArray h=o.optJSONArray("heures");int n=h==null?0:Math.min(2,h.length());String[] r=new String[n];for(int k=0;k<n;k++)r[k]=h.optString(k);return r;}
    /** Le prochain instant d'un rappel après « depuis » : celui d'une date notée, ou celui d'un moment qui revient. */
    private static long prochain(JSONObject o,long depuis){
        String[] h=heures(o);
        if(o.has("date"))return h.length==0?0:DouasRegles.leJour(o.optString("date"),h[0],depuis,TimeZone.getDefault());
        return DouasRegles.prochain(jours(o),h,depuis,TimeZone.getDefault());
    }

    /** La page donne la liste des rappels : elle est contrôlée, gardée, et l'alarme est reposée. Une liste vide les arrête tous. */
    static void regler(Context c,JSONArray l){
        // Ce qui était dû dans l'ancienne liste est montré avant qu'elle soit remplacée.
        sonner(c);
        JSONArray net=new JSONArray();
        for(int k=0;l!=null&&k<l.length()&&net.length()<60;k++){
            JSONObject o=l.optJSONObject(k);
            if(o==null||!DouasRegles.repere(o.optString("id"))||!DouasRegles.vers(o.optString("vers")))continue;
            try{
                JSONObject n=new JSONObject().put("id",o.optString("id")).put("vers",o.optString("vers"))
                    .put("titre",DouasRegles.ligne(o.optString("titre"),DISCRET,60)).put("texte",DouasRegles.ligne(o.optString("texte"),PHRASE,80)).put("heures",o.optJSONArray("heures"));
                if(o.has("date"))n.put("date",o.optString("date"));else n.put("jours",o.optJSONArray("jours"));
                if(prochain(n,heure())!=0)net.put(n);
            }catch(JSONException ignored){}
        }
        prefs(c).edit().putString(LISTE,net.toString()).putLong(VU,heure()).apply();
        programmer(c);
    }
    private static PendingIntent alarme(Context c){
        return PendingIntent.getBroadcast(c,73,new Intent(c,DouasRappel.class).setAction(SONNE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void programmer(Context c){
        AlarmManager m=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        if(m==null)return;
        JSONArray l=liste(c);long tot=0,ici=heure();
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            long t=prochain(o,ici);
            if(t!=0&&(tot==0||t<tot))tot=t;
        }
        PendingIntent p=alarme(c);
        if(tot==0){m.cancel(p);return;}
        try{m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,tot,p);}catch(RuntimeException ignored){}
    }
    private static Notification.Builder avis(Context c,String titre,String texte){
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CANAL):new Notification.Builder(c);
        return b.setSmallIcon(android.R.drawable.ic_menu_agenda).setColor(0xFF0E4D36).setContentTitle(titre).setContentText(texte).setCategory(Notification.CATEGORY_REMINDER).setAutoCancel(true);
    }
    /** Montre un rappel pour chaque moment dont l'heure vient de passer, depuis la dernière fois. */
    static void sonner(Context c){
        SharedPreferences s=prefs(c);long ici=heure(),depuis=Math.max(s.getLong(VU,0),ici-FENETRE);
        s.edit().putLong(VU,ici).apply();
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null||(Build.VERSION.SDK_INT>=24&&!m.areNotificationsEnabled()))return;
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel n=new NotificationChannel(CANAL,"Rappels du carnet",NotificationManager.IMPORTANCE_DEFAULT);
            n.setDescription("Le moment que vous avez choisi pour revenir à votre carnet.");
            m.createNotificationChannel(n);
        }
        JSONArray l=liste(c);
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            long t=prochain(o,depuis-1);
            if(t==0||t>ici)continue;
            String vers=o.optString("vers");
            if(!DouasRegles.vers(vers))continue;
            Intent i=new Intent(c,MainActivity.class).setData(Uri.parse("turath-douas:"+vers)).putExtra("douas",vers).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent p=PendingIntent.getActivity(c,vers.hashCode(),i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            // Sur un écran verrouillé qui masque le contenu sensible, seule la version neutre se montre, quel que soit le titre choisi.
            Notification.Builder b=avis(c,DouasRegles.ligne(o.optString("titre"),DISCRET,60),DouasRegles.ligne(o.optString("texte"),PHRASE,80)).setContentIntent(p)
                .setWhen(t).setShowWhen(true).setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(avis(c,DISCRET,PHRASE).build());
            PriereRappel.accompagner(c,m,b,"douas");
            // Plusieurs dates le même jour ne font qu'un seul avis.
            try{m.notify("douas",vers.hashCode(),b.build());}catch(RuntimeException ignored){}
        }
    }
}
