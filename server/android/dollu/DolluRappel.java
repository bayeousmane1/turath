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
 * Les rappels de récitation d'un Dollu. La liste (repère, titre, jours, heures) est gardée sur l'appareil ; une seule alarme
 * attend le prochain rappel, puis se repose. Elle est remise après un redémarrage, une mise à jour ou un changement d'heure.
 * Rien ne sort de l'appareil. L'alarme n'est pas « exacte » : Android peut la retarder de quelques minutes pour épargner la batterie.
 */
public final class DolluRappel extends BroadcastReceiver {
    static final String SONNE="org.turath.app.DOLLU_RAPPEL",CANAL="dollu_rappels";
    private static final String PREFS="dollu_rappels",LISTE="liste",VU="vu";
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
    private static String[] heures(JSONObject o){JSONArray h=o.optJSONArray("heures");int n=h==null?0:Math.min(4,h.length());String[] r=new String[n];for(int k=0;k<n;k++)r[k]=h.optString(k);return r;}

    /** La page donne la liste des Dollu à rappeler : elle est contrôlée, gardée, et l'alarme est reposée. */
    static void regler(Context c,JSONArray l){
        // Ce qui était dû dans l'ancienne liste est montré avant qu'elle soit remplacée.
        sonner(c);
        JSONArray net=new JSONArray();
        for(int k=0;l!=null&&k<l.length()&&net.length()<40;k++){
            JSONObject o=l.optJSONObject(k);
            if(o==null||!DolluRegles.repere(o.optString("id")))continue;
            int[] j=jours(o);String[] h=heures(o);
            if(DolluRegles.prochain(j,h,heure(),TimeZone.getDefault())==0)continue;
            try{net.put(new JSONObject().put("id",o.optString("id")).put("titre",DolluRegles.titre(o.optString("titre"))).put("jours",o.optJSONArray("jours")).put("heures",o.optJSONArray("heures")));}catch(JSONException ignored){}
        }
        prefs(c).edit().putString(LISTE,net.toString()).putLong(VU,heure()).apply();
        programmer(c);
    }
    private static PendingIntent alarme(Context c){
        return PendingIntent.getBroadcast(c,71,new Intent(c,DolluRappel.class).setAction(SONNE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void programmer(Context c){
        AlarmManager m=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        if(m==null)return;
        JSONArray l=liste(c);long tot=0,ici=heure();
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            long t=DolluRegles.prochain(jours(o),heures(o),ici,TimeZone.getDefault());
            if(t!=0&&(tot==0||t<tot))tot=t;
        }
        PendingIntent p=alarme(c);
        if(tot==0){m.cancel(p);return;}
        try{m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,tot,p);}catch(RuntimeException ignored){}
    }
    /** Montre un rappel pour chaque Dollu dont l'heure vient de passer, depuis la dernière fois. */
    static void sonner(Context c){
        SharedPreferences s=prefs(c);long ici=heure(),depuis=Math.max(s.getLong(VU,0),ici-FENETRE);
        s.edit().putLong(VU,ici).apply();
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null||(Build.VERSION.SDK_INT>=24&&!m.areNotificationsEnabled()))return;
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel n=new NotificationChannel(CANAL,"Rappels Dollu",NotificationManager.IMPORTANCE_DEFAULT);
            n.setDescription("L’heure de réciter un Dollu, aux jours que vous avez choisis.");
            m.createNotificationChannel(n);
        }
        JSONArray l=liste(c);
        for(int k=0;k<l.length();k++){
            JSONObject o=l.optJSONObject(k);if(o==null)continue;
            long t=DolluRegles.prochain(jours(o),heures(o),depuis-1,TimeZone.getDefault());
            if(t==0||t>ici)continue;
            String id=o.optString("id");
            Intent i=new Intent(c,MainActivity.class).setData(Uri.parse("turath-dollu:"+id)).putExtra("dollu",id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent p=PendingIntent.getActivity(c,id.hashCode(),i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CANAL):new Notification.Builder(c);
            b.setSmallIcon(android.R.drawable.ic_menu_agenda).setColor(0xFF0E4D36).setContentTitle(DolluRegles.titre(o.optString("titre")))
             .setContentText("C’est l’heure de ton Dollu. Touche pour l’ouvrir.").setContentIntent(p).setAutoCancel(true).setWhen(t).setShowWhen(true);
            PriereRappel.accompagner(c,m,b,"dollu");
            try{m.notify("dollu",id.hashCode(),b.build());}catch(RuntimeException ignored){}
        }
    }
}
