"""La machine des récitations, contre un GitHub d'essai et de vrais dépôts sur le disque. Usage : python3 server/android/recitants/machine_test.py"""
import contextlib
import hashlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import machine as M  # noqa: E402
from fabrique import Oreille, recitation, sourate  # noqa: E402
from faux_github import Faux  # noqa: E402

A, D = M.A, M.D
HUSARY = {'nom': 'Récitant  d’essai\n', 'court': 'Essai', 'lecture': 'h', 'maniere': '', 'source': 'Fabriqué.', 'accord': 'Pour l’essai.'}
git = lambda la, *a: subprocess.run(['git', '-C', str(la), *a], check=True, capture_output=True, text=True).stdout.strip()


class Machine(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.la = Path(self.t.name)
        self.depot(1)
        self.faux = Faux('bayeousmane1/' + M.PREMIER)
        serveur = self.faux.serveur()
        api, envois = serveur.__enter__()
        self.addCleanup(serveur.__exit__, None, None, None)
        self.lots, self.passe = A.GitHub('clé', self.faux.depot, api, envois), 0

    def depot(self, n):
        nom = M.Depots('.').nom(n)
        git(self.la, 'init', '-q', '--bare', '-b', 'main', nom)
        git(self.la / nom, 'config', 'uploadpack.allowFilter', 'true')
        git(self.la, 'clone', '-q', nom, 'graine')
        (self.la / 'graine/README.md').write_text('Des récitations.\n')
        git(self.la / 'graine', 'add', '-A')
        git(self.la / 'graine', '-c', 'user.name=Baye', '-c', 'user.email=baye@exemple.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'Début')
        git(self.la / 'graine', 'push', '-q', 'origin', 'main')
        subprocess.run(['rm', '-rf', str(self.la / 'graine')], check=True)

    def son(self, l):
        w, entendu, vrais = recitation(l)
        return M.ffmpeg(w.tobytes(), '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', 'pipe:0', '-f', 'wav'), entendu, vrais

    def corps(self, n, geste, id_='essai', recitant=HUSARY, **x):
        return A.ecrire_corps({'v': 1, 'sorte': 'coran', 'n': n, 'geste': geste, 'id': id_, **({} if geste == 'retirer' else {'recitant': recitant}), **x})

    def envoyer(self, son, **x):
        s = {'octets': len(son), 'sha256': A.empreinte(son), 'parts': [self.lots.deposer(son[i:i + 200_000]) for i in range(0, len(son), 200_000)]}
        return self.lots.ouvrir('essai', 'essai.wav', self.corps(1, 'couper', son=s, **x))

    def passer(self, entendu=()):
        """Un passage entier des machines."""
        self.passe += 1
        with contextlib.redirect_stdout(io.StringIO()) as dit:
            l, attend = M.lister(self.lots)
            for n in l:
                M.couper(self.lots, n, Oreille(entendu))
            if attend:
                M.clore(self.lots, M.Depots(self.la / f'passage-{self.passe}', f'file://{self.la}/', ('', '')))
        return dit.getvalue()

    def lire(self, lot, n):
        etat, mots = A.reponse(self.lots.lot(lot['id']), n)
        return etat, json.loads(self.lots.prendre(mots[0])) if mots and etat != 'cours' else None

    def en_ligne(self, nom='catalogue.json', n=1):
        return json.loads(git(self.la / M.Depots('.').nom(n), 'show', 'main:' + nom))

    def fichiers(self, n=1):
        return [f for f in git(self.la / M.Depots('.').nom(n), 'ls-tree', '-r', '--name-only', 'main').split('\n') if f.endswith('.mp3')]

    def publier(self, lot, r, n=2, **x):
        self.lots.ecrire(lot, self.corps(n, 'publier', son={**r['son'], 'parts': []}, versets=r['versets'], **x))

    def test_tout_le_parcours(self):
        son, entendu, vrais = self.son(sourate(112, change={2: {'pause': 0}}))
        lot = self.envoyer(son)
        self.passer(entendu)
        etat, r = self.lire(lot, 1)
        self.assertEqual((etat, r['sourates'], sorted(r['versets']), r['manque']), ('prete', [112], ['112:1', '112:2', '112:3', '112:4'], []))
        self.assertEqual(r['son'], {'octets': len(son), 'sha256': A.empreinte(son), 'parts': r['son']['parts']})
        # La coupe à écouter vient avec son extrait, qui la contient et la dépasse de chaque côté.
        [c], [[sha, octets, de, a]] = r['coupes'], r['extraits']
        b = self.lots.prendre(sha)
        self.assertEqual((c['doute'], c['extrait'], len(b)), ('enchaine', 0, octets))
        self.assertTrue(de < c['fin'] <= c['debut'] < a <= r['duree'])
        self.assertAlmostEqual(len(D.onde(self.poser(b), 16000)) / 16, a - de, delta=80)
        self.assertEqual(self.fichiers(), [])
        # L'oreille déplace une coupe, puis tout se publie.
        r['versets']['112:2'][1] = r['versets']['112:3'][0] = vrais['112:3'][0]
        self.publier(lot, r)
        self.passer()
        etat, dit = self.lire(lot, 2)
        self.assertEqual((etat, dit['sourates'], dit['manque']), ('publiee', [112], {}))
        self.assertEqual(self.fichiers(), [f'essai/11200{a}.mp3' for a in range(1, 5)])
        self.assertEqual(self.en_ligne()['voix'], [{'id': 'essai', 'nom': 'Récitant d’essai', 'court': 'Essai', 'lecture': 'h', 'maniere': '', 'source': 'Fabriqué.', 'ou': [[1, [112]]]}])
        self.assertEqual(self.faux.mises_en_ligne, 1)
        for a, (x, y) in r['versets'].items():
            m = subprocess.run(['git', '-C', str(self.la / M.PREMIER), 'show', f"main:essai/112{int(a.split(':')[1]):03}.mp3"], check=True, capture_output=True).stdout
            self.assertAlmostEqual(len(D.onde(self.poser(m), 16000)) / 16, y - x, delta=80)
        self.assertEqual(git(self.la / M.PREMIER, 'log', '-1', '--format=%an|%s', 'main'), 'Baye|Récitant d’essai : sourate 112')
        self.assertIn('0 enregistrement', '0 enregistrement' if M.lister(self.lots) == ([], False) else 'il reste quelque chose')

    def poser(self, b):
        f = self.la / hashlib.sha1(b).hexdigest()
        f.write_bytes(b)
        return f

    def test_une_sourate_en_deux_fois_puis_retiree(self):
        for n, versets in ((1, range(1, 16)), (2, range(16, 31))):
            son, entendu, _ = self.son(sourate(67, versets=versets, basmala=n == 1))
            lot = self.envoyer(son)
            self.passer(entendu)
            self.publier(lot, self.lire(lot, 1)[1])
            self.passer()
            self.assertEqual(self.lire(lot, 2)[1]['manque'], {'67': 15} if n == 1 else {})
            self.assertEqual(self.en_ligne()['voix'], [] if n == 1 else [self.en_ligne()['voix'][0]])      # une sourate ne se propose qu'entière
            self.lots.fermer(lot)
        self.assertEqual((len(self.fichiers()), self.en_ligne()['voix'][0]['ou']), (30, [[1, [67]]]))
        n, octets, presents = self.en_ligne('machine.json')['voix'][0]['sourates']['67']
        self.assertEqual((n, presents), (1, 30))
        self.assertAlmostEqual(octets, sum(int(x) for x in git(self.la / M.PREMIER, 'ls-tree', '-r', '--format=%(objectsize)', 'main', 'essai/').split()), delta=1)
        lot = self.lots.ouvrir('essai', 'fiche', self.corps(1, 'fiche', recitant={**HUSARY, 'nom': 'Un autre nom', 'maniere': 'mujawwad'}))
        self.passer()
        self.assertEqual((self.lire(lot, 1)[0], self.en_ligne()['voix'][0]['nom'], self.en_ligne()['voix'][0]['maniere']), ('publiee', 'Un autre nom', 'mujawwad'))
        self.lots.fermer(lot)
        lot = self.lots.ouvrir('essai', 'retirer', self.corps(1, 'retirer', sourates=[67]))
        self.passer()
        self.assertEqual((self.lire(lot, 1)[0], self.fichiers(), self.en_ligne()['voix'], self.en_ligne('machine.json')['voix']), ('publiee', [], [], []))

    def test_un_depot_plein(self):
        son, entendu, _ = self.son(sourate(112))
        lot = self.envoyer(son)
        self.passer(entendu)
        r = self.lire(lot, 1)[1]
        self.addCleanup(setattr, M, 'PLEIN', M.PLEIN)
        M.PLEIN = 10
        self.publier(lot, r)
        self.passer()
        etat, dit = self.lire(lot, 2)
        self.assertEqual(etat, 'refusee')
        self.assertRegex(dit['raison'], 'plus de place.*turath-coran-audio-41|crée le dépôt')
        self.assertEqual(self.fichiers(), [])
        # Une première sourate remplit le premier dépôt ; la suivante va dans le deuxième.
        M.PLEIN = 60_000
        self.publier(lot, r, 3)
        self.passer()
        self.assertEqual(self.lire(lot, 3)[0], 'publiee')
        self.lots.fermer(lot)
        son, entendu, _ = self.son(sourate(114))
        lot = self.envoyer(son)
        self.passer(entendu)
        self.publier(lot, self.lire(lot, 1)[1])
        self.passer()
        self.assertRegex(self.lire(lot, 2)[1]['raison'], 'crée le dépôt « turath-coran-audio-2 »')
        self.depot(2)
        self.publier(lot, {'son': {'octets': len(son), 'sha256': A.empreinte(son)}, 'versets': {f'114:{a}': [a * 1000, a * 1000 + 900] for a in range(1, 7)}}, 3)
        self.passer()
        self.assertEqual((self.lire(lot, 3)[0], self.en_ligne()['voix'][0]['ou'], len(self.fichiers(1)), len(self.fichiers(2))), ('publiee', [[1, [112]], [2, [114]]], 4, 6))

    def test_les_refus(self):
        son, entendu, _ = self.son(sourate(112))
        lot = self.envoyer(b'<html>rien</html>')
        self.passer(entendu)
        self.assertRegex(self.lire(lot, 1)[1]['raison'], 'ne contient pas de son lisible')
        lot = self.envoyer(son)
        self.passer([])
        self.assertRegex(self.lire(lot, 1)[1]['raison'], 'Aucune récitation du Coran')
        lot = self.envoyer(son)
        self.passer(entendu)
        r = self.lire(lot, 1)[1]
        self.publier(lot, {**r, 'versets': {**r['versets'], '112:3': [5000, 5100]}})
        self.passer()
        self.assertRegex(self.lire(lot, 2)[1]['raison'], '112:3 ne dure rien')
        self.publier(lot, r, 3)
        self.passer()
        self.assertEqual(self.lire(lot, 3)[0], 'publiee', 'un refus ne fait rien perdre')
        autre = self.envoyer(son, recitant={**HUSARY, 'lecture': 'w'})
        self.publier(autre, r, 2, recitant={**HUSARY, 'lecture': 'w'})
        self.passer()
        self.assertRegex(self.lire(autre, 2)[1]['raison'], 'dans l’autre lecture')

    def test_une_machine_qui_tombe(self):
        son, entendu, _ = self.son(sourate(112))
        lot = self.envoyer(son)
        for essai in (1, 2, 3):
            self.assertEqual(M.lister(self.lots), ([lot['id']], False))
            self.assertEqual(M.lister(self.lots), ([], False), 'un autre passage n’y touche pas')
            A.marquer(self.lots, self.lots.lot(lot['id']), 1, essai, '2026-01-01T00:00:00Z')      # sans nouvelles depuis longtemps
        self.assertEqual(M.lister(self.lots), ([], False))
        self.assertRegex(self.lire(lot, 1)[1]['raison'], 'trois fois')

    def test_une_adresse(self):
        son, entendu, _ = self.son(sourate(112))
        self.assertIsNone(M.demande({'body': self.corps(1, 'couper', son={'lien': 'http://exemple.invalid/112.mp3'})}))
        lot, vieux = self.lots.ouvrir('essai', '112', self.corps(1, 'couper', son={'lien': 'https://exemple.invalid/112.mp3'})), M.urllib.request.urlopen
        ici = lambda q, **k: vieux(q, **k) if 'exemple.invalid' not in getattr(q, 'full_url', '') else contextlib.closing(io.BytesIO(son))
        self.addCleanup(setattr, M.urllib.request, 'urlopen', vieux)
        M.urllib.request.urlopen = ici
        self.passer(entendu)
        etat, r = self.lire(lot, 1)
        self.assertEqual((etat, r['son']), ('prete', {'octets': len(son), 'sha256': A.empreinte(son)}))
        self.publier(lot, r)
        self.passer()
        self.assertEqual(self.lire(lot, 2)[0], 'publiee')
        M.urllib.request.urlopen = lambda q, **k: vieux(q, **k) if 'exemple.invalid' not in getattr(q, 'full_url', '') else (_ for _ in ()).throw(M.urllib.error.HTTPError(q.full_url, 404, 'rien', {}, None))
        lot = self.lots.ouvrir('essai', '112', self.corps(1, 'couper', son={'lien': 'https://exemple.invalid/112.mp3'}))
        self.passer(entendu)
        self.assertRegex(self.lire(lot, 1)[1]['raison'], r'à cette adresse \(404\)')

    def test_des_brouillons_qui_ne_viennent_pas_de_l_application(self):
        bon = {'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'publier', 'id': 'essai', 'recitant': HUSARY, 'son': {'octets': 9, 'sha256': '0' * 64, 'parts': []}, 'versets': {'1:1': [0, 900]}}
        self.assertEqual(M.demande({'body': A.ecrire_corps(bon)})['recitant']['nom'], 'Récitant d’essai')
        for x in ({'sorte': 'qasida'}, {'v': 2}, {'n': 0}, {'n': True}, {'geste': 'effacer'}, {'id': '../x'}, {'id': 'A'}, {'recitant': None}, {'recitant': {**HUSARY, 'nom': ' '}}, {'recitant': {**HUSARY, 'lecture': 'q'}},
                  {'recitant': {**HUSARY, 'maniere': 'chant'}}, {'son': None}, {'son': {'octets': 9, 'sha256': 'x'}}, {'son': {'lien': 'https://a.b/c.mp3'}}, {'versets': {}}, {'versets': {'1:8': [0, 900]}}, {'versets': {'115:1': [0, 900]}},
                  {'versets': {'1:1': [0]}}, {'versets': {'1:1': [0, 1.5]}}, {'versets': {'../1': [0, 900]}}, {'sourates': [115]}, {'sourates': 3}):
            self.assertIsNone(M.demande({'body': A.ecrire_corps({**bon, **x})}), x)
        for corps in (None, '', 'Une note', '<!-- turath {x} -->', '<!-- turath [] -->'):
            self.assertIsNone(M.demande({'body': corps}), corps)

    def test_les_cles(self):
        """Le premier dépôt s'ouvre avec le jeton du passage, les suites avec leur clé ; une adresse refusée ne montre ni l'un ni l'autre."""
        d = M.Depots(self.la / 'cles', 'https://github.invalid/', ('un', 'deux'))
        vus, vieux = [], M.subprocess.run
        self.addCleanup(setattr, M.subprocess, 'run', vieux)
        M.subprocess.run = lambda a, **k: vus.append(a) or subprocess.CompletedProcess(a, 1)
        self.assertEqual((d.prendre(1), d.prendre(3), d.prendre(3)), (None, None, None))
        self.assertEqual([a[-2] for a in vus], ['https://x-access-token:un@github.invalid/turath-coran-audio', 'https://x-access-token:deux@github.invalid/turath-coran-audio-3'])


if __name__ == '__main__':
    unittest.main()
