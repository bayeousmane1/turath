# TURÂTH Écoute 0.6.0

## Démarrer sur Android

La préversion `org.turath.app.ecoute060` s’installe séparément. Garder la version précédente pour préserver sa bibliothèque. Les données privées ne migrent pas toutes seules. Pour reprendre des textes de 0.5.0, les exporter depuis les fonds de cette version en JSON, puis ouvrir le lot dans la nouvelle application. Cette copie laisse les notes personnelles, les décisions et les anciennes versions dans l’application d’origine.

Dans **Fonds → Importer un lot**, choisir un seul fichier `.turath`, contrôler l’aperçu puis enregistrer les brouillons. Les destinations et attributions sont incluses. Une édition déjà présente est signalée comme doublon. Le paquet n’écrase jamais un dossier. Pour ajouter une autre lecture à une fiche existante, ouvrir **Écoute et feuillets → Médias**.

| Usage | Où commencer | Vérification |
|---|---|---|
| Écouter plusieurs lectures | Fiche → Écoute et feuillets | Changer de lecture au milieu d’un passage. La nouvelle voix reprend à la même fraction de ce passage. |
| Régler une répétition | Écouter → Répéter un passage ou une séquence | Choisir le début, la fin, le nombre de lectures et la durée de réponse. |
| Corriger les temps | Caler | Écouter avant de confirmer. Distinguer estimation, silence, import et correction manuelle. |
| Relire une page | Feuillets | Tracer un rectangle autour du passage. Toucher la zone pour retrouver sa transcription. |
| Préparer un lexique | Fonds → Options de recherche | Choisir l’original, la phonétique ou la traduction, puis garder l’exemple avec sa référence. |
| Organiser les rappels | Fiche → Mémoriser | Ajouter une plage ou des signets. Vérifier la réponse et choisir le prochain passage à revoir. |
| Passer à une nouvelle version | Fiche → Journal des versions | Examiner les repères transférables. Les anciennes notes ne remplacent pas les plus récentes. |
| Suivre un extrait | Lire → Direct de l’œuvre | Essayer les derniers mots d’une ligne et les premiers de la suivante. Vérifier le traitement d’un refrain ambigu. |

L’analyse des silences concerne les fichiers compatibles jusqu’à 20 minutes et 36 Mio. Au-delà, le Studio et l’application proposent un découpage par longueur du texte. La précision dépend de la lecture. Une piste SRT, WebVTT ou LRC doit comporter un repère par passage. Les minutages JSON portent les empreintes de l’édition et de la voix. Le Direct au microphone reste expérimental sur les œuvres importées. Les comparaisons de mots et les calendriers ne mesurent pas la qualité de récitation.

### Garder la main sur le Direct

La confirmation manuelle est le réglage de départ. Le mode **Passage voisin exact** limite l’avance automatique au passage suivant. **Extrait exact et unique** autorise un saut plus loin. Une proposition automatique exige au moins trois mots distincts et une seule occurrence. Quand le refrain revient, choisir parmi les propositions proches. **Figer le suivi** suspend le déplacement sans couper un microphone déjà actif. **Revenir au n°** ramène au point de départ du saut et rétablit la confirmation manuelle. **Arrêter le micro** coupe la captation.

Pour essayer sans microphone, ouvrir **Suivre par le texte** et choisir l’original, la phonétique ou la traduction. Un extrait peut chevaucher plusieurs passages consécutifs. Le moteur ne doit pas recoller des mots de part et d’autre d’une traduction absente.

## Charger plusieurs fonds sur ordinateur

Ouvrir le fichier autonome du Studio dans un navigateur récent. Utiliser un répertoire par fonds, puis par auteur. Les six destinations de départ couvrent la Mouridiyya, deux dossiers de la Tijaniyya, la Qadiriyya et deux dossiers d’auteurs pour Al-Ghazali et Ibn Arabi. Elles restent modifiables. Pour la Qadiriyya, renseigner l’attribution documentée de chaque œuvre.

1. Charger la table de notices, puis choisir le dossier. Pour `Titre.txt`, ajouter si nécessaire `Titre.ph.txt` et `Titre.tr.txt`. Les médias correspondants peuvent s’appeler `Titre--A.wav`, `Titre--A.vtt`, `Titre--B.mp3` et `Titre--01.jpg`.
2. Examiner les rapprochements. Les sous-titres ne remplacent pas le texte de référence. Les crédits et autorisations de chaque support sont distincts.
3. Examiner **Tableau par auteur**. Cliquer sur les lacunes documentaires, les temps estimés ou les pages à relier pour isoler les fiches concernées. **Garder seulement cette vue** limite la sélection au groupe visible.
4. Vérifier le détail d’une correction de lot et, si nécessaire, annuler la dernière opération. Pour interrompre le travail, enregistrer la séance texte et télécharger les collections multimédias. La reprise par chemin et empreinte exige une sauvegarde préalable.
5. Avec **Composer une collection multimédia**, sélectionner les supports autorisés. On peut exclure un enregistrement tout en gardant la transcription. Une mention remplie ne prouve pas une autorisation.
6. Pour préparer une séance en groupe, choisir **Lecture collective**. Régler les voix, les refrains, les extraits et l’ordre des œuvres. Le fichier du conducteur contient uniquement les références et les numéros de voix. La projection démarre masquée dans une deuxième fenêtre sur le même ordinateur. La touche B masque et réaffiche le passage.

### Limites et conservation

| Élément | Limite de cette version |
|---|---|
| Studio | 10 000 fichiers par sélection, 10 000 œuvres par séance, 150 Mio de sources par sélection et 150 Mio de transcriptions en mémoire |
| Collection .turath | 40 œuvres et 140 Mio au total, dont 24 Mio de transcriptions |
| Édition | 20 000 passages, 8 lectures, 60 feuillets, 128 Mio de médias cumulés |
| Support | 64 Mio par lecture, 12 Mio et 32 mégapixels par feuillet |
| Conducteur | 40 œuvres, 2 500 passages et jusqu’à huit voix plus les refrains communs |

Les fichiers exportés sont en clair. Les empreintes détectent des altérations et ne certifient pas l’identité de l’émetteur. Le fichier JSON de séance ne sauvegarde pas les médias. Les collections se préparent dans le Studio. L’export Android conserve séparément les notices et textes courants ou les temps de la lecture choisie. Garder les documents originaux et leurs justificatifs.

## La relecture déléguée en laboratoire

Sur une base jetable, un super-administrateur authentifié en deux étapes peut confier à un membre actif sans rôle d’administration une sélection de dépôts à relire. Le dossier de référence fixe le fonds, l’auteur et la langue. Le mandat couvre les dossiers en attente correspondants à sa création. Les dépôts ultérieurs et ceux du relecteur sont exclus. Les opérations de lecture et de décision exigent la double authentification du relecteur.

- `community_assign_fonds(p_reviewer, p_dossier, p_days)` crée un mandat de 1 à 30 jours.
- `community_list_fonds_grants()` liste les mandats pour le responsable.
- `community_release_fonds(p_grant)` révoque un mandat.

Le relecteur peut demander des corrections ou déclarer un dossier relu avec un motif. Les notes éditoriales et la rubrique des justificatifs de droits sont retirées du détail qui lui est envoyé. Il ne peut pas retirer une œuvre. La révocation, l’expiration et le retrait du dossier de référence interrompent son accès. Le journal garde la trace des décisions. La gestion des mandats reste limitée à l’API de test. L’application distribuée ne fournit pas encore d’écran pour les attribuer.

## Vérifications

Les jeux d’essai utilisent des textes techniques, des sons de test et des pages synthétiques. L’essai de charge porte sur de courtes notices. Les résultats ne prouvent pas la capacité à traiter 10 000 manuscrits volumineux. L’émulateur sans entrée sonore ne mesure pas la précision de la reconnaissance vocale sur un khassaïde récité.

Le [contrôle des rapprochements](../server/atelier/batch.test.cjs) place les mêmes noms de fichiers dans les six dossiers de départ. Après inversion de l’ordre des textes, il vérifie pour chaque dossier l’original, la phonétique, la traduction, le rattachement de la voix, les crédits, la source, les droits, les repères et le feuillet. Des marqueurs techniques remplacent ici le contenu des fichiers. Les essais de lecture audio emploient séparément des fichiers WAV.

Le [test de recherche dans le Direct](../server/android/edition/fonds.test.cjs) utilise deux séries artificielles de 20 000 lignes, en français et en arabe. Pour chaque série, 20 lignes uniques, 20 extraits à cheval sur deux lignes, 20 requêtes de refrain et 20 requêtes sans résultat vérifient le comportement attendu. Les 160 contrôles concernent des chaînes de texte déjà transcrites.

- [Compilation de l’APK et du bundle Android](https://github.com/bayeousmane1/turath/actions/runs/50461824785)
- [Studio, six dossiers aux noms de fichiers identiques, projection et 10 000 notices](https://github.com/bayeousmane1/turath/actions/runs/50462887195)
- [Manifeste, bibliothèques et interface du bundle non signé](https://github.com/bayeousmane1/turath/actions/runs/50462358936)
- [Installation et navigation sur émulateur Android hors connexion](https://github.com/bayeousmane1/turath/actions/runs/50462359009)
- [Relecture, mandats, droits et révocation sur une base isolée](https://github.com/bayeousmane1/turath/actions/runs/50462090035)

### Résultats de la préversion

Les quatre suites de la compilation Android comptent 280 tests passés. La suite du Studio en compte 29, dont des essais communs au lecteur. Les parcours dans le navigateur et sur l’émulateur sont contrôlés séparément. Le Studio a chargé 10 000 notices courtes, affiché une modification, appliqué la correction, annulé l’opération et isolé une fiche. Le temps de 2,8 secondes mesuré sur cette machine concerne ce scénario synthétique.

Sur l’émulateur Android 35, l’APK a démarré hors ligne et affiché l’accueil en quatre tailles. Le sélecteur système a ouvert le fichier de test. L’application a retrouvé le second passage, le repère à trois secondes et la durée totale de six secondes après suppression de la source de test et redémarrage de l’application. La pause et la reprise du suivi ont conservé le micro inactif.

### Empreintes SHA-256 de cette compilation

| Fichier | Empreinte |
|---|---|
| APK de test | `53187c5719ac8736ccb33d5a0a2ec3dad402d857f54f562da1395ee34c2091f4` |
| Bundle non signé | `64f935e4b6b974fdcc201db98ea08a26180ea4d20f8a600351dd2d3ea56ebd2c` |
| Studio autonome | `91d9bac2a77b4a9261b75fe9de18a379727103588a51730ef77df49569dd01b5` |

L’APK de test est destiné à une installation privée. Le bundle de distribution reste non signé. Ces workflows n’envoient aucun fichier à Google Play. Aucune migration de la base réelle ni publication d’œuvres n’est incluse.
