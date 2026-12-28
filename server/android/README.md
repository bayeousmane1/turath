# Application Android

`.github/workflows/build-community-android.yml` produit l'APK à essayer `org.turath.app.atelier090` (version 0.9.0), qui s'installe par-dessus le précédent en gardant les données, et un bundle AAB `org.turath.app` non signé, sans les couches réservées à la préversion. Rien n'est publié automatiquement.

| Variante | Identifiant | Usage |
|---|---|---|
| `essai` | `org.turath.app.atelier090` | L'APK donné aux personnes qui essaient : non débogable, code et ressources réduits, signé par la clé de test |
| `release` | `org.turath.app` | Le bundle du Play Store, réduit de la même façon |
| `debug` | `org.turath.app.atelier090` | Pour chercher une panne sur son propre appareil ; elle n'est plus distribuée |

`edition/native_edition.py` écrit ces variantes. `edition/proguard-rules.pro` nomme ce que la réduction doit laisser intact : la bibliothèque d'écoute, dont le code natif cherche les classes par leur nom. `check_package.py` relit chaque paquet fini : réglages du manifeste, composants, lien entre la page et l'application, bibliothèques natives, contenu. Les noms du code sont raccourcis : pour lire un rapport d'erreur, garder avec chaque APK son fichier `mapping.txt` (artefact « noms-du-code ») et le donner à l'outil `retrace` d'Android.

Avant de donner un APK, `test-community-emulator.yml` l'installe sur un Android 15 simulé, par-dessus celui que les personnes ont déjà (numéro des deux runs à indiquer) : ce qu'elles gardaient doit y être encore, puis chaque passage entre la page et Android sert une fois. Le scénario est dans `server/device-test/tablet.py`.

Le moteur d'écoute est sherpa-onnx 2.0.4, fixé avec son empreinte par `patches/ecoute-v090.py`. Avant d'en changer, `mesure-ecoute.yml` compare deux versions sur les mêmes récitations et écrit le tableau dans le résumé du flux.

## Comment la page est faite

L'interface est une seule page, construite à partir d'une coque et d'espaces indépendants. Chaque dossier porte un espace : son code, ses styles, ses données, ses tests et un `install.py` qui l'inscrit dans la page.

| Dossier | Espace |
|---|---|
| `edition/` | La coque (`coquille.js`), l'accueil, la recherche, les favoris et notes, les paramètres et la sauvegarde, le Coran, le Direct, l'affichage et le mode familial |
| `livres/` | Livres et khassaïdes ajoutés par le lecteur |
| `oeuvres/` | Khassaïdes et œuvres : texte vers par vers, voix synchronisée, calage (`docs/OEUVRES.md`) |
| `qasaid/` | Qaṣâ'id des Cheikhs : récitation suivie vers par vers, une à cinq voix, voix gardées sans Internet, outil de préparation des enregistrements (`docs/QASAID.md`) |
| `studio/` | Studio de répétition : pages, audio de référence, passages, coupes, essais, retours, partage Android (`docs/STUDIO.md`) |
| `dollu/` | Mes Dollu et Distribution Qaṣâ'id : recueils, planning et rappels, partage suivi, répartition, page des invités (`docs/DOLLU.md`) |
| `ecoute/` | Écoute & Trajet : sourates, juz et sons de l'appareil à la suite, écran éteint, casque, grand écran, minuterie de sommeil (`docs/ECOUTE.md`) |
| `lecture/` | Lecture du Coran : la page des versets (en-tête, bandeau de la sourate, versets, feuilles de réglages, lecteur réduit, page de texte), posée en dernier sur le lecteur (`docs/LECTURE.md`) |
| `douas/` | Carnet de douas : intentions écrites par le lecteur, moments, recueillement, rappels discrets, code et chiffrement (`docs/DOUAS.md`) |
| `seance/` | Séance de dahira : la fiche d'une soirée, un seul lien pour le Kamil, le Dollu et la distribution, l'étape en direct, page des invités (`docs/SEANCE.md`) |
| `tafsir/` | Explication des versets |
| `qibla/` | Direction de la Qibla |
| `kamil/` | Khatm Kamil et la page des participants |
| `mushaf/` | Mushaf Warsh, page par page |
| `apprendre/` | Apprentissage : réciter au micro, se faire souffler, réviser (`docs/APPRENTISSAGE.md`) |
| `wird/` | Wirds |
| `patrimoine/` | Patrimoine Soufi : notices, illustrations et atlas |

Un espace s'inscrit lui-même avec `ajouter(nom, {…})` : son écran, ses résultats de recherche, ses favoris et ce qu'il confie à la sauvegarde. Ajouter ou retirer un dossier ne touche à rien d'autre. `pose.py` refuse dans un espace tout code dynamique, toute adresse externe et tout style écrit dans une balise ; `edition/build.cjs` calcule ensuite la politique de sécurité (CSP) sur le code exact de la page.

## Construire et vérifier

Pour travailler sur la page, sans Android :

```
bash server/android/construire.sh /tmp/turath            # construit la page et lance les essais Node
python3 server/android/verifier.py /tmp/turath livres    # essaie une seule rubrique dans un navigateur, à quatre tailles
```

La liste des rubriques et de leurs essais est dans `poser.py`. Les captures arrivent dans `/tmp/turath/captures`.

Le fichier du flux est la référence : archive vérifiée par empreinte, installation des espaces, tests Node, construction, puis `test_edition.py`, la recette complète dans un navigateur à 360, 393, 800 et 1 280 px. Aucune étape ne contacte la production : le micro, le site des livrets, celui des voix et le serveur de Tawfeex y sont joués.

`test-community-emulator.yml` installe l'APK compilé sur un émulateur neuf, sans réseau : accueil, Tawfeex, Direct, PDF, un livre ajouté puis retrouvé après redémarrage, et la fenêtre de sauvegarde.

## À essayer sur un vrai appareil

1. Hors connexion : ouvrir le Coran, chercher `٢:٢٥٥`, garder un verset, écrire une note, quitter, revenir.
2. **Livres** : ajouter un PDF et un texte collé, poser un signet, joindre un enregistrement.
3. **Paramètres** : sauvegarder, puis restaurer le fichier sur un autre appareil.
4. **Direct** : refuser puis autoriser le micro, vérifier l'arrêt et le passage en arrière-plan. La reconnaissance reste expérimentale et ne juge pas la récitation.
5. **Qaṣâ'id** : tout en bas de l'onglet, « Vérifier cet appareil » essaie la lecture vers par vers, la vitesse et l'écoute écran éteint.
6. **Écoute & Trajet** : lancer un juz, éteindre l'écran dix minutes, commander au casque, puis régler la minuterie de sommeil sur 15 minutes et écouter la baisse du son.
7. Qibla, Khatm Kamil et Mushaf Warsh : voir leurs guides dans `docs/`.
8. **Tawfeex** : il vit dans une page séparée, avec une seule destination réseau et sans accès au micro. Réglages : `docs/CERCLE-OUVERT.md`.

## Avant une diffusion sur le Play Store

Contrôler les licences des textes, traductions, modèles et enregistrements, faire relire les textes par des personnes compétentes, essayer sur du matériel réel avec une piste de test signée, publier les pages de confidentialité et de gestion du compte. La clé d'envoi reste hors du dépôt.

[Exigences Android](https://developer.android.com/google/play/requirements/target-sdk) · [Signature](https://developer.android.com/studio/publish/app-signing) · [Suppression de compte](https://support.google.com/googleplay/android-developer/answer/13327111)
