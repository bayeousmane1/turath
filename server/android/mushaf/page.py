"""Géométrie d'une page scannée : cadre, bandeaux de titre, lignes de texte, numéros entourés, médaillons de marge.

Rien n'est lu ni redessiné ici : on mesure seulement où se trouve l'encre."""
import cv2
import numpy as np

import chiffres

cv2.setNumThreads(1)
TOURS = np.linspace(0, 2 * np.pi, 120, endpoint=False)


# ---------- Cadre ----------
def appui(noir, c, e=7):
    """La part la plus faible des quatre côtés d'un rectangle où l'on trouve bien un trait."""
    x0, y0, x1, y1 = (int(v) for v in c)
    h, w = noir.shape
    if x0 < 0 or y0 < 0 or x1 > w or y1 > h or x1 - x0 < w * .4 or y1 - y0 < h * .4:
        return 0.
    cotes = [noir[y0:y1, max(0, x - e):x + e].any(1).mean() for x in (x0, x1)] + [noir[max(0, y - e):y + e, x0:x1].any(0).mean() for y in (y0, y1)]
    return float(min(cotes))


def droites(noir, axe):
    """Positions des longues droites (axe 0 : verticales, axe 1 : horizontales) avec la part de la page qu'elles couvrent."""
    z = (noir if axe == 0 else noir.T).astype('uint8')
    h, w = z.shape
    t = cv2.morphologyEx(cv2.dilate(z, np.ones((1, 3), 'uint8')), cv2.MORPH_OPEN, np.ones((max(40, h // 30), 1), 'uint8'))
    p = cv2.dilate(t, np.ones((1, 7), 'uint8')).mean(0)
    k = np.flatnonzero((p > .3) & (p >= cv2.dilate(p[None], np.ones((1, 9), 'uint8'))[0]))
    out = []
    for x in k:  # un plateau ne compte qu'une fois
        if out and x - out[-1][1] <= 2:
            out[-1][1] = x
        else:
            out.append([x, x, p[x]])
    return [((a + b) / 2, q) for a, b, q in out]


def cadrer(gris, donne):
    """Le filet extérieur. On garde celui du relevé s'il est bien appuyé sur des traits, sinon on le retrouve,
    au besoin avec un seuil plus tolérant : quelques filets sont très pâles."""
    mieux = None
    for seuil in (128, 200, 232):
        r = essai(gris < seuil, donne)
        if mieux is None or r[1] > mieux[1]:
            mieux = r
        if r[1] > .75:
            break
    return mieux


def essai(noir, donne):
    h, w = noir.shape
    s = appui(noir, donne)
    if s > .9 and 1.5 < (donne[3] - donne[1]) / (donne[2] - donne[0]) < 1.72:
        return [int(v) for v in donne], s
    X, Y = droites(noir, 0), droites(noir, 1)
    choix = []
    for a, _ in X:
        for b, _ in X:
            if .62 * w < b - a < .93 * w:
                for t, _ in Y:
                    for f, _ in Y:
                        if 1.56 < (f - t) / (b - a) < 1.68:
                            choix.append((appui(noir, (a, t, b, f)), b - a + f - t, [round(v) for v in (a, t, b, f)]))
    if not choix:
        return [int(v) for v in donne], s
    haut = max(c[0] for c in choix)
    m = max((c for c in choix if c[0] > haut - .06), key=lambda c: c[1])
    return (m[2], m[0]) if m[0] > s else ([int(v) for v in donne], s)


def interieur(noir, cadre):
    """Le rectangle à l'intérieur du double filet."""
    x0, y0, x1, y1 = (max(0, v) for v in cadre)
    z = noir[y0:y1, x0:x1]
    h, w = z.shape
    col, lig = z.mean(0), z.mean(1)

    def bord(v, n):
        k = np.flatnonzero(v[:int(w * .04)] > .55)
        return int(k[-1]) + 3 if len(k) else int(n * .01)
    return [x0 + bord(col, w), y0 + bord(lig, h), x1 - bord(col[::-1], w), y1 - bord(lig[::-1], h)]


def contour(noir, c, n=7):
    """Le bord intérieur du cadre, suivi point par point : un filet imprimé puis scanné n'est jamais tout à fait droit."""
    x0, y0, x1, y1 = c
    b = max(8, (x1 - x0) // 45)

    def suivre(z):
        v = np.array([k[-1] + 2. if len(k) else np.nan for k in (np.flatnonzero(q.mean(0) > .5) for q in np.array_split(z, n))])
        if not np.isfinite(v).any():
            return np.full(n, float(b))
        v[~(np.abs(v - np.nanmedian(v)) < b * .6)] = np.nan
        i = np.arange(n)
        ok = np.isfinite(v)
        return np.interp(i, i[ok], v[ok])
    bande = np.pad(noir, b)[y0:y1 + 2 * b, x0:x1 + 2 * b]  # le cadre peut toucher le bord de l'image
    h, w = y1 - y0, x1 - x0
    g = x0 - b + suivre(bande[b:b + h, :2 * b])
    d = x1 + b - suivre(bande[b:b + h, w:][:, ::-1])
    t = y0 - b + suivre(bande[:2 * b, b:b + w].T)
    f = y1 + b - suivre(bande[h:, b:b + w].T[:, ::-1])
    xs, ys = x0 + (np.arange(n) + .5) * w / n, y0 + (np.arange(n) + .5) * h / n
    return [(g[0], t[0]), *zip(xs, t), (d[0], t[-1]), *zip(d, ys), (d[-1], f[-1]), *zip(xs[::-1], f[::-1]), (g[-1], f[0]), *zip(g[::-1], ys[::-1])]


def cartouche(noir):
    """Le blanc fermé par un filet au centre d'une page ornée, et sa forme : un rectangle porte du texte (al-Fâtiḥa, al-Baqara, al-Aʿrâf…),
    un disque est celui des couvertures et de la page de titre. On rebouche un peu plus les coupures du filet à chaque essai.
    Rend (rectangle, disque ?), ou (rien, non) pour une page ordinaire."""
    h, w = noir.shape
    for t in (3, 7, 11):
        blanc = (cv2.dilate(noir.astype('uint8'), np.ones((t, t), 'uint8')) == 0).astype('uint8')
        n, lab, st, _ = cv2.connectedComponentsWithStats(blanc, connectivity=4)
        S = [(*st[i].tolist(), i) for i in range(1, n)]
        S = [(s, x, y, a, b, i) for x, y, a, b, s, i in S if .25 * w < a < .68 * w and .2 * h < b < .6 * h and s > .22 * a * b
             and abs(x + a / 2 - w / 2) < .2 * w and abs(y + b / 2 - h / 2) < .12 * h]
        if S:
            _, x, y, a, b, i = max(S)
            c = a // 12
            coins = np.mean([(lab[q:q + c, p:p + c] == i).mean() for p in (x, x + a - c) for q in (y, y + b - c)])
            return [x, y, x + a, y + b], bool(coins < .35)
    return None, False


# ---------- Bandeaux et lignes ----------
def bandeaux(noir, c):
    """Les cartouches de titre de sourate : deux longues droites horizontales, l'une au-dessus de l'autre, à l'intérieur du cadre."""
    x0, y0, x1, y1 = c
    w = x1 - x0
    z = noir[y0:y1, x0:x1].astype('uint8')
    t = cv2.morphologyEx(cv2.dilate(z, np.ones((3, 1), 'uint8')), cv2.MORPH_OPEN, np.ones((1, w // 9), 'uint8'))
    p = cv2.dilate(t, np.ones((7, 1), 'uint8')).mean(1)
    k = np.flatnonzero(p > .55)
    k = k[(k > w * .03) & (k < y1 - y0 - w * .03)]
    G = []
    for y in k:
        if G and y - G[-1][1] < w * .035:
            G[-1][1] = y
        else:
            G.append([y, y])
    out, i = [], 0
    while i + 1 < len(G):
        a, b = G[i][0], G[i + 1][1]
        if .1 * w < b - a < .32 * w:
            out.append([x0, int(y0 + a), x1, int(y0 + b)])
            i += 2
        else:
            i += 1
    return out


def lignes(noir, c, titres, pas):
    """Les lignes de texte entre les bandeaux : pour chacune, son haut et son bas.
    On place une suite de lignes de base régulières là où l'encre est la plus dense, en laissant le pas varier un peu."""
    x0, y0, x1, y1 = c
    out, haut = [], y0
    for bas in [t[1] for t in titres] + [y1]:
        out.append(segment(noir, x0, x1, haut, bas, pas))
        haut = titres[len(out) - 1][3] if len(out) <= len(titres) else y1
    return out


def segment(noir, x0, x1, y0, y1, pas):
    H = y1 - y0
    if H < pas * .6:
        return []
    z = noir[y0:y1, x0:x1]
    p = z.sum(1).astype(float)
    s = lambda v, n: np.convolve(np.pad(v, n, mode='edge'), np.ones(n) / n, 'same')[n:-n]
    dense, large = s(p, max(3, int(pas * .16)) | 1), s(p, int(pas) | 1)
    note = dense / (large + (x1 - x0) * .02)  # une ligne courte compte autant qu'une ligne pleine
    a, b = int(pas * .84), int(pas * 1.2)
    best = np.full(H, -1e9)
    prec = np.full(H, -1)
    for y in range(int(pas * .3), H - int(pas * .1)):
        v, q = (0. if y < pas * 1.25 else -1e9), -1
        if y - a >= 0:
            i = max(0, y - b)
            f = best[i:y - a + 1] - np.square((y - np.arange(i, y - a + 1)) / pas - 1) * 4
            if len(f) and f.max() > v:
                v, q = f.max(), i + int(f.argmax())
        best[y], prec[y] = v + note[y] - .9, q
    y = int(best.argmax())
    B = []
    while y >= 0:
        B.append(y)
        y = prec[y]
    B = B[::-1]
    if not B:
        return []
    # Séparation : là où l'encre est la plus rare entre deux lignes de base, un peu sous la première.
    fin = s(p, max(3, int(pas * .06)) | 1)
    sep = [max(0, B[0] - int(pas * .72))]
    for u, v in zip(B, B[1:]):
        i, j = u + int((v - u) * .25), u + int((v - u) * .6)
        sep.append(i + int(np.argmin(fin[i:j])))
    sep.append(min(H, B[-1] + int(pas * .42)))
    out = []
    m = max(3, int((x1 - x0) * .006))
    for a, b in zip(sep, sep[1:]):
        q = z[a:b, m:-m]
        k = np.flatnonzero(q.sum(0) > 1)
        if len(k) and q.mean() > .012:  # une bande presque blanche n'est pas une ligne
            out.append([y0 + a, y0 + b, x0 + m + int(k[0]), x0 + m + int(k[-1])])
    return out


# ---------- Numéros entourés ----------
def anneaux(gris, c, exclus=()):
    """Tous les cercles d'une page : [couronne, blanc autour des chiffres, encre au centre, x, y, rayon].
    Un filtre en forme d'anneau les désigne, puis on fait le tour de chacun pour compter ce qui est tracé."""
    x0, y0, x1, y1 = c
    g = 1 - gris.astype(np.float32) / 255
    e = cv2.resize(g[y0:y1, x0:x1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    note, blanc, ray = np.zeros_like(e), np.zeros_like(e), np.zeros_like(e)
    for r in range(14, 30):
        n = r + 3
        yy, xx = np.mgrid[-n:n + 1, -n:n + 1]
        d = np.hypot(xx, yy)
        sur = np.clip(1.8 - np.abs(d - r), 0, 1)
        vide = ((d > r - 5.5) & (d < r - 2.5)).astype(float)
        a, b = (cv2.filter2D(e, -1, (k / k.sum()).astype(np.float32), borderType=cv2.BORDER_CONSTANT) for k in (sur, vide))
        s = a - .8 * b
        k = s > note
        note[k], blanc[k], ray[k] = s[k], b[k], r
    pic = (note == cv2.dilate(note, np.ones((25, 25), 'uint8'))) & (note > .2) & (blanc < .24)
    dx, dy = (v.ravel() for v in np.meshgrid(np.arange(-3, 4), np.arange(-3, 4)))
    out = []
    H, W = g.shape
    doux = cv2.dilate(g, np.ones((3, 3), 'uint8'))
    for y, x in zip(*np.nonzero(pic)):
        cx, cy, r = x0 + 2. * x + .5, y0 + 2. * y + .5, 2. * ray[y, x]
        if any(a <= cx <= c_ and b <= cy <= d_ for a, b, c_, d_ in exclus):
            continue
        rs = np.arange(r - 4, r + 4.5)
        X = np.clip(np.rint(cx + dx[:, None, None] + rs[None, :, None] * np.cos(TOURS)), 0, W - 1).astype(int)
        Y = np.clip(np.rint(cy + dy[:, None, None] + rs[None, :, None] * np.sin(TOURS)), 0, H - 1).astype(int)
        tour = (doux[Y, X] > .35).mean(2) + .2 * g[Y, X].mean(2)
        i, k = np.unravel_index(tour.argmax(), tour.shape)
        cx, cy, r = cx + dx[i], cy + dy[i], rs[k]
        X = np.clip(np.rint(cx + np.outer(np.arange(r - 11, r - 5), np.cos(TOURS))), 0, W - 1).astype(int)
        Y = np.clip(np.rint(cy + np.outer(np.arange(r - 11, r - 5), np.sin(TOURS))), 0, H - 1).astype(int)
        yy, xx = np.ogrid[:H, :W]
        a, b = max(0, int(cy - r)), max(0, int(cx - r))
        zone = g[a:int(cy + r) + 1, b:int(cx + r) + 1]
        d = np.hypot(np.arange(a, a + zone.shape[0])[:, None] - cy, np.arange(b, b + zone.shape[1])[None] - cx)
        out.append([float((doux[(Y0 := np.clip(np.rint(cy + r * np.sin(TOURS)), 0, H - 1).astype(int)), np.clip(np.rint(cx + r * np.cos(TOURS)), 0, W - 1).astype(int)] > .35).mean()),
                    float(g[Y, X].mean()), float(zone[d < r * .62].mean()), float(cx), float(cy), float(r)])
    return out


def surs(A):
    """Un vrai numéro : l'anneau est fermé, un blanc net sépare l'anneau des chiffres, et il y a de l'encre au centre.
    Un anneau usé est admis s'il est grand et que ce blanc est parfait : les boucles des lettres, elles, sont petites."""
    def sur(tour, blanc, encre, r):
        return encre > .07 and r >= 27 and (tour >= .93 and blanc < .14 or tour >= .88 and blanc < .03 and r >= 32 or tour >= .8 and blanc < .045 and r >= 36)
    return [a for a in A if sur(*a[:3], a[5])]


def numeros(gris, A, largeur):
    """Les cercles d'une page et le numéro lu dans chacun (0 s'il est illisible), en deux listes de [x, y, rayon, numéro, tour] : les sûrs,
    et les anneaux trop usés, qui ne serviront que s'il manque un numéro à cet endroit.
    Un petit cercle où l'on ne lit aucun numéro est une boucle de lettre ; un anneau parfait où l'on en lit un est bon, même serré."""
    surs_, uses = [], []
    for tour, blanc, encre, x, y, r in A:
        if tour < .6 or r < 26:
            continue
        sur = bool(surs([[tour, blanc, encre, x, y, r]]))
        if not sur and tour < .97 and (blanc > .12 or r < .031 * largeur or encre < .03):
            continue
        n, loin = chiffres.lire(gris, x, y, r)
        ok = sur and (n or r > .028 * largeur) or tour >= .97 and n and loin < 3
        (surs_ if ok else uses).append([x, y, r, n, tour])
    return surs_, uses


def poussieres(noir, cadre):
    """Les taches des marges, hors du cadre seulement : points isolés et traits du bord de la feuille. Le texte n'est jamais touché."""
    h, w = noir.shape
    e = w // 45  # le filet extérieur peut déborder un peu du rectangle mesuré : on n'y touche pas
    x0, y0, x1, y1 = cadre
    m = noir.copy()
    m[max(0, y0 - e):y1 + e, max(0, x0 - e):x1 + e] = False
    # D'abord les longs traits du bord de la feuille, même quand un mot est écrit tout près.
    out = np.zeros_like(noir)
    for k in ((1, w // 10), (w // 10, 1)):
        t = cv2.morphologyEx(cv2.dilate(m.astype('uint8'), np.ones((3, 3), 'uint8')), cv2.MORPH_OPEN, np.ones(k, 'uint8'))
        out |= (cv2.dilate(t, np.ones((7, 7), 'uint8')) > 0) & m
    m &= ~out
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m.astype('uint8'), np.ones((25, 25), 'uint8')))
    encre = np.bincount(lab[m], minlength=n)
    # Au-dessus et au-dessous du cadre, un petit signe voisin d'un mot en fait partie : une hamza, un point, une lettre isolée.
    mots = np.isin(lab, [i for i in range(1, n) if encre[i] >= w * .1]).astype('uint8')
    mots[y0:y1] = 0
    voisins = set(np.unique(lab[cv2.dilate(mots, np.ones((41, w // 9), 'uint8')) > 0]))
    for i in range(1, n):
        x, y, a, b, _ = st[i]
        bord = x <= 2 or y <= 2 or x + a >= w - 2 or y + b >= h - 2
        fil = min(a, b) < 25 + w * .025 and max(a, b) > w * .06
        if i not in voisins and (encre[i] < w * .05 or bord and (fil or encre[i] < w * .12)):
            out |= (lab == i) & m
    return out


def marques(noir, cadre):
    """Médaillons de marge (huitième, quart, hizb, prosternation) : un croissant et son étoile, parfois collés au cadre."""
    h, w = noir.shape
    x0, y0, x1, y1 = cadre
    e = w // 45
    z = noir.astype('uint8')
    z[:, x0 + e:x1 - e] = 0
    filet = cv2.morphologyEx(cv2.dilate(z, np.ones((9, 1), 'uint8')), cv2.MORPH_OPEN, np.ones((w // 9, 1), 'uint8'))
    z[cv2.dilate(filet, np.ones((1, 7), 'uint8')) > 0] = 0
    z[:, x0:x1] = 0
    out = []
    for t in (21, 9):  # puis de plus près, si une poussière voisine s'est collée au médaillon
        n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(z, np.ones((t, t), 'uint8')))
        for i in range(1, n):
            k = np.argwhere((lab == i) & (z > 0))
            (a, b), (c, d) = k.min(0), k.max(0) + 1
            if .05 * w < d - b < .16 * w and .055 * w < c - a < .2 * w and len(k) > .0012 * w * w and y0 < (a + c) / 2 < y1 and not any(abs(o[1] - a) < .1 * w for o in out):
                out.append([max(0, int(b) - 2), max(0, int(a) - 2), int(d - b) + 4, int(c - a) + 4])
    return sorted(out, key=lambda b: b[1])
