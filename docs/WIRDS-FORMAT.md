# Publier un wird dans TURÂTH

Les wirds affichés dans l’onglet **Wirds** de l’application viennent du catalogue que l’administration publie depuis Tawfeex. Chaque lecteur reçoit ce catalogue en touchant **Recevoir le catalogue** (ou **Mettre à jour**) dans ses Wirds. Ensuite, tout reste sur son appareil, même hors connexion. Trois voies sont déjà dans l’application : voir [plus bas](#les-voies-déjà-dans-lapplication).

## Avant la première publication

Dans Supabase → SQL Editor, exécute `server/sql/community-garde.sql`, puis `server/sql/community-wird-catalog.sql`. Le script `server/sql/check-installed.sql` doit alors afficher « oui » aux lignes 13 et 14. Ordre complet et mise à jour : [Le serveur](SERVEUR.md).

## Publier

1. Ouvre Tawfeex, puis **Moi → Console d'administration** (code à six chiffres de ton authentificateur).
2. Dans **Wirds publiés**, touche **Joindre un fichier de wird** et choisis le fichier.
3. Vérifie l’aperçu : voie, titre, nombre de versions et de passages, premier passage.
4. Laisse cochée la case « Publier tout de suite », ou décoche-la pour garder un brouillon, puis touche **Enregistrer**.

Pour corriger un wird déjà publié, utilise **Remplacer le fichier** sur sa carte. Les lecteurs gardent leur rythme et leur historique : l’identifiant du wird ne change pas.

## Deux formats acceptés

- **Carnet TURÂTH (.json)** : un wird écrit dans l’onglet **Créer** des Wirds, puis exporté depuis sa fiche avec **Exporter ce wird**. Un carnet qui contient des feuillets (pages scannées) les garde.
- **Fichier texte (.txt ou .tsv)**, à écrire dans n’importe quel éditeur ou à exporter d’un tableur.

## Le fichier texte

```
# Les lignes qui commencent par # ou // sont ignorées.
Voie : Nom de la voie
Titre : Nom du wird
Résumé : Une ou deux phrases affichées dans le catalogue.
Ordre : 1
Rythme : Matin et soir
Moment : Indication de moment telle qu'elle figure dans la source.
Source : Recueil, édition, page.

## Version : Version courante
# Nombre | Intitulé | Texte arabe | Phonétique | Traduction
3 | Premier passage | نص تجريبي | nass tajrîbî | Texte d'essai
> Note facultative affichée sous ce passage.
1 | Deuxième passage | نص آخر | nass âkhar |
```

Le même modèle s’affiche dans Tawfeex avec **Voir le modèle de fichier**, et **Copier le modèle** le copie.

### En-tête

| Clé | Obligatoire | Rôle |
|---|---|---|
| `Voie` | oui | Regroupe les wirds dans le catalogue (80 caractères au plus). |
| `Titre` | oui | Nom du wird (120 caractères au plus). |
| `Résumé` | non | Texte de la carte du catalogue (400 caractères au plus). |
| `Ordre` | non | Position dans la voie, de 0 à 999 ; les plus petits d’abord. |
| `Rythme` | non | Voir ci-dessous. Par défaut : « Une séance ». |
| `Moment`, `Source`, `Présentation`, `Transmission` | non | Repères affichés sur la fiche du wird. |

`Voie`, `Titre`, `Résumé` et `Ordre` se placent avant la première version. `Rythme`, `Moment`, `Source`, `Présentation` et `Transmission` peuvent aussi être répétés dans une version pour la préciser.

### Rythmes

Écris un ou plusieurs rythmes, séparés par `;` : `Matin et soir`, `Une séance`, `Vendredi`, `En complément` (Zuhr, Maghrib, Icha), `Après Zuhr`. Le lecteur choisit ensuite le sien parmi ceux proposés.

### Versions

Chaque ligne `## Version : Nom` commence une version (par exemple « Al Xafiif », « Al Kaamil »). Sans version, le fichier forme un seul wird. Douze versions au plus, 200 passages au plus par version.

### Passages

Une ligne par passage, cellules séparées par `|` (ou par des tabulations pour un export de tableur) :

`Nombre | Intitulé | Texte arabe | Phonétique | Traduction`

- **Nombre** : de 1 à 10 000 répétitions.
- **Texte arabe** ou **Phonétique** : au moins l’un des deux.
- **Traduction** : facultative.
- Une ligne qui commence par `>` ajoute une note sous le passage précédent ; `!` ajoute un point à vérifier.
- Une ligne d’en-tête de tableur commençant par `Nombre` est ignorée.

En cas d’erreur, rien n’est publié et Tawfeex indique le numéro de la ligne à corriger.

## Ce que l’application ne fait pas

Le catalogue présente des textes et des repères. Il ne délivre aucune autorisation de pratique, n’attribue aucune note et ne compte aucune série de jours. Les objectifs de régularité restent facultatifs et désactivés par défaut.

## Écrire un wird sur son appareil

L’onglet **Créer** des Wirds sert à écrire un wird privé, sans fichier :

1. Donne un nom au wird.
2. Écris chaque passage dans sa carte et règle son nombre de répétitions. L’intitulé, la phonétique et la traduction sont facultatifs. **Coller plusieurs lignes** accepte le même format que le fichier texte : `Nombre | Intitulé | Texte | Phonétique | Traduction`.
3. Choisis le rythme, puis touche **Vérifier mon wird** : un aperçu montre chaque passage avant l’enregistrement.

Le brouillon reste sur l’appareil tant que le wird n’est pas enregistré. Un wird enregistré ne change plus : pour le corriger, ouvre sa fiche et touche **Dupliquer pour le modifier**. La même fiche propose **Exporter ce wird**, qui donne le carnet `.json` à publier.

Avant d’exporter un wird destiné au catalogue, ouvre **Origine du texte** et indique la voie et la source. Sans cela, il est rangé dans « Mes carnets », avec la mention « Saisi sur cet appareil ».

## Les voies déjà dans l’application

Les wirds de trois voies sont livrés avec l’application et se lisent sans connexion, dès la première ouverture : **Mouridiyya**, **Qâdiriyya** et **Tijaniyya**. Les autres voies arrivent avec **Recevoir le catalogue**.

Ces wirds sont une copie du catalogue publié, prise au moment de préparer une version : les passages y sont tels que tu les as publiés, rien n’y est réécrit. Après avoir publié ou corrigé un wird de l’une de ces trois voies, refais la copie :

```
python3 server/android/wird/embarque.py
```

Le fichier `server/android/wird/embarque.json` est refait, et la date qu’il porte est reportée dans `awrad.js`. La version suivante de l’application remplace alors, chez chaque lecteur, les wirds qui ont changé ; son rythme et son historique sont gardés. Un lecteur qui touche **Mettre à jour** reçoit la correction tout de suite, sans attendre cette version : le catalogue en ligne fait toujours foi.

Pour livrer une autre voie, ajoute son nom, écrit comme dans le catalogue, à la liste `VOIES` de `embarque.py`. `python3 server/android/wird/embarque.py --verifie` contrôle le fichier présent sans réseau.

## La copie du catalogue sur le site

Un lecteur qui touche **Recevoir le catalogue** ou **Mettre à jour** prend les wirds sur le site de TURÂTH, dans `docs/wirds/catalogue.json`. Il demande ensuite au serveur ce qui a changé depuis, et ne reçoit de lui que cela. Le poids passe donc par le site, et le serveur peut répondre à beaucoup plus de monde.

- **Une correction arrive tout de suite.** Un wird publié, corrigé ou retiré l’est pour tous au prochain appui, même si la copie du site est en retard.
- **L’un des deux suffit.** Si le serveur ne répond pas, le lecteur reçoit la copie du site, avec sa date. Si le site ne répond pas, le serveur donne tout.
- **Rien ne revient en arrière.** Une copie plus ancienne que la dernière réception ne remplace rien.

Pour refaire la copie, puis la contrôler sans réseau :

```sh
python3 server/android/wird/catalogue.py
python3 server/android/wird/catalogue.py --verifie
```

Le programme GitHub **TURATH - Copie du catalogue des wirds** (`.github/workflows/catalogue-wirds.yml`) fait ce travail chaque nuit, et n’enregistre rien quand rien n’a changé. GitHub ne le lance que s’il se trouve dans la branche `main`. Le bouton **Run workflow** le lance alors aussi à la main. GitHub le suspend après 60 jours sans activité dans le dépôt : un bouton, au même endroit, le remet en marche.

La copie est publique, comme le catalogue. Un wird retiré quitte la copie à la nuit suivante, mais reste lisible dans l’historique du dépôt tant que celui-ci est public.
