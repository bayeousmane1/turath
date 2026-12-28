"""La coque dans le navigateur : l'onglet que chaque écran allume dans la barre du bas, et le menu « Plus » sur un téléphone.
Le menu montre qu'il continue, se referme d'un toucher à côté ou du retour arrière d'Android, et laisse « Plus » seul allumé tant qu'il est ouvert."""
import time

from controles import attendre as patienter, pose

# Les onglets allumés par l'écran ouvert.
ALLUMES = "[...document.querySelectorAll('.mobile-nav [aria-current=page]')].map(a=>a.getAttribute('href'))"
# La barre du bas telle qu'on la voit : le fond et l'encre de chaque touche.
BARRE = """[...document.querySelectorAll('.mobile-nav a,.mobile-nav button')].map(e=>{const s=getComputedStyle(e);
  return {nom:e.textContent.trim(),fond:s.backgroundColor,encre:s.color,ici:e.getAttribute('aria-current')==='page'}})"""
# Le menu ouvert : ce qui reste à faire défiler, et les libellés dont une ligne de texte est traversée par son bord du bas.
MENU = """(()=>{const m=document.querySelector('#main-nav'),r=m.getBoundingClientRect(),bas=r.bottom-1;
  return {haut:r.top,bas,reste:m.scrollHeight-m.clientHeight,tete:document.querySelector('.workspace>.top').getBoundingClientRect().bottom,
    coupes:[...m.querySelectorAll('a span')].filter(e=>{const s=e.getBoundingClientRect();return s.height&&s.top<=bas-3&&s.bottom>=bas+3}).map(e=>e.textContent.trim())}})()"""
# Un point de la page, au-dessus du menu : sur un lien s'il y en a un à cet endroit, pour s'assurer qu'il n'est pas suivi.
A_COTE = """(()=>{const haut=document.querySelector('#main-nav').getBoundingClientRect().top,tete=document.querySelector('.workspace>.top').getBoundingClientRect().bottom;
  for(const a of document.querySelectorAll('main a[href^="#"]')){const r=a.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    if(r.width&&y>tete+4&&y<haut-8&&document.elementFromPoint(x,y)?.closest('a')===a)return [x,y]}
  return [innerWidth/2,(tete+haut)/2]})()"""
VIDE = 'rgba(0, 0, 0, 0)'


def check_coque(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    # Android prend pour lui les liens d'action (Cercle, PDF, audio) : la page ne les suit pas.
    p.route('**/actions/*', lambda r: r.abort('aborted'))
    p.set_default_timeout(8000)
    js = p.evaluate
    ouvert = lambda: js("document.body.classList.contains('nav-open')")
    plus = p.locator('#mobile-more')

    def attendre(condition, delai=8000):
        patienter(p, condition, delai)

    def aller(h):
        """Un écran ouvert par un lien : il s'ajoute à l'historique."""
        js(f"location.hash='{h}'")
        attendre(f"location.hash==='{h}'&&!!document.querySelector('main').children.length")

    def taille(largeur, hauteur):
        """L'écran change de taille : la page a le temps de s'en apercevoir avant le geste suivant."""
        p.set_viewport_size(dict(width=largeur, height=hauteur))
        attendre(f"innerWidth==={largeur}&&innerHeight==={hauteur}")
        js("new Promise(fin=>requestAnimationFrame(()=>requestAnimationFrame(()=>fin(1))))")

    def ouvrir():
        plus.click()
        attendre("document.body.classList.contains('nav-open')&&document.querySelector('#mobile-more').getAttribute('aria-expanded')==='true'")

    def ferme(ici):
        """Le menu est refermé, son pas d'historique rendu, et l'on est resté sur le même écran."""
        attendre("!document.body.classList.contains('nav-open')")
        pose(p)
        p.wait_for_timeout(150)
        la = [js('location.hash'), plus.get_attribute('aria-expanded'), js("!!(history.state||{}).menu"), ouvert()]
        assert la == [ici, 'false', False, False], (ici, la)

    p.goto(entry)
    attendre("!!document.querySelector('.daily-hero')")

    # ---- L'onglet allumé dit où l'on est ; un écran qui n'est rangé sous aucun onglet n'en allume aucun ----
    for h, onglets in (('#quran', ['#quran']), ('#quran/live-intelligent', ['#quran/live-intelligent']), ('#kamil', []), ('#seance', []), ('#prieres', []),
                       ('#patrimoine', ['#patrimoine'])):
        aller(h)
        assert js(ALLUMES) == onglets, (h, 'onglet allumé', js(ALLUMES))
    aller('#quran')
    if not plus.is_visible():
        # Écran large : le menu est une colonne toujours ouverte, sans barre du bas.
        assert not erreurs, erreurs
        p.close()
        print(f'PASS coque {width}x{height}', flush=True)
        return

    # ---- Menu ouvert : « Plus » seul est allumé, et l'on voit que la liste continue ----
    avant = js(BARRE)
    assert [x['nom'] for x in avant if x['fond'] != VIDE] == ['Coran'], avant
    ouvrir()
    barre = js(BARRE)
    onglets, bouton = [x for x in barre if x['nom'] != 'Plus'], [x for x in barre if x['nom'] == 'Plus']
    assert [x['nom'] for x in barre if x['fond'] != VIDE] == ['Plus'] and len({x['encre'] for x in onglets}) == 1 and len(bouton) == 1, ('seul « Plus » est allumé', barre)
    m = js(MENU)
    if width <= 400:
        assert m['reste'] > 40, ('sur un téléphone, le menu est plus long que sa fenêtre', m)
    capture(p, f'Menu-{width}')
    # Quelle que soit la hauteur de l'écran, le bord du bas tombe au milieu d'une ligne de texte : la suite se devine. Le menu reste sous l'en-tête.
    for moins in (0, 12, 24, 36, 48, 60):
        taille(width, height - moins)
        m = js(MENU)
        assert m['reste'] <= 1 or m['coupes'], ('le menu s’arrête net : rien ne montre qu’il continue', height - moins, m)
        assert m['haut'] >= m['tete'] - 1, ('le menu passe sur l’en-tête', height - moins, m)
    taille(width, height)
    # La fin de la liste se lit en entier, une fois le menu déroulé.
    fin = js("(()=>{const m=document.querySelector('#main-nav');m.scrollTop=1e5;const d=[...m.querySelectorAll('a')].filter(a=>a.offsetParent).at(-1).getBoundingClientRect();return [d.bottom,m.getBoundingClientRect().bottom]})()")
    assert fin[0] <= fin[1] - 1, ('la dernière rubrique se lit en entier', fin)
    js("document.querySelector('#main-nav').scrollTop=0")

    # ---- Un toucher à côté referme le menu, sans rien déclencher dessous ----
    js("window.__touches=0;document.querySelector('main').addEventListener('click',()=>window.__touches++)")
    x, y = js(A_COTE)
    p.touchscreen.tap(x, y)
    ferme('#quran')
    assert js('window.__touches') == 0, 'le toucher à côté n’atteint pas la page'
    assert [z['nom'] for z in js(BARRE) if z['fond'] != VIDE] == ['Coran'], 'menu refermé, l’onglet de l’écran se rallume'
    # Menu refermé, la page répond de nouveau.
    p.touchscreen.tap(x, y)
    attendre('window.__touches===1||location.hash!=="#quran"')
    aller('#patrimoine')
    aller('#quran')

    # ---- Le retour arrière d'Android referme le menu sans changer d'écran ; le suivant revient à l'écran d'avant ----
    ouvrir()
    p.go_back()
    ferme('#quran')
    p.go_back()
    attendre("location.hash==='#patrimoine'")
    aller('#quran')

    # ---- « Plus » touché de nouveau, puis la touche Échap : le menu se referme et rend son pas ----
    ouvrir()
    plus.click()
    ferme('#quran')
    ouvrir()
    p.keyboard.press('Escape')
    ferme('#quran')

    # ---- L'appareil tourné, l'écran devient large : le menu y est une colonne toujours visible, il n'a plus rien à tenir ni à refermer ----
    ouvrir()
    taille(1000, height)
    ferme('#quran')
    taille(width, height)

    # ---- L'onglet de l'écran où l'on est déjà : le menu se referme, et l'on y reste ----
    ouvrir()
    p.locator('.mobile-nav a[href="#quran"]').click()
    ferme('#quran')
    p.go_back()
    attendre("location.hash==='#patrimoine'")
    aller('#quran')

    # ---- Une rubrique du menu s'ouvre ; un seul retour ramène à l'écran d'où l'on venait, menu fermé ----
    ouvrir()
    p.locator('#main-nav a[href="#prieres"]').click()
    attendre("location.hash==='#prieres'&&!document.body.classList.contains('nav-open')")
    p.go_back()
    ferme('#quran')
    p.go_back()
    attendre("location.hash==='#patrimoine'")
    aller('#quran')

    # ---- Une action d'Android (ici le Cercle) : le menu se referme, son pas est rendu, et l'écran reste là pour le retour ----
    if p.locator('#main-nav a[href="/actions/circle"]').count():
        ouvrir()
        p.locator('#main-nav a[href="/actions/circle"]').click()
        ferme('#quran')
        p.go_back()
        attendre("location.hash==='#patrimoine'")

    # ---- Sur le site (server/play/site.py), « Le Cercle » est une vraie page, parfois longue à venir : le lien du menu y mène quand même, et le retour ramène à l'écran d'où l'on venait ----
    if p.locator('#main-nav a[href="/actions/circle"]').count():
        def lente(r):
            time.sleep(.7)
            r.fulfill(content_type='text/html', body='<!doctype html><html lang="fr"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Le Cercle</title><h1>Le Cercle</h1></html>')
        p.route('**/www/cercle/', lente)
        aller('#quran')
        ouvrir()
        # Le lien tel que le site le reçoit : une adresse de page, et non une action d'Android.
        js("document.querySelector('#main-nav a[href=\"/actions/circle\"]').setAttribute('href','./cercle/')")
        p.locator('#main-nav a[href="./cercle/"]').click()
        attendre("location.pathname.endsWith('/www/cercle/')&&document.title==='Le Cercle'")
        p.go_back()
        attendre("location.hash==='#quran'&&!!document.querySelector('main').children.length&&!document.body.classList.contains('nav-open')")
        p.go_back()
        attendre("location.hash==='#patrimoine'")

    # ---- Affichage agrandi : le bord du bas coupe encore une ligne de texte, quelle que soit la règle qui borne alors la hauteur du menu ----
    aller('#quran')
    for z in ('1.15', '1.3', '1.5'):
        js("z=>{const h=document.documentElement;h.classList.add('lv-zoom');h.style.setProperty('--lv-zoom',z)}", z)
        ouvrir()
        for moins in (0, 24, 48):
            taille(width, height - moins)
            m = js(MENU)
            assert m['reste'] <= 1 or m['coupes'], ('affichage agrandi : le menu s’arrête net, rien ne montre qu’il continue', z, height - moins, m)
        taille(width, height)
        plus.click()
        ferme('#quran')
    js("(()=>{const h=document.documentElement;h.classList.remove('lv-zoom');h.style.removeProperty('--lv-zoom')})()")
    assert not erreurs, erreurs
    p.close()
    print(f'PASS coque {width}x{height}', flush=True)
