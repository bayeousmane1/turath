"""Le Patrimoine Soufi dans la page livrée : filtres, recherche, vie d'un maître, œuvres, carte, lignées et sauvegarde.
Aucun appel réseau : toute la rubrique vit dans la page."""
import json

from controles import THEMES, attendre, lisible, poser_theme
from playwright.sync_api import expect

BAMBA = 'cheikh-ahmadou-bamba'


def check_patrimoine(browser, route, entry, width, height, capture):
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs, dehors = [], []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: dehors.append(r.url) if r.url.startswith('http') and not r.url.startswith('https://appassets.androidplatform.net/') else None)
    page.route('**/*', route)
    page.goto(entry + '#patrimoine')

    # L'accueil de la rubrique : une vie à la une, six autres, puis toutes.
    expect(page.locator('h1')).to_have_text('Patrimoine Soufi')
    expect(page.locator('.pt-une')).to_contain_text('Cheikh Ahmadou Bamba')
    assert page.locator('.pt-carte:visible').count() == 6
    capture(page, f'Patrimoine-{width}')
    page.locator('[data-pt=tout]').click()
    assert page.locator('.pt-carte:visible').count() == 11
    expect(page.locator('[data-pt=tout]')).to_have_attribute('aria-expanded', 'true')
    # Les images sont de vrais dessins, chargés.
    page.locator('.pt-carte').last.scroll_into_view_if_needed()
    attendre(page, "[...document.querySelectorAll('.pt-carte img')].slice(-3).every(x=>x.complete&&x.naturalWidth>0)")

    # Filtrer par région, par voie, par époque.
    page.locator('[data-pt="filtre:region:orient"]').click()
    expect(page.locator('.pt-compte')).to_have_text('4 maîtres')
    expect(page.locator('.pt-une')).to_have_count(0)
    page.locator('[data-pt="filtre:volet:voie"]').click()
    page.get_by_role('button', name='Tijâniyya', exact=True).click()
    expect(page.locator('.pt-compte')).to_have_text('3 maîtres')
    expect(page.locator('#pt-filtres .pt-note')).to_be_visible()
    capture(page, f'Patrimoine-voies-{width}')
    page.locator('[data-pt="filtre:tous:"]').click()
    expect(page.locator('.pt-une')).to_be_visible()

    # Chercher sans accents, par un titre arabe, et sans résultat.
    page.locator('[data-pt=champ]').click()
    champ = page.locator('#pt-mots')
    expect(champ).to_be_focused()
    champ.fill('ghazali')
    expect(page.locator('.pt-carte strong')).to_have_text(['Imam al-Ghazâlî'])
    champ.fill('مسالك الجنان')
    expect(page.locator('.pt-carte strong')).to_have_text(['Cheikh Ahmadou Bamba'])
    champ.fill('zzz')
    expect(page.locator('.pt-vide')).to_be_visible()
    page.locator('.pt-vide [data-pt="filtre:tous:"]').click()
    expect(champ).to_be_hidden()

    # La vie d'un maître : garder, chronologie, étapes lues.
    page.locator('.pt-une').click()
    expect(page.locator('h1')).to_have_text('Cheikh Ahmadou Bamba')
    expect(page.locator('.pt-frise li')).to_have_count(6)
    page.evaluate('scrollTo(0,0)')
    capture(page, f'Patrimoine-vie-{width}')
    garder = page.locator('[data-pt=garder]')
    garder.click()
    expect(garder).to_have_attribute('aria-pressed', 'true')
    page.locator('.pt-frise a').nth(3).click()
    expect(page).to_have_url(entry + f'#patrimoine/{BAMBA}/etapes/4')
    expect(page.locator('#pt-e4 h2')).to_be_focused()
    page.wait_for_timeout(250)
    assert abs(page.locator('#pt-e4').bounding_box()['y']) < height * .5
    capture(page, f'Patrimoine-etape-{width}')
    # Ouvrir l'étape 4 ne valide pas la troisième ; la lire jusqu'au bout la valide.
    lues = f"(JSON.parse(localStorage.getItem('turath.patrimoine.1')).lus['{BAMBA}']||[])"
    page.wait_for_timeout(1300)
    assert not page.evaluate(lues + '.includes(2)')
    page.locator('#pt-e4 .pt-fin').evaluate("x=>x.scrollIntoView({block:'center'})")
    attendre(page, "document.querySelector('#pt-marche').textContent.includes('sur 6 lues')")
    assert page.evaluate(lues + '.includes(3)')
    # Le lieu d'une étape ouvre la carte, sur la bonne escale.
    page.locator('#pt-e4 [data-pt^="etape:"]').click()
    expect(page.locator('#pt-t-lieux')).to_have_attribute('aria-selected', 'true')
    attendre(page, "document.querySelector('#pt-carte').dataset.pret==='1'")
    expect(page.locator('#pt-escale')).to_contain_text('Gabon')
    page.locator('[data-pt="escale:-1"]').click()
    expect(page.locator('#pt-escale strong')).to_contain_text('Touba')
    page.locator('.pt-carte-vive').scroll_into_view_if_needed()
    page.wait_for_timeout(900)
    capture(page, f'Patrimoine-lieux-{width}')
    # Retour : on revient à la vie, là où on l'avait laissée.
    page.go_back()
    expect(page.locator('#pt-t-vie')).to_have_attribute('aria-selected', 'true')
    expect(page.locator('.pt-frise .pt-vu')).not_to_have_count(0)

    # Au clavier, les onglets se parcourent avec les flèches.
    page.locator('#pt-t-vie').focus()
    page.keyboard.press('ArrowLeft')
    expect(page.locator('#pt-t-lieux')).to_be_focused()
    page.keyboard.press('ArrowLeft')
    expect(page.locator('#pt-t-oeuvres')).to_have_attribute('aria-selected', 'true')
    assert page.locator('.pt-livres article').count() >= 3
    page.evaluate('scrollTo(0,0)')
    capture(page, f'Patrimoine-oeuvres-{width}')
    # Une œuvre absente ouvre sa fiche, sans texte : rien n'est inventé. De là, « Ajouter le texte » sait de quelle œuvre il s'agit : le texte collé reçoit son titre et son maître.
    titre = page.locator('.pt-livres h3').first.inner_text()
    page.locator('.pt-lire').first.click()
    expect(page.locator('.oe-fiche h2')).to_have_text(titre)
    assert '#oeuvres/notice-' in page.url, page.url
    expect(page.locator('#oe-page')).to_contain_text('Le texte n’est pas fourni')
    page.locator('.oe-fiche a').click()
    expect(page.locator('.oe-depart .oe-ruban')).to_have_text(titre)
    page.locator('a[href$="/coller"]').click()
    page.fill('#oe-colle', 'الْوَلَدُ يَفْتَحُ الْبَابَ * يَكْتُبُ الدَّرْسَ')
    page.locator('[data-oe=apercu]').click()
    expect(page.locator('#oe-titre')).to_have_value(titre)
    expect(page.locator('#oe-maitre')).not_to_have_value('')

    # L'atlas : une ville, une voie, puis les lignées et les époques.
    page.goto(entry + '#patrimoine/atlas')
    attendre(page, "document.querySelector('#pt-carte').dataset.pret==='1'")
    page.wait_for_timeout(300)
    capture(page, f'Patrimoine-atlas-{width}')
    page.locator('.pt-epingle[data-lieu=tombouctou]').click()
    expect(page.locator('#pt-lieu h2')).to_contain_text('Tombouctou')
    page.locator('[data-pt="route:Tijâniyya"]').click()
    expect(page.locator('[data-pt="route:Tijâniyya"]')).to_have_attribute('aria-pressed', 'true')
    page.locator('#pt-t-lignee').click()
    expect(page.locator('.pt-chaines section').first).to_be_visible()
    capture(page, f'Patrimoine-lignees-{width}')
    page.locator('#pt-t-temps').click()
    expect(page.locator('.pt-temps a')).to_have_count(12)
    capture(page, f'Patrimoine-epoques-{width}')
    # Un lien vers un lieu précis l'ouvre directement ; les anciennes adresses y mènent aussi.
    page.goto(entry + '#patrimoine/atlas/touba')
    expect(page.locator('#pt-lieu h2')).to_have_text('Touba')
    page.goto(entry + '#people')
    expect(page).to_have_url(entry + '#patrimoine')
    expect(page.locator('.pt-reprise')).to_contain_text('Cheikh Ahmadou Bamba')
    page.locator('[data-pt=gardes]').click()
    expect(page.locator('.pt-carte strong')).to_have_text(['Cheikh Ahmadou Bamba'])

    # La recherche générale, les favoris, le portrait du jour et la sauvegarde connaissent la rubrique.
    page.goto(entry + '#trouver')
    page.locator('main input[type=search]').fill('Kaolack')
    expect(page.locator('main a[href="#patrimoine/cheikh-ibrahim-niass"]').first).to_be_visible()
    expect(page.locator('main a[href="#patrimoine/atlas/kaolack"]')).to_be_visible()
    page.goto(entry + '#carnet')
    expect(page.locator(f'main a[href="#patrimoine/{BAMBA}"]')).to_be_visible()
    page.goto(entry + '#home')
    expect(page.locator('.pt-jour')).to_be_visible()
    etat = json.loads(page.evaluate("localStorage.getItem('turath.patrimoine.1')"))
    assert BAMBA in etat['gardes'] and etat['lus'][BAMBA], etat

    # Un état abîmé n'empêche pas la rubrique de s'ouvrir.
    page.evaluate("localStorage.setItem('turath.patrimoine.1','{abîmé')")
    page.goto(entry + '#patrimoine')
    page.reload()
    expect(page.locator('.pt-une')).to_be_visible()

    # Chaque cible se touche sans peine et chaque texte se lit, dans les trois thèmes.
    for theme in THEMES:
        poser_theme(page, theme)
        for lien in ('#patrimoine', f'#patrimoine/{BAMBA}', f'#patrimoine/{BAMBA}/etapes', f'#patrimoine/{BAMBA}/oeuvres', f'#patrimoine/{BAMBA}/lieux',
                     '#patrimoine/atlas/tombouctou', '#patrimoine/atlas/lignee', '#patrimoine/atlas/epoques'):
            page.evaluate('h=>{location.hash=h}', lien)
            page.wait_for_timeout(150)
            lisible(page, '.pt', (theme, lien, width), '.pt-hero,.pt-carte-vive')
            if theme != 'ivory' and lien.endswith(('#patrimoine', 'tombouctou')):
                page.wait_for_timeout(700)
                capture(page, f"Patrimoine-{'atlas-' if 'atlas' in lien else ''}{theme}-{width}")
    assert not erreurs, erreurs
    assert not dehors, dehors
    page.close()
    print('PASS patrimoine soufi, vies, carte et lignées', width, flush=True)
