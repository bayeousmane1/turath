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


def plancher_de(forces, part):
    """Le bruit de fond : ce que dépassent presque toutes les trames, et jamais à plus de 45 dB sous la voix. Un silence de machine, au milieu, ferait passer le souffle du micro pour une voix."""
    return max(np.percentile(forces, part), np.percentile(forces, 95) * 10 ** -4.5) + 1e-9


def mesures(x):
    x = np.asarray(x, np.float32)
    mel = lambda h: 2595 * np.log10(1 + h / 700)
    bords = 700 * (10 ** (np.linspace(mel(130), mel(6500), 26) / 2595) - 1)
    hz = np.fft.rfftfreq(512, 1 / F)
    bandes = np.stack([np.clip(np.minimum((hz - a) / (b - a), (c - hz) / (c - b)), 0, None) for a, b, c in zip(bords, bords[1:], bords[2:])], 1).astype(np.float32)
    P = _trames(x, 512, int(F * PAS), bandes)
    plancher = plancher_de(P.sum(1), 3)
    L = np.log10(P + plancher / 24 + 1e-10)
    # L'air : douze notes, quelle que soit l'octave. Un groupe et une personne seule donnent ainsi le même dessin.
    hz = np.fft.rfftfreq(4096, 1 / F)
    demi = 12 * np.log2(np.maximum(hz, 1) / 55)
    notes = np.stack([np.exp(-.5 * (((demi - k + 6) % 12 - 6) / .45) ** 2) * (hz > 180) * (hz < 2200) for k in range(12)], 1).astype(np.float32)
    A = np.sqrt(_trames(x, 4096, int(F * PAS) * 2, notes)).repeat(2, 0)[:len(L)]
    A = np.pad(A, ((0, len(L) - len(A)), (0, 0)), 'edge')
    e = 10 * np.log10(P.sum(1) + plancher)
    bas, haut = np.percentile(e, (3, 95))
    voix = e > bas + .35 * (haut - bas)
    if haut - bas < 1:                         # le même niveau d'un bout à l'autre : personne ne parle
        raise SystemExit('aucune voix entendue dans cet enregistrement (silence, ou deux canaux qui s’annulent) : vérifie le fichier.')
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


def _entendre(x):
    """Les mesures, les attaques et leur souffle, la voix entendue avant chacune, et le dessin de l'air. La dernière « attaque » est la fin de la voix."""
    m = mesures(x)
    t, w = attaques(m)
    fin = (np.nonzero(m['voix'])[0][-1] + 12) * PAS
    garde = t < fin - .3
    t, w = np.append(t[garde], fin), np.append(w[garde], 1.)
    hors = np.concatenate([[0], np.cumsum(m['voix'])])[np.minimum(np.rint(t / PAS).astype(int), len(m['voix']))] * PAS
    return m, t, w, hors, _Dessin(m['A'], 12)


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


def _notes(t, types, durees, modeles, dessin, paquet=100000):
    """Pour chaque attaque et chacune de celles qui la précèdent, la note d'une moitié qui irait de l'une à l'autre. Rend (les précédentes, {type: notes})."""
    n = len(t)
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
            s = s + 2.2 * np.concatenate([dessin(t[pred[j[i:i + paquet], q[i:i + paquet]]], t[j[i:i + paquet]]) @ modeles[k] for i in range(0, len(j), paquet)] or [s])
        S[k][j, q] = s
    return pred, S


# Laisser de la voix dehors, au début ou à la fin, coûte une fois : une vraie introduction le mérite, une syllabe perdue non.
_perdu = lambda s: 1.3 * (1 - np.exp(-s / .5)) + .02 * s


def _decouper(t, w, types, durees, modeles, dessin, fenetres, hors):
    """Place les bornes de chaque unité parmi les attaques. types : 0 première moitié, 1 seconde moitié, 2 refrain ;
    durees et modeles : par type ; fenetres : {borne: (instant, écart permis)}, d'après le doigt ;
    hors : secondes de voix avant chaque attaque. Rend (bornes, note) ou None."""
    n, unites = len(t), len(types)
    pred, S = _notes(t, types, durees, modeles, dessin)
    gain = [.55 * w, w, w]                     # une respiration compte plus à la fin d'un vers qu'à sa moitié

    def permis(note, u):
        if u not in fenetres:
            return note
        ou, ecart = fenetres[u]
        return np.where(np.abs(t - ou) <= ecart, note - .18 * ((t - ou) / MAIN) ** 2, -1e9)

    note, choix = permis(w - (0 if 0 in fenetres else _perdu(hors)), 0), []
    for u, k in enumerate(types):
        v = note[pred] + S[k]
        c = v.argmax(1)
        choix.append(c.astype(np.uint16))
        note = permis(v[np.arange(n), c] + gain[k], u + 1)
    if unites not in fenetres:
        note = note - _perdu(hors[-1] - hors)
    j = int(note.argmax())
    if note[j] < -1e8:
        return None
    b = [j]
    for c in reversed(choix):
        b.append(int(pred[b[-1], c[b[-1]]]))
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
        if not l:
            break
        if mieux is not None and np.array_equal(l[0], mieux['bornes']):
            mieux['note'] = l[1]               # les mêmes places, notées cette fois avec l'air appris : deux départs se comparent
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
    m, t, w, hors, dessin = _entendre(x)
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
        # Deux départs, là aussi : ce que ces premiers vers ont appris, puis rien. Deux vers peuvent enseigner un air pris une syllabe trop tard.
        departs = [(d['durees'], d['modeles'])] * bool(d) + [(durees,)]
        s = max(filter(None, (_chercher(t, w, hors, dessin, unites, fenetres, *e) for e in departs)), key=lambda x: x['note'], default=None)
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


# ---- Suivre un calage déjà fait ----

class Etranger(SystemExit):
    """Le calage donné n'est pas celui de cette voix."""


class Perdu(Etranger):
    """Il ne mène nulle part."""
    def __init__(self):
        super().__init__('ce calage ne suit pas la voix : est-ce bien celui de cet enregistrement ?')


def _heure(s):
    return f'{int(s) // 3600}:{int(s) // 60 % 60:02}:{int(s) % 60:02}' if s >= 3600 else f'{int(s) // 60}:{int(s) % 60:02}'


def _silences(m, t, w, hors, long=1.):
    """Ajoute aux attaques les fins de voix que suit un silence : un vers peut y finir, rien n'y commence. Rend (t, w, hors, celles-là)."""
    v = np.concatenate([[0], m['voix'], [0]]).astype(int)
    de, a = np.nonzero(np.diff(v) == 1)[0], np.nonzero(np.diff(v) == -1)[0]
    bouts = np.array([x for x, y in zip(a[:-1], de[1:]) if (y - x) * PAS > long]) * PAS + .1
    bouts = bouts[(bouts > t[0]) & (bouts < t[-1])]
    ou = np.searchsorted(t, bouts)
    clos = np.insert(np.zeros(len(t), bool), ou, True)
    return np.insert(t, ou, bouts), np.insert(w, ou, 1.), np.insert(hors, ou, np.interp(bouts, t, hors)), clos


def _cadrer(t, w, lu, dit, libre, large=60.):
    """Ce qui sépare d'ordinaire l'instant lu de l'attaque : l'arrondi, le retard d'un doigt, ou un enregistrement coupé ailleurs. Celui qui met le plus de
    respirations sous les débuts, et de la voix dans chaque vers ; sans respirations pour le dire, rien ne bouge. dit : les secondes de voix jusqu'à chaque instant ;
    libre : le premier instant lu n'est que le début du fichier.
    Rend le meilleur, et le plus proche s'il en est loin : un grand écart tient parfois du hasard."""
    f = np.zeros(int((t[-1] + 2 * large) / PAS) + 400)
    cloche = 1 - .18 * (np.arange(-60, 61) * PAS / .25) ** 2
    for x, y in zip(np.rint((t + large) / PAS).astype(int), w):
        if x >= 60:
            f[x - 60:x + 61] = np.maximum(f[x - 60:x + 61], y * cloche[:len(f[x - 60:x + 61])])
    essais = np.arange(-large, large + PAS, .05)
    ou = np.rint((lu[None, int(libre):] + essais[:, None] + large) / PAS).astype(int)
    tient = (lu[-1] + essais < t[-1] - .5) & (lu[int(libre)] + essais > -1)      # tous les vers dans l'enregistrement
    voix = np.diff(np.interp(lu[None] + essais[:, None], np.arange(len(dit)) * PAS, dit), axis=1)
    muets = (voix < .2 * np.median(voix[len(voix) // 2])).mean(1) if len(lu) > 1 else 0
    note = np.where(tient, f[np.clip(ou, 0, len(f) - 1)].mean(1) - 3 * muets, -1)
    proche = np.abs(essais - .25) < 1.3
    b = int(np.argmax(np.where(proche, note - .04 * (essais - .25) ** 2, -2)))
    loin = int(np.argmax(np.where(proche, -2, note)))
    return [float(essais[i]) for i in ((loin, b) if note[loin] > note[b] + .2 else (b,)) if tient[i]]


def _chemin(t, w, hors, clos, pred, S, a, large, nombres, finesse, prix):
    """Le meilleur chemin qui commence chaque sous-titre près de l'instant lu, et place dans chacun autant de passages que le son en montre.
    a : les instants lus, None quand le premier n'est que le début du fichier, et la fin lue ; large : l'écart permis, en secondes ;
    nombres : (le moins, le plus) de passages par sous-titre ; prix : ce qu'une moitié doit valoir pour mériter sa place. Entre deux sous-titres, la voix peut dire autre chose : un trou, qui coûte une fois.
    Rend ([(sous-titre, début, moitié, fin)], [(sous-titre, début, fin)] des trous), en rangs d'attaques, ou None."""
    K, n = len(a) - 1, len(t)
    ou = lambda x: int(np.searchsorted(t, x))
    fenetre = [(0, max(1, ou(a[1] - 1))) if x is None else (ou(x - large), ou(x + large)) for x in a[:-1]]
    dernier = min(n, ou(a[-1] + 2 * large) + 1)

    def loin(i, j):                            # l'écart avec l'instant lu ; au-delà du banal, c'est une erreur du calage, et sa taille ne compte plus guère
        z = np.abs(t[j] - a[i]) / finesse
        return np.where(z < 3, .18 * z * z, 1.62 + .36 * (z - 3)) + 1e9 * clos[j]

    lo, hi = fenetre[0]
    j = np.arange(lo, hi)
    depart = w[j] - (_perdu(hors[j]) + 1e9 * clos[j] if a[0] is None else loin(0, j))
    suivi = []
    for i in range(K):
        bas, haut = lo, fenetre[i + 1][1] if i + 1 < K else dernier
        if haut <= bas or len(depart) == 0:
            return None
        P = pred[bas:haut] - bas
        s = [np.where(P >= 0, S[k][bas:haut], -1e9) for k in (0, 1)]
        P, r = np.maximum(P, 0), np.arange(haut - bas)
        N = np.full(haut - bas, -1e9)
        N[:len(depart)] = depart[:haut - bas]
        tours = []
        for _ in range(nombres[i][1]):
            v = (N - 1e9 * clos[bas:haut])[P] + s[0]       # rien ne commence où la voix se tait
            c0 = v.argmax(1)
            M = v[r, c0] + .55 * w[bas:haut] - prix - 1e9 * clos[bas:haut]
            v = M[P] + s[1]
            c1 = v.argmax(1)
            N = v[r, c1] + w[bas:haut] - prix
            tours.append((c0, c1, N))
        F = np.stack([f if q + 1 >= nombres[i][0] else np.full_like(f, -1e9) for q, (*_, f) in enumerate(tours)])
        if i + 1 < K:
            lo, hi = fenetre[i + 1]
            lo = max(lo, bas)
            j = np.arange(lo, haut)
            droit, q = F[:, lo - bas:].max(0), F[:, lo - bas:].argmax(0)
            # Un trou : le passage finit plus tôt, et la voix dit autre chose jusqu'au vers suivant.
            meilleur, qui = F.max(0), F.argmax(0)
            trou = meilleur[:, None] - .5 - _perdu(np.maximum(hors[j][None] - hors[bas:haut][:, None], 0)) + w[j][None]
            trou = np.where(t[bas:haut][:, None] < t[j][None] - .8, trou, -1e9)
            d = trou.argmax(0)
            saute = trou[d, np.arange(len(j))] > droit
            depart = np.where(saute, trou[d, np.arange(len(j))], droit) - loin(i + 1, j)
            suivi.append((bas, tours, np.where(saute, qui[d], q), np.where(saute, d + bas, j), j))
        else:
            f = F - _perdu(hors[-1] - hors[bas:haut])
            q, e = np.unravel_index(int(f.argmax()), f.shape)
            if f[q, e] < -1e8:
                return None
            suivi.append((bas, tours, q, e + bas, None))
    passages, trous, ici = [], [], None
    for i in range(K - 1, -1, -1):
        bas, tours, q, fin, j = suivi[i]
        if j is not None:
            k = ici - j[0]
            q, fin = int(q[k]), int(fin[k])
            if fin != ici:
                trous.append((i, fin, ici))
        e = int(fin)
        for c0, c1, _ in reversed(tours[:int(q) + 1]):
            d1 = int(pred[e, c1[e - bas]])
            d0 = int(pred[d1, c0[d1 - bas]])
            passages.append((i, d0, d1, e))
            e = d0
        ici = e
    return passages[::-1], trous[::-1]


def suivre(x, lus, fin, fois=None, dire=lambda s: None, ouie=None):
    """Reprend un calage déjà fait, à la seconde près, et le précise sur le son : chaque début va sur l'attaque qui convient, les secondes moitiés et les reprises se placent.
    lus : [instant en ms, vers] de chaque sous-titre, dans l'ordre ; fin : celle du dernier, en ms ; fois : passages que dit d'ordinaire un sous-titre, si on le sait.
    Rend (repères, doute par passage, {fois, demi, biais, ecarts, redits, places : le sous-titre de chaque passage})."""
    m, t, w, hors, dessin = ouie or _entendre(x)
    lu, K = np.array([l[0] / 1000 for l in lus]), len(lus)
    bout = max(min(fin / 1000, t[-1]), lu[-1] + .1)
    longs = np.diff(np.append(lu, bout))
    allure = float(np.median(longs[1:-1] if K > 3 else longs))
    libre = lu[0] < 1.5 and K > 1              # « 00:00:00 » dit que le fichier commence, pas que le premier vers commence
    large = float(np.clip(.35 * allure, 1.5, 4))
    dit = np.concatenate([[0], np.cumsum(m['voix'])]) * PAS
    cadres = _cadrer(t, w, lu, dit, libre)
    if not cadres:
        raise Etranger(f'le dernier sous-titre commence à {_heure(lu[-1])} et la voix s’arrête à {_heure(t[-1])} : est-ce bien le calage de cet enregistrement ? S’il s’arrête avant la fin du texte, ôte les sous-titres en trop')
    # Un vers que suit un long silence n'en est pas plus long : c'est le temps de voix qui dit combien de passages attendre.
    voix = np.maximum(np.diff(np.interp(np.append(lu, bout) + cadres[0], np.arange(len(dit)) * PAS, dit)), .1)
    longs = voix * allure / max(float(np.median(voix[1:-1] if K > 3 else voix)), .1)
    t, w, hors, clos = _silences(m, t, w, hors)
    essais = []
    for q, cadre in [(q, c) for c in cadres for q in ([fois] if fois else (1, 2, 3))]:
        if essais and cadre != essais[0][2]['cadre']:
            break                              # le plus proche ne sert que si l'autre ne mène nulle part
        nb = np.maximum(1, np.rint(longs * q / allure)).astype(int)
        durees, modeles, decalage, finesse, prix, e = [allure / q / 2] * 2 + [0], None, cadre, .8, 0., None
        for tour in range(12):
            pred, S = _notes(t, (0, 1), durees, modeles, dessin)
            # D'abord autant de passages que la durée en laisse attendre ; une fois l'air connu, c'est lui qui en décide.
            nombres = [(1 if tour or i in (0, K - 1) else int(b), int(b) + bool(tour)) for i, b in enumerate(nb)]
            lieux = [None if libre else lu[0] + decalage, *(lu[1:] + decalage), bout + max(decalage, 0)]
            c = _chemin(t, w, hors, clos, pred, S, lieux, large, nombres, finesse, prix)
            if not c and not tour:             # un vers dure bien plus que les autres sans en dire davantage
                c = _chemin(t, w, hors, clos, pred, S, lieux, large, [(1, int(b)) for b in nb], finesse, prix)
            if not c or e and c == e['chemin']:
                break
            p = np.array(c[0])
            a, b, rang = t[p[:, 1:3]].ravel(), t[p[:, 2:4]].ravel(), np.tile([0, 1], len(p))
            durees = [float(np.median((b - a)[rang == k])) for k in (0, 1)] + [0]
            modeles = _modeles(a, b, rang, dessin)
            air = (dessin(a, b) * np.stack([modeles[k] for k in rang])).sum(1)
            premiers = np.searchsorted(p[:, 0], np.arange(K))       # le premier passage de chaque sous-titre
            ecarts = t[p[premiers, 1]] - lu
            sus = ecarts[1:] if libre else ecarts
            decalage = float(np.clip(np.median(sus), cadre - .5, cadre + .5))
            finesse = float(np.clip(1.9 * np.median(np.abs(sus - decalage)), .2, .8))
            prix = .55 * float(np.median(-9 * np.log((b - a) / np.array(durees)[rang]) ** 2 + 2.2 * air + np.where(rang == 0, .55, 1) * w[p[:, 2:4].ravel()]))
            e = dict(chemin=c, p=p, a=a, b=b, rang=rang, air=air, souffle=w[p[:, 1:3].ravel()], durees=durees, modeles=modeles, ecarts=ecarts, decalage=decalage, finesse=finesse,
                     premiers=premiers, cadre=cadre)
        if not e:
            continue
        # Les mots tranchent, comme sans calage : les passages d'un même vers disent la même chose, ses deux moitiés non.
        moities = _redites(_ressemble(m, e['a'], e['b']), np.arange(2 * len(e['p'])) // 2)
        redites = _redites(_ressemble(m, e['a'][::2], e['b'][1::2]), e['p'][:, 0]) if q > 1 else 0.
        essais.append((redites if moities < .35 and redites > .35 else -moities if q == 1 else -1, q, e))
        dire(f"{q} passage{'s' * (q > 1)} par vers : air {e['air'].mean():.2f}, respirations {e['souffle'].mean():.2f}, mots redits {redites:+.2f}, moitiés {moities:+.2f}")
    if not essais:
        raise Perdu()
    _, q, e = max(essais, key=lambda y: y[0])
    p, passages = e['p'], len(e['p'])
    d = _doute(e).reshape(-1, 2).max(1)
    # Un début trouvé loin de celui qui était lu, ou un vers plus long que les autres, demande une oreille.
    loin = np.abs(e['ecarts'] - e['decalage'])
    for i in range(K):
        if i or not libre:
            d[e['premiers'][i]] = max(d[e['premiers'][i]], min(1, .5 * loin[i] / max(3 * e['finesse'], .75)))
    r, doute, dits, redits = [], [], set(), []
    trous = {i: (j0, j1) for i, j0, j1 in e['chemin'][1]}
    for y in range(passages):
        i, j0, jm, j1 = p[y]
        v = lus[i][1]
        r += [[int(round(t[j0] * 1000)), v, int(v not in dits)], [int(round(t[jm] * 1000)), v, 2]]
        if v in dits:
            redits.append(v)
        dits.add(v)
        doute.append(round(float(d[y]), 2))
        if i in trous and (y + 1 == passages or p[y + 1][0] != i):   # la voix dit autre chose avant le vers suivant : un refrain, une annonce
            a, b = trous[i]
            if hors[b] - hors[a] > 2:
                r.append([int(round(t[a] * 1000)), -1, 0])
                doute.append(.6)
    return r, doute, dict(fois=q, demi=e['durees'][:2], biais=e['decalage'], ecarts=e['ecarts'], redits=redits, places=p[:, 0].tolist())
