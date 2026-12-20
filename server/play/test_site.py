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
    # A short touch viewport with a simulated member. Real connections stay blocked.
    import base64,json
    from urllib.parse import urlparse
    page.goto(entry+'cercle/')
    expect(page.locator('link[rel=manifest]')).to_have_attribute('href','./manifest.webmanifest')
    expect(page.locator('meta[name=apple-mobile-web-app-capable]')).to_have_attribute('content','yes')
    manifest=json.loads((root/'cercle/manifest.webmanifest').read_text())
    assert manifest['start_url']=='./' and manifest['scope']=='./' and manifest['display']=='standalone'
    assert all((root/'cercle'/icon['src']).resolve().is_file() for icon in manifest['icons'])
    picture='data:image/png;base64,'+base64.b64encode((root/'icon-512.png').read_bytes()).decode()
    def offline(r):
        who='10000000-0000-4000-8000-000000000001'
        author='10000000-0000-4000-8000-000000000002'
        post='20000000-0000-4000-8000-000000000003'
        path=urlparse(r.request.url).path.split('/')[-1]
        headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS',
                 'access-control-allow-headers':'apikey,authorization,content-type,prefer','content-type':'application/json'}
        if r.request.method=='OPTIONS':
            return r.fulfill(status=204,headers=headers)
        data=[]
        if path=='token':
            data=dict(access_token='temporary',refresh_token='temporary',expires_in=3600,user=dict(id=who))
        elif path=='community_access':
            data=dict(member=True,role='user',aal='aal1',can_review=False)
        elif path=='community_profiles':
            data=[dict(user_id=who,display_name='Lecteur test',directory_visible=True)]
        elif path=='community_forum':
            if r.request.post_data_json['p_action']=='rules':
                data=dict(policy='instant',basis_points=0,pending=0)
            else:
                data=[dict(id=post,author=author,title='Lire et transmettre',body='Une page à feuilleter.',
                          stock=0,net=0,margin=0,total=0,state='published',display_name='Atelier test',
                          created='2026-12-15T12:00:00Z',media=2,likes=1,answers=2)]
        elif path=='community_market':
            data=[picture,picture]
        elif path!='list_my_threads':
            requests.append(path);return r.abort()
        return r.fulfill(status=200,headers=headers,body=json.dumps(data))
    page.route('https://*.supabase.co/**',offline)
    page.set_viewport_size(dict(width=390,height=500))
    page.get_by_label('Adresse e-mail').first.fill('reader@example.invalid')
    page.get_by_label('Mot de passe').first.fill('isolated-test')
    page.get_by_role('button',name='Connexion',exact=True).tap()
    expect(page.get_by_text('Lire et transmettre',exact=True)).to_be_visible()
    photo=page.locator('.mk-gallery img').first
    expect(photo).to_be_visible()
    page.wait_for_function("document.querySelector('.mk-gallery img')?.naturalWidth===512")
    frame=photo.bounding_box()
    assert frame['y']<250 and frame['width']>=380,frame
    page.get_by_role('button',name='Suiv. ›').tap()
    expect(page.get_by_text('2 / 2',exact=True)).to_be_visible()
    page.get_by_role('button',name='Agrandir',exact=True).tap()
    expect(page.get_by_role('dialog')).to_be_visible()
    page.get_by_role('button',name='Fermer',exact=True).tap()
    page.get_by_role('button',name='Publier',exact=True).tap()
    expect(page.get_by_role('button',name='Vendre un livre',exact=True)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    print('PASS',engine.name,'390x500 touch • launcher, sign-in fixture, full-width gallery, photo viewer, publishing')
    assert not errors,errors
    assert not requests,requests
    print('PASS',engine.name,'390px • home, Circle, sign-in, library, vertical studio and account')
    browser.close()
server.shutdown()
