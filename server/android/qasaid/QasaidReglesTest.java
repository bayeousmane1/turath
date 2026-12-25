package org.turath.app;

public class QasaidReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    public static void main(String[] args){
        for(String f:new String[]{null,"","home","qasaid","qasaid/exemple-jardin","qasaid/exemple-jardin/12","qasaid/exemple-jardin/voix","qasaid/cheikh/Jeu%20d%E2%80%99essai","livres/k9x2ab77","oeuvres/abc-12","patrimoine/nom-d-essai/etapes/3","parametres"})ok(QasaidRegles.ecran(f),"permis "+f);
        for(String f:new String[]{"quran","quran/2:255","quran/live-intelligent","kamil/MNB3A9","studio","qasaidx","qasaid/../quran","qasaid//x","qasaid/a b","qasaid/\"x","livres/"+"x".repeat(160)})ok(!QasaidRegles.ecran(f),"refus "+f);
        ok(QasaidRegles.etat("lecture","qasaid/x")&&QasaidRegles.etat("pause","home")&&QasaidRegles.etat("arret","quran/2:255"),"états permis");
        for(String e:new String[]{null,"","Lecture","lire","fin"})ok(!QasaidRegles.etat(e,"qasaid"),"refus "+e);
        ok(!QasaidRegles.etat("lecture","quran")&&!QasaidRegles.etat("pause","studio/abc"),"ailleurs, seulement l'arrêt");
        for(String c:new String[]{"lire","pause","avant","apres","arret"})ok(QasaidRegles.commande(c),c);
        for(String c:new String[]{null,"","lire ","stop","javascript:x","lire|pause"})ok(!QasaidRegles.commande(c),"refus "+c);
        ok("TURÂTH".equals(QasaidRegles.texte(null,"TURÂTH"))&&"TURÂTH".equals(QasaidRegles.texte(" \n\u202e ","TURÂTH")),"sans titre");
        ok("Le jardin au matin".equals(QasaidRegles.texte(" Le  jardin\nau\u0000 matin ","")),"une seule ligne");
        String l=QasaidRegles.texte("x".repeat(500),"");ok(l.length()==120&&l.endsWith("…"),"titre long");
        ok(QasaidRegles.EVEIL>QasaidRegles.PAUSE&&QasaidRegles.EVEIL<=30*60*1000L,"durées");
        System.out.println("QasaidReglesTest: OK");
    }
}
