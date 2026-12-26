# Cartes à partager

Un verset, un vers d'un de tes textes ou une étape de vie du Patrimoine devient une image soignée, prête pour un statut WhatsApp, une story ou un message. L'image est fabriquée sur ton appareil.

## Où les trouver

- **Coran.** Le bouton d'envoi, sous chaque verset, ouvre « Partager en image ».
- **Livres.** Touche le numéro d'un passage, puis « En image ».
- **Khassaïdes et œuvres.** Touche « … » à côté d'un vers, puis « En image ».
- **Qaṣâ'id des Cheikhs.** Le vers en cours porte un bouton de partage.
- **Patrimoine Soufi.** Chaque étape de vie a son bouton « En image ».
- **Heures de prière.** Le jour, le mois ou le Ramadan, au nom d'une mosquée ou d'un dahira : la même feuille, avec ses propres formats et quatre ciels (voir [Heures de prière](PRIERES.md)).

La feuille montre la vraie carte, en plus petit. Pour le Coran, les livres et les œuvres, « Envoyer le texte seul » garde l'ancien envoi en texte.

## Ce que tu choisis

- **Format.** Statut (1080 × 1920, pour WhatsApp et les stories), Portrait (1080 × 1350) ou Carré (1080 × 1080).
- **Couleurs.** Émeraude, Nuit ou Ivoire.
- **Traduction.** Avec ou sans. Sans elle, l'arabe prend toute la place.

Tes choix sont gardés sur l'appareil pour la fois suivante.

- **Envoyer** ouvre la liste des applications d'Android, avec l'image et une courte légende.
- **Enregistrer** range l'image dans ta galerie, dossier Images/TURATH.

## Ce que la carte respecte

- **Le texte n'est jamais retouché.** Le verset est écrit tel qu'il est dans l'application, avec sa police, son numéro dans le signe de fin de verset et le nom de la sourate.
- **Le texte n'est jamais coupé.** Un texte court tient sur une carte, en grand. Un texte long passe sur plusieurs cartes numérotées (« 1 / 8 »), remplies de façon égale. Au-delà de dix cartes, ou si un mot est plus large que la carte, la carte n'est pas faite et l'envoi du texte est proposé.
- **Les signes restent à leur place.** Une marque de pause ou un numéro de verset ne commence jamais une ligne.
- **Un vers garde ses lignes** tant que la taille reste lisible. Un passage d'une seule ligne est replié en lignes égales.
- **La traduction est signée.** « Traduction du sens : Muhammad Hamidullah » figure sur chaque carte qui la porte.
- **Aucun portrait.** Les cartes du Patrimoine reprennent l'illustration du lieu.
- **Une signature discrète**, « TURÂTH », en bas de chaque carte. Le format Statut laisse libres le haut et le bas de l'image, là où WhatsApp pose ses propres boutons.

## Vie privée

Rien ne quitte l'appareil avant que tu choisisses une application dans « Envoyer ». L'application choisie ne peut lire que ces images, et rien d'autre. Les cartes en attente restent dans le cache privé de TURÂTH et sont remplacées à l'envoi suivant. « Enregistrer » ne demande aucune autorisation.

## Limites connues

- Sur Android 8 et 9, « Enregistrer » n'existe pas : touche « Envoyer », puis choisis ta galerie.
- L'envoi vers un statut WhatsApp ou une story Instagram et l'enregistrement dans la galerie n'ont pas été essayés sur de vrais appareils.
- Les textes arabes de tes livres et de tes œuvres sont dessinés avec la police arabe de ton appareil : leur allure peut changer d'un téléphone à l'autre. Le Coran, lui, a toujours la même police.
- La traduction de Muhammad Hamidullah est reprise pour un usage non commercial. Ce point est à régler avant toute offre payante.
- Les résumés de l'Explication ne se partagent pas encore en image.

## Vérifications

- `cartes.test.cjs` : rien n'est perdu ni coupé, les lignes sont égales, les signes de pause ne commencent pas une ligne, un long texte passe sur plusieurs cartes ou rétrécit avant d'être refusé, 300 textes au hasard.
- `check_cartes.py` : la feuille dans un navigateur à 360, 393, 800 et 1280 px, dans les trois thèmes, depuis le Coran (verset court et verset le plus long), un livre, une œuvre et une étape ; formats, couleurs, envoi, enregistrement, refus, retour arrière.
- `CartesReglesTest.java` : seules des images JPEG entières, de dix cartes au plus, depuis un écran de lecture.
