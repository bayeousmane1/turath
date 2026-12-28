package org.turath.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.FutureTask;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Le catalogue des wirds, après un appui du lecteur. Le site en sert une copie entière ; le serveur dit ce qui est publié maintenant et ne donne
 *  que ce qui a changé depuis cette copie. L'un des deux suffit : la page décide de ce qu'elle garde (WirdEngine.recevoir). Rien n'est dit du lecteur. */
final class WirdCatalogue {
    private static final int PAR_DEMANDE=40,PLAFOND=40*1024*1024;

    private WirdCatalogue(){}

    /** Ce que la page attend : {list, packs, copie}, ou null si ni le site ni le serveur n'a répondu. */
    static String recevoir(String site,String serveur,String cle){
        // Les deux ensemble : sur un réseau lent, l'un n'attend pas l'autre.
        FutureTask<JSONObject> lecture=new FutureTask<>(()->copie(appel(site,null,null,30000)));
        new Thread(lecture).start();
        JSONArray liste=null,carnets=new JSONArray();
        JSONObject copie=null;
        try{liste=new JSONArray(appel(serveur,cle,"{\"p_action\":\"list\"}",15000));}catch(Exception e){liste=null;}
        try{copie=lecture.get();}catch(Exception e){copie=null;}
        if(liste==null&&copie==null)return null;
        try{
            JSONArray ids=changes(liste,copie);
            for(int i=0;i<ids.length();i+=PAR_DEMANDE){
                JSONArray lot=new JSONArray();
                for(int j=i;j<Math.min(ids.length(),i+PAR_DEMANDE);j++)lot.put(ids.get(j));
                JSONArray recus=new JSONArray(appel(serveur,cle,new JSONObject().put("p_action","get").put("p_data",new JSONObject().put("ids",lot)).toString(),30000));
                for(int j=0;j<recus.length();j++)carnets.put(recus.get(j));
            }
        }catch(Exception e){/* Ce qui manque se redemandera : la page garde ce qu'elle a. */}
        try{return new JSONObject().put("list",liste==null?JSONObject.NULL:liste).put("packs",carnets).put("copie",copie==null?JSONObject.NULL:copie).toString();}
        catch(JSONException e){return null;}
    }

    private static JSONObject copie(String texte) throws JSONException{
        JSONObject x=new JSONObject(texte);
        x.getJSONArray("list");x.getJSONArray("packs");
        return x;
    }

    /** Les wirds publiés que la copie n'a pas, ou n'a plus à jour. */
    private static JSONArray changes(JSONArray liste,JSONObject copie) throws JSONException{
        Map<String,String> la=new HashMap<>();
        JSONArray l=copie==null?new JSONArray():copie.getJSONArray("list"),ids=new JSONArray();
        for(int i=0;i<l.length();i++){JSONObject m=l.getJSONObject(i);la.put(m.getString("id"),m.optString("changed"));}
        for(int i=0;liste!=null&&i<liste.length();i++){
            JSONObject m=liste.getJSONObject(i);
            String quand=m.optString("changed");
            if(quand.isEmpty()||!quand.equals(la.get(m.getString("id"))))ids.put(m.getString("id"));
        }
        return ids;
    }

    /** Le site se lit simplement ; le serveur reçoit une demande et sa clé publique. */
    private static String appel(String adresse,String cle,String corps,int attente) throws IOException{
        HttpURLConnection c=(HttpURLConnection)new URL(adresse).openConnection();
        try{
            c.setConnectTimeout(15000);c.setReadTimeout(attente);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept","application/json");
            if(corps!=null){
                c.setRequestMethod("POST");c.setDoOutput(true);
                c.setRequestProperty("apikey",cle);c.setRequestProperty("Content-Type","application/json");
                try(OutputStream o=c.getOutputStream()){o.write(corps.getBytes(StandardCharsets.UTF_8));}
            }
            if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
            ByteArrayOutputStream b=new ByteArrayOutputStream();
            byte[] tampon=new byte[16384];
            try(InputStream in=c.getInputStream()){for(int n;(n=in.read(tampon))>0;){b.write(tampon,0,n);if(b.size()>PLAFOND)throw new IOException("too large");}}
            return b.toString("UTF-8");
        }finally{c.disconnect();}
    }
}
