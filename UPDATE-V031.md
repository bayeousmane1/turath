# TURÂTH V0.3.1 — Mise à jour tablette

## Option A : nouvelle version (inclut le correctif du build)
1. Exporter bibliothèque, médias, dossiers et programmes depuis l’application actuelle. Ne pas effacer les données.
2. Télécharger `TURATH-V0.3.1-mise-a-jour.zip`, extraire dans Mes fichiers Samsung. Ouvrir https://github.com/bayeousmane1/turath/upload/main et sélectionner tous les fichiers à la racine du dossier extrait. Commit `TURATH V0.3.1 - Recherche et acquisitions`. Ne modifier ni `build.yml` ni Ubuntu 24.04.
3. Vérifier Actions. Le nom de l’artifact peut rester V0.2.0 selon le workflow installé ; vérifier le numéro V0.3.1 dans l’interface. Si échec, ouvrir le job et la première étape rouge. Les tests navigateur sont indispensables.
4. Pour tester sans serveur, extraire le kit HTML complet, garder `index.html` et `projection.html` ensemble, ouvrir index.html dans un navigateur. Si Android refuse le HTML local, utiliser le site HTTPS GitHub Pages après build vert. Pour la PWA, fermer toutes les fenêtres de l’ancienne version puis rouvrir ; ne pas effacer les données du site.

## Option B : stabiliser uniquement V0.3
Le correctif minimal `browser_test.py` séparé remplace seulement le script de test de V0.3. Il ne contient pas les nouveaux tests V0.3.1. Ne pas l’appliquer par-dessus la mise à jour V0.3.1.

## Charger le corpus privé
Télécharger `TURATH-corpus-prototype-PRIVE.json` sur la tablette. Dans V0.3.1 : Atelier local > Importer un ensemble de textes sans écrasement > sélectionner le JSON > confirmer les droits de conservation > importer. Les 3 extraits apparaissent dans la bibliothèque. Ils sont non validés et ne remplacent aucun document. Le JSON contient aussi l’original HTML privé ; **ne jamais l’envoyer au dépôt GitHub public**.
Pour la régie, charger le fichier séparé `TURATH-programme-prototype-PRIVE.json` via les réglages de la régie et l’import de programme. Ce sont les paroles et refrains existants, sans nouvelle authentification.

## Recette fonctionnelle
- Découvrir : rechercher `مسالك الجنان`, ouvrir la notice, consulter l’édition externe ; choisir importer et renseigner l’édition et les droits. Les PDF téléchargés peuvent être archivés, mais leur affichage reste celui du navigateur.
- Recherche : rechercher `النور` dans les textes de démonstration et ouvrir le passage 2 ; tester recherche traduction, expression exacte et navigation par numéro.
- EPUB : importer un EPUB non chiffré de moins de 1 Mio. Il est lu comme texte ; images, mise en page, styles ne sont pas conservés dans le texte extrait, mais l’original est intégralement conservé.
- Archives : ouvrir une image, zoomer, tourner, changer le contraste ; télécharger l’original.
- Vérifier les réglages, favoris, audio, régie, sauvegardes et accès hors connexion.

## Retour arrière
Le code précédent V0.3 reste dans GitHub. Réappliquer sa source depuis le commit précédent ou utiliser la fonction de revert, et conserver les sauvegardes séparément. V0.3 ignore le booléen facultatif de refrain ajouté : après retour arrière, un enregistrement de l’ancienne application peut le perdre. Garder la sauvegarde V0.3.1 et le paquet original privé ; ne jamais restaurer une sauvegarde par-dessus les données courantes sans export préalable. Les données sur un autre domaine ne sont pas partagées. Aucun service Cloud créé.
