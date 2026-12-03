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
