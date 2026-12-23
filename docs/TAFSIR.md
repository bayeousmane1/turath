# Explication des versets

L'écran « Explication » réunit, pour chaque verset, trois niveaux de lecture. Tout fonctionne hors connexion et aucun lien ne sort de l'application.

| Niveau | Contenu | Étendue |
| --- | --- | --- |
| Explication croisée | Une synthèse rédigée pour TURÂTH : l'essentiel, les mots, les circonstances, ce que disent les commentateurs et où ils divergent, les versets à relire avec celui-ci | Les versets écrits dans `server/android/tafsir/syntheses/` |
| En bref | Le commentaire abrégé contemporain « Al-Mukhtaṣar », en français | Les 6 236 versets |
| Lire les textes | Seize commentaires arabes classiques, du plus ancien au plus récent | Tout le Coran, selon ce que chaque auteur a commenté |

Le nombre exact de versets expliqués s'affiche à la compilation (`Installed 16 commentaries …, N verses explained, M quotes checked`).

## Comment lire l'explication croisée

- Chaque avis porte le nom de son auteur et un extrait arabe. La compilation échoue si l'extrait ne se trouve pas, mot pour mot (hors voyelles et ponctuation), dans le commentaire cité à ce verset.
- Ce contrôle garantit que la citation existe. Il ne garantit pas que le résumé français est juste : **aucun savant n'a encore relu ces textes**. Ce n'est ni une fatwa ni une référence de droit.
- Quand les commentateurs divergent, les avis sont présentés côte à côte, sans trancher entre les écoles.

## Écrire ou corriger une explication

Un fichier par sourate, `syntheses/<numéro sur trois chiffres>.txt` :

```
## 93:3
= L'essentiel, en une phrase.
Un ou plusieurs paragraphes d'explication.
* mot arabe | translittération | sens
!mawardi | circonstance de la révélation, résumée | extrait arabe
? Question que pose le verset
@zamakhshari | avis résumé en français | extrait arabe
@razi 94:7 | avis pris à un autre verset | extrait arabe
> 19:64 94:5
```

Il faut au moins deux commentateurs par verset. Pour chercher un passage et contrôler le travail :

```
cd server/android/tafsir
python3 lire.py 93:1-5 mawardi:900 razi:300+600
python3 cherche.py razi 93:3 'الكاف'
python3 compile.py <dossier source extrait>
```

## Les commentaires classiques

Ṭabarî, Samarqandî, Mâwardî, Baghawî, Zamakhsharî, Ibn ʿAṭiyya, Ibn al-Jawzî, Râzî, Qurṭubî, Bayḍâwî, Nasafî, Ibn Juzayy, Abû Ḥayyân, Ibn Kathîr, Thaʿâlibî, Jalâlayn.

- Origine : <https://github.com/spa5k/tafsir_api>, révision `311a038bf532fa84566ca1bb2cdbeb210da3d5ed`. Le dépôt est sous licence MIT pour son code ; ses textes proviennent surtout de la bibliothèque QUL (Tarteel).
- Les auteurs sont morts depuis plus de cinq siècles. Les notes entre crochets doubles et les repères de page des éditeurs modernes ont été retirés ; le reste du texte est inchangé.
- Le fichier `ar-tafsir-al-tha-alibi` de cette collection contient en réalité al-Thaʿlabî : il n'est pas utilisé. Le commentaire d'Ibn ʿÂshûr, encore protégé, est exclu.
- Les découpages par verset sont ceux de la collection. Un passage peut commencer un peu avant ou après le verset affiché.

« Al-Mukhtaṣar fî tafsîr al-Qurʾân al-karîm » (Tafsir Center for Quranic Studies) est un ouvrage contemporain. Son texte français est repris sans modification et attribué. Avant tout usage commercial, il faut vérifier les droits avec l'éditeur ou retirer `textes/mukhtasar.json`.

## Fichiers

- `textes/*.tfp` : les commentaires compressés, produits par `pack.py`. À ne pas régénérer sans raison.
- `install.py` : contrôle les citations, découpe les textes par sourate et installe l'écran avant `build.cjs`.
- `tafsir-core.js`, `tafsir.js`, `tafsir.css` : lecture des textes et écran.
- `tafsir.test.cjs`, `check_tafsir.py` : tests.
