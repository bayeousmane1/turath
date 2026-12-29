"""Qibla dans la page réellement livrée, avec un faux pont Android : aucun capteur n'est nécessaire.
Heure fixée : 24 décembre 2026, 15 h UTC, plein après-midi à Touba."""
import math
import re

from playwright.sync_api import expect

from controles import retour

BRIDGE = """
window.__qb=[];
window.TurathQibla={postMessage(s){const o=JSON.parse(s);window.__qb.push(o);
  if(o.action==='start')setTimeout(()=>this.say({event:'ready',mag:true,gyro:true,camera:false,fov:66}));},
  say(o){this.onmessage?.({data:JSON.stringify(o)})}};
"""
DAY = '2026-12-24T15:00:00Z'
NIGHT = '2026-12-24T22:00:00Z'
MOON = (68.9, 32.8)  # direction et hauteur à Touba à cette heure, d'après PyEphem


def quat(heading, tilt=0):
    """Appareil tourné vers `heading` (nord du capteur), relevé de `tilt` degrés."""
    a, b = math.radians(-heading) / 2, math.radians(tilt) / 2
    return [math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b) * math.sin(a), math.cos(b) * math.cos(a)]


def pose(page, heading, tilt=0, gyro=None, **more):
    msg = dict(event='pose', q=quat(heading, tilt), g=quat(heading if gyro is None else gyro, tilt), status=3, est=4, field=32.8, rot=0)
    msg.update(more)
    # Plusieurs envois : l'aiguille rejoint la mesure en douceur.
    page.evaluate("async m=>{for(let i=0;i<4;i++){TurathQibla.say(m);await new Promise(r=>setTimeout(r,16))}}", msg)


def sent(page, action):
    return page.evaluate('a=>__qb.filter(x=>x.action===a).length', action)


def check_qibla(browser, route, entry, width, height, capture):
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('**/*', route)
    page.add_init_script(BRIDGE)
    page.clock.install(time=DAY)
    page.goto(entry + '#qibla')
    qb = page.locator('.qb')
    # Sans lieu, on demande d'abord où l'on est, et rien ne part de l'appareil.
    expect(qb.get_by_role('heading', name='D’où pries-tu ?')).to_be_visible()
    expect(qb.locator('[data-qb-view=carte]')).to_be_disabled()
    capture(page, f'Qibla-accueil-{width}')
    qb.get_by_role('button', name='Choisir une ville').click()
    expect(qb.locator('.qb-cities button').first).to_contain_text('Dakar')
    qb.get_by_role('searchbox').fill('touba')
    expect(qb.locator('.qb-cities button').first).to_contain_text('Sénégal')
    capture(page, f'Qibla-ville-{width}')
    qb.locator('.qb-cities button').first.click()
    expect(qb.locator('.qb-place')).to_contain_text('Touba, Sénégal')
    expect(qb.locator('.qb-km')).to_have_text(re.compile(r'^5\s9\d\d km$'))
    expect(qb.locator('.qb-deg')).to_have_text('74°')
    expect(qb.locator('.qb-wind')).to_have_text('ENE')
    # La boussole : le nord du capteur est à 5° du vrai nord ici, la page doit le corriger.
    state = qb.locator('.qb-state')
    pose(page, 10)
    expect(state).to_have_text(re.compile(r'^Tourne à droite · (69|70)°$'))
    pose(page, 79.4)
    page.clock.run_for(900)
    pose(page, 79.4)
    expect(state).to_have_text('Aligné vers la Kaaba')
    expect(qb).to_have_class(re.compile('qb-aligned'))
    turned = page.evaluate("()=>['.qb-rose','.qb-needle'].map(s=>parseFloat(document.querySelector(s).style.transform.slice(7)))")
    assert abs(turned[1]) < 1.5 and abs(turned[0] + 74) < 1.5, turned
    page.clock.run_for(2100)
    pose(page, 79.4)
    expect(qb.locator('.qb-prec')).to_have_text(re.compile('Optimale|Bonne'))
    capture(page, f'Qibla-boussole-{width}')
    # Un métal tout proche : la précision baisse et la page dit pourquoi.
    pose(page, 79.4, field=61)
    page.clock.run_for(2100)
    pose(page, 79.4, field=61)
    expect(qb.locator('.qb-prec')).to_have_text('Faible')
    expect(qb.locator('.qb-hint')).to_contain_text('métal')
    expect(state).to_contain_text('à vérifier')
    # Ciel : le cadran solaire marche sans boussole, et cale l'appareil malgré l'aimant.
    qb.get_by_role('button', name='Ciel').click()
    expect(qb.get_by_role('heading', name='Le cadran solaire')).to_be_visible()
    expect(qb.locator('.qb-sky')).to_contain_text('28 mai 2027')
    expect(qb.locator('.qb-care')).to_contain_text('Ne regarde jamais le soleil en face')
    capture(page, f'Qibla-ciel-{width}')
    pose(page, 60, 50, field=61)
    qb.get_by_role('button', name='L’ombre est sur la ligne').click()
    expect(qb.locator('.qb-toast')).to_contain_text('bien à plat')
    sun = page.evaluate("()=>{const m=document.querySelector('.qb-sundial g[transform^=rotate]').getAttribute('transform');return parseFloat(m.slice(7))}")
    # L'appareil vise le soleil, le gyroscope indique 200 et la boussole déviée 20 : seul le soleil compte.
    pose(page, 240, 0, gyro=200, field=61)
    qb.get_by_role('button', name='L’ombre est sur la ligne').click()
    expect(qb.locator('.qb-toast')).to_contain_text('Direction calée')
    qb.get_by_role('button', name='Boussole', exact=True).click()
    pose(page, 240, 0, gyro=200 + sun, field=61)
    page.clock.run_for(900)
    pose(page, 240, 0, gyro=200 + sun, field=61)
    expect(state).to_have_text('Aligné vers la Kaaba')
    expect(qb.locator('.qb-err')).to_contain_text('calé')
    # Feuille de précision, puis retour à la boussole.
    qb.get_by_role('button', name='Vérifier et caler la boussole').click()
    expect(qb.locator('.qb-sheet')).to_contain_text('calée sur le soleil')
    capture(page, f'Qibla-precision-{width}')
    qb.get_by_role('button', name='Commencer à marcher').click()
    assert sent(page, 'walk') == 1
    for i in range(9):
        page.evaluate("i=>TurathQibla.say({event:'place',lat:14.862,lon:-15.875+i*0.00006,acc:4,time:Date.now()})", i)
    expect(qb.locator('.qb-walk')).to_contain_text('Tu marchais vers 90°. La Kaaba est à 16° à gauche')
    assert sent(page, 'walkstop') == 1
    qb.get_by_role('button', name='Fermer').click()
    # Carte centrée sur soi.
    qb.get_by_role('button', name='Carte').click()
    expect(qb.locator('.qb-way')).to_contain_text('La ligne passe près de')
    expect(qb.locator('.qb-map canvas')).to_have_attribute('aria-label', re.compile('est-nord-est'))
    page.clock.run_for(500)
    ink = page.evaluate("()=>{const c=document.querySelector('.qb-map canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<d.length;i+=404)s.add(d[i]>>4<<8|d[i+1]>>4<<4|d[i+2]>>4);return s.size}")
    assert ink > 12, ink
    capture(page, f'Qibla-carte-{width}')
    before = page.evaluate("()=>document.querySelector('.qb-map canvas').toDataURL().length")
    qb.get_by_role('button', name='Agrandir la carte').click()
    page.clock.run_for(300)
    assert page.evaluate("()=>document.querySelector('.qb-map canvas').toDataURL().length") != before
    # Vue RA sans caméra : la vue dessinée donne la même direction.
    qb.get_by_role('button', name='Vue RA').click()
    pose(page, 240, 88, gyro=90)
    page.clock.run_for(900)
    pose(page, 240, 88, gyro=90)
    expect(qb.locator('.qb-ra-foot')).to_contain_text('Sans caméra')
    capture(page, f'Qibla-RA-{width}')
    # La nuit : lune et étoiles prennent le relais du soleil.
    page.clock.set_fixed_time(NIGHT)
    qb.get_by_role('button', name='Ciel').click()
    expect(qb.get_by_role('heading', name='La nuit')).to_be_visible()
    expect(qb.locator('.qb-sky')).to_contain_text('Étoile Polaire')
    expect(qb.locator('.qb-sundial')).to_have_count(0)
    capture(page, f'Qibla-nuit-{width}')
    qb.get_by_role('button', name='Vue RA').click()
    pose(page, MOON[0] + 25, 88)
    qb.get_by_role('button', name='Caler sur la lune').click()
    expect(qb.locator('.qb-toast')).to_contain_text('Mets la lune dans le cercle')
    pose(page, MOON[0] + 25, 90 + MOON[1])
    qb.get_by_role('button', name='Caler sur la lune').click()
    expect(qb.locator('.qb-toast')).to_contain_text('Direction calée')
    qb.get_by_role('button', name='Vérifier et caler la boussole').click()
    expect(qb.locator('.qb-sheet')).to_contain_text('calée sur la lune')
    qb.get_by_role('button', name='Fermer').click()
    # Coordonnées saisies à la main, avec contrôle. La touche Retour referme la feuille, sans quitter la Qibla.
    qb.locator('.qb-place').click()
    retour(page, '.qb-sheet')
    qb.locator('.qb-place').click()
    qb.get_by_text('Entrer des coordonnées').click()
    qb.get_by_label('Latitude').fill('95')
    qb.get_by_label('Longitude').fill('2,35')
    qb.get_by_role('button', name='Valider').click()
    expect(qb.get_by_role('alert')).to_contain_text('entre -90 et 90')
    qb.get_by_label('Latitude').fill('48,857')
    qb.get_by_role('button', name='Valider').click()
    qb.get_by_role('button', name='Boussole', exact=True).click()
    expect(qb.locator('.qb-deg')).to_have_text('119°')
    # GPS par le pont, puis refus : l'écran reste utilisable.
    qb.locator('.qb-place').click()
    qb.get_by_role('button', name='Utiliser ma position').click()
    assert sent(page, 'locate') == 1
    page.evaluate("TurathQibla.say({event:'denied',forever:true})")
    expect(qb.locator('.qb-gps')).to_contain_text('réglages Android')
    page.evaluate("TurathQibla.say({event:'place',lat:14.7,lon:-17.45,acc:8,time:Date.now()})")
    expect(qb.locator('.qb-place')).to_contain_text('GPS haute précision')
    expect(qb.locator('.qb-place')).to_contain_text('Sénégal')
    # Quitter la page arrête les capteurs.
    if width < 860:
        expect(page.locator('.mobile-nav a[aria-current=page]')).to_have_text('Qibla')
    n = sent(page, 'stop')
    page.evaluate("location.hash='#home'")
    expect(page.locator('main .t-home')).to_be_visible()
    assert sent(page, 'stop') > n
    assert not errors, errors
    page.close()
    # Sans aucun capteur : le nord est en haut et la direction reste donnée.
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block')
    page.set_default_timeout(6000)
    page.route('**/*', route)
    page.goto(entry)
    page.evaluate("localStorage.setItem('turath.qibla.1',JSON.stringify({place:{lat:14.694,lon:-17.444,label:'Dakar',cc:'SN',src:'ville'}}))")
    page.goto(entry + '#qibla')
    expect(page.locator('.qb-state')).to_have_text('Qibla à 74° · est-nord-est')
    expect(page.locator('.qb-prec')).to_have_text('Sans boussole')
    page.close()
    # Grande taille d'affichage : rien n'est coupé.
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block')
    page.set_default_timeout(6000)
    page.route('**/*', route)
    page.goto(entry)
    page.evaluate("""()=>{localStorage.setItem('turath.affichage.1','{"zoom":1.5,"contrast":true,"bold":true}');
      localStorage.setItem('turath.qibla.1',JSON.stringify({place:{lat:14.694,lon:-17.444,label:'Dakar',cc:'SN',src:'ville'}}))}""")
    page.goto('about:blank')
    page.goto(entry + '#qibla')
    expect(page.locator('.qb-state')).to_be_visible()
    cut = page.evaluate("()=>[...document.querySelectorAll('.qb-tabs button,.qb-cards>*,.qb-state')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1).map(e=>e.textContent.trim())")
    assert not cut, cut
    capture(page, f'Qibla-grande-{width}')
    page.close()
    # La ville vient d'être choisie pour les heures de prière : la Qibla s'ouvre dessus sans redemander où l'on est, et le dit.
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('**/*', route)
    page.add_init_script(BRIDGE)
    garde = lambda cle: page.evaluate("k=>JSON.parse(localStorage.getItem(k)||'null')", cle)
    lieu = lambda: (garde('turath.qibla.1') or {}).get('place')
    page.goto(entry + '#prieres')
    page.locator('#pr-proches button', has_text='Dakar').first.click()
    expect(page.locator('#pr-jour')).to_be_visible()
    heures = garde('turath.prieres.1')
    assert heures['lieu']['nom'] == 'Dakar' and heures['lieu']['src'] == 'ville' and lieu() is None, (heures, garde('turath.qibla.1'))
    page.locator('#pr-page a[href="#qibla"]').click()
    qb = page.locator('.qb')
    expect(qb.locator('.qb-place')).to_have_text('Dakar, Sénégal · la ville de tes heures de prière')
    expect(qb.locator('.qb-place')).to_have_attribute('aria-label', 'Dakar, la ville de tes heures de prière. Changer de lieu')
    expect(qb.get_by_role('heading', name='D’où pries-tu ?')).to_have_count(0)
    expect(qb.locator('.qb-deg')).to_have_text('74°')
    expect(qb.locator('.qb-wind')).to_have_text('ENE')
    expect(qb.locator('[data-qb-view=carte]')).to_be_enabled()
    # Le mot « C’est prêt : Dakar. » des heures de prière s'efface seul au bout de quelques secondes : on ne l'attend pas.
    page.evaluate("document.querySelector('#status').textContent=''")
    capture(page, f'Qibla-heures-{width}')
    # Ce lieu reste celui des heures de prière : la Qibla ne l'enregistre pas pour elle, même quand elle garde un autre réglage.
    pose(page, 10)
    qb.locator('[data-qb-view=carte]').click()
    qb.locator('[data-qb=tourne]').click()
    assert garde('turath.qibla.1') == {'place': None, 'spin': False} and garde('turath.prieres.1') == heures, garde('turath.qibla.1')
    # Les heures changent de lieu, cette fois par la position : la Qibla suit, et le dit avec le bon mot.
    page.evaluate("localStorage.setItem('turath.prieres.1',JSON.stringify({v:1,lieu:{nom:'Près de Thiès',cc:'SN',lat:14.79,lon:-16.93,zone:'Africa/Dakar',src:'gps'}}))")
    page.goto('about:blank')
    page.goto(entry + '#qibla')
    expect(qb.locator('.qb-place')).to_have_text('Près de Thiès, Sénégal · le lieu de tes heures de prière')
    assert lieu() is None, garde('turath.qibla.1')
    # Le bouton du lieu permet d'en changer : la ville choisie ici est gardée par la Qibla, et les heures de prière gardent la leur.
    qb.locator('.qb-place').click()
    # La liste des villes arrive un instant après la feuille : on l'attend avant d'écrire, comme au premier choix plus haut.
    expect(qb.locator('.qb-cities button').first).to_be_visible()
    qb.get_by_role('searchbox').fill('touba')
    expect(qb.locator('.qb-cities button').first).to_contain_text('Touba')
    qb.locator('.qb-cities button').first.click()
    expect(qb.locator('.qb-place')).to_have_text('Touba, Sénégal · Ville choisie')
    assert lieu()['label'] == 'Touba' and lieu()['src'] == 'ville' and garde('turath.prieres.1')['lieu']['nom'] == 'Près de Thiès', (lieu(), garde('turath.prieres.1'))
    # Un lieu choisi dans la Qibla n'est jamais remplacé par celui des heures de prière.
    page.goto('about:blank')
    page.goto(entry + '#qibla')
    expect(qb.locator('.qb-place')).to_have_text('Touba, Sénégal · Ville choisie')
    # Grande taille d'affichage : le lieu des heures et ce que la Qibla en dit tiennent dans l'écran.
    page.evaluate("""()=>{localStorage.setItem('turath.affichage.1','{"zoom":1.5,"contrast":true,"bold":true}');localStorage.removeItem('turath.qibla.1');
      localStorage.setItem('turath.prieres.1',JSON.stringify({v:1,lieu:{nom:'Dakar',cc:'SN',lat:14.6937,lon:-17.4441,zone:'Africa/Dakar',src:'ville'}}))}""")
    page.goto('about:blank')
    page.goto(entry + '#qibla')
    expect(qb.locator('.qb-place')).to_have_text('Dakar, Sénégal · la ville de tes heures de prière')
    cut = page.evaluate("()=>[...document.querySelectorAll('.qb-place,.qb-tabs button,.qb-cards>*,.qb-state')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1).map(e=>e.textContent.trim())")
    assert not cut, cut
    capture(page, f'Qibla-heures-grande-{width}')
    assert not errors, errors
    page.close()
    print('PASS qibla', width, flush=True)
