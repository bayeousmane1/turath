package org.turath.app;

public class SeanceReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    public static void main(String[] args){
        for(String f:new String[]{"seance","seance/nouvelle","seance/voir/MNB3A9","seance/k9x2ab77cd","seance/k9x2ab77cd/modifier","seance/k9x2ab77cd/qr"})ok(SeanceRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","seances","seance/","seance/voir","seance/voir/mnb3a9","seance/voir/MNB3AO","seance/voir/MNB3A9/x","seance/AB","seance/k9x2ab77cd/autre","seance/../home","dollu/salle/MNB3A9","kamil/MNB3A9"})ok(!SeanceRegles.ecran(f),"refus "+f);
        ok(SeanceRegles.grandQR("seance/k9x2ab77cd/qr")&&!SeanceRegles.grandQR("seance/k9x2ab77cd")&&!SeanceRegles.grandQR("seance/nouvelle")&&!SeanceRegles.grandQR(null),"grand QR");
        ok(SeanceRegles.code("MNB3A9")&&!SeanceRegles.code("mnb3a9")&&!SeanceRegles.code("MNB3A")&&!SeanceRegles.code("MNB3AI")&&!SeanceRegles.code(null),"code");
        for(String a:new String[]{"new","get","set","cur","close"})ok(SeanceRegles.action(a),a);
        for(String a:new String[]{null,"","delete","get;close","community_dollu","GET","take"})ok(!SeanceRegles.action(a),"refus "+a);
        ok("".equals(SeanceRegles.ligne(null,60))&&"".equals(SeanceRegles.ligne(" \n ",60))&&"a b".equals(SeanceRegles.ligne("a\u0000\nb",60))&&SeanceRegles.ligne("x".repeat(200),140).length()==140,"ligne");
        ok("a b".equals(SeanceRegles.ligne("a\u202e b",60)),"sens d'ecriture force");
        for(String r:new String[]{"","FREQ=WEEKLY;BYDAY=TH","FREQ=WEEKLY;BYDAY=SU"})ok(SeanceRegles.regle(r),r);
        for(String r:new String[]{null,"FREQ=DAILY","FREQ=WEEKLY;BYDAY=XX","FREQ=WEEKLY;BYDAY=TH;COUNT=9999","FREQ=WEEKLY;BYDAY=TH\nATTENDEE:x"})ok(!SeanceRegles.regle(r),"refus "+r);
        long jeudi=1798675200000L;                 // 31 décembre 2026, minuit, temps universel
        ok(jeudi%86400000L==0,"minuit");
        ok(SeanceRegles.instants(jeudi,jeudi+86400000L,true),"jour entier");
        ok(!SeanceRegles.instants(jeudi+3600000L,jeudi+3600000L+86400000L,true),"jour entier qui ne commence pas a minuit");
        ok(!SeanceRegles.instants(jeudi,jeudi+2*86400000L,true),"deux jours");
        ok(SeanceRegles.instants(jeudi+75600000L,jeudi+75600000L+7200000L,false),"21 h, deux heures");
        ok(!SeanceRegles.instants(jeudi,jeudi,false)&&!SeanceRegles.instants(jeudi,jeudi-1,false),"fin avant le debut");
        ok(!SeanceRegles.instants(jeudi,jeudi+3*86400000L,false),"trop long");
        ok(!SeanceRegles.instants(0,7200000L,false)&&!SeanceRegles.instants(4102444800000L,4102444800000L+3600000L,false),"hors des annees permises");
        System.out.println("SeanceReglesTest: OK");
    }
}
