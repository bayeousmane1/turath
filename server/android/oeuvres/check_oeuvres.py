import io
import json
import wave
import random
import math


from controles import THEMES, attendre, lisible, poser_theme


def check_oeuvres(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height))
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: print(m.text[:160]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.goto(entry+'#oeuvres')
    click = lambda k: p.locator('[data-oe="'+k+'"]').first.click()
    snap = lambda n: capture(p, 'oe-'+n+str(width))
    p.wait_for_timeout(450)
    assert not errors, errors
    snap('accueil')
    p.locator('.oe-carte a').click()
    p.fill('#oe-colle', 'Le jardin se réveille * sous un voile de brume\nLes roses se déplient * le long du mur doré\nLe merle au bord du toit * secoue ses plumes\nLa pluie a dessiné * des îles sur le pré')
    click('apercu')
    click('editer:0')
    p.fill('#oe-champ0','Le jardin se réveille')
    click('valider:0')
    snap('ajout')
    for k, v in [('titre','Le jardin au matin'),('maitre','Camille'),('source','Carnet de voyage')]:
        p.fill('#oe-'+k,v)
    click('sauver')
    click('joindre')
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1,1,8000,0,'NONE',''))
        # Souffle irrégulier entrecoupé de pauses.
        rng = random.Random(4)
        w.writeframes(bytes(128 if i%16000 < 1600 else
            128 + int(rng.uniform(-1,1) * (4+30*abs(math.sin(i/2900))*abs(math.sin(i/690))))
            for i in range(96000)))
    p.set_input_files('#oe-son', dict(name='vent.wav',mimeType='audio/wav',buffer=b.getvalue()))
    click('attacher')
    p.wait_for_selector('a[href$="/caler"]')
    snap('avant')
    p.locator('a[href$="/caler"]').click()
    click('jouer')
    click('cal-next')
    p.wait_for_timeout(700)
    click('cal-next')
    click('jouer')
    snap('atelier')
    # Vérifier à l'oreille : chaque début s'écoute seul, se corrige de 0,1 s, et la place est retenue.
    lire = "()=>new Promise(ok=>{const o=indexedDB.open('turath-oeuvres-1');o.onsuccess=()=>{const q=o.result.transaction('textes').objectStore('textes').getAll();q.onsuccess=()=>{o.result.close();const x=q.result.find(x=>x.f.titre==='Le jardin au matin');ok({r:x.f.pistes[0].reperes.map(r=>r[0]),v:x.verifie||{}})}}})"
    avant = p.evaluate(lire)['r']
    assert len(avant) == 2, avant
    click('cal-oreille')
    attendre(p, "document.querySelector('#oe-rang').textContent==='Début 1 sur 2'")
    assert p.locator('#oe-attendu .oe-actif').count() == 1 and not p.locator('.oe-touches').is_visible()
    p.wait_for_selector('.oe-juge [data-oe=cal-juste]')
    lisible(p, '#oe-page', ('ivory', 'oreille', width), '.oe-carte')
    snap('oreille')
    click('cal-juste')
    attendre(p, "document.querySelector('#oe-rang').textContent==='Début 2 sur 2'")
    click('cal-tard')
    attendre(p, "document.querySelector('.oe-instant').textContent.length>3")
    p.wait_for_timeout(300)
    apres = p.evaluate(lire)
    assert apres['r'] == [avant[0], avant[1] + 100] and list(apres['v'].values()) == [avant[0]], (avant, apres)
    click('cal-fini')
    assert p.locator('.oe-touches').is_visible()
    click('cal-oreille')
    attendre(p, "document.querySelector('#oe-rang').textContent==='Début 2 sur 2'")
    click('cal-tot')
    p.wait_for_timeout(300)
    assert p.evaluate(lire)['r'] == avant
    click('cal-juste')
    attendre(p, "document.querySelector('#status').textContent.includes('Tous les débuts sont vérifiés')")
    assert p.locator('.oe-touches').is_visible() and p.evaluate(lire)['v'] == {}
    p.locator('#oe-page header a').first.click()
    click('vers:0')
    click('jouer')
    p.wait_for_selector('#oe-v1.oe-actif')
    p.wait_for_timeout(480)
    snap('lecture')
    assert p.locator('#oe-v1 .oe-or').count() == 1
    assert p.locator('#oe-onde i').count() == 128
    for theme in ['emerald','lapis','ivory']:
        p.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
        if width == 393 and theme != 'ivory':
            snap(theme)
    p.mouse.move(width//2, height//2)
    p.mouse.wheel(0,100)
    click('retour')
    p.select_option('#oe-vitesse','1.25')
    click('boucle')
    click('fois:3')
    p.wait_for_selector('[data-oe="boucle"][aria-pressed=true]')
    p.evaluate("location.hash='livres'")
    p.wait_for_selector('#oe-mini a')
    p.evaluate("dispatchEvent(new CustomEvent('turath-son',{detail:'quran'}))")
    p.wait_for_selector('#oe-mini button[aria-label="Écouter"]')
    p.evaluate("location.hash='oeuvres'")
    p.wait_for_selector('.oe-carte progress')
    snap('reprise')
    p.click('#oe-mini a')
    p.wait_for_selector('#oe-v1.oe-actif')
    click('plus')
    click('export')
    with p.expect_download() as transfert:
        click('avec')
    fichier = transfert.value.path()
    p.evaluate("location.hash='oeuvres/ajouter'")
    click('mode:2')
    p.set_input_files('#oe-fichier',fichier)
    p.wait_for_selector('#oe-voix')
    assert p.locator('#oe-voix option').count()==1
    p.evaluate("location.hash='oeuvres/ajouter'")
    p.fill('#oe-colle', 'فِي الْحَدِيقَةِ * وَرْدَةٌ | Fī al-ḥadīqati wardatun | Dans le jardin, une rose.\nعَلَى الْغُصْنِ * عُصْفُورٌ | ʿAlā al-ghuṣni ʿuṣfūrun | Sur la branche, un oiseau.\nفِي السَّمَاءِ * سَحَابَةٌ | Fī as-samāʾi saḥābatun | Dans le ciel, un nuage.')
    click('apercu')
    for k, v in [('titre','Le jardin'),('maitre','Camille'),('source','Poème de démonstration')]:
        p.fill('#oe-'+k,v)
    click('sauver')
    p.wait_for_selector('#oe-v0.oe-actif')
    snap('jardin')
    for _ in range(4):
        click('taille')
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    # La fiche d'une œuvre connue dont le texte n'est pas là : lisible dans les trois thèmes.
    p.evaluate("location.hash='oeuvres'")
    p.locator('.oe-ligne a[href*="notice-"]').first.click()
    p.wait_for_selector('.oe-fiche')
    assert 'Le texte n’est pas fourni' in p.locator('#oe-page').inner_text()
    snap('fiche')
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#oe-page', (theme, 'fiche', width), '.oe-carte')
        p.evaluate("location.hash='oeuvres'")
        p.wait_for_selector('.oe-ligne')
        lisible(p, '#oe-page', (theme, 'accueil', width), '.oe-carte')
        p.go_back()
        p.wait_for_selector('.oe-fiche')
    poser_theme(p, 'ivory')
    p.evaluate("location.hash='oeuvres/inconnue'")
    p.wait_for_selector('.oe-bloc')
    assert 'n’est plus sur cet appareil' in p.locator('#oe-page').inner_text()

    # Depuis une œuvre, on passe à l'apprentissage : seul le texte est appris, vers par vers.
    p.evaluate("location.hash='oeuvres'")
    p.locator('.oe-ligne a', has_text='Le jardin au matin').click()
    p.wait_for_selector('#oe-v0')
    click('plus')
    p.locator('#oe-dialog a[href^="#apprendre/livre/oe_"]').click()
    p.wait_for_selector('#ap-texte span')
    assert p.locator('#ap-ou').text_content() == 'Le jardin au matin · ligne 1 / 4', p.locator('#ap-ou').text_content()
    assert ' '.join(p.locator('#ap-texte').text_content().split()) == 'Le jardin se réveille sous un voile de brume'
    assert p.locator('#ap-livres .ap-livre').count() == 2
    assert not p.locator('#oe-mini a').count(), 'le son d’une œuvre ne suit pas dans l’apprentissage'

    # La sauvegarde garde les œuvres, leurs notes et leurs repères ; pas les enregistrements.
    p.evaluate("location.hash='oeuvres'")
    p.locator('.oe-ligne a', has_text='Le jardin au matin').click()
    p.wait_for_selector('#oe-v0')
    click('menu:2')
    p.fill('#oe-note', 'Revoir ce vers')
    click('note')
    p.evaluate("location.hash='parametres'")
    p.evaluate("window.TurathSave={postMessage:s=>{window.copie=s}}")
    p.get_by_role('button', name='Sauvegarder').click()
    attendre(p, '!!window.copie')
    copie = p.evaluate('window.copie')
    gardees = json.loads(copie)['contenu']['oeuvres']['oeuvres']
    assert sorted(x['f']['titre'] for x in gardees) == ['Le jardin', 'Le jardin au matin']
    assert 'audio' not in copie[:200] and len(copie) < 60000, len(copie)

    # Supprimer une œuvre demande deux appuis ; son enregistrement part avec elle. La restauration la rend.
    p.go_back()
    p.wait_for_selector('#oe-v0')
    click('plus')
    click('supprimer')
    assert p.locator('#oe-v0').count() == 1
    click('supprimer:oui')
    p.wait_for_selector('.oe-ligne')
    assert not p.locator('.oe-ligne a', has_text='Le jardin au matin').count()
    click('stock')
    assert 'Aucun son.' in p.locator('#oe-dialog').inner_text()
    click('fin')
    p.evaluate("location.hash='parametres'")
    p.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()})
    p.wait_for_selector('.rg-venu')
    assert '2 œuvre(s) sans les sons' in p.locator('.rg-venu').inner_text(), p.locator('.rg-venu').inner_text()
    p.locator('.rg-venu').get_by_role('button', name='Restaurer').click()
    p.wait_for_selector('.rg-ok')
    p.evaluate("location.hash='oeuvres'")
    p.locator('.oe-ligne a', has_text='Le jardin au matin').click()
    p.wait_for_selector('#oe-v0')
    click('menu:2')
    assert p.locator('#oe-note').input_value() == 'Revoir ce vers'
    click('fin')
    assert not errors, errors
    p.close()
