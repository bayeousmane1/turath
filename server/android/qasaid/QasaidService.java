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
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Tient la récitation en vie écran éteint, et la montre dans l'avis et sur l'écran de verrouillage : vers précédent, pause, vers suivant, fermer.
 *  Il ne lit aucun son et ne demande pas la parole au système : c'est la page qui récite, et c'est elle qu'Android interrompt.
 *  Il s'arrête avec elle, ou après dix minutes de pause : la page est alors mise en pause pour de bon, et la voix ne revient pas sans avis. */
public class QasaidService extends Service {
    private static final String CANAL="turath_audio";
    private static final int AVIS=97;
    private static QasaidService ici;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Runnable assez=()->{QasaidPont.demander("pause");finir();};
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
        @Override public void onCustomAction(String a,Bundle x){if("arret".equals(a))demander("arret");}
    };
    private boolean lit;
    private String titre="TURÂTH",sous="";

    static QasaidService ici(){return ici;}
    MediaSession.Callback touches(){return touches;}

    @Override public void onCreate(){
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CANAL,"Lecture audio TURÂTH",NotificationManager.IMPORTANCE_LOW));
        eveil=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"turath:qasida");
        eveil.setReferenceCounted(false);
        session=new MediaSession(this,"TURATH-qasida");
        session.setCallback(touches);
        session.setActive(true);
        // Un casque débranché : la récitation ne doit pas partir dans le haut-parleur, même quand un appel l'a coupée et qu'elle attend qu'on lui rende le son.
        casque=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){demander("pause");}};
        IntentFilter f=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(casque,f,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(casque,f);
        // Un appel qui sonne ou qui commence : on se tait, sans demander à savoir qui appelle. Ensuite, la récitation attend qu'on la relance.
        if(Build.VERSION.SDK_INT>=31){
            appel=mode->{if(mode==AudioManager.MODE_RINGTONE||mode==AudioManager.MODE_IN_CALL||mode==AudioManager.MODE_IN_COMMUNICATION)demander("pause");};
            getSystemService(AudioManager.class).addOnModeChangedListener(getMainExecutor(),appel);
        }
    }

    /** Sans page pour répondre, l'avis n'a plus de raison d'être. */
    private void demander(String commande){if(!QasaidPont.demander(commande))finir();}

    @Override public int onStartCommand(Intent i,int flags,int id){
        String a=i==null?null:i.getAction();
        if("lecture".equals(a)){
            lit=true;titre=QasaidRegles.texte(i.getStringExtra("titre"),"TURÂTH");sous=QasaidRegles.texte(i.getStringExtra("sous"),"");
            placer();
            if(Build.VERSION.SDK_INT>=29)startForeground(AVIS,avis(),ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);else startForeground(AVIS,avis());
            ici=this;  // pas avant : la page ne parle qu'à un service qui a montré son avis
            QasaidPont.suivre(this);
        }else if(a!=null&&a.startsWith("demande:"))demander(a.substring(8));
        else finir();
        return START_NOT_STICKY;
    }

    /** La page donne des nouvelles : un autre vers, une pause, une reprise. */
    void montrer(boolean lecture,String t,String s){
        lit=lecture;titre=t;sous=s;
        placer();
        getSystemService(NotificationManager.class).notify(AVIS,avis());
    }

    private void placer(){
        main.removeCallbacks(assez);
        if(lit)eveil.acquire(QasaidRegles.EVEIL);
        else{if(eveil.isHeld())eveil.release();main.postDelayed(assez,QasaidRegles.PAUSE);}
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,titre).putString(MediaMetadata.METADATA_KEY_ARTIST,sous).build());
        session.setPlaybackState(carte());
    }

    /** Ce que montre la carte de lecture du système, et le casque : l'état et les boutons. Depuis Android 13, elle les prend ici et non dans l'avis. */
    PlaybackState carte(){
        return new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_STOP)
            .addCustomAction("arret","Fermer",android.R.drawable.ic_menu_close_clear_cancel)
            .setState(lit?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,PlaybackState.PLAYBACK_POSITION_UNKNOWN,lit?1:0).build();
    }

    private Notification.Action bouton(int image,String nom,String commande,int rang){
        PendingIntent p=PendingIntent.getService(this,40+rang,new Intent(this,QasaidService.class).setAction("demande:"+commande),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,image),nom,p).build();
    }
    private Notification avis(){
        // Revenir à l'application déjà ouverte, celle qui récite, et non en poser une seconde par-dessus.
        Intent retour=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent ouvrir=PendingIntent.getActivity(this,44,retour,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,CANAL).setContentTitle(titre).setContentText(sous).setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(ouvrir).setOngoing(lit).setShowWhen(false).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_TRANSPORT).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(bouton(android.R.drawable.ic_media_previous,"Vers précédent","avant",0))
            .addAction(lit?bouton(android.R.drawable.ic_media_pause,"Pause","pause",1):bouton(android.R.drawable.ic_media_play,"Lire","lire",2))
            .addAction(bouton(android.R.drawable.ic_media_next,"Vers suivant","apres",3))
            .addAction(bouton(android.R.drawable.ic_menu_close_clear_cancel,"Fermer","arret",5))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2)).build();
    }

    /** Dès qu'il se retire, il n'est plus là pour personne : une autre lecture en demandera un neuf. */
    void finir(){if(ici==this)ici=null;stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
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
