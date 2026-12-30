"""Mes Dollu et Distribution Qaṣâ'id dans le navigateur : composer, lire, planifier, partager, répartir.
Android et le serveur sont joués par la page, avec les règles mêmes de coeur.js (dont check_sql.sh prouve qu'elles répondent comme le serveur).
Les textes, les pages et les noms sont de synthèse : aucun texte religieux n'entre dans cet essai."""
import json
import os
from pathlib import Path

from controles import THEMES, attendre as patienter, lisible, poser_theme, retour
from livres.check_livres import pdf, png

LIEN = 'https://bayeousmane1.github.io/turath/d/#'


def attendre(page, condition, delai=6000):
    patienter(page, condition, delai)
    return True

ADMIN = 'x' * 24  # un autre appareil, pour jouer les autres lecteurs

# L'application Android et le serveur, joués par la page.
# Les règles de coeur.js, les mêmes que dans l'application, tiennent le rôle du serveur ; __base lit ce que l'appareil a gardé.
COEUR = 'window.__Coeur=(()=>{' + (Path(__file__).parent / 'coeur.js').read_text(encoding='utf-8') + ';return DolluCoeur})();'
PONT = """window.__base=(magasin,cle)=>new Promise((ok,non)=>{const r=indexedDB.open('turath-dollu-1');r.onerror=()=>non(r.error);
 r.onsuccess=()=>{const b=r.result,t=b.transaction(magasin).objectStore(magasin),q=cle===undefined?t.getAll():t.get(cle);q.onsuccess=()=>{b.close();ok(q.result)};q.onerror=()=>non(q.error)}});
window.__ops=[];window.__srv={salles:{},pages:{},par:{}};window.__la=3;window.__permis=true;
window.__serveur=(a,d)=>{const Q=__Coeur.salle,M=__srv;
 if(a==='new'){if(M.par[d.admin])return{c:M.par[d.admin]};const s=Q.creer(d);if(s.e)return s;M.salles[s.c]=s;M.par[d.admin]=s.c;return{c:s.c}}
 const S=M.salles[d.c];if(!S)return{e:'gone'};
 if(a==='get'){const e=Q.etat(S,d.dev,d.admin);return d.v===e.v?{v:e.v,la:__la}:{...e,la:__la}}
 if(a==='page'){const p=M.pages[d.c+':'+d.i+':'+d.n];return p||{e:'attente'}}
 if(a==='put'){if(d.admin!==S.admin)return{e:'bad'};M.pages[d.c+':'+d.i+':'+d.n]={k:d.k,b:d.b};return{ok:1,o:d.b.length}}
 if(a==='close'){if(d.admin!==S.admin)return{e:'bad'};delete M.salles[d.c];return{ok:1}}
 return a==='take'?Q.prendre(S,d):a==='step'?Q.avancer(S,d):a==='drop'?Q.rendre(S,d):a==='rule'?Q.regler(S,d):a==='turn'?Q.tourner(S,d):{e:'bad'}};
window.TurathDollu={onmessage:null,postMessage(s){const o=JSON.parse(s),r={i:o.i,ok:true};__ops.push(o.op);
 if(o.op==='rpc'){const q=JSON.parse(o.b);if(window.__panne){r.ok=false;r.e='reseau'}else r.r=JSON.stringify(__serveur(q.p_action,q.p_data))}
 else if(o.op==='partager')window.__partage=o.texte;
 else if(o.op==='copier')window.__copie=o.texte;
 else if(o.op==='rappels'){window.__rappels=o;r.permis=__permis}
 else if(o.op==='ecran')window.__veille=o.veille;
 setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(r)}),5)}};"""

# Ce qui dépasse de l'écran, s'il y a lieu : les éléments les plus profonds dont le bord droit sort.
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#dl *,#dl-dialogue *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>l+1&&!e.closest('.dl-l-vue')});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""


def check_dollu(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    if os.environ.get('DL_BAVARD'):
        p.on('console', lambda m: print('console', m.type, m.text[:300]))
        p.on('pageerror', lambda e: print('erreur', str(e)[:300]))
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.add_init_script(COEUR + PONT)
    vue = lambda n: capture(p, f'dl-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    js = p.evaluate
    serveur = lambda a, d: js('([a,d])=>__serveur(a,d)', [a, d])

    def geste(k, dans='#dl,#dl-dialogue', n=0):
        b = p.locator(f':is({dans}) [data-do="{k}"]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def carte(k, n=0):
        b = p.locator(f'#dl [data-dl="{k}"]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def avis(mots):
        assert attendre(p, f"document.body.innerText.includes({json.dumps(mots)})"), (mots, texte('body')[-300:])

    def tient(ou):
        assert not erreurs, (ou, erreurs)
        # Deux fois : telles quelles, puis avec des lettres plus larges, comme sur un appareil dont la police est moins étroite.
        for lettres in ('', '*{letter-spacing:.05em!important}'):
            if lettres:
                js('r=>document.styleSheets[0].insertRule(r,document.styleSheets[0].cssRules.length)', lettres)
            trop = js(DEBORDE)
            if lettres:
                js('document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)')
            assert not trop, ('déborde', ou, 'lettres larges' if lettres else '', trop)

    def themes(ou, racine='#dl'):
        for theme in THEMES:
            poser_theme(p, theme)
            lisible(p, racine, (theme, ou, width))
        poser_theme(p, 'ivory')

    def ajouter(quoi, fichiers):
        geste('ajouter')
        p.wait_for_selector('#dl-dialogue [data-depot]', state='attached')
        p.locator(f'#dl-dialogue [data-depot="{quoi}"]').set_input_files(fichiers)

    # ── Mes Dollu ─────────────────────────────────────────────────────────────
    # Un texte de l'application, pour le mêler aux fichiers.
    p.goto(entry + '#livres')
    p.get_by_role('button', name='Coller un texte').first.click()
    p.locator('#lr-coller textarea').fill('Le chant du fleuve\n\n' + '\n\n'.join(f'Vers {i + 1} du fleuve qui passe' for i in range(20)))
    p.get_by_role('button', name='Continuer').click()
    p.get_by_role('button', name='Ajouter à mes livres').click()
    p.wait_for_selector('#lr-corps p, #lr-corps div')

    p.goto(entry + '#dollu')
    p.wait_for_selector('.dl-accueil')
    assert [' '.join(x.split()) for x in p.locator('#dl .lr-onglets a').all_text_contents()] == ['Patrimoine', 'Œuvres', 'Qaṣâ’id', 'Studio', 'Dollu', 'Fichiers']
    assert texte('#dl .lr-onglets a[aria-current="page"]') == 'Dollu' and texte('.dl-segment a[aria-current]') == 'Mes Dollu'
    tient('accueil')
    themes('accueil')
    vue('accueil')

    # Un nom, puis le premier texte : la feuille d'ajout s'ouvre d'elle-même.
    geste('nouveau', n=0)
    p.fill('#dl-dialogue input[name=t]', 'Recueil <b>du</b> jeudi')
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl-dialogue [data-depot="pdf"]', state='attached')
    assert attendre(p, "!!document.querySelector('#dl-appli .dl-texte')") and 'Le chant du fleuve' in texte('#dl-appli'), texte('#dl-dialogue')
    tient('ajout')
    # En affichage agrandi sur un téléphone, le nom d'un texte garde plus de la moitié de la ligne, donc des mots entiers.
    part = p.evaluate("""()=>{const h=document.documentElement;h.classList.add('lv-zoom');h.style.setProperty('--lv-zoom','1.5');
        const b=document.querySelector('#dl-appli .dl-texte').getBoundingClientRect(),n=document.querySelector('#dl-appli .dl-q-nom').getBoundingClientRect();
        h.classList.remove('lv-zoom');h.style.removeProperty('--lv-zoom');return n.width/b.width}""")
    assert width > 430 or part > .5, ('nom d’un texte, agrandi', width, part)
    themes('ajout', '#dl-dialogue')
    vue('ajout')
    p.locator('#dl-dialogue [data-depot="pdf"]').set_input_files({'name': 'le_jardin <i>au</i> matin.pdf', 'mimeType': 'application/pdf', 'buffer': pdf(3)})
    p.wait_for_selector('#dl .dl-texte[data-t]')
    assert not p.locator('#dl-dialogue').count() and not p.locator('#dl b, #dl i:not([class]):not([data-large])').count(), 'un nom de fichier reste du texte'
    assert 'Recueil <b>du</b> jeudi' == texte('.dl-heros h2') and 'le jardin <i>au</i> matin' in texte('.dl-texte') and 'PDF importé · 3 pages' in texte('.dl-texte')
    ajouter('photos', [{'name': f'page{i}.png', 'mimeType': 'image/png', 'buffer': png(60, 90, (200, 180 - 40 * i, 120))} for i in range(2)])
    assert attendre(p, "document.querySelectorAll('#dl .dl-texte[data-t]').length===2")
    geste('ajouter')
    p.locator('#dl-appli [data-do="appli"]', has_text='Le chant du fleuve').click()
    assert attendre(p, "document.querySelectorAll('#dl .dl-texte[data-t]').length===3")
    assert '3 textes · 1 PDF importé + 1 lot de photos + 1 de l’appli · Page 1 / 7' in texte('.dl-heros'), texte('.dl-heros')
    assert [' '.join(x.split()) for x in p.locator('#dl .dl-plage').all_text_contents()] == ['p. 1–3', 'p. 4–5', 'p. 6–7']
    garde = js("__base('dollus').then(async l=>{const d=l[0];return[d.textes.map(t=>t.source+t.pages).join(),(await __base('pages',d.textes[0].id+':3')).blob.type,(await __base('pages',d.textes[2].id+':2')).lignes.length]})")
    assert garde == ['pdf3,photos2,appli2', 'image/jpeg', 7], garde  # 21 lignes, titre compris : 14 puis 7

    # Planning : les jours, les heures, puis les rappels, que seul Android fait sonner.
    for j in (5, 0):
        p.locator(f'#dl [data-do="jour"][data-j="{j}"]').click()
        assert attendre(p, f"document.querySelector('#dl [data-do=jour][data-j=\"{j}\"]').getAttribute('aria-pressed')==='true'")
    if width < 500:
        # Sur le plus petit des téléphones, les sept jours tiennent encore d'un bord à l'autre.
        p.set_viewport_size(dict(width=320, height=height))
        tient('les sept jours, à 320 px de large')
        p.set_viewport_size(dict(width=width, height=height))
    geste('heures')
    p.fill('#dl-dialogue input[name=h0]', '06:00')
    p.fill('#dl-dialogue input[name=h1]', '20:30')
    p.locator('#dl-dialogue form button').click()
    assert attendre(p, "document.querySelector('#dl .dl-heures').textContent.trim()==='06:00 · 20:30'")
    js('window.__permis=false')
    geste('rappels')
    avis('Les notifications sont refusées')
    assert attendre(p, "document.querySelector('#dl .dl-cloche').getAttribute('aria-pressed')==='false'") and js('__rappels.demande') is True
    js('window.__permis=true')
    geste('rappels')
    avis('Rappels activés. Prochain :')
    r = js('__rappels')
    assert r['l'] == [{'id': r['l'][0]['id'], 'titre': 'Recueil <b>du</b> jeudi', 'jours': [0, 5], 'heures': ['06:00', '20:30']}], r
    assert 'Prochain rappel :' in texte('.dl-prochain') and 'Semaine : 0 / 2 jours' in texte('.dl-semaine')
    tient('planning')
    themes('hub')
    vue('hub')

    # Organiser : l'ordre des textes change la pagination, et la page de lecture reste sur son texte.
    geste('ordre')
    p.locator('#dl .dl-texte').nth(2).locator('[data-do="monter"]').click()
    assert attendre(p, "document.querySelectorAll('#dl .dl-texte strong')[1].textContent==='Le chant du fleuve'")
    p.locator('#dl .dl-texte').nth(0).locator('[data-do="nommer"]').click()
    p.fill('#dl-dialogue input[name=t]', 'Le jardin au matin')
    p.locator('#dl-dialogue form button').click()
    assert attendre(p, "document.querySelector('#dl .dl-texte strong').textContent==='Le jardin au matin'")
    tient('organiser')
    lisible(p, '#dl', ('organiser', width))
    geste('ordre')
    assert attendre(p, "[...document.querySelectorAll('#dl .dl-plage')].map(x=>x.textContent.trim().replace(/\\s+/g,' ')).join()==='p. 1–3,p. 4–5,p. 6–7'")

    # Lire : un seul fil de pages, du PDF aux photos en passant par le texte.
    p.locator('.dl-heros a.dl-or').click()
    p.wait_for_selector('.dl-lecteur #dl-l-vue img')
    assert texte('#dl-l-titre') == 'Le jardin au matin' and 'Page 1 / 7' in texte('#dl-l-sous') and js('__veille') is True
    tient('lecteur')
    vue('lecteur')
    for _ in range(3):
        p.locator('[data-l="apres"]').click()
    p.wait_for_selector('.dl-l-texte p')
    assert texte('#dl-l-titre') == 'Le chant du fleuve' and 'Page 4 / 7' in texte('#dl-l-sous') and 'Vers 1 du fleuve qui passe' in texte('.dl-l-texte')
    p.locator('[data-l="nuit"]').click()
    assert 'dl-nuit' in p.locator('.dl-lecteur').get_attribute('class')
    tient('lecteur texte')
    vue('lecteur-texte')
    p.locator('[data-l="nuit"]').click()
    p.keyboard.press('ArrowRight')
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 5 / 7')")
    p.locator('[data-l="quitter"]').click()
    p.wait_for_selector('.dl-heros h2')
    assert 'Page 5 / 7' in texte('.dl-heros') and js('__veille') is False
    # La dernière page atteinte note la lecture du jour ; la reprise se fait à la page laissée.
    ident = js("__base('dollus').then(l=>l[0].id)")
    p.goto(entry + f'#dollu/lire/{ident}/6')
    p.wait_for_selector('.dl-lecteur #dl-l-vue img')
    p.locator('[data-l="apres"]').click()
    avis('Lecture du jour notée.')
    p.locator('[data-l="quitter"]').click()
    p.wait_for_selector('.dl-heros h2')
    assert js("__base('dollus').then(l=>l[0].plan.faits.length)") == 1 and 'Noter la lecture' not in texte('.dl-plan')

    # Partager : les pages partent une à une, le QR et le lien mènent à la page des invités.
    geste('suivre')  # sans partage, l'interrupteur propose d'abord de partager
    p.wait_for_selector('#dl-dialogue [data-do="partager-oui"]')
    assert p.locator('#dl [data-do="suivre"]').is_checked() is False and '7 pages sont envoyées' in texte('#dl-dialogue')
    geste('partager-oui')
    p.wait_for_selector('#dl-dialogue .dl-qr svg')
    code = texte('#dl-dialogue .dl-code')
    assert attendre(p, "document.querySelector('#dl-envoi').textContent==='Toutes les pages sont envoyées.'"), texte('#dl-envoi')
    assert js('Object.keys(__srv.pages).length') == 7 and js(f"__srv.pages['{code}:'+__srv.salles['{code}'].textes[0].id+':1'].b.slice(0,4)") == '/9j/'
    assert js(f"JSON.parse(__srv.pages['{code}:'+__srv.salles['{code}'].textes[1].id+':1'].b).slice(0,2)") == ['Le chant du fleuve', 'Vers 1 du fleuve qui passe']
    tient('partage')
    themes('partage', '#dl-dialogue')
    vue('partage')
    geste('copier', '#dl-dialogue')
    avis('Lien copié.')
    geste('envoyer', '#dl-dialogue')
    assert attendre(p, 'window.__copie&&window.__partage') and js('__copie') == LIEN + code and js('__partage') == 'Recueil <b>du</b> jeudi\n' + LIEN + code
    geste('fermer')
    assert attendre(p, "(document.querySelector('#dl-la')||{}).textContent==='3 connectés'") and 'Dollu actif · partagé' in texte('.dl-heros')
    geste('ajouter')
    avis('arrête le partage avant de changer son contenu')
    # Laisser suivre : la page du guide part vers les lecteurs, sans inonder le serveur.
    geste('suivre')
    avis('Les lecteurs suivent maintenant tes pages.')
    assert js(f"__srv.salles['{code}'].suivre") == 1
    p.locator('.dl-heros a.dl-or').click()
    p.wait_for_selector('.dl-lecteur #dl-l-vue img')
    assert attendre(p, "document.querySelector('#dl-l-bande').textContent.includes('Tes pages sont suivies · 3 connectés')"), texte('#dl-l-bande')
    p.locator('[data-l="avant"]').click()
    p.locator('[data-l="avant"]').click()
    assert attendre(p, f"__srv.salles['{code}'].page===5"), js(f"__srv.salles['{code}'].page")
    tient('lecteur suivi')
    vue('lecteur-suivi')
    p.locator('[data-l="quitter"]').click()

    # Un lecteur rejoint par le code : il suit le guide, peut s'en détacher, puis le rejoindre.
    p.wait_for_selector('.dl-heros h2')
    p.locator('#dl .dl-tete [data-do="rejoindre"]').click()
    retour(p, '#dl-dialogue')
    p.locator('#dl .dl-tete [data-do="rejoindre"]').click()
    p.fill('#dl-dialogue input[name=c]', 'pas un code')
    p.locator('#dl-dialogue form button').click()
    avis('Ce code n’a pas la bonne forme')
    p.fill('#dl-dialogue input[name=c]', LIEN + code)
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('.dl-lecteur #dl-l-vue .dl-l-texte, .dl-lecteur #dl-l-vue img')
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 5 / 7')"), texte('#dl-l-sous')
    admin = js(f"__srv.salles['{code}'].admin")
    serveur('turn', {'c': code, 'admin': admin, 'page': 2})
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 2 / 7')", 9000), 'le lecteur suit le guide'
    assert 'suis' in texte('#dl-l-bande').lower(), texte('#dl-l-bande')
    p.locator('[data-l="apres"]').click()
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 3 / 7')&&!!document.querySelector('#dl-l-bande [data-l=revenir]')"), texte('#dl-l-bande')
    serveur('turn', {'c': code, 'admin': admin, 'page': 6})
    p.wait_for_timeout(2600)
    assert 'Page 3 / 7' in texte('#dl-l-sous'), 'un lecteur détaché garde sa page'
    tient('invité détaché')
    vue('invite-detache')
    p.locator('#dl-l-bande [data-l="revenir"]').click()
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 6 / 7')")
    p.locator('[data-l="quitter"]').click()
    p.wait_for_selector('.dl-heros h2')
    assert 'Partages rejoints' in texte('#dl') and code in texte('#dl .dl-textes:last-of-type')
    # Arrêter le partage efface la salle : le code ne mène plus nulle part.
    geste('partager')
    geste('arreter', '#dl-dialogue')
    avis('Partage arrêté')
    assert js(f"!__srv.salles['{code}']") and 'partagé' not in texte('.dl-heros .dl-badge')
    p.goto(entry + f'#dollu/salle/{code}')
    p.wait_for_selector('.dl-fin-salle')
    assert 'Ce partage est terminé' in texte('.dl-fin-salle')
    lisible(p, '#dl', ('fin', width))
    carte('sortir')

    # ── Distribution Qaṣâ'id ──────────────────────────────────────────────────
    p.goto(entry + '#dollu/partages')
    p.wait_for_selector('.dl-accueil')
    assert texte('.dl-segment a[aria-current]') == 'Distribution Qaṣâ’id'
    tient('distribution vide')
    geste('nouvelle', n=0)
    p.fill('#dl-dialogue input[name=t]', 'Partage du cercle')
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl-dialogue [data-form="titre"]')
    # La feuille « Ajouter » s'ouvre sur la distribution qui vient de naître. Retour la referme et y reste ; un second revient à la liste.
    neuve = js('location.hash')
    assert neuve.startswith('#dollu/partages/') and texte('.dl-heros h2') == 'Partage du cercle', (neuve, texte('.dl-heros'))
    retour(p, '#dl-dialogue')
    p.go_back()
    assert attendre(p, "location.hash==='#dollu/partages'")
    p.goto(entry + neuve)
    p.wait_for_selector('.dl-heros')
    geste('ajouter')
    # Un titre seul, à réciter 4 fois ; puis un PDF, 3 fois.
    p.wait_for_selector('#dl-dialogue [data-form="titre"]')
    for _ in range(3):
        geste('but', '#dl-dialogue', 1)
    assert texte('#dl-but') == '4'
    tient('ajout qasida')
    vue('ajout-qasida')
    p.fill('#dl-dialogue [data-form="titre"] input', 'La pluie <u>d’été</u>')
    p.locator('#dl-dialogue [data-form="titre"] button').click()
    p.wait_for_selector('#dl .dl-q')
    geste('ajouter')
    p.wait_for_selector('#dl-dialogue [data-do="but"]')
    for _ in range(2):
        geste('but', '#dl-dialogue', 1)
    assert texte('#dl-but') == '3'
    p.locator('#dl-dialogue [data-depot="pdf"]').set_input_files({'name': 'le-vent.pdf', 'mimeType': 'application/pdf', 'buffer': pdf(2)})
    assert attendre(p, "document.querySelectorAll('#dl .dl-q').length===2", 9000)
    salle = js("Object.keys(__srv.salles)[0]")
    assert js(f"__srv.salles['{salle}'].textes.map(t=>t.t+':'+t.n+':'+t.g).join()") == 'La pluie <u>d’été</u>:0:4,le vent:2:3' and js('Object.keys(__srv.pages).length') == 9
    assert attendre(p, "document.querySelector('.dl-heros').textContent.includes('0 / 7 récitations')") and not p.locator('#dl u').count()
    assert [' '.join(x.split()) for x in p.locator('#dl .dl-pastille').all_text_contents()] == ['4 / 4 libres', '3 / 3 libres']

    # Prendre une partie : 2 sur 4, le reste demeure libre pour les autres.
    carte('ouvrir')
    p.wait_for_selector('.dl-ouvert .dl-prise')
    carte('plus')
    assert attendre(p, "document.querySelector('.dl-ouvert .dl-pas output').textContent==='2'") and '2 fois resteront libres' in texte('.dl-ouvert .dl-prise'), texte('.dl-ouvert .dl-prise')
    p.fill('.dl-ouvert [data-nom]', 'Awa <s>N</s>')
    tient('prise')
    themes('distribution')
    vue('distribution')
    carte('prendre')
    avis('C’est noté : 2 récitations pour toi.')
    assert attendre(p, "document.querySelector('.dl-pastille').textContent.trim()==='2 / 4 libres'") and 'Ta part : 0 / 2' in texte('.dl-ouvert .dl-mien')
    # Deux autres lecteurs arrivent : l'un prend le reste, l'autre arrive trop tard.
    assert serveur('take', {'c': salle, 'dev': 'm' * 24, 'i': js(f"__srv.salles['{salle}'].textes[0].id"), 'x': 2, 'nom': 'Moussa'}).get('ok') == 1
    tard = serveur('take', {'c': salle, 'dev': 'n' * 24, 'i': js(f"__srv.salles['{salle}'].textes[0].id"), 'x': 1, 'nom': 'Trop tard'})
    assert tard == {'e': 'reste', 'r': 0, 'v': tard['v']}, tard
    assert attendre(p, "document.querySelector('.dl-pastille').textContent.includes('Tout est pris')", 9000), texte('.dl-pastille')
    assert 'Qui a pris quoi' in texte('.dl-ouvert .dl-tous') and 'Awa <s>N</s>' in texte('.dl-ouvert .dl-tous') and 'Moussa' in texte('.dl-ouvert .dl-tous') and not p.locator('#dl s').count()
    carte('fait')
    assert attendre(p, "document.querySelector('.dl-heros').textContent.includes('1 / 7 récitations')"), texte('.dl-heros')
    carte('fait')
    assert attendre(p, "document.querySelector('.dl-ouvert .dl-mien').textContent.includes('2 / 2')"), texte('.dl-ouvert .dl-mien')
    tient('distribution avancée')
    vue('distribution-avancee')
    # La course : on en demande 3, un autre en prend 2 juste avant ; rien n'est donné en double.
    carte('ouvrir', 1)
    p.wait_for_selector('.dl-ouvert .dl-prise')
    carte('plus')
    carte('plus')
    assert attendre(p, "document.querySelector('.dl-ouvert .dl-pas output').textContent==='3'") and 'Tu prends tout ce qui reste.' in texte('.dl-ouvert .dl-prise')
    vent = js(f"__srv.salles['{salle}'].textes[1].id")
    serveur('take', {'c': salle, 'dev': 'm' * 24, 'i': vent, 'x': 2, 'nom': 'Moussa'})
    carte('prendre')
    avis('Il n’en reste que 1. Choisis-en une.')
    p.wait_for_timeout(600)
    assert [' '.join(x.split()) for x in p.locator('#dl .dl-pastille').all_text_contents()] == ['Tout est pris', '1 / 3 libre'], p.locator('#dl .dl-pastille').all_text_contents()
    assert js(f"__srv.salles['{salle}'].parts.filter(x=>x.i==='{vent}').reduce((n,x)=>n+x.x,0)") == 2
    # « Libres uniquement » ne garde que ce qu'on peut encore prendre ; l'organisateur règle l'objectif.
    carte('libres')
    assert attendre(p, "document.querySelectorAll('#dl .dl-q').length===1") and 'le vent' in texte('#dl .dl-q')
    carte('libres')
    p.locator('.dl-ouvert [data-dl="objectif"][data-d="-1"]').click()
    assert attendre(p, f"__srv.salles['{salle}'].textes[1].g===2"), js(f"__srv.salles['{salle}'].textes[1].g")
    # Lire la qaṣîda depuis la répartition : ses pages viennent du partage.
    carte('lire')
    p.wait_for_selector('.dl-lecteur #dl-l-vue img')
    assert texte('#dl-l-titre') == 'le vent' and 'Page 1 / 2' in texte('#dl-l-sous')
    p.locator('[data-l="quitter"]').click()
    p.wait_for_selector('.dl-heros')
    # Le QR, le lien, et un bilan simple à envoyer.
    geste('qr')
    p.wait_for_selector('#dl-dialogue .dl-qr svg')
    assert texte('#dl-dialogue .dl-code') == salle
    geste('fermer')
    geste('bilan')
    assert attendre(p, "(window.__partage||'').startsWith('Partage Qaṣâ’id · Partage du cercle')"), js('__partage')
    bilan = js('__partage').split('\n')
    assert bilan[1] == '2 / 6 récitations terminées · 6 prises · 0 libre' and bilan[3] == '1. La pluie <u>d’été</u> : 2 / 4 terminées · tout est pris' and bilan[4] == '2. le vent : 0 / 2 terminées · tout est pris' and len(bilan) == 5, bilan
    # Sans réseau, un geste dit ce qui se passe et rien ne se perd.
    js('window.__panne=true')
    p.locator('#dl .dl-q').first.locator('[data-dl="ouvrir"]').click()
    p.locator('.dl-ouvert [data-dl="defaire"]').click()
    avis('Pas de connexion')
    js('window.__panne=false')
    geste('terminer')
    geste('terminer-oui', '#dl-dialogue')
    avis('Distribution terminée.')
    assert js("Object.keys(__srv.salles).length") == 0 and p.locator('.dl-accueil').count() == 1

    # Sur cet appareil, sans Internet : l'organisateur note lui-même qui prend quoi.
    appels = js("__ops.filter(o=>o==='rpc').length")
    geste('nouvelle', n=0)
    p.fill('#dl-dialogue input[name=t]', 'Veillée du quartier')
    p.locator('#dl-dialogue input[value="local"]').check()
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl-dialogue [data-form="titre"]')
    for _ in range(4):
        geste('but', '#dl-dialogue', 1)
    p.fill('#dl-dialogue [data-form="titre"] input', 'Le chemin des dunes')
    p.locator('#dl-dialogue [data-form="titre"] button').click()
    p.wait_for_selector('#dl .dl-q')
    assert 'Sur cet appareil' in texte('.dl-heros') and not p.locator('.dl-heros [data-do="qr"]').count()
    carte('ouvrir')
    carte('plus')
    carte('prendre')
    avis('Écris le nom de la personne.')
    p.fill('.dl-ouvert [data-nom]', 'Fatou')
    carte('prendre')
    avis('2 récitations notées pour Fatou.')
    p.fill('.dl-ouvert [data-nom]', 'Ibrahima')
    carte('prendre')
    avis('1 récitation notée pour Ibrahima.')
    assert attendre(p, "document.querySelector('.dl-pastille').textContent.trim()==='2 / 5 libres'")
    qui = [' '.join(x.split()) for x in p.locator('.dl-ouvert .dl-qui > span').all_text_contents()]
    assert qui == ['Fatou0 / 2 récitées', 'Ibrahima0 / 1 récitée'], qui
    p.locator('.dl-ouvert .dl-qui').first.locator('[data-dl="fait"]').click()
    assert attendre(p, "document.querySelector('.dl-heros').textContent.includes('1 / 5 récitations')")
    assert js("__ops.filter(o=>o==='rpc').length") == appels, 'une répartition sur l’appareil ne joint aucun serveur'
    tient('distribution locale')
    themes('distribution locale')
    vue('distribution-locale')
    # Rien ne se perd : l'application rouverte retrouve le Dollu, son planning et la répartition.
    p.reload()
    p.wait_for_selector('.dl-heros')
    assert 'Veillée du quartier' in texte('.dl-heros') and '1 / 5 récitations' in texte('.dl-heros')
    # Une distribution de plus : c'est elle que l'on voit, et non la première.
    p.goto(entry + '#dollu/partages')
    geste('nouvelle', n=0)
    p.fill('#dl-dialogue input[name=t]', 'Soirée de clôture')
    p.locator('#dl-dialogue input[value="local"]').check()
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl-dialogue [data-form="titre"]')
    assert attendre(p, "document.querySelector('.dl-heros h2').textContent==='Soirée de clôture'") and js('location.hash').startswith('#dollu/partages/')
    retour(p, '#dl-dialogue')
    p.goto(entry + '#dollu')
    p.wait_for_selector('.dl-heros h2')
    assert 'Recueil <b>du</b> jeudi' == texte('.dl-heros h2') and texte('#dl .dl-heures') == '06:00 · 20:30'
    # Un rappel touché ouvre le Dollu à la page laissée.
    js(f"location.hash='#dollu/lire/{ident}'")  # ce que fait Android quand le rappel est touché
    p.wait_for_selector('.dl-lecteur')
    assert attendre(p, "document.querySelector('#dl-l-sous').textContent.includes('Page 5 / 7')"), texte('#dl-l-sous')
    p.locator('[data-l="quitter"]').click()
    # Supprimer : le Dollu, ses pages et ses rappels s'en vont.
    p.wait_for_selector('.dl-heros h2')
    geste('ordre')
    geste('supprimer')
    geste('supprimer-oui', '#dl-dialogue')
    avis('Dollu supprimé.')
    assert js("__base('dollus').then(l=>l.length)") == 0 and js('__rappels.l') == []
    # Coller ou écrire un texte : un recueil neuf n'a besoin ni d'un fichier ni d'une autre rubrique.
    p.wait_for_selector('#dl [data-do="nouveau"]')
    geste('nouveau', n=0)
    p.fill('#dl-dialogue input[name=t]', 'Recueil écrit')
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl-dialogue [data-do="ecrire"]')
    assert [' '.join(x.split()) for x in p.locator('#dl-dialogue .dl-choix strong').all_text_contents()] == ['Un PDF', 'Des photos', 'Coller ou écrire un texte']
    # Le troisième choix a la même allure que les deux premiers.
    assert js("(()=>{const f=e=>{const c=getComputedStyle(e);return[c.fontSize,c.fontWeight,c.borderColor,c.minHeight].join()},l=[...document.querySelectorAll('#dl-dialogue .dl-choix')];return f(l[0])===f(l[2])})()")
    tient('ajout, recueil neuf')
    themes('ajout, recueil neuf', '#dl-dialogue')
    geste('ecrire', '#dl-dialogue')
    p.wait_for_selector('#dl-dialogue textarea')
    tient('écrire')
    themes('écrire', '#dl-dialogue')
    # Un texte fait seulement d'espaces est refusé : la feuille reste ouverte et rien n'est rangé.
    p.fill('#dl-dialogue input[name=t]', 'Le pont <b>du</b> soir')
    p.fill('#dl-dialogue textarea', '  \n \n')
    p.locator('#dl-dialogue form button').click()
    avis('Ce texte est vide.')
    assert p.locator('#dl-dialogue textarea').count() == 1 and js("__base('dollus').then(l=>l[0].textes.length)") == 0
    # Un lien n'a pas sa place dans un titre.
    p.fill('#dl-dialogue textarea', 'Une ligne')
    p.fill('#dl-dialogue input[name=t]', 'voir https://exemple.invalid/x')
    p.locator('#dl-dialogue form button').click()
    avis('Écris un titre, sans lien.')
    assert p.locator('#dl-dialogue textarea').count() == 1 and js("__base('dollus').then(l=>l[0].textes.length)") == 0
    # Seize lignes séparées par des lignes vides : deux pages, quatorze lignes au plus par page ; les lignes vides ne comptent pas.
    p.fill('#dl-dialogue input[name=t]', 'Le pont <b>du</b> soir')
    p.fill('#dl-dialogue textarea', '\n\n'.join(f'  Ligne {i} du pont <i>de</i> bois ' for i in range(1, 17)))
    vue('ecrire')
    p.locator('#dl-dialogue form button').click()
    p.wait_for_selector('#dl .dl-texte[data-t]')
    assert not p.locator('#dl-dialogue').count() and not p.locator('#dl b, #dl i:not([class]):not([data-large])').count(), 'un titre écrit reste du texte'
    assert 'Le pont <b>du</b> soir' in texte('.dl-texte') and 'Depuis l’appli · 2 pages' in texte('.dl-texte'), texte('.dl-texte')
    garde = js("__base('dollus').then(async l=>{const t=l[0].textes[0];return[l.length,l[0].textes.length,t.source,t.ref,t.pages,(await __base('pages',t.id+':1')).lignes.length,(await __base('pages',t.id+':2')).lignes.join('|')]})")
    assert garde == [1, 1, 'appli', '', 2, 14, 'Ligne 15 du pont <i>de</i> bois|Ligne 16 du pont <i>de</i> bois'], garde
    # À la lecture, chaque ligne est restée une ligne, et le texte reste du texte.
    p.locator('.dl-heros a.dl-or').click()
    p.wait_for_selector('.dl-l-texte p')
    assert texte('#dl-l-titre') == 'Le pont <b>du</b> soir' and 'Page 1 / 2' in texte('#dl-l-sous')
    assert p.locator('.dl-l-texte p').count() == 14 and texte('.dl-l-texte p') == 'Ligne 1 du pont <i>de</i> bois' and not p.locator('.dl-l-texte :is(b,i)').count()
    tient('lecteur, texte écrit')
    p.locator('[data-l="quitter"]').click()
    p.wait_for_selector('.dl-heros h2')
    assert not erreurs, erreurs
    p.close()
