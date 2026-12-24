"""Transforme les livrets scannés (un ZIP de pages préparées et relevées) en livrets lisibles par l'application.

  python3 paquet.py <dossier de sortie> <zip> [<zip>…] [numéros des juz à refaire]

Chaque numéro de verset entouré sur la page est relié à un verset du Coran, puis vérifié de trois façons indépendantes :
le premier et le dernier numéro relevés à l'œil sur chaque page, les bandeaux de titre, et la longueur du texte entre deux cercles.
Les images ne sont jamais versées dans le dépôt public : les droits de l'édition ne lui appartiennent pas."""
import csv
import hashlib
import io
import json
import re
import sys
import unicodedata
import zipfile
from difflib import SequenceMatcher
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import page

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[2]
BORNES = json.loads((ICI.parent / 'kamil' / 'bornes.json').read_text(encoding='utf-8'))
LARGEUR, LIGNES = 1600, 11
COMPTES = (('h', 'hafs'), ('w', 'warsh'))
# Reports d'encre relevés à l'œil, au milieu d'un texte lui-même un peu gris : centre (x, y) sur la page reçue, et demi-largeurs si besoin.
REPORTS = {
    (1, 20): [(324, 166, 160, 18), (200, 163, 60, 30)], (1, 22): [(355, 230), (357, 306), (188, 156, 60, 30)], (1, 36): [(251, 121, 120, 60)],
    (1, 38): [(273, 263)], (3, 18): [(1074, 232)], (5, 35): [(475, 255, 60, 100), (476, 330, 60, 60), (646, 755), (626, 571)], (5, 36): [(847, 225)]}
TACHE = 90  # force d'une tache, sur 255
FATIHA = 'w'  # l'édition numérote al-Fâtiḥa comme à Médine (le premier cercle suit « al-ʿâlamîn »), et les autres sourates comme à Koufa
CHIFFRES = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')


# ---------- Texte de référence ----------
def versets():
    """Le texte des deux comptes (h : Koufa, w : Médine), verset par verset, tel que l'application le lit déjà."""
    out = {}
    for r, nom in COMPTES:
        V = [v for i in range(1, 61) for v in (RACINE / f'docs/k/t/{r}{i:02}.txt').read_text(encoding='utf-8').splitlines()]
        k = np.cumsum([0] + BORNES[nom]['counts'])
        assert k[-1] == len(V)
        out[r] = [V[a:b] for a, b in zip(k, k[1:])]
    return out


def textes():
    """Le nombre de lettres écrites de chaque verset : sa longueur sur la page."""
    return {r: [[len(re.findall(r'[\u0621-\u064a\u066e-\u06d3\u06d5\u06ee\u06ef\u06fa-\u06ff]', v)) for v in S] for S in L] for r, L in versets().items()}


def squelette(mot):
    """Les seules lettres communes aux deux écritures : sans voyelles, sans alif, sans hamza ni points."""
    m = ''.join(c for c in unicodedata.normalize('NFD', mot) if 'LETTER' in unicodedata.name(c, '') and not unicodedata.combining(c))
    return re.sub('[اأإآٱءئؤىيےٮۦۥو]', '', m).translate(str.maketrans('ةڢڧڨکڪ', 'هفققكك'))


def correspondances():
    """Pour chaque verset d'un compte, le premier et le dernier verset de l'autre compte qui portent les mêmes mots.
    Les deux textes sont alignés mot à mot : c'est exact, là où une proportion de longueur se tromperait d'un verset."""
    out = {'h': [], 'w': []}
    for H, W in zip(*(versets()[r] for r in 'hw')):
        L, bornes = [], []
        for V in (H, W):
            mots = [[q for q in map(squelette, v.split()) if q] or ['·'] for v in V]
            bornes.append(np.cumsum([0] + [len(m) for m in mots]))
            L.append([x for m in mots for x in m])
        blocs = SequenceMatcher(None, L[1], L[0], autojunk=False).get_matching_blocks()
        xs, ys = [0], [0]
        for a, b, n in blocs:
            for x, y in ((a, b), (a + n, b + n)):
                if x > xs[-1]:
                    xs.append(x)
                    ys.append(max(y, ys[-1]))
        ys[-1] = len(L[0])
        h, w = bornes[0].astype(float), np.interp(bornes[1], xs, ys)
        for r, x, y in (('w', w, h), ('h', h, w)):
            t = []
            for a, b in zip(x, x[1:]):
                q = [i + 1 for i in range(len(y) - 1) if min(y[i + 1], b) - max(y[i], a) > .6]
                t.append([q[0], q[-1]])
            out[r].append(t)
    return out


# ---------- Quel verset dans quel cercle ----------
def place(v, counts):
    s = 0
    while v > counts[s]:
        v -= counts[s]
        s += 1
    return s + 1, v


def longueurs(P):
    """Longueur de texte (en largeurs de page) avant chaque cercle, à travers les pages, sans les titres ni les basmalas."""
    out, reste = [], 0.
    for p in P:
        larg = p['dedans'][2] - p['dedans'][0]
        i = 0
        for k, (y0, y1, x0, x1, *_) in enumerate(p['lignes']):
            droite = x1
            while i < len(p['cercles']) and p['cercles'][i][4] == k:
                c = p['cercles'][i]
                out.append(reste + max(0, droite - c[0] - c[2]) / larg)
                droite, reste = c[0], 0.
                i += 1
            if not p['lignes'][k][4]:
                reste += max(0, droite - x0) / larg
    return out


def groupes(P, j, C):
    """Le nombre de cercles de chaque sourate du livret (un titre sépare toujours deux sourates), et où le juz peut commencer :
    Hafs et Warsh n'ouvrent pas toujours un juz au même verset, et ce début peut s'écrire dans l'un ou l'autre compte."""
    G = [0]
    for p in P:
        if p['rang'] in page.OUVERTURES:
            G.append(0)
        suite = sorted([(b[1], 0) for b in p['titres']] + [(c[1], 1) for c in p['cercles']])
        for _, cercle in suite:
            if cercle:
                G[-1] += 1
            else:
                G.append(0)
    debut = set()
    for r, nom in COMPTES:
        s, a = place(BORNES[nom]['juz'][j - 1], BORNES[nom]['counts'])
        debut |= {(s, a), (s, C[r][s - 1][a - 1][0])}
    if not G[0]:  # le livret s'ouvre sur un titre
        G = G[1:]
    return G, debut


def attribuer(P, mes, T, C, j):
    """Relie chaque cercle à (sourate, numéro imprimé, compte). Les bandeaux donnent les sourates, la suite des cercles donne les numéros.
    Pour chaque sourate, le compte (Koufa ou Médine) est celui qui s'accorde avec le nombre de cercles, les numéros relevés et les longueurs."""
    G, debut = groupes(P, j, C)
    lu, i = {}, 0
    for p in P:
        c = len(p['cercles'])
        if c and p['premier']:
            lu[i] = p['premier']
        if c and p['dernier']:
            lu[i + c - 1] = p['dernier']
        i += c
    n = len(mes)
    fin, best = None, np.inf
    for s0, a0 in debut:
        S, cout, i, comptes = [], 0., 0, []
        t = [v for x in T['h'][s0 - 1:] for v in x][a0 - 1:a0 - 1 + n]
        k = float(np.sum(mes[:len(t)]) / max(1, np.sum(t)))
        for g, m in enumerate(G):
            s, a = (s0, a0) if g == 0 else (s0 + g, 1)
            choix = []
            for r in 'hw':
                if s > 114 or m > len(T[r][s - 1]) - a + 1 or s == 1 and r != FATIHA:
                    continue
                L = T[r][s - 1]
                v = np.array(L[a - 1:a - 1 + m], float) * k
                e = np.minimum(np.abs(np.array(mes[i:i + m]) - v), 1.5).sum()
                e += sum(4 for x in range(i, i + m) if x in lu and lu[x] != a + x - i)
                e += 50 * (g < len(G) - 1 and a + m - 1 != len(L))  # une sourate suivie d'un autre titre est complète
                e += 3 * (r == 'w')  # à égalité, le compte de l'édition
                choix.append((e, r))
            if not choix:
                cout = np.inf
                break
            e, r = min(choix)
            comptes.append((s, r, round(max(c[0] for c in choix) - e, 1) if len(choix) > 1 else '-'))
            cout += e
            S += [(s, a + x, r) for x in range(m)]
            i += m
        if cout < best:
            best, fin = cout, (S, comptes)
    assert fin, f'juz {j} : les cercles ne forment aucune suite de versets, groupes {G}'
    S, comptes = fin
    t = np.array([T[r][s - 1][a - 1] for s, a, r in S], float)
    k = np.median(np.array(mes) / t)
    return S, np.array(mes) - t * k, comptes


# ---------- Livret ----------
def lire(zips):
    livrets = {}
    for f in zips:
        z = zipfile.ZipFile(f)
        assert z.testzip() is None, f
        noms = {n.rsplit('/', 1)[-1]: n for n in z.namelist()}
        R = {r['fichier']: r for r in csv.DictReader(io.StringIO(z.read(noms['releve.csv']).decode('utf-8-sig')), delimiter=';')}
        for j, P in json.loads(z.read(noms['manifeste.json']))['juz'].items():
            pages = []
            for p in P:
                r = R[p['fichier']]
                v = {k: r[k].strip().translate(CHIFFRES) for k in ('page', 'premier', 'dernier')}
                pages.append(dict(p, remarque=r.get('remarque', ''), octets=z.read(noms[p['fichier']]), **{k: int(x) if x.isdigit() else None for k, x in v.items()}))
            livrets[int(j)] = {'pages': pages, 'couverture': z.read(noms[f'{int(j):02}.jpg'])}
    return livrets


def encoder(gris, dedans=None, reports=()):
    """L'encre seule sur fond transparent : l'application lui donne sa couleur, et l'écran adoucit les bords.
    Le seuil suit la force de l'encre tout autour, car quelques mots du livre sont imprimés très pâles : un seuil fixe les effacerait.
    Rien n'est redessiné, chaque point vient de la page. Une tache pâle au milieu d'un texte franc reste pâle."""
    H = round(LARGEUR * gris.shape[0] / gris.shape[1])
    d = np.clip(255 - cv2.resize(gris, (LARGEUR, H), interpolation=cv2.INTER_CUBIC).astype(np.float32), 0, 255)
    flou = lambda v, n: cv2.GaussianBlur(v, (0, 0), n)
    doux = flou(d, 1.1)
    poids = np.clip((doux - 25) / 40, 0, 1)
    force = flou(doux * poids, 11) / (flou(poids, 11) + 1e-3)
    pale = np.clip((150 - force) / 50, 0, 1)  # encre franche : bords nets ; encre pâle : le grain de l'impression est comblé
    encre = (flou(d, .75) * (1 - pale) + doux * pale > np.maximum(force / 2, 38)).astype('uint8')
    # Les points de poussière isolés, bien plus petits que le plus petit signe.
    n, lab, st, _ = cv2.connectedComponentsWithStats(encre)
    petit = (st[:, 4] <= 14) & (st[:, 2] <= 5) & (st[:, 3] <= 5)
    seul = np.bincount(lab[(cv2.dilate(encre * ~petit[lab], np.ones((15, 15), 'uint8')) > 0) & petit[lab]], minlength=n) == 0
    encre[(petit & seul)[lab]] = 0
    # Dans un texte bien noir, une encre pâle vient d'ailleurs : report de la page d'en face, pli, salissure. Elle reste pâle, comme dans le livre.
    # Là où tout le texte est imprimé pâle, elle est encrée comme le reste. Les reports relevés à l'œil sont traités comme des taches dans tous les cas.
    f = LARGEUR / gris.shape[1]
    k = encre > 0
    ref = np.percentile(doux[doux > 60], 70) if k.any() else 255
    pic = cv2.dilate(np.where(k, flou(d, 1.5), 0).astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    coeur = cv2.erode((doux > .62 * ref).astype('uint8'), np.ones((3, 3), 'uint8')).astype(np.float32)
    petit = lambda v: cv2.GaussianBlur(cv2.resize(v, (LARGEUR // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 9)
    noir = cv2.resize(petit(coeur * (d >= 248)) / (petit(coeur) + 1e-4), (LARGEUR, H), interpolation=cv2.INTER_LINEAR)
    texte = np.zeros(k.shape, bool)  # le texte seulement : ni le cadre, ni les titres, ni les pages ornées
    x0, y0, x1, y1 = (round(v * f) for v in dedans or (0, 0, 0, 0))
    texte[y0:y1, x0:x1] = True
    # Un trait vraiment noir, même très fin, a toujours un cœur noir ; un report est gris jusqu'au centre.
    franc = cv2.dilate(flou((d >= 248).astype(np.float32), 1), np.ones((7, 7), 'uint8'))
    tache = k & texte & (noir > .55) & (pic < ref * (.52 + .24 * np.clip((noir - .62) / .25, 0, 1))) & (franc < .5)
    for x, y, *t in reports:
        l, h = t or (105, 85)
        q = np.s_[max(0, round((y - h) * f)):round((y + h) * f), max(0, round((x - l) * f)):round((x + l) * f)]
        tache[q] = k[q] & ((pic[q] < .55 * ref) | (pic[q] < .8 * ref) & (franc[q] < .4))
    tache = k & (flou(tache.astype(np.float32), 3.5) > .5 * flou(k.astype(np.float32), 3.5))  # un trait reste d'un seul tenant
    # Une fine queue de lettre est pâle elle aussi : une petite zone qui touche un trait noir appartient à ce trait.
    n, lab = cv2.connectedComponents(cv2.dilate(tache.astype('uint8'), np.ones((7, 7), 'uint8')))
    aire = np.bincount(lab[tache], minlength=n)
    touche = np.bincount(lab[k & ~tache], minlength=n) > 0
    tache &= ~((aire < 40) | touche & (aire < 190))[lab]
    alpha = np.where(k, np.where(tache, TACHE, 255), 0).astype('uint8')
    r = Image.new('RGBA', (LARGEUR, H))
    r.putalpha(Image.fromarray(alpha))
    b = io.BytesIO()
    r.save(b, 'WEBP', lossless=True, quality=80, method=4)
    return b.getvalue(), encre


def perdus(gris, encre, c):
    """Les signes de la page (points, voyelles), même pâles, qui n'auraient laissé aucune encre dans l'image finale."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((gris < 200).astype('uint8'))
    reste = cv2.resize(encre, gris.shape[::-1], interpolation=cv2.INTER_NEAREST) > 0
    garde = np.bincount(lab[reste], minlength=n) > 0
    return [b.tolist() for b, a, ok in zip(st[:, :4], st[:, 4], garde) if not ok and a >= 16 and b[0] > c[0] and b[1] > c[1] and b[0] + b[2] < c[2] and b[1] + b[3] < c[3]]


def mesurer(p):
    """Tout ce qui se mesure sur une seule page (une tâche par page)."""
    gris = np.asarray(Image.open(io.BytesIO(p['octets'])).convert('L'))
    noir = gris < 128
    p = dict(p, titres=[], lignes=[], cercles=[], marques=[], appui=1.)
    if p['texte']:
        p['cadre_px'], p['appui'] = page.cadrer(gris, p['cadre_px'])
        p['dedans'] = page.interieur(noir, p['cadre_px'])
        pas = (p['dedans'][3] - p['dedans'][1]) / LIGNES * .97
        orne = page.ORNEES.get(p['rang'])
        if orne:
            p['dedans'] = [round(q * v) for q, v in zip(orne, gris.shape[::-1] * 2)]
        else:
            p['titres'] = page.bandeaux(noir, p['dedans'])
        p['contour'] = page.contour(noir, p['dedans'])
        blocs = page.lignes(noir, p['dedans'], p['titres'], pas)
        p['lignes'] = [[*l, 0] for b in blocs for l in b]
        for c, blanc, encre, x, y, r in sorted(page.surs(page.anneaux(gris, p['dedans'], p['titres'])), key=lambda a: a[4]):
            k = next((i for i, l in enumerate(p['lignes']) if l[0] <= y < l[1]), None)
            if k is None:
                k = int(np.argmin([abs((l[0] + l[1]) / 2 - y) for l in p['lignes']]))
            p['cercles'].append([round(x - r), round(y - r), round(2 * r), round(2 * r), k])
        p['cercles'].sort(key=lambda c: (c[4], -c[0]))
        p['marques'] = page.marques(noir, p['cadre_px'])
        sale = page.poussieres(gris < 200, p['cadre_px'])
        p['sale'] = int(sale.sum())
        if p['sale']:
            gris = np.where(cv2.dilate(sale.astype('uint8'), np.ones((5, 5), 'uint8')) > 0, 255, gris).astype('uint8')
    else:
        p['dedans'], p['contour'] = p['cadre_px'], []  # une page de titre : tout est ornement
    p['image'], encre = encoder(gris, p['texte'] and p['dedans'], REPORTS.get(p['rang'], ()))
    p['H'], p['large'] = encre.shape[0], gris.shape[1]
    p['trous'] = perdus(gris, encre, p['dedans']) if p['texte'] else []
    return p


def basmalas(P):
    """La ligne qui suit un bandeau est la basmala, sauf pour at-Tawba. Sur les pages ornées, c'est la première ligne des sourates 1 et 2."""
    s = P[0].get('sourate', 1)
    ouvert = False
    for p in P:
        if p['rang'] in page.OUVERTURES:
            p['lignes'][0][4] = 1
        t = [b[1] for b in p['titres']]
        for l in p['lignes']:
            while t and t[0] < l[0]:
                t.pop(0)
                s += 1
                ouvert = s != 9
            if ouvert:
                l[4], ouvert = 1, False
        for _ in t:
            s += 1
            ouvert = s != 9


def livret(j, l, T, C, dit, taches=map):
    P = [p for p in l['pages'] if not re.search('couverture', p['remarque'])]
    s0 = place(BORNES['hafs']['juz'][j - 1], BORNES['hafs']['counts'])
    for i, p in enumerate(P):
        p['rang'], p['texte'] = (j, int(p['fichier'][3:6])), bool(p['premier'] or p['page'])
    # Numéros de page : la suite l'emporte sur un numéro mal lu.
    d = [p['page'] - i for i, p in enumerate(P) if p['page']]
    pied = max(set(d), key=d.count)
    P = list(taches(mesurer, P))
    for i, p in enumerate(P):
        if p['page'] and p['page'] - i != pied:
            dit(f"   page {p['fichier']} : numéro lu {p['page']}, retenu {i + pied}")
            p['page'] = i + pied
    P[0]['sourate'] = s0[0] - (s0[1] == 1 and j > 1)
    basmalas(P)
    n = sum(len(p['cercles']) for p in P)
    mes = longueurs(P)
    S, ecart, comptes = attribuer(P, mes, T, C, j)
    # Chaque page doit retrouver les numéros relevés à la lecture.
    i, bad = 0, []
    for p in P:
        c = len(p['cercles'])
        p['v'] = S[i:i + c]
        if (p['premier'] or p['dernier']) and (not c or p['premier'] != p['v'][0][1] or p['dernier'] != p['v'][-1][1]):
            bad.append(f"{p['fichier']} : lu {p['premier']}–{p['dernier']}, attribué {p['v'][0][1] if c else '?'}–{p['v'][-1][1] if c else '?'} ({c} cercles)")
        i += c
    ou = [(p['fichier'], v) for p in P for v in p['v']]
    signe, ecart = ecart, np.abs(ecart)
    loin = (ecart > .45) & (ecart > .2 * np.array(mes))
    dit(f"juz {j} : {len(P)} pages, {n} versets, de {S[0][0]}:{S[0][1]} à {S[-1][0]}:{S[-1][1]} ; comptes {' '.join(f'{s}{r}({e})' for s, r, e in comptes)}")
    dit(f'   relevé : {len(bad)} page(s) en désaccord sur {sum(p['texte'] for p in P)} ; longueurs : écart médian {np.median(ecart):.2f} ligne, {int(loin.sum())} à voir')
    for b in bad[:8]:
        dit('   relevé   ' + b)
    for k in np.flatnonzero(loin):
        dit(f'   longueur {ou[k][0]} verset {ou[k][1][0]}:{ou[k][1][1]}, {mes[k]:.2f} ligne au lieu de {mes[k] - signe[k]:.2f}')
    for p in P:
        if p['appui'] < .75:
            dit(f"   cadre    {p['fichier']} : appui {p['appui']:.2f}")
        nl = len(p['lignes']) + 2 * len(p['titres'])
        if p['texte'] and p['rang'] not in page.ORNEES and nl != LIGNES:
            dit(f"   lignes   {p['fichier']} : {len(p['lignes'])} et {len(p['titres'])} bandeau(x)")
        for t in p['trous'][:2]:
            dit(f"   signe effacé {p['fichier']} : {t}")
    corps, fiches = [], []
    for p in P:
        f = LARGEUR / p['large']
        z = lambda b: [round(v * f) for v in b]
        V = []
        for c, (s, a, r) in zip(p['cercles'], p['v']):
            autre = C[r][s - 1][a - 1]
            V.append([*z(c[:4]), s, a, *([a, a] if r == 'h' else autre), *([a, a] if r == 'w' else autre), c[4]])
        fiches.append({'n': p['page'], 'o': len(p['image']), 'c': z(p['cadre_px']), 'd': z(p['dedans']), 'b': [round(q * f) for xy in p['contour'] for q in xy],
                       'l': [[*z(q[:4]), q[4]] for q in p['lignes']], 't': [z(b) for b in p['titres']], 'v': V, 'm': [z(m) for m in p['marques']]})
        corps.append(p['image'])
    corps = b''.join(corps)
    return {'v': 1, 'juz': j, 'L': LARGEUR, 'H': int(np.median([p['H'] for p in P])), 'sha256': hashlib.sha256(corps).hexdigest(), 'pages': fiches}, corps


def main():
    out, zips = Path(sys.argv[1]), [a for a in sys.argv[2:] if not a.isdigit()]
    seuls = {int(a) for a in sys.argv[2:] if a.isdigit()}
    out.mkdir(parents=True, exist_ok=True)
    T, C, livrets = textes(), correspondances(), lire(zips)
    with Pool() as taches:
        for j in sorted(seuls & set(livrets) if seuls else livrets):
            meta, corps = livret(j, livrets[j], T, C, print, lambda f, L: taches.map(f, L, chunksize=2))
            c = Image.open(io.BytesIO(livrets[j]['couverture'])).convert('RGB')
            c.thumbnail((360, 520))
            b = io.BytesIO()
            c.save(b, 'WEBP', quality=60, method=6)
            meta['couverture'] = '#%02x%02x%02x' % tuple(int(v) for v in np.median(np.asarray(c).reshape(-1, 3), 0))
            nom = out / f'mushaf-warsh-{j:02}.zip'
            with zipfile.ZipFile(nom, 'w', zipfile.ZIP_STORED) as z:
                for q, data in ((f'{j:02}.json', json.dumps(meta, separators=(',', ':')).encode()), (f'{j:02}.pages', corps), (f'{j:02}.webp', b.getvalue())):
                    z.writestr(zipfile.ZipInfo(q, (2026, 1, 1, 0, 0, 0)), data)
            print(f'   {nom.name} : {nom.stat().st_size / 1e6:.2f} Mo', flush=True)


if __name__ == '__main__':
    main()
