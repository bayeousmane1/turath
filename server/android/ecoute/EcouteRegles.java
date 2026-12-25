package org.turath.app;

/** Écoute & Trajet écran éteint : ce qui est permis, sans rien d'Android, pour pouvoir l'essayer partout. */
final class EcouteRegles {
    private EcouteRegles(){}
    /** Après dix minutes de pause, l'avis se retire et l'appareil peut dormir. */
    static final long PAUSE=10*60*1000L;
    /** L'appareil est gardé éveillé un quart d'heure au plus après la dernière nouvelle de la page, qui en donne à chaque verset et, dans un son long, toutes les quatre minutes. */
    static final long EVEIL=15*60*1000L;
    /** Là où le micro écoute, et là où l'on travaille un son, la lecture se tait : les mêmes écrans que dans la page (ui.js, tait). */
    static boolean tait(String f){
        return f!=null&&(f.matches("(apprendre|studio|direct)(/.*)?")||f.matches("quran/(live|live-intelligent|voice)(/.*)?"));
    }
    /** Partout ailleurs dans l'application, elle accompagne. */
    static boolean ecran(String f){
        return f==null||f.isEmpty()||f.length()<=200&&!f.contains("..")&&!f.contains("//")&&f.matches("[a-z][a-z-]{0,30}(/[^\\s\"<>\\\\]*)?")&&!tait(f);
    }
    /** Ce que la page annonce. Un arrêt est toujours entendu ; une lecture, seulement depuis un écran qui l'accompagne. */
    static boolean etat(String e,String fragment){
        return "arret".equals(e)||("lecture".equals(e)||"pause".equals(e))&&ecran(fragment);
    }
    /** Ce que l'avis, l'écran de verrouillage, un casque ou une voiture peuvent demander à la page. */
    static boolean commande(String c){return c!=null&&c.matches("lire|pause|avant|apres|arret");}
    /** Un titre d'une ligne, court, sans signe de commande. */
    static String texte(String t,String sinon){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.isEmpty()?sinon:s.length()>120?s.substring(0,119).trim()+"…":s;
    }
}
