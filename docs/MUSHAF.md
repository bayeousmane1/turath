# Mushaf Warsh, page par page

Lire le Coran sur les pages d'un mushaf imprimé, en Warsh, avec chaque verset sous le doigt. L'écran s'ouvre par **Coran › Mushaf Warsh**.

L'application ne contient aucune page : elle lit les livrets que l'utilisateur ajoute lui-même, un par juz, et les garde sur son appareil. Rien n'est envoyé.

## Ajouter des livrets

1. Enregistrer les fichiers reçus (`mushaf-warsh-01.zip` à `mushaf-warsh-30.zip`) sur l'appareil, sans les ouvrir.
2. Dans **Mushaf Warsh**, toucher **Ajouter des livrets** et choisir un ou plusieurs fichiers.
3. Un livret pèse environ 2 Mo. Ajouter de nouveau le même juz remplace l'ancien livret ; les signets et la page atteinte sont gardés.

Un fichier abîmé ou étranger est refusé avec un message clair. L'empreinte des images est contrôlée avant tout rangement.

## Lire

| Geste | Effet |
|---|---|
| Balayer vers la droite, ou toucher le bord gauche | Page suivante |
| Toucher le milieu de la page | Montrer ou cacher les commandes |
| Toucher le numéro d'un verset, ou appuyer longuement sur son texte | Traduction, explication, note, copie |
| Écarter deux doigts, ou toucher deux fois | Agrandir |

- Trois teintes : Papier, Blanc et Nuit. L'encre est rangée seule, sans fond : elle change de couleur sans jamais être redessinée.
- Écran large : deux pages côte à côte, comme un livre ouvert. Téléphone couché : la page prend toute la largeur et défile.
- Recherche par sourate, page ou verset ; signets ; reprise à la dernière page ; écran allumé pendant la lecture.
- **Khatm Kamil** : une part en Warsh s'ouvre aussi sur la page du mushaf. Son dernier verset est cerclé, et un bouton ramène à la part pour la terminer.

## Comment chaque verset est placé

`server/android/mushaf/paquet.py` transforme un livret scanné en livret lisible par l'application.

1. **Cadre et lignes.** Le cadre, les lignes, les bandeaux de titre, les médaillons et les cercles numérotés sont repérés sur l'image.
2. **Versets.** Les cercles sont rangés de droite à gauche et de haut en bas, puis reliés aux versets du Coran.
3. **Contrôle.** Trois sources indépendantes doivent s'accorder : le premier et le dernier numéro lus sur chaque page, les titres de sourates, et la longueur du texte entre deux cercles. Tout écart est signalé et regardé à l'œil.
4. **Encre.** L'encre pâlie est ravivée. Les traces laissées par la page d'en face restent pâles, pour ne pas ressembler à un signe du texte.

Sur les juz 1 à 5 (213 pages, 640 versets), un seul écart : le livre imprime « 65 » au verset 56 de la sourate 3.

Ce mushaf suit le compte de Koufa (6 236 versets), sauf pour al-Fâtiḥa, qui suit celui de Médine. L'application passe d'un compte à l'autre et le dit quand le numéro change.

## Format d'un livret

Un ZIP de trois fichiers : `NN.json` (la fiche), `NN.pages` (les images WebP bout à bout) et `NN.webp` (la couverture). Le contenu de la fiche est décrit en tête de `server/android/mushaf/livret.js`.

## Vérifications

- `mushaf.test.cjs` : ouverture, refus des fichiers douteux, place des versets, recherche dans les deux comptes, livre ouvert.
- `check_mushaf.py` : le parcours complet dans la page livrée, à 360, 393, 800 et 1 280 px, avec des livrets dessinés (des traits et des numéros, aucun texte coranique).
- `paquet_essai.py` : trente livrets simulés à partir du texte, avec leurs pièges (sourates courtes, versets à cheval sur deux pages, numéros effacés).

## Limites

- **Droits.** L'édition porte la mention « طبع على نفقة الهادي التجاني المحمدي ». Ses conditions de diffusion restent à vérifier : les livrets ne sont ni dans ce dépôt, ni dans l'application.
- Le livre garde ses propres défauts d'impression : quelques taches, de rares numéros erronés.
- Le texte copié vient du texte numérique Warsh, pas de l'image.
