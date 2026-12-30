"""La découpe, sur des récitations de synthèse. Usage : python3 server/android/recitations/decouper_test.py"""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import decouper as D  # noqa: E402
from fabrique import recitation, sourate  # noqa: E402


class Decoupe(unittest.TestCase):
    def juste(self, r, vrais, sauf=()):
        """Chaque verset part et finit dans le silence qui le borde : aucune voix de perdue, ni prise au voisin."""
        for k, (de, a) in vrais.items():
            if ':' in k and k not in sauf:
                x, y = r['versets'][k]
                self.assertTrue(de - 400 < x <= de + 20 and a - 20 <= y < a + 950, (k, (x, y), (de, a)))

    def test_une_sourate_entiere(self):
        for lecture in 'hw':
            w, entendu, vrais = recitation(sourate(36, lecture))
            r = D.decouper(w, entendu, lecture)
            self.assertEqual((r['sourates'], r['manque'], r['muets'], len(r['versets']), r['reconnu']), ([36], [], [], 83, 1.0), lecture)
            [temoin] = r['coupes']                 # rien n'est douteux : une seule coupe, prise au milieu, s'écoute quand même
            self.assertEqual((temoin['doute'], temoin['places']), ('temoin', [[temoin['fin'], temoin['debut']]]))
            self.assertEqual((r['versets'][temoin['avant']][1], r['versets'][temoin['apres']][0]), (temoin['fin'], temoin['debut']))
            self.juste(r, vrais)

    def test_un_silence_dans_un_mot(self):
        """Une consonne tenue fait un silence plus long que la pause : la coupe ne tombe pas dedans, même quand la fin du mot a été mal entendue."""
        n = len(D.texte('h')[66][3])
        w, entendu, vrais = recitation(sourate(67, change={4: {'trou': (n - 2, .55), 'sourd': (n - 2, n - 1), 'pause': .35}}))
        self.juste(D.decouper(w, entendu, 'h'), vrais)

    def test_un_verset_que_l_on_n_a_pas_entendu(self):
        w, entendu, vrais = recitation(sourate(67, change={7: {'sourd': range(200)}}))
        r = D.decouper(w, entendu, 'h')
        self.assertEqual((r['manque'], r['muets'], len(r['versets'])), ([], ['67:7'], 30))
        self.juste(r, vrais)
        self.assertEqual({(c['avant'], c['apres']) for c in r['coupes']}, {('67:6', '67:7'), ('67:7', '67:8')})
        for c in r['coupes']:
            self.assertIn([c['fin'], c['debut']], c['places'])
            self.assertGreater(len(c['places']), 1)

    def test_un_verset_passe(self):
        """Le récitant l'a sauté : rien n'est inventé, il reste à placer, sans durée."""
        w, entendu, vrais = recitation(sourate(67, versets=[a for a in range(1, 31) if a != 7]))
        r = D.decouper(w, entendu, 'h')
        x, y = r['versets']['67:7']
        self.assertLess(y - x, 300)
        self.assertEqual(r['muets'], ['67:7'])
        self.assertTrue(any('67:7' in (c['avant'], c['apres']) for c in r['coupes']))
        self.juste(r, vrais)

    def test_deux_versets_d_un_seul_souffle(self):
        w, entendu, vrais = recitation(sourate(112, change={2: {'pause': 0}}))
        r = D.decouper(w, entendu, 'h')
        self.assertEqual([(c['avant'], c['apres'], c['doute']) for c in r['coupes']], [('112:2', '112:3', 'enchaine')])
        self.juste(r, vrais, ('112:2', '112:3'))
        self.assertLess(abs(r['versets']['112:2'][1] - vrais['112:2'][1]), 400)

    def test_un_souffle_repris(self):
        """Il s'arrête au milieu, revient quelques mots en arrière et va jusqu'au bout : le verset garde les deux."""
        v = D.texte('h')[1][254]
        w, entendu, vrais = recitation([('2:254', D.texte('h')[1][253], {}), ('debut', v[:90], {}), ('fin', v[70:], {}), ('2:256', D.texte('h')[1][255], {})])
        r = D.decouper(w, entendu, 'h', [2])
        x, y = r['versets']['2:255']
        self.assertTrue(abs(x - vrais['debut'][0]) < 400 and 0 <= y - vrais['fin'][1] < 950, (x, y, vrais))

    def test_un_verset_redit(self):
        """Dit deux fois en entier : le dernier passage compte."""
        l = sourate(112)
        w, entendu, vrais = recitation([*l[:3], ('112:2', l[2][1], {}), *l[3:]])
        self.juste(D.decouper(w, entendu, 'h'), vrais)

    def test_deux_sourates_et_ce_qui_les_entoure(self):
        dire = lambda nom, mots: (nom, D.code(mots), {})
        w, entendu, vrais = recitation([dire('refuge', D.OUVERTURE[0][1]), *sourate(113), dire('sadaqa', D.CLOTURE[1][1]), *sourate(114)])
        r = D.decouper(w, entendu, 'h')
        self.assertEqual((r['sourates'], r['manque'], len(r['versets'])), ([113, 114], [], 11))
        self.juste(r, vrais)

    def test_une_moitie(self):
        w, entendu, vrais = recitation(sourate(67, versets=range(1, 16)))
        r = D.decouper(w, entendu, 'h')
        self.assertEqual((len(r['versets']), len(r['manque']), r['manque'][0]), (15, 15, '67:16'))
        self.juste(r, vrais)

    def test_autre_chose(self):
        with self.assertRaisesRegex(AssertionError, 'aucune'):
            D.decouper(np.zeros(16000, '<i2'), [], 'h')
        w, entendu, _ = recitation([('x', [0, 5, 9] * 12, {})])
        with self.assertRaisesRegex(AssertionError, 'aucune sourate'):
            D.decouper(w, entendu, 'h')

    def test_les_phrases(self):
        w, _, vrais = recitation(sourate(67), pause=.8)
        l = D.phrases(D.silences(D.energie(w)), len(w) // D.IMAGE)
        self.assertTrue(all(a < b for a, b in l) and all(b - 60 <= a2 for (_, b), (a2, _) in zip(l, l[1:])))
        for de, a in vrais.values():           # chacune est entière dans une phrase
            self.assertTrue(any(x * 10 <= de + 20 and a - 20 <= y * 10 for x, y in l), (de, a))


if __name__ == '__main__':
    unittest.main()
