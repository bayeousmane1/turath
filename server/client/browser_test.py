from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse
import json, os
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).parent
A = '10000000-0000-4000-8000-000000000001'
B = '10000000-0000-4000-8000-000000000002'
T = '20000000-0000-4000-8000-000000000001'
M = '30000000-0000-4000-8000-000000000001'
O = '40000000-0000-4000-8000-000000000001'
reviews_left=[]
asks=[]
C3='50000000-0000-4000-8000-000000000003'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
Thread(target=server.serve_forever, daemon=True).start()
calls=[]
removals=[]
messages=[]
threads=[]
favorites=[]
member=False
elevated=False
released=[]
wird_saves=[]
demo=False
show_pending=False
archived=False
profile={'user_id':A,'display_name':'Lecteur test','bio':'','languages':['fr'],'directory_visible':False}
listing={'id':M,'owner_id':B,'title':'Manuscrits arabes','description':'<img src=x onerror=alert(1)>','category':'research','language':'fr','mode':'online','display_name':'Savant test','created_at':'2026-12-15T12:00:00Z'}
held=None  # while this is a list, answers wait in it: a slow network
def handle(route):
    global member, archived
    req=route.request
    path=urlparse(req.url).path
    calls.append((req.method,path))
    headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,prefer','content-type':'application/json'}
    if req.method=='OPTIONS':
        route.fulfill(status=204,headers=headers)
        return
    if held is not None:
        held.append(route)
        return
    data=[]
    if path=='/auth/v1/signup': data={'id':A,'identities':[]}
    elif path=='/auth/v1/recover' or path=='/auth/v1/resend': data={}
    elif path=='/auth/v1/verify': data={'access_token':'temporary','refresh_token':'temporary-refresh','expires_in':3600,'user':{'id':A,'email':(req.post_data_json or {}).get('email')}}
    elif path=='/auth/v1/user' and req.method=='PUT': data={'id':A}
    elif path=='/auth/v1/token' and req.post_data_json.get('password')=='wrong-password':
        route.fulfill(status=400,headers=headers,body=json.dumps({'code':400,'error_code':'invalid_credentials'}))
        return
    elif path=='/auth/v1/token': data={'access_token':'mock-token','refresh_token':'mock-refresh','expires_in':3600,'user':{'id':A}}
    elif path.endswith('/rpc/community_access') and elevated=='staff':
        data={'role':'admin','aal':'aal1','can_review':False,'can_moderate':False,'verified':False,'member':True}
    elif path.endswith('/rpc/community_guest'):
        assert 'authorization' not in {k.lower() for k in req.headers}
        data=[dict(id=T,title='Question ouverte',body='Qui a copié ce manuscrit ?',topic='Manuscrits',question=True,created=listing['created_at'],display_name='Savant test',total=None,available=None)]
    elif path=='/auth/v1/user' and req.method=='GET':data={'factors':[]}
    elif path=='/auth/v1/factors':data=dict(id=T,totp=dict(qr_code='<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"></svg>',secret='SYNTHETIC-DEMO-ONLY'))
    elif path.endswith('/rpc/community_access') and elevated:
        data={'role':'admin','aal':'aal2','can_review':True,'can_moderate':True,'verified':True,'member':True}
    elif path.endswith('/rpc/community_wirds'):
        act=req.post_data_json['p_action']
        if act=='save':
            wird_saves.append(req.post_data_json['p_data']);data={'id':T}
        elif act=='list':
            data=[dict(id=T,voie=w['voie'],title=w['title'],summary=w['summary'],position=w['position'],changed=listing['created_at'],published=w['published'],versions=1,size=900) for w in wird_saves]
        else: data=[]
    elif path.endswith('/rpc/community_forum'):
        act=req.post_data_json['p_action']
        if act=='rules': data=dict(basis_points=500,policy='instant',pending=int(show_pending and not released),mine=0,saved=0)
        elif act=='feed' and show_pending and not released:
            data=[dict(id=T,author=A,title='Premier partage',body='Lecture et transmission',stock=0,net=0,margin=0,total=0,state='pending',display_name='Lecteur test',created=listing['created_at'],media=0)] if req.post_data_json['p_data']['mode']=='mine' else []
        elif act=='release':
            assert req.post_data_json['p_data']==dict(id=T,total=0)
            released.append(T)
            data={'state':'published','id':T}
        elif act=='feed' and demo:
            book=dict(id=M,author=B,title='Les chemins de la transmission du savoir et les bibliothèques familiales du Sénégal, édition bilingue annotée et illustrée',body='Cet ouvrage propose un parcours à travers les manuscrits, leurs annotations et les ateliers de copie. Édition bilingue accompagnée de photographies et de commentaires. Envoi possible dans toute la région.',stock=5,net=5000,margin=250,total=5250,state='published',display_name='Aminata Dia',created=listing['created_at'],media=0,likes=12,answers=3,topic='Manuscrits',locality='Dakar')
            second=dict(book,id=T,title='L’art de lire un manuscrit',display_name='Librairie du Sahel',stock=1,net=7000,margin=350,total=7350,topic='Histoire')
            note=dict(book,id=A,title='Par où commencer la lecture ?',body='Quel texte en édition bilingue conseilleriez-vous à quelqu’un qui commence à lire en arabe ? Je cherche un livre avec des notes qui expliquent le contexte de chaque passage et des exemples de lecture à voix haute.',display_name='Idrissa Ba',stock=0,net=0,total=0,margin=0,question=True,topic='Langues')
            args=req.post_data_json['p_data']
            data={'books':[book,second],'activity':[note],'questions':[note],'one':[book if args.get('id')==M else second] if args.get('id') in (T,M) and args.get('id')!=A else [note]}.get(args['mode'],[book,note])
        elif act=='feed': data=[dict(id=M,author=B,title='Page à feuilleter',body='<img src=x onerror=alert(1)>',stock=1,net=5000,margin=250,total=5250,state='published',display_name='Lecteur test',created=listing['created_at'],media=1,likes=0,answers=1)]
        elif act=='answers': data=[dict(id=M,author=B,display_name='Lecteur test',body='Une réponse documentée',citation='Tome I',votes=2)]
        elif act=='post':
            assert req.post_data_json['p_data']['total']==5250
            assert len(req.post_data_json['p_data']['media'])==1
            data={'state':'published','id':M}
        else:data=True
    elif path.endswith('/community_reports') and req.method=='POST':
        assert len(req.post_data_json['reason'])>=5
        data=[dict(id=M)]
    elif path.endswith('/rpc/community_market'):
        action=req.post_data_json['p_action']
        if action=='feed':
            data=[dict(id=M,author=B,title='Page à feuilleter',body='<img src=x onerror=alert(1)>',stock=1,net=5000,margin=250,total=5250,state='published',display_name='Savant test',created=listing['created_at'],media=1,likes=0)]
        elif action=='media':
            data=['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=']
        elif action=='orders':
            data=[dict(id=O,post=M,buyer=A,author=B,peer=B,title='Page à feuilleter',display_name='Savant test',state='completed',net=5000,margin=250,created=listing['created_at'],changed=listing['created_at'],contact=False)]
        elif action=='join':
            member=True
            data=True
        else: data=True
    elif path.endswith('/rpc/community_ask'):
        action=req.post_data_json['p_action'];d=req.post_data_json['p_data']
        if action=='inbox':
            data=[dict(post=A,title='Par où commencer la lecture ?',asker_name='Savant test',created=listing['created_at'],answered=False)]
        elif action=='candidates':
            assert d['post']==A,d
            data=[dict(user_id=C3,display_name='Lecteur 3',scholar=True,followed=False,asked=False)]
        elif action=='ask':
            asks.append(d);data={'ok':True}
        else: data={'ok':True}
    elif path.endswith('/rpc/community_reviews'):
        action=req.post_data_json['p_action'];d=req.post_data_json['p_data']
        if action=='seller':
            data={'count':3,'average':4.7,'items':[dict(stars=5,body='Livre conforme, très bien emballé.',created=listing['created_at'],display_name='Lecteur test',mine=False)]}
        elif action=='mine': data={}
        elif action=='leave':
            reviews_left.append(d);data={'ok':True}
        else: data={'ok':True}
    elif path.endswith('/rpc/community_access'): data={'role':'user','aal':'aal1','can_review':False,'can_moderate':False,'verified':False,'member':member}
    elif path.endswith('/rpc/community_redeem_invite'):
        member=req.post_data_json['p_code']=='a'*64
        data=member
    elif path.endswith('/scholar_listings'): data=[dict(listing,title='Annonce à examiner',status='submitted')]
    elif path.endswith('/rpc/search_scholar_listings'): data=[listing]
    elif path.endswith('/rpc/list_favorite_listings'): data=[listing] if favorites else []
    elif path.endswith('/listing_favorites'):
        if req.method=='POST':
            favorites.append({'listing_id':M})
        elif req.method=='DELETE': favorites.clear()
        data=favorites
    elif path.endswith('/rpc/list_my_threads'):
        data=[dict(t,peer_name='Savant test',last_message=messages[-1]['body'] if messages else None,unread=0) for t in threads] if req.post_data_json['p_archived']==archived else []
    elif path.endswith('/rpc/list_thread_messages'):
        data=[] if req.post_data_json.get('p_before') else list(reversed(messages))
    elif path.endswith('/rpc/search_thread_messages'):
        data=[m for m in messages if req.post_data_json['p_query'].lower() in (m['body']+' '+m.get('reference','')).lower()]
    elif path.endswith('/rpc/mark_thread_read'): data=0
    elif path.endswith('/thread_preferences'):
        if req.method in ('POST','PATCH'):
            archived=req.post_data_json.get('archived',archived)
            data=[{'user_id':A,'thread_id':T,'archived':archived}]
        else: data=[{'user_id':A,'thread_id':T,'archived':archived}] if threads else []
    elif path.endswith('/account_removal_requests'):
        if req.method=='POST':
            assert req.post_data_json=={'user_id':A}
            removals.append({'user_id':A,'status':'pending','requested_at':'2026-12-16T12:00:00Z'})
        data=removals.copy()
        if req.method=='DELETE': removals.clear()
    elif path.endswith('/community_profiles'): data=[profile]
    elif path.endswith('/community_directory'): data=[{'user_id':B,'display_name':'Savant test','verified':True}]
    elif path.endswith('/direct_threads'):
        if req.method=='POST': threads.append({'id':T,'member_low':A,'member_high':B,'created_at':'2026-12-15T12:00:00Z'})
        data=threads
    elif path.endswith('/direct_messages'):
        if req.method=='POST': messages.append({'id':f'30000000-0000-4000-8000-{len(messages)+1:012d}','sender_id':A,'thread_id':T,'body':req.post_data_json['body'],'reference':req.post_data_json.get('reference',''),'reply_to':req.post_data_json.get('reply_to'),'created_at':f'2026-12-15T12:00:{len(messages):02d}Z'})
        data=messages[-1:] if req.method=='POST' else messages
    elif path=='/auth/v1/logout':
        route.fulfill(status=204,headers=headers)
        return
    route.fulfill(status=200,headers=headers,body=json.dumps(data))
with sync_playwright() as p:
    browser=getattr(p,os.environ.get('TURATH_BROWSER','chromium')).launch()
    page=browser.new_page(viewport={'width':393,'height':852})
    page.set_default_timeout(7500)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://testproject.supabase.co/**',handle)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.get_by_label('URL du projet Supabase').fill('https://testproject.supabase.co')
    page.get_by_label('Clé publiable sb_publishable_…').fill('sb_publishable_mock')
    page.get_by_role('button',name='Continuer').click()
    Path('previews').mkdir(exist_ok=True)
    # Reading needs no account. Acting asks for one and offers Google, Facebook or e-mail.
    expect(page.get_by_role('heading',name='Question ouverte')).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-public.png')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.get_by_role('button',name='Répondre').click()
    expect(page.get_by_role('heading',name='Rejoindre la conversation')).to_be_visible()
    expect(page.get_by_role('button',name='Continuer avec Google')).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-connexion-demandee.png')
    page.get_by_role('button',name='Fermer').click()
    page.locator('.guest-signin').click()
    page.get_by_role('button',name='Se connecter avec mon e-mail').click()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-connexion.png')
    assert page.get_by_label('Adresse e-mail').count()==1
    page.get_by_label('Adresse e-mail').fill('test@example.invalid')
    page.get_by_label('Mot de passe').fill('wrong-password')
    page.get_by_role('button',name='Connexion',exact=True).click()
    expect(page.get_by_text('Adresse ou mot de passe incorrect.',exact=False)).to_be_visible()
    page.get_by_role('button',name='Créer un compte',exact=True).click()
    page.get_by_label('Nouveau mot de passe').fill('not-real-12345')
    page.get_by_role('button',name='Créer mon compte',exact=True).click()
    expect(page.get_by_role('heading',name='Confirmer mon e-mail')).to_be_visible()
    expect(page.get_by_text('La livraison n’est pas confirmée.',exact=False)).to_be_visible()
    page.get_by_label('Code reçu par e-mail').fill('123456')
    page.get_by_role('button',name='Vérifier mon code').click()
    expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
    page.get_by_role('button',name='Mot de passe oublié ?').click()
    page.get_by_role('button',name='Demander un code').click()
    expect(page.get_by_role('heading',name='Réinitialiser mon mot de passe')).to_be_visible()
    page.get_by_label('Code reçu par e-mail').fill('123456')
    page.get_by_label('Nouveau mot de passe').fill('not-real-12345')
    page.get_by_role('button',name='Changer mon mot de passe').click()
    expect(page.get_by_text('Mot de passe modifié. Connecte-toi.')).to_be_visible()
    # Supprimer un compte ouvert avec Google ou Facebook, donc sans mot de passe : un code suffit, et mène droit à la demande.
    page.get_by_role('button',name='Compte et données',exact=True).click()
    expect(page.get_by_role('heading',name='Suppression de compte')).to_be_visible()
    page.get_by_role('button',name='Sans mot de passe : recevoir un code').click()
    page.get_by_label('Adresse e-mail').first.fill('autre@example.invalid')
    page.get_by_role('button',name='Envoyer mon code de connexion').click()
    expect(page.get_by_role('heading',name='Saisir le code de connexion')).to_be_visible()
    page.get_by_label('Code reçu par e-mail').fill('123456')
    page.get_by_role('button',name='Continuer',exact=True).click()
    expect(page.get_by_role('heading',name='Faire une demande')).to_be_visible()
    page.get_by_role('button',name='Déconnexion').click()
    page.locator('.guest-signin').click()
    page.get_by_role('button',name='Se connecter avec mon e-mail').click()
    expect(page.get_by_role('button',name='Connexion',exact=True)).to_be_visible()
    page.get_by_label('Adresse e-mail').first.fill('test@example.invalid')
    page.get_by_label('Mot de passe').first.fill('not-real')
    page.get_by_role('button',name='Connexion',exact=True).click()
    expect(page.get_by_role('heading',name='Rejoindre le cercle.')).to_be_visible()
    # Les règles se lisent avant de rejoindre : rejoindre, c'est les accepter. Elles se relisent depuis « Compte et données ».
    expect(page.get_by_role('heading',name='Les règles du Cercle')).to_be_visible()
    expect(page.locator('.rules li')).to_have_count(6)
    expect(page.locator('.rules')).to_contain_text('Ni insulte, ni haine, ni harcèlement, ni menace.')
    expect(page.get_by_text('En rejoignant le Cercle, tu acceptes ces règles.')).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth")
    page.screenshot(animations='disabled',path='previews/Cercle-rejoindre.png',full_page=True)
    page.get_by_role('button',name='Compte et données',exact=True).click()
    expect(page.get_by_role('heading',name='Les règles du Cercle')).to_be_visible()
    expect(page.locator('.rules li')).to_have_count(6)
    page.get_by_role('button',name='Envoyer ma demande de suppression').click()
    assert not removals
    page.get_by_role('checkbox',name='Je souhaite demander',exact=False).check()
    page.get_by_role('button',name='Envoyer ma demande de suppression').click()
    expect(page.get_by_role('heading',name='Demande enregistrée')).to_be_visible()
    page.get_by_role('button',name='Retirer ma demande').click()
    expect(page.get_by_role('heading',name='Faire une demande')).to_be_visible()
    assert not removals
    page.get_by_role('button',name='Retour au Cercle').click()
    page.get_by_role('button',name='Rejoindre avec mon e-mail confirmé').click()
    expect(page.get_by_role('heading',name='Le Cercle',exact=True)).to_be_visible()
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Annonces',exact=True).click()
    expect(page.get_by_text('Manuscrits arabes')).to_be_visible()
    page.get_by_role('button',name='♡ Enregistrer',exact=True).click()
    expect(page.get_by_role('button',name='♥ Enregistrée')).to_be_visible()
    page.get_by_role('button',name='Mes annonces',exact=True).click()
    expect(page.get_by_text('Annonce à examiner',exact=True)).to_be_visible()
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Annonces',exact=True).click()
    page.get_by_role('button',name='Mes favoris').click()
    expect(page.get_by_text('Manuscrits arabes')).to_be_visible()
    expect(page.get_by_text('<img src=x onerror=alert(1)>')).to_be_visible()
    assert page.locator('img').count()==0
    assert page.get_by_role('button',name='Admin').count()==0
    page.get_by_role('button',name='Fil',exact=True).click()
    expect(page.get_by_text('Page à feuilleter')).to_be_visible()
    expect(page.locator('.mk-gallery img')).to_be_visible()
    page.get_by_role('button',name='J’aime').click()
    expect(page.get_by_role('button',name='Aimé · 1')).to_be_visible()
    for width in [393,960]:
        page.set_viewport_size(dict(width=width,height=1000))
        page.emulate_media(color_scheme='dark' if width==960 else 'light')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        Path('previews').mkdir(exist_ok=True)
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(animations='disabled',path='previews/Cercle-fil-'+str(width)+'.png')
    page.set_viewport_size(dict(width=393,height=852))
    page.get_by_role('button',name='1 réponse',exact=True).click()
    expect(page.get_by_text('Une réponse documentée')).to_be_visible()
    page.locator(".cb-answer").get_by_role("button",name="Signaler",exact=True).click()
    page.get_by_role('button',name='Annuler',exact=True).click()
    page.get_by_role('button',name='1 réponse',exact=True).click()
    expect(page.locator('.mk-gallery img')).to_have_count(1)
    page.get_by_role('button',name='Suivre',exact=True).click()
    expect(page.get_by_role('button',name='Abonné',exact=True)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    demo=True
    page.emulate_media(color_scheme='light')
    page.get_by_role('button',name='Fil',exact=True).click()
    expect(page.locator('.book-line').first.get_by_text('Voir la fiche')).to_be_visible()
    for w,h in [(320,520),(390,500),(393,852),(768,1024),(1280,800)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('window.scrollTo(0,0)')
        post=page.locator('.mk-post').first
        assert post.bounding_box()['y']<=121,post.bounding_box()
        rect=post.locator('.deal-row').bounding_box()
        assert rect['y']+rect['height']<h-60,rect
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        print('PASS feed layout',w,h,post.bounding_box()['y'],rect['y']+rect['height'])
        page.screenshot(animations='disabled',path='previews/Cercle-fil-mobile-'+str(w)+'.png')
    page.set_viewport_size(dict(width=390,height=600))
    page.get_by_role('button',name='Lecture agrandie',exact=True).click()
    page.get_by_role('button',name='Agrandir le texte',exact=True).click()
    expect(page.locator('.type-tools')).to_contain_text('140 %')
    page.get_by_role('button',name='Fermer',exact=True).click()
    page.get_by_text('Voir la fiche',exact=True).first.click()
    expect(page.get_by_text('Cet ouvrage propose',exact=False)).to_be_visible()
    page.get_by_role('button',name='Livres',exact=True).click()
    expect(page.locator('.tile')).to_have_count(2)
    page.screenshot(animations='disabled',path='previews/Cercle-fil-shop.png')
    page.get_by_role('button',name='Comparer',exact=True).first.click()
    page.get_by_role('button',name='Comparer',exact=True).first.click()
    page.get_by_role('button',name='Comparer (2)',exact=True).click()
    expect(page.locator('.compare-entry')).to_have_count(2)
    page.screenshot(animations='disabled',path='previews/Cercle-fil-comparer.png')
    page.get_by_role('button',name='Vider la comparaison').click()
    page.locator('.tile-link').first.click()
    expect(page.get_by_role('dialog').get_by_text('Cet ouvrage propose',exact=False)).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-detail.png')
    page.get_by_role('button',name='★ 4,7 · 3 avis').click()
    expect(page.get_by_text('Livre conforme, très bien emballé.')).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-avis.png')
    page.get_by_role('button',name='Fermer',exact=True).last.click()
    page.get_by_role('button',name='Fermer',exact=True).click()
    page.get_by_role('button',name='Vue en liste').click()
    expect(page.locator('.book-line')).to_have_count(2)
    page.get_by_role('button',name='Filtrer',exact=True).click()
    page.get_by_label('En stock',exact=True).check()
    page.get_by_role('button',name='Afficher les résultats').click()
    expect(page.locator('.applied').get_by_text('En stock',exact=True)).to_be_visible()
    page.get_by_role('button',name='Rechercher',exact=True).click()
    page.get_by_role('dialog').get_by_role('button',name='Manuscrits',exact=True).click()
    expect(page.locator('.applied').get_by_text('Manuscrits',exact=True)).to_be_visible()
    page.get_by_role('button',name='Créer une alerte').click()
    expect(page.get_by_text('Alerte créée.',exact=False)).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-alerte.png')
    # Pretend the alert is old so that the mocked publications count as new.
    page.evaluate("localStorage.setItem('turath.cercle.alerts',JSON.stringify(JSON.parse(localStorage.getItem('turath.cercle.alerts')).map(x=>({...x,seen:'2000-01-01T00:00:00.000Z'}))))")
    page.get_by_role('button',name='Activité',exact=True).click()
    expect(page.get_by_role('dialog').get_by_text('Fil · Manuscrits')).to_be_visible()
    expect(page.get_by_role('dialog').get_by_text('Savant test te demande de répondre')).to_be_visible()
    page.get_by_role('dialog').get_by_role('button',name='Par où commencer',exact=False).first.click()
    expect(page.locator('.cb-answer')).to_have_count(1)
    page.locator('.ask-answer').first.click()
    page.get_by_role('dialog').get_by_role('button',name='Demander',exact=True).click()
    expect(page.get_by_text('Demande envoyée à Lecteur 3.')).to_be_visible()
    expect(page.get_by_role('dialog').get_by_role('button',name='Demandé',exact=True)).to_be_disabled()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-demander.png')
    assert asks==[{'post':A,'target':C3}],asks
    page.get_by_role('button',name='Fermer',exact=True).click()
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Mes alertes',exact=True).click()
    expect(page.get_by_role('dialog').get_by_text('Fil · Manuscrits')).to_be_visible()
    page.get_by_role('dialog').get_by_role('button',name='Retirer',exact=True).click()
    expect(page.get_by_text('Aucune alerte.',exact=False)).to_be_visible()
    assert page.evaluate("localStorage.getItem('turath.cercle.alerts')") is None
    page.get_by_role('button',name='Fermer',exact=True).last.click()
    page.get_by_role('button',name='Publier',exact=True).click()
    expect(page.get_by_role('button',name='Partager',exact=True)).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-publier.png')
    page.get_by_role('button',name='Fermer',exact=True).click()
    demo=False
    page.get_by_role('button',name='Fil',exact=True).click()
    page.set_viewport_size(dict(width=393,height=852))
    page.get_by_role('button',name='Réserver').click()
    page.get_by_role('button',name='Confirmer la demande').click()
    page.get_by_role('button',name='Donner un avis').click()
    page.get_by_label('Ta note').select_option('4')
    page.get_by_label('Ton avis (facultatif)').fill('Livre conforme, remise rapide.')
    page.screenshot(animations='disabled',path='previews/Cercle-fil-avis-donner.png')
    page.get_by_role('button',name='Publier mon avis').click()
    expect(page.get_by_text('Merci, ton avis est publié.')).to_be_visible()
    assert reviews_left==[{'order':O,'stars':4,'body':'Livre conforme, remise rapide.'}],reviews_left
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Profil',exact=True).click()
    expect(page.get_by_label('Nom affiché',exact=True)).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-profil.png')
    page.get_by_label('Domaines de compétence').fill('Patrimoine')
    page.get_by_label('Références et éléments justificatifs').fill('Trop bref')
    page.get_by_role('button',name='Envoyer ma demande',exact=True).click()
    expect(page.get_by_text('Décris une référence vérifiable',exact=False)).to_be_visible()
    assert not any(m=='POST' and url.endswith('/scholar_applications') for m,url in calls)
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Annuaire',exact=True).click()
    expect(page.get_by_role('heading',name='Savant test')).to_be_visible()
    page.get_by_label('Nom ou présentation').fill('indisponible')
    expect(page.get_by_text('Aucun profil à afficher pour cette sélection.')).to_be_visible()
    page.get_by_label('Nom ou présentation').fill('sâvant')
    page.get_by_label('Profils vérifiés uniquement').check()
    expect(page.get_by_role('heading',name='Savant test')).to_be_visible()
    page.get_by_role('button',name='Contacter').click()
    expect(page.get_by_role('heading',name='Savant test')).to_be_visible()
    page.get_by_label('Message',exact=True).fill('Bonjour, test de messagerie.')
    page.get_by_role('button',name='Envoyer',exact=True).click()
    expect(page.get_by_role('log').get_by_text('Bonjour, test de messagerie.',exact=True)).to_be_visible()
    assert len(messages)==1
    page.get_by_role('button',name='Répondre',exact=True).click()
    page.get_by_label('Message',exact=True).fill('Deuxième message')
    page.get_by_text('Joindre une référence',exact=True).click()
    page.get_by_label('Référence bibliographique (facultative)').fill('Volume 2 page 18')
    page.get_by_role('button',name='Envoyer',exact=True).click()
    expect(page.get_by_role('log').get_by_text('Deuxième message',exact=True)).to_be_visible()
    assert len(messages)==2 and messages[-1]['reply_to']==messages[0]['id']
    messages.append(dict(id='30000000-0000-4000-8000-000000000033',sender_id=B,body='Essai de réponse',thread_id=T,created_at='2026-12-15T12:09:10Z'))
    page.get_by_role('button',name='Actualiser',exact=True).click()
    page.get_by_role('log').get_by_role('button',name='Signaler').click()
    expect(page.get_by_role('dialog')).to_have_count(1)
    page.get_by_label('Précisions (facultatif)').fill('Spam')
    page.get_by_role('button',name='Transmettre le signalement').click()
    expect(page.get_by_role('dialog')).to_have_count(0)
    page.locator('.mail-head').get_by_role('button',name='Rechercher',exact=True).click()
    page.get_by_label('Rechercher dans cette conversation').fill('Volume 2')
    page.get_by_role('button',name='Chercher',exact=True).click()
    expect(page.get_by_role('heading',name='Résultats')).to_be_visible()
    page.get_by_role('button',name='Fermer la recherche').click()
    page.locator('.mail-tools summary').click()
    page.get_by_role('button',name='Archiver',exact=True).click()
    expect(page.get_by_text('Contacte un membre depuis l’annuaire ou une annonce.')).to_be_visible()
    page.get_by_role('button',name='Archivées',exact=True).click()
    expect(page.get_by_role('button',name='Savant test')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.evaluate("sessionStorage.length===0 && Object.keys(localStorage).every(k=>k.startsWith('turath.cercle.'))")
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Déconnexion').click()
    expect(page.get_by_role('heading',name='Le fil du Cercle')).to_be_visible()
    assert page.evaluate("localStorage.getItem('turath.cercle.keep')===null")
    page.locator('.guest-signin').click()
    page.get_by_role('button',name='Se connecter avec mon e-mail').click()
    expect(page.get_by_role('heading',name='Se connecter')).to_be_visible()
    assert page.get_by_text('Bonjour, test de messagerie.').count()==0
    profile['directory_visible']=True
    elevated='staff'
    show_pending=True
    page.get_by_label('Adresse e-mail').first.fill('admin@example.invalid')
    page.get_by_label('Mot de passe').first.fill('not-real')
    page.get_by_role('button',name='Connexion',exact=True).click()
    expect(page.get_by_text('Premier partage',exact=True)).to_be_visible()
    expect(page.get_by_text('Prêt à mettre en ligne')).to_be_visible()
    expect(page.get_by_text('Lecture et transmission',exact=True)).to_be_visible()
    assert '[object HTML' not in page.locator('main').inner_text()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-attente.png')
    page.get_by_role('button',name='Mettre en ligne',exact=True).click()
    assert not released
    page.get_by_role('button',name='Confirmer la publication').click()
    expect(page.get_by_text('Page à feuilleter',exact=True)).to_be_visible()
    assert released==[T]
    page.get_by_role('button',name='Filtrer',exact=True).click()
    page.get_by_role('button',name='Actualiser le fil',exact=True).click()
    page.get_by_role('button',name='Écrire au vendeur',exact=True).click()
    page.get_by_role('button',name='Disponibilité',exact=True).click()
    expect(page.get_by_label('Message',exact=True)).to_have_value('Salam, cet ouvrage est-il encore disponible ?')
    assert len(messages)==3
    page.get_by_role('button',name='Discussions',exact=True).click()
    page.get_by_label('Filtrer les conversations').fill('sâvant')
    page.get_by_role('button',name='Savant test').first.click()
    expect(page.locator('.chat-compose textarea')).to_be_visible()
    page.screenshot(animations='disabled',path='previews/Cercle-fil-retour.png')
    expect(page.get_by_label('Message',exact=True)).to_have_value('Salam, cet ouvrage est-il encore disponible ?')
    for w in [360,960]:
        page.set_viewport_size(dict(width=w,height=850 if w==360 else 1150))
        expect(page.get_by_label('Message',exact=True)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        expect(page.locator('#notice')).to_be_hidden()
        assert page.locator('nav').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        page.wait_for_function('''()=>{const t=document.querySelector('.chat-compose textarea');return t.scrollHeight<=t.clientHeight+1}''',timeout=3000)
        page.screenshot(animations='disabled',path='previews/Cercle-fil-chat-'+str(w)+'.png')
    page.get_by_role('button',name='Envoyer',exact=True).click()
    expect(page.get_by_role('log').get_by_text('Salam, cet ouvrage est-il encore disponible ?')).to_be_visible()
    assert len(messages)==4 and messages[-1]['reference']=='À propos de « Page à feuilleter »'
    assert page.evaluate("sessionStorage.length===0 && Object.keys(localStorage).every(k=>k.startsWith('turath.cercle.'))")
    page.get_by_role('button',name='Fil',exact=True).click()
    page.set_viewport_size(dict(width=393,height=852))
    # A sheet opened while the feed is still loading must survive the end of the loading.
    expect(page.locator('main .cb-actions').first).to_be_visible()
    held=[]
    page.get_by_role('button',name='Messages',exact=True).first.click()
    expect(page.get_by_text('Chargement…',exact=True)).to_be_visible()
    page.get_by_role('button',name='Publier',exact=True).click()
    expect(page.get_by_role('dialog',name='Publier')).to_be_visible()
    page.wait_for_timeout(200)
    assert held,'aucune réponse retenue'
    waiting,held=held,None
    for route in waiting:handle(route)
    expect(page.get_by_text('Chargement…',exact=True)).to_have_count(0)
    expect(page.get_by_role('dialog',name='Publier')).to_be_visible()
    page.get_by_role('button',name='Vendre un livre',exact=True).click()
    page.get_by_label('Titre du livre').fill('Ouvrage')
    page.get_by_label('Description ou extrait').fill('Descriptif pour le test')
    page.get_by_label('Montant vendeur').fill('5000')
    import base64
    photo=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
    upload=page.locator('.creator input[type=file]')
    for i in [1,2]:
        upload.set_input_files(dict(name='media'+str(i)+'.png',mimeType='image/png',buffer=photo))
        expect(page.locator('.media-item')).to_have_count(i)
    page.get_by_role('button',name='Mettre en premier').click()
    page.get_by_role('button',name='Supprimer la pièce 2').click()
    expect(page.locator('.media-item')).to_have_count(1)
    page.get_by_role('button',name='Fil',exact=True).click()
    page.get_by_role('button',name='Publier',exact=True).click()
    page.get_by_role('button',name='Reprendre le brouillon').click()
    expect(page.get_by_label('Titre du livre')).to_have_value('Ouvrage')
    expect(page.locator('.media-item')).to_have_count(1)
    page.get_by_role('button',name='Aperçu',exact=True).click()
    expect(page.locator('.post-sample')).to_contain_text('Descriptif pour le test')
    page.get_by_role('button',name='Fermer',exact=True).click()
    page.get_by_label('J’ai le droit de diffuser').check()
    assert page.locator('.cb-panel form').evaluate('e=>e.checkValidity()')
    page.get_by_role('button',name='Publier maintenant').click()
    expect(page.get_by_text('Ta publication est en ligne.')).to_be_visible()
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Admin',exact=False).click()
    expect(page.get_by_role('heading',name='Protéger l’administration')).to_be_visible()
    page.get_by_role('button',name='Créer une nouvelle association').click()
    expect(page.get_by_role('button',name='Afficher le QR code privé')).to_be_visible()
    assert page.get_by_text('SYNTHETIC-DEMO-ONLY').count()==0
    page.get_by_role('button',name='Afficher le QR code privé').click()
    expect(page.locator('.mfa-qr')).to_have_js_property('complete',True)
    assert page.locator('.mfa-qr').evaluate('e=>e.naturalWidth')>0
    page.get_by_role('button',name='Masquer maintenant').click()
    assert page.locator('.mfa-qr').count()==0
    page.get_by_role('button',name='Retour au fil').click()
    expect(page.get_by_role('heading',name='Le Cercle',exact=True)).to_be_visible()
    elevated=True
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Admin',exact=True).click()
    # Publishing a wird from the plain text format: synthetic text only.
    expect(page.get_by_role('heading',name='Wirds publiés')).to_be_visible()
    page.get_by_role('button',name='Voir le modèle de fichier').click()
    expect(page.locator('.wird-model')).to_contain_text('Nombre | Intitulé | Texte arabe')
    wird_file='Voie : Voie test\nTitre : Essai publié\nRésumé : Démonstration.\nOrdre : 2\n3 | Essai A | سطر | satr | Ligne\n'
    page.locator('.wird-file input').first.set_input_files({'name':'essai.txt','mimeType':'text/plain','buffer':wird_file.encode()})
    expect(page.get_by_text('APERÇU AVANT PUBLICATION')).to_be_visible()
    expect(page.locator('.wird-first')).to_have_text('سطر')
    page.get_by_role('button',name='Enregistrer',exact=True).click()
    expect(page.get_by_text('Essai publié',exact=True)).to_be_visible()
    assert len(wird_saves)==1 and wird_saves[0]['voie']=='Voie test' and wird_saves[0]['position']==2 and wird_saves[0]['published'] is True
    assert wird_saves[0]['pack']['schema']=='turath-wird-1' and wird_saves[0]['pack']['entries'][0]['steps'][0]['n']==3
    page.locator('.wird-file input').first.set_input_files({'name':'faux.txt','mimeType':'text/plain','buffer':'Titre : sans voie\n1 | a | b\n'.encode()})
    expect(page.locator('#notice')).to_contain_text('Voie manquant')
    assert len(wird_saves)==1
    expect(page.get_by_text('Annonce à examiner',exact=True)).to_be_visible()
    assert '[object HTML' not in page.locator('main').inner_text()
    assert page.evaluate("sessionStorage.length===0 && Object.keys(localStorage).every(k=>k.startsWith('turath.cercle.'))")
    page.get_by_role('button',name='Espace',exact=True).click()
    page.get_by_role('button',name='Déconnexion').click()
    expect(page.get_by_role('heading',name='Le fil du Cercle')).to_be_visible()
    assert not errors,errors
    browser.close()
server.shutdown()
print('PASS: mobile layout, invite gate, favorites, XSS, private thread, reply, reference, search, archive, logout; no real API called.')
