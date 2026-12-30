
## Apprentissage

- **Texte Hafs** : celui de l'application (Tanzil, voir plus haut). **Texte Warsh** : celui du Khatm Kamil (Complexe du Roi Fahd), regroupé dans la numérotation à 6 236 versets par `apprendre/warsh.py` ; `apprendre/coupes.json` ne contient que des nombres de mots (77 427 au total), aucun texte.
- **Écoute de la récitation** : le modèle de reconnaissance déjà embarqué pour le Direct (voir « Reconnaissance locale »). Le son est traité sur l'appareil, n'est ni gardé ni envoyé ; seules les lettres reconnues servent, le temps de la séance. Le découpage du son aux respirations (`SuiviWindow.java`) et le suivi des mots (`oreille.js`) ont été réglés sur cinquante récitations réelles : `lab/ecoute-mesure.py`.
- **Ce que l'écoute vérifie** : les mots récités, leur ordre, les arrêts et les reprises. Elle ne juge ni le tajwîd ni les voyelles, et ne remplace pas un maître.
- **Récitants à écouter**, un fichier par verset, lus en ligne et jamais copiés dans l'application : 44 voix, 41 en Hafs et 3 en Warsh, nommées une à une dans `recitants/voix.json`. Elles sont servies par `verses.quran.foundation` et `everyayah.com/data/`. S'y ajoutent celles que l'administrateur publie dans `turath-coran-audio`, avec la source et l'accord de chacune. L'application n'envoie à ces adresses que la demande du fichier.
- **Calendrier des révisions** : `apprendre/memoire.js`. Pour chaque verset, quatre nombres restent sur l'appareil (la tenue en jours, le dernier jour, le nombre de fois, les mots fragiles).
