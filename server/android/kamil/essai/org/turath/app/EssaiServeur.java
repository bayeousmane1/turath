package org.turath.app;

import android.content.res.AssetManager;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Lance KamilServer hors d'Android. Les demandes sortent sur une ligne, les réponses arrivent sur l'entrée. */
public final class EssaiServeur {
    public static void main(String[] a) throws Exception{
        KamilServer s=new KamilServer(new AssetManager(a[0]),(id,corps)->{synchronized(System.out){System.out.println(id+" "+corps.replace("\n"," "));System.out.flush();}});
        s.demarrer();
        System.out.println("PORT "+s.port()+" "+KamilServer.adresses());
        BufferedReader r=new BufferedReader(new InputStreamReader(System.in,StandardCharsets.UTF_8));
        for(String l;(l=r.readLine())!=null&&!l.equals("FIN");){int p=l.indexOf(' ');s.repondre(Integer.parseInt(l.substring(0,p)),l.substring(p+1));}
        s.arreter();
    }
}
