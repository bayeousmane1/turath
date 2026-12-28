"""Le moteur de Safari (WebKit), piloté par le protocole WebDriver, sans autre dépendance que le paquet « webkit2gtk-driver ».
Ce n'est pas un iPhone : c'est le même moteur de rendu et le même moteur JavaScript, sur Linux. Il dit si la page démarre,
s'affiche et se range hors connexion dans Safari ; les capteurs, le micro et l'écran d'accueil se vérifient sur l'appareil."""
import base64, json, os, subprocess, time, urllib.request, urllib.error

MINI = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'

class WebKit:
    def __init__(self, port=4477, display=':97', taille=(390, 844), relais=0):
        """relais : le port d'un relais local par où passent les adresses « https » (voir server/client/essai/relais.py)."""
        self.port, self.procs = port, []
        env = dict(os.environ, DISPLAY=display, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS='1', WEBKIT_DISABLE_COMPOSITING_MODE='1',
                   LIBGL_ALWAYS_SOFTWARE='1', GDK_BACKEND='x11', NO_AT_BRIDGE='1')
        for k in ('HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy'): env.pop(k, None)
        if relais: env['https_proxy'] = f'http://127.0.0.1:{relais}'
        self.procs.append(subprocess.Popen(['Xvfb', display, '-screen', '0', '1400x1200x24', '-nolisten', 'tcp'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        time.sleep(.6)
        self.procs.append(subprocess.Popen(['WebKitWebDriver', f'--port={port}', '--host=127.0.0.1'], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        for _ in range(50):
            try: self.req('GET', '/status'); break
            except Exception: time.sleep(.2)
        r = self.req('POST', '/session', {'capabilities': {'alwaysMatch': {'acceptInsecureCerts': bool(relais), 'browserName': 'MiniBrowser',
              'webkitgtk:browserOptions': {'binary': MINI, 'args': ['--automation']}}}})
        self.sid = r['sessionId']; self.caps = r.get('capabilities', {})
        self.s('POST', '/window/rect', {'x': 0, 'y': 0, 'width': taille[0], 'height': taille[1]})
        self.s('POST', '/timeouts', {'script': 60000, 'pageLoad': 60000})

    def req(self, m, chemin, corps=None):
        d = None if corps is None else json.dumps(corps).encode()
        q = urllib.request.Request(f'http://127.0.0.1:{self.port}{chemin}', data=d, method=m, headers={'Content-Type': 'application/json'})
        op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with op.open(q, timeout=90) as r: return json.loads(r.read())['value']
        except urllib.error.HTTPError as e:
            raise RuntimeError(e.read().decode()[:600])

    def s(self, m, chemin, corps=None): return self.req(m, f'/session/{self.sid}{chemin}', corps)
    def aller(self, url): self.s('POST', '/url', {'url': url})
    def js(self, code, *args): return self.s('POST', '/execute/sync', {'script': code, 'args': list(args)})
    def asynchrone(self, code, *args): return self.s('POST', '/execute/async', {'script': code, 'args': list(args)})
    def attendre(self, code, delai=20, pas=.15):
        fin = time.time() + delai
        while time.time() < fin:
            v = self.js('return (' + code + ')')
            if v: return v
            time.sleep(pas)
        raise TimeoutError(code[:120])
    def zone(self, css): return next(iter(self.s('POST', '/element', {'using': 'css selector', 'value': css}).values()))
    def toucher(self, css):
        """Un vrai toucher, au milieu de l'écran : au bord, un avis ou une barre le prendrait."""
        self.attendre(f'!!document.querySelector({json.dumps(css)})')
        self.js("document.querySelector(arguments[0]).scrollIntoView({block:'center',behavior:'instant'})", css)
        time.sleep(.15)
        self.s('POST', f'/element/{self.zone(css)}/click', {})
    def choisir(self, css, fichiers): self.s('POST', f'/element/{self.zone(css)}/value', {'text': '\n'.join(map(str, fichiers))})
    def photo(self, chemin):
        open(chemin, 'wb').write(base64.b64decode(self.s('GET', '/screenshot')))
    def fermer(self):
        try: self.s('DELETE', '')
        except Exception: pass
        for p in reversed(self.procs):
            p.terminate()
            try: p.wait(5)
            except Exception: p.kill()
