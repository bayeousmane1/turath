"""Qaṣâ’id des Cheikhs dans la page réellement livrée, avec le jeu d'essai du dépôt : textes sans rapport avec la religion, sons de synthèse.
Le site des voix est joué ici, demandes partielles comprises : la page l'interroge comme en vrai, avec sa propre politique de sécurité.
Le jeu d'essai est montré tel quel, marqué comme exemple, puis comme si ses deux textes étaient publiés, et enfin quand tout ne se passe pas bien."""
import hashlib
import json
import re
from pathlib import Path

from playwright.sync_api import expect

from controles import THEMES, attendre, lisible, pose, poser_theme
from qasaid import webm

ICI = Path(__file__).resolve().parent
DEPOT = 'https://bayeousmane1.github.io/turath-qasaid-audio/'
JARDIN, BARQUE = 'exemple-jardin', 'exemple-barque'
# Les sons vont plus vite que la montre quand l'essai le demande ; la page, elle, croit lire à la vitesse qu'elle a choisie.
VITE = """(()=>{const A=window.Audio,P=HTMLMediaElement.prototype,noms=['playbackRate','defaultPlaybackRate'],sons=window.__sons=[];let n=1;
 const vrai=Object.fromEntries(noms.map(k=>[k,Object.getOwnPropertyDescriptor(P,k)]));
 for(const k of noms)Object.defineProperty(P,k,{configurable:true,get(){return vrai[k].get.call(this)/n},set(v){vrai[k].set.call(this,v*n)}});
 window.__vite=x=>{const l=sons.map(a=>a.defaultPlaybackRate);n=x;sons.forEach((a,i)=>{a.defaultPlaybackRate=l[i];a.playbackRate=l[i]})};
 window.Audio=function(...x){const a=new A(...x);sons.push(a);return a};window.Audio.prototype=A.prototype})();
window.TurathQasaid={dits:[],postMessage(s){this.dits.push(JSON.parse(s))},dire(c){this.onmessage?.({data:c})}};
window.TurathSave={postMessage:s=>{window.copie=s}};
document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI));"""
# Un appareil qui sait qu'il n'a plus Internet, et des patiences raccourcies : cinq minutes d'attente, dix secondes entre deux lectures de la liste.
ALEAS = """Object.defineProperty(Navigator.prototype,'onLine',{get:()=>!sessionStorage.horsligne});
{const T=window.setTimeout;window.setTimeout=(f,d,...x)=>T(f,d===3e5?+(sessionStorage.patience||d):d===1e4?200:d,...x)}"""
JOUE = "document.querySelector('#qs-page.qs-joue')"


def empreinte(b):
    return hashlib.sha256(b).hexdigest()


class Site:
    """Ce que le site des voix sert, et ce qu'on lui demande."""

    def __init__(self, publie):
        exemple = ICI / 'exemple'
        self.fichiers = {str(f.relative_to(exemple)): f.read_bytes() for f in exemple.rglob('*') if f.is_file()}
        self.demandes, self.suspens, self.coupe, self.lent, self.abime = [], [], False, False, None
        catalogue = json.loads(self.fichiers['catalogue.json'])
        self.fiches = {}
        for q in catalogue['qasaid']:
            f = json.loads(self.fichiers[q['fiche']['fichier']])
            self.fiches[q['id']] = f
            if publie:
                q.pop('exemple')
                f.pop('exemple')
                self.annoncer(q)
        self.fichiers['catalogue.json'] = json.dumps(catalogue, ensure_ascii=False).encode()

    def annoncer(self, q):
        """Range la fiche sous son empreinte, et l'écrit dans la ligne du catalogue."""
        b = json.dumps(self.fiches[q['id']], ensure_ascii=False).encode()
        q['fiche'] = {'fichier': f"qasaid/{q['id']}-{empreinte(b)[:8]}.json", 'octets': len(b), 'sha256': empreinte(b)}
        self.fichiers[q['fiche']['fichier']] = b

    def remplacer(self, q, voix):
        """La voix est publiée à nouveau : les mêmes sons, dans un autre fichier ; l'ancien n'est plus là."""
        v = next(v for v in self.fiches[q]['voix'] if v['id'] == voix)
        b = bytearray(self.fichiers.pop(v['fichier']))
        b[-1] ^= 1  # dans la petite table de la fin, que la page ne lit pas
        v.update(sha256=empreinte(b), fichier=f'voix/{q}-{voix}-{empreinte(b)[:8]}.weba')
        self.fichiers[v['fichier']] = bytes(b)
        catalogue = json.loads(self.fichiers['catalogue.json'])
        ligne = next(x for x in catalogue['qasaid'] if x['id'] == q)
        self.fichiers.pop(ligne['fiche']['fichier'])
        self.annoncer(ligne)
        self.fichiers['catalogue.json'] = json.dumps(catalogue, ensure_ascii=False).encode()

    def morceaux(self, q, voix):
        """Les plages d'octets annoncées par la fiche : (début, fin, vers, énoncé)."""
        v = next(v for v in self.fiches[q]['voix'] if v['id'] == voix)
        place, l = len(re.sub(r'=+$', '', v['tete'])) * 3 // 4, []
        for _, octets, _, vers, enonce in v['morceaux']:
            l.append((place, place + octets, vers, enonce))
            place += octets
        # Après le dernier vers, le fichier finit par une petite table qui ne sert qu'à un lecteur ordinaire.
        assert place <= len(self.fichiers[v['fichier']]) < place + 2000, (q, voix, 'les plages couvrent tout le son')
        return v['fichier'], l

    def repondre(self, r):
        nom, h = r.request.url.removeprefix(DEPOT), {'access-control-allow-origin': '*'}
        plage = re.fullmatch(r'bytes=(\d+)-(\d+)', r.request.headers.get('range', ''))
        plage = plage and (int(plage[1]), int(plage[2]) + 1)
        self.demandes.append((nom, plage))
        if self.coupe:
            return r.abort()
        b = self.fichiers.get(nom)
        if b is None:
            return r.fulfill(status=404, headers=h)
        if self.abime and self.abime[0] == nom:  # une plage d'octets qui arrive abîmée
            b = b[:self.abime[1]] + bytes(o ^ 90 for o in b[self.abime[1]:self.abime[2]]) + b[self.abime[2]:]
        suite = dict(status=206, headers={**h, 'content-range': f'bytes {plage[0]}-{plage[1] - 1}/{len(b)}'}, body=b[slice(*plage)]) if plage else dict(status=200, headers=h, body=b)
        if self.lent and nom.startswith('voix/'):
            return self.suspens.append((r, suite))
        r.fulfill(**suite)

    def lacher(self):
        self.lent = False
        while self.suspens:
            r, suite = self.suspens.pop(0)
            r.fulfill(**suite)

    def oublier(self):
        """La page a renoncé à ces demandes : personne n'attend plus la réponse."""
        self.lent = False
        while self.suspens:
            self.suspens.pop(0)[0].abort()

    def voix(self):
        return [d for d in self.demandes if d[0].startswith('voix/')]


def ouvrir(browser, route, width, height, site, avant=''):
    page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
    page.set_default_timeout(6000)
    erreurs, dehors = [], []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    # Une coupure jouée par l'essai s'écrit aussi dans la console : elle n'est pas une erreur de la page.
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' and not m.location['url'].startswith(DEPOT) else None)
    page.route('**/*', lambda r: (None if r.request.url.startswith('https://appassets.androidplatform.net/') else dehors.append(r.request.url), route(r))[1])
    page.route(DEPOT + '**', site.repondre)
    page.add_init_script(VITE + avant)
    return page, erreurs, dehors


def check_decoupe():
    """Déplacer un repère ne réencode rien : les paquets du son restent les mêmes, et seuls les deux morceaux voisins changent."""
    fiche = json.loads(next((ICI / 'exemple' / 'qasaid').glob(JARDIN + '-*.json')).read_text(encoding='utf-8'))
    for v in fiche['voix']:
        son, coupes = (ICI / 'exemple' / v['fichier']).read_bytes(), [m[0] for m in v['morceaux']]
        opus, paquets = webm.relire(son)
        assert len(paquets) * webm.TRAME == v['duree'], v['id']
        tete, corps, index = webm.assembler(opus, paquets, coupes)
        assert tete + b''.join(corps) + index == son and [empreinte(c)[:32] for c in corps] == [m[2] for m in v['morceaux']], v['id']
        ailleurs = [*coupes[:2], coupes[2] + 200, *coupes[3:]]
        tete2, corps2, index2 = webm.assembler(opus, paquets, ailleurs)
        assert webm.relire(tete2 + b''.join(corps2) + index2) == (opus, paquets) and len(tete2) == len(tete), v['id']
        assert [i for i, (a, b) in enumerate(zip(corps, corps2)) if a != b] == [1, 2], v['id']
    for faux in ([20], [0, 30], [0, 400, 400], [0, len(paquets) * webm.TRAME]):
        try:
            webm.assembler(opus, paquets, faux)
        except AssertionError:
            continue
        raise AssertionError(('coupe acceptée', faux))


def check_exemple(browser, route, entry, width, height, capture):
    """Tant qu'aucune qaṣîda n'est publiée : une page qui le dit, le jeu d'essai marqué comme tel, et « Vérifier cet appareil »."""
    site = Site(False)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site)
    page.goto(entry + '#livres')
    # La première fois sans Internet : la page le dit, sans faire croire que rien n'est publié, et réessaie d'une touche.
    site.coupe = True
    page.locator('.lr-onglets a', has_text='Qaṣâ’id').click()
    expect(page).to_have_url(entry + '#qasaid')
    q, geste = page.locator('#qs-page'), lambda nom: page.locator(f'[data-qs="{nom}"]')
    expect(q.locator('.qs-rien')).to_contain_text('Il faut Internet pour recevoir la liste des qaṣâ’id.')
    geste('revoir').click()
    expect(geste('revoir')).to_be_enabled()
    expect(geste('revoir')).to_have_text('Réessayer')
    site.coupe = False
    geste('revoir').click()
    expect(q.get_by_role('heading', name='Les qaṣâ’id arrivent une par une')).to_be_visible()
    expect(q.locator('.qs-exemple')).to_contain_text('ce ne sont ni des qaṣâ’id ni de vraies récitations')
    cartes = q.locator('.qs-carte strong')
    expect(cartes).to_have_text(['Le jardin au matin', 'La barque du pêcheur'])
    capture(page, f'Qasaid-vide-{width}')
    # Les filtres et la recherche valent aussi pour les textes d'essai ; chez un cheikh, il n'y en a pas.
    geste('style:kurel').click()
    expect(cartes).to_have_text(['Le jardin au matin'])
    geste('style:tous').click()
    geste('chercher').click()
    page.locator('#qs-mots').fill('barque')
    expect(cartes).to_have_text(['La barque du pêcheur'])
    page.locator('#qs-mots').fill('zzz')
    expect(q.locator('.qs-rien')).to_have_text('Rien ne correspond.')
    geste('chercher').click()
    geste('maitre:cheikh-ibrahim-niass').click()
    expect(q.locator('.qs-rien')).to_contain_text('publiée pour l’instant')
    expect(q.locator('.qs-exemple, .qs-carte')).to_have_count(0)
    geste('maitre:cheikh-ibrahim-niass').click()
    q.locator('.qs-carte a').first.click()
    expect(q.locator('.qs-exemple')).to_contain_text('pas une vraie récitation')
    # La recherche générale et l'accueil n'en parlent pas : ce ne sont pas des qaṣâ’id.
    page.goto(entry + '#trouver')
    page.locator('main input[type=search]').fill('jardin au matin')
    page.wait_for_timeout(500)
    assert not page.locator('main a[href^="#qasaid"]').count(), 'le jeu d’essai ne sort pas de sa rubrique'

    # L'appareil se vérifie avec les sons d'essai : le réseau, le flux, ce qui est gardé, puis l'oreille. Il lisait « en simple », un jour où il n'avait pas su faire mieux.
    page.evaluate("""localStorage['turath.qasaid.1']='{"v":1,"q":{},"regles":{"simple":true}}'""")
    page.goto(entry + '#qasaid/essai')
    page.reload()
    page.evaluate('__vite(4)')
    page.locator('[data-qs="controle:lancer"]').click()
    expect(page.get_by_role('heading', name='Et à l’oreille')).to_be_visible(timeout=30000)
    lignes = page.locator('#qs-essais li').evaluate_all('l=>l.map(x=>[x.className.slice(5),x.innerText.replace(/\\s+/g," ")])')
    assert len(lignes) == 8 and all(k == 'oui' for k, _ in lignes), lignes
    dits = ' | '.join(t for _, t in lignes)
    for mot in ('Lecture sans coupure', 'Texte et repères', 'Un vers à la fois', 'Vers après vers', 'la lecture sans coupure est de retour', 'Déjà écouté', 'relu sur l’appareil', 'Place sur l’appareil 4,0 Mo rangés, relus et effacés'):
        assert mot in dits, (mot, dits)
    assert 'simple' not in page.evaluate("JSON.parse(localStorage['turath.qasaid.1']).regles"), 'la lecture simple ne reste pas une fois pour toutes'
    geste('controle:passer').click()
    # L'essai « écran éteint » se fait avec le service d'Android, comme une vraie récitation ; un bouton de l'avis l'arrête.
    geste('controle:nuit').click()
    attendre(page, "TurathQasaid.dits.at(-1)?.etat==='lecture'")
    assert page.evaluate('TurathQasaid.dits.at(-1)') == {'etat': 'lecture', 'titre': 'Vérification de l’appareil', 'sous': 'Écran éteint'}
    page.evaluate("TurathQasaid.dire('pause')")
    expect(page.locator('#qs-suite')).to_contain_text('Tout ce qui a été essayé marche sur cet appareil.')
    assert page.evaluate('TurathQasaid.dits.at(-1)') == {'etat': 'arret'} and page.evaluate('__sons.every(a=>a.paused)')
    capture(page, f'Qasaid-appareil-{width}')
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '#qs-page', (theme, 'essai', width))

    # La première vraie qaṣîda est publiée : elle paraît sans rien réinstaller, au plus dix minutes après la dernière lecture de la liste, et le jeu d'essai s'efface.
    liste, vraies = json.loads(site.fichiers['catalogue.json']), Site(True).fichiers
    liste['du'] = '2026-01-02'
    liste['qasaid'] = [next(x for x in json.loads(vraies['catalogue.json'])['qasaid'] if x['id'] == JARDIN), *(x for x in liste['qasaid'] if x['id'] != JARDIN)]
    site.fichiers = {**vraies, **site.fichiers, 'catalogue.json': json.dumps(liste, ensure_ascii=False).encode()}
    lues = lambda: sum(nom == 'catalogue.json' for nom, _ in site.demandes)
    avant = lues()
    page.goto(entry + '#home')
    page.goto(entry + '#qasaid')
    expect(q.get_by_role('heading', name='Les qaṣâ’id arrivent une par une')).to_be_visible()
    assert lues() == avant, 'la liste n’est pas redemandée à chaque ouverture'
    page.evaluate("localStorage.setItem('turath.qasaid.vu',Date.now()-6e5)")
    page.goto(entry + '#home')
    page.goto(entry + '#qasaid')
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    expect(q.locator('.qs-exemple, .qs-carte')).to_have_count(0)
    assert lues() == avant + 1, lues()
    # Le mode familial ne montre que les onglets qu'il ouvre.
    page.evaluate("""localStorage['turath.famille.1']='{"on":true,"keep":["patrimoine"]}'""")
    page.goto(entry + '#livres')
    expect(page.locator('.lr-onglets a')).to_have_text(['Patrimoine', 'Fichiers'])
    assert not erreurs, erreurs
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


def check_aleas(browser, route, entry, width, height, capture):
    """Ce qui arrive en vrai : une qaṣîda finie, un réseau qui s'en va, une voix remplacée sur le site, un téléphone que l'on couche."""
    site = Site(True)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site, ALEAS)
    js, q, dit, avis = page.evaluate, page.locator('#qs-page'), page.locator('#qs-dit'), page.locator('#status')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')
    jusque = lambda condition, delai=6000: attendre(page, condition, delai)
    vers = lambda n, delai=6000: jusque(f"document.querySelector('.qs-actif')?.id==='qs-v{n}'", delai)

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    # L'adresse d'un vers y mène une fois, puis s'efface : revenir plus tard ramène là où l'on s'est arrêté.
    page.goto(entry + f'#qasaid/{JARDIN}/4')
    vers(4)
    assert js('location.hash') == f'#qasaid/{JARDIN}', js('location.hash')
    # Dans la pastille, le nombre de voix tient en entier ou s'efface : jamais un mot coupé.
    assert js("(n=>n.scrollWidth<=n.clientWidth)(document.querySelector('.qs-choisie>.qs-nom'))"), ('pastille', width)
    # Un refrain n'est pas un vers : la carte du vers qui vient d'être dit reste, le dit, et sa moitié dorée s'éteint.
    js('__vite(3)')
    geste('lire').click()
    haut = q.locator('.qs-act-haut .qs-voile')
    expect(haut).to_have_text('Actif')
    jusque("document.querySelector('.qs-act-haut .qs-voile').textContent==='Refrain'", 9000)
    assert js("[document.querySelector('.qs-actif').id,document.querySelector('.qs-actif').dataset.m,document.querySelector('#qs-dit').textContent]") == ['qs-v4', '', 'Refrain']
    vers(5)
    expect(haut).to_have_text('Actif')
    # Jusqu'au bout : « précédent » part du dernier vers, et « Écouter & Suivre » recommence du début, même une fois l'application rouverte.
    q.locator('#qs-v8 .qs-touche').click()
    jusque(JOUE)
    jusque('!' + JOUE, 9000)
    geste('pas:-1').click()
    vers(7)
    geste('pas:1').click()
    vers(8)
    js('__vite(1)')
    aller()
    expect(q.locator('.qs-une-ou')).to_have_text('Vers 8 / 8 · Recommencer')
    page.reload()
    geste('lancer:' + JARDIN).first.click()
    jusque(JOUE)
    assert js("+document.querySelector('#qs-curseur').value") < 4000, js("document.querySelector('#qs-curseur').value")

    # ---- Le réseau s'en va ----
    aller(f'/{JARDIN}/voix')
    geste('garder-voix:voix-a').first.click()
    expect(q.locator('[data-voix=voix-a]')).to_contain_text('100 % hors-ligne ✓')
    js('sessionStorage.horsligne=1')
    site.coupe = True
    aller()
    page.reload()
    # La voix choisie n'est pas gardée, une autre l'est : c'est elle qui s'ouvre, et la page dit pourquoi.
    geste('lancer:' + JARDIN).first.click()
    jusque(JOUE)
    expect(q.locator('.qs-choisie')).to_contain_text('Voix d’essai A')
    expect(avis).to_have_text('Sans Internet : voici « Voix d’essai A », gardée sur l’appareil.')
    # On en choisit une autre quand même : elle attend, le dit une seule fois, au-dessus de l'onde, et propose celle qui est là.
    geste('lire').click()
    aller(f'/{JARDIN}/voix')
    for voix in ('groupe-2', 'voix-a'):
        q.locator(f'[data-voix={voix}] .qs-touche').click()
    aller(f'/{JARDIN}')
    q.locator('#qs-v3 .qs-touche').click()
    vers(3)
    jusque(JOUE)
    js("document.querySelector('#status').textContent=''")
    geste('bascule:kurel').click()
    expect(dit).to_have_text('Connexion coupée : la suite reprendra toute seule', timeout=9000)
    secours = page.locator('#qs-secours')
    expect(secours).to_have_text('Écouter Voix d’essai A, gardée sur l’appareil')
    assert 'Connexion' not in avis.inner_text(), avis.inner_text()
    page.wait_for_timeout(500)
    capture(page, f'Qasaid-coupure-{width}')
    boites = js("['#qs-secours','#qs-dit','.qs-fil-temps'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.top,r.bottom]})")
    assert boites[0][1] <= boites[1][0] and boites[1][1] <= boites[2][0] + 1, ('rien ne couvre l’onde', boites)
    lisible(page, '#qs-page', ('coupure', width))
    # Elle revient toute seule. Coupée pendant que l'on est sur un autre écran, c'est l'avis de l'application qui prévient.
    site.coupe = False
    js("dispatchEvent(new Event('online'))")
    jusque(JOUE, 9000)
    vers(3)
    expect(secours).to_be_hidden()
    js("location.hash='livres'")
    site.coupe = True
    js('__vite(4)')
    expect(avis).to_have_text('Connexion coupée : la récitation reprendra toute seule.', timeout=15000)
    js('__vite(1)')
    aller(f'/{JARDIN}')
    ici = js("+document.querySelector('.qs-actif').dataset.v+1")
    secours.click()
    jusque(JOUE)
    vers(ici)
    expect(q.locator('.qs-choisie')).to_contain_text('Voix d’essai A')
    expect(secours).to_be_hidden()
    # Cinq minutes sans rien recevoir : la récitation se met en pause, et l'appareil peut dormir.
    js('sessionStorage.patience=900')
    js('__vite(4)')
    geste('bascule:kurel').click()
    expect(avis).to_have_text('Pas de connexion depuis cinq minutes : la récitation est en pause.', timeout=9000)
    jusque("TurathQasaid.dits.at(-1).etat==='pause'")
    js('__vite(1)')

    # ---- Le réseau revient, et des voix ont été remplacées sur le site ----
    js('delete sessionStorage.horsligne')
    site.coupe = False
    site.remplacer(JARDIN, 'groupe-2')
    site.demandes.clear()
    js("document.querySelector('#status').textContent=''")
    q.locator('#qs-v8 .qs-touche').click()
    vers(8)
    jusque(JOUE, 9000)
    assert site.voix()[0][0] != site.voix()[-1][0] == site.fiches[JARDIN]['voix'][1]['fichier'] and not avis.inner_text(), (site.voix(), avis.inner_text())
    page.wait_for_timeout(300)  # la liste ne se relit pas deux fois coup sur coup
    site.remplacer(JARDIN, 'groupe-3')
    aller(f'/{JARDIN}/voix')
    geste('garder-voix:groupe-3').first.click()
    expect(q.locator('[data-voix=groupe-3]')).to_contain_text('100 % hors-ligne ✓', timeout=9000)
    # Toucher la voix choisie la met en pause, puis la relance ; au clavier le bouton refait garde la main, au doigt aucun cadre n'apparaît.
    battre, choisie = geste('battre'), q.locator('.qs-voix.qs-emeraude')
    expect(battre).to_have_attribute('aria-label', 'Voix choisie : Kurel, Groupe d’essai 2. Mettre en pause')
    expect(choisie.locator('.qs-ligne')).to_contain_text('En lecture')
    expect(choisie.locator('.qs-egal')).to_be_visible()
    battre.focus()
    page.keyboard.press('Enter')
    expect(battre).to_have_attribute('aria-label', 'Voix choisie : Kurel, Groupe d’essai 2. Écouter')
    expect(choisie.locator('.qs-ligne')).not_to_contain_text('En lecture')
    assert js('document.activeElement.dataset.qs') == 'battre', 'le bouton refait garde la main'
    page.mouse.click(2, 2)
    battre.click()
    expect(battre).to_have_attribute('aria-label', 'Voix choisie : Kurel, Groupe d’essai 2. Mettre en pause')
    assert not js("document.activeElement.matches(':focus-visible')"), 'un doigt ne laisse pas de cadre'

    # ---- Le téléphone couché, ou l'écran partagé : le texte garde la plus grande place ----
    aller(f'/{JARDIN}')
    vers_vu = "(()=>{const h=document.querySelector('.qs-fixe'),f=getComputedStyle(h).position==='sticky'?h.getBoundingClientRect().bottom:0,b=document.querySelector('.qs-console').getBoundingClientRect().top,r=document.querySelector('.qs-actif :is(.qs-ar,.qs-lat)').getBoundingClientRect();return[f,b,r.top,r.bottom]})()"
    page.set_viewport_size({'width': max(width, height), 'height': 360})
    jusque("window.__y===(window.__y=scrollY)")
    page.wait_for_timeout(700)
    f, b, t, z = js(vers_vu)
    assert b - f > 250 and f <= t and z <= b, ('couché', f, b, t, z)
    capture(page, f'Qasaid-couche-{width}')
    lisible(page, '#qs-page', ('couché', width))
    assert not js('window.__refus||[]') and not erreurs, (js('window.__refus'), erreurs)
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


def check_qasaid(browser, route, entry, width, height, capture):
    check_decoupe()
    check_exemple(browser, route, entry, width, height, capture)
    check_aleas(browser, route, entry, width, height, capture)
    site = Site(True)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site)
    js, vue = page.evaluate, lambda n: capture(page, f'Qasaid-{n}-{width}')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    def jusque(condition, delai=6000):
        attendre(page, condition, delai)

    def vers(n, delai=6000):
        """Attend que le vers n soit celui qui se récite."""
        jusque(f"document.querySelector('.qs-actif')?.id==='qs-v{n}'", delai)

    def au_calme():
        """Attend la fin du défilement, pour des captures nettes."""
        jusque("window.__y===(window.__y=scrollY)")

    # ---- L'accueil de l'onglet ----
    page.goto(entry + '#qasaid')
    q = page.locator('#qs-page')
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    expect(q.locator('.qs-une')).to_contain_text('3 Kurel & 2 Rajass')
    expect(q.locator('.qs-carte strong')).to_have_text(['La barque du pêcheur'])
    expect(q.locator('.qs-carte small').first).to_have_text('1 voix · 1 Rajass')
    assert not site.voix(), 'aucun son ne part sans qu’on le demande'
    page.wait_for_timeout(200)
    vue('accueil')
    # Le style, le cheikh, la recherche sans accents, les qaṣâ’id gardées.
    geste('style:kurel').click()
    expect(q.locator('.qs-carte')).to_have_count(0)
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    geste('style:rajass').click()
    expect(q.locator('.qs-carte')).to_have_count(1)
    geste('style:tous').click()
    geste('maitre:Second jeu d’essai').click()
    expect(q.locator('.qs-une h2')).to_have_text('La barque du pêcheur')
    geste('maitre:cheikh-ibrahim-niass').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune qaṣîda publiée pour l’instant')
    expect(q.locator('.qs-rien a')).to_have_attribute('href', '#patrimoine/cheikh-ibrahim-niass')
    geste('tout').click()
    geste('chercher').click()
    champ = page.locator('#qs-mots')
    expect(champ).to_be_focused()
    for mots, trouve in (('PECHEUR', ['La barque du pêcheur']), ('groupe d essai', ['Le jardin au matin']), ('قارب', ['La barque du pêcheur']), ('zzz', [])):
        champ.fill(mots)
        expect(q.locator('.qs-carte strong')).to_have_text(trouve)
    expect(q.locator('.qs-rien')).to_contain_text('Rien ne correspond')
    geste('tout').click()
    geste('gardees').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune qaṣîda gardée en entier')
    geste('gardees').click()

    # ---- Écouter et suivre ----
    geste('lancer:' + JARDIN).first.click()
    jusque("document.querySelector('#qs-page.qs-joue')")
    expect(q.locator('h1')).to_have_text('Le jardin au matin')
    expect(q.locator('.qs-vers')).to_have_count(8)
    fichier, m = site.morceaux(JARDIN, 'groupe-1')
    # Le fichier n'est jamais demandé en entier : l'introduction, puis ce qui vient, chaque fois au bord exact d'un vers.
    bords = {a for a, *_ in m} | {b for _, b, *_ in m}
    page.wait_for_timeout(300)
    assert site.voix() and all(n == fichier and p and set(p) <= bords for n, p in site.voix()), site.voix()
    assert site.voix()[0][1][0] == m[0][0], ('le début d’abord', site.voix()[0])
    # Toucher un vers : ses octets d'abord, sa récitation aussitôt, puis les deux vers qui suivent.
    site.demandes.clear()
    q.locator('#qs-v6 .qs-touche').click()
    vers(6)
    jusque("document.querySelector('#qs-page.qs-joue')")
    six = next(x for x in m if x[2] == 5)
    assert site.voix()[0] == (fichier, (six[0], six[1])), site.voix()
    jusque("[6,7,8].every(n=>document.querySelector('#qs-v'+n).classList.contains('qs-la'))")
    demandes = sorted({v for n, (a, b) in site.voix() for x, y, v, _ in m if x >= a and y <= b})
    assert demandes == [5, 6, 7], ('le vers touché et les deux suivants, rien de plus', demandes)
    assert 4 in js("[...document.querySelectorAll('.qs-vers:not(.qs-la)')].map(x=>+x.dataset.v)"), 'un nuage reste sur les vers que personne n’a demandés'
    # La moitié en cours passe à l'or, puis l'autre.
    jusque("document.querySelector('#qs-v6').dataset.m==='1'")
    au_calme()
    vue('lecture')
    jusque("document.querySelector('#qs-v6').dataset.m==='2'")
    assert re.fullmatch(r'Sync · 0:2\d', q.locator('.qs-sync').inner_text()), q.locator('.qs-sync').inner_text()
    # Kurel vers Rajass, au même vers, sans arrêter la récitation ; puis retour à la même voix Kurel.
    geste('bascule:rajass').click()
    vers(6)
    jusque("document.querySelector('#qs-page.qs-joue')")
    expect(q.locator('.qs-choisie')).to_contain_text('Voix d’essai A')
    geste('bascule:kurel').click()
    vers(6)
    expect(q.locator('.qs-choisie')).to_contain_text('Groupe d’essai 1')
    # Chaque vers trois fois : le même vers revient, puis la récitation continue.
    geste('fois').click()
    expect(geste('fois')).to_have_text('×3')
    js('__vite(4)')
    # Tout ce que la ligne du bas annonce, dans l'ordre : une machine lente n'en manque rien.
    js('''()=>{window.__dits=[];new MutationObserver(()=>{const t=document.querySelector('#qs-dit')?.textContent||'';if(t&&t!==__dits.at(-1))__dits.push(t)})
      .observe(document.querySelector('#main'),{subtree:true,childList:true,characterData:true})}''')
    q.locator('#qs-v2 .qs-touche').click()
    vers(2)
    vers(3, 9000)
    assert [t for t in js('__dits') if t.startswith('Vers 2 ')] == [f'Vers 2 · {n} fois sur 3' for n in ('1re', '2e', '3e')], js('__dits')
    geste('fois').click()
    expect(geste('fois')).to_have_text('×5')
    geste('fois').click()
    expect(geste('fois')).to_have_text('×1')
    # Un passage en boucle : du vers 2 au vers 3, trois fois, puis la suite.
    page.locator('.qs-actif [data-qs^="passage:"]').click()
    feuille = page.locator('dialog.qs-feuille')
    expect(feuille).to_be_visible()
    page.select_option('#qs-de', label='2')
    page.select_option('#qs-a', label='3')
    js('__dits.length=0')
    geste('boucler').click()
    expect(feuille).to_be_hidden()
    pose(page)
    expect(geste('fois')).to_have_text('2–3')
    vers(4, 15000)
    assert [t for t in js('__dits') if ' à ' in t] == [f'Vers 2 à 3 · {n} fois sur 3' for n in ('1re', '2e', '3e')], js('__dits')
    expect(geste('fois')).to_have_text('×1')
    js('__vite(1)')
    # La vitesse change sans changer la hauteur.
    for v in ('1,1×', '1,25×', '0,75×', '0,9×', '1,0×'):
        geste('vitesse').click()
        expect(geste('vitesse')).to_have_text(v)
        assert js('__sons.at(-1).preservesPitch') and abs(js('__sons.at(-1).playbackRate') - float(v[:-1].replace(',', '.'))) < .001
    # Précédent, suivant, pause ; la barre mène à un instant.
    geste('pas:1').click()
    vers(5)
    geste('pas:-1').click()
    vers(4)
    geste('lire').click()
    expect(q.locator('.qs-act-haut .qs-voile')).to_have_text('En pause')
    curseur = page.locator('#qs-curseur')
    curseur.focus()
    js("()=>{const c=document.querySelector('#qs-curseur');c.value=25500;c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('change',{bubbles:true}))}")
    vers(6)
    expect(page.locator('#qs-t')).to_have_text('0:25')
    # Quand la main mène la page ailleurs, elle ne revient pas toute seule : un bouton le propose.
    page.mouse.move(width // 2, height // 3)
    page.mouse.wheel(0, -900)
    expect(page.locator('#qs-retour')).to_have_text('Revenir au vers 6')
    geste('retour').click()
    expect(page.locator('#qs-retour')).to_be_hidden()

    # ---- Les réglages, un vers marqué, une qaṣîda gardée, un vers partagé ----
    avant = js("getComputedStyle(document.querySelector('.qs-actif .qs-ar')).fontSize")
    geste('reglages').click()
    expect(feuille).to_be_visible()
    geste('taille:2').click()
    assert js("getComputedStyle(document.querySelector('.qs-actif .qs-ar')).fontSize") != avant
    page.locator('[data-qr=phon]').uncheck()
    expect(q.locator('.qs-actif .qs-phon')).to_be_hidden()
    page.locator('[data-qr=phon]').check()
    page.locator('[data-qr=sans]').check()
    page.locator('[data-qr=sans]').uncheck()
    geste('minuterie:15').click()
    expect(feuille).to_contain_text('dans 15 min')
    lisible(page, 'dialog.qs-feuille', ('réglages', width))
    vue('reglages')
    geste('minuterie:0').click()
    page.go_back()
    expect(feuille).to_be_hidden()
    pose(page)
    assert js('location.hash') == f'#qasaid/{JARDIN}', js('location.hash')
    geste('marquer:5').click()
    expect(geste('marquer:5')).to_have_attribute('aria-pressed', 'true')
    geste('garder').click()
    geste('partager:5').click()
    expect(page.locator('.ca-feuille')).to_be_visible()
    jusque("document.querySelector('.ca-feuille #ca-scene[data-pret]')")
    vue('partage')
    page.locator('[data-ca=fermer]').click()
    expect(page.locator('.ca-feuille')).to_be_hidden()
    pose(page)

    # ---- Le petit lecteur accompagne les écrans voisins, et se tait dans le Coran ----
    geste('lire').click()
    jusque("document.querySelector('#qs-page.qs-joue')")
    js("location.hash='livres'")
    petit = page.locator('#qs-mini')
    expect(petit).to_contain_text('Le jardin au matin')
    expect(petit).to_contain_text(re.compile(r'Vers [67] / 8 · Groupe d’essai 1'))
    vue('petit-lecteur')
    petit.locator('[data-qs=lire]').click()
    expect(petit.locator('[data-qs=lire]')).to_have_attribute('aria-label', 'Écouter')
    petit.locator('[data-qs=lire]').click()
    js("location.hash='quran/2:255'")
    expect(petit.locator('a')).to_have_count(0)
    jusque('__sons.every(a=>a.paused)')
    # Android a suivi : la lecture, la pause, puis l'arrêt ; ses boutons commandent la page.
    dits = js('TurathQasaid.dits')
    assert {'etat': 'lecture', 'titre': 'Le jardin au matin', 'sous': 'Vers 6 / 8 · Groupe d’essai 1'} in dits and dits[-1] == {'etat': 'arret'}, dits[-6:]
    assert any(d['etat'] == 'pause' for d in dits) and all(a != b for a, b in zip(dits, dits[1:])), 'une annonce par changement'
    aller('/' + JARDIN + '/2')
    vers(2)
    for commande, attendu in (('lire', "document.querySelector('#qs-page.qs-joue')"), ('apres', "document.querySelector('.qs-actif').id==='qs-v3'"), ('avant', "document.querySelector('.qs-actif').id==='qs-v2'"),
                              ('pause', "!document.querySelector('#qs-page.qs-joue')")):
        js('c=>TurathQasaid.dire(c)', commande)
        jusque(attendu)

    # ---- Voix & Hors-ligne ----
    aller(f'/{JARDIN}/voix')
    lignes = q.locator('#qs-listevoix article')
    expect(lignes).to_have_count(5)
    expect(q.locator('.qs-titre')).to_have_text(['Kurel · récitation en groupe (3)', 'Rajass · récitation solo (2)'], ignore_case=True)
    expect(q.locator('.qs-segments button')).to_have_text(['Tous (5)', 'Kurel · Groupe (3)', 'Rajass · Solo (2)'])
    geste('segment:rajass').click()
    expect(lignes).to_have_count(2)
    geste('segment:tous').click()
    page.wait_for_timeout(200)
    vue('voix')
    # Une voix entière : seulement ce qui manque, trois demandes au plus à la fois, une pause, puis la fin.
    une = q.locator('[data-voix=voix-a]')
    fichier_a, ma = site.morceaux(JARDIN, 'voix-a')
    site.demandes.clear()
    site.lent = True
    une.locator('[data-qs="garder-voix:voix-a"]').click()
    expect(une).to_contain_text('téléchargement')
    page.wait_for_timeout(250)
    assert 1 <= len(site.suspens) <= 3, len(site.suspens)
    une.locator('.qs-gestes [data-qs="pause:voix-a"]').click()
    expect(une).to_contain_text('en pause')
    site.oublier()
    une.locator('.qs-gestes [data-qs="garder-voix:voix-a"]').click()
    expect(une).to_contain_text('100 % hors-ligne ✓')
    demandes = [p for n, p in site.voix() if n == fichier_a]
    assert demandes and all(p for p in demandes), demandes
    vue('voix-prete')
    # Le site ne répond plus : la voix gardée se récite en entier, l'autre attend et le dit.
    une.locator('.qs-touche').click()
    expect(q.locator('#qs-bas')).to_contain_text('même sans Internet')
    site.coupe = True
    site.demandes.clear()
    geste('suivre').click()
    jusque("document.querySelector('#qs-page.qs-joue')")
    expect(q.locator('.qs-poche')).to_have_text(re.compile('Hors-ligne'))
    q.locator('#qs-v7 .qs-touche').click()
    vers(7)
    js('__vite(4)')
    jusque("!document.querySelector('#qs-page.qs-joue')", 12000)
    js('__vite(1)')
    assert not site.voix(), ('une voix gardée ne demande plus rien', site.voix())
    page.reload()
    vers(8, 8000)
    q.locator('#qs-v3 .qs-touche').click()
    vers(3)
    jusque("document.querySelector('#qs-page.qs-joue')")
    assert not site.voix(), site.voix()
    aller(f'/{JARDIN}/voix')
    q.locator('[data-voix=voix-b] .qs-touche').click()
    aller(f'/{JARDIN}')
    expect(page.locator('#qs-dit')).to_have_text('Connexion coupée : la suite reprendra toute seule', timeout=9000)
    site.coupe = False
    js("dispatchEvent(new Event('online'))")
    jusque("document.querySelector('#qs-page.qs-joue')", 9000)
    # Un vers arrive abîmé : celui d'avant s'entend jusqu'au bout, puis la page s'arrête sur le vers abîmé et le dit. Réparé, il repart d'une touche.
    fichier_b, mb = site.morceaux(JARDIN, 'voix-b')
    site.abime = (fichier_b, *next(x for x in mb if x[2] == 6)[:2])
    js('__vite(4)')
    q.locator('#qs-v6 .qs-touche').click()
    vers(6)
    expect(page.locator('#status')).to_contain_text('Ce passage est arrivé abîmé', timeout=9000)
    vers(7)
    assert not js("document.querySelector('#qs-page.qs-joue')") and not js("document.querySelector('#qs-v7').classList.contains('qs-la')"), 'rien d’abîmé n’est gardé'
    site.abime = None
    q.locator('#qs-v7 .qs-touche').click()
    jusque("document.querySelector('#qs-page.qs-joue') && document.querySelector('#qs-v7').classList.contains('qs-la')")
    js('__vite(1)')
    geste('lire').click()

    # ---- La place occupée, et ce qui s'efface ----
    aller()
    expect(q.locator('.qs-une')).to_contain_text('Hors-ligne')
    expect(q.locator('.qs-une-ou')).to_have_text(re.compile(r'Vers \d / 8 · Reprendre'))
    geste('gardees').click()
    expect(q.locator('.qs-carte strong')).to_have_text(['Le jardin au matin'])
    geste('gardees').click()
    aller('/cache')
    expect(q.locator('.qs-garde')).to_have_count(3)
    expect(q.locator('.qs-garde', has_text='Voix d’essai A')).to_contain_text('prête hors-ligne')
    vue('cache')
    geste(f'effacer:{JARDIN}/voix-a').click()
    expect(feuille).to_contain_text('Effacer cette voix ?')
    geste('fermer').last.click()
    pose(page)
    expect(q.locator('.qs-garde')).to_have_count(3)
    geste(f'effacer:{JARDIN}/voix-a').click()
    geste(f'effacer-oui:{JARDIN}/voix-a').click()
    expect(q.locator('.qs-garde')).to_have_count(2)
    geste('vider').click()
    geste('vider-oui').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune voix gardée')

    # ---- Le reste de l'application le connaît : favoris, recherche, accueil, sauvegarde (la place, jamais les sons) ----
    js("location.hash='carnet'")
    expect(page.locator(f'main a[href="#qasaid/{JARDIN}"]')).to_contain_text('Le jardin au matin')
    expect(page.locator(f'main a[href="#qasaid/{JARDIN}/6"]')).to_contain_text('vers 6')
    page.goto(entry + '#trouver')
    page.locator('main input[type=search]').fill('nuages')
    expect(page.locator(f'main a[href="#qasaid/{JARDIN}/6"]')).to_be_visible()
    page.locator('main input[type=search]').fill('barque')
    expect(page.locator(f'main a[href="#qasaid/{BARQUE}"]')).to_be_visible()
    page.goto(entry + '#home')
    expect(page.locator(f'main a[href="#qasaid/{JARDIN}"]')).to_contain_text('Reprendre')
    page.goto(entry + '#parametres')
    page.get_by_role('button', name='Sauvegarder').click()
    jusque('!!window.copie')
    copie = js('window.copie')
    gardee = json.loads(copie)['contenu']['qasaid']['q'][JARDIN]
    assert gardee['voix'] == 'voix-b' and gardee['garde'] is True and gardee['marques'] == [5] and len(copie) < 60000, (gardee, len(copie))

    # ---- Lisible et facile à toucher partout, dans les trois thèmes, puis en affichage agrandi ----
    lieux = ('', f'/{JARDIN}/2', f'/{JARDIN}/voix', '/cache')
    page.emulate_media(reduced_motion='reduce')  # les fondus de couleur ne sont pas à mesurer en chemin
    for theme in THEMES:
        poser_theme(page, theme)
        for lieu in lieux:
            aller(lieu)
            page.wait_for_selector('.qs-console' if lieu.endswith('/2') else '#qs-listevoix article' if lieu.endswith('voix') else '#qs-gardees>*' if lieu == '/cache' else '#qs-corps>*')
            page.wait_for_timeout(120)
            lisible(page, '#qs-page', (theme, lieu, width))
            if theme != 'ivory' and lieu.endswith(('/2', 'voix')):
                au_calme()
                vue(('lecture' if lieu.endswith('/2') else 'voix') + '-' + theme)
    for zoom in (1.3, 1.5):
        js('z=>localStorage.setItem("turath.affichage.1",JSON.stringify({zoom:z}))', zoom)
        page.reload()
        for lieu in lieux:
            aller(lieu)
            page.wait_for_selector('.qs-console' if lieu.endswith('/2') else '#qs-listevoix article' if lieu.endswith('voix') else '#qs-gardees>*' if lieu == '/cache' else '#qs-corps>*')
            page.wait_for_timeout(120)
            assert js('document.documentElement.scrollWidth<=innerWidth+1'), ('agrandi', zoom, lieu, width)
            if zoom == 1.5 and lieu.endswith('/2'):
                au_calme()
                vue('lecture-agrandie')
    assert not js('window.__refus||[]'), js('window.__refus')
    assert not erreurs, erreurs
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()
    print('PASS qaṣâ’id synchronisées', width, flush=True)
