"""La préparation des voix, de bout en bout, sur des sons de synthèse : ce que l'outil rend, ce qu'il refuse, et ce qu'il laisse intact.

    python3 preparer_test.py            (il faut ffmpeg, Node et numpy ; une demi-minute)"""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import essai                      # noqa: E402
import exemple                    # noqa: E402
import preparer                   # noqa: E402

VERS = ['Le jardin se réveille * sous un voile de brume | | Texte d’essai', 'Le vent traverse * les branches du pommier | | Texte d’essai',
        'La pluie dessine * des cercles dans la mare | | Texte d’essai', 'Le soir descend * sur le toit de la grange | | Texte d’essai']
COPIE = ICI / 'catalogue.json'


def image(d):
    """Tout ce que contient un dossier : pour voir qu'un refus n'a rien changé."""
    return {str(x.relative_to(d)): x.read_bytes() for x in sorted(d.rglob('*')) if x.is_file()}


class Preparer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.copie = COPIE.read_bytes()
        cls.tout = tempfile.TemporaryDirectory()
        cls.base = Path(cls.tout.name)
        cls.sons = {}
        for nom, r in {'kurel': dict(style='kurel', graine=7, tonique=160), 'rajass': dict(style='rajass', graine=8, tonique=190)}.items():
            y, reperes = essai.chant(vers=len(VERS), pas=.105, bruit=.0005, echo=.1, **r)
            cls.sons[nom] = exemple.wav(y), reperes
        # Une première qaṣîda, préparée une fois pour toutes : chaque essai part d'une copie.
        d = cls.base / 'modele'
        cls.poser(d)
        cls.lancer('proposer', d / 'fiche.json')
        with zipfile.ZipFile(d / 'essai-pre-a-verifier.zip') as z:
            cls.proposee = json.loads(z.read('oeuvre.json'))

    @classmethod
    def tearDownClass(cls):
        COPIE.write_bytes(cls.copie)
        cls.tout.cleanup()

    @classmethod
    def poser(cls, d, **plus):
        """Ce que l'on reçoit : une fiche, un texte, deux enregistrements."""
        d.mkdir(parents=True)
        (d / 'vers.txt').write_text('\n'.join(VERS), encoding='utf-8')
        for nom, (son, _) in cls.sons.items():
            (d / f'{nom}.wav').write_bytes(son)
        cls.ecrire(d, **plus)

    @staticmethod
    def ecrire(d, voix=(), **plus):
        v = [dict(fichier=f'{s}.wav', id=f'{s}-essai', nom=f'{s.title()} d’essai', style=s, source='Son de synthèse.', accord='Fabriqué pour l’essai.', **dict(voix).get(s, {})) for s in ('kurel', 'rajass')]
        p = dict(id='essai-pre', maitre='Jeu d’essai', titre='Le pré', texte='vers.txt', source=dict(texte='Écrit pour l’essai.', traduction='Écrite pour l’essai.'), voix=v)
        (d / 'fiche.json').write_text(json.dumps({k: x for k, x in {**p, **plus}.items() if x is not None}, ensure_ascii=False), encoding='utf-8')
        return p

    @staticmethod
    def lancer(*a, refus=None):
        r = subprocess.run([sys.executable, '-B', str(ICI / 'preparer.py'), *map(str, a)], capture_output=True, text=True, encoding='utf-8')
        if refus is None:
            assert r.returncode == 0, r.stdout + r.stderr
            return r.stdout
        assert r.returncode and 'Traceback' not in r.stderr, r.stdout + r.stderr
        assert refus in r.stderr, (refus, r.stderr)

    def setUp(self):
        self.d = self.base / self.id().rsplit('.', 1)[1]
        self.d.mkdir()
        self.recu = self.d / 'recu'
        shutil.copytree(self.base / 'modele', self.recu)
        self.depot = self.d / 'turath-qasaid-audio'
        (self.depot / '.git').mkdir(parents=True)
        (self.depot / '.git/HEAD').write_text('ref: refs/heads/main\n')

    def verifier(self, nom='verifiee.json', changer=None, faites=('Kurel', 'Rajass')):
        """Ce que fait l'application : chaque début jugé à l'oreille, l'œuvre revient sans ses sons."""
        f = json.loads(json.dumps(self.proposee))
        for p in f['pistes']:
            if p['nom'].split()[0] in faites:
                p['nom'] = p['nom'].replace('à vérifier', 'vérifiée')
        if changer:
            changer(f)
        (self.recu / nom).write_text(json.dumps(f, ensure_ascii=False), encoding='utf-8')
        return self.recu / nom

    def publier(self, oeuvre=None, refus=None, depot=None):
        return self.lancer('publier', oeuvre or self.verifier(), self.recu / 'fiche.json', depot or self.depot, refus=refus)

    def refuser(self, phrase, oeuvre=None, **k):
        avant, copie = image(self.d), COPIE.read_bytes()
        if oeuvre:
            avant = image(self.d)
        self.publier(oeuvre, refus=phrase, **k)
        apres = image(self.d)
        apres.pop('recu/verifiee.json', None), avant.pop('recu/verifiee.json', None)
        self.assertEqual(avant, apres, 'un refus ne change rien')
        self.assertEqual(copie, COPIE.read_bytes())

    def catalogue(self):
        c = json.loads((self.depot / 'catalogue.json').read_text(encoding='utf-8'))
        self.assertEqual((self.depot / 'catalogue.json').read_bytes(), COPIE.read_bytes(), 'la copie rangée dans l’application suit')
        return c, {q['id']: json.loads((self.depot / q['fiche']['fichier']).read_text(encoding='utf-8')) for q in c['qasaid']}

    # ---- Proposer ----

    def test_les_reperes_proposes_sont_justes_et_l_application_prend_le_fichier(self):
        for p in self.proposee['pistes']:
            vrais = [r[0] for r in self.sons[p['nom'].split()[0].lower()][1] if r[2] == 1]
            for a, b in zip(vrais, [r[0] for r in p['reperes'] if r[2] == 1], strict=True):
                self.assertLess(abs(a - b), 150, p['nom'])
        self.assertEqual([(p['id'], p['nom']) for p in self.proposee['pistes']], [('kurel-essai-exact', 'Kurel d’essai · à vérifier'), ('rajass-essai-exact', 'Rajass d’essai · à vérifier')])

    def test_les_sons_d_un_telephone(self):
        for suffixe, options in (('m4a', ['-c:a', 'aac']), ('3gp', ['-c:a', 'aac']), ('ogg', ['-c:a', 'libopus']), ('mp3', ['-c:a', 'libmp3lame', '-q:a', '5'])):
            f = self.recu / f'son.{suffixe}'
            subprocess.run(['ffmpeg', '-v', 'error', '-i', self.recu / 'rajass.wav', *options, f], check=True)      # la table d'un M4A arrive à la fin
            opus, paquets = preparer.une_fois(f.read_bytes())
            self.assertLess(abs(len(paquets) * 20 - len(preparer.decoder(self.sons['rajass'][0])) // 16), 200, suffixe)

    def test_une_erreur_nomme_la_voix(self):
        (self.recu / 'kurel.wav').write_bytes(exemple.wav(essai.np.zeros(16000 * 4)))
        self.lancer('proposer', self.recu / 'fiche.json', refus='Kurel d’essai : aucune voix entendue')
        (self.recu / 'kurel.wav').write_text('ceci n’est pas un son')
        self.lancer('proposer', self.recu / 'fiche.json', refus='Kurel d’essai (kurel.wav) : ce fichier n’est pas un son lisible')
        (self.recu / 'kurel.wav').unlink()
        self.lancer('proposer', self.recu / 'fiche.json', refus='« kurel.wav » est introuvable')

    def test_une_fiche_mal_remplie(self):
        for plus, phrase in ((dict(source=None), 'la source du texte manque'), (dict(titre=None), 'il manque dans la fiche : titre'), (dict(id='Mawâhib'), 'l’identifiant « Mawâhib » ne convient pas'),
                             (dict(voix={'rajass': dict(debut='0:08')}), '« debut » est un nombre de secondes')):
            self.ecrire(self.recu, **plus)
            self.lancer('proposer', self.recu / 'fiche.json', refus=phrase)
        (self.recu / 'fiche.json').write_text('{"id": "essai-pre",\n "titre" "Le pré"}', encoding='utf-8')
        self.lancer('proposer', self.recu / 'fiche.json', refus='guillemet, virgule ou accolade à revoir, ligne 2')

    def test_les_textes_de_toutes_provenances(self):
        attendu = preparer.decouper(self.recu / 'vers.txt')
        self.assertEqual(attendu[0], ['Le jardin se réveille', 'sous un voile de brume', '', 'Texte d’essai', ''])
        t = self.recu / 'autre.txt'
        for octets in ('\r\n'.join(VERS).encode('utf-8-sig'), '\r\n'.join(VERS).encode('utf-16')):
            t.write_bytes(octets)
            self.assertEqual(preparer.decouper(t), attendu)
        t.write_bytes('\n'.join(VERS).encode('latin-1', 'replace'))
        with self.assertRaisesRegex(SystemExit, 'n’est pas un texte en UTF-8'):
            preparer.decouper(t)
        t.write_text(VERS[0] + '\na | b | c | d | e | f', encoding='utf-8')
        with self.assertRaisesRegex(AssertionError, 'plus de cinq colonnes au vers 2'):
            preparer.decouper(t)

    def test_caler_au_doigt_puis_reproposer(self):
        self.lancer('proposer', self.recu / 'fiche.json', '--a-caler')
        with zipfile.ZipFile(self.recu / 'essai-pre-a-caler.zip') as z:
            f = json.loads(z.read('oeuvre.json'))
        self.assertEqual([(p['nom'], p['reperes']) for p in f['pistes']], [('Kurel d’essai · à caler', []), ('Rajass d’essai · à caler', [])])
        (self.recu / 'essai-pre-a-verifier.zip').unlink()
        # L'œuvre revient sans ses sons, trois vers calés au doigt, toujours un peu en retard.
        for p in f['pistes']:
            p['reperes'] = [[r[0] + 120, r[1], r[2]] for r in self.sons[p['nom'].split()[0].lower()][1] if r[1] < 3 and r[2] == 1]
        (self.recu / 'renvoyee.json').write_text(json.dumps(f, ensure_ascii=False), encoding='utf-8')
        dit = self.lancer('proposer', self.recu / 'renvoyee.json')
        self.assertIn('retard du doigt retiré', dit)
        with zipfile.ZipFile(self.recu / 'essai-pre-a-verifier.zip') as z:
            g = json.loads(z.read('oeuvre.json'))
        for p, q in zip(g['pistes'], self.proposee['pistes'], strict=True):
            self.assertEqual((p['id'], p['nom'], p['sha256']), (q['id'], q['nom'], q['sha256']), 'le même son, jamais encodé deux fois')
            self.assertLess(max(abs(a[0] - b[0]) for a, b in zip(p['reperes'], q['reperes'], strict=True)), 60)

    def test_ce_qui_est_deja_verifie_ne_se_repropose_pas(self):
        (self.recu / 'essai-pre-a-verifier.zip').rename(self.recu / 'sons.zip')
        self.lancer('proposer', self.verifier(faites=['Kurel']))
        with zipfile.ZipFile(self.recu / 'essai-pre-a-verifier.zip') as z:
            self.assertEqual([p['id'] for p in json.loads(z.read('oeuvre.json'))['pistes']], ['rajass-essai-exact'])
        self.lancer('proposer', self.verifier(), refus='toutes les voix sont déjà vérifiées')
        self.lancer('proposer', self.verifier(), '--voix', 'kurel-essai')
        self.assertTrue((self.recu / 'essai-pre-kurel-essai-a-verifier.zip').exists())

    def test_comparer(self):
        z = self.recu / 'essai-pre-a-verifier.zip'
        dit = self.lancer('comparer', self.verifier(), z)
        self.assertEqual(dit.count('4 débuts, 100 % justes à 0,15 s, écart médian 0 ms'), 2, dit)

        def deplacer(f):
            f['pistes'][0]['reperes'][2][0] += 300
        self.assertIn('4 débuts, 75 % justes', self.lancer('comparer', self.verifier(changer=deplacer), z))

    # ---- Publier ----

    def test_publier_puis_corriger(self):
        def deplacer(f):
            f['pistes'][0]['reperes'][2][0] += 100
        dit = self.publier(self.verifier(changer=deplacer))
        self.assertIn('Dépôt contrôlé : 1 qaṣîda(s), 2 voix', dit)
        c, f = self.catalogue()
        self.assertEqual(f['essai-pre']['voix'][0]['reperes'][2][0], self.proposee['pistes'][0]['reperes'][2][0] + 100, 'ce que l’oreille a jugé, et rien d’autre')
        fichiers = {v['id']: v['fichier'] for v in f['essai-pre']['voix']}
        # Une lettre corrigée dans le texte et le titre : mêmes sons, nouvelle fiche, l'ancienne s'en va.
        (self.recu / 'vers.txt').write_text('\n'.join(VERS).replace('pommier', 'poirier'), encoding='utf-8')
        self.ecrire(self.recu, titre='Le  pré\r\nau matin')
        self.publier(self.verifier(changer=deplacer))
        c2, g = self.catalogue()
        self.assertEqual((g['essai-pre']['titre'], g['essai-pre']['vers'][1][1]), ('Le pré au matin', 'les branches du poirier'))
        self.assertEqual({v['id']: v['fichier'] for v in g['essai-pre']['voix']}, fichiers)
        self.assertEqual(len(list((self.depot / 'qasaid').iterdir())), 1)
        self.assertEqual(c2['du'], c['du'] + '.01', 'le même jour, la seconde est plus récente')
        self.publier(self.verifier(changer=deplacer))
        self.assertEqual(self.catalogue()[0], c2, 'republier sans rien changer ne change rien')

    def test_les_refus_ne_touchent_a_rien(self):
        self.publier()
        self.refuser('n’a pas été vérifiée à l’oreille', self.recu / 'essai-pre-a-verifier.zip')
        self.refuser('Rajass d’essai : « Rajass d’essai · à vérifier » n’a pas été vérifiée', self.verifier(faites=['Kurel']))

        def dorigine(f):                       # la même voix, dans le fichier reçu : un lecteur n'y saute pas toujours juste
            son = self.sons['kurel'][0]
            f['pistes'][0].update(id='kurel-essai', octets=len(son), sha256=preparer.empreinte(son))
        self.refuser('est l’enregistrement d’origine : passe-le par « proposer »', self.verifier(changer=dorigine))
        self.refuser('1 vers sans repère (3)', self.verifier(changer=lambda f: f['pistes'][1].update(reperes=[r for r in f['pistes'][1]['reperes'] if r[1] != 2])))
        for plus, phrase in ((dict(source=dict(texte='Écrit pour l’essai.')), 'ce texte porte une traduction'), (dict(titre='é' * 121), '« titre » dans l’œuvre fait 121 signes : l’application en accepte 120'),
                             (dict(source=dict(traduction='x')), '« texte » manque dans la source'), (dict(maitre=''), '« maitre » manque dans la fiche'),
                             (dict(voix={'kurel': dict(origine='x' * 81)}), '« origine » pour la voix « Kurel d’essai » fait 81 signes'), (dict(voix={'kurel': dict(accord=' ')}), '« accord » manque pour la voix'),
                             (dict(voix={'kurel': dict(de='rajass-essai')}), 'le même enregistrement est donné pour deux voix'), (dict(voix={'kurel': dict(depot='ailleurs')}), '« depot » pour la voix'),
                             (dict(voix={'kurel': dict(depot='turath-qasaid-audio-2')}), 'le dépôt turath-qasaid-audio-2 n’est pas à côté')):
            avec = plus.pop('voix', {})
            p = self.ecrire(self.recu, **plus)
            for v in p['voix']:
                v.update(avec.get(v['style'], {}))
            (self.recu / 'fiche.json').write_text(json.dumps({**p, **plus}, ensure_ascii=False), encoding='utf-8')
            self.refuser(phrase, self.verifier())
        self.ecrire(self.recu)
        (self.recu / 'vers.txt').write_text('\n'.join(VERS[:3]), encoding='utf-8')
        self.refuser('le texte de la fiche a 3 vers et l’œuvre calée 4', self.verifier())
        (self.recu / 'vers.txt').write_text('\n'.join(VERS), encoding='utf-8')
        self.refuser('n’est pas un dépôt', self.verifier(), depot=self.d / 'turath-qasaid-odio')
        (self.recu / 'essai-pre-a-verifier.zip').unlink()
        self.refuser('n’est pas là : pose à côté de l’œuvre vérifiée', self.verifier())
        (self.recu / 'essai-pre-a-verifier.zip').write_bytes(b'PK\x03\x04 coupe')
        self.refuser('n’est pas là', self.verifier())

    def test_une_voix_qui_ne_dit_pas_tout(self):
        p = self.ecrire(self.recu)
        p['voix'][1]['partielle'] = True
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        self.assertIn('3 vers sur 4', self.publier(self.verifier(changer=lambda f: f['pistes'][1].update(reperes=[r for r in f['pistes'][1]['reperes'] if r[1] != 3]))))

    def test_plusieurs_versions_d_une_voix(self):
        def deux(f):
            f['pistes'].insert(0, {**f['pistes'][0], 'id': 'kurel-essai-exact-2', 'nom': 'Kurel d’essai · vérifiée (reçue)', 'reperes': [[r[0] + 40, *r[1:]] for r in f['pistes'][0]['reperes']]})
        self.refuser('plusieurs voix répondent à « kurel-essai »', self.verifier(changer=deux))
        p = self.ecrire(self.recu)
        p['voix'][0]['de'] = 'kurel-essai-exact-2'
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        self.publier(self.verifier(changer=deux))
        self.assertEqual(self.catalogue()[1]['essai-pre']['voix'][0]['reperes'][0][0], self.proposee['pistes'][0]['reperes'][0][0] + 40)
        # Une seule des deux est vérifiée : c'est elle.
        self.ecrire(self.recu)
        self.publier(self.verifier(changer=lambda f: (deux(f), f['pistes'][1].update(nom='Kurel d’essai · à caler'))))
        self.assertEqual(self.catalogue()[1]['essai-pre']['voix'][0]['reperes'][0][0], self.proposee['pistes'][0]['reperes'][0][0] + 40)

    def test_retirer(self):
        self.publier()
        self.ecrire(self.recu, id='essai-autre', titre='Un autre', une=True)
        self.publier()
        c, f = self.catalogue()
        self.assertEqual([(q['id'], q.get('une')) for q in c['qasaid']], [('essai-pre', None), ('essai-autre', True)])
        self.assertEqual(len(list((self.depot / 'voix').iterdir())), 4)
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'kurel-essai')
        c, f = self.catalogue()
        self.assertEqual([v['id'] for v in f['essai-pre']['voix']], ['rajass-essai'])
        self.assertEqual(sorted(x.name.rsplit('-', 1)[0] for x in (self.depot / 'voix').iterdir()), ['essai-autre-kurel-essai', 'essai-autre-rajass-essai', 'essai-pre-rajass-essai'])
        avant = image(self.d)
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'rajass-essai', refus='c’est sa seule voix')
        self.lancer('retirer', 'inconnue', self.depot, refus='« inconnue » n’est pas dans ce dépôt : essai-pre, essai-autre')
        self.assertEqual(avant, image(self.d))
        self.lancer('retirer', 'essai-pre', self.depot)
        self.lancer('retirer', 'essai-autre', self.depot)
        self.assertEqual(self.catalogue()[0]['qasaid'], [])
        self.assertEqual([*(self.depot / 'voix').iterdir(), *(self.depot / 'qasaid').iterdir()], [])

    def test_un_second_depot(self):
        second = self.d / 'turath-qasaid-audio-2'
        (second / '.git').mkdir(parents=True)
        p = self.ecrire(self.recu)
        p['voix'][1]['depot'] = second.name
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        self.refuser('le catalogue est dans le premier dépôt', self.verifier(), depot=second)
        self.assertIn('2 voix', self.publier())
        self.assertEqual([[x.name.rsplit('-', 1)[0] for x in (d / 'voix').iterdir()] for d in (self.depot, second)], [['essai-pre-kurel-essai'], ['essai-pre-rajass-essai']])
        # Le contrôle va voir aussi dans le second.
        la = next((second / 'voix').iterdir())
        bon = la.read_bytes()
        la.write_bytes(bon[:-1] + b'\x00')
        r = subprocess.run(['node', str(ICI / 'controler.cjs'), str(self.depot)], capture_output=True, text=True)
        self.assertIn('voix abîmée', r.stderr)
        la.write_bytes(bon)
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'rajass-essai')
        self.assertEqual(list((second / 'voix').iterdir()), [])

    def test_un_depot_plein(self):
        plein = preparer.DEPOTS
        try:
            preparer.DEPOTS = 60e3
            with self.assertRaisesRegex(AssertionError, 'ouvre le dépôt suivant'):
                with preparer.atelier(self.depot) as d:
                    f, sons = preparer.ouvrir(self.verifier())
                    preparer.ajouter(d, f, sons, self.ecrire(self.recu))
        finally:
            preparer.DEPOTS = plein
        self.assertEqual([x.name for x in self.depot.iterdir()], ['.git'])


if __name__ == '__main__':
    unittest.main(verbosity=1)
