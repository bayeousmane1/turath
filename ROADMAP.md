# Feuille de route et critères de sortie
| Version | Livrable | Critère avant passage |
|---|---|---|
| 0.1 | Fondation HTML/PWA, import TXT, lecteur, favoris, atelier local | tests CI + recette Galaxy Tab, export/restauration et offline |
| 0.2 | audio local, import TXT/DOCX revu, lecteur et timeline vers/mots, éditeur, waveform, LRC/VTT/SRT/JSON, migration prototype | aucun recul sur gestes, programme, thèmes, refrains, projection, attente, messages, daf optionnel ; alignement réel testé sur fichiers de test |
| 0.3 | moteur pratique, compteur personnalisé, reprise, haptique, écran éveillé, offline | aucune prescription non validée ; TalkBack, confidentialité |
| 0.4 | CMS serveur Auth/RBAC/MFA, workflow validation, média, auteurs, licences, versions | règles et tests d'accès négatifs, quotas, sauvegarde/restauration, accord de coût |
| 0.5 | PDF, EPUB, manuscrits, OCR, index multilingue, éditions, métadonnées | provenance, révisions et corpus d'évaluation arabe/wolof |
| 0.6 | Capacitor Android + Media3, APK GitHub Actions, notifications locales, téléchargement | test Tab S7+, Bluetooth, verrouillage, arrière-plan, reprise, APK signé de test |
| 0.7 | transmission collective, projection, dahira, live, collaboration | DeX portrait/paysage, partage d'écran réel, réglages non exposés si écran séparé |
| 0.8 | assistant documentaire citations, IA OCR/alignement, traduction proposée | évaluation anti-hallucination, sources exactes, quotas et refus de prescrire |
| 0.9 | bêta publique, sécurité, charge, accessibilité, sauvegarde | audit, consentement et droits, coûts testés, restaurations |
| 1.0 | lancement | validation éditoriale et technique, dispositif de support/retrait |

Les fonctions héritées de karaoké sont préservées à l'état de fichier original en V0.1, pas intégrées. V0.2 doit reprendre et tester la totalité de ces fonctions avant remplacement. Aucun délai ni coût imposé sans validation. Chaque version : source, ZIP, README, workflow, tests réels, journal et rollback.

## Ajustement après retour V0.1
V0.2 de préversion combine les premiers moteurs audio, récitation, archives et pratique personnelle, pour valider l'expérience de bout en bout plus tôt. Ne pas considérer V0.2/V0.3 comme terminées : programmes/refrains, DOCX, notes, listes audio, formats, réglages de projection avancés, pratiques validées, sauvegarde intégrale du studio et recette Android restent ouverts. Priorité suivante : validation utilisateur, intégration complète du prototype, corpus documenté avec l'utilisateur, lecteur PDF spécialisé et administration éditoriale réelle.

## Ajustement après retour utilisateur V0.2.1
V0.3 enrichit les fondations au lieu de déclarer terminée la plateforme : régie, dossiers de provenance, profils, lecture continue, Word, sauvegardes. Les sessions personnelles de V0.2 restent présentes ; aucune pratique traditionnelle n'est publiée. Prochaines priorités : validation réelle de la V0.3 sur tablette, lecteur PDF natif web avec pages/zoom/recherche, corpus licites et vérifiés, CMS serveur et rôles, synchronisation des programmes avec audio, playlists/Media3 et application Android. Les versions historiques de la roadmap décrivent les cibles, pas des fonctionnalités acquises. Ne pas passer en bêta publique sans vérification des droits, accessibilité et sécurité.

## Priorité après V0.3.1
Valider le build, puis se concentrer sur le corpus éditorial (accords et éditions), un lecteur PDF interne avec une dépendance locale auditée, une refonte UX testée sur tablette, les performances et le CMS serveur. Ne pas déclarer la V0.4 Cloud livrée : aucune ressource distante n’est créée ici.
