"""La page des invités dans un navigateur : deux lecteurs, un guide, des prises simultanées, une coupure de réseau.
Usage : python3 check_page.py [dossier de captures]. Le serveur d'essai applique les règles de coeur.js ; les textes sont de synthèse."""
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

SITE = HERE.parents[2] / 'docs' / 'd'
PORT = 8771
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
RPC = re.search(r"LOCAL\?'/api':'([^']+)'", (SITE / 'index.html').read_text(encoding='utf-8'))[1]
jeton = lambda nom: str(nom).ljust(24, '_')


def ask(route, body=None):
    request = urllib.request.Request(f'http://127.0.0.1:{PORT}{route}', body, {'Content-Type': 'application/json'})
    return urllib.request.urlopen(request, timeout=10).read()


def api(action, **data):
    return json.loads(ask('/api', json.dumps({'p_action': action, 'p_data': data}).encode()))


def until(page, expression, seconds=9):
    """La politique de sécurité interdit eval : l'attente se fait ici plutôt que dans la page."""
    end = time.time() + seconds
    while not page.evaluate(expression):
        assert time.time() < end, (expression, ' '.join(page.locator('body').inner_text().split())[:300])
        page.wait_for_timeout(60)


def capture(page, name):
    width, limit = page.evaluate('document.documentElement.scrollWidth'), page.viewport_size['width']
    if SHOTS:
        page.screenshot(path=SHOTS / f'dl-page-{name}.png')
    assert width <= limit, f'{name} déborde : {width} > {limit}'
    unnamed = page.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.textContent.trim()&&!b.getAttribute('aria-label')).length")
    assert unnamed == 0, f'{name} : {unnamed} bouton sans nom'


def main():
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(['node', str(HERE / 'essai/serveur.cjs'), str(PORT)], stdout=subprocess.PIPE)
    server.stdout.readline()
    errors = []
    try:
        with sync_playwright() as play:
            browser = play.chromium.launch()

            def phone(url, width=393, height=852, online=False):
                context = browser.new_context(viewport={'width': width, 'height': height}, locale='fr-FR', has_touch=width < 900, is_mobile=width < 900, service_workers='block')
                if online:
                    # La page servie hors de 127.0.0.1 appelle la vraie adresse : elle est jouée par le serveur d'essai.
                    def relais(route):
                        if route.request.method != 'POST':
                            return route.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'})
                        try:
                            corps = ask('/api', route.request.post_data_buffer)
                        except OSError:  # le serveur d'essai est « coupé »
                            return route.abort()
                        route.fulfill(body=corps, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
                    context.route(RPC, relais)
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
                page.goto(f'http://{"localhost" if online else "127.0.0.1"}:{PORT}/{url}')
                return page

            # Deux images de synthèse, faites par le navigateur lui-même.
            outil = browser.new_page()
            images = [outil.evaluate("""n=>{const c=document.createElement('canvas');c.width=300;c.height=460;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,300,460);
              x.fillStyle='#123';x.font='40px sans-serif';x.fillText('Page '+n,60,200);return c.toDataURL('image/jpeg',.8).split(',')[1]}""", n) for n in (1, 2, 3)]
            outil.close()
            repartition(phone, images)
            dollu(phone, images)
            browser.close()
        assert not errors, errors[:5]
        print('PASS page des invités : aucune erreur ni violation de la politique de sécurité')
    finally:
        server.kill()


def repartition(phone, images):
    """Prendre une partie, voir ce qui reste, lire le texte, avec et sans réseau."""
    admin = jeton('organisateur')
    code = api('new', admin=admin, k='q', t='Partage du cercle', textes=[{'id': 'aaaaaaaaaa', 't': 'La pluie <u>d’été</u>', 'n': 0, 'g': 4}, {'id': 'bbbbbbbbbb', 't': 'Le vent', 'n': 2, 'g': 3}])['c']
    for n in (1, 2):
        assert api('put', c=code, admin=admin, i='bbbbbbbbbb', n=n, k='i', b=images[n - 1])['ok'] == 1
    texte = lambda p, s: ' '.join(p.locator(s).first.inner_text().split())

    # Sans code, la page le demande ; un code faux ne mène nulle part.
    awa = phone('')
    awa.wait_for_selector('.pg-entree input')
    capture(awa, 'entree')
    lisible(awa, 'body', 'entrée')
    awa.fill('.pg-entree input', 'abc')
    awa.locator('.pg-entree button').tap()
    until(awa, "document.querySelector('#avis').textContent.includes('6 lettres ou chiffres')")
    awa.fill('.pg-entree input', '222222' if code != '222222' else '333333')
    awa.locator('.pg-entree button').tap()
    awa.wait_for_selector('.dl-fin-salle')
    assert 'Ce partage est terminé, ou le code est faux.' in texte(awa, '.dl-fin-salle')
    awa.locator('[data-dl="sortir"]').tap()
    awa.wait_for_selector('.pg-entree input')
    awa.fill('.pg-entree input', '')
    awa.locator('.pg-entree input').press_sequentially(code[:3].lower() + ' ' + code[3:].lower())      # « abc def » : comme on le dicte
    awa.locator('.pg-entree button').tap()
    awa.wait_for_selector('.dl-q')
    assert awa.title() == 'Partage du cercle' and '0 / 7 récitations' in texte(awa, '.dl-heros') and not awa.locator('#app u').count()
    assert not awa.locator('.dl-tous, [data-dl="objectif"], [data-dl="retirer"]').count(), 'un invité ne voit ni les noms ni les réglages'
    # Une adresse abîmée ramène à l'écran du code, avec une phrase : jamais une page vide.
    abimee = phone('#%E0%A4%A')
    abimee.wait_for_selector('.pg-entree input')
    assert 'Ce lien est incomplet. Écrivez le code' in texte(abimee, '.pg-entree')
    abimee.context.close()
    moussa = phone('#' + code, online=True)
    moussa.wait_for_selector('.dl-q')

    # Awa en prend 2 sur 4 ; Moussa voit ce qui reste sans rien toucher, puis en veut 3 : il n'en reste que 2.
    awa.locator('[data-dl="ouvrir"]').first.tap()
    awa.locator('[data-dl="plus"]').tap()
    assert '2 fois resteront libres pour les autres' in texte(awa, '.dl-prise')
    awa.fill('[data-nom]', 'Awa <s>N</s>')
    # Le nom écrit reste quand la fiche se redessine : en changeant le nombre, et quand une autre personne prend une part au même moment.
    awa.locator('[data-dl="moins"]').tap()
    awa.locator('[data-dl="plus"]').tap()
    assert awa.input_value('.dl-ouvert [data-nom]') == 'Awa <s>N</s>', awa.input_value('.dl-ouvert [data-nom]')
    assert api('take', c=code, dev=jeton('khady'), i='bbbbbbbbbb', x=1, nom='Khady')['ok'] == 1
    until(awa, "document.querySelector('.dl-heros').textContent.includes('1 prise')")
    assert awa.input_value('.dl-ouvert [data-nom]') == 'Awa <s>N</s>' and '1 prise sur 7' in awa.locator('.dl-barre').get_attribute('aria-label')
    capture(awa, 'prise')
    lisible(awa, 'body', 'prise')
    awa.locator('[data-dl="prendre"]').tap()
    until(awa, "document.querySelector('#avis').textContent.includes('C’est noté : 2 récitations pour vous.')")
    until(moussa, "document.querySelector('.dl-pastille').textContent.trim()==='2 / 4 libres'")
    moussa.locator('[data-dl="ouvrir"]').first.tap()
    moussa.locator('[data-dl="plus"]').tap()
    assert 'Vous prenez tout ce qui reste.' in texte(moussa, '.dl-prise') and moussa.locator('.dl-ouvert [data-dl="plus"]').is_disabled()
    # Une troisième personne passe juste avant lui.
    assert api('take', c=code, dev=jeton('fatou'), i='aaaaaaaaaa', x=1, nom='Fatou')['ok'] == 1
    moussa.locator('[data-dl="prendre"]').tap()
    until(moussa, "document.querySelector('#avis').textContent.includes('Il n’en reste que 1. Choisissez-en une.')")
    until(moussa, "document.querySelector('.dl-pastille').textContent.trim()==='1 / 4 libre'")
    moussa.locator('[data-dl="prendre"]').tap()
    until(moussa, "document.querySelector('.dl-pastille').textContent.trim()==='Tout est pris'")
    until(awa, "document.querySelector('.dl-pastille').textContent.trim()==='Tout est pris'")
    vu = api('get', c=code, admin=admin)['textes'][0]
    assert vu['pris'] == 4 and sorted((x['nom'], x['x']) for x in vu['tous']) == [('', 1), ('Awa <s>N</s>', 2), ('Fatou', 1)], vu

    # Awa récite, corrige, puis rend ce qu'elle ne fera pas : c'est de nouveau libre pour les autres.
    awa.locator('.dl-ouvert [data-dl="fait"]').tap()
    until(awa, "document.querySelector('.dl-heros').textContent.includes('1 / 7 récitations')")
    awa.locator('.dl-ouvert [data-dl="rendre"]').tap()
    until(awa, "document.querySelector('.dl-pastille').textContent.trim()==='1 / 4 libre'")
    until(moussa, "document.querySelector('.dl-pastille').textContent.trim()==='1 / 4 libre'")
    capture(awa, 'part')
    # Sans réseau, le geste est refusé clairement, et rien n'est perdu au retour.
    ask('/coupe?1')
    awa.locator('.dl-ouvert [data-dl="defaire"]').tap()
    until(awa, "document.querySelector('#avis').textContent.includes('Pas de connexion')")
    # Les chiffres affichés ne sont plus à jour : l'écran le dit, et la phrase s'en va avec le retour du réseau.
    until(awa, "/Réseau coupé/.test((document.querySelector('.dl-salle .dl-note')||{textContent:''}).textContent)", 15)
    assert awa.locator('.dl-heros .dl-badge').first.inner_text().lower() == 'réseau coupé', 'le badge ne dit pas « en direct » sans réseau'
    capture(awa, 'coupee')
    lisible(awa, 'body', 'réseau coupé')
    ask('/coupe?0')
    until(awa, "!document.querySelector('.dl-salle .dl-note')", 15)
    assert awa.locator('.dl-heros .dl-badge').first.inner_text().lower() == 'distribution en direct'
    until(awa, "document.querySelector('.dl-heros').textContent.includes('1 / 7 récitations')")
    # Le texte se lit depuis la répartition ; la page rouverte retrouve ses parts.
    awa.locator('[data-dl="ouvrir"]').nth(1).tap()
    awa.locator('.dl-ouvert [data-dl="lire"]').tap()
    awa.wait_for_selector('.dl-lecteur img')
    until(awa, "document.querySelector('.dl-lecteur img').naturalWidth===300")
    capture(awa, 'lecture')
    awa.locator('[data-l="apres"]').tap()
    until(awa, "document.querySelector('#dl-l-sous').textContent.includes('Page 2 / 2')")
    awa.locator('[data-l="quitter"]').tap()
    awa.wait_for_selector('.dl-q')
    awa.reload()
    awa.wait_for_selector('.dl-q')
    awa.locator('[data-dl="ouvrir"]').first.tap()
    assert 'Votre part : 1 / 1' in texte(awa, '.dl-ouvert .dl-mien'), texte(awa, '.dl-ouvert')
    # L'organisateur termine : chacun en est averti.
    api('close', c=code, admin=admin)
    until(awa, "!!document.querySelector('.dl-fin-salle')", 12)
    for p in (awa, moussa):
        p.context.close()
    print('PASS répartition : prises partielles, course, reprise après coupure')


def dollu(phone, images):
    """Suivre la page du guide, s'en détacher, la rejoindre ; grand écran et vieux lien."""
    admin = jeton('guide')
    code = api('new', admin=admin, k='d', t='Recueil du jeudi', textes=[{'id': 'cccccccccc', 't': 'Le jardin', 'n': 3, 'g': 0}, {'id': 'dddddddddd', 't': 'Le fleuve', 'n': 2, 'g': 0}])['c']
    for n in (1, 2):
        api('put', c=code, admin=admin, i='cccccccccc', n=n, k='i', b=images[n - 1])
    api('put', c=code, admin=admin, i='dddddddddd', n=1, k='x', b=json.dumps(['Vers 1 du fleuve', 'Vers <b>2</b> du fleuve']))
    api('turn', c=code, admin=admin, page=2, suivre=1)
    p = phone('#' + code, online=True)
    p.wait_for_selector('.dl-lecteur img')
    until(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 2 / 5')")
    assert p.title() == 'Recueil du jeudi' and 'vous suivez la page du guide' in p.locator('#dl-l-bande').inner_text()
    capture(p, 'suivi')
    # Le guide tourne : la page suit. Une page pas encore envoyée le dit, puis arrive.
    api('turn', c=code, admin=admin, page=4)
    until(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 4 / 5')&&!!document.querySelector('.dl-l-texte')")
    assert p.locator('.dl-l-texte p').all_inner_texts() == ['Vers 1 du fleuve', 'Vers <b>2</b> du fleuve'] and not p.locator('.dl-l-texte b').count()
    api('turn', c=code, admin=admin, page=3)
    until(p, "!!document.querySelector('.dl-l-attente')")
    assert 'pas encore arrivée' in p.locator('.dl-l-attente').inner_text()
    api('put', c=code, admin=admin, i='cccccccccc', n=3, k='i', b=images[2])
    p.locator('[data-l="encore"]').tap()
    p.wait_for_selector('.dl-lecteur img')
    # Le lecteur feuillette seul : il garde sa page, et un bouton le ramène au guide.
    p.locator('[data-l="avant"]').tap()
    until(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 2 / 5')&&!!document.querySelector('[data-l=revenir]')")
    api('turn', c=code, admin=admin, page=5)
    until(p, "document.querySelector('#dl-l-bande').textContent.includes('Le guide est à la page 5')")
    assert 'Page 2 / 5' in p.locator('#dl-l-sous').inner_text()
    capture(p, 'detache')
    p.locator('[data-l="revenir"]').tap()
    until(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 5 / 5')")
    # Le réseau tombe : la page ne prétend plus suivre le guide, puis le suit de nouveau d'elle-même.
    ask('/coupe?1')
    until(p, "document.querySelector('#dl-l-bande').textContent==='Réseau coupé · les pages du guide reprendront toutes seules'", 15)
    capture(p, 'suivi-coupe')
    lisible(p, 'body', 'suivi coupé')
    ask('/coupe?0')
    until(p, "document.querySelector('#dl-l-bande').textContent.includes('En direct')", 15)
    # Le guide coupe le suivi : chacun lit à son rythme, sans bandeau.
    api('turn', c=code, admin=admin, suivre=0)
    until(p, "document.querySelector('#dl-l-bande').hidden")
    p.locator('[data-l="nuit"]').tap()
    assert 'dl-nuit' in p.locator('.dl-lecteur').get_attribute('class')
    # Sur grand écran, au clavier.
    g = phone('#' + code, 1280, 800)
    g.wait_for_selector('.dl-lecteur')
    until(g, "document.querySelector('#dl-l-sous').textContent.includes('Page 5 / 5')")
    g.keyboard.press('ArrowLeft')
    until(g, "document.querySelector('#dl-l-sous').textContent.includes('Page 4 / 5')")
    capture(g, 'grand')
    assert api('get', c=code, admin=admin)['la'] == 2
    api('close', c=code, admin=admin)
    until(p, "!!document.querySelector('.dl-fin-salle')", 12)
    assert 'Ce partage est terminé' in p.locator('.dl-fin-salle').inner_text()
    capture(p, 'fin')
    for x in (p, g):
        x.context.close()
    print('PASS Dollu partagé : suivi du guide, détachement, retour, page en attente')


if __name__ == '__main__':
    main()
