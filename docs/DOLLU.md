# Mes Dollu et Distribution Qaṣâ'id

Sur l'accueil, ouvre la carte **Mes Dollu et distribution** ; ou, dans Livres, l'onglet Dollu. Deux écrans s'y trouvent : **Mes Dollu**, tes recueils à réciter régulièrement, et **Distribution Qaṣâ'id**, pour répartir des récitations dans un cercle. Sans partage, tout reste sur ton appareil.

## Mes Dollu

Un Dollu réunit plusieurs textes dans l'ordre où tu les récites.

- **Ajouter.** « Ajouter PDF / Appli » prend un PDF, des photos de pages, un texte que tu colles ou écris sur place (quatorze lignes par page), un texte déjà présent dans tes livres, ou seulement un titre. Chaque texte garde ses pages ; le Dollu les numérote à la suite, d'un bout à l'autre.
- **Lire.** « Ouvrir & Lire » reprend à la page laissée. On tourne en glissant, avec les flèches ou au clavier ; la lune adoucit la page pour le soir, et l'écran reste allumé.
- **Organiser.** Les textes se déplacent, se renomment et se retirent sans toucher aux autres.
- **Planning.** Touche les jours où tu récites ce Dollu, puis jusqu'à quatre heures. « Semaine : 4 / 7 jours » compte les jours prévus où tu es allé jusqu'à la dernière page.
- **Rappels.** Activés, ils sonnent sur Android aux jours et heures choisis ; toucher la notification ouvre le Dollu à ta page. Ils restent sur l'appareil. Android peut les retarder de quelques minutes pour épargner la batterie.

Aucun compteur de série, aucun classement : le planning est un aide-mémoire, et il est facultatif.

## Partager un Dollu

« Partager QR / Lien » envoie les pages du Dollu et donne un code de 6 signes, un lien et un QR.

- **Sans application pour les invités.** Le lien ouvre une page web légère (16 Ko transmis). Dans TURÂTH, le même code s'écrit dans « Rejoindre ».
- **Laisser suivre mes pages.** Activé, chaque lecteur voit la page que tu lis, et elle tourne quand tu tournes. Un lecteur peut feuilleter seul : un bouton le ramène à ta page.
- **Présents.** L'écran indique combien d'appareils sont connectés.
- **Arrêter.** « Arrêter le partage » efface aussitôt les pages envoyées. Sinon, tout s'efface après 14 jours sans activité.

Un partage accepte 40 textes, 400 pages et 24 Mo. Les pages sont allégées avant l'envoi.

## Distribution Qaṣâ'id

L'organisateur choisit les textes et, pour chacun, combien de fois il doit être récité (de 1 à 99).

- **Prendre.** Chacun ouvre le lien ou le QR, choisit un texte et dit combien de fois il le prend. L'écran annonce ce qui restera libre pour les autres.
- **Jamais deux fois.** Si deux personnes prennent au même instant, la seconde reçoit « Il n'en reste que 1 » et choisit de nouveau. Une récitation n'est jamais donnée deux fois.
- **Avancer.** « J'ai terminé une récitation » en compte une, « Corriger (−1) » en retire une, « Rendre ma part » libère ce qui ne sera pas fait. Ce qui est déjà récité reste acquis.
- **Noms.** Le nom est facultatif et n'est vu que de l'organisateur.
- **Organisateur.** Il suit chaque texte et chaque personne, change un objectif, ajoute ou retire un texte, envoie le bilan et termine la distribution.
- **Sans Internet.** La distribution peut aussi se tenir sur le seul appareil de l'organisateur, qui note lui-même qui prend quoi.

## Installation

1. **Base.** Exécuter `server/sql/community-garde.sql` (les limites d'usage), puis `server/sql/community-dollu.sql`. Relancer les mêmes fichiers les met à jour sans rien perdre. `check-dollu.sql` est un essai pour une base jetable : ne jamais le lancer en ligne. Ordre, limites et retour arrière : [Le serveur](SERVEUR.md). `community-dollu-revert.sql` retire tout, Dollu compris.
2. **Page des invités.** Elle est servie par GitHub Pages depuis `docs/d/`, à l'adresse `https://bayeousmane1.github.io/turath/d/`. Elle est fabriquée par `server/android/dollu/build_page.py` ; si l'adresse change, modifier `LIEN` dans `server/android/dollu/install.py`.

## Vie privée

Aucun compte. Le code de 6 signes suffit pour lire et pour prendre une part : ne le donne qu'à ton cercle. La base ne garde qu'une empreinte du secret de l'organisateur et des appareils. Les noms ne sont rendus qu'à l'organisateur. Les tables sont fermées : seule la fonction `community_dollu` y accède.

## Limites connues

- La page des invités interroge la base toutes les 2 secondes pour un Dollu suivi, toutes les 4 secondes pour une distribution : une page tournée arrive avec ce délai.
- Une connexion peut créer 150 partages par jour et envoyer 100 Mo de pages. Une soirée de 300 lecteurs sur 20 pages en images prend à elle seule 2 à 3,4 Go de données.
- Les rappels ne sont pas des alarmes exactes. Android peut livrer un rappel jusqu'à une heure après ; au-delà (téléphone éteint), il n'est pas rattrapé.
- Les notifications, le partage et la lecture du QR par un autre téléphone n'ont pas été essayés sur de vrais appareils.

## Vérifications

- `dollu.test.cjs` : pagination, planning, suivi des pages, répartition, bilan.
- `check_sql.sh` : installation, 50 contrôles, mêmes réponses que les règles de l'appareil sur 1 920 opérations au hasard, 80 prises au même instant sans doublon, puis retrait complet, sur une base PostgreSQL d'essai.
- `check_dollu.py` : tous les écrans dans un navigateur, à 360, 393, 800 et 1280 px, dans les trois thèmes.
- `check_page.py` : la page des invités avec deux lecteurs et un guide, une prise disputée, une coupure de réseau.
- `DolluReglesTest.java` et `essai/DolluRappelTest.java` : les rappels, exécutés sur Android 15 avec les vrais fichiers de l'application (alarme, notification, redémarrage, notifications refusées).
