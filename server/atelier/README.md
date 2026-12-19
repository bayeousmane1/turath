# Studio des fonds · 0.6.0

Ouvrir **TURATH-Studio-0.6.0.html** dans un navigateur récent sur ordinateur. Le fichier fonctionne hors connexion, sans serveur ni compte. Les sélections sont traitées dans la mémoire de l’onglet. Les téléchargements sont en clair. Conserver les sources, les notices et les documents de travail dans un espace privé autorisé.

## Préparer une collection

1. Choisir la destination ou créer un modèle sur Android. Dans le Studio, les champs de gauche s’appliquent aux fichiers suivants. Avec le classement par dossier, une arborescence comme *Collection / Fonds / Auteur / Titre.txt* renseigne le fonds et l’attribution d’après les deux derniers dossiers. Vérifier ces propositions.
2. Pour renseigner de nombreux auteurs et éditions, télécharger le modèle CSV, garder les en-têtes voulus, dont **fichier**, et charger le tableau avant les textes. Le chemin relatif complet est préférable si plusieurs titres ont le même nom. Le tableau accepte CSV avec point-virgule ou virgule et TSV. Utiliser UTF-8 ou UTF-16 avec marque d’ordre des octets.
3. Choisir le dossier ou déposer des documents. Pour un texte parallèle, fournir ensemble **Titre.txt**, **Titre.ph.txt** et **Titre.tr.txt** avec une ligne par passage et le même nombre de lignes. Les deux derniers fichiers sont facultatifs. Les textes simple colonne, les trois colonnes séparées par une barre verticale entourée d’espaces et les TSV sont aussi acceptés. Les adaptateurs Word et EPUB extraient le texte, sans reproduire une mise en page de manuscrit.
4. Filtrer les fiches à compléter. Le bouton **Revoir** ouvre le texte et les métadonnées. **Prévisualiser la modification du lot** présente les champs qui seront remplacés dans la sélection. La dernière modification groupée est annulable jusqu’à la correction manuelle d’une fiche ou au remplacement de la séance.
5. Le **Bilan de contrôle** décrit l’inventaire par chemin, les notices et les empreintes des transcriptions. Dans une séance suivante, charger les documents actuels puis **Comparer à un ancien bilan**. Les changements de nom sont à examiner manuellement.
6. Pour suspendre le travail, utiliser **Enregistrer la séance** puis **Rouvrir une séance**. Ce fichier contient textes, notices, chemins et sélection. Il ne contient pas les documents sources et ne remplace pas leur sauvegarde. Il est destiné au Studio.
7. Cocher la déclaration de conservation, préparer les lots et télécharger chaque fichier. Sur Android, ouvrir **Fonds → Importer un lot**, choisir un paquet JSON, contrôler les titres et enregistrer les brouillons. Le fichier de contrôle et celui de travail restent sur ordinateur.
8. Pour comparer deux éditions, sélectionner uniquement les deux transcriptions. Le rapprochement suit les passages uniques communs dans leur ordre. Les intervalles entre deux repères sont appariés par position. Toujours vérifier les lacunes et les refrains manuellement.
9. Pour un livret privé, choisir les œuvres puis choisir les couches ou la bibliographie. Les références manquantes sont signalées. L’impression utilise le dialogue du navigateur. Les notes personnelles du lecteur Android ne sont jamais intégrées.

## Limites du pilote

- Jusqu’à 1 000 fichiers par sélection et 150 Mio de sources. Au maximum 1 000 œuvres et 150 Mio de transcriptions en mémoire. La capacité effective dépend de la mémoire disponible. Une sélection plus petite est préférable sur mobile.
- Par document, au maximum 4 Mio de texte, 16 Mio pour un DOCX et 1 Mio pour un EPUB. Le lecteur Android ouvre les DOCX bruts jusqu’à 1 Mio. Pour les fichiers plus grands, extraire et contrôler la transcription dans le Studio.
- Jusqu’à 20 000 passages par texte. Jusqu’à 40 œuvres et 8 Mio par paquet Android, 2 500 passages par livret.
- Le contrôle d’intégrité ne certifie ni l’auteur, ni le détenteur des droits, ni l’origine d’un paquet. Le contrôle par une personne compétente reste nécessaire. Aucune transmission réseau ni publication depuis le Studio.

## Reproduire les tests

À la racine du dépôt, avec Node 22 ou plus récent, Python 3 et Chromium installé par Playwright, exécuter les commandes suivantes.

```sh
node --test server/atelier/batch.test.cjs
python3 server/atelier/build.py TURATH-source-0.4.1.zip dist
python3 server/atelier/test.py dist/TURATH-Studio-0.6.0.html
```

Le test ouvre le fichier avec le réseau désactivé. Il produit un lot, vérifie le contenu avec le module partagé du lecteur Android et contrôle l’interface de correction et de comparaison. Le test d’impression vérifie le contenu remis au dialogue du navigateur.
