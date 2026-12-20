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

- Jusqu’à 10 000 fichiers par sélection et 150 Mio de sources. Au maximum 10 000 œuvres et 150 Mio de transcriptions en mémoire. La capacité effective dépend de la mémoire disponible. Une sélection plus petite est préférable sur mobile.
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
## Une collection multimédia

Range chaque transcription dans son dossier de fonds et d’auteur. À côté de **Titre.txt**, mets par exemple **Titre--A.wav**, **Titre--A.srt**, **Titre--B.mp3**, **Titre--01.jpg** et **Titre--02.jpg**. Deux œuvres de même nom dans deux dossiers distincts sont traitées séparément. Les noms de fichier ne servent jamais de preuve d’attribution. Les intitulés ambigus sont écartés. Un dépôt sans dossiers exige des noms distincts.

- Renseigne une ligne par support dans le tableau de notices avec les colonnes fichier, crédits, source, droits et éventuellement édition pour la date. Les mentions communes aux voix ou aux pages complètent les champs vides dans la fenêtre de rapprochement. Les justificatifs restent sous ta responsabilité.
- Vérifie les chemins proposés, décoche les associations incorrectes, puis choisis **Relier la sélection**. Les formats audio pris en charge dépendent du navigateur. Les sous-titres VTT, SRT et LRC fournissent les temps uniquement. Il faut un repère par passage. Les alertes restent consultables après traitement.
- **Médias** ouvre l’écoute, le calage des temps, les crédits et les zones à tracer sur les feuillets. Les propositions issues de silences ou de la longueur des lignes sont à contrôler à l’oreille. **Conserver dans la séance** garde les changements en mémoire. Le JSON de séance ne contient aucun média.
- **Composer une collection multimédia** accepte 1 à 40 œuvres et 140 Mio par transfert, dont 24 Mio de transcriptions. Coche les médias autorisés et vérifie aussi le droit de copier les textes. Les supports sans crédit, source ou autorisation renseignée restent exclus. L’exclusion conserve l’original dans la séance. Une œuvre peut voyager avec le texte seul.
- Le fichier **.turath** contient les éléments sélectionnés en clair. Il se rouvre dans le Studio et dans **Fonds → Importer un lot** sur Android 0.6.0. Les médias d’une œuvre sont limités à 8 lectures, 60 feuillets et 128 Mio en tout. Une voix est limitée à 64 Mio et un feuillet à 12 Mio. Utilise plusieurs collections pour les grands dépôts.
## Lecture collective

Sélectionner de 1 à 40 œuvres et cliquer sur **Lecture collective**. Déplier le premier volet. Ajuster l’ordre, la plage de chaque œuvre, le nombre de voix et la taille des tours. Dans la limite de 2 500 passages par conducteur, les refrains peuvent être confiés à l’ensemble sans consommer le tour d’un soliste. Choisir **Recalculer la distribution** puis affiner les rôles passage par passage. Le conducteur est imprimable. Son fichier de références ne contient que les empreintes des éditions, les numéros de passages et de voix. Sélectionner les mêmes éditions pour le rouvrir.

**Ouvrir l’écran public** crée une seconde fenêtre masquée sur le même ordinateur. La déplacer sur le projecteur et choisir **Afficher au public**. Les flèches et les touches de changement de page pilotent la lecture. La touche B masque ou réaffiche le passage. Le défilement à intervalle fixe s’arrête au dernier passage. Le public ne reçoit que le rôle, le titre, le numéro du passage et les couches choisies. Les notifications du système et le partage d’écran restent sous le contrôle de l’opérateur. Un deuxième appareil distant n’est pas synchronisé.

## Grands catalogues

Le catalogue, les alertes et les modifications sont présentés par tranches de 50. La modification groupée porte sur toutes les fiches cochées, même si elles ne sont pas sur la page en cours. **Garder seulement cette vue** isole les résultats du filtre. La dernière modification groupée peut être annulée. Les tests de 10 000 notices utilisent des textes courts et ne constituent pas une mesure de capacité pour des manuscrits lourds.

Pour interrompre un import, choisir **Arrêter après ce fichier** puis **Enregistrer la séance**. À la reprise, rouvrir le fichier de travail, recharger le tableau de notices et cocher **Reprendre un dossier déjà commencé**. Choisir le même dossier. Le Studio compare chemin et empreinte de la transcription, garde les corrections des fiches existantes et signale les divergences au même chemin. Il faut relier à nouveau les médias absents de la séance JSON. Pour conserver leur calage, télécharger les collections .turath avant de quitter. Une fermeture brutale sans sauvegarde peut perdre les dernières modifications.
## Suivi par auteur

Dans **Tableau par auteur**, chaque ligne correspond à un couple fonds et attribution. Les noms identiques dans des fonds différents restent séparés. Les raccourcis isolent les notices et crédits manquants, les temps estimés ou les feuillets sans zone liée. La vue peut aussi être filtrée par couche incomplète. Les filtres ne modifient pas les cases cochées. Utilise **Garder seulement cette vue** pour limiter une opération à ce groupe.

Le bilan JSON ajoute, pour chaque support, nom, type, volume, empreinte, mentions documentaires et nombre de temps à vérifier ou de zones liées. Il ne contient pas les octets des médias. Garde-le dans un espace privé.
