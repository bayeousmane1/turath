"""Mushaf Warsh dans la page réellement livrée, avec deux livrets dessinés (des traits et des numéros, aucun texte coranique)."""
from pathlib import Path
import base64
import json
import re

from playwright.sync_api import expect

from kamil.check_kamil import PONT

HERE = Path(__file__).resolve().parent
ESSAI = (HERE / 'livret_essai.js').read_text(encoding='utf-8')
# Juz 2 : 2:142 à 2:153, quatre pages. Juz 3 : 2:284 à 2:287, puis la sourate 3 sous son bandeau.
FAIRE = '(async()=>{' + ESSAI + """
const b64=b=>{let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};
return[await LivretEssai.fabriquer({juz:2,s:2,a:142},LivretEssai.dessiner),await LivretEssai.fabriquer({juz:3,s:2,a:284,titre:1},LivretEssai.dessiner)].map(b64)})()"""
ENCRES = {'papier': ((29, 26, 20), (11, 92, 71), (164, 106, 16)), 'blanc': ((0, 0, 0), (11, 92, 71), (154, 97, 9)), 'nuit': ((239, 230, 208), (99, 185, 158), (227, 183, 92))}


def check_mushaf(browser, route, entry, width, height, capture):
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs, defauts = [], []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
    page.route('**/*', route)
    page.add_init_script(PONT)
    page.goto(entry + '#mushaf')
    mu = page.locator('.mu')
    feuille = mu.locator('#mu-feuille')
    dit = page.locator('#mu-dit')
    ouvert = width / height > 1.12  # deux pages côte à côte

    def vue(nom):
        capture(page, f'Mushaf-{nom}-{width}')
        defauts.extend((nom, f) for f in page.evaluate("""()=>{const L=document.documentElement.clientWidth,o=[];for(const e of document.querySelectorAll('.mu *')){const r=e.getBoundingClientRect();
          if(!r.width||e.closest('svg,.mu-piste')||getComputedStyle(e).visibility==='hidden')continue;if(r.right>L+1||r.left<-1)o.push('déborde '+e.className+' '+r.right);
          if(e.matches('button,label.mu-choix,a.km-rond,a.k-or,a.km-contour,.mu-part a,input')&&(r.height<42||r.width<40))o.push('petit '+e.className+' '+e.textContent.slice(0,20)+' '+r.width+'x'+r.height)}return o.slice(0,6)}"""))

    def peinte(p):
        expect(mu.locator(f'[data-p="{p}"][data-fait]')).to_be_visible()

    def barres(montrer):
        """Un appui au milieu de la page montre ou cache les commandes."""
        if ('mu-nu' in mu.locator('.mu-l').get_attribute('class')) == montrer:
            page.mouse.click(width / 2, height * .62)
        expect(mu.locator('.mu-l')).to_have_class(re.compile('mu-l$' if montrer else 'mu-nu'))

    def point(p, x, y):
        r = mu.locator(f'[data-p="{p}"]').bounding_box()
        return r['x'] + x / 800 * r['width'], r['y'] + y / 1200 * r['height']

    def couleur(p, x, y):
        return tuple(page.evaluate("""([p,x,y])=>{const c=document.querySelector(`[data-p="${p}"] canvas`);return[...c.getContext('2d').getImageData(x/800*c.width,y/1200*c.height,1,1).data]}""", [p, x, y]))

    # Étagère vide : rien n'est fourni avec l'application.
    expect(mu.get_by_role('heading', name='Le Coran, page par page')).to_be_visible()
    expect(mu.locator('.mu-absent')).to_have_count(30)
    vue('vide')
    livrets = [base64.b64decode(x) for x in page.evaluate(FAIRE)]
    casse = bytearray(livrets[0])
    casse[len(casse) // 2] ^= 255
    choix = mu.locator('#mu-fichiers')
    choix.set_input_files([{'name': 'photo.zip', 'mimeType': 'application/zip', 'buffer': b'pas un livret'}, {'name': 'juz2.zip', 'mimeType': 'application/zip', 'buffer': bytes(casse)}])
    expect(mu.locator('#mu-etat')).to_contain_text('photo.zip : Ce fichier n’est pas un livret du mushaf')
    expect(mu.locator('#mu-etat')).to_contain_text('Le livret du juz 2 est abîmé : demandez-le de nouveau.')
    expect(mu.locator('.mu-absent')).to_have_count(30)
    choix.set_input_files([{'name': f'juz{i}.zip', 'mimeType': 'application/zip', 'buffer': b} for i, b in enumerate(livrets, 2)])
    expect(dit).to_have_text('2 livrets ajoutés.')
    expect(mu.locator('.mu-etagere img')).to_have_count(2)
    expect(mu.locator('.mu-gestion')).to_contain_text('2 livrets sur 30')

    # Recherche : un verset, une sourate, un livret absent.
    q = mu.locator('#mu-q')
    trouve = mu.locator('#mu-trouve')
    q.fill('2:145')
    expect(trouve.locator('a')).to_have_attribute('href', '#mushaf/v/2:145')
    expect(trouve).to_contain_text('Juz 2 · page 2')
    q.fill('imran')
    expect(trouve.locator('a')).to_have_attribute('href', '#mushaf/v/3:1')
    q.fill('18:10')
    expect(trouve).to_contain_text('Le livret du juz 15 n’est pas encore sur cet appareil.')
    vue('etagere')
    q.fill('2:145')
    q.press('Enter')

    # Première lecture : l'aide, puis les commandes s'effacent seules. Le verset cherché est en lumière, sur ses deux pages.
    peinte(0)
    expect(mu.locator('.mu-aide')).to_be_visible()
    expect(mu.locator('[data-p="0"] .mu-eclat rect')).to_have_count(2)
    expect(mu.locator('[data-p="1"] .mu-eclat rect')).to_have_count(2)
    vue('aide')
    mu.get_by_role('button', name='Commencer à lire').click()
    expect(mu.locator('.mu-titre')).to_contain_text('Juz 2 · pages 2 et 3' if ouvert else 'Juz 2 · page 2')
    expect(mu.locator('.mu-l')).to_have_class(re.compile('mu-nu'))
    vue('page')

    # Les couleurs : l'encre, le cadre et les numéros, dans les trois teintes. Les pages paires s'ouvrent à droite.
    if ouvert:
        assert mu.locator('[data-p="0"]').bounding_box()['x'] > mu.locator('[data-p="1"]').bounding_box()['x']
    for teinte, attendu in ENCRES.items():
        barres(True)
        mu.locator(f'[data-m="teinte:{teinte}"]').click()
        # Un mot de la première ligne, le trait du cadre, le cercle d'un verset.
        page.wait_for_timeout(350)
        for lu, voulu in zip((couleur(0, 96, 128), couleur(0, 43, 600), couleur(0, 343, 223)), attendu):
            assert lu[3] > 200 and max(abs(a - b) for a, b in zip(lu, voulu)) < 26, (teinte, lu, voulu)
        assert couleur(0, 760, 600)[3] == 0, 'la marge reste transparente'
    vue('nuit')
    mu.locator('[data-m="teinte:papier"]').click()

    # Le numéro d'un verset ouvre sa feuille ; explication, note et copie du texte Warsh numérique.
    page.mouse.click(*point(0, 368, 595))
    expect(feuille.get_by_role('heading')).to_contain_text('verset 143')
    expect(mu.locator('[data-p="0"] .mu-eclat rect')).to_have_count(5)
    vue('verset')
    feuille.get_by_role('button', name='Explication').click()
    expect(page.locator('#q-modal .tf-core')).to_be_visible()
    page.locator('#q-modal [data-q=close]').first.click()
    page.evaluate("()=>{window.__copie='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copie=t}}})}")
    feuille.get_by_role('button', name='Copier').click()
    expect(dit).to_have_text('Verset copié.')
    # 2:143 porte le numéro 142 dans le compte de Médine, celui du texte copié.
    copie = page.evaluate('__copie')
    assert len(copie) > 100 and copie.endswith('﴿١٤٢﴾\n[البقرة : 142، رواية ورش]'), copie[-60:]
    page.go_back()
    expect(feuille).to_be_hidden()
    expect(mu.locator('.mu-eclat rect')).to_have_count(0)

    # Appui long sur le texte, loin du numéro.
    page.mouse.click(*point(0, 300, 420), button='right')
    expect(feuille.get_by_role('heading')).to_contain_text('verset 143')
    feuille.get_by_role('button', name='Fermer').click()
    expect(feuille).to_be_hidden()

    # Signet, sommaire, tourner les pages au clavier, au bord et avec le curseur.
    barres(True)
    mu.get_by_role('button', name='Signet sur cette page').click()
    expect(mu.locator('[data-p="0"]')).to_have_class(re.compile('mu-marque'))
    mu.get_by_role('button', name='Sommaire du livret').click()
    expect(feuille.locator('.mu-signets a')).to_have_count(1)
    vue('sommaire')
    feuille.get_by_role('button', name='Fermer').click()
    expect(feuille).to_be_hidden()
    mu.locator('.mu-piste').focus()
    page.keyboard.press('ArrowLeft')
    peinte(2 if ouvert else 1)
    expect(mu.locator('.mu-titre small')).to_have_text('Juz 2 · pages 4 et 5' if ouvert else 'Juz 2 · page 3')
    page.keyboard.press('ArrowRight')
    expect(mu.locator('.mu-titre small')).to_have_text('Juz 2 · pages 2 et 3' if ouvert else 'Juz 2 · page 2')
    barres(False)
    page.wait_for_timeout(350)
    page.mouse.click(4, height / 2)
    expect(mu.locator('.mu-titre small')).to_have_text('Juz 2 · pages 4 et 5' if ouvert else 'Juz 2 · page 3')
    barres(True)
    mu.locator('#mu-curseur').fill('1' if ouvert else '3')
    expect(mu.locator('.mu-titre small')).to_have_text('Juz 2 · pages 4 et 5' if ouvert else 'Juz 2 · page 5')
    mu.locator('.mu-piste').focus()
    page.keyboard.press('ArrowLeft')
    expect(mu.get_by_role('heading', name='Fin du juz 2')).to_be_visible()
    expect(mu.locator('.mu-titre b')).to_have_text('Fin du livret')
    vue('fin')
    mu.get_by_role('link', name='Ouvrir le juz 3').click()

    # Juz 3 : le bandeau prend la couleur du cadre ; deux appuis agrandissent, deux autres rendent la page entière.
    peinte(1 if ouvert else 0)
    if not ouvert:
        mu.locator('.mu-piste').focus()
        page.keyboard.press('ArrowLeft')
    peinte(1)
    expect(mu.locator('.mu-titre b')).to_contain_text(' · ')
    bandeau = couleur(1, 200, 283)
    assert max(abs(a - b) for a, b in zip(bandeau, ENCRES['papier'][1])) < 26, bandeau
    page.wait_for_timeout(350)
    avant = mu.locator('[data-p="1"]').bounding_box()['width']
    page.mouse.dblclick(*point(1, 380, 900))
    page.wait_for_timeout(400)
    grand = mu.locator('[data-p="1"]').bounding_box()['width']
    assert abs(grand / avant - 2.2) < .05, (avant, grand)
    vue('agrandie')
    page.mouse.dblclick(*point(1, 380, 900))
    page.wait_for_timeout(400)
    assert abs(mu.locator('[data-p="1"]').bounding_box()['width'] - avant) < 1

    # Au retour : la dernière page, le signet et les livrets sont toujours là.
    page.goto(entry + '#quran')
    page.reload()
    page.goto(entry + '#mushaf')
    expect(mu.locator('.mu-etagere img')).to_have_count(2)
    expect(mu.locator('.mu-une')).to_contain_text('Juz 3 · page 2' if ouvert else 'Juz 3 · page 3')
    expect(mu.locator('.mu-signets a')).to_have_attribute('href', '#mushaf/2/1')
    vue('retour')

    # Une part du Khatm Kamil, lue sur la page imprimée : sa fin est marquée, et la flèche ramène à la part.
    huitiemes = json.loads((HERE.parent / 'kamil' / 'bornes.json').read_text())['warsh']['thumn']
    code = page.evaluate("s=>__km.serveur('new',{admin:'a'.padEnd(24,'_'),t:'Essai',r:'w',m:'thumn',s,g:0}).c", huitiemes)
    page.evaluate("location.hash='#kamil'")
    page.locator('#km-c').fill(code)
    page.get_by_role('button', name='Rejoindre').click()
    expect(page.locator('.k-hero')).to_contain_text('Essai')
    part = f'#kamil/{code}/lire/1/148'  # 2:141 à 2:146 dans le compte de Médine, 2:142 à 2:147 sur la page imprimée
    page.evaluate('h=>{location.hash=h}', part)
    expect(page.locator('#km-texte [data-i]').first).to_be_visible()
    page.get_by_role('link', name='Lire sur la page du mushaf').click()
    peinte(0)
    barres(True)
    fin = mu.locator('.mu-part')
    if not ouvert:
        expect(fin).to_have_text('Votre part finit page 3, au verset 147.')
        mu.get_by_role('button', name='Page suivante').click()
        peinte(1)
    expect(fin).to_contain_text('Votre part finit ici, au verset 147.')
    expect(mu.locator('.mu-eclat circle')).to_have_count(1)
    vue('part')
    if not ouvert:
        barres(False)
        vue('fin-part')
        mu.locator('.mu-fini').click()
    else:
        fin.get_by_role('link', name='Terminer').click()
    expect(page.get_by_role('button', name='J’ai terminé ma lecture')).to_be_visible()
    assert page.evaluate('location.hash') == part

    # Retirer les livrets : l'étagère redevient vide, la place et les signets attendent leur retour.
    page.evaluate("location.hash='#mushaf'")
    mu.get_by_role('button', name='Retirer des livrets').click()
    vue('retirer')
    feuille.get_by_role('button', name='Retirer tous les livrets').click()
    expect(mu.locator('.mu-absent')).to_have_count(30)
    assert page.evaluate("JSON.parse(localStorage['turath.mushaf.1']).signets.length") == 1
    assert not erreurs, erreurs
    assert not defauts, defauts
    page.close()
