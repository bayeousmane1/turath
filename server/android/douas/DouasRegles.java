package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

/** Carnet de douas : ce qui est permis et le calcul des rappels, sans rien d'Android, pour pouvoir l'essayer partout. */
final class DouasRegles {
    private DouasRegles(){}
    /** Les écrans du carnet, seuls à pouvoir régler ses rappels, protéger l'écran ou confier une intention. */
    static boolean ecran(String f){return f!=null&&f.matches("douas(/(exaucees|rangees|reglages))?");}
    /** Où mène un rappel touché : les intentions du jour, ou un moment. */
    static boolean vers(String v){return v!=null&&v.matches("jour|moment/[a-z0-9]{2,12}");}
    static boolean repere(String s){return s!=null&&s.matches("[a-z0-9]{2,16}");}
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
    /**
     * Le prochain rappel d'un moment après « maintenant », ou 0 s'il n'y en a pas.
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
    /** L'instant d'une date notée, à l'heure choisie, s'il est encore à venir ; sinon 0. Même règle que instant() de coeur.js. */
    static long leJour(String date,String heure,long maintenant,TimeZone zone){
        if(!date(date)||!heure(heure))return 0;
        Calendar c=Calendar.getInstance(zone);c.clear();
        c.set(Integer.parseInt(date.substring(0,4)),Integer.parseInt(date.substring(5,7))-1,Integer.parseInt(date.substring(8)),Integer.parseInt(heure.substring(0,2)),Integer.parseInt(heure.substring(3)),0);
        long t=c.getTimeInMillis();
        return t>maintenant?t:0;
    }
}
