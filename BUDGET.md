# Budget — estimation illustrative, USD/mois hors taxes
Développement 0 USD de Cloud : HTML local, GitHub Actions dans quota inclus, Pages de démonstration si plan compatible. Bêta : limiter d'abord catalogue statique et médias autorisés, API et stockage objet après accord, pas de streaming public illimité. Aucune ressource créée. Ne pas déduire un crédit de 10 USD tant que la facturation n'est pas confirmée.

Hypothèses de scénario modéré : MAU (utilisateurs actifs mensuels) ; 2 heures audio par MAU à 64 kb/s ≈ 57,6 Mo, 5 Mo texte/interface par MAU ; 100 lectures et 10 écritures DB par MAU ; 20 requêtes média par MAU ; stockage global 5/20/100/500 Go (selon taille catalogue et sauvegarde) ; tarification indicative de modélisation, non devis : 0,025 USD/Go-mois, 0,12 USD/Go transféré, 0,06 USD/100k lectures, 0,18 USD/100k écritures, 0,004 USD/1k requêtes média ; IA optionnelle 10 % des MAU × 10 requêtes × 0,002 USD/requête. Montants bruts avant quotas gratuits, réductions et crédits ; GB décimaux simplifiés. Prix variables par région, fournisseur, destination, type d'instance et modèle IA.

| Poste | 100 MAU | 1 000 MAU | 10 000 MAU | 100 000 MAU |
|---|---:|---:|---:|---:|
| Stockage objet | 0,13 | 0,50 | 2,50 | 12,50 |
| Streaming (egress audio) | 0,69 | 6,91 | 69,12 | 691,20 |
| Autre trafic réseau | 0,06 | 0,60 | 6,00 | 60,00 |
| Opérations média | 0,01 | 0,08 | 0,80 | 8,00 |
| DB opérations | 0,01 | 0,08 | 0,78 | 7,80 |
| Sous-total variable sans IA | 0,89 | 8,17 | 79,20 | 779,50 |
| IA facultative | 0,20 | 2,00 | 20,00 | 200,00 |
| Sous-total avec IA | 1,09 | 10,17 | 99,20 | 979,50 |

Le streaming est déjà le trafic audio, ne pas le compter deux fois. Pas inclus : coûts fixes serveur/DB (PostgreSQL ou Cloud Run), index recherche, storage DB, réplication, sauvegardes supplémentaires, DNS, CDN, transcodage, notifications, logs, OCR et dépassements IA. Par prudence ajouter scénario fixe 0–30 USD/mois à la petite bêta et devis séparé à grande échelle (non garanti). Dix heures audio par personne : multiplier poste streaming par cinq. Mesurer taille des fichiers, durée, cache et téléchargements réels avant engagement.

## Prévention des coûts
Séparer projet développement et production ; aucun bucket Firebase sans accord : depuis le 03/02/2026 Blaze est requis pour Cloud Storage for Firebase. Quotas par compte/IP, rate limit API, plafonds d'import, cache, URLs signées, jetons courts, compression et téléchargement à la demande, limite débit/volume, max instances Cloud Run, désactiver IA par défaut, quotas de tokens et tâches, alarmes 50/80/100%, tableaux de bord, kill switch applicatif, revue quotidienne bêta. Une alerte budget ne bloque pas la dépense ; certains services supportent des spend caps distincts à vérifier et tester, pas universels. Les URL publiques de médias peuvent être copiées, quotas serveur ne suffisent pas pour un bucket public. Éviter les accès directs illimités. Stratégie migration : export JSON/catalogue + objets SHA-256 et métadonnées, manifeste versionné, sauvegarde hors projet, restauration vérifiée, egress de migration à estimer.

## Vérifier crédit 10 USD sur tablette sans activer de facturation
Ouvrir https://developers.google.com/profile/help/benefits?hl=fr et espace Google Developer Program > Mes avantages. Vérifier carte d'avantage, compte Google et compte de facturation lié, date d'activation, expiration, conditions et services éligibles. Puis https://console.cloud.google.com/billing : choisir compte existant, rechercher Crédits / rapports et identifier le montant disponible et le projet rattaché. Si non actif ou compte absent, ne pas créer/activer Blaze sans accord ; capture d'écran expurgée des identifiants et moyens de paiement suffit pour examiner ensuite. Les crédits mensuels peuvent suivre date anniversaire de l'activation, pas mois civil. Aucun accès au compte ici.

Sources officielles consultées : https://developers.google.com/program/plans-and-pricing ; https://developers.google.com/profile/help/benefits?hl=fr ; https://firebase.google.com/pricing/ ; https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024 ; https://cloud.google.com/storage/pricing ; https://cloud.google.com/firestore/pricing ; https://docs.cloud.google.com/billing/docs/how-to/budgets ; https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps .
