"""Prépare les données hors connexion de la Qibla. À relancer seulement pour les mettre à jour.

Usage : python3 donnees.py <dossier des sources>
Sources attendues (voir SOURCES.md) :
  land50.zip, b50.zip, places.zip   Natural Earth, domaine public
  cities15000.json, cities500.json  GeoNames, CC BY 4.0
  senegal.json                      localités du Sénégal d'après Wikidata, CC0 (data.json du paquet @geomelon/senegal 1.0.0)
  WMM.COF                           World Magnetic Model 2025, NOAA/BGS, domaine public
Et, dans ce dossier : communes.tsv, les communes du Sénégal que ces listes n'ont pas, d'après OpenStreetMap, ODbL.
"""
from difflib import SequenceMatcher
from pathlib import Path
import json
import math
import re
import sys
import unicodedata

import shapefile

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent
# Pays où les petites localités comptent le plus pour les lecteurs de TURÂTH.
PROCHES = {'SN', 'GM', 'MR', 'ML', 'GN', 'GW'}
# Au Sénégal, le nom que tout le monde écrit, quand la liste d'origine en donne un autre. L'ancien reste trouvable.
COURANTS = {
    'Mbaké': 'Mbacké', 'Dara': 'Dahra', 'Sali': 'Saly', 'Médina Gounas': 'Médina Gounass', 'Sébikhotane': 'Sébikotane',
    'Ouro Sogui': 'Ourossogui', 'Kayar': 'Cayar', 'Poponguine': 'Popenguine', 'Haïré Lao': 'Aéré Lao', 'Pal': 'Mpal',
    'Tionk Essil': 'Thionck Essyl', 'Ross-Bétio': 'Ross-Béthio', 'Sémé': 'Semmé', 'Mbos': 'Mboss', 'Goléré': 'Golléré',
    'Dembankané': 'Dembancané', 'Nguidjlone': 'Nguidjilone', 'Diana Malari': 'Diana Malary', 'Mbouba': 'Mboumba', 'Oualaldé': 'Walaldé',
    'Joal': 'Joal-Fadiouth', 'Médina-Yorofoula': 'Médina Yoro Foulah', 'Ndiamakouta': 'Ndiamacouta', 'Amady Ounaré': 'Hamady Ounaré',
    'Malèm Hodar': 'Malem Hodar', 'Diaoubé': 'Diaobé', 'Darou Mouhty': 'Darou Mousty', 'Koki': 'Coki',
    'Keur Massar Nord': 'Keur Massar', 'Yeumbeul Nord': 'Yeumbeul'}
# Les quartiers et les communes que l'on cherche par leur nom, ou sous leur orthographe officielle : ils mènent au lieu de la liste, dont ils
# ont les heures.
QUARTIERS = {
    'Dakar': ['Almadies', 'Amitié', 'Biscuiterie', 'Cambérène', 'Colobane', 'Dakar-Plateau', 'Dieuppeul', 'Derklé', 'Fann', 'Fass', 'Gorée', 'Grand Dakar',
              'Grand Yoff', 'Gueule Tapée', 'Hann Bel-Air', 'HLM', 'Médina de Dakar', 'Mermoz', 'Ngor', 'Ouakam', 'Parcelles Assainies', 'Patte d’Oie', 'Plateau', 'Point E',
              'Sacré-Cœur', 'Sicap Liberté', 'Yoff'],
    'Pikine': ['Dalifort', 'Diamaguène Sicap Mbao', 'Djidah Thiaroye Kao', 'Guinaw Rail', 'Mbao', 'Pikine Est', 'Pikine Nord', 'Pikine Ouest', 'Sicap Mbao',
               'Thiaroye Gare', 'Thiaroye sur Mer', 'Tivaouane Diacksao'],
    'Guédiawaye': ['Golf Sud', 'Médina Gounass de Guédiawaye', 'Ndiarème Limamoulaye', 'Sam Notaire', 'Wakhinane Nimzatt'],
    'Kaolack': ['Léona Niassène', 'Médina Baye'],
    'Touba': ['Touba Mosquée'],
    'Rufisque': ['Rufisque Est', 'Rufisque Nord', 'Rufisque Ouest'],
    'Thiès': ['Thiès Est', 'Thiès Nones', 'Thiès Nord', 'Thiès Ouest'],
    'Niaga Peul': ['Tivaouane Peulh'],
    'Agnam Civol': ['Agnams'], 'Balinghore': ['Balingore'], 'Bambali': ['Bambaly'], 'Bambylor': ['Bambilor'], 'Camaracounda': ['Boutoupa-Camaracounda'], 'Diana Malary': ['Diannah Malary'], 'Diattakounda': ['Diattacounda'],
    'Djilas': ['Djilasse'], 'Fanaye': ['Fanaye Diéri'], 'Gandiol': ['Ndiébène Gandiole'], 'Guédé': ['Guédé Village'], 'Kartiack': ['Kartiak'], 'Kataba I': ['Kataba 1'], 'Kotiari': ['Kothiary'],
    'Makacolibantang': ['Maka Coulibantang'], 'Ndiayène Peindao': ['Ndiayène Pendao'], 'Palmarin': ['Palmarin Facao'],
    'Porokhane': ['Prokhane'], 'Rosso': ['Rosso Sénégal'], 'Sagatta Diolof': ['Sagatta Djolof'], 'Saly': ['Saly Portudal'], 'Sélikénié': ['Salikégné']}

# Le nom écrit sur place mène à la ville, même quand la liste affiche son nom français : « Milano », « Lisboa », « Wien ». Langues des noms de
# Natural Earth à reprendre pour chaque pays.
ESPAGNOL = 'AR BO CL CO CR CU DO EC ES GQ GT HN MX NI PA PE PR PY SV UY VE'
LANGUES = {**dict.fromkeys(ESPAGNOL.split(), ['ES']), **dict.fromkeys('AO BR CV GW MZ PT ST TL'.split(), ['PT']), 'IT': ['IT'], 'SM': ['IT'], 'DE': ['DE'], 'AT': ['DE'],
           'CH': ['DE', 'IT'], 'BE': ['NL', 'DE'], 'LU': ['DE'], 'NL': ['NL'], 'SR': ['NL'], 'PL': ['PL'], 'SE': ['SV'], 'FI': ['SV'], 'HU': ['HU'], 'TR': ['TR'], 'CY': ['TR'],
           'VN': ['VI'], 'ID': ['ID']}
# Ce que Natural Earth ne donne pas : d'autres noms, ou un meilleur nom (« = ») quand GeoNames n'a que l'anglais ; l'ancien reste trouvable.
AUSSI = {
    'SA': {'Médine': 'Medina|Madina', 'La Mecque': 'Mecca|Mekka|Makkah', 'Tabuk': '=Tabouk'}, 'TN': {'Houmt Souk': 'Djerba', 'Midoun': 'Djerba'},
    'PS': {'East Jerusalem': '=Jérusalem-Est|Al-Quds', 'Bethlehem': '=Bethléem', 'Khān Yūnis': '=Khan Younès', 'Janīn': '=Jénine', 'Ţūlkarm': '=Tulkarem'},
    'IL': {'Jérusalem': 'Al-Quds'}, 'AE': {'Abou Dabi': 'Abou Dhabi', 'Dubaï': 'Doubaï'}, 'EG': {'Le Caire': 'Al-Qahira', 'Kafr el-Cheik': '=Kafr el-Cheikh'}, 'IQ': {'Basrah': '=Bassorah'}, 'CN': {'Shache': 'Yarkand'},
    'MA': {'Fès': 'Fez'}, 'FR': {'Dunkirk': '=Dunkerque'},
    'IT': {'Padua': '=Padoue|Padova', 'Mantua': '=Mantoue|Mantova', 'Vicenza': 'Vicence', 'Cremona': 'Crémone', 'Pavia': 'Pavie', 'Lucca': 'Lucques', 'Piacenza': 'Plaisance',
           'Alessandria': 'Alexandrie', 'Savona': 'Savone', 'Ventimiglia': 'Vintimille'},
    'ES': {'La Corogne': 'La Coruña|A Coruña', 'Girona': 'Gérone', 'Lleida': 'Lérida', 'Segovia': 'Ségovie', 'Almería': 'Almérie'}, 'CH': {'Winterthur': 'Winterthour', 'Thun': 'Thoune'},
    'DE': {'Nuremberg': 'Nürnberg', 'Aachen': 'Aix-la-Chapelle', 'Trier': 'Trèves', 'Konstanz': 'Constance', 'Speyer': 'Spire', 'Offenburg': 'Offenbourg'}, 'GB': {'Canterbury': 'Cantorbéry'},
    'BE': {'Ostend': '=Ostende|Oostende', 'Mechelen': 'Malines', 'Kortrijk': 'Courtrai', 'Aalst': 'Alost', 'Roeselare': 'Roulers', 'Tongeren': 'Tongres', 'Ieper': 'Ypres',
           'Vilvoorde': 'Vilvorde', 'Ronse': 'Renaix', 'Geraardsbergen': 'Grammont', 'Halle': 'Hal', 'Sint-Niklaas': 'Saint-Nicolas', 'Dendermonde': 'Termonde', 'Oudenaarde': 'Audenarde',
           'Diksmuide': 'Dixmude', 'Menen': 'Menin', 'Lier': 'Lierre'},
    'NL': {'La Haye': 'Den Haag', 'Vlissingen': 'Flessingue', 'Nijmegen': 'Nimègue', 'Leiden': 'Leyde', 'Tilburg': 'Tilbourg'}, 'CZ': {'Prague': 'Praha'}, 'DK': {'Copenhague': 'København'}, 'GR': {'Athènes': 'Athina'}, 'RO': {'Bucarest': 'București'},
    'RS': {'Belgrade': 'Beograd'}, 'RU': {'Moscou': 'Moskva'}}
# Là, le nom français de Natural Earth est celui d'une ville voisine, ou bien il est périmé ou mal écrit : celui de GeoNames reste.
VOISINS = {
    'AO': "N'dalatando", 'AR': 'Veinticinco de Mayo', 'BG': 'Gorna Oryahovitsa', 'BR': 'São João dos Inhamuns|Barra do Garças|Barra do Bugres', 'CI': 'Toumodi',
    'CN': 'Hami|Hangu|Huinong|Zhicheng', 'GB': 'Derry', 'HT': 'Ti Port-de-Paix', 'ID': 'Kuta|Amahai', 'IN': 'North Guwāhāti', 'IQ': 'Al Başrah al Qadīmah', 'KZ': 'Astana|Konayev',
    'NE': 'Alaghsas', 'NG': 'Asaba', 'NP': 'Kīrtipur', 'NZ': 'Pukekohe East', 'OM': 'Sufālat Samā’il', 'PH': 'Panalanoy', 'RU': 'Rayevskiy', 'TH': 'Thung Song',
    'TZ': 'Kibiti', 'US': 'East Providence', 'VE': 'Alto Barinas'}
# Des fuseaux que GeoNames donne mal : toutes les heures y seraient fausses d'une heure. Vérifiés sur la carte des fuseaux (geo-tz, d'après
# OpenStreetMap) et dans la base tz. Au Mexique, les communes de la frontière suivent l'heure d'été des États-Unis.
FUSEAUX = {4266307: 'America/Indiana/Vincennes', 3393929: 'America/Manaus', 4029308: 'America/Bahia_Banderas', 1515007: 'Asia/Ulaanbaatar', 1516393: 'Asia/Ulaanbaatar',
           **dict.fromkeys((3520271, 3514868, 3530590, 3995050, 4018761), 'America/Matamoros')}
# Comptés deux fois. Des morceaux de ville qui ont chacun toute la population : Thiès Nones et Rufisque Est mènent à leur ville. Et quatre
# arrondissements de Paris (10 à 13) déjà donnés sous leur nom entier.
MORCEAUX = {2244799, 11101625, 12808653, 12808658, 12808663, 12808673}
# Écartés : leur position contredit la région que la même source leur donne (de 28 à 468 km de trop).
DOUTEUX = {'Ali Gane', 'Aïnoumal', 'Bani Israël', 'Diabougou', "N'Digane", 'Ndiayene Bagana', 'Niéré', 'Ouro Molo', 'Syllacounda'}


SEULES = str.maketrans({'ø': 'o', 'ł': 'l', 'ı': 'i', 'ß': 'ss', 'œ': 'oe', 'æ': 'ae', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ŋ': 'n', 'ə': 'a'})


def plain(text):
    """La même mise à plat que QiblaCore.plain : ce que la recherche compare."""
    text = ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c)).lower().translate(SEULES)
    text = re.sub(r'\s+', ' ', re.sub(r"[’'`ʼ‘ʻ.–-]", ' ', text)).strip()
    text = re.sub(r'(^| )st(e?) (?=.)', r'\1saint\2 ', text)
    return re.sub(r'(^| )0+(?=\d)', r'\1', re.sub(r'(\d)(?:er|e|eme)(?= |$)', r'\1', text))


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * math.cos(math.radians(a[0])))


def latin(name):
    """Un nom en lettres latines, accents de toutes les langues compris."""
    return bool(name) and all(not c.isalpha() or unicodedata.name(c).startswith('LATIN') for c in name) and not re.search(r'[\t\n|(]', name)


def francais(cc, name, french):
    """Le nom français de Natural Earth, sauf quand il parle d'autre chose que de la ville."""
    if not french or name in VOISINS.get(cc, '').split('|') or re.match(r'(xian|kabupaten|préfecture|ville-préfecture|commune) de ', french, re.I):
        return name
    return french[0].upper() + french[1:]


def variantes(names, *known):
    """Les autres façons d'écrire un nom en lettres latines, sans les codes d'aéroport ni les transcriptions d'autres écritures."""
    out, seen = [], {plain(k) for k in known}
    for n in names:
        if len(n) > 3 and n[0].isupper() and re.fullmatch(r"[A-Za-zÀ-ÿŋŊ’' -]+", n) and not n.isupper() and plain(n) not in seen:
            seen.add(plain(n))
            out.append(n)
    return out


def simplify(points, tol):
    """Douglas-Peucker sans récursion ; garde les extrémités."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        k = math.cos(math.radians((ay + by) / 2)) or 1e-6
        dx, dy = (bx - ax) * k, by - ay
        d2 = dx * dx + dy * dy
        best, at = 0, None
        for i in range(a + 1, b):
            px, py = (points[i][0] - ax) * k, points[i][1] - ay
            t = max(0, min(1, (px * dx + py * dy) / d2)) if d2 else 0
            d = math.hypot(px - t * dx, py - t * dy)
            if d > best:
                best, at = d, i
        if best > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(points, keep) if k]


def pack(points):
    """Centièmes de degré, en différences successives : bien plus court à stocker."""
    out, px, py = [], 0, 0
    for x, y in points:
        x, y = round(x * 100), round(y * 100)
        if out and x == px and y == py:
            continue
        out += [x - px, y - py]
        px, py = x, y
    return out


def rings(shape):
    starts = list(shape.parts) + [len(shape.points)]
    return [shape.points[a:b] for a, b in zip(starts, starts[1:])]


land = []
for shape in shapefile.Reader(str(SRC / 'land50.zip')).iterShapes():
    poly = []
    for ring in rings(shape):
        xs, ys = [p[0] for p in ring], [p[1] for p in ring]
        if (max(xs) - min(xs)) * (max(ys) - min(ys)) < .06:
            continue
        half = len(ring) // 2  # un anneau fermé : deux moitiés, sinon il se réduit à un point
        r = simplify(ring[:half + 1], .07)[:-1] + simplify(ring[half:], .07)
        if len(r) >= 4:
            poly.append(pack(r))
    if poly:
        land.append(poly)
borders = []
for shape in shapefile.Reader(str(SRC / 'b50.zip')).iterShapes():
    borders += [pack(simplify(r, .07)) for r in rings(shape)]
(OUT / 'monde.json').write_text(json.dumps({'terres': land, 'frontieres': borders}, separators=(',', ':')))

fr, autour = {}, {}
for rec in shapefile.Reader(str(SRC / 'places.zip')).iterRecords():
    if rec['GEONAMESID'] and rec['GEONAMESID'] > 0:
        fr[int(rec['GEONAMESID'])] = rec['NAME_FR'].strip()
        autour[int(rec['GEONAMESID'])] = [rec['NAME_' + k].strip() for k in ('EN', *LANGUES.get(rec['ISO_A2'], []))]
world = json.load(open(SRC / 'cities15000.json'))
small = json.load(open(SRC / 'cities500.json'))
cities = {int(k): v for k, v in world.items()}
cities.update({int(k): v for k, v in small.items() if v['countrycode'] in PROCHES})
for key in MORCEAUX:
    del cities[key]
for key, zone in FUSEAUX.items():
    assert cities[key]['timezone'] != zone, 'déjà corrigé à la source'
    cities[key]['timezone'] = zone
zones = sorted({v['timezone'] for v in cities.values()})
index = {z: i for i, z in enumerate(zones)}
by_country, senegal, reste = {}, [], set(COURANTS)


def ajouter(cc, name, lat, lon, pop, zone, alias):
    # Deux noms que la recherche ne distingue pas ne sont écrits qu'une fois.
    unique = {plain(name): name}
    for a in alias:
        unique.setdefault(plain(a), a)
    alias = list(unique.values())[1:]
    assert not re.search(r'[\t\n|]', name) and not re.search(r'[\t\n|]', ''.join(alias))
    row = [name, round(lat * 1000), round(lon * 1000), round(10 * math.log10(max(1, pop))), index[zone]]
    if alias:
        row.append('|'.join(alias))
    by_country.setdefault(cc, []).append((-max(1, pop), row))


for key, v in cities.items():
    # « Ki̇̄rtipur » : quelques noms du Népal portent un point de trop sous l'accent.
    name, cc, alias = unicodedata.normalize('NFC', v['name'].strip().replace('\u0307\u0304', '\u0304')), v['countrycode'], []
    others = {plain(a) for a in v['alternatenames']}
    french = francais(cc, name, fr.get(key, ''))
    if french != name:
        name, alias = french, [name]
    hand = AUSSI.get(cc, {})
    if name in hand and v['population'] > 15000:
        more = hand.pop(name).split('|')
        if more[0][0] == '=':
            more.append(name)
            name = more.pop(0)[1:]
        alias += more
    # Deux sources valent mieux qu'une : un nom local n'est repris que si GeoNames le connaît aussi.
    alias += [n for n in autour.get(key, []) if latin(n) and plain(n) in others]
    if cc in PROCHES:
        if cc == 'SN' and name in COURANTS:
            reste.discard(name)
            name, alias = COURANTS[name], [name, *alias]
        alias += variantes(v['alternatenames'], name, *alias)
    if cc == 'SN':
        senegal.append((name, alias + QUARTIERS.pop(name, []), (v['latitude'], v['longitude']), v['population'], v['timezone']))
        continue
    ajouter(cc, name, v['latitude'], v['longitude'], v['population'], v['timezone'], alias)

# Les villages du Sénégal que GeoNames n'a pas. Un lieu déjà là, sous le même nom ou presque, n'est pas répété : il gagne une orthographe.
ajoutes = 0
for v in json.load(open(SRC / 'senegal.json'))['cities']:
    name, here = v['name'].strip(), (v['latitude'], v['longitude'])
    if name in DOUTEUX or not re.fullmatch(r"[A-Za-zÀ-ÿ0-9’' -]+", name):
        continue
    alias = []
    if name in COURANTS:
        reste.discard(name)
        name, alias = COURANTS[name], [name]
    names = {plain(name)} | {plain(t) for k, t in v['translations'].items() if k in ('fr', 'en', 'wo')}

    def pareil(other):
        n, a, there, *_ = other
        d = dist(here, there)
        mots = sorted((plain(n), plain(name)), key=len)
        return d < 20 and names & {plain(x) for x in (n, *a)} or d < 4 and (mots[1].startswith(mots[0]) or SequenceMatcher(None, *mots).ratio() > .78)

    meme = next(filter(pareil, senegal), None)
    if meme:
        if plain(name) not in {plain(x) for x in (meme[0], *meme[1])}:
            meme[1].append(name)
        continue
    alias += variantes((t for k, t in v['translations'].items() if k in ('fr', 'en', 'wo')), name, *alias) + QUARTIERS.pop(name, [])
    senegal.append((name, alias, here, v.get('population') or 0, 'Africa/Dakar'))
    ajoutes += 1
# Les communes que ni l'une ni l'autre ne connaît.
communes = [x.split('\t') for x in (OUT / 'communes.tsv').read_text(encoding='utf-8').splitlines() if x[0] != '#']
for name, lat, lon, _, *alias in communes:
    here = float(lat), float(lon)
    deja = [n for n, a, there, *_ in senegal if dist(here, there) < 10 and plain(name) in {plain(x) for x in (n, *a)}]
    assert not deja, (name, deja)
    senegal.append((name, alias[0].split('|') if alias else [], here, 0, 'Africa/Dakar'))
for name, alias, here, pop, zone in senegal:
    ajouter('SN', name, *here, pop, zone, alias)
assert not reste and not QUARTIERS and not any(AUSSI.values()), (reste, QUARTIERS, AUSSI)
pays = {c: '\n'.join('\t'.join(map(str, r)) for _, r in sorted(rows)) for c, rows in sorted(by_country.items())}
(OUT / 'lieux.json').write_text(json.dumps({'fuseaux': zones, 'pays': pays}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

coef = []
for line in (SRC / 'WMM.COF').read_text().splitlines()[1:]:
    part = line.split()
    if len(part) != 6:
        break
    n, m, *v = part
    assert int(n) * (int(n) + 1) // 2 + int(m) - 1 == len(coef)
    coef.append([float(x) for x in v])
assert len(coef) == 90
head = (SRC / 'WMM.COF').read_text().split()[:2]
(OUT / 'aimant.js').write_text(
    '/* World Magnetic Model ' + head[1] + ' (NOAA NCEI et British Geological Survey, domaine public).\n'
    '   Coefficients g, h, et leur variation annuelle, dans l\'ordre (n, m). Généré par donnees.py. */\n'
    'const QiblaAimant={epoch:' + head[0] + ',fin:' + str(float(head[0]) + 5) + ',c:' + json.dumps(coef, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']') + '};\n'
    "if(typeof module!=='undefined')module.exports=QiblaAimant;\n")
print(len(land), 'terres,', sum(len(r) // 2 for p in land for r in p), 'points;', len(borders), 'frontières,', sum(len(b) // 2 for b in borders), 'points;', sum(map(len, by_country.values())), 'lieux, dont', ajoutes, 'villages et', len(communes), 'communes ajoutés,', len(zones), 'fuseaux')
