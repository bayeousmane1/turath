"""La page des invités de la Séance dans un navigateur : la fiche, l'étape en direct, l'agenda, le partage, trois langues,
la coupure de réseau et la réouverture sans réseau.
Usage : python3 check_page.py [dossier de captures]. Le serveur d'essai applique les règles de coeur.js ; les noms sont inventés."""
from pathlib import Path
import json
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from controles import lisible  # noqa: E402

PORT = 8773
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
RACINE = f'http://127.0.0.1:{PORT}/s/'
jeton = lambda nom: str(nom).ljust(24, '_')
# L'horloge de la page est arrêtée un jeudi soir, pour que « aujourd'hui » ne dépende pas du jour de l'essai.
HORLOGE = """(()=>{const T=Date.UTC(2026,11,31,20,0,0),D=Date;class F extends D{constructor(...a){if(a.length)super(...a);else super(T)}static now(){return T}}window.Date=F})();"""
ETAPES = [{'id': 'ouverture1', 't': 'Accueil des invités', 'h': '21:00', 'k': '', 'c': ''},
          {'id': 'kamil00001', 't': 'Khatm Kamil', 'h': '21:15', 'k': 'k', 'c': 'KAM234'},
          {'id': 'dollu00001', 't': 'Lecture du recueil', 'h': '', 'k': 'd', 'c': 'DUV345'},
          {'id': 'partage001', 't': 'Distribution Qaṣâ’id', 'h': '', 'k': 'q', 'c': ''},
          {'id': 'cloture001', 't': 'Clôture', 'h': '', 'k': '', 'c': ''}]
FICHE = {'t': 'Veillée d’essai', 'g': 'Cercle des Jardins', 'l': 'Salle du marché', 'n': 'Bienvenue à tous.', 'd': '2026-12-31', 'j': -1, 'h': '21:00', 'e': ETAPES}


def ask(route, body=None):
    request = urllib.request.Request(f'http://127.0.0.1:{PORT}{route}', body, {'Content-Type': 'application/json'})
    return urllib.request.urlopen(request, timeout=10).read()


def api(action, **data):
    return json.loads(ask('/api', json.dumps({'p_action': action, 'p_data': data}).encode()))


def until(page, expression, seconds=9):
    """La politique de sécurité interdit eval : l'attente se fait ici plutôt que dans la page."""
    end = time.time() + seconds
    while not page.evaluate(expression):
        assert time.time() < end, (expression, ' '.join(page.locator('body').inner_text().split())[:400])
        page.wait_for_timeout(60)


def capture(page, name):
    width, limit = page.evaluate('document.documentElement.scrollWidth'), page.viewport_size['width']
    if SHOTS:
        page.screenshot(path=SHOTS / f'sn-page-{name}.png')
    assert width <= limit, f'{name} déborde : {width} > {limit}'
    unnamed = page.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.textContent.trim()&&!b.getAttribute('aria-label')).length")
    assert unnamed == 0, f'{name} : {unnamed} bouton sans nom'


def main():
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(['node', str(HERE / 'essai/serveur.cjs'), str(PORT)], stdout=subprocess.PIPE)
    server.stdout.readline()
    errors = []
    try:
        with sync_playwright() as play:
            browser = play.chromium.launch()

            def phone(url, width=393, height=852, locale='fr-FR', workers='block', partage=False):
                context = browser.new_context(viewport={'width': width, 'height': height}, locale=locale, timezone_id='Africa/Dakar', has_touch=width < 900,
                                              is_mobile=width < 900, service_workers=workers, accept_downloads=True, permissions=['clipboard-read', 'clipboard-write'])
                context.add_init_script(HORLOGE + ("navigator.share=function(d){window.__partage=d;return Promise.resolve()};" if partage else ''))
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
                page.goto(RACINE + url)
                return page

            fiche(phone)
            langues(phone)
            entree(phone)
            passee(phone)
            coupures(phone)
            browser.close()
        assert not errors, errors[:5]
        print('PASS page des invités de la Séance : aucune erreur ni violation de la politique de sécurité')
    finally:
        server.kill()


texte = lambda p, s: ' '.join(p.locator(s).first.inner_text().split())
revenir = lambda p: p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")


def fiche(phone):
    """La fiche telle qu'un invité la voit, l'étape en direct, l'agenda et le partage."""
    admin = jeton('organisateur')
    code = api('new', admin=admin, f=FICHE)['c']
    awa = phone('#' + code)
    awa.wait_for_selector('.sn-fiche')
    assert texte(awa, '.sn-heros h1') == 'Veillée d’essai' and texte(awa, '.sn-puce').upper() == 'SÉANCE · CERCLE DES JARDINS', texte(awa, '.sn-puce')
    assert 'Jeudi 31 décembre · 21:00' in texte(awa, '.sn-reperes') and 'Salle du marché' in texte(awa, '.sn-reperes'), texte(awa, '.sn-reperes')
    assert texte(awa, '.sn-reperes em').upper() == 'AUJOURD’HUI' and texte(awa, '.sn-mot') == 'Bienvenue à tous.'
    assert awa.title() == 'Veillée d’essai' and awa.evaluate("document.documentElement.lang+document.documentElement.dir") == 'frltr'
    assert awa.locator('.sn-e').count() == 5 and not awa.locator('.sn-moment,button.sn-pt').count(), 'ni étape en cours, ni outil d’organisateur'
    # Une étape qui porte le nom de ce qu'elle ouvre dit à quoi il sert ; une autre dit ce qu'elle ouvre.
    assert texte(awa, '.sn-e:nth-child(2) small') == '21:15 · Prendre une part du Coran et la lire' and texte(awa, '.sn-e:nth-child(3) small') == 'Dollu'
    assert awa.locator('.sn-e:nth-child(2) a.sn-ouvrir').get_attribute('href') == '../k/#KAM234' and awa.locator('.sn-e:nth-child(3) a.sn-ouvrir').get_attribute('href') == '../d/#DUV345'
    assert awa.locator('.sn-attente').count() == 1 and texte(awa, '.sn-e:nth-child(4) .sn-attente') == 'Bientôt'
    assert texte(awa, '.pg-pied') == 'Cette page se met à jour toute seule pendant la séance.'
    # Le titre, les repères et le mot d'accueil respirent : aucune ligne n'est collée à la précédente.
    marges = awa.evaluate("['.sn-reperes','.sn-mot'].map(s=>{const e=document.querySelector(s);return Math.round(e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom)})")
    assert min(marges) >= 12, marges
    assert awa.evaluate("parseFloat(getComputedStyle(document.querySelector('.sn-etapes')).paddingLeft)") >= 8
    capture(awa, 'fiche')
    lisible(awa, 'body', 'fiche')
    assert api('get', c=code, admin=admin)['vus'] == 1, 'un appareil a ouvert la fiche'

    # L'organisateur lance le Kamil : l'étape s'affiche, avec son grand bouton.
    assert api('cur', c=code, admin=admin, id='kamil00001')['cur'] == 'kamil00001'
    revenir(awa)
    awa.wait_for_selector('.sn-moment')
    assert texte(awa, '.sn-moment h2') == 'Khatm Kamil' and texte(awa, '.sn-moment .sn-quoi') == 'Prendre une part du Coran et la lire'
    assert texte(awa, '.sn-moment a.sn-or') == 'Ouvrir le Khatm Kamil' and awa.locator('.sn-moment a.sn-or').get_attribute('href') == '../k/#KAM234'
    assert texte(awa, '.sn-suite') == 'Ensuite : Lecture du recueil'
    assert awa.locator('.sn-e.sn-fait').count() == 1 and awa.locator('.sn-e.sn-cours[aria-current=step]').count() == 1 and 'En cours' in texte(awa, '.sn-e.sn-cours small')
    capture(awa, 'direct')
    lisible(awa, 'body', 'en direct')
    # Le bouton mène à la page du Kamil, juste à côté de celle-ci ; au retour, la fiche est là.
    awa.locator('.sn-moment a.sn-or').tap()
    awa.wait_for_selector('#voisine')
    assert awa.url == f'http://127.0.0.1:{PORT}/k/#KAM234', awa.url
    awa.go_back()
    awa.wait_for_selector('.sn-moment')

    # Une étape dont le lien n'est pas encore prêt le dit ; dès que l'organisateur le rattache, le bouton apparaît.
    api('cur', c=code, admin=admin, id='partage001')
    revenir(awa)
    until(awa, "(document.querySelector('.sn-moment h2')||{}).textContent==='Distribution Qaṣâ’id'")
    assert texte(awa, '.sn-moment .sn-patience') == 'Le lien sera ajouté ici dès qu’il sera prêt.' and not awa.locator('.sn-moment a').count()
    assert awa.locator('.sn-e.sn-fait').count() == 3
    api('set', c=code, admin=admin, f={**FICHE, 'e': [dict(x, c='DST456') if x['id'] == 'partage001' else x for x in ETAPES]})
    revenir(awa)
    awa.wait_for_selector('.sn-moment a.sn-or')
    assert awa.locator('.sn-moment a.sn-or').get_attribute('href') == '../d/#DST456' and texte(awa, '.sn-moment a.sn-or') == 'Ouvrir la distribution'
    assert texte(awa, '.sn-moment h2') == 'Distribution Qaṣâ’id', 'l’étape en cours survit à une modification'

    # L'agenda : un fichier que tous les agendas savent lire, à la bonne date, avec le lien de la séance.
    with awa.expect_download() as recu:
        awa.locator('[data-sn=agenda]').tap()
    assert recu.value.suggested_filename == 'seance.ics'
    ics = Path(recu.value.path()).read_bytes().decode()
    assert ics.startswith('BEGIN:VCALENDAR\r\n') and ics.endswith('END:VCALENDAR\r\n'), ics[:80]
    for ligne in ('DTSTART:20261231T210000', 'DURATION:PT2H', 'SUMMARY:Veillée d’essai · Cercle des Jardins', 'LOCATION:Salle du marché', f'URL:{RACINE}#{code}', f'UID:seance-{code}@turath'):
        assert ligne + '\r\n' in ics, (ligne, ics)
    assert 'RRULE' not in ics

    # Le partage : sans menu de partage, le lien est copié.
    awa.locator('[data-sn=partager]').tap()
    until(awa, "document.querySelector('#avis').textContent.includes('Lien copié.')")
    assert awa.evaluate('navigator.clipboard.readText()') == f'{RACINE}#{code}'
    awa.context.close()
    # Avec le menu de partage du téléphone : l'invitation entière, prête pour WhatsApp.
    binta = phone('#' + code, partage=True)
    binta.wait_for_selector('.sn-fiche')
    binta.locator('[data-sn=partager]').tap()
    until(binta, '!!window.__partage')
    envoi = binta.evaluate('window.__partage')
    assert envoi['title'] == 'Veillée d’essai', envoi
    assert envoi['text'] == ('*Veillée d’essai* · Cercle des Jardins\nJeudi 31 décembre · 21:00\nSalle du marché\n\n'
                             f'Programme, Khatm Kamil, Dollu, Distribution Qaṣâ’id : un seul lien, sans application.\n{RACINE}#{code}'), envoi['text']
    assert api('get', c=code, admin=admin)['vus'] == 2
    binta.context.close()

    # Ce que l'organisateur écrit s'affiche comme du texte, jamais comme de la page.
    piege = api('new', admin=jeton('piege'), f={'t': '<b>Soir</b> & "amis"', 'g': '<i>x</i>', 'l': '<img src=x>', 'n': '<u>mot</u>', 'd': '', 'j': 4, 'h': '',
                                                'e': [{'id': 'ouverture1', 't': '<s>Accueil</s>', 'h': '', 'k': '', 'c': ''}]})['c']
    page = phone('#' + piege)
    page.wait_for_selector('.sn-fiche')
    assert texte(page, '.sn-heros h1') == '<b>Soir</b> & "amis"' and not page.locator('.sn-fiche :is(b b,i,img,u,s)').count()
    assert texte(page, '.sn-reperes li') == 'Chaque jeudi AUJOURD’HUI' or texte(page, '.sn-reperes li').upper() == 'CHAQUE JEUDI AUJOURD’HUI', texte(page, '.sn-reperes li')
    # Chaque semaine : l'agenda répète le rendez-vous, sur la journée entière faute d'heure.
    with page.expect_download() as recu:
        page.locator('[data-sn=agenda]').tap()
    ics = Path(recu.value.path()).read_bytes().decode()
    assert 'RRULE:FREQ=WEEKLY;BYDAY=TH\r\n' in ics and 'DTSTART;VALUE=DATE:20261231\r\n' in ics and 'DTEND;VALUE=DATE:20270101\r\n' in ics, ics
    page.context.close()

    # Sur un petit téléphone et sur un grand écran, rien ne dépasse.
    for largeur, hauteur in ((360, 640), (1280, 800)):
        page = phone('#' + code, largeur, hauteur)
        page.wait_for_selector('.sn-moment')
        capture(page, f'direct-{largeur}')
        lisible(page, 'body', f'fiche {largeur}')
        page.context.close()

    # L'organisateur supprime la séance : la page le dit, et ne garde rien.
    page = phone('#' + code)
    page.wait_for_selector('.sn-fiche')
    assert page.evaluate("k=>!!localStorage.getItem(k)", 'seance.fiche.' + code)
    assert api('close', c=code, admin=admin)['ok'] == 1
    revenir(page)
    page.wait_for_selector('.pg-rien')
    assert texte(page, '.pg-rien h2') == 'Cette séance n’existe plus' and page.evaluate("k=>localStorage.getItem(k)", 'seance.fiche.' + code) is None
    assert page.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.pg-rien button'));return s.borderTopWidth==='1px'&&s.borderTopStyle==='solid'&&s.backgroundColor!=='rgba(0, 0, 0, 0)'})()"), 'le bouton garde son contour'
    capture(page, 'disparue')
    lisible(page, 'body', 'disparue')
    page.locator('.pg-rien button').tap()
    page.wait_for_selector('.pg-entree input')
    assert page.url == RACINE or page.url == RACINE + '#', page.url
    page.context.close()


def langues(phone):
    """Français, anglais, arabe : au choix de l'invité, ou d'après la langue du téléphone."""
    admin = jeton('langues')
    code = api('new', admin=admin, f={**FICHE, 'd': '', 'j': 4})['c']
    api('cur', c=code, admin=admin, id='kamil00001')
    page = phone('#' + code)
    page.wait_for_selector('.sn-moment')
    assert 'Chaque jeudi · 21:00' in texte(page, '.sn-reperes')
    assert page.locator('#pg-langues button').count() == 3 and page.locator('#pg-langues button[aria-pressed=true]').get_attribute('data-l') == 'fr'
    page.locator('#pg-langues [data-l=en]').tap()
    until(page, "document.documentElement.lang==='en'")
    assert 'Every Thursday · 21:00' in texte(page, '.sn-reperes') and texte(page, '.sn-reperes em').upper() == 'TODAY', texte(page, '.sn-reperes')
    assert texte(page, '.sn-etiq').upper() == 'HAPPENING NOW' and texte(page, '.sn-moment a.sn-or') == 'Open the Khatm Kamil' and texte(page, '.sn-suite') == 'Next: Lecture du recueil'
    assert texte(page, '.sn-gestes') == 'Add to my calendar Share' and texte(page, '.sn-e:nth-child(2) small') == '21:15 · Take a part of the Quran and read it · In progress'
    assert texte(page, '.pg-pied') == 'This page updates by itself during the gathering.' and texte(page, '#pg-quoi') == 'Gathering'
    capture(page, 'en')
    lisible(page, 'body', 'anglais')
    # Le choix est gardé d'une visite à l'autre.
    page.reload()
    page.wait_for_selector('.sn-moment')
    assert page.evaluate("document.documentElement.lang") == 'en' and texte(page, '.sn-gestes') == 'Add to my calendar Share'
    page.locator('#pg-langues [data-l=ar]').tap()
    until(page, "document.documentElement.dir==='rtl'")
    assert page.evaluate("document.documentElement.lang") == 'ar' and 'كل يوم خميس' in texte(page, '.sn-reperes') and texte(page, '.sn-reperes em') == 'اليوم', texte(page, '.sn-reperes')
    assert texte(page, '.sn-gestes') == 'أضِف إلى تقويمي مشاركة' and texte(page, '.sn-etiq') == 'الآن' and texte(page, '.sn-moment a.sn-or') == 'افتح الختمة'
    # De droite à gauche : l'étoile passe à gauche, le numéro de l'étape à droite de son nom.
    assert page.evaluate("(()=>{const h=document.querySelector('.sn-heros').getBoundingClientRect(),e=document.querySelector('.sn-etoile').getBoundingClientRect();return e.left+e.width/2<h.left+h.width/2})()")
    assert page.evaluate("(()=>{const n=document.querySelector('.sn-e .sn-pt').getBoundingClientRect(),t=document.querySelector('.sn-e .sn-corps').getBoundingClientRect();return n.left>t.left})()")
    capture(page, 'ar')
    lisible(page, 'body', 'arabe')
    # L'invitation partagée suit la langue.
    page.context.close()
    page = phone('#' + code, locale='ar-MA', partage=True)
    page.wait_for_selector('.sn-moment')
    assert page.evaluate("document.documentElement.lang+document.documentElement.dir") == 'arrtl', 'un téléphone en arabe ouvre la page en arabe'
    page.locator('[data-sn=partager]').tap()
    until(page, '!!window.__partage')
    lignes = page.evaluate('window.__partage.text').split('\n')
    assert lignes[0] == '*Veillée d’essai* · Cercle des Jardins' and 'كل يوم خميس' in lignes[1] and lignes[-1] == f'{RACINE}#{code}', lignes
    assert lignes[-2] == 'البرنامج، Khatm Kamil، Dollu، توزيع القصائد: رابط واحد، دون تطبيق.', lignes[-2]
    page.context.close()
    for locale, attendu in (('en-GB', 'en'), ('wo-SN', 'fr'), ('fr-SN', 'fr')):
        page = phone('#' + code, locale=locale)
        page.wait_for_selector('.sn-moment')
        assert page.evaluate("document.documentElement.lang") == attendu, (locale, attendu)
        page.context.close()


def entree(phone):
    """Sans code, la page le demande ; un code faux ou incomplet ne mène nulle part."""
    code = api('new', admin=jeton('entree'), f=FICHE)['c']
    page = phone('')
    page.wait_for_selector('.pg-entree input')
    assert texte(page, '.pg-entree h2') == 'Ouvrir une séance' and page.title() == 'Séance'
    capture(page, 'entree')
    lisible(page, 'body', 'entrée')
    page.fill('.pg-entree input', 'abc')
    page.locator('.pg-entree button').tap()
    until(page, "document.querySelector('#avis').textContent.includes('6 lettres ou chiffres')")
    page.fill('.pg-entree input', code.lower())
    page.locator('.pg-entree button').tap()
    page.wait_for_selector('.sn-fiche')
    assert page.url == f'{RACINE}#{code}'
    # Un lien collé en entier marche aussi.
    page.goto(RACINE)
    page.wait_for_selector('.pg-entree input')
    page.fill('.pg-entree input', f'https://bayeousmane1.github.io/turath/s/#{code}')
    page.locator('.pg-entree button').tap()
    page.wait_for_selector('.sn-fiche')
    # Un lien tronqué : la page demande le code. Un code inconnu : elle le dit.
    page.goto(RACINE + '#XY')
    page.wait_for_selector('.pg-entree input')
    assert 'Ce lien est incomplet' in texte(page, '.pg-entree')
    page.goto(RACINE + '#ZZZ999')
    page.wait_for_selector('.pg-rien')
    assert texte(page, '.pg-rien h2') == 'Cette séance n’existe plus'
    # Une adresse abîmée ramène à l'écran du code, jamais à une page vide ; la page dit « vous ».
    abimee = phone('#%E0%A4%A')
    abimee.wait_for_selector('.pg-entree input')
    assert 'Ce lien est incomplet. Écrivez le code' in texte(abimee, '.pg-entree'), texte(abimee, '.pg-entree')
    abimee.context.close()
    page.context.close()


def passee(phone):
    """Une séance dont la date est passée n'est plus « en ce moment », même si l'organisateur a oublié de la terminer ; celle de plusieurs jours l'est encore le lendemain."""
    for jour, encore, agenda in (('2026-12-31', True, True), ('2026-12-30', True, False), ('2026-12-21', False, False)):
        admin = jeton('passee' + jour)
        code = api('new', admin=admin, f={**FICHE, 'd': jour})['c']
        assert api('cur', c=code, admin=admin, id='kamil00001')['cur'] == 'kamil00001'
        page = phone('#' + code)
        page.wait_for_selector('.sn-fiche')
        assert bool(page.locator('.sn-moment').count()) == encore and bool(page.locator('[data-sn=agenda]').count()) == agenda, (jour, texte(page, '#app'))
        assert ('En ce moment' in page.locator('#app').inner_text() or 'EN CE MOMENT' in page.locator('#app').inner_text()) == encore
        assert page.locator('.sn-e.sn-fait').count() == int(encore) and page.locator('[data-sn=partager]').count() == 1
        capture(page, 'passee-' + jour)
        page.context.close()
    print('PASS séance passée : ni « en ce moment », ni rendez-vous à noter dans l’agenda')


def coupures(phone):
    """Le réseau tombe pendant la séance, puis revient ; la page se rouvre sans réseau après une première visite."""
    admin = jeton('coupures')
    code = api('new', admin=admin, f=FICHE)['c']
    autre = api('new', admin=jeton('autre'), f={**FICHE, 't': 'Répétition du samedi'})['c']
    page = phone('#' + code, workers='allow')
    page.wait_for_selector('.sn-fiche')
    page.evaluate('navigator.serviceWorker.ready.then(()=>1)')
    until(page, "!!navigator.serviceWorker.controller")
    until(page, "window.__pret||(caches.keys().then(k=>Promise.all(k.map(n=>caches.open(n).then(c=>c.match('./'))))).then(l=>{window.__pret=l.some(Boolean)}),false)")
    ask('/coupe?1')
    revenir(page)
    page.wait_for_selector('.pg-alerte')
    assert texte(page, '.pg-alerte') == 'Réseau coupé ou lent : voici la dernière version reçue.' and texte(page, '.sn-heros h1') == 'Veillée d’essai'
    capture(page, 'coupure')
    lisible(page, 'body', 'coupure')
    # Sans réseau, la page se rouvre quand même, avec la dernière fiche reçue.
    page.reload()
    page.wait_for_selector('.sn-fiche')
    page.wait_for_selector('.pg-alerte')
    assert texte(page, '.sn-heros h1') == 'Veillée d’essai'
    # Une séance jamais ouverte ne peut pas s'afficher sans réseau : la page le dit et propose de réessayer.
    page.evaluate("c=>{location.hash=c}", autre)
    page.wait_for_selector('.pg-rien')
    assert texte(page, '.pg-rien h2') == 'Pas encore de réponse'  # vrai aussi quand le serveur est très demandé
    ask('/coupe?0')
    page.locator('.pg-rien button').tap()
    page.wait_for_selector('.sn-fiche')
    assert texte(page, '.sn-heros h1') == 'Répétition du samedi' and not page.locator('.pg-alerte').count()
    # Le réseau revenu, l'étape lancée entre-temps s'affiche.
    page.evaluate("c=>{location.hash=c}", code)
    page.wait_for_selector('.sn-fiche')
    api('cur', c=code, admin=admin, id='ouverture1')
    revenir(page)
    page.wait_for_selector('.sn-moment')
    assert texte(page, '.sn-moment h2') == 'Accueil des invités' and not page.locator('.pg-alerte').count()
    page.context.close()


if __name__ == '__main__':
    main()
