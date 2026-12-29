package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;

/** L'accord du micro pour la récitation. La première fois, Android pose la question ; au oui, l'écoute part d'elle-même, sans second appui. */
final class MicroAccord {
    static final int DEMANDE=62;
    interface Refus { void dire(String phrase); }
    private final Activity host;
    private Runnable oui; private Refus non;
    MicroAccord(Activity a){host=a;}

    boolean donne(){return host.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
    void demander(Runnable oui,Refus non){
        this.oui=oui;this.non=non;
        host.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},DEMANDE);
    }
    /** La personne a arrêté avant de répondre à la question : son oui n'ouvre plus le micro. */
    void oublier(){oui=null;non=null;}
    void permission(int req){
        if(req!=DEMANDE||oui==null)return;
        Runnable o=oui;Refus n=non;oublier();
        if(donne())o.run();
        else n.dire(host.shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)
            ?"Autorise le microphone, puis touche de nouveau le bouton."
            :"Le micro n’est pas autorisé. Touche de nouveau le bouton, ou autorise-le pour TURÂTH dans les réglages d’Android.");
    }
}
