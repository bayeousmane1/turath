"""Les cartes à partager dans le navigateur : la feuille d'aperçu, les formats, les couleurs, l'envoi et l'enregistrement.
Android est joué par la page. Le verset est celui du lecteur de l'application ; le livre et l'œuvre sont de synthèse, sans texte religieux."""
import base64
import struct

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme, retour

# Android, joué par la page : il reçoit les images une à une, puis la demande d'envoi ou d'enregistrement.
PONT = """window.__cartes={images:{},ops:[]};
window.TurathCartes={onmessage:null,postMessage(s){const o=JSON.parse(s),r={i:o.i,ok:!window.__refus};if(window.__refus)r.e=window.__refus;
 __cartes.ops.push(o.op);
 if(o.op==='image'){if(o.n===1)__cartes.images={};__cartes.images[o.n]=o.b}
 else if(o.op==='envoyer')__cartes.envoi={nombre:o.nombre,texte:o.texte};
 else if(o.op==='garder')__cartes.garde={nombre:o.nombre};
 setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(r)}),5)}};
navigator.share=async d=>{window.__texte=d.text;window.__fichiers=(d.files||[]).map(f=>[f.name,f.type,f.size])};"""
CHIFFRES = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')
TAILLES = {'statut': (1080, 1920), 'portrait': (1080, 1350), 'carre': (1080, 1080)}
VERS = 'Le jardin se réveille * sous un voile de brume\nLes roses se déplient * le long du mur doré\nLe merle au bord du toit * secoue ses plumes\nLa pluie a dessiné * des îles sur le pré'
LIVRE = ('Le sentier longe la rivière et monte vers les collines.\n\nUn pêcheur salue de loin, la main levée.\n\n'
         'La brume se lève et découvre les toits du village.\n\nOn entend au loin la cloche du troupeau.\n\n' + 'la' * 220 + '\n')
# Ce qui dépasse de l'écran dans la feuille, s'il y a lieu.
DEBORDE = """()=>{const l=innerWidth,f=document.querySelector('.ca-feuille');
 const o=[...f.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)&&!e.closest('.ca-scene')});
 return o.length||document.documentElement.scrollWidth>l+1||f.scrollWidth>f.clientWidth+1?o.slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)):null}"""


def image(b64):
    """Largeur, hauteur et poids d'une image JPEG entière."""
    b = base64.b64decode(b64)
    assert b[:3] == b'\xff\xd8\xff' and b[-2:] == b'\xff\xd9', 'image entière'
    i = 2
    while i < len(b):
        assert b[i] == 0xFF, i
        if b[i + 1] in (0xC0, 0xC1, 0xC2):
            h, l = struct.unpack('>HH', b[i + 5:i + 9])
            return l, h, len(b)
        i += 2 + struct.unpack('>H', b[i + 2:i + 4])[0]
    raise AssertionError('image sans dimensions')


def check_cartes(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True)
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.add_init_script(PONT)
    js = p.evaluate
    vue = lambda n: capture(p, f'ca-{n}-{width}')

    def attendre(condition, delai=8000):
        patienter(p, condition, delai)

    def pret(attendu=None):
        """Attend que l'aperçu soit entièrement dessiné, puis rend format, couleurs et nombre de cartes."""
        attendre("document.querySelector('.ca-feuille[open] #ca-scene[data-pret]')" + (f"?.dataset.pret==='{attendu}'" if attendu else ''))
        f, s, n = js("document.querySelector('#ca-scene').dataset.pret").split('/')
        assert js("document.querySelectorAll('#ca-scene canvas').length") == int(n)
        return f, s, int(n)

    def choisir(nom, valeur):
        js("([n,v])=>{const c=document.querySelector(`.ca-feuille input[name=${n}][value=${v}]`);c.click()}", [nom, valeur])

    def dites():
        return js("[...document.querySelectorAll('#ca-scene canvas')].map(c=>c.getAttribute('aria-label'))")

    def toucher(geste, puis, delai=8000):
        js("document.querySelector('#ca-scene').removeAttribute('data-essai')")
        p.locator(f'.ca-feuille [data-ca={geste}]').click()
        attendre(puis, delai)
        attendre("!document.querySelector('.ca-feuille').classList.contains('ca-occupe')")

    def envoyees(format_, nombre):
        """Les images confiées à Android : entières, à la bonne taille, d'un poids raisonnable."""
        recues = js('__cartes.images')
        assert sorted(map(int, recues)) == list(range(1, nombre + 1)), sorted(recues)
        for n in range(1, nombre + 1):
            l, h, poids = image(recues[str(n)])
            assert (l, h) == TAILLES[format_] and 20_000 < poids < 1_500_000, (n, l, h, poids)

    def encre(n=0):
        """La carte n'est pas vide : son aperçu porte des teintes claires et sombres."""
        return js("""n=>{const c=document.querySelectorAll('#ca-scene canvas')[n],d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let bas=255,haut=0;
          for(let i=0;i<d.length;i+=16){const v=(d[i]+d[i+1]+d[i+2])/3;if(v<bas)bas=v;if(v>haut)haut=v}return [c.width,c.height,haut-bas]}""", n)

    def tenue(ou):
        """La feuille tient dans l'écran, se lit dans les trois thèmes, même avec des lettres élargies."""
        attendre("!document.querySelector('.ca-feuille').getAnimations().length")  # la feuille a fini de monter
        for theme in THEMES:
            poser_theme(p, theme)
            lisible(p, '.ca-feuille', (ou, theme, width))
        for lettres in ('', '*{letter-spacing:.05em!important}'):
            if lettres:
                js('r=>document.styleSheets[0].insertRule(r,document.styleSheets[0].cssRules.length)', lettres)
            trop = js(DEBORDE)
            if lettres:
                js('document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)')
            assert not trop, ('déborde', ou, 'lettres larges' if lettres else '', trop)
        boite = js("(()=>{const r=document.querySelector('.ca-feuille').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})()")
        assert boite[0] >= -1 and boite[1] >= -1 and boite[2] <= boite[4] + 1 and boite[3] <= boite[5] + 1, (ou, boite)
        poser_theme(p, 'ivory')

    # ---- Un verset court : une seule carte, le texte tel qu'il est ----
    p.goto(entry + '#quran/112:2')
    attendre("document.querySelector('.q-verse.q-current [data-q=partager]')")
    poser_theme(p, 'ivory')
    avant = js('JSON.stringify(history.state)')
    p.locator('.q-verse.q-current [data-q=partager]').click()
    assert pret() == ('statut', 'emeraude', 1), pret()  # sans choix gardé : le format des statuts, aux couleurs de TURÂTH
    arabe = js("document.querySelector('.q-verse.q-current .q-ar').firstChild.textContent.trim()")
    sens = js("document.querySelector('.q-verse.q-current .q-fr').textContent.trim()")
    assert arabe and sens and len(dites()) == 1
    dit = dites()[0].split('\n')
    assert dit[:3] == ['Le Coran', arabe + ' ۝' + '2'.translate(CHIFFRES), sens], dit
    assert len(dit) == 5 and dit[3].endswith(' · 112:2') and dit[4] == 'Traduction du sens : Muhammad Hamidullah', dit
    assert encre()[:2] == [540, 960] and encre()[2] > 120, encre()
    assert js("document.querySelector('.ca-bascule span').textContent") == 'Avec la traduction'
    assert js("document.activeElement.closest('.ca-feuille')!==null"), 'le clavier reste dans la feuille'
    tenue('verset')
    vue('verset')

    # Le format et les couleurs se choisissent, et le choix est gardé pour la fois suivante.
    choisir('ca-f', 'carre')
    assert pret('carre/emeraude/1') and encre()[:2] == [540, 540]
    # Le fond de la carte, lu dans un coin sans texte : clair en ivoire, sombre en émeraude et en nuit.
    fond = lambda: js("(()=>{const c=document.querySelector('#ca-scene canvas'),d=c.getContext('2d').getImageData(c.width*.12,c.height*.5,1,1).data;return [d[0],d[1],d[2]]})()")
    vert = fond()
    assert vert[1] > vert[0] + 20 and vert[1] > vert[2] and sum(vert) < 330, vert
    choisir('ca-s', 'ivoire')
    pret('carre/ivoire/1')
    assert sum(fond()) > 640, fond()
    choisir('ca-s', 'nuit')
    pret('carre/nuit/1')
    assert sum(fond()) < 130, fond()
    vue('carre')
    choisir('ca-f', 'portrait')
    assert pret('portrait/nuit/1') and encre()[:2] == [540, 675]

    # Sans la traduction : ni son texte ni la mention de son auteur.
    js("document.querySelector('#ca-fr').click()")
    attendre("!document.querySelector('#ca-scene canvas').getAttribute('aria-label').includes('Hamidullah')")
    pret('portrait/nuit/1')
    assert sens not in dites()[0] and arabe in dites()[0]

    # Envoyer : Android reçoit l'image entière, puis la demande d'envoi avec une légende courte.
    toucher('envoyer', 'window.__cartes.envoi')
    assert js('__cartes.ops') == ['image', 'envoyer'], js('__cartes.ops')
    envoyees('portrait', 1)
    envoi = js('__cartes.envoi')
    assert envoi['nombre'] == 1 and envoi['texte'].startswith('Le Coran · ') and envoi['texte'].endswith(' · 112:2'), envoi
    assert js("document.querySelector('#ca-etat').textContent") == ''

    # Enregistrer : dans la galerie ; sur un ancien Android, la feuille dit quoi faire.
    toucher('garder', 'window.__cartes.garde')
    assert js('__cartes.garde.nombre') == 1 and js("document.querySelector('#ca-etat').textContent") == 'Carte enregistrée dans ta galerie, dossier TURATH.'
    js("window.__refus='ancien'")
    toucher('garder', "document.querySelector('#ca-etat').textContent.includes('choisis ta galerie')")
    js("window.__refus='bad'")
    toucher('envoyer', "document.querySelector('#ca-etat').textContent.includes('Réessaie')")
    js("delete window.__refus")

    # La feuille se referme, et rend le pas d'historique pris à l'ouverture : on est toujours sur le même écran.
    assert js('history.state.carte') == 1
    p.locator('.ca-feuille [data-ca=fermer]').click()
    attendre("!document.querySelector('.ca-feuille').open&&!document.querySelector('.ca-feuille').children.length")
    attendre(f"JSON.stringify(history.state)==={avant!r}")
    assert js('location.hash') == '#quran/112:2'
    # Le retour arrière d'Android la referme aussi, sans quitter la lecture.
    p.locator('.q-verse.q-current [data-q=partager]').click()
    pret('portrait/nuit/1')
    js('history.back()')
    attendre("!document.querySelector('.ca-feuille').open")
    pose(p)
    assert js('location.hash') == '#quran/112:2' and js('JSON.stringify(history.state)') == avant
    assert js("document.querySelector('.q-verse.q-current [data-q=partager]')") is not None
    # Elle se rouvre avec les mêmes choix, et le texte seul part comme avant.
    p.locator('.q-verse.q-current [data-q=partager]').click()
    pret('portrait/nuit/1')
    assert not js("document.querySelector('#ca-fr').checked")
    js("document.querySelector('#ca-fr').click()")
    attendre("document.querySelector('#ca-scene canvas').getAttribute('aria-label').includes('Hamidullah')")
    p.locator('.ca-feuille [data-ca=texte]').click()
    attendre('window.__texte')
    assert js('__texte').startswith(arabe) and '(112:2)' in js('__texte') and not js("document.querySelector('.ca-feuille').open")
    attendre(f"JSON.stringify(history.state)==={avant!r}")

    # ---- Le plus long verset : plusieurs cartes, aucun mot perdu, aucune carte coupée ----
    p.goto(entry + '#quran/2:282')
    p.locator('.q-verse.q-current [data-q=partager]').click()
    pret()
    long = js("document.querySelector('.q-verse.q-current .q-ar').firstChild.textContent.trim()")
    long_fr = js("document.querySelector('.q-verse.q-current .q-fr').textContent.trim()")
    for format_ in TAILLES:
        choisir('ca-f', format_)
        attendre(f"(document.querySelector('#ca-scene').dataset.pret||'').startsWith('{format_}/')")
        f, s, n = pret()
        assert 2 <= n <= 10, (format_, n)
        corps = []
        for i, d in enumerate(dites()):
            d = d.split('\n')
            assert d[:2] == [f'Carte {i + 1} sur {n}', 'Le Coran'] and d[-1] in ('Traduction du sens : Muhammad Hamidullah', 'Al-Baqara · 2:282'), d[:2]
            fin = d.index('Al-Baqara · 2:282')
            # La mention du traducteur n'est que sur les cartes qui portent la traduction.
            assert (d[-1] != 'Al-Baqara · 2:282') == any(x in long_fr for x in d[2:fin]), d
            corps += d[2:fin]
        # Bout à bout, les cartes disent le verset entier puis sa traduction entière, dans l'ordre.
        assert ' '.join(corps) == long + ' ۝' + '282'.translate(CHIFFRES) + ' ' + ' '.join(long_fr.split()), format_
        assert js("document.querySelector('#ca-compte').textContent") == f'{n} cartes · fais glisser pour les voir'
        assert all(encre(i)[2] > 120 for i in range(n))
    tenue('long')
    vue('long')
    toucher('envoyer', 'window.__cartes.envoi&&__cartes.envoi.nombre>1', 30000)  # une dizaine de grandes images à préparer
    n = js('__cartes.envoi.nombre')
    assert js('__cartes.ops').count('image') >= n
    envoyees('carre', n)
    # Le retour arrière ne laisse pas la feuille ouverte sur un autre écran.
    js("location.hash='quran/112:2'")
    attendre("!document.querySelector('.ca-feuille').open")
    pose(p)

    # ---- Sans Android (navigateur, et demain l'iPhone) : le partage du système reçoit les fichiers ----
    js("window.__pont=window.TurathCartes;delete window.TurathCartes;navigator.canShare=d=>!!(d&&d.files&&d.files.length);delete window.__fichiers")
    attendre("document.querySelector('.q-verse.q-current [data-q=partager]')")
    p.locator('.q-verse.q-current [data-q=partager]').click()
    pret()
    toucher('envoyer', 'window.__fichiers')
    fichiers = js('__fichiers')
    assert len(fichiers) == 1 and fichiers[0][0] == 'turath-carte.jpg' and fichiers[0][1] == 'image/jpeg' and fichiers[0][2] > 20_000, fichiers
    js("window.TurathCartes=window.__pont;localStorage.removeItem('turath-cartes')")
    p.locator('.ca-feuille [data-ca=fermer]').click()

    # ---- Un passage d'un livre de la personne ----
    p.goto(entry + '#livres/ajouter')
    p.locator('#lr-fichier').set_input_files({'name': 'promenade.txt', 'mimeType': 'text/plain', 'buffer': LIVRE.encode()})
    champ = p.locator('#lr-fiche [name=titre]')
    champ.wait_for(state='visible', timeout=15000)
    champ.fill('Promenade d’essai')
    p.get_by_role('button', name='Ajouter à mes livres').click()
    attendre("document.querySelector('.lr-barre strong')?.textContent==='Promenade d’essai'")
    p.locator('.lr-p .lr-num').nth(1).click()
    p.locator('#lr-feuille [data-lr=image]').click()
    assert pret() == ('statut', 'emeraude', 1), pret()
    assert not js("document.querySelector('#lr-feuille').open")
    assert dites()[0] == 'Un pêcheur salue de loin, la main levée.\nPromenade d’essai', dites()
    assert js("document.querySelector('.ca-bascule')") is None  # une seule écriture : rien à retirer
    tenue('livre')
    vue('livre')
    js('__cartes.envoi=null')
    toucher('envoyer', 'window.__cartes.envoi')
    envoyees('statut', 1)
    assert js('__cartes.envoi.texte') == 'Promenade d’essai'
    js("delete window.__texte")
    p.locator('.ca-feuille [data-ca=texte]').click()
    attendre('window.__texte')
    assert js('__texte').startswith('Un pêcheur salue de loin, la main levée.') and 'Promenade d’essai' in js('__texte')
    # Un mot plus large que la carte n'est jamais coupé : la carte n'est pas faite, et le texte seul reste proposé.
    attendre("!document.querySelector('.ca-feuille').open")
    pose(p)
    p.locator('.lr-p .lr-num').nth(4).click()
    p.locator('#lr-feuille [data-lr=image]').click()
    attendre("document.querySelector('.ca-feuille[open] .ca-refus')")
    assert 'trop large' in js("document.querySelector('.ca-refus').textContent")
    assert js("[...document.querySelectorAll('.ca-actes button')].every(b=>b.disabled)")
    assert js("document.querySelector('#ca-scene canvas')") is None and js("document.querySelector('.ca-feuille [data-ca=texte]')") is not None
    tenue('refus')
    vue('refus')
    p.locator('.ca-feuille [data-ca=fermer]').click()
    attendre("!document.querySelector('.ca-feuille').open")
    pose(p)
    # La carte a repris le pas de la feuille du passage : Retour la referme et laisse le livre ; un second Retour quitte le livre, sans appui perdu.
    livre = js('location.hash')
    p.locator('.lr-p .lr-num').nth(1).click()
    p.locator('#lr-feuille [data-lr=image]').click()
    pret()
    retour(p, '.ca-feuille')
    assert js('location.hash') == livre and not js("document.querySelector('#lr-feuille').open")
    p.go_back()
    attendre(f'location.hash!=={livre!r}')

    # ---- Un vers d'une œuvre : ses deux hémistiches, chacun sur sa ligne ----
    p.goto(entry + '#oeuvres')
    oe = lambda k: p.locator('[data-oe="' + k + '"]').first.click()
    p.locator('.oe-carte a').click()
    p.locator('a[href$="/coller"]').click()
    p.fill('#oe-colle', VERS)
    oe('apercu')
    for k, v in [('titre', 'Le jardin au matin'), ('maitre', 'Camille'), ('source', 'Carnet de voyage')]:
        p.fill('#oe-' + k, v)
    oe('sauver')
    attendre("document.querySelector('[data-oe=\"menu:1\"]')")
    oe('menu:1')
    oe('image')
    assert pret() == ('statut', 'emeraude', 1), pret()
    assert dites()[0] == 'Camille\nLes roses se déplient le long du mur doré\nLe jardin au matin', dites()
    tenue('oeuvre')
    vue('oeuvre')
    js('__cartes.envoi=null')
    toucher('envoyer', 'window.__cartes.envoi')
    envoyees('statut', 1)
    assert js('__cartes.envoi.texte') == 'Camille · Le jardin au matin'
    p.go_back()  # Retour referme la carte, et laisse l'œuvre où elle était
    attendre("!document.querySelector('.ca-feuille').open")
    assert js("document.querySelectorAll('.oe-vers [data-oe^=\"vers:\"]').length") == 4, js('location.hash')

    # ---- Une étape du Patrimoine : notre texte, avec l'illustration du lieu ----
    p.goto(entry + '#patrimoine')
    attendre("document.querySelector('.pt a[href^=\"#patrimoine/\"]')")
    maitre = js("[...document.querySelectorAll('.pt a[href^=\"#patrimoine/\"]')].map(a=>a.getAttribute('href').split('/')[1]).find(x=>x&&x!=='atlas')")
    p.goto(entry + f'#patrimoine/{maitre}/etapes/1')
    attendre("document.querySelector('#pt-e1 [data-pt=\"image:0\"]')")
    titre = js("document.querySelector('#pt-e1 h2').textContent.trim()")
    chapo = js("document.querySelector('#pt-e1 .pt-chapo').textContent.trim()")
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '#pt-e1', ('étape', theme, width))
    poser_theme(p, 'ivory')
    p.locator('#pt-e1 [data-pt="image:0"]').click()
    assert pret() == ('statut', 'emeraude', 1), pret()
    dit = dites()[0].split('\n')
    assert dit[1] == titre and dit[3] == chapo and dit[4] == 'Patrimoine Soufi' and len(dit) == 5, dit
    # L'illustration est bien dessinée en haut de la carte : ce n'est pas le fond uni.
    haut = js("""(()=>{const c=document.querySelector('#ca-scene canvas'),d=c.getContext('2d').getImageData(40,40,c.width-80,c.height*.25).data;const t=new Set;
      for(let i=0;i<d.length;i+=40)t.add((d[i]>>4)+'/'+(d[i+1]>>4)+'/'+(d[i+2]>>4));return t.size})()""")
    assert haut > 12, haut
    tenue('étape')
    vue('etape')
    js('__cartes.envoi=null')
    toucher('envoyer', 'window.__cartes.envoi')
    envoyees('statut', 1)
    assert js('__cartes.envoi.texte').endswith(titre + ' · Patrimoine Soufi'), js('__cartes.envoi.texte')
    p.locator('.ca-feuille [data-ca=fermer]').click()
    assert not erreurs, erreurs
    p.close()
    print('PASS cartes à partager : verset, livre, œuvre, étape, envoi et retour', width, flush=True)
