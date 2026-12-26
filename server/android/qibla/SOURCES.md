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
