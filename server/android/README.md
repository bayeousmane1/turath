# TURÂTH Écoute · version de travail 0.6.0

## Installation

Le flux GitHub Actions `build-community-android.yml` produit deux fichiers distincts. L’APK de test `org.turath.app.ecoute060` s’installe à côté de l’application précédente. Garde celle-ci pour conserver sa bibliothèque. La nouvelle collection commence vide. Il n’y a ni transfert automatique, ni promesse de compatibilité de la signature de test entre deux exécutions.

Le fichier AAB de distribution conserve `org.turath.app`, le code 60 et la cible Android 36. Il n’est pas signé. Il exclut les couches de prévisualisation marquées non commerciales dans le générateur. Cela ne règle pas les droits des autres éléments. Le modèle vocal est embarqué pour arm64-v8a et x86_64. Le contrôle ELF vérifie l’alignement de chaque bibliothèque sur 16 Kio.

## Atelier des fonds

Depuis l’accueil, ouvrir **Fonds**, puis **Ajouter** dans le dossier voulu ou **Importer un lot** pour une nouvelle destination. Le nom du dossier est une aide à la saisie. Vérifier l’auteur, le titre, la langue, la cote, l’édition, les bénéficiaires des droits et les crédits avant la relecture. Le passage par une fiche privée ne certifie aucune attribution.

- Le sélecteur accepte TXT, MD et TSV de 4 Mio, DOCX et EPUB de 1 Mio, paquets de 8 Mio. Un import regroupe au plus 40 œuvres et 24 Mio. Les fichiers d’origine sont gardés sur cet appareil, sauf pour la réception d’un paquet de transcriptions.
- Pour chaque passage, saisir le texte original, la phonétique et la traduction séparés par des barres verticales entourées d’espaces. Le mode texte seul garde les séparateurs littéraux. Un préfixe R suivi de deux-points et d’une espace indique un refrain.
- Les notices, leurs versions et les sources sont stockées dans une base IndexedDB distincte. La capacité dépend du stockage de l’appareil. L’export des livres personnels ne sauvegarde pas les fonds. Les transferts manuels contiennent les notices, y compris les réserves éditoriales, et les transcriptions actuelles. Ils ne contiennent ni fichier original, ni décision, ni note personnelle. Garder les sources séparément.
- Dans une fiche, ouvrir **Lire** puis **Direct de l’œuvre**. Le modèle coranique expérimental ne connaît pas toutes les langues et formes poétiques. Vérifier les suggestions. La confirmation manuelle est initiale. En mode automatique, une correspondance exacte de trois mots distincts ou plus doit être unique. Un refrain ambigu reste à confirmer.
- Le lecteur coranique propose de marquer des références pendant l’écoute et de les reprendre après l’arrêt. Cette sélection temporaire ne conserve ni enregistrement ni transcription.
- Le Cercle est séparé du lecteur. Son module éditorial dépend d’une migration testée en base éphémère. Aucun envoi automatique ni déploiement de la base réelle.

## Recette sur appareil

1. Au premier lancement, vérifier l’accueil en portrait et paysage. Rechercher `٢:٢٥٥`, lire le passage et revenir à la dernière lecture.
2. Choisir quelques versets à réviser, révéler le texte et sauvegarder le point d’arrêt. Ajouter un verset au calendrier, réviser aujourd’hui, programmer le prochain retour, relancer et le retirer de la liste.
3. Vérifier les sources des notices sur les manuscrits et retrouver les signets hors connexion.
4. Dans Direct intelligent, essayer le refus puis l’autorisation du micro. Vérifier le niveau, la proposition de verset, l’arrêt, le passage en arrière-plan et le mode Prière. Comparer à des références relues. La reconnaissance reste expérimentale et ne juge pas la récitation. Après l’arrêt, « Revoir la séance » regroupe les références sans répétition. Le calendrier reste facultatif et local.
5. Ouvrir un PDF local, naviguer par numéro, agrandir, tourner et revenir au lecteur. Vérifier un document illisible, l’annulation du sélecteur et la lecture audio avec et sans notification.
6. Ouvrir le Cercle et tester la [connexion par e-mail](EMAIL-SETUP.md). La WebView du Cercle utilise une origine séparée, une destination Supabase fixe et une clé publiable. Elle n’a aucun pont natif de lecture ni de microphone. Le compte du Cercle et l’admission par invitation restent distincts.
7. Depuis Réglages, tester la sauvegarde de la collection de textes. Depuis le Direct arrêté, tester l’export des références de séance. Vérifier les deux annulations possibles et le contenu du JSON obtenu depuis le sélecteur de documents. Les fichiers exportés ne sont pas chiffrés. Ils ne contiennent ni voix ni session de connexion.

## Contrôles de livraison

- `build-community-android.yml` applique les adaptations à l’archive vérifiée avant de recalculer la politique de sécurité. Il exécute les tests de base, le navigateur, les tests du client, la compilation Gradle et les contrôles d’archives. Les tests de voix dans Chromium injectent une transcription et un niveau sonore.
- `test-community-emulator.yml` installe un APK issu d’une compilation réussie sur un émulateur propre. Vérifier l’empreinte de l’APK dans le journal. Il commence sans permission, puis vérifie le démarrage et l’arrêt du modèle sur un émulateur silencieux.
- `TURATH-Web-Compte-0.6.0` contient les cinq fichiers à héberger ensemble sur une origine HTTPS dédiée, avec le type JavaScript pour `.mjs`. La page s’ouvre sur la demande de suppression. Aucun hébergement automatique. Prévoir des en-têtes contre l’intégration dans un cadre et la mise en cache des données privées.

## Avant une diffusion Play

Valider l’identifiant définitif et le prochain code de version dans Play Console. Faire contrôler licences, corpus, modèles et textes par les ayants droit et les relecteurs compétents. Tester sur matériel physique, avec les services d’envoi réels et une piste de test signée. Garder la clé d’import hors du dépôt.

Finaliser le traitement effectif des demandes de suppression, les délais de conservation et le contact d’assistance. Publier les pages de confidentialité et de gestion du compte. Préparer les déclarations de sécurité des données, d’accès à la partie sur invitation, de service audio et les visuels de la fiche. La compilation ne publie rien.

[Exigences Android](https://developer.android.com/google/play/requirements/target-sdk) · [Signature](https://developer.android.com/studio/publish/app-signing) · [Suppression de compte](https://support.google.com/googleplay/android-developer/answer/13327111)
## Collections multimédias et étude

Le Studio 0.6.0 produit également un fichier **.turath**. Dans **Fonds → Importer un lot**, choisir un seul de ces fichiers. Il peut réunir 40 œuvres et 140 Mio au total, avec 24 Mio de transcriptions au maximum. Chaque carte indique les voix et pages attachées. Une sélection se valide en une transaction locale. Les octets sont copiés sur l’appareil indépendamment du sélecteur. Prévoir aussi de l’espace pour l’index. Une édition déjà présente reste détectée comme doublon, y compris si un nouveau paquet ajoute un enregistrement à la même transcription. Pour cette édition, ajouter le média depuis sa fiche.

- **Écoute et feuillets** permet de comparer les voix, de vérifier les débuts, de boucler sur un extrait et de relier une zone de page au texte. Enregistrer avant de partir. Les silences et durées estimées sont des indications à contrôler. L’export des repères JSON est limité à la transcription et au fichier sonore correspondants. Il exclut le texte et les fichiers audio. Le transfert multimédia complet se prépare sur ordinateur.
- Dans **Fonds**, choisir les couches et la forme de correspondance dans **Options de recherche**. La recherche parcourt les versions courantes, hors retraits. **Lexique et révision** enregistre uniquement l’expression choisie et sa référence, et programme le passage. **Mon lexique** permet de retrouver les autres couches et la source.
- **Mémoriser** prépare une série à partir des signets ou de numéros de passage. La comparaison de la réponse tapée est indicative, après normalisation. La réponse ne fait pas partie du calendrier. Les intervalles atteignent 120 jours selon les choix du lecteur.
- Après une correction, **Récupérer mes repères** permet de retenir les correspondances uniques. Les passages répétés ou absents restent dans la version précédente. Une modification de la traduction ou de la phonétique laisse le choix décoché. Les médias peuvent être repris si la transcription structurée est identique. Un nouvel enregistrement des médias reste indépendant de la version précédente.
### Contrôler le Direct de l’œuvre

Le suivi demande confirmation par défaut. **Passage voisin exact** n’autorise que le passage immédiatement suivant, sur un extrait unique d’au moins trois mots distincts. **Extrait exact et unique** accepte aussi les retours et les sauts. La recherche d’une séquence complète traverse les limites entre passages et examine jusqu’aux 24 derniers mots normalisés. Les passages répétés proposent jusqu’à cinq positions proches avec le début de la ligne suivante. Une couche absente interrompt la recherche dans cette couche. Les correspondances partielles exigent toujours confirmation.

**Figer le suivi** maintient la position et conserve les propositions. Le microphone s’arrête avec sa commande dédiée ou à la sortie du Direct. Après un saut automatique, **Revenir au n°** ramène au passage précédent et réactive la confirmation manuelle. Ces réglages concernent le Direct des œuvres des fonds. L’essai des 20 000 lignes porte sur des transcriptions synthétiques, sans mesure de reconnaissance sonore.
