"""Essais de la page des participants dans un navigateur : prises simultanées, relais, coupures de réseau, serveur qui tarde ou refuse, noms, demandes, langues, écran TV.
Usage : python3 check_page.py [dossier de captures] [lecture|noms|demandes|ecrans]. Le serveur d'essai emploie le moteur de l'application (ou le SQL si KAMIL_PG est défini)."""
from pathlib import Path
import json
import re
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from controles import lisible  # noqa: E402

SITE = HERE.parents[2] / 'docs' / 'k'
PARTS = ('lecture', 'noms', 'demandes', 'ecrans')
PART = next((a for a in sys.argv[1:] if a in PARTS), '')
PORT = 8791 + (PARTS.index(PART) if PART else 0)
SHOTS = next((Path(a) for a in sys.argv[1:] if a != PART), None)
BOUNDS = json.loads((HERE / 'bornes.json').read_text())
RPC = re.search(r"fetch\(LOCAL\?'/api':'([^']+)'", (SITE / 'index.html').read_text(encoding='utf-8'))[1]
MARK = re.compile('\u00a0?۝[٠-٩]+')
CROWD = 'Beaucoup de monde, ou réseau lent. Votre demande repart toute seule, gardez la page ouverte.'


def ask(route, body=None):
    request = urllib.request.Request(f'http://127.0.0.1:{PORT}{route}', body, {'Content-Type': 'application/json'})
    return urllib.request.urlopen(request, timeout=10).read()


def api(action, **data):
    return json.loads(ask('/api', json.dumps({'p_action': action, 'p_data': data}).encode()))


def token(name):
    return str(name).ljust(24, '_')


def kamil(riwaya='h', mode='juz', goal=1, title='Kamil du Daara', starts=None, names=0, say=0):
    bounds = BOUNDS['hafs' if riwaya == 'h' else 'warsh']
    starts = starts or (bounds['rub'][::4] if mode == 'hizb' else bounds[mode])
    admin = token(f'org{time.time_ns()}')
    return api('new', admin=admin, t=title, r=riwaya, m=mode, s=starts, g=goal, i=names, av=say)['c'], admin, starts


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


def refuse(context, status):
    """Le serveur ne répond plus (0) ou répond qu'il refuse (429, trop de demandes) : seules les demandes de cette page sont touchées."""
    context.route('**/api', (lambda route: route.fulfill(status=status, body='')) if status else (lambda route: route.abort()))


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

            def phone(url, width=393, height=852, language='fr-FR', workers='block', online=False, refused=None):
                context = browser.new_context(viewport={'width': width, 'height': height}, locale=language, has_touch=True, is_mobile=True, service_workers=workers)
                if refused is not None:
                    refuse(context, refused)
                if online:
                    context.route(RPC, lambda route: route.fulfill(body=ask('/api', route.request.post_data_buffer), content_type='application/json',
                                                                  headers={'Access-Control-Allow-Origin': '*'}))
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
                page.goto(f'http://{"localhost" if online else "127.0.0.1"}:{PORT}/{url}')
                return page

            if PART in ('', 'lecture'):
                reading(browser, phone)
                opening(phone)
                full(phone)
                crowded(phone)
            if PART in ('', 'noms'):
                names(phone)
            if PART in ('', 'demandes'):
                requests(phone)
                honest(phone)
            if PART in ('', 'ecrans'):
                screens(browser, phone, errors)
            browser.close()
        assert not errors, errors[:5]
        print('PASS aucune erreur ni violation de la politique de sécurité')
    finally:
        server.kill()


def late(phone):
    """L'écriture arabe arrive après le texte et change la hauteur de la page. Le moteur de l'iPhone ne garde pas la place de lui-même : la page est mise dans le même cas, et rouvre pourtant au bon verset."""
    code = kamil()[0]
    page = phone(f'#{code}')
    page.wait_for_selector('.k-carte')
    page.evaluate("document.querySelector('[data-f=prendre]').click()")
    page.wait_for_selector('.kl-texte')
    page.evaluate("document.fonts.load('30px TC','\u0628')")
    a, n = page.evaluate("(()=>{const l=document.querySelectorAll('#texte [data-i]');return [+l[0].dataset.i,l.length]})()")
    want = a + n * 2 // 3
    page.evaluate("i=>document.querySelector(`[data-i=\"${i}\"]`).scrollIntoView({block:'center'})", want)
    page.wait_for_timeout(900)
    kept = page.evaluate("Object.values(localStorage).join().match(/\"pos\":\\{[^}]*\\}/)[0]")
    # La page est fermée, puis rouverte : un simple rechargement laisserait le navigateur remettre la place lui-même.
    held, address, context = [], page.url, page.context
    page.close()
    page = context.new_page()
    page.route('**/coran.woff2', lambda r: held.append(r))
    page.add_init_script("addEventListener('DOMContentLoaded',()=>{document.body.style.overflowAnchor='none'})")
    page.goto(address, wait_until='commit')
    page.wait_for_selector('.kl-texte')
    page.wait_for_timeout(400)
    assert held and not page.evaluate("document.fonts.check('30px TC','\u0628')")
    tall = page.evaluate('document.documentElement.scrollHeight')
    while held:
        held.pop().fallback()
    until(page, "document.fonts.check('30px TC','\u0628')")
    page.wait_for_timeout(1100)
    assert abs(page.evaluate('document.documentElement.scrollHeight') - tall) > 400
    box = page.evaluate("i=>{const r=document.querySelector(`[data-i=\"${i}\"]`).getBoundingClientRect();return [r.top,r.bottom,innerHeight]}", want)
    assert box[1] > 80 and box[0] < box[2] - 120, (want, box)
    assert page.evaluate("Object.values(localStorage).join().match(/\"pos\":\\{[^}]*\\}/)[0]") == kept, 'le repère a bougé tout seul'
    context.close()
    print('PASS réouverture au bon verset, même quand l’écriture arabe arrive en retard')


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
    # Le mot le plus long du Coran (4:75) fait 5,07 fois la hauteur des lettres : il tient sur une ligne à toutes les tailles, sur le plus petit des téléphones.
    ecran = winner.viewport_size
    winner.set_viewport_size(dict(width=320, height=ecran['height']))
    for _ in range(6):
        winner.click('.fe [data-f="t+"]')
        assert winner.evaluate("(()=>{const e=document.querySelector('.kl-texte');return e.clientWidth/parseFloat(getComputedStyle(e).fontSize)})()") > 5.1
    winner.set_viewport_size(ecran)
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
    # Un serveur très demandé refuse : le relais reste sur le téléphone, les autres demandes passent, et il part dès que possible.
    ask('/coupe?2')
    winner.click('[data-f=valider]')
    winner.wait_for_selector('.k-merci')
    winner.wait_for_timeout(700)
    assert '"file":[{"a":"back"' in winner.evaluate('JSON.stringify(Object.values(localStorage)).replaceAll(String.fromCharCode(92),"")')
    # Le téléphone a du réseau : la note parle du monde, pas d'une panne, et la pastille reste « En direct ».
    until(winner, "document.querySelector('#fil').textContent.includes('Beaucoup de monde, ou réseau lent')")
    assert 'Pas de réseau' not in winner.inner_text('#fil') and 'En direct' in winner.inner_text('#direct')
    assert (1852, 2029) not in KAMIL_PARTS(code)
    ask('/coupe?0')
    winner.evaluate("dispatchEvent(new Event('online'))")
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
    late(phone)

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
    d.locator('input[name=c]').press_sequentially(code[:3].lower() + ' ' + code[3:].lower())      # « abc def » : comme on le dicte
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


def opening(phone):
    """Ouverture : le serveur ne répond pas (0), ou répond qu'il refuse (429). Rien ne s'affiche d'abord ; après quatre à cinq secondes, une phrase et « Réessayer »."""
    code, admin, starts = kamil()
    for status, sentence in ((0, 'Pas de réseau. Nouvel essai…'), (429, CROWD)):
        page = phone(f'#{code}', 360, 740, refused=status)
        page.wait_for_selector('#patience')
        assert page.inner_text('#patience') == 'Khatm Kamil' and page.locator('[data-f=reessayer]').count() == 0
        # L'instant où le bouton paraît est noté dans la page elle-même, depuis son ouverture : jamais avant quatre secondes, et sans tarder (la marge couvre une machine de compilation chargée).
        page.evaluate("(f=>{f();new MutationObserver(f).observe(document.body,{childList:true,subtree:true})})(()=>{if(!window.paru&&document.querySelector('[data-f=reessayer]'))window.paru=performance.now()})")
        until(page, 'window.paru')
        assert 4000 <= page.evaluate('window.paru') <= 9000, page.evaluate('window.paru')
        assert page.inner_text('#patience p') == sentence, page.inner_text('#patience')
        assert page.inner_text('[data-f=reessayer]') == 'Réessayer' and page.locator('[data-f=donner]').count() == 0
        assert page.evaluate("document.querySelector('[data-f=reessayer]').getBoundingClientRect().height") >= 44
        capture(page, f'ouverture-{status}')
        if status:
            # La phrase dit vrai : sans rien toucher, la page s'ouvre quand le serveur répond de nouveau (les essais s'espacent de vingt secondes au plus).
            page.context.unroute('**/api')
            page.wait_for_selector('[data-f=donner]', timeout=22000)
        else:
            # « Réessayer » refait la demande tout de suite ; si rien ne répond encore, la page reprend son attente.
            with page.expect_request('**/api', timeout=2500):
                page.click('[data-f=reessayer]')
            assert page.inner_text('#patience') == 'Khatm Kamil'
            page.context.unroute('**/api')
            page.wait_for_selector('[data-f=donner]', timeout=12000)
        assert page.locator('#patience').count() == 0
        page.context.close()
    print('PASS ouverture qui dure : une phrase et « Réessayer », puis le Kamil s’ouvre')


def full(phone):
    """Toutes les parts sont prises : le trente et unième invité le lit d'abord ; son nom n'est demandé que lorsqu'une part se libère."""
    code, admin, starts = kamil(names=1)
    taken = [api('take', c=code, dev=token(f'plein{i}'), q='1', nom='Awa')['part'] for i in range(30)]
    late = phone(f'#{code}', 360, 740)
    late.wait_for_selector('#corps .k-note')
    assert 'Toutes les parts sont prises' in late.inner_text('#corps .k-note') and late.locator('#fqui').count() == 0
    assert late.evaluate("document.querySelector('#corps .k-note').getBoundingClientRect().bottom<=innerHeight"), 'la phrase se lit sans faire défiler'
    capture(late, 'complet')
    api('back', c=code, dev=token('plein20'), n=taken[20][0], a=taken[20][1])
    late.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    late.wait_for_selector('#fqui [name=nom]')
    assert late.locator('[data-f=donner]').count() == 1 and 'Toutes les parts sont prises' not in late.inner_text('#corps')
    print('PASS plus de part : la phrase d’abord, le nom seulement quand une part se libère')
    # La dernière part s'en va pendant que l'invité écrit son nom : la fiche ne lui est pas retirée des doigts, et ce qu'il a écrit reste.
    late.click('#fqui [name=nom]')
    late.keyboard.type('Mame Diarra')
    api('take', c=code, dev=token('plein30'), q='1', nom='Awa')
    late.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    late.wait_for_selector('#corps .k-note')
    assert 'Toutes les parts sont prises' in late.inner_text('#corps .k-note')
    assert late.locator('#fqui').count() == 1, 'la fiche du nom a disparu pendant la frappe'
    assert late.input_value('#fqui [name=nom]') == 'Mame Diarra' and late.evaluate('document.activeElement.name') == 'nom'
    # Le nom donné, la fiche s'en va ; la phrase reste.
    late.keyboard.press('Enter')
    until(late, "!document.querySelector('#fqui')")
    assert 'Toutes les parts sont prises' in late.inner_text('#corps .k-note')
    late.context.close()
    print('PASS dernière part prise pendant la frappe : la fiche reste, le nom écrit aussi')


def crowded(phone):
    """Le serveur répond, mais refuse (trop de demandes), ici après une première demande perdue en route :
    la page ne parle pas de réseau, reste « En direct », et refait la même demande toute seule."""
    code, admin, starts = kamil()
    sent = []

    def count(action):
        return [a for a, q in sent].count(action)

    def refusing(route):
        body = json.loads(route.request.post_data)
        sent.append((body['p_action'], body['p_data'].get('q')))
        if body['p_action'] == 'take' and count('take') == 1:
            route.abort()
        else:
            route.fulfill(status=429, body='')

    page = phone(f'#{code}', 360, 740)
    page.wait_for_selector('[data-f=donner]')
    page.context.route('**/api', refusing)
    page.click('[data-f=donner]')
    until(page, f"document.querySelector('#avis').textContent==={json.dumps(CROWD)}")
    assert 'on' in page.get_attribute('#avis', 'class')
    end = time.time() + 20
    while count('take') < 3 or count('state') < 2:
        assert time.time() < end, sent
        page.wait_for_timeout(100)
    assert len({q for a, q in sent if a == 'take'}) == 1, 'la même demande, avec le même jeton'
    assert 'En direct' in page.inner_text('#direct') and not any(x in page.inner_text('body') for x in ('Pas de réseau', 'Hors ligne')), page.inner_text('#direct')
    assert page.locator('.kl-texte').count() == 0 and '1' not in api('state', c=code)['rd'][0][2]
    capture(page, 'foule')
    page.context.unroute('**/api')
    # Après deux refus, l'essai suivant part 9 à 13,5 secondes plus tard : les essais s'espacent tant que le refus dure.
    page.wait_for_selector('.kl-texte', timeout=22000)
    page.wait_for_timeout(400)
    assert api('state', c=code)['rd'][0][2].count('1') == 1, 'une seule part pour une seule demande'
    page.context.close()
    print('PASS serveur qui refuse : dit comme tel, la demande repart seule et ne donne qu’une part')


def names(phone):
    """Le nom de chaque lecteur, l'appel de l'organisateur et la réponse."""
    code, admin, starts = kamil(names=2)
    api('edit', c=code, admin=admin, du=int(time.time() // 60) + 90)

    def follow():
        """Ce que voit l'organisateur : les lecteurs par numéro, les parts par premier verset."""
        r = api('state', c=code, admin=admin, w=2, p=0)
        return {g[0]: g for g in r['gens']}, {w[1]: w for w in r['who']}

    def wake(page):
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")

    # Toucher une part avant d'avoir écrit son nom : la fiche le demande, puis la part s'ouvre d'elle-même.
    a = phone(f'#{code}')
    a.wait_for_selector('#fqui')
    assert 'À terminer avant' in a.inner_text('#hero') and a.locator('.k-carte').count() > 3
    capture(a, 'nom', True)
    a.click('.k-carte[data-a="149"]')
    until(a, "document.activeElement.name==='nom'")
    assert a.inner_text('#fqui button') == 'Continuer et ouvrir ma part'
    for name, tel, message in (('', '', 'Écrivez votre nom'), ('A', '', 'Écrivez votre nom'), ('Aminata  Sow', '+221 77', 'semble incomplet')):
        a.fill('#fqui [name=nom]', name)
        a.fill('#fqui [name=tel]', tel)
        a.press('#fqui [name=nom]', 'Enter')
        until(a, f"document.querySelector('#avis').textContent.includes('{message}')")
    assert not follow()[0] and '1' not in api('state', c=code)['rd'][0][2]
    a.fill('#fqui [name=tel]', '+221 77 123 45 67')
    capture(a, 'nom-rempli')
    a.click('#fqui button')
    a.wait_for_selector('.kl-texte')
    assert 'Juz 2' in a.inner_text('.l-t') and 'À terminer avant' in a.inner_text('#etat')
    people, parts = follow()
    assert people[1][1:3] == ['Aminata Sow', '+221771234567'] and parts[149][3] == 'Aminata Sow' and parts[149][7] == 1
    # Personne d'autre ne voit un nom ni un numéro.
    b = phone(f'#{code}')
    b.wait_for_selector('#fqui')
    assert 'Aminata' not in b.inner_text('body') and 'Aminata' not in json.dumps(api('state', c=code, dev=token('curieux'))) and '77123' not in json.dumps(api('state', c=code))
    print('PASS nom demandé une fois, vérifié, vu du seul organisateur')

    # L'organisateur fait signe : la question s'ouvre, la réponse lui revient.
    api('call', c=code, admin=admin, qui=[1], mot='Nous finissons à la prière du Maghrib.')
    wake(a)
    a.wait_for_selector('#feuille.on')
    assert 'Maghrib' in a.inner_text('.fe') and a.locator('.fe button').count() == 3
    capture(a, 'signe')
    a.click('.fe [data-f=ae]')
    a.wait_for_timeout(500)
    assert follow()[0][1][6] == 1 and 'fait signe' not in a.inner_text('#etat')
    # Fermer la question ne la perd pas ; « Je ne pourrai pas finir » mène au dernier verset lu, et rend la suite.
    api('call', c=code, admin=admin, qui=[1])
    a.click('[data-f=retour]')
    a.wait_for_selector('.k-signe')
    assert 'Aminata Sow' in a.inner_text('.k-miennes').replace('\n', ' ') or 'AMINATA SOW' in a.inner_text('#fil').upper()
    capture(a, 'signe-page')
    a.click('.k-signe button')
    a.click('.fe [data-f=ap]')
    a.wait_for_selector('[data-f=valider]')
    a.wait_for_selector('#texte .lu')
    a.click('#texte [data-i="160"]')
    a.click('[data-f=valider]')
    a.wait_for_selector('.k-merci')
    a.wait_for_timeout(500)
    assert follow()[0][1][6] == 2 and KAMIL_PARTS(code)[(149, 160)] == 2 and a.locator('.k-signe').count() == 0
    # Une part confiée s'annonce ; terminer depuis la question vaut réponse.
    api('give', c=code, admin=admin, no=1, n=1, a=starts[4])
    wake(a)
    until(a, "document.querySelector('#avis').textContent.includes('vous confie une part')")
    assert 'Juz 5' in a.inner_text('.k-miennes')
    a.evaluate("localStorage.setItem('tk:'+location.hash.slice(1),JSON.stringify({...JSON.parse(localStorage['tk:'+location.hash.slice(1)]),sg:0}))")
    a.reload()
    a.wait_for_selector('.k-miennes')
    assert a.locator('#fqui').count() == 0, 'le nom reste connu'
    api('call', c=code, admin=admin, qui=[1])
    wake(a)
    a.wait_for_selector('#feuille.on')
    a.click('.fe [data-f=af]')
    a.wait_for_selector('.k-merci')
    a.wait_for_timeout(500)
    assert follow()[0][1][6] == 3 and follow()[1][starts[4]][2] == 2
    print('PASS appel, réponses, part confiée')

    # Sans réseau, le nom est gardé ; il arrive avec la part. Le nom se corrige dans les réglages.
    ask('/coupe?1')
    b.fill('#fqui [name=nom]', 'Moussa')
    b.click('.k-carte[data-a="1"]')
    b.click('#fqui button')
    until(b, "document.querySelector('#avis').textContent.includes('Pas de réseau')")
    ask('/coupe?0')
    b.evaluate("dispatchEvent(new Event('online'))")
    b.wait_for_timeout(400)
    b.click('.k-carte[data-a="1"]')
    b.wait_for_selector('.kl-texte')
    assert follow()[1][1][3] == 'Moussa' and follow()[0][2][2] == ''
    b.click('[data-f=reglages]')
    b.fill('.fe [name=nom]', '')
    b.click('.fe [data-f=ok]')
    assert b.locator('#feuille.on').count() == 1, 'un nom vide est refusé'
    b.fill('.fe [name=nom]', 'Moussa Diop')
    capture(b, 'nom-reglages')
    b.press('.fe [name=nom]', 'Enter')
    b.wait_for_timeout(500)
    assert follow()[1][1][3] == 'Moussa Diop'
    print('PASS nom sans réseau, puis corrigé')

    # Sans nom demandé : un numéro de lecteur. Demandé en cours de route : la fiche paraît, sans gêner la lecture.
    code, admin, starts = kamil()
    c = phone(f'#{code}')
    c.click('[data-f=donner]')
    c.wait_for_selector('.kl-texte')
    c.click('[data-f=retour]')
    c.wait_for_selector('.k-miennes')
    assert 'LECTEUR N° 1' in c.inner_text('#fil').upper() and c.locator('#fqui').count() == 0
    api('edit', c=code, admin=admin, i=1)
    wake(c)
    c.wait_for_selector('#fqui')
    assert c.locator('#fqui [name=tel]').count() == 0
    c.fill('#fqui [name=nom]', 'Khady')
    wake(c)
    c.wait_for_timeout(500)
    assert c.input_value('#fqui [name=nom]') == 'Khady', 'la saisie en cours ne bouge pas'
    c.click('#fqui button')
    c.wait_for_timeout(500)
    assert c.locator('#fqui').count() == 0 and follow()[0][1][1] == 'Khady'
    # Trois langues sur petit téléphone, téléphone demandé.
    code, admin, starts = kamil('w', 'hizb', names=2, title='Grand Kamil du Magal de Touba — Daara Khadimou Rassoul')
    for i, (language, width) in enumerate((('ar-MA', 320), ('en-GB', 320), ('fr-FR', 300), ('fr-FR', 820)), 1):
        page = phone(f'#{code}', width, 640 if width < 400 else 1180, language)
        page.wait_for_selector('#fqui')
        capture(page, f'nom-{language[:2]}-{width}', True)
        page.fill('#fqui [name=nom]', 'أمينة' if i == 1 else 'Aminata')
        page.click('.k-carte')
        page.click('#fqui button')
        page.wait_for_selector('.kl-texte')
        api('call', c=code, admin=admin, qui=[i], mot='السلام عليكم، أين وصلتم؟' if i == 1 else 'Une nouvelle de votre part, s’il vous plaît.')
        wake(page)
        page.wait_for_selector('#feuille.on')
        capture(page, f'signe-{language[:2]}-{width}')
        page.context.close()
    print('PASS numéro de lecteur, nom demandé en cours de route, trois langues')


def requests(phone):
    """L'organisateur valide chaque part : demander, attendre, annuler, être accepté ou refusé."""
    code, admin, starts = kamil(names=1, say=2)

    def wake(page):
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")

    def states():
        return api('state', c=code)['rd'][0][2]

    def answer(part, st, **more):
        """La réponse de l'organisateur : 1 accepte, 0 refuse."""
        assert api('mark', c=code, admin=admin, lot=[[1, starts[part - 1], 3]], st=st, **more)['nb'] == 1

    def ask_for(page, part):
        if page.locator(f'.k-carte[data-a="{starts[part - 1]}"]').count() == 0:
            page.click('[data-f=tout]')
        page.click(f'.k-carte[data-a="{starts[part - 1]}"]')

    a = phone(f'#{code}')
    a.wait_for_selector('#fqui')
    assert 'Demander une part libre' in a.inner_text('#corps') and 'Prendre' not in a.inner_text('#corps')
    ask_for(a, 2)
    until(a, "document.activeElement.name==='nom'")
    assert a.inner_text('#fqui button') == 'Continuer et envoyer ma demande'
    a.fill('#fqui [name=nom]', 'Moussa Diop')
    a.click('#fqui button')
    a.wait_for_selector('.k-dem')
    assert 'Juz 2' in a.inner_text('.k-dem') and 'En attente de l’accord' in a.inner_text('.k-dem') and a.locator('.kl-texte').count() == 0
    assert states()[1] == '3' and a.locator('#fqui').count() == 0
    a.wait_for_timeout(400)
    capture(a, 'demande')
    # Pour les autres, la part n'est plus libre.
    b = phone(f'#{code}')
    b.wait_for_selector('.k-carte')
    b.locator(f'[data-kg="{starts[1]}"]').evaluate('e=>e.click()')
    until(b, "document.querySelector('#avis').textContent==='Juz 2 : demandée'")
    # Annuler sa demande n'est pas un refus.
    a.click('[data-f=retirer]')
    until(a, "!document.querySelector('.k-dem')")
    a.wait_for_timeout(500)
    wake(a)
    a.wait_for_timeout(400)
    assert states()[1] == '0' and 'retenue' not in a.inner_text('#avis')
    print('PASS part demandée, réservée, puis demande annulée')

    # Acceptée : la part s'ouvre d'elle-même, avec son texte exact.
    ask_for(a, 3)
    a.wait_for_selector('.k-dem')
    answer(3, 1)
    wake(a)
    a.wait_for_selector('.kl-texte')
    # L'annonce s'efface au bout de cinq secondes : sur une machine lente, le texte de la part peut arriver après.
    assert 'a accepté' in a.text_content('#avis')
    assert [MARK.sub('', v).strip() for v in shown(a)] == [v.strip() for v in verses('h', starts[2], starts[3] - 1)]
    a.evaluate("document.querySelector('.l-fin').scrollIntoView()")
    a.click('[data-f=fini]')
    a.wait_for_selector('.k-merci')
    assert 'Demander une part libre' in a.inner_text('#corps')
    # Refusée avec un mot : il s'affiche, et la réponse revient à l'organisateur.
    ask_for(a, 4)
    a.wait_for_selector('.k-dem')
    answer(4, 0, mot='Prenez plutôt une autre part.')
    wake(a)
    a.wait_for_selector('#feuille.on')
    sheet = a.inner_text('.fe')
    assert 'n’a pas été retenue' in sheet and 'Prenez plutôt une autre part.' in sheet and a.locator('.fe button').count() == 1
    a.wait_for_timeout(700)
    assert 'on' not in (a.get_attribute('#avis', 'class') or '')  # rien ne couvre le mot de l'organisateur
    capture(a, 'refus')
    a.click('.fe [data-f=ae]')
    a.wait_for_timeout(500)
    assert api('state', c=code, admin=admin, w=2, p=0)['gens'][0][6] == 1 and a.locator('.k-dem').count() == 0 and states()[3] == '0'
    # Refusée sans un mot.
    ask_for(a, 5)
    a.wait_for_selector('.k-dem')
    answer(5, 0)
    wake(a)
    until(a, "document.querySelector('#avis').textContent.includes('n’a pas été retenue')")
    assert a.locator('.k-dem').count() == 0
    print('PASS demande acceptée, refusée avec un mot, refusée sans un mot')

    # Page fermée pendant l'attente : elle se rouvre sur la part accordée.
    ask_for(a, 6)
    a.wait_for_selector('.k-dem')
    a.goto('about:blank')
    answer(6, 1)
    a.goto(f'http://127.0.0.1:{PORT}/#{code}')
    a.wait_for_selector('.kl-texte')
    assert 'Juz 6' in a.inner_text('.l-t')
    # L'organisateur cesse de valider : la demande en attente est accordée.
    b.click('.k-carte >> nth=0')
    b.fill('#fqui [name=nom]', 'Awa')
    b.click('#fqui button')
    b.wait_for_selector('.k-dem')
    api('edit', c=code, admin=admin, av=0)
    wake(b)
    b.wait_for_selector('.kl-texte')
    print('PASS réponse reçue après fermeture, validation retirée par l’organisateur')

    # Arabe et anglais, sur le plus petit écran.
    code, admin, starts = kamil(say=2)
    for language, word in (('ar-SN', 'طلبك'), ('en-GB', 'Your request')):
        page = phone(f'#{code}', 360, 760, language)
        page.wait_for_selector('.k-carte')
        page.click('.k-carte >> nth=0')
        page.wait_for_selector('.k-dem')
        assert word in page.inner_text('.k-dem')
        page.wait_for_timeout(300)
        capture(page, f'demande-{language[:2]}')
        page.context.close()
    print('PASS demande en arabe et en anglais')


def honest(phone):
    """Ce que la page affirme est vrai : Kamil clos pendant une lecture, réseau lent, panne au moment de prendre, code mal tapé."""
    # L'organisateur clôt le Kamil pendant qu'une part se lit : la page le dit, et ne prétend pas que la lecture est comptée.
    code, admin, starts = kamil()
    page = phone(f'#{code}')
    page.locator('[data-f=prendre]').first.click()
    page.wait_for_selector('.v-lecture #texte [data-i]')
    api('close', c=code, admin=admin)
    until(page, "document.querySelector('footer').textContent.includes('a clos ce Kamil')", 40)
    assert 'à disposition' not in page.inner_text('footer'), page.inner_text('footer')
    capture(page, 'close-en-lisant')
    page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
    page.wait_for_timeout(150)
    page.click('[data-f=fini]')
    until(page, "document.querySelector('#app').className==='v-choix'&&document.querySelector('#corps').textContent.includes('a clos ce Kamil')")
    page.wait_for_timeout(600)
    assert 'comptée' not in page.inner_text('#app') and not page.locator('.k-merci').count(), page.inner_text('#app')
    page.context.close()

    # Réseau lent : tant que la réponse n'est pas venue, une seule phrase à la fois, et jamais « Pas de réseau ».
    code, admin, starts = kamil()
    page = phone(f'#{code}')
    page.locator('[data-f=prendre]').first.click()
    page.wait_for_selector('.v-lecture #texte [data-i]')
    page.evaluate("(f=>{window.fetch=(u,o)=>f(u,o).then(r=>new Promise(k=>setTimeout(()=>k(r),2500)))})(window.fetch.bind(window))")
    page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
    page.wait_for_timeout(150)
    page.click('[data-f=fini]')
    page.wait_for_selector('.k-merci')
    end = time.time() + 6
    while time.time() < end:
        said = page.evaluate("[...document.querySelectorAll('#fil .k-note,#fil .k-merci p')].map(e=>e.textContent)")
        assert len(said) == 1 and 'réseau' not in said[0].lower(), said
        page.wait_for_timeout(120)
    assert api('state', c=code, admin=admin)['rd'][0][2].count('2') == 1
    page.context.close()

    # Panne au moment de prendre une part : la page invite à réessayer, elle ne promet pas un essai qui ne viendra pas.
    code, admin, starts = kamil()
    page = phone(f'#{code}')
    page.wait_for_selector('.k-carte')
    refuse(page.context, 0)
    page.locator('[data-f=prendre]').first.click()
    until(page, "document.querySelector('#avis').textContent.includes('Pas de réseau')", 12)
    assert page.inner_text('#avis') == 'Pas de réseau. Réessayer', page.inner_text('#avis')
    page.context.close()

    # Un code mal tapé reçoit une réponse, et le bon code ouvre ensuite le Kamil.
    page = phone('')
    for typed in ('AB', code[:5], code[:5] + '0'):
        page.fill('input[name=c]', typed)
        page.click('#saisie button')
        until(page, "document.querySelector('#avis').textContent.includes('n’existe pas')")
        assert page.locator('input[name=c]').count() == 1
        page.evaluate("document.querySelector('#avis').textContent=''")
    page.fill('input[name=c]', code)
    page.click('#saisie button')
    page.wait_for_selector('.k-carte')
    page.context.close()
    print('PASS la page dit vrai : Kamil clos pendant la lecture, réseau lent, panne en prenant une part, code mal tapé')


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
    # Quand quelque chose ne va pas, l'écran TV l'écrit, et cela se lit de loin : jamais un écran vide.
    for width, height in ((1280, 720), (1920, 1080)):
        context = browser.new_context(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block')
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{PORT}/#ZZZZZZ/tv')
        until(page, "document.querySelector('.seul p')&&document.querySelector('.seul p').textContent.includes('n’existe pas')")
        lisible(page, '.seul', ('TV, code inconnu', width))
        capture(page, f'tv-inconnu-{width}')
        refuse(context, 0)
        page.goto('about:blank')
        page.goto(f'http://127.0.0.1:{PORT}/#{code}/tv')
        until(page, "document.querySelector('#patience')&&document.querySelector('#patience').textContent==='Pas de réseau. Nouvel essai…'", 15)
        lisible(page, '.seul', ('TV, sans réseau', width))
        capture(page, f'tv-coupee-{width}')
        context.unroute('**/api')
        page.wait_for_selector('.kt .kq', timeout=25000)
        context.close()
    print('PASS écran TV : code inconnu et réseau coupé sont écrits et lisibles, puis le Kamil revient')


def KAMIL_PARTS(code):
    state = api('state', c=code)
    out = {}
    for _, layout, status in state['rd']:
        cuts = (layout or state['s']) + [{'h': 6236, 'w': 6214}[state['r']] + 1]
        out.update({(cuts[i], cuts[i + 1] - 1): int(status[i]) for i in range(len(status))})
    return out


if __name__ == '__main__':
    main()
