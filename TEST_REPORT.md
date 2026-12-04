# TURÂTH V0.3.1 — Rapport réel de vérification

## Diagnostic du build utilisateur #7
Capture 3 décembre 2026 : compilation et tests Node terminés ; Chromium exécute les premiers parcours avec succès (accueil, recherche, lecteur, import, XSS, export, audio, session, image, fonds, DOCX, notes, dossier). Échec strict mode : `get_by_text('Biographie de démonstration non religieuse', exact=True)` correspond à un paragraphe et à un textarea. Le correctif minimal cible `section.card > p.note-text`. Aucune désactivation des tests ou de la CSP.

## Exécuté ici
- Node 22.16.0 : compilation du HTML principal et de la régie.
- `node --test core.test.cjs infrastructure.test.cjs` : **51 tests réussis, 0 échec**, incluant les 40 tests V0.3 et 11 nouveaux : concordance, catalogue, provenance, citation, dimensions scan, chemins EPUB, import structuré, refrain et rendu sans DOM réel. Voir TEST_LOG.txt.
- Syntaxe Python et JavaScript ; empreintes CSP vérifiées dans la suite.
- Extraction non exécutante du corpus privé depuis le HTML fourni ; 3 fiches, 41 passages, 17 occurrences de refrain. Les octets de l’original inclus dans les fiches correspondent exactement à l’original (SHA-256 dc71cbe584d59ff76cdbab2e18de84489ad634bb2461c202e1fc3a94e23c29c7). Le programme de régie privé est généré depuis les fiches validées techniquement. Cela ne vérifie ni la religion ni les droits.
- Vérification de l’intégrité des ZIP et de la superposition sur V0.3 (voir journal de paquetage).

## Non exécuté / limites
Chromium local refuse encore la première navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`, serveur local). Aucun contournement. Les assertions graphiques des nouveaux parcours sont écrites mais restent à exécuter sur GitHub. L’extraction EPUB DOM, la visionneuse réelle, la recette V0.3 après l’étape de biographie et l’installation PWA tablette ne sont pas validées ici. Le rendu Node n’est pas une capture de l’interface. Aucun APK, CMS serveur ou déploiement Cloud. PDF.js non installé (registre npm inaccessible), donc pas de lecteur PDF interne. Les liens externes et les fichiers que l’utilisateur y récupère restent soumis aux droits. Aucun contenu religieux authentifié.
