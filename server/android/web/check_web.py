"""L'édition web (iPhone, iPad, navigateur) à la taille d'un iPhone 14.

    python3 server/android/web/check_web.py <dossier>/turath-v041 [dossier des captures]

Premier temps, sans mode hors connexion : le lien avec le serveur (Séance, Kamil, Dollu) passe par la page elle-même, dans les limites
de sa politique de sécurité ; le partage, la copie, l'agenda, l'impression et l'invitation à installer se comportent comme sur iPhone.
Second temps : tout se range pour le hors connexion, l'application redémarre sans réseau, une nouvelle version remplace l'ancienne
sans mélange, et un fichier qui n'est pas celui attendu est refusé.
Le serveur est joué sur place : aucune donnée ne part vers la vraie base. Les noms sont inventés, sans texte religieux."""
import datetime
import functools
import http.server
import json
import re
import shutil
import sys
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / 'seance'), str(ICI.parent / 'wird'), str(ICI.parent / 'dollu'), str(ICI.parent / 'qasaid'), str(ICI.parent / 'ecoute'), str(ICI.parents[1] / 'client/essai')]
import edition  # noqa: E402
from check_dollu import COEUR as COEUR_DOLLU, PONT as PONT_DOLLU  # noqa: E402
from check_ecoute import SITES, Recitants  # noqa: E402
from check_qasaid import BARQUE, DEPOT as SITE_DES_VOIX, Site as SiteDesVoix  # noqa: E402
from check_seance import COEUR, PONT  # noqa: E402
from check_wird import catalogue as catalogue_wirds  # noqa: E402
from petit import ADRESSE, PASSE, QUESTION, Petit  # noqa: E402
from controles import attendre as patienter  # noqa: E402

# Les trois serveurs sont joués par les règles mêmes de l'application, comme dans les contrôles de chaque rubrique ; ici ils répondent
# à de vrais appels de la page, et non à un pont Android simulé. Celui du Dollu porte ses propres noms pour ne pas croiser celui de la Séance.
SERVEUR_SEANCE = COEUR + PONT.split('window.TurathSeance=')[0]
SERVEUR_DOLLU = re.sub(r'(?<![\w$])__(Coeur|ops|srv|serveur|base|la|permis)\b', r'__dl_\1', COEUR_DOLLU + PONT_DOLLU.split('window.TurathDollu=')[0])
SERVEUR_KAMIL = '(()=>{' + '\n'.join((ICI.parent / 'kamil' / n).read_text(encoding='utf-8') for n in ('commun.js', 'qr.js', 'moteur.js')) + """
const tous={};window.__kamil={tous,serveur:KamilMoteur.service(tous,()=>Date.now()),qr:t=>KamilQR.svg(t).match(/ d="([^"]{200,})"/)[1]};})();"""
PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
# Ce qu'un iPhone offre et que le navigateur d'essai n'a pas : le partage. On retient ce qui lui est confié.
TELEPHONE = """window.__partages=[];window.__csp=[];window.__ouvert=[];window.__veilles=[];
document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI));
Object.defineProperty(Navigator.prototype,'share',{configurable:true,writable:true,value(d){
 if(window.__refus){window.__refus=false;return Promise.reject(new DOMException('appui trop ancien','NotAllowedError'))}
 __partages.push({texte:d.text||'',fichiers:(d.files||[]).map(f=>f.name+'|'+f.type+'|'+(f.size>0))});return Promise.resolve()}});
Object.defineProperty(Navigator.prototype,'canShare',{configurable:true,writable:true,value:()=>true});
Object.defineProperty(Navigator.prototype,'wakeLock',{configurable:true,get:()=>({request:async()=>{__veilles.push(1);return{addEventListener(){},release:async()=>{__veilles.push(0)}}}})});
window.open=u=>{__ouvert.push(String(u));return null};window.print=()=>{window.__imprime=document.title};"""
# La boussole, comme Safari la donne sur iPhone : un accord demandé sur un geste, puis retenu tant que l'application reste ouverte
# (ici : la session de l'onglet). Sans accord déjà donné, la demande est refusée d'office si elle ne part pas d'un appui, pendant l'appui même.
BOUSSOLE = """window.__accord='granted';window.__appui=false;
addEventListener('click',()=>{window.__appui=true;setTimeout(()=>{window.__appui=false},0)},true);
window.DeviceOrientationEvent=window.DeviceOrientationEvent||function(){};
DeviceOrientationEvent.requestPermission=()=>{const su=sessionStorage.getItem('mouvement');if(su)return Promise.resolve(su);
 if(!window.__appui)return Promise.reject(new DOMException('un geste est attendu','NotAllowedError'));
 sessionStorage.setItem('mouvement',__accord);return Promise.resolve(__accord)};
window.__cap=(cap,n=6)=>new Promise(fin=>{let i=0;const un=()=>{const e=new Event('deviceorientation');
 Object.assign(e,{alpha:0,beta:25,gamma:0,absolute:false,webkitCompassHeading:cap,webkitCompassAccuracy:8});dispatchEvent(e);if(++i<n)setTimeout(un,30);else fin()};un()});"""
# « Installée sur l'écran d'accueil » : l'essai le décide onglet par onglet.
INSTALLEE = "Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:()=>sessionStorage.getItem('installee')==='1'});"
KAMIL = """async png=>{const K=window.TurathKamil,avant=K.onmessage,attente={},r={};
 const demander=o=>new Promise(ok=>{attente[o.i]=ok;K.postMessage(JSON.stringify(o))});
 K.onmessage=e=>{const m=JSON.parse(e.data);if(attente[m.i])attente[m.i](m)};
 r.page=await demander({i:901,op:'page'});
 r.copier=await demander({i:902,op:'copier',texte:'lien d’essai'});
 r.partager=await demander({i:903,op:'partager',texte:'Bilan d’essai',png});
 r.wifi=await demander({i:904,op:'serveur',marche:true});
 r.arret=await demander({i:905,op:'serveur',marche:false});
 r.notifier=await demander({i:906,op:'notifier'});
 r.joindre=await demander({i:907,op:'joindre',par:'whatsapp',tel:'+221700000000',texte:'Bonsoir à tous'});
 r.faux=await demander({i:908,op:'joindre',par:'sms',tel:'abc',texte:''});
 r.imprimer=await demander({i:909,op:'imprimer',nom:'Affiche - Essai'});
 r.long=await demander({i:910,op:'rpc',b:'x'.repeat(60001)});
 K.postMessage(JSON.stringify({i:0,op:'ecran',veille:true}));
 K.onmessage=avant;return r}"""


class Site(http.server.SimpleHTTPRequestHandler):
    """Le site d'essai : l'édition web sous /app/, la page des participants du Kamil sous /k/."""
    racines = {}
    coupe = False

    def do_GET(self):
        # Rien ne passe : le serveur ferme sans répondre, comme un Wi-Fi sans Internet. L'appareil, lui, se croit en ligne.
        if Site.coupe:
            self.close_connection = True
            return
        super().do_GET()

    def translate_path(self, path):
        chemin = path.split('?')[0].split('#')[0]
        for prefixe, dossier in self.racines.items():
            if chemin.startswith(prefixe):
                reste = chemin[len(prefixe):]
                cible = (dossier / reste).resolve() if reste else dossier
                if dossier in cible.parents or cible == dossier:
                    return str(cible / 'index.html') if cible.is_dir() else str(cible)
        return str(ICI / 'introuvable')

    def end_headers(self):
        # Rien n'est gardé par le navigateur lui-même : un fichier changé deux fois dans la même seconde doit être relu.
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


def attendre(page, condition, delai=8000):
    patienter(page, condition, delai)
    return True


def jusqua(page, mesure, attendu, delai=60):
    """Une mesure qui se calcule en différé (le contenu de la mémoire hors connexion) finit par valoir ce qu'on attend."""
    fin = time.time() + delai
    while True:
        vu = page.evaluate(mesure)
        if vu == attendu:
            return True
        assert time.time() < fin, (mesure[:60], vu, attendu)
        page.wait_for_timeout(250)


def guide_iphone(p, photo, tablette=False):
    """Les trois gestes, dans l'ordre, sans rien qui dépasse ; et le chemin pour entrer sans installer."""
    p.wait_for_timeout(200)
    photo('installer')
    vu = p.evaluate("""()=>{const g=document.querySelector('.tw-guide'),r=e=>e.getBoundingClientRect(),li=[...g.querySelectorAll('li')];
      return{ouvert:g.open,textes:li.map(e=>e.innerText.replace(/\\s+/g,' ')),bas:Math.max(...li.map(e=>r(e).bottom)),large:g.scrollWidth<=g.clientWidth,fleche:!!g.querySelector('.tw-fleche'),
       boutons:[...g.querySelectorAll('button')].every(b=>r(b).height>=44),haut:innerHeight,titre:document.activeElement===g.querySelector('h2')}}""")
    assert vu['ouvert'] and vu['large'] and vu['boutons'] and vu['fleche'] and vu['titre'], vu
    assert len(vu['textes']) == 3 and 'Partager' in vu['textes'][0] and 'Sur l’écran d’accueil' in vu['textes'][1] and 'Ajouter' in vu['textes'][2], vu
    assert ('en haut' if tablette else 'en bas') in vu['textes'][0], vu
    # Les trois gestes se lisent sans défiler, même sur le plus petit iPhone.
    assert vu['bas'] <= vu['haut'], vu
    p.locator('.tw-guide .tw-non').click()
    assert not p.locator('.tw-guide').count() and p.evaluate("JSON.parse(localStorage.getItem('turath.web.1')).plus>0")


JOUES = {'seance': 'window.__serveur', 'dollu': 'window.__dl_serveur', 'kamil': 'window.__kamil.serveur'}


def premier_temps(navigateur, iphone, site, captures):
    """Sans mode hors connexion, pour voir passer chaque appel au serveur."""
    cx = navigateur.new_context(**iphone, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block', accept_downloads=True)
    cx.grant_permissions(['clipboard-read', 'clipboard-write'])
    cx.add_init_script(SERVEUR_SEANCE + SERVEUR_DOLLU + SERVEUR_KAMIL + TELEPHONE + BOUSSOLE + INSTALLEE)
    erreurs, appels, dehors = [], [], []
    p = cx.new_page()
    p.set_default_timeout(9000)
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(f"{m.text[:240]} · {m.location['url'][:160]}") if m.type == 'error' else None)
    js = p.evaluate
    avis = lambda mots: attendre(p, f"document.body.innerText.includes({json.dumps(mots)})")
    aller = lambda h, pret: (js('h=>{location.hash=h}', h), attendre(p, pret))

    def photo(nom):
        """Une capture nette : les messages passagers des étapes d'avant n'y figurent pas."""
        if captures:
            js("document.querySelectorAll('.km-dit.on').forEach(e=>e.classList.remove('on'));const s=document.querySelector('#status');if(s)s.textContent=''")
            p.wait_for_timeout(300)
            p.screenshot(path=str(captures / f'web-{nom}-390.png'))

    def serveur(route):
        q = route.request
        nom, corps = q.url.split('/rest/v1/rpc/community_')[-1], json.loads(q.post_data or '{}')
        appels.append(dict(nom=nom, methode=q.method, cle=q.headers.get('apikey', ''), type=q.headers.get('content-type', ''), action=corps.get('p_action'),
                           temoin=q.headers.get('cookie', ''), venu=q.headers.get('referer', '')))
        if nom in JOUES:
            # Le serveur joué vit dans l'onglet qui appelle ; un onglet qu'on vient de fermer n'attend plus de réponse.
            try:
                rep = q.frame.page.evaluate(f'([a,d])=>{JOUES[nom]}(a,d)', [corps['p_action'], corps['p_data']])
            except Exception:
                return route.abort()
        elif nom == 'wirds':
            # Le catalogue publié, tel que le serveur le rend : la liste, puis les carnets demandés (40 au plus par demande).
            demandes = corps.get('p_data', {}).get('ids', [])
            assert corps['p_action'] in ('list', 'get') and len(demandes) <= 40, corps
            demandes_wirds.append(demandes or corps['p_action'])
            rep = {'e': 'busy'} if occupe else publies['list'] if corps['p_action'] == 'list' else [x for x in publies['packs'] if x['id'] in demandes]
        else:
            return route.abort()
        route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(rep))

    config = edition.reglages()
    publies, demandes_wirds, occupe = json.loads(catalogue_wirds()), [], []
    for m in publies['list']:
        m['changed'] = '2026-06-01T10:00:00.5+00:00'
    # Le site sert une copie du catalogue, à côté de l'application.
    copie = json.dumps(dict(publies, pris='2026-06-10T00:00:00Z'))
    cx.route(site + 'wirds/catalogue.json', lambda r: r.fulfill(status=200, content_type='application/json', body=copie))
    cx.route(config['url'] + '/**', serveur)
    cx.route(lambda u: not u.startswith(site) and not u.startswith(config['url']) and not u.startswith(('data:', 'blob:')), lambda r: (dehors.append(r.request.url), r.abort()))

    p.goto(site + 'app/')
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')&&!!window.TurathWeb&&!!window.TurathKamil")
    assert js("TurathWeb.ios&&!TurathWeb.installee()"), 'un iPhone, dans Safari'
    tete = js("[...document.head.querySelectorAll('meta[name],link[rel]')].map(e=>(e.name||e.rel)+'='+(e.content||e.getAttribute('href'))).join(' ; ')")
    # Sur iPhone, la page s'interdit le saut de zoom à la saisie ; elle laisse Safari gérer l'encoche (pas de « viewport-fit=cover »).
    for attendu in ('viewport=width=device-width, initial-scale=1, maximum-scale=1 ;', 'apple-mobile-web-app-capable=yes', 'apple-touch-icon=apple-touch-icon.png',
                    'manifest=manifest.webmanifest', 'format-detection=telephone=no', 'apple-mobile-web-app-status-bar-style=default'):
        assert attendu in tete, (attendu, tete)
    assert js("fetch('apple-touch-icon.png').then(r=>r.ok&&r.headers.get('content-type'))") == 'image/png'

    # ── L'invitation à installer : une fois, lisible, au-dessus de la barre du bas, et « Plus tard » la range pour deux semaines ──
    assert attendre(p, "!!document.querySelector('.tw-invite')")
    assert js("""()=>{const c=document.querySelector('.tw-invite').getBoundingClientRect(),n=document.querySelector('.mobile-nav').getBoundingClientRect();
      return c.left>=0&&c.right<=innerWidth&&c.bottom<=n.top&&document.querySelector('.tw-invite').innerText.includes('sans App Store')}""")
    photo('inviter')
    assert js("document.documentElement.scrollWidth<=innerWidth"), 'accueil trop large'
    # « Montre-moi » ouvre la marche à suivre, lisible en entier ; la quitter vaut « Plus tard ».
    p.locator('.tw-invite .tw-oui').click()
    guide_iphone(p, photo)
    p.evaluate("localStorage.removeItem('turath.web.1')")
    p.reload()
    assert attendre(p, "!!document.querySelector('.tw-invite')")
    p.locator('.tw-invite .tw-non').click()
    assert not p.locator('.tw-invite').count() and js("JSON.parse(localStorage.getItem('turath.web.1')).plus>0")
    p.reload()
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')")
    p.wait_for_timeout(3200)
    assert not p.locator('.tw-invite').count(), 'l’invitation ne revient pas tout de suite'

    # ── Affichage agrandi : un navigateur qui compte comme celui d'Android garde la feuille telle quelle (Safari, lui, est essayé par check_webkit.py) ──
    js("localStorage.setItem('turath.affichage.1',JSON.stringify({zoom:1.5}))")
    p.reload()
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')&&document.documentElement.classList.contains('lv-zoom')")
    assert js("[document.documentElement.style.getPropertyValue('--lv-fois'),/tw-z/.test(document.documentElement.className)]") == ['', False]
    js("localStorage.removeItem('turath.affichage.1')")
    p.reload()
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')&&!document.documentElement.classList.contains('lv-zoom')")

    # ── Séance : la fiche se crée sur le serveur par la page, sans pont Android ──
    aller('#seance/nouvelle', "!!document.querySelector('.sn-forme')")
    p.fill('.sn-forme [name=t]', 'Veillée d’essai')
    p.locator(':is(#sn,#sn-dialogue) [data-do="quand"]').nth(1).click()
    p.locator('.sn-jour[aria-label=jeudi]').click()
    p.locator('.sn-forme > button.sn-or').click()
    assert attendre(p, "!!document.querySelector('#sn [data-do=\"publier\"]')")
    p.locator('#sn [data-do="publier"]').click()
    assert avis('SNA234'), js("document.body.innerText.slice(-400)")
    creation = [a for a in appels if a['nom'] == 'seance']
    assert creation and creation[0]['action'] == 'new' and creation[0]['methode'] == 'POST', appels
    for a in appels:
        assert a['cle'] == config['key'] and a['type'].startswith('application/json') and not a['temoin'] and not a['venu'], a
    lien = edition.SITE + 's/#SNA234'  # le lien des invités est toujours celui du vrai site
    fiche = js('location.hash')
    if p.locator('#sn-dialogue[open]').count():
        p.keyboard.press('Escape')
    assert attendre(p, "!!document.querySelector('#sn [data-do=\"copier\"]')&&!document.querySelector('#sn-dialogue[open]')")
    p.locator('#sn [data-do="copier"]').first.click()
    assert avis('Lien copié') and js('navigator.clipboard.readText()') == lien
    p.locator('#sn [data-do="partager"]').first.click()
    assert attendre(p, "__partages.length===1") and lien in js("__partages[0].texte")
    # Sans le pont Android, les rappels d'agenda passent par un fichier .ics, comme sur la page des invités.
    with p.expect_download() as recu:
        p.locator('#sn [data-do="agenda"]').first.click()
    assert recu.value.suggested_filename == 'seance.ics'
    # Le QR Code en grand garde l'écran allumé ; en sortir le relâche.
    if p.locator('#sn [data-do="qr"],#sn a[href$="/qr"]').count():
        p.locator('#sn [data-do="qr"],#sn a[href$="/qr"]').first.click()
        assert attendre(p, "__veilles.includes(1)")
        p.go_back()
    photo('seance')

    # ── Un appui trop ancien pour Safari : on redemande un appui, puis le partage part ──
    js("window.__refus=true")
    p.locator('#sn [data-do="partager"]').first.click()
    assert attendre(p, "!!document.querySelector('.tw-reprise')") and js("__partages.length") == 1
    assert js("(()=>{const r=document.querySelector('.tw-reprise .tw-oui').getBoundingClientRect();return r.height>=44&&r.right<=innerWidth})()")
    photo('reprise')
    p.locator('.tw-reprise .tw-oui').click()
    assert attendre(p, "__partages.length===2&&!document.querySelector('.tw-voile')")
    js("window.__refus=true")
    p.locator('#sn [data-do="partager"]').first.click()
    p.locator('.tw-reprise .tw-non').click()
    assert attendre(p, "!document.querySelector('.tw-voile')") and js("__partages.length") == 2

    def geste(k, dans='#dl,#dl-dialogue'):
        b = p.locator(f':is({dans}) [data-do="{k}"]').first
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    presse = lambda: js('navigator.clipboard.readText()')

    # ── Dollu : un code inconnu est refusé par le serveur, et le refus arrive jusqu'à l'écran ──
    aller('#dollu', "!!document.querySelector('[data-do=\"rejoindre\"]')")
    p.locator('[data-do="rejoindre"]').first.click()
    p.fill('form[data-form="code"] [name=c]', 'ABCDEF')
    p.locator('form[data-form="code"] button').last.click()
    assert avis('Ce partage est terminé, ou le code est faux'), js("document.body.innerText.slice(-300)")
    assert any(a['nom'] == 'dollu' for a in appels), appels
    p.keyboard.press('Escape')

    # ── Dollu : un recueil se monte et se partage depuis l'iPhone ; ses pages partent une à une vers le serveur ──
    aller('#livres', "!!document.querySelector('#main')")
    p.get_by_role('button', name='Coller un texte').first.click()
    p.locator('#lr-coller textarea').fill('Le chant du fleuve\n\n' + '\n\n'.join(f'Vers {i + 1} du fleuve qui passe' for i in range(20)))
    p.get_by_role('button', name='Continuer').click()
    p.get_by_role('button', name='Ajouter à mes livres').click()
    p.wait_for_selector('#lr-corps p, #lr-corps div')
    aller('#dollu', "!!document.querySelector('.dl-accueil')")
    geste('nouveau')
    p.fill('#dl-dialogue input[name=t]', 'Recueil d’essai')
    p.locator('#dl-dialogue form button').click()
    p.locator('#dl-appli [data-do="appli"]', has_text='Le chant du fleuve').click()
    assert attendre(p, "document.querySelectorAll('#dl .dl-texte[data-t]').length===1")
    geste('suivre')
    p.wait_for_selector('#dl-dialogue [data-do="partager-oui"]')
    geste('partager-oui')
    p.wait_for_selector('#dl-dialogue .dl-qr svg')
    code = ''.join(p.locator('#dl-dialogue .dl-code').first.text_content().split())
    assert attendre(p, "document.querySelector('#dl-envoi').textContent==='Toutes les pages sont envoyées.'"), p.locator('#dl-envoi').text_content()
    envois = [a['action'] for a in appels if a['nom'] == 'dollu']
    assert envois.count('new') == 1 and envois.count('put') == 2 == js("Object.keys(__dl_srv.pages).length"), envois
    lien = edition.SITE + 'd/#' + code
    geste('copier', '#dl-dialogue')
    assert avis('Lien copié.') and presse() == lien, presse()
    n = js("__partages.length")
    geste('envoyer', '#dl-dialogue')
    assert attendre(p, f"__partages.length==={n + 1}") and lien in js(f"__partages[{n}].texte")
    photo('dollu')
    geste('fermer')

    # ── Khatm Kamil : un code inconnu, puis l'organisateur crée son Kamil ; le QR Code mène à la page des participants ──
    aller('#kamil', "!!document.querySelector('#km-joindre')")
    p.fill('#km-c', 'ABCDEF')
    p.locator('#km-joindre button').click()
    assert avis('Aucun Kamil ne porte ce code')
    assert any(a['nom'] == 'kamil' and a['action'] == 'state' for a in appels), appels
    assert js("document.documentElement.scrollWidth<=innerWidth"), 'Kamil trop large'
    km = p.locator('.km')
    km.get_by_role('link', name=re.compile('Créer|Nouveau')).first.click()
    p.locator('#km-titre').fill('Kamil d’essai')
    # Seule l'application Android sait ouvrir le Wi-Fi d'un Kamil « Sans Internet » : ici il n'est pas proposé, pas même quand la page en ligne ne répond pas.
    km.locator('[data-k="creer"]').first.wait_for()
    assert not km.locator('[data-k^="net:"]').count() and 'Sans Internet' not in km.inner_text(), km.inner_text()
    p.route(re.compile(r'/k/$'), lambda r: r.fulfill(content_type='text/html', body='Bienvenue sur ce Wi-Fi'))
    km.locator('[data-k="creer"]').first.click()
    assert attendre(p, "/La page en ligne ne répond pas/.test((document.querySelector('#km-feuille[open]')||{}).textContent||'')"), js("document.body.innerText.slice(-300)")
    assert not re.search('sans Internet|Wi-Fi', km.locator('#km-feuille').inner_text()) and not js("Object.keys(__kamil.tous).length"), km.locator('#km-feuille').inner_text()
    km.locator('#km-feuille [data-k="fermer"]').click()
    p.unroute(re.compile(r'/k/$'))
    km.locator('[data-k="creer"]').first.click()
    assert attendre(p, "!!document.querySelector('.km-qr .kq')"), js("document.body.innerText.slice(-300)")
    lien = edition.SITE + 'k/#' + js('location.hash').split('/')[1]
    assert js("t=>document.querySelector('.km-qr .kq').innerHTML.includes(__kamil.qr(t))", lien), 'le QR Code ne mène pas à la page des participants'
    assert js("Object.keys(__kamil.tous).length") == 1
    photo('kamil')
    km.locator('[data-k="copier"]').first.click()
    assert attendre(p, "(document.querySelector('.km-dit')||{}).textContent==='Lien copié.'") and presse() == lien, presse()
    n = js("__partages.length")
    km.locator('[data-k="envoyer"]').first.click()
    assert attendre(p, f"__partages.length==={n + 1}") and lien in js(f"__partages[{n}].texte")

    # ── Wirds : le catalogue publié se reçoit sans l'application Android, en lecture seule. Le site en donne le poids, le serveur ce qui a changé depuis ──
    aller('#wirds', "!!document.querySelector('#wird-space [data-w=\"catalog\"]')")
    p.locator('#wird-space [data-w="catalog"]').click()
    assert attendre(p, "document.querySelectorAll('#wird-space .wr-wcard').length===2&&document.querySelector('#wird-space [data-w=\"catalog\"]').textContent.trim()==='Mettre à jour'")
    assert demandes_wirds == ['list'], demandes_wirds
    assert 'Essai du matin' in p.locator('#wird-space').inner_text()
    photo('wirds')

    def redemander(mots):
        demandes_wirds.clear()
        p.locator('#wird-space [data-w="catalog"]').click()
        assert attendre(p, f"(document.querySelector('#wird-space .wr-error')||{{}}).textContent==={json.dumps(mots)}"), js("document.querySelector('#wird-space').innerText.slice(0,300)")
        return demandes_wirds

    # Un wird corrigé depuis la copie : le serveur ne donne que lui.
    publies['list'][0].update(title='Essai de l’aube', changed='2026-06-12T10:00:00+00:00')
    assert redemander('Catalogue à jour · 2 wirds.') == ['list', [publies['list'][0]['id']]], demandes_wirds
    assert 'Essai de l’aube' in p.locator('#wird-space').inner_text()
    # Le serveur ne répond pas : la copie, plus ancienne que cette réception, ne défait pas la correction.
    occupe.append(1)
    assert redemander('Rien de nouveau pour l’instant. Réessaie plus tard.') == ['list'], demandes_wirds
    assert 'Essai de l’aube' in p.locator('#wird-space').inner_text()
    occupe.clear()

    # ── Qibla : la boussole de l'iPhone attend un accord, demandé par un bouton ; un refus est expliqué, un accord est retenu ──
    qb = p.locator('.qb')
    etat = lambda: [qb.locator('.qb-ask').is_visible(), ' '.join(qb.locator('.qb-prec').text_content().split()), ' '.join(qb.locator('.qb-hint').text_content().split())]
    aller('#qibla', "!!document.querySelector('.qb')")
    qb.get_by_role('button', name='Choisir une ville').click()
    qb.get_by_role('searchbox').fill('touba')
    qb.locator('.qb-cities button').first.click()
    assert attendre(p, "!!document.querySelector('.qb .qb-ask')&&!document.querySelector('.qb .qb-ask').hidden"), 'pas de bouton pour la boussole'
    vu = etat()
    assert vu[1] == 'Sans boussole' and vu[2].startswith('Sur iPhone, la boussole attend ton accord'), vu
    assert js("document.documentElement.scrollWidth<=innerWidth"), 'Qibla trop large'
    # Le bouton se voit sans faire défiler : il est à l'écran, et rien ne le recouvre une fois le dernier message parti.
    assert attendre(p, "(()=>{const r=document.querySelector('.qb .qb-ask').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>0&&r.bottom<innerHeight&&!!e&&!!e.closest('.qb-ask')})()", 12000), js("(()=>{const r=document.querySelector('.qb .qb-ask').getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()")
    photo('qibla')
    js("window.__accord='denied'")
    qb.locator('.qb-ask').click()
    assert attendre(p, "document.querySelector('.qb .qb-hint').textContent.startsWith('La boussole est refusée')") and not etat()[0], etat()
    js("__cap(74)")
    # Fermer puis rouvrir l'application : iOS repose alors la question.
    js("sessionStorage.removeItem('mouvement')")
    p.reload()
    assert attendre(p, "!!document.querySelector('.qb .qb-ask')&&!document.querySelector('.qb .qb-ask').hidden"), 'après un refus oublié, le bouton revient'
    qb.locator('.qb-ask').click()
    assert attendre(p, "document.querySelector('.qb .qb-ask').hidden"), etat()
    js("__cap(74)")
    assert attendre(p, "document.querySelector('.qb .qb-prec').textContent.trim()!=='Sans boussole'"), etat()
    vu = etat()
    assert not vu[0] and re.fullmatch(r'± \d+°', ' '.join(qb.locator('.qb-err').text_content().split())) and 'attend ton accord' not in vu[2], (vu, qb.locator('.qb-err').text_content())
    # L'accord tient tant que l'application reste ouverte : au retour, la boussole répond sans rien redemander.
    p.reload()
    assert attendre(p, "!!document.querySelector('.qb .qb-ask')") and attendre(p, "document.querySelector('.qb .qb-ask').hidden")
    js("__cap(74)")
    assert attendre(p, "document.querySelector('.qb .qb-prec').textContent.trim()!=='Sans boussole'") and not etat()[0], etat()

    # ── Le pont du Kamil, demande par demande ──
    n = js("__partages.length")
    r = js(KAMIL, PNG)
    assert r['page'] == {'i': 901, 'ok': True}, r['page']
    assert r['copier']['ok'] and presse() == 'lien d’essai'
    assert r['partager']['ok'] and js(f"__partages[{n}]") == {'texte': 'Bilan d’essai', 'fichiers': ['khatm-kamil.png|image/png|true']}, js("__partages")
    assert r['wifi'] == {'i': 904, 'ok': False, 'e': 'pont'} and r['arret']['ok'] and r['notifier']['e'] == 'refus', r
    assert r['joindre']['ok'] and js("__ouvert") == ['https://wa.me/221700000000?text=Bonsoir%20%C3%A0%20tous'], js("__ouvert")
    assert r['faux']['e'] == 'bad' and r['imprimer']['ok'] and js("__imprime") == 'Affiche - Essai' and r['long']['e'] == 'bad', r
    assert attendre(p, "__veilles.includes(1)"), 'écran allumé'

    # ── Qaṣâ'id : un vers touché s'entend, dans les limites de la politique de la page ; l'écran verrouillé le montre et le commande ──
    voix = SiteDesVoix(publie=False)
    cx.route(SITE_DES_VOIX + '**', voix.repondre)
    js("()=>{window.__gestes={};const f=MediaSession.prototype.setActionHandler;MediaSession.prototype.setActionHandler=function(n,g){__gestes[n]=g;f.call(this,n,g)}}")
    dit = lambda: js("(m=>[m.playbackState,m.metadata&&m.metadata.title,m.metadata&&m.metadata.artist])(navigator.mediaSession)")
    aller(f'#qasaid/{BARQUE}', "document.querySelectorAll('.qs-vers').length===4")
    assert dit() == ['none', None, None], dit()
    p.locator('.qs-vers').nth(1).click(position={'x': 40, 'y': 20})
    titre, nom = voix.fiches[BARQUE]['titre'], voix.fiches[BARQUE]['voix'][0]['nom']
    assert attendre(p, "navigator.mediaSession.playbackState==='playing'") and dit() == ['playing', titre, f'Vers 2 / 4 · {nom}'], dit()
    assert voix.voix() and all(plage for _, plage in voix.voix()), 'seulement les octets des vers voulus'
    js("__gestes.pause()")
    assert attendre(p, "navigator.mediaSession.playbackState==='paused'")
    js("__gestes.nexttrack()")
    assert attendre(p, "navigator.mediaSession.metadata.artist.startsWith('Vers 3 / 4')"), dit()
    js("__gestes.seekto({seekTime:0})")
    assert attendre(p, "navigator.mediaSession.metadata.artist.startsWith('Vers 1 / 4')"), dit()
    js("__gestes.play()")
    assert attendre(p, "navigator.mediaSession.playbackState==='playing'")
    photo('qasaid')
    js("__gestes.stop()")
    assert attendre(p, "navigator.mediaSession.playbackState==='none'") and dit()[1:] == [None, None] and not js("Object.values(__gestes).some(Boolean)"), dit()

    # ── Écoute & Trajet : les sourates s'enchaînent ; l'écran verrouillé montre la piste et la commande, piste par piste ──
    recitants = Recitants()
    cx.route(SITES, recitants.repondre)
    aller('#ecoute/juz/30', "location.hash==='#ecoute'&&!!document.querySelector('#ec-scene')")
    assert dit() == ['none', None, None] and not recitants.demandes, (dit(), recitants.demandes)
    titre = p.locator('#ec-titre').text_content()
    p.locator('#ec-jouer').click()
    assert attendre(p, "navigator.mediaSession.playbackState==='playing'"), dit()
    assert dit()[1] == titre and dit()[2].endswith(' · Muhammad Siddiq al-Minshawi'), dit()
    assert js("navigator.mediaSession.metadata.album") == 'TURÂTH · Écoute & Trajet'
    # Sur iPhone, un saut de quelques secondes prendrait la place de « piste suivante » : seules les commandes de piste sont posées.
    assert sorted(js("Object.keys(__gestes).filter(n=>__gestes[n])")) == ['nexttrack', 'pause', 'play', 'previoustrack', 'stop'], js("Object.keys(__gestes).filter(n=>__gestes[n])")
    # Le verset suivant est demandé d'avance, un instant après que le premier a commencé.
    fin = time.time() + 8
    while len(recitants.versets()) < 2 and time.time() < fin:
        p.wait_for_timeout(40)
    assert recitants.versets()[:2] == ['001001', '078001'], recitants.versets()
    js("__gestes.pause()")
    assert attendre(p, "navigator.mediaSession.playbackState==='paused'") and attendre(p, "document.querySelector('#ec-scene').dataset.etat==='pause'")
    js("__gestes.nexttrack()")
    assert attendre(p, f"navigator.mediaSession.metadata.title!=={json.dumps(titre)}"), dit()
    assert p.locator('#ec-rang').text_content() == 'Piste 2 / 37' and dit()[1] == p.locator('#ec-titre').text_content(), dit()
    js("__gestes.play()")
    assert attendre(p, "navigator.mediaSession.playbackState==='playing'")
    # Le grand écran garde l'écran allumé, par le moyen du navigateur ; en le quittant, l'écran peut s'éteindre.
    js("__veilles.length=0")
    p.locator('#ec-page [data-ec="entrer"]').click()
    assert attendre(p, "location.hash==='#ecoute/grand'&&__veilles.includes(1)"), js("__veilles")
    photo('ecoute')
    p.locator('#ec-page [data-ec="sortir"]').click()
    assert attendre(p, "location.hash==='#ecoute'&&__veilles.includes(0)"), js("__veilles")
    js("__gestes.stop()")
    assert attendre(p, "navigator.mediaSession.playbackState==='none'") and dit()[1:] == [None, None] and not js("Object.values(__gestes).some(Boolean)"), dit()

    # ── Carnet de douas : sans notification possible, le rappel passe par l'agenda du téléphone ; aucune intention ne sort de l'appareil ──
    intention = 'Une intention d’essai, gardée ici seulement'
    dans3 = datetime.date.today() + datetime.timedelta(days=3)
    aller('#douas', "!!document.querySelector('#do-page .do-bienvenue')")
    p.locator('#do-page [data-do="commencer"]').click()
    assert attendre(p, "document.querySelector('#do-page .do-scene h2')?.textContent==='Ton carnet est prêt'")
    p.locator('#do-page [data-do="ecrire"]').click()
    assert attendre(p, "!!document.querySelector('#do-feuille')?.open")
    p.fill('#do-t', intention)
    p.locator('#do-feuille [data-do="quand:fajr"]').click()
    p.fill('#do-date', dans3.isoformat())
    p.fill('#do-alerte-h', '09:30')
    p.locator('#do-feuille button[type=submit]').click()
    assert attendre(p, "!document.querySelector('#do-feuille')?.open&&document.querySelectorAll('#do-page .do-carte').length===1")
    aller('#douas/reglages', "!!document.querySelector('#do-page .do-bloc')")
    assert 'le rappel passe par ton agenda' in p.locator('#do-page').inner_text() and not p.locator('#do-page [data-do="m-rappel"]').count()
    p.locator('#do-page [data-do="moment:fajr"]').click()
    assert attendre(p, "document.querySelector('#do-feuille h2')?.textContent==='Fajr'")
    assert not p.locator('#do-feuille [data-do="m-rappel"],#do-feuille [data-do^="agenda:"]').count(), 'ni notification, ni agenda sans heure'
    p.fill('#do-m-heure', '05:40')
    p.locator('#do-feuille button[type=submit]').click()
    assert attendre(p, "!document.querySelector('#do-feuille')?.open")
    p.locator('#do-page [data-do="moment:fajr"]').click()
    assert attendre(p, "!!document.querySelector('#do-feuille [data-do=\"agenda:fajr\"]')")
    with p.expect_download() as recu:
        p.locator('#do-feuille [data-do="agenda:fajr"]').click()
    fiche_fajr = Path(recu.value.path()).read_bytes().decode('utf-8')
    assert recu.value.suggested_filename == 'turath-rappel.ics' and avis('Ouvre ce fichier pour l’ajouter à ton agenda.')
    assert fiche_fajr.startswith('BEGIN:VCALENDAR\r\n') and '\r\nRRULE:FREQ=DAILY\r\n' in fiche_fajr and '\r\nSUMMARY:TURÂTH\r\n' in fiche_fajr, fiche_fajr
    assert re.search(r'\r\nDTSTART:\d{8}T054000\r\n', fiche_fajr) and '\r\nDESCRIPTION:C’est le moment que tu as choisi.\r\n' in fiche_fajr, fiche_fajr
    assert 'intention' not in fiche_fajr.lower() and 'Fajr' not in fiche_fajr, 'le rendez-vous discret ne nomme ni le carnet ni le moment'
    p.keyboard.press('Escape')
    assert attendre(p, "!document.querySelector('#do-feuille')?.open")
    p.locator('#do-page [data-do="discret:0"]').click()
    p.locator('#do-page [data-do="moment:fajr"]').click()
    with p.expect_download() as recu:
        p.locator('#do-feuille [data-do="agenda:fajr"]').click()
    assert '\r\nSUMMARY:Carnet de douas · Fajr\r\n' in Path(recu.value.path()).read_bytes().decode('utf-8')
    p.keyboard.press('Escape')
    assert attendre(p, "!document.querySelector('#do-feuille')?.open")
    p.locator('#do-page [data-do="discret:1"]').click()
    # La date notée : un seul rendez-vous, au jour et à l'heure choisis, sans un mot de l'intention.
    aller('#douas', "!!document.querySelector('#do-page .do-carte')")
    p.locator('#do-page .do-carte').first.click()
    assert attendre(p, "!!document.querySelector('#do-feuille [data-do^=\"agenda-date:\"]')")
    with p.expect_download() as recu:
        p.locator('#do-feuille [data-do^="agenda-date:"]').click()
    fiche_date = Path(recu.value.path()).read_bytes().decode('utf-8')
    assert f"\r\nDTSTART:{dans3.strftime('%Y%m%d')}T093000\r\n" in fiche_date and 'RRULE' not in fiche_date and '\r\nSUMMARY:TURÂTH\r\n' in fiche_date, fiche_date
    assert intention not in fiche_date and 'essai' not in fiche_date
    # La confier à un proche : c'est la personne qui l'envoie, par le partage du téléphone, et rien d'autre ne part.
    js("__partages.length=0")
    p.locator('#do-feuille [data-do^="confier:"]').click()
    assert attendre(p, "__partages.length===1") and intention in js("__partages[0].texte") and not js("__partages[0].fichiers")
    p.keyboard.press('Escape')
    assert attendre(p, "!document.querySelector('#do-feuille')?.open")
    # Le recueillement garde l'écran allumé, par le moyen du navigateur ; l'application cachée, plus rien ne se lit.
    js("__veilles.length=0")
    p.locator('#do-page [data-do="recueillir"]').click()
    assert attendre(p, "!!document.querySelector('#do-lire')?.open&&__veilles.includes(1)"), js("__veilles")
    assert p.locator('#do-lire .do-l-texte').text_content() == intention
    photo('douas')
    js("v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}", 'hidden')
    assert attendre(p, "document.documentElement.classList.contains('do-voile')") and js("getComputedStyle(document.querySelector('#do-lire .do-l-texte')).visibility") == 'hidden'
    js("v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}", 'visible')
    assert attendre(p, "!document.documentElement.classList.contains('do-voile')")
    p.keyboard.press('Escape')
    assert attendre(p, "!document.querySelector('#do-lire')?.open&&__veilles.includes(0)"), js("__veilles")
    assert not any('douas' in a['nom'] for a in appels), 'le carnet n’appelle aucun serveur'
    js("localStorage.removeItem('turath.douas.1')")

    # ── Heures de prière : la position vient du navigateur et reste ici ; l'agenda sonne à la place de l'application ──
    avant, HEURE = len(appels), r'([01]\d|2[0-3]):[0-5]\d'
    cx.grant_permissions(['clipboard-read', 'clipboard-write', 'geolocation'])
    cx.set_geolocation({'latitude': 14.6928, 'longitude': -17.4467})
    aller('#prieres', "!!document.querySelector('#pr-page [data-pr=gps]')")
    p.locator('#pr-page [data-pr=gps]').click()
    assert attendre(p, "document.querySelectorAll('#pr-jour .pr-l').length===5") and avis('C’est prêt : Dakar.')
    du_jour = js("[...document.querySelectorAll('#pr-jour .pr-l time,#pr-jour .pr-l-lever:not(.pr-l-demain) time')].map(x=>x.textContent)")
    assert len(du_jour) == 6 and all(re.fullmatch(HEURE, x) for x in du_jour) and du_jour == sorted(du_jour), du_jour
    assert not p.locator('#pr-page .pr-cloche,#pr-page .pr-invite').count(), 'pas de cloche qui ne sonnerait pas'
    assert js("document.documentElement.scrollWidth<=innerWidth"), 'heures de prière trop larges'
    photo('prieres')
    p.locator('#pr-page [data-pr=agenda]').first.click()
    assert attendre(p, "document.querySelector('#pr-boite')?.open")
    p.locator('#pr-boite [data-pr="ag-jours:7"]').click()
    with p.expect_download() as recu:
        p.locator('#pr-boite [data-pr=ag-faire]').click()
    ics = Path(recu.value.path()).read_bytes().decode('utf-8')
    assert recu.value.suggested_filename == 'turath-prieres.ics' and avis('Ouvre ce fichier pour l’ajouter à ton agenda.')
    assert ics.startswith('BEGIN:VCALENDAR\r\n') and 30 <= ics.count('BEGIN:VEVENT') <= 35 and ics.count('BEGIN:VALARM') == ics.count('BEGIN:VEVENT'), ics[:300]
    assert '-17.4' not in ics and '14.69' not in ics, 'le fichier dit la ville, pas la position'
    # L'image part par la feuille de partage du téléphone, et rien d'autre avec elle.
    js("__partages.length=0")
    p.locator('#pr-page [data-pr="partager:jour"]').first.click()
    assert attendre(p, "!!document.querySelector('.ca-feuille #ca-scene')?.dataset.pret", 15000)
    p.locator('.ca-feuille [data-ca=envoyer]').click()
    assert attendre(p, "__partages.length===1", 15000)
    fichiers = js("__partages[0].fichiers")
    assert len(fichiers) == 1 and re.fullmatch(r'heures-dakar-[a-z0-9-]+\.jpg\|image/jpeg\|true', fichiers[0]), fichiers
    p.keyboard.press('Escape')
    assert attendre(p, "!document.querySelector('.ca-feuille')?.open")
    # L'écran de la mosquée reste allumé, et rend la veille en partant.
    js("__veilles.length=0")
    aller('#prieres/ecran', "!!document.querySelector('#pr-mur')&&__veilles.includes(1)")
    photo('mosquee')
    aller('#prieres', "!!document.querySelector('#pr-jour')&&__veilles.includes(0)")
    assert len(appels) == avant, 'les heures de prière n’appellent aucun serveur'
    js("localStorage.removeItem('turath.prieres.1')")

    # ── Installée sur l'écran d'accueil : pas d'invitation, et un fichier à garder part par la feuille de partage ──
    js("sessionStorage.setItem('installee','1');localStorage.removeItem('turath.web.1')")
    p.goto(site + 'app/' + fiche)
    p.reload()
    assert attendre(p, "!!document.querySelector('#sn [data-do=\"agenda\"]')&&TurathWeb.installee()")
    p.locator('#sn [data-do="agenda"]').first.click()
    assert attendre(p, "__partages.length===1") and js("__partages[0].fichiers") == ['seance.ics|text/calendar|true'], js("__partages")
    p.wait_for_timeout(3000)
    assert not p.locator('.tw-invite').count(), 'pas d’invitation dans l’application installée'
    # Un mois d'heures de prière tient en deux images : un seul partage les emporte ; et la demande d'appui se pose devant la feuille ouverte.
    js("localStorage.setItem('turath.prieres.1',JSON.stringify({v:1,lieu:{nom:'Dakar',cc:'SN',lat:14.6937,lon:-17.4441,zone:'Africa/Dakar',src:'ville'}}));localStorage.setItem('turath.prieres.vu','1')")
    p.goto(site + 'app/#prieres/mois')
    p.reload()
    assert attendre(p, "!!document.querySelector('.pr-table')&&TurathWeb.installee()")
    p.locator('#pr-page [data-pr="partager:mois"]').first.click()
    assert attendre(p, "!!document.querySelector('.ca-feuille #ca-scene')?.dataset.pret", 15000)
    js("document.querySelector('.ca-feuille input[name=ca-f][value=statut]').click()")
    assert attendre(p, "(document.querySelector('#ca-scene').dataset.pret||'').startsWith('statut/')&&document.querySelector('#ca-scene').dataset.pret.endsWith('/2')", 15000), js("document.querySelector('#ca-scene').dataset.pret")
    js("__partages.length=0;window.__refus=true")
    p.locator('.ca-feuille [data-ca=garder]').click()
    assert attendre(p, "!!document.querySelector('.tw-reprise')", 15000)
    p.locator('.tw-reprise .tw-oui').click()          # cachée derrière la feuille, elle ne pourrait pas être touchée
    assert attendre(p, "__partages.length===1&&!document.querySelector('.tw-voile')")
    fichiers = js("__partages[0].fichiers")
    assert len(fichiers) == 2 and all(re.fullmatch(r'heures-dakar-[a-z0-9-]+\.jpg\|image/jpeg\|true', x) for x in fichiers) and fichiers[0] != fichiers[1], fichiers
    assert 'téléchargements' not in p.locator('.ca-feuille').inner_text(), 'rien n’est dans les téléchargements'
    # La feuille refermée pendant la demande vaut « Annuler » : rouverte, elle répond. « Envoyer » attend la réponse, « Enregistrer » non.
    for geste, sortir in (('garder', lambda: p.keyboard.press('Escape')), ('envoyer', lambda: p.keyboard.press('Escape')), ('envoyer', p.go_back)):
        js("__partages.length=0;window.__refus=true")
        p.locator(f'.ca-feuille [data-ca={geste}]').click()
        assert attendre(p, "!!document.querySelector('.tw-reprise')", 15000), geste
        sortir()
        assert attendre(p, "!document.querySelector('.ca-feuille')?.open&&!document.querySelector('.tw-voile')"), geste
        p.locator('#pr-page [data-pr="partager:mois"]').first.click()
        assert attendre(p, "!!document.querySelector('.ca-feuille #ca-scene')?.dataset.pret&&!document.querySelector('.ca-occupe')", 15000), (geste, 'la feuille rouverte reste occupée')
        assert js("__partages.length") == 0, geste
        p.locator('.ca-feuille [data-ca=envoyer]').click()
        assert attendre(p, "__partages.length===1&&!document.querySelector('.ca-occupe')", 15000), (geste, 'la feuille rouverte ne répond plus')
    p.keyboard.press('Escape')
    js("localStorage.removeItem('turath.prieres.1');localStorage.removeItem('turath.prieres.vu')")

    assert not js("__csp"), js("__csp")
    assert not dehors, dehors
    for a in appels:  # tous les appels de la séance d'essai : la clé publique, du JSON, ni témoin ni adresse d'origine
        assert a['methode'] == 'POST' and a['cle'] == config['key'] and a['type'].startswith('application/json') and not a['temoin'] and not a['venu'], a
    assert not [e for e in erreurs if 'serviceWorker' not in e and 'ServiceWorker' not in e], erreurs

    # ── Un système trop ancien pour l'application : on le dit, avec le chemin de la mise à jour ──
    vieux = cx.new_page()
    vieux.add_init_script("delete window.DecompressionStream")
    vieux.goto(site + 'app/')
    assert attendre(vieux, "!!document.querySelector('.tw-invite')")
    assert 'iOS 16.4' in vieux.locator('.tw-invite').inner_text() and 'Mise à jour logicielle' in vieux.locator('.tw-invite').inner_text()
    vieux.locator('.tw-invite .tw-non').click()
    assert not vieux.locator('.tw-invite').count()
    vieux.close()
    cx.unroute_all(behavior='ignoreErrors')
    cx.close()

    # ── Dans un autre navigateur de l'iPhone, l'installation passe par Safari : l'invitation le dit ──
    cx = navigateur.new_context(**{**iphone, 'user_agent': iphone['user_agent'].replace('Version/', 'CriOS/')}, locale='fr-FR', service_workers='block')
    autre = cx.new_page()
    autre.goto(site + 'app/')
    assert attendre(autre, "!!document.querySelector('.tw-invite')")
    autre.locator('.tw-invite .tw-oui').click()
    assert 'Ouvre cette page dans Safari' in autre.locator('.tw-guide').inner_text() and not autre.locator('.tw-fleche').count()
    assert 'Ouvre Safari, puis trois gestes.' in autre.locator('.tw-guide').inner_text() and autre.locator('.tw-guide li').count() == 4
    autre.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copie=t}}})")
    autre.locator('.tw-copier').click()
    assert attendre(autre, "window.__copie===" + json.dumps(site + 'app/#installer')) and autre.locator('.tw-copier').inner_text() == 'Adresse copiée'
    if captures:
        autre.screenshot(path=str(captures / 'web-installer-ailleurs-390.png'))
    cx.close()
    # De même dans la fenêtre d'une application de messages ou de photos, qui ne se dit pas « Safari ».
    cx = navigateur.new_context(**{**iphone, 'user_agent': re.sub(r' Version/\S+| Safari/\S+', '', iphone['user_agent'])}, locale='fr-FR', service_workers='block')
    fenetre = cx.new_page()
    fenetre.goto(site + 'app/#installer')
    assert attendre(fenetre, "!!document.querySelector('.tw-guide')") and 'Safari/' not in fenetre.evaluate('navigator.userAgent')
    assert 'Ouvre cette page dans Safari' in fenetre.locator('.tw-guide').inner_text()
    cx.close()

    # ── Venu du site pour installer : la marche à suivre s'ouvre seule, même après un « Plus tard », et tient sur un petit iPhone ──
    for taille in ((390, 664), (320, 480), (820, 1100)):
        appareil = {**iphone, 'viewport': dict(width=taille[0], height=taille[1])}
        if taille[0] == 820:
            appareil['user_agent'] = iphone['user_agent'].replace('iPhone; CPU iPhone OS', 'iPad; CPU OS')
        cx = navigateur.new_context(**appareil, locale='fr-FR', service_workers='block')
        cx.add_init_script("localStorage.setItem('turath.web.1',JSON.stringify({plus:Date.now()}))")
        ici = cx.new_page()
        ici.goto(site + 'app/#installer')
        assert attendre(ici, "!!document.querySelector('.tw-guide')", 6000)
        guide_iphone(ici, lambda nom: captures and ici.screenshot(path=str(captures / f'web-{nom}-{taille[0]}.png')), tablette=taille[0] == 820)
        assert attendre(ici, "!!document.querySelector('#main h1,#main h2')") and ici.evaluate("location.hash") in ('', '#home')
        if taille[0] == 390:
            # La même adresse, collée dans cet onglet : seule sa fin change. La marche à suivre revient, et l'écran ouvert ne bouge pas.
            ici.evaluate("location.hash='#quran'")
            assert attendre(ici, "document.body.dataset.space==='quran'")
            ici.evaluate("document.querySelector('#main').dataset.temoin='1';location.hash='#installer'")
            assert attendre(ici, "document.querySelector('.tw-guide')?.open", 3000)
            assert ici.evaluate("[location.hash,document.querySelector('#main').dataset.temoin,document.body.dataset.space]") == ['#quran', '1', 'quran']
            ici.locator('.tw-guide .tw-non').click()
            assert not ici.locator('.tw-guide').count()
        cx.close()

    # ── Android et ordinateur : le navigateur prête son bouton, un appui suffit ; sans lui, le menu est nommé ──
    android = {**iphone, 'user_agent': 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}
    for aide in (True, False):
        cx = navigateur.new_context(**android, locale='fr-FR', service_workers='block')
        cx.add_init_script("Object.defineProperty(navigator,'platform',{get:()=>'Linux armv81'})")
        la = cx.new_page()
        la.goto(site + 'app/#installer')
        if aide:
            la.evaluate("(()=>{const proposer=()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__demande=(window.__demande||0)+1;setTimeout(proposer,50)};dispatchEvent(e)};proposer()})()")
        assert attendre(la, "!!document.querySelector('.tw-invite')", 6000)
        if aide:
            assert la.locator('.tw-invite .tw-oui').inner_text() == 'Installer'
            la.locator('.tw-invite .tw-oui').click()
            # Refusé : Chrome propose de nouveau aussitôt. La carte ne revient pas, ni maintenant ni à la prochaine ouverture ; « Installer », depuis le site, la rend.
            assert attendre(la, "window.__demande===1")
            la.wait_for_timeout(400)
            assert not la.locator('.tw-invite').count() and la.evaluate("JSON.parse(localStorage.getItem('turath.web.1')).plus>0")
            for fin, attendu in (('', 0), ('#installer', 1)):
                la.goto('about:blank')
                la.goto(site + 'app/' + fin)
                la.evaluate("dispatchEvent(Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt:async()=>{}}))")
                la.wait_for_timeout(3000)
                assert la.locator('.tw-invite').count() == attendu, fin
        else:
            assert 'Ajouter à l’écran d’accueil' in la.locator('.tw-invite').inner_text() and not la.locator('.tw-guide').count()
            assert 'déjà installé' in la.locator('.tw-invite').inner_text()
            # Le navigateur propose un peu plus tard : son bouton remplace la consigne.
            la.evaluate("(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__demande=2};dispatchEvent(e)})()")
            assert la.locator('.tw-invite').count() == 1
            la.locator('.tw-invite .tw-oui').click()
            assert attendre(la, "window.__demande===2") and not la.locator('.tw-invite').count()
        cx.close()
    # Dans la fenêtre d'une autre application, Android n'a pas de menu pour installer : on envoie vers Chrome.
    cx = navigateur.new_context(**{**android, 'user_agent': android['user_agent'].replace('; Pixel 9)', '; Pixel 9; wv)') + ' Instagram 407.0.0.0.0 Android'}, locale='fr-FR', service_workers='block')
    cx.add_init_script("Object.defineProperty(navigator,'platform',{get:()=>'Linux armv81'})")
    la = cx.new_page()
    la.goto(site + 'app/#installer')
    assert attendre(la, "!!document.querySelector('.tw-invite')", 6000) and 'Ouvre cette page dans Chrome' in la.locator('.tw-invite').inner_text()
    if captures:
        la.screenshot(path=str(captures / 'web-installer-fenetre-390.png'))
    la.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copie=t}}})")
    la.locator('.tw-invite .tw-oui').click()
    assert attendre(la, "window.__copie===" + json.dumps(site + 'app/#installer')) and attendre(la, "document.getElementById('status').textContent.includes('Chrome')")
    cx.close()

    # ── Première visite, réseau coupé en route : les textes n'arrivent pas. L'écran le dit, n'invite pas à installer, et la page repart ──
    for reprise in ('bouton', 'réseau revenu'):
        cx = navigateur.new_context(**iphone, locale='fr-FR', service_workers='block')
        cx.route('**/donnees.js', lambda route: route.abort())
        coupee = cx.new_page()
        coupee.goto(site + 'app/#installer')
        assert attendre(coupee, "!!document.querySelector('.arret')")
        coupee.wait_for_timeout(3000)
        assert 'Le téléchargement s’est arrêté' in coupee.locator('#main').inner_text() and not coupee.locator('.tw-invite,.tw-guide').count()
        assert coupee.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if captures and reprise == 'bouton':
            coupee.screenshot(path=str(captures / 'web-telechargement-coupe-390.png'))
        cx.unroute('**/donnees.js')
        if reprise == 'bouton':
            coupee.locator('.arret button').click()
        else:
            coupee.evaluate("dispatchEvent(new Event('online'))")
        assert attendre(coupee, "!document.querySelector('.arret')&&!!document.querySelector('#main h1,#main h2')", 12000), reprise
        cx.close()
    return len(appels)


def tawfeex(navigateur, iphone, site, captures):
    """Tawfeex, depuis l'accueil et retour. Le serveur est joué : les écrans eux-mêmes sont essayés sur le vrai SQL, dans « server/client/essai »."""
    petit, serveur, erreurs, dehors = Petit(), edition.reglages()['url'], [], []
    cx = navigateur.new_context(**iphone, locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    cx.add_init_script(INSTALLEE + "sessionStorage.setItem('installee','1');")
    cx.route(lambda u: not u.startswith((site, 'data:', 'blob:')), lambda r: petit.servir(r) if r.request.url.startswith(serveur + '/') else (dehors.append(r.request.url), r.abort()))
    p = cx.new_page()
    p.set_default_timeout(9000)
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    js = p.evaluate
    accueil, la = "!!document.querySelector('.t-tawfeex a')", site + 'app/tawfeex/index.html'
    fil = "!!document.querySelector('#tawfeex .e-fil .page:not(.attente)')"
    tient = "[document.documentElement,...document.querySelectorAll('#tawfeex .ecran:not([hidden])')].every(e=>e.scrollWidth<=e.clientWidth)"

    # ── Depuis l'accueil, dans le thème choisi ; un visiteur lit sans compte ; « Revenir à TURÂTH » rend l'accueil, et le geste Retour ne ramène pas à Tawfeex ──
    for theme, vu in (('ivory', 'clair'), ('lapis', 'nuit')):
        p.goto(site + 'app/')
        attendre(p, accueil)
        js("t=>{const k='turath.reglages.1',x=JSON.parse(localStorage.getItem(k)||'{}');localStorage.setItem(k,JSON.stringify({...x,theme:t}))}", theme)
        p.goto(site + 'app/')
        attendre(p, accueil)
        assert js('document.documentElement.dataset.theme') == theme
        p.locator('.t-tawfeex a').click()
        p.wait_for_url(la)
        attendre(p, fil)
        assert js('document.documentElement.dataset.theme') == vu and js(tient), (theme, js('document.documentElement.dataset.theme'))
        assert QUESTION['t'] in p.locator('.e-fil').inner_text().replace('\u202f', ' ').replace('\xa0', ' ')
        if captures:
            p.screenshot(path=str(captures / f'web-tawfeex-{vu}-390.png'))
        p.get_by_role('button', name='Revenir à TURÂTH').click()
        p.wait_for_url(site + 'app/')
        attendre(p, accueil)
        p.go_back()
        p.wait_for_timeout(300)
        assert 'tawfeex' not in p.url, p.url
    # Le menu et la barre du haut y mènent aussi.
    assert js("[...document.querySelectorAll('#main-nav a,.t-circle')].filter(a=>a.getAttribute('href')==='./tawfeex/index.html').length") >= 2

    # ── Le suivi des wirds fait l'aller-retour : rien ne part avant l'accord, la séance d'un autre appareil revient avec ──
    seance = lambda quand: {'at': 0, 'counts': [1], 'seen': [], 'done': quand, 'changed': quand}
    suivi = "JSON.parse(localStorage.getItem('turath.awrad.local.1'))"
    p.goto(site + 'app/#wirds')
    attendre(p, "!!document.querySelector('#wird-space .wr-wcard')")
    wird = js("document.querySelector('#wird-space .wr-wcard').dataset.v")   # l'un de ceux qui sont déjà dans l'application
    p.locator('#wird-space [data-w="settings"]').first.click()
    p.locator('#wird-space [data-w="choose-open"]').first.click()
    p.locator('#wird-space [data-w="choose"][data-v="account"]').click()
    attendre(p, suivi + '.sync===true')
    ici, ailleurs = wird + ':2026-12-27:am', wird + ':2026-12-26:pm'
    petit.suivi = {'revision': 3, 'snapshot': {'selected': wird, 'profile': {}, 'entries': {ailleurs: seance(1798200000000)}}}
    js("([w,k,s])=>{const c='turath.awrad.local.1',x=JSON.parse(localStorage.getItem(c));x.selected=w;x.entries={[k]:s};localStorage.setItem(c,JSON.stringify(x))}", [wird, ici, seance(1798290000000)])
    p.reload()
    petit.appels.clear()
    p.locator('#wird-space [data-w="sync"]').click()
    p.wait_for_url(la)
    p.locator('dialog[open]').get_by_text('Connecte-toi pour synchroniser tes wirds').wait_for()
    assert js("sessionStorage.getItem('turath.wird.envoi')") is None and not any('personal' in c for c, _ in petit.appels)
    # Google et Facebook attendent que l'adresse du site soit inscrite sur le serveur : rien ici ne les propose.
    assert not p.locator('dialog[open]').get_by_text(re.compile('Google|Facebook')).count()
    p.get_by_role('button', name='Se connecter avec mon e-mail').click()
    p.get_by_label('Adresse e-mail').first.fill(ADRESSE)
    p.get_by_label('Mot de passe').first.fill(PASSE)
    p.locator('form').filter(has=p.get_by_label('Mot de passe')).locator('button[type=submit]').first.click()
    p.get_by_role('heading', name='Synchroniser ta progression').wait_for()
    assert '1 séance terminée sur cet appareil' in p.locator('main').inner_text() and not any('personal' in c for c, _ in petit.appels)
    p.get_by_role('button', name='Synchroniser maintenant').click()
    p.get_by_role('button', name='Revenir à mes wirds').wait_for()
    assert set(petit.suivi['snapshot']['entries']) == {ici, ailleurs} and petit.suivi['revision'] == 4, petit.suivi
    if captures:
        p.screenshot(path=str(captures / 'web-tawfeex-wirds-390.png'))
    p.get_by_role('button', name='Revenir à mes wirds').click()
    p.wait_for_url(site + 'app/#wirds')
    attendre(p, f"Object.keys({suivi}.entries).length===2&&{suivi}.synced>0")
    assert attendre(p, "document.querySelector('#wird-space').innerText.includes('Synchronisation terminée.')")
    assert js("sessionStorage.getItem('turath.wird.retour')") is None
    # La session reste ouverte sur cet appareil : au retour dans Tawfeex, aucun mot de passe n'est redemandé.
    p.goto(la)
    attendre(p, fil + "&&!!document.querySelector('.e-fil .cloche')")
    assert not dehors and not erreurs, (dehors, erreurs)
    cx.close()
    encoche(navigateur, petit, serveur, la)
    return len(petit.appels)


def encoche(navigateur, petit, serveur, la):
    """iPhone couché : l'encoche mange un bord de l'écran. Au Marché, ni un prix, ni un nom, ni un bouton ne passe dessous."""
    cx = navigateur.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', service_workers='block')
    cx.route(lambda u: u.startswith(serveur + '/'), petit.servir)
    p = cx.new_page()
    bords = {'top': 0, 'right': 47, 'bottom': 21, 'left': 47}
    cx.new_cdp_session(p).send('Emulation.setSafeAreaInsetsOverride', {'insets': {**bords, **{k + 'Max': v for k, v in bords.items()}}})
    p.goto(la)
    attendre(p, "!!document.querySelector('#tawfeex .e-fil .page:not(.attente)')")
    p.locator('#nav [data-tab=marche]').click()
    attendre(p, "!!document.querySelector('#tawfeex .e-marche:not([hidden]) .vente')&&!document.querySelector('#tawfeex.passe,#tawfeex .part')")
    dessous = p.evaluate("""m=>[...document.querySelectorAll('.e-marche button,.e-marche input,.e-marche h1,.e-marche b,.e-marche span,.e-marche small,.e-marche p')].filter(e=>{
      if(!e.checkVisibility({visibilityProperty:true,opacityProperty:true})||e.closest('.glisse')||!/^(BUTTON|INPUT)$/.test(e.tagName)&&!e.textContent.trim())return false;const r=e.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight&&(r.left<m-.5||r.right>innerWidth-m+.5)})
      .map(e=>e.tagName+' '+(e.textContent||e.placeholder||'').trim().slice(0,30)+' '+Math.round(e.getBoundingClientRect().left)).slice(0,8)""", 47)
    assert not dessous, ('sous l’encoche', dessous)
    cx.close()


def a_ranger(fichiers):
    """Tout, sauf les mots des récitants : ceux d'une voix se rangent quand on l'écoute."""
    return {n: e for n, e in fichiers.items() if not n.startswith('mots/')}


def second_temps(navigateur, iphone, site, web, fichiers, captures):
    """Avec le mode hors connexion."""
    cx = navigateur.new_context(**iphone, locale='fr-FR', timezone_id='Africa/Dakar')
    cx.add_init_script(INSTALLEE + "sessionStorage.setItem('installee','1');")
    erreurs = []
    p = cx.new_page()
    p.set_default_timeout(9000)
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    js = p.evaluate
    ranges = "caches.open('turath-app-1').then(c=>c.keys()).then(k=>k.length)"
    etat = """()=>new Promise(ok=>navigator.serviceWorker.ready.then(g=>{const c=new MessageChannel();c.port1.onmessage=e=>ok(e.data);g.active.postMessage({t:'manque'},[c.port2])}))"""
    p.goto(site + 'app/')
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')&&!!navigator.serviceWorker.controller", 15000)
    # Le cœur est là dès l'installation ; le reste se range tout seul, puis l'application le dit.
    assert js(ranges) >= len(edition.COEUR)
    jusqua(p, ranges, len(fichiers))
    avant = js(etat)
    assert avant['l'] == [] and avant['total'] == len(fichiers), avant
    assert attendre(p, "document.getElementById('status').textContent.includes('hors connexion')", 6000)

    # ── Sans réseau : l'application redémarre, les explications, la Qibla et le lecteur de PDF répondent ──
    cx.set_offline(True)
    p.reload()
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')")
    lourds = sorted(n for n in fichiers if n.startswith(('tafsir/', 'qibla/', 'vendor/pdf')))
    assert len(lourds) > 100
    assert js("l=>Promise.all(l.map(n=>fetch(n).then(r=>r.ok&&r.arrayBuffer()).then(b=>b&&b.byteLength>0)))", [lourds[0], lourds[-1], 'qibla/lieux.json', 'vendor/pdf.worker.mjs']) == [True] * 4
    js("location.hash='#quran/1:1'")
    assert attendre(p, r"document.body.dataset.space==='quran'&&/[\u0600-\u06ff]{4}/.test(document.querySelector('#main').innerText)"), 'le Coran se lit sans réseau'
    if captures:
        p.screenshot(path=str(captures / 'web-hors-connexion-390.png'))
    # Tawfeex s'ouvre aussi, le dit, et laisse revenir.
    p.goto(site + 'app/tawfeex/index.html')
    assert attendre(p, "document.querySelector('#tawfeex .e-fil')?.innerText.includes('Hors connexion')")
    if captures:
        p.screenshot(path=str(captures / 'web-tawfeex-hors-connexion-390.png'))
    p.get_by_role('button', name='Revenir à TURÂTH').click()
    assert attendre(p, "!!document.querySelector('#main h1,#main h2')")
    cx.set_offline(False)

    # ── Une nouvelle version : elle se télécharge à côté, puis remplace l'ancienne au retour dans l'application, sans mélange ──
    js_web = (web / 'web.js').read_text(encoding='utf-8')
    (web / 'web.js').write_text(js_web + '\nwindow.__neuve=2;\n', encoding='utf-8')
    change = sorted(n for n in fichiers if n.startswith('tafsir/'))[0]
    (web / change).write_bytes((web / change).read_bytes() + b' ')
    ancienne, neuve = fichiers[change], (web / change).read_bytes()
    lire = "n=>fetch(n).then(r=>r.arrayBuffer()).then(b=>b.byteLength,()=>'absent')"
    neufs = a_ranger(edition.sceller(web, '9.9.9'))
    js("navigator.serviceWorker.ready.then(g=>g.update())")
    jusqua(p, "navigator.serviceWorker.ready.then(g=>!!g.waiting)", True, 25)
    assert js("window.__neuve") is None and js(etat)['v'] == avant['v'], 'l’ancienne version reste en place tant qu’on est dedans'
    # Elle prend la place alors que rien ne passe (un Wi-Fi sans Internet) : l'explication qui a changé s'ouvre encore, dans son ancien exemplaire.
    Site.coupe = True
    p.reload()
    assert attendre(p, "window.__neuve===2", 15000), 'la nouvelle version a pris la place'
    apres = js(etat)
    assert apres['v'].startswith('9.9.9+') and apres['total'] == len(neufs) and apres['l'] == [change], apres
    assert js(lire, change) == len(neuve) - 1, 'l’ancien exemplaire est parti avant l’arrivée du nouveau'
    gardes = js("caches.open('turath-app-1').then(c=>c.keys()).then(k=>k.map(q=>q.url))")
    assert sorted(gardes) == sorted([f'{site}app/{change}?e={ancienne}', *(f'{site}app/{n}?e={e}' for n, e in neufs.items() if n != change)]), 'seul un contenu attend son remplaçant'
    # Le réseau revient : le nouvel exemplaire se range, et l'ancien quitte la mémoire de l'appareil.
    Site.coupe = False
    assert js(lire, change) == len(neuve)
    jusqua(p, ranges, len(neufs), 30)
    cles = js("caches.open('turath-app-1').then(c=>c.keys()).then(k=>k.map(q=>q.url))")
    assert sorted(cles) == sorted(f'{site}app/{n}?e={e}' for n, e in neufs.items()), 'les clés rangées ne sont pas celles de la nouvelle version'

    # ── Un fichier qui n'est pas celui attendu (serveur en retard d'une version, envoi coupé) est refusé, jamais rangé ──
    faux = sorted(n for n in neufs if n.startswith('tafsir/'))[1]
    bon = (web / faux).read_bytes()
    js("n=>caches.open('turath-app-1').then(c=>c.keys().then(k=>Promise.all(k.filter(q=>q.url.includes('/app/'+n+'?')).map(q=>c.delete(q)))))", faux)
    (web / faux).write_bytes(bon + b'\n')
    assert js("n=>fetch(n).then(()=>'servi',()=>'refus')", faux) == 'refus'
    assert not js("n=>caches.open('turath-app-1').then(c=>c.keys()).then(k=>k.some(q=>q.url.includes('/app/'+n+'?')))", faux)
    (web / faux).write_bytes(bon)
    assert js("n=>fetch(n).then(r=>r.ok)", faux) is True

    # ── Une version qui arrive au milieu d'une séance ne recharge rien : ni saisie ni enregistrement perdus ──
    (web / 'web.js').write_text(js_web + '\nwindow.__neuve=3;\n', encoding='utf-8')
    edition.sceller(web, '9.9.10')
    js("navigator.serviceWorker.ready.then(g=>g.update())")
    jusqua(p, "navigator.serviceWorker.ready.then(g=>!!g.waiting)", True, 25)
    js("window.__saisie='en cours';const vrai=Date.now.bind(Date);Date.now=()=>vrai()+20000")
    second = cx.new_page()
    second.goto(site + 'app/')
    assert attendre(second, "window.__neuve===3", 15000), 'une nouvelle ouverture prend la nouvelle version'
    assert attendre(p, "document.getElementById('status').textContent.includes('prochaine ouverture')")
    assert js("window.__saisie") == 'en cours' and js("window.__neuve") == 2, 'la page déjà ouverte n’a pas été rechargée'
    second.close()

    # ── Venu installer alors qu'une nouvelle version attend : la page se recharge d'elle-même, et la marche à suivre s'ouvre quand même ──
    (web / 'web.js').write_text(js_web + '\nwindow.__neuve=4;\n', encoding='utf-8')
    edition.sceller(web, '9.9.11')
    js("navigator.serviceWorker.ready.then(g=>g.update())")
    jusqua(p, "navigator.serviceWorker.ready.then(g=>!!g.waiting)", True, 25)
    venu = cx.new_page()
    venu.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>false});localStorage.setItem('turath.web.1',JSON.stringify({plus:Date.now()}))")
    venu.goto(site + 'app/#installer')
    assert attendre(venu, "window.__neuve===4&&!!document.querySelector('.tw-guide')?.open", 15000), 'la mise à jour a fait oublier l’installation'
    venu.close()
    assert not erreurs, erreurs
    cx.close()


def main(args):
    base = Path(args[0]).resolve()
    captures = Path(args[1]).resolve() if len(args) > 1 else None
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    web = base / 'web-essai'
    serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Site)
    site = f'http://127.0.0.1:{serveur.server_address[1]}/'
    edition.construire(base, site, web)
    edition.verifier(web, essai=True)
    fichiers = a_ranger(json.loads(re.search(r',FICHIERS=(\{.*?\});', (web / 'sw.js').read_text(encoding='utf-8'))[1]))
    Site.racines = {'/app/': web, '/k/': ICI.parents[2] / 'docs' / 'k'}
    threading.Thread(target=serveur.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            navigateur = pw.chromium.launch()
            iphone = {k: v for k, v in pw.devices['iPhone 14'].items() if k != 'default_browser_type'}
            n = premier_temps(navigateur, iphone, site, captures)
            print(f'PASS édition web, serveur et partage : {n} appels, tous par la page et dans sa politique de sécurité')
            tawfeex(navigateur, iphone, site, captures)
            print('PASS édition web, Tawfeex : ouvert depuis l’accueil dans le thème choisi, retour sans détour, wirds synchronisés après accord')
            second_temps(navigateur, iphone, site, web, fichiers, captures)
            print(f'PASS édition web, hors connexion : {len(fichiers)} fichiers rangés, redémarrage sans réseau, mise à jour à l’ouverture, jamais en pleine séance ni aux dépens de l’installation, fichier inattendu refusé')
            navigateur.close()
    finally:
        serveur.shutdown()
        shutil.rmtree(web, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1:])
