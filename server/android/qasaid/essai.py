"""Des chants d'essai : sons de synthèse, sans parole et sans personne, dont on connaît les repères à la milliseconde.
Ils servent au jeu d'exemple et à mesurer la justesse des repères proposés ; ce ne sont jamais des récitations.

Tous les vers ont le même mètre et le même air, avec des voyelles différentes ; une reprise redit les mêmes voyelles.

    python3 essai.py 24          la justesse des repères proposés, sur 24 tirages de chaque situation (trois minutes sur quatre cœurs)"""
import numpy as np

F = 16000
VOYELLES = np.array([[730, 1090, 2440], [270, 2290, 3010], [300, 870, 2240], [570, 840, 2410], [530, 1840, 2480], [440, 1020, 2240]], float)
METRE = [1, 2, 2, 1, 2, 2, 2, 1, 2, 3]      # brèves et longues d'une moitié de vers
AIRS = [[0, 2, 4, 4, 5, 4, 2, 4, 2, 0], [4, 5, 7, 7, 5, 4, 5, 4, 2, 0]]


def syllabe(hz, avant, voyelle, duree, alea, souffle):
    """Une syllabe chantée : attaque, voyelle, légère ondulation, et la fin qui baisse."""
    n = int(duree * F)
    t = np.arange(n) / F
    glisse = avant * (hz / avant) ** np.clip(t / .05, 0, 1)
    f0 = glisse * (1 + .006 * np.sin(2 * np.pi * 5.3 * t + alea.uniform(0, 6)))
    phase = 2 * np.pi * np.cumsum(f0) / F + alea.uniform(0, 6)
    k = np.arange(1, int(3800 / hz) + 1)[:, None]
    formants = sum(a * np.exp(-((k * hz - f) / l) ** 2) for f, l, a in zip(voyelle, (110, 160, 260), (1, .6, .25))) + .02
    y = ((formants / k ** .35) * np.sin(k * phase)).sum(0)
    y += souffle * alea.normal(0, 1, n) * np.exp(-t / .03)
    attaque, fin = alea.uniform(.018, .045), min(.09, duree / 3)
    return y * np.clip(t / attaque, 0, 1) * np.clip((duree - t) / fin, 0, 1) ** .7


def voix(syllabes, tonique, alea, personnes=1, souffle=.05):
    """Une moitié de vers, par une personne ou par un groupe : chacun un peu décalé et un peu à côté."""
    total = sum(d for *_, d in syllabes)
    y = np.zeros(int((total + .2) * F))
    for p in range(personnes):
        ecart = 0 if personnes == 1 else alea.normal(0, .02)
        hauteur = tonique * 2 ** ((0 if personnes == 1 else alea.normal(0, .12)) / 12) * (1 if p % 3 else 1 if personnes == 1 else .5)
        t, avant = max(0, ecart), None
        for note, voyelle, duree in syllabes:
            hz = hauteur * 2 ** (note / 12)
            s = syllabe(hz, avant or hz * .97, voyelle * alea.normal(1, .02), duree, alea, souffle)
            i = int(t * F)
            y[i:i + len(s)] += s[:len(y) - i]
            t, avant = t + duree, hz
    return y / personnes ** .6


def chant(vers=8, style='rajass', graine=1, pas=.17, reprises=0, refrain=0, intro=0., pauses=(.10, .45), liberte=.05, bruit=.002, echo=0., tonique=None, tuile=0.):
    """Rend (son 16 kHz, repères exacts). reprises : fois où chaque vers est redit ; refrain : un refrain tous les n vers ;
    liberte : écart d'une syllabe à l'autre ; echo : réverbération ; tuile : chevauchement d'un passage sur le suivant, en secondes."""
    alea = np.random.default_rng(graine)
    tonique = tonique or alea.uniform(150, 210)
    paroles = [[VOYELLES[alea.integers(0, 6, len(METRE))] for _ in range(2)] for _ in range(vers)]
    rappel = [VOYELLES[alea.integers(0, 6, len(METRE))]]
    y, r, place = [], [], intro
    allure = 1.

    def poser(moities, marque, v, personnes, airs):
        nonlocal place, allure
        allure = float(np.clip(allure + alea.normal(0, .012), .9, 1.12))
        for h, (mots, air) in enumerate(zip(moities, airs)):
            syl = [(n, m, max(.09, d * pas * allure * alea.normal(1, liberte))) for n, m, d in zip(air, mots, METRE)]
            r.append((place, v, marque if not h else 2))
            y.append((place, voix(syl, tonique, alea, personnes)))
            place += sum(d for *_, d in syl) + alea.uniform(*pauses) * (.6 if h == 0 and len(moities) > 1 else 1)
        place -= tuile

    for v in range(vers):
        poser(paroles[v], 1, v, 1 if style == 'rajass' or reprises else 6, AIRS)
        for _ in range(reprises):
            poser(paroles[v], 0, v, 6 if style == 'kurel' else 1, AIRS)
        if refrain and v % refrain == refrain - 1 and v < vers - 1:
            poser(rappel, 0, -1, 6 if style == 'kurel' else 1, [[7, 7, 5, 4, 5, 7, 9, 7, 5, 4]])
    son = np.zeros(int((place + .8) * F))
    for t, s in y:
        i = int(t * F)
        son[i:i + len(s)] += s[:len(son) - i]
    if intro:
        d = np.arange(int(max(0, intro - .7) * F)) / F
        son[int(.2 * F):int(.2 * F) + len(d)] += .5 * np.sin(2 * np.pi * tonique * d) * np.clip(d / .3, 0, 1) * np.clip((d[-1] - d) / .5, 0, 1) if len(d) else 0
    if echo:
        queue = alea.normal(0, 1, int(.9 * F)) * np.exp(-np.arange(int(.9 * F)) / F / .22)
        n = len(son) + len(queue)
        son = son + echo * np.fft.irfft(np.fft.rfft(son, n) * np.fft.rfft(queue / np.sqrt((queue ** 2).sum()), n), n)[:len(son)]
    son = son + bruit * alea.normal(0, 1, len(son)) * np.abs(son).max()
    son *= .5 / np.abs(son).max()
    return son.astype(np.float32), [[int(round(t * 1000)), v, m] for t, v, m in r]


# ---- La justesse des repères proposés ----

SITUATIONS = {
    'solo, une respiration entre les vers': dict(style='rajass'),
    'groupe, une respiration entre les vers': dict(style='kurel', echo=.12),
    'groupe, chaque vers repris': dict(style='kurel', reprises=1, echo=.12),
    'groupe, un refrain tous les trois vers': dict(style='kurel', refrain=3, echo=.12),
    'solo, sans pause': dict(style='rajass', pauses=(0, .05)),
    'groupe, sans pause': dict(style='kurel', pauses=(0, .05)),
    'groupe, sans pause, avec écho': dict(style='kurel', pauses=(0, .05), echo=.25),
    'groupe, chaque vers empiète sur le suivant': dict(style='kurel', pauses=(0, .05), echo=.12, tuile=.15),
    'solo, après une introduction': dict(style='rajass', intro=1),
    'groupe, après une introduction': dict(style='kurel', intro=1, echo=.12),
}
AIDES = ('seul', 'le début donné', 'trois vers au doigt')


def mesurer(tache):
    """Un chant de dix vers, proposé trois fois. Rend, pour chaque aide, (part des débuts justes à 0,15 s, plus grand doute)."""
    import preparer
    import reperes
    k, graine = dict(SITUATIONS[tache[0]]), tache[1]
    alea = np.random.default_rng(1000 + graine)
    if 'intro' in k:
        k['intro'] = float(alea.uniform(3, 14))
    x, vrais = chant(vers=10, graine=300 + graine, pas=float(alea.uniform(.105, .17)), **k)
    quatrieme = next(i for i, r in enumerate(vrais) if r[1:] == [3, 1])
    doigt = [[int(ms + 120 + alea.normal(0, 60)), v, m] for ms, v, m in vrais[:quatrieme] if m != 2]      # un doigt arrive un peu tard, et tremble
    l = []
    for aide in ((), [[round(vrais[0][0] / 500) * 500, 0, 1]], doigt):
        try:
            propose, doute, _ = reperes.proposer(x, 10, aide)
            l.append((float(np.mean([e is not None and abs(e) <= 150 for e in preparer.ecarts(vrais, propose).values()])), max(doute)))
        except SystemExit:
            l.append((0., 1.))
    return l


if __name__ == '__main__':
    import sys
    from multiprocessing import Pool
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 6
    taches = [(s, g) for g in range(n) for s in SITUATIONS]
    with Pool() as p:
        r = dict(zip(taches, p.map(mesurer, taches, chunksize=1)))
    for s in SITUATIONS:
        print(s.ljust(44), ' | '.join(f"{a} : {np.mean([r[s, g][i][0] for g in range(n)]):4.0%}, entiers {sum(r[s, g][i][0] == 1 for g in range(n))}/{n}" for i, a in enumerate(AIDES)))
    # Mal calé : moins de neuf débuts justes sur dix. « RÉSULTAT INCERTAIN » suit le seuil de preparer.py : un doute de 0,55, ou de 0,7 quand trois débuts
    # sont déjà posés au doigt ; au-delà de 0,45, un passage est donné à écouter d'abord.
    for i, a in enumerate(AIDES):
        seuil = .7 if i == 2 else .55
        faux, presque, bons = ([d for x in r.values() for j, d in [x[i]] if bas <= j < haut] for bas, haut in ((0, .9 - 1e-9), (.9 - 1e-9, 1), (.9 - 1e-9, 2)))
        print(f"{a} : {len(faux)} chants mal calés, dont {sum(d > seuil for d in faux)} annoncés incertains et {sum(d > .45 for d in faux)} avec un passage à écouter d’abord ; "
              f"{len(bons)} bien calés, dont {sum(d > seuil for d in bons)} annoncés incertains à tort ; "
              f"parmi eux, {len(presque)} gardent un début faux, dont {sum(d > .45 for d in presque)} avec un passage à écouter d’abord")
