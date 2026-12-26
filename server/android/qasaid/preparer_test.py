"""La préparation des voix, de bout en bout, sur des sons de synthèse : ce que l'outil rend, ce qu'il refuse, et ce qu'il laisse intact.

    python3 preparer_test.py            (il faut ffmpeg, Node et numpy ; quatre à sept minutes)"""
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
import warnings
import zipfile
from pathlib import Path
from unittest import mock

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import essai                      # noqa: E402
import exemple                    # noqa: E402
import paroles                    # noqa: E402
import preparer                   # noqa: E402
import reperes                    # noqa: E402
import soustitres                 # noqa: E402

VERS = ['Le jardin se réveille * sous un voile de brume | | Texte d’essai', 'Le vent traverse * les branches du pommier | | Texte d’essai',
        'La pluie dessine * des cercles dans la mare | | Texte d’essai', 'Le soir descend * sur le toit de la grange | | Texte d’essai']


def srt(vers, debuts, fin, sous=lambda v: '\n' + essai.phonetique(v)):
    """Des sous-titres : un par vers, de son début à celui du suivant. debuts : [instant en ms, vers] ; sous : ce qui suit l'arabe."""
    h = lambda ms: f'{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}'
    return '\n'.join(f"{i}\n{h(a)} --> {h(b - 1)}\n{' * '.join(vers[v])}{sous(vers[v])}\n" for i, ((a, v), (b, _)) in enumerate(zip(debuts, [*debuts[1:], [fin, 0]]), 1))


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

    def test_un_travail_arrete_n_accuse_pas_le_son(self):
        for code in (255, -9):
            with mock.patch.object(preparer.subprocess, 'run', return_value=subprocess.CompletedProcess([], code, b'', b'')), self.assertRaisesRegex(preparer.Arret, 'relance'):
                preparer.decoder(self.sons['kurel'][0])

    def test_une_fiche_mal_remplie(self):
        for plus, phrase in ((dict(source=None), 'la source du texte manque'), (dict(titre=None), 'il manque dans la fiche : titre'), (dict(id='Le Pré'), 'l’identifiant « Le Pré » ne convient pas'),
                             (dict(voix={'rajass': dict(debut='0:08')}), '« debut » est un nombre de secondes')):
            self.ecrire(self.recu, **plus)
            self.lancer('proposer', self.recu / 'fiche.json', refus=phrase)
        for texte, phrase in (('[1]', 'la fiche s’écrit entre accolades'), ('{"id": "essai-pre", "voix": {"id": "a"}}', '« voix » s’écrit entre crochets'), ('{"id": 5}', '« id » s’écrit entre guillemets'),
                              ('{"id": "essai-pre", "source": "Un livre"}', '« source » s’écrit entre accolades'), ('{"schema": "turath-oeuvre-1", "vers": [["a", "b"]]}', 'n’est pas une œuvre')):
            (self.recu / 'fiche.json').write_text(texte, encoding='utf-8')
            self.lancer('proposer', self.recu / 'fiche.json', refus=phrase)
        self.lancer('proposer', self.recu, refus='est un dossier')
        (self.recu / 'fiche.json').write_text('{"id": "essai-pre",\n "titre" "Le pré"}', encoding='utf-8')
        self.lancer('proposer', self.recu / 'fiche.json', refus='guillemet, virgule ou accolade à revoir, ligne 2')

    def test_la_fiche_de_l_application(self):
        """La même fiche que dans la page « Ajouter », telle quelle : le texte dessous, les renseignements au-dessus. Un document Word convient aussi."""
        dits = ('Titre : Le pré\nCheikh : Jeu d’essai\nRecueil : Les saisons d’essai\nRang : 2/4\nSource du texte : Écrit pour l’essai.\nTraduit par : Untel\n\n'
                'Voix : Kurel d’essai, Kurel\nSon : kurel.wav\nSource de la voix : Son de synthèse.\nAccord : Fabriqué pour l’essai.\n\n'
                'Voix : Rajass d’essai (solo)\nSon : rajass.wav\nSource de la voix : Son de synthèse.\nAccord : Fabriqué pour l’essai.\n\n')
        vers = '\n\n'.join(f"{i}\n{v.split(' | ')[0]}\n-\nTexte d’essai" for i, v in enumerate(VERS, 1))
        t, w = self.recu / 'le pré.txt', self.recu / 'le pré.docx'
        t.write_text(dits + vers + '\n', encoding='utf-8')
        with zipfile.ZipFile(w, 'w') as z:
            z.writestr('word/document.xml', '<w:document><w:body>' + ''.join(f'<w:p><w:r><w:t>{html.escape(x)}</w:t></w:r></w:p>' for x in (dits + vers).split('\n')) + '</w:body></w:document>')
        p = preparer.lire_fiche(t)
        self.assertEqual({k: x for k, x in p.items() if k not in ('voix', 'texte')},
                         {'id': 'le-pre', 'titre': 'Le pré', 'arabe': '', 'maitre': 'Jeu d’essai', 'source': {'texte': 'Écrit pour l’essai.', 'traduction': 'Untel'},
                          'recueil': {'id': 'les-saisons-dessai', 'titre': 'Les saisons d’essai', 'total': 4}, 'rang': 2})
        self.assertEqual([(v['id'], v['nom'], v['style'], v['fichier'], v['accord']) for v in p['voix']],
                         [('kurel-dessai', 'Kurel d’essai', 'kurel', 'kurel.wav', 'Fabriqué pour l’essai.'), ('rajass-dessai', 'Rajass d’essai', 'rajass', 'rajass.wav', 'Fabriqué pour l’essai.')])
        self.assertEqual({**preparer.lire_fiche(w), 'texte': t.name}, p)
        self.assertEqual(preparer.decouper(w)[0], preparer.decouper(self.recu / 'vers.txt')[0])
        # D'un bout à l'autre : proposer, vérifier à l'oreille, publier, sans jamais écrire de .json à la main.
        self.lancer('proposer', w)
        with zipfile.ZipFile(self.recu / 'le-pre-a-verifier.zip') as z:
            f = json.loads(z.read('oeuvre.json'))
        self.assertEqual([[r[0] for r in x['reperes']] for x in f['pistes']], [[r[0] for r in x['reperes']] for x in self.proposee['pistes']])
        for x in f['pistes']:
            x['nom'] = x['nom'].replace('à vérifier', 'vérifiée')
        (self.recu / 'verifiee.json').write_text(json.dumps(f, ensure_ascii=False), encoding='utf-8')
        self.lancer('publier', self.recu / 'verifiee.json', w, self.depot)
        c, fiches = self.catalogue()
        self.assertEqual([(q['id'], q['recueil'], q['rang'], [v['style'] for v in q['voix']]) for q in c['qasaid']], [('le-pre', 'les-saisons-dessai', 2, ['kurel', 'rajass'])])
        self.assertEqual(fiches['le-pre']['source'], {'texte': 'Écrit pour l’essai.', 'traduction': 'Untel'})
        # Des temps devant les vers sont ceux de la première voix, et un cheikh connu porte un seul nom.
        t.write_text(dits.replace('Jeu d’essai', 'Serigne Touba') + srt(essai.phrases(4), [[8000 * i, i - 1] for i in range(1, 5)], 40000), encoding='utf-8')
        p = preparer.lire_fiche(t)
        self.assertEqual((p['maitre'], [v.get('calage') for v in p['voix']], 'texte' in p), ('cheikh-ahmadou-bamba', [t.name, None], False))
        self.assertEqual([x.debut for x in preparer.lire_calage(self.recu, p['voix'][0])[0]], [8000, 16000, 24000, 32000])
        for avant, apres, phrase in (('Titre : Le pré\n', '', 'il manque en tête : « Titre : … »'), ('Rang : 2/4', 'Rang : deuxième', '« Rang : deuxième »'),
                                     ('Voix : Kurel d’essai, Kurel\n', '', '« Voix : … » manque : qui récite dans l’enregistrement 1 ?'), ('Son : kurel.wav\n', '', '« Son : … »')):
            t.write_text(dits.replace(avant, apres) + vers, encoding='utf-8')
            self.lancer('proposer', t, refus=phrase)
        t.write_text(dits + vers + '\n\n' + dits.replace('Le pré', 'La mare') + vers, encoding='utf-8')
        self.lancer('proposer', t, refus='ce document porte 2 fiches')

    def test_les_textes_de_toutes_provenances(self):
        attendu = preparer.decouper(self.recu / 'vers.txt')
        self.assertEqual(attendu[0][0], ['Le jardin se réveille', 'sous un voile de brume', '', 'Texte d’essai', ''])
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
        with self.assertRaisesRegex(SystemExit, 'cinq colonnes.* vers 2'):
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

    def test_trois_vers_au_doigt_n_enseignent_pas_une_syllabe_de_trop(self):
        """L'air appris sur les deux premiers vers seulement peut se figer une syllabe trop tard. Selon la machine qui encode, une même voix y tombait ou non."""
        for style, graine, n in (('rajass', 10, 4), ('rajass', 28, 4), ('rajass', 33, 4), ('kurel', 14, 4), ('kurel', 43, 4), ('kurel', 48, 4), ('rajass', 1, 6)):
            y, vrais = essai.chant(vers=n, style=style, graine=graine, pas=.105, bruit=.0005, echo=.1)
            r, _, _ = reperes.proposer(y, n, [[ms + 120, v, m] for ms, v, m in vrais if v < 3 and m == 1])
            self.assertLess(max(abs(a[0] - b[0]) for a, b in zip(r, vrais, strict=True)), 60, (style, graine))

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

    def recite(self, nom, vers, temps, voix=None, fin_lue=0, lancer=None):
        """Une récitation d'essai de trente vers, dont trois sont redits, ou une autre (son, repères, vers), et des sous-titres aux temps donnés : ce qu'en fait « proposer »."""
        cls, d = type(self), self.base / nom
        if not hasattr(cls, 'dite'):
            cls.phrases = essai.phrases(30)
            x, r = essai.recitation(cls.phrases, moitie=1.6, redits={4: 1, 11: 1, 20: 2})
            cls.dite = exemple.wav(x), r, len(x) // 16
        son, r, fin = cls.dite if voix is None else (exemple.wav(voix[0]), voix[1], len(voix[0]) // 16)
        d.mkdir()
        (d / 'voix.wav').write_bytes(son)
        (d / 'voix.srt').write_text(srt(vers or cls.phrases, temps([[ms, v] for ms, v, m in r if m == 1], fin), fin_lue or fin), encoding='utf-8')
        voix = dict(fichier='voix.wav', calage='voix.srt', id='voix-essai', nom='Voix d’essai', style='rajass', source='Son de synthèse.', accord='Fabriqué pour l’essai.')
        (d / 'fiche.json').write_text(json.dumps(dict(id='essai-pre', maitre='Jeu d’essai', titre='Le pré', source=dict(texte='Écrit pour l’essai.'), voix=[voix])), encoding='utf-8')
        dit = (lancer or self.lancer)('proposer', d / 'fiche.json')
        with zipfile.ZipFile(d / 'essai-pre-a-verifier.zip') as z:
            f = json.loads(z.read('oeuvre.json'))
        e = preparer.ecarts(r, f['pistes'][0]['reperes'])
        return dit, f, sum(x is not None and abs(x) <= 150 for x in e.values()) / len(e)

    def test_des_sous_titres_aux_temps_mediocres(self):
        """Arrondis à la seconde, en avance, et trompés d'une reprise : le son corrige chaque début, et les paroles disent quel vers est redit."""
        def temps(l, fin):
            faux = [0, 700, -600, 300, -900, 500, -200]
            return [[0 if not v else (ms - 200 + faux[v % 7] + (3700 if v in (4, 20) else 0)) // 1000 * 1000, v] for ms, v in l]
        dit, f, justes = self.recite('sous-titres', None, temps)
        self.assertEqual(justes, 1, dit)
        self.assertIn('vers redits : 5, 12, 21 (3 fois)', dit)
        self.assertIn('arrondi à la seconde', dit)
        self.assertRegex(dit, r'le bon vers l’emporte sur ses voisins dans (100|9\d) % des passages')
        self.assertNotIn('INCERTAIN', dit)
        self.assertEqual([v[:3] for v in f['vers']], [[*m, essai.phonetique(m)] for m in self.phrases])      # le texte vient des sous-titres, tel quel
        self.assertTrue(all(k == 2 for _, _, k in f['pistes'][0]['reperes'][1::2]))

    def test_des_sous_titres_faux_partout(self):
        """Chaque temps tombe au milieu d'un autre vers : il ne reste que les paroles pour dire où l'on est."""
        dit, _, justes = self.recite('faux-partout', None, lambda l, fin: [[0 if not v else ms - min(v, 3) * 1750, v] for ms, v in l])
        self.assertIn('ton calage était faux presque partout', dit)
        self.assertGreater(justes, .9, dit)
        self.assertNotIn('INCERTAIN', dit)

    def test_un_silence_n_ouvre_aucun_vers(self):
        """Des temps qui dérivent, et un récitant qui respire longtemps : le début d'un silence s'apprend aussi bien que sa fin, et tout partait une seconde trop tôt sans qu'aucun doute ne le dise."""
        vers = essai.phrases(24, 1)
        x, r = essai.recitation(vers, moitie=1.4, souffle=.9)
        pas = r[2][0] - r[0][0]
        dit, _, justes = self.recite('silences', vers, lambda l, fin: [[max(0, ms - 3 * pas * v // 48) + v, v] for ms, v in l], (x, r))
        self.assertEqual(justes, 1, dit)
        self.assertRegex(dit, r'silences : (100|9\d) % des débuts suivent un silence de la voix')
        self.assertNotIn('INCERTAIN', dit)

    def test_une_voix_qui_enchaine_ses_vers(self):
        """Aucune pause entre les vers : la tenue qui ferme un vers s'attaque comme le premier mot du suivant, et tout partait une syllabe trop tôt, même avec des temps justes."""
        vers = essai.phrases(30, 15)
        x, r = essai.recitation(vers, graine=15, moitie=2.1, souffle=0)
        for nom, avance in (('justes', 0), ('en-avance', 400)):         # en avance, ils tombent eux-mêmes sur la tenue du vers d'avant
            with self.subTest(nom):
                dit, _, justes = self.recite(f'enchaine-{nom}', vers, lambda l, fin: [[max(0, ms - avance) + v, v] for ms, v in l], (x, r))
                self.assertGreater(justes, .9, dit)
                self.assertIn('Elle enchaîne ses vers : seules les paroles ont dit où chacun commence', dit)
                self.assertNotIn('INCERTAIN', dit)

    def test_une_voix_qui_s_arrete_et_reprend(self):
        """Dix secondes de silence au milieu, d'autres à la fin, des sous-titres en retard de deux secondes et qui finissent trop tôt : chaque vers garde le sien."""
        vers = essai.phrases(24, 3)
        x, r = essai.recitation(vers, moitie=1.4)
        coupe, vide = r[24][0] - 60, np.zeros(16000 * 10, x.dtype)
        x, r = np.concatenate([x[:coupe * 16], vide, x[coupe * 16:], vide]), [[ms + (10000 if ms > coupe else 0), v, m] for ms, v, m in r]
        dit, _, justes = self.recite('arrets', vers, lambda l, fin: [[ms + 2000 if v else 0, v] for ms, v in l], (x, r), r[-1][0] + 2500)
        self.assertEqual(justes, 1, dit)
        self.assertNotIn('INCERTAIN', dit)

    def cale(self, vers, temps=lambda l, fin: l, fin=1., texte=None, son=None, **k):
        """Le calage seul, sans encodage ni ligne de commande. Rend la part des débuts à moins de 0,15 s de leur place, l'écart médian des secondes moitiés, et ce que l'outil sait de son travail."""
        x, r = son or essai.recitation(vers, **k)
        bout = len(x) // 16
        lus = [[max(0, int(ms)) + i, v] for i, (ms, v) in enumerate(temps([[ms, v] for ms, v, m in r if m == 1], bout))]
        rendus, doute, info = paroles.caler(x, texte or vers, lus, int(bout * fin))
        e, moities = preparer.ecarts(r, rendus), np.array([ms for ms, _, m in rendus if m == 2])
        return sum(z is not None and abs(z) <= 150 for z in e.values()) / len(e), float(np.median([np.abs(moities - ms).min() for ms, _, m in r if m == 2])), info

    def test_chaque_vers_dit_deux_fois(self):
        """Des sous-titres qui dérivent d'un vers et demi, faits pour une image de 24 au lieu de 25, ou en avance d'un vers pendant douze vers : tout pouvait se décaler d'un vers, et le dernier se perdre."""
        vers = essai.phrases(24, 4)
        son = essai.recitation(vers, graine=4, moitie=1.6, redits={v: 1 for v in range(24)}, souffle=.8)
        pas = np.median(np.diff([ms for ms, _, m in son[1] if m == 1]))
        for nom, temps, fin in (('dérive', lambda l, fin: [[ms - 1.5 * pas * v / 24, v] for ms, v in l], 1), ('24 images', lambda l, fin: [[ms * 24 / 25, v] for ms, v in l], 24 / 25),
                                ('en avance', lambda l, fin: [[ms - pas * (6 <= v < 18), v] for ms, v in l], 1)):
            with self.subTest(nom):
                justes, _, info = self.cale(vers, temps, fin, son=son)
                self.assertEqual((justes, info['fois']), (1, 2))

    def test_un_long_silence_apres_chaque_vers(self):
        """La voix se tait deux secondes après chaque vers : le milieu du temps n'est pas celui de la voix, et la seconde moitié se cherche dans ce qui est dit."""
        for graine, silence in ((7, 2.3), (6, 1.4)):
            with self.subTest(graine=graine):
                justes, moities, info = self.cale(essai.phrases(24, graine), lambda l, fin: [[ms // 1000 * 1000, v] for ms, v in l], graine=graine, moitie=1.6, souffle=silence)
                self.assertEqual((justes, moities < 60, info['reconnues'] > .9), (1, True, True), moities)

    def test_la_seconde_moitie_a_sa_place(self):
        """L'oreille apprend aussi bien l'attaque de la syllabe d'après, et toutes les secondes moitiés glissaient ensemble : les paroles les ramènent."""
        justes, moities, _ = self.cale(essai.phrases(30, 2), graine=2, moitie=1.6, souffle=.8)
        self.assertEqual((justes, moities < 60), (1, True), moities)

    def test_des_vers_sautes(self):
        """Le texte entier, une récitation qui en saute deux, et des temps qui les supposent dits : les autres gardent leur nom."""
        vers, dits = essai.phrases(30, 5), [v for v in range(30) if v not in (11, 12)]
        x, r = essai.recitation([vers[v] for v in dits], graine=5, moitie=1.6, souffle=.8)
        r = [[ms, dits[v], m] for ms, v, m in r]
        justes, _, info = self.cale(vers, lambda l, fin: [[fin * v / 30, v] for v in range(30)], son=(x, r))
        self.assertGreater(justes, .95)
        self.assertEqual([k for k, z in enumerate(info['ecarts']) if np.isnan(z)], [11, 12])

    def test_des_vers_ecrits_d_une_piece(self):
        """Rien ne dit où s'arrête la première moitié : les débuts restent justes, et la voix place la seconde."""
        vers = essai.phrases(24, 6)
        justes, moities, info = self.cale(vers, texte=[[f'{a} {b}', ''] for a, b in vers], graine=6, moitie=1.6)
        self.assertEqual((justes, moities < 60, info['reconnues'] > .9), (1, True, True), moities)

    def test_un_enregistrement_trop_court(self):
        """Un texte seul, sans calage : le refus ou le doute ne parlent ni de sous-titres ni de calage, que personne n'a donnés."""
        d = self.d / 'court'
        d.mkdir()
        vers = essai.phrases(8, 3)
        for dits, seuil in ((1, 'est-ce le bon enregistrement ?'), (3, 'Est-ce le bon texte pour cet enregistrement ?')):
            son = exemple.wav(essai.recitation(vers[:dits], graine=3, moitie=1.4, souffle=.4)[0])
            f = {**self.proposee, 'vers': [[*v, ''] for v in vers], 'parties': [], 'pistes': [{'id': 'voix-1', 'nom': 'Voix d’essai', 'duree': len(preparer.decoder(son)) // 16, 'type': 'audio/wav', 'octets': len(son), 'sha256': preparer.empreinte(son), 'reperes': []}]}
            with zipfile.ZipFile(d / 'oeuvre.zip', 'w') as z:
                z.writestr('oeuvre.json', json.dumps(f, ensure_ascii=False)), z.writestr('voix-1.audio', son)
            r = subprocess.run([sys.executable, '-B', str(ICI / 'preparer.py'), 'proposer', str(d / 'oeuvre.zip')], capture_output=True, text=True, encoding='utf-8')
            with self.subTest(dits):
                self.assertNotIn('Traceback', r.stderr)
                self.assertIn(seuil, r.stdout + r.stderr)
                self.assertNotRegex(re.sub('calée sans sous-titres.*', '', r.stdout + r.stderr), 'sous-titre|calage')

    def test_un_son_vide(self):
        """Un silence, ou un bruit sans voix : un refus en clair, sans plainte du calcul."""
        vers = essai.phrases(12)
        for son in (np.zeros(16000 * 60, np.float32), np.zeros(16000 * 60, np.float32) + 1e-4):
            with warnings.catch_warnings(), self.assertRaises(SystemExit):
                warnings.simplefilter('error')
                paroles.caler(son, vers, [[k * 5000, k] for k in range(12)], 60000)

    def test_les_sons_d_un_texte(self):
        """L'écriture a ses habitudes : le tanwîn sur une tâ’ marbûta, l'alif qui porte sa voyelle, le signe d'invocation."""
        dits = lambda texte: [''.join(m) for m in paroles.sons(texte)]
        self.assertEqual(dits('مَدْرَسَةٌ'), dits('مَدْرَسَتُنْ'))
        self.assertEqual((dits('كِتَابًا جَدِيدًا'), dits('كِتَابًا')), (dits('كِتَابَنْ جَدِيدَا'), dits('كِتَابَا')))
        self.assertEqual(dits('الشَّمْسُ ﷺ'), dits('الشَّمْسُ'))
        self.assertFalse(paroles.Texte([['الولد يفتح الباب', 'اليوم في السوق']] * 9).lisible, 'sans ses voyelles, un texte ne dit pas ce que l’on entend')

    def test_ce_que_le_compte_rendu_annonce(self):
        """Une partie perdue dans une voix bien calée, trop peu de débuts confirmés, des paroles non contrôlées : l'outil le dit chaque fois."""
        info = dict(fois=1, demi=[1.5, 1.5], biais=0., ecarts=np.zeros(30), redits=[], reconnues=.9, confirmes=.95, repris=False, souffles=.97, faibles=[])

        def ici(*a):
            dit = io.StringIO()
            with mock.patch.object(sys, 'argv', ['preparer.py', *map(str, a)]), contextlib.redirect_stdout(dit):
                preparer.main()
            return dit.getvalue()
        for k, (plus, phrase) in enumerate((({}, ''), (dict(confirmes=.55), 'RÉSULTAT INCERTAIN : trop peu de débuts sont confirmés par les paroles. Écoute-les tous'),
                                            (dict(reconnues=.3), 'RÉSULTAT INCERTAIN : les paroles ne se reconnaissent pas'), (dict(reconnues=None, confirmes=None), 'RÉSULTAT INCERTAIN : les paroles n’ont pas pu être contrôlées'),
                                            (dict(faibles=[(61000, 9, 95000, 17)]), 'à écouter en entier, de 1:01 à 1:35 (vers 10 à 18)'),
                                            (dict(faibles=[(k * 5000, k, k * 5000 + 4000, k) for k in range(10)]), 'et 2 autres zones à écouter en entier, entre 0:40 et 0:49 : 0:40-0:44, 0:45-0:49'),
                                            (dict(ecarts=np.append(np.nan, np.zeros(29))), 'dans ton calage, mais pas entendus : vers 1'),
                                            (dict(repris=True, ecarts=np.full(30, 1.)), 'ton calage était faux presque partout'),
                                            (dict(souffles=.12), 'silences : 12 % des débuts suivent un silence de la voix. Elle enchaîne ses vers'))):
            def caler(x, v, lus, fin, *_, plus=plus):
                return [m for ms, i in lus for m in ([ms, i, 1], [ms + 1500, i, 2])], [.1] * len(lus), {**info, **plus}
            with self.subTest(phrase), mock.patch.object(paroles, 'caler', caler):
                dit, _, _ = self.recite(f'annonce-{k}', None, lambda l, fin: l, lancer=ici)
                self.assertIn(phrase, dit)
                self.assertEqual('INCERTAIN' in dit, 'INCERTAIN' in phrase, dit)
                self.assertEqual('faux presque partout' in dit, 'faux presque partout' in phrase, dit)

    def test_les_titres_d_un_texte(self):
        """Un livre a ses chapitres : ils ne sont pas des vers, et la fiche peut en donner d'autres."""
        d = self.base / 'titres'
        self.poser(d)
        (d / 'vers.txt').write_text('# Le matin\n' + '\n'.join(VERS[:2]) + '\n# Le soir\n' + '\n'.join(VERS[2:]), encoding='utf-8')
        dit = self.lancer('proposer', d / 'fiche.json', '--a-caler')
        with zipfile.ZipFile(d / 'essai-pre-a-caler.zip') as z:
            f = json.loads(z.read('oeuvre.json'))
        self.assertEqual((len(f['vers']), f['parties']), (len(VERS), [[0, 'Le matin'], [2, 'Le soir']]), dit)
        self.ecrire(d, parties=[[1, 'Midi']])
        self.lancer('proposer', d / 'fiche.json', '--a-caler')
        with zipfile.ZipFile(d / 'essai-pre-a-caler.zip') as z:
            self.assertEqual(json.loads(z.read('oeuvre.json'))['parties'], [[1, 'Midi']])

    def test_le_texte_d_un_autre_enregistrement(self):
        """Les paroles ne se reconnaissent pas : l'outil le dit, au lieu de rendre un calage qui a l'air juste."""
        dit, _, _ = self.recite('autre-texte', essai.phrases(30, 9), lambda l, fin: l)
        self.assertIn('RÉSULTAT INCERTAIN : les paroles ne se reconnaissent pas', dit)

    def test_lire_des_sous_titres(self):
        """Ce qu'on en tire, et ce qu'on refuse en le nommant."""
        a, b, c = essai.phrases(3)
        brut = '\ufeff' + srt([a, b, c], [[0, 0], [4000, 1], [8000, 0], [12000, 2]], 16000).replace('\n', '\r\n').replace(a[0], f'<i>{a[0]}</i>', 1)
        l, relire = soustitres.lire(brut)
        self.assertEqual((relire, [(x.debut, x.fin, x.nom) for x in l]), ([], [(0, 3999, 'sous-titre 1 (00:00:00)'), (4000, 7999, 'sous-titre 2 (00:00:04)'),
                                                                                (8000, 11999, 'sous-titre 3 (00:00:08)'), (12000, 15999, 'sous-titre 4 (00:00:12)')]))
        lus, relire = soustitres.colonnes(l)
        self.assertEqual((relire, lus), ([], [[*v, essai.phonetique(v)] for v in (a, b, a, c)]))
        vers, ordre = soustitres.ordonner(lus)
        self.assertEqual((len(vers), ordre, soustitres.situer(lus, [[*c], [*a], [*b]])), (3, [0, 1, 0, 2], [1, 2, 1, 0]))
        for texte, phrase in (('', 'aucun sous-titre'), ('[00:01.00]x\n[00:04.00]y', 'aucun sous-titre'), ('00:01 --> 00:02\nx', 'ligne 1 : ce temps ne se lit pas'), ('0:00:01.000,0:00:03.000\nx', 'ligne 1 : ce temps ne se lit pas'),
                              ('00:00:05,000 --> 00:00:04,000\nx', 'finit avant de commencer'), ('00:00:05,000 --> 00:00:06,000\n\n', 'aucun texte'), ('Mon essai\n\n' + brut[1:], 'ligne 1 : ce texte vient avant le premier temps'),
                              ('00:00:05,000 --> 00:00:06,000\nx\n\n00:00:04,000 --> 00:00:07,000\ny', 'ligne 4 : ce sous-titre commence avant'),
                              (f'00:00:05,000 --> 00:00:06,000\n{a[0]}\n\n00:00:05,000 --> 00:00:07,000\n{b[0]}', 'commencent au même instant')):
            with self.subTest(phrase), self.assertRaisesRegex(AssertionError, phrase):
                soustitres.lire(texte)
        with self.assertRaisesRegex(AssertionError, 'aucun vers du texte'):
            soustitres.situer(lus, [[*c]])

    def test_des_sous_titres_de_toutes_provenances(self):
        """Tout ce que les logiciels en font : le texte reste entier et dans sa colonne, ou l'outil le dit."""
        vers = essai.phrases(3)
        attendu = [[*v, essai.phonetique(v)] for v in vers]
        temps = [[0, 0], [4000, 1], [8000, 2]]
        brut = srt(vers, temps, 12000)

        def lus(texte):
            l, relire = soustitres.lire(texte)
            v, suite = soustitres.colonnes(l)
            return v, relire + suite
        vtt = re.sub(r'(?m)^(\d)$', r'vers-\1', brut).replace(',000', '.000').replace(',999', '.999 align:start')
        for quoi, texte in {
                'des flèches changées': brut.replace('-->', '→', 1).replace('-->', '—>', 1).replace('-->', '--&gt;', 1), 'sans lignes vides': brut.replace('\n\n', '\n'), 'sans numéros': re.sub(r'(?m)^\d\n', '', brut),
                'un .vtt': 'WEBVTT - essai\nKind: captions\n\nSTYLE\n::cue { color: red }\n\n' + vtt.replace('\n\n', '\n\nNOTE une remarque\nsur deux lignes\n\n', 1),
                'des signes invisibles': brut.replace(vers[0][0], '\u200f&rlm;' + vers[0][0]).replace(' * ', '&nbsp;*&nbsp;'), 'deux moitiés sur deux lignes': brut.replace(' * ', '\n'),
                'un <br>': brut.replace(' * ', '<br>'), 'une étoile en bout de ligne': brut.replace(' * ', ' *\n'), 'pliés au mauvais mot': re.sub(r'(?m)^(\S+ \S+ \S+ \* \S+) ', r'\1\n', brut),
                'une tabulation, de longs blancs': brut.replace(' * ', '\t', 1).replace(' * ', '      '), 'des signes seuls': brut.replace(vers[1][0], '♪\n(2)\n' + vers[1][0]),
                'une phonétique sur deux lignes': re.sub(r'(?m)^(al-.*), (.*)$', r'\1\n\2', brut)}.items():
            with self.subTest(quoi):
                self.assertEqual(lus(texte), (attendu, []))
        with self.subTest('une traduction sans phonétique reste une traduction'):
            francais = lambda v: '\nLe marchand dessine le pont, puis il écrit la leçon'
            self.assertEqual(lus(srt(vers, temps, 12000, francais)), ([[*v, '', francais(v)[1:]] for v in vers], []))
            self.assertEqual(lus(srt(vers, temps, 12000, lambda v: f'\n{essai.phonetique(v)}\n-\nTurjuman wu fi')), ([[*v, essai.phonetique(v), '', 'Turjuman wu fi'] for v in vers], []))
            self.assertEqual(lus(srt(vers, temps, 12000, lambda v: f'\n{essai.phonetique(v)}\nLe marchand (الْبَائِعُ) dit <<le pont>>')), ([[*v, essai.phonetique(v), 'Le marchand (الْبَائِعُ) dit <<le pont>>'] for v in vers], []))
        with self.subTest('deux langues à la suite'):
            self.assertEqual(lus(re.sub(r'(?m)^((?:\d\d:){2}.*)\n(.*)\n(al-.*)$', r'\1\n\2\n\n\1\n\3', brut)), (attendu, []))
        for quoi, texte, note in (
                ('une ligne vide au milieu', brut.replace('\nal-', '\n\nal-', 1), 'sous-titre 1 (00:00:00) : une ligne vide le coupe'), ('un sous-titre vide', brut + '\n4\n00:00:12,000 --> 00:00:13,000\n♪\n', 'sous-titre 4 (00:00:12) : sans texte'),
                ('une ligne de trop', brut.replace('\n\n', '\nune ligne de plus\n\n', 1), 'sous-titre 1 (00:00:00) : plus de lignes que les autres'), ('un chiffre', brut.replace(vers[1][0], '(2) ' + vers[1][0]), 'sous-titre 2 (00:00:04) : un chiffre dans l’arabe'),
                ('une phonétique d’un autre vers', brut.replace(attendu[1][2], attendu[2][2]), 'sous-titre 2 (00:00:04) : sa phonétique dit autre chose'), ('une lettre d’écart', brut.replace('mu ', 'bu ', 1), 'diffèrent de 1 consonne'),
                ('pliés au mauvais mot, sans étoile', re.sub(r'(?m)^(\S+ \S+ \S+) \* (\S+) ', r'\1 \2\n', brut), 'La phonétique la fait finir après')):
            with self.subTest(quoi):
                self.assertIn(note, ' ; '.join(f'{qui} : {pourquoi}' for qui, pourquoi in lus(texte)[1]))
        # Un vers d'une pièce se coupe au mot que montre la virgule de la phonétique ; sans elle, au mètre ; et si trois phrases n'en ont pas, la coupe reste à dire.
        une = brut.replace(' * ', ' ')
        self.assertEqual(lus(une), (attendu, []))
        v, relire = lus(srt(vers, temps, 12000, lambda v: '').replace(' * ', ' '))
        self.assertEqual((v, len(relire), 'mets une étoile entre les deux' in relire[0][1]), ([[' '.join(x), ''] for x in vers], 1, True))
        with self.subTest('au mètre'):
            huit = essai.phrases(8, 1)
            self.assertEqual(lus(srt(huit, [[k * 4000, k] for k in range(8)], 32000, lambda v: '').replace(' * ', ' ')), ([list(x) for x in huit], []))
        for quoi, texte, phrase in (
                ('deux vers ensemble', brut.replace(vers[0][1], vers[0][1] + '\n' + ' * '.join(vers[1]), 1), 'sous-titre 1 .* en 3 morceaux'),
                ('un générique', '1\n00:00:00,000 --> 00:00:01,000\nSous-titres : essai\n\n2\n00:00:01,500 --> 00:00:02,000\nla suite\n\n' + brut.replace('00:00:', '00:01:'), 'rien en arabe : sous-titre 1 .*, sous-titre 2 .* Ôte du fichier'),
                ('un texte de PDF', '1\n00:00:00,000 --> 00:00:01,000\n\ufe8d\ufedf\ufeee\ufedf\ufeaa\n', 'vient d’un PDF')):
            with self.subTest(quoi), self.assertRaisesRegex(AssertionError, phrase):
                lus(texte)
        for code in ('utf-16', 'utf-16-le', 'utf-16-be', 'utf-8-sig'):
            (self.d / 'v.srt').write_bytes(brut.encode(code))
            self.assertEqual(lus(preparer.lire(self.d / 'v.srt')), (attendu, []), code)

    def test_des_vers_qui_se_ressemblent(self):
        """Une reprise mal recopiée ferait un vers de trop ; et un vers n'est pas pris pour son voisin, qui n'en diffère que d'un mot."""
        vers = [*essai.phrases(6)]
        faute = (vers[2][0].replace('ال', 'ا', 1), vers[2][1])
        self.assertEqual(soustitres.presque([*vers[:3], faute, *vers[3:]]), [(3, 2)])
        self.assertEqual(soustitres.presque(essai.phrases(48)), [])
        voisins = [('الْوَلَدُ يَفْتَحُ الْبَابَ', f'{m} فِي السُّوقِ الْكَبِيرِ خَلْفَ الْمَخْزَنِ') for m in ('الْيَوْمَ', 'غَدًا', 'أَمْسِ', 'الْآنَ')]
        lus = lambda l: [(voisins[i][0].replace('يَفْتَحُ', 'يَفْتَحُو', 1), voisins[i][1]) for i in l]      # une seconde copie, à une lettre près
        for ordre in ([0, 1, 1, 2, 3], [0, 1, 3], [0, 1, 2, 1, 3]):
            self.assertEqual(soustitres.situer(lus(ordre), voisins), ordre)
        self.assertEqual(soustitres.situer([vers[i] for i in (0, 1, 2, 0, 0)], [*vers[:3], vers[0]]), [0, 1, 2, 3, 3])      # un vers qui revient à la fin du texte, puis s'y redit

    def test_une_fiche_et_ses_sous_titres(self):
        d, vers = self.base / 'calages', essai.phrases(4)
        self.poser(d)
        fin = self.sons['kurel'][1][-1][0] + 1000
        for texte, voix, phrase in (
                (srt(vers, [[i * 3000, i] for i in range(4)], fin), dict(debut=2), 'ôte « debut »'),
                (srt(vers, [[i * 60000, i] for i in range(4)], 240000), {}, 'ils ne vont pas ensemble'),
                (srt(vers, [[i * 3000, i] for i in range(4)], fin), {}, 'ces sous-titres ne disent aucun vers du texte'),
                ('rien', {}, 'aucun sous-titre dans ce fichier')):
            with self.subTest(phrase):
                (d / 'k.srt').write_text(texte, encoding='utf-8')
                self.ecrire(d, voix={'kurel': dict(calage='k.srt', **voix)})
                self.lancer('proposer', d / 'fiche.json', refus=phrase)
        for plus, phrase in ((dict(texte='k.srt'), 'n’est pas un texte seul : si le texte est dans les sous-titres, ôte « texte »'), (dict(texte='absent.txt'), 'est introuvable : si le texte est dans les sous-titres'),
                             (dict(calage='k.srt'), '« calage » s’écrit dans la voix qu’il cale'), (dict(voix={'kurel': dict(calage=True)}), 'voix 1 : « calage » s’écrit entre guillemets')):
            with self.subTest(phrase):
                self.ecrire(d, **{'voix': {'kurel': dict(calage='k.srt')}, **plus})
                self.lancer('proposer', d / 'fiche.json', refus=phrase)
        self.ecrire(d, texte=None, voix={'kurel': dict(calage='k.srt')})
        (d / 'k.srt').write_text(srt(vers, [[i * 3000, i] for i in range(4)], fin), encoding='utf-8')
        self.lancer('proposer', d / 'fiche.json', '--jusqua', '2', refus='--jusqua ne sert pas avec un « calage »')

    def test_une_tres_longue_voix(self):
        """Plus de deux heures ne tiennent pas dans une œuvre au débit habituel. La limite est abaissée ici, pour un son court."""
        son = (self.recu / 'kurel.wav').read_bytes()
        entier, duree, debit = preparer.a_ecouter(son)
        self.assertEqual(debit, 40)
        with mock.patch.object(preparer, 'OEUVRE', .6 * len(entier)):
            f, d, debit = preparer.a_ecouter(son)
            self.assertEqual((d, len(f) <= preparer.OEUVRE), (duree, True))
            self.assertTrue(preparer.MOINDRE <= debit < 40, debit)
            with self.assertRaisesRegex(AssertionError, 'trop long pour une seule œuvre'):       # déjà encodée ici : jamais une seconde fois
                preparer.a_ecouter(entier)
        with mock.patch.object(preparer, 'OEUVRE', .3 * len(entier)), self.assertRaisesRegex(AssertionError, 'Partage l’enregistrement et son texte'):
            preparer.a_ecouter(son)

    def test_des_instants_qui_avancent(self):
        r = [[0, 0, 1], [900, 0, 2], [2000, 1, 1], [1500, 1, 2], [1800, 2, 1], [2600, 2, 2], [4000, 3, 1], [9000, 4, 1]]
        self.assertEqual(preparer.en_ordre(r, [.1, .2, .3, .4, .5], 9000), ([[0, 0, 1], [900, 0, 2], [2000, 1, 1], [2600, 2, 2], [4000, 3, 1]], [.1, .2, .4]))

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
        self.assertIn('Texte repris de vers.txt : 1 vers changé depuis l’œuvre vérifiée (2)', self.publier(self.verifier(changer=deplacer)))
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
        self.refuser('le texte de la fiche (vers.txt) a 3 vers et l’œuvre calée 4', self.verifier())
        (self.recu / 'vers.txt').write_text('\n'.join(v.split('|')[0] for v in VERS), encoding='utf-8')
        self.refuser('vers.txt n’a pas la traduction française que porte l’œuvre vérifiée', self.verifier())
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
        # D'autres vers, même en même nombre : elle ne dit pas ceux-là, et n'est pas prise pour leur voix.
        (self.recu / 'vers.txt').write_text('\n'.join(essai.phrases(4, 5)[k][0] + ' * ' + essai.phrases(4, 5)[k][1] + ' | | Texte d’essai' for k in range(4)), encoding='utf-8')
        self.refuser('Kurel d’essai : cette voix est en ligne avec un autre texte', self.verifier(changer=seule))
        (self.recu / 'vers.txt').write_text('\n'.join(VERS), encoding='utf-8')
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
        self.refuser('la place 2 de ce recueil est déjà prise par « Le pré', autre())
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
