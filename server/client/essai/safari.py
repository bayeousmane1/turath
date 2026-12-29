"""Tawfeex dans le moteur de Safari, sur les vraies fonctions du serveur : ce que montrera un iPhone, à l'appareil près.

    TAWFEEX_PG=postgres://essai:essai@127.0.0.1:5432/postgres python3 safari.py <captures>

Il faut « webkit2gtk-driver », « xvfb », et « gstreamer1.0-libav » pour les sons et le film. Le navigateur passe par un relais local : rien ne sort de la machine.
"""
import base64, contextlib, http.server, json, mimetypes, os, re, sys, threading, time
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent), str(ICI.parents[1] / 'android/web')]
from assembler import assembler, exemples
from ecrans import PARTAGE, PATIENCE, SORTES, texte
from parcours import CONTROLE, PRETES
from peupler import image, peupler
from relais import Relais
from serveur import Serveur
from webkit import WebKit

TEMOINS = """window.__err=[];addEventListener('error',e=>__err.push(String(e.message||e.type)));addEventListener('unhandledrejection',e=>__err.push('promesse '+String(e.reason&&e.reason.message||e.reason)));
document.addEventListener('securitypolicyviolation',e=>__err.push('interdit '+e.violatedDirective+' '+e.blockedURI))"""


class Safari:
    def __init__(self, captures):
        self.captures, self.n, self.defauts = Path(captures).resolve(), 0, []
        self.captures.mkdir(parents=True, exist_ok=True)
        self.s = Serveur(os.environ['TAWFEEX_PG'], 'tawfeex_lot_safari').installer()
        self.ids, self.P = peupler(self.s)
        f = {**assembler(maison='../', partage=PARTAGE, courriel=True), **exemples()}

        class Site(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                nom = self.path.split('?')[0].lstrip('/') or 'index.html'
                corps = f.get(nom, b''); corps = corps if isinstance(corps, bytes) else corps.encode()
                # Comme le vrai site : un son ou un film se demande par morceaux.
                m = re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('range') or ''); de = int(m[1]) if m else 0; a = min(len(corps), int(m[2]) + 1 if m and m[2] else len(corps))
                self.send_response(404 if nom not in f else 206 if m else 200)
                if m: self.send_header('content-range', f'bytes {de}-{a - 1}/{len(corps)}')
                sorte = SORTES.get(nom.rsplit('.', 1)[-1]) or mimetypes.guess_type(nom)[0] or 'text/plain'
                self.send_header('content-type', sorte if sorte.startswith(('audio', 'video', 'image')) else sorte + '; charset=utf-8')
                self.send_header('accept-ranges', 'bytes'); self.send_header('content-length', str(a - de))
                self.end_headers()
                with contextlib.suppress(ConnectionError): self.wfile.write(corps[de:a])

            def log_message(self, *a): pass
        self.http = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Site)
        self.site = f'http://127.0.0.1:{self.http.server_address[1]}/index.html'
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.relais = Relais(re.search(r'"url":"https://([a-z0-9]+[.]supabase[.]co)"', f['community-config.mjs'])[1], self.s.repondre)
        self.w = WebKit(port=4479, display=':98', relais=self.relais.port)
        self.js = self.w.js

    def ouvrir(self, qui=None, adresse='', **regle):
        """Un visiteur, ou une personne qui a choisi de rester connectée."""
        if not self.js('return location.href').startswith(self.site): self.w.aller(self.site)
        self.js("localStorage.clear();sessionStorage.clear();if(arguments[0])localStorage.setItem('turath.cercle.keep',arguments[0])", f'essai-{self.ids[qui]}-aal1' if qui else '')
        for k, v in regle.items(): self.js('localStorage.setItem(arguments[0],arguments[1])', k.replace('_', '.'), json.dumps(v))
        self.w.aller(self.site + adresse); self.js(TEMOINS)

    def attendre(self, ou, mots=''):
        """Attend un élément visible, et ce qu'il doit dire. Rend le premier, marqué pour qu'on puisse le toucher."""
        self.w.attendre("!document.querySelector('.vient,.part,.revient')&&(()=>{document.querySelectorAll('[data-vise]').forEach(x=>x.removeAttribute('data-vise'));const e=[...document.querySelectorAll(%s)].find(x=>x.checkVisibility({visibilityProperty:true})&&x.getBoundingClientRect().width"
                        "&&(x.innerText||x.value||'').replace(/\\s+/g,' ').includes(%s));if(e)e.setAttribute('data-vise','');return !!e})()" % (json.dumps(ou), json.dumps(mots)), 8 * PATIENCE)
        return '[data-vise]'

    def toucher(self, ou, mots=''): self.w.toucher(self.attendre(ou, mots))
    def ecrire(self, ou, texte): self.w.s('POST', f'/element/{self.w.zone(self.attendre(ou))}/value', {'text': texte})
    def vrai(self, js): return self.w.attendre(js, 8 * PATIENCE)
    def rpc(self, qui, action, **d): return self.s.rpc('tawfeex', {'p_action': action, 'p_data': d}, self.ids[qui])

    def jusqua(self, vrai):
        fin = time.time() + 6 * PATIENCE
        while not vrai(): assert time.time() < fin, 'le serveur n’a rien reçu'; time.sleep(.1)

    def retour(self): assert self.js('return window.turathBack()') == '1'; self.vrai("!document.querySelector('.part')")

    def photo(self, nom):
        self.vrai(f'({PRETES})()')
        self.defauts += [f'{nom} : {x}' for x in self.js(f'return ({CONTROLE})()') + self.js('return window.__err.splice(0)')]
        self.n += 1; self.w.photo(str(self.captures / f'Tawfeex-safari-{self.n:02d}-{nom}.png'))

    def fermer(self): self.w.fermer(); self.relais.fermer(); self.http.shutdown()


def jouer(v):
    P, js = v.P, v.js
    # ---- Un visiteur : le fil page à page, le Marché, une annonce, une discussion et sa voix, la recherche ----
    v.ouvrir(); v.attendre('.e-fil .page:not(.attente)'); v.photo('fil')
    haut = js("return document.querySelector('.e-fil').clientHeight")
    js("document.querySelector('.e-fil').scrollBy(0,arguments[0]*2)", haut); v.photo('fil-plus-loin')
    v.toucher('#nav [data-tab=marche]'); v.attendre('.e-marche .tuile.vente'); v.photo('marche')
    js('window.turathOuvre(arguments[0])', P['livre']); v.attendre('.e-annonce h1'); v.photo('annonce'); v.retour()
    js('window.turathOuvre(arguments[0])', P['humide']); v.attendre('.e-discussion .rep.retenue'); v.photo('discussion')
    v.toucher('.e-discussion .rep .vocale .jouer'); v.vrai("+getComputedStyle(document.querySelector('.e-discussion .rep .vocale')).getPropertyValue('--p')>.02")
    v.retour(); v.toucher('#nav [data-tab=fil]'); v.toucher('.e-fil [aria-label="Rechercher"]'); v.ecrire('.e-recherche input', 'registre\ue007'); v.attendre('.e-recherche .ligne-post', 'egistre'); v.photo('recherche'); v.retour()
    js("document.querySelector('.e-fil').scrollTo(0,0)"); v.toucher('.e-fil .page:not(.bienvenue) [aria-label^="Aimer"]'); v.attendre('dialog[open]', 'Connecte-toi pour aimer cette publication'); v.photo('rejoindre')
    # Google et Facebook ne sont proposés sur le site qu'une fois son adresse connue d'eux.
    assert not js("return /Google|Facebook/.test(document.querySelector('dialog[open]').innerText)")

    # ---- Un membre, de nuit : aimer, publier une photo, répondre, écrire ----
    v.ouvrir('awa', turath_reglages_1={'theme': 'lapis'}); v.attendre('.e-fil .cloche'); assert js('return document.documentElement.dataset.theme') == 'nuit'; v.photo('membre')
    # Sa propre publication ne s'aime pas : elle le dit. Celle d'un autre, si.
    v.toucher(f'.e-fil [data-post="{P["humide"]}"] [aria-label^="Aimer"]'); v.attendre('#notice', 'C’est ta publication')
    aime = lambda: bool(v.rpc('awa', 'un', id=P['soir'])['post'].get('jm')); avant = aime()
    v.toucher(f'.e-fil [data-post="{P["soir"]}"] [aria-label*="imer"]'); v.jusqua(lambda: aime() != avant)
    v.toucher('#nav [data-tab=publier]'); v.ecrire('.e-publier .saisie', 'Mon dernier carnet, cousu main.')
    js("document.querySelector('.e-publier input[type=file]').setAttribute('data-photo','')"); v.w.choisir('[data-photo]', [image((150, 90, 40), (1600, 1200))])
    v.attendre('.e-publier .brouillon .piece'); v.photo('publier')
    v.toucher('.outils .publier'); v.attendre('.e-discussion .sujet', 'Mon dernier carnet'); v.vrai("!!document.querySelector('.e-discussion .cliche.la')"); v.photo('publiee')
    c = v.rpc('awa', 'fil', mode='miens')['posts'][0]
    assert c['x' if 't' not in c else 't'].startswith('Mon dernier carnet') and (c['m'][0]['w'], c['m'][0]['h']) == (1280, 960), c
    js('window.turathOuvre(arguments[0])', P['reglure']); v.ecrire('.e-discussion .repondre textarea', 'Un atelier ouvre le samedi.'); v.toucher('.e-discussion [aria-label="Envoyer"]'); v.attendre('.e-discussion .rep', 'Un atelier ouvre le samedi.')
    js('window.turathOuvre(arguments[0])', P['livre']); v.toucher('.e-annonce .mot-rapide .amorces button:nth-child(2)'); v.toucher('.e-annonce [aria-label^="Envoyer à"]'); v.attendre('.e-annonce .envoye', 'Message envoyé'); v.photo('mot-envoye')
    v.toucher('.e-annonce .mot-rapide .puce'); v.attendre('.e-conversation .bubble.mine', 'Le prix est-il ferme'); v.ecrire('.chat-compose textarea[name=body]', 'Je passe demain vers midi.'); v.toucher('.chat-compose .mail-envoi'); v.attendre('.e-conversation .bubble.mine.suivi .mail-etat, .e-conversation .bubble.mine:last-child .mail-etat', 'Envoyé'); v.photo('message')
    v.toucher('.mail-back'); v.toucher('#nav [data-tab=moi]'); v.attendre('.e-moi h1', 'Awa Ndiaye'); v.photo('moi')

    # ---- Une publication partagée, ouverte par quelqu'un qui n'a pas TURÂTH ----
    code = base64.urlsafe_b64encode(bytes.fromhex(P['calli'].replace('-', ''))).decode().rstrip('=')
    v.ouvrir(adresse='?p=' + code); v.attendre('.e-annonce h1, .e-discussion .sujet'); v.attendre('.autour', 'Tawfeex fait partie de TURÂTH'); v.photo('partage')

    # ---- Les comptes d'exemple : leurs images viennent du site, leurs sons et leur film se lisent et se parcourent ----
    v.s.exemples(); v.ouvrir('khady'); v.attendre('.e-fil .page:not(.attente)')
    for n in (219, 313, 217):
        js('window.turathOuvre(arguments[0])', f'00000000-0000-4000-8001-{n:012d}'); v.attendre('.e-discussion .mention', 'Exemple')
        if n == 217:
            v.toucher('.e-discussion .film .jouer'); v.vrai("(()=>{const f=document.querySelector('.e-discussion video');return !!f&&f.currentTime>.3&&f.videoWidth>0})()")
        else:
            lu = "+getComputedStyle(document.querySelector('.e-discussion .sujet [data-voix]')).getPropertyValue('--p')"
            v.toucher('.e-discussion .sujet .jouer'); v.vrai(lu + '>.02'); v.toucher('.e-discussion .sujet .vocale .ligne'); v.vrai(lu + '>.45')
        v.photo(f'exemple-{n}'); v.retour()


if __name__ == '__main__':
    v = Safari(sys.argv[1]); debut = time.time()
    try: jouer(v)
    except BaseException: v.w.photo(str(v.captures / 'defaut-safari-arret.png')); raise
    finally: v.fermer()
    if v.relais.dehors: v.defauts.append('demandes vers une autre adresse : ' + ', '.join(v.relais.dehors))
    for x in v.defauts: print('  ✗', x)
    print(('FAIL' if v.defauts else 'PASS') + f' Tawfeex dans le moteur de Safari : {v.n} écrans, {len(v.defauts)} défauts, {time.time() - debut:.0f} s')
    sys.exit(bool(v.defauts))
