# Journal des modifications
## 0.1.0 — 2026-12-03
- Première fondation HTML/PWA locale (aucun service Cloud).
- 2 textes fictifs, recherche avec normalisation arabe et latin, favoris et lecteur réglable.
- Atelier local : import TXT multiple, conservation exacte des octets, édition, archivage, révisions et restauration.
- IndexedDB et repli localStorage, export/restauration JSON schéma 1, limites explicites.
- Thèmes parchemin, émeraude et lapis ; navigation responsive, CSP, cache PWA, icônes originales.
- Build sans npm, tests Node et scénario Chromium CI, documentation permanente et analyse du prototype.
- Prototype original conservé hors build et hors dépôt public recommandé.
- Limites : tests navigateur bloqués localement ; installation et CI réelles à valider. Pas d'APK/audio/wird/Cloud dans cette version.

## 0.2.0 — Atelier multimédia local, préversion
- Refonte accueil et navigation, sept espaces fonctionnels, répertoire initial des figures (noms seulement).
- Bibliothèque V0.1 et schéma 1 conservés, sans migration destructive.
- Audio importé associé à une révision, provenance/droits, lecture, vitesse, répétition, minuterie, reprise de position et export de l'original.
- Studio : horloge HTMLAudioElement, repères vers/mots, décalage, import/export LRC enrichi, VTT, SRT, JSON, estimation, forme d'onde, projection, attente et fin personnalisables.
- Sessions privées avec compteur et étapes personnelles, reprise, haptique et concentration.
- Archives PDF/images locales, aperçu image, ouverture PDF navigateur, original conservé.
- 25 tests Node passés en environnement de développement. Recette Chromium distante à effectuer.

## V0.3.0 — Patrimoine et transmission (3 décembre 2026)
- Base V0.2.1 : correctif Playwright CSP conservé, build #6 déclaré réussi par la capture utilisateur.
- Nouveau catalogue de 9 références documentaires, fiches de personnalités éditables, liens d'œuvres et chronologie.
- Lecture continue bilingue, annotations et signets liés à une révision, filtres avancés.
- DOCX local, extraction ZIP contrôlée par CRC et bornes ; original conservé dans la bibliothèque.
- Dossiers éditoriaux par révision, groupe d'éditions, source, droits, vérificateur et justification ; contrôle déclaré sans publication.
- Régie de projection adaptée du prototype privé, corpus préchargé non vérifié retiré, import/export de programmes, fonctionnement hors réseau, import DOCX sans CDN, daf facultatif.
- Export/import binaire médias (SHA-256), JSON éditorial, protection contre écrasement, inclusion explicite des notes/sessions privées.
- Cache PWA versionné V0.3, précache de projection.html ; script de test navigateur enrichi.
- Correction du README obsolète. Limites : tests Chromium V0.3 non exécutés jusqu'au bout localement, pas de CMS Cloud ni d'APK, pas de corpus religieux authentifié.

## V0.3.1 — 3 décembre 2026
- Correction ciblée du sélecteur Playwright de la biographie : `section.card > p.note-text`, assertion exacte plutôt que sélection ambiguë.
- Catalogue d’œuvres, acquisition sourcée et concordance locale.
- Recherche, citation stable et navigation par numéro de passage.
- EPUB textuel non chiffré, lecteur d’images, paquet privé sans écrasement.
- Refrains structurés facultatifs, édition de demi-vers avec sauts échappés, cache 0.3.1.
- 51 tests Node réussis localement ; Chromium complet à confirmer.
