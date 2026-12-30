# Journal des modifications
## 0.1.0 — 2026-12-03
- Première fondation HTML/PWA locale (aucun service Cloud).
- 2 textes fictifs, recherche avec normalisation arabe et latin, favoris et lecteur réglable.
- Atelier local : import TXT multiple, conservation exacte des octets, édition, archivage, révisions et restauration.
- IndexedDB et repli localStorage, export/restauration JSON schéma 1, limites explicites.
- Thèmes parchemin, émeraude et lapis ; navigation responsive, CSP, cache PWA, icônes originales.
- Build sans npm, tests Node et scénario Chromium CI, documentation permanente et analyse du prototype.
- Prototype original conservé hors build et hors dépôt public recommandé.
- Limites : tests navigateur bloqués localement ; installation et CI réelles à valider. Pas d'APK/audio/wird/Cloud dans cette version.

## 0.2.0 — Atelier multimédia local, préversion
- Refonte accueil et navigation, sept espaces fonctionnels, répertoire initial des figures (noms seulement).
- Bibliothèque V0.1 et schéma 1 conservés, sans migration destructive.
- Audio importé associé à une révision, provenance/droits, lecture, vitesse, répétition, minuterie, reprise de position et export de l'original.
- Studio : horloge HTMLAudioElement, repères vers/mots, décalage, import/export LRC enrichi, VTT, SRT, JSON, estimation, forme d'onde, projection, attente et fin personnalisables.
- Sessions privées avec compteur et étapes personnelles, reprise, haptique et concentration.
- Archives PDF/images locales, aperçu image, ouverture PDF navigateur, original conservé.
- 25 tests Node passés en environnement de développement. Recette Chromium distante à effectuer.

## V0.3.0 — Patrimoine et transmission (3 décembre 2026)
- Base V0.2.1 : correctif Playwright CSP conservé, build #6 déclaré réussi par la capture utilisateur.
- Nouveau catalogue de 9 références documentaires, fiches de personnalités éditables, liens d'œuvres et chronologie.
- Lecture continue bilingue, annotations et signets liés à une révision, filtres avancés.
- DOCX local, extraction ZIP contrôlée par CRC et bornes ; original conservé dans la bibliothèque.
- Dossiers éditoriaux par révision, groupe d'éditions, source, droits, vérificateur et justification ; contrôle déclaré sans publication.
- Régie de projection adaptée du prototype privé, corpus préchargé non vérifié retiré, import/export de programmes, fonctionnement hors réseau, import DOCX sans CDN, daf facultatif.
- Export/import binaire médias (SHA-256), JSON éditorial, protection contre écrasement, inclusion explicite des notes/sessions privées.
- Cache PWA versionné V0.3, précache de projection.html ; script de test navigateur enrichi.
- Correction du README obsolète. Limites : tests Chromium V0.3 non exécutés jusqu'au bout localement, pas de CMS Cloud ni d'APK, pas de corpus religieux authentifié.

## V0.3.1 — 3 décembre 2026
- Correction ciblée du sélecteur Playwright de la biographie : `section.card > p.note-text`, assertion exacte plutôt que sélection ambiguë.
- Catalogue d’œuvres, acquisition sourcée et concordance locale.
- Recherche, citation stable et navigation par numéro de passage.
- EPUB textuel non chiffré, lecteur d’images, paquet privé sans écrasement.
- Refrains structurés facultatifs, édition de demi-vers avec sauts échappés, cache 0.3.1.
- 51 tests Node réussis localement ; Chromium complet à confirmer.

## 0.9.0 — 20 décembre 2026
Application Android de test : `org.turath.app.atelier090` (installée à côté des versions précédentes). Artefact GitHub : `TURATH-Android-0.9.0-preview`.

### Une application recentrée sur l'essentiel
- Les « Ateliers du patrimoine » (24 outils techniques), l'atelier des fonds, la régie de projection, le studio et la vidéo verticale sont retirés, avec tout leur code. Le menu compte quatre parties : Coran, Pratique, Livres, TURÂTH.
- Nouvel accueil, recherche générale, menu et icônes. Les anciennes adresses mènent toujours à une page utile.
- **Livres et khassaïdes** : un lecteur simple pour ses propres textes (PDF, Word, EPUB, texte, texte collé, photos), avec signets, notes, recherche et récitation jointe. Les textes ajoutés avant sont repris. Guide : `docs/LIVRES.md`.
- **Favoris et notes** au même endroit, et **un seul fichier** pour sauvegarder ou restaurer, depuis les Paramètres.
- Coran : un seul geste pour garder un verset, « Envoyer le verset », thème accordé à celui de l'application, page « Retrouver un verset » plus claire.
- Cercle : le panneau « Fonds éditoriaux » de l'administration, jamais utilisé, est retiré.

### Apprentissage
- Nouvel espace « Apprentissage », à la place des écrans « Révision » : choisir un passage, l'écouter, le lire, puis le réciter de mémoire, à trous ou à l'aveugle. Hafs et Warsh.
- Récitation au micro, sur l'appareil : les mots se révèlent au fil de la voix, un verset bien dit passe au suivant, et l'application souffle la première lettre puis le mot quand on bloque.
- Bilan calme après chaque récitation : endroits à vérifier, mot entendu à la place, arrêts, reprises ; « C'était juste » corrige un signalement ; envoi du bilan à son maître. Le micro vérifie les mots, pas le tajwîd ni les voyelles.
- « Je te suis » retrouve le passage récité n'importe où dans le Coran ; l'application prévient quand la voix est partie dans un autre verset, et montre côte à côte les versets qui se ressemblent.
- Révisions au bon jour, révision éclair de trois minutes, « Interroge-moi », carte de la mémoire par juz, « J'ai déjà appris une partie du Coran ». Aucun point ni classement ; objectif du jour facultatif.
- Dix récitants à écouter (sept en Hafs, trois en Warsh). L'écoute en Warsh ajoute une adresse autorisée, pour le son seulement : `everyayah.com/data/warsh/`.
- Sur Android, le son du micro est découpé aux respirations pour cet espace ; le Direct garde son découpage.
- Les anciennes révisions et leur calendrier sont repris. Guide et mesures : `docs/APPRENTISSAGE.md`.

### Khassaïdes et œuvres
- Nouvel espace dans Livres : une œuvre se lit vers par vers, avec phonétique, français et wolof au choix. Texte collé, pris dans tes fichiers ou reçu d’un proche ; la source est obligatoire.
- Une ou plusieurs voix par œuvre (50 Mo par enregistrement). Le vers récité s’éclaire et reste au centre ; toucher un vers y amène le son. Répétition d’un passage 3 fois, 5 fois ou sans fin, vitesse, petit lecteur qui suit à l’accueil et dans Livres (sauf Qaṣâ’id, Studio et Dollu).
- Atelier de calage : on marque le début de chaque vers en écoutant, puis on corrige au dixième de seconde. Sur un WAV simple, les silences proposent un repère.
- Envoi d’une œuvre en un fichier, avec ou sans ses voix ; les notes restent privées. Dans l’application Android, le texte et les repères s’enregistrent enfin où l’on veut (le bouton n’y faisait rien). La sauvegarde garde textes, repères et notes, pas les enregistrements.
- « Apprendre ce texte » envoie l’œuvre dans l’Apprentissage. Depuis le Patrimoine Soufi, une œuvre s’ouvre si son texte est là ; sinon sa fiche s’affiche, sans texte inventé.
- « Vérifier à l’oreille » : chaque début de vers se fait entendre, l’un après l’autre ; on répond « Juste » ou on le déplace d’un dixième de seconde. La place est retenue. Une voix à vérifier devient « vérifiée » au dernier « Juste », et le redemande si un repère bouge ensuite.
- Une œuvre reçue que l’on a déjà la complète : ses voix et ses repères s’ajoutent, sans effacer ceux qui étaient là.
- « Ajouter » tient en un bouton, « Choisir mes fichiers » : textes, Word, LibreOffice, EPUB, pages web, sous-titres, enregistrements et œuvres reçues se choisissent ensemble, une œuvre ou tout un dossier. Chaque fichier est reconnu et rangé avec son œuvre ; une carte par œuvre dit ce qui lui manque ; le cheikh, la source et le genre s’écrivent une fois « Pour toutes » ; « Tout enregistrer » garde celles qui sont complètes. Un fichier illisible est nommé et n’arrête pas les autres.
- Depuis WhatsApp ou tes fichiers, « Partager » puis « TURÂTH · Ajouter une œuvre » ouvre cette page avec les textes et les enregistrements choisis, quarante à la fois.
- La durée d’un enregistrement se lit dans son fichier, sans attendre le lecteur de l’appareil : deux heures de récitation s’ajoutent aussi vite que deux minutes. En navigation privée, où rien ne se garde, l’application le dit.
- « La fiche TURÂTH » : un même modèle pour tous les documents, à copier ou à partager, avec sa consigne pour la personne qui les prépare. L’application la lit, et écrit celle d’une œuvre déjà là (« Envoyer cette œuvre » › « Sa fiche (texte) »).
- Jusqu’à seize voix par œuvre dès l’ajout, chacune avec son nom, Kurel ou Rajass et sa source. Une voix dont l’enregistrement manque, ou pèse trop lourd, garde ses temps jusqu’à ce qu’on le lui donne.
- Sans fiche, le texte se reconnaît tout seul : les numéros, les titres, la phonétique et les traductions, sous chaque vers ou à la suite. Les deux moitiés se trouvent à l’étoile, à un blanc, à la phonétique ou au mètre : sept mètres classiques essayés, écrits d’une pièce, coupés juste. Ce dont l’application doute est à relire, vers par vers ; elle ne corrige ni n’ajoute rien.
- Déplacer la coupe d’un vers se fait en touchant un mot. Une œuvre enregistrée se corrige encore, un vers ou tout le texte : les repères des voix, les notes et les vers gardés suivent.
- Un enregistrement joint avec ses sous-titres est calé aussitôt, à vérifier à l’oreille.
- Une œuvre renvoyée par quelqu’un rejoint la tienne même si tu as corrigé ton texte entre-temps : le tien reste.
- Rien de ce qui attend ne se perd : une liste commencée et des corrections pas encore enregistrées reviennent, même si l’application s’est fermée ; une feuille refermée trop tôt garde ce que tu y avais écrit. Une sauvegarde restaurée nomme les œuvres que tu avais corrigées depuis, et rend aussi les notes et les voix en attente.
- Aucune œuvre n’est fournie avec l’application, et rien n’est publié en ligne. Guide : `docs/OEUVRES.md`.

### Qaṣâ’id des Cheikhs
- Nouvel onglet dans l’espace Livres : des qaṣâ’id publiées, à suivre vers par vers. Le vers récité s’éclaire, sa moitié en cours passe à l’or, et toucher un vers fait partir sa récitation tout de suite, en ne demandant que ce vers.
- De une à cinq voix par qaṣîda, Kurel (récitée par un groupe) ou Rajass (récitée par une seule personne). Passer de l’une à l’autre reprend au même vers. Les reprises d’un groupe sont reconnues, et peuvent être sautées. Une voix peut ne dire qu’une partie du texte : elle l’annonce, et la page le dit quand on touche un vers qu’elle ne récite pas, ou quand on passe à elle sur un tel vers.
- Écoute suivie sans coupure, chaque vers une, trois ou cinq fois, passage répété, vitesse de 0,75× à 1,25× sans changer la hauteur, minuterie de sommeil, écoute écran éteint avec ses boutons. Écran éteint, trois minutes se préparent d’avance : un réseau qui se perd un moment ne coupe pas la voix.
- Hors connexion : ce qui a été écouté reste sur l’appareil, et une voix entière se télécharge d’un appui, avec son poids. Pause, reprise au dernier octet, annulation, place occupée et effacement voix par voix. Si le réseau manque en pleine écoute, une voix gardée se propose au même vers.
- Accueil par cheikh, avec des médaillons sans portrait, filtres Kurel et Rajass, recherche qui ignore accents et signes, reprise au vers où l’on était, partage d’un vers en image.
- Plein écran : le vers en cours, seul et en grand, ses mots allumés l’un après l’autre (une estimation, entre deux repères de la voix), sur un fond qui respire avec elle. « Le Fil », en tête de l’onglet, mène d’un court passage à un autre et d’un maître à l’autre ; « Suivre en entier » ouvre la qaṣîda au vers que l’on entend. On glisse d’un vers à l’autre, et vers la fin de chaque passage, « Ensuite » dit lequel suit. La voix ne s’arrête ni en y entrant, ni en en sortant.
- L’accueil de l’application rend la qaṣîda commencée, au vers même où l’on en est : « Reprendre » l’ouvre en grand et la voix part. Rien n’est commencé : la carte ouvre « Le Fil ». Les Qaṣâ’id ont aussi leur raccourci, en haut de l’accueil ; le Patrimoine reste dans « Livres » et dans le « Portrait du jour ».
- Une qaṣîda parue depuis la dernière visite porte l’étiquette « Nouvelle », jusqu’à ce qu’on l’ouvre ou pendant trois semaines : un filtre les réunit en tête de la liste, et la carte de l’accueil y mène. L’appareil le sait en comparant la liste reçue à celle qu’il avait ; rien n’est envoyé.
- Prêt pour des centaines de qaṣâ’id : la liste se dessine par tranches de quarante lignes, un filtre « Favoris » rejoint « Téléchargées », et la flèche du haut ramène à la ligne que l’on avait quittée. La liste n’est plus lue au lancement de l’application, ni rangée dans la mémoire que se partagent les rubriques.
- Recueils : les parties d’une œuvre longue, ou les poèmes d’un même livre, tiennent en une ligne (« 12 parties sur 30 ») et ont leur page. Le lecteur dit la place (« Partie 3 / 30 »), mène à la partie précédente et à la suivante, et les enchaîne avec la même voix, écran éteint aussi.
- La liste publiée peut s’enrichir sans casser les applications déjà installées : ce qu’une application ne sait pas lire est laissé de côté, et elle invite à se mettre à jour.
- « Vérifier cet appareil » essaie la lecture, la vitesse et l’écran éteint avec des sons de synthèse, et dit ce qui marche. L’essai « écran éteint » ne compte plus un son ralenti pour un arrêt, et demande ce que l’on a entendu.
- Chaque voix porte son nom, sa source et l’accord de diffusion, visibles sous le texte. Aucun son ni texte n’est fourni avec l’application : ils viennent d’un site public séparé, et chaque morceau est contrôlé avant d’être gardé. Seules adresses ajoutées : ce site et ses suites possibles, `-2` à `-99`.
- Outil de préparation : il propose les débuts de vers et les reprises d’un enregistrement, dit quand il doute, et ne publie qu’une voix vérifiée à l’oreille dans l’application. Il sait aussi retirer une voix, en ajouter une après coup, caler un enregistrement qui s’arrête avant la fin du texte, et ranger une qaṣîda dans un recueil, à son rang. Il part aussi de sous-titres déjà calés, même mal : il en tire le texte sans rien corriger, refait chaque début sur la voix, reconnaît les vers redits à leurs paroles, et dit combien de débuts ces paroles confirment, combien suivent un silence, et quelles parties sont à écouter en entier. Guide, format et mesures : `docs/QASAID.md`.
- Récitations de plus d’une heure : les temps s’écrivent avec l’heure (1:02:03).
- Les six onglets de l’espace Livres passent sur deux rangées quand l’écran est trop étroit pour une seule.
- Sur iPhone aussi, avec le vers en cours et ses commandes sur l’écran verrouillé, et une lecture simple de secours pour les Safari qui n’enchaînent pas les vers. « Vérifier cet appareil » a réussi sur un iPhone 14.

### L’atelier
- L’espace de qui publie pour tous, au bas des œuvres : choisir ses fichiers, écouter, publier. Une machine de GitHub cale chaque vers sur la voix, rend le résultat à l’application, et met en ligne ce que l’oreille a accepté. Sans ordinateur et sans frais. Guide : `docs/ATELIER.md`.
- Une seule carte dit quoi faire maintenant. L’oreille n’entend que les débuts dont l’outil doute, et quelques témoins ; un témoin faux en fait écouter dix autres, un deuxième tout le reste.
- Ce qui manque pour publier (d’où vient l’enregistrement, qui a donné son accord) se demande une fois, pour toutes les voix. Une correction se publie en un geste, sans changer d’adresse ; une qaṣîda se retire en deux.
- Un envoi coupé reprend au dernier morceau. Un enregistrement de plus de 50 Mo part entier, jusqu’à 500 Mo, et la voix qui revient est légère. Ce qui est commencé sur un appareil se continue sur un autre.
- Il faut une clé GitHub, limitée au seul dépôt des voix. Elle reste chiffrée sur l’appareil ; ni la sauvegarde ni une œuvre envoyée ne l’emportent. Sans clé, rien ne change dans l’application. Seule adresse ajoutée : ce dépôt, par l’interface publique de GitHub.

### Studio de répétition
- Nouvel onglet « Studio » dans l'espace Livres, pour répéter une qaṣîda avec son Kourel : les pages (PDF ou photos) et l'audio de référence sur le même écran.
- Passages nommés, liés à une page : en toucher un place l'audio et tourne la page. Proposition des passages d'après les silences.
- Boucle A↔B avec poignées, vitesse de 0,65x à 1,25x sans changer la hauteur de la voix, mode « à toi » qui laisse un silence pour redire le passage.
- Couper sans rien effacer : rognage, coupes au milieu, silences proposés, annuler et rétablir, export d'un audio nettoyé. L'enregistrement d'origine n'est jamais modifié.
- Essai au micro sur le passage en cours, comparé à la référence, recoupé au besoin, envoyé sur WhatsApp avec sa légende.
- Vocaux du Djeuwrign épinglés sur un passage et une page, avec un mot et un état (À retravailler, En cours, Maîtrisé). Depuis WhatsApp, « Partager » vers « TURÂTH · Studio ».
- Une répétition entière s'envoie au Kourel en un fichier ; la sauvegarde garde le travail, pas les sons ni les pages.
- Le choix de fichiers d'Android propose maintenant ensemble un PDF et des photos quand un écran accepte les deux.
- Les pages se suivent en défilement continu, sans flèches : le badge suit la page lue, l'endroit est retrouvé à la réouverture, et seules les pages à l'écran sont dessinées. Toucher une ligne y pose le repère doré ; hors boucle, la page et le repère suivent la voix d'un passage lié au suivant.
- L'onde s'agrandit (boutons « + » et « − », deux doigts, jusqu'à huit secondes à l'écran) avec une règle du temps, les dixièmes de seconde et un aperçu de tout l'enregistrement. Un bouton cadre le passage A–B, ou la coupe choisie dans le montage.
- « A ici » et « B ici » posent A et B là où en est la lecture, même pendant qu'elle joue.
- Micro de « Se tester » : second essai avec les réglages simples si l'appareil refuse les premiers, et un message qui dit ce qui bloque.
- Les cinq onglets de l'espace Livres tiennent sur un petit écran, quelle que soit la police de l'appareil.

### Mes Dollu et Distribution Qaṣâ'id
- Nouvel onglet « Dollu » dans l'espace Livres. Un Dollu réunit des textes (PDF, photos, textes de tes livres) numérotés à la suite, avec reprise à la page laissée.
- Planning par jours et heures, rappels sur Android (canal « Rappels Dollu »), suivi de la semaine. Rien n'est compté en série ni classé.
- Partage par lien ou QR : les invités lisent sans application. « Laisser suivre mes pages » fait tourner leur page avec la tienne ; chacun peut feuilleter seul puis revenir.
- Distribution Qaṣâ'id : chacun prend le nombre de récitations qu'il peut faire ; une récitation n'est jamais donnée deux fois, même prise au même instant. Noms vus du seul organisateur, bilan à envoyer.
- Les pages partagées s'effacent à l'arrêt du partage, ou après 14 jours sans activité (`server/sql/community-dollu.sql`, `docs/DOLLU.md`).
- Studio de répétition : « Se tester » répondait « Le micro n'est pas disponible » alors que le micro était autorisé. L'autorisation Android qui manquait est déclarée.

### Écoute & Trajet
- Nouvel espace « Écoute & Trajet » (menu Plus, carte de l'accueil, bouton dans le lecteur du Coran) : pour la voiture, les transports ou la nuit (`docs/ECOUTE.md`).
- Une liste à suivre faite de sourates, de juz (une piste par sourate traversée), de tout le Coran dans l'ordre, et des sons gardés sur l'appareil : voix de « Khassaïdes et œuvres », récitations jointes à un livre. La lecture passe seule d'une piste à la suivante.
- Les sourates s'enchaînent verset par verset, avec la basmala en tête. Huit récitants en lecture de Hafs, trois en lecture de Warsh ; aucune adresse nouvelle n'est jointe.
- Écran éteint : sur Android, un avis porte la piste et ses commandes (précédente, pause, suivante, fermer), le casque et la voiture commandent par fil ou Bluetooth, un casque débranché ou un appel met en pause. Sur iPhone, l'écran verrouillé montre la piste et la commande.
- Grand écran : fond noir, titre en grand, trois très gros boutons, l'heure. L'écran y reste allumé, s'assombrit au repos, et se dispose en largeur quand le téléphone est couché.
- Minuterie de sommeil : 15, 30, 45 ou 60 minutes, ou la fin de la piste. Le son baisse pendant la dernière minute, et la reprise se fait là où il a commencé à baisser, même après plusieurs courtes sourates.
- Répétition de la liste ou de la piste, saut d'un verset ou de 15 secondes, listes gardées sous un nom (douze au plus), reprise au même verset après fermeture.
- Réseau : une coupure courte fait attendre, puis la lecture reprend seule ; sans réseau depuis trois minutes, elle se met en pause. Un verset introuvable avec une voix est passé et nommé à l'écran.
- Ailleurs dans l'application, un petit lecteur reste en bas de l'écran. La lecture se tait sur les écrans qui écoutent au micro et cède la place aux autres lecteurs de l'application.
- Mode familial : « Écouter » fait partie des actions proposées. Les listes sont dans le fichier unique de sauvegarde.

### Lecture du Coran
- La page des versets est refaite (`docs/LECTURE.md`). L'ancienne rangée de boutons au-dessus du texte a disparu : il reste un en-tête de trois gestes (retour, « Aa », casque), le bandeau de la sourate, les versets et un petit lecteur en bas de l'écran.
- En-tête : le nom de la sourate et le repère « Juz · Hizb · Page », qui suit la lecture au fil du défilement. Bandeau : le nom en arabe, « Mecquoise · 7 versets », puis « Versets 21 à 40 sur 286 » plus loin dans la sourate.
- Versets : la référence dans une étoile, trois gestes (écouter, garder, envoyer en image), l'arabe puis le sens. Toucher un verset le choisit, sans refaire la page : il se pose sur une carte, avec « Explication » et « Note ».
- Trois feuilles reçoivent les réglages. « Aa » : ambiance (Auto, Ivoire, Émeraude, Lapis, Nuit), taille, disposition, ce que l'on montre. Le nom de la sourate : sa fiche, « Aller au verset », les sourates voisines. Le casque : récitant, vitesse, répétition, enchaînement, écoute immersive, Écoute & Trajet.
- Lecteur réduit : écouter ou pause, récitant et verset, avancement, vitesse d'un appui. Sans récitant choisi, le premier appui le demande, puis lit le verset voulu. Le bouton du verset en cours met en pause et reprend.
- Disposition « Page » : la page du mushaf en texte continu. Toucher un verset ouvre sa fiche (le sens et les gestes) au-dessus du lecteur, sans quitter la page ; pendant l'écoute, le verset lu s'éclaire dans le texte sans que la page soit refaite.
- Fiche ouverte, le verset reste lisible : il se range juste au-dessus d'elle, au toucher comme pendant l'écoute ; trop long pour y tenir, il est pris à son début. Ce placement est décidé par l'application, pour être le même sur les navigateurs plus anciens.
- Le bas de page dit où il mène : la suite de la sourate, ou la sourate voisine à son premier verset. Un long verset s'ouvre à son début.
- Le texte du Coran passe tel quel : il n'est ni redessiné, ni retouché, ni coupé. Le signe de fin de verset gagne en contraste sur fond clair.
- Écran étroit ou texte agrandi : le repère de l'en-tête et le lecteur gardent leur place.
- Au clavier, entrer dans un verset le choisit : « Explication » et « Note » deviennent atteignables. Le défilement accompagné s'efface quand l'appareil demande moins d'animations.
- Mode familial : sous le lecteur, la bande du bouton « Accueil » reste unie. Feuilles du Coran : le bouton qui referme garde sa taille au doigt, quelle que soit la police de l'appareil.

### Carnet de douas
- Nouvel espace « Carnet de douas » (menu Plus, ligne de l'accueil) : tes intentions, écrites avec tes mots, pour qui tu les fais, et le moment où y revenir (`docs/DOUAS.md`).
- TURÂTH n'y écrit aucune doua et n'y compte rien : ni série, ni score. Un verset du Coran peut être joint ; il est toujours montré en entier, avec sa référence. La note d'un verset, dans le lecteur du Coran, propose d'en faire une intention.
- Moments : Fajr, Vendredi, Nuit, et jusqu'à douze moments à soi (jours et heure choisis par toi). Le carnet s'ouvre sur l'onglet du moment.
- Une date qui compte (examen, voyage) fait passer l'intention en tête ce jour-là. « Me recueillir » montre les intentions une à une, en plein écran, écran allumé.
- « Elle a été exaucée » : c'est le lecteur qui le dit, avec un mot de gratitude s'il veut. Ranger, reprendre, changer l'ordre, confier à un proche par le partage du téléphone.
- Privé : rien n'est envoyé ; le carnet n'est ni dans la recherche, ni dans le Cercle, ni dans le mode familial. Un code peut le fermer : il est alors chiffré sur l'appareil (AES-GCM 256, clé tirée du code par PBKDF2-SHA-256), se referme seul, et un code oublié ne se retrouve pas.
- Sur Android : rappel discret à l'heure d'un moment ou d'une date (« TURÂTH — C'est le moment que tu as choisi. »), sans jamais montrer une intention, reposé après un redémarrage ; l'écran du carnet est protégé des captures et de l'aperçu des applications récentes. Sur iPhone : le rappel passe par l'agenda.
- Le carnet part dans le fichier unique de sauvegarde, chiffré s'il a un code.

### Calendrier spirituel
- Nouvel espace « Calendrier spirituel » (menu Plus, date de l'hégire et ligne de l'accueil) : la date de l'hégire du jour, la semaine et le mois lunaires, et les temps forts de l'année pour le Sénégal et la diaspora (`docs/CALENDRIER.md`).
- Quinze temps forts, en cinq traditions à choisir librement : fêtes islamiques, Mouride, Tidiane, Layène, Qadiriyya. Seules les fêtes islamiques ont leurs rappels au départ. On peut ajouter ses propres dates (le Gamou ou la Ziarra de son dahira), chaque année à une date de l'hégire ou un jour précis.
- Les dates sont calculées pour le ciel du Sénégal (premier croissant visible depuis Dakar), et dites comme telles : « date calculée », ou « à un jour près » avec l'autre jour possible quand le croissant sera difficile à voir. Ce calcul retrouve 25 des 28 débuts de mois annoncés au Sénégal entre 2019 et janvier 2027 ; les trois autres sont à un jour près.
- L'annonce fait foi : « Une autre date est annoncée ? » règle un mois sur l'annonce suivie, de deux jours plus tôt à deux jours plus tard, et tout le mois suit. Le Magal de Porokhane et la Ziarra générale de Tivaouane, sans date fixe, attendent la date annoncée.
- « Je vis hors du Sénégal » : les fêtes islamiques suivent le calendrier d'Arabie saoudite ; les temps forts des confréries restent à la date du Sénégal.
- La fiche d'un temps fort dit sa date, d'où elle vient, ce qu'il commémore, les deux années suivantes, et mène au Dollu, au Khatm Kamil, à la Séance de dahira et aux Qaṣâ'id. Le calendrier ne prescrit aucune pratique.
- Rappels : 7 jours avant, 2 jours avant, le jour même, à l'heure choisie. Sur Android, une notification, reposée après un redémarrage, discrète sur l'écran verrouillé (« TURÂTH — Un temps fort approche. »). Sur iPhone, un fichier pour l'agenda, avec ses alarmes.
- Rien n'est envoyé ; les réglages partent dans le fichier unique de sauvegarde.

### Heures de prière
- Nouvel espace « Heures de prière » (prochaine prière sur l'accueil, menu Plus) : les cinq prières du jour et le lever du soleil, calculées sur l'appareil pour 35 000 villes et villages ou la position, sans connexion (`docs/PRIERES.md`).
- Le haut de l'écran est le ciel de la ville à cet instant : hauteur du Soleil, Lune, couleurs, et la courbe du jour avec ses prières. En dessous : les heures, la nuit (milieu et dernier tiers), le mois, le Ramadan.
- Dix-huit conventions. Celle du pays est prise d'office quand l'État publie ses horaires, minutes ajoutées comprises ; ailleurs, une convention est proposée. Dans la plupart des pays d'Europe, aux États-Unis, au Canada, en Australie et en Nouvelle-Zélande, où les mosquées ne suivent pas toutes la même, l'application montre les heures selon trois calculs courants et demande laquelle est celle de sa mosquée. Au Sénégal, aucun angle officiel n'a été trouvé, et l'écran le dit.
- « Régler sur ma mosquée » : on recopie les heures affichées aujourd'hui, et l'application retrouve l'angle, les minutes ajoutées, ou l'heure où l'on prie ensemble. À partir de la liste publiée d'un 18 février, elle retrouve celle du 18 mars à la minute près.
- La prière en commun est affichée à côté du début du temps, sans les confondre ; le vendredi a la sienne. Une ville « au pays » se suit de loin.
- Ramadan : fin du repas, Fajr et rupture jour par jour ; le premier jour suit le réglage du Calendrier spirituel. Nuits d'été trop claires et jours polaires : heure estimée, marquée « ≈ » (en italique dans les tableaux), trois méthodes au choix. Le retour du Maroc à l'heure GMT (20 septembre 2026) est connu, même d'un téléphone qui n'est pas à jour.
- Sur Android : rappels à l'heure, avant l'heure ou avant la prière en commun, réveil du Fajr au volume des alarmes, son du téléphone ou enregistrement choisi, widget en quatre tailles. Application fermée, sans Internet, après un redémarrage, et même avant le code du téléphone pour le réveil du Fajr. L'écran dit ce qui empêcherait un appel de sonner. Sur iPhone : un fichier pour l'agenda.
- « Partager en image » : le jour, le mois ou le Ramadan, au nom de sa mosquée ou de son dahira ; feuille A4 à imprimer. « Écran de la mosquée » : une horloge en grand pour une télé ou une tablette.
- Aucun enregistrement de l'appel n'est embarqué, aucune prière n'est à cocher, rien n'est envoyé. Les réglages partent dans le fichier unique de sauvegarde.
- Choix de la ville, ici et dans la Qibla : 259 communes et gros villages du Sénégal que les listes courantes n'ont pas (© les contributeurs d'OpenStreetMap), noms français et noms locaux des villes du monde, lieux de même nom distingués par une ville proche.
- Rappels du carnet de douas et du Dollu : livrés par Android avec du retard, jusqu'à une heure, ils s'affichent au lieu d'être perdus ; après « Forcer l'arrêt » dans les réglages d'Android, ils reviennent à la prochaine ouverture. Ni eux, ni ceux du calendrier, ni les avis du Khatm Kamil ne coupent un appel à la prière qui sonne. Un avis touché alors qu'Android avait fermé l'application ouvre bien le bon écran.
- Carnet de douas : quand la ville est choisie, le moment « Fajr » dit à quelle heure il est aujourd'hui. Calendrier spirituel : la fiche du Ramadan mène aux heures du mois.
- Affichage agrandi : le Calendrier spirituel, Mes Dollu, le Studio, l'Apprentissage, le Khatm Kamil, le Patrimoine et le mode familial tiennent à l'écran à la plus grande taille, sans mot ni bouton coupé. La recette le vérifie pour toutes les rubriques.
- Studio de répétition : pendant le décompte, le bouton rouge reste au doigt et annule l'essai. À la souris, un appui un peu long sur « arrêter », ou sur « pause » dans une voix de Tawfeex, n'est plus perdu.
- Édition iPhone : quand une image est prête, le bouton « Partager » se pose devant la feuille ouverte ; les deux images d'un mois partent ensemble. Une feuille refermée à ce moment-là répond de nouveau quand on la rouvre.

### Séance de dahira
- Nouvel espace « Séance de dahira » (menu Plus) : le programme d'une soirée sur une seule fiche, avec le Khatm Kamil, le Dollu et la Distribution Qaṣâ'id qu'elle ouvre (`docs/SEANCE.md`).
- Un seul lien et un seul QR Code pour tout : les invités ouvrent une page web légère, sans application ni compte, en français, en anglais ou en arabe. Le QR Code s'affiche en grand pour l'entrée, écran maintenu allumé.
- En direct : l'organisateur dit quelle étape commence, d'un bouton ou en touchant son numéro ; elle passe en tête chez chacun, avec le bouton de ce qu'elle ouvre.
- Rattacher un Kamil, un Dollu ou une distribution : parmi les tiens, ou par un code ou un lien collé. Le lien de la séance ne change jamais, même après une modification.
- Invitation prête pour WhatsApp, ajout à l'agenda du téléphone (répétition chaque semaine comprise), nombre d'appareils qui ont ouvert la fiche.
- Une séance reçue se garde et se relit sans réseau ; celle du jour s'affiche tout en haut de l'accueil. Un changement fait sans connexion part au retour du réseau.
- Les séances sont dans le fichier unique de sauvegarde : le même lien reste modifiable après un changement de téléphone.

### Cartes à partager
- « Partager en image » : un verset, un passage d'un livre, un vers d'une œuvre ou une étape du Patrimoine devient une image prête pour un statut WhatsApp, une story ou un message (`docs/CARTES.md`).
- Trois formats (Statut, Portrait, Carré) et trois jeux de couleurs (Émeraude, Nuit, Ivoire), avec ou sans la traduction. L'aperçu est la vraie carte ; les choix sont gardés.
- Le texte n'est jamais retouché ni coupé : un verset long passe sur plusieurs cartes numérotées, une marque de pause ne commence jamais une ligne, un vers garde ses lignes. La traduction porte le nom de son auteur.
- « Envoyer » ouvre les applications d'Android ; « Enregistrer » range l'image dans la galerie, dossier TURATH, sans autorisation à demander. Rien ne quitte l'appareil avant ce choix.
- Dans le Coran, le bouton d'envoi d'un verset ouvre désormais cette feuille ; « Envoyer le texte seul » garde l'ancien envoi.

### Patrimoine Soufi
- Nouvelle rubrique dans l'onglet Livres : 12 maîtres du Sénégal, d'Afrique de l'Ouest, du Maghreb et d'Orient, avec leur vie, 54 étapes à lire une à une, leurs œuvres, leurs lieux et les sources.
- Atlas hors connexion : 32 lieux, le voyage de chaque vie, le chemin des voies jusqu'au Sénégal, six lignées et une frise des époques.
- Illustrations originales de lieux, sans aucun portrait. Une date incertaine ou un récit de tradition est signalé.
- « Lire dans mes livres » ouvre l'œuvre si tu l'as déjà, ou prépare son ajout.
- Guide, règles et limites : `docs/PATRIMOINE.md`.

### Mushaf Warsh
- La version imprimée, page par page, pour ceux qui préfèrent le papier : les trente juz, 6 236 versets, lus sans Internet.
- Un appui sur le numéro d'un verset ouvre sa traduction, son explication, une note ou la copie. Trois teintes, livre ouvert sur grand écran, agrandissement, signets, recherche.
- Une part de Khatm Kamil en Warsh se lit aussi sur la page du mushaf, avec sa fin marquée.
- L'invocation de clôture, la notice de l'édition et l'index du livre se lisent après la dernière sourate, et depuis un Kamil terminé. Les rares numéros mal imprimés sont signalés au toucher du verset. Une petite marque laissée par la vitre du scanner, qui ressemblait à une voyelle, a été effacée de 313 pages, une par une.
- L'étagère montre les trente couvertures : toucher un juz télécharge ce juz-là, et un bouton les télécharge tous. Les livrets viennent d'un site public séparé. Une coupure ne fait rien perdre, un nouveau juz apparaît sans nouvelle version de l'application, et chercher un verset ouvre sa page dès l'arrivée du livret.
- Versions de test signées par une clé fixe : la suivante s'installe par-dessus, données gardées.
- Android : le sélecteur de fichiers reconnaît les ZIP et les JSON reçus d'une messagerie, et accepte plusieurs fichiers d'un coup.
- Fabrication des livrets : la page et les versets sont retrouvés d'après les numéros imprimés, sans relevé à la main, même quand un cercle est presque effacé.
- Méthode, format et limites : `docs/MUSHAF.md`. Aucune page n'est fournie avec l'application.

### Khatm Kamil
- Dans le Direct : un Coran entier partagé entre les personnes d'une assemblée. Les participants visent un QR code et donnent leur nom, sans application ni compte.
- Sept découpages (manzil, juz, hizb, sourate, demi-hizb, quart, page), le huitième pour Warsh, et « Versets » pour un nombre de parts au choix, de longueur égale. Hafs et Warsh, un ou plusieurs Kamils, ou en boucle.
- Prise d'une part verrouillée dans la base : deux personnes ne reçoivent jamais la même. Relais, parts sans nouvelles, redécoupage de ce qui reste.
- Suivi des lecteurs : chacun écrit son nom en prenant une part, et l'organisateur voit qui lit quoi, où il en est et qui ne donne plus signe de vie. Il lui fait signe sur sa page, l'appelle ou lui écrit s'il a donné son numéro, ou confie sa part à un autre. Heure limite facultative. Les noms ne sont vus que de l'organisateur et sont effacés à la clôture.
- Prise des parts au choix : libre, organisateur prévenu à chaque prise, ou accord demandé avant de commencer. Il accepte ou refuse, avec un mot s'il veut, dans l'application ou depuis la notification Android, même application fermée.
- Marquer plusieurs parts d'un coup : prises, terminées ou remises à disposition.
- Bilan à envoyer, sobre et factuel : ce qui reste à prendre avec le lien, qui lit, qui a terminé, et le récapitulatif complet à la clôture. En texte ou en image, avec ou sans les noms.
- QR en plein écran, affiche A4, petits billets, partage, mode Écran TV.
- Fonctionne aussi sans Internet : l'appareil de l'organisateur sert la page sur son Wi-Fi.
- Méthode, vérifications et limites : `docs/KAMIL.md`.

### Corrections
- Cercle Android : l'administrateur peut de nouveau joindre un fichier de wird. L'application bloquait la lecture du fichier.
- Pages courtes sur tablette : le vide en haut de l'écran est supprimé.
- Feuilles du carnet de douas, d'Écoute & Trajet, des cartes à partager et des qaṣâ'id : changer d'écran à l'instant où la feuille se referme ne ramène plus à l'écran d'avant. Sur un appareil lent, le pas d'historique rendu par la feuille pouvait arriver après coup et défaire ce changement.
- Android 16 : le geste Retour referme de nouveau une feuille ou revient à l'écran précédent, au lieu de quitter l'application.
- Tablette : brancher ou détacher un clavier ne recharge plus la page. La lecture en cours et ce qu'on écrivait restent.
- Mode familial : l'espace Livres ne montre plus que les onglets que ce mode ouvre.

### Direction de la Qibla
- Nouvel onglet Qibla, entièrement hors connexion, avec quatre vues : Boussole, Ciel, Carte et Vue RA. « Pratique » reste accessible depuis l'accueil et le menu.
- Direction et distance calculées sur l'ellipsoïde terrestre, nord magnétique corrigé avec le modèle mondial WMM 2025, champ mesuré comparé au champ attendu pour repérer un métal ou un aimant proche.
- Calage sans aimant : soleil, lune, ombre d'un stylo ou marche de 30 mètres, puis maintien par le gyroscope.
- Précision réelle affichée en degrés, avec la raison quand elle baisse.
- 35 593 lieux hors connexion, dont 1 345 localités du Sénégal, trouvées aussi par leur nom courant ou par un quartier ; coordonnées saisies à la main possibles.
- Autorisations Android ajoutées : position, caméra et vibration, demandées seulement à l'usage pour les deux premières. Les vibrations du chapelet, muettes jusqu'ici faute d'autorisation, sont aussi activées.
- Méthode, vérifications et limites : `docs/QIBLA.md`.

### Explication des versets
- Nouvel écran « Explication », entièrement hors connexion. Les liens vers des sites externes sont supprimés, et la page ne peut plus contacter que l'application elle-même.
- Résumé croisé, en français, de seize commentaires arabes classiques : l'essentiel, les circonstances, les avis des commentateurs avec leurs divergences, les mots, les versets à relire. Tout le Coran est couvert : 114 sourates, 6 236 versets. Pas encore relu par un savant.
- Les commentaires arabes complets ne sont plus dans l'application, qui retrouve son poids d'avant. Ils servent seulement à contrôler chaque avis à la compilation.
- Le commentaire bref provisoire (Al-Mukhtaṣar), dont les droits restaient à vérifier, est retiré de l'application et du dépôt.
- Sources, limites et format : `docs/TAFSIR.md`.

### Tawfeex
L'espace d'échanges, appelé « Le Cercle » jusqu'ici, est refait (`docs/CERCLE-OUVERT.md`). Mêmes comptes, mêmes publications, mêmes messages.
- **Le fil** : « Pour toi » mêle ce que tu suis, ce qui intéresse les autres et ce qui attend une réponse ; « Récents » donne tout dans l'ordre, « À toi d'aider » les questions sans réponse. Questions, partages et annonces ont chacun leur carte. « Le cahier » rassemble quelques pages du jour, une par écran, et il a une fin.
- **Les réponses** : la meilleure est en tête, choisie par l'auteur ou par les votes « utile ». On répond par un texte, une photo ou une voix, avec sa source, et chaque réponse reçoit des répliques. Répondre et lire se font sur le même écran, sans perdre ce qu'on écrit.
- **Publier** : question, partage ou annonce. Photos réduites sur le téléphone, voix enregistrée avec son onde, vidéo, fonds de couleur pour un texte court. Avant l'envoi d'une question, celles qui lui ressemblent s'affichent. Une publication se modifie. Ce qu'on écrit reste sur le téléphone jusqu'à l'envoi, qui continue pendant qu'on lit et reprend après une coupure, sans publier deux fois. Si la connexion au compte expire, on se reconnecte et la page reprend là où elle était ; quelqu'un d'autre qui se connecte sur le même téléphone ne la voit pas, et rien de ce qui attendait ne part sous son nom.
- **Le Marché** : douze rayons, état, ville, prix, dons, tri, vendeur noté, et un premier message prêt sous chaque annonce. Une réservation se suit en quatre étapes : demande, accord, remise, réception. Le vendeur qui n'a pas répondu reçoit un rappel ; trois jours plus tard au moins, l'exemplaire redevient libre. Un refus dit pourquoi. Rien ne se paie en ligne.
- **Les messages** : la publication dont on parle reste attachée, un message qui n'est pas parti repart au retour du réseau, « Envoyé » et « Lu » s'affichent, chaque conversation garde son brouillon et sa recherche. Sur tablette, la liste et la conversation tiennent côte à côte.
- **Rechercher** des publications, des sujets et des personnes, sans se soucier des accents ni d'une faute de frappe, en français comme en arabe : « khassaide » trouve « Khassaïdes ».
- **Activité** : réponses, votes utiles, abonnements, réservations, demandes, décisions de l'équipe, avec le nombre de nouveautés sur l'onglet.
- **Sans compte**, on voit les mêmes écrans que les membres. Un compte n'est demandé que pour agir, et le geste commencé reprend après la connexion.
- **Partager une publication** donne un lien court, qui s'ouvre dans n'importe quel navigateur, sans compte ni application.
- **Des comptes d'exemple**, pour que personne n'arrive dans un espace vide : trente personnes inventées, cent dix-neuf publications, des réponses, des réservations. On y voit un enseignant présenter son livre, une réflexion avec sa source, des questions sur le soufisme, un calligraphe, un relieur, un dahira. La mention « Exemple » les suit partout, les vrais membres passent toujours devant, et chacun peut les masquer. On les lit, on les aime, on les garde ; on ne réserve rien chez eux. Chaque verset et chaque hadith porte sa référence.
- **Leurs images** sont faites pour TURÂTH et livrées avec l'application : elles s'affichent sans rien prendre sur les données du serveur.
- **Des mots justes au bon moment** : qui se trompe d'entrée lit « Première fois ici ? Touche « Créer un compte » » au lieu d'attendre un code. Une annonce d'exemple le dit sur sa photo, dès le premier écran. Le vendeur lit sur son annonce que son téléphone ne sonne pas et qu'une demande sans réponse s'annule. Bloquer dit ce qui arrive vraiment.
- **Confort** : jour, nuit ou automatique, quatre tailles de texte, « Économiser mes données », sujets et ville préférés, deux colonnes sur tablette. Aucune série, aucun score, aucune relance.
- **Sur iPhone et dans un navigateur**, Tawfeex s'ouvre depuis l'application web, avec les mêmes écrans. La progression des wirds s'y synchronise aussi.
- **Vie privée** : le lieu que l'appareil photo inscrit dans une photo ou une vidéo est retiré avant l'envoi. Une publication retirée emporte ses fichiers ; si un article est réservé, ses photos restent jusqu'à la fin de la vente, puis s'effacent toutes seules.
- **Pour l'équipe** : « À relire », « À valider », « Règles et marge », et « Santé de Tawfeex », qui dit en pour cent ce qui se remplit et quand il faudra payer. Un contenu signalé par quatre membres est masqué en attendant une décision. Les messages privés, les profils et les annonces de savants signalés arrivent dans la même file, et une pastille sur « Moi » dit à l'équipe combien de choses l'attendent. Dans « Comptes d'exemple », l'administration entre d'un toucher chez l'un des trente, publie, réserve ou répond à sa place, puis revient à son compte sans mot de passe ; un bouton remet tout à neuf. « Demander une réponse » marche enfin depuis le compte d'administration.
- **Grand nombre** : Tawfeex suit ce qu'il prend de la formule Supabase et prévient l'administration dans son fil à partir de 60 %. Quand les photos du mois sont presque épuisées, elles attendent qu'on les touche, puis reviennent seules. Le jour où TURÂTH prend la formule Pro, un bouton relève toutes les limites, y compris celles des Kamils, des Dollu, des séances et des wirds. Une annonce de plusieurs photos charge celles qu'on regarde, les autres en glissant.
- **Serveur** : une seule fonction, `server/sql/community-tawfeex.sql`. Les photos, les voix et les vidéos quittent la base pour un espace de fichiers. L'application déjà installée continue de marcher et annonce en une ligne ce qu'elle ne sait pas montrer ; l'annulation ne perd rien et rend l'ancien serveur mot pour mot. Mesuré sur une base d'essai réglée comme la vraie, avec 500 000 publications, 50 000 membres et 280 000 fichiers : ouvrir Tawfeex demande 27 millièmes de seconde au serveur, le Marché et le tri par prix moins de 10, une recherche quelques millièmes, et moins d'une demi-seconde dans le pire des cas.
- Déjà présents, gardés : lecture sans compte (`community-open.sql`), connexion avec Google, Facebook ou l'e-mail, publication immédiate, avis sur les vendeurs (`community-reviews.sql`), « Demander une réponse » (`community-ask.sql`), alertes de recherche gardées sur l'appareil, savants vérifiés, annuaire, blocages.

### Wirds
- Catalogue publié par l'administration : chaque wird est publié depuis Tawfeex (Moi → Console d'administration → Wirds publiés) en joignant un carnet TURÂTH ou un fichier texte (format dans `docs/WIRDS-FORMAT.md`). Les lecteurs le reçoivent en un geste dans l'onglet Wirds et le gardent hors connexion. Les wirds intégrés d'office ne sont plus affichés.
- Nouvel onglet Wirds : une section par voie, filtres par voie, cartes de wirds avec rythmes, versions et nombre de passages.
- Un appui sur un wird ouvre directement la lecture, sans écran préalable. Le texte s'agrandit pour occuper l'écran, un grand chapelet compte, et le passage suivant s'ouvre seul une fois le compte atteint.
- Lecture plein cadre sur un motif géométrique, chapelet lumineux (grain en cours doré, arc de progression, onde à chaque compte), texte qui entre en douceur à chaque passage, couleur propre à chaque voie, carte « Reprendre où tu t'es arrêté », écran de fin avec un sceau qui se dessine et la durée de la séance. Aucun score ni série de jours.
- Conditions, transmission, versions et rythme se trouvent dans « À propos » (bouton ⓘ pendant la lecture). Rythmes matin-soir, journée, calendrier et objectif n'apparaissent que si le suivi est activé dans les réglages.
- Choix au premier lancement : lecture seule (rien n'est gardé), suivi sur l'appareil, ou synchronisation par le compte du Cercle.
- Chapelet (krouss) ou compteur, vibration, remise à zéro confirmée, objectif hebdomadaire facultatif et désactivé par défaut.
- Onglets de versions d'un même wird, onglets d'affichage Les deux / Arabe / Phonétique / Traduction / Feuillet ; traduction facultative dans les carnets (5ᵉ colonne à l'import).
- Onglet « Créer » (l'ancien « Atelier »), redessiné : un nom, puis une carte par passage avec son texte et son nombre de répétitions, réglé par deux boutons. Intitulé, phonétique et traduction restent repliés tant qu'on n'en a pas besoin. Les passages se montent, se descendent, se retirent ; plusieurs lignes copiées d'un tableur deviennent des cartes d'un coup. Le rythme se choisit d'une pastille, l'origine du texte est facultative.
- Le brouillon reste sur l'appareil tant que le wird n'est pas enregistré : quitter l'écran ne fait rien perdre. S'il manque quelque chose, le message dit quoi et le curseur va dans le champ. Un aperçu déplié précède l'enregistrement, et « Dupliquer pour le modifier » rouvre un wird privé dans « Créer ».

### Direct et mode Prière
- Page de garde du Direct refaite : un grand bouton doré « Démarrer », une onde, une seule ligne d'aide et trois accès (Khatm, Prière, TV). Tout le reste a quitté l'écran : les réglages et la confidentialité d'un côté, les sessions gardées de l'autre, derrière deux boutons ronds en haut.
- « Prière » et « TV » se choisissent avant de démarrer : l'écoute s'ouvre directement dans le mode choisi.
- Un micro refusé ou un service vocal qui ne répond pas se lit en clair sous le bouton. Une écoute sans rien de reconnu ramène à la page de garde ; après une vraie écoute, « Revoir la dernière écoute » la rouvre.
- En affichage agrandi, la page de garde tient à l'écran sans défilement et les feuilles de réglages restent entières.
- Pendant l'écoute : pastille « en direct » avec minuteur, bandeau d'écoute en bas (onde selon le niveau du micro, sourate et verset, arrêt), verset reconnu mis en avant, versets suivants grisés et marqués « non reconnus ».
- Mode Prière en plein écran : la taille du texte s'ajuste pour que le verset tienne entier et se lise de loin, téléphone ou tablette posés au sol ; écran maintenu allumé.
- Wirds : « Plein écran » pour le zikr, texte au maximum et grand compteur ou chapelet.
- Wirds sur Android : option « Compter avec les touches de volume » (désactivée par défaut) ; sinon les touches règlent le son comme d'habitude.

### Accessibilité
- Mode familial (menu Plus → Mode familial) : l'accueil ne montre plus qu'une à trois actions choisies, en grand ; le carnet privé, les documents, l'atelier, le Cercle et les préférences sont fermés. Pour quitter, une addition est demandée.

- Affichage (menu Plus → Affichage) : toute l'interface en grand (115 %, 130 % ou 150 %), contraste renforcé, texte plus épais. Le mode Prière et le plein écran des wirds gardent leur taille calculée.

### iPhone et iPad
- TURÂTH s'ouvre sur iPhone dans Safari et s'installe sur l'écran d'accueil : <https://bayeousmane1.github.io/turath/app/>. Même interface que sur Android, plein écran, lecture sans Internet. Guide : `docs/IPHONE.md`.
- L'édition est dérivée de la page de l'application Android, sans la modifier. Ce que l'application confie au téléphone est fait par le navigateur : appels au serveur (Khatm Kamil, Dollu, Séance, catalogue des wirds), feuille de partage, copie, impression, fichier d'agenda, écran qui reste allumé.
- Hors connexion : chaque fichier est gardé avec son empreinte et refusé si elle ne correspond pas. Une nouvelle version se télécharge à côté et prend la place à l'ouverture suivante, jamais au milieu d'une saisie ou d'un enregistrement. Un contenu qui a changé, comme l'explication d'une sourate, garde son ancien exemplaire jusqu'à l'arrivée du nouveau : il s'ouvre toujours sans réseau.
- Installer sans App Store : « Montre-moi » ouvre les trois gestes en grand, dessinés, lisibles sur le plus petit iPhone. Depuis un autre navigateur, le guide commence par Safari et copie l'adresse. Sur Android et sur ordinateur, quand le navigateur sait installer, un seul appui suffit ; un refus est retenu. Dans la fenêtre d'une autre application (Instagram, Facebook), la page envoie vers Chrome ou Safari et copie l'adresse.
- Premier téléchargement coupé en route : l'écran le dit, propose « Réessayer », et repart seul au retour du réseau. Une mise à jour qui arrive au moment d'installer ne fait plus oublier la marche à suivre.
- Sur iPhone : pas de saut de zoom à la saisie, enregistrement des fichiers par la feuille de partage dans l'application installée, message clair si le système est trop ancien (iOS 16.4 au moins).
- Wirds : hors de l'application Android, le catalogue publié se reçoit aussi par l'édition web.
- Qibla : sur iPhone, Safari ne donne la boussole qu'après un accord. Un bouton « Activer la boussole », posé sur le cadran, le demande ; un refus est expliqué, et l'accord est retenu tant que l'application reste ouverte.
- La page ne demande plus d'images qui n'existent pas : en lisant d'avance le texte du programme, le navigateur prenait parfois un modèle d'image pour une vraie adresse.
- Restent propres à l'application Android : le Direct intelligent et la récitation au micro (moteur embarqué), les rappels et notifications (le carnet de douas passe par l'agenda sur iPhone), le Kamil sans Internet, la diffusion sur une télé, le Cercle, la synchronisation des wirds.

### Serveur
- Limites d'usage pour ce qui s'ouvre sans compte (Khatm Kamil, Dollu, Séance, Wirds) : une connexion qui insiste ne peut plus empêcher les autres de créer un Kamil, vider en un jour le quota de données du mois, ni remplir la base. Un refus ne prend plus la part de personne, et quand le total est atteint, chaque connexion garde encore de quoi créer et lire un peu.
- Des seuils larges, parce qu'un opérateur mobile donne la même adresse à des milliers d'abonnés : 300 lecteurs derrière une seule adresse suivent une séance, son Kamil et un Dollu de 20 pages sans aucun refus.
- Khatm Kamil : dans une longue soirée, les tours que des parts abandonnées gardent ouverts ne sont plus envoyés à chaque lecteur. Pour 300 lecteurs d'un Kamil par pages pendant deux heures, 0,25 Go au lieu de 0,76.
- « Demander une réponse » : un membre exclu ne peut plus s'en servir.
- Le fichier des wirds publiés se relance comme les autres, sans rien perdre, et leur liste ne relit plus tous les carnets à chaque demande.
- Le catalogue des wirds se prend sur le site de TURÂTH ; le serveur n'envoie plus que la liste et les wirds changés depuis. Une correction publiée arrive toujours au prochain appui. Si le site ou le serveur ne répond pas, l'autre suffit, et rien de ce que le lecteur a déjà ne revient en arrière. Un programme GitHub refait la copie du site quand le catalogue change.
- Les contrôles de ces modules refusent de se lancer sur la base en ligne ; `check-installed.sql`, en lecture seule, dit ce qui reste à installer ou à relancer. Page pour le propriétaire : `docs/SERVEUR.md`.

### Site, droits et protection du travail
- Un site d'accueil à l'adresse du projet : ce qu'est TURÂTH, et comment l'installer sur iPhone sans App Store, geste par geste. L'accueil suit une journée, du Fajr à l'Isha : ses heures sont celles du jour à Dakar, calculées dans la page. Entre Maghrib et Isha, Tawfeex montre une vraie question avec sa réponse retenue et quatre annonces du Marché, telles qu'elles sont dans l'application. Pages « Confidentialité », « Mentions et droits » et « introuvable ». Aucun appel extérieur, aucun traceur. Guide : `docs/SITE.md`.
- `DROITS.md` dit ce qui appartient à TURÂTH, ce qui est permis sans demander, ce qui demande un accord écrit, et ce qui appartient à d'autres. Les licences des éléments de tiers sont réunies dans l'application, sous « Sources et licences ».
- Kamil, Dollu, Séance, Wirds : quand le serveur est très demandé, rien ne se perd. Un relais ou une lecture attend son tour dans la file de l'appareil, et le message dit simplement de réessayer plus tard. Le suivi en arrière-plan d'un Kamil repasse, au lieu de l'oublier.
- L'édition web est publiée réduite, et ses textes libres dans un fichier à part.
- Android : l'APK à essayer est désormais une vraie version de diffusion, non débogable, au code et aux ressources réduits. Même identifiant et même signature : elle s'installe par-dessus la précédente. Le paquet fini est relu à chaque compilation : manifeste, composants, lien entre la page et l'application, bibliothèques natives.
- TURÂTH est gratuit et sans publicité pour tous : le paquet préparé pour le Play Store garde la traduction du sens, comme l'application à essayer. Le contrôle du paquet le vérifie.
- Une branche à part donne « TURÂTH Essai » (`org.turath.app.essai`, artefact `TURATH-Essai-0.9.0`) : la même application sous un autre nom, qui s'installe à côté de celle en place, sans la remplacer ni lire ses données. Le retour de connexion de Google et de Facebook reste à l'application en place : dans l'essai, on se connecte par e-mail. L'APK porte le nom de ce qu'il fait, `TURATH.apk` ou `TURATH-Essai.apk`. L'essai sur un Android simulé le contrôle, avec la mise à jour et le retour à la version précédente.
- Écoute : le moteur passe à sherpa-onnx 2.0.4, sans le composant sous licence GPL de la version précédente. Un flux de mesure compare les deux versions sur les mêmes récitations.
- Le site se contrôle à chaque envoi : ses pages sont comparées à leurs sources, puis ouvertes comme par un visiteur. Un fichier manquant, une page vide ou un accueil illisible sans JavaScript fait échouer le contrôle.
- Compilation : les outils de GitHub sont fixés à une version exacte, et les essais de l'atelier des voix ont leur propre tâche, lancée seulement quand ils sont concernés. Dans un dépôt privé, la recette et les fichiers gardés s'allègent d'eux-mêmes, sans jamais retirer le dernier APK de la branche principale.

### Finitions avant le lancement
- Le 30 décembre 2026, cette version remplace celle du 28 décembre : site, édition web, pages des invités et branche `main`. L'ancienne reste, entière, dans la branche `version-28-decembre`.
- Livres : quitter un livre pendant qu'il s'ouvre n'affiche plus un message technique en anglais. Un message qui ne vient pas de TURÂTH n'est plus montré tel quel : « Cela n'a pas marché. Réessaie. »
- Studio : une feuille fermée par la touche Retour s'en va vraiment, au lieu de rester à l'écran.
- Coran : une note privée n'est plus annoncée « enregistrée » quand l'appareil n'a plus de place. Le message dit ce qui s'est passé : « L'appareil manque de place : ce changement n'a pas pu être gardé. »
- Coran, écran de la voix : une erreur interne à l'ouverture laissait l'état sur « Le micro est éteint ». L'écran dit de nouveau « Tout se passe sur ton appareil, sans Internet. »
- Téléphones jamais mis à jour : l'application restait figée sur « Ouverture… », sans rien dire, quand le moteur web d'Android (« Android System WebView ») était trop ancien. C'est le cas d'un Android 10, 11, 12 ou 13 dont ce composant n'a jamais été mis à jour. Un panneau le dit maintenant dès l'ouverture, nomme le composant, et son bouton « Mettre à jour » ouvre le Play Store à la bonne page. « C'est fait : rouvrir TURÂTH » refait la vérification ; « Continuer quand même » ouvre l'application telle quelle.
- Si l'application ne peut pas démarrer, la page le dit elle-même en français, avec les gestes à faire : mise à jour du composant sur Android, d'iOS sur iPhone, du navigateur ailleurs. Une panne d'une autre nature affiche « TURÂTH n'a pas pu s'ouvrir », un bouton « Réessayer » et la raison en petit, au lieu de « Erreur de démarrage » suivi d'anglais. Après vingt secondes d'attente, une phrase dit quoi faire.
- Accueil, à la première ouverture : une phrase dit ce qu'est TURÂTH (« Bienvenue. Le Coran avec son sens, les heures de prière, les wirds et les outils du dahira. Tout est gratuit, sans publicité. »). Elle ne revient pas aux ouvertures suivantes, et ne se montre pas à qui lisait déjà.
- Accueil : tant que la ville n'est pas choisie, « Heures de prière » se propose tout en haut, à la place qu'elles occupent ensuite, au lieu d'être la dernière carte de la page.
- Accueil : « Séance de dahira » et « Mes Dollu et distribution » ont leur carte, juste sous celle du Khatm Kamil. Elles n'étaient atteignables que par le menu « Plus ».
- Dollu et Distribution Qaṣâ'id : la feuille « Ajouter un texte » propose « Coller ou écrire un texte ». Le texte se range en pages de quatorze lignes, sans passer par une autre rubrique. Un premier recueil ne reste plus vide faute de PDF.
- Séance de dahira : une étape « Khatm Kamil », « Dollu » ou « Distribution » sans rien à rattacher propose de le créer (« Créer le Kamil de cette séance »). Au retour sur la fiche, ce qui vient d'être mis en ligne se rattache tout seul. Un Kamil « Sans Internet » n'est plus proposé : le lien de la séance ne pourrait pas l'ouvrir.
- Séance de dahira : une fiche pas encore partagée dit combien d'étapes n'ouvrent encore rien, avant de créer son lien.
- Le message du bas de l'écran s'écarte d'un appui, pour lire ce qu'il recouvre.
- Icône de l'application : le même dessin, en deux couches. Android lui donne la forme des autres icônes du téléphone (ronde, carrée arrondie), sans cadre blanc autour.
- Cercle : six règles courtes se lisent avant de rejoindre, et se relisent dans « Compte et données ». Rejoindre le Cercle, c'est les accepter.
- Supprimer son compte sans installer l'application : le site a une page « Supprimer mon compte » (les étapes, ce qui est supprimé, le délai de 30 jours) et une demande en ligne. Un compte ouvert avec Google ou Facebook, donc sans mot de passe, passe par un code reçu par e-mail.
- Play Store : la compilation signe elle-même le fichier à envoyer quand la clé d'envoi est enregistrée, et un lancement à la main peut lui donner un numéro de version plus grand. La description courte ne parle plus de prix, comme Google le demande. Dix images de la fiche sont prises dans l'application elle-même (`server/play/captures.py`). Le guide est dans `docs/PLAY-STORE.md`.
- Play Store : les images de la fiche existent aussi au format tablette (1920 × 1080). La clé d'envoi ne reste jamais sur la machine de compilation, même quand une étape échoue.
- Accueil : sur un téléphone, la ligne « Sourate · Verset · Juz » de la carte du Coran se coupe toujours au même endroit, sans laisser un point seul en fin de ligne.
- Recherche : les résultats arrivent juste sous le champ, les filtres tenant sur une ligne qui défile. Un nom de sourate écrit à sa façon (« yasin », « yacine », « alfatiha ») trouve la sourate, et « ayat al kursi » mène au verset 2:255. Après un résultat ouvert, Retour retrouve le mot tapé, ses résultats et la place dans la page.
- Recherche, quand rien n'est trouvé : sous « Tout », la phrase donne des exemples qui marchent (« Ya-Sin, patience, Touba ») ; sous un filtre, elle nomme le filtre et dit comment chercher partout ; sans rien de tapé, elle invite à écrire.
- Coran, liste des sourates : le sens, le lieu et le nombre de versets se lisent en entier sur un petit téléphone (« La vache · Médinoise · 286 v. » au lieu de « La vache · Médinoise · 28… »). Le titre « Mes Dollu » aussi.
- Qibla : elle s'ouvre sur la ville choisie pour les heures de prière, tant qu'elle n'a pas son propre lieu.
- Khatm Kamil, pour une grande assemblée : le formulaire commence par « Combien serez-vous ? » (10, 30, 50, 100) et règle le découpage conseillé. Le titre n'est plus écrit d'avance.
- Khatm Kamil, chez les invités : un serveur très demandé n'est plus annoncé comme une panne de réseau. La page écrit « Beaucoup de monde, ou réseau lent. Votre demande repart toute seule, gardez la page ouverte. », la même demande repart seule sans jamais donner deux parts, et les essais s'espacent tant que le refus dure. Une ouverture qui dure dit pourquoi et propose « Réessayer ». Le nom n'est demandé que lorsqu'une part est libre.
- Khatm Kamil, chez l'organisateur : une coupure de réseau s'annonce sur le tableau, le QR Code et l'écran TV (« Chiffres arrêtés à 21 h 40. Les lecteurs peuvent continuer : tout se remettra à jour au retour du réseau. »).
- Séance de dahira : « Créer le Kamil de cette séance » ouvre un formulaire qui dit pour quelle séance il est créé et porte déjà son nom. Créé en ligne, il ramène à la fiche, où il est déjà rattaché.
- Affichage agrandi (« Grand », « Très grand », « Maximum ») : l'explication d'un verset et les feuilles du lecteur du Coran tiennent dans l'écran, « Fermer » toujours visible, sur Android comme sur iPhone. Les feuilles des autres rubriques (ville de la Qibla, Khatm Kamil, Livres, Mushaf, Dollu, Studio) sont bornées à l'écran.
- Affichage agrandi, lecture d'un wird : l'en-tête reste sur une ligne, le texte arabe garde au moins sa taille normale, le compteur lui laisse la place, les sept boutons du bas tiennent sur un rang.
- Affichage agrandi, Coran : l'en-tête et le lecteur réduit ne grossissent plus au-delà de « Grand » sur un téléphone ; dans la liste des sourates, les petites lignes ne sont plus coupées.
- Affichage agrandi, Apprentissage : le micro ne couvre plus « Indice » ni « J'ai fini » pendant une récitation, y compris sur un petit téléphone à la taille normale.
- Affichage agrandi, Coran en « Page » : la fiche d'un verset garde sa croix sous le doigt. Sur le plus petit téléphone, « Explication » et « Note » restent côte à côte, et les mots de la barre du bas ne se touchent plus.
- Livres : un texte collé attend dans son champ si l'on revient en arrière avant de l'ajouter. Un livre supprimé laisse sa place à l'étagère : Retour mène à l'écran d'avant, même si l'on avait quitté le livre un moment.
- Khatm Kamil : quand toutes les parts sont prises, le QR Code et l'écran TV invitent à suivre la lecture, plus à prendre une part.
- Distribution Qaṣâ'id, chez les invités : le badge « Distribution en direct » devient « Réseau coupé » pendant une coupure.
- Séance de dahira : sans réponse du serveur, la page ne parle plus d'une panne d'Internet (« Réseau coupé ou lent, ou beaucoup de monde en ce moment. La séance s'ouvrira toute seule. »).
- Affichage agrandi, « Maximum » : plus aucun mot coupé au milieu dans les 27 rubriques, jusque sur le plus petit téléphone (accueil du Coran, Apprentissage, Patrimoine, Calendrier, Œuvres, Recherche, feuilles « Ajouter un texte » et « Rattacher »). Quand la place manque, l'image ou la flèche cède la ligne au texte.
- iPhone, affichage agrandi : Safari ne compte pas les tailles comme Android. La page mesure comment compte le navigateur et s'y adapte : les 27 rubriques gardent leurs mots entiers et « Direct » remplit l'écran, comme sur Android, et le grand écran d'« Écoute & Trajet » garde ses trois boutons à leur taille. En taille normale, rien ne change.
- Wirds, préférences : « Façon de compter » garde des mots entiers sur un téléphone étroit, ses deux choix passent dessous.
- Affichage agrandi, Khatm Kamil : dans « Nouveau Kamil », la question « Combien serez-vous ? » garde sa ligne et le compteur passe dessous, au lieu de la recouvrir sur un téléphone.
- « Affichage » : les explications sous chaque réglage sont plus grandes et plus contrastées.
- Lecteur du Coran : Retour ferme la feuille ouverte (explication, « Aa », Écoute, fiche de la sourate, récitant, note) et garde la sourate et le verset. La carte à partager se referme au premier appui, même pendant l'écoute.
- Écouter : la lecture continue d'elle-même d'un verset au suivant. « S'arrêter » reste un choix de la feuille « Écoute ». Les appareils déjà installés, où l'ancienne page avait enregistré « S'arrêter » d'office, passent une fois à « Enchaîner ».
- Menu « Plus » : plus haut, son bord coupe une rubrique pour montrer que la liste continue ; il se ferme d'un toucher à côté ou par Retour, et seul « Plus » est allumé tant qu'il est ouvert. Khatm Kamil et Séance n'allument plus l'onglet « Direct ».
- Lecteur réduit : « Récitant à choisir » s'affiche en entier sur un petit téléphone. Feuille « Note privée » : « Ta note ».
- Le Cercle s'appelle désormais **Tawfeex**. Il a sa carte sur l'accueil, à son nom, sous les outils du dahira. Sous l'icône, l'application s'appelle TURÂTH.
- Wirds : ceux des voies Mouridiyya, Qâdiriyya et Tijaniyya sont livrés avec l'application et se lisent sans connexion dès la première ouverture. Les autres voies arrivent avec « Recevoir le catalogue », qui fait toujours foi. Les voies gardent le même ordre d'une ouverture à l'autre, celles de l'application en tête.
- Wirds : le compte est gardé à chaque appui. Quitter la lecture par la touche Retour du téléphone, ou fermer l'application, ne fait plus rien perdre : « Reprendre » revient au même nombre. À la première ouverture, le fond suit le thème de l'application.
- Coran, écoute : sans réseau, le message est en français et se lit en entier, au-dessus du petit lecteur. « Chargement… » s'affiche le temps que le son arrive.
- Calendrier spirituel : quand les notifications de TURÂTH sont coupées dans le téléphone, un rappel n'est plus annoncé comme posé. La carte dit « Rappel à autoriser », et la page comme la fiche de la date proposent de les autoriser. De même dans le carnet de douas, et dans les heures de prière quand on demande les cinq rappels d'un coup.
- Carnet de douas : une heure choisie sans jour est signalée, au lieu d'être oubliée. Un message envoyé pendant qu'une feuille est ouverte s'affiche dans la feuille.
- Écoute & Trajet : le lecteur tient dans son cadre sur les plus petits téléphones, et les noms des sourates ne sont plus coupés.
- Affichage agrandi : « Explication », « Note » et les titres du Coran, du Calendrier et des Heures de prière gardent des mots entiers sur un téléphone.
- Recherche d'un mot : jusqu'à quatre-vingts versets au lieu de quatorze, et leur nombre est dit.
- Accueil, un jour de séance : la carte de la séance ne touche plus la suivante. Paramètres : la sauvegarde dit qu'un Khatm Kamil en cours se mène depuis l'appareil qui l'a créé.
- Studio, longs enregistrements : un chant d'une heure s'ouvre avec son onde, se coupe et s'exporte sur un petit téléphone. Le son se lit minute par minute (MP3, M4A, AAC, WAV, vocaux WhatsApp), au lieu d'être déplié d'un seul coup en mémoire.
- Studio : un essai en cours n'est plus jeté quand on change d'onglet ou d'écran. Il est gardé, le micro se ferme, et un message le dit. Supprimer la répétition pendant un essai referme aussi le micro.
- Studio : une répétition tient soixante photos ou PDF. Au-delà, l'ajout est refusé d'avance et dit quoi faire, au lieu de perdre les pages en trop. Un double appui sur « Créer la répétition » n'en crée qu'une.
- Coran et Livres : une note se garde pendant qu'on l'écrit. Fermer la feuille sans toucher « Enregistrer » ne la perd plus ; un champ vidé par erreur n'efface rien.
- Œuvres : le texte s'ouvre même quand l'appareil ne sait pas lire l'enregistrement joint.
- Écoute & Trajet : la pause du casque arrête aussi un son qui attendait le réseau, et rien ne repart tout seul. Le petit lecteur passe au-dessus des barres du bas, sans couvrir leurs boutons.
- Khatm Kamil : quand il est clos pendant une lecture, la page de l'invité ne dit plus « Votre lecture est comptée ». Sur un réseau faible, elle ne montre plus qu'une phrase à la fois. Un code mal tapé le dit, sur le téléphone comme sur la télévision. Passé minuit, la fin estimée se lit « vers 0 h 18 ».
- Dollu et Distribution, chez les invités : une coupure de réseau s'affiche, et le nom déjà écrit reste dans son champ quand les chiffres changent.
- Séance de dahira : une séance passée n'est plus annoncée « En ce moment », et ne propose plus l'agenda. Si la réponse se perd pendant la création du lien, l'heure et le lieu corrigés ensuite arrivent bien aux invités. Les pages des invités vouvoient partout.
- Messages plus utiles quand le micro est refusé, quand les fichiers de la récitation manquent, ou quand un livre EPUB contient une adresse mal écrite.
- Téléphones à petite mémoire : quand Android reprend la mémoire de la page, elle se rouvre seule là où l'on était. Avant, toute l'application se fermait. Tawfeex se rouvre de la même façon.
- Touche Retour du téléphone : elle ferme d'abord la feuille ouverte (Dollu, Séance, Studio, Livres, Qibla) au lieu de quitter l'écran. Dans les wirds, elle fait ce que fait la flèche de l'écran.
- Une feuille qui en ouvre une autre, ou qui mène à un autre écran, se referme au bon moment : la carte à partager depuis un livre et « Nouvelle distribution » restent ouvertes, même sur un téléphone lent. Retour ne revient plus sur un livre supprimé.
- Coran, affichage « Page » : Retour referme la fiche du verset au lieu de quitter la sourate, et la croix ne se montre qu'avec la fiche.
- Coran : chaque mot reste entier, à toutes les tailles de lettres et jusqu'à l'affichage « Maximum », sur téléphone debout ou couché comme sur tablette, dans la lecture, le Khatm Kamil (application et page des invités) et le carnet de douas. Les lettres s'arrêtent de grandir quand le mot le plus long ne tiendrait plus sur une ligne. Quitter le Coran avec la fiche d'un verset ouverte puis y revenir ramène au verset où l'on était.
- « Reprendre », dans le Coran et le Khatm Kamil, rouvre le bon verset même quand l'écriture arabe arrive après le texte. Sur iPhone, la page s'ouvrait parfois quelques versets plus bas, et le repère suivait.
- Wirds en plein écran : le texte se lit aussi en thème clair (il y était presque invisible) ; boutons à la taille du doigt, tous visibles téléphone couché.
- iPhone : le Khatm Kamil n'y propose plus « Sans Internet », que seul Android sait ouvrir. Téléphone couché, le Marché reste à l'écart de l'encoche.
- Tawfeex : un avis blessant laissé à un vendeur se signale, et l'administration peut le retirer. L'avis d'une personne exclue ou bloquée ne se lit plus.
- La page « Confidentialité » s'ouvre depuis les Paramètres.
- Affichage agrandi : des mots entiers aussi sur les écrans remplis (livres, séances, Dollu, parts du Kamil, heures de prière, Patrimoine, Œuvres). L'étagère des livres passe sur une colonne, les choix de « Nouveau Kamil » se rangent l'un sous l'autre, et les boutons du Mushaf suivent. L'écran TV du Khatm Kamil tient dans le téléphone, avec son QR. Le petit message du bas garde sa marge des deux côtés, et dans le Direct les boutons « A− » et « A+ » ont la largeur d'un doigt.
- Téléphone réglé en grands caractères (« Taille de police » d'Android) : l'application s'en aperçoit en s'ouvrant et range ses écrans comme en affichage agrandi. Les mots restent entiers, ceux du Coran compris, et les boutons du haut ne s'écrasent plus.
- Retour, après qu'Android a fermé l'application avec une feuille ouverte : le premier appui quitte l'écran, au lieu de sembler ne rien faire.
- Wirds, sans suivi : le bas de la page le dit en une phrase (« Lecture seule : ni calendrier ni historique. ») et propose de changer de mode.
- Séance de dahira : « En ce moment » s'efface tout seul douze heures après le dernier geste de l'organisateur.
- Khatm Kamil : la feuille « Heure limite » tient dans l'écran avec toutes les polices. L'adresse de l'écran TV reste sur sa ligne.
- Téléphones au moteur web un peu ancien : les fonds et les filets teintés gardent une couleur proche, au lieu de disparaître.
- Micro : au premier appui, l'écoute commence dès que l'autorisation est donnée (Direct, « Retrouver un verset », Apprentissage). Si elle est refusée, un message dit quoi faire.
- Un code recopié avec son espace (« ABC DEF ») ouvre le Khatm Kamil, le Dollu ou la Distribution.
- Séance de dahira : une séance menée sur deux ou trois jours reste affichée tant qu'elle avance.
- Petits téléphones : dans Écoute & Trajet, le nom d'une sourate s'écrit en entier ; les sept jours d'un Dollu tiennent dans l'écran ; la date du Calendrier reste entre ses coins dorés.
- Restaurer une sauvegarde : l'aperçu ne cite que ce qu'elle contient.
- iPhone tenu couché : dans Tawfeex, rien ne passe sous l'encoche.

### Vérifications
- Édition web : parcours à la taille d'un iPhone 14 avec les serveurs joués par les règles de l'application (Séance, Dollu, Kamil, wirds), mode hors connexion et mise à jour, puis démarrage, rubriques, Coran, page de texte et sa fiche, explication et PDF dans WebKit, le moteur de Safari. Non vérifié sur un iPhone réel : capteurs de la Qibla, micro, enchaînement des versets à l'écoute, feuille de partage, agenda, écran allumé.
- Écoute & Trajet : 27 essais des règles et du lecteur, service Android essayé sur un Android 15 simulé, écran contrôlé à quatre tailles avec des récitants joués par l'essai. Non vérifié sur un téléphone réel : le son des récitants et le silence entre deux versets, la lecture écran éteint sur un long trajet, les boutons du casque et de la voiture.
- Carnet de douas : 24 essais des règles, les mêmes instants de rappel recalculés du côté Android, 10 essais des notifications et de l'écran protégé sur un Android 15 simulé, écrans contrôlés à quatre tailles et dans les trois thèmes, édition iPhone (fichier d'agenda, masquage, chiffrement dans le moteur de Safari). Non vérifié sur un téléphone réel : une notification reçue en veille et après un redémarrage, l'aperçu masqué des applications récentes, le fichier d'agenda ouvert par l'iPhone.
- Calendrier spirituel : 28 essais du calcul et des règles (nouvelles lunes, calendrier saoudien retrouvé sur 936 mois sauf trois, annonces du Sénégal, dates, rappels, fichier d'agenda, sauvegarde), les mêmes instants de rappel recalculés du côté Android, 10 essais des notifications sur un Android 15 simulé, écrans contrôlés à quatre tailles et dans les trois thèmes avec l'horloge fixée, édition iPhone (date du jour, fiche et fichier d'agenda dans le moteur de Safari). Non vérifié sur un téléphone réel : une notification reçue en veille et après un redémarrage, le fichier d'agenda ouvert par l'iPhone. Une date calculée peut différer de l'annonce d'un jour.
- Heures de prière : position du Soleil comparée à l'éphéméride DE421 (38 210 instants, cinq secondes d'écart au plus à une latitude ordinaire) et à une bibliothèque indépendante (42 962 heures dans 626 villes) ; 68 essais du calcul, des règles et du ciel ; les mêmes rappels recalculés du côté Android (7 523 contrôles) et 29 essais sur un Android 15 simulé (retard, arrêt forcé, son effacé, redémarrage avant le code, rappels d'autres rubriques pendant l'appel, widget en très grande police) ; 22 680 réglages sur une mosquée refaits dans quinze villes sans qu'aucune heure ne bouge ; écrans, tableaux et images contrôlés à quatre tailles, dans les trois thèmes et en texte agrandi, avec l'horloge fixée. Non vérifié sur un téléphone réel : l'appel reçu en veille, après un redémarrage et avant le code, le son choisi, le widget sur l'écran d'accueil, le fichier d'agenda ouvert par l'iPhone.
- Lecture du Coran : 14 essais des règles, page contrôlée à quatre tailles, dans les trois thèmes et l'ambiance Nuit, en texte agrandi, avec un récitant joué par l'essai ; le texte affiché est comparé, lettre pour lettre, à celui que l'application embarque. Non vérifié sur un téléphone réel : le son des récitants en ligne.
- Feuilles et touche Retour : des enchaînements tirés au hasard, comparés à ce qu'une personne attend, dans le moteur d'Android et dans celui de Safari. Affichage agrandi : chaque écran que la recette ouvre est mesuré une fois rempli, à « Très grand » et à « Maximum ». Le verset au mot le plus long du Coran (4:75) est ouvert dans les trois affichages, aux plus grandes lettres, sur un écran de 320 points.
- Tests Node et 224 tests du noyau, tests SQL synthétiques (`server/sql/check-*.sql`, annulés en fin de test), recette Android à 360, 393, 800 et 1280 px, compilation GitHub.
- Tawfeex : quinze parcours de bout en bout dans un navigateur, avec les vraies fonctions du serveur sur une base d'essai (lire, répondre, publier, Marché, vendre et réserver, messages, compte, équipe, réglages, tailles d'écran, pannes de réseau, téléphone plein, session qui expire au milieu d'un geste, comptes d'exemple côté visiteur, membre et administration, vrais membres et exemples côte à côte), refaits avec les fichiers de l'APK, et l'essentiel dans le moteur de Safari ; 88 essais des règles et de la connexion ; installation, relance et annulation sur un Supabase jetable ; avec 500 000 publications, une page du fil se lit en moins d'une demi-seconde. Non vérifié sur un téléphone réel : le micro, l'appareil photo, un réseau lent.
- Non vérifié ici : connexion Google et Facebook réelle (dépend de la configuration Supabase décrite dans `docs/CERCLE-OUVERT.md`).

## Après le lancement du 30 décembre 2026

### Direct : ligne à ligne
- Le verset reconnu est coupé aux signes de pause du mushaf. La ligne en cours ressort, ce qui est passé s'efface, et la suite attend, marquée « à venir · non reconnu ».
- Mode Prière en plein écran : la ligne en cours en très grand, la suite dessous, et la page qui glisse sans sauter.
- Seul le verset annoncé est reconnu : rien n'avance au temps écoulé. Guide : `docs/DIRECT.md`.

### Écran allumé : suivre la récitation des yeux
- Dans Écoute & Trajet, en grand écran, « Écran allumé » montre le verset récité comme dans un manuscrit enluminé. L'arabe s'éclaire mot après mot avec la voix ; la phonétique avance au même pas ; la traduction reste dessous ; le verset suivant attend, puis monte prendre sa place.
- Les lettres prennent la plus grande taille qui laisse tout tenir, du téléphone à l'écran d'une salle. Un verset très long se donne en plusieurs temps, coupé là où l'on s'arrête, sans rien retirer au texte.
- Quand le récitant reprend son souffle et revient en arrière, la lumière revient avec lui : l'instant de chaque mot a été mesuré pour chaque voix.
- « Texte » règle la grandeur, l'ambiance (Émeraude, Lapis, Parchemin), la phonétique et la traduction. Les barres du téléphone s'effacent : l'écran se projette tel quel dans une assemblée.
- Une khassaïde ou une qaṣîda dont la voix est calée se suit de même, vers après vers.
- « Suivre en grand écran », dans la page du Coran : un seul appui, au verset où l'on en est.
- Sans « Écran allumé », l'écran noir à trois gros boutons reste là, pour le trajet.

### Récitants
- Une seule liste de voix pour Lire, Écoute & Trajet et Apprentissage : 28, dont 25 en Hafs et 3 en Warsh. La voix choisie à un endroit se retrouve aux autres. Seize voix ont quitté la liste, devenue plus courte ; qui en avait choisi une retrouve la voix de départ.
- « Récitations pour tous » : l'administrateur ajoute un récitant depuis l'application, et tout le monde l'écoute, sans mise à jour. L'atelier en ligne découpe les enregistrements en versets, ne fait entendre que les coupes dont il doute, puis publie. Un récitant entier arrive par l'adresse d'un dossier Google Drive partagé, ou d'un seul ZIP, dont on peut ne prendre que quelques sourates ; un fichier qui contient une autre sourate que son numéro est mis de côté et signalé. Guide : `docs/RECITANTS.md`.
- « Récitations pour tous », sur tablette : le nom de chaque récitant se lit sur une ligne, à côté de son médaillon. Le même récitant ne se crée plus deux fois.
- Quand l'appareil ne peut plus rien ranger (mémoire pleine, base refermée après une longue pause), l'atelier le dit avec ses mots au lieu de « Cette action a échoué », ne marque aucun envoi « à revoir », et reprend dès que l'appareil range de nouveau. Une panne inattendue dit son nom, pour pouvoir être réparée.
- Chaque récitant a son médaillon, avec son nom calligraphié : dans la liste, sur le grand écran et dans Apprentissage. L'administrateur peut y mettre une photo, qu'il cadre du doigt ; elle vaut pour toutes les voix de la personne.
- Warsh, Abdul Basit : dans 59 sourates, ses fichiers comptent les versets autrement, et la voix disait un autre verset que celui affiché. Ces sourates sont maintenant lues par une autre voix de Warsh, nommée à l'écran.

### Corrections
- Une centaine de versets, chez douze récitants, étaient rangés chez leur hôte sous un autre numéro, ou incomplets. Le verset que l'on entend est maintenant celui que l'on voit ; quand il manque à l'enregistrement, la lecture le dit et continue après.
- iPhone et anciens téléphones : envoyer une œuvre « avec ses enregistrements » pouvait échouer.
