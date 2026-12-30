# Direct : suivre une récitation ligne à ligne

Tu récites, ou tu fais jouer une récitation : l'application retrouve le passage, sur l'appareil, et l'affiche. Depuis la version 0.9, le verset ne s'affiche plus d'un bloc : il se lit **en lignes**, et l'écran entier est rendu au texte.

Dans l'application : onglet **Direct**, puis le bouton **Démarrer**. Pour lire de loin, choisis d'abord **Prière**, sous le bouton : l'écoute s'ouvrira en plein écran.

## Ce que montre l'écran

- **Une ligne par souffle.** Chaque verset est coupé aux signes de pause du mushaf (ۖ ۗ ۘ ۚ, et le second des trois points ۛ quand ils vont par deux). Rien n'est inventé : la coupe est déjà dans le texte. Un verset sans signe de pause reste d'une seule ligne.
- **La ligne en cours ressort.** C'est celle du dernier mot que le suivi a retrouvé dans le verset annoncé. Ce qui est passé s'efface, ce qui vient attend en plus pâle.
- **La suite est sous les yeux.** Après le verset en cours, les versets suivants de la sourate s'affichent, grisés et marqués « à venir · non reconnu » : assez pour avoir six ou sept lignes devant soi. Si un verset est manqué, la lecture se rattrape au suivant.
- **La traduction** suit chaque verset, entière. Elle n'est pas découpée ligne par ligne : voir « Limites ».

## Mode Prière

Le même texte, en très grand : la ligne en cours en haut de l'écran, un trait d'or à gauche, la suite dessous en plus petit. La page glisse d'une ligne à l'autre ; elle ne saute pas.

- En haut à gauche, le nom de la sourate et le verset. En haut à droite, deux ronds discrets : les réglages, et **arrêter**. Rien d'autre ne couvre le texte.
- La taille est la même pour tout un verset. Elle ne diminue que si une ligne très longue l'exige.
- Micro arrêté, le bouton pour reprendre revient en haut ; la croix quitte le mode Prière.
- Si tu touches l'écran pour lire plus loin, la page attend quelques secondes avant de se replacer sur la ligne en cours.

## Les réglages

Les options de lecture ne sont plus sur l'écran. Elles sont dans **Réglages du Direct** (le rond en haut à droite), sous « Lecture » :

- **Mode Prière** et **Grand écran** (pour une télé ou un projecteur), chacun avec son interrupteur ;
- **Langues affichées** : arabe et français, français seul, arabe seul ;
- **Taille du texte** : A− et A+.

## Ce qui est reconnu, et ce qui ne l'est pas

Le Direct garde trois choses bien séparées.

1. **Le verset annoncé** : le moteur l'a retrouvé dans ce qu'il a entendu. Lui seul entre dans la session.
2. **La ligne en cours** : une position de suivi à l'intérieur de ce verset. Elle n'avance que sur un mot retrouvé net, jamais au temps écoulé, et elle n'annonce rien.
3. **La suite** : affichée pour pouvoir lire, toujours marquée « non reconnu ». Le verset suivant ne s'allume qu'une fois annoncé par le moteur, à son deuxième mot retrouvé.

Le garde-fou qui décide des annonces n'a pas changé : il dit seulement, en plus, où il en est dans le verset.

## Limites

- **La traduction n'est pas alignée sur les lignes.** L'application n'a pas de traduction découpée aux signes de pause, et elle ne devine pas à quelle ligne appartient une phrase : la traduction reste celle du verset entier. Dans les sourates aux versets courts, chaque ligne a donc sa traduction ; dans un long verset, elle vient après ses lignes.
- **Certaines lignes restent longues** : 169 lignes sur 10 521 comptent 22 mots ou plus, là où le mushaf ne marque aucune pause.
- **Écoute continue** (l'autre moteur) : il ne donne pas de position dans le verset. Le verset s'affiche en lignes, toutes allumées.
- La reconnaissance reste **expérimentale** : c'est une correspondance proposée, pas une vérification de la récitation.

## Vérifié, et à confirmer sur l'appareil

À chaque compilation :

- la découpe sur les 6 236 versets (le texte, remis bout à bout, est inchangé), la position donnée par le garde-fou et ses annonces, sans écran ;
- l'écran dans un navigateur, à quatre tailles : les lignes, la ligne en cours qui avance, la suite non reconnue, les réglages, l'arrêt et la sortie du mode Prière.

Restent à confirmer sur un vrai téléphone : la lisibilité à distance, la fluidité du glissement, et le rythme de la ligne en cours pendant une vraie récitation.
