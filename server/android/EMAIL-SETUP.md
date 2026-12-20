# TURÂTH · Connexion au Cercle

Une inscription répétée peut renvoyer une réponse positive sans nouvel envoi. Un compte déjà confirmé se connecte avec son mot de passe TURÂTH. Si tu as oublié ce mot de passe, choisis « Mot de passe oublié ? ». Le code de confirmation, le code de récupération, le code d’invitation et le code d’authentificateur ont des usages différents.

## Préparer l’envoi

1. Dans Brevo, terminer la vérification téléphonique si elle est demandée. Vérifier l’expéditeur et son domaine, puis vérifier que le service transactionnel est actif.
2. Dans les [réglages SMTP Supabase](https://supabase.com/dashboard/project/fsktclgccjayztlmorwy/auth/smtp), vérifier l’expéditeur et la configuration SMTP personnalisée. Pour Brevo, reprendre l’hôte et le port affichés sous SMTP et API, typiquement `smtp-relay.brevo.com` sur le port `587`. Utiliser l’identifiant **SMTP** et une clé **SMTP** comme mot de passe. Ne jamais coller cette clé dans le dépôt, le client, un ticket ou une conversation.
3. Dans les [modèles de courriel](https://supabase.com/dashboard/project/fsktclgccjayztlmorwy/auth/templates), conserver le code à usage unique `{{ .Token }}`. Utiliser [Confirmer l’inscription](../mail-check/templates/confirmation.html) pour Confirm signup et [Réinitialiser le mot de passe](../mail-check/templates/recovery.html) pour Reset password. Conserver la vérification des adresses.
4. Tester avec une adresse externe autorisée. Vérifier successivement la requête Auth, l’acceptation ou le refus dans le journal transactionnel Brevo, la réception, la saisie du code et la nouvelle connexion. Ne consigner que le statut et l’heure. Ne pas enregistrer les messages, codes, adresses ou secrets dans les journaux publics.

Le flux `community-preview.yml` utilise une instance locale éphémère, les modèles ci-dessus et Mailpit. Il vérifie la confirmation et la récupération sans envoyer de message extérieur. Un succès local ne prouve aucune livraison par Brevo.

[Documentation SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp) · [Modèles de courriel](https://supabase.com/docs/guides/auth/auth-email-templates)
