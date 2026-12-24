"""Essai de paquet.py et page.py sans aucune image réelle.

  python3 paquet_essai.py [graine]

1. Trente livrets simulés à partir des seules longueurs des versets : chaque cercle doit retrouver son verset, quel que soit le compte de chaque sourate.
2. Une page dessinée au hasard (traits, bandeau, numéros, taches) : cadre, lignes, bandeau et cercles doivent être retrouvés."""
import sys

import cv2
import numpy as np

import page
import paquet as Q


def livret(j, T, C, rng):
    """Des pages de onze lignes remplies comme le ferait un copiste, avec un pas irrégulier."""
    r0, nom0 = Q.COMPTES[rng.integers(2)]
    s, a = Q.place(Q.BORNES[nom0]['juz'][j - 1], Q.BORNES[nom0]['counts'])
    fin = Q.place(Q.BORNES[nom0]['juz'][j], Q.BORNES[nom0]['counts']) if j < 30 else (115, 1)
    r, P, vrai, echelle = Q.FATIHA if s == 1 else r0, [], [], rng.uniform(.027, .031)
    L, G, D = 1400, 100, 1300

    def neuve():
        P.append({'rang': (j, len(P) + 7), 'dedans': [G, 100, D, 1900], 'lignes': [], 'titres': [], 'cercles': [], 'premier': None, 'dernier': None})
        return P[-1]

    def ligne(p, **k):
        y = 120 + 160 * (len(p['lignes']) + 2 * len(p['titres']))
        p['lignes'].append([y, y + 160, G + 6, D - 6, k.get('b', 0)])

    p = neuve()
    ligne(p)
    x = D - 6
    reste = lambda: 11 - len(p['lignes']) - 2 * len(p['titres'])
    while (s, a) < fin and s < 115:
        long = T[r][s - 1][a - 1] * echelle * (D - G) * rng.normal(1, .05)
        while True:
            if x - G - 6 < 70:
                if not reste():
                    p = neuve()
                ligne(p)
                x = D - 6
            q = min(long, x - G - 6 - 60)
            long -= q
            x -= q
            if long < 1:
                break
            x = 0
        c = [round(x - 56), p['lignes'][-1][0] + 50, 56, 56, len(p['lignes']) - 1]
        p['cercles'].append(c)
        vrai.append((s, a))
        x -= 60
        a += 1
        if a > len(T[r][s - 1]):
            s, a, r = s + 1, 1, 'hw'[rng.integers(2)]
            if s > 114 or (s, a) >= fin:
                break
            p['lignes'][-1][2] = c[0]  # la fin d'une sourate ne remplit pas la ligne
            if reste() < 4:
                p = neuve()
            y = 120 + 160 * (len(p['lignes']) + 2 * len(p['titres']))
            p['titres'].append([G, y, D, y + 300])
            if s != 9:
                ligne(p, b=1)
            ligne(p)
            x = D - 6
    k = 0
    for p in P:
        n = len(p['cercles'])
        if n and rng.random() > .05:  # quelques pages sans relevé
            p['premier'], p['dernier'] = vrai[k][1], vrai[k + n - 1][1]
        k += n
    return P, vrai


def dessin(rng):
    """Une page imaginaire : aucune lettre, seulement des traits."""
    H, W = 2100, 1400
    im = np.full((H, W), 255, np.uint8)
    x0, y0, x1, y1 = 190, 130, 1350, 2000
    for e, t in ((0, 5), (16, 4)):
        cv2.rectangle(im, (x0 + e, y0 + e), (x1 - e, y1 - e), 20, t)
    a, b = y0 + 24, y0 + 24 + 166 * 6
    cv2.rectangle(im, (x0 + 26, b + 10), (x1 - 26, b + 290), 0, 6)
    cercles, n = [], 0
    for k in [0, 1, 2, 3, 4, 5, 8, 9, 10]:
        y = a + 166 * k + 118
        x = x1 - 40
        while x > x0 + 130:
            if rng.random() < .16:
                r = int(rng.integers(34, 50))
                x -= r + 14
                cv2.circle(im, (x, y - 22), r, 30, 4, cv2.LINE_AA)
                for q in range(int(rng.integers(1, 4))):
                    cv2.line(im, (x - 14 + 13 * q, y - 34), (x - 10 + 13 * q, y - 10), 0, 8)
                cercles.append((x, y - 22, r))
                x -= r + 22
            else:
                l = int(rng.integers(40, 100))
                cv2.line(im, (x, y), (x - l, y + int(rng.integers(-4, 5))), 0, 13)
                cv2.ellipse(im, (x - l // 2, y - 20), (int(rng.integers(10, 20)), 18), 0, 0, 320, 0, 9)
                cv2.line(im, (x - l + 6, y), (x - l + 6, y - int(rng.integers(40, 80))), 0, 11)
                x -= l + 34
        n += 1
    taches = [(60, 700), (1385, 1500)]
    for x, y in taches:
        cv2.circle(im, (x, y), 3, 0, -1)
    return im, (x0, y0, x1, y1), n, cercles, taches


def main():
    rng = np.random.default_rng(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
    T, C = Q.textes(), Q.correspondances()
    faux = total = 0
    for j in range(1, 31):
        P, vrai = livret(j, T, C, rng)
        S, _, _ = Q.attribuer(P, Q.longueurs(P), T, C, j)
        total += len(vrai)
        mal = [(v, x[:2]) for v, x in zip(vrai, S) if v != x[:2]] if len(S) == len(vrai) else ['longueur']
        faux += len(mal)
        if mal:
            print('juz', j, len(mal), 'écarts', mal[:3])
    print(f'attribution : {total} versets, {faux} écart(s)')
    rate = 0
    for _ in range(6):
        im, cadre, n, cercles, taches = dessin(rng)
        c, appui = page.cadrer(im, [v + d for v, d in zip(cadre, (-90, 60, 70, -80))])  # relevé faux exprès
        noir = im < 128
        d = page.interieur(noir, c)
        b = page.bandeaux(noir, d)
        L = page.lignes(noir, d, b, (d[3] - d[1]) / 11 * .97)
        A = page.surs(page.anneaux(im, d, b))
        vus = [(a[3], a[4]) for a in A]
        bons = len(vus) == len(cercles) and all(min(np.hypot(x - u, y - v) for u, v in vus) < 6 for x, y, _ in cercles)
        sale = page.poussieres(im < 200, c)
        propre = all(sale[y, x] for x, y in taches) and not sale[cadre[1]:cadre[3], cadre[0]:cadre[2]].any()
        ok = max(abs(u - v) for u, v in zip(c, cadre)) < 6 and len(b) == 1 and [len(l) for l in L] == [6, 3] and bons and propre
        rate += not ok
        if not ok:
            print('page dessinée :', c, appui, len(b), [len(l) for l in L], len(vus), 'cercles pour', len(cercles), propre)
    print(f'page dessinée : {rate} échec(s) sur 6')
    sys.exit(bool(faux or rate))


if __name__ == '__main__':
    main()
