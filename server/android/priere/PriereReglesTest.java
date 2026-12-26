package org.turath.app;

import java.util.ArrayList;
import java.util.List;

/** Essais des règles des heures de prière, sans Android : java org.turath.app.PriereReglesTest. */
public final class PriereReglesTest {
    // Quatre jours à Dakar depuis le vendredi 25 décembre 2026, puis trois à Paris au solstice de 2027 : écrits par paquet() de coeur.js, qui les vérifie.
    private static final String DAKAR="1eg1k1gk1k1pz1k1vc1k1zc1k21c1k1eg1k1gk1k1q01k1vc1k1zd1k21d1k1eh1k1gk1k1q01k1vd1k1zd1k21d1k1eh1k1gl1k1q11k1ve1k1ze1k21e1k";
    private static final String ENSEMBLE="---1rc------21r---1rr------21s---1rr------21s---1rr------21t";
    private static final String PARIS="16a1s1aa1s1nu1s1uy1s21a1s25b1s16a1s1aa1s1nu1s1uy1s21a1s25c1s16a1s1ab1s1nu1s1uy1s21b1s25c1s";
    private static final String[] NOMS={"Fajr","Dhuhr","Asr","Maghrib","Isha"},WOLOF={"Fajar","Tisbaar","Tàkkusaan","Timis","Gee"};
    private static final int[] RIEN={0,0,0,0,0};
    private static int essais=0;
    private static void vrai(boolean b,String quoi){essais++;if(!b)throw new AssertionError(quoi);}
    private static void egal(Object a,Object b){essais++;if(!a.equals(b))throw new AssertionError("obtenu "+a+", attendu "+b);}
    private static long le(String iso){return java.time.Instant.parse(iso).toEpochMilli();}

    private static PriereRegles.Annee dakar(){
        PriereRegles.Annee a=PriereRegles.lire(20812,DAKAR,ENSEMBLE,"Dakar","Masjid",NOMS,new String[]{"reveil","","","appel",""},new int[]{20,0,0,0,0},new int[]{0,10,0,0,0});
        a.jumua=true;return a;
    }
    private static PriereRegles.Annee paris(){return PriereRegles.lire(20989,PARIS,"","Paris","",WOLOF,new String[]{"","","","","doux"},RIEN,RIEN);}
    private static String dire(PriereRegles.Annee a,PriereRegles.Rappel r){return java.time.Instant.ofEpochMilli(r.t)+" | "+PriereRegles.titre(a,r)+" | "+PriereRegles.texte(a,r);}

    private static void heures(){
        PriereRegles.Annee a=dakar();
        String[] attendu={"06:16","07:32","13:11","16:24","18:48","20:00"};
        egal(a.jours(),4);
        for(int i=0;i<6;i++)egal(PriereRegles.heure(a.minute(0,i)),attendu[i]);
        egal(a.instant(1,4),le("2026-12-26T18:49:00Z"));
        egal(a.ensemble(0,1),le("2026-12-25T14:00:00Z"));egal(a.ensemble(1,1),le("2026-12-26T14:15:00Z"));egal(a.ensemble(1,4),le("2026-12-26T20:16:00Z"));egal(a.ensemble(1,0),0L);
        vrai(a.vendredi(0)&&!a.vendredi(1),"le vendredi");
        // À Paris, en juin, l'Isha du 20 tombe le 21 à 0 h 23 : l'heure du lieu est juste, quel que soit le fuseau du téléphone.
        PriereRegles.Annee p=paris();
        egal(PriereRegles.heure(p.minute(0,5)),"00:23");egal(p.instant(0,5),le("2027-06-20T22:23:00Z"));
    }
    private static void rappels(){
        PriereRegles.Annee a=dakar();
        List<String> l=new ArrayList<>();
        for(PriereRegles.Rappel r=PriereRegles.suivant(a,le("2026-12-25T06:00:00Z"));r!=null&&l.size()<20;r=PriereRegles.suivant(a,r.t))l.add(dire(a,r));
        egal(l.size(),15);
        egal(l.get(0),"2026-12-25T06:16:00Z | Fajr · 06:16 | Le temps commence · Dakar");
        egal(l.get(1),"2026-12-25T13:50:00Z | Prière du vendredi dans 10 min | À 14:00 · Masjid");
        egal(l.get(2),"2026-12-25T18:48:00Z | Maghrib · 18:48 | Le temps commence · Dakar");
        egal(l.get(3),"2026-12-26T05:56:00Z | Fajr dans 20 min | À 06:16 · Dakar");
        egal(l.get(5),"2026-12-26T14:05:00Z | Dhuhr en commun dans 10 min | À 14:15 · Masjid");
        // Sans heure notée pour le vendredi, rien ne dit que cette heure-là est celle de la prière du vendredi.
        PriereRegles.Annee sans=dakar();sans.jumua=false;
        egal(PriereRegles.titre(sans,PriereRegles.suivant(sans,le("2026-12-25T07:00:00Z"))),"Dhuhr en commun dans 10 min");
        PriereRegles.Annee p=paris();
        PriereRegles.Rappel r=PriereRegles.suivant(p,le("2027-06-20T06:00:00Z"));
        egal(dire(p,r),"2027-06-20T22:23:00Z | Gee · 00:23 | Le temps commence · Paris");
        // Une heure estimée le dit partout : le Fajr et l'Isha d'une nuit trop claire, un bit chacun ; un paquet faux ne marque rien.
        for(String f:new String[]{null,"","hh","hhz","HHH","h-h"}){p.flou(f);vrai(!p.estimee(0,4),"estimées : "+f);}
        p.flou("h0h");
        vrai(p.estimee(0,0)&&!p.estimee(0,1)&&!p.estimee(0,2)&&!p.estimee(0,3)&&p.estimee(0,4)&&!p.estimee(1,4)&&p.estimee(2,0),"les heures estimées");
        egal(PriereRegles.titre(p,r),"Gee · ≈ 00:23");egal(p.dire(0,4,"≈"),"≈00:23");egal(p.dire(1,4,"≈"),"00:24");
        PriereRegles.Annee q=PriereRegles.lire(20989,PARIS,"","Paris","",NOMS,new String[]{"","","","",""},new int[]{0,0,0,10,10},RIEN);q.flou("hhh");
        r=PriereRegles.suivant(q,le("2027-06-20T19:00:00Z"));
        egal(PriereRegles.texte(q,r),"À "+PriereRegles.heure(q.minute(0,4))+" · Paris");
        r=PriereRegles.suivant(q,r.t);egal(PriereRegles.titre(q,r)+" | "+PriereRegles.texte(q,r),"Isha dans 10 min | Vers 00:23 · Paris");
        vrai(PriereRegles.suivant(a,PriereRegles.finDuPaquet(a))==null,"plus rien après la fin");
        vrai(PriereRegles.prochaine(a,PriereRegles.finDuPaquet(a))==null,"plus de prière après la fin");
        // Le jour lunaire : 15 à 18 Rajab ; un jour impossible, et rien n'est montré.
        String[] mois={"Muharram","Safar","Rabi I","Rabi II","Joumada I","Joumada II","Rajab","Chaabane","Ramadan","Chawwal","Dhou al-Qida","Dhou al-Hijja"};
        egal(a.hegire(0),"");a.lune("v7g7h7i7",mois);egal(a.hegire(1),"");a.lune("f7g7h7",mois);egal(a.hegire(1),"");
        a.lune("f7g7h7i7",mois);egal(a.hegire(1),"16 Rajab");
        a.lune("t7u71828",mois);egal(a.hegire(1),"30 Rajab");egal(a.hegire(2),"1er Chaabane");egal(a.hegire(3),"2 Chaabane");
        // Un mois qui peut commencer un jour plus tôt ou plus tard le dit : « ≈ 1er Ramadan ». Au-delà de vingt-quatre, ce n'est plus un mois.
        a.lune("t81l2l39",mois);egal(a.hegire(0),"29 Chaabane");egal(a.hegire(1),"≈ 1er Ramadan");egal(a.hegire(2),"≈ 2 Ramadan");egal(a.hegire(3),"3 Ramadan");
        a.lune("1o2o3o4o",mois);egal(a.hegire(1),"≈ 2 Dhou al-Hijja");a.lune("1p2p3p4p",mois);egal(a.hegire(1),"≈ 2 Dhou al-Hijja");
    }
    private static void dus(){
        PriereRegles.Annee a=dakar();
        long six=le("2026-12-26T06:16:00Z");
        egal(dus(a,six-60000,six).size(),1);
        egal(dus(a,six,six).size(),0);
        // Le téléphone se rallume : l'appel d'il y a dix minutes est montré, celui d'il y a une demi-heure ne l'est plus, ni un « dans 20 min » dépassé.
        long hier=le("2026-12-25T23:00:00Z");
        List<PriereRegles.Rappel> l=dus(a,hier,six+10*60000);
        egal(l.size(),1);egal(l.get(0).sorte,"appel");
        egal(dus(a,hier,six+25*60000).size(),0);
        egal(dus(a,hier,six-5*60000).get(0).sorte,"avant");
        egal(dus(a,hier,le("2026-12-26T14:14:00Z")).get(0).sorte,"commun");
        egal(dus(a,hier,le("2026-12-26T14:15:00Z")).size(),0);
        // Sans l'autorisation des alarmes exactes, Android livre parfois la sienne une heure après : l'appel se montre encore, puis plus du tout.
        for(int m:new int[]{0,24,40,64})egal(PriereRegles.dus(a,hier,six+m*60000L,PriereRegles.RETARD_ANDROID).size(),1);
        egal(PriereRegles.dus(a,hier,six+65*60000,PriereRegles.RETARD_ANDROID).size(),0);
        // Le soleil est levé : le temps du Fajr est fini, son appel n'est plus montré, même dix minutes après.
        PriereRegles.Annee court=PriereRegles.lire(20812,DAKAR.replace("1gk","1eu"),"","","",NOMS,new String[]{"appel","","","",""},RIEN,RIEN);
        egal(dus(court,hier,six+13*60000).size(),1);egal(dus(court,hier,six+14*60000).size(),0);
    }
    private static List<PriereRegles.Rappel> dus(PriereRegles.Annee a,long depuis,long ici){return PriereRegles.dus(a,depuis,ici,PriereRegles.RETARD);}
    private static PriereRegles.Annee fajrEnCommun(int apres,int avant){
        StringBuilder c=new StringBuilder();
        for(int k=0;k<4;k++)c.append(Integer.toString(Integer.parseInt(DAKAR.substring(k*30,k*30+3),36)+apres,36)).append("------------");
        return PriereRegles.lire(20812,DAKAR,c.toString(),"Dakar","Masjid",NOMS,new String[]{"reveil","","","",""},new int[]{20,0,0,0,0},new int[]{avant,0,0,0,0});
    }
    /** Un seul avis à la fois, et toujours le plus utile : jamais un simple avertissement à la place de l'appel qui commence. */
    private static void choisir(){
        long six=le("2026-12-26T06:16:00Z"),nuit=six-3600000;
        // La prière en commun dix minutes après, son rappel dix minutes avant : les deux tombent à la même minute.
        PriereRegles.Annee a=fajrEnCommun(10,10);
        egal(dus(a,nuit+3000000,six).size(),2);
        PriereRegles.Rappel r=PriereRegles.choisir(dus(a,six-1,six),six);
        egal(PriereRegles.titre(a,r,six)+" | "+PriereRegles.texte(a,r,six),"Fajr · 06:16 | Le temps commence · Dakar · en commun à 06:26");
        // Livrés ensemble en retard : l'appel encore, avec ce qui reste vrai.
        a=fajrEnCommun(16,10);
        long tard=six+8*60000;
        r=PriereRegles.choisir(dus(a,six-1,tard),tard);
        egal(PriereRegles.titre(a,r,tard)+" | "+PriereRegles.texte(a,r,tard),"Fajr · 06:16 | Le temps a commencé · Dakar · en commun à 06:32");
        egal(PriereRegles.texte(a,r,six+17*60000),"Le temps a commencé · Dakar");
        // L'appel a commencé il y a longtemps : c'est la prière en commun qui compte.
        a=fajrEnCommun(50,10);tard=six+41*60000;
        r=PriereRegles.choisir(PriereRegles.dus(a,six-1,tard,PriereRegles.RETARD_ANDROID),tard);
        egal(PriereRegles.titre(a,r,tard),"Fajr en commun dans 9 min");
        // Les minutes annoncées sont celles qui restent, jamais plus que celles demandées, jamais zéro.
        r=PriereRegles.choisir(dus(a,nuit,six-150000),six-150000);
        egal(PriereRegles.titre(a,r),"Fajr dans 20 min");egal(PriereRegles.titre(a,r,six-150000),"Fajr dans 3 min");
        egal(PriereRegles.titre(a,r,r.t+900),"Fajr dans 20 min");egal(PriereRegles.titre(a,r,r.t-5000),"Fajr dans 20 min");
        egal(PriereRegles.titre(a,r,six-1),"Fajr dans 1 min");
        vrai(PriereRegles.choisir(new ArrayList<>(),six)==null,"rien n'est dû");
    }
    private static void prochaine(){
        PriereRegles.Annee a=dakar(),p=paris();
        int[] x=PriereRegles.prochaine(a,le("2026-12-26T17:37:00Z"));egal(x[0]+":"+x[1],"1:3");
        x=PriereRegles.prochaine(a,le("2026-12-26T21:00:00Z"));egal(x[0]+":"+x[1],"2:0");
        x=PriereRegles.prochaine(a,le("2026-12-26T07:00:00Z"));egal(x[0]+":"+x[1],"1:1");     // le lever n'est pas une prière
        x=PriereRegles.prochaine(p,le("2027-06-21T22:10:00Z"));egal(x[0]+":"+x[1],"1:4");      // 0 h 10 à Paris : l'Isha de la veille est encore à venir
        x=PriereRegles.prochaine(a,le("2026-12-20T00:00:00Z"));egal(x[0]+":"+x[1],"0:0");
    }
    private static void controles(){
        String[] s={"","","","",""};
        vrai(PriereRegles.lire(20812,DAKAR,"","Dakar","",NOMS,s,RIEN,RIEN)!=null,"sans mosquée");
        vrai(PriereRegles.lire(20812,DAKAR,null,null,null,NOMS,s,RIEN,RIEN)!=null,"sans noms de lieu");
        for(String h:new String[]{null,"",DAKAR.substring(1),DAKAR.toUpperCase(),DAKAR.replace('1','-'),DAKAR+" "})vrai(PriereRegles.lire(20812,h,"","","",NOMS,s,RIEN,RIEN)==null,"heures "+h);
        String longue=DAKAR+DAKAR.substring(90).repeat(396),toutes=ENSEMBLE.repeat(100);
        vrai(PriereRegles.lire(20812,longue,toutes,"","",NOMS,s,RIEN,RIEN)!=null,"quatre cents jours");
        vrai(PriereRegles.lire(20812,longue,toutes.substring(0,toutes.length()-1)+"-","","",NOMS,s,RIEN,RIEN)==null,"jusqu'au dernier signe");
        for(String c:new String[]{"---",ENSEMBLE.replace("1rc","1-c"),ENSEMBLE.replaceFirst("---","-0-"),ENSEMBLE.toUpperCase()})vrai(PriereRegles.lire(20812,DAKAR,c,"","",NOMS,s,RIEN,RIEN)==null,"ensemble "+c);
        vrai(PriereRegles.lire(1,DAKAR,"","","",NOMS,s,RIEN,RIEN)==null,"un départ impossible");
        vrai(PriereRegles.lire(20812,DAKAR,"","","",new String[]{"Fajr"},s,RIEN,RIEN)==null,"cinq noms");
        vrai(PriereRegles.lire(20812,DAKAR,"","","",NOMS,new String[]{"","reveil","","",""},RIEN,RIEN)==null,"le réveil n'est que pour le Fajr");
        vrai(PriereRegles.lire(20812,DAKAR,"","","",NOMS,new String[]{"x","","","",""},RIEN,RIEN)==null,"un son inconnu");
        vrai(PriereRegles.lire(20812,DAKAR,"","","",NOMS,s,new int[]{0,0,0,0,61},RIEN)==null,"une avance trop grande");
        // Les heures d'un jour vont dans l'ordre : deux colonnes échangées sont refusées.
        vrai(PriereRegles.lire(20812,DAKAR.substring(5,10)+DAKAR.substring(0,5)+DAKAR.substring(10),"","","",NOMS,s,RIEN,RIEN)==null,"l'ordre du jour");
        egal(PriereRegles.lire(20812,DAKAR,"","Da\u202ekar\n","",new String[]{"","Dhuhr","Asr","Maghrib","Isha"},s,RIEN,RIEN).lieu,"Da kar");
        egal(PriereRegles.heure(0)+PriereRegles.heure(65)+PriereRegles.heure(1439),"00:0001:0523:59");
        egal(PriereRegles.extension("Mon adhan.mp3")+PriereRegles.extension("a.b.M4A")+PriereRegles.extension("sans")+PriereRegles.extension(".mp3")+PriereRegles.extension("Fajr 05.12 matin")+PriereRegles.extension(null),"mp3M4A");
        for(String f:new String[]{"prieres","prieres/mois","prieres/mois/2027-01","prieres/ecran"})vrai(PriereRegles.ecran(f),f);
        for(String f:new String[]{null,"","priere","prieresx","wirds","prieres/<b>","prieres/../x"})vrai(!PriereRegles.ecran(f),"refusé : "+f);
    }
    private static void reveils(){
        PriereRegles.Annee a=dakar();
        List<PriereRegles.Rappel> l=PriereRegles.reveils(a,le("2026-12-26T06:16:00Z"),7);
        egal(l.size(),2);egal(PriereRegles.titre(a,l.get(0)),"Fajr · 06:17");egal(l.get(1).t,le("2026-12-28T06:17:00Z"));
        egal(PriereRegles.reveils(a,le("2026-12-20T00:00:00Z"),3).size(),3);egal(PriereRegles.reveils(a,le("2027-01-20T00:00:00Z"),3).size(),0);
        egal(PriereRegles.reveils(paris(),le("2027-06-20T00:00:00Z"),7).size(),0);
    }
    /** Une année entière : chaque rappel sort une seule fois, dans l'ordre, sans relire l'année à chaque fois. */
    private static void annee(){
        StringBuilder h=new StringBuilder();
        for(int k=0;k<370;k++)h.append(DAKAR,30,60);
        PriereRegles.Annee a=PriereRegles.lire(20812,h.toString(),"","Dakar","",NOMS,new String[]{"appel","appel","appel","appel","appel"},new int[]{60,60,60,60,60},RIEN);
        long t=a.instant(0,0)-2*3600000L;int n=0;long depart=System.nanoTime();
        for(PriereRegles.Rappel r=PriereRegles.suivant(a,t);r!=null;r=PriereRegles.suivant(a,r.t)){vrai(r.t>t,"dans l'ordre");egal(dus(a,t,r.t).size()>=1,true);t=r.t;n++;}
        vrai(n>=3690&&n<=3700,"tous les rappels : "+n);
        vrai(System.nanoTime()-depart<5e9,"assez vite");
    }
    public static void main(String[] a){
        heures();rappels();dus();choisir();reveils();prochaine();controles();annee();
        System.out.println("PASS PriereRegles ("+essais+" contrôles)");
    }
}
