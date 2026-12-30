# Les récitants

Une seule liste de voix sert partout : dans **Lire**, dans **Écoute & Trajet** et dans **Apprentissage**. La voix choisie à un endroit se retrouve aux autres.

- **28 voix connues**, 25 en lecture de Hafs et 3 en lecture de Warsh : Murattal, Mujawwad, et « Pour apprendre » (le verset est dit lentement, ou répété). Leur son vient de deux sites publics, `verses.quran.foundation` et `everyayah.com`, un verset à la fois. Rien n'est copié dans l'application.
- **« Ajoutées par TURÂTH »** : les voix que l'administrateur publie lui-même, de l'application. Elles apparaissent chez tout le monde, sans mise à jour.
- Une voix peut n'avoir qu'une partie du Coran : la liste le dit, et rien n'est lu à sa place en silence. Une autre voix de la même lecture prend le relais, et son nom s'affiche.
- La récitation de Warsh d'Abdul Basit ne propose que 55 sourates : dans les 59 autres, ses fichiers comptent les versets autrement, et le verset entendu ne serait pas celui que l'on voit.
- Quelques enregistrements en ligne portent des erreurs de numéro. La machine qui a écouté toutes les voix (plus bas) en a trouvé une centaine, chez douze d'entre elles : un verset dans le fichier du voisin, dit d'un trait avec un autre, ou incomplet. `ecarts`, dans `voix.json`, les nomme un par un : le verset que l'on entend reste celui que l'on voit, et la lecture dit quand il en manque un.

## Un visage pour chaque voix

Chaque récitant a son médaillon : son nom calligraphié, dans un rond vert, bleu, brun ou prune. Il se retrouve dans la liste, sur le grand écran d'Écoute & Trajet et dans Apprentissage.

L'administrateur peut y mettre une photo, dans « Récitations pour tous », puis « Photos des récitants » : choisir l'image, la faire glisser et l'agrandir dans son rond, « Garder cette photo ». Elle arrive chez tout le monde en quelques minutes, et se retire au même endroit.

- Une photo vaut pour la personne : posée une fois, elle sert à toutes ses voix (Murattal, Mujawwad, Warsh).
- L'image est seulement recadrée et réduite à 400 pixels de côté. Rien de ce que l'appareil y avait noté (le lieu, la date) ne part avec elle.
- Quand une photo manque ou n'arrive pas, le nom calligraphié reste.
- Quand toutes les sourates d'un récitant ajouté par TURÂTH sont retirées, sa photo l'est aussi.

## Chaque mot à son instant

Avec « Écran allumé » dans [Écoute & Trajet](ECOUTE.md), le verset s'éclaire mot après mot. Il faut savoir à quel instant chaque mot est dit, pour chaque voix : une machine de GitHub a écouté les récitations avec le modèle vocal du Direct, et n'a gardé que des nombres (`server/android/recitants/mots/`, une ligne par sourate). Aucun son n'y est.

- L'oreille entend des lettres, avec leurs instants ; elles s'alignent sur le texte du verset. Les reprises de souffle sont suivies : quand le récitant revient quelques mots en arrière, la lumière y revient aussi.
- Un verset que la machine n'a pas su caler s'éclaire en entier. Ce n'est jamais une faute du récitant.
- Le texte sert à trouver les instants, jamais à changer le son ; et rien du calage ne change le texte.

## Récitations pour tous

L'espace de l'administrateur, à l'adresse `#recitations`. On y arrive par la liste des récitants, tout en bas, et par l'atelier. Il s'ouvre avec la même clé que [l'atelier des qaṣâ'id](ATELIER.md).

1. **Ajouter un récitant** : son nom, la lecture (Hafs ou Warsh), la manière, d'où viennent les enregistrements et qui a donné son accord.
2. **Donner les enregistrements**, au choix :
   - un fichier par sourate, ou un long enregistrement de plusieurs sourates. L'atelier reconnaît ce qui est récité : le nom du fichier n'a pas d'importance ;
   - un fichier par verset, nommé `036001.mp3` (trois chiffres pour la sourate, trois pour le verset) ;
   - une adresse : celle d'une sourate, celle d'un dossier rangé de `001.mp3` à `114.mp3`, celle d'un **dossier partagé** de Google Drive, ou celle d'un **ZIP**.
3. **Écouter les coupes douteuses.** L'atelier découpe en versets et ne fait entendre que ce dont il doute : deux versets enchaînés sans souffle, une coupe qui pourrait être plus tôt ou plus tard, un passage mal entendu. On choisit la bonne place, ou on la pousse d'un dixième de seconde.
4. **Publier.** La sourate arrive chez tout le monde en quelques minutes.

Retirer une sourate, ou une voix entière, se fait au même endroit. Une voix retirée disparaît de la liste de chacun.

### Un récitant entier d'un seul coup

Le mieux est un **dossier Google Drive d'un fichier par sourate**, nommé par son numéro sur trois chiffres : `001.m4a`, `036.mp3`, `036 - Yâ-Sîn.mp3`.

1. Sur le dossier : « Partager », puis « Tous les utilisateurs disposant du lien », « Lecteur ».
2. Copier son lien, et le donner dans « Ou donner une adresse ».
3. Si une partie est déjà en ligne, l'atelier ne prend que ce qui manque. On peut aussi dire lesquelles : `1-20, 36, 67`.

Un ZIP va aussi, avec un fichier par sourate ou un par verset (`036001.mp3`), quatre gigaoctets au plus : partager le fichier de la même façon. Un dossier qui n'a que des versets se donne en ZIP : il faudrait sinon demander six mille fichiers un par un. D'un ZIP aussi, on peut ne prendre que quelques sourates (« Si c'est un ZIP, quelles sourates ? ») : commencer par `100-114` montre tout le chemin en quelques minutes, avant de donner le reste.

Si l'écran dit que **l'appareil n'a pas pu ranger ce qu'il garde**, rien n'est parti et rien n'est perdu chez GitHub : fermer TURÂTH, le rouvrir, et libérer de la place si l'appareil est presque plein. Les demandes en attente repartent d'elles-mêmes.

**Des sourates entières valent mieux que des versets déjà séparés.** Beaucoup d'outils coupent un verset avant que la voix se soit éteinte ; l'atelier, lui, coupe dans le silence.

Le téléphone n'envoie rien de lourd : une machine va chercher les fichiers, et en fait une trentaine d'enregistrements que d'autres machines découpent en même temps. Quand les versets sont déjà séparés, l'oreille de l'atelier juge chaque fichier seul :

- la coupe reçue est gardée ;
- la basmala, une formule ou la fin du verset d'avant s'ôtent quand une pause les sépare du verset ;
- la fin d'un verset restée au début du fichier suivant lui revient, et cette coupe est à écouter ;
- un passage que le récitant reprend reste ;
- un verset que l'on n'entend pas, ou qui n'est pas entier, est à écouter.

Un fichier qui ne s'ouvre pas, ou qui contient une autre sourate que son numéro, est laissé de côté et montré dans « À remplacer ». Le reste n'attend pas.

Ce que la machine ne fait pas : elle ne juge ni le tajwîd ni la récitation, ne nettoie pas le son et ne coupe jamais un mot. Elle pose les coupes dans les silences, et le son publié est celui de l'enregistrement, à une voix et 40 kilobits par seconde.

## Mettre l'atelier en place

Une fois pour toutes, sur GitHub :

1. **Créer le dépôt** `turath-coran-audio`, public, et y mettre le contenu de `server/android/recitations/depot/`. Dans `atelier.yml`, `OUTIL` nomme la version du programme : le commit de ce dépôt-ci qui la contient.
2. **Settings › Pages** : « Deploy from a branch », `main`, dossier `/ (root)`.
3. **La clé de l'atelier** (« fine-grained personal access token ») : lui ajouter ce dépôt, avec le même droit, « Contents : Read and write ».

Le premier envoi du fichier `atelier.yml` joue tout le parcours sur une courte sourate, sans rien publier : s'il est vert, l'atelier marche.

**Quand le dépôt est plein** (900 Mo, soit une cinquantaine d'heures : une récitation complète en Murattal, et une partie d'une autre), la publication suivante demande d'en créer un deuxième, `turath-coran-audio-2`, puis un troisième, jusqu'à quarante. Chacun est public et servi par Pages. Le premier a alors besoin d'un secret `SUITES` : une clé qui écrit dans les suivants. L'application et l'édition web connaissent déjà ces adresses.

Tout est gratuit : les machines de GitHub le sont pour un dépôt public. GitHub demande de rester sous 100 Go servis par mois et par site ; au-delà, il prévient, et il faudra un autre hébergement.

## Ce que l'application et la machine s'échangent

Les lots et leurs réponses sont ceux de l'atelier des qaṣâ'id ([ATELIER.md](ATELIER.md)) : un brouillon de « Release » dont l'application écrit le corps, et où la machine n'ajoute que des pièces. Un lot de récitation porte `"sorte": "coran"` et :

| Champ | Ce qu'il dit |
|---|---|
| `geste` | `couper`, `publier`, `retirer`, `fiche` (le nom, la source et l'accord seulement) ou `photo` |
| `id` | l'adresse du récitant, dans le site et le catalogue |
| `recitant` | `{nom, court, ar, lecture, maniere, source, accord}` ; `lecture` vaut `h` ou `w`, et `ar` est le nom en arabe, s'il est donné |
| `photo` | pour `photo` : l'image déposée dans le dépôt, ou rien pour la retirer ; `id` est alors une voix telle que l'application la nomme (`sudais`, `t-hady-toure`) |
| `son` | `{octets, sha256, parts}` quand l'application envoie, `{lien}` quand la machine va chercher : un son, un ZIP ou un dossier partagé |
| `sourates` | pour `couper`, celles que l'on attend, et d'un dossier les seules que l'on y prend ; pour `retirer`, celles qui partent (toutes, si la liste est vide) |
| `versets` | pour `publier` : `{"36:1": [début, fin], …}`, en millisecondes |
| `bornes` | posé par la machine quand les versets lui sont arrivés séparés : où chacun se trouve dans l'enregistrement réuni |
| `fichiers` | de même pour des sourates entières : `[nom, début, fin, la sourate que dit ce nom, ou 0]` |

`couper` répond `{sourates, versets, coupes, manque, extraits, duree, son}`. Une coupe dit les deux versets qu'elle sépare, où finit l'un, où commence l'autre, ce qui la rend douteuse (`enchaine`, `incertain`, `faible`, `absent`, ou `temoin` quand rien ne l'est) et les autres places possibles. `extraits` est un son court, avec quatre secondes autour de chaque coupe : le téléphone n'a pas à reprendre l'enregistrement entier. `autres` (`{"13": 14}` : le fichier de la sourate 13 contient la 14) et `refus` (`[[fichier, pourquoi]]`) disent ce qui est laissé de côté. Un ZIP ou un dossier répond `publiee`, avec le nombre de lots qu'il a donnés et les fichiers qui ne s'ouvrent pas (`rates`) : l'application suit ces lots d'elle-même.

Ce qui est en ligne, dans le dépôt :

| Fichier | Rôle |
|---|---|
| `<récitant>/036001.mp3` | un verset, dans la numérotation à 6 236 versets, en Hafs comme en Warsh |
| `<récitant>/mots/036.txt` | l'instant de chaque mot de la sourate |
| `photos/<voix>-<empreinte>.jpg` | la photo d'un récitant ; son nom change avec elle, et aucun téléphone ne garde l'ancienne |
| `catalogue.json` | ce que l'application propose : les sourates entières, et elles seules ; et les photos |
| `machine.json` | tout ce que le dépôt contient, avec la source et l'accord de chaque voix |

Une sourate à laquelle il manque un verset reste dans le dépôt sans être proposée, et l'écran dit combien il en manque.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `recitants/voix.json` | les voix connues : leur nom, leur lecture, leur site, leur dossier, et leurs erreurs de numéro (`ecarts`) |
| `recitants/voix.js` | la liste commune, le catalogue de TURÂTH, la voix qui prend le relais, l'instant des mots |
| `recitants/feuille.js` | la liste et les médaillons |
| `recitants/install.py` | pose la liste, et n'ouvre dans la page et dans l'application Android que ces adresses-là, dossier par dossier |
| `recitants/check_recitants.py` | la liste, le choix gardé, le relais, un catalogue abîmé, dans un navigateur |
| `recitations/coeur.js` | les règles de l'écran : ce qui manque, ce qui part, ce qui revient, contrôlé avant d'être cru |
| `recitations/envoi.js`, `ui.js` | l'envoi et l'écran |
| `recitations/machine.py` | la machine : prendre, ouvrir un ZIP ou un dossier partagé, découper, publier, retirer |
| `recitations/decouper.py` | où commence et finit chaque verset, et ce qui mérite une oreille |
| `recitations/mots.py` | à quel instant chaque mot est dit |
| `recitations/check_recitations.py` | tout le parcours dans un navigateur, avec la véritable machine derrière un GitHub joué sur place |
| `lab/mots-releve.py`, `lab/mots-ranger.py` | la mesure des voix connues, sur les machines de GitHub, et son rangement |

```bash
python3 server/android/recitations/decouper_test.py   # le découpage
python3 server/android/recitations/mots_test.py       # l'instant des mots
python3 server/android/recitations/machine_test.py    # la machine, avec un GitHub joué sur place
node --test server/android/recitants/*.test.cjs server/android/recitations/*.test.cjs
```
