"""Ce que le modèle vocal embarqué entend dans des récitations continues, lettre par lettre, avec l'énergie du son : de quoi régler la découpe d'une sourate en versets
(server/android/recitants/decouper.py) sans garder aucun son. Une machine de GitHub le fait tourner ; le relevé sort dans son journal, en morceaux de texte.
Usage : python lab/decoupe-releve.py <dossier du modèle>"""
import base64, json, subprocess, sys, time, urllib.request, zlib
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
import numpy as np

MODELE, RATE = Path(sys.argv[1]).resolve(), 16000
ICI = Path('releve'); ICI.mkdir(exist_ok=True)
QF, EA = 'https://verses.quran.foundation/', 'https://everyayah.com/data/'


def prendre(u, essais=3):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
                return r.read()
        except Exception as e:
            if i + 1 == essais:
                raise RuntimeError(f'{u} : {e}') from None
            time.sleep(2)


def onde(f):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(RATE), '-f', 's16le', 'pipe:1'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<i2').astype(np.float32) / 32768.


def abimer(w, graine=1):
    """Un téléphone posé dans une salle : bande étroite, écho, souffle."""
    from scipy.signal import butter, sosfilt
    g = np.random.default_rng(graine); n = g.standard_normal(len(w)).astype(np.float32); eff = lambda a: float(np.sqrt(np.mean(a.astype(np.float64) ** 2)))
    x = w + n * eff(w) * 10 ** (-12 / 20) / eff(n); y = x.copy()
    for d, k in ((480, .30), (1168, .22), (2480, .15), (4016, .10), (7200, .07)):
        y[d:] += k * x[:-d]
    y = sosfilt(butter(3, [200, 3600], fs=RATE, btype='bandpass', output='sos'), y).astype(np.float32)
    return y / max(1., float(np.abs(y).max()))


moteur = None


def entendre(w, long=20, bord=3):
    """Par fenêtres qui se recouvrent : de chacune, on ne garde que le milieu."""
    global moteur
    if moteur is None:
        import sherpa_onnx
        moteur = sherpa_onnx.OfflineRecognizer.from_zipformer_ctc(model=str(MODELE / 'model.int8.onnx'), tokens=str(MODELE / 'tokens.txt'), num_threads=1)
    out, pas = [], long - 2 * bord
    for k in range(0, max(1, int(np.ceil((len(w) / RATE - bord) / pas)))):
        a = max(0, k * pas - bord if k else 0); b = a + long + (0 if k else -bord)
        s = moteur.create_stream(); s.accept_waveform(RATE, w[int(a * RATE):int(b * RATE)]); moteur.decode_stream(s)
        lo, hi = (0 if not k else k * pas), (k + 1) * pas
        for tok, t in zip(s.result.tokens, s.result.timestamps):
            t = a + float(t)
            if lo <= t < hi or t >= hi and b * RATE >= len(w):
                out.append([tok.replace('▁', ' ') or ' ', round(t, 2)])
    return out


def silences(e, court=8):
    """Les silences, en images de dix millisecondes : le seuil suit le bruit et la voix de l'endroit."""
    milieux = np.arange(0, len(e) + 500, 500)
    bas, haut = np.array([np.percentile(e[max(0, m - 1000):m + 1000] if m < len(e) else e[-1000:], (4, 85)) for m in milieux]).T
    ou = np.arange(len(e)); bas, haut = np.interp(ou, milieux, bas), np.interp(ou, milieux, haut)
    calme = np.convolve(np.pad(e, 2, 'edge'), np.ones(5) / 5, 'valid') < bas + np.maximum(3., .28 * (haut - bas))
    bords = np.flatnonzero(np.diff(np.concatenate([[0], calme.astype(np.int8), [0]])))
    return [(int(x), int(y)) for x, y in zip(bords[::2], bords[1::2]) if y - x >= court]


def par_phrases(w, ensemble, pause=30, court=200, trop=1800):
    """D'un silence à l'autre : une phrase entière à la fois. Les très courtes rejoignent leur voisine ; ensemble : jusqu'à quelle longueur on les réunit."""
    e = energie(w).astype(np.float64); tus = [s for s in silences(e) if s[1] - s[0] >= pause]
    l = []                                   # [début, fin, le silence d'avant]
    x, avant = 0, 999
    for a, b in [*tus, (len(e), len(e))]:
        if a - x >= 8:
            l.append([x, a, avant])
            avant = b - a
        else:
            avant = max(avant, b - a)
        x = b
    k = 1
    while k < len(l):
        taille = l[k][1] - l[k - 1][0]
        petit = min(l[k][1] - l[k][0], l[k - 1][1] - l[k - 1][0]) < court
        if taille <= ensemble or petit and taille <= 1400 and (k + 1 >= len(l) or l[k][2] <= l[k + 1][2] or l[k - 1][1] - l[k - 1][0] < court):
            l[k - 1:k + 1] = [[l[k - 1][0], l[k][1], l[k - 1][2]]]
        else:
            k += 1
    out = []
    for a, b, _ in l:
        a, b = max(0, a - 30), min(len(e), b + 30); y = w[a * 160:b * 160]
        for tok, t in entendre(y, 16, 2) if b - a > trop else entendre(y, len(y) / RATE + 1, 0):
            out.append([tok, round(a / 100 + t, 2)])
    return out, len(l), round(max(b - a for a, b, _ in l) / 100, 1)


def energie(w):
    n = len(w) // 160; e = np.sqrt(np.mean(w[:n * 160].reshape(n, 160).astype(np.float64) ** 2, axis=1))
    return np.clip(20 * np.log10(np.maximum(e, 1e-5)) + 100, 0, 100).astype(np.uint8)


def travail(x):
    nom, genre, *a = x; t0 = time.time()
    try:
        if genre == 'qdc':                       # une sourate d'un trait, avec les instants que Quran.com en donne
            rec, s = a
            j = json.loads(prendre(f'https://api.quran.com/api/v4/chapter_recitations/{rec}/{s}?segments=true'))['audio_file']
            f = ICI / f'{nom}.mp3'; f.write_bytes(prendre(j['audio_url'])); w = onde(f)
            vrai = [[t['verse_key'], t['timestamp_from'], t['timestamp_to']] for t in j.get('timestamps') or j.get('verse_timings') or []]
        elif genre == 'versets':                 # des versets mis bout à bout : les vraies coupes sont connues
            base, s, n = a; l, vrai, t = [], [], 0
            for v in range(1, n + 1):
                f = ICI / f'{nom}-{v}.mp3'; f.write_bytes(prendre(f'{base}{s:03}{v:03}.mp3')); y = onde(f); l.append(y); vrai.append([f'{s}:{v}', round(t * 1000 / RATE), round((t + len(y)) * 1000 / RATE)]); t += len(y)
            w = np.concatenate(l)
        else:                                    # une sourate d'un trait, sans rien savoir d'elle
            f = ICI / f'{nom}.mp3'; f.write_bytes(prendre(a[0])); w, vrai = onde(f), []
        if nom.endswith('+salle'):
            w = abimer(w)
        r = {'nom': nom, 'duree': round(len(w) / RATE, 2), 'vrai': vrai, 'sons': {}}
        for mode, ensemble in ('p', 0), ('p10', 1000), ('p16', 1600):
            t1 = time.time(); r['sons'][mode], n, long = par_phrases(w, ensemble); r[f'temps {mode}'] = [round(time.time() - t1, 1), n, long]
        r['total'] = round(time.time() - t0, 1)
        return r
    except Exception as e:
        return {'nom': nom, 'echec': f'{type(e).__name__} {str(e)[:300]}'}


def sortir(titre, x):
    b = base64.b64encode(zlib.compress(json.dumps(x, ensure_ascii=False, separators=(',', ':')).encode(), 9)).decode()
    for i in range(0, len(b), 6000):
        print(f'@@{titre}@{i // 6000}@{b[i:i + 6000]}')
    print(f'@@{titre}@fin@{len(b)}', flush=True)


def existe(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-1023'}), timeout=30) as r:
            n = r.headers.get('content-range', '').rsplit('/', 1)[-1]
            return int(n) if n.isdigit() else -1
    except Exception as e:
        return str(e)[:60]


def main():
    # Les voix déjà en ligne, un fichier par verset : sont-elles entières ? Le dernier verset de chaque sourate, et une soixantaine d'autres.
    try:
        rec = json.loads(prendre(EA + 'recitations.js').decode('utf-8', 'replace')); comptes = rec['ayahCount']
        cles = [(i + 1, n) for i, n in enumerate(comptes)]; tous = [(i + 1, a) for i, n in enumerate(comptes) for a in range(1, n + 1)]
        cles += tous[37::104]
        with ThreadPoolExecutor(8) as fils:
            for k, d in rec.items():
                if k == 'ayahCount' or any(m in d['subfolder'].lower() for m in ('translation', 'english', 'persian', 'urdu', 'bosnian', 'azeri')):
                    continue
                n = list(fils.map(lambda x: existe(f"{EA}{d['subfolder']}/{x[0]:03}{x[1]:03}.mp3"), cles))
                bons = [x for x in n if isinstance(x, int) and x > 1500]
                print('@voix', json.dumps([d['subfolder'], d.get('name'), d.get('bitrate'), len(bons), len(cles), sum(bons) // max(1, len(bons)), [f'{s}:{a}' for (s, a), x in zip(cles, n) if x not in bons][:6]], ensure_ascii=False), flush=True)
    except Exception as e:
        print('everyayah :', type(e).__name__, e)
    liste = [('fatiha-afasy', 'qdc', 7, 1), ('yasin-afasy', 'qdc', 7, 36), ('mulk-husary', 'qdc', 6, 67), ('rahman-minshawi', 'qdc', 9, 55), ('kahf-sudais', 'qdc', 3, 18), ('baqara-shuraym', 'qdc', 10, 2),
             ('naba-baset-mujawwad', 'qdc', 1, 78), ('nas-shatri', 'qdc', 4, 114), ('ikhlas-rifai', 'qdc', 5, 112), ('mursalat-afasy', 'qdc', 7, 77), ('mulk-husary+salle', 'qdc', 6, 67), ('shuara-shatri', 'qdc', 4, 26),
             ('w-yasin-jazairi', 'versets', EA + 'warsh/warsh_yassin_al_jazaery_64kbps/', 36, 83), ('w-mulk-dosary', 'versets', EA + 'warsh/warsh_ibrahim_aldosary_128kbps/', 67, 30), ('w-baqara-dosary', 'versets', EA + 'warsh/warsh_ibrahim_aldosary_128kbps/', 2, 60)]
    # Deux sourates d'un trait en Warsh, chez un récitant du même annuaire.
    try:
        rec = json.loads(prendre('https://mp3quran.net/api/v3/reciters?language=eng&rewaya=2'))['reciters']
        for r in rec[:3]:
            m = next(m for m in r['moshaf'] if 'arsh' in m['name'])
            liste += [(f"w-continu-{r['id']}-{s}", 'suivi', f"{m['server']}{s:03}.mp3") for s in (36, 67)]
    except Exception as e:
        print('warsh :', e)
    with ProcessPoolExecutor(4) as p:
        for r in p.map(travail, liste):
            print(r['nom'], r.get('duree'), r.get('total'), r.get('echec', ''), {k: len(v) for k, v in r.get('sons', {}).items()}, flush=True)
            sortir('releve ' + r['nom'], r)


if __name__ == '__main__':
    main()
