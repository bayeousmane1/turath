package org.turath.app;

public class EcouteReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    public static void main(String[] args){
        for(String f:new String[]{null,"","home","ecoute","ecoute/grand","quran","quran/2:255","quran/36:1/explication","mushaf/3","oeuvres/abc-12","livres/k9x2ab77","qasaid/exemple-jardin/12","kamil/MNB3A9","wirds","qibla","patrimoine/nom-d-essai/etapes/3","parametres"})ok(EcouteRegles.ecran(f),"accompagne "+f);
        for(String f:new String[]{"apprendre","apprendre/36","studio","studio/abc","direct","quran/live","quran/live-intelligent","quran/live-intelligent/prayer","quran/voice"})ok(EcouteRegles.tait(f)&&!EcouteRegles.ecran(f),"se tait "+f);
        for(String f:new String[]{"quran/livres","studios","apprendrex","quran/voices"})ok(!EcouteRegles.tait(f),"ne se tait pas "+f);
        for(String f:new String[]{"Ecoute","ecoute/../studio","ecoute//x","ecoute/a b","ecoute/\"x","9","ecoute/"+"x".repeat(200),"javascript:x"})ok(!EcouteRegles.ecran(f),"refus "+f);
        ok(EcouteRegles.etat("lecture","ecoute")&&EcouteRegles.etat("pause","home")&&EcouteRegles.etat("lecture","quran/2:255")&&EcouteRegles.etat("arret","studio"),"états permis");
        for(String e:new String[]{null,"","Lecture","lire","fin"})ok(!EcouteRegles.etat(e,"ecoute"),"refus "+e);
        ok(!EcouteRegles.etat("lecture","studio")&&!EcouteRegles.etat("pause","quran/live-intelligent")&&!EcouteRegles.etat("lecture","apprendre/2"),"au micro, seulement l'arrêt");
        for(String c:new String[]{"lire","pause","avant","apres","arret"})ok(EcouteRegles.commande(c),c);
        for(String c:new String[]{null,"","lire ","stop","javascript:x","lire|pause"})ok(!EcouteRegles.commande(c),"refus "+c);
        ok("TURÂTH".equals(EcouteRegles.texte(null,"TURÂTH"))&&"TURÂTH".equals(EcouteRegles.texte(" \n\u202e ","TURÂTH")),"sans titre");
        ok("Le jardin au matin".equals(EcouteRegles.texte(" Le  jardin\nau\u0000 matin ","")),"une seule ligne");
        String l=EcouteRegles.texte("x".repeat(500),"");ok(l.length()==120&&l.endsWith("…"),"titre long");
        ok(EcouteRegles.EVEIL>EcouteRegles.PAUSE&&EcouteRegles.EVEIL<=30*60*1000L,"durées");
        System.out.println("EcouteReglesTest: OK");
    }
}
