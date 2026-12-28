"""L'accueil d'une personne qui arrive : une phrase dit ce qu'est TURÂTH à la première visite seulement, les heures de prière se proposent tout en haut
tant que la ville n'est pas choisie, et les outils du dahira qui n'avaient pas de carte suivent celle du Khatm Kamil."""
from controles import THEMES, attendre, lisible, poser_theme

LA = "!!document.querySelector('.daily-hero')"
# L'ordre des blocs de l'accueil, de haut en bas.
ORDRE = "[...document.querySelectorAll('.t-home>*, .t-home>.t-dahira>*')].map(x=>x.className.split(' ')[0]+(x.getAttribute('href')||''))"
# Les points de séparation visibles de la ligne « Sourate · Verset · Juz » qui n'ont plus rien à leur droite sur leur ligne.
SEUL = "(()=>{const v=document.querySelector('.t-hero .t-verse'),r=document.createRange();r.selectNodeContents(v);const mots=[...r.getClientRects()].filter(b=>b.width>1);return [...v.querySelectorAll('span')].filter(e=>e.textContent==='·'&&e.getClientRects().length).map(e=>e.getBoundingClientRect()).filter(b=>!mots.some(m=>Math.abs(m.top-b.top)<b.height&&m.left>b.right-1)).map(b=>Math.round(b.left)+','+Math.round(b.top))})()"
DEBORDE = "(()=>{const l=innerWidth;return [...document.querySelectorAll('.t-home *')].filter(e=>{if(e.closest('svg'))return false;const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)}).map(e=>e.tagName+'.'+e.className).slice(0,4)})()"


def check_arrivee(browser, route, entry, width, height, capture):
    cx = browser.new_context(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    p = cx.new_page()
    p.set_default_timeout(6000)
    p.route('**/*', route)

    # ── Première visite : la phrase de bienvenue, puis l'invitation des heures de prière, avant le Coran ──
    p.goto(entry)
    attendre(p, LA)
    assert p.locator('.t-bienvenue').inner_text().startswith('Bienvenue. Le Coran avec son sens'), p.locator('.t-bienvenue').inner_text()
    ordre = p.evaluate(ORDRE)
    assert ordre.index('t-bienvenue') < ordre.index('pr-bandeau#prieres') < ordre.index('daily-hero'), ordre
    assert ordre.count('pr-bandeau#prieres') == 1, ordre
    # Les outils du dahira : juste sous la carte du Khatm Kamil, chacun avec sa phrase.
    i = ordre.index('km-raccourci#kamil')
    assert ordre[i + 1:i + 4] == ['t-dahira', 't-entry#seance', 't-entry#dollu'], ordre[i:i + 5]
    lus = p.evaluate("[...document.querySelectorAll('.t-dahira a')].map(a=>a.innerText.replace(/\\s+/g,' ').trim())")
    assert lus == ['Séance de dahira Le programme du soir, un seul QR Code pour tous', 'Mes Dollu et distribution Tes recueils à réciter, à partager avec ton cercle'], lus
    assert p.evaluate("[...document.querySelectorAll('.t-dahira a')].every(a=>a.getBoundingClientRect().height>=44)")
    # Tawfeex a sa carte à son nom, juste après : sur téléphone, la barre du haut n'en montre que l'icône.
    assert ordre[i + 4] == 't-tawfeex', ordre[i:i + 6]
    assert p.evaluate("[...document.querySelectorAll('.t-tawfeex a')].map(a=>[a.getAttribute('href'),a.innerText.replace(/\\s+/g,' ').trim(),a.getBoundingClientRect().height>=44])") == [
        ['/actions/circle', 'Tawfeex Questions, livres et partages de la communauté', True]]
    assert p.evaluate(DEBORDE) == [], p.evaluate(DEBORDE)
    # Sous le nom de la sourate, aucun point de séparation ne reste seul au bout d'une ligne.
    assert p.evaluate(SEUL) == [], p.evaluate(SEUL)
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '.t-bienvenue', f'accueil, bienvenue, thème {theme}')
        lisible(p, '.t-dahira', f'accueil, outils du dahira, thème {theme}')
        lisible(p, '.t-tawfeex', f'accueil, Tawfeex, thème {theme}', degrades=True)
    poser_theme(p, THEMES[0])
    capture(p, f'Accueil-arrivee-{width}')

    # Le temps de cette première visite, la phrase reste : on revient d'une rubrique, elle est toujours là.
    p.evaluate("location.hash='#seance'")
    attendre(p, "!document.querySelector('.daily-hero')")
    p.evaluate("location.hash='#home'")
    attendre(p, LA)
    assert p.locator('.t-bienvenue').count() == 1

    # ── Chaque outil mène à sa rubrique ──
    for cible in ('seance', 'dollu'):
        p.locator(f'.t-dahira a[href="#{cible}"]').click()
        attendre(p, f"location.hash.startsWith('#{cible}')&&!document.querySelector('.daily-hero')")
        if cible == 'seance':
            # Le petit message du bas s'écarte d'un appui, sans attendre qu'il parte de lui-même ; le suivant s'affiche normalement.
            for _ in range(2):
                p.fill('form[data-form=ouvrir] input', 'x')
                p.locator('form[data-form=ouvrir] button').click()
                attendre(p, "document.querySelector('#status').textContent.startsWith('Ce code n’a pas la bonne forme')")
                p.locator('#status').click()
                assert p.evaluate("document.querySelector('#status').textContent") == '' and not p.locator('#status').is_visible()
        p.evaluate("location.hash='#home'")
        attendre(p, LA)

    # ── Visites suivantes : plus de phrase ; le reste ne bouge pas ──
    p.reload()
    attendre(p, LA)
    assert p.locator('.t-bienvenue').count() == 0
    assert p.locator('.t-home>.pr-vierge').count() == 1 and p.locator('.t-dahira a').count() == 2

    # ── Une personne qui lisait déjà avant cette version : pas de bienvenue, même sans la marque de visite ──
    p.evaluate("location.hash='#quran/2:5'")
    attendre(p, "!document.querySelector('.daily-hero')&&!!document.querySelector('#main')&&location.hash==='#quran/2:5'")
    p.wait_for_timeout(400)
    p.evaluate("localStorage.removeItem('turath.accueil.vu')")
    p.evaluate("location.hash='#home'")
    attendre(p, LA)
    if p.evaluate("document.querySelector('.t-kicker').textContent") == 'Reprendre le Coran':
        p.reload()
        attendre(p, LA)
        assert p.locator('.t-bienvenue').count() == 0 and p.evaluate("localStorage.getItem('turath.accueil.vu')") == '1'
    else:
        raise AssertionError('la lecture commencée n’a pas été retenue')
    cx.close()
    print(f'PASS arrivée : bienvenue à la première visite, prière en haut, outils du dahira {width}')
