"""Prépare les voix des Qaṣâ’id des Cheikhs : du texte et des enregistrements reçus jusqu'au dépôt que l'application écoute.

    python3 preparer.py proposer fiche | œuvre.json | œuvre.zip [--voix nom] [--fois n] [--jusqua n] [--a-caler]
                                                             des repères à vérifier : une œuvre .zip à ouvrir dans l'application
    python3 preparer.py comparer vérifiée.json proposée.zip  la justesse des repères proposés, une fois vérifiés à l'oreille
    python3 preparer.py publier vérifiée.json fiche <dépôt des voix>
                                                             coupe aux vers, contrôle, et met à jour le catalogue
    python3 preparer.py retirer <qaṣîda> <dépôt des voix> [--voix identifiant]
                                                             retire une qaṣîda entière, ou une seule de ses voix

On part du texte et des sons reçus, rangés à côté de la fiche, ou d'une œuvre envoyée par l'application (Livres › Œuvres › … › Envoyer cette œuvre).
Une œuvre envoyée sans ses sons les retrouve à côté d'elle, tels qu'ils ont été enregistrés ou dans le .zip rendu par « proposer ».
La fiche dit d'où vient chaque chose. C'est la fiche TURÂTH, la même que dans l'application, avec son texte en dessous (un fichier de texte, un document Word ou
des sous-titres : voir docs/OEUVRES.md), chaque voix nommant son enregistrement par « Son : … ». Ou bien un fichier .json, qui sait dire quelques choses de plus :
    {"id": "…", "maitre": "cheikh-…", "voie": "…", "une": true,
     "titre": "…", "arabe": "…", "texte": "vers.txt", "source": {"texte": "…", "traduction": "…"},          (inutiles si l'on part d'une œuvre)
     "voix": [{"fichier": "voix.mp3" ou "de": "nom de la voix dans l'œuvre", "id": "…", "nom": "…", "style": "kurel" ou "rajass",
               "origine": "…", "source": "…", "accord": "…"}]}
Une voix peut dire aussi : "calage", les sous-titres (.srt) d'une récitation déjà calée, un vers par sous-titre : « proposer » part de leurs temps, et le texte
en est tiré quand la fiche ne nomme pas de "texte" ; "debut", la seconde où commence le premier vers quand une annonce ou un prélude le précède ;
"partielle": true, si l'enregistrement ne dit pas tous les vers (« --jusqua 7 » s'il s'arrête au vers 7) ; "depot", le dépôt où la ranger quand le premier est plein.

Le son est encodé une seule fois (Opus, mono), par « proposer » : ce que l'oreille vérifie dans l'application est, paquet pour paquet, ce qui sera publié.
C'est aussi une question de justesse : dans un MP3 à débit variable, un lecteur qui saute à un instant tombe à côté d'une seconde ou davantage ;
le fichier rendu ici porte sa table des temps, et le saut y est exact. À la publication, les morceaux commencent aux vers : l'application ne demande
que les octets du vers touché, et l'écoute suivie reste sans coupure. Déplacer un repère ne change que les morceaux voisins.
Il faut ffmpeg, Node et numpy. Rien n'est publié sans source, sans accord ou sans vérification à l'oreille, ni que l'application refuserait (controler.cjs)."""
import argparse
import base64
import hashlib
import html
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import zipfile
from contextlib import contextmanager
from datetime import date, timedelta
from difflib import SequenceMatcher
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '1')     # avant numpy : sur d'aussi petites matrices, plusieurs fils se gênent, et tout prend quatre fois plus longtemps
import numpy as np                # noqa: E402

import soustitres                 # noqa: E402
import webm                       # noqa: E402

ICI = Path(__file__).resolve().parent
PREMIER = 'turath-qasaid-audio'      # le catalogue, les fiches et les premières voix ; les dépôts suivants (-2 à -99) n'ont que des voix
SUITE = '-([2-9]|[1-9][0-9])'        # le même motif que dans coeur.js et install.py
RESERVES = ('cache', 'essai', 'cheikh', 'recueil', 'fil')     # des adresses de l'onglet (coeur.js) : aucune qaṣîda ni aucun recueil ne porte ces noms
DEPOTS = 900e6           # un dépôt servi par GitHub Pages reste sous 1 Go : au-delà, un second dépôt prend la suite
ANCIENNE_LIMITE = 2000   # les applications d'avant les recueils ne lisent pas une liste plus longue ; celles d'aujourd'hui vont jusqu'à 12 000 (coeur.js)
FICHIER = 95e6           # GitHub refuse un fichier de plus de 100 Mio
OEUVRE, MOINDRE = 50e6, 24     # une voix plus lourde ne s'ouvre pas dans Livres › Œuvres (oeuvres/coeur.js) ; en dessous de ce débit, une voix s'abîme
# Ce qui distingue la voix rendue par « proposer » de l'enregistrement reçu, et où en est son calage (l'application écrit « vérifiée » elle-même).
EXACT, A_VERIFIER, A_CALER, VERIFIEE = '-exact', ' · à vérifier', ' · à caler', ' · vérifiée'
ETATS = re.compile(f'({A_VERIFIER}|{A_CALER}|{VERIFIEE}| \\(reçue\\))$')
court = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
empreinte = lambda b: hashlib.sha256(b).hexdigest()
motif = lambda erreur: (re.findall(r'^\w*Error: (.*)', erreur, re.M) or [erreur.strip()[-300:]])[0]      # la phrase utile d'une erreur de Node
nu = lambda s: ''.join(c for c in unicodedata.normalize('NFKD', s).casefold() if c.isalnum())      # les seules lettres et chiffres, sans accent ni casse


class Arret(Exception):
    """Le travail s'est arrêté en route : la mémoire a manqué, ou la machine s'est éteinte. Le fichier n'y est pour rien."""


def clair(e):
    return f'« {Path(e.filename).name} » est introuvable' if isinstance(e, FileNotFoundError) else str(e)


@contextmanager
def pour(voix, fichier=''):
    """Avec cinq voix dans la fiche, une erreur doit dire laquelle est en cause."""
    try:
        yield
    except (AssertionError, SystemExit, OSError) as e:
        raise SystemExit(f"{voix}{f' ({fichier})' if fichier else ''} : {clair(e)}") from None


def origine(t):
    """L'identifiant et le nom de départ d'une voix : sans la marque de l'outil, ni le « -2 » et le « (reçue) » que l'application ajoute à une deuxième version."""
    i, n = t['id'], t['nom']
    while m := ETATS.search(n):
        n = n[:m.start()]
        if 'reçue' in m[0]:
            i = re.sub(r'-\d+$', '', i)
    return i.removesuffix(EXACT), n


heure = lambda ms: (f'{ms // 3600000}:{ms // 60000 % 60:02}' if ms >= 3600000 else str(ms // 60000)) + f':{ms // 1000 % 60:02}'      # 2:05:09, 5:09


def lister(l):
    return ', '.join(f"{t['id']} ({t['nom']}, {t['duree'] // 1000} s, {len(t['reperes'])} repères)" for t in l)


# ---- Lire ce qui a été reçu ----

def bureau(b, nom):
    """Le texte d'un document Word ou OpenDocument : un paragraphe par ligne, comme on le verrait."""
    try:
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            dedans = next(x for x in z.infolist() if x.filename in ('word/document.xml', 'content.xml'))
            assert dedans.file_size < 50e6, f'{nom} est trop long pour un texte'
            s = z.read(dedans).decode('utf-8')
    except (zipfile.BadZipFile, StopIteration):
        raise SystemExit(f'{nom} n’est pas un document Word (.docx) ou OpenDocument (.odt) lisible.') from None
    s = re.sub(r'<(?:w:br|w:cr|text:line-break)\b[^>]*>|</(?:w:p|text:p|text:h)>', '\n', re.sub(r'<(?:w:tab|text:tab)\b[^>]*>', '\t', re.sub(r'\s*\n\s*', ' ', s)))
    return html.unescape(re.sub('<[^>]+>', '', s))


def lire(fichier):
    b = fichier.read_bytes()
    if b[:2] == b'PK':
        return bureau(b, fichier.name)
    zeros = b[:400:2].count(0), b[1:400:2].count(0)      # « Unicode » sans sa marque : les chiffres et les fins de ligne y ont un octet nul
    try:
        return b.decode('utf-16' if b[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig' if not any(zeros) else 'utf-16-be' if zeros[0] > zeros[1] else 'utf-16-le')
    except UnicodeDecodeError:
        raise SystemExit(f'{fichier.name} n’est pas un texte en UTF-8 : enregistre-le de nouveau en choisissant « UTF-8 ».') from None


def lire_json(fichier):
    try:
        return json.loads(lire(fichier))
    except json.JSONDecodeError as e:
        raise SystemExit(f'{fichier.name} : guillemet, virgule ou accolade à revoir, ligne {e.lineno}, colonne {e.colno}.') from None


def lire_fiche(fichier):
    """Ce que dit la fiche d'une qaṣîda : un fichier .json, ou la fiche TURÂTH, celle de l'application (oeuvres/fiche.js), dans un texte, un document Word ou des sous-titres."""
    s = lire(fichier)
    if s.lstrip()[:1] in ('{', '['):
        return forme(lire_json(fichier))
    with pour(fichier.name):
        x = soustitres.texte(s)
        c, voix = x['champs'], x['voix']
        manque = [nom for nom, la in (('Titre', c.get('titre')), ('Cheikh', c.get('maitre')), ('Voix', voix)) if not la]
        assert not manque, 'il manque en tête : ' + ', '.join(f'« {nom} : … »' for nom in manque)
        noms, connus = [], json.loads((ICI.parent / 'patrimoine/maitres.json').read_text(encoding='utf-8'))['maitres']
        for i, v in enumerate(voix, 1):
            assert v.get('nom'), f'« Voix : … » manque : qui récite dans l’enregistrement {i} ?'
            noms.append(soustitres.adresse(v['nom'], noms, 'voix'))
        maitre = soustitres.demander('F.maitreDe(...a)', c['maitre'], connus) or c['maitre']      # « Serigne Touba », « Cheikh Ahmadu Bamba » : un seul cheikh dans l'onglet
        p = {'id': soustitres.adresse(c['titre']), 'titre': c['titre'], 'arabe': c.get('arabe', ''), 'maitre': maitre, 'source': {'texte': c.get('source', ''), 'traduction': c.get('traduction', '')},
             'voix': [{'id': i, 'nom': v['nom'], 'style': v.get('style', ''), 'source': v.get('source', ''), 'accord': v.get('accord', ''), 'fichier': v.get('fichier', '')} for i, v in zip(noms, voix)]}
        if c.get('voie'):
            p['voie'] = c['voie']
        if c.get('recueil'):
            la = soustitres.demander('F.place(a[0])', c.get('rang', ''))
            assert la, f"« Rang : {c.get('rang', '…')} » : la place de cette qaṣîda dans son recueil, « 3 » ou « 3/12 »"
            p.update(recueil={'id': soustitres.adresse(c['recueil'], (), 'livre'), 'titre': c['recueil'], **({'total': la['total']} if 'total' in la else {})}, rang=la['rang'])
        # Des temps devant chaque vers sont ceux de la première voix ; sinon, le document est le texte.
        if x['temps']:
            p['voix'][0]['calage'] = fichier.name
        else:
            p['texte'] = fichier.name
    return forme(p)


def forme(p):
    """Une fiche .json s'écrit à la main : ce qui n'a pas la forme attendue est nommé avant tout le reste."""
    assert isinstance(p, dict), 'la fiche s’écrit entre accolades : { … }'
    assert 'calage' not in p, '« calage » s’écrit dans la voix qu’il cale, pas à côté du titre'
    assert isinstance(p.get('source') or {}, dict), '« source » s’écrit entre accolades : "source": {"texte": "…"}'
    voix = p.get('voix') or []
    assert isinstance(voix, list) and all(isinstance(v, dict) for v in voix), '« voix » s’écrit entre crochets, avec des accolades autour de chaque voix, même quand il n’y en a qu’une : "voix": [{ … }]'
    for d, ou, noms in ((p, '', ('id', 'titre', 'arabe', 'maitre', 'texte')), (p.get('source') or {}, 'source : ', ('texte', 'traduction')),
                        *((v, f"voix {i} : ", ('id', 'nom', 'fichier', 'calage', 'style', 'origine', 'source', 'accord', 'de')) for i, v in enumerate(voix, 1))):
        for k in noms:
            assert isinstance(d.get(k) or '', str), f'{ou}« {k} » s’écrit entre guillemets'
    return p


def ouvrir(chemin, seule=None):
    """(œuvre, {identifiant de voix: octets du son}) d'un envoi .zip ou .json, ou d'une fiche (lire_fiche) posée à côté du texte et des sons reçus.
    seule : la voix que l'on veut ; les sons des autres voix de la fiche n'ont pas à être là."""
    chemin = Path(chemin)
    sons = {}

    def oeuvre(f):
        assert isinstance(f, dict) and f.get('schema') == 'turath-oeuvre-1' and f.get('vers') and isinstance(f.get('pistes'), list), f'{chemin.name} n’est pas une œuvre de l’application'
        return f
    assert not chemin.is_dir(), f'« {chemin.name} » est un dossier : donne la fiche ou l’œuvre qu’il contient'
    if chemin.read_bytes()[:2] == b'PK' and chemin.suffix.lower() not in ('.docx', '.odt'):
        assert zipfile.is_zipfile(chemin), f'{chemin.name} est abîmé ou incomplet : envoie-le de nouveau'
        with zipfile.ZipFile(chemin) as z:
            assert z.testzip() is None, f'{chemin.name} est abîmé : envoie-le de nouveau'
            assert 'oeuvre.json' in z.namelist(), f'{chemin.name} n’est pas une œuvre de l’application'
            f = oeuvre(json.loads(z.read('oeuvre.json')))
            for p in f['pistes']:
                if p['id'] + '.audio' in z.namelist():
                    sons[p['id']] = z.read(p['id'] + '.audio')
    else:
        f = lire_json(chemin) if lire(chemin).lstrip()[:1] in ('{', '[') else {}
        if 'schema' not in f:
            return composer(chemin.parent, lire_fiche(chemin), seule)
        oeuvre(f)

        def reconnaitre(taille, octets):
            for p in f['pistes']:
                if p['id'] not in sons and p['octets'] == taille and empreinte(b := octets()) == p['sha256']:
                    sons[p['id']] = b
        for s in sorted(chemin.parent.iterdir()):
            if s.suffix.lower() == '.zip':
                try:
                    with zipfile.ZipFile(s) as z:
                        for i in z.infolist():
                            reconnaitre(i.file_size, lambda: z.read(i))
                except zipfile.BadZipFile:
                    print(f'{s.name} est abîmé ou incomplet : laissé de côté')
            elif s.is_file():
                reconnaitre(s.stat().st_size, s.read_bytes)
    for p in f['pistes']:
        assert p['id'] not in sons or empreinte(sons[p['id']]) == p['sha256'], f"le son de « {p['nom']} » n’est pas celui de l’œuvre"
    return f, sons


def decouper(fichier):
    """(les vers d'un texte, ses titres, ce qui est à relire), comme les reconnaît l'écran « Ajouter une œuvre »."""
    with pour(fichier.name):
        r = soustitres.texte(lire(fichier))
    return r['vers'], r['parties'], [(soustitres.LE_TEXTE if sorte == ['ensemble'] else f'vers {i + 1}', quoi) for i, quoi, *sorte in r['relire']]


def lire_calage(dossier, v):
    """(les sous-titres d'une voix, leurs vers en colonnes, ce qui est à relire)."""
    with pour(v.get('nom') or v.get('id') or 'une voix', v['calage']):
        l, coupes = soustitres.lire(lire(dossier / v['calage']))
        vers, relire = soustitres.colonnes(l)
        return l, vers, coupes + relire


def d_ou_vient(p):
    """La voix dont le calage donne le texte : la première de la fiche qui en a un. None quand le texte est à part."""
    return None if p.get('texte') else next((v for v in p.get('voix') or [] if v.get('calage')), None)


def texte_de(dossier, p, dire=lambda s: None):
    """(les vers, les titres) de la fiche : ceux de son texte, sinon ceux de la première voix déjà calée."""
    v, sans = d_ou_vient(p), ' : si le texte est dans les sous-titres, ôte « texte » de la fiche et nomme-les dans la voix, à « calage »'
    if not v:
        assert not p['texte'].lower().endswith(('.srt', '.vtt')), f"« {p['texte']} » n’est pas un texte seul{sans}"
        assert (dossier / p['texte']).is_file() or not any(w.get('calage') for w in p['voix']), f"« {p['texte']} » est introuvable{sans}"
        vers, titres, relire = decouper(dossier / p['texte'])
    else:
        l, lus, relire = lire_calage(dossier, v)
        (vers, ordre), titres = soustitres.ordonner(lus), []
        nom = lambda i: l[ordre.index(i)].nom
        relire += [(nom(i), f'presque le même que le {nom(j)} : si c’est ce vers redit, écris-le pareil ; sinon le texte aurait un vers de trop') for i, j in soustitres.presque(vers)]
    dire(f"Texte tiré de {v['calage'] if v else p['texte']} : {len(vers)} vers. Le premier : " + ', '.join(f'{k} « {x} »' for k, x in zip(('première moitié', 'seconde moitié', 'phonétique', 'français', 'wolof'), vers[0]) if x))
    if relire:
        dire('    À relire, rien n’est corrigé ici :')
    for qui, quoi in relire[:20]:
        dire(f'    {qui} : {quoi}')
    if len(relire) > 20:
        dire(f'    et {len(relire) - 20} autres')
    return vers, titres


def composer(dossier, p, seule=None):
    """Une œuvre faite du texte et des sons reçus : un texte au découpage de l'application (une ligne par vers, ou deux), ou des sous-titres déjà calés."""
    manque = [k for k in ('id', 'titre', 'maitre', 'texte', 'voix') if not p.get(k) and not (k == 'texte' and any(v.get('calage') for v in p.get('voix') or []))]
    assert not manque, 'il manque dans la fiche : ' + ', '.join(manque)
    identifiants(p)
    vers, titres = texte_de(dossier, p, print)
    f = {'schema': 'turath-oeuvre-1', 'id': p['id'], 'titre': p['titre'], 'arabe': p.get('arabe', ''), 'maitre': p['maitre'], 'genre': 'poeme', 'statut': 'a-relire',
         'source': p.get('source') or {}, 'vers': vers, 'parties': p.get('parties', titres), 'pistes': []}
    sons = {}
    voix = [v for v in p['voix'] if seule in (None, v['id'], v.get('nom'))]
    assert voix, f'aucune voix « {seule} » dans la fiche : ' + ', '.join(v['id'] for v in p['voix'])
    for v in voix:
        with pour(v.get('nom') or v['id'], v.get('fichier')):
            assert v.get('nom') and v.get('fichier'), 'il manque « nom » ou « fichier » dans la fiche (dans la fiche TURÂTH, « Son : … »)'
            assert type(v.get('debut', 0)) in (int, float), '« debut » est un nombre de secondes, par exemple 8.5'
            assert not (v.get('calage') and 'debut' in v), '« calage » dit déjà où commence chaque vers : ôte « debut »'
            s = (dossier / v['fichier']).read_bytes()
            t = {'id': v['id'], 'nom': v['nom'], 'duree': len(decoder(s)) // 16, 'type': 'audio/mpeg', 'octets': len(s), 'sha256': empreinte(s),
                 'reperes': [[round(v['debut'] * 1000), 0, 1]] if 'debut' in v else []}
            if v.get('calage'):
                l, lus, _ = lire_calage(dossier, v)
                assert l[-1].debut < t['duree'], (f"{v['calage']} va jusqu’à {heure(l[-1].fin)} et l’enregistrement dure {heure(t['duree'])} : ils ne vont pas ensemble. "
                                                  'Si l’enregistrement s’arrête avant la fin du texte, ôte des sous-titres les vers qu’il ne dit pas')
                try:
                    places = soustitres.situer(lus, f['vers'], [x.nom for x in l])
                except AssertionError as e:
                    w = d_ou_vient(p)
                    raise AssertionError(f"{e}. " + (f"Le texte vient de {w['calage']}, {len(f['vers'])} vers : mets en premier, dans la fiche, la voix qui dit tout, ou donne le texte entier à part, dans « texte »"
                                                      if w else f"Le texte est celui de {p['texte']}, {len(f['vers'])} vers")) from None
                t['calage'] = {'debuts': [[x.debut, i] for x, i in zip(l, places)], 'fin': l[-1].fin}
            f['pistes'].append(t)
            sons[v['id']] = s
    return f, sons


def identifiants(p):
    """Des noms de fichiers et des adresses en seront faits : lettres minuscules sans accent, chiffres et tirets."""
    assert 1 <= len(p['voix']) <= 5, f"une qaṣîda a de une à cinq voix : la fiche en a {len(p['voix'])}"
    noms = [p['id'], *(w.get('id') or '' for w in p['voix'])]
    for n in noms:
        assert re.fullmatch('[a-z0-9][a-z0-9-]{1,59}', n) and n not in RESERVES, \
            f"l’identifiant « {n} » ne convient pas : de 2 à 60 lettres minuscules sans accent, chiffres et tirets, sans espace (ni {', '.join(f'« {x} »' for x in RESERVES)})"
    assert len(set(noms[1:])) == len(p['voix']), 'deux voix portent le même identifiant : ' + ', '.join(noms[1:])
    for n in noms[1:]:                         # « voix/<qaṣîda>-<voix>-<empreinte>.weba » : l'application ne demande pas un nom plus long
        assert len(noms[0]) + 1 + len(n) <= 120, f'« {noms[0]} » et « {n} » font ensemble un nom de fichier trop long : raccourcis l’un des deux identifiants'


def ffmpeg(son, *options, mots='error'):
    """Le son passe par un vrai fichier : un M4A de téléphone range souvent sa table à la fin, et il faut pouvoir y revenir."""
    with tempfile.NamedTemporaryFile() as t:
        t.write(son)
        t.flush()
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-v', mots, '-i', t.name, '-vn', '-ac', '1', *options], capture_output=True)
    if r.returncode in (255, -9, -15):
        raise Arret('le travail sur ce son s’est arrêté avant la fin (mémoire pleine, ou programme interrompu) : relance')
    assert r.returncode == 0, 'ce fichier n’est pas un son lisible (' + (r.stderr.decode(errors='replace').strip().splitlines() or ['ffmpeg'])[-1][:200] + ')'
    return r


def decoder(son):
    x = np.frombuffer(ffmpeg(son, '-ar', '16000', '-f', 'f32le', 'pipe:1').stdout, np.float32)
    assert len(x) >= 16000, 'ce fichier ne contient presque aucun son'
    return x


# ---- Proposer et comparer ----

def admise(f):
    """L'application contrôle une œuvre en l'ouvrant, sans dire ce qui la gêne : l'outil le fait avant elle, en le nommant."""
    cle = lambda s: re.fullmatch('[A-Za-z0-9][A-Za-z0-9_-]{0,79}', s or '')
    for quoi, i in [('de l’œuvre', f['id']), *(('d’une voix', p['id']) for p in f['pistes'])]:
        assert cle(i), f'l’identifiant {quoi}, « {i} », n’est pas pris par l’application : seulement des lettres sans accent, des chiffres et des tirets, sans espace'
    assert (f['source'].get('texte') or '').strip(), 'la source du texte manque : remplis « source.texte » dans la fiche'
    for nom, v in (('titre', f['titre']), ('maitre', f['maitre']), ('arabe', f.get('arabe') or '')):
        assert len(v) <= 240, f'« {nom} » fait {len(v)} signes : l’application en accepte 240'
    for i, v in enumerate(f['vers'], 1):
        assert v[0].strip(), f'vers {i} : sa première moitié est vide'
        assert 2 <= len(v) <= 5, f'vers {i} : il a {len(v)} colonnes, l’application en accepte cinq'
    r = subprocess.run(['node', '-e', "require(process.argv[1]).verifier(JSON.parse(require('fs').readFileSync(0,'utf8')))", str(ICI.parent / 'oeuvres/coeur.js')],
                       input=court(f), capture_output=True, text=True, encoding='utf-8')
    assert r.returncode == 0, 'l’application refuserait cette œuvre : ' + motif(r.stderr)


def a_proposer(f, sons, voulue):
    """Les voix à caler : pas celles que l'oreille a déjà vérifiées, ni la proposition d'avant quand l'enregistrement d'origine est là."""
    l = [p for p in f['pistes'] if p['id'] in sons]
    assert l, 'aucun son : pose à côté de l’œuvre les enregistrements d’origine, ou le « ….zip » rendu par « proposer »'
    if voulue:
        l = [p for p in l if voulue in (p['id'], p['nom'])] or [p for p in l if voulue in origine(p)]
        assert l, f'aucune voix « {voulue} » avec son son dans cette œuvre : ' + lister(f['pistes'])
    else:
        faites, ici = {origine(p)[0] for p in f['pistes'] if VERIFIEE in p['nom']}, {p['id'] for p in l}
        l = [p for p in l if origine(p)[0] not in faites and (origine(p)[0] == p['id'] or origine(p)[0] not in ici)]
        assert l, 'toutes les voix sont déjà vérifiées : écris --voix pour en refaire une'
    assert len({origine(p)[0] for p in l}) == len(l), 'plusieurs versions de la même voix : choisis avec --voix parmi ' + lister(l)
    return l


def en_ordre(r, doute, duree):
    """L'application veut des instants qui avancent toujours, tous dans l'enregistrement : (repères, doutes des seuls passages gardés)."""
    l, d, doute = [], [], iter(doute)
    for m in r:
        q = None if m[2] == 2 else next(doute)
        if m[0] < duree and (not l or m[0] > l[-1][0]):
            l.append(m)
            d += [] if q is None else [q]
    return l, d


CONFIRMES = .6       # la part des débuts que les paroles confirment : en dessous, l'essai sur des morceaux de vraies voix trouve des calages décalés


def proposer(o):
    import paroles
    import reperes
    f, sons = ouvrir(o.oeuvre, o.voix)
    voix = a_proposer(f, sons, o.voix)
    admise({**f, 'pistes': []})              # avant le long calcul
    assert not (o.jusqua and any(p.get('calage') for p in voix)), '--jusqua ne sert pas avec un « calage » : ôte des sous-titres les vers que l’enregistrement ne dit pas'
    ajout, exacts, bilans, n = [], {}, [], min(o.jusqua or len(f['vers']), len(f['vers']))
    noter = lambda s: print('   ', s)
    for p in voix:
        with pour(p['nom']):
            exact, duree, debit = a_ecouter(sons[p['id']], o.debit)
            if debit < o.debit:
                print(f"{p['nom']} : {heure(duree)}, encodée à {debit} kb/s au lieu de {o.debit} pour tenir dans les {OEUVRE / 1e6:.0f} Mo d’une œuvre")
            x, r, doute = decoder(exact), [], []
            lu, seul = p.get('calage'), False
            if not lu and not p['reperes'] and not o.jusqua and len(f['vers']) >= paroles.ASSEZ and paroles.Texte(f['vers']).lisible:
                # Sans sous-titres ni repère au doigt, les vers se partagent d'abord l'enregistrement à parts égales : les paroles font le reste.
                lu, seul = {'debuts': [[duree * i // n + i, i] for i in range(n)], 'fin': duree}, True
            if lu and not o.a_caler:
                try:
                    r, doute, info = paroles.caler(x, f['vers'], lu['debuts'], lu['fin'], o.fois, noter)
                except reperes.Etranger:
                    if not seul:
                        raise
                    raise SystemExit('ce texte ne se retrouve pas dans la voix : est-ce le bon enregistrement ? Trop court, ou avec un long silence au début ou à la fin, il ne se cale pas')
            elif not o.a_caler:
                try:
                    r, doute, info = reperes.proposer(x, n, p['reperes'], o.fois, noter)
                except SystemExit as e:
                    if not p['reperes']:
                        raise
                    print(f"{p['nom']} : {e} Ils sont laissés de côté (un MP3 à débit variable décale ce que l’on cale après un saut).")
                    r, doute, info = reperes.proposer(x, n, (), o.fois, noter)
                    p = {**p, 'reperes': []}   # rien n'a servi de ce qui était posé
            r, doute = en_ordre([m for m in r if m[2] != 2 or f['vers'][m[1]][1]], doute, duree)      # un vers d'une pièce n'a pas de seconde moitié à éclairer
        cle, nom = origine(p)
        cle, nom = cle[:70] + EXACT, nom[:200] + (A_CALER if o.a_caler else A_VERIFIER)
        exacts[cle] = exact
        ajout.append({'id': cle, 'nom': nom, 'duree': duree, 'type': 'audio/webm', 'octets': len(exact), 'sha256': empreinte(exact), 'reperes': r, 'onde': onde(x, 128)})
        if o.a_caler:
            print(f"{p['nom']} : {duree / 1000:.0f} s, à caler au doigt")
            continue
        a_revoir = sorted(((q, m) for q, m in zip(doute, [y for y in r if y[2] != 2]) if q > .45), reverse=True)
        dits = len({m[1] for m in r if m[1] >= 0})
        print(f"{p['nom']} : {len(doute)} passages pour {dits} vers, chaque vers {info['fois']} fois{' en général' if len(doute) != info['fois'] * dits else ''}, moitiés de {info['demi'][0]:.1f} s et {info['demi'][1]:.1f} s"
              + (f", retard du doigt retiré {info['biais'] * 1000:.0f} ms" if info['biais'] and not lu else ''))
        if lu:
            suivi(lu['debuts'], info, seul)
        if lu and not seul:
            dits = {i for _, i in p['calage']['debuts']}
            tus = [str(i + 1) for i in range(len(f['vers'])) if i not in dits]
            if tus:
                print('    dans le texte, mais dans aucun sous-titre : vers', ', '.join(tus[:12]) + (f' et {len(tus) - 12} autres' if len(tus) > 12 else ''))
            if duree - p['calage']['fin'] > 1500 * sum(info['demi'][:2]):
                print(f"    l’enregistrement dure encore {heure(duree - p['calage']['fin'])} après le dernier sous-titre : manque-t-il des vers ?")
        print('    à écouter d’abord :', ', '.join(f"{'refrain' if m[1] < 0 else 'vers ' + str(m[1] + 1)} à {heure(m[0])}" for q, m in a_revoir[:12]) + (f' et {len(a_revoir) - 12} autres' if len(a_revoir) > 12 else '') or 'rien de particulier')
        zones = info.get('faibles', [])
        for a, v, b, w in zones[:8]:
            print(f"    à écouter en entier, de {heure(a)} à {heure(b)} (vers {v + 1} à {w + 1}) : les paroles n’y confirment pas la moitié des débuts")
        if len(zones) > 8:
            print(f"    et {len(zones) - 8} autres zones à écouter en entier, entre {heure(zones[8][0])} et {heure(zones[-1][2])} :", ', '.join(f'{heure(a)}-{heure(b)}' for a, _, b, _ in zones[8:]))
        poses = sum(m[2] == 1 for m in p['reperes'])
        incertain = ''
        if lu and info.get('confirmes') is None:
            incertain = 'les paroles n’ont pas pu être contrôlées. ' + ('Est-ce le bon texte pour cet enregistrement ?' if seul else
                'Si les sous-titres étaient en avance ou en retard, tout peut être décalé d’un vers : écoute d’abord les vers 2 et 3, puis le dernier')
        elif lu and info['reconnues'] < .4:
            incertain = 'les paroles ne se reconnaissent pas. Est-ce le bon texte pour cet enregistrement' + (' ?' if seul else ', et le bon calage ?')
        elif lu and info['confirmes'] < CONFIRMES:
            incertain = 'trop peu de débuts sont confirmés par les paroles. Écoute-les tous'
        elif not lu and max(doute) > (.55 if poses < 3 else .7):    # ce que ce seuil laisse passer et arrête à tort : python3 essai.py
            incertain = 'tout peut être décalé. ' + ('Marque aussi au doigt les reprises et le refrain, jusqu’au vers qui les suit' if poses > 2 else
                'Relance avec --a-caler, cale au doigt les trois premiers vers dans l’application, avec leurs reprises et le refrain qui les suit') + ', puis repars de l’œuvre renvoyée.'
        if incertain:
            print('    RÉSULTAT INCERTAIN :', incertain)
        bilans.append({'nom': p['nom'], 'duree': duree, 'octets': len(exact), 'passages': len(doute), 'vers': len({m[1] for m in r if m[1] >= 0}), 'incertain': incertain,
                       **{k: None if info.get(k) is None else round(float(info[k]), 3) for k in ('reconnues', 'confirmes', 'souffles')},
                       'ecouter': [m[0] for _, m in a_revoir], 'faibles': [[a, b] for a, _, b, _ in info.get('faibles', [])]})
    sortie = Path(o.sortie or Path(o.oeuvre).with_name(f['id'] + (f'-{origine(voix[0])[0]}' if o.voix else '') + ('-a-caler.zip' if o.a_caler else '-a-verifier.zip')))
    f = {**f, 'pistes': ajout}
    admise(f)
    with zipfile.ZipFile(sortie, 'w') as z:    # sans compression, comme les envois de l'application
        z.writestr('oeuvre.json', court(f))
        for cle, son in exacts.items():
            z.writestr(cle + '.audio', son)
    print(f'À ouvrir dans l’application (Livres › Œuvres › Ajouter › Choisir mes fichiers), {sortie.stat().st_size / 1e6:.1f} Mo :', sortie)
    return bilans


def suivi(debuts, info, seul=False):
    """Ce que le son dit d'un calage déjà fait : ses paroles reconnues ou non, à quoi ses temps sont arrondis, leur décalage commun, et les débuts qui en étaient loin.
    seul : il n'y avait pas de calage, seulement un texte."""
    vu = info.get('reconnues')
    if vu is None:
        print('    paroles : non contrôlées (il faut un texte arabe avec ses voyelles, et au moins huit vers)')
    else:
        print(f"    paroles : le bon vers l’emporte sur ses voisins dans {100 * vu:.0f} % des passages, et elles confirment {100 * info['confirmes']:.0f} % des débuts à 0,3 s près" + (
            '' if vu >= .85 else ' (l’écho, un groupe ou la musique couvrent les mots : écoute aussi les vers redits)' if vu >= .4 else ''))
        print(f"    silences : {100 * info['souffles']:.0f} % des débuts suivent un silence de la voix" + (
            '' if info['souffles'] > .5 else '. Elle enchaîne ses vers : seules les paroles ont dit où chacun commence. Un début pris trop tôt le serait partout : écoute d’abord trois vers du milieu'))
    if info['redits'] and info['fois'] == 1:
        r = sorted({v: info['redits'].count(v) + 1 for v in info['redits']}.items())
        print('    vers redits :', ', '.join(f"{v + 1}{f' ({n} fois)' if n > 2 else ''}" for v, n in r[:30]) + (f' et {len(r) - 30} autres' if len(r) > 30 else ''))
    if seul:
        return print('    calée sans sous-titres, sur les seules paroles')
    g = soustitres.grain([a for a, _ in debuts])
    e = info['ecarts'] - info['biais']
    e = e[1:] if debuts[0][0] < 1500 and len(e) > 1 else e       # le premier part souvent du début du fichier
    if info.get('repris') and np.nanmedian(np.abs(info['ecarts'])) > .2 * sum(info['demi'][:2]):      # reparti de zéro, il retrouve parfois les temps reçus : ils n'étaient pas en cause
        print('    ton calage était faux presque partout : l’outil est reparti de zéro, sur les seules paroles. Écoute chaque début')
    k = len(debuts) - len(e)
    s = lambda x: f'{x:.2f}'.replace('.', ',') + ' s'
    print(f"    ton calage : {'arrondi à la seconde, ' if g == 1 else 'arrondi à la demi-seconde, ' if g == .5 else ''}{s(abs(info['biais']))} {'avant' if info['biais'] >= 0 else 'après'} la voix en moyenne ; "
          f"ce décalage retiré, neuf débuts sur dix étaient à moins de {s(np.nanpercentile(np.abs(e), 90))}")
    loin = sorted(((abs(x), x, i + k) for i, x in enumerate(e) if abs(x) > max(1., 2 * g)), reverse=True)
    if loin:
        print(f"    ce décalage retiré, encore déplacés de plus {'d’une seconde' if g < 1 else 'de deux secondes'} :", ', '.join(f"vers {debuts[i][1] + 1} ({'+' if x > 0 else '−'}{s(abs(x))})" for _, x, i in loin[:12]) + (f' et {len(loin) - 12} autres' if len(loin) > 12 else ''))
    absents = [str(debuts[i][1] + 1) for i, x in enumerate(info['ecarts']) if np.isnan(x)]
    if absents:
        print('    dans ton calage, mais pas entendus :', 'vers ' + ', '.join(absents[:12]) + (f' et {len(absents) - 12} autres' if len(absents) > 12 else ''))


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
    faites = [p for p in f['pistes'] if VERIFIEE in p['nom']] or f['pistes']
    paires = [(p, q) for p in faites for q in g['pistes'] if p['sha256'] == q['sha256'] and p['reperes'] and q['reperes']]
    assert paires, 'rien à comparer : ces deux fichiers n’ont aucun enregistrement commun qui porte des repères'
    for p, q in paires:
        e = ecarts(p['reperes'], q['reperes'])
        x = np.array([abs(v) if v is not None else 1e9 for v in e.values()])
        print(f"{q['nom']} contre {p['nom']} : {len(x)} débuts, {np.mean(x <= 150) * 100:.0f} % justes à 0,15 s, "
              f"écart médian {np.median(x):.0f} ms, neuf sur dix sous {np.percentile(x, 90):.0f} ms, absents {int((x > 1e8).sum())}")
        pires = sorted(((v, k) for k, v in e.items() if v is not None and abs(v) > 150), key=lambda t: -abs(t[0]))[:10]
        if pires:
            print('    les plus loin :', ', '.join(f'vers {k[0] + 1}{" (reprise)" if k[1] else ""} {v:+} ms' for v, k in pires))


# ---- Couper ----

deja = lambda son: son[:4] == b'\x1aE\xdf\xa3' and b'TURATH' in son[:300]      # déjà encodé ici


def niveau(son):
    """Le gain qui amène la voix au niveau commun, sans rien changer d'autre : ni compression, ni filtre."""
    r = ffmpeg(son, '-af', 'loudnorm=print_format=json', '-f', 'null', '-', mots='info')
    m = json.loads(re.search(rb'\{[^{}]*"input_i"[^{}]*\}', r.stderr).group())
    fort, crete = float(m['input_i']), float(m['input_tp'])
    return 0. if fort < -60 else round(min(-18 - fort, -1.5 - crete), 2)


def coupes(x, reperes):
    """Les morceaux : [instant de coupe, vers, énoncé ou non]. La coupe tombe au plus calme du quart de seconde qui précède le repère :
    toucher un vers le fait entendre depuis sa toute première syllabe."""
    n = len(x) // 320
    e = np.sqrt((x[:n * 320].reshape(n, 320) ** 2).mean(1) + 1e-12)
    e = np.convolve(np.pad(e, 1, 'edge'), [.25, .5, .25], 'valid')
    calme = .1 * np.sqrt((x[np.abs(x) > .1 * np.abs(x).max()] ** 2).mean())      # une vraie respiration : vingt décibels sous le chant
    l, avant = [], 0
    for ms, v, marque in reperes:
        if marque == 2:
            avant = ms
            continue
        a, b = max(int(np.ceil(max(avant + 40, ms - 260) / 20)), 0), max(ms // 20 - 2, 0)
        k = a + int(np.argmin(e[a:b + 1] * (1 + .15 * (b - np.arange(a, b + 1)) / 13))) if a < b < n else max(min(ms // 20, n - 1), 0)
        if a < b < n and e[k] > calme:         # aucune respiration : on coupe juste avant le repère que l'oreille a jugé
            k = b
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


def une_fois(son, debit=40, gain=None, borne=False):
    """(OpusHead, paquets). Un son déjà encodé ici est repris tel quel : il ne l'est jamais deux fois. borne : le débit ne se dépasse pas, même là où le son le demande."""
    if deja(son):
        return webm.relire(son)
    return webm.paquets_ogg(ffmpeg(son, '-ar', '48000', '-af', f'volume={niveau(son) if gain is None else gain}dB', '-c:a', 'libopus', '-b:a', f'{debit}k',
                                   '-vbr', 'constrained' if borne else 'on', '-frame_duration', '20', '-application', 'audio', '-f', 'ogg', 'pipe:1').stdout)


def a_ecouter(son, debit=40):
    """La voix que l'oreille vérifiera, puis que l'on publiera : (fichier où le saut est exact, durée en ms, débit). Une très longue récitation est encodée
    à un débit moindre, pour tenir dans une œuvre."""
    def fichier(opus, paquets):
        tete, corps, index = webm.assembler(opus, paquets, list(range(0, len(paquets) * 20, 5000)))
        return tete + b''.join(corps) + index, len(paquets) * 20
    gain = None if deja(son) else niveau(son)
    f, duree = fichier(*une_fois(son, debit, gain))
    if len(f) > OEUVRE:
        debit = min(debit, int(OEUVRE * 8 / duree * .97 - 3))      # le fichier ajoute à peu près 3 kb/s au son
        assert debit >= MOINDRE and gain is not None, \
            f'{heure(duree)} : trop long pour une seule œuvre ({OEUVRE / 1e6:.0f} Mo au plus). Partage l’enregistrement et son texte en deux parties, chacune avec sa fiche'
        f, duree = fichier(*une_fois(son, debit, gain, True))
        assert len(f) <= OEUVRE, f'{len(f) / 1e6:.0f} Mo : trop lourd pour une œuvre ({OEUVRE / 1e6:.0f} Mo au plus). Relance avec un débit plus petit : --debit {debit - 6}'
    return f, duree, debit


def encoder(son, reperes, debit=40):
    """Rend (octets du fichier, tête, morceaux, durée, onde) et contrôle que rien n'a bougé."""
    opus, paquets = une_fois(son, debit)
    x = decoder(son)
    l = [m for m in coupes(x, reperes) if m[0] < len(paquets) * 20]
    tete, corps, index = webm.assembler(opus, paquets, [m[0] for m in l])
    fichier = tete + b''.join(corps) + index
    assert webm.relire(fichier) == (opus, paquets), 'le fichier écrit ne se relit pas à l’identique'
    y = decoder(fichier)
    for t in np.linspace(.1, .85, 5) * min(len(x), len(y)):      # le son publié tombe au même instant que l'original
        a, b = x[int(t):int(t) + 32000], y[int(t):int(t) + 32000]
        if np.abs(a).max() > .02 and len(a) == len(b) == 32000:
            c = np.fft.irfft(np.fft.rfft(b, 65536) * np.conj(np.fft.rfft(a, 65536)))
            d = int(np.argmax(np.abs(c)))
            d = d - 65536 if d > 32768 else d
            assert abs(d) <= 160, f'le son publié serait décalé de {d / 16:.0f} ms'
    m = [[d, len(c), empreinte(c)[:32], v, k] for (d, v, k), c in zip(l, corps)]
    return fichier, tete, m, len(paquets) * 20, onde(x)


# ---- Publier et retirer ----

def suites(depot):
    """Les dépôts qui prennent la suite du premier, rangés à côté de lui."""
    return sorted((d for d in depot.parent.glob(PREMIER + '-*') if re.fullmatch(PREMIER + SUITE, d.name)), key=lambda d: int(d.name.rsplit('-', 1)[1]))


def lier(de, vers):
    """Un fichier de voix ne change jamais sous un même nom : un lien évite de le recopier."""
    if vers.endswith('.weba'):
        try:
            return os.link(de, vers)
        except OSError:                        # ce disque n'a pas de liens
            pass
    shutil.copy2(de, vers)


@contextmanager
def atelier(chemin):
    """Une copie des dépôts, où tout se prépare et se contrôle : un refus ou une coupure ne touche à rien.
    Ce qui est bon est rendu ensuite, le catalogue en dernier. Rien ne change dans l'application : elle demande la liste au site."""
    vrai = Path(chemin).resolve()
    assert (vrai / '.git').exists(), f'{chemin} n’est pas un dépôt'
    assert vrai not in suites(vrai), f'le catalogue est dans le premier dépôt : donne {PREMIER}, pas {vrai.name}'
    with tempfile.TemporaryDirectory(dir=vrai.parent) as t:
        depots = {Path(t) / d.name: d for d in [*suites(vrai), vrai] if (d / '.git').exists()}
        for neuf, d in depots.items():
            shutil.copytree(d, neuf, ignore=shutil.ignore_patterns('.git'), copy_function=lier)
        yield Path(t) / vrai.name
        fichiers = lambda d: {x.relative_to(d) for x in d.rglob('*') if x.is_file() and '.git' not in x.relative_to(d).parts}
        touches = set()
        for neuf, d in depots.items():
            for n in sorted(fichiers(neuf), key=lambda n: n.name == 'catalogue.json'):
                (d / n).parent.mkdir(exist_ok=True)
                if not (d / n).exists() or not (d / n).samefile(neuf / n) and (d / n).read_bytes() != (neuf / n).read_bytes():
                    shutil.copyfile(neuf / n, d / n)
                    touches.add(d.name)
        for neuf, d in depots.items():
            for n in fichiers(d) - fichiers(neuf):
                (d / n).unlink()
                touches.add(d.name)
        # Une voix peut être dans un dépôt de suite : l'oublier la laisserait en ligne, ou annoncée sans son.
        print('À envoyer : ' + ', '.join(d.name for d in reversed(depots.values()) if d.name in touches) if touches else 'Rien n’a changé : il n’y a rien à envoyer.')


def publier(o):
    f, sons = ouvrir(o.oeuvre)
    p = lire_fiche(Path(o.fiche))
    # Une œuvre faite par « proposer fiche.json » porte l'identifiant de sa fiche ; celle qui est née dans l'application en a un tiré au sort.
    assert f['id'] == p.get('id') or re.fullmatch('[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}', f['id']), f"la fiche parle de « {p.get('id')} » et l’œuvre renvoyée de « {f['id']} » : ce ne sont pas les mêmes"
    if p.get('texte') or any(v.get('calage') for v in p.get('voix') or []):      # la fiche et son texte l'emportent : c'est là que l'on corrige
        (vers, titres), d_ou = texte_de(Path(o.fiche).parent, p), p.get('texte') or d_ou_vient(p)['calage']
        assert len(vers) == len(f['vers']), (f"le texte de la fiche ({d_ou}) a {len(vers)} vers et l’œuvre calée {len(f['vers'])} : les repères ne vont plus avec, repars de « proposer »"
                                             + ('' if p.get('texte') else '. Si tu viens de corriger un vers redit, corrige-le de la même façon à chaque fois qu’il est écrit'))
        case = lambda v, c: v[c] if len(v) > c else ''
        perdues = [nom for c, nom in ((2, 'la phonétique'), (3, 'la traduction française'), (4, 'la traduction wolof')) if any(case(v, c) for v in f['vers']) and not any(case(v, c) for v in vers)]
        assert not perdues, f"{d_ou} n’a pas {' ni '.join(perdues)} que porte l’œuvre vérifiée : le texte publié les perdrait. Remets-les dans ce fichier, ou reprends pour le texte celui d’où elles venaient"
        autres = [str(i) for i, (a, b) in enumerate(zip(vers, f['vers']), 1) if any(case(a, c) != case(b, c) for c in range(5))]
        if autres:
            print(f"  Texte repris de {d_ou} : {len(autres)} vers {'changés' if len(autres) > 1 else 'changé'} depuis l’œuvre vérifiée ({', '.join(autres[:12])}{'…' if len(autres) > 12 else ''})")
        f['vers'], f['parties'] = vers, titres or f['parties']
    f.update({k: p[k] for k in ('titre', 'arabe', 'source', 'relecteur', 'parties') if k in p})
    with atelier(o.depot) as depot:
        ajouter(depot, f, sons, p, o.debit)
        q = next(x for x in catalogue(depot)['qasaid'] if x['id'] == p['id'])
        durees = {v['id']: v['duree'] for v in q['voix']}
        for w in p['voix']:                    # rien ne sort de l'atelier si la fiche nomme un autre enregistrement que celui que l'oreille a vérifié
            son = Path(o.fiche).parent / (w.get('fichier') or '')
            if son.is_file():
                with pour(w['nom'], son.name):
                    d = len(decoder(son.read_bytes())) // 16
                    assert abs(d - durees[w['id']]) < 500, f"cet enregistrement dure {d / 1000:.1f} s, et celui qui a été vérifié {durees[w['id']] / 1000:.1f} s : ce n’est pas le même, repars de « proposer »"


def retirer(o):
    """Une qaṣîda, ou une seule de ses voix, quitte le site ; elle quitte ensuite les appareils à la première lecture du catalogue."""
    with atelier(o.depot) as depot:
        avant = catalogue(depot)
        q = next((q for q in avant['qasaid'] if q['id'] == o.id), None)
        assert q, f'« {o.id} » n’est pas dans ce dépôt : ' + (', '.join(q['id'] for q in avant['qasaid']) or 'il est vide')
        lignes, f = [], json.loads((depot / q['fiche']['fichier']).read_text(encoding='utf-8'))
        for v in f['voix']:
            if (not o.voix or o.voix in (v['id'], v['nom'])) and v['depot'] != PREMIER:
                assert (depot.parent / v['depot']).is_dir(), f"le son de « {v['nom']} » est dans {v['depot']}, qui n’est pas à côté de {depot.name} : il resterait en ligne"
        if o.voix:
            reste = [v for v in f['voix'] if o.voix not in (v['id'], v['nom'])]
            assert len(reste) < len(f['voix']), f'aucune voix « {o.voix} » : ' + ', '.join(f"{v['id']} ({v['nom']})" for v in f['voix'])
            assert reste, 'c’est sa seule voix : retire la qaṣîda entière, sans --voix'
            lignes = [inscrire(depot, {**f, 'voix': reste}, q.get('une'), {k: q[k] for k in PLACE if k in q})]
        clore(depot, avant, [y for x in avant['qasaid'] for y in (lignes if x is q else [x])])
    if o.voix:
        print('Ôte aussi cette voix de la fiche : la prochaine publication la remettrait en ligne.')
    print('Retiré ici. Une fois envoyé, le site et les appareils suivront. L’historique public garde l’ancien fichier tant qu’on ne l’a pas purgé (docs/QASAID.md).')


GENRES = {'suite': 'les parties d’une œuvre longue', 'poemes': 'les poèmes d’un même livre'}


def rangement(p):
    """Ce que la fiche dit de la place d'une qaṣîda : son autre nom, et le recueil où elle prend rang. Rend (ce qui va dans sa ligne du catalogue, le recueil ou None)."""
    def texte(o, champ, n, ou, requis=False):
        s = o.get(champ)
        assert s is None or isinstance(s, str), f'« {champ} » {ou} : un texte'
        s = ' '.join((s or '').split())
        assert s or not requis, f'« {champ} » manque {ou}'
        assert len(s) <= n, f'« {champ} » {ou} fait {len(s)} signes : l’application en accepte {n}'
        return s
    ligne, r = {}, p.get('recueil')
    if texte(p, 'aussi', 120, 'dans la fiche'):
        ligne['aussi'] = texte(p, 'aussi', 120, 'dans la fiche')
    if r is None:
        assert 'rang' not in p, '« rang » sans « recueil » : dis dans quel recueil cette qaṣîda prend rang, ou ôte « rang »'
        return ligne, None
    ou, connus = 'dans « recueil »', ('id', 'titre', 'arabe', 'aussi', 'genre', 'total')
    assert isinstance(r, dict), '« recueil » : {"id": "…", "titre": "…"}, avec au besoin "arabe", "aussi", "genre" et "total"'
    assert not set(r) - set(connus), f"{ou}, « {min(set(r) - set(connus))} » n’est pas connu : " + ', '.join(connus)
    assert isinstance(r.get('id'), str) and re.fullmatch('[a-z0-9][a-z0-9-]{1,59}', r['id']) and r['id'] not in RESERVES, \
        f"l’identifiant du recueil « {r.get('id')} » ne convient pas : de 2 à 60 lettres minuscules sans accent, chiffres et tirets (ni {', '.join(f'« {x} »' for x in RESERVES)})"
    assert type(p.get('rang')) is int and 1 <= p['rang'] <= 9999, '« rang » : la place de cette qaṣîda dans son recueil, de 1 à 9999'
    assert r.get('genre', 'suite') in GENRES, f"« genre » {ou} : " + ', ou '.join(f'« {k} » ({v})' for k, v in GENRES.items())
    assert 'total' not in r or type(r['total']) is int and p['rang'] <= r['total'] <= 9999, f"« total » {ou} : le nombre de parties de l’œuvre entière, au moins {p['rang']} puisque celle-ci porte le rang {p['rang']}"
    recueil = {'id': r['id'], 'titre': texte(r, 'titre', 120, ou, True), **{k: texte(r, k, n, ou) for k, n in (('arabe', 200), ('aussi', 120)) if texte(r, k, n, ou)},
               **({'genre': r['genre']} if r.get('genre', 'suite') != 'suite' else {}), **({'total': r['total']} if 'total' in r else {})}
    return {**ligne, 'recueil': r['id'], 'rang': p['rang']}, recueil


def limites(f, p):
    """Les longueurs que l'application accepte (coeur.js), dites champ par champ avant d'encoder quoi que ce soit."""
    def dire(o, champ, n, ou, requis=True):
        s = o.get(champ) if isinstance(o, dict) else None
        if isinstance(s, str):
            s = o[champ] = ' '.join(s.split())
        assert not requis or s, f'« {champ} » manque {ou}'
        assert not s or isinstance(s, str) and len(s) <= n, f'« {champ} » {ou} fait {len(str(s))} signes : l’application en accepte {n}'
    dire(p, 'maitre', 80, 'dans la fiche'), dire(p, 'voie', 60, 'dans la fiche', False)
    connus = {m[k]: m['id'] for m in json.loads((ICI.parent / 'patrimoine/maitres.json').read_text(encoding='utf-8'))['maitres'] for k in ('id', 'nom')}
    p['maitre'] = connus.get(p['maitre'], p['maitre'])
    assert p['maitre'] in connus or not re.fullmatch('[a-z0-9-]+', p['maitre']), f"« maitre » : l’application ne connaît pas « {p['maitre']} ». Elle connaît : " + ', '.join(sorted({*connus.values()}))
    dire(f, 'titre', 120, 'dans l’œuvre'), dire(f, 'arabe', 200, 'dans l’œuvre', False), dire(f, 'relecteur', 200, 'dans l’œuvre', False)
    for champ in ('texte', 'traduction', 'droits'):
        dire(f.get('source'), champ, 1000, 'dans la source', champ == 'texte')
    assert not any(any(v[3:]) for v in f['vers']) or f['source'].get('traduction'), 'ce texte porte une traduction : dis d’où elle vient dans « source.traduction »'
    for w in p['voix']:
        ou = f"pour la voix « {w.get('nom') or w['id']} »"
        dire(w, 'nom', 80, ou), dire(w, 'origine', 80, ou, False), dire(w, 'source', 600, ou), dire(w, 'accord', 600, ou)
        assert w.get('style') in ('kurel', 'rajass'), f'« style » {ou} : kurel (un groupe) ou rajass (une seule personne)'
        assert re.fullmatch(f'{PREMIER}({SUITE})?', w.get('depot', PREMIER)), f'« depot » {ou} : {PREMIER}, ou {PREMIER}-2 à -99'


def choisir(f, w):
    """La voix de l'œuvre dont parle la fiche. L'application en garde parfois plusieurs versions : celle que l'outil a rendue passe avant l'enregistrement
    d'origine, et celle que l'oreille a vérifiée avant les autres. Dans le doute, on demande : publier la mauvaise serait une fausse attribution."""
    de = w.get('de') or w['id']
    l = [t for t in f['pistes'] if de in (t['id'], t['nom'], *origine(t))]
    assert l, f'aucune voix « {de} » dans l’œuvre renvoyée : ' + lister(f['pistes'])
    l = [t for t in l if t['id'] != origine(t)[0]] or l
    l = [t for t in l if t['id'] == de] or l
    if len({origine(t)[0] for t in l}) == 1:   # deux versions d'un même enregistrement, et non deux enregistrements du même nom
        l = [t for t in l if VERIFIEE in t['nom']] or l
    assert len(l) == 1, f'plusieurs voix répondent à « {de} » : {lister(l)}. Écris l’identifiant de la bonne dans "de".'
    return l[0]


def meme_texte(a, b):
    """Un texte et sa correction, vers pour vers : une voix calée sur l'un va avec l'autre. Deux poèmes d'autant de vers n'en sont pas un."""
    return len(a) == len(b) and 2 * sum(SequenceMatcher(None, *(nu(' '.join(v[:2])) for v in x)).ratio() > .75 for x in zip(a, b)) >= len(a)


def ajouter(depot, f, sons, p, debit=40, exemple=False, du=None):
    """Range une qaṣîda dans le dépôt : ses voix, sa fiche, le catalogue et la page d'accueil."""
    identifiants(p)
    limites(f, p)
    place, recueil = rangement(p)
    for d in ('voix', 'qasaid'):
        (depot / d).mkdir(parents=True, exist_ok=True)
    voix, avant = [], catalogue(depot)
    if recueil:                                # avec celles qui y sont déjà : l'application refuserait la liste entière, sans dire laquelle gêne
        for x in avant['qasaid']:
            if x.get('recueil') == recueil['id'] and x['id'] != p['id']:
                assert x['rang'] != p['rang'], f"la place {p['rang']} de ce recueil est déjà prise par « {x['titre']} » : change le rang de l’une des deux"
                assert x['maitre'] == p['maitre'], f"un recueil est d’un seul maître : « {x['titre']} » ({x['id']}) y est de « {x['maitre']} », et cette fiche dit « {p['maitre']} »"
                assert bool(x.get('exemple')) == exemple, f"« {recueil['id']} » : un recueil ne mêle pas des exemples et de vraies qaṣâ’id"
                assert x['rang'] <= recueil.get('total', 9999), f"« total » dans « recueil » : {recueil['total']}, alors que « {x['titre']} » ({x['id']}) y porte déjà le rang {x['rang']}"
    deja = next((json.loads((depot / x['fiche']['fichier']).read_text(encoding='utf-8')) for x in avant['qasaid'] if x['id'] == p['id']), {'vers': [], 'voix': []})
    for w in p['voix']:
        v = next((v for v in deja['voix'] if v['id'] == w['id']), None)
        if v and not any((w.get('de') or w['id']) in (t['id'], t['nom'], *origine(t)) for t in f['pistes']):
            with pour(w['nom']):
                assert meme_texte(deja['vers'], f['vers']), 'cette voix est en ligne avec un autre texte : cale-la de nouveau avec celui-ci, ou retire-la d’abord'
            v = {k: x for k, x in v.items() if k != 'origine'}
            voix.append({**v, **{k: w[k] for k in ('nom', 'style', 'origine', 'source', 'accord') if w.get(k)}})
            print(f"  {w['nom']} : absente de l’œuvre renvoyée, gardée comme elle est déjà publiée")
            continue
        with pour(w['nom']):
            t, ou = choisir(f, w), w.get('depot', PREMIER)
            assert exemple or t['id'] != origine(t)[0], f"« {t['nom']} » est l’enregistrement d’origine : passe-le par « proposer », et vérifie à l’oreille la voix qu’il rend"
            assert exemple or VERIFIEE in t['nom'], f"« {t['nom']} » n’a pas été vérifiée à l’oreille jusqu’au bout : fais-le dans l’application, puis renvoie l’œuvre"
            assert t['id'] in sons, f"le son de « {t['nom']} » n’est pas là : pose à côté de l’œuvre vérifiée le fichier « ….zip » rendu par « proposer »"
            dits = {v for _, v, k in t['reperes'] if v >= 0 and k != 2}      # comme « coupes » : la première fois qu'un vers est dit est son énoncé, quelle que soit la marque
            assert dits, 'aucun repère'
            tus = [str(i + 1) for i in range(len(f['vers'])) if i not in dits]
            assert not tus or w.get('partielle'), f'{len(tus)} vers sans repère ({", ".join(tus[:12])}) : cale-les, ou dis que cette voix ne les dit pas (« partielle » dans sa fiche)'
            fichier, tete, m, duree, o = encoder(sons[t['id']], t['reperes'], debit)
            assert len(fichier) < FICHIER, f'{len(fichier) / 1e6:.0f} Mo : trop lourd pour un seul fichier'
            sha = empreinte(fichier)
            nom = f"voix/{p['id']}-{w['id']}-{sha[:8]}.weba"
            la = depot if ou == PREMIER else depot.parent / ou
            assert la.is_dir(), f'le dépôt {ou} n’est pas à côté de {depot.name}'
            (la / 'voix').mkdir(exist_ok=True)
            (la / nom).unlink(missing_ok=True)
            (la / nom).write_bytes(fichier)
        voix.append({'id': w['id'], 'nom': w['nom'], 'style': w['style'], **({'origine': w['origine']} if w.get('origine') else {}), 'duree': duree, 'octets': len(fichier),
                     'source': w['source'], 'accord': w['accord'], 'depot': ou, 'fichier': nom, 'sha256': sha,
                     'tete': base64.b64encode(tete).decode(), 'reperes': [r for r in t['reperes'] if r[0] < duree], 'morceaux': m, 'onde': o})
        print(f"  {w['nom']} : {duree / 1000:.0f} s, {len(fichier) / 1e6:.2f} Mo, {len(dits)} vers sur {len(f['vers'])}, {len(m)} morceaux")
    assert len({v['sha256'] for v in voix}) == len(voix), 'le même enregistrement est donné pour deux voix'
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
    ligne = inscrire(depot, q, p.get('une'), place)
    # Une seule à la une parmi les vraies, une seule parmi les exemples : refaire le jeu d'essai ne retire pas sa marque à une vraie qaṣîda.
    l = [ligne if x['id'] == p['id'] else {k: v for k, v in x.items() if k != 'une' or not p.get('une') or bool(x.get('exemple')) != exemple} for x in avant['qasaid']]
    if recueil:                                # la dernière publication dit le recueil : son titre, son genre et son total suivent la fiche
        connu = next((r for r in avant.get('recueils', []) if r['id'] == recueil['id']), None)
        if connu and connu != recueil:
            print(f"  Recueil « {recueil['id']} » : sa description suit cette fiche. Avant : {court(connu)} ; maintenant : {court(recueil)}")
        avant['recueils'] = [r for r in avant.get('recueils', []) if r['id'] != recueil['id']] + [recueil]
    clore(depot, avant, l if ligne in l else [*l, ligne], du)


def catalogue(depot):
    c = depot / 'catalogue.json'
    return json.loads(c.read_text(encoding='utf-8')) if c.exists() else {'du': '', 'qasaid': []}


PLACE = ('aussi', 'recueil', 'rang')     # ce que seule la ligne du catalogue porte : la fiche d'une qaṣîda ne dit rien de son recueil


def inscrire(depot, q, une=False, place=None):
    """Écrit une fiche sous un nom qui porte son empreinte, et rend sa ligne du catalogue ; « place » y range son autre nom et son recueil."""
    b = court(q).encode()
    nom = f"qasaid/{q['id']}-{empreinte(b)[:8]}.json"
    (depot / nom).write_bytes(b)
    place = place or {}
    return {**{k: q[k] for k in ('id', 'maitre', 'voie', 'titre', 'arabe') if k in q}, **({'aussi': place['aussi']} if place.get('aussi') else {}), 'vers': len(q['vers']),
            **({'une': True} if une else {}), **({'exemple': True} if q.get('exemple') else {}), **{k: place[k] for k in ('recueil', 'rang') if k in place}, 'fiche': {'fichier': nom, 'octets': len(b), 'sha256': empreinte(b)},
            'voix': [{k: v[k] for k in ('id', 'nom', 'style', 'origine', 'duree', 'octets') if k in v} for v in q['voix']]}


def clore(depot, avant, l, du=None):
    """Écrit le catalogue et la page d'accueil, retire de chaque dépôt ce que plus rien n'annonce, le pèse, et contrôle le tout."""
    if l != avant['qasaid']:
        jour = du or date.today().isoformat()
        # Deux publications le même jour restent dans l'ordre : l'application garde toujours la plus récente.
        d = avant['du'] if avant['du'] >= jour else ''
        n = int(d[11:] or 0) + 1
        # Après cent le même jour, on passe à la date du lendemain : seul l'ordre compte, et un retrait n'attend jamais.
        avant['du'] = jour if not d else f'{d[:10]}.{n:02}' if n < 100 else (date.fromisoformat(d[:10]) + timedelta(1)).isoformat()
    # Un recueil ne reste annoncé que tant qu'une qaṣîda y prend rang ; chacun sur sa ligne, dans l'ordre des identifiants.
    recueils = sorted((r for r in avant.get('recueils', []) if any(x.get('recueil') == r['id'] for x in l)), key=lambda r: r['id'])
    # Une application d'avant les recueils ne lit pas ces listes : elle garde celle qu'elle connaît, jusqu'à sa mise à jour. On le rappelle à chaque seuil, une fois.
    ancien = catalogue(depot)
    for quoi, depuis in (('range des qaṣâ’id en recueils, ou leur donne un autre nom', lambda c: bool(c.get('recueils')) or any('aussi' in x for x in c['qasaid'])),
                         (f'passe {ANCIENNE_LIMITE} qaṣâ’id', lambda c: len(c['qasaid']) > ANCIENNE_LIMITE)):
        if depuis({'recueils': recueils, 'qasaid': l}) and not depuis(ancien):
            print(f'  Cette liste {quoi} : seules les applications qui connaissent les recueils la liront ; les plus anciennes gardent la liste qu’elles ont.')
    liste = ('"recueils":[\n' + ',\n'.join(map(court, recueils)) + '\n],\n' if recueils else '') + '"qasaid":[\n' + ',\n'.join(map(court, l)) + '\n]'
    (depot / 'catalogue.json').write_text(f'{{"v":1,"du":"{avant["du"]}",{liste}}}\n', encoding='utf-8')
    (depot / 'index.html').write_text(accueil(depot, l), encoding='utf-8')
    (depot / '.nojekyll').write_text('')
    annonces = [(PREMIER, x['fiche']['fichier']) for x in l]
    annonces += [(v['depot'], v['fichier']) for x in l for v in json.loads((depot / x['fiche']['fichier']).read_text(encoding='utf-8'))['voix']]
    for d in [depot, *suites(depot)]:
        nom = PREMIER if d == depot else d.name
        for x in [*d.glob('voix/*'), *d.glob('qasaid/*')]:
            if (nom, f'{x.parent.name}/{x.name}') not in annonces:
                x.unlink()
        poids = sum(x.stat().st_size for x in d.rglob('*') if x.is_file() and '.git' not in x.relative_to(d).parts)
        plein = f'{nom} pèse {poids / 1e6:.0f} Mo, pour {DEPOTS / 1e6:.0f} au plus'
        assert poids < DEPOTS, f'{plein} : ouvre le dépôt suivant ({PREMIER}-2, puis -3…) à côté de lui, et indique-le par "depot" pour les nouvelles voix de la fiche'
        if poids > DEPOTS * .88:
            print(f'{plein} : prépare le dépôt suivant.')
    r = subprocess.run(['node', str(ICI / 'controler.cjs'), str(depot)], capture_output=True, text=True, encoding='utf-8')
    assert r.returncode == 0, motif(r.stderr)
    print(r.stdout.strip())


def accueil(depot, l):
    """La page publique du dépôt, sans script : chaque qaṣîda, ses voix, leur source et l'accord reçu. Le jeu d'essai vient après, sous son propre titre."""
    e = html.escape
    # Durées et poids se disent comme dans l'application : « 39 s », « 12 min », « 73 ko », « 4,1 Mo ».
    def duree(ms):
        mn = int(ms / 60000 + .5)
        return f'{int(ms / 1000 + .5)}\u00a0s' if ms < 60000 else f'{mn}\u00a0min' if mn < 60 else f'{mn // 60}\u00a0h' + (f'\u00a0{mn % 60:02}' if mn % 60 else '')
    poids = lambda o: f'{max(1, int(o / 1000 + .5))}\u00a0ko' if o < 1e5 else (f'{o / 1e6:.1f}'.replace('.', ',') if o < 9.95e6 else str(int(o / 1e6 + .5))) + '\u00a0Mo'

    def bloc(q):
        f = json.loads((depot / q['fiche']['fichier']).read_text(encoding='utf-8'))
        voix = ''.join(f"<li><b>{e(v['nom'])}</b> <i>{'Kurel · groupe' if v['style'] == 'kurel' else 'Rajass · solo'}</i><span>{duree(v['duree'])} · {poids(v['octets'])}</span>"
                       f"<p>{e(v['source'])}<br>{e(v['accord'])}</p></li>" for v in f['voix'])
        return (f"<section><h2>{e(f['titre'])}</h2>" + (f"<p class=\"ar\" lang=\"ar\" dir=\"rtl\">{e(f['arabe'])}</p>" if f.get('arabe') else '')
                + ("<p class=\"ex\">Exemple : texte d’essai et sons de synthèse, qui ne sont pas une récitation.</p>" if f.get('exemple') else '')
                + f"<p>{len(f['vers'])} vers. Texte : {e(f['source']['texte'])}</p><ul>{voix}</ul></section>")
    vraies, essais = [q for q in l if not q.get('exemple')], [q for q in l if q.get('exemple')]
    blocs = ''.join(map(bloc, vraies)) + ('<h3>Pour vérifier un appareil</h3>' if vraies and essais else '') + ''.join(map(bloc, essais))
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
h3{{font:700 14px/1.3 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#7a5a1c;margin:34px 4px 0}}
footer{{margin:30px 0;color:#5d5a4b;font-size:15px}}
</style></head><body><main>
<header><h1>Qaṣâ’id des Cheikhs</h1><p>Les voix que l’application TURÂTH fait entendre vers par vers, et garde sans Internet. Gratuit.</p></header>
{blocs or '<section><p>Aucune qaṣîda publiée pour l’instant.</p></section>'}
<footer><p>Chaque enregistrement est publié avec l’accord indiqué, pour l’écoute dans TURÂTH. Pour tout autre usage, demande-le aux personnes concernées.</p></footer>
</main></body></html>
'''


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = a.add_subparsers(required=True)
    p = s.add_parser('proposer')
    p.add_argument('oeuvre')
    p.add_argument('--voix')
    p.add_argument('--fois', type=int)
    p.add_argument('--jusqua', type=int)       # le dernier vers que dit l'enregistrement, s'il s'arrête avant la fin du texte
    p.add_argument('--a-caler', action='store_true')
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
    p = s.add_parser('retirer')
    p.add_argument('id')
    p.add_argument('depot')
    p.add_argument('--voix')
    p.set_defaults(agir=retirer)
    o = a.parse_args()
    try:
        o.agir(o)
    except (AssertionError, FileNotFoundError) as e:
        if not e.args:
            raise
        raise SystemExit(f'Refusé : {clair(e)}') from None
    except Arret as e:
        raise SystemExit(f'Arrêté : {e}') from None


if __name__ == '__main__':
    sys.path.insert(0, str(ICI))
    main()
