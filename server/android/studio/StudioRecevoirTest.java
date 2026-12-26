package org.turath.app;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.ComponentName;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

/** « Partager vers TURÂTH » sur un vrai Android 15 : ce qui entre, ce qui est refusé, et ce que la page relit depuis l'accueil. Lancé par kamil/essai/avis.py. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk=35,manifest=Config.NONE)
public class StudioRecevoirTest {
    private static final String ICI="https://appassets.androidplatform.net";
    /** Les fichiers d'une autre application : content://essai.fichiers/<rang>, avec le type et le nom qu'elle en donne. */
    public static final class Autre extends ContentProvider {
        static final List<Object[]> l=new ArrayList<>();
        static Uri mettre(String type,String nom,byte[] b) throws Exception{
            File f=File.createTempFile("autre","");Files.write(f.toPath(),b);l.add(new Object[]{type,nom,f});return Uri.parse("content://essai.fichiers/"+(l.size()-1));
        }
        private Object[] le(Uri u){return l.get(Integer.parseInt(u.getLastPathSegment()));}
        @Override public boolean onCreate(){return true;}
        @Override public String getType(Uri u){return (String)le(u)[0];}
        @Override public Cursor query(Uri u,String[] c,String s,String[] a,String o){MatrixCursor m=new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME});m.addRow(new Object[]{le(u)[1]});return m;}
        @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{return ParcelFileDescriptor.open((File)le(u)[2],ParcelFileDescriptor.MODE_READ_ONLY);}
        @Override public Uri insert(Uri u,ContentValues v){return null;}
        @Override public int delete(Uri u,String s,String[] a){return 0;}
        @Override public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
    }
    private static byte[] octets(String s){return s.getBytes(StandardCharsets.UTF_8);}
    @Before public void preparer(){Autre.l.clear();Robolectric.setupContentProvider(Autre.class,"essai.fichiers");}

    private void attendre(BooleanSupplier fait) throws Exception{
        for(int i=0;i<500&&!fait.getAsBoolean();i++){Thread.sleep(10);shadowOf(Looper.getMainLooper()).idle();}
        assertTrue("rien ne s'est passé",fait.getAsBoolean());
    }
    /** Partage vers « Studio » ou « Ajouter une œuvre ». Rend ce que l'application a noté. */
    private JSONArray partager(String vers,Intent i) throws Exception{
        i.setComponent(new ComponentName(RuntimeEnvironment.getApplication().getPackageName(),"org.turath.app."+vers));
        Activity a=Robolectric.buildActivity(StudioRecevoir.class,i).create().get();
        attendre(a::isFinishing);
        assertEquals("org.turath.app.MainActivity",shadowOf(a).getNextStartedActivity().getComponent().getClassName());
        return StudioPont.recus(a);
    }
    private Intent un(Uri u){return new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM,u);}
    private Intent tous(Uri... l){return new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM,new ArrayList<>(java.util.Arrays.asList(l)));}

    @Test public void uneOeuvreEntiere() throws Exception{
        JSONArray l=partager("OeuvreRecevoir",tous(Autre.mettre("application/octet-stream","Le jardin.srt",octets("1\n")),Autre.mettre("audio/mpeg","Le jardin.mp3",octets("son")),
            Autre.mettre("image/jpeg","photo.jpg",octets("image")),Autre.mettre("text/plain","vide.txt",new byte[0]),Uri.parse("file:///data/data/org.turath.app/databases/x"),
            Uri.parse("content://"+RuntimeEnvironment.getApplication().getPackageName()+".studio/a.wav")));
        assertEquals(l.toString(),4,l.length());
        assertEquals("texte",l.getJSONObject(0).getString("sorte"));assertEquals("Le jardin.srt",l.getJSONObject(0).getString("nom"));assertEquals(0,l.getJSONObject(0).getInt("n"));
        assertEquals("son",l.getJSONObject(1).getString("sorte"));assertEquals(1,l.getJSONObject(1).getInt("n"));assertEquals(3,l.getJSONObject(1).getInt("octets"));
        assertEquals("sorte",l.getJSONObject(2).getString("refus"));assertEquals("photo.jpg",l.getJSONObject(2).getString("nom"));
        assertEquals("lecture",l.getJSONObject(3).getString("refus"));
        for(int k=0;k<4;k++)assertTrue(l.getJSONObject(k).getBoolean("oeuvre"));
    }
    @Test public void unMessage() throws Exception{
        JSONArray l=partager("OeuvreRecevoir",new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_TEXT,"الْوَلَدُ يَفْتَحُ الْبَابَ * يَكْتُبُ الدَّرْسَ"));
        assertEquals(1,l.length());assertEquals("texte",l.getJSONObject(0).getString("sorte"));
        assertEquals("الْوَلَدُ يَفْتَحُ الْبَابَ * يَكْتُبُ الدَّرْسَ",new String(Files.readAllBytes(new File(StudioPont.dossier(RuntimeEnvironment.getApplication(),"recu"),"0.bin").toPath()),StandardCharsets.UTF_8));
        assertEquals("un partage vide n'apporte rien",0,partager("OeuvreRecevoir",new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_TEXT,"  ")).length());
    }
    @Test public void leStudioNePrendQueDesSons() throws Exception{
        JSONArray l=partager("StudioRecevoir",tous(Autre.mettre("audio/ogg","PTT.opus",octets("son")),Autre.mettre("text/plain","poeme.txt",octets("texte"))));
        assertEquals(2,l.length());assertFalse(l.getJSONObject(0).getBoolean("oeuvre"));assertEquals("sorte",l.getJSONObject(1).getString("refus"));
        assertEquals("un message n'est pas un vocal",0,partager("StudioRecevoir",new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_TEXT,"Bonjour")).length());
    }
    @Test public void tropLourdOuTropNombreux() throws Exception{
        Uri gros=Autre.mettre("audio/mpeg","trois heures.mp3",octets("x"));
        try(RandomAccessFile f=new RandomAccessFile((File)Autre.l.get(0)[2],"rw")){f.setLength(StudioPont.MAX_RECU+1);}
        Uri[] u=new Uri[StudioPont.MAX_FICHIERS+2];
        u[0]=gros;for(int k=1;k<u.length;k++)u[k]=Autre.mettre("text/plain",k+".txt",octets("vers "+k));
        JSONArray l=partager("OeuvreRecevoir",tous(u));
        assertEquals(u.length,l.length());
        assertEquals("taille",l.getJSONObject(0).getString("refus"));
        assertEquals(0,l.getJSONObject(1).getInt("n"));assertEquals(StudioPont.MAX_FICHIERS-1,l.getJSONObject(u.length-2).getInt("n"));
        assertEquals("nombre",l.getJSONObject(u.length-1).getString("refus"));
    }
    @Test public void laPageRelitDepuisLAccueil() throws Exception{
        String texte="Titre : Le jardin\n".repeat(30000);
        partager("OeuvreRecevoir",un(Autre.mettre("text/plain","Le jardin.txt",octets(texte))));
        MainActivity app=Robolectric.buildActivity(MainActivity.class).setup().get();
        WebView web=new WebView(app);web.loadUrl(ICI+"/assets/www/index.html#home");
        StudioPont pont=new StudioPont(app,web);pont.install();
        List<String> recus=new ArrayList<>();
        JavaScriptReplyProxy page=new JavaScriptReplyProxy(){@Override public void postMessage(String m){recus.add(m);}};
        java.util.function.Function<String,JSONObject> demander=q->{
            try{int k=recus.size();WebViewCompat.recu.onPostMessage(web,new WebMessageCompat(q),Uri.parse(ICI),true,page);attendre(()->recus.size()>k);return new JSONObject(recus.get(k));}catch(Exception e){throw new AssertionError(e);}
        };
        assertEquals("Le jardin.txt",demander.apply("{\"op\":\"recus\",\"i\":1}").getJSONArray("fichiers").getJSONObject(0).getString("nom"));
        StringBuilder lu=new StringBuilder();
        for(int pos=0;;){
            JSONObject r=demander.apply("{\"op\":\"lire\",\"i\":2,\"n\":0,\"pos\":"+pos+"}");
            byte[] b=Base64.decode(r.getString("d"),Base64.DEFAULT);lu.append(new String(b,StandardCharsets.UTF_8));pos+=b.length;
            if(r.getBoolean("fin"))break;
        }
        assertEquals(texte,lu.toString());
        assertTrue(demander.apply("{\"op\":\"vider\",\"i\":3}").getBoolean("ok"));
        assertEquals(0,StudioPont.recus(app).length());
        // Le micro et l'envoi restent réservés aux écrans du Studio.
        int k=recus.size();
        WebViewCompat.recu.onPostMessage(web,new WebMessageCompat("{\"op\":\"debut\",\"i\":4,\"nom\":\"a.wav\",\"texte\":\"\"}"),Uri.parse(ICI),true,page);
        for(int j=0;j<20;j++){Thread.sleep(10);shadowOf(Looper.getMainLooper()).idle();}
        assertEquals(k,recus.size());
        pont.close();
    }
}
