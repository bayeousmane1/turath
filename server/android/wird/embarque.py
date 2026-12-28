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
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ICI = Path(__file__).resolve().parent
FICHIER, ECRAN = ICI / 'embarque.json', ICI / 'awrad.js'
VOIES = ('Mouridiyya', 'Qâdiriyya', 'Tijaniyya')
REPERE = re.compile(r"const EMBARQUE='([^']*)'")


def appel(config, corps):
    demande = urllib.request.Request(config['url'] + '/rest/v1/rpc/community_wirds', data=json.dumps(corps).encode(), method='POST',
                                     headers={'apikey': config['key'], 'Content-Type': 'application/json', 'Accept': 'application/json'})
    with urllib.request.urlopen(demande, timeout=60) as reponse:
        return json.loads(reponse.read())


def controler(x):
    """Le fichier se tient : les voies annoncées, un paquet par wird, des passages dans chacun."""
    assert set(x) == {'pris', 'voies', 'list', 'packs'}, sorted(x)
    datetime.strptime(x['pris'], '%Y-%m-%dT%H:%M:%SZ')
    assert x['voies'] == list(VOIES), x['voies']
    assert {m['voie'] for m in x['list']} == set(VOIES), 'une voie est vide'
    assert [m['id'] for m in x['list']] == [p['id'] for p in x['packs']] and len({m['id'] for m in x['list']}) == len(x['list'])
    for m, p in zip(x['list'], x['packs']):
        assert set(m) == {'id', 'voie', 'title', 'summary', 'position', 'changed'}, sorted(m)
        assert set(p) == {'id', 'pack'} and set(p['pack']) == {'schema', 'entries'} and p['pack']['schema'] == 'turath-wird-1', m['title']
        assert p['pack']['entries'] and all(e.get('steps') for e in p['pack']['entries']), m['title']
    return x


def relire():
    conf = (ICI.parent / 'community-config.mjs').read_text(encoding='utf-8')
    assert 'sb_secret_' not in conf and 'service_role' not in conf
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', conf).group(1))
    liste = [m for m in appel(config, {'p_action': 'list'}) if m['voie'] in VOIES and m.get('published', True)]
    liste.sort(key=lambda m: (VOIES.index(m['voie']), m['position'], m['title'].lower()))
    recus = {}
    for i in range(0, len(liste), 40):
        for p in appel(config, {'p_action': 'get', 'p_data': {'ids': [m['id'] for m in liste[i:i + 40]]}}):
            recus[p['id']] = p['pack']
    return controler({
        'pris': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'voies': list(VOIES),
        'list': [{k: m[k] for k in ('id', 'voie', 'title', 'summary', 'position', 'changed')} for m in liste],
        # Les passages restent tels que le catalogue les rend. L'empreinte d'export n'est pas reprise : la base range les clés autrement, et l'application relit chaque passage.
        'packs': [{'id': m['id'], 'pack': {'schema': recus[m['id']]['schema'], 'entries': recus[m['id']]['entries']}} for m in liste],
    })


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
