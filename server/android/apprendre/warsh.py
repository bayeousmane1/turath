"""Range le texte Warsh du Khatm Kamil dans la numérotation à 6 236 versets, celle du mushaf imprimé et du reste de l'application.
Aucun mot n'est changé : on calcule seulement combien de mots de Warsh tombent dans chaque verset. Sortie : coupes.json.
Usage : python3 warsh.py [--verifie]"""
from pathlib import Path
import json
import sys
import unicodedata

ICI = Path(__file__).resolve().parent
TEXTES = ICI.parents[2] / 'docs' / 'k' / 't'
BORNES = json.loads((ICI.parent / 'kamil' / 'bornes.json').read_text())
PLIS = {'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ے': 'ي', 'ی': 'ي', 'ؤ': 'و', 'ة': 'ه'}
LETTRES = set('بتثجحخدذرزسشصضطظعغفقكلمنهوي')


def cle(mot):
    """Les consonnes seules : hamza, alif et voyelles changent d'une lecture à l'autre."""
    return ''.join(c for c in (PLIS.get(c, c) for c in unicodedata.normalize('NFC', mot)) if c in LETTRES)


def mots(ligne):
    out = []
    for brut in ligne.replace('\u00a0', ' ').split():
        k = cle(brut)
        if k or any(unicodedata.category(c) == 'Lo' for c in brut) and not brut.startswith('۞'):
            out.append((brut, k))
        elif out:
            out[-1] = (out[-1][0] + ' ' + brut, out[-1][1])
    return out


def sourates(lettre):
    lignes = [x for h in range(1, 61) for x in (TEXTES / f'{lettre}{h:02}.txt').read_text(encoding='utf-8').rstrip('\n').split('\n')]
    comptes = BORNES['hafs' if lettre == 'h' else 'warsh']['counts']
    assert len(lignes) == sum(comptes) == (6236 if lettre == 'h' else 6214), len(lignes)
    out, i = [], 0
    for n in comptes:
        out.append([mots(x) for x in lignes[i:i + n]])
        i += n
    return out


def ecart(a, b):
    """Distance entre deux mots, de 0 (mêmes consonnes) à 1."""
    if a == b:
        return 0
    n, m = len(a), len(b)
    d = list(range(m + 1))
    for i in range(1, n + 1):
        p, d[0] = d[0], i
        for j in range(1, m + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[m] / max(n, m, 1)


def ranger(hafs, warsh):
    """Aligne les deux suites de mots d'une sourate, puis coupe Warsh là où Hafs change de verset."""
    H = [(k, v) for v, ligne in enumerate(hafs) for _, k in ligne]
    W = [k for ligne in warsh for _, k in ligne]
    n, m, B = len(H), len(W), 40
    debuts, x = set(), 0  # là où un verset commence dans l'édition de Warsh
    for ligne in warsh:
        debuts.add(x)
        x += len(ligne)
    INF = 1e9
    prev = [j * 1.0 if j <= B else INF for j in range(m + 1)]
    choix = []
    for i in range(1, n + 1):
        cur, ch = [INF] * (m + 1), bytearray(m + 1)
        for j in range(max(0, i * m // n - B), min(m, i * m // n + B) + 1):
            c, t = prev[j] + .9, 1
            if j and cur[j - 1] + .9 < c:
                c, t = cur[j - 1] + .9, 2
            if j and prev[j - 1] < INF:
                x = prev[j - 1] + 1.6 * ecart(H[i - 1][0], W[j - 1])
                if x <= c:
                    c, t = x, 3
            cur[j], ch[j] = c, t
        choix.append(ch)
        prev = cur
    verset, i, j = [0] * m, n, m
    while i or j:
        t = choix[i - 1][j] if i else 2
        if t == 2:
            # Un mot écrit seulement dans Warsh reste avec le verset en cours, sauf s'il ouvre un verset.
            j -= 1
            verset[j] = H[i][1] if i < n and (i == 0 or j in debuts) else H[i - 1][1]
        elif t == 1:
            i -= 1
        else:
            i, j = i - 1, j - 1
            verset[j] = H[i][1]
    assert verset == sorted(verset)
    return [verset.count(v) for v in range(len(hafs))], prev[m]


def main():
    H, W = sourates('h'), sourates('w')
    coupes, doutes, change = [], [], 0
    for s, (h, w) in enumerate(zip(H, W), 1):
        n, _ = ranger(h, w)
        # Al-Fâtiha : dans l'édition de Warsh, la basmala n'est pas comptée ; l'application la reprend du verset 27:30.
        assert sum(n) == sum(map(len, w)) and all(n[s == 1:]), (s, n)
        suite, i = [x for ligne in w for x in ligne], 0
        for a, (k, ligne) in enumerate(zip(n, h), 1):
            bloc = suite[i:i + k]
            i += k
            e = [ecart(x[1], y[1]) for x, y in zip(ligne, bloc)]
            if len(ligne) != k or e and max(e) > .5:
                doutes.append((f'{s}:{a}', len(ligne), k, ' '.join(x[0] for x in ligne[-4:]), ' '.join(x[0] for x in bloc[-4:])))
        coupes.append(n)
        change += len(h) != len(w)
    texte = json.dumps(coupes, separators=(',', ':'))
    f = ICI / 'coupes.json'
    if '--verifie' in sys.argv:
        assert f.read_text() == texte
    else:
        f.write_text(texte)
    print(f'{sum(map(len, coupes))} versets, {sum(map(sum, coupes))} mots de Warsh, {change} sourates numérotées autrement, {len(texte) // 1024} Kio')
    if '-v' in sys.argv:
        for d in doutes:
            print(*d, sep=' | ')
    return doutes


if __name__ == '__main__':
    main()
