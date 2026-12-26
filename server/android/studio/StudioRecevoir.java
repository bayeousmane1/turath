package org.turath.app;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** « Partager vers TURÂTH », depuis WhatsApp ou les fichiers : ce qui est partagé est copié à part, puis l'application s'ouvre.
 *  « Studio » reçoit des sons, et demande sur quelle répétition les épingler. « Ajouter une œuvre » (.OeuvreRecevoir, un autre nom de cet écran)
 *  reçoit des sons et des textes, et les range par œuvre. Rien d'autre n'entre ; le nombre et la taille sont limités. */
public final class StudioRecevoir extends Activity {
    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        Intent i=getIntent();
        List<Uri> l=new ArrayList<>();
        if(Intent.ACTION_SEND.equals(i.getAction())){Uri u=i.getParcelableExtra(Intent.EXTRA_STREAM);if(u!=null)l.add(u);}
        else if(Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())){ArrayList<Uri> tous=i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);if(tous!=null)l.addAll(tous);}
        boolean oeuvre=getComponentName().getClassName().endsWith(".OeuvreRecevoir");
        CharSequence mot=oeuvre&&l.isEmpty()?i.getCharSequenceExtra(Intent.EXTRA_TEXT):null;      // un message, partagé sans fichier
        new Thread(()->{
            garder(l,mot,oeuvre);
            runOnUiThread(()->{
                startActivity(new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));
                finish();
            });
        }).start();
    }
    private String nom(Uri u){
        try(Cursor c=getContentResolver().query(u,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(c!=null&&c.moveToFirst())return StudioRegles.nomSur(c.getString(0));
        }catch(RuntimeException ignored){}
        return StudioRegles.nomSur(u.getLastPathSegment());
    }
    private void garder(List<Uri> l,CharSequence mot,boolean oeuvre){
        File d=StudioPont.dossier(this,"recu");
        StudioPont.vider(d);
        JSONArray index=new JSONArray();
        int n=0;
        long tout=0;
        if(mot!=null&&!mot.toString().trim().isEmpty())try(FileOutputStream out=new FileOutputStream(new File(d,n+".bin"))){
            byte[] b=mot.toString().getBytes(StandardCharsets.UTF_8);
            out.write(b);
            index.put(fiche(n++,"Message partagé.txt","text/plain","texte",b.length,oeuvre));
        }catch(IOException|JSONException ignored){}
        for(Uri u:l){
            // Un contenu d'une autre application seulement : ni fichier direct, ni ce que TURÂTH sert lui-même.
            if(!"content".equals(u.getScheme())||u.getAuthority()==null||u.getAuthority().startsWith(getPackageName()))continue;
            String type,nom=nom(u);
            try{type=getContentResolver().getType(u);}catch(RuntimeException e){continue;}
            String sorte=StudioRegles.sorte(type,nom),refus="".equals(sorte)||!oeuvre&&!"son".equals(sorte)?"sorte":n>=StudioPont.MAX_FICHIERS?"nombre":"";
            File f=new File(d,n+".bin");
            long total=0;
            if(refus.isEmpty()){
                try(InputStream in=getContentResolver().openInputStream(u);FileOutputStream out=new FileOutputStream(f)){
                    if(in==null)throw new IOException("vide");
                    byte[] b=new byte[65536];int k;
                    while((k=in.read(b))>0){total+=k;if(total>StudioPont.MAX_RECU||tout+total>StudioPont.MAX_TOUT){refus="taille";break;}out.write(b,0,k);}
                    if(total==0)refus="lecture";
                }catch(IOException|RuntimeException e){refus="lecture";}
            }
            try{
                if(refus.isEmpty()){index.put(fiche(n++,nom,type,sorte,total,oeuvre));tout+=total;}
                else{f.delete();if(index.length()<2*StudioPont.MAX_FICHIERS)index.put(new JSONObject().put("nom",nom).put("refus",refus).put("oeuvre",oeuvre));}
            }catch(JSONException ignored){}
        }
        try(FileOutputStream out=new FileOutputStream(StudioPont.index(this))){out.write(index.toString().getBytes(StandardCharsets.UTF_8));}catch(IOException ignored){}
    }
    private static JSONObject fiche(int n,String nom,String type,String sorte,long octets,boolean oeuvre)throws JSONException{
        return new JSONObject().put("n",n).put("nom",nom).put("type",type==null?"":type).put("sorte",sorte).put("octets",octets).put("oeuvre",oeuvre);
    }
}
