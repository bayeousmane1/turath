package org.turath.app;

public class CartesReglesTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    static byte[] image(int n){byte[] b=new byte[n];b[0]=(byte)0xFF;b[1]=(byte)0xD8;b[2]=(byte)0xFF;b[n-2]=(byte)0xFF;b[n-1]=(byte)0xD9;return b;}
    public static void main(String[] args){
        for(String f:new String[]{"quran","quran/2:255","quran/114:6","livres/k9x2ab77","oeuvres/abc-12","patrimoine","patrimoine/nom-d-essai/etapes/3","qasaid/exemple-jardin/12","prieres","prieres/mois","prieres/ramadan"})ok(CartesRegles.ecran(f),f);
        for(String f:new String[]{null,"","home","quranx","prieresx","quran/","quran/../home","quran//2","kamil/MNB3A9","dollu","studio/abc","quran/2:255?x","livres/a b","patrimoine/"+"x".repeat(81)})ok(!CartesRegles.ecran(f),"refus "+f);
        ok(CartesRegles.rang(1)&&CartesRegles.rang(10)&&!CartesRegles.rang(0)&&!CartesRegles.rang(11)&&!CartesRegles.rang(-1),"rangs");
        for(int n=1;n<=10;n++)ok(CartesRegles.rangDe(CartesRegles.nom(n))==n,"nom "+n);
        for(String n:new String[]{null,"","turath-carte-0.jpg","turath-carte-11.jpg","turath-carte-01.jpg","turath-carte-1.png","../turath-carte-1.jpg","turath-carte-1.jpg/x","khatm-kamil.png"})ok(CartesRegles.rangDe(n)==0,"refus "+n);
        ok(CartesRegles.jpeg(image(128))&&CartesRegles.jpeg(image(CartesRegles.POIDS)),"image entière");
        ok(!CartesRegles.jpeg(null)&&!CartesRegles.jpeg(new byte[0])&&!CartesRegles.jpeg(image(127))&&!CartesRegles.jpeg(image(CartesRegles.POIDS+1)),"poids");
        byte[] png=image(200);png[0]=(byte)0x89;png[1]='P';ok(!CartesRegles.jpeg(png),"autre format");
        byte[] coupe=image(200);coupe[199]=0;ok(!CartesRegles.jpeg(coupe),"image coupée");
        ok("".equals(CartesRegles.legende(null))&&"a b".equals(CartesRegles.legende(" a\u0000\n b \u202e"))&&CartesRegles.legende("x".repeat(900)).length()==300,"légende");
        System.out.println("CartesReglesTest: OK");
    }
}
