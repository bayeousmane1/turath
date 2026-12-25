package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

public class DouasReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    static final TimeZone P=TimeZone.getTimeZone("Europe/Paris"),Z=TimeZone.getTimeZone("Africa/Dakar");
    static long le(TimeZone z,int a,int m,int j,int h,int min){Calendar c=Calendar.getInstance(z);c.clear();c.set(a,m-1,j,h,min,0);return c.getTimeInMillis();}
    static final int[] TOUS={0,1,2,3,4,5,6};
    static void cas(int[] jours,String heure,int[] de,int[] vers){
        ok(DouasRegles.prochain(jours,new String[]{heure},le(P,de[0],de[1],de[2],de[3],de[4]),P)==le(P,vers[0],vers[1],vers[2],vers[3],vers[4]),heure+" depuis "+de[2]+"/"+de[1]+" "+de[3]+" h");
    }
    public static void main(String[] args){
        for(String f:new String[]{"douas","douas/exaucees","douas/rangees","douas/reglages"})ok(DouasRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","douass","douas/","douas/autre","douas/../home","carnet","douas/moment/fajr","douas/ecrire/2:186","dollu"})ok(!DouasRegles.ecran(f),"refus "+f);
        for(String v:new String[]{"jour","moment/fajr","moment/vendredi","moment/nuit","moment/mab12cd"})ok(DouasRegles.vers(v),v);
        for(String v:new String[]{null,"","moment","moment/","moment/Fajr","moment/a","jour/x","moment/fajr/x","reglages","moment/../home","ecrire/2:186"})ok(!DouasRegles.vers(v),"refus "+v);
        ok(DouasRegles.repere("fajr")&&DouasRegles.repere("jaaaaaa02")&&!DouasRegles.repere("a")&&!DouasRegles.repere("Fajr")&&!DouasRegles.repere("a b")&&!DouasRegles.repere(null),"reperes");
        ok(DouasRegles.heure("05:40")&&DouasRegles.heure("23:59")&&!DouasRegles.heure("24:00")&&!DouasRegles.heure("5:40")&&!DouasRegles.heure(null),"heures");
        for(String d:new String[]{"2026-12-31","2028-02-29","2027-01-01"})ok(DouasRegles.date(d),d);
        for(String d:new String[]{null,"","2027-02-29","2026-13-01","2026-00-10","2026-1-5","1999-01-01","2026-12-32","2026-12-00","26-12-31"})ok(!DouasRegles.date(d),"refus "+d);
        ok("TURÂTH".equals(DouasRegles.ligne(null,"TURÂTH",60))&&"TURÂTH".equals(DouasRegles.ligne(" \n ","TURÂTH",60))&&"a b".equals(DouasRegles.ligne("a\u0000\nb","x",60))&&DouasRegles.ligne("x".repeat(90),"d",60).length()==60,"lignes");
        // Les mêmes cas que douas.test.cjs (PROCHAINS), à l'heure de Paris.
        cas(TOUS,"05:40",new int[]{2026,12,25,14,0},new int[]{2026,12,26,5,40});
        cas(TOUS,"18:00",new int[]{2026,12,25,14,0},new int[]{2026,12,25,18,0});
        cas(TOUS,"14:00",new int[]{2026,12,25,14,0},new int[]{2026,12,26,14,0});
        cas(new int[]{5},"13:00",new int[]{2026,12,25,14,0},new int[]{2027,1,1,13,0});
        cas(new int[]{5},"15:00",new int[]{2026,12,25,14,0},new int[]{2026,12,25,15,0});
        cas(new int[]{1,4},"21:00",new int[]{2026,12,25,14,0},new int[]{2026,12,28,21,0});
        cas(TOUS,"07:00",new int[]{2027,3,27,8,0},new int[]{2027,3,28,7,0});
        cas(new int[]{0},"07:00",new int[]{2027,10,30,8,0},new int[]{2027,10,31,7,0});
        ok(DouasRegles.prochain(new int[0],new String[]{"07:00"},0,P)==0&&DouasRegles.prochain(TOUS,new String[0],0,P)==0&&DouasRegles.prochain(null,null,0,P)==0&&DouasRegles.prochain(TOUS,new String[]{"xx"},0,P)==0,"rien de prevu");
        // Une date notée : une seule fois, et plus rien une fois passée.
        long avant=le(Z,2026,12,25,14,0);
        ok(DouasRegles.leJour("2026-12-25","18:30",avant,Z)==le(Z,2026,12,25,18,30),"le jour meme, plus tard");
        ok(DouasRegles.leJour("2027-01-12","08:15",avant,Z)==le(Z,2027,1,12,8,15),"dans dix-huit jours");
        ok(DouasRegles.leJour("2026-12-25","09:00",avant,Z)==0&&DouasRegles.leJour("2026-12-25","14:00",avant,Z)==0&&DouasRegles.leJour("2026-12-20","18:00",avant,Z)==0,"deja passe");
        ok(DouasRegles.leJour("2027-02-30","08:00",avant,Z)==0&&DouasRegles.leJour("2027-01-12","8:00",avant,Z)==0&&DouasRegles.leJour(null,null,avant,Z)==0,"date ou heure fausse");
        System.out.println("DouasReglesTest: OK");
    }
}
