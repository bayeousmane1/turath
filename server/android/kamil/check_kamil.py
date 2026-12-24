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
const tous={};window.__km={dit:[],coupe:false,tous,serveur:KamilMoteur.service(tous,()=>Date.now()),qr:t=>KamilQR.svg(t).match(/ d="([^"]{200,})"/)[1]};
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
    expect(km.locator('[data-k="noms:1"]')).to_have_attribute('aria-pressed', 'true')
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
    page.evaluate("""c=>{const nom=['Awa','Modou','Aïssatou','Fatou'];for(let i=0;i<28;i++){const dev=('t'+i).padEnd(24,'_'),r=__km.serveur('take',{c,dev,q:'q'+i,nom:nom[i%4]}).part;__km.serveur('state',{c,dev});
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
    # Le nom est demandé une fois ; la part voulue s'ouvre ensuite d'elle-même.
    expect(feuille.get_by_role('heading')).to_have_text('Votre nom')
    vue('nom')
    feuille.get_by_label('Nom et prénom').fill('N')
    feuille.get_by_role('button', name='Continuer et prendre la part').click()
    expect(page.locator('.km-dit')).to_contain_text('au moins deux lettres')
    feuille.get_by_label('Nom et prénom').fill('Ndèye  Fall')
    feuille.get_by_role('button', name='Continuer et prendre la part').click()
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
    geste('confier', feuille)
    feuille.get_by_label('Nom', exact=True).fill('Serigne')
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

    # Clore : le bilan reste, les noms disparaissent ; puis supprimer.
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
    assert telephone('take', c=sur_place, dev=jeton('autre'), q='1', nom='Modou', n=part[0], a=part[1])['e'] == 'taken'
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


def check_kamil_lecteurs(browser, route, entry, width, height, capture):
    """Suivre chaque lecteur, le prévenir, le joindre, confier sa part ; puis, comme lecteur, répondre à l'organisateur."""
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs = []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
    page.route('**/*', route)
    page.add_init_script(PONT)
    page.clock.install(time='2026-12-24T18:00:00Z')
    page.goto(entry + '#kamil/nouveau')
    km = page.locator('.km')
    feuille, dit = km.locator('#km-feuille'), page.locator('.km-dit')

    def geste(nom, dans=None):
        (dans or km).locator(f'[data-k="{nom}"]').first.click()

    def serveur(action, **d):
        return page.evaluate('([a,d])=>__km.serveur(a,d)', [action, d])

    def battre(ms=2100):
        page.clock.run_for(ms)
        page.wait_for_timeout(30)

    def aller(suite=''):
        page.evaluate("h=>{location.hash='#kamil/'+h}", code + suite)

    def vue(nom):
        capture(page, f'Kamil-{nom}-{width}')
        fautes = page.evaluate("""()=>{const L=document.documentElement.clientWidth,o=[];for(const e of document.querySelectorAll('.km *')){const r=e.getBoundingClientRect();if(!r.width||e.closest('svg'))continue;
          if(!e.closest('.km-filtres')&&(r.right>L+1||r.left<-1))o.push('déborde '+e.className+' '+r.right);if(e.matches('button,input,.km-rond')&&(r.height<42||r.width<40))o.push('petit '+e.className+' '+e.textContent.slice(0,20)+' '+r.width+'x'+r.height)}return o.slice(0,6)}""")
        assert not fautes, (nom, width, fautes)

    # Quatorze lecteurs avec leur nom et leur téléphone : cinq ont terminé, huit lisent, une n'a encore rien pris.
    geste('noms:2')
    geste('creer')
    expect(km.locator('.km-qr .kq')).to_be_visible()
    code = page.evaluate('location.hash').split('/')[1]
    aller()
    expect(km.locator('.km-suivi')).to_contain_text('dès la première part prise')
    aller('/lecteurs')
    expect(km.locator('.km-fini')).to_contain_text('Personne n’a encore pris de part')
    aller()
    noms = ['Aminata Sow', 'Moussa Diop', 'Khady Ndiaye', 'أمينة سي', 'Cheikh Fall', 'Awa Ba', 'Ibrahima Sarr', 'Fatou Kane', 'Ousmane Gueye', 'Mariama Bâ', 'Modou Lô', 'Sokhna Mbaye', 'Omar Thiam']
    page.evaluate("""([c,noms])=>{noms.forEach((nom,i)=>{const dev=('t'+i).padEnd(24,'_'),r=__km.serveur('take',{c,dev,q:'1',n:1,a:__km.serveur('state',{c}).s[i],nom,tel:i===1?'':i===2?'0033612345678':'77 123 45 '+(10+i)}).part;
      if(i<5)__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]});else __km.serveur('state',{c,dev,pos:r[1]+(i-5)*12})});__km.serveur('name',{c,dev:'t99'.padEnd(24,'_'),nom:'Seynabou Dieng'})}""", [code, noms])
    battre()
    expect(km.locator('.km-suivi')).to_contain_text(re.compile('14 lecteurs.*8 lisent · 5 ont terminé · 1 sans part'))
    assert 'à appeler' not in km.locator('.km-suivi').inner_text()
    vue('suivi')
    km.locator('.km-suivi').click()
    lignes = km.locator('.km-lect')
    expect(lignes).to_have_count(14)
    assert re.sub('\\s+', ' ', km.locator('.km-tuiles').inner_text()) == '0 À appeler 8 Lisent 5 Ont terminé 1 Sans part'
    ibrahima = lignes.filter(has_text='Ibrahima Sarr')
    expect(ibrahima).to_contain_text(re.compile(r'Juz 7.*au verset 5:94.*page ouverte'))
    vue('lecteurs')
    # Chercher sans accent, puis un filtre ; la saisie survit au rafraîchissement.
    km.get_by_label('Chercher un nom').fill('mariama ba')
    battre()
    expect(lignes).to_have_count(1)
    assert km.get_by_label('Chercher un nom').input_value() == 'mariama ba'
    km.get_by_label('Chercher un nom').fill('')
    geste('qui:2')
    expect(lignes).to_have_count(5)
    geste('qui:2')
    # Rien de ce qui touche aux personnes n'est écrit sur l'appareil.
    garde = page.evaluate('JSON.stringify(localStorage)')
    assert not re.search('Aminata|Ibrahima|771234', garde), 'un nom ou un numéro est resté dans la mémoire de l’appareil'

    # Trente-cinq minutes plus tard, deux seulement ont donné signe : les autres sont à appeler.
    page.clock.run_for(35 * 60000)
    page.evaluate("c=>{for(const i of[5,6])__km.serveur('state',{c,dev:('t'+i).padEnd(24,'_')})}", code)
    battre(10500)
    expect(km.locator('.km-tuiles .km-urgent')).to_contain_text('6')
    expect(lignes.first).to_contain_text('sans nouvelles depuis 35 min')
    vue('appeler')
    geste('signes')
    expect(dit).to_contain_text('6 lecteurs prévenus')
    expect(km.locator('[data-k="signes"]')).to_have_count(0)
    expect(lignes.first).to_contain_text('prévenu à l’instant, sans réponse')
    assert page.evaluate("c=>['t5','t8','t0'].map(t=>!!__km.serveur('state',{c,dev:t.padEnd(24,'_')}).ap)", code) == [False, True, False]
    page.evaluate("c=>{const d=i=>('t'+i).padEnd(24,'_'),s=__km.serveur('state',{c}).s;__km.serveur('reply',{c,dev:d(8)});__km.serveur('back',{c,dev:d(9),n:1,a:s[9]});__km.serveur('done',{c,dev:d(10),n:1,a:s[10],b:s[11]-1})}", code)
    battre()
    expect(lignes.filter(has_text='Ousmane Gueye')).to_contain_text('« Je lis encore »')
    expect(lignes.filter(has_text='Mariama Bâ')).to_contain_text('n’a pas pu finir')
    assert re.sub('\\s+', ' ', km.locator('.km-tuiles').inner_text()) == '3 À appeler 6 Lisent 6 Ont terminé 2 Sans part'

    # La fiche d'un lecteur : un signe avec un message, l'appel, le SMS, WhatsApp avec le bon indicatif.
    lignes.filter(has_text='Fatou Kane').locator('.km-corps').click()
    expect(feuille.get_by_role('heading', name='Fatou Kane')).to_be_visible()
    vue('lecteur')
    for par, tel in (('whatsapp', '221771234517'), ('appel', '771234517'), ('sms', '771234517')):
        feuille.locator(f'[data-j="{par}"]').click()
        page.wait_for_timeout(20)
        d = page.evaluate("__km.dit.filter(x=>x.op==='joindre').pop()")
        assert (d['par'], d['tel']) == (par, tel) and 'Fatou Kane. Vous lisez Juz 8' in d['texte'] and d['texte'].endswith('#' + code), d
    geste('signemot', feuille)
    geste('phrase:0', feuille)
    vue('message')
    feuille.get_by_role('button', name='Envoyer').click()
    expect(dit).to_contain_text('C’est fait')
    assert page.evaluate("c=>__km.serveur('state',{c,dev:'t7'.padEnd(24,'_')}).ap[1]", code) == 'Nous terminons bientôt.'
    lignes.filter(has_text='Khady Ndiaye').locator('.km-corps').click()
    feuille.locator('[data-j="whatsapp"]').click()
    page.wait_for_timeout(20)
    assert page.evaluate("__km.dit.filter(x=>x.op==='joindre').pop().tel") == '33612345678'
    geste('fermer', feuille)

    # Confier sa part à un autre, d'abord proposé parmi ceux qui sont libres ; la part libre à une personne sans téléphone.
    lignes.filter(has_text='Omar Thiam').locator('.km-corps').click()
    geste('confier', feuille)
    assert '1 part terminée' in feuille.locator('.km-choix button').first.inner_text()
    vue('confier')
    feuille.locator('.km-choix button', has_text='Seynabou Dieng').click()
    expect(dit).to_contain_text('Son téléphone le lui annonce')
    expect(lignes.filter(has_text='Seynabou Dieng')).to_contain_text('Juz 13')
    expect(lignes.filter(has_text='Omar Thiam')).to_contain_text('pas de part')
    assert page.evaluate("c=>__km.serveur('state',{c,dev:'t99'.padEnd(24,'_')}).me.length", code) == 1
    # Une part prise à l'instant par un autre n'est pas retirée par une fiche restée ouverte.
    lignes.filter(has_text='Sokhna Mbaye').locator('.km-corps').click()
    geste('confier', feuille)
    page.evaluate("c=>{const d=i=>('t'+i).padEnd(24,'_'),s=__km.serveur('state',{c}).s;__km.serveur('back',{c,dev:d(11),n:1,a:s[11]});__km.serveur('take',{c,dev:d(3),q:'2',n:1,a:s[11]})}", code)
    feuille.locator('.km-choix button', has_text='Omar Thiam').click()
    expect(dit).to_contain_text('vient d’être prise')
    geste('fermer', feuille)
    battre()
    expect(lignes.filter(has_text='أمينة سي')).to_contain_text('Juz 12')

    # L'heure limite : affichée, puis dépassée.
    aller()
    geste('limite')
    vue('limite')
    geste('dans:30', feuille)
    expect(km.locator('.k-hero')).to_contain_text('à terminer avant 19 h 0')
    assert abs(serveur('state', c=code)['du'] - page.evaluate('Date.now()/6e4') - 30) < 1.1
    page.clock.run_for(31 * 60000)
    battre(10500)
    expect(km.locator('.km-suivi em')).to_contain_text('à appeler')
    km.locator('.km-suivi').click()
    expect(lignes.first).to_contain_text('heure limite passée')
    geste('liste')
    page.wait_for_timeout(20)
    texte = page.evaluate("__km.dit.filter(x=>x.op==='partager').pop().texte")
    assert 'Lisent :' in texte and '- Aminata Sow : Juz 1' in texte and not re.search('[0-9]{6}', texte), texte
    # L'organisateur lit aussi : il se reconnaît, et ne s'appelle pas lui-même.
    aller()
    geste('hasard')
    feuille.get_by_label('Nom et prénom').fill('Ndèye Fall')
    feuille.get_by_label('Téléphone').fill('')
    feuille.get_by_role('button', name='Continuer et prendre la part').click()
    expect(km.locator('#km-texte [data-i]').first).to_be_visible()
    aller('/lecteurs')
    moi = lignes.filter(has_text='Vous')
    expect(moi).to_have_count(1)
    expect(moi.locator('[data-k="signe"]')).to_have_count(0)
    # Ne plus demander le téléphone efface les numéros ; clore efface tout.
    aller()
    geste('noms')
    vue('noms')
    geste('demander:1', feuille)
    expect(feuille).to_be_hidden()
    assert '771234' not in page.evaluate('c=>JSON.stringify(__km.tous[c])', code)
    geste('clore')
    geste('close', feuille)
    expect(km.locator('#km-direct')).to_contain_text('Clos')
    expect(km.locator('.km-suivi')).to_have_count(0)
    assert not re.search('Aminata|Seynabou', page.evaluate('c=>JSON.stringify(__km.tous[c])', code))
    aller('/lecteurs')
    page.wait_for_timeout(60)
    assert page.evaluate('location.hash') == '#kamil/' + code

    # De l'autre côté : cet appareil est un simple lecteur, l'organisateur lui fait signe.
    starts = json.loads((HERE / 'bornes.json').read_text())['hafs']['juz']
    chef = jeton('chef')
    autre = serveur('new', admin=chef, t='Kamil du Gamou', r='h', m='juz', s=starts, g=1, i=1)['c']
    page.evaluate("location.hash='#kamil'")
    km.locator('#km-c').fill(autre)
    km.get_by_role('button', name='Rejoindre').click()
    expect(km.locator('.k-hero')).to_contain_text('Kamil du Gamou')
    geste('prendre')
    expect(km.locator('#km-texte [data-i]').first).to_be_visible()
    page.evaluate("location.hash='#kamil/" + autre + "'")
    battre()
    serveur('call', c=autre, admin=chef, qui=[1], mot='Où en êtes-vous ?')
    battre(4200)
    expect(feuille.get_by_role('heading')).to_have_text('L’organisateur vous fait signe')
    vue('repondre')
    geste('jelis', feuille)
    expect(dit).to_contain_text('Réponse envoyée')
    page.clock.run_for(25000)
    serveur('call', c=autre, admin=chef, qui=[1])
    battre(4200)
    geste('jepeuxpas', feuille)
    expect(km.locator('[data-k="rendre"]')).to_be_visible()
    geste('rendre')
    battre(4200)
    gens = serveur('state', c=autre, admin=chef, p=0, w=2)['gens']
    assert gens[0][1] == 'Ndèye Fall' and gens[0][6] == 2, gens
    serveur('give', c=autre, admin=chef, no=1, n=1, a=starts[2])
    battre(4200)
    expect(km.locator('#km-moi')).to_contain_text('Juz 3')
    expect(dit).to_contain_text('vous confie une part')
    assert not erreurs, (width, erreurs)
    print('PASS Khatm Kamil, suivi des lecteurs', width, flush=True)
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
