"""Les mots d'un verset, un à un : l'instant où chacun commence dans la voix, pour qu'il s'éclaire quand il est dit.

    caler(codes, instants, energie, mots, ouvre)     [[ms, mot], … [ms, -1]] : le mot dit à partir de cet instant, et la fin de la voix ; -2 : le récitant respire. S'il reprend quelques mots, la suite y revient.
    ecrire(suite)                                    le même, en une courte liste de nombres : des pas de vingt millisecondes d'un mot au suivant ; zéro annonce un souffle, et un nombre négatif renvoie à ce mot-là (-1 : le premier)

Le modèle vocal entend des lettres et leurs instants ; decouper.aligner les range dans le texte de la lecture. Le début d'un mot est la fin du silence qui le précède, sinon l'instant de sa première lettre.
Un mot que l'on n'a pas entendu prend sa part du temps laissé par ses voisins ; un verset court et mal entendu se partage la voix à proportion des lettres. Un verset long et mal entendu n'est pas calé du tout :
l'écran l'éclaire alors en entier."""
import json
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.append(str(ICI))
import decouper as D  # noqa: E402

PAS, AVANT = 20, .09                       # le modèle donne une lettre un rien après qu'elle commence
COURT = 7                                  # mots
SOUFFLE = .26                              # un silence plus court fait partie de la voix


@lru_cache(None)
def mots_de(lecture):
    """[sourate][verset] : les lettres de chaque mot, dans la numérotation de l'application (les mêmes mots que ceux de l'écran)."""
    s = [[[D.code(m) for m, _ in v] for v in x] for x in D.lectures.sourates(lecture)]
    if lecture == 'h':
        return s
    coupes, out = json.loads((ICI.parent / 'apprendre/coupes.json').read_text()), []
    for x, comptes in zip(s, coupes):
        l, i, versets = [m for v in x for m in v], 0, []
        for n in comptes:
            versets.append(l[i:i + n])
            i += n
        out.append(versets)
    return out


def ouverture(s, a):
    return () if a > 1 else ('refuge',) if s in (1, 9) else ('refuge', 'basmala')


def partager(e, mots):
    """Toute la voix, partagée entre les mots à proportion de leurs lettres ; les silences ne comptent pas."""
    voix, poids = D.Voix(e), np.cumsum([0, *(len(m) + 1 for m in mots)])
    dit = voix.dit[:len(e) + 1]
    if not mots or dit[-1] < 20:
        return None
    ou = [int(np.searchsorted(dit, max(1, round(float(dit[-1]) * q / poids[-1])))) * 10 for q in poids]
    ou[0] = max(0, ou[0] - 10)
    out = []
    for t, k in zip(ou, [*range(len(mots)), -1]):
        t = round(t / PAS) * PAS
        out.append([max(t, out[-1][0] + PAS) if out else t, k])
    return out


def caler(codes, instants, e, mots, ouvre=()):
    """ouvre : ce qui se dit parfois avant le premier verset d'une sourate, « refuge », « basmala »."""
    r = entendre(codes, instants, e, mots, ouvre) if len(mots) > 1 else None
    return r or (partager(e, mots) if len(mots) <= COURT else None)


def sans_echo(suite):
    """Une vraie reprise dure à peu près ce que durait le premier passage. Deux fois plus vite, le premier n'était qu'une erreur d'oreille : on ne garde que le second."""
    mots = lambda q: [i for i in range(len(q)) if q[i][1] >= 0]
    n = 1
    while n < len(ou := mots(suite)):
        i, avant = ou[n], ou[n - 1]
        t, k = suite[i]
        if k <= suite[avant][1]:
            b = suite[avant][1]
            x = next((x for x in reversed(ou[:n]) if suite[x][1] <= k), 0)
            y = next((y for y in ou[n:] if suite[y][1] > b), len(suite) - 1)
            if suite[x][1] == k and x and t - suite[x][0] < .5 * (suite[y][0] - t):
                del suite[x:i]
                n = ou.index(x)
        n += 1
    return suite


def entendre(codes, instants, e, mots, ouvre):
    n, tus = len(mots), D.silences(e)
    if len(codes) < 2:
        return None
    cible, manque, mot, debuts = [], [], [], []

    def poser(l, k, cout):
        debuts.append(len(cible))
        cible.extend(l)
        manque.extend([cout] * len(l))
        mot.extend([k] * len(l))
    for nom, m in D.OUVERTURE:
        if nom in ouvre:
            poser(D.code(m), -1, D.FACULTATIF)
    for k, l in enumerate(mots):
        if k:
            cible.extend(l), manque.extend([D.MANQUE] * len(l)), mot.extend([k] * len(l))
        else:
            poser(l, 0, D.MANQUE)
    calme = np.zeros(len(codes) + 1, np.float32)
    np.maximum.at(calme, np.searchsorted(instants, tus[:, 1] / 100 - .08), np.clip((tus[:, 1] - tus[:, 0] - 8) / 16, 0, 1))
    calme[0] = calme[-1] = 1
    d = np.zeros(len(cible), bool)
    d[debuts] = True
    cible = np.array(cible)
    place = D.aligner(codes, calme, cible, np.array(manque, np.float32), d)
    premiere = {}
    for j, k in enumerate(mot):
        premiere.setdefault(k, j)
    dites = [(float(instants[i]), int(place[i])) for i in range(len(codes)) if place[i] >= 0]
    bonnes = {int(place[i]) for i in range(len(codes)) if place[i] >= 0 and codes[i] == cible[place[i]] and mot[place[i]] >= 0}
    if len(bonnes) < .6 * sum(map(len, mots)):
        return None
    # Des passages d'un même mot. Revenir à une lettre déjà dite de ce mot, c'est le reprendre.
    passages = []
    for t, j in dites:
        k = mot[j]
        if passages and passages[-1]['k'] == k and j > passages[-1]['j']:
            passages[-1].update(j=j, a=t, n=passages[-1]['n'] + 1)
        else:
            passages.append({'k': k, 'de': t, 'a': t, 'j0': j, 'j': j, 'n': 1})
    # Une lettre seule, loin de ses voisines, est une erreur d'oreille ; une seule lettre reprise d'un même mot aussi.
    net = []
    for i, p in enumerate(passages):
        av, ap = (net[-1]['k'] if net else -1), (passages[i + 1]['k'] if i + 1 < len(passages) else n)
        if p['n'] == 1 and p['k'] >= 0 and len(mots[p['k']]) > 1 and (p['k'] < av or ap < p['k'] or p['k'] == av):
            continue
        net.append(p)
    passages = [p for p in net if p['k'] >= 0]
    if not passages:
        return None
    lettre = max(.05, float(np.median(np.diff([t for t, _ in dites])))) if len(dites) > 2 else .2
    voix = D.Voix(e)
    ouvre_voix = float(next((b for a, b in tus.tolist() if a <= 2), 0)) / 100
    suite, avant, fin = [], None, 0.
    for p in passages:
        j = p['j0'] - premiere[p['k']]
        debut = p['de'] - AVANT - j * lettre                                    # ses premières lettres n'ont pas été entendues
        tu = [b / 100 for a, b in tus.tolist() if fin - .02 <= a / 100 and b / 100 <= p['de'] + .05]
        if tu:
            debut = max(debut, tu[-1] - .03) if j else tu[-1] - .03
        debut = max(debut, fin + .02 if suite else 0.)
        debut = min(debut, p['de'])
        k = p['k']
        halte = next((a / 100 for a, b in tus.tolist() if fin - .02 <= a / 100 and b / 100 <= debut + .08 and b - a >= SOUFFLE * 100), None) if suite else None
        if avant is not None and k > avant + 1 or avant is None and k:          # des mots passés sous silence par l'oreille : ils se partagent le temps qui les sépare
            de = (fin + min(lettre, max(0, (debut - fin) / 4))) if suite else ouvre_voix
            entre = range((avant if avant is not None else -1) + 1, k)
            poids = [len(mots[x]) for x in entre]
            for x, q in zip(entre, np.cumsum([0, *poids[:-1]])):
                suite.append([de + (debut - de) * float(q) / sum(poids), x])
        elif avant is None:
            debut = min(debut, max(ouvre_voix - .03, 0.)) if ouvre_voix > 0 and voix.entre(0, p['de'] * 100) < 1.2 else debut
        elif halte is not None:
            suite.append([max(halte, suite[-1][0] + .04), -2])
        suite.append([max(0., debut), k])
        avant, fin = k, p['a']
    bout = len(e) / 100
    tait = next((a / 100 for a, b in tus.tolist() if b >= len(e) - 6 and a / 100 > fin), bout)
    if avant < n - 1:                      # la fin n'a pas été entendue
        poids = [len(mots[x]) for x in range(avant, n)]
        de = suite[-1][0]
        for x, q in zip(range(avant + 1, n), np.cumsum(poids[:-1])):
            suite.append([de + (tait - de) * float(q) / sum(poids), x])
    suite.append([max(tait, suite[-1][0] + .1), -1])
    out = []
    for t, k in sans_echo(suite):
        t = round(t * 1000 / PAS) * PAS
        out.append([max(t, out[-1][0] + PAS) if out else t, k])
    return out


def ecrire(suite):
    l, t, k = [], 0, 0
    for ms, m in suite:
        if m == -2:
            l.append(0)
        elif m >= 0 and m != k:
            l.append(-m - 1)
            k = m
        l.append((ms - t) // PAS)
        t, k = ms, k + (m != -2)
    return l


def lire(l):
    """L'inverse d'ecrire."""
    suite, t, k, i = [], 0, 0, 0
    while i < len(l):
        x, souffle = l[i], False
        if x < 0:
            k = -x - 1
            i += 1
        elif x == 0 and suite:
            souffle = True
            i += 1
        t += l[i] * PAS
        suite.append([t, -2 if souffle else k])
        k += not souffle
        i += 1
    if suite:
        suite[-1][1] = -1
    return suite
