# Tawfeex ouvert : mise en service

Quatre réglages, tous gratuits, à faire une seule fois. Aucun ne demande de PC : le navigateur de la tablette suffit.

> **Avant d'exécuter un script :** lance `server/sql/check-installed.sql` (lecture seule). Il liste les scripts de Tawfeex dans l'ordre et indique ceux déjà installés. `community-open.sql` exige `community-practice.sql` ; s'il manque, l'erreur est `schema "turath_reader" does not exist` et rien n'est modifié. Les autres fichiers `check-….sql` sont des essais pour une base jetable : ne les lance jamais ici. Mise à jour, limites d'usage et retour arrière : [Le serveur](SERVEUR.md).

## 1. Publication immédiate et lecture sans compte

Dans Supabase, ouvre **SQL Editor**, colle le contenu de `server/sql/community-open.sql` puis lance **Run**.

Effets :

- les publications paraissent tout de suite. Le signalement après coup et la modération restent actifs ;
- les publications créées à partir de ce moment sont lisibles sans compte. Seul le nom affiché de l'auteur apparaît ;
- les publications plus anciennes restent réservées aux membres connectés, sauf si leur auteur les ouvre ;
- chaque auteur peut réserver ses nouvelles publications aux membres : *Espace › Lecture sans compte*.

Le fichier se termine par une requête facultative, laissée en commentaire. Elle sert à publier les envois restés « en attente de relecture ». Lis ces envois avant de la lancer.

Pour revenir en arrière, lance `server/sql/community-open-revert.sql`. Aucune publication n'est supprimée.

### Avis sur les vendeurs

Toujours dans **SQL Editor**, colle `server/sql/community-reviews.sql` puis **Run**. Les acheteurs dont la remise est confirmée pourront noter le vendeur (1 à 5 étoiles, commentaire facultatif). La note moyenne s'affiche dans la fiche de chaque livre, y compris pour les visiteurs sans compte, qui ne voient que l'initiale des auteurs d'avis. Pour revenir en arrière : `server/sql/community-reviews-revert.sql` (efface aussi les avis).

### Demander une réponse

Colle `server/sql/community-ask.sql` dans **SQL Editor** puis **Run**. Sous chaque question, le bouton « Demander une réponse » permet d'inviter jusqu'à 5 membres (abonnements, savants vérifiés, annuaire). La personne invitée le voit dans son **Activité**. Les blocages sont respectés ; limite de 30 demandes par jour. Un membre exclu ne peut plus s'en servir. Annulation : `server/sql/community-ask-revert.sql`.

### Wirds publiés

Dans **SQL Editor**, colle `server/sql/community-garde.sql` puis **Run**, et de même `server/sql/community-wird-catalog.sql`. Le catalogue des wirds devient lisible par tous (sans compte) et seule l'administration, avec son code à six chiffres, peut publier, remplacer ou retirer un wird. Format des fichiers : `docs/WIRDS-FORMAT.md`. Pour revenir en arrière : `server/sql/community-wird-catalog-revert.sql`.

## 2. Retour de connexion vers l'application

Dans Supabase, ouvre **Authentication › URL Configuration › Redirect URLs** et ajoute :

```
org.turath.cercle://auth
```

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

## Ce que fait l'application

- **Sans compte**, on lit le fil, les questions, les livres et les partages ouverts. Toucher *J'aime*, *Répondre*, *Contacter*, *Enregistrer* ou *Publier* propose Google, Facebook ou l'e-mail. Après la connexion, l'application revient à la même publication.
- **Rester connecté** est coché par défaut. Seul le jeton de renouvellement est gardé, dans l'espace privé de Tawfeex sur cet appareil. *Déconnexion* l'efface.
- La connexion Google ou Facebook s'ouvre dans le navigateur du téléphone : Google refuse les connexions faites dans une vue intégrée. Le retour se fait par `org.turath.cercle://auth`, avec une vérification PKCE.
- La **synchronisation des wirds** se lance uniquement depuis l'écran Wirds, avec le mode *Suivre sur tous mes appareils*. Elle se confirme d'un toucher dans Tawfeex. Seuls les compteurs, les dates et les rythmes sont envoyés.

## Administration et double authentification

Les actions d'administration (validation, retrait, règles) exigent une double authentification. Il ne s'agit pas d'un code à connaître, mais d'une application gratuite à installer :

1. Installe **Google Authenticator** ou **Microsoft Authenticator** sur la tablette ou sur un téléphone.
2. Dans Tawfeex, ouvre **Espace › Admin**. Un QR code s'affiche. Scanne-le avec l'application, ou saisis la clé affichée en dessous.
3. Saisis le code à 6 chiffres affiché par l'application.

Si un essai précédent est resté inachevé, touche **Annuler les essais inachevés**, puis recommence. Garde l'application d'authentification : elle donne un nouveau code à chaque connexion à l'administration.

Avec la publication immédiate, la double authentification n'intervient plus pour publier. Elle ne sert plus qu'aux actions de modération.

## Traiter une demande de suppression de compte

Seule la personne connectée à son compte peut déposer la demande, depuis l'application ou depuis la page `compte/` du site : il n'y a pas d'identité à vérifier à part. Rien n'oblige à attendre ; le site annonce 30 jours au plus.

1. Dans Tawfeex, ouvre **Espace › Admin**, puis **Demandes de suppression › Afficher les demandes**. Chaque demande montre l'identifiant du compte et la date.
2. Touche **Commencer l'examen**. La personne ne peut plus retirer sa demande. Rien n'est encore supprimé.
3. Dans Supabase, ouvre **Authentication › Users**, retrouve le compte par cet identifiant, puis choisis **Delete user** dans le menu de sa ligne.

Le profil, les publications, les réservations, les favoris, les messages, la progression des wirds et la demande elle-même partent avec le compte. Restent les lignes du journal de l'administration, où le compte ne figure plus que par son identifiant, et la copie d'un message qu'une autre personne aurait signalé. Ce que la personne garde sur son appareil n'est pas touché.
