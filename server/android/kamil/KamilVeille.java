package org.turath.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import java.util.List;
import org.json.JSONObject;

/**
 * Suivi en direct des Kamils en ligne pendant une assemblée : quelques secondes entre deux contrôles, de plus en plus espacés
 * quand rien ne bouge. Après trois quarts d'heure de calme, il s'arrête ; KamilAvis continue avec un contrôle de temps en temps.
 */
public final class KamilVeille extends Service {
    private static final String FIN="org.turath.app.KAMIL_VEILLE_FIN";
    private static final int NUMERO=96;
    private static final long CALME=45*60000L;
    private static volatile boolean marche;
    private final Object attente=new Object();
    private Thread fil;
    private boolean fini;
    private PowerManager.WakeLock eveil;

    /** À appeler quand l'application est à l'écran : Android ne permet pas de démarrer ce suivi depuis l'arrière-plan. */
    static void ajuster(Context c){
        KamilAvis.armer(c);
        if(!KamilAvis.active(c)){if(marche)c.stopService(new Intent(c,KamilVeille.class));return;}
        if(!marche)try{c.startForegroundService(new Intent(c,KamilVeille.class));}catch(RuntimeException ignored){}
    }
    static boolean enMarche(){return marche;}
    /** Délai avant le contrôle suivant, selon le temps écoulé depuis la dernière prise. */
    static long delai(long calme){return calme<10*60000L?8000:calme<25*60000L?20000:45000;}

    @Override public IBinder onBind(Intent i){return null;}
    @Override public int onStartCommand(Intent i,int drapeaux,int id){
        if(i!=null&&FIN.equals(i.getAction())){KamilAvis.arreter(this);stopSelf();return START_NOT_STICKY;}
        KamilAvis.canaux(this);
        try{
            if(Build.VERSION.SDK_INT>=29)startForeground(NUMERO,avis(),ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);else startForeground(NUMERO,avis());
        }catch(RuntimeException e){stopSelf();return START_NOT_STICKY;}
        if(fil!=null)return START_NOT_STICKY;
        marche=true;
        eveil=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"turath:kamil-suivi");
        eveil.setReferenceCounted(false);
        eveil.acquire(7*3600*1000L);
        fil=new Thread(this::suivre,"kamil-suivi");
        fil.start();
        return START_NOT_STICKY;
    }
    private Notification avis(){
        List<JSONObject> l=KamilAvis.liste(this);
        String texte="Khatm Kamil",code="";
        int n=0;
        for(JSONObject k:l)if(!k.optBoolean("local")){n++;texte=k.optString("t");code=k.optString("c");}
        PendingIntent fin=PendingIntent.getService(this,2,new Intent(this,KamilVeille.class).setAction(FIN),PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,KamilAvis.SUIVI).setSmallIcon(android.R.drawable.ic_menu_agenda).setColor(0xFF0B4A3B).setContentTitle("Vous serez prévenu à chaque part prise")
            .setContentText(n>1?n+" Kamils suivis":texte).setContentIntent(KamilAvis.ouvrir(this,code)).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder((Icon)null,"Arrêter",fin).build()).build();
    }
    private void suivre(){
        long derniere=SystemClock.elapsedRealtime();
        while(true){
            if(!KamilAvis.active(this))break;
            if(KamilAvis.verifier(this,8000))derniere=SystemClock.elapsedRealtime();
            long calme=SystemClock.elapsedRealtime()-derniere;
            if(calme>CALME)break;
            synchronized(attente){
                if(!fini)try{attente.wait(delai(calme));}catch(InterruptedException e){break;}
                if(fini)return;
            }
        }
        stopSelf();
    }
    /** Android 15 limite ce suivi à six heures par jour : le contrôle espacé prend le relais. */
    @Override public void onTimeout(int id,int type){stopSelf();}
    @Override public void onDestroy(){
        marche=false;
        synchronized(attente){fini=true;attente.notifyAll();}
        if(eveil!=null&&eveil.isHeld())eveil.release();
        super.onDestroy();
    }
}
