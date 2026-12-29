# Tawfeex : mise en service et conduite

Tawfeex est l'espace d'échanges de TURÂTH : questions et réponses, partages, Marché et messages. On y lit sans compte ; un compte sert à agir. Tout est gratuit, et rien ne demande de PC : le navigateur de la tablette suffit.

- **Mettre en service** : les parties 1 à 5, à faire une seule fois. La cinquième ouvre l'inscription par e-mail à tout le monde.
- **Comprendre** : [ce que fait l'application](#ce-que-fait-lapplication), [comment se passe une réservation](#une-réservation-pas-à-pas).
- **Conduire Tawfeex** : [les écrans de l'équipe](#conduire-tawfeex), [ce que la formule gratuite permet](#ce-que-la-formule-gratuite-permet), [une demande de suppression de compte](#traiter-une-demande-de-suppression-de-compte).

> **Avant d'exécuter un script :** lance `server/sql/check-installed.sql` (lecture seule). Il liste les scripts de Tawfeex dans l'ordre et indique ceux déjà installés. `community-open.sql` exige `community-practice.sql` ; s'il manque, l'erreur est `schema "turath_reader" does not exist` et rien n'est modifié. Les autres fichiers `check-….sql` sont des essais pour une base jetable : ne les lance jamais ici. Mise à jour, limites d'usage et retour arrière : [Le serveur](SERVEUR.md).

## 1. Publication immédiate et lecture sans compte

Dans Supabase, ouvre **SQL Editor**, colle le contenu de `server/sql/community-open.sql` puis lance **Run**.

Effets :

- les publications paraissent tout de suite. Le signalement après coup et la modération restent actifs ;
- les publications créées à partir de ce moment sont lisibles sans compte. Seul le nom affiché de l'auteur apparaît ;
- les publications plus anciennes restent réservées aux membres connectés, sauf si leur auteur les ouvre ;
- chaque auteur peut réserver ses publications et ses réponses aux membres : *Moi › Qui peut me lire*.

Le fichier se termine par une requête facultative, laissée en commentaire. Elle sert à publier les envois restés « en attente de relecture ». Lis ces envois avant de la lancer.

Pour revenir en arrière, lance `server/sql/community-open-revert.sql`. Aucune publication n'est supprimée.

### Avis sur les vendeurs

Toujours dans **SQL Editor**, colle `server/sql/community-reviews.sql` puis **Run**. Les acheteurs dont la remise est confirmée pourront noter le vendeur (1 à 5 étoiles, commentaire facultatif). La note moyenne s'affiche dans la fiche de chaque livre, y compris pour les visiteurs sans compte, qui ne voient que l'initiale des auteurs d'avis. Pour revenir en arrière : `server/sql/community-reviews-revert.sql` (efface aussi les avis).

### Demander une réponse

Colle `server/sql/community-ask.sql` dans **SQL Editor** puis **Run**. Sous chaque question, le bouton « Demander une réponse » permet d'inviter jusqu'à 5 membres (abonnements, savants vérifiés, annuaire). La personne invitée le voit dans son **Activité**. Les blocages sont respectés ; limite de 30 demandes par jour. Un membre exclu ne peut plus s'en servir. Annulation : `server/sql/community-ask-revert.sql`.

### Wirds publiés

Dans **SQL Editor**, colle `server/sql/community-garde.sql` puis **Run**, et de même `server/sql/community-wird-catalog.sql`. Le catalogue des wirds devient lisible par tous (sans compte) et seule l'administration, avec son code à six chiffres, peut publier, remplacer ou retirer un wird. Format des fichiers : `docs/WIRDS-FORMAT.md`. Pour revenir en arrière : `server/sql/community-wird-catalog-revert.sql`.

### Les écrans de Tawfeex

Ce fichier est en place sur le serveur de TURÂTH depuis le 29 décembre 2026. Pour une autre base : en dernier, colle `server/sql/community-tawfeex.sql` puis **Run**. Sans lui, les écrans de la nouvelle version restent vides et disent « Cette fonction est en cours de mise à jour ». Il apporte :

- le fil « Pour toi », la recherche sans accents, le Marché par rayons, les réponses classées par utilité, les répliques, l'Activité ;
- un espace de fichiers nommé `tawfeex` pour les photos, les voix et les vidéos : elles ne pèsent plus sur la base ;
- la lecture sans compte des réponses et des photos **publiées à partir de ce moment**. Les réponses plus anciennes restent entre membres.

Rien n'est effacé ni réécrit, et le fichier se relance sans risque. L'application déjà installée continue de marcher avec ses anciens écrans. Elle ne sait pas montrer les photos, les voix et les dons de la nouvelle : une ligne le dit et invite à mettre TURÂTH à jour. Une demande de réservation qui attendait déjà n'est pas annulée : le vendeur reçoit d'abord son rappel.

**L'équipe se met à jour la première**, avant ce script ou le même jour. L'ancien écran « Signalements » ne montre pas ce que quatre signalements ont masqué : il paraîtrait vide alors que des choses attendent une décision.

Pour revenir en arrière : `server/sql/community-tawfeex-revert.sql`, qui garde toutes les données ; relancer `community-tawfeex.sql` remet tout en marche.

### Les comptes d'exemple

Trente personnes inventées montrent à qui arrive ce qu'on peut faire ici : un enseignant qui présente son livre, une réflexion avec sa source, une question sur le soufisme, un calligraphe, un dahira, des artisans au Marché. Pour les installer, relance d'abord `server/sql/community-tawfeex.sql`, qui a été complété pour eux, puis colle `server/sql/community-tawfeex-exemples.sql` et **Run**.

- **Tout le monde les voit**, avec la mention « Exemple ». Les vrais membres passent toujours devant : dans le fil, au Marché, dans la recherche et dans l'annuaire. Chacun peut les masquer pour soi, dans *Moi*, sous « Lecture ».
- **Rien ne se mélange.** Un membre lit, aime et garde leurs publications. Il ne peut ni leur répondre, ni leur écrire, ni réserver chez eux. Eux n'agissent jamais avec un vrai membre, sauf l'administration qui les essaie.
- **Seule l'administration s'y connecte.** Leur mot de passe naît dans la base et reste dans son coffre. Il n'est écrit ni dans l'application, ni dans ce dépôt.
- **Leur vie est inventée, pas ce qu'ils enseignent.** Chaque verset et chaque hadith porte sa référence ; les dates et les œuvres anciennes ont été vérifiées. Aucun de ces comptes n'a la marque « Savant vérifié ».
- **Leurs photos ne coûtent rien au serveur** : elles sont livrées avec l'application, et avec le site pour l'iPhone. Une application installée avant eux n'a pas ces photos : elle ne montre aucun exemple, et marche comme avant.

Relancer le fichier les remet à neuf. Pour les retirer avec tout ce qu'ils ont écrit : `server/sql/community-tawfeex-exemples-revert.sql`. Les vrais membres gardent tout.

## 2. Retour de connexion vers l'application

Dans Supabase, ouvre **Authentication › URL Configuration › Redirect URLs** et ajoute :

```
org.turath.cercle://auth
```

L'édition pour iPhone et navigateur montre l'entrée par e-mail. Pour y ouvrir aussi Google et Facebook, ajoute à la même liste `https://bayeousmane1.github.io/turath/app/tawfeex/index.html`, puis demande que les deux boutons soient affichés.

## 3. Google

1. Ouvre <https://console.cloud.google.com>, crée un projet (gratuit), puis ouvre **APIs et services › Écran de consentement OAuth**. Choisis *Externe*, nomme l'application TURÂTH et ajoute ton adresse de contact.
2. Ouvre **Identifiants › Créer des identifiants › ID client OAuth** et choisis le type *Application Web*.
3. Dans **URI de redirection autorisés**, ajoute `https://fsktclgccjayztlmorwy.supabase.co/auth/v1/callback`.
4. Copie l'**ID client** et le **code secret**.
5. Dans Supabase, ouvre **Authentication › Sign In / Providers › Google**. Active le fournisseur, colle l'ID et le secret, puis enregistre.

## 4. Facebook

1. Ouvre <https://developers.facebook.com>, crée une application de type *Consommateur*, puis ajoute le produit **Facebook Login**.
2. Dans **Paramètres de Facebook Login › URI de redirection OAuth valides**, ajoute `https://fsktclgccjayztlmorwy.supabase.co/auth/v1/callback`.
3. Dans **Paramètres › Général**, copie l'ID de l'application et la clé secrète. Ajoute l'URL de la politique de confidentialité, puis passe l'application en mode *Live* pour que tout le monde puisse se connecter.
4. Dans Supabase, ouvre **Authentication › Sign In / Providers › Facebook**, colle les deux valeurs et enregistre.

Tant qu'un fournisseur n'est pas activé, son bouton renvoie une erreur du serveur. La connexion par e-mail reste disponible.

## 5. Les e-mails de connexion

Sans ce réglage, Supabase n'écrit qu'aux adresses de l'équipe du projet. Personne d'autre ne peut alors ouvrir un compte par e-mail, ni retrouver son mot de passe. Google et Facebook n'envoient aucun e-mail : ils marchent sans lui.

Le plus simple est une adresse Gmail réservée à TURÂTH. C'est gratuit, et elle peut aussi servir d'adresse publique sur le Play Store.

1. Crée cette adresse Gmail, puis active la **validation en deux étapes** dans son compte Google.
2. Avec ce compte, ouvre <https://myaccount.google.com/apppasswords>. Crée un mot de passe d'application nommé TURÂTH et copie ses seize lettres : elles ne s'affichent qu'une fois. Ne les envoie à personne.
3. Dans Supabase, ouvre <https://supabase.com/dashboard/project/_/auth/smtp>, choisis le projet et active l'envoi par ton propre service (**custom SMTP**). Remplis :

| Champ | Valeur |
|---|---|
| Adresse de l'expéditeur (*Sender email*) | l'adresse Gmail de TURÂTH |
| Nom de l'expéditeur (*Sender name*) | TURÂTH |
| Serveur (*Host*) | `smtp.gmail.com` |
| Port | `465` |
| Identifiant (*Username*) | la même adresse Gmail |
| Mot de passe (*Password*) | les seize lettres, sans espace |

4. Enregistre. Dans Tawfeex, crée ensuite un compte d'essai avec une adresse qui n'est pas dans l'équipe : le message doit arriver en une minute ou deux.

Gmail envoie 500 messages par jour au plus, puis refuse pendant 1 à 24 heures. Supabase en laisse partir 30 par heure, un chiffre à changer dans **Authentication › Rate Limits**. Un compte ne demande qu'un message, à l'inscription. Au-delà, l'application le dit et propose Google ou Facebook.

Pour une foule, il faut un nom de domaine et un service d'envoi. Brevo en offre 300 par jour, puis il se paie. On ne change alors que les valeurs du tableau.

## Ce que fait l'application

- **Sans compte**, on lit le fil, les réponses, le Marché et les pages des membres. Aimer, répondre, réserver, écrire ou publier propose Google, Facebook ou l'e-mail. Après la connexion, l'application reprend le geste commencé, sur la même publication.
- **Rester connecté** est coché par défaut. Seul le jeton de renouvellement est gardé, dans l'espace privé de Tawfeex sur cet appareil. *Se déconnecter* l'efface, avec les textes commencés.
- **Si la connexion expire** en plein geste, on se reconnecte et la page reprend où elle était. Sur un téléphone partagé, une autre personne qui se connecte ne voit pas ces pages, et rien de ce qui attendait ne part sous son nom.
- La connexion Google ou Facebook s'ouvre dans le navigateur du téléphone : Google refuse les connexions faites dans une vue intégrée. Le retour se fait par `org.turath.cercle://auth`, avec une vérification PKCE.
- **Partager** donne un lien court, `…/turath/t/?…`. Il s'ouvre dans n'importe quel navigateur, sans compte ni application. La page propose ensuite de découvrir TURÂTH.
- **Rien ne se perd** : un texte commencé, ses photos et sa voix restent sur le téléphone. L'envoi continue pendant qu'on lit ; une ligne au-dessus des onglets dit où il en est. Si le réseau coupe ou si l'application se ferme, « Reprendre » le termine, sans publier deux fois.
- **Messages** : la publication dont on parle reste attachée au premier message. Un message qui n'est pas parti se voit et repart tout seul au retour du réseau. « Envoyé » et « Lu » s'affichent sous le dernier. Chaque conversation a son brouillon et sa recherche.
- **Photos, voix, vidéos** : une photo part en deux tailles, réduites sur le téléphone. Une vidéo pèse 8 Mo au plus, une voix dure 3 minutes au plus. Le lieu que l'appareil photo y inscrit est retiré avant l'envoi. « Économiser mes données » ne charge les photos que quand on les touche.
- La **synchronisation des wirds** se lance uniquement depuis l'écran Wirds, avec le mode *Suivre sur tous mes appareils*. Elle se confirme d'un toucher dans Tawfeex. Seuls les compteurs, les dates et les rythmes sont envoyés.

## Une réservation, pas à pas

Tawfeex n'encaisse rien : l'argent passe de la main à la main, au moment de la remise. Chacun voit dans **Activité** ce qu'on attend de lui, et retrouve tout dans **Moi › Réservations**.

| Étape | Ce qui se passe |
|---|---|
| 1. Demande | L'acheteur confirme le prix affiché. Un exemplaire est mis de côté. |
| 2. Accord | Le vendeur accepte ou refuse. Sans réponse, il reçoit un rappel au bout de deux jours. Au bout de cinq, et jamais moins de trois jours après ce rappel, la demande s'annule, l'exemplaire redevient libre et les deux en sont avertis. |
| 3. Remise | Ils conviennent du lieu par message. Le vendeur déclare « C'est remis ». |
| 4. Réception | L'acheteur confirme, ou dit « Je n'ai rien reçu ». Il peut ensuite noter le vendeur, de 1 à 5, avec un commentaire facultatif. |

Qui refuse ou annule peut donner un motif : l'autre personne le lit. L'exemplaire revient alors dans l'annonce. Un don suit le même chemin, sans prix.

Qui coupe « Montrer mon profil » ne publie plus et ne vend plus : ce qu'il a déjà publié se lit encore, mais ses annonces ne se réservent plus. Les demandes déjà faites suivent leur cours.

## Conduire Tawfeex

Tout est dans l'onglet **Moi**, sous « Équipe ». Ces lignes n'apparaissent qu'aux comptes de l'équipe. Une pastille rouge sur « Moi » dit combien de choses t'attendent.

| Écran | À quoi il sert |
|---|---|
| À relire | Tout ce que les membres ont signalé, dans une seule file. Pour une publication ou une réponse, « Garder » la laisse ou la remet en ligne, « Masquer » l'enlève, avec un motif que l'auteur lira. Quand quatre membres différents signalent la même chose, elle est masquée d'office en attendant ton avis. Un profil, un message privé ou une annonce de savant arrivent au même endroit : « Sans suite », « Réglé », « Suspendre » le compte ou « Retirer » l'annonce, avec ta raison, gardée pour l'équipe. D'un message privé, tu ne lis que celui qu'on t'a signalé, jamais la conversation. |
| À valider | Les publications en attente, quand la relecture avant la mise en ligne est choisie. Pour une annonce, tu peux changer la marge : le nouveau prix est proposé à l'auteur, qui l'accepte ou non. Un refus demande un motif, que l'auteur lit et peut corriger. |
| Règles et marge | Mise en ligne immédiate ou relue d'abord, et la marge sur les ventes |
| Santé de Tawfeex | Ce qui se remplit, et le moment où il faudra payer |
| Comptes d'exemple | Entrer dans l'un des trente comptes pour tout essayer, les cacher à tous ou les remettre à neuf |
| Console d'administration | Membres, invitations, savants vérifiés, wirds, demandes de suppression |

Le menu ⋯ d'une publication permet aussi de l'**épingler en haut du fil** pendant sept jours.

### Tout essayer avec les comptes d'exemple

1. Ouvre **Moi › Comptes d'exemple**. Chaque compte dit quoi essayer, et ce qui attend chez lui.
2. Touche **Entrer**. Un bandeau doré dit chez qui tu es. Tu publies, réponds, réserves et écris à sa place.
3. **Mon compte**, sur le bandeau, te ramène au tien, sans mot de passe ni nouveau code. Le nom, à droite, passe directement à un autre compte : pratique pour jouer l'acheteur puis le vendeur.
4. **Remettre à neuf** efface tes essais : les trente comptes reviennent comme au premier jour.

| Pour essayer | Entre chez |
|---|---|
| Accepter une réservation, répondre à un message | Oustaz Idrissa Sall |
| Changer le nombre d'exemplaires, déclarer une remise | Oustaza Aïda Ndour |
| Écrire une réflexion sur un fond de couleur, avec des mots dorés | Imam Souleymane Camara |
| Choisir la meilleure réponse à sa question sur l'arabe sans voyelles | Aminata Ly |
| Dire qu'un colis n'est pas arrivé, ou qu'il est bien reçu | Rokhaya Mbaye |
| Changer un prix, puis mettre le nombre d'exemplaires à zéro | Alioune Faye |
| Publier un album de photos | Coumba Niang |
| Publier un message vocal | Modou Sarr |

Dans la **Console d'administration**, la demande d'Oustaz Idrissa Sall permet d'essayer l'accord ou le refus de la marque « Savant vérifié ». Remettre à neuf la fait revenir.

Pour ouvrir un de ces comptes sur un second téléphone, touche ⋯ à côté de lui : son adresse et le mot de passe se copient. Cette adresse n'appartient à aucune messagerie. Aucun e-mail n'en part et aucun n'y arrive.

### Le code à six chiffres

Les actions de l'équipe exigent une double authentification. Il ne s'agit pas d'un code à connaître, mais d'une application gratuite à installer :

1. Installe **Google Authenticator** ou **Microsoft Authenticator** sur la tablette ou sur un téléphone.
2. Dans Tawfeex, ouvre **Moi**, puis l'un des écrans de l'équipe. Un QR code s'affiche. Scanne-le avec l'application, ou saisis la clé affichée en dessous.
3. Saisis le code à 6 chiffres affiché par l'application.

Si un essai précédent est resté inachevé, touche **Annuler les essais inachevés**, puis recommence. Garde l'application d'authentification : elle donne un nouveau code à chaque connexion. Publier et répondre ne demandent jamais ce code.

## Ce que la formule gratuite permet

**Moi › Santé de Tawfeex** montre en pour cent ce qui se remplit : la place dans la base, les photos et les voix, les comptes actifs du mois, le trafic. Une phrase en haut dit s'il faut agir. Dès 60 %, une ligne prévient aussi l'administration en haut de son fil.

**Au-delà de la formule gratuite**, Supabase ne facture rien. Il écrit à l'adresse de facturation, laisse un délai, puis arrête tout le projet jusqu'au mois suivant : Tawfeex, la connexion, les Kamils, les Dollu, les séances. Au deuxième dépassement, il n'y a plus de délai. Garde donc un œil sur cette boîte. Prendre la formule Pro rétablit tout aussitôt.

Tawfeex freine avant d'en arriver là :

- à 85 % de la part des photos, elles attendent qu'on les touche, pour tout le monde. Celles déjà reçues sur l'appareil se montrent toujours. Elles reviennent seules quand le mois s'allège ;
- quand le texte du fil a pris sa part, chacun garde une petite lecture par jour, et le reste va aux Kamils, aux Dollu et aux wirds ;
- quand les fichiers sont pleins, on publie encore du texte.

« Photos au toucher, pour tous », dans le même écran, freine tout de suite.

| Ce qui compte | Formule gratuite de Supabase | Ce que Tawfeex s'accorde |
|---|---|---|
| Base de données | 500 Mo | tout ce qui est écrit : publications, réponses, messages, Kamils, Dollu, séances |
| Photos, voix, vidéos | 1 Go | 950 Mo, dont 60 Mo au plus par membre |
| Comptes actifs dans le mois | 50 000 | seulement ceux qui se connectent : lire sans compte n'y entre pas |
| Ce que la base envoie (« Fil, Dollu, wirds et longues listes ») | 5 Go par mois | 3 Go pour le fil, le reste pour les Kamils, les Dollu et les wirds |
| Photos, voix et vidéos chargées | 5 Go par mois | 5 Go, freinés à 85 % |

Par membre et par jour : 20 publications, 60 réponses, 120 répliques, 30 réservations, 80 fichiers (une photo en compte deux).

Une photo du fil pèse environ 40 Ko, une photo ouverte en grand 170 Ko, et chaque appareil ne la reçoit qu'une fois. À cent photos par personne et par mois, 5 Go suffisent à environ 1 300 personnes. Ce sont les photos qui diront les premières qu'il faut une formule plus grande.

Le trafic des photos est une estimation : l'hébergeur les envoie sans passer par la base, et chaque appareil annonce combien il en a reçu, sans dire lesquelles. La ligne « Fil, Dollu, wirds et longues listes » additionne les grandes lectures ; les petites réponses (la connexion, un message, un « j'aime ») n'y sont pas. Le chiffre exact, pour tout le projet, se lit dans Supabase, page **Usage**.

### Le jour où il faut payer

1. Dans Supabase, ouvre **Organization › Billing** et prends la formule **Pro** : 25 $ par mois pour un projet, sans engagement. Garde le « Spend Cap » activé : la facture ne monte pas toute seule.
2. Dans Tawfeex, ouvre **Moi › Santé de Tawfeex** et touche **J'ai pris la formule Pro**.

Toutes les limites se relèvent d'un geste, y compris celles des Kamils, des Dollu, des séances et des wirds. Il n'y a rien à installer, et « Revenir à la formule gratuite » fait l'inverse.

| | Gratuite | Pro |
|---|---|---|
| Base de données | 500 Mo | 8 Go |
| Fichiers, et par membre | 950 Mo, 60 Mo | 95 Go, 500 Mo |
| Photos, voix et vidéos chargées par mois | 5 Go | 240 Go |
| Ce que la base envoie par mois, dont le fil | 5 Go, dont 3 | 250 Go, dont 120 |
| Comptes actifs dans le mois | 50 000 | 100 000 |

Sur une base d'essai de 500 000 publications, 50 000 membres et 280 000 fichiers, réglée comme la vraie, ouvrir Tawfeex prend 27 millièmes de seconde au serveur, et une mise à jour de `community-tawfeex.sql` quelques secondes.

Le ménage se fait surtout tout seul : quand un membre ouvre Tawfeex, son téléphone efface les fichiers à lui qui ne servent plus depuis un jour (envoi interrompu, publication retirée sans réseau, vente finie après le retrait de l'annonce). « Faire de la place », en bas du même écran, s'occupe du reste : les comptes supprimés et les membres qui ne sont pas revenus.

Un fichier effacé quitte le serveur tout de suite. Le réseau de Supabase peut encore en servir une copie quelque temps : l'application lui demande de ne pas la garder plus d'une semaine. L'effacement immédiat partout fait partie de leur formule payante.

## Traiter une demande de suppression de compte

Seule la personne connectée à son compte peut déposer la demande, depuis l'application ou depuis la page `compte/` du site : il n'y a pas d'identité à vérifier à part. Rien n'oblige à attendre ; le site annonce 30 jours au plus.

1. Dans Tawfeex, ouvre **Moi › Console d'administration**, puis **Demandes de suppression › Afficher les demandes**. Chaque demande montre l'identifiant du compte et la date.
2. Touche **Commencer l'examen**. La personne ne peut plus retirer sa demande. Rien n'est encore supprimé.
3. Dans Supabase, ouvre **Authentication › Users**, retrouve le compte par cet identifiant, puis choisis **Delete user** dans le menu de sa ligne.
4. Dans Tawfeex, ouvre **Moi › Santé de Tawfeex** et touche **Faire de la place** : les photos, les voix et les vidéos du compte supprimé sont effacées à leur tour.

Le profil, les publications, les réponses, les réservations, les favoris, les messages, la progression des wirds et la demande elle-même partent avec le compte à l'étape 3. Restent les lignes du journal de l'administration, où le compte ne figure plus que par son identifiant, et la copie d'un message qu'une autre personne aurait signalé. Ce que la personne garde sur son appareil n'est pas touché.
