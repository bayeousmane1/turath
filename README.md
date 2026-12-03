# TURÂTH — تراث | V0.1.0 — Fondation locale

Application de démonstration locale, sans compte, sans publicité, sans IA et sans service Cloud. Le logiciel est livré pour expérimentation, pas pour publication de patrimoine religieux. Les deux exemples sont fictifs et non religieux.

## Tester immédiatement sur Galaxy Tab S7+
1. Télécharger le fichier `TURATH-v0.1.html` livré séparément (identique à `dist/index.html`). Dans Mes fichiers > Téléchargements, ouvrir avec Chrome ou Samsung Internet si l'option existe. Si la visionneuse affiche le code ou refuse JavaScript, utiliser la PWA HTTPS ci-dessous. Le fichier autonome n'est pas une PWA installable et le stockage `file://` varie suivant le navigateur.
2. Ouvrir Bibliothèque. Chercher `الحديقة` ou `lumiere`. Lire « Le jardin et la lumière », basculer phonétique/traduction, avancer, ajouter en favoris. Recharger : les réglages et la position doivent rester si le stockage est autorisé.
3. Dans Atelier local, créer une fiche ou importer un TXT. Une ligne = un passage ; format `texte | phonétique | traduction`. Utiliser le fichier `exemple-import.txt`. Les imports sont non vérifiés ; les fichiers originaux restent conservés à l'octet.
4. Modifier puis restaurer une révision, exporter le JSON dans Préférences. Rechercher un document, archiver puis réactiver. Ne pas importer de documents sensibles pour cette V0.1.
5. Pour une installation PWA, suivre DEPLOYMENT.md. Une fois la page chargée en HTTPS, menu du navigateur > Installer l’application / Ajouter à l’écran d’accueil (libellé variable). Passer en mode avion et rouvrir ; vérifier les données. Ne pas effacer les données du site sans sauvegarde.

## Dossier source
`core.js` (modèle et recherche), `storage.js` (persistance), `app.js` (interface), `style.css`, `template.html`, `build.cjs`, `manifest.webmanifest`, `sw.js`, icônes PNG, tests, workflow et documentation. `dist/` contient le résultat prêt à servir. `legacy/` contient le prototype fourni intact ; garder privé, ne jamais publier sans vérification des droits. Le build ne le copie pas.

## Développement / CI
Node 22 : `node build.cjs` puis `node --test core.test.cjs infrastructure.test.cjs`. Aucune dépendance JS à installer. Tests navigateur : Python 3.12, `pip install playwright==1.52.0`, `python -m playwright install chromium`, `python browser_test.py`. Pour serveur local, `python -m http.server 8000 --directory dist`. Ces commandes sont destinées à GitHub Actions ; aucun ordinateur nécessaire. Voir TEST_REPORT.md pour les résultats réellement obtenus.

## Limites
TXT UTF-8/UTF-16 BOM uniquement, 1 Mio/fichier, 20 par lot, 8 Mio par sauvegarde, 500 œuvres maximum, 20 000 passages/œuvre, 100 anciennes révisions. Stockage local non chiffré, pas de synchronisation multi-onglets (un onglet à la fois), pas de compte ni d'authentification. Aucun PDF/DOCX/EPUB, audio, OCR, APK ou wird validé dans la V0.1. Police arabe système, qualité variable selon appareil ; pas de certification WCAG. Pas d'affirmation de fonctionnement sur la tablette avant essai réel. Les données privées restent sur l'origine du navigateur, un export manuel est indispensable.

## Version 0.2.0
Consulter `UPDATE-V02.md` pour le test sur tablette, la mise à jour et le retour arrière. `TEST_REPORT.md` contient les résultats propres à cette version. Démarrage : `node build.cjs`, puis serveur statique dans dist. Tests : `node --test core.test.cjs infrastructure.test.cjs` (inclut le studio). Le fichier HTML autonome est généré dans dist/index.html. Le workflow de référence utilise Ubuntu 24.04.
