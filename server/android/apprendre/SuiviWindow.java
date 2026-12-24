package org.turath.app;
import java.util.Arrays;
/** Le découpage du son pour l'Apprentissage : il coupe aux respirations plutôt qu'au milieu d'un mot, et redonne un peu de ce qui précède à la fenêtre suivante.
 *  Chaque fenêtre porte l'heure exacte de sa fin dans le son (finMs), pour dater les mots sans dépendre de la vitesse de l'appareil.
 *  Mesuré sur 50 récitations réelles (lab/ecoute-mesure.py, « souffle-2.5 »). Le Direct garde son propre découpage. */
public final class SuiviWindow extends AudioWindow {
    static final int IMAGES=MAX/FRAME, CONTEXTE=125, VOIX=12, AMORCE=PRE/FRAME;
    private final float[] sons=new float[MAX],trame=new float[FRAME]; private final double[] force=new double[IMAGES];
    private final float[][] amorce=new float[AMORCE][]; private int amorces=0;
    private int n=0,rempli=0,calme=0,voix=0,neuf=0,suivante=FIRST/FRAME,numero=0; private long images=0; private double bruit=.002;
    @Override public Chunk push(short[] buf,int len){
        if(len<1||len>FRAME||len>buf.length)throw new IllegalArgumentException("frame");
        Chunk sortie=null;
        for(int i=0;i<len;i++){trame[rempli++]=buf[i]/32768f;if(rempli==FRAME){rempli=0;Chunk c=image();if(c!=null)sortie=c;}}
        return sortie;
    }
    /** Une image de 20 ms. */
    private Chunk image(){
        images++;double e=0;for(float x:trame)e+=(double)x*x;double r=Math.sqrt(e/FRAME);boolean parole=r>Math.max(.004,Math.min(.025,bruit*(n>0?1.9:3.0)));
        if(!parole&&n==0){bruit=.97*bruit+.03*Math.min(.025,r);if(amorces==AMORCE){float[] a=amorce[0];System.arraycopy(amorce,1,amorce,0,AMORCE-1);amorce[AMORCE-1]=a;amorces--;}if(amorce[amorces]==null)amorce[amorces]=new float[FRAME];System.arraycopy(trame,0,amorce[amorces++],0,FRAME);return null;}
        if(n==0){for(int i=0;i<amorces;i++){System.arraycopy(amorce[i],0,sons,i*FRAME,FRAME);force[i]=0;}n=amorces;effacerAmorce();}
        System.arraycopy(trame,0,sons,n*FRAME,FRAME);force[n++]=r;neuf++;calme=parole?0:calme+1;if(parole)voix++;
        int exige=neuf<200?28:neuf<350?20:13;
        if(calme>=exige||n>=IMAGES){
            boolean contrainte=calme<exige;int coupe=contrainte?plusCalme():n;Chunk c=null;
            boolean souffle=!contrainte&&calme<28&&voix>=VOIX;
            if(voix>=VOIX){c=new Chunk(Arrays.copyOf(sons,coupe*FRAME),true,numero++,contrainte?"limit":calme>=28?"silence":"souffle");c.finMs=(images-(n-coupe))*20;}
            if(contrainte||souffle){
                int d=Math.max(0,coupe-CONTEXTE);neuf=n-coupe;voix=contrainte?neuf:0;if(contrainte)calme=0;
                System.arraycopy(sons,d*FRAME,sons,0,(n-d)*FRAME);System.arraycopy(force,d,force,0,n-d);n-=d;Arrays.fill(sons,n*FRAME,MAX,0);suivante=n+STEP/FRAME;
            }else vider();
            return c;
        }
        if(n>=suivante&&voix>=VOIX){suivante=n+STEP/FRAME;Chunk c=new Chunk(Arrays.copyOf(sons,n*FRAME),false,numero,"partial");c.finMs=images*20;return c;}
        return null;
    }
    /** Sans respiration depuis douze secondes : la coupe se fait au point le plus calme des trois dernières, jamais tout au bord. */
    private int plusCalme(){
        int a=Math.max(n-160,n-neuf+10),ou=a;double min=Double.MAX_VALUE;
        for(int i=a;i<n-12;i++){double s=0;for(int j=Math.max(0,i-2);j<=Math.min(n-1,i+2);j++)s+=force[j];if(s<min){min=s;ou=i;}}
        return ou+1;
    }
    @Override public Chunk finish(){Chunk c=n>0&&voix>=VOIX?new Chunk(Arrays.copyOf(sons,n*FRAME),true,numero++,"stop"):null;if(c!=null)c.finMs=images*20;vider();return c;}
    private void vider(){Arrays.fill(sons,0);n=calme=voix=neuf=0;suivante=FIRST/FRAME;}
    private void effacerAmorce(){for(float[] a:amorce)if(a!=null)Arrays.fill(a,0);amorces=0;}
    @Override public void clear(){vider();effacerAmorce();Arrays.fill(trame,0);rempli=0;images=0;bruit=.002;}
}
