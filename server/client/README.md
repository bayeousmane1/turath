# TURÂTH · Le Cercle des savants

Client de développement sur invitation. Servir ce répertoire depuis une origine dédiée, par exemple avec `python3 -m http.server 8080 --bind 127.0.0.1`. Saisir uniquement une URL Supabase de test et sa clé publiable. Les sessions restent en mémoire. L’édition [Android](../android/README.md) fixe le serveur et retire l’interface de configuration.

Le client gère l’inscription, la [récupération](../android/EMAIL-SETUP.md), les invitations, les profils avec visibilité volontaire, les annonces et favoris, les échanges individuels, le blocage, le signalement et l’administration avec authentificateur. La messagerie interroge le serveur périodiquement et ne propose pas de chiffrement de bout en bout.

## Données

Pour une instance de test vide, les migrations de [server/sql](../sql) se lisent dans l’ordre `foundation`, `moderation-search`, `invitations-rich-chat`, `admin-console` puis `account-requests`. Ne pas rejouer ces créations sur une instance déjà migrée. Les politiques SQL décident de l’accès aux données.

« Compte et données » permet une demande même sans invitation, après authentification. La personne peut la retirer avant le début de l’examen. Un administrateur avec second facteur peut la prendre en charge. La file ne supprime aucun compte automatiquement. Avant ouverture publique, organiser le traitement vérifié, la suppression effective des données associées, l’information sur les durées de conservation et un recours pour les personnes qui ont perdu l’accès à leur adresse.

## Tests

- `node --test community-api.test.mjs` exerce le client avec réponses simulées.
- `python3 browser_test.py` exerce le navigateur avec Playwright et une API simulée.
- `community-preview.yml` exécute aussi un cycle de création, confirmation, récupération et reconnexion sur une instance Supabase et une boîte SMTP temporaires.
- `check-account-requests.sql` s’exécute dans une transaction annulée sur des identités de test distinctes. Ne jamais l’exécuter sur des comptes réels.

## Dépôts éditoriaux privés

La console du pilote ouvre les fonds sous **Admin** après la vérification en deux étapes. La migration `community-fonds.sql` vient après `community-account-requests.sql`. Les tests la chargent uniquement dans une instance éphémère. Le serveur configuré pour le pilote ne la reçoit pas automatiquement.

Le navigateur accepte un lot JSON de l’Atelier ou une saisie. Dans le Cercle Android isolé, coller le JSON ou saisir un texte. Aucun accès du Cercle à la bibliothèque privée. Le dépôt ne commence qu’après l’aperçu, la déclaration des droits et la confirmation d’envoi. La file accepte les rôles admin et super_admin avec une session AAL2. Le déposant peut retirer le dossier. Seul un autre administrateur peut demander des corrections ou consigner une relecture. Le retrait maintient une trace privée, sans diffusion. Définir les règles de conservation et de purge avant tout déploiement.
