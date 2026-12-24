import io
import wave
import random
import math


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
    assert not errors, errors
    p.close()
