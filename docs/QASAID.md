# Qaṣâ’id des Cheikhs, vers par vers

Écouter une qaṣîda en la suivant des yeux : le vers récité s'éclaire, sa moitié en cours passe à l'or, et toucher un vers fait partir sa récitation tout de suite. L'onglet s'ouvre par **Livres › Qaṣâ'id**, ou par le menu.

L'application n'embarque ni texte ni son de qaṣîda. Elle les demande à un site public séparé, vers par vers, et garde sur l'appareil ce qui a été écouté. Rien n'est envoyé. Une qaṣîda n'y paraît qu'avec la source de son texte et, pour chaque voix, un nom, une source et l'accord de diffusion. Tant qu'aucune n'est publiée, l'onglet le dit.

## Écouter

| Geste | Effet |
|---|---|
| Toucher un vers | Sa récitation part, en ne demandant que ses octets |
| Toucher Kurel ou Rajass | Passer à une voix de ce style, au même vers |
| Toucher le nom de la voix | Voir les une à cinq voix, en choisir une autre, la télécharger. Toucher la voix déjà choisie la met en pause, ou la relance |
| ×1, ×3, ×5 | Chaque vers est dit une, trois ou cinq fois |
| Les deux flèches croisées, sur le vers en cours | Répéter un passage, d'un vers à un autre, 3 à 20 fois ou sans fin |
| 0,75× à 1,25× | Ralentir ou accélérer sans changer la hauteur de la voix |
| Glisser sur l'onde | Aller à un instant ; le vers s'annonce pendant le geste |
| Faire défiler le texte | Suspendre le suivi ; « Revenir au vers N » le reprend |
| Aa | Taille du texte, phonétique, traduction, wolof, reprises, minuterie de sommeil |

- Un groupe reprend souvent un vers : la reprise est marquée comme telle, et « Sauter les reprises » ne garde que la première fois. Pendant un refrain, le vers qui vient d'être dit reste affiché, sans moitié dorée. À la fin, l'écran reste sur le dernier vers.
- La minuterie (15, 30, 45 ou 60 minutes) laisse finir le vers commencé.
- Écran éteint, un avis Android garde la récitation en vie, avec ses boutons : vers précédent, pause, vers suivant, fermer. Le toucher ramène à l'application déjà ouverte. La récitation se met en pause quand on débranche les écouteurs, et pour un appel (Android 12 et suivants). L'avis se retire après dix minutes de pause. Sur iPhone, l'écran verrouillé montre la récitation en cours, avec les mêmes commandes.
- Le petit lecteur suit à l'accueil, dans Livres (sauf Studio et Dollu), le Patrimoine, les Favoris, la Recherche et les Paramètres. Ailleurs (Coran, micro, wirds, Écoute & Trajet, douas), la récitation se tait.
- Un vers se partage en image (`docs/CARTES.md`). Une qaṣîda ou un vers marqué se retrouve dans « Favoris et notes ».
- La sauvegarde garde la place dans chaque qaṣîda, la voix choisie, les favoris et les réglages, jamais les sons.

## Garder les voix sans Internet

- Chaque vers écouté reste sur l'appareil, et les deux suivants se préparent en fond. Un petit nuage marque les vers qui ne sont pas encore gardés.
- Une voix entière se télécharge d'un appui, poids annoncé : trois demandes à la fois au plus, une seule voix à la fois, les autres attendent leur tour. Le vers que l'on touche passe toujours devant.
- Une coupure ne perd rien : la suite reprend au dernier octet reçu, toute seule. On peut mettre en pause, reprendre (seul ce qui manque est redemandé) ou annuler (l'appareil redevient comme avant, sauf ce qui avait été écouté).
- Sans Internet, une qaṣîda s'ouvre sur une voix gardée en entier, si elle en a une. Si le réseau manque en pleine écoute, un bouton propose cette voix gardée, au même vers. Sinon la récitation attend, et se met en pause au bout de cinq minutes pour ne pas tenir l'appareil éveillé.
- « Voix gardées » montre la place occupée, voix par voix, et efface celle que l'on veut.
- Rien n'est rangé sans contrôle : chaque morceau porte son empreinte, vérifiée à l'arrivée. Un morceau abîmé est redemandé, puis refusé. Il ne gêne pas le vers que l'on écoute : la voix ne s'arrête qu'arrivée à lui, reste dessus, et la page le dit.
- Une qaṣîda ou une voix retirée du site quitte aussi l'appareil à la lecture suivante du catalogue. Une voix corrigée remplace l'ancienne sans quitter le vers en cours.

## Vérifier un appareil

Tout en bas de l'onglet, « Vérifier cet appareil » essaie pour de vrai, avec des sons de synthèse : l'enchaînement sans coupure, la demande d'un seul vers, la relecture sans Internet, le rangement de quatre millions d'octets, la vitesse sans changement de hauteur et l'écoute écran éteint. Il faut une minute et Internet. Le résultat se partage en texte.

Si un appareil ne sait pas enchaîner les vers en un flux continu, l'application passe d'elle-même à une lecture simple : les vers sont décodés d'avance et se jouent l'un après l'autre, avec un très court silence entre deux. Une vérification réussie rend plus tard la lecture sans coupure à un appareil qui ne l'avait pas. S'il ne sait pas demander une partie de fichier à un autre site, la voix entière est téléchargée, et le premier vers se fait entendre dès son arrivée.

## Le site des voix

Les voix ont leur propre dépôt public, `turath-qasaid-audio`, servi par GitHub Pages. Il contient `catalogue.json`, une fiche par qaṣîda (`qasaid/`), un fichier par voix (`voix/`) et une page d'accueil qui nomme chaque voix, sa source et l'accord reçu.

- L'application relit le catalogue à l'ouverture de l'onglet, au plus toutes les dix minutes : une nouvelle qaṣîda paraît sans nouvelle version de l'application. Sans Internet la première fois, elle le dit et propose « Réessayer ».
- Le nom d'un fichier contient son empreinte : un ancien catalogue ne peut pas recevoir un mauvais fichier.
- L'application ne peut joindre que ces dépôts : la politique de sécurité de la page l'impose. Sur Android, un filtre limite en plus aux trois sortes de fichiers, `catalogue.json`, `qasaid/….json` et `voix/….weba`. Savoir s'il y a du réseau est la seule permission ajoutée ; elle ne demande rien à la personne.
- GitHub Pages limite un site à 1 Go et prévoit environ 100 Go par mois ([limites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). Une minute de récitation pèse environ 0,3 à 0,5 Mo : un dépôt tient de 30 à 50 heures. L'outil prévient vers 800 Mo, et refuse à 900. La suite va alors dans `turath-qasaid-audio-2`, jusqu'à `-9`, déjà permis dans l'application et rangés à côté du premier : la fiche dit `"depot"` pour les nouvelles voix, et le catalogue reste dans le premier.

## Préparer une qaṣîda

Il faut son texte avec sa source, et de une à cinq voix : pour chacune, l'enregistrement, le nom exact, le style (Kurel, récitée par un groupe, ou Rajass, récitée par une seule personne), la source et l'accord de la personne ou du groupe. Ces fichiers restent hors des dépôts publics. Une fiche les réunit dans un même dossier :

```json
{"id": "identifiant-court", "maitre": "cheikh-…", "titre": "…", "arabe": "…",
 "texte": "vers.txt", "source": {"texte": "…", "traduction": "…"},
 "voix": [{"fichier": "voix.mp3", "id": "…", "nom": "…", "style": "kurel", "origine": "…", "source": "…", "accord": "…"}]}
```

`vers.txt` suit le format des Œuvres (`docs/OEUVRES.md`) : une ligne par vers, moitiés séparées par une étoile, ou cinq colonnes. La source du texte couvre aussi la phonétique ; une traduction demande la sienne. Une voix peut dire en plus :

| Champ | Quand |
|---|---|
| `"debut": 8.5` | Une annonce ou un prélude précède le premier vers : la seconde où il commence |
| `"partielle": true` | L'enregistrement ne dit pas tous les vers |
| `"de": "…"` | La fiche part d'une œuvre de l'application : le nom de la voix dans cette œuvre |
| `"depot": "turath-qasaid-audio-2"` | Le premier dépôt est plein |

1. **Proposer les repères.** `python3 server/android/qasaid/preparer.py proposer fiche.json` encode chaque voix une fois, cherche le début de chaque vers, de sa seconde moitié et de ses reprises, et rend une œuvre légère, `…-a-verifier.zip`. Il dit les passages à écouter d'abord. On peut aussi partir d'une œuvre déjà calée au doigt et envoyée par l'application.
2. **Si le résultat est annoncé incertain**, ou si un groupe chante un refrain ou laisse les vers se chevaucher : `proposer … --a-caler` rend la même œuvre sans repère, `…-a-caler.zip`. On y cale au doigt les trois premiers vers dans l'application, on renvoie l'œuvre, et `proposer` repart de ces trois points.
3. **Vérifier à l'oreille.** Dans l'application : Livres › Œuvres › Ajouter › Œuvre reçue, puis … › Caler le son › Vérifier à l'oreille. Chaque début se fait entendre ; on répond « Juste », ou on l'avance ou le recule d'un dixième de seconde. La place est retenue d'une fois sur l'autre.
4. **Renvoyer** l'œuvre, texte et repères seuls (… › Envoyer cette œuvre). Le fichier se pose à côté du `…-a-verifier.zip`, qui a gardé les sons. `preparer.py comparer` dit alors combien des repères proposés étaient justes.
5. **Publier.** `python3 server/android/qasaid/preparer.py publier vérifiée.json fiche.json <dépôt des voix>` coupe aux vers, contrôle tout avec les règles mêmes de l'application, met à jour le catalogue et la page d'accueil du site, et range ici une copie du catalogue. Il reste à envoyer les deux dépôts.

Le nom d'une voix dit où elle en est :

| Marque | Sens |
|---|---|
| · à caler | Le son est prêt, sans repère |
| · à vérifier | Les repères sont proposés, ou l'un d'eux a bougé depuis la vérification |
| · vérifiée | Chaque début a été jugé à l'oreille, jusqu'au dernier |

L'outil ne publie qu'une voix vérifiée. Il refuse une sixième voix, une voix sans source, sans accord ou dont un vers n'a pas de repère, et nomme ce qui manque. Un refus ne change rien aux dépôts. Corriger un repère plus tard ne change que les deux morceaux voisins : le reste de la voix, déjà gardé sur les appareils, n'est pas redemandé.

### Retirer une voix

`python3 server/android/qasaid/preparer.py retirer <qaṣîda> <dépôt des voix> [--voix identifiant]`, puis envoyer les deux dépôts. Le site cesse de la servir en quelques minutes, et elle quitte chaque appareil à sa lecture suivante du catalogue.

L'historique public du dépôt garde l'ancien fichier. Pour qu'il disparaisse aussi, il faut recommencer cet historique : une branche `main` neuve, sans passé, avec le contenu du jour. GitHub peut garder quelque temps l'ancien envoi pour qui en connaît l'adresse exacte ; supprimer le dépôt et le recréer sous le même nom l'efface tout de suite.

### Comment les repères sont proposés

`reperes.py` ne comprend pas les paroles. Il s'appuie sur ce que l'on sait d'une qaṣîda : le nombre de vers, leurs durées voisines puisqu'ils ont le même mètre, l'attaque de la voix après une respiration, l'air qui revient, les mots qu'une reprise redit. Le meilleur découpage de tout l'enregistrement est cherché d'un seul coup, pour qu'une erreur ne décale pas la suite. Des repères posés au doigt servent de points d'appui, et sont recalés sur l'attaque de la voix.

Un début est dit juste à 0,15 seconde près. Mesures sur 240 récitations **de synthèse** de dix vers, dont on connaît les vrais débuts (`python3 server/android/qasaid/essai.py 24` les refait en trois minutes) :

| Débuts de vers justes | Sans aide | Début du premier vers donné | Trois vers au doigt |
|---|---|---|---|
| Une respiration entre les vers, solo ou groupe | 100 % | 100 % | 100 % |
| Groupe qui reprend chaque vers | 100 % | 100 % | 100 % |
| Solo sans pause | 100 % | 100 % | 99 % |
| Groupe sans pause | 100 % | 100 % | 96 % |
| Groupe sans pause, avec écho | 96 % | 96 % | 97 % |
| Après une introduction, solo ou groupe | 95 à 98 % | 100 % | 100 % |
| Groupe, un refrain tous les trois vers | 27 % | 31 % | 100 % |
| Groupe, chaque vers empiète sur le suivant | 15 % | 20 % | 89 % |

- Si quelque chose précède le premier vers, il faut dire où il commence.
- Avec un refrain ou des vers qui se chevauchent, trois vers au doigt sont la première étape, pas un recours.
- L'outil sait en général qu'il s'est trompé : 45 des 47 récitations mal calées sans aide sont annoncées incertaines. Il doute aussi à tort de 19 des 193 bien calées. Avec trois vers au doigt, 8 récitations sur 240 restent mal calées, dont une sans aucun passage signalé.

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
| `preparer.py`, `reperes.py`, `webm.py`, `controler.cjs` | La préparation des voix : l'outil, les repères proposés, le fichier coupé aux vers, le contrôle d'un dépôt |
| `essai.py` | Des récitations de synthèse dont on connaît les vrais débuts, et la mesure de justesse |
| `exemple.py`, `exemple/` | Le jeu d'essai : textes sans rapport avec la religion, sons de synthèse, tout y est marqué « exemple ». Il n'est pas dans l'application |

**Pourquoi une rubrique à part.** « Khassaïdes & Œuvres » est le carnet de chacun : ses textes, ses enregistrements, sur son appareil. Les Qaṣâ'id sont publiées, avec leurs sources et leurs accords, et leurs sons viennent d'un site. Les mêmes données servent aux deux : le découpage en vers, les repères, le calage et l'envoi d'une œuvre sont ceux des Œuvres, qui restent l'atelier où une qaṣîda se prépare.

## Vérifications

- `qasaid.test.cjs`, `cache.test.cjs`, `vues.test.cjs` : règles, refus, cache coupé, repris, annulé ou plein, textes hostiles.
- `moteur.test.cjs` : cinq cents enchaînements de gestes tirés au hasard, avec un réseau capricieux. La voix suit toujours, et ne reste jamais bloquée (`ENCHAINEMENTS=20000` pour un long essai). Puis les pannes : un vers abîmé ou absent, un décodeur qui tombe. Tout ce qui est bon s'entend, une seule reprise, et un message. Enfin ce que Safari fait autrement : le flux « géré » de l'iPhone, un flux qui ne s'ouvre pas, un décodeur qui refuse ou se tait.
- `web/check_web.py` : sur l'édition iPhone, un vers touché s'entend, et l'écran verrouillé le montre et le commande (`docs/IPHONE.md`).
- `check_qasaid.py` : le parcours complet dans la page livrée, à 360, 393, 800 et 1 280 px, avec un site joué : écoute, voix, panne, reprise, effacement, partage, affichage agrandi, trois thèmes.
- `QasaidReglesTest.java` et `QasaidServiceTest.java` : l'avis d'écoute, ses boutons, l'appel, les écouteurs débranchés, deux fenêtres ouvertes, sur Android 15.
- `preparer_test.py` : l'outil de bout en bout sur des sons de synthèse, d'une fiche à un dépôt contrôlé, avec chaque refus, un second dépôt, une voix retirée. Il faut ffmpeg, Node et numpy.

## Limites

- Sur iPhone, l'onglet a été essayé dans le moteur de Safari sur Linux (flux continu, lecture simple, vérification d'appareil), pas encore sur un vrai appareil. Le flux continu y demande un iOS récent ; avant, c'est la lecture simple qui sert.
- La durée de vie de la récitation écran éteint dépend aussi des économies d'énergie de l'appareil : « Vérifier cet appareil » l'essaie.
- La recherche porte sur les titres, les maîtres, les voies et les voix ; elle ne lit que les vers des qaṣâ'id déjà ouvertes sur l'appareil.
- Une traduction ou une phonétique ne paraît que si elle a été fournie avec sa source. Rien n'est complété.
- **Droits.** Seules sont publiées les voix dont la diffusion est permise. Pour en retirer une : « Retirer une voix », plus haut.
