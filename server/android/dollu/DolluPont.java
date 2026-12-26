package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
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
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le pont du Dollu : la page ne joint jamais le réseau elle-même. Elle demande ici, depuis un écran du Dollu seulement,
 * un échange avec la fonction du Dollu (et aucune autre adresse), le partage d'un lien, le réglage des rappels, l'écran allumé pendant la lecture.
 */
final class DolluPont {
    private static final String ORIGIN="https://appassets.androidplatform.net",SERVEUR="__URL__",CLE="__CLE__";
    private static final int DEMANDE=91,LIMITE=1024*1024;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService fils=Executors.newFixedThreadPool(3);
    private JavaScriptReplyProxy page;
    private int attente;
    private boolean ferme;

    DolluPont(Activity host,WebView web){this.host=host;this.web=web;}

    /** Notification touchée : l'écran à ouvrir, ou « autre » si elle ne concerne pas un Dollu. */
    static String vise(Intent i,String autre){
        String id=i==null?null:i.getStringExtra("dollu");
        return DolluRegles.repere(id)?"#dollu/lire/"+id:autre;
    }
    private boolean surEcran(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&DolluRegles.ecran(Uri.parse(u).getFragment());
    }
    void install(){
        // Un arrêt forcé retire les alarmes sans prévenir : la prochaine est reposée à chaque ouverture. Un rappel dû, qu'Android n'a pas encore
        // livré, est montré d'abord : sans cela, l'alarme de demain prendrait sa place, et il serait perdu.
        try{DolluRappel.sonner(host);DolluRappel.programmer(host);}catch(RuntimeException ignored){}
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathDollu",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");String op=o.optString("op");
                // Laisser l'écran s'éteindre de nouveau est toujours permis : la demande arrive juste après avoir quitté le lecteur.
                if("ecran".equals(op)&&!o.optBoolean("veille")){host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);dire(rep(i));return;}
                if(!surEcran()){refuser(i,"ecran");return;}
                switch(op){
                    case "rpc":rpc(i,o.optString("b"));break;
                    case "partager":{
                        String t=o.optString("texte");
                        if(t.isEmpty()||t.length()>20000){refuser(i,"bad");break;}
                        host.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t),"Envoyer"));
                        dire(rep(i));break;
                    }
                    case "copier":((ClipboardManager)host.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Dollu",o.optString("texte")));dire(rep(i));break;
                    case "ecran":
                        if(o.optBoolean("veille"))host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        else host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        dire(rep(i));break;
                    case "rappels":
                        DolluRappel.regler(host,o.optJSONArray("l"));
                        if(o.optBoolean("demande")&&!permises()&&Build.VERSION.SDK_INT>=33&&!host.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)&&attente==0){
                            attente=i;host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},DEMANDE);break;
                        }
                        dire(rep(i).put("permis",permises()));break;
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

    /** Un échange avec la fonction du Dollu : l'adresse est fixe, seule l'action demandée change. */
    private void rpc(int i,String corps){
        String action;
        try{action=new JSONObject(corps).optString("p_action");}catch(JSONException e){refuser(i,"bad");return;}
        if(corps.length()>900000||!DolluRegles.action(action)){refuser(i,"bad");return;}
        fils.execute(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(SERVEUR+"/rest/v1/rpc/community_dollu").openConnection();
                c.setConnectTimeout(9000);c.setReadTimeout(20000);c.setRequestMethod("POST");c.setDoOutput(true);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("apikey",CLE);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Accept","application/json");
                try(OutputStream s=c.getOutputStream()){s.write(corps.getBytes(StandardCharsets.UTF_8));}
                if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
                ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[16384];
                try(InputStream in=c.getInputStream()){for(int n;(n=in.read(buf))>0;){b.write(buf,0,n);if(b.size()>4*1024*1024)throw new IOException("trop long");}}
                dire(rep(i).put("r",b.toString("UTF-8")));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"reseau");}
            finally{if(c!=null)c.disconnect();}
        });
    }
    void close(){ferme=true;fils.shutdown();try{host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}catch(RuntimeException ignored){}}
}
