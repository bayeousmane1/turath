"""Khatm Kamil dans la page réellement livrée : tous les gestes de l'organisateur, avec un faux pont Android.
Le moteur du mode sans Internet, vérifié contre le SQL, tient le rôle du serveur."""
from pathlib import Path
import json
import re
import time

from playwright.sync_api import expect

from controles import attendre, ecriture_tardive

HERE = Path(__file__).resolve().parent
BASE = 'https://bayeousmane1.github.io/turath/k/'
IP = 'http://192.168.43.1:8080/'
PONT = '(()=>{' + '\n'.join((HERE / n).read_text(encoding='utf-8') for n in ('commun.js', 'qr.js', 'moteur.js')) + """
const tous={};window.__km={dit:[],coupe:false,charge:false,tous,serveur:KamilMoteur.service(tous,()=>Date.now()),qr:t=>KamilQR.svg(t).match(/ d="([^"]{200,})"/)[1]};
window.TurathKamil={postMessage(s){const o=JSON.parse(s);__km.dit.push(o);const r=x=>setTimeout(()=>this.dire({i:o.i,ok:true,...x}),4);
  if(o.op==='rpc'){if(__km.coupe)return setTimeout(()=>this.dire({i:o.i,ok:false,e:'reseau'}),4);const q=JSON.parse(o.b);return r({r:__km.charge&&q.p_action!=='state'?'{"e":"busy"}':JSON.stringify(__km.serveur(q.p_action,q.p_data))})}
  if(o.op==='page')return __km.coupe?setTimeout(()=>this.dire({i:o.i,ok:false,e:'reseau'}),4):r({});
  if(o.op==='serveur')return r(o.marche?{port:8080,ips:[{url:'""" + IP + """',wifi:__km.wifi}]}:{});
  if(o.op==='wifi'){__km.wifi=o.marche;return r(o.marche?{ssid:'AndroidShare;4821',cle:'q7m2kz84tw'}:{})}
  if(o.i&&o.op!=='reponse')r({})},
  dire(o){this.onmessage?.({data:JSON.stringify(o)})}};
})()"""


def jeton(nom):
    return str(nom).ljust(24, '_')


def place_gardee(browser, route, entry, width, height):
    """Une part quittée en cours de lecture se rouvre au même verset, même si l'écriture arabe arrive après le texte ; et le repère ne bouge pas de lui-même."""
    contexte = browser.new_context(viewport={'width': width, 'height': height}, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', has_touch=True)
    contexte.set_default_timeout(6000)

    def ouvrir():
        page = contexte.new_page()
        page.route('**/*', route)
        page.add_init_script(PONT)
        return page

    page = ouvrir()
    page.goto(entry + '#kamil')
    bornes = json.loads((HERE / 'bornes.json').read_text())['hafs']['juz']
    code = page.evaluate('d=>__km.serveur("new",d)', {'admin': jeton('chef'), 't': 'Kamil du Daara', 'r': 'h', 'm': 'juz', 's': bornes, 'g': 1, 'i': 0})['c']
    # Un code lu à voix haute s'écrit souvent « ABC DEF » : l'espace ne compte pas, et la dernière lettre a sa place.
    page.locator('#km-c').press_sequentially(code[:3] + ' ' + code[3:])
    page.get_by_role('button', name='Rejoindre').click()
    page.locator('.km [data-k="prendre"]').first.click()
    page.wait_for_selector('#km-texte [data-i]')
    page.evaluate('document.fonts.ready')
    n = page.evaluate("document.querySelectorAll('#km-texte [data-i]').length")
    vise = page.evaluate("n=>{const e=document.querySelectorAll('#km-texte [data-i]')[n];e.scrollIntoView({block:'center'});return +e.dataset.i}", n * 2 // 3)
    page.wait_for_timeout(1000)
    repere, adresse = page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('turath.kamil.1')).pos)"), page.url
    assert str(vise)[:-1] in repere, (vise, repere)
    # L'application est fermée, puis rouverte sans réseau.
    page.close()
    page = ouvrir()
    page.add_init_script('__km.coupe=true')
    arriver = ecriture_tardive(page)
    page.goto(adresse, wait_until='commit')
    attendre(page, f"!!document.querySelector('#km-texte [data-i=\"{vise}\"]')")
    page.wait_for_timeout(300)
    ou = lambda: page.evaluate("i=>{const r=document.querySelector(`#km-texte [data-i=\"${i}\"]`).getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]}", vise)
    avant = ou()
    arriver()
    page.wait_for_timeout(1000)
    for haut, bas in (avant, ou()):
        assert bas > 60 and haut < height - 110, ('le verset quitté est à l’écran', avant, ou())
    assert page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('turath.kamil.1')).pos)") == repere, 'le repère a bougé tout seul'
    contexte.close()


def check_kamil(browser, route, entry, width, height, capture):
    place_gardee(browser, route, entry, width, height)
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

    # Nouveau : une question d'abord, le reste est déjà choisi, le titre reste à écrire ; changer de réseau ne crée rien.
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
    # « Combien serez-vous ? » ouvre le formulaire, sans « facultatif » ; une réponse toute prête règle le découpage, et le compteur l'ajuste encore.
    expect(km.locator('.km-nouveau > *').first).to_contain_text('Combien serez-vous ?')
    assert 'facultatif' not in km.locator('.km-nouveau').inner_text().lower()
    assert km.locator('.km-combien button').all_inner_texts() == ['10', '30', '50', '100']
    for gens, mode, parts in ((10, 'juz', '30 Juz'), (100, 'nisf', '120 Demi-hizb'), (50, 'hizb', '60 Hizb')):
        geste(f'combien:{gens}')
        expect(km.locator(f'[data-k="combien:{gens}"]')).to_have_attribute('aria-pressed', 'true')
        expect(km.locator(f'[data-k="mode:{mode}"]')).to_have_attribute('aria-pressed', 'true')
        expect(km.locator(f'[data-k="mode:{mode}"] em')).to_have_text('Conseillé')
        expect(km.locator('.km-conseil')).to_contain_text(f'Découpage conseillé : {parts}')
        expect(km.locator('#km-resume')).to_contain_text(parts)
    # La durée s'accorde avec le découpage nommé, comme sur l'affiche : « chacun » pour des Hizb, « chacune » pour des pages.
    expect(km.locator('.km-conseil')).to_have_text('Découpage conseillé : 60 Hizb, ~10 min chacun.')
    geste('combien:100')
    for _ in range(8):
        geste('gens:1')
    expect(km.locator('#km-gens output')).to_have_text('260')
    expect(km.locator('.km-conseil')).to_have_text('Découpage conseillé : 604 Pages, ~1 min chacune.')
    geste('combien:50')
    vue('nouveau-50')
    geste('gens:1')
    expect(km.locator('#km-gens output')).to_have_text('60')
    expect(km.locator('.km-combien [aria-pressed=true]')).to_have_count(0)
    expect(km.locator('[data-k="mode:hizb"]')).to_have_attribute('aria-pressed', 'true')
    geste('mode:juz')
    expect(km.locator('[data-k="noms:1"]')).to_have_attribute('aria-pressed', 'true')
    geste('net:local')
    geste('net:web')
    assert not dits('rpc')[1:] and page.evaluate("location.hash") == '#kamil/nouveau'
    # Le titre n'est plus écrit d'avance : « Grand Kamil du Daara » n'est qu'un exemple grisé.
    expect(page.locator('#km-titre')).to_have_value('')
    expect(page.locator('#km-titre')).to_have_attribute('placeholder', 'Ex. Grand Kamil du Daara')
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
    # Le mot le plus long du Coran (4:75) fait 5,07 fois la hauteur des lettres : il tient sur une ligne, à la plus grande taille et en affichage agrandi.
    if width < 500:
        page.evaluate("()=>{const h=document.documentElement;h.classList.add('lv-zoom');h.style.setProperty('--lv-zoom','1.5');const t=document.querySelector('#km-texte').dataset;window.__t0=t.t;t.t=6}")
        assert page.evaluate("(()=>{const e=document.querySelector('.kl-texte');return e.clientWidth/parseFloat(getComputedStyle(e).fontSize)})()") > 5.1
        page.evaluate("()=>{const h=document.documentElement;h.classList.remove('lv-zoom');h.style.removeProperty('--lv-zoom');document.querySelector('#km-texte').dataset.t=__t0}")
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

    # Réseau perdu : sous « Hors ligne », l'écran TV, le QR Code et le tableau disent depuis quand les chiffres sont arrêtés, et que la lecture continue.
    arret = re.compile(r'^Chiffres arrêtés à 20 h \d\d\. Les lecteurs peuvent continuer : tout se remettra à jour au retour du réseau\.$')
    expect(km.locator('.kt-f')).to_contain_text('Fin estimée')
    page.evaluate('__km.coupe=true')
    battre(9000)
    expect(km.locator('.kt .k-direct')).to_have_text('Hors ligne')
    expect(km.locator('.kt-f')).to_have_text(arret)  # à la place de la fin estimée
    vue('tv-coupe')
    # Couché sur un téléphone, l'écran TV tient en une hauteur : l'anneau cède sa place à la phrase, qui ne recouvre ni le titre ni la grille.
    page.set_viewport_size({'width': 852, 'height': 393})
    assert page.evaluate("(()=>{const r=s=>document.querySelector('.km-tv '+s).getBoundingClientRect();return r('.kt-arret').bottom<=r('.kt-g').top&&r('.kt-et .kr').top>=r('header').bottom})()"), 'écran TV couché : la phrase déborde'
    page.set_viewport_size({'width': width, 'height': height})
    page.evaluate(f"location.hash='#kamil/{code}/qr'")
    battre(9000)
    expect(km.locator('.km-qr .km-arret')).to_have_text(arret)
    vue('qr-coupe')
    page.evaluate(f"location.hash='#kamil/{code}'")
    battre(9000)
    expect(km.locator('#km-direct')).to_have_text('Hors ligne')
    expect(km.locator('#km-arret')).to_have_text(arret)
    vue('tableau-coupe')
    page.evaluate('__km.coupe=false')
    battre(25000)
    expect(km.locator('#km-direct')).to_contain_text('En direct')
    expect(km.locator('#km-arret')).to_be_empty()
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
    # La part est tirée au hasard : son quatrième verset peut être sous la barre du bas, ou si long que sa première ligne passe sous le titre.
    # Le doigt se pose donc là où un lecteur le poserait : sur la ligne du verset la plus proche du milieu de l'écran.
    page.mouse.click(*versets.nth(3).evaluate("""e=>{e.scrollIntoView({block:'center'});const m=innerHeight/2,
      l=[...e.getClientRects()].filter(r=>r.width>12).sort((a,b)=>Math.abs((a.top+a.bottom)/2-m)-Math.abs((b.top+b.bottom)/2-m))[0];return [l.left+l.width/2,(l.top+l.bottom)/2]}"""))
    vue('relais')
    # Un serveur très demandé refuse d'abord : le relais attend sur l'appareil, puis part.
    page.evaluate('__km.charge=true')
    geste('valider')
    battre()
    assert not [x for x in serveur('state', c=invite)['rd'] if x[1]]
    page.evaluate('__km.charge=false')
    battre(25000)
    assert [dernier + 1 in x[1] for x in serveur('state', c=invite)['rd'] if x[1]] == [True], 'relais au verset près'

    # Un Kamil terminé : le bilan, et l'invocation imprimée à la fin du mushaf.
    fini = serveur('new', admin=jeton('fin'), t='Kamil du Daara', r='w', m='juz', s=json.loads((HERE / 'bornes.json').read_text())['warsh']['juz'], g=1)['c']
    prises = page.evaluate("""c=>Array.from({length:30},(_,i)=>{const dev=('lecteur'+i%5).padEnd(24,'_');return[dev,__km.serveur('take',{c,dev,q:'f'+i,nom:'Awa'}).part]})""", fini)
    page.evaluate("location.hash='#kamil'")
    km.locator('#km-c').fill(fini)
    km.get_by_role('button', name='Rejoindre').click()
    # L'accueil a lui aussi un bandeau : on attend le titre du Kamil rejoint, sinon la suite part avant que l'adhésion soit faite.
    expect(km.locator('.k-hero h2')).to_have_text('Kamil du Daara')
    # Tout est pris : le QR Code et l'écran TV invitent à suivre la lecture, plus à prendre une part.
    page.evaluate(f"location.hash='#kamil/{fini}/qr'")
    expect(km.locator('.km-qr figure h2')).to_have_text('Scannez pour suivre la lecture')
    expect(km.locator('.km-qr .km-vie').first).to_have_text('Toutes les parts sont prises · 0 / 30 terminées')
    page.evaluate(f"location.hash='#kamil/{fini}/tv'")
    expect(km.locator('.kt-qr h2')).to_have_text('Scannez pour suivre la lecture')
    page.evaluate("([c,l])=>{for(const [dev,r] of l)__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]})}", [fini, prises])
    page.evaluate(f"location.hash='#kamil/{fini}'")
    battre()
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
    expect(feuille.locator('.km-bilan')).to_contain_text('Grand Kamil du Daara')
    geste('bilantexte', feuille)
    texte = dits('partager')[-1]['texte']
    assert 'Grand Kamil du Daara' in texte and not re.search('Awa|Serigne', texte), texte
    geste('fermer', feuille)
    expect(feuille).to_be_hidden()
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
    # Créé sans rien écrire : le Kamil porte la date du jour, pas un nom que personne n'a choisi.
    expect(km.locator('#km-qr h1')).to_have_text('Kamil du jeudi 24 décembre')
    assert serveur('state', c=code)['t'] == 'Kamil du jeudi 24 décembre'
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
    # Passé minuit, l'heure se lit encore : « 0 h 18 », jamais « h 18 ».
    feuille.locator('#km-fl input').fill('2026-12-25T00:18')
    feuille.get_by_role('button', name='Fixer cette heure').click()
    expect(km.locator('.k-hero')).to_contain_text(re.compile(r'à terminer avant ven\. 25 déc\., 0 h 18'))
    geste('limite')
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
            if hash_ == 'kamil/nouveau':
                # Une réponse toute prête et le découpage qu'elle conseille restent lisibles dans chaque thème.
                page.locator('[data-k="combien:50"]').click()
                expect(page.locator('.km-conseil')).to_contain_text('60 Hizb')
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
          const t=[...document.querySelectorAll('.km-t>*')].filter(e=>B(e).width);t.forEach((a,i)=>t.slice(i+1).forEach(b=>{const p=B(a),q=B(b);if(p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1)o.push('en-tête : '+a.textContent+' sur '+b.textContent)}));
          // Une question et son compteur : le texte ne déborde pas de sa place pour passer sous le compteur.
          for(const g of document.querySelectorAll('.km-gens')){const a=g.firstElementChild,c=g.querySelector('.km-pas');if(!c||!B(a).width)continue;const p=B(a),q=B(c);
            if(a.scrollWidth>a.clientWidth+1||(p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1))o.push('question sous son compteur : '+a.textContent.slice(0,24))}
          return o.slice(0,6)}""")
        assert not coupes, (hash_, width, coupes)
    print('PASS Khatm Kamil, trois thèmes et grands caractères', width, flush=True)
    page.close()


def check_kamil_prises(browser, route, entry, width, height, capture):
    """Prises validées ou signalées par l'organisateur, parts marquées d'un coup, bilan envoyé."""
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
    feuille, dit, demandes, bandeau = km.locator('#km-feuille'), page.locator('.km-dit'), km.locator('.km-demandes'), km.locator('.km-bandeau')

    def geste(nom, dans=None):
        (dans or km).locator(f'[data-k="{nom}"]').first.click()

    def dits(op):
        return page.evaluate('op=>__km.dit.filter(x=>x.op===op)', op)

    def serveur(action, **d):
        return page.evaluate('([a,d])=>__km.serveur(a,d)', [action, d])

    def battre(ms=2100):
        page.clock.run_for(ms)
        page.wait_for_timeout(30)

    def aller(suite=''):
        page.evaluate("h=>{location.hash='#kamil/'+h}", code + suite)

    def appareil(qui):
        return jeton(''.join(f'{ord(c):x}' for c in qui)[:40])

    def prend(qui, juz=None):
        """Un lecteur demande ou prend une part sur son téléphone."""
        d = {'n': 1, 'a': debuts[juz - 1]} if juz else {}
        return serveur('take', c=code, dev=appareil(qui), q=f'{juz}', nom=qui, **d)

    def etats():
        return serveur('state', c=code)['rd'][0][2]

    def vue(nom):
        page.wait_for_timeout(330)  # une annonce ou une feuille finit de monter
        capture(page, f'Kamil-{nom}-{width}')
        fautes = page.evaluate("""()=>{const L=document.documentElement.clientWidth,o=[];for(const e of document.querySelectorAll('.km *')){const r=e.getBoundingClientRect();if(!r.width||e.closest('svg'))continue;
          if(!e.closest('.km-filtres')&&(r.right>L+1||r.left<-1))o.push('déborde '+e.className+' '+r.right);if(e.matches('button:not(.kg-c),input,.km-rond')&&(r.height<42||r.width<40))o.push('petit '+e.className+' '+e.textContent.slice(0,20)+' '+r.width+'x'+r.height)}return o.slice(0,6)}""")
        assert not fautes, (nom, width, fautes)

    # L'accord est demandé dès la création ; Android est prié d'autoriser les notifications à ce moment-là.
    expect(km.locator('[data-k="avis:0"]')).to_have_attribute('aria-pressed', 'true')
    geste('avis:2')
    expect(km.locator('[data-k="avis:2"]')).to_have_attribute('aria-pressed', 'true')
    assert len(dits('notifier')) == 1
    vue('avis')
    geste('creer')
    expect(km.locator('.km-qr .kq')).to_be_visible()
    code = page.evaluate('location.hash').split('/')[1]
    debuts = serveur('state', c=code)['s']
    veille = dits('veille')[-1]['l']
    assert [(x['c'], x['av'], x['u'], x['s'] == debuts, x['local'], len(x['adm']) > 20) for x in veille] == [(code, 2, 'Juz', True, False, True)]
    battre()

    # Une demande s'annonce sous le QR : on répond sans quitter l'écran.
    assert 'dem' in prend('Moussa Diop', 5) and etats()[4] == '3'
    battre()
    expect(bandeau).to_contain_text('Moussa Diop demande Juz 5')
    vue('bandeau')
    geste('accepter', bandeau)
    expect(dit).to_have_text('Accepté : Moussa Diop peut lire Juz 5.')
    expect(bandeau).to_have_count(0)
    assert etats()[4] == '1' and serveur('state', c=code, dev=appareil('Moussa Diop'))['me'][0][3] == 1
    # « Plus tard » : l'annonce se retire jusqu'à la demande suivante.
    prend('Awa Ba', 6)
    battre()
    geste('tard', bandeau)
    expect(bandeau).to_have_count(0)
    prend('Fatou Kane', 7)
    battre()
    expect(bandeau).to_contain_text(re.compile('Awa Ba demande Juz 6.*1 autre'))

    # Tableau de bord : les demandes d'abord ; on refuse avec un mot, puis on accepte le reste.
    aller()
    expect(demandes.locator('li')).to_have_count(2)
    expect(km.locator('[data-k="filtre:1"]')).to_have_text('En cours (3)')
    expect(km.locator('#km-grille [data-kg].kg-d')).to_have_count(2)
    vue('demandes')
    demandes.locator('li', has_text='Awa Ba').get_by_role('button', name='Refuser').click()
    geste('phrase:1', feuille)
    vue('refus')
    feuille.get_by_role('button', name='Refuser').click()
    expect(dit).to_have_text('Refusé. Juz 6 est de nouveau libre.')
    refuse = serveur('state', c=code, dev=appareil('Awa Ba'))
    assert refuse['me'] == [] and refuse['ap'][1] == 'Prenez plutôt une autre part.' and etats()[5] == '0'
    for qui, juz in (('Khady Ndiaye', 8), ('Omar Thiam', 9), ('أمينة سي', 10)):
        prend(qui, juz)
    battre()
    expect(dit).to_contain_text('3 nouvelles demandes : Khady Ndiaye, Omar Thiam')
    # Une demande retirée au même instant n'est pas acceptée à la place d'une autre.
    serveur('back', c=code, dev=appareil('Omar Thiam'), n=1, a=debuts[8])
    geste('accepter+', demandes)
    expect(dit).to_have_text('3 demandes acceptées. Chacun peut lire.')
    expect(demandes).to_have_count(0)
    assert etats()[:10] == '0000101101', etats()
    # Les lecteurs : celui qui attend une réponse n'est pas « sans part ».
    prend('Omar Thiam', 9)
    aller('/lecteurs')
    battre()
    expect(demandes.locator('li')).to_have_count(1)
    expect(km.locator('.km-lect', has_text='Omar Thiam')).to_contain_text('demande Juz 9')
    aller('/tv')
    battre()
    expect(km.locator('.km-tv-b')).to_contain_text('1 demande')
    assert 'Omar' not in km.inner_text()

    # Ne plus valider : la demande en attente est acceptée, et l'organisateur reste prévenu de chaque prise.
    aller()
    geste('avis')
    expect(feuille).to_contain_text('la demande en attente sera acceptée')
    vue('choix-avis')
    geste('accord:1', feuille)
    expect(feuille).to_be_hidden()
    assert etats()[8] == '1' and dits('veille')[-1]['l'][0]['av'] == 1
    battre()
    expect(km.locator('.km-nouvelles')).to_have_count(0)
    page.clock.run_for(3000)
    assert 'part' in prend('Ibrahima Sarr', 11)
    battre()
    expect(dit).to_have_text('Ibrahima Sarr a pris Juz 11.')
    expect(km.locator('.km-nouvelles')).to_contain_text(re.compile('Une nouvelle prise.*Ibrahima Sarr.*Juz 11'))
    page.evaluate('scrollTo(0,0)')
    vue('nouvelles')
    geste('vu')
    expect(km.locator('.km-nouvelles')).to_have_count(0)

    # Marquer plusieurs juz : pris de la main à la main, déjà lus, ou remis à disposition.
    grille = km.locator('#km-grille')
    page.clock.run_for(6000)
    geste('marquer:1')
    expect(km.locator('.km-consigne')).to_be_in_viewport()
    for juz in (1, 2, 3, 5):
        grille.locator(f'[data-kg="{debuts[juz - 1]}"]').click()
    expect(km.locator('.km-marque')).to_contain_text('Juz 1 à 3, 5')
    vue('marquer')
    geste('marque:1')
    expect(feuille.get_by_role('heading')).to_have_text('3 juz pris')
    feuille.get_by_label('Nom').fill('Serigne Saliou')
    vue('marquer-pris')
    feuille.get_by_role('button', name='Enregistrer').click()
    expect(dit).to_have_text('C’est noté pour 3 parts.')
    expect(km.locator('.km-marque')).to_have_count(0)
    assert etats()[:5] == '11101'
    geste('marquer')
    for juz in (2, 3):
        grille.locator(f'[data-kg="{debuts[juz - 1]}"]').click()
    geste('marque:2')
    expect(feuille).to_contain_text('Serigne Saliou · Juz 2')
    feuille.get_by_role('button', name='Enregistrer').click()
    expect(feuille).to_be_hidden()
    assert etats()[:5] == '12201'
    geste('marquer')
    for juz in (3, 5):
        grille.locator(f'[data-kg="{debuts[juz - 1]}"]').click()
    geste('marque:0')
    expect(feuille).to_contain_text(re.compile('n’auront plus leur part.*Moussa Diop · Juz 5.*déjà lue sera à relire'))
    vue('marquer-libres')
    # Moussa termine pendant que l'organisateur hésite : sa lecture n'est pas effacée.
    # L'écran se met à jour derrière la fiche ouverte : ce qui part reste ce qu'elle a montré.
    serveur('done', c=code, dev=appareil('Moussa Diop'), n=1, a=debuts[4], b=debuts[5] - 1)
    battre(5000)
    expect(grille.locator(f'[data-kg="{debuts[4]}"]')).to_have_class(re.compile('kg-2'))
    feuille.get_by_role('button', name='Remettre à disposition').click()
    expect(dit).to_have_text('1 sur 2 : le reste vient de changer.')
    assert etats()[:5] == '12002'
    # Même garantie pour une seule part, depuis la fiche de son lecteur.
    grille.locator(f'[data-kg="{debuts[10]}"]').click()
    expect(feuille.get_by_role('heading').first).to_have_text('Ibrahima Sarr')
    serveur('done', c=code, dev=appareil('Ibrahima Sarr'), n=1, a=debuts[10], b=debuts[11] - 1)
    battre(5000)
    geste('liberer', feuille)
    expect(dit).to_have_text('Cette part vient de changer : rien n’a été modifié.')
    assert etats()[10] == '2'
    grille.locator(f'[data-kg="{debuts[10]}"]').click()
    geste('liberer', feuille)
    expect(feuille).to_be_hidden()
    assert etats()[10] == '0'
    prend('Ibrahima Sarr', 11)
    battre()
    geste('marquer')
    geste('marquer+')
    expect(km.locator('.km-marque')).to_contain_text('Juz 3, 4, 6, 12 à 30')
    geste('marquer')
    expect(km.locator('.km-choisi')).to_have_count(0)

    # Le bilan : l'aperçu est exactement ce qui part, avec ou sans les noms, en texte ou en image.
    geste('bilan')
    apercu = feuille.locator('.km-bilan')
    expect(apercu).to_contain_text('2 juz terminés sur 30')
    expect(apercu).to_contain_text('Juz 5 · An-Nisa · Moussa Diop')
    vue('bilan')
    geste('bilantexte', feuille)
    texte = dits('partager')[-1]['texte']
    assert re.sub(r'\s+', '', apercu.inner_text()) == re.sub(r'[*\s]+', '', texte) and BASE + '#' + code in texte
    assert '⬜ *Encore libres (22)*\nJuz 3, 4, 6, 12 à 30\n' in texte and 'Juz 1 · Al-Fatiha → Al-Baqara · Serigne Saliou' in texte, texte
    geste('bn:0', feuille)
    expect(apercu).not_to_contain_text('Moussa')
    geste('bd:0', feuille)
    expect(apercu).to_contain_text('6 en lecture · 22 libres')
    geste('bilanimage', feuille)
    fin = time.time() + 5
    while 'png' not in dits('partager')[-1]:
        assert time.time() < fin, 'image du bilan'
        page.wait_for_timeout(50)
    assert dits('partager')[-1]['png'].startswith('iVBOR') and 'Moussa' not in dits('partager')[-1]['texte']
    geste('fermer', feuille)
    expect(feuille).to_be_hidden()

    # Comme lecteur, dans l'application : demander, attendre, annuler, être accepté ou refusé.
    autre = serveur('new', admin=jeton('ailleurs'), t='Kamil du Gamou', r='h', m='juz', s=debuts, g=1, i=1, av=2)['c']
    page.evaluate("location.hash='#kamil'")
    km.locator('#km-c').fill(autre)
    km.get_by_role('button', name='Rejoindre').click()
    expect(km.locator('.k-hero')).to_contain_text('Kamil du Gamou')
    expect(km.locator('.k-prendre').first).to_contain_text('Demander')
    km.locator('.k-prendre').first.click()
    feuille.get_by_label('Nom et prénom').fill('Ndèye Fall')
    feuille.get_by_role('button', name='Continuer').click()
    expect(km.locator('.km-attente')).to_contain_text('Juz 1')
    vue('attente')
    geste('retracter')
    expect(km.locator('.km-attente')).to_have_count(0)
    expect(dit).to_have_text('Demande annulée.')
    for reponse, attendu in ((0, 'n’a pas retenu votre demande'), (1, 'a accepté. Bonne lecture')):
        km.locator('.k-prendre').first.click()
        expect(km.locator('.km-attente')).to_have_count(1)
        assert serveur('mark', c=autre, admin=jeton('ailleurs'), n=1, a=1, st=reponse)['nb'] == 1
        battre(4100)
        expect(dit).to_contain_text(attendu)
    expect(km.locator('#km-moi')).to_contain_text(re.compile('Ma lecture en cours.*Juz 1'))

    # Sans Internet : l'appareil signale lui-même la demande, et la réponse donnée dans la notification compte.
    page.evaluate("location.hash='#kamil/nouveau'")
    geste('avis:2')
    geste('net:local')
    geste('creer')
    expect(km.locator('.km-qr .kq')).to_have_count(1)
    ici = page.evaluate('location.hash').split('/')[1]
    page.evaluate("location.hash='#home'")
    page.wait_for_timeout(40)
    page.evaluate("([i,b])=>TurathKamil.dire({op:'api',i,b})", [901, json.dumps({'p_action': 'take', 'p_data': {'c': ici, 'dev': jeton('voisin'), 'q': '1', 'nom': 'Awa', 'n': 1, 'a': 1}})])
    avis = dits('avis')
    assert len(avis) == 1 and (avis[0]['part'], avis[0]['nom'], avis[0]['dem'], avis[0]['c']) == ('Juz 1', 'Awa', True, ici), avis
    page.evaluate("d=>TurathKamil.dire({op:'decision',...d})", {'c': ici, 'n': 1, 'a': 1, 'no': avis[0]['no'], 'st': 1})
    page.clock.run_for(400)
    assert page.evaluate("c=>JSON.parse(localStorage['turath.kamil.local.1'])[c].rd[0].p[0].st", ici) == 1
    assert {(x['c'], x['local']) for x in dits('veille')[-1]['l']} == {(code, False), (ici, True)}
    assert not erreurs, (width, erreurs)
    print('PASS Kamil : prises, marquage, bilan', width, flush=True)
    page.close()
