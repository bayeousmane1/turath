# Khatm Kamil

Partager la lecture du Coran entier entre les personnes d'une assemblée. L'organisateur ouvre **Direct › Khatm Kamil** et montre un QR code. Les participants le visent avec l'appareil photo : ni application, ni compte.

## Le parcours

| Qui | Ce qu'il fait |
|---|---|
| **Organisateur** | Choisit un titre, la riwaya (Hafs ou Warsh), le découpage et l'objectif, puis « Créer et afficher le QR ». Le QR s'affiche en plein écran, s'imprime en affiche A4 ou en petits billets, se projette, s'envoie par WhatsApp. |
| **Participant** | Vise le QR, choisit une part libre ou touche « Me donner une part libre ». Le texte s'ouvre aussitôt. « J'ai terminé ma lecture » valide la part. |
| **Assemblée** | Suit l'avancement sur l'écran de l'organisateur ou en mode Écran TV, mis à jour en direct. |

## Les découpages

| Découpage | Parts | Durée moyenne d'une part |
|---|---|---|
| Manzil | 7 | 1 h 25 |
| Juz | 30 | 20 min |
| Hizb | 60 | 10 min |
| Sourate | 114 | de moins d'une minute à 48 min |
| Demi-hizb | 120 | 5 min |
| Quart de hizb | 240 | 2 min 30 |
| Page | 604 | 1 min |
| Huitième (thumn), Warsh seulement | 480 | 1 min 20 |
| Versets | de 2 à 1 000, au choix | parts de longueur égale, coupées entre deux versets |

Les durées sont calculées d'après le nombre de lettres de chaque part, pour une lecture du Coran entier en une dizaine d'heures. L'objectif est d'un Kamil, de plusieurs, ou sans fin : un nouveau tour s'ouvre dès que toutes les parts du précédent sont prises.

## Ce que la page garantit

1. **Une part, un seul lecteur.** Chaque prise verrouille le Kamil dans la base. Deux appuis au même instant reçoivent deux parts différentes. Un appui renvoyé par un réseau hésitant redonne la même part.
2. **Aucun trou, aucun chevauchement.** Les bornes couvrent les 6 236 versets de Hafs et les 6 214 de Warsh. C'est contrôlé à chaque compilation, et après chaque prise, relais ou nouveau découpage dans les essais.
3. **Hors connexion une fois la part ouverte.** Le texte reste sur le téléphone. Une fin de lecture validée sans réseau part toute seule au retour de la connexion.
4. **Relais.** Celui qui doit s'arrêter indique son dernier verset : la suite redevient libre. L'organisateur peut aussi libérer une part sans nouvelles, valider une lecture faite sur un livret, ou redécouper plus finement ce qui reste.
5. **Légèreté.** La page pèse 25 Ko transmis (65 Ko une fois ouverte), sans aucune adresse extérieure à part la base du Cercle. Le texte d'une part et la police s'ajoutent à l'ouverture de la part.

## Avec ou sans Internet

- **En ligne.** Les participants utilisent leur propre connexion. La page est servie par GitHub Pages et les parts sont tenues par la base Supabase.
- **Sans Internet.** L'appareil de l'organisateur sert lui-même la page sur son Wi-Fi ou son point d'accès. Un premier QR fait rejoindre le Wi-Fi, le second ouvre la page. Un point d'accès de téléphone accepte souvent une dizaine d'appareils : pour une grande assemblée, brancher un petit routeur. L'application doit rester ouverte.

## Installation

1. **Base.** Exécuter `server/sql/community-kamil.sql` une fois, puis `server/sql/check-kamil.sql` : le résultat attendu est `PASS community-kamil`, et l'essai s'annule tout seul. Retour arrière : `server/sql/community-kamil-revert.sql`.
2. **Page.** GitHub › Settings › Pages › *Deploy from a branch* › `atelier-0.9` › `/docs`. L'adresse devient `https://bayeousmane1.github.io/turath/k/`. Si elle change un jour, modifier `BASE` dans `server/android/kamil/build_page.py`, puis relancer ce script.

## Vie privée

Aucun compte. Le prénom est facultatif et visible du seul organisateur. La base ne garde qu'une empreinte du secret de l'organisateur et des appareils. Les prénoms sont effacés à la clôture, et tout le Kamil après 30 jours sans activité. Sans Internet, rien ne quitte l'appareil de l'organisateur.

## Vérifications

- `kamil.test.cjs` : bornes, empreinte des deux textes, QR comparés à une bibliothèque indépendante, règles des prises, 6 000 gestes au hasard.
- `check_sql.sh` : installation, règles, mêmes réponses que le moteur hors connexion, 60 appuis au même instant sans doublon, puis retrait complet, sur une base PostgreSQL d'essai.
- `check_page.py` et `check_serveur.py` : page des participants, écran TV, lecture hors réseau, serveur Wi-Fi réel interrogé par 40 téléphones à la fois.
- `check_kamil.py` : tous les gestes de l'organisateur dans la page livrée, à 360, 393, 800 et 1280 px, avec les trois thèmes et le texte agrandi.
- Page publiée et serveur réel, le 24 décembre 2026, téléphones simulés :
  - 120 prises au même instant : 120 parts différentes, réponse la plus lente 1,7 s ; 300 prises : 300 parts différentes, 4,8 s au pire ;
  - une part terminée s'allume sur l'écran TV en 2 s environ ;
  - ouverture sans rien en mémoire : 25 Ko, parts visibles en 1,3 s avec un réseau bridé à 400 kbit/s ;
  - une part ouverte se relit sans aucun réseau, et sa validation part dès le retour du réseau.

**Non vérifié ici :** un vrai point d'accès avec de vrais téléphones, l'impression et la projection sur une télévision.

## Limites

- Quand une part est validée, l'application croit le lecteur sur parole. Elle ne juge pas la récitation et ne prescrit aucune formule de clôture.
- Le texte de Warsh vient du Complexe du Roi Fahd. Ses conditions de réutilisation sont à vérifier avant toute vente. Sources : `server/android/kamil/SOURCES.md`.
