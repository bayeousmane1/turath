"""Prépare les données hors connexion de la Qibla. À relancer seulement pour les mettre à jour.

Usage : python3 donnees.py <dossier des sources>
Sources attendues (voir SOURCES.md) :
  land50.zip, b50.zip, places.zip   Natural Earth, domaine public
  cities15000.json, cities500.json  GeoNames, CC BY 4.0
  senegal.json                      localités du Sénégal d'après Wikidata, CC0 (data.json du paquet @geomelon/senegal 1.0.0)
  WMM.COF                           World Magnetic Model 2025, NOAA/BGS, domaine public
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
# Les quartiers et les communes que l'on cherche par leur nom : ils mènent à leur ville, dont ils ont les heures.
QUARTIERS = {
    'Dakar': ['Almadies', 'Amitié', 'Biscuiterie', 'Cambérène', 'Colobane', 'Dieuppeul', 'Derklé', 'Fann', 'Fass', 'Gorée', 'Grand Dakar', 'Grand Yoff',
              'Gueule Tapée', 'Hann Bel-Air', 'HLM', 'Mermoz', 'Ngor', 'Ouakam', 'Parcelles Assainies', 'Patte d’Oie', 'Plateau', 'Point E',
              'Sacré-Cœur', 'Sicap Liberté', 'Yoff'],
    'Pikine': ['Dalifort', 'Diamaguène', 'Djidah Thiaroye Kao', 'Guinaw Rail', 'Mbao', 'Sicap Mbao', 'Thiaroye Gare', 'Thiaroye sur Mer', 'Tivaouane Diacksao'],
    'Guédiawaye': ['Golf Sud', 'Ndiarème Limamoulaye', 'Sam Notaire', 'Wakhinane Nimzatt'],
    'Kaolack': ['Léona Niassène', 'Médina Baye'],
    'Touba': ['Touba Mosquée'],
    'Niaga Peul': ['Tivaouane Peulh']}

# Les deux villes saintes, sous leurs autres noms.
AUSSI = {'Médine': ['Medina', 'Madina'], 'La Mecque': ['Mecca', 'Mekka']}
# Écartés : leur position contredit la région que la même source leur donne (de 28 à 468 km de trop).
DOUTEUX = {'Ali Gane', 'Aïnoumal', 'Bani Israël', 'Diabougou', "N'Digane", 'Ndiayene Bagana', 'Niéré', 'Ouro Molo', 'Syllacounda'}


def plain(text):
    """La même mise à plat que QiblaCore.plain : ce que la recherche compare."""
    text = ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c)).lower()
    return re.sub(r'\s+', ' ', re.sub(r"[’'`ʼ-]", ' ', text)).strip()


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * math.cos(math.radians(a[0])))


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

fr, big = {}, {}
for rec in shapefile.Reader(str(SRC / 'places.zip')).iterRecords():
    if rec['GEONAMESID'] and rec['GEONAMESID'] > 0:
        fr[int(rec['GEONAMESID'])] = rec['NAME_FR'].strip()
world = json.load(open(SRC / 'cities15000.json'))
small = json.load(open(SRC / 'cities500.json'))
cities = {int(k): v for k, v in world.items()}
cities.update({int(k): v for k, v in small.items() if v['countrycode'] in PROCHES})
zones = sorted({v['timezone'] for v in cities.values()})
index = {z: i for i, z in enumerate(zones)}
by_country, senegal, reste = {}, [], set(COURANTS)


def ajouter(cc, name, lat, lon, pop, zone, alias):
    assert not re.search(r'[\t\n|]', name) and not re.search(r'[\t\n|]', ''.join(alias))
    row = [name, round(lat * 1000), round(lon * 1000), round(10 * math.log10(max(1, pop))), index[zone]]
    if alias:
        row.append('|'.join(alias))
    by_country.setdefault(cc, []).append((-max(1, pop), row))


for key, v in cities.items():
    name, cc, alias = v['name'].strip(), v['countrycode'], []
    french = fr.get(key, '')
    if french and french != name:
        name, alias = french, [name]
    if cc in PROCHES:
        if cc == 'SN' and name in COURANTS:
            reste.discard(name)
            name, alias = COURANTS[name], [name, *alias]
        alias += variantes(v['alternatenames'], name, *alias)
    if cc == 'SN':
        senegal.append((name, alias + QUARTIERS.pop(name, []), (v['latitude'], v['longitude']), v['population'], v['timezone']))
        continue
    if cc == 'SA':
        alias += AUSSI.pop(name, [])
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
for name, alias, here, pop, zone in senegal:
    ajouter('SN', name, *here, pop, zone, alias)
assert not reste and not QUARTIERS and not AUSSI, (reste, QUARTIERS, AUSSI)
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
print(len(land), 'terres,', sum(len(r) // 2 for p in land for r in p), 'points;', len(borders), 'frontières,', sum(len(b) // 2 for b in borders), 'points;', sum(map(len, by_country.values())), 'lieux, dont', ajoutes, 'villages ajoutés,', len(zones), 'fuseaux')
