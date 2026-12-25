package org.turath.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

/** Écoute & Trajet, entre la page et le service de lecture : la page dit ce qui s'entend ; l'avis, l'écran de verrouillage et le casque lui répondent.
 *  Le son reste dans la page. Aucune adresse ni aucun fichier ne passe par ici, seulement deux lignes de texte et cinq mots. */
final class EcoutePont {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static EcoutePont ici;
    private final Activity host;
    private final WebView web;
    private final Handler main=new Handler(Looper.getMainLooper());
    private JavaScriptReplyProxy page;
    private String etat="arret",titre="",sous="";

    EcoutePont(Activity host,WebView web){this.host=host;this.web=web;}

    void install(){
        ici=this;
        if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        WebViewCompat.addWebMessageListener(web,"TurathEcoute",Collections.singleton(ORIGIN),(view,message,origin,mainFrame,reply)->{
            if(!mainFrame||!ORIGIN.equals(origin.toString()))return;
            String brut=message.getData();
            if(brut==null||brut.length()>2000)return;
            try{
                JSONObject o=new JSONObject(brut);
                String u=web.getUrl(),etat=o.optString("etat");
                if(u==null||!u.startsWith(ORIGIN+"/assets/www/index.html")||!EcouteRegles.etat(etat,Uri.parse(u).getFragment()))return;
                page=reply;
                annoncer(etat,EcouteRegles.texte(o.optString("titre"),"TURÂTH"),EcouteRegles.texte(o.optString("sous"),""));
            }catch(JSONException|RuntimeException ignored){}
        });
    }

    private void annoncer(String etat,String titre,String sous){
        this.etat=etat;this.titre=titre;this.sous=sous;
        EcouteService s=EcouteService.ici();
        if("arret".equals(etat)){if(s!=null)s.finir();return;}
        if(s!=null){s.montrer("lecture".equals(etat),titre,sous);return;}
        if(!"lecture".equals(etat))return;
        // Le service naît dans l'appui même, application visible : Android le refuse autrement, et l'écoute continue alors tant que l'écran est allumé.
        try{host.startForegroundService(new Intent(host,EcouteService.class).setAction("lecture").putExtra("titre",titre).putExtra("sous",sous));}
        catch(IllegalStateException|SecurityException ignored){}
    }

    /** Le service met un instant à naître : la page a pu changer de verset, faire une pause ou se taire entre-temps. */
    static void suivre(EcouteService s){
        EcoutePont p=ici;
        if(p==null||"arret".equals(p.etat))s.finir();else s.montrer("lecture".equals(p.etat),p.titre,p.sous);
    }

    /** Une demande venue d'ailleurs que de la page. Vrai si la page est là pour l'entendre. */
    static boolean demander(String commande){
        EcoutePont p=ici;
        if(p==null||p.page==null||!EcouteRegles.commande(commande))return false;
        p.main.post(()->{if(ici==p)try{p.page.postMessage(commande);}catch(RuntimeException ignored){}});
        return true;
    }

    void close(){
        if(ici==this)ici=null;
        page=null;
        EcouteService s=EcouteService.ici();
        if(s!=null)s.finir();
    }
}
