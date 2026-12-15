# TURÂTH — aperçu communautaire isolé
Ce client navigateur utilise les deux migrations SQL déjà appliquées sur le projet de production (20261215113512 et la migration moderation/search). Il ne modifie pas l'APK ni la reconnaissance coranique. Aucun déploiement public.
## Démarrer en développement
Servir ce dossier sur une origine dédiée HTTPS (ou localhost en développement). Exemple local: python3 -m http.server 8080. Ne pas utiliser file:// pour les modules JS.
La page demande l'URL Supabase et une clé **publiable** sb_publishable_... à l'exécution. Aucun identifiant de production, clé secrète ou session n'est commité. Les tokens sont en mémoire uniquement; une fermeture de page impose une nouvelle connexion.
## Fonctionnalités
Connexion email/mot de passe, inscription, profil opt-in, demande de vérification, recherche et filtres, annonces soumises/retrait, conversations individuelles, messages et reçus, signalement et blocage, console staff, vérification TOTP. Les permissions UI ne sont pas une barrière: RLS et privilèges SQL contrôlent les données.
## Tests
node --test community-api.test.mjs
python browser_test.py (Playwright Chromium)
Les tests navigateur et client simulent HTTP. Les migrations ont été vérifiées par SQL transactionnel avec comptes fictifs annulés. Les tests OAuth/email/MFA réels, la sécurité de l'origine de déploiement, et la recette Android ne sont pas encore effectués.
## Limites et prochaine étape
Aucun vrai compte ni administrateur initial créé. Le bootstrap staff doit être fait après inscription vérifiée du propriétaire, sans utiliser user_metadata. L'écran admin partage ce client expérimental, ce n'est pas encore une application admin distincte. Messagerie texte à rafraîchissement manuel, dernières 50 entrées; pas de temps réel, groupes, appels, audio, pièces jointes, notifications, chiffrement de bout en bout, récupération de compte, processus de recours ou contrôle de pièces justificatives. Pas de publication publique avant validation juridique, anti-abus, sauvegardes/restauration, tests API réels et recette mobile. Aucun envoi de données de pratique religieuse.
