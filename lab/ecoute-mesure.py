"""Ce que le modèle vocal embarqué entend vraiment, fenêtre après fenêtre, sur des récitations publiques.
Sert à régler la détection de l'Apprentissage. Aucun son n'est gardé : seules les lettres reconnues et leurs temps sont écrites.
Usage : python lab/ecoute-mesure.py <sources extraites, avec asr-assets/> [--essai]"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import base64, importlib.util, json, sys, time, urllib.error, urllib.request, zlib
import numpy as np

ICI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('sonde', ICI / 'asr-v5-probe.py')
sonde = importlib.util.module_from_spec(spec); spec.loader.exec_module(sonde)
RATE = 16000
RACINE = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path('.')
CACHE = Path('.ecoute-cache')
SITE = 'https://verses.quran.foundation/'
EA = 'https://everyayah.com/data/'
R = {  # récitant : adresse d'un verset, sans le numéro
    'afasy': SITE + 'Alafasy/mp3/', 'baset': SITE + 'AbdulBaset/Murattal/mp3/', 'baset-m': SITE + 'AbdulBaset/Mujawwad/mp3/',
    'minshawi': SITE + 'Minshawi/Murattal/mp3/', 'sudais': SITE + 'Sudais/mp3/', 'shatri': SITE + 'Shatri/mp3/', 'rifai': SITE + 'Rifai/mp3/',
    'shuraym': SITE + 'Shuraym/mp3/', 'husary': EA + 'Husary_64kbps/', 'husary-mu': EA + 'Husary_Muallim_128kbps/',
    'warsh-dosary': EA + 'warsh/warsh_ibrahim_aldosary_128kbps/', 'warsh-jazairi': EA + 'warsh/warsh_yassin_al_jazaery_64kbps/',
    'warsh-baset': EA + 'warsh/warsh_Abdul_Basit_128kbps/',
}
# Une séance : récitant, puis des morceaux. '67:1-5' versets entiers ; ('67:1',0,4) mots 0 à 3 ; un nombre : silence en secondes.
S = {
    'fatiha': ('afasy', ['1:1-7']), 'mulk': ('afasy', ['67:1-10']), 'rahman': ('afasy', ['55:1-23']), 'baqara': ('afasy', ['2:1-8']),
    'kursi': ('afasy', ['2:255-256']), 'dette': ('afasy', ['2:282']), 'courtes': ('afasy', ['108:1-3', '109:1-6', '112:1-4', '113:1-5', '114:1-6']),
    'lettres': ('afasy', ['19:1-3', '20:1-3', '36:1-3', '50:1', '68:1', '42:1-3']), 'kahf': ('husary', ['18:1-6']), 'yasin': ('minshawi', ['36:1-12']),
    'naba': ('baset', ['78:1-16']), 'duha': ('baset-m', ['93:1-8']), 'waqia': ('sudais', ['56:1-16']), 'ala': ('shatri', ['87:1-19']),
    'inshirah': ('rifai', ['94:1-8', '95:1-8']), 'takwir': ('shuraym', ['81:1-14']), 'muallim': ('husary-mu', ['97:1-5', '103:1-3']),
    'pause': ('afasy', [('67:1', 0, 4), 2.5, ('67:1', 4, 99), .6, ('67:2', 0, 5), 4, ('67:2', 5, 99)]),
    'reprise': ('afasy', ['67:1', .5, ('67:2', 0, 6), .9, ('67:2', 2, 99), .5, ('67:3', 0, 5), 1.2, ('67:3', 0, 99)]),
    'oubli-mot': ('afasy', ['67:1', .5, ('67:2', 0, 3), ('67:2', 4, 99), .5, ('67:3', 0, 5), ('67:3', 7, 99), .5, '67:4']),
    'oubli-verset': ('afasy', ['67:1', .5, '67:2', .5, '67:4', .5, '67:5']),
    'semblable': ('afasy', ['82:1-3', .5, '81:4-6', 2, '82:4-6']), 'jumeau': ('afasy', ['109:1-3', .5, '109:6']),
    'autre': ('afasy', ['67:5', 1, '67:8', 1, '67:6']), 'mot-a-mot': ('afasy', [x for i in range(12) for x in (('67:3', i, i + 1), 1.1)]),
    'hesitant': ('minshawi', [('36:1', 0, 9), 1, ('36:2', 0, 9), .8, ('36:6', 0, 3), 1.5, ('36:6', 1, 4), 2, ('36:6', 3, 99), .7, ('36:7', 0, 4), 3, ('36:7', 4, 99)]),
    'w-fatiha': ('warsh-dosary', ['1:1-7']), 'w-mulk': ('warsh-dosary', ['67:1-10']), 'w-ala': ('warsh-jazairi', ['87:1-19']), 'w-yasin': ('warsh-jazairi', ['36:1-12']),
    'w-baqara': ('warsh-dosary', ['2:1-8']), 'w-duha': ('warsh-dosary', ['93:1-11', '94:1-8']),
}
BRUIT = ('mulk', 'courtes', 'reprise', 'oubli-verset', 'yasin', 'w-mulk')
PROFIL = (.48, .32, 12, 2)  # plus serré que l'application : on peut toujours en sauter ensuite

def fichier(rec, sur, aya):
    f = CACHE / f'{rec}-{sur:03d}{aya:03d}.mp3'
    if not f.exists():
        q = urllib.request.Request(R[rec] + f'{sur:03d}{aya:03d}.mp3', headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(q, timeout=40) as r: d = r.read(12_000_001)
        assert 500 < len(d) <= 12_000_000, len(d)
        f.write_bytes(d)
    return f

moteur = None
def decode(w, temps=False):
    global moteur
    if moteur is None:
        import sherpa_onnx
        a = RACINE / 'asr-assets'
        moteur = sherpa_onnx.OfflineRecognizer.from_zipformer_ctc(model=str(a / 'model.int8.onnx'), tokens=str(a / 'tokens.txt'), num_threads=1)
    s = moteur.create_stream(); s.accept_waveform(RATE, w); moteur.decode_stream(s)
    mots, debut, cur = [], [], ''
    for tok, t in zip(s.result.tokens, s.result.timestamps):
        if tok in ('▁', ' '):
            if cur: mots.append(cur); cur = ''
            continue
        if not cur: debut.append(round(float(t), 2))
        cur += tok.replace('▁', '')
    if cur: mots.append(cur)
    return mots, debut

def son(rec, ref):
    sur, aya = map(int, ref.split(':')); w = sonde.clean_audio(fichier(rec, sur, aya)); assert 0 < len(w) < 260 * RATE
    return w

def monter(rec, morceaux):
    """Assemble la séance. La vérité dit, pour chaque morceau, quels mots reconnus du verset entier ont été dits et quand."""
    parts = [np.zeros(RATE // 2, np.float32)]; t = .5; verite = []; memo = {}
    def entier(ref):
        if ref not in memo:
            w = son(rec, ref); mots, debut = [], []
            pas = 14 * RATE; recouvre = 0
            for i in range(0, len(w), pas):  # versets longs : décodés par tranches
                m, d = decode(w[i:i + pas]); mots += m; debut += [round(x + i / RATE, 2) for x in d]
            memo[ref] = (w, mots, debut)
        return memo[ref]
    for m in morceaux:
        if isinstance(m, (int, float)):
            parts.append(np.zeros(int(m * RATE), np.float32)); t += m; continue
        if isinstance(m, tuple): refs = [(m[0], m[1], m[2])]
        else:
            sur, z = m.split(':'); a, b = (z.split('-') + [z])[:2]
            refs = [(f'{sur}:{i}', 0, 999) for i in range(int(a), int(b) + 1)]
        for ref, i, j in refs:
            w, mots, debut = entier(ref)
            if i >= len(mots): continue
            j = min(j, len(mots)); x = 0 if i == 0 else max(0, debut[i] - .06); y = len(w) / RATE if j >= len(mots) else max(x + .1, debut[j] - .06)
            c = w[int(x * RATE):int(y * RATE)].copy(); n = min(160, len(c) // 2)
            if i: c[:n] *= np.linspace(0, 1, n)
            if j < len(mots): c[-n:] *= np.linspace(1, 0, n)
            parts.append(c); verite.append([ref, i, j, round(t, 2), round(t + len(c) / RATE, 2), len(mots), [round(t + d - x, 2) for d in debut[i:j]]]); t += len(c) / RATE
            if j == len(mots): parts.append(np.zeros(int(.25 * RATE), np.float32)); t += .25
    parts.append(np.zeros(RATE, np.float32))
    return np.concatenate(parts), verite

def seance(tache):
    nom, bruit = tache; rec, morceaux = S[nom]
    try: w, verite = monter(rec, morceaux)
    except (urllib.error.URLError, AssertionError, OSError) as x: return {'id': nom, 'rec': rec, 'erreur': str(x)[:120]}
    if bruit: w = sonde.degraded(w, 700 + len(nom)).astype(np.float32)
    lignes = []; dec = 0
    for fin_audio, wid, fin, borne, x in sonde.windows(w, PROFIL):
        a = time.perf_counter(); mots, debut = decode(x); dec += time.perf_counter() - a
        lignes.append([round(fin_audio, 2), wid, int(fin), borne[:2], round(len(x) / RATE, 2), ' '.join(mots), debut])
    return {'id': nom + ('~' if bruit else ''), 'rec': rec, 'duree': round(len(w) / RATE, 1), 'dec': round(dec, 1), 'verite': verite, 'lignes': lignes}

def adresses():
    for n, u in R.items():
        try:
            q = urllib.request.Request(u + '001001.mp3', headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(q, timeout=25) as r: print('ADRESSE', n, r.status, r.headers.get('content-length'), r.headers.get('content-type'), r.headers.get('access-control-allow-origin'), flush=True)
        except Exception as x: print('ADRESSE', n, 'absente', str(x)[:80], flush=True)

def ecrire(nom, objet):
    z = base64.b64encode(zlib.compress(json.dumps(objet, ensure_ascii=False, separators=(',', ':')).encode(), 9)).decode()
    for i in range(0, len(z), 3000): print(f'DONNEES {nom} {i // 3000:03d} {z[i:i + 3000]}', flush=True)

if __name__ == '__main__':
    if '--essai' in sys.argv:
        global_decode = decode
        def decode(w, temps=False):
            n = max(1, int(len(w) / RATE / .5)); return ['م' * 3] * n, [round(.5 * i, 2) for i in range(n)]
        def son(rec, ref): return np.tile(np.r_[np.full(6400, .08), np.zeros(1600)].astype(np.float32), 6)
        w, v = monter('afasy', ['67:1', .5, ('67:2', 1, 3), 1.2, ('67:2', 0, 99)]); print(len(w) / RATE, v); raise SystemExit
    CACHE.mkdir(exist_ok=True); adresses()
    taches = [(n, False) for n in S] + [(n, True) for n in BRUIT]; t0 = time.time(); tout = []
    with ProcessPoolExecutor(4) as p:
        for r in p.map(seance, taches):
            tout.append(r); print('SEANCE', r['id'], r['rec'], r.get('duree'), r.get('dec'), len(r.get('lignes', [])), r.get('erreur', ''), flush=True)
    ecrire('ecoute', tout); print('FIN', round(time.time() - t0), 's', flush=True)
