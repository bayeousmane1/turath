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
import android.content.res.AssetFileDescriptor;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.service.notification.StatusBarNotification;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * L'appel à la prière sur le téléphone. La page a calculé un an d'heures pour le lieu choisi ; elles sont gardées ici, et une seule
 * alarme attend le prochain rappel, sonne, puis pose la suivante. Rien ne tourne entre deux, rien ne passe par internet, et
 * l'application peut rester fermée. L'alarme est remise après un redémarrage, une mise à jour ou un changement d'heure, et à chaque
 * ouverture de l'application : un arrêt forcé l'a peut-être retirée.
 * Avec l'autorisation « Alarmes et rappels », elle sonne à la minute ; sans elle, Android peut la retarder pour épargner la batterie,
 * et la page le dit. Le son est celui du canal de notification : Android le joue lui-même, même écran éteint.
 */
public final class PriereRappel extends BroadcastReceiver {
    static final String SONNE="org.turath.app.PRIERE_RAPPEL",ARRET="org.turath.app.PRIERE_ARRET",ENCORE="org.turath.app.PRIERE_ENCORE";
    static final String APPEL="appel",REVEIL="reveil",DOUX="priere_doux",AVANT="priere_avant",AVIS="priere";
    private static final String PREFS="priere_rappels",PAQUET="paquet",VU="vu",PLUS_TARD="plus_tard",APPELE="appele",DISCRET="TURÂTH",PHRASE="Un rappel t’attend.";
    private static final int VERT=0xFF0E4D36;
    /** Un réveil qui insiste se tait seul au bout de quatre minutes ; les autres avis s'effacent quand ils ne servent plus. */
    private static final long REVEIL_DUREE=4*60000L,AVIS_DUREE=60*60000L;
    static final long DIX=10*60000L,OUBLI=70*86400000L;
    /** Toujours 0 dans l'application : les essais s'en servent pour avancer l'horloge. */
    static long avance=0;
    static long heure(){return System.currentTimeMillis()+avance;}

    /** L'alarme, un bouton du réveil, un redémarrage, une mise à jour, un changement d'heure ou d'autorisation. */
    @Override public void onReceive(Context c,Intent i){
        String a=i==null?null:i.getAction();
        if(ARRET.equals(a)||ENCORE.equals(a)){
            // Ce qui sonne se tait ; un avertissement posé à côté (« en commun dans 10 min ») reste utile.
            NotificationManager m=c.getSystemService(NotificationManager.class);
            if(m!=null){m.cancel(AVIS,1);m.cancel(AVIS,2);}
            prefs(c).edit().putLong(PLUS_TARD,ENCORE.equals(a)?heure()+DIX:0).apply();
        }else sonner(c);
        reprendre(c);
    }
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}

    /* ---- Le paquet d'heures ---- */
    private static String[] mots(JSONArray l){String[] r=new String[l==null?0:l.length()];for(int k=0;k<r.length;k++)r[k]=l.optString(k);return r;}
    private static int[] nombres(JSONArray l){int[] r=new int[l==null?0:l.length()];for(int k=0;k<r.length;k++)r[k]=l.optInt(k,-1);return r;}
    static PriereRegles.Annee lire(JSONObject o){
        if(o==null||o.optInt("v")!=1)return null;
        try{
            PriereRegles.Annee a=PriereRegles.lire(o.optInt("depart"),o.optString("h"),o.optString("c"),o.optString("lieu"),o.optString("mosquee"),mots(o.optJSONArray("noms")),mots(o.optJSONArray("sons")),nombres(o.optJSONArray("avance")),nombres(o.optJSONArray("commun")));
            if(a!=null&&o.has("lune"))a.lune(o.optString("lune"),mots(o.optJSONArray("mois")));
            if(a!=null){a.flou(o.optString("flou"));a.jumua=o.optInt("jumua")==1;}
            return a;
        }catch(RuntimeException e){return null;}
    }
    static JSONObject paquet(Context c){
        String s=prefs(c).getString(PAQUET,null);
        if(s==null)return null;
        try{return new JSONObject(s);}catch(JSONException e){return null;}
    }
    static PriereRegles.Annee annee(Context c){return lire(paquet(c));}

    /** La page donne une nouvelle année d'heures, ou rien pour tout arrêter. Un paquet faux est refusé, et l'ancien reste. */
    static boolean regler(Context c,JSONObject o){
        // Ce qui était dû est montré avant de remplacer les heures : la suite repart de maintenant.
        sonner(c);
        if(o==null){prefs(c).edit().remove(PAQUET).remove(PLUS_TARD).apply();effacer(c);}
        else{
            PriereRegles.Annee a=lire(o);
            if(a==null)return false;
            SharedPreferences.Editor e=prefs(c).edit().putString(PAQUET,o.toString()).putLong(VU,heure());
            // Le réveil éteint emporte les dix minutes demandées, et ce qui sonne encore pour un appel coupé se tait.
            if(!a.sons[0].equals(REVEIL))e.remove(PLUS_TARD);
            e.apply();
            taire(c,a);
        }
        reprendre(c);
        return true;
    }
    /** Repose l'alarme et repeint le widget, d'après les heures déjà confiées. */
    static void reprendre(Context c){PriereVeille.ceder(c);programmer(c);PriereWidget.peindre(c);}
    /** Le réveil a sonné avant le code (PriereVeille) : l'appel n'est pas répété, et les dix minutes demandées restent dues. */
    static void dejaSonne(Context c,long fait,long tard){
        SharedPreferences s=prefs(c);
        SharedPreferences.Editor e=s.edit().putLong(VU,Math.max(s.getLong(VU,0),fait));
        if(tard>0)e.putLong(PLUS_TARD,tard);
        e.apply();
    }
    private static void taire(Context c,PriereRegles.Annee a){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null)return;
        boolean appel=false,doux=false,avant=false;
        for(int p=0;p<5;p++){appel|=a.sons[p].equals(APPEL);doux|=a.sons[p].equals("doux");avant|=a.avance[p]>0||a.commun[p]>0;}
        if(!a.sons[0].equals(REVEIL))m.cancel(AVIS,1);
        if(!appel)m.cancel(AVIS,2);
        if(!doux&&!appel)m.cancel(AVIS,3);
        if(!avant)m.cancel(AVIS,4);
    }

    /* ---- L'alarme ---- */
    private static PendingIntent versMoi(Context c,int n,String action){return vers(c,PriereRappel.class,n,action);}
    static PendingIntent vers(Context c,Class<?> qui,int n,String action){
        return PendingIntent.getBroadcast(c,n,new Intent(c,qui).setAction(action),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static PendingIntent ouvrir(Context c){
        Intent i=new Intent(c,MainActivity.class).setData(Uri.parse("turath-prieres:")).putExtra("priere","prieres").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c,76,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static boolean exact(Context c){
        if(Build.VERSION.SDK_INT<31)return true;
        AlarmManager m=c.getSystemService(AlarmManager.class);
        return m!=null&&m.canScheduleExactAlarms();
    }
    private static boolean reveil(PriereRegles.Annee a,PriereRegles.Rappel r){return r.sorte.equals(PriereRegles.APPEL)&&a.sons[r.priere].equals(REVEIL);}
    static void programmer(Context c){
        AlarmManager m=c.getSystemService(AlarmManager.class);
        if(m==null)return;
        PendingIntent p=versMoi(c,75,SONNE),secours=versMoi(c,80,SONNE);
        PriereRegles.Annee a=annee(c);
        long ici=heure(),tot=prefs(c).getLong(PLUS_TARD,0);
        PriereVeille.garder(c,a,ici);
        PriereRegles.Rappel r=a==null?null:PriereRegles.suivant(a,ici);
        boolean fort=tot>ici;
        if(!fort)tot=0;
        if(r!=null&&(tot==0||r.t<tot)){tot=r.t;fort=reveil(a,r);}
        if(tot==0){m.cancel(p);m.cancel(secours);return;}
        // Android annule les alarmes exactes de l'application dont on retire l'autorisation. Cette seconde alarme, qui n'éveille pas le
        // téléphone, reprend alors la main ; d'ordinaire, la première l'a déjà déplacée au rappel suivant.
        try{m.set(AlarmManager.RTC,tot+2*60000L,secours);}catch(RuntimeException ignored){}
        try{
            // Le réveil du Fajr passe par l'horloge du téléphone : il sonne même en veille profonde, et Android l'affiche comme un réveil.
            // Android 8 à 11 espace de neuf minutes les autres alarmes d'un téléphone en veille : un appel qui suit de près son rappel
            // emprunte le même chemin, sinon il serait en retard.
            if(exact(c)){if(fort||Build.VERSION.SDK_INT<31&&tot-ici<DIX)m.setAlarmClock(new AlarmManager.AlarmClockInfo(tot,ouvrir(c)),p);else m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,tot,p);return;}
        }catch(RuntimeException ignored){/* autorisation retirée entre-temps : la suite s'en passe */}
        try{m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,tot,p);}catch(RuntimeException ignored){}
    }

    /* ---- Les canaux : c'est là qu'Android garde le son, et que la personne peut le changer ---- */
    /** Le canal de l'appel, ou celui du réveil. Android ne laisse pas changer le son d'un canal : un nouveau son, un nouveau canal. */
    static String canal(Context c,String sorte){int n=prefs(c).getInt("n_"+sorte,0);return "priere_"+sorte+(n==0?"":"_"+n);}
    static Uri son(Context c,String sorte){
        String s=prefs(c).getString("son_"+sorte,null);
        return s!=null?Uri.parse(s):RingtoneManager.getDefaultUri(sorte.equals(REVEIL)?RingtoneManager.TYPE_ALARM:RingtoneManager.TYPE_NOTIFICATION);
    }
    static void canaux(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null)return;
        NotificationChannel appel=new NotificationChannel(canal(c,APPEL),"Appel à la prière",NotificationManager.IMPORTANCE_HIGH);
        appel.setDescription("À l’heure où le temps de chaque prière commence.");
        appel.setSound(son(c,APPEL),new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        NotificationChannel fajr=new NotificationChannel(canal(c,REVEIL),"Réveil du Fajr",NotificationManager.IMPORTANCE_HIGH);
        fajr.setDescription("Sonne comme un réveil, au volume des alarmes, même en mode silencieux.");
        fajr.setSound(son(c,REVEIL),new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        NotificationChannel doux=new NotificationChannel(DOUX,"Rappel discret",NotificationManager.IMPORTANCE_DEFAULT);
        doux.setDescription("Une vibration, sans son.");
        doux.setSound(null,null);
        NotificationChannel avant=new NotificationChannel(AVANT,"Avant la prière",NotificationManager.IMPORTANCE_DEFAULT);
        avant.setDescription("Quelques minutes avant l’appel, ou avant la prière en commun.");
        for(NotificationChannel n:new NotificationChannel[]{appel,fajr,doux,avant}){
            n.enableVibration(true);n.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            m.createNotificationChannel(n);
        }
    }
    /** Un nouveau son pour l'appel ou le réveil ; sans adresse, celui du téléphone revient. */
    static void nouveauSon(Context c,String sorte,Uri u,String nom){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        SharedPreferences s=prefs(c);
        String ancien=canal(c,sorte);
        SharedPreferences.Editor e=s.edit().putInt("n_"+sorte,s.getInt("n_"+sorte,0)+1).remove("perdu_"+sorte);
        if(u==null)e.remove("son_"+sorte).remove("nom_"+sorte);else e.putString("son_"+sorte,u.toString()).putString("nom_"+sorte,nom);
        e.apply();
        if(m!=null)m.deleteNotificationChannel(ancien);
        canaux(c);
    }
    /** Le son choisi est un fichier : s'il a été effacé, Android 12 ne montrerait même plus l'appel. Celui du téléphone le remplace, et la page le dit. */
    static void garantir(Context c,String sorte){
        String s=prefs(c).getString("son_"+sorte,null);
        if(s==null||!Environment.MEDIA_MOUNTED.equals(Environment.getExternalStorageState()))return;
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel n=m==null?null:m.getNotificationChannel(canal(c,sorte));
        // La personne a mis un autre son dans les réglages d'Android : le fichier ne sert plus.
        if(n!=null&&!Uri.parse(s).equals(n.getSound()))return;
        try(AssetFileDescriptor f=c.getContentResolver().openAssetFileDescriptor(Uri.parse(s),"r")){return;}
        catch(FileNotFoundException|SecurityException e){/* le fichier n'est plus là, ou n'est plus à nous */}
        catch(IOException|RuntimeException e){return;/* un empêchement passager : le choix de la personne reste */}
        nouveauSon(c,sorte,null,null);
        prefs(c).edit().putBoolean("perdu_"+sorte,true).apply();
    }

    /* ---- L'avis ---- */
    private static Notification.Builder avis(Context c,String canal,String titre,String texte){
        return new Notification.Builder(c,canal).setSmallIcon(R.drawable.priere_avis).setColor(VERT).setContentTitle(titre).setContentText(texte).setAutoCancel(true);
    }
    static void effacer(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m!=null)for(int k=1;k<=4;k++)m.cancel(AVIS,k);
    }
    private static Notification.Builder complet(Context c,String canal,String titre,String texte,long quand,long duree){
        return avis(c,canal,titre,texte).setContentIntent(ouvrir(c)).setWhen(quand).setShowWhen(true).setCategory(Notification.CATEGORY_REMINDER)
            .setStyle(new Notification.BigTextStyle().bigText(texte)).setTimeoutAfter(duree)
            // Sur un écran verrouillé qui masque le contenu sensible, seule la version neutre se montre.
            .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(avis(c,canal,DISCRET,PHRASE).build());
    }
    private static Notification.Action bouton(Context c,String nom,Class<?> qui,int n,String action){
        return new Notification.Action.Builder(Icon.createWithResource(c,R.drawable.priere_avis),nom,vers(c,qui,n,action)).build();
    }
    /** Le réveil, avec ses deux boutons : le son reprend jusqu'à ce que la personne réponde, ou que le délai passe. « qui » reçoit la réponse. */
    static Notification reveil(Context c,String canal,String titre,String texte,long quand,Class<?> qui){
        Notification n=complet(c,canal,titre,texte,quand,REVEIL_DUREE).setCategory(Notification.CATEGORY_ALARM)
            .addAction(bouton(c,"Arrêter",qui,77,ARRET)).addAction(bouton(c,"Dans 10 min",qui,78,ENCORE)).build();
        n.flags|=Notification.FLAG_INSISTENT;
        return n;
    }
    /** Un réveil, ou un appel au son choisi, joue peut-être encore. */
    static boolean joue(Context c,NotificationManager m){
        SharedPreferences s=prefs(c);
        long duree=s.contains("son_"+APPEL)?s.getLong("duree_"+APPEL,REVEIL_DUREE):0;
        for(StatusBarNotification v:m.getActiveNotifications())
            if(AVIS.equals(v.getTag())&&(v.getId()==1||v.getId()==2&&heure()-s.getLong(APPELE,0)<duree))return true;
        return false;
    }
    /**
     * L'avis d'une autre rubrique (carnet, Dollu, calendrier) qui tombe pendant qu'un appel ou le réveil joue se pose à côté, muet. Ce que la
     * prière doit passe devant : Android livre parfois les deux alarmes ensemble, et ne laisse sonner que la première.
     */
    static void accompagner(Context c,NotificationManager m,Notification.Builder b,String groupe){
        sonner(c);
        if(Build.VERSION.SDK_INT>=26&&joue(c,m))b.setGroup(groupe).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
    }
    /**
     * Montre un avis et retire le précédent. Seule exception : un avertissement qui tombe pendant que le réveil ou l'appel joue. Android
     * n'a qu'un lecteur pour le son de tous les avis, et le moindre signal couperait l'appel : l'avertissement se pose alors à côté, muet.
     */
    private static void montrer(Context c,NotificationManager m,String titre,String texte,String son,long quand,long duree){
        boolean fort=REVEIL.equals(son),appel=APPEL.equals(son);
        if(fort||appel)garantir(c,son);
        canaux(c);
        String canal=fort||appel?canal(c,son):"doux".equals(son)?DOUX:AVANT;
        int numero=fort?1:appel?2:"doux".equals(son)?3:4;
        Notification.Builder b=complet(c,canal,titre,texte,quand,duree);
        // Un son choisi par la personne peut durer plusieurs minutes : un bouton pour le couper.
        if(appel&&prefs(c).contains("son_"+APPEL))b.addAction(bouton(c,"Couper le son",PriereRappel.class,77,ARRET));
        boolean muet=numero==4&&joue(c,m);
        if(muet)b.setGroup(AVIS).setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
        for(int k=1;k<=4;k++)if(k!=numero&&!(muet&&k<3))m.cancel(AVIS,k);
        if(numero<3)prefs(c).edit().putLong(APPELE,heure()).apply();
        try{m.notify(AVIS,numero,fort?reveil(c,canal,titre,texte,quand,PriereRappel.class):b.build());}
        // Android refuse un canal dont il ne peut plus lire le son : mieux vaut l'avis avec un autre son que rien du tout.
        catch(RuntimeException e){try{m.notify(AVIS,numero,b.setChannelId(AVANT).build());}catch(RuntimeException ignored){}}
    }
    /** Montre ce qui est dû depuis la dernière fois : un seul avis, et s'il est encore vrai. */
    static void sonner(Context c){
        PriereVeille.ceder(c);
        SharedPreferences s=prefs(c);
        long ici=heure(),depuis=Math.min(s.getLong(VU,ici),ici),plusTard=s.getLong(PLUS_TARD,0);
        SharedPreferences.Editor e=s.edit().putLong(VU,ici);
        if(plusTard!=0&&plusTard<=ici)e.remove(PLUS_TARD);
        e.apply();
        PriereRegles.Annee a=annee(c);
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(a==null||m==null||!m.areNotificationsEnabled())return;
        PriereRegles.Rappel r=PriereRegles.choisir(PriereRegles.dus(a,depuis,ici,exact(c)?PriereRegles.RETARD:PriereRegles.RETARD_ANDROID),ici);
        // Quand l'année d'heures touche à sa fin, l'avis le dit : ouvrir l'application suffit à en préparer une autre. Depuis Android 12, le
        // téléphone endort aussi une application que l'on n'a pas ouverte depuis trois mois : l'avis le dit trois semaines avant.
        // Sauf si la personne a déjà levé cette limite dans les réglages d'Android.
        boolean oubli=Build.VERSION.SDK_INT>=31&&ici-a.depart*86400000L>OUBLI&&!c.getPackageManager().isAutoRevokeWhitelisted();
        String fin=oubli||PriereRegles.finDuPaquet(a)-ici<7*86400000L?" · ouvre TURÂTH pour garder tes rappels":"";
        // Les dix minutes demandées sont passées : le réveil sonne de nouveau, et porte l'avertissement qui tombe avec lui.
        if(plusTard!=0&&plusTard<=ici&&ici-plusTard<DIX&&(r==null||!r.appel()))
            montrer(c,m,a.noms[0],"Dix minutes ont passé."+(r==null?"":" "+PriereRegles.titre(a,r,ici)+".")+fin,REVEIL,plusTard,REVEIL_DUREE);
        else if(r!=null){
            String son=r.appel()?a.sons[r.priere]:"avant";
            // Un appel livré très en retard n'en a plus le son : on croirait que le temps commence. Le réveil, lui, sonne encore.
            if(son.equals(APPEL)&&ici>=r.t+PriereRegles.RETARD)son="doux";
            montrer(c,m,PriereRegles.titre(a,r,ici),PriereRegles.texte(a,r,ici)+fin,son,r.t,r.appel()?AVIS_DUREE:r.pour-ici);
        }
    }
    /** « Essayer » : le même avis, tout de suite, pour l'entendre une fois. */
    static boolean essayer(Context c,String son,String titre,String texte){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(m==null||!m.areNotificationsEnabled())return false;
        montrer(c,m,PriereRegles.ligne(titre,DISCRET,60),PriereRegles.ligne(texte,PHRASE,90),son,heure(),AVIS_DUREE);
        return true;
    }
}
