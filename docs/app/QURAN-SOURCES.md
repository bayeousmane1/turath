# Coran — provenance et licences V0.3.5

- Texte arabe : extraction des caractères Unicode du fichier `qurantext-uthmani.def` du paquet TeX Live quran 2.3, publié le 7 septembre 2024 (Javad Razavian). Version 2.0 annonçait la mise en conformité avec Tanzil 1.1. https://ctan.org/pkg/quran ; https://ctan.org/ctan-ann/id/mailman.930.1689081184.3764.ctan-ann%40ctan.org . Les sources TeX originales sont conservées dans `quran-sources/`. Le script `quran-extract.py` retire seulement les balises TeX et la basmala introductive (affichée séparément), conserve les caractères des versets sans normalisation et vérifie leur numérotation. La comparaison directe avec le téléchargement officiel Tanzil n'a pas été possible (réseau bloqué). Relecture éditoriale indépendante nécessaire avant publication de référence.
- Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0, diffusion verbatim uniquement. Notice complète dans `quran-data.json` et dans le lecteur. https://tanzil.net/docs/text_license ; https://tanzil.net/updates/ .
- Fichiers TeX : LPPL 1.3c, sources originales et notices conservées. https://www.latex-project.org/lppl.txt
- Traduction du sens en français : Muhammad Hamidullah, via le paquet quran 2.3 / Tanzil. Traductions Tanzil réservées aux usages non commerciaux : https://tanzil.net/trans/ . La translittération anglaise technique du même paquet est une aide de lecture, pas une phonétique wolof ou une validation du tajwid. Les deux couches sont destinées à cette préversion NON COMMERCIALE. Avant toute exploitation commerciale, retirer ces couches (`TURATH_COMMERCIAL=1 node build.cjs`), vérifier les droits et les remplacer par une édition autorisée. Ne pas redistribuer le paquet NC dans un produit commercial. Aucun abonnement ni publicité dans cette version.
- Noms, numérotation, divisions juz/page/quart de hizb : paquet quran 2.3. Les pages sont des repères de texte, non des fac-similés. Ordre traditionnel de révélation : https://tanzil.net/docs/revelation_order (ordre du début de la révélation des sourates, classifications discutées pour certains passages).
- Audio en ligne : liens directs documentés par Quran Foundation, Alafasy et Abdul Basit (Mujawwad). https://github.com/quran/qf-api-docs/blob/main/docs/content_apis_versioned/4.0.0/recitation-audio-files.api.mdx ; https://api-docs.quran.com/legal/developer-terms/ . Streaming uniquement à la demande : aucun téléchargement, réhébergement, export ni mise en cache par TURÂTH. Vérifier conditions et disponibilité avant production. Les références audio locales importées par l'utilisateur doivent avoir leurs propres droits.
- Tafsir : résumé croisé en français, rédigé à partir de seize commentaires arabes classiques (IIIe/IXe–IXe/XVe siècle). Ces commentaires ne sont pas dans l'application ; chaque avis est contrôlé à la compilation dans le texte de https://github.com/spa5k/tafsir_api (révision 311a038bf532). Aucun savant n'a relu ces résumés. Voir docs/TAFSIR.md dans le dépôt.
- Reconnaissance : Web Speech API expérimentale (pas un moteur Quran ASR spécialisé). Si traitement distant autorisé explicitement, l'audio peut être envoyé au service du navigateur ; TURÂTH ne le conserve pas. https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition . Les résultats sont des candidats textuels et non une certification de la récitation.

- Recherche : la version orthographique simple du même paquet (`qurantext-simple.def`) est utilisée uniquement pour l'index, jamais en remplacement du texte Uthmani affiché.

## Wirds

Les conducteurs de lecture fournis avec l'application suivent ces publications. Seuls l'ordre, les nombres et les repères de temps en sont repris ; les formules longues se lisent dans le recueil de chacun.

- Tijâniyya, lâzim et wazîfa : Cellule Zawiya Tijaniyya, « Le Wird ou Lazim ». https://zawiya.sn/le-wird-tijane/le-wird-ou-lazim/
- Qâdiriyya al-ʿAliyya : Mukhlef Yahia al-ʿAlî al-Qâdirî, *The Daily Litany of Al-Qadiriyyah Order*, p. 1–2. https://alkadriaalalia.com/uploads/books/mokhlef/alwrdalkadri.pdf
- Al-Ghazâlî : *Iḥyâʾ ʿulûm ad-dîn*, livre X, section I, division des awrâd. https://www.ghazali.org/books/ihya%20Vol1%20Book10%20part%20Two..pdf
- Ibn ʿArabî : *Awrâd, Prayers for the Week*, Anqa Publishing. https://anqa.co.uk/about-ibn-arabi/writings/awrad

Les wirds des voies Mouridiyya, Qâdiriyya et Tijaniyya livrés avec l'application (`embarque.json`) sont une copie du catalogue publié par l'administration de TURÂTH. Chacun affiche sa source sur sa fiche.

## Qibla

- Villes : GeoNames (https://www.geonames.org), licence CC BY 4.0. Villes de plus de 15 000 habitants, et les localités de plus de 500 habitants que GeoNames connaît au Sénégal, en Gambie, en Mauritanie, au Mali, en Guinée et en Guinée-Bissau. Noms français et noms locaux (Milano, Lisboa) : Natural Earth ; un nom local n'est repris que si GeoNames le connaît aussi.
- Villages du Sénégal : Wikidata (https://www.wikidata.org), licence CC0, d'après le paquet npm `@geomelon/senegal` 1.0.0. Un lieu déjà présent dans GeoNames n'est pas répété. Neuf lieux, dont la position tombe hors de la région que la source leur donne, sont écartés.
- Communes du Sénégal que ces deux listes n'ont pas (`communes.tsv`, 259 lieux) : © les contributeurs d'OpenStreetMap (https://www.openstreetmap.org/copyright), licence ODbL 1.0, lus dans Overture Maps, version du 16 décembre 2026. La liste assemblée, `lieux.json`, est proposée sous la même licence ODbL 1.0 ; le code de l'application n'est pas concerné. Sur 509 noms officiels essayés, deux n'y ont pas été trouvés : Touba Lappé et Gouta.
- Fuseaux horaires : ceux de GeoNames. Dix villes, au Mexique, au Brésil, aux États-Unis et en Mongolie, étaient rangées dans un fuseau voisin : elles sont corrigées à la main dans `donnees.py`, d'après la carte des fuseaux tirée d'OpenStreetMap et la base tz.
- Orthographes : l'écriture courante est affichée (Mbacké, Saly, Darou Mousty), l'autre reste trouvable. Des quartiers et des foyers mènent à leur ville (Yoff à Dakar, Médina Baye à Kaolack). Ces deux listes sont écrites à la main, dans `donnees.py`.
- Côtes et frontières : Natural Earth 1:50 000 000 (https://www.naturalearthdata.com), domaine public, tracé simplifié. Le dessin des frontières ne constitue pas une prise de position.
- Champ magnétique : World Magnetic Model 2025 (NOAA NCEI et British Geological Survey), domaine public, valable jusqu'à fin 2029.
- Astres : formules de Jean Meeus, *Astronomical Algorithms* ; éléments planétaires du Jet Propulsion Laboratory. Calcul fait sur l'appareil.
- Position de la Kaaba : 21,422487° N, 39,826206° E.

## Patrimoine Soufi

- Notices : textes rédigés pour TURÂTH à partir des ouvrages cités à la fin de chaque vie. Une date incertaine porte « v. » ; ce que rapporte la tradition est présenté comme tel.
- Illustrations : dessins vectoriels originaux. Ils évoquent des lieux et ne sont pas des relevés d'architecture. Aucun maître n'est représenté.
- Carte : côtes et frontières de Natural Earth, déjà fournies avec la Qibla. Le dessin des frontières ne constitue pas une prise de position. Certaines positions sont approchées, et l'écran le dit.

## Khatm Kamil

- Texte de Hafs : celui de l'application (Tanzil, 6 236 versets), découpé par hizb sans changer un signe. https://tanzil.net
- Texte de Warsh : « KFGQPC Warsh V3.0 » du Complexe du Roi Fahd pour l'impression du Saint Coran, repris sans changer un signe du paquet TeX quran 2.61 (Javad Razavian). 6 214 versets. https://ctan.org/pkg/quran
- Limites des juz, hizb, quarts, pages et manzil : paquet TeX quran 2.61, recoupées une à une avec quran-meta 7.1.0 (licence MIT). Huitièmes de hizb (thumn) de Warsh : recoupés avec les signes ۞ du texte lui-même.
- Police « Turath Coran » : sous-ensemble renommé de Scheherazade New, SIL Global, licence OFL 1.1.
- Durées affichées : estimées sur le nombre de lettres écrites de chaque part, au rythme d'un juz en une vingtaine de minutes.
- Les droits de réutilisation commerciale du texte de Warsh sont à vérifier auprès du Complexe du Roi Fahd avant toute vente.

## Mushaf Warsh, page par page

- L'application ne contient aucune page de mushaf : elle télécharge les livrets que l'utilisateur demande, ou lit les fichiers qu'il ajoute, et les garde sur son appareil. Site des livrets : https://bayeousmane1.github.io/turath-mushaf-warsh/
- Les livrets préparés pour TURÂTH viennent d'un exemplaire imprimé en trente parties, « رواية الإمام ورش », portant la mention « طبع على نفقة الهادي التجاني المحمدي ». Le responsable du projet a confirmé qu'il peut être distribué librement.
- D'après la notice imprimée à la fin du livre : transmission de Warsh d'après Nâfiʿ ; orthographe selon le poème *Mawrid aẓ-Ẓamʾân* d'al-Kharrâz et son commentaire par le cheikh Ibrâhîm al-Mârghnî ; numérotation des Koufiens selon le livre *al-Bayân* d'ad-Dânî. Orthographe et signes établis par le cheikh ʿAbd al-Jawwâd al-Binghâzî, enseignant des lectures coraniques à la Grande Mosquée de Tunis. Imprimé et publié par at-Tijânî al-Muḥammadî.
- Les pages sont redressées et l'encre pâlie est ravivée ; le texte n'est ni redessiné ni corrigé. Les taches du livre restent visibles, en pâle. La place des versets est calculée à partir des numéros imprimés, puis comparée à la longueur du texte numérique.
- Traduction affichée au toucher d'un verset : Muhammad Hamidullah. Texte copié : KFGQPC, Warsh.

## Apprentissage

- **Texte Hafs** : celui de l'application (Tanzil, voir plus haut). **Texte Warsh** : celui du Khatm Kamil (Complexe du Roi Fahd), regroupé dans la numérotation à 6 236 versets par `apprendre/warsh.py` ; `apprendre/coupes.json` ne contient que des nombres de mots (77 427 au total), aucun texte.
- **Écoute de la récitation** : le modèle de reconnaissance déjà embarqué pour le Direct (voir « Reconnaissance locale »). Le son est traité sur l'appareil, n'est ni gardé ni envoyé ; seules les lettres reconnues servent, le temps de la séance. Le découpage du son aux respirations (`SuiviWindow.java`) et le suivi des mots (`oreille.js`) ont été réglés sur cinquante récitations réelles : `lab/ecoute-mesure.py`.
- **Ce que l'écoute vérifie** : les mots récités, leur ordre, les arrêts et les reprises. Elle ne juge ni le tajwîd ni les voyelles, et ne remplace pas un maître.
- **Récitants à écouter**, un fichier par verset, lus en ligne et jamais copiés dans l'application : en Hafs, Minshawi, al-Afasy, Abdul Basit, ash-Shatri, as-Sudais, ar-Rifai et ash-Shuraym, servis par `verses.quran.foundation` ; en Warsh, Ibrahim ad-Dosary, Yassin al-Jazairi et Abdul Basit, servis par `everyayah.com/data/warsh/`. Ce sont les deux seules adresses de la rubrique ; l'application n'y envoie rien d'autre que la demande du fichier.
- **Calendrier des révisions** : `apprendre/memoire.js`. Pour chaque verset, quatre nombres restent sur l'appareil (la tenue en jours, le dernier jour, le nombre de fois, les mots fragiles).
