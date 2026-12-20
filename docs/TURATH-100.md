# TURÂTH · 100 capacités à construire et à vérifier

## Périmètre du pilote 0.6.0

Le point de départ est une édition reproductible. Chaque texte doit pouvoir retrouver son auteur déclaré, sa source, ses versions et ses lecteurs habilités. Une œuvre peut être étudiée sans devenir publique. L’outil ne prononce aucun avis d’authenticité ou de pratique religieuse.

**Pilote** désigne un parcours disponible dans cette version de travail. **Partiel** indique précisément ce qui manque. **Laboratoire** indique que le parcours dépend d’un serveur testé uniquement sur une instance jetable. **À construire** désigne un objectif de développement. Une ligne correspond à une capacité d’usage avec un critère d’essai, sans assimiler un bouton ou un test à une fonctionnalité livrée.

Sur 100 capacités, **26 sont en pilote**, 3 en laboratoire, 23 partielles et 48 à construire. Les capacités ont des ampleurs différentes. Ce décompte ne mesure ni la qualité spirituelle des contenus ni le pourcentage d’effort restant.

Le [guide de la version 0.6.0](ECOUTE-060.md) décrit les parcours d’essai, les limites et les contrôles effectués.

Les priorités de la prochaine étape sont la conservation des originaux et des versions, l’évaluation du suivi vocal sur des lectures autorisées et l’installation d’une véritable équipe de relecture par fonds. L’ouverture publique reste une décision distincte.

## 1 · Administration des collections

| N° | Capacité et essai de réception | État |
|---|---|---|
| 01 | **Classement assisté.** Charger les dossiers d’une tradition et de plusieurs auteurs, corriger une attribution au niveau du fichier, puis retrouver chaque notice au bon endroit. | Pilote |
| 02 | **Import de collections.** Sélectionner un dossier local de textes et de documents Word ou EPUB. Les fichiers illisibles sont isolés et les autres restent disponibles. | Pilote |
| 03 | **Tableau de notices.** Rattacher un CSV ou TSV aux documents par chemin et signaler les lignes sans correspondance. | Pilote |
| 04 | **Alignement multilingue.** Assembler trois fichiers parallèles en une seule œuvre et arrêter l’assemblage si une ligne déplace la traduction suivante. | Pilote |
| 05 | **Modèles de fonds.** Retrouver sur Android les informations communes d’une collection sans retaper l’éditeur, la langue ni les crédits. | Pilote |
| 06 | **Contrôle des doublons.** Repérer deux transcriptions identiques dans un dépôt tout en conservant deux éditions de provenance différente. | Pilote |
| 07 | **Transfert fractionné hors ligne.** Transformer une collection de plus de 80 œuvres en plusieurs lots compatibles, les ouvrir sur Android sans recopier une décision de validation. | Pilote |
| 08 | **Surveillance des arrivages.** Comparer un nouveau dossier à l’inventaire d’hier et proposer seulement les titres nouveaux ou modifiés. | Pilote · bilan manuel par chemin |
| 09 | **Reprise des imports interrompus.** Après une coupure, reprendre au dernier fichier validé sans réenregistrer les précédents. | Partiel · arrêt et reprise d’un dossier enregistré, comparaison par chemin et empreinte. Les modifications non sauvegardées ne survivent pas à une fermeture brutale |
| 10 | **Administration de masse à grande échelle.** Appliquer une correction à 10 000 notices, vérifier le détail avant écriture et annuler l’ensemble. | Pilote · 10 000 notices courtes, aperçu paginé, correction et annulation sur ordinateur |

## 2 · Contrôle éditorial et confiance

| N° | Capacité et essai de réception | État |
|---|---|---|
| 11 | **Historique des éditions.** Comparer une ancienne transcription et ses métadonnées à la version courante. Une restauration produit un nouveau brouillon. | Pilote |
| 12 | **Dossier de relecture.** Bloquer la soumission locale sans cote, édition, langue ou droits, demander des corrections motivées et retrouver les décisions datées. | Pilote |
| 13 | **Relecture indépendante.** Un autre administrateur authentifié en deux étapes examine le dépôt. Un déposant ou un modérateur seul ne peut l’approuver. | Laboratoire |
| 14 | **Gestion des conflits.** Refuser la décision tardive d’un deuxième administrateur si le dossier a déjà changé. Le journal conserve l’ordre des opérations. | Laboratoire |
| 15 | **Compétences par fonds.** Déléguer la relecture d’une tradition et d’une langue pour une durée donnée sans ouvrir les autres collections. | Laboratoire · mandat de 1 à 30 jours sur le fonds, l’auteur et la langue, par API uniquement |
| 16 | **Licences séparées par support.** Une édition autorisée pour le texte mais sans droit de reproduction sonore reste lisible sans son. | Pilote · choix explicite des supports au transfert dans le Studio, justificatifs déclaratifs |
| 17 | **Droits temporaires et territoriaux.** Simuler la fin d’une autorisation et identifier toutes les copies qui doivent être réexaminées. | Pilote · Ateliers, tests automatisés : simulation par date, territoire et support des copies à réexaminer |
| 18 | **Attributions contestées.** Juxtaposer deux avis signés et leurs références sans remplacer une attribution incertaine par une certitude artificielle. | Pilote · Ateliers, tests automatisés : avis signés juxtaposés, jamais promus en certitude |
| 19 | **Retrait coordonné.** Suspendre un texte contesté dans les paquets diffusés et avertir les détenteurs lors de leur prochaine connexion. | Partiel · retrait local et retrait dans la file de test |
| 20 | **Publication contrôlée.** Produire un aperçu accessible uniquement aux relecteurs, exiger deux accords documentés et pouvoir revenir à l’édition précédente. | À construire |

## 3 · Manuscrits et critique des textes

| N° | Capacité et essai de réception | État |
|---|---|---|
| 21 | **Fac-similé synchronisé.** Ouvrir la zone exacte d’une page depuis le vers correspondant et retrouver le texte depuis l’image. | Pilote · zones tracées sur des pages PNG, JPEG ou WebP |
| 22 | **Reconnaissance de manuscrits.** Sur un lot autorisé, proposer une transcription arabe ou wolofal avec les zones incertaines à corriger par une personne. | À construire |
| 23 | **Mise en page ancienne.** Distinguer corps du texte, gloses, colonnes et mentions de propriété sur un folio annoté. | À construire |
| 24 | **Comparaison de témoins.** Aligner trois copies d’une œuvre malgré des déplacements de strophes et distinguer lacunes, ajouts et substitutions. | Partiel · deux transcriptions avec repères communs dans le Studio, comparaison de versions sur Android |
| 25 | **Apparat critique.** Citer les variantes par témoin et publier une note de choix éditorial attachée à un passage précis. | Pilote · Ateliers, tests automatisés : apparat par témoin (inversions, omissions, déplacements, ajouts) et choix éditoriaux |
| 26 | **Restitution prudente.** Marquer les passages illisibles et conserver séparément les lectures proposées et les caractères visibles. | Pilote · Ateliers, tests automatisés : caractères visibles et propositions conservés séparément |
| 27 | **Chaîne de provenance.** Reconstituer les propriétaires, lieux, dates et opérations de numérisation à partir de références vérifiables. | Pilote · Ateliers, tests automatisés : chaîne ordonnée, références manquantes, lacunes et contradictions signalées |
| 28 | **Échange IIIF.** Ouvrir un manifeste autorisé, retrouver un folio par son identifiant et exporter les annotations sans recopier les images. | Pilote · Ateliers, tests automatisés : manifestes IIIF 2 et 3 locaux, folio par libellé ou identifiant, annotations exportées sans images |
| 29 | **Échange TEI.** Importer puis réexporter une édition en conservant les variantes, les notes et les identifiants de passage. | Pilote · Ateliers, tests automatisés : import et réexport TEI P5 avec identifiants, variantes, notes et restitutions ; DTD et entités refusées |
| 30 | **Atelier de correction collaboratif.** Confier deux transcriptions indépendantes du même folio puis arbitrer leurs divergences sans effacer les contributions. | Partiel · arbitrage de deux transcriptions sans effacement ; répartition entre personnes à brancher sur le Cercle |

## 4 · Direct intelligent et écoute collective

| N° | Capacité et essai de réception | État |
|---|---|---|
| 31 | **Révision sélective du Direct coranique.** Marquer pendant l’écoute les références à revoir et les reprendre après arrêt, sans historique vocal persistant. | Pilote |
| 32 | **Suivi d’une œuvre choisie.** Limiter les suggestions à l’édition ouverte, tester une transcription, proposer des passages en arabe et s’arrêter à la sortie. | Partiel · modèle coranique, reconnaissance des œuvres à mesurer sur des lectures autorisées |
| 33 | **Désambiguïsation des refrains.** Un refrain répété à plusieurs endroits propose les positions possibles et ne fait pas avancer seul le lecteur. | Pilote |
| 34 | **Recalage après un saut.** Retrouver la strophe après une omission, un retour ou une reprise collective avec plusieurs hypothèses visibles. | Partiel · extraits sur plusieurs lignes, propositions voisines, pause et retour manuel. Les reprises collectives restent à évaluer |
| 35 | **Séparation voix et chœur.** Garder le fil en alternance soliste et groupe sans créer d’empreinte vocale de personnes. | À construire |
| 36 | **Écoute multilingue.** Basculer entre arabe, wolof et français au cours d’un enseignement avec indication de la langue reconnue. | À construire |
| 37 | **Affichage collectif à distance.** Un terminal pilote envoie seulement la référence de passage à un écran voisin, même sans Internet. | À construire |
| 38 | **Sous-titrage interprété.** Un interprète corrige la traduction diffusée aux lecteurs et chaque correction reste distincte du texte source. | À construire |
| 39 | **Banc d’essai acoustique.** Mesurer erreurs de localisation, faux sauts, latence et consommation sur des lectures consenties, par langue et type de bruit. | À construire |
| 40 | **Régie de séance.** Un animateur alterne Coran, œuvre, explication et silence, puis distribue uniquement la liste des références choisies. | Partiel · conducteur multi-œuvres et références seules dans le Studio, sans intégration du lecteur coranique |

## 5 · Lecture, mémorisation et apprentissage

| N° | Capacité et essai de réception | État |
|---|---|---|
| 41 | **Lecture parallèle.** Passer de l’original à la phonétique et à la traduction, reprendre son passage et ses annotations dans la bonne version. | Pilote |
| 42 | **Prompteur hors ligne.** Piloter la lecture au rythme choisi, mettre en pause, reprendre et s’arrêter automatiquement en fin de texte. | Pilote |
| 43 | **Mémorisation guidée par édition.** Masquer l’original, retrouver la réponse et planifier à nouveau les passages fragiles de chaque œuvre importée. | Pilote · rappels par version sur Android, intervalles de 1 à 120 jours |
| 44 | **Lecture à plusieurs voix.** Distribuer les passages et les refrains entre récitants, avec un conducteur imprimable. | Pilote · jusqu’à huit voix et un ensemble, répartition réglable, conducteur imprimable |
| 45 | **Prononciation comparée.** Écouter deux lectures autorisées du même vers en conservant la position lors du changement de voix. | Pilote · changement de lecture au même passage avec maintien de la position relative |
| 46 | **Lexique personnel.** Relier un mot à ses occurrences et à ses traductions puis transformer les exemples choisis en cartes de révision. | Pilote · exemples privés dans le lexique et ajout du passage au calendrier |
| 47 | **Parcours par prérequis.** Un enseignant construit une progression et explique pourquoi une œuvre ou une notion précède la suivante. | À construire |
| 48 | **Retours pédagogiques privés.** Associer un conseil à un passage précis et autoriser l’apprenant à conserver ou supprimer cet échange. | À construire |
| 49 | **Continuité après correction.** Proposer la migration des signets et notes vers une nouvelle édition en signalant les correspondances incertaines. | Pilote · validation manuelle des passages identiques et uniques, ambiguïtés signalées |
| 50 | **Carnet de séance imprimable.** Réunir textes autorisés, notes choisies et références vérifiables en un livret bilingue paginé. | Partiel · impression des textes et références, sans notes du lecteur |

## 6 · Recherche et exploration du patrimoine

| N° | Capacité et essai de réception | État |
|---|---|---|
| 51 | **Concordance des fonds.** Retrouver un passage par sa graphie arabe sans voyelles, sa transcription ou sa traduction et l’ouvrir dans la bonne œuvre. | Pilote · tous les passages par pages de 16, trois couches et trois modes de recherche |
| 52 | **Répertoire des noms.** Rattacher les variantes de noms à une personne vérifiée et garder deux homonymes séparés. | Partiel · variantes de recherche sur les dossiers initiaux |
| 53 | **Recherche morphologique arabe.** Explorer les occurrences d’un lemme avec accès à la forme réellement présente et indication des analyses concurrentes. | À construire |
| 54 | **Recherche transversale en ajami.** Trouver le même mot wolof écrit en graphie latine et en wolofal, avec accès aux règles de correspondance. | À construire |
| 55 | **Graphe des citations.** Depuis un passage, remonter aux sources citées et descendre aux commentaires qui le reprennent, avec niveau de preuve. | À construire |
| 56 | **Atlas documentaire.** Relier chaque lieu de copie ou de conservation à ses pièces et permettre de masquer un lieu sensible. | À construire |
| 57 | **Frise des éditions.** Disposer les éditions et les copies sur une chronologie qui représente aussi les datations incertaines. | Pilote · Ateliers, tests automatisés : dates incertaines (vers, intervalle, siècle, hégire) gardées jusqu’à la frise |
| 58 | **Enquête par incipit.** Rapprocher un début de texte sans titre de témoins déjà catalogués et montrer les divergences sans attribuer automatiquement. | Pilote · Ateliers, tests automatisés : rapprochement des débuts de texte, sans attribution automatique |
| 59 | **Bibliographie de recherche.** Exporter une bibliographie dédupliquée avec identifiants, édition consultée et pages effectivement citées. | Partiel · bibliographie des œuvres et citation privée d’un passage, sans identifiant bibliographique externe |
| 60 | **Dossier de recherche reproductible.** Partager un ensemble de requêtes et de références figé sur les versions consultées, sans les notes privées. | À construire |

## 7 · Audio et archives orales

| N° | Capacité et essai de réception | État |
|---|---|---|
| 61 | **Rattachement d’une performance.** Relier texte, interprète, date et autorisation. Garder plusieurs performances distinctes pour le même poème. | Pilote · jusqu’à huit enregistrements par œuvre, date, crédits, provenance et droits par support |
| 62 | **Alignement audio assisté.** Proposer un minutage initial entre texte et son, éditer les limites et détecter tout chevauchement. | Pilote · propositions par silences ou par longueur de texte, repères manuels et import de minutages |
| 63 | **Archive orale multilingue.** Segmenter une leçon par langue et par intervenant avec consentement de chaque participant. | Pilote · Ateliers, tests automatisés : segments par langue et intervenant, historique des consentements |
| 64 | **Restauration sonore réversible.** Écouter à l’aveugle l’original et une version nettoyée, annuler un traitement et conserver les paramètres. | Pilote · Ateliers, tests automatisés : traitements versionnés avec annulation, écoute à l’aveugle notée |
| 65 | **Recherche dans une leçon.** Ouvrir à la seconde exacte une expression trouvée dans une transcription corrigée, avec contexte avant et après. | Partiel · accès au début du passage minuté, sans localisation mot par mot |
| 66 | **Découpage des séances longues.** Diviser plusieurs heures en chapitres corrigeables sans dupliquer l’enregistrement source. | Pilote · Ateliers, tests automatisés : chapitres sur pauses détectées, sans dupliquer la source |
| 67 | **Écoute sur réseau irrégulier.** Reprendre un téléchargement interrompu et vérifier l’intégrité avant de rendre un chapitre disponible hors ligne. | À construire |
| 68 | **Bibliothèque de terrain.** Inventorier des enregistrements collectés hors connexion et suivre le consentement, les restrictions et le matériel à rendre. | Pilote · Ateliers, tests automatisés : inventaire de terrain avec consentements, restrictions et matériel |
| 69 | **Écoute synchronisée en groupe.** Conserver la même position sur plusieurs lecteurs malgré la dérive de leurs horloges. | À construire |
| 70 | **Retrait sélectif d’un témoignage.** Masquer toutes les séquences d’un participant si son accord change sans supprimer les autres interventions autorisées. | Pilote · Ateliers, tests automatisés : retrait sélectif d’un participant, motif exigé |

## 8 · Transmission et espaces de travail

| N° | Capacité et essai de réception | État |
|---|---|---|
| 71 | **Bibliothèque d’une école.** Configurer plusieurs collections privées et vérifier qu’un membre d’une école ne voit aucune autre collection institutionnelle. | À construire |
| 72 | **Programme d’enseignement.** Préparer des chapitres et devoirs hebdomadaires, les mettre hors ligne puis consulter les retours avec accord. | À construire |
| 73 | **Révision à distance.** Un élève choisit un extrait à soumettre, un enseignant répond sur ce seul extrait et le partage peut expirer. | À construire |
| 74 | **Questions rattachées au texte.** Une discussion conserve l’édition et la référence exacte même après une révision du texte source. | Partiel · référence libre dans la messagerie du Cercle |
| 75 | **Conseil éditorial.** Attribuer une tâche, consigner les avis divergents et documenter la décision finale sans masquer les réserves. | Partiel · dépôt à deux personnes testé en laboratoire |
| 76 | **Appel à contribution.** Un détenteur d’archives envoie une description et choisit qui pourra consulter le document avant de le remettre. | À construire |
| 77 | **Espace de traduction.** Répartir les passages par traducteur, comparer les solutions et gérer les termes dont la traduction dépend du contexte. | À construire |
| 78 | **Séance publique encadrée.** Organiser une rencontre avec texte autorisé, questions modérées, traduction et compte rendu relu. | À construire |
| 79 | **Dons documentaires.** Rendre un reçu au déposant avec inventaire des pièces, usages consentis et procédure de retrait. | Pilote · Ateliers, tests automatisés : reçu avec inventaire, usages consentis et retrait |
| 80 | **Médiation des signalements.** Assigner un litige à une équipe indépendante, communiquer une décision et permettre le réexamen du dossier. | À construire |

## 9 · Accessibilité, langues et ergonomie

| N° | Capacité et essai de réception | État |
|---|---|---|
| 81 | **Interface multilingue.** Basculer français, arabe et wolof sans perdre la lecture, les filtres ni les modifications non enregistrées. | À construire |
| 82 | **Typographie mixte.** Vérifier les chiffres, les sens d’écriture, les ligatures et les signes diacritiques sur un corpus wolofal fourni par des lecteurs compétents. | Partiel · direction automatique et taille ajustable |
| 83 | **Lecture sans écran.** Parcourir import, texte, passage suivant et arrêt du microphone sous TalkBack par gestes et au clavier. | Partiel · contrôles vérifiés par automatisation, essai humain requis |
| 84 | **Affichage basse vision.** Conserver les commandes, les diacritiques et la position en très gros caractères et à fort contraste. | Partiel · écran « Affichage » : interface agrandie jusqu’à 150 %, contraste renforcé, texte épais, sans débordement à 360–1280 px. Essai humain en très gros caractères à faire |
| 85 | **Commande mains libres.** Piloter la navigation par pédale, clavier ou contacteur externe sans déclencher le microphone. | Partiel · clavier et touches de changement de page dans le Studio ; wirds comptés avec les touches de volume sur Android (option). Pédales physiques à tester |
| 86 | **Mode simplifié familial.** Limiter l’écran à trois actions choisies sans ouvrir les documents privés ni les outils de gestion. | Fait · accueil réduit à 1 à 3 actions choisies (Coran, Direct, wirds, révision, lecture, audio), autres écrans fermés, sortie par une opération à calculer. Réglage local à l’appareil |
| 87 | **Lecture sur grand écran.** Projeter le texte source et la traduction sans exposer les notes personnelles, les commandes administratives ni les notifications. | Partiel · seconde fenêtre masquable sur le même ordinateur. Les notifications du système restent à régler par l’opérateur |
| 88 | **Édition à double volet.** Maintenir le même passage entre fac-similé, texte et annotations en tournant une tablette ou en changeant de fenêtre. | Partiel · feuillet et texte synchronisés selon la largeur. Pas de panneau de notes dans cette vue |
| 89 | **Saisie des écritures locales.** Proposer un clavier ajustable avec les lettres et signes d’une langue sélectionnée, sans transformer le texte original. | À construire |
| 90 | **Assistance pédagogique sourcée.** Répondre par extraits localisables, inclure les lectures divergentes et s’abstenir si aucune référence ne permet une réponse. | À construire |

## 10 · Préservation et exploitation durable

| N° | Capacité et essai de réception | État |
|---|---|---|
| 91 | **Sauvegarde complète vérifiable.** Restaurer hors ligne les originaux, toutes les versions, les preuves et les repères sur un second appareil, puis comparer les inventaires. | Partiel · édition courante et médias sélectionnés depuis le Studio, sans historique complet ni notes privées |
| 92 | **Conservation chiffrée.** Protéger les fonds sensibles au repos et vérifier les procédures de récupération avec des bibliothèques éprouvées. | Pilote · Ateliers, tests automatisés : WebCrypto (PBKDF2-SHA-256, AES-256-GCM) ; procédure de récupération à éprouver sur appareil |
| 93 | **Synchronisation entre appareils.** Résoudre deux modifications concurrentes hors ligne, montrer la fusion proposée et conserver les deux variantes. | Pilote · Ateliers, tests automatisés : fusion à trois voies conservant les deux variantes d’un vrai conflit |
| 94 | **Intégrité de l’archive.** Vérifier les originaux par empreinte, programmer un contrôle du fonds entier et restaurer une copie saine. | Partiel · contrôle individuel des originaux et vérification des médias au chargement, sans restauration automatique |
| 95 | **Gestion des volumes.** Prévoir l’espace avant chargement, déplacer les médias autorisés et conserver au moins les références quand le stockage est saturé. | Partiel · estimation avant transfert et contrôle du quota Android si disponible, sans déplacement de données |
| 96 | **Inventaire des supports.** Produire un bilan des documents, anomalies, couches manquantes et empreintes des transcriptions à transmettre au responsable. | Pilote · bilan JSON et filtres du Studio par auteur, minutage et zone à relier |
| 97 | **Évaluation de capacité.** Ouvrir un catalogue de 100 000 œuvres sur un appareil modeste, mesurer temps de recherche, mémoire et énergie puis publier les résultats. | À construire |
| 98 | **Distribution de collections hors réseau.** Transporter par carte mémoire des paquets signés, identifier l’émetteur autorisé et réconcilier les retraits. | Partiel · transfert privé vérifié par empreinte, sans signature d’émetteur ni liste de retraits |
| 99 | **Reprise après incident.** Restaurer une base isolée après perte simulée, mesurer les données récupérées et prouver le maintien des restrictions d’accès. | À construire |
| 100 | **Pilotage qualité et mise en service.** Suivre sur une matrice d’appareils les imports, l’accessibilité, les délais de réponse et les incidents, sans recueillir le contenu des lecteurs. | Partiel · tests automatisés du lecteur, du Studio, du bundle et de la base |

## Vérifications reproductibles

- [Lecteur et fabrication Android](../server/android/README.md)
- [Studio de préparation](../server/atelier/README.md)
- [Console du Cercle](../server/client/README.md)
- [Provenance, relecture et droits](../CONTENT_POLICY.md)

Les tests utilisent des textes techniques sans attribution religieuse. La reconnaissance de séances réelles nécessite un protocole séparé avec les détenteurs des enregistrements et les lecteurs des traditions concernées.
