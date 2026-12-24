# Patrimoine Soufi

La rubrique raconte des vies de maîtres, les relie sur une carte et montre qui a transmis à qui. Tout fonctionne hors connexion.

## Ce qu'elle contient

- **12 maîtres** : Cheikh Ahmadou Bamba, El Hadj Malick Sy, Cheikh Ibrahim Niass, Seydina Limamou Laye, Mame Diarra Bousso, Cheikh Saad Bouh, Sidi al-Mukhtâr al-Kuntî, Cheikh Ahmad at-Tijânî, l'imam al-Ghazâlî, Cheikh Abdelkader al-Jilânî, al-Junayd et Râbiʿa al-ʿAdawiyya.
- Pour chacun : sa vie en quelques lignes, **54 étapes** à lire une à une, ses œuvres, ses lieux et les sources des notices.
- **Un atlas** de 32 lieux : voyages de chaque vie et chemins des voies, du Maghreb et de l'Orient jusqu'au Sénégal.
- **Six lignées** et une frise des époques.

« Lire dans mes livres » ouvre l'œuvre si elle est déjà dans la rubrique Livres. Sinon, l'écran d'ajout s'ouvre avec le titre et l'auteur déjà remplis. L'application ne fournit pas le texte des œuvres.

Les maîtres gardés et les étapes lues font partie du fichier « Sauvegarder / Restaurer mes favoris et notes ».

## Règles suivies

- Aucun portrait : les illustrations montrent des lieux et des objets. Ce sont des évocations, pas des relevés d'architecture.
- Une date incertaine porte « v. ». Ce que rapporte la tradition est présenté comme tel.
- Une chaîne montre les maillons les plus connus, et l'écran dit quand il en manque.
- Aucun texte n'est attribué à un maître sans source.

## Limites

- Les notices n'ont pas été relues par un spécialiste ni par les familles religieuses. Une erreur se signale par une issue ou par le Cercle.
- Certaines positions sur la carte sont approchées, et l'écran le dit. Le tracé des frontières n'est pas une prise de position.

## Pour ajouter un maître

Tout se trouve dans `server/android/patrimoine/maitres.json`. `coeur.js` refuse un lieu inconnu, une chaîne coupée, une étape sans texte ou une notice sans source :

```bash
cd server/android/patrimoine && node --test patrimoine.test.cjs
```
