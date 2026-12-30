"""Le calage des mots, sur des récitations de synthèse. Usage : python3 server/android/recitations/mots_test.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402

import decouper as D  # noqa: E402
import mots as M  # noqa: E402
from fabrique import recitation  # noqa: E402


def dire(s, a, ordre=None, souffles=(), lecture='h', change=None):
    """Un verset dit mot à mot ; un souffle après les mots nommés. Rend la suite calée et le vrai début de chaque mot."""
    mots = M.mots_de(lecture)[s - 1][a - 1]
    ordre = list(ordre or range(len(mots)))
    w, entendu, vrais = recitation([(str(i), mots[k], {'pause': .8 if i in souffles or i == len(ordre) - 1 else 0, **(change or {}).get(i, {})}) for i, k in enumerate(ordre)])
    r = M.caler(*D.lettres(entendu), D.energie(w), mots, M.ouverture(s, a))
    return r, [vrais[str(i)] for i in range(len(ordre))], mots


class Mots(unittest.TestCase):
    def juste(self, r, vrais, ordre, ecart=200):
        dits = [(t, k) for t, k in r if k >= 0]
        self.assertEqual([k for _, k in dits], ordre)
        for (t, k), (de, _) in zip(dits, vrais):
            self.assertLess(abs(t - de), ecart, (k, t, de))
        self.assertEqual(r[-1][1], -1)
        self.assertEqual(sorted(t for t, _ in r), [t for t, _ in r])

    def test_les_mots_sont_ceux_de_l_application(self):
        """Autant de mots que l'écran en montre : 77 433 en Hafs, et la basmala de la Fâtiha en Warsh."""
        for lecture, total in (('h', 77433), ('w', 77431)):
            t = M.mots_de(lecture)
            self.assertEqual((len(t), sum(map(len, t)), sum(len(v) for s in t for v in s)), (114, 6236, total))
            self.assertTrue(all(m for s in t for v in s for m in v), 'chaque mot a au moins une lettre')

    def test_un_verset_d_une_traite(self):
        r, vrais, mots = dire(2, 255)
        self.juste(r, vrais, list(range(len(mots))))
        self.assertLess(abs(r[-1][0] - vrais[-1][1]), 200)

    def test_un_souffle_au_milieu(self):
        r, vrais, mots = dire(67, 3, souffles=(6,))
        self.juste(r, vrais, list(range(len(mots))))
        i = [k for _, k in r].index(-2)
        self.assertEqual((r[i - 1][1], r[i + 1][1]), (6, 7))
        self.assertLess(abs(r[i][0] - vrais[6][1]), 150)
        self.assertEqual([k for _, k in r].count(-2), 1)

    def test_quelques_mots_repris(self):
        """Il reprend son souffle et revient trois mots en arrière : la lumière y revient aussi."""
        n = len(M.mots_de('h')[1][282 - 1][:30])
        ordre = [*range(12), *range(9, len(M.mots_de('h')[1][281]))]
        r, vrais, _ = dire(2, 282, ordre, souffles=(11,))
        self.assertEqual(n, 30)
        self.juste(r, vrais, ordre)

    def test_l_echo_de_la_salle(self):
        """Après un mot, la salle résonne encore : le son baisse sans se taire. La lumière s'arrête avec la voix, pas avec l'écho ; une formule dite après le verset n'est pas de lui."""
        mots = M.mots_de('h')[94][7]
        plus = D.code('بلى وانا على ذلك من الشاهدين')
        w, entendu, vrais = recitation([*((str(k), m, {'pause': 1.6 if k in (1, 3) else 0}) for k, m in enumerate(mots)), ('apres', plus, {})])
        w = w.astype(float)
        for k in (1, 3):
            de = vrais[str(k)][1] * 16
            n = min(len(w) - de, 25600)
            w[de:de + n] += np.random.default_rng(k).standard_normal(n) * 700 * np.exp(-np.arange(n) / 16000)
        r = M.caler(*D.lettres(entendu), D.energie(w.astype('<i2')), mots)
        self.assertEqual([k for _, k in r], [0, 1, -2, 2, 3, -1])
        self.assertLess(abs(r[2][0] - vrais['1'][1]), 200)
        self.assertLess(abs(r[-1][0] - vrais['3'][1]), 200)

    def test_un_mot_mal_entendu_garde_sa_place(self):
        mots = M.mots_de('h')[1][254]
        r, vrais, _ = dire(2, 255, change={8: {'sourd': range(len(mots[8]))}})
        self.juste(r, vrais, list(range(len(mots))), 700)

    def test_un_verset_court_ou_muet(self):
        """Un seul mot, ou presque rien d'entendu : la voix se partage entre les mots. Un verset long que l'on n'entend pas n'est pas calé."""
        r, vrais, _ = dire(55, 1)
        self.assertEqual([k for _, k in r], [0, -1])
        self.assertLess(abs(r[0][0] - vrais[0][0]), 200)
        r, vrais, mots = dire(112, 1, change={i: {'sourd': range(9)} for i in range(4)})
        self.juste(r, vrais, [0, 1, 2, 3], 500)
        self.assertIsNone(dire(2, 255, change={i: {'sourd': range(20)} for i in range(50)})[0])

    def test_un_verset_sans_duree_et_une_lettre_avant_l_heure(self):
        """Ce que le premier récitant reçu en ZIP a montré : un verset absent ne dure rien, et l'oreille donne parfois la première lettre un rien avant le début du fichier."""
        mots = M.mots_de('h')[28][0]
        self.assertIsNone(M.caler(*D.lettres([]), np.zeros(0), mots, M.ouverture(29, 1)))
        w, entendu, _ = recitation([(str(i), m, {}) for i, m in enumerate(M.mots_de('h')[111][0])])
        codes, t = D.lettres(entendu)
        t = np.concatenate([[-.04], t[1:] + 1.])
        r = M.caler(codes, t, np.concatenate([np.full(100, -80.), D.energie(w)]), M.mots_de('h')[111][0])
        self.assertEqual([k for _, k in r if k >= 0], [0, 1, 2, 3])

    def test_warsh_a_ses_mots(self):
        r, vrais, mots = dire(1, 4, lecture='w')
        self.juste(r, vrais, list(range(len(mots))))
        self.assertEqual(len(M.mots_de('w')[0][0]), 4)

    def test_ce_qui_s_ecrit_se_relit(self):
        suite = [[80, 0], [480, 1], [960, -2], [1560, 2], [2280, 1], [3000, 2], [3160, -1]]
        self.assertEqual(M.lire(M.ecrire(suite)), suite)
        self.assertEqual(M.chaine(suite), '#+{-0|!"33%')      # la même chaîne que dans ecoute.test.cjs
        self.assertEqual(M.chaine([[0, 0], [3200, 1], [3200, -1]]), '!q!!')


if __name__ == '__main__':
    unittest.main()
