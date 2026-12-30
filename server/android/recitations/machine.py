"""La machine des récitations : un enregistrement que l'administrateur envoie depuis l'application devient une sourate découpée en versets, que tout le monde peut écouter.

Une machine de GitHub la fait tourner dans le dépôt des récitations, chaque fois que l'application l'appelle (depot/atelier.yml ; guide : docs/RECITANTS.md) :
    python3 machine.py lister                  les enregistrements à découper, pour les partager entre plusieurs machines
    python3 machine.py couper <lot> <modèle>   en découpe un, et dit les coupes que l'oreille doit trancher ; d'un ZIP ou d'un dossier partagé, il fait d'abord des lots de sourates
    python3 machine.py clore                   publie ce que l'oreille a vérifié, et retire ce qui est demandé
    python3 machine.py essai <modèle>          joue tout le parcours sur une courte sourate, sans rien publier

Les lots et leurs réponses sont ceux de l'atelier des qaṣâ'id (qasaid/atelier.py) : l'application écrit le corps d'un brouillon, la machine n'y ajoute que des pièces.
Ce qui est en ligne : <récitant>/<sourate><verset>.mp3, <récitant>/mots/<sourate>.txt, l'instant de chaque mot (mots.py), et photos/<voix>-<empreinte>.jpg ; machine.json dit tout ce que le dépôt contient,
catalogue.json ce que l'application propose : les sourates entières, et les photos."""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import zlib
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent / 'qasaid')]
import atelier as A  # noqa: E402
import decouper as D  # noqa: E402
import mots as T  # noqa: E402

PREMIER = 'turath-coran-audio'
ADRESSE = 'https://github.com/bayeousmane1/'
GESTES = ('couper', 'publier', 'retirer', 'fiche', 'photo')
CHAMPS = {'nom': 80, 'court': 30, 'ar': 30, 'lecture': 1, 'maniere': 20, 'source': 200, 'accord': 200}
MANIERES = ('', 'mujawwad', 'enseignement', 'enfant')
MACHINES = 100
SUITES = 40                                # l'application ne connaît que ces dépôts-là
PLEIN = 900_000_000                        # GitHub sert jusqu'à un gigaoctet par dépôt
LOURD, LONG = 400_000_000, 4 * 3600        # d'un seul enregistrement
PAQUET, LOT, BLANC = 4_000_000_000, 80 * 60, .6      # d'un ZIP ; secondes : ce que l'on met dans un même lot, et le silence que l'on pose entre deux sons reçus séparés
SONS = 'mp3|m4a|aac|ogg|opus|wav|flac|wma'
RYTHME, DEBIT = 24000, 40                  # le son publié : une voix, à 40 kilobits par seconde
RETARDS = (3, 5, 10, 15, 30)               # secondes entre deux regards sur la liste, quand elle tarde
OUVERT = 180_000                           # millisecondes : déplié, un son à écouter pèse 12 Mo par minute dans un téléphone
COMPTES = [len(s) for s in D.texte('h')]
IDENT = '[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?'
VOIX, COTE = '[a-z0-9][a-z0-9-]{0,41}', 400     # une voix telle que l'application la nomme (« sudais », « t-hady-toure ») ; le côté d'une photo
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
    if not (isinstance(d, dict) and d.get('v') == 1 and d.get('sorte') == 'coran' and entier(d.get('n'), 1, 10 ** 9) and d.get('geste') in GESTES and re.fullmatch(VOIX if d['geste'] == 'photo' else IDENT, str(d.get('id')))):
        return None
    if d['geste'] == 'photo':
        return {**d, 'sourates': [], 'bornes': {}} if d.get('photo') == '' or re.fullmatch(A.SHA, str(d.get('photo'))) else None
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
    b = d.get('bornes', {})                    # posées par la machine elle-même, quand les versets lui sont arrivés déjà séparés
    if not (isinstance(b, dict) and all(re.fullmatch(r'\d{1,3}:\d{1,3}', k) and isinstance(x, list) and len(x) == 2 and all(entier(y, 0, LONG * 1000) for y in x) for k, x in b.items())):
        return None
    f = d.get('fichiers', [])                  # de même, quand un lot réunit plusieurs enregistrements : [nom, début, fin, la sourate que dit ce nom, ou 0]
    if not (isinstance(f, list) and all(isinstance(x, list) and len(x) == 4 and isinstance(x[0], str) and all(entier(y, 0, LONG * 1000) for y in x[1:3]) and x[1] < x[2] and entier(x[3], 0, 114) for x in f)):
        return None
    return {'sourates': [], 'bornes': {}, 'fichiers': [], **d}


def attendue(lot):
    return A.attendue(lot, demande)


LETTRES = 'lettres.json'                   # ce que l'oreille a entendu, gardé avec le lot : de quoi caler chaque mot une fois les coupes tranchées


def clair(x):
    s = str(x).strip()
    return s[:1].upper() + s[1:400] or 'La machine n’a pas pu traiter cet enregistrement.'


# ---- Découper ----

def patienter(voir):
    """La liste de GitHub ne montre pas toujours aussitôt ce qui vient d'être écrit : on regarde jusqu'à y voir quelque chose, une minute au plus."""
    for s in (*RETARDS, None):
        x = voir()
        if x or s is None:
            return x
        time.sleep(s)


def lister(lots, seul=None):
    """Rend les lots à découper, et si autre chose attend une réponse. seul : ne regarder que ce lot."""
    l, attend = [], False
    for lot in [lots.lot(seul)] if seul else lots.lots():
        a = lot and attendue(lot)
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


def directe(lien):
    """Un lien de partage mène à une page : le fichier est à une autre adresse."""
    m = re.match(r'https://drive\.google\.com/(?:file/d/|open\?(?:.*&)?id=|uc\?(?:.*&)?id=)([\w-]{20,})', lien)
    if m:
        return f'https://drive.usercontent.google.com/download?id={m[1]}&export=download&confirm=t'
    return re.sub(r'([?&])dl=0\b', r'\1dl=1', lien) if re.match(r'https://(?:www\.)?dropbox\.com/', lien) else lien


def telecharger(lien, f):
    """Pose dans le fichier f ce qui est à cette adresse. Google Drive montre parfois une page avant un gros fichier : on suit son bouton."""
    u = directe(lien)
    for tour in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90) as r, open(f, 'wb') as g:
                b = r.read(1 << 20)
                fin = PAQUET if b[:4] == b'PK\x03\x04' else LOURD
                n = g.write(b)
                while b and n <= fin:
                    b = r.read(1 << 20)
                    n += g.write(b)
        except (OSError, ValueError) as x:
            raise AssertionError(f'rien n’a pu être pris à cette adresse ({getattr(x, "code", "") or "elle ne répond pas"}) : {lien[:200]}') from None
        assert n <= fin, f'ce ZIP est trop lourd : {PAQUET // 10 ** 9} Go au plus' if fin == PAQUET else 'cet enregistrement est trop lourd : 400 Mo au plus'
        page = Path(f).read_bytes().decode(errors='replace') if n < 2_000_000 and re.match(rb'\s*<(!doctype|html)', Path(f).read_bytes()[:200], re.I) else ''
        assert 'Quota exceeded' not in page, 'Google Drive ne donne plus ce fichier aujourd’hui : il a été trop téléchargé. Réessaie demain, ou fais-en une copie'
        champs = dict(re.findall(r'<input type="hidden" name="(\w+)" value="([^"]*)"', page)) if 'drive.usercontent.google.com/download' in page else {}
        if not champs or tour:
            break
        u = 'https://drive.usercontent.google.com/download?' + urllib.parse.urlencode({k: html.unescape(x) for k, x in champs.items()})
    assert not page, 'cette adresse mène à une page, pas à un fichier. ' + PARTAGE


PARTAGE = 'Dans Google Drive : « Partager », puis « Tous les utilisateurs disposant du lien », et copie le lien'


class Liens(HTMLParser):
    """Les liens d'une page, et ce que l'on y lit : [(adresse, texte)…]"""

    def __init__(self, page):
        super().__init__()
        self.l, self.ici = [], None
        self.feed(page)

    def handle_starttag(self, balise, attributs):
        if balise == 'a':
            self.ici = [dict(attributs).get('href') or '', '']

    def handle_data(self, texte):
        if self.ici:
            self.ici[1] += texte

    def handle_endtag(self, balise):
        if balise == 'a' and self.ici:
            self.l.append((self.ici[0], self.ici[1].strip()))
            self.ici = None


def dossier(lien):
    """Le numéro d'un dossier de Google Drive, ou None."""
    m = re.match(r'https://drive\.google\.com/(?:drive/(?:\w+/){0,3}folders/|embeddedfolderview\?(?:[^#]*&)?id=)([\w-]{20,})', lien)
    return m and m[1]


class Dossier:
    """Un dossier partagé de Google Drive, lu comme un ZIP : la page que Google en donne à tous dit ce qu'il contient, puis chaque fichier se prend à son adresse. Sans son directement dedans, ses sous-dossiers."""
    nom, entieres = 'ce dossier', True

    def __init__(self, id_, la):
        self.la, (self.liens, sous) = Path(la), self.page(id_)
        if not any(son(n) for n in self.liens):
            for nom, autre in list(sous.items())[:12]:
                self.liens.update({f'{nom}/{n}': u for n, u in self.page(autre)[0].items()})
        assert any(son(n) for n in self.liens), 'ce dossier ne contient aucun son, ou il n’est pas partagé. ' + PARTAGE

    def page(self, id_):
        try:
            with urllib.request.urlopen(urllib.request.Request(f'https://drive.google.com/embeddedfolderview?id={id_}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=90) as r:
                page = r.read(30_000_000).decode(errors='replace')
        except (OSError, ValueError):
            raise AssertionError('ce dossier ne s’ouvre pas de l’extérieur. ' + PARTAGE) from None
        fichiers, sous = {}, {}
        for u, nom in Liens(page).l:
            m = re.match(r'https://drive\.google\.com/file/d/([\w-]{20,})', u)
            if m:
                fichiers.setdefault(nom, f'https://drive.google.com/file/d/{m[1]}/view')
            elif dossier(u):
                sous.setdefault(nom, dossier(u))
        return fichiers, sous

    def tailles(self):
        return dict.fromkeys(self.liens, 0)

    def lire(self, nom):
        f = self.la / A.empreinte(nom.encode())
        telecharger(self.liens[nom], f)
        b = f.read_bytes()
        f.unlink()
        return b


class Zip:
    nom, entieres = 'ce ZIP', False

    def __init__(self, f):
        self.z, self.un_a_la_fois = zipfile.ZipFile(f), threading.Lock()

    def tailles(self):
        return {i.filename: i.file_size for i in self.z.infolist() if not i.is_dir()}

    def lire(self, nom):
        try:
            with self.un_a_la_fois:
                return self.z.read(nom)
        except (zipfile.BadZipFile, zlib.error, RuntimeError, NotImplementedError):      # abîmé, fermé par un mot de passe, ou d'une compression rare
            raise AssertionError(f'« {nom[-120:]} » ne s’ouvre pas dans ce ZIP : refais-le') from None


def paquet(f):
    with open(f, 'rb') as g:
        return g.read(4) == b'PK\x03\x04' and zipfile.is_zipfile(f)


def enregistrement(lots, lot, s, la):
    """Le son d'un lot : envoyé par morceaux, déjà rangé dans le lot, ou à prendre à l'adresse donnée. Rend (le fichier, ce qu'il pèse et son empreinte)."""
    f = Path(la) / 'recu'
    if 'lien' not in s:
        f.write_bytes(A.enregistrement(lots, lot, s))
        return f, s
    telecharger(s['lien'], f)
    if paquet(f):
        return f, None                         # il ne se range pas tel quel : on en tire des lots
    b = f.read_bytes()
    s = {'octets': len(b), 'sha256': A.empreinte(b)}
    lots.joindre(lot, f"son-{s['sha256'][:24]}", b)
    return f, s


# ---- Un récitant qui arrive en un seul fichier ----

def son(nom):
    base = nom.rsplit('/', 1)[-1]
    return '__MACOSX' not in nom and not base.startswith('.') and bool(re.search(rf'\.({SONS})$', base, re.I))


def annoncee(nom):
    """La sourate que dit le nom d'un fichier, écrite sur trois chiffres (036.mp3, « 036 - Yâ-Sîn.m4a ») ; ou 0 : « 12.mp3 » est peut-être un juz."""
    m = re.match(r'(\d{3})(?!\d)', nom.rsplit('/', 1)[-1])
    return int(m[1]) if m and 1 <= int(m[1]) <= 114 else 0


def trier(noms):
    """Ce que contient un ZIP ou un dossier : ({sourate : {verset : nom}}, [les autres sons]). Un verset s'appelle 036001.mp3 ; une sourate entière, comme on veut : l'oreille la reconnaît."""
    versets, autres = {}, []
    for nom in sorted(noms):
        base = nom.rsplit('/', 1)[-1]
        if not son(nom):
            continue
        m = re.fullmatch(rf'(?:.*\D)?(\d{{3}})[_ -]?(\d{{3}})\.({SONS})', base, re.I)
        s, a = (int(m[1]), int(m[2])) if m else (0, 0)
        if 1 <= s <= 114 and a == 0:
            continue                           # la basmala, à part : elle se dit avant les versets, et n'en est pas un
        if 1 <= s <= 114:                      # un compte de versets un peu différent n'arrête rien : l'oreille les range
            assert a not in versets.get(s, {}), f'le verset {s}:{a} y est deux fois : {versets[s][a][:120]}, {nom[:120]}'
            versets.setdefault(s, {})[a] = nom
        else:
            autres.append(nom)
    return versets, autres


def intitule(l):
    return f'Sourate {l[0]}' if len(l) == 1 else f'Sourates {l[0]} à {l[-1]}'


def suite(ondes):
    """Des sons mis bout à bout, un silence après chacun : (le tout, [[début, fin]…] en millisecondes)."""
    blanc, morceaux, bouts, t = np.zeros(round(BLANC * RYTHME), '<i2'), [], [], 0
    for w in ondes:
        bouts.append([t * 1000 // RYTHME, (t + len(w)) * 1000 // RYTHME])
        morceaux += [w, blanc]
        t += len(w) + len(blanc)
    brut, tout = ('-f', 's16le', '-ar', str(RYTHME), '-ac', '1', '-i', 'pipe:0'), np.concatenate(morceaux).tobytes()
    return next(b for b in (ffmpeg(tout, *brut, *x) for x in (('-c:a', 'flac', '-f', 'flac'), ('-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3'))) if len(b) <= LOURD), bouts


def grouper(l):
    """Par lots d'une heure vingt au plus, dans l'ordre. l : (quelque chose, combien de secondes)…"""
    groupe, dure = [], 0
    for x, n in l:
        if groupe and dure + n > LOT:
            yield groupe
            groupe, dure = [], 0
        groupe.append(x)
        dure += n
    if groupe:
        yield groupe


def ouvrir(lots, lot, d, source, la):
    """D'un ZIP ou d'un dossier partagé, des lots comme les autres. Ce qui est arrivé séparé se suit dans un même son, avec un silence entre deux, et l'on retient où chaque morceau commence : un verset, ou une sourate
    entière qui se découpera seule. Interrompu, il se reprend : ce qui était déjà en lot y reste."""
    tailles, base = source.tailles(), lambda nom: nom.rsplit('/', 1)[-1]
    versets, autres = trier(tailles)
    assert versets or autres, f'{source.nom} ne contient aucun son'
    if source.entieres:                        # des milliers de versets à demander un par un, c'est trop : les sourates entières suffisent
        assert autres, f'{source.nom} contient un fichier par verset : fais-en un ZIP, partage-le, et donne son adresse'
        versets = {}
    if d['sourates']:                          # celles que l'on y prend ; un nom qui ne dit pas la sienne passe aussi
        versets = {s: v for s, v in versets.items() if s in d['sourates']}
        autres = [x for x in autres if annoncee(x) in (0, *d['sourates'])]
        assert versets or autres, f'{source.nom} ne contient pas ' + (f"la sourate {d['sourates'][0]}" if len(d['sourates']) == 1 else 'ces sourates') + ' : un fichier s’y nomme par son numéro, « 036.mp3 »'
    numero, vues = lambda nom: int((re.match(r'\d{1,3}(?!\d)', base(nom)) or ['0'])[0]), set()
    autres = [x for x in sorted(autres, key=lambda x: (annoncee(x) or 999, x)) if numero(x) not in versets]      # la sourate entière, à côté de ses versets, ne se découpe pas une seconde fois
    autres = [x for x in autres if not annoncee(x) or not (annoncee(x) in vues or vues.add(annoncee(x)))]         # ni deux fois la même
    assert len(autres) <= 200, f'{source.nom} contient plus de 200 enregistrements qui ne portent pas le numéro de leur verset'
    assert all(tailles[n] <= LOURD for n in [*autres, *(n for v in versets.values() for n in v.values())]), f'un des enregistrements de {source.nom} pèse plus de 400 Mo'
    ouverts, faits, rates = {x['tag_name']: x for x in lots.lots()}, [], []

    def poser(cle, fichier, son, **x):
        """Un lot n'est une demande qu'une fois son son arrivé."""
        id_ = f"{d['id']}-{lot['id']}-{cle}"
        faits.append(cle)
        y = ouverts.get(f'atelier-{id_}')
        if y and demande(y):
            return
        if y:
            lots.fermer(y)
        y = lots.ouvrir(id_, f"{d['recitant']['nom']} · {fichier}"[:200], 'Cet enregistrement arrive.')
        s = {'octets': len(son), 'sha256': A.empreinte(son), 'parts': []}
        lots.joindre(y, f"son-{s['sha256'][:24]}", son)
        lots.ecrire(y, A.ecrire_corps({'v': 1, 'sorte': 'coran', 'n': 1, 'geste': 'couper', 'id': d['id'], 'recitant': d['recitant'], 'le': A.maintenant(), 'fichier': fichier[:120], 'son': s, **x}))

    def onde(cle, octets):
        g = la / f'onde-{cle}'
        g.write_bytes(octets)
        try:
            return D.onde(g, RYTHME)
        finally:
            g.unlink()

    def un_verset(x):
        s, a, octets = x
        try:
            return onde(f'{s}-{a}', octets)
        except AssertionError:
            raise AssertionError(f'le verset {s}:{a} ne contient pas de son lisible') from None

    def une_sourate(x):
        """Son onde, ou pourquoi elle manque : les autres n'attendent pas après elle."""
        i, nom = x
        try:
            w = onde(f'e{i}', source.lire(nom))
            assert len(w) <= LONG * RYTHME, 'cet enregistrement dure plus de quatre heures : partage-le en deux'
            return w
        except AssertionError as raison:
            return clair(raison)

    with ThreadPoolExecutor(os.cpu_count() or 2) as fils:
        def des_versets():
            for s in sorted(versets):
                noms = sorted(versets[s].items())
                v = dict(zip((a for a, _ in noms), fils.map(un_verset, ((s, a, source.lire(n)) for a, n in noms))))
                assert sum(map(len, v.values())) <= LONG * RYTHME, f'la sourate {s} dure plus de quatre heures'
                yield (s, v), sum(map(len, v.values())) / RYTHME + BLANC * len(v)

        def des_sourates():
            for i in range(0, len(autres), 4):     # quatre à la fois : dépliées, elles pèsent cent soixante-dix mégaoctets par heure
                for nom, w in zip(autres[i:i + 4], fils.map(une_sourate, enumerate(autres[i:i + 4], i))):
                    if isinstance(w, str):
                        rates.append([base(nom)[-120:], w])
                    else:
                        yield (nom, w), len(w) / RYTHME + BLANC

        for groupe in grouper(des_versets()):
            l, ondes = [s for s, _ in groupe], {f'{s}:{a}': w for s, v in groupe for a, w in v.items()}
            tout, bouts = suite(ondes.values())
            poser(f's{l[0]}-{l[-1]}', intitule(l), tout, sourates=l, bornes=dict(zip(ondes, bouts)))
        for i, groupe in enumerate(grouper(des_sourates()), 1):
            l, (tout, bouts) = [annoncee(nom) for nom, _ in groupe], suite([w for _, w in groupe])
            poser(f'e{i}', intitule(l) if all(l) else base(groupe[0][0]) + (f' et {len(l) - 1} autres' if len(l) > 1 else ''), tout, sourates=[s for s in l if s],
                  fichiers=[[base(nom)[-120:], *bout, s] for (nom, _), bout, s in zip(groupe, bouts, l)])
    assert faits, rates[0][1]
    A.repondre(lots, lot, d['n'], 'publiee', {'ouvert': len(faits), 'versets': sum(map(len, versets.values())), 'enregistrements': len(autres) - len(rates), 'rates': rates})
    lots.rappeler()                            # d'autres machines les découpent aussitôt
    print(f'{len(faits)} lots tirés de {source.nom}.')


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


def juger(w, oreille, d):
    """Où commence et finit chaque verset d'un lot : (la découpe, les lettres entendues, leurs instants en millisecondes).
    Des versets arrivés séparés se vérifient un par un, sauf quand ces fichiers les comptent autrement : l'oreille les découpe alors elle-même. Des sourates arrivées séparées se découpent une par une ;
    celle dont le fichier en contient une autre est laissée de côté (autres), comme ce qui ne se reconnaît pas (refus) : les autres n'attendent pas après elle."""
    lecture, ms = d['recitant']['lecture'], lambda instants, de=0: [de + round(float(x) * 1000) for x in instants]
    if not d['fichiers']:
        entendu = oreille.ecouter(w)
        codes, instants = D.lettres(entendu)
        return d['bornes'] and D.verifier(w, entendu, lecture, d['bornes']) or D.decouper(w, entendu, lecture, d['bornes'] and d['sourates']), codes.tolist(), ms(instants)
    r, codes, instants = {'sourates': [], 'versets': {}, 'manque': [], 'muets': [], 'coupes': [], 'autres': {}, 'refus': []}, [], []
    for nom, de, a, s in d['fichiers']:
        z = w[de * D.RATE // 1000:a * D.RATE // 1000]
        entendu = oreille.ecouter(z)
        try:
            x = D.decouper(z, entendu, lecture)
        except AssertionError as raison:
            r['refus'].append([nom, clair(raison)])
            continue
        la, deux = x['sourates'], [o for o in x['sourates'] if o in r['sourates']]
        if s and s not in la and len(la) == 1:
            r['autres'][str(s)] = la[0]
        elif deux:
            r['refus'].append([nom, f'La sourate {deux[0]} est déjà dans un autre fichier.'])
        else:
            c, i = D.lettres(entendu)
            codes += c.tolist()
            instants += ms(i, de)
            r['versets'].update({k: [y + de for y in v] for k, v in x['versets'].items()})
            r['coupes'] += [{**c, 'fin': c['fin'] + de, 'debut': c['debut'] + de, 'places': [[y + de for y in p] for p in c['places']]} for c in x['coupes']]
            for k in ('sourates', 'manque', 'muets'):
                r[k] += x[k]
    assert r['versets'], ' ; '.join([*(f'le fichier de la sourate {s} contient la sourate {o}' for s, o in r['autres'].items()), *(f'{nom} : {raison}' for nom, raison in r['refus'])])
    r['coupes'] = [c for c in r['coupes'] if c['doute'] != 'temoin'] or r['coupes'][:1]
    return r, codes, instants


def couper(lots, numero, oreille):
    lot = lots.lot(numero)
    a = lot and attendue(lot)
    if not a or a[0]['geste'] != 'couper':
        return print('Ce lot a changé entre-temps : rien à faire.')
    d = a[0]
    try:
        with tempfile.TemporaryDirectory() as t:
            id_ = dossier(d['son'].get('lien', ''))
            if id_:
                return ouvrir(lots, lot, d, Dossier(id_, t), Path(t))
            f, s = enregistrement(lots, lot, d['son'], t)
            if paquet(f):
                return ouvrir(lots, lot, d, Zip(f), Path(t))
            w = D.onde(f)
            assert len(w) <= LONG * D.RATE, 'cet enregistrement dure plus de quatre heures : partage-le en deux'
            r, codes, instants = juger(w, oreille, d)
            r.update(duree=len(w) * 1000 // D.RATE, son=s, extraits=extraits(lots, w, r['coupes']))
            lots.joindre(lot, LETTRES, A.court({'codes': codes, 'ms': instants}).encode(), sorte='application/json')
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
    """Tout ce que les dépôts contiennent : {v, voix : [{id, nom, court, ar, lecture, maniere, source, accord, sourates : {'36' : [dépôt, octets, versets présents]}}], photos : {voix : empreinte}}"""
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
    public = [{**{k: v.get(k, '') for k in ('id', 'nom', 'court', 'ar', 'lecture', 'maniere', 'source')}, 'ou': entieres(v), 'mots': 1} for v in e['voix'] if entieres(v)]
    la = depots.prendre(1)
    for nom, x in (('machine.json', e), ('catalogue.json', {'v': 1, 'du': A.maintenant(), 'voix': public, 'photos': e.get('photos', {})})):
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


def caler(lots, lot, versets, lecture, e):
    """{verset : l'instant de chacun de ses mots, comme l'application le lit} ; '' quand on ne le sait pas : le verset s'éclaire alors en entier."""
    f = A.piece(lot, LETTRES)
    if not f:
        return {k: '' for k in versets}
    x = json.loads(lots.lire(f))
    codes, t, mots, out = np.array(x['codes'], np.int16), np.array(x['ms'], np.float32) / 1000, T.mots_de(lecture), {}
    for k, (de, a) in versets.items():
        s, n = map(int, k.split(':'))
        i, j = np.searchsorted(t, [de / 1000 - .05, a / 1000 + .05])
        suite = T.caler(codes[i:j], t[i:j] - de / 1000, e[de // 10:a // 10], mots[s - 1][n - 1], T.ouverture(s, n))
        out[k] = T.chaine(suite) if suite else ''
    return out


def noter(depots, v, s, temps):
    """Les mots d'une sourate, une ligne : un verset entre deux espaces. Ceux que l'on publie remplacent les leurs, les autres restent."""
    la, nom = depots.prendre(v['sourates'][str(s)][0]), f"{v['id']}/mots/{s:03}.txt"
    vieux = subprocess.run(['git', '-C', str(la), 'show', f':{nom}'], capture_output=True, text=True)
    l = vieux.stdout.rstrip('\n').split(' ') if vieux.returncode == 0 else []
    l = [*l, *[''] * COMPTES[s - 1]][:COMPTES[s - 1]]
    for a, x in temps.items():
        l[a - 1] = x
    (la / nom).parent.mkdir(parents=True, exist_ok=True)
    (la / nom).write_text(' '.join(l) + '\n', encoding='utf-8')
    A.git(la, 'add', '--sparse', '--', nom)


def portrait(depots, e, id_, b=None):
    """La photo d'une voix : un petit carré, sans rien de ce que l'appareil y avait noté (le lieu, la date). Sans photo, celle qui est en ligne s'en va."""
    la, photos = depots.prendre(1), e.setdefault('photos', {})
    vieille, nom = photos.pop(id_, None), lambda cle: f'photos/{id_}-{cle}.jpg'
    if b is not None:
        assert b[:3] == b'\xff\xd8\xff' and len(b) <= 2_000_000, 'cette photo ne se lit pas : choisis-en une autre'
        j = ffmpeg(b, '-f', 'mjpeg', '-i', 'pipe:0', '-frames:v', '1', '-vf', f"crop='min(iw,ih)':'min(iw,ih)',scale={COTE}:{COTE}:flags=lanczos", '-map_metadata', '-1', '-q:v', '4', '-f', 'mjpeg')
        photos[id_] = A.empreinte(j)[:8]
        (la / 'photos').mkdir(exist_ok=True)
        (la / nom(photos[id_])).write_bytes(j)
        A.git(la, 'add', '--sparse', '--', nom(photos[id_]))
    if vieille and vieille != photos.get(id_):
        A.git(la, 'rm', '-q', '--cached', '--sparse', '--', nom(vieille))


def publier(lots, lot, d, depots, e):
    """Pose dans la copie des dépôts ce que l'oreille a vérifié. Rend ce que l'on en dira ; une assertion en chemin n'y laisse rien."""
    if d['geste'] == 'photo':
        portrait(depots, e, d['id'], lots.prendre(d['photo']) if d['photo'] else None)
        return {'dit': f"{d['id']} : " + ('sa photo' if d['photo'] else 'photo retirée')}
    v = next((v for v in e['voix'] if v['id'] == d['id']), None)
    if d['geste'] == 'retirer':
        assert v, 'cette voix n’est plus en ligne'
        partent = [s for s in v['sourates'] if not d['sourates'] or int(s) in d['sourates']]
        for s in partent:
            n = v['sourates'].pop(s)[0]
            l = [f for f in depots.fichiers(n, v['id']) if f.startswith((f"{v['id']}/{int(s):03}", f"{v['id']}/mots/{int(s):03}"))]
            for i in range(0, len(l), 500):
                A.git(depots.prendre(n), 'rm', '-q', '--cached', '--sparse', '--', *l[i:i + 500])
        if not v['sourates']:
            portrait(depots, e, 't-' + v['id'])
        return {'sourates': sorted(map(int, partent)), 'dit': f"{v['nom']} : " + ('retiré' if not v['sourates'] else f'{len(partent)} sourates retirées')}
    r = d['recitant']
    assert not v or v['lecture'] == r['lecture'], f"« {v and v['nom']} » est déjà en ligne dans l’autre lecture : donne une autre adresse à ce récitant"
    v = {**(v or {'sourates': {}}), 'id': d['id'], **r}
    if d['geste'] == 'fiche':
        assert v['sourates'], 'rien de ce récitant n’est en ligne'
        poser(e, v)
        return {'dit': f"{v['nom']} : sa fiche"}
    with tempfile.TemporaryDirectory() as t:
        f, _ = enregistrement(lots, lot, d['son'], t)
        w, e16 = D.onde(f, RYTHME), D.energie(D.onde(f))
    fin = len(w) * 1000 // RYTHME
    for k, (de, a) in d['versets'].items():
        assert a - de >= 300 and a <= fin + 100, f'le verset {k} ne dure rien : place son début et sa fin'
    with ThreadPoolExecutor(os.cpu_count() or 2) as fils:
        sons = dict(zip(d['versets'], fils.map(lambda x: mp3(w[x[0] * RYTHME // 1000:x[1] * RYTHME // 1000]), d['versets'].values())))
    v['sourates'] = dict(v['sourates'])
    dites, manque, temps = sorted({int(k.split(':')[0]) for k in sons}), {}, caler(lots, lot, d['versets'], r['lecture'], e16)
    for s in dites:
        presents = ranger(depots, e, v, s, {int(k.split(':')[1]): x for k, x in sons.items() if int(k.split(':')[0]) == s})
        noter(depots, v, s, {int(k.split(':')[1]): x for k, x in temps.items() if int(k.split(':')[0]) == s})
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


def clore(lots, depots, envoyer=True, seul=None):
    """Répond à chaque demande : une publication, un retrait, une fiche. Un seul envoi pour toutes celles d'un passage. seul : ne répondre qu'à ce lot."""
    faites, e = [], None
    attendent = lambda: [lot for lot in lots.lots() if (a := attendue(lot)) and a[0]['geste'] != 'couper']
    for lot in [lots.lot(seul)] if seul else reversed(patienter(attendent)):          # les plus anciennes d'abord : la dernière l'emporte
        lot = lot and lots.lot(lot['id'])      # relu à son tour : on a pu y renoncer entre-temps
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
    """Tout le parcours sur les vraies machines, avec la sourate al-Ikhlâṣ : ce que ferait l'application, puis la machine. Rien n'est publié, le lot s'efface, et aucun autre n'est touché."""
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

    def paraitre(quoi):
        debut = time.monotonic()
        assert patienter(lambda: any(r['id'] == lot['id'] and attendue(r) for r in lots.lots())), f'{quoi} n’est pas dans la liste'
        print(f'{quoi} se voit dans la liste au bout de {time.monotonic() - debut:.1f} s')
    lot = lots.ouvrir('essai-de-la-machine', 'Essai de la machine', corps(1, 'couper', son=s))
    try:
        paraitre('Un nouvel enregistrement')
        assert lister(lots, lot['id']) == ([lot['id']], False), 'le lot n’est pas pris'
        assert lister(lots, lot['id']) == ([], False), 'un second passage reprendrait le même lot'
        couper(lots, lot['id'], oreille)
        r = suivre(1, 'prete')
        assert r['sourates'] == [112] and len(r['versets']) == 4 and not r['manque'], r
        lots.ecrire(lot, corps(2, 'publier', son={**r['son'], 'parts': []}, versets=r['versets']))
        paraitre('Une demande changée')
        clore(lots, depots, envoyer=False, seul=lot['id'])
        assert suivre(2, 'publiee')['sourates'] == [112]
        assert any(v['id'] == 'essai-de-la-machine' and v['ou'] == [[1, [112]]] for v in json.loads((depots.prendre(1) / 'catalogue.json').read_text(encoding='utf-8'))['voix']), 'la voix n’est pas au catalogue'
    finally:
        lots.fermer(lot)
    print('La machine marche : envoyer, écouter, découper, publier.')


def main():
    geste, *a = sys.argv[1:] or ['']
    lots = A.GitHub(depot=f"{ADRESSE.split('/')[3]}/{PREMIER}")
    if geste == 'lister' and not a:
        vus = lambda: [r for r in [lister(lots)] if any(r)]
        l, attend = ((patienter(vus) if os.environ.get('GITHUB_EVENT_NAME') == 'repository_dispatch' else vus()) or [([], False)])[0]      # l'application vient d'appeler : elle a donc demandé quelque chose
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
