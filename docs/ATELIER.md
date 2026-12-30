# L'atelier en ligne

On envoie un texte et ses enregistrements depuis l'application. Une machine de GitHub cale chaque vers sur la voix, rend le résultat à l'application, et publie ce que l'oreille a accepté. Aucun ordinateur, aucun frais : les machines de GitHub sont gratuites pour un dépôt public.

Ce guide décrit l'atelier, l'écran qui le conduit dans l'application, et ce qu'ils échangent. L'outil lui-même est décrit dans [QASAID.md](QASAID.md), et la page « Ajouter » dans [OEUVRES.md](OEUVRES.md). Les récitations du Coran ont leur propre espace, avec la même clé et les mêmes lots : [Les récitants](RECITANTS.md).

## Le chemin d'une qaṣîda

1. **Envoyer.** L'application découpe chaque son en morceaux de 4 Mo, les envoie, puis ouvre un lot et appelle l'atelier. Une coupure ne perd qu'un morceau.
2. **Caler.** Chaque voix a sa machine. L'outil l'encode une fois, reconnaît ses paroles et place chaque vers. Compter quelques minutes par voix.
3. **Vérifier.** L'application reçoit les repères, un son léger où le saut est exact, et la liste des débuts dont l'outil doute. On les écoute, un par un : juste, plus tôt ou plus tard.
4. **Publier.** L'application renvoie l'œuvre vérifiée. L'atelier contrôle la fiche, la source et l'accord de chaque voix, range le tout et remet le site à jour. Le site la montre quelques minutes plus tard, et chaque appareil la voit à sa lecture suivante du catalogue.

Rien ne se publie sans une vérification à l'oreille, une source et un accord : c'est l'outil qui refuse, pas seulement l'écran.

## L'écran de l'application

`server/android/atelier/`, à l'adresse `#atelier`. Sans clé, on le trouve tout en bas de « Khassaïdes & Œuvres » : il explique comment en avoir une, et tout le reste de l'application marche sans lui. Avec la clé, il a sa place dans le menu et en haut de « Khassaïdes & Œuvres », et l'accueil le rappelle quand quelque chose attend. On y arrive aussi par « Publier pour tous » dans une œuvre, et tout seul après avoir enregistré une œuvre qui a une voix.

- **La carte du haut** dit la seule chose à faire maintenant, dans cet ordre : écouter, publier, revoir ce que l'atelier a refusé, laisser finir un envoi, voir ce qui vient de paraître, envoyer, attendre l'atelier, joindre un enregistrement qui manque, ajouter des fichiers. Les groupes en dessous montrent le reste. Une œuvre « sur cet appareil seulement » est peut-être là pour soi : « La garder pour moi » la retire de l'écran.
- **« Écouter » joue aussitôt** le premier passage à juger. L'oreille n'entend que les débuts dont l'outil doute, et quelques témoins pris parmi ceux dont il est sûr. Un témoin faux en fait écouter dix autres ; un deuxième, tout le reste (`oeuvres/oreille.js`). Un calage incertain s'écoute en entier, et l'écran dit pourquoi. « Juste » n'accepte que le passage que l'on vient d'entendre. Une voix finie, la suivante se propose au même endroit.
- **« Publier pour tous »** montre qui récite et demande en une feuille ce qui manque encore : le plus souvent d'où vient l'enregistrement et qui a donné son accord, une fois pour toutes les voix. Rien n'est écrit d'avance : ce que l'on a répondu la dernière fois se reprend d'un toucher. La feuille dit aussi les vers qui restent à relire, une voix refusée, les vers qu'une voix ne dit pas.
- **Ce qui est déjà en ligne** ne se remplace pas sans qu'on l'ait dit. Quand la même qaṣîda y est, avec un autre texte ou une voix du même nom, la feuille demande si c'est la même, quel texte garder, et si la voix remplace l'autre ou s'ajoute à côté.
- **Une correction** faite plus tard, dans le texte, les repères, un nom, une source ou un accord, se propose comme une mise à jour. L'adresse de la qaṣîda et celles de ses voix ne changent plus, et une voix ajoutée se range après celles qui y sont.
- **Ce qui ne se défait pas** se confirme dans une feuille qui nomme l'œuvre : renoncer à un envoi, caler de nouveau, retirer une seule voix ou la qaṣîda entière. Un second toucher trop rapide n'y répond pas. Une œuvre retirée reste sur l'appareil, « Gardée pour toi ».
- **Un enregistrement de plus de 50 Mo** ne rentre pas dans une œuvre. Avec une clé, il attend à part, jusqu'à 500 Mo, puis part entier : la voix calée qui revient est légère, et l'original quitte l'appareil.

L'envoi avance tant que l'application est ouverte, quel que soit l'écran, et reprend au dernier morceau après une coupure. Une œuvre en panne n'arrête pas les autres. Sans réponse depuis une heure, l'écran dit que c'est plus long que d'habitude et propose de rappeler l'atelier. Les voix calées arrivent d'elles-mêmes, sauf quand trois œuvres attendent déjà une écoute : le téléphone ne se remplit pas d'avance.

| Fichier | Rôle |
|---|---|
| `coeur.js` | les règles : l'état de chaque voix, ce qui manque, ce qui part et ce qui revient, contrôlé avant d'être cru |
| `empreinte.js` | l'empreinte d'un très long enregistrement, sans le charger en entier |
| `depot.js` | les demandes à GitHub : essais, attentes, refus dits en clair |
| `magasin.js` | sur l'appareil (`turath-atelier-1`) : la clé, ce qui est en route, les enregistrements lourds |
| `envoi.js` | envoyer, suivre, recevoir, reprendre, renoncer |
| `ui.js`, `atelier.css` | l'écran |
| `install.py` | pose la rubrique, et ouvre dans la page et dans l'application la seule adresse du dépôt des voix, demande par demande |
| `check_atelier.py` | tout le parcours dans un navigateur, avec le véritable outil derrière un GitHub joué sur place |
| `check_safari.py` | le même, de l'ajout à la publication, dans le moteur de Safari |

L'œuvre retient où elle est en ligne et ce qu'on y a mis (`publie`), ce qu'il reste à en entendre (`ecoute`), ce que l'atelier a dit de chaque voix (`suivi`) et si on la garde pour soi (`prive`) : la sauvegarde les emporte.

**Plusieurs appareils** travaillent ensemble, chacun avec sa clé. Le lot, chez GitHub, fait foi pour ce qui est en route : un autre appareil le propose sous « Commencées ailleurs, ou supprimées d'ici ». L'écoute n'y est pas : elle reste sur l'appareil où on l'a faite. Quand on y publie, ou qu'on y retire, chacun l'apprend en revenant dans l'atelier. Un texte corrigé ailleurs remplace celui d'ici si l'on n'y a rien touché ; corrigé des deux côtés, la feuille de publication demande lequel garder. Une voix suit de même : ses débuts de vers, son nom, sa source et son accord, chacun à part. Retirée là-bas, ou remplacée par un autre enregistrement, elle reste ici, « Gardée pour toi ». Ce qui est en ligne sans être sur l'appareil se retire sous « En ligne, pas sur cet appareil ».

## Qui peut envoyer

Il faut une clé GitHub (« fine-grained personal access token ») limitée au seul dépôt `turath-qasaid-audio`, avec le seul droit « Contents : Read and write ». Elle ne permet de toucher à aucun autre dépôt, ni de changer l'atelier lui-même. GitHub la montre une seule fois, et elle expire au bout du temps choisi, un an au plus.

- L'application l'essaie, puis la garde chiffrée sur l'appareil. Elle refuse une clé d'un autre genre, qui ouvrirait tous les dépôts. Elle ne la montre plus, ne l'écrit dans aucun journal, et ne la met ni dans la sauvegarde ni dans une œuvre envoyée.
- Une clé perdue ou un appareil volé : on la supprime sur GitHub, dans « Settings › Developer settings › Personal access tokens », et elle ne vaut plus rien aussitôt.

## Un lot

Un lot est un brouillon de « Release » du dépôt des voix : une qaṣîda, son texte, ses voix. Seuls ceux qui peuvent écrire dans ce dépôt voient les brouillons. Un lot ne se publie pas sur GitHub : l'application s'en occupe, et l'atelier ne lit que les brouillons.

**Son corps n'est écrit que par l'application.** Une phrase pour qui l'ouvrirait, puis `<!-- turath {…} -->` :

| Champ | Ce qu'il dit |
|---|---|
| `v` | 1 |
| `n` | le numéro de la demande : il avance à chaque envoi, et la réponse le porte |
| `geste` | `caler`, `publier` ou `retirer` |
| `id` | l'adresse de la qaṣîda, dans le site et le catalogue |
| `voix` | les voix concernées, par leur identifiant dans l'œuvre |
| `contenu` | `{sha, octets, sha256}` : un « blob » avec `{v, oeuvre, fiche, calages}` |
| `oeuvre` | l'identifiant de l'œuvre sur l'appareil |
| `le` | l'heure de l'envoi |
| `sons` | par voix : `{octets, sha256, parts: [sha, …]}`, en morceaux de 8 Mo au plus. `parts` est vide quand le lot tient déjà cet enregistrement ; pour `publier`, une voix n'y figure que si le lot qui l'a calée n'est plus là |
| `avant`, `texte`, `publiees` | pour l'application seule, l'atelier ne les lit pas : l'empreinte de ce qui était en ligne, celle du texte qui part, et l'adresse de chaque voix. Un autre appareil sait ainsi ce qui a paru |

- `oeuvre` est celle que l'application exporte (`turath-oeuvre-1`), avec les voix du lot ; un enregistrement y dépasse parfois 50 Mo, le temps que l'atelier l'allège.
- `fiche` : `maitre`, au besoin `voie`, `aussi`, `recueil`, `rang`, `une`, et `voix` : `[{piste, id, nom, style, origine, source, accord, partielle}]`.
- `calages` : par voix, `{debuts: [[ms, vers], …], fin}`, quand des sous-titres ou un calage au doigt en donnent. Sans lui, l'outil part du texte seul.

**L'atelier n'écrit que des pièces jointes**, jamais le corps : personne n'écrase le travail de l'autre.

| Pièce | Ce qu'elle porte |
|---|---|
| `reponse-<n>.json` | l'étiquette dit l'état : `cours <essai> <heure>`, puis `prete`, `publiee` ou `refusee`, suivi de l'empreinte et du poids de la réponse |
| `voix-<n>-<rang>.json` | ce qu'une machine a rendu, le temps que toutes finissent |
| `son-<empreinte>` | l'enregistrement reçu et le son rendu : ils ne s'envoient pas deux fois |

Une page web ne peut pas lire une pièce jointe : GitHub la sert depuis une autre adresse, sans l'autoriser. Chaque réponse est donc aussi un « blob » du dépôt, que l'application lit par son empreinte. Les sons rendus voyagent de la même façon, par morceaux (`parts`).

## Quand cela ne marche pas

- **Une voix refusée** porte sa raison dans la réponse : fichier illisible, texte qui ne va pas avec le son, morceau perdu. Elle reste écrite sous la voix, même si les autres sont calées. On corrige, et l'on renvoie.
- **Un enregistrement trop court** pour son texte, ou avec un long silence au début ou à la fin, ne se cale pas : l'atelier le dit, et demande si c'est le bon.
- **Une panne de l'outil** se dit en français dans la réponse ; sa cause exacte est dans les `notes` de la voix.
- **On renonce à un envoi** : ce qui n'est pas encore en ligne n'y va pas, même si l'atelier travaillait. S'il avait fini, l'application répond « trop tard », et propose de retirer.
- **Une machine qui tombe** est reprise aussitôt, trois fois au plus. Un passage sans nouvelles depuis trois heures est repris au prochain appel.
- **GitHub demande d'attendre** (mille demandes par heure pour l'atelier, soit une soixantaine de voix) : il attend, puis continue.
- **Un envoi fait à la main au même moment** : l'atelier ne dit rien de publié, et recommence au prochain appel.
- **Une voix déjà en ligne, sous un texte qui a changé** : elle y reste si c'est le même texte corrigé, vers pour vers. Sinon l'atelier demande de la caler de nouveau, ou de la retirer d'abord.

Le journal des machines est public, comme le dépôt. Il ne dit que des numéros : les titres, les noms et les raisons ne vont que dans le lot.

## Quand le dépôt des voix est plein

Un site de GitHub pèse 1 Go au plus. Le premier dépôt garde donc les textes et environ 200 voix de douze minutes ; les suivantes vont dans ses suites, `turath-qasaid-audio-2`, `-3`… jusqu'à `-99`. L'application les lit déjà toutes.

L'atelier refuse la voix de trop et dit quoi créer. Rien n'est perdu : une fois la suite ouverte, « Renvoyer » suffit.

1. Créer le dépôt `turath-qasaid-audio-2`, public, avec un fichier README.
2. Dans ses réglages, « Pages » : « Deploy from a branch », `main`, dossier racine.
3. Créer une clé comme celle de l'application, pour ce dépôt-là, avec le seul droit « Contents : Read and write ». Elle s'étend ensuite aux dépôts suivants sans changer.
4. Dans les réglages du premier dépôt, « Secrets and variables › Actions » : l'enregistrer sous le nom `SUITES`. GitHub ne la montre plus, et le journal la cache.

## Changer l'atelier

- Le code est ici : `server/android/qasaid/atelier.py`, avec ses essais `atelier_test.py`, qui jouent tout le parcours devant un GitHub d'essai (`faux_github.py`).
- Le flux est dans le dépôt des voix : `.github/workflows/atelier.yml`. Sa ligne `OUTIL` nomme la version exacte de l'outil, par l'empreinte d'un envoi de ce dépôt-ci. Une nouveauté ne sert donc qu'une fois essayée et nommée.
- L'écran est ici aussi : `server/android/atelier/`, avec ses essais `atelier.test.cjs` et son contrôle `check_atelier.py`.
- Changer ce fichier du flux lance une vérification sur les vraies machines : un lot d'essai, une voix de synthèse, tout le parcours, puis plus rien. Rien n'est publié.

## Limites connues

- L'atelier pose à côté du premier dépôt les suites dont il a besoin. Au-delà de cinq ou six dans un même passage, la machine de GitHub manquerait de disque.
- Un enregistrement de plus de quatre heures se partage en deux, avec son texte.
- On peut renoncer à une publication jusqu'à l'instant où l'atelier l'envoie au site. Pendant ces quelques secondes, elle paraît quand même : il reste à la retirer.
