import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

// Run on the host JDK, against the 160 dpi emulator's fresh-install screenshots.
// A WebView paint error can repeat a cover even when there is only one accessible link.
class HomePaintTest {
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
        boolean ok = banner >= 45;
        System.out.printf("%s %dx%d Direct=%d", file.getName(), width, height, banner);
        if (width == 800 || width == 960) {
            // Both cards are fully visible on these portrait tablets. At 960 dp
            // a sidebar shifts the columns. Ignore shadows, icons and short text.
            int[] columns = width == 800 ? new int[]{40, 416} : new int[]{270, 608};
            int span = width == 800 ? 88 : 105;
            int end = width == 800 ? 1178 : 1460;
            for (int left : columns) {
                int cover = darkRows(image, left, left + span, 690, 936);
                int below = darkRows(image, left, left + span, 936, end);
                System.out.printf(" cover=%d below=%d", cover, below);
                ok &= cover >= 75 && below <= 10;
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
