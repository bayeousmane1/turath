package org.turath.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.UserManager;
import org.json.JSONArray;
import org.json.JSONException;

/**
 * Le réveil du Fajr quand le téléphone a redémarré dans la nuit et attend encore son code. Android garde alors les réglages des
 * applications sous clé et ne prévient pas leurs récepteurs ordinaires : une mise à jour du téléphone à trois heures du matin ferait
 * manquer le Fajr. Les prochains réveils sont donc recopiés à part, là où le téléphone peut lire avant son code : un instant et un
 * titre chacun, sans la ville. Dès que le téléphone est déverrouillé, PriereRappel reprend la main.
 */
public final class PriereVeille extends BroadcastReceiver {
    static final String SONNE="org.turath.app.PRIERE_VEILLE",SECOURS="priere_reveil_secours";
    private static final String PREFS="priere_veille",REVEILS="reveils",CANAL="canal",NOM="nom",FAIT="fait",PLUS_TARD="plus_tard";
    /** Une semaine : la liste est refaite à chaque rappel, à chaque ouverture et à chaque réglage. */
    private static final int NOMBRE=7;

    private static SharedPreferences prefs(Context c){return c.createDeviceProtectedStorageContext().getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    private static boolean ouvert(Context c){UserManager u=c.getSystemService(UserManager.class);return u==null||u.isUserUnlocked();}
    private static PendingIntent alarme(Context c){return PriereRappel.vers(c,PriereVeille.class,81,SONNE);}

    /** Téléphone déverrouillé : recopie les prochains réveils, ou les retire quand il n'y en a plus. */
    static void garder(Context c,PriereRegles.Annee a,long ici){
        JSONArray l=new JSONArray();
        if(a!=null)for(PriereRegles.Rappel r:PriereRegles.reveils(a,ici,NOMBRE))l.put(new JSONArray().put(r.t).put(PriereRegles.titre(a,r)).put(r.fin));
        SharedPreferences s=prefs(c);
        String neuf=l.toString(),canal=PriereRappel.canal(c,PriereRappel.REVEIL);
        if(l.length()==0){if(s.contains(REVEILS))s.edit().remove(REVEILS).apply();}
        else if(!neuf.equals(s.getString(REVEILS,null))||!canal.equals(s.getString(CANAL,null)))s.edit().putString(REVEILS,neuf).putString(CANAL,canal).putString(NOM,a.noms[0]).apply();
        // Le canal existe d'avance : son réglage reste lisible quand tout le reste est sous clé.
        if(l.length()>0)PriereRappel.canaux(c);
        AlarmManager m=c.getSystemService(AlarmManager.class);
        if(m!=null)m.cancel(alarme(c));
    }
    /** Téléphone déverrouillé : ce qui a déjà sonné ne sonne pas une seconde fois, et dix minutes demandées restent dues. */
    static void ceder(Context c){
        SharedPreferences s=prefs(c);
        long fait=s.getLong(FAIT,0),tard=s.getLong(PLUS_TARD,0);
        if(fait==0&&tard==0)return;
        PriereRappel.dejaSonne(c,fait,tard);
        s.edit().remove(FAIT).remove(PLUS_TARD).apply();
    }

    @Override public void onReceive(Context c,Intent i){
        String a=i==null?null:i.getAction();
        boolean arret=PriereRappel.ARRET.equals(a),encore=PriereRappel.ENCORE.equals(a);
        if(ouvert(c)){
            if(arret||encore)new PriereRappel().onReceive(c,i);
            return;
        }
        long ici=PriereRappel.heure();
        if(arret||encore){
            PriereRappel.effacer(c);
            prefs(c).edit().putLong(PLUS_TARD,encore?ici+PriereRappel.DIX:0).apply();
        }else sonner(c,ici);
        programmer(c,ici);
    }
    private static void sonner(Context c,long ici){
        SharedPreferences s=prefs(c);
        long fait=s.getLong(FAIT,0),tard=s.getLong(PLUS_TARD,0),t=0;
        String titre=null;
        // Sans l'autorisation des alarmes exactes, Android livre en retard, ici comme après le code. Mais jamais après le lever du soleil.
        long retard=PriereRappel.exact(c)?PriereRegles.RETARD:PriereRegles.RETARD_ANDROID;
        JSONArray l=liste(s);
        for(int k=0;k<l.length();k++){
            JSONArray r=l.optJSONArray(k);
            if(r!=null&&r.optLong(0)>fait&&r.optLong(0)<=ici&&ici<Math.min(r.optLong(0)+retard,r.optLong(2,Long.MAX_VALUE))){t=r.optLong(0);titre=r.optString(1);}
        }
        if(titre!=null)s.edit().putLong(FAIT,t).apply();
        else if(tard!=0&&tard<=ici){
            s.edit().remove(PLUS_TARD).apply();
            if(ici<tard+PriereRappel.DIX){t=tard;titre=s.getString(NOM,"Fajr");}
        }
        if(titre!=null)montrer(c,s.getString(CANAL,""),titre,t==tard?"Dix minutes ont passé.":PriereRegles.commence(t,ici),t);
    }
    private static JSONArray liste(SharedPreferences s){try{return new JSONArray(s.getString(REVEILS,"[]"));}catch(JSONException e){return new JSONArray();}}
    private static void montrer(Context c,String canal,String titre,String texte,long quand){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null||!m.areNotificationsEnabled())return;
        NotificationChannel n=m.getNotificationChannel(canal);
        // La personne a coupé ce canal dans les réglages d'Android : il reste coupé.
        if(n!=null&&n.getImportance()==NotificationManager.IMPORTANCE_NONE)return;
        Uri defaut=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),son=n==null?null:n.getSound();
        // Rendu silencieux par la personne, il reste silencieux aussi : l'avis se pose sur son canal.
        if(n==null||n.getImportance()>=NotificationManager.IMPORTANCE_DEFAULT&&son!=null&&!son.equals(defaut)){
            // Un fichier choisi par la personne est encore sous clé : seule la sonnerie d'alarme du téléphone peut être lue.
            n=new NotificationChannel(SECOURS,"Réveil du Fajr avant le code",NotificationManager.IMPORTANCE_HIGH);
            n.setDescription("Quand le téléphone a redémarré dans la nuit et attend son code.");
            n.setSound(defaut,new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            n.enableVibration(true);
            m.createNotificationChannel(n);
        }
        try{m.notify(PriereRappel.AVIS,1,PriereRappel.reveil(c,n.getId(),titre,texte,quand,PriereVeille.class));}catch(RuntimeException ignored){}
    }
    private static void programmer(Context c,long ici){
        AlarmManager m=c.getSystemService(AlarmManager.class);
        if(m==null)return;
        SharedPreferences s=prefs(c);
        long tard=s.getLong(PLUS_TARD,0),t=tard>ici?tard:0;
        JSONArray l=liste(s);
        for(int k=0;k<l.length();k++){JSONArray r=l.optJSONArray(k);long x=r==null?0:r.optLong(0);if(x>ici&&(t==0||x<t))t=x;}
        if(t==0){m.cancel(alarme(c));return;}
        try{
            if(PriereRappel.exact(c)){m.setAlarmClock(new AlarmManager.AlarmClockInfo(t,PriereRappel.ouvrir(c)),alarme(c));return;}
        }catch(RuntimeException ignored){/* autorisation retirée */}
        try{m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,t,alarme(c));}catch(RuntimeException ignored){}
    }
}
