"""Qaṣâ’id des Cheikhs dans la page réellement livrée, avec le jeu d'essai du dépôt : textes sans rapport avec la religion, sons de synthèse.
Le site des voix est joué ici, demandes partielles comprises : la page l'interroge comme en vrai, avec sa propre politique de sécurité.
Le jeu d'essai est montré tel quel, marqué comme exemple, puis comme si ses deux textes étaient publiés, et enfin quand tout ne se passe pas bien."""
import base64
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
# Pour un grand catalogue : des titres ordinaires, sans rapport avec la religion, et deux recueils.
MOTS = ('Atelier', 'Balcon', 'Chemin', 'Digue', 'Écluse', 'Fontaine', 'Grenier', 'Horloge', 'Jardinet', 'Kiosque', 'Lavoir', 'Moulin', 'Noyer', 'Olivier',
        'Passerelle', 'Quai', 'Ruelle', 'Sentier', 'Tonnelle', 'Usine', 'Verger', 'Wagon', 'Xylophone', 'Yole', 'Zinc')
SUITE, CAHIER = 'exemple-suite', 'exemple-cahier'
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
# La respiration du Fil entre deux passages, elle, s'allonge quand l'essai doit y faire quelque chose.
ALEAS = """Object.defineProperty(Navigator.prototype,'onLine',{get:()=>!sessionStorage.horsligne});
{const T=window.setTimeout;window.setTimeout=(f,d,...x)=>T(f,d===3e5?+(sessionStorage.patience||d):d===1e4?200:d===900&&window.__souffle||d,...x)}"""
# Un appareil dont le lecteur de flux se met à refuser ce qu'on lui donne, dès que l'essai le demande.
PANNE = """{const P=SourceBuffer.prototype,a=P.appendBuffer;P.appendBuffer=function(b){if(window.__casse)throw new DOMException('refus','InvalidStateError');return a.call(this,b)}}"""
JOUE = "document.querySelector('#qs-page.qs-joue')"
# Où en est la page quand une attente échoue : sans cela, un échec rare ne dit pas ce qui manquait.
ETAT = """()=>JSON.stringify({adresse:location.hash,joue:!!document.querySelector('#qs-page.qs-joue'),actif:document.querySelector('.qs-actif')?.id||'',
 gardes:[...document.querySelectorAll('.qs-vers')].map(x=>+x.classList.contains('qs-la')).join(''),avis:document.querySelector('#status')?.textContent||'',
 sons:(window.__sons||[]).map(a=>[+a.paused,+a.currentTime.toFixed(1),a.readyState,a.error?.code||0]),
 bouge:[...new Set(document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getTiming().iterations!==Infinity).map(a=>a.effect.target.getAttribute('class')||a.effect.target.id))]})"""


def empreinte(b):
    return hashlib.sha256(b).hexdigest()


def patienter(page, condition, delai=6000):
    """Comme controles.attendre ; si rien ne vient, le message dit aussi où en était la page."""
    try:
        attendre(page, condition, delai)
    except AssertionError as e:
        raise AssertionError(f'{e} | page : {page.evaluate(ETAT)}') from None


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

    @staticmethod
    def ordinaire(maitre, i, titre):
        """Une ligne de la liste, sans fiche derrière elle."""
        nom, sceau = f'essai-{i:04}', empreinte(str(i).encode())
        return {'id': nom, 'maitre': maitre, 'titre': titre, 'vers': 4, 'fiche': {'fichier': f'qasaid/{nom}-{sceau[:8]}.json', 'octets': 500, 'sha256': sceau},
                'voix': [{'id': 'voix-a', 'nom': 'Voix d’essai A', 'style': 'rajass', 'duree': 9000, 'octets': 9000}]}

    def etendre(self, combien=325):
        """Un grand catalogue. Les deux textes d'essai deviennent les deux parties publiées d'une œuvre qui en compte cinq ; « combien » titres ordinaires
        s'y ajoutent, dont trois forment un cahier de poèmes. Les fiches de ces titres ne sont pas sur le site : l'essai ne les ouvre pas."""
        catalogue = json.loads(self.fichiers['catalogue.json'])
        barque, jardin = (next(x for x in catalogue['qasaid'] if x['id'] == q) for q in (BARQUE, JARDIN))
        self.fiches[BARQUE]['maitre'] = barque['maitre'] = jardin['maitre']
        self.fichiers.pop(barque['fiche']['fichier'])
        self.annoncer(barque)
        barque.update(recueil=SUITE, rang=1)
        jardin.update(recueil=SUITE, rang=2)
        catalogue['recueils'] = [{'id': SUITE, 'titre': 'Les saisons du verger', 'genre': 'suite', 'total': 5},
                                 {'id': CAHIER, 'titre': 'Cahier des lettres', 'aussi': 'Le cahier', 'genre': 'poemes'}]
        for i in range(combien):
            ligne = self.ordinaire(jardin['maitre'], i, f'{MOTS[i % len(MOTS)]} d’essai {i // len(MOTS) + 1:02}')
            if i < 3:
                ligne.update(recueil=CAHIER, rang=i + 1)
            catalogue['qasaid'].append(ligne)
        self.fichiers['catalogue.json'] = json.dumps(catalogue, ensure_ascii=False).encode()

    def republier(self, change):
        """La liste est publiée à nouveau, après « change »."""
        catalogue = json.loads(self.fichiers['catalogue.json'])
        change(catalogue)
        self.fichiers['catalogue.json'] = json.dumps(catalogue, ensure_ascii=False).encode()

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

    def couper(self, q, base, voix, nom, style, quels):
        """Une voix de plus, faite des paquets de la voix « base » : ses premiers morceaux, donnés pour les vers « quels » (moins de vers, ou un autre ordre).
        La qaṣîda est publiée à nouveau ; sa fiche d'avant n'est plus sur le site."""
        v = dict(next(v for v in self.fiches[q]['voix'] if v['id'] == base))
        opus, paquets = webm.relire(self.fichiers[v['fichier']])
        m = v['morceaux'][:len(quels)]
        fin = v['morceaux'][len(quels)][0] if len(quels) < len(v['morceaux']) else v['duree']
        dit = {x[3]: k for x, k in zip(m, quels)}
        tete, corps, index = webm.assembler(opus, paquets[:fin // webm.TRAME], [x[0] for x in m])
        son = tete + b''.join(corps) + index
        v.update(id=voix, nom=nom, style=style, duree=fin, octets=len(son), sha256=empreinte(son), tete=base64.b64encode(tete).decode(),
                 fichier=f'voix/{q}-{voix}-{empreinte(son)[:8]}.weba', reperes=[[t, dit[w], k] for t, w, k in v['reperes'] if t < fin],
                 morceaux=[[x[0], len(c), empreinte(c)[:32], k, x[4]] for x, c, k in zip(m, corps, quels)])
        self.fiches[q]['voix'].append(v)
        self.fichiers[v['fichier']] = son
        catalogue = json.loads(self.fichiers['catalogue.json'])
        ligne = next(x for x in catalogue['qasaid'] if x['id'] == q)
        ligne['voix'].append({k: v[k] for k in ('id', 'nom', 'style', 'duree', 'octets')})
        self.fichiers.pop(ligne['fiche']['fichier'])
        self.annoncer(ligne)
        self.fichiers['catalogue.json'] = json.dumps(catalogue, ensure_ascii=False).encode()

    def inserer(self, q, ou):
        """Le texte est publié à nouveau avec une ligne de plus, à la place « ou » : les voix gardent leurs sons, et les vers qu'elles disent ensuite
        changent de numéro."""
        f = self.fiches[q]
        f['vers'].insert(ou, [*f['vers'][ou][:3], 'Une ligne ajoutée pour l’essai.'])
        f['parties'] = [[k + (k >= ou and k > 0), nom] for k, nom in f.get('parties', [])]
        for v in f['voix']:
            v['reperes'] = [[t, w + (w >= ou), k] for t, w, k in v['reperes']]
            v['morceaux'] = [[*m[:3], m[3] + (m[3] >= ou), m[4]] for m in v['morceaux']]
        catalogue = json.loads(self.fichiers['catalogue.json'])
        ligne = next(x for x in catalogue['qasaid'] if x['id'] == q)
        ligne['vers'] = len(f['vers'])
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
        if self.lent and nom.startswith('voix/' if self.lent is True else self.lent):  # les sons, ou les fichiers dont le nom commence ainsi
            return self.suspens.append((r, suite))
        r.fulfill(**suite)

    def lacher(self, combien=None):
        """Rend les réponses retenues, dans l'ordre des demandes. « combien » : seulement les premières, et le site retient toujours."""
        if combien is None:
            self.lent = False
        for _ in range(len(self.suspens) if combien is None else combien):
            r, suite = self.suspens.pop(0)
            r.fulfill(**suite)

    def oublier(self):
        """La page a renoncé à ces demandes : personne n'attend plus la réponse."""
        self.lent = False
        while self.suspens:
            self.suspens.pop(0)[0].abort()

    def voix(self):
        return [d for d in self.demandes if d[0].startswith('voix/')]


# La date de la liste que l'onglet garde dans sa propre base.
LISTE_GARDEE = """()=>new Promise(r=>{const o=indexedDB.open('turath-qasida-liste');o.onsuccess=()=>{const g=o.result.transaction('liste').objectStore('liste').get('catalogue');
 g.onsuccess=()=>{o.result.close();r(g.result?g.result.du:null)}}})"""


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


def check_nuit(page, geste):
    """L'essai de vitesse finit au ralenti ; écran éteint, le son repart à sa vitesse et se compte à la montre. On reprend à l'essai de vitesse, sans refaire les huit premiers."""
    js, suite = page.evaluate, page.locator('#qs-suite')
    js("()=>{__vite(1);const T=window.setTimeout;window.setTimeout=(f,d,...x)=>T(f,d===2500||d===3500?d/10:d,...x)}")
    js("""()=>{const b=document.createElement('button');b.dataset.qs='controle:vitesse';document.querySelector('#qs-suite').append(b);b.click()}""")
    expect(suite).to_contain_text('La hauteur du son est-elle restée la même ?', timeout=15000)
    geste('controle:meme').click()
    geste('controle:nuit').click()
    attendre(page, '__sons.at(-1).currentTime>.5&&!__sons.at(-1).paused')
    assert js('__sons.at(-1).playbackRate') == 1, 'le son repart à sa vitesse normale'
    cacher = "v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}"
    # Un écran éteint par mégarde, aussitôt rallumé : l'essai continue.
    js(cacher, True)
    page.wait_for_timeout(300)
    js(cacher, False)
    expect(suite).to_contain_text('C’était trop court pour conclure. Éteins l’écran, attends 30 secondes au moins')
    js(cacher, True)
    page.wait_for_timeout(5400)
    js(cacher, False)
    expect(suite).to_contain_text('Écran éteint, as-tu entendu le son jusqu’au bout, sans arrêt ?')
    assert js('__sons.every(a=>a.paused)') and js('TurathQasaid.dits.at(-1)') == {'etat': 'arret'}
    geste('controle:entendu').click()
    expect(suite).to_contain_text('Tout ce qui a été essayé marche sur cet appareil.')
    dit, detail = (x.replace('\n', ' ') for x in page.locator('#qs-essais li').all_inner_texts()[-2:])
    nombres = lambda modele, texte: [float(x.replace(',', '.')) for x in re.fullmatch(modele, texte).groups()]
    son, montre = nombres(r'Écran éteint entendu sans arrêt ; (\d+,\d\d) s de son en (\d+,\d\d) s', dit)
    assert 5.3 < montre < 7 and abs(son - montre) < .6, dit
    # Écran éteint, l'avance se fait bien plus large qu'écran allumé (quarante-cinq secondes et un passage).
    avance, = nombres(r'Écran éteint, en détail avance de \d+,\d\d s en éteignant, de (\d+,\d\d) s en rallumant ; page réveillée \d+ fois, au plus tard au bout de \d+,\d\d s ; \d+ demandes? au site ; aucun arrêt', detail)
    assert avance > 60, detail


def check_exemple(browser, route, entry, width, height, capture):
    """Tant qu'aucune qaṣîda n'est publiée : une page qui le dit, le jeu d'essai marqué comme tel, et « Vérifier cet appareil »."""
    site = Site(False)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site)
    page.goto(entry + '#livres')
    # La première fois sans Internet : la page le dit, sans faire croire que rien n'est publié, et réessaie d'une touche.
    site.coupe = True
    # Chacun de ces gestes redemande la liste. On attend chaque fois que le site l'ait refusée : sans cela, sur une machine chargée, une demande partie trop tard
    # aboutit quand le réseau revient, la liste paraît d'elle-même, et le bouton que l'on veut toucher n'est plus là.
    refusee = lambda: page.expect_event('requestfailed', lambda r: r.url.endswith('/catalogue.json'))
    with refusee():
        page.locator('.lr-onglets a', has_text='Qaṣâ’id').click()
    expect(page).to_have_url(entry + '#qasaid')
    q, geste = page.locator('#qs-page'), lambda nom: page.locator(f'[data-qs="{nom}"]')
    expect(q.locator('.qs-rien')).to_contain_text('Il faut Internet pour recevoir la liste des qaṣâ’id.')
    with refusee():
        geste('revoir').click()
    expect(geste('revoir')).to_be_enabled()
    expect(geste('revoir')).to_have_text('Réessayer')
    expect(geste('revoir')).to_be_focused()  # au clavier, le bouton garde la main pendant qu'il cherche, et après
    # « Vérifier cet appareil », toujours sans Internet : son « Réessayer » la garde aussi, d'un essai à l'autre.
    with refusee():
        page.evaluate("location.hash='qasaid/essai'")
    expect(q.locator('#qs-suite')).to_contain_text('Les sons d’essai ne répondent pas.')
    geste('controle:relire').focus()
    with refusee():
        page.keyboard.press('Enter')
    expect(geste('controle:relire')).to_be_focused()
    with refusee():
        page.evaluate("location.hash='qasaid'")
    expect(q.locator('.qs-rien')).to_contain_text('Il faut Internet pour recevoir la liste des qaṣâ’id.')
    site.coupe = False
    geste('revoir').click()
    expect(q.get_by_role('heading', name='Les qaṣâ’id arrivent une par une')).to_be_visible()
    expect(q.locator('.qs-exemple')).to_contain_text('ce ne sont ni des qaṣâ’id ni de vraies récitations')
    cartes = q.locator('.qs-carte strong')
    expect(cartes).to_have_text(['La barque du pêcheur', 'Le jardin au matin'])  # comme dans un index : par ordre alphabétique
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
    # La suite s'écrit sous les essais : elle est annoncée, la page y descend, et son premier bouton reçoit la main, au-dessus de la barre du bas.
    expect(page.locator('#qs-suite')).to_have_attribute('role', 'status')
    expect(geste('controle:vitesse')).to_be_focused()
    assert page.evaluate("""()=>{const n=document.querySelector('.mobile-nav'),r=n&&getComputedStyle(n).display!=='none'?n.getBoundingClientRect():null,
     b=document.querySelector('[data-qs="controle:vitesse"]').getBoundingClientRect();return b.top>=0&&b.bottom<=(r&&r.height?r.top:innerHeight)+1}"""), ('la suite se voit sans défiler', width)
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
    if width == 393:
        check_nuit(page, geste)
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
    jusque = lambda condition, delai=6000: patienter(page, condition, delai)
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
    # Le réseau manque toujours, et un téléchargement demandé maintenant attend son retour. La voix gardée, elle, se récite : la minuterie que l'on
    # règle se lit au-dessus de l'onde, sans être cachée par cette attente qui ne la regarde pas.
    aller(f'/{JARDIN}/voix')
    geste('garder-voix:groupe-1').first.click()
    expect(q.locator('[data-voix=groupe-1] .qs-ligne')).to_contain_text('connexion coupée, reprend seule')
    aller(f'/{JARDIN}')
    geste('reglages').click()
    geste('minuterie:30').click()
    page.go_back()
    expect(page.locator('dialog.qs-feuille')).to_be_hidden()
    expect(dit).to_have_text('Arrêt dans 30 min')
    geste('reglages').click()
    geste('minuterie:0').click()
    page.go_back()
    expect(page.locator('dialog.qs-feuille')).to_be_hidden()
    aller(f'/{JARDIN}/voix')
    geste('annuler:groupe-1').click()
    expect(q.locator('[data-voix=groupe-1] .qs-gestes')).to_have_count(0)
    aller(f'/{JARDIN}')
    jusque(JOUE)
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
    # L'écran partagé, appareil debout : l'avis qui passe se pose juste au-dessus de la console, sans la recouvrir.
    page.set_viewport_size({'width': min(width, height), 'height': 400})
    jusque("window.__y===(window.__y=scrollY)")
    geste('garder').click()
    expect(avis).to_have_text('Gardée dans Favoris et notes.')
    page.wait_for_timeout(150)
    bas, haut = js("[document.querySelector('#status').getBoundingClientRect().bottom,document.querySelector('.qs-dessus').getBoundingClientRect().top]")
    assert bas <= haut + 1, ('l’avis recouvre la console', bas, haut, width)
    assert not js('window.__refus||[]') and not erreurs, (js('window.__refus'), erreurs)
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


NOM_LONG = 'Voix du début, qui ne dit que la première moitié du texte'
# La taille du texte réglée dans Android, imitée : chaque texte prend sa taille multipliée, les boîtes en pixels ne bougent pas.
GROSSIR = """F=>{for(const[x,c]of[...document.querySelectorAll('body,body *')].filter(x=>!x.closest('svg')).map(x=>[x,getComputedStyle(x)]).map(([x,c])=>[x,[parseFloat(c.fontSize),c.lineHeight]])){
 x.style.setProperty('font-size',c[0]*F+'px','important');if(c[1]!=='normal')x.style.setProperty('line-height',parseFloat(c[1])*F+'px','important')}}"""


def check_partielle(browser, route, entry, width, height, capture):
    """Une voix qui ne dit pas tous les vers, publiée depuis la dernière visite : la qaṣîda s'ouvre du premier coup, et la page dit ce que cette voix ne récite pas."""
    site = Site(True)
    hier = site.fichiers['catalogue.json'].decode()
    site.couper(BARQUE, 'voix-c', 'debut', NOM_LONG, 'kurel', [0, 1])
    site.couper(BARQUE, 'voix-c', 'croisee', 'Voix croisée', 'kurel', [0, 1, 3, 2])  # elle dit le vers 4 avant le vers 3
    page, erreurs, dehors = ouvrir(browser, route, width, height, site, f"try{{localStorage['turath.qasaid.catalogue']??={json.dumps(hier)}}}catch{{}}")
    js, q, avis, feuille = page.evaluate, page.locator('#qs-page'), page.locator('#status'), page.locator('dialog.qs-feuille')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')
    jusque = lambda condition, delai=6000: patienter(page, condition, delai)
    vers = lambda n, delai=6000: jusque(f"document.querySelector('.qs-actif')?.id==='qs-v{n}'", delai)
    debut = "+document.querySelector('#qs-curseur').value<3000"

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    def voix(nom):
        aller(f'/{BARQUE}/voix')
        geste('voix:' + nom).click()
        aller('/' + BARQUE)
        expect(q.locator('.qs-console')).to_be_visible()

    # La liste de la veille est sur l'appareil, celle du jour tarde. On touche la qaṣîda sans attendre : sa fiche d'hier n'est plus sur le site,
    # la page relit la liste, et ouvre la qaṣîda avec ce qu'elle sait désormais, même si la lecture lancée par l'accueil est arrivée la première.
    site.lent = 'catalogue.json'
    page.goto(entry + '#qasaid')
    expect(q.locator('.qs-carte small').first).to_have_text('1 voix · 1 Rajass')
    q.locator(f'.qs-carte a[href="#qasaid/{BARQUE}"]').click()
    for _ in range(160):
        if len(site.suspens) > 1:
            break
        page.wait_for_timeout(50)
    assert len(site.suspens) == 2, ('deux lectures de la liste attendent', site.demandes)
    site.lacher(1)
    jusque("localStorage['turath.qasaid.vu']")
    site.lacher()
    expect(q.locator('.qs-console')).to_be_visible()

    # Là où l'on choisit la voix, celle qui ne dit que le début l'annonce.
    aller(f'/{BARQUE}/voix')
    expect(q.locator('[data-voix=debut] .qs-ligne')).to_contain_text('2 vers sur 4')
    expect(q.locator('[data-voix=voix-c] .qs-ligne')).to_contain_text('Vers par vers')
    # Une voix qui dit le vers 4 avant le vers 3. Répéter « du vers 3 au vers 4 » ne se peut pas : la feuille se ferme, et l'avis se lit ; derrière
    # elle, il ne se verrait pas.
    voix('croisee')
    page.locator('.qs-actif [data-qs^="passage:"]').click()
    expect(feuille).to_be_visible()
    page.select_option('#qs-de', label='3')
    page.select_option('#qs-a', label='4')
    geste('boucler').click()
    expect(feuille).to_be_hidden()
    expect(avis).to_have_text('Ces vers ne se suivent pas dans cette voix.')
    pose(page)
    # Arrêtée au dernier vers du texte, l'accueil propose de recommencer : « Écouter & Suivre » repart du début, même si cette voix a encore un vers à dire.
    q.locator('#qs-v4 .qs-touche').click()
    jusque(JOUE)
    geste('lire').click()
    aller()
    expect(q.locator('.qs-une-ou')).to_have_text('Vers 4 / 4 · Recommencer')
    page.reload()
    geste('lancer:' + BARQUE).first.click()
    jusque(JOUE)
    assert js(debut), js("document.querySelector('#qs-curseur').value")
    geste('lire').click()

    # ---- La voix qui ne dit que les deux premiers vers ----
    voix('debut')
    expect(q.locator('.qs-choisie')).to_contain_text(NOM_LONG)
    # Son nom est long : c'est lui qui se coupe, et le mot de l'autre style reste entier.
    assert js("(n=>n.scrollWidth<=n.clientWidth)(document.querySelector('[data-qs=\"bascule:rajass\"]>span'))"), ('le mot « Rajass » est coupé', width)
    # Toucher un vers qu'elle ne dit pas : rien ne part, et la page le dit, au lieu de réciter un autre vers sans un mot.
    q.locator('#qs-v3 .qs-touche').click()
    expect(avis).to_have_text('Cette voix ne récite pas ce vers.')
    assert js('__sons.every(a=>a.paused)'), 'rien ne part'
    # L'autre style dit tout. De son vers 4, on revient à celle-ci : elle se place sur son dernier vers, et la page dit pourquoi.
    geste('bascule:rajass').click()
    q.locator('#qs-v4 .qs-touche').click()
    jusque(JOUE)
    vers(4)
    geste('lire').click()
    jusque('__sons.every(a=>a.paused)')
    geste('bascule:kurel').click()
    expect(avis).to_have_text(f'Kurel · {NOM_LONG} : cette voix ne récite pas le vers 4.')
    vers(2)
    # Par la page des voix aussi, seule façon de choisir entre deux voix d'un même style : la page dit pourquoi le vers a changé.
    geste('bascule:rajass').click()
    expect(avis).to_have_text('Rajass · Voix d’essai C')
    q.locator('#qs-v4 .qs-touche').click()
    jusque(JOUE)
    vers(4)
    geste('lire').click()
    jusque('__sons.every(a=>a.paused)')
    aller(f'/{BARQUE}/voix')
    geste('voix:debut').click()
    expect(avis).to_have_text(f'Kurel · {NOM_LONG} : cette voix ne récite pas le vers 4.')
    aller('/' + BARQUE)
    vers(2)
    # L'adresse d'un vers qu'elle ne dit pas : la page le montre et le dit, sans rien réciter à sa place.
    aller(f'/{BARQUE}/4')
    expect(avis).to_have_text('Cette voix ne récite pas ce vers.')
    expect(page.locator('#qs-v4')).to_be_in_viewport()
    expect(page.locator('#qs-retour')).to_have_text('Revenir au vers 2')
    assert js("document.querySelector('.qs-actif').id") == 'qs-v2' and not js('!!' + JOUE)
    # En arrivant, elle se cale plusieurs fois sur ce vers. Un doigt posé pendant ce temps la tient : on relâche sur le vers que l'on a touché. Levé, elle finit de se caler.
    aller('/' + BARQUE)
    vers(2)
    arriver = """async h=>{const attendre=n=>new Promise(r=>setTimeout(r,n)),doigt=n=>dispatchEvent(new PointerEvent(n)),dit=document.querySelector('#status');
      dit.textContent='';location.hash=h;while(!dit.textContent)await attendre(4);const cale=scrollY;"""
    tenue = js(arriver + """for(let k=0;k<4;k++){doigt('pointerdown');if(!k)scrollTo({top:0,behavior:'instant'});await attendre(100)}
      const pose=scrollY;doigt('pointerup');await attendre(400);return[cale,pose,scrollY]}""", f'qasaid/{BARQUE}/4')
    assert tenue[1] == 0 and (tenue[2] > 0 or not tenue[0]), ('la page se dérobe sous le doigt', tenue)
    # Menée ailleurs par la main, elle y reste : rien ne la ramène à ce vers.
    menee = js(arriver + """doigt('pointerdown');await attendre(30);document.querySelector('#qs-vers').dispatchEvent(new Event('touchmove',{bubbles:true}));doigt('pointercancel');
      scrollTo({top:0,behavior:'instant'});await attendre(500);return[cale,scrollY]}""", f'qasaid/{BARQUE}/4')
    assert menee[1] == 0, ('la page revient contre la main', menee)
    # Écoutée jusqu'à son dernier vers, puis l'application rouverte : « Écouter & Suivre » la reprend à son début, pas à ce seul dernier vers.
    js('__vite(3)')
    q.locator('#qs-v2 .qs-touche').click()
    jusque(JOUE)
    jusque('!' + JOUE, 9000)
    js('__vite(1)')
    aller()
    page.reload()
    geste('lancer:' + BARQUE).first.click()
    jusque(JOUE)
    assert js(debut), js("document.querySelector('#qs-curseur').value")
    geste('lire').click()
    # Un écran plus haut que le texte : la console n'est plus collée en bas, elle suit le texte. Les vers raccourcis par « Aa », elle remonte sans
    # changer de taille, et l'avis qui passe se pose encore juste au-dessus d'elle.
    page.set_viewport_size({'width': width, 'height': 1700})
    jusque("window.__y===(window.__y=scrollY)")
    geste('reglages').click()
    expect(feuille).to_be_visible()
    page.locator('[data-qr=phon]').uncheck()
    page.locator('[data-qr=trad]').uncheck()
    page.go_back()
    expect(feuille).to_be_hidden()
    assert js("document.querySelector('.qs-console').getBoundingClientRect().bottom<innerHeight-100"), 'la console suit le texte'
    geste('garder').click()
    expect(avis).to_have_text('Gardée dans Favoris et notes.')
    page.wait_for_timeout(150)
    bas, haut = js("[document.querySelector('#status').getBoundingClientRect().bottom,document.querySelector('.qs-dessus').getBoundingClientRect().top]")
    assert haut - 60 <= bas <= haut + 1, ('l’avis n’est plus juste au-dessus de la console', bas, haut, width)
    page.set_viewport_size({'width': width, 'height': height})
    # Le texte agrandi dans les réglages d'Android, jusqu'au double : l'accueil de l'onglet reste à la largeur de l'écran.
    aller()
    expect(q.locator('.qs-rubrique')).to_be_visible()
    js(GROSSIR, 2)
    assert js('document.documentElement.scrollWidth<=innerWidth+1'), ('texte doublé', js('document.documentElement.scrollWidth'), width)
    assert not js('window.__refus||[]') and not erreurs, (js('window.__refus'), erreurs)
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


def check_surprises(browser, route, entry, width, height):
    """Ce qui change pendant que l'on regarde ou que l'on écoute : une qaṣîda publiée depuis la dernière lecture de la liste, un texte publié à nouveau
    avec une ligne de plus, puis un appareil qui ne sait plus lire le flux."""
    site = Site(True)
    hier = json.loads(site.fichiers['catalogue.json'])
    hier['qasaid'] = [x for x in hier['qasaid'] if x['id'] != BARQUE]
    page, erreurs, dehors = ouvrir(browser, route, width, height, site,
                                   PANNE + f"try{{localStorage['turath.qasaid.catalogue']??={json.dumps(json.dumps(hier, ensure_ascii=False))}}}catch{{}}")
    js, q, avis, dit, feuille = page.evaluate, page.locator('#qs-page'), page.locator('#status'), page.locator('#qs-dit'), page.locator('dialog.qs-feuille')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')
    jusque = lambda condition, delai=6000: patienter(page, condition, delai)
    vers = lambda n, delai=6000: jusque(f"document.querySelector('.qs-actif')?.id==='qs-v{n}'", delai)

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    def retenues(n):
        for _ in range(160):
            if len(site.suspens) >= n:
                break
            page.wait_for_timeout(50)
        assert len(site.suspens) == n, (n, 'lectures de la liste en attente', site.demandes)

    # La liste gardée date d'hier : la barque n'y est pas encore, et celle du jour tarde. On suit l'adresse de la barque : la page relit la liste. La
    # lecture lancée par l'accueil arrive la première, celle de la qaṣîda n'apprend alors plus rien de neuf : la qaṣîda s'ouvre quand même.
    site.lent = 'catalogue.json'
    page.goto(entry + '#qasaid')
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    aller('/' + BARQUE)
    retenues(2)
    site.lacher(1)
    jusque("localStorage['turath.qasaid.vu']")
    site.lacher()
    expect(q.locator('.qs-console')).to_be_visible()
    expect(q.locator('.qs-actif .qs-trad')).to_be_visible()

    # On écoute le vers 3 du jardin, lentement, en répétant les vers 3 et 4. Le texte est publié à nouveau avec une ligne de plus avant eux :
    # l'enregistrement est le même, et ce que la voix dit en ce moment est devenu le vers 4.
    aller('/' + JARDIN)
    expect(page.locator('#qs-v8')).to_be_attached()
    js('__vite(.1)')
    q.locator('#qs-v3 .qs-touche').click()
    jusque(JOUE)
    vers(3)
    entendu = q.locator('.qs-actif .qs-trad').inner_text()
    page.locator('.qs-actif [data-qs^="passage:"]').click()
    page.select_option('#qs-de', label='3')
    page.select_option('#qs-a', label='4')
    geste('boucler').click()
    expect(feuille).to_be_hidden()
    expect(dit).to_have_text('Vers 3 à 4 · 1re fois sur 3')
    site.inserer(JARDIN, 1)
    # L'accueil relit la liste. Au clavier, la main est sur un filtre quand la nouvelle liste arrive : ce qui a changé se met à jour, et le filtre ne bouge pas.
    js("localStorage.removeItem('turath.qasaid.vu')")
    site.lent = 'catalogue.json'
    aller()
    expect(q.locator('.qs-une-ou')).to_have_text('Vers 3 / 8 · Reprendre')
    geste('style:kurel').focus()
    js("""window.__filtre=document.querySelector('[data-qs="style:kurel"]')""")
    retenues(1)
    site.lacher()
    expect(q.locator('.qs-une-ou')).to_have_text('Vers 3 / 9 · Reprendre')
    expect(geste('style:kurel')).to_be_focused()
    assert js('__filtre.isConnected'), 'le filtre est resté le même'
    # De retour au texte : l'écran suit ce qui s'entend, le passage répété et la place retenue aussi.
    aller('/' + JARDIN)
    expect(page.locator('#qs-ou')).to_have_text('Vers 4 / 9')
    expect(q.locator('.qs-actif .qs-trad')).to_have_text(entendu)
    expect(dit).to_have_text('Vers 4 à 5 · 1re fois sur 3')
    jusque(JOUE)  # la récitation continue : elle reprend dès que le son repart
    jusque(f"JSON.parse(localStorage['turath.qasaid.1']).q['{JARDIN}'].vers===3")
    vers(4)

    # ---- L'appareil ne sait plus lire le flux : la lecture simple prend la suite, sans oublier la minuterie ni le passage répété ----
    geste('reglages').click()
    geste('minuterie:30').click()
    page.go_back()
    expect(feuille).to_be_hidden()
    expect(dit).to_have_text('Vers 4 à 5 · 1re fois sur 3 · arrêt dans 30 min')
    js('window.__casse=true')
    q.locator('#qs-v5 .qs-touche').click()
    expect(avis).to_have_text('Lecture simple activée pour cet appareil.')
    vers(5)
    jusque(JOUE)
    expect(dit).to_have_text('Vers 4 à 5 · 1re fois sur 3 · arrêt dans 30 min')
    geste('reglages').click()
    expect(feuille).to_contain_text('dans 30 min')
    page.go_back()
    expect(feuille).to_be_hidden()
    geste('lire').click()
    jusque('__sons.every(a=>a.paused)')
    assert not js('window.__refus||[]') and not erreurs, (js('window.__refus'), erreurs)
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


def check_echelle(browser, route, entry, width, height, capture):
    """Un grand catalogue : plus de trois cents titres et deux recueils. La liste se dessine par tranches, un recueil tient en une ligne, on retrouve la
    ligne que l'on avait quittée, et les parties d'une œuvre s'enchaînent sans que l'écoute s'arrête."""
    site = Site(True)
    site.etendre()
    page, erreurs, dehors = ouvrir(browser, route, width, height, site, ALEAS)
    js, q, avis, feuille = page.evaluate, page.locator('#qs-page'), page.locator('#status'), page.locator('dialog.qs-feuille')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')
    jusque = lambda condition, delai=6000: attendre(page, condition, delai)
    vers = lambda n, delai=6000: jusque(f"document.querySelector('.qs-actif')?.id==='qs-v{n}'", delai)
    lignes = lambda: js("document.querySelectorAll('#qs-liste>article').length")
    dits = lambda: js('window.TurathQasaid.dits.map(x=>x.etat)')
    haut, chemin, fleche = q.locator('.qs-haut h1'), q.locator('.qs-chemin span'), q.locator('.qs-haut>a.qs-rond')

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    def enchainer(oui):
        geste('reglages').click()
        expect(feuille).to_be_visible()
        page.locator('[data-qr=enchaine]').set_checked(oui)
        page.go_back()
        expect(feuille).to_be_hidden()

    def dernier_vers(n=4):
        """La partie depuis son dernier vers, les sons quatre fois plus vite."""
        js('__vite(4)')
        q.locator(f'#qs-v{n} .qs-touche').click()
        jusque(JOUE)

    def suite_venue(adresse=f'#qasaid/{JARDIN}'):
        """La partie 2 a pris la suite, et l'adresse l'a suivie."""
        jusque(f"location.hash==='{adresse}'&&window.TurathQasaid.dits.at(-1).titre==='Le jardin au matin'&&__sons.some(a=>!a.paused)", 15000)
        js('__vite(1)')

    def taire():
        geste('lire').click()
        jusque('__sons.every(a=>a.paused)')

    # ---- L'accueil : 327 qaṣâ’id en 324 lignes, dont les premières seulement sont dessinées ----
    page.goto(entry + '#qasaid')
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    expect(q.locator('.qs-une-dans')).to_have_text('Les saisons du verger · partie 2 / 5')
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('324')
    n = lignes()
    assert n in (40, 80), ('la liste se dessine par tranches de quarante', n)
    expect(q.locator('#qs-encore small')).to_have_text(f'Encore {324 - n} lignes')
    noeuds = js("document.querySelectorAll('#qs-page *').length")
    assert noeuds < 2600, ('trop d’éléments pour une liste à peine déroulée', noeuds)
    lisible(page, '#qs-page', ('grand catalogue', width))
    capture(page, f'Qasaid-catalogue-{width}')

    # ---- La recherche : un titre parmi trois cents, une partie sortie de son œuvre, une œuvre par son nom ----
    mots = q.locator('#qs-mots')
    geste('chercher').click()
    mots.fill('xylophone')
    expect(q.locator('.qs-rubrique h2')).to_have_text('Résultats 13')
    expect(q.locator('#qs-liste>article')).to_have_count(13)
    mots.fill('la barque')
    expect(q.locator('#qs-liste>article')).to_have_count(1)
    expect(q.locator('#qs-liste .qs-dans')).to_have_text('Les saisons du verger · partie 1 / 5')
    # Ouverte depuis une liste, une partie y ramène : la flèche du haut refait le chemin à l'envers, vers les résultats que l'on avait quittés.
    q.locator(f'#qs-liste a[href="#qasaid/{BARQUE}"]').click()
    expect(chemin).to_have_text('Partie 1 / 5')
    expect(fleche).to_have_attribute('aria-label', 'Retour aux qaṣâ’id')
    fleche.click()
    expect(mots).to_have_value('la barque')
    expect(q.locator('#qs-liste>article')).to_have_count(1)
    page.go_forward()  # aucune page de plus : la partie est encore devant
    expect(chemin).to_have_text('Partie 1 / 5')
    page.go_back()
    expect(mots).to_have_value('la barque')
    mots.fill('saisons verger')
    expect(q.locator('#qs-liste>article')).to_have_count(1)
    expect(q.locator('#qs-liste>article.qs-recueil small').first).to_have_text('2 parties sur 5')
    geste('chercher').click()  # refermer la recherche l'efface
    expect(mots).to_be_hidden()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('324')
    expect(q.locator('#qs-liste>article')).to_have_count(n)

    # ---- « Afficher la suite », au clavier : quarante lignes de plus, et la main sur la première d'entre elles ----
    js("document.querySelector('[data-qs=\"encore-liste\"]').focus({preventScroll:true})")
    page.keyboard.press('Enter')
    expect(q.locator('#qs-liste>article')).to_have_count(n + 40)
    assert js("n=>document.activeElement.closest('article')===document.querySelector('#qs-liste').children[n]", n), 'la main va à la première ligne nouvelle'
    # En descendant, la suite arrive d'elle-même : l'œuvre en parties est loin dans l'ordre alphabétique.
    oeuvre = q.locator(f'#qs-liste>article[data-r="{SUITE}"]')
    for _ in range(60):
        if oeuvre.count():
            break
        js('scrollTo(0,document.documentElement.scrollHeight)')
        page.wait_for_timeout(100)
    expect(oeuvre).to_have_count(1)
    deroulees = lignes()
    assert 160 <= deroulees < 324, deroulees
    expect(oeuvre.locator('small').first).to_have_text('2 parties sur 5')
    expect(q.locator(f'#qs-liste>article[data-r="{CAHIER}"] small:not(.qs-aussi)').first).to_have_text('3 poèmes')
    oeuvre.scroll_into_view_if_needed()
    jusque("window.__y===(window.__y=scrollY)")
    js("addEventListener('click',()=>{window.__la=scrollY},{capture:true,once:true})")
    oeuvre.locator('a').first.click()

    # ---- La page de l'œuvre : ses parties publiées, à leur rang ----
    expect(haut).to_have_text('Les saisons du verger')
    expect(q.locator('.qs-haut p')).to_contain_text('2 parties sur 5')
    expect(q.locator('#qs-liste>article')).to_have_count(2)
    expect(q.locator('.qs-une h2')).to_have_text('La barque du pêcheur')
    expect(q.locator('.qs-une-dans')).to_have_text('Les saisons du verger · partie 1 / 5')
    lisible(page, '#qs-page', ('recueil', width))
    capture(page, f'Qasaid-recueil-{width}')
    q.locator(f'#qs-liste a[href="#qasaid/{BARQUE}"]').click()
    expect(chemin).to_have_text('Partie 1 / 5')
    expect(fleche).to_have_attribute('aria-label', 'Retour à Les saisons du verger')
    expect(q.locator('.qs-haut p')).to_have_text('Partie 1 / 5 · Vers 1 / 4')  # toujours sous les yeux, même quand le texte a défilé
    expect(q.locator('.qs-voisines small')).to_have_text('Partie suivante')
    expect(q.locator('.qs-voisines strong')).to_have_text('Le jardin au matin')
    lisible(page, '#qs-page', ('partie', width))
    capture(page, f'Qasaid-partie-{width}')

    # ---- La flèche du haut refait le chemin à l'envers : l'œuvre, puis l'accueil à la ligne que l'on avait quittée ----
    fleche.click()
    expect(haut).to_have_text('Les saisons du verger')
    page.go_forward()  # la flèche n'a pas ouvert une page de plus : celle que l'on vient de quitter est encore devant
    expect(chemin).to_have_text('Partie 1 / 5')
    page.go_back()
    expect(haut).to_have_text('Les saisons du verger')
    # La liste revient déroulée d'un coup, sans attendre que l'on redescende : ce qui est lu ici l'est juste après que la page l'a redessinée.
    js("addEventListener('hashchange',()=>{window.__aussitot=document.querySelectorAll('#qs-liste>article').length},{once:true})")
    fleche.click()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('324')
    jusque('Math.abs(scrollY-window.__la)<4')
    assert js('window.__aussitot') >= deroulees, ('la liste est restée déroulée', js('window.__aussitot'), deroulees)
    expect(oeuvre).to_be_in_viewport()

    # ---- La liste est publiée à nouveau pendant qu'on la lit : ce que l'on a sous les yeux ne bouge pas, et la main reste où elle est ----
    def trois_de_plus_une_de_moins(catalogue):
        l = catalogue['qasaid']
        l.remove(next(x for x in l if x['id'] == 'essai-0025'))
        l += [site.ordinaire(l[0]['maitre'], 9000 + i, titre) for i, titre in enumerate(('Abri d’essai', 'Agave d’essai', 'Zébrure d’essai'))]

    la = "document.querySelector('#qs-liste>article[data-r=\"" + SUITE + "\"]')"
    oeuvre.locator('a').first.focus()
    page.wait_for_timeout(100)
    deroulees, place = lignes(), js(la + '.getBoundingClientRect().top')
    js(f'window.__ligne={la}')
    site.republier(trois_de_plus_une_de_moins)
    js("localStorage.removeItem('turath.qasaid.vu');dispatchEvent(new Event('online'))")
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')
    expect(q.locator('#qs-liste>article strong').first).to_have_text('Abri d’essai')
    expect(q.locator('#qs-liste>article[data-q="essai-0025"]')).to_have_count(0)
    assert abs(js(la + '.getBoundingClientRect().top') - place) < 2, ('la ligne sous les yeux a bougé', place, js(la + '.getBoundingClientRect().top'))
    assert js(f'{la}===__ligne&&__ligne.contains(document.activeElement)'), 'la ligne est restée la même, et la main dessus'
    assert lignes() >= deroulees, (lignes(), deroulees)

    # ---- « Choisir la voix », puis la flèche du haut : le lecteur prend la place de la page des voix, et la flèche suivante ramène à l'œuvre ----
    oeuvre.locator('a').first.click()
    expect(haut).to_have_text('Les saisons du verger')
    longueur = js('history.length')
    q.locator('.qs-une a[href$="/voix"]').click()
    expect(haut).to_have_text('Voix & Hors-ligne')
    pages = js('history.length')
    fleche.click()
    expect(chemin).to_have_text('Partie 1 / 5')
    fleche.click()
    expect(haut).to_have_text('Les saisons du verger')
    assert js('history.length') == pages <= longueur + 1, ('aucune page de plus', longueur, pages)
    page.go_back()  # et le retour d'Android ne repasse par aucun écran déjà quitté
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')

    # ---- Les parties s'enchaînent ----
    # « Enchaîner » décoché : la partie 1 finit, rien ne suit, et l'écoute s'arrête.
    aller('/' + BARQUE)
    expect(q.locator('.qs-console')).to_be_visible()
    enchainer(False)
    dernier_vers()
    jusque('!' + JOUE, 12000)
    page.wait_for_timeout(400)
    assert js('location.hash') == '#qasaid/' + BARQUE and not js('!!' + JOUE), 'rien ne s’enchaîne'
    assert dits()[-1] == 'arret', dits()
    # Coché, sans Internet : la suite n'est pas sur l'appareil, et la page le dit.
    enchainer(True)
    site.coupe = True
    js("sessionStorage.horsligne='1'")
    dernier_vers()
    expect(avis).to_have_text('Sans Internet : la suite n’est pas sur l’appareil.', timeout=15000)
    assert js('location.hash') == '#qasaid/' + BARQUE
    # Le réseau revenu : la partie 2 commence, avec la voix du même style, sans que le service d'Android entende « arrêt ».
    site.coupe = False
    js("sessionStorage.removeItem('horsligne')")
    # Deux pages neuves, pour que plus rien ne reste « devant » : dès lors, toute page ajoutée allonge l'historique.
    aller()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')
    aller('/' + BARQUE)
    expect(chemin).to_have_text('Partie 1 / 5')
    avant, longueur = len(dits()), js('history.length')
    dernier_vers()
    geste('lire').focus()
    suite_venue()
    expect(avis).to_have_text('Partie suivante : Le jardin au matin')
    expect(chemin).to_have_text('Partie 2 / 5')
    expect(q.locator('.qs-choisie')).to_contain_text('Voix d’essai A')
    expect(geste('lire')).to_be_focused()  # la page a été refaite : la main est restée sur « Mettre en pause »
    vers(1, 12000)
    assert 'arret' not in dits()[avant:], dits()[avant:]
    dit = js('window.TurathQasaid.dits.at(-1)')
    assert dit['titre'] == 'Le jardin au matin' and dit['sous'].startswith('Partie 2 / 5 · Vers 1 / 8 · Voix d’essai A'), dit
    assert js('history.length') == longueur, 'la suite remplace la page, sans en ajouter'
    # La partie 3 n'est pas encore publiée : l'écoute s'arrête à la fin de la partie 2, et la page dit pourquoi.
    dernier_vers(8)
    expect(avis).to_have_text('La partie 3 n’est pas encore là : la récitation s’arrête ici.', timeout=15000)
    jusque('__sons.every(a=>a.paused)')
    assert dits()[-1] == 'arret', dits()[-3:]
    # « Partie précédente », sous le texte : elle remplace la page elle aussi.
    geste('partie:' + BARQUE).click()
    expect(chemin).to_have_text('Partie 1 / 5')
    assert js('history.length') == longueur

    # La page des voix est ouverte quand la partie finit, et la voix que l'on y voit n'est pas dans la suivante : l'écoute continue, la page suit,
    # et le retour montre la partie que l'on entend, sans couper le son.
    dernier_vers()
    q.locator('.qs-choisie').click()
    expect(q.locator('#qs-listevoix article')).to_have_count(1)
    suite_venue(f'#qasaid/{JARDIN}/voix')
    expect(q.locator('#qs-listevoix article')).to_have_count(5)
    page.go_back()
    expect(chemin).to_have_text('Partie 2 / 5')
    jusque(JOUE)
    assert js('location.hash') == '#qasaid/' + JARDIN
    taire()

    # Une feuille est ouverte quand la partie finit : elle se ferme, et le retour mène à la liste, pas à la partie finie.
    geste('partie:' + BARQUE).click()
    expect(chemin).to_have_text('Partie 1 / 5')
    dernier_vers()
    geste('reglages').click()
    expect(feuille).to_be_visible()
    suite_venue()
    expect(feuille).to_be_hidden()
    expect(chemin).to_have_text('Partie 2 / 5')
    page.go_back()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')
    assert js('__sons.some(a=>!a.paused)'), 'le retour à la liste ne coupe pas l’écoute'
    page.go_forward()
    expect(chemin).to_have_text('Partie 2 / 5')
    taire()

    # « Suivant », au dernier vers : la partie suivante, même quand elles ne s'enchaînent pas d'elles-mêmes ; en pause, elle s'ouvre sans se lancer.
    geste('partie:' + BARQUE).click()
    expect(chemin).to_have_text('Partie 1 / 5')
    enchainer(False)
    dernier_vers()
    expect(geste('pas:1')).to_have_attribute('aria-label', 'Partie suivante')
    geste('pas:1').click()
    suite_venue()
    taire()
    geste('partie:' + BARQUE).click()
    expect(chemin).to_have_text('Partie 1 / 5')
    q.locator('#qs-v4 .qs-touche').click()
    jusque(JOUE)
    taire()
    geste('pas:1').click()
    expect(chemin).to_have_text('Partie 2 / 5')
    page.wait_for_timeout(300)
    assert js('__sons.every(a=>a.paused)'), 'en pause, la suite s’ouvre sans se lancer'
    enchainer(True)

    # ---- Les favoris : un filtre de plus à l'accueil, dès qu'il y en a un ; il se croise avec les autres ----
    aller()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')
    expect(geste('favoris')).to_have_count(0)
    aller('/' + JARDIN)
    geste('garder').click()
    expect(avis).to_have_text('Gardée dans Favoris et notes.')
    aller()
    geste('favoris').click()
    expect(geste('favoris')).to_have_attribute('aria-pressed', 'true')
    # La partie favorite a sa propre carte, avec son signet et sa place dans l'œuvre : c'est elle que lance le bouton, pas la première partie.
    expect(q.locator('#qs-liste>article')).to_have_count(1)
    expect(q.locator('#qs-liste>article strong')).to_have_text(re.compile('^Le jardin au matin'))
    expect(q.locator('#qs-liste .qs-aimee')).to_have_attribute('aria-label', 'Dans tes favoris')
    expect(q.locator('#qs-liste .qs-dans')).to_have_text('Les saisons du verger · partie 2 / 5')
    expect(geste('lancer:' + JARDIN)).to_have_count(1)
    expect(q.locator('.qs-une')).to_have_count(0)
    lisible(page, '#qs-page', ('favoris', width))
    capture(page, f'Qasaid-favoris-{width}')
    geste('style:kurel').click()  # la seule favorite a des voix Kurel : elle reste
    expect(q.locator('#qs-liste>article')).to_have_count(1)
    geste('gardees').click()      # mais rien n'est gardé en entier
    expect(q.locator('.qs-rien strong')).to_have_text('Aucun de tes favoris ne répond à ces filtres.')
    geste('tout').click()
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('326')
    expect(geste('favoris')).to_have_attribute('aria-pressed', 'false')

    # ---- La grande liste, l'œuvre, une de ses parties et les favoris : lisibles dans les trois thèmes, et sans débordement en affichage agrandi ----
    def lieux():
        for lieu, attendu in (('', '#qs-encore'), ('/recueil/' + SUITE, '#qs-liste .qs-etape'), ('/' + BARQUE, '.qs-voisines')):
            aller(lieu)
            page.wait_for_selector(attendu)
            page.wait_for_timeout(120)
            yield lieu
        aller()
        geste('favoris').click()
        page.wait_for_selector('#qs-liste .qs-aimee')
        yield 'favoris'
        geste('favoris').click()

    page.emulate_media(reduced_motion='reduce')  # les fondus de couleur ne sont pas à mesurer en chemin
    for theme in THEMES:
        poser_theme(page, theme)
        for lieu in lieux():
            # Le numéro d'une partie est écrit en brun sur une étoile d'or, la même dans les trois thèmes : un dessin, que la mesure du contraste ne voit pas.
            lisible(page, '#qs-page', ('échelle', theme, lieu, width), '.qs-badge')
    for zoom in (1.3, 1.5):
        js('z=>localStorage.setItem("turath.affichage.1",JSON.stringify({zoom:z}))', zoom)
        page.reload()
        for lieu in lieux():
            assert js('document.documentElement.scrollWidth<=innerWidth+1'), ('échelle, agrandi', zoom, lieu, width)
    assert not js('window.__refus||[]') and not erreurs, (js('window.__refus'), erreurs)
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()


def check_qasaid(browser, route, entry, width, height, capture):
    check_decoupe()
    check_exemple(browser, route, entry, width, height, capture)
    check_aleas(browser, route, entry, width, height, capture)
    check_partielle(browser, route, entry, width, height, capture)
    check_surprises(browser, route, entry, width, height)
    check_echelle(browser, route, entry, width, height, capture)
    site = Site(True)
    page, erreurs, dehors = ouvrir(browser, route, width, height, site)
    js, vue = page.evaluate, lambda n: capture(page, f'Qasaid-{n}-{width}')
    geste = lambda nom: page.locator(f'[data-qs="{nom}"]')

    def aller(suite=''):
        js('h=>{location.hash=h}', 'qasaid' + suite)

    def jusque(condition, delai=6000):
        patienter(page, condition, delai)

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
    # La liste est entière et rangée comme un index : celle que la carte du haut met en avant y garde sa place.
    expect(q.locator('.qs-carte strong')).to_have_text(['La barque du pêcheur', 'Le jardin au matin'])
    expect(q.locator('.qs-carte small').first).to_have_text('1 voix · 1 Rajass')
    expect(q.locator('.qs-rubrique h2 small')).to_have_text('2')
    assert not site.voix(), 'aucun son ne part sans qu’on le demande'
    page.wait_for_timeout(200)
    vue('accueil')
    # Le style, le cheikh, la recherche sans accents, les qaṣâ’id gardées.
    geste('style:kurel').click()
    expect(q.locator('.qs-carte')).to_have_count(0)
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    geste('style:rajass').click()
    expect(q.locator('.qs-carte')).to_have_count(2)
    geste('style:tous').click()
    geste('maitre:Second jeu d’essai').click()
    expect(q.locator('.qs-une h2')).to_have_text('La barque du pêcheur')
    geste('maitre:cheikh-ibrahim-niass').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune qaṣîda publiée pour l’instant')
    expect(q.locator('.qs-rien a')).to_have_attribute('href', '#patrimoine/cheikh-ibrahim-niass')
    geste('tout').click()
    expect(geste('style:tous')).to_be_focused()  # la page est refaite : la main va au premier filtre, pas tout en haut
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
    # Un même vers qui dure : cinq minutes après ses dernières nouvelles, la page les redonne au service d'Android, qui sans elles laisserait l'appareil s'endormir.
    # Le son presque arrêté, rien d'autre ne la fait parler : ni un autre vers, ni l'autre moitié.
    js('__vite(.07)')
    redit = js('''()=>new Promise(r=>{const vrai=Date.now,n=TurathQasaid.dits.length,voir=()=>{if(TurathQasaid.dits.length>n){Date.now=vrai;r([TurathQasaid.dits[n-1],TurathQasaid.dits.splice(n,1)[0]])}
      else requestAnimationFrame(voir)};Date.now=()=>vrai.call(Date)+3e5;voir();setTimeout(()=>{Date.now=vrai;r([TurathQasaid.dits[n-1],null])},2000)})''')
    js('__vite(4)')
    assert redit == [{'etat': 'lecture', 'titre': 'Le jardin au matin', 'sous': 'Vers 2 / 8 · Groupe d’essai 1'}] * 2, redit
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
    expect(page.locator('#qs-t')).to_have_attribute('aria-live', 'off')  # il change à chaque seconde : un lecteur d'écran ne le lit pas tout seul
    # Au clavier, la main est sur un bouton du vers en cours quand la récitation passe à un autre : elle reste sur ce vers.
    page.locator('.qs-actif [data-qs^="marquer:"]').focus()
    js("""document.querySelector('.qs-console [data-qs="pas:-1"]').click()""")
    vers(5)
    assert js('document.activeElement.dataset.qs') == 'vers:5', js('document.activeElement.outerHTML.slice(0,90)')
    js("""document.querySelector('.qs-console [data-qs="pas:1"]').click()""")
    vers(6)
    # Quand la main mène la page ailleurs, elle ne revient pas toute seule : un bouton le propose.
    page.mouse.move(width // 2, height // 3)
    page.mouse.wheel(0, -900)
    expect(page.locator('#qs-retour')).to_have_text('Revenir au vers 6')
    geste('retour').click()
    expect(page.locator('#qs-retour')).to_be_hidden()
    # Un doigt posé tient la page : si la récitation change de vers entre l'appui et le lâcher, rien ne se dérobe sous lui ; la page suit juste après.
    au_calme()
    place = js('scrollY')
    page.mouse.move(2, height // 3)
    page.mouse.down()
    js("""document.querySelector('.qs-console [data-qs="pas:-1"]').click()""")
    vers(5)
    page.wait_for_timeout(300)
    assert js('scrollY') == place, 'la page a bougé sous le doigt'
    page.mouse.up()
    jusque(f'scrollY!=={place}')
    js("""document.querySelector('.qs-console [data-qs="pas:1"]').click()""")
    vers(6)
    # La barre d'espace sur un bouton l'actionne, sans lâcher le vers suivi ; ailleurs, elle fait défiler la page, et le suivi s'arrête.
    geste('garder').focus()
    for dit in ('Gardée dans Favoris et notes.', 'Retirée des favoris.'):
        page.keyboard.press('Space')
        expect(page.locator('#status')).to_have_text(dit)
        expect(page.locator('#qs-retour')).to_be_hidden()
    page.locator('.qs-actif .qs-touche').focus()
    page.keyboard.press('PageUp')
    expect(page.locator('#qs-retour')).to_have_text('Revenir au vers 6')
    geste('retour').click()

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
    expect(petit.locator('.qs-etoile')).to_be_visible()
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
    # « Vérifier cet appareil », ouvert pendant l'écoute, ne prend pas les boutons de l'avis à la récitation.
    js("TurathQasaid.dire('lire')")
    jusque(JOUE)
    aller('/essai')
    expect(page.locator('#qs-essais')).to_be_attached()
    js("TurathQasaid.dire('pause')")
    jusque('__sons.every(a=>a.paused)')
    aller('/' + JARDIN + '/2')
    vers(2)

    # ---- Voix & Hors-ligne ----
    aller(f'/{JARDIN}/voix')
    lignes = q.locator('#qs-listevoix article')
    expect(lignes).to_have_count(5)
    expect(q.locator('.qs-titre')).to_have_text(['Kurel · récitation en groupe (3)', 'Rajass · récitation solo (2)'], ignore_case=True)
    expect(q.locator('.qs-segments button')).to_have_text(['Tous (5)', 'Kurel · Groupe (3)', 'Rajass · Solo (2)'])
    # La place de l'avis qui passe suit la barre du bas, même quand la liste raccourcit sans que la barre change de taille.
    place = "Math.abs(parseFloat(getComputedStyle(document.body).getPropertyValue('--qs-avis'))-(innerHeight-document.querySelector('#qs-bas').getBoundingClientRect().top+8))<1.5"
    jusque(place)
    geste('segment:rajass').click()
    expect(lignes).to_have_count(2)
    jusque(place)
    geste('segment:tous').click()
    page.wait_for_timeout(200)
    jusque(place)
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
    # L'avis qui passe se pose au-dessus de la barre du bas, où qu'elle soit : une liste courte la laisse au milieu de l'écran.
    expect(page.locator('#status')).to_contain_text('prête hors-ligne')
    page.wait_for_timeout(150)
    bas, haut = js("[document.querySelector('#status').getBoundingClientRect().bottom,document.querySelector('#qs-bas').getBoundingClientRect().top]")
    assert bas <= haut + 1, ('l’avis recouvre le bas de la page des voix', bas, haut, width)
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
    jusque(JOUE)  # la voix est vraiment repartie : sans cela, sur un appareil lent, « elle ne joue plus » est déjà vrai avant qu'elle commence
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
    assert (js('document.activeElement.dataset.qs') or '').startswith('effacer:'), 'la liste est refaite : la main passe à une voix qui reste'
    geste('vider').click()
    geste('vider-oui').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune voix gardée')
    # Ce qui n'est plus publié quitte l'appareil, même quand la liste n'apporte rien de nouveau. La qaṣîda est retirée, et l'appareil connaît déjà
    # la liste du jour : ici, celle qu'une version d'avant gardait dans la mémoire partagée, plus récente que celle de la base de l'onglet.
    # Le site dit la même chose ; ce qui restait de cette qaṣîda s'en va pourtant à cette lecture.
    aller('/' + JARDIN + '/2')
    q.locator('#qs-v2 .qs-touche').click()
    jusque("document.querySelector('#qs-page.qs-joue') && document.querySelector('#qs-v2').classList.contains('qs-la')")
    geste('lire').click()
    aller('/cache')
    expect(q.locator('.qs-garde')).to_have_count(1)
    entiere = site.fichiers['catalogue.json']
    sans = json.loads(entiere)
    sans.update(du='2026-01-03', qasaid=[x for x in sans['qasaid'] if x['id'] != JARDIN])
    site.fichiers['catalogue.json'] = json.dumps(sans, ensure_ascii=False).encode()
    js("c=>{localStorage['turath.qasaid.catalogue']=c;localStorage.removeItem('turath.qasaid.vu')}", site.fichiers['catalogue.json'].decode())
    page.reload()
    expect(q.locator('.qs-garde')).to_have_count(1)
    # Cette liste d'avant est reprise dans la base de l'onglet, puis ôtée de la mémoire que se partagent toutes les rubriques.
    jusque("!('turath.qasaid.catalogue' in localStorage)")
    assert js(LISTE_GARDEE) == '2026-01-03'
    lues = sum(nom == 'catalogue.json' for nom, _ in site.demandes)
    aller()
    expect(q.locator('.qs-une h2')).to_have_text('La barque du pêcheur')
    jusque("localStorage['turath.qasaid.vu']")
    assert sum(nom == 'catalogue.json' for nom, _ in site.demandes) == lues + 1
    aller('/cache')
    expect(q.locator('.qs-rien')).to_contain_text('Aucune voix gardée')
    # Elle est publiée à nouveau, écoutée à nouveau. La liste vit dans sa propre base, et l'application n'en embarque aucune :
    # au redémarrage, sans réseau, elle est là, et rien de ce qui est gardé ne s'efface faute de nouvelles.
    site.fichiers['catalogue.json'] = json.dumps({**json.loads(entiere), 'du': '2026-01-04'}, ensure_ascii=False).encode()
    js("localStorage.removeItem('turath.qasaid.vu')")
    aller()
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    aller('/' + JARDIN + '/2')
    q.locator('#qs-v2 .qs-touche').click()
    jusque("document.querySelector('#qs-page.qs-joue') && document.querySelector('#qs-v2').classList.contains('qs-la')")
    geste('lire').click()
    aller('/cache')
    expect(q.locator('.qs-garde')).to_have_count(1)
    assert js("!('turath.qasaid.catalogue' in localStorage)") and js(LISTE_GARDEE) == '2026-01-04'
    site.coupe = True
    js("localStorage.removeItem('turath.qasaid.vu')")
    page.reload()
    expect(q.locator('.qs-garde')).to_have_count(1)
    aller()
    expect(q.locator('.qs-une h2')).to_have_text('Le jardin au matin')
    expect(q.locator('.qs-carte strong')).to_have_text(['La barque du pêcheur', 'Le jardin au matin'])
    aller('/cache')
    expect(q.locator('.qs-garde')).to_have_count(1)
    site.coupe = False
    geste('vider').click()
    geste('vider-oui').click()
    expect(q.locator('.qs-rien')).to_contain_text('Aucune voix gardée')
    aller('/' + JARDIN)
    expect(q.locator('.qs-console')).to_be_visible()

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
    expect(page.locator(f'#qs-reprise a[href="#qasaid/{JARDIN}"]')).to_contain_text('Le jardin au matin')
    expect(page.locator(f'#qs-reprise [data-qs="plonger:{JARDIN}"]')).to_be_visible()
    page.goto(entry + '#parametres')
    page.get_by_role('button', name='Sauvegarder').click()
    jusque('!!window.copie')
    copie = js('window.copie')
    gardee = json.loads(copie)['contenu']['qasaid']['q'][JARDIN]
    assert gardee['voix'] == 'voix-b' and gardee['garde'] is True and gardee['marques'] == [5] and len(copie) < 60000, (gardee, len(copie))
    # Cette sauvegarde, rendue pendant qu'une qaṣîda écoutée est en pause : tout revient, et la qaṣîda s'ouvre comme avant.
    aller('/' + JARDIN + '/2')
    q.locator('#qs-v2 .qs-touche').click()
    jusque(JOUE)
    geste('lire').click()
    jusque('__sons.every(a=>a.paused)')
    js("location.hash='parametres'")
    page.set_input_files('#rg-fichier', files=[{'name': 'turath.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
    page.locator('[data-rg-faire=restaurer]').click()
    expect(page.locator('#rg-venu')).to_contain_text('Tout est restauré.')
    aller('/' + JARDIN)
    expect(q.locator('.qs-console')).to_be_visible()
    expect(q.locator('#qs-v2 .qs-touche')).to_be_visible()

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
    # En affichage agrandi, sur un téléphone, le petit lecteur est étroit : son ornement s'efface, et le titre se lit.
    aller('/' + JARDIN + '/2')
    q.locator('#qs-v2 .qs-touche').click()
    jusque("document.querySelector('#qs-page.qs-joue')")
    js("location.hash='livres'")
    expect(petit).to_contain_text('Le jardin au matin')
    etroit = js("document.querySelector('#qs-mini').clientWidth<=300")
    assert etroit == (width < 600), (js("document.querySelector('#qs-mini').clientWidth"), width)
    assert js("getComputedStyle(document.querySelector('#qs-mini .qs-etoile')).display==='none'") == etroit, ('ornement du petit lecteur', width)
    petit.locator('[data-qs=lire]').click()
    assert not js('window.__refus||[]'), js('window.__refus')
    assert not erreurs, erreurs
    assert not dehors, dehors
    page.unroute_all(behavior='ignoreErrors')
    page.close()
    print('PASS qaṣâ’id synchronisées', width, flush=True)
