"""Prépare les données hors connexion de la Qibla. À relancer seulement pour les mettre à jour.

Usage : python3 donnees.py <dossier des sources>
Sources attendues (voir SOURCES.md) :
  land50.zip, b50.zip, places.zip   Natural Earth, domaine public
  cities15000.json, cities500.json  GeoNames, CC BY 4.0
  WMM.COF                           World Magnetic Model 2025, NOAA/BGS, domaine public
"""
from pathlib import Path
import json
import math
import sys

import shapefile

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent
# Pays où les petites localités comptent le plus pour les lecteurs de TURÂTH.
PROCHES = {'SN', 'GM', 'MR', 'ML', 'GN', 'GW'}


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
by_country = {}
for key, v in cities.items():
    name, alias = v['name'].strip(), ''
    french = fr.get(key, '')
    if french and french != name:
        name, alias = french, name
    assert '\t' not in name + alias and '\n' not in name + alias
    pop = max(1, v['population'])
    row = [name, round(v['latitude'] * 1000), round(v['longitude'] * 1000), round(10 * math.log10(pop)), index[v['timezone']]]
    if alias:
        row.append(alias)
    by_country.setdefault(v['countrycode'], []).append((-pop, row))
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
print(len(land), 'terres,', sum(len(r) // 2 for p in land for r in p), 'points;', len(borders), 'frontières,', sum(len(b) // 2 for b in borders), 'points;', len(cities), 'lieux,', len(zones), 'fuseaux')
