# Carnet de douas

Un carnet pour tes intentions : ce que tu demandes, pour qui, et à quel moment tu veux y revenir. Tu l'écris avec tes mots. Il reste sur ton appareil, et un code peut le fermer.

Dans l'application : menu **Plus**, puis **Carnet de douas**. La ligne « Carnet de douas » de l'accueil y mène aussi.

![Toutes les intentions, celles du Fajr, le recueillement, le carnet fermé par un code](images/douas.jpg)

## Ce que le carnet ne fait pas

- **Il n'écrit rien à ta place.** TURÂTH ne propose aucune doua, aucune formule, aucun nombre de fois. Tout ce qui s'y lit vient de toi, ou du Coran quand tu joins un verset.
- **Il ne compte rien.** Ni série de jours, ni score, ni objectif. Le carnet dit seulement combien d'intentions il garde.
- **Il ne choisit pas l'heure à ta place.** Si tu veux un rappel, c'est toi qui la fixes. Quand ta ville est réglée dans [Heures de prière](PRIERES.md), le carnet te dit à quelle heure est le Fajr du jour.

## Écrire une intention

« Écrire » ouvre une feuille.

- **Ton intention**, jusqu'à 2 000 signes.
- **Pour qui, pour quoi** : mes parents, mes défunts, ma famille, santé, études et examens, projets, ou un mot à toi (« Autre… »). Ce mot te sera reproposé ensuite.
- **À quel moment y revenir** : Fajr, Vendredi, Nuit, ou un moment que tu as créé. Plusieurs moments sont possibles, aucun n'est obligé.
- **Un verset du Coran**, si tu veux : cherche par des mots de la traduction ou par une référence comme `2:186`. Le verset est toujours montré en entier, en arabe, avec sa référence et la traduction du sens de Muhammad Hamidullah. Une intention peut n'être qu'un verset.
- **Une date qui compte** (un examen, un voyage, un rendez-vous), avec l'heure à laquelle te prévenir.

Depuis le lecteur du Coran, la note d'un verset propose « En faire une intention dans mon carnet de douas » : la feuille s'ouvre avec ce verset déjà joint.

Le carnet garde jusqu'à 400 intentions.

## Y revenir

En ouvrant le carnet, l'onglet du moment est choisi pour toi : **Vendredi** le vendredi, **Fajr** en fin de nuit et le matin, **Nuit** le soir ; sinon **Toutes**. Les autres onglets restent à un appui.

- **Aujourd'hui.** Le jour d'une date notée, l'intention passe en tête du carnet.
- **La date est passée.** Le lendemain, elle attend que tu dises ce qu'il en est : exaucée, à garder sans la date, ou à ranger.
- **Chercher dans mon carnet** apparaît à partir de six intentions en cours, et trouve un mot dans ce que tu as écrit.

« Me recueillir » montre les intentions du moment une à une, en plein écran, sans rien d'autre. L'écran reste allumé. Les flèches, ou les touches d'un clavier, passent de l'une à l'autre.

## Une intention ouverte

- **Elle a été exaucée.** C'est toi qui le dis. Tu peux garder un mot de gratitude, pour toi seul. Elle rejoint la page « Exaucées », avec sa date.
- **Ranger** la met de côté sans l'effacer ; « La reprendre » la remet en cours.
- **Monter, Descendre** changent l'ordre dans un moment.
- **Confier à un proche** ouvre le partage du téléphone avec le texte de l'intention, et le verset s'il y en a un. Rien ne part sans ce geste.
- **Supprimer** demande une confirmation.

## Les moments

Dans les réglages du carnet (bouton en haut à droite) :

- Fajr, Vendredi et Nuit sont toujours là. Tu peux leur donner une heure.
- « Ajouter un moment » en crée un à toi : son nom, ses jours, son heure. Douze moments au plus.
- Retirer un moment ne retire pas ses intentions.

## Les rappels

**Sur Android**, un moment qui a une heure peut te prévenir par une notification, même carnet fermé et après un redémarrage du téléphone. Elle arrive à quelques minutes près.

- Elle ne montre jamais une intention.
- **Rappel discret** (par défaut) : « TURÂTH — C'est le moment que tu as choisi. »
- **Rappel nommé** : « Carnet de douas · Fajr ». Si ton téléphone masque le contenu des notifications sur l'écran verrouillé, c'est la version discrète qui s'y affiche.
- La toucher ouvre le carnet sur ce moment. Si le carnet est fermé par un code, le code est demandé d'abord.

**Sur iPhone**, une page ne peut pas envoyer ces notifications : le rappel passe par ton agenda. Ouvre un moment qui a une heure, puis « Ajouter à mon agenda » ; pour une date, « Ajouter le rappel à mon agenda ». Le rendez-vous ne contient aucune intention, et son titre suit le même choix, discret ou nommé.

## Fermer le carnet par un code

Réglages du carnet, « Choisir un code » : de 4 à 64 signes, chiffres ou lettres.

- Le carnet est alors **chiffré sur l'appareil** (AES-GCM 256 bits ; la clé est tirée du code par PBKDF2-SHA-256, 250 000 tours). Sans le code, ce qui est gardé est illisible.
- Il se referme seul : dès que tu le quittes, après une minute (par défaut) ou après cinq minutes.
- Après cinq codes faux, il faut attendre 30 secondes ; l'attente double ensuite, jusqu'à cinq minutes.
- **Le code ne peut pas être retrouvé**, ni par TURÂTH, ni par personne. « J'ai oublié mon code » ne peut qu'effacer le carnet. Note-le en lieu sûr.

Avec ou sans code, le contenu du carnet se masque dès que l'application passe à l'arrière-plan. Sur Android, l'écran du carnet ne peut pas être capturé et n'apparaît pas dans l'aperçu des applications récentes.

## Ce qui reste privé

- Rien n'est envoyé : ni compte, ni serveur, ni Tawfeex. Le carnet n'appelle aucune adresse.
- La recherche de l'application ne voit pas le carnet.
- En mode familial, le carnet n'est pas accessible.

## Sauvegarde

Le carnet part dans le fichier de sauvegarde de l'application (**Paramètres**, « Sauvegarder »).

- Fermé par un code, il y est chiffré, par ce même code.
- En restaurant, les intentions de la sauvegarde rejoignent celles du carnet, sans doublon. Une sauvegarde chiffrée demande d'abord le code qu'elle avait ; un carnet qui n'avait pas de code prend alors ce code.

## Limites

- Un code court ne protège que d'un regard. Quelqu'un qui aurait ton fichier de sauvegarde, ou la mémoire du téléphone, peut essayer tous les codes de quatre chiffres : pour ce cas, choisis une phrase.
- Le carnet ne se synchronise pas entre deux appareils : il passe de l'un à l'autre par le fichier de sauvegarde.
- Un rappel n'est pas exact à la minute, et Android peut le retarder quand le téléphone économise sa batterie.
- Sur iPhone, rien n'empêche une capture d'écran.

## Vérifié, et à confirmer sur l'appareil

À chaque compilation :

- les règles (intentions, moments, onglet du moment, rappels, fichier d'agenda, chiffrement, sauvegarde) par 24 essais sans écran, et les mêmes instants de rappel recalculés du côté Android ;
- les notifications, ce qu'elles ouvrent et l'écran protégé, par 10 essais sur un Android 15 simulé ;
- les écrans, dans un navigateur, à quatre tailles et dans les trois thèmes, horloge fixée, avec des textes d'essai ;
- l'édition iPhone : le fichier d'agenda, l'écran qui reste allumé, le masquage, puis le chiffrement dans le moteur de Safari.

Restent à confirmer sur un vrai téléphone : une notification reçue téléphone en veille et après un redémarrage, l'aperçu masqué dans les applications récentes, le fichier d'agenda ouvert par l'iPhone, le masquage quand on quitte l'application sur iPhone.
