package org.turath.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le pont des cartes à partager : la page dessine l'image et la confie ici ; Android ouvre « Envoyer » ou la range dans la galerie.
 * Rien ne part sans le choix de la personne, et ce pont ne joint jamais le réseau.
 */
final class CartesPont {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int LIMITE=6*1024*1024;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    // Un seul fil : les cartes sont rangées dans l'ordre, puis envoyées.
    private final ExecutorService fil=Executors.newSingleThreadExecutor();
    private JavaScriptReplyProxy page;
    private boolean ferme;

    CartesPont(Activity host,WebView web){this.host=host;this.web=web;}

    private boolean surEcran(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&CartesRegles.ecran(Uri.parse(u).getFragment());
    }
    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathCartes",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                int i=o.optInt("i");
                if(!surEcran()){refuser(i,"ecran");return;}
                switch(o.optString("op")){
                    case "image":image(i,o.optInt("n"),o.optString("b"));break;
                    case "envoyer":envoyer(i,o.optInt("nombre"),CartesRegles.legende(o.optString("texte")));break;
                    case "garder":garder(i,o.optInt("nombre"));break;
                    default:refuser(i,"bad");
                }
            }catch(JSONException|RuntimeException e){/* message mal formé : ignoré */}
        });
    }
    private static JSONObject rep(int i) throws JSONException{return new JSONObject().put("i",i).put("ok",true);}
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void refuser(int i,String e){try{dire(new JSONObject().put("i",i).put("ok",false).put("e",e));}catch(JSONException ignored){}}

    /** Reçoit une carte : une image JPEG entière, rangée dans le cache privé sous un nom fixe. La première d'un envoi efface les précédentes. */
    private void image(int i,int n,String b64){
        fil.execute(()->{
            try{
                if(!CartesRegles.rang(n))throw new IOException("rang");
                byte[] b=Base64.decode(b64,Base64.DEFAULT);
                if(!CartesRegles.jpeg(b))throw new IOException("image");
                File d=CartesImage.dossier(host);
                if(n==1){File[] vieux=d.listFiles();if(vieux!=null)for(File f:vieux)f.delete();}
                if(!d.isDirectory()&&!d.mkdirs())throw new IOException("dossier");
                try(FileOutputStream f=new FileOutputStream(CartesImage.fichier(host,n))){f.write(b);}
                dire(rep(i));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"bad");}
        });
    }
    private boolean pretes(int nombre){
        if(!CartesRegles.rang(nombre))return false;
        for(int n=1;n<=nombre;n++)if(!CartesImage.fichier(host,n).isFile())return false;
        return true;
    }
    /** Ouvre « Envoyer » avec les cartes. L'application choisie ne peut que les lire, et seulement elles. */
    private void envoyer(int i,int nombre,String legende){
        fil.execute(()->{
            try{
                if(!pretes(nombre))throw new IOException("cartes");
                ArrayList<Uri> l=new ArrayList<>();
                String jeton=Long.toString(System.currentTimeMillis(),36);
                for(int n=1;n<=nombre;n++)l.add(CartesImage.adresse(host,n,jeton));
                Intent s=nombre==1?new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM,l.get(0))
                    :new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM,l);
                s.setType("image/jpeg").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                ClipData c=ClipData.newRawUri("TURÂTH",l.get(0));
                for(int n=1;n<nombre;n++)c.addItem(new ClipData.Item(l.get(n)));
                s.setClipData(c);
                if(!legende.isEmpty())s.putExtra(Intent.EXTRA_TEXT,legende);
                dire(rep(i));
                main.post(()->{if(!ferme)try{host.startActivity(Intent.createChooser(s,"Envoyer"));}catch(RuntimeException ignored){}});
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"bad");}
        });
    }
    /** Range les cartes dans la galerie, dossier Images/TURATH. À partir d'Android 10, sans autorisation à demander. */
    private void garder(int i,int nombre){
        fil.execute(()->{
            try{
                if(Build.VERSION.SDK_INT<29){refuser(i,"ancien");return;}
                if(!pretes(nombre))throw new IOException("cartes");
                ContentResolver r=host.getContentResolver();
                String base="TURATH-"+new SimpleDateFormat("yyyyMMdd-HHmmss",Locale.US).format(new Date());
                for(int n=1;n<=nombre;n++){
                    ContentValues v=new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME,base+(nombre>1?"-"+n:"")+".jpg");
                    v.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");
                    v.put(MediaStore.Images.Media.RELATIVE_PATH,Environment.DIRECTORY_PICTURES+"/TURATH");
                    v.put(MediaStore.Images.Media.IS_PENDING,1);
                    Uri u=r.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),v);
                    if(u==null)throw new IOException("galerie");
                    try(OutputStream sortie=r.openOutputStream(u);FileInputStream entree=new FileInputStream(CartesImage.fichier(host,n))){
                        if(sortie==null)throw new IOException("galerie");
                        byte[] tampon=new byte[65536];
                        for(int k;(k=entree.read(tampon))>0;)sortie.write(tampon,0,k);
                    }catch(IOException e){r.delete(u,null,null);throw e;}
                    v.clear();v.put(MediaStore.Images.Media.IS_PENDING,0);r.update(u,v,null,null);
                }
                dire(rep(i));
            }catch(IOException|JSONException|RuntimeException e){refuser(i,"bad");}
        });
    }
    void close(){ferme=true;fil.shutdown();}
}
