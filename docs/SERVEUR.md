# Le serveur : mise à jour et limites d'usage

Cette page est pour le propriétaire de l'application. Tout se fait dans Supabase, avec le navigateur : ouvrir **SQL Editor**, coller un fichier entier, toucher **Run**.

> **Ne lance jamais un fichier `check-….sql` en ligne.** Ce sont des essais, faits pour une base jetable : ils créent, changent et effacent des données. Un seul est fait pour la vraie base, et il ne fait que lire : `check-installed.sql`.

## Installer ou mettre à jour

Sur le serveur de TURÂTH, les fichiers 12 à 17 sont en place depuis le 28 décembre 2026, le dix-huitième depuis le 29 décembre 2026. Il a été complété depuis pour les comptes d'exemple : relance-le avant d'installer le dix-neuvième.

1. Colle `server/sql/check-installed.sql`. Il donne la liste des fichiers dans l'ordre, avec « oui », « NON » (jamais installé) ou « à relancer » (une version plus ancienne est en place).
2. Colle, l'un après l'autre et dans cet ordre, ceux qui ne sont pas à « oui » :

| Ordre | Fichier de `server/sql/` | Ce qu'il apporte |
|---|---|---|
| 12 | `community-ask.sql` | « Demander une réponse ». Un membre exclu ne peut plus s'en servir. |
| 13 | `community-garde.sql` | Les limites d'usage. **Toujours avant les quatre suivants.** |
| 14 | `community-wird-catalog.sql` | Les wirds publiés |
| 15 | `community-kamil.sql` | Khatm Kamil |
| 16 | `community-dollu.sql` | Mes Dollu et les distributions |
| 17 | `community-seance.sql` | Séance de dahira |
| 18 | `community-tawfeex.sql` | Les écrans de Tawfeex : fil, réponses, Marché, photos et voix. [Ce qu'il change](CERCLE-OUVERT.md#les-écrans-de-tawfeex) |
| 19 | `community-tawfeex-exemples.sql` | Trente comptes d'exemple, pour que personne n'arrive dans un espace vide. Facultatif. [Ce qu'ils montrent](CERCLE-OUVERT.md#les-comptes-dexemple) |

3. Relance `check-installed.sql` : « oui » partout. Seul le dix-neuvième peut rester à « NON », si tu ne veux pas des comptes d'exemple.

Ces fichiers se relancent sans rien perdre. Le dernier remet les exemples à neuf : ce que l'équipe a essayé avec eux s'efface. Les Kamils, les Dollu, les séances, les wirds et les publications en cours continuent, et les applications déjà installées n'ont rien à changer. Si Supabase demande une confirmation, accepte : d'anciens compteurs, devenus inutiles, sont retirés. Si un fichier répond « Exécuter d'abord community-garde.sql », il n'a rien modifié : reprends l'ordre du tableau.

## Les limites

Une connexion est une adresse Internet : une box, un Wi-Fi, ou des milliers d'abonnés d'un même opérateur mobile. Les limites sont donc larges : 300 personnes derrière une seule adresse suivent ensemble une séance, son Kamil et un Dollu de 20 pages, sans aucun refus.

| Action (nom dans la base) | Par connexion et par jour | Pour tous | Part gardée |
|---|---|---|---|
| Créer un Kamil (`kamil-new`) | 200 | 5 000 par jour | 10 |
| Parts de Kamil (`kamil-parts`) | 100 000 | 500 000 dans la base | |
| Créer un Dollu ou une distribution (`dollu-new`) | 150 | 3 000 par jour | 10 |
| Pages de Dollu envoyées (`dollu-ecrit`) | 100 Mo | 200 Mo dans la base | |
| Pages de Dollu lues (`dollu-lu`) | 3,5 Go | 3,8 Go sur 30 jours | 12 Mo |
| Créer une séance (`seance-new`) | 100 | 2 000 par jour | 10 |
| Lecteurs inscrits, textes, fiches (`lignes`) | 40 000 | 200 000 dans la base | |
| Appareils comptés présents (`appareils`) | 30 000 | 150 000 dans la base | |
| Wirds téléchargés (`wirds-lu`) | 500 Mo | 800 Mo sur 30 jours | 10 Mo |
| Longues réponses, comme la liste complète d'un grand Kamil (`etats-lu`) | 300 Mo | 1 Go par jour | 10 Mo |
| Fil, recherche et publications de Tawfeex (`tawfeex-lu`) | 150 Mo | 3 Go sur 30 jours | 6 Mo |
| Photos, voix et vidéos de Tawfeex (`tawfeex-photos`) | 500 Mo comptés | 5 Go sur 30 jours, freinés à 85 % | |

- **Part gardée** : quand le total de tous est atteint, chaque connexion garde encore cela pour la journée. Personne n'est coupé par les autres.
- **Un refus ne compte pas** : insister ne prend la part de personne.
- **Les réponses courtes partent toujours** : ouvrir une fiche, suivre un Kamil, voir la page en cours. Un appareil au-delà du compte lit quand même.
- **Vie privée** : l'adresse n'est jamais écrite. Il n'en reste qu'une empreinte, différente chaque jour, effacée dès les premières demandes du lendemain.

Dans Tawfeex, **Moi › Santé de Tawfeex** montre toutes ces limites en pour cent, avec la place prise dans la base et par les fichiers. Avec la formule Pro de Supabase, le bouton du même écran les relève toutes d'un geste : [le jour où il faut payer](CERCLE-OUVERT.md#le-jour-où-il-faut-payer).

Le total des pages lues suit le quota de données du forfait gratuit : 5 Go par mois, à vérifier dans la page **Usage** de Supabase. Ce que consomment 300 personnes, mesuré sur une base d'essai :

| Soirée | Données |
|---|---|
| Dollu de 20 pages en images | 2 à 3,4 Go |
| Distribution de 40 qaṣâ'id | 0,35 Go par heure |
| Kamil par pages | 0,15 Go par heure |
| Kamil par juz | 0,05 Go par heure |

Pour plus d'un grand Dollu en images par mois, il faut un forfait plus grand.

Le catalogue des wirds pèse 0,47 Mo. La version en ligne le reçoit en entier du serveur à chaque « Recevoir le catalogue » ou « Mettre à jour » : le total de 800 Mo couvre environ 1 700 réceptions sur 30 jours. Ensuite, chaque connexion garde une vingtaine de réceptions par jour ; au-delà, l'application répond « Catalogue indisponible » et garde les wirds déjà reçus.

La prochaine version le prend sur le site (0,11 Mo compressé), et ne demande au serveur que la liste (10 ko) et les wirds changés depuis : voir [la copie du catalogue sur le site](WIRDS-FORMAT.md#la-copie-du-catalogue-sur-le-site). Les wirds des voies mouride, tidiane et qâdirî sont déjà dans l'application : ils n'ont rien à recevoir.

## Voir et changer une limite

Où en est chaque limite :

```sql
select * from turath_private.garde_etat;
```

En changer une (`un` : par connexion, `tous` : pour tous, `garanti` : la part gardée) :

```sql
update turath_private.garde_plafonds set un=300,tous=8000 where quoi='kamil-new';
```

Le jour où TURÂTH prend la formule Pro, il n'y a rien à taper : dans Tawfeex, **Moi › Santé de Tawfeex › J'ai pris la formule Pro** relève toutes les limites à la fois, et « Revenir à la formule gratuite » les remet. Voir [le jour où il faut payer](CERCLE-OUVERT.md#le-jour-où-il-faut-payer).

Une limite changée à la main reste, même quand `community-garde.sql` est relancé. Ce bouton, lui, les repose toutes.

## Revenir en arrière

- **Retirer les limites** : colle `community-garde-revert.sql`. Tout continue de marcher, sans limite, et rien n'est perdu. Pour les remettre, avec les valeurs du tableau ou celles de la formule Pro si elle est en cours : `community-garde.sql`.
- **Reprendre la version d'avant** : recolle les anciens `community-ask.sql`, `community-kamil.sql`, `community-dollu.sql` et `community-seance.sql`, gardés dans l'historique du dépôt. Les données restent. `community-wird-catalog.sql` peut rester dans sa nouvelle version.
- **Attention** : les fichiers `-revert.sql` des cinq autres (`ask`, `wird-catalog`, `kamil`, `dollu`, `seance`) **effacent leurs données**. `community-kamil-revert.sql`, par exemple, supprime tous les Kamils. Ils ne servent qu'à retirer un espace pour de bon. `community-tawfeex-revert.sql`, lui, garde tout : il remet seulement les anciens écrans.
- **Retirer les comptes d'exemple** : `community-tawfeex-exemples-revert.sql`, toujours avant `community-tawfeex-revert.sql`. Eux seuls s'en vont, avec ce qu'ils ont écrit. Pour les cacher sans les retirer, un interrupteur suffit : *Moi › Comptes d'exemple › Visibles par tous*.
