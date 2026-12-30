"""Un récitant reçu en un seul ZIP, essayé avec le vrai fichier et le vrai programme (server/android/recitations/machine.py) : ce que le ZIP contient, puis ce que l'oreille y entend, lettre par lettre, pour régler les coupes hors de GitHub. Rien n'est publié, aucun son n'est gardé.
    python lab/recitant-essai.py <part> <parts> <modèle>
L'adresse du ZIP est celle des essais du programme ; le journal ne l'écrit pas."""
import base64
import json
import lzma
import os
import re
import sys
import tempfile
import time
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent / 'server/android'
sys.path[:0] = [str(ICI / 'recitations'), str(ICI / 'qasaid')]
import machine as M  # noqa: E402
import numpy as np  # noqa: E402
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
        for n in M.lister(lots)[0]:
            t, y = time.time(), lots.lot(n)
            q = M.demande(y)
            with tempfile.TemporaryDirectory() as la:
                f, _ = M.enregistrement(lots, y, q['son'], la)
                w = D.onde(f)
            codes, instants = D.lettres(oreille.ecouter(w))
            e = np.clip(np.round((D.energie(w) + 100) * 2), 0, 255).astype(np.uint8)
            fiche = json.dumps({'sourates': q['sourates'], 'bornes': q['bornes'], 'codes': len(codes), 'images': len(e)}).encode()
            b = lzma.compress(b''.join([len(fiche).to_bytes(4, 'little'), fiche, codes.astype('<i1').tobytes(), np.round(instants * 1000).astype('<u4').tobytes(), np.diff(e, prepend=e[:1] * 0).tobytes()]), preset=6)
            b, nom = base64.b64encode(b).decode(), f"{q['sourates'][0]}-{q['sourates'][-1]}"
            for i in range(0, len(b), 30000):
                print(f'@@releve {nom} {i // 30000} {b[i:i + 30000]}')
            dire(f'@@lot {nom} {len(b)} {time.time() - t:.0f} s')
            lots.fermer(y)


if __name__ == '__main__':
    part, parts, modele = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    lien = re.search(r'https://drive\.google\.com/file/d/[\w-]{20,}/view', (ICI / 'recitations/recitations.test.cjs').read_text())[0]
    d = {'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'couper', 'id': 'essai', 'recitant': {'nom': 'Essai', 'lecture': 'h', 'maniere': ''}, 'son': {'lien': lien}}
    for x in (d['son']['lien'], *re.findall(r'[\w-]{20,}', d['son']['lien'])):
        print(f'::add-mask::{x}', flush=True)
    essayer(d, part, parts, D.Oreille(modele, os.cpu_count() or 2))
