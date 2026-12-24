"""Lit les numéros imprimés : celui de chaque verset, dans son cercle, et celui de la page, au-dessus du cadre.

Chaque signe est comparé à des modèles moyens des dix chiffres (chiffres.png, une ligne par chiffre : ceux des cercles, puis ceux des pages).
Un signe qui ne ressemble à aucun modèle rend le numéro illisible : mieux vaut ne rien dire que se tromper.

  python3 chiffres.py <cercles.npz> <pages.npz>   refait chiffres.png à partir de signes déjà vérifiés"""
import sys
from pathlib import Path

import cv2
import numpy as np

MODELES = Path(__file__).resolve().parent / 'chiffres.png'
T, N = 80, 16  # côté de l'anneau redressé, et d'un modèle
LOIN = 3.6     # au-delà, un signe n'est pas un chiffre
CERCLES, FOLIOS = 14, 6  # modèles par chiffre : dans les cercles, et en tête de page
_yy, _xx = np.mgrid[:T, :T]
RAYON = np.hypot(_xx - T / 2 + .5, _yy - T / 2 + .5) / (T / 2)
_modeles = None


def signes(gris, x, y, r):
    """Les signes à l'intérieur de l'anneau, de gauche à droite : leur forme ramenée à un carré, leur taille et leur hauteur."""
    e = T / 2 / r
    z = cv2.warpAffine(255 - gris, np.float32([[e, 0, T / 2 - x * e], [0, e, T / 2 - y * e]]), (T, T), flags=cv2.INTER_LINEAR)
    force = np.percentile(z[RAYON < .75], 97)  # l'encre de certains numéros est très pâle
    n, lab, st, _ = cv2.connectedComponentsWithStats(((z > np.clip(force * .5, 40, 110)) & (RAYON < .86)).astype('uint8'))
    S = []
    for i in range(1, n):
        m = lab == i
        d = RAYON[m]
        if st[i, 4] >= 14 and d.mean() <= .8 and (d > .82).mean() <= .25:  # ni poussière, ni reste de l'anneau
            S.append([st[i, 0], st[i, 0] + st[i, 2], m])
    S.sort(key=lambda s: s[0])
    out = []
    for a, b, m in S:  # deux morceaux l'un au-dessus de l'autre sont un seul chiffre, mal imprimé
        if out and min(b, out[-1][1]) - max(a, out[-1][0]) > .6 * min(b - a, out[-1][1] - out[-1][0]):
            out[-1] = [min(a, out[-1][0]), max(b, out[-1][1]), out[-1][2] | m]
        else:
            out.append([a, b, m])
    return [forme(m) for *_, m in out]


def signes_page(gris, cadre):
    """Les signes du numéro de page, de gauche à droite : le groupe le plus proche du milieu, juste au-dessus du cadre."""
    L, m = cadre[2] - cadre[0], (cadre[0] + cadre[2]) / 2
    z = 255 - gris[max(0, int(cadre[1] - .085 * L)):max(0, int(cadre[1] - .006 * L)), max(0, int(m - .13 * L)):int(m + .13 * L)]
    if min(z.shape) < 9:
        return []
    n, lab, st, _ = cv2.connectedComponentsWithStats((z > 150).astype('uint8'))
    S = sorted((*map(int, st[i]), i) for i in range(1, n) if st[i, 4] > .00004 * L * L and max(st[i, 2:4]) < .06 * L)
    G = []
    for s in S:
        if G and s[0] - max(q[0] + q[2] for q in G[-1]) < .022 * L:
            G[-1].append(s)
        else:
            G.append([s])
    G = [g for g in G if max(q[3] for q in g) > .018 * L]
    if not G:
        return []
    g = min(G, key=lambda g: abs(g[0][0] + max(q[0] + q[2] for q in g) - z.shape[1]))
    milieu = (min(q[1] for q in g) + max(q[1] + q[3] for q in g)) / 2
    return [forme(lab == i, T / (.085 * L), milieu) for *_, i in g]


def forme(m, e=1., milieu=T / 2):
    """La forme d'un signe dans un petit carré, puis sa taille et sa hauteur par rapport au milieu du numéro."""
    x, y, w, h = cv2.boundingRect(m.astype('uint8'))
    f = N / max(w, h)
    t = cv2.resize((m[y:y + h, x:x + w] * 255).astype('uint8'), (max(1, round(w * f)), max(1, round(h * f))), interpolation=cv2.INTER_AREA)
    c = np.zeros((N, N), np.float32)
    a, b = (N - t.shape[0]) // 2, (N - t.shape[1]) // 2
    c[a:a + t.shape[0], b:b + t.shape[1]] = t / 255
    return np.r_[cv2.GaussianBlur(c, (0, 0), .8).ravel(), 5 * h * e / T, 5 * w * e / T, 1.5 + 3 * (y + h / 2 - milieu) * e / T]


def modeles(jeu):
    """Les modèles des cercles (jeu 0) ou des têtes de page (jeu 1)."""
    global _modeles
    if _modeles is None:
        z = cv2.imread(str(MODELES), cv2.IMREAD_GRAYSCALE).astype(np.float32).reshape(10, N + 1, CERCLES + FOLIOS, N).transpose(0, 2, 1, 3)
        _modeles = []
        for t in (z[:, :CERCLES], z[:, CERCLES:]):
            k = t.shape[1]
            t = t.reshape(10 * k, N + 1, N)
            _modeles.append((np.c_[t[:, :N].reshape(-1, N * N) / 255, t[:, N, :3] / 50], np.repeat(np.arange(10), k)))
    return _modeles[jeu]


def lire(gris, x, y, r):
    """(numéro du verset, écart au modèle le plus lointain) ; le numéro est nul s'il est illisible ou impossible."""
    return nombre(signes(gris, x, y, r), 0)


def lire_page(gris, cadre):
    return nombre(signes_page(gris, cadre), 1)[0]


def nombre(S, jeu):
    if not 1 <= len(S) <= 3:
        return 0, 9.
    X, C = modeles(jeu)
    D = np.sqrt(((np.array(S)[:, None] - X[None]) ** 2).sum(2))
    k = D.argmin(1)
    loin = float(D.min(1).max())
    if loin > LOIN or C[k[0]] == 0:  # aucun numéro ne commence par un zéro
        return 0, loin
    return int(''.join(str(c) for c in C[k])), loin


def apprendre(X, Y, k):
    """k modèles moyens par chiffre, puis une ligne de pixels sous chacun pour sa taille et sa hauteur."""
    rangs = []
    for c in range(10):
        cv2.setRNGSeed(1)
        _, _, m = cv2.kmeans(X[Y == c].astype(np.float32), k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 100, 1e-4), 20, cv2.KMEANS_PP_CENTERS)
        t = np.zeros((N + 1, k * N))
        for i, v in enumerate(sorted(m.tolist(), key=lambda v: -v[N * N + 1])):
            t[:N, i * N:(i + 1) * N] = np.reshape(v[:N * N], (N, N)) * 255
            t[N, i * N:i * N + 3] = np.array(v[N * N:]) * 50
        rangs.append(t)
    return np.clip(np.rint(np.concatenate(rangs)), 0, 255).astype('uint8')


if __name__ == '__main__':
    jeux = [apprendre(e['X'], e['Y'], k) for e, k in ((np.load(sys.argv[1]), CERCLES), (np.load(sys.argv[2]), FOLIOS))]
    cv2.imwrite(str(MODELES), np.concatenate(jeux, 1), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(MODELES.stat().st_size, 'octets')
