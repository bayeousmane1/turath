package org.turath.app;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** Studio de répétition : ce qui est permis, sans rien d'Android, pour pouvoir l'essayer partout. */
final class StudioRegles {
    private StudioRegles(){}
    /** Les écrans du Studio, seuls à pouvoir demander le micro ou préparer un envoi. */
    static boolean ecran(String f){return f!=null&&f.matches("studio(/(recu|nouveau|[a-z0-9]{6,24}(/(repeter|couper|retours))?))?");}
    /** La page de l'application et elle seule, qu'Android écrive son origine avec ou sans barre finale. */
    static boolean memeOrigine(String vue,String attendue){return vue!=null&&(vue.equals(attendue)||vue.equals(attendue+"/"));}
    /** Un nom de fichier que le Studio écrit lui-même : rien d'autre ne sort. */
    static boolean bonNom(String n){return n!=null&&n.matches("[a-z0-9][a-z0-9-]{0,59}\\.(wav|zip)");}
    static String typeDe(String n){return n.endsWith(".zip")?"application/zip":"audio/wav";}
    static boolean son(String type){return type!=null&&(type.startsWith("audio/")||type.equals("application/ogg"));}
    private static final List<String> TEXTES=Arrays.asList("text/plain","text/markdown","text/html","text/vtt","application/x-subrip","application/epub+zip",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.oasis.opendocument.text");
    /** Ce qui entre par « Partager » : un « son », un « texte », ou rien (""). Bien des applications ne connaissent pas le type d'un fichier : son nom le dit alors. */
    static String sorte(String type,String nom){
        String t=type==null?"":type.toLowerCase(Locale.ROOT).replaceAll(";.*","").trim(),n=nom==null?"":nom.toLowerCase(Locale.ROOT);
        if(son(t))return "son";
        if(TEXTES.contains(t))return "texte";
        if(!t.isEmpty()&&!t.equals("application/octet-stream")&&!t.endsWith("/*"))return "";
        return n.matches(".+\\.(mp3|m4a|m4b|aac|ogg|oga|opus|wav|flac|amr|3gpp?|wma)")?"son":n.matches(".+\\.(txt|md|srt|vtt|docx|odt|epub|html?)")?"texte":"";
    }
    /** Le nom affiché d'un vocal reçu : sans chemin ni caractère de commande, et court. */
    static String nomSur(String n){
        if(n==null)return "vocal";
        String s=n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]"," ").trim();
        return s.isEmpty()?"vocal":s.length()>90?s.substring(s.length()-90):s;
    }
}
