package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.AudioManager;
import android.media.MediaMetadataRetriever;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le pont des heures de prière : la page lui confie une année d'heures et ses choix de rappels ; il répond ce qu'Android permet.
 * Les heures peuvent être rafraîchies depuis n'importe quel écran. Tout ce qui pose une question, ouvre un réglage ou choisit un son
 * ne part que d'un écran des prières. Rien ne passe par internet, et le lieu ne quitte pas l'appareil.
 */
final class PrierePont {
    private static final String ORIGIN="https://appassets.androidplatform.net",PAGE=ORIGIN+"/assets/www/index.html";
    private static final int DEMANDE=95,CHOISIR=96,LIMITE=64*1024;
    private static final String POUR="pour";
    /** Un appel dure deux à cinq minutes. Au-delà de dix, ou de quinze mégaoctets, ce n'en est plus un. */
    private static final long POIDS=15L<<20,DUREE=10*60000L;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private JavaScriptReplyProxy page;
    private int attente,choix;
    private String pour=PriereRappel.APPEL;
    private final Map<String,String> titres=new HashMap<>();
    private boolean ferme;

    PrierePont(Activity host,WebView web){this.host=host;this.web=web;}

    /** Notification ou widget touché : l'écran à ouvrir, ou « autre » si ce n'en est pas un. */
    static String vise(Intent i,String autre){return i!=null&&"prieres".equals(i.getStringExtra("priere"))?"#prieres":autre;}
    private boolean surPage(){
        String u=web.getUrl();
        return u!=null&&(u.equals(PAGE)||u.startsWith(PAGE+"#"));
    }
    private boolean surEcran(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(PAGE+"#")&&PriereRegles.ecran(Uri.parse(u).getFragment());
    }
    void install(){
        // Un arrêt forcé retire les alarmes sans prévenir : elles sont reposées à chaque ouverture, avant même que la page ne parle.
        // Un appel qu'Android n'a pas encore livré se montre d'abord : reposer l'alarme le ferait oublier.
        try{PriereRappel.sonner(host);PriereRappel.reprendre(host);}catch(RuntimeException ignored){}
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathPriere",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");
                String op=o.optString("op");
                if(!surPage()){refuser(i,"ecran");return;}
                if("regler".equals(op)){
                    // « p » vaut null pour tout arrêter ; toute autre chose qu'un paquet est refusée, et rien ne change.
                    if((o.has("p")&&(o.isNull("p")||o.optJSONObject("p")!=null))&&PriereRappel.regler(host,o.optJSONObject("p")))dire(etat(i));else refuser(i,"paquet");
                    return;
                }
                if("etat".equals(op)){dire(etat(i));return;}
                if("veille".equals(op)&&!o.optBoolean("oui")){host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);dire(rep(i));return;}
                if(!surEcran()){refuser(i,"ecran");return;}
                agir(i,op,o);
            }catch(JSONException|RuntimeException e){/* message mal formé : ignoré */}
        });
    }
    private void agir(int i,String op,JSONObject o) throws JSONException{
        String sorte="reveil".equals(o.optString("pour"))?PriereRappel.REVEIL:PriereRappel.APPEL;
        switch(op){
            case "permis":
                if(permises()||Build.VERSION.SDK_INT<33||attente!=0){if(!permises()&&attente==0)ouvrir(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,host.getPackageName()));dire(etat(i));return;}
                // Refusées deux fois, Android ne repose plus la question : on mène aux réglages.
                if(PriereRappel.prefs(host).getBoolean("demande",false)&&!host.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)){
                    ouvrir(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,host.getPackageName()));dire(etat(i));return;
                }
                PriereRappel.prefs(host).edit().putBoolean("demande",true).apply();
                attente=i;host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},DEMANDE);return;
            case "exact":
                if(!PriereRappel.exact(host))ouvrir(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+host.getPackageName())));
                dire(etat(i));return;
            case "canal":
                PriereRappel.canaux(host);
                ouvrir(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,host.getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,PriereRappel.canal(host,sorte)));
                dire(etat(i));return;
            case "batterie":
                ouvrir(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+host.getPackageName())));
                dire(etat(i));return;
            case "son":
                if(Build.VERSION.SDK_INT<29){refuser(i,"vieux");return;}
                if(choix!=0){refuser(i,"occupe");return;}
                choix=i;pour=sorte;
                // Pendant le choix, Android peut fermer l'application : ce qu'elle attendait est noté.
                PriereRappel.prefs(host).edit().putString(POUR,sorte).apply();
                try{host.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*"),CHOISIR);}
                catch(ActivityNotFoundException e){choix=0;refuser(i,"fichiers");}
                return;
            case "sondefaut":
                oublier(sorte);PriereRappel.nouveauSon(host,sorte,null,null);dire(etat(i));return;
            case "essayer":
                String son=o.optString("son");
                if(!PriereRegles.son(son)||son.isEmpty()){refuser(i,"bad");return;}
                if(PriereRappel.essayer(host,son,o.optString("titre"),o.optString("texte")))dire(rep(i));else refuser(i,"permis");
                return;
            case "taire":
                PriereRappel.effacer(host);dire(rep(i));return;
            case "widget":
                AppWidgetManager w=host.getSystemService(AppWidgetManager.class);
                boolean pose=w!=null&&w.isRequestPinAppWidgetSupported()&&w.requestPinAppWidget(new ComponentName(host,PriereWidget.class),null,null);
                if(pose)dire(rep(i));else refuser(i,"widget");
                return;
            case "veille":
                host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);dire(rep(i));return;
            default:refuser(i,"bad");
        }
    }
    private boolean permises(){
        NotificationManager m=host.getSystemService(NotificationManager.class);
        return m!=null&&m.areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33||host.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);
    }
    /** Ce qu'Android permet, et ce qui sonnera ensuite : la page l'affiche tel quel, pour que personne ne compte sur un rappel muet. */
    private JSONObject etat(int i) throws JSONException{
        AudioManager a=host.getSystemService(AudioManager.class);
        ActivityManager x=host.getSystemService(ActivityManager.class);
        AppWidgetManager w=host.getSystemService(AppWidgetManager.class);
        JSONObject o=rep(i).put("permis",permises()).put("exact",PriereRappel.exact(host)).put("silence",muet(a)).put("sourd",sourd(a))
            // Batterie « limitée » pour TURÂTH : Android ne laisse alors passer aucune alarme, application fermée.
            .put("bride",Build.VERSION.SDK_INT>=28&&x!=null&&x.isBackgroundRestricted())
            // Depuis Android 12, une application que l'on n'ouvre pas pendant trois mois est endormie, et ses alarmes avec elle.
            .put("dort",Build.VERSION.SDK_INT>=31&&!host.getPackageManager().isAutoRevokeWhitelisted())
            .put("appel",leSon(PriereRappel.APPEL)).put("reveil",leSon(PriereRappel.REVEIL)).put("importer",Build.VERSION.SDK_INT>=29)
            .put("avance",java.util.TimeZone.getDefault().getOffset(System.currentTimeMillis())/60000)
            .put("widget",PriereWidget.poses(host).length>0).put("widgetPossible",w!=null&&w.isRequestPinAppWidgetSupported());
        PriereRegles.Annee n=PriereRappel.annee(host);
        PriereRegles.Rappel r=n==null?null:PriereRegles.suivant(n,PriereRappel.heure());
        if(r!=null)o.put("suite",new JSONObject().put("t",r.t).put("titre",PriereRegles.titre(n,r)));
        return o;
    }
    /** Un appel « avec son » ne s'entendra pas : téléphone en silencieux, « Ne pas déranger », ou volume des notifications à zéro. */
    private boolean muet(AudioManager a){
        int f=filtre();
        return a!=null&&(a.getRingerMode()!=AudioManager.RINGER_MODE_NORMAL||a.getStreamVolume(AudioManager.STREAM_NOTIFICATION)==0)
            ||f==NotificationManager.INTERRUPTION_FILTER_PRIORITY||f==NotificationManager.INTERRUPTION_FILTER_ALARMS||f==NotificationManager.INTERRUPTION_FILTER_NONE;
    }
    /** Même le réveil du Fajr ne s'entendra pas : volume des alarmes à zéro, ou silence total. */
    private boolean sourd(AudioManager a){return a!=null&&a.getStreamVolume(AudioManager.STREAM_ALARM)==0||filtre()==NotificationManager.INTERRUPTION_FILTER_NONE;}
    private int filtre(){
        NotificationManager m=host.getSystemService(NotificationManager.class);
        return m==null?NotificationManager.INTERRUPTION_FILTER_UNKNOWN:m.getCurrentInterruptionFilter();
    }
    private JSONObject leSon(String sorte) throws JSONException{
        PriereRappel.garantir(host,sorte);
        NotificationManager m=host.getSystemService(NotificationManager.class);
        NotificationChannel n=m==null?null:m.getNotificationChannel(PriereRappel.canal(host,sorte));
        String choisi=PriereRappel.prefs(host).getString("nom_"+sorte,null);
        // La personne a pu changer le son, ou couper le canal, dans les réglages d'Android : c'est le canal qui fait foi.
        Uri u=n==null?PriereRappel.son(host,sorte):n.getSound(),mien=choisi==null?null:PriereRappel.son(host,sorte);
        String nom=u==null?"":mien!=null&&mien.equals(u)?choisi:titre(u);
        return new JSONObject().put("nom",nom).put("mien",mien!=null&&mien.equals(u)).put("muet",u==null).put("perdu",PriereRappel.prefs(host).getBoolean("perdu_"+sorte,false))
            // « Silencieux », choisi d'un appui long sur un avis : Android ne joue plus ni son ni vibration, comme si le canal était coupé.
            .put("coupe",n!=null&&n.getImportance()<NotificationManager.IMPORTANCE_DEFAULT);
    }
    private String titre(Uri u){
        String t=titres.get(u.toString());
        if(t==null){
            try{Ringtone r=RingtoneManager.getRingtone(host,u);t=PriereRegles.ligne(r==null?null:r.getTitle(host),"Son du téléphone",60);}
            catch(RuntimeException e){t="Son du téléphone";}
            titres.put(u.toString(),t);
        }
        return t;
    }
    private void ouvrir(Intent i){
        try{host.startActivity(i);}
        catch(RuntimeException e){try{host.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+host.getPackageName())));}catch(RuntimeException ignored){}}
    }
    /** La réponse à la demande d'autorisation des notifications. */
    void permission(int req){
        if(req!=DEMANDE||attente==0)return;
        int i=attente;attente=0;
        try{dire(etat(i));}catch(JSONException ignored){}
    }

    /* ---- Le son choisi : une copie rangée parmi les sons de notification du téléphone, pour qu'Android puisse la jouer seul ---- */
    /** Vrai si ce résultat était pour nous. */
    boolean resultat(int req,int result,Intent data){
        if(req!=CHOISIR)return false;
        int i=choix;choix=0;
        String note=PriereRappel.prefs(host).getString(POUR,null);
        PriereRappel.prefs(host).edit().remove(POUR).apply();
        // Android a fermé l'application pendant le choix : la page n'attend plus de réponse, mais le son choisi est gardé quand même.
        if(i==0&&note==null)return true;
        Uri u=result==Activity.RESULT_OK&&data!=null?data.getData():null;
        if(u==null){if(i!=0)refuser(i,"rien");return true;}
        String sorte=i==0?note:pour;
        new Thread(()->{
            String erreur=copier(u,sorte);
            main.post(()->{try{if(erreur==null)dire(etat(i));else refuser(i,erreur);}catch(JSONException ignored){}});
        }).start();
        return true;
    }
    private String copier(Uri u,String sorte){
        ContentResolver r=host.getContentResolver();
        Uri copie=null;
        try{
            String nom="Mon appel";long poids=-1;
            try(Cursor k=r.query(u,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
                if(k!=null&&k.moveToFirst()){if(!k.isNull(0))nom=k.getString(0);if(!k.isNull(1))poids=k.getLong(1);}
            }
            if(poids>POIDS)return "lourd";
            String type=r.getType(u),fin=PriereRegles.extension(nom);
            if("application/ogg".equals(type))type="audio/ogg";
            // Un nuage annonce parfois un type qu'Android ne sait pas ranger (audio/x-m4a) : l'extension du fichier donne le bon.
            MimeTypeMap types=MimeTypeMap.getSingleton();
            if(type!=null&&type.startsWith("audio/")&&types.getExtensionFromMimeType(type)==null){
                String connu=types.getMimeTypeFromExtension(fin.toLowerCase(Locale.ROOT));
                if(connu!=null&&connu.startsWith("audio/"))type=connu;
            }
            if(type==null||!type.startsWith("audio/"))return "type";
            long duree;
            try(MediaMetadataRetriever t=new MediaMetadataRetriever()){
                t.setDataSource(host,u);
                String d=t.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                if(d==null)return "type";
                duree=Long.parseLong(d);
                if(duree>DUREE)return "long";
            }
            nom=PriereRegles.ligne(fin.isEmpty()?nom:nom.substring(0,nom.length()-fin.length()-1),"Mon appel",50);
            ContentValues v=new ContentValues();
            // Le fichier garde son extension : sans elle, le téléphone ne le reconnaîtrait plus comme un son.
            v.put(MediaStore.MediaColumns.DISPLAY_NAME,"TURATH "+nom.replaceAll("[\\\\/:*?\"<>|]"," ").trim()+(fin.isEmpty()?"":"."+fin));
            v.put(MediaStore.MediaColumns.TITLE,nom);
            v.put(MediaStore.MediaColumns.MIME_TYPE,type);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH,"Notifications/TURATH");
            v.put(MediaStore.Audio.AudioColumns.IS_NOTIFICATION,1);
            v.put(MediaStore.MediaColumns.IS_PENDING,1);
            copie=r.insert(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),v);
            if(copie==null)return "place";
            long total=0;
            try(InputStream in=r.openInputStream(u);OutputStream out=r.openOutputStream(copie)){
                if(in==null||out==null)throw new IOException("flux");
                byte[] b=new byte[1<<16];int n;
                while((n=in.read(b))>0){total+=n;if(total>POIDS)throw new IOException("lourd");out.write(b,0,n);}
            }
            ContentValues fini=new ContentValues();fini.put(MediaStore.MediaColumns.IS_PENDING,0);r.update(copie,fini,null,null);
            oublier(sorte);
            PriereRappel.nouveauSon(host,sorte,copie,nom);
            PriereRappel.prefs(host).edit().putLong("duree_"+sorte,duree).apply();
            return null;
        }catch(IOException|RuntimeException e){
            if(copie!=null)try{r.delete(copie,null,null);}catch(RuntimeException ignored){}
            return "lourd".equals(e.getMessage())?"lourd":"place";
        }
    }
    /** Retire du téléphone la copie du son précédent. */
    private void oublier(String sorte){
        String s=PriereRappel.prefs(host).getString("son_"+sorte,null);
        if(s!=null)try{host.getContentResolver().delete(Uri.parse(s),null,null);}catch(RuntimeException ignored){}
    }

    private static JSONObject rep(int i) throws JSONException{return new JSONObject().put("i",i).put("ok",true);}
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void refuser(int i,String e){try{dire(new JSONObject().put("i",i).put("ok",false).put("e",e));}catch(JSONException ignored){}}
    void close(){ferme=true;try{host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}catch(RuntimeException ignored){}}
}
