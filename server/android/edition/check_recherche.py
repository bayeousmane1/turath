"""La recherche générale dans la page réellement livrée : les résultats juste sous le champ, les noms de sourates écrits de plusieurs
façons, le mot et les résultats retrouvés au retour arrière, la phrase quand rien n'est trouvé. Rien n'est enregistré, rien ne sort."""
import json

from controles import THEMES, attendre, lisible, poser_theme

INTROUVABLE = 'zzzqx'
VIDE = 'Aucun résultat. Essaie : Ya-Sin, patience, Touba. Tu peux aussi écrire le numéro de la sourate et du verset, comme 2:255.'
# Ce que l'on tape, et le résultat qui doit venir en premier.
SOURATES = [('yasin', '36:1'), ('yassine', '36:1'), ('yaseen', '36:1'), ('yacine', '36:1'), ('alfatiha', '1:1'), ('fatiha', '1:1'), ('baqara', '2:1'), ('ikhlas', '112:1'), ('sourate ar-rahmane', '55:1')]
VERSETS = [('ayat al kursi', '2:255'), ('2:255', '2:255'), ('٢:٢٥٥', '2:255')]
MESURE = """(()=>{const l=document.querySelector('#t-domains'),b=[...l.children].map(x=>x.getBoundingClientRect()),c=document.querySelector('.t-search').getBoundingClientRect(),
  t=document.querySelector('#t-out .t-head').getBoundingClientRect();
  return {rangees:new Set(b.map(r=>Math.round(r.top))).size,defile:l.scrollWidth>l.clientWidth+1,sous:Math.round(t.top-c.bottom),ecran:innerHeight}})()"""
CHOISI = "(()=>{const r=document.querySelector('#t-domains [aria-pressed=true]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1})()"
# Les liens d'une partie des résultats, dans l'ordre où ils sont montrés.
PARTIE = "t=>[...([...document.querySelectorAll('#t-out .t-head')].find(h=>h.querySelector('h2').textContent.replace(/ \\(\\d+\\+?\\)$/,'')===t)?.nextElementSibling.querySelectorAll('a')||[])].map(a=>a.getAttribute('href'))"


def check_recherche(browser, route, entry, width, height, capture):
    etroit = width <= 900
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs = []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.route('**/*', route)
    page.goto(entry + '#trouver')
    js, champ = page.evaluate, page.locator('#t-query')

    def rien():
        champ.fill(INTROUVABLE)
        attendre(page, "!!document.querySelector('#t-out .t-vide')")

    def chercher(mot):
        """Passe d'abord par un mot introuvable : les résultats lus ensuite sont bien ceux du mot tapé."""
        rien()
        champ.fill(mot)
        attendre(page, "!document.querySelector('#t-out .t-vide')&&!!document.querySelector('#t-out a')")

    def ecran(nom, pret):
        js(f"location.hash={json.dumps('#' + nom)}")
        attendre(page, f"location.hash==={json.dumps('#' + nom)}&&" + pret)

    def retour():
        page.go_back()
        attendre(page, "location.hash==='#trouver'&&!!document.querySelector('#t-query')")

    # ---- Les filtres gardent leurs noms, sur une seule ligne qui défile : les résultats commencent juste sous le champ ----
    attendre(page, "!!document.querySelector('#t-out a')")
    noms = js("[...document.querySelectorAll('#t-domains button')].map(b=>b.textContent)")
    assert noms[:3] == ['Tout', 'Coran', 'Livres'] and 'Heures de prière' in noms and len(noms) >= 10 and len(set(noms)) == len(noms), noms
    assert js("document.querySelector('#t-query').value") == '' and js("document.querySelector('#t-out h2').textContent") == 'Accès rapides'
    chercher('lumière')
    m = js(MESURE)
    if etroit:
        assert m['rangees'] == 1 and m['defile'] and m['sous'] <= 100, m
    assert m['sous'] < m['ecran'] / 2, m
    assert js("document.querySelector('#t-out h2').textContent") == 'Sourates' and js(PARTIE, 'Sourates') == ['#quran/24:1']
    capture(page, f'Recherche-{width}')
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '.t-page', ('recherche', theme, width))
    js("window.__t&&__t.disconnect()")
    # Le dernier filtre s'atteint en faisant défiler la ligne, et reste en vue quand on revient à l'écran.
    dernier = page.locator('#t-domains button').last
    dernier.click()
    assert dernier.get_attribute('aria-pressed') == 'true' and js(CHOISI)
    ecran('home', "!!document.querySelector('main .t-home')")
    retour()
    assert js("document.querySelector('#t-domains [aria-pressed=true]').textContent") == noms[-1] and js(CHOISI), js("document.querySelector('#t-domains').scrollLeft")
    # Toucher un filtre à moitié caché au bord de la ligne l'amène tout entier en vue : on lit toujours le nom de celui qui est choisi.
    if etroit:
        x, y = js("""(()=>{const l=document.querySelector('#t-domains'),b=l.children[5];l.scrollLeft=b.offsetLeft-l.offsetLeft+b.offsetWidth/2-l.clientWidth;
          const r=b.getBoundingClientRect();return [r.left+12,r.top+r.height/2]})()""")
        page.mouse.click(x, y)
        assert js("document.querySelector('#t-domains [aria-pressed=true]').textContent") == noms[5] and js(CHOISI), js("document.querySelector('#t-domains').scrollLeft")
    page.locator('#t-domains button').first.click()

    # ---- Un nom de sourate écrit à sa façon trouve la sourate ; le verset du Trône se trouve par son nom, et une référence toujours ----
    for mot, cle in SOURATES:
        chercher(mot)
        assert js(PARTIE, 'Sourates')[:1] == ['#quran/' + cle], (mot, js(PARTIE, 'Sourates'))
    for mot, cle in VERSETS:
        chercher(mot)
        assert js(PARTIE, 'Versets')[:1] == ['#quran/' + cle] and not js(PARTIE, 'Sourates'), (mot, js(PARTIE, 'Versets'))
    # Ce que le lecteur trouvait déjà reste en tête, dans son ordre, et n'est pas montré deux fois ; la sourate reconnue à son nom vient ensuite.
    chercher('nas')
    assert js(PARTIE, 'Sourates') == ['#quran/10:1', '#quran/110:1', '#quran/114:1'], js(PARTIE, 'Sourates')
    chercher('kaf')
    assert js(PARTIE, 'Sourates') == ['#quran/109:1', '#quran/50:1'], js(PARTIE, 'Sourates')

    # ---- Tous les versets qui portent le mot, avec leur nombre : « orphelin » va jusqu'à Ad-Duha et al-Ma'un ----
    chercher('orphelin')
    l = js(PARTIE, 'Versets')
    assert len(l) == 22 and {'#quran/93:6', '#quran/93:9', '#quran/107:2'} <= set(l), l
    assert 'Versets (22)' in js("[...document.querySelectorAll('#t-out h2')].map(h=>h.textContent)")
    chercher('Allah')
    assert len(js(PARTIE, 'Versets')) == 80 and 'Versets (80+)' in js("[...document.querySelectorAll('#t-out h2')].map(h=>h.textContent)")
    # Touché, le champ s'entoure en entier, loupe comprise.
    champ.focus()
    assert js("[getComputedStyle(document.querySelector('.t-search')).outlineStyle,getComputedStyle(document.querySelector('#t-query')).outlineStyle]") == ['solid', 'none']

    # ---- Ouvrir un résultat puis revenir : le mot tapé et ses résultats sont encore là ; une nouvelle visite repart d'un champ vide ----
    chercher('patience')
    lien = js(PARTIE, 'Versets')[0]
    nombre = js("document.querySelectorAll('#t-out a').length")
    page.locator(f'#t-out a[href="{lien}"]').first.click()
    attendre(page, f"location.hash==={json.dumps(lien)}&&!document.querySelector('#t-query')")
    retour()
    attendre(page, f"document.querySelector('#t-query').value==='patience'&&document.querySelectorAll('#t-out a').length==={nombre}")
    assert js(PARTIE, 'Versets')[0] == lien
    page.go_forward()
    attendre(page, f"location.hash==={json.dumps(lien)}")
    retour()
    attendre(page, f"document.querySelector('#t-query').value==='patience'&&document.querySelectorAll('#t-out a').length==={nombre}")
    ecran('home', "!!document.querySelector('main .t-home')")
    ecran('trouver', "!!document.querySelector('#t-query')")
    attendre(page, "document.querySelector('#t-out h2')?.textContent==='Accès rapides'")
    assert js("document.querySelector('#t-query').value") == ''

    # ---- Rien de trouvé : des exemples que tout le monde comprend, qui donnent tous quelque chose, et la référence reste possible ----
    rien()
    phrase = js("document.querySelector('#t-out .t-vide').textContent")
    assert phrase == VIDE, phrase
    for mot in ('Ya-Sin', 'patience', 'Touba'):
        assert mot in VIDE
        chercher(mot)
    # Sous un filtre, ces exemples ne mèneraient à rien : la phrase nomme alors le filtre et dit comment chercher partout, et « Tout » trouve bien.
    page.locator('#t-domains button').nth(2).click()
    attendre(page, "!!document.querySelector('#t-out .t-vide')")
    phrase = js("document.querySelector('#t-out .t-vide').textContent")
    assert phrase == 'Aucun résultat dans «\u00a0Livres\u00a0». Touche «\u00a0Tout\u00a0» pour chercher partout.', phrase
    # Sous ce filtre, champ vidé : rien n'a été cherché, l'écran invite à écrire au lieu d'annoncer « Aucun résultat ».
    champ.fill('')
    attendre(page, "document.querySelector('#t-out .t-vide')?.textContent.startsWith('Écris')")
    phrase = js("document.querySelector('#t-out .t-vide').textContent")
    assert phrase == 'Écris un mot pour chercher dans «\u00a0Livres\u00a0».', phrase
    champ.fill('Touba')
    attendre(page, "document.querySelector('#t-out .t-vide')?.textContent.startsWith('Aucun')")
    page.locator('#t-domains button').first.click()
    attendre(page, "!document.querySelector('#t-out .t-vide')&&!!document.querySelector('#t-out a')")

    # ---- Affichage agrandi : à toutes les largeurs, les filtres tiennent sur une ligne et les résultats restent dans le premier écran ----
    js("localStorage.setItem('turath.affichage.1','{\"zoom\":1.5,\"contrast\":true,\"bold\":true}')")
    page.goto('about:blank')
    page.goto(entry + '#trouver')
    attendre(page, "!!document.querySelector('#t-out a')")
    chercher('lumière')
    m = js(MESURE)
    assert m['rangees'] == 1 and m['defile'] and m['sous'] < m['ecran'] / 2, m
    capture(page, f'Recherche-grande-{width}')
    # Agrandi, un filtre au nom long choisi au milieu de la ligne revient lui aussi tout entier en vue.
    long = js("(()=>{const b=[...document.querySelectorAll('#t-domains button')];return b.indexOf(b.slice(1,-1).reduce((a,x)=>x.offsetWidth>a.offsetWidth?x:a))})()")
    page.locator('#t-domains button').nth(long).click()
    ecran('home', "!document.querySelector('#t-query')")
    retour()
    assert js("document.querySelector('#t-domains [aria-pressed=true]').textContent") == noms[long] and js(CHOISI), (noms[long], js("document.querySelector('#t-domains').scrollLeft"))
    assert not erreurs, erreurs
    page.close()
    print('PASS recherche', width, flush=True)
