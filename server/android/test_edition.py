"""Render the packaged Android pages in Chromium without accessing production."""
from pathlib import Path
import os, sys
from wird.check_wird import check_wird
from edition.check_famille import check_famille,check_affichage
from tafsir.check_tafsir import check_tafsir
from qibla.check_qibla import check_qibla
from kamil.check_kamil import check_kamil,check_kamil_lecteurs,check_kamil_prises,check_kamil_themes
from mushaf.check_mushaf import check_mushaf
from regie.check_regie import check_regie
from test_fonds import check_fonds,check_collection
from ateliers.check_ateliers import check_ateliers
from urllib.parse import urlparse
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'media'))
from check_browser import check_media
from playwright.sync_api import sync_playwright, expect
root=Path(sys.argv[1]).resolve()
dest=Path(sys.argv[2]).resolve()
dest.mkdir(parents=True,exist_ok=True)
entry='https://appassets.androidplatform.net/assets/www/index.html'
circle='https://community.turath.invalid/assets/community/index.html'
site=Path(sys.argv[3]).resolve()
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
    books=home.locator('.t-book')
    tools=home.locator('.t-grid .t-entry')
    expect(books).to_have_count(2)
    expect(tools).to_have_count(4)
    # The Signets shortcut and Carnet du Coran intentionally share a URL.
    # Compare each grid's links, independently of the quick navigation.
    hrefs="links => links.map(a => a.getAttribute('href'))"
    assert books.evaluate_all(hrefs)==['#patrimoine/yoonu','#patrimoine/nahju']
    assert tools.evaluate_all(hrefs)==['/actions/pdf','/actions/audio','#admin','#quran/saved']
    # Check the final on-screen position even when a fixed navigation bar
    # initially covers actions below the fold on a phone.
    for group in (books,tools):
        for item in group.all():
            item.evaluate("a => a.scrollIntoView({block:'center',behavior:'instant'})")
            item.click(trial=True)
    assert home.evaluate("""el => {
        const books=el.querySelector('.t-books').getBoundingClientRect();
        const tools=el.querySelector('.t-grid').getBoundingClientRect();
        return books.height>0 && tools.height>0 && books.bottom<=tools.top;
    }"""), 'Book and device sections overlap'
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width,height in [(800,1220),(393,852),(1280,800),(360,760)]:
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
        check_qibla(browser,route,entry,width,height,capture)
        check_kamil(browser,route,entry,width,height,capture)
        check_kamil_lecteurs(browser,route,entry,width,height,capture)
        check_kamil_prises(browser,route,entry,width,height,capture)
        check_kamil_themes(browser,route,entry,width,height,capture)
        check_mushaf(browser,route,entry,width,height,capture)
        expect(page.locator('main')).not_to_contain_text('Démonstration fictive')
        for action in ['pdf','audio','circle']:
            assert page.locator(f'a[href="/actions/{action}"]').count()
        check_tafsir(page,entry,width,capture)
        check_wird(page,entry,width,capture)
        check_regie(page,entry,width,capture)
        check_famille(page,entry,width,capture)
        check_affichage(page,entry,width,capture)
        page.goto(entry+'#home')
        expect(page.locator('.daily-hero')).to_be_visible()
        page.locator('main .t-live').click()
        expect(page.locator('#live-mic')).to_be_visible()
        capture(page,f'Direct-{width}')
        page.evaluate("""() => {
          window.TurathNativeVoice={postMessage(raw){
            let cmd=JSON.parse(raw);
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
        expect(page.locator('a[href="#revision/marques"]')).to_be_visible()
        expect(page.locator('#voice-level')).to_be_hidden()
        expect(page.locator('.t-recap')).to_be_visible()
        expect(page.get_by_role('link',name='Réviser ce passage').first).to_have_attribute('href','#revision/2:255')
        page.evaluate("window.TurathSave={postMessage:s=>window.copied=JSON.parse(s)}")
        page.locator('button[data-live=export]').click()
        assert page.evaluate("copied.schema==='turath-live-session-v1' && copied.events.at(-1).key==='2:255' && !JSON.stringify(copied).includes('تاخذه')")
        page.locator('.t-recap').click()
        expect(page.locator('#review-run')).to_contain_text('2:255')
        expect(page.locator('#review-run [lang=ar]')).to_have_count(0)
        assert page.evaluate('localStorage.getItem("turath-revision-planning-1")') is None
        page.locator('[data-review=reveal]').click()
        page.locator('[data-plan-toggle]').click()
        expect(page.locator('[data-plan-toggle]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-review=next]').click()
        page.locator('a[href="#revision/jour"]').click()
        page.locator('[data-review=reveal]').click()
        capture(page,f'Calendrier-{width}')
        page.locator('[data-review=known]').click()
        expect(page.locator('#review-run')).to_contain_text('Prochaine révision')
        page.goto(entry+'#revision')
        page.reload()
        page.locator('a[href="#revision/liste"]').click()
        page.locator('[data-plan-toggle]').click()
        assert page.evaluate('localStorage.getItem("turath-revision-planning-1")') is None
        page.goto(entry+'#revision/2:255')
        expect(page.locator('#drill-from')).to_have_value('255')
        expect(page.locator('#drill-surah')).to_have_value('2')
        page.goto(entry+'#trouver')
        search=page.locator('#t-query')
        search.fill('٢:٢٥٥')
        page.locator('#t-out a[href="#quran/2:255"]').click()
        expect(page.locator('#q-v-262')).to_be_visible()
        page.goto(entry+'#home')
        expect(page.locator('.t-go')).to_have_attribute('href','#quran/2:255')
        check_home(page)
        page.locator('main a[href="#revision"]').click()
        page.locator('#drill-surah').select_option('112')
        page.locator('#drill-plan button').click()
        expect(page.locator('.t-reveal [lang=ar]')).to_have_count(0)
        page.locator('[data-drill=reveal]').click()
        expect(page.locator('.t-reveal [lang=ar]')).to_be_visible()
        capture(page,f'Revision-{width}')
        page.locator('[data-drill=next]').click()
        page.locator('[data-drill=save]').click()
        page.reload()
        page.locator('[data-drill=resume]').click()
        expect(page.locator('#drill-body')).to_contain_text('112:2')
        page.locator('[data-drill=stop]').click()
        page.locator('[data-drill=erase]').click()
        expect(page.locator('[data-drill=resume]')).to_have_count(0)
        page.goto(entry+'#patrimoine')
        page.locator('a[href="#patrimoine/yoonu"]').click()
        expect(page.locator('.t-source a')).to_have_attribute('href','#fonds')
        page.locator('#t-save-guide').click()
        page.goto(entry+'#patrimoine/signets')
        expect(page.locator('main .t-book')).to_have_count(1)
        page.goto(entry+'#settings')
        page.evaluate("window.TurathSave={postMessage:s=>window.copied=JSON.parse(s)}")
        page.locator('button[data-action=backup]').click()
        assert page.evaluate("copied.schemaVersion===1 && copied.works.length===0")
        check_fonds(page,entry,width,capture)
        check_media(page,width,dest)
        if width in [393,800]:check_collection(page,entry,width,capture)
        check_ateliers(page,entry,width,capture,full=width in (393,800))
        page.goto(circle)
        expect(page.get_by_role('heading',name='Le fil du Cercle')).to_be_visible()
        capture(page,f'Cercle-public-{width}')
        page.locator('.guest-signin').click()
        page.get_by_role('button',name='Se connecter avec mon e-mail').click()
        expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
        capture(page,f'Cercle-{width}')
        page.get_by_role('button',name='Compte et données',exact=True).click()
        expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
        page.goto('https://account.turath.invalid/index.html')
        expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
        expect(page.get_by_role('button',name='Accéder à mes données')).to_be_visible()
        capture(page,f'Compte-{width}')
        assert not errors,errors
        print('PASS reader and Circle viewport',width,flush=True)
        page.close()
    browser.close()
