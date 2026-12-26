"""La préparation des voix, de bout en bout, sur des sons de synthèse : ce que l'outil rend, ce qu'il refuse, et ce qu'il laisse intact.

    python3 preparer_test.py            (il faut ffmpeg, Node et numpy ; une demi-minute)"""
import contextlib
import html
import io
import json
import re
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
import reperes                    # noqa: E402

VERS = ['Le jardin se réveille * sous un voile de brume | | Texte d’essai', 'Le vent traverse * les branches du pommier | | Texte d’essai',
        'La pluie dessine * des cercles dans la mare | | Texte d’essai', 'Le soir descend * sur le toit de la grange | | Texte d’essai']


def image(d):
    """Tout ce que contient un dossier : pour voir qu'un refus n'a rien changé."""
    return {str(x.relative_to(d)): x.read_bytes() for x in sorted(d.rglob('*')) if x.is_file()}


class Preparer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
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
        avant = image(self.d)
        if oeuvre:
            avant = image(self.d)
        self.publier(oeuvre, refus=phrase, **k)
        apres = image(self.d)
        apres.pop('recu/verifiee.json', None), avant.pop('recu/verifiee.json', None)
        self.assertEqual(avant, apres, 'un refus ne change rien')

    def catalogue(self):
        c = json.loads((self.depot / 'catalogue.json').read_text(encoding='utf-8'))
        self.assertFalse((ICI / 'catalogue.json').exists(), 'publier ne range plus rien dans l’application : elle demande la liste au site')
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
        for etoile in '٭∗★۞':                 # l'étoile d'un clavier arabe, ou d'une page copiée
            t.write_text('\n'.join(VERS).replace('*', etoile), encoding='utf-8')
            self.assertEqual(preparer.decouper(t), attendu, etoile)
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

    def test_le_debut_lu_sur_un_lecteur(self):
        """Un lecteur affiche la seconde entière : « 0:08 » veut dire entre 8 et 9."""
        for intro in (3.8, 8.7):
            y, vrais = essai.chant(vers=len(VERS), style='rajass', graine=8, tonique=190, pas=.105, bruit=.0005, echo=.1, intro=intro)
            r, _, _ = reperes.proposer(y, len(VERS), [[vrais[0][0] // 1000 * 1000, 0, 1]])
            for a, b in zip([m[0] for m in vrais if m[2] == 1], [m[0] for m in r if m[2] == 1], strict=True):
                self.assertLess(abs(a - b), 150, intro)

    def test_un_enregistrement_qui_s_arrete_avant_la_fin(self):
        y, vrais = essai.chant(vers=3, style='rajass', graine=8, tonique=190, pas=.105, bruit=.0005, echo=.1)
        (self.recu / 'rajass.wav').write_bytes(exemple.wav(y))
        p = self.ecrire(self.recu)
        p['voix'] = [dict(p['voix'][1], partielle=True)]
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        # Sans dire où il s'arrête, l'outil étale les quatre vers du texte sur les trois qui sont dits.
        self.lancer('proposer', self.recu / 'fiche.json')
        with zipfile.ZipFile(self.recu / 'essai-pre-a-verifier.zip') as z:
            self.assertEqual(sorted({r[1] for r in json.loads(z.read('oeuvre.json'))['pistes'][0]['reperes']}), [0, 1, 2, 3])
        self.lancer('proposer', self.recu / 'fiche.json', '--jusqua', '3')
        with zipfile.ZipFile(self.recu / 'essai-pre-a-verifier.zip') as z:
            f = json.loads(z.read('oeuvre.json'))
        self.assertEqual(sorted({r[1] for r in f['pistes'][0]['reperes']}), [0, 1, 2])
        for a, b in zip([r[0] for r in vrais if r[2] == 1], [r[0] for r in f['pistes'][0]['reperes'] if r[2] == 1], strict=True):
            self.assertLess(abs(a - b), 150)
        f['pistes'][0]['nom'] = f['pistes'][0]['nom'].replace('à vérifier', 'vérifiée')
        (self.recu / 'verifiee.json').write_text(json.dumps(f, ensure_ascii=False), encoding='utf-8')
        self.assertIn('3 vers sur 4', self.publier(self.recu / 'verifiee.json'))

    def test_trois_debuts_ne_suffisent_pas_devant_un_refrain(self):
        """Un refrain tous les trois vers : les trois premiers débuts posés au doigt ne disent pas qu'il existe. L'outil l'annonce, et demande de le marquer."""
        vers = [f'Première moitié du vers {i} * seconde moitié du vers {i} | | Texte d’essai' for i in range(1, 11)]
        (self.recu / 'vers.txt').write_text('\n'.join(vers), encoding='utf-8')
        y, vrais = essai.chant(vers=10, style='kurel', refrain=3, graine=3)
        (self.recu / 'kurel.wav').write_bytes(exemple.wav(y))
        p = self.ecrire(self.recu)
        p['voix'] = p['voix'][:1]
        f, _ = preparer.composer(self.recu, p)
        doigt = lambda garder: (self.recu / 'renvoyee.json').write_text(json.dumps({**f, 'pistes': [{**f['pistes'][0], 'reperes': [[r[0] + 120, r[1], r[2]] for r in vrais if garder(r)]}]}, ensure_ascii=False), encoding='utf-8')
        doigt(lambda r: r[1] in (0, 1, 2) and r[2] == 1)
        dit = self.lancer('proposer', self.recu / 'renvoyee.json')
        self.assertIn('RÉSULTAT INCERTAIN : tout peut être décalé. Marque aussi au doigt les reprises et le refrain, jusqu’au vers qui les suit, puis repars de l’œuvre renvoyée.', dit)
        # Le refrain marqué, et le vers qui le suit : tout se cale, sans annonce.
        doigt(lambda r: r[0] <= next(m[0] for m in vrais if m[1] == 3) and r[2] != 2)
        dit = self.lancer('proposer', self.recu / 'renvoyee.json')
        self.assertNotIn('RÉSULTAT INCERTAIN', dit)
        with zipfile.ZipFile(self.recu / 'essai-pre-a-verifier.zip') as z:
            g = json.loads(z.read('oeuvre.json'))
        for a, b in zip([r[0] for r in vrais if r[2] == 1], [r[0] for r in g['pistes'][0]['reperes'] if r[2] == 1], strict=True):
            self.assertLess(abs(a - b), 150)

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

    def test_une_seule_a_la_une_et_l_exemple_ne_la_prend_pas_a_une_vraie_qasida(self):
        self.ecrire(self.recu, une=True)
        self.publier()
        son, piste = self.sons['rajass'][0], next(x for x in self.proposee['pistes'] if x['nom'].startswith('Rajass'))
        unes = lambda: {q['id']: q.get('une', False) for q in json.loads((self.depot / 'catalogue.json').read_text(encoding='utf-8'))['qasaid']}

        def exemple_de(cle, titre):
            f = dict(self.proposee, id=cle, titre=titre, pistes=[dict(id='voix-x', nom='Voix d’essai X', duree=piste['duree'], type='audio/wav', octets=len(son),
                                                                     sha256=preparer.empreinte(son), reperes=piste['reperes'])])
            p = dict(id=cle, maitre='Jeu d’essai', une=True, voix=[dict(de='voix-x', id='voix-x', nom='Voix d’essai X', style='rajass', source='Son de synthèse.', accord='Fabriqué pour l’essai.')])
            preparer.ajouter(self.depot, f, {'voix-x': son}, p, 12, exemple=True, du='2026-01-01')
            return unes()
        self.assertEqual(exemple_de('exemple-un', 'Un exemple'), {'essai-pre': True, 'exemple-un': True}, 'la vraie qaṣîda garde sa marque')
        self.assertEqual(exemple_de('exemple-deux', 'Un autre exemple'), {'essai-pre': True, 'exemple-un': False, 'exemple-deux': True}, 'une seule à la une parmi les exemples')
        # Et la vraie, publiée à nouveau à la une, ne la retire pas à l'exemple.
        self.publier()
        self.assertEqual(unes(), {'essai-pre': True, 'exemple-un': False, 'exemple-deux': True})
        self.catalogue()

    def test_la_page_publique_du_depot(self):
        # Le jeu d'essai est déjà publié : la vraie qaṣîda passe devant, lui reste pour vérifier un appareil.
        shutil.copytree(ICI / 'exemple', self.depot, dirs_exist_ok=True)
        self.assertIn('Dépôt contrôlé : 3 qaṣîda(s), 8 voix', self.publier())
        c, f = self.catalogue()
        page = (self.depot / 'index.html').read_text(encoding='utf-8')
        ou = [page.index(x) for x in ('<h2>Le pré</h2>', '<h3>Pour vérifier un appareil</h3>', '<h2>Le jardin au matin</h2>', '<h2>La barque du pêcheur</h2>')]
        self.assertEqual(ou, sorted(ou), 'les vraies d’abord, les essais ensuite, sous leur titre')
        self.assertEqual(page.count('Exemple : texte d’essai et sons de synthèse'), 2)
        for v in f['essai-pre']['voix']:
            for dit in (v['nom'], v['source'], v['accord']):
                self.assertIn(html.escape(dit), page)
        self.assertIn('<span>39\u00a0s · 73\u00a0ko</span>', page, 'durée et poids dits comme dans l’application')
        self.assertNotIn('0,0\u00a0Mo', page)
        self.assertNotIn('<script', page)
        # Sans vraie qaṣîda, pas de titre à part.
        self.lancer('retirer', 'essai-pre', self.depot)
        self.assertNotIn('<h3>', (self.depot / 'index.html').read_text(encoding='utf-8'))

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

    def test_les_limites_d_une_qasida(self):
        """Six voix, deux voix sous le même identifiant, un fichier trop lourd : refusés à « proposer » comme à « publier », sans rien laisser."""
        p = self.ecrire(self.recu)
        fiche = lambda voix: (self.recu / 'fiche.json').write_text(json.dumps({**p, 'voix': voix}, ensure_ascii=False), encoding='utf-8')
        fiche(p['voix'] + [dict(p['voix'][1], id=f'rajass-{i}', nom=f'Rajass {i}') for i in range(3, 7)])
        self.lancer('proposer', self.recu / 'fiche.json', refus='une qaṣîda a de une à cinq voix : la fiche en a 6')
        self.refuser('une qaṣîda a de une à cinq voix : la fiche en a 6', self.verifier())
        fiche([dict(v, id='voix-essai') for v in p['voix']])
        self.lancer('proposer', self.recu / 'fiche.json', refus='deux voix portent le même identifiant : voix-essai, voix-essai')
        self.refuser('deux voix portent le même identifiant : voix-essai, voix-essai', self.verifier())
        lourd = preparer.FICHIER
        try:
            preparer.FICHIER = 60e3
            with self.assertRaisesRegex(SystemExit, 'Kurel d’essai : 0 Mo : trop lourd pour un seul fichier'):
                with preparer.atelier(self.depot) as d:
                    f, sons = preparer.ouvrir(self.verifier())
                    preparer.ajouter(d, f, sons, self.ecrire(self.recu))
        finally:
            preparer.FICHIER = lourd
        self.assertEqual([x.name for x in self.depot.iterdir()], ['.git'])

    def test_une_voix_qui_ne_dit_pas_tout(self):
        p = self.ecrire(self.recu)
        p['voix'][1]['partielle'] = True
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        self.assertIn('3 vers sur 4', self.publier(self.verifier(changer=lambda f: f['pistes'][1].update(reperes=[r for r in f['pistes'][1]['reperes'] if r[1] != 3]))))

    def test_un_vers_retire_puis_remis_garde_son_debut(self):
        """Une œuvre enregistrée avant que l'application ne remette la marque : la première fois qu'un vers est dit est son énoncé."""
        def remis(f):
            for r in f['pistes'][1]['reperes']:
                if r[1] == 2 and r[2] == 1:
                    r[2] = 0
        self.assertIn('Rajass d’essai : 17 s, 0.15 Mo, 4 vers sur 4', self.publier(self.verifier(changer=remis)))
        v = self.catalogue()[1]['essai-pre']['voix'][1]
        self.assertEqual([m[-2:] for m in v['morceaux']], [[0, 1], [1, 1], [2, 1], [3, 1]], 'quatre morceaux, chacun l’énoncé de son vers')

    def test_l_oeuvre_d_une_qasida_et_la_fiche_d_une_autre(self):
        """Leurs voix portent souvent les mêmes identifiants : rien ne doit passer sous le titre, la source et l'accord d'une autre."""
        self.ecrire(self.recu, id='essai-autre', titre='Un autre')
        self.refuser('la fiche parle de « essai-autre » et l’œuvre renvoyée de « essai-pre » : ce ne sont pas les mêmes', self.verifier())
        # Une œuvre née dans l'application porte un identifiant tiré au sort : elle va avec la fiche que l'on donne.
        self.publier(self.verifier(changer=lambda f: f.update(id='0f8fad5b-d9cb-469f-a165-70867728950e')))
        self.assertEqual([q['id'] for q in self.catalogue()[0]['qasaid']], ['essai-autre'])
        # L'enregistrement remplacé dans la fiche après la vérification : ce n'est plus celui que l'oreille a jugé.
        self.ecrire(self.recu)
        y, _ = essai.chant(vers=len(VERS) + 1, style='kurel', graine=7, tonique=160, pas=.105, bruit=.0005, echo=.1)
        (self.recu / 'kurel.wav').write_bytes(exemple.wav(y))
        self.refuser('Kurel d’essai (kurel.wav) : cet enregistrement dure', self.verifier())

    def test_ajouter_une_voix_sans_tout_reverifier(self):
        """Le texte corrigé, l'œuvre refaite ne porte que la nouvelle voix : celles qui sont déjà publiées restent comme elles sont."""
        def seule(f):
            f['pistes'] = [p for p in f['pistes'] if p['nom'].startswith('Rajass')]
        # À la première publication, rien n'est encore publié : la voix manque.
        self.refuser('Kurel d’essai : aucune voix « kurel-essai » dans l’œuvre renvoyée', self.verifier(changer=seule))
        self.publier()
        f = self.catalogue()[1]['essai-pre']
        (self.recu / 'vers.txt').write_text('\n'.join(VERS).replace('pommier', 'poirier'), encoding='utf-8')
        p = self.ecrire(self.recu)
        p['voix'][0]['accord'] = 'Accord redit après coup.'
        (self.recu / 'fiche.json').write_text(json.dumps(p, ensure_ascii=False), encoding='utf-8')
        dit = self.publier(self.verifier(changer=seule))
        self.assertIn('Kurel d’essai : absente de l’œuvre renvoyée, gardée comme elle est déjà publiée', dit)
        self.assertIn('Dépôt contrôlé : 1 qaṣîda(s), 2 voix', dit)
        g = self.catalogue()[1]['essai-pre']
        self.assertEqual(g['vers'][1][1], 'les branches du poirier')
        self.assertEqual(g['voix'], [{**f['voix'][0], 'accord': 'Accord redit après coup.'}, f['voix'][1]], 'le son et ses repères restent, ce que dit la fiche suit')
        # Retirée, elle n'est plus publiée : elle ne revient que vérifiée.
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'kurel-essai')
        self.refuser('Kurel d’essai : aucune voix « kurel-essai » dans l’œuvre renvoyée', self.verifier(changer=seule))

    def test_deux_enregistrements_du_meme_nom(self):
        """Deux voix s'appellent « Solo », une seule est vérifiée, et la fiche décrit l'autre : dans le doute, l'outil demande."""
        def homonymes(f):
            f['pistes'][0]['nom'], f['pistes'][1]['nom'] = 'Solo · vérifiée', 'Solo · à vérifier'
        p = self.ecrire(self.recu)
        fiche = lambda de: (self.recu / 'fiche.json').write_text(json.dumps({**p, 'voix': [dict(p['voix'][1], de=de)]}, ensure_ascii=False), encoding='utf-8')
        fiche('Solo')
        self.refuser('Rajass d’essai : plusieurs voix répondent à « Solo » : kurel-essai-exact (Solo · vérifiée', self.verifier(changer=homonymes))
        fiche('rajass-essai-exact')
        self.refuser('Rajass d’essai : « Solo · à vérifier » n’a pas été vérifiée à l’oreille', self.verifier(changer=homonymes))

    def test_le_maitre_que_connait_l_application(self):
        maitre = json.loads((ICI.parent / 'patrimoine/maitres.json').read_text(encoding='utf-8'))['maitres'][0]
        self.ecrire(self.recu, maitre=maitre['id'] + '-x')
        self.refuser(f"« maitre » : l’application ne connaît pas « {maitre['id']}-x ». Elle connaît : ", self.verifier())
        # Écrit en toutes lettres, un maître connu reprend son identifiant : un seul médaillon dans l'onglet, et son filtre trouve la qaṣîda.
        self.ecrire(self.recu, maitre=maitre['nom'])
        self.publier()
        c, f = self.catalogue()
        self.assertEqual((c['qasaid'][0]['maitre'], f['essai-pre']['maitre']), (maitre['id'], maitre['id']))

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
        self.publier(self.verifier(changer=lambda f: f.update(id='essai-autre')))
        c, f = self.catalogue()
        self.assertEqual([(q['id'], q.get('une')) for q in c['qasaid']], [('essai-pre', None), ('essai-autre', True)])
        self.assertEqual(len(list((self.depot / 'voix').iterdir())), 4)
        self.assertIn('Ôte aussi cette voix de la fiche : la prochaine publication la remettrait en ligne.', self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'kurel-essai'))
        c, f = self.catalogue()
        self.assertEqual([v['id'] for v in f['essai-pre']['voix']], ['rajass-essai'])
        self.assertEqual(sorted(x.name.rsplit('-', 1)[0] for x in (self.depot / 'voix').iterdir()), ['essai-autre-kurel-essai', 'essai-autre-rajass-essai', 'essai-pre-rajass-essai'])
        avant = image(self.d)
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'rajass-essai', refus='c’est sa seule voix')
        self.lancer('retirer', 'inconnue', self.depot, refus='« inconnue » n’est pas dans ce dépôt : essai-pre, essai-autre')
        self.assertEqual(avant, image(self.d))
        self.assertNotIn('Ôte aussi', self.lancer('retirer', 'essai-pre', self.depot))
        self.lancer('retirer', 'essai-autre', self.depot)
        self.assertEqual(self.catalogue()[0]['qasaid'], [])
        self.assertEqual([*(self.depot / 'voix').iterdir(), *(self.depot / 'qasaid').iterdir()], [])

    def test_les_parties_d_un_recueil(self):
        recueil = dict(id='essai-suite', titre='Les saisons d’essai', genre='suite', total=5)
        lire = lambda: json.loads((self.depot / 'catalogue.json').read_text(encoding='utf-8'))
        place = lambda q: (q.get('recueil'), q.get('rang'), q.get('aussi'))
        autre = lambda: self.verifier(changer=lambda f: f.update(id='essai-autre'))
        # Sans recueil ni autre nom, la liste s'écrit comme avant : une application plus ancienne la lit encore.
        self.assertNotIn('recueils', self.publier())
        self.assertEqual(list(lire()), ['v', 'du', 'qasaid'])
        # La première partie publiée : la liste annonce le recueil, la ligne dit son rang, et l'outil prévient pour les applications plus anciennes.
        self.ecrire(self.recu, recueil=recueil, rang=2, aussi='  Le pré   d’essai ')
        self.assertIn('seules les applications qui connaissent les recueils la liront', self.publier())
        c, f = self.catalogue()
        self.assertEqual(list(c), ['v', 'du', 'recueils', 'qasaid'])
        self.assertEqual(c['recueils'], [dict(id='essai-suite', titre='Les saisons d’essai', total=5)], '« suite » est le genre par défaut : il ne s’écrit pas')
        self.assertEqual(place(c['qasaid'][0]), ('essai-suite', 2, 'Le pré d’essai'))
        self.assertFalse({'recueil', 'rang', 'aussi'} & set(f['essai-pre']), 'la fiche d’une qaṣîda ne dit rien de son recueil')
        # Une seconde partie, au rang 1. La description du recueil suit la dernière fiche, et l'outil le dit.
        self.ecrire(self.recu, id='essai-autre', titre='Un autre', recueil=dict(recueil, total=6, genre='poemes'), rang=1)
        sortie = self.publier(autre())
        self.assertIn('Recueil « essai-suite » : sa description suit cette fiche', sortie)
        self.assertNotIn('seules les applications', sortie)
        c = lire()
        self.assertEqual(c['recueils'], [dict(id='essai-suite', titre='Les saisons d’essai', genre='poemes', total=6)])
        self.assertEqual([(q['id'], *place(q)) for q in c['qasaid']], [('essai-pre', 'essai-suite', 2, 'Le pré d’essai'), ('essai-autre', 'essai-suite', 1, None)])
        # Ce que l'application refuserait, l'outil le refuse d'abord, sans rien changer : deux qaṣâ'id au même rang, un total trop petit pour les rangs déjà pris.
        # La raison est dite, avec la qaṣîda qui gêne.
        self.ecrire(self.recu, id='essai-autre', titre='Un autre', recueil=recueil, rang=2)
        self.refuser('« rang » : 2 est déjà celui de « ', autre())
        self.ecrire(self.recu, id='essai-autre', titre='Un autre', recueil=dict(recueil, total=1), rang=1)
        self.refuser('« total » dans « recueil » : 1, alors que « ', autre())
        self.ecrire(self.recu, id='essai-autre', titre='Un autre', recueil=recueil, rang=1, maitre='Un autre maître')
        self.refuser('un recueil est d’un seul maître : « ', autre())
        # Et une fiche mal remplie est dite avec ses mots.
        for plus, phrase in ((dict(rang=2), '« rang » sans « recueil »'), (dict(recueil='essai-suite', rang=1), '« recueil » : {"id": "…", "titre": "…"}'),
                             (dict(recueil=dict(id='essai', titre='Un recueil'), rang=1), 'l’identifiant du recueil « essai » ne convient pas'),
                             (dict(recueil=dict(id='essai-suite'), rang=1), '« titre » manque dans « recueil »'), (dict(recueil=recueil), '« rang » : la place de cette qaṣîda dans son recueil'),
                             (dict(recueil=recueil, rang=0), '« rang » : la place'), (dict(recueil=dict(recueil, total=1), rang=2), '« total » dans « recueil »'),
                             (dict(recueil=dict(recueil, genre='livre'), rang=1), '« genre » dans « recueil »'), (dict(recueil=dict(recueil, auteur='x'), rang=1), 'dans « recueil », « auteur » n’est pas connu'),
                             (dict(aussi='x' * 121), '« aussi » dans la fiche fait 121 signes')):
            self.ecrire(self.recu, **plus)
            self.refuser(phrase)
        # Le nom d'un fichier de voix réunit les deux identifiants : ensemble, ils ne dépassent pas ce que l'application demande.
        fiche = self.ecrire(self.recu)
        fiche['id'], fiche['voix'][0]['id'] = 'e' * 60, 'k' * 60
        (self.recu / 'fiche.json').write_text(json.dumps(fiche, ensure_ascii=False), encoding='utf-8')
        self.refuser('font ensemble un nom de fichier trop long', self.verifier(changer=lambda f: f.update(id='e' * 60)))
        # Retirer une voix garde la place de la qaṣîda ; le recueil part avec sa dernière partie.
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'kurel-essai')
        self.assertEqual(place(lire()['qasaid'][0]), ('essai-suite', 2, 'Le pré d’essai'))
        self.lancer('retirer', 'essai-pre', self.depot)
        self.assertEqual([r['id'] for r in lire()['recueils']], ['essai-suite'])
        self.lancer('retirer', 'essai-autre', self.depot)
        self.assertEqual(list(lire()), ['v', 'du', 'qasaid'])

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
        # Le second dépôt n'est pas à côté : le son y resterait en ligne, alors rien n'est retiré.
        ailleurs = self.d / 'range-ailleurs'
        second.rename(ailleurs)
        avant = image(self.d)
        for options in (['--voix', 'rajass-essai'], []):
            self.lancer('retirer', 'essai-pre', self.depot, *options, refus='le son de « Rajass d’essai » est dans turath-qasaid-audio-2, qui n’est pas à côté de turath-qasaid-audio : il resterait en ligne')
        self.assertEqual(avant, image(self.d))
        ailleurs.rename(second)
        # Les dépôts qui ont changé sont nommés : oublier le second laisserait le son en ligne.
        self.assertIn('À envoyer : turath-qasaid-audio, turath-qasaid-audio-2\n', self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'rajass-essai'))
        self.assertEqual(list((second / 'voix').iterdir()), [])

    def test_plus_de_cent_changements_le_meme_jour(self):
        self.publier()
        c = self.depot / 'catalogue.json'
        c.write_text(re.sub('"du":"[^"]*"', '"du":"2999-12-31.98"', c.read_text(encoding='utf-8')), encoding='utf-8')
        du = lambda: json.loads(c.read_text(encoding='utf-8'))['du']
        self.lancer('retirer', 'essai-pre', self.depot, '--voix', 'kurel-essai')
        self.assertEqual(du(), '2999-12-31.99')
        self.lancer('retirer', 'essai-pre', self.depot)     # un retrait n'attend pas le lendemain : la date y passe, et l'ordre reste juste
        self.assertEqual(du(), '3000-01-01')

    def test_une_liste_trop_longue_pour_les_anciennes_applications(self):
        limite, dit = preparer.ANCIENNE_LIMITE, io.StringIO()
        try:
            preparer.ANCIENNE_LIMITE = 0       # la première qaṣîda passe déjà le seuil ; la même, republiée, ne le passe plus
            for attendu in (1, 1):
                with contextlib.redirect_stdout(dit), preparer.atelier(self.depot) as d:
                    f, sons = preparer.ouvrir(self.verifier())
                    preparer.ajouter(d, f, sons, self.ecrire(self.recu))
                self.assertEqual(dit.getvalue().count('Cette liste passe 0 qaṣâ’id : seules les applications qui connaissent les recueils la liront'), attendu)
        finally:
            preparer.ANCIENNE_LIMITE = limite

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
