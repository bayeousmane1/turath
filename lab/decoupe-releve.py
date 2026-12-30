"""Ce que le modèle vocal embarqué entend dans des récitations continues, lettre par lettre, avec l'énergie du son : de quoi régler la découpe d'une sourate en versets
(server/android/recitants/decouper.py) sans garder aucun son. Une machine de GitHub le fait tourner ; le relevé sort dans son journal, en morceaux de texte.
Usage : python lab/decoupe-releve.py <dossier du modèle>"""
import base64, json, subprocess, sys, time, urllib.request, zlib
from concurrent.futures import ProcessPoolExecutor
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
        for long, bord in ((20, 3), (12, 2)) if len(w) < 1500 * RATE else ((20, 3),):
            t1 = time.time(); r['sons'][f'{long}/{bord}'] = entendre(w, long, bord); r[f'temps {long}'] = round(time.time() - t1, 1)
        r['energie'] = base64.b64encode(zlib.compress(energie(w).tobytes(), 9)).decode()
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
    # Les voix déjà en ligne, un fichier par verset : lesquelles existent, et sont-elles entières ?
    try:
        sortir('everyayah', prendre(EA + 'recitations.js').decode('utf-8', 'replace'))
    except Exception as e:
        print('everyayah :', e)
    for u, k in (('https://mp3quran.net/api/v3/reciters?language=fr', 'mp3quran'), ('https://api.quran.com/api/v4/resources/recitations', 'qdc')):
        try:
            sortir(k, json.loads(prendre(u)))
        except Exception as e:
            print(k, ':', e)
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
