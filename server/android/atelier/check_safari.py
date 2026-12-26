"""Ajouter une œuvre et la publier, dans le moteur de Safari, celui de l'iPhone : les fichiers choisis, la clé, l'envoi, le calage par le véritable outil, l'oreille, la mise en ligne.

    python3 server/android/atelier/check_safari.py <dossier>/turath-v041 [dossier des captures]

GitHub est joué sur place (qasaid/faux_github.py), sous /faux/ : rien ne sort de la machine."""
import contextlib
import http.server
import io
import json
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI.parent), str(ICI.parent / 'web')]
from atelier.check_atelier import CLE, TITRE, Faux, depot_dessai, essai, exemple, outil, papier  # noqa: E402
import edition  # noqa: E402
from check_web import Site  # noqa: E402
from webkit import WebKit  # noqa: E402

# Ce que la page dit, ce qui lui échappe, et GitHub qui répond ici.
TEMOINS = """window.__err=[];window.lesAvis=[];addEventListener('error',e=>__err.push(String(e.message||e.type)+':'+(e.lineno||0)));
addEventListener('unhandledrejection',e=>__err.push('promesse : '+String(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));
document.addEventListener('securitypolicyviolation',e=>__err.push(e.violatedDirective+' '+e.blockedURI));
const s=document.querySelector('#status');new MutationObserver(()=>{if(s.textContent)lesAvis.push(s.textContent.replace(/\\u00a0/g,' '))}).observe(s,{childList:true});
const la=arguments[0]+'faux/',ici=u=>String(u&&u.url||u).replace('https://api.github.com/',la),f=fetch,o=XMLHttpRequest.prototype.open;
window.fetch=(u,x)=>f.call(window,ici(u),x);XMLHttpRequest.prototype.open=function(m,u,...r){return o.call(this,m,ici(u),...r)}"""
# Piloté, ce moteur est toujours en navigation privée, et n'y range aucun enregistrement. La page les tient alors elle-même, le temps de l'essai.
TENIR = """const l=[],mettre=v=>v instanceof Blob?{__son:l.push(v)-1}:v&&v.constructor===Object&&Object.values(v).some(x=>x instanceof Blob)?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,mettre(x)])):v,
 rendre=v=>!v||typeof v!=='object'?v:'__son' in v?l[v.__son]:Array.isArray(v)?v.map(rendre):v.constructor===Object&&Object.values(v).some(x=>x&&x.__son>=0)?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,rendre(x)])):v,
 put=IDBObjectStore.prototype.put,d=Object.getOwnPropertyDescriptor(IDBRequest.prototype,'result');
IDBObjectStore.prototype.put=function(v,...k){return put.call(this,mettre(v),...k)};Object.defineProperty(IDBRequest.prototype,'result',{...d,get(){return rendre(d.get.call(this))}})"""


class Serveur(Site):
    """L'édition web sous /app/, et GitHub sous /faux/."""
    faux = None

    def jouer(self):
        u = urlparse(self.path)
        code, tetes, corps = self.faux.repondre(self.command, unquote(u.path[5:]), dict(parse_qsl(u.query)), dict(self.headers), self.rfile.read(int(self.headers.get('content-length') or 0)))
        self.send_response(code)
        for k, v in {**tetes, 'content-length': str(len(corps))}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(corps)

    def do_GET(self):
        self.jouer() if self.path.startswith('/faux/') else super().do_GET()

    do_POST = do_PATCH = do_DELETE = jouer


def main(args):
    base, captures = Path(args[0]).resolve(), Path(args[1]).resolve() if len(args) > 1 else None
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    faux, depot, web = Faux(cles=('clé', CLE)), depot_dessai(tmp), tmp / 'web'
    faux.catalogue = lambda: (depot / 'catalogue.json').read_bytes() if (depot / 'catalogue.json').exists() else b'{"v":1,"du":"2026-01-01","qasaid":[]}'
    faux.fiche = lambda nom: (depot / nom).read_bytes()
    Serveur.faux = faux
    serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Serveur)
    site = f'http://127.0.0.1:{serveur.server_address[1]}/'
    edition.construire(base, site, web)
    Serveur.racines = {'/app/': web}
    threading.Thread(target=serveur.serve_forever, daemon=True).start()
    n = 8
    vers = essai.phrases(n, 3)
    (tmp / 'jardin.txt').write_text(papier(TITRE, 'Groupe du jardin, Kurel', 'jardin.wav', vers), encoding='utf-8')
    (tmp / 'jardin.wav').write_bytes(exemple.wav(essai.recitation(vers, graine=3, moitie=1.4, souffle=.4)[0]))
    w = WebKit()

    def dit(s, ou='#at-page', delai=30):
        """Ces mots sont à l'écran, ou l'avis du bas les a dits."""
        fin = time.time() + delai
        while s not in (vu := ' '.join(w.js('return lesAvis')) if ou == '#status' else w.js("return (document.querySelector(arguments[0])||document.body).innerText", ou).replace('\u00a0', ' ')):
            assert time.time() < fin, (s, vu[-700:], w.js('return __err'))
            time.sleep(.15)

    def vue(nom):
        """L'écran ne déborde pas, et rien ne lui a échappé."""
        time.sleep(.6)
        etat = w.js('return [__err,document.documentElement.scrollWidth-innerWidth]')
        assert not etat[0] and etat[1] <= 1, (nom, etat)
        if captures:
            w.photo(str(captures / f'webkit-atelier-{nom}.png'))

    def remplir(css, texte):
        w.js("const z=document.querySelector(arguments[0]);z.focus();z.value=arguments[1];z.dispatchEvent(new Event('input',{bubbles:true}))", css, texte)

    def travailler():
        with faux.serveur() as (api, envois), contextlib.redirect_stdout(io.StringIO()):
            lots = outil.GitHub('clé', api=api, envois=envois)
            l, attend = outil.lister(lots)
            for v in l:
                outil.caler(lots, v['lot'], v['rang'])
            if attend:
                outil.clore(lots, depot, passees=l)
        w.js("document.dispatchEvent(new Event('visibilitychange'))")
    try:
        w.aller(site + 'app/#oeuvres/ajouter')
        w.attendre("!!window.TurathWeb&&!!document.querySelector('#oe-fichiers')")
        w.js(TEMOINS, site)
        w.choisir('#oe-fichiers', [tmp / 'jardin.txt', tmp / 'jardin.wav'])
        dit('8 vers reconnus'.upper(), '#oe-page')
        time.sleep(.7)      # un écran neuf ne prend pas le second toucher d'un geste trop vif
        vue('lue')
        w.toucher('[data-oe=sauver]')
        dit('En navigation privée, aucun enregistrement n’est gardé.', '#status')
        w.js(TENIR)
        w.toucher('[data-oe=sauver]')
        w.attendre("/^#oeuvres\\/[0-9a-f-]{30,}$/.test(location.hash)")
        vue('enregistree')

        w.js("location.hash='#atelier'")
        w.attendre("!!document.querySelector('#at-cle')")
        vue('cle')
        remplir('#at-cle', CLE)
        w.toucher('#at-page [data-at^="cle"]')
        dit('Envoyer à l’atelier')
        time.sleep(.7)
        w.toucher('#at-page [data-at^="envoyer"]')
        dit('l’atelier va s’y mettre')
        lot, = faux.lots.values()
        assert lot['draft'] and lot['name'] == TITRE and faux.appele == ['atelier'], (lot, faux.appele)

        travailler()
        dit('Écouter')
        vue('a-ecouter')
        w.toucher('#at-page [data-at^="ecouter"]')
        w.attendre("!!document.querySelector('.oe-juge [data-oe=cal-juste]')")
        w.attendre("document.querySelector('#oe-minute').textContent!=='0:00'")      # le son avance
        vue('oreille')
        rang = "(document.querySelector('#oe-rang')||{textContent:''}).textContent"
        for _ in range(int(w.js('return ' + rang).split()[-1])):
            avant = w.js('return ' + rang)
            time.sleep(.7)
            w.toucher('.oe-juge [data-oe=cal-juste]')
            w.attendre(f"location.hash==='#atelier'||{rang}!=={json.dumps(avant)}")
        dit('Publier pour tous')
        time.sleep(.7)
        w.toucher('#at-page [data-at^="publier"]')
        w.attendre("!!document.querySelector('#at-dialog [data-reponse]')")
        remplir('#at-dialog [data-reponse^="*|source"]', 'Son de synthèse.')
        remplir('#at-dialog [data-reponse^="*|accord"]', 'Fabriqué pour l’essai.')
        vue('feuille')
        w.toucher('#at-dialog [data-at^="confirmer"]')
        dit('Mise en ligne, quelques minutes.')
        travailler()
        dit('L’écouter en ligne')
        vue('en-ligne')
        q, = json.loads(faux.catalogue())['qasaid']
        assert (q['titre'], q['vers'], q['voix'][0]['nom'], q['voix'][0]['style']) == (TITRE, n, 'Groupe du jardin', 'kurel') and not faux.lots, q
        print('PASS ajouter et publier une œuvre dans le moteur de Safari', w.caps.get('browserVersion'))
    finally:
        w.fermer()
        serveur.shutdown()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1:])
