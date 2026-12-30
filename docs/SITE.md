# Le site de TURÂTH

L'adresse à donner : **<https://bayeousmane1.github.io/turath/>**

L'accueil dit ce qu'est TURÂTH, puis mène chacun au bon geste :

| Appareil | Ce que propose l'accueil |
|---|---|
| **iPhone, iPad** | « Installer sur mon iPhone » : l'application s'ouvre dans Safari et montre les trois gestes. Sans App Store, sans compte. |
| **WhatsApp, Instagram, Facebook sur iPhone** | Ce navigateur intégré ne sait pas installer : l'accueil le dit et copie l'adresse à ouvrir dans Safari. |
| **Android** | La même application, dans Chrome, qui s'installe d'un appui. |
| **Ordinateur** | Un QR Code pour passer au téléphone, ou l'application dans le navigateur. |

## Ce que contient le site

| Adresse | Contenu | D'où elle vient |
|---|---|---|
| `/turath/` | L'accueil | `server/site/accueil/` |
| `/turath/confidentialite/`, `/turath/mentions/` | Les pages de texte | `server/site/textes/` |
| `/turath/mentions/NOTICES.txt` | Les licences entières des éléments de tiers | `server/android/droits/NOTICES.txt` |
| `/turath/compte/` | « Supprimer mon compte » : les étapes, ce qui est supprimé, le délai | `server/site/textes/compte.html` |
| `/turath/compte/demande/` | La demande en ligne, sans installer l'application : Tawfeex, ouvert sur « Compte et données » | `server/client/`, réglé par `server/site/construire.py` |
| `/turath/app/` | L'édition pour iPhone, iPad et navigateur | `server/android/web/edition.py` |
| `/turath/app/tawfeex/` | Tawfeex, dans la même édition | `server/client/`, assemblé par `server/client/assembler.py` |
| `/turath/t/` | Le relais des liens partagés depuis Tawfeex : `t/?` suivi de 22 signes ouvre la publication | `server/site/partage/` |
| `/turath/k/`, `/turath/d/`, `/turath/s/` | Les pages des invités : Kamil, Dollu, Séance | `server/android/{kamil,dollu,seance}/` |
| `/turath/wirds/catalogue.json` | La copie du catalogue des wirds, que l'application prend ici plutôt qu'au serveur : [comment elle se refait](WIRDS-FORMAT.md#la-copie-du-catalogue-sur-le-site) | `server/android/wird/catalogue.py` |
| toute autre adresse | « Cette page n'existe pas », avec les bons liens | `server/site/textes/introuvable.html` |

L'accueil suit une journée à Dakar. Ses heures sont recalculées dans la page à chaque visite ; sans JavaScript, celles du 26 décembre 2026 restent affichées, avec leur date. Les écrans d'application montrés sont des images de ce jour-là. Le contrôle compare les heures de la page à celles de l'application.

Chaque page porte ses styles et son code, réduits, avec leurs empreintes dans sa politique de sécurité. Elle n'appelle aucun autre site, sauf l'application et les pages des invités : elles appellent le serveur de TURÂTH et, pour l'application, les services nommés dans la page Confidentialité.

## Ce qui est en ligne

GitHub sert le dossier `docs/` de la branche `atelier-0.9`. Depuis le 30 décembre 2026, tout ce que décrit ce guide y est, à la version 0.9.0 : le site, l'édition web et les pages des invités. La branche `main` porte le même contenu.

La version d'avant reste dans la branche `version-28-decembre`. Pour y revenir, sans rien recompiler : GitHub › **Settings** › **Pages** › *Branch* › `version-28-decembre` › `/docs` › **Save**.

Pour corriger une page du site pendant qu'une autre version de l'application se prépare ailleurs, seuls ces chemins passent dans `atelier-0.9` : `docs/index.html`, `docs/confidentialite/`, `docs/mentions/`, `docs/compte/` et `docs/img/`.

Ces pages demandent aux moteurs de recherche de ne pas les référencer. Le site public préparé par `construire.py --publication` ne le demande plus.

## Construire et contrôler

```sh
python3 server/site/construire.py docs                  # pose l'accueil et les pages de texte dans docs/
python3 server/site/check_site.py docs                  # les ouvre comme un visiteur : téléphone, WhatsApp, Android, ordinateur, sans JavaScript
```

`server/site/site.json` contient les réglages du site : l'adresse publique, et l'endroit où écrire (celui d'aujourd'hui, et celui du dépôt public séparé). Après une correction dans `server/site/`, `construire.py --verifie docs` dit si les pages posées dans `docs/` sont à refaire ; la compilation le demande aussi.

## Ce que GitHub accepte de servir

GitHub Pages a une limite souple de 100 Go par mois et par site. Au-delà, GitHub peut écrire pour demander d'alléger le site, ou cesser de le servir. Ce qui compte :

| Usage | Données transmises | Avec 100 Go, pour cet usage seul |
|---|---|---|
| Installer l'édition iPhone | 7 Mo | environ 14 000 installations |
| Recevoir le catalogue des wirds | 0,11 Mo | environ 900 000 réceptions |
| Télécharger les trente livrets du mushaf | 64 Mo | environ 1 500 fois |

L'application Android vient du Play Store et n'y compte pas. Les livrets du mushaf et les voix des qaṣâ'id ont chacun leur site, avec la même limite pour chacun. Les mises à jour de l'édition iPhone comptent aussi : seuls les fichiers changés repartent.

## Le site public, séparé du projet

Le site public est un dépôt à part. Il ne reçoit que les pages finies : ni le code du projet, ni ses guides, ni son historique.

```sh
python3 server/site/construire.py --publication <dossier>    # prépare le site entier
python3 server/site/check_site.py <dossier>                  # le contrôle tel qu'il sera servi
```

`<dossier>` est neuf, ou bien la copie locale du dépôt public : son contenu est alors remplacé, puis il reste à l'enregistrer et à l'envoyer. Tout autre dossier déjà rempli est refusé. Seuls les dossiers nommés dans `construire.py` entrent dans le site.
