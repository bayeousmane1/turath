"""Découpe une récitation du Coran en versets : quelle sourate c'est, où commence et où finit chaque verset, et quelles coupes méritent une oreille.

Le modèle vocal de l'application (celui du Direct) donne les lettres entendues et leurs instants ; elles s'alignent sur le texte de la lecture, Hafs ou Warsh, dans la numérotation à 6 236 versets
du reste de l'application. Un récitant qui reprend son souffle revient souvent quelques mots en arrière : l'alignement le suit, et garde de chaque verset son dernier passage entier.
La coupe se pose dans le silence. Le texte sert à trouver les instants, jamais à changer le son.

    w = onde('036.mp3')                              16 000 échantillons par seconde
    decouper(w, Oreille('modele').ecouter(w), 'w')   {sourates, versets: {'36:1': [de, a]…}, coupes: [ce qui est à écouter], manque, reconnu}"""
import json
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.append(str(ICI.parent / 'apprendre'))
import warsh as lectures  # noqa: E402

RATE, IMAGE = 16000, 160                   # une image d'énergie toutes les dix millisecondes
LETTRES = {c: i for i, c in enumerate(sorted(lectures.LETTRES))}
OUVERTURE = (('refuge', 'أعوذ بالله من الشيطان الرجيم'), ('basmala', 'بسم الله الرحمن الرحيم'))
CLOTURE = (('amin', 'آمين'), ('sadaqa', 'صدق الله العظيم'))
FACULTATIF, GRAMME = 0, 10


def code(mot):
    return [LETTRES[c] for c in lectures.cle(mot)]


@lru_cache(None)
def texte(lecture):
    """[sourate][verset] : les lettres du verset. En Warsh, le texte de cette lecture, rangé dans la même numérotation."""
    if lecture == 'h':
        return [[[x for m, _ in v for x in code(m)] for v in s] for s in lectures.sourates('h')]
    coupes, out = json.loads((ICI.parent / 'apprendre/coupes.json').read_text()), []
    for s, comptes in zip(lectures.sourates('w'), coupes):
        l, i, versets = [m for v in s for m, _ in v], 0, []
        for n in comptes:
            versets.append([x for m in l[i:i + n] for x in code(m)])
            i += n
        assert i == len(l), 'les mots de Warsh ne tombent pas juste'
        out.append(versets)
    if not out[0][0]:                      # la basmala de la Fâtiha : hors du compte en Warsh, dite quand même
        out[0][0] = code(OUVERTURE[1][1])
    return out


# ---- Écouter ----

def onde(fichier, rate=RATE):
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(fichier), '-map', '0:a:0', '-ac', '1', '-ar', str(rate), '-f', 's16le', 'pipe:1'], capture_output=True)
    assert r.returncode == 0 and len(r.stdout) > rate, 'ce fichier ne contient pas de son lisible'
    return np.frombuffer(r.stdout, '<i2')


class Oreille:
    """Le modèle vocal, par fenêtres qui se recouvrent : de chacune, on ne garde que le milieu, où il entend le mieux."""

    def __init__(self, modele, fils=1):
        import sherpa_onnx
        self.moteur = sherpa_onnx.OfflineRecognizer.from_zipformer_ctc(model=str(Path(modele) / 'model.int8.onnx'), tokens=str(Path(modele) / 'tokens.txt'), num_threads=fils)

    def entendre(self, w, long=20, bord=3):
        out, pas, w = [], long - 2 * bord, w.astype(np.float32) / 32768.
        for k in range(max(1, int(np.ceil((len(w) / RATE - bord) / pas)))):
            a = max(0, k * pas - bord)
            b = k * pas + long - bord
            s = self.moteur.create_stream()
            s.accept_waveform(RATE, w[int(a * RATE):int(b * RATE)])
            self.moteur.decode_stream(s)
            for c, t in zip(s.result.tokens, s.result.timestamps):
                t = a + float(t)
                if k * pas <= t and (t < (k + 1) * pas or b * RATE >= len(w)):
                    out.append((c.replace('▁', ' '), t))
        return out

    def ecouter(self, w):
        """Une phrase à la fois, d'un silence à l'autre : le modèle a appris sur des phrases entières, et en laisse échapper quand une fenêtre les coupe."""
        w = remonter(w, energie(w))
        e, out = energie(w), []
        for a, b in phrases(silences(e), len(e)):
            y = w[a * IMAGE:b * IMAGE]
            out += [(c, a / 100 + t) for c, t in (self.entendre(y, 16, 2) if b - a > 1860 else self.entendre(y, len(y) / RATE + 1, 0))]
        return self.reprendre(w, e, out)

    def reprendre(self, w, e, entendu):
        """Une longue voix où rien n'a été entendu s'écoute une seconde fois, seule."""
        _, t = lettres(entendu)
        if len(t) < 8:
            return entendu
        voix, plus = Voix(e), []
        seuil = max(1.8, 6 * voix.entre(t[0] * 100, t[-1] * 100) / len(t))
        for a, b in zip([0, *t], [*t, len(e) / 100]):
            if voix.entre(a * 100, b * 100) > seuil:
                de = max(0, float(a) + (.12 if a else 0))
                y = w[int(de * RATE):int((float(b) + .05) * RATE)]
                plus += [(c, de + x) for c, x in self.entendre(y, len(y) / RATE + 1, 0)] if len(y) < 25 * RATE else []
        return sorted([*entendu, *plus], key=lambda x: x[1])


def phrases(tus, fin, pause=30, courte=200, longue=1400):
    """Les phrases, en images, avec trois dixièmes de silence de chaque côté. Une très courte rejoint sa voisine la plus proche."""
    l, x, avant = [], 0, 999                   # [début, fin, le silence d'avant]
    for a, b in [*(s for s in tus.tolist() if s[1] - s[0] >= pause), (fin, fin)]:
        if a - x >= 8:
            l.append([x, a, avant])
            avant = b - a
        else:
            avant = max(avant, b - a)
        x = b
    k = 1
    while k < len(l):
        ici, la = l[k][1] - l[k][0], l[k - 1][1] - l[k - 1][0]
        if min(ici, la) < courte and l[k][1] - l[k - 1][0] <= longue and (k + 1 == len(l) or l[k][2] <= l[k + 1][2] or la < courte):
            l[k - 1:k + 1] = [[l[k - 1][0], l[k][1], l[k - 1][2]]]
        else:
            k += 1
    return [(max(0, a - 30), min(fin, b + 30)) for a, b, _ in l]


def lettres(entendu):
    """Ce que le modèle a entendu, dans l'alphabet du texte : (les codes, leurs instants en secondes)."""
    l = [(LETTRES[c], t) for m, t in entendu for c in lectures.cle(m) or ()]
    return np.array([c for c, _ in l], np.int16), np.array([t for _, t in l], np.float32)


def energie(w):
    n = len(w) // IMAGE
    x = w[:n * IMAGE].reshape(n, IMAGE).astype(np.float64) / 32768.
    return 20 * np.log10(np.maximum(np.sqrt(np.mean(x * x, axis=1)), 1e-5))


def remonter(w, e):
    """Une voix enregistrée tout bas se remonte avant l'écoute : en dessous de -24 décibels, le modèle n'entend plus qu'une lettre sur trois.
    Le son publié, lui, n'est jamais touché."""
    plus = -14 - np.percentile(e, 85)
    return w if plus < 7 else np.clip(np.round(w * 10 ** (min(plus, 30) / 20)), -32768, 32767).astype(np.int16)


PARFAIT = -85                                  # en décibels : aucun micro ne descend si bas


def silences(e, court=8):
    """Tous les silences : (début, fin), en images. Le seuil suit le bruit et la voix de l'endroit, sur une vingtaine de secondes. Un silence parfait, ajouté par une machine, ne dit rien du bruit de la pièce :
    compté avec lui, les vraies pauses passeraient pour de la voix."""
    pas = 500

    def niveaux(z):
        vif = z[z > PARFAIT]
        return np.percentile(vif if len(vif) >= 100 else z, (4, 85)) if len(z) else (-100., -100.)
    milieux = np.arange(0, len(e) + pas, pas)
    bas, haut = np.array([niveaux(e[max(0, m - 1000):m + 1000] if m < len(e) else e[-1000:]) for m in milieux]).T
    ou = np.arange(len(e))
    bas, haut = np.interp(ou, milieux, bas), np.interp(ou, milieux, haut)
    calme = np.convolve(np.pad(e, 2, 'edge'), np.ones(5) / 5, 'valid') < bas + np.maximum(3., .28 * (haut - bas))
    bords = np.flatnonzero(np.diff(np.concatenate([[0], calme.astype(np.int8), [0]])))
    return np.array([(x, y) for x, y in zip(bords[::2], bords[1::2]) if y - x >= court], np.int64).reshape(-1, 2)


# ---- Quelle sourate ? ----

@lru_cache(None)
def index(lecture):
    """Chaque suite de dix lettres du Coran, et les sourates où elle se trouve."""
    d = {}
    for s, versets in enumerate(texte(lecture), 1):
        l = [x for v in versets for x in v]
        for i in range(len(l) - GRAMME + 1):
            d.setdefault(tuple(l[i:i + GRAMME]), set()).add(s)
    return d


def situer(codes, lecture):
    """Les sourates que l'on entend, dans l'ordre où elles viennent. Une sourate compte quand on en reconnaît assez, d'après ce qu'elle a de propre."""
    d, l, vus = index(lecture), codes.tolist(), {}
    for i in range(len(l) - GRAMME + 1):
        ou = d.get(tuple(l[i:i + GRAMME]))
        if ou and len(ou) == 1:
            vus.setdefault(next(iter(ou)), []).append(i)
    propres = {}
    for g, ou in d.items():
        if len(ou) == 1:
            propres[next(iter(ou))] = propres.get(next(iter(ou)), 0) + 1
    total = sum(map(len, vus.values()))
    la = {s: float(np.median(r)) for s, r in vus.items() if len(r) >= max(3, .12 * min(propres[s], 1500)) or len(r) > .15 * total and len(r) >= 25}
    return sorted(la, key=la.get)


# ---- Aligner ----

AUTRE, TROP, MANQUE, PASSAGE, SOUFFLE, REPRISE, SAUT, LOIN = 1., .8, .8, 2.2, 2.5, 7., 11., .004
PROCHES = [('ت', 'ط'), ('س', 'ص'), ('ث', 'س'), ('ذ', 'ز'), ('ظ', 'ذ'), ('ض', 'ظ'), ('ض', 'د'), ('د', 'ت'), ('ح', 'ه'), ('ك', 'ق'), ('غ', 'خ'), ('ي', 'و'), ('ن', 'م'), ('ز', 'س')]


def prix():
    p = np.full((len(LETTRES),) * 2, AUTRE, np.float32)
    np.fill_diagonal(p, 0)
    for a, b in PROCHES:
        p[LETTRES[a], LETTRES[b]] = p[LETTRES[b], LETTRES[a]] = .6
    return p


def aligner(codes, calme, cible, manque, debuts):
    """Le chemin le moins coûteux des lettres entendues dans le texte. calme[i], de 0 à 1 : le silence juste avant la lettre i ; sans lui, passer au verset suivant ou revenir en arrière coûte.
    Rend, pour chaque lettre entendue, sa place dans le texte, ou -1 - place quand elle n'y est pas."""
    m, n = len(codes), len(cible)
    pas, p, rangs = np.empty((m, n + 1), np.uint8), prix(), np.arange(n + 1, dtype=np.float32)
    c, seuils = np.concatenate([[0], np.cumsum(manque)]).astype(np.float32), np.concatenate([[0], np.cumsum(debuts)]).astype(np.float32)
    debuts, d, d_ou = debuts.astype(np.float32), np.minimum(c, 2), np.zeros(m, np.int32)
    passage, reprise = PASSAGE * (1 - calme), SOUFFLE + (REPRISE - SOUFFLE) * (1 - calme)
    saut = SAUT + 3 * (1 - calme)              # les versets riment : sans silence, la fin de l'un ne passe pas pour celle du suivant
    for i in range(m):
        k = int(np.argmin(d))
        d_ou[i] = k
        saute = d[k] + np.where(rangs <= k, reprise[i] + LOIN * (k - rangs), saut[i])
        venu = saute < d
        e = np.where(venu, saute, d)
        neuf = e + TROP                                                          # une lettre en trop
        geste = np.full(n + 1, 1, np.uint8)
        x = e[:-1] + p[codes[i]][cible] + passage[i] * debuts                    # une lettre du texte
        mieux = x <= neuf[1:]
        neuf[1:][mieux], geste[1:][mieux] = x[mieux], 0
        geste[0] |= venu[0] << 2
        geste[1:] |= np.where(geste[1:] == 0, venu[:-1], venu[1:]).astype(np.uint8) << 2
        c2 = c + passage[i + 1] * seuils
        f = np.minimum.accumulate(neuf - c2) + c2                                # des lettres du texte que l'on n'a pas entendues
        manquent = f < neuf - 1e-3
        geste[manquent] = 2
        pas[i], d = geste, f
    j, place = int(np.argmin(d)), np.empty(m, np.int32)
    for i in range(m - 1, -1, -1):
        while pas[i, j] & 3 == 2:
            j -= 1
        g = pas[i, j]
        if g & 3 == 0:
            place[i], j = j - 1, j - 1
        else:
            place[i] = -1 - j
        if g & 4:
            j = d_ou[i]
    return place


def formules(lesquelles, s):
    """Ce qui se dit parfois autour d'une sourate sans en être."""
    return [(nom, code(mots), FACULTATIF) for nom, mots in lesquelles if not (nom == 'basmala' and s in (1, 9) or nom == 'amin' and s != 1)]


def ranger(codes, instants, tus, suite, retard=0):
    """Les lettres entendues, à leur place dans des textes qui se suivent : [(nom, lettres, ce que coûte une lettre qui manque)…]. retard : une lettre peut être entendue si tard après la pause qui la suit. Rend (la place de chacune, toutes les lettres, [(nom, première lettre, fin)…])."""
    cible, manque, unites = [], [], []
    for nom, l, cout in suite:
        unites.append((nom, len(cible), len(cible) + len(l)))
        cible.extend(l)
        manque.extend([cout] * len(l))
    # Le silence avant chaque lettre : celui qui finit entre la précédente et elle.
    calme, ici, fort = np.zeros(len(codes) + 1, np.float32), np.searchsorted(instants, tus[:, 1] / 100 - .08), np.clip((tus[:, 1] - tus[:, 0] - 8) / 16, 0, 1)
    np.maximum.at(calme, ici, fort)
    if retard:                                 # une lettre de plus a pu glisser après la pause : la suivante commence peut-être un texte, elle aussi
        glisse = ici < len(codes)
        glisse[glisse] = instants[ici[glisse]] - tus[glisse, 1] / 100 < retard
        np.maximum.at(calme, ici[glisse] + 1, fort[glisse])
    calme[0] = calme[-1] = 1
    debuts = np.zeros(len(cible), bool)
    debuts[[x for _, x, _ in unites]] = True
    return aligner(codes, calme, np.array(cible), np.array(manque, np.float32), debuts), cible, unites


# ---- Couper ----

AILLEURS = 14                                  # autant de lettres étrangères au texte entre deux versets : quelqu'un dit autre chose


class Voix:
    """Où l'on entend une voix, et où l'on se tait."""

    def __init__(self, e):
        self.e, self.tus = e, silences(e)
        muet = np.zeros(len(e) + 1, bool)
        for a, b in self.tus:
            muet[a:b] = True
        self.dit = np.concatenate([[0], np.cumsum(~muet[:-1])])

    def entre(self, a, b):
        """Secondes de voix entre deux images."""
        a, b = (min(max(int(x), 0), len(self.e)) for x in (a, b))
        return max(0, int(self.dit[b] - self.dit[a])) / 100

    def bord(self, x, y):
        """Dans un silence : (fin de l'un, début de l'autre). Une fin de verset tenue tout doucement passe pour du silence : il ne commence vraiment que lorsque le son est tombé près de son fond.
        On garde un peu de l'air qui suit la voix, et presque rien avant celle qui vient."""
        x, y = int(x), int(y)
        debut = y - min(18, (y - x) // 2)
        z = np.convolve(np.pad(self.e[x:y], 2, 'edge'), np.ones(5) / 5, 'valid') if y - x >= 20 else self.e[:0]
        if len(z):
            fond = np.percentile(z, 10)
            x += int(np.argmax(z <= fond + max(8., .35 * (np.percentile(self.e[max(0, x - 300):x + 1], 80) - fond))))
        return min(debut, x + 90), debut

    def creux(self, a, b):
        """Sans aucun silence : là où la voix est la plus basse."""
        x = max(0, int(a) + 3)
        y = min(len(self.e), max(x + 5, int(b) + 1))
        z = np.convolve(self.e[max(0, x - 3):y + 3], np.ones(7) / 7, 'valid')[:max(1, y - x)]
        return min(len(self.e), x + int(np.argmin(z)) if len(z) else x)


def placer(voix, a, b, avant, milieu, apres, lettre, libre=(False, False)):
    """Où couper entre la dernière lettre entendue d'un verset (image a) et la première d'un autre (image b). Entre les deux, il peut manquer `avant` lettres du premier, des versets
    entiers (milieu : leurs longueurs) et `apres` lettres du second : la voix qui passe là dit lesquels, à `lettre` secondes chacune. libre : rien n'est attendu avant, ou après (les deux bouts).
    Rend les silences choisis, un de plus que les versets du milieu, et si l'on peut s'y fier ; ou None."""
    s = voix.tus[(voix.tus[:, 1] > a + 4) & (voix.tus[:, 1] <= b + 8) & (voix.tus[:, 0] < b)]
    if len(s) <= len(milieu) or len(s) * len(milieu) > 4000:
        return None
    longs, gain = [x * lettre for x in milieu], .8 * np.minimum(s[:, 1] - s[:, 0], 60) / 100
    ecart = lambda v, m, marge: max(0., v - m - marge) + max(0., .5 * m - v)
    cout = np.array([0. if libre[0] else ecart(voix.entre(a, x), avant * lettre, max(.6, 3 * lettre)) for x, _ in s]) - gain
    d_ou = []
    for m in longs:
        neuf, ou = np.full(len(s), np.inf), np.zeros(len(s), int)
        for k in range(1, len(s)):
            l = [cout[i] + .5 * abs(voix.entre(s[i][1], s[k][0]) - m) for i in range(k)]
            ou[k] = int(np.argmin(l))
            neuf[k] = l[ou[k]] - gain[k]
        cout = neuf
        d_ou.append(ou)
    cout = cout + [0. if libre[1] else ecart(voix.entre(y, b), apres * lettre, max(.15, .7 * lettre)) for _, y in s]
    choix = [int(np.argmin(cout))]
    for ou in reversed(d_ou):
        choix.insert(0, int(ou[choix[0]]))
    # Sûr : rien de long n'a échappé à l'oreille de part et d'autre, et aucun autre silence ne convenait presque aussi bien. Deux silences que sépare un souffle se valent.
    k = choix[-1]
    hesite = any(cout[i] - cout[k] < .3 and voix.entre(min(s[i][0], s[k][0]), max(s[i][1], s[k][1])) > .3 for i in range(len(s)) if i != k)
    queue, tete = (0. if libre[0] else voix.entre(a, s[choix[0]][0]) - avant * lettre), (0. if libre[1] else voix.entre(s[choix[-1]][1], b) - apres * lettre)
    sur = not milieu and max(avant, apres) <= 3 and queue < max(1.5, 4 * lettre) and tete < max(1.3, 3.5 * lettre) and not hesite
    return [tuple(map(int, s[k])) for k in choix], sur


def decouper(w, entendu, lecture, sourates=None):
    """{sourates ; versets : {'36:1': [début, fin]}, en millisecondes ; manque : ceux qui n'y sont pas ; reconnu : la part du texte reconnue ; coupes : ce que l'oreille doit trancher}.
    Une coupe : {avant, apres : les versets qu'elle sépare, ou '' ; fin, debut ; doute ; places : où elle pourrait aussi tomber, [[fin, debut]…]}. doute : 'enchaine' (dits sans aucune pause),
    'incertain' (mal entendu autour), 'faible' (un des deux versets a été peu reconnu), 'absent' (l'un d'eux n'a pas été entendu : il est placé d'après ses voisins, ou tout est à placer s'il ne dure rien)."""
    codes, instants = lettres(entendu)
    assert len(codes) >= 8, 'aucune récitation du Coran n’a été reconnue dans ce fichier'
    sourates = sourates or situer(codes, lecture)
    assert sourates, 'aucune sourate n’a été reconnue dans ce fichier'
    voix, t = Voix(energie(w) if w.dtype == np.int16 else w), texte(lecture)
    tus, images = voix.tus, instants * 100
    suite = []
    for s in sourates:
        suite += formules(OUVERTURE, s)
        suite += [(f'{s}:{a}', v, FACULTATIF if lecture == 'w' and (s, a) == (1, 1) else MANQUE) for a, v in enumerate(t[s - 1], 1)]
        suite += formules(CLOTURE, s)
    place, cible, unites = ranger(codes, instants, tus, suite)
    de_qui = np.empty(len(cible), np.int32)
    for i, (_, x, y) in enumerate(unites):
        de_qui[x:y] = i
    # Des passages : des lettres du même verset, à la suite. Une lettre en trop reste à celui où elle tombe.
    dites = [i for i in range(len(codes)) if place[i] >= 0]
    passages = []
    for i in dites:
        u, j = int(de_qui[place[i]]), int(place[i])
        if passages and passages[-1]['u'] == u and (j > passages[-1]['j'] or j >= unites[u][1] + 1 or passages[-1]['fin'] < .8):
            p = passages[-1]
        else:
            p = {'u': u, 'de': i, 'j0': j, 'lues': set(), 'fin': 0}
            passages.append(p)
        p['a'], p['j'] = i, j
        if codes[i] == cible[j]:
            p['lues'].add(j)
        p['fin'] = max(p['fin'], (j + 1 - unites[u][1]) / (unites[u][2] - unites[u][1]))
    verset = lambda u: ':' in unites[u][0]
    long = lambda u: unites[u][2] - unites[u][1]
    lettre = voix.entre(images[dites[0]], images[dites[-1]]) / len(dites)
    # Entre deux passages, une seule coupe ; quand autre chose y est dit, une de chaque côté. Un verset que l'on n'a pas entendu se place entre ses voisins, si une voix y passe.
    bords, places = [], {}                     # bords : (le silence où finit l'un, celui d'où part l'autre, ce qui rend la coupe douteuse)
    bouts = [None, *passages, None]
    for p, q in zip(bouts, bouts[1:]):
        a, b = images[p['a']] if p else 0, images[q['de']] if q else len(voix.e)
        avance = not p or not q or q['u'] > p['u']
        avant = unites[p['u']][2] - 1 - p['j'] if p and avance else 0
        apres = q['j0'] - unites[q['u']][1] if q and avance else 0
        sautes = [u for u in range(p['u'] + 1 if p else 0, q['u'] if q else len(unites)) if verset(u)] if avance else []
        libre = (not p or not verset(p['u']), not q)
        entre = (q['de'] if q else len(codes)) - (p['a'] + 1 if p else 0)
        la = voix.entre(a, b)
        while sautes and la < .4 * lettre * (sum(map(long, sautes)) + (avant if p else 0) + apres):      # trop peu de voix pour eux tous : le récitant les a passés, ou le fichier s'arrête là
            sautes.pop() if not q else sautes.pop(0)
        r = placer(voix, a, b, avant, [long(u) for u in sautes], apres, lettre, libre) if len(sautes) <= 12 else None
        if not r and sautes:
            sautes, r = [], placer(voix, a, b, avant, [], apres, lettre, libre)
        if not r:                              # aucun silence : les deux versets sont dits d'un seul souffle
            x = voix.creux(a + 50 * avant * lettre, b - 50 * apres * lettre) if p and q else 0 if not p else len(voix.e)
            bords.append(((x, x), (x, x), 'enchaine' if p and q else ''))
        elif p and q and not sautes and entre >= AILLEURS:
            un, deux = (placer(voix, a, b, avant, [], apres, lettre, x) for x in ((False, True), (True, False)))
            bords.append((un[0][0], deux[0][0], '' if un[1] and deux[1] else 'incertain'))
        else:
            choix, sur = r
            bords.append((choix[0], choix[-1], '' if sur else 'incertain'))
            places.update({u: xy for u, *xy in zip(sautes, choix, choix[1:])})
    # Chaque verset : [son nom, le silence d'où il part, celui où il finit, ce qui rend douteux son début, puis sa fin]
    l, perdus, ici = [], [], 0
    for u, (nom, x, y) in enumerate(unites):
        if not verset(u):
            continue
        siens = [(k, p) for k, p in enumerate(passages) if p['u'] == u]
        plein = max((len(p['lues']) for _, p in siens), default=0)
        if plein < .3 * (y - x):
            if u in places:
                l.append([nom, *places[u], 'absent', 'absent'])
                ici = places[u][1][0]
            else:
                perdus.append(nom)
            continue
        k, p = [(k, p) for k, p in siens if len(p['lues']) >= .92 * plein][-1]
        dans = [i for i in dites if p['de'] <= i <= p['a']]
        mal = lambda l: sum(codes[i] == cible[place[i]] for i in l) < .5 * len(l)
        de, a = bords[k][1], bords[k + 1][0]
        faible = 'faible' if plein < .6 * (y - x) else ''
        l.append([nom, de, a, bords[k][2] or ('incertain' if mal(dans[:6]) or de[1] < ici - 20 else faible), bords[k + 1][2] or ('incertain' if mal(dans[-6:]) else faible)])
        ici = a[0]
    # Un verset perdu entre deux autres de sa sourate reste à placer : il prend ce qui les sépare, ou rien s'ils se touchent.
    rang, la = {nom: i for i, (nom, *_) in enumerate(l)}, {}
    for nom in list(perdus):
        s, a = map(int, nom.split(':'))
        i = rang.get(f'{s}:{a - 1}', la.get(f'{s}:{a - 1}'))
        if i is not None and any(int(n.split(':')[0]) == s for n, *_ in l[i + 1:i + 2]):
            la[nom] = i
    for nom, i in reversed(la.items()):
        fin, debut = l[i][2], l[i + 1][1]
        l.insert(i + 1, [nom, fin, debut if debut[0] >= fin[0] else fin, 'absent', 'absent'])
        perdus.remove(nom)
    ms = lambda xy: [int(x) * 10 for x in voix.bord(*xy)]
    versets, coupes, sures = {}, [], []
    for v, w in zip([None, *l], [*l, None]):
        if v and w and v[2] == w[1]:           # les deux se touchent : une seule coupe
            bouts = [(v[0], w[0], v[2], v[4] or w[3])]
        else:
            bouts = ([(v[0], '', v[2], v[4])] if v else []) + ([('', w[0], w[1], w[3])] if w else [])
        for avant, apres, xy, doute in bouts:
            fin, debut = ms(xy)
            if avant:
                versets[avant][1] = max(fin, versets[avant][0])
            if apres:
                versets[apres] = [debut, debut]
            if doute or avant:
                pres = [] if not doute else [ms(z) for z in tus.tolist() if z[1] - z[0] >= 10 and voix.entre(min(z[0], xy[0]), max(z[1], xy[1])) < max(6, 20 * lettre) and tuple(z) != tuple(xy)]
                (coupes if doute else sures).append({'avant': avant, 'apres': apres, 'fin': fin, 'debut': debut, 'doute': doute or 'temoin', 'places': sorted([*pres, [fin, debut]])})
    lus = {j for p in passages if verset(p['u']) for j in p['lues']}
    coupes = coupes or sures[len(sures) // 2:][:1]      # rien n'est douteux : une coupe s'écoute quand même, témoin de toutes les autres
    return {'sourates': sourates, 'versets': versets, 'manque': perdus, 'muets': [x[0] for x in l if x[3] == 'absent'], 'coupes': coupes, 'reconnu': round(len(lus) / sum(long(u) for u in range(len(unites)) if verset(u)), 3)}


# ---- Des versets reçus séparés ----

RETARD = .4                                    # la dernière lettre d'un mot n'est parfois entendue qu'au retour de la voix, après la pause : jusqu'à tant de secondes plus tard
LETTRES_SEULES = 5                             # un verset si court n'est fait que de lettres que l'on nomme (« Alif Lâm Mîm ») : l'oreille en écrit le nom, ou presque rien


def ressemble(l, v):
    """La part des lettres `l` que l'on retrouve d'affilée quelque part dans `v`."""
    d = np.zeros(len(v) + 1, int)
    for i, c in enumerate(l):
        n = [i + 1]
        for j, x in enumerate(d[:-1] + (np.array(v) != c)):
            n.append(min(int(x), int(d[j + 1]) + 1, n[-1] + 1))
        d = np.array(n)
    return 1 - d.min() / len(l)


def verifier(w, entendu, lecture, bornes):
    """Des versets qu'une personne a déjà séparés, un fichier chacun, mis bout à bout. bornes : {'36:1': [début, fin]}, en millisecondes. Chaque fichier se juge seul : son verset y est-il, et rien d'autre ?
    Rend la même chose que `decouper`. La coupe de la personne est gardée. Ce qui n'est pas du verset (la basmala, une formule, le bout du verset d'avant) part sans question quand une pause l'en sépare et que le verset
    s'entend entier de l'autre côté ; un passage que le récitant reprend reste. À l'oreille de trancher : un verset que l'on n'entend pas, ou auquel il manque un bout, et des mots étrangers dits du même souffle.
    autres : {sourate : celle que ses fichiers contiennent}, laissées de côté. Rend None quand ces fichiers comptent les versets autrement : seule l'oreille peut alors les découper."""
    codes, instants = lettres(entendu)
    voix, t, noms = Voix(energie(w) if w.dtype == np.int16 else w), texte(lecture), list(bornes)
    images, tus = instants * 100, voix.tus.tolist()
    lettre = voix.entre(0, len(voix.e)) / max(1, len(codes))
    entre = [(bornes[k][1] + bornes[m][0]) // 20 for k, m in zip(noms, noms[1:])]      # au milieu du silence que la machine a mis entre deux fichiers
    bouts = np.searchsorted(images, [0, *entre, np.inf])

    def pause(a, b, pres):
        """Le silence entre deux lettres qui ne vont pas ensemble (images a et b) : le plus proche de `pres`, une des deux."""
        l = [z for z in tus if z[1] - z[0] >= 20 and z[1] > a and z[0] < b]
        l = [z for z in l if (voix.entre(z[1], b) if pres == b else voix.entre(a, z[0])) < (1.2 if pres == b else 4)]
        return tuple(max(l, key=lambda z: min(z[1] - z[0], 60) / 60 - (voix.entre(z[1], b) if pres == b else voix.entre(a, z[0]) / 3))) if l else None

    def etranger(l, v):
        return len(l) and ressemble(l, v) < (.8 if len(l) <= 6 else .6)
    fiches, coupes = {}, []
    for k, i, j, de, a in zip(noms, bouts, bouts[1:], [0, *entre], [*entre, len(voix.e)]):
        s, n = map(int, k.split(':'))
        v, c, x = t[s - 1][n - 1], codes[i:j], images[i:j]
        f = fiches[k] = {'plein': 0., 'de': None, 'a': None, 'doute': '', 'fin': 0, 'tete': c[:0], 'reste': c[:0]}     # de, a : le silence d'où il part, celui où il finit, quand ce ne sont pas ceux de son fichier
        # fin : juste après sa dernière lettre ; tete : ce que l'on entend avant lui ; reste : ce qui lui manque à la fin
        if not v:
            f['plein'] = 1.
            continue
        if not len(c):
            continue
        siens = voix.tus[(voix.tus[:, 1] > de) & (voix.tus[:, 0] < a)]
        place, cible, unites = ranger(c, instants[i:j], siens, [*formules(OUVERTURE, s), (k, v, MANQUE), *formules(CLOTURE, s)], RETARD)
        u, y = next((u, y) for nom, u, y in unites if nom == k)
        siennes = [q for q in range(j - i) if u <= place[q] < y and c[q] == cible[place[q]]]
        f['plein'] = len({int(place[q]) for q in siennes}) / (y - u)
        if len(v) <= LETTRES_SEULES and n == 1:                                          # des lettres nommées : ce qui se dit après la basmala, d'une pause à l'autre
            formule = len(formules(OUVERTURE, s)[-1][1])
            z = pause(x[formule - 4], a, x[formule - 4]) if ressemble(c[:formule], formules(OUVERTURE, s)[-1][1]) >= .8 and len(c) > formule - 4 else None
            if z and voix.entre(z[1], a) >= .5:
                f.update(plein=1., de=z)
            elif len(c) > formule or f['plein'] >= .5:
                f['plein'] = 1.
            continue
        if f['plein'] < .5:                                                              # peut-être son seul début, que l'on aura pris pour celui d'une formule
            place, cible, _ = ranger(c, instants[i:j], siens, [(k, v, MANQUE)], RETARD)
            siennes = [q for q in range(j - i) if 0 <= place[q] < len(v) and c[q] == cible[place[q]]]
            if siennes:
                f.update(fin=int(x[siennes[-1]]) * 10 + 200, reste=v[int(max(place[siennes])) + 1:])
            continue
        un, der = siennes[0], siennes[-1]
        debute, finit = int(min(place[siennes])) - u, y - 1 - int(max(place[siennes]))     # combien de ses premières et de ses dernières lettres n'ont pas été entendues
        f.update(fin=int(x[der]) * 10 + 200, tete=c[:un], reste=v[len(v) - finit:])
        if un and debute <= (2 if n == 1 else 0) and etranger(c[:un], v):
            z = pause(de, x[un], x[un])
            if z and sum(x[q] < z[1] - 8 for q in siennes) < 2:                          # deux de ses lettres avant le retour de la voix : c'est lui qui commençait avant la pause, mal entendu
                f['de'] = z
        if der + 1 < j - i and finit <= (2 if n == len(t[s - 1]) else 0) and etranger(c[der + 1:], v):
            if any(z[1] - z[0] >= 25 and z[1] - 4 <= x[der] <= z[1] + 100 * RETARD for z in tus):       # sa dernière lettre, entendue après la pause
                der = max(un, der - 1)
            f['a'] = pause(x[der], a, x[der])
        tot, tard = f['de'][1] if f['de'] else de, f['a'][0] if f['a'] else a
        if debute > 3 and voix.entre(tot, x[un]) < .4 * debute * lettre or finit > 3 and voix.entre(x[der], tard) < .4 * finit * lettre:
            f['doute'] = 'faible'
        elif not f['de'] and un >= AILLEURS and n > 1 and etranger(c[:un], v) or not f['a'] and j - i - der - 1 >= AILLEURS and etranger(c[der + 1:], v):
            f['doute'] = 'incertain'
    for k, m in zip(noms, noms[1:]):           # trois lettres au moins de sa fin, au début du fichier suivant : elles lui reviennent (moins, c'est l'oreille qui les écrit en retard)
        f, g = fiches[k], fiches[m]
        if g['de'] and k.split(':')[0] == m.split(':')[0] and len(f['reste']) >= 3 and len(g['tete']) and ressemble(f['reste'], g['tete']) >= .8:
            f.update(plein=min(1., f['plein'] + len(f['reste']) / len(t[int(k.split(':')[0]) - 1][int(k.split(':')[1]) - 1])), a=g['de'], doute='')
            g['doute'] = 'incertain'
    autres = {}
    for s in dict.fromkeys(int(k.split(':')[0]) for k in noms):
        siens = [q for q, k in enumerate(noms) if k.startswith(f'{s}:')]
        if sum(fiches[noms[q]]['plein'] >= .5 for q in siens) < .5 * len(siens):
            la = codes[bouts[siens[0]]:bouts[siens[-1] + 1]]
            la = situer(la, lecture) if len(la) >= 8 else []
            if s in la or not la:
                return None
            autres[s] = la[0]
    assert len(autres) < len({k.split(':')[0] for k in noms}), ' ; '.join(f'les fichiers de la sourate {s} contiennent la sourate {o}' for s, o in autres.items())
    noms = [k for k in noms if int(k.split(':')[0]) not in autres]
    # Chaque verset, d'un silence à l'autre : celui qui sépare son fichier du voisin, ou celui que l'on vient de trouver.
    ms = lambda z: [int(x) * 10 for x in voix.bord(*z)]
    ici = lambda x: next((z for z in tus if z[0] <= x <= z[1]), (x, x))
    versets = {}
    for k in noms:
        f, (de, a) = fiches[k], bornes[k]
        f['de'], f['a'] = f['de'] or ici(max(0, de // 10 - 20) if de else 0), f['a'] or ici(min(len(voix.e), a // 10 + 20))
        fin, debut = ms(f['a'])
        versets[k] = [ms(f['de'])[1] if f['de'][1] > 2 else 0, max(fin, min(debut, f['fin']))]     # une lettre du verset entendue dans ce silence y était dite
    muets = [k for k in noms if fiches[k]['plein'] < .5]
    for m, k in zip(['', *noms], noms):
        f = fiches[k]
        if f['doute'] or k in muets:
            fin, debut = ms(f['de'])
            seul = not m or versets[m][1] != fin
            coupes.append({'avant': '' if seul else m, 'apres': k, 'fin': fin, 'debut': debut, 'doute': f['doute'] or 'absent', 'places': [list(p) for p in sorted({(fin, debut), tuple(ms(ici(bornes[k][0] // 10 - 20)))} if m else {(fin, debut)})]})
    if not coupes:                             # rien n'est douteux : une coupe s'écoute quand même, témoin de toutes les autres
        m, k = (noms[len(noms) // 2 - 1], noms[len(noms) // 2]) if len(noms) > 1 else ('', noms[0])
        fin, debut = ms(fiches[k]['de'])
        coupes = [{'avant': m if m and versets[m][1] == fin else '', 'apres': k, 'fin': fin, 'debut': debut, 'doute': 'temoin', 'places': [[fin, debut]]}]
    sourates = list(dict.fromkeys(int(k.split(':')[0]) for k in noms))
    return {'sourates': sourates, 'versets': versets, 'manque': [f'{s}:{n}' for s in sourates for n, v in enumerate(t[s - 1], 1) if v and f'{s}:{n}' not in versets], 'muets': muets, 'coupes': coupes,
            'autres': {str(s): o for s, o in autres.items()}, 'reconnu': round(sum(fiches[k]['plein'] for k in noms) / len(noms), 3)}
