import io
import wave
import random


def check_oeuvres(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height))
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: print(m.text[:160]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(4000)
    p.goto(entry+'#oeuvres')
    click = lambda k: p.locator('[data-oe="'+k+'"]').first.click()
    snap = lambda n: capture(p, 'oe-'+n+str(width))
    p.wait_for_timeout(450)
    assert not errors, errors
    snap('accueil')
    p.locator('.oe-carte a').click()
    p.fill('#oe-colle', 'Le jardin se réveille * sous un voile de brume\nLes roses se déplient * le long du mur doré\nLe merle au bord du toit * secoue ses plumes\nLa pluie a dessiné * des îles sur le pré')
    click('apercu')
    for k, v in [('titre','Le jardin au matin'),('maitre','Camille'),('source','Carnet de voyage')]:
        p.fill('#oe-'+k,v)
    click('sauver')
    click('joindre')
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1,1,8000,0,'NONE',''))
        w.writeframes((bytes([128])*1600+bytes(random.Random(4).choices(range(116,140),k=14400)))*6)
    p.set_input_files('#oe-son', dict(name='vent.wav',mimeType='audio/wav',buffer=b.getvalue()))
    click('attacher')
    p.wait_for_selector('a[href$="/caler"]')
    snap('lecture')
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
    p.mouse.move(width//2, height//2)
    p.mouse.wheel(0,100)
    click('retour')
    p.select_option('#oe-vitesse','1.25')
    click('boucle')
    click('fois:3')
    p.evaluate("location.hash='livres'")
    p.wait_for_selector('#oe-mini a')
    p.evaluate("dispatchEvent(new CustomEvent('turath-son',{detail:'quran'}))")
    p.wait_for_selector('#oe-mini button:text-is("▶")')
    p.evaluate("location.hash='oeuvres'")
    p.wait_for_selector('.oe-carte progress')
    snap('reprise')
    assert not errors, errors
    p.close()
