#!/usr/bin/env python3
"""Le site, ouvert comme par un visiteur : téléphone, tablette, ordinateur, sans JavaScript, dans un navigateur intégré.

    python3 server/site/check_site.py docs [captures]            les pages de docs/, servies comme en ligne
    python3 server/site/check_site.py <dossier public> [captures] le site public préparé par « construire.py --publication »

Rien ne sort sur le réseau : une demande vers un autre site fait échouer le contrôle."""
import http.server
import json
import os
import re
import subprocess
import sys
import threading
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent / 'android/web'), str(ICI.parent / 'client/essai')]
import edition  # noqa: E402
from petit import CODE, QUESTION, Petit  # noqa: E402

REGLAGES = json.loads((ICI / 'site.json').read_text(encoding='utf-8'))
CHEMIN = '/' + REGLAGES['adresse'].split('/', 3)[3]
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
WHATSAPP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.25'
ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
FENETRE = ANDROID.replace('; Pixel 9)', '; Pixel 9; wv)').replace('Chrome/', 'Version/4.0 Chrome/') + ' Instagram 407.0.0.0.0 Android'
ORDINATEUR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
DEHORS = ('https://github.com/', 'https://tanzil.net')
PAGES = ('', 'confidentialite/', 'mentions/', 'compte/', 'adresse-inconnue/plus-loin')
TAILLES = ((320, 640), (390, 844), (800, 1220), (1280, 800))
MESURES = """()=>{const v=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'},
 dans=e=>e.closest('p:not(.sortie),li,td,small');
 return{large:document.documentElement.scrollWidth,titre:document.title,lang:document.documentElement.lang,h1:document.querySelectorAll('h1').length,
  description:(document.querySelector('meta[name=description]')||{}).content||'',
  images:[...document.images].filter(i=>!i.hasAttribute('alt')||!i.getAttribute('width')||!i.getAttribute('height')).map(i=>i.src),
  petits:[...document.querySelectorAll('a[href],button,summary')].filter(e=>v(e)&&!dans(e)&&!e.classList.contains('saut')&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent.trim().slice(0,40)),
  liens:[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))}}"""


def serveur(dossier):
    """Le dossier est servi au même chemin qu'en ligne ; une adresse inconnue reçoit la page « introuvable », comme sur GitHub."""
    entier = (dossier / CHEMIN.strip('/')).is_dir()

    class Site(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, chemin):
            chemin = urlsplit(chemin).path
            if entier:
                return str(dossier / chemin.lstrip('/'))
            return str(dossier / chemin[len(CHEMIN):]) if chemin.startswith(CHEMIN) else str(dossier / '__hors-du-site__')

        def send_error(self, code, message=None, explain=None):
            if code != 404:
                return super().send_error(code, message, explain)
            page = (dossier / '404.html').read_bytes()
            self.send_response(404)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(page)))
            self.end_headers()
            self.wfile.write(page)

        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Site)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def ouvrir(navigateur, base, page, taille, agent=None, js=True, attendu=200, **plus):
    """Une page neuve ; le contrôle retient chaque erreur, chaque refus de la politique de sécurité et chaque octet reçu."""
    cx = navigateur.new_context(viewport=dict(width=taille[0], height=taille[1]), user_agent=agent or (IPHONE if taille[0] < 700 else ORDINATEUR), locale='fr-FR',
                                timezone_id='Africa/Dakar', java_script_enabled=js, is_mobile=taille[0] < 700, has_touch=taille[0] < 1000, service_workers='block', **plus)
    p = cx.new_page()
    vu = {'erreurs': [], 'dehors': [], 'poids': {}}

    def filtre(route):
        if not route.request.url.startswith(base):
            vu['dehors'].append(route.request.url)
            return route.abort()
        return route.continue_()
    cx.route('**/*', filtre)
    p.on('pageerror', lambda e: vu['erreurs'].append(str(e)))
    # Un fichier qui manque est une erreur : seule la page demandée peut l'être, quand on essaie une adresse inconnue. Le mode hors connexion est coupé par l'essai lui-même.
    p.on('console', lambda m: vu['erreurs'].append(m.text) if m.type in ('error', 'warning') and not (attendu == 404 and '404' in m.text)
         and m.text != 'Service Worker registration blocked by Playwright' else None)

    def recu(r):
        if r.status >= 400 and not (r.status == attendu and r.url == base + CHEMIN + page):
            vu['erreurs'].append(f'{r.status} {r.url}')
        try:
            vu['poids'][r.url] = r.request.sizes()['responseBodySize']
        except Exception:
            pass
    p.on('response', recu)
    r = p.goto(base + CHEMIN + page, wait_until='load')
    assert r.status == attendu, (page, r.status)
    p.wait_for_timeout(250)
    return cx, p, vu


def pages_du_site(dossier):
    return dossier / CHEMIN.strip('/') if (dossier / CHEMIN.strip('/')).is_dir() else dossier


def existe(dossier, base, page, lien):
    """Un lien interne mène à un fichier servi ; un lien externe est l'un de ceux prévus."""
    if lien.startswith(('mailto:', 'tel:')):
        return False
    u = urljoin(base + CHEMIN + page, lien)
    if not u.startswith(base):
        return u.startswith(DEHORS) or u == 'https://fr.liberapay.com/turath/'
    chemin = urlsplit(u).path
    if not chemin.startswith(CHEMIN):
        return False
    f = pages_du_site(dossier) / chemin[len(CHEMIN):]
    return (f / 'index.html').is_file() if chemin.endswith('/') else f.is_file()


def tete(dossier, nom='index.html'):
    """Ce que la page nomme sans l'afficher : icônes, et l'image que WhatsApp montre avec le lien. Un fichier oublié ne se verrait qu'une fois le lien envoyé."""
    site = pages_du_site(dossier)
    page = (site / nom).read_text(encoding='utf-8')
    for lien in re.findall(r'<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"', page):
        assert (site / nom).parent.joinpath(lien).is_file(), ('fichier nommé dans la tête, absent', nom, lien)
    assert all(re.search(rf'<meta property="og:{x}" content="[^"]{{8,}}">', page) for x in ('title', 'description', 'image:alt')), nom
    image = re.search(r'<meta property="og:image" content="([^"]+)">', page)[1]
    assert image.startswith(REGLAGES['adresse']), image
    f = site / image[len(REGLAGES['adresse']):]
    assert f.is_file() and f.stat().st_size < 300_000, ('image du lien partagé, absente ou trop lourde', image)
    octets = f.read_bytes()
    i = 2
    while octets[i] == 0xFF and octets[i + 1] not in (0xC0, 0xC1, 0xC2):   # JPEG : on avance de bloc en bloc jusqu'à celui qui donne la taille
        i += 2 + int.from_bytes(octets[i + 2:i + 4], 'big')
    taille = int.from_bytes(octets[i + 7:i + 9], 'big'), int.from_bytes(octets[i + 5:i + 7], 'big')
    assert octets[:2] == b'\xff\xd8' and taille == (1200, 630), (image, taille)


def controler(dossier, captures=None):
    dossier = Path(dossier).resolve()
    tete(dossier)
    tete(dossier, 't/index.html')
    edition.verifier(pages_du_site(dossier) / 'app')   # l'application est entière : chaque fichier a l'empreinte attendue
    s = serveur(dossier)
    base = f'http://127.0.0.1:{s.server_port}'
    photo = (lambda p, nom, **k: p.screenshot(path=str(captures / f'site-{nom}.png'), **k)) if captures else (lambda *a, **k: None)
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(**({'executable_path': os.environ['CHROMIUM']} if os.environ.get('CHROMIUM') else {}))
        for page in PAGES:
            attendu = 404 if 'inconnue' in page else 200
            for taille in TAILLES:
                for js in (True, False):
                    cx, p, vu = ouvrir(b, base, page, taille, js=js, attendu=attendu)
                    ou = (page, taille, 'avec' if js else 'sans')
                    if js:
                        m = p.evaluate(MESURES)
                        assert m['large'] <= taille[0], (ou, 'dépasse en largeur', m['large'])
                        assert m['lang'] == 'fr' and m['h1'] == 1 and m['titre'] and len(m['description']) > 20, (ou, m)
                        assert not m['images'], (ou, 'image sans texte ou sans taille', m['images'])
                        assert not m['petits'], (ou, 'trop petit pour le doigt', m['petits'])
                        perdus = [x for x in m['liens'] if not (x.startswith('#') or existe(dossier, base, page, x))]
                        assert not perdus, (ou, 'lien sans page', perdus)
                    else:   # tout se lit sans JavaScript : le titre et le chemin vers l'application se voient
                        assert p.locator('h1').first.is_visible() and p.locator('a[href*="app/"]:visible').count(), (ou, 'rien à lire ou rien à ouvrir')
                    assert not vu['erreurs'] and not vu['dehors'], (ou, vu['erreurs'], vu['dehors'])
                    if js and taille[0] in (390, 1280):
                        photo(p, (page.strip('/').replace('/', '-') or 'accueil') + f'-{taille[0]}', full_page=page != '')
                    cx.close()
        accueil(b, base, photo)
        ouvertes(b, base)
        suppression(b, base, photo)
        partage(b, base, photo)
        heures(b, base)
        b.close()
    s.shutdown()
    print(f'PASS site : {len(PAGES)} pages à {len(TAILLES)} tailles, avec et sans JavaScript ; accueil sur iPhone, dans WhatsApp, sur Android et sur ordinateur ; publication reçue par lien')


def accueil(b, base, photo):
    """Ce que l'accueil propose selon l'appareil. Le premier écran doit rester léger, et tout se lire sans attendre."""
    cx, p, vu = ouvrir(b, base, '', (390, 844))
    premier = sum(vu['poids'].values())
    assert premier < 350_000, (premier, vu['poids'])
    assert p.evaluate("document.documentElement.dataset.appareil") == 'iphone'
    bouton = p.locator('a[href="app/#installer"]:visible').first
    r = bouton.bounding_box()
    assert r and r['y'] + r['height'] <= 844 and r['height'] >= 48, ('le bouton principal se voit sans défiler', r)
    hauteur = p.evaluate('document.documentElement.scrollHeight')
    for y in range(0, hauteur, 700):
        p.evaluate(f'scrollTo(0,{y})')
        p.wait_for_timeout(60)
    p.wait_for_timeout(300)
    # Une image rangée plus loin dans une bande qui défile de côté se charge quand on y arrive : le contrôle y va.
    attente = "[...document.images].filter(i=>i.offsetParent&&!(i.complete&&i.naturalWidth))"
    for _ in range(12):
        if not p.evaluate("()=>{const i=" + attente + "[0];if(i)i.scrollIntoView({block:'center',inline:'center',behavior:'instant'});return !!i}"):
            break
        p.wait_for_timeout(250)
    assert p.evaluate(attente + '.map(i=>i.src)') == []
    tout = sum(vu['poids'].values())
    assert tout < 900_000, (tout, sorted(vu['poids'].items(), key=lambda x: -x[1])[:8])
    assert not vu['erreurs'] and not vu['dehors'], vu
    cx.close()

    # Dans WhatsApp, la page s'ouvre dans un navigateur qui ne sait pas installer : on le dit, et l'adresse se copie.
    cx, p, vu = ouvrir(b, base, '', (390, 844), agent=WHATSAPP)
    assert p.evaluate("document.documentElement.dataset.appareil") == 'iphone-integre'
    assert 'Safari' in p.evaluate("document.body.innerText")
    p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copie=t}}})")
    p.locator('[data-copier]:visible').first.click()
    p.wait_for_timeout(100)
    assert p.evaluate('window.__copie') == base + CHEMIN + 'app/#installer', p.evaluate('window.__copie')
    photo(p, 'whatsapp-390')
    cx.close()

    # Ajoutée par erreur à l'écran d'accueil, cette page ouvre l'application.
    cx = b.new_context(viewport=dict(width=390, height=844), user_agent=IPHONE, is_mobile=True, has_touch=True, service_workers='block')
    cx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
    p = cx.new_page()
    p.goto(base + CHEMIN)
    p.wait_for_url(base + CHEMIN + 'app/**', timeout=8000)
    cx.close()

    cx, p, vu = ouvrir(b, base, '', (412, 915), agent=ANDROID)
    assert p.evaluate("document.documentElement.dataset.appareil") == 'android'
    assert p.locator('a[href="app/#installer"]:visible').count() and 'Google Play' in p.evaluate("document.body.innerText")
    photo(p, 'android-412')
    cx.close()

    # Sur Android aussi, la fenêtre d'une autre application ne sait pas installer : l'adresse se copie, pour Chrome.
    cx, p, vu = ouvrir(b, base, '', (412, 915), agent=FENETRE)
    assert p.evaluate("[document.documentElement.dataset.appareil,'fenetre'in document.documentElement.dataset]") == ['android', True]
    assert not p.locator('a[href="app/#installer"]:visible').count() and 'ouvre cette page dans Chrome' in p.evaluate("document.body.innerText")
    p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copie=t}}})")
    for bouton in p.locator('[data-copier=Chrome]:visible').all():
        p.evaluate('window.__copie=null')
        bouton.click()
        p.wait_for_timeout(100)
        assert p.evaluate('window.__copie') == base + CHEMIN + 'app/#installer' and bouton.inner_text() == 'Copiée. Ouvre Chrome.', bouton.inner_text()
    photo(p, 'fenetre-412')
    cx.close()

    # Sur ordinateur, le QR Code mène le téléphone droit à l'installation. Il est lu dans l'image affichée, comme par un appareil photo.
    cx, p, vu = ouvrir(b, base, '', (1280, 800), device_scale_factor=2)
    assert p.evaluate("document.documentElement.dataset.appareil") == 'ordinateur'
    q = p.locator('[data-qr]:visible').first
    q.scroll_into_view_if_needed()
    p.wait_for_timeout(300)
    lire(q.screenshot())
    cx.close()

    # Animations refusées : plus rien ne bouge.
    cx, p, vu = ouvrir(b, base, '', (390, 844), reduced_motion='reduce')
    assert p.evaluate("document.getAnimations().filter(a=>a.playState==='running').length") == 0
    cx.close()


def serveur_de_turath():
    return re.search(r'"url":"(https://[a-z0-9]+\.supabase\.co)"', (ICI.parent / 'android/community-config.mjs').read_text(encoding='utf-8'))[1]


def partage(b, base, photo):
    """Une publication de Tawfeex reçue dans une conversation s'ouvre d'un toucher, sans compte ni application. Le serveur est joué : une seule publication, inventée pour l'essai."""
    petit, carte = Petit(), QUESTION

    def ouvrir_lien(suite, agent):
        cx = b.new_context(viewport=dict(width=390, height=844), user_agent=agent, locale='fr-FR', is_mobile=True, has_touch=True, service_workers='block')
        p, vu = cx.new_page(), {'dehors': [], 'erreurs': []}
        p.on('pageerror', lambda e: vu['erreurs'].append(str(e)))
        cx.route(lambda u: not u.startswith(base), lambda r: (vu['dehors'].append(r.request.url), petit.servir(r) if r.request.url.startswith(serveur_de_turath() + '/') else r.abort()))
        p.goto(base + CHEMIN + 't/' + suite)
        p.wait_for_url(base + CHEMIN + 'app/tawfeex/index.html*', timeout=15000)
        return cx, p, vu

    # Un réseau social ajoute sa propre marque à la fin du lien : la publication s'ouvre quand même.
    for suite in ('?' + CODE, '?' + CODE + '&fbclid=IwAR0essai', '?' + CODE + '=', '?p=' + CODE):
        cx, p, vu = ouvrir_lien(suite, WHATSAPP)
        # Le temps du glissement, le fil derrière porte le même titre : c'est la page de la publication qui compte.
        p.locator('#tawfeex .e-discussion').get_by_role('heading', name=carte['t']).wait_for(state='visible', timeout=15000)
        assert not vu['erreurs'] and all(u.startswith(serveur_de_turath() + '/rest/v1/') for u in vu['dehors']), (suite, vu)
        assert p.evaluate("[document.documentElement,...document.querySelectorAll('#tawfeex .ecran:not([hidden])')].every(e=>e.scrollWidth<=e.clientWidth)"), (suite, 'dépasse en largeur')
        if suite == '?' + CODE:
            p.locator('.autour').scroll_into_view_if_needed()
            photo(p, 'partage-390')
            p.get_by_role('button', name='Découvrir TURÂTH').click()
            p.wait_for_url(base + CHEMIN, timeout=15000)
        cx.close()

    # Sur Android, le bouton passe la main à l'application, et au site si elle n'est pas installée.
    cx, p, vu = ouvrir_lien('?' + CODE, ANDROID)
    p.locator('.autour').get_by_role('button', name='Ouvrir dans TURÂTH').wait_for(state='visible', timeout=15000)
    cx.close()

    # Un lien abîmé mène au fil, jamais à une page vide.
    for suite in ('', '?abc', '?' + CODE + 'Z'):
        cx, p, vu = ouvrir_lien(suite, IPHONE)
        p.locator('#tawfeex .e-fil').wait_for(state='visible', timeout=15000)
        assert '?' not in p.url and not vu['erreurs'], (suite, p.url, vu['erreurs'])
        cx.close()

    # Sans JavaScript, la page dit où elle mène.
    cx = b.new_context(viewport=dict(width=390, height=844), java_script_enabled=False, service_workers='block')
    p = cx.new_page()
    p.goto(base + CHEMIN + 't/?' + CODE)
    assert p.get_by_role('link', name='Ouvrir la publication').is_visible()
    photo(p, 'partage-sans-code-390')
    cx.close()


def ouvertes(b, base):
    """L'application et les trois pages des invités s'ouvrent, sans code et sans rien demander à un autre site."""
    for page, pret in (('app/', '#main h1,#main h2'), ('k/', '#app h1,#app h2'), ('d/', '#app h1,#app h2'), ('s/', '#app h1,#app h2')):
        cx, p, vu = ouvrir(b, base, page, (390, 844))
        p.locator(pret).first.wait_for(state='visible', timeout=15000)
        assert not vu['erreurs'] and not vu['dehors'], (page, vu['erreurs'], vu['dehors'])
        cx.close()


def suppression(b, base, photo):
    """Un compte se supprime sans installer l'application : la page l'explique, et la demande en ligne parle au serveur de TURÂTH, à lui seul."""
    serveur = serveur_de_turath()
    cx, p, vu = ouvrir(b, base, 'compte/', (390, 844))
    texte = p.locator('main').inner_text()
    for attendu in ('Depuis l’application', 'Sans l’application', 'Ce qui est supprimé', '30 jours', 'TURÂTH'):
        assert attendu in texte, attendu
    p.get_by_role('link', name='Demander la suppression en ligne').click()
    p.get_by_role('heading', name='Suppression de compte').wait_for(state='visible', timeout=15000)
    assert p.url == base + CHEMIN + 'compte/demande/', p.url
    assert not vu['erreurs'] and not vu['dehors'], (vu['erreurs'], vu['dehors'])   # rien n'est demandé au serveur avant la connexion
    assert p.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth")
    assert p.evaluate("[...document.querySelectorAll('button')].every(x=>!/Changer de serveur/.test(x.textContent))")
    assert p.get_by_role('button', name='Sans mot de passe : recevoir un code').is_visible()   # un compte ouvert avec Google ou Facebook n'a pas de mot de passe
    photo(p, 'compte-demande-390', full_page=True)
    # La connexion part vers le serveur de TURÂTH et nulle part ailleurs. L'essai coupe le réseau : la page le dit, sans se figer.
    p.get_by_label('Adresse e-mail').first.fill('essai@example.invalid')
    p.get_by_label('Mot de passe').first.fill('pas-un-vrai')
    p.get_by_role('button', name='Accéder à mes données').click()
    p.wait_for_timeout(1200)
    assert vu['dehors'] and all(u.startswith(serveur + '/auth/v1/') for u in vu['dehors']), vu['dehors']
    assert p.get_by_role('heading', name='Suppression de compte').is_visible()
    # Cette page ne sert qu'à cela : aucun chemin ne mène au fil, et aucun moyen de connexion qu'elle ne saurait pas finir n'est proposé.
    assert p.evaluate("[...document.querySelectorAll('button,a')].filter(x=>/Lire Tawfeex|Google|Facebook|Créer un compte|Retour à la connexion|Retour à Tawfeex/.test(x.textContent)).map(x=>x.textContent)") == []
    p.get_by_role('button', name='Sans mot de passe : recevoir un code').click()
    p.get_by_role('heading', name='Recevoir un code de connexion').wait_for(state='visible')
    p.get_by_role('button', name='Retour à la connexion').click()
    p.get_by_role('heading', name='Suppression de compte').wait_for(state='visible')
    # La flèche du haut ramène à la page qui explique la suppression.
    p.get_by_role('button', name='Retour', exact=True).click()
    p.wait_for_url(base + CHEMIN + 'compte/')
    cx.close()


APPLICATION = """
const P=require('./priere/coeur.js'),Q=require('./qibla/core.js'),l=Q.readPlaces(require('./qibla/lieux.json')),j=Date.UTC(...process.argv[1].split('-').map((x,i)=>i===1?x-1:+x))/864e5;
const heures=(nom,cc,j)=>{const x=Q.searchPlaces(l,nom).find(v=>v.cc===cc),e=P.net({lieu:{nom,cc,lat:x.lat,lon:x.lon,zone:x.zone}});return Object.fromEntries(P.lignes(e,j).map(x=>[x.cle,P.dire(e,x.t)]))};
const d=heures('Dakar','SN',j);
console.log(JSON.stringify([d.fajr,d.dhuhr,d.asr,d.maghrib,d.isha,heures('Dakar','SN',j+1).fajr,...[['Bergame','IT'],['Paris','FR'],['Barcelone','ES'],['Touba','SN'],['Dakar','SN'],['Harlem','US']].map(([n,c])=>heures(n,c,j).dhuhr)]))"""


def heures(b, base):
    """L'accueil suit la journée d'aujourd'hui à Dakar, et midi dans six villes : à une minute près, ce que dit l'application."""
    minutes = lambda h: int(h[:2]) * 60 + int(h[3:])
    for jour in ('2026-12-26', '2027-03-29', '2027-06-21', '2027-11-08'):   # l'heure d'été vient de commencer en Europe, puis de finir aux États-Unis
        attendu = json.loads(subprocess.run(['node', '-e', APPLICATION, jour], cwd=Path(__file__).resolve().parents[1] / 'android', check=True, capture_output=True, text=True).stdout)
        cx = b.new_context(viewport=dict(width=390, height=844), user_agent=IPHONE, locale='fr-FR', timezone_id='Europe/Paris', service_workers='block')
        p = cx.new_page()
        p.clock.install(time=jour + 'T12:00:00Z')
        p.goto(base + CHEMIN)
        p.clock.run_for(300)
        vu = p.evaluate("['.rang time','.villes td'].flatMap(s=>[...document.querySelectorAll(s)]).map(x=>x.textContent)")
        assert len(vu) == len(attendu) and all(abs(minutes(a) - minutes(c)) <= 1 for a, c in zip(vu, attendu)), (jour, vu, attendu)
        assert p.evaluate("[...document.querySelectorAll('time.du-jour')].map(x=>x.textContent)") == ['aujourd’hui'] * 2
        assert p.evaluate("[...document.querySelectorAll('.rang time')].every(x=>x.closest('[data-heure]').dataset.heure===x.textContent)")
        soir = p.evaluate("['#maghrib','#tawfeex','#isha'].map(x=>document.querySelector(x).dataset.heure)")
        assert soir == sorted(set(soir)) and len(soir) == 3, (jour, soir)   # la causerie se tient entre les deux prières du soir
        cx.close()


def lire(image):
    try:
        import cv2
        import numpy
    except ImportError:
        print('   (QR Code non relu : OpenCV absent)')
        return
    lu = cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(numpy.frombuffer(image, numpy.uint8), cv2.IMREAD_COLOR))[0]
    assert lu == REGLAGES['adresse'] + 'app/#installer', lu


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    controler(sys.argv[1], Path(sys.argv[2]) if len(sys.argv) == 3 else None)
