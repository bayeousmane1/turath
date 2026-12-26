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
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le pont du carnet de douas. La page lui demande, depuis un écran du carnet seulement : de régler les rappels (des jours, une heure,
 * deux lignes neutres), de protéger l'écran (ni capture, ni aperçu dans les applications récentes), de le garder allumé pendant
 * le recueillement, et d'ouvrir le partage du téléphone quand la personne confie elle-même une intention. Il ne joint aucun réseau.
 */
final class DouasPont {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int DEMANDE=93,LIMITE=64*1024;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private JavaScriptReplyProxy page;
    private int attente;
    private boolean ferme,veille;

    DouasPont(Activity host,WebView web){this.host=host;this.web=web;}

    /** Notification touchée : l'écran à ouvrir, ou « autre » si elle ne vient pas du carnet. */
    static String vise(Intent i,String autre){
        String v=i==null?null:i.getStringExtra("douas");
        return DouasRegles.vers(v)?"#douas/"+v:autre;
    }
    private boolean surEcran(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&DouasRegles.ecran(Uri.parse(u).getFragment());
    }
    /** L'écran allumé n'est rendu que si c'est le carnet qui l'avait demandé : celui d'une autre rubrique n'est jamais touché. */
    private void eveil(boolean oui){
        if(oui==veille)return;
        veille=oui;
        if(oui)host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    void install(){
        // Un arrêt forcé retire les alarmes sans prévenir : la prochaine est reposée à chaque ouverture. Un rappel dû, qu'Android n'a pas encore
        // livré, est montré d'abord : sans cela, l'alarme de demain prendrait sa place, et il serait perdu.
        try{DouasRappel.sonner(host);DouasRappel.programmer(host);}catch(RuntimeException ignored){}
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathDouas",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");String op=o.optString("op");
                // Lever la protection et laisser l'écran s'éteindre est toujours permis : la demande arrive juste après avoir quitté le carnet.
                if("ecran".equals(op)&&!o.optBoolean("secret")){
                    host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);eveil(false);dire(rep(i));return;
                }
                if(!surEcran()){refuser(i,"ecran");return;}
                switch(op){
                    case "ecran":
                        host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);eveil(o.optBoolean("veille"));
                        dire(rep(i));break;
                    case "rappels":
                        DouasRappel.regler(host,o.optJSONArray("l"));
                        if(o.optBoolean("demande")&&!permises()&&Build.VERSION.SDK_INT>=33&&!host.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)&&attente==0){
                            attente=i;host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},DEMANDE);break;
                        }
                        dire(rep(i).put("permis",permises()));break;
                    case "partager":{
                        String t=o.optString("texte");
                        if(t.isEmpty()||t.length()>20000){refuser(i,"bad");break;}
                        host.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t),"Confier à un proche"));
                        dire(rep(i));break;
                    }
                    default:refuser(i,"bad");
                }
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
    void close(){ferme=true;try{host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);eveil(false);}catch(RuntimeException ignored){}}
}
