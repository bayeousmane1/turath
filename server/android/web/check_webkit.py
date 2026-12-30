"""L'édition web dans le moteur de Safari (WebKit).

    python3 server/android/web/check_webkit.py <dossier>/turath-v041 [dossier des captures]

La page démarre, chaque rubrique du menu s'affiche sans erreur ni débordement, le Coran et une explication se lisent,
un verset touché dans une page de texte se range au-dessus de sa fiche, en affichage agrandi les feuilles gardent leur taille
et, sur l'écran d'un iPhone, chaque rubrique ses mots entiers,
le carnet de douas se chiffre et se rouvre,
le calendrier donne la date de l'hégire et son fichier d'agenda, les heures de prière leur ciel, leur tableau et leur image,
puis toute l'application se range pour le hors connexion.
Le serveur n'est pas appelé."""
import json
import re
import shutil
import sys
import threading
import time
import http.server
from pathlib import Path
from types import SimpleNamespace

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parent / 'seance'), str(ICI.parent / 'livres'), str(ICI.parent / 'lecture'), str(ICI.parent / 'edition')]
import edition  # noqa: E402
from check_famille import MOTS, RUBRIQUES  # noqa: E402
from check_feuilles import PAGE as FEUILLES, check_feuilles  # noqa: E402
from check_lecture import RANGE  # noqa: E402
from check_livres import pdf  # noqa: E402
from check_web import Site  # noqa: E402
from webkit import WebKit  # noqa: E402

# Après le démarrage : toute erreur, toute demande refusée par la politique de sécurité est retenue.
TEMOINS = """window.__err=[];window.__csp=[];
addEventListener('error',e=>__err.push(String(e.message||e.type)+' '+(e.filename||'').split('/').pop()+':'+(e.lineno||0)));
addEventListener('unhandledrejection',e=>__err.push('promesse : '+String(e.reason&&e.reason.message||e.reason)));
document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI));"""
VU = """const m=document.querySelector('#main');return{espace:document.body.dataset.space||'',lettres:(m.innerText||'').trim().length,
 large:document.documentElement.scrollWidth-innerWidth,err:window.__err.splice(0),csp:window.__csp.splice(0),titre:((m.querySelector('h1,h2')||{}).textContent||'').trim().slice(0,40)}"""
# Le lecteur de PDF, appelé comme l'application l'appelle : un document de trois pages s'ouvre, sa deuxième page se dessine et se lit.
PDF = """const fin=arguments[arguments.length-1],octets=new Uint8Array(arguments[0]),ici=n=>new URL('./vendor/'+n,location.href.split('#')[0]).href;
import(ici('pdf.mjs')).then(async lib=>{
 lib.GlobalWorkerOptions.workerSrc=ici('pdf.worker.mjs');
 const doc=await lib.getDocument({data:octets,isEvalSupported:false,useWasm:false,disableFontFace:true,enableXfa:false,cMapUrl:ici('cmaps/'),cMapPacked:true,standardFontDataUrl:ici('standard_fonts/')}).promise;
 const page=await doc.getPage(2),v=page.getViewport({scale:1}),toile=document.createElement('canvas');toile.width=v.width;toile.height=v.height;
 await page.render({canvasContext:toile.getContext('2d'),viewport:v,canvas:toile}).promise;
 const px=toile.getContext('2d').getImageData(0,0,toile.width,toile.height).data;let encre=0;for(let i=3;i<px.length;i+=4)if(px[i]>128&&px[i-3]<128)encre++;
 fin({pages:doc.numPages,texte:(await page.getTextContent()).items.map(x=>x.str).join(''),encre})
}).catch(e=>fin({erreur:String(e&&e.message||e)}))"""
MOYENS = """return{partage:typeof navigator.share,veille:typeof navigator.wakeLock,enregistreur:typeof MediaRecorder,
 formats:typeof MediaRecorder==='function'?['audio/mp4','audio/webm','audio/webm;codecs=opus'].filter(t=>MediaRecorder.isTypeSupported(t)):[],
 dictee:typeof (window.SpeechRecognition||window.webkitSpeechRecognition),boussole:typeof DeviceOrientationEvent,position:typeof navigator.geolocation,
 base:typeof indexedDB,presse:typeof (navigator.clipboard||{}).writeText,memoire:typeof (navigator.storage||{}).persist}"""


def main(args):
    base = Path(args[0]).resolve()
    captures = Path(args[1]).resolve() if len(args) > 1 else None
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    assert shutil.which('WebKitWebDriver') and shutil.which('Xvfb'), 'Il manque le moteur de Safari : apt-get install webkit2gtk-driver xvfb'
    web, cadre, petite = base / 'web-essai-webkit', base / 'web-essai-cadre', base / 'web-essai-feuilles'
    serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Site)
    site = f'http://127.0.0.1:{serveur.server_address[1]}/'
    edition.construire(base, site, web)
    fichiers = json.loads(re.search(r',FICHIERS=(\{.*?\});', (web / 'sw.js').read_text(encoding='utf-8'))[1])
    fichiers = {n: c for n, c in fichiers.items() if not n.startswith('mots/')}      # ceux-là se rangent à l'écoute, voix par voix
    Site.racines = {'/app/': web, '/k/': ICI.parents[2] / 'docs' / 'k'}
    threading.Thread(target=serveur.serve_forever, daemon=True).start()
    w = WebKit()
    photo = lambda nom: captures and w.photo(str(captures / f'webkit-{nom}.png'))
    try:
        w.aller(site + 'app/')
        w.attendre("!!document.querySelector('#main h1,#main h2')&&!!window.TurathWeb&&!!window.TurathKamil")
        assert 'Erreur de démarrage' not in w.js("return document.querySelector('#main').innerText")
        moteur = w.js('return navigator.userAgent')
        assert 'AppleWebKit' in moteur and 'Chrome' not in moteur, moteur
        w.js(TEMOINS)
        largeur = w.js('return innerWidth')
        photo('accueil')

        # ── Chaque rubrique du menu s'ouvre, a du contenu, ne déborde pas et ne lève aucune erreur ──
        liens = w.js("return [...new Set([...document.querySelectorAll('#main-nav a,.mobile-nav a')].map(a=>a.getAttribute('href')).filter(h=>/^#[a-z]/.test(h||'')))]")
        assert len(liens) >= 12, liens
        vues = {}
        for lien in liens:
            w.js('location.hash=arguments[0]', lien)
            time.sleep(.7)
            w.attendre("(document.querySelector('#main').innerText||'').trim().length>20")
            v = w.js(VU)
            assert not v['err'] and not v['csp'] and v['large'] <= 1 and v['lettres'] > 20, (lien, v)
            vues[lien] = v['titre']
        photo('derniere-rubrique')

        # ── Le Coran s'affiche en arabe, puis l'explication d'un verset se charge depuis ses fichiers ──
        w.js("location.hash='#quran/1:1'")
        w.attendre(r"document.body.dataset.space==='quran'&&/[\u0600-\u06ff]{4}/.test(document.querySelector('#main').innerText)")
        time.sleep(.6)
        photo('coran')
        assert w.asynchrone("const fin=arguments[arguments.length-1];fetch('tafsir/1.json').then(r=>r.json()).then(j=>fin(!!j),()=>fin(false))") is True
        lu = w.asynchrone(PDF, list(pdf(3)))
        assert lu.get('pages') == 3 and lu.get('texte') == 'Page 2' and lu.get('encre', 0) > 200, lu
        # ── Affichage « Page » : le verset touché en bas de l'écran se range au-dessus de sa fiche, dans ce moteur aussi ──
        def regler(disposition):
            w.js("document.querySelector('.ql-outils [data-q=prefs]').click()")
            w.attendre("document.querySelector('#q-modal').open")
            w.js("document.querySelector('#q-modal [data-q=pref][data-k=layout][data-v='+arguments[0]+']').click();document.querySelector('#q-modal [data-q=close].q-primary').click()", disposition)
            w.attendre(f"document.querySelector('.ql').dataset.mode==='{disposition}'&&!document.querySelector('#q-modal').open")

        w.js("location.hash='#quran/2:3'")
        w.attendre("location.hash==='#quran/2:3'&&!!document.querySelector('.ql-outils [data-q=prefs]')")
        regler('page')
        # Une image de plus : la page a fini de venir au verset ouvert avant que le contrôle ne la fasse défiler.
        assert w.asynchrone("const fin=arguments[arguments.length-1];requestAnimationFrame(()=>requestAnimationFrame(()=>fin(true)))") is True
        w.js("const e=document.querySelector('.q-page-text [data-i=\"12\"]');scrollBy(0,e.getBoundingClientRect().bottom-innerHeight+230);e.click()")
        w.attendre("document.querySelector('.ql').classList.contains('ql-apercu')&&location.hash==='#quran/2:5'")
        w.attendre(RANGE)
        time.sleep(.4)
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('page de texte', v)
        photo('coran-page')
        w.js("document.querySelector('.q-verse.q-current [data-q=fiche-fermer]').click()")
        regler('verse')
        for lien in ('#qibla', '#kamil', '#seance/nouvelle', '#dollu', '#ecoute'):
            w.js('location.hash=arguments[0]', lien)
            time.sleep(1)
            v = w.js(VU)
            assert not v['err'] and not v['csp'] and v['large'] <= 1, (lien, v)
            photo(lien.strip('#').replace('/', '-'))

        # ── Affichage agrandi : ici les vw et les vh ne grossissent pas avec la page ; l'explication garde tout l'écran et la feuille des villes toute sa largeur ──
        def agrandir(taille):
            w.js("location.hash='#affichage'")
            w.attendre("!!document.querySelector('.lv-page input[name=lv-zoom]')")
            w.js("document.querySelector('.lv-page input[name=lv-zoom][value=\"'+arguments[0]+'\"]').click()", taille)
            w.attendre(f"document.documentElement.classList.contains('lv-zoom')==={'false' if taille == '1' else 'true'}")

        place = "const r=document.querySelector(arguments[0]).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight].map(Math.round)"
        agrandir('1.5')
        w.js("location.hash='#quran/1:2'")
        w.attendre("location.hash==='#quran/1:2'&&!!document.querySelector('.q-verse.q-current [data-q=explain]')")
        w.js("document.querySelector('.q-verse.q-current [data-q=explain]').click()")
        w.attendre("document.querySelector('#q-modal').open&&!!document.querySelector('#q-modal .tf-core')")
        time.sleep(.6)
        f = w.js(place, '#q-modal')
        dedans = lambda f: f[0] >= -1 and f[1] >= -1 and f[2] <= f[4] + 1 and f[3] <= f[5] + 1
        assert dedans(f) and f[2] - f[0] >= min(860, .96 * f[4]) - 2 and (f[4] > 640 or f[3] - f[1] >= f[5] - 2), ('explication en affichage agrandi', f)
        photo('explication-agrandie')
        w.js("document.querySelector('#q-modal button[aria-label=Fermer]').click()")
        w.attendre("!document.querySelector('#q-modal').open")
        w.js("location.hash='#qibla'")
        w.attendre("[...document.querySelectorAll('.qb button')].some(b=>/Choisir une ville/.test(b.textContent))")
        w.js("[...document.querySelectorAll('.qb button')].find(b=>/Choisir une ville/.test(b.textContent)).click()")
        w.attendre("!!document.querySelector('.qb-sheet')&&document.querySelector('.qb-sheet').open")
        time.sleep(.6)
        f = w.js(place, '.qb-sheet')
        assert dedans(f) and f[2] - f[0] >= min(540, f[4]) - 2, ('villes de la Qibla en affichage agrandi', f)
        w.js("document.querySelector('.qb-sheet button[aria-label=Fermer]').click()")
        w.attendre("!document.querySelector('.qb-sheet').open")
        # Nouveau Kamil : la question garde sa ligne, le compteur passe dessous au lieu de la recouvrir.
        # La fenêtre d'essai est plus large qu'un téléphone : le formulaire reçoit la place qu'il a sur un écran de 360 px agrandi une fois et demie.
        w.js("location.hash='#kamil/nouveau'")
        w.attendre("!!document.querySelector('.km-gens .km-pas')")
        w.js("document.querySelector('.km-nouveau').style.setProperty('width','208px')")
        time.sleep(.4)
        g = w.js("""const o=[],B=e=>e.getBoundingClientRect();for(const g of document.querySelectorAll('.km-gens')){const a=g.firstElementChild,c=g.querySelector('.km-pas');if(!c||!B(a).width)continue;const p=B(a),q=B(c);
          if(a.scrollWidth>a.clientWidth+1||(p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1))o.push(a.textContent.slice(0,24))}
          return{compteurs:document.querySelectorAll('.km-gens .km-pas').length,sous:o}""")
        assert g['compteurs'] and not g['sous'], ('question du Kamil en affichage agrandi', g)
        photo('kamil-nouveau-agrandi')
        v = w.js(VU)
        assert not v['err'] and not v['csp'], ('affichage agrandi', v)
        agrandir('1')

        # ── Carnet de douas : fermé par un code, il est chiffré avec les moyens de Safari, se referme et se rouvre ──
        ecrit = 'Une intention d’essai pour le moteur de Safari'
        saisir = "const i=document.querySelector(arguments[0]);i.value=arguments[1];i.dispatchEvent(new Event('input',{bubbles:true}))"
        toucher = "const b=document.querySelector(arguments[0]);b.scrollIntoView({block:'center'});b.click()"
        garde = "return localStorage.getItem('turath.douas.1')||''"
        w.js("location.hash='#douas'")
        w.attendre("!!document.querySelector('#do-page .do-bienvenue')")
        w.js(toucher, '#do-page [data-do="code:poser"]')
        w.attendre("!!document.querySelector('#do-feuille #do-c1')")
        w.js(saisir, '#do-c1', '2468')
        w.js(saisir, '#do-c2', '2468')
        w.js(toucher, '#do-feuille button[type=submit]')
        w.attendre("document.body.innerText.includes('Le carnet est maintenant fermé par ton code.')")
        assert '"coffre"' in w.js(garde) and '"carnet"' not in w.js(garde)
        w.js("location.hash='#douas'")
        w.attendre("!!document.querySelector('#do-page [data-do=\"ecrire\"]')")
        w.js(toucher, '#do-page [data-do="ecrire"]')
        w.attendre("!!document.querySelector('#do-feuille #do-t')")
        w.js(saisir, '#do-t', ecrit)
        w.js(toucher, '#do-feuille button[type=submit]')
        w.attendre("document.querySelectorAll('#do-page .do-carte').length===1")
        assert ecrit in w.js("return document.querySelector('#do-page').innerText") and ecrit not in w.js(garde) and 'essai' not in w.js(garde), 'rien de lisible sur l’appareil'
        photo('douas')
        w.js(toucher, '#do-page [data-do="refermer"]')
        w.attendre("!!document.querySelector('#do-page .do-porte')")
        assert ecrit not in w.js("return document.body.innerText")
        w.js(saisir, '#do-code', '0000')
        w.js(toucher, '#do-ouvrir button[type=submit]')
        w.attendre("(document.querySelector('#do-alerte')||{}).innerText==='Ce n’est pas ce code.'")
        w.js(saisir, '#do-code', '2468')
        w.js(toucher, '#do-ouvrir button[type=submit]')
        w.attendre("document.querySelectorAll('#do-page .do-carte').length===1")
        assert ecrit in w.js("return document.querySelector('#do-page').innerText")
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('carnet de douas', v)
        w.js("localStorage.removeItem('turath.douas.1');localStorage.removeItem('turath.douas.porte')")

        # ── Calendrier spirituel : la date de l'hégire, la fiche d'un temps fort et le fichier d'agenda, dans ce moteur aussi ──
        w.js("location.hash='#calendrier'")
        w.attendre("!!document.querySelector('#cl-page .cl-phare')&&document.querySelectorAll('#cl-page .cl-jours .cl-case').length===7")
        tete = w.js("return document.querySelector('#cl-page .cl-tete p').textContent")
        assert re.fullmatch(r'(1er|\d{1,2}) \S+( \S+)? 14\d\d · Calendrier lunaire', tete), tete
        assert w.js("return document.querySelectorAll('#cl-page .cl-jours [aria-current=date]').length") == 1
        nom = w.js("return document.querySelector('#cl-page .cl-phare .cl-nom').textContent")
        time.sleep(.4)
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('calendrier', v)
        photo('calendrier')
        w.js(toucher, '#cl-page .cl-phare')
        w.attendre("!!document.querySelector('#cl-feuille')&&document.querySelector('#cl-feuille').open")
        assert w.js("return document.querySelector('#cl-feuille h2').textContent") == nom
        assert 'annonce fait foi' in w.js("return document.querySelector('#cl-feuille .cl-origine').textContent")
        photo('calendrier-fiche')
        w.js(toucher, '#cl-feuille [data-cl="fermer"]')
        w.attendre("!document.querySelector('#cl-feuille').open")
        w.js("location.hash='#calendrier/rappels'")
        w.attendre("!!document.querySelector('#cl-page .cl-agenda')")
        w.js(toucher, '#cl-page [data-cl="tradition:mouride"]')
        w.attendre("(JSON.parse(localStorage.getItem('turath.calendrier.1')||'{}').traditions||{}).mouride===true")
        # Le fichier d'agenda est retenu au passage, sans laisser le moteur ouvrir un téléchargement.
        w.js("window.__ics=null;const o=URL.createObjectURL,c=HTMLAnchorElement.prototype.click;window.__rendre=()=>{URL.createObjectURL=o;HTMLAnchorElement.prototype.click=c};"
             "URL.createObjectURL=b=>{window.__ics=b;return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){}")
        w.js(toucher, '#cl-page [data-cl="agenda"]')
        w.attendre("!!window.__ics")
        ics = w.asynchrone("const fin=arguments[arguments.length-1];window.__ics.text().then(fin,()=>fin(''))")
        w.js("window.__rendre()")
        assert ics.startswith('BEGIN:VCALENDAR\r\n') and 'SUMMARY:Grand Magal de Touba' in ics and ics.count('BEGIN:VEVENT') >= 9, ics[:300]
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('mes rappels', v)
        photo('calendrier-rappels')
        w.js("localStorage.removeItem('turath.calendrier.1');localStorage.removeItem('turath.calendrier.vu')")

        # ── Heures de prière : la ville cherchée, le ciel, les heures, le mois, et l'image fabriquée par ce moteur ──
        w.js("location.hash='#prieres'")
        w.attendre("!!document.querySelector('#pr-page [data-pr=ville]')")
        w.js(toucher, '#pr-page [data-pr=ville]')
        w.attendre("!!document.querySelector('#pr-cherche')")
        w.js(saisir, '#pr-cherche', 'thies')
        w.attendre("(document.querySelector('#pr-villes strong')||{}).textContent==='Thiès'")
        w.js(toucher, '#pr-villes [data-pr="choisir:0"]')
        w.attendre("document.querySelectorAll('#pr-jour .pr-l').length===5&&!document.querySelector('#pr-boite').open")
        du_jour = w.js("return [...document.querySelectorAll('#pr-jour .pr-l time,#pr-jour .pr-l-lever:not(.pr-l-demain) time')].map(x=>x.textContent)")
        assert len(du_jour) == 6 and du_jour == sorted(du_jour) and all(re.fullmatch(r'\d\d:\d\d', x) for x in du_jour), du_jour
        assert w.js("const b=document.querySelector('#pr-heros svg').getBoundingClientRect();return b.width>300&&b.height>200")
        time.sleep(.4)
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('heures de prière', v)
        photo('prieres')
        w.js("location.hash='#prieres/mois'")
        w.attendre("document.querySelectorAll('#pr-page tbody tr:not(.pr-lunaison)').length>=28")
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('le mois', v)
        photo('prieres-mois')
        w.js("location.hash='#prieres/ecran'")
        w.attendre("!!document.querySelector('#pr-mur #pr-montre')")
        v = w.js(VU)
        assert not v['err'] and not v['csp'] and v['large'] <= 1, ('l’écran de la mosquée', v)
        photo('prieres-mosquee')
        # Un écran fait pour être lu de loin a ses propres tailles : agrandi ou non, tout y reste au même endroit.
        def mur():
            w.js("location.hash='#prieres/ecran'")
            w.attendre("!!document.querySelector('#pr-mur #pr-montre')")
            time.sleep(.6)
            return w.js("return ['#pr-mur','.pr-mur ol','.pr-mur li:last-child','.pr-mur-b'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})")
        avant = mur()
        agrandir('1.5')
        apres = mur()
        photo('prieres-mosquee-agrandie')
        agrandir('1')
        assert all(abs(a - b) <= 2 for x, y in zip(avant, apres) for a, b in zip(x, y)), ('l’écran de la mosquée en affichage agrandi', avant, apres)
        w.js("location.hash='#prieres'")
        w.attendre("!!document.querySelector('#pr-jour')")
        # Le ciel est un dessin SVG posé sur une toile : si ce moteur la disait « souillée », aucune image ne pourrait en sortir.
        w.js("window.__image=null;const o=URL.createObjectURL,c=HTMLAnchorElement.prototype.click;window.__rendre=()=>{URL.createObjectURL=o;HTMLAnchorElement.prototype.click=c};"
             "URL.createObjectURL=b=>{window.__image=b;return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){}")
        w.js(toucher, '#pr-page [data-pr="partager:jour"]')
        w.attendre("!!(document.querySelector('.ca-feuille #ca-scene')||{dataset:{}}).dataset.pret", 20)
        time.sleep(.5)
        photo('prieres-image')
        w.js(toucher, '.ca-feuille [data-ca=garder]')
        w.attendre("!!window.__image", 20)
        image = w.asynchrone("const fin=arguments[arguments.length-1];window.__image.arrayBuffer().then(t=>{const o=new Uint8Array(t);fin([window.__image.type,o.length,o[0],o[1]])},()=>fin([]))")
        w.js("window.__rendre()")
        assert image and image[0] == 'image/jpeg' and image[1] > 40_000 and image[2:] == [0xff, 0xd8], image
        v = w.js(VU)
        assert not v['err'] and not v['csp'], ('l’image des heures', v)
        w.js("document.querySelector('.ca-feuille [data-ca=fermer]').click()")
        lieu = w.js("return localStorage.getItem('turath.prieres.1')")
        w.js("localStorage.removeItem('turath.prieres.1');localStorage.removeItem('turath.prieres.vu')")

        # ── Hors connexion : le mode se met en place et tout finit rangé, fichier par fichier ──
        w.attendre("!!navigator.serviceWorker&&!!navigator.serviceWorker.controller", 20)
        compte = "const fin=arguments[arguments.length-1];caches.open('turath-app-1').then(c=>c.keys()).then(k=>fin(k.length),()=>fin(-1))"
        limite = time.time() + 90
        while (n := w.asynchrone(compte)) != len(fichiers):
            assert time.time() < limite, ('rangés', n, 'sur', len(fichiers))
            time.sleep(1)
        range_ = w.asynchrone("const fin=arguments[arguments.length-1];caches.open('turath-app-1').then(c=>c.match(location.href.split('#')[0].replace(/[^/]*$/,'')+'qibla/lieux.json',{ignoreSearch:true})).then(r=>fin(!!r&&r.ok),()=>fin(false))")
        assert range_ is True
        v = w.js(VU)
        assert not v['err'] and not v['csp'], v

        # ── Sur l'écran d'un iPhone, en « Maximum » dès l'ouverture : ce moteur compte autrement qu'Android et la feuille s'y adapte (voir « agrandissement »
        # dans edition.py). Aucun mot coupé au milieu, rien qui dépasse ; « Direct » descend jusqu'à la barre et son bouton contient son mot ──
        cadre.mkdir(exist_ok=True)
        (cadre / 'index.html').write_text('<!doctype html><meta charset="utf-8"><title>iPhone</title><style>body{margin:0}iframe{display:block;border:0;width:390px;height:763px}</style>'
                                          '<iframe id="tel" src="/app/"></iframe>', encoding='utf-8')
        Site.racines['/cadre/'] = cadre
        w.js("localStorage.setItem('turath.affichage.1',JSON.stringify({zoom:1.5}));localStorage.setItem('turath.prieres.1',arguments[0])", lieu)
        w.aller(site + 'cadre/')
        w.s('POST', '/frame', {'id': w.s('POST', '/element', {'using': 'css selector', 'value': '#tel'})})
        w.attendre("!!document.querySelector('#main h1,#main h2')&&!!window.TurathWeb&&document.documentElement.classList.contains('lv-zoom')")
        assert w.js('return innerWidth') == 390
        for rubrique in RUBRIQUES:
            w.js("location.hash='#'+arguments[0]", rubrique)
            time.sleep(.7)
            coupes, large = w.js(f'return ({MOTS})()'), w.js('return document.documentElement.scrollWidth-innerWidth')
            assert not coupes and large <= 1, (rubrique, 'affichage agrandi sur iPhone', coupes[:8], large)
            if rubrique == 'quran/live-intelligent':
                g = w.js("""const B=s=>document.querySelector(s).getBoundingClientRect(),r=document.createRange(),m=document.querySelector('.live-garde .live-mic');r.selectNodeContents(m);
                  return{bas:B('.live-garde').bottom-B('.mobile-nav').top,mot:Math.max(...[...r.getClientRects()].map(x=>x.width))/m.getBoundingClientRect().width}""")
                assert abs(g['bas']) <= 8 and g['mot'] < .85, ('Direct, affichage agrandi sur iPhone', g)
                photo('direct-agrandi')
            if rubrique == 'prieres':  # sans cloche ici : toutes les heures du jour s'arrêtent au même bord, le lever du soleil aussi
                bords = w.js("return [...document.querySelectorAll('.pr-l-heure')].map(e=>{const r=document.createRange();r.selectNodeContents(e);return Math.round(r.getBoundingClientRect().right)})")
                assert len(bords) >= 6 and max(bords) - min(bords) <= 1, ('heures de prière, affichage agrandi sur iPhone', bords)
        # « Écoute & Trajet » en grand écran a ses propres tailles : agrandi ou non, ses boutons restent ronds et de la même taille, cinq sous le texte qui suit la voix, trois sur l'écran noir.
        w.js("location.hash='#ecoute'")
        w.attendre("!!document.querySelector('.ec-une [data-ec=\"feuille:ajout:sourates\"]')")
        w.js(toucher, '.ec-une [data-ec="feuille:ajout:sourates"]')
        w.attendre("!!document.querySelector('#ec-feuille [data-ec=\"ajout-s:112\"]')")
        w.js(toucher, '#ec-feuille [data-ec="ajout-s:112"]')
        TOUCHES = "return [...document.querySelectorAll('.ec-plein .ec-touches button')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height].map(Math.round)})"
        def volant():
            w.js("location.hash='#ecoute/grand'")
            w.attendre("!!document.querySelector('.ec-plein .ec-jouer')&&!document.querySelector('dialog[open]')")
            time.sleep(.5)
            suivi = w.js(TOUCHES)
            photo('ecoute-suivi')
            w.js(toucher, '.ec-plein [data-ec="veille"]')
            time.sleep(.5)
            noir = w.js(TOUCHES)
            w.js(toucher, '.ec-plein [data-ec="veille"]')
            time.sleep(.3)
            return suivi + noir
        agrandis = volant()
        photo('ecoute-agrandie')
        agrandir('1')
        normaux = volant()
        assert len(agrandis) == 8 and all(abs(l - h) <= 1 for l, h in agrandis) and all(abs(a - b) <= 2 for x, y in zip(agrandis, normaux) for a, b in zip(x, y)), ('Écoute & Trajet, affichage agrandi sur iPhone', agrandis, normaux)
        w.s('POST', '/frame', {'id': None})

        # ── Les feuilles et le retour arrière : le geste de l'iPhone qui revient d'un écran referme la feuille du dessus, et rien d'autre ──
        petite.mkdir(exist_ok=True)
        (petite / 'index.html').write_text(FEUILLES, encoding='utf-8')
        Site.racines['/feuilles/'] = petite
        check_feuilles(SimpleNamespace(goto=w.aller, evaluate=lambda c: w.js('return ' + c), wait_for_timeout=lambda ms: time.sleep(ms / 1000)),
                       lambda n: f'{site}feuilles/?{n}', 25)
        moyens = w.js(MOYENS)
        print('moteur :', w.caps.get('browserName'), w.caps.get('browserVersion'), '| fenêtre :', largeur, 'px')
        print('moyens de ce moteur sur Linux (ceux de l’iPhone diffèrent) :', json.dumps(moyens, ensure_ascii=False, sort_keys=True))
        print(f'PASS édition web dans le moteur de Safari : {len(vues)} rubriques sans erreur ni débordement, Coran, page de texte, explication et PDF lus, {len(fichiers)} fichiers rangés hors connexion, {len(RUBRIQUES)} écrans agrandis sans un mot coupé')
    finally:
        w.fermer()
        serveur.shutdown()
        shutil.rmtree(web, ignore_errors=True)
        shutil.rmtree(cadre, ignore_errors=True)
        shutil.rmtree(petite, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1:])
