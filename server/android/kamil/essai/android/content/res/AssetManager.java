package android.content.res;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

/** Pour l'essai hors d'Android : les fichiers du paquet sont lus dans docs/k. */
public final class AssetManager {
    private final String dossier;
    public AssetManager(String dossier){this.dossier=dossier;}
    public InputStream open(String nom) throws IOException{return new FileInputStream(dossier+"/"+nom.substring("www/kamil/site/".length()));}
}
