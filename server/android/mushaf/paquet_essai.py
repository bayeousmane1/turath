"""Essai de paquet.py et page.py sans aucune image réelle.

  python3 paquet_essai.py [graine]

1. Trente livrets simulés à partir des seules longueurs des versets : chaque cercle doit retrouver son verset, et chaque page son numéro,
   malgré des chiffres mal lus, des cercles presque effacés, des pages ornées et une numérotation qui saute.
2. Une page dessinée au hasard (traits, bandeau, numéros, taches) : cadre, lignes, bandeau et cercles doivent être retrouvés."""
import sys

import cv2
import numpy as np

import page
import paquet as Q


def livret(j, T, C, rng):
    """Des pages de onze lignes remplies comme le ferait un copiste, avec un pas irrégulier et les pièges du vrai livre : sourates ouvertes sur deux pages
    ornées, ornement en bas de page avant un titre, numérotation qui saute, chiffres mal lus ou illisibles, cercles presque effacés."""
    r0, nom0 = Q.COMPTES[rng.integers(2)]
    s, a = Q.place(Q.BORNES[nom0]['juz'][j - 1], Q.BORNES[nom0]['counts'])
    fin = Q.place(Q.BORNES[nom0]['juz'][j], Q.BORNES[nom0]['counts']) if j < 30 else (115, 1)
    r, P, vrai, echelle = Q.FATIHA if s == 1 else r0, [], [], rng.uniform(.027, .031)
    numero, ornees = 2, 0
    bas = lambda p: p['cadre'][1] + 20 + p['pas'] * (len(p['lignes']) + 2 * len(p['titres']))
    reste = lambda p: p['max'] - len(p['lignes']) - 2 * len(p['titres'])

    def neuve():
        nonlocal numero, ornees
        orne = [400, 700, 1000, 1330] if ornees else None
        P.append({'rang': (j, len(P) + 2), 'fichier': f'{j:02}-{len(P) + 2:03}.webp', 'texte': True, 'orne': orne, 'dedans': orne or [100, 100, 1300, 1900], 'cadre': orne or [100, 100, 1300, 1900],
                  'pas': 120 if orne else 160, 'max': 5 if orne else 11, 'page': None if orne else numero, 'vraie': numero, 'lignes': [], 'titres': [], 'cercles': [], 'uses': []})
        numero, ornees = numero + 1, max(0, ornees - 1)
        return P[-1], ligne(P[-1])

    def ligne(p):
        g, _, d, _ = p['cadre']
        p['lignes'].append([bas(p), bas(p) + p['pas'], g + 6, d - 6, 0])
        return d - 6

    p, x = neuve()
    while (s, a) < fin and s < 115:
        long = T[r][s - 1][a - 1] * echelle * 1200 * rng.normal(1, .05)
        while True:
            g = p['cadre'][0] + 6
            if x - g < 70:
                if reste(p):
                    x = ligne(p)
                else:
                    p, x = neuve()
                g = p['cadre'][0] + 6
            q = min(long, x - g - 60)
            long -= q
            x -= q
            if long < 1:
                break
            x = 0
        c = [round(x - 56), p['lignes'][-1][0] + 50, 56, 56, len(p['lignes']) - 1, a, 1., True]
        p['cercles'].append(c)
        vrai.append((s, a))
        x -= 60
        a += 1
        if a > len(T[r][s - 1]):
            s, a, r = s + 1, 1, 'hw'[rng.integers(2)]
            if s > 114 or (s, a) >= fin:
                break
            p['lignes'][-1][2] = c[0]  # la fin d'une sourate ne remplit pas la ligne
            if s < 78 and not p['orne'] and rng.random() < .15:  # deux pages ornées
                numero, ornees = numero + int(rng.integers(0, 3)), 2
                p, x = neuve()
            else:
                if reste(p) < 4 or p['orne']:
                    if not p['orne'] and reste(p) > 1 and rng.random() < .5:
                        p['titres'].append([100, bas(p), 1300, bas(p) + 300])  # l'ornement qui remplit la page
                    p, x = neuve()
                    p['lignes'].clear()
                p['titres'].append([p['cadre'][0], bas(p), p['cadre'][2], bas(p) + 300])
                x = ligne(p)
            if s != 9:
                x = ligne(p)
    # Ce que la lecture des chiffres rate parfois.
    chiffre = lambda n, taux: int(''.join(str(rng.integers(1, 10)) if rng.random() < taux else q for q in str(n)))
    for p in P:
        for c in list(p['cercles']):
            h = rng.random()
            c[5] = 0 if h < .03 else chiffre(c[5], .02)
            if .03 < h < .036 and c[5] and len(vrai) > 40:
                p['cercles'].remove(c)
                p['uses'].append(c)
        if rng.random() < .1 and not p['orne'] and not p['cercles'] and not p['uses']:
            p['uses'].append([700, p['lignes'][0][0] + 40, 50, 50, 0, int(rng.integers(1, 290)), .7, False])  # une boucle de lettre
        if p['page'] and rng.random() < .06:
            p['page'] = None if rng.random() < .5 else chiffre(p['page'], 1)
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
        S, *_ = Q.relier(P, T, C, j, lambda t: None)
        total += len(vrai)
        mal = [(v, x[:2]) for v, x in zip(vrai, S) if v != x[:2]] if len(S) == len(vrai) else [f'{len(S)} cercles pour {len(vrai)}']
        mal += [('page', p['fichier'], p['page'], p['vraie']) for p in P if not p['orne'] and p['page'] != p['vraie']]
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
        sale = page.poussieres(im, c)
        propre = all(sale[y, x] for x, y in taches) and not sale[cadre[1]:cadre[3], cadre[0]:cadre[2]].any()
        ok = max(abs(u - v) for u, v in zip(c, cadre)) < 6 and len(b) == 1 and [len(l) for l in L] == [6, 3] and bons and propre
        rate += not ok
        if not ok:
            print('page dessinée :', c, appui, len(b), [len(l) for l in L], len(vus), 'cercles pour', len(cercles), propre)
    print(f'page dessinée : {rate} échec(s) sur 6')
    sys.exit(bool(faux or rate))


if __name__ == '__main__':
    main()
