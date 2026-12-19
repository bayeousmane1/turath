"""No public server. Emulate a narrow phone on Chromium and WebKit."""
import sys
from pathlib import Path
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
root=Path(sys.argv[1])
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
entry=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit]:
    browser=engine.launch()
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,locale='fr-FR')
    requests=[]
    def route(r):
        if r.request.url.startswith(entry):return r.continue_()
        requests.append(r.request.url.split('?')[0])
        return r.abort()
    ctx.route('**/*',route)
    page=ctx.new_page()
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
    page.goto(entry)
    expect(page.locator('.daily-hero')).to_be_visible()
    page.locator('.t-circle').first.click()
    expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
    page.get_by_role('button',name='J’ai déjà le message').click()
    expect(page.get_by_text('Saisir le code de connexion',exact=True)).to_be_visible()
    page.goto(entry+'cercle/index.html#lien')
    expect(page.get_by_label('Lien de connexion')).to_be_visible()
    page.locator('.to-library').click()
    page.locator('.w-access').click()
    expect(page.locator('#wr-import')).to_have_count(1)
    page.goto(entry+'#vertical')
    expect(page.locator('#rg-src')).to_be_visible()
    page.locator('.rg-home').click()
    expect(page.locator('.daily-hero')).to_be_visible()
    page.goto(entry+'compte/')
    expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
    assert not errors,errors
    assert not requests,requests
    print('PASS',engine.name,'390px • home, Circle, sign-in, library, vertical studio and account')
    browser.close()
server.shutdown()
