package org.turath.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** Garde le Kamil sans Internet ouvert quand l'écran s'éteint ou qu'une autre application passe devant. */
public final class KamilService extends Service {
    private static final String CANAL="kamil",FIN="org.turath.app.KAMIL_FIN";
    private static final int NUMERO=93;
    private static Runnable arret;
    private PowerManager.WakeLock eveil;

    static void garder(Context c,Runnable quandArret){
        arret=quandArret;
        // Sans ce service, le Kamil marche encore tant que l'application reste à l'écran.
        try{c.startForegroundService(new Intent(c,KamilService.class));}catch(RuntimeException ignored){}
    }
    static void finir(Context c){arret=null;c.stopService(new Intent(c,KamilService.class));}

    @Override public IBinder onBind(Intent i){return null;}
    @Override public int onStartCommand(Intent i,int drapeaux,int id){
        if(i!=null&&FIN.equals(i.getAction())){Runnable r=arret;if(r!=null)r.run();stopSelf();return START_NOT_STICKY;}
        NotificationManager m=getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(CANAL,"Khatm Kamil sans Internet",NotificationManager.IMPORTANCE_LOW));
        PendingIntent retour=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent fin=PendingIntent.getService(this,1,new Intent(this,KamilService.class).setAction(FIN),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(this,CANAL).setSmallIcon(android.R.drawable.ic_menu_share).setContentTitle("Khatm Kamil ouvert")
            .setContentText("Les téléphones voisins peuvent prendre une part.").setContentIntent(retour).setOngoing(true)
            .addAction(new Notification.Action.Builder((Icon)null,"Arrêter",fin).build()).build();
        try{
            if(Build.VERSION.SDK_INT>=29)startForeground(NUMERO,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);else startForeground(NUMERO,n);
        }catch(RuntimeException e){stopSelf();return START_NOT_STICKY;}
        if(eveil==null){
            eveil=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"turath:kamil");
            eveil.setReferenceCounted(false);
        }
        eveil.acquire(8*3600*1000L);
        return START_NOT_STICKY;
    }
    @Override public void onDestroy(){if(eveil!=null&&eveil.isHeld())eveil.release();super.onDestroy();}
}
