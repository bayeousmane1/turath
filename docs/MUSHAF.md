# Mushaf Warsh, page par page

Lire le Coran sur les pages d'un mushaf imprimé, en Warsh, avec chaque verset sous le doigt. L'écran s'ouvre par **Coran › Mushaf Warsh**.

L'application ne contient aucune page : elle télécharge les livrets que l'utilisateur demande, un par juz, et les garde sur son appareil pour les lire sans Internet. Rien n'est envoyé.

## Avoir les livrets

**Télécharger.** L'étagère montre les trente couvertures, livret téléchargé ou non. Toucher un juz télécharge ce juz-là, avec son avancement sur sa couverture ; le toucher de nouveau l'arrête ; une fois prêt, un appui l'ouvre. Le bouton « Tout télécharger » amène les trente d'un coup. Le poids est toujours annoncé avant (environ 2 Mo par livret).

- Une coupure n'efface rien : le téléchargement reprend au dernier octet reçu, tout seul, dès le retour du réseau.
- Chercher un verset dont le livret manque propose ce livret, puis ouvre la bonne page à son arrivée. Une part de Khatm Kamil en Warsh fait de même.
- Un nouveau juz mis en ligne apparaît sans nouvelle version de l'application. Un livret corrigé est proposé en mise à jour ; la place et les signets restent.

**Ajouter un fichier.** Pour un appareil sans Internet : enregistrer le ZIP reçu sans l'ouvrir, puis toucher **Ajouter un fichier de livret**. On peut en choisir plusieurs, ou un ZIP qui les contient tous.

Un fichier abîmé ou étranger est refusé avec un message clair. L'empreinte est contrôlée avant tout rangement.

## Le site des livrets

Les livrets sont dans un dépôt séparé, [turath-mushaf-warsh](https://github.com/bayeousmane1/turath-mushaf-warsh), publié par GitHub Pages : <https://bayeousmane1.github.io/turath-mushaf-warsh/>.

Pour mettre en ligne de nouveaux juz, ou en corriger :

```
python3 server/android/mushaf/publier.py <dossier des livrets finis> <dépôt turath-mushaf-warsh>
```

L'outil contrôle chaque livret (pages entières, versets qui se suivent sans trou), écrit `catalogue.json`, les trente petites couvertures en un seul fichier (`couvertures/toutes-….bin`, 0,4 Mo, demandé une fois puis gardé sur l'appareil) et la page d'accueil du site, et range une copie du catalogue ici pour que l'application annonce les livrets même sans réseau. Il reste à envoyer les deux dépôts. L'application relit le catalogue à l'ouverture de l'étagère, au plus toutes les six heures.

- Le nom d'un fichier contient son empreinte : un livret corrigé change de nom, et un ancien catalogue ne peut pas recevoir un mauvais fichier.
- L'application ne peut joindre que cette adresse, et seulement `catalogue.json` et les ZIP des livrets : la politique de sécurité de la page et le filtre Android le garantissent chacun de leur côté.
- GitHub Pages prévoit environ 100 Go par mois, soit plus de 1 500 mushafs complets. Au-delà, il faudra un autre hébergement : l'adresse est en tête de `install.py`.

## Lire

| Geste | Effet |
|---|---|
| Balayer vers la droite, ou toucher le bord gauche | Page suivante |
| Toucher le milieu de la page | Montrer ou cacher les commandes |
| Toucher le numéro d'un verset, ou appuyer longuement sur son texte | Traduction, explication, note, copie |
| Écarter deux doigts, ou toucher deux fois | Agrandir |

- Trois teintes : Papier, Blanc et Nuit. L'encre est rangée seule, sans fond : elle change de couleur sans jamais être redessinée.
- Écran large : deux pages côte à côte, comme un livre ouvert. Téléphone couché : la page prend toute la largeur et défile.
- Recherche par sourate, page ou verset ; signets ; reprise à la dernière page ; écran allumé pendant la lecture.
- **Khatm Kamil** : une part en Warsh s'ouvre aussi sur la page du mushaf. Son dernier verset est cerclé, et un bouton ramène à la part pour la terminer.
- **Numéro mal imprimé** : quand le livre se trompe de numéro, toucher le verset l'indique (« Le livre imprime ici ٦٥ (65), par erreur. C'est bien le verset 56. »).
- **Après la dernière sourate** : l'invocation de clôture, la notice de l'édition et l'index du livre se lisent aussi. On y accède à la fin du juz 30, dans le sommaire, et depuis un Kamil terminé.

## Comment chaque verset est placé

`server/android/mushaf/paquet.py` transforme un livret scanné en livret lisible par l'application.

1. **Cadre et lignes.** Le cadre, les lignes, les bandeaux de titre, les médaillons et les cercles numérotés sont repérés sur l'image. Les pages ornées qui ouvrent une sourate sont reconnues seules.
2. **Numéros.** Un cercle de verset est un anneau fermé, de la bonne taille, avec un numéro au centre : la boucle d'un ص ou d'un ط n'en est pas un. Le numéro est lu par `chiffres.py`, qui le compare à des chiffres moyens tirés du livre. Aucun relevé fait à la main n'est nécessaire.
3. **Versets.** Les cercles sont rangés de droite à gauche et de haut en bas, puis reliés aux versets du Coran. Un cercle presque effacé décale toute la suite : il est alors cherché, et retrouvé.
4. **Contrôle.** Quatre indices indépendants doivent s'accorder : les numéros lus, les titres de sourates, la longueur du texte entre deux cercles, et le verset qui ferme le juz. Tout écart est signalé et regardé à l'œil.
5. **Encre.** L'encre pâlie est ravivée. Les traces laissées par la page d'en face, les poussières et les rayures du scanner restent pâles, pour ne pas ressembler à un signe du texte. Une lettre pâle se reconnaît à son bord net, une trace à son grain. Dans les marges, hors du cadre, les traits du bord de la feuille et du scanner sont effacés. Les cas douteux sont regardés un par un et inscrits en tête de `paquet.py`.

6. **Marque de la vitre.** Sur 313 pages des juz 13 à 24, une saleté du scanner laisse un petit trait oblique, toujours de la même forme, qui ressemble à une voyelle. Sa place a été relevée page par page, à l'œil (`vitre.json`) ; l'outil l'efface, sauf là où une lettre passe dessous.

Aucune lettre n'est redessinée ni complétée : seule la force de l'encre change.

Les trente juz sont faits : 1 290 pages et 6 236 versets, dans l'ordre et sans trou.

- Les numéros lus confirment la place de 5 925 versets. Les 311 autres, peu lisibles, ont été regardés à l'œil.
- L'index imprimé à la fin du livre donne la page de 79 sourates (36 à 114) : 77 tombent exactement sur la page trouvée, et les deux autres (36 et 93) s'accordent à l'œil.
- Toutes les pages finies ont été relues à l'œil : cadres, titres, cercles, médaillons.

Quelques numéros sont faux dans le livre lui-même. Le texte, lui, est juste :

| Verset | Le livre imprime |
|---|---|
| 3:56 | ٦٥ (65) |
| 25:77 | ٧٨ (78) |
| 40:24 à 40:27 | ٢٥ à ٢٨ : un de trop, à cause d'un cercle ٢٤ imprimé au milieu du verset 24 |

Ce mushaf suit le compte de Koufa (6 236 versets), comme l'annonce sa notice, sauf pour al-Fâtiḥa, numérotée comme à Médine. L'application passe d'un compte à l'autre et le dit quand le numéro change.

## Format d'un livret

Un ZIP de trois fichiers : `NN.json` (la fiche), `NN.pages` (les images WebP bout à bout) et `NN.webp` (la couverture). Le contenu de la fiche est décrit en tête de `server/android/mushaf/livret.js`.

## Vérifications

- `mushaf.test.cjs` : ouverture, refus des fichiers et des catalogues douteux, place des versets, recherche dans les deux comptes, livre ouvert, reprise d'un téléchargement coupé.
- `check_mushaf.py` : le parcours complet dans la page livrée, à 360, 393, 800 et 1 280 px, avec des livrets dessinés (des traits et des numéros, aucun texte coranique) et un site joué : panne, fichier faux, arrêt, mise à jour, ouverture à l'arrivée.
- `paquet_essai.py` : trente livrets simulés à partir du texte, avec leurs pièges (sourates courtes, versets à cheval sur deux pages, chiffres mal lus, cercles effacés, pages ornées, numérotation qui saute).

## Limites

- **Droits.** L'édition porte la mention « طبع على نفقة الهادي التجاني المحمدي ». Le responsable du projet a confirmé le 24 décembre 2026 qu'elle peut être distribuée librement. Les livrets ne sont ni dans ce dépôt, ni dans l'application : pour les retirer, il suffit de vider le site.
- Le livre garde ses propres défauts d'impression : quelques taches, de rares numéros erronés.
- Le texte copié vient du texte numérique Warsh, pas de l'image.
