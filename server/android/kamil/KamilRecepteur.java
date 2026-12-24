package org.turath.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Khatm Kamil : réponse donnée dans une notification, contrôle espacé, reprise après un redémarrage du téléphone. */
public final class KamilRecepteur extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){
        String action=i.getAction();
        if(action==null)return;
        PendingResult suite=goAsync();
        new Thread(()->{
            try{
                if(KamilAvis.REPONSE.equals(action))KamilAvis.repondre(c,i);
                else{
                    if(KamilAvis.VEILLE.equals(action)&&KamilAvis.active(c)&&!KamilVeille.enMarche())KamilAvis.verifier(c,4000);
                    KamilAvis.armer(c);
                }
            }finally{if(suite!=null)suite.finish();}
        },"kamil-avis").start();
    }
}
