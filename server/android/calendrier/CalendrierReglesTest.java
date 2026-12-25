package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

public class CalendrierReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    static final TimeZone P=TimeZone.getTimeZone("Europe/Paris"),Z=TimeZone.getTimeZone("Africa/Dakar"),N=TimeZone.getTimeZone("America/New_York");
    static long le(TimeZone z,int a,int m,int j,int h,int min){Calendar c=Calendar.getInstance(z);c.clear();c.set(a,m-1,j,h,min,0);return c.getTimeInMillis();}
    public static void main(String[] args){
        for(String f:new String[]{"calendrier","calendrier/rappels"})ok(CalendrierRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","calendriers","calendrier/","calendrier/evenement/magal","calendrier/autre","calendrier/../home","douas","calendrier/rappels/x"})ok(!CalendrierRegles.ecran(f),"refus "+f);
        for(String v:new String[]{"","evenement/magal","evenement/kazu-rajab","evenement/gamou-tivaouane","evenement/pab12cd34"})ok(CalendrierRegles.vers(v),v);
        for(String v:new String[]{null,"evenement","evenement/","evenement/Magal","evenement/a","evenement/magal/x","rappels","evenement/../home","evenement/a b","jour","evenement/"+"a".repeat(25)})ok(!CalendrierRegles.vers(v),"refus "+v);
        ok(CalendrierRegles.repere("c00")&&CalendrierRegles.repere("c1n")&&!CalendrierRegles.repere("c0")&&!CalendrierRegles.repere("d00")&&!CalendrierRegles.repere("c000")&&!CalendrierRegles.repere("C00")&&!CalendrierRegles.repere(null),"reperes");
        ok(CalendrierRegles.heure("09:00")&&CalendrierRegles.heure("23:59")&&!CalendrierRegles.heure("24:00")&&!CalendrierRegles.heure("9:00")&&!CalendrierRegles.heure(null),"heures");
        for(String d:new String[]{"2027-01-03","2028-02-29","2026-12-31"})ok(CalendrierRegles.date(d),d);
        for(String d:new String[]{null,"","2027-02-29","2026-13-01","2026-00-10","2027-1-3","1999-01-01","2026-12-32","2026-12-00","27-01-03"})ok(!CalendrierRegles.date(d),"refus "+d);
        ok("TURÂTH".equals(CalendrierRegles.ligne(null,"TURÂTH",60))&&"TURÂTH".equals(CalendrierRegles.ligne(" \n ","TURÂTH",60))&&"a b".equals(CalendrierRegles.ligne("a\u0000\nb","x",60))
            &&"Kazu Rajab dans 2 jours".equals(CalendrierRegles.ligne("Kazu Rajab\u202e dans 2 jours","x",60))&&CalendrierRegles.ligne("x".repeat(200),"d",90).length()==90,"lignes");
        // L'instant d'un rappel : à l'horloge du téléphone, où qu'il soit. Les mêmes cas que calendrier.test.cjs.
        ok(CalendrierRegles.instant("2027-01-03","09:00",P)==le(P,2027,1,3,9,0),"Paris, deux jours avant le Kazu Rajab");
        ok(CalendrierRegles.instant("2027-01-03","09:00",Z)==le(Z,2027,1,3,9,0)&&CalendrierRegles.instant("2027-01-03","09:00",Z)-CalendrierRegles.instant("2027-01-03","09:00",P)==3600000L,"Dakar : une heure après Paris, en hiver");
        ok(CalendrierRegles.instant("2027-07-21","06:30",N)==le(N,2027,7,21,6,30),"New York, l'été");
        ok(CalendrierRegles.instant("2027-02-30","09:00",P)==0&&CalendrierRegles.instant("2027-01-03","9:00",P)==0&&CalendrierRegles.instant(null,null,P)==0,"date ou heure fausse");
        // Le jour du passage à l'heure d'été, 02:30 n'existe pas à Paris : le rappel sonne à 03:30, comme dans la page.
        ok(CalendrierRegles.instant("2027-03-28","02:30",P)==le(P,2027,3,28,3,30),"heure qui n'existe pas");
        ok(CalendrierRegles.finDuJour("2027-01-03",P)==le(P,2027,1,4,0,0)&&CalendrierRegles.finDuJour("2026-12-31",Z)==le(Z,2027,1,1,0,0)&&CalendrierRegles.finDuJour("x",P)==0,"minuit suivant");
        ok(CalendrierRegles.finDuJour("2027-03-28",P)-le(P,2027,3,28,0,0)==23*3600000L,"un jour de vingt-trois heures");
        // Dû : sonné depuis la dernière fois, et encore le même jour.
        long neuf=le(Z,2027,1,3,9,0);
        ok(CalendrierRegles.du("2027-01-03","09:00",neuf-60000,neuf+1000,Z),"à l'heure");
        ok(CalendrierRegles.du("2027-01-03","09:00",neuf-60000,neuf,Z),"à la seconde");
        ok(!CalendrierRegles.du("2027-01-03","09:00",neuf-60000,neuf-1,Z),"pas encore");
        ok(!CalendrierRegles.du("2027-01-03","09:00",neuf,neuf+1000,Z),"déjà montré");
        ok(CalendrierRegles.du("2027-01-03","09:00",neuf-7*3600000L,le(Z,2027,1,3,23,59),Z),"téléphone rallumé le soir même");
        ok(!CalendrierRegles.du("2027-01-03","09:00",neuf-7*3600000L,le(Z,2027,1,4,0,0),Z),"le lendemain : trop tard");
        ok(!CalendrierRegles.du("2027-02-30","09:00",0,Long.MAX_VALUE/2,Z)&&!CalendrierRegles.du("2027-01-03","xx",0,neuf+1,Z),"entrée fausse");
        System.out.println("CalendrierReglesTest: OK");
    }
}
