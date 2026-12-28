# Séance de dahira

Une soirée, un seul lien. La **Séance** réunit sur une fiche le programme du soir et ce qu'il ouvre : le Khatm Kamil, le Dollu, la Distribution Qaṣâ'id. Un seul QR Code à l'entrée, ou un seul message sur WhatsApp, suffit pour tout le monde.

Dans l'application : sur l'accueil, la carte **Séance de dahira**, sous celle du Khatm Kamil. Elle est aussi dans le menu **Plus**. Sans partage, tout reste sur ton appareil.

## Préparer la fiche

« Préparer une séance » ouvre un formulaire court.

- **L'essentiel.** Un nom, et si tu veux : le groupe ou le dahira, le lieu, un mot d'accueil.
- **Quand.** Une date, chaque semaine le même jour, ou sans date. L'heure est facultative.
- **Le programme.** Cinq étapes sont proposées (Ouverture, Khatm Kamil, Dollu, Distribution Qaṣâ'id, Douas de clôture). Tu les renommes, les déplaces, les retires, tu en ajoutes : jusqu'à 24. Chaque étape peut avoir son heure, et dire ce qu'elle ouvre.

Ce que tu écris est gardé à chaque frappe : quitter l'écran ne fait rien perdre. Rien n'est envoyé tant que tu ne partages pas.

## Partager : un lien, un QR Code

« Créer le lien et le QR Code » donne un code de 6 signes, un lien et un QR.

- **Sans application pour les invités.** Le lien ouvre une page web légère (13 Ko transmis), en français, en anglais ou en arabe selon le téléphone ; trois boutons changent de langue.
- **À l'entrée.** Le bouton en haut à droite affiche le QR Code en grand ; l'écran reste allumé tant qu'il est affiché.
- **Sur WhatsApp.** « Envoyer l'invitation » prépare le message : le nom en gras, la date, le lieu, ce que la séance ouvre, le lien.
- **Dans l'agenda.** « Ajouter à mon agenda » ouvre l'agenda du téléphone sur le rendez-vous, prérempli : deux heures par défaut, la journée entière s'il n'y a pas d'heure, une répétition si la séance revient chaque semaine. Rien n'y est écrit sans toi. Les invités reçoivent un fichier que tous les agendas savent lire.

Le lien ne change jamais : tu peux modifier la fiche après l'avoir envoyée.

## Rattacher le Kamil, le Dollu, la distribution

Sous « Ce que la séance ouvre », chaque étape concernée a son bouton « Rattacher ».

- Tes Kamils en ligne, tes Dollu partagés et tes distributions en ligne sont proposés : un appui suffit.
- Rien à proposer encore ? La feuille le dit et t'y mène : « Créer le Kamil de cette séance », « Ouvrir Mes Dollu », « Ouvrir la Distribution Qaṣâ'id ».
- Le formulaire du Kamil dit pour quelle séance il est créé et porte déjà son nom, que tu peux changer. Dès qu'il est créé en ligne, tu reviens sur la fiche : il y est déjà rattaché.
- Pour un Dollu ou une distribution, reviens sur la fiche dans la demi-heure : ce que tu viens de mettre en ligne se rattache tout seul.
- Un Kamil « Sans Internet » n'est pas proposé : il vit sur le Wi-Fi d'une salle, et le lien de la séance ne pourrait pas l'ouvrir.
- Sinon, écris le code de 6 signes, ou colle le lien reçu. Un lien de Kamil n'est accepté que sur l'étape du Kamil.
- Une étape sans lien affiche « Bientôt » chez les invités, et son bouton apparaît dès que tu rattaches.

Chez les invités, le Kamil ouvre la page des participants, le Dollu et la distribution leur page des invités. Dans l'application, ce qui est à toi s'ouvre sur ton écran d'organisateur.

## Pendant la séance

Sous « En direct », un bouton doré dit ce qui vient : « Commencer : Ouverture », puis « Passer à : Khatm Kamil », jusqu'à « Terminer la séance ». Toucher un numéro du programme mène tout droit à son étape.

Chez chacun, l'étape en cours passe en tête de page, avec le grand bouton de ce qu'elle ouvre et l'annonce de la suite. Les étapes passées sont cochées.

L'écran indique combien d'appareils ont ouvert la fiche.

## Une séance reçue

Avec TURÂTH, « Ouvrir une séance reçue » accepte le code ou le lien. La séance rejoint « Séances reçues » et se relit sans réseau. Le jour venu, elle s'affiche tout en haut de l'accueil.

Sans TURÂTH, la page web fait la même chose. Après une première visite, elle se rouvre même sans réseau, avec la dernière fiche reçue.

## Sans réseau

- Un changement fait sans connexion est gardé ; un bandeau le signale, et il part dès que le réseau revient.
- Créer le lien, et dire à tous quelle étape commence, demandent Internet.

## Sauvegarde et suppression

- Les séances que tu organises sont dans le fichier unique de sauvegarde (Paramètres). Après un changement de téléphone, le même lien et le même QR Code restent modifiables. Les séances reçues n'y sont pas : elles se rouvrent avec leur code ou leur lien.
- « Arrêter le partage et supprimer » efface la fiche en ligne : le lien et le QR Code ne marchent plus. Le Kamil, le Dollu et la distribution rattachés ne sont pas touchés.

## Installation

1. **Base.** Exécuter `server/sql/community-garde.sql` (les limites d'usage), puis `server/sql/community-seance.sql`. Relancer les mêmes fichiers les met à jour sans rien perdre. `check-seance.sql` est un essai pour une base jetable : ne jamais le lancer en ligne. Ordre, limites et retour arrière : [Le serveur](SERVEUR.md). `community-seance-revert.sql` retire tout, fiches comprises.
2. **Page des invités.** Elle est servie par GitHub Pages depuis `docs/s/`, à l'adresse `https://bayeousmane1.github.io/turath/s/`. Elle est fabriquée par `server/android/seance/build_page.py` ; si l'adresse change, modifier `SITE` dans `server/android/seance/install.py`.

## Vie privée

Aucun compte, aucun nom demandé aux invités. Le code de 6 signes suffit pour lire la fiche, et la fiche mène à ce qui y est rattaché : ne le donne qu'à ton cercle. La base ne garde qu'une empreinte du secret de l'organisateur et du repère de chaque appareil, tiré au hasard. Aucun lien n'est accepté dans les textes d'une fiche. Les tables sont fermées : seule la fonction `community_seance` y accède. Une fiche que son organisateur n'a pas ouverte depuis 400 jours est effacée.

## Limites connues

- Le jour de la séance, l'étape en cours arrive chez les invités en 15 secondes au plus ; un autre jour, en 30 secondes au plus. Elle arrive tout de suite s'ils reviennent sur la page.
- Une connexion peut créer 100 fiches par jour : au-delà, la création attend le lendemain.
- Le compte des appareils s'arrête à 5 000.
- La lecture du QR Code par un autre téléphone, l'agenda d'Android et la page sur iPhone n'ont pas été essayés sur de vrais appareils.

## Vérifications

- `seance.test.cjs` : la fiche et ses refus, la date en clair, le rendez-vous pour l'agenda, l'invitation.
- `check_sql.sh` : installation, 24 contrôles, mêmes réponses que les règles de l'appareil sur 1 214 opérations au hasard, puis retrait complet, sur une base PostgreSQL d'essai.
- `check_seance.py` : tous les écrans dans un navigateur, à 360, 393, 800 et 1280 px, dans les trois thèmes et en affichage agrandi.
- `check_page.py` : la page des invités, l'étape en direct, l'agenda, le partage, les trois langues, la coupure de réseau et la réouverture sans réseau.
- `SeanceReglesTest.java` : les écrans et les actions permis, le rendez-vous confié à l'agenda.
