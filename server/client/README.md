# TURÂTH · Tawfeex

L'espace d'échange de TURÂTH : poser une question et y répondre, partager, vendre et acheter, s'écrire. Le même code sert dans l'application Android, sur iPhone et sur la page de suppression de compte.

## Les fichiers

| Fichier | Ce qu'il fait |
|---|---|
| `tawfeex.mjs` | Le fil, le Marché, les pages qui s'empilent, le retour, les feuilles |
| `tawfeex-ecrans.mjs` | Le Marché, une annonce, les réservations, l'activité, la recherche, le profil, l'équipe |
| `tawfeex-ecrire.mjs` | Répondre, publier, corriger, et l'envoi qui continue pendant qu'on lit |
| `tawfeex-messages.mjs` | Les conversations privées : la liste, l'écriture, la recherche, la reprise après une coupure |
| `tawfeex-regles.mjs` | Les règles sans écran : prix, dates, adresses, textes, codes de partage |
| `tawfeex-art.mjs` | Les sceaux, les fonds et les icônes, dessinés par le code |
| `tawfeex-fichiers.mjs` | Réduire une photo, enregistrer une voix, préparer une vidéo |
| `community-ui.mjs` | Autour : connexion, arrivée, wirds synchronisés, compte et données, administration |
| `community-api.mjs` | Tous les appels au serveur, et eux seuls |
| `wird-file.mjs` | Le format d'un wird, vérifié avant tout envoi |
| `tawfeex.css`, `community.css` | Le dessin, de jour et de nuit |
| `exemples/` | Les images, les sons et le film des comptes d'exemple, faits pour TURÂTH |

`community-config.mjs`, écrit au moment d'emballer, porte l'adresse du serveur et sa clé publique. Jamais de clé privée ici.

## Assembler

`python3 assembler.py <dossier neuf>` réunit les quatorze fichiers. Trois programmes s'en servent : `../android/integrate_community.py` pour l'application, `../android/web/edition.py` pour l'iPhone, `../android/prepare_account_page.py` pour la page de compte. Les deux premiers y ajoutent le dossier `exemples/`. Ouverte telle quelle, `index.html` demande l'adresse d'un serveur d'essai.

Le client vise Chrome 109 et iOS 15.4 au moins. La page interdit tout script et tout style écrits dans le document, et ne parle qu'à un seul serveur.

## Le serveur

Les règles sont dans la base, jamais dans le client : voir [`../sql/community-tawfeex.sql`](../sql/community-tawfeex.sql) et [le guide de Tawfeex](../../docs/CERCLE-OUVERT.md). Les anciennes fonctions restent en place : une version plus ancienne de l'application continue de marcher. Les comptes d'exemple et leurs textes viennent de [`../sql/community-tawfeex-exemples.sql`](../sql/community-tawfeex-exemples.sql).

## Essais

- `node --test *.test.mjs` : les règles et les appels, sans navigateur.
- `TAWFEEX_PG=postgres://… bash ../sql/essai-tawfeex.sh` : les droits et les limites, sur une base PostgreSQL locale et vide.
- `TAWFEEX_PG=postgres://… python3 essai/parcours.py <captures>` : tout Tawfeex dans un navigateur, sur les vraies fonctions de la base. Il faut Playwright, Pillow et ffmpeg.
- `TAWFEEX_PG=postgres://… python3 essai/safari.py <captures>` : l'essentiel, dans le moteur de Safari.
- `TAWFEEX_PG=postgres://… python3 essai/serveur.py` garde ce serveur ouvert, pour regarder à la main.
- `community-preview.yml`, lancé à la main, joue l'inscription, les messages, les ventes et les fichiers sur une pile Supabase jetable.

Aucun de ces essais ne touche la base en ligne. Les publications d'essai sont inventées.
