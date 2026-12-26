"""Cale une récitation sur ses paroles, en partant d'un premier calage même médiocre : les temps d'un sous-titre.

Trois choses s'apprennent sur l'enregistrement lui-même, sans le comparer à rien d'autre :
  - ce qui ouvre un vers et sa seconde moitié : la tenue qui s'éteint, le souffle, l'attaque, la note d'où l'on repart ;
  - le pas du récitant, qui presse ou ralentit peu à peu, et ne saute pas d'un vers à l'autre ;
  - le son de chaque lettre dans sa voix, puisque le texte dit lesquelles il prononce.
Les deux premières découpent la voix en passages ; la troisième dit quel vers chacun fait entendre, et donc lequel est redit.
L'enregistrement est partagé en quatre, et chaque part est jugée par ce qu'ont appris les trois autres : une note ne vient jamais d'un endroit déjà appris.
La part des passages où le bon vers l'emporte sur ses voisins dit alors, sans complaisance, si les paroles sont reconnues."""
import types
import unicodedata

import numpy as np

import reperes

SAUT = .02           # une trame, en secondes
PLIS = 4             # les parts de l'enregistrement, chacune jugée par les trois autres
VOISINS = 6          # de part et d'autre de celui qu'on attend, les vers entre lesquels on choisit
ASSEZ = 8            # passages : moins que cela, il n'y a pas de quoi apprendre
PRES = .3            # secondes : à moins que cela, les paroles et l'attaque désignent le même début


# ---- Les sons du texte ----

LETTRES = dict(zip('بتثجحخدذرزسشصضطظعغفقكلمنهوي', 'btCjHxdVrzscSDTZEGfqklmnhwy'))
VOYELLES = {'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ً': 'an', 'ٍ': 'in', 'ٌ': 'un', 'ٰ': 'a'}
MUETTE, DOUBLE, HAMZAS = 'ْ', 'ّ', 'ءأإؤئ'
SONS = ['', 'a', 'i', 'u'] + [c + k for c in (*LETTRES.values(), 'Q') for k in '12']      # la pause, les voyelles, et les deux temps de chaque consonne


def sons(texte, avant=''):
    """Les sons d'une moitié de vers, mot par mot : une voyelle longue en majuscule, une lettre redoublée suivie de « : ». avant : le dernier son de la moitié précédente."""
    mots, dernier, suivants = [], avant, unicodedata.normalize('NFKC', texte.replace('ﷺ', '')).split()
    for mot in suivants:
        l, p = [], []
        for c in mot:
            if unicodedata.category(c) == 'Mn':
                if l:
                    l[-1][1].append(c)
            elif c.isalpha():
                l.append((c, []))
        for i, (c, signes) in enumerate(l):
            suite, fin = l[i + 1] if i + 1 < len(l) else ('', []), p[-1] if p else dernier
            v = [VOYELLES[k] for k in signes if k in VOYELLES]
            if c in 'اٱ' and i == 0:                       # l'élan se tait après une voyelle, et abrège celle qui le précède
                if fin[:1].lower() not in ('a', 'i', 'u'):
                    p += v[0] if v else 'a' if suite[0] == 'ل' else 'u' if len(l) > 2 and 'ُ' in l[2][1] else 'i'
                elif fin in ('A', 'I', 'U') and mots:
                    mots[-1][-1] = fin.lower()
            elif c in 'اٱ' or c == 'ى' and not v:
                if 'ً' in l[i - 1][1]:
                    if i + 1 == len(l) and mot is suivants[-1]:
                        p[-2:] = ['A']                     # « ـًا » finit la moitié : l'on s'y arrête sur la voyelle
                elif v and p and fin not in tuple('aiuAIU'):
                    p += v[0]                              # « ـاً » : le signe est parfois écrit sur l'alif
                elif p and fin not in tuple('aiuAIU'):
                    p.append('A')                          # la voyelle n'est pas écrite, mais l'alif la dit
                elif fin == 'a' and p and MUETTE not in suite[1] and DOUBLE not in suite[1]:
                    p[-1] = 'A'
            elif c == 'آ':
                p += ['Q', 'A']
            elif c == 'ل' and not signes and DOUBLE in suite[1]:
                pass                                       # l'article, devant une lettre solaire
            elif c in 'ويى' and not v and DOUBLE not in signes and p and fin == ('u' if c == 'و' else 'i'):
                p[-1] = fin.upper()
            elif c == 'ة':
                p += ['t', *''.join(v)] if v else []
            else:
                s = 'Q' if c in HAMZAS else LETTRES.get('ي' if c == 'ى' else c)
                if s:
                    p += [s + ':' * (DOUBLE in signes), *''.join(v)]
        if p:
            dernier = p[-1]
            mots.append(p)
    return mots


def _moities(v):
    """Les deux moitiés à écouter. Un vers écrit d'une pièce se chante quand même en deux : il est coupé ici, pour l'oreille seule, au mot le plus proche du milieu."""
    mots = v[0].split()
    if v[1].strip() or len(mots) < 2:
        return v[:2]
    long = np.cumsum([sum(c.isalpha() for c in m) for m in mots])
    k = int(np.abs(long[:-1] - long[-1] / 2).argmin()) + 1
    return ' '.join(mots[:k]), ' '.join(mots[k:])


class Texte:
    """Chaque moitié de vers en une suite d'états : un son en a de un à trois, et une pause est permise après chaque mot."""

    def __init__(self, vers):
        moities, dernier, voyelles = [], '', []
        for v in vers:
            for texte in _moities(v):
                mots, e = sons(texte, dernier), []
                dernier = mots[-1][-1] if mots else dernier
                for mot in mots:
                    for s in mot:
                        if s.lower() in ('a', 'i', 'u'):
                            e += [SONS.index(s.lower())] * (3 if s.isupper() else 2)
                        else:
                            e += [SONS.index(s[0] + '1')] * (2 if s.endswith(':') else 1) + [SONS.index(s[0] + '2')]
                    e.append(0)
                moities.append(e or [0])
                voyelles.append(sum(s.lower() in ('a', 'i', 'u') for mot in mots for s in mot))
        self.long = np.array([len(e) for e in moities])
        self.son = np.zeros((len(moities), self.long.max()), int)
        for i, e in enumerate(moities):
            self.son[i, :len(e)] = e
        self.la = np.arange(self.son.shape[1]) < self.long[:, None]
        self.lisible = np.median(voyelles) >= 4            # sans ses voyelles, un texte ne dit pas ce qu'on entend


# ---- Ce que l'on entend, toutes les 20 ms ----

class Son:
    """La forme du spectre (quatorze nombres), les douze notes, et le même avec ses alentours."""
    LETTRE = (-9, -6, -4, -2, -1, 0, 1, 2, 4, 6, 9)                                                                    # en trames de 10 ms
    DEBUT = np.array([-60, -48, -38, -30, -23, -17, -12, -8, -5, -3, -2, -1, 0, 1, 2, 3, 5, 8, 12, 17, 23, 30, 38, 48])      # en trames de 20 ms

    def __init__(self, x, notes):
        x = np.asarray(x, np.float32)
        mel = lambda h: 2595 * np.log10(1 + h / 700)
        bords = 700 * (10 ** (np.linspace(mel(120), mel(7600), 28) / 2595) - 1)
        hz = np.fft.rfftfreq(512, 1 / reperes.F)
        bandes = np.stack([np.clip(np.minimum((hz - a) / (b - a), (c - hz) / (c - b)), 0, None) for a, b, c in zip(bords, bords[1:], bords[2:])], 1).astype(np.float32)
        y = np.pad(np.append(x[:1], x[1:] - .95 * x[:-1]), (200, 360))
        vue, f = np.lib.stride_tricks.sliding_window_view(y, 400)[::160][:len(x) // 160], np.hamming(400).astype(np.float32)
        P = np.concatenate([(np.abs(np.fft.rfft(vue[i:i + 4096] * f, 512)) ** 2).astype(np.float32) @ bandes for i in range(0, len(vue), 4096)])
        C = np.log(P + reperes.plancher_de(P.sum(1), 2) / 26) @ np.stack([np.cos(np.pi * q * (np.arange(26) + .5) / 26) for q in range(14)], 1) / 26
        fort = [np.percentile(C[max(0, i - 400):i + 400, 0], 90) for i in range(0, len(C), 50)]
        C[:, 0] -= np.interp(np.arange(len(C)), np.arange(len(fort)) * 50, fort)            # le niveau, rapporté aux alentours
        self.n = n = len(C) // 2
        self.X = np.concatenate([C[np.clip(np.arange(n) * 2 + d, 0, len(C) - 1)] for d in self.LETTRE], 1).astype(np.float32)
        A = np.pad(notes[:2 * n], ((0, max(0, 2 * n - len(notes))), (0, 0)))
        self.Y = np.concatenate([C[:2 * n:2], (A[::2] + A[1::2]) / 2], 1).astype(np.float32)
        self.vif = C[:2 * n:2, 0] > np.percentile(C[:, 0], 12)

    def autour(self, t):
        return self.Y[np.clip(np.asarray(t)[:, None] + self.DEBUT, 0, self.n - 1)].reshape(len(t), -1)


# ---- Ce qui ouvre un vers, et une moitié ----

def oreille(S, p, part, de=0, a=None, surs=slice(None), retrait=.15, borne=10.):
    """À quel point chaque trame ressemble au début d'un vers (0) et d'une seconde moitié (1) : un rapport de vraisemblance, en logarithme.
    p : [début, moitié, fin] de chaque passage ; surs : ceux dont on apprend ; de, a : le morceau à écouter."""
    n, a = S.n, a or S.n
    loin, pres = np.zeros(n, bool), np.zeros(n, bool)
    for d in range(-30, 31):
        i = np.clip(p[:, :2].ravel() + d, 0, n - 1)
        loin[i] = True
        pres[i] |= abs(d) < 4
    k = np.arange(n)
    non = np.nonzero(~pres & (loin & (k % 2 == 0) | (k % 9 == 0)) & (k >= de) & (k < a))[0]
    non = non[::len(non) // 60000 + 1]
    N = S.autour(non)
    m, s = N.mean(0), N.std(0) + 1e-3
    N = (N - m) / s
    droites = []
    for h in (0, 1):
        oui = np.clip(p[surs, h], 0, n - 1)
        P, vp, vn, l = (S.autour(oui) - m) / s, np.zeros(len(oui)), np.zeros(len(non)), []
        for f in range(PLIS):
            A, B = P[part[oui] != f], N[part[non] != f]
            ma, mb = A.mean(0), B.mean(0)
            V = (.5 * np.cov(B.T) + .5 * (A - ma).T @ (A - ma) / len(A)).astype(float)
            V = (1 - retrait) * V + retrait * np.eye(len(V)) * np.trace(V) / len(V)
            q = np.linalg.solve(V, (ma - mb).astype(float))
            l.append((q, q @ (ma + mb) / 2))
            vp[part[oui] == f] = P[part[oui] == f] @ q - l[-1][1]
            vn[part[non] == f] = N[part[non] == f] @ q - l[-1][1]
        vn = vn[loin[non]]
        pente = (np.median(vp) - vn.mean()) / (.5 * vp.var() + .5 * vn.var())
        droites.append((l, pente, -pente * (np.median(vp) + vn.mean()) / 2))
    O = np.full((n, 2), -borne, np.float32)
    for i in range(de, a, 20000):
        j = min(a, i + 20000)
        Z, qui = (S.autour(np.arange(i, j)) - m) / s, part[i:j]
        for h, (l, pente, haut) in enumerate(droites):
            for f, (q, c) in enumerate(l):
                O[i:j][qui == f, h] = np.clip(pente * (Z[qui == f] @ q - c) + haut, -borne, borne)
    return O


class Attaques:
    """Les départs de la voix : l'instant de chacun, sa force, le souffle et le calme qui le précèdent.
    Un vers commence à la première attaque franche après une tenue. S'il s'ouvre sur une syllabe brève, la suivante est plus forte, et vient un cinquième de seconde trop tard."""

    def __init__(self, m, t, souffle, creux):
        L = np.stack([reperes._lisse(b, 3) for b in m['L'].T], 1)
        d = np.zeros_like(L)
        d[3:-3] = L[6:] - L[:-6]
        monte, i = np.clip(d, 0, None).sum(1), np.rint(t / reperes.PAS).astype(int)
        bouge = np.abs(d).sum(1)
        bouge = np.concatenate([[0], np.cumsum(bouge)]) / (np.median(bouge[bouge > 0]) if (bouge > 0).any() else 1)
        a, b = np.maximum(i - 45, 0), np.maximum(i - 4, 1)
        self.t, self.trame, self.souffle, self.agite = t, np.rint(t / SAUT).astype(int), souffle, (bouge[b] - bouge[a]) / np.maximum(b - a, 1)
        self.creux = creux[np.minimum(self.trame, len(creux) - 1)]
        self.force = np.stack([monte[np.minimum(i + k, len(monte) - 1)] for k in range(8)]).max(0) / np.percentile(monte, 90)

    def poser(self, trames, O, moitie=False):
        """L'instant, en secondes, de l'attaque qui convient le mieux près de chacune de ces trames. Une seconde moitié n'est pas toujours précédée d'une tenue : elle ne recule que sur un souffle."""
        l = []
        for s in np.asarray(trames) * SAUT:
            a, b = np.searchsorted(self.t, (s - .5, s + .15))
            loin, force = np.abs(self.t[a:b] - s), self.force[a:b]
            prix = loin - .5 * self.souffle[a:b] if moitie else \
                .4 * loin + 1.3 * self.agite[a:b] - .15 * np.minimum(force, 3) - .015 * O[self.trame[a:b], 0] + 9 * (force < .45 * force.max(initial=0))
            prix = prix + 9 * self.creux[a:b]
            l.append(self.t[a + int(prix.argmin())] if b > a else s)
        return np.array(l)

    def pres(self, instants, de, a):
        """L'attaque la plus proche de chacun de ces instants, sans sortir de son passage."""
        l = []
        for s, x, y in zip(instants, de, a):
            i, j = np.searchsorted(self.t, (max(s - .3, x + .2), min(s + .2, y - .2)))
            l.append(self.t[i + int((np.abs(self.t[i:j] - s) - .05 * np.minimum(self.force[i:j], 2) + 9 * self.creux[i:j]).argmin())] if j > i else s)
        return np.array(l)


# ---- Les passages, au pas du récitant ----

def _ecart(z, court=False):
    """Un petit écart coûte son carré ; un grand vient d'autre chose, et sa taille ne compte plus guère.
    court : quand le pas est sûr, un vers coupé en deux coûte plus que ne rapportent deux débuts qui se ressemblent."""
    bas, z = z < 0, np.abs(z)
    return np.where(z < 3, .5 * z * z, 4.5 + np.where(bas & bool(court), 2.5 * np.maximum(z - 3, 0), 1.5 * np.maximum(z - 3, 0) ** .75))


def _sommets(o):
    return np.nonzero((o > -6) & (o == np.stack([np.roll(o, d) for d in range(-5, 6)]).max(0)))[0]


def _voisins(d, n=9):
    """La médiane des neuf passages les plus proches."""
    n = min(n, len(d))
    return np.median(d[np.clip(np.arange(len(d)) - n // 2, 0, len(d) - n)[:, None] + np.arange(n)], 1)


def allure(p):
    """La durée attendue d'un passage à chaque instant : celle des plus proches, et celle d'un plus grand voisinage.
    Un groupe change d'air, et son allure saute ; mais une allure qui saute vient aussi d'un mauvais découpage. Les deux se proposent, l'oreille choisit."""
    return lambda t: np.stack([np.interp(t, (p[:, 0] + p[:, 2]) / 2, _voisins(p[:, 2] - p[:, 0], n)) for n in (9, 61)])


def silences(voix):
    """La voix, trame par trame : les secondes dites jusqu'à chacune, et les trames où elle se tait pour une demi-seconde au moins."""
    v = voix[:len(voix) // 2 * 2].reshape(-1, 2).any(1).astype(int)
    c = np.diff(np.concatenate([[0], v, [0]]))
    de, a = np.nonzero(c > 0)[0], np.nonzero(c < 0)[0]
    return np.concatenate([[0], np.cumsum(v)]) * SAUT, np.array([x + 5 for x, y in zip(a, [*de[1:], len(v) + 100]) if (y - x) * SAUT > .5], int)


def au_milieu_de_la_voix(p, dit):
    """Les mêmes passages, la seconde moitié au milieu de ce que dit la voix. Quand un silence suit chaque vers, le milieu du temps tombe bien après elle."""
    a, b = (dit[np.minimum(p[:, k], len(dit) - 1)] for k in (0, 2))
    return np.stack([p[:, 0], np.clip(np.searchsorted(dit, (a + b) / 2), p[:, 0] + 10, np.maximum(p[:, 2] - 10, p[:, 0] + 10)), p[:, 2]], 1)


def creuses(dit, n):
    """Les trames après lesquelles la voix se tait plus de la moitié d'une demi-seconde : aucun vers, aucune moitié n'y commence. Sans cela, le début d'un silence s'apprend aussi bien que sa fin."""
    k = np.arange(n)
    return dit[np.minimum(k + 25, len(dit) - 1)] - dit[np.minimum(k, len(dit) - 1)] < .25


def decouper(O, pas, moitie, debut, fin, sigma, ecart, dit, tus, neuf=0):
    """Le meilleur découpage de la voix, de debut à fin, en passages [début, moitié, fin] qui se suivent. Là où la voix dit autre chose, ou se tait, un trou.
    sigma, ecart : combien varient, dans cette voix, la durée d'un passage et la place de sa moitié. Quand rien n'annonce la seconde moitié, elle est à sa place.
    dit, tus : ce que rend silences. Un long silence suit parfois chaque vers et compte dans son allure, mais aucun ne suit le dernier : sa durée se juge à la part que tient la voix. neuf : la durée d'un passage dans le morceau dont on part, quand l'allure n'est connue que là ; ailleurs elle peut suivre celle du passage d'avant, et une seconde sans vers coûte davantage."""
    c = np.unique(np.concatenate([_sommets(O.max(1)), _sommets(O[:, 0]), _sommets(O[:, 1]), tus, [debut, fin], np.arange(fin, max(debut, fin - 2 * pas(fin)[0]), -15)]).astype(int))      # le dernier vers finit où il veut
    c = c[(c >= debut) & (c <= fin)]
    n, D, V, taux = len(c), pas(c), dit[np.minimum(c, len(dit) - 1)], .5 if neuf else .1
    note = -.2 * (V - V[0]) - 3. * (V > V[0] + .5)                          # ce qui précède le premier vers
    note[0], qui = 0., np.full((n, 2), -1)                                  # d'où l'on vient, et la trame de la moitié (aucune : un trou)
    loin, ou = -np.inf, -1                                                  # d'où l'on part de préférence pour un trou, quelle qu'en soit la longueur
    parle = np.clip((V[-1] - V[0]) / max((c[-1] - c[0]) * SAUT, SAUT), .1, 1)
    for i in range(n):
        if loin - 9 - taux * V[i] > note[i]:
            note[i], qui[i] = loin - 9 - taux * V[i], (ou, -1)
        j, k = np.searchsorted(V, V[i] - .1), np.searchsorted(c, c[i] - 25)
        if j < k and note[j:k].max() - 2 > note[i]:                         # rien qu'un silence : le vers d'avant finit où la voix se tait
            note[i], qui[i] = note[j:k].max() - 2, (j + note[j:k].argmax(), -1)
        if note[i] + taux * V[i] > loin:
            loin, ou = note[i] + taux * V[i], i
        attendus = D[:, i]
        if neuf and qui[i, 1] >= 0:
            attendus = np.append(attendus, np.clip((c[i] - c[qui[i, 0]]) / D[1, i], .72, 1.4) * D[1, i])
        if neuf:
            attendus = np.clip(attendus, .62 * neuf, 1.6 * neuf)            # une allure ne tombe pas de moitié, et ne double pas
        court, long = attendus.min(), attendus.max()
        a, b = np.searchsorted(c, c[i] + .55 * court), np.searchsorted(c, c[i] + 1.7 * long, 'right')
        u, w = np.searchsorted(c, c[i] + .2 * court), np.searchsorted(c, c[i] + 1.2 * long)
        if a >= n and c[-1] - c[i] > max(.55 * parle * court, 20):
            a, b = n - 1, n
        if a >= b or u >= w:
            continue
        d = (c[a:b] - c[i]).astype(float)
        d = np.where(c[a:b] == c[-1], np.maximum(d, np.minimum(court, d / parle)), d)
        r = (c[u:w] - c[i]) / d[:, None]
        g = np.where(np.abs(r - moitie) < .15, O[c[u:w], 1] - _ecart((r - moitie) / ecart), -1e9)
        k, g = c[u + g.argmax(1)], g.max(1)
        k, g = np.minimum(np.where(g > -4, k, c[i] + np.rint(moitie * d).astype(int)), c[a:b] - 10), np.maximum(g, -4)
        v = note[i] + O[c[i], 0] + g - (_ecart(np.log(d / attendus[:, None]) / sigma, neuf) + [[0], [1], [1]][:len(attendus)]).min(0)
        mieux = np.nonzero(v > note[a:b])[0]
        note[a + mieux], qui[a + mieux] = v[mieux], np.stack([np.full(len(mieux), i), k[mieux]], 1)
    reste = V[-1] - V
    j, l = int(np.argmax(note - .1 * reste - 6. * (reste > 1))), []
    while qui[j, 0] >= 0:
        i, m = qui[j]
        if m >= 0:
            l.append((c[i], m, c[j]))
        j = i
    return np.array(l[::-1]).reshape(-1, 3)


# ---- Le son des lettres ----

def _lettres(S, y, part, dims=30, poids=.7):
    """Ce que vaut chaque sorte de son à chaque trame, pour un modèle qui n'a pas appris sur cette part. y : la sorte de son de chaque trame, -1 quand on ne sait pas."""
    l, d = np.zeros((S.n, len(SONS)), np.float32), S.X.shape[1]
    for f in range(PLIS):
        g = np.nonzero((part != f) & (y >= 0))[0]
        if not len(g):
            continue                       # un morceau si court qu'il tient dans une seule part : rien pour l'apprendre, et rien à en dire
        X, z = S.X[g], y[g]
        N, tout = np.bincount(z, minlength=len(SONS)).astype(float), X.mean(0)
        mu = (np.stack([np.bincount(z, X[:, k], len(SONS)) for k in range(d)], 1) + 30 * tout) / (N + 30)[:, None]
        R = X - mu[z].astype(np.float32)
        V = (R.T @ R / len(X)).astype(float)
        e, U = np.linalg.eigh(V + np.eye(d) * np.trace(V) / d * .01)       # les directions où les sons se distinguent le mieux
        B = U / np.sqrt(e)
        M = (mu - tout) @ B
        P = (B @ np.linalg.eigh((M * (N / N.sum())[:, None]).T @ M)[1][:, ::-1][:, :dims]).astype(np.float32)
        Z, C = S.X[part == f] @ P, (mu @ P).astype(np.float32)
        s = Z @ C.T - .5 * (C ** 2).sum(1)
        l[part == f] = poids * (s - s.max(1, keepdims=True))
    return l


def _aligner(T, lettres, a, l, qui, reste, suit, trace=False, entree=1, sortie=None):
    """Aligne d'un coup chaque moitié chantée (de la trame a, longue de l) sur chacune des moitiés du texte qui lui sont proposées (qui ; -1 : aucune). Rend leurs notes, et le chemin de la première.
    On commence dans un des premiers états (entree : combien), et l'on finit au dernier, ou n'importe où après « sortie »."""
    q = np.maximum(qui, 0)
    la, son = T.la[q] & (qui[..., None] >= 0), T.son[q]
    reste, suit = np.where(la, reste[q], -1e9), np.where(la, suit[q], -1e9)
    saute = la & np.pad(son[..., 1:] == 0, ((0, 0), (0, 0), (0, 1)))        # une pause se saute
    vaut = lambda t: np.where(la, lettres[np.minimum(a + t, len(lettres) - 1)[:, None, None], son], -1e9)
    rang = np.arange(la.shape[-1])
    D = np.where(rang < np.reshape(entree, (-1, 1, 1)), vaut(0), -1e9)
    code = np.zeros((l.max(), *la.shape), np.int8) if trace else None
    un, deux = np.full_like(D, -1e9), np.full_like(D, -1e9)
    for t in range(1, l.max()):
        x, s = D + suit, D + reste
        un[..., 1:], deux[..., 2:] = x[..., :-1], np.where(saute, x, -1e9)[..., :-2]
        G = np.maximum(np.maximum(s, un), deux)
        if trace:
            code[t] = np.where(G == s, 0, np.where(G == un, 1, 2))
        D = np.where((t < l)[:, None, None], G + vaut(t), D)
    f = T.long[q] - 1
    D = np.where(rang >= (np.maximum(f - 1, 0)[..., None] if sortie is None else np.reshape(sortie, (-1, 1, 1))), D, -1e9)      # la dernière pause aussi se saute
    f = D.shape[-1] - 1 - D[..., ::-1].argmax(-1)
    R = np.where(qui >= 0, D.max(-1), -np.inf)
    if not trace:
        return R
    chemins = []
    for k in range(len(l)):
        j, r = int(f[k, 0]), np.zeros(l[k], int)
        for t in range(l[k] - 1, -1, -1):
            r[t] = max(j, 0)
            j -= int(code[t, k, 0, j]) if t else 0
        chemins.append(r)
    return R, chemins


def _partager(T, S, a, l, qui):
    """Pour commencer, une moitié se partage entre ses sons : une voyelle dure trois fois une consonne."""
    chemins = []
    for t, d, q in zip(a, l, qui):
        s = T.son[q, :T.long[q]]
        c = np.cumsum(np.where(s == 0, 0., np.where(s < 4, 3., 1.)))
        v = np.pad(S.vif[t:t + d], (0, d))[:d]
        r = np.clip(np.cumsum(v) - .5, 0, None) / max(1, v.sum())
        chemins.append(np.minimum(np.searchsorted(c / max(c[-1], 1), r), len(s) - 1))
    return chemins


def reconnaitre(T, S, p, dits, sequence, part, tours=4):
    """Apprend le son des lettres sur le vers supposé de chaque passage, puis note chaque passage contre les vers voisins, dans l'ordre de la séquence.
    S'arrête dès que la reconnaissance ne progresse plus. Rend les notes [passages, voisins], la part des passages où le vers supposé l'emporte, et ce qu'il a appris : ce que vaut chaque son à chaque trame, et combien chacun dure."""
    a, l = p[:, :2].ravel(), np.stack([p[:, 1] - p[:, 0], p[:, 2] - p[:, 1]], 1).ravel()
    qui = (2 * sequence[dits][:, None] + [0, 1]).ravel()
    v = dits[:, None] + np.arange(-VOISINS, VOISINS + 1)
    v = np.where((v < 0) | (v >= len(sequence)), -1, sequence[np.clip(v, 0, len(sequence) - 1)])
    v = np.where((v == sequence[dits][:, None]) & (np.arange(2 * VOISINS + 1) != VOISINS), -1, v)      # le même vers, plus loin, n'est pas un rival
    voisins = np.where(v[:, None] < 0, -1, 2 * v[:, None] + np.array([0, 1])[:, None]).reshape(len(a), -1)
    chemins, mieux = _partager(T, S, a, l, qui), (None, -1., None)
    for k in range(tours):
        y = np.full(S.n, -1)
        for t, q, r in zip(a, qui, chemins):
            r = r[:S.n - t]
            y[t:t + len(r)] = T.son[q, r]
        lettres = _lettres(S, y, part)
        # Rester dans un état ou passer au suivant : d'après le temps que chaque sorte de son vient de durer.
        base = np.array([15.] + [5.] * 3 + [2.2] * (len(SONS) - 4))
        s = np.concatenate([T.son[q, r] for q, r in zip(qui, chemins)])
        neuf = np.concatenate([np.diff(r, prepend=-1) != 0 for r in chemins])
        moy = (np.bincount(s, minlength=len(SONS)) + 15 * base) / (np.bincount(s, neuf, len(SONS)) + 15)
        sort = np.clip(1 / moy, .004, .8)
        durees = np.log(1 - sort)[T.son], np.log(sort)[T.son]
        if k:
            R = np.concatenate([_aligner(T, lettres, a[i:i + 128], l[i:i + 128], voisins[i:i + 128], *durees) for i in range(0, len(a), 128)])
            R = R[::2] + R[1::2]
            nets = float(np.mean(R.argmax(1) == VOISINS))
            if nets <= mieux[1]:
                break
            mieux = R, nets, (lettres, sort)
        if k + 1 < tours:
            chemins = _aligner(T, lettres, a, l, qui[:, None], *durees, True)[1]
    return mieux


def bornes(T, S, p, v, modele, creux, lot=64):
    """Où les paroles, à elles seules, placent le début, la moitié et la fin de chaque passage. Son texte, entre la fin du passage d'avant et le début du suivant, est aligné d'un trait sur la voix
    alentour, une moitié de vers de chaque côté : il se pose où il veut. v : le vers de chaque passage ; modele : ce qu'a appris reconnaitre ; creux : là où rien ne commence. Rend des trames."""
    lettres, sort = modele
    n, large = len(p), (p[:, 2] - p[:, 0]) // 2
    a, b, M = np.maximum(p[:, 0] - large, 0), np.minimum(p[:, 2] + large, S.n), np.zeros((n, 3), int)
    suivi = np.concatenate([[False], p[1:, 0] - p[:-1, 2] < 15, [False]])
    for d in range(0, n, lot):
        g = np.arange(d, min(n, d + lot))
        textes = [[T.son[q, :T.long[q]] if q >= 0 else np.zeros(1, int) for q in (2 * v[i - 1] + 1 if suivi[i] else -1, 2 * v[i], 2 * v[i] + 1, 2 * v[i + 1] if suivi[i + 1] else -1)] for i in g]
        rangs = np.array([np.cumsum([len(e) for e in l]) for l in textes])
        U = types.SimpleNamespace(long=rangs[:, 3], la=np.arange(rangs.max()) < rangs[:, 3:])
        U.son = np.zeros(U.la.shape, int)
        U.son[U.la] = np.concatenate([e for l in textes for e in l])
        chemins = _aligner(U, lettres, a[g], (b - a)[g], np.arange(len(g))[:, None], np.log(1 - sort)[U.son], np.log(sort)[U.son], True, rangs[:, 1], rangs[:, 1])[1]
        M[g] = a[g][:, None] + np.stack([np.searchsorted(c, k[:3]) for c, k in zip(chemins, rangs)])
    plein = np.append(np.nonzero(~creux)[0], len(creux))                    # dans un silence, c'est sa fin qui compte
    M[:, :2] = plein[np.searchsorted(plein, M[:, :2]).clip(0, len(plein) - 1)]
    return M


# ---- Quel vers est dit dans chaque passage ----

def _chances(R, b, rien):
    Z = np.where(np.isfinite(R), R - R.max(1, keepdims=True), -np.inf)
    e = np.where(np.isfinite(Z), b * np.maximum(Z, -1e9), -np.inf)
    e = np.exp(e - np.logaddexp.reduce(e, 1, keepdims=True))
    return np.where(np.isfinite(Z), (1 - rien) * e + rien / np.isfinite(Z).sum(1, keepdims=True), 0)


def _poids(P):
    return np.maximum(np.log(np.maximum(P, 1e-30) / P.max(1, keepdims=True)), -25)


def _peser(R):
    """Ramène les notes des paroles à ce qu'elles valent : le facteur, et la part de passages où elles ne disent rien, qui rendent exactes les chances qu'elles annoncent. Rend les poids, et cette règle."""
    vaut = lambda regle: np.log(np.maximum(_chances(R, *regle)[:, VOISINS], 1e-6)).mean()
    regle = max(((b, rien) for b in np.append(0, np.geomspace(.001, 1, 25)) for rien in (.005, .01, .02, .05, .1, .2, .3, .45, .6)), key=vaut)
    return _poids(_chances(R, *regle)), regle


def _moyenne(v, n=9):
    """La part de vrais parmi les neuf passages les plus proches."""
    n = min(n, len(v))
    return np.mean(np.asarray(v, float)[np.clip(np.arange(len(v)) - n // 2, 0, len(v) - n)[:, None] + np.arange(n)], 1)


def ailleurs(T, p, dits, sequence, W, modele, regle, tout=120):
    """Là où plusieurs passages de suite ne se reconnaissent pas, la récitation a peut-être sauté des vers, ou repris plus haut : le leur n'est pas parmi leurs voisins.
    Rend, pour chacun, les places possibles entre les passages sûrs qui l'entourent, et ce que valent ses paroles à chacune."""
    bon, l = W[:, VOISINS] > -.01, {}
    part = _moyenne(bon)
    perdus, surs = part < .5 * bon.mean(), np.nonzero(bon & (part > .8 * bon.mean()))[0]
    if bon.mean() < .3 or not len(surs):
        return l
    lettres, sort = modele
    durees = np.log(1 - sort)[T.son], np.log(sort)[T.son]
    for i in np.nonzero(perdus)[0]:
        avant, apres = surs[surs < i], surs[surs > i]
        de = dits[avant[-1]] - 6 if len(avant) else dits[apres[0]] - tout // 2
        a = dits[apres[0]] + 7 if len(apres) else dits[avant[-1]] + tout // 2
        places = np.arange(max(0, min(de, dits[i] - VOISINS)), min(len(sequence), max(a, dits[i] + VOISINS + 1)))
        places = places[np.argsort(np.abs(places - dits[i]), kind='stable')[:tout]]
        voisins = 2 * sequence[places] + np.array([0, 1])[:, None]
        R = _aligner(T, lettres, p[i, :2], np.diff(p[i]), voisins, *durees)
        l[i] = places, _poids(_chances(R.sum(0, keepdims=True), *regle))[0]
    return l


PAS = [(1, 0.), (0, 5.), (-1, 9.), (2, 14.)] + [(k, 13. + k) for k in range(3, 13)] + [(-k, 9. + k) for k in range(2, 9)]      # ce que coûte, d'un passage au suivant, d'avancer d'autant de vers


def nommer(p, W, dits, sequence, lu=None, fin=None, loins={}, fois=1):
    """La place de chaque passage dans la séquence : la suivante d'ordinaire, la même si le vers est redit, la précédente si deux vers se redisent ensemble, plus rarement un saut.
    W : ce que valent les paroles ; loins : ce que rend ailleurs ; lu : l'instant où commençait chaque vers de la séquence. Un calage faux l'est souvent sur plusieurs vers de suite :
    c'est s'écarter de lui qui coûte ; en rester loin ne coûte presque rien, y revenir est gratuit. fois : combien de fois se dit chaque vers d'ordinaire, et le temps lu d'un vers se partage entre elles."""
    K, milieu, tours = len(sequence), (p[:, 0] + p[:, 2]) / 2 * SAUT, np.arange(fois)
    N = np.full((len(p), K), -60.)
    for i, d in enumerate(dits):
        c = d + np.arange(-VOISINS, VOISINS + 1)
        bon = (c >= 0) & (c < K)
        N[i, c[bon]] = W[i, bon]
    for i, (places, poids) in loins.items():
        N[i, places] = poids
    loin = np.zeros((len(p), fois, K))                                       # [passage, combientième fois, vers]
    if lu is not None:
        de = lu + np.diff(np.append(lu, fin)) * tours[:, None] / fois
        loin = np.maximum(de - milieu[:, None, None], 0) - np.maximum(milieu[:, None, None] - np.append(de.T.ravel()[1:], fin).reshape(K, fois).T, 0)
    N = N[:, None] - np.minimum(.08 * np.abs(loin), 3)
    cher = lambda e: np.minimum(np.abs(e), 4 + .1 * np.abs(e))
    bord = (6. if W.any() else 30.) * np.arange(K) * (lu is not None)      # tout le texte, d'ordinaire ; quand les paroles se taisent, les sous-titres disent seuls quel vers est dit
    F, qui = np.full((fois, K), -1e9), np.zeros((len(p), fois, K), int)
    F[0] = N[0, 0] - bord - cher(loin[0, 0])
    regle = np.mean(np.unique(dits, return_counts=True)[1] == fois)         # quitter un vers avant de l'avoir redit coûte autant que les vers se redisent régulièrement
    pas = [(s, c, 0 if s or fois == 1 else min(c + 1, fois - 1), prix * (s != 0 or c == fois - 1) + 5 * max(0, 2 * regle - 1) * (s != 0 and c < fois - 1)) for c in tours for s, prix in PAS if abs(s) < K]
    for i in range(1, len(p)):
        e = np.full((len(pas), fois, K), -1e9)
        for k, (s, c, d, prix) in enumerate(pas):
            ici, la = slice(max(s, 0), K + min(s, 0)), slice(max(-s, 0), K - max(s, 0))
            e[k, d, ici] = F[c, la] - prix - np.minimum(cher(loin[i, d, ici]), cher(loin[i, d, ici] - loin[i - 1, c, la]))
        qui[i], F = e.argmax(0), e.max(0) + N[i]
    v = [np.unravel_index(int(np.argmax(F - bord[::-1])), F.shape)]
    for i in range(len(p) - 1, 0, -1):
        s, c = pas[qui[i][v[-1]]][:2]
        v.append((c, v[-1][1] - s))
    return np.array([k for _, k in v[::-1]])


def rendre_moities(T, S, p, places, sequence, part, creux, bloc=48):
    """La seconde moitié s'annonce moins qu'un vers : l'oreille apprend aussi bien l'attaque de la syllabe d'après, et toutes glissent ensemble. Chaque glissement commun s'essaie donc sur quelques dizaines de passages.
    Prise trop tôt, la moitié ne perd qu'un peu de la tenue d'avant, et les paroles s'en accommodent ; prise trop tard, elle perd sa première syllabe, et leur note tombe. On part de la dernière place avant cette chute ;
    de là, les paroles tirent chacune vers la sienne, un peu à chaque tour, et l'on va deux fois plus loin qu'elles. Rend leurs instants, en secondes."""
    k, d = np.arange(S.n), max(0, (len(p) - bloc) // 2)
    q, v = p[d:d + bloc], places[d:d + bloc]
    ici, pas = np.where((k >= q[0, 0]) & (k < q[-1, 2]), part, -1), max(2, int(round(.03 * np.median(q[:, 2] - q[:, 0]))))

    def glisser(p, x):
        return np.stack([p[:, 0], np.clip(p[:, 1] + np.rint(x).astype(int), p[:, 0] + 10, np.maximum(p[:, 2] - 10, p[:, 0] + 10)), p[:, 2]], 1)

    def noter(x):
        z = glisser(q, x)
        return float(reconnaitre(T, S, z, v, sequence, ici, 2)[0][:, VOISINS].sum() / (z[:, 2] - z[:, 0]).sum())
    l = [2 * pas * i for i in range(-4, 5)]
    notes = np.array([noter(x) for x in l])
    haut = notes.max()
    seuil = haut - .45 * (haut - notes[notes > 3 * haut].min())             # au-delà, une moitié n'a plus la place de ses paroles
    x = max(y for y, n in zip(l, notes) if n >= seuil)
    q = glisser(q, x + pas * (noter(x + pas) >= seuil))
    for tour in range(8):
        e = bornes(T, S, q, sequence[v], reconnaitre(T, S, q, v, sequence, ici)[2], creux)[:, 1] - q[:, 1]
        q = glisser(q, e + 2 * np.median(e))
        if tour > 2 and abs(np.median(e)) < 1:
            break
    z = glisser(p, np.median(q[:, 1] - p[d:d + bloc, 1]))
    return bornes(T, S, z, sequence[places], reconnaitre(T, S, z, places, sequence, part)[2], creux)[:, 1] * SAUT


# ---- Repartir de rien ----

def _pied(p, k):
    """Le même découpage, commencé k quarts de vers plus loin."""
    q = np.stack([p[:, 0], (p[:, 0] + p[:, 1]) / 2, p[:, 1], (p[:, 1] + p[:, 2]) / 2], 1).ravel()
    i = np.arange(k, len(q) - 4, 4)
    return np.rint(np.stack([q[i], q[i + 2], q[i + 4]], 1)).astype(int)


def _selon(p, mots):
    """Les mêmes passages, là où les paroles les placent, quand elles les y laissent entiers."""
    z = np.maximum.accumulate(mots.ravel()).reshape(-1, 3)
    return np.where((np.diff(z, axis=1) > 10).all(1)[:, None], z, p)


def _accord(p, mots):
    """La part des débuts que les paroles confirment."""
    return float(np.mean(np.abs(mots[:, 0] - p[:, 0]) * SAUT < PRES))


def _surs(p, W, mots):
    """Les passages dont on peut apprendre : leurs paroles les nomment, et les placent au même endroit. Tous, s'il y en a trop peu."""
    bons = (W[:, VOISINS] >= 0) & (np.abs(mots[:, 0] - p[:, 0]) * SAUT < PRES)
    return bons if bons.sum() >= max(ASSEZ, .3 * len(p)) else np.ones(len(p), bool)


def reprises_du_souffle(voix, court=.12):
    """Les silences de la voix, d'un souffle au moins : [début, fin], en trames. Ce qui précède le premier son en est un, si court soit-il."""
    c = np.diff(np.concatenate([[0], voix.astype(int), [0]]))
    de, a = np.nonzero(c > 0)[0], np.nonzero(c < 0)[0]
    z = np.array([(x, y) for x, y in zip([0, *a[:-1]], de) if not x or (y - x) * reperes.PAS >= court], float).reshape(-1, 2)
    return z * reperes.PAS / SAUT


def souffles(p, z):
    """Quels débuts suivent un silence, à un septième de seconde près."""
    return np.abs(z[:, 1, None] - p[:, 0]).min(0, initial=1e9) < 8


def au_souffle(p, z):
    """Presque tous les vers d'une voix commencent à la fin d'un silence. Quand le découpage les met tous à côté, il a pris une syllabe du vers d'avant, ou laissé la première : cela s'apprend aussi bien que le juste.
    Rend les mêmes passages, chacun remis à la fin du plus long silence voisin ; None s'il n'y a rien à reprendre."""
    if not len(z) or souffles(p, z).mean() > .5:
        return None
    q, large = p.copy(), .36 * np.median(p[:, 2] - p[:, 0])
    pres = np.abs(z[:, 1, None] - p[:, 0]) < large
    if pres.any(0).mean() < .7:
        return None
    k = np.where(pres, (z[:, 1] - z[:, 0])[:, None], 0).argmax(0)
    q[:, 0] = np.where(pres.any(0), np.rint(z[k, 1]), p[:, 0])
    suivi = p[1:, 0] == p[:-1, 2]
    q[:-1, 2] = np.where(suivi, q[1:, 0], p[:-1, 2])
    q = q[(np.diff(q, axis=1) > 10).all(1)]
    return q if len(q) >= max(ASSEZ, .8 * len(p)) else None


def a_l_heure(p, lus, attaques):
    """Une voix qui enchaîne les vers sans un silence ne dit pas elle-même où chacun commence : la tenue qui ferme un vers s'attaque aussi franchement que le premier mot du suivant.
    Quand les débuts trouvés sont tous, d'autant, à côté de ceux des sous-titres, ce sont eux qu'on croit : on repart de l'attaque la plus proche de chacun. lus : l'instant lu de chaque passage, en trames ; nan pour un vers redit.
    Rend les passages, ou None s'il n'y a rien à reprendre."""
    e = p[:, 0] - lus
    loin = np.nanmedian(e)
    if np.isfinite(e).sum() < max(ASSEZ, .6 * len(p)) or abs(loin) * SAUT < .3 or np.nanmedian(np.abs(e - loin)) * SAUT > .3:
        return None
    vus = np.where(np.isfinite(e), lus, p[:, 0] - loin)
    k = np.abs(attaques.trame[None] - vus[:, None])
    q, d = p.copy(), np.where(k.min(1) * SAUT < .15, attaques.trame[k.argmin(1)], np.rint(vus)).astype(int)
    suivi = p[1:, 0] == p[:-1, 2]
    q[:, 1] = np.rint(d + (p[:, 1] - p[:, 0]))
    q[:, 0], q[:, 2] = d, p[:, 2] - int(loin)
    q[:-1, 2] = np.where(suivi, d[1:], q[:-1, 2])
    q = q[(np.diff(q, axis=1) > 10).all(1)]
    return q if len(q) >= max(ASSEZ, .8 * len(p)) else None


def plus_loin(p, attaques):
    """Les mêmes passages, chacun commencé à la plus franche des attaques qui suivent la sienne : la tenue du vers d'avant laissée à ce vers."""
    q, large = p.copy(), .36 * np.median(p[:, 2] - p[:, 0])
    for i, d in enumerate(p[:, 0]):
        a, b = np.searchsorted(attaques.trame, (d + 10, d + large))
        if b > a:
            q[i, 0] = attaques.trame[a + int(attaques.force[a:b].argmax())]
    q[:, 1] += q[:, 0] - p[:, 0]
    suivi = p[1:, 0] == p[:-1, 2]
    q[:-1, 2] = np.where(suivi, q[1:, 0], p[:-1, 2])
    q = q[(np.diff(q, axis=1) > 10).all(1)]
    return q if len(q) >= max(ASSEZ, .8 * len(p)) else None


def amorcer(T, S, p, dits, sequence, part, creux, recouper, dire, bloc=48):
    """Quand les paroles ne se reconnaissent pas, le calage de départ a pris une moitié ou un pied pour un début de vers, ou glissé de plusieurs vers.
    Sur quelques dizaines de passages, chaque place possible se juge aux paroles, et la bonne l'emporte de loin ; de là, de proche en proche, tout l'enregistrement.
    recouper(passages, de, a, mots, surs) redécoupe la voix entre deux trames. Rend (passages, places, ceux qui sont sûrs), ou None. L'instant des sous-titres ne compte plus : ils se sont trompés."""
    def juger(q, v, tours=3):
        ici = np.where((np.arange(S.n) >= q[0, 0]) & (np.arange(S.n) < q[-1, 2]), part, -1)
        return reconnaitre(T, S, q, v, sequence, ici, tours)

    def accorder(q, v, tours):
        """Les paroles nomment les passages, puis les déplacent, jusqu'à ce que tout s'accorde. Rend le meilleur état : (sa note, passages, places, ceux qui sont sûrs)."""
        mieux = (-1., q, v, None)
        for k in range(tours):
            R, vu, modele = juger(q, v)
            W = _peser(R)[0]
            v = nommer(q, W, v, sequence)
            mots = bornes(T, S, q, sequence[v], modele, creux)
            note, surs = _accord(q, mots) + vu, _surs(q, W, mots)
            mieux = max(mieux, (note, q, v, surs), key=lambda e: e[0])
            if note > 1.6 or k + 1 == tours:
                break
            z = _selon(q, mots)
            r = recouper(q, z[0, 0], z[-1, 2], mots, surs)
            if len(r) < ASSEZ:
                break
            v, q = v[np.abs(z.sum(1) - r.sum(1)[:, None]).argmin(1)], r
        return mieux
    n, pas = min(bloc, len(p)), int(np.median(p[:, 2] - p[:, 0]))
    milieu = (len(p) - n) // 2
    for d, decalages in ((0, range(-4, 5)), (milieu, [e for e in range(-8, 9) if milieu or abs(e) > 4])):
        essais = []
        for k in range(4):
            pied = _pied(p[d:d + n + 1], k)
            q = recouper(pied, pied[0, 0] - pas // 4, pied[-1, 2])[:n]
            if len(q) < ASSEZ:
                continue
            centre = dits[np.abs(p[:, 0] - q[len(q) // 2, 0]).argmin()] - len(q) // 2
            for e in decalages:
                v = centre + e + np.arange(len(q))
                if v[0] > -n // 4 and v[-1] < len(sequence) + n // 4:
                    v = np.clip(v, 0, len(sequence) - 1)
                    essais.append((juger(q, v, 2)[1], len(essais), q, v))
        if not essais:
            continue
        # Un vers redit décale la suite, et un pied glisse : les meilleures places se jugent une fois les passages renommés et replacés.
        finale = []
        for _, _, q, v in sorted(essais, reverse=True, key=lambda e: e[:2])[:6]:
            finale.append(accorder(q, v, 5))
            if finale[-1][0] > 1.6:
                break
        vu, sur, v, surs = max(finale, key=lambda e: e[0])
        dire(f'reprise à zéro, sur {n} passages : {50 * vu:.0f} % reconnus, contre {100 * np.median([e[0] for e in essais]):.0f} % au hasard')
        if vu >= .9:
            break
    else:
        return None
    for _ in range(40):                                                     # l'oreille n'apprend que de ce qui est reconnu, et l'on gagne un quart de chaque côté
        large = (len(sur) // 4 + 2) * int(np.median(sur[surs, 2] - sur[surs, 0]))
        q = recouper(sur, sur[0, 0] - large, sur[-1, 2] + large, None, surs)
        if len(q) < ASSEZ:
            break
        a, b = (int(np.abs(q[:, 0] - t).argmin()) for t in (sur[0, 0], sur[-1, 0]))
        w = v[np.abs(q[a:b + 1, 0, None] - sur[:, 0]).argmin(1)]
        w = np.concatenate([w[0] - np.arange(a, 0, -1), w, w[-1] + 1 + np.arange(len(q) - b - 1)])
        note, q, w, bons = accorder(q, np.clip(w, 0, len(sequence) - 1), 2)
        if note < vu - .3:                                                  # le fil se perd : l'état d'avant valait mieux
            break
        fini, vu, sur, v, surs = q[0, 0] > sur[0, 0] - 5 and q[-1, 2] < sur[-1, 2] + 5, note, q, w, bons
        if fini:
            break
    return sur, v, surs


# ---- Tout ensemble ----

def caler(x, vers, lus, fin, fois=None, dire=lambda s: None):
    """Reprend un calage déjà fait et le refait sur la voix. lus : [instant en ms, vers] de chaque sous-titre, dans l'ordre ; fin : celle du dernier, en ms.
    Rend comme reperes.suivre : (repères, doute par passage, {fois, demi, biais, ecarts, redits, …}), avec « reconnues », la part des passages reconnus à leurs paroles, « confirmes », celle des débuts que les paroles
    placent au même endroit (None sans voyelles), et « repris », quand il a fallu repartir de rien."""
    ouie, T = reperes._entendre(x), Texte(vers)
    S = Son(x, ouie[0]['A'])
    r = _caler(ouie, S, T, lus, fin, fois, dire)
    if not r[2].get('perdu'):
        return r
    # Les instants lus étaient faux ; ce qu'on en avait tiré, combien de fois se dit chaque vers et où finit la voix, l'était donc aussi. Tout se refait depuis les débuts trouvés, et les paroles tranchent.
    note = lambda y: (y[2].get('reconnues') or 0) + (y[2].get('confirmes') or 0)

    def essayer(*a):
        """Un autre départ. S'il ne mène à rien, ce qu'on a déjà reste."""
        try:
            z = _caler(ouie, S, T, *a)
        except SystemExit:
            return r
        return z if z[2].get('reconnues') is not None else r
    if r[2]['compte'] > 1 and note(r) < 1.97:
        dire('la même reprise, à un passage par vers')
        r = max(r, essayer(lus, fin, 1, dire), key=note)
    if not r[2].get('repris'):
        return r
    lu, e = np.array([a for a, _ in lus]) / 1000, r[2]['ecarts']
    la = np.nonzero(np.isfinite(e))[0]
    if len(la) < ASSEZ:
        return r
    pas = float(np.median(np.diff((lu + e)[la]) / np.diff(la)))
    neufs = np.interp(np.arange(len(lu)), la, (lu + e)[la]) + pas * (np.minimum(np.arange(len(lu)) - la[0], 0) + np.maximum(np.arange(len(lu)) - la[-1], 0))
    neufs = np.maximum.accumulate(np.maximum(neufs, 0) + .001 * np.arange(len(lu)))
    dire('tout se refait depuis les débuts trouvés')
    z = essayer([[int(round(1000 * a)), v] for a, (_, v) in zip(neufs, lus)], int(1000 * max(fin / 1000 + np.median(e[la][-7:]), neufs[-1] + pas)), fois, dire, False)
    if z is r or note(z) < note(r) - .1:
        return r
    e = z[2]['ecarts'] + np.round(1000 * neufs) / 1000 - lu
    return z[0], z[1], dict(z[2], repris=True, ecarts=e, biais=_biais(e, lu))


def _biais(e, lu):
    """Le décalage commun des temps lus. Le premier sous-titre part souvent du début du fichier, pas de la voix."""
    return float(np.nanmedian(e[1:] if lu[0] < 1.5 and len(e) > 1 else e))


def _caler(ouie, S, T, lus, fin, fois, dire, lus_fiables=True):
    m, t, w, hors, _ = ouie
    sequence, lu = np.array([v for _, v in lus]), np.array([a for a, _ in lus]) / 1000
    try:
        r, doute, info = reperes.suivre(None, lus, fin, fois, dire, ouie)
    except reperes.Perdu:
        if len(lus) < ASSEZ:
            raise
        a = np.append(lu, max(fin / 1000, lu[-1] + 1))
        p, dits, info = np.stack([a[:-1], (a[:-1] + a[1:]) / 2, a[1:]], 1), np.arange(len(lus)), dict(fois=1, biais=0.)
        p, r = p[p[:, 2] < t[-1] + 1], None
        dits = dits[:len(p)]
    else:
        p = np.array([[r[i][0], r[i + 1][0], next((y[0] for y in r[i + 2:] if y[2] != 2), 1000 * min(fin / 1000, t[-1]))] for i in range(len(r)) if r[i][1] >= 0 and r[i][2] != 2]) / 1000
        dits = np.array(info['places'])
    p = np.rint(p / SAUT).astype(int)
    if len(p) < ASSEZ:
        if r is None:
            raise reperes.Perdu()
        return r, doute, info                  # trop peu de vers pour en apprendre quoi que ce soit
    libre = lu[0] < 1.5
    debut = int((np.argmax(m['voix']) * reperes.PAS if libre else max(0, lu[0] + info['biais'] - 4)) / SAUT)
    dit, tus = silences(m['voix'])
    creux, pauses = creuses(dit, S.n), reprises_du_souffle(m['voix'])

    def borne(p, dits):
        """Où finit le dernier vers. La fin lue n'est souvent qu'à peu près juste, et des temps qui dérivent s'écartent de plus en plus : l'écart des derniers vers compte seul. De là, jusqu'où se tait la voix, sans qu'un autre vers y tienne."""
        neuf = np.append(True, np.diff(dits) != 0)
        e = float(np.median((p[neuf, 0] * SAUT - lu[dits[neuf]])[-7:]))
        b = max(fin / 1000 + e, lu[-1] + e + 1.3 * np.median(p[:, 2] - p[:, 0]) * SAUT)
        l = np.nonzero(m['voix'][:max(2 * int(min(t[-1], b) / SAUT), 1)])[0]
        return min(int(l[-1]) // 2 + 5 if len(l) else S.n, S.n - 1)
    sigma, ecart, reconnues, W, mots, accord, attaques = .12, .04, None, None, None, None, Attaques(m, t[:-1], w[:-1], creux)
    moitie = lambda p: float(np.median((p[:, 1] - p[:, 0]) / np.maximum(p[:, 2] - p[:, 0], 1)))
    milieu = lambda y: (y[:, 0] + y[:, 2]) / 2

    def ecouter(p, part, sigma=.12, ecart=.04, mots=None, morceau=None, surs=slice(None)):
        """L'oreille apprend des passages sûrs, là où les paroles les placent si on le lui dit, et redécoupe la voix : toute, ou un morceau."""
        de, a = (debut, bout) if morceau is None else np.clip(morceau, debut, bout)
        if mots is not None:
            p = _selon(p, mots)
        O = oreille(S, p, part, surs=surs) if morceau is None else oreille(S, p, part, de, a + 1, surs)
        if appui is not None and morceau is None:
            O[:, :2] += appui
        if mots is not None:                   # et les paroles votent pour l'instant
            for h in (0, 1):
                plus = np.zeros(S.n)
                for k in range(10, -1, -1):    # du plus loin au plus près : le plus proche a le dernier mot
                    plus[np.clip([mots[:, h] - k, mots[:, h] + k], 0, S.n - 1)] = 3 * (1 - k / 11)
                O[:, h] += plus * (O[:, h] > -6)
        O[creux] = -10
        doux = np.stack([np.roll(O, d, 0) for d in range(-3, 4)]).max(0)
        if libre and de == debut:
            O[debut, 0] = 5                    # rien ne précède le premier son de l'enregistrement : l'oreille n'en juge pas
        q = decouper(O, allure(p[surs]), moitie(p[surs]), de, a, sigma, ecart, dit, tus, 0 if morceau is None else float(np.median(p[surs, 2] - p[surs, 0])))
        if not len(q):
            return q, None, O
        instants = np.stack([attaques.poser(q[:, 0], doux), attaques.poser(q[:, 1], doux, True)], 1)
        suivi = np.append(q[1:, 0] == q[:-1, 2], False)
        z = np.rint(instants / SAUT).astype(int)
        z = np.column_stack([z, np.where(suivi, np.append(z[1:, 0], 0), q[:, 2])])
        bon = (np.diff(z, axis=1) > 5).all(1)                               # deux attaques si proches ne sont pas un début et une moitié
        q[bon], instants = z[bon], np.where(bon[:, None], instants, q[:, :2] * SAUT)
        return q, instants, O

    def ce_que_valent(p, dits):
        """Ce que les temps lus disent encore, là où les paroles sont couvertes : à chaque trame, combien un début, puis une seconde moitié, y sont plus probables qu'ailleurs. Chacun se juge à ses voisins, décalage retiré :
        plus ils tombent juste dans cet enregistrement, plus ils comptent ; des temps au hasard ne pèsent rien."""
        neuf = np.append(True, np.diff(dits) != 0) & (~libre | (dits > 0))
        if neuf.sum() < ASSEZ:
            return None
        k, a = np.unique(dits[neuf], return_index=True)
        e = p[neuf][a, 0] * SAUT - lu[k]
        voisin = np.array([np.median(e[i:i + 11]) for i in np.clip(np.arange(len(e)) - 5, 0, max(0, len(e) - 11))])
        s, pas = max(1.48 * float(np.median(np.abs(e - voisin))), .1), float(np.median(p[:, 2] - p[:, 0])) * SAUT
        part = float(np.clip(1 - np.sum(np.abs(e - voisin) < 3 * s) / len(p), .05, .95))       # les débuts qu'ils n'annoncent pas : un vers redit, un temps faux
        g = np.zeros(S.n)
        for c in (lu + np.interp(np.arange(len(lu)), k, voisin))[int(libre):] / SAUT:
            i = np.arange(max(0, int(c - 4 * s / SAUT)), min(S.n, int(c + 4 * s / SAUT) + 1))
            g[i] = np.maximum(g[i], np.exp(-.5 * ((i - c) * SAUT / s) ** 2))
        return np.stack([np.log(part + (1 - part) * max(pas / (2.5 * s), 1) * g), np.log(1 - (1 - part) * g * min(pas / (10 * s), 1))], 1)
    appui = None
    prevus, repris, perdu, etats, reprises, tour, dernier, surs = lu + info['biais'], False, False, [], [], -1, 7, slice(None)
    while tour < dernier:
        tour += 1
        bout = borne(p, dits)
        part = (np.arange(S.n) / (3 * np.median(p[:, 2] - p[:, 0]))).astype(int) % PLIS
        q, instants, O = ecouter(p, part, sigma, ecart, mots if accord and accord < .6 else None, surs=surs)
        if len(q) < ASSEZ:
            break
        dits, avant = dits[np.abs(milieu(p) - milieu(q)[:, None]).argmin(1)], p
        p, W, loins = q, np.zeros((len(q), 2 * VOISINS + 1)), {}
        if T.lisible:
            R, reconnues, modele = reconnaitre(T, S, p, dits, sequence, part)
            z = au_milieu_de_la_voix(avant, dit)
            if not tour and not repris and reconnues < .9 and np.median(np.abs(z[:, 1] - avant[:, 1])) > .08 * np.median(avant[:, 2] - avant[:, 0]):
                y = ecouter(z, part, sigma, ecart)
                if len(y[0]) >= ASSEZ:         # les paroles disent laquelle des deux places est la bonne
                    v = dits[np.abs(milieu(p) - milieu(y[0])[:, None]).argmin(1)]
                    l = reconnaitre(T, S, y[0], v, sequence, part)
                    dire(f'seconde moitié au milieu de la voix : {100 * l[1]:.0f} % reconnus, contre {100 * reconnues:.0f} %')
                    if l[1] > reconnues + .05:
                        (q, instants, O), (R, reconnues, modele), dits, p = y, l, v, y[0]
                        W = np.zeros((len(p), 2 * VOISINS + 1))
            if not tour and not repris and reconnues < .5 and (mieux := amorcer(T, S, p, dits, sequence, part, creux, lambda q, de, a, mots=None, surs=slice(None): ecouter(q, part, mots=mots, morceau=(de, a), surs=surs)[0], dire)):
                W, avant = _peser(R)[0], bornes(T, S, p, sequence[dits], modele, creux)
                etats.append((reconnues + _accord(p, avant), p, dits, instants, O, W, avant, reconnues, _accord(p, avant)))      # la reprise peut faire moins bien : l'état d'avant reste un candidat
                (p, dits, surs), repris, perdu = mieux, True, True
                k, i = np.unique(dits, return_index=True)
                prevus = np.interp(np.arange(len(sequence)), k, p[i, 0] * SAUT)      # ses propres débuts remplacent ceux des sous-titres
                continue
            W, regle = _peser(R)
            loins = ailleurs(T, p, dits, sequence, W, modele, regle)
        neufs = nommer(p, W, dits, sequence, prevus, fin / 1000, loins, info['fois'])
        change, dits = int((neufs != dits).sum()), neufs
        if T.lisible:
            mots = bornes(T, S, p, sequence[dits], modele, creux)
            accord, surs = _accord(p, mots), _surs(p, W, mots)
        hors_du_pas = np.log((p[:, 2] - p[:, 0]) / _voisins(p[:, 2] - p[:, 0]))
        sigma = float(np.clip(2.2 * np.median(np.abs(hors_du_pas)), .05, .12))
        ecart = float(np.clip(2.2 * np.median(np.abs((p[:, 1] - p[:, 0]) / (p[:, 2] - p[:, 0]) - moitie(p))), .012, .04))
        appui = ce_que_valent(p, dits) if lus_fiables and not repris and (reconnues is None or reconnues < .85) else None
        dire(f'écoute {tour + 1} : {len(p)} passages' + (f', {100 * reconnues:.0f} % reconnus à leurs paroles, {100 * accord:.0f} % des débuts confirmés' if T.lisible else '') + (f', {change} changent de vers' if change else ''))
        etats.append(((reconnues or 0) + (accord or 0), p, dits, instants, O, W, mots, reconnues, accord))
        if tour == dernier < 11 and len(etats) > 1 and etats[-1][0] > etats[-2][0] + .05:
            dernier += 1                       # les paroles confirment encore plus de débuts d'un tour à l'autre : ce n'est pas le moment de s'arrêter
        if tour == dernier or not change and len(avant) == len(p) and np.mean(np.abs(avant - p)[:, :2] <= 2) > .98:
            sans = souffles(p, pauses).mean() < .5          # aucun silence ne dit où commence un vers : on essaie aussi les autres places, et les paroles tranchent
            essais = [] if reprises else [('à la fin des silences', -.15, lambda: au_souffle(p, pauses))]
            sans = sans and max(e[0] for e in etats) < 1.97
            if sans and not repris and not reprises:
                premier = np.array([k not in dits[:i] for i, k in enumerate(dits)])
                essais.append(('aux sous-titres', .03 if T.lisible else -.15, lambda: a_l_heure(p, np.where(premier, lu[dits] / SAUT, np.nan), attaques)))
            if sans and T.lisible and len(reprises) < 2:
                essais.append(('une syllabe plus loin', .03, lambda: plus_loin(p, attaques)))
            for ou, marge, essai in essais:
                if (z := essai()) is not None:
                    break
            else:
                break
            dire(f'{100 * souffles(p, pauses).mean():.0f} % des débuts seulement suivent un silence : reprise {ou}')
            dits, p, mots, accord, surs = dits[np.abs(milieu(p) - milieu(z)[:, None]).argmin(1)], z, None, None, slice(None)
            reprises.append((len(etats), marge))
            tour, dernier = 2, 7                # tout s'apprend de nouveau, d'un début à l'autre
    if not etats:
        if r is None:
            raise reperes.Perdu()
        return r, doute, info
    # Les derniers tours affinent ; mais si l'un d'eux a perdu le fil, un état d'avant valait mieux.
    premier = etats[0]
    garde = etats[:reprises[0][0]] if reprises else etats
    for (de, marge), a in zip(reprises, [k for k, _ in reprises[1:]] + [len(etats)]):
        if etats[de:a] and max(e[0] for e in etats[de:a]) > max(e[0] for e in garde) + marge:
            garde = etats[de:a]
    etats = garde
    haut = max(e[0] for e in etats)
    choisi = next(e for e in etats[::-1] if e[0] > haut - .06)
    _, p, dits, instants, O, W, mots, reconnues, accord = choisi
    repris = repris and choisi is not premier
    # Ce qui demande une oreille : un début qui ne ressemble pas aux autres, un pas inégal, des paroles qui disent un autre vers, un vers redit que les paroles ne confirment pas.
    rare = lambda o: np.clip((5 - o) / 8, 0, 1)
    d = np.maximum(rare(O[p[:, 0], 0]), .8 * rare(O[p[:, 1], 1]))
    if reconnues is not None and reconnues > .85 and accord > .85:      # d'un groupe dont les mots se couvrent, l'oreille reste le meilleur juge
        part = (np.arange(S.n) / (3 * np.median(p[:, 2] - p[:, 0]))).astype(int) % PLIS
        instants, p = instants.copy(), p.copy()
        instants[:, 1] = attaques.pres(rendre_moities(T, S, p, dits, sequence, part, creux), instants[:, 0], p[:, 2] * SAUT)
        p[:, 1] = np.clip(np.rint(instants[:, 1] / SAUT), p[:, 0] + 5, np.maximum(p[:, 2] - 5, p[:, 0] + 5))
    for duree in (p[:, 2] - p[:, 0], p[:, 1] - p[:, 0], p[:, 2] - p[:, 1]):
        e = np.abs(np.log(duree / _voisins(duree)))
        d = np.maximum(d, np.clip(e / max(9 * np.median(e), .09), 0, 1) * .8)
    v = sequence[dits]
    if reconnues is not None and reconnues > .85:
        d = np.maximum(d, np.where(W[:, VOISINS] < 0, .7, 0))
    if accord is not None and accord > .85:
        d = np.maximum(d, np.where(np.abs(mots[:, 0] - p[:, 0]) * SAUT > PRES, .7, 0))
    fois_dit = np.bincount(v)[v]               # un vers redit bien plus que les autres est souvent autre chose : un refrain, une annonce
    d = np.maximum(d, np.where(fois_dit > np.median(np.bincount(v)[np.unique(v)]) + (2 if reconnues is not None and reconnues > .85 else 0), .5, 0))
    # Une partie entière peut être perdue dans une voix bien calée ailleurs : la note d'ensemble n'en dirait rien.
    faibles = []
    if accord is not None:
        faible = _moyenne(((W[:, VOISINS] >= 0) & (np.abs(mots[:, 0] - p[:, 0]) * SAUT < PRES)).astype(float)) < .5
        d = np.maximum(d, np.where(faible, .7, 0))
        bords = np.nonzero(np.diff(np.concatenate([[0], faible.astype(int), [0]])))[0]
        faibles = [(i, j) for i, j in zip(bords[::2].tolist(), (bords[1::2] - 1).tolist()) if j - i >= 4]
    souffle = souffles(p, pauses)
    if souffle.mean() > .8:
        d = np.maximum(d, np.where(souffle, 0, .6))
    r, doute, dits_deja, redits = [], [], set(), []
    for i, ((a, b), k) in enumerate(zip(instants.tolist(), v.tolist())):
        r += [[int(round(a * 1000)), k, int(k not in dits_deja)], [int(round(b * 1000)), k, 2]]
        doute.append(round(float(d[i]), 2))
        if k in dits_deja:
            redits.append(k)
        dits_deja.add(k)
        c, suite = p[i, 2] * SAUT, instants[i + 1, 0] if i + 1 < len(p) else None
        if suite and suite - c > .5:           # la voix dit autre chose avant le vers suivant : un refrain, une annonce
            voix = lambda s: hors[np.searchsorted(t, s).clip(0, len(t) - 1)]
            if voix(suite) - voix(c) > 2:
                r.append([int(round(c * 1000)), -1, 0])
                doute.append(.6)
    premiers = [next((instants[i, 0] for i in np.nonzero(dits == k)[0]), np.nan) for k in range(len(lu))]
    e = np.array(premiers) - lu
    demi = [float(np.median(p[:, 1] - p[:, 0]) * SAUT), float(np.median(p[:, 2] - p[:, 1]) * SAUT)]
    return r, doute, dict(info, fois=int(np.median(np.unique(dits, return_counts=True)[1])), compte=info['fois'], demi=demi, ecarts=e, biais=_biais(e, lu), redits=redits, reconnues=reconnues, confirmes=accord, repris=repris, perdu=perdu,
                          souffles=float(souffle.mean()),
                          faibles=[(int(round(instants[i, 0] * 1000)), int(v[i]), int(round(instants[j, 0] * 1000)), int(v[j])) for i, j in faibles])
