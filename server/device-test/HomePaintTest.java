import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

// Run on the host JDK, against the 160 dpi emulator's fresh-install screenshots.
// A WebView paint error can repeat a cover even when there is only one accessible link.
class HomePaintTest {
    private static int difference(int a, int b) {
        int red = Math.abs(((a >> 16) & 255) - ((b >> 16) & 255));
        int green = Math.abs(((a >> 8) & 255) - ((b >> 8) & 255));
        int blue = Math.abs((a & 255) - (b & 255));
        return Math.max(red, Math.max(green, blue));
    }

    // On the phone and larger tablet, fragments of the header or artwork
    // could reappear lower down even while the two covers looked correct.
    // Compare high-contrast corners, excluding flat backgrounds, straight
    // rules, the system bars and the fixed sidebar. The observed offsets
    // are 256, 320 and 384 pixel tiles with a one-pixel border on each side.
    private static int repeatedCorners(BufferedImage image) {
        int w = image.getWidth(), h = image.getHeight(), worst = 0;
        int[] pixels = image.getRGB(0, 0, w, h, null, 0, w);
        boolean[] corner = new boolean[pixels.length];
        int[] offsets = {254, 318, 382};
        int[] matches = new int[offsets.length];
        for (int y = 27; y < h - 41; y++) {
            for (int x = w > 900 ? 226 : 9; x < w - 9; x++) {
                int i = y * w + x;
                if (difference(pixels[i - 1], pixels[i + 1]) <= 28 ||
                    difference(pixels[i - w], pixels[i + w]) <= 28) continue;
                corner[i] = true;
                for (int j = 0; j < offsets.length; j++) {
                    int previous = i - offsets[j] * w;
                    if (previous >= 0 && corner[previous] && difference(pixels[i], pixels[previous]) < 4)
                        worst = Math.max(worst, ++matches[j]);
                }
            }
        }
        return worst;
    }

    private static int darkRows(BufferedImage image, int left, int right, int top, int bottom) {
        int count = 0;
        for (int y = top; y < bottom; y++) {
            int dark = 0;
            for (int x = left; x < right; x++) {
                int rgb = image.getRGB(x, y);
                int r = (rgb >> 16) & 255, g = (rgb >> 8) & 255, b = rgb & 255;
                // The green banner and blue/green covers stand out against ivory.
                if (r < 65 && g - r > 22 && b - r > 14) dark++;
            }
            if (dark * 3 > right - left) count++;
        }
        return count;
    }

    private static boolean check(File file) throws Exception {
        BufferedImage image = ImageIO.read(file);
        int width = image.getWidth(), height = image.getHeight();
        // Between the Direct caption and the play icon on all four layouts.
        // Leave room for status bars and minor font differences.
        int banner = darkRows(image, width * 72 / 100, width * 76 / 100, 535, 735);
        int repeats = repeatedCorners(image);
        // Clean reference frames had <20 matches, faulty frames had >1,500.
        boolean ok = banner >= 45 && repeats < 500;
        System.out.printf("%s %dx%d Direct=%d repeatedCorners=%d", file.getName(), width, height, banner, repeats);
        if (width == 800 || width == 960) {
            // Both cards are fully visible on these portrait tablets. At 960 dp
            // a sidebar shifts the columns. Ignore shadows, icons and short text.
            int[] columns = width == 800 ? new int[]{40, 416} : new int[]{270, 608};
            int span = width == 800 ? 88 : 105;
            int end = width == 800 ? 1178 : 1460;
            for (int left : columns) {
                // The studio row and wrapping move the first cover vertically.
                // Find its top by density and count everything outside a single
                // cover, including fragments immediately above or below it.
                int top = 730;
                while (top < 900 && darkRows(image, left, left + span, top, top + 10) < 8) top++;
                int bottom = top + (width == 800 ? 106 : 124);
                int cover = darkRows(image, left, left + span, top, bottom);
                int extra = darkRows(image, left, left + span, 690, top)
                        + darkRows(image, left, left + span, bottom, end);
                System.out.printf(" top=%d cover=%d extra=%d", top, cover, extra);
                ok &= top < 900 && cover >= 75 && extra <= 10;
            }
        }
        System.out.println(ok ? " PASS" : " FAIL");
        return ok;
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) throw new IllegalArgumentException("Expected home screenshots");
        boolean ok = true;
        for (String file : args) ok &= check(new File(file));
        if (!ok) throw new AssertionError("Inspect Direct background and manuscript covers in the home screenshots");
    }
}
