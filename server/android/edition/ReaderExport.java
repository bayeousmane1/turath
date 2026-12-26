package org.turath.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Écrit un fichier à l'endroit choisi dans Android. La page n'apprend ni le chemin ni le contenu du dossier. */
final class ReaderExport {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String PAGE=ORIGIN+"/assets/www/index.html#";
    private static final int REQUEST=37,LIMIT=48*1024*1024;

    /** Ce que chaque écran a le droit d'enregistrer. */
    enum Genre {
        SAUVEGARDE("TURATH-sauvegarde.json","Sauvegarder mes favoris et notes ?",
            "Un seul fichier : tes versets gardés, tes notes, tes livres en texte et tes réglages. Il n’est pas chiffré : range-le dans un endroit privé."),
        WIRD("TURATH-wirds.json","Exporter le carnet de wirds ?",
            "Les passages, leurs sources et les feuillets joints seront copiés, sans le suivi de tes séances."),
        SEANCE("TURATH-seance.json","Exporter la séance ?",
            "Les références et les horaires de la séance seront copiés, sans aucun son."),
        OEUVRE("TURATH-oeuvre.json","Envoyer cette œuvre ?",
            "Le texte, sa source et les repères seront copiés, sans tes notes ni les sons."),
        FICHE("","Envoyer sa fiche ?",
            "Un fichier texte, qui s’ouvre dans Word : les vers, leur source et les renseignements de l’œuvre, sans tes notes ni les sons.");
        private final String nom;
        final String titre,texte;
        Genre(String nom,String titre,String texte){this.nom=nom;this.titre=titre;this.texte=texte;}
        /** Une sauvegarde porte sa date : la plus récente se retrouve sans l'ouvrir. */
        String nom(){return this==SAUVEGARDE?nom.replace(".json","-"+java.time.LocalDate.now()+".json"):nom;}
        static Genre pour(String route){
            switch(route){
                case "parametres":return SAUVEGARDE;
                case "wirds":return WIRD;
                case "quran/live":case "quran/live-intelligent":return SEANCE;
                default:return route.startsWith("oeuvres/")?OEUVRE:null;
            }
        }
        String type(){return this==FICHE?"text/plain":"application/json";}
        boolean accepte(JSONObject o) throws JSONException{
            String schema=o.getString("schema");
            switch(this){
                case SAUVEGARDE:return "turath-sauvegarde-1".equals(schema)&&o.getString("somme").matches("[a-f0-9]{64}")&&o.getJSONObject("contenu").length()>0;
                case WIRD:{int n=o.getJSONArray("entries").length();return "turath-wird-1".equals(schema)&&n>0&&n<=12&&o.getString("checksum").matches("[a-f0-9]{64}");}
                case OEUVRE:return "turath-oeuvre-1".equals(schema)&&o.getJSONArray("vers").length()>0;
                case FICHE:return o.getString("nom").matches("TURATH-[a-z0-9-]{1,48}\\.txt")&&!o.getString("texte").trim().isEmpty();
                default:return "turath-live-session-v1".equals(schema)&&o.getJSONArray("events").length()<=1500;
            }
        }
    }

    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Activity host;
    private byte[] pending;
    private Genre genre;
    private String nom;
    private JavaScriptReplyProxy page;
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
            Genre g=Genre.pour(url.substring(PAGE.length()));
            String json=event.getData();
            if(json==null)return;
            if(g==null){message("Cet écran ne sait pas encore enregistrer ce fichier.");return;}
            busy=true;
            worker.execute(()->{
                byte[] lu=json.getBytes(StandardCharsets.UTF_8);
                Genre vrai=g;String sien=g.nom();boolean bon=false;
                try{
                    JSONObject o=new JSONObject(json);
                    // Une œuvre s'envoie aussi en fiche : la page en donne le nom et le texte, et seul le texte s'écrit.
                    if(g==Genre.OEUVRE&&"turath-fiche-1".equals(o.getString("schema")))vrai=Genre.FICHE;
                    bon=lu.length<=LIMIT&&vrai.accepte(o);
                    if(bon&&vrai==Genre.FICHE){sien=o.getString("nom");lu=o.getString("texte").getBytes(StandardCharsets.UTF_8);}
                }catch(JSONException|RuntimeException ignored){}
                final boolean valide=bon;final Genre quoi=vrai;final String sous=sien;final byte[] data=lu;
                host.runOnUiThread(()->{
                    if(!valide||host.isFinishing()||host.isDestroyed()||!host.hasWindowFocus()||!url.equals(view.getUrl())){
                        Arrays.fill(data,(byte)0);busy=false;
                        if(!valide)message("Impossible de préparer ce fichier.");
                        return;
                    }
                    pending=data;genre=quoi;nom=sous;page=reply;
                    new AlertDialog.Builder(host).setTitle(quoi.titre).setMessage(quoi.texte)
                      .setPositiveButton("Choisir où l’enregistrer",(dialog,which)->pick())
                      .setNegativeButton("Annuler",(dialog,which)->discard())
                      .setOnCancelListener(dialog->discard()).show();
                });
            });
          });
    }
    private void pick(){
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(genre.type()).putExtra(Intent.EXTRA_TITLE,nom);
        try{host.startActivityForResult(intent,REQUEST);}
        catch(android.content.ActivityNotFoundException ex){discard();message("Sélecteur de documents indisponible.");}
    }
    boolean result(int request,int result,Intent data){
        if(request!=REQUEST)return false;
        Uri uri=data==null?null:data.getData();
        if(result!=Activity.RESULT_OK||uri==null||!"content".equals(uri.getScheme())||pending==null){
            discard();message("Rien n’a été enregistré.");return true;
        }
        byte[] bytes=pending;JavaScriptReplyProxy retour=page;
        pending=null;genre=null;nom=null;page=null;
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
            final boolean fait=written;
            host.runOnUiThread(()->{
                busy=false;
                message(fait?"Fichier enregistré.":"Écriture impossible. Choisis un autre endroit.");
                // La page note la date de la sauvegarde seulement quand le fichier est vraiment écrit.
                if(fait&&retour!=null)try{retour.postMessage("enregistre");}catch(RuntimeException ignored){}
            });
        });
        return true;
    }
    private void discard(){
        if(pending!=null)Arrays.fill(pending,(byte)0);
        pending=null;genre=null;nom=null;page=null;busy=false;
    }
    void close(){discard();worker.shutdown();}
}
