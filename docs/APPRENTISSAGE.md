# Apprentissage

L'espace où l'on apprend un passage du Coran, où on le récite de mémoire, et où l'on y revient avant de l'oublier. Il remplace les anciens écrans « Révision ». On y entre par l'accueil, par l'onglet Coran ou par le menu.

## Le parcours

1. **Choisir un passage** : quelques sourates courtes d'un appui, « là où je lis », ou n'importe quelle sourate, du verset au verset. Hafs ou Warsh.
2. **Cinq niveaux**, sur le même verset :
   - *Écouter* : un récitant lit le verset, autant de fois que réglé, avec un silence pour le redire ;
   - *Lire* : le texte sous les yeux, les mots s'éclairent quand ils sont entendus ;
   - *À trous* : un mot sur trois est caché, et ce ne sont pas les mêmes à chaque essai ;
   - *À l'aveugle* : tout est caché, la voix révèle les mots un à un ;
   - *Enchaîner* : tout le passage, d'un seul trait, en plein écran.
3. **Réciter au micro**. L'application suit la voix mot à mot. Si elle n'entend plus rien, elle souffle d'abord la première lettre, puis le mot. Un verset bien dit passe au suivant sans toucher l'écran.
4. **Le bilan**, sans jamais le mot « faute » : les endroits à vérifier, avec ce qui a été entendu à la place, les arrêts, les reprises, les mots soufflés. « C'était juste » annule un signalement. Le bilan peut être envoyé à son maître.
5. **Les révisions** : chaque verset récité de mémoire revient au bon jour, tôt s'il a accroché, tard s'il est passé sans aide. « Révision éclair » prend trois minutes, les passages hésitants d'abord. « Interroge-moi » donne les premiers mots d'un verset connu, au hasard. « J'ai déjà appris une partie du Coran » étale les vérifications sur plusieurs jours.

Deux autres modes : **« Je te suis »** (on récite n'importe où dans le Coran, l'application retrouve le passage) et l'avertissement **« Tu sembles réciter… »** quand la voix est partie dans un autre verset, ce qui arrive avec les versets qui se ressemblent. Ces versets proches sont d'ailleurs montrés côte à côte, avec ce qui change souligné.

Sans micro (ou hors de l'application Android), tout marche au toucher : on récite, on touche pour révéler, et l'on dit soi-même « Je le savais », « Avec une hésitation » ou « À revoir ».

## Ce que le micro vérifie, et ce qu'il ne vérifie pas

- Il vérifie **les mots**, leur ordre, les arrêts et les reprises.
- Il ne juge **ni le tajwîd ni les voyelles**, et il peut se tromper : c'est pourquoi rien n'est compté sans que l'on puisse le corriger. Il ne remplace pas un maître.
- Mesuré sur cinquante récitations réelles (3 254 mots) : 99,3 % des mots sont suivis, avec un retard médian inférieur à une demi-seconde ; environ 0,2 % de signalements à tort. Quand un autre passage est récité, 99 % de ce qui est entendu est écarté au lieu d'être validé. La méthode et les chiffres : `lab/ecoute-mesure.py`.
- Les khassaïdes en arabe s'apprennent de la même façon, ligne par ligne, à partir de « Mes livres ». Pour elles, le micro est à l'essai : il a été formé sur la récitation du Coran.

## Vie privée et réseau

- Le son est traité **sur l'appareil**. Il n'est ni gardé ni envoyé.
- Ce que l'on a appris reste sur l'appareil et dans la sauvegarde (Paramètres → Sauvegarder), nulle part ailleurs.
- Seule l'écoute des récitants demande Internet : un fichier par verset, lu depuis `verses.quran.foundation`, `everyayah.com`, ou le site des voix de TURÂTH ([Les récitants](RECITANTS.md)). Rien d'autre n'est demandé à ces adresses.

## Aucune pression

Pas de points, pas de classement, pas de série à ne pas briser. La petite lampe compte seulement les jours d'étude des trente derniers jours ; un jour manqué n'efface rien. L'objectif du jour est facultatif et désactivé au départ.

## Pour qui reprend le code

| Fichier | Rôle |
|---|---|
| `apprendre/oreille.js` | Suit une récitation mot à mot à partir de ce que le micro a reconnu |
| `apprendre/seance.js` | Une récitation, du premier mot au bilan : quand souffler, quel verset est fini |
| `apprendre/reperage.js` | Retrouve un passage dans tout le Coran, et les versets qui se ressemblent |
| `apprendre/memoire.js` | Le calendrier des révisions et ce qui est gardé |
| `apprendre/textes.js`, `warsh.py`, `coupes.json` | Les textes Hafs et Warsh, dans la même numérotation |
| `apprendre/SuiviWindow.java` | Coupe le son du micro aux respirations (Android) |
| `apprendre/ui.js`, `apprendre.css` | Les écrans |
| `apprendre/apprendre.test.cjs`, `essais/seances.json` | Les essais, sur de vraies récitations passées dans le moteur |
| `apprendre/check_apprendre.py` | Le parcours complet dans un navigateur, micro simulé |
