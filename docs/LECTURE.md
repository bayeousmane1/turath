# Lecture du Coran : la page des versets

C'est la page où l'on lit une sourate. Elle ne montre que ce qui sert à lire : le nom de la sourate, les versets, un petit lecteur. Tous les réglages se sont retirés dans trois feuilles, à un appui.

![La page des versets : lecture, écoute, page de texte, ambiance Nuit](images/lecture.jpg)

## Ce que montre la page

- **L'en-tête.** Une flèche pour revenir à toutes les sourates. Au milieu, le nom de la sourate et ton repère dans le mushaf, « Juz 1 · Hizb 1 · Page 1 », qui avance avec ta lecture. À droite, « Aa » pour l'affichage et un casque pour l'écoute.
- **Le bandeau de la sourate.** Son nom en arabe, puis « Mecquoise · 7 versets ». Plus loin dans la sourate, il devient plus mince et dit où tu es : « Versets 21 à 40 sur 286 ».
- **Les versets.** Chaque verset porte sa référence dans une étoile, et trois gestes : écouter, garder, envoyer en image. Vient le texte arabe, puis le sens en français.
- **Le verset courant.** Touche un verset pour le choisir : il se pose sur une carte, et deux boutons apparaissent, « Explication » et « Note ». Une note se garde pendant qu'on l'écrit, même si l'on ferme la feuille.
- **La suite.** En bas, un bouton dit où il mène : « Versets 21 à 40 », ou le nom de la sourate voisine.
- **Le lecteur.** Il reste en bas de l'écran : écouter ou mettre en pause, le récitant et le verset, l'avancement, la vitesse, et une flèche vers les réglages de l'écoute.

En faisant défiler, tu avances dans ta lecture : le repère suit, et « Reprendre » te ramènera à cet endroit.

Au clavier, entrer dans un verset le choisit : « Explication » et « Note » se présentent à la suite. Si ton appareil demande moins d'animations, la page ne glisse plus : elle se place d'un coup.

## Les trois feuilles

| Tu touches | La feuille | Ce qu'elle règle |
|---|---|---|
| **Aa** | Affichage | L'ambiance (Auto, Ivoire, Émeraude, Lapis, Nuit), la taille du texte arabe, la disposition, et ce que l'on montre : texte arabe, traduction du sens, translittération. |
| **Le nom de la sourate** | Fiche de la sourate | Numéro, nombre de versets, classification, ordre de révélation. « Aller au verset », la sourate d'avant et celle d'après, toutes les sourates. |
| **Le casque** | Écoute | Le récitant, la vitesse, la répétition de chaque verset, s'arrêter ou enchaîner à la fin du verset, suivre le verset à l'écran, l'écoute immersive et « Écoute & Trajet ». |

Ces réglages sont propres au Coran et restent sur ton appareil.

Une feuille ouverte se referme par sa croix, d'un toucher à côté ou par Retour : tu restes sur la sourate, au même verset. Le Retour suivant revient à toutes les sourates.

## Trois dispositions

- **Versets.** Vingt versets à la fois, l'un sous l'autre, avec leur sens.
- **Page.** La page du mushaf en texte continu. Touche un verset : sa fiche s'ouvre au-dessus du lecteur, avec son sens et ses gestes, sans quitter la page, et le verset se range juste au-dessus d'elle pour rester lisible. Un verset trop long pour y tenir est pris à son début : sa fin se lit en faisant défiler. Touche-le encore, ou la croix, pour refermer la fiche. Pendant l'écoute, le verset lu s'éclaire dans le texte, et reste au-dessus de la fiche si elle est ouverte.
- **Un verset.** Un seul verset à l'écran, pour s'y arrêter.

## Écouter

- Au premier appui sur « Écouter », l'application te demande le récitant, puis lit le verset que tu avais touché.
- À la fin du verset, la lecture continue d'elle-même avec le suivant. Pour qu'elle s'arrête après chaque verset, choisis « S'arrêter » dans la feuille « Écoute » : ce choix est gardé.
- Le bouton du verset en cours met en pause, puis reprend. Le lecteur du bas fait de même.
- La pastille « 1× » fait défiler les vitesses.
- Les voix en ligne viennent de Quran Foundation, d'EveryAyah, ou du site des voix de TURÂTH, à la demande ([Les récitants](RECITANTS.md)) : il faut Internet, et ton adresse IP est visible de ce service. TURÂTH ne garde aucun son reçu. Tu peux aussi ajouter tes propres récitations.

## Ce que la page respecte

- **Le texte du Coran passe tel quel.** Il n'est ni redessiné, ni retouché, ni coupé. Il est écrit avec la police embarquée dans l'application, et chaque verset porte son numéro dans le signe de fin de verset.
- **La traduction est celle de Muhammad Hamidullah**, en aperçu non commercial. Les sources et licences sont rappelées en bas de page.
- **Rien n'est compté.** Ni série, ni score.
- **Sans Internet**, tout se lit. Seules les voix en ligne en ont besoin.

## Vérifications

- Règles sans écran : 14 essais (`server/android/lecture/lecture.test.cjs`).
- Dans un navigateur, à quatre tailles d'écran (`server/android/lecture/check_lecture.py`) : l'en-tête, le bandeau, les trois feuilles, « Aller au verset », le choix d'un verset au doigt et au clavier, l'écoute avec un récitant joué par l'essai, la page de texte et sa fiche (un verset court touché là où elle s'ouvre, un verset déjà lisible qui ne bouge pas, un verset plus long que l'écran, le verset lu pendant l'écoute), les trois thèmes et l'ambiance Nuit, le texte agrandi. Le texte affiché est comparé, lettre pour lettre, à celui que l'application embarque.
- Non vérifié sur un téléphone réel : le son des récitants en ligne.
