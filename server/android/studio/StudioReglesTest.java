package org.turath.app;

public class StudioReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    public static void main(String[] args){
        String page="https://appassets.androidplatform.net";
        ok(StudioRegles.memeOrigine(page+"/",page)&&StudioRegles.memeOrigine(page,page),"l'origine de la page, avec ou sans barre finale");
        for(String o:new String[]{null,"","http://appassets.androidplatform.net/",page+".exemple.test/",page+":8443/",page+"//",page+"/x","https://exemple.test/"})ok(!StudioRegles.memeOrigine(o,page),"origine refusée : "+o);
        for(String f:new String[]{"studio","studio/nouveau","studio/recu","studio/abc123","studio/k9x2ab77cd/couper","studio/k9x2ab77cd/retours","studio/k9x2ab77cd/repeter"})ok(StudioRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","studios","studio/","studio/ab","studio/ABCDEF","studio/abc123/autre","studio/abc123/couper/x","quran/studio/abc123","studio/../home"})ok(!StudioRegles.ecran(f),"refus "+f);
        for(String n:new String[]{"essai-le-jardin-3.wav","repetition-le-jardin.zip","a.wav"})ok(StudioRegles.bonNom(n),n);
        for(String n:new String[]{null,"","essai.mp3","../essai.wav","essai .wav","Essai.wav","-a.wav","a.wav.exe","a/b.wav",".wav","a".repeat(61)+".wav"})ok(!StudioRegles.bonNom(n),"refus "+n);
        ok("application/zip".equals(StudioRegles.typeDe("x.zip"))&&"audio/wav".equals(StudioRegles.typeDe("x.wav")),"type");
        for(String t:new String[]{"audio/ogg","audio/ogg; codecs=opus","audio/mp4","audio/mpeg","application/ogg"})ok(StudioRegles.son(t),t);
        for(String t:new String[]{null,"","video/mp4","image/png","application/pdf","text/html","application/octet-stream"})ok(!StudioRegles.son(t),"refus "+t);
        ok("vocal".equals(StudioRegles.nomSur(null))&&"vocal".equals(StudioRegles.nomSur(" / ")),"nom vide");
        ok("PTT-2026 WA0007.opus".equals(StudioRegles.nomSur("PTT-2026/WA0007.opus")),"chemin");
        ok(StudioRegles.nomSur("a\u0000b\nc").equals("a b c"),"commande");
        ok(StudioRegles.nomSur("x".repeat(300)+".opus").length()==90&&StudioRegles.nomSur("x".repeat(300)+".opus").endsWith(".opus"),"long");
        System.out.println("StudioReglesTest: OK");
    }
}
