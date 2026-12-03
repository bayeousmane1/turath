# Installer TURÂTH V0.2 depuis la tablette

## Tester immédiatement
Ouvrir TURATH-V0.2.html si le navigateur autorise les fichiers locaux. Dans Audio, toucher Charger la démonstration sonore ; dans Karaoké, toucher Lecture / pause. Le texte français du Carnet de conservation est synthétisé, synchronisé au passage, pas au mot. Pour tester une récitation réelle, créer/importer le texte dans Atelier local puis importer son audio dans Audio (source et droits requis). Dans Karaoké, sélectionner un vers, lancer ou mettre en pause l'audio, marquer son début puis les mots, enregistrer. Import LRC/VTT/SRT nécessite une correspondance unique avec les passages ; JSON utilise les indices à partir de zéro. Les mots ne sont pas alignés automatiquement. Pour estimation sans audio, choisir le mode et une œuvre. Dans Pratique, créer une session avec une ligne par étape et un objectif facultatif après `|` (nombre personnel uniquement). Dans Archives, importer un PDF ou une image.

## Mettre à jour le dépôt existant
1. Avant mise à jour, exporter les données V0.1 depuis Préférences. Le même site/origine conserve IndexedDB ; un nouveau fichier HTML local ou une autre origine peut ne pas partager le stockage.
2. Télécharger et extraire TURATH-V0.2-mise-a-jour.zip. Ouvrir https://github.com/bayeousmane1/turath/upload/main et sélectionner tous les fichiers à la racine du dossier extrait. Confirmer le remplacement par un commit `TURATH V0.2 - Studio multimedia local`. Aucun nouveau dépôt.
3. Le workflow V0.1 corrigé (Ubuntu 24.04) fonctionne aussi pour cette mise à jour car `core.test.cjs` appelle les nouveaux tests. L'artifact conservera son ancien nom si le workflow n'est pas changé. Facultatif : remplacer `.github/workflows/build.yml` par TURATH-V02-build.yml pour actualiser son nom. Ne pas republier automatiquement.
4. Aller dans Actions, ouvrir le dernier run, vérifier tous les tests. Télécharger l'artifact PWA et les captures. Tester avec le même site HTTPS si déjà utilisé. Si le service worker conserve une ancienne version, fermer les onglets et rouvrir ; ne pas effacer les données du site sans sauvegarde.

## Retour arrière
Le commit 7b1cb79 est la référence V0.1 validée. Restaurer les fichiers V0.1 et le workflow Ubuntu 24.04 dans un nouveau commit, ou revert depuis un client Git. Sur le même site, le schéma historique reste intact ; les objets studio sont dans une base séparée inaccessible à l'ancienne interface. La sauvegarde JSON V0.1 ne contient pas les médias ni les sessions. Exporter originaux, métadonnées, repères et sessions séparément avant effacement. Ne pas traiter les exports séparés comme une procédure de restauration complète.

## Limites
Pas de corpus authentifié, pas de vrai CMS Cloud, pas d'APK, pas de lecteur PDF spécialisé. La projection apporte plein écran, écrans d'attente et de fin, compte à rebours, trois thèmes via Préférences, navigation tactile/clavier ; elle n'intègre pas encore le programme multiple, les refrains structurés, le daf ou DOCX du prototype original. Le navigateur peut suspendre l'audio en arrière-plan. Les données restent privées au sens local, mais non chiffrées. Le stockage est soumis aux quotas.
