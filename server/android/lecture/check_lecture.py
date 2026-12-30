"""La page des versets dans le navigateur : en-tête, bandeau, versets, feuilles, lecteur réduit, page de texte.
Les récitants sont joués par l'essai : rien ne sort sur le réseau. Le texte affiché est comparé, lettre pour lettre, à celui que l'application embarque."""
import json
import re
import struct

from controles import THEMES, attendre as patienter, ecriture_tardive, lisible, pose

VOIX = 'https://verses.quran.foundation/Alafasy/mp3/'
GARDE = 'turath-quran-private-v1'
# Ce qui dépasse de l'écran, s'il y a lieu.
# Affichage « Page » : le verset de la fiche est lisible, entier entre l'en-tête et elle ; trop haut pour y tenir, il est pris à son début.
RANGE = """(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),v=q('.q-page-text .q-page-active'),f=q('.q-verse.q-current'),t=q('.q-reader-head');
  return v.height<=f.top-14-(t.bottom+30)+1?v.top>=t.bottom-1&&v.bottom<=f.top-13:Math.abs(v.top-t.bottom-30)<=2})()"""
PLACE = """(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),v=q('.q-page-text .q-page-active');
  return {haut:v.top,bas:v.bottom,tete:q('.q-reader-head').bottom,fiche:q('.q-verse.q-current').top}})()"""
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#quran-space *,#q-modal *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""
# L'espace, en pixels, entre l'encre la plus basse de la basmala et la première carte.
SOUS_LA_BASMALA = """(()=>{const e=document.querySelector('.q-basmala'),s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d'),pied=document.createElement('i');
 c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;c.direction='rtl';
 pied.style.display='inline-block';e.append(pied);const ligne=pied.getBoundingClientRect().bottom;pied.remove();
 return document.querySelector('#q-passages .q-verse').getBoundingClientRect().top-ligne-c.measureText(e.textContent).actualBoundingBoxDescent})()"""
# À « Maximum », avec les plus grandes lettres : les mots du Coran coupés en deux lignes, ou qui sortent de l'écran.
# Une fois sur un téléphone ordinaire, une fois sur un téléphone réglé en grands caractères, où Android multiplie chaque taille de lettres.
COUPES = r"""[1,1.3].flatMap(fois=>{const h=document.documentElement,q=document.querySelector('#quran-space'),avant=[h.style.getPropertyValue('--lv-zoom'),q.style.getPropertyValue('--q-size')],l=[],g=document.createRange();
 h.style.setProperty('--lv-zoom','1.5');q.style.setProperty('--q-size','68px');h.style.setProperty('--lv-texte',fois);
 const lettres=fois>1?[...q.querySelectorAll('.q-ar,.q-page-text button')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)*fois]):[];for(const [e,t] of lettres)e.style.setProperty('font-size',t+'px','important');
 const m=document.createTreeWalker(q,NodeFilter.SHOW_TEXT);
 while(m.nextNode()){const n=m.currentNode;if(!n.parentElement.checkVisibility())continue;
  for(const x of n.data.matchAll(/\p{Script=Arabic}\S+/gu)){g.setStart(n,x.index);g.setEnd(n,x.index+x[0].length);const r=[...g.getClientRects()].filter(r=>r.width);
   if(r.some(a=>Math.abs(a.top+a.bottom-r[0].top-r[0].bottom)>Math.max(a.height,r[0].height)||a.left<0||a.right>innerWidth))l.push(x[0])}}
 for(const [e] of lettres)e.style.removeProperty('font-size');h.style.removeProperty('--lv-texte');
 h.style.setProperty('--lv-zoom',avant[0]);q.style.setProperty('--q-size',avant[1]);return l})"""
# Le texte arabe d'une carte, sans le signe de fin de verset que la page ajoute.
ARABE = "e=>e.querySelector('.q-ar').firstChild.textContent.trim()"
# Le réglage « À la fin du verset », tel que la feuille « Écoute » le montre : chaque choix, et celui qui est pris.
FIN_DU_VERSET = "[...document.querySelectorAll('#q-modal [data-q=pref][data-k=mode]')].map(b=>[b.dataset.v,b.getAttribute('aria-pressed')])"
# Un message court se lit en entier : au-dessus du lecteur réduit, et par-dessus tout le reste.
LISIBLE = """(()=>{const s=document.querySelector('#status'),r=s.getBoundingClientRect(),l=document.querySelector('.q-player').getBoundingClientRect(),avant=s.style.pointerEvents;
 s.style.pointerEvents='auto';const dessus=[.1,.5,.9].every(x=>[.2,.5,.8].every(y=>document.elementFromPoint(r.left+r.width*x,r.top+r.height*y)===s));s.style.pointerEvents=avant;
 return {dessus,bas:r.bottom,lecteur:l.top}})()"""
# Le verset que l'on entend.
ENTENDU = "(document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent||'')"


def silence(ms):
    """Un son WAV muet : il dure juste ce qu'il faut à l'essai."""
    n = 8 * ms
    return b'RIFF' + struct.pack('<I', 36 + n) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 8000, 8000, 1, 8) + b'data' + struct.pack('<I', n) + b'\x80' * n


def check_lecture(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    erreurs, demandes, son = [], [], {'octets': silence(1500)}
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)

    def voix(r):
        demandes.append(r.request.url)
        r.fulfill(status=200, headers={'content-type': 'audio/wav', 'cache-control': 'no-store'}, body=son['octets'])

    p.route(re.compile(r'^https://verses\.quran\.foundation/'), voix)
    p.route(re.compile(r'^https://bayeousmane1\.github\.io/turath-coran-audio/'), lambda r: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, json={'v': 1, 'du': '', 'voix': []}))
    p.set_default_timeout(8000)
    p.add_init_script("document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI))")
    js, entier = p.evaluate, width == 393
    vue = lambda n: capture(p, f'lc-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    prefs = lambda: js(f"JSON.parse(localStorage.getItem('{GARDE}')).prefs")
    courant = lambda: js("document.querySelector('.q-verse.q-current .q-verse-ref b')?.textContent||''")
    fiche = lambda cle: f"document.querySelector('.ql').classList.contains('ql-apercu')&&document.querySelector('.q-verse.q-current .q-verse-ref b')?.textContent==='{cle}'"
    lu = lambda: js("document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent||''")

    def demandee(n, derniere=False):
        """Le lecteur se dit en lecture dès l'appui ; la demande du son part un instant après : on l'attend."""
        for _ in range(100):
            if VOIX + n in (demandes[-1:] if derniere else demandes):
                return
            p.wait_for_timeout(50)
        raise AssertionError((n, demandes[-3:]))

    def attendre(condition, delai=8000):
        patienter(p, condition, delai)

    def tient(ou, racine='#quran-space'):
        assert not erreurs, (ou, erreurs)
        assert not js('window.__refus||null'), (ou, js('window.__refus'))
        trop = js(DEBORDE)
        assert not trop, (ou, width, trop)
        lisible(p, racine, (ou, width))

    def image():
        """Une image de plus à l'écran : ce que le lecteur remet à l'image suivante, venir au verset ouvert, est fait."""
        js("new Promise(fin=>requestAnimationFrame(()=>requestAnimationFrame(()=>fin(1))))")

    def immobile():
        """La page ne défile plus : trois relevés identiques, à 120 ms d'écart."""
        js("new Promise(fin=>{let y=NaN,n=0;const voir=()=>{n=scrollY===y?n+1:0;y=scrollY;n>1?fin(1):setTimeout(voir,120)};voir()})")

    def ouvrir(cle, mode='verse'):
        js(f"location.hash='#quran/{cle}'")
        attendre(f"location.hash==='#quran/{cle}'&&document.querySelector('.ql')?.dataset.mode==='{mode}'&&!!document.querySelector('#q-v-'+__lc.rang('{cle}'))")
        image()

    def feuille(titre=None):
        if titre:
            attendre(f"document.querySelector('#q-modal')?.open&&document.querySelector('#q-modal-title')?.textContent==={json.dumps(titre)}")
        else:
            attendre("!document.querySelector('#q-modal')?.open")

    def regler(cle, valeur):
        """Un réglage choisi dans la feuille ouverte."""
        p.locator(f'#q-modal [data-q=pref][data-k={cle}][data-v="{valeur}"]').click()
        attendre(f"document.querySelector('#q-modal [data-q=pref][data-k={cle}][data-v=\"{valeur}\"]')?.getAttribute('aria-pressed')==='true'")

    def disposition(mode):
        p.locator('.ql-outils [data-q=prefs]').click()
        feuille('Affichage')
        regler('layout', mode)
        p.locator('#q-modal [data-q=close].q-primary').click()
        feuille()
        attendre(f"document.querySelector('.ql')?.dataset.mode==='{mode}'")

    # ---- La page s'ouvre : un en-tête de trois gestes, le bandeau de la sourate, les versets ----
    p.goto(entry + '#quran/1:1')
    attendre("!!document.querySelector('.ql .q-verse.q-current')")
    # Le texte embarqué par l'application, pour comparer ce qui est affiché.
    js("""window.__lc=(()=>{const c=QuranData,rang=k=>{const [s,a]=k.split(':').map(Number);return c.surahs[s-1].start+a-1};
      return {rang,arabe:k=>c.text[rang(k)-1],nombre:c.text.length}})()""")
    assert js('__lc.nombre') == 6236 and js("__lc.rang('2:255')") == 262
    tete = js("""(()=>{const h=document.querySelector('.q-reader-head');return {retour:h.querySelector('a.q-back').getAttribute('href'),
      titre:h.querySelector('.q-reader-title strong').textContent.trim(),repere:h.querySelector('#q-repere').textContent.replace(/\u00a0/g,' '),
      outils:[...h.querySelectorAll('.ql-outils button')].map(b=>b.getAttribute('aria-label'))}})()""")
    assert tete == {'retour': '#quran', 'titre': 'Al-Fatiha', 'repere': 'Juz 1 · Hizb 1 · Page 1', 'outils': ['Affichage', 'Écoute']}, tete
    assert texte('.ql-bandeau p') == 'Mecquoise · 7 versets' and texte('.ql-bandeau h1').startswith('سورة ')
    # L'ancienne barre d'outils a quitté la page : ses réglages sont dans les feuilles.
    assert not js("!!document.querySelector('.q-reader-tools,.q-meta,[data-q=jump],[data-q=layout],#quran-space select')")
    dit = js("document.querySelector('#quran-space').innerText")
    for ancien in ('Mode versets', 'Aller au verset', 'Écoute immersive', 'Écoute & Trajet', 'Affichage', 'Toutes les sourates', 'Juz 1 |'):
        assert ancien not in dit, ancien
    cartes = js("[...document.querySelectorAll('#q-passages .q-verse')].map(e=>[e.querySelector('.q-verse-ref b').textContent,e.classList.contains('q-current')])")
    assert cartes == [[f'1:{n}', n == 1] for n in range(1, 8)], cartes
    # Le texte de chaque verset est celui de l'application, entier.
    for n in range(1, 8):
        assert p.locator(f'#q-v-{n}').evaluate(ARABE) == js(f"__lc.arabe('1:{n}')"), n
    assert js("[...document.querySelectorAll('#q-passages .q-ayah-number')].map(e=>e.textContent)") == ['۝' + c for c in '١٢٣٤٥٦٧']
    assert not js("!!document.querySelector('.q-basmala')"), 'la Fâtiha porte sa basmala comme premier verset'
    # Les gestes « Explication » et « Note » ne se montrent que sur le verset courant.
    assert js("[...document.querySelectorAll('#q-passages .q-verse-actions')].map(e=>getComputedStyle(e).display)") == ['flex'] + ['none'] * 6
    assert [' '.join(t.split()) for t in p.locator('.q-verse.q-current .q-verse-actions button').all_text_contents()] == ['Explication', 'Note']
    assert texte('#q-reciter-label') == 'Récitant à choisir' and texte('#q-playing-label') == 'Verset 1:1'
    # Tant que le récitant reste à choisir, l'invitation se lit en entier dans le lecteur réduit, même sur un petit téléphone.
    # Le verset reste à côté d'elle dès que la ligne peut les porter tous les deux.
    invite = js("""(()=>{const e=document.querySelector('#q-reciter-label'),v=document.querySelector('#q-playing-label').getBoundingClientRect(),t=e.parentElement.getBoundingClientRect();
      return [e.scrollWidth,e.clientWidth,e.getBoundingClientRect().width,t.width,v.width,v.top<t.bottom-2]})()""")
    assert invite[2] > 40 and invite[0] <= invite[1], ('« Récitant à choisir » est coupé', invite)
    assert invite[5] or invite[3] < invite[0] + invite[4] + 8, ('le verset a disparu alors qu’il avait la place', invite)
    assert js("document.querySelector('.q-player').classList.contains('ql-vide')&&document.querySelector('#q-seek').disabled")
    tient('ouverture')
    if entier:
        vue('versets')

    # ---- Toucher un verset le choisit, sans refaire la page ----
    js("document.querySelector('#q-passages').temoin=1")
    p.locator('#q-v-3 .q-fr').click()
    attendre("location.hash==='#quran/1:3'")
    assert courant() == '1:3' and js("document.querySelector('#q-passages').temoin") == 1, 'la page n’est pas refaite'
    assert texte('#q-playing-label') == 'Verset 1:3' and js(f"JSON.parse(localStorage.getItem('{GARDE}')).last") == '1:3'
    p.locator('#q-v-3 [data-q=bookmark]').click()
    attendre("document.querySelector('#q-v-3 [data-q=bookmark]').getAttribute('aria-pressed')==='true'")
    assert js(f"JSON.parse(localStorage.getItem('{GARDE}')).saved") == ['1:3']
    p.locator('#q-v-3 [data-q=bookmark]').click()
    attendre("document.querySelector('#q-v-3 [data-q=bookmark]').getAttribute('aria-pressed')==='false'")
    # Au clavier, entrer dans un verset le choisit aussi : ses deux actions deviennent atteignables.
    p.locator('#q-v-3 [data-q=bookmark]').focus()
    p.keyboard.press('Shift+Tab')
    assert js("document.activeElement.dataset.q") == 'play' and courant() == '1:3'
    for _ in range(5):
        p.keyboard.press('Tab')
    attendre("location.hash==='#quran/1:4'")
    assert courant() == '1:4' and js("document.activeElement.closest('.q-verse').id") == 'q-v-4' and js("document.activeElement.dataset.q") == 'play'
    assert js("document.querySelector('#q-passages').temoin") == 1, 'la page n’est pas refaite au clavier'
    for _ in range(3):
        p.keyboard.press('Tab')
    assert js("document.activeElement.dataset.q") == 'explain' and js("document.activeElement.closest('.q-verse').id") == 'q-v-4'
    p.locator('#q-v-3 .q-fr').click()
    attendre("location.hash==='#quran/1:3'")

    # ---- La feuille « Affichage » : ambiance, taille, disposition, ce que l'on montre ----
    p.locator('.ql-outils [data-q=prefs]').click()
    feuille('Affichage')
    tient('feuille affichage', '#q-modal')
    if entier:
        vue('affichage')
    for ambiance in ('night', 'emerald', 'lapis', 'ivory'):
        regler('theme', ambiance)
        attendre(f"document.querySelector('#quran-space').classList.contains('q-{ambiance}')&&document.querySelector('#q-modal').classList.contains('q-{ambiance}')")
        tient('feuille affichage, ' + ambiance, '#q-modal')
    regler('theme', 'auto')
    p.locator('#q-modal [data-qp=size]').evaluate("e=>{e.value=46;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
    attendre("document.querySelector('#quran-space').style.getPropertyValue('--q-size')==='46px'&&document.querySelector('#q-size-label').textContent==='46'")
    p.locator('#q-modal [data-qp=size]').evaluate("e=>{e.value=38;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
    attendre("document.querySelector('#q-size-label').textContent==='38'")
    # On garde toujours au moins un des trois affichages.
    p.locator('#q-modal [data-qp=fr]').uncheck()
    attendre("!document.querySelector('#q-passages .q-fr')")
    p.locator('#q-modal [data-qp=ar]').click()
    attendre("document.querySelector('#q-prefs-dit').textContent==='Garde au moins un des trois affichages.'")
    assert js("document.querySelector('#q-modal [data-qp=ar]').checked&&!!document.querySelector('#q-passages .q-ar')")
    p.locator('#q-modal [data-qp=fr]').check()
    attendre("!!document.querySelector('#q-passages .q-fr')")
    p.locator('#q-modal [data-q=close].q-primary').click()
    feuille()

    # ---- La fiche de la sourate, derrière le titre : aller à un verset, sourates voisines ----
    p.locator('.q-reader-title').click()
    feuille('Al-Fatiha')
    assert js("[...document.querySelectorAll('#q-modal .q-info dd')].map(e=>e.textContent)")[:3] == ['1', '7', 'Mecquoise']
    tient('fiche de la sourate', '#q-modal')
    if entier:
        vue('sourate')
    p.fill('#q-jump', '99')
    p.locator('#q-aller button[type=submit]').click()
    attendre("document.querySelector('#q-aller-dit').textContent==='Cette sourate compte 7 versets.'")
    assert js("document.querySelector('#q-modal').open") and courant() == '1:3'
    p.fill('#q-jump', '5')
    p.press('#q-jump', 'Enter')
    feuille()
    attendre("location.hash==='#quran/1:5'")
    assert courant() == '1:5'
    p.locator('.q-reader-title').click()
    feuille('Al-Fatiha')
    voisines = js("[...document.querySelectorAll('#q-modal .ql-voisines>*')].map(e=>[e.tagName,e.getAttribute('href'),e.querySelector('b')?.textContent||''])")
    assert voisines == [['SPAN', None, ''], ['A', '#quran/2:1', 'Al-Baqara']], voisines
    p.locator('#q-modal .ql-voisines a').click()
    attendre("location.hash==='#quran/2:1'&&!document.querySelector('#q-modal')?.open&&document.querySelector('.q-reader-title strong').textContent.trim()==='Al-Baqara'")
    assert texte('.ql-bandeau p') == 'Médinoise · 286 versets' and texte('#q-repere') == 'Juz 1 · Hizb 1 · Page 2'
    # Hors de la Fâtiha et d'at-Tawba, la basmala ouvre la sourate, entière.
    assert texte('.q-basmala') == js("__lc.arabe('1:1')")
    # Entière à l'œil aussi : la première carte, posée dessous, laisse voir le bas de ses derniers signes.
    assert js(SOUS_LA_BASMALA) >= 4, ('la carte couvre la basmala', js(SOUS_LA_BASMALA))
    assert js("document.querySelectorAll('#q-passages .q-verse').length") == 20
    # Le bas de page dit où il mène : la sourate d'avant, la suite de celle-ci.
    suite = js("[...document.querySelectorAll('.q-page-nav button')].map(b=>[b.dataset.q,b.querySelector('small')?.textContent||'',b.querySelector('b').textContent])")
    assert suite == [['range-prev', 'Sourate précédente', 'Al-Fatiha'], ['range-next', '', 'Versets 21 à 40']], suite
    tient('début d’une sourate')
    p.locator('.q-page-nav [data-q=range-next]').click()
    attendre("location.hash==='#quran/2:21'")
    assert texte('.ql-bandeau p') == 'Versets 21 à 40 sur 286' and js("document.querySelector('.ql-bandeau').classList.contains('ql-mince')")
    assert not js("!!document.querySelector('.q-basmala')") and courant() == '2:21'
    haut = js("document.querySelector('.ql-bandeau').getBoundingClientRect().top")
    assert 0 <= haut < height / 2, ('la suite s’ouvre en haut de page', haut)

    # ---- Un long verset s'ouvre à son début ----
    ouvrir('2:282')
    immobile()
    r = js("(()=>{const r=document.querySelector('#q-v-'+__lc.rang('2:282')).getBoundingClientRect();return [r.top,r.height,innerHeight]})()")
    assert r[1] > r[2] * .72 and -2 <= r[0] < r[2] * .4, ('long verset', r)
    assert p.locator(f"#q-v-{js('__lc.rang(\"2:282\")')}").evaluate(ARABE) == js("__lc.arabe('2:282')"), 'le verset de la dette, entier'
    tient('long verset')

    # ---- La feuille « Écoute » : récitant, vitesse, répétition, enchaînement ----
    ouvrir('1:1')
    p.locator('.ql-outils [data-q=ecoute]').click()
    feuille('Écoute')
    assert 'Choisir un récitant' in texte('#q-modal [data-q=select-reciter]') and texte('#q-ou') == 'Al-Fatiha · verset 1'
    tient('feuille écoute', '#q-modal')
    if entier:
        vue('ecoute')
    regler('speed', '1.25')
    pastille = texte('.q-player [data-q=vitesse]')
    assert pastille == texte('#q-modal [data-k=speed][data-v="1.25"]') and prefs()['speed'] == 1.25
    regler('speed', '1')
    # Sans choix déjà fait, la sourate se poursuit seule : « Enchaîner » est pris à la première ouverture. « S'arrêter » reste à un appui.
    assert js(FIN_DU_VERSET) == [['verse', 'false'], ['chain', 'true']] and prefs()['mode'] == 'chain', (js(FIN_DU_VERSET), prefs()['mode'])
    regler('mode', 'verse')
    assert js(FIN_DU_VERSET) == [['verse', 'true'], ['chain', 'false']] and prefs()['mode'] == 'verse'
    regler('mode', 'chain')
    assert prefs()['mode'] == 'chain'
    regler('repeat', '1')
    p.locator('#q-modal .q-modal-head [data-q=close]').click()
    feuille()
    # La pastille du lecteur fait défiler les vitesses.
    p.locator('.q-player [data-q=vitesse]').click()
    attendre(f"JSON.parse(localStorage.getItem('{GARDE}')).prefs.speed===1.25")
    assert texte('.q-player [data-q=vitesse]') == pastille
    for _ in range(4):
        p.locator('.q-player [data-q=vitesse]').click()
    attendre(f"JSON.parse(localStorage.getItem('{GARDE}')).prefs.speed===1")

    # ---- Écouter : sans récitant choisi, le premier appui le demande, puis lit le verset voulu ----
    p.locator('#q-v-2 [data-q=play]').click()
    attendre("!!document.querySelector('#rc-feuille')?.open&&document.querySelector('#rc-feuille h2').textContent==='Voix · Hafs'")
    tient('feuille récitant', '#rc-feuille')
    p.locator('#rc-feuille [data-rc="prendre:afasy"]').click()
    attendre("document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent==='1:2'&&document.querySelector('.q-player').classList.contains('ql-joue')")
    demandee('001002.mp3', derniere=True)
    # « Chargement… » le temps que le son arrive, puis le verset que l'on entend.
    attendre("document.querySelector('#q-playing-label').textContent==='Verset 1:2'")
    assert texte('#q-reciter-label') == 'Al-Afasy' and courant() == '1:2'
    # Le récitant choisi, son nom et le verset se lisent côte à côte, sur la même ligne.
    assert js("""(()=>{const t=document.querySelector('.ql-son-titre').getBoundingClientRect();
      return [...document.querySelectorAll('#q-reciter-label,#q-playing-label')].every(e=>{const r=e.getBoundingClientRect();return r.width>20&&r.top<t.bottom-2})})()"""), 'le nom du récitant et le verset'
    assert not js("document.querySelector('#q-modal').open") and not js("document.querySelector('#q-seek').disabled")
    assert js("document.querySelector('#q-v-2 [data-q=play]').getAttribute('aria-label')") == 'Mettre en pause le verset 1:2'
    # Le bouton du verset en cours met en pause, puis reprend.
    p.locator('#q-v-2 [data-q=play]').click()
    attendre("document.querySelector('#q-v-2').classList.contains('ql-en-pause')&&!document.querySelector('.q-player').classList.contains('ql-joue')")
    assert js("document.querySelector('#q-v-2 [data-q=play]').getAttribute('aria-label')") == 'Reprendre le verset 1:2'
    assert js("document.querySelector('.q-player [data-q=toggle-play]').getAttribute('aria-label')") == 'Écouter'
    tient('verset en pause')
    js("document.querySelector('#q-passages').temoin=2")
    p.locator('#q-v-2 [data-q=play]').click()
    attendre("document.querySelector('.q-player').classList.contains('ql-joue')")
    if entier:
        vue('lecture')
    # À la fin du verset, le suivant s'enchaîne : il devient le verset courant, sans que la page soit refaite.
    attendre("document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent==='1:3'", 9000)
    assert courant() == '1:3' and js("document.querySelector('#q-passages').temoin") == 2
    demandee('001003.mp3')
    attendre("document.querySelector('#q-playing-label').textContent==='Verset 1:3'")
    assert js("document.querySelectorAll('.q-verse.q-playing').length") == 1
    # Le bouton du lecteur réduit met en pause et reprend.
    p.locator('.q-player [data-q=toggle-play]').click()
    attendre("!document.querySelector('.q-player').classList.contains('ql-joue')")
    en_pause = lu()
    p.wait_for_timeout(400)
    assert lu() == en_pause, 'en pause, la lecture n’avance plus'
    # Quitter la page arrête le son.
    js("location.hash='#quran'")
    attendre("!document.querySelector('.ql')")
    n = len(demandes)
    p.wait_for_timeout(1900)
    assert len(demandes) == n, 'plus rien n’est demandé après avoir quitté la lecture'

    # ---- Le retour arrière d'Android referme la feuille ouverte, sans quitter la sourate ; le suivant quitte l'écran ----
    ouvrir('112:2')
    js("document.querySelector('#q-passages').temoin=3")
    # Chaque feuille du lecteur : les appuis qui l'ouvrent, et son titre (l'explication se reconnaît à son texte).
    for ou, appuis, titre in (
            ('explication', ['.q-verse.q-current [data-q=explain]'], None),
            ('affichage', ['.ql-outils [data-q=prefs]'], 'Affichage'),
            ('écoute', ['.ql-outils [data-q=ecoute]'], 'Écoute'),
            ('fiche de la sourate', ['.q-reader-title'], 'Al-Ikhlas'),
            ('note', ['.q-verse.q-current [data-q=note]'], 'Note privée · 112:2')):
        for appui in appuis:
            p.locator(appui).click()
        if titre:
            feuille(titre)
        else:
            attendre("!!document.querySelector('#q-modal[open] .tf-core .tf-lead')")
        p.go_back()
        feuille()
        la = [js('location.hash'), courant(), js("document.querySelector('#q-passages')?.temoin||0")]
        assert la == ['#quran/112:2', '112:2', 3], (ou, 'le retour arrière referme la feuille et laisse la page telle quelle', la)
    # Le choix du récitant a sa propre feuille, la même que dans Écoute & Trajet : le retour la referme de même.
    p.locator('.ql-outils [data-q=ecoute]').click()
    p.locator('#q-modal [data-q=select-reciter]').click()
    attendre("!!document.querySelector('#rc-feuille')?.open&&!document.querySelector('#q-modal').open")
    pose(p)
    p.go_back()
    attendre("!document.querySelector('#rc-feuille').open")
    pose(p)
    assert [js('location.hash'), courant(), js("document.querySelector('#q-passages')?.temoin||0")] == ['#quran/112:2', '112:2', 3], 'choix du récitant'
    # La croix rend le pas d'historique, elle aussi : le retour suivant quitte la sourate, pour l'écran d'où l'on venait.
    p.locator('.ql-outils [data-q=prefs]').click()
    feuille('Affichage')
    p.locator('#q-modal .q-modal-head [data-q=close]').click()
    feuille()
    pose(p)
    assert js('location.hash') == '#quran/112:2' and courant() == '112:2'
    p.go_back()
    attendre("location.hash==='#quran'&&!document.querySelector('.ql')")
    # Pendant l'écoute, la lecture se poursuit sous la feuille. L'adresse attend, pour que le retour la referme sans rien changer d'autre :
    # le son continue, la page n'est pas refaite, et l'adresse rejoint alors le verset où l'on est arrivé.
    ouvrir('2:1')
    js("document.querySelector('#q-passages').temoin=4")
    p.locator('.q-verse.q-current [data-q=play]').click()
    attendre(ENTENDU + "==='2:1'&&document.querySelector('.q-player').classList.contains('ql-joue')")
    p.locator('.ql-outils [data-q=ecoute]').click()
    feuille('Écoute')
    attendre(ENTENDU + "==='2:2'", 9000)
    assert js('location.hash') == '#quran/2:1' and js("document.querySelector('#q-modal').open"), ('sous la feuille, l’adresse attend', js('location.hash'))
    p.go_back()
    feuille()
    attendre("location.hash==='#quran/'+" + ENTENDU)
    assert js("document.querySelector('.q-player').classList.contains('ql-joue')") and js("document.querySelector('#q-passages')?.temoin||0") == 4, 'le retour ne coupe pas la lecture'
    assert js('location.hash') in ('#quran/2:2', '#quran/2:3'), js('location.hash')
    # La carte à partager tient son pas de la même façon : même si le verset a changé dessous, sa croix la referme du premier coup, sans couper le son.
    js("document.querySelector('.q-verse.q-current [data-q=partager]').click()")
    attendre("!!document.querySelector('.ca-feuille')?.open&&history.state?.carte===1")
    adresse, verset = js('location.hash'), js(ENTENDU)
    attendre(ENTENDU + f"!=='{verset}'&&" + ENTENDU + "!==''", 9000)
    assert js('location.hash') == adresse and js("document.querySelector('.ca-feuille').open"), ('sous la carte, l’adresse attend', adresse, js('location.hash'))
    p.locator('.ca-feuille [data-ca=fermer]').click()
    attendre("!document.querySelector('.ca-feuille').open")
    attendre("location.hash==='#quran/'+" + ENTENDU)
    pose(p)
    attendre("document.querySelector('.q-player').classList.contains('ql-joue')")
    assert js("document.querySelector('#q-passages')?.temoin||0") == 4, 'refermer la carte ne refait pas la page'
    p.locator('.q-player [data-q=toggle-play]').click()
    attendre("!document.querySelector('.q-player').classList.contains('ql-joue')")

    # ---- Une page de texte : le verset touché ouvre sa fiche au-dessus du lecteur, sans quitter la page ----
    ouvrir('2:3')
    disposition('page')
    attendre("!!document.querySelector('.ql[data-mode=page] .q-page-text')")
    assert texte('.ql-bandeau p') == 'Page 2 du mushaf'
    page = js("[...document.querySelectorAll('.q-page-text [data-q=page-verse]')].map(b=>[Number(b.dataset.i),b.classList.contains('q-page-active')])")
    assert page == [[8 + k, k == 2] for k in range(5)], page
    for k in range(1, 6):
        assert p.locator(f'.q-page-text [data-i="{7 + k}"]').evaluate('e=>e.firstChild.textContent.trim()') == js(f"__lc.arabe('2:{k}')"), k
    # Sous la page, la fiche du verset courant : le sens et les gestes, sans redire l'arabe.
    assert js("document.querySelectorAll('#q-passages .q-verse').length") == 1 and courant() == '2:3'
    assert js("getComputedStyle(document.querySelector('.q-verse .q-ar')).display") == 'none' and not js("document.querySelector('.ql').classList.contains('ql-apercu')")
    assert not js("[...document.querySelectorAll('.ql-fermer')].some(e=>e.checkVisibility())"), 'aucune croix tant qu’aucune fiche n’est ouverte'
    tient('page de texte')
    js("document.querySelector('.q-page-text').temoin=3;scrollTo(0,0)")
    p.locator('.q-page-text [data-i="12"]').click()
    attendre("document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/2:5'")
    p.wait_for_timeout(300)
    assert courant() == '2:5' and js("document.querySelector('.q-page-text').temoin") == 3, 'la page de texte n’est pas refaite'
    assert js("[...document.querySelectorAll('.q-page-text .q-page-active')].map(b=>b.dataset.i)") == ['12']
    assert len(texte('.q-verse.q-current .q-fr')) > 20
    # La fiche tient à l'écran, entre l'en-tête et le lecteur.
    r = js("""(()=>{const f=document.querySelector('.q-verse.q-current').getBoundingClientRect(),l=document.querySelector('.q-player').getBoundingClientRect(),
      t=document.querySelector('.q-reader-head').getBoundingClientRect();return {haut:f.top,bas:f.bottom,lecteur:l.top,tete:t.bottom,hauteur:innerHeight}})()""")
    assert r['haut'] >= r['tete'] - 1 and r['bas'] <= r['lecteur'] + 1 and r['bas'] > r['hauteur'] * .45, ('fiche à l’écran', r)
    # Le verset touché reste lisible : il se range au-dessus de sa fiche, quel que soit le moteur du navigateur.
    attendre(RANGE)
    tient('fiche du verset')
    if entier:
        vue('page')
    # Toucher encore le même verset la referme ; un autre la rouvre ; sa croix la referme.
    p.locator('.q-page-text [data-i="12"]').click()
    attendre("!document.querySelector('.ql').classList.contains('ql-apercu')")
    p.locator('.q-page-text [data-i="11"]').click()
    attendre(fiche('2:4'))
    p.locator('.q-verse.q-current [data-q=fiche-fermer]').click()
    attendre("!document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/2:4'")
    assert courant() == '2:4'
    # Le retour arrière referme la fiche, et rien d'autre : la page reste là, au verset où la fiche en était.
    pose(p)
    p.locator('.q-page-text [data-i="9"]').click()
    attendre(fiche('2:2'))
    p.locator('.q-page-text [data-i="12"]').click()
    attendre(fiche('2:5'))
    p.locator('.q-verse.q-current [data-q=explain]').click()
    attendre("document.querySelector('#q-modal').open")
    p.go_back()
    attendre("!document.querySelector('#q-modal').open")
    p.wait_for_timeout(150)
    assert js(fiche('2:5')), 'Retour ne referme que l’explication'
    p.go_back()
    attendre("!document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/2:5'")
    assert courant() == '2:5' and js("document.querySelector('.q-page-text').temoin") == 3, 'Retour ne referme que la fiche'
    # Un autre écran s'ouvre pendant qu'elle est là : au retour, la page revient à ce verset, fiche refermée, en un seul appui.
    p.locator('.q-page-text [data-i="9"]').click()
    attendre(fiche('2:2'))
    p.locator('.q-page-text [data-i="11"]').click()
    attendre(fiche('2:4'))
    js("location.hash='carnet'")
    attendre("!document.querySelector('.ql')")
    p.go_back()
    attendre("!!document.querySelector('.ql[data-mode=page]')&&!document.querySelector('.ql').classList.contains('ql-apercu')&&!history.state?.fiche&&location.hash==='#quran/2:4'")
    assert courant() == '2:4'
    pose(p)
    js("document.querySelector('.q-page-text').temoin=3")
    # L'écoute éclaire le verset lu dans la page, sans la refaire, et la fiche le suit.
    p.locator('.q-page-text [data-i="11"]').click()
    attendre("document.querySelector('.ql').classList.contains('ql-apercu')")
    p.locator('.q-verse.q-current [data-q=play]').click()
    attendre("document.querySelector('.q-player').classList.contains('ql-joue')&&document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent==='2:4'")
    attendre("document.querySelector('.q-verse.q-playing .q-verse-ref b')?.textContent==='2:5'", 9000)
    assert js("[...document.querySelectorAll('.q-page-text .q-page-active')].map(b=>b.dataset.i)") == ['12'] and js("document.querySelector('.q-page-text').temoin") == 3
    assert js("document.querySelector('.ql').classList.contains('ql-apercu')") and courant() == '2:5'
    # Le suivi range le verset lu au-dessus de la fiche, au lieu de l'amener au milieu de l'écran, où elle le couvrirait.
    assert prefs()['follow']
    attendre(RANGE)
    p.locator('.q-player [data-q=toggle-play]').click()
    attendre("!document.querySelector('.q-player').classList.contains('ql-joue')")
    # La page suivante s'ouvre en haut, fiche refermée.
    suite = js("[...document.querySelectorAll('.q-page-nav button')].map(b=>b.querySelector('b').textContent)")
    assert suite == ['Page 1', 'Page 3'], suite
    p.locator('.q-page-nav [data-q=range-next]').click()
    attendre("location.hash==='#quran/2:6'&&!document.querySelector('.ql').classList.contains('ql-apercu')")
    assert texte('.ql-bandeau p') == 'Page 3 du mushaf'
    haut = js("document.querySelector('.ql-bandeau').getBoundingClientRect().top")
    assert 0 <= haut < height / 2, ('la page suivante s’ouvre en haut', haut)
    # Un verset court touché en bas de l'écran, là où sa fiche va s'ouvrir : il remonte se ranger juste au-dessus d'elle.
    # Sa place est relevée au moment même du toucher : c'est elle que la règle regarde, quoi qui ait fait défiler la page avant.
    ouvrir('114:1', 'page')
    court = js("__lc.rang('114:4')")
    js(f"""(()=>{{const e=document.querySelector('.q-page-text [data-i="{court}"]');scrollBy(0,e.getBoundingClientRect().bottom-innerHeight+230);
      document.addEventListener('click',()=>{{const r=e.getBoundingClientRect();window.__touche={{haut:r.top,bas:r.bottom}}}},{{capture:true,once:true}})}})()""")
    p.locator(f'.q-page-text [data-i="{court}"]').click()
    attendre("document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/114:4'")
    attendre(RANGE)
    immobile()
    g, touche = js(PLACE), js('window.__touche')
    assert touche['bas'] > g['fiche'] - 13, ('la fiche s’ouvre sur le verset touché', touche, g)
    assert abs(g['bas'] - (g['fiche'] - 14)) <= 2, ('verset court rangé au-dessus de sa fiche', touche, g)
    tient('verset court et sa fiche')
    # Le verset d'avant, lisible au-dessus : sa fiche remplace l'autre, et la page ne bouge pas.
    y = js('scrollY')
    p.locator(f'.q-page-text [data-i="{court - 1}"]').click()
    attendre(fiche('114:3'))
    immobile()
    assert js(RANGE) and js('scrollY') == y, ('verset déjà lisible : la page ne bouge pas', y, js('scrollY'), js(PLACE))
    # Un verset plus haut que la place libre : il est pris à son début, sous l'en-tête, et sa fin se lit en faisant défiler.
    ouvrir('2:282', 'page')
    p.locator(f".q-page-text [data-i=\"{js('__lc.rang(\"2:282\")')}\"]").click()
    attendre("document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/2:282'")
    attendre(RANGE)
    immobile()
    g = js(PLACE)
    assert abs(g['haut'] - g['tete'] - 30) <= 2 and g['bas'] > g['fiche'], ('verset long pris à son début', g)
    # L'affichage change, la fiche encore ouverte : elle s'en va avec la page, et le retour arrière ne garde rien d'elle.
    disposition('verse')
    pose(p)
    assert not js("!!document.querySelector('.ql-apercu')||!!history.state?.fiche") and js('location.hash') == '#quran/2:282'
    ouvrir('2:6')

    # ---- Un seul verset à la fois ----
    disposition('focus')
    assert js("document.querySelectorAll('#q-passages .q-verse').length") == 1 and texte('.ql-bandeau p') == 'Verset 6 sur 286'
    suite = js("[...document.querySelectorAll('.q-page-nav button')].map(b=>b.querySelector('b').textContent)")
    assert suite == ['Verset 5', 'Verset 7'], suite
    tient('un verset')
    disposition('verse')

    # ---- L'écoute immersive se lance depuis la feuille « Écoute », et se quitte d'un bouton ----
    ouvrir('1:1')
    p.locator('.q-player [data-q=ecoute]').click()
    feuille('Écoute')
    p.locator('#q-modal [data-q=audio-focus]').click()
    attendre("document.querySelector('.ql').classList.contains('ql-immersif')&&!document.querySelector('#q-modal').open&&!!document.querySelector('#q-immersive .q-immersive-card.active')")
    assert js("document.querySelector('#q-passages').hidden&&!document.querySelector('.ql-bandeau')")
    tient('écoute immersive')
    p.locator('.ql-quitter [data-q=audio-focus]').click()
    attendre("!document.querySelector('.ql').classList.contains('ql-immersif')&&!!document.querySelector('.ql-bandeau')")

    # ---- Les thèmes de l'application, et l'ambiance « Nuit » propre au Coran ----
    # Le thème est choisi dans les Paramètres, comme le fait le lecteur : en « Auto », le Coran le suit.
    def theme_appli(theme):
        js("location.hash='#parametres'")
        attendre("!!document.querySelector('[data-rg-theme]')")
        p.locator(f'[data-rg-theme={theme}]').click()
        attendre(f"document.documentElement.dataset.theme==='{theme}'")

    for theme in (*THEMES[1:], THEMES[0]):
        theme_appli(theme)
        ouvrir('1:1')
        attendre(f"document.querySelector('#quran-space').classList.contains('q-{theme}')")
        tient('thème ' + theme)
        if entier:
            vue('theme-' + theme)
    p.locator('.ql-outils [data-q=prefs]').click()
    feuille('Affichage')
    regler('theme', 'night')
    p.locator('#q-modal [data-q=close].q-primary').click()
    feuille()
    attendre("document.querySelector('#quran-space').classList.contains('q-night')")
    tient('ambiance nuit')
    if entier:
        vue('nuit')
    p.locator('.ql-outils [data-q=prefs]').click()
    feuille('Affichage')
    regler('theme', 'auto')
    p.locator('#q-modal [data-q=close].q-primary').click()
    feuille()

    # ---- Texte agrandi (basse vision) : rien ne déborde, le lecteur reste à l'écran ----
    js("location.hash='#affichage'")
    attendre("!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1.3"]').check()
    ouvrir('1:1')
    assert js("document.documentElement.classList.contains('lv-zoom')")
    r = js("(()=>{const l=document.querySelector('.q-player').getBoundingClientRect();return [l.left,l.right,l.bottom,innerWidth,innerHeight]})()")
    assert r[0] >= -1 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, ('lecteur agrandi', r)
    # Dans l'en-tête, le repère tient entre le retour et les deux boutons, sans être coupé.
    r = js("""(()=>{const b=e=>document.querySelector(e).getBoundingClientRect(),m=document.querySelector('#q-repere'),t=document.createRange();t.selectNodeContents(m);const x=t.getBoundingClientRect();
      return {gauche:x.left,droite:x.right,retour:b('.q-reader-head .q-back').right,outils:b('.ql-outils').left}})()""")
    assert r['gauche'] >= r['retour'] - 1 and r['droite'] <= r['outils'] + 1, ('repère agrandi', r)
    assert texte('#q-playing-label') == 'Verset 1:1' and js("document.querySelector('#q-playing-label').getBoundingClientRect().width") > 40
    # Lecteur très étroit : l'invitation à choisir un récitant y est cachée, et la ligne du verset reste la même, récitant choisi ou non.
    lignes = js("""(()=>{const t=document.querySelector('.ql-son-titre'),avait=t.classList.contains('ql-sans-voix'),lire=()=>{const s=getComputedStyle(t);return [s.overflowX,s.flexWrap,s.maxHeight].join(' ')};
      t.classList.add('ql-sans-voix');const sans=lire();t.classList.remove('ql-sans-voix');const avec=lire();t.classList.toggle('ql-sans-voix',avait);
      return [getComputedStyle(document.querySelector('#q-reciter-label')).display,sans,avec]})()""")
    assert lignes[0] != 'none' or lignes[1] == lignes[2], ('la ligne du verset change sans récitant', lignes)
    assert not js(DEBORDE), ('agrandi', js(DEBORDE))
    if entier:
        vue('agrandi')
    # Le mot le plus long du Coran (4:75, « wa-l-mustaḍʿafîna ») reste entier, jusque sur le plus petit des téléphones.
    if width < 500:
        for mode in ('page', 'focus', 'verse'):
            disposition(mode)
            ouvrir('4:75', mode)
            for large in (320, width):
                p.set_viewport_size(dict(width=large, height=height))
                image()
                assert not js(COUPES), (mode, large, js(COUPES))
    elif width == 800:
        # Et partout ailleurs : téléphone couché, petite tablette, menu ouvert à côté du texte.
        for mode in ('page', 'focus', 'verse'):
            disposition(mode)
            ouvrir('4:75', mode)
            for large, haut in ((600, 960), (915, 412), (1024, 768)):
                p.set_viewport_size(dict(width=large, height=haut))
                image()
                assert not js(COUPES), (mode, large, js(COUPES))
        p.set_viewport_size(dict(width=width, height=height))
    js("location.hash='#affichage'")
    attendre("!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1"]').check()
    # Appareil plein : la note qui n'a pas pu être gardée n'est pas annoncée « enregistrée ».
    js("location.hash='#quran/1:2'")
    attendre("!!document.querySelector('.q-verse.q-current [data-q=note]')")
    p.locator('.q-verse.q-current [data-q=note]').click()
    attendre("!!document.querySelector('#q-note-input')")
    p.fill('#q-note-input', 'Une note d’essai')
    js("window.__poser=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('plein','QuotaExceededError')};null")
    p.locator('#q-modal [data-q=save-note]').click()
    attendre("!document.querySelector('#q-modal')?.open")
    assert texte('#status') == 'L’appareil manque de place : ce changement n’a pas pu être gardé.', texte('#status')
    l = js(LISIBLE)
    assert l['dessus'] and l['bas'] <= l['lecteur'], ('message caché par le lecteur', l)
    js("Storage.prototype.setItem=window.__poser;null")
    p.locator('.q-verse.q-current [data-q=note]').click()
    attendre("!!document.querySelector('#q-note-input')")
    p.locator('#q-modal [data-q=save-note]').click()
    attendre("!document.querySelector('#q-modal')?.open")
    assert texte('#status') == 'Note privée enregistrée.' and js(LISIBLE)['dessus'], texte('#status')
    # Fermer la feuille sans « Enregistrer » garde la note commencée. Un champ vidé n'efface rien ; « Enregistrer » un champ vide, si.
    notes = "JSON.parse(localStorage.getItem('%s')).notes['1:2']" % GARDE
    for mots, bouton in (('Une note commencée', ''), ('', ''), ('', 'save-note')):
        p.locator('.q-verse.q-current [data-q=note]').click()
        attendre("!!document.querySelector('#q-note-input')")
        p.fill('#q-note-input', mots)
        if bouton:
            p.locator(f'#q-modal [data-q={bouton}]').click()
        else:
            p.keyboard.press('Escape')
        attendre("!document.querySelector('#q-modal')?.open")
        if mots:
            attendre("document.querySelector('#status').textContent.trim()==='Note gardée.'")
        assert js(notes) == (None if bouton else 'Une note commencée'), (mots, bouton, js(notes))

    # ---- Sans réseau : le lecteur dit qu'il attend, puis pourquoi le son n'est pas venu et quoi faire, en français ----
    retenues = []
    muet = re.compile(r'^https://verses\.quran\.foundation/.*001004')
    p.route(muet, lambda r: retenues.append(r))
    p.locator('#q-v-4 [data-q=play]').click()
    attendre("document.querySelector('#q-playing-label').textContent==='Chargement… 1:4'")
    for _ in range(100):
        if retenues:
            break
        p.wait_for_timeout(50)
    erreurs_avant = len(erreurs)
    retenues.pop().abort('internetdisconnected')
    attendre("document.querySelector('#status').textContent.startsWith('Le son n’est pas arrivé.')")
    assert texte('#status') == 'Le son n’est pas arrivé. Il faut Internet pour écouter : réessaie quand la connexion revient.' and js(LISIBLE)['dessus'], texte('#status')
    assert not js("document.querySelector('.q-player').classList.contains('ql-joue')")
    # La coupure voulue par l'essai se lit dans la console : elle ne compte pas comme une erreur de la page.
    assert all('ERR_INTERNET_DISCONNECTED' in x for x in erreurs[erreurs_avant:]), erreurs
    del erreurs[erreurs_avant:]
    p.unroute(muet)

    # ---- Qui utilisait déjà l'application : « S'arrêter », enregistré d'office par l'ancienne page, passe une fois à « Enchaîner » ----
    js("(()=>{const s=JSON.parse(localStorage.getItem('%s'));s.prefs.v=2;s.prefs.mode='verse';s.prefs.theme='night';localStorage.setItem('%s',JSON.stringify(s))})()" % (GARDE, GARDE))
    p.goto('about:blank')
    p.goto(entry + '#quran/1:2')
    attendre("!!document.querySelector('.ql .q-verse.q-current')")
    p.locator('.ql-outils [data-q=ecoute]').click()
    feuille('Écoute')
    assert js(FIN_DU_VERSET) == [['verse', 'false'], ['chain', 'true']], ('l’ancien réglage d’office n’est pas passé à « Enchaîner »', js(FIN_DU_VERSET))
    # L'ambiance « Nuit » choisie sous l'ancienne page, elle, reste : seul le réglage d'office change.
    p.locator('#q-modal .q-modal-head [data-q=close]').click()
    feuille()
    p.locator('.ql-outils [data-q=prefs]').click()
    feuille('Affichage')
    assert js("document.querySelector('#q-modal [data-q=pref][data-k=theme][data-v=night]').getAttribute('aria-pressed')") == 'true', 'l’ambiance choisie a été perdue'
    regler('theme', 'auto')
    p.locator('#q-modal [data-q=close].q-primary').click()
    feuille()
    assert prefs()['v'] == 4 and prefs()['mode'] == 'chain' and prefs()['theme'] == 'auto', prefs()

    # ---- Un choix déjà fait reste le sien : « S'arrêter », retrouvé à la réouverture de l'application, arrête la lecture à la fin du verset ----
    pose(p)
    p.locator('.ql-outils [data-q=ecoute]').click()
    feuille('Écoute')
    regler('mode', 'verse')
    p.locator('#q-modal .q-modal-head [data-q=close]').click()
    feuille()
    p.goto('about:blank')
    p.goto(entry + '#quran/1:2')
    attendre("!!document.querySelector('.ql .q-verse.q-current')")
    p.locator('.ql-outils [data-q=ecoute]').click()
    feuille('Écoute')
    assert js(FIN_DU_VERSET) == [['verse', 'true'], ['chain', 'false']] and prefs()['mode'] == 'verse', ('« S’arrêter » n’a pas été gardé', js(FIN_DU_VERSET))
    p.locator('#q-modal .q-modal-head [data-q=close]').click()
    feuille()
    n = len(demandes)
    p.locator('.q-verse.q-current [data-q=play]').click()
    attendre(ENTENDU + "==='1:2'&&document.querySelector('.q-player').classList.contains('ql-joue')")
    attendre("!document.querySelector('.q-player').classList.contains('ql-joue')&&!document.querySelector('.q-verse.q-playing')", 9000)
    assert texte('#status') == 'Lecture terminée.' and set(demandes[n:]) == {VOIX + '001002.mp3'}, (texte('#status'), demandes[n:])
    assert courant() == '1:2' and js('location.hash') == '#quran/1:2'
    assert not erreurs, erreurs
    p.close()

    # ---- Rouvrir à un verset : il est à l'écran, et il y reste quand l'écriture arabe arrive. Le repère gardé ne bouge pas de lui-même ----
    q = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    q.route('**/*', route)
    arriver = ecriture_tardive(q)
    q.goto(entry + '#quran/2:255', wait_until='commit')
    patienter(q, "!!document.querySelector('#q-v-262')")
    q.wait_for_timeout(300)
    place = lambda: q.evaluate("[document.querySelector('.q-reader-head').getBoundingClientRect().bottom,document.querySelector('#q-v-262').getBoundingClientRect().top].map(Math.round)")
    avant, page_avant = place(), q.evaluate('document.documentElement.scrollHeight')
    arriver()
    assert abs(q.evaluate('document.documentElement.scrollHeight') - page_avant) > height / 2, 'l’écriture change la hauteur de la page'
    q.wait_for_timeout(900)
    for tete, haut in (avant, place()):
        assert tete - 4 <= haut < height * .62, ('le verset demandé est à l’écran', avant, place())
    assert json.loads(q.evaluate(f"localStorage.getItem('{GARDE}')"))['last'] == '2:255', 'le repère a bougé tout seul'
    # Qui a déjà fait défiler la page n'est pas ramené en arrière.
    r = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    r.route('**/*', route)
    arriver = ecriture_tardive(r)
    r.goto(entry + '#quran/2:255', wait_until='commit')
    patienter(r, "!!document.querySelector('#q-v-262')")
    r.wait_for_timeout(300)
    r.mouse.move(width / 2, height / 2)
    r.mouse.wheel(0, 1500)
    r.wait_for_timeout(300)
    ou = r.evaluate('scrollY')
    arriver()
    assert abs(r.evaluate('scrollY') - ou) <= 2, 'la page a été reprise à la personne qui la faisait défiler'
    q.close()
    r.close()
    print(f'PASS page des versets {width}x{height}', flush=True)
