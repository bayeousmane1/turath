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

/** Prête l'affiche du Kamil, et elle seule, à l'application choisie dans « Envoyer ». Lecture seule. */
public final class KamilImage extends ContentProvider {
    static final String NOM="khatm-kamil.png";
    static File fichier(Context c){return new File(c.getCacheDir(),NOM);}
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri u){return "image/png";}
    @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{
        if(!"r".equals(mode)||!NOM.equals(u.getLastPathSegment()))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(fichier(getContext()),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u,String[] champs,String filtre,String[] valeurs,String ordre){
        MatrixCursor c=new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE});
        if(NOM.equals(u.getLastPathSegment()))c.addRow(new Object[]{NOM,fichier(getContext()).length()});
        return c;
    }
    @Override public Uri insert(Uri u,ContentValues v){return null;}
    @Override public int update(Uri u,ContentValues v,String f,String[] a){return 0;}
    @Override public int delete(Uri u,String f,String[] a){return 0;}
}
