package org.turath.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Prête à l'application choisie dans « Envoyer » le fichier que le Studio vient de préparer, et lui seul. Lecture seule. */
public final class StudioFichier extends ContentProvider {
    private File fichier(Uri u) throws FileNotFoundException{
        String n=u.getLastPathSegment();
        if(!StudioRegles.bonNom(n)||u.getPathSegments().size()!=1)throw new FileNotFoundException();
        File f=new File(StudioPont.dossier(getContext(),"envoi"),n);
        if(!f.isFile())throw new FileNotFoundException();
        return f;
    }
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri u){String n=u.getLastPathSegment();return StudioRegles.bonNom(n)?StudioRegles.typeDe(n):null;}
    @Override public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException{
        if(!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(fichier(u),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u,String[] champs,String filtre,String[] valeurs,String ordre){
        MatrixCursor c=new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE});
        try{File f=fichier(u);c.addRow(new Object[]{f.getName(),f.length()});}catch(FileNotFoundException ignored){}
        return c;
    }
    @Override public Uri insert(Uri u,ContentValues v){return null;}
    @Override public int update(Uri u,ContentValues v,String f,String[] a){return 0;}
    @Override public int delete(Uri u,String f,String[] a){return 0;}
}
