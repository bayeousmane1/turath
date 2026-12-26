package org.turath.app;

import android.content.res.AssetManager;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Petit serveur HTTP pour les téléphones du même Wi-Fi. Il ne connaît que la page des participants,
 * les textes du Coran, leur police, et /api, dont la réponse vient de la page de l'organisateur.
 */
final class KamilServer {
    interface Relais{void demander(int id,String corps);}
    private static final int[] PORTS={8080,8088,8181,0};
    private static final int ENTETE=8192,CORPS=8192,ATTENTE=9000;
    private final AssetManager fichiers;
    private final Relais relais;
    private final Map<Integer,CompletableFuture<String>> attente=new ConcurrentHashMap<>();
    private final AtomicInteger numero=new AtomicInteger();
    private final ThreadPoolExecutor fils=new ThreadPoolExecutor(2,64,30,TimeUnit.SECONDS,new SynchronousQueue<>());
    private ServerSocket ecoute;

    KamilServer(AssetManager fichiers,Relais relais){this.fichiers=fichiers;this.relais=relais;}

    void demarrer() throws IOException{
        IOException echec=null;
        for(int port:PORTS){
            ServerSocket s=new ServerSocket();
            try{s.setReuseAddress(true);s.bind(new InetSocketAddress(port),50);ecoute=s;break;}
            catch(IOException e){echec=e;s.close();}
        }
        if(ecoute==null)throw echec;
        Thread t=new Thread(this::accueillir,"kamil-serveur");t.setDaemon(true);t.start();
    }
    int port(){return ecoute==null?0:ecoute.getLocalPort();}
    void arreter(){
        try{if(ecoute!=null)ecoute.close();}catch(IOException ignored){}
        fils.shutdownNow();
        for(CompletableFuture<String> f:attente.values())f.cancel(true);
    }
    void repondre(int id,String corps){CompletableFuture<String> f=attente.remove(id);if(f!=null)f.complete(corps);}

    /** Adresses par lesquelles un voisin peut joindre cet appareil : Wi-Fi ou partage, jamais le réseau mobile. */
    static List<String> adresses(){
        List<String> o=new ArrayList<>();
        try{
            for(NetworkInterface n:Collections.list(NetworkInterface.getNetworkInterfaces())){
                if(!n.isUp()||n.isLoopback()||n.isPointToPoint()||n.getName().matches("(rmnet|ccmni|pdp|tun|ppp|dummy|v4-|clat|ccemni|qmi|usb_rmnet).*"))continue;
                for(InetAddress a:Collections.list(n.getInetAddresses()))if(a instanceof Inet4Address&&a.isSiteLocalAddress())o.add(a.getHostAddress());
            }
        }catch(SocketException|NullPointerException ignored){}
        return o;
    }

    private void accueillir(){
        while(!ecoute.isClosed()){
            Socket s;
            try{s=ecoute.accept();}catch(IOException e){return;}
            try{fils.execute(()->servir(s));}catch(RejectedExecutionException e){clore(s);}
        }
    }
    private static void clore(Socket s){try{s.close();}catch(IOException ignored){}}

    private void servir(Socket s){
        try{
            s.setSoTimeout(10000);s.setTcpNoDelay(true);
            InetAddress qui=s.getInetAddress();
            if(!qui.isSiteLocalAddress()&&!qui.isLoopbackAddress())return;
            InputStream in=new BufferedInputStream(s.getInputStream(),8192);
            OutputStream out=new BufferedOutputStream(s.getOutputStream(),16384);
            String tete=entete(in);
            if(tete==null)return;
            String[] lignes=tete.split("\r\n"),demande=lignes[0].split(" ");
            Map<String,String> h=new HashMap<>();
            for(int i=1;i<lignes.length;i++){int p=lignes[i].indexOf(':');if(p>0)h.put(lignes[i].substring(0,p).trim().toLowerCase(Locale.ROOT),lignes[i].substring(p+1).trim());}
            if(demande.length!=3||!hote(h.get("host"))){envoyer(out,400,"text/plain",null,"no-store",false);return;}
            String chemin=demande[1].split("[?#]",2)[0];
            boolean seule=demande[0].equals("HEAD");
            if(demande[0].equals("POST")&&chemin.equals("/api"))api(in,out,h);
            else if(demande[0].equals("GET")||seule)fichier(out,chemin,seule);
            else envoyer(out,405,"text/plain",null,"no-store",false);
        }catch(IOException|RuntimeException ignored){}
        finally{clore(s);}
    }
    /** Une adresse IP suivie d'un port : une page d'un autre site ne peut pas se faire passer pour celle-ci. */
    private static boolean hote(String h){return h!=null&&h.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}(:[0-9]{1,5})?");}
    private static String entete(InputStream in) throws IOException{
        ByteArrayOutputStream b=new ByteArrayOutputStream();
        int fin=0;
        for(int c;fin<4&&(c=in.read())>=0;){
            b.write(c);
            fin=c==(fin%2==0?'\r':'\n')?fin+1:c=='\r'?1:0;
            if(b.size()>ENTETE)return null;
        }
        return fin==4?b.toString("ISO-8859-1").trim():null;
    }
    private void api(InputStream in,OutputStream out,Map<String,String> h) throws IOException{
        String type=h.get("content-type"),origine=h.get("origin");
        int n;
        try{n=Integer.parseInt(h.getOrDefault("content-length","-1"));}catch(NumberFormatException e){n=-1;}
        if(n<2||n>CORPS||type==null||!type.startsWith("application/json")||origine!=null&&!origine.equals("http://"+h.get("host"))){envoyer(out,400,"text/plain",null,"no-store",false);return;}
        byte[] b=new byte[n];
        for(int lu=0;lu<n;){int k=in.read(b,lu,n-lu);if(k<0)return;lu+=k;}
        int id=numero.incrementAndGet();
        CompletableFuture<String> f=new CompletableFuture<>();
        attente.put(id,f);
        try{
            relais.demander(id,new String(b,StandardCharsets.UTF_8));
            envoyer(out,200,"application/json; charset=utf-8",f.get(ATTENTE,TimeUnit.MILLISECONDS).getBytes(StandardCharsets.UTF_8),"no-store",false);
        }catch(IOException e){throw e;}
        catch(Exception e){envoyer(out,503,"text/plain",null,"no-store",false);}
        finally{attente.remove(id);}
    }
    private void fichier(OutputStream out,String chemin,boolean tete) throws IOException{
        String nom=chemin.equals("/")?"index.html":chemin.substring(1),type;
        if(nom.equals("index.html"))type="text/html; charset=utf-8";
        else if(nom.equals("coran.woff2"))type="font/woff2";
        else if(nom.equals("LICENCES.txt")||nom.matches("t/[hw][0-6][0-9]\\.txt"))type="text/plain; charset=utf-8";
        else{envoyer(out,404,"text/plain",null,"no-store",tete);return;}
        ByteArrayOutputStream b=new ByteArrayOutputStream();
        try(InputStream f=fichiers.open("www/kamil/site/"+nom)){byte[] buf=new byte[16384];for(int n;(n=f.read(buf))>0;)b.write(buf,0,n);}
        catch(IOException e){envoyer(out,404,"text/plain",null,"no-store",tete);return;}
        envoyer(out,200,type,b.toByteArray(),nom.equals("index.html")?"no-cache":"public, max-age=604800",tete);
    }
    private static void envoyer(OutputStream out,int code,String type,byte[] corps,String cache,boolean tete) throws IOException{
        String mot=code==200?"OK":code==404?"Not Found":code==405?"Method Not Allowed":code==503?"Service Unavailable":"Bad Request";
        byte[] b=corps==null?mot.getBytes(StandardCharsets.UTF_8):corps;
        out.write(("HTTP/1.1 "+code+" "+mot+"\r\nContent-Type: "+type+"\r\nContent-Length: "+b.length+"\r\nCache-Control: "+cache
            +"\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        if(!tete)out.write(b);
        out.flush();
    }
}
