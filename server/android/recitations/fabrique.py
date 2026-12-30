"""Des récitations de synthèse, dont on connaît chaque coupe : un souffle à la place de la voix, et ce qu'une oreille parfaite en entendrait. Aucun son du Coran n'est gardé dans le dépôt."""
import numpy as np

import decouper as D

ARABE = {i: c for c, i in D.LETTRES.items()}


def recitation(versets, lettre=.12, pause=.6, tete=.4, graine=1):
    """versets : [(nom, codes, ce que l'on y change)…], avec sourd (des rangs de lettres dites, mais que le modèle n'entend pas), pause (le silence qui suit) et trou ((rang, durée) : un silence dans un mot).
    Rend (onde, entendu, {nom: [début, fin]} en millisecondes)."""
    g, sons, entendu, vrais, t = np.random.default_rng(graine), [np.zeros(int(tete * D.RATE))], [], {}, tete
    for nom, codes, plus in versets:
        de = t
        for i, c in enumerate(codes):
            if plus.get('trou', (None,))[0] == i:
                sons.append(np.zeros(int(plus['trou'][1] * D.RATE)))
                t += plus['trou'][1]
            if i not in plus.get('sourd', ()):
                entendu.append((ARABE[c], t + .03))
            sons.append(g.standard_normal(int(lettre * D.RATE)) * 3000)
            t += lettre
        vrais[nom] = [round(de * 1000), round(t * 1000)]
        p = plus.get('pause', pause)
        sons.append(np.zeros(int(p * D.RATE)))
        t += p
    w = np.concatenate(sons)
    return (w + g.standard_normal(len(w)) * 8).astype('<i2'), entendu, vrais


def sourate(s, lecture='h', change=None, versets=None, basmala=True):
    """Une sourate entière, ou une partie, précédée de la basmala."""
    l = [('basmala', D.code(D.OUVERTURE[1][1]), {})] if basmala and s not in (1, 9) else []
    return l + [(f'{s}:{a}', v, (change or {}).get(a, {})) for a, v in enumerate(D.texte(lecture)[s - 1], 1) if v and (not versets or a in versets)]


def separes(versets, blanc):
    """Un son par verset, comme en prépare une personne, et ce qu'une oreille parfaite entendra quand ils se suivront avec ce silence entre eux : ([(« 112001 », onde)…], entendu)."""
    sons, entendu, t = [], [], 0
    for i, (nom, codes, plus) in enumerate(versets):
        w, dit, _ = recitation([(nom, codes, plus)], tete=.2, pause=.25, graine=i + 1)
        sons.append(('{:03}{:03}'.format(*map(int, nom.split(':'))), w))
        entendu += [(c, x + t) for c, x in dit]
        t += len(w) / D.RATE + blanc
    return sons, entendu


class Oreille:
    """Celle des essais : elle rend ce que la fabrique a dit."""

    def __init__(self, entendu):
        self.entendu = entendu

    def ecouter(self, w):
        return self.entendu
