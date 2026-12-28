"""Ouvre Tawfeex comme dans l'application, sur le serveur d'essai, dans un vrai navigateur."""
import mimetypes, os
from pathlib import Path
from playwright.sync_api import sync_playwright

CLIENT = Path(__file__).resolve().parents[1]
ORIGINE, SERVEUR = 'https://community.turath.invalid', 'https://essai.supabase.co'
TELEPHONE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)


class Ecrans:
    def __init__(self, s, monde, maison='/actions/bibliotheque'):
        self.s, self.monde, self.maison, self.erreurs = s, monde, maison, []
        self.pw = sync_playwright().start()
        self.nav = self.pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])

    def _page(self, route):
        u = route.request.url.split('?')[0].split('#')[0]
        if u.startswith(SERVEUR):
            r = route.request
            from urllib.parse import urlparse, parse_qsl
            v = urlparse(r.url)
            if r.method == 'OPTIONS': return route.fulfill(status=204, headers=self.entetes)
            if self.s.panne and self.s.panne(r.method, v.path): return route.fulfill(status=self.s.panne(r.method, v.path), headers={**self.entetes, 'content-type': 'application/json'}, body='{}')
            code, sorte, corps = self.s.repondre(r.method, v.path, parse_qsl(v.query), r.headers, r.post_data_buffer or b'')
            self.s.appels.append((r.method, v.path, (r.post_data_buffer or b'')[:4000], len(corps)))
            return route.fulfill(status=code, headers={**self.entetes, 'content-type': sorte}, body=corps)
        nom = u.removeprefix(ORIGINE + '/assets/community/')
        f = CLIENT / nom
        if u.startswith(ORIGINE) and f.is_file():
            t = f.read_text(encoding='utf-8')
            if nom == 'index.html':
                t = t.replace('https://*.supabase.co', SERVEUR)
                if self.maison: t = t.replace('<title>', f'<link rel="up" href="{self.maison}"><title>')
            if nom == 'community-ui.mjs':
                assert t.endswith('configure();\n')
                t = t[:-len('configure();\n')] + f"api=createCommunityApi('{SERVEUR}','sb_publishable_essai000000000000',{{onSession:keepSession}});start();\n"
            return route.fulfill(headers={'content-type': 'text/javascript' if nom.endswith('.mjs') else mimetypes.guess_type(nom)[0] or 'text/html', 'cache-control': 'no-store'}, body=t)
        self.erreurs.append('adresse refusée ' + u)
        route.abort()
    entetes = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}

    def ouvrir(self, qui=None, theme='light', aal='aal1', attendre='#tawfeex:not([hidden]) .e-fil .page:not(.attente)', **plus):
        """Une personne connectée (clé du petit monde) ou un visiteur."""
        ctx = self.nav.new_context(**{**TELEPHONE, 'locale': 'fr-FR', 'color_scheme': theme, 'permissions': ['microphone', 'clipboard-read', 'clipboard-write'], **plus})
        ctx.route('**/*', self._page)
        if qui: ctx.add_init_script(f"if(!localStorage.getItem('turath.cercle.keep'))localStorage.setItem('turath.cercle.keep','essai-{self.monde[0][qui]}-{aal}')")
        p = ctx.new_page()
        p.set_default_timeout(4000)
        p.on('pageerror', lambda e: self.erreurs.append('erreur : ' + str(e)[:600]))
        p.on('console', lambda m: self.erreurs.append('console : ' + m.text[:400]) if m.type == 'error' else None)
        p.goto(ORIGINE + '/assets/community/index.html')
        p.wait_for_selector(attendre, timeout=6000)
        return p

    def fermer(self):
        self.nav.close(); self.pw.stop()
