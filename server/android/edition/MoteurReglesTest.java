package org.turath.app;

public class MoteurReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    public static void main(String[] args){
        ok(MoteurRegles.majeure("113.0.5672.136")==113&&MoteurRegles.majeure("83.0.4103.106")==83&&MoteurRegles.majeure(" 140.0.7339.51 ")==140&&MoteurRegles.majeure("109")==109,"versions lues");
        for(String v:new String[]{null,"","  ","abc","v113.0","113abc",".113","12345.0","-1.0"})ok(MoteurRegles.majeure(v)==0,"illisible : "+v);
        ok(!MoteurRegles.suffit("74.0.3729.185")&&!MoteurRegles.suffit("83.0.4103.106")&&!MoteurRegles.suffit("91.0.4472.114")&&!MoteurRegles.suffit("101.0.4951.61"),"moteurs d'origine d'Android 10 à 13");
        ok(!MoteurRegles.suffit((MoteurRegles.PLANCHER-1)+".0.0.0")&&MoteurRegles.suffit(MoteurRegles.PLANCHER+".0.0.0"),"le plancher lui-même suffit");
        ok(MoteurRegles.suffit("113.0.5672.136")&&MoteurRegles.suffit("140.0.7339.51"),"moteurs récents");
        ok(MoteurRegles.suffit(null)&&MoteurRegles.suffit("")&&MoteurRegles.suffit("inconnu"),"une version illisible ne bloque personne");
        System.out.println("MoteurReglesTest: OK");
    }
}
