"""Ce que le modèle vocal embarqué entend vraiment, fenêtre après fenêtre, sur des récitations publiques.
Sert à régler la détection de l'Apprentissage, et à juger une nouvelle version du moteur avant de la mettre dans l'application.
Aucun son n'est gardé : seules les lettres reconnues et leurs temps sont écrites.
Usage : python lab/ecoute-mesure.py <sources extraites, avec asr-assets/> <découpage> [--essai]
Comparer deux versions du moteur : la même mesure avec chacune, suivie de « --garder <dossier> », puis « --comparer <dossier> <version actuelle>
<nouvelle version> ». Ce dossier garde les séances assemblées le temps de la mesure : chaque version entend les mêmes échantillons."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import base64, importlib.metadata, importlib.util, json, subprocess, sys, time, urllib.error, urllib.request, zlib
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
S.update({  # des mots oubliés, changés ou déplacés, chez d'autres voix ; un indice négatif compte depuis la fin du verset
    'oubli-b': ('minshawi', ['36:1-2', ('36:3', 0, 1), ('36:3', 2, 99), '36:4', '36:5', ('36:6', 0, 3), ('36:6', 4, 99), ('36:7', 0, 3), ('36:7', 4, 99), '36:8']),
    'oubli-c': ('shatri', ['87:1', ('87:2', 0, 2), ('87:2', 3, 99), '87:3-5', '87:6', ('87:7', 0, 3), ('87:7', 4, 99), '87:9-10', '87:11', ('87:12', 0, 2), ('87:12', 3, 99), '87:13']),
    'oubli-d': ('sudais', ['56:1-3', ('56:4', 0, 2), ('56:4', 3, 99), '56:5-6', '56:8', '56:9', ('56:10', 1, 99), '56:11-12']),
    'oubli-e': ('baset', ['78:1-2', ('78:3', 0, 2), ('78:3', 3, 99), '78:4', '78:6-7', ('78:8', 0, 1), '78:9-12']),
    'fin-changee': ('afasy', ['5:37', .3, ('5:38', 0, -2), ('5:39', -2, 99), .3, '5:39', .3, '5:40']),
    'mot-change': ('afasy', ['59:22', .4, ('59:23', 0, -4), ('59:24', -4, 99), .4, '59:24']), 'rahman-b': ('minshawi', ['55:1-20']),
    'maryam': ('shatri', ['19:16-22']), 'hajj': ('rifai', ['22:1-5']), 'nisa': ('sudais', ['4:1-6']), 'kahf-b': ('shuraym', ['18:9-16']), 'juma': ('husary', ['62:1-11']),
})
MOTS = lambda *versets: [x for ref, n in versets for i in range(n) for x in ((ref, i, i + 1), 1.1)]  # un mot, une pause, le mot suivant
S.update({  # On apprend aussi un mot à la fois. Le suivi s'y accroche parfois à une lettre près : dix voix disent si un écart tient du hasard.
    'mots-fatiha': ('husary', MOTS(('1:1', 4), ('1:2', 4), ('1:3', 2), ('1:4', 3), ('1:5', 4), ('1:6', 3), ('1:7', 9))),
    'mots-ikhlas': ('minshawi', MOTS(('112:1', 4), ('112:2', 2), ('112:3', 4), ('112:4', 5), ('113:1', 4), ('113:2', 4), ('113:3', 5), ('113:4', 5), ('113:5', 5))),
    'mots-sharh': ('shatri', MOTS(('94:1', 4), ('94:2', 3), ('94:3', 3), ('94:4', 3), ('94:5', 4), ('94:6', 4), ('94:7', 3), ('94:8', 3))),
    'mots-asr': ('afasy', MOTS(('103:1', 1), ('103:2', 4), ('103:3', 9), ('108:1', 3), ('108:2', 3), ('108:3', 4))),
    'mots-ala': ('sudais', MOTS(('87:1', 4), ('87:2', 3), ('87:3', 3), ('87:4', 3), ('87:5', 3))),
    'mots-tin': ('rifai', MOTS(('95:1', 2), ('95:2', 2), ('95:3', 3), ('95:4', 6), ('95:5', 4), ('95:6', 9))),
    'mots-mulk': ('baset', MOTS(('67:1', 9), ('67:2', 11))), 'mots-kursi': ('shuraym', MOTS(('2:255', 50))),
    'mots-qadr': ('husary-mu', MOTS(('97:1', 5), ('97:2', 5), ('97:3', 6), ('97:4', 9), ('97:5', 5))),
    'mots-duha': ('warsh-dosary', MOTS(('93:1', 1), ('93:2', 3), ('93:3', 5), ('93:4', 5), ('93:5', 4))),
})
BRUIT = ('mulk', 'courtes', 'reprise', 'oubli-verset', 'yasin', 'w-mulk')
# Découpages comparés : (durée maximale, silence exigé plus court quand la fenêtre s'allonge, contexte repris après une coupe forcée, après un souffle)
DECOUPAGES = {'actuel': (12, False, 0, 0), 'calme': (12, True, 0, 0), 'calme-1.5': (12, True, 1.5, 0), 'calme-2.5': (12, True, 2.5, 0),
              'souffle-2.5': (12, True, 2.5, 2.5), 'court-2.5': (9, True, 2.5, 0)}
CHOIX = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] in DECOUPAGES else 'actuel'
GARDER = Path(sys.argv[sys.argv.index('--garder') + 1]) if '--garder' in sys.argv else None

def fenetres(wave, regle):
    """Le découpage de l'application, image par image de 20 ms, avec ses variantes."""
    limite, calme, repris, soufflees = regle; F, FIRST, STEP, LIM = 320, 40, 30, int(limite * 50)
    pcm = np.clip(np.rint(wave * 32768), -32768, 32767).astype(np.int16)
    f, rms, pre = [], [], []; quiet = voiced = wid = neuf = 0; nextat = FIRST; noise = .002  # voiced et neuf : depuis la dernière coupe
    for start in range(0, len(pcm), F):
        x = pcm[start:start + F].astype(np.float32) / 32768.; t = (start + len(x)) / RATE
        r = float(np.sqrt(np.mean(x.astype(np.float64) ** 2))); speech = r > max(.004, min(.025, noise * (1.9 if f else 3)))
        if not speech and not f:
            noise = .97 * noise + .03 * min(.025, r); pre = (pre + [x])[-10:]; continue
        if not f: f, rms, pre = list(pre), [0.] * len(pre), []
        f.append(x); rms.append(r); neuf += 1; quiet = 0 if speech else quiet + 1; voiced += speech; n = len(f)
        exige = 28 if not calme or neuf < 200 else 20 if neuf < 350 else 13
        if quiet >= exige or n >= LIM:
            force = quiet < exige; coupe = n
            if force and calme:  # le point le plus calme des trois dernières secondes, jamais tout au bord
                z = np.convolve(rms, np.ones(5) / 5, 'same'); a = max(n - 160, n - neuf + 10); coupe = a + int(np.argmin(z[a:n - 12])) + 1
            if voiced >= 12: yield t, wid, True, 'limit' if force else 'silence' if quiet >= 28 else 'xsouffle', np.concatenate(f[:coupe])
            wid += voiced >= 12; contexte = repris if force else soufflees if quiet < 28 and voiced >= 12 else 0
            if force and calme or contexte:
                d = max(0, coupe - int(contexte * 50)); f, rms = f[d:], rms[d:]; neuf = n - coupe; voiced = neuf if force else 0; quiet = quiet if not force else 0; nextat = len(f) + STEP
            else: f, rms = [], []; voiced = quiet = neuf = 0; nextat = FIRST
        elif n >= nextat and voiced >= 12: nextat = n + STEP; yield t, wid, False, 'partial', np.concatenate(f)
    if f and voiced >= 12: yield len(pcm) / RATE, wid, True, 'stop', np.concatenate(f)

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
            if i < 0: i = max(0, len(mots) + i)
            if j < 0: j = max(0, len(mots) + j)
            if i >= len(mots) or j <= i: continue
            j = min(j, len(mots)); x = 0 if i == 0 else max(0, debut[i] - .06); y = len(w) / RATE if j >= len(mots) else max(x + .1, debut[j] - .06)
            c = w[int(x * RATE):int(y * RATE)].copy(); n = min(160, len(c) // 2)
            if i: c[:n] *= np.linspace(0, 1, n)
            if j < len(mots): c[-n:] *= np.linspace(1, 0, n)
            parts.append(c); verite.append([ref, i, j, round(t, 2), round(t + len(c) / RATE, 2), len(mots), [round(t + d - x, 2) for d in debut[i:j]]]); t += len(c) / RATE
            if j == len(mots): parts.append(np.zeros(int(.25 * RATE), np.float32)); t += .25
    parts.append(np.zeros(RATE, np.float32))
    return np.concatenate(parts), verite

def seance(tache):
    nom, bruit = tache; rec, morceaux = S[nom]; cle = nom + ('~' if bruit else ''); garde = GARDER and GARDER / (cle + '.npz')
    if garde and garde.exists():
        z = np.load(garde); w, verite = z['son'], json.loads(str(z['verite']))
    else:
        try: w, verite = monter(rec, morceaux)
        except (urllib.error.URLError, AssertionError, OSError) as x: return {'id': cle, 'rec': rec, 'erreur': str(x)[:120]}
        if bruit: w = sonde.degraded(w, 700 + len(nom)).astype(np.float32)
        if garde: np.savez(garde, son=w, verite=json.dumps(verite))
    lignes = []; dec = 0
    for fin_audio, wid, fin, borne, x in fenetres(w, DECOUPAGES[CHOIX]):
        a = time.perf_counter(); mots, debut = decode(x); dec += time.perf_counter() - a
        lignes.append([round(fin_audio, 2), wid, int(fin), borne[:2], round(len(x) / RATE, 2), ' '.join(mots), *([debut] if fin else [])])
    return {'id': cle, 'rec': rec, 'duree': round(len(w) / RATE, 1), 'dec': round(dec, 1), 'verite': verite, 'lignes': lignes}

def adresses():
    for n, u in R.items():
        try:
            q = urllib.request.Request(u + '001001.mp3', headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(q, timeout=25) as r: print('ADRESSE', n, r.status, r.headers.get('content-length'), r.headers.get('content-type'), r.headers.get('access-control-allow-origin'), flush=True)
        except Exception as x: print('ADRESSE', n, 'absente', str(x)[:80], flush=True)

def ecrire(nom, objet):
    z = base64.b64encode(zlib.compress(json.dumps(objet, ensure_ascii=False, separators=(',', ':')).encode(), 9)).decode()
    for i in range(0, len(z), 3000): print(f'DONNEES {nom} {i // 3000:03d} {z[i:i + 3000]}', flush=True)

# Pour chaque séance : [mots dits, mots suivis par l'Apprentissage, mots dits mais signalés comme manquants ou changés, mots du passage écrits à la lettre près dans les fenêtres finies].
JUGE = r'''const fs=require('fs'),[,src,app]=process.argv;global.AsrText=require(src+'/asr-text.js');
const O=require(app+'/oreille.js'),Q=require(src+'/quran-data.json'),lexique=new Set(Q.text.flatMap(t=>AsrText.words(t))),BORNE={li:'limit',si:'silence',xs:'souffle',st:'stop',pa:'partial'};
const {limite,seances}=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(seances.map(x=>{
  const passage=new Map(),rang=new Map(),suivis=new Set(),dits=new Set();
  for(const [cle] of x.verite){const [s,a]=cle.split(':').map(Number),[d,f]=passage.get(s)||[a,a];passage.set(s,[Math.min(a,d),Math.max(a,f)])}
  if(x.id==='semblable')passage.delete(81); // la voix y glisse exprès dans un verset qui ressemble
  const V=[...passage].flatMap(([s,[a,b]])=>Array.from({length:b-a+1},(_,i)=>({cle:s+':'+(a+i),mots:O.mots(Q.text[Q.surahs[s-1].start+a+i-2])})));
  const o=O.suivre(V,{lexique}),attendus=new Set(o.W.map(w=>w.k));let exacts=0;o.W.forEach((w,i)=>rang.set(V[w.v].cle+'/'+w.m,i));
  for(const [t,id,final,borne,duree,texte,temps] of x.lignes){
    if(final)exacts+=AsrText.words(texte).filter(k=>attendus.has(k)).length;
    const fin=borne==='li'?t-(limite-duree):t; // une coupe forcée tombe avant l'instant où elle est décidée
    for(const w of o.entendre({id,final:!!final,borne:BORNE[borne],debut:fin-duree,fin,texte,temps})?.nouveaux||[])suivis.add(w);
  }
  for(const [cle,i,j,,,n] of x.verite){const v=V.find(v=>v.cle===cle);if(!v)continue;const N=v.mots.length;for(let m=n===N?i:0;m<(n===N?j:N);m++)dits.add(rang.get(cle+'/'+m))}
  const signes=o.bilan().signes;
  return [dits.size,[...dits].filter(w=>suivis.has(w)).length,[...dits].filter(w=>['manque','autre'].includes(signes.get(w)?.type)).length,exacts];
})));'''

def comparer(dossier, *versions):
    """Le tableau : ce que chaque version a écrit des mêmes fenêtres, et ce que l'Apprentissage en retient. S'arrête en erreur si la nouvelle entend moins bien."""
    nb = lambda x, d=0: f'{x:,.{d}f}'.replace(',', '\u202f').replace('.', ','); pc = lambda x, t: nb(100 * x / t, 1) + ' %'
    mesures = [{r['id']: r for r in json.loads((dossier / f'{v}.json').read_text('utf-8'))} for v in versions]
    ids = [i for i in mesures[0] if all('lignes' in m.get(i, {}) for m in mesures)]; absentes = [i for i in mesures[0] if i not in ids]
    if len(ids) < 2 * len(absentes): raise SystemExit(f'Trop de séances absentes pour juger : {" ".join(absentes)}')
    juges = [json.loads(subprocess.run(['node', '-e', JUGE, str(RACINE), str(ICI.parent / 'server/android/apprendre')], text=True, stdout=subprocess.PIPE, check=True, timeout=600,
        input=json.dumps({'limite': DECOUPAGES[CHOIX][0], 'seances': [m[i] for i in ids]})).stdout) for m in mesures]
    lignes, exemples = [], []
    for i, a, b in zip(ids, *juges):
        A, B = (m[i] for m in mesures); paires = list(zip(A['lignes'], B['lignes']))
        assert len(A['lignes']) == len(B['lignes']) and all(x[:5] == y[:5] for x, y in paires), f'{i} : les deux versions n\'ont pas entendu les mêmes fenêtres'
        autres = [(x, y) for x, y in paires if x[5] != y[5]]; exemples += [(i, x, y) for x, y in autres if x[2]]
        lignes.append((i, A['rec'], A['duree'], len(paires), len(paires) - len(autres), a, b, A['dec'], B['dec']))
    duree, total, pareil = (sum(x[k] for x in lignes) for k in (2, 3, 4)); dits = sum(x[5][0] for x in lignes); calcul = [sum(x[k] for x in lignes) for k in (7, 8)]
    suivis, faux, exacts = ([sum(j[k] for j in juge) for juge in juges] for k in (1, 2, 3)); ecart = lambda z: f'{"+" if z[1] >= z[0] else "−"}{nb(abs(100 * (z[1] / z[0] - 1)), 1)} %' if z[0] else '—'
    valable = suivis[0] >= .8 * dits; bien = suivis[0] - suivis[1] <= .005 * dits and faux[1] - faux[0] <= .002 * dits and exacts[1] >= .99 * exacts[0]
    verdict = f'Mesure non valable : la version {versions[0]} elle-même ne suit que {pc(suivis[0], dits)} des mots.' if not valable else f'La version {versions[1]} entend aussi bien.' if bien else f'À regarder : la version {versions[1]} entend moins bien.'
    print(f'## Écoute : {versions[0]} et {versions[1]} sur les mêmes sons, découpage « {CHOIX} »\n')
    print(f'**{verdict}** {len(ids)} séances, {nb(duree / 60)} minutes de récitation, {nb(dits)} mots.\n')
    print(f'| | {versions[0]} | {versions[1]} |\n|---|---:|---:|')
    print(f'| Mots suivis par l\'Apprentissage | {nb(suivis[0])} ({pc(suivis[0], dits)}) | {nb(suivis[1])} ({pc(suivis[1], dits)}) |')
    print(f'| Mots justes signalés à tort | {faux[0]} ({pc(faux[0], dits)}) | {faux[1]} ({pc(faux[1], dits)}) |')
    print(f'| Mots écrits à la lettre près | {nb(exacts[0])} | {nb(exacts[1])} ({ecart(exacts)}) |')
    print(f'| Fenêtres au texte identique | | {nb(pareil)} sur {nb(total)} ({pc(pareil, total)}) |')
    print(f'| Temps de calcul | {nb(calcul[0])} s | {nb(calcul[1])} s ({ecart(calcul)}) |\n')
    print('Séance (~ : avec du bruit) | Voix | Mots | Suivis | Signalés à tort | À la lettre près | Fenêtres identiques | Calcul\n---|---|---:|---:|---:|---:|---:|---:')
    for i, rec, _, n, p, a, b, x, y in sorted(lignes, key=lambda l: (-sum(abs(u - v) for u, v in zip(l[5], l[6])), l[4] / l[3])):
        print(f'{i} | {rec} | {a[0]} | {a[1]} → {b[1]} | {a[2]} → {b[2]} | {a[3]} → {b[3]} | {p} sur {n} | {nb(x, 1)} → {nb(y, 1)} s')
    if exemples:
        print(f'\nFenêtres finies dont le texte change : {len(exemples)}. Les premières :\n\nSéance | Instant | {versions[0]} | {versions[1]}\n---|---|---|---')
        for i, x, y in exemples[:15]: print(f'{i} | {int(x[0] // 60)}:{int(x[0] % 60):02d} | {x[5] or "(rien)"} | {y[5] or "(rien)"}')
    if absentes: print(f'\nSéances non comparées, un son n\'a pas pu être lu : {" ".join(absentes)}.')
    if not (valable and bien): raise SystemExit(1)

if __name__ == '__main__':
    if '--comparer' in sys.argv:
        dossier, *versions = sys.argv[sys.argv.index('--comparer') + 1:]; comparer(Path(dossier), *versions); raise SystemExit
    if '--essai' in sys.argv:
        global_decode = decode
        def decode(w, temps=False):
            n = max(1, int(len(w) / RATE / .5)); return ['م' * 3] * n, [round(.5 * i, 2) for i in range(n)]
        def son(rec, ref): return np.tile(np.r_[np.full(6400, .08), np.zeros(1600)].astype(np.float32), 6)
        w, v = monter('afasy', ['67:1', .5, ('67:2', 1, 3), 1.2, ('67:2', 0, 99)]); print(len(w) / RATE, v); raise SystemExit
    CACHE.mkdir(exist_ok=True); adresses()
    if GARDER: GARDER.mkdir(exist_ok=True)
    taches = [(n, False) for n in S] + [(n, True) for n in BRUIT]; t0 = time.time(); tout = []
    with ProcessPoolExecutor(4) as p:
        for r in p.map(seance, taches):
            tout.append(r); print('SEANCE', r['id'], r['rec'], r.get('duree'), r.get('dec'), len(r.get('lignes', [])), r.get('erreur', ''), flush=True)
    if GARDER: (GARDER / f'{importlib.metadata.version("sherpa-onnx")}.json').write_text(json.dumps(tout, ensure_ascii=False), 'utf-8')
    ecrire('ecoute', tout); print('FIN', round(time.time() - t0), 's', flush=True)
