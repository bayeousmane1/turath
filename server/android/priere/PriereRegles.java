package org.turath.app;

import java.util.ArrayList;
import java.util.List;

/**
 * Heures de prière : lire l'année d'heures préparée par la page, et savoir ce qui sonne ensuite. Rien d'Android ici, pour pouvoir
 * l'essayer partout. Le téléphone ne calcule aucune heure : il lit celles que la page a calculées pour le lieu choisi, avec l'heure
 * qu'il est là-bas. Un voyage, un fuseau changé ou l'application fermée n'y changent rien.
 */
final class PriereRegles {
    static final long MIN=60000L;
    static final String APPEL="appel",AVANT="avant",COMMUN="commun";
    /** Par jour : six instants de cinq signes (trois pour les minutes, deux pour l'horloge du lieu), puis cinq heures en commun de trois signes. */
    private static final int SIX=30,CINQ=15,MAX=400;
    /** Un appel manqué, téléphone éteint, est encore montré pendant vingt-cinq minutes ; un « dans 10 minutes » n'a plus de sens passé son heure. */
    static final long RETARD=25*MIN;
    /** Sans l'autorisation des alarmes exactes, Android peut livrer la sienne une heure après : l'appel se montre encore, avec son heure. */
    static final long RETARD_ANDROID=65*MIN;
    private PriereRegles(){}

    /** Les écrans des heures de prière, seuls à pouvoir faire poser à Android une question ou ouvrir ses réglages. */
    static boolean ecran(String f){return f!=null&&f.matches("prieres(/[a-z0-9/-]{0,40})?");}
    /** Une ligne montrée dans une notification : courte, sans retour à la ligne ni signe de commande. */
    static String ligne(String t,String defaut,int max){
        String s=(t==null?"":t).replaceAll("[\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069]"," ").replaceAll("\\s+"," ").trim();
        return s.isEmpty()?defaut:s.length()>max?s.substring(0,max):s;
    }
    /** L'extension d'un nom de fichier, sans son point ; rien s'il n'en a pas. */
    static String extension(String nom){return nom!=null&&nom.matches("(?s).+\\.[A-Za-z0-9]{2,4}")?nom.substring(nom.lastIndexOf('.')+1):"";}
    static boolean son(String s){return s!=null&&(s.isEmpty()||s.equals("doux")||s.equals("appel")||s.equals("reveil"));}

    /** Une année d'heures, telle que paquet() de coeur.js l'écrit. */
    static final class Annee{
        final int depart;final String h,c,lieu,mosquee;final String[] noms,sons;final int[] avance,commun;private String lune="",flou="";private String[] mois;
        /** La personne a noté l'heure de la prière du vendredi : sans cela, l'heure en commun du vendredi est celle des autres jours. */
        boolean jumua;
        private Annee(int depart,String h,String c,String lieu,String mosquee,String[] noms,String[] sons,int[] avance,int[] commun){
            this.depart=depart;this.h=h;this.c=c;this.lieu=lieu;this.mosquee=mosquee;this.noms=noms;this.sons=sons;this.avance=avance;this.commun=commun;
        }
        int jours(){return h.length()/SIX;}
        private long base(int k){return (depart+k-1)*1440L;}
        private static int nombre(String s,int a,int n){return Integer.parseInt(s.substring(a,a+n),36);}
        private int decalage(int k,int i){return (nombre(h,k*SIX+i*5+3,2)-56)*15;}
        /** L'instant i du jour k : 0 Fajr, 1 lever, 2 Dhuhr, 3 Asr, 4 Maghrib, 5 Isha. */
        long instant(int k,int i){return (base(k)+nombre(h,k*SIX+i*5,3))*MIN;}
        /** L'heure que marque alors l'horloge du lieu, en minutes depuis minuit. */
        int minute(int k,int i){return horloge(instant(k,i),decalage(k,i));}
        /** La prière p (0 Fajr … 4 Isha) en commun, ou 0 si la mosquée n'a pas donné d'heure. */
        long ensemble(int k,int p){
            if(c.isEmpty())return 0;
            int a=k*CINQ+p*3;
            return c.charAt(a)=='-'?0:(base(k)+nombre(c,a,3))*MIN;
        }
        /** Le jour lunaire, tel que le calendrier de l'application le compte : deux signes par jour, le quantième et le mois ; douze de plus
            quand ce mois peut commencer un jour plus tôt ou plus tard. */
        void lune(String l,String[] m){
            if(l==null||m==null||m.length!=12||l.length()!=jours()*2||!l.matches("[0-9a-z]+"))return;
            for(int k=0;k<l.length();k+=2){int j=nombre(l,k,1),n=nombre(l,k+1,1);if(j<1||j>30||n<1||n>24)return;}
            lune=l;mois=new String[12];for(int k=0;k<12;k++)mois[k]=ligne(m[k],"",24);
        }
        String hegire(int k){
            if(lune.isEmpty())return "";
            int j=nombre(lune,k*2,1),n=nombre(lune,k*2+1,1)-1;
            return (n>11?"≈ ":"")+(j==1?"1er":""+j)+" "+mois[n%12];
        }
        /** Les heures estimées, quand la nuit ne devient pas assez sombre : un signe par jour, un bit par prière. */
        void flou(String f){if(f!=null&&f.length()==jours()&&f.matches("[0-9a-v]+"))flou=f;}
        boolean estimee(int k,int p){return !flou.isEmpty()&&(nombre(flou,k,1)>>p&1)==1;}
        /** L'heure d'une prière telle qu'on la montre : une heure estimée porte son signe, ici comme dans l'application. */
        String dire(int k,int p,String signe){return (estimee(k,p)?signe:"")+heure(minute(k,rang(p)));}
        boolean vendredi(int k){return Math.floorMod(depart+k+4,7)==5;}
    }
    private static int horloge(long t,int decalage){return (int)Math.floorMod(t/MIN+decalage,1440L);}
    static int rang(int p){return p==0?0:p+1;}
    static String heure(int m){return (m<600?"0":"")+m/60+":"+(m%60<10?"0":"")+m%60;}

    /** Trois signes par heure en commun, ou « --- ». Une boucle : sur une année entière, l'expression régulière équivalente s'empile trop haut. */
    private static boolean communs(String c){
        for(int k=0;k<c.length();k+=3){
            boolean vide=c.charAt(k)=='-';
            for(int j=k;j<k+3;j++){char x=c.charAt(j);if(vide?x!='-':(x<'0'||x>'9')&&(x<'a'||x>'z'))return false;}
        }
        return true;
    }
    /** Contrôle tout ce que la page envoie ; rien si le paquet est faux. */
    static Annee lire(int depart,String h,String c,String lieu,String mosquee,String[] noms,String[] sons,int[] avance,int[] commun){
        if(h==null||h.isEmpty()||h.length()%SIX!=0||h.length()/SIX>MAX||!h.matches("[0-9a-z]+")||depart<10000||depart>80000)return null;
        if(c==null)c="";
        if(!c.isEmpty()&&(c.length()!=h.length()/SIX*CINQ||!communs(c)))return null;
        if(noms==null||sons==null||avance==null||commun==null||noms.length!=5||sons.length!=5||avance.length!=5||commun.length!=5)return null;
        String[] n=new String[5];
        for(int p=0;p<5;p++){
            if(!son(sons[p])||(sons[p].equals("reveil")&&p!=0)||avance[p]<0||avance[p]>60||commun[p]<0||commun[p]>60)return null;
            n[p]=ligne(noms[p],"Prière",30);
        }
        Annee a=new Annee(depart,h,c,ligne(lieu,"",60),ligne(mosquee,"",60),n,sons.clone(),avance.clone(),commun.clone());
        for(int k=0;k<a.jours();k++)for(int i=1;i<6;i++)if(a.instant(k,i)<=a.instant(k,i-1))return null;
        return a;
    }

    /** Ce qui doit sonner : quand, pour quelle prière, et l'heure que l'on annonce. */
    static final class Rappel{
        final long t,pour,fin;final int jour,priere,minute,dans;final String sorte;
        /** « fin » : l'instant où il n'a plus rien à dire. Pour un avertissement, l'heure qu'il annonce ; pour un appel, la fin du temps de la prière. */
        Rappel(long t,long pour,long fin,int jour,int priere,int minute,int dans,String sorte){this.t=t;this.pour=pour;this.fin=fin;this.jour=jour;this.priere=priere;this.minute=minute;this.dans=dans;this.sorte=sorte;}
        boolean appel(){return sorte.equals(APPEL);}
        boolean vrai(long maintenant,long retard){return maintenant<fin&&(!appel()||maintenant<t+retard);}
    }
    /** Les rappels du jour k, sans ordre. Même règle que rappels() de coeur.js. */
    private static void duJour(Annee a,int k,List<Rappel> l){
        for(int p=0;p<5;p++){
            int i=rang(p);long t=a.instant(k,i);
            // Le temps du Fajr finit au lever du soleil, celui de l'Isha au Fajr suivant, les autres à la prière d'après.
            if(!a.sons[p].isEmpty())l.add(new Rappel(t,t,i<5?a.instant(k,i+1):k+1<a.jours()?a.instant(k+1,0):t+RETARD_ANDROID,k,p,a.minute(k,i),0,APPEL));
            if(a.avance[p]>0)l.add(new Rappel(t-a.avance[p]*MIN,t,t,k,p,a.minute(k,i),a.avance[p],AVANT));
            long c=a.commun[p]>0?a.ensemble(k,p):0;
            if(c!=0)l.add(new Rappel(c-a.commun[p]*MIN,c,c,k,p,horloge(c,a.decalage(k,i)),a.commun[p],COMMUN));
        }
    }
    /** Le jour du paquet où tombe cet instant, à un près : assez pour ne pas relire l'année à chaque appel. */
    private static int autour(Annee a,long ms){return (int)Math.floorDiv(ms,86400000L)-a.depart;}
    /** Les rappels dus depuis la dernière fois et encore utiles, du plus ancien au plus récent. */
    static List<Rappel> dus(Annee a,long depuis,long maintenant,long retard){
        List<Rappel> l=new ArrayList<>(),r=new ArrayList<>();
        int m=autour(a,maintenant);
        for(int k=Math.max(0,m-2);k<=Math.min(a.jours()-1,m+2);k++)duJour(a,k,l);
        for(Rappel x:l)if(x.t>depuis&&x.t<=maintenant&&x.vrai(maintenant,retard))r.add(x);
        r.sort((x,y)->Long.compare(x.t,y.t));
        return r;
    }
    /** Un seul avis à la fois : le plus récent, mais un simple avertissement ne prend jamais la place d'un appel qui vient de commencer. */
    static Rappel choisir(List<Rappel> l,long maintenant){
        Rappel r=null;
        for(Rappel x:l)if(r==null||x.appel()||!r.appel()||maintenant>=r.t+RETARD)r=x;
        return r;
    }
    static Rappel suivant(Annee a,long ms){
        List<Rappel> l=new ArrayList<>();Rappel tot=null;
        int m=autour(a,ms);
        for(int k=Math.max(0,m-2);k<a.jours();k++){
            l.clear();duJour(a,k,l);
            for(Rappel x:l)if(x.t>ms&&(tot==null||x.t<tot.t))tot=x;
            // Un rappel part au plus tôt une heure avant sa prière, et une Isha peut passer minuit : deux jours de plus suffisent à trancher.
            if(tot!=null&&k>=tot.jour+2)break;
        }
        return tot;
    }
    /** Les prochains réveils du Fajr, pour un téléphone qui redémarre la nuit et attend encore son code. */
    static List<Rappel> reveils(Annee a,long ms,int n){
        List<Rappel> l=new ArrayList<>();
        if(a.sons[0].equals("reveil"))for(int k=Math.max(0,autour(a,ms)-1);k<a.jours()&&l.size()<n;k++){
            long t=a.instant(k,0);
            if(t>ms)l.add(new Rappel(t,t,a.instant(k,1),k,0,a.minute(k,0),0,APPEL));
        }
        return l;
    }
    /** La prochaine prière : {jour, prière}, ou rien quand l'année est finie. */
    static int[] prochaine(Annee a,long ms){
        for(int k=Math.max(0,autour(a,ms)-2);k<a.jours();k++)for(int p=0;p<5;p++)if(a.instant(k,rang(p))>ms)return new int[]{k,p};
        return null;
    }
    static long finDuPaquet(Annee a){return a.instant(a.jours()-1,5);}

    /* ---- Ce que dit la notification ---- */
    /** Un avertissement livré en retard dit les minutes qui restent vraiment, pas celles que l'on avait demandées. */
    static String titre(Annee a,Rappel r,long maintenant){
        String nom=a.noms[r.priere];
        if(r.appel())return nom+" · "+a.dire(r.jour,r.priere,"≈ ");
        String reste=" dans "+Math.max(1,Math.min(r.dans,(r.pour-maintenant+MIN-1)/MIN))+" min";
        return (!r.sorte.equals(COMMUN)?nom:r.priere==1&&a.jumua&&a.vendredi(r.jour)?"Prière du vendredi":nom+" en commun")+reste;
    }
    static String texte(Annee a,Rappel r,long maintenant){
        String lieu=a.lieu.isEmpty()?"":" · "+a.lieu;
        if(r.sorte.equals(COMMUN))return "À "+heure(r.minute)+(a.mosquee.isEmpty()?lieu:" · "+a.mosquee);
        if(r.sorte.equals(AVANT))return (a.estimee(r.jour,r.priere)?"Vers ":"À ")+heure(r.minute)+lieu;
        long c=a.ensemble(r.jour,r.priere);
        return commence(r.t,maintenant)+lieu+(c>maintenant?" · en commun à "+heure(horloge(c,a.decalage(r.jour,rang(r.priere)))):"");
    }
    static String commence(long t,long maintenant){return maintenant<t+3*MIN?"Le temps commence":"Le temps a commencé";}
    /** Le même, dit d'avance : à l'heure où il sonnera. */
    static String titre(Annee a,Rappel r){return titre(a,r,r.t);}
    static String texte(Annee a,Rappel r){return texte(a,r,r.t);}
}
