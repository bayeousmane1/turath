"""L'atelier en ligne, de bout en bout, devant un GitHub d'essai : ce qu'il cale, ce qu'il rend, ce qu'il publie, et ce qu'il ne dit pas dans son journal.

    python3 atelier_test.py            (il faut ffmpeg, Node et numpy ; une demi-minute)"""
import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import atelier                    # noqa: E402
import essai                      # noqa: E402
import exemple                    # noqa: E402
import preparer                   # noqa: E402
from faux_github import Faux      # noqa: E402

SECRET = 'Le jardin de Bineta'      # un titre d'essai qui ne doit jamais paraître dans le journal


class Atelier(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vers = essai.phrases(12, 3)
        x, cls.vrais = essai.recitation(cls.vers, graine=3, moitie=1.4, souffle=.4)
        cls.x, cls.son, cls.fin = x, exemple.wav(x), len(x) // 16

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.depot = Path(t.name) / preparer.PREMIER
        self.loin = Path(t.name) / 'loin.git'
        subprocess.run(['git', 'init', '-q', '--bare', '-b', 'main', self.loin], check=True)
        subprocess.run(['git', 'clone', '-q', self.loin, self.depot], check=True, capture_output=True)
        (self.depot / 'LISEZ.md').write_text('Dépôt d’essai\n', encoding='utf-8')
        qui = ['-c', 'user.name=Personne d’essai', '-c', 'user.email=essai@exemple.invalid']
        for a in (['add', '-A'], [*qui, 'commit', '-q', '-m', 'Départ'], ['push', '-q', 'origin', 'HEAD:main']):
            subprocess.run(['git', '-C', self.depot, *a], check=True)
        self.faux = Faux()
        s = self.faux.serveur()
        api, envois = s.__enter__()
        self.addCleanup(s.__exit__, None, None, None)
        self.lots = atelier.GitHub('clé', api=api, envois=envois)
        self.journal = io.StringIO()

    def passer(self, voix=None):
        """Un passage complet, comme le flux : lister, caler chaque voix, clore. voix : ce que font les machines (None : elles marchent)."""
        with contextlib.redirect_stdout(self.journal):
            l, attend = atelier.lister(self.lots)
            for v in l:
                if voix is None or voix(v):
                    atelier.caler(self.lots, v['lot'], v['rang'])
            if attend:
                atelier.clore(self.lots, self.depot, passees=l)
        return l

    def oeuvre(self, **plus):
        f = {'schema': 'turath-oeuvre-1', 'id': '0b7e8a52-1111-4222-8333-444455556666', 'titre': SECRET, 'arabe': '', 'maitre': 'Jeu d’essai', 'genre': 'poeme', 'statut': 'a-relire',
             'source': {'texte': 'Écrit pour l’essai.'}, 'vers': [[*v, essai.phonetique(v)] for v in self.vers], 'parties': [],
             'pistes': [{'id': 'voix-1', 'nom': 'Récitante d’essai', 'duree': self.fin, 'type': 'audio/wav', 'octets': len(self.son), 'sha256': atelier.empreinte(self.son), 'reperes': []}], **plus}
        fiche = {'maitre': 'Jeu d’essai', 'voix': [{'piste': 'voix-1', 'id': 'recitante', 'nom': 'Récitante d’essai', 'style': 'rajass', 'source': 'Son de synthèse.', 'accord': 'Fabriqué pour l’essai.'}]}
        calages = {'voix-1': {'debuts': [[ms // 1000 * 1000, v] for ms, v, m in self.vrais if m != 2], 'fin': self.fin}}
        return f, fiche, calages

    def envoyer(self, n, geste, voix, f, fiche, calages=None, sons=True, lot=None, id_='jardin-de-bineta'):
        """Ce que fait l'application : les morceaux, puis le corps du lot. sons : celui de l'essai, aucun, ou ceux qu'on lui donne."""
        if sons is True:
            sons = {'voix-1': {'octets': len(self.son), 'sha256': atelier.empreinte(self.son), 'parts': [self.lots.deposer(self.son[i:i + 300_000]) for i in range(0, len(self.son), 300_000)]}}
        b = atelier.court({'v': 1, 'oeuvre': f, 'fiche': fiche, 'calages': calages or {}}).encode()
        d = {'v': 1, 'n': n, 'geste': geste, 'id': id_, 'le': atelier.maintenant(), 'voix': voix, 'contenu': {'sha': self.lots.deposer(b), 'octets': len(b), 'sha256': atelier.empreinte(b)},
             'sons': sons or {}}
        return self.lots.ecrire(lot, atelier.ecrire_corps(d)) if lot else self.lots.ouvrir(id_, f['titre'], atelier.ecrire_corps(d))

    def lire(self, lot, n):
        """(état, contenu) de la réponse, par le chemin de l'application : l'étiquette, puis le morceau."""
        etat, mots = atelier.reponse(self.lots.lot(lot['id']), n)
        return etat, json.loads(self.lots.prendre(mots[0])) if etat and etat != 'cours' else None

    def test_tout_le_parcours(self):
        f, fiche, calages = self.oeuvre()
        lot = self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages)
        self.assertEqual(self.passer(), [{'lot': lot['id'], 'rang': 0}])
        etat, r = self.lire(lot, 1)
        v = r['voix']['voix-1']
        self.assertEqual((etat, v['refus']), ('prete', ''))
        exact = b''.join(self.lots.prendre(p) for p in v['parts'])
        self.assertEqual((atelier.empreinte(exact), len(exact)), (v['piste']['sha256'], v['piste']['octets']))
        self.assertTrue(v['piste']['nom'].endswith(preparer.A_VERIFIER))
        for e in preparer.ecarts(self.vrais, v['piste']['reperes']).values():
            self.assertLess(abs(e), 150)
        self.assertEqual({'incertain', 'ecouter', 'faibles', 'passages'} - set(v['bilan']), set())
        # Rien ne reste à faire, et rien de ce qui a servi ne traîne : l'enregistrement reçu, le son rendu, la réponse.
        self.assertEqual(self.passer(), [])
        self.assertEqual(sorted(p['name'][:4] for p in self.faux.pieces.values()), ['repo', 'son-', 'son-'])
        self.assertEqual(self.faux.mises_en_ligne, 0)
        # L'oreille a dit oui : l'application renvoie l'œuvre, et la qaṣîda paraît.
        f['pistes'] = [{**v['piste'], 'nom': 'Récitante d’essai · vérifiée'}]
        fiche['voix'][0]['piste'] = v['piste']['id']
        self.envoyer(2, 'publier', [v['piste']['id']], f, fiche, sons=False, lot=lot)
        self.passer()
        etat, r = self.lire(lot, 2)
        self.assertEqual((etat, r['voix'], self.faux.mises_en_ligne), ('publiee', [v['piste']['id']], 1), r)
        dit = lambda *a: subprocess.run(['git', '-C', self.loin, *a], capture_output=True, text=True, encoding='utf-8', check=True).stdout.strip()
        self.assertEqual(dit('log', '-1', '--format=%an|%s|%b', 'main'), f'Personne d’essai|« {SECRET} » : Récitante d’essai|')
        q = json.loads(dit('show', 'main:catalogue.json'))['qasaid'][0]
        self.assertEqual((q['id'], q['titre'], q['vers'], [x['id'] for x in q['voix']]), ('jardin-de-bineta', SECRET, 12, ['recitante']))
        # Le texte corrigé d'une lettre, sans renvoyer de voix : celle qui est en ligne reste.
        f['vers'][3][2] += ' bis'
        self.envoyer(3, 'publier', [], {**f, 'pistes': []}, fiche, sons=False, lot=lot)
        self.passer()
        self.assertEqual(self.lire(lot, 3)[0], 'publiee', self.lire(lot, 3))
        q = json.loads(dit('show', 'main:catalogue.json'))['qasaid'][0]
        la = json.loads(dit('show', 'main:' + q['fiche']['fichier']))
        self.assertEqual((la['vers'][3][2], len(la['voix'])), (f['vers'][3][2], 1))
        # Et elle se retire.
        self.lots.ecrire(lot, atelier.ecrire_corps({'v': 1, 'n': 4, 'geste': 'retirer', 'id': 'jardin-de-bineta', 'voix': []}))
        self.passer()
        self.assertEqual(self.lire(lot, 4)[0], 'publiee')
        self.assertEqual(json.loads(dit('show', 'main:catalogue.json'))['qasaid'], [])
        # Le journal est public : aucun titre, aucun nom.
        for mot in (SECRET, 'Récitante', 'jardin'):
            self.assertNotIn(mot, self.journal.getvalue())

    def test_l_essai_du_flux(self):
        with contextlib.redirect_stdout(self.journal):
            atelier.essai(self.lots, self.depot)
        self.assertIn('L’atelier marche', self.journal.getvalue())
        self.assertEqual((self.faux.lots, self.faux.pieces, self.faux.mises_en_ligne, self.faux.appele), ({}, {}, 1, ['atelier']))
        self.assertEqual(sorted(p.name for p in self.depot.iterdir()), ['.git', 'LISEZ.md'])

    def test_une_machine_qui_tombe(self):
        """Trois essais, l'un après l'autre et sans attendre, puis une raison. Une autre machine au travail n'est jamais dérangée."""
        f, fiche, calages = self.oeuvre()
        lot = self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages)
        for k in (1, 2):
            self.assertEqual(len(self.passer(lambda v: False)), 1)
            self.assertEqual(self.lire(lot, 1)[0], 'cours')
            self.assertEqual(self.faux.appele, ['atelier'] * k)
        with contextlib.redirect_stdout(self.journal):
            l, _ = atelier.lister(self.lots)
            self.assertEqual((len(l), atelier.lister(self.lots)), (1, ([], False)))       # prise : un passage voisin n'y touche pas
            atelier.clore(self.lots, self.depot)                                          # ni ne la déclare perdue
            self.assertEqual(self.lire(lot, 1)[0], 'cours')
            atelier.clore(self.lots, self.depot, passees=l)
        etat, r = self.lire(lot, 1)
        self.assertEqual(etat, 'refusee')
        self.assertIn('trois fois', r['voix']['voix-1']['refus'])

    def test_un_passage_perdu_se_reprend(self):
        f, fiche, calages = self.oeuvre()
        self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages)
        with contextlib.redirect_stdout(self.journal):
            self.assertEqual(len(atelier.lister(self.lots)[0]), 1)
            self.assertEqual(atelier.lister(self.lots), ([], False))
            with mock.patch.object(atelier.time, 'time', lambda t=atelier.time.time() + 4 * 3600: t):
                self.assertEqual(len(atelier.lister(self.lots)[0]), 1)

    def test_les_refus_vont_dans_le_lot(self):
        """Un son abîmé, un morceau perdu, un texte vide : la raison est dite à l'application, jamais au journal, et le reste avance."""
        f, fiche, calages = self.oeuvre()
        court = {'octets': 5, 'sha256': atelier.empreinte(b'autre'), 'parts': [self.lots.deposer(b'autre')]}
        for k, (sons, raison) in enumerate((({'voix-1': {**court, 'sha256': '0' * 64}}, 'est arrivé abîmé'), ({'voix-1': court}, 'n’est pas celui de cette voix'),
                                            ({'voix-1': {**court, 'parts': ['1' * 40]}}, 'n’est plus là'), ({}, 'sans son enregistrement'))):
            with self.subTest(raison):
                lot = self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages, sons, id_=f'essai-{k}')
                self.passer()
                etat, r = self.lire(lot, 1)
                self.assertEqual(etat, 'refusee')
                self.assertIn(raison, r['voix']['voix-1']['refus'])
        bruit = b'ceci n\'est pas un son' * 50
        p = {**f['pistes'][0], 'octets': len(bruit), 'sha256': atelier.empreinte(bruit)}
        lot = self.envoyer(1, 'caler', ['voix-1'], {**f, 'pistes': [p]}, fiche, calages, {'voix-1': {'octets': len(bruit), 'sha256': p['sha256'], 'parts': [self.lots.deposer(bruit)]}}, id_='pas-un-son')
        self.passer()
        self.assertIn('n’est pas un son lisible', self.lire(lot, 1)[1]['voix']['voix-1']['refus'])
        # Une panne de l'outil se dit en français ; sa cause reste dans les notes.
        lot = self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages, id_='panne')
        with mock.patch.object(preparer, 'proposer', side_effect=ValueError('cannot do that')):
            self.passer()
        v = self.lire(lot, 1)[1]['voix']['voix-1']
        self.assertEqual((v['refus'], v['notes']), ('l’atelier n’a pas pu caler cette voix', ['ValueError : cannot do that']))
        self.assertNotIn('Récitante', self.journal.getvalue())

    def test_ce_qui_n_est_pas_verifie_ne_se_publie_pas(self):
        f, fiche, _ = self.oeuvre()
        p = {**f['pistes'][0], 'id': 'voix-1-exact', 'nom': 'Récitante d’essai · à vérifier', 'reperes': [m for m in self.vrais]}
        fiche['voix'][0]['piste'] = 'voix-1-exact'
        lot = self.envoyer(1, 'publier', ['voix-1-exact'], {**f, 'pistes': [p]}, fiche, sons=False)
        self.passer()
        etat, r = self.lire(lot, 1)
        self.assertEqual(etat, 'refusee')
        self.assertIn('n’est plus dans ce lot', r['raison'])
        self.lots.joindre(self.lots.lot(lot['id']), f"son-{p['sha256'][:24]}", self.son)
        for n, (nom, manque, raison) in enumerate((('à vérifier', {}, 'n’a pas été vérifiée à l’oreille'), ('vérifiée', {'accord': ''}, '« accord » manque'), ('vérifiée', {'style': ''}, '« style »')), 2):
            with self.subTest(raison):
                g = {**fiche, 'voix': [{**fiche['voix'][0], **manque}]}
                self.envoyer(n, 'publier', ['voix-1-exact'], {**f, 'pistes': [{**p, 'nom': f'Récitante d’essai · {nom}'}]}, g, sons=False, lot=lot)
                self.passer()
                self.assertIn(raison, self.lire(lot, n)[1]['raison'])
        self.assertEqual(self.faux.mises_en_ligne, 0)
        self.assertEqual(subprocess.run(['git', '-C', self.loin, 'rev-list', '--count', 'main'], capture_output=True, text=True).stdout.strip(), '1')

    def test_un_enregistrement_deja_la(self):
        """Une voix se cale de nouveau sans repartir du téléphone ; et une voix vérifiée se publie même si son premier lot a disparu : l'application renvoie son enregistrement."""
        lot = self.envoyer(1, 'caler', ['voix-1'], *self.oeuvre())
        s = {'octets': len(self.son), 'sha256': atelier.empreinte(self.son), 'parts': []}
        with self.assertRaisesRegex(AssertionError, 'n’est plus là'):       # l'application le renvoie quand elle lit ces mots
            atelier.enregistrement(self.lots, self.lots.lot(lot['id']), s)
        self.lots.joindre(self.lots.lot(lot['id']), f"son-{s['sha256'][:24]}", self.son)
        self.assertEqual(atelier.enregistrement(self.lots, self.lots.lot(lot['id']), s), self.son)
        self.lots.fermer(lot)
        f, fiche, _ = self.oeuvre()
        exact, duree, _ = preparer.a_ecouter(self.son, 40)
        p = {'id': 'voix-1-exact', 'nom': 'Récitante d’essai · vérifiée', 'duree': duree, 'type': 'audio/webm', 'octets': len(exact), 'sha256': atelier.empreinte(exact), 'reperes': self.vrais}
        fiche['voix'][0]['piste'] = p['id']
        sons = {p['id']: {'octets': len(exact), 'sha256': p['sha256'], 'parts': [self.lots.deposer(exact)]}}
        lot = self.envoyer(1, 'publier', [p['id']], {**f, 'pistes': [p]}, fiche, sons=sons)
        self.passer()
        self.assertEqual(self.lire(lot, 1)[0], 'publiee', self.lire(lot, 1))

    def verifiee(self, nom='Récitante d’essai', id_='voix-1', plus=0):
        """Une voix que l'oreille a déjà jugée : (sa piste, ce que dit sa fiche, son enregistrement). plus : des secondes de silence à la fin, pour en faire un autre."""
        exact, duree, _ = preparer.a_ecouter(exemple.wav(np.pad(self.x, (0, 16000 * plus))), 40)
        p = {'id': id_ + '-exact', 'nom': nom + ' · vérifiée', 'duree': duree, 'type': 'audio/webm', 'octets': len(exact), 'sha256': atelier.empreinte(exact), 'reperes': self.vrais}
        return p, {'piste': p['id'], 'id': id_, 'nom': nom, 'style': 'rajass', 'source': 'Son de synthèse.', 'accord': 'Fabriqué pour l’essai.'}, {p['id']: {'octets': len(exact), 'sha256': p['sha256'], 'parts': [self.lots.deposer(exact)]}}

    def en_ligne(self):
        return json.loads(subprocess.run(['git', '-C', self.loin, 'show', 'main:catalogue.json'], capture_output=True, text=True, encoding='utf-8', check=True).stdout)['qasaid']

    def test_y_renoncer_pendant_la_publication(self):
        """Deux œuvres partent ensemble. On renonce à l'une pendant que l'autre se range, puis après qu'elle s'est rangée elle-même : elle ne paraît pas, et l'autre paraît."""
        f, fiche, _ = self.oeuvre()
        p, w, sons = self.verifiee()
        vrai = atelier.publier
        for k, quand in enumerate(('avant', 'après')):
            with self.subTest(quand):
                reste = self.envoyer(1, 'publier', [p['id']], {**f, 'pistes': [p]}, {**fiche, 'voix': [w]}, sons=sons, id_=f'reste-{k}')
                quitte = self.envoyer(1, 'publier', [p['id']], {**f, 'pistes': [p]}, {**fiche, 'voix': [w]}, sons=sons, id_=f'quitte-{k}')
                if quand == 'avant':           # les plus récents passent d'abord : ici, celle qui reste
                    reste, quitte = quitte, reste
                noms = {reste['id']: 'reste', quitte['id']: 'quitte'}

                def publier(lots, lot, d, depot, quitte=quitte):
                    r = vrai(lots, lot, d, depot)
                    if quitte['id'] in self.faux.lots:
                        self.lots.fermer(quitte)
                    return r
                avant = [q['id'] for q in self.en_ligne()] if k else []
                with mock.patch.object(atelier, 'publier', publier):
                    self.passer()
                neuves = [q['id'] for q in self.en_ligne() if q['id'] not in avant]
                self.assertEqual(neuves, [atelier.demande(self.faux.lots[reste['id']])['id']], noms)
                self.assertEqual(self.lire(reste, 1)[0], 'publiee')

    def test_l_ordre_des_voix(self):
        """Une voix ajoutée vient après celles qui sont en ligne ; une voix remplacée garde sa place."""
        f, fiche, _ = self.oeuvre()
        lot = None
        for n, (id_, attendu) in enumerate((('une', ['une']), ('deux', ['une', 'deux']), ('trois', ['une', 'deux', 'trois']), ('une', ['une', 'deux', 'trois'])), 1):
            p, w, sons = self.verifiee(f'Voix {n}', id_, n)
            lot = self.envoyer(n, 'publier', [p['id']], {**f, 'pistes': [p]}, {**fiche, 'voix': [w]}, sons=sons, lot=lot)
            self.passer()
            self.assertEqual(self.lire(lot, n)[0], 'publiee', self.lire(lot, n))
            self.assertEqual([v['id'] for v in self.en_ligne()[0]['voix']], attendu)
        self.assertEqual(self.en_ligne()[0]['voix'][0]['nom'], 'Voix 4')

    def test_le_premier_depot_est_plein(self):
        """Une voix de trop attend que sa suite existe ; elle s'y range, le catalogue le dit, et elle en repart quand on la retire. Les textes restent dans le premier dépôt."""
        f, fiche, _ = self.oeuvre()
        exact, duree, _ = preparer.a_ecouter(self.son, 40)
        p = {'id': 'voix-1-exact', 'nom': 'Récitante d’essai · vérifiée', 'duree': duree, 'type': 'audio/webm', 'octets': len(exact), 'sha256': atelier.empreinte(exact), 'reperes': self.vrais}
        fiche['voix'][0]['piste'] = p['id']
        sons = {p['id']: {'octets': len(exact), 'sha256': p['sha256'], 'parts': [self.lots.deposer(exact)]}}
        github, deux = Path(self.depot.parent) / 'github', preparer.PREMIER + '-2'
        voix = lambda d: subprocess.run(['git', '-C', d, 'ls-tree', '-r', '--name-only', 'main', 'voix/'], capture_output=True, text=True, check=True).stdout.split()
        with mock.patch.object(atelier, 'SUITES', f'{github}/'), mock.patch.object(preparer, 'DEPOTS', 1.15 * len(exact)):
            lot = self.envoyer(1, 'publier', [p['id']], {**f, 'pistes': [p]}, fiche, sons=sons)
            self.passer()
            etat, r = self.lire(lot, 1)
            self.assertEqual(etat, 'refusee')
            self.assertIn(f'crée sa suite, « {deux} »', r['raison'])
            self.assertEqual(self.faux.mises_en_ligne, 0)
            subprocess.run(['git', 'clone', '-q', '--bare', self.loin, github / deux], check=True)      # la personne a ouvert la suite
            self.envoyer(2, 'publier', [p['id']], {**f, 'pistes': [p]}, fiche, sons=sons, lot=lot)
            self.passer()
            self.assertEqual(self.lire(lot, 2)[0], 'publiee', self.lire(lot, 2))
            self.assertEqual((len(voix(github / deux)), voix(self.loin), self.faux.mises_en_ligne), (1, [], 1))
            q = json.loads(subprocess.run(['git', '-C', self.loin, 'show', 'main:catalogue.json'], capture_output=True, text=True, encoding='utf-8', check=True).stdout)['qasaid'][0]
            la = json.loads(subprocess.run(['git', '-C', self.loin, 'show', 'main:' + q['fiche']['fichier']], capture_output=True, text=True, encoding='utf-8', check=True).stdout)
            self.assertEqual([v['depot'] for v in la['voix']], [deux])
            self.lots.ecrire(lot, atelier.ecrire_corps({'v': 1, 'n': 3, 'geste': 'retirer', 'id': 'jardin-de-bineta', 'voix': []}))
            self.passer()
            self.assertEqual((self.lire(lot, 3)[0], voix(github / deux)), ('publiee', []))

    def test_la_cle_ne_parait_pas(self):
        """L'adresse d'une suite porte sa clé : une panne de git ne l'écrit nulle part."""
        with mock.patch.dict(os.environ, {'SUITES': 'clé-secrète'}):
            subprocess.run(['git', '-C', self.depot, 'remote', 'set-url', 'origin', 'https://x-access-token:clé-secrète@127.0.0.1:9/rien'], check=True)
            with self.assertRaises(AssertionError) as x:
                atelier.git(self.depot, 'push', '-q', 'origin', 'HEAD:main')
        self.assertIn('git push', str(x.exception))
        self.assertNotIn('secrète', str(x.exception))

    def test_l_adresse_d_une_autre(self):
        """Deux qaṣâ'id de maîtres différents ne se remplacent pas, même sous le même titre."""
        c = {'oeuvre': self.oeuvre()[0], 'fiche': {'maitre': 'Un autre maître d’essai', 'voix': []}}
        with mock.patch.object(preparer, 'catalogue', lambda d: {'qasaid': [{'id': 'jardin', 'fiche': {'fichier': 'f.json'}}]}):
            (self.depot / 'f.json').write_text(json.dumps({'maitre': 'Jeu d’essai', 'titre': 'Le jardin', 'voix': []}), encoding='utf-8')
            with self.assertRaisesRegex(AssertionError, 'une autre qaṣîda porte déjà l’adresse « jardin »'):
                atelier.fiche_de(c, {'id': 'jardin', 'voix': []}, self.depot)

    def test_des_brouillons_qui_ne_viennent_pas_de_l_application(self):
        ok = {'v': 1, 'n': 1, 'geste': 'caler', 'id': 'essai', 'voix': ['a'], 'contenu': {'sha': '1' * 40, 'octets': 3, 'sha256': '2' * 64}}
        lire = lambda d: atelier.demande({'body': atelier.ecrire_corps(d)})
        self.assertEqual(lire(ok)['voix'], ['a'])
        for plus in ({'v': 2}, {'n': 0}, {'n': True and '1'}, {'geste': 'effacer'}, {'id': '../x'}, {'voix': ['../x']}, {'voix': 'a'}, {'contenu': None}, {'contenu': {'sha': 'x', 'octets': 1, 'sha256': '2' * 64}},
                     {'sons': {'a': {'octets': 1, 'sha256': '2' * 64, 'parts': ['../../autre']}}}, {'sons': []}):
            self.assertIsNone(lire({**ok, **plus}), plus)
        for corps in (None, '', 'Une note écrite à la main', '<!-- turath {abîmé} -->'):
            self.assertIsNone(atelier.demande({'body': corps}))

    def test_github_souffle(self):
        """Une panne passagère ou une limite atteinte : on attend, et l'on reprend. Un vrai refus se dit tout de suite. Le jeton ne suit jamais une pièce jointe ailleurs."""
        with mock.patch.object(atelier.time, 'sleep') as dodo:
            self.faux.pannes = [(502, {}), (403, {'x-ratelimit-remaining': '0', 'x-ratelimit-reset': str(int(atelier.time.time()) + 90)}), (429, {'retry-after': '7'})]
            self.assertEqual(self.lots.lots(), [])
            attentes = [a.args[0] for a in dodo.call_args_list]
            self.assertEqual((len(attentes), attentes[2]), (3, 8))
            self.assertTrue(85 <= attentes[1] <= 96, attentes)
            dodo.reset_mock()
            with self.assertRaisesRegex(atelier.Refus, r'GitHub a refusé \(401\)'):
                atelier.GitHub('autre', api=self.faux.hote).lots()
            dodo.assert_not_called()
        lot = self.lots.ouvrir('essai', 'Essai', 'rien')
        f = self.lots.joindre(lot, 'piece.bin', b'abc', 'prete 12 3')
        self.assertEqual((f['label'], self.lots.lire(f)), ('prete 12 3', b'abc'))       # le stockage d'essai refuse un jeton
        self.lots.joindre(lot, 'piece.bin', b'abcd')
        self.assertEqual([p['size'] for p in self.faux.pieces.values()], [4])
        self.assertIsNone(self.lots.lot(99999))

    def test_la_ligne_de_commande(self):
        f, fiche, calages = self.oeuvre()
        lot = self.envoyer(1, 'caler', ['voix-1'], f, fiche, calages)
        sortie = self.depot.parent / 'sortie'
        with mock.patch.object(atelier, 'GitHub', lambda: self.lots), mock.patch.dict(os.environ, GITHUB_OUTPUT=str(sortie)), mock.patch.object(sys, 'argv', ['atelier.py', 'lister']), contextlib.redirect_stdout(self.journal):
            atelier.main()
        self.assertEqual(sortie.read_text(encoding='utf-8'), f'voix=[{{"lot":{lot["id"]},"rang":0}}]\nattend=oui\n')


if __name__ == '__main__':
    unittest.main()
