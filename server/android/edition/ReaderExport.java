package org.turath.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Write only, via an Android user-selected document. No file paths or data returned to JS. */
final class ReaderExport {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String PAGE=ORIGIN+"/assets/www/index.html#";
    private static final int REQUEST=37, LIMIT=8*1024*1024;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Activity host;
    private byte[] pending;
    private boolean busy;

    ReaderExport(Activity host){this.host=host;}
    private void message(String text){
        if(!host.isFinishing()&&!host.isDestroyed())Toast.makeText(host,text,Toast.LENGTH_LONG).show();
    }
    void install(WebView web){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathSave",Collections.singleton(ORIGIN),
          (view,event,origin,main,reply)->{
            if(!main||busy||!host.hasWindowFocus()||!ORIGIN.equals(origin.toString()))return;
            String url=view.getUrl();
            if(url==null||!url.startsWith(PAGE))return;
            String route=url.substring(PAGE.length());
            boolean session=route.equals("quran/live")||route.equals("quran/live-intelligent");
            boolean fonds=route.equals("fonds")||route.matches("fonds/d-[0-9a-f-]{36}");
            boolean score=route.matches("fonds/a-[0-9a-f-]{36}");
            boolean wird=route.equals("wirds"),vertical=route.equals("vertical");
            if(!session&&!fonds&&!score&&!wird&&!vertical&&!route.equals("settings"))return;
            String json=event.getData();
            if(json==null||json.length()>LIMIT){message("Ce fichier dépasse la limite de 8 Mio.");return;}
            busy=true;
            worker.execute(()->{
                byte[] data=json.getBytes(StandardCharsets.UTF_8);
                try{
                    if(data.length>LIMIT)throw new IllegalArgumentException();
                    JSONObject obj=new JSONObject(json);
                    if(vertical){
                        if(!"turath-regie-1".equals(obj.getString("schema"))||
                           obj.getJSONArray("cues").length()<1||obj.getJSONArray("cues").length()>20000)
                           throw new IllegalArgumentException();
                    }else if(wird){
                        if(!"turath-wird-1".equals(obj.getString("schema"))||
                           obj.getJSONArray("entries").length()<1||obj.getJSONArray("entries").length()>12||
                           !obj.getString("checksum").matches("[a-f0-9]{64}"))throw new IllegalArgumentException();
                    }else if(session){
                        if(!"turath-live-session-v1".equals(obj.getString("schema"))||
                           obj.getJSONArray("events").length()>1500)throw new IllegalArgumentException();
                    }else if(score){
                        if(!"turath-time-v1".equals(obj.getString("schema"))||
                           obj.getJSONArray("cues").length()<1||obj.getJSONArray("cues").length()>20000||
                           !obj.getString("digest").matches("[a-f0-9]{64}")||
                           !obj.getString("sum").matches("[a-f0-9]{64}"))throw new IllegalArgumentException();
                    }else if(fonds){
                        if(!"turath-fonds-v1".equals(obj.getString("schema"))||
                           obj.getJSONArray("items").length()<1||obj.getJSONArray("items").length()>40||
                           !obj.getString("checksum").matches("[0-9a-f]{64}"))throw new IllegalArgumentException();
                    }else if(obj.getInt("schemaVersion")!=1||obj.optJSONArray("works")==null)
                        throw new IllegalArgumentException();
                }catch(Exception invalid){
                    Arrays.fill(data,(byte)0);
                    host.runOnUiThread(()->{busy=false;message("Impossible de préparer ce fichier.");});
                    return;
                }
                host.runOnUiThread(()->{
                    if(host.isFinishing()||host.isDestroyed()||!host.hasWindowFocus()||!url.equals(view.getUrl())){
                        Arrays.fill(data,(byte)0);busy=false;return;
                    }
                    pending=data;
                    new AlertDialog.Builder(host)
                      .setTitle(vertical?"Exporter les sous-titres ?":wird?"Exporter le carnet de wirds ?":score?"Exporter le minutage ?":fonds?"Exporter les œuvres ?":session?"Exporter la séance ?":"Exporter la bibliothèque ?")
                      .setMessage((vertical?"Les textes, leurs temps et la source audio choisie seront copiés. ":wird?"Les passages, leurs sources et les feuillets joints seront copiés, sans le suivi des séances. ":score?"Seuls les temps et les empreintes des fichiers seront copiés. ":fonds?"Les notices et textes choisis seront copiés, sans fichiers sources ni repères privés. ":session?"Les références et les horaires de la séance seront copiés, sans audio. ":
                       "Les textes et leur historique seront copiés. Cette sauvegarde ne contient ni PDF ni audio. ")+
                       "Le fichier JSON ne sera pas chiffré. Choisis un emplacement privé.")
                      .setPositiveButton("Choisir où enregistrer",(dialog,which)->pick(session,fonds,score,wird,vertical))
                      .setNegativeButton("Annuler",(dialog,which)->discard())
                      .setOnCancelListener(dialog->discard()).show();
                });
            });
          });
    }
    private void pick(boolean session,boolean fonds,boolean score,boolean wird,boolean vertical){
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE,vertical?"TURATH-regie.json":wird?"TURATH-wirds.json":score?"TURATH-reperes.json":fonds?"TURATH-fonds.json":session?"TURATH-seance.json":"TURATH-bibliotheque.json");
        try{host.startActivityForResult(intent,REQUEST);}
        catch(android.content.ActivityNotFoundException ex){discard();message("Sélecteur de documents indisponible.");}
    }
    boolean result(int request,int result,Intent data){
        if(request!=REQUEST)return false;
        Uri uri=data==null?null:data.getData();
        if(result!=Activity.RESULT_OK||uri==null||!"content".equals(uri.getScheme())||pending==null){
            discard();message("Export annulé.");return true;
        }
        byte[] bytes=pending;pending=null;
        worker.execute(()->{
            boolean written=false;
            try{
                try(OutputStream out=host.getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new java.io.IOException();
                    out.write(bytes);out.flush();
                }
                written=true;
            }catch(Exception ignored){}
            finally{Arrays.fill(bytes,(byte)0);}
            String msg=written?"Fichier enregistré.":"Écriture impossible. Vérifie le fichier avant de le conserver.";
            host.runOnUiThread(()->{busy=false;message(msg);});
        });
        return true;
    }
    private void discard(){
        if(pending!=null)Arrays.fill(pending,(byte)0);
        pending=null;busy=false;
    }
    void close(){discard();worker.shutdown();}
}
