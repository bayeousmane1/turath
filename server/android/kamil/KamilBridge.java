package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayOutputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Khatm Kamil : ce que la page locale ne peut pas faire seule.
 * En ligne, seules deux adresses fixes sont appelées : la fonction du Kamil et la page des participants.
 * Sans Internet, cet appareil sert cette page aux téléphones du même Wi-Fi ; les règles restent dans la page locale.
 */
final class KamilBridge {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String SERVEUR="__URL__",CLE="__CLE__",PAGE="__PAGE__";
    private static final int DEMANDE_WIFI=81,DEMANDE_AVIS=82,LIMITE=6*1024*1024;
    /** La page ouverte, qui tient les Kamils sans Internet : une réponse donnée dans une notification lui revient. */
    private static WeakReference<KamilBridge> ouverte=new WeakReference<>(null);
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService fils=Executors.newFixedThreadPool(4);
    private JavaScriptReplyProxy page;
    private KamilServer serveur;
    private WifiManager.LocalOnlyHotspotReservation wifi;
    private Set<String> avant=new HashSet<>();
    private int attenteWifi,attenteAvis;
    private String affiche="";
    private long pageVue;
    private boolean veille,tele,clair,plein,ferme,devant=true;

    KamilBridge(Activity host,WebView web){this.host=host;this.web=web;}

    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        ouverte=new WeakReference<>(this);
        WebViewCompat.addWebMessageListener(web,"TurathKamil",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                String op=o.optString("op");
                int i=o.optInt("i");
                // Répondre à un téléphone, régler l'écran, arrêter le Wi-Fi : possible depuis toute page de l'application.
                if("reponse".equals(op)){if(serveur!=null)serveur.repondre(i,o.optString("r"));return;}
                if("ecran".equals(op)){boolean ici=onPage();ecran(ici&&o.optBoolean("veille"),ici&&o.optBoolean("tv"),ici&&o.optBoolean("clair"),ici&&o.optBoolean("plein"));affiche=ici?o.optString("kamil"):"";regarder();return;}
                // Kamils à surveiller, et prise arrivée pendant que l'organisateur regarde ailleurs dans l'application.
                if("veille".equals(op)){KamilAvis.noter(host,o.getJSONArray("l"));KamilVeille.ajuster(host);return;}
                if("avis".equals(op)){KamilAvis.local(host,o);return;}
                // Envoyer un simple texte, choisi par l'utilisateur : un verset, un portrait, un bilan d'apprentissage.
                if("partager".equals(op)&&!o.has("png")&&o.optString("texte").length()<=20000){partager(i,o.optString("texte"),"");return;}
                if(!onPage()&&!(o.has("marche")&&!o.optBoolean("marche",true)))return;
                switch(op){
                    case "rpc":rpc(i,o.optString("b"));break;
                    case "page":page(i);break;
                    case "serveur":if(o.optBoolean("marche"))ouvrir(i);else{fermer();dire(rep(i));}break;
                    case "wifi":if(o.optBoolean("marche"))demanderWifi(i);else{fermerWifi();dire(rep(i));}break;
                    case "partager":partager(i,o.optString("texte"),o.optString("png"));break;
                    case "copier":((ClipboardManager)host.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Khatm Kamil",o.optString("texte")));dire(rep(i));break;
                    case "imprimer":imprimer(i,o.optString("nom"));break;
                    case "diffuser":diffuser(i);break;
                    case "joindre":joindre(i,o.optString("par"),o.optString("tel"),o.optString("texte"));break;
                    case "notifier":notifier(i);break;
                    case "reglages":host.startActivity(new Intent(Settings.ACTION_WIFI_SETTINGS));dire(rep(i));break;
                    default:
                }
            }catch(JSONException|RuntimeException ignored){}
        });
    }

    static boolean allowedRoute(String f){return f!=null&&(f.equals("kamil")||f.equals("kamil/nouveau")||f.matches("kamil/[A-Z2-9]{6}(/(qr|tv|affiche|lecteurs|lire/[0-9]{1,5}/[0-9]{1,4}))?"));}
    /** Notification touchée : le Kamil à ouvrir, ou rien. */
    static String vise(Intent i){
        String c=i==null?null:i.getStringExtra("kamil");
        return c!=null&&allowedRoute("kamil/"+c)?"#kamil/"+c:"";
    }
    private boolean onPage(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&allowedRoute(Uri.parse(u).getFragment());
    }

    /* Réponses : toujours depuis le fil principal. */
    private static JSONObject rep(int i) throws JSONException{return new JSONObject().put("i",i).put("ok",true);}
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void refuser(int i,String e){try{dire(new JSONObject().put("i",i).put("ok",false).put("e",e));}catch(JSONException ignored){}}

    /* En ligne. */
    private static String lire(HttpURLConnection c,int max) throws IOException{
        ByteArrayOutputStream b=new ByteArrayOutputStream();
        byte[] buf=new byte[16384];
        try(InputStream in=c.getInputStream()){
            for(int n;(n=in.read(buf))>0;){b.write(buf,0,n);if(b.size()>max)throw new IOException("trop long");}
        }
        return b.toString("UTF-8");
    }
    /** Un échange avec la fonction du Kamil. « patience » : le temps d'attente, en millisecondes, pour se connecter puis pour lire. */
    static String appeler(String corps,int patience) throws IOException{
        HttpURLConnection c=(HttpURLConnection)new URL(SERVEUR+"/rest/v1/rpc/community_kamil").openConnection();
        try{
            c.setConnectTimeout(patience);c.setReadTimeout(patience*3/2);c.setRequestMethod("POST");c.setDoOutput(true);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("apikey",CLE);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Accept","application/json");
            try(OutputStream s=c.getOutputStream()){s.write(corps.getBytes(StandardCharsets.UTF_8));}
            if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
            return lire(c,4*1024*1024);
        }finally{c.disconnect();}
    }
    private void rpc(int i,String corps){
        if(corps.length()>60000){refuser(i,"bad");return;}
        fils.execute(()->{try{dire(rep(i).put("r",appeler(corps,8000)));}catch(IOException|JSONException|RuntimeException e){refuser(i,"reseau");}});
    }
    /** La page des participants répond-elle ? On ne montre pas un QR qui n'ouvrirait rien. */
    private void page(int i) throws JSONException{
        if(pageVue>0&&System.currentTimeMillis()-pageVue<600000){dire(rep(i));return;}
        fils.execute(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(PAGE).openConnection();
                c.setConnectTimeout(7000);c.setReadTimeout(7000);c.setInstanceFollowRedirects(false);
                if(c.getResponseCode()!=200||!lire(c,400000).contains("Khatm Kamil"))throw new IOException("page");
                pageVue=System.currentTimeMillis();dire(rep(i));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"reseau");}
            finally{if(c!=null)c.disconnect();}
        });
    }

    /* Sans Internet. */
    private void ouvrir(int i){
        fils.execute(()->{
            try{
                synchronized(this){
                    if(serveur==null){
                        KamilServer s=new KamilServer(host.getAssets(),(id,corps)->{
                            try{dire(new JSONObject().put("op","api").put("i",id).put("b",corps));}catch(JSONException ignored){}
                        });
                        s.demarrer();serveur=s;
                        main.post(()->KamilService.garder(host,this::arretDemande));
                    }
                }
                JSONArray l=new JSONArray();
                for(String ip:KamilServer.adresses())l.put(new JSONObject().put("url","http://"+ip+":"+serveur.port()+"/").put("wifi",wifi!=null&&!avant.contains(ip)));
                dire(rep(i).put("port",serveur.port()).put("ips",l));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"wifi");}
        });
    }
    private void fermer(){
        KamilServer s;
        synchronized(this){s=serveur;serveur=null;}
        if(s!=null)s.arreter();
        KamilService.finir(host);
        fermerWifi();
    }
    /** « Arrêter » touché dans la notification. */
    private void arretDemande(){
        fermer();
        try{dire(new JSONObject().put("op","serveur"));}catch(JSONException ignored){}
    }
    private static String droitWifi(){return Build.VERSION.SDK_INT>=33?Manifest.permission.NEARBY_WIFI_DEVICES:Manifest.permission.ACCESS_FINE_LOCATION;}
    private void demanderWifi(int i){
        if(host.checkSelfPermission(droitWifi())==PackageManager.PERMISSION_GRANTED){creerWifi(i);return;}
        attenteWifi=i;host.requestPermissions(new String[]{droitWifi()},DEMANDE_WIFI);
    }
    /* Prévenir l'organisateur : l'autorisation d'Android, demandée quand il choisit d'être prévenu. */
    private void notifier(int i) throws JSONException{
        if(KamilAvis.permises(host)){KamilVeille.ajuster(host);dire(rep(i));return;}
        if(Build.VERSION.SDK_INT<33||host.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED){refuser(i,"refus");return;}
        attenteAvis=i;host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},DEMANDE_AVIS);
    }
    private void regarder(){KamilAvis.regarder(host,devant?affiche:"");if(devant)KamilVeille.ajuster(host);}
    /** L'application passe à l'écran ou s'efface. */
    void visible(boolean devant){this.devant=devant;regarder();}
    /** Accord ou refus donné dans la notification d'un Kamil sans Internet : la page tient ce Kamil, elle décide. */
    static boolean decider(String code,int n,int a,int no,int st){
        KamilBridge b=ouverte.get();
        if(b==null||b.ferme)return false;
        try{b.dire(new JSONObject().put("op","decision").put("c",code).put("n",n).put("a",a).put("no",no).put("st",st));return true;}catch(JSONException e){return false;}
    }
    void permission(int req){
        if(req==DEMANDE_AVIS){
            if(KamilAvis.permises(host)){KamilVeille.ajuster(host);try{dire(rep(attenteAvis));}catch(JSONException ignored){}}else refuser(attenteAvis,"refus");
            return;
        }
        if(req!=DEMANDE_WIFI)return;
        if(host.checkSelfPermission(droitWifi())==PackageManager.PERMISSION_GRANTED)creerWifi(attenteWifi);else refuser(attenteWifi,"refus");
    }
    private void creerWifi(int i){
        if(wifi!=null){try{annoncer(i,wifi);}catch(JSONException ignored){}return;}
        avant=new HashSet<>(KamilServer.adresses());
        WifiManager m=(WifiManager)host.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        try{
            m.startLocalOnlyHotspot(new WifiManager.LocalOnlyHotspotCallback(){
                @Override public void onStarted(WifiManager.LocalOnlyHotspotReservation r){
                    if(ferme){r.close();return;}
                    wifi=r;
                    try{annoncer(i,r);}catch(JSONException|RuntimeException e){fermerWifi();refuser(i,"wifi");}
                }
                @Override public void onStopped(){wifi=null;try{dire(new JSONObject().put("op","wifi"));}catch(JSONException ignored){}}
                @Override public void onFailed(int cause){refuser(i,cause==ERROR_INCOMPATIBLE_MODE?"partage":"wifi");}
            },main);
        }catch(SecurityException e){refuser(i,"lieu");}
        catch(RuntimeException e){refuser(i,"wifi");}
    }
    @SuppressWarnings("deprecation")
    private void annoncer(int i,WifiManager.LocalOnlyHotspotReservation r) throws JSONException{
        String nom,cle;
        if(Build.VERSION.SDK_INT>=30){SoftApConfiguration c=r.getSoftApConfiguration();nom=c.getSsid();cle=c.getPassphrase();}
        else{WifiConfiguration c=r.getWifiConfiguration();nom=c.SSID;cle=c.preSharedKey;}
        if(nom==null)throw new JSONException("ssid");
        dire(rep(i).put("ssid",nom).put("cle",cle==null?"":cle));
    }
    private void fermerWifi(){if(wifi!=null){try{wifi.close();}catch(RuntimeException ignored){}wifi=null;}}

    /* Partage, impression, écran. */
    private void partager(int i,String texte,String png){
        fils.execute(()->{
            try{
                Intent s=new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_TEXT,texte).setType("text/plain");
                if(!png.isEmpty()){
                    byte[] b=Base64.decode(png,Base64.DEFAULT);
                    if(b.length<8||b[0]!=(byte)0x89||b[1]!='P'||b[2]!='N'||b[3]!='G')throw new IOException("image");
                    try(FileOutputStream f=new FileOutputStream(KamilImage.fichier(host))){f.write(b);}
                    Uri u=Uri.parse("content://"+host.getPackageName()+".kamil/"+KamilImage.NOM);
                    s.putExtra(Intent.EXTRA_STREAM,u).setType("image/png").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(ClipData.newRawUri("Khatm Kamil",u));
                }
                dire(rep(i));
                main.post(()->{if(!ferme)try{host.startActivity(Intent.createChooser(s,"Envoyer"));}catch(RuntimeException ignored){}});
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"bad");}
        });
    }
    private void imprimer(int i,String nom) throws JSONException{
        PrintManager p=(PrintManager)host.getSystemService(Context.PRINT_SERVICE);
        String titre=nom.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]"," ").trim();
        if(p==null){refuser(i,"pont");return;}
        p.print(titre,web.createPrintDocumentAdapter(titre),new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).setMinMargins(PrintAttributes.Margins.NO_MARGINS).build());
        dire(rep(i));
    }
    /* Joindre un lecteur : le téléphone, les messages ou WhatsApp s'ouvrent, déjà remplis. Rien ne part sans un appui de l'organisateur. */
    private void joindre(int i,String par,String tel,String texte) throws JSONException{
        Intent t=null;
        if(tel.matches("\\+?[0-9]{6,15}")&&texte.length()<=1000){
            if("appel".equals(par))t=new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",tel,null));
            else if("sms".equals(par))t=new Intent(Intent.ACTION_SENDTO,Uri.fromParts("smsto",tel,null)).putExtra("sms_body",texte);
            else if("whatsapp".equals(par))t=new Intent(Intent.ACTION_VIEW,Uri.parse("https://wa.me/"+tel.replace("+","")+"?text="+Uri.encode(texte)));
        }
        if(t==null){refuser(i,"bad");return;}
        try{host.startActivity(t);dire(rep(i));}catch(ActivityNotFoundException|SecurityException e){refuser(i,"appli");}
    }

    @SuppressWarnings("deprecation")
    /* Recopie d'écran : le sélecteur de Samsung, sinon celui d'Android. */
    private void diffuser(int i){
        for(String action:new String[]{"com.samsung.wfd.LAUNCH_WFD_PICKER_DLG",Settings.ACTION_CAST_SETTINGS,"android.settings.WIFI_DISPLAY_SETTINGS"}){
            try{host.startActivity(new Intent(action));dire(rep(i));return;}catch(ActivityNotFoundException|SecurityException|JSONException ignored){}
        }
        refuser(i,"pont");
    }

    private void ecran(boolean veille,boolean tele,boolean clair,boolean plein){
        Window w=host.getWindow();
        if(veille!=this.veille){this.veille=veille;if(veille)w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}
        if(clair!=this.clair){this.clair=clair;WindowManager.LayoutParams p=w.getAttributes();p.screenBrightness=clair?1f:WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;w.setAttributes(p);}
        if(tele!=this.tele){this.tele=tele;host.setRequestedOrientation(tele?ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE:ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);}
        // Sans les barres du téléphone : l'écran TV du Khatm, toujours couché, et le texte qui suit la voix, dans le sens où l'on tient l'appareil.
        plein|=tele;
        if(plein==this.plein)return;
        this.plein=plein;
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=w.getInsetsController();
            if(c==null)return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if(plein)c.hide(WindowInsets.Type.systemBars());else c.show(WindowInsets.Type.systemBars());
        }else w.getDecorView().setSystemUiVisibility(plein?5894:0);
    }

    void close(){ferme=true;fermer();fils.shutdown();}
}
