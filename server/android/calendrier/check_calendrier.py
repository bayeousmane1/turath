"""Calendrier spirituel dans le navigateur, le jour de la maquette (jeudi 24 décembre 2026, à Dakar) : les traditions, les rappels confiés
à Android, la date réglée sur l'annonce, les dates à soi, la diaspora, la sauvegarde ; puis sans Android, où l'agenda prend le relais.
Android est joué par la page, l'heure est fixée par l'essai. Les dates à soi de l'essai sont inventées."""
import json

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme

JEUDI, DIMANCHE, MARDI = '2026-12-24T10:31:00Z', '2027-01-03T10:00:00Z', '2027-01-05T08:00:00Z'
NOM, NOM2, LIEU = 'Rencontre du quartier <b>& "amis"</b>', 'Assemblée du quartier', 'Maison des associations'
CLE = 'turath.calendrier.1'

# Android joué par la page : le pont du calendrier répond comme l'application, et garde ce qui lui est confié.
REFUS = "document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI));"
PONT = """(()=>{window.__permis=true;
 window.TurathCalendrier={dits:[],postMessage(s){const o=JSON.parse(s);this.dits.push(o);
  setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({i:o.i,ok:true,permis:window.__permis})}),0)}};
 window.TurathSave={postMessage:s=>{window.__copie=s}};
 window.TurathKamil={ops:[],postMessage(s){this.ops.push(JSON.parse(s))}};
 """ + REFUS + "})();"

# Ce qui dépasse de l'écran, s'il y a lieu (la rangée des traditions défile de côté : c'est voulu).
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#cl-page *,#cl-feuille *')].filter(e=>{if(e.closest('.cl-filtres,.cl-coins,.cl-decor,.cl-lune-soir'))return false;const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""

RAMADAN = {'id': 'c00', 'date': '2027-02-07', 'heure': '09:00', 'vers': 'evenement/ramadan', 'titre': 'Début du Ramadan dans 2 jours',
           'texte': 'mardi 9 février · date calculée, à un jour près'}
KAZU = {'id': 'c00', 'date': '2027-01-03', 'heure': '09:00', 'vers': 'evenement/kazu-rajab', 'titre': 'Kazu Rajab dans 2 jours',
        'texte': 'nuit du mardi 5 au mercredi 6 janvier · date calculée'}


def check_calendrier(browser, route, entry, width, height, capture):
    cadre = dict(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    p = browser.new_page(**cadre)
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.clock.set_fixed_time(JEUDI)
    p.add_init_script(PONT)
    js, entier = p.evaluate, width == 393
    def vue(n):
        js("document.querySelector('#status').textContent=''")      # le message du geste d'avant n'a pas à couvrir la capture
        capture(p, f'cl-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    garde = lambda: js(f"JSON.parse(localStorage.getItem('{CLE}'))")
    dits = lambda: js('TurathCalendrier.dits')
    rangees = lambda: js("[...document.querySelectorAll('#cl-page .cl-rangee .cl-quoi strong')].map(x=>x.textContent)")
    rangee = lambda nom: p.locator('#cl-page .cl-rangee', has=p.locator('.cl-quoi strong', has_text=nom)).first

    def attendre(condition, delai=6000):
        patienter(p, condition, delai)

    def affiche(mots, ou='body', delai=6000):
        attendre(f"(document.querySelector({json.dumps(ou)})?.innerText||'').includes({json.dumps(mots)})", delai)

    def geste(k, dans='#cl-page', n=0):
        b = p.locator(f'{dans} [data-cl={json.dumps(k)}]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def feuille(titre=None):
        attendre(f"!!document.querySelector('#cl-feuille')?.open==={json.dumps(titre is not None)}")
        if titre:
            attendre(f"document.querySelector('#cl-feuille h2')?.textContent==={json.dumps(titre)}")
        else:
            pose(p)

    def tient(ou, racine='#cl-page'):
        assert not erreurs, (ou, erreurs)
        assert not js('window.__refus||null'), (ou, js('window.__refus'))
        trop = js(DEBORDE)
        assert not trop, (ou, trop)
        lisible(p, racine, ou)
        assert not js("document.querySelectorAll('#cl-page [style],#cl-feuille [style]').length"), (ou, 'un style posé dans la page')

    def ouvrir(fragment, pret="!!document.querySelector('main')?.children.length"):
        p.goto(entry + '#' + fragment)
        attendre(pret)

    def aller(fragment, pret):
        js(f"location.hash={json.dumps('#' + fragment)}")
        attendre(f"location.hash==={json.dumps('#' + fragment)}&&" + pret)

    def relancer(fragment, pret):
        p.goto('about:blank')
        p.goto(entry + '#' + fragment)
        attendre(pret)
        attendre('TurathCalendrier.dits.length>0')
        return dits()[-1]

    calendrier = lambda: aller('calendrier', "!!document.querySelector('#cl-page .cl-lunaison')")
    reglages = lambda: aller('calendrier/rappels', "!!document.querySelector('#cl-page .cl-delai')")

    def confie(n):
        """Attend que la page ait confié une nouvelle liste à Android, et la rend."""
        attendre(f'TurathCalendrier.dits.length>{n}')
        return dits()[-1]

    # ---- L'accueil : la date de l'hégire du jour, et la liste des rappels confiée à Android dès l'ouverture ----
    ouvrir('home', "!!document.querySelector('.cl-accueil')")
    assert texte('.cl-accueil .cl-date') == '14Rajab'
    assert [texte('.cl-a-mots ' + x) for x in ('em', 'strong', 'small')] == ['Calendrier spirituel', 'Jeudi 14 Rajab 1448', 'Début du Ramadan, dans 47 jours']
    assert not js("!!document.querySelector('.cl-bandeau')"), 'rien n’approche : pas de bandeau'
    assert [texte('.t-day .cl-jour ' + x) for x in ('time', 'span')] == ['jeudi 24 décembre', '14 Rajab 1448'] and js("document.querySelector('.cl-jour').getAttribute('href')") == '#calendrier'
    lisible(p, '.t-day', 'date du jour')
    d = confie(0)
    assert d['op'] == 'rappels' and d['demande'] is False, d
    assert d['l'][0] == RAMADAN and all(x['date'] > '2026-12-24' for x in d['l']) and len(d['l']) == 9, d['l']
    assert js("document.querySelector('#main-nav a[href=\"#calendrier\"]').textContent") == 'Calendrier spirituel'
    lisible(p, '.cl-accueil', 'accueil')
    if entier:
        capture(p, 'cl-accueil-393')
        js("document.querySelector('.cl-accueil').scrollIntoView({block:'center'})")
        capture(p, 'cl-entree-393')
    p.locator('.cl-accueil').click()
    attendre("location.hash==='#calendrier'&&!!document.querySelector('#cl-page .cl-lunaison')")

    # ---- Le calendrier, au premier passage : une seule tradition, et l'invitation à choisir les siennes ----
    assert texte('.cl-tete h1') == 'Calendrier spirituel' and texte('.cl-tete p') == '14 Rajab 1448 · Calendrier lunaire'
    assert js("[...document.querySelectorAll('.cl-filtres button')].map(x=>x.textContent+(x.getAttribute('aria-selected')==='true'?'*':''))") == \
        ['Tous*', 'Islam', 'Mouride', 'Tidiane', 'Layène', 'Qadiriyya']
    assert texte('.cl-invite p strong') == 'Quelles traditions suis-tu ?'
    assert texte('.cl-phare .cl-rang') == 'Prochain temps fort · Islam' and texte('.cl-phare .cl-nom') == 'Début du Ramadan'
    assert texte('.cl-phare .cl-pilules b') == 'Dans 47 jours' and 'Rappel J-2' in texte('.cl-phare .cl-pilules i')
    assert texte('.cl-phare .cl-sure') == 'Date calculée, à un jour près · l’annonce fait foi'
    # Cette ligne reste entre les coins dorés de la carte, à toutes les largeurs de téléphone.
    if width <= 420:
        for l in range(330, 421, 10):
            p.set_viewport_size(dict(width=l, height=height))
            touche = js("""(()=>{const g=document.createRange();g.selectNodeContents(document.querySelector('.cl-phare .cl-sure'));return [...document.querySelectorAll('.cl-phare .cl-coins svg')].map(e=>e.getBoundingClientRect())
              .some(c=>[...g.getClientRects()].some(r=>r.left<c.right-1&&r.right>c.left+1&&r.top<c.bottom&&r.bottom>c.top))})()""")
            assert not touche, ('la date calculée touche un coin doré', l)
        p.set_viewport_size(dict(width=width, height=height))
    # La liste reste complète et dans l'ordre du temps : ce que les autres traditions fêtent d'ici là s'y lit, cloche éteinte.
    assert rangees()[:4] == ['Kazu Rajab', 'Appel des Layènes', 'Début du Ramadan', 'Nuit du 27 Ramadan'], rangees()
    assert rangees()[-2:] == ['Magal de Porokhane', 'Ziarra générale de Tivaouane'] and len(rangees()) == 14
    assert js("[...document.querySelectorAll('.cl-an')].map(x=>x.textContent)") == ['Année 1449 de l’hégire', 'Annoncées chaque année']
    assert rangee('Kazu Rajab').locator('.cl-cloche').get_attribute('aria-pressed') == 'false'
    assert rangee('Début du Ramadan').locator('.cl-cloche').get_attribute('aria-pressed') == 'true'
    assert texte('.cl-s-tete p') == 'Rajab 1448'
    assert js("[...document.querySelectorAll('.cl-jours .cl-case')].map(x=>x.querySelector('b').textContent+x.querySelector('small').textContent+(x.matches('[aria-current=date]')?'*':''))") == \
        ['11Lun', '12Mar', '13Mer', '14Jeu*', '15Ven', '16Sam', '17Dim']
    tient('calendrier au premier passage')
    vue('premier')
    geste('invite-non')
    attendre("!document.querySelector('.cl-invite')")

    # ---- Mes rappels : choisir ses traditions ; Android pose alors sa question, et la liste confiée suit ----
    geste_lien = p.locator('#cl-page a.cl-or')
    assert geste_lien.get_attribute('aria-label') == 'Mes rappels'
    geste_lien.click()
    attendre("location.hash==='#calendrier/rappels'&&!!document.querySelector('#cl-page .cl-delai')")
    assert texte('.cl-tete h1') == 'Mes rappels' and texte('.cl-tete p') == 'Choisis librement tes traditions'
    assert js("[...document.querySelectorAll('.cl-traditions .cl-bascule')].map(x=>x.getAttribute('aria-checked'))") == ['true', 'false', 'false', 'false', 'false']
    assert js("[...document.querySelectorAll('.cl-delais button')].map(x=>x.textContent.trim()+(x.getAttribute('aria-pressed')==='true'?'*':''))") == ['7 jours avant', '2 jours avant*', 'Jour J']
    assert texte('#cl-bilan') == '1 tradition active · Rappel 2 jours avant à 09:00'
    assert texte('#cl-prochain') == 'Prochain rappel : dimanche 7 février à 09:00 · Début du Ramadan dans 2 jours'
    n = len(dits())
    geste('tradition:mouride')
    d = confie(n)
    assert d['demande'] is True and d['l'][0] == KAZU, d
    n = len(dits())
    geste('tradition:tidiane')
    d = confie(n)
    assert [x['vers'] for x in d['l'][:2]] == ['evenement/kazu-rajab', 'evenement/ramadan']
    assert 'evenement/gamou-tivaouane' in [x['vers'] for x in d['l']] and 'evenement/gamou' not in [x['vers'] for x in d['l']], 'la nuit du Mawlid n’est rappelée qu’une fois'
    attendre("document.querySelector('#cl-bilan').textContent==='3 traditions actives · Rappel 2 jours avant à 09:00'")
    assert texte('#cl-prochain') == 'Prochain rappel : dimanche 3 janvier à 09:00 · Kazu Rajab dans 2 jours'
    assert garde()['traditions'] == {'islam': True, 'mouride': True, 'tidiane': True}
    assert 'Les rappels sonnent même application fermée.' in texte('#cl-page')
    tient('mes rappels')
    vue('rappels')

    # Les délais : plusieurs à la fois, jamais aucun ; l'heure ; tout repart aussitôt vers Android.
    n = len(dits())
    geste('delai:7')
    d = confie(n)
    assert [x['date'] for x in d['l'][:2]] == ['2026-12-29', '2027-01-03'] and d['l'][0]['titre'] == 'Kazu Rajab dans 7 jours'
    geste('delai:0')
    attendre("document.querySelector('#cl-bilan').textContent==='3 traditions actives · Rappel 7 jours avant, 2 jours avant et le jour même à 09:00'")
    geste('delai:7')
    geste('delai:2')
    attendre("document.querySelector('#cl-bilan').textContent==='3 traditions actives · Rappel le jour même à 09:00'")
    n = len(dits())
    geste('delai:0')
    affiche('Garde au moins un délai.')
    assert garde()['delais'] == [0] and len(dits()) == n, 'le dernier délai reste'
    geste('delai:2')
    geste('delai:0')
    attendre("document.querySelector('#cl-bilan').textContent==='3 traditions actives · Rappel 2 jours avant à 09:00'")
    n = len(dits())
    p.fill('#cl-heure', '06:30')
    p.locator('#cl-heure').dispatch_event('change')
    d = confie(n)
    assert d['l'][0] == {**KAZU, 'heure': '06:30'} and texte('#cl-bilan').endswith('à 06:30') and texte('#cl-prochain').startswith('Prochain rappel : dimanche 3 janvier à 06:30')
    p.fill('#cl-heure', '09:00')
    p.locator('#cl-heure').dispatch_event('change')
    attendre("document.querySelector('#cl-bilan').textContent.endsWith('09:00')")

    # Les notifications coupées dans le téléphone : la page le dit, sans rien cacher de ce qui est réglé.
    js('window.__permis=false')
    n = len(dits())
    geste('tradition:layene')
    confie(n)
    affiche('les notifications de TURÂTH sont coupées')
    attendre("!!document.querySelector('.cl-alerte')")
    assert 'aucun rappel ne sonnera' in texte('.cl-alerte')
    tient('notifications coupées')
    # Le calendrier non plus ne promet rien : la carte, la page et la fiche d'une date le disent, et la fiche a le bouton qui les autorise.
    calendrier()
    assert 'Rappel à autoriser' in texte('.cl-phare .cl-pilules i') and 'aucun rappel ne sonnera' in texte('#cl-page .cl-alerte')
    assert not js("!!document.querySelector('#cl-page .cl-oui')"), 'une cloche allumée alors que rien ne sonnera'
    tient('calendrier, notifications coupées')
    geste('voir:ramadan')
    feuille('Début du Ramadan')
    assert 'aucun rappel ne sonnera' in texte('#cl-feuille .cl-alerte')
    tient('fiche, notifications coupées', '#cl-feuille')
    js('window.__permis=true')
    n = len(dits())
    geste('autoriser', '#cl-feuille')
    assert confie(n)['demande'] is True
    attendre("!document.querySelector('.cl-alerte')&&document.querySelector('#cl-feuille').open&&!!document.querySelector('#cl-page .cl-phare .cl-oui')")
    geste('fermer', '#cl-feuille')
    feuille()
    assert 'Rappel J-2' in texte('.cl-phare .cl-pilules i')
    js('window.__permis=false')
    reglages()
    geste('tradition:layene')
    attendre("!!document.querySelector('.cl-alerte')")
    geste('tradition:layene')
    attendre(f"JSON.parse(localStorage.getItem('{CLE}')).traditions.layene===true")
    js('window.__permis=true')
    n = len(dits())
    geste('autoriser')
    assert confie(n)['demande'] is True
    attendre("!document.querySelector('.cl-alerte')")
    geste('tradition:layene')
    attendre(f"!JSON.parse(localStorage.getItem('{CLE}')).traditions.layene")

    # ---- Le calendrier de la maquette : Kazu Rajab dans douze jours ----
    calendrier()
    assert texte('.cl-phare .cl-rang') == 'Prochain temps fort · Mouride' and texte('.cl-phare .cl-nom') == 'Kazu Rajab'
    assert texte('.cl-phare .cl-ou') == 'Nuit du 27 Rajab · Naissance de Serigne Fallou Mbacké'
    assert texte('.cl-phare .cl-quand') == 'Nuit du mardi 5 au mercredi 6 janvier 2027' and texte('.cl-phare .cl-pilules b') == 'Dans 12 jours'
    assert rangees()[:3] == ['Appel des Layènes', 'Début du Ramadan', 'Nuit du 27 Ramadan'], 'le temps fort de la carte ouvre la liste : il n’y est pas répété'
    assert 'Sam. 9 et dim. 10 janv. 2027' in texte('.cl-rangee .cl-greg') and 'dans 16 jours' in texte('.cl-rangee .cl-greg')
    assert 'Tradition Layène · Préparer une Séance →' == texte('.cl-rangee .cl-quoi small')
    assert 'à un jour près' in rangee('Début du Ramadan').locator('.cl-greg').text_content()
    assert 'Gamou de Tivaouane et de Médina Baye' in rangees() and 'Mawlid (Gamou)' not in rangees()
    assert not js("!!document.querySelector('.cl-invite')")
    tient('calendrier')
    vue('calendrier')

    # Une tradition seule ; puis tout.
    geste('filtre:tidiane')
    attendre("document.querySelector('.cl-filtres [aria-selected=true]').textContent==='Tidiane'")
    assert texte('.cl-phare .cl-nom') == 'Gamou de Tivaouane et de Médina Baye' and rangees() == ['Ziarra générale de Tivaouane']
    geste('filtre:layene')
    attendre("document.querySelector('.cl-phare .cl-nom').textContent==='Appel des Layènes'")
    assert 'Sans rappel' in texte('.cl-phare .cl-pilules i') and rangees() == []
    geste('filtre:tous')
    attendre("document.querySelectorAll('#cl-page .cl-rangee').length===13")

    # ---- Le mois lunaire entier, et le jour que l'on touche ----
    geste('mode')
    attendre("document.querySelectorAll('.cl-mois .cl-case').length===30")
    assert texte('.cl-s-tete h2') == 'Rajab 1448' and texte('.cl-s-tete p') == 'du 11 décembre 2026 au 9 janvier 2027'
    assert js("document.querySelector('.cl-mois [aria-current=date] b').textContent") == '14'
    assert js("[...document.querySelectorAll('.cl-mois .cl-fete b')].map(x=>x.textContent)") == ['26', '27', '30']
    assert js("[...document.querySelectorAll('.cl-mois>li')].findIndex(x=>!x.matches('.cl-creux'))") == 4, 'le mois commence un vendredi'
    tient('mois')
    vue('mois')
    geste('apres')
    attendre("document.querySelector('.cl-s-tete h2').textContent==='Chaabane 1448'")
    assert texte('.cl-s-tete p') == 'du 10 janvier au 8 février 2027' and js("[...document.querySelectorAll('.cl-mois .cl-fete b')].map(x=>x.textContent)") == ['1']
    geste('auj')
    attendre("document.querySelector('.cl-s-tete h2').textContent==='Rajab 1448'")
    geste('jour:20814')                                                   # un jour sans temps fort : dimanche 27 décembre 2026
    feuille('Dimanche 27 décembre 2026')
    assert texte('.cl-j-heg') == '17 Rajab 1448' and texte('.cl-j-ecart') == 'Dans 3 jours'
    assert 'commence la veille, au coucher du soleil' in texte('#cl-feuille')
    tient('un jour', '#cl-feuille')
    geste('fermer', '#cl-feuille')
    feuille()
    geste('jour:20824')                                                   # la nuit du Kazu Rajab : sa fiche s'ouvre aussitôt
    feuille('Kazu Rajab')
    geste('fermer', '#cl-feuille')
    feuille()
    geste('mode')
    attendre("!!document.querySelector('.cl-jours')")
    geste('apres')
    geste('apres')
    attendre("document.querySelector('.cl-jours .cl-case b').textContent==='25'")
    assert texte('.cl-s-tete p') == 'Rajab – Chaabane 1448' and js("[...document.querySelectorAll('.cl-jours .cl-fete b')].map(x=>x.textContent)") == ['26', '27', '30', '1']
    geste('apres')
    attendre("document.querySelector('.cl-s-tete p').textContent==='Chaabane 1448'")
    geste('auj')
    attendre("!!document.querySelector('.cl-jours [aria-current=date]')")

    # ---- La fiche d'un temps fort : la date, d'où elle vient, le rappel, les outils, les années suivantes ----
    p.locator('.cl-phare').click()
    feuille('Kazu Rajab')
    assert texte('.cl-f-tr') == 'Tradition Mouride · Touba' and texte('.cl-f-quand') == 'Nuit du mardi 5 au mercredi 6 janvier 2027'
    assert texte('.cl-f-heg') == 'Nuit du 27 Rajab 1448' and texte('.cl-f-dans') == 'Dans 12 jours'
    assert texte('.cl-origine') == 'Date calculée d’après le croissant visible au Sénégal. L’annonce fait foi.'
    assert 'naissance de Serigne Fallou Mbacké' in texte('.cl-f-note')
    assert js("[...document.querySelectorAll('#cl-feuille .cl-outil')].map(x=>x.getAttribute('href'))")[:3] == ['#dollu', '#kamil', '#seance']
    assert not js("!!document.querySelector('#cl-feuille .cl-outil[href=\"#prieres/ramadan\"]')"), 'le tableau du Ramadan ne vient qu’avec le Ramadan'
    assert js("[...document.querySelectorAll('.cl-suite b')].map(x=>x.textContent)") == ['1449', '1450']
    assert texte('.cl-f-cloche small') == '2 jours avant à 09:00' and p.locator('#cl-feuille .cl-bascule').get_attribute('aria-checked') == 'true'
    tient('fiche', '#cl-feuille')
    vue('fiche')
    # La cloche d'un seul temps fort, dans un sens puis dans l'autre.
    n = len(dits())
    geste('cloche:kazu-rajab', '#cl-feuille')
    d = confie(n)
    assert d['l'][0]['vers'] == 'evenement/ramadan' and garde()['cloches'] == {'kazu-rajab': False}
    attendre("document.querySelector('#cl-feuille .cl-bascule').getAttribute('aria-checked')==='false'")
    affiche('Plus de rappel pour Kazu Rajab.')
    n = len(dits())
    geste('cloche:kazu-rajab', '#cl-feuille')
    d = confie(n)
    assert d['demande'] is True and d['l'][0] == KAZU and garde()['cloches'] == {}
    affiche('Rappel en route pour Kazu Rajab : 2 jours avant à 09:00.')
    # Partager la date : le texte seul, par le partage du téléphone.
    geste('partager:kazu-rajab', '#cl-feuille')
    attendre('TurathKamil.ops.some(o=>o.op==="partager")')
    assert js('TurathKamil.ops.filter(o=>o.op==="partager")') == [{'op': 'partager', 'i': 0, 'texte': 'Kazu Rajab\nNuit du mardi 5 au mercredi 6 janvier 2027 (nuit du 27 Rajab 1448)\nDate calculée : l’annonce fait foi.\n— TURÂTH'}]
    assert not js("!!document.querySelector('#cl-feuille [data-cl^=\"agenda\"]')"), 'sous Android, les rappels sonnent : pas de fichier d’agenda'
    # Le bouton Retour d'Android referme la fiche et laisse le calendrier.
    p.go_back()
    feuille()
    assert js('location.hash') == '#calendrier' and js("!!document.querySelector('#cl-page .cl-phare')")

    # ---- Une autre date est annoncée : tout le mois suit, et les rappels avec lui ----
    rangee('Début du Ramadan').locator('.cl-ligne').click()
    feuille('Début du Ramadan')
    assert texte('.cl-origine') == 'Date calculée, à un jour près : ce soir-là, le croissant sera difficile à voir. Ce sera peut-être le lundi 8 février. L’annonce fait foi.'
    geste('annonce:ramadan', '#cl-feuille')
    feuille('La date annoncée')
    assert js("[...document.querySelectorAll('.cl-choix .cl-option')].map(x=>x.querySelector('strong').textContent+(x.getAttribute('aria-checked')==='true'?'*':''))") == \
        ['Dimanche 7 février 2027', 'Lundi 8 février 2027', 'Mardi 9 février 2027*', 'Mercredi 10 février 2027', 'Jeudi 11 février 2027']
    tient('date annoncée', '#cl-feuille')
    if entier:
        vue('annonce')
    n = len(dits())
    geste('regle:ramadan:-1', '#cl-feuille')
    feuille('Début du Ramadan')
    d = confie(n)
    assert [x for x in d['l'] if x['vers'] == 'evenement/ramadan'][0] == {'id': 'c01', 'date': '2027-02-06', 'heure': '09:00', 'vers': 'evenement/ramadan',
                                                                           'titre': 'Début du Ramadan dans 2 jours', 'texte': 'lundi 8 février'}
    assert texte('.cl-f-quand') == 'Lundi 8 février 2027' and texte('.cl-origine') == 'Date réglée sur l’annonce que tu suis.'
    assert garde()['lune'] == {'sn': {'17384': -1}, 'uq': {}}
    affiche('tout le mois de Ramadan suit cette annonce')
    geste('fermer', '#cl-feuille')
    feuille()
    # La nuit du 27 et la Korité ont suivi : la Korité, elle, dépend du croissant suivant.
    assert 'Lun. 8 févr. 2027' in rangee('Début du Ramadan').locator('.cl-greg').text_content()
    assert 'Nuit du ven. 5 au sam. 6 mars 2027' in rangee('Nuit du 27 Ramadan').locator('.cl-greg').text_content()
    assert 'Mer. 10 mars 2027' in rangee('Korité').locator('.cl-greg').text_content()
    # Dans « Mes rappels », le même mois se lit réglé, et revient au calcul d'un geste.
    reglages()
    geste('lune-mois:1')
    geste('lune-mois:1')
    attendre("document.querySelector('.cl-mois-vu strong').textContent==='Ramadan 1448'")
    assert texte('.cl-mois-vu p span') == 'Ramadan 1448 commence le lundi 8 février 2027' and texte('.cl-mois-vu p small') == 'Réglé sur l’annonce · calcul : mardi 9 février'
    assert texte('#cl-ecart') == '−1 j'
    geste('lune:1')
    attendre("document.querySelector('#cl-ecart').textContent==='0 j'")
    assert garde()['lune']['sn'] == {'17384': 0} and 'Réglé sur l’annonce' in texte('.cl-mois-vu p')
    n = len(dits())
    geste('lune-calcul')
    confie(n)
    attendre("!document.querySelector('[data-cl=\"lune-calcul\"]')")
    assert garde()['lune'] == {'sn': {}, 'uq': {}} and 'Calcul à un jour près : peut-être le lundi 8 février' in texte('.cl-mois-vu p')
    for _ in range(2):
        geste('lune:1')
    attendre("document.querySelector('#cl-ecart').textContent==='+2 j'")
    assert js("document.querySelector('[data-cl=\"lune:1\"]').disabled"), 'deux jours d’écart au plus'
    geste('lune-calcul')
    attendre("document.querySelector('#cl-ecart').textContent==='0 j'")
    geste('lune-mois:-1')
    geste('lune-mois:-1')
    attendre("document.querySelector('.cl-mois-vu strong').textContent==='Rajab 1448'")
    assert 'a commencé le vendredi 11 décembre' in texte('.cl-mois-vu p')

    # ---- Une date à moi : chaque année de l'hégire, ou un jour précis ----
    geste('perso')
    feuille('Ajouter une date à moi')
    assert p.input_value('#cl-p-jour') == '14' and p.input_value('#cl-p-mois') == '7', 'par défaut, la date du jour'
    p.locator('#cl-feuille button[type=submit]').click()
    assert js("document.querySelector('#cl-feuille').open") and not garde()['perso'], 'sans nom, rien n’est enregistré'
    p.fill('#cl-p-nom', NOM)
    p.fill('#cl-p-lieu', LIEU)
    p.select_option('#cl-p-jour', '20')
    geste('p-forme:nuit', '#cl-feuille')
    assert p.input_value('#cl-p-nom') == NOM and p.input_value('#cl-p-jour') == '20', 'ce qui est saisi reste pendant les choix'
    tient('date à moi', '#cl-feuille')
    if entier:
        vue('perso')
    n = len(dits())
    p.locator('#cl-feuille button[type=submit]').click()
    feuille(NOM)
    d = confie(n)
    moi = garde()['perso'][0]
    assert moi['nom'] == NOM and moi['lieu'] == LIEU and moi['mois'] == 7 and moi['jour'] == 20 and moi['forme'] == 'nuit', moi
    assert d['demande'] is True and d['l'][0] == {'id': 'c00', 'date': '2026-12-27', 'heure': '09:00', 'vers': 'evenement/' + moi['id'],
                                                 'titre': NOM + ' dans 2 jours', 'texte': 'nuit du mardi 29 au mercredi 30 décembre · date calculée'}
    assert texte('.cl-f-tr') == 'Mes dates · ' + LIEU and texte('.cl-f-quand') == 'Nuit du mardi 29 au mercredi 30 décembre 2026'
    assert texte('.cl-origine') == 'Date calculée d’après le croissant visible au Sénégal. L’annonce fait foi.'
    assert js("!!document.querySelector('#cl-feuille [data-cl^=\"annonce\"]')"), 'posée sur l’hégire, elle suit le mois que l’on règle'
    assert js("document.querySelector('#cl-feuille h2').children.length") == 0, 'le nom reste du texte'
    tient('fiche d’une date à moi', '#cl-feuille')
    # La modifier : un jour précis, une seule fois.
    geste('perso:' + moi['id'], '#cl-feuille')
    feuille('Modifier ma date')
    assert p.input_value('#cl-p-nom') == NOM
    p.fill('#cl-p-nom', NOM2)
    geste('p-mode:jour', '#cl-feuille')
    p.fill('#cl-p-date', '2027-01-16')
    geste('p-forme:jour', '#cl-feuille')
    p.locator('#cl-feuille button[type=submit]').click()
    feuille(NOM2)
    assert texte('.cl-f-quand') == 'Samedi 16 janvier 2027' and len(garde()['perso']) == 1 and garde()['perso'][0]['date'] == '2027-01-16'
    assert texte('.cl-origine') == 'Date que tu as notée.' and not js("!!document.querySelector('#cl-feuille [data-cl^=\"annonce\"]')")
    assert not js("!!document.querySelector('.cl-suite')"), 'un jour précis n’a pas d’années suivantes'
    geste('fermer', '#cl-feuille')
    feuille()
    assert texte('.cl-miennes') == NOM2 + 'Sam. 16 janv. 2027' and '1 date notée' in texte('.cl-traditions')
    calendrier()
    assert 'Mes dates' in js("[...document.querySelectorAll('.cl-filtres button')].map(x=>x.textContent)")
    geste('filtre:perso')
    attendre(f"document.querySelector('.cl-phare .cl-nom')?.textContent==={json.dumps(NOM2)}")
    assert texte('.cl-phare .cl-rang') == 'Prochain temps fort · Mes dates' and rangees() == []
    # La supprimer : le filtre « Mes dates » disparaît avec elle.
    p.locator('.cl-phare').click()
    feuille(NOM2)
    n = len(dits())
    geste('perso-oter:' + moi['id'], '#cl-feuille')
    feuille()
    assert confie(n)['l'][0] == KAZU and garde()['perso'] == [] and garde()['filtre'] == 'tous'
    attendre("document.querySelector('.cl-phare .cl-nom').textContent==='Kazu Rajab'")
    assert 'Mes dates' not in js("[...document.querySelectorAll('.cl-filtres button')].map(x=>x.textContent)")

    # ---- Une date annoncée chaque année : on la note quand elle est connue ----
    rangee('Magal de Porokhane').locator('.cl-ligne').click()
    feuille('Magal de Porokhane')
    assert texte('.cl-f-quand') == 'Date annoncée chaque année' and not js("!!document.querySelector('#cl-feuille .cl-bascule')")
    p.fill('#cl-annoncee', '2027-03-18')
    n = len(dits())
    p.locator('#cl-feuille .cl-noter button[type=submit]').click()
    d = confie(n)
    assert {'date': '2027-03-16', 'vers': 'evenement/porokhane', 'titre': 'Magal de Porokhane dans 2 jours', 'texte': 'jeudi 18 mars'}.items() <= \
        [x for x in d['l'] if x['vers'] == 'evenement/porokhane'][0].items()
    attendre("document.querySelector('.cl-f-quand').textContent==='Jeudi 18 mars 2027'")
    assert texte('.cl-origine') == 'Date annoncée, que tu as notée.' and garde()['dates'] == {'porokhane': '2027-03-18'}
    geste('fermer', '#cl-feuille')
    feuille()
    assert rangees().index('Magal de Porokhane') < rangees().index('Jour d’Arafat'), 'notée, elle prend sa place dans l’ordre du temps'
    rangee('Magal de Porokhane').locator('.cl-ligne').click()
    feuille('Magal de Porokhane')
    geste('oublier:porokhane', '#cl-feuille')
    attendre("document.querySelector('.cl-f-quand').textContent==='Date annoncée chaque année'")
    assert garde()['dates'] == {}
    geste('fermer', '#cl-feuille')
    feuille()

    # ---- Hors du Sénégal : les fêtes islamiques suivent l'Arabie saoudite, les confréries restent à la date du pays ----
    reglages()
    geste('ailleurs')
    affiche('Les fêtes islamiques suivent maintenant le calendrier d’Arabie saoudite.')
    calendrier()
    assert texte('.cl-tete p') == '15 Rajab 1448 · Calendrier lunaire' and texte('.cl-phare .cl-quand') == 'Nuit du mardi 5 au mercredi 6 janvier 2027'
    assert 'Mar. 9 mars 2027' in rangee('Korité').locator('.cl-greg').text_content()
    rangee('Korité').locator('.cl-ligne').click()
    feuille('Korité (Aïd al-Fitr)')
    assert texte('.cl-origine') == 'Date du calendrier d’Arabie saoudite. L’annonce de ta mosquée fait foi. Au Sénégal : mercredi 10 mars 2027.'
    geste('fermer', '#cl-feuille')
    feuille()
    reglages()
    geste('ailleurs')
    affiche('Toutes les dates suivent de nouveau le croissant du Sénégal.')
    assert garde()['ailleurs'] is False

    # ---- D'où viennent ces dates ? ----
    geste('comment')
    feuille('D’où viennent ces dates ?')
    assert 'retrouve 25 des 28 débuts de mois annoncés' in texte('.cl-comment') and 'L’annonce fait foi' in texte('.cl-comment')
    tient('explication', '#cl-feuille')
    geste('fermer', '#cl-feuille')
    feuille()

    # ---- Les trois thèmes ----
    for theme in THEMES:
        poser_theme(p, theme)
        calendrier()
        tient('calendrier, thème ' + theme)
        if entier and theme == 'emerald':
            vue('sombre')
        p.locator('.cl-phare').click()
        feuille('Kazu Rajab')
        lisible(p, '#cl-feuille', 'fiche, thème ' + theme)
        geste('fermer', '#cl-feuille')
        feuille()
        reglages()
        tient('mes rappels, thème ' + theme)
    js("window.__t&&__t.disconnect()")

    # ---- La recherche générale et le lien d'un rappel touché ----
    aller('trouver', "!!document.querySelector('#t-query')")
    p.fill('#t-query', 'magal')
    affiche('Grand Magal de Touba', '#t-out')
    assert js("[...document.querySelectorAll('#t-out a[href^=\"#calendrier/evenement/\"]')].map(x=>x.getAttribute('href'))") == ['#calendrier/evenement/magal', '#calendrier/evenement/porokhane']
    p.locator('#t-out a[href="#calendrier/evenement/magal"]').click()
    feuille('Grand Magal de Touba')
    assert js('location.hash') == '#calendrier' and texte('.cl-f-quand') == 'Vendredi 23 juillet 2027'
    assert js("[...document.querySelectorAll('.cl-suite li')].map(x=>x.textContent)") == ['1450Mercredi 12 juillet 2028à un jour près', '1451Dimanche 1er juillet 2029']
    geste('fermer', '#cl-feuille')
    feuille()
    ouvrir('calendrier/evenement/inconnu', "location.hash==='#calendrier'&&!!document.querySelector('#cl-page .cl-phare')")
    assert not js("document.querySelector('#cl-feuille')?.open") and not erreurs, 'un lien inconnu ouvre le calendrier, sans plus'

    # ---- La sauvegarde en un seul fichier : sur un appareil neuf, elle rend les traditions et les réglages ----
    js(f"localStorage.setItem('{CLE}',JSON.stringify({{...JSON.parse(localStorage.getItem('{CLE}')),delais:[7,2],heure:'06:30',perso:[{{id:'pessai01',nom:{json.dumps(NOM2)},lieu:'',mois:9,jour:15,forme:'jour'}}]}}))")
    relancer('parametres', "!!document.querySelector('[data-rg-faire=\"sauver\"]')")
    p.locator('[data-rg-faire="sauver"]').click()
    attendre('!!window.__copie')
    copie = js('window.__copie')
    part = json.loads(copie)
    assert NOM2 in copie and '"mouride":true' in copie.replace(' ', ''), 'le calendrier est dans la sauvegarde'
    js(f"localStorage.removeItem('{CLE}')")
    assert relancer('parametres', "!!document.querySelector('#rg-fichier')")['l'][0] == RAMADAN, 'appareil neuf : les fêtes islamiques seules'
    p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
    affiche('Calendrier : 3 traditions, 1 date à toi', '#rg-venu')
    n = len(dits())
    p.locator('[data-rg-faire="restaurer"]').click()
    affiche('Tout est restauré.', '#rg-venu')
    d = confie(n)
    rendu = garde()
    assert rendu['traditions'] == {'islam': True, 'mouride': True, 'tidiane': True} and rendu['delais'] == [7, 2] and rendu['heure'] == '06:30' and rendu['perso'][0]['nom'] == NOM2
    assert d['l'][0] == {**KAZU, 'date': '2026-12-29', 'heure': '06:30', 'titre': 'Kazu Rajab dans 7 jours'}, 'les rappels repartent aussitôt vers Android'
    assert isinstance(part, dict)
    p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
    affiche('Calendrier : 3 traditions, 1 date à toi', '#rg-venu')
    p.locator('[data-rg-faire="restaurer"]').click()
    affiche('Tout est restauré.', '#rg-venu')
    assert len(garde()['perso']) == 1, 'restaurer deux fois ne double rien'

    # ---- Le temps passe : deux jours avant, puis le soir même, l'accueil le dit en premier ----
    js(f"localStorage.setItem('{CLE}',JSON.stringify({{v:1,traditions:{{islam:true,mouride:true,tidiane:true}},delais:[2],heure:'09:00'}}))")
    p.clock.set_fixed_time(DIMANCHE)
    assert relancer('home', "!!document.querySelector('.cl-bandeau')")['l'][0]['vers'] == 'evenement/ramadan', 'le rappel du jour est passé : la liste avance'
    assert texte('.cl-bandeau strong') == 'Kazu Rajab, dans 2 jours' and texte('.cl-bandeau small') == 'Nuit du mardi 5 au mercredi 6 janvier'
    assert texte('.cl-a-mots strong') == 'Dimanche 24 Rajab 1448' and texte('.cl-a-mots small') == 'Kazu Rajab, dans 2 jours'
    lisible(p, '.cl-bandeau', 'bandeau')
    assert texte('.t-day .cl-jour span') == '24 Rajab 1448'
    if entier:
        capture(p, 'cl-bandeau-393')
    p.locator('.cl-bandeau').click()
    feuille('Kazu Rajab')
    assert js('location.hash') == '#calendrier' and texte('.cl-f-dans') == 'Dans 2 jours'
    geste('fermer', '#cl-feuille')
    feuille()
    p.clock.set_fixed_time(MARDI)
    relancer('home', "!!document.querySelector('.cl-bandeau')")
    assert texte('.cl-bandeau strong') == 'Kazu Rajab, c’est ce soir'
    aller('calendrier', "!!document.querySelector('#cl-page .cl-phare')")
    assert texte('.cl-phare .cl-pilules b') == 'Ce soir' and texte('.cl-tete p') == '26 Rajab 1448 · Calendrier lunaire'
    assert js("[...document.querySelectorAll('.cl-jours .cl-fete b')].map(x=>x.textContent)") == ['26', '27', '30', '1']
    tient('le soir même')
    assert not erreurs, erreurs
    p.close()

    # ---- Sans Android (iPhone, navigateur) : pas de notification possible, l'agenda de l'appareil prend le relais ----
    p = browser.new_page(**cadre)
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.clock.set_fixed_time(JEUDI)
    p.add_init_script('(()=>{' + REFUS + '})();')
    js = p.evaluate
    ouvrir('calendrier/rappels', "!!document.querySelector('#cl-page .cl-delai')")
    assert 'les rappels passent par ton agenda' in texte('.cl-agenda') and not js("!!document.querySelector('.cl-alerte,#cl-prochain')")
    geste('tradition:mouride')
    attendre(f"JSON.parse(localStorage.getItem('{CLE}')).traditions.mouride===true")
    with p.expect_download() as recu:
        geste('agenda')
    fichier = recu.value
    assert fichier.suggested_filename == 'turath-calendrier.ics'
    ics = open(fichier.path(), encoding='utf-8', newline='').read()
    assert ics.startswith('BEGIN:VCALENDAR\r\n') and ics.rstrip().endswith('END:VCALENDAR') and 'PRODID:-//TURATH//Calendrier//FR' in ics
    assert 'SUMMARY:Kazu Rajab' in ics and 'DTSTART;VALUE=DATE:20270105' in ics and 'DTEND;VALUE=DATE:20270107' in ics and 'TRIGGER:-P1DT15H' in ics, ics[:900]
    assert ics.count('BEGIN:VEVENT') == ics.count('END:VEVENT') >= 9 and all(len(x.encode()) <= 75 for x in ics.split('\r\n'))
    affiche('Ouvre ce fichier pour l’ajouter à ton agenda.')
    tient('mes rappels, sans Android')
    if entier:
        vue('agenda')
    aller('calendrier', "!!document.querySelector('#cl-page .cl-phare')")
    rangee('Appel des Layènes').locator('.cl-cloche').click()
    affiche('c’est ton agenda qui prévient')
    assert js(f"JSON.parse(localStorage.getItem('{CLE}')).cloches") == {'appel': True}
    p.locator('.cl-phare').click()
    feuille('Kazu Rajab')
    with p.expect_download() as recu:
        geste('agenda:kazu-rajab', '#cl-feuille')
    seul = open(recu.value.path(), encoding='utf-8', newline='').read()
    assert seul.count('BEGIN:VEVENT') == 1 and 'SUMMARY:Kazu Rajab' in seul
    tient('fiche, sans Android', '#cl-feuille')
    assert not erreurs, erreurs
    p.close()
