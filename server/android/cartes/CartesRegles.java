package org.turath.app;

/** Cartes à partager : ce qui est permis, sans rien d'Android, pour pouvoir l'essayer partout. */
final class CartesRegles {
    private CartesRegles(){}
    static final int MAX=10,POIDS=4*1024*1024;
    /** Les écrans d'où une carte peut partir : la lecture du Coran, d'un livre, d'une œuvre, d'une qaṣîda, le Patrimoine et les heures de prière. */
    static boolean ecran(String f){
        return f!=null&&!f.contains("..")&&!f.contains("//")&&f.matches("(quran|livres|oeuvres|patrimoine|qasaid|prieres)(/[A-Za-z0-9:_/-]{1,80})?");
    }
    static boolean rang(int n){return n>=1&&n<=MAX;}
    static String nom(int n){return "turath-carte-"+n+".jpg";}
    /** Le rang d'une carte d'après le nom de son fichier, ou 0 si ce n'en est pas une. */
    static int rangDe(String nom){
        if(nom==null||!nom.matches("turath-carte-(10|[1-9])\\.jpg"))return 0;
        return Integer.parseInt(nom.substring(13,nom.length()-4));
    }
    /** Une image JPEG entière et de poids raisonnable : elle commence et finit par ses marques. */
    static boolean jpeg(byte[] b){
        return b!=null&&b.length>=128&&b.length<=POIDS&&(b[0]&255)==0xFF&&(b[1]&255)==0xD8&&(b[2]&255)==0xFF
            &&(b[b.length-2]&255)==0xFF&&(b[b.length-1]&255)==0xD9;
    }
    /** La légende qui accompagne l'image : une ligne courte, sans signe de commande. */
    static String legende(String t){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.length()>300?s.substring(0,300):s;
    }
}
