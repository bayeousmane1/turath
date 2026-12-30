"""La recette : les pages livrées dans l'application, ouvertes dans Chromium à quatre tailles d'écran, sans toucher à la production.
Deux tailles avancent en même temps, chacune dans son propre programme."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os, subprocess, sys
from wird.check_wird import check_wird
from edition.check_famille import check_famille,check_affichage
from edition.check_coque import check_coque
from edition.check_feuilles import dans_chromium as feuilles_au_hasard
from edition.check_remplis import polices,surveiller
from tafsir.check_tafsir import check_tafsir
from qibla.check_qibla import check_qibla
from kamil.check_kamil import check_kamil,check_kamil_lecteurs,check_kamil_prises,check_kamil_themes
from mushaf.check_mushaf import check_mushaf
from livres.check_livres import check_livres
from apprendre.check_apprendre import check_apprendre
from oeuvres.check_oeuvres import check_oeuvres
from atelier.check_atelier import check_atelier
from studio.check_studio import check_studio
from dollu.check_dollu import check_dollu
from seance.check_seance import check_seance
from cartes.check_cartes import check_cartes
from qasaid.check_qasaid import check_qasaid
from qasaid.check_accueil import check_accueil
from qasaid.check_scene import check_scene
from edition.check_recherche import check_recherche
from ecoute.check_ecoute import check_ecoute
from calendrier.check_calendrier import check_calendrier
from priere.check_priere import check_priere
from douas.check_douas import check_douas
from lecture.check_lecture import check_lecture
from recitants.check_recitants import check_recitants
from recitations.check_recitations import check_recitations
from direct.check_direct import check_direct
from edition.check_garde import check_garde
from edition.check_arrivee import check_arrivee
from patrimoine.check_patrimoine import check_patrimoine
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
root=Path(sys.argv[1]).resolve()
dest=Path(sys.argv[2]).resolve()
dest.mkdir(parents=True,exist_ok=True)
entry='https://appassets.androidplatform.net/assets/www/index.html'
circle='https://community.turath.invalid/assets/community/index.html'
site=Path(sys.argv[3]).resolve()
# Les quatre tailles, sauf si VUES en choisit (une compilation courante sur un dépôt privé, où les minutes sont comptées).
VUES=(os.environ.get('VUES') or '800x1220 393x852 1280x800 360x760').split()
if len(sys.argv)==4:
    def une(vue):
        r=subprocess.run([sys.executable,__file__,*sys.argv[1:4],vue],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        print(r.stdout,end='',flush=True)
        return r.returncode
    with ThreadPoolExecutor(2) as deux:
        sys.exit(1 if any(list(deux.map(une,VUES))) else 0)
def route(r):
    u=urlparse(r.request.url)
    if u.hostname=='account.turath.invalid':
        f=(site/u.path.lstrip('/')).resolve()
        if f.is_relative_to(site) and f.is_file():
            return r.fulfill(path=f,content_type='text/javascript' if f.suffix=='.mjs' else None)
    if u.hostname in ('appassets.androidplatform.net','community.turath.invalid') and u.path.startswith('/assets/'):
        f=(root/u.path[8:]).resolve()
        if f.is_relative_to(root) and f.is_file():
            return r.fulfill(path=f,content_type='text/javascript' if f.suffix=='.mjs' else None)
    return r.abort()
def capture(page,key):
    page.evaluate('document.fonts.ready')
    page.screenshot(path=dest/(key+'.png'))
    sizes=page.evaluate('({width:innerWidth,content:document.documentElement.scrollWidth})')
    print(key,sizes,flush=True)
    assert sizes['content']<=sizes['width']+1,(key,sizes)

def check_home(page):
    home=page.locator('main .t-home')
    expect(home).to_have_count(1)
    outils=home.locator('.t-grid .t-entry')
    assert outils.evaluate_all("links => links.map(a => a.getAttribute('href'))")==['/actions/pdf','/actions/audio','#carnet','#parametres']
    # Une barre fixe couvre d'abord les actions du bas sur un téléphone : chacune doit rester atteignable.
    for x in outils.all()+home.locator('.t-short a').all():
        x.evaluate("a => a.scrollIntoView({block:'center',behavior:'instant'})")
        x.click(trial=True)
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")

def check_menu(page):
    """Chaque rubrique du menu ouvre un écran avec son titre ; aucune ancienne rubrique n'y figure."""
    liens=page.locator('#main-nav a').evaluate_all("l=>l.map(a=>a.getAttribute('href'))")
    assert len(liens)==len(set(liens)) and len(liens)>=16,liens
    for h in liens:
        if not h.startswith('#'):continue
        page.evaluate(f"location.hash='{h}'")
        expect(page.locator('main')).not_to_be_empty()
        assert page.evaluate("location.hash")==h,h
        # Une page simple ne dépasse jamais l'écran en largeur.
        assert page.evaluate('document.scrollingElement.scrollWidth<=innerWidth+1'),h
    # Même avec des lettres plus larges (d'autres polices que les nôtres), rien ne dépasse.
    page.evaluate("document.styleSheets[0].insertRule('*{letter-spacing:.045em!important}',document.styleSheets[0].cssRules.length)")
    for h in liens:
        if not h.startswith('#'):continue
        page.evaluate(f"location.hash='{h}'")
        expect(page.locator('main')).not_to_be_empty()
        assert page.evaluate('document.scrollingElement.scrollWidth<=innerWidth+1'),'lettres larges '+h
    page.evaluate("document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)")
    # La page « Confidentialité » du site s'ouvre depuis les Paramètres : Google la demande aussi dans l'application.
    page.evaluate("location.hash='#parametres'")
    confidentialite=page.locator('.rg-pied a',has_text='Confidentialité')
    expect(confidentialite).to_have_attribute('href','https://bayeousmane1.github.io/turath/confidentialite/')
    assert confidentialite.bounding_box()['height']>=43.5,confidentialite.bounding_box()
    # Les adresses d'avant mènent toujours quelque part.
    for vieux,neuf in {'ateliers/collation':'#home','regie':'#home','fonds':'#livres','settings':'#parametres','quran/saved':'#carnet','research':'#trouver'}.items():
        page.evaluate(f"location.hash='#{vieux}'")
        page.wait_for_timeout(120)
        assert page.evaluate('location.hash')==neuf,(vieux,page.evaluate('location.hash'))
    page.evaluate("location.hash='#home'")

polices()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width,height in [tuple(map(int,sys.argv[4].split('x')))]:
        agrandis=surveiller(browser) if width==360 else []
        page=browser.new_page(viewport={'width':width,'height':height},locale='fr-FR',service_workers='block',has_touch=True)
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e: (errors.append(str(e)),print('Page error',str(e)[:320],flush=True)))
        page.on('console',lambda msg: print(msg.text[:240]) if msg.type=='error' else None)
        page.route('**/*',route)
        page.goto(entry)
        expect(page.locator('.daily-hero')).to_be_visible()
        expect(page.locator('link[rel="manifest"]')).to_have_count(0)
        capture(page,f'Accueil-{width}')
        check_home(page)
        check_menu(page)
        check_garde(browser,route,entry,width,height,capture)
        check_arrivee(browser,route,entry,width,height,capture)
        check_coque(browser,route,entry,width,height,capture)
        if width==393:feuilles_au_hasard(browser)
        check_livres(browser,route,entry,width,height,capture)
        check_patrimoine(browser,route,entry,width,height,capture)
        check_oeuvres(browser,route,entry,width,height,capture)
        check_atelier(browser,route,entry,width,height,capture)
        check_studio(browser,route,entry,width,height,capture)
        check_dollu(browser,route,entry,width,height,capture)
        check_seance(browser,route,entry,width,height,capture)
        check_cartes(browser,route,entry,width,height,capture)
        check_qasaid(browser,route,entry,width,height,capture)
        check_scene(browser,route,entry,width,height,capture)
        check_accueil(browser,route,entry,width,height,capture)
        check_recherche(browser,route,entry,width,height,capture)
        check_ecoute(browser,route,entry,width,height,capture)
        check_douas(browser,route,entry,width,height,capture)
        check_calendrier(browser,route,entry,width,height,capture)
        check_priere(browser,route,entry,width,height,capture)
        check_lecture(browser,route,entry,width,height,capture)
        check_recitants(browser,route,entry,width,height,capture)
        check_recitations(browser,route,entry,width,height,capture)
        check_direct(browser,route,entry,width,height,capture)
        check_apprendre(browser,route,entry,width,height,capture)
        check_qibla(browser,route,entry,width,height,capture)
        check_kamil(browser,route,entry,width,height,capture)
        check_kamil_lecteurs(browser,route,entry,width,height,capture)
        check_kamil_prises(browser,route,entry,width,height,capture)
        check_kamil_themes(browser,route,entry,width,height,capture)
        check_mushaf(browser,route,entry,width,height,capture)
        for action in ['pdf','audio','circle']:
            assert page.locator(f'a[href="/actions/{action}"]').count()
        check_tafsir(page,entry,width,capture)
        check_wird(page,entry,width,capture)
        check_famille(page,entry,width,capture)
        check_affichage(page,entry,width,capture)
        page.goto(entry+'#home')
        expect(page.locator('.daily-hero')).to_be_visible()
        page.locator('main .t-live').click()
        expect(page.locator('#live-mic')).to_be_visible()
        capture(page,f'Direct-{width}')
        page.evaluate("""() => {
          window.TurathNativeVoice={postMessage(raw){
            let cmd=JSON.parse(raw);(window.sent=window.sent||[]).push(cmd);
            if(cmd.action==='start')queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({event:'start'})}));
            if(cmd.action==='finish')queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({event:'end'})}));
          }};
          window.deliver=msg=>window.TurathNativeVoice.onmessage({data:JSON.stringify(msg)});
        }""")
        page.locator('#live-mic').click()
        expect(page.locator('#live-phase')).to_contain_text('Écoute active')
        page.evaluate("deliver({event:'level',level:7})")
        expect(page.locator('#voice-level')).to_have_attribute('value','7')
        page.evaluate("deliver({event:'result',text:'لا تاخذه سنه ولا نوم له ما في السموت',final:true,windowId:1,boundary:'silence'})")
        expect(page.locator('.live-verse').first).to_contain_text('2:255')
        page.locator('[data-live=flag]').click()
        expect(page.locator('[data-live=flag]')).to_have_attribute('aria-pressed','true')
        page.locator('#live-mic').click()
        expect(page.locator('a[href="#apprendre/marques"]')).to_be_visible()
        expect(page.locator('#voice-level')).to_be_hidden()
        expect(page.locator('.t-recap')).to_be_visible()
        expect(page.get_by_role('link',name='Apprendre ce passage').first).to_have_attribute('href','#apprendre/2:255')
        page.evaluate("window.TurathSave={postMessage:s=>window.copied=JSON.parse(s)}")
        # L'export des références est rangé dans la feuille « Mes sessions », ouverte depuis l'en-tête.
        page.locator('[data-live=sessions]').click()
        page.locator('button[data-live=export]').click()
        page.locator('#live-sessions [data-live=fermer]').click()
        expect(page.locator('#live-sessions')).to_be_hidden()
        assert page.evaluate("copied.schema==='turath-live-session-v1' && copied.events.at(-1).key==='2:255' && !JSON.stringify(copied).includes('تاخذه')")
        # Après le Direct : les versets entendus se retrouvent dans l'Apprentissage, sans texte affiché et sans rien écrire.
        page.locator('.t-recap').click()
        expect(page).to_have_url(entry+'#apprendre/direct')
        expect(page.locator('.ap-liste li')).to_have_count(1)
        expect(page.locator('.ap-liste li')).to_contain_text('Al-Baqara 255')
        expect(page.locator('.ap [lang=ar]')).to_have_count(0)
        assert page.evaluate('localStorage.getItem("turath.apprendre.1")') is None
        capture(page,f'Calendrier-{width}')
        page.locator('.ap-liste [data-ap=reviser]').click()
        expect(page).to_have_url(entry+'#apprendre/recitation')
        expect(page.locator('#ap-titre')).to_have_text('Al-Baqara 255')
        cache=page.locator('#ap-texte .ap-cache')
        expect(cache.first).to_be_attached()
        mots=cache.count()
        assert mots>40 and page.locator('#ap-texte .ap-m:not(.ap-cache)').count()==0
        # Le micro s'ouvre seul sur cet écran ; un mot touché se révèle et compte comme une aide.
        assert page.evaluate("sent.at(-1)")=={'action':'start','local':True,'suivi':True}
        page.locator('#ap-texte').click()
        assert cache.count()==mots-1 and page.locator('#ap-texte .ap-aide').count()==1
        capture(page,f'Revision-{width}')
        # Retrouver un verset à la voix : avec le micro de l'appareil, l'écran va jusqu'à sa phrase d'accueil.
        page.goto(entry+'#quran/voice')
        expect(page.locator('#q-voice-status')).to_have_text('Tout se passe sur ton appareil, sans Internet.')
        page.goto(entry+'#revision/marques')
        expect(page).to_have_url(entry+'#apprendre/marques')
        assert page.evaluate("sent.at(-1).action")=='stop'
        expect(page.locator('.ap-liste li')).to_contain_text('Al-Baqara 255')
        assert page.evaluate('localStorage.getItem("turath.apprendre.1")') is None
        page.goto(entry+'#apprendre/2:255')
        expect(page).to_have_url(entry+'#apprendre')
        expect(page.locator('#ap-ou')).to_have_text('Al-Baqara · verset 255 / 286')
        page.goto(entry+'#trouver')
        search=page.locator('#t-query')
        search.fill('٢:٢٥٥')
        page.locator('#t-out a[href="#quran/2:255"]').click()
        expect(page.locator('#q-v-262')).to_be_visible()
        page.goto(entry+'#home')
        expect(page.locator('.t-go')).to_have_attribute('href','#quran/2:255')
        check_home(page)
        page.locator('main a[href="#apprendre"]').first.click()
        expect(page.locator('.ap h1')).to_have_text('Apprentissage')
        expect(page.locator('.mobile-nav a[aria-current=page]')).to_have_attribute('href','#quran') if width<=900 else None
        page.goto(circle)
        # Ici sans serveur : Tawfeex s'ouvre, dit qu'il est hors connexion, et laisse entrer. Les parcours complets sont dans client/essai.
        expect(page.locator('#tawfeex .e-fil').get_by_text('Pour toi',exact=True)).to_be_visible()
        expect(page.locator('#tawfeex .e-fil').get_by_role('button',name='Réessayer')).to_be_visible()
        capture(page,f'Tawfeex-public-{width}')
        page.locator('#tawfeex .e-fil').get_by_role('button',name='Entrer',exact=True).click()
        page.get_by_role('button',name='Se connecter avec mon e-mail').click()
        expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
        capture(page,f'Tawfeex-{width}')
        page.get_by_role('button',name='Compte et données',exact=True).click()
        expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
        page.goto('https://account.turath.invalid/index.html')
        expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
        expect(page.get_by_role('button',name='Accéder à mes données')).to_be_visible()
        capture(page,f'Compte-{width}')
        assert not errors,errors
        assert not agrandis,agrandis
        print('PASS reader and Circle viewport',width,flush=True)
        page.close()
    browser.close()
