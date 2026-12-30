"""Les relevés de mots-releve.py, calés puis rangés comme l'application les lit : un fichier par voix, une ligne par sourate, un verset entre deux espaces.
    python lab/mots-ranger.py <dossiers des relevés, séparés par des virgules> <dépôt>        <dépôt>/server/android/recitants/mots/<voix>.txt
Un verset mal rangé chez son hôte (« ecarts » de voix.json) prend les mots du fichier qui le dit ; deux relevés d'une même voix se complètent.
Un relevé (<voix>_<part>_<parts>.brut) garde ce que l'oreille a entendu : on peut donc caler de nouveau sans rien réécouter. Un verset que l'on n'a pas su caler reste vide : l'écran l'éclaire en entier."""
import json
import re
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI / 'outil/recitations'))
import mots as M  # noqa: E402

VOIX = {v['id']: v for v in json.loads((ICI / 'outil/recitants/voix.json').read_text())['voix']}


def lire(b):
    """Ce qui a été entendu dans un verset : les lettres, leurs instants, la force de la voix toutes les dix millisecondes (voir brut, dans mots-releve.py)."""
    lettres, ecarts, force = b
    l, i = [], 0
    while i < len(ecarts):
        if ecarts[i] == '~':
            l.append((ord(ecarts[i + 1]) - 35) * 90 + ord(ecarts[i + 2]) - 35)
            i += 3
        else:
            l.append(ord(ecarts[i]) - 35)
            i += 1
    return [ord(x) - 48 for x in lettres], np.cumsum(l) / 100, np.repeat((np.array([ord(x) - 48 for x in force]) * 2 - 100).astype(float), 2)


def caler(x):
    """Une voix : pour chaque verset, ce qui a été entendu dans son fichier, celui de son numéro ou celui que voix.json désigne."""
    id_, releves = x
    v, textes, lus, ecarts, out = VOIX[id_], M.mots_de(VOIX[id_]['lecture']), [], {}, {}
    for d in releves:
        t = {}
        for f in sorted(Path(d).glob(f'{id_}_[0-9]_[0-9].brut')):
            t.update(json.loads(zlib.decompress(f.read_bytes())))
        lus.append(t)
    voir = [json.loads(f.read_text()) for d in releves for f in Path(d).glob('voir.json')]
    for k, q in v.get('ecarts', {}).items():
        s, l = k.split(':')
        a, b = (map(int, l.split('-')) if '-' in l else (int(l), int(l)))
        ecarts.update({(int(s), n): q for n in range(a, b + 1)})
    for s, m in enumerate(textes, 1):
        for a in range(1, len(m) + 1):
            q = ecarts.get((s, a), 0)
            if q in ('', 'avec'):
                continue
            sons = [t.get(f'{s}:{a + q}') for t in lus] if isinstance(q, int) else [t.get(f'{q}/{s}:{a}', [0])[1:] for t in voir]
            for b in filter(None, sons):
                try:
                    r = M.caler(*lire(b), m[a - 1], M.ouverture(s, a))
                except (AssertionError, ValueError, IndexError):
                    r = None
                if r:
                    out[s, a] = M.chaine(r)
                    break
    return id_, out


def main(releves, depot):
    ou, voix, releves = Path(depot) / 'server/android/recitants/mots', {}, releves.split(',')
    ou.mkdir(parents=True, exist_ok=True)
    ids = sorted({re.fullmatch(r'(.+)_\d_\d\.brut', f.name)[1] for d in releves for f in Path(d).glob('*.brut')})
    with ProcessPoolExecutor(4) as fils:
        voix = dict(fils.map(caler, [(x, releves) for x in ids]))
    for id_, d in sorted(voix.items()):
        v = VOIX[id_]
        textes = M.mots_de(v['lecture'])
        dites = v.get('sourates') or range(1, 115)
        n = sum(len(textes[s - 1]) for s in dites)
        t = '\n'.join(' '.join(d.get((s, a), '') for a in range(1, len(x) + 1)) if s in dites else '' for s, x in enumerate(textes, 1))
        if len(d) < .97 * n:
            print(f'{id_} : {len(d)} versets sur {n}, pas assez pour cette voix')
            continue
        assert t.count('\n') == 113 and re.fullmatch(r'[!-~ \n]+', t), id_
        (ou / f'{id_}.txt').write_text(t, encoding='ascii')
        print(f'{id_} : {len(d)} versets sur {n}, {len(t) // 1000} Ko')


if __name__ == '__main__':
    main(*sys.argv[1:])
