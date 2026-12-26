"""Les textes, lus par les mêmes modules que l'application (oeuvres/texte.js et fiche.js) : ce que la page « Ajouter » reconnaît, l'outil le reconnaît aussi.

Un sous-titre par vers. L'arabe d'abord, d'une pièce ou en deux moitiés ; ensuite, si elles y sont, la phonétique et les traductions française et wolof.
Rien n'est ajouté ni corrigé, et ce qui est à relire est rendu à côté, avec le nom du sous-titre et la raison."""
import json
import re
import subprocess
from collections import namedtuple
from pathlib import Path

SousTitre = namedtuple('SousTitre', 'debut fin lignes nom')      # en millisecondes ; « nom » : son numéro dans le fichier et son temps, pour l'y retrouver
LE_TEXTE = 'le texte'
MODULES = Path(__file__).resolve().parent.parent / 'oeuvres'


def demander(appel, *donnees):
    """Ce que rend une fonction de texte.js, écrite « T.… », ou de fiche.js, « F.… », avec les données dans « a » ; ses refus deviennent les nôtres."""
    r = subprocess.run(['node', '-e', f"const [T,F]=['texte','fiche'].map(n=>require(process.argv[1]+'/'+n+'.js')),a=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify({appel}))", str(MODULES)],
                       input=json.dumps(donnees), capture_output=True, text=True, encoding='utf-8')
    assert r.returncode == 0, (re.findall(r'^\w*Error: (.*)', r.stderr, re.M) or [r.stderr.strip()[-300:]])[0]
    return json.loads(r.stdout)


def fiches(s):
    """Les fiches d'un document : [{champs, voix, inconnus, vers, parties, relire, temps}]. Un texte sans aucun renseignement en rend une seule, sans champs."""
    return demander('F.ouvrir(a[0])', s)


def adresse(nom, prises=(), debut='qasida'):
    """L'identifiant que l'application donnerait à une qaṣîda, à une voix ou à un recueil."""
    return demander('F.adresse(a[0],x=>a[1].includes(x),a[2])', nom, list(prises), debut)


def texte(s):
    """Un texte entier, sans ses temps ni les renseignements écrits en tête : {vers, parties, relire}."""
    l = fiches(s)
    assert len(l) == 1, f"ce document porte {len(l)} fiches (chaque « Titre : … » en ouvre une) : ici, une par document. L'application, elle, les prend toutes"
    return l[0]


def lire(s):
    """([sous-titre], ce qui est à relire : « (nom, pourquoi) »). Un défaut est nommé avec le numéro de sa ligne."""
    r = demander('T.sousTitres(F.lire(a[0])[0].corps)', s)
    return [SousTitre(x['debut'], x['fin'], x['lignes'], x['nom']) for x in r['l']], [tuple(x) for x in r['relire']]


def colonnes(sous_titres):
    """(les colonnes de chaque sous-titre : deux moitiés, phonétique, français, wolof ; ce qui est à relire : « (nom, pourquoi) »)."""
    r = demander('T.colonnes(T.dires(a[0]))', [x._asdict() for x in sous_titres])
    return r['l'], [(LE_TEXTE if sorte == ['ensemble'] else sous_titres[i].nom, quoi) for i, quoi, *sorte in r['relire']]


def ordonner(lus):
    """(les vers, dans l'ordre où ils viennent la première fois ; le vers que dit chaque sous-titre)."""
    r = demander('T.ordonner(a[0])', [list(v) for v in lus])
    return r['vers'], r['ordre']


def presque(vers):
    """Les vers qui en redisent un autre à une lettre ou deux près : [(ce vers, le premier)]."""
    return [tuple(x) for x in demander('T.presque(a[0])', [list(v) for v in vers])]


def situer(lus, vers, noms=None):
    """Le vers que dit chaque sous-titre, dans un texte qu'on a déjà."""
    return demander('T.situer(...a)', [list(v) for v in lus], [list(v) for v in vers], noms)


def grain(debuts):
    """À quoi les temps sont arrondis, en secondes : la seconde, la demie, le dixième ou la milliseconde. Neuf débuts sur dix suffisent à le dire."""
    return next((pas / 1000 for pas in (1000, 500, 100) if sum(d % pas == 0 for d in debuts) >= .85 * len(debuts)), .001)
