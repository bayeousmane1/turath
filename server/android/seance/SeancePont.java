package org.turath.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.CalendarContract;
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
 * Le pont de la Séance : la page ne joint jamais le réseau elle-même. Elle demande ici, depuis un écran de la Séance seulement,
 * un échange avec la fonction de la Séance (et aucune autre adresse), le partage de l'invitation, la copie du lien,
 * et l'ouverture de l'agenda du téléphone sur un rendez-vous prérempli, que la personne enregistre elle-même.
 */
final class SeancePont {
    private static final String ORIGIN="https://appassets.androidplatform.net",SERVEUR="__URL__",CLE="__CLE__",PAGE="__PAGE__";
    private static final int LIMITE=64*1024;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService fils=Executors.newFixedThreadPool(2);
    private JavaScriptReplyProxy page;
    private boolean ferme;

    SeancePont(Activity host,WebView web){this.host=host;this.web=web;}

    private String fragment(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")?Uri.parse(u).getFragment():null;
    }
    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathSeance",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");String op=o.optString("op"),f=fragment();
                // Laisser l'écran s'éteindre de nouveau est toujours permis : la demande arrive juste après avoir quitté le QR Code.
                if("ecran".equals(op)&&!o.optBoolean("veille")){host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);dire(rep(i));return;}
                if(!SeanceRegles.ecran(f)){refuser(i,"ecran");return;}
                switch(op){
                    case "rpc":rpc(i,o.optString("b"));break;
                    case "partager":{
                        String t=o.optString("texte");
                        if(t.isEmpty()||t.length()>4000){refuser(i,"bad");break;}
                        host.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t),"Envoyer"));
                        dire(rep(i));break;
                    }
                    case "copier":{
                        String t=o.optString("texte");
                        if(t.isEmpty()||t.length()>400){refuser(i,"bad");break;}
                        ((ClipboardManager)host.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Séance",t));dire(rep(i));break;
                    }
                    case "ecran":
                        if(!SeanceRegles.grandQR(f)){refuser(i,"ecran");break;}
                        host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);dire(rep(i));break;
                    case "agenda":agenda(i,o);break;
                    default:refuser(i,"bad");
                }
            }catch(JSONException|RuntimeException e){/* message mal formé : ignoré */}
        });
    }
    /** L'agenda du téléphone s'ouvre sur le rendez-vous, prérempli. Rien n'y est écrit sans la personne : aucune autorisation n'est demandée. */
    private void agenda(int i,JSONObject o) throws JSONException{
        String titre=SeanceRegles.ligne(o.optString("titre"),140),lieu=SeanceRegles.ligne(o.optString("lieu"),100),regle=o.optString("regle"),c=o.optString("c");
        long debut=o.optLong("debut"),fin=o.optLong("fin");boolean entier=o.optBoolean("entier");
        if(titre.isEmpty()||!SeanceRegles.regle(regle)||!SeanceRegles.instants(debut,fin,entier)||!(c.isEmpty()||SeanceRegles.code(c))){refuser(i,"bad");return;}
        Intent in=new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE,titre).putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,debut)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME,fin).putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY,entier);
        if(!lieu.isEmpty())in.putExtra(CalendarContract.Events.EVENT_LOCATION,lieu);
        if(!regle.isEmpty())in.putExtra(CalendarContract.Events.RRULE,regle);
        if(!c.isEmpty())in.putExtra(CalendarContract.Events.DESCRIPTION,PAGE+c);
        try{host.startActivity(in);dire(rep(i));}catch(ActivityNotFoundException|SecurityException e){refuser(i,"appli");}
    }

    private static JSONObject rep(int i) throws JSONException{return new JSONObject().put("i",i).put("ok",true);}
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void refuser(int i,String e){try{dire(new JSONObject().put("i",i).put("ok",false).put("e",e));}catch(JSONException ignored){}}

    /** Un échange avec la fonction de la Séance : l'adresse est fixe, seule l'action demandée change. */
    private void rpc(int i,String corps){
        String action;
        try{action=new JSONObject(corps).optString("p_action");}catch(JSONException e){refuser(i,"bad");return;}
        if(corps.length()>40000||!SeanceRegles.action(action)){refuser(i,"bad");return;}
        fils.execute(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(SERVEUR+"/rest/v1/rpc/community_seance").openConnection();
                c.setConnectTimeout(9000);c.setReadTimeout(15000);c.setRequestMethod("POST");c.setDoOutput(true);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("apikey",CLE);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Accept","application/json");
                try(OutputStream s=c.getOutputStream()){s.write(corps.getBytes(StandardCharsets.UTF_8));}
                if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
                ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[8192];
                try(InputStream in=c.getInputStream()){for(int n;(n=in.read(buf))>0;){b.write(buf,0,n);if(b.size()>256*1024)throw new IOException("trop long");}}
                dire(rep(i).put("r",b.toString("UTF-8")));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"reseau");}
            finally{if(c!=null)c.disconnect();}
        });
    }
    void close(){ferme=true;fils.shutdown();try{host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}catch(RuntimeException ignored){}}
}
