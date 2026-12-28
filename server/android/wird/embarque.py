#!/usr/bin/env python3
"""Les wirds livrés avec l'application : ceux des voies ci-dessous, tels que le catalogue les publie.

    python3 server/android/wird/embarque.py              relit le catalogue en ligne et refait wird/embarque.json
    python3 server/android/wird/embarque.py --verifie    contrôle le fichier présent, sans réseau

Le fichier reprend ce que reçoit un lecteur qui touche « Recevoir le catalogue », pour ces voies seulement :
rien n'y est réécrit. Les autres voies restent à recevoir. À relancer après avoir publié ou corrigé un wird
de l'une de ces voies ; l'application remplace alors, à sa prochaine version, les wirds qui ont changé.
"""
import json
import re
import sys
from pathlib import Path

import catalogue

ICI = Path(__file__).resolve().parent
FICHIER, ECRAN = ICI / 'embarque.json', ICI / 'awrad.js'
VOIES = ('Mouridiyya', 'Qâdiriyya', 'Tijaniyya')
REPERE = re.compile(r"const EMBARQUE='([^']*)'")


def controler(x):
    """Le fichier se tient : les voies annoncées, et ce que demande toute copie du catalogue."""
    assert set(x) == {'pris', 'voies', 'list', 'packs'}, sorted(x)
    assert x['voies'] == list(VOIES), x['voies']
    assert {m['voie'] for m in x['list']} == set(VOIES), 'une voie est vide'
    return catalogue.controler(x)


def relire():
    pris = catalogue.maintenant()
    wirds = sorted(catalogue.publie(VOIES), key=lambda w: (VOIES.index(w['list']['voie']), w['list']['position'], w['list']['title'].lower()))
    return controler({'pris': pris, 'voies': list(VOIES), 'list': [w['list'] for w in wirds], 'packs': [w['packs'] for w in wirds]})


def main(args):
    if args == ['--verifie']:
        x = controler(json.loads(FICHIER.read_text(encoding='utf-8')))
        assert REPERE.search(ECRAN.read_text(encoding='utf-8'))[1] == x['pris'], "awrad.js et embarque.json ne portent pas la même date"
    elif not args:
        x = relire()
        FICHIER.write_text(json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
        ecran, vus = REPERE.subn(f"const EMBARQUE='{x['pris']}'", ECRAN.read_text(encoding='utf-8'))
        assert vus == 1, 'repère absent de awrad.js'
        ECRAN.write_text(ecran, encoding='utf-8')
    else:
        sys.exit(__doc__)
    par_voie = {v: sum(m['voie'] == v for m in x['list']) for v in VOIES}
    print(f"Wirds embarqués au {x['pris']} : " + ', '.join(f'{v} {n}' for v, n in par_voie.items()) + f" ; {FICHIER.stat().st_size // 1000} ko.")


if __name__ == '__main__':
    main(sys.argv[1:])
