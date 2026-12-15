# TURÂTH — Auth email configuration

Configure a verified sender and custom SMTP in the dashboard before external onboarding. Keep email confirmations enabled. Never disclose a secret/service role key. No SMTP credentials committed.

Dashboard Authentication > Emails > Templates: replace Confirm signup and Reset password content with codes (not localhost redirects).

Confirm signup subject: TURÂTH — Confirme ton adresse

```html
<h2>Confirme ton adresse e-mail</h2><p>Dans TURÂTH, ouvre Confirmer mon e-mail et saisis ce code :</p><p><strong>{{ .Token }}</strong></p><p>Ne communique jamais ce code. Ignore ce message si tu n’as rien demandé.</p>
```

Reset password subject: TURÂTH — Récupération du compte

```html
<h2>Réinitialise ton mot de passe</h2><p>Dans TURÂTH, ouvre Mot de passe oublié et saisis ce code :</p><p><strong>{{ .Token }}</strong></p><p>Ne communique jamais ce code. Ignore ce message si tu n’as rien demandé.</p>
```

Acceptance: actual email delivery to a new external address, verify OTP, reject expired code, recover existing account, verify admin MFA cannot be bypassed and invitation gate still holds. CI uses mocked responses only. Do not mark production auth as passed until live test.
