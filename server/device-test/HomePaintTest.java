import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

/** L'accueil peint une seule fois : sur l'émulateur, après un démarrage à froid ou un changement de taille, WebView a déjà recopié des carreaux de l'écran plus bas, alors que l'arbre d'accessibilité restait juste. */
class HomePaintTest {
    // Les carreaux mesurent 256, 320 ou 384 pixels, avec un bord d'un pixel de chaque côté.
    private static final int[] CARREAUX = {254, 318, 382};

    private static int ecart(int a, int b) {
        return Math.max(Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)), Math.max(Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs((a & 255) - (b & 255))));
    }

    /** Le plus grand nombre de coins contrastés retrouvés à l'identique un carreau plus haut. Les aplats, les filets, les barres du système et le menu fixe ne comptent pas. */
    private static int coinsRepetes(BufferedImage image) {
        int l = image.getWidth(), h = image.getHeight(), pire = 0;
        int[] p = image.getRGB(0, 0, l, h, null, 0, l), trouves = new int[CARREAUX.length];
        boolean[] coin = new boolean[p.length];
        for (int y = 27; y < h - 41; y++) {
            for (int x = l > 900 ? 226 : 9; x < l - 9; x++) {
                int i = y * l + x;
                if (ecart(p[i - 1], p[i + 1]) <= 28 || ecart(p[i - l], p[i + l]) <= 28) continue;
                coin[i] = true;
                for (int j = 0; j < CARREAUX.length; j++) {
                    int avant = i - CARREAUX[j] * l;
                    if (avant >= 0 && coin[avant] && ecart(p[i], p[avant]) < 4) pire = Math.max(pire, ++trouves[j]);
                }
            }
        }
        return pire;
    }

    public static void main(String[] fichiers) throws Exception {
        if (fichiers.length == 0) throw new IllegalArgumentException("Donner les captures de l'accueil");
        boolean juste = true;
        for (String f : fichiers) {
            BufferedImage image = ImageIO.read(new File(f));
            int n = coinsRepetes(image);
            // Un accueil bien peint en compte moins de vingt, un accueil abîmé plus de mille cinq cents.
            System.out.printf("%s %dx%d : %d coins répétés%n", new File(f).getName(), image.getWidth(), image.getHeight(), n);
            juste &= n < 500;
        }
        if (!juste) throw new AssertionError("Des morceaux de l'accueil sont peints deux fois : regarder les captures.");
    }
}
