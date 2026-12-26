# Direction de la Qibla

Onglet **Qibla** de la barre du bas, ou menu latéral. Tout est calculé sur l'appareil, sans connexion et sans service extérieur.

## Quatre vues

| Vue | Ce qu'elle fait | Ce qu'il lui faut |
|---|---|---|
| **Boussole** | L'aiguille montre la Kaaba, l'appareil vibre quand il est aligné. Le soleil ou la lune sont dessinés sur le cadran pour vérifier d'un coup d'œil. | Magnétomètre |
| **Ciel** | Cadran solaire avec un stylo, lune, étoile Polaire et étoiles brillantes, moments du jour où le soleil est dans l'axe, et les jours où il passe à la verticale de la Kaaba (*raṣd al-qibla*). | Rien, sauf le ciel |
| **Carte** | Carte centrée sur soi : la ligne droite vers la Kaaba y est la vraie direction, avec les villes proches de cette ligne. | Rien |
| **Vue RA** | La Kaaba et le chemin affichés sur l'image de la caméra. Sans caméra, la même vue est dessinée. | Gyroscope, caméra facultative |

## Ce qui rend la direction juste

1. **Géodésie.** Direction initiale du grand cercle vers la Kaaba, distance sur l'ellipsoïde WGS 84.
2. **Nord vrai.** La boussole indique le nord magnétique. L'écart local (déclinaison) est calculé avec le World Magnetic Model 2025. À Dakar il vaut près de 6° vers l'ouest.
3. **Contrôle du champ.** La force du champ mesuré est comparée à celle attendue à cet endroit. Un écart signale un métal ou un aimant tout proche : la précision affichée baisse et l'écran dit pourquoi.
4. **Calage.** On peut se passer de l'aimant : viser le soleil ou la lune, poser l'ombre d'un stylo sur la ligne, ou marcher 30 mètres tout droit avec le GPS. Le gyroscope garde ensuite la direction. Ce calage vieillit : après un moment, l'écran revient à la boussole et le dit.
5. **Précision affichée.** Elle combine l'erreur du capteur, celle du champ et celle de la position. Après un calage, l'âge du calage remplace les deux premières. *Optimale* jusqu'à 5,5°, *Bonne* jusqu'à 10°, *Moyenne* jusqu'à 18°, *Faible* au-delà.

## Vie privée

La position et l'image de la caméra restent sur l'appareil. Android demande l'autorisation au moment où l'on s'en sert. Un refus n'empêche rien : on choisit sa ville dans une liste de 35 593 lieux, ou on entre des coordonnées. Les capteurs, le GPS et la caméra s'arrêtent dès que l'on quitte la page.

## Vérifications

- `server/android/qibla/references.json` : 50 points de référence produits par des bibliothèques indépendantes (GeographicLib, pygeomag, PyEphem).
- `server/android/qibla/qibla.test.cjs` : géodésie, champ magnétique, soleil, lune, planètes, étoiles, orientation, calages, marche, recherche de lieux.
- `server/android/qibla/check_qibla.py` : parcours complet dans la page livrée, avec des capteurs simulés, à 360, 393, 800 et 1280 px.

Écart maximal constaté sur 1 510 points au hasard : moins de 0,001° pour la direction, 5 m pour la distance, 0,02° pour le soleil et 0,03° pour la lune.

**Non vérifié ici :** la boussole, le GPS et la caméra d'un vrai appareil. Leur qualité varie d'un modèle à l'autre, d'où la précision affichée et les vérifications par le soleil.

## Limites

- La direction suivie est celle du grand cercle, le plus court chemin. L'application donne une direction et sa précision ; elle ne tranche aucune question de pratique religieuse.
- Une boussole d'appareil se trompe facilement de quelques degrés. Une coque aimantée, une voiture ou du béton armé peuvent la dévier de plusieurs dizaines de degrés.
- Ne jamais regarder le soleil en face, ni à l'œil nu ni à travers l'écran : l'ombre suffit.

Sources et licences : `server/android/qibla/SOURCES.md`.
