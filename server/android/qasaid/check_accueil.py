"""L'invitation des qaṣâ’id sur l'accueil de l'application, dans la page réellement livrée : reprendre une qaṣîda au vers où l'on en est, ou entrer dans Le Fil.
Le site des voix est celui de check_qasaid.py, avec ses textes et ses sons d'essai."""
import json
import re

from playwright.sync_api import expect

from controles import THEMES, lisible, poser_theme
from qasaid.check_qasaid import BARQUE, JARDIN, JOUE, Site, ouvrir, patienter

CARTE = "document.querySelector('#qs-reprise:not([hidden]) .qs-inv')"
VERS_3 = 'وَالرِّيحُ تَمْشِي بَيْنَ الزُّهُورِ'


def check_accueil(browser, route, entry, width, height, capture):
    site = Site(True)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site)
    js, carte, jusque = page.evaluate, page.locator('#qs-reprise'), lambda c, delai=6000: patienter(page, c, delai)

    def aller(ou):
        js('h=>{location.hash=h}', ou)

    def vue(nom):
        carte.evaluate("z=>z.scrollIntoView({block:'center',behavior:'instant'})")
        page.wait_for_timeout(120)
        capture(page, f'Accueil-qasaid-{nom}-{width}')

    # ---- L'onglet n'a jamais servi : l'accueil n'annonce rien et ne demande rien au réseau ; le raccourci, lui, y mène ----
    page.goto(entry + '#home')
    expect(page.locator('.t-short a')).to_have_count(6)
    expect(carte).to_be_hidden()
    page.wait_for_timeout(300)
    assert not site.demandes, site.demandes
    # Le raccourci touché puis quitté avant que la liste arrive : la carte paraît d'elle-même, sur l'accueil déjà affiché.
    page.locator('.t-short a[href="#qasaid"]').click()
    aller('home')
    jusque(CARTE)

    # ---- Rien n'est commencé : la carte ouvre Le Fil, et le premier passage se dit ----
    expect(carte.locator('h2')).to_have_text('Qaṣâ’id des Cheikhs')
    expect(carte.locator('p')).to_have_text('2 qaṣâ’id à écouter et à suivre, vers par vers.')
    vue('neuve')
    carte.get_by_role('link', name='Le Fil : d’un passage à l’autre').click()
    jusque("location.hash==='#qasaid/fil'&&" + JOUE)
    # Le Fil a sa propre mémoire : passer par lui ne compte pas comme une qaṣîda commencée.
    aller('home')
    jusque(CARTE)
    expect(carte.locator('h2')).to_have_count(1)

    # ---- Une qaṣîda commencée : son vers, en arabe, et un toucher pour y revenir en grand ----
    aller(f'qasaid/{JARDIN}')
    page.locator('#qs-v3 .qs-touche').click()
    jusque(JOUE + "&&document.querySelector('.qs-actif')?.id==='qs-v3'")
    page.locator('#qs-page [data-qs=lire]').click()
    jusque('!' + JOUE)
    aller('home')
    expect(carte.locator(f'a[href="#qasaid/{JARDIN}"]')).to_contain_text('Le jardin au matin')
    expect(carte.locator('.qs-inv-vers b').first).to_have_text(VERS_3)
    expect(carte).to_contain_text('Vers 3 / 8')
    reprendre = carte.locator(f'[data-qs="plonger:{JARDIN}"]')
    expect(reprendre).to_have_text('Reprendre')
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '#qs-reprise', f'accueil-{theme}')
        if theme != 'ivory':
            vue(theme)
    poser_theme(page, 'ivory')
    vue('reprise')
    # En affichage agrandi, tout tient dans la carte, jusque sur un petit téléphone.
    for zoom in (1.3, 1.5):
        js('z=>localStorage.setItem("turath.affichage.1",JSON.stringify({zoom:z}))', zoom)
        page.reload()
        jusque(CARTE)
        lisible(page, '#qs-reprise', f'accueil-{zoom}')
        vue(f'agrandi-{zoom}')
    js("localStorage.removeItem('turath.affichage.1')")
    page.goto('about:blank')
    # Rouverte, l'application la montre tout de suite, sans relire la liste ni rien demander.
    avant = len(site.demandes)
    page.goto(entry + '#home')
    expect(carte.locator('.qs-inv-vers b').first).to_have_text(VERS_3)
    page.wait_for_timeout(200)
    assert len(site.demandes) == avant, site.demandes[avant:]
    reprendre.click()
    jusque(f"location.hash==='#qasaid/{JARDIN}/scene'&&{JOUE}")
    expect(page.locator('.qs-scene .qs-tableau[data-r=ici]')).to_contain_text('الزُّهُورِ')

    # ---- Pendant qu'on l'écoute, la carte suit la voix ----
    js('history.back()')
    jusque("location.hash==='#home'&&" + CARTE)
    expect(reprendre).to_have_text('Suivre en grand')
    expect(carte).to_contain_text('Vers 4 / 8', timeout=12000)
    expect(carte.locator('.qs-inv-vers b').first).not_to_have_text(VERS_3)
    reprendre.click()
    jusque(f"location.hash==='#qasaid/{JARDIN}/scene'&&{JOUE}")
    page.keyboard.press('Space')
    aller('home')

    # ---- Écoutée jusqu'au bout, elle propose de recommencer ; retirée du site, elle laisse la place à l'invitation ----
    js("""q=>{const m=JSON.parse(localStorage['turath.qasaid.1']);m.q[q].vers=7;localStorage['turath.qasaid.1']=JSON.stringify(m)}""", JARDIN)
    page.goto('about:blank')
    page.goto(entry + '#home')
    expect(reprendre).to_have_text('Recommencer')
    expect(carte).to_contain_text('Vers 8 / 8')
    expect(carte.locator('.qs-inv-vers')).to_have_count(0)  # le vers noté n'est plus celui où l'on en est : on n'en montre pas un autre
    jardin = next(q for q in json.loads(site.fichiers['catalogue.json'])['qasaid'] if q['id'] == JARDIN)
    site.republier(lambda c: c.update(qasaid=[q for q in c['qasaid'] if q['id'] == BARQUE], du='2099-01-01'))
    aller('qasaid')
    expect(page.locator('#qs-page .qs-une h2')).to_be_visible()
    js("localStorage.removeItem('turath.qasaid.vu');dispatchEvent(new Event('online'))")
    expect(page.locator('#qs-page .qs-une h2')).to_have_text('La barque du pêcheur')
    aller('home')
    expect(carte.locator('p')).to_have_text('Une qaṣîda à écouter et à suivre, vers par vers.')

    # ---- Deux qaṣâ’id paraissent : elles se voient dans la liste, se trient d'un toucher, et l'accueil le dit ; ouverte, une nouvelle ne l'est plus ----
    expect(page.locator('.qs-parues')).to_have_count(0)
    site.republier(lambda c: c.update(du='2099-01-02', qasaid=[*c['qasaid'], jardin, site.ordinaire('cheikh-ibrahim-niass', 1, 'La lettre d’essai')]))
    aller('qasaid')
    liste, geste = page.locator('#qs-liste'), lambda nom: page.locator(f'#qs-page [data-qs="{nom}"]')
    js("localStorage.removeItem('turath.qasaid.vu');dispatchEvent(new Event('online'))")
    expect(geste('neuves')).to_have_text(re.compile(r'^Nouvelles\s2$'))
    expect(liste.locator('.qs-neuve')).to_have_count(2)
    expect(liste.locator('strong').last).to_have_text('Le jardin au matin')  # l'étiquette ne se mêle pas au titre
    geste('neuves').click()
    expect(geste('neuves')).to_have_attribute('aria-pressed', 'true')
    expect(liste.locator('article')).to_have_count(2)
    expect(page.locator('#qs-page .qs-une')).to_have_count(0)
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '#qs-page', f'nouvelles-{theme}')
        capture(page, f'Qasaid-nouvelles-{theme}-{width}')
    poser_theme(page, 'ivory')
    aller('home')
    expect(page.locator('.qs-parues')).to_have_text('2 nouvelles qaṣâ’id')
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '#qs-reprise', f'accueil-nouvelles-{theme}')
    poser_theme(page, 'ivory')
    vue('nouvelles')
    page.locator('.qs-parues').click()
    jusque("location.hash==='#qasaid'")
    expect(geste('neuves')).to_have_attribute('aria-pressed', 'true')
    liste.locator(f'a[href="#qasaid/{JARDIN}"]').first.click()
    expect(page.locator('#qs-page .qs-console')).to_be_visible()
    aller('home')
    expect(page.locator('.qs-parues')).to_have_text('Une nouvelle qaṣîda')
    # L'application rouverte s'en souvient, sans rien demander.
    page.goto('about:blank')
    page.goto(entry + '#home')
    expect(page.locator('.qs-parues')).to_have_text('Une nouvelle qaṣîda')
    js("localStorage.removeItem('turath.qasaid.neuves')")
    # Ce qui a été noté peut être abîmé : l'accueil s'ouvre quand même.
    for faux in ('{', '[]', '7', json.dumps({'id': '<b>', 'titre': 3, 'n': 'x'}), json.dumps({'combien': 2, 'maitres': 'x'}), json.dumps({'combien': 1, 'maitres': [None, 4, '<i>']})):
        js("x=>{localStorage['turath.qasaid.ici']=x}", faux)
        page.goto('about:blank')
        page.goto(entry + '#home')
        expect(page.locator('.t-short a')).to_have_count(6)
    assert not js('window.__refus||[]').__len__(), js('window.__refus')
    assert not erreurs, erreurs
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()
