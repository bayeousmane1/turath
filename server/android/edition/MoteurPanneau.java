package org.turath.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Quand le moteur web du téléphone est trop ancien pour la page, un panneau le dit et mène à sa mise à jour, au lieu d'un écran figé sur « Ouverture… ». */
final class MoteurPanneau {
    /** La personne a choisi d'ouvrir quand même : on ne le lui redemande plus tant que l'application reste ouverte. */
    private static boolean accepte;

    private MoteurPanneau() {}

    /** Vrai si le panneau est montré : la page n'est alors ouverte, par « ouvrir », que si la personne choisit de continuer. */
    static boolean montrer(Activity a, FrameLayout racine, Runnable ouvrir) {
        if (accepte) return false;
        PackageInfo moteur;
        try { moteur = WebView.getCurrentWebViewPackage(); } catch (RuntimeException e) { return false; }
        if (moteur == null || MoteurRegles.suffit(moteur.versionName)) return false;
        // Le nom que le Play Store montre pour ce composant : « Android System WebView » le plus souvent, « Chrome » sur Android 8 et 9.
        String nom = null;
        try { CharSequence lu = a.getPackageManager().getApplicationLabel(moteur.applicationInfo); if (lu != null) nom = lu.toString().trim(); } catch (RuntimeException e) { nom = null; }
        if (nom == null || nom.isEmpty()) nom = "Android System WebView";
        final String paquet = moteur.packageName, composant = nom;
        float d = a.getResources().getDisplayMetrics().density;
        int marge = Math.round(24 * d), pas = Math.round(14 * d);

        LinearLayout boite = new LinearLayout(a);
        boite.setOrientation(LinearLayout.VERTICAL);
        boite.setGravity(Gravity.CENTER_HORIZONTAL);
        boite.setPadding(marge, marge * 2, marge, marge);

        TextView titre = texte(a, "Une mise à jour gratuite est nécessaire", 24, 0xfff3dca0);
        titre.setGravity(Gravity.CENTER);
        boite.addView(titre, large(0));
        boite.addView(texte(a, "TURÂTH s’affiche grâce à un composant d’Android, « " + composant + " ». Sur ce téléphone, il est trop ancien pour ouvrir l’application.", 17, 0xfffaf3e6), large(pas));
        boite.addView(texte(a, "Touche « Mettre à jour » : le Play Store s’ouvre sur ce composant. Mets-le à jour, puis reviens ici.", 17, 0xfffaf3e6), large(pas));
        boite.addView(texte(a, "Le téléchargement est assez gros : préfère le Wi-Fi.", 15, 0xffb9c9c0), large(pas));

        Button maj = bouton(a, "Mettre à jour", 0xffe9c877, 0xff10231c);
        maj.setOnClickListener(v -> {
            try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + paquet))); }
            catch (RuntimeException sansMagasin) {
                try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + paquet))); }
                catch (RuntimeException rien) { Toast.makeText(a, "Ouvre le Play Store, puis cherche « " + composant + " ».", Toast.LENGTH_LONG).show(); }
            }
        });
        boite.addView(maj, large(marge));
        Button fait = bouton(a, "C’est fait : rouvrir TURÂTH", 0xff1d5a4a, 0xfffaf3e6);
        fait.setOnClickListener(v -> a.recreate());
        boite.addView(fait, large(pas));
        Button passer = bouton(a, "Continuer quand même", 0x00000000, 0xffb9c9c0);
        boite.addView(passer, large(pas));

        ScrollView page = new ScrollView(a);
        passer.setOnClickListener(v -> { accepte = true; racine.removeView(page); ouvrir.run(); });
        page.setFillViewport(true);
        page.setBackgroundColor(0xff0a352f);
        page.setClickable(true);
        page.addView(boite, new FrameLayout.LayoutParams(-1, -2));
        racine.addView(page, new FrameLayout.LayoutParams(-1, -1));
        return true;
    }

    private static TextView texte(Activity a, String t, int taille, int couleur) {
        TextView v = new TextView(a);
        v.setText(t);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, taille);
        v.setTextColor(couleur);
        v.setLineSpacing(0, 1.25f);
        return v;
    }

    private static Button bouton(Activity a, String t, int fond, int couleur) {
        Button b = new Button(a);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        b.setTextColor(couleur);
        b.setBackgroundColor(fond);
        b.setMinHeight(Math.round(52 * a.getResources().getDisplayMetrics().density));
        return b;
    }

    private static LinearLayout.LayoutParams large(int haut) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = haut;
        return p;
    }
}
