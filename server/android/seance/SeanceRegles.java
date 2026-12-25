package org.turath.app;

/** Séance : ce qui est permis, sans rien d'Android, pour pouvoir l'essayer partout. */
final class SeanceRegles {
    private SeanceRegles(){}
    /** Deux heures au plus pour un rendez-vous à heure dite, une journée pour un jour entier ; entre 2020 et 2100. */
    private static final long AN_2020=1577836800000L,AN_2100=4102444800000L,JOUR=86400000L;
    /** Les écrans de la Séance, seuls à pouvoir joindre le serveur de la Séance ou ouvrir l'agenda. */
    static boolean ecran(String f){return f!=null&&f.matches("seance(/(nouvelle|voir/[A-HJKMNP-Z2-9]{6}|[a-z0-9]{6,12}(/(modifier|qr))?))?");}
    /** L'écran du QR Code en grand : le seul où l'écran peut rester allumé. */
    static boolean grandQR(String f){return f!=null&&f.matches("seance/[a-z0-9]{6,12}/qr");}
    static boolean code(String c){return c!=null&&c.matches("[A-HJKMNP-Z2-9]{6}");}
    /** Les seules actions que la page peut demander au serveur. */
    static boolean action(String a){return a!=null&&a.matches("new|get|set|cur|close");}
    /** Un texte confié à l'agenda : une ligne, sans signe de commande, de longueur bornée. Vide s'il n'y a rien. */
    static String ligne(String t,int max){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.length()>max?s.substring(0,max):s;
    }
    /** La répétition : aucune, ou chaque semaine le même jour. Rien d'autre n'est transmis à l'agenda. */
    static boolean regle(String r){return r!=null&&r.matches("|FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)");}
    /** Un début et une fin plausibles. Un jour entier commence à minuit, temps universel, et dure exactement un jour. */
    static boolean instants(long debut,long fin,boolean entier){
        if(debut<AN_2020||fin>AN_2100||fin<=debut)return false;
        return entier?debut%JOUR==0&&fin-debut==JOUR:fin-debut<=JOUR;
    }
}
