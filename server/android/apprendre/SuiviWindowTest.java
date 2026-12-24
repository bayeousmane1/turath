package org.turath.app;
import java.util.Arrays;
/** Sans argument : les règles du découpage. Avec un fichier de son brut (16 bits) : la liste des fenêtres, à comparer au laboratoire. */
public class SuiviWindowTest {
    static void ok(boolean b,String m){if(!b)throw new AssertionError(m);}
    static short[] son(int ampleur){short[] x=new short[320];for(int i=0;i<320;i++)x[i]=(short)(i%2==0?ampleur:-ampleur);return x;}
    public static void main(String[] args)throws Exception{
        if(args.length==1){
            byte[] o=java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(args[0]));java.nio.ShortBuffer b=java.nio.ByteBuffer.wrap(o).order(java.nio.ByteOrder.LITTLE_ENDIAN).asShortBuffer();
            SuiviWindow w=new SuiviWindow();short[] t=new short[320];int lu=0;
            while(b.remaining()>=320){b.get(t);lu+=320;ecrire(w.push(t,320),lu);}ecrire(w.finish(),lu);return;
        }
        short[] voix=son(2600),silence=new short[320];SuiviWindow w=new SuiviWindow();
        int partielles=0;AudioWindow.Chunk c=null;
        for(int i=0;i<110;i++){c=w.push(voix,320);if(c!=null){ok(!c.fin&&c.id==0,"partielle");if(++partielles==1)ok(c.samples.length==12800,"premier texte à 0,8 s");}}
        ok(partielles==3,"un texte toutes les 0,6 s");for(int i=0;i<28;i++)c=w.push(silence,320);ok(c!=null&&c.fin&&c.boundary.equals("silence"),"phrase courte : 0,56 s de silence");ok(c.finMs==2760,"heure de fin dans le son");
        for(int i=0;i<60;i++)ok(w.push(silence,320)==null,"rien dans le silence");
        /* Une longue phrase se coupe à une respiration courte, et la suite reprend un peu de contexte. */
        w.clear();for(int i=0;i<360;i++)w.push(voix,320);c=null;for(int i=0;i<13;i++){AudioWindow.Chunk x=w.push(silence,320);if(x!=null&&x.fin)c=x;}
        ok(c!=null&&c.boundary.equals("souffle")&&c.samples.length==373*320&&c.finMs==7460,"coupe à la respiration");
        for(int i=0;i<40&&(c==null||c.fin);i++)c=w.push(voix,320);ok(!c.fin&&c.samples.length==(125+30)*320,"deux secondes et demie de contexte");
        /* Sans respiration : coupe forcée, au point le plus calme. */
        w.clear();c=null;for(int i=0;i<600&&(c==null||!c.fin);i++)c=w.push(i>=520&&i<525?son(900):voix,320);
        ok(c!=null&&c.boundary.equals("limit")&&Math.abs(c.samples.length/320-523)<=1&&c.finMs==c.samples.length/320*20L,"coupe forcée au point calme, datée à la coupe");
        w.clear();for(int i=0;i<20;i++)w.push(voix,320);c=w.finish();ok(c!=null&&c.fin&&c.boundary.equals("stop")&&c.samples.length==6400&&c.finMs==400,"fin demandée");ok(w.finish()==null,"rien de plus");
        /* Des paquets inégaux donnent les mêmes images. */
        w.clear();c=null;for(int i=0;i<95&&c==null;i++)c=w.push(voix,160);ok(c!=null&&c.samples.length==12800,"paquets de 10 ms");
        System.out.println("PASS découpage aux respirations, contexte, coupe au point calme, silence");
    }
    static void ecrire(AudioWindow.Chunk c,int lu){if(c!=null)System.out.println(lu+" "+c.id+" "+c.fin+" "+c.boundary+" "+c.samples.length+" "+somme(c.samples));}
    static long somme(float[] x){long s=0;for(float v:x)s=s*31+Math.round(v*32768);return s;}
}
