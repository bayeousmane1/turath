package org.turath.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Écoute & Trajet, écran éteint : tient la lecture en vie et la montre dans l'avis et sur l'écran de verrouillage (piste précédente, pause, piste suivante, fermer).
 *  Les boutons d'un casque ou d'une voiture arrivent ici, par la session de lecture, et repartent vers la page.
 *  Il ne lit aucun son et ne demande pas la parole au système : c'est la page qui lit, et c'est elle qu'Android interrompt.
 *  Il s'arrête avec elle, ou après dix minutes de pause. */
public class EcouteService extends Service {
    private static final String CANAL="turath_audio";
    private static final int AVIS=98;
    private static EcouteService ici;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Runnable assez=this::finir;
    private MediaSession session;
    private PowerManager.WakeLock eveil;
    private BroadcastReceiver casque;
    private AudioManager.OnModeChangedListener appel;
    private final MediaSession.Callback touches=new MediaSession.Callback(){
        @Override public void onPlay(){demander("lire");}
        @Override public void onPause(){demander("pause");}
        @Override public void onSkipToNext(){demander("apres");}
        @Override public void onSkipToPrevious(){demander("avant");}
        @Override public void onStop(){demander("arret");}
    };
    private boolean lit;
    private String titre="TURÂTH",sous="";

    static EcouteService ici(){return ici;}
    MediaSession session(){return session;}
    MediaSession.Callback touches(){return touches;}

    @Override public void onCreate(){
        super.onCreate();
        ici=this;
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CANAL,"Lecture audio TURÂTH",NotificationManager.IMPORTANCE_LOW));
        eveil=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"turath:ecoute");
        eveil.setReferenceCounted(false);
        session=new MediaSession(this,"TURATH-ecoute");
        session.setCallback(touches);
        session.setActive(true);
        // Un casque débranché : le son ne doit pas partir dans le haut-parleur.
        casque=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){if(lit)demander("pause");}};
        IntentFilter f=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(casque,f,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(casque,f);
        // Un appel qui sonne ou qui commence : on se tait, sans demander à savoir qui appelle.
        if(Build.VERSION.SDK_INT>=31){
            appel=mode->{if(lit&&(mode==AudioManager.MODE_RINGTONE||mode==AudioManager.MODE_IN_CALL||mode==AudioManager.MODE_IN_COMMUNICATION))demander("pause");};
            getSystemService(AudioManager.class).addOnModeChangedListener(getMainExecutor(),appel);
        }
    }

    /** Sans page pour répondre, l'avis n'a plus de raison d'être. */
    private void demander(String commande){if(!EcoutePont.demander(commande))finir();}

    @Override public int onStartCommand(Intent i,int flags,int id){
        String a=i==null?null:i.getAction();
        if("lecture".equals(a)){
            lit=true;titre=EcouteRegles.texte(i.getStringExtra("titre"),"TURÂTH");sous=EcouteRegles.texte(i.getStringExtra("sous"),"");
            placer();
            if(Build.VERSION.SDK_INT>=29)startForeground(AVIS,avis(),ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);else startForeground(AVIS,avis());
            EcoutePont.suivre(this);
        }else if(a!=null&&a.startsWith("demande:"))demander(a.substring(8));
        else finir();
        return START_NOT_STICKY;
    }

    /** La page donne des nouvelles : un autre verset, une autre piste, une pause, une reprise. */
    void montrer(boolean lecture,String t,String s){
        lit=lecture;titre=t;sous=s;
        placer();
        getSystemService(NotificationManager.class).notify(AVIS,avis());
    }

    private void placer(){
        main.removeCallbacks(assez);
        if(lit)eveil.acquire(EcouteRegles.EVEIL);
        else{if(eveil.isHeld())eveil.release();main.postDelayed(assez,EcouteRegles.PAUSE);}
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,titre).putString(MediaMetadata.METADATA_KEY_ARTIST,sous).build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_STOP)
            .setState(lit?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,PlaybackState.PLAYBACK_POSITION_UNKNOWN,lit?1:0).build());
    }

    private Notification.Action bouton(int image,String nom,String commande,int rang){
        PendingIntent p=PendingIntent.getService(this,50+rang,new Intent(this,EcouteService.class).setAction("demande:"+commande),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,image),nom,p).build();
    }
    private Notification avis(){
        PendingIntent ouvrir=PendingIntent.getActivity(this,56,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,CANAL).setContentTitle(titre).setContentText(sous).setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(ouvrir).setOngoing(lit).setShowWhen(false).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_TRANSPORT).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(bouton(android.R.drawable.ic_media_previous,"Piste précédente","avant",0))
            .addAction(lit?bouton(android.R.drawable.ic_media_pause,"Pause","pause",1):bouton(android.R.drawable.ic_media_play,"Lire","lire",2))
            .addAction(bouton(android.R.drawable.ic_media_next,"Piste suivante","apres",3))
            .addAction(bouton(android.R.drawable.ic_menu_close_clear_cancel,"Fermer","arret",5))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2)).build();
    }

    void finir(){stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
    /** L'application balayée de la liste emporte la page, donc le son. */
    @Override public void onTaskRemoved(Intent i){finir();}
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onDestroy(){
        if(ici==this)ici=null;
        main.removeCallbacks(assez);
        if(eveil.isHeld())eveil.release();
        unregisterReceiver(casque);
        if(Build.VERSION.SDK_INT>=31&&appel!=null)getSystemService(AudioManager.class).removeOnModeChangedListener(appel);
        session.setActive(false);session.release();
        super.onDestroy();
    }
}
