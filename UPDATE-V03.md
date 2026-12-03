# Mise à jour TURÂTH V0.3.0 — Galaxy Tab S7+

## Sauvegarder avant toute mise à jour
Depuis la V0.2.1, Préférences > Exporter la collection. Dans Audio et Archives, télécharger chaque original important ; exporter les repères JSON et les sessions privées si nécessaire. Ces exports V0.2 ne sauvegardent pas tout en un paquet. Garder les fichiers en privé. Ne jamais effacer les données du site. La version V0.3 utilise les mêmes bases `turath-library` et `turath-studio` ; une nouvelle base `turath-editorial` s'ajoute.

## Charger le correctif
1. Télécharger le ZIP **TURATH-V0.3-mise-a-jour.zip** ; l'extraire dans Mes fichiers Samsung.
2. Ouvrir https://github.com/bayeousmane1/turath/upload/main et sélectionner tous les fichiers à la racine du dossier extrait. Le ZIP contient uniquement les fichiers nouveaux ou modifiés ; ne pas charger le ZIP lui-même.
3. Commit directement sur main : `TURATH V0.3 - Patrimoine et transmission`.
4. Aller dans Actions. Le workflow déjà fonctionnel (Ubuntu 24.04, Playwright 1.52.0) exécute automatiquement les tests nouveaux : infrastructure.test.cjs charge heritage.test.cjs. Aucun changement de workflow obligatoire. Si le workflow actuel affiche encore `TURATH-PWA-0.2.0`, ce n'est qu'un nom d'artifact ; vérifier que l'application affiche V0.3.
5. Si le build est vert, ouvrir l'artifact PWA, extraire le kit et garder `index.html` et `projection.html` dans le même dossier. L'installation PWA exige HTTPS ; GitHub Pages est facultatif. En cas d'échec, ouvrir la première étape rouge et transmettre le journal complet, sans désactiver les tests.

## Recette tablette prioritaire
- Lecture : afficher les 3 passages de la démo arabe en continu, basculer traduction/phonétique, annoter un passage et retrouver le carnet après rechargement.
- Word : importer le DOCX technique fourni ; vérifier son contenu et télécharger l'original.
- Répertoire : modifier une fiche de test, ajouter un événement documenté, relier une œuvre ; vérifier après rechargement.
- Éditorial : créer un dossier et tenter un contrôle sans preuves (doit être refusé), renseigner les preuves, modifier la fiche de bibliothèque et constater que le contrôle reste attaché à l'ancienne révision.
- Régie : sélectionner 2 œuvres, exporter le programme, ouvrir la régie, importer le JSON dans Réglages, démarrer ; tester thèmes, automatique, précédent/suivant et plein écran. N'activer le daf que si approprié. Le programme peut être exporté de nouveau. Aucun contenu religieux d'origine non vérifié n'est livré dans la régie publique.
- Sauvegarde : exporter bibliothèque JSON puis médias et dossiers. Tester une restauration dans une nouvelle origine/profil de navigateur : bibliothèque d'abord, puis médias/dossiers ; importer ensuite le programme dans la régie. Un doublon doit provoquer un refus sans écrasement. Pas de restauration en masse sur ta seule copie.
- Hors ligne : après visite HTTPS et activation du service worker, couper Internet, recharger l'application et ouvrir la régie. La première visite doit être en ligne ; le HTML local n'utilise pas de service worker.

## Retour arrière
Le commit V0.2.1 réussi est `affaac6` d'après la capture. Utiliser l'interface GitHub de restauration/revert des commits de la V0.3 si disponible, ou téléverser de nouveau les fichiers V0.2.1 de l'archive précédente et **le browser_test.py corrigé**. Pour une restauration parfaite du dépôt, revert est préférable car le réupload seul laisse des fichiers V0.3 inutilisés. Ne pas restaurer une vieille sauvegarde sur des données plus récentes. Les bases nouvelles sont distinctes et ne sont pas supprimées par l'ancienne version. Les notes et dossiers restent invisibles en V0.2.1, mais restent sur la même origine. Exporter avant retour arrière. Le cache PWA peut garder temporairement l'ancienne version jusqu'à fermeture/réouverture de tous les onglets ; ne pas effacer les données du site.
