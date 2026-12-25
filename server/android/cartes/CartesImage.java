package org.turath.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Prête les cartes à partager, et elles seules, à l'application choisie dans « Envoyer ». Lecture seule. */
public final class CartesImage extends ContentProvider {
    static File dossier(Context c){return new File(c.getCacheDir(),"cartes");}
    static File fichier(Context c,int n){return new File(dossier(c),CartesRegles.nom(n));}
    /** L'adresse d'une carte pour un envoi. Le jeton change à chaque envoi : l'application qui reçoit ne ressort pas une ancienne image de sa mémoire. */
    static Uri adresse(Context c,int n,String jeton){return Uri.parse("content://"+c.getPackageName()+".cartes/"+jeton+"/"+CartesRegles.nom(n));}
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri u){return "image/jpeg";}
    @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{
        int n=CartesRegles.rangDe(u.getLastPathSegment());
        if(!"r".equals(mode)||n==0)throw new FileNotFoundException();
        return ParcelFileDescriptor.open(fichier(getContext(),n),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u,String[] champs,String filtre,String[] valeurs,String ordre){
        // Seuls le nom et le poids sont donnés, dans l'ordre demandé.
        String[] connus={OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        if(champs==null)champs=connus;
        int n=CartesRegles.rangDe(u.getLastPathSegment());
        File f=n==0?null:fichier(getContext(),n);
        String[] noms=new String[champs.length];Object[] valeurs2=new Object[champs.length];int k=0;
        for(String champ:champs){
            if(OpenableColumns.DISPLAY_NAME.equals(champ)){noms[k]=champ;valeurs2[k++]=n==0?null:CartesRegles.nom(n);}
            else if(OpenableColumns.SIZE.equals(champ)){noms[k]=champ;valeurs2[k++]=f==null?null:f.length();}
        }
        MatrixCursor c=new MatrixCursor(java.util.Arrays.copyOf(noms,k),1);
        if(f!=null&&f.isFile())c.addRow(java.util.Arrays.copyOf(valeurs2,k));
        return c;
    }
    @Override public Uri insert(Uri u,ContentValues v){return null;}
    @Override public int update(Uri u,ContentValues v,String f,String[] a){return 0;}
    @Override public int delete(Uri u,String f,String[] a){return 0;}
}
