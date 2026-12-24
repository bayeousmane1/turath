"""Khatm Kamil dans la page réellement livrée : tous les gestes de l'organisateur, avec un faux pont Android.
Le moteur du mode sans Internet, vérifié contre le SQL, tient le rôle du serveur."""
from pathlib import Path
import json
import re
import time

from playwright.sync_api import expect

HERE = Path(__file__).resolve().parent
BASE = 'https://bayeousmane1.github.io/turath/k/'
IP = 'http://192.168.43.1:8080/'
PONT = '(()=>{' + '\n'.join((HERE / n).read_text(encoding='utf-8') for n in ('commun.js', 'qr.js', 'moteur.js')) + """
const tous={};window.__km={dit:[],coupe:false,tous,serveur:KamilMoteur.service(tous),qr:t=>KamilQR.svg(t).match(/ d="([^"]{200,})"/)[1]};
window.TurathKamil={postMessage(s){const o=JSON.parse(s);__km.dit.push(o);const r=x=>setTimeout(()=>this.dire({i:o.i,ok:true,...x}),4);
  if(o.op==='rpc'){if(__km.coupe)return setTimeout(()=>this.dire({i:o.i,ok:false,e:'reseau'}),4);const q=JSON.parse(o.b);return r({r:JSON.stringify(__km.serveur(q.p_action,q.p_data))})}
  if(o.op==='page')return __km.coupe?setTimeout(()=>this.dire({i:o.i,ok:false,e:'reseau'}),4):r({});
  if(o.op==='serveur')return r(o.marche?{port:8080,ips:[{url:'""" + IP + """',wifi:__km.wifi}]}:{});
  if(o.op==='wifi'){__km.wifi=o.marche;return r(o.marche?{ssid:'AndroidShare;4821',cle:'q7m2kz84tw'}:{})}
  if(o.i&&o.op!=='reponse')r({})},
  dire(o){this.onmessage?.({data:JSON.stringify(o)})}};
})()"""


def jeton(nom):
    return str(nom).ljust(24, '_')


def check_kamil(browser, route, entry, width, height, capture):
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs, defauts = [], []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
    page.route('**/*', route)
    page.add_init_script(PONT)
    page.clock.install(time='2026-12-24T20:00:00Z')
    page.goto(entry + '#kamil')
    km = page.locator('.km')
    feuille = km.locator('#km-feuille')

    def geste(nom, dans=None):
        (dans or km).locator(f'[data-k="{nom}"]').first.click()

    def dits(op):
        return page.evaluate('op=>__km.dit.filter(x=>x.op===op)', op)

    def serveur(action, **d):
        return page.evaluate('([a,d])=>__km.serveur(a,d)', [action, d])

    def battre(ms=2100):
        page.clock.run_for(ms)
        page.wait_for_timeout(30)

    def vue(nom):
        """Capture, sans rien qui dépasse ni bouton trop petit pour le doigt."""
        capture(page, f'Kamil-{nom}-{width}')
        fautes = page.evaluate("""()=>{const L=document.documentElement.clientWidth,o=[];for(const e of document.querySelectorAll('.km *')){const r=e.getBoundingClientRect();
          if(!r.width||e.closest('svg')||e.closest('.km-filtres,.km-feuillet,.km-tv .kg'))continue;if(r.right>L+1||r.left<-1)o.push('déborde '+e.className+' '+r.right);
          if(e.matches('button,a.km-verre,a.k-or,input,.km-rond')&&(r.height<42||r.width<40))o.push('petit '+e.className+' '+e.textContent.slice(0,20)+' '+r.width+'x'+r.height)}return o.slice(0,6)}""")
        defauts.extend((nom, f) for f in fautes)

    # Accueil vide, puis code inconnu.
    expect(km.get_by_role('heading', name='Un Coran complet, lu tous ensemble')).to_be_visible()
    vue('accueil')
    km.locator('#km-c').fill('ZZZZZZ')
    km.get_by_role('button', name='Rejoindre').click()
    expect(page.locator('.km-dit')).to_have_text('Aucun Kamil ne porte ce code.')

    # Nouveau : tout est prérempli ; changer de réseau ne crée rien.
    km.get_by_role('link', name=re.compile('Créer|Nouveau')).first.click()
    expect(km.locator('.km-modes button')).to_have_count(8)
    expect(km.locator('[data-k="mode:juz"]')).to_have_attribute('aria-pressed', 'true')
    geste('riwaya:w')
    expect(km.locator('.km-modes button')).to_have_count(9)
    expect(km.locator('[data-k="mode:thumn"]')).to_contain_text('480 parts')
    geste('riwaya:h')
    for _ in range(8):
        geste('gens:1')
    expect(km.locator('.km-modes em')).to_have_text('Conseillé')
    geste('mode:juz')
    geste('net:local')
    geste('net:web')
    assert not dits('rpc')[1:] and page.evaluate("location.hash") == '#kamil/nouveau'
    page.locator('#km-titre').fill('Grand Kamil du Daara')
    vue('nouveau')
    # Page publique injoignable : on le dit, sans montrer un QR qui n'ouvrirait rien.
    page.evaluate('__km.coupe=true')
    geste('creer')
    expect(feuille.get_by_role('heading')).to_have_text('La page en ligne ne répond pas')
    geste('fermer', feuille)
    expect(feuille).to_be_hidden()
    page.evaluate('__km.coupe=false')
    geste('creer')
    expect(km.locator('.km-qr .kq')).to_be_visible()
    code = page.evaluate('location.hash').split('/')[1]
    lien = BASE + '#' + code
    assert page.evaluate("t=>document.querySelector('.km-qr .kq').innerHTML.includes(__km.qr(t))", lien), 'QR différent du lien'
    assert len(page.evaluate('Object.keys(__km.tous)')) == 1
    vue('qr')
    geste('copier')
    expect(page.locator('.km-dit')).to_have_text('Lien copié.')
    assert dits('copier')[-1]['texte'] == lien
    geste('envoyer')
    assert lien in dits('partager')[-1]['texte'] and 'png' not in dits('partager')[-1]

    # Vingt-huit lecteurs, dont vingt-quatre ont terminé : le tableau suit en direct.
    page.evaluate("""c=>{const nom=['Awa','Modou','','Fatou'];for(let i=0;i<28;i++){const dev=('t'+i).padEnd(24,'_'),r=__km.serveur('take',{c,dev,q:'q'+i,nom:nom[i%4]}).part;__km.serveur('state',{c,dev});
      if(i<24)__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]})}}""", code)
    page.evaluate(f"location.hash='#kamil/{code}'")
    battre()
    expect(km.locator('.k-hero')).to_contain_text(re.compile(r'24\s*/\s*30\s*Juz\s*terminés'))
    expect(km.locator('.k-hero')).to_contain_text('80')
    expect(km.locator('#km-direct')).to_contain_text('En direct · 29')  # vingt-huit lecteurs et l'organisateur
    for i, texte in enumerate(('✨ Libres (2)', 'En cours (4)', 'Terminés (24)')):
        expect(km.locator(f'[data-k="filtre:{i}"]')).to_have_text(texte)
    expect(km.locator('#km-grille .kg-2, #km-grille [data-kg].k2')).not_to_have_count(0)
    vue('tableau')

    # Prendre, lire le texte exact, terminer.
    libre = km.locator('#km-liste .k-carte').first
    a = int(libre.locator('.k-prendre').get_attribute('data-a'))
    libre.locator('.k-prendre').click()
    expect(km.locator('#km-texte [data-i]').first).to_be_visible()
    attendu = page.evaluate("""async a=>{for(let f=1,i=1;f<=60;f++){const l=(await(await fetch('kamil/site/t/h'+String(f).padStart(2,'0')+'.txt')).text()).trimEnd().split('\\n');if(a<i+l.length)return l[a-i];i+=l.length}}""", a)
    lu = page.evaluate("a=>document.querySelector(`#km-texte [data-i=\"${a}\"]`).textContent", a)
    assert re.sub('\\s*۝[٠-٩]+\\s*$', '', lu).strip() == attendu.strip(), (lu[:80], attendu[:80])
    taille = page.evaluate("getComputedStyle(document.querySelector('#km-texte [data-i]')).fontSize")
    geste('taille:1')
    assert page.evaluate("getComputedStyle(document.querySelector('#km-texte [data-i]')).fontSize") != taille
    vue('lire')
    geste('termine')
    expect(feuille.get_by_role('heading')).to_have_text('Avez-vous tout lu ?')
    # Le réseau tombe juste avant de valider : la lecture part dès son retour.
    page.evaluate('__km.coupe=true')
    geste('oui', feuille)
    expect(km.locator('#km-note')).to_contain_text('sera transmise dès son retour')
    assert serveur('state', c=code)['rd'][0][2].count('2') == 24
    page.evaluate('__km.coupe=false')
    battre(25000)
    expect(km.locator('#km-note')).not_to_contain_text('transmise')
    assert serveur('state', c=code)['rd'][0][2].count('2') == 25

    # Donner une part à une personne sans téléphone, puis la marquer terminée.
    libre = km.locator('#km-liste .km-corps').first
    libre.click()
    geste('donner', feuille)
    feuille.get_by_label('Prénom').fill('Serigne')
    feuille.get_by_role('button', name='Donner la part').click()
    expect(feuille).to_be_hidden()
    geste('filtre:1')
    expect(km.locator('#km-liste')).to_contain_text('Serigne')
    vue('encours')
    km.locator('#km-liste li', has_text='Serigne').locator('.km-corps').click()
    vue('part')
    geste('faite', feuille)
    expect(feuille).to_be_hidden()
    assert serveur('state', c=code)['rd'][0][2].count('2') == 26

    # Remettre une part, la redécouper en hizb, écrire à tous, mettre en pause, changer l'objectif.
    km.locator('#km-liste .km-corps').first.click()
    geste('liberer', feuille)
    expect(feuille).to_be_hidden()
    geste('filtre:0')
    geste('couper')
    vue('couper')
    geste('coupe:hizb', feuille)
    expect(km.locator('[data-k="filtre:0"]')).to_have_text('✨ Libres (2)')
    geste('message')
    feuille.get_by_label('Message').fill('Rassemblement après la prière du soir.')
    feuille.get_by_role('button', name='Envoyer').click()
    expect(km.locator('#km-note')).to_contain_text('Rassemblement après la prière du soir.')
    geste('ouvert')
    expect(km.locator('#km-note')).to_contain_text('Distribution en pause')
    assert serveur('take', c=code, dev=jeton('tard'), q='1')['e'] == 'paused'
    geste('ouvert')
    expect(km.locator('#km-note')).not_to_contain_text('Distribution en pause')
    geste('but')
    geste('g+', feuille)
    expect(feuille).to_be_hidden()
    assert serveur('state', c=code)['g'] == 2

    # Écran TV, affiche, billets.
    page.evaluate(f"location.hash='#kamil/{code}/tv'")
    expect(km.locator('#km-tele .kq')).to_be_visible()
    assert page.evaluate("t=>document.querySelector('#km-tele .kq').innerHTML.includes(__km.qr(t))", lien)
    vue('tv')
    battre(6500)
    expect(km.locator('.km-tv-b')).to_have_class(re.compile('km-cache'))
    geste('tele') if width < 0 else page.mouse.click(width / 2, height / 2)
    expect(km.locator('.km-tv-b')).not_to_have_class(re.compile('km-cache'))
    geste('tele')
    expect(feuille.locator('.km-adr')).to_have_text(f'bayeousmane1.github.io/turath/k/#{code}/tv')
    geste('fermer', feuille)
    expect(feuille).to_be_hidden()
    page.evaluate(f"location.hash='#kamil/{code}/affiche'")
    expect(km.locator('.km-feuillet svg').first).to_be_visible()
    vue('affiche')
    geste('imprimer:affiche')
    page.wait_for_timeout(60)
    assert dits('imprimer')[-1]['nom'] == 'Affiche - Grand Kamil du Daara' and page.locator('#km-papier .ka').count() == 1
    geste('imprimer:billets')
    page.wait_for_timeout(60)
    assert page.locator('#km-papier .ka-b').count() == 2
    geste('image')
    fin = time.time() + 5
    while 'png' not in dits('partager')[-1]:
        assert time.time() < fin, 'image de l’affiche'
        page.wait_for_timeout(50)
    assert dits('partager')[-1]['png'].startswith('iVBOR') and len(dits('partager')[-1]['png']) > 40000

    # Un lecteur rejoint par le code : il lit, mais ne gère rien.
    page.evaluate("location.hash='#kamil'")
    expect(km.locator('.k-carte')).to_contain_text('Grand Kamil du Daara')
    page.evaluate("c=>{const d=JSON.parse(localStorage['turath.kamil.1']);window.__org=d.liste[0].adm}", code)
    invite = serveur('new', admin=jeton('autre'), t='Kamil du Gamou', r='w', m='hizb', s=json.loads((HERE / 'bornes.json').read_text())['warsh']['rub'][::4], g=0)['c']
    km.locator('#km-c').fill(invite.lower())
    km.get_by_role('button', name='Rejoindre').click()
    expect(km.locator('.k-hero')).to_contain_text('Kamil du Gamou')
    expect(km.locator('#km-gestion')).not_to_contain_text('Gérer le Kamil')
    geste('hasard')
    expect(km.locator('#km-texte')).to_contain_text('KFGQPC, Warsh')
    vue('warsh')
    geste('arret')
    versets = km.locator('#km-texte [data-i]')
    dernier = int(versets.nth(3).get_attribute('data-i'))
    versets.nth(3).click()
    vue('relais')
    geste('valider')
    battre()
    assert [dernier + 1 in x[1] for x in serveur('state', c=invite)['rd'] if x[1]] == [True], 'relais au verset près'

    # Un Kamil terminé : le bilan, et l'invocation imprimée à la fin du mushaf.
    fini = serveur('new', admin=jeton('fin'), t='Kamil du Daara', r='w', m='juz', s=json.loads((HERE / 'bornes.json').read_text())['warsh']['juz'], g=1)['c']
    page.evaluate("""c=>{const dev='lecteur'.padEnd(24,'_');for(let i=0;i<30;i++){const r=__km.serveur('take',{c,dev,q:'f'+i,nom:'Awa'}).part;__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]})}}""", fini)
    page.evaluate("location.hash='#kamil'")
    km.locator('#km-c').fill(fini)
    km.get_by_role('button', name='Rejoindre').click()
    expect(km.locator('.km-fini')).to_contain_text('Le Kamil est complet')
    expect(km.get_by_role('link', name='Lire l’invocation de clôture')).to_have_attribute('href', '#mushaf/30/cloture')
    vue('complet')

    # Clore : le bilan reste, les prénoms disparaissent ; puis supprimer.
    page.evaluate(f"location.hash='#kamil/{code}'")
    geste('clore')
    geste('close', feuille)
    expect(km.locator('#km-direct')).to_contain_text('Clos')
    assert not re.search('Awa|Serigne', page.evaluate('c=>JSON.stringify(__km.tous[c])', code))
    vue('clos')
    geste('bilan')
    assert 'Grand Kamil du Daara' in dits('partager')[-1]['texte']
    geste('supprimer')
    geste('delete', feuille)
    expect(km.get_by_role('heading', name='Mes Kamils')).to_be_visible()
    assert page.evaluate('c=>!__km.tous[c]', code)

    # Sans Internet : cet appareil sert la page, ouvre un Wi-Fi et répond lui-même aux téléphones.
    page.evaluate("location.hash='#kamil/nouveau'")
    geste('net:local')
    avant = len(dits('rpc'))
    geste('creer')
    expect(km.locator('.km-qr .kq')).to_have_count(1)
    geste('wifi+')
    page.clock.run_for(1500)
    expect(km.locator('.km-qr .kq')).to_have_count(2)
    sur_place = page.evaluate('location.hash').split('/')[1]
    assert page.evaluate("([a,b])=>{const q=[...document.querySelectorAll('.km-qr .kq')].map(x=>x.innerHTML);return q[0].includes(__km.qr(a))&&q[1].includes(__km.qr(b))}",
                         ['WIFI:T:WPA;S:AndroidShare\\;4821;P:q7m2kz84tw;;', IP + '#' + sur_place])
    vue('wifi')

    def telephone(action, **d):
        numero = 900 + len(dits('reponse'))
        page.evaluate('([i,b])=>TurathKamil.dire({op:"api",i,b})', [numero, json.dumps({'p_action': action, 'p_data': d})])
        r = dits('reponse')[-1]
        assert r['i'] == numero
        return json.loads(r['r'])
    assert telephone('new', admin=jeton('intrus'), t='Autre', r='h', m='juz', s=[1, 149], g=1) == {'e': 'bad'}
    part = telephone('take', c=sur_place, dev=jeton('voisin'), q='1', nom='Awa')['part']
    assert telephone('take', c=sur_place, dev=jeton('autre'), q='1', n=part[0], a=part[1])['e'] == 'taken'
    # Les téléphones sont servis même quand l'organisateur est ailleurs dans l'application.
    page.evaluate("location.hash='#settings'")
    page.wait_for_timeout(60)
    assert not telephone('done', c=sur_place, dev=jeton('voisin'), n=part[0], a=part[1], b=part[2]).get('e')
    page.clock.run_for(400)
    garde = page.evaluate("c=>JSON.parse(localStorage['turath.kamil.local.1'])[c].rd[0].p.filter(x=>x.st===2).length", sur_place)
    assert garde == 1, 'lecture non sauvegardée'
    page.evaluate(f"location.hash='#kamil/{sur_place}/tv'")
    expect(km.locator('#km-tele .kq')).to_have_count(2)
    vue('tv-wifi')
    page.evaluate(f"location.hash='#kamil/{sur_place}'")
    expect(km.locator('.k-hero')).to_contain_text(re.compile(r'1\s*/\s*30'))
    assert len(dits('rpc')) == avant, 'une demande est partie sur Internet'
    geste('supprimer')
    geste('delete', feuille)
    expect(km.get_by_role('heading', name='Mes Kamils')).to_be_visible()
    page.evaluate("location.hash='#home'")
    page.clock.run_for(121000)
    page.wait_for_timeout(40)
    assert dits('serveur')[-1]['marche'] is False, 'le Wi-Fi doit s’arrêter avec le dernier Kamil'
    assert not erreurs and not defauts, (width, erreurs, defauts)
    print('PASS Khatm Kamil', width, flush=True)
    page.close()


def check_kamil_themes(browser, route, entry, width, height, capture):
    """Nuit émeraude, lapis et grands caractères : rien ne déborde, le texte reste lisible."""
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    page.route('**/*', route)
    page.add_init_script(PONT)
    page.goto(entry + '#kamil/nouveau')
    page.locator('[data-k=creer]').click()
    page.wait_for_selector('.km-qr .kq')
    code = page.evaluate('location.hash').split('/')[1]
    page.evaluate("""c=>{for(let i=0;i<9;i++){const dev=('t'+i).padEnd(24,'_'),r=__km.serveur('take',{c,dev,q:'q'+i,nom:'Awa'}).part;if(i<5)__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]})}}""", code)
    faible = """()=>{const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},lire=s=>(s.match(/[\\d.]+/g)||[]).map(Number);
      const o=[];for(const e of document.querySelectorAll('.km b,.km small,.km h2,.km p,.km button,.km a')){const r=e.getBoundingClientRect();if(!r.width||!e.textContent.trim()||e.closest('.k-hero,.km-qr,.km-tv,svg,[disabled]'))continue;
        let f=e,b=null;while(f&&!b){const c=lire(getComputedStyle(f).backgroundColor);if(getComputedStyle(f).backgroundImage!=='none')break;if(c.length===3||c[3]>.95)b=c;f=f.parentElement}if(!b)continue;
        const t=lire(getComputedStyle(e).color),A=lum(t.slice(0,3)),B=lum(b.slice(0,3)),k=(Math.max(A,B)+.05)/(Math.min(A,B)+.05);if(k<4.4)o.push(e.className+' «'+e.textContent.trim().slice(0,24)+'» '+k.toFixed(1))}return[...new Set(o)].slice(0,8)}"""
    for theme in ('ivory', 'emerald', 'lapis'):
        page.evaluate("t=>{window.__t&&__t.disconnect();const h=document.documentElement,f=()=>{if(h.dataset.theme!==t)h.dataset.theme=t};f();window.__t=new MutationObserver(f);__t.observe(h,{attributes:true,attributeFilter:['data-theme']})}", theme)
        for hash_ in ('kamil/nouveau', 'kamil', f'kamil/{code}'):
            page.evaluate("h=>{location.hash='#'+h}", hash_)
            page.wait_for_timeout(120)
            pales = page.evaluate(faible)
            assert not pales, (theme, hash_, width, pales)
        capture(page, f'Kamil-{theme}-{width}')
    page.evaluate("()=>{const h=document.documentElement;h.classList.add('lv-zoom');h.style.setProperty('--lv-zoom','1.5')}")
    for hash_ in ('kamil/nouveau', 'kamil', f'kamil/{code}', f'kamil/{code}/qr'):
        page.evaluate("h=>{location.hash='#'+h}", hash_)
        page.wait_for_timeout(120)
        capture(page, f'Kamil-zoom-{hash_.split("/")[-1].replace(code, "tableau")}-{width}')
        coupes = page.evaluate("""()=>{const o=[],B=e=>e.getBoundingClientRect();
          for(const c of document.querySelectorAll('.km .k-hero,.km .k-carte,.km-menu,.km-note,.km-t'))for(const e of c.querySelectorAll('*'))if(!e.closest('svg')&&B(e).width&&B(e).right>B(c).right+1)o.push(c.className+' > '+e.className+' '+e.textContent.slice(0,20));
          const t=[...document.querySelectorAll('.km-t>*')].filter(e=>B(e).width);t.forEach((a,i)=>t.slice(i+1).forEach(b=>{const p=B(a),q=B(b);if(p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1)o.push('en-tête : '+a.textContent+' sur '+b.textContent)}));return o.slice(0,6)}""")
        assert not coupes, (hash_, width, coupes)
    print('PASS Khatm Kamil, trois thèmes et grands caractères', width, flush=True)
    page.close()
