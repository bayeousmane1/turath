"""Transforme les livrets scannés (un ZIP de pages redressées et blanchies) en livrets lisibles par l'application.

  python3 paquet.py <dossier de sortie> <zip> [<zip>…] [numéros des juz à refaire]

Aucun relevé fait à la main n'est nécessaire. Chaque numéro de verset entouré est relié à un verset du Coran, puis vérifié de quatre façons
indépendantes : les chiffres lus dans le cercle, les bandeaux de titre, la longueur du texte entre deux cercles, et le verset qui ferme le juz.
Les images ne sont jamais versées dans le dépôt public : les droits de l'édition ne lui appartiennent pas."""
import hashlib
import io
import json
import re
import sys
import unicodedata
import zipfile
from difflib import SequenceMatcher
from itertools import combinations
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import chiffres
import page

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[2]
BORNES = json.loads((ICI.parent / 'kamil' / 'bornes.json').read_text(encoding='utf-8'))
LARGEUR, LIGNES = 1600, 11
COMPTES = (('h', 'hafs'), ('w', 'warsh'))
# Reports d'encre relevés à l'œil, au milieu d'un texte lui-même un peu gris : centre (x, y) sur la page reçue, et demi-largeurs si besoin.
REPORTS = {
    (1, 20): [(324, 166, 160, 18), (200, 163, 60, 30)], (1, 22): [(355, 230), (357, 306), (188, 156, 60, 30)], (1, 36): [(251, 121, 120, 60)],
    (1, 38): [(273, 263)], (3, 18): [(1074, 232)], (5, 35): [(475, 255, 60, 100), (476, 330, 60, 60), (646, 755), (626, 571)], (5, 36): [(847, 225)],
    (11, 16): [(635, 204, 17, 6)], (11, 44): [(238, 179, 30, 18)], (13, 12): [(770, 152, 48, 6), (785, 205, 37, 19)], (15, 41): [(335, 125, 105, 60)],
    (17, 16): [(812, 800, 22, 20)], (18, 6): [(470, 1738, 40, 45)], (22, 33): [(1157, 277, 14, 14), (1055, 255, 12, 12), (1118, 253, 14, 10)],
    (23, 8): [(842, 205, 32, 35)], (23, 9): [(572, 207, 48, 8), (552, 223, 27, 9)], (24, 31): [(452, 1668, 85, 52)],
    (25, 41): [(480, 145, 95, 32), (425, 190, 32, 20)]}
# L'inverse, relevé à l'œil aussi : des signes du texte imprimés si pâles ou si usés qu'ils passeraient pour une tache. Même notation.
LETTRES = {
    (1, 27): [(151, 1081, 26, 18)], (3, 9): [(402, 1940, 35, 44)], (3, 23): [(411, 592, 26, 61)], (3, 30): [(733, 1761, 52, 52)], (3, 31): [(612, 1737, 35, 26)],
    (3, 34): [(480, 1736, 18, 18)], (4, 6): [(738, 1705, 35, 52)], (6, 15): [(1172, 1586, 61, 35)], (7, 17): [(1147, 1935, 52, 52)], (8, 16): [(1172, 1138, 57, 385)],
    (12, 11): [(407, 1548, 25, 25), (465, 1573, 35, 22)], (13, 24): [(455, 540, 105, 65)], (13, 41): [(627, 1138, 18, 25)], (13, 44): [(1155, 303, 22, 28)],
    (13, 45): [(731, 499, 20, 20)], (14, 8): [(731, 1035, 18, 50)], (14, 9): [(437, 1447, 25, 20), (481, 1520, 15, 20)], (14, 10): [(968, 1470, 25, 45)],
    (15, 26): [(428, 568, 30, 18)], (16, 11): [(850, 733, 330, 14)], (16, 26): [(499, 487, 14, 35)],
    (19, 14): [(270, 1585, 90, 115), (707, 1235, 20, 35), (747, 1335, 22, 45), (1110, 1520, 40, 50), (747, 1590, 45, 20)], (19, 31): [(962, 1513, 20, 22)],
    (20, 2): [(412, 1128, 18, 45), (609, 1185, 30, 30), (609, 1382, 35, 18)], (20, 13): [(1165, 1312, 30, 40)], (21, 4): [(591, 219, 22, 22)],
    (21, 5): [(735, 258, 35, 35)], (21, 8): [(539, 1939, 14, 22)], (21, 11): [(432, 1562, 100, 38)], (21, 20): [(326, 654, 22, 20)],
    (24, 5): [(355, 1473, 25, 18), (441, 1492, 15, 15)], (25, 7): [(257, 761, 35, 22)], (25, 38): [(879, 865, 20, 22)],
    (26, 14): [(1141, 1386, 15, 40), (1118, 1530, 45, 45)], (27, 2): [(894, 1401, 14, 20)], (27, 9): [(1117, 1624, 18, 45)], (28, 2): [(1006, 577, 14, 40)],
    (28, 4): [(847, 1736, 14, 30)], (28, 10): [(695, 822, 22, 25)], (29, 25): [(515, 478, 60, 35)], (30, 7): [(1190, 460, 115, 205)], (30, 47): [(1131, 249, 25, 25)]}
# La saleté de la vitre du scanner (page.vitre) : sa place sur chaque page où elle se voit, relevée par ressemblance puis vérifiée une à une.
VITRE = {(int(j), int(n)): q for j, v in json.loads((ICI / 'vitre.json').read_text(encoding='utf-8')).items() for n, q in v.items()}
# Frises qui remplissent le bas d'une page avant un titre, sans le filet droit des autres : même effet qu'un bandeau.
FRISES = {(26, 11): (1790, 1939)}
# Cercles que le livre imprime par erreur au milieu d'un verset : ils restent sur la page, mais ne ferment aucun verset.
EN_TROP = {(24, 16): [(998, 588)]}
# Numéros faux dans le livre lui-même : le verset, et ce que son cercle porte. L'application le signale au lecteur.
FAUTES = {(3, 56): 65, (25, 77): 78, (40, 24): 25, (40, 25): 26, (40, 26): 27, (40, 27): 28}
# Pages qui suivent la dernière sourate, et ce qui commence à chacune. Elles se lisent, mais ne portent aucun verset.
ANNEXES = {30: ((49, 'cloture'), (53, 'notice'), (54, 'index'))}
TACHE = 90  # force d'une tache, sur 255
FATIHA = 'w'  # l'édition numérote al-Fâtiḥa comme à Médine (le premier cercle suit « al-ʿâlamîn »), et les autres sourates comme à Koufa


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
    page_pleine = float(np.median([p['dedans'][2] - p['dedans'][0] for p in P if p['texte'] and not p['orne']]))
    for p in P:
        larg = page_pleine if p['orne'] else p['dedans'][2] - p['dedans'][0]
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
    """Le nombre de cercles de chaque sourate du livret (un titre sépare toujours deux sourates), et où le juz peut commencer et finir :
    Hafs et Warsh n'ouvrent pas toujours un juz au même verset, et ce début peut s'écrire dans l'un ou l'autre compte."""
    G, clos = [0], False
    for p in P:
        if p['ouvre']:
            G.append(0)
        for _, cercle in sorted([(b[1], 0) for b in p['titres']] + [(c[1], 1) for c in p['cercles']]):
            if cercle:
                G[-1] += 1
            elif not clos:  # deux bandeaux qui se suivent (ornement en bas de page, puis titre) n'ouvrent qu'une sourate
                G.append(0)
            clos = not cercle
    debut, fins = set(), set()
    for r, nom in COMPTES:
        s, a = place(BORNES[nom]['juz'][j - 1], BORNES[nom]['counts'])
        debut |= {(s, a), (s, C[r][s - 1][a - 1][0])}
        s, a = place(BORNES[nom]['juz'][j] - 1, BORNES[nom]['counts']) if j < 30 else (114, BORNES[nom]['counts'][113])
        fins |= {(s, a), (s, C[r][s - 1][a - 1][1])}
    if not G[0]:  # le livret s'ouvre sur un titre
        G = G[1:]
    while len(G) > 1 and not G[-1]:  # un titre sans verset ferme le livret
        G.pop()
    return G, debut, fins


def attribuer(P, mes, T, C, j):
    """Relie chaque cercle à (sourate, numéro imprimé, compte). Les bandeaux donnent les sourates, la suite des cercles donne les numéros.
    Pour chaque sourate, le compte (Koufa ou Médine) est celui qui s'accorde avec le nombre de cercles, les numéros lus et les longueurs."""
    G, debut, fins = groupes(P, j, C)
    lu = [c[5] for p in P for c in p['cercles']]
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
                e += sum(2 for x in range(i, i + m) if lu[x] and lu[x] != a + x - i)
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
        cout += 6 * (cout < np.inf and S[-1][:2] not in fins)
        if cout < best:
            best, fin = cout, (S, comptes)
    if not fin:
        return [], [], [], np.inf
    S, comptes = fin
    t = np.array([T[r][s - 1][a - 1] for s, a, r in S], float)
    k = np.median(np.array(mes) / t)
    return S, np.array(mes) - t * k, comptes, best


# ---------- Livret ----------
def lire(zips):
    livrets = {}
    for f in zips:
        z = zipfile.ZipFile(f)
        assert z.testzip() is None, f
        noms = {n.rsplit('/', 1)[-1]: n for n in z.namelist()}
        for j, P in json.loads(z.read(noms['manifeste.json']))['juz'].items():
            livrets[int(j)] = {'pages': [dict(p, octets=z.read(noms[p['fichier']])) for p in P], 'couverture': z.read(noms[f'{int(j):02}.jpg'])}
    return livrets


def salissures(d, k, franc):
    """Dans un texte bien noir, les zones grises collées à un trait. Un report d'encre est entouré de grains clairs épars ; le bord d'une lettre,
    même imprimée pâle, est net. On juge chaque zone hors des traits noirs, puis on l'étend jusqu'à leur bord."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((cv2.GaussianBlur(d, (0, 0), .75) >= 215).astype('uint8'))
    trait = (st[:, 4] >= 25)[lab] & (lab > 0)
    loin = cv2.distanceTransform((~trait).astype('uint8'), cv2.DIST_L2, 3)
    epais = cv2.distanceTransform(k.astype('uint8'), cv2.DIST_L2, 3)
    grains = (d > 30) & (d < 128) & (loin > 3.5) & ~k
    n, lab, st, _ = cv2.connectedComponentsWithStats((k & franc & (loin > 3.5)).astype('uint8'))
    sale, nettes = np.zeros(n, bool), []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 40:
            continue
        q = np.s_[y:y + h, x:x + w]
        zone = lab[q] == i
        encre = d[q][zone].mean() / 255
        poudre = int(grains[max(0, y - 6):y + h + 6, max(0, x - 6):x + w + 6].sum())
        fin = epais[q][zone].max() < 3.4
        if encre < .5 and a >= 100 and poudre < .12 * a and not fin:
            nettes.append((x + w / 2, y + h / 2))
        queue = fin and loin[q][zone].min() < 5 and poudre < .25 * a  # la fin d'une lettre s'amincit et pâlit
        sale[i] = encre < .48 and poudre > .15 * a and not queue or encre < .56 and poudre > max(23, .22 * a)
    # Plusieurs zones pâles aux bords nets, l'une près de l'autre : des mots entiers sont imprimés pâles. Ce sont des lettres, encrées comme les autres.
    lettres = np.zeros(k.shape, 'uint8')
    X = np.array(nettes).reshape(-1, 2)
    for p in X:
        if (np.hypot(*(X - p).T) < 350).sum() >= 6:
            cv2.circle(lettres, (int(p[0]), int(p[1])), 220, 1, -1)
    z = (sale[lab] & (lettres == 0)).astype('uint8')
    libre = (k & (loin > 1.6)).astype('uint8')
    for _ in range(5):
        z = cv2.dilate(z, np.ones((3, 3), 'uint8')) & libre
    return z > 0, lettres > 0


def rayures(k):
    """Un fil ou une rayure de la vitre du scanner : une ligne très fine, presque droite, qui traverse plusieurs lignes de texte et les blancs entre elles.
    Des fins de lettres alignées sur la marge ne suffisent pas : elles laissent vide l'essentiel du trajet."""
    out = np.zeros_like(k)
    for sens in (0, 1):
        z = (k if sens == 0 else k.T).astype('uint8')
        epais = cv2.dilate(cv2.morphologyEx(z, cv2.MORPH_OPEN, np.ones((1, 6), 'uint8')), np.ones((3, 5), 'uint8'))
        fin = z & (1 - epais)
        n, lab, st, ce = cv2.connectedComponentsWithStats(fin)
        T = [(int(st[i, 3]), *ce[i]) for i in range(1, n) if st[i, 3] >= 14 and st[i, 2] <= 6 + st[i, 3] * .15]
        if sum(t[0] for t in T) < 130:
            continue
        h, x, y = (np.array([t[c] for t in T], float) for c in range(3))
        mieux = 0, None
        for a in range(len(T)):
            for b in range(len(T)):
                if y[b] - y[a] > 60 and abs(x[b] - x[a]) < .07 * (y[b] - y[a]):
                    p = np.abs(x[a] + (y - y[a]) * (x[b] - x[a]) / (y[b] - y[a]) - x) < 5
                    trajet = np.ptp(y[p]) + 40
                    if h[p].sum() > mieux[0] and trajet > 250 and h[p].sum() > .35 * trajet:
                        mieux = h[p].sum(), (p, a, b)
        if mieux[0] >= 130:
            p, a, b = mieux[1]
            yy, xx = np.nonzero(fin)
            sur = np.abs(x[a] + (yy - y[a]) * (x[b] - x[a]) / (y[b] - y[a]) - xx) < 5
            sur &= (yy > y[p].min() - 60) & (yy < y[p].max() + 60)
            m = np.zeros_like(z, bool)
            m[yy[sur], xx[sur]] = True
            out |= m if sens == 0 else m.T
    return out


def encoder(gris, contour=(), dedans=(), hors=(), reports=(), vraies=()):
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
    texte = np.zeros(k.shape, 'uint8')  # le texte seulement : ni le cadre, ni les ornements, ni les numéros
    if len(contour):
        cv2.fillPoly(texte, [np.rint(np.array(contour) * f).astype('int32')], 1)
        x0, y0, x1, y1 = (round(v * f) for v in dedans)
        texte[:, :x0 + 4] = texte[:, x1 - 4:] = texte[:y0 + 4] = texte[y1 - 4:] = 0
        texte = cv2.erode(texte, np.ones((9, 9), 'uint8'))
        filets = cv2.morphologyEx(encre, cv2.MORPH_OPEN, np.ones((1, 420), 'uint8')) | cv2.morphologyEx(encre, cv2.MORPH_OPEN, np.ones((420, 1), 'uint8'))
        texte[cv2.dilate(filets, np.ones((5, 5), 'uint8')) > 0] = 0
    for x0, y0, x1, y1 in hors:
        texte[max(0, round(y0 * f) - 10):round(y1 * f) + 10, max(0, round(x0 * f) - 10):round(x1 * f) + 10] = 0
    texte = texte > 0
    # Un trait vraiment noir, même très fin, a toujours un cœur noir ; un report est gris jusqu'au centre.
    franc = cv2.dilate(flou((d >= 248).astype(np.float32), 1), np.ones((7, 7), 'uint8'))
    sale, lettres = salissures(d, k & texte, noir > .55)
    tache = k & texte & ~lettres & (noir > .55) & (pic < ref * (.52 + .24 * np.clip((noir - .62) / .25, 0, 1))) & (franc < .5)
    zone = lambda x, y, l=105, h=85: np.s_[max(0, round((y - h) * f)):round((y + h) * f), max(0, round((x - l) * f)):round((x + l) * f)]
    for r in reports:
        q = zone(*r)
        tache[q] = k[q] & ((pic[q] < .55 * ref) | (pic[q] < .8 * ref) & (franc[q] < .4))
    tache = k & (flou(tache.astype(np.float32), 3.5) > .5 * flou(k.astype(np.float32), 3.5))  # un trait reste d'un seul tenant
    # Une fine queue de lettre est pâle elle aussi : une petite zone qui touche un trait noir appartient à ce trait.
    n, lab = cv2.connectedComponents(cv2.dilate(tache.astype('uint8'), np.ones((7, 7), 'uint8')))
    aire = np.bincount(lab[tache], minlength=n)
    touche = np.bincount(lab[k & ~tache], minlength=n) > 0
    tache &= ~((aire < 40) | touche & (aire < 190))[lab]
    tache |= sale | rayures(k & texte)
    for r in vraies:
        tache[zone(*r)] = False
    if len(contour):  # un filet du cadre imprimé pâle, tout contre le bord
        n, lab, st, _ = cv2.connectedComponentsWithStats(tache.astype('uint8'))
        bord = np.minimum(abs(st[:, 0] + st[:, 2] / 2 - dedans[0] * f), abs(st[:, 0] + st[:, 2] / 2 - dedans[2] * f)) < 18
        tache &= ~(bord & (st[:, 2] < 14) & (st[:, 3] > 3 * st[:, 2]))[lab]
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
    if p['rang'] in VITRE:
        gris = page.vitre(gris, *VITRE[p['rang']])
    noir = gris < 128
    centre, disque = page.cartouche(noir)
    if disque and p['bout']:
        return None  # une couverture
    p = dict(p, titres=[], lignes=[], cercles=[], uses=[], marques=[], appui=1., page=None, texte=not disque, orne=None if disque else centre)
    if p['texte']:
        p['cadre_px'], p['appui'] = page.cadrer(gris, p['cadre_px'])
        p['dedans'] = page.interieur(noir, p['cadre_px'])
        pas = (p['dedans'][3] - p['dedans'][1]) / LIGNES * .97
        if p['orne']:
            p['dedans'] = p['orne']
        else:
            p['page'] = chiffres.lire_page(gris, p['cadre_px']) or None
            p['titres'] = page.bandeaux(noir, p['dedans'])
            if p['rang'] in FRISES:
                p['titres'].append([p['dedans'][0], FRISES[p['rang']][0], p['dedans'][2], FRISES[p['rang']][1]])
        p['contour'] = page.contour(noir, p['dedans'])
        blocs = page.lignes(noir, p['dedans'], p['titres'], pas)
        p['lignes'] = [[*l, 0] for b in blocs for l in b]
        for liste, A in zip((p['cercles'], p['uses']), page.numeros(gris, page.anneaux(gris, p['dedans'], p['titres']), p['cadre_px'][2] - p['cadre_px'][0])):
            for x, y, r, lu, tour, clos in A:
                if any(abs(x - a) < 25 and abs(y - b) < 25 for a, b in EN_TROP.get(p['rang'], ())):
                    continue
                k = next((i for i, l in enumerate(p['lignes']) if l[0] <= y < l[1]), None)
                if k is None:
                    k = int(np.argmin([abs((l[0] + l[1]) / 2 - y) for l in p['lignes']]))
                liste.append([round(x - r), round(y - r), round(2 * r), round(2 * r), k, lu, tour, clos])
            liste.sort(key=lambda c: (c[4], -c[0]))
        if p['rang'][1] >= ANNEXES.get(p['rang'][0], ((999,),))[0][0]:
            p['cercles'], p['uses'], p['lignes'] = [], [], []
            if (p['rang'][1], 'notice') in ANNEXES[p['rang'][0]]:
                p['titres'] = []  # ses filets séparent des paragraphes
        p['marques'] = page.marques(noir, p['cadre_px'])
        sale = page.poussieres(gris, p['cadre_px'])
        p['sale'] = int(sale.sum())
        if p['sale']:
            gris = np.where(cv2.dilate(sale.astype('uint8'), np.ones((5, 5), 'uint8')) > 0, 255, gris).astype('uint8')
    else:
        p['dedans'], p['contour'] = p['cadre_px'], []  # une page de titre : tout est ornement
    p['image'], encre = encoder(gris, p['contour'], p['dedans'], p['titres'] + [(x, y, x + w, y + h) for x, y, w, h, *_ in p['cercles']], REPORTS.get(p['rang'], ()), LETTRES.get(p['rang'], ()))
    p['H'], p['large'] = encre.shape[0], gris.shape[1]
    p['trous'] = perdus(gris, encre, p['dedans']) if p['texte'] else []
    return p


def basmalas(P):
    """La ligne qui suit un titre est la basmala, sauf pour at-Tawba. Sur une page ornée qui ouvre une sourate, c'est la première ligne."""
    s, clos = P[0]['sourate'], False
    for p in P:
        s += p['ouvre']
        clos |= p['ouvre']
        t = [b[1] for b in p['titres']]
        for y, l in sorted([(y, None) for y in t] + [(l[0], l) for l in p['lignes']], key=lambda q: q[0]):
            if l is None:
                s += not clos  # deux bandeaux qui se suivent n'ouvrent qu'une sourate
                clos = True
            else:
                l[4] = int(clos and s != 9)
                clos = False


def completer(P, T, C, j, dit):
    """Un cercle presque effacé décale tout ce qui suit : les numéros lus ne s'accordent plus, la sourate paraît incomplète. On essaie donc chaque anneau
    trop usé pour être sûr, et on garde celui qui remet la suite en ordre. De même, un faux cercle ouvert et sans numéro est retiré si tout s'accorde sans lui.
    Un anneau où se lit justement le numéro attendu à cet endroit n'a pas à prouver davantage : c'est le seul indice en fin de livret.
    Deux cercles perdus dans une même sourate se cherchent ensemble : il en manque alors autant que d'un compte à l'autre, et un seul ne suffit pas."""
    def poser(gestes, sens=1):
        for p, c, de, vers in gestes:
            de, vers = (de, vers)[::sens]
            p[de].remove(c)
            p[vers].append(c)
            p[vers].sort(key=lambda c: (c[4], -c[0]))

    def essai(gestes=()):
        poser(gestes)
        S, *_, cout = attribuer(P, longueurs(P), T, C, j)
        justes = sum(c[5] > 0 and c[5] == v[1] for v, q in zip(S, (q for p in P for q in p['cercles'])) for _, c, *_ in gestes if q is c)
        poser(gestes[::-1], -1)
        return cout + 3 * len(gestes) - 4 * justes

    base = essai()
    for _ in range(12):
        seuls = [(p, c, 'uses', 'cercles') for p in P for c in p['uses']]
        faux = [(p, c, 'cercles', 'uses') for p in P for c in p['cercles'] if not c[5] and not c[7]]
        for choix in ([(g,) for g in seuls + faux], combinations(seuls[:60], 2)):
            notes = [(essai(g), n, g) for n, g in enumerate(choix)]
            if notes and min(notes)[0] < base:
                break
        else:
            return
        gestes = min(notes)[2]
        poser(gestes)
        base = essai()
        for p, c, de, _ in gestes:
            dit(f"   {'cercle usé retrouvé' if de == 'uses' else 'faux cercle retiré'} {p['fichier']} : lu {c[5] or 'rien'} ; cercle {c[:4]}")


def numeroter(P, dit):
    """Les numéros de page : un numéro lu reste s'il s'accorde avec ses voisins, sinon la suite l'emporte. La numérotation peut sauter autour
    des pages ornées, quand le livre compte des pages blanches : on ne compare donc que les pages d'un même côté. Ailleurs, un saut est signalé."""
    suites = [[]]
    for i, p in enumerate(P):
        if p['orne']:
            suites.append([])
        elif p['texte']:
            suites[-1].append(i)
    for suite in suites:
        d = {i: P[i]['page'] - i for i in suite if P[i]['page']}
        for i in suite:
            pres = [d[k] for k in sorted(d, key=lambda k: (abs(k - i), k)) if k != i][:4]
            if suite[0] == 0:
                pres.append(2)  # un livret s'ouvre toujours à la page 2
            if i in d and (not pres or pres.count(d[i]) >= min(2, max(map(pres.count, pres)))):
                continue
            if not pres:
                dit(f"   page {P[i]['fichier']} : numéro à lire")
                continue
            n = i + max(pres, key=pres.count)
            if P[i]['page'] != n:
                dit(f"   page {P[i]['fichier']} : numéro lu {P[i]['page'] or '—'}, retenu {n}")
                P[i]['page'] = n
        for a, b in zip(suite, suite[1:]):
            if P[a]['page'] and P[b]['page'] and P[b]['page'] - P[a]['page'] != b - a:
                dit(f"   saut : la page {P[b]['page']} suit la page {P[a]['page']} ({P[b]['fichier']})")


def relier(P, T, C, j, dit):
    """Des pages mesurées à la suite des versets : numéros de page, débuts de sourate, cercles usés, puis un verset pour chaque cercle."""
    numeroter(P, dit)
    suite = 0
    for p in P:  # les pages ornées vont par deux : la première de chaque paire ouvre une sourate
        p['ouvre'] = bool(p['orne']) and suite % 2 == 0
        suite = suite + 1 if p['orne'] else 0
    s, a = place(BORNES['hafs']['juz'][j - 1], BORNES['hafs']['counts'])
    P[0]['sourate'] = s - (a == 1)
    basmalas(P)
    completer(P, T, C, j, dit)
    mes = longueurs(P)
    S, ecart, comptes, _ = attribuer(P, mes, T, C, j)
    G, _, fins = groupes(P, j, C)
    assert S, f'juz {j} : les cercles ne forment aucune suite de versets, groupes {G}'
    if S[-1][:2] not in fins:
        dit(f"   fin inattendue : {S[-1][0]}:{S[-1][1]} au lieu de {' ou '.join(f'{s}:{a}' for s, a in sorted(fins))}")
    return S, ecart, comptes, mes


def livret(j, l, T, C, dit, taches=map):
    P = [dict(p, rang=(j, int(p['fichier'][3:6])), bout=i in (0, len(l['pages']) - 1)) for i, p in enumerate(l['pages'])]
    P = [p for p in taches(mesurer, P) if p]
    S, ecart, comptes, mes = relier(P, T, C, j, dit)
    n = len(S)
    # Chaque cercle doit porter le numéro du verset auquel il est relié.
    i, bad, muet = 0, [], 0
    for p in P:
        p['v'] = S[i:i + len(p['cercles'])]
        i += len(p['cercles'])
        for c, v in zip(p['cercles'], p['v']):
            muet += not c[5]
            if c[5] != FAUTES.get(v[:2], v[1]):
                bad.append(f"{p['fichier']} : verset {v[0]}:{v[1]}, lu {c[5] or 'rien'} ; cercle {c[:4]}")
    ou = [(p['fichier'], v) for p in P for v in p['v']]
    signe, ecart = ecart, np.abs(ecart)
    loin = (ecart > .45) & (ecart > .2 * np.array(mes))
    dit(f"juz {j} : {len(P)} pages, {n} versets, de {S[0][0]}:{S[0][1]} à {S[-1][0]}:{S[-1][1]} ; comptes {' '.join(f'{s}{r}({e})' for s, r, e in comptes)}")
    dit(f'   chiffres : {n - len(bad)} numéros confirmés, {len(bad) - muet} à voir, {muet} illisibles ; longueurs : écart médian {np.median(ecart):.2f} ligne, {int(loin.sum())} à voir')
    for b in bad:
        dit('   chiffres ' + b)
    for k in np.flatnonzero(loin):
        dit(f'   longueur {ou[k][0]} verset {ou[k][1][0]}:{ou[k][1][1]}, {mes[k]:.2f} ligne au lieu de {mes[k] - signe[k]:.2f}')
    for p in P:
        if p['appui'] < .75:
            dit(f"   cadre    {p['fichier']} : appui {p['appui']:.2f}")
        nl = len(p['lignes']) + 2 * len(p['titres'])
        if p['lignes'] and not p['orne'] and nl != LIGNES:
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
        faux = [[k, FAUTES[v[:2]]] for k, v in enumerate(p['v']) if v[:2] in FAUTES]
        if faux:
            fiches[-1]['i'] = faux
        corps.append(p['image'])
    corps = b''.join(corps)
    meta = {'v': 1, 'juz': j, 'L': LARGEUR, 'H': int(np.median([p['H'] for p in P])), 'sha256': hashlib.sha256(corps).hexdigest(), 'pages': fiches}
    annexes = [[k, a] for q, a in ANNEXES.get(j, ()) for k, p in enumerate(P) if p['rang'] == (j, q)]
    if annexes:
        meta['a'] = annexes
    return meta, corps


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
