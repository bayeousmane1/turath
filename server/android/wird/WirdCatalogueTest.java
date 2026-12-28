package org.turath.app;

import static org.junit.Assert.*;

import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** Le catalogue des wirds : la copie du site, la liste du serveur, et les seuls carnets changés. Le site et le serveur sont joués ici. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class WirdCatalogueTest {
    private static final String CLE="cle-publique-d-essai";
    /** Ce que le site et le serveur ont vu passer : « site », « list », « get a,b ». */
    private final List<String> vu=Collections.synchronizedList(new ArrayList<>());
    private HttpServer joue;
    private ExecutorService fils;
    private String base,site,liste;
    private int codeSite=200,codeServeur=200;
    private boolean refuse;

    @Before public void ouvrir() throws Exception{
        joue=HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(),0),0);
        fils=Executors.newCachedThreadPool();
        joue.setExecutor(fils);
        base="http://127.0.0.1:"+joue.getAddress().getPort();
        joue.createContext("/turath/wirds/catalogue.json",e->{
            // Le site ne reçoit ni clé ni demande.
            vu.add("site"+("GET".equals(e.getRequestMethod())?"":" "+e.getRequestMethod())+(e.getRequestHeaders().containsKey("apikey")?" avec clé":""));
            if(codeSite==301)e.getResponseHeaders().add("Location",base+"/ailleurs");
            rendre(e,codeSite,site);
        });
        joue.createContext("/ailleurs",e->{vu.add("ailleurs");rendre(e,200,site);});
        joue.createContext("/rpc",e->{
            ByteArrayOutputStream b=new ByteArrayOutputStream();
            try(InputStream in=e.getRequestBody()){byte[] t=new byte[4096];for(int n;(n=in.read(t))>0;)b.write(t,0,n);}
            String rep;
            try{
                assertEquals("POST",e.getRequestMethod());
                assertEquals(CLE,e.getRequestHeaders().getFirst("apikey"));
                JSONObject q=new JSONObject(b.toString("UTF-8"));
                if("list".equals(q.getString("p_action"))){vu.add("list");rep=liste;}
                else{
                    JSONArray ids=q.getJSONObject("p_data").getJSONArray("ids"),r=new JSONArray();
                    assertTrue(ids.length()+" wirds dans une demande",ids.length()<=40);
                    List<String> l=new ArrayList<>();
                    for(int i=0;i<ids.length();i++){l.add(ids.getString(i));r.put(carnet(ids.getString(i),"serveur"));}
                    vu.add(l.size()>5?"get "+l.size():"get "+String.join(",",l));
                    rep=refuse?"{\"e\":\"busy\"}":r.toString();
                }
            }catch(Throwable x){vu.add("faute : "+x);rep="{}";}
            rendre(e,codeServeur,rep);
        });
        joue.start();
        site=new JSONObject().put("pris","2026-06-10T00:00:00Z").put("list",new JSONArray().put(fiche("a",1)).put(fiche("b",2)).put(fiche("c",1)))
            .put("packs",new JSONArray().put(carnet("a","site")).put(carnet("b","site")).put(carnet("c","site"))).toString();
        liste=new JSONArray().put(fiche("a",1)).put(fiche("b",12)).put(fiche("d",14)).toString();
    }
    @After public void fermer(){joue.stop(0);fils.shutdownNow();}

    private static void rendre(com.sun.net.httpserver.HttpExchange e,int code,String corps) throws java.io.IOException{
        byte[] o=corps.getBytes(StandardCharsets.UTF_8);
        e.sendResponseHeaders(code,o.length==0?-1:o.length);
        try(java.io.OutputStream s=e.getResponseBody()){s.write(o);}
    }
    private static JSONObject fiche(String id,int jour) throws org.json.JSONException{
        return new JSONObject().put("id",id).put("voie","Voie « ʿÂlâ »").put("title","Essai "+id).put("changed",String.format("2026-06-%02dT10:00:00.5+00:00",jour));
    }
    private static JSONObject carnet(String id,String source) throws org.json.JSONException{
        return new JSONObject().put("id",id).put("pack",new JSONObject().put("schema","turath-wird-1").put("entries",new JSONArray().put(source)));
    }
    private JSONObject recevoir() throws Exception{
        vu.clear();
        String r=WirdCatalogue.recevoir(base+"/turath/wirds/catalogue.json",base+"/rpc",CLE);
        // Le site et le serveur sont lus ensemble : l'ordre des deux premiers ne compte pas.
        if(vu.size()>1&&vu.get(1).startsWith("site"))Collections.swap(vu,0,1);
        return r==null?null:new JSONObject(r);
    }
    private static String carnets(JSONObject x) throws Exception{
        List<String> l=new ArrayList<>();
        JSONArray p=x.getJSONArray("packs");
        for(int i=0;i<p.length();i++)l.add(p.getJSONObject(i).getString("id"));
        return String.join(",",l);
    }

    @Test public void seulCeQuiAChangeVientDuServeur() throws Exception{
        JSONObject x=recevoir();
        assertEquals("[site, list, get b,d]",vu.toString());
        assertEquals("b,d",carnets(x));
        assertEquals(3,x.getJSONArray("list").length());
        assertEquals("2026-06-10T00:00:00Z",x.getJSONObject("copie").getString("pris"));
        assertEquals("Voie « ʿÂlâ »",x.getJSONObject("copie").getJSONArray("list").getJSONObject(0).getString("voie"));
    }
    @Test public void rienNAChange() throws Exception{
        liste=new JSONObject(site).getJSONArray("list").toString();
        JSONObject x=recevoir();
        assertEquals("[site, list]",vu.toString());
        assertEquals("",carnets(x));
    }
    @Test public void leSiteNAPasEncoreLaCopie() throws Exception{
        codeSite=404;
        JSONArray l=new JSONArray();
        for(int i=0;i<45;i++)l.put(fiche("w"+i,1));
        liste=l.toString();
        JSONObject x=recevoir();
        assertEquals("[site, list, get 40, get w40,w41,w42,w43,w44]",vu.toString());
        assertTrue(x.isNull("copie"));
        assertEquals(45,x.getJSONArray("packs").length());
    }
    @Test public void uneAutreAdresseNEstPasSuivie() throws Exception{
        codeSite=301;
        assertTrue(recevoir().isNull("copie"));
        assertEquals("[site, list, get a,b,d]",vu.toString());
    }
    @Test public void uneCopieIllisibleNeComptePas() throws Exception{
        for(String mauvaise:new String[]{"<!doctype html><title>Page introuvable</title>","{\"pris\":\"2026-06-10T00:00:00Z\"}","[]",site.substring(0,site.length()/2)}){
            site=mauvaise;
            assertTrue(mauvaise,recevoir().isNull("copie"));
            assertEquals("[site, list, get a,b,d]",vu.toString());
        }
    }
    @Test public void leServeurRefuseLesCarnets() throws Exception{
        refuse=true;
        JSONObject x=recevoir();
        assertEquals(3,x.getJSONArray("list").length());
        assertEquals("",carnets(x));
        assertEquals(3,x.getJSONObject("copie").getJSONArray("packs").length());
    }
    @Test public void leServeurNeRepondPas() throws Exception{
        codeServeur=503;
        JSONObject x=recevoir();
        assertTrue(x.isNull("list"));
        assertEquals("[site, list]",vu.toString());
        assertEquals(3,x.getJSONObject("copie").getJSONArray("list").length());
        codeServeur=200;liste="{\"e\":\"busy\"}";
        assertTrue(recevoir().isNull("list"));
    }
    @Test public void rienNeRepond() throws Exception{
        codeSite=404;codeServeur=500;
        assertNull(recevoir());
    }
}
