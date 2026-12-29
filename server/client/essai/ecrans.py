"""Ouvre Tawfeex tel qu'il est livré, dans un vrai navigateur. Ses appels au serveur sont servis par la base d'essai : rien ne sort de la machine."""
import mimetypes, os, re, sys
from pathlib import Path
from urllib.parse import urlparse, parse_qsl
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from assembler import assembler, exemples

APPLICATION, SITE = 'https://community.turath.invalid/assets/community/', 'https://bayeousmane1.github.io/turath/app/tawfeex/'
PARTAGE = 'https://bayeousmane1.github.io/turath/t/'
# Ce que l'activité Android laisse passer (CommunityActivity.apiRequest) : une autre adresse marcherait ici et resterait bloquée sur le téléphone.
PERMIS = re.compile(r'/(auth/v1|rest/v1|storage/v1/object)/(?!.*[.][.])[^%\\]*')
# Une machine partagée est plus lente : on attend davantage, on ne contrôle pas moins.
PATIENCE = 3 if os.environ.get('CI') else 1
SORTES = {'mjs': 'text/javascript', 'webp': 'image/webp', 'm4a': 'audio/mp4', 'mp4': 'video/mp4'}
texte = lambda x: x.decode('utf-8') if isinstance(x, bytes) else x
TELEPHONE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)


class Ecrans:
    def __init__(self, s, monde, fichiers=None, base=APPLICATION, avec=None):
        """fichiers : un dossier déjà emballé ; sans lui, Tawfeex est assemblé pour l'application ou pour le site, selon l'adresse. avec : le navigateur déjà ouvert par un autre."""
        self.s, self.monde, self.base, self.erreurs, self.dehors, self.refus = s, monde, base, [], [], []
        self.f = {f.relative_to(fichiers).as_posix(): f.read_bytes() for f in Path(fichiers).rglob('*') if f.is_file()} if fichiers else {**assembler(maison='/actions/bibliotheque' if base == APPLICATION else '../', partage=PARTAGE), **exemples()}
        self.retenir, self.retenus = '', []
        self.serveur = re.search(r'"url":"(https://[a-z0-9]+[.]supabase[.]co)"', texte(self.f['community-config.mjs']))[1]
        self.pw = None if avec else sync_playwright().start()
        self.nav = avec.nav if avec else self.pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])

    def _page(self, route):
        r = route.request
        v = urlparse(r.url)
        u = r.url.split('?')[0].split('#')[0]
        if u.startswith(self.serveur + '/') and not r.is_navigation_request():
            if self.retenir and re.search(self.retenir, r.url): return self.retenus.append(route)
            if self.base == APPLICATION and not PERMIS.fullmatch(v.path): self.erreurs.append('l’application Android bloque ' + v.path)
            if r.method == 'OPTIONS': return route.fulfill(status=204, headers=self.entetes)
            self.s.corps = '' if v.path.startswith('/storage/') else r.post_data or ''
            panne = self.s.panne and self.s.panne(r.method, v.path)
            if panne == 'coupure': return route.abort('internetdisconnected')
            # La demande arrive et s'enregistre ; c'est la réponse qui se perd en route.
            if panne == 'perdue': self.s.repondre(r.method, v.path, parse_qsl(v.query), r.headers, r.post_data_buffer or b''); return route.abort('connectionreset')
            if panne: return route.fulfill(status=panne, headers={**self.entetes, 'content-type': 'application/json'}, body='{}')
            corps = r.post_data_buffer or b''
            code, sorte, rendu = self.s.repondre(r.method, v.path, parse_qsl(v.query), r.headers, corps)
            self.s.appels.append((r.method, v.path, corps[:4000], len(rendu)))
            if code >= 400: self.refus.append(f'{code} {r.method} {v.path} {corps[:160].decode(errors="replace")} → {rendu[:200].decode(errors="replace")}')
            return route.fulfill(status=code, headers={**self.entetes, 'content-type': sorte}, body=rendu)
        nom = u.removeprefix(self.base) or 'index.html'
        if u.startswith(self.base) and nom in self.f:
            return route.fulfill(headers={'content-type': SORTES.get(nom.rsplit('.', 1)[1]) or mimetypes.guess_type(nom)[0], 'cache-control': 'no-store'}, body=self.f[nom])
        # Une sortie voulue (revenir à TURÂTH, partager, se connecter ailleurs) : on la note, la page reste.
        if r.is_navigation_request():
            self.dehors.append(r.url)
            return route.fulfill(status=204, body='')
        self.erreurs.append('adresse refusée ' + u)
        route.abort()

    def relacher(self):
        """Un réseau lent : les demandes retenues reçoivent enfin leur réponse."""
        self.retenir, retenus, self.retenus = '', self.retenus, []
        for x in retenus: self._page(x)

    entetes = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}

    def ouvrir(self, qui=None, theme='light', aal='aal1', attendre='#tawfeex:not([hidden]) .e-fil .page:not(.attente)', adresse='', avant='', **plus):
        """Une personne connectée (clé du petit monde) ou un visiteur. adresse : ce qui suit index.html ; avant : un programme posé avant la page."""
        ctx = self.nav.new_context(**{**TELEPHONE, 'locale': 'fr-FR', 'color_scheme': theme, 'permissions': ['microphone', 'clipboard-read', 'clipboard-write'], **plus})
        ctx.route('**/*', self._page)
        if qui: ctx.add_init_script(f"if(!localStorage.getItem('turath.cercle.keep'))localStorage.setItem('turath.cercle.keep','essai-{self.monde[0][qui]}-{aal}')")
        if avant: ctx.add_init_script(avant)
        p = ctx.new_page()
        p.set_default_timeout(4000 * PATIENCE)
        p.on('pageerror', lambda e: self.erreurs.append('erreur : ' + str(e)[:600]))
        p.on('console', lambda m: self.erreurs.append('console : ' + m.text[:400]) if m.type == 'error' else None)
        p.goto(self.base + 'index.html' + adresse)
        p.wait_for_selector(attendre, timeout=6000 * PATIENCE)
        return p

    def fermer(self):
        if self.pw: self.nav.close(); self.pw.stop()
