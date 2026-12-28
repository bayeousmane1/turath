#!/usr/bin/env python3
"""La copie du catalogue des wirds que sert le site : docs/wirds/catalogue.json.

    python3 server/android/wird/catalogue.py              relit le catalogue publié, et refait la copie si quelque chose a changé
    python3 server/android/wird/catalogue.py --verifie    contrôle la copie présente, sans réseau

Un lecteur qui touche « Recevoir le catalogue » prend cette copie sur le site, puis demande au serveur la liste de ce qui est publié et les
seuls wirds changés depuis (WirdCatalogue.java, ponts.js). Une copie en retard ne cache donc aucune correction : elle fait seulement travailler
le serveur un peu plus. Elle contient ce que tout lecteur sans compte reçoit déjà, rien n'y est réécrit.
"""
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ICI = Path(__file__).resolve().parent
COPIE = ICI.parents[2] / 'docs/wirds/catalogue.json'
FICHE = ('id', 'voie', 'title', 'summary', 'position', 'changed')


def appel(config, corps):
    demande = urllib.request.Request(config['url'] + '/rest/v1/rpc/community_wirds', data=json.dumps(corps).encode(), method='POST',
                                     headers={'apikey': config['key'], 'Content-Type': 'application/json', 'Accept': 'application/json'})
    with urllib.request.urlopen(demande, timeout=60) as reponse:
        x = json.loads(reponse.read())
    assert isinstance(x, list), ('le serveur refuse', x)
    return x


def publie(voies=None):
    """Les fiches et les carnets publiés (de ces voies seulement, si elles sont données), dans l'ordre du serveur."""
    conf = (ICI.parent / 'community-config.mjs').read_text(encoding='utf-8')
    assert 'sb_secret_' not in conf and 'service_role' not in conf
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', conf).group(1))
    liste = [m for m in appel(config, {'p_action': 'list'}) if m.get('published', True) and (voies is None or m['voie'] in voies)]
    recus = {}
    for i in range(0, len(liste), 40):
        for p in appel(config, {'p_action': 'get', 'p_data': {'ids': [m['id'] for m in liste[i:i + 40]]}}):
            recus[p['id']] = p['pack']
    # Les passages restent tels que le catalogue les rend. L'empreinte d'export n'est pas reprise : la base range les clés autrement, et l'application relit chaque passage.
    return [{'list': {k: m[k] for k in FICHE}, 'packs': {'id': m['id'], 'pack': {'schema': recus[m['id']]['schema'], 'entries': recus[m['id']]['entries']}}} for m in liste]


def maintenant():
    """La date d'une copie se prend avant de lire : ce qui change pendant la lecture reste « après elle »."""
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def controler(x):
    """Le fichier se tient : une date, un carnet par wird, des passages dans chacun."""
    datetime.strptime(x['pris'], '%Y-%m-%dT%H:%M:%SZ')
    assert x['list'] and [m['id'] for m in x['list']] == [p['id'] for p in x['packs']] and len({m['id'] for m in x['list']}) == len(x['list'])
    for m, p in zip(x['list'], x['packs']):
        assert set(m) == set(FICHE) and m['voie'].strip() and m['title'].strip(), m
        assert datetime.fromisoformat(m['changed']).tzinfo, m
        assert set(p) == {'id', 'pack'} and set(p['pack']) == {'schema', 'entries'} and p['pack']['schema'] == 'turath-wird-1', m['title']
        assert p['pack']['entries'] and all(e.get('steps') for e in p['pack']['entries']), m['title']
    return x


def ecrire(x):
    """Un wird par ligne : une correction ne touche que les siennes."""
    ligne = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    lignes = lambda l: '[\n' + ',\n'.join(map(ligne, l)) + '\n]'
    return '{"pris":' + ligne(x['pris']) + ',"list":' + lignes(x['list']) + ',"packs":' + lignes(x['packs']) + '}\n'


def main(args):
    if args not in ([], ['--verifie']):
        sys.exit(__doc__)
    la = controler(json.loads(COPIE.read_text(encoding='utf-8'))) if args or COPIE.is_file() else None
    if args:
        x, dit = la, 'contrôlée'
    else:
        pris, wirds = maintenant(), publie()
        x = controler({'pris': pris, 'list': [w['list'] for w in wirds], 'packs': [w['packs'] for w in wirds]})
        if la and (la['list'], la['packs']) == (x['list'], x['packs']):
            x, dit = la, 'déjà à jour'
        else:
            COPIE.parent.mkdir(exist_ok=True)
            COPIE.write_text(ecrire(x), encoding='utf-8')
            dit = 'refaite'
    print(f"Copie du catalogue {dit} : {len(x['list'])} wirds, {len({m['voie'] for m in x['list']})} voies, au {x['pris']} ; {COPIE.stat().st_size // 1000} ko.")


if __name__ == '__main__':
    main(sys.argv[1:])
