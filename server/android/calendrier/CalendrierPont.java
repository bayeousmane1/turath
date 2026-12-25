package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le pont du calendrier spirituel : la page lui confie la liste de ses rappels à venir, et rien d'autre. Il ne joint aucun réseau.
 * La liste peut être rafraîchie depuis n'importe quel écran de l'application (à chaque ouverture, pour qu'elle avance avec le temps) ;
 * la question d'Android « autoriser les notifications ? » n'est posée que depuis un écran du calendrier, quand la personne vient d'y
 * demander un rappel.
 */
final class CalendrierPont {
    private static final String ORIGIN="https://appassets.androidplatform.net",PAGE=ORIGIN+"/assets/www/index.html";
    private static final int DEMANDE=94,LIMITE=64*1024;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private JavaScriptReplyProxy page;
    private int attente;
    private boolean ferme;

    CalendrierPont(Activity host,WebView web){this.host=host;this.web=web;}

    /** Notification touchée : l'écran à ouvrir, ou « autre » si elle ne vient pas du calendrier. */
    static String vise(Intent i,String autre){
        String v=i==null?null:i.getStringExtra("calendrier");
        return CalendrierRegles.vers(v)?(v.isEmpty()?"#calendrier":"#calendrier/"+v):autre;
    }
    private boolean surPage(){
        String u=web.getUrl();
        return u!=null&&(u.equals(PAGE)||u.startsWith(PAGE+"#"));
    }
    private boolean surEcran(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(PAGE+"#")&&CalendrierRegles.ecran(Uri.parse(u).getFragment());
    }
    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathCalendrier",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");
                if(!surPage()){refuser(i,"ecran");return;}
                if(!"rappels".equals(o.optString("op"))){refuser(i,"bad");return;}
                CalendrierRappel.regler(host,o.optJSONArray("l"));
                if(o.optBoolean("demande")&&surEcran()&&!permises()&&Build.VERSION.SDK_INT>=33&&!host.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)&&attente==0){
                    attente=i;host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},DEMANDE);return;
                }
                dire(rep(i).put("permis",permises()));
            }catch(JSONException|RuntimeException e){/* message mal formé : ignoré */}
        });
    }
    private boolean permises(){
        NotificationManager m=host.getSystemService(NotificationManager.class);
        return m!=null&&m.areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33||host.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);
    }
    /** La réponse à la demande d'autorisation des notifications. */
    void permission(int req){
        if(req!=DEMANDE||attente==0)return;
        int i=attente;attente=0;
        try{dire(rep(i).put("permis",permises()));}catch(JSONException ignored){}
    }

    private static JSONObject rep(int i) throws JSONException{return new JSONObject().put("i",i).put("ok",true);}
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void refuser(int i,String e){try{dire(new JSONObject().put("i",i).put("ok",false).put("e",e));}catch(JSONException ignored){}}
    void close(){ferme=true;}
}
