"""L'atelier en ligne : des enregistrements que l'administrateur envoie depuis l'application jusqu'aux voix publiées, sans ordinateur.

Une machine de GitHub le fait tourner dans le dépôt des voix, chaque fois que l'application l'appelle (.github/workflows/atelier.yml ; guide : docs/ATELIER.md) :
    python3 atelier.py lister [lot]                      les voix à caler, pour les partager entre plusieurs machines
    python3 atelier.py caler <lot> <rang>                en cale une
    python3 atelier.py clore <dépôt des voix> [lot]      répond à l'application, et publie ce que l'oreille a vérifié
    python3 atelier.py essai <dépôt des voix>            joue tout le parcours sur un lot d'essai, sans rien publier

Un lot est un brouillon de « Release » : une qaṣîda, son texte, ses voix. Seul qui a le droit d'écrire dans ce dépôt le voit.
- L'application écrit son corps : ce qu'elle demande (« caler », « publier », « retirer »), sous un numéro qui avance à chaque envoi, et l'empreinte des morceaux qu'elle a envoyés.
- L'atelier n'écrit que des pièces jointes, jamais ce corps : personne n'écrase le travail de l'autre. Une page ne peut pas lire une pièce jointe ; sa réponse est donc aussi un « blob »,
  dont l'empreinte est dans l'étiquette de la pièce « reponse-<numéro>.json ».
Tout le monde peut lire le journal d'un dépôt public : il ne dit que des numéros. Les titres, les noms et les refus ne vont que dans le lot."""
import base64
import contextlib
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from argparse import Namespace
from datetime import datetime, timezone
from pathlib import Path

ICI = Path(__file__).resolve().parent
DEPOT = 'bayeousmane1/turath-qasaid-audio'
API, ENVOIS = 'https://api.github.com', 'https://uploads.github.com'
SUITES = 'https://github.com/bayeousmane1/'      # les dépôts qui prennent la suite du premier, une fois plein ; leur clé est le secret SUITES du premier
GESTES = ('caler', 'publier', 'retirer')
ESSAIS, PERDU = 3, 3 * 3600     # une voix qui fait tomber la machine trois fois ne se retente plus ; un passage sans nouvelles depuis trois heures est perdu
MACHINES = 200                  # GitHub n'accepte pas plus de 256 tâches dans un même passage
PART = 8_000_000                # un son voyage par morceaux de ce poids : une coupure n'en perd qu'un
court = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
empreinte = lambda b: hashlib.sha256(b).hexdigest()
maintenant = lambda: datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


class Refus(Exception):
    """GitHub a répondu non."""
    def __init__(self, code, raison):
        super().__init__(f'GitHub a refusé ({code}) : {raison}')
        self.code = code


class GitHub:
    """Le dépôt des voix, par l'interface publique de GitHub. Le jeton est celui du passage en cours : il ne vaut que pour ce dépôt, et s'éteint avec lui."""

    def __init__(self, jeton=None, depot=DEPOT, api=API, envois=ENVOIS):
        self.jeton, self.api, self.envois = jeton or os.environ.get('GH_TOKEN', ''), f'{api}/repos/{depot}', f'{envois}/repos/{depot}'

    def demander(self, geste, adresse, corps=None, sorte='application/json', accepte='application/vnd.github+json', patience=8):
        """Recommence quand le réseau coupe, que GitHub souffre ou qu'il demande d'attendre. Rend les octets de la réponse."""
        if isinstance(corps, (dict, list)):
            corps = court(corps).encode()
        for tour in range(patience):
            q = urllib.request.Request(adresse if '://' in adresse else f'{self.api}/{adresse}', corps, {'Accept': accepte, 'User-Agent': 'turath-atelier', **({'Content-Type': sorte} if corps is not None else {})}, method=geste)
            q.add_unredirected_header('Authorization', f'Bearer {self.jeton}')      # une pièce jointe est servie ailleurs : le jeton ne suit pas
            attendre = min(2 ** tour * 2, 60)
            try:
                with urllib.request.urlopen(q, timeout=180) as r:
                    return r.read()
            except urllib.error.HTTPError as e:
                dit, plein = e.read().decode(errors='replace'), e.headers.get('x-ratelimit-remaining') == '0'
                if e.headers.get('retry-after', '').isdigit():
                    attendre = int(e.headers['retry-after']) + 1
                elif plein:
                    attendre = max(5, int(e.headers.get('x-ratelimit-reset', 0)) - int(time.time()) + 5)
                if not (e.code >= 500 or e.code == 429 or e.code == 403 and (plein or 'rate limit' in dit.lower())) or tour + 1 == patience or attendre > 3700:
                    try:
                        dit = json.loads(dit)['message']
                    except (ValueError, KeyError, TypeError):
                        pass
                    raise Refus(e.code, str(dit)[:200]) from None
            except (urllib.error.URLError, TimeoutError, ConnectionError, OSError):
                if tour + 1 == patience:
                    raise
            time.sleep(attendre)

    def json(self, *a, **k):
        return json.loads(self.demander(*a, **k) or 'null')

    # Les lots

    def lots(self, pages=5):
        """Les brouillons, du plus récent au plus ancien : ceux qu'attend un passage sont récents."""
        l = []
        for p in range(1, pages + 1):
            s = self.json('GET', f'releases?per_page=100&page={p}')
            l += [r for r in s if r['draft']]
            if len(s) < 100:
                break
        return l

    def lot(self, numero):
        try:
            r = self.json('GET', f'releases/{int(numero)}')
        except Refus as e:
            if e.code != 404:
                raise
            return None                        # effacé entre-temps
        return r if r['draft'] else None

    def ouvrir(self, id_, titre, corps):
        return self.json('POST', 'releases', {'tag_name': f'atelier-{id_}', 'name': titre, 'body': corps, 'draft': True})

    def ecrire(self, lot, corps):
        return self.json('PATCH', f"releases/{lot['id']}", {'body': corps, 'draft': True})

    def fermer(self, lot):
        self.demander('DELETE', f"releases/{lot['id']}")

    # Leurs pièces jointes

    def joindre(self, lot, nom, octets, etiquette='', sorte='application/octet-stream'):
        """La dernière remplace celle du même nom."""
        for f in list(lot['assets']):
            if f['name'] == nom:
                self.oter(lot, f)
        try:
            f = self.json('POST', f"{self.envois}/releases/{lot['id']}/assets?{urllib.parse.urlencode({'name': nom, **({'label': etiquette} if etiquette else {})})}", octets, sorte)
        except Refus as e:
            if e.code != 404:
                raise
            return None                        # on a renoncé à ce lot : plus personne n'attend cette pièce
        if (f.get('label') or '') != etiquette:
            f = self.json('PATCH', f"releases/assets/{f['id']}", {'name': nom, 'label': etiquette})
        lot['assets'].append(f)
        return f

    def oter(self, lot, f):
        try:
            self.demander('DELETE', f"releases/assets/{f['id']}")
        except Refus as e:
            if e.code != 404:                  # un autre passage l'a déjà ôtée
                raise
        lot['assets'] = [x for x in lot['assets'] if x['id'] != f['id']]

    def lire(self, f):
        return self.demander('GET', f"releases/assets/{f['id']}", accepte='application/octet-stream')

    # Les morceaux que l'application envoie et relit

    def deposer(self, octets):
        return self.json('POST', 'git/blobs', {'content': base64.b64encode(octets).decode(), 'encoding': 'base64'})['sha']

    def prendre(self, sha):
        return self.demander('GET', f'git/blobs/{sha}', accepte='application/vnd.github.raw+json')

    def servir(self):
        """Un envoi fait par une machine de GitHub ne met pas le site à jour : cela se demande."""
        self.demander('POST', 'pages/builds')

    def rappeler(self):
        """Un autre passage, tout de suite : comme quand l'application appelle."""
        self.demander('POST', 'dispatches', {'event_type': 'atelier'})


# ---- Ce qu'un lot demande, et ce que l'atelier a répondu ----

CORPS = re.compile(r'<!-- turath (\{.*\}) -->')
SHA = '[0-9a-f]{40}'
NOM = '[A-Za-z0-9][A-Za-z0-9_-]{0,79}'      # l'identifiant d'une voix, comme dans oeuvres/coeur.js


def ecrire_corps(d):
    return f'Lot envoyé par TURÂTH. Tout se passe dans l’application : il n’y a rien à faire ici.\n\n<!-- turath {court(d)} -->'


def demande(lot):
    """Ce que l'application demande, ou None : un brouillon peut avoir une autre origine, et un corps se retoucher à la main."""
    m = CORPS.search(lot.get('body') or '')
    try:
        d = json.loads(m[1]) if m else None
    except ValueError:
        return None
    morceau = lambda x: isinstance(x, dict) and type(x.get('octets')) is int and x['octets'] > 0 and re.fullmatch('[0-9a-f]{64}', str(x.get('sha256')))
    if not (isinstance(d, dict) and d.get('v') == 1 and type(d.get('n')) is int and d['n'] > 0 and d.get('geste') in GESTES and re.fullmatch('[a-z0-9][a-z0-9-]{1,59}', str(d.get('id')))):
        return None
    if not isinstance(d.get('voix', []), list) or not all(re.fullmatch(NOM, str(v)) for v in d.get('voix', [])):
        return None
    if d['geste'] != 'retirer' and not (morceau(d.get('contenu')) and re.fullmatch(SHA, str(d['contenu'].get('sha')))):
        return None
    sons = d.get('sons', {})
    if not isinstance(sons, dict) or not all(re.fullmatch(NOM, k) and morceau(s) and isinstance(s.get('parts'), list) and all(re.fullmatch(SHA, str(p)) for p in s['parts']) for k, s in sons.items()):
        return None
    return {'voix': [], 'sons': {}, **d}


def reponse(lot, n):
    """(l'état, le reste de l'étiquette) de la réponse à la demande n, ou (None, [])."""
    f = next((f for f in lot['assets'] if f['name'] == f'reponse-{n}.json'), None)
    mots = (f.get('label') or '').split() if f else []
    return (mots[0], mots[1:]) if mots else (None, [])


def repondre(lots, lot, n, etat, r):
    """La réponse, lisible par l'application : son contenu en « blob », son empreinte dans l'étiquette."""
    b = court({'v': 1, 'n': n, 'etat': etat, 'le': maintenant(), **r}).encode()
    lots.joindre(lot, f'reponse-{n}.json', b, f'{etat} {lots.deposer(b)} {len(b)}', 'application/json')
    for f in list(lot['assets']):              # ce qui a servi à une demande plus ancienne, ou à préparer celle-ci
        m = re.fullmatch(r'(?:reponse|voix)-(\d+)(?:-.*)?\.json', f['name'])
        if m and (int(m[1]) < n or f['name'].startswith('voix-') and int(m[1]) == n):
            lots.oter(lot, f)


def piece(lot, nom):
    return next((f for f in lot['assets'] if f['name'] == nom and f.get('state', 'uploaded') == 'uploaded'), None)


def attendue(lot, demande=demande):
    """La demande à laquelle il reste à répondre : (demande, essais déjà faits, secondes depuis le dernier), ou None."""
    d = demande(lot)
    if not d:
        return None
    etat, mots = reponse(lot, d['n'])
    if etat and etat != 'cours':
        return None
    essais, le = (int(mots[0]), mots[1]) if len(mots) == 2 and mots[0].isdigit() else (0, '')
    try:
        age = time.time() - datetime.strptime(le, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
    except ValueError:
        age = PERDU
    return d, essais, age


# ---- Lister ----

def restent(lot, d):
    """Les rangs des voix d'une demande que rien n'a encore calées."""
    return [i for i in range(len(d['voix'])) if not piece(lot, f"voix-{d['n']}-{i}.json")]


def marquer(lots, lot, n, essais, le='-'):
    """Un lot pris porte le nombre d'essais et l'heure : un autre passage n'y touche pas avant trois heures."""
    lots.joindre(lot, f'reponse-{n}.json', b'{}', f'cours {essais} {le}', 'application/json')


def lister(lots, seul=None):
    """Rend les voix à caler, [{lot, rang}], et si un lot attend une réponse."""
    voix, attend = [], False
    for lot in [lots.lot(seul)] if seul else lots.lots():
        a = lot and attendue(lot)
        if not a:
            continue
        d, essais, age = a
        reste = restent(lot, d) if d['geste'] == 'caler' else []
        if reste and essais and age < PERDU:
            continue                           # une autre machine y travaille
        if len(voix) + len(reste) > MACHINES:
            break
        attend = True
        if reste and essais < ESSAIS:          # au-delà, « clore » dira pourquoi
            marquer(lots, lot, d['n'], essais + 1, maintenant())
            voix += [{'lot': lot['id'], 'rang': i} for i in reste]
    return voix, attend


# ---- Caler ----

def contenu(lots, d):
    """L'œuvre, sa fiche et ses calages, tels que l'application les a envoyés."""
    b = lots.prendre(d['contenu']['sha'])
    assert len(b) == d['contenu']['octets'] and empreinte(b) == d['contenu']['sha256'], 'le texte est arrivé abîmé : envoie-le de nouveau'
    c = json.loads(b)
    f = c.get('oeuvre')
    assert isinstance(f, dict) and f.get('schema') == 'turath-oeuvre-1' and f.get('vers') and isinstance(f.get('pistes'), list) and isinstance(c.get('fiche'), dict), 'ce lot ne contient pas une œuvre de l’application'
    return c


def enregistrement(lots, lot, s):
    """Le son d'une voix, retrouvé dans le lot ou rassemblé de ses morceaux ; il y reste ensuite, et ne s'envoie jamais deux fois."""
    nom = f"son-{s['sha256'][:24]}"
    f = piece(lot, nom)
    if f:
        b = lots.lire(f)
    else:
        assert s['parts'], 'cet enregistrement n’est plus là : envoie-le de nouveau'
        try:
            b = b''.join(lots.prendre(p) for p in s['parts'])
        except Refus as e:
            raise AssertionError('un morceau de cet enregistrement n’est plus là : envoie-le de nouveau') if e.code == 404 else e
    assert len(b) == s['octets'] and empreinte(b) == s['sha256'], 'cet enregistrement est arrivé abîmé : envoie-le de nouveau'
    if not f:
        lots.joindre(lot, nom, b)
    return b


def caler(lots, numero, rang):
    import preparer
    lot, rang = lots.lot(numero), int(rang)
    d = lot and demande(lot)
    if not d or d['geste'] != 'caler' or rang not in restent(lot, d):
        return print('Ce lot a changé entre-temps : rien à faire.')
    voix = d['voix'][rang]
    e, dit = {'voix': voix, 'refus': ''}, io.StringIO()
    with tempfile.TemporaryDirectory() as t:
        try:
            c = contenu(lots, d)
            f, k = c['oeuvre'], (c.get('calages') or {}).get(voix)
            p = next((p for p in f['pistes'] if p['id'] == voix), None)
            assert p and voix in d['sons'], 'cette voix a été envoyée sans son enregistrement'
            son = enregistrement(lots, lot, d['sons'][voix])
            assert (len(son), empreinte(son)) == (p['octets'], p['sha256']), 'l’enregistrement reçu n’est pas celui de cette voix'
            (Path(t) / 'son').write_bytes(son)
            p = {**p, 'nom': preparer.origine(p)[1]}
            if k and k.get('debuts'):          # déjà calée, par ses sous-titres ou au doigt : un point de départ, le son tranche
                p.update(calage=k, reperes=[])
            (Path(t) / 'oeuvre.json').write_text(court({**f, 'pistes': [p]}), encoding='utf-8')
            with contextlib.redirect_stdout(dit):
                bilan = preparer.proposer(Namespace(oeuvre=Path(t) / 'oeuvre.json', voix=voix, fois=None, jusqua=None, a_caler=False, debit=40, sortie=Path(t) / 'rendu.zip'))[0]
            with zipfile.ZipFile(Path(t) / 'rendu.zip') as z:
                rendue = json.loads(z.read('oeuvre.json'))['pistes'][0]
                exact = z.read(rendue['id'] + '.audio')
            lots.joindre(lot, f"son-{rendue['sha256'][:24]}", exact)
            e.update(piste=rendue, bilan=bilan, parts=[lots.deposer(exact[i:i + PART]) for i in range(0, len(exact), PART)])
        except (AssertionError, SystemExit, OSError) as x:
            if isinstance(x, urllib.error.URLError):
                raise                          # le réseau a manqué, pas la voix : un autre passage la reprendra
            e['refus'] = preparer.clair(x)
        except (Refus, preparer.Arret):
            raise                              # la machine est tombée, pas la voix
        except Exception as x:                 # noqa: BLE001 : le journal est public, la cause va dans les notes du lot
            e['refus'] = 'l’atelier n’a pas pu caler cette voix'
            print(f'{type(x).__name__} : {str(x)[:200]}', file=dit)
    e['notes'] = [x.strip() for x in dit.getvalue().splitlines() if x.strip() and not x.startswith('À ouvrir') and not re.match(r' +(écoute \d|\d passages? par vers)', x)][:80]
    lots.joindre(lot, f"voix-{d['n']}-{rang}.json", court(e).encode(), sorte='application/json')
    print('Refusée : la raison est dans le lot.' if e['refus'] else 'Calée.')


# ---- Publier ----

def git(depot, *a, **plus):
    r = subprocess.run(['git', '-C', str(depot), *a], capture_output=True, text=True, encoding='utf-8', **plus)
    assert r.returncode == 0, 'git ' + a[0] + ' : ' + re.sub('//[^/@ ]*@', '//', r.stderr).strip()[-200:]      # une adresse peut porter la clé
    return r.stdout.strip()


def tete(depot):
    return git(depot, 'rev-parse', 'HEAD')


def depots(depot):
    """Le premier dépôt des voix, puis ceux de ses suites qui sont à côté de lui."""
    import preparer
    return [depot, *(d for d in preparer.suites(depot) if (d / '.git').exists())]


def suite(depot, nom):
    """Un dépôt de suite, posé à côté du premier la première fois qu'on en a besoin. None s'il n'existe pas, ou si la clé ne l'ouvre pas."""
    la, cle = depot.parent / nom, os.environ.get('SUITES', '')
    if not la.exists() and (cle or '://' not in SUITES):
        subprocess.run(['git', 'clone', '-q', '--depth', '1', SUITES.replace('://', f'://x-access-token:{cle}@') + nom, str(la)], capture_output=True, env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'})
    return la if (la / '.git').exists() else None


def place(depot, octets):
    """Où ranger une nouvelle voix : le premier dépôt, tant qu'il garde de quoi recevoir les textes ; puis la dernière suite ouverte, ou celle d'après."""
    import preparer
    pese = lambda d: sum(x.stat().st_size for x in d.rglob('*') if x.is_file() and '.git' not in x.relative_to(d).parts)
    if pese(depot) + octets < .8 * preparer.DEPOTS:
        return preparer.PREMIER
    fiches = (json.loads((depot / x['fiche']['fichier']).read_text(encoding='utf-8')) for x in preparer.catalogue(depot)['qasaid'])
    n = max([2, *(int(v['depot'].rsplit('-', 1)[1]) for f in fiches for v in f['voix'] if v['depot'] != preparer.PREMIER)])
    for i in (n, n + 1):
        la = suite(depot, f'{preparer.PREMIER}-{i}')
        if not la:
            break
        if pese(la) + octets < .97 * preparer.DEPOTS:
            return la.name
    raise AssertionError(f'il n’y a plus de place dans le dépôt des voix : crée sa suite, « {preparer.PREMIER}-{i} », publique et servie par Pages, donne-lui la clé de l’atelier, puis touche « Renvoyer »')


def signer(depot, message):
    """Un envoi porte le nom de qui a fait les précédents dans le premier dépôt. Seuls les dépôts changés en reçoivent un."""
    nom, courriel = git(depot, 'log', '-1', '--format=%an%n%ae').split('\n')
    qui = {f'GIT_{r}_{k}': x for r in ('AUTHOR', 'COMMITTER') for k, x in (('NAME', nom), ('EMAIL', courriel))}
    for x in depots(depot):
        git(x, 'add', '-A')
        if git(x, 'status', '--porcelain'):
            git(x, 'commit', '-q', '-m', message, env={**os.environ, **qui})


def deja(depot, id_):
    """Ce qui est en ligne à cette adresse : (sa ligne du catalogue, sa fiche), ou deux None. Les suites où sont ses voix sont posées à côté : une voix remplacée ou retirée en part."""
    import preparer
    x = next((x for x in preparer.catalogue(depot)['qasaid'] if x['id'] == id_), None)
    la = x and json.loads((depot / x['fiche']['fichier']).read_text(encoding='utf-8'))
    for nom in {v['depot'] for v in (la or {'voix': []})['voix']} - {preparer.PREMIER}:
        assert suite(depot, nom), f'la clé de l’atelier n’ouvre pas « {nom} », où est une voix de cette qaṣîda'
    return x, la


def fiche_de(c, d, depot):
    """La fiche que lit l'outil : ce que dit l'application, et les voix déjà en ligne qu'elle ne renvoie pas."""
    import preparer
    f, dit = c['oeuvre'], c['fiche']
    p = {'id': d['id'], 'maitre': dit.get('maitre') or f['maitre'], 'voix': [], **{k: dit[k] for k in ('voie', 'aussi', 'recueil', 'rang', 'une') if dit.get(k)}}
    for v in dit.get('voix') or []:
        if v.get('piste') in d['voix']:
            p['voix'].append({**{k: v[k] for k in ('id', 'nom', 'style', 'origine', 'source', 'accord') if v.get(k)}, 'de': v['piste'], **({'partielle': True} if v.get('partielle') else {})})
    assert len(p['voix']) == len(d['voix']), 'une voix à publier n’est pas décrite : complète sa fiche dans l’application'
    x, la = deja(depot, d['id'])
    if x:
        assert not x.get('exemple'), f"« {d['id']} » est le nom d’un exemple : change l’adresse de cette qaṣîda"
        connus = {m[k]: m['id'] for m in json.loads((ICI.parent / 'patrimoine/maitres.json').read_text(encoding='utf-8'))['maitres'] for k in ('id', 'nom')}
        assert preparer.nu(connus.get(la['maitre'], la['maitre'])) == preparer.nu(connus.get(p['maitre'], p['maitre'])), f"une autre qaṣîda porte déjà l’adresse « {d['id']} » : « {la['titre']} ». Change celle-ci"
        ici, rangs = {v['id'] for v in p['voix']}, {v['id']: i for i, v in enumerate(la['voix'])}
        p['voix'] += [{k: v[k] for k in ('id', 'nom', 'style', 'origine', 'source', 'accord', 'depot') if k in v} for v in la['voix'] if v['id'] not in ici]
        p['voix'].sort(key=lambda v: rangs.get(v['id'], len(rangs)))      # chacune garde sa place, et une nouvelle vient après elles
    if d['voix']:                              # les voix d'une même demande vont ensemble
        ou = place(depot, sum(t['octets'] for t in f['pistes'] if t['id'] in d['voix']))
        p['voix'] = [{**v, 'depot': ou} if 'de' in v else v for v in p['voix']]
    return p


def publier(lots, lot, d, depot):
    """Publie dans la copie du dépôt ce que l'oreille a vérifié. Rend (réponse, un envoi est à faire)."""
    import preparer
    dit, avant = io.StringIO(), {}
    try:
        with contextlib.redirect_stdout(dit):
            if d['geste'] == 'retirer':
                deja(depot, d['id'])
                avant = {x: tete(x) for x in depots(depot)}
                preparer.retirer(Namespace(id=d['id'], depot=depot, voix=(d['voix'] or [None])[0]))
                titre = lot.get('name') or d['id']
                signer(depot, f'« {titre} » : ' + ('une voix retirée' if d['voix'] else 'retirée'))
            else:
                c = contenu(lots, d)
                p = fiche_de(c, d, depot)
                avant = {x: tete(x) for x in depots(depot)}
                with tempfile.TemporaryDirectory() as t:
                    t = Path(t)
                    (t / 'oeuvre.json').write_text(court({**c['oeuvre'], 'id': d['id'], 'pistes': [x for x in c['oeuvre']['pistes'] if x['id'] in d['voix']]}), encoding='utf-8')
                    for x in c['oeuvre']['pistes']:
                        if x['id'] in d['voix']:       # calé ici, son enregistrement est resté dans le lot ; venu d'un autre, il s'envoie avec la demande
                            parts = d['sons'].get(x['id'], {}).get('parts', [])
                            assert parts or piece(lot, f"son-{x['sha256'][:24]}"), f"le son de « {preparer.origine(x)[1]} » n’est plus dans ce lot : fais-la caler de nouveau"
                            (t / f"{x['id']}.son").write_bytes(enregistrement(lots, lot, {**x, 'parts': parts}))
                    (t / 'fiche.json').write_text(court(p), encoding='utf-8')
                    preparer.publier(Namespace(oeuvre=t / 'oeuvre.json', fiche=t / 'fiche.json', depot=depot, debit=40))
                signer(depot, f"« {c['oeuvre']['titre']} » : " + (', '.join(v['nom'] for v in p['voix'] if v.get('de')) or 'texte'))
    except (AssertionError, SystemExit, OSError) as x:
        if isinstance(x, urllib.error.URLError):
            raise
        for y, h in avant.items():
            git(y, 'reset', '-q', '--hard', h)
            git(y, 'clean', '-fdq')
        return {'raison': preparer.clair(x), 'notes': dit.getvalue().splitlines()[:40]}, False
    return {'voix': d['voix'], 'notes': dit.getvalue().splitlines()[:40]}, any(tete(x) != h for x, h in avant.items())


# ---- Clore ----

def clore(lots, depot, seul=None, passees=(), envoyer=True):
    """Répond à chaque lot : ses voix calées, ou sa publication. Un seul envoi pour toutes les publications d'un passage.
    passees : les voix que ce passage vient de confier à ses machines ; celle qui n'a rien rendu est tombée."""
    en_ligne, change, encore, n = [], False, False, 0
    passees = {(v['lot'], v['rang']) for v in passees}
    for lot in [lots.lot(seul)] if seul else lots.lots():
        lot = lot and attendue(lot) and lots.lot(lot['id'])      # relu à son tour : on a pu y renoncer pendant que l'atelier s'occupait des autres
        a = lot and attendue(lot)
        if not a:
            continue
        d, essais, age = a
        if d['geste'] != 'caler':
            r, neuf = publier(lots, lot, d, depot)
            change = change or neuf
            if 'raison' in r:
                repondre(lots, lot, d['n'], 'refusee', r)
            else:
                en_ligne.append((lot, d, r))
            n += 1
            continue
        reste = restent(lot, d)
        if reste and (essais < ESSAIS or age < PERDU):
            if any((lot['id'], i) not in passees for i in reste):
                continue                       # une autre machine y travaille encore
            if essais < ESSAIS:
                marquer(lots, lot, d['n'], essais)
                encore = True
                continue
        voix = {d['voix'][i]: json.loads(lots.lire(piece(lot, f"voix-{d['n']}-{i}.json"))) for i in range(len(d['voix'])) if i not in reste}
        for i in reste:
            voix[d['voix'][i]] = {'voix': d['voix'][i], 'refus': 'cet enregistrement a fait tomber la machine trois fois : partage-le en deux, ou envoie-le dans un autre format', 'notes': []}
        repondre(lots, lot, d['n'], 'prete' if any(not e['refus'] for e in voix.values()) else 'refusee', {'voix': voix})
        n += 1
    if change and envoyer:
        if any(demande(lots.lot(lot['id']) or {}) != d for lot, d, _ in en_ligne):      # on vient de renoncer à l'une d'elles : tout se refait sans elle
            for x in depots(depot):
                git(x, 'reset', '-q', '--hard', 'origin/main')
            return clore(lots, depot, seul, passees)
        for x in reversed(depots(depot)):      # les suites d'abord : le catalogue n'annonce que des voix déjà là
            if tete(x) != git(x, 'rev-parse', 'origin/main'):
                git(x, 'push', '-q', 'origin', 'HEAD:main')      # refusé si quelqu'un a envoyé entre-temps : rien n'est dit publié, et le prochain passage repart de là
        lots.servir()
    for lot, d, r in en_ligne:                 # « publiée » ne se dit qu'une fois l'envoi fait
        repondre(lots, lot, d['n'], 'publiee', r)
    if encore and envoyer:
        lots.rappeler()
    print(f'{n} lot(s) mis à jour' + (', le site suit' if change else '') + (', un autre passage reprend ce qui est tombé' if encore else ''))


# ---- L'essai ----

def essai(lots, depot):
    """Tout le parcours sur les vraies machines, avec une voix de synthèse : ce que ferait l'application, l'atelier, puis l'oreille. Rien n'est publié, et le lot s'efface."""
    import essai as sons
    import exemple
    import preparer
    vers = sons.phrases(12, 3)
    x, vrais = sons.recitation(vers, graine=3, moitie=1.4, souffle=.4)
    son, une = exemple.wav(x), lambda ms: ms // 1000 * 1000
    f = {'schema': 'turath-oeuvre-1', 'id': 'essai-de-l-atelier', 'titre': 'Essai de l’atelier', 'arabe': '', 'maitre': 'Jeu d’essai', 'genre': 'poeme', 'statut': 'a-relire', 'source': {'texte': 'Écrit pour l’essai.'},
         'vers': [[*v, sons.phonetique(v)] for v in vers], 'parties': [], 'pistes': [{'id': 'voix-1', 'nom': 'Voix d’essai', 'duree': len(x) // 16, 'type': 'audio/wav', 'octets': len(son), 'sha256': empreinte(son), 'reperes': []}]}
    fiche = {'maitre': 'Jeu d’essai', 'voix': [{'piste': 'voix-1', 'id': 'voix-essai', 'nom': 'Voix d’essai', 'style': 'rajass', 'source': 'Son de synthèse.', 'accord': 'Fabriqué pour l’essai.'}]}
    calage = {'voix-1': {'debuts': [[une(ms), v] for ms, v, m in vrais if m != 2], 'fin': len(x) // 16}}

    def corps(n, geste, voix, sons_):
        b = court({'v': 1, 'oeuvre': f, 'fiche': fiche, 'calages': calage}).encode()
        return ecrire_corps({'v': 1, 'n': n, 'geste': geste, 'id': f['id'], 'le': maintenant(), 'voix': voix, 'contenu': {'sha': lots.deposer(b), 'octets': len(b), 'sha256': empreinte(b)}, 'sons': sons_})

    def suivre(n):
        etat, mots = reponse(lots.lot(lot['id']), n)
        assert etat in ('prete', 'publiee'), f'la demande {n} : {etat}'
        r = json.loads(lots.prendre(mots[0]))
        assert (r['n'], r['etat']) == (n, etat)
        return r
    lot = lots.ouvrir(f['id'], f['titre'], corps(1, 'caler', ['voix-1'], {'voix-1': {'octets': len(son), 'sha256': empreinte(son), 'parts': [lots.deposer(son[i:i + PART]) for i in range(0, len(son), PART)]}}))
    try:
        with tempfile.TemporaryDirectory() as t:
            ici = Path(t) / preparer.PREMIER
            shutil.copytree(depot, ici)        # la publication d'essai reste dans cette copie
            voix, attend = lister(lots, lot['id'])
            assert (voix, attend) == ([{'lot': lot['id'], 'rang': 0}], True), 'le lot n’est pas vu'
            assert lister(lots, lot['id']) == ([], False), 'un second passage reprendrait le même lot'
            caler(lots, lot['id'], 0)
            clore(lots, ici, lot['id'], envoyer=False)
            r = suivre(1)['voix']['voix-1']
            assert not r['refus'], r['refus']
            exact = b''.join(lots.prendre(p) for p in r['parts'])
            assert empreinte(exact) == r['piste']['sha256'], 'le son rendu est abîmé'
            loin = [a for a in preparer.ecarts(vrais, r['piste']['reperes']).values() if a is None or abs(a) > 150]
            assert not loin, f'{len(loin)} débuts mal calés sur {len(vers)}'
            f['pistes'] = [{**r['piste'], 'nom': preparer.origine(r['piste'])[1] + preparer.VERIFIEE}]      # l'oreille dit oui
            fiche['voix'][0]['piste'] = r['piste']['id']
            lots.ecrire(lot, corps(2, 'publier', [r['piste']['id']], {}))
            clore(lots, ici, lot['id'], envoyer=False)
            suivre(2)
            q = next(q for q in preparer.catalogue(ici)['qasaid'] if q['id'] == f['id'])
            assert [v['id'] for v in q['voix']] == ['voix-essai'], 'la voix n’est pas au catalogue'
    finally:
        lots.fermer(lot)
    lots.servir()                              # les deux seuls droits que le reste n'exerce pas : remettre le site en ligne, tel qu'il est, et rappeler l'atelier, qui ne trouvera rien à faire
    lots.rappeler()
    print('L’atelier marche : envoyer, caler, rendre, publier.')


def main():
    geste, *a = sys.argv[1:] or ['']
    lots = GitHub()
    if geste == 'lister' and len(a) < 2:
        voix, attend = lister(lots, *a)
        print(f'{len(voix)} voix à caler')
        with open(os.environ.get('GITHUB_OUTPUT', os.devnull), 'a', encoding='utf-8') as f:
            f.write(f"voix={court(voix)}\nattend={'oui' if attend else 'non'}\n")
    elif geste == 'caler' and len(a) == 2:
        caler(lots, a[0], a[1])
    elif geste == 'clore' and 1 <= len(a) <= 2:
        clore(lots, Path(a[0]).resolve(), *a[1:], passees=json.loads(os.environ.get('VOIX') or '[]'))
    elif geste == 'essai' and len(a) == 1:
        essai(lots, Path(a[0]).resolve())
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    sys.path.insert(0, str(ICI))
    main()
