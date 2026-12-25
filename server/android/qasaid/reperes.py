"""Propose les repères d'un enregistrement : le début de chaque vers, de sa seconde moitié et de ses reprises.
Ce sont des propositions : un repère n'est juste qu'une fois vérifié à l'oreille.

Ce que l'on sait d'une qaṣîda, et qui suffit à la découper sans rien comprendre aux paroles :
  - le nombre de vers est connu, et tous ont le même mètre : leurs durées sont voisines ;
  - un vers commence sur une attaque de la voix, souvent après une respiration ;
  - l'air revient à chaque vers : une moitié ressemble à toutes les moitiés de même rang ;
  - une reprise redit les mêmes mots que le vers qu'elle suit, un refrain revient tel quel tout au long.
Le meilleur découpage de tout l'enregistrement est cherché d'un seul coup (programmation dynamique) : une erreur locale ne décale pas la suite.
Des repères déjà posés au doigt servent de points d'appui : ils donnent l'allure, l'air et l'ordre des reprises, et sont recalés sur l'attaque."""
import numpy as np

F, PAS = 16000, .01
MAIN = .1            # le tremblement d'un doigt, en secondes, une fois son retard moyen retiré


# ---- Ce que l'on mesure, toutes les 10 ms ----

def _trames(x, n, saut, noyau, taille=2048):
    """Le spectre de puissance, passé tout de suite dans un noyau de bandes : l'enregistrement entier ne tient jamais en mémoire."""
    x = np.pad(x, (n // 2, n // 2 + saut))
    nb = (len(x) - n) // saut
    vue = np.lib.stride_tricks.sliding_window_view(x, n)[::saut][:nb]
    f = np.hanning(n).astype(np.float32)
    return np.concatenate([(np.abs(np.fft.rfft(vue[i:i + taille] * f)) ** 2).astype(np.float32) @ noyau for i in range(0, nb, taille)])


def mesures(x):
    x = np.asarray(x, np.float32)
    mel = lambda h: 2595 * np.log10(1 + h / 700)
    bords = 700 * (10 ** (np.linspace(mel(130), mel(6500), 26) / 2595) - 1)
    hz = np.fft.rfftfreq(512, 1 / F)
    bandes = np.stack([np.clip(np.minimum((hz - a) / (b - a), (c - hz) / (c - b)), 0, None) for a, b, c in zip(bords, bords[1:], bords[2:])], 1).astype(np.float32)
    P = _trames(x, 512, int(F * PAS), bandes)
    plancher = np.percentile(P.sum(1), 3) + 1e-9
    L = np.log10(P + plancher / 24 + 1e-10)
    # L'air : douze notes, quelle que soit l'octave. Un groupe et une personne seule donnent ainsi le même dessin.
    hz = np.fft.rfftfreq(4096, 1 / F)
    demi = 12 * np.log2(np.maximum(hz, 1) / 55)
    notes = np.stack([np.exp(-.5 * (((demi - k + 6) % 12 - 6) / .45) ** 2) * (hz > 180) * (hz < 2200) for k in range(12)], 1).astype(np.float32)
    A = np.sqrt(_trames(x, 4096, int(F * PAS) * 2, notes)).repeat(2, 0)[:len(L)]
    A = np.pad(A, ((0, len(L) - len(A)), (0, 0)), 'edge')
    e = 10 * np.log10(P.sum(1) + plancher)
    voix = e > np.percentile(e, 3) + .35 * (np.percentile(e, 95) - np.percentile(e, 3))
    A = A / (np.linalg.norm(A, axis=1, keepdims=True) + 1e-6)
    A = (A - A[voix].mean(0)) * voix[:, None]
    # Les mots : la forme du spectre, sans son niveau ni sa couleur moyenne.
    k = np.arange(L.shape[1])
    M = L @ np.stack([np.cos(np.pi * q * (k + .5) / len(k)) for q in range(1, 13)], 1)
    M = (M - M[voix].mean(0)) / (M[voix].std(0) + 1e-6) * voix[:, None]
    return dict(L=L, A=A.astype(np.float32), M=M.astype(np.float32), e=e, voix=voix)


def _lisse(x, n):
    return np.convolve(np.pad(x, n // 2, 'edge'), np.ones(n) / n, 'valid')[:len(x)]


def attaques(m):
    """Les débuts possibles : (instants en secondes, force de la respiration qui précède, entre 0 et 1)."""
    L, e = m['L'], _lisse(m['e'], 3)
    monte = np.zeros(len(L))
    monte[3:-3] = np.clip(L[6:] - L[:-6], 0, None).sum(1)
    monte = _lisse(monte, 3)
    seuil = .35 * np.percentile(monte, 90)
    # Le niveau de la voix alentour, pour juger d'une respiration sans se fier au volume de tout l'enregistrement.
    blocs = np.array([np.percentile(e[max(0, i - 300):i + 300], 85) for i in range(0, len(e), 50)])
    niveau = np.interp(np.arange(len(e)), np.arange(len(blocs)) * 50, blocs)
    bas = np.percentile(e, 3)
    ecart = np.maximum(niveau - bas, 6)
    creux = np.clip((niveau - e) / ecart, 0, 1)
    muet = np.concatenate([[0], np.cumsum(creux > .55)])
    t, w = [], []
    for i in range(4, len(L) - 4):
        if monte[i] < seuil or monte[i] < monte[max(0, i - 5):i + 6].max():
            continue
        j = i
        while j > max(0, i - 9) and monte[j - 1] > .35 * monte[i]:
            j -= 1
        j = min(i, j + 2)                      # l'attaque : le début de la montée
        if t and j - t[-1] < 7:
            continue
        a = t[-1] + 3 if t else 0
        w.append(.3 * min(1, creux[a:i + 1].max() / .8) + .7 * min(1, (muet[i] - muet[a]) / 22))
        t.append(j)
    debut = int(np.argmax(m['voix']))              # un enregistrement coupé au ras du premier mot commence sur une attaque
    if not t or debut < t[0] - 4:
        t, w = [debut, *t], [1., *w]
    # Le petit creux entre deux syllabes n'apprend rien : seul compte ce qui le dépasse.
    w = np.array(w)
    banal = np.median(w)
    return np.array(t) * PAS, np.clip((w - banal) / max(1 - banal, .2), 0, 1)


# ---- Le meilleur découpage ----

class _Dessin:
    """Le dessin de n'importe quel passage, ramené à K tranches de même longueur : sommes cumulées, donc aussitôt."""

    def __init__(self, X, K):
        self.C = np.concatenate([np.zeros((1, X.shape[1]), np.float32), np.cumsum(X, 0, dtype=np.float64).astype(np.float32)])
        self.K = K

    def __call__(self, a, b):
        k = np.arange(self.K + 1) / self.K
        i = np.clip(np.rint((a[..., None] + (b - a)[..., None] * k) / PAS).astype(int), 0, len(self.C) - 1)
        d = np.diff(self.C[i], axis=-2)
        d = d.reshape(*d.shape[:-2], -1)
        return d / (np.linalg.norm(d, axis=-1, keepdims=True) + 1e-6)


def _decouper(t, w, types, durees, modeles, dessin, fenetres, hors):
    """Place les bornes de chaque unité parmi les attaques. types : 0 première moitié, 1 seconde moitié, 2 refrain ;
    durees et modeles : par type ; fenetres : {borne: (instant, écart permis)}, d'après le doigt ;
    hors : secondes de voix avant chaque attaque. Rend (bornes, note) ou None."""
    n, unites = len(t), len(types)
    larg = max(1, int((np.arange(n) - np.searchsorted(t, t - 1.8 * max(durees))).max()))
    pred = np.arange(n)[:, None] - np.arange(1, larg + 1)
    bon = pred >= 0
    pred = np.maximum(pred, 0)
    d = t[:, None] - t[pred]
    S = {}
    for k in sorted(set(types)):
        D, S[k] = durees[k], np.full((n, larg), -1e9, np.float32)
        j, q = np.nonzero(bon & (d > .5 * D) & (d < 1.8 * D))
        s = -9 * np.log(d[j, q] / D) ** 2
        if modeles is not None:
            s = s + 2.2 * (dessin(t[pred[j, q]], t[j]) @ modeles[k])
        S[k][j, q] = s
    gain = [.55 * w, w, w]                     # une respiration compte plus à la fin d'un vers qu'à sa moitié

    def permis(note, u):
        if u not in fenetres:
            return note
        ou, ecart = fenetres[u]
        return np.where(np.abs(t - ou) <= ecart, note - .18 * ((t - ou) / MAIN) ** 2, -1e9)

    # Laisser de la voix dehors, au début ou à la fin, coûte une fois : une vraie introduction le mérite, une syllabe perdue non.
    perdu = lambda s: 1.3 * (1 - np.exp(-s / .5)) + .02 * s
    note, choix = permis(w - (0 if 0 in fenetres else perdu(hors)), 0), []
    for u, k in enumerate(types):
        v = note[pred] + S[k]
        c = v.argmax(1)
        choix.append(pred[np.arange(n), c])
        note = permis(v[np.arange(n), c] + gain[k], u + 1)
    if unites not in fenetres:
        note = note - perdu(hors[-1] - hors)
    j = int(note.argmax())
    if note[j] < -1e8:
        return None
    b = [j]
    for c in reversed(choix):
        b.append(int(c[b[-1]]))
    return np.array(b[::-1]), float(note.max())


def _modeles(a, b, rang, dessin):
    """L'air de chaque moitié, et du refrain : la moyenne des passages qui se ressemblent le plus."""
    X, l = dessin(a, b), []
    for k in range(3):
        y = X[rang == k]
        if not len(y):
            l.append(np.zeros(X.shape[1], X.dtype))
            continue
        c = np.median(y, 0)
        for _ in range(3):
            s = y @ (c / (np.linalg.norm(c) + 1e-6))
            c = y[s >= np.median(s)].mean(0)
        l.append(c / (np.linalg.norm(c) + 1e-6))
    return l


def _ressemble(m, a, b):
    """Les mêmes mots ? La ressemblance de chaque passage avec chacun des autres, l'air commun une fois retiré."""
    X = _Dessin(m['M'], 24)(a, b)
    X = X - X.mean(0)
    X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-6
    return X @ X.T


def _redites(S, groupe):
    """La ressemblance entre passages d'un même groupe, moins celle des autres paires : proche de 0 quand les mots diffèrent."""
    memes = (groupe[:, None] == groupe) & ~np.eye(len(groupe), dtype=bool)
    autres = groupe[:, None] != groupe
    return float(S[memes].mean() - S[autres].mean()) if memes.any() and autres.any() else 0.


def _chercher(t, w, hors, dessin, types, fenetres, durees, modeles=None, tours=5):
    """Découpe tout l'enregistrement. L'air et l'allure, appris sur l'ensemble, s'affinent à chaque tour."""
    rang, mieux = np.array(types), None
    for _ in range(tours):
        l = _decouper(t, w, types, durees, modeles, dessin, fenetres, hors)
        if not l or mieux is not None and np.array_equal(l[0], mieux['bornes']):
            break
        a, b = t[l[0][:-1]], t[l[0][1:]]
        durees = [float(np.median((b - a)[rang == k])) if (rang == k).any() else durees[k] for k in range(3)]
        modeles = _modeles(a, b, rang, dessin)
        mieux = dict(bornes=l[0], note=l[1], a=a, b=b, rang=rang, air=(dessin(a, b) * np.stack([modeles[k] for k in rang])).sum(1),
                     souffle=w[l[0][:-1]], durees=durees, modeles=modeles)
    return mieux


def _doute(s):
    """Par unité, de 0 (tout concorde) à 1 : durée inhabituelle, air différent, aucune respiration avant l'attaque."""
    ecart = np.abs(np.log((s['b'] - s['a']) / np.array(s['durees'])[s['rang']]))
    milieu = np.array([np.median(s['air'][s['rang'] == k]) if (s['rang'] == k).any() else 0 for k in range(3)])[s['rang']]
    return np.clip(ecart * 1.6 + 1.2 * np.clip(milieu - s['air'] - .1, 0, 1) + .3 * (1 - s['souffle']), 0, 1)


def _retard(t, w, h):
    """Le doigt arrive un peu tard, toujours à peu près du même retard : celui qui met le plus d'attaques franches sous les repères."""
    essais = np.arange(-.1, .41, .01)
    note = [(w - .18 * ((t - (h[:, None] - b)) / MAIN) ** 2).max(1).mean() - .15 * ((b - .12) / .1) ** 2 for b in essais]
    return float(essais[int(np.argmax(note))])


def _suite(main, vers, fois):
    """L'ordre des passages, d'après ceux que le doigt a posés : les reprises et le refrain continuent au même rythme."""
    l = [(v, k) for _, v, k in main if k != 2]
    dits = [v for v, _ in l if v >= 0]
    faits = sorted(set(dits))
    q = fois or max(1, round(float(np.median([dits.count(v) for v in faits[:-1]] or [1]))))
    apres = [l[i - 1][0] for i in range(1, len(l)) if l[i][0] < 0 and l[i - 1][0] >= 0]      # les vers suivis d'un refrain
    cycle = round(float(np.median(np.diff(apres)))) if len(apres) > 1 else apres[0] - faits[0] + 1 if apres else 0
    v = max(dits)                                # le poème peut revenir à un vers déjà dit : la suite part du plus avancé
    if l[-1][0] == v:
        l += [(v, 0)] * max(0, q - dits.count(v))
        if cycle and v < vers - 1 and (v - apres[-1]) % cycle == 0 and v != apres[-1]:
            l.append((-1, 0))
    for u in range(v + 1, vers):
        l += [(u, int(k == 0)) for k in range(q)]
        if cycle and u < vers - 1 and (u - apres[-1]) % cycle == 0:
            l.append((-1, 0))
    return l, q


def proposer(x, vers, reperes=(), fois=None, dire=lambda s: None):
    """x : son mono à 16 kHz ; vers : nombre de vers ; fois : fois où chaque vers est dit de suite, si on le sait ;
    reperes : ceux déjà posés au doigt. Chacun est recalé sur l'attaque la plus vraisemblable, et la suite est proposée d'après eux.
    Rend (repères, doute par passage, {fois, demi, biais})."""
    m = mesures(x)
    if not m['voix'].any():
        raise SystemExit('aucune voix entendue dans cet enregistrement (silence, ou deux canaux qui s’annulent) : vérifie le fichier.')
    t, w = attaques(m)
    fin = (np.nonzero(m['voix'])[0][-1] + 12) * PAS
    garde = t < fin - .3
    t, w = np.append(t[garde], fin), np.append(w[garde], 1.)
    hors = np.concatenate([[0], np.cumsum(m['voix'])])[np.minimum(np.rint(t / PAS).astype(int), len(m['voix']))] * PAS
    dessin = _Dessin(m['A'], 12)
    main = [(r[0] / 1000, r[1], r[2]) for r in reperes]
    if sum(k != 2 for *_, k in main) < 2:
        T, l, biais = t[-1] - t[0], [], 0.
        for q in [fois] if fois else [1, 2, 3, 4]:
            n = q * vers
            # Deux départs : libre, puis sur la toute première attaque ; le découpage le mieux noté l'emporte.
            l2 = [_chercher(t, w, hors, dessin, [0, 1] * n, f, [T / n / 2] * 3) for f in ([{0: (main[0][0], .45)}] if main else [{}, {0: (t[0], .1)}])]
            if main and not any(l2):           # un lecteur affiche la seconde entière : « 0:08 » veut dire entre 8 et 9
                l2 = [_chercher(t, w, hors, dessin, [0, 1] * n, {0: (main[0][0] + .6, .6)}, [T / n / 2] * 3)]
            s = max([x for x in l2 if x], key=lambda x: x['note'], default=None)
            if not s:
                continue
            # Les mots tranchent. Chaque vers dit q fois : ses q passages disent la même chose, et les deux moitiés d'un passage non.
            moities = _redites(_ressemble(m, s['a'], s['b']), np.arange(2 * n) // 2)
            redites = _redites(_ressemble(m, s['a'][::2], s['b'][1::2]), np.arange(n) // q) if q > 1 else 0.
            l.append((redites if moities < .35 and redites > .35 else -moities if q == 1 else -1, q, s))
            dire(f"chaque vers {q} fois : air {s['air'].mean():.2f}, respirations {s['souffle'].mean():.2f}, mots redits {redites:+.2f}, moitiés {moities:+.2f}")
        if not l:
            raise SystemExit('Aucun découpage possible : cale au doigt les trois premiers vers, avec leurs reprises et le refrain qui les suit.')
        _, q, s = max(l, key=lambda e: e[0])
        suite = [(v, int(k == 0)) for v in range(vers) for k in range(q)]
    else:
        biais = _retard(t, w, np.array([a for a, _, k in main if k != 2]))
        main = [(a - biais, v, k) for a, v, k in main]
        poses = [a for a, _, k in main if k != 2]
        ordre = [v for _, v, k in main if k != 2]
        suite, q = _suite(main, vers, fois)
        unites = [k for v, _ in suite for k in ((0, 1) if v >= 0 else (2,))]
        premiere = np.cumsum([0] + [2 if v >= 0 else 1 for v, _ in suite])
        fenetres = {int(premiere[i]): (a, 4.5 * MAIN) for i, a in enumerate(poses)}
        for a, v, k in main:                   # une seconde moitié posée au doigt appartient au passage en cours
            if k == 2:
                fenetres[int(premiere[np.searchsorted(poses, a) - 1]) + 1] = (a, 4.5 * MAIN)
        longs = np.diff(poses)
        durees = [np.median([d for d, v in zip(longs, ordre) if (v < 0) == refrain] or [(t[-1] - poses[0]) / len(suite)]) for refrain in (False, True)]
        durees = [durees[0] / 2, durees[0] / 2, durees[1]]
        # L'air s'apprend d'abord sur ce que le doigt a posé, puis se cherche dans tout le reste.
        connus = int(premiere[len(poses) - 1])
        d = _chercher(t, w, hors, dessin, unites[:connus], {k: f for k, f in fenetres.items() if k <= connus}, durees) if connus >= 4 else None
        s = _chercher(t, w, hors, dessin, unites, fenetres, d['durees'] if d else durees, d and d['modeles'])
        if not s:
            raise SystemExit('Ces repères ne suivent pas la voix : vérifie les premiers vers calés au doigt.')
    r, doute, d, u = [], [], _doute(s), 0
    for v, enonce in suite:
        r.append([int(round(s['a'][u] * 1000)), v, enonce])
        if v >= 0:
            r.append([int(round(s['a'][u + 1] * 1000)), v, 2])
        doute.append(round(float(d[u:u + 1 + (v >= 0)].max()), 2))
        u += 1 + (v >= 0)
    return r, doute, dict(fois=q, demi=s['durees'][:2], biais=biais)
