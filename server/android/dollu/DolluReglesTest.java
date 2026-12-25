package org.turath.app;

import java.util.Calendar;
import java.util.TimeZone;

public class DolluReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    static final TimeZone Z=TimeZone.getTimeZone("Africa/Dakar"),P=TimeZone.getTimeZone("Europe/Paris");
    static long le(TimeZone z,int a,int m,int j,int h,int min){Calendar c=Calendar.getInstance(z);c.clear();c.set(a,m-1,j,h,min,0);return c.getTimeInMillis();}
    public static void main(String[] args){
        for(String f:new String[]{"dollu","dollu/partages","dollu/partages/k9x2ab77cd12","dollu/lire/k9x2ab77cd12","dollu/lire/k9x2ab77cd12/28","dollu/salle/MNB3A9"})ok(DolluRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","dollus","dollu/","dollu/lire","dollu/lire/AB","dollu/salle/abc123","dollu/salle/MNB3A9/x","dollu/salle/MNB3AO","kamil/MNB3A9","dollu/../home","dollu/lire/k9x2ab77cd12/1234"})ok(!DolluRegles.ecran(f),"refus "+f);
        for(String a:new String[]{"new","get","page","put","turn","take","step","drop","rule","close"})ok(DolluRegles.action(a),a);
        for(String a:new String[]{null,"","delete","get;drop","community_kamil","GET"})ok(!DolluRegles.action(a),"refus "+a);
        ok(DolluRegles.heure("06:00")&&DolluRegles.heure("23:59")&&!DolluRegles.heure("24:00")&&!DolluRegles.heure("6:00")&&!DolluRegles.heure("06:60")&&!DolluRegles.heure(null),"heures");
        ok("Dollu".equals(DolluRegles.titre(null))&&"Dollu".equals(DolluRegles.titre(" \n "))&&"a b".equals(DolluRegles.titre("a\u0000\nb"))&&DolluRegles.titre("x".repeat(90)).length()==60,"titre");
        int[] vd={5,0};String[] h={"20:30","06:00"};
        // Les mêmes cas que dollu.test.cjs : jeudi 24 décembre 2026, 10 h 31.
        ok(DolluRegles.prochain(vd,h,le(Z,2026,12,24,10,31),Z)==le(Z,2026,12,25,6,0),"jeudi vers vendredi");
        ok(DolluRegles.prochain(vd,h,le(Z,2026,12,25,6,0),Z)==le(Z,2026,12,25,20,30),"a 6 h pile, le suivant");
        ok(DolluRegles.prochain(vd,h,le(Z,2026,12,25,21,0),Z)==le(Z,2026,12,27,6,0),"vendredi soir vers dimanche");
        ok(DolluRegles.prochain(vd,h,le(Z,2026,12,27,23,0),Z)==le(Z,2027,1,1,6,0),"annee suivante");
        ok(DolluRegles.prochain(new int[]{4},new String[]{"10:00"},le(Z,2026,12,24,10,31),Z)==le(Z,2026,12,31,10,0),"le jour meme, heure passee");
        ok(DolluRegles.prochain(new int[0],h,le(Z,2026,12,24,10,31),Z)==0&&DolluRegles.prochain(vd,new String[0],0,Z)==0&&DolluRegles.prochain(null,null,0,Z)==0,"rien de prevu");
        ok(DolluRegles.prochain(vd,new String[]{"xx","25:00"},le(Z,2026,12,24,10,31),Z)==0,"heures fausses");
        // Le passage à l'heure d'été ne décale pas le rappel : 6 h reste 6 h.
        ok(DolluRegles.prochain(new int[]{0},new String[]{"06:00"},le(P,2027,3,27,12,0),P)==le(P,2027,3,28,6,0),"heure d'ete");
        System.out.println("DolluReglesTest: OK");
    }
}
