"""La machine des récitations, contre un GitHub d'essai et de vrais dépôts sur le disque. Usage : python3 server/android/recitations/machine_test.py"""
import contextlib
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import machine as M  # noqa: E402
from fabrique import Oreille, recitation, separes, sourate  # noqa: E402
from faux_github import Faux  # noqa: E402

A, D = M.A, M.D
HUSARY = {'nom': 'Récitant  d’essai\n', 'court': 'Essai', 'ar': 'المقرئ', 'lecture': 'h', 'maniere': '', 'source': 'Fabriqué.', 'accord': 'Pour l’essai.'}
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
        [c], [[sha, octets, de, a, ou]] = r['coupes'], r['extraits']
        b = self.lots.prendre(sha)
        self.assertEqual((c['doute'], ou, len(b)), ('enchaine', 0, octets))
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
        self.assertEqual(self.en_ligne()['voix'], [{'id': 'essai', 'nom': 'Récitant d’essai', 'court': 'Essai', 'ar': 'المقرئ', 'lecture': 'h', 'maniere': '', 'source': 'Fabriqué.', 'ou': [[1, [112]]], 'mots': 1}])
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
        self.assertAlmostEqual(octets, sum(int(x.split()[0]) for x in git(self.la / M.PREMIER, 'ls-tree', '-r', '--format=%(objectsize) %(path)', 'main', 'essai/').split('\n') if x.endswith('.mp3')), delta=1)
        lot = self.lots.ouvrir('essai', 'fiche', self.corps(1, 'fiche', recitant={**HUSARY, 'nom': 'Un autre nom', 'maniere': 'mujawwad'}))
        self.passer()
        self.assertEqual((self.lire(lot, 1)[0], self.en_ligne()['voix'][0]['nom'], self.en_ligne()['voix'][0]['maniere']), ('publiee', 'Un autre nom', 'mujawwad'))
        self.lots.fermer(lot)
        lot = self.lots.ouvrir('essai', 'retirer', self.corps(1, 'retirer', sourates=[67]))
        self.passer()
        self.assertEqual((self.lire(lot, 1)[0], self.fichiers(), self.en_ligne()['voix'], self.en_ligne('machine.json')['voix']), ('publiee', [], [], []))

    def test_une_photo(self):
        def image(couleur, l=640, h=480):
            j = M.ffmpeg(b'', '-f', 'lavfi', '-i', f'color=c={couleur}:s={l}x{h}', '-frames:v', '1', '-f', 'mjpeg')
            return j[:2] + b'\xff\xfe\x00\x07Dakar' + j[2:]      # ce que l'appareil y aurait noté

        def demander(id_, b):
            lot = self.lots.ouvrir('photo', 'Photo', A.ecrire_corps({'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'photo', 'id': id_, 'photo': self.lots.deposer(b) if b else ''}))
            self.passer()
            r = self.lire(lot, 1)
            self.lots.fermer(lot)
            return r[0], self.en_ligne()['photos'] if r[0] == 'publiee' else r[1]['raison']

        def la(nom):
            return subprocess.run(['git', '-C', str(self.la / M.PREMIER), 'show', f'main:photos/{nom}'], check=True, capture_output=True).stdout
        photos = lambda: [f for f in git(self.la / M.PREMIER, 'ls-tree', '-r', '--name-only', 'main').split('\n') if f.startswith('photos/')]
        etat, l = demander('sudais', image('red'))
        self.assertEqual((etat, list(l), photos()), ('publiee', ['sudais'], [f"photos/sudais-{l['sudais']}.jpg"]))
        j = la(f"sudais-{l['sudais']}.jpg")
        i = j.index(b'\xff\xc0')
        self.assertEqual((int.from_bytes(j[i + 5:i + 7]), int.from_bytes(j[i + 7:i + 9]), b'Dakar' in j, len(j) < 90_000), (400, 400, False, True))
        self.assertEqual(l['sudais'], A.empreinte(j)[:8])
        # Une autre la remplace, et l'ancienne s'en va ; une image illisible ne change rien ; un récitant de TURÂTH a la sienne.
        _, m = demander('sudais', image('blue', 300, 900))
        self.assertNotEqual(m['sudais'], l['sudais'])
        self.assertEqual(photos(), [f"photos/sudais-{m['sudais']}.jpg"])
        self.assertEqual(demander('sudais', b'GIF89a...')[0], 'refusee')
        self.assertIn('ne se lit pas', demander('sudais', b'%PDF')[1])
        self.assertEqual(self.en_ligne()['photos'], m)
        son, entendu, _ = self.son(sourate(112))
        lot = self.envoyer(son)
        self.passer(entendu)
        self.publier(lot, self.lire(lot, 1)[1])
        self.passer()
        self.lots.fermer(lot)
        self.assertEqual(sorted(demander('t-essai', image('green'))[1]), ['sudais', 't-essai'])
        # Retirée ; et celle d'un récitant part avec lui.
        self.assertEqual(list(demander('sudais', None)[1]), ['t-essai'])
        self.lots.ouvrir('essai', 'retirer', self.corps(1, 'retirer'))
        self.passer()
        self.assertEqual((self.en_ligne()['photos'], self.en_ligne()['voix'], photos()), ({}, [], []))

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

    def test_une_liste_qui_tarde(self):
        """GitHub met parfois du temps à montrer ce que l'application vient d'écrire : la machine qu'elle appelle regarde de nouveau."""
        def lister(evenement):
            (self.la / 'sortie').write_text('')
            with mock.patch.object(A, 'GitHub', return_value=self.lots), mock.patch.object(sys, 'argv', ['machine.py', 'lister']), contextlib.redirect_stdout(io.StringIO()), \
                    mock.patch.dict(os.environ, {'GITHUB_EVENT_NAME': evenement, 'GITHUB_OUTPUT': str(self.la / 'sortie')}):
                M.main()
            return (self.la / 'sortie').read_text()
        son, entendu, _ = self.son(sourate(112))
        lot = self.envoyer(son)
        with mock.patch.object(M, 'RETARDS', (0, 0, 0)):
            self.faux.tarde = 9
            self.assertEqual(lister('schedule'), 'lots=[]\nattend=non\n')
            self.assertEqual(self.faux.tarde, 8, 'personne n’a appelé : un regard suffit')
            self.faux.tarde = 3
            self.assertEqual(lister('repository_dispatch'), f"lots=[{lot['id']}]\nattend=non\n")
            M.couper(self.lots, lot['id'], Oreille(entendu))
            self.lots.lots()
            self.publier(lot, self.lire(lot, 1)[1])
            self.faux.tarde = 3
            self.assertEqual(lister('repository_dispatch'), 'lots=[]\nattend=oui\n')
            with contextlib.redirect_stdout(io.StringIO()):
                M.clore(self.lots, M.Depots(self.la / 'tard', f'file://{self.la}/', ('', '')))
            self.assertEqual(self.lire(lot, 2)[0], 'publiee')
            self.lots.lots()
            self.faux.tarde = 9
            self.assertEqual(lister('repository_dispatch'), 'lots=[]\nattend=non\n')
            self.assertEqual(self.faux.tarde, 5, 'on finit par y renoncer')

    def test_l_essai_des_vraies_machines(self):
        """Il va jusqu'au bout sans rien publier, efface son lot, et ne touche pas aux demandes des autres."""
        sons, entendu = separes(sourate(112, basmala=False), .5)
        en_wav = lambda w: M.ffmpeg(w.tobytes(), '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', 'pipe:0', '-f', 'wav')
        ouvrir = M.urllib.request.urlopen

        def servir(q, *a, **k):
            m = re.search(r'/112(\d{3})\.mp3$', getattr(q, 'full_url', ''))
            return io.BytesIO(en_wav(sons[int(m[1]) - 1][1])) if m else ouvrir(q, *a, **k)
        a_couper = self.envoyer(b'un son')
        a_retirer = self.lots.ouvrir('autre', 'autre', self.corps(1, 'retirer', 'autre'))
        avant = [self.lots.lot(x['id']) for x in (a_couper, a_retirer)]
        self.faux.tarde = 2
        with mock.patch.object(M, 'RETARDS', (0, 0, 0)), mock.patch.object(M.urllib.request, 'urlopen', servir), contextlib.redirect_stdout(io.StringIO()) as dit:
            M.essai(self.lots, M.Depots(self.la / 'essai', f'file://{self.la}/', ('', '')), Oreille(entendu))
        self.assertIn('La machine marche', dit.getvalue())
        self.assertEqual(self.faux.tarde, 0)
        self.assertEqual([self.lots.lot(x['id']) for x in (a_couper, a_retirer)], avant)
        self.assertEqual({r['id'] for r in self.lots.lots()}, {a_couper['id'], a_retirer['id']})
        self.assertEqual(git(self.la / M.PREMIER, 'rev-list', '--count', 'main'), '1', 'rien n’est publié')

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

    def paquet(self, versets):
        """Un ZIP d'un fichier par verset, et ce qu'une oreille parfaite entendra dans le son que la machine en fera : {sourates : [(lettre, instant)…]}, dans l'ordre des lots."""
        b, (sons, entendu) = io.BytesIO(), separes(versets, M.BLANC)
        with zipfile.ZipFile(b, 'w') as z:
            z.writestr('Un récitant/lisez-moi.txt', 'Un fichier par verset.')
            z.writestr('__MACOSX/Un récitant/._112001.wav', 'rien')
            for nom, w in sons:
                z.writestr(f'Un récitant/{nom}.wav', M.ffmpeg(w.tobytes(), '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', 'pipe:0', '-f', 'wav'))
        return b.getvalue(), entendu

    def donner(self, octets, **x):
        """Une adresse où se trouvent ces octets."""
        vieux = M.urllib.request.urlopen
        self.addCleanup(setattr, M.urllib.request, 'urlopen', vieux)
        M.urllib.request.urlopen = lambda q, **k: vieux(q, **k) if 'exemple.invalid' not in getattr(q, 'full_url', '') else contextlib.closing(io.BytesIO(octets))
        return self.lots.ouvrir('essai', 'adresse', self.corps(1, 'couper', son={'lien': 'https://exemple.invalid/recitant.zip'}, **x))

    def test_un_recitant_deja_decoupe(self):
        """Un ZIP d'un fichier par verset : la machine en fait des lots, l'oreille contrôle chaque coupe, et n'arrête la personne que là où elles ne s'accordent pas."""
        l = [x for s in (112, 113, 114) for x in sourate(s, basmala=False)]
        # Un fichier mal coupé : la fin de 113:2 est restée au début de 113:3.
        noms = [n for n, *_ in l]
        i, j = noms.index('113:2'), noms.index('113:3')
        fin = l[i][1][-5:]
        l[i], l[j] = (l[i][0], l[i][1][:-5], {}), (l[j][0], fin + l[j][1], {'trou': (5, .5)})
        zip_, entendu = self.paquet(l)
        lot = self.donner(zip_)
        self.passer()
        self.assertEqual(self.lire(lot, 1), ('publiee', {**self.lire(lot, 1)[1], 'ouvert': 1, 'versets': 15, 'enregistrements': 0}))
        self.assertEqual(self.faux.appele[-1:], ['atelier'], 'd’autres machines sont appelées aussitôt')
        self.lots.fermer(lot)
        [neuf] = self.lots.lots()
        d = M.demande(neuf)
        self.assertEqual((d['sourates'], len(d['bornes']), d['fichier'], d['recitant']['nom']), ([112, 113, 114], 15, 'Sourates 112 à 114', 'Récitant d’essai'))
        self.passer(entendu)
        etat, r = self.lire(neuf, 1)
        self.assertEqual((etat, r['sourates'], len(r['versets']), r['manque']), ('prete', [112, 113, 114], 15, []))
        self.assertEqual([(c['avant'], c['apres']) for c in r['coupes']], [('113:2', '113:3')])
        [c] = r['coupes']
        vraie = d['bornes']['113:3'][0] + 200 + 5 * 120
        self.assertTrue(vraie <= c['fin'] <= c['debut'] <= vraie + 500, 'l’oreille coupe après le mot resté dans le mauvais fichier')
        self.assertIn([c['fin'], c['debut']], c['places'])
        self.assertTrue(any(d['bornes']['113:2'][1] - 250 <= p[0] <= d['bornes']['113:3'][0] + 200 for p in c['places']), 'et la place du fichier est proposée aussi')
        self.assertEqual((r['muets'], r['autres']), ([], {}), 'la fin restée dans le mauvais fichier revient à son verset')
        # Publié : les versets, et l'instant de chaque mot.
        self.publier(neuf, r)
        self.passer()
        self.assertEqual((self.lire(neuf, 2)[0], len(self.fichiers()), self.en_ligne()['voix'][0]['mots']), ('publiee', 15, 1))
        for s in (112, 113, 114):
            ligne = git(self.la / M.PREMIER, 'show', f'main:essai/mots/{s}.txt').split(' ')
            self.assertEqual(len(ligne), M.COMPTES[s - 1])
            self.assertTrue(all(ligne), f'sourate {s} : {ligne}')
        # Retirée, une sourate part avec ses mots.
        self.lots.fermer(neuf)
        self.lots.ouvrir('essai', 'retirer', self.corps(1, 'retirer', sourates=[113]))
        self.passer()
        self.assertEqual(git(self.la / M.PREMIER, 'ls-tree', '-r', '--name-only', 'main', 'essai/mots/').split(), ['essai/mots/112.txt', 'essai/mots/114.txt'])

    def test_un_zip_interrompu_se_reprend(self):
        zip_, _ = self.paquet([x for s in (112, 113, 114) for x in sourate(s, basmala=False)])
        self.addCleanup(setattr, M, 'LOT', M.LOT)
        M.LOT = 1                              # une sourate par lot
        lot, vieux = self.donner(zip_), self.lots.ecrire
        faits = []

        def ecrire(y, corps):
            if len(faits) == 1:
                raise M.urllib.error.URLError('coupé')
            faits.append(1)
            return vieux(y, corps)
        self.lots.ecrire = ecrire
        with self.assertRaises(M.urllib.error.URLError):
            self.passer()
        self.lots.ecrire = vieux
        self.assertEqual(len(self.lots.lots()), 3, 'le ZIP, un lot prêt, et un autre dont le son est arrivé sans sa demande')
        A.marquer(self.lots, self.lots.lot(lot['id']), 1, 1, '2026-01-01T00:00:00Z')
        M.couper(self.lots, lot['id'], Oreille(()))
        self.assertEqual(self.lire(lot, 1)[1]['ouvert'], 3)
        self.assertEqual(sorted(M.demande(x)['sourates'][0] for x in self.lots.lots() if x['id'] != lot['id']), [112, 113, 114])

    def test_les_sourates_entieres_d_un_dossier_partage(self):
        """Un dossier Drive, un fichier par sourate : elles vont ensemble dans un lot, chacune se découpe seule, et un mauvais fichier n'arrête pas les autres."""
        sons, dits = {}, {}
        for nom, s in (('112.wav', 112), ('113.wav', 114), ('110 An-Nasr.wav', 110), ('108.wav', 108)):       # le fichier « 113 » contient en fait la sourate 114
            sons[nom], dits[nom], _ = self.son(sourate(s))
        sons['109.wav'] = b'ceci n est pas un son'
        id_ = lambda x: 'exemple' + hashlib.sha256(x.encode()).hexdigest()[:26]
        dossiers = {'Hadi': ({**{n: id_(n) for n in sons}, 'rapport.csv': id_('rapport')}, {'versets': 'Versets'}), 'Versets': ({'112001.wav': id_('v')}, {}), 'Racine': ({'lisez-moi.txt': id_('txt')}, {'01_audio': 'Hadi'}), 'Vide': ({}, {}), 'Seuls': ({'112001.mp3': id_('v')}, {})}
        demandes, vieux = [], M.urllib.request.urlopen
        self.addCleanup(setattr, M.urllib.request, 'urlopen', vieux)

        def urlopen(q, **k):
            u = getattr(q, 'full_url', q)
            if 'google' not in u:
                return vieux(q, **k)
            demandes.append(u)
            for nom, (fichiers, sous) in dossiers.items():
                if u == f'https://drive.google.com/embeddedfolderview?id={id_(nom)}':
                    page = ''.join([*(f'<div class="flip-entry"><a href="https://drive.google.com/file/d/{i}/view?usp=drive_web" target="_blank"><div class="flip-entry-title">{n}</div></a></div>' for n, i in fichiers.items()),
                                    *(f'<a href="https://drive.google.com/drive/folders/{id_(i)}"><div>{n}</div></a>' for n, i in sous.items())])
                    return contextlib.closing(io.BytesIO(f'<!DOCTYPE html><html><body>{page}</body></html>'.encode()))
            nom = next((n for n in sons if id_(n) in u), None)
            if not nom:
                raise M.urllib.error.HTTPError(u, 404, 'absent', {}, None)
            return contextlib.closing(io.BytesIO(sons[nom]))
        M.urllib.request.urlopen = urlopen
        partage = lambda nom: f'https://drive.google.com/drive/u/0/folders/{id_(nom)}?usp=sharing'
        lot = self.lots.ouvrir('essai', 'dossier', self.corps(1, 'couper', son={'lien': partage('Racine')}))
        self.passer()
        self.assertEqual(self.lire(lot, 1), ('publiee', {**self.lire(lot, 1)[1], 'ouvert': 1, 'versets': 0, 'enregistrements': 4}))
        self.assertEqual([x[0] for x in self.lire(lot, 1)[1]['rates']], ['109.wav'], 'celui qui ne s’ouvre pas est dit, les autres passent')
        self.lots.fermer(lot)
        [neuf] = self.lots.lots()
        d = M.demande(neuf)
        self.assertEqual((d['sourates'], [x[0] for x in d['fichiers']], [x[3] for x in d['fichiers']]), ([108, 110, 112, 113], ['108.wav', '110 An-Nasr.wav', '112.wav', '113.wav'], [108, 110, 112, 113]))
        tour = iter([dits['108.wav'], dits['110 An-Nasr.wav'], dits['112.wav'], dits['113.wav']])

        class Suite:
            ecouter = staticmethod(lambda w: next(tour))
        with contextlib.redirect_stdout(io.StringIO()):
            M.couper(self.lots, neuf['id'], Suite())
        etat, r = self.lire(neuf, 1)
        self.assertEqual((etat, r['sourates'], r['autres'], r['refus'], r['manque'], len(r['versets'])), ('prete', [108, 110, 112], {'113': 114}, [], [], 10))
        for nom, de, a, s in d['fichiers'][:3]:
            siens = [v for k, v in r['versets'].items() if k.startswith(f'{s}:')]
            self.assertTrue(all(de <= x < y <= a + 10 for x, y in siens), f'sourate {s} : {siens} dans {de}–{a}')
        self.assertEqual([c['doute'] for c in r['coupes']], ['temoin'], 'une seule coupe à entendre pour tout le lot')
        self.publier(neuf, r)
        self.passer()
        self.assertEqual((self.lire(neuf, 2)[0], len(self.fichiers()), self.en_ligne()['voix'][0]['mots']), ('publiee', 10, 1))
        for s in (108, 110, 112):
            self.assertTrue(all(git(self.la / M.PREMIER, 'show', f'main:essai/mots/{s}.txt').split(' ')), f'les mots de la sourate {s} ont leur place')
        self.lots.fermer(neuf)
        # Un dossier vide ou fermé, et celui qui n'a que des versets : dit clairement.
        for nom, dit in (('Vide', r'aucun son, ou il n’est pas partagé'), ('Absent', r'ne s’ouvre pas de l’extérieur'), ('Seuls', r'un fichier par verset : fais-en un ZIP')):
            lot = self.lots.ouvrir('essai', nom, self.corps(1, 'couper', son={'lien': partage(nom)}))
            self.passer()
            etat, r = self.lire(lot, 1)
            self.assertEqual(etat, 'refusee')
            self.assertRegex(r['raison'], dit)
            self.lots.fermer(lot)
        self.assertEqual([M.dossier(x) is not None for x in (partage('Hadi'), 'https://drive.google.com/drive/folders/' + id_('x'), 'https://drive.google.com/file/d/' + id_('x') + '/view', 'https://exemple.org/folders/' + id_('x'))], [True, True, False, False])

    def test_ce_que_contient_un_zip(self):
        v, autres = M.trier(['a/112001.mp3', 'a/112_002.MP3', 'a/112000.mp3', 'a/112.mp3', 'b/036 Yâ-Sîn.m4a', 'Coran/113-001.ogg', 'hady112004.mp3', '__MACOSX/112003.mp3', 'a/.112003.mp3', 'x.txt', 'a/999001.mp3'])
        self.assertEqual(v, {112: {1: 'a/112001.mp3', 2: 'a/112_002.MP3', 4: 'hady112004.mp3'}, 113: {1: 'Coran/113-001.ogg'}})
        self.assertEqual(autres, ['a/112.mp3', 'a/999001.mp3', 'b/036 Yâ-Sîn.m4a'])
        self.assertEqual([M.annoncee(x) for x in ('a/036.mp3', '036 - Yâ-Sîn.m4a', '036_yasin.mp3', '12.mp3', '1.mp3', 'Yâ-Sîn.mp3', '036001.mp3', '115.mp3', '000.mp3')], [36, 36, 36, 0, 0, 0, 0, 0, 0])
        with self.assertRaisesRegex(AssertionError, 'deux fois'):
            M.trier(['a/112001.mp3', 'b/112001.mp3'])
        with zipfile.ZipFile(self.la / 'abime.zip', 'w') as z:
            z.writestr('112001.mp3', b'un son' * 50)
        b = (self.la / 'abime.zip').read_bytes()
        (self.la / 'abime.zip').write_bytes(b.replace(b'un sonun', b'un sonUN', 1))
        with self.assertRaisesRegex(AssertionError, '112001.mp3 » ne s’ouvre pas'):
            M.Zip(self.la / 'abime.zip').lire('112001.mp3')
        for lien, u in (('https://drive.google.com/file/d/1exempleExempleExempleExemple12345/view?usp=sharing', 'https://drive.usercontent.google.com/download?id=1exempleExempleExempleExemple12345&export=download&confirm=t'),
                        ('https://drive.google.com/open?id=1exempleExempleExempleExemple12345', 'https://drive.usercontent.google.com/download?id=1exempleExempleExempleExemple12345&export=download&confirm=t'),
                        ('https://www.dropbox.com/s/abc/recitant.zip?dl=0', 'https://www.dropbox.com/s/abc/recitant.zip?dl=1'), ('https://exemple.org/036.mp3', 'https://exemple.org/036.mp3')):
            self.assertEqual(M.directe(lien), u)

    def test_un_fichier_non_partage(self):
        """Google Drive répond par une page : soit elle a un bouton, et on le suit ; soit le fichier n'est pas partagé, et on le dit."""
        son, entendu, _ = self.son(sourate(112))
        page = b'<!DOCTYPE html><form id="download-form" action="https://drive.usercontent.google.com/download" method="get"><input type="hidden" name="id" value="ABC"><input type="hidden" name="uuid" value="1&amp;2"></form>'
        vieux, vues = M.urllib.request.urlopen, []
        self.addCleanup(setattr, M.urllib.request, 'urlopen', vieux)

        def ouvrir(q, **k):
            u = getattr(q, 'full_url', '')
            if 'google.com' not in u:
                return vieux(q, **k)
            vues.append(u)
            return contextlib.closing(io.BytesIO(page if 'uuid' not in u else son))
        M.urllib.request.urlopen = ouvrir
        lien = {'lien': 'https://drive.google.com/file/d/1exempleExempleExempleExemple12345/view?usp=drive_link'}
        lot = self.lots.ouvrir('essai', '112', self.corps(1, 'couper', son=lien))
        self.passer(entendu)
        self.assertEqual((self.lire(lot, 1)[0], vues[1]), ('prete', 'https://drive.usercontent.google.com/download?id=ABC&uuid=1%262'))
        page = b'<!DOCTYPE html><html><head><title>Connexion</title></head></html>'
        lot = self.lots.ouvrir('essai', '112', self.corps(1, 'couper', son=lien))
        self.passer(entendu)
        self.assertRegex(self.lire(lot, 1)[1]['raison'], 'mène à une page.*Tous les utilisateurs disposant du lien')

    def test_des_brouillons_qui_ne_viennent_pas_de_l_application(self):
        bon = {'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'publier', 'id': 'essai', 'recitant': HUSARY, 'son': {'octets': 9, 'sha256': '0' * 64, 'parts': []}, 'versets': {'1:1': [0, 900]}}
        self.assertEqual(M.demande({'body': A.ecrire_corps(bon)})['recitant']['nom'], 'Récitant d’essai')
        for x in ({'sorte': 'qasida'}, {'v': 2}, {'n': 0}, {'n': True}, {'geste': 'effacer'}, {'id': '../x'}, {'id': 'A'}, {'recitant': None}, {'recitant': {**HUSARY, 'nom': ' '}}, {'recitant': {**HUSARY, 'lecture': 'q'}},
                  {'recitant': {**HUSARY, 'maniere': 'chant'}}, {'son': None}, {'son': {'octets': 9, 'sha256': 'x'}}, {'son': {'lien': 'https://a.b/c.mp3'}}, {'versets': {}}, {'versets': {'1:8': [0, 900]}}, {'versets': {'115:1': [0, 900]}},
                  {'versets': {'1:1': [0]}}, {'versets': {'1:1': [0, 1.5]}}, {'versets': {'../1': [0, 900]}}, {'sourates': [115]}, {'sourates': 3}, {'bornes': []}, {'bornes': {'1:1': [0]}}, {'bornes': {'x': [0, 1]}}):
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
