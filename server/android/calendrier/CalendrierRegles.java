package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

/** Calendrier spirituel : ce qui est permis et l'instant d'un rappel, sans rien d'Android, pour pouvoir l'essayer partout. */
final class CalendrierRegles {
    private CalendrierRegles(){}
    /** Les écrans du calendrier, seuls à pouvoir faire poser à Android la question des notifications. */
    static boolean ecran(String f){return f!=null&&f.matches("calendrier(/rappels)?");}
    /** Où mène un rappel touché : la fiche d'un temps fort, ou le calendrier lui-même (vide) quand l'avis en réunit plusieurs. */
    static boolean vers(String v){return v!=null&&v.matches("(evenement/[a-z0-9-]{2,24})?");}
    static boolean repere(String s){return s!=null&&s.matches("c[0-9a-z]{2}");}
    static boolean heure(String h){return h!=null&&h.matches("([01][0-9]|2[0-3]):[0-5][0-9]");}
    /** Une date du calendrier, écrite AAAA-MM-JJ : le 30 février n'en est pas une. */
    static boolean date(String d){
        if(d==null||!d.matches("2[01][0-9]{2}-[0-9]{2}-[0-9]{2}"))return false;
        int a=Integer.parseInt(d.substring(0,4)),m=Integer.parseInt(d.substring(5,7)),j=Integer.parseInt(d.substring(8));
        if(m<1||m>12||j<1)return false;
        Calendar c=Calendar.getInstance(TimeZone.getTimeZone("UTC"));c.clear();c.set(a,m-1,1);
        return j<=c.getActualMaximum(Calendar.DAY_OF_MONTH);
    }
    /** Une ligne montrée dans une notification : courte, sans retour à la ligne ni signe de commande. */
    static String ligne(String t,String defaut,int max){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.isEmpty()?defaut:s.length()>max?s.substring(0,max):s;
    }
    private static Calendar jour(String date,TimeZone zone){
        Calendar c=Calendar.getInstance(zone);c.clear();
        c.set(Integer.parseInt(date.substring(0,4)),Integer.parseInt(date.substring(5,7))-1,Integer.parseInt(date.substring(8)),0,0,0);
        return c;
    }
    /** L'instant d'un rappel : ce jour-là, à cette heure, à l'horloge du téléphone ; 0 si la date ou l'heure est fausse. Même règle que instant() de coeur.js. */
    static long instant(String date,String heure,TimeZone zone){
        if(!date(date)||!heure(heure))return 0;
        Calendar c=jour(date,zone);
        c.set(Calendar.HOUR_OF_DAY,Integer.parseInt(heure.substring(0,2)));c.set(Calendar.MINUTE,Integer.parseInt(heure.substring(3)));
        return c.getTimeInMillis();
    }
    /** Minuit qui suit le jour d'un rappel. Passé cet instant, « dans deux jours » ne serait plus vrai : un avis aussi en retard n'est pas montré. */
    static long finDuJour(String date,TimeZone zone){
        if(!date(date))return 0;
        Calendar c=jour(date,zone);c.add(Calendar.DAY_OF_MONTH,1);
        return c.getTimeInMillis();
    }
    /** Un rappel est dû s'il a sonné depuis la dernière fois et que son jour n'est pas fini. */
    static boolean du(String date,String heure,long depuis,long maintenant,TimeZone zone){
        long t=instant(date,heure,zone);
        return t!=0&&t>depuis&&t<=maintenant&&maintenant<finDuJour(date,zone);
    }
}
