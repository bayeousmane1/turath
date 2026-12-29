"""Carnet de douas dans le navigateur : écrire, ranger par moment, se recueillir, dire « exaucée », fermer par un code, sauvegarder.
Android (rappels, écran protégé, partage) est joué par la page ; l'heure est fixée par l'essai, à Dakar.
Les intentions de l'essai sont inventées. Le verset joint est celui de l'application, comparé à celui du lecteur du Coran."""
import json

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme

T1 = 'Que l’examen de juin se passe bien pour Awa'
T2 = 'La santé de ma mère, qu’elle retrouve ses forces'
T3 = 'Un travail stable pour <b>Moussa</b> & "Kéba"'
T5 = 'Le voyage à Saint-Louis, aller et retour sans encombre'
T6 = 'Le rendez-vous du dossier de bourse'
T7 = 'La maison à finir avant la saison des pluies'
T8 = 'Un toit solide pour la famille de Fatou'
AMI = 'L’ami "Kéba" <i>'
MERCI = 'Elle a réussi, avec mention.'
# Les mots cherchés dans ce qui est chiffré portent un signe absent du base64 (espace, accent) ou sont assez longs :
# trois lettres seules, comme « Awa », s'y trouvent par hasard une fois sur cinquante.
TEXTES = (T1, T2, T3, T5, T6, T7, T8, MERCI, AMI, 'mère', 'Moussa', ' Awa')
CODE, CODE2 = '2468', 'matin-clair-7'
MERCREDI, VENDREDI, SAMEDI = '2026-12-23T14:00:00Z', '2026-12-25T05:10:00Z', '2026-12-26T05:10:00Z'

# Android joué par la page : le pont du carnet répond comme l'application, et garde ce qui lui est demandé.
PONT = """(()=>{window.__permis=true;
 window.TurathDouas={dits:[],postMessage(s){const o=JSON.parse(s);this.dits.push(o);
  setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(o.op==='rappels'?{i:o.i,ok:true,permis:window.__permis}:{i:o.i,ok:true})}),0)}};
 window.TurathSave={postMessage:s=>{window.__copie=s}};
 window.TurathKamil={ops:[],postMessage(s){this.ops.push(JSON.parse(s))}};
 document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI))})();"""

# Ce qui dépasse de l'écran, s'il y a lieu (la rangée des moments défile de côté : c'est voulu).
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#do-page *,#do-feuille *,#do-lire *')].filter(e=>{if(e.closest('.do-moments'))return false;const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""

CACHE = """v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"""


def check_douas(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.clock.set_fixed_time(MERCREDI)
    p.add_init_script(PONT)
    js, entier = p.evaluate, width == 393
    vue = lambda n: capture(p, f'do-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    garde = lambda: js("JSON.parse(localStorage.getItem('turath.douas.1'))")
    brut = lambda: js("localStorage.getItem('turath.douas.1')||''")
    dits = lambda op=None: [o for o in js('TurathDouas.dits') if op is None or o['op'] == op]
    cartes = lambda ou='#do-liste': js(f"[...document.querySelectorAll({json.dumps(ou + ' .do-carte .do-c-texte')})].map(x=>x.textContent.trim())")
    onglet = lambda: js("document.querySelector('.do-moments [aria-selected=true]')?.dataset.do.slice(7)||''")

    def attendre(condition, delai=6000):
        patienter(p, condition, delai)

    def affiche(mots, ou='body', delai=6000):
        attendre(f"(document.querySelector({json.dumps(ou)})?.innerText||'').includes({json.dumps(mots)})", delai)

    def geste(k, dans='#do-page', n=0):
        b = p.locator(f'{dans} [data-do={json.dumps(k)}]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def feuille(titre=None):
        attendre(f"!!document.querySelector('#do-feuille')?.open==={json.dumps(titre is not None)}")
        if titre:
            attendre(f"document.querySelector('#do-feuille h2')?.textContent==={json.dumps(titre)}")
        else:
            pose(p)

    def tient(ou, racine='#do-page'):
        assert not erreurs, (ou, erreurs)
        assert not js('window.__refus||null'), (ou, js('window.__refus'))
        trop = js(DEBORDE)
        assert not trop, (ou, trop)
        lisible(p, racine, ou)

    def ouvrir(fragment, pret="!!document.querySelector('main')?.children.length"):
        p.goto(entry + '#' + fragment)
        attendre(pret)

    def carnet(pret="!!document.querySelector('#do-page .do-scene,#do-page .do-porte')"):
        js("location.hash='#douas'")
        attendre("location.hash==='#douas'&&" + pret)

    def ecrire(t, pour=None, moments=(), date='', alerte=''):
        n = len(garde()['carnet']['intentions']) if 'carnet' in (garde() or {}) else None
        geste('ecrire')
        feuille('Écrire une intention')
        p.fill('#do-t', t)
        if pour:
            geste('pour:' + pour, '#do-feuille')
        for m in moments:
            if js(f"document.querySelector('#do-feuille [data-do=\"quand:{m}\"]').getAttribute('aria-pressed')") != 'true':
                geste('quand:' + m, '#do-feuille')
        if date:
            p.fill('#do-date', date)
        if alerte:
            p.fill('#do-alerte-h', alerte)
        assert p.input_value('#do-t') == t, 'le texte saisi reste pendant les choix'
        p.locator('#do-feuille button[type=submit]').click()
        feuille()
        if n is not None:
            attendre(f"JSON.parse(localStorage.getItem('turath.douas.1')).carnet.intentions.length==={n + 1}")

    def voir(t, ou='#do-page'):
        p.locator(f'{ou} .do-carte', has_text=t).first.click()
        attendre("document.querySelector('#do-feuille')?.open&&!!document.querySelector('#do-feuille .do-actes')")

    def ouvrir_par(code):
        p.fill('#do-code', code)
        p.locator('#do-ouvrir button[type=submit]').click()

    # ---- Le verset tel que le lecteur du Coran le donne : c'est à lui que le carnet sera comparé ----
    ouvrir('quran/2:186', "!!document.querySelector('.q-verse.q-current .q-ar')")
    arabe186 = js("document.querySelector('.q-verse.q-current .q-ar').firstChild.textContent.trim()")
    assert len(arabe186) > 80, arabe186

    # ---- L'entrée : l'accueil, le menu, puis la première visite ----
    ouvrir('home', "!!document.querySelector('.do-entree')")
    assert 'Carnet de douas' in texte('.do-entree') and 'pour toi seul' in texte('.do-entree'), texte('.do-entree')
    assert js("[...document.querySelectorAll('a[href=\"#douas\"]')].some(a=>!a.closest('.do-entree'))"), 'le menu ouvre le carnet'
    p.locator('.do-entree a').click()
    attendre("location.hash==='#douas'&&!!document.querySelector('.do-bienvenue')")
    assert 'TURÂTH n’écrit aucune doua à ta place' in texte('.do-points') and 'Rien ne quitte cet appareil' in texte('.do-points')
    attendre("TurathDouas.dits.some(o=>o.op==='ecran'&&o.secret===true&&o.veille===false)")
    tient('bienvenue')
    vue('bienvenue')
    geste('commencer')
    attendre("document.querySelector('.do-scene h2')?.textContent==='Ton carnet est prêt'")
    assert garde()['carnet']['reglages']['vu'] is True and not js("!!document.querySelector('.do-moments')")
    assert 'reste sur cet appareil' in texte('.do-note')
    tient('vide')
    vue('vide')

    # ---- Écrire : rien de vide n'est gardé, le bouton Retour referme la feuille ----
    geste('ecrire')
    feuille('Écrire une intention')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Écris ton intention, ou joins un verset.')
    assert js("document.querySelector('#do-feuille').open") and not garde()['carnet']['intentions']
    # La feuille couvre la page : le message s'écrit dans la feuille, sinon personne ne le voit.
    assert texte('#do-feuille>.status') == 'Écris ton intention, ou joins un verset.' and js("""(()=>{const r=document.querySelector('#do-feuille>.status').getBoundingClientRect(),
      e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>=0&&r.bottom<=innerHeight&&e.matches('#do-feuille>.status')})()"""), 'message caché par la feuille'
    # Une heure sans jour ne sonnerait jamais : on le dit avant de garder.
    p.fill('#do-t', 'Une heure sans jour')
    p.fill('#do-alerte-h', '08:00')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Choisis aussi le jour, ou efface l’heure.', '#do-feuille')
    assert js("document.querySelectorAll('#do-feuille>.status').length") == 1 and not garde()['carnet']['intentions']
    p.fill('#do-alerte-h', '')
    p.fill('#do-t', '')
    js("document.querySelector('#do-feuille>.status').click()")
    assert not js("!!document.querySelector('#do-feuille>.status')")
    tient('écrire', '#do-feuille')
    vue('ecrire')
    p.go_back()
    feuille()
    assert js('location.hash') == '#douas'
    ecrire(T1, 'etudes', ('fajr',))
    affiche('C’est gardé dans ton carnet.')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===1")
    assert texte('.do-scene h2') == 'Toutes mes intentions' and '1 intention' in texte('.do-sous') and onglet() == 'toutes'
    assert texte('#do-liste h3') == 'Études & examens' and cartes() == [T1]
    ecrire(T2, 'parents', ('fajr', 'nuit'))
    # Un « pour qui » à soi, avec des signes qui ne doivent rien casser.
    geste('ecrire')
    feuille('Écrire une intention')
    p.fill('#do-t', T3)
    geste('pour-autre', '#do-feuille')
    attendre("document.activeElement?.id==='do-pour'")
    p.fill('#do-pour', AMI)
    geste('quand:nuit', '#do-feuille')
    assert p.input_value('#do-pour') == AMI and p.input_value('#do-t') == T3
    p.locator('#do-feuille button[type=submit]').click()
    feuille()
    attendre("document.querySelectorAll('#do-liste .do-carte').length===3")
    assert T3 in cartes() and js("[...document.querySelectorAll('#do-liste h3')].map(x=>x.textContent)").count(AMI) == 1
    assert not js("!!document.querySelector('#do-page .do-carte b, #do-page .do-carte i')"), 'rien de ce qui est écrit ne devient du code'
    geste('ecrire')
    feuille('Écrire une intention')
    assert js("[...document.querySelectorAll('#do-feuille .do-puces button')].map(x=>x.textContent)").count(AMI) == 1, 'le « pour qui » déjà écrit est proposé'
    p.locator('#do-feuille .do-puces button', has_text=AMI).click()
    attendre(f"document.querySelector('#do-feuille .do-puces [aria-pressed=true]')?.textContent==={json.dumps(AMI)}")

    # ---- Joindre un verset : cherché par sa référence, montré en entier, avec sa sourate ----
    p.fill('#do-t', 'Un texte en cours')
    geste('versets', '#do-feuille')
    feuille('Joindre un verset')
    p.fill('#do-v-mots', 'zzzzqq')
    affiche('Aucun verset trouvé.', '#do-versets')
    p.fill('#do-v-mots', 'miséricorde')
    attendre("document.querySelectorAll('#do-versets .do-verset').length>0")
    assert 1 <= js("document.querySelectorAll('#do-versets .do-verset').length") <= 8
    assert js("[...document.querySelectorAll('#do-versets figcaption')].every(x=>/^Coran, .+ \\(\\d+:\\d+\\)/.test(x.textContent))")
    p.fill('#do-v-mots', '2:186')
    attendre("document.querySelectorAll('#do-versets .do-verset').length===1&&document.querySelector('#do-versets figcaption').textContent.includes('(2:186)')")
    assert texte('#do-versets .do-ar') == ' '.join(arabe186.split()), 'le verset est celui du lecteur, en entier'
    assert 'traduction du sens : Muhammad Hamidullah' in texte('#do-versets figcaption')
    tient('versets', '#do-feuille')
    if entier:
        vue('versets')
    geste('verset:2:186', '#do-feuille')
    feuille('Écrire une intention')
    assert p.input_value('#do-t') == 'Un texte en cours' and texte('#do-feuille .do-ar') == ' '.join(arabe186.split())
    geste('sans-verset', '#do-feuille')
    attendre("!document.querySelector('#do-feuille .do-verset')")
    geste('versets', '#do-feuille')
    feuille('Joindre un verset')
    # La flèche revient à l'intention en cours, sans rien perdre.
    geste('retour-ecrire', '#do-feuille')
    feuille('Écrire une intention')
    assert p.input_value('#do-t') == 'Un texte en cours'
    geste('versets', '#do-feuille')
    p.fill('#do-v-mots', '2:186')
    attendre("document.querySelectorAll('#do-versets .do-verset').length===1")
    geste('verset:2:186', '#do-feuille')
    feuille('Écrire une intention')
    p.fill('#do-t', '')
    geste('pour:famille', '#do-feuille')
    geste('quand:vendredi', '#do-feuille')
    p.locator('#do-feuille button[type=submit]').click()
    feuille()
    attendre("document.querySelectorAll('#do-liste .do-carte').length===4")
    reference = texte('#do-liste .do-c-ref')
    assert reference.startswith('Coran, ') and reference.endswith('(2:186)'), reference

    # ---- Une date qui compte : elle s'annonce, puis passe en tête le jour venu ----
    js('window.__permis=false')
    ecrire(T5, 'projets', (), '2026-12-25', '18:30')
    affiche('C’est gardé, mais les notifications de TURÂTH sont coupées')
    assert dits('rappels')[-1]['demande'] is True, 'une heure demandée pose la question à Android'
    js('window.__permis=true')
    ecrire(T6, None, (), '2026-12-24')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===6")
    assert 'dans 2 jours' in texte('#do-liste .do-carte:has-text("Saint-Louis")') and 'demain' in texte('#do-liste .do-carte:has-text("bourse")')
    dernier = dits('rappels')[-1]
    assert [(r['vers'], r['date'], r['heures'], r['titre']) for r in dernier['l']] == [('jour', '2026-12-25', ['18:30'], 'TURÂTH')], dernier
    assert js("!!document.querySelector('#do-mots')"), 'à six intentions, la recherche apparaît'
    tient('toutes')
    vue('toutes')

    # ---- Les moments : chacun sa liste, sa couleur ----
    geste('onglet:fajr')
    attendre("document.querySelector('.do-scene').classList.contains('do-aube')")
    assert texte('.do-scene h2') == 'Fajr' and '2 intentions' in texte('.do-sous') and sorted(cartes()) == sorted([T1, T2])
    tient('fajr')
    vue('fajr')
    geste('onglet:nuit')
    attendre("document.querySelector('.do-scene').classList.contains('do-nuit')")
    assert sorted(cartes()) == sorted([T2, T3])
    tient('nuit')
    vue('nuit')
    geste('onglet:libre')
    attendre("document.querySelector('.do-scene h2').textContent==='Sans moment'")
    assert sorted(cartes()) == sorted([T5, T6]) and js("document.querySelector('.do-scene').classList.contains('do-jour')")
    # Depuis un moment, l'intention écrite lui est rattachée d'office.
    geste('onglet:vendredi')
    attendre("document.querySelector('.do-scene h2').textContent==='Vendredi'")
    geste('ecrire')
    feuille('Écrire une intention')
    assert js("document.querySelector('#do-feuille [data-do=\"quand:vendredi\"]').getAttribute('aria-pressed')") == 'true'
    p.go_back()
    feuille()

    # ---- Se recueillir : une intention à la fois, l'écran reste allumé, Retour referme ----
    geste('onglet:fajr')
    attendre("document.querySelector('.do-scene h2').textContent==='Fajr'")
    ordre = cartes()
    geste('recueillir')
    attendre("document.querySelector('#do-lire')?.open")
    assert texte('.do-l-rang') == '1 sur 2' and texte('.do-l-texte') == ordre[0] and js("document.querySelector('#do-lire').classList.contains('do-aube')")
    assert js("document.querySelector('#do-lire [data-do=avant]').disabled") and texte('.do-l-suite') == 'Suivante'
    attendre("(o=>o&&o.secret===true&&o.veille===true)(TurathDouas.dits.filter(o=>o.op==='ecran').pop())")
    assert not erreurs and not js(DEBORDE), (erreurs, js(DEBORDE))
    vue('recueil')
    p.keyboard.press('ArrowRight')
    attendre("document.querySelector('.do-l-rang').textContent==='2 sur 2'")
    assert texte('.do-l-texte') == ordre[1] and texte('.do-l-suite') == 'Terminer'
    p.keyboard.press('ArrowLeft')
    attendre("document.querySelector('.do-l-rang').textContent==='1 sur 2'")
    geste('apres', '#do-lire')
    attendre("document.querySelector('.do-l-rang').textContent==='2 sur 2'")
    p.go_back()
    attendre("!document.querySelector('#do-lire').open")
    pose(p)
    assert js('location.hash') == '#douas'
    attendre("(o=>o.secret===true&&o.veille===false)(TurathDouas.dits.filter(o=>o.op==='ecran').pop())")
    geste('onglet:vendredi')
    attendre("document.querySelector('.do-scene h2').textContent==='Vendredi'")
    geste('recueillir')
    attendre("document.querySelector('#do-lire')?.open")
    assert texte('.do-l-rang') == '1 sur 1' and texte('#do-lire .do-ar') == ' '.join(arabe186.split()) and '(2:186)' in texte('#do-lire figcaption')
    assert not js(DEBORDE), js(DEBORDE)
    if entier:
        vue('recueil-verset')
    geste('finir', '#do-lire', 1)
    attendre("!document.querySelector('#do-lire').open")
    pose(p)

    # ---- Une intention ouverte : l'ordre, la confier, la dire exaucée, la ranger, la supprimer ----
    geste('onglet:fajr')
    attendre("document.querySelector('.do-scene h2').textContent==='Fajr'")
    voir(ordre[0])
    tient('voir', '#do-feuille')
    vue('voir')
    assert js("document.querySelector('#do-feuille [data-do^=\"monter:\"]').disabled")
    p.locator('#do-feuille [data-do^="descendre:"]').click()
    attendre(f"document.querySelector('#do-liste .do-c-texte').textContent.trim()==={json.dumps(ordre[1])}")
    assert cartes() == ordre[::-1] and js("document.querySelector('#do-feuille [data-do^=\"descendre:\"]').disabled")
    p.locator('#do-feuille [data-do^="monter:"]').click()
    attendre(f"document.querySelector('#do-liste .do-c-texte').textContent.trim()==={json.dumps(ordre[0])}")
    p.locator('#do-feuille [data-do^="confier:"]').click()
    attendre("TurathDouas.dits.some(o=>o.op==='partager')")
    assert dits('partager')[-1]['texte'] == ordre[0]
    feuille()
    voir(T1)
    p.locator('#do-feuille [data-do^="exaucee:"]').click()
    feuille('Exaucée')
    p.fill('#do-merci', MERCI)
    p.locator('#do-feuille button[type=submit]').click()
    affiche('C’est noté parmi les exaucées.')
    attendre("!!document.querySelector('.do-autres a[href=\"#douas/exaucees\"]')")
    assert '1 intention' in texte('.do-autres a[href="#douas/exaucees"]') and T1 not in cartes()
    p.locator('.do-autres a[href="#douas/exaucees"]').click()
    attendre("location.hash==='#douas/exaucees'&&!!document.querySelector('.do-hamd')")
    assert texte('.do-hamd') == 'الحمد لله' and cartes('#do-page') == [T1] and texte('.do-c-merci') == MERCI
    tient('exaucées')
    vue('exaucees')
    voir(T1)
    assert js("!!document.querySelector('#do-feuille [data-do^=\"reprendre:\"]')") and 'Mon mot de gratitude' in texte('#do-feuille .do-actes')
    p.locator('#do-feuille [data-do^="reprendre:"]').click()
    affiche('Elle est revenue parmi tes intentions.')
    affiche('Rien ici pour le moment.', '#do-page')
    feuille()
    js("history.back()")
    attendre("location.hash==='#douas'&&!!document.querySelector('.do-scene')")
    voir(T1)
    p.locator('#do-feuille [data-do^="exaucee:"]').click()
    feuille('Exaucée')
    p.locator('#do-feuille button[type=submit]').click()
    feuille()
    geste('onglet:libre')
    attendre("document.querySelector('.do-scene h2').textContent==='Sans moment'")
    voir(T6)
    p.locator('#do-feuille [data-do^="ranger:"]').click()
    affiche('Elle est rangée.')
    p.locator('.do-autres a[href="#douas/rangees"]').click()
    attendre("location.hash==='#douas/rangees'&&document.querySelectorAll('#do-page .do-carte').length===1")
    voir(T6)
    p.locator('#do-feuille [data-do^="oter:"]').click()
    attendre("document.querySelector('#do-feuille [data-do^=\"oter:\"]').textContent.includes('Oui, supprimer')")
    assert len(garde()['carnet']['intentions']) == 6, 'un seul appui ne supprime rien'
    p.locator('#do-feuille [data-do^="oter:"]').click()
    affiche('Elle est supprimée.')
    assert len(garde()['carnet']['intentions']) == 5 and T6 not in brut()

    # ---- Le jour venu : le carnet s'ouvre sur le moment du jour, la date notée passe en tête ; le lendemain, elle demande ce qu'il en est ----
    p.clock.set_fixed_time(VENDREDI)
    ouvrir('home', "!!document.querySelector('.do-entree')")
    p.locator('.do-entree a').click()
    attendre("location.hash==='#douas'&&!!document.querySelector('.do-aujourdhui')")
    assert onglet() == 'vendredi' and cartes('.do-aujourdhui') == [T5] and 'aujourd’hui' in texte('.do-aujourdhui .do-carte')
    assert 'vendredi 25 décembre' in texte('.do-rang')
    tient('le jour venu')
    vue('aujourdhui')
    p.clock.set_fixed_time(SAMEDI)
    ouvrir('home', "!!document.querySelector('.do-entree')")
    carnet("!!document.querySelector('.do-derriere')")
    assert onglet() == 'fajr' and cartes('.do-derriere') == [T5] and not js("!!document.querySelector('.do-aujourdhui')")
    assert 'c’était le 25 décembre' in texte('.do-derriere .do-carte')
    voir(T5, '.do-derriere')
    p.locator('#do-feuille [data-do^="sans-date:"]').click()
    attendre("!document.querySelector('.do-derriere')")
    assert T5 in brut() and not dits('rappels')[-1]['l'], 'la date retirée, le rappel du jour s’en va'
    p.clock.set_fixed_time('2026-12-26T22:00:00Z')
    ouvrir('home', "!!document.querySelector('.do-entree')")
    carnet()
    assert onglet() == 'nuit'

    # ---- Chercher dans son carnet ; la recherche générale de TURÂTH, elle, n'y entre pas ----
    for t in (T6, T7):
        ecrire(t)
    geste('onglet:toutes')
    attendre("!!document.querySelector('#do-mots')")
    p.fill('#do-mots', 'MERE')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===1")
    assert cartes() == [T2]
    p.fill('#do-mots', 'zzzz')
    affiche('Rien dans ton carnet pour « zzzz ».', '#do-liste')
    p.fill('#do-mots', '')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===6")
    ouvrir('trouver', "!!document.querySelector('#t-query')")
    p.fill('#t-query', 'mère retrouve forces')
    attendre("!!document.querySelector('#t-out').textContent.trim()")
    p.wait_for_timeout(300)
    assert 'retrouve ses forces' not in texte('main') and 'Carnet de douas' not in texte('#t-domains'), texte('#t-out')

    # ---- Moments et rappels : l'heure est choisie par la personne ; le rappel ne contient jamais une intention ----
    ouvrir('douas/reglages', "!!document.querySelector('#do-page .do-bloc')")
    assert 'c’est toi qui la choisis' in texte('#do-page') and len(js("[...document.querySelectorAll('.do-rangs button')].map(x=>x.textContent)")) == 3
    tient('réglages')
    vue('reglages')
    geste('moment:nuit')
    feuille('Nuit')
    assert not js("!!document.querySelector('#do-m-nom')"), 'un moment fixe garde son nom'
    geste('m-rappel', '#do-feuille')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Choisis une heure pour recevoir le rappel.')
    assert js("document.querySelector('#do-feuille').open")
    p.go_back()
    feuille()
    geste('moment:fajr')
    feuille('Fajr')
    assert 'Celle du Fajr est dans « Heures de prière », une fois ta ville choisie.' in texte('#do-feuille')
    p.fill('#do-m-heure', '05:40')
    geste('m-rappel', '#do-feuille')
    assert js("document.querySelector('#do-feuille [data-do=m-rappel]').getAttribute('aria-checked')") == 'true'
    tient('moment', '#do-feuille')
    if entier:
        vue('moment')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Moment enregistré.')
    r = [x for x in dits('rappels') if x.get('demande')][-1]
    assert r['l'] == [dict(id='fajr', vers='moment/fajr', titre='TURÂTH', texte='C’est le moment que tu as choisi.', jours=[0, 1, 2, 3, 4, 5, 6], heures=['05:40'])], r
    assert 'chaque jour · 05:40 · rappel' in texte('.do-rangs button')
    geste('discret:0')
    attendre("TurathDouas.dits.filter(o=>o.op==='rappels').pop().l[0].titre==='Carnet de douas · Fajr'")
    geste('discret:1')
    attendre("TurathDouas.dits.filter(o=>o.op==='rappels').pop().l[0].titre==='TURÂTH'")
    js('window.__permis=false')
    geste('moment:vendredi')
    feuille('Vendredi')
    p.fill('#do-m-heure', '13:00')
    geste('m-rappel', '#do-feuille')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('les notifications de TURÂTH sont coupées')
    js('window.__permis=true')
    # Un moment à soi : son nom, ses jours, son heure.
    geste('moment:nouveau')
    feuille('Un nouveau moment')
    p.fill('#do-m-nom', 'Fajr')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Un moment porte déjà ce nom.')
    p.fill('#do-m-nom', 'Jeudi soir')
    for j in (1, 2, 3, 5, 6, 0):
        geste(f'jour:{j}', '#do-feuille')
    geste('jour:4', '#do-feuille')
    assert js("document.querySelector('#do-feuille [data-do=\"jour:4\"]').getAttribute('aria-pressed')") == 'true', 'il reste toujours un jour'
    p.fill('#do-m-heure', '21:15')
    p.locator('#do-feuille button[type=submit]').click()
    feuille()
    attendre("document.querySelectorAll('.do-rangs button').length===4")
    assert 'Jeudi soir' in texte('.do-rangs') and 'chaque jeudi · 21:15' in texte('.do-rangs button:has-text("Jeudi soir")'), texte('.do-rangs')
    perso = [m for m in garde()['carnet']['moments'] if m['nom'] == 'Jeudi soir'][0]
    assert perso['jours'] == [4] and perso['heure'] == '21:15' and perso['rappel'] is False
    carnet()
    ecrire(T8, None, (perso['id'],))
    ouvrir('douas/reglages', "!!document.querySelector('#do-page .do-bloc')")
    geste('moment:' + perso['id'])
    feuille('Jeudi soir')
    geste('oter-moment:' + perso['id'], '#do-feuille')
    attendre("document.querySelector('#do-feuille [data-do^=\"oter-moment:\"]').textContent.includes('les intentions restent')")
    geste('oter-moment:' + perso['id'], '#do-feuille')
    attendre("document.querySelectorAll('.do-rangs button').length===3")
    assert T8 in brut() and not [i for i in garde()['carnet']['intentions'] if perso['id'] in i['moments']]
    fuite = [t for t in TEXTES for o in dits() if o['op'] != 'partager' and t in json.dumps(o, ensure_ascii=False)]
    assert not fuite, ('un rappel ne contient jamais une intention', fuite)

    # ---- Le code : le carnet est chiffré, la porte se ferme, les essais sont comptés ----
    geste('code:poser')
    feuille('Choisir un code')
    assert 'Ce code ne peut pas être retrouvé' in texte('#do-feuille')
    p.fill('#do-c1', '12')
    p.fill('#do-c2', '12')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Le code doit avoir de 4 à 64 signes.', '#do-c-alerte')
    p.fill('#do-c1', CODE)
    p.fill('#do-c2', '2469')
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Les deux saisies ne sont pas les mêmes.', '#do-c-alerte')
    tient('code', '#do-feuille')
    if entier:
        vue('code')
    p.fill('#do-c2', CODE)
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Le carnet est maintenant fermé par ton code.', 'body', 12000)
    assert 'coffre' in garde() and 'carnet' not in garde() and not [t for t in TEXTES if t in brut()], 'plus rien de lisible sur l’appareil'
    assert 'chiffré sur cet appareil' in texte('#do-page .do-bloc:has-text("Code du carnet")')
    carnet()
    assert js("!!document.querySelector('#do-page [data-do=refermer]')") and 'fermé par ton code' in texte('.do-note')
    geste('refermer')
    attendre("!!document.querySelector('.do-porte')&&document.querySelector('#do-page').classList.contains('do-ferme')")
    assert not [t for t in TEXTES if t in js('document.body.innerText')], 'porte fermée, rien ne se lit'
    tient('porte')
    vue('porte')
    ouvrir_par('0000')
    affiche('Ce n’est pas ce code.', '#do-alerte', 12000)
    ouvrir_par(CODE)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    assert len(cartes()) >= 1
    # Une courte absence ne redemande pas le code ; plus d'une minute hors du carnet le referme. Un lien de rappel attend l'ouverture.
    js("location.hash='#home'")
    attendre("!!document.querySelector('.do-entree')")
    carnet("!!document.querySelector('#do-page .do-scene')")
    js("location.hash='#home'")
    attendre("!!document.querySelector('.do-entree')")
    p.clock.set_fixed_time('2026-12-26T22:01:30Z')
    js("location.hash='#douas/moment/nuit'")
    attendre("location.hash==='#douas'&&!!document.querySelector('.do-porte')")
    for _ in range(4):
        ouvrir_par('1111')
        affiche('Ce n’est pas ce code.', '#do-alerte', 12000)
        attendre("!document.querySelector('#do-code').disabled&&document.querySelector('#do-code').value===''")
        js("document.querySelector('#do-alerte').textContent=''")
    ouvrir_par('1111')
    affiche('Trop d’essais. Réessaie dans 30 secondes.', '#do-alerte', 12000)
    attendre("!document.querySelector('#do-code').disabled")
    ouvrir_par(CODE)
    affiche('Trop d’essais.', '#do-alerte', 12000)
    assert js("!!document.querySelector('.do-porte')"), 'pendant l’attente, même le bon code attend'
    p.clock.set_fixed_time('2026-12-26T22:02:01Z')
    attendre("!document.querySelector('#do-code').disabled")
    ouvrir_par(CODE)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    assert onglet() == 'nuit', 'le rappel touché ouvre son moment'
    # L'application à l'arrière-plan : le carnet se couvre tout de suite ; au retour, il n'est refermé que si le délai est passé.
    js(CACHE, 'hidden')
    assert js("document.documentElement.classList.contains('do-voile')")
    assert js("getComputedStyle(document.querySelector('#do-page .do-scene')).visibility") == 'hidden', 'rien ne reste lisible dans l’aperçu des applications'
    js(CACHE, 'visible')
    attendre("!document.documentElement.classList.contains('do-voile')")
    assert js("!!document.querySelector('#do-page .do-scene')"), 'avant le délai, le carnet reste ouvert'
    js(CACHE, 'hidden')
    p.clock.set_fixed_time('2026-12-26T22:03:10Z')
    js(CACHE, 'visible')
    attendre("!!document.querySelector('.do-porte')")
    ouvrir_par(CODE)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    # Les autres délais : dès que l'on quitte le carnet, ou après cinq minutes.
    js("location.hash='#douas/reglages'")
    attendre("!!document.querySelector('#do-page .do-bloc')")
    assert js("document.querySelector('[data-do=\"verrou:1\"]').getAttribute('aria-pressed')") == 'true'
    geste('verrou:0')
    attendre("document.querySelector('[data-do=\"verrou:0\"]').getAttribute('aria-pressed')==='true'")
    attendre("!!localStorage.getItem('turath.douas.1')")
    p.wait_for_timeout(600)
    js(CACHE, 'hidden')
    js(CACHE, 'visible')
    attendre("!!document.querySelector('.do-porte')")
    ouvrir_par(CODE)
    attendre("!!document.querySelector('#do-page .do-bloc')", 12000)
    geste('verrou:5')
    attendre("document.querySelector('[data-do=\"verrou:5\"]').getAttribute('aria-pressed')==='true'")
    p.wait_for_timeout(600)
    js("location.hash='#home'")
    attendre("!!document.querySelector('.do-entree')")
    p.clock.set_fixed_time('2026-12-26T22:07:00Z')
    carnet("!!document.querySelector('#do-page .do-scene')")
    js(CACHE, 'hidden')
    p.clock.set_fixed_time('2026-12-26T22:13:00Z')
    js(CACHE, 'visible')
    attendre("!!document.querySelector('.do-porte')")
    ouvrir_par(CODE)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    js("location.hash='#douas/reglages'")
    attendre("!!document.querySelector('#do-page .do-bloc')")
    geste('code:changer')
    feuille('Changer de code')
    p.fill('#do-c1', CODE2)
    p.fill('#do-c2', CODE2)
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Le carnet est maintenant fermé par ton code.', 'body', 12000)
    carnet()
    geste('refermer')
    attendre("!!document.querySelector('.do-porte')")
    ouvrir_par(CODE)
    affiche('Ce n’est pas ce code.', '#do-alerte', 12000)
    ouvrir_par(CODE2)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    geste('onglet:toutes')
    attendre("document.querySelector('.do-scene h2').textContent==='Toutes mes intentions'")
    avant = sorted(cartes())
    assert len(avant) == 7, avant

    # ---- La sauvegarde en un seul fichier : chiffrée comme le carnet ; restaurée, elle demande son code et ne double rien ----
    ouvrir('parametres', "!!document.querySelector('[data-rg-faire=\"sauver\"]')")
    p.locator('[data-rg-faire="sauver"]').click()
    attendre('!!window.__copie')
    copie = js('window.__copie')
    assert '"coffre"' in copie and not [t for t in TEXTES if t in copie], 'la sauvegarde d’un carnet fermé reste chiffrée'
    # Code oublié : rien ne peut le retrouver ; il reste à effacer le carnet, puis à restaurer une sauvegarde.
    carnet("!!document.querySelector('#do-page .do-scene')")
    geste('refermer')
    attendre("!!document.querySelector('.do-porte')")
    geste('oubli')
    feuille('Code oublié')
    assert 'aucun moyen de le retrouver' in texte('#do-feuille')
    tient('oubli', '#do-feuille')
    geste('effacer', '#do-feuille')
    feuille('Effacer tout le carnet')
    geste('tout-effacer', '#do-feuille')
    affiche('Le carnet est effacé.')
    feuille()
    attendre("location.hash==='#douas'&&!!document.querySelector('.do-bienvenue')")
    assert not brut() and dits('rappels')[-1]['l'] == []
    ouvrir('parametres', "!!document.querySelector('#rg-fichier')")
    p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
    affiche('Carnet de douas : fermé par un code (ce code te sera demandé en ouvrant le carnet)', '#rg-venu')
    p.locator('[data-rg-faire="restaurer"]').click()
    affiche('Tout est restauré.', '#rg-venu')
    carnet("!!document.querySelector('.do-bandeau')")
    assert 'Une sauvegarde de ton carnet attend.' in texte('.do-bandeau') and not cartes()
    tient('sauvegarde en attente')
    if entier:
        vue('attente')
    geste('attente')
    feuille('Le code de la sauvegarde')
    p.fill('#do-a-code', CODE)
    p.locator('#do-feuille button[type=submit]').click()
    affiche('Ce n’est pas le code de cette sauvegarde.', '#do-a-alerte', 12000)
    p.fill('#do-a-code', CODE2)
    p.locator('#do-feuille button[type=submit]').click()
    affiche('La sauvegarde a rejoint ton carnet, qui garde le même code.', 'body', 12000)
    attendre("!document.querySelector('.do-bandeau')&&document.querySelectorAll('#do-liste .do-carte').length===7")
    assert sorted(cartes()) == avant and 'coffre' in garde() and 'fermé par ton code' in texte('.do-note')
    attendre("TurathDouas.dits.filter(o=>o.op==='rappels').pop().l.length===2")
    # Restaurer encore le même fichier ne double rien. Carnet ouvert avec ce code : la sauvegarde le rejoint aussitôt.
    def restaurer():
        ouvrir('parametres', "!!document.querySelector('#rg-fichier')")
        p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
        attendre("!!document.querySelector('[data-rg-faire=\"restaurer\"]')")
        p.locator('[data-rg-faire="restaurer"]').click()
        affiche('Tout est restauré.', '#rg-venu')

    restaurer()
    assert not js("localStorage.getItem('turath.douas.attente')")
    carnet("!!document.querySelector('#do-page .do-scene')")
    geste('onglet:toutes')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===7")
    assert sorted(cartes()) == avant and not js("!!document.querySelector('.do-bandeau')")
    # Carnet refermé : elle attend, puis le rejoint à l'ouverture.
    geste('refermer')
    attendre("!!document.querySelector('.do-porte')")
    restaurer()
    assert js("!!localStorage.getItem('turath.douas.attente')")
    carnet("!!document.querySelector('.do-porte')")
    ouvrir_par(CODE2)
    attendre("!!document.querySelector('#do-page .do-scene')", 12000)
    affiche('Ta sauvegarde a rejoint le carnet.')
    assert not js("localStorage.getItem('turath.douas.attente')")
    geste('onglet:toutes')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===7")
    assert sorted(cartes()) == avant and not js("!!document.querySelector('.do-bandeau')")
    # Sans code, la sauvegarde est lisible : elle rejoint tout de suite un carnet neuf.
    js("location.hash='#douas/reglages'")
    attendre("!!document.querySelector('#do-page .do-bloc')")
    geste('code:enlever')
    feuille('Enlever le code')
    geste('sans-code', '#do-feuille')
    affiche('Le code est enlevé.', 'body', 12000)
    assert 'carnet' in garde() and T2 in brut()
    js('window.__copie=""')
    ouvrir('parametres', "!!document.querySelector('[data-rg-faire=\"sauver\"]')")
    p.locator('[data-rg-faire="sauver"]').click()
    attendre('!!window.__copie')
    claire = js('window.__copie')
    assert T2 in claire
    js("localStorage.removeItem('turath.douas.1')")
    js("localStorage.setItem('turath.prieres.1',JSON.stringify({v:1,lieu:{nom:'Dakar',cc:'SN',lat:14.6937,lon:-17.4441,zone:'Africa/Dakar',src:'ville'},su:true}))")
    p.reload()
    attendre("!!document.querySelector('#rg-fichier')")
    p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': claire.encode()}])
    affiche('Carnet de douas : 7 intentions, 1 exaucée', '#rg-venu')
    p.locator('[data-rg-faire="restaurer"]').click()
    affiche('Tout est restauré.', '#rg-venu')
    carnet("!!document.querySelector('#do-page .do-scene')")
    geste('onglet:toutes')
    attendre("document.querySelectorAll('#do-liste .do-carte').length===7")
    assert sorted(cartes()) == avant and 'carnet' in garde()

    # ---- Une ville choisie dans « Heures de prière » : le Fajr du jour est donné, l'heure du moment reste celle de la personne ----
    ouvrir('douas/reglages', "!!document.querySelector('#do-page .do-bloc')")
    geste('moment:fajr')
    feuille('Fajr')
    assert 'Aujourd’hui, le Fajr est à 06:16 (Dakar) ; il change au fil de l’année.' in texte('#do-feuille'), texte('#do-feuille')
    assert p.input_value('#do-m-heure') == '05:40'
    p.go_back()
    feuille()

    # ---- Depuis le lecteur du Coran : la note d'un verset propose d'en faire une intention ----
    ouvrir('quran/2:255', "!!document.querySelector('.q-verse.q-current [data-q=note]')")
    arabe255 = js("document.querySelector('.q-verse.q-current .q-ar').firstChild.textContent.trim()")
    p.locator('.q-verse.q-current [data-q=note]').click()
    attendre("!!document.querySelector('#q-modal .q-carnet')")
    assert js("document.querySelector('#q-modal .q-carnet').getAttribute('href')") == '#douas/ecrire/2:255'
    lisible(p, '#q-modal', 'note du Coran')
    if entier:
        vue('note-coran')
    p.locator('#q-modal .q-carnet').click()
    attendre("location.hash==='#douas'&&document.querySelector('#do-feuille')?.open&&!!document.querySelector('#do-feuille .do-verset')")
    assert texte('#do-feuille .do-ar') == ' '.join(arabe255.split()) and '(2:255)' in texte('#do-feuille figcaption')
    assert not js("!!document.querySelector('#q-modal')?.open"), 'la note du Coran s’est refermée'
    p.fill('#do-t', T1)
    p.locator('#do-feuille button[type=submit]').click()
    feuille()
    attendre("JSON.parse(localStorage.getItem('turath.douas.1')).carnet.intentions.length===9")
    assert [i for i in garde()['carnet']['intentions'] if i.get('verset') == '2:255' and i['t'] == T1]
    voir(T1)
    deja = len(dits('partager'))
    p.locator('#do-feuille [data-do^="confier:"]').click()
    attendre(f"TurathDouas.dits.filter(o=>o.op==='partager').length==={deja + 1}")
    confie = dits('partager')[-1]['texte']
    assert confie.startswith(T1) and arabe255 in confie and '(2:255)' in confie, confie
    feuille()

    # ---- Les autres thèmes, puis l'affichage agrandi ----
    for theme in THEMES:
        poser_theme(p, theme)
        geste('onglet:toutes')
        tient('thème ' + theme)
        voir(T2)
        lisible(p, '#do-feuille', 'intention, thème ' + theme)
        p.go_back()
        feuille()
        geste('ecrire')
        feuille('Écrire une intention')
        lisible(p, '#do-feuille', 'écrire, thème ' + theme)
        if entier and theme == 'lapis':
            vue('ecrire-lapis')
        p.go_back()
        feuille()
        if entier:
            vue('theme-' + theme)
        js("location.hash='#douas/reglages'")
        attendre("!!document.querySelector('#do-page .do-bloc')")
        tient('réglages, thème ' + theme)
        js("history.back()")
        attendre("location.hash==='#douas'&&!!document.querySelector('.do-scene')")
    poser_theme(p, 'ivory')
    js("localStorage.setItem('turath.affichage',JSON.stringify({zoom:1.3,contrast:false}))")
    ouvrir('affichage', "!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1.3"]').check()
    carnet()
    assert js("document.documentElement.classList.contains('lv-zoom')")
    assert not js(DEBORDE), ('agrandi', js(DEBORDE))
    geste('ecrire')
    feuille('Écrire une intention')
    boite = js("(()=>{const r=document.querySelector('#do-feuille').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})()")
    assert boite[0] >= -1 and boite[1] >= -1 and boite[2] <= boite[4] + 1 and boite[3] <= boite[5] + 1, ('feuille agrandie', boite)
    assert not js(DEBORDE), ('feuille agrandie', js(DEBORDE))
    p.go_back()
    feuille()
    geste('onglet:fajr')
    attendre("document.querySelector('.do-scene h2').textContent==='Fajr'")
    geste('recueillir')
    attendre("document.querySelector('#do-lire')?.open")
    boite = js("(()=>{const r=document.querySelector('#do-lire').getBoundingClientRect(),s=document.querySelector('.do-l-suite').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight,s.bottom]})()")
    assert boite[0] >= -1 and boite[1] >= -1 and boite[2] <= boite[4] + 1 and boite[3] <= boite[5] + 1 and boite[6] <= boite[5] + 1, ('recueillement agrandi', boite)
    assert not js(DEBORDE), ('recueillement agrandi', js(DEBORDE))
    if entier:
        vue('agrandi')
    p.go_back()
    attendre("!document.querySelector('#do-lire').open")
    pose(p)
    ouvrir('affichage', "!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1"]').check()

    # ---- Changer d'écran à l'instant où une feuille se referme ----
    # La feuille rend son pas d'historique en se refermant, et ce retour n'est pas immédiat : il ne doit pas défaire le changement
    # d'écran fait entre-temps. Ici le changement part du même instant que la fermeture, ce qu'une machine lente produit d'elle-même.
    carnet("!!document.querySelector('#do-page .do-scene')")
    geste('ecrire')
    feuille('Écrire une intention')
    assert js('(history.state||{}).douas') == 1
    js("document.querySelector('#do-feuille').addEventListener('close',()=>{location.hash='#douas/reglages'},{once:true})")
    geste('fermer', '#do-feuille')
    attendre("location.hash==='#douas/reglages'&&!!document.querySelector('#do-page .do-bloc')&&!(history.state||{}).douas")
    p.wait_for_timeout(350)
    assert js('location.hash') == '#douas/reglages' and js("!!document.querySelector('#do-page .do-bloc')"), 'le changement d’écran tient'
    p.go_back()
    attendre("location.hash==='#douas'&&!!document.querySelector('#do-page .do-scene')")
    assert not js("document.querySelector('#do-feuille').open") and not js('(history.state||{}).douas'), 'un seul retour ramène au carnet'
    # Rouverte à l'instant où elle se referme, la feuille reste ouverte, et le retour arrière la referme encore.
    geste('ecrire')
    feuille('Écrire une intention')
    js("document.querySelector('#do-feuille').addEventListener('close',()=>{document.querySelector('#do-page [data-do=ecrire]').click()},{once:true})")
    geste('fermer', '#do-feuille')
    p.wait_for_timeout(450)
    feuille('Écrire une intention')
    assert js('location.hash') == '#douas' and js('(history.state||{}).douas') == 1
    p.go_back()
    feuille()
    assert js('location.hash') == '#douas' and js("!!document.querySelector('#do-page .do-scene')")

    # ---- Le mode familial n'ouvre pas le carnet ----
    ouvrir('famille', "!!document.querySelector('input[value=quran]')")
    assert not js("!!document.querySelector('input[value=douas]')"), 'le carnet ne fait pas partie des actions du mode familial'
    for v in ('quran', 'direct', 'wirds'):
        p.locator(f'input[value={v}]').check()
    p.get_by_role('button', name='Activer le mode familial').click()
    attendre("document.querySelectorAll('.fam-tile').length===3")
    assert not js("!!document.querySelector('.do-entree')")
    js("location.hash='#douas'")
    p.wait_for_timeout(400)
    assert js('location.hash') == '#home' and not js("!!document.querySelector('#do-page')"), 'le carnet reste hors d’atteinte'
    assert not erreurs, erreurs
    p.close()
