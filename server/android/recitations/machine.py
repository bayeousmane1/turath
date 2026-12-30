"""La machine des récitations : un enregistrement que l'administrateur envoie depuis l'application devient une sourate découpée en versets, que tout le monde peut écouter.

Une machine de GitHub la fait tourner dans le dépôt des récitations, chaque fois que l'application l'appelle (depot/atelier.yml ; guide : docs/RECITANTS.md) :
    python3 machine.py lister                  les enregistrements à découper, pour les partager entre plusieurs machines
    python3 machine.py couper <lot> <modèle>   en découpe un, et dit les coupes que l'oreille doit trancher
    python3 machine.py clore                   publie ce que l'oreille a vérifié, et retire ce qui est demandé
    python3 machine.py essai <modèle>          joue tout le parcours sur une courte sourate, sans rien publier

Les lots et leurs réponses sont ceux de l'atelier des qaṣâ'id (qasaid/atelier.py) : l'application écrit le corps d'un brouillon, la machine n'y ajoute que des pièces.
Ce qui est en ligne : <récitant>/<sourate><verset>.mp3 ; machine.json dit tout ce que le dépôt contient, catalogue.json ce que l'application propose : les sourates entières."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent / 'qasaid')]
import atelier as A  # noqa: E402
import decouper as D  # noqa: E402

PREMIER = 'turath-coran-audio'
ADRESSE = 'https://github.com/bayeousmane1/'
GESTES = ('couper', 'publier', 'retirer', 'fiche')
CHAMPS = {'nom': 80, 'court': 30, 'lecture': 1, 'maniere': 20, 'source': 200, 'accord': 200}
MANIERES = ('', 'mujawwad', 'enseignement', 'enfant')
MACHINES = 100
SUITES = 40                                # l'application ne connaît que ces dépôts-là
PLEIN = 900_000_000                        # GitHub sert jusqu'à un gigaoctet par dépôt
LOURD, LONG = 400_000_000, 4 * 3600        # d'un seul enregistrement
RYTHME, DEBIT = 24000, 40                  # le son publié : une voix, à 40 kilobits par seconde
OUVERT = 180_000                           # millisecondes : déplié, un son à écouter pèse 12 Mo par minute dans un téléphone
COMPTES = [len(s) for s in D.texte('h')]
IDENT = '[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?'
entier = lambda x, a, b: type(x) is int and a <= x <= b
net = lambda s, n: re.sub(r'\s+', ' ', re.sub('[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]', ' ', s)).strip()[:n] if isinstance(s, str) else ''


# ---- Ce qu'un lot demande ----

def demande(lot):
    """Ce que l'application demande, ou None : un brouillon peut avoir une autre origine, et un corps se retoucher à la main."""
    m = A.CORPS.search(lot.get('body') or '')
    try:
        d = json.loads(m[1]) if m else None
    except ValueError:
        return None
    if not (isinstance(d, dict) and d.get('v') == 1 and d.get('sorte') == 'coran' and entier(d.get('n'), 1, 10 ** 9) and d.get('geste') in GESTES and re.fullmatch(IDENT, str(d.get('id')))):
        return None
    if d['geste'] != 'retirer':
        r = d.get('recitant')
        r = {k: net(r.get(k, ''), n) for k, n in CHAMPS.items()} if isinstance(r, dict) else {}
        if not r or not r['nom'] or r['lecture'] not in ('h', 'w') or r['maniere'] not in MANIERES:
            return None
        d['recitant'] = r
    if d['geste'] in ('couper', 'publier'):
        s = d.get('son')
        lien = isinstance(s, dict) and isinstance(s.get('lien'), str) and re.fullmatch(r'https://[^\s"<>\\]{4,500}', s['lien'])
        envoi = isinstance(s, dict) and entier(s.get('octets'), 1, LOURD) and re.fullmatch('[0-9a-f]{64}', str(s.get('sha256'))) and isinstance(s.get('parts', []), list) and all(re.fullmatch(A.SHA, str(p)) for p in s.get('parts', []))
        if not (envoi or lien and d['geste'] == 'couper'):
            return None
    if d['geste'] == 'publier':
        v = d.get('versets')
        bon = lambda k: re.fullmatch(r'\d{1,3}:\d{1,3}', k) and 1 <= int(k.split(':')[0]) <= 114 and 1 <= int(k.split(':')[1]) <= COMPTES[int(k.split(':')[0]) - 1]
        if not (isinstance(v, dict) and v and all(bon(k) and isinstance(x, list) and len(x) == 2 and all(entier(y, 0, LONG * 1000) for y in x) for k, x in v.items())):
            return None
    if not (isinstance(d.get('sourates', []), list) and all(entier(s, 1, 114) for s in d.get('sourates', []))):
        return None
    return {'sourates': [], **d}


def attendue(lot):
    return A.attendue(lot, demande)


def clair(x):
    s = str(x).strip()
    return s[:1].upper() + s[1:400] or 'La machine n’a pas pu traiter cet enregistrement.'


# ---- Découper ----

def lister(lots):
    """Rend les lots à découper, et si autre chose attend une réponse."""
    l, attend = [], False
    for lot in lots.lots():
        a = attendue(lot)
        if not a:
            continue
        d, essais, age = a
        if d['geste'] != 'couper':
            attend = True
        elif essais and age < A.PERDU:
            continue                           # une autre machine y travaille
        elif essais >= A.ESSAIS:
            A.repondre(lots, lot, d['n'], 'refusee', {'raison': 'Cet enregistrement a fait tomber la machine trois fois : partage-le en deux, ou envoie-le dans un autre format.'})
        elif len(l) < MACHINES:
            A.marquer(lots, lot, d['n'], essais + 1, A.maintenant())
            l.append(lot['id'])
    return l, attend


def enregistrement(lots, lot, s):
    """Le son d'un lot : envoyé par morceaux, déjà rangé dans le lot, ou à prendre à l'adresse donnée."""
    if 'lien' not in s:
        return A.enregistrement(lots, lot, s), s
    try:
        with urllib.request.urlopen(urllib.request.Request(s['lien'], headers={'User-Agent': 'Mozilla/5.0'}), timeout=90) as r:
            b = r.read(LOURD + 1)
    except (OSError, ValueError) as x:
        raise AssertionError(f'rien n’a pu être pris à cette adresse ({getattr(x, "code", "") or "elle ne répond pas"}) : {s["lien"][:200]}') from None
    assert len(b) <= LOURD, 'cet enregistrement est trop lourd : 400 Mo au plus'
    s = {'octets': len(b), 'sha256': A.empreinte(b)}
    lots.joindre(lot, f"son-{s['sha256'][:24]}", b)
    return b, s


def ffmpeg(entree, *a):
    with tempfile.TemporaryDirectory() as t:   # dans un fichier, un mp3 dit aussi ce que l'encodeur ajoute au début : les lecteurs l'ôtent
        r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', *a, f'{t}/son'], input=entree, capture_output=True)
        assert r.returncode == 0, 'ffmpeg : ' + r.stderr.decode(errors='replace')[-200:]
        return Path(t, 'son').read_bytes()


def mp3(w, debit=DEBIT):
    """Un son publié : tel qu'il est dit, avec un centième de seconde adouci aux deux bouts pour qu'aucune coupe ne claque."""
    w, n = w.astype(np.float32), min(RYTHME // 100, len(w) // 2)
    rampe = np.linspace(0, 1, n, dtype=np.float32)
    w[:n] *= rampe
    w[len(w) - n:] *= rampe[::-1]
    return ffmpeg(np.round(w).astype('<i2').tobytes(), '-f', 's16le', '-ar', str(RYTHME), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', f'{debit}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3')


def extraits(lots, w, coupes):
    """De quoi écouter les coupes douteuses : chaque groupe de coupes voisines, quatre secondes plus large, à la suite l'un de l'autre dans un même son, ou deux s'il y en a beaucoup.
    Rend [[empreinte, octets, début, fin, où il commence dans ce son]], en millisecondes : une seule demande à GitHub, qui les compte, et un téléphone n'ouvre jamais un son trop long."""
    fin, zones = len(w) * 1000 // D.RATE, []
    for c in coupes:
        a, b = max(0, min(c['fin'], c['places'][0][0]) - 4000), min(fin, max(c['debut'], c['places'][-1][1]) + 4000)
        if zones and a <= zones[-1][1] and max(b, zones[-1][1]) - zones[-1][0] < 120_000:
            zones[-1][1] = max(b, zones[-1][1])
        else:
            zones.append([a, b])
    sons, l = [], []
    for z in zones:
        if not sons or sum(b - a for a, b in sons[-1]) + z[1] - z[0] > OUVERT:
            sons.append([])
        sons[-1].append(z)
    for g in sons:
        b = ffmpeg(np.concatenate([w[a * D.RATE // 1000:b * D.RATE // 1000] for a, b in g]).astype('<i2').tobytes(), '-f', 's16le', '-ar', str(D.RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3')
        sha, ou = lots.deposer(b), 0
        for z in g:
            l.append([sha, len(b), *z, ou])
            ou += z[1] - z[0]
    return l


def couper(lots, numero, oreille):
    lot = lots.lot(numero)
    a = lot and attendue(lot)
    if not a or a[0]['geste'] != 'couper':
        return print('Ce lot a changé entre-temps : rien à faire.')
    d = a[0]
    try:
        with tempfile.TemporaryDirectory() as t:
            b, s = enregistrement(lots, lot, d['son'])
            f = Path(t) / 'son'
            f.write_bytes(b)
            w = D.onde(f)
            assert len(w) <= LONG * D.RATE, 'cet enregistrement dure plus de quatre heures : partage-le en deux'
            r = D.decouper(w, oreille.ecouter(w), d['recitant']['lecture'])
            r.update(duree=len(w) * 1000 // D.RATE, son=s, extraits=extraits(lots, w, r['coupes']))
    except (AssertionError, OSError) as x:
        if isinstance(x, urllib.error.URLError):
            raise                              # le réseau a manqué, pas l'enregistrement : un autre passage le reprendra
        print('Refusé : la raison est dans le lot.')
        return A.repondre(lots, lot, d['n'], 'refusee', {'raison': clair(x)})
    A.repondre(lots, lot, d['n'], 'prete', r)
    print(f"{len(r['versets'])} versets, {len(r['coupes'])} coupes à écouter.")


# ---- Les dépôts ----

class Depots:
    """Les dépôts de récitations. Ils sont lourds : chacun se pose à la demande, sans ses sons, et l'on n'y ajoute que ce qui est neuf."""

    def __init__(self, ou, adresse=ADRESSE, cles=None):
        self.ou, self.adresse, self.poses = Path(ou), adresse, {}
        self.cles = cles or (os.environ.get('GH_TOKEN', ''), os.environ.get('SUITES', ''))      # la première n'ouvre que le premier dépôt

    def nom(self, n):
        return PREMIER if n == 1 else f'{PREMIER}-{n}'

    def prendre(self, n):
        if n not in self.poses:
            la, cle = self.ou / self.nom(n), self.cles[n > 1]
            u = (self.adresse.replace('://', f'://x-access-token:{cle}@') if cle else self.adresse) + self.nom(n)
            r = subprocess.run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', u, str(la)], capture_output=True, env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'})
            self.poses[n] = la if r.returncode == 0 else None
        return self.poses[n]

    def fichiers(self, n, id_):
        """Ceux d'un récitant, d'après l'index : aucun son n'est rapporté pour cela."""
        return A.git(self.prendre(n), 'ls-files', '--', f'{id_}/').split('\n') if self.prendre(n) else []

    def signer(self, message):
        qui = A.git(self.prendre(1), 'log', '-1', '--format=%an%n%ae').split('\n')
        qui = {f'GIT_{r}_{k}': x for r in ('AUTHOR', 'COMMITTER') for k, x in zip(('NAME', 'EMAIL'), qui)}
        for la in filter(None, self.poses.values()):
            if A.git(la, 'diff', '--cached', '--name-only'):
                A.git(la, 'commit', '-q', '-m', message, env={**os.environ, **qui})

    def envoyer(self):
        """Les suites d'abord : le catalogue n'annonce que des sourates déjà là. Rend vrai si quelque chose est parti."""
        partis = [la for _, la in sorted(self.poses.items(), reverse=True) if la and A.tete(la) != A.git(la, 'rev-parse', '@{upstream}')]
        for la in partis:
            A.git(la, 'push', '-q', 'origin', 'HEAD')
        return bool(partis)


def etat(depots):
    """Tout ce que les dépôts contiennent : {v, voix : [{id, nom, court, lecture, maniere, source, accord, sourates : {'36' : [dépôt, octets, versets présents]}}]}"""
    f = depots.prendre(1) / 'machine.json'
    return json.loads(f.read_text(encoding='utf-8')) if f.exists() else {'v': 1, 'voix': []}


def entieres(v):
    """[[dépôt, [ses sourates entières]]…]"""
    ou = {}
    for s, (n, _, la) in sorted(v['sourates'].items(), key=lambda x: int(x[0])):
        if la == COMPTES[int(s) - 1]:
            ou.setdefault(n, []).append(int(s))
    return [[n, l] for n, l in sorted(ou.items())]


def ecrire(depots, e):
    e['voix'] = [v for v in e['voix'] if v['sourates']]
    public = [{**{k: v[k] for k in ('id', 'nom', 'court', 'lecture', 'maniere', 'source')}, 'ou': entieres(v)} for v in e['voix'] if entieres(v)]
    la = depots.prendre(1)
    for nom, x in (('machine.json', e), ('catalogue.json', {'v': 1, 'du': A.maintenant(), 'voix': public})):
        (la / nom).write_text(A.court(x) + '\n', encoding='utf-8')
    A.git(la, 'add', '--sparse', '--', 'machine.json', 'catalogue.json')


# ---- Publier ----

def ranger(depots, e, v, s, sons):
    """Pose les versets d'une sourate là où elle est déjà, sinon dans le premier dépôt qui a la place."""
    octets, cle = sum(map(len, sons.values())), str(s)
    pese = lambda n: sum(x[1] for w in e['voix'] for x in w['sourates'].values() if x[0] == n)
    n = v['sourates'][cle][0] if cle in v['sourates'] else next((n for n in range(1, SUITES + 1) if pese(n) + octets < PLEIN), SUITES + 1)
    la = depots.prendre(n) if n <= SUITES else None
    assert la, f'il n’y a plus de place pour cette sourate : crée le dépôt « {depots.nom(n)} », public et servi par Pages, donne-lui la clé de l’atelier, puis renvoie-la'
    noms = {a: f"{v['id']}/{s:03}{a:03}.mp3" for a in sons}
    (la / v['id']).mkdir(exist_ok=True)
    for a, b in sons.items():
        (la / noms[a]).write_bytes(b)
    A.git(la, 'add', '--sparse', '--', *noms.values())
    avant = set(depots.fichiers(n, v['id']))
    presents = sum(f"{v['id']}/{s:03}{a:03}.mp3" in avant for a in range(1, COMPTES[s - 1] + 1))
    # Un verset remplacé ne pèse pas deux fois ; ce que pesait l'ancien n'est plus connu : il compte comme la moyenne de sa sourate.
    vieux = v['sourates'].get(cle, [n, 0, 0])
    neufs = presents - vieux[2]
    v['sourates'][cle] = [n, octets + (vieux[1] * (vieux[2] - (len(sons) - neufs)) // vieux[2] if vieux[2] else 0), presents]
    return presents


def publier(lots, lot, d, depots, e):
    """Pose dans la copie des dépôts ce que l'oreille a vérifié. Rend ce que l'on en dira ; une assertion en chemin n'y laisse rien."""
    v = next((v for v in e['voix'] if v['id'] == d['id']), None)
    if d['geste'] == 'retirer':
        assert v, 'cette voix n’est plus en ligne'
        partent = [s for s in v['sourates'] if not d['sourates'] or int(s) in d['sourates']]
        for s in partent:
            n = v['sourates'].pop(s)[0]
            l = [f for f in depots.fichiers(n, v['id']) if f.startswith(f"{v['id']}/{int(s):03}")]
            for i in range(0, len(l), 500):
                A.git(depots.prendre(n), 'rm', '-q', '--cached', '--sparse', '--', *l[i:i + 500])
        return {'sourates': sorted(map(int, partent)), 'dit': f"{v['nom']} : " + ('retiré' if not v['sourates'] else f'{len(partent)} sourates retirées')}
    r = d['recitant']
    assert not v or v['lecture'] == r['lecture'], f"« {v and v['nom']} » est déjà en ligne dans l’autre lecture : donne une autre adresse à ce récitant"
    v = {**(v or {'sourates': {}}), 'id': d['id'], **r}
    if d['geste'] == 'fiche':
        assert v['sourates'], 'rien de ce récitant n’est en ligne'
        poser(e, v)
        return {'dit': f"{v['nom']} : sa fiche"}
    b, _ = enregistrement(lots, lot, d['son'])
    with tempfile.TemporaryDirectory() as t:
        f = Path(t) / 'son'
        f.write_bytes(b)
        w = D.onde(f, RYTHME)
    fin = len(w) * 1000 // RYTHME
    for k, (de, a) in d['versets'].items():
        assert a - de >= 300 and a <= fin + 100, f'le verset {k} ne dure rien : place son début et sa fin'
    with ThreadPoolExecutor(os.cpu_count() or 2) as fils:
        sons = dict(zip(d['versets'], fils.map(lambda x: mp3(w[x[0] * RYTHME // 1000:x[1] * RYTHME // 1000]), d['versets'].values())))
    v['sourates'] = dict(v['sourates'])
    dites, manque = sorted({int(k.split(':')[0]) for k in sons}), {}
    for s in dites:
        presents = ranger(depots, e, v, s, {int(k.split(':')[1]): x for k, x in sons.items() if int(k.split(':')[0]) == s})
        if presents < COMPTES[s - 1]:
            manque[s] = COMPTES[s - 1] - presents
    poser(e, v)
    return {'sourates': dites, 'manque': manque, 'dit': f"{v['nom']} : " + ', '.join(f'sourate {s}' for s in dites)}


def poser(e, v):
    i = next((i for i, x in enumerate(e['voix']) if x['id'] == v['id']), None)
    if i is None:
        e['voix'].append(v)
    else:
        e['voix'][i] = v


def clore(lots, depots, envoyer=True):
    """Répond à chaque demande : une publication, un retrait, une fiche. Un seul envoi pour toutes celles d'un passage."""
    faites, e = [], None
    for lot in reversed(lots.lots()):          # les plus anciennes d'abord : la dernière l'emporte
        lot = attendue(lot) and lots.lot(lot['id'])
        a = lot and attendue(lot)
        if not a or a[0]['geste'] == 'couper':
            continue
        e = e or etat(depots)
        avant = json.dumps(e)
        try:
            r = publier(lots, lot, a[0], depots, e)
        except (AssertionError, OSError) as x:
            if isinstance(x, urllib.error.URLError):
                raise
            for la in filter(None, depots.poses.values()):
                A.git(la, 'reset', '-q')
            e = json.loads(avant)
            A.repondre(lots, lot, a[0]['n'], 'refusee', {'raison': clair(x)})
            continue
        ecrire(depots, e)
        depots.signer(r.pop('dit'))
        faites.append((lot, a[0]['n'], r))
    if faites and envoyer and depots.envoyer():
        lots.servir()
    for lot, n, r in faites:                   # « publiée » ne se dit qu'une fois l'envoi fait
        A.repondre(lots, lot, n, 'publiee', r)
    print(f'{len(faites)} demande(s) faites')


# ---- L'essai ----

def essai(lots, depots, oreille):
    """Tout le parcours sur les vraies machines, avec la sourate al-Ikhlâṣ : ce que ferait l'application, puis la machine. Rien n'est publié, et le lot s'efface."""
    prendre = lambda a: urllib.request.urlopen(urllib.request.Request(f'https://verses.quran.foundation/Minshawi/Murattal/mp3/112{a:03}.mp3', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
    with tempfile.TemporaryDirectory() as t:
        l = []
        for a in range(1, 5):
            f = Path(t) / f'{a}.mp3'
            f.write_bytes(prendre(a))
            l += [D.onde(f), np.zeros(D.RATE // 2, '<i2')]
        son = ffmpeg(np.concatenate(l).astype('<i2').tobytes(), '-f', 's16le', '-ar', str(D.RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3')
    s = {'octets': len(son), 'sha256': A.empreinte(son), 'parts': [lots.deposer(son)]}
    corps = lambda n, geste, **x: A.ecrire_corps({'v': 1, 'sorte': 'coran', 'n': n, 'geste': geste, 'id': 'essai-de-la-machine', 'recitant': {'nom': 'Essai de la machine', 'lecture': 'h'}, **x})

    def suivre(n, attendu):
        dit, mots = A.reponse(lots.lot(lot['id']), n)
        assert dit == attendu, f'la demande {n} : {dit}'
        return json.loads(lots.prendre(mots[0]))
    lot = lots.ouvrir('essai-de-la-machine', 'Essai de la machine', corps(1, 'couper', son=s))
    try:
        assert lot['id'] in lister(lots)[0], 'le lot n’est pas vu'
        couper(lots, lot['id'], oreille)
        r = suivre(1, 'prete')
        assert r['sourates'] == [112] and len(r['versets']) == 4 and not r['manque'], r
        lots.ecrire(lot, corps(2, 'publier', son={**r['son'], 'parts': []}, versets=r['versets']))
        clore(lots, depots, envoyer=False)
        assert suivre(2, 'publiee')['sourates'] == [112]
        assert any(v['id'] == 'essai-de-la-machine' and v['ou'] == [[1, [112]]] for v in json.loads((depots.prendre(1) / 'catalogue.json').read_text(encoding='utf-8'))['voix']), 'la voix n’est pas au catalogue'
    finally:
        lots.fermer(lot)
    print('La machine marche : envoyer, écouter, découper, publier.')


def main():
    geste, *a = sys.argv[1:] or ['']
    lots = A.GitHub(depot=f"{ADRESSE.split('/')[3]}/{PREMIER}")
    if geste == 'lister' and not a:
        l, attend = lister(lots)
        print(f'{len(l)} enregistrement(s) à découper')
        with open(os.environ.get('GITHUB_OUTPUT', os.devnull), 'a', encoding='utf-8') as f:
            f.write(f"lots={A.court(l)}\nattend={'oui' if attend else 'non'}\n")
    elif geste == 'couper' and len(a) == 2:
        couper(lots, a[0], D.Oreille(a[1], os.cpu_count() or 2))
    elif geste in ('clore', 'essai') and len(a) == (geste == 'essai'):
        ici = Path(tempfile.mkdtemp())
        try:
            clore(lots, Depots(ici)) if geste == 'clore' else essai(lots, Depots(ici), D.Oreille(a[0], os.cpu_count() or 2))
        finally:
            shutil.rmtree(ici, ignore_errors=True)
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
