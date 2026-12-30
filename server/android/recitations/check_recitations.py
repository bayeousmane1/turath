"""Récitations pour tous, de bout en bout dans un navigateur : la clé, un récitant neuf, ses enregistrements découpés par la véritable machine (machine.py), les coupes que l'oreille tranche,
la publication, la voix que tout le monde peut choisir, puis le retrait. GitHub est joué sur place (qasaid/faux_github.py), et les récitations sont fabriquées : un souffle, dont chaque coupe est connue."""
import contextlib
import importlib
import io
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme
from ecoute.check_ecoute import DEBORDE, silence

ICI = Path(__file__).resolve().parent
CLE = 'github_pat_' + 'Essai0' * 8
SITE = 'https://bayeousmane1.github.io/turath-coran-audio/'
ENVOIS = """()=>new Promise(ok=>{const r=indexedDB.open('turath-recitations-1');r.onerror=()=>ok('aucun');r.onsuccess=()=>{const t=r.result.transaction('envois').objectStore('envois').getAll();
 t.onsuccess=()=>ok(JSON.stringify(t.result.map(x=>({...x,parts:x.parts?.length,r:!!x.r})))+' '+document.querySelector('#rt-fichiers')?.files.length)}})"""
AVIS = "addEventListener('DOMContentLoaded',()=>{const z=document.querySelector('#status'),l=window.lesAvis=[];new MutationObserver(()=>{if(z.textContent)l.push(z.textContent.replace(/\\u00a0/g,' '))}).observe(z,{childList:true})})"


def outils():
    """La machine et la fabrique. machine.py s'appuie sur qasaid/atelier.py ; ici, « atelier » est aussi un dossier."""
    garde = {k: sys.modules.pop(k) for k in list(sys.modules) if k.split('.')[0] == 'atelier'}
    chemins, ici = sys.path[:], [str(ICI), str(ICI.parent / 'qasaid')]
    sys.path[:0] = ici
    try:
        return [importlib.import_module(n) for n in ('machine', 'fabrique', 'faux_github')]
    finally:
        sys.modules.pop('atelier', None)
        sys.modules.update(garde)
        sys.path[:] = [*chemins, *(x for x in sys.path if x not in chemins and x not in ici)]


M, F, G = outils()


class Oreille:
    """Elle reconnaît chaque enregistrement à sa durée, et rend ce que la fabrique y a dit."""
    def __init__(self, *sons):
        self.sons = sons

    def ecouter(self, w):
        return min(self.sons, key=lambda s: abs(len(s[0]) - len(w)))[1]


def depot(la):
    """Le dépôt des récitations, tel que l'administrateur le crée : sans aucun son."""
    git = lambda ou, *a: subprocess.run(['git', '-C', str(ou), '-c', 'user.name=Personne d’essai', '-c', 'user.email=essai@exemple.invalid', '-c', 'commit.gpgsign=false', *a], check=True, capture_output=True)
    git(la, 'init', '-q', '--bare', '-b', 'main', M.PREMIER)
    git(la / M.PREMIER, 'config', 'uploadpack.allowFilter', 'true')
    git(la, 'clone', '-q', M.PREMIER, 'graine')
    (la / 'graine/LISEZ.md').write_text('Dépôt d’essai\n', encoding='utf-8')
    for a in (['add', '-A'], ['commit', '-q', '-m', 'Début'], ['push', '-q', 'origin', 'main']):
        git(la / 'graine', *a)


def check_recitations(browser, route, entry, width, height, capture):
    with tempfile.TemporaryDirectory() as t:
        jouer(browser, route, entry, width, height, capture, Path(t))


def jouer(browser, route, entry, width, height, capture, la):
    depot(la)
    lire = lambda nom: subprocess.run(['git', '-C', str(la / M.PREMIER), 'show', f'main:{nom}'], capture_output=True).stdout or None
    coran, voix = G.Faux('bayeousmane1/' + M.PREMIER, cles=()), G.Faux(cles=(CLE,))
    coran.lecture.add(CLE)                     # la clé ouvre l'atelier des qaṣâ'id, pas encore ce dépôt-ci
    coran.fiche = lire
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block')
    erreurs, demandes = [], []
    p.on('pageerror', lambda e: erreurs.append(str(e) + (e.stack or '')[:500]))
    p.add_init_script(AVIS)

    def github(r):
        u = urlparse(r.request.url)
        faux = coran if u.path.startswith(f'/repos/{coran.depot}/') else voix
        code, tetes, corps = faux.repondre(r.request.method, unquote(u.path), dict(parse_qsl(u.query)), r.request.headers, r.request.post_data_buffer or b'')
        r.fulfill(status=code, headers={**tetes, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset, retry-after'}, body=corps)

    def site(r):
        nom = r.request.url[len(SITE):]
        b = lire(nom)
        demandes.append((nom, bool(b)))
        r.fulfill(status=200 if b else 404, headers={'access-control-allow-origin': '*', 'content-type': {'.mp3': 'audio/mpeg', '.jpg': 'image/jpeg'}.get(nom[-4:], 'application/json')}, body=b or b'')
    p.route('**/*', route)
    p.route(re.compile(r'^https://(verses\.quran\.foundation|everyayah\.com)/'), lambda r: r.fulfill(status=200, content_type='audio/wav', body=silence(300)))
    p.route('https://api.github.com/**', github)
    p.route(SITE + '**', site)
    p.set_default_timeout(8000)
    attendre = lambda c, d=8000: patienter(p, c, d)
    toucher = lambda k: p.locator(f'#rt-page [data-rt^="{k}"]').first.click()
    vue = lambda n: capture(p, f'rt-{n}{width}')

    def dit(s, ou='#rt-page', delai=8000):
        s = json.dumps(s, ensure_ascii=False)
        try:
            attendre(f'(()=>{{const i=lesAvis.findIndex(t=>t.includes({s}));return i>=0&&!!lesAvis.splice(0,i+1)}})()' if ou == '#status' else f'document.querySelector({json.dumps(ou)})?.textContent.replace(/\\u00a0/g," ").includes({s})', delai)
        except AssertionError as err:
            raise AssertionError(f'{err} | à l’écran : {p.locator("#rt-page").inner_text()[:260]!r} | envois : {p.evaluate(ENVOIS)} | avis : {p.evaluate("lesAvis")} | {erreurs}') from None

    def partout(ou):
        assert not erreurs, (ou, erreurs)
        trop = p.evaluate(DEBORDE.replace('#ec-mini *', '#ec-mini *,#rt-page :not(svg,svg *,.oe-filigrane)'))
        assert not trop, (ou, trop)
        for theme in THEMES:
            poser_theme(p, theme)
            lisible(p, '#rt-page', (theme, ou, width))
        poser_theme(p, 'ivory')

    def recues(geste, n):
        """Les demandes partent l'une après l'autre, une par seconde : la machine passe quand toutes sont là."""
        for _ in range(200):
            if sum(f'"geste":"{geste}"' in l['body'] for l in coran.lots.values()) == n:
                return
            p.wait_for_timeout(50)
        raise AssertionError((geste, n, [l['body'][:200] for l in coran.lots.values()], erreurs))

    def machine(*sons):
        """Un passage de l'atelier : découper, puis publier."""
        with coran.serveur() as (api, envois), contextlib.redirect_stdout(io.StringIO()), tempfile.TemporaryDirectory() as ici:
            lots = M.A.GitHub('clé de la machine', coran.depot, api, envois)
            l, attend = M.lister(lots)
            for n in l:
                M.couper(lots, n, Oreille(*sons))
            if attend:
                M.clore(lots, M.Depots(ici, adresse=f'{la}/', cles=('', '')))
        p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")      # l'écran se rallume : la page demande des nouvelles
        return l, attend

    # Sans clé, la page des récitants n'a qu'une ligne discrète ; elle mène à la clé, la même que pour les qaṣâ'id.
    p.goto(entry + '#quran/collection')
    p.locator('.oe-atelier-lien a[href="#recitations"]').click()
    p.wait_for_selector('#at-cle')
    dit('l’atelier les découpe verset par verset')
    assert p.locator('#rt-page strong', has_text='turath-coran-audio').count() == 1
    partout('sans clé')
    p.fill('#at-cle', CLE)
    p.locator('#rt-page [data-at=cle]').click()
    # Cette clé n'ouvre pas encore le dépôt des récitations : la page dit quoi cocher, et rien d'autre n'est proposé avant.
    dit('Ta clé n’ouvre pas encore les récitations')
    vue('cle')
    partout('clé à élargir')
    coran.lecture.clear()
    coran.cles |= {CLE, 'clé de la machine'}
    toucher('reessayer')
    dit('Ajoute un récitant')
    vue('vide')
    partout('vide')

    # Un récitant : ce qui manque se dit, puis son espace s'ouvre.
    p.locator('#rt-page a[href="#recitations/nouveau"]').first.click()
    toucher('creer')
    dit('Il manque son nom.', '#rt-faute')
    p.fill('#rt-nom', 'Récitant d’essai du Daara')
    p.fill('#rt-court', 'Essai')
    toucher('creer')
    dit('Choisis la lecture', '#rt-faute')
    toucher('mettre:lecture:h')
    p.fill('#rt-source', 'Fabriqué pour l’essai.')
    p.fill('#rt-accord', 'Personne d’essai')
    vue('nouveau')
    partout('nouveau')
    toucher('creer')
    attendre("location.hash==='#recitations/recitant-dessai-du-daara'")
    assert p.locator('.rt-carte li').count() == 114
    vue('recitant')
    partout('récitant')
    p.evaluate("location.hash='#recitations/nouveau'")
    p.wait_for_selector('#rt-nom')
    p.fill('#rt-nom', 'Récitant d’essai du Daara')
    for champ, mot in (('#rt-source', 'Fabriqué pour l’essai.'), ('#rt-accord', 'Personne d’essai')):
        p.fill(champ, mot)
    toucher('mettre:lecture:h')
    toucher('creer')
    dit('Ce récitant existe déjà', '#status')
    attendre("location.hash==='#recitations/recitant-dessai-du-daara'")
    assert p.evaluate("(async()=>{const d=await new Promise(ok=>{const r=indexedDB.open('turath-recitations-1');r.onsuccess=()=>ok(r.result)});return new Promise(ok=>{const q=d.transaction('recitants').objectStore('recitants').getAllKeys();q.onsuccess=()=>ok(q.result)})})()") == ['recitant-dessai-du-daara']

    # Deux enregistrements : la machine reconnaît les sourates, et hésite là où deux versets s'enchaînent.
    sons = [F.recitation(F.sourate(112, change={2: {'pause': 0}})), F.recitation(F.sourate(97), graine=2)]
    wav = [M.ffmpeg(s[0].tobytes(), '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', 'pipe:0', '-f', 'wav') for s in sons]
    with p.expect_file_chooser() as choix:
        toucher('choisir')
    choix.value.set_files([dict(name=n, mimeType='audio/wav', buffer=b) for n, b in zip(('Ikhlas.wav', 'Al-Qadr.wav'), wav)])
    dit('À l’atelier', delai=20000)
    dit('2 enregistrements')
    assert len(coran.lots) == 2 and coran.appele and not lire('machine.json')
    vue('atelier')
    partout('à l’atelier')
    assert machine(*sons) == ([l for l in sorted(coran.lots, reverse=True)], False)
    dit('À écouter')
    r = json.loads(p.evaluate("""()=>new Promise(ok=>{const o=indexedDB.open('turath-recitations-1');o.onsuccess=()=>{const r=o.result.transaction('envois').objectStore('envois').getAll();r.onsuccess=()=>{o.result.close();ok(JSON.stringify(r.result))}}})"""))
    ikhlas = next(x['r'] for x in r if x['nom'] == 'Ikhlas.wav')
    assert ikhlas['sourates'] == [112] and [c['doute'] for c in ikhlas['coupes']] == ['enchaine'], ikhlas['coupes']
    vue('a-ecouter')
    partout('à écouter')

    # L'oreille : la fin de l'un, un temps, le début de l'autre ; « C'est bon » n'est offert qu'une fois la coupe entendue.
    p.locator('#rt-page .oe-carte a[href$="/ecoute"]').click()
    p.wait_for_selector('.rt-ecoute')
    attendre("[...document.querySelectorAll('.rt-ar')].every(z=>z.textContent.trim().length>3)")
    n = p.locator('.rt-ou span').text_content()
    assert re.fullmatch(r'1 sur \d', n), n
    bon = p.locator('#rt-page [data-rt=bon]')
    assert bon.is_disabled()
    toucher('jouer')
    attendre("!!document.querySelector('.rt-bord[data-joue]')")
    vue('ecoute')
    partout('écoute')
    for _ in range(int(n[-1])):
        rang = p.locator('.rt-ou').text_content()
        if 'enchaîne' in p.locator('.rt-pourquoi').text_content():      # celle-ci est un peu tard : on la recule de deux dixièmes, et elle s'entend aussitôt
            p.locator('#rt-fin summary').click()
            toucher('peu:-1')
            assert bon.is_disabled()
        attendre("!document.querySelector('#rt-page [data-rt=bon]').disabled", 12000)
        bon.click()
        attendre(f"(document.querySelector('.rt-ou')||{{}}).textContent!=={json.dumps(rang)}")
    dit('Tout est écouté')
    vue('ecoutee')
    partout('écoutée')
    toucher('publier')
    dit('Mise en ligne')
    recues('publier', 2)
    assert machine() == ([], True)
    dit('arrivent chez tous d’ici quelques minutes', '#status')
    dit('2 sourates en ligne sur 114')
    vue('en-ligne')
    partout('en ligne')
    assert not coran.lots and coran.mises_en_ligne == 1
    v, = json.loads(lire('catalogue.json'))['voix']
    assert (v['nom'], v['lecture'], v['ou']) == ('Récitant d’essai du Daara', 'h', [[1, [97, 112]]]), v
    avant = next(c for c in ikhlas['coupes'])
    assert M.D.onde(poser(la, lire(f"{v['id']}/112002.mp3")), 16000).size / 16 < avant['fin'] - ikhlas['versets']['112:2'][0] - 100, 'la coupe reculée n’a pas été suivie'

    # Un visage sur chaque voix : la photo se choisit, se cadre du doigt, puis part à l'atelier. Une seule vaut pour toutes les voix d'une personne.
    portrait = M.ffmpeg(b'', '-f', 'lavfi', '-i', 'testsrc2=s=900x1200', '-frames:v', '1', '-f', 'mjpeg')
    toile = lambda: p.evaluate("document.querySelector('#rt-cadre canvas').toDataURL()")

    def photographier(cle, b):
        with p.expect_file_chooser() as choix:
            p.locator(f'#rt-page [data-rt="photo:{cle}"]').click()
        choix.value.set_files([dict(name='portrait.jpg', mimeType='image/jpeg', buffer=b)])
    photographier('t-' + v['id'], b'Une lettre')
    dit('Cette photo ne s’ouvre pas', '#status')
    photographier('t-' + v['id'], portrait)
    p.wait_for_selector('#rt-cadre[open] canvas')
    z = p.locator('#rt-cadre canvas').bounding_box()
    vues = [toile()]
    p.mouse.move(z['x'] + 90, z['y'] + 90)
    p.mouse.down()
    p.mouse.move(z['x'] + 90, z['y'] + 40, steps=4)
    p.mouse.up()
    vues.append(toile())
    p.locator('#rt-cadre input').fill('2')
    vues.append(toile())
    p.locator('#rt-cadre canvas').press('ArrowLeft')
    vues.append(toile())
    assert len(set(vues)) == 4, 'glisser, agrandir ou pousser aux flèches ne change rien'
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#rt-cadre', (theme, 'cadrer', width))
    poser_theme(p, 'ivory')
    vue('cadrer')
    p.locator('#rt-cadre [data-cadre=oui]').click()
    dit('En route')
    assert p.locator('.rt-un .rc-med img').count() == 1 and not p.locator('#rt-cadre[open]').count()
    p.evaluate("location.hash='recitations/photos'")
    p.wait_for_selector('.rt-visages li')
    photographier('baset', portrait)
    p.locator('#rt-cadre [data-cadre=oui]').click()
    recues('photo', 2)
    vue('photos')
    partout('photos')
    assert machine() == ([], True)
    dit('2 photos sont à jour', '#status')
    dit('2 photos sur')
    l = json.loads(lire('catalogue.json'))['photos']
    assert sorted(l) == ['baset', 't-' + v['id']] and lire(f"photos/baset-{l['baset']}.jpg")[:3] == b'\xff\xd8\xff', l

    # Chez tout le monde : la voix est dans la liste, et ses versets s'entendent.
    p.evaluate("location.hash='quran/collection'")
    attendre("[...document.querySelectorAll('#q-voix-en-ligne h3')].some(h=>h.textContent==='Ajoutées par TURÂTH')", 9000)
    assert p.locator('a[href="#recitations"] small', has_text='Ajoute un récitant').is_visible()
    p.locator(f'#q-voix-en-ligne [data-rc="essai:t-{v["id"]}"]').click()
    p.wait_for_timeout(300)
    assert (f"{v['id']}/112001.mp3", True) in demandes, demandes[-4:]
    visages = lambda: p.evaluate("[...document.querySelectorAll('#q-voix-en-ligne .rc-med img')].map(i=>[i.closest('[data-rc]').dataset.rc.slice(8),i.naturalWidth])")
    p.evaluate("for(const i of document.querySelectorAll('#q-voix-en-ligne .rc-med img'))i.loading='eager'")
    attendre("[...document.querySelectorAll('#q-voix-en-ligne .rc-med img')].every(i=>i.complete&&i.naturalWidth)")
    assert [x for x, _ in visages()] == ['t-' + v['id'], 'baset', 'baset-m', 'w-baset'] and {n for _, n in visages()} == {400}, visages()
    p.locator('#q-voix-en-ligne .rc-voix').first.scroll_into_view_if_needed()
    capture(p, f'rt-recitants{width}')
    # Une photo qui n'arrive pas laisse voir le nom calligraphié.
    p.evaluate(f"document.querySelector('#q-voix-en-ligne [data-rc=\"prendre:afasy\"] .rc-med').insertAdjacentHTML('beforeend','<img src=\"{SITE}photos/afasy-00000000.jpg\">')")
    attendre("!document.querySelector('#q-voix-en-ligne [data-rc=\"prendre:afasy\"] .rc-med img')")

    # Un dossier rangé par numéros : toutes les sourates qui manquent, ou celles que l'on nomme ; puis y renoncer.
    p.evaluate(f"location.hash='recitations/{v['id']}'")
    p.wait_for_selector('.rt-ajout')
    p.locator('#rt-adresse summary').click()
    p.fill('#rt-lien', 'https://exemple.invalid/coran/001.mp3')
    dit('112 sourates à découper')
    p.fill('#rt-lesquelles', '1, 113-114')
    dit('3 sourates à découper')
    toucher('lier')
    dit('À l’atelier', delai=15000)
    dit('3 enregistrements')
    assert sorted(json.loads(re.search(r'<!-- turath (.*) -->', l['body'])[1])['son']['lien'][-7:] for l in coran.lots.values()) == ['001.mp3', '113.mp3', '114.mp3']
    p.locator('#rt-suivi summary').click()
    for reste in (2, 1, 0):
        toucher('arme!effacer')
        toucher('oui!effacer')
        attendre(f"document.querySelectorAll('#rt-suivi li').length==={reste}")
    assert not coran.lots

    # Un récitant entier tient dans un dossier partagé, où l'on ne prend que ce qui manque, ou dans un ZIP. Une page de Google Drive qui n'est ni l'un ni l'autre : dit, avec ce qu'il faut faire.
    p.locator('#rt-adresse:not([open]) summary').or_(p.locator('#rt-lien')).first.click()
    p.fill('#rt-lien', 'https://drive.google.com/drive/my-drive')
    toucher('lier')
    dit('copie son lien', '#rt-faute')
    p.fill('#rt-lien', 'https://drive.google.com/drive/folders/1exempleDossierExempleDossier1234?usp=sharing')
    dit('L’atelier y prendra ces 112 sourates')
    p.fill('#rt-lesquelles', '13')
    dit('L’atelier y prendra cette sourate, si elle y est')
    partout('un dossier de Drive')
    toucher('lier')
    dit('À l’atelier', delai=15000)
    recues('couper', 1)
    demande, = (json.loads(re.search(r'<!-- turath (.*) -->', x['body'])[1]) for x in coran.lots.values())
    assert demande['sourates'] == [13] and '/folders/' in demande['son']['lien'], demande
    assert p.locator('.rt-carte li').nth(12).get_attribute('data-etat') == 'route'
    p.locator('#rt-suivi:not([open]) summary').click()
    toucher('arme!effacer')
    toucher('oui!effacer')
    attendre("!document.querySelector('#rt-suivi')")
    p.locator('#rt-adresse:not([open]) summary').or_(p.locator('#rt-lien')).first.click()
    p.fill('#rt-lien', 'https://exemple.invalid/coran/Un%20r%C3%A9citant.zip')
    # D'un ZIP aussi, on peut ne prendre que quelques sourates : un récitant entier se met en ligne par étapes.
    dit('D’un ZIP, l’atelier prendra tout')
    p.fill('#rt-lesquelles', 'cent')
    dit('Écris les numéros ainsi')
    p.fill('#rt-lesquelles', '113-114')
    dit('D’un ZIP, l’atelier prendra ces 2 sourates, si elles y sont')
    partout('un ZIP')
    toucher('lier')
    dit('À l’atelier', delai=15000)
    recues('couper', 1)
    demande, = (json.loads(re.search(r'<!-- turath (.*) -->', x['body'])[1]) for x in coran.lots.values())
    assert demande['sourates'] == [113, 114] and demande['son']['lien'].endswith('.zip'), demande
    p.locator('#rt-suivi:not([open]) summary').click()
    toucher('arme!effacer')
    toucher('oui!effacer')
    attendre("!document.querySelector('#rt-suivi')")
    assert not coran.lots
    p.locator('#rt-adresse:not([open]) summary').or_(p.locator('#rt-lien')).first.click()
    p.fill('#rt-lien', 'https://exemple.invalid/coran/Un%20r%C3%A9citant.zip')
    toucher('lier')
    dit('Un enregistrement à aller chercher', '#status')
    dit('Un récitant.zip', delai=15000)
    p.locator('#rt-suivi:not([open]) summary').click()
    toucher('arme!effacer')
    toucher('oui!effacer')
    attendre("!document.querySelector('#rt-suivi')")
    assert not coran.lots

    # Des fichiers choisis un par verset partent ensemble ; la machine les réunit, l'oreille les contrôle, et une seule coupe reste à entendre. Ceux qui portent le numéro d'une autre sourate sont laissés de côté.
    versets, entendu = F.separes([(k.replace('108:', '110:'), *x) for k, *x in F.sourate(108, basmala=False)] + F.sourate(113, basmala=False), M.BLANC)
    with p.expect_file_chooser() as choix:
        toucher('choisir')
    choix.value.set_files([dict(name=n + '.wav', mimeType='audio/wav', buffer=M.ffmpeg(w.tobytes(), '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', 'pipe:0', '-f', 'wav')) for n, w in versets])
    dit('8 versets', delai=20000)
    dit('À l’atelier', delai=20000)
    recues('couper', 1)
    envoi = list(coran.lots)
    assert machine() == (envoi, False)
    dit('a ouvert le ZIP', '#status')
    recues('couper', 1)
    lot, = coran.lots.values()
    assert json.loads(re.search(r'<!-- turath (.*) -->', lot['body'])[1])['fichier'] == 'Sourates 110 à 113'
    dit('À l’atelier')
    assert machine((M.D.onde(poser(la, next(x['octets'] for x in coran.pieces.values() if x['lot'] == lot['id']))), entendu)) == ([lot['id']], False)
    dit('1 coupe')
    dit('Ce fichier contient en fait la sourate 108', '#rt-remplacer')
    partout('un fichier à remplacer')
    vue('zip')
    p.evaluate("location.hash='recitations'")
    dit('1 coupe à écouter')
    assert list(coran.lots) == [lot['id']], 'le ZIP est parti, ses sourates restent'
    # La liste des récitants : chaque nom se lit sur une ligne ou deux, à côté de son médaillon, jamais lettre par lettre.
    etroits = p.evaluate("[...document.querySelectorAll('.rt-qui strong')].map(z=>[z.textContent,Math.round(z.getBoundingClientRect().width),Math.round(z.getBoundingClientRect().height)]).filter(([,l,h])=>l<110||h>80)")
    assert p.locator('.rt-qui strong').count() and not etroits, etroits
    vue('liste')
    partout('la liste des récitants')
    p.evaluate(f"location.hash='recitations/{v['id']}'")
    p.wait_for_selector('.rt-ajout')

    # La photo se retire du même endroit.
    toucher('arme!sans-photo')
    toucher('oui!sans-photo')
    recues('photo', 1)
    assert machine() == ([], True)
    dit('elle est retirée', '#status')
    attendre("!document.querySelector('.rt-un .rc-med img')")
    assert list(json.loads(lire('catalogue.json'))['photos']) == ['baset']

    # Retirer une sourate, puis tout.
    p.locator('#rt-retrait summary').click()
    p.fill('#rt-oter', '97')
    toucher('arme!retirer')
    vue('retirer')
    toucher('oui!retirer')
    dit('Retrait')
    recues('retirer', 1)
    assert machine() == ([], True)
    dit('1 sourate en ligne sur 114', delai=10000)
    assert json.loads(lire('catalogue.json'))['voix'][0]['ou'] == [[1, [112]]] and lire(f"{v['id']}/097001.mp3") is None
    pose(p)
    assert not erreurs, erreurs
    p.close()


def poser(la, b):
    f = la / 'verset.mp3'
    f.write_bytes(b)
    return f
