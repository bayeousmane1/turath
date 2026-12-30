"""Un récitant reçu en un seul ZIP, essayé avec le vrai fichier et le vrai programme (server/android/recitations/machine.py) : ce que le ZIP contient, puis ce que l'oreille en pense. Rien n'est publié, aucun son n'est gardé.
    python lab/recitant-essai.py <part> <parts> <modèle>
L'adresse du ZIP est celle des essais du programme ; le journal ne l'écrit pas."""
import json
import os
import re
import sys
import tempfile
import time
from collections import Counter
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent / 'server/android'
sys.path[:0] = [str(ICI / 'recitations'), str(ICI / 'qasaid')]
import machine as M  # noqa: E402
from faux_github import Faux  # noqa: E402

A, D = M.A, M.D


def dire(*a):
    print(*a, flush=True)


def essayer(d, part, parts, oreille):
    vieux = M.trier

    def trier(tailles):
        """Tout le ZIP se vérifie ; cette machine n'en ouvre que sa part, en sourates qui se suivent."""
        versets, autres = vieux(tailles)
        if not part:
            faux = {s: (len(v), M.COMPTES[s - 1]) for s, v in sorted(versets.items()) if sorted(v) != list(range(1, M.COMPTES[s - 1] + 1))}
            dire(f'@@contenu {len(tailles)} fichiers, {len(versets)} sourates, {sum(map(len, versets.values()))} versets, {sum(tailles.values()) / 1e9:.2f} Go, {len(autres)} autres sons : {autres[:12]}')
            dire(f'@@comptes différents {faux} ; sourates absentes {[s for s in range(1, 115) if s not in versets]}')
        poids = {s: sum(tailles[n] for n in v.values()) for s, v in sorted(versets.items())}
        total, n, mienne = sum(poids.values()), 0, {}
        for s, p in poids.items():
            if (n + p / 2) * parts // total == part:
                mienne[s] = versets[s]
            n += p
        return mienne, []
    M.trier = trier
    faux = Faux('bayeousmane1/' + M.PREMIER)
    with faux.serveur() as (api, envois):
        lots, t = A.GitHub('clé', faux.depot, api, envois), time.time()
        lot = lots.ouvrir('essai', 'adresse', A.ecrire_corps(d))
        for n in M.lister(lots)[0]:
            M.couper(lots, n, None)
        etat, mots = A.reponse(lots.lot(lot['id']), 1)
        dire(f'@@ouvert {etat} en {time.time() - t:.0f} s', lots.prendre(mots[0]).decode()[:600] if mots else '')
        lots.fermer(lot)
        somme = Counter()
        while True:
            l = M.lister(lots)[0]
            if not l:
                break
            for n in l:
                t = time.time()
                M.couper(lots, n, oreille)
                y = lots.lot(n)
                etat, mots = A.reponse(y, 1)
                r = json.loads(lots.prendre(mots[0]))
                if etat != 'prete':
                    dire(f'@@lot {n} {etat} {r}')
                    somme['refusés'] += 1
                    continue
                q = M.demande(y)
                with tempfile.TemporaryDirectory() as la:
                    f = Path(la) / 'son'
                    f.write_bytes(A.enregistrement(lots, y, r['son']))
                    temps = M.caler(lots, y, r['versets'], d['recitant']['lecture'], D.energie(D.onde(f)))
                sans = [k for k, x in temps.items() if not x]
                doutes = Counter(c['doute'] for c in r['coupes'])
                dire(f"@@lot {q['fichier']} | {r['duree'] / 60000:.0f} min | {len(r['versets'])} versets sur {sum(M.COMPTES[s - 1] for s in q['sourates'])} | manque {r['manque']} | {dict(doutes)} | sans mots {len(sans)} {sans[:40]} | {time.time() - t:.0f} s")
                for c in r['coupes']:
                    if c['doute'] != 'temoin':
                        dire(f"   {c['avant']}>{c['apres']} {c['doute']} {c['places']} {[round(x / 1000, 1) for x in (q['bornes'].get(c['avant']) or q['bornes'].get(c['apres']) or [0, 0])]}")
                somme.update(lots=1, versets=len(r['versets']), sans_mots=len(sans), manque=len(r['manque']), secondes=r['duree'] // 1000, **{f'coupe_{k}': v for k, v in doutes.items()})
                lots.fermer(y)
        dire('@@somme', dict(somme))


if __name__ == '__main__':
    part, parts, modele = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    lien = re.search(r'https://drive\.google\.com/file/d/[\w-]{20,}/view', (ICI / 'recitations/recitations.test.cjs').read_text())[0]
    d = {'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'couper', 'id': 'essai', 'recitant': {'nom': 'Essai', 'lecture': 'h', 'maniere': ''}, 'son': {'lien': lien}}
    for x in (d['son']['lien'], *re.findall(r'[\w-]{20,}', d['son']['lien'])):
        print(f'::add-mask::{x}', flush=True)
    essayer(d, part, parts, D.Oreille(modele, os.cpu_count() or 2))
