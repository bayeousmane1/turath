"""L'atelier, de bout en bout dans un navigateur : la clé, l'envoi d'une œuvre que l'on vient d'ajouter, le calage par le véritable outil (qasaid/atelier.py), l'oreille,
la publication, la mise à jour et le retrait. GitHub est joué sur place (qasaid/faux_github.py) : rien ne sort de la machine."""
import contextlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

from controles import THEMES, attendre, entendu, juste, lisible, pose, poser_theme

QASAID = Path(__file__).resolve().parent.parent / 'qasaid'
sys.path.append(str(QASAID))
import essai  # noqa: E402
import exemple  # noqa: E402
import preparer  # noqa: E402
from faux_github import Faux  # noqa: E402

_modele = importlib.util.spec_from_file_location('atelier_en_ligne', QASAID / 'atelier.py')      # ce dossier s'appelle aussi « atelier »
outil = importlib.util.module_from_spec(_modele)
_modele.loader.exec_module(outil)
CLE = 'github_pat_' + 'Essai0' * 8
TITRE = 'Le jardin de Bineta'
# Ce que l'appareil garde : lire([base, tiroir, 'getAll' ou 'getAllKeys']).
LIRE = "([base,n,op])=>new Promise(ok=>{const o=indexedDB.open(base);o.onsuccess=()=>{const r=o.result.transaction(n).objectStore(n)[op]();r.onsuccess=()=>{o.result.close();ok(r.result)}}})"
# Les avis du bas se suivent parfois en un éclair : tous se notent, et chacun se lit une fois.
AVIS = "addEventListener('DOMContentLoaded',()=>{const z=document.querySelector('#status'),l=window.lesAvis=[];new MutationObserver(()=>{if(z.textContent)l.push(z.textContent.replace(/\\u00a0/g,' '))}).observe(z,{childList:true})})"


def depot_dessai(dossier):
    """Un dépôt des voix vide, et celui, plus loin, où l'atelier envoie ce qu'il publie."""
    loin, depot = dossier / 'loin.git', dossier / 'turath-qasaid-audio'
    subprocess.run(['git', 'init', '-q', '--bare', '-b', 'main', loin], check=True)
    subprocess.run(['git', 'clone', '-q', loin, depot], check=True, capture_output=True)
    (depot / 'LISEZ.md').write_text('Dépôt d’essai\n', encoding='utf-8')
    for a in (['add', '-A'], ['-c', 'user.name=Personne d’essai', '-c', 'user.email=essai@exemple.invalid', 'commit', '-q', '-m', 'Départ'], ['push', '-q', 'origin', 'HEAD:main']):
        subprocess.run(['git', '-C', depot, *a], check=True, capture_output=True)
    return depot


def papier(titre, voix, son, vers):
    """Une fiche TURÂTH, telle qu'on l'écrit dans n'importe quel document."""
    tete = f'Titre : {titre}\nCheikh : Jeu d’essai\nSource du texte : Écrit pour l’essai.\nVoix : {voix}\nSon : {son}\n\n'
    return tete + '\n\n'.join(f'{i + 1}\n{a} * {b}\n{essai.phonetique((a, b))}' for i, (a, b) in enumerate(vers))


class Ecran:
    def __init__(self, browser, route, entry, width, height, capture, faux, depot):
        self.p = p = browser.new_page(viewport=dict(width=width, height=height))
        self.entree, self.large, self.capture, self.erreurs, self.faux, self.depot, self.coupe = entry, width, capture, [], faux, depot, False
        faux.catalogue = lambda: (depot / 'catalogue.json').read_bytes() if (depot / 'catalogue.json').exists() else b'{"v":1,"du":"2026-01-01","qasaid":[]}'
        faux.fiche = lambda nom: (depot / nom).read_bytes()
        p.add_init_script(AVIS)
        p.on('pageerror', lambda x: self.erreurs.append(str(x) + (x.stack or '')[:600]))
        p.route('**/*', route)
        p.route('https://api.github.com/**', self.github)
        p.set_default_timeout(8000)

    def github(self, r):
        if self.coupe:      # plus d'Internet
            return r.abort()
        u = urlparse(r.request.url)
        code, tetes, corps = self.faux.repondre(r.request.method, unquote(u.path), dict(parse_qsl(u.query)), r.request.headers, r.request.post_data_buffer or b'')
        r.fulfill(status=code, headers={**tetes, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset, retry-after'}, body=corps)

    def travailler(self):
        """Un passage de l'atelier : lister, caler chaque voix, publier, répondre."""
        with self.faux.serveur() as (api, envois), contextlib.redirect_stdout(io.StringIO()):
            lots = outil.GitHub('clé', api=api, envois=envois)
            l, attend = outil.lister(lots)
            for v in l:
                outil.caler(lots, v['lot'], v['rang'])
            if attend:
                outil.clore(lots, self.depot, passees=l)

    def toucher(self, k, ou='#at-page'):
        s = f'{ou} [data-at^="{k}"]'      # un bouton encore à l'ouvrage ne répond pas : on attend qu'il ait fini
        attendre(self.p, f"(document.querySelector({json.dumps(s)})||{{}}).ariaBusy!=='true'", 6000)
        self.p.locator(s).first.click()

    def deux_fois(self, k, ou='#at-page'):
        """Deux touchers rapides au même endroit : le second ne décide de rien. Rend la feuille qui vient de s'ouvrir."""
        self.p.locator(f'{ou} [data-at^="{k}"]').first.dblclick()
        self.p.wait_for_timeout(200)
        return self.p.locator('#at-dialog')

    def confirmer(self, k):
        """Ce qui ne se défait pas se demande dans une feuille, qui dit de quoi l'on parle."""
        feuille = self.deux_fois(k)
        dit = feuille.inner_text()
        self.toucher(k, '#at-dialog')
        return dit

    def aller(self, ou):
        self.p.evaluate('h=>{location.hash=h}', ou)

    def dit(self, s, ou='#at-page', delai=6000):
        s = json.dumps(s, ensure_ascii=False)
        try:
            attendre(self.p, f'(()=>{{const i=lesAvis.findIndex(t=>t.includes({s}));return i>=0&&!!lesAvis.splice(0,i+1)}})()' if ou == '#status'
                     else f'(document.querySelector({json.dumps(ou)})||document.body).textContent.replace(/\\u00a0/g," ").includes({s})', delai)
        except AssertionError as err:
            raise AssertionError(f'{err} | à l’écran : {self.p.locator(ou).inner_text()[:900]!r} | en route : {self.p.evaluate(LIRE, ["turath-atelier-1", "envois", "getAll"])}') from None

    def arrivees(self):
        """Tout est parti : l'atelier a de quoi travailler."""
        for _ in range(300):
            if {x['etape'] for x in self.p.evaluate(LIRE, ['turath-atelier-1', 'envois', 'getAll'])} == {'attente'}:
                return
            self.p.wait_for_timeout(100)
        raise AssertionError('Rien ne part.')

    def revenir(self):
        """L'écran se rallume : la page demande des nouvelles, sans attendre son tour."""
        self.p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")

    def partout(self, ou, zone='#at-page'):
        for theme in THEMES:
            poser_theme(self.p, theme)
            lisible(self.p, zone, (theme, ou, self.large))
        poser_theme(self.p, 'ivory')

    def garde(self, titre):
        """L'œuvre de ce titre, telle que l'appareil la garde."""
        d, = [x for x in self.p.evaluate(LIRE, ['turath-oeuvres-1', 'textes', 'getAll']) if x['f']['titre'] == titre]
        return d

    def juger(self, n):
        """Les n passages suivants sont justes."""
        for _ in range(n):
            rang = self.p.locator('#oe-rang').text_content()
            juste(self.p)
            attendre(self.p, f"location.hash==='#atelier'||(document.querySelector('#oe-rang')||{{}}).textContent!=={json.dumps(rang)}")

    def photo(self, nom):
        self.capture(self.p, f'at-{nom}{self.large}')


def la_cle(e):
    """Sans clé, on explique ; une clé trop large, abîmée ou d'un autre dépôt est refusée avec des mots."""
    p = e.p
    p.goto(e.entree + '#oeuvres')
    p.locator('.oe-atelier-lien a').click()
    p.wait_for_selector('#at-cle')
    lien = p.locator('#at-page a[href^="https:"]').get_attribute('href')
    assert lien.startswith('https://github.com/settings/personal-access-tokens/new?') and 'contents=write' in lien and 'target_name=bayeousmane1' in lien, lien
    e.photo('cle')
    e.partout('clé')
    lecture = 'github_pat_' + 'Lecture' * 6
    e.faux.lecture.add(lecture)
    for cle, dit in (('ghp_' + 'a' * 36, 'Cette clé-là ouvrirait tous tes dépôts.'), ('github_pat_court', 'copie-la en entier'), ('github_pat_' + 'Autre0' * 8, 'GitHub ne connaît pas cette clé'),
                     (lecture, 'Cette clé n’écrit pas dans le dépôt des voix.')):
        p.fill('#at-cle', cle)
        assert not p.locator('#at-faute').is_visible()      # la réponse d'avant s'efface dès qu'on y touche
        e.toucher('cle')
        e.dit(dit, '#at-faute')
    e.partout('clé refusée')
    e.coupe = True
    p.fill('#at-cle', CLE)
    e.toucher('cle')
    e.dit('Pas d’internet : ta clé n’a pas pu être essayée.', '#at-faute', 2000)
    e.coupe = False
    p.locator('#at-cle').focus()
    p.keyboard.press('Enter')
    e.dit('Tes documents d’abord')
    assert p.evaluate("document.activeElement.matches('.oe-ruban')"), 'le curseur ne se perd pas avec l’écran d’avant'
    assert CLE not in p.evaluate("JSON.stringify(localStorage)") and CLE not in p.content()
    e.photo('vide')
    e.partout('vide')


def ajouter(e, vers, son):
    """Une fiche et son enregistrement : enregistrés, l'atelier les propose aussitôt. L'envoi est coupé en route, et reprend."""
    p, faux = e.p, e.faux
    fiche = papier(TITRE, 'Groupe du jardin, Kurel', 'jardin.wav', vers)
    p.locator('#at-page a[href="#oeuvres/ajouter"]').first.click()
    p.wait_for_selector('#oe-fichiers', state='attached')
    p.set_input_files('#oe-fichiers', [dict(name='jardin.txt', mimeType='text/plain', buffer=fiche.encode()), dict(name='jardin.wav', mimeType='audio/wav', buffer=son)])
    p.wait_for_selector('[data-oe=sauver]')
    p.locator('[data-oe=sauver]').click()
    attendre(p, "location.hash.startsWith('#atelier/')")
    e.dit('Envoyer à l’atelier')
    e.photo('a-envoyer')
    e.partout('à envoyer')
    e.aller('atelier')
    e.dit('Sur cet appareil seulement')      # rien n'est « à jour » tant que rien n'est parti
    p.go_back()
    p.wait_for_selector('.at-gestes')
    faux.pannes = [(502, {})]
    e.toucher('envoyer')
    e.dit('Elle est arrivée : l’atelier va s’y mettre.', delai=20000)
    lot, = faux.lots.values()
    assert lot['draft'] and lot['name'] == TITRE and faux.appele == ['atelier'], (lot, faux.appele)
    e.photo('arrivee')
    p.evaluate("window.lHeure=Date.now;Date.now=()=>lHeure()+72e5")      # deux heures plus tard, ce ne sont plus « quelques minutes »
    e.revenir()
    e.dit('C’est plus long que d’habitude.')
    assert p.locator('[data-at=appeler]').is_visible()
    p.evaluate("Date.now=lHeure")


def ecouter(e, n):
    """L'atelier a calé la voix : elle arrive toute seule, et l'oreille n'entend que ce qu'il faut."""
    p = e.p
    e.travailler()
    e.revenir()
    e.dit('à écouter, ≈', delai=15000)
    e.photo('calee')
    e.aller('atelier')
    e.dit('À toi d’écouter')
    e.photo('a-ecouter')
    e.partout('à écouter')
    dit = p.locator('.at-suite p').text_content()
    e.aller('home')      # l'accueil le dit aussi
    e.dit('1 œuvre à écouter', '.at-rappel')
    e.aller('atelier')
    e.toucher('ecouter')
    p.wait_for_selector('.oe-juge [data-oe=cal-juste]')      # le premier passage à juger se joue aussitôt
    attendre(p, "document.querySelector('#oe-rang').textContent.startsWith('Début 1 sur ')&&scrollY===0")
    e.photo('oreille')
    e.partout('oreille', '#oe-page')
    k = int(p.locator('#oe-rang').text_content().split()[-1])
    assert f': {k} passages,' in dit and (12 <= k < n if n > 20 else k == n), (k, dit)
    p.locator('[data-oe=cal-fini]').click()      # on s'arrête quand on veut : la place est gardée
    e.dit('À toi d’écouter')
    e.toucher('ecouter')
    attendre(p, "(document.querySelector('#oe-rang')||{textContent:''}).textContent.startsWith('Début 1 sur ')")
    e.juger(k - 1)
    entendu(p)      # deux touchers rapides sur le dernier « Juste » : le second tombe dans l'atelier, et n'y ouvre rien
    p.locator('[data-oe=cal-juste]').dblclick()
    e.dit('Prêt à publier')
    p.wait_for_timeout(200)
    assert not p.locator('#at-dialog').count()


def publier(e, n):
    """Ce qui manque se demande une fois, en une feuille ; puis la qaṣîda est en ligne, et le lot s'efface."""
    p, faux = e.p, e.faux
    e.photo('a-publier')
    e.partout('à publier')
    appels = len(faux.appels)
    dit = e.deux_fois('publier').inner_text()
    assert not [a for a in faux.appels[appels:] if a[0] != 'GET'], 'rien ne part sans que la feuille ait été lue'
    assert TITRE in dit and 'Groupe du jardin · Kurel' in dit, dit      # ce que l'on publie, et qui récite
    e.photo('feuille')
    e.partout('feuille', '#at-dialog')
    e.toucher('confirmer', '#at-dialog')
    e.dit('Il manque encore une réponse.', '#at-dialog')
    p.fill('#at-dialog [data-reponse^="*|source"]', 'Son de synthèse.')
    e.toucher('fin', '#at-dialog')      # refermée puis rouverte, la feuille garde ce que l'on y a dit
    pose(p)
    e.toucher('publier')
    assert p.input_value('#at-dialog [data-reponse^="*|source"]') == 'Son de synthèse.'
    p.fill('#at-dialog [data-reponse^="*|accord"]', 'Fabriqué pour l’essai.')
    e.toucher('confirmer', '#at-dialog')
    e.dit('garde l’application ouverte', '#status', 2000)
    e.dit('Mise en ligne, quelques minutes. Partie à ', delai=15000)
    e.travailler()
    e.revenir()
    e.dit('elle arrive chez tous d’ici quelques minutes', '#status', 15000)
    e.dit('L’écouter en ligne')
    e.photo('en-ligne')
    e.partout('en ligne')
    assert not faux.lots and not faux.pieces, 'le lot s’efface'
    q, = json.loads(faux.catalogue())['qasaid']
    assert (q['titre'], q['vers'], q['voix'][0]['nom'], q['voix'][0]['style']) == (TITRE, n, 'Groupe du jardin', 'kurel'), q


def suites(e, n):
    """Une faute corrigée après coup part en un geste, sans rien redemander ; puis la qaṣîda se retire, et reste chez soi."""
    p, faux = e.p, e.faux
    id_ = e.garde(TITRE)['f']['id']

    def corriger(titre):
        e.aller(f'oeuvres/{id_}/texte')
        p.wait_for_selector('#oe-titre')
        p.fill('#oe-titre', titre)
        p.locator('[data-oe=sauver]').click()
        attendre(p, f"location.hash==='#oeuvres/{id_}'")
        e.aller('atelier')
        e.dit('Mise à jour prête')
    corriger(TITRE + ', au matin')
    e.photo('mise-a-jour')
    e.toucher('publier')
    p.wait_for_selector('#at-dialog')
    assert not p.locator('#at-dialog input').count(), 'tout est déjà dit'
    e.toucher('confirmer', '#at-dialog')
    e.dit('Mise en ligne, quelques minutes.', delai=15000)
    e.travailler()
    e.revenir()
    e.dit('L’écouter en ligne', delai=15000)
    q, = json.loads(faux.catalogue())['qasaid']
    assert q['titre'] == TITRE + ', au matin' and q['id'] == e.garde(q['titre'])['publie']['id'], q      # l'adresse d'une qaṣîda ne change pas avec son titre

    # Un vers corrigé depuis un autre appareil, le titre changé ici : on demande lequel garder, et les voix suivent leurs vers.
    f = json.loads(faux.fiche(q['fiche']['fichier']))
    f['vers'][1][0] += ' الْيَوْمَ'
    (e.depot / 'catalogue.json').write_text(json.dumps({**json.loads(faux.catalogue()), 'qasaid': [preparer.inscrire(e.depot, f)]}), encoding='utf-8')
    corriger(TITRE + ', au soir')
    e.revenir()
    e.toucher('publier')
    e.dit('Le texte en ligne a changé depuis un autre appareil. Lequel garder ?', '#at-dialog')
    e.photo('deux-textes')
    e.partout('deux textes', '#at-dialog')
    p.locator('#at-dialog label', has_text='Celui qui est en ligne').click()
    e.toucher('confirmer', '#at-dialog')
    e.dit('tu as le texte qui est en ligne', '#status')
    e.dit('Publiée')
    d = e.garde(q['titre'])
    assert d['f']['vers'][1][0] == f['vers'][1][0] and all(len(v['reperes']) for v in d['f']['pistes'] if v['id'].endswith('-exact')) and not faux.lots, d

    p.locator('.at-suite h2 a').click()
    e.dit('Retirer de la publication')
    e.photo('une')
    e.partout('une œuvre')
    e.deux_fois('retirer')
    e.photo('retirer')
    e.partout('retirer', '#at-dialog')
    assert TITRE in p.locator('#at-dialog h2').inner_text() and len(faux.lots) == 0, 'rien ne part avant la réponse'
    e.toucher('retirer', '#at-dialog')
    e.dit('Retrait en cours', delai=15000)
    e.travailler()
    e.revenir()
    e.dit('Gardée pour toi', delai=15000)      # retirée exprès, elle ne se propose plus d'elle-même
    assert not json.loads(faux.catalogue())['qasaid'] and 'publie' not in e.garde(TITRE + ', au matin')


def sans_cle(e):
    """GitHub ne veut plus de la clé : on le dit une fois, rien ne se perd, et une autre la remplace."""
    p = e.p
    e.faux.cles.discard(CLE)
    e.aller('oeuvres')
    p.wait_for_selector('.oe-reprise[href="#atelier"]')      # la porte de l'atelier : en haut des œuvres, et dans le menu
    assert p.evaluate("getComputedStyle(document.querySelector('#main-nav a[href=\"#atelier\"]')).display") != 'none'
    e.photo('porte')
    e.aller('atelier')
    e.dit('GitHub ne reconnaît plus ta clé')
    e.photo('panne')
    e.partout('panne')
    e.toucher('changer-cle')
    p.wait_for_selector('#at-cle')
    e.faux.cles.add(CLE)
    p.fill('#at-cle', CLE)
    e.toucher('cle')
    e.dit('La retirer')
    assert 'Retirer la clé de cet appareil ?' in e.confirmer('oublier')
    p.wait_for_selector('#at-cle')
    assert p.evaluate("getComputedStyle(document.querySelector('#main-nav a[href=\"#atelier\"]')).display") == 'none'
    assert not p.evaluate("localStorage.getItem('atelier-cle')") and not p.evaluate(LIRE, ['turath-atelier-1', 'cle', 'getAll'])


def plusieurs(e, jeux):
    """Deux œuvres d'un coup : un geste pour les envoyer, un pour les publier, et ce qui manque ne se demande qu'une fois."""
    p, faux = e.p, e.faux
    # Celle qu'on vient de retirer reste pour soi. On peut la proposer de nouveau, et changer d'avis.
    e.dit('La proposer de nouveau')
    e.toucher('prive')
    e.dit('Vérifiée : elle est prête.')
    e.toucher('prive')
    e.dit('La proposer de nouveau')
    e.aller('oeuvres/ajouter')
    p.wait_for_selector('#oe-fichiers', state='attached')
    fiches = '\n\n'.join(papier(titre, voix, f'{n}.wav', vers) for n, (titre, voix, vers, _) in enumerate(jeux))
    p.set_input_files('#oe-fichiers', [dict(name='mes fiches.txt', mimeType='text/plain', buffer=fiches.encode())]
                      + [dict(name=f'{n}.wav', mimeType='audio/wav', buffer=son) for n, (*_, son) in enumerate(jeux)])
    p.locator('[data-oe=tout]').click()
    p.locator('.oe-faites [data-at^="lot:"]').click()
    e.dit('Envoyer 2 œuvres', '#at-dialog')
    e.photo('lot')
    e.partout('lot', '#at-dialog')
    e.toucher('parti', '#at-dialog')
    e.dit('2 œuvres en route', delai=20000)
    e.arrivees()
    e.travailler()
    e.revenir()
    e.dit('2 œuvres à écouter', delai=20000)
    e.photo('lot-calees')
    e.toucher('ecouter')
    for suite in True, False:
        attendre(p, "(document.querySelector('#oe-rang')||{textContent:''}).textContent.startsWith('Début 1 sur ')&&!!document.querySelector('.oe-juge [data-oe=cal-juste]')")
        e.juger(int(p.locator('#oe-rang').text_content().split()[-1]) - 1)
        entendu(p)
        p.locator('[data-oe=cal-juste]').dblclick()
        if suite:      # une voix finie, la suivante se propose là où est le doigt ; un second toucher trop rapide ne l'ouvre pas
            p.wait_for_selector('.oe-ensuite')
            p.wait_for_timeout(200)
            e.photo('ensuite')
            e.partout('ensuite', '#oe-page')
            p.locator('.oe-juge [data-at^="ecouter:"]').click()
    e.dit('2 qaṣâ’id')
    assert not p.locator('#at-page [data-at^="publier:"]', has_text='Tout publier').count(), 'le geste de la carte du haut ne se répète pas'
    e.toucher('publier')
    p.wait_for_selector('#at-dialog')
    e.photo('lot-feuille')
    e.partout('feuille à deux', '#at-dialog')
    p.locator('#at-dialog [data-at=confirmer]').wait_for()
    champs = [x.get_attribute('data-reponse') for x in p.locator('#at-dialog [data-reponse]').all()]
    assert champs == ['*|source|', '*|accord|'], champs
    for champ, dit in zip(champs, ('Sons de synthèse.', 'Fabriqués pour l’essai.')):
        p.fill(f'#at-dialog [data-reponse="{champ}"]', dit)
    e.toucher('confirmer', '#at-dialog')
    e.dit('2 œuvres en route', delai=20000)
    e.arrivees()
    e.travailler()
    e.revenir()
    e.dit(' et 1 autre sont publiées : elles arrivent chez tous', '#status', 15000)      # un seul avis, qui les compte
    en_ligne = {q['titre'] for q in json.loads(faux.catalogue())['qasaid']}
    assert en_ligne == {titre for titre, *_ in jeux} and not faux.lots, (en_ligne, faux.lots, p.inner_text('#at-page'))


def deux_appareils(e, autre, jeux):
    """Commencée ici, continuée ailleurs : l'autre appareil n'a que la clé. Et ce que l'on n'y veut pas s'efface."""
    for titre, vers, son in jeux:
        e.aller('oeuvres/ajouter')
        e.p.wait_for_selector('#oe-fichiers', state='attached')
        e.p.set_input_files('#oe-fichiers', [dict(name=titre + '.txt', mimeType='text/plain', buffer=papier(titre, 'Récitant d’essai, Rajass', titre + '.wav', vers).encode()),
                                             dict(name=titre + '.wav', mimeType='audio/wav', buffer=son)])
        e.p.locator('[data-oe=sauver]').click()
        attendre(e.p, "location.hash.startsWith('#atelier/')")
        e.toucher('envoyer')
        e.dit('Elle est arrivée : l’atelier va s’y mettre.', delai=20000)
    q = autre.p
    q.goto(autre.entree + '#atelier')
    q.fill('#at-cle', CLE)
    autre.toucher('cle')
    autre.dit('Commencées ailleurs, ou supprimées d’ici')
    autre.photo('ailleurs')
    autre.partout('ailleurs')
    ligne = lambda titre, k: q.locator('.at-ailleurs', has_text=titre).locator(f'[data-at^="{k}"]')
    ligne('Le sentier', 'effacer').click()
    assert 'Effacer « Le sentier » ?' in q.locator('#at-dialog').inner_text().replace('\u00a0', ' ')
    autre.toucher('effacer', '#at-dialog')
    attendre(q, "!document.querySelector('#at-page').textContent.includes('Le sentier')")
    assert [x['name'] for x in e.faux.lots.values()] == ['Le puits'], e.faux.lots
    ligne('Le puits', 'continuer').click()
    autre.dit('L’atelier travaille' if q.locator('.at-ailleurs').count() else 'Le puits')
    autre.travailler()
    autre.revenir()
    autre.dit('À toi d’écouter', delai=15000)
    d = autre.garde('Le puits')
    assert len(d['f']['vers']) == len(jeux[0][1]) and [v['id'][-6:] for v in d['f']['pistes']] == ['-exact'], d
    # L'appareil de départ la reçoit aussi, et apprend que l'autre lot n'est plus là.
    e.aller('atelier')
    e.revenir()
    e.dit('À toi d’écouter', delai=15000)
    assert [v['id'][-6:] for v in e.garde('Le puits')['f']['pistes']].count('-exact') == 1
    e.dit('À envoyer')
    # Ce qui est en ligne et n'est pas ici se retire aussi.
    q.locator('#at-absentes summary').click()
    ligne('Le marché', 'oter').click()
    autre.toucher('oter', '#at-dialog')
    autre.dit('Retrait en cours', '#at-absentes', 15000)
    autre.travailler()
    autre.revenir()
    autre.dit('« Le marché » n’est plus en ligne.', '#status', 15000)
    assert 'Le marché' not in [x['titre'] for x in json.loads(e.faux.catalogue())['qasaid']]
    assert not autre.erreurs, autre.erreurs
    q.close()


def lourde(e, dossier, vers, son):
    """Un enregistrement de plus de 50 Mo : l'atelier le reçoit entier, et l'œuvre ne garde que la voix allégée."""
    p = e.p
    gros = dossier / 'La barque.wav'
    vide = 51_000_000 - len(son)      # un morceau que personne ne lit, après le son : il pèse, et rien d'autre
    gros.write_bytes(son[:4] + (len(son) + vide).to_bytes(4, 'little') + son[8:] + b'junk' + vide.to_bytes(4, 'little') + bytes(vide))
    texte = 'Titre : La barque\nCheikh : Jeu d’essai\nSource du texte : Écrit pour l’essai.\n\n' + '\n'.join(' * '.join(v) for v in vers)
    (dossier / 'La barque.txt').write_text(texte, encoding='utf-8')
    e.aller('oeuvres/ajouter')
    p.wait_for_selector('#oe-fichiers', state='attached')
    p.set_input_files('#oe-fichiers', [dossier / 'La barque.txt', gros])
    e.dit(' Mo : l’atelier l’allégera', '#oe-chants', 15000)
    p.fill('#oe-nom0', 'Récitante d’essai')
    p.locator('[data-oe=sauver]').click()
    e.dit('1 voix à caler, 51 Mo', delai=30000)
    e.photo('lourde')
    e.toucher('envoyer')
    e.dit('Elle est arrivée : l’atelier va s’y mettre.', delai=60000)
    e.travailler()
    e.revenir()
    e.dit('à écouter, ≈', delai=15000)
    d = e.garde('La barque')
    voix, = d['f']['pistes']
    assert voix['octets'] < 1_000_000 and voix['id'].endswith('-exact') and 'attente' not in d, d
    assert not p.evaluate(LIRE, ['turath-atelier-1', 'gros', 'getAllKeys']), 'l’enregistrement lourd a quitté l’appareil'


def check_atelier(browser, route, entry, width, height, capture):
    faux = Faux(cles=('clé', CLE))
    n = 24 if width == 393 else 8
    vers = essai.phrases(n, 3)
    x, vrais = essai.recitation(vers, graine=3, moitie=1.4, souffle=.4)
    with tempfile.TemporaryDirectory() as d:
        e = Ecran(browser, route, entry, width, height, capture, faux, depot_dessai(Path(d)))
        etapes = [(la_cle, ()), (ajouter, (vers, exemple.wav(x))), (ecouter, (n,)), (publier, (n,)), (suites, (n,)), (sans_cle, ())]
        if n > 20:      # une fois suffit : cinquante mégaoctets passent
            v = essai.phrases(8, 9)
            etapes.insert(-1, (lourde, (Path(d), v, exemple.wav(essai.recitation(v, graine=9, moitie=1.4, souffle=.4)[0]))))
        if width == 800:
            jeux = [(v := essai.phrases(6, g), exemple.wav(essai.recitation(v, graine=g, moitie=1.4, souffle=.4)[0])) for g in (11, 12, 13, 14)]
            etapes[-1:-1] = [(plusieurs, ([('La source', 'Groupe de la source, Kurel', *jeux[0]), ('Le marché', 'Récitante du marché, Rajass', *jeux[1])],)),
                             (deux_appareils, (Ecran(browser, route, entry, width, height, capture, faux, e.depot), [('Le puits', *jeux[2]), ('Le sentier', *jeux[3])]))]
        for f, a in etapes:
            t = time.time()
            f(e, *a)
            if '-v' in sys.argv:
                print(f'{f.__name__} {time.time() - t:.1f} s', flush=True)
        assert not e.erreurs, e.erreurs
        e.p.close()
