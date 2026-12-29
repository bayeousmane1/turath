# Publier TURÂTH sur le Play Store

Tout se fait depuis un téléphone : la Play Console dans le navigateur, et la compilation sur GitHub. Ce guide suit l'ordre de la Play Console. Les réponses proposées décrivent l'application telle qu'elle est ; la déclaration reste celle du développeur, qui la relit avant de l'envoyer.

## 1. Avant de commencer

| Il faut | Détail |
|---|---|
| Un compte développeur Google Play | 25 $ US, une seule fois. Google vérifie l'identité : pièce d'identité et numéro de téléphone. |
| Une adresse e-mail publique | Elle s'affiche sur la fiche. Une adresse réservée à TURÂTH vaut mieux qu'une adresse personnelle. |
| Douze testeurs | Un compte personnel récent doit d'abord faire essayer l'application par au moins 12 personnes pendant 14 jours de suite. Quinze inscrits laissent une marge. |
| Trois courtes vidéos | Une par service qui continue écran éteint (partie 6). L'enregistreur d'écran du téléphone suffit. |

Compte environ trois semaines entre le premier envoi et l'ouverture à tous : 14 jours de test, puis l'examen de Google.

### Ouvrir le compte développeur

| La Play Console demande | Réponse |
|---|---|
| Type de compte | **Personnel**. Un compte « Organisation » exige un numéro D-U-N-S, que seule une structure enregistrée possède. |
| Nom du développeur | Le nom affiché sous l'application sur le Play Store. Il se choisit librement et peut être changé plus tard. |
| Site Web | `https://bayeousmane1.github.io/turath/` : la page d'accueil de TURÂTH. |
| Adresse e-mail de contact | L'adresse réservée à TURÂTH, si elle existe déjà ; sinon la tienne, à remplacer ensuite. |

Google vérifie ensuite ton identité, puis ton appareil avec l'application Play Console pour Android. Le compte s'ouvre après ces vérifications.

## 2. Le fichier à envoyer

Le Play Store prend un fichier `.aab` signé. La compilation GitHub le signe elle-même dès qu'elle connaît la clé d'envoi.

1. Sur GitHub, dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**.
2. Nom : `TURATH_CLE_ENVOI`. Valeur : tout le contenu du fichier de clé, d'un seul bloc. Ce fichier ne se partage pas, ne se photographie pas, et se garde en lieu sûr.
3. **Actions → TURATH 0.9.0 - Application Android → Run workflow**. Laisse le numéro vide pour le premier envoi.
4. À la fin, télécharge l'artefact **TURATH-0.9.0-Play-Store**, dézippe-le : le fichier `TURATH-0.9.0-Play-Store.aab` est celui que demande la Play Console.

Pour chaque envoi suivant, relance la compilation avec un numéro plus grand que le précédent : 91, puis 92. Le Play Store refuse deux fois le même.

Au premier envoi, la Play Console propose la « Signature d'application Play » : accepte. Google garde alors la clé qui signe l'application installée ; la clé d'envoi sert seulement à prouver d'où vient le fichier. Si elle se perd, l'assistance de Google peut la remplacer.

Les versions d'essai installées depuis GitHub portent un autre nom interne que celle du Play Store : les deux s'installent côte à côte. La nouvelle arrive vide. Pour y retrouver ses favoris, ses notes, ses wirds, ses livres en texte, son apprentissage et ses réglages : **Paramètres → Sauvegarder ou restaurer mes favoris et notes**, dans l'ancienne puis dans la nouvelle. Les PDF, les photos, les sons et les pages de Dollu ajoutés sont à remettre. Un Khatm Kamil ou un Dollu partagé en cours se finit dans l'ancienne : ne la désinstalle qu'après.

## 3. La fiche

| Champ | Valeur |
|---|---|
| Nom | `server/play/metadata/fr-FR/title.txt` |
| Description courte | `server/play/metadata/fr-FR/short_description.txt` |
| Description complète | `server/play/metadata/fr-FR/full_description.txt` |
| Icône 512 × 512 | `docs/app/icon-512.png` |
| Visuel d'en-tête 1024 × 500, captures de téléphone 1080 × 1920 et de tablette 1920 × 1080 | Produits par `python3 server/play/captures.py <construction> <sortie>` : douze écrans pris dans l'application, dans les dossiers `fiche/` et `tablette/`. Huit au plus par type d'appareil : les huit premiers. Les deux de Tawfeex demandent une base locale (`TAWFEEX_PG`, voir `server/client/README.md`) et ne montrent que les comptes d'exemple. |
| Catégorie | Livres et références |
| Site web | `https://bayeousmane1.github.io/turath/` |

Google déconseille les mots de prix ou de classement (« gratuit », « meilleur », « n° 1 ») dans le nom, la description courte, l'icône et les images. La description complète peut dire que tout est gratuit et sans publicité. `server/play/verify.py` le vérifie.

## 4. Contenu de l'application

| Question | Réponse |
|---|---|
| Règles de confidentialité | `https://bayeousmane1.github.io/turath/confidentialite/` |
| Annonces | Non, aucune publicité |
| Accès à l'application | Tout s'ouvre sans compte. Dans Tawfeex, publier, répondre, réserver et écrire en demandent un : donne à Google un compte d'essai, avec une adresse e-mail et un mot de passe créés pour cela. Ajoute cette phrase : « Dans Tawfeex, les pages marquées Exemple ont été écrites par l'équipe au nom de personnes inventées ; rien ne s'y vend. » |
| Public cible | 13 ans et plus. En dessous, Google applique des règles prévues pour les applications d'enfants. |
| Application d'actualités, de santé, de finance, d'État | Non |
| Identifiant publicitaire | Non : l'application n'en utilise pas |
| Autorisations | Aucune de celles que Google soumet à un formulaire (SMS, journal d'appels, tous les fichiers, position en arrière-plan). La position, le micro et la caméra ne servent que pendant que l'écran qui en a besoin est ouvert. |
| Suppression de compte | `https://bayeousmane1.github.io/turath/compte/`. La page donne les étapes, ce qui est supprimé et le délai. |

**Classification du contenu.** Catégorie : référence ou éducation. Aucune violence, aucun contenu sexuel, aucun jeu d'argent, aucun achat. Une seule réponse « oui » : les utilisateurs peuvent échanger entre eux (Tawfeex). Les règles sont acceptées à l'entrée ; chaque publication, réponse, message et avis sur un vendeur se signale, chaque membre se bloque, et ce que plusieurs membres signalent est masqué en attendant l'équipe.

## 5. Sécurité des données

Ne se déclare que ce qui quitte l'appareil vers le serveur de TURÂTH. La position, la récitation au micro, l'image de la caméra, les notes et le carnet de douas restent sur l'appareil : ils ne se déclarent pas. Les wirds et les livres non plus, sauf ce que l'utilisateur envoie lui-même : la progression de ses wirds vers son compte, les pages d'un Dollu qu'il partage.

| Donnée | Collectée | Obligatoire | Pour quoi |
|---|---|---|---|
| Adresse e-mail | Oui, si un compte Tawfeex est ouvert | Non | Gestion du compte |
| Identifiant utilisateur | Oui, si un compte Tawfeex est ouvert | Non | Gestion du compte |
| Nom | Oui : nom affiché sur Tawfeex, nom donné à un Kamil ou à un Dollu | Non | Fonctionnement de l'application |
| Numéro de téléphone | Oui, si l'organisateur d'un Kamil le demande | Non | Fonctionnement de l'application |
| Messages dans l'application | Oui, sur Tawfeex | Non | Fonctionnement de l'application |
| Photos et vidéos | Oui : celles que l'utilisateur joint à une publication ou à une réponse de Tawfeex | Non | Fonctionnement de l'application |
| Enregistrements vocaux | Oui : les voix qu'il enregistre et publie sur Tawfeex | Non | Fonctionnement de l'application |
| Autres contenus créés par l'utilisateur | Oui : publications, réponses et avis de Tawfeex, titres et textes d'un Kamil, d'un Dollu, d'une Séance | Non | Fonctionnement de l'application |
| Autres actions | Oui : ce qu'il aime, garde, suit ou réserve sur Tawfeex, et la progression de ses wirds s'il l'envoie | Non | Fonctionnement de l'application |
| Fichiers et documents | Oui, s'il partage un Dollu : les pages de ses textes | Non | Fonctionnement de l'application |
| Identifiants de l'appareil ou autres | Oui : un repère tiré au hasard par appareil, et un compteur de demandes | Oui | Fonctionnement, sécurité |

- Données partagées avec des tiers : **non**. L'hébergeur et le service d'e-mails travaillent pour TURÂTH.
- Données chiffrées pendant le transfert : **oui**.
- L'utilisateur peut demander la suppression de ses données : **oui**, à l'adresse de la partie 4.

## 6. Services de premier plan

Trois services continuent quand l'écran s'éteint. Pour chacun, la Play Console demande une phrase et le lien d'une vidéo qui montre le geste de l'utilisateur. Une vidéo non répertoriée sur YouTube convient.

| Type | Ce que fait TURÂTH | À filmer |
|---|---|---|
| Lecture multimédia | La récitation, « Écoute & Trajet » et les qaṣâ'id continuent écran éteint | Ouvrir une sourate, toucher lecture, éteindre l'écran : le son continue et la notification reste |
| Appareil connecté | Un Kamil « Sans Internet » relie les téléphones d'une même salle par le Wi-Fi | Créer un Kamil « Sans Internet », montrer la notification, rejoindre depuis un second téléphone |
| Synchronisation des données | L'organisateur d'un Kamil en ligne est prévenu de chaque prise | Créer un Kamil en ligne avec « Prise des parts : libre, et vous êtes prévenu », montrer la notification, puis une prise qui arrive |

Chaque service démarre par un geste et s'arrête depuis sa notification.

## 7. Le test fermé, puis l'ouverture

1. **Tests → Test fermé** : crée une liste de testeurs avec leurs adresses Google, puis envoie le fichier de la partie 2.
2. Transmets le lien d'inscription. Chaque testeur l'accepte, puis installe l'application depuis le Play Store.
3. Douze testeurs au moins doivent rester inscrits 14 jours de suite. Leurs remarques servent : Google demande ensuite ce que le test a appris.
4. **Demander l'accès à la production**, répondre aux questions, attendre l'examen.
5. Ouvre d'abord à une partie des utilisateurs (20 %, puis 50 %, puis tous) : un défaut se corrige avant d'avoir touché tout le monde.

## 8. Avant l'ouverture à tous

- Le site sert `confidentialite/` et `compte/` : ouvre encore une fois les deux adresses données à Google le jour de l'envoi.
- Le compte d'essai de Tawfeex fonctionne.
- Les demandes de suppression se lisent dans Tawfeex, côté administration, sous « Demandes de suppression ». Rien n'oblige à attendre : chacune peut être traitée le jour même, et au plus tard dans les 30 jours annoncés. La marche à suivre est dans `docs/CERCLE-OUVERT.md`, « Traiter une demande de suppression de compte ».
- Dans la console Google Cloud, l'écran de consentement de la connexion Google est « en production ». Dans la console Facebook, l'application est « en ligne ».
- Les e-mails de connexion de Tawfeex partent : crée un compte avec une adresse qui n'est pas dans l'équipe Supabase. Sans le réglage de `docs/CERCLE-OUVERT.md`, partie 5, personne d'autre que l'équipe ne peut s'inscrire par e-mail.
- Dans Tawfeex, **Moi › Santé de Tawfeex** est au vert. Pour un grand jour d'ouverture, prends la formule Pro de Supabase la veille : la gratuite s'arrête net quand elle est dépassée trop longtemps.
