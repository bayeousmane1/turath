"""Les récitants dans le navigateur : la page, la feuille commune à Lire, Écoute & Trajet et Apprentissage, et les voix que TURÂTH publie.
Les sites des voix et le catalogue sont joués par l'essai ; les deux récitants de TURÂTH et leurs noms sont inventés."""
import json
import re
from pathlib import Path

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme, retour
from ecoute.check_ecoute import DEBORDE, silence

SITE = 'https://bayeousmane1.github.io/turath-coran-audio'
CONNUES = len(json.loads((Path(__file__).resolve().parent / 'voix.json').read_text(encoding='utf-8'))['voix'])
CATALOGUE = {'v': 1, 'du': '2026-12-30T10:00:00Z', 'voix': [
    {'id': 'essai-hafs', 'nom': 'Récitant d’essai du Daara', 'court': 'Essai Hafs', 'lecture': 'h', 'maniere': '', 'ou': [[1, [1, 36, 112]]]},
    {'id': 'essai-warsh', 'nom': 'Récitante d’essai', 'court': 'Essai Warsh', 'lecture': 'w', 'maniere': 'mujawwad', 'ou': [[1, list(range(1, 60))], [2, list(range(60, 115))]]}]}


def check_recitants(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    erreurs, sons, lus, etat = [], [], [], {'catalogue': CATALOGUE}
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' and '404' not in m.text else None)

    def voix(r):
        u = r.request.url
        if u.endswith('/catalogue.json'):
            lus.append(u)
            return r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, json=etat['catalogue']) if etat['catalogue'] else r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='')
        sons.append(u)
        r.fulfill(status=200, content_type='audio/wav', body=silence(400))
    p.route('**/*', route)
    p.route(re.compile(r'^https://(verses\.quran\.foundation|everyayah\.com|bayeousmane1\.github\.io/turath-coran-audio)'), voix)
    p.set_default_timeout(8000)
    js = p.evaluate
    attendre = lambda c, d=6000: patienter(p, c, d)
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    vue = lambda n: capture(p, f'rc-{n}-{width}')

    def demande(fin, delai=6000):
        for _ in range(delai // 50):
            if any(u.endswith(fin) for u in sons):
                return
            p.wait_for_timeout(50)
        raise AssertionError((fin, sons[-4:]))

    def ouverte(oui=True):
        attendre(f"!!document.querySelector('#rc-feuille')?.open==={json.dumps(oui)}")
        if not oui:                            # refermée, elle rend aussi son pas dans l'historique : recharger la page avant l'interromprait
            attendre("!history.state?.dessus")
        pose(p)

    def tient(ou, racine='#rc-feuille'):
        assert not erreurs, (ou, erreurs)
        trop = js(DEBORDE.replace('#ec-mini *', '#ec-mini *,#rc-feuille *,#q-voix-en-ligne *'))
        assert not trop, (ou, trop)
        lisible(p, racine, ou)

    # ---- L'ancien choix : « baset » était le Mujawwad, et le reste ----
    p.goto(entry)
    js("localStorage.setItem('turath-quran-private-v1',JSON.stringify({last:'36:1',saved:[],notes:{},prefs:{v:3,theme:'auto',size:38,reciter:'baset'}}))")
    js("localStorage.setItem('turath.ecoute.1',JSON.stringify({v:1,file:[{t:'s',s:36}],i:0}))")
    p.reload()
    js("location.hash='#quran/36:1'")
    p.locator('.q-player').wait_for()
    assert texte('#q-reciter-label') == 'Abdul Basit'
    p.locator('#q-v-' + js("document.querySelector('.q-verse.q-current').dataset.i") + ' [data-q=play]').click()
    demande('/AbdulBaset/Mujawwad/mp3/036001.mp3')
    assert not lus, 'le catalogue ne se lit que si l’on ouvre la liste'

    # ---- La page « Récitants » : la liste, un extrait, les voix de TURÂTH ----
    js("location.hash='#quran/collection'")
    attendre(f"document.querySelectorAll('#q-voix-en-ligne .rc-voix').length==={CONNUES + 2}")
    assert texte('#q-voix-en-ligne h3') == 'Ajoutées par TURÂTH' and texte('#q-voix-en-ligne .rc-prendre strong') == 'Récitant d’essai du Daara'
    assert texte('#q-voix-en-ligne .rc-prendre small') == 'Murattal · 3 sourates' and len(lus) == 1
    tient('page', '#q-voix-en-ligne')
    vue('page')
    p.locator('#q-voix-en-ligne [data-rc="essai:t-essai-hafs"]').click()
    demande('/turath-coran-audio/essai-hafs/112001.mp3')
    attendre("!document.querySelector('.rc-essai[aria-pressed=true]')")

    # ---- Lire : la voix de TURÂTH, puis une sourate qu'elle n'a pas ----
    p.locator('[data-rc="prendre:t-essai-hafs"]').click()
    p.locator('.q-player').wait_for()
    assert texte('#q-reciter-label') == 'Essai Hafs'
    p.locator('.q-verse.q-current [data-q=play]').click()
    demande('/turath-coran-audio/essai-hafs/036001.mp3')
    js("location.hash='#quran/2:3'")
    attendre("document.querySelector('.q-verse.q-current b')?.textContent==='2:3'")
    p.locator('.q-verse.q-current [data-q=play]').click()
    attendre("document.querySelector('#q-audio-message').textContent.includes('cette voix n’a pas encore Al-Baqara')")

    # ---- La feuille : le verset ouvert s'entend, le Retour la referme, une recherche ----
    def feuille_de_lire():
        p.locator('.ql-outils [data-q=ecoute]').click()
        p.locator('#q-modal [data-q=select-reciter]').click()
        ouverte()
    feuille_de_lire()
    assert not js("document.querySelector('#q-modal').open") and texte('#rc-feuille h2') == 'Voix · Hafs' and p.locator('#rc-feuille .rc-lectures').count() == 0
    assert 'Pas encore Al-Baqara' in texte('#rc-feuille [data-rc="prendre:t-essai-hafs"]')
    tient('feuille')
    vue('feuille')
    p.locator('#rc-feuille [data-rc="essai:afasy"]').click()
    demande('/Alafasy/mp3/002003.mp3')
    retour(p, '#rc-feuille')
    ouverte(False)
    assert js('location.hash').startswith('#quran/2')
    if width == 393:
        for theme in THEMES:
            poser_theme(p, theme)
            feuille_de_lire()
            tient('feuille ' + theme)
            retour(p, '#rc-feuille')
            ouverte(False)
        poser_theme(p, 'ivory')

    # ---- Écoute & Trajet : une voix de Warsh venue de la page des récitants ----
    js("location.hash='#quran/collection'")
    p.locator('[data-rc="prendre:t-essai-warsh"]').click()
    p.locator('#ec-page #ec-voix').wait_for()
    assert texte('#ec-voix') == 'Récitante d’essai · Mujawwad · Warsh' and js("JSON.parse(localStorage.getItem('turath.ecoute.1')).voix") == 't-essai-warsh'

    # ---- Apprentissage : le récitant se choisit dans la même feuille, pour sa lecture ----
    js("location.hash='#apprendre/reglages'")
    p.locator('.ap-recitant').click()
    ouverte()
    assert texte('#rc-feuille h2') == 'Voix · Hafs'
    p.locator('#rc-feuille [data-rc="prendre:t-essai-hafs"]').click()
    ouverte(False)
    attendre("document.querySelector('.ap-recitant>span:not(.rc-med)')?.textContent==='Récitant d’essai du Daara'")

    # ---- Une voix retirée : celle de départ prend sa place, sans rien casser ----
    etat['catalogue'] = {'v': 1, 'du': '2026-12-31T10:00:00Z', 'voix': []}
    js("localStorage.setItem('turath.recitants.1',JSON.stringify({...JSON.parse(localStorage.getItem('turath.recitants.1')),vu:0}))")
    p.reload()
    js("location.hash='#quran/collection'")
    attendre(f"document.querySelectorAll('#q-voix-en-ligne .rc-voix').length==={CONNUES}")
    js("location.hash='#quran/36:2'")
    p.locator('.q-player').wait_for()
    assert texte('#q-reciter-label') == 'Al-Minshawi'
    p.locator('.q-verse.q-current [data-q=play]').click()
    demande('/Minshawi/Murattal/mp3/036002.mp3')
    assert not erreurs, erreurs
    p.close()
