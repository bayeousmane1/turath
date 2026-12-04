# TURÂTH — تراث | V0.3.1 — Lectures, sources et recherche

Préversion locale, sans compte, sans publicité, sans IA et sans service Cloud. Cette version reprend la V0.2.1 dont le workflow #6 (commit `affaac6`, 3 décembre 2026) a réussi selon la capture de l'utilisateur. La V0.3 a compilé et ses premiers parcours Chromium ont réussi sur GitHub #7 ; le sélecteur de biographie a échoué. La V0.3.1 corrige ce test et ajoute les fonctions ci-dessous. Elle reste à valider sur GitHub et sur la tablette.

## Tester sur tablette

- Télécharger le kit HTML local, l'extraire dans un même dossier et ouvrir `index.html` dans un navigateur autorisant JavaScript local. Le bouton Régie live ouvre `projection.html` dans ce dossier. Si Android refuse, utiliser la PWA HTTPS via GitHub Pages. Le stockage file:// varie entre navigateurs, et ne partage pas les données avec une PWA HTTPS.
- Bibliothèque : les deux textes fictifs de la V0.1 restent, avec lecture continue bilingue et annotations privées, filtres auteur/langue/tradition et tri.
- Fonds documentaires : 9 notices de sources publiques, dont des fonds de la British Library, Northwestern University et BnF. Ce sont des références, pas des œuvres reproduites. Voir SOURCES.md.
- Personnalités : 10 entrées de travail, édition locale de biographies, chronologies et associations de documents ; pas de biographie présentée comme vérifiée. Les catégories de tradition sont indicatives.
- Atelier local : TXT et DOCX, original préservé à l'octet (1 Mio par fichier, 20 par lot). Dans Dossiers éditoriaux, indiquer édition, groupe, sources, droits et contrôle déclaré. Une modification du texte change la révision et ne transfère pas le contrôle.
- Audio et Karaoké : fonctions V0.2 conservées, démonstration sonore technique, horloge réelle, repères vers/mots. Régie live distincte : sélection d'œuvres et export d'un programme JSON, import dans la régie adaptée du prototype original (programme, thèmes, refrains, écran d'attente et de fin, réglages, daf facultatif). Elle reste estimative, pas synchronisée à un enregistrement.
- Pratique : sessions personnelles de la V0.2, aucune prescription traditionnelle inventée.
- Préférences : trois sauvegardes séparées (bibliothèque JSON ; paquet médias `.turath` ; dossiers et carnet JSON). La régie exporte son propre programme JSON. Les notes/sessions sont exclues par défaut des exports globaux. Aucune sauvegarde n'est chiffrée.

## Mise à jour GitHub depuis la tablette
Voir `UPDATE-V03.md`. Le workflow déjà vert peut rester inchangé. Le nom de l'artifact sera alors encore TURATH-PWA-0.2.0, mais son contenu sera V0.3. Le workflow de référence dans le code source change uniquement ce nom. Ne pas téléverser `legacy/` ni les sauvegardes personnelles sur le dépôt public.

## Développement / CI
Node.js 22 : `node build.cjs` puis `node --test core.test.cjs infrastructure.test.cjs` (inclut studio.test.cjs et heritage.test.cjs). Python 3.12 + Playwright 1.52.0 sous Ubuntu 24.04 : `python browser_test.py`. `dist/` contient les fichiers statiques générés, notamment deux pages HTML. Aucun paquet JS à installer. Les liens externes documentaires s'ouvrent uniquement à l'initiative de l'utilisateur. Aucun téléchargement de corpus externe automatique.

## Limites
Pas de CMS Cloud, authentification, rôles serveur, OCR, EPUB, lecteur PDF spécialisé ou APK. Aucun corpus soufi intégral validé, biographie sourcée exhaustive ou pratique traditionnelle vérifiée. Import DOCX textuel uniquement (pas d'images, notes, mise en page ni récupération complète des tableaux/sections). Régie : export des paroles/programme, pas du fichier DOCX original importé directement ; pour conserver cet original, importer via l'atelier. Pas de sauvegarde atomique globale entre les différentes bases. Paquet média limité à 128 Mio, utilisation mémoire à contrôler sur Android. Le contrôle éditorial est déclaratif et local, les profils ne sont pas historisés. Les politiques d'édition ne remplacent pas la validation humaine. Les données privées restent non chiffrées, utiliser des sauvegardes et éviter le stockage de données sensibles sur appareil partagé. Voir SECURITY.md, CONTENT_POLICY.md et TEST_REPORT.md.

## Nouveautés V0.3.1
- Découvrir : neuf notices d’œuvres et d’éditions, en complément des neuf notices de fonds existantes. Accès externe, aucun PDF ou corpus tiers copié.
- Concordance : passage exact dans un texte local, recherche diacritiques-insensible, par champ, expression ou tous les termes. Citation avec révision et provenance, navigation au passage.
- Acquisition : titre proposé, édition exacte et droits déclarés requis, import TXT/DOCX/EPUB ou parcours d’archivage PDF/image.
- EPUB : extraction textuelle uniquement, fichiers XHTML non chiffrés, 1 Mio compressé et 8 Mio décompressé, sans scripts/images/styles.
- Visionneuse image : zoom, rotation, contraste, plein écran ; PDF toujours confié au navigateur.
- Paquet privé JSON sans écrasement. Le corpus de l’ancien prototype est disponible séparément (3 extraits, 41 passages, 17 occurrences de refrain), sous réserve de droits. Il n’est jamais inclus dans la mise à jour publique.
- Éditeur : `\n` pour un saut interne, `R:` pour le refrain, `\|` pour une barre littérale. Métadonnées modifiées sans resegmenter les passages inchangés.

Voir `UPDATE-V031.md`. Aucun frais Cloud, aucun compte ni APK.
