package org.turath.app;

/** Le moteur web du téléphone (« Android System WebView ») : sa version, et si elle suffit à afficher la page. Sans Android, pour s'essayer seul. */
final class MoteurRegles {
    /** En dessous, la page ne s'ouvre pas (avant 98) ou s'affiche abîmée (mise en page, avant 105 puis 108). 109 est la plus ancienne version essayée
     *  où tout s'affiche bien. Le même nombre que dans garde.js. */
    static final int PLANCHER = 109;

    private MoteurRegles() {}

    /** « 113.0.5672.136 » donne 113. Zéro quand la version ne se lit pas. */
    static int majeure(String version) {
        if (version == null) return 0;
        String v = version.trim();
        int i = 0, n = 0;
        while (i < v.length() && i < 4 && v.charAt(i) >= '0' && v.charAt(i) <= '9') n = n * 10 + (v.charAt(i++) - '0');
        return i == 0 || (i < v.length() && v.charAt(i) != '.') ? 0 : n;
    }

    /** Une version illisible ne bloque personne : la page dit elle-même quand elle ne peut pas s'ouvrir. */
    static boolean suffit(String version) {
        int m = majeure(version);
        return m == 0 || m >= PLANCHER;
    }
}
