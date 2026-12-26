import hashlib
import io
import json
import wave
import random
import math
import zipfile


from controles import THEMES, attendre, entendu, juste, lisible, pose, poser_theme

from oeuvres.check_ajout import check_ajout
from oeuvres.check_incidents import check_incidents


def vent(graine):
    """Douze secondes d'un souffle irrégulier, entrecoupé de pauses."""
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1,1,8000,0,'NONE',''))
        rng = random.Random(graine)
        w.writeframes(bytes(128 if i%16000 < 1600 else
            128 + int(rng.uniform(-1,1) * (4+30*abs(math.sin(i/2900))*abs(math.sin(i/690))))
            for i in range(96000)))
    return b.getvalue()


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
    p.locator('a[href$="/coller"]').click()
    p.fill('#oe-colle', 'Le jardin se réveille * sous un voile de brume\nLes roses se déplient * le long du mur doré\nLe merle au bord du toit * secoue ses plumes\nLa pluie a dessiné * des îles sur le pré')
    click('apercu')
    click('editer:0')
    p.fill('#oe-champ0','Le jardin se réveille')
    click('valider:0')
    pose(p)
    snap('ajout')
    for k, v in [('titre','Le jardin au matin'),('maitre','Camille'),('source','Carnet de voyage')]:
        p.fill('#oe-'+k,v)
    click('sauver')
    click('joindre')
    p.set_input_files('#oe-son', dict(name='vent',mimeType='application/octet-stream',buffer=vent(4)))
    p.fill('#oe-nom0', 'Solo')
    click('attacher')
    p.wait_for_selector('a[href$="/caler"]')
    snap('avant')
    p.locator('a[href$="/caler"]').click()
    p.wait_for_selector('#oe-rang')
    assert not p.locator('#oe-ecoute').is_visible(), 'rien à vérifier à l’oreille tant qu’aucun vers n’est repéré'
    click('jouer')
    click('cal-next')
    p.wait_for_timeout(700)
    click('cal-next')
    click('jouer')
    snap('atelier')
    # Vérifier à l'oreille : chaque début s'écoute seul, se corrige de 0,1 s, et la place est retenue.
    lire = "()=>new Promise(ok=>{const o=indexedDB.open('turath-oeuvres-1');o.onsuccess=()=>{const q=o.result.transaction('textes').objectStore('textes').getAll();q.onsuccess=()=>{o.result.close();const x=q.result.find(x=>x.f.titre==='Le jardin au matin');ok({r:x.f.pistes[0].reperes.map(r=>r[0]),v:x.verifie||{}})}}})"
    placer = lambda ms: p.evaluate("ms=>{const r=document.querySelector('#oe-temps');r.value=ms;r.dispatchEvent(new Event('input',{bubbles:true}))}", ms)
    avant = p.evaluate(lire)['r']
    assert len(avant) == 2, avant
    click('cal-oreille')
    attendre(p, "document.querySelector('#oe-rang').textContent==='Début 1 sur 2'")
    assert p.locator('#oe-attendu .oe-actif').count() == 1 and not p.locator('.oe-touches').is_visible()
    p.wait_for_selector('.oe-juge [data-oe=cal-juste]')
    lisible(p, '#oe-page', ('ivory', 'oreille', width), degrades=True)
    snap('oreille')
    assert p.get_by_role('button', name='Juste, suivant ›', exact=True).is_visible()
    # Agrandi, le vers à juger ne passe pas sous les boutons.
    agrandir = "z=>{const h=document.documentElement;h.classList.toggle('lv-zoom',z>1);h.style.setProperty('--lv-zoom',z)}"
    p.evaluate(agrandir, 1.5)
    click('cal-encore')
    attendre(p, "[...document.querySelectorAll('#oe-attendu .oe-vers b')].every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=document.querySelector('.oe-barre').getBoundingClientRect().top})")
    snap('oreille-agrandie')
    p.evaluate(agrandir, 1)
    click('cal-encore')
    # Un passage que personne n'a entendu ne compte pas, et un second toucher trop rapide non plus. L'avis qui le dit ne couvre pas ce qui sert à juger.
    placer(0)
    p.locator('.oe-juge [data-oe=cal-juste]').dispatch_event('click')
    attendre(p, "document.querySelector('#status').textContent.includes('Écoute d’abord ce passage.')")
    assert p.evaluate("document.querySelector('#status').getBoundingClientRect().bottom<=document.querySelector('.oe-juge').getBoundingClientRect().top"), 'l’avis couvre les boutons'
    assert p.locator('#oe-rang').text_content() == 'Début 1 sur 2'
    entendu(p)
    p.locator('.oe-juge [data-oe=cal-juste]').dblclick()
    p.wait_for_timeout(300)
    assert p.locator('#oe-rang').text_content() == 'Début 2 sur 2' and p.evaluate(lire)['r'] == avant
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
    # Touché deux fois vite, le repère bouge deux fois, et rien d'autre ne naît ; à partir du quatrième pas du même côté, une demi-seconde à la fois.
    for sens, total in ('cal-tard', 1), ('cal-tot', 0):
        p.locator(f'.oe-juge [data-oe={sens}]').dblclick()
        p.wait_for_timeout(300)
        assert p.evaluate(lire)['r'] == [avant[0], avant[1] + (200 if total else 600)], sens
        p.locator(f'.oe-juge [data-oe={sens}]').dblclick()
        p.wait_for_timeout(300)
        assert p.evaluate(lire)['r'] == [avant[0], avant[1] + 800 * total], sens
    entendu(p)
    p.locator('.oe-juge [data-oe=cal-juste]').dblclick()
    attendre(p, "document.querySelector('#status').textContent.includes('Tous les débuts sont vérifiés')")
    p.wait_for_timeout(200)
    assert p.locator('.oe-touches').is_visible() and p.evaluate(lire) == {'r': avant, 'v': {}}, 'le toucher de trop ne pose rien'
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
    pose(p)
    # Ce fichier n'a pas de nom qui dise ce qu'il est : son contenu suffit.
    p.evaluate("location.hash='oeuvres/ajouter'")
    p.set_input_files('#oe-fichiers', fichier)
    p.wait_for_selector('#oe-voix')
    assert p.locator('#oe-voix option').count()==1

    # Une voix préparée ailleurs arrive pendant que l'œuvre est ouverte : elle s'ajoute, s'ouvre, et devient « vérifiée » une fois jugée jusqu'au bout.
    with zipfile.ZipFile(fichier) as z:
        f = json.loads(z.read('oeuvre.json'))
    assert [t['type'] for t in f['pistes']] == ['audio/wav'], 'le format se lit dans le son, pas dans ce que dit l’appareil'
    son = vent(5)
    f['pistes'] = [dict(id='groupe-exact', nom='Groupe · à vérifier', duree=12000, type='audio/wav', octets=len(son), sha256=hashlib.sha256(son).hexdigest(),
                        reperes=[[400, 0, 1], [2500, 1, 1], [5000, 2, 1]])]
    envoi = io.BytesIO()
    with zipfile.ZipFile(envoi, 'w') as z:
        z.writestr('oeuvre.json', json.dumps(f))
        z.writestr('groupe-exact.audio', son)
    p.evaluate("location.hash='oeuvres/ajouter'")
    p.set_input_files('#oe-fichiers', dict(name='recu.zip', mimeType='application/zip', buffer=envoi.getvalue()))
    attendre(p, "document.querySelectorAll('#oe-voix option').length===2")
    voix = p.evaluate("[...document.querySelector('#oe-voix').options].map(o=>o.text+(o.selected?' *':''))")
    assert voix == ['Solo', 'Groupe · à vérifier *'], voix
    click('plus')
    p.locator('#oe-dialog a[href$="/caler"]').click()
    rang = lambda n: attendre(p, f"document.querySelector('#oe-rang').textContent==='Début {n} sur 3'")
    titre = lambda t: attendre(p, f"document.querySelector('.oe-atelier header small')?.textContent.endsWith('Groupe · {t}')")
    titre('à vérifier')
    click('cal-oreille')
    for n in 1, 2:
        rang(n)
        juste(p)
    rang(3)
    # Un début déjà jugé bouge avant la fin de la vérification : l'oreille repart de lui, et non du suivant.
    click('cal-fini')
    p.locator('.oe-atelier summary').click()
    click('cal-plus:0')
    click('cal-minus:0')
    click('cal-oreille')
    for n in 1, 2, 3:
        rang(n)
        juste(p)
    titre('vérifiée')
    # Un repère déplacé ensuite remet la voix « à vérifier » : l'oreille n'entend que lui, et tout s'écoute encore si on le veut.
    click('cal-plus:1')
    titre('à vérifier')
    attendre(p, "document.querySelector('#oe-ecoute').textContent.startsWith('Écouter le passage à vérifier')")
    click('cal-tout')
    rang(1)
    click('cal-fini')
    click('cal-oreille')
    for n in 1, 2, 3:
        rang(n)
        juste(p)
    titre('vérifiée')
    click('cal-plus:1')
    click('cal-oreille')
    attendre(p, "document.querySelector('#oe-rang').textContent==='Début 1 sur 1'&&document.querySelector('.oe-instant').textContent.startsWith('0:02,7')")
    juste(p)
    titre('vérifiée')
    click('cal-minus:1')
    click('cal-oreille')
    juste(p)
    titre('vérifiée')
    # Un vers remis par « Insérer ici » garde son début, que l'ancien repère soit retiré avant ou après : ce n'est pas une reprise.
    liste = lambda *l: attendre(p, "JSON.stringify([...document.querySelectorAll('#oe-reperes [data-oe^=\"cal-play\"]')].map(b=>b.textContent))===" + json.dumps(json.dumps(list(l), ensure_ascii=False, separators=(',', ':')), ensure_ascii=False))
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '5.00 s · V3 / 1')
    p.fill('#oe-ins', '2')
    placer(3000)
    click('cal-insert')
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '3.00 s · V2', '5.00 s · V3 / 1')
    click('cal-remove:1')
    liste('0.40 s · V1 / 1', '3.00 s · V2 / 1', '5.00 s · V3 / 1')
    click('cal-remove:1')
    placer(2600)
    click('cal-insert')
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '5.00 s · V3 / 1')
    # Sur un vers repris (Kurel), le début retiré puis remis plus tôt reste le début, et la reprise reste la reprise.
    placer(3600)
    click('cal-insert')
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '3.60 s · V2', '5.00 s · V3 / 1')
    click('cal-remove:1')
    liste('0.40 s · V1 / 1', '3.60 s · V2 / 1', '5.00 s · V3 / 1')
    placer(2200)
    click('cal-insert')
    liste('0.40 s · V1 / 1', '2.20 s · V2 / 1', '3.60 s · V2', '5.00 s · V3 / 1')
    click('cal-remove:2')
    liste('0.40 s · V1 / 1', '2.20 s · V2 / 1', '5.00 s · V3 / 1')
    click('cal-remove:1')
    placer(2600)
    click('cal-insert')
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '5.00 s · V3 / 1')
    # Sans aucun début, il n'y a rien à vérifier à l'oreille : le bouton s'efface, et revient avec eux.
    placer(1500)
    click('cal-half')
    for k in 0, 1, 1:
        click('cal-remove:' + str(k))
    liste('1.50 s · V1 / 2')
    assert not p.locator('#oe-ecoute').is_visible()
    for _ in range(4):
        click('cal-undo')
    liste('0.40 s · V1 / 1', '2.60 s · V2 / 1', '5.00 s · V3 / 1')
    assert p.locator('#oe-ecoute').is_visible()
    titre('à vérifier')
    click('cal-oreille')
    for n in 1, 2, 3:
        rang(n)
        juste(p)
    titre('vérifiée')
    # Dans l'application Android, deux envois : le texte et les repères, ou la fiche ; les sons restent.
    p.evaluate("window.TurathSave={postMessage:s=>{window.copie=s}}")
    click('export')
    assert [b.get_attribute('data-oe') for b in p.locator('#oe-dialog [data-oe]').all()] == ['sans', 'fiche', 'fin'], 'le son ne passe pas par là'
    click('sans')
    attendre(p, '!!window.copie')
    parti = json.loads(p.evaluate('window.copie'))
    assert [t['nom'] for t in parti['pistes']] == ['Solo', 'Groupe · vérifiée'] and parti['pistes'][1]['reperes'] == [[400, 0, 1], [2600, 1, 1], [5000, 2, 1]], parti['pistes']
    pose(p)
    assert not p.locator('#oe-dialog').count()
    p.evaluate('delete window.copie')
    click('export')
    click('fiche')
    attendre(p, '!!window.copie')
    envoyee = json.loads(p.evaluate('window.copie'))
    assert envoyee['schema'] == 'turath-fiche-1' and envoyee['nom'] == 'TURATH-le-jardin-au-matin.txt', envoyee
    lignes = envoyee['texte'].split('\n')
    assert lignes[:6] == ['Titre : Le jardin au matin', 'Cheikh : Camille', 'Genre : Poème', 'Source du texte : Carnet de voyage', 'Voix : Solo', 'Voix : Groupe'], lignes[:8]
    assert lignes[7:9] == ['1', 'Le jardin se réveille * sous un voile de brume'], lignes[6:10]
    pose(p)
    assert not p.locator('#oe-dialog').count()
    p.evaluate("delete window.TurathSave;delete window.copie")
    p.evaluate("location.hash='oeuvres/ajouter/coller'")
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
        lisible(p, '#oe-page', (theme, 'fiche', width), degrades=True)
        p.evaluate("location.hash='oeuvres'")
        p.wait_for_selector('.oe-ligne')
        lisible(p, '#oe-page', (theme, 'accueil', width), degrades=True)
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
    pose(p)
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
    check_ajout(browser, route, entry, width, height, capture)
    if width == 393:
        check_incidents(browser, route, entry, width, height, capture)
