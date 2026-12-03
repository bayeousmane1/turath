# Rapport de tests — V0.1.0 — 03/12/2026
## Réellement exécutés dans le conteneur
- Node 22.16.0 : `node build.cjs` OK ; `node --check app.js/core.js/storage.js/sw.js` OK.
- `node --test core.test.cjs infrastructure.test.cjs` : voir unit-test.log ; 12 tests domaine (recherche arabe/latin, parsing, octets, révisions, validation, ID, encodages) et 4 tests infrastructure (empreintes CSP, manifest/icônes, service worker simulé, stockage fallback simulé). Les simulations ne prouvent pas le comportement dans un vrai navigateur.
- Chromium via Playwright : tentative réelle de navigation locale bloquée par politique `net::ERR_BLOCKED_BY_ADMINISTRATOR`, avant chargement de la page. Aucun scénario navigateur n'a réussi ni échoué fonctionnellement, aucun screenshot de l'interface n'a pu être produit. Voir browser-test-attempt.log. Ne pas modifier la politique du navigateur pour contourner ce blocage.
- Fichier prototype : lecture intégrale statique et copie ; aucune exécution graphique.

## Scénarios automatisés fournis, à exécuter en CI
`browser_test.py` : accueil, recherche arabe, direction, bascule traduction, progression/favoris persistants, import TXT multiple, version/restauration et original exact, échappement d'un script importé, export/refus/restauration JSON, service worker offline, écran 360px, erreurs JS/CSP, HTML file://. GitHub Actions non déclenché ici. Les tests peuvent nécessiter correction de sélecteurs ou de comportement après premier run. Artifact PWA seul ne vaut pas succès complet.

## Recette tablette à effectuer
Chrome et Samsung Internet sur Tab S7+ : portrait/paysage, DeX, lecture arabe et diacritiques, boutons et champs, TalkBack/clavier, zoom, thème, persistance après fermeture, import fichier, export/restauration, installation PWA et mode avion, actualisation/version cache. Vérifier une restauration avec un export de démonstration. Tester limite et encodage, stockage refusé/quota, plusieurs onglets (non supportés). APK, audio natif, performances/charge, accessibilité complète, sécurité serveur : non testés/non implémentés. Aucune certification WCAG ni assurance de disponibilité de l'installation Android avant recette.

## Contrôles supplémentaires exécutés
- Copie originale vérifiée octet pour octet ; SHA-256 `dc71cbe584d59ff76cdbab2e18de84489ad634bb2461c202e1fc3a94e23c29c7`. Script original extrait et `node --check` réussi.
- Analyse HTML structurelle : un script et un style intégrés, titre correct ; YAML workflow analysable (pas une exécution GitHub).
