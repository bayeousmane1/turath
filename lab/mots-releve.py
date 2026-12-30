"""À quel instant chaque mot du Coran est dit, et où le récitant respire, pour chaque récitant de l'application : une machine de GitHub écoute les versets un à un avec le modèle vocal de l'application, et n'en garde que des instants.
    python lab/mots-releve.py lots                              la liste des lots, pour les partager entre les machines
    python lab/mots-releve.py <voix> <part> <parts> <modèle>    un lot ; le relevé sort dans le journal, en morceaux de texte
Aucun son n'est gardé."""
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI / 'outil/recitations'))
import decouper as D  # noqa: E402
import mots as M  # noqa: E402

J = json.loads((ICI / 'outil/recitants/voix.json').read_text())
VOIX = {v['id']: v for v in J['voix']}
PREMIERES = ['minshawi', 'w-dosary', 'afasy', 'baset', 'husary', 'sudais', 'w-jazairi', 'shuraym', 'w-baset', 'baset-m', 'minshawi-m', 'hudhaify', 'muaiqly', 'ghamidi', 'dossary', 'shatri', 'rifai']
PARTS = 3


def lots():
    ids = [*PREMIERES, *(v for v in VOIX if v not in PREMIERES)]
    return [f'{v} {p} {PARTS}' for v in ids for p in range(PARTS)]


def prendre(u):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as x:
            if x.code == 404:
                return None
        except (OSError, ValueError):
            pass
        time.sleep(2 * (i + 1))
    return None


oreille = None


def un(a):
    global oreille
    base, lecture, s, v, modele = a
    if oreille is None:
        oreille = D.Oreille(modele)
    b = prendre(f'{base}{s:03}{v:03}.mp3')
    if not b:
        return s, v, 'absent', 0
    f = Path(f'/tmp/v{os.getpid()}.mp3')
    try:
        f.write_bytes(b)
        w = D.onde(f)
        r = M.caler(*D.lettres(oreille.ecouter(w)), D.energie(w), M.mots_de(lecture)[s - 1][v - 1], M.ouverture(s, v))
        return s, v, M.ecrire(r) if r else 'flou', len(w) / D.RATE
    except (AssertionError, ValueError, IndexError) as x:
        return s, v, f'panne {type(x).__name__}', 0


def main(id_, part, parts, modele):
    v, T, t0 = VOIX[id_], None, time.time()
    T = M.mots_de(v['lecture'])
    versets = [(s, a) for s in range(1, 115) for a in range(1, len(T[s - 1]) + 1) if not v.get('sourates') or s in v['sourates']]
    poids = [sum(map(len, T[s - 1][a - 1])) + 4 for s, a in versets]
    total, x, ici = sum(poids), 0, []
    for k, p in zip(versets, poids):
        if part * total <= x * parts < (part + 1) * total:
            ici.append(k)
        x += p
    base = J['sites'][v['ou']] + v['dossier'] + '/'
    out, mal, son = {}, {}, 0.
    with ProcessPoolExecutor(os.cpu_count() or 2) as fils:
        for s, a, r, duree in fils.map(un, [(base, v['lecture'], s, a, modele) for s, a in ici], chunksize=6):
            son += duree
            if isinstance(r, list):
                out[f'{s}:{a}'] = r
            else:
                mal.setdefault(r, []).append(f'{s}:{a}')
    b = base64.b64encode(zlib.compress(json.dumps(out, separators=(',', ':')).encode(), 9)).decode()
    for i in range(0, len(b), 12000):
        print(f'@@mots {id_}@{part}@{i // 12000}@{b[i:i + 12000]}')
    print(f'@@mots {id_}@{part}@fin@{len(b)}')
    print(f"@@bilan {id_} {part} : {len(out)}/{len(ici)} versets calés, {son / 3600:.1f} h de voix en {time.time() - t0:.0f} s ; {json.dumps({k: [len(l), l[:12]] for k, l in mal.items()}, ensure_ascii=False)}")
    assert len(out) > .9 * len(ici), 'trop de versets sans calage'


if __name__ == '__main__':
    if sys.argv[1] == 'lots':
        print(json.dumps(lots()))
    else:
        main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
