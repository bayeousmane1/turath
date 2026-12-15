from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse
import json
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).parent
A = '10000000-0000-4000-8000-000000000001'
B = '10000000-0000-4000-8000-000000000002'
T = '20000000-0000-4000-8000-000000000001'
M = '30000000-0000-4000-8000-000000000001'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
Thread(target=server.serve_forever, daemon=True).start()
calls=[]
messages=[]
threads=[]
profile={'user_id':A,'display_name':'Lecteur test','bio':'','languages':['fr'],'directory_visible':False}
listing={'id':M,'owner_id':B,'title':'Manuscrits arabes','description':'<img src=x onerror=alert(1)>','category':'research','language':'fr','mode':'online','display_name':'Savant test','created_at':'2026-12-15T12:00:00Z'}
def handle(route):
    req=route.request
    path=urlparse(req.url).path
    calls.append((req.method,path))
    headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,prefer','content-type':'application/json'}
    if req.method=='OPTIONS':
        route.fulfill(status=204,headers=headers)
        return
    data=[]
    if path=='/auth/v1/token': data={'access_token':'mock-token','refresh_token':'mock-refresh','expires_in':3600,'user':{'id':A}}
    elif path.endswith('/rpc/community_access'): data={'role':'user','aal':'aal1','can_review':False,'can_moderate':False,'verified':False}
    elif path.endswith('/rpc/search_scholar_listings'): data=[listing]
    elif path.endswith('/community_profiles'): data=[profile]
    elif path.endswith('/community_directory'): data=[{'user_id':B,'display_name':'Savant test','verified':True}]
    elif path.endswith('/direct_threads'):
        if req.method=='POST': threads.append({'id':T,'member_low':A,'member_high':B,'created_at':'2026-12-15T12:00:00Z'})
        data=threads
    elif path.endswith('/direct_messages'):
        if req.method=='POST': messages.append({'id':M,'sender_id':A,'thread_id':T,'body':req.post_data_json['body'],'created_at':'2026-12-15T12:00:00Z'})
        data=messages
    elif path=='/auth/v1/logout':
        route.fulfill(status=204,headers=headers)
        return
    route.fulfill(status=200,headers=headers,body=json.dumps(data))
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':393,'height':852})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://testproject.supabase.co/**',handle)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.get_by_label('URL du projet Supabase').fill('https://testproject.supabase.co')
    page.get_by_label('Clé publiable sb_publishable_…').fill('sb_publishable_mock')
    page.get_by_role('button',name='Continuer').click()
    page.get_by_label('Adresse e-mail').first.fill('test@example.invalid')
    page.get_by_label('Mot de passe').first.fill('not-real')
    page.get_by_role('button',name='Connexion',exact=True).click()
    expect(page.get_by_text('Manuscrits arabes')).to_be_visible()
    expect(page.get_by_text('<img src=x onerror=alert(1)>')).to_be_visible()
    assert page.locator('img').count()==0
    assert page.get_by_role('button',name='Admin').count()==0
    page.get_by_role('button',name='Contacter').click()
    expect(page.get_by_role('heading',name='Savant test')).to_be_visible()
    page.get_by_label('Message',exact=True).fill('Bonjour, test de messagerie.')
    page.get_by_role('button',name='Envoyer',exact=True).click()
    expect(page.get_by_text('Bonjour, test de messagerie.')).to_be_visible()
    assert len(messages)==1
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
    page.get_by_role('button',name='Déconnexion').click()
    expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
    assert page.get_by_text('Bonjour, test de messagerie.').count()==0
    assert not errors,errors
    browser.close()
server.shutdown()
print('PASS: mobile layout, auth mock, XSS text, role visibility, discovery, thread, send, logout; no real API called.')
