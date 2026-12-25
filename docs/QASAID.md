# Qaṣâ’id des Cheikhs, vers par vers

Écouter une qaṣîda en la suivant des yeux : le vers récité s'éclaire, sa moitié en cours passe à l'or, et toucher un vers fait partir sa récitation tout de suite. L'onglet s'ouvre par **Livres › Qaṣâ'id**, ou par le menu.

L'application n'embarque ni texte ni son de qaṣîda. Elle les demande à un site public séparé, vers par vers, et garde sur l'appareil ce qui a été écouté. Rien n'est envoyé. Une qaṣîda n'y paraît qu'avec la source de son texte et, pour chaque voix, un nom, une source et l'accord de diffusion. Tant qu'aucune n'est publiée, l'onglet le dit.

## Écouter

| Geste | Effet |
|---|---|
| Toucher un vers | Sa récitation part, en ne demandant que ses octets |
| Toucher Kurel ou Rajass | Passer à une voix de ce style, au même vers |
| Toucher le nom de la voix | Voir les une à cinq voix, en choisir une autre, la télécharger |
| ×1, ×3, ×5 | Chaque vers est dit une, trois ou cinq fois |
| Les deux flèches croisées, sur le vers en cours | Répéter un passage, d'un vers à un autre, 3 à 20 fois ou sans fin |
| 0,75× à 1,25× | Ralentir ou accélérer sans changer la hauteur de la voix |
| Glisser sur l'onde | Aller à un instant ; le vers s'annonce pendant le geste |
| Faire défiler le texte | Suspendre le suivi ; « Revenir au vers N » le reprend |
| Aa | Taille du texte, phonétique, traduction, wolof, reprises, minuterie de sommeil |

- Un groupe reprend souvent un vers : la reprise est marquée comme telle, et « Sauter les reprises » ne garde que la première fois. Une introduction ou un refrain s'écoute sans qu'aucun vers soit mis en valeur.
- La minuterie (15, 30, 45 ou 60 minutes) laisse finir le vers commencé.
- Écran éteint, un avis Android garde la récitation en vie, avec ses boutons : vers précédent, pause, vers suivant, fermer. Elle se met en pause quand on débranche les écouteurs, et pour un appel (Android 12 et suivants). Il se retire après dix minutes de pause. Sur iPhone, l'écran verrouillé montre la récitation en cours, avec les mêmes commandes.
- Le petit lecteur suit à l'accueil, dans Livres, le Patrimoine et les Favoris. Ailleurs (Coran, micro, wirds), la récitation se tait.
- Un vers se partage en image (`docs/CARTES.md`). Une qaṣîda ou un vers marqué se retrouve dans « Favoris et notes ».
- La sauvegarde garde la place dans chaque qaṣîda, la voix choisie, les favoris et les réglages, jamais les sons.

## Garder les voix sans Internet

- Chaque vers écouté reste sur l'appareil, et les deux suivants se préparent en fond. Un petit nuage marque les vers qui ne sont pas encore gardés.
- Une voix entière se télécharge d'un appui, poids annoncé : trois demandes à la fois au plus, une seule voix à la fois, les autres attendent leur tour. Le vers que l'on touche passe toujours devant.
- Une coupure ne perd rien : la suite reprend au dernier octet reçu, toute seule. On peut mettre en pause, reprendre (seul ce qui manque est redemandé) ou annuler (l'appareil redevient comme avant, sauf ce qui avait été écouté).
- « Voix gardées » montre la place occupée, voix par voix, et efface celle que l'on veut.
- Rien n'est rangé sans contrôle : chaque morceau porte son empreinte, vérifiée à l'arrivée. Un morceau abîmé est redemandé, puis refusé. Il ne gêne pas le vers que l'on écoute : la voix ne s'arrête qu'arrivée à lui, reste dessus, et la page le dit.
- Une qaṣîda retirée du site quitte aussi l'appareil à la lecture suivante du catalogue.

## Vérifier un appareil

Tout en bas de l'onglet, « Vérifier cet appareil » essaie pour de vrai, avec des sons de synthèse : l'enchaînement sans coupure, la demande d'un seul vers, la relecture sans Internet, la place disponible, la vitesse sans changement de hauteur et l'écoute écran éteint. Il faut une minute et Internet. Le résultat se partage en texte.

Si un appareil ne sait pas enchaîner les vers en un flux continu, l'application passe d'elle-même à une lecture simple : les vers sont décodés d'avance et se jouent l'un après l'autre, avec un très court silence entre deux. S'il ne sait pas demander une partie de fichier à un autre site, la voix entière est téléchargée, et le premier vers se fait entendre dès son arrivée.

## Le site des voix

Les voix ont leur propre dépôt public, `turath-qasaid-audio`, servi par GitHub Pages. Il contient `catalogue.json`, une fiche par qaṣîda (`qasaid/`), un fichier par voix (`voix/`) et une page d'accueil qui nomme chaque voix, sa source et l'accord reçu.

- L'application relit le catalogue à l'ouverture de l'onglet, au plus toutes les dix minutes : une nouvelle qaṣîda paraît sans nouvelle version de l'application.
- Le nom d'un fichier contient son empreinte : un ancien catalogue ne peut pas recevoir un mauvais fichier.
- L'application ne peut joindre que `catalogue.json`, `qasaid/….json` et `voix/….weba` de ces dépôts : la politique de sécurité de la page et le filtre Android le garantissent chacun de leur côté.
- GitHub Pages limite un site à 1 Go et prévoit environ 100 Go par mois ([limites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). Une minute de récitation pèse environ 0,3 à 0,5 Mo : un dépôt tient de 30 à 50 heures. L'outil prévient avant 900 Mo. La suite va alors dans `turath-qasaid-audio-2`, jusqu'à `-9`, déjà permis dans l'application : chaque voix dit dans quel dépôt elle se trouve.

## Préparer une qaṣîda

Il faut son texte avec sa source, et de une à cinq voix : pour chacune, l'enregistrement, le nom exact, le style (Kurel, récitée par un groupe, ou Rajass, récitée par une seule personne), la source et l'accord de la personne ou du groupe. Ces fichiers restent hors des dépôts publics. Une fiche les réunit dans un même dossier :

```json
{"id": "identifiant-court", "maitre": "cheikh-…", "titre": "…", "arabe": "…",
 "texte": "vers.txt", "source": {"texte": "…", "traduction": "…"},
 "voix": [{"fichier": "voix.mp3", "id": "…", "nom": "…", "style": "kurel", "origine": "…", "source": "…", "accord": "…"}]}
```

`vers.txt` suit le format des Œuvres (`docs/OEUVRES.md`) : une ligne par vers, moitiés séparées par une étoile, ou cinq colonnes.

1. **Proposer les repères.** `python3 server/android/qasaid/preparer.py proposer fiche.json` encode chaque voix une fois, cherche le début de chaque vers, de sa seconde moitié et de ses reprises, et rend une œuvre légère, `…-a-verifier.zip`. On peut aussi partir d'une œuvre déjà calée au doigt dans l'application et envoyée avec ses voix.
2. **Vérifier à l'oreille.** Dans l'application : Livres › Œuvres › Ajouter › Fichier reçu, puis « Caler le son » et « Vérifier à l'oreille ». Chaque début se fait entendre ; on répond « Juste », ou on l'avance ou le recule d'un dixième de seconde. La place est retenue d'une fois sur l'autre.
3. **Renvoyer** l'œuvre, texte et repères seuls. `preparer.py comparer` dit alors combien des repères proposés étaient justes.
4. **Publier.** `python3 server/android/qasaid/preparer.py publier vérifiée.json fiche.json <dépôt des voix>` coupe aux vers, contrôle tout avec les règles mêmes de l'application, met à jour le catalogue et la page d'accueil du site, et range ici une copie du catalogue. Il reste à envoyer les deux dépôts.

L'outil refuse une sixième voix, une voix sans source, sans accord ou sans repère. Corriger un repère plus tard ne change que les deux morceaux voisins : le reste de la voix, déjà gardé sur les appareils, n'est pas redemandé.

### Comment les repères sont proposés

`reperes.py` ne comprend pas les paroles. Il s'appuie sur ce que l'on sait d'une qaṣîda : le nombre de vers, leurs durées voisines puisqu'ils ont le même mètre, l'attaque de la voix après une respiration, l'air qui revient, les mots qu'une reprise redit. Le meilleur découpage de tout l'enregistrement est cherché d'un seul coup, pour qu'une erreur ne décale pas la suite. Des repères posés au doigt servent de points d'appui, et sont recalés sur l'attaque de la voix.

Un début est dit juste à 0,15 seconde près. Mesures sur quatorze récitations **de synthèse**, dont on connaît les vrais débuts :

| Situation | Débuts de vers justes |
|---|---|
| Sans aucune aide, dix cas sur douze | 100 % |
| Sans aide, groupe sans pause, avec écho | 97 % |
| Sans aide, groupe sans pause dont les voix se chevauchent | 2 % : il faut quelques repères au doigt |
| Trois vers calés au doigt, dans les quatorze cas | 97 à 100 % |
| Tous les vers calés au doigt, puis recalés par l'outil | 93 à 100 % (63 à 83 % avant recalage) |

Ce ne sont pas de vraies récitations. La justesse sur une vraie voix sera mesurée avec la première qaṣîda, et un repère n'est tenu pour juste qu'une fois vérifié à l'oreille.

### Pourquoi le son est encodé avant d'être calé

Dans un MP3 à débit variable, un lecteur qui saute à un instant tombe à côté : une seconde environ quand le fichier porte un index, trente et plus quand il n'en a pas. Un repère vérifié là-dessus serait faux. L'outil rend donc un son où le saut est exact, et publie ce son-là, paquet pour paquet : l'oreille vérifie exactement ce que les autres entendront. Le calage au doigt pendant une écoute suivie, sans saut, reste juste avec n'importe quel fichier.

## Format

Une voix est un seul flux Opus mono, dans un fichier WebM dont les morceaux (« clusters ») commencent aux vers. La fiche donne la plage d'octets et l'empreinte de chaque morceau. Toucher un vers ne demande que ses octets ; l'écoute suivie reste sans coupure, puisque les morceaux sont la suite d'un même flux, quel que soit l'ordre où ils arrivent.

| Dans la fiche | Contenu |
|---|---|
| `vers` | `[première moitié, seconde moitié, phonétique, français, wolof]`, les dernières facultatives |
| `voix[].reperes` | `[milliseconde, vers, marque]` : 1 pour le début d'un vers, 2 pour sa seconde moitié, 0 pour une reprise ; vers −1 hors du texte. C'est le format des Œuvres |
| `voix[].morceaux` | `[début, octets, empreinte, vers, 1 pour l'énoncé ou 0 pour une reprise]` |
| `voix[].tete`, `onde` | L'en-tête du flux, et le dessin de l'onde |
| `voix[].source`, `accord` | D'où vient l'enregistrement, et qui en permet la diffusion |
| `voix[].depot`, `fichier`, `sha256` | Où le trouver |

L'application contrôle le catalogue et chaque fiche champ par champ (`coeur.js`) : un document douteux est refusé en entier.

## Comment c'est fait

| Fichier | Rôle |
|---|---|
| `coeur.js` | Les règles, sans écran ni réseau : contrôle des fiches, vers à un instant donné, changement de voix, boucles, ce qui manque, filtres et recherche |
| `cache.js` | Ce qui arrive du site et ce qui reste sur l'appareil |
| `moteur.js` | La lecture : un seul élément audio, un flux continu, et la lecture simple en secours |
| `vues.js`, `ui.js`, `qasaid.css` | Les écrans |
| `controle.js` | « Vérifier cet appareil » |
| `Qasaid*.java` | L'écoute écran éteint |
| `preparer.py`, `reperes.py`, `webm.py`, `controler.cjs` | La préparation des voix |
| `exemple.py`, `essai.py`, `exemple/` | Le jeu d'essai : textes sans rapport avec la religion, sons de synthèse, tout y est marqué « exemple ». Il n'est pas dans l'application |

**Pourquoi une rubrique à part.** « Khassaïdes & Œuvres » est le carnet de chacun : ses textes, ses enregistrements, sur son appareil. Les Qaṣâ'id sont publiées, avec leurs sources et leurs accords, et leurs sons viennent d'un site. Les mêmes données servent aux deux : le découpage en vers, les repères, le calage et l'envoi d'une œuvre sont ceux des Œuvres, qui restent l'atelier où une qaṣîda se prépare.

## Vérifications

- `qasaid.test.cjs`, `cache.test.cjs`, `vues.test.cjs` : règles, refus, cache coupé, repris, annulé ou plein, textes hostiles.
- `moteur.test.cjs` : cinq cents enchaînements de gestes tirés au hasard, avec un réseau capricieux. La voix suit toujours, et ne reste jamais bloquée (`ENCHAINEMENTS=20000` pour un long essai). Puis les pannes : un vers abîmé ou absent, un décodeur qui tombe. Tout ce qui est bon s'entend, une seule reprise, et un message. Enfin ce que Safari fait autrement : le flux « géré » de l'iPhone, un flux qui ne s'ouvre pas, un décodeur qui refuse ou se tait.
- `web/check_web.py` : sur l'édition iPhone, un vers touché s'entend, et l'écran verrouillé le montre et le commande (`docs/IPHONE.md`).
- `check_qasaid.py` : le parcours complet dans la page livrée, à 360, 393, 800 et 1 280 px, avec un site joué : écoute, voix, panne, reprise, effacement, partage, affichage agrandi, trois thèmes.
- `QasaidReglesTest.java` et `QasaidServiceTest.java` : l'avis d'écoute, ses boutons, l'appel, les écouteurs débranchés, sur Android 15.

## Limites

- Sur iPhone, l'onglet a été essayé dans le moteur de Safari sur Linux (flux continu, lecture simple, vérification d'appareil), pas encore sur un vrai appareil. Le flux continu y demande un iOS récent ; avant, c'est la lecture simple qui sert.
- La durée de vie de la récitation écran éteint dépend aussi des économies d'énergie de l'appareil : « Vérifier cet appareil » l'essaie.
- La recherche porte sur les titres, les maîtres, les voies et les voix ; elle ne lit que les vers des qaṣâ'id déjà ouvertes sur l'appareil.
- Une traduction ou une phonétique ne paraît que si elle a été fournie avec sa source. Rien n'est complété.
- **Droits.** Seules sont publiées les voix dont la diffusion est permise. Pour en retirer une, il suffit de l'enlever du site.
