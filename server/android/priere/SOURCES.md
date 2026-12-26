# Heures de prière : calcul, conventions et sources

Tout est calculé sur l'appareil, sans connexion. La position ne le quitte pas. Relevés faits le 26 décembre 2026.

## Le Soleil

- Positions du Soleil : Jean Meeus, *Astronomical Algorithms*, les mêmes que pour la Qibla (`qibla/core.js`).
- Contrôle : 38 210 instants tirés au hasard dans le monde entre 2018 et 2052, comparés à l'éphéméride DE421 du Jet Propulsion Laboratory (bibliothèque Skyfield). Passage au méridien : 3,5 s d'écart au plus. Hauteur du Soleil : 0,014° au plus. Heure ordinaire : 5,1 s au plus. Un échantillon de 48 jours dans 12 villes est gardé dans `reference.json` et rejoué à chaque compilation.
- Second contrôle : 42 962 heures dans 626 villes de tous les pays, comparées à la bibliothèque `adhan` 4.4.6. Mêmes heures à quelques secondes près (15 s au plus pour le lever, le midi, le coucher et les crépuscules ; l'Asr s'écarte près des pôles, où la bibliothèque prend la déclinaison du jour et non celle de l'instant).
- Lever et coucher : centre du disque à −0°50′ (34′ de réfraction, 16′ de demi-disque), valeur usuelle des almanachs. L'altitude du lieu n'est pas prise en compte : en haut d'une montagne ou d'une tour, le coucher se voit un peu plus tard.
- Dhuhr : 64 secondes après le passage au méridien, quand le disque l'a quitté tout entier.
- Asr : quand l'ombre d'un objet, comptée en plus de son ombre à midi, vaut une fois sa hauteur (avis de la majorité, dont l'école malikite) ou deux fois (avis d'Abû Ḥanîfa), au choix.
- Arrondi : un début de temps à la minute suivante, le lever à la minute précédente, pour ne jamais annoncer trop tôt ni laisser croire que le temps du Fajr court encore. Les conventions marquées « à la plus proche » dans le tableau ci-dessous suivent l'arrondi de l'organisme, pour retrouver ses horaires à la minute.
- Heures d'été : celles de l'appareil (base IANA). Seule exception, le Maroc et le Sahara occidental, à l'heure GMT toute l'année depuis le 20 septembre 2026 à 1 h (base IANA 2026e) : un appareil plus ancien est reconnu à ce qu'il croit du 1er décembre 2026, et corrigé. Un appareil à jour est cru sur parole.

## Ce que disent les livres

Les définitions des temps ne sont pas de TURÂTH. L'application cite la *Risâla* d'Ibn Abî Zayd al-Qayrawânî, chapitre des temps de la prière (« باب في أوقات الصلاة وأسمائها ») et chapitre du jeûne, manuel malikite étudié au Sénégal. Le texte a été relevé dans l'édition numérique du corpus OpenITI ; il reste à le comparer à une édition imprimée.

| Prière | Texte | Sens |
|---|---|---|
| Fajr | انصداع الفجر المعترض بالضياء في أقصى المشرق | quand l'aube s'ouvre, étendue, à l'extrême orient |
| Dhuhr | إذا زالت الشمس عن كبد السماء وأخذ الظل في الزيادة | quand le soleil quitte le milieu du ciel et que l'ombre s'allonge |
| Asr | أن يصير ظل كل شيء مثله بعد ظل نصف النهار | quand l'ombre de toute chose l'égale, en plus de l'ombre de midi |
| Maghrib | غروب الشمس | au coucher du soleil |
| Isha | غيبوبة الشفق والشفق الحمرة الباقية في المغرب | quand disparaît le crépuscule, c'est-à-dire la rougeur restée au couchant |

Une convention d'angles n'est qu'une façon de prévoir ces signes. Les avis divergent sur l'angle qui leur correspond ; TURÂTH n'en déclare aucun seul juste.

## Les conventions

« Lu » : la valeur a été lue dans le code ou la documentation d'une bibliothèque publique, ou dans un document qui cite l'organisme. « Ajusté » : elle a été retrouvée en comparant le calcul à des horaires publiés ; sauf mention contraire, cette comparaison est celle de la page METHODS.md de SalahTimes, vérifiée ensuite sur un ou plusieurs jours publiés (`priere.test.cjs`, tableau `PUBLIE`). Aucune page officielle de ministère n'a pu être ouverte directement pendant ces relevés.

« Officielle » : l'État publie ces horaires, et l'application les retrouve. Pour elles seules, l'écran dit « Celle du pays » ; pour les autres, « Proposée ici ».

| Convention | Fajr | Isha | Minutes ajoutées | Arrondi | Appui |
|---|---|---|---|---|---|
| Ligue islamique mondiale | 18° | 17° | — | suivante | Lu |
| France, 12° | 12° | 12° | — | suivante | Lu (réglage « France » de praytime.js) ; rattachée à l'ex-UOIF par des sites tiers |
| Amérique du Nord, 15° | 15° | 15° | — | suivante | Lu ; proposée pour les États-Unis par le Fiqh Council of North America |
| Canada, 13° | 13° | 13° | — | suivante | Lu ; assemblée générale du Fiqh Council of North America, 27–29 octobre 2017 |
| Maroc (officielle) | 19° | 17° | lever −3, Dhuhr +5, Maghrib +4 | la plus proche | Ajusté sur Rabat et Casablanca, ministère des Habous. Proposée aussi à Laâyoune et à Dakhla |
| Algérie (officielle) | 18° | 17° | lever +1, Maghrib +3 | suivante | Ajusté sur le calendrier du ministère pour Alger, 2026 : arrondi à la minute suivante pour 90 à 98 % des jours, Maghrib environ 3 min 30 après le coucher |
| Tunisie (officielle) | 18° | 18° | Dhuhr +7, Maghrib +3 | la plus proche | Ajusté sur Tunis, Institut national de la météorologie |
| Égypte (officielle) | 19,5° | 17,5° | — | la plus proche | Lu ; fatwa 4021 de Dar al-Ifta |
| Arabie saoudite (officielle) | 18,5° | Maghrib + 90 min (120 en Ramadan) | — | la plus proche | Lu, retrouvé sur La Mecque |
| Qatar (officielle) | 18° | Maghrib + 90 min, Ramadan compris | Fajr −1, Dhuhr +1, Asr +1, Maghrib +2 | la plus proche | Ajusté sur le Calendar House, année 2025 et 2026 jusqu'en octobre |
| Koweït (officielle) | 18° | 17,5° | — | la plus proche | Ajusté sur le calendrier al-Ojeiri 2026, 365 jours |
| Émirats arabes unis (officielle) | 18,2° | 18,2° | lever −3, Dhuhr +3, Asr +1, Maghrib +3 | la plus proche | Ajusté sur les horaires de Dubaï et d'Abou Dhabi, 2026 |
| Jordanie (officielle) | 18° | 18° | — ; lever et Maghrib quand le Soleil est à 2,15° sous l'horizon | la plus proche | Ajusté sur 249 jours du ministère des Wakfs : Maghrib 5,7 à 7,5 minutes après le coucher |
| Turquie (officielle) | 18° | 17° | lever −7, Dhuhr +5, Asr +4, Maghrib +7 | la plus proche | Lu, retrouvé sur Istanbul. En Europe, la Diyanet prend 16° pour l'Isha et des règles d'été à elle : une mosquée turque d'Europe se règle avec « Régler sur ma mosquée » |
| Pakistan, Inde, Bangladesh | 18° | 18° | — | la plus proche | Ajusté sur la jamia de Banuri Town, Karachi, 2026 ; l'Inde, le Bangladesh et l'Afghanistan par le découpage de PrayTimes (appui indirect). Beaucoup de mosquées y prennent l'Asr à deux ombres |
| Malaisie (officielle) | 18° | 18° | +1, Dhuhr +2 ; rien au lever | suivante | Ajusté sur Kuala Lumpur ; JAKIM, 18° depuis 2019 |
| Singapour, Brunei (officielle) | 20° | 18° | lever +1, Dhuhr +1 | suivante | Ajusté sur le MUIS, 2026 ; le ministère de Brunei tombe à une minute près sur les mêmes angles |
| Indonésie (officielle) | 20° | 18° ; Maghrib quand le Soleil est à 1° sous l'horizon | +2, Dhuhr +3, lever −2 | suivante | Ajusté sur Jakarta, ministère des Affaires religieuses, 2025 et 2026 |

« Dhuhr — » : une convention qui arrondit à la minute la plus proche n'ajoute pas la minute prise d'office après le passage au méridien. Une mosquée sur laquelle on se règle garde ces deux usages de la convention suivie jusque-là.

### Le Sénégal

- Aucune autorité sénégalaise n'a été trouvée qui énonce un angle. La Ligue islamique mondiale est proposée d'office, parce que des sites de la région la disent courante en Afrique de l'Ouest. C'est un appui faible, et l'application le dit.
- Les listes de presse du Ramadan 2026 (Seneweb, Senego), vues dans des résultats de recherche seulement, donnent : Fajr entre 18,6° et 19,2°, Maghrib 7 à 8 minutes après le coucher calculé, Isha une heure après le Maghrib, « Tisbah » à 14 h 15 et « Takussan » à 17 h. Ces deux dernières sont des heures de prière en commun, pas des débuts de temps. C'est pourquoi l'application sépare toujours les deux.
- « Régler sur ma mosquée » retrouve, à partir de la liste du 18 février 2026, celle du 18 mars à la minute près.

### L'Europe et l'Amérique du Nord

Les mosquées d'une même ville peuvent suivre 12°, 15° ou 18°. L'application montre les trois heures du jour et demande laquelle est celle de la mosquée. La valeur suivie par la Grande Mosquée de Paris n'a pas pu être établie : les sources lues se contredisent.

## Les nuits d'été, au nord et au sud

Au-delà d'environ 48° de latitude, le Soleil ne descend plus assez sous l'horizon en été pour 18°. Trois règles au choix. Une heure estimée se reconnaît partout : « ≈ » à l'écran du jour, dans les rappels, l'agenda et le widget, italique dans les tableaux :

- **Une part de la nuit** (d'office) : le Fajr au plus tôt à *angle*/60 de la nuit avant le lever, l'Isha au plus tard à *angle*/60 après le coucher. Règle de praytimes.org. Les heures varient sans saut d'un jour à l'autre.
- **Le 45e parallèle** : la proportion de la nuit relevée à 45° de latitude, seulement les nuits où le signe n'existe pas. Résolution du Conseil de fiqh de la Ligue islamique mondiale, 1986, pour les pays entre 48° et 66°.
- **Un septième de la nuit** : règle citée par plusieurs bibliothèques.

Là où le Soleil ne se lève pas, ne se couche pas, ou laisse un jour ou une nuit de moins de 40 minutes, toutes les heures sont celles du 45e parallèle, à la même longitude. L'écran dit alors laquelle de ces situations se présente.

**Se régler en été.** Ces nuits-là, plusieurs angles donnent la même heure estimée. Une mosquée qui affiche l'heure d'ici est donc lue comme suivant la même règle, et l'application indique le premier jour où un réglage sera sûr. Contrôle : 22 680 réglages refaits avec les heures mêmes de l'application, dans quinze villes, toute l'année et sous les trois règles, puis comparés à sept dates de l'année : aucune heure ne bouge, pas même d'une minute.

## Le jeûne

- Fin du repas : la minute qui précède le Fajr affiché. Une marge de 5 à 20 minutes peut être ajoutée ; elle est désactivée d'office et présentée comme une précaution. Les avis divergent sur l'« imsak » dix minutes avant.
- En cas de doute entre deux conventions, le Fajr le plus tôt est le plus prudent pour cesser de manger. La *Risâla* : « وإن شك في الفجر فلا يأكل ».

## La nuit

Du Maghrib au Fajr du lendemain. Milieu : la moitié. Dernier tiers : le tiers qui finit au Fajr.

## Les noms

Fajar, Tisbaar, Tàkkusaan, Timis, Gee : noms wolof usuels, relevés dans des résultats de recherche. L'orthographe est à faire relire par un locuteur.

## Pages consultées

- <https://raw.githubusercontent.com/zarrabi/praytime/main/src/praytime.js>
- <https://raw.githubusercontent.com/batoulapps/adhan-js/master/METHODS.md>
- <https://raw.githubusercontent.com/salah-kit/SalahTimes/main/METHODS.md>
- <https://raw.githubusercontent.com/salah-kit/SalahTimes/main/docs/algorithm.md>
- Horaires publiés, vus dans des résultats de recherche : <https://www.habous.gov.ma>, <https://namazvakitleri.diyanet.gov.tr>, <https://www.meteo.tn/en/heures-prieres>, <https://www.muftiwp.gov.my>, <https://www.seneweb.com>, <https://senego.com/services/horaires-priere>
- Android : <https://developer.android.com/develop/background-work/services/alarms>, <https://developer.android.com/about/versions/14/changes/schedule-exact-alarms>, <https://developer.android.com/develop/ui/views/notifications/channels>

Aucun code de ces bibliothèques n'est repris.
