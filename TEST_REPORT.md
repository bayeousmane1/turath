# TURÂTH V0.3.0 — Rapport de tests réel

## Base vérifiée par l'utilisateur
Le build #6 V0.2.1 (commit affaac6) est vert sur la capture GitHub Actions du 3 décembre 2026 ; durée affichée 1 min 28 s. Cette validation ne s'étend pas à la V0.3.

## Vérifications réellement exécutées localement
- Node.js 22.16.0 : `node build.cjs` génère `dist/index.html`, `dist/projection.html`, le service worker, les icônes et le manifeste.
- `node --test core.test.cjs infrastructure.test.cjs` : **40/40 réussis, zéro échec**, incluant les 25 tests précédents et 15 nouveaux. Voir TEST_LOG.txt pour la sortie complète. Tests: modèle, recherche, révisions, encodages, stockage de secours, CSP, cache PWA simulé, horloge audio et sessions, ZIP Word stocké/deflate/CRC et limites, notes et dossiers par révision, export programme/refrain, paquet binaire et altération/doublons, profil et restauration éditoriale.
- Syntaxe Python (`py_compile browser_test.py`), YAML (PyYAML), syntaxe JavaScript des deux pages (vm.Script dans la suite), présence des éléments HTML et CSP, empreinte SHA-256 du prototype original intact.
- Test du fichier DOCX de démonstration : extraction de l'entrée `word/document.xml` exacte ; conversion DOM et affichage sont couverts par la recette navigateur préparée, non exécutée ici.
- Simulation de mise à jour par superposition des fichiers sur l'archive V0.2 : voir TEST_LOG.txt. Ce test ne simule pas la migration des données réelles de la tablette ; les deux bases anciennes et leur schéma sont inchangés.

## Blocage navigateur
Une exécution réelle de `python browser_test.py` a été tentée. Chromium a refusé la première navigation locale : `net::ERR_BLOCKED_BY_ADMINISTRATOR` sur http://127.0.0.1. Le fichier autonome file:// a également été refusé lors d'un essai. Aucun contournement de cette politique ni de CSP. Aucune capture réelle de l'interface V0.3 n'a été obtenue. La syntaxe du script de recette est valide ; son exécution complète, les interactions graphiques, IndexedDB réel, l'installation PWA et Android restent à confirmer.

## Recette GitHub prévue (non exécutée pour V0.3)
Le script conserve les scénarios V0.2.1 (lecteur, imports, XSS, audio horodaté, compteur, archives, offline, mobile), ajoute les notices, DOCX et original exact, carnet, dossier, profils, lecture parallèle, export de programme et import dans la régie, sauvegarde binaire et refus d'écrasement. Les captures preview*.png sont des artifacts si la recette les produit. Une défaillance doit être diagnostiquée et corrigée, pas masquée.

## Restent à valider
Galaxy Tab S7+ : navigateur Android, qualité typographique et visuelle, défilement, lecture et projection, audio/daf, import Word réel, stockage et mémoire sur gros fichiers, mode hors connexion, sauvegarde/restauration vers une autre origine, sécurité/accessibilité, corpus et autorisations. Pas de test de charge, audit de sécurité externe, APK ni déploiement Cloud. Aucun frais engagé.
