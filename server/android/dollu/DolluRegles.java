package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

/** Dollu : ce qui est permis et le calcul des rappels, sans rien d'Android, pour pouvoir l'essayer partout. */
final class DolluRegles {
    private DolluRegles(){}
    /** Les écrans du Dollu, seuls à pouvoir joindre le serveur du Dollu ou régler ses rappels. */
    static boolean ecran(String f){return f!=null&&f.matches("dollu(/(partages(/[a-z0-9]{6,24})?|lire/[a-z0-9]{6,24}(/[0-9]{1,3})?|salle/[A-HJKMNP-Z2-9]{6}))?");}
    static boolean repere(String s){return s!=null&&s.matches("[a-z0-9]{6,24}");}
    static boolean heure(String h){return h!=null&&h.matches("([01][0-9]|2[0-3]):[0-5][0-9]");}
    /** Les seules actions que la page peut demander au serveur. */
    static boolean action(String a){return a!=null&&a.matches("new|get|page|put|turn|take|step|drop|rule|close");}
    /** Un titre montré dans une notification : une ligne, sans signe de commande. */
    static String titre(String t){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.isEmpty()?"Dollu":s.length()>60?s.substring(0,60):s;
    }
    /**
     * Le prochain rappel après « maintenant », ou 0 s'il n'y en a pas.
     * jours : 0 dimanche … 6 samedi ; heures : « HH:MM », à l'heure du fuseau donné. Même règle que prochain() de coeur.js.
     */
    static long prochain(int[] jours,String[] heures,long maintenant,TimeZone zone){
        if(jours==null||heures==null||jours.length==0||heures.length==0)return 0;
        long mieux=0;
        for(int k=0;k<8;k++){
            Calendar c=Calendar.getInstance(zone);
            c.setTimeInMillis(maintenant);c.add(Calendar.DAY_OF_MONTH,k);
            int j=c.get(Calendar.DAY_OF_WEEK)-1;
            boolean prevu=false;for(int x:jours)if(x==j)prevu=true;
            if(!prevu)continue;
            for(String h:heures){
                if(!heure(h))continue;
                c.set(Calendar.HOUR_OF_DAY,Integer.parseInt(h.substring(0,2)));c.set(Calendar.MINUTE,Integer.parseInt(h.substring(3)));
                c.set(Calendar.SECOND,0);c.set(Calendar.MILLISECOND,0);
                long t=c.getTimeInMillis();
                if(t>maintenant&&(mieux==0||t<mieux))mieux=t;
            }
            if(mieux!=0)return mieux;
        }
        return 0;
    }
}
