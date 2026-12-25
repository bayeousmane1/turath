package org.turath.app;

/** Écoute d'une qaṣîda écran éteint : ce qui est permis, sans rien d'Android, pour pouvoir l'essayer partout. */
final class QasaidRegles {
    private QasaidRegles(){}
    /** Après dix minutes de pause, l'avis se retire et l'appareil peut dormir. */
    static final long PAUSE=10*60*1000L;
    /** L'appareil est gardé éveillé un quart d'heure au plus après la dernière nouvelle de la page, qui en donne à chaque vers, et toutes les cinq minutes quand un même vers dure. */
    static final long EVEIL=15*60*1000L;
    /** Les écrans où une récitation peut continuer de s'entendre : les mêmes que dans la page (ui.js, ACCOMPAGNE). */
    static boolean ecran(String f){
        return f==null||f.isEmpty()||f.length()<=160&&!f.contains("..")&&!f.contains("//")
            &&f.matches("(qasaid|patrimoine|livres|oeuvres|home|carnet|trouver|parametres)(/[^\\s\"<>\\\\]*)?");
    }
    /** Ce que la page annonce. Un arrêt est toujours entendu ; une lecture, seulement depuis un écran qui l'accompagne. */
    static boolean etat(String e,String fragment){
        return "arret".equals(e)||("lecture".equals(e)||"pause".equals(e))&&ecran(fragment);
    }
    /** Ce que l'avis, l'écran de verrouillage ou un casque peuvent demander à la page. */
    static boolean commande(String c){return c!=null&&c.matches("lire|pause|avant|apres|arret");}
    /** Un titre d'une ligne, court, sans signe de commande. */
    static String texte(String t,String sinon){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.isEmpty()?sinon:s.length()>120?s.substring(0,119).trim()+"…":s;
    }
}
