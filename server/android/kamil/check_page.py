"""Essais de la page des participants dans un navigateur : prises simultanées, relais, coupures de réseau, langues, écran TV.
Usage : python3 check_page.py [dossier de captures] [lecture|ecrans]. Le serveur d'essai emploie le moteur de l'application (ou le SQL si KAMIL_PG est défini)."""
from pathlib import Path
import json
import re
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
PART = next((a for a in sys.argv[1:] if a in ('lecture', 'ecrans')), '')
PORT = 8792 if PART == 'ecrans' else 8791
SHOTS = next((Path(a) for a in sys.argv[1:] if a != PART), None)
BOUNDS = json.loads((HERE / 'bornes.json').read_text())
RPC = re.search(r"fetch\(LOCAL\?'/api':'([^']+)'", (SITE / 'index.html').read_text(encoding='utf-8'))[1]
MARK = re.compile('\u00a0?۝[٠-٩]+')


def ask(route, body=None):
    request = urllib.request.Request(f'http://127.0.0.1:{PORT}{route}', body, {'Content-Type': 'application/json'})
    return urllib.request.urlopen(request, timeout=10).read()


def api(action, **data):
    return json.loads(ask('/api', json.dumps({'p_action': action, 'p_data': data}).encode()))


def token(name):
    return str(name).ljust(24, '_')


def kamil(riwaya='h', mode='juz', goal=1, title='Kamil du Daara', starts=None):
    bounds = BOUNDS['hafs' if riwaya == 'h' else 'warsh']
    starts = starts or (bounds['rub'][::4] if mode == 'hizb' else bounds[mode])
    admin = token(f'org{time.time_ns()}')
    return api('new', admin=admin, t=title, r=riwaya, m=mode, s=starts, g=goal)['c'], admin, starts


def verses(riwaya, first, last):
    text = [v for i in range(1, 61) for v in (SITE / f't/{riwaya}{i:02}.txt').read_text(encoding='utf-8').splitlines()]
    return text[first - 1:last]


def shown(page):
    return page.evaluate("[...document.querySelectorAll('#texte [data-i]')].map(e=>e.textContent)")


def until(page, expression, seconds=9):
    """La politique de sécurité interdit eval : l'attente se fait ici plutôt que dans la page."""
    end = time.time() + seconds
    while not page.evaluate(expression):
        assert time.time() < end, expression
        page.wait_for_timeout(60)


def capture(page, name, full=False):
    # Sur téléphone, innerWidth s'élargit avec le contenu : la vraie limite est la largeur de l'écran.
    width, limit = page.evaluate('document.documentElement.scrollWidth'), page.viewport_size['width']
    if SHOTS:
        page.screenshot(path=SHOTS / f'k-{name}.png', full_page=full)
    assert width <= limit, f'{name} déborde : {width} > {limit}'
    unnamed = page.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.textContent.trim()&&!b.getAttribute('aria-label')).length")
    assert unnamed == 0, f'{name} : {unnamed} bouton sans nom'


def main():
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(['node', str(HERE / 'essai_serveur.cjs'), str(PORT)], stdout=subprocess.PIPE)
    server.stdout.readline()
    errors = []
    try:
        with sync_playwright() as play:
            browser = play.chromium.launch()

            def phone(url, width=393, height=852, language='fr-FR', workers='block', online=False):
                context = browser.new_context(viewport={'width': width, 'height': height}, locale=language, has_touch=True, is_mobile=True, service_workers=workers)
                if online:
                    context.route(RPC, lambda route: route.fulfill(body=ask('/api', route.request.post_data_buffer), content_type='application/json',
                                                                  headers={'Access-Control-Allow-Origin': '*'}))
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
                page.goto(f'http://{"localhost" if online else "127.0.0.1"}:{PORT}/{url}')
                return page

            if PART != 'ecrans':
                reading(browser, phone)
            if PART != 'lecture':
                screens(browser, phone, errors)
            browser.close()
        assert not errors, errors[:5]
        print('PASS aucune erreur ni violation de la politique de sécurité')
    finally:
        server.kill()


def reading(browser, phone):
    """Prendre, lire, valider, passer le relais, avec et sans réseau."""
    # Deux personnes appuient sur la même part au même instant : une seule l'obtient.
    code, admin, starts = kamil()
    a, b = phone(f'#{code}'), phone(f'#{code}')
    for page in (a, b):
        page.wait_for_selector('.k-carte')
    capture(a, 'choix')
    for page in (a, b):
        page.evaluate("document.querySelector('[data-f=prendre][data-a=\"1803\"]')||[...document.querySelectorAll('[data-f=tout]')].forEach(x=>x.click())")
    for page in (a, b):
        page.wait_for_selector('[data-f=prendre][data-a="1803"]')
    for page in (a, b):
        page.evaluate("document.querySelector('[data-f=prendre][data-a=\"1803\"]').click()")
    a.wait_for_timeout(900)
    readers = [p.locator('#gestes').count() for p in (a, b)]
    assert sorted(readers) == [0, 1], readers
    winner, loser = (a, b) if readers[0] else (b, a)
    assert 'vient d’être prise' in loser.inner_text('#avis')
    winner.wait_for_selector('.kl-texte')
    assert [MARK.sub('', v).strip() for v in shown(winner)] == [v.strip() for v in verses('h', 1803, 2029)]
    capture(winner, 'lecture')
    print('PASS part prise une seule fois, texte exact du juz 14')

    # Un appui dans la feuille d'une part ne la demande qu'une fois ; un double appui ne donne qu'une part.
    other = kamil()[0]
    one = phone(f'#{other}')
    one.wait_for_selector('.k-carte')
    one.locator('.kg-0').nth(4).evaluate('e=>e.click()')
    one.click('.fe .k-carte')
    one.wait_for_selector('.kl-texte')
    one.wait_for_timeout(400)
    assert one.locator('#avis.on').count() == 0 and sum(v == 1 for v in KAMIL_PARTS(other).values()) == 1
    two = phone(f'#{other}')
    two.wait_for_selector('[data-f=donner]')
    two.evaluate("(()=>{const b=document.querySelector('[data-f=donner]');b.click();b.click()})()")
    two.wait_for_selector('.kl-texte')
    two.wait_for_timeout(400)
    assert sum(v == 1 for v in KAMIL_PARTS(other).values()) == 2
    print('PASS un appui, une part, même en appuyant deux fois')

    # Coupure de réseau pendant la lecture : texte, tailles et validation restent disponibles.
    ask('/coupe?1')
    winner.click('[data-f=reglages]')
    winner.click('.fe [data-f="t+"]')
    winner.click('.fe [data-f=nuit]')
    capture(winner, 'reglages')
    winner.click('.fe [data-f=ok]')
    winner.click('[data-f=fini]')
    winner.click('.fe [data-f=oui]')
    winner.wait_for_selector('.k-merci')
    assert 'Pas de réseau' in winner.inner_text('#fil')
    capture(winner, 'horsligne')
    ask('/coupe?0')
    winner.evaluate("dispatchEvent(new Event('online'))")
    until(winner, "!document.querySelector('#fil').textContent.includes('Pas de réseau')")
    assert api('state', c=code)['rd'][0][2][13] == '2'
    # Erreur de geste : la lecture reprend.
    winner.click('[data-f=pasfini]')
    winner.wait_for_selector('.kl-texte')
    assert api('state', c=code)['rd'][0][2][13] == '1'
    print('PASS lecture et validation sans réseau, puis reprise')

    # Relais : la suite va à un autre lecteur, au verset près.
    winner.evaluate("document.querySelector('[data-i=\"1850\"]').scrollIntoView({block:'center'})")
    winner.wait_for_timeout(900)
    winner.click('[data-f=arret]')
    winner.evaluate("document.querySelector('[data-i=\"1851\"]').click()")
    assert '15:49' in winner.inner_text('#etat')
    capture(winner, 'arret')
    winner.click('[data-f=valider]')
    winner.wait_for_selector('.k-merci')
    until(winner, "document.querySelector('#fil').textContent.includes('proposée à un autre lecteur')")
    loser.reload()
    loser.wait_for_selector('.k-carte')
    if loser.locator('[data-f=tout]').count():
        loser.click('[data-f=tout]')
    loser.click('[data-f=prendre][data-a="1852"]')
    loser.wait_for_selector('.kl-texte')
    assert 'Juz 14 · suite' in loser.inner_text('.l-t') and MARK.sub('', shown(loser)[0]).strip() == verses('h', 1852, 1852)[0].strip()
    # L'organisateur libère la part d'un lecteur sans nouvelles ; s'il finit quand même, elle compte.
    api('mark', c=code, admin=admin, n=1, a=1852, st=0)
    loser.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    until(loser, "document.querySelector('#etat').textContent.includes('remis cette part')")
    loser.click('[data-f=fini]')
    loser.click('.fe [data-f=oui]')
    loser.wait_for_selector('.k-merci')
    loser.wait_for_timeout(500)
    assert KAMIL_PARTS(code)[(1852, 2029)] == 2
    print('PASS relais au verset près et part libérée puis terminée')

    # Fermeture du navigateur : hors connexion, la page se rouvre au même verset (service worker).
    code, admin, starts = kamil('w', 'hizb')
    c = phone(f'#{code}', online=True, workers='allow')
    c.wait_for_selector('.k-carte')
    c.click('.k-carte[data-a="1"]')
    c.wait_for_selector('.kl-texte')
    assert [MARK.sub('', v).strip() for v in shown(c)] == [v.strip() for v in verses('w', 1, starts[1] - 1)]
    c.evaluate("document.querySelector('[data-i=\"40\"]').scrollIntoView({block:'center'})")
    c.wait_for_timeout(900)
    c.evaluate('navigator.serviceWorker.ready.then(()=>1)')
    c.wait_for_timeout(300)
    ask('/coupe?1')
    c.context.unroute(RPC)
    c.context.route(RPC, lambda route: route.abort())
    c.reload()
    c.wait_for_selector('.kl-texte')
    c.wait_for_timeout(300)
    near = c.evaluate("+document.elementFromPoint(innerWidth/2,innerHeight/2).closest('[data-i]').dataset.i")
    assert abs(near - 40) <= 2, near
    capture(c, 'warsh')
    ask('/coupe?0')
    print('PASS réouverture hors connexion au même verset, texte Warsh exact')

    # Kamils en boucle, pause, clôture, code inconnu, billet imprimé.
    code, admin, starts = kamil(mode='manzil', goal=0, starts=[1, 670, 1365, 2030, 2933, 3789, 4631])
    for i in range(7):
        got = api('take', c=code, dev=token(f'x{i}'), q='1')['part']
        api('done', c=code, dev=token(f'x{i}'), n=got[0], a=got[1], b=got[2])
    d = phone(f'#{code.lower()}/2030')
    d.wait_for_selector('.k-carte')
    text = d.inner_text('#app')
    assert 'KAMIL N° 2' in text and '1 Kamil déjà terminé' in text and 'VOTRE BILLET' in text, text[:300]
    api('open', c=code, admin=admin, o=0)
    until(d, "document.querySelector('#corps').textContent.includes('en pause')")
    api('close', c=code, admin=admin)
    until(d, "document.querySelector('#corps').textContent.includes('a clos ce Kamil')")
    assert '7 lecteurs' in d.inner_text('#corps')
    d.goto('about:blank')
    d.goto(f'http://127.0.0.1:{PORT}/#ZZZZZZ')
    until(d, "document.body.textContent.includes('n’existe pas')")
    code, admin, starts = kamil(title='Kamil <b>de la</b> nuit "7"')
    d.fill('input[name=c]', code.lower())
    d.click('#saisie button')
    d.wait_for_selector('.k-carte')
    assert d.inner_text('h1') == 'Kamil <b>de la</b> nuit "7"'
    # Quinze appuis sur « Me donner une part libre » : quinze parts différentes.
    crowd = [phone(f'#{code}') for _ in range(5)]
    for page in crowd:
        page.wait_for_selector('[data-f=donner]')
    for page in crowd:
        page.evaluate("document.querySelector('[data-f=donner]').click()")
    for page in crowd:
        page.wait_for_selector('.kl-texte')
    assert len({p.inner_text('.l-t b') for p in crowd}) == 5
    print('PASS boucle, billet, pause, clôture, code saisi, titre protégé, parts distribuées')


def screens(browser, phone, errors):
    """Langues, tailles d'écran, découpages et mode TV."""
    # Trois langues, du petit téléphone à la tablette, dans tous les grands découpages.
    for riwaya, mode in (('h', 'sourate'), ('w', 'page'), ('h', 'rub'), ('w', 'thumn')):
        code, admin, starts = kamil(riwaya, mode, starts=[sum(BOUNDS['hafs']['counts'][:i]) + 1 for i in range(114)] if mode == 'sourate' else None,
                                    title='Grand Kamil du Magal de Touba — Daara Khadimou Rassoul')
        api('take', c=code, dev=token('q'), q='1', n=1, a=1)
        for language, width in (('ar-MA', 320), ('en-GB', 360), ('fr-FR', 820)):
            page = phone(f'#{code}', width, 640 if width < 400 else 1180, language)
            page.wait_for_selector('.k-carte')
            assert page.evaluate('document.documentElement.dir') == ('rtl' if language[:2] == 'ar' else 'ltr')
            capture(page, f'{mode}-{language[:2]}', True)
            page.locator('.kg-0,.kg-3').first.evaluate('e=>{e.scrollIntoView({block:"center"});e.click()}')
            page.wait_for_selector('.fe .k-carte')
            capture(page, f'{mode}-{language[:2]}-feuille')
            page.click('.fe .k-carte')
            page.wait_for_selector('.kl-texte')
            page.click('[data-f=arret]')
            capture(page, f'{mode}-{language[:2]}-lecture')
            page.click('[data-f=rien]')
            page.wait_for_selector('.k-merci')
            page.click('[data-f=voisin]')
            page.wait_for_selector('.kq')
            capture(page, f'{mode}-{language[:2]}-voisin')
            page.context.close()
    print('PASS trois langues, 320 à 820 px, sourates, pages, quarts et thumn')

    # Grande assemblée, très petit téléphone : « En direct · 140 » ne pousse rien hors de l'écran.
    code, admin, starts = kamil('h', 'hizb', goal=3, title='Grand Kamil du Magal de Touba — Daara Khadimou Rassoul')
    for i in range(140):
        api('state', c=code, dev=token(f'foule{i}'))
    for language, width in (('ar-MA', 300), ('en-GB', 300), ('fr-FR', 300), ('fr-FR', 360), ('fr-FR', 393)):
        page = phone(f'#{code}', width, 640, language)
        page.wait_for_selector('.k-carte')
        until(page, "/14\\d/.test(document.querySelector('#direct').textContent)")
        capture(page, f'foule-{language[:2]}-{width}', True)
        page.context.close()
    print('PASS 140 lecteurs en direct sur un écran de 300 px')

    # Écran TV : tout tient sans défiler, et la part terminée s'anime.
    for mode, starts in (('juz', None), ('manzil', [1, 670, 1365, 2030, 2933, 3789, 4631]), ('hizb', None), ('page', None)):
        code, admin, starts = kamil('h', mode, title='Grand Kamil du Magal de Touba — Daara Khadimou Rassoul', starts=starts)
        api('edit', c=code, admin=admin, note='Rassemblement sous la grande tente.')
        got = api('take', c=code, dev=token('tv'), q='1', n=1, a=starts[1])['part']
        for width, height in ((1280, 720), (1920, 1080), (1024, 600), (720, 1280)):
            context = browser.new_context(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block')
            page = context.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{PORT}/#{code}/tv')
            page.wait_for_selector('.kt .kq')
            sizes = page.evaluate('[document.documentElement.scrollHeight,innerHeight,document.querySelector(".kt-g").getBoundingClientRect().bottom,document.querySelector(".kt-qr").getBoundingClientRect().bottom,document.querySelector(".kt-qr").getBoundingClientRect().top-document.querySelector(".kt header").getBoundingClientRect().bottom]')
            if width > height:
                assert sizes[0] <= sizes[1] and sizes[2] <= height and sizes[3] <= height and sizes[4] >= 0, (mode, width, sizes)
            capture(page, f'tv-{mode}-{width}')
            if width == 1280 and mode == 'juz':
                api('done', c=code, dev=token('tv'), n=got[0], a=got[1], b=got[2])
                page.wait_for_selector('.kt .neuf')
            context.close()
    print('PASS écran TV en quatre tailles et quatre découpages')


def KAMIL_PARTS(code):
    state = api('state', c=code)
    out = {}
    for _, layout, status in state['rd']:
        cuts = (layout or state['s']) + [{'h': 6236, 'w': 6214}[state['r']] + 1]
        out.update({(cuts[i], cuts[i + 1] - 1): int(status[i]) for i in range(len(status))})
    return out


if __name__ == '__main__':
    main()
