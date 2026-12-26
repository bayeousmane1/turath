package org.turath.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Studio de répétition : le micro pour se tester, l'envoi d'un essai ou d'un projet, et ce que l'on reçoit par « Partager ».
 *  Rien ne part sans un appui : l'envoi ouvre WhatsApp (ou le choix d'Android) avec le fichier, et c'est la personne qui valide. */
final class StudioPont {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int ASK_MICRO=7343,LIMITE=700000,BLOC=384*1024;
    static final long MAX_ENVOI=220L<<20,MAX_RECU=120L<<20,MAX_TOUT=600L<<20;
    static final int MAX_FICHIERS=40;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    // Un seul fil : les morceaux d'un fichier s'écrivent dans l'ordre où ils arrivent.
    private final ExecutorService fil=Executors.newSingleThreadExecutor();
    private JavaScriptReplyProxy page;
    private FileOutputStream sortie;
    private File envoi;
    private String type="",texte="";
    private long ecrit;
    private int attenteMicro=-1;
    private boolean ferme;

    StudioPont(Activity host,WebView web){this.host=host;this.web=web;}

    static File dossier(Context c,String nom){File d=new File(new File(c.getCacheDir(),"studio"),nom);d.mkdirs();return d;}
    static void vider(File d){File[] l=d.listFiles();if(l!=null)for(File f:l)f.delete();}

    void install(){
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathStudio",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>LIMITE)return;
            try{
                JSONObject o=new JSONObject(brut);
                page=reply;
                String op=o.optString("op");
                int i=o.optInt("i");
                // Ce que l'on a partagé se lit depuis n'importe quel écran, l'accueil d'abord : la page conduit ensuite au bon endroit.
                switch(op){
                    case "recus":fil.execute(()->lister(i));return;
                    case "lire":{int n=o.optInt("n");long pos=o.optLong("pos");fil.execute(()->lire(i,n,pos));return;}
                    case "vider":fil.execute(()->{vider(dossier(host,"recu"));repondre(i,true,"");});return;
                    default:
                }
                if(!onPage())return;
                switch(op){
                    case "micro":micro(i);break;
                    case "debut":{String nom=o.optString("nom"),t=o.optString("texte");fil.execute(()->debut(i,nom,t));break;}
                    case "bloc":{String d=o.optString("d");fil.execute(()->bloc(i,d));break;}
                    case "fin":{boolean w=o.optBoolean("whatsapp");fil.execute(()->fin(i,w));break;}
                    default:
                }
            }catch(JSONException|RuntimeException ignored){}
        });
    }

    private boolean onPage(){
        String u=web.getUrl();
        return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#")&&StudioRegles.ecran(Uri.parse(u).getFragment());
    }
    private void dire(JSONObject o){
        String s=o.toString();
        main.post(()->{if(page!=null&&!ferme)try{page.postMessage(s);}catch(RuntimeException ignored){}});
    }
    private void repondre(int i,boolean ok,String e){try{dire(new JSONObject().put("i",i).put("ok",ok).put("e",e));}catch(JSONException ignored){}}

    /* Micro : seulement sur un écran du Studio, seulement le son, seulement si la personne a dit oui. */
    private boolean accorde(){return host.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
    private void micro(int i){
        if(accorde()){repondre(i,true,"");return;}
        attenteMicro=i;
        host.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},ASK_MICRO);
    }
    void permission(int req){
        if(req!=ASK_MICRO||attenteMicro<0)return;
        int i=attenteMicro;attenteMicro=-1;
        repondre(i,accorde(),accorde()?"":host.shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)?"refus":"reglages");
    }
    /** Vrai si la demande était pour le Studio (accordée ou non) ; sinon un autre écran s'en charge. */
    boolean webRequest(PermissionRequest r){
        String[] l=r.getResources();
        if(l.length!=1||!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(l[0]))return false;
        Uri o=r.getOrigin();
        if(onPage()&&StudioRegles.memeOrigine(o==null?null:o.toString(),ORIGIN)&&accorde())r.grant(l);else r.deny();
        return true;
    }

    /* Envoi : la page donne le fichier par morceaux, puis demande l'ouverture de WhatsApp. */
    private void fermerSortie(){if(sortie!=null){try{sortie.close();}catch(IOException ignored){}sortie=null;}}
    private void debut(int i,String nom,String t){
        fermerSortie();
        if(!StudioRegles.bonNom(nom)||t.length()>2000){repondre(i,false,"nom");return;}
        File d=dossier(host,"envoi");vider(d);
        try{envoi=new File(d,nom);sortie=new FileOutputStream(envoi);type=StudioRegles.typeDe(nom);texte=t;ecrit=0;repondre(i,true,"");}
        catch(IOException e){repondre(i,false,"place");}
    }
    private void bloc(int i,String d){
        if(sortie==null){repondre(i,false,"ordre");return;}
        try{
            byte[] b=Base64.decode(d,Base64.DEFAULT);
            ecrit+=b.length;
            if(ecrit>MAX_ENVOI)throw new IOException("trop");
            sortie.write(b);repondre(i,true,"");
        }catch(IOException|IllegalArgumentException e){fermerSortie();if(envoi!=null)envoi.delete();repondre(i,false,"place");}
    }
    private void fin(int i,boolean whatsapp){
        if(sortie==null||envoi==null){repondre(i,false,"ordre");return;}
        fermerSortie();
        Uri u=Uri.parse("content://"+host.getPackageName()+".studio/"+envoi.getName());
        Intent s=new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM,u).putExtra(Intent.EXTRA_TEXT,texte)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        s.setClipData(ClipData.newRawUri("Studio de répétition",u));
        main.post(()->{
            if(ferme)return;
            String par="choix";
            if(whatsapp)for(String app:new String[]{"com.whatsapp","com.whatsapp.w4b"})try{host.startActivity(new Intent(s).setPackage(app));par="whatsapp";break;}catch(ActivityNotFoundException|SecurityException ignored){}
            if("choix".equals(par))try{host.startActivity(Intent.createChooser(s,"Envoyer"));}catch(RuntimeException e){par="";}
            try{dire(new JSONObject().put("i",i).put("ok",!par.isEmpty()).put("par",par));}catch(JSONException ignored){}
        });
    }

    /* Ce que l'on a reçu par « Partager » : gardé à part par StudioRecevoir, lu par morceaux, puis effacé. */
    static File index(Context c){return new File(dossier(c,"recu"),"index.json");}
    static JSONArray recus(Context c){
        File f=index(c);
        if(!f.isFile()||f.length()>60000)return new JSONArray();
        try(FileInputStream in=new FileInputStream(f)){
            byte[] b=new byte[(int)f.length()];int n=0,k;
            while(n<b.length&&(k=in.read(b,n,b.length-n))>0)n+=k;
            return new JSONArray(new String(b,0,n,StandardCharsets.UTF_8));
        }catch(IOException|JSONException e){return new JSONArray();}
    }
    private void lister(int i){try{dire(new JSONObject().put("i",i).put("ok",true).put("fichiers",recus(host)));}catch(JSONException ignored){}}
    private void lire(int i,int n,long pos){
        File f=new File(dossier(host,"recu"),n+".bin");
        if(n<0||n>=MAX_FICHIERS||pos<0||!f.isFile()||pos>f.length()){repondre(i,false,"absent");return;}
        try(RandomAccessFile r=new RandomAccessFile(f,"r")){
            byte[] b=new byte[(int)Math.min(BLOC,f.length()-pos)];
            r.seek(pos);r.readFully(b);
            dire(new JSONObject().put("i",i).put("ok",true).put("d",Base64.encodeToString(b,Base64.NO_WRAP)).put("fin",pos+b.length>=f.length()));
        }catch(IOException|JSONException e){repondre(i,false,"lecture");}
    }
    /** L'application revient devant : la page regarde si un vocal l'attend. */
    void annoncer(){try{dire(new JSONObject().put("event","recu"));}catch(JSONException ignored){}}
    void close(){ferme=true;fil.execute(this::fermerSortie);fil.shutdown();}
}
