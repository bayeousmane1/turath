"""Prépare les voix des Qaṣâ’id des Cheikhs : du texte et des enregistrements reçus jusqu'au dépôt que l'application écoute.

    python3 preparer.py proposer fiche.json | œuvre.zip [--voix nom] [--fois n]   des repères à vérifier : une œuvre .zip à ouvrir dans l'application
    python3 preparer.py comparer vérifiée.json proposée.zip                       la justesse des repères proposés, une fois vérifiés à l'oreille
    python3 preparer.py publier vérifiée.json fiche.json <dépôt des voix>         coupe aux vers, contrôle, et met à jour le catalogue

On part du texte et des sons reçus, rangés à côté de la fiche, ou d'une œuvre envoyée par l'application (Livres › Œuvres › … › Envoyer cette œuvre).
La fiche dit d'où vient chaque chose :
    {"id": "…", "maitre": "cheikh-…", "voie": "…", "une": true,
     "titre": "…", "arabe": "…", "texte": "vers.txt", "source": {"texte": "…", "traduction": "…"},          (inutiles si l'on part d'une œuvre)
     "voix": [{"fichier": "voix.mp3" ou "de": "nom de la voix dans l'œuvre", "id": "…", "nom": "…", "style": "kurel" ou "rajass",
               "origine": "…", "source": "…", "accord": "…"}]}

Le son est encodé une seule fois (Opus, mono), par « proposer » : ce que l'oreille vérifie dans l'application est, paquet pour paquet, ce qui sera publié.
C'est aussi une question de justesse : dans un MP3 à débit variable, un lecteur qui saute à un instant tombe à côté d'une seconde ou davantage ;
le fichier rendu ici porte sa table des temps, et le saut y est exact. À la publication, les morceaux commencent aux vers : l'application ne demande
que les octets du vers touché, et l'écoute suivie reste sans coupure. Déplacer un repère ne change que les morceaux voisins.
Il faut ffmpeg et numpy. Rien n'est publié sans source ni accord, et rien ne l'est que l'application refuserait (controler.cjs)."""
import argparse
import base64
import hashlib
import html
import io
import json
import re
import subprocess
import sys
import zipfile
from datetime import date
from pathlib import Path

import numpy as np

import webm

ICI = Path(__file__).resolve().parent
DEPOTS = 900e6           # un dépôt servi par GitHub Pages reste sous 1 Go : au-delà, un second dépôt prend la suite
FICHIER = 95e6           # GitHub refuse un fichier de plus de 100 Mio
EXACT, A_VERIFIER = '-exact', ' · à vérifier'      # ce qui distingue la voix rendue par « proposer » de l'enregistrement reçu
nu = lambda p: (p['id'].removesuffix(EXACT)[:70], p['nom'].removesuffix(A_VERIFIER)[:200])
court = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
empreinte = lambda b: hashlib.sha256(b).hexdigest()


def ouvrir(chemin):
    """(œuvre, {identifiant de voix: octets du son}) d'un envoi .zip ou .json, ou d'une fiche posée à côté du texte et des sons reçus."""
    chemin = Path(chemin)
    b = chemin.read_bytes()
    sons = {}
    if b[:2] == b'PK':
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            assert z.testzip() is None, 'archive abîmée'
            f = json.loads(z.read('oeuvre.json'))
            for p in f['pistes']:
                if p['id'] + '.audio' in z.namelist():
                    sons[p['id']] = z.read(p['id'] + '.audio')
    else:
        f = json.loads(b)
        if 'schema' not in f:
            return composer(chemin.parent, f)
        for s in chemin.parent.iterdir():      # une œuvre vérifiée revient sans ses sons : ils sont restés dans l'envoi d'origine, à côté
            if s.suffix == '.zip':
                with zipfile.ZipFile(s) as z:
                    for i in z.infolist():
                        for p in f['pistes']:
                            if p['id'] not in sons and i.file_size == p['octets'] and empreinte(z.read(i)) == p['sha256']:
                                sons[p['id']] = z.read(i)
    assert f.get('schema') == 'turath-oeuvre-1' and f['vers'], 'ce n’est pas une œuvre de l’application'
    for p in f['pistes']:
        if p['id'] in sons:
            assert empreinte(sons[p['id']]) == p['sha256'], ('son différent de celui de la fiche', p['nom'])
    return f, sons


def composer(dossier, p):
    """Une œuvre faite du texte et des sons reçus, avec le découpage en vers de l'application (une ligne par vers, ou deux)."""
    regles = ICI.parent / 'oeuvres' / 'coeur.js'
    vers = json.loads(subprocess.run(['node', '-e', f'const C=require({json.dumps(str(regles))});let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(C.decouper(s))))'],
                                     input=(dossier / p['texte']).read_text(encoding='utf-8'), capture_output=True, text=True, check=True).stdout)
    f = {'schema': 'turath-oeuvre-1', 'id': p['id'], 'titre': p['titre'], 'arabe': p.get('arabe', ''), 'maitre': p['maitre'], 'genre': 'poeme', 'statut': 'a-relire',
         'source': p['source'], 'vers': vers, 'parties': p.get('parties', []), 'pistes': []}
    sons = {}
    for v in p['voix']:
        s = (dossier / v['fichier']).read_bytes()
        f['pistes'].append({'id': v['id'], 'nom': v['nom'], 'duree': len(decoder(s)) // 16, 'type': 'audio/mpeg', 'octets': len(s), 'sha256': empreinte(s), 'reperes': []})
        sons[v['id']] = s
    return f, sons


def ffmpeg(entree, *options):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', 'pipe:0', *options, 'pipe:1'], input=entree, capture_output=True)
    assert r.returncode == 0 and r.stdout, r.stderr.decode()[-600:]
    return r.stdout


def decoder(son):
    return np.frombuffer(ffmpeg(son, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le'), np.float32)


# ---- Proposer et comparer ----

def proposer(o):
    import reperes
    f, sons = ouvrir(o.oeuvre)
    voix = [p for p in f['pistes'] if p['id'] in sons and (not o.voix or o.voix in (p['id'], p['nom']))]
    assert voix, 'aucun son dans cet envoi : choisis « avec les voix » dans l’application'
    ajout, exacts = [], {}
    dire = lambda s: print('   ', s)
    for p in voix:
        n = len(f['vers'])
        opus, paquets = une_fois(sons[p['id']], o.debit)
        duree = len(paquets) * 20
        tete, corps, index = webm.assembler(opus, paquets, list(range(0, duree, 5000)))
        exact = tete + b''.join(corps) + index
        x = decoder(exact)
        try:
            r, doute, info = reperes.proposer(x, n, p['reperes'], o.fois, dire)
        except SystemExit as e:
            if not p['reperes']:
                raise
            print(f"{p['nom']} : {e} Ils sont laissés de côté (un MP3 à débit variable décale ce que l’on cale après un saut).")
            r, doute, info = reperes.proposer(x, n, (), o.fois, dire)
        r = [x for i, x in enumerate(r) if x[0] < duree and (not i or x[0] > r[i - 1][0])]
        cle, nom = nu(p)
        exacts[cle + EXACT] = exact
        ajout.append({'id': cle + EXACT, 'nom': nom + A_VERIFIER, 'duree': duree, 'type': 'audio/webm', 'octets': len(exact), 'sha256': empreinte(exact), 'reperes': r, 'onde': onde(x, 128)})
        a_revoir = [(q, x) for q, x in zip(doute, [y for y in r if y[2] != 2]) if q > .45]
        print(f"{p['nom']} : {len(doute)} passages pour {n} vers, chaque vers {info['fois']} fois, moitiés de {info['demi'][0]:.1f} s et {info['demi'][1]:.1f} s"
              + (f", retard du doigt retiré {info['biais'] * 1000:.0f} ms" if p['reperes'] else ''))
        print('    à écouter d’abord :', ', '.join(f"{'refrain' if x[1] < 0 else 'vers ' + str(x[1] + 1)} à {x[0] // 60000}:{x[0] // 1000 % 60:02}" for q, x in sorted(a_revoir, reverse=True)[:12]) or 'rien de particulier')
    sortie = Path(o.sortie or Path(o.oeuvre).with_name(f['id'] + '-a-verifier.zip'))
    with zipfile.ZipFile(sortie, 'w') as z:    # sans compression, comme les envois de l'application
        z.writestr('oeuvre.json', court({**f, 'pistes': ajout}))
        for cle, son in exacts.items():
            z.writestr(cle + '.audio', son)
    print(f'À ouvrir dans l’application (Œuvres › Ajouter › Fichier reçu), {sortie.stat().st_size / 1e6:.1f} Mo :', sortie)


def ecarts(verifies, proposes):
    """L'écart de chaque début de vers et de reprise vérifié avec le même, proposé : en millisecondes, None s'il manque."""
    def ranger(l):
        d, vus = {}, {}
        for ms, v, k in l:
            if v >= 0 and k != 2:
                vus[v] = vus.get(v, -1) + 1
                d[v, vus[v]] = ms
        return d
    a, b = ranger(verifies), ranger(proposes)
    return {k: b[k] - a[k] if k in b else None for k in a}


def comparer(o):
    f, g = ouvrir(o.verifiee)[0], ouvrir(o.proposee)[0]
    for p in f['pistes']:
        for q in g['pistes']:
            if p['sha256'] == q['sha256'] and p['reperes'] and q['reperes'] and p['reperes'] != q['reperes']:
                e = ecarts(p['reperes'], q['reperes'])
                x = np.array([abs(v) if v is not None else 1e9 for v in e.values()])
                print(f"{q['nom']} contre {p['nom']} : {len(x)} débuts, {np.mean(x <= 150) * 100:.0f} % justes à 0,15 s, "
                      f"écart médian {np.median(x):.0f} ms, neuf sur dix sous {np.percentile(x, 90):.0f} ms, absents {int((x > 1e8).sum())}")
                pires = sorted(((v, k) for k, v in e.items() if v is not None and abs(v) > 150), key=lambda t: -abs(t[0]))[:10]
                if pires:
                    print('    les plus loin :', ', '.join(f'vers {k[0] + 1}{" (reprise)" if k[1] else ""} {v:+} ms' for v, k in pires))


# ---- Publier ----

def niveau(son):
    """Le gain qui amène la voix au niveau commun, sans rien changer d'autre : ni compression, ni filtre."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-i', 'pipe:0', '-vn', '-ac', '1', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], input=son, capture_output=True)
    m = json.loads(re.search(rb'\{[^{}]*"input_i"[^{}]*\}', r.stderr).group())
    fort, crete = float(m['input_i']), float(m['input_tp'])
    return 0. if fort < -60 else round(min(-18 - fort, -1.5 - crete), 2)


def coupes(x, reperes):
    """Les morceaux : [instant de coupe, vers, énoncé ou non]. La coupe tombe au plus calme du quart de seconde qui précède le repère :
    toucher un vers le fait entendre depuis sa toute première syllabe."""
    n = len(x) // 320
    e = np.sqrt((x[:n * 320].reshape(n, 320) ** 2).mean(1) + 1e-12)
    e = np.convolve(np.pad(e, 1, 'edge'), [.25, .5, .25], 'valid')
    l, avant = [], 0
    for ms, v, marque in reperes:
        if marque == 2:
            avant = ms
            continue
        a, b = max(int(np.ceil(max(avant + 40, ms - 260) / 20)), 0), max(ms // 20 - 2, 0)
        k = a + int(np.argmin(e[a:b + 1] * (1 + .15 * (b - np.arange(a, b + 1)) / 13))) if a < b < n else max(min(ms // 20, n - 1), 0)
        if l and k * 20 <= l[-1][0]:
            k = l[-1][0] // 20 + 1
        l.append([k * 20, v, int(marque == 1 or v >= 0 and (not l or l[-1][1] != v))])
        avant = ms
    if l[0][0] <= 700:                         # rien d'utile avant le premier vers : il commence avec l'enregistrement
        l[0][0] = 0
    else:
        l.insert(0, [0, -1, 0])
    for i in range(1, len(l)):                 # un même vers annoncé deux fois de suite est une reprise
        if l[i][1] == l[i - 1][1] and l[i][1] >= 0:
            l[i][2] = 0
    return l


def onde(x, n=192):
    b = np.array([np.sqrt((s ** 2).mean()) for s in np.array_split(x, n)])
    return base64.b64encode(np.clip(255 * (b / b.max()) ** .8, 4, 255).astype(np.uint8).tobytes()).decode()


def une_fois(son, debit=40):
    """(OpusHead, paquets). Un son déjà encodé ici est repris tel quel : il ne l'est jamais deux fois."""
    if son[:4] == b'\x1aE\xdf\xa3' and b'TURATH' in son[:300]:
        return webm.relire(son)
    return webm.paquets_ogg(ffmpeg(son, '-vn', '-ac', '1', '-ar', '48000', '-af', f'volume={niveau(son)}dB', '-c:a', 'libopus', '-b:a', f'{debit}k', '-vbr', 'on',
                                   '-frame_duration', '20', '-application', 'audio', '-f', 'ogg'))


def encoder(son, reperes, debit=40):
    """Rend (octets du fichier, tête, morceaux, durée, onde) et contrôle que rien n'a bougé."""
    opus, paquets = une_fois(son, debit)
    x = decoder(son)
    l = [m for m in coupes(x, reperes) if m[0] < len(paquets) * 20]
    tete, corps, index = webm.assembler(opus, paquets, [m[0] for m in l])
    fichier = tete + b''.join(corps) + index
    assert webm.relire(fichier) == (opus, paquets), 'relecture'
    y = decoder(fichier)
    for t in np.linspace(.1, .85, 5) * min(len(x), len(y)):      # le son publié tombe au même instant que l'original
        a, b = x[int(t):int(t) + 32000], y[int(t):int(t) + 32000]
        if np.abs(a).max() > .02 and len(a) == len(b) == 32000:
            c = np.fft.irfft(np.fft.rfft(b, 65536) * np.conj(np.fft.rfft(a, 65536)))
            d = int(np.argmax(np.abs(c)))
            d = d - 65536 if d > 32768 else d
            assert abs(d) <= 160, f'décalage de {d / 16:.0f} ms'
    m = [[d, len(c), empreinte(c)[:32], v, k] for (d, v, k), c in zip(l, corps)]
    return fichier, tete, m, len(paquets) * 20, onde(x)


def publier(o):
    f, sons = ouvrir(o.oeuvre)
    p = json.loads(Path(o.fiche).read_text(encoding='utf-8'))
    ajouter(Path(o.depot), f, sons, p, o.debit, copie=ICI / 'catalogue.json')


def ajouter(depot, f, sons, p, debit=40, copie=None, exemple=False, du=None):
    """Range une qaṣîda dans le dépôt : ses voix, sa fiche, le catalogue et la page d'accueil."""
    assert 1 <= len(p['voix']) <= 5, 'une qaṣîda a de une à cinq voix'
    noms = [p['id'], *(w['id'] for w in p['voix'])]
    assert all(re.fullmatch('[a-z0-9][a-z0-9-]{1,59}', n) and n not in ('cache', 'essai', 'cheikh') for n in noms) and len(set(noms[1:])) == len(noms) - 1, ('identifiants', noms)
    for d in ('voix', 'qasaid'):
        (depot / d).mkdir(parents=True, exist_ok=True)
    voix, garde = [], set()
    for w in p['voix']:
        de = w.get('de', w['id'])              # la voix vérifiée d'abord, si l'enregistrement d'origine est là aussi
        t = next((t for t in sorted(f['pistes'], key=lambda t: not t['id'].endswith(EXACT)) if de in (t['id'], t['nom'], *nu(t))), None)
        assert t and t['id'] in sons, ('voix absente de l’envoi', de)
        assert w.get('source', '').strip() and w.get('accord', '').strip() and w['style'] in ('kurel', 'rajass'), ('source, accord ou style manquant', de)
        dits = {v for _, v, k in t['reperes'] if v >= 0 and k == 1}
        assert dits, ('voix sans repère', de)
        fichier, tete, m, duree, o = encoder(sons[t['id']], t['reperes'], debit)
        sha = empreinte(fichier)
        assert len(fichier) < FICHIER, ('fichier trop lourd', de)
        nom = f"voix/{p['id']}-{w['id']}-{sha[:8]}.weba"
        (depot / nom).write_bytes(fichier)
        garde.add(nom)
        voix.append({'id': w['id'], 'nom': w['nom'], 'style': w['style'], **({'origine': w['origine']} if w.get('origine') else {}), 'duree': duree, 'octets': len(fichier),
                     'source': w['source'], 'accord': w['accord'], 'depot': w.get('depot', 'turath-qasaid-audio'), 'fichier': nom, 'sha256': sha,
                     'tete': base64.b64encode(tete).decode(), 'reperes': [r for r in t['reperes'] if r[0] < duree], 'morceaux': m, 'onde': o})
        print(f"  {w['nom']} : {duree / 1000:.0f} s, {len(fichier) / 1e6:.2f} Mo, {len(dits)} vers sur {len(f['vers'])}, {len(m)} morceaux")
    vers = []
    for v in f['vers']:
        v = list(v)
        while len(v) > 2 and not v[-1]:
            v.pop()
        vers.append(v)
    q = {'schema': 'turath-qasida-1', 'id': p['id'], 'maitre': p['maitre'], **({'voie': p['voie']} if p.get('voie') else {}), 'titre': f['titre'],
         **({'arabe': f['arabe']} if f.get('arabe') else {}), 'source': {k: s for k, s in f['source'].items() if s},
         **({'relecteur': f['relecteur']} if f.get('relecteur') else {}), **({'exemple': True} if exemple else {}),
         **({'parties': f['parties']} if f.get('parties') else {}), 'vers': vers, 'voix': voix}
    b = court(q).encode()
    nom = f"qasaid/{p['id']}-{empreinte(b)[:8]}.json"
    (depot / nom).write_bytes(b)
    garde.add(nom)
    # Les fichiers d'avant s'en vont : ce qui est déjà gardé sur un appareil l'est par morceau, et ne se perd pas.
    motif = re.compile(rf"(voix/{re.escape(p['id'])}-({'|'.join(re.escape(w['id']) for w in p['voix'])})-[0-9a-f]{{8}}\.weba|qasaid/{re.escape(p['id'])}-[0-9a-f]{{8}}\.json)")
    for d in ('voix', 'qasaid'):
        for vieux in (depot / d).iterdir():
            if motif.fullmatch(f'{d}/{vieux.name}') and f'{d}/{vieux.name}' not in garde:
                vieux.unlink()
    ligne = {'id': p['id'], 'maitre': p['maitre'], **({'voie': p['voie']} if p.get('voie') else {}), 'titre': f['titre'], **({'arabe': f['arabe']} if f.get('arabe') else {}),
             'vers': len(vers), **({'une': True} if p.get('une') else {}), **({'exemple': True} if exemple else {}),
             'fiche': {'fichier': nom, 'octets': len(b), 'sha256': empreinte(b)},
             'voix': [{k: v[k] for k in ('id', 'nom', 'style', 'origine', 'duree', 'octets') if k in v} for v in voix]}
    c = depot / 'catalogue.json'
    avant = json.loads(c.read_text(encoding='utf-8')) if c.exists() else {'du': '', 'qasaid': []}
    l = [ligne if x['id'] == p['id'] else x for x in avant['qasaid']]
    if ligne not in l:
        l.append(ligne)
    if l != avant['qasaid']:
        jour = du or date.today().isoformat()
        # Deux publications le même jour restent dans l'ordre : l'application garde toujours la plus récente.
        d = avant['du'] if avant['du'] >= jour else ''
        avant['du'] = jour if not d else f"{d[:10]}.{int(d[11:] or 0) + 1:02}"
    texte = f'{{"v":1,"du":"{avant["du"]}","qasaid":[\n' + ',\n'.join(map(court, l)) + '\n]}\n'
    c.write_text(texte, encoding='utf-8')
    (depot / 'index.html').write_text(accueil(depot, l), encoding='utf-8')
    (depot / '.nojekyll').write_text('')
    poids = sum(x.stat().st_size for x in depot.rglob('*') if x.is_file() and '.git' not in x.parts)
    assert poids < DEPOTS, 'ce dépôt est plein : ouvre turath-qasaid-audio-2, et indique "depot" dans la fiche des voix suivantes'
    subprocess.run(['node', str(ICI / 'controler.cjs'), str(depot)], check=True)
    if copie:
        copie.write_text(texte, encoding='utf-8')


def accueil(depot, l):
    """La page publique du dépôt, sans script : chaque qaṣîda, ses voix, leur source et l'accord reçu."""
    e = html.escape
    mo = lambda o: f'{o / 1e6:.1f}'.replace('.', ',')
    blocs = ''
    for q in l:
        f = json.loads((depot / q['fiche']['fichier']).read_text(encoding='utf-8'))
        voix = ''.join(f"<li><b>{e(v['nom'])}</b> <i>{'Kurel · groupe' if v['style'] == 'kurel' else 'Rajass · solo'}</i><span>{round(v['duree'] / 60000) or 1} min · {mo(v['octets'])} Mo</span>"
                       f"<p>{e(v['source'])}<br>{e(v['accord'])}</p></li>" for v in f['voix'])
        blocs += (f"<section><h2>{e(f['titre'])}</h2>" + (f"<p class=\"ar\" lang=\"ar\" dir=\"rtl\">{e(f['arabe'])}</p>" if f.get('arabe') else '')
                  + ("<p class=\"ex\">Exemple : texte d’essai et sons de synthèse, qui ne sont pas une récitation.</p>" if f.get('exemple') else '')
                  + f"<p>{len(f['vers'])} vers. Texte : {e(f['source']['texte'])}</p><ul>{voix}</ul></section>")
    return f'''<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="description" content="Les voix des Qaṣâ’id des Cheikhs, à écouter vers par vers dans l’application TURÂTH.">
<title>Qaṣâ’id des Cheikhs · TURÂTH</title>
<style>
:root{{color-scheme:light}}*{{box-sizing:border-box}}
body{{margin:0;background:#f8f5ee;color:#172a22;font:17px/1.55 system-ui,sans-serif}}
main{{max-width:860px;margin:auto;padding:20px}}
header{{background:radial-gradient(120% 140% at 90% 0,#12745a,#0e4d36 55%,#083324);color:#fdf6e3;border:2px solid #c8a24e;border-radius:26px;padding:34px 30px}}
header p{{margin:0;max-width:56ch}}h1{{font:700 clamp(28px,6vw,44px)/1.15 Georgia,serif;margin:0 0 12px}}
section{{margin:22px 0;padding:22px 24px;border:1px solid #e3d5b0;border-radius:20px;background:#fffdf9}}
h2{{font:700 24px/1.3 Georgia,serif;color:#0e4d36;margin:0}}.ar{{font:400 26px/1.7 "Amiri","Noto Naskh Arabic",serif;margin:4px 0;color:#7a5a1c}}
.ex{{padding:8px 14px;border-radius:12px;background:#f6ead0;color:#5b4210}}
ul{{list-style:none;padding:0;margin:14px 0 0}}li{{padding:12px 0;border-top:1px solid #eee4cc}}li i{{font-style:normal;color:#7a5a1c;margin-left:8px}}li span{{float:right;color:#5d5a4b}}li p{{margin:4px 0 0;color:#5d5a4b;font-size:15px}}
footer{{margin:30px 0;color:#5d5a4b;font-size:15px}}
</style></head><body><main>
<header><h1>Qaṣâ’id des Cheikhs</h1><p>Les voix que l’application TURÂTH fait entendre vers par vers, et garde sans Internet. Gratuit.</p></header>
{blocs or '<section><p>Aucune qaṣîda publiée pour l’instant.</p></section>'}
<footer><p>Chaque enregistrement est publié avec l’accord indiqué, pour l’écoute dans TURÂTH. Pour tout autre usage, demandez-le aux personnes concernées.</p></footer>
</main></body></html>
'''


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = a.add_subparsers(required=True)
    p = s.add_parser('proposer')
    p.add_argument('oeuvre')
    p.add_argument('--voix')
    p.add_argument('--fois', type=int)
    p.add_argument('--debit', type=int, default=40)
    p.add_argument('--sortie')
    p.set_defaults(agir=proposer)
    p = s.add_parser('comparer')
    p.add_argument('verifiee')
    p.add_argument('proposee')
    p.set_defaults(agir=comparer)
    p = s.add_parser('publier')
    p.add_argument('oeuvre')
    p.add_argument('fiche')
    p.add_argument('depot')
    p.add_argument('--debit', type=int, default=40)
    p.set_defaults(agir=publier)
    o = a.parse_args()
    o.agir(o)


if __name__ == '__main__':
    sys.path.insert(0, str(ICI))
    main()
