import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.util.Base64;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;

/** Les captures, réduites et écrites en toutes lettres dans le journal : elles se relisent sans télécharger l'archive. */
class Vues {
    private static final int LIGNE = 4000;

    public static void main(String[] noms) throws IOException {
        ImageWriter ecrit = ImageIO.getImageWritersByFormatName("jpg").next();
        ImageWriteParam choix = ecrit.getDefaultWriteParam();
        choix.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
        choix.setCompressionQuality(.6f);
        for (String nom : noms) {
            BufferedImage entiere = ImageIO.read(new File(nom));
            int l = entiere.getWidth() * 2 / 3, h = entiere.getHeight() * 2 / 3;
            BufferedImage petite = new BufferedImage(l, h, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = petite.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(entiere, 0, 0, l, h, null);
            g.dispose();
            ByteArrayOutputStream octets = new ByteArrayOutputStream();
            try (var sortie = ImageIO.createImageOutputStream(octets)) {
                ecrit.setOutput(sortie);
                ecrit.write(null, new IIOImage(petite, null, null), choix);
            }
            String lettres = Base64.getEncoder().encodeToString(octets.toByteArray());
            for (int i = 0; i < lettres.length(); i += LIGNE) System.out.println("VUE " + new File(nom).getName() + " " + lettres.substring(i, Math.min(lettres.length(), i + LIGNE)));
        }
    }
}
