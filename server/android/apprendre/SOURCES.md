
## Apprentissage

- **Texte Hafs** : celui de l'application (Tanzil, voir plus haut). **Texte Warsh** : celui du Khatm Kamil (Complexe du Roi Fahd), regroupé dans la numérotation à 6 236 versets par `apprendre/warsh.py` ; `apprendre/coupes.json` ne contient que des nombres de mots (77 427 au total), aucun texte.
- **Écoute de la récitation** : le modèle de reconnaissance déjà embarqué pour le Direct (voir « Reconnaissance locale »). Le son est traité sur l'appareil, n'est ni gardé ni envoyé ; seules les lettres reconnues servent, le temps de la séance. Le découpage du son aux respirations (`SuiviWindow.java`) et le suivi des mots (`oreille.js`) ont été réglés sur cinquante récitations réelles : `lab/ecoute-mesure.py`.
- **Ce que l'écoute vérifie** : les mots récités, leur ordre, les arrêts et les reprises. Elle ne juge ni le tajwîd ni les voyelles, et ne remplace pas un maître.
- **Récitants à écouter**, un fichier par verset, lus en ligne et jamais copiés dans l'application : en Hafs, Minshawi, al-Afasy, Abdul Basit, ash-Shatri, as-Sudais, ar-Rifai et ash-Shuraym, servis par `verses.quran.foundation` ; en Warsh, Ibrahim ad-Dosary, Yassin al-Jazairi et Abdul Basit, servis par `everyayah.com/data/warsh/`. Ce sont les deux seules adresses de la rubrique ; l'application n'y envoie rien d'autre que la demande du fichier.
- **Calendrier des révisions** : `apprendre/memoire.js`. Pour chaque verset, quatre nombres restent sur l'appareil (la tenue en jours, le dernier jour, le nombre de fois, les mots fragiles).
