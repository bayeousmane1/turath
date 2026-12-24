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

/** « Partager vers TURÂTH » depuis un vocal : l'audio est copié à part, puis l'application s'ouvre sur le Studio,
 *  qui demande sur quelle répétition l'épingler. Seuls des sons sont acceptés, en nombre et en taille limités. */
public final class StudioRecevoir extends Activity {
    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        Intent i=getIntent();
        List<Uri> l=new ArrayList<>();
        if(Intent.ACTION_SEND.equals(i.getAction())){Uri u=i.getParcelableExtra(Intent.EXTRA_STREAM);if(u!=null)l.add(u);}
        else if(Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())){ArrayList<Uri> tous=i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);if(tous!=null)l.addAll(tous);}
        new Thread(()->{
            garder(l);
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
    private int garder(List<Uri> l){
        File d=StudioPont.dossier(this,"recu");
        StudioPont.vider(d);
        JSONArray index=new JSONArray();
        for(Uri u:l){
            if(index.length()>=StudioPont.MAX_FICHIERS)break;
            // Un contenu d'une autre application seulement : ni fichier direct, ni ce que TURÂTH sert lui-même.
            if(!"content".equals(u.getScheme())||u.getAuthority()==null||u.getAuthority().startsWith(getPackageName()))continue;
            String type;
            try{type=getContentResolver().getType(u);}catch(RuntimeException e){continue;}
            if(!StudioRegles.son(type))continue;
            File f=new File(d,index.length()+".bin");
            long total=0;
            try(InputStream in=getContentResolver().openInputStream(u);FileOutputStream out=new FileOutputStream(f)){
                if(in==null)throw new IOException("vide");
                byte[] b=new byte[65536];int k;
                while((k=in.read(b))>0){total+=k;if(total>StudioPont.MAX_RECU)throw new IOException("trop");out.write(b,0,k);}
                if(total==0)throw new IOException("vide");
                index.put(new JSONObject().put("n",index.length()).put("nom",nom(u)).put("type",type).put("octets",total));
            }catch(IOException|JSONException|RuntimeException e){f.delete();}
        }
        try(FileOutputStream out=new FileOutputStream(StudioPont.index(this))){out.write(index.toString().getBytes(StandardCharsets.UTF_8));}catch(IOException ignored){}
        return index.length();
    }
}
