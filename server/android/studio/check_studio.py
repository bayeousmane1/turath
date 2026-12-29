"""Le Studio de répétition dans le navigateur : une vraie répétition, de la création à l'envoi.
Le texte, les pages et les sons sont de synthèse : aucun texte religieux n'entre dans cet essai."""
import base64
import io
import json
import math
import re
import wave
import zipfile

from controles import THEMES, attendre, lisible, poser_theme, retour
from livres.check_livres import pdf, png
from studio.check_tranches import check_tranches

NOM_PERMIS = re.compile(r'[a-z0-9][a-z0-9-]{0,59}\.(wav|zip)')  # la même règle que StudioRegles.bonNom


def son(tons=(4.5, 4.5, 4.5, 5), silence=1.5):
    """Des notes tenues séparées par de vrais silences, comme des passages chantés."""
    o = bytearray()
    for i, d in enumerate(tons):
        if i:
            o += bytes([128]) * int(silence * 8000)
        n = int(d * 8000)
        o += bytes(128 + int(70 * math.sin(2 * math.pi * (220 + 40 * i) * k / 8000) * min(1, k / 400, (n - k) / 400)) for k in range(n))
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1, 1, 8000, 0, 'NONE', ''))
        w.writeframes(bytes(o))
    return b.getvalue()


MICRO = """()=>{const f=async()=>{const c=new AudioContext(),o=c.createOscillator(),g=c.createGain(),d=c.createMediaStreamDestination();
  o.frequency.value=330;g.gain.value=.4;o.connect(g).connect(d);o.start();return d.stream};
  navigator.mediaDevices.getUserMedia=f;
  Object.defineProperty(navigator,'canShare',{value:undefined,configurable:true});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.legende=t}},configurable:true})}"""

VERS_PARTAGES = ['الْوَلَدُ يَفْتَحُ الْبَابَ * يَكْتُبُ الدَّرْسَ', 'الْفَلَّاحُ يَزْرَعُ الْقَمْحَ * يَجْمَعُ الْخَشَبَ', 'الْجَدُّ يَسْقِي الزَّرْعَ * يَغْسِلُ الثَّوْبَ']
# L'application Android, jouée par la page : elle garde ce qu'on lui demande et rend un vocal « partagé ».
PONT = """window.__ops=[];window.__recus=[{n:0,nom:'PTT-vocal.wav',type:'audio/wav',octets:1}];
window.TurathStudio={onmessage:null,postMessage(s){const o=JSON.parse(s),r={i:o.i,ok:true};__ops.push(o.op);
 if(o.op==='recus')r.fichiers=__recus;
 else if(o.op==='lire'){r.d=o.pos?'':__recus[o.n].d||'%s';r.fin=true}
 else if(o.op==='vider')__recus=[];
 else if(o.op==='debut')window.__envoi={nom:o.nom,texte:o.texte,octets:0};
 else if(o.op==='bloc')__envoi.octets+=atob(o.d).length;
 else if(o.op==='fin'){__envoi.fini=true;r.par=o.whatsapp?'whatsapp':'choix'}
 setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(r)}),5)}};"""


# Ce qui dépasse de l'écran, s'il y a lieu : les éléments les plus profonds dont le bord droit sort.
DEBORDE = """()=>{const l=innerWidth;if(document.documentElement.scrollWidth<=l+1)return null;
 const o=[...document.querySelectorAll('#st *,#st-dialogue *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>l+1&&!e.closest('.st-defile,.st-vue')});
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""


def ouvrir(browser, route, width, height):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block')
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)

    def geste(k, texte=None):
        b = p.locator(f'#st [data-st="{k}"], #st-dialogue [data-st="{k}"]') if texte is None else p.locator(f'#st [data-st^="{k}"]', has_text=texte)
        b.first.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.first.click()

    def tient():
        assert not erreurs, erreurs
        # Deux fois : telles quelles, puis avec des lettres plus larges, comme sur un appareil dont la police est moins étroite.
        for lettres in ('', '*{letter-spacing:.05em!important}'):
            if lettres:
                p.evaluate('r=>document.styleSheets[0].insertRule(r,document.styleSheets[0].cssRules.length)', lettres)
            trop = p.evaluate(DEBORDE)
            if lettres:
                p.evaluate('document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)')
            assert not trop, ('déborde', 'lettres larges' if lettres else '', p.evaluate('location.hash'), trop)
    return p, geste, tient


def check_studio(browser, route, entry, width, height, capture):
    p, geste, tient = ouvrir(browser, route, width, height)
    vue = lambda n: capture(p, f'st-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    reference = son()

    # L'accueil vide explique les trois pas ; l'onglet « Studio » a pris place parmi ceux des Livres.
    p.goto(entry + '#studio')
    p.wait_for_selector('.st-accueil')
    assert [' '.join(x.split()) for x in p.locator('#st .lr-onglets a').all_text_contents()] == ['Patrimoine', 'Œuvres', 'Qaṣâ’id', 'Studio', 'Dollu', 'Fichiers']
    assert ' '.join(p.locator('#st .lr-onglets a[aria-current="page"]').text_content().split()) == 'Studio'
    p.evaluate(MICRO)
    tient()
    vue('accueil')

    # Nouvelle répétition : deux fichiers, et c'est prêt.
    p.locator('.st-accueil a.st-or').click()
    p.fill('#st-titre', 'Le jardin au matin')
    p.fill('#st-kourel', 'Kourel du quartier')
    geste('creer')
    attendre(p, "document.querySelector('#status').textContent.includes('Ajoute au moins')")  # sans fichier, rien n'est créé
    assert p.evaluate('location.hash') == '#studio/nouveau'
    p.locator('[data-fichier="pages-neuf"]').set_input_files({'name': 'jardin.pdf', 'mimeType': 'application/pdf', 'buffer': pdf(3)})
    p.wait_for_selector('.st-etape.st-fait')
    assert 'jardin.pdf · 3 pages' in texte('.st-etape.st-fait') and p.input_value('#st-titre') == 'Le jardin au matin'
    p.locator('[data-fichier="audio-neuf"]').set_input_files({'name': 'kourel <b>ref</b>.wav', 'mimeType': 'audio/wav', 'buffer': reference})
    attendre(p, "document.querySelectorAll('.st-etape.st-fait').length===2")
    assert 'kourel <b>ref</b>.wav · 23 s' in texte('.st-etape.st-fait >> nth=1'), texte('.st-etape.st-fait >> nth=1')
    assert not p.locator('.st-etape b').count(), 'un nom de fichier ne devient jamais du code'
    tient()
    vue('nouveau')
    geste('creer')
    p.wait_for_selector('#st-console')
    ici = p.evaluate('location.hash')
    assert re.fullmatch(r'#studio/[a-z0-9]{6,24}', ici), ici

    # Les pages : toutes à la suite, on les fait défiler. Le badge suit ; seules les pages qu'on voit sont dessinées.
    defiler = lambda n, part=0: p.evaluate('([n,f])=>{const v=document.querySelector("#st-vue"),e=document.querySelector(`.st-page[data-n="${n}"]`);v.scrollTop=e.offsetTop+f*e.offsetHeight}', [n, part])
    badge = lambda mot: attendre(p, f"document.querySelector('#st-badge').textContent==='{mot}'")
    prete = lambda n, oui=True: attendre(p, f"document.querySelector('.st-page[data-n=\"{n}\"]').classList.contains('st-prete')==={'true' if oui else 'false'}")
    prete(1)
    assert p.locator('.st-page').count() == 3 and not p.locator('[data-st^="page:"]').count(), 'plus de flèches : on fait défiler'
    assert texte('.st-titres p') == 'Kourel du quartier · Le jardin au matin'
    badge('PDF · Page 1 / 3')
    assert not p.evaluate("document.querySelector('.st-page[data-n=\"3\"]').classList.contains('st-prete')"), 'une page lointaine n’est pas dessinée'
    defiler(2)
    badge('PDF · Page 2 / 3')
    defiler(3, .5)
    badge('PDF · Page 3 / 3')
    prete(3)
    defiler(1)
    badge('PDF · Page 1 / 3')
    prete(3, False)
    assert p.evaluate("document.querySelector('.st-page[data-n=\"3\"] canvas').width") == 0, 'une page quittée rend sa mémoire'
    geste('etendre')
    assert p.locator('#st-feuille.st-haute').count() == 1 and p.get_attribute('[data-st="etendre"]', 'aria-pressed') == 'true'
    geste('etendre')
    geste('nuit')
    assert p.locator('#st-feuille.st-nuit').count() == 1
    geste('nuit')
    large = p.evaluate("document.querySelector('#st-toile').offsetWidth")
    geste('zoom')
    attendre(p, f"document.querySelector('#st-toile').offsetWidth>{large}*1.4")
    geste('zoom'); geste('zoom')
    attendre(p, f"Math.abs(document.querySelector('#st-toile').offsetWidth-{large})<3")
    p.locator('#st-repere').focus()
    haut = p.evaluate("document.querySelector('#st-repere').style.top")
    p.keyboard.press('ArrowDown'); p.keyboard.press('ArrowDown')
    assert p.evaluate("document.querySelector('#st-repere').style.top") != haut
    # Toucher une ligne : le repère s'y pose.
    p.locator('#st-feuille').evaluate("e=>e.scrollIntoView({block:'center'})")
    boite = p.locator('.st-page[data-n="1"]').bounding_box()
    p.mouse.click(boite['x'] + boite['width'] / 2, boite['y'] + boite['height'] * .12)
    attendre(p, "Math.abs(parseFloat(document.querySelector('#st-repere').style.top)/document.querySelector('.st-page').offsetHeight-.12)<.02")
    # Deux doigts qui s'écartent : les pages grossissent, puis reviennent.
    PINCE = '''([d0,d1])=>{const v=document.querySelector('#st-vue'),r=v.getBoundingClientRect(),y=r.top+r.height/2,m=r.left+r.width/2;
      const t=d=>[-1,1].map((s,i)=>new Touch({identifier:i,target:v,clientX:m+s*d/2,clientY:y}));
      const e=(n,l)=>v.dispatchEvent(new TouchEvent(n,{touches:l,targetTouches:l,changedTouches:l,bubbles:true,cancelable:true}));
      e('touchstart',t(d0));e('touchmove',t((d0+d1)/2));e('touchmove',t(d1));e('touchend',[])}'''
    p.evaluate(PINCE, [80, 160])
    attendre(p, f"document.querySelector('#st-toile').offsetWidth>{large}*1.8")
    prete(1)
    p.evaluate(PINCE, [160, 40])
    attendre(p, f"Math.abs(document.querySelector('#st-toile').offsetWidth-{large})<3")

    # Les passages : proposés d'après les silences, nommés, liés à une page ; un passage libre se marque avec A et B.
    assert texte('#st-zone-nom') == 'Passage libre (00:00 – 00:20)'
    geste('proposer')
    attendre(p, "document.querySelectorAll('.st-zone[data-st^=\"zone:\"]').length===4")
    geste('zone:', 'Passage 1')
    assert texte('#st-zone-nom').startswith('Zone 1 · Passage 1 (00:00 – 00:05)'), texte('#st-zone-nom')
    assert p.get_attribute('[data-st="boucle"]', 'aria-pressed') == 'true'
    geste('zone:', 'Passage 1')
    p.fill('#st-z-nom', 'Refrain')
    p.fill('#st-z-page', '2')
    p.locator('#st-dialogue [data-st^="zone-ok:"]').click()
    attendre(p, "!document.querySelector('#st-dialogue')")
    badge('PDF · Page 2 / 3')
    assert texte('#st-zone-nom').startswith('Zone 1 · Refrain')
    geste('zone:', 'Passage 3')
    badge('PDF · Page 1 / 3')  # toucher un passage amène sa page
    assert texte('#st-zone-nom').startswith('Zone 3 · Passage 3 (00:12 – 00:17)'), texte('#st-zone-nom')
    geste('zone:', 'Passage 3')
    geste('zone-libre')
    p.locator('.st-p-b').focus()
    for _ in range(3):
        p.keyboard.press('Shift+ArrowLeft')
    p.locator('.st-p-a').focus()
    p.keyboard.press('Shift+ArrowRight')
    libre = texte('#st-zone-nom')
    assert re.fullmatch(r'Passage libre \(00:1[23] – 00:1[34]\)', libre), libre
    geste('marquer')
    geste('idee:Montée')
    p.locator('#st-dialogue [data-st^="zone-ok:"]').click()
    attendre(p, "document.querySelectorAll('.st-zone[data-st^=\"zone:\"]').length===5")
    assert 'Montée' in texte('#st-zone-nom')

    # Écouter : lecture, vitesse (la voix garde sa hauteur), boucle, « à toi », toucher l'onde.
    geste('zone:', 'Refrain')
    geste('jouer')
    p.wait_for_selector('.st-jouer.st-actif')
    attendre(p, "document.querySelector('#st-t').textContent!=='00:00'")
    geste('jouer')
    attendre(p, "!document.querySelector('.st-jouer.st-actif')")
    geste('vitesse')
    assert texte('[data-st="vitesse"]') == '1.15x'
    for _ in range(5):
        geste('vitesse')
    assert texte('[data-st="vitesse"]') == '1x'
    geste('repons')
    assert p.get_attribute('[data-st="repons"]', 'aria-pressed') == 'true' and p.get_attribute('[data-st="boucle"]', 'aria-pressed') == 'true'
    geste('boucle')
    assert p.get_attribute('[data-st="repons"]', 'aria-pressed') == 'false' and p.get_attribute('[data-st="boucle"]', 'aria-pressed') == 'false'
    geste('boucle')
    cadre = p.locator('#st-onde').bounding_box()
    p.mouse.click(cadre['x'] + cadre['width'] * .62, cadre['y'] + cadre['height'] * .5)
    assert texte('#st-t') in ('00:14', '00:13'), texte('#st-t')
    tient()

    # Viser de près : l'onde s'agrandit autour du trait de lecture, avec une règle du temps et un aperçu de l'ensemble.
    geste('zone:', 'Refrain')
    geste('zone-libre')
    onde = lambda part: (lambda c: p.mouse.click(c['x'] + c['width'] * part, c['y'] + c['height'] * .6))(p.locator('#st-onde').bounding_box())
    onde(.62)
    assert p.locator('#st-apercu').is_hidden() and p.locator('[data-st="onde-moins"]').is_disabled()
    geste('onde-plus')
    attendre(p, "document.querySelector('#st-zoom').textContent==='×2'")
    assert p.locator('#st-apercu').is_visible() and re.fullmatch(r'00:1[34],\d', texte('#st-t')), texte('#st-t')
    assert p.locator('.st-p-a').is_hidden() and p.locator('.st-p-b').is_hidden(), 'A et B (0 à 5 s) sont hors de la vue agrandie'
    assert abs(p.evaluate("parseFloat(document.querySelector('#st-curseur').style.left)") - 62) < 1.5, 'le trait de lecture ne bouge pas quand on agrandit'
    # A et B se posent là où en est la lecture. B avant A est refusé avec un mot clair.
    geste('ici:a')
    libre = texte('#st-zone-nom')
    assert re.fullmatch(r'Passage libre \(00:1[34],\d – 00:1[89],\d\)', libre), libre
    assert p.locator('.st-p-a').is_visible() and p.get_attribute('[data-st="boucle"]', 'aria-pressed') == 'false'
    geste('ici:b')
    attendre(p, "document.querySelector('#status').textContent.includes('B doit venir après A')")
    assert texte('#st-zone-nom') == libre
    onde(.80)
    geste('ici:b')
    libre = texte('#st-zone-nom')
    assert re.fullmatch(r'Passage libre \(00:1[34],\d – 00:1[67],\d\)', libre), libre
    assert p.get_attribute('[data-st="boucle"]', 'aria-pressed') == 'true', 'B posé : le passage se met à tourner'
    # Pendant la lecture aussi : A avance jusqu'au trait.
    geste('jouer')
    p.wait_for_selector('.st-jouer.st-actif')
    p.wait_for_timeout(700)
    geste('ici:a')
    geste('jouer')
    attendre(p, "!document.querySelector('.st-jouer.st-actif')")
    assert texte('#st-zone-nom') != libre and re.fullmatch(r'Passage libre \(00:1[45],\d – 00:1[67],\d\)', texte('#st-zone-nom')), texte('#st-zone-nom')
    # Glisser l'onde agrandie la déplace sans toucher à la lecture ; l'aperçu y ramène d'un geste.
    fenetre = lambda: p.evaluate("parseFloat(document.querySelector('#st-c-vue').style.left)")
    avant, instant, c = fenetre(), texte('#st-t'), p.locator('#st-onde').bounding_box()
    p.mouse.move(c['x'] + c['width'] * .3, c['y'] + c['height'] * .6)
    p.mouse.down()
    p.mouse.move(c['x'] + c['width'] * .7, c['y'] + c['height'] * .6, steps=5)
    p.mouse.up()
    attendre(p, f"parseFloat(document.querySelector('#st-c-vue').style.left)<{avant}-5")
    lu = lambda mot: int(mot[:2]) * 60 + float(mot[3:].replace(',', '.'))
    assert abs(lu(texte('#st-t')) - lu(instant)) < .25, (texte('#st-t'), instant)  # glisser ne déplace pas la lecture
    c = p.locator('.st-carte').bounding_box()
    p.mouse.click(c['x'] + c['width'] * .97, c['y'] + c['height'] / 2)
    attendre(p, "parseFloat(document.querySelector('#st-c-vue').style.left)>49")
    # Deux doigts sur l'onde : elle s'étire sous les doigts.
    p.evaluate('''()=>{const o=document.querySelector('#st-onde'),r=o.getBoundingClientRect(),y=r.top+r.height/2,m=r.left+r.width/2;
      const e=(n,i,dx)=>o.dispatchEvent(new PointerEvent(n,{pointerId:40+i,pointerType:'touch',clientX:m+dx,clientY:y,bubbles:true,cancelable:true}));
      e('pointerdown',0,-40);e('pointerdown',1,40);e('pointermove',0,-55);e('pointermove',1,60);e('pointerup',0,-55);e('pointerup',1,60)}''')
    attendre(p, "document.querySelector('#st-zoom').textContent==='×2,9'")
    # Cadrer : le passage A–B remplit l'onde ; une seconde fois, on revoit tout.
    geste('cadrer')
    attendre(p, "document.querySelector('#st-zoom').textContent==='×3'")
    assert p.locator('.st-p-a').is_visible() and p.locator('.st-p-b').is_visible() and p.locator('[data-st="onde-plus"]').is_disabled()
    p.locator('.st-p-b').focus()
    p.keyboard.press('ArrowLeft')
    tient()
    vue('viser')
    geste('cadrer')
    attendre(p, "document.querySelector('#st-zoom').textContent==='×1'&&document.querySelector('#st-apercu').hidden")
    # Hors boucle, la page suit la voix : le début du chant est lié à la page 2.
    geste('boucle')
    defiler(1)
    badge('PDF · Page 1 / 3')
    onde(.02)
    p.wait_for_timeout(120)
    geste('jouer')
    p.wait_for_selector('.st-jouer.st-actif')
    badge('PDF · Page 2 / 3')
    geste('jouer')
    attendre(p, "!document.querySelector('.st-jouer.st-actif')")
    geste('zone:', 'Refrain')
    tient()

    # Se tester : décompte, enregistrement, puis l'essai vient se placer face à la référence.
    geste('tester')
    p.wait_for_selector('.st-micro.st-actif')
    attendre(p, "/^00:0[2-9]/.test(document.querySelector('#st-test-mot').textContent)", 9000)
    geste('tester')
    attendre(p, f"location.hash==='{ici}/retours'&&!!document.querySelector('.st-moi')", 9000)
    assert texte('.st-moi .st-vocal-texte small').startswith('Mon essai n° 1 · 00:0'), texte('.st-moi .st-vocal-texte small')
    assert texte('.st-piste .st-vocal-texte small') == 'Référence · Refrain'
    p.locator('.st-moi [data-st^="aux:"]').click()
    p.wait_for_selector('.st-moi .st-rond.st-actif')
    p.locator('.st-moi [data-st^="aux:"]').click()
    geste('recouper')
    p.locator('#st-rd').fill('400')
    geste('recoupe-ok')
    attendre(p, "!document.querySelector('#st-dialogue')")
    tient()
    vue('comparateur')
    with p.expect_download() as envoi:
        geste('envoyer')
    fichier = envoi.value
    assert fichier.suggested_filename == 'essai-le-jardin-au-matin-1.wav' and NOM_PERMIS.fullmatch(fichier.suggested_filename)
    with wave.open(str(fichier.path())) as w:
        assert w.getnchannels() == 1 and .4 < w.getnframes() / w.getframerate() < 6
    attendre(p, '!!window.legende')
    assert re.fullmatch(r'Répétition · Le jardin au matin \(Kourel du quartier\)\nPassage : Refrain \(00:00 – 00:05\) · page 2\nEssai n° 1 · \d+ s\nEnvoyé depuis TURÂTH', p.evaluate('window.legende')), p.evaluate('window.legende')

    # Un vocal du Djeuwrign : épinglé au passage et à la page, avec un mot et un état qui avance.
    p.locator('#st [data-fichier="vocal"]').set_input_files({'name': 'PTT-<i>vocal</i>.wav', 'mimeType': 'audio/wav', 'buffer': son((1.5,), 0)})
    p.wait_for_selector('#st-dialogue #st-v-de')
    assert not p.locator('#st-dialogue i').count()
    assert p.locator('#st-v-zone option:checked').text_content().startswith('Refrain')
    p.fill('#st-v-note', 'Reprendre plus lentement <script>')
    geste('epingle-ok')
    p.wait_for_selector('.st-correction')
    assert re.search(r'/retours$', p.evaluate('location.hash')), p.evaluate('location.hash')
    assert texte('.st-correction h3') == 'Djeuwrign · Refrain' and 'lié à la page 2' in texte('.st-correction .st-qui small')
    assert texte('.st-correction .st-mot') == 'Reprendre plus lentement <script>'
    assert texte('.st-onglets a >> nth=2') == 'Djeuwrign (1)' and p.locator('.st-onglets .st-point').count() == 1
    for etat in ('En cours', 'Maîtrisé', 'À retravailler'):
        p.locator('.st-correction button.st-etat').click()
        attendre(p, f"document.querySelector('.st-correction button.st-etat').textContent.trim()==='{etat}'")
        assert p.locator('.st-onglets .st-point').count() == (0 if etat == 'Maîtrisé' else 1)
    tient()
    vue('retours')
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#st', (theme, 'retours', width))
    poser_theme(p, 'ivory')

    # « Voir la page » ramène au passage, à sa page, avec le retour sous la console.
    p.locator('.st-correction [data-st^="voir:"]').click()
    p.wait_for_selector('#st-retour .st-vocal')
    badge('PDF · Page 2 / 3')
    assert texte('#st-retour .st-vocal b') == 'Vocal Djeuwrign · Refrain'
    prete(2)
    p.wait_for_timeout(250)
    tient()
    vue('repeter')
    p.locator('#st-console').evaluate("e=>e.scrollIntoView({block:'end'})")
    vue('console')
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#st', (theme, 'repeter', width))
        if theme != 'ivory':
            vue('console-' + theme)
    poser_theme(p, 'ivory')

    # Des photos s'ajoutent après le PDF.
    geste('ajouter')
    p.locator('#st-dialogue [data-fichier="pages"]').set_input_files([{'name': f'photo{i}.png', 'mimeType': 'image/png', 'buffer': png(60, 90, (250, 244, 230))} for i in (1, 2)])
    attendre(p, "document.querySelector('#st-badge').textContent.includes('/ 5')")
    defiler(4, .1)
    badge('Photo · Page 4 / 5')
    prete(4)

    # Couper sans rien effacer : silences proposés, annuler, rétablir, coupe à la main, rognage, export.
    p.locator('.st-onglets a >> nth=1').click()
    p.wait_for_selector('.st-montage')
    assert texte('#st-bilan') == '23 s gardées sur 23 s' and p.locator('[data-st="couper"]').is_disabled()
    geste('silences')
    attendre(p, "document.querySelectorAll('#st-coupes li').length===3")
    assert '3 coupes' in texte('#st-bilan')
    geste('annuler')
    attendre(p, "!document.querySelector('#st-coupes li')")
    assert p.locator('[data-st="annuler"]').is_disabled()
    geste('retablir')
    attendre(p, "document.querySelectorAll('#st-coupes li').length===3")
    cadre = p.locator('#st-onde').bounding_box()
    p.mouse.click(cadre['x'] + cadre['width'] * .36, cadre['y'] + cadre['height'] * .5)
    attendre(p, "!document.querySelector('[data-st=\"couper\"]').disabled")
    geste('couper')
    attendre(p, "document.querySelectorAll('#st-coupes li').length===4")
    geste('recoller:1')
    attendre(p, "document.querySelectorAll('#st-coupes li').length===3")
    p.locator('.st-p-d').focus()
    p.keyboard.press('Shift+ArrowRight')
    attendre(p, "document.querySelector('#st-coupes li').textContent.includes('Avant 00:01')")
    assert p.locator('#st-onde .st-coupe').count() == 3, 'chaque coupe se voit sur l’onde'
    # L'onde du montage s'agrandit aussi : on cadre la coupe choisie pour la régler de près.
    onde = p.locator('#st-onde').bounding_box()
    p.mouse.click(onde['x'] + onde['width'] * .5, onde['y'] + onde['height'] * .5)
    attendre(p, "!document.querySelector('.st-p-s1').hidden")
    geste('cadrer')
    attendre(p, "document.querySelector('#st-zoom').textContent==='×3'")
    assert p.locator('.st-p-s1').is_visible() and p.locator('.st-p-s2').is_visible()
    geste('cadrer')
    attendre(p, "document.querySelector('#st-apercu').hidden")
    geste('annuler')
    geste('retablir')
    attendre(p, "document.querySelector('#st-coupes li').textContent.includes('Avant 00:01')&&document.querySelector('.st-p-s1').hidden")
    garde = texte('#st-bilan')
    assert re.match(r'1[78] s gardées sur 23 s · 3 coupes', garde), garde
    geste('resultat')
    attendre(p, "document.querySelector('[data-st=\"resultat\"]').textContent.includes('Pause')")
    geste('resultat')
    tient()
    vue('couper')
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#st', (theme, 'couper', width))
    poser_theme(p, 'ivory')
    with p.expect_download() as envoi:
        geste('exporter')
    assert envoi.value.suggested_filename == 'le-jardin-au-matin-nettoye.wav'
    with wave.open(str(envoi.value.path())) as w:
        assert 16.5 < w.getnframes() / w.getframerate() < 19, w.getnframes() / w.getframerate()

    # La sauvegarde en un fichier garde le travail, pas les sons ni les pages.
    p.evaluate("location.hash='parametres'")
    p.evaluate("window.TurathSave={postMessage:s=>{window.copie=s}}")
    p.get_by_role('button', name='Sauvegarder').click()
    attendre(p, '!!window.copie')
    copie = p.evaluate('window.copie')
    gardes = json.loads(copie)['contenu']['studio']['projets']
    assert [x['titre'] for x in gardes] == ['Le jardin au matin'] and len(gardes[0]['zones']) == 5 and len(gardes[0]['coupes']) == 3
    assert len(json.dumps(gardes)) < 9000, len(json.dumps(gardes))

    # L'accueil : dupliquer (sans essais ni retours), envoyer la répétition entière, supprimer en deux appuis.
    p.evaluate("location.hash='studio'")
    p.wait_for_selector('.st-projet')
    assert '5 pages' in texte('.st-projet') and '1 retour à travailler' in texte('.st-projet')
    # La touche Retour d'Android, ou Échap sur un clavier, referme la feuille pour de bon et laisse l'écran.
    for quitter in (lambda: retour(p, '#st-dialogue'), lambda: p.keyboard.press('Escape')):
        p.locator('.st-projet [data-st^="menu:"]').click()
        p.wait_for_selector('#st-dialogue[open]')
        quitter()
        attendre(p, "!document.querySelector('#st-dialogue')")
    p.locator('.st-projet [data-st^="menu:"]').click()
    p.locator('#st-dialogue [data-st^="dupliquer:"]').click()
    attendre(p, "document.querySelectorAll('.st-projet').length===2")
    assert p.locator('.st-projet', has_text='Le jardin au matin (copie)').locator('.st-etat').count() == 0
    origine = p.locator('.st-projet').filter(has_not_text='(copie)')
    origine.locator('[data-st^="menu:"]').click()
    with p.expect_download() as envoi:
        p.locator('#st-dialogue [data-st^="paquet:"]').click()
    assert envoi.value.suggested_filename == 'repetition-le-jardin-au-matin.zip' and NOM_PERMIS.fullmatch(envoi.value.suggested_filename)
    paquet = envoi.value.path().read_bytes()
    with zipfile.ZipFile(io.BytesIO(paquet)) as z:
        noms = z.namelist()
        dedans = json.loads(z.read('projet.json'))
        assert z.testzip() is None and len(noms) == 1 + 3 + 1 + 1, noms  # le PDF, deux photos, la référence, le vocal
        assert dedans['essais'] == [] and len(dedans['retours']) == 1
    tient()
    vue('liste')
    origine.locator('[data-st^="menu:"]').click()
    p.locator('#st-dialogue [data-st^="supprimer:"]').click()
    assert p.locator('#st-dialogue').count() == 1 and p.locator('.st-projet').count() == 2
    p.locator('#st-dialogue [data-st^="supprimer:"]').click()
    attendre(p, "document.querySelectorAll('.st-projet').length===1")

    # La restauration rend le travail ; l'audio et les pages se rajoutent, les passages sont toujours là.
    p.evaluate("location.hash='parametres'")
    p.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()})
    p.wait_for_selector('.rg-venu')
    assert '1 répétition sans les sons ni les pages' in p.locator('.rg-venu').inner_text(), p.locator('.rg-venu').inner_text()
    p.locator('.rg-venu').get_by_role('button', name='Restaurer').click()
    p.wait_for_selector('.rg-ok')
    p.evaluate("location.hash='studio'")
    attendre(p, "document.querySelectorAll('.st-projet').length===2")
    p.locator('.st-projet a').filter(has_not_text='(copie)').click()
    p.wait_for_selector('.st-console.st-manque')
    assert 'n’est pas sur cet appareil' in texte('.st-console.st-manque') and 'ne sont pas sur cet appareil' in texte('.st-feuille.st-manque')
    assert texte('.st-onglets a >> nth=2') == 'Djeuwrign (0)', 'un retour sans son n’est pas gardé'
    p.locator('.st-console [data-fichier="audio"]').set_input_files({'name': 'kourel.wav', 'mimeType': 'audio/wav', 'buffer': reference})
    p.wait_for_selector('#st-zones .st-zone')
    assert p.locator('.st-zone[data-st^="zone:"]').count() == 5
    tient()

    # Un paquet reçu devient une nouvelle répétition, avec ses pages, sa référence, ses passages et ses retours.
    p.evaluate("location.hash='studio'")
    p.wait_for_selector('.st-projet')
    p.locator('#st [data-fichier="paquet"]').set_input_files({'name': 'repetition.zip', 'mimeType': 'application/zip', 'buffer': paquet})
    p.wait_for_selector('#st-console')
    attendre(p, "document.querySelector('#st-badge')?.textContent.includes('/ 5')")
    assert p.locator('.st-zone[data-st^="zone:"]').count() == 5 and texte('.st-onglets a >> nth=2') == 'Djeuwrign (1)'
    p.evaluate("location.hash='studio'")
    attendre(p, "document.querySelectorAll('.st-projet').length===3")
    p.locator('#st [data-fichier="paquet"]').set_input_files({'name': 'faux.zip', 'mimeType': 'application/zip', 'buffer': paquet[:len(paquet) // 2]})
    p.wait_for_timeout(500)
    assert p.locator('.st-projet').count() == 3, 'un paquet abîmé est refusé'

    # La recherche de l'application trouve une répétition.
    p.evaluate("location.hash='trouver'")
    p.locator('main input[type=search], main input').first.fill('jardin')
    p.wait_for_selector('a[href^="#studio/"]')
    tient()
    p.close()
    check_studio_pont(browser, route, entry, width, height, capture)
    check_studio_garde(browser, route, entry, width, height, capture)
    if width == 393:
        check_tranches(browser)


def check_studio_pont(browser, route, entry, width, height, capture):
    """Avec l'application Android : un vocal partagé vers TURÂTH, l'accord du micro, l'envoi vers WhatsApp."""
    p, geste, tient = ouvrir(browser, route, width, height)
    p.add_init_script(PONT % base64.b64encode(son((1.5,), 0)).decode())
    p.goto(entry)
    # À l'ouverture, le vocal reçu mène tout droit au Studio ; seul, il peut devenir l'audio d'une nouvelle répétition.
    attendre(p, "location.hash==='#studio/recu'&&!!document.querySelector('.st-recus li')", 9000)
    assert ' '.join(p.locator('.st-recus li').text_content().split()) == 'PTT-vocal.wav'
    capture(p, f'st-recu-{width}')
    geste('vers-neuf')
    p.wait_for_selector('.st-etape.st-fait')
    assert 'PTT-vocal.wav · 2 s' in p.locator('.st-etape.st-fait').text_content() or 'PTT-vocal.wav · 1 s' in p.locator('.st-etape.st-fait').text_content()
    assert 'vider' in p.evaluate('__ops')
    p.fill('#st-titre', 'Essai du pont')
    geste('creer')
    p.wait_for_selector('#st-console')
    ici = p.evaluate('location.hash')
    assert p.locator('.st-feuille.st-manque').count() == 1, 'sans pages, le Studio propose de les ajouter'
    # Un deuxième vocal arrive pendant que l'application est ouverte : il s'épingle sur la répétition choisie.
    p.evaluate("__recus=[{n:0,nom:'PTT-vocal.wav',type:'audio/wav',octets:1}];TurathStudio.onmessage({data:JSON.stringify({event:'recu'})})")
    attendre(p, "location.hash==='#studio/recu'&&!!document.querySelector('[data-st^=\"vers:\"]')")
    p.locator('[data-st^="vers:"]').click()
    p.wait_for_selector('#st-dialogue #st-v-de')
    geste('epingle-ok')
    p.wait_for_selector('.st-correction')
    assert p.evaluate('location.hash') == ici + '/retours' and p.evaluate('__ops.filter(x=>x==="vider").length') == 2
    assert 'TURÂTH · Studio' in p.locator('.st-astuce').text_content()
    # Le texte et le son d'une œuvre, partagés vers « Ajouter une œuvre » : la page les range ensemble, et dit ce qu'elle n'a pas pris.
    fiche = 'Titre : Le pré\nCheikh : Jeu d’essai\nSource du texte : Écrit pour l’essai.\nVoix : Voix d’essai, Rajass\nSon : le-pre.wav\n\n' + '\n\n'.join(f'{i}\n{v}' for i, v in enumerate(VERS_PARTAGES, 1))
    p.evaluate("d=>{__recus=[{n:0,nom:'le-pre.txt',type:'text/plain',sorte:'texte',oeuvre:true,d},{n:1,nom:'le-pre.wav',type:'audio/wav',sorte:'son',oeuvre:true},{nom:'photo.jpg',refus:'sorte',oeuvre:true}];"
               "location.hash='home'}", base64.b64encode(fiche.encode()).decode())
    attendre(p, "!document.querySelector('#st')")
    p.evaluate("TurathStudio.onmessage({data:JSON.stringify({event:'recu'})})")
    attendre(p, "location.hash==='#oeuvres/ajouter'&&(document.querySelector('#oe-page')?.textContent||'').includes('photo.jpg')", 9000)
    page = p.locator('#oe-page').inner_text()
    assert 'Le pré' in page and 'ni un texte, ni un enregistrement' in page and '1 voix' in page, page
    assert p.evaluate('__recus.length') == 0 and p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    capture(p, f'st-partage-{width}')
    p.evaluate("h=>{location.hash=h}", ici[1:])
    p.wait_for_selector('#st-console')
    # Le micro passe par l'accord d'Android ; un essai interrompu pendant le décompte ne garde rien.
    p.evaluate(MICRO)
    p.locator('.st-onglets a >> nth=0').click()
    p.wait_for_selector('#st-console')
    # Le décompte ralentit, le temps de le regarder : une machine chargée n'arrive pas après lui.
    p.evaluate("()=>{const v=window.setTimeout;window.setTimeout=(f,ms,...a)=>v(f,ms===650?9000:ms,...a);window.__montre=()=>{window.setTimeout=v}}")
    geste('tester')
    attendre(p, "__ops.includes('micro')&&!!document.querySelector('.st-micro.st-actif')")
    attendre(p, "!document.querySelector('#st-voile').hidden")
    # Le voile du décompte laisse le bouton d'arrêt au doigt.
    assert p.evaluate("()=>{const b=document.querySelector('.st-micro'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"), 'le voile couvre le bouton d’arrêt'
    capture(p, f'st-decompte-{width}')
    geste('tester')
    attendre(p, "!document.querySelector('.st-micro.st-actif')&&document.querySelector('#st-voile').hidden")
    assert p.evaluate('location.hash') == ici and not p.locator('#st-dialogue').count()
    p.evaluate('__montre()')
    # On quitte le Studio pendant qu'Android demande encore le micro : rien ne casse, et la répétition se rouvre.
    p.evaluate("()=>{window.__vrai=TurathStudio.postMessage;TurathStudio.postMessage=function(s){if(JSON.parse(s).op==='micro'){window.__garde=s;return}__vrai.call(this,s)}}")
    geste('tester')
    attendre(p, "!!window.__garde&&!!document.querySelector('.st-micro.st-actif')")
    p.evaluate("location.hash='home'")
    attendre(p, "!document.querySelector('#st')&&!!document.querySelector('.t-home')")
    p.evaluate("()=>{TurathStudio.postMessage=__vrai;TurathStudio.postMessage(__garde)}")
    p.evaluate("h=>{location.hash=h}", ici[1:])
    p.wait_for_selector('#st-console')
    assert not p.locator('.st-micro.st-actif').count()
    geste('tester')
    attendre(p, "/^00:0[2-9]/.test(document.querySelector('#st-test-mot').textContent)", 9000)
    # Un appui qui dure, à la souris : l'icône ne se redessine pas dessous, l'arrêt est compris.
    r = p.evaluate("()=>{const b=document.querySelector('.st-micro');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
    p.mouse.move(*r); p.mouse.down(); p.wait_for_timeout(400); p.mouse.up()
    attendre(p, f"location.hash==='{ici}/retours'&&!!document.querySelector('.st-moi')", 9000)
    # L'essai part vers WhatsApp par l'application ; la répétition entière part par le choix d'Android.
    geste('envoyer')
    attendre(p, '!!window.__envoi?.fini')
    envoi = p.evaluate('__envoi')
    assert NOM_PERMIS.fullmatch(envoi['nom']) and envoi['nom'] == 'essai-essai-du-pont-1.wav' and envoi['octets'] > 5000, envoi
    assert envoi['texte'].startswith('Répétition · Essai du pont\nPassage : passage libre') or envoi['texte'].startswith('Répétition · Essai du pont\n'), envoi['texte']
    p.evaluate("location.hash='studio'")
    p.wait_for_selector('.st-projet')
    p.locator('.st-projet [data-st^="menu:"]').click()
    p.evaluate('__envoi=null')
    p.locator('#st-dialogue [data-st^="paquet:"]').click()
    attendre(p, '!!window.__envoi?.fini')
    envoi = p.evaluate('__envoi')
    assert envoi['nom'] == 'repetition-essai-du-pont.zip' and NOM_PERMIS.fullmatch(envoi['nom']) and envoi['octets'] > 20000, envoi
    tient()
    p.close()


# Le micro joué par la page, dont on peut voir s'il est resté ouvert ; et la plus longue durée décodée d'un seul coup.
TEMOINS = """()=>{const f=navigator.mediaDevices.getUserMedia;window.__flux=[];
  navigator.mediaDevices.getUserMedia=async(...a)=>{const d=await f(...a);__flux.push(d);return d};
  const P=BaseAudioContext.prototype,v=P.decodeAudioData;window.__long=0;P.decodeAudioData=function(...a){return v.apply(this,a).then(r=>{__long=Math.max(__long,r.duration);return r})}}"""


def check_studio_garde(browser, route, entry, width, height, capture):
    """Rien ne se perd et rien ne se double : l'essai en cours quand on part, le micro, le double appui, la soixante et unième page, l'heure de chant."""
    p, geste, tient = ouvrir(browser, route, width, height)
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    dit = lambda mots: attendre(p, f"document.querySelector('#status').textContent.includes({json.dumps(mots)})", 9000)
    photo = lambda i: {'name': f'photo{i}.png', 'mimeType': 'image/png', 'buffer': png(20, 30, (250, 244, 230))}
    chante = "/^00:0[1-9]/.test(document.querySelector('#st-test-mot')?.textContent)"
    p.goto(entry + '#studio/nouveau')
    p.wait_for_selector('#st-titre')
    p.evaluate(MICRO)
    p.evaluate(TEMOINS)

    # Dix minutes de chant : la page n'en décode jamais plus d'une minute et demie à la fois, et l'onde est bien là.
    p.fill('#st-titre', 'La longue qasida')
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1, 1, 8000, 0, 'NONE', ''))
        w.writeframes(bytes(128 + int(80 * math.sin(k / 5) * math.sin(k / 9000)) for k in range(80000)) * 60)
    p.locator('[data-fichier="audio-neuf"]').set_input_files({'name': 'veillee.wav', 'mimeType': 'audio/wav', 'buffer': b.getvalue()})
    p.wait_for_selector('.st-etape.st-fait', timeout=30000)
    assert 'veillee.wav · 10 min' in texte('.st-etape.st-fait') and 50 < p.evaluate('__long') < 90, (texte('.st-etape.st-fait'), p.evaluate('__long'))
    p.locator('[data-fichier="pages-neuf"]').set_input_files([photo(1), photo(2)])
    attendre(p, "document.querySelectorAll('.st-etape.st-fait').length===2")

    # Deux appuis coup sur coup sur « Créer » : une seule répétition.
    p.evaluate("()=>{const b=document.querySelector('[data-st=\"creer\"]');b.click();b.click()}")
    p.wait_for_selector('#st-console')
    dit('Répétition prête.')
    ici = p.evaluate('location.hash')
    p.evaluate("location.hash='studio'")
    p.wait_for_selector('.st-projet')
    p.wait_for_timeout(300)
    assert p.locator('.st-projet').count() == 1, 'deux appuis ont créé deux répétitions'

    # Soixante photos au plus : au-delà, l'ajout est refusé d'avance, avec quoi faire. Rien ne disparaît à la réouverture.
    p.evaluate("h=>{location.hash=h}", ici[1:])
    p.wait_for_selector('#st-console')
    geste('ajouter')
    p.locator('#st-dialogue [data-fichier="pages"]').set_input_files([photo(i) for i in range(59)])
    dit('Une répétition tient 60 photos ou PDF au plus.')
    assert '/ 2' in texte('#st-badge'), texte('#st-badge')
    p.keyboard.press('Escape')
    attendre(p, "!document.querySelector('#st-dialogue')")

    # On chante, puis on part, ou l'on change d'onglet, sans avoir arrêté : l'essai est gardé, le micro se ferme, et on le dit.
    for n, (partir, mots) in enumerate((("location.hash='home'", 'Essai n° 1 gardé dans « La longue qasida ».'), ("document.querySelectorAll('.st-onglets a')[1].click()", 'Essai n° 2 gardé')), 1):
        p.evaluate("h=>{location.hash=h}", ici[1:])
        p.wait_for_selector('#st-console')
        geste('tester')
        attendre(p, chante, 9000)
        p.evaluate(partir)
        dit(mots)
        assert p.evaluate("__flux.every(f=>f.getTracks().every(t=>t.readyState==='ended'))"), 'le micro est resté ouvert'
        p.evaluate("h=>{location.hash=h}", ici[1:] + '/retours')
        attendre(p, "document.querySelector('.st-moi .st-vocal-texte small')?.textContent.includes('Mon essai n° %d')" % n)

    # Supprimer la répétition pendant qu'on chante referme aussi le micro.
    p.evaluate("h=>{location.hash=h}", ici[1:])
    p.wait_for_selector('#st-console')
    geste('tester')
    attendre(p, chante, 9000)
    p.locator('#st [data-st^="menu:"], #st [data-st="reglages"]').first.click()
    p.locator('#st-dialogue [data-st^="supprimer:"]').click()
    p.locator('#st-dialogue [data-st^="supprimer:"]').click()
    attendre(p, "location.hash==='#studio'&&!document.querySelector('.st-projet')")
    attendre(p, "__flux.every(f=>f.getTracks().every(t=>t.readyState==='ended'))")
    tient()
    p.close()
